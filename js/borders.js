'use strict';
/* ================= BORDERS =================
   1) Stale occupations: an occupation only lasts while the occupier and the original owner are still at war with each
      other. Any left over after a war ends some other way (separate peace, a coalition member leaving, a war that was
      merged or removed) is resolved daily: the land goes back to its owner, or stays with the holder if that owner is gone.
   2) Border Fix agreements: after peace deals carve up a country, nations end up with exclaves deep inside a neighbour
      and single cities stranded inside someone else's province. Neighbours trade these "parcels" so each ends up on the
      right side of the border, balancing the value with a payment. The AI proposes them to each other and to the player;
      the player can open one from any neighbour's panel. */

function fixProvOwners(touched){
  for(const pid of touched){const p=G.provs[pid],m=new Map();for(const id of p.cities){const c=G.cities[id];if(c.occ)continue;m.set(c.owner,(m.get(c.owner)||0)+Math.sqrt(c.upop)+1)}
    if(!m.size)continue;let best=p.owner,bv=-1;for(const [k,v] of m)if(v>bv){bv=v;best=k}if(best!==p.owner)p.integ=0;p.owner=best;
    // land back with its original nation is that nation's core again (no "integrating" hatch, no leftover claim)
    if(best===G.countries[p.country].nation){p.core=best;p.integ=0}if(p.occ&&(p.owner===p.occ.from||!atWar(p.owner,p.occ.from)))p.occ=null}
  for(const n of G.nations)if(n.alive&&G.cities[n.capital]?.owner!==n.id&&G.cities.some(c=>c.owner===n.id))relocateCapital(n);
  G.mapDirty=true;G.bordersDirty=true}

function staleOccupations(){const touched=new Set();
  for(const c of G.cities){if(c.cp&&!atWar(c.owner,c.cp.by))c.cp=null;
    if(!c.occ||atWar(c.owner,c.occ.from))continue;const F=nat(c.occ.from);
    if(F.alive&&c.owner!==c.occ.from){c.owner=c.occ.from;c.queue=[]}c.occ=null;c.cp=null;touched.add(c.prov)}
  for(const p of G.provs){if(!p.occ||atWar(p.owner,p.occ.from))continue;const F=nat(p.occ.from);
    if(F.alive)for(const id of p.cities){const c=G.cities[id];if(c.owner===p.owner&&!c.occ){c.owner=p.occ.from;c.queue=[]}}
    p.occ=null;touched.add(p.id)}
  if(touched.size)fixProvOwners(touched)}

/* ---- parcels ---- */
const bfCityVal=c=>c.econ*K_INC*(1+.15*c.b.civ)*500+c.upop*.0004;
// land components of a nation's provinces (through land borders)
function landComps(i){const mine=G.provs.filter(p=>p.owner===i&&!p.occ),seen=new Set(),out=[];
  for(const p of mine){if(seen.has(p.id))continue;const comp=[p],st=[p];seen.add(p.id);
    while(st.length){const x=st.pop();for(const e of x.nb){if(e.sea)continue;const q=G.provs[e.to];if(q.owner===i&&!q.occ&&!seen.has(q.id)){seen.add(q.id);comp.push(q);st.push(q)}}}out.push(comp)}
  return out}
