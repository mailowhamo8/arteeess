'use strict';
/* ================= MULTIPLAYER CORE =================
   Host-authoritative star: the host runs the only simulation (economy, AI, combat) and every human's commands;
   guests send commands and draw the state the host streams to them.

   - Commands: on a guest, act() (every button and key in the game goes through it) and the few map orders that bypass
     it (move, board, nuke, missile fire) are sent to the host with the guest's UI state (selection, open dialog,
     form inputs). The host runs the very same functions inside inCtx(guest) (js/state.js), so the game's own
     rules and ownership checks apply to the guest exactly as to a single-player human.
   - Output: inside a guest's context, feed/ask/modal/sounds are captured and sent to that guest ("fx"), and the DOM is
     replaced by an inert stand-in so the host's screen is untouched. The guest's UI state comes back with them.
   - State: a full snapshot when a guest joins and every 60 s, plus deltas 5 times a second (only what changed:
     nation fields, cities, provinces, units, wars, deals...). Guests interpolate unit movement between deltas.
   - Disconnect: the guest's nation leaves G.hum, so the normal AI (aiTick, aiArmies...) takes it over at once.
   Transport (WebRTC, invite codes) is in js/net.js; the lobby UI in js/lobby.js. */
Object.assign(MP,{peers:new Map(),names:new Map(),cmd:false,dom:null,fxq:new Map(),uiIn:new Map(),asks:new Map(),askId:1,lastSnap:0,dirty:false,tick:null});
MP.isRemote=i=>MP.role==='host'&&i!==MP.me&&MP.peers.has(i);
const rc=()=>MP.role==='host'&&PST.length>0&&MP.isRemote(G.player);

/* ---- per-human UI state ---- */
const UIK=['leftMode','bigTab','prodTab','targetMode','peaceSel','peaceW','strikeMenu','autoMenu','saleSel','relG','curEvent','modalOpen'];
function uiGet(){const b={sel:G.sel,msel:G.msel,BF,RL,LS,TD,lastAsk:G.lastAsk,pendingAsks:G.pendingAsks};for(const k of UIK)b[k]=G[k];return b}
function uiSet(b){G.sel=b.sel;G.msel=b.msel;BF=b.BF;RL=b.RL;LS=b.LS;TD=b.TD;G.lastAsk=b.lastAsk;G.pendingAsks=b.pendingAsks;for(const k of UIK)G[k]=b[k]}
const uiBlank=()=>({sel:{city:null,nation:null,cities:new Set(),units:new Set()},msel:new Set(),BF:null,RL:null,LS:null,TD:null,lastAsk:{},pendingAsks:0,
  leftMode:null,bigTab:null,prodTab:null,targetMode:null,peaceSel:null,peaceW:null,strikeMenu:false,autoMenu:false,saleSel:null,relG:null,curEvent:null,modalOpen:false});
const HUI=new Map();
// the fields a guest owns (sent with each command) and gets back when they change
const GUI=['sel','msel','BF','RL','LS','TD',...UIK];
function uiEnc(b,keys=GUI){const o={};for(const k of keys)o[k]=enc(b[k]);return o}
function mpSwap(from,to,leaving){HUI.set(from,uiGet());uiSet(HUI.get(to)||uiBlank());
  if(MP.role!=='host')return;
  if(!leaving&&MP.isRemote(to)&&!MP.uiIn.has(to))MP.uiIn.set(to,JSON.stringify(uiEnc(HUI.get(to)||uiBlank())));
  if(leaving&&MP.isRemote(from)&&!PST.includes(from))mpFlush(from)}
