'use strict';
/* ================= PEACE DEALS (Rise of Nations style) =================
   A deal is a list of cities that change hands, picked on the map. Picking every city of a province hands over
   the whole province. "Demand" = cities go to the proposer's side, "concede" = they go to the other side.
   Every other city occupied in the war goes back to whoever held it before.
   The other war leader accepts or refuses (AI weighs war score, losses, exhaustion and what is asked).
   A side that is clearly winning can FORCE PEACE: the demand is imposed without asking.
   Nations never capitulate on their own; wars end only by a deal, a forced peace, or elimination. */
const OS=s=>s==='att'?'def':'att';
const leaderOf=(w,s)=>s==='att'?w.la:w.ld;
// Which side a city belongs to for this war: its holder, or the side it was occupied from
function citySide(w,c){if(c.occ&&c.occ.w===w.id){const s=sideOf(w,c.occ.from);if(s)return s}return sideOf(w,c.owner)}
const cityVal=c=>c.econ+.5;
// The nation a city counts for in this war (the one it was occupied from, or its holder)
const cityNat=(w,c)=>c.occ&&c.occ.w===w.id&&sideOf(w,c.occ.from)?c.occ.from:c.owner;
// Who on the giving side can be made to give up land: the enemy war leader, plus any other member whose land
// the other side has occupied or whose troops it has fought in this war. Allies that were never touched keep theirs.
function claimTargets(w,giver){const L=leaderOf(w,giver),t=new Set([L]);
  for(const i of w[giver]){if(i===L||t.has(i))continue;if(((w.cas&&w.cas[i])||0)>=2000||G.cities.some(c=>c.occ&&c.occ.w===w.id&&c.occ.from===i))t.add(i)}return t}
// Every member whose own land is in the deal must agree to its share, not just the war leader.
// Returns the members (other than the leader) that refuse.
function memberRefusals(w,giver,ids,o={}){const L=leaderOf(w,giver),by=new Map(),set=new Set([...ids,...(o.state||[])]);
  for(const id of set){const c=G.cities[id],x=cityNat(w,c);if(x!==L&&w[giver].includes(x))by.set(x,1)}
  const out=[];for(const x of by.keys()){if(isHuman(x)){out.push(x);continue}const n=nat(x),s=warScore(w,giver);let tot=0,lost=0,held=0;
    for(const c of G.cities){if(cityNat(w,c)!==x)continue;const v=cityVal(c);tot+=v;if(set.has(c.id)){lost+=v;if(c.occ&&c.occ.w===w.id)held+=v}}
    const capLost=G.cities[n.origCap]&&G.cities[n.origCap].owner!==x,pen=tot?lost/tot:0;
    const allow=Math.max(0,-s)*1.15+(lost?held/lost:0)*.3+(capLost?.15:0)+Math.max(0,n.warEx-20)/150+(G.cities.some(c=>c.owner===x)?0:.5);
    if(pen>allow)out.push(x)}return out}
const dropNations=(w,ids,xs)=>ids.filter(id=>!xs.includes(cityNat(w,G.cities[id])));
// Share of its cities a nation still holds (its own plus those occupied from it in a war)
function cityLeft(i){let tot=0,own=0;for(const c of G.cities){if(c.occ){if(c.occ.from===i)tot++}else if(c.owner===i){tot++;own++}}return tot?own/tot:0}
// Can `side` dictate terms? As in Rise of Nations: only once the enemy leader holds less than 10% of its cities
function canForce(w,side){return cityLeft(leaderOf(w,OS(side)))<.1}
// Value of the cities `giver` side would hand over, as a share of everything that side has
function dealShare(w,giver,ids){let tot=0,lost=0;for(const c of G.cities){if(citySide(w,c)!==giver)continue;tot+=cityVal(c)}
  for(const id of ids){const c=G.cities[id];if(citySide(w,c)!==giver)continue;lost+=cityVal(c)*(w[OS(giver)].includes(c.owner)?.6:1)}return tot?lost/tot:0}
