'use strict';
/* ================= ECONOMY / BUILD =================
   Market, construction, recruitment queues, daily income, population, stability, deals, opinions. */
const mprice=r=>RINFO[r].p*G.mkt[r];
function buy(n,r,q){const cost=mprice(r)*1.25*q*(1+n.sancPen);if(n.money<cost)return false;n.money-=cost;n.spent+=cost;n.res[r]+=q;G.mkt[r]=Math.min(2.5,G.mkt[r]*(1+.002*q));return true}
function sell(n,r,q){q=Math.min(q,Math.floor(n.res[r]));if(q<=0)return false;n.res[r]-=q;n.money+=mprice(r)*.8*q*(1-n.sancPen*.5);G.mkt[r]=Math.max(.4,G.mkt[r]*(1-.002*q));return true}
const bCost=(n,c,t)=>Math.round(BLD[t].cost*(1+(c.b[t]||0)*.5)*(IDEO[n.ideo].bld||1)*(1-tf(n,'bcost')));
// Each city works on one job at a time (building or unit); more can wait in its queue (up to QMAX)
const QMAX=6;const jobName=q=>q.k==='b'?BLD[q.t].n:q.k==='nuke'?'Nuclear Missile':UNITS[q.t].n;
const cityBusy=c=>c.queue.length>=QMAX?`Queue full (${QMAX})`:null;
function canBuild(n,c,t){const B=BLD[t];if(c.owner!==n.id)return'Not your city';if(t==='silo'&&!hasTech(n,'nukes'))return'Requires research: Nuclear Weapons Programme';if(c.cp)return'City is being occupied';const q=c.queue.filter(x=>x.k==='b'&&x.t===t).length;if(c.b[t]+q>=B.max)return'Max level';if(B.req&&!B.req(c))return'No resource deposit here';if(c.queue.length>=QMAX)return cityBusy(c);const cost=bCost(n,c,t);if(n.money<cost)return`Need $${cost}`;for(const r in B.res)if(n.res[r]<B.res[r])return`Need ${B.res[r]} ${RINFO[r].n}`;return null}
function startBuild(n,c,t){if(canBuild(n,c,t))return;const B=BLD[t];const bc=bCost(n,c,t);n.money-=bc;n.spent+=bc;for(const r in B.res)n.res[r]-=B.res[r];{const bd=Math.max(1,Math.round(B.days*(1-tf(n,'bdays'))));c.queue.push({k:'b',t,d:bd,tot:bd})}}
// enemy troops at the gates (even if held off by defenders): no new units can be raised and training pauses
const underSiege=c=>c.sg!=null&&c.sg>G.t-.5&&G.units.some(u=>!u.dead&&UNITS[u.t].cap&&atWar(u.owner,c.owner)&&(wrapD(u.x-c.x)**2+(u.y-c.y)**2)<=(CAPR*1.3)**2);
function canRecruit(n,c,t){if(c.cp||underSiege(c))return c.cp?'City is being occupied':'City is under siege';if(t==='nuke'){if(!c.b.silo)return'Requires Missile Silo';if(n.money<400)return'Need $400';if(n.res.uranium<10)return'Need 10 Uranium';if(n.res.electronics<5)return'Need 5 Electronics';if(c.queue.length>=QMAX)return cityBusy(c);return null}
  const U=UNITS[t];if(c.owner!==n.id)return'Not your city';if(U.base&&!c.b.base)return'Requires Military Base';if(U.naval&&!c.coast)return'Not a coastal city';if(U.naval&&!c.b.port)return'Requires Naval Dockyard';if(c.cp)return'City is being occupied';if(c.queue.length>=QMAX)return cityBusy(c);if(n.money<uCost(n,t))return`Need $${uCost(n,t)}`;if(n.manpower<U.mp)return'Not enough manpower';for(const r in U.res)if(n.res[r]<U.res[r])return`Need ${U.res[r]} ${RINFO[r].n}`;return null}
