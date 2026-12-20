'use strict';
/* ================= POLITICS =================
   Governments rise and fall. Each month, for every nation:
   - public support moves: a stable, winning government gains backing; war weariness, unrest and lost wars erode it;
     ideas spread across borders (a neighbourhood of democracies pulls toward democracy, juntas breed juntas).
   - fragile states (poorer, less stable) are far more prone to upheaval than rich, settled ones.
   - upheavals: military coups, revolutions by a strong opposition, democratic transitions when a regime loses its grip,
     restorations of a monarchy, religious revolutions. Each comes with news, a new flag and often a new name.
   A new government also brings a new temperament (a junta is more aggressive than the democracy it replaced). */
const ME_ISO=new Set('TR SY IQ IR SA YE OM AE QA KW BH JO IL PS LB EG LY CY AF'.split(' '));
const region=n=>ME_ISO.has(n.iso2)?'Middle East':n.cont||'?';

let FRAG=new Map();
function updateFragility(){const A=G.nations.filter(n=>n.alive&&!n.rebel&&n.pop>0),pc=A.map(n=>[n.id,(n.gdp>10?n.gdp:(n.econ||1)*20)/Math.max(.2,n.pop/1e6)]).sort((a,b)=>a[1]-b[1]);
  FRAG=new Map(pc.map(([id],i)=>[id,1-i/Math.max(1,pc.length-1)]))}
const fragility=n=>{const f=FRAG.get(n.id)??.5;return clamp(f*.75+(60-n.stability)/100+(n.warEx||0)/60,0,1)};
function govChange(n,k,kind){const old=n.ideo;changeIdeo(n,k);if(n.ideo===old)return;n.govT=G.day;
  n.ai.agg=IDEO[k].agg*rr(.5,1.5);n.stability=kind==='coup'?Math.max(n.stability-6,32):kind==='vote'?n.stability:Math.max(28,n.stability-10);n.support[k]=Math.max(n.support[k]||0,45*SUPK);
  const T={coup:`${ico('warn')} Military coup in ${flag(n,'sm')} <b>${esc(n.name)}</b>: the army has taken power.`,
    rev:`${ico('flame')} Revolution in ${flag(n,'sm')} <b>${esc(n.name)}</b>: the ${IDEO[old].n.toLowerCase()} government has fallen to a ${IDEO[k].n.toLowerCase()} uprising.`,
    demo:`${ico('dove')} Huge protests bring down the government in ${flag(n,'sm')} <b>${esc(n.name)}</b>: free elections bring a ${IDEO[k].n.toLowerCase()} government.`,
    resto:`${ico('medal')} The monarchy is back in ${flag(n,'sm')} <b>${esc(n.name)}</b>.`,
    vote:`${ico('check')} Surprise election result in ${flag(n,'sm')} <b>${esc(n.name)}</b>: a ${IDEO[k].n.toLowerCase()} movement wins power.`}[kind];
  if(isHuman(n.id)){pushP(n.id);try{feed(T,'war',null,9000);}finally{popP()}}else news(T,[n.id],'warn',6000)}
function politicsTick(){updateFragility();
  for(const n of G.nations){if(!n.alive||n.rebel)continue;const s=n.support,f=fragility(n),me=isHuman(n.id);
    // support shifts
    s[n.ideo]+=(n.stability-50)*.035-(n.warEx||0)*.04;
    if(n.nbrs.size){const cnt={};for(const t of n.nbrs){const T=nat(t);if(T.alive)cnt[T.ideo]=(cnt[T.ideo]||0)+1}for(const k in cnt)if(k!==n.ideo)s[k]+=.6*cnt[k]/n.nbrs.size}
    for(const k of IK)s[k]=Math.max(1,s[k]+rr(-1,1)*f*2.5);let t=0;for(const k of IK)t+=s[k];for(const k of IK)s[k]*=100/t;
    if(me||n.overlord>=0||G.day<60||n.pop<6e5||G.day-(n.govT??-9999)<900)continue;   // (tiny territories and micro-states stay put)   // a new government gets a few years to settle
    // the opposition that could take over: popular support, shaped by the region's traditions
    const RB={'Middle East':{the:1.8,mon:1.3},Africa:{aut:1.2,com:1.2},Asia:{com:1.4,mon:1.1},Europe:{dem:1.3,mon:1.1},'South America':{com:1.3,aut:1.2},'North America':{dem:1.2}}[region(n)]||{};
    let opp=null,ow=0;for(const k of IK){if(k===n.ideo)continue;const w=s[k]*(RB[IDEO[k].base]||1)*rr(.7,1.3);if(w>ow){ow=w;opp=k}}
    // military coup: fragile states, unpopular governments, failing wars
    const poor=FRAG.get(n.id)??.5;if(rnd()<f*f*poor*.008*(n.stability<45?2:1)*(n.ideo==='aut'?.4:1)){if(n.ideo==='aut'){n.stability-=8;news(`${ico('warn')} Generals in ${flag(n,'sm')} <b>${esc(n.name)}</b> threw out the old military rulers.`,[n.id],'warn',5000)}else govChange(n,'aut','coup');continue}
    // revolution: a strong opposition and a shaky state
    if(s[opp]*(RB[IDEO[opp].base]||1)>27*SUPK&&(n.stability<50||f>.55)&&rnd()<.025+f*.08){govChange(n,opp,isDem(opp)?'demo':isMon(opp)?'resto':'rev');continue}
    // a regime losing its grip gives way to democracy
    if(!isDem(n.ideo)&&s.dem>26*SUPK&&n.stability<52&&rnd()<.004+f*.008){govChange(n,'dem','demo');continue}
    // fragile democracies can elect their way out of democracy
    if(isDem(n.ideo)&&s[opp]>30*SUPK&&f>.55&&rnd()<.004)govChange(n,opp,'vote')}}