/* Would leader L accept this offer?  dir is from the PROPOSER's point of view. */
// Extra terms (Rise of Nations-style sliders): treasury seized, resources seized, reparations (share of income for a year), army disbanded
const termsW=o=>(o.tre??(o.treasury?.5:0))*.12+(o.res||0)*.1+(o.rep||0)*.5+(o.dem||0)*.15;
function aiAcceptDeal(L,w,dir,ids,o={}){const n=nat(L),side=sideOf(w,L),s=warScore(w,side),days=G.day-w.start,capLost=G.cities[n.origCap]&&G.cities[n.origCap].owner!==L;
  if(dir==='demand'){const st=o.state&&o.state.length?dealShare(w,side,o.state)*(w.goal==='partition'?.75:.9):0,pen=dealShare(w,side,ids)+st+(o.puppet?.35:0)+(o.regime?.3:0)+termsW(o);
    if(pen<=.001){if(n.rebel&&side==='att')return s<-.15||days>720;return s<.12||n.warEx>35||(days>420&&s<.25)}
    const allow=Math.max(0,-s)*1.15+(capLost?.15:0)+Math.max(0,n.warEx-20)/150+(days>400?.05:0)+(G.cities.some(c=>c.owner===L)?0:.5);return pen<=allow}
  // they are being offered land and/or payments
  const gain=dealShare(w,OS(side),ids)+termsW(o),want=Math.max(0,s)*.9;return s<.1||n.warEx>40||gain>=want*.6}
// Carry out a deal: `recv` side receives the listed cities
function applyDeal(w,recv,ids,o={}){if(!G.wars.includes(w))return;const give=OS(recv),R=w[recv],rl=leaderOf(w,recv),gl=leaderOf(w,give),T=claimTargets(w,give);
  if(w.goal==='regime'&&recv==='att'){ids=[];o={...o,state:[],puppet:false}}ids=ids.filter(id=>T.has(cityNat(w,G.cities[id])));if(o.state)o={...o,state:o.state.filter(id=>T.has(cityNat(w,G.cities[id])))};const set=new Set(ids),touched=new Set();
  for(const id of set){const c=G.cities[id];if(citySide(w,c)!==give)continue;const nw=R.includes(c.owner)?c.owner:rl;if(c.owner!==nw)c.queue=[];c.owner=nw;c.occ=null;c.cp=null;touched.add(c.prov)}
  let ps=null;if(o.state&&o.state.length){const ok=o.state.filter(id=>!set.has(id)&&citySide(w,G.cities[id])===give);if(ok.length){ps=makePuppetState(ok,rl,gl);for(const id of ok)touched.add(G.cities[id].prov)}}
  for(const c of G.cities){if(!(c.occ&&c.occ.w===w.id))continue;if(nat(c.occ.from).alive){if(c.owner!==c.occ.from)c.queue=[];c.owner=c.occ.from}c.occ=null;c.cp=null;touched.add(c.prov)}
  for(const p of G.provs)if(p.occ&&p.occ.w===w.id)touched.add(p.id);
  for(const pid of touched){const p=G.provs[pid],m=new Map();for(const id of p.cities){const c=G.cities[id];m.set(c.owner,(m.get(c.owner)||0)+Math.sqrt(c.upop)+1)}
    let best=p.owner,bv=-1;for(const [k,v] of m)if(v>bv){bv=v;best=k}if(best!==p.owner)p.integ=0;p.owner=best;p.occ=null}
  G.capSet.clear();for(const n of G.nations)if(n.alive&&G.cities[n.capital]?.owner!==n.id&&G.cities.some(c=>c.owner===n.id))relocateCapital(n);
  if(o.puppet){const l=nat(gl);if(l.alive&&!l.rebel)setOverlord(l,rl)}
  if(o.regime&&w.goal==='regime'&&recv==='att')regimeChange(gl,rl);
  if(set.size)addTension(gl,rl,Math.min(40,10+set.size*.5));   // revanchism: land lost in a peace deal is not forgotten
  applyTerms(gl,rl,o);
  for(const i of [...w.att,...w.def])if(nat(i))nat(i).lastWarEnd=G.day;
  G.wars.splice(G.wars.indexOf(w),1);rebuildWarSet();expelUnits();G.bordersDirty=true;G.mapDirty=true;
  const gz=new Map();for(const id of set){const o2=G.cities[id].owner;if(R.includes(o2))gz.set(o2,(gz.get(o2)||0)+1)}const k=[...gz.values()].reduce((a,b)=>a+b,0),gzt=[...gz].map(([n,c])=>`${esc(nat(n).name)} gains ${c} cit${c===1?'y':'ies'}`).join(', ');
  const txt=`Peace: <b>${esc(w.name)}</b> ended. Terms: ${ps?`the puppet state <b>${esc(ps.name)}</b> is created under ${esc(nat(rl).name)}; `:''}${k?gzt+(o.puppet?`; ${esc(nat(gl).name)} becomes a puppet`:''):o.puppet?`${esc(nat(gl).name)} becomes a puppet`:o.regime?`${esc(nat(gl).name)} gets a new government`:termsText(o).length?'no land changes hands':'white peace'}${termsText(o).length?`; ${esc(nat(gl).name)} pays ${termsText(o).join(', ')}`:''}.`;
  for(const h of humans())inCtx(h,()=>{if(w.att.includes(h)||w.def.includes(h)){feed(txt,'good',null,10000);sfx('peace')}else news1(txt,[rl,gl],'good',5000)});
  for(const n of G.nations)if(n.alive&&!G.cities.some(c=>c.owner===n.id))eliminate(n.id,rl)}