// every parcel `from` holds that belongs on `to`'s side of the border
function parcelsFor(from,to){const F=nat(from),out=[],capP=G.cities[F.capital]?.prov;
  // 1. small exclaves (not holding the capital) that belong to `to`: its core land, or land it mostly surrounds
  for(const comp of landComps(from)){if(comp.some(p=>p.id===capP))continue;const ids=comp.flatMap(p=>p.cities.filter(id=>G.cities[id].owner===from&&!G.cities[id].occ));if(!ids.length||ids.length>14)continue;
    const nb=new Map();let tot=0;for(const p of comp)for(const e of p.nb){if(e.sea)continue;const q=G.provs[e.to];if(q.owner===from)continue;tot++;nb.set(q.owner,(nb.get(q.owner)||0)+1)}
    // it goes back to the nation whose core it is when that is 'to'; otherwise 'to' must be its main neighbour
    const coreTo=ids.filter(id=>origOf(G.cities[id])===to||G.cities[id].core===to).length>=ids.length/2,top=[...nb].sort((a,b)=>b[1]-a[1])[0];
    if(!tot||!(nb.get(to)>0)||!(coreTo||top[0]===to&&top[1]/tot>=.35))continue;
    const big=landComps(from).reduce((s,c)=>Math.max(s,c.length),0);if(comp.length>=big)continue;
    out.push({ids,from,to,core:ids.some(id=>origOf(G.cities[id])===from),name:comp.length===1?comp[0].name:`${comp[0].name} +${comp.length-1}`})}
  // 2. single cities of ours stranded inside a province of theirs
  for(const p of G.provs){if(p.owner!==to||p.occ)continue;const ids=p.cities.filter(id=>{const c=G.cities[id];return c.owner===from&&!c.occ});if(!ids.length||out.some(x=>x.ids.includes(ids[0])))continue;
    out.push({ids,from,to,tiny:ids.length<=2,core:ids.some(id=>origOf(G.cities[id])===from),name:ids.length===1?G.cities[ids[0]].name:`${G.cities[ids[0]].name} +${ids.length-1}`})}
  for(const x of out){x.val=x.ids.reduce((s,id)=>s+bfCityVal(G.cities[id]),0);x.far=holdInfo(from,x.ids).dist>12}
  return out}
function bfParcels(a,b){return[...parcelsFor(a,b),...parcelsFor(b,a)]}

/* ---- AI judgement ----
   How much the deal is worth to nation `i` (positive = good for i). Land it receives counts at value (more if it is its
   own core), land it gives up counts double if it is its core and only 60% if it is not (stranded land is hard to hold
   and costs stability). Relations shift the result. */
function bfWorth(i,deal,other){let v=0;
  for(const x of deal.ps){if(x.to===i)v+=x.val*(x.ids.some(id=>origOf(G.cities[id])===i)?1.4:1);else v-=x.val*(x.core?(x.tiny?1.1:2):x.far?.25:.6)}
  v+=deal.pay*(deal.payer===other?1:-1);v+=op(i,other)*15;return v}
function bfBalance(deal,a,b){// payment that leaves the deal roughly fair: the side gaining more value pays the difference
  let va=0;for(const x of deal.ps)va+=(x.to===a?1:-1)*x.val;deal.payer=va>0?a:b;deal.pay=Math.round(Math.abs(va)*.85);
  const P=nat(deal.payer);if(deal.pay>Math.max(0,P.money*.6))deal.pay=Math.max(0,Math.round(P.money*.6));return deal}
function bfAccepts(i,deal,other){if(atWar(i,other))return false;const small=deal.ps.reduce((s,x)=>s+x.ids.length,0)<=3;if(op(i,other)<(small?-70:-45))return false;if(deal.payer===i&&nat(i).money<deal.pay)return false;
  // a handful of stranded cities is more trouble than it is worth: relations matter much less for those
  const tv=deal.ps.reduce((s,x)=>s+x.val,0);return bfWorth(i,deal,other)-(small?op(i,other)*15:0)>=(small?-(30+.4*tv):-30)}
function applyBorderFix(a,b,deal){const touched=new Set();
  for(const x of deal.ps)for(const id of x.ids){const c=G.cities[id];if(c.owner!==x.from||c.occ)continue;c.owner=x.to;c.queue=[];c.cp=null;touched.add(c.prov)}
  if(deal.pay>0){const P=nat(deal.payer),R=nat(deal.payer===a?b:a);P.money-=deal.pay;R.money+=deal.pay}
  fixProvOwners(touched);addOp(a,b,8);addOp(b,a,8);addTension(a,b,-15);
  const n=deal.ps.reduce((s,x)=>s+x.ids.length,0),A=nat(a),B=nat(b);
  const txt=`${ico('map')} Border agreement: ${flag(A,'sm')} <b>${esc(A.name)}</b> and ${flag(B,'sm')} <b>${esc(B.name)}</b> redraw their border (${n} cit${n>1?'ies':'y'} change hands${deal.pay>0?`, ${esc(nat(deal.payer).name)} pays $${fmt(deal.pay)}`:''}).`;
  if((isHuman(a)||isHuman(b)))forP([a,b],()=>{feed(txt,'good',null,7000)});else news(txt,[a,b],'good',5000)}

