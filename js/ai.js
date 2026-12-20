'use strict';
/* ================= AI =================
   Each AI nation thinks once a week (aiTick) and moves armies every few days (aiArmies).
   Design goals: survive first, build friendships and rivalries slowly, only fight wars it can win,
   rest after wars, and rarely bother the player. */
function aiTick(n){aiEconomy(n);aiRecruit(n);aiDiplo(n);aiWarMgmt(n);aiPuppets(n);aiAirDefense(n);aiBorderFix(n);releaseTick(n);aiIdentityTick(n);aiFormables(n);aiResearch(n)}
/* Reactions to bombing raids (weekly): every recently bombed city gets anti-air guns (an idle gun battery is sent there,
   otherwise one is bought, in the city itself if it is free), and a nation without enough fighters buys them at a base
   to intercept. Guns sent to guard a city stay there (aiArmies) until the raids have stopped for a month. */
const raided=(c,d=21)=>c.air!=null&&G.day-c.air<=d;
function aaNear(n,c){let s=0;forNear(c.x,c.y,1.2*S,e=>{if(!e.dead&&e.owner===n.id&&e.t==='aa'&&(e.x-c.x)**2+(e.y-c.y)**2<=(1.2*S)**2)s+=uB(e)});
  for(const q of c.queue)if(q.t==='aa')s+=1;return s}
function aiAirDefense(n){if(!n.atWar)return;const hit=n.cl.filter(c=>raided(c,14)).sort((a,b)=>b.upop-a.upop).slice(0,4);if(!hit.length)return;
  const my=G.units.filter(u=>!u.dead&&u.owner===n.id);
  for(const c of hit){const want=(c.id===n.capital||c.upop>2e6?2:1)+((c.dmg||0)>40?1:0);if(aaNear(n,c)>=want)continue;
    let g=null,bd=(15*S)**2;for(const u of my){if(u.t!=='aa'||u.guard!=null&&raided(G.cities[u.guard]))continue;const d=(u.x-c.x)**2+(u.y-c.y)**2;if(d<bd){bd=d;g=u}}
    if(g){g.guard=c.id;orderMove(g,c.x+rr(-1,1),c.y+rr(-1,1),true);continue}
    if(n.money<UNITS.aa.cost*2)continue;
    const spot=[c,...n.cl.filter(k=>k!==c&&(k.x-c.x)**2+(k.y-c.y)**2<(1.1*S)**2)].find(k=>!k.cp&&!canRecruit(n,k,'aa'));if(spot)recruit(n,spot,'aa')}
  // fighters to intercept: roughly one wing per enemy bomber wing over our cities
  const foeB=new Set();for(const c of hit)forNear(c.x,c.y,3*S,e=>{if(!e.dead&&e.t==='bomb'&&atWar(n.id,e.owner))foeB.add(e)});
  const needF=[...foeB].reduce((s,e)=>s+uB(e),0)-(n.ucount.fig||0)/UNITS.fig.B;
  if(needF>0&&n.money>UNITS.fig.cost*3){const base=n.cl.filter(k=>k.b.base&&!k.cp&&!canRecruit(n,k,'fig')).sort((a,b)=>((a.x-hit[0].x)**2+(a.y-hit[0].y)**2)-((b.x-hit[0].x)**2+(b.y-hit[0].y)**2))[0];if(base)recruit(n,base,'fig')}}
