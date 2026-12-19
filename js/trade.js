'use strict';
/* ================= TRADE =================
   Deals between nations, Rise of Nations style: buy or sell, one-time (delivered at once) or recurring (every day for a period).
   The AI side judges an offer on what it actually produces, uses and holds, what it can afford, the market price and relations,
   and the trade window shows its reasoning live before you send. */
const TRADE_DAYS=[30,90,180,365];
// committed recurring flows of a resource out of / into a nation
const dealsOut=(i,r)=>G.deals.reduce((s,d)=>s+(d.from===i&&d.r===r?d.amt:0),0);
const dealsIn=(i,r)=>G.deals.reduce((s,d)=>s+(d.to===i&&d.r===r?d.amt:0),0);
// daily balance of a resource before trade: + surplus, − shortfall
function resBalance(n,r){return(n.prod?.[r]||0)-(n.cons?.[r]||0)}
// What a nation would still need per day, after its existing import deals (factories short of input count too)
function resNeed(n,r){let need=Math.max(0,-(resBalance(n,r))-dealsIn(n.id,r));
  if(n.fac){const f=n.fac,short=k=>Math.max(0,f[k][1]-f[k][0]);
    if(r==='iron')need=Math.max(need,short('steel'));if(r==='copper')need=Math.max(need,short('elec'));if(r==='phosphate')need=Math.max(need,short('fert'));
    if(r==='aluminum')need=Math.max(need,short('motor')/2);if(r==='steel')need=Math.max(need,short('motor'))}
  if(r==='oil'&&n.oilShort)need=Math.max(need,n.oilUse-(n.prod.oil||0));
  return need}
const fmtA=v=>v>=100?fmt(v):(+v.toFixed(1)).toString();
/* How nation `dec` (deciding) views the offer. sells = dec would be the seller.
   Returns {ok, why:[reasons against], note:[context]} */
function tradeView(dec,other,r,amt,price,kind,days,sells){const D=nat(dec),O=nat(other),mk=mprice(r),rel=op(dec,other),why=[],note=[],R=RINFO[r].n;
  if(atWar(dec,other))return{ok:false,why:['We are at war.'],note};
  if(D.sanc.has(other)||O.sanc.has(dec))return{ok:false,why:['Sanctions are in force between us.'],note};
  if(rel<-30)why.push('Our relations are too poor to trade.');
  const lean=clamp(rel/400,-.12,.2);   // friends give better terms
  if(sells){const stock=D.res[r]||0,use=D.cons?.[r]||0,bal=resBalance(D,r)-dealsOut(dec,r),reserve=Math.max(8,use*30);
    if(kind==='rec'){const spare=Math.max(0,bal)+Math.max(0,stock-reserve)/days;note.push(`They produce ${fmtA(D.prod?.[r]||0)}/day, use ${fmtA(use)}/day${dealsOut(dec,r)?`, already export ${fmtA(dealsOut(dec,r))}/day`:''}, hold ${fmtA(stock)}.`);
      if(amt>spare+1e-6)why.push(spare<.05?`We have no ${R} to spare for a regular supply.`:`We can only sustain about ${fmtA(spare)} ${R}/day.`)}
    else{const spare=Math.max(0,stock-reserve);note.push(`They hold ${fmtA(stock)} ${R} and keep ${fmtA(reserve)} in reserve.`);
      if(amt>spare+1e-6)why.push(spare<1?`We have no ${R} to spare.`:`We can spare at most ${fmtA(spare)} ${R}.`)}
    const scarce=bal<=0,minP=mk*(.95-lean)*(scarce?1.15:1);
    if(price<minP-1e-6)why.push(`Too cheap — we want at least $${minP.toFixed(2)} each (market $${mk.toFixed(2)}).`)}
  else{const stock=D.res[r]||0,use=D.cons?.[r]||0,need=resNeed(D,r),urgent=need>0&&stock<Math.max(use,need)*10,cost=amt*price;
    note.push(`They use ${fmtA(use)}/day, produce ${fmtA(D.prod?.[r]||0)}/day${dealsIn(dec,r)?`, import ${fmtA(dealsIn(dec,r))}/day`:''}, hold ${fmtA(stock)}${need>0?` — short ${fmtA(need)}/day`:''}.`);
    const bargain=price<=mk*.75&&D.money>cost*(kind==='rec'?days:1)*3;
    if(kind==='rec'){if(need<.05&&!bargain)why.push(`We don't need a regular supply of ${R}.`);else if(!bargain&&amt>need*1.5+.5)why.push(`We only need about ${fmtA(need)} ${R}/day.`);
      if(D.net<cost*1.25&&D.money<cost*days*.6)why.push(`We can't afford $${fmt(cost)}/day (net income $${fmt(D.net)}/day).`)}
    else{const want=Math.max(0,Math.max(use,need)*90-stock);if(want<1&&!bargain)why.push(`We have enough ${R} stockpiled.`);else if(!bargain&&amt>want*1.5+2)why.push(`We only want about ${fmtA(want)} ${R}.`);
      if(cost>D.money*.6)why.push(`We can't afford $${fmt(cost)} right now.`)}
    const maxP=mk*(1.1+lean+(urgent?.3:0));if(price>maxP+1e-6)why.push(`Too expensive — we'd pay at most $${maxP.toFixed(2)} each (market $${mk.toFixed(2)}).`);
    if(urgent)note.push('They need this badly and will pay a premium.')}
  return{ok:!why.length,why,note}}