// everyone we could tidy a border with: province neighbours, plus anyone holding cities inside our provinces or owning
// provinces where we hold cities (those enclaves often do not touch at province level, so are not "neighbours")
function bfPartners(i){const s=new Set(nat(i).nbrs);for(const c of G.cities){const po=G.provs[c.prov].owner;if(c.owner===i&&po!==i&&po>=0)s.add(po);else if(po===i&&c.owner!==i)s.add(c.owner)}s.delete(i);return s}
// weekly, per AI nation: look for a neighbour to tidy the border with
function aiBorderFix(n){if(n.atWar||rnd()>.3||G.day-(n.bfT??-999)<60)return;
  for(const t of [...bfPartners(n.id)].sort(()=>rnd()-.5)){const T=nat(t);if(!T.alive||atWar(n.id,t)||G.day-(T.bfT??-999)<30)continue;
    const ps=bfParcels(n.id,t);if(!ps.length)continue;
    // the AI never trades away anyone's core land (Kaliningrad, Alaska and the like stay put); it fixes land taken in wars
    // (except tiny stranded bits of a city or two, which are sold if the price is right)
    const ok=ps.filter(x=>!x.core||x.tiny);if(!ok.length)continue;
    // the whole package first; if either side balks, piece by piece (small deals go through between unfriendly neighbours)
    const both=d=>bfAccepts(n.id,d,t)&&(t===G.player||bfAccepts(t,d,n.id));let deal=bfBalance({ps:ok},n.id,t);
    if(!both(deal)){const good=ok.filter(x=>both(bfBalance({ps:[x]},n.id,t)));deal=null;
      // bundle the stranded bits both sides accept one by one, but keep each agreement small
      for(let m=Math.min(good.length,3);m>0&&!deal;m--){const d=bfBalance({ps:good.slice(0,m)},n.id,t);if(both(d))deal=d}}
    if(!deal)continue;n.bfT=G.day;
    if(isHuman(t)){pushP(t);try{if(!canAskPlayer(n.id,'border'))return;
      ask(`${flag(n,'sm')} <b>${esc(n.name)}</b> offers a <b>border fix</b>:<br>${bfListHTML(deal,G.player)}`,()=>{T.bfT=G.day;applyBorderFix(n.id,t,deal)},()=>addOp(n.id,t,-3),'warn');return}finally{popP()}}
    if(bfAccepts(t,deal,n.id)){T.bfT=G.day;applyBorderFix(n.id,t,deal)}return}}

/* ---- player dialog ---- */
let BF=null;
function bfListHTML(deal,me){const give=deal.ps.filter(x=>x.from===me),take=deal.ps.filter(x=>x.to===me);
  const li=x=>`${esc(x.name)} <span class="mut">(${x.ids.length} cit${x.ids.length>1?'ies':'y'}, ~$${fmt(x.val)}${x.core?' · core':''})</span>`;
  return`${take.length?`<div><b class="g">We receive:</b> ${take.map(li).join(', ')}</div>`:''}${give.length?`<div><b class="r">We hand over:</b> ${give.map(li).join(', ')}</div>`:''}${deal.pay>0?`<div>${deal.payer===me?'<b class="r">We pay':'<b class="g">They pay'} $${fmt(deal.pay)}</b></div>`:''}`}