// AI air wings: fighters first go after enemy bombers over our land; bombers that have lost 40% to flak go home to rest,
// otherwise hit the nearest enemy army, or failing that bomb the nearest poorly defended enemy city (hitting back first at
// whoever has been bombing us)
// a bomber wing that has lost 40% since it was last at full strength (out of combat) breaks off and rests at home
function aiBomberRetreat(n,u){if(u.t!=='bomb')return false;if(u.rest&&G.day<u.rest)return true;
  const calm=u.eng==null&&G.day-(u.flak??-99)>5;if(u.n0==null||calm&&!u.path.length)u.n0=u.n;if(u.n>=u.n0*.6)return false;
  let h=null,bd=1e18;for(const c of n.cl){if(c.cp||raided(c,7))continue;const d=((c.x-u.x)**2+(c.y-u.y)**2)*(c.b.base?.5:1);if(d<bd){bd=d;h=c}}
  u.n0=null;if(!h)return false;u.eng=null;orderMove(u,h.x,h.y,true);u.rest=G.day+20;if(u.owner!==G.player&&atWar(G.player,u.owner)&&G.day-(G.bRet??-9)>3){G.bRet=G.day;feed(`Badly hurt ${esc(n.name)} bomber groups are turning back.`,'good',null,3000)}return true}
function aiAir(n,u,U){
  if(u.rest&&G.day<u.rest)return;u.rest=0;
  let best=null,bd=(8*S)**2;
  if(u.t==='fig')forNear(u.x,u.y,8*S,e=>{if(e.t!=='bomb'||!atWar(n.id,e.owner))return;const d=(e.x-u.x)**2+(e.y-u.y)**2;if(d<bd){bd=d;best=e}});
  if(!best)forNear(u.x,u.y,8*S,e=>{if(!atWar(n.id,e.owner)||!U.vs[UNITS[e.t].cls]||u.t==='bomb'&&e.t==='aa')return;const d=(e.x-u.x)**2+(e.y-u.y)**2;if(d<bd){bd=d;best=e}});
  if(best){orderMove(u,best.x,best.y,true);return}
  if(u.t!=='bomb')return;const foes=new Set();for(const c of n.cl)if(raided(c,60))foes.add(c.airBy);
  let tc=null,ts=1e18;for(const c of G.cities){if(!atWar(n.id,c.owner))continue;const d=(c.x-u.x)**2+(c.y-u.y)**2;if(d>(8*S)**2)continue;
    const s=d*(foes.has(c.owner)?.4:1)*(1+aaNear(nat(c.owner),c)*1.5)/(1+c.upop/1e6)*(c.dmg>80?4:1);if(s<ts){ts=s;tc=c}}
  if(tc){const a=Math.atan2(u.y-tc.y,u.x-tc.x);orderMove(u,tc.x+Math.cos(a)*.4*S,tc.y+Math.sin(a)*.4*S,true)}}