// Can the player's own side carry it out?
function tradeSelfCheck(seller,buyer,r,amt,price,kind,days){const S=nat(seller),B=nat(buyer);
  if(kind==='once'){if((S.res[r]||0)<amt)return seller===G.player?`You only have ${fmtA(S.res[r]||0)} ${RINFO[r].n}.`:null;if(B.money<amt*price)return buyer===G.player?`You need $${fmt(amt*price)}.`:null}
  return null}
function execOnce(seller,buyer,r,amt,price){const S=nat(seller),B=nat(buyer);S.res[r]-=amt;B.res[r]=(B.res[r]||0)+amt;B.money-=amt*price;S.money+=amt*price;addOp(seller,buyer,3);addOp(buyer,seller,3)}
function addDeal(seller,buyer,r,amt,price,days){G.deals.push({id:G.nextId++,from:seller,to:buyer,r,amt,price,days,tot:days,kind:'rec',miss:0,del:0,start:G.day})}
const dealTxt=(seller,buyer,r,amt,price,kind,days)=>kind==='once'?`${fmtA(amt)} ${RINFO[r].n} for $${fmt(amt*price)} ($${price.toFixed(2)} each), one-time`:`${fmtA(amt)} ${RINFO[r].n}/day at $${price.toFixed(2)} ($${fmt(amt*price)}/day) for ${days} days`;
/* Propose a deal. initiator proposes to the other side; returns null on success or a reason string. */
function proposeDeal(seller,buyer,r,amt,price,kind,days,initiator){const other=initiator===seller?buyer:seller,S=nat(seller),B=nat(buyer);
  const self=tradeSelfCheck(seller,buyer,r,amt,price,kind,days);if(self)return self;
  const done=()=>{if(kind==='once'){const e=tradeSelfCheck(seller,buyer,r,amt,price,kind,days)||((S.res[r]||0)<amt?'no stock':B.money<amt*price?'no money':null);if(e)return feed('The deal fell through — '+e,'warn',null,3000);execOnce(seller,buyer,r,amt,price)}
    else addDeal(seller,buyer,r,amt,price,days);
    if((isHuman(seller)||isHuman(buyer)))forP([seller,buyer],()=>{feed(`Trade agreed: ${seller===G.player?'you sell to':'you buy from'} ${flag(nat(seller===G.player?buyer:seller),'sm')} <b>${esc(nat(seller===G.player?buyer:seller).name)}</b> — ${dealTxt(seller,buyer,r,amt,price,kind,days)}.`,'good',null,4500)});sfx('click')};
  if(isHuman(other)){pushP(other);try{if(!canAskPlayer(initiator,'trade'))return'busy';
    ask(`${flag(nat(initiator),'sm')} <b>${esc(nat(initiator).name)}</b> offers to <b>${initiator===seller?'sell you':'buy from you'}</b> ${dealTxt(seller,buyer,r,amt,price,kind,days)}.`,done,()=>addOp(initiator,G.player,-2));return null}finally{popP()}}
  const v=tradeView(other,initiator,r,amt,price,kind,days,other===seller);
  if(v.ok){done();return null}
  if(isHuman(initiator)){pushP(initiator);try{feed(`${flag(nat(other),'sm')} ${esc(nat(other).name)} declined: ${esc(v.why[0])}`,'warn',null,4500);}finally{popP()}}
  return v.why[0]}