/* AI: pick what to demand. Provinces where we hold at least half of the enemy's cities, tidied so the new
   border has no gore (connected to our land, small cut-off pockets absorbed), then every city in them. */
function aiDemandCities(w,side,greed=.5){const os=OS(side),cand=new Map();
  for(const p of G.provs){let mine=0,tot=0,holder=null;for(const id of p.cities){const c=G.cities[id];if(citySide(w,c)!==os&&!(w[side].includes(c.owner)&&c.occ&&c.occ.w===w.id))continue;tot++;if(w[side].includes(c.owner)){mine++;holder=c.owner}}
    if(tot&&holder!=null&&mine/tot>=greed)cand.set(p,holder)}
  if(!cand.size)return[];const tidy=tidyBorders(cand,w,w[side],w[os]),T=claimTargets(w,os);const ids=[];
  for(const [p] of tidy)for(const id of p.cities){const c=G.cities[id];if(citySide(w,c)===os&&T.has(cityNat(w,c)))ids.push(id)}return ids}
// What the AI holds of ours in provinces it fully occupies (what it would concede to stop a losing war)
function aiConcedeCities(w,side){return aiDemandCities(w,OS(side),1)}
// WW2-style puppet state carved out of the loser's land, loyal to the victor (new nation, its own cores)
const PS_FORM={dem:n=>'Republic of '+n,aut:n=>'Protectorate of '+n,fas:n=>'Reichskommissariat '+n,com:n=>"People's Republic of "+n,mon:n=>'Kingdom of '+n,the:n=>'Emirate of '+n};
function makePuppetState(ids,lord,from,indep,ideo){const L=nat(lord),F=nat(from),cs=ids.map(id=>G.cities[id]),pc=new Map();for(const c of cs)pc.set(c.prov,(pc.get(c.prov)||0)+c.upop);
  const mainP=G.provs[[...pc].sort((a,b)=>b[1]-a[1])[0][0]],cap=cs.slice().sort((a,b)=>b.upop-a.upop)[0];
  const cl=s=>s.replace(/\s*\(.*?\)/g,'').replace(/\s+(city|City|Province|Region|Oblast|Voivodeship)$/,'').trim();
  const gi=ideo&&IDEO[ideo]?ideo:L.ideo,fm=PS_FORM[gi]||PS_FORM[IDEO[gi].base]||PS_FORM.aut;let nm=fm(cl(mainP.name.length<20?mainP.name:cap.name));if(G.nations.some(n=>n.alive&&n.name===nm))nm=fm(cl(cap.name));
  const r=makeNation({key:'P'+G.nextId++,name:nm,cont:F.cont,pop:cs.reduce((s,c)=>s+c.pop,0),gdp:1,ideo:gi,hsl:distinctHsl(cs,indep?null:lord,-2)});
  registerNation(r);r.carvedFrom=from;
  for(const c of cs){c.owner=r.id;c.core=r.id;c.occ=null;c.cp=null;c.queue=[]}
  for(const p of G.provs)if(p.cities.length&&p.cities.every(id=>G.cities[id].owner===r.id)){p.owner=r.id;p.core=r.id;p.occ=null;p.integ=0}
  r.capital=r.origCap=cap.id;r.money=200+F.income*20;r.stability=55;r.res.steel=10;r.res.oil=20;
  G.op[r.id*G.cap+lord]=G.ob[r.id*G.cap+lord]=40;G.op[lord*G.cap+r.id]=G.ob[lord*G.cap+r.id]=30;G.op[r.id*G.cap+from]=G.ob[r.id*G.cap+from]=-40;G.op[from*G.cap+r.id]=G.ob[from*G.cap+r.id]=-60;
  if(!indep)setOverlord(r,lord);spawnUnit(r.id,'inf',Math.max(5000,Math.round(cs.length*1500/2500)*2500),cap.x,cap.y);G.mapDirty=true;G.bordersDirty=true;return r}