// leaving a guest's context: send what it produced, and the UI fields that changed
function mpFlush(g){const b=HUI.get(g)||uiBlank(),before=JSON.parse(MP.uiIn.get(g)||'{}');MP.uiIn.delete(g);
  const now=uiEnc(b),ui={};for(const k of GUI){if(k==='sel'&&!MP.cmd)continue;if(JSON.stringify(now[k])!==JSON.stringify(before[k]))ui[k]=now[k]}
  const fx=MP.fxq.get(g)||[];MP.fxq.delete(g);if(!fx.length&&!Object.keys(ui).length&&!MP.cmd)return;
  const p=MP.peers.get(g);if(!p)return;
  // a command's result goes back at once; what the simulation produces is batched into the next network tick
  if(MP.cmd)p.send({t:'fx',fx,ui,res:true});else{const b=p.fxb||(p.fxb={fx:[],ui:{}});b.fx.push(...fx);Object.assign(b.ui,ui)}}

/* ---- references survive the trip: nations, cities, units, wars and events go as ids ---- */
function enc(v){if(v==null||typeof v!=='object')return typeof v==='function'?undefined:v;
  if(v instanceof Set)return{$S:[...v].map(enc)};if(v instanceof Map)return{$M:[...v].map(([k,x])=>[enc(k),enc(x)])};if(Array.isArray(v))return v.map(enc);
  if(typeof v.id==='number'){if(G.nations[v.id]===v)return{$n:v.id};if(G.cities[v.id]===v)return{$c:v.id};if(G.umap.get(v.id)===v)return{$u:v.id};if(Array.isArray(v.att)&&Array.isArray(v.def)&&'la' in v)return{$w:v.id}}
  const ei=EVENTS.indexOf(v);if(ei>=0)return{$e:ei};
  const o={};for(const k in v){const x=enc(v[k]);if(x!==undefined)o[k]=x}return o}
function dec(v){if(v==null||typeof v!=='object')return v;if(Array.isArray(v))return v.map(dec);
  if('$S' in v)return new Set(v.$S.map(dec));if('$M' in v)return new Map(v.$M.map(([k,x])=>[dec(k),dec(x)]));
  if('$n' in v)return G.nations[v.$n];if('$c' in v)return G.cities[v.$c];if('$u' in v)return G.umap.get(v.$u)||null;if('$w' in v)return G.wars.find(w=>w.id===v.$w)||null;if('$e' in v)return EVENTS[v.$e];
  const o={};for(const k in v)o[k]=dec(v[k]);return o}

/* ---- inside a guest's context the host's DOM is replaced by an inert stand-in ---- */
const SINK=new Proxy(function(){},{get(t,k){if(k===Symbol.toPrimitive)return()=>'';if(k===Symbol.iterator)return function*(){};
  if(k==='then')return undefined;if(k==='value'||k==='innerHTML'||k==='textContent')return'';if(k==='checked')return false;
  if(k==='length'||k==='scrollTop'||k==='offsetWidth'||k==='offsetHeight')return 0;if(k==='children'||k==='childNodes')return[];if(k==='style'||k==='dataset')return{};return SINK},
  set(){return true},apply(){return SINK}});
{const q=document.querySelector.bind(document),qa=document.querySelectorAll.bind(document);
  document.querySelector=s=>{if(!rc())return q(s);const v=MP.dom&&MP.dom[s];return v?Object.assign(Object.create(SINK),v,{classList:SINK,style:{}}):SINK};
  document.querySelectorAll=s=>rc()?[]:qa(s)}

/* ---- screen output inside a guest's context goes to that guest ---- */
const ORIG={};
function fxPush(k,...a){const g=G.player;if(!MP.fxq.has(g))MP.fxq.set(g,[]);MP.fxq.get(g).push([k,...a])}
const FXW={
  feed(html,cls='',btns,ttl=6000){fxPush('feed',html,cls,ttl);return SINK},
  ask(html,yes,no,cls=''){const id=MP.askId++,g=G.player;G.pendingAsks++;MP.asks.set(id,{g,yes,no});fxPush('ask',id,html,cls);setTimeout(()=>askAnswer(id,false),60000);},
  modal(html){fxPush('modal',html);G.modalOpen=true},
  closeModal(){fxPush('close');G.modalOpen=false},
  sfx(k){fxPush('sfx',k)},
  logOnly(html){fxPush('log',html)},
  centerOn(x,y,z){fxPush('center',x,y,z)},
  gameOver(){fxPush('gameover');G.hum.delete(G.player)}};