// Daily delivery of recurring deals. Missed deliveries (seller out of stock, buyer out of money) add up; 7 in a row ends the deal.
function dailyDeals(){for(const d of G.deals){const f=nat(d.from),t=nat(d.to);
  if(!f.alive||!t.alive||atWar(d.from,d.to)||f.sanc.has(d.to)||t.sanc.has(d.from)){d.days=0;d.end='cancelled';continue}
  if((f.res[d.r]||0)>=d.amt&&t.money>=d.amt*d.price){f.res[d.r]-=d.amt;t.res[d.r]=(t.res[d.r]||0)+d.amt;t.money-=d.amt*d.price;f.money+=d.amt*d.price;d.del+=d.amt;d.miss=0}
  else{d.miss=(d.miss||0)+1;d.lastMiss=(f.res[d.r]||0)<d.amt?'seller':'buyer';
    if(d.miss>=7){d.days=0;const who=d.lastMiss==='seller'?f:t;addOp(d.lastMiss==='seller'?d.to:d.from,who.id,-15);
      if((isHuman(d.from)||isHuman(d.to)))forP([d.from,d.to],()=>{feed(`Trade deal for ${RINFO[d.r].n} between ${esc(f.name)} and ${esc(t.name)} collapsed — ${esc(who.name)} ${d.lastMiss==='seller'?'could not deliver':'could not pay'} for a week.`,'warn',null,6000)});continue}}
  d.days--;if(d.days<=0&&(isHuman(d.from)||isHuman(d.to)))forP([d.from,d.to],()=>{feed(`Trade deal with ${esc(nat(d.from===G.player?d.to:d.from).name)} for ${RINFO[d.r].n} has ended.`,'',null,3500)});}
  G.deals=G.deals.filter(d=>d.days>0)}
function cancelDeal(id){const i=G.deals.findIndex(d=>d.id===id);if(i<0)return;const d=G.deals[i],o=d.from===G.player?d.to:d.from;G.deals.splice(i,1);addOp(o,G.player,-10);feed(`Trade deal cancelled — ${esc(nat(o).name)} is not pleased.`,'warn',null,3000)}

/* ---- AI trading: cover real shortages, sell real surpluses (to AIs and to the player) ---- */
const TRADE_R=['oil','iron','copper','aluminum','phosphate','steel','electronics','motor','fertilizer','uranium','gold'];
function aiTrade(n){const id=n.id;if(n.atWar&&rnd()<.5)return;
  // 1) buy what we are short of
  for(const r of TRADE_R){const need=resNeed(n,r);if(need<.2||(n.res[r]||0)>need*40)continue;
    const sellers=G.nations.filter(m=>m.alive&&m.id!==id&&!atWar(id,m.id)&&!m.sanc.has(id)&&!n.sanc.has(m.id)&&op(id,m.id)>-20&&resBalance(m,r)-dealsOut(m.id,r)>.3)
      .sort((a,b)=>(resBalance(b,r)-dealsOut(b.id,r))+op(id,b.id)/40-(resBalance(a,r)-dealsOut(a.id,r))-op(id,a.id)/40);
    for(const s of sellers.slice(0,3)){const spare=resBalance(s,r)-dealsOut(s.id,r),amt=+Math.max(.5,Math.min(need,spare)).toFixed(1),price=+(mprice(r)*(1.02+rnd()*.08)).toFixed(2);
      if(isHuman(s.id)){pushP(s.id);try{if(rnd()<.5&&!proposeDeal(G.player,id,r,amt,price,'rec',pick([90,180,365]),id))return;continue}finally{popP()}}
      if(!proposeDeal(s.id,id,r,amt,price,'rec',pick([90,180,365]),id))return}}
  // 2) sell a big stockpile for cash when money is tight (one-time)
  if(n.money<n.income*15&&rnd()<.4)for(const r of TRADE_R){const stock=n.res[r]||0,keep=Math.max(10,(n.cons[r]||0)*60);if(stock-keep<15)continue;
    const buyers=G.nations.filter(m=>m.alive&&m.id!==id&&!atWar(id,m.id)&&!m.sanc.has(id)&&!n.sanc.has(m.id)&&op(id,m.id)>-20&&resNeed(m,r)>.2&&m.money>200);
    const b=pick(buyers);if(!b)continue;const amt=Math.round(Math.min(stock-keep,resNeed(b,r)*90)),price=+(mprice(r)*(.92+rnd()*.06)).toFixed(2);if(amt<5)continue;
    if(isHuman(b.id)){pushP(b.id);try{if(rnd()<.6)proposeDeal(id,G.player,r,amt,price,'once',0,id);return}finally{popP()}}
    if(!proposeDeal(id,b.id,r,amt,price,'once',0,id))return}}

