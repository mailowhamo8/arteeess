'use strict';
/* ================= WARS =================
   Justification, declaring war, war score, peace deals, capitulation, elimination. */
function justNeed(a,b,type){const A=nat(a),B=nat(b),cc=G.cities.filter(c=>c.owner===b).length;let d=cc<=1?20:cc<=3?45:75;d*=IDEO[A.ideo].just;if(type==='subjugation')d*=1.2;if(type==='partition')d*=1.15;if(type==='regime')d*=.7;if(A.ideo==='dem'&&B.ideo==='dem')d*=1.5;if(op(a,b)<-50)d*=.8;return Math.round(d)}
function startJustify(a,b,type){const A=nat(a);if(friendly(a,b)||atWar(a,b)||A.just[b]||A.overlord>=0)return false;A.just[b]={type,p:0,need:justNeed(a,b,type),ready:false,done:0};notifyJust(A,nat(b),type);return true}
function notifyJust(A,B,type){const rg=type==='regime';addOp(B.id,A.id,-30,-8);for(const m of G.nations)if(m.alive&&m.id!==A.id&&m.id!==B.id&&op(m.id,B.id)>30&&!(rg&&m.ideo===A.ideo))addOp(m.id,A.id,rg?-3:-6);
  const txt=`${flag(A,'sm')} <b>${esc(A.name)}</b> is justifying a war of <b>${goalName(type)}</b> against ${flag(B,'sm')} <b>${esc(B.name)}</b>.`;
  if(isHuman(B.id)){pushP(B.id);try{feed(txt,'war');sfx('alert')}finally{popP()}}else news(txt,[A.id,B.id],'warn',6000)}
function declareWar(a,b,goal){
  if(atWar(a,b)||!nat(a).alive||!nat(b).alive)return null;const A=nat(a),B=nat(b);
  if(A.allies.has(b)){A.allies.delete(b);B.allies.delete(a)}
  const w={id:G.nextId++,att:[a],def:[b],la:a,ld:b,goal,start:G.day,lastPeace:G.day,name:`${A.name}–${B.name} War`};G.wars.push(w);delete A.just[b];
  const inW=i=>w.att.includes(i)||w.def.includes(i),askPlayer=[];
  for(const n of G.nations){if(!n.alive||inW(n.id))continue;const i=n.id;if(friendly(i,a)&&friendly(i,b))continue;
    const strongD=n.overlord===b||B.overlord===i||(B.faction>=0&&n.faction===B.faction)||(B.overlord>=0&&n.overlord===B.overlord);
    if(strongD){if(isHuman(i)&&!(B.overlord===i||n.overlord===b))askPlayer.push([i,'def',`${esc(A.name)} attacked your faction member ${esc(B.name)}. Join the war?`]);else w.def.push(i);continue}
    if(B.allies.has(i)){if(isHuman(i))askPlayer.push([i,'def',`${esc(A.name)} declared war on your ally ${esc(B.name)}. Honor the alliance?`]);else if(op(i,b)>30&&rnd()<.75)w.def.push(i);continue}
    // the player's puppets are not dragged into the player's own offensives: the player calls them in (they always accept)
    if(n.overlord===a){if(!isHuman(a))w.att.push(i)}
    else if(isHuman(i)&&A.allies.has(i)&&op(a,i)>0)askPlayer.push([i,'att',`Your ally ${esc(A.name)} declared war on ${esc(B.name)} and asks us to join the offensive.`]);
    else if(A.faction>=0&&n.faction===A.faction&&op(i,b)<-10){if(isHuman(i))askPlayer.push([i,'att',`Your faction member ${esc(A.name)} attacked ${esc(B.name)}. Join the offensive?`]);else if(rnd()<.5)w.att.push(i)}}
  // regime change costs less at home and abroad (nothing is annexed); nations sharing our ideology do not mind it
  const rg=goal==='regime';A.stability-=(A.ideo==='dem'?8:3)*(rg?.5:1);B.stability+=4;addOp(b,a,-50,-15);
  for(const m of G.nations)if(m.alive&&m.id!==a&&m.id!==b&&!(rg&&m.ideo===A.ideo))addOp(m.id,a,(B.ideo==='dem'&&m.ideo==='dem'?-15:-5)*(rg?.5:1));
  rebuildWarSet();
  const txt=`${flag(A,'sm')} <b>${esc(A.name)}</b> declared war on ${flag(B,'sm')} <b>${esc(B.name)}</b> (${goal}).${w.att.length+w.def.length>2?` ${w.att.length+w.def.length} nations involved.`:''}`;
  // each human in the war gets the alert; everyone else gets it as world news
  for(const h of humans())inCtx(h,()=>{if(inW(h)){feed(txt,'war',null,12000);sfx(h===b?'declared':w.def.includes(h)?'enemywar':'war')}else news1(txt,[a,b],'war',6000,op(h,a)<-30||atWar(h,a)?'enemywar':0)});
  // Calls to arms are important, so they bypass the proposal throttle
  for(const [h,side,txt2] of askPlayer)inCtx(h,()=>ask(txt2,()=>{if(G.wars.includes(w)&&!inW(G.player)){if(joinBlock(w,G.player,side))return feed(joinBlock(w,G.player,side)+'.','warn',null,3500);joinSide(w,G.player,side);sfx('war')}},()=>{const L=leaderOf(w,side);if(nat(L)?.allies.has(G.player))addOp(L,G.player,side==='def'?-12:-4)},'war'));
  return w;
}
function warScore(w,side){const mine=side==='att'?w.att:w.def,th=side==='att'?w.def:w.att;let g=0,l=0,tm=1,tt=1;
  for(const c of G.cities){const v=c.econ+1;if(th.includes(c.core))tt+=v;if(mine.includes(c.core))tm+=v;
    if(c.occ&&c.occ.w===w.id){if(mine.includes(c.owner)&&th.includes(c.occ.from))g+=v;else if(th.includes(c.owner)&&mine.includes(c.occ.from))l+=v}}
  const ms=mine.reduce((s,i)=>s+nat(i).str,0),ts=th.reduce((s,i)=>s+nat(i).str,0);
  return clamp(g/tt-l/tm+(ms-ts)/(ms+ts+1)*.25,-1,1)}