function aiEconomy(n){if(!n.cl.length)return;
  for(const r of ['gold','diamond'])if(n.res[r]>20)sell(n,r,Math.floor(n.res[r]-10));for(const r of RAW)if(n.res[r]>300)sell(n,r,100);
  if(n.res.steel<5&&n.money>n.income*25+60)buy(n,'steel',10);if(n.oilShort&&n.money>n.income*20+40)buy(n,'oil',Math.ceil(n.oilUse*20)+5);
  const reserve=n.income*12+30,own=n.cl,core=own.filter(c=>c.core===n.id&&!c.cp),cap=G.cities[n.capital];if(!core.length)return;
  const lvl=k=>own.reduce((s,c)=>s+c.b[k]+c.queue.filter(q=>q.k==='b'&&q.t===k).length,0),pr=r=>n.prod[r]||0,best=core.slice().sort((a,b)=>b.econ-a.econ)[0];
  for(let tries=0;tries<2&&n.money>reserve;tries++){const o=[];
    if(pr('iron')>lvl('steel')*.8)o.push(['steel',best,3]);if(pr('copper')>lvl('elec')*.8)o.push(['elec',best,2.5]);
    if(pr('aluminum')>lvl('motor')*.4&&n.res.steel>8)o.push(['motor',best,2]);if(pr('phosphate')>lvl('fert'))o.push(['fert',best,1.5]);
    const rc=own.filter(c=>c.res&&c.b.mine<3).sort((a,b)=>b.res.amt-a.res.amt)[0];if(rc)o.push(['mine',rc,1.8]);
    const cc=core.filter(c=>c.b.civ<5).sort((a,b)=>b.econ-a.econ)[0];if(cc)o.push(['civ',cc,1.6]);
    if(cap&&cap.owner===n.id&&!cap.b.base&&n.econ>1500)o.push(['base',cap,2.2]);
    if(n.econ>4000&&!own.some(c=>c.b.port)){const pc=core.filter(c=>c.coast).sort((a,b)=>b.econ-a.econ)[0];if(pc)o.push(['port',pc,1.4])}
    for(const [t,set] of n.border)if(atWar(n.id,t)||op(n.id,t)<-40||t===n.threat){const c=G.cities[[...set][0]];if(c.owner===n.id&&c.b.fort<2)o.push(['fort',c,n.atWar?2.4:1.2]);break}
    if((!isDem(n.ideo)||n.rank<12)&&n.econ>40000&&cap&&!own.some(c=>c.b.silo)&&rnd()<.05)o.push(['silo',cap,3]);
    o.forEach(x=>x[2]*=rr(.7,1.3));o.sort((a,b)=>b[2]-a[2]);let done=false;for(const [t,c] of o)if(c&&!canBuild(n,c,t)){startBuild(n,c,t);done=true;break}if(!done)break}
  // a deterrent stockpile sized to the nation's standing, topped up faster in wartime
  const silo=own.find(c=>c.b.silo);if(silo){const goal=n.rank<6?6:n.rank<15?4:2,q=own.reduce((s,c)=>s+c.queue.filter(x=>x.k==='nuke').length,0);if(n.nukes+q<goal&&rnd()<(n.atWar?.3:.05))recruit(n,silo,'nuke')}}

function recruitCity(n){const cs=n.cl.filter(c=>!c.cp&&!c.queue.length);if(!cs.length)return null;
  if(n.atWar){const f=cs.filter(c=>G.provs[c.prov].nb.some(e=>atWar(n.id,G.provs[e.to].owner)));if(f.length)return f.find(c=>c.b.base)||f.sort((a,b)=>b.upop-a.upop)[0]}
  const cap=G.cities[n.capital];return cap&&cs.includes(cap)?cap:cs.find(c=>c.b.base)||cs[0]}
function aiRecruit(n){if(!n.cl.length)return;const threat=n.atWar?1:(Object.keys(n.just).length||n.threat>=0||[...n.nbrs].some(t=>op(n.id,t)<-40))?.65:.4;
  const desired=Math.min(n.mpCap/10000*.22*threat,n.income*(n.atWar?1.4:.8));const queued=n.cl.reduce((s,c)=>s+c.queue.filter(q=>q.k==='u').length,0);
  if(n.divs+queued>=desired||(n.net<n.income*.1&&!n.atWar))return;
  // each city trains one unit at a time, so spread the orders over free cities
  for(let k=0;k<4;k++){if(n.money<n.income*4+25)break;const spot=recruitCity(n);if(!spot)break;let t='inf';const r=rnd();
    if(spot.b.base){if(r<.22&&!canRecruit(n,spot,'tank'))t='tank';else if(r<.36&&!canRecruit(n,spot,'art'))t='art';else if(r<.44&&!canRecruit(n,spot,'fig'))t='fig';else if(r<.48&&!canRecruit(n,spot,'bomb'))t='bomb'}
    if(t==='inf'&&r>.85&&(n.ucount.fig||0)<1&&!canRecruit(n,spot,'aa'))t='aa';
    if(t==='inf'&&r<.12){const yard=n.cl.find(c=>c.b.port&&!c.cp&&!c.queue.length);if(yard){const nt=pick(['dd','dd','sub','cru','bb']);if(!recruit(n,yard,nt))continue}}if(!recruit(n,spot,t))continue;if(recruit(n,spot,'inf'))break}}