function borderFixDialog(id){const o=nat(id);if(atWar(G.player,id))return feed('Not while we are at war with them.','warn');
  const ps=bfParcels(G.player,id);if(!ps.length)return feed(`Our border with ${esc(o.name)} has nothing to fix: no cut-off pieces of land or stuck cities on either side.`,'warn');
  BF={id,ps,on:new Set(ps.map((_,i)=>i)),pay:null};
  modal(`<div class="ph">${flag(o,'big')}<div><h2>Border Fix with ${esc(o.name)}</h2><div class="sub">Swap cut-off pieces of land and stuck cities so each side's land is in one piece · relations ${Math.round(op(id,G.player))}</div></div><button class="x" data-act="closemodal">X</button></div><div class="pb" id="bfbody"></div>`);renderBF()}
function bfDeal(){const ps=BF.ps.filter((_,i)=>BF.on.has(i));const d=bfBalance({ps},G.player,BF.id);if(BF.pay!=null){d.pay=BF.pay.v;d.payer=BF.pay.p}return d}
function renderBF(){if(!BF||!$('#bfbody'))return;const o=nat(BF.id),me=G.player,d=bfDeal(),ok=d.ps.length&&bfAccepts(BF.id,d,me),canPay=d.payer!==me||nat(me).money>=d.pay;
  const row=(x,i)=>`<label class="arow"><input type="checkbox" data-act="bft" data-v="${i}" ${BF.on.has(i)?'checked':''}> ${esc(x.name)} <span class="mut">${x.ids.length} cit${x.ids.length>1?'ies':'y'} · ~$${fmt(x.val)}${x.core?' · <span class="y">core</span>':''}</span></label>`;
  const give=BF.ps.map((x,i)=>[x,i]).filter(([x])=>x.from===me),take=BF.ps.map((x,i)=>[x,i]).filter(([x])=>x.to===me);
  $('#bfbody').innerHTML=`<div class="sec">We receive</div>${take.length?take.map(([x,i])=>row(x,i)).join(''):'<div class="mut">Nothing of theirs is on our side.</div>'}
   <div class="sec">We hand over</div>${give.length?give.map(([x,i])=>row(x,i)).join(''):'<div class="mut">Nothing of ours is on their side.</div>'}
   <div class="sec">Payment</div><div>${d.pay>0?`${d.payer===me?'<b class="r">We pay':'<b class="g">They pay'} $${fmt(d.pay)}</b>`:'No payment'} <span class="mut">(based on the land's value)</span></div>
   <div class="btns" style="margin-top:6px"><button data-act="bfpay" data-v="-1">−25%</button><button data-act="bfpay" data-v="1">+25%</button><button data-act="bfpay" data-v="0">Fair</button></div>
   <div style="margin-top:8px">${!d.ps.length?'<span class="mut">Select something to swap.</span>':!canPay?'<span class="r">We cannot afford this payment.</span>':ok?`<span class="g">${esc(o.name)} is likely to accept.</span>`:`<span class="r">${esc(o.name)} would refuse${op(BF.id,me)<-45?' (relations too bad)':''}.</span>`}</div>
   <div class="btns" style="margin-top:8px"><button class="on" data-act="bfgo" ${d.ps.length&&canPay?'':'disabled'}>Offer agreement</button></div>`}
function bfAct(a,d){if(!BF)return;
  if(a==='bft'){const i=+d.v;BF.on.has(i)?BF.on.delete(i):BF.on.add(i);BF.pay=null}
  else if(a==='bfpay'){const f=bfBalance({ps:BF.ps.filter((_,i)=>BF.on.has(i))},G.player,BF.id);const cur=BF.pay||{v:f.pay,p:f.payer};
    if(+d.v===0)BF.pay=null;else{let v=(cur.p===G.player?1:-1)*cur.v+(+d.v)*Math.max(50,f.pay*.25)*1;BF.pay=v>=0?{v:Math.round(v),p:G.player}:{v:Math.round(-v),p:BF.id}}}
  else if(a==='bfgo'){const deal=bfDeal();if(!deal.ps.length)return;
    if(bfAccepts(BF.id,deal,G.player)){applyBorderFix(G.player,BF.id,deal);nat(BF.id).bfT=G.day;closeModal();BF=null;return}
    feed(`${esc(nat(BF.id).name)} rejected the border agreement.`,'warn');addOp(BF.id,G.player,-2)}
  renderBF()}