function aiAcceptPeace(L,w,t){const n=nat(L),side=sideOf(w,L),s=warScore(w,side),capLost=G.cities[n.origCap]&&G.cities[n.origCap].owner!==L,days=G.day-w.start;let need;
  if(t.type==='white'){if(n.rebel&&side==='att')return s<-.15||days>720;return s<.12||n.warEx>35||(days>420&&s<.25)}
  need=t.type==='annex'?-.18:t.type==='liberate'?-.25:-.42;if(t.treasury)need-=.06;if(capLost)need+=.15;if(n.warEx>40)need+=.12;return s<=need}
function proposePeace(from,w,t,side){
  const other=side==='att'?w.ld:w.la,F=nat(from),win=side;
  const txt=t.type==='white'?'white peace':t.type==='annex'?'annexation of occupied cities':t.type==='puppet'?'becoming their puppet':'liberation terms';
  if(isHuman(other)){pushP(other);try{if(!canAskPlayer(from,'peace'))return;ask(`${flag(F,'sm')} <b>${esc(F.name)}</b> offers peace: <b>${txt}</b>${t.treasury?' + seizing half your treasury':''}.`,()=>endWar(w,win,t.type,t.treasury),null,'warn');return}finally{popP()}}
  if(aiAcceptPeace(other,w,t))endWar(w,win,t.type,t.treasury);
}
/* Anti border-gore: from the provinces a winner could annex, keep only land that connects to the winner's
   own territory (directly or through other annexed provinces), and hand over small pockets of the loser
   that the new border would cut off. Returns Map(province -> new owner). */