/* ---- Trade window ---- */
let TD=null;
function tradeDialog(id){const o=nat(id),me=nat(G.player);const best=RES.slice().sort((a,b)=>resNeed(me,b)-resNeed(me,a))[0];
  TD={id,dir:'buy',kind:'rec',r:resNeed(me,best)>0?best:'oil',amt:2,price:+mprice('oil').toFixed(2),days:180};TD.price=+mprice(TD.r).toFixed(2);
  modal(`<div class="ph">${flag(o,'big')}<div><h2>Trade with ${esc(o.name)}</h2><div class="sub">Relations ${Math.round(op(id,G.player))} · Treasury $${fmt(o.money)} · Net $${fmt(o.net)}/day</div></div><button class="x" data-act="closemodal">X</button></div><div class="pb" id="tdbody"></div>`);renderTrade()}
function tradeRes(){const o=nat(TD.id),me=nat(G.player);return RES.map(r=>{const ob=resBalance(o,r)-dealsOut(o.id,r),mb=resBalance(me,r)-dealsOut(me.id,r),on=r===TD.r;
  const hint=TD.dir==='buy'?(ob>.05?`<span class="g">+${fmtA(ob)}/d</span>`:(o.res[r]||0)>20?`${fmtA(o.res[r])}`:'<span class="mut">—</span>'):(resNeed(o,r)>.05?`<span class="y">needs ${fmtA(resNeed(o,r))}/d</span>`:'<span class="mut">—</span>');
  return`<button class="tres${on?' on':''}" data-act="tdset" data-t="r" data-v="${r}" data-tip="res:${r}"><b>${RINFO[r].i?ico(RINFO[r].i,resCol(r)):''} ${RINFO[r].n}</b><small>${hint}</small><small class="mut">you ${fmtA(me.res[r]||0)}${Math.abs(mb)>.05?` (${mb>0?'+':''}${fmtA(mb)}/d)`:''}</small></button>`}).join('')}
