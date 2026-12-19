'use strict';
/* ================= RESEARCH (technology tree) =================
   Four branches (Economy, Industry, Military, Society) of four tiers. A tech needs the ones listed before it,
   costs money scaled to the nation's income and takes days (faster with research-speed techs). One project runs
   at a time; more can wait in a queue. Effects are permanent bonuses read through tf(n,key):
   inc income · res resource output · upk unit upkeep · mp manpower recovery · stab stability · rs research speed
   bcost/bdays building cost/time · ucost/udays unit cost/training time · atk/def land attack/defence
   air/sea air and naval attack · spd land speed · cap occupation speed · we war exhaustion · aa air defence.
   The tree, names and numbers are this game's own. */
const TBR={eco:'Economy',ind:'Industry',mil:'Military',soc:'Society'};
const TECH=[
 // Economy
 ['bank','eco',1,'Modern Banking',[],{inc:.04},'+4% income'],
 ['logis','eco',1,'Logistics Networks',[],{res:.08},'+8% resource output'],
 ['ftz','eco',2,'Free Trade Zones',['bank'],{inc:.05,stab:1},'+5% income, +1 stability'],
 ['mining','eco',2,'Automated Mining',['logis'],{res:.15},'+15% resource output'],
 ['digital','eco',3,'Digital Economy',['ftz'],{inc:.08},'+8% income'],
 ['supply','eco',3,'Supply Chain Software',['ftz','mining'],{upk:.06,res:.05},'-6% army upkeep, +5% resources'],
 ['aiecon','eco',4,'Automated Economy',['digital','supply'],{inc:.1},'+10% income'],
 // Industry
 ['prefab','ind',1,'Prefabrication',[],{bcost:.08},'-8% building cost'],
 ['assembly','ind',1,'Assembly Lines',[],{udays:.1},'-10% unit training time'],
 ['advcon','ind',2,'Advanced Construction',['prefab'],{bdays:.15,bcost:.05},'-15% build time, -5% building cost'],
 ['robot','ind',2,'Industrial Robotics',['assembly'],{ucost:.08,udays:.1},'-8% unit cost, -10% training time'],
 ['grid','ind',3,'Renewable Power Grid',['advcon'],{inc:.03,upk:.04},'+3% income, -4% army upkeep'],
 ['composite','ind',3,'Composite Materials',['advcon','robot'],{ucost:.07,def:.04},'-7% unit cost, +4% defence'],
 ['additive','ind',4,'Additive Manufacturing',['composite','robot'],{ucost:.1,bdays:.15},'-10% unit cost, -15% build time'],
 // Military
 ['arms','mil',1,'Combined Arms Doctrine',[],{atk:.05},'+5% attack'],
 ['fort','mil',1,'Field Fortification',[],{def:.08},'+8% defence'],
 ['mech','mil',2,'Mechanized Warfare',['arms'],{spd:.1},'+10% land speed'],
 ['iad','mil',2,'Integrated Air Defence',['fort'],{aa:.4},'+40% anti-air and city flak'],
 ['airsup','mil',2,'Air Superiority Doctrine',['arms'],{air:.12},'+12% air attack'],
 ['navy','mil',2,'Blue-Water Navy',['arms'],{sea:.12},'+12% naval attack'],
 ['precise','mil',3,'Precision Munitions',['mech','airsup'],{atk:.08},'+8% attack'],
 ['urban','mil',3,'Urban Operations',['mech'],{cap:.3},'+30% occupation speed'],
 ['netwar','mil',4,'Network-Centric Warfare',['precise','iad'],{atk:.08,def:.08},'+8% attack and defence'],
 ['nukes','mil',4,'Nuclear Weapons Programme',['precise'],{},'Unlocks Missile Silos and nuclear missiles'],
 // Society
 ['health','soc',1,'Public Healthcare',[],{mp:.15,stab:2},'+15% manpower recovery, +2 stability'],
 ['media','soc',1,'Mass Media',[],{stab:3},'+3 stability'],
 ['edu','soc',2,'Universal Education',['health'],{rs:.15},'+15% research speed'],
 ['vets','soc',2,"Veterans' Programmes",['media'],{we:.15},'-15% war exhaustion'],
 ['service','soc',3,'National Service',['vets'],{mp:.25},'+25% manpower recovery'],
 ['univ','soc',3,'Research Universities',['edu'],{rs:.2,inc:.02},'+20% research speed, +2% income'],
 ['cohesion','soc',4,'Social Cohesion',['service','media'],{stab:6,we:.15},'+6 stability, -15% war exhaustion'],
].map(([id,br,tier,n,req,fx,d])=>({id,br,tier,n,req,fx,d}));
const TECHM=new Map(TECH.map(t=>[t.id,t]));
const TIER_DAYS=[0,30,60,100,160],TIER_INC=[0,15,30,60,110];