function applyTerms(gl,rl,o){const l=nat(gl),r=nat(rl),tre=o.tre??(o.treasury?.5:0);
  if(tre>0){const t=Math.max(0,l.money*tre);l.money-=t;r.money+=t}
  if(o.res>0)for(const k of RES){const q=(l.res[k]||0)*o.res;l.res[k]-=q;r.res[k]=(r.res[k]||0)+q}
  if(o.rep>0)(G.reps=G.reps||[]).push({from:gl,to:rl,pct:o.rep,days:365});
  if(o.dem>0){for(const u of G.units)if(u.owner===gl&&!u.dead){u.n=Math.floor(u.n*(1-o.dem));if(u.cargo)for(const c of u.cargo)c.n=Math.floor(c.n*(1-o.dem));if(u.n<=0)killUnit(u)}pruneUnits()}}
// War reparations: a share of the payer's income every day for a year
function dailyReps(){if(!G.reps||!G.reps.length)return;for(const p of G.reps){const f=nat(p.from),t=nat(p.to);if(!f.alive||!t.alive){p.days=0;continue}const a=Math.max(0,f.income*p.pct);f.money-=a;t.money+=a;p.days--}G.reps=G.reps.filter(p=>p.days>0)}
const termsText=o=>{const t=[],tre=o.tre??(o.treasury?.5:0);if(tre>0)t.push(`${Math.round(tre*100)}% of the treasury`);if(o.res>0)t.push(`${Math.round(o.res*100)}% of stored resources`);
  if(o.rep>0)t.push(`war payments of ${Math.round(o.rep*100)}% of income for a year`);if(o.dem>0)t.push(`breaking up ${Math.round(o.dem*100)}% of the army`);return t};
const dealText=(ids,o)=>{const ps=new Map();for(const id of ids){const c=G.cities[id];ps.set(c.prov,(ps.get(c.prov)||0)+1)}
  const full=[...ps].filter(([p,k])=>k===G.provs[p].cities.length).map(([p])=>G.provs[p].name),parts=[];
  if(ids.length)parts.push(`<b>${ids.length} cit${ids.length===1?'y':'ies'}</b>${full.length?` (whole provinces: ${full.slice(0,6).map(esc).join(', ')}${full.length>6?` +${full.length-6} more`:''})`:''}`);
  if(o.state&&o.state.length)parts.push(`a puppet state of <b>${o.state.length} cities</b>`);if(o.puppet)parts.push('becoming a puppet');if(o.regime)parts.push('a new government like ours, and an alliance');parts.push(...termsText(o));
  return parts.length?parts.join(' + '):'a white peace (everything returns)'};
// An AI leader offers (or imposes) a deal
function aiOfferDeal(n,w,side,dir,ids,o={}){const os=OS(side),other=leaderOf(w,os),recv=dir==='demand'?side:os,giver=OS(recv);
  if(!(dir==='demand'&&canForce(w,side))){const rf=memberRefusals(w,giver,ids,o);if(rf.length){ids=dropNations(w,ids,rf);if(o.state)o={...o,state:dropNations(w,o.state,rf)}}}
  if(dir==='demand'&&canForce(w,side)&&(ids.length||o.puppet||o.regime||(o.state&&o.state.length))){
    if(isHuman(other)){pushP(other);try{feed(`${flag(n,'sm')} <b>${esc(n.name)}</b> <b>forced peace</b> on us: ${dealText(ids,o)}.`,'war',null,12000);}finally{popP()}}
    applyDeal(w,recv,ids,o);return}
  if(isHuman(other)){pushP(other);try{if(!canAskPlayer(n.id,'peace'))return;
    ask(`${flag(n,'sm')} <b>${esc(n.name)}</b> offers peace: ${dir==='demand'?'they take':'we receive'} ${dealText(ids,o)}.`,()=>applyDeal(w,recv,ids,o),null,'warn');return}finally{popP()}}
  if(aiAcceptDeal(other,w,dir,ids,o))applyDeal(w,recv,ids,o)}