function tidyBorders(cand,w,W,L){const out=new Map();let grew=true;
  while(grew){grew=false;for(const [p,o] of cand){if(out.has(p))continue;
    if(p.nb.some(e=>{if(e.sea)return false;const q=G.provs[e.to];return(q.owner===o&&(!q.occ||q.occ.w!==w.id))||out.get(q)===o})){out.set(p,o);grew=true}}}
  // islands with no land neighbours may be taken over a short stretch of sea
  for(const [p,o] of cand)if(!out.has(p)&&p.nb.every(e=>e.sea)&&p.nb.some(e=>G.provs[e.to].owner===o||out.get(G.provs[e.to])===o))out.set(p,o);
  const after=q=>out.has(q)?out.get(q):(q.occ&&q.occ.w===w.id?q.occ.from:q.owner);
  const seen=new Set();
  for(const p of G.provs){const a=after(p);if(!L.includes(a)||seen.has(p))continue;
    const comp=[p],st=[p],outs=new Set(),capP=(G.cities[nat(a).capital]||{}).prov;seen.add(p);let hasCap=false,coast=false;
    while(st.length){const x=st.pop();if(x.id===capP)hasCap=true;for(const e of x.nb){const q=G.provs[e.to];if(e.sea){coast=true;continue}const qa=after(q);
      if(qa===a){if(!seen.has(q)){seen.add(q);comp.push(q);st.push(q)}}else outs.add(qa)}}
    if(!hasCap&&comp.length<=4&&outs.size===1&&!(coast&&comp.length>2)){const o=[...outs][0];if(W.includes(o))for(const q of comp)out.set(q,o)}}
  return out}
// Hand land back / over at the end of a war. clean=true applies the border tidying above.
function settleLand(w,W,L,type,clean){
  const occP=G.provs.filter(p=>p.occ&&p.occ.w===w.id);let take=new Map();
  if(type==='annex'){for(const p of occP)if(W.includes(p.owner)&&L.includes(p.occ.from))take.set(p,p.owner);if(clean&&take.size)take=tidyBorders(take,w,W,L)}
  const touched=new Set(occP);
  for(const p of occP){if(take.has(p))continue;
    if(type==='liberate'&&W.includes(p.owner)&&L.includes(p.occ.from)&&p.core!==p.occ.from&&nat(p.core).alive)p.owner=p.core;
    else if(nat(p.occ.from).alive)p.owner=p.occ.from;p.occ=null}
  for(const [p,o] of take){p.owner=o;p.occ=null;p.integ=0;touched.add(p)}
  for(const p of touched)syncProvCities(p);
  // cities held inside provinces that did not change hands go back to the province owner
  for(const c of G.cities)if(c.occ&&c.occ.w===w.id){c.owner=G.provs[c.prov].owner;c.occ=null;c.cp=null}
  G.mapDirty=true;G.bordersDirty=true}
function endWar(w,win,type,treasury,tidy){
  if(!G.wars.includes(w))return;
  const W=win==='att'?w.att:w.def,L=win==='att'?w.def:w.att,winL=win==='att'?w.la:w.ld,losL=win==='att'?w.ld:w.la;
  settleLand(w,W,L,type,tidy??!isHuman(winL));
  if(type==='puppet'){const l=nat(losL);if(l.alive&&!l.rebel)setOverlord(l,winL)}
  if(type==='regime')regimeChange(losL,winL);
  if(type==='liberate')for(const n of G.nations)if(n.overlord===losL){n.overlord=-1}
  if(treasury){const l=nat(losL),t=Math.max(0,l.money*.5);l.money-=t;nat(winL).money+=t}
  for(const i of [...w.att,...w.def])if(nat(i))nat(i).lastWarEnd=G.day;
  G.wars.splice(G.wars.indexOf(w),1);rebuildWarSet();expelUnits();G.bordersDirty=true;
  const txt=`Peace: <b>${esc(w.name)}</b> ended — ${type==='white'?'white peace':`${esc(nat(winL).name)} won (${type})`}.`;
  for(const h of humans())inCtx(h,()=>{if(w.att.includes(h)||w.def.includes(h)){feed(txt,'good',null,10000);sfx('peace')}else news1(txt,[winL,losL],'good',5000)});
  for(const n of G.nations)if(n.alive&&!G.cities.some(c=>c.owner===n.id))eliminate(n.id,winL);
}
// One nation leaves a war early. keepTaken: land the other side took from it stays taken.
function leaveWar(w,i,keepTaken){const s=sideOf(w,i);if(!s)return;const os=w[s==='att'?'def':'att'];
  for(const p of G.provs){if(!p.occ||p.occ.w!==w.id)continue;
    if(p.occ.from===i&&os.includes(p.owner)){if(keepTaken){p.occ=null;p.integ=0}else p.owner=i,p.occ=null;syncProvCities(p)}
    else if(p.owner===i&&nat(p.occ.from).alive){p.owner=p.occ.from;p.occ=null;syncProvCities(p)}}
  for(const c of G.cities)if(c.occ&&c.occ.w===w.id&&(c.owner===i||c.occ.from===i)){c.owner=G.provs[c.prov].owner;c.occ=null;c.cp=null}
  w[s].splice(w[s].indexOf(i),1);if(w.la===i)w.la=w.att[0];if(w.ld===i)w.ld=w.def[0];
  rebuildWarSet();expelUnits();G.bordersDirty=true;G.mapDirty=true}