function recruit(n,c,t){const e=canRecruit(n,c,t);if(e)return e;if(t==='nuke'){n.money-=400;n.spent+=400;n.res.uranium-=10;n.res.electronics-=5;c.queue.push({k:'nuke',t,d:60,tot:60});return null}
  const U=UNITS[t],uc=uCost(n,t),ud=uDays(n,t);n.money-=uc;n.spent+=uc;n.manpower-=U.mp;for(const r in U.res)n.res[r]-=U.res[r];c.queue.push({k:'u',t,d:ud,tot:ud});return null}
function queues(){for(const c of G.cities){const q=c.queue[0];if(!q||c.cp||(q.k!=='b'&&underSiege(c)))continue;if(--q.d>0)continue;c.queue.shift();const n=nat(c.owner);
  if(q.k==='b'){c.b[q.t]++;if(isHuman(c.owner)){pushP(c.owner);try{feed(`${BLD[q.t].n} completed in ${esc(c.name)}.`,'good',null,3500);sfx('built')}finally{popP()}}}
  else if(q.k==='nuke')addMissile(n,c)
  else{const U=UNITS[q.t],sp=U.naval?seaPointNear(c.x,c.y,4):[c.x+rr(-1,1),c.y+rr(-1,1)];if(sp)spawnUnit(c.owner,q.t,U.B,sp[0],sp[1],{sea:!!U.naval});if(isHuman(c.owner)){pushP(c.owner);try{feed(`New ${U.n} (${fmtN(U.B)} ${U.lbl}) ready in ${esc(c.name)}.`,'good',null,2500)}finally{popP()}}}}}