// The other side's answer to the player's offer: its leader and every member whose land is asked for
function playerOfferAnswer(P,ids,o){const w=P.w,other=leaderOf(w,OS(P.side)),giver=P.giver;
  const lead=aiAcceptDeal(other,w,P.dir,ids,o),rf=memberRefusals(w,giver,ids,o);return{ok:lead&&!rf.length,lead,rf}}
// Called from the AI war manager for war leaders
function aiPeace(n,w){const side=sideOf(w,n.id),s=warScore(w,side),days=G.day-w.start;
  if(s>.3&&days>30){const greed=canForce(w,side)?.34:.5;let ids=aiDemandCities(w,side,greed);const o={puppet:w.goal==='subjugation'&&side==='att'&&s>.55&&!nat(leaderOf(w,OS(side))).rebel,tre:s>.5?.5:s>.4?.25:0,res:s>.6?.3:0,rep:s>.7?.15:0};
    // Occupation & partition: allies keep the zones they hold; the leader turns its own zone into a puppet state
    const own=ids.filter(id=>G.cities[id].owner===n.id),big=own.length>=6;
    if(big&&(w.goal==='partition'||(own.length>=25&&rnd()<.3))){o.state=own;ids=ids.filter(id=>G.cities[id].owner!==n.id);if(w.goal==='partition'&&s>.55&&!nat(leaderOf(w,OS(side))).rebel)o.puppet=true}
    if(w.goal==='regime'&&side==='att'){ids=[];o.state=[];o.puppet=false;o.regime=true}
    if(ids.length||o.puppet||o.regime||(o.state&&o.state.length))return aiOfferDeal(n,w,side,'demand',ids,o)}
  if((s<-.12&&days>45)||(days>500&&Math.abs(s)<.12)||n.warEx>45){if(n.rebel&&s>-.3)return;
    const give=s<-.3?aiConcedeCities(w,side):[];aiOfferDeal(n,w,side,give.length?'concede':'demand',give,{})}}


/* ---- Player: peace negotiation map mode (Rise of Nations style) ----
   Their land shows red, land our side occupies yellow, what we ask for green (a puppet state purple).
   Conceding works the same on our own land. Click / Shift-click a city or province toggles it,
   Shift+drag a box adds everything inside, Ctrl+drag removes; a plain drag still pans the map.
   Sliders add money terms: treasury, resource stockpiles, reparations for a year, disbanding the army. */
function startPeaceSel(w,dir){if(!w)return;const side=sideOf(w,G.player);if(!side)return;
  if(w.la!==G.player&&w.ld!==G.player){feed('Only the war leaders can make the full peace. Ask for a separate peace instead.','warn',null,3500);return}closeModal();
  G.peaceSel={w,side,wasPaused:G.paused,brush:'annex'};if(!MP.role)G.paused=true;renderSpeed();G.sel.units.clear();renderUnitBar();closeLeft();peaceDir(dir||'demand')}
function peaceDir(dir){const P=G.peaceSel,w=P.w;P.dir=dir;P.giver=dir==='demand'?OS(P.side):P.side;P.elig=new Set();const T=claimTargets(w,P.giver);P.untouched=w[P.giver].filter(i=>!T.has(i)&&nat(i)?.alive);for(const c of G.cities)if(citySide(w,c)===P.giver&&T.has(cityNat(w,c)))P.elig.add(c.id);
  P.rgw=w.goal==='regime'&&P.side==='att'&&dir==='demand';if(P.rgw)P.elig=new Set();P.regime=P.rgw;P.sel=new Set();P.pst=new Set();P.puppet=false;P.tre=0;P.res=0;P.rep=0;P.dem=0;renderPeaceBar()}
function endPeaceSel(){if(!G.peaceSel)return;if(!MP.role)G.paused=G.peaceSel.wasPaused;G.peaceSel=null;$('#peacebar').classList.add('hidden');renderSpeed();G.mapDirty=true}
function peaceToggle(ids){const P=G.peaceSel,st=P.brush==='state'&&P.dir==='demand',S=st?P.pst:P.sel,O=st?P.sel:P.pst,all=ids.every(id=>S.has(id));
  for(const id of ids){if(all)S.delete(id);else{S.add(id);O.delete(id)}}sfx('click');renderPeaceBar()}