function aiDiplo(n){if(n.rebel)return;const id=n.id,NS=G.nations,sample=[];
  for(let i=0;i<10;i++){const m=pick(NS);if(m.alive&&m.id!==id&&!m.rebel)sample.push(m)}
  // Puppets bide their time, then break free only when strong and resentful
  if(n.overlord>=0){const O=nat(n.overlord);if(n.str>O.str*.6&&op(id,O.id)<0&&G.day-(n.puppetSince||0)>365&&rnd()<.05)declareIndependence(id);return}
  const nb=[...n.nbrs].map(nat).filter(m=>m&&m.alive&&!m.rebel&&m.id!==id);

  // Threat assessment: a stronger hostile neighbour, or one justifying war on us
  let threat=null;for(const T of nb){if(friendly(id,T.id))continue;if((T.just[id]||op(id,T.id)<-40)&&T.str>n.str*.8&&(!threat||T.str>threat.str))threat=T}
  n.threat=threat?threat.id:-1;

  // Relationships drift slowly: like-minded friends grow closer, ideological rivals drift apart
  if(rnd()<.3){const m=pick(sample.concat(nb));if(m){const o=op(id,m.id);
    if(o>15&&(kin(m.ideo,n.ideo)||sharedEnemy(id,m.id))){addOp(id,m.id,2,.5);addOp(m.id,id,2,.5)}
    else if(o<-35&&!kin(m.ideo,n.ideo)){addOp(id,m.id,-2,-.5);addOp(m.id,id,-2,-.5)}}}

  // Alliances: drop sour ones, seek new ones (much more eagerly when threatened)
  for(const x of n.allies)if(op(id,x)<-15&&rnd()<.15){breakAlliance(id,x);break}
  if(n.allies.size<(threat?6:4)&&rnd()<(threat?.35:.1)){let best=-1,bv=threat?25:45;
    for(const m of [...sample,...nb]){if(m.overlord>=0||friendly(id,m.id)||atWar(id,m.id)||(threat&&m.id===threat.id))continue;
      const v=(op(id,m.id)+op(m.id,id))/2+(m.ideo===n.ideo?8:kin(m.ideo,n.ideo)?4:0)+(sharedEnemy(id,m.id)?20:0)+(threat&&op(m.id,threat.id)<-10?20:0);if(v>bv){bv=v;best=m.id}}
    if(best>=0)proposeAlliance(id,best)}

  // Factions are founded rarely by major powers
  if(n.faction<0&&n.allies.size>=2&&n.rank<12&&rnd()<.03)createFaction(id);
  if(n.faction>=0){const f=G.factions[n.faction];
    if(f.leader===id){if(rnd()<.1){const c=[...n.allies,...sample.map(m=>m.id)].find(x=>nat(x).faction<0&&nat(x).overlord<0&&op(x,id)>45);if(c!=null)inviteFaction(f.id,c)}
      // expel members the leader has come to dislike (rarely)
      if(rnd()<.15){const bad=f.members.find(m=>m!==id&&op(id,m)<-12);if(bad!=null)kickFromFaction(f,bad,'relations collapsed')}
      // a lonely or quarrelsome faction may be wound up by its leader
      if(f.members.length<=2&&G.day-(f.born||0)>365&&rnd()<.01)disbandFaction(f,'its leader broke it up')}
    else if(op(id,f.leader)<-10)leaveFaction(id);
    // tempted away by a more attractive faction
    else if(rnd()<.01){const alt=G.factions.find(g=>g.alive&&g.id!==f.id&&!g.closed&&op(id,g.leader)>op(id,f.leader)+40);if(alt){leaveFaction(id);requestJoinFaction(id,alt.id)}}}
  // nations outside any faction sometimes ask to join one they like (including the player's)
  else if(n.overlord<0&&rnd()<.06){let best=null,bv=20;for(const f of G.factions){if(!f.alive||f.closed)continue;const L=nat(f.leader);
      const v=op(id,f.leader)+(L.ideo===n.ideo?10:kin(L.ideo,n.ideo)?5:0)+(n.atWar&&!f.members.some(m=>atWar(m,id))?15:0)+Math.min(25,L.str/Math.max(1,n.str)*5);if(v>bv){bv=v;best=f}}
    if(best)requestJoinFaction(id,best.id)}

  // Sanctions only against real enemies
  if(n.income>20&&rnd()<.5)for(const m of sample){if(!n.sanc.has(m.id)&&op(id,m.id)<-60&&rnd()<.08){toggleSanction(id,m.id);break}else if(n.sanc.has(m.id)&&op(id,m.id)>-20){toggleSanction(id,m.id);break}}

  // Trade: cover shortages, sell surpluses (see trade.js)
  if(rnd()<.4)aiTrade(n);

  // Covert action against hated, unstable neighbours
  if(rnd()<.1*n.ai.agg)for(const T of nb){if(op(id,T.id)<-60&&T.stability<40&&n.money>n.income*40){fundRebels(id,T.id,Math.round(n.income*10));break}}

  // Peaceful subjugation of tiny, friendly neighbours only
  if(rnd()<n.ai.agg*.04)for(const T of nb){if(T.overlord<0&&!friendly(id,T.id)&&!atWar(id,T.id)&&n.str>T.str*10&&op(T.id,id)>30){requestSubjugation(id,T.id);break}}

  // Great powers occasionally broker peace for friends
  if(n.rank<10&&!n.atWar&&rnd()<.03*(1-n.ai.agg)){const w=G.wars.find(w=>!sideOf(w,id)&&op(id,w.ld)>35&&!friendly(id,w.la)&&n.str>coalitionStr(w.la,id)*1.3);if(w)forcePeace(id,w)}
  aiConsiderWar(n)}