function dailyEconomy(){const NS=G.nations;
  for(const n of NS){if(!n.alive)continue;n._inc=0;n._up=0;n._oil=0;n.cl=[];n.prod={};n.cons={};n.divs=0;n._men=0;n._mil=0;n.pop=0;n.coreTot=0;n.coreOwn=0;n.ucount={};n.fac={steel:[0,0],elec:[0,0],motor:[0,0],fert:[0,0]}}
  for(const c of G.cities){const n=NS[c.owner];n.cl.push(c);n.pop+=c.pop;const k=NS[c.core];if(k.alive){k.coreTot+=c.econ;if(c.owner===c.core)k.coreOwn+=c.econ}
    const occ=c.core===c.owner?1:.5;n._inc+=c.econ*(1+.15*c.b.civ)*occ*(c.cp?.5:1)*(G.day-(c.blk??-9)<=1?.6:1)*(1-(c.dmg||0)*.008);
    if(c.res){const amt=c.res.amt*.5*(1+c.b.mine)*occ*(1+tf(n,'res'));n.res[c.res.t]+=amt;n.prod[c.res.t]=(n.prod[c.res.t]||0)+amt}
    for(const q of c.queue)if(q.k==='u')n._men+=UNITS[q.t].mp}
  const add=(n,k,v)=>n.prod[k]=(n.prod[k]||0)+v,use=(n,k,v)=>n.cons[k]=(n.cons[k]||0)+v;
  // n.fac[type] = [levels that actually ran today, levels built] for the Factory Supply indicator
  const ran=(n,k,x,cap)=>{n.fac[k][0]+=x;n.fac[k][1]+=cap};
  for(const c of G.cities){const n=NS[c.owner],r=n.res,b=c.b;let x;
    if(b.steel)ran(n,'steel',Math.min(r.iron,b.steel),b.steel);if(b.elec)ran(n,'elec',Math.min(r.copper,b.elec),b.elec);
    if(b.motor)ran(n,'motor',Math.min(r.steel,b.motor,r.aluminum*2),b.motor);if(b.fert)ran(n,'fert',Math.min(r.phosphate,b.fert),b.fert);
    if(b.steel){x=Math.min(r.iron,b.steel);r.iron-=x;use(n,'iron',x);r.steel+=x;add(n,'steel',x)}
    if(b.elec){x=Math.min(r.copper,b.elec);r.copper-=x;use(n,'copper',x);const g=Math.min(r.gold,x*.2);r.gold-=g;use(n,'gold',g);const o=x*(.6+2*g/(x||1));r.electronics+=o;add(n,'electronics',o)}
    if(b.motor){x=Math.min(r.steel,b.motor,r.aluminum*2);r.steel-=x;use(n,'steel',x);r.aluminum-=x/2;use(n,'aluminum',x/2);r.motor+=x;add(n,'motor',x)}
    if(b.fert){x=Math.min(r.phosphate,b.fert);r.phosphate-=x;use(n,'phosphate',x);r.fertilizer+=x;add(n,'fertilizer',x)}}
  for(const u of G.units.flatMap(s=>s.cargo&&s.cargo.length?[s,...s.cargo]:[s])){if(u.dead)continue;const n=NS[u.owner],U=UNITS[u.t],b=uB(u);n._up+=b*U.up;n._oil+=b*U.oil;n.divs+=b;n._men+=unitMen(u);n._mil+=b*U.pw*6*(1+u.xp*.5);n.ucount[u.t]=(n.ucount[u.t]||0)+u.n}
  let wi=0;for(const n of NS)if(n.alive)wi+=n.income||0;G.worldInc=wi||1;
  const pen=new Map();for(const s of NS){if(!s.alive)continue;for(const t of s.sanc)pen.set(t,(pen.get(t)||0)+(s.income||0)/G.worldInc*2.5)}
  const trib=new Map();
  for(const n of NS){if(!n.alive)continue;const I=IDEO[n.ideo];n.sancPen=Math.min(.45,pen.get(n.id)||0);
    const m=TAX[n.laws.tax].inc*CONS[n.laws.cons].inc*I.inc*(.55+n.stability/110)*(n.laws.bonds?1.15:1)*(1+modSum(n,'inc'))*(1-n.sancPen);
    let gross=n._inc*K_INC*m;n.econ=n._inc;
    if(n.overlord>=0&&NS[n.overlord].alive){const t=gross*TRIB[n.trib||'norm'][0];gross-=t;trib.set(n.overlord,(trib.get(n.overlord)||0)+t);n.tribOut=t}else n.tribOut=0;
    n.income=gross;n.upkeep=n._up*(n.laws.bonds?.9:1)*(I.up||1)*(1-tf(n,'upk'));n.oilUse=n._oil;
    if(n.res.oil>=n._oil){n.res.oil-=n._oil;n.oilShort=false}else{n.res.oil=0;n.oilShort=n._oil>.01}n.cons.oil=(n.cons.oil||0)+n._oil;
    const fu=Math.min(n.res.fertilizer,n.pop/2e8);n.res.fertilizer-=fu;n.fert=fu>0;n.cons.fertilizer=(n.cons.fertilizer||0)+fu;
    n.deployed=n._men;n.str=n._mil+n.income*.15+n.manpower/5000*.4}
  for(const n of NS){if(!n.alive)continue;n.tribIn=trib.get(n.id)||0;n.net=n.income+n.tribIn-n.upkeep;n.money+=n.net}
  NS.filter(n=>n.alive).sort((a,b)=>b.str-a.str).forEach((n,i)=>n.rank=i)}