const uCost=(n,t)=>Math.round(UNITS[t].cost*(1-tf(n,'ucost'))),uDays=(n,t)=>Math.max(1,Math.round(UNITS[t].days*(1-tf(n,'udays'))));
const hasTech=(n,id)=>!!(n.tech&&n.tech[id]);
const tf=(n,k)=>(n&&n.tfx&&n.tfx[k])||0;
function techFx(n){const fx={};for(const id in (n.tech||{})){const T=TECHM.get(id);if(T)for(const k in T.fx)fx[k]=(fx[k]||0)+T.fx[k]}n.tfx=fx;return fx}
const techCost=(n,T)=>Math.round(Math.max(250*T.tier,Math.max(0,n.income||0)*TIER_INC[T.tier]));
const techDays=(n,T)=>Math.max(5,Math.round(TIER_DAYS[T.tier]/(1+tf(n,'rs'))));
function techState(n,T){if(hasTech(n,T.id))return'done';if(n.rsch&&n.rsch.id===T.id)return'active';if((n.rq||[]).includes(T.id))return'queued';return T.req.every(r=>hasTech(n,r)||n.rsch?.id===r||(n.rq||[]).includes(r))?'open':'locked'}
// Can research start right now (prerequisites done, money in hand)?
function techCan(n,T){if(hasTech(n,T.id))return'Already researched';if(!T.req.every(r=>hasTech(n,r)))return'Needs '+T.req.filter(r=>!hasTech(n,r)).map(r=>TECHM.get(r).n).join(', ');if(n.money<techCost(n,T))return`Need $${fmt(techCost(n,T))}`;return null}
function startTech(n,T){if(techCan(n,T))return false;const c=techCost(n,T);n.money-=c;n.spent=(n.spent||0)+c;n.rsch={id:T.id,d:0,need:techDays(n,T)};return true}

// Starting knowledge: richer, larger economies begin further along; nuclear powers have the programme
function seedTech(n){n.tech=n.tech||{};const inc=n.income||0,rank=n.rank??99;
  const give=id=>{n.tech[id]=1};const t1=TECH.filter(t=>t.tier===1),t2=TECH.filter(t=>t.tier===2);
  if(rank<60||inc>40)t1.forEach(t=>give(t.id));else t1.filter((t,i)=>i%2===0).forEach(t=>give(t.id));
  if(rank<20)t2.filter(t=>t.req.every(r=>n.tech[r])).forEach(t=>give(t.id));
  if(n.nukes>0||G.cities.some(c=>c.owner===n.id&&c.b.silo))give('nukes');
  techFx(n)}
function ensureTech(){for(const n of G.nations){if(!n.tech)seedTech(n);else techFx(n);n.rq=n.rq||[];
  if(!hasTech(n,'nukes')&&(n.nukes>0||G.cities.some(c=>c.owner===n.id&&c.b.silo))){n.tech.nukes=1;techFx(n)}}}

function dailyTech(){
  for(const n of G.nations){if(!n.alive)continue;if(!n.tech){seedTech(n);n.rq=[]}if(!n.rq)n.rq=[];
    if(!n.rsch&&n.rq&&n.rq.length){const T=TECHM.get(n.rq[0]);if(!T||hasTech(n,T.id)){n.rq.shift();continue}if(!techCan(n,T)){n.rq.shift();startTech(n,T)}}
    const r=n.rsch;if(!r)continue;r.d+=1;if(r.d<r.need)continue;
    n.tech[r.id]=1;n.rsch=null;techFx(n);const T=TECHM.get(r.id);
    if(isHuman(n.id)){pushP(n.id);try{feed(`Research complete: <b>${esc(T.n)}</b> (${T.d}).`,'good',null,5000);sfx('alert');if(G.bigTab==='tech')renderBig()}finally{popP()}}
    else if(T.id==='nukes')news(`${flag(n,'sm')} <b>${esc(n.name)}</b> has completed a nuclear weapons programme.`,[n.id],'war',6000)}}