// Starting a war is a big decision: needs a real grudge, a clear edge, a healthy state and time since the last war
function aiConsiderWar(n){
  if(G.day<90||n.overlord>=0||n.atWar||Object.keys(n.just).length||n.stability<45||n.money<n.income*8||n.warEx>12||n.net<0)return;
  if(G.day-(n.lastWarEnd??-9999)<WAR_RECOVERY)return;
  if(n.threat>=0&&rnd()<n.ai.caution)return; // worried about our own border first
  const ws=G.wars.filter(w=>!nat(w.la).rebel),reg=region(n);if(ws.length>=Math.round(10*G.aggMul)+2||ws.filter(w=>region(nat(w.la))===reg||region(nat(w.ld))===reg).length>=Math.round(2*G.aggMul)+1)return;
  let best=null,bs=0,bt='conquest',bten=0;
  for(const t of n.nbrs){const T=nat(t);if(!T.alive||T.rebel||friendly(n.id,t)||atWar(n.id,t))continue;
    // a real grudge (bad opinion) or a long-building crisis (tension); the hotter the crisis, the smaller the edge needed
    const o=op(n.id,t),ten=tension(n.id,t),dem=isDem(n.ideo),ratio=n.str/Math.max(1,coalitionStr(t,n.id));
    // democracies need deep hostility or a severe crisis; others act on a grudge, a hot crisis, or a crisis with a much weaker neighbour
    if(dem?(o>-50&&ten<80):(o>-30&&ten<55&&!(ten>=42&&ratio>5)&&!(n.ai.agg>.35&&ten>=28&&ratio>3.5)))continue;
    const need=dem?2:ten>=80?1.35:ten>=60?1.6:2;if(ratio<need)continue;
    const sc=ratio*(Math.max(-o,ten)/100)*(!kin(T.ideo,n.ideo)?1.3:1);if(sc>bs){bs=sc;best=t;bten=ten;bt=T.ideo!==n.ideo&&!isMon(n.ideo)&&rnd()<(isDem(n.ideo)?.55:['com','the','ssoc'].includes(n.ideo)?.35:.2)?'regime':ratio>8&&rnd()<.5?'subjugation':ratio>3&&G.cities.filter(c=>c.owner===t).length>30&&rnd()<.35?'partition':'conquest'}}
  // the roll: aggressive regimes act sooner, and a hotter crisis makes war likelier
  if(best!=null&&rnd()<n.ai.agg*G.aggMul*.085*(1+bten/30))startJustify(n.id,best,bt)}