function dailyPeople(){
  for(const c of G.cities){const n=nat(c.owner);
    // destruction: rebuilt slowly once the bombs stop (faster with civilian factories); a ruined city does not grow
    if(c.dmg){if(G.day-(c.dmgT??-9)>3)c.dmg=Math.max(0,c.dmg-.25-.05*c.b.civ);if(c.dmg<.5)c.dmg=0;if(c.dmg>20)continue}
    const g=1+.00003*(.4+n.stability/80)*(n.fert?1.4:1);c.pop*=g;c.upop*=g;if(n.stability>35&&!c.cp)c.econ*=1+.00006*(1+.05*c.b.civ)}
  // Annexed provinces become cores after three years of peaceful rule
  for(const p of G.provs){if(p.owner<0||p.owner===p.core||p.occ)continue;if(++p.integ>INTEG_DAYS){p.core=p.owner;p.integ=0;for(const id of p.cities)G.cities[id].core=p.owner;G.mapDirty=true}}
  for(const n of G.nations){if(!n.alive)continue;const I=IDEO[n.ideo];
    n.mpCap=n.pop*CONS[n.laws.cons].r*I.mp;const avail=Math.max(0,n.mpCap-n.deployed);
    if(n.manpower<avail)n.manpower+=((avail-n.manpower)*.01+avail*.0005)*(1+tf(n,'mp'));n.manpower=clamp(n.manpower,0,avail);
    const occCore=n.coreTot?1-n.coreOwn/n.coreTot:0,nc=n.cl.filter(c=>c.core!==n.id).length/Math.max(1,n.cl.length);
    n.stabF=[['Base',50],[IDEO[n.ideo].n,I.stab],[TAX[n.laws.tax].n,TAX[n.laws.tax].stab],[CONS[n.laws.cons].n,CONS[n.laws.cons].stab],['War bonds',n.laws.bonds?-10:0],['War exhaustion',-n.warEx*.45],['Bankrupt',n.money<0?-20:0],['Events & modifiers',modSum(n,'stab')],['Fertilizer',n.fert?3:0],['Occupied homeland',-occCore*25],['Puppet status',n.overlord>=0?-6:0],['Sanctions',-n.sancPen*30],['Non-core land',-nc*12]].filter(x=>Math.abs(x[1])>=.05);
    n.stabTarget=n.stabF.reduce((s,x)=>s+x[1],0);
    n.stability=clamp(n.stability+(n.stabTarget-n.stability)*.015,0,100);
    n.warEx=n.atWar?Math.max(0,addWarEx(n,occCore*.05)-.01-n.warEx*.0015):Math.max(0,n.warEx-.15-n.warEx*.01);
    if(n.stability<30)n.rp+=(30-n.stability)*.004+nc*.02;else if(n.stability>50)n.rp=Math.max(0,n.rp-.03);
    if(n.rp>=10&&n.cl.length>=2&&!n.rebel){n.rp=0;uprising(n)}
    const s=n.support;s[n.ideo]+=.02;if(n.stability<40){s.aut+=.02;s.com+=.015}
    n.mods=n.mods.filter(m=>--m.days>0)}}
function dailyJust(){for(const n of G.nations){if(!n.alive)continue;for(const k in n.just){const j=n.just[k],t=+k;if(!nat(t).alive||friendly(n.id,t)||atWar(n.id,t)){delete n.just[k];continue}
  if(!j.ready){if(++j.p>=j.need){j.ready=true;j.done=G.day;if(isHuman(n.id)){pushP(n.id);try{feed(`War justified against ${flag(nat(t),'sm')} ${esc(nat(t).name)}. You may now declare war.`,'good');sfx('justify')}finally{popP()}}}}else if(G.day-j.done>365)delete n.just[k]}}}
function weeklyOpinions(){const N=G.nations.length,cap=G.cap;for(let a=0;a<N;a++){if(!G.nations[a].alive)continue;for(let b=0;b<N;b++){if(a===b)continue;const i=a*cap+b;G.op[i]+=(G.ob[i]-G.op[i])*.04}}
  for(const w of G.wars)for(const x of w.att)for(const y of w.def){addOp(x,y,-3);addOp(y,x,-3)}
  for(const f of G.factions)if(f.alive)for(const x of f.members)for(const y of f.members)if(x!==y)addOp(x,y,1);
  for(const d of G.deals){addOp(d.from,d.to,1);addOp(d.to,d.from,1)}}
function monthly(){politicsTick();for(const n of G.nations){if(!n.alive)continue;n.spentLast=n.spent;n.spent=0;const s=n.support;
  if(n.ideo==='dem'&&G.day-n.lastElection>=1461){n.lastElection=G.day;s.dem+=rr(-8,6);const win=IK.slice().sort((a,b)=>s[b]-s[a])[0];
    if(win!=='dem'&&s[win]>40)changeIdeo(n,win);else if(isHuman(n.id)){pushP(n.id);try{feed('Elections held — the democratic government was re-elected.','good')}finally{popP()}}}
  for(const k of IK)if(isHuman(n.id)&&k!==n.ideo&&s[k]>50&&n.stability<35&&rnd()<.3){pushP(n.id);try{changeIdeo(n,k);n.stability=30;const txt=`Revolution in ${flag(n,'sm')} ${esc(n.name)}.`;if(n.id===G.player)feed(txt,'war');else news(txt,[n.id],'war');break}finally{popP()}}}}