for(const k in FXW){ORIG[k]=window[k];window[k]=function(...a){return rc()?FXW[k].apply(this,a):ORIG[k].apply(this,a)}}
function askAnswer(id,yes){const a=MP.asks.get(id);if(!a)return;MP.asks.delete(id);if(!isHuman(a.g))return;
  inCtx(a.g,()=>{G.pendingAsks=Math.max(0,G.pendingAsks-1);const f=yes?a.yes:a.no;if(f)f()});MP.dirty=true}

/* ---- guest: commands go to the host ---- */
// purely local actions (opening panels, selecting, map modes) run on the guest itself
const LOCAL_ACTS=new Set(['tab','closebig','closeleft','closemodal','nation','me','alert','ptab','selunit','selcity','selcities','selall','selidle','unselcity','city',
  'amove','nkall','nkclear','aauto','aclear','selcore','censor','mode','save','load','svsave','svauto','svexport','svdel','music','proc','wardlg','justdlg','tradedlg','tdset',
  'bfix','bft','bfpay','reldlg','relgrp','relpup','relideo','formdlg','flagdlg','namedlg','lsdlg','lspick','lsprice','rebeldlg','psall','pscancel','mpdlg','mpinv','mpcopy','mpconn','mpkick']);
const GUEST_BLOCK=new Set(['svload','svimport','aggm','startpick','play']);
const FWD=['moveSelected','orderBoard','launchNuke','missileFire'];
function guestDom(){const o={};for(const el of document.querySelectorAll('#mbox input,#mbox select,#mbox textarea,#big input,#big select,#left input,#left select,#peacebar input,#peacebar select')){
    if(el.type==='radio'){if(el.checked&&el.name)o[`input[name=${el.name}]:checked`]={value:el.value,checked:true};continue}if(el.id)o['#'+el.id]={value:el.value,checked:el.checked}}return o}
function mpSend(f,args){const h=MP.host;if(!h)return;h.send({t:'cmd',f,a:enc(args),ui:uiEnc(uiGet()),dom:guestDom()})}
ORIG.act=act;window.act=function(a,d){
  // a guest on the start screen picks locally and asks the host for the nation
  if(G.switching&&(a==='startpick'||a==='play'||a==='mpswcancel'))return ORIG.act(a,d);
  if(MP.role==='guest'&&!G.started){if(a==='play')return guestClaim(G.startSel);if(a==='startpick')return ORIG.act(a,d)}
  if(MP.role==='host'&&G.started&&(a==='svload'||a==='svimport'))return feed('Loading a save is not available while hosting a multiplayer game.','warn',null,3500);
  if(MP.role==='guest'&&!LOCAL_ACTS.has(a)&&!a.startsWith('mp')){if(GUEST_BLOCK.has(a))return feed('Only the host can do that in a multiplayer game.','warn',null,2500);sfx('click');mpSend('act',[a,Object.assign({},d)]);return}
  return ORIG.act(a,d)};
for(const f of FWD){ORIG[f]=window[f];window[f]=function(...a){if(MP.role==='guest'){mpSend(f,a);return f==='orderBoard'?a[0].length:true}return ORIG[f].apply(this,a)}}

/* ---- host: run a guest's command in its context ---- */
function hostCmd(g,m){if(!isHuman(g)||!G.started)return;const fn=m.f==='act'?ORIG.act:FWD.includes(m.f)?ORIG[m.f]:null;if(!fn)return;
  const args=dec(m.a);if(m.f==='act'&&GUEST_BLOCK.has(args[0]))return;
  // guests may pause and resume; the host sets the speed
  if(m.f==='act'&&args[0]==='speed'){G.paused=+args[1].v===0;MP.dirty=true;return}
  MP.cmd=true;MP.dom=m.dom||{};
  try{inCtx(g,()=>{const b=dec(m.ui||{}),cur=uiGet();for(const k of GUI)if(k in b)cur[k]=b[k];
    if(!cur.sel||typeof cur.sel!=='object')cur.sel=uiBlank().sel;if(!(cur.sel.cities instanceof Set))cur.sel.cities=new Set();if(!(cur.sel.units instanceof Set))cur.sel.units=new Set();if(!(cur.msel instanceof Set))cur.msel=new Set();uiSet(cur);
    MP.uiIn.set(g,JSON.stringify(uiEnc(uiGet())));fn(...args)})}
  catch(e){console.error('guest command failed',m.f,e)}finally{MP.cmd=false;MP.dom=null;MP.dirty=true}}

/* ---- guest: effects and UI state from the host ---- */
function guestFx(m){if(m.ui){const b=dec(m.ui),cur=uiGet();for(const k in b)cur[k]=b[k];if(!(cur.msel instanceof Set))cur.msel=new Set();uiSet(cur)}
  for(const f of m.fx||[]){const [k,a,b,c]=f;
    if(k==='feed')ORIG.feed(a,b,null,c);
    else if(k==='ask'){const id=a;let done=false;const el=ORIG.feed(b,c,[['Accept','',()=>{done=true;MP.host&&MP.host.send({t:'askr',id,yes:true})}],['Decline','',()=>{done=true;MP.host&&MP.host.send({t:'askr',id,yes:false})}]],0);ORIG.sfx('alert');setTimeout(()=>{if(!done)el.remove()},60000)}
    else if(k==='modal')ORIG.modal(a);else if(k==='close')ORIG.closeModal();else if(k==='sfx')ORIG.sfx(a);else if(k==='log')ORIG.logOnly(a);
    else if(k==='center')ORIG.centerOn(a,b,c);else if(k==='gameover')ORIG.gameOver()}
  guestRefresh()}
function guestRefresh(){if(!G.started)return;if(G.leftMode)renderLeft();else $('#left').classList.add('hidden');if(G.bigTab)renderBig();else $('#big').classList.add('hidden');
  renderUnitBar();if(G.peaceSel)renderPeaceBar();else $('#peacebar').classList.add('hidden');
  for(const [on,f] of [[BF,renderBF],[RL,renderRL],[LS,renderLS],[TD,renderTrade]])if(on&&G.modalOpen)try{f()}catch(e){}renderSpeed();updateTop();G.mapDirty=true}

/* ================= STATE SYNC ================= */
const NSKIP=new Set(['nbrs','border','cl','lab']);
let BASE=null;
const r2=v=>typeof v==='number'?Math.round(v*100)/100:v;
// what changes hands or is built goes out at once; slow numbers (population, economy) every 10 days
const bSmall=b=>{const o={};for(const k in b)if(b[k])o[k]=b[k];return o};
const cityRow=c=>[c.owner,c.core,bSmall(c.b),G.hum.has(c.owner)?c.queue:c.queue.map(q=>({k:q.k,t:q.t,tot:q.tot,d:q.tot})),c.res,c.occ,c.cp,c.dmg?Math.round(c.dmg):0,c.dmgT||0];
const citySlow=c=>[Math.round(c.pop/1e3)*1e3,r2(c.econ),Math.round(c.upop/1e3)*1e3];
const RND=(k,v)=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*100)/100:v;
const provRow=p=>[p.owner,p.core,p.occ,Math.round(p.integ||0)];
const XK=['wars','factions','deals','reps','msl','fall','ten','disp','mkt','formed','nextId','aggMul','tenSeeded'];
const UPUB=['id','owner','t','n','x','y','eng','hitT','face','sea','landT','force','auto','am','xp','board','bmb'];
function unitPub(u){const o={};for(const k of UPUB)if(u[k]!==undefined)o[k]=k==='x'||k==='y'?Math.round(u[k]*100)/100:r2(u[k]);
  if(u.cargo&&u.cargo.length)o.cargo=u.cargo.map(c=>({t:c.t,n:r2(c.n),owner:c.owner}));o.mv=u.path.length?u.path[u.path.length-1]:0;return o}
function unitRow(u){const o={};for(const k in u){if(k==='path'||k==='wps'||k==='dead')continue;o[k]=k==='x'||k==='y'?Math.round(u[k]*100)/100:r2(u[k])}o.mv=u.path.length?u.path[u.path.length-1]:0;return o}
const i8b64=a=>{const b=new Int8Array(a.length);for(let i=0;i<a.length;i++)b[i]=Math.round(a[i]);let s='';const u=new Uint8Array(b.buffer);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
const b64i8=s=>{const t=atob(s),b=new Int8Array(t.length);for(let i=0;i<t.length;i++)b[i]=(t.charCodeAt(i)<<24)>>24;return Float32Array.from(b)};
function baseReset(){BASE={cpc:new Set(),fullT:0,natT:0,slowDay:G.day,cs:G.cities.map(c=>JSON.stringify(citySlow(c))),n:[],c:G.cities.map(c=>JSON.stringify(cityRow(c))),co:G.cities.map(c=>c.owner),p:G.provs.map(p=>JSON.stringify(provRow(p))),x:{},u:new Map(),gp:new Map(),day:G.day,cap:G.cap,opT:performance.now(),op:Int8Array.from(G.op,Math.round),ob:Int8Array.from(G.ob,Math.round)};
  for(const n of G.nations){const b={};for(const k in n)if(!NSKIP.has(k))b[k]=JSON.stringify(n[k] instanceof Set?[...n[k]]:n[k],RND);BASE.n[n.id]=b}
  for(const k of XK)BASE.x[k]=JSON.stringify(G[k]);for(const u of G.units)if(!u.dead)BASE.u.set(u.id,JSON.stringify(unitPub(u)))}
function hostDelta(){const now=performance.now(),full=G.day!==BASE.day||(MP.dirty&&now-BASE.fullT>400);if(full)BASE.fullT=now;
  const d={t:'d',day:G.day,gt:G.t,speed:G.speed,paused:G.paused,seed:SEED,hum:[...G.hum],names:[...MP.names]};
  // human nations every tick (top bar, panels); AI nations at most once a second
  const allN=now-BASE.natT>1000||(MP.dirty&&full);if(allN)BASE.natT=now;
  {const N={};for(const n of G.nations){if(!allN&&!G.hum.has(n.id))continue;const b=BASE.n[n.id]||(BASE.n[n.id]={});let o=null;
      for(const k in n){if(NSKIP.has(k))continue;const v=n[k] instanceof Set?[...n[k]]:n[k],j=JSON.stringify(v,RND);if(b[k]!==j){b[k]=j;(o||(o={}))[k]=JSON.parse(j)}}if(o)N[n.id]=o}
    if(Object.keys(N).length)d.N=N}
  if(G.day-BASE.slowDay>=10&&now-(BASE.slowT||0)>10000){BASE.slowDay=G.day;BASE.slowT=now;const CS=[];G.cities.forEach((c,i)=>{const j=JSON.stringify(citySlow(c));if(j!==BASE.cs[i]){BASE.cs[i]=j;CS.push([i,...citySlow(c)])}});if(CS.length)d.CS=CS}
  // between days only cities that changed hands or are being occupied are checked
  const C=[],cpc=BASE.cpc;G.cities.forEach((c,i)=>{if(!full&&c.owner===BASE.co[i]&&!c.cp&&!cpc.has(i))return;if(c.cp)cpc.add(i);else cpc.delete(i);
    const j=JSON.stringify(cityRow(c));if(j!==BASE.c[i]){BASE.c[i]=j;BASE.co[i]=c.owner;C.push([i,JSON.parse(j)])}});if(C.length)d.C=C;
  if(full){const P=[];G.provs.forEach((p,i)=>{const j=JSON.stringify(provRow(p));if(j!==BASE.p[i]){BASE.p[i]=j;P.push([i,provRow(p)])}});if(P.length)d.P=P}
  const X={};for(const k of XK){const j=JSON.stringify(G[k]);if(j!==BASE.x[k]){BASE.x[k]=j;X[k]=G[k]}}if(Object.keys(X).length)d.X=X;
  if(G.cap!==BASE.cap){BASE.cap=G.cap;BASE.op=Int8Array.from(G.op,Math.round);BASE.ob=Int8Array.from(G.ob,Math.round);BASE.opT=now;d.O={cap:G.cap,op:i8b64(G.op),ob:i8b64(G.ob)}}
  else if(now-BASE.opT>3000){BASE.opT=now;const ch=[];for(const [a,B] of [[G.op,BASE.op],[G.ob,BASE.ob]]){const c=[];for(let i=0;i<a.length;i++){const v=Math.round(a[i]);if(v!==B[i]){B[i]=v;c.push(i,v)}}ch.push(c)}if(ch[0].length||ch[1].length)d.OD=ch}
  const U=[],seen=new Set();for(const u of G.units){if(u.dead)continue;seen.add(u.id);const r=unitPub(u),j=JSON.stringify(r);if(BASE.u.get(u.id)!==j){BASE.u.set(u.id,j);U.push(r)}}
  const del=[];for(const id of BASE.u.keys())if(!seen.has(id)){BASE.u.delete(id);del.push(id)}if(U.length)d.U=U;if(del.length)d.D=del;
  d.B=G.blasts.map(b=>({x:b.x,y:b.y,age:now-b.t}));
  BASE.day=G.day;if(full)MP.dirty=false;return d}
// each guest also gets the full paths of its own units (for the route lines and waypoints)
function guestPaths(g){const m=BASE.gp.get(g)||new Map(),out=[];BASE.gp.set(g,m);for(const u of G.units){if(u.dead||u.owner!==g)continue;const r=unitRow(u),j=JSON.stringify([r,u.path,u.wps||null]);if(m.get(u.id)!==j){m.set(u.id,j);out.push([u.id,u.path,u.wps||null,r])}}return out}
function hostSnap(){const s=buildSave();s.units=G.units.filter(u=>!u.dead).map(u=>Object.assign({},u));s.seed=SEED;s.speed=G.speed;s.paused=G.paused;s.names=[...MP.names];return s}
function hostTick(){if(MP.role!=='host'||!G.started||!MP.peers.size)return;if(!BASE)baseReset();
  const d=hostDelta(),need=[...MP.peers].filter(([g,p])=>p.needSnap),resync=performance.now()-MP.lastSnap>60000;
  for(const [g,p] of MP.peers){if(p.needSnap)continue;d.GP=guestPaths(g);p.send(d);if(p.fxb){p.send({t:'fx',fx:p.fxb.fx,ui:p.fxb.ui});p.fxb=null}}
  if(need.length||resync){MP.lastSnap=performance.now();const s=hostSnap();for(const [g,p] of MP.peers)if(p.needSnap||resync){p.needSnap=false;BASE.gp.delete(g);guestPaths(g);p.send({t:'snap',s,nation:g})}}}

/* ---- guest side ---- */
function natDefaults(n){return Object.assign({lastWarEnd:-9999,puppetSince:0,cd:{},gifts:{},threat:-1,spent:0,spentLast:0,stabF:[]},n,{allies:new Set(n.allies||[]),sanc:new Set(n.sanc||[]),nbrs:new Set(),border:new Map(),cl:[]})}
function guestDerive(owners){for(const n of G.nations){n.cl=[]}for(const c of G.cities){const n=G.nations[c.owner];if(n)n.cl.push(c)}
  G.capSet=new Set(G.cities.filter(c=>c.cp));G.umap=new Map(G.units.map(u=>[u.id,u]));rebuildWarSet();if(owners){recomputeBorders();G.bordersDirty=false}G.mapDirty=true}
function guestSnap(s,me){G.day=s.day;G.t=s.t??s.day;G.formed=s.formed||{};G.mkt=s.mkt;G.nextId=s.nextId;G.aggMul=s.aggMul;G.cap=s.cap;
  G.nations=s.nations.map(natDefaults);
  s.provs.forEach((a,i)=>{const p=G.provs[i];[p.owner,p.core,p.occ,p.integ]=a;p.pp=null});
  s.cities.forEach((a,i)=>{const c=G.cities[i];[c.owner,c.core,c.b,c.queue,c.res,c.pop,c.econ,c.occ,c.cp,c.upop,c.dmg,c.dmgT]=a;c.dmg=c.dmg||0;c.b=Object.assign(B0(),c.b)});
  const keep=G.sel.units;G.units=s.units;for(const u of G.units)u.path=u.owner===me?u.path:(u.path&&u.path.length?[u.path[u.path.length-1]]:[]);
  G.wars=s.wars;G.factions=s.factions;G.deals=s.deals;G.reps=s.reps||[];G.fall=s.fall||[];G.ten=s.ten||{};G.disp=s.disp||{};G.tenSeeded=!!s.ten;G.msl=s.msl||[];G.blasts=[];
  G.op=Float32Array.from(s.op);G.ob=Float32Array.from(s.ob);G.hum=new Set(s.hum||[]);MP.names=new Map(s.names||[]);SEED=s.seed??SEED;G.speed=s.speed;G.paused=s.paused;
  for(const id of [...keep])if(!G.units.some(u=>u.id===id))keep.delete(id);guestDerive(true)}
function guestDelta(d){G.day=d.day;if(Math.abs(d.gt-G.t)>.5||d.paused)G.t=d.gt;MP.ht=d.gt;const sp=G.speed!==d.speed||G.paused!==d.paused;G.speed=d.speed;G.paused=d.paused;if(sp)renderSpeed();SEED=d.seed;G.hum=new Set(d.hum);MP.names=new Map(d.names||[]);let owners=false;
  if(d.N)for(const id in d.N){let n=G.nations[id];if(!n){n=G.nations[id]=natDefaults({id:+id})}for(const k in d.N[id]){const v=d.N[id][k];n[k]=k==='allies'||k==='sanc'?new Set(v):v}}
  if(d.C)for(const [i,a] of d.C){const c=G.cities[i];if(c.owner!==a[0])owners=true;[c.owner,c.core,c.b,c.queue,c.res,c.occ,c.cp,c.dmg,c.dmgT]=a;c.b=Object.assign(B0(),c.b)}
  if(d.CS)for(const [i,p,e,u] of d.CS){const c=G.cities[i];c.pop=p;c.econ=e;c.upop=u}
  if(d.P)for(const [i,a] of d.P){const p=G.provs[i];if(p.owner!==a[0]||p.core!==a[1])owners=true;[p.owner,p.core,p.occ,p.integ]=a}
  if(d.X)for(const k in d.X)G[k]=d.X[k];
  if(d.O){G.cap=d.O.cap;G.op=b64i8(d.O.op);G.ob=b64i8(d.O.ob)}
  if(d.OD){const [a,b]=d.OD;for(let i=0;i<a.length;i+=2)G.op[a[i]]=a[i+1];for(let i=0;i<b.length;i+=2)G.ob[b[i]]=b[i+1]}
  if(d.U)for(const r of d.U){let u=G.umap.get(r.id);const mv=r.mv;delete r.mv;
    if(!u){u=Object.assign({path:[]},r);G.units.push(u);G.umap.set(u.id,u)}else{const x=u.x,y=u.y;Object.assign(u,r);u.tx=r.x;u.ty=r.y;u.x=x;u.y=y}
    if(u.owner!==G.player)u.path=mv?[mv]:[]}
  if(d.D){const del=new Set(d.D);G.units=G.units.filter(u=>!del.has(u.id));for(const id of d.D){G.umap.delete(id);G.sel.units.delete(id)}}
  if(d.GP)for(const [id,p,w,r] of d.GP){const u=G.umap.get(id);if(u){const x=u.x,y=u.y;if(r){Object.assign(u,r);u.x=x;u.y=y}u.path=p;u.wps=w||undefined}}
  if(d.B){const now=performance.now();G.blasts=d.B.map(b=>({x:b.x,y:b.y,t:now-b.age}))}
  guestDerive(owners)}
// every frame on a guest: glide units toward their latest positions, keep the clock running between updates
function mpGuestFrame(dt){if(!G.started)return;const k=Math.min(1,dt/180);
  if(!G.paused&&MP.ht!=null)G.t=Math.min(MP.ht+.6,G.t+dt/SPEEDS[G.speed||2]);
  for(const u of G.units){if(u.tx==null)continue;const dx=wrapD(u.tx-u.x),dy=u.ty-u.y;if(Math.abs(dx)>20*S||Math.abs(dy)>20*S||Math.abs(dx)+Math.abs(dy)<.01){u.x=u.tx;u.y=u.ty;u.tx=null;continue}u.x=wrapX(u.x+dx*k);u.y+=dy*k}}

/* ---- connection events (called by js/net.js / js/lobby.js) ---- */
function hostMsg(g,m){if(m.t==='cmd')hostCmd(g,m);else if(m.t==='askr')askAnswer(m.id,!!m.yes);else if(m.t==='resync'){const p=MP.peers.get(g);if(p)p.needSnap=true}else if(m.t==='name'){MP.names.set(g,String(m.name||'').slice(0,24));MP.dirty=true}}
function guestMsg(m){if(m.t==='snap'){
    // no nation yet (choosing on the start screen): just bring the world up to date
    if(m.nation<0){if(!G.started){guestSnap(m.s,-1);if($('#slist'))renderStartList()}return}
    const first=!G.started,sw=!first&&m.nation!==G.player,old=G.player;guestSnap(m.s,m.nation);if(sw)localSwitch(m.nation,old);if(first){if(typeof LB!=='undefined')LB.mode=null;ORIG.closeModal();startGame(m.nation);MP.me=m.nation;feed('Connected to the host. You lead your nation exactly as in single-player; the host runs the world.','good',null,8000)}guestRefresh()}
  else if(m.t==='d'){if(G.started)guestDelta(m)}else if(m.t==='fx'){if(G.started)guestFx(m)}else if(m.t==='chat')chatFromHost(m);else if(typeof lobbyMsg==='function')lobbyMsg(m)}
function guestLeft(g){const n=nat(g),nm=MP.names.get(g)||'A player';(MP.left||(MP.left=new Set())).add(g);MP.peers.delete(g);HUI.delete(g);if(G.started&&G.hum.has(g)){G.hum.delete(g);MP.dirty=true;
  feed(`<b>${esc(nm)}</b> disconnected. The AI now runs ${n?flag(n,'sm')+' <b>'+esc(n.name)+'</b>':'their nation'}; they can rejoin with the room code and pick it again.`,'warn',null,10000)}
  for(const [id,a] of MP.asks)if(a.g===g)MP.asks.delete(id)}
function hostLost(){if(!G.started)return;MP.role=null;MP.host=null;G.hum=new Set([G.player]);G.paused=true;renderSpeed();
  ORIG.modal(`<div class="ph"><h2>Connection to the host lost</h2></div><div class="pb"><p>The multiplayer game has ended for you. You can keep playing this world on your own from where it stopped (the AI takes over the other players), or reload to start again.</p><div class="btns"><button data-act="closemodal">Keep playing offline</button><button onclick="location.reload()">Main menu</button></div></div>`);sfx('alert')}
// closing the tab ends the connection at once instead of waiting for it to time out
addEventListener('pagehide',()=>{if(MP.host)MP.host.close();for(const p of MP.peers.values())p.close()});
function mpStartTick(){if(!MP.tick)MP.tick=setInterval(()=>mpHostClock(performance.now()),200)}
// called by the 200 ms interval and, while the tab is hidden, by the worker clock in main.js
function mpHostClock(t){if(t-(MP.lastTick||0)<180)return;MP.lastTick=t;hostTick()}