function aiWarMgmt(n){
  for(const w of [...G.wars]){if(w.la!==n.id&&w.ld!==n.id)continue;w.lp=w.lp||{};if(G.day-(w.lp[n.id]??w.lastPeace??-99)<25)continue;w.lp[n.id]=G.day;   // each war leader has its own peace timer
    aiPeace(n,w)}
  for(const k in n.just){const j=n.just[k];if(!j.ready)continue;const ratio=n.str/Math.max(1,coalitionStr(+k,n.id));
    if(ratio>1.5&&n.stability>40&&!n.atWar){declareWar(n.id,+k,j.type);break}else if(G.day-j.done>200)delete n.just[k]}
  aiNukes(n)}

// AI armies: at war, infantry and tanks auto-capture (they stop and fight whatever they meet);
// artillery and anti-air trail the nearest front-line stack; air wings hunt the nearest enemy stack.
// At peace, stacks gather at the capital and at border provinces facing rivals.
// Warships hunt enemy ships and troop transports nearby, otherwise blockade the closest enemy port
function aiFleet(n,u){const U=UNITS[u.t];let best=null,bd=(12*S)**2;
  forNear(u.x,u.y,12*S,e=>{if(!atWar(n.id,e.owner)||!vsOf(U,ecls(e))||(!UNITS[e.t].naval&&!e.sea))return;const d=(e.x-u.x)**2+(e.y-u.y)**2;if(d<bd){bd=d;best=e}});
  if(best){orderMove(u,best.x,best.y,true);return}
  let tc=null;bd=(18*S)**2;for(const c of G.cities){if(!c.coast||!atWar(n.id,c.owner))continue;const d=(c.x-u.x)**2+(c.y-u.y)**2;if(d<bd){bd=d;tc=c}}
  if(tc&&bd>(1*S)**2)orderMove(u,tc.x,tc.y,true)}
/* Naval invasion: auto-capturing stacks that have found nothing to walk to (the enemy is overseas) board the
   nearest warship with room; once loaded (or after ~3 weeks) it sails to the nearest enemy coastal city and lands them. */
function aiInvade(n,my){let I=n.inv;
  if(I){const s=unitById(I.ship);if(!s||s.dead){n.inv=null;return}
    if(I.ph==='board'){const aboard=cargoSlots(s),coming=my.filter(u=>u.board===s.id).length;
      if((aboard>=shipCap(s)*.8||!coming||G.day-I.t0>24)&&aboard>0){let tc=null,bd=1e18;for(const c of G.cities){if(!c.coast||!atWar(n.id,c.owner))continue;const d=(c.x-s.x)**2+(c.y-s.y)**2;if(d<bd){bd=d;tc=c}}
        if(!tc||!orderMove(s,tc.x,tc.y,true)){unloadShip(s);n.inv=null;return}s.land=[tc.x,tc.y];I.ph='sail';I.t0=G.day}
      else if(!aboard&&G.day-I.t0>30){for(const u of my)if(u.board===s.id)u.board=null;n.inv=null}}
    else if(!s.cargo||!s.cargo.length)n.inv=null;
    else if(!s.path.length&&!s.land||G.day-I.t0>90){unloadShip(s);n.inv=null}
    return}
  const idle=my.filter(u=>UNITS[u.t].cap&&(u.idleD||0)>=3&&u.board==null&&uB(u)>=.25);if(!idle.length)return;
  const cx=idle.reduce((a,u)=>a+u.x,0)/idle.length,cy=idle.reduce((a,u)=>a+u.y,0)/idle.length;
  let s=null,bd=1e18;for(const v of my){if(!canCarry(v)||v.eng!=null||shipCap(v)-cargoSlots(v)<.5)continue;const d=(v.x-cx)**2+(v.y-cy)**2;if(d<bd){bd=d;s=v}}if(!s)return;
  s.path=[];let room=shipCap(s)-cargoSlots(s);const go=[];for(const u of idle.sort((a,b)=>((a.x-s.x)**2+(a.y-s.y)**2)-((b.x-s.x)**2+(b.y-s.y)**2))){if(room<=0)break;go.push(u);room-=uB(u)*slotsPer(u.t)}
  if(orderBoard(go,s))n.inv={ship:s.id,ph:'board',t0:G.day}}