// Click: a city marker toggles that city; anywhere else in a province toggles all its eligible cities
function peaceClick(bx,by){const P=G.peaceSel;const c=cityMarkerAt(bx,by);let ids;
  if(c&&P.elig.has(c.id))ids=[c.id];else{const p=provAt(bx,by);if(!p)return;ids=p.cities.filter(id=>P.elig.has(id))}
  if(!ids.length){feed(P.dir==='demand'?'Nothing to take there. Pick land of the enemy side (red or yellow).':'You can only give up land of our side (red or yellow).','warn',null,2500);return}peaceToggle(ids)}
// Shift+drag adds every eligible city in the box, Ctrl+drag removes them
function peaceBox(b,remove){const P=G.peaceSel;if(!P||!b)return;const x0=Math.min(b.x0,b.x1),x1=Math.max(b.x0,b.x1),y0=Math.min(b.y0,b.y1),y1=Math.max(b.y0,b.y1),ids=[];
  for(const id of P.elig){const c=G.cities[id],[sx,sy]=toScr(c.x,c.y);if(sy<y0||sy>y1)continue;for(const [ox] of worldCopies()){const x=sx+ox*cam.z;if(x>=x0&&x<=x1){ids.push(id);break}}}
  if(!ids.length)return;const st=P.brush==='state'&&P.dir==='demand',S=st?P.pst:P.sel,O=st?P.sel:P.pst;
  for(const id of ids){if(remove){P.sel.delete(id);P.pst.delete(id)}else{S.add(id);O.delete(id)}}sfx('click');renderPeaceBar()}
function peaceSelAll(mode){const P=G.peaceSel,tk=P.w[OS(P.giver)];P.sel.clear();P.pst.clear();
  for(const id of P.elig)if(mode==='all'||(mode==='occ'&&tk.includes(G.cities[id].owner)))P.sel.add(id);renderPeaceBar()}
const PTERMS=[['tre','Take their treasury','Pay from our treasury',100],['res','Take their stored resources','Hand over our stored resources',100],['rep','War payments (share of their income for a year)','Make war payments (share of our income for a year)',50],['dem','Break up their army','Break up our army',100]];
function termNote(k,v){const P=G.peaceSel,pay=nat(leaderOf(P.w,P.giver));if(!v)return'none';
  if(k==='tre')return`${v}% · $${fmt(Math.max(0,pay.money)*v/100)}`;if(k==='res')return`${v}% of each`;
  if(k==='rep')return`${v}% · ≈$${fmt(Math.max(0,pay.income)*v/100)}/day`;let m=0;for(const u of G.units)if(u.owner===pay.id&&!u.dead)m+=u.n;return`${v}% · ${fmt(m*v/100)} troops`}
function peaceTerm(el){const P=G.peaceSel;if(!P)return;const k=el.dataset.pt,v=+el.value;P[k]=v/100;el.parentNode.querySelector('.tv').textContent=termNote(k,v);peacePred()}
const peaceOffer=P=>({regime:!!(P.rgw&&P.regime),puppet:P.dir==='demand'&&P.puppet&&!P.rgw,state:P.dir==='demand'?[...P.pst]:[],tre:P.tre,res:P.res,rep:P.rep,dem:P.dem});
function peacePred(){const P=G.peaceSel,el=$('#peacebar .ppred');if(!P||!el)return;const ids=[...P.sel],o=peaceOffer(P),other=leaderOf(P.w,OS(P.side));
  const ans=playerOfferAnswer(P,ids,o),acc=ans.ok,force=P.dir==='demand'&&canForce(P.w,P.side),empty=!ids.length&&!o.puppet&&!o.regime&&!o.state.length&&!o.tre&&!o.res&&!o.rep&&!o.dem;
  el.className='ppred '+(acc?'g':'r');el.innerHTML=(acc?'They will likely accept.':ans.lead&&ans.rf.length?`${ans.rf.map(i=>esc(nat(i).name)).join(', ')} will not give up the land asked of ${ans.rf.length>1?'them':'it'}.`:'They will refuse this.')+(force?' <span class="g">But we can FORCE it.</span>':'')+(empty?' <span class="mut">(nothing selected = white peace)</span>':'')}
