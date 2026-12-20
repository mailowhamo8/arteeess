'use strict';
/* ================= STATE =================
   The global game object G plus relation helpers used everywhere.
   Land is split into provinces (real states/provinces). Each province holds one or more cities.
   city.owner = who controls that city right now; province.owner = who owns the province.
   A province changes hands only when every city in it is held by the same nation. */
const G={day:0,t:0,speed:2,paused:true,player:-1,nations:[],cities:[],provs:[],countries:[],units:[],wars:[],factions:[],deals:[],nextId:1,mapMode:'pol',
 sel:{city:null,nation:null,cities:new Set(),units:new Set()},started:false,mapDirty:true,bordersDirty:true,leftMode:null,bigTab:null,log:[],aggMul:1,
 mkt:Object.fromEntries(RES.map(r=>[r,1])),cap:0,op:null,ob:null,worldInc:1,targetMode:null,startSel:-1,
 lastAsk:{},pendingAsks:0,capSet:new Set(),uhash:new Map(),umap:new Map()};
let warSet=new Set();

/* ---- Humans and the player context ----
   G.hum holds every human-controlled nation: in single-player just G.player; in multiplayer the host and each guest.
   G.player is always "the nation whose point of view the code is running from". On a guest's machine it is the guest's
   nation; on the host it is the host's nation, except while the host runs something for another human: inCtx(id,fn)
   switches G.player (and that human's UI state: selection, open dialogs, pending prompts) to id, so the existing
   player-only code paths (prompts, notifications, ownership checks) apply to that human unchanged. Anything shown on
   screen inside a guest's context is sent to that guest instead (js/mp.js). */
const MP={role:null,me:-1};
G.hum=new Set();
const isHuman=i=>i>=0&&(i===G.player||G.hum.has(i));
const humans=()=>{if(MP.role==='guest')return G.player>=0?[G.player]:[];const s=new Set(G.hum);if(G.player>=0&&!MP.role)s.add(G.player);return[...s].filter(i=>nat(i)&&nat(i).alive)};
const PST=[];
function pushP(id){PST.push(G.player);if(id!==G.player){const f=G.player;G.player=id;if(MP.role)mpSwap(f,id,false)}}
function popP(){const p=PST.pop();if(p!==G.player){const f=G.player;G.player=p;if(MP.role)mpSwap(f,p,true)}}
function inCtx(id,fn){if(MP.role==='guest'&&id!==G.player)return;pushP(id);try{return fn()}finally{popP()}}
const toP=(id,fn)=>isHuman(id)?inCtx(id,fn):undefined;
function forP(ids,fn){const seen=new Set();for(const i of ids)if(isHuman(i)&&!seen.has(i)){seen.add(i);inCtx(i,fn)}}
const nat=i=>G.nations[i];
const wkey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
const atWar=(a,b)=>a!==b&&warSet.has(wkey(a,b));

// Opinion matrix: op = current, ob = baseline it drifts back to
const op=(a,b)=>G.op[a*G.cap+b];
function addOp(a,b,v,base){const i=a*G.cap+b;G.op[i]=clamp(G.op[i]+v,-100,100);if(base)G.ob[i]=clamp(G.ob[i]+base,-100,100)}

function rebuildWarSet(){warSet=new Set();for(const n of G.nations)n.atWar=false;for(const w of G.wars){for(const a of w.att){nat(a).atWar=true;for(const d of w.def)warSet.add(wkey(a,d))}for(const d of w.def)nat(d).atWar=true}G.mapDirty=true}
const warBetween=(a,b)=>G.wars.find(w=>(w.att.includes(a)&&w.def.includes(b))||(w.att.includes(b)&&w.def.includes(a)));
const sideOf=(w,i)=>w.att.includes(i)?'att':w.def.includes(i)?'def':null;
function friendly(a,b){if(a===b)return true;const A=nat(a),B=nat(b);if(!A||!B)return false;if(A.allies.has(b))return true;if(A.faction>=0&&A.faction===B.faction)return true;if(A.overlord===b||B.overlord===a)return true;if(A.overlord>=0&&A.overlord===B.overlord)return true;return false}
// Can units of nation o be on land owned by nation w? Own land, allies (military access) or enemies.
const passO=(o,w)=>w===o||friendly(o,w)||atWar(o,w);
function modSum(n,k){let s=(n.tfx&&n.tfx[k])||0;for(const m of n.mods)s+=m[k]||0;return s}
function addMod(n,name,days,o){n.mods.push(Object.assign({name,days},o))}
function dateStr(d=G.day){return new Date(Date.UTC(2026,0,1)+d*864e5).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}
function flag(n,cls=''){if(!n)return'';if(n.iso2)return`<img class="flag ${cls}" src="https://flagcdn.com/w80/${n.iso2.toLowerCase()}.png" alt="" onerror="this.style.visibility='hidden'">`;return`<span class="flag ${cls}" style="background:${n.col}"></span>`}
// Flag as a button: click opens the nation, hover shows its name. name=true also prints the name underneath.
function fb(n,name=false,cls='sm'){if(!n)return'';return`<span class="fb${name?' nm':''}" data-act="nation" data-id="${n.id}" data-tip="n:${n.id}">${flag(n,cls)}${name?`<i>${esc(n.name)}</i>`:''}</span>`}
const capName=n=>{const c=G.cities[n.capital];return c?c.name:n.name};

/* ---- Cooldowns (stored per nation in n.cd, saved with the game) ---- */
function cdLeft(n,key,days){n.cd=n.cd||{};const t=n.cd[key];return t!=null&&G.day-t<days?days-(G.day-t):0}
function setCD(n,key){n.cd=n.cd||{};n.cd[key]=G.day}

// Gate for every AI proposal aimed at the player. Returns true (and records it) if allowed now.
function canAskPlayer(from,kind){
  if(kind!=='peace'&&G.pendingAsks>=MAX_PENDING_ASKS)return false;
  const n=nat(from),lg=G.lastAsk[kind];
  if(lg!=null&&G.day-lg<(ASK_GLOBAL[kind]||0))return false;
  if(cdLeft(n,'ask:'+kind,ASK_NATION[kind]||0))return false;
  G.lastAsk[kind]=G.day;setCD(n,'ask:'+kind);return true}

// World news: shown as a notification only if it touches the player, a neighbour or a major power; otherwise just logged.
function news(html,ids,cls='',ttl=6000){const hs=humans();if(!hs.length)return news1(html,ids,cls,ttl);for(const h of hs)inCtx(h,()=>news1(html,ids,cls,ttl))}
function news1(html,ids,cls='',ttl=6000,snd){const p=G.player,me=p>=0?nat(p):null;
  const show=ids.some(i=>i===p||(me&&me.nbrs.has(i))||(nat(i)&&nat(i).rank<12));
  if(show)feed(html,cls,null,ttl);else logOnly(html)}   // news notifications are silent: news sounds are kept for full-screen pop-ups