function aiArmies(n){const my=G.units.filter(u=>!u.dead&&u.owner===n.id);if(!my.length)return;
  if(n.atWar){n.armyWar=true;const front=my.filter(u=>UNITS[u.t].cap);
    for(const u of my){const U=UNITS[u.t];
      if(U.cap){if(u.board!=null||u.landT&&G.t<u.landT)continue;if(uB(u)>=.2)u.auto=true;u.idleD=!u.path.length&&u.tc<0&&u.eng==null&&!u.sea?(u.idleD||0)+1:0;continue}
      if(U.naval){if(u.path.length||u.eng!=null||(n.inv&&n.inv.ship===u.id)||u.cargo&&u.cargo.length)continue;aiFleet(n,u);continue}
      if(U.air&&aiBomberRetreat(n,u))continue;
      if(u.path.length||u.eng!=null)continue;
      if(U.air){aiAir(n,u,U);continue}
      // anti-air guarding a bombed city stays there until the raids have stopped for three weeks
      if(u.t==='aa'&&u.guard!=null){const c=G.cities[u.guard];if(c&&c.owner===n.id&&raided(c)){if((c.x-u.x)**2+(c.y-u.y)**2>(1*S)**2)orderMove(u,c.x,c.y,true);continue}u.guard=null}
      if(u.t==='aa'){const c=n.cl.find(k=>raided(k)&&(k.x-u.x)**2+(k.y-u.y)**2<(1.2*S)**2);if(c){u.guard=c.id;continue}}
      let best=null,bd=1e18;for(const f of front){const d=(f.x-u.x)**2+(f.y-u.y)**2;if(d<bd){bd=d;best=f}}
      if(best&&bd>(.5*S)**2)orderMove(u,best.x+rr(-2,2),best.y+rr(-2,2),true)}
    aiInvade(n,my)}
  else{// peace: troops still marching on the old enemy are called back and spread over home cities straight away
    const recall=n.armyWar;n.inv=null;for(const u of my){if(u.auto||u.tc>=0){if(u.tc>=0||recall)u.path=[];u.auto=false;u.tc=-1;u.capC=null}if(recall&&UNITS[u.t].air)u.path=[];if(u.board!=null)u.board=null;if(u.cargo&&u.cargo.length&&!u.path.length&&!u.land)unloadShip(u)}const land=my.filter(u=>!UNITS[u.t].naval);
    n.armyWar=false;if(!recall&&(G.day+n.id)%20)return;
    const tg=[];for(const [t,set] of n.border)if(n.just[t]||op(n.id,t)<-25||t===n.threat)tg.push(...set);
    let k=0;for(const u of land){if(u.path.length)continue;const cid=k===0||!tg.length?n.capital:tg[k%tg.length];k++;const c=G.cities[cid];if(!c||c.owner!==n.id)continue;
      if((c.x-u.x)**2+(c.y-u.y)**2<(.6*S)**2)continue;orderMove(u,c.x+rr(-2,2),c.y+rr(-2,2),true)}}}