// AI: keep a project running when it can afford it; aggressive regimes lean military
function aiResearch(n){if(n.rsch||n.net<0)return;const W={eco:1.2,ind:1,mil:.6+(n.ai?n.ai.agg*2:0)+(n.atWar?.6:0),soc:.8};
  const open=TECH.filter(T=>!hasTech(n,T.id)&&T.req.every(r=>hasTech(n,r))&&(T.id!=='nukes'||((n.ideo!=='dem'||n.rank<12)&&n.econ>40000))&&n.money>techCost(n,T)*2.5);
  if(!open.length)return;let best=null,bs=-1;for(const T of open){const s=(T.id==='nukes'?3:W[T.br])*rr(.6,1.4)/T.tier;if(s>bs){bs=s;best=T}}startTech(n,best)}

/* ---- player UI: the Research tab ---- */
function techHTML(P){if(!P.tech)seedTech(P);P.rq=P.rq||[];const cur=P.rsch&&TECHM.get(P.rsch.id);
  const head=cur?`<div class="card" style="display:block"><b>Researching: ${esc(cur.n)}</b> <span class="mut">${cur.d}</span>${bar(P.rsch.d/P.rsch.need*100,'#5fb0ff')}<small class="mut">${P.rsch.need-P.rsch.d} days left${P.rq.length?` · queued: ${P.rq.map(i=>esc(TECHM.get(i).n)).join(', ')}`:''}</small>${btn('Cancel (no refund)','','techcancel',0)}</div>`
    :`<div class="card" style="display:block"><b>No research running.</b> <small class="mut">Pick a technology below. Costs scale with our income; queued projects start (and are paid for) when the current one finishes.</small></div>`;
  const known=Object.keys(P.tech||{}).length;
  const cols=Object.entries(TBR).map(([br,bn])=>`<div><div class="sec">${bn}</div>${[1,2,3,4].map(tier=>TECH.filter(T=>T.br===br&&T.tier===tier).map(T=>{const st=techState(P,T),c=techCost(P,T),why=techCan(P,T);
      const col=st==='done'?'#5fdc7a':st==='active'?'#5fb0ff':st==='queued'?'#ffd84a':st==='open'?'#888':'#444';
      const act=st==='done'?`<small class="g">Researched</small>`:st==='active'?`<small style="color:#5fb0ff">In progress</small>`:st==='queued'?`<small class="y">Queued</small>`:
        st==='locked'?`<small class="mut">Needs ${T.req.filter(r=>!hasTech(P,r)).map(r=>esc(TECHM.get(r).n)).join(', ')}</small>`:
        btn(P.rsch?'Queue':'Research',P.rsch||!why?'primary':'','techgo',0,`data-v="${T.id}" ${!P.rsch&&why?'style="opacity:.5"':''} data-tip="${esc(why||'')}"`);
      return`<div class="card" style="display:block;border-left:3px solid ${col};${st==='locked'?'opacity:.55':''}"><b>${esc(T.n)}</b> <small class="mut">T${T.tier}</small><br><small>${esc(T.d)}</small><br><small class="mut">$${fmt(c)} · ${techDays(P,T)} days</small><div style="margin-top:4px">${act}</div></div>`}).join('')).join('')}</div>`).join('');
  return`${head}<div class="mut" style="font-size:11px;margin:4px 0 8px">${known} of ${TECH.length} technologies known.</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${cols}</div>`}
function techAct(a,d){const P=nat(G.player);
  if(a==='techcancel'){P.rsch=null;renderBig();return}
  if(a==='techgo'){const T=TECHM.get(d.v);if(!T)return;
    if(P.rsch){if(!P.rq.includes(T.id)&&P.rsch.id!==T.id){if(P.rq.length>=4)return feed('The research queue is full (4).','warn',null,2500);P.rq.push(T.id)}renderBig();return}
    const why=techCan(P,T);if(why)return feed(why+'.','warn',null,2500);startTech(P,T);sfx('click');renderBig()}}