function checkCapitulation(i){const n=nat(i);if(!n.alive||!n.atWar)return;let tot=0,own=0;for(const c of G.cities)if(c.core===i){tot+=c.econ;if(c.owner===i)own+=c.econ}
  const capLost=G.cities[n.origCap]&&G.cities[n.origCap].owner!==i;if(tot&&own/tot<.3&&capLost)capitulate(i)}
function capitulate(i){const n=nat(i);const txt=`${flag(n,'sm')} <b>${esc(n.name)}</b> has capitulated.`;if(isHuman(i)){pushP(i);try{feed(txt,'war');}finally{popP()}}else news(txt,[i],'war');
  for(const w of [...G.wars]){const s=sideOf(w,i);if(!s)continue;const other=s==='att'?'def':'att';
    if(w.la===i||w.ld===i){const g=other==='att'?(w.goal==='subjugation'?'puppet':w.goal==='liberation'?'liberate':w.goal==='regime'?'regime':'annex'):(w.goal==='independence'?'puppet':'annex');endWar(w,other,g,true)}
    else leaveWar(w,i,true)}
  G.bordersDirty=true}
/* A nation whose land is all formally annexed ceases to exist: it keeps only its cores (and its name and flag),
   so it can still be released or returned later. Everything diplomatic it had is wiped. */
function wipeFormer(i){const n=nat(i);n.sanc=new Set();n.allies=new Set();n.just={};n.atWar=false;n.nukes=0;
  for(const m of G.nations){m.allies.delete(i);m.sanc.delete(i);if(m.just)delete m.just[i];if(m.overlord===i)m.overlord=-1}
  G.deals=G.deals.filter(d=>d.from!==i&&d.to!==i);G.reps=(G.reps||[]).filter(r=>r.from!==i&&r.to!==i);
  for(const k of Object.keys(G.ten||{})){const [a,b]=k.split('_').map(Number);if(a===i||b===i)delete G.ten[k]}
  for(const k of Object.keys(G.disp||{})){const [a,b]=k.split('_').map(Number);if(a===i||b===i)delete G.disp[k]}
  if(G.msl){G.msl=G.msl.filter(m=>m.o!==i);for(const id of [...G.msel])if(!G.msl.some(m=>m.id===id))G.msel.delete(id)}}
// Daily: remove nations with no land of their own left. A nation that is only occupied (at war, its cities
// held as occupations) still exists until a peace deal formally annexes the land.
function formerNations(){deadLand();for(const n of G.nations){if(!n.alive)continue;
    if(G.cities.some(c=>c.owner===n.id||(c.occ&&c.occ.from===n.id)))continue;
    const by=G.cities.find(c=>c.core===n.id)?.owner;eliminate(n.id,by!=null&&by!==n.id?by:null)}
  // leftovers from older saves: anything still pointing at a nation that no longer exists
  for(const n of G.nations){if(!n.alive){if(n.sanc.size||n.allies.size||G.deals.some(d=>d.from===n.id||d.to===n.id))wipeFormer(n.id);continue}
    for(const t of n.sanc)if(!nat(t)?.alive)n.sanc.delete(t);for(const t of n.allies)if(!nat(t)?.alive)n.allies.delete(t)}}