function renderTrade(){if(!TD||!$('#tdbody'))return;const o=nat(TD.id),me=nat(G.player),mk=mprice(TD.r),R=RINFO[TD.r].n,rec=TD.kind==='rec';
  const seller=TD.dir==='buy'?TD.id:G.player,buyer=TD.dir==='buy'?G.player:TD.id;
  const v=tradeView(TD.id,G.player,TD.r,TD.amt,TD.price,TD.kind,TD.days,TD.dir==='buy'),self=tradeSelfCheck(seller,buyer,TD.r,TD.amt,TD.price,TD.kind,TD.days);
  const tot=TD.amt*TD.price,seg=(k,val,lab)=>`<button class="${TD[k]===val?'on':''}" data-act="tdset" data-t="${k}" data-v="${val}">${lab}</button>`;
  $('#tdbody').innerHTML=`<div class="tseg">${seg('dir','buy','We buy')}${seg('dir','sell','We sell')}</div><div class="tseg">${seg('kind','rec','Recurring')}${seg('kind','once','One-time')}</div>
   <div class="sec">Resource <span class="mut">(${TD.dir==='buy'?'their surplus':'what they need'} · your stock)</span></div><div class="tgrid">${tradeRes()}</div>
   <div class="grid2" style="margin-top:8px"><label>${rec?'Amount per day':'Amount'}<br><input id="tdamt" type="number" min="${rec?.5:1}" step="${rec?.5:1}" value="${TD.amt}"></label>
   <label>Price each ($) <span class="mut">market ${mk.toFixed(2)}</span><br><input id="tdprice" type="number" min="0.01" step="0.05" value="${TD.price}"></label>
   ${rec?`<label>Duration<br><select id="tddays">${TRADE_DAYS.map(d=>`<option${d===TD.days?' selected':''}>${d}</option>`).join('')}</select></label>`:'<span></span>'}
   <div class="kv"><span>${rec?'Per day / total':'Total'}</span><b class="${TD.dir==='buy'?'r':'g'}">${TD.dir==='buy'?'−':'+'}$${fmt(tot)}${rec?` / $${fmt(tot*TD.days)}`:''}</b></div></div>
   <div class="tview ${self?'bad':v.ok?'ok':'bad'}"><b>${self?'You cannot do this':v.ok?`${esc(o.name)} would accept`:`${esc(o.name)} would refuse`}</b>${self?`<div>${esc(self)}</div>`:v.why.map(w=>`<div>• ${esc(w)}</div>`).join('')}${v.note.map(w=>`<div class="mut">${esc(w)}</div>`).join('')}</div>
   <div class="btns" style="margin-top:10px">${btn('Propose deal',self?'off':'','tdsend',TD.id)}${btn('Market price','','tdset','',`data-t="price" data-v="${mk.toFixed(2)}"`)}<button data-act="closemodal">Close</button></div>`;
  const rd=()=>{TD.amt=Math.max(rec?.5:1,+$('#tdamt').value||1);TD.price=Math.max(.01,+$('#tdprice').value||mk);if($('#tddays'))TD.days=+$('#tddays').value;renderTrade()};
  for(const k of ['#tdamt','#tdprice','#tddays'])if($(k))$(k).onchange=rd}
function tdSet(k,v){if(k==='r'){TD.r=v;TD.price=+mprice(v).toFixed(2)}else if(k==='price')TD.price=+v;else{TD[k]=v;if(k==='kind')TD.amt=v==='once'?20:2}renderTrade()}
function tdSend(){const seller=TD.dir==='buy'?TD.id:G.player,buyer=TD.dir==='buy'?G.player:TD.id;const e=proposeDeal(seller,buyer,TD.r,TD.amt,TD.price,TD.kind,TD.days,G.player);if(!e){closeModal();renderBig()}else renderTrade()}
function dealsHTML(){const my=G.deals.filter(d=>d.from===G.player||d.to===G.player);if(!my.length)return'<div class="mut">No active deals. Open a nation and click Trade.</div>';
  return my.map(d=>{const sell=d.from===G.player,o=nat(sell?d.to:d.from);return`<div class="card">${fb(o)}<div class="t"><b>${sell?'Selling to':'Buying from'} ${esc(o.name)}</b><small>${fmtA(d.amt)} ${RINFO[d.r].n}/day at $${d.price.toFixed(2)} · <span class="${sell?'g':'r'}">${sell?'+':'−'}$${fmt(d.amt*d.price)}/day</span> · ${d.days} days left</small>${d.miss?`<small class="r">Missed ${d.miss} deliver${d.miss>1?'ies':'y'} — ${d.lastMiss==='seller'?(sell?'you lack the goods':'they lack the goods'):(sell?'they cannot pay':'you cannot pay')} (7 ends the deal)</small>`:`<small class="mut">Delivered ${fmtA(d.del||0)} so far</small>`}</div>${btn('Cancel','','canceldeal',d.id,'data-tip="Cancel the deal (−10 relations)"')}</div>`}).join('')}
