'use strict';
/* ================= TENSION =================
   Neighbouring nations build up tension (0-100) from lost territory, rival ideologies, a menacing neighbour, opposing
   blocs, allies at war with each other and bad blood. Tension sparks incidents (border skirmishes, expelled diplomats,
   tariffs, spy scandals, unrest over lost land...) that sour relations for good. Very high tension makes an AI willing
   to go to war with a smaller edge than usual. Tension cools by itself, trade and friendship calm it, and summits
   sometimes defuse a crisis. Updated weekly. */
G.ten=G.ten||{};G.disp=G.disp||{};
// Disputes: a grievance that flares up between two neighbours and keeps feeding tension for 6-24 months
const DISPUTES=['the border line near {city}','water rights','fishing rights','how minorities are treated in {city}','a resource-rich border area near {city}','angry election talk','a dam both sides argue over','refugees crossing the border'];
function startDispute(A,B){const k=tkey(A.id,B.id);if(G.disp[k])return;const cs=G.cities.filter(c=>(c.owner===A.id||c.owner===B.id)&&nat(c.owner).border.get(c.owner===A.id?B.id:A.id)?.has(c.id));
  const city=cs.length?cs[(rnd()*cs.length)|0].name:'the border',why=DISPUTES[(rnd()*DISPUTES.length)|0].replace('{city}',city);
  G.disp[k]={until:G.day+180+((rnd()*540)|0),rate:.45+rnd()*.6,why};addTension(A.id,B.id,10);addOp(A.id,B.id,-6,-2);addOp(B.id,A.id,-6,-2);
  const txt=`${ico('warn')} A dispute over ${esc(why)} is hurting relations between ${flag(A,'sm')} <b>${esc(A.name)}</b> and ${flag(B,'sm')} <b>${esc(B.name)}</b>.`;
  for(const h of humans())inCtx(h,()=>{if(A.id===G.player||B.id===G.player)feed(txt,'warn',null,7000);else if(Math.min(A.rank,B.rank)<40||nat(G.player)?.nbrs.has(A.id)||nat(G.player)?.nbrs.has(B.id))news1(txt,[A.id,B.id],'warn',5000)});}
const tkey=(a,b)=>a<b?a+'_'+b:b+'_'+a;
const tension=(a,b)=>G.ten[tkey(a,b)]||0;
function addTension(a,b,v){if(a===b||a<0||b<0)return;const k=tkey(a,b),x=clamp((G.ten[k]||0)+v,0,100);if(x<.5)delete G.ten[k];else G.ten[k]=x}
// starting point: neighbours that already dislike each other (historic rivals) start tense
function seedTension(){G.ten={};for(const a of G.nations){if(!a.alive)continue;for(const b of a.nbrs){if(b<=a.id)continue;const o=Math.min(G.ob[a.id*G.cap+b],G.ob[b*G.cap+a.id]);if(o<-15)G.ten[tkey(a.id,b)]=Math.min(60,-o*.7)}}G.tenSeeded=true}
const INCIDENTS=[
 {k:'skirmish',w:1,  op:-12,ob:-3,ten:8, t:'Border clash: troops of {A} and {B} shot at each other.'},
 {k:'expel',   w:1,  op:-10,ob:-2,ten:6, t:'{A} threw out {B}’s diplomats.'},
 {k:'tariff',  w:1,  op:-6, ob:-2,ten:4, t:'Trade dispute: {A} put extra taxes on goods from {B}.',f:(A,B)=>{G.deals=G.deals.filter(d=>!((d.from===A.id&&d.to===B.id)||(d.from===B.id&&d.to===A.id)))}},
 {k:'drills',  w:1,  op:-8, ob:-1,ten:7, t:'{A} held large military drills on the {B} border.',c:(A,B)=>A.str>B.str*.7},
 {k:'land',    w:2.5,op:-10,ob:-4,ten:9, t:'Protests in {city} demand to rejoin {A}.',c:(A,B,cs)=>cs.length>0},
 {k:'spy',     w:.6, op:-9, ob:-2,ten:5, t:'A {A} spy ring was found in {B}.'},
 {k:'air',     w:.7, op:-7, ob:-1,ten:5, t:'{A} jets flew into {B}’s airspace without permission.'},
 {k:'plot',    w:.15,op:-18,ob:-6,ten:14,t:'{B} accuses {A} of plotting against its government.'}];
function incident(A,B,lost){let a=A,b=B;if(rnd()<.5){a=B;b=A}
  const cs=G.cities.filter(c=>c.core===a.id&&c.owner===b.id&&!c.occ),opts=INCIDENTS.filter(x=>!x.c||x.c(a,b,cs));
  let r=rnd()*opts.reduce((s,x)=>s+x.w,0),I=opts[0];for(const x of opts){r-=x.w;if(r<=0){I=x;break}}
  addOp(a.id,b.id,I.op,I.ob);addOp(b.id,a.id,I.op,I.ob);addTension(a.id,b.id,I.ten);if(I.f)I.f(a,b);
  const city=cs.length?cs[(rnd()*cs.length)|0].name:'';
  const txt=ico('warn')+' '+I.t.replace('{A}',`${flag(a,'sm')} <b>${esc(a.name)}</b>`).replace('{B}',`${flag(b,'sm')} <b>${esc(b.name)}</b>`).replace('{city}',`<b>${esc(city)}</b>`);
  for(const h of humans())inCtx(h,()=>{if(a.id===G.player||b.id===G.player)feed(txt,'war',null,7000);else if(Math.min(a.rank,b.rank)<30||nat(G.player)?.nbrs.has(a.id)||nat(G.player)?.nbrs.has(b.id))news1(txt,[a.id,b.id],'warn',5000)});}
function summit(A,B){addTension(A.id,B.id,-25);addOp(A.id,B.id,12,3);addOp(B.id,A.id,12,3);
  const txt=`${ico('shake')} ${flag(A,'sm')} <b>${esc(A.name)}</b> and ${flag(B,'sm')} <b>${esc(B.name)}</b> met for talks and agreed to lower tension.`;
  for(const h of humans())inCtx(h,()=>{if(A.id===G.player||B.id===G.player)feed(txt,'good',null,6000);else if(Math.min(A.rank,B.rank)<30)news1(txt,[A.id,B.id],'good',4000)});}
function tensionTick(){if(!G.tenSeeded)seedTension();
  const lost=new Map();for(const c of G.cities)if(c.core!==c.owner&&!c.occ){const k=c.core*G.cap+c.owner;lost.set(k,(lost.get(k)||0)+1)}
  for(const A of G.nations){if(!A.alive||A.rebel)continue;for(const b of A.nbrs){if(b<=A.id)continue;const B=nat(b);if(!B||!B.alive||B.rebel)continue;
    if(atWar(A.id,b)){addTension(A.id,b,.8);continue}
    if(A.overlord===b||B.overlord===A.id||(A.faction>=0&&A.faction===B.faction)){addTension(A.id,b,-2);continue}
    const t=tension(A.id,b);let d=-.22-t*.008;
    d+=Math.min(1.2,((lost.get(A.id*G.cap+b)||0)+(lost.get(b*G.cap+A.id)||0))*.12);            // land the other side holds
    if(!kin(A.ideo,B.ideo))d+=isDem(A.ideo)!==isDem(B.ideo)?.18:.1;                                   // rival systems
    for(const [X,Y] of [[A,B],[B,A]])if(!isDem(X.ideo)&&X.ai.agg>.3&&X.str>1.8*Y.str&&X.overlord<0)d+=X.ai.agg*.35; // an ambitious regime eyeing a weaker neighbour
    d+=(fragility(A)+fragility(B))*.1;                                                            // unstable regions are tense regions
    const r=A.str/Math.max(1,B.str);if(r>4||r<.25)d+=.08;                                         // a menacing giant next door
    if(A.faction>=0&&B.faction>=0)d+=.18;                                                         // opposing blocs
    if([...A.allies].some(x=>atWar(x,b))||[...B.allies].some(x=>atWar(x,A.id)))d+=.3;              // allies on opposite sides of a war
    const o=Math.min(op(A.id,b),op(b,A.id));if(o<-25)d+=.15;else if(o>30)d-=.25;                  // bad blood / friendship
    if(G.deals.some(x=>(x.from===A.id&&x.to===b)||(x.from===b&&x.to===A.id)))d-=.15;               // trade calms things
    const ds=G.disp[tkey(A.id,b)];if(ds){if(G.day>ds.until)delete G.disp[tkey(A.id,b)];else d+=ds.rate}else if(rnd()<.002)startDispute(A,B);
    addTension(A.id,b,d);const t2=tension(A.id,b);
    if(t2>55&&rnd()<.012&&!isHuman(b)&&!isHuman(A.id)){summit(A,B);delete G.disp[tkey(A.id,b)]}
    else if(t2>22&&rnd()<(t2-22)/78*.04)incident(A,B)}}}
// The hottest spots in the world (for the diplomacy tab)
function hotSpots(k=6){return Object.entries(G.ten).filter(([,v])=>v>=35).sort((a,b)=>b[1]-a[1]).slice(0,k).map(([key,v])=>{const [a,b]=key.split('_').map(Number);return{a:nat(a),b:nat(b),v}}).filter(x=>x.a&&x.b&&x.a.alive&&x.b.alive&&!atWar(x.a.id,x.b.id))}
function hotSpotsHTML(){const h=hotSpots();if(!h.length)return'';return`<div class="sec">World hot spots</div>`+h.map(x=>`<div class="crow">${flag(x.a,'sm')} ${esc(x.a.name)} <span class="mut">vs</span> ${flag(x.b,'sm')} ${esc(x.b.name)}<small class="${x.v>65?'r':'y'}" style="margin-left:auto">tension ${Math.round(x.v)}</small></div>`).join('')}