function renderPeaceBar(){const P=G.peaceSel,el=$('#peacebar');if(!P){el.classList.add('hidden');return}el.classList.remove('hidden');P.paths=null;
  const w=P.w,other=nat(leaderOf(w,OS(P.side))),ids=[...P.sel],me=leaderOf(w,P.side),dem=P.dir==='demand',tk=w[OS(P.giver)];
  const zones=new Map();if(dem)for(const id of ids){const c=G.cities[id],to=w[P.side].includes(c.owner)?c.owner:me;zones.set(to,(zones.get(to)||0)+1)}
  let occ=0;for(const id of P.elig)if(tk.includes(G.cities[id].owner))occ++;
  const share=dealShare(w,P.giver,[...ids,...P.pst]),ps=new Set(ids.map(id=>G.cities[id].prov)),full=[...ps].filter(p=>G.provs[p].cities.every(id=>P.sel.has(id)||!P.elig.has(id))).length;
  el.innerHTML=`<div class="pbh">${flag(other,'sm')} <b>Peace with ${esc(other.name)}</b><div class="tseg pdir"><button class="${dem?'on':''}" onclick="peaceDir('demand')">Demand</button><button class="${dem?'':'on'}" onclick="peaceDir('concede')">Give in</button></div></div>
  <div class="plegend"><span><i style="background:#ff5050"></i>${dem?'Theirs':'Ours'}, not occupied</span><span><i style="background:#ffd640"></i>Occupied by ${dem?'our side':'them'}</span><span><i style="background:#50e66e"></i>${dem?'Demanded':'Given up'}</span>${dem?'<span><i style="background:#b278ff"></i>Puppet state</span>':''}</div>
  ${P.untouched&&P.untouched.length?`<div class="mut phelp">${dem?'Cannot be claimed':'They cannot claim'}: ${P.untouched.map(i=>esc(nat(i).name)).join(', ')} (${dem?'we have':'they have'} not occupied ${P.untouched.length>1?'their':'its'} land or fought ${P.untouched.length>1?'their':'its'} troops)</div>`:''}
  ${P.rgw?`<div class="phelp y">Regime change war: no land can be taken. Demand a new government, money and resources.</div>`:''}
  <div class="mut phelp">Click or Shift-click a city or province to toggle it · <b>Shift+drag</b> a box to add · <b>Ctrl+drag</b> to remove · drag to pan · Esc to cancel</div>
  <div class="pbs"><div><b class="g">${ids.length}</b><small>cities ${dem?'demanded':'given up'}</small></div><div><b>${full}</b><small>whole provinces</small></div>${dem?`<div><b class="pv">${P.pst.size}</b><small>puppet state</small></div>`:`<div><b class="y">${occ}</b><small>occupied by them</small></div>`}<div><b>${Math.round(share*100)}%</b><small>of ${dem?'their':'our'} land value</small></div></div>
  ${dem?`<div class="pbrush"><span class="mut">Selected cities go to:</span><button class="${P.brush==='annex'?'on':''}" onclick="G.peaceSel.brush='annex';renderPeaceBar()">Annex</button><button class="pvb ${P.brush==='state'?'on':''}" onclick="G.peaceSel.brush='state';renderPeaceBar()" data-tip="Selected cities become a new nation loyal to ${esc(nat(me).name)} (like a WW2 puppet state)">Puppet state</button></div>`:''}
  ${zones.size>1?`<div class="pzones"><span class="mut">Annexed zones:</span> ${[...zones].map(([n,k])=>`<span class="chip">${flag(nat(n),'sm')} ${esc(nat(n).name)} ${k}</span>`).join('')}</div>`:''}
  <div class="btns"><button data-act="psall" data-v="occ">Select all ${dem?'occupied':'they occupy'} (${occ})</button><button data-act="psall" data-v="all">Everything</button><button data-act="psall" data-v="none">Clear</button></div>
  <div class="sec">${dem?'Terms we demand':'Terms we offer (we pay)'}</div><div class="pterms">${PTERMS.map(([k,l,l2,mx])=>`<label><span>${dem?l:l2}</span><input type="range" min="0" max="${mx}" step="5" value="${Math.round(P[k]*100)}" data-pt="${k}" oninput="peaceTerm(this)"><b class="tv">${termNote(k,Math.round(P[k]*100))}</b></label>`).join('')}
  ${P.rgw?`<label class="pchk"><input type="checkbox" ${P.regime?'checked':''} onchange="G.peaceSel.regime=this.checked;peacePred()"> Put a ${esc(IDEO[nat(me).ideo].n.toLowerCase())} government in power in ${esc(other.name)} (it becomes our ally)</label>`:dem?`<label class="pchk"><input type="checkbox" ${P.puppet?'checked':''} onchange="G.peaceSel.puppet=this.checked;peacePred()"> Make ${esc(other.name)} our puppet</label>`:''}</div>
  <div class="ppred"></div>
  <div class="btns"><button class="primary" data-act="pssend">Send offer</button>${dem&&canForce(w,P.side)?'<button class="danger" data-act="psforce">Force peace</button>':''}<button data-act="pscancel">Cancel</button></div>`;peacePred()}