/* ================= RELEASES =================
   Any nation can release land it holds as an independent country (or a puppet):
   - a historical nation: all the cities we hold that originally belonged to it (by the map's original countries). If it no
     longer exists it is brought back; if it still exists the land is simply returned to it.
   - one of our own provinces as a brand-new nation.
   The AI does this realistically (releaseTick): it lets go of distant, cut-off conquests it gains nothing from, of
   peoples it cannot hold while unstable, and returns land to a revived or friendly owner. */
const origOf=c=>G.countries[G.provs[c.prov].country].nation;
// land we hold that came from other nations, grouped by original nation
function releasables(i){const m=new Map();for(const c of G.cities){if(c.owner!==i||c.occ||c.cp)continue;const o=origOf(c);if(o===i)continue;if(!m.has(o))m.set(o,[]);m.get(o).push(c.id)}return m}
function releaseNation(holder,t,puppet,ideo,only){const H=nat(holder),T=nat(t);let ids=(releasables(holder).get(t)||[]);if(only){const s=new Set(only);ids=ids.filter(id=>s.has(id))}if(!ids.length)return false;
  const cs=ids.map(id=>G.cities[id]),touched=new Set(cs.map(c=>c.prov)),back=T.alive;
  if(!back){Object.assign(T,{alive:true,overlord:-1,faction:-1,allies:new Set(),sanc:new Set(),just:{},mods:[],nukes:0,atWar:false,warEx:0,rp:0,stability:55,lastWarEnd:G.day,threat:-1,cd:{},gifts:{},inv:null,integ:null});
    T.money=150+cs.reduce((s,c)=>s+c.econ,0)*K_INC*60;for(const r of RES)T.res[r]=Math.max(T.res[r]||0,r==='oil'?20:r==='steel'?10:0)}
  for(const c of cs){c.owner=t;c.core=t;c.queue=[];c.cp=null;c.occ=null}
  for(const pid of touched){const p=G.provs[pid];if(p.cities.every(id=>G.cities[id].owner===t)){p.core=t;p.integ=0}}
  fixProvOwners(touched);if(!back||G.cities[T.capital]?.owner!==t){const oc=G.cities[T.origCap];T.capital=oc&&oc.owner===t?oc.id:-1;if(T.capital<0)relocateCapital(T);if(!back)T.origCap=T.capital}
  if(!back){const cap=G.cities[T.capital];if(cap)spawnUnit(t,'inf',Math.max(5000,Math.round(cs.length*1500/2500)*2500),cap.x,cap.y)}
  addOp(t,holder,back?25:40,back?8:15);addOp(holder,t,15,5);for(const m of G.nations)if(m.alive&&m.id!==holder&&m.id!==t)addOp(m.id,holder,3);
  if(puppet&&!back)setOverlord(T,holder);
  if(!back&&ideo&&IDEO[ideo]&&T.ideo!==ideo){T.ideo0??=T.ideo;T.base??=T.name;T.ideo=ideo;T.support[ideo]=Math.max(T.support[ideo]||0,60*SUPK);setFlag(T,ideoFlag(T,ideo));if(rnd()<.6)renameNation(T,NAME_FORMS[ideo][0].replace('{b}',baseName(T)),true)}
  if(isHuman(holder))H.stability=Math.min(100,H.stability+2);rebuildWarSet();G.mapDirty=true;G.bordersDirty=true;
  const txt=`${ico('flag')} ${flag(H,'sm')} <b>${esc(H.name)}</b> ${back?'returned':'released'} ${cs.length} cit${cs.length>1?'ies':'y'} ${back?'to':'as'} ${flag(T,'sm')} <b>${esc(T.name)}</b>${!back?(puppet?' (a puppet state)':' (independent)')+' · '+IDEO[T.ideo].n:''}.`;
  if((isHuman(holder)||isHuman(t)))forP([holder,t],()=>{feed(txt,'good',null,7000)});else news(txt,[holder,t],'good',5000);return true}
function releaseProvince(holder,pid,puppet,ideo){return releaseLand(holder,G.provs[pid].cities,puppet,ideo)}
function releaseLand(holder,list,puppet,ideo){const H=nat(holder),ids=list.filter(id=>{const c=G.cities[id];return c.owner===holder&&!c.occ&&!c.cp});
  if(!ids.length||ids.includes(H.capital))return false;const r=makePuppetState(ids,holder,holder,!puppet,ideo);const p=G.provs[G.cities[ids[0]].prov],np=new Set(ids.map(id=>G.cities[id].prov)).size;
  G.op[r.id*G.cap+holder]=G.ob[r.id*G.cap+holder]=puppet?45:30;G.op[holder*G.cap+r.id]=G.ob[holder*G.cap+r.id]=25;r.carvedFrom=null;
  const txt=`${ico('flag')} ${flag(H,'sm')} <b>${esc(H.name)}</b> released ${np>1?np+' provinces':esc(p.name)} as ${flag(r,'sm')} <b>${esc(r.name)}</b>${puppet?' (a puppet state)':''} · ${IDEO[r.ideo].n}.`;
  if(isHuman(holder)){pushP(holder);try{feed(txt,'good',null,7000);}finally{popP()}}else news(txt,[holder,r.id],'good',5000);return r}

// how cut off a group of held cities is from the holder: share of them outside the holder's main landmass, and distance
function holdInfo(i,ids){const capP=G.cities[nat(i).capital]?.prov,main=new Set();for(const comp of landComps(i))if(comp.some(p=>p.id===capP))for(const p of comp)main.add(p.id);
  const cap=G.cities[nat(i).capital];let off=0,dist=0;for(const id of ids){const c=G.cities[id];if(!main.has(c.prov))off++;if(cap)dist+=Math.hypot(wrapD(c.x-cap.x),c.y-cap.y)/S}
  return{off:off/ids.length,dist:dist/ids.length}}
// weekly, per AI nation at peace
function releaseTick(n){if(n.atWar||n.rebel||n.overlord>=0||rnd()>.2||G.day-(n.relT??-999)<90)return;
  for(const [t,ids] of releasables(n.id)){const T=nat(t),h=holdInfo(n.id,ids);if(T.rebel)continue;
    const dem=isDem(n.ideo),agg=n.ai.agg,unstable=n.stability<35,far=h.off>.6&&h.dist>12,attached=h.off<.4;
    // land joined to our own is valuable and defensible: nations keep it unless their character says otherwise
    // (a peaceful democracy may free a conquered people; a collapsing regime may have to let go); everyone else keeps it
    const idealist=dem&&agg<.06,held=G.day-(n.lastWarEnd??-9999);
    let want=0;
    if(attached){
      if(!T.alive)want=(idealist&&ids.length>=4&&held>365?.02:0)+(n.stability<20?.06:0)-agg*.1;
      else if(!atWar(n.id,t))want=(idealist&&op(n.id,t)>50&&held>365?.02:0)+(n.stability<20&&op(n.id,t)>0?.04:0)}
    else if(!T.alive){// bring the nation back: distant cut-off conquests, unstable empires, democracies holding a whole foreign people
      want=(far?.5:0)+(unstable?.3:0)+(idealist&&ids.length>=4?.2:0)+(h.off>.9?.2:0)-(agg-.2)*.5;}
    else if(!atWar(n.id,t)){// hand distant, cut-off land back to its original owner if relations allow
      want=(far?.4:0)+(op(n.id,t)>20?.2:0)+(unstable?.2:0)-(op(n.id,t)<-30?.6:0)}
    // a distant, cut-off holding inside a hostile nation that will not take it back: set it up as its own (buffer) state
    // (only from whole provinces of 3+ cities: never a state made of scattered single cities)
    const whole=ids.length>=3&&ids.every(id=>G.provs[G.cities[id].prov].cities.every(j=>G.cities[j].owner===n.id));
    if(T.alive&&far&&whole&&op(n.id,t)<-30&&!atWar(n.id,t)&&rnd()<(.12+(unstable?.15:0))){n.relT=G.day;const ind=rnd()<.5,r=makePuppetState(ids,n.id,t,ind,aiReleaseIdeo(n,nat(t).ideo,!ind));
      news(`${ico('flag')} ${flag(n,'sm')} <b>${esc(n.name)}</b> set up its faraway lands as ${flag(r,'sm')} <b>${esc(r.name)}</b>${r.overlord===n.id?' (a puppet state)':''}.`,[n.id,r.id,t],'warn',5000);return}
    if(rnd()<want*.5){n.relT=G.day;
      if(T.alive&&isHuman(t)){pushP(t);try{if(!canAskPlayer(n.id,'release'))return;ask(`${flag(n,'sm')} <b>${esc(n.name)}</b> offers to return <b>${ids.length}</b> of our original cit${ids.length>1?'ies':'y'} it holds.`,()=>releaseNation(n.id,t,false),()=>addOp(n.id,t,-5),'good');return}finally{popP()}}
      const pup=!T.alive&&(attached?!idealist||rnd()<.4:!dem&&n.str>3*Math.max(1,ids.length*2000)&&rnd()<.5);
      releaseNation(n.id,t,pup,T.alive?null:aiReleaseIdeo(n,T.ideo,pup));return}}}
// the government a nation installs in land it releases: puppets always copy it; free states often keep their own old system,
// though ideological regimes like to spread theirs
function aiReleaseIdeo(n,old,puppet){if(puppet||!old)return n.ideo;const push={dem:.55,com:.7,the:.6,aut:.4,mon:.3}[IDEO[n.ideo].base]??.4;return rnd()<push?n.ideo:old}

/* ---- player UI ---- */
// RL: the release being set up in the dialog. t: original nation (-1: a brand-new nation), ids: cities, puppet, ideo
let RL=null;
function releaseDialog(t,ids){const me=G.player;ids=ids.filter(id=>{const c=G.cities[id];return c.owner===me&&!c.occ&&!c.cp&&(t<0||origOf(c)===t)});
  if(t<0)ids=ids.filter(id=>id!==nat(me).capital);if(!ids.length)return feed('Nothing there can be released.','warn',null,2500);
  const T=t>=0?nat(t):null;if(T&&T.alive&&atWar(me,t))return feed(`We are at war with ${esc(T.name)}.`,'warn',null,2500);RL={t,ids,puppet:false,ideo:T&&!T.alive?T.ideo:nat(me).ideo};renderRL()}
function renderRL(){const me=G.player,T=RL.t>=0?nat(RL.t):null,back=T&&T.alive,cs=RL.ids.map(id=>G.cities[id]),np=new Set(cs.map(c=>c.prov)).size,up=cs.reduce((s,c)=>s+c.upop,0);
  const what=`${cs.length} cit${cs.length>1?'ies':'y'} in ${np} province${np>1?'s':''} · ${fmt(up)} people`;
  const head=back?`Return land to ${esc(T.name)}`:T?`Release ${esc(T.name)}`:'Release a new nation';
  modal(`<div class="ph"><div><h2>${head}</h2><div class="sub">${what}</div></div><button class="x" data-act="closemodal">X</button></div><div class="pb">
  ${back?`<p>These cities go back to ${flag(T,'sm')} <b>${esc(T.name)}</b>. They will like us much more, and we stop paying the non-core penalty on them.</p>`:`
  <div class="sec">Status</div><div class="tseg">${btn('Independent',RL.puppet?'':'on','relpup',0,'data-v="0"')}${btn('Puppet state',RL.puppet?'on':'','relpup',0,'data-v="1"')}</div>
  <div class="mut" style="font-size:11px">${RL.puppet?'A puppet follows our lead and pays us tribute.':'A free nation, friendly to us for freeing it.'}</div>
  <div class="sec">Government</div><div class="tseg">${IK.map(k=>btn(IDEO[k].n,RL.ideo===k?'on':'','relideo',0,`data-v="${k}"`)).join('')}</div>
  <div class="mut" style="font-size:11px">${T&&RL.ideo===T.ideo?'Its old system of government.':RL.ideo===nat(me).ideo?'The same system as ours: it will be friendlier to us.':'&nbsp;'}</div>`}
  <div class="sec">Cities</div><div class="mut" style="max-height:120px;overflow:auto">${cs.slice().sort((a,b)=>b.upop-a.upop).map(c=>esc(c.name)).join(', ')}</div>
  <div class="btns" style="margin-top:10px">${btn(back?'Return land':'Release','on','relgo',0)}${btn('Cancel','','closemodal',0)}</div></div>`)}
function relAct(a,d){if(!RL)return;
  if(a==='relpup'){RL.puppet=d.v==='1';return renderRL()}
  if(a==='relideo'){RL.ideo=d.v;return renderRL()}
  if(a==='relgo'){const ok=RL.t>=0?releaseNation(G.player,RL.t,RL.puppet,RL.ideo,RL.ids):releaseLand(G.player,RL.ids,RL.puppet,RL.ideo);RL=null;closeModal();
    if(ok){closeLeft();if(G.bigTab)renderBig()}}}
function releaseHTML(){const me=G.player;if(me<0)return'';const rs=[...releasables(me)].sort((a,b)=>b[1].length-a[1].length);if(!rs.length)return'';
  return`<div class="sec">Land from other nations</div>`+rs.slice(0,12).map(([t,ids])=>{const T=nat(t),h=holdInfo(me,ids),up=ids.reduce((s,id)=>s+G.cities[id].upop,0);
    return`<div class="card"><div class="t">${fb(T,true)}<small>${ids.length} cit${ids.length>1?'ies':'y'} · ${fmt(up)} people${h.off>.5?' · <span class="y">cut off from our homeland</span>':''}${T.alive?'':' · <span class="mut">nation no longer exists</span>'}</small></div>
    <div class="btns">${btn(T.alive?'Return all…':'Release…','','reldlg',t,`data-tip="${T.alive?'Give all these cities back':'Bring this nation back'}: choose status and government"`)}</div></div>`}).join('')}
// release buttons for a group of our cities, grouped by the nation they came from
function relGroupsHTML(cs){const me=G.player,g=new Map();for(const c of cs){if(c.owner!==me||c.occ||c.cp)continue;const o=origOf(c);if(o===me&&c.id===nat(me).capital)continue;if(!g.has(o))g.set(o,[]);g.get(o).push(c.id)}
  if(!g.size)return'';G.relG=[...g].filter(([o])=>o===me||!atWar(me,o));
  // any of it (conquered land included) can also become a brand-new nation; with mixed origins, all of it together
  const all=[...g.values()].flat();if(g.size>1||!g.has(me))G.relG.push([-1,all]);
  const pl=n=>`${n} cit${n>1?'ies':'y'}`;
  return`<div class="btns">${G.relG.map(([o,ids],i)=>{const n=ids.length,T=o>=0?nat(o):null,lbl=o<0&&g.size>1?'Release all as one new nation':o<0||o===me?(g.size>1?'Release our own land as a new nation':'Release as a new nation'):T.alive?`Return to ${esc(T.name)}`:`Release ${esc(T.name)}`;
    return btn(`${lbl}${g.size>1||n>1?` (${pl(n)})`:''}…`,'','relgrp',i)}).join('')}</div>`}
// province panel: every city of ours in the province, even where the province as a whole belongs to someone else
function provReleaseHTML(p,c){return relGroupsHTML(p.cities.map(id=>G.cities[id]))}
// a selection of cities grown to whole map subdivisions (tiles): picking one city of a tile means the whole tile
function tileExpand(cs){const me=G.player,s=new Set(cs.map(c=>c.id));for(const c of cs){const t=G.tiles&&c.tile!=null?G.tiles[c.tile]:null;if(t)for(const id of t.cities)if(G.cities[id].owner===me)s.add(id)}return[...s].map(id=>G.cities[id])}