// Land left in the hands of a nation that no longer exists (older saves, or a peace that handed land to a nation
// already gone): if it still holds cities it is re-established there as a living country; provinces whose
// cities all belong to others follow their cities
function deadLand(){let ch=false;
  for(const n of G.nations){if(n.alive||!G.cities.some(c=>c.owner===n.id))continue;
    n.alive=true;n.atWar=false;n.overlord=-1;n.faction=-1;n.warEx=0;n.stability=Math.max(n.stability||0,35);relocateCapital(n);ch=true;
    if(n.origCap==null||G.cities[n.origCap]?.owner!==n.id)n.origCap=n.capital;
    news(`${flag(n,'sm')} <b>${esc(n.name)}</b> has re-established itself in the territory it still holds.`,[n.id],'warn')}
  for(const p of G.provs){if(!p.cities.length||(nat(p.owner)?.alive&&p.cities.some(id=>G.cities[id].owner===p.owner||G.cities[id].occ)))continue;const m=new Map();for(const id of p.cities){const o=G.cities[id].owner;if(nat(o)?.alive)m.set(o,(m.get(o)||0)+Math.sqrt(G.cities[id].upop)+1)}
    let best=-1,bv=-1;for(const [k,v] of m)if(v>bv){bv=v;best=k}if(best>=0){p.owner=best;p.occ=null;ch=true}}
  if(ch){rebuildWarSet();G.bordersDirty=true;G.mapDirty=true}}
function eliminate(i,by){const n=nat(i);if(!n.alive)return;
  for(const w of [...G.wars]){const s=sideOf(w,i);if(!s)continue;if(w[s].length===1){endWar(w,s==='att'?'def':'att','annex',false);continue}w[s].splice(w[s].indexOf(i),1);if(w.la===i)w.la=w.att[0];if(w.ld===i)w.ld=w.def[0]}
  n.alive=false;leaveFaction(i,true);for(const u of G.units)if(u.owner===i)killUnit(u);pruneUnits();
  for(const m of G.nations){m.allies.delete(i);m.sanc.delete(i);delete m.just[i];if(m.overlord===i)m.overlord=-1}
  leaveFaction(i);n.overlord=-1;wipeFormer(i);rebuildWarSet();G.bordersDirty=true;
  if(by!=null&&nat(by))news(`${flag(n,'sm')} <b>${esc(n.name)}</b> has ceased to exist (${esc(nat(by).name)}).`,[i,by],'war');
  if(isHuman(i)){pushP(i);try{gameOver();}finally{popP()}}
}

/* ---- Regime change ----
   A war goal that takes no land: the winner installs a government of its own ideology and the loser becomes
   its ally. The new government is only as stable as its support at home, so it can fall again later. */
const GOALN={conquest:'conquest',subjugation:'subjugation',liberation:'liberation',partition:'occupation & partition',regime:'regime change',independence:'independence'};
const goalName=g=>GOALN[g]||g;
function regimeChange(l,by){const L=nat(l),B=nat(by);if(!L?.alive||!B?.alive||L.rebel)return;const old=L.ideo;
  if(L.overlord>=0&&L.overlord!==by)L.overlord=-1;leaveFaction(l);
  if(old!==B.ideo){changeIdeo(L,B.ideo);L.support[B.ideo]=Math.max(L.support[B.ideo]||0,45);if(L.support[old]!=null)L.support[old]*=.7}
  L.stability=Math.min(L.stability,45);L.allies.add(by);B.allies.add(l);
  const k1=l*G.cap+by,k2=by*G.cap+l;G.op[k1]=Math.max(G.op[k1],55);G.ob[k1]=Math.max(G.ob[k1],45);G.op[k2]=Math.max(G.op[k2],50);G.ob[k2]=Math.max(G.ob[k2],40);
  L.regimeBy=by;L.regimeDay=G.day;
  const txt=`${flag(L,'sm')} <b>${esc(L.name)}</b> has a new ${IDEO[L.ideo].n.toLowerCase()} government installed by ${flag(B,'sm')} <b>${esc(B.name)}</b> and is now its ally.`;
  if((isHuman(by)||isHuman(l)))forP([by,l],()=>{feed(txt,'good',null,8000)});else news(txt,[l,by],'warn',6000)}