// A rejected offer keeps the negotiation open so it can be adjusted
function peaceSend(force){const P=G.peaceSel;if(!P)return;const w=P.w,other=leaderOf(w,OS(P.side)),ids=[...P.sel],o=peaceOffer(P),recv=P.dir==='demand'?P.side:OS(P.side);
  if(force&&!(P.dir==='demand'&&canForce(w,P.side)))return;
  const ans=force?null:playerOfferAnswer(P,ids,o);if(force||ans.ok){endPeaceSel();applyDeal(w,recv,ids,o);return}
  feed(ans.lead?`${ans.rf.map(i=>esc(nat(i).name)).join(', ')} refused to give up ${ans.rf.length>1?'their':'its'} land. Ask for less of it, or keep fighting.`:`${esc(nat(other).name)} rejected our peace offer. Ask for less, or keep fighting.`,'warn',null,4000);w.lastPeace=G.day}
// Map colours: one combined path per colour, rebuilt only when the selection changes
const PCOL=['rgba(235,45,45,.55)','rgba(255,212,40,.62)','rgba(60,230,95,.7)','rgba(170,105,255,.7)'];
function peacePaths(P){if(P.paths)return P.paths;const tk=new Set(P.w[OS(P.giver)]);
  const col=ids=>{const e=ids.filter(id=>P.elig.has(id));if(!e.length)return-1;if(e.every(id=>P.sel.has(id)||P.pst.has(id)))return e.some(id=>P.pst.has(id))?3:2;let o=0;for(const id of e)if(tk.has(G.cities[id].owner))o++;return o*2>=e.length?1:0};
  const out=[new Path2D(),new Path2D(),new Path2D(),new Path2D()],provs=new Set();for(const id of P.elig)provs.add(G.cities[id].prov);
  for(const pid of provs){const p=G.provs[pid];if(p.tiles.length<2){const k=col(p.cities);if(k>=0)out[k].addPath(p.path);continue}
    const ks=p.tiles.map(t=>col(G.tiles[t].cities)),kk=ks.filter(k=>k>=0);if(kk.every(k=>k===kk[0])){if(kk.length)out[kk[0]].addPath(p.path);continue}
    p.tiles.forEach((t,i)=>{if(ks[i]>=0)out[ks[i]].addPath(tilePath(G.tiles[t]))})}
  return P.paths=out}
function drawPeaceSel(){const P=G.peaceSel;if(!P)return;const z=cam.z,pp=peacePaths(P),tk=P.w[OS(P.giver)];
  for(const [ox] of worldCopies()){ctx.save();ctx.setTransform(dpr*z,0,0,dpr*z,dpr*(cam.x+ox*z),dpr*cam.y);for(let k=0;k<4;k++){ctx.fillStyle=PCOL[k];ctx.fill(pp[k],'evenodd')}ctx.restore()}
  for(const id of P.elig){const c=G.cities[id];const [sx,sy]=toScr(c.x,c.y);if(sx<-10||sy<-10||sx>W+10||sy>H+10)continue;const on=P.sel.has(id)||P.pst.has(id);
    if(!on&&!cityVis(c,z))continue;ctx.lineWidth=on?2.6:1.2;ctx.strokeStyle=P.pst.has(id)?'#b278ff':on?'#50e66e':tk.includes(c.owner)?'rgba(255,214,64,.8)':'rgba(255,90,90,.7)';ctx.beginPath();ctx.arc(sx,sy,on?8:6.5,0,7);ctx.stroke()}}