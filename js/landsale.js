'use strict';
/* ================= LAND SALES =================
   The player offers some of its cities to another nation, for a price or as a gift. The other nation only takes the
   land if it suits it:
   - what the land earns and how many people live there (Border Fix's city value)
   - resources, worth more when the buyer is short of them or has none
   - its own former land is wanted back
   - land that joins the buyer's own with a clean border is worth more; a ragged border or a province split in two is
     worth less; land overseas or cut off is worth less the further it is from the buyer's capital
   - a foreign people to govern is a burden (more so for an unstable nation)
   - character (expansionist nations want land), relations, sanctions, and whether it can pay.
   The capital, occupied cities and cities being occupied cannot be sold. */
let LS=null;
const saleIds=(ids,me)=>ids.filter(id=>{const c=G.cities[id];return c&&c.owner===me&&!c.occ&&!c.cp&&id!==nat(me).capital});
function saleCanBuy(b,s){const B=nat(b);return B&&B.alive&&b!==s&&!B.rebel&&!atWar(b,s)}

// the provinces in `pids` that share a landmass with nation b (reachable over land from b's provinces)
function sameLandmass(b,pids){const out=new Set(),seen=new Set();
  for(const start of pids){if(seen.has(start))continue;const comp=[start],st=[start];seen.add(start);let hit=false;
    while(st.length){const p=G.provs[st.pop()];if(p.owner===b)hit=true;for(const e of p.nb){if(e.sea||seen.has(e.to))continue;seen.add(e.to);comp.push(e.to);st.push(e.to)}}
    if(hit)for(const id of comp)if(pids.includes(id))out.add(id)}
  return out}
// how nation b judges taking the cities `ids` from nation s: {worth, cost, max, no, why:[[text, value]]}
function landEval(b,ids,s){const B=nat(b),Sn=nat(s),cs=ids.map(id=>G.cities[id]),why=[],no=[];
  if(B.sanc.has(s)||Sn.sanc.has(b))no.push('Sanctions are in place between us');
  const o=op(b,s);if(o<-40)no.push('Relations are too bad');
  if(B.stability<15)no.push('Too unstable to take on new land');
  // income and people
  const base=cs.reduce((t,c)=>t+bfCityVal(c),0);why.push([`Income and people (${cs.length} cit${cs.length>1?'ies':'y'})`,base]);
  // resources
  let rv=0;const rs=new Map();for(const c of cs){if(!c.res)continue;const t=c.res.t,amt=c.res.amt*.5*(1+c.b.mine);
    const p=B.prod[t]||0,u=B.cons[t]||0,m=u>p?1.8:p<=0?1.3:1;rv+=amt*mprice(t)*250*m;rs.set(t,(rs.get(t)||0)+amt)}
  if(rv>0){const short=[...rs.keys()].filter(t=>(B.cons[t]||0)>(B.prod[t]||0));
    why.push([`Resources: ${[...rs.keys()].map(t=>RINFO[t].n).join(', ')}${short.length?` (they are short of ${short.map(t=>RINFO[t].n).join(', ')})`:''}`,rv])}
  // does it join their land? flood from their provinces through the provinces being handed over
  const R=new Map();for(const c of cs){if(!R.has(c.prov))R.set(c.prov,[]);R.get(c.prov).push(c)}
  const reach=new Set(),st=[];for(const pid of R.keys()){const p=G.provs[pid];
    if(p.owner===b||p.cities.some(id=>G.cities[id].owner===b)||p.nb.some(e=>!e.sea&&G.provs[e.to].owner===b)){reach.add(pid);st.push(pid)}}
  while(st.length){const p=G.provs[st.pop()];for(const e of p.nb){if(e.sea||!R.has(e.to)||reach.has(e.to))continue;reach.add(e.to);st.push(e.to)}}
  const vOf=list=>list.reduce((t,c)=>t+bfCityVal(c),0)+(rv&&base?rv*list.reduce((t,c)=>t+bfCityVal(c),0)/base:0);
  const joined=[...reach].flatMap(pid=>R.get(pid)),cut=cs.filter(c=>!reach.has(c.prov));
  let adj=0;
  if(joined.length){// border quality: how much of the handed-over land's outline touches them, and provinces left split
    let toB=0,tot=0;for(const pid of reach)for(const e of G.provs[pid].nb){if(e.sea||R.has(e.to))continue;tot++;if(G.provs[e.to].owner===b)toB++}
    const clean=tot?toB/tot:1;let split=0;for(const pid of reach){const p=G.provs[pid],give=new Set(R.get(pid).map(c=>c.id));
      if(p.cities.some(id=>!give.has(id)&&G.cities[id].owner!==b))split+=R.get(pid).length}
    const sp=split/joined.length,f=.15+.45*clean-.45*sp,v=vOf(joined)*f;adj+=v;
    why.push([clean>.45&&sp<.3?'Joins their land with a clean border':sp>=.3?'Splits provinces: a messy new border':'Joins their land, but the border is messy',v])}
  if(cut.length){const cap=G.cities[B.capital];const d=cap?cut.reduce((t,c)=>t+Math.hypot(wrapD(c.x-cap.x),c.y-cap.y)/S,0)/cut.length:99;
    // reachable by sea (a coast or an island) is an overseas territory; land shut in by other nations is an exclave
    // (on the same landmass as the buyer it is an exclave even if it has a coast)
    const same=sameLandmass(b,[...new Set(cut.map(c=>c.prov))]);
    const coastal=cut.filter(c=>!same.has(c.prov)),inland=cut.filter(c=>same.has(c.prov));
    const all=n=>n===cs.length?'All of it is':`${n} cit${n>1?'ies are':'y is'}`;
    if(coastal.length){const f=d<6?-.2:d<15?-.4:d<35?-.6:-.8,v=vOf(coastal)*f;adj+=v;why.push([`${all(coastal.length)} overseas (~${Math.round(d)}° from their capital)`,v])}
    if(inland.length){const v=vOf(inland)*-1.05;adj+=v;why.push([`${all(inland.length)} a cut-off piece of land shut in by other nations`,v])}}
  // their own former land
  const former=cs.filter(c=>origOf(c)===b||c.core===b);if(former.length){const v=vOf(former)*.6;adj+=v;why.push([`Their own former land (${former.length} cit${former.length>1?'ies':'y'})`,v])}
  // character
  const agg=B.ai?.agg??.3;let worth=base+rv+adj;
  const cm=clamp(.85+agg*.6,.85,1.35);if(Math.abs(cm-1)>.04){why.push([cm>1?'Land-hungry: wants more land':'Careful about new land',worth*(cm-1)]);worth*=cm}
  if(o>25){const v=worth*Math.min(.2,o/400);why.push(['Good relations with us',v]);worth+=v}else if(o<-10){const v=worth*Math.max(-.3,o/150);why.push(['Does not trust us',v]);worth+=v}
  // burden: governing a foreign people
  const fpop=cs.filter(c=>origOf(c)!==b&&c.core!==b).reduce((t,c)=>t+c.upop,0);let cost=fpop*.0002*(B.stability<35?1.8:1)*(B.ideo==='dem'?1.2:1);
  if(cost>0)why.push([`Ruling ${fmt(fpop)} people who are not theirs${B.stability<35?' while unstable':''}`,-cost]);
  const net=worth-cost,max=Math.max(0,Math.floor(Math.min(net,B.money*.7)));
  return{worth,cost,net,max,no,why}}
function saleAccepts(b,ids,s,price){const e=landEval(b,ids,s);if(e.no.length)return{ok:false,e,why:e.no[0]};
  if(e.net<=0)return{ok:false,e,why:'The land is more trouble than it is worth to them'};
  if(price>nat(b).money*.7)return{ok:false,e,why:'They cannot afford that price'};
  if(price>e.net)return{ok:false,e,why:'The price is too high for what the land is worth to them'};return{ok:true,e}}
function applySale(s,b,ids,price){const Sn=nat(s),B=nat(b),touched=new Set();ids=saleIds(ids,s);if(!ids.length)return false;
  const e=landEval(b,ids,s);
  for(const id of ids){const c=G.cities[id];c.owner=b;c.queue=[];c.cp=null;c.occ=null;touched.add(c.prov);
    for(const m of G.msl||[])if(m.st===0&&m.c===id&&m.o===s)m.c=Sn.capital}// stored missiles go home to the capital
  if(price>0){B.money-=price;Sn.money+=price}
  fixProvOwners(touched);expelUnits();if(typeof syncNukes==='function')syncNukes();
  const gift=price<=0;addOp(b,s,gift?clamp(6+30*e.net/Math.max(1,B.income*60),6,40):5,gift?10:2);addTension(b,s,gift?-25:-12);
  G.bordersDirty=true;G.mapDirty=true;
  const n=ids.length,txt=`${ico('map')} ${flag(Sn,'sm')} <b>${esc(Sn.name)}</b> ${gift?'gave':'sold'} ${n} cit${n>1?'ies':'y'} (${esc(G.cities[ids[0]].name)}${n>1?` +${n-1}`:''}) to ${flag(B,'sm')} <b>${esc(B.name)}</b>${gift?'':` for $${fmt(price)}`}.`;
  if((isHuman(s)||isHuman(b)))forP([s,b],()=>{feed(txt,'good',null,7000)});else news(txt,[s,b],'good',5000);return true}

/* ---- player dialog ---- */
function saleDialog(ids){const me=G.player;ids=saleIds(ids,me);
  if(!ids.length)return feed('Nothing there can be sold. You cannot sell the capital, occupied cities or cities under attack.','warn',null,3000);
  LS={ids,to:null,price:0,q:''};renderLS()}
function lsCands(){const me=G.player;return G.nations.filter(n=>saleCanBuy(n.id,me)).map(n=>{const e=landEval(n.id,LS.ids,me);return{n,e}})
  .sort((a,b)=>{const k=x=>x.e.no.length?-2e12:x.e.net<=0?-1e12+x.e.net:x.e.max*1e3+x.e.net;return k(b)-k(a)})}
function renderLS(){if(!LS)return;const me=G.player,cs=LS.ids.map(id=>G.cities[id]),np=new Set(cs.map(c=>c.prov)).size,up=cs.reduce((t,c)=>t+c.upop,0);
  const what=`${cs.length} cit${cs.length>1?'ies':'y'} in ${np} province${np>1?'s':''} · ${fmt(up)} people`;
  let body;
  if(LS.to==null){const q=LS.q.toLowerCase(),list=lsCands().filter(x=>!q||x.n.name.toLowerCase().includes(q));
    body=`<div class="sec">Offer it to</div><input id="lsq" placeholder="Search nations…" value="${esc(LS.q)}" style="width:100%;margin-bottom:4px">
    <div class="list" style="max-height:330px;overflow:auto">${list.slice(0,40).map(({n,e})=>{const s=e.no.length?`<span class="r">${esc(e.no[0])}</span>`:e.net<=0?'<span class="r">Not interested</span>':e.max>0?`<span class="g">Would pay up to ~$${fmt(e.max)}</span>`:'<span class="y">Would take it as a gift</span>';
      return`<div class="nrow" data-act="lspick" data-id="${n.id}">${flag(n,'sm')}<span>${esc(n.name)}</span><small>${s}</small></div>`}).join('')||'<div class="mut">No one to offer it to.</div>'}</div>`}
  else{const B=nat(LS.to),r=saleAccepts(LS.to,LS.ids,me,LS.price),e=r.e,step=Math.max(10,Math.round(Math.max(e.max,e.net,100)*.1));
    body=`<div class="sec">${flag(B,'sm')} ${esc(B.name)}'s view</div>
    <table class="tt">${e.why.map(([t,v])=>`<tr><td>${esc(t)}</td><td class="${v>=0?'g':'r'}" style="text-align:right">${v>=0?'+':'−'}$${fmt(Math.abs(v))}</td></tr>`).join('')}
    <tr><td><b>Worth to them</b></td><td style="text-align:right"><b class="${e.net>0?'g':'r'}">${e.net<0?'−':''}$${fmt(Math.abs(e.net))}</b></td></tr></table>
    ${e.no.map(t=>`<div class="r">${esc(t)}</div>`).join('')}
    <div class="mut" style="font-size:11px">Treasury $${fmt(B.money)} · relations ${Math.round(op(LS.to,me))}</div>
    <div class="sec">Price</div><div><b>${LS.price>0?`$${fmt(LS.price)}`:'Free (a gift)'}</b></div>
    <div class="btns" style="margin-top:6px">${btn('Gift','' ,'lsprice',0,'data-v="gift"')}${btn('−','','lsprice',0,`data-v="${-step}"`)}${btn('+','','lsprice',0,`data-v="${step}"`)}${e.max>0?btn(`Their best offer ($${fmt(e.max)})`,'','lsprice',0,'data-v="max"'):''}</div>
    <div style="margin-top:8px">${r.ok?`<span class="g">${esc(B.name)} is likely to accept.</span>`:`<span class="r">${esc(B.name)} would refuse: ${esc(r.why)}.</span>`}</div>
    <div class="mut" style="font-size:11px">${LS.price>0?'A sale improves relations a little.':'A gift they value improves relations a lot.'}</div>
    <div class="btns" style="margin-top:8px">${btn(LS.price>0?'Offer to sell':'Offer as a gift','on','lsgo',0)}${btn('Back','','lspick',-1)}</div>`}
  modal(`<div class="ph"><div><h2>Sell or give land</h2><div class="sub">${what}</div></div><button class="x" data-act="closemodal">X</button></div><div class="pb">
    <div class="mut" style="max-height:60px;overflow:auto">${cs.slice().sort((a,b)=>b.upop-a.upop).map(c=>esc(c.name)).join(', ')}</div>${body}</div>`);
  const q=$('#lsq');if(q){q.oninput=()=>{LS.q=q.value;const pos=q.selectionStart;renderLS();const n=$('#lsq');n.focus();n.setSelectionRange(pos,pos)}}}
function lsAct(a,d){if(!LS)return;const me=G.player;
  if(a==='lspick'){const id=+d.id;LS.to=id<0?null:id;if(id>=0){const e=landEval(id,LS.ids,me);LS.price=e.max}}
  else if(a==='lsprice'){const e=landEval(LS.to,LS.ids,me);LS.price=d.v==='gift'?0:d.v==='max'?e.max:Math.max(0,LS.price+(+d.v))}
  else if(a==='lsgo'){const r=saleAccepts(LS.to,LS.ids,me,LS.price);
    if(r.ok){applySale(me,LS.to,LS.ids,LS.price);LS=null;closeModal();G.sel.cities.clear();closeLeft();if(G.bigTab)renderBig();return}
    feed(`${esc(nat(LS.to).name)} turned the offer down: ${esc(r.why)}.`,'warn',null,4000);addOp(LS.to,me,-1)}
  renderLS()}
// buttons for the city / multi-city panels
function saleHTML(ids){const n=saleIds(ids,G.player).length;if(!n)return'';G.saleSel=saleIds(ids,G.player);
  return`<div class="btns">${btn(`Sell or give ${n>1?`these ${n} cities`:'this city'}…`,'','lsdlg',0,'data-tip="Offer this land to another nation, for money or as a gift. They decide if it suits them."')}</div>`}
