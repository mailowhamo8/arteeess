'use strict';
/* ================= STATUS INDICATORS =================
   Rise of Nations-style warning squares at the bottom centre of the screen.
   Each one appears only while its problem exists; hover for the details, click to open the relevant panel. */
const money=v=>(v<0?'−$':'$')+fmt(Math.abs(v));
const FAC_IN={steel:['Steel Mills','Iron'],elec:['Electronics Plants','Copper'],motor:['Motor Works','Steel + Aluminum'],fert:['Fertilizer Plants','Phosphate']};
const ALERTS=[
 {id:'debt',ic:'money',n:'In Debt',sev:'r',tab:'econ',on:n=>n.money<0,
  tip:n=>`You owe <b class="r">${money(-n.money)}</b>.<br>While in debt: <b class="r">−20 stability</b> and you cannot pay for new buildings or units.<br>Net income ${sgnMoney(n.net)}/day. ${n.net>0?`Debt paid off in about <b>${Math.ceil(-n.money/n.net)}</b> days`:'<span class="r">The debt keeps growing</span>'}.`},
 {id:'deficit',ic:'down',n:'Deficit',sev:'y',tab:'econ',on:n=>n.net<0,
  tip:n=>`Spending more than you earn: <b class="r">${sgnMoney(n.net)}/day</b>.${rows([['Income',money(n.income)],n.tribIn?['Tribute in',money(n.tribIn)]:null,['Army upkeep','−'+money(n.upkeep)],n.tribOut?['Tribute out (already taken)','−'+money(n.tribOut)]:null])}${n.money>0?`Treasury runs out in about <b>${Math.floor(n.money/-n.net)}</b> days.`:''}<br><span class="mut">Send units home or merge them, raise taxes, or build Civilian Factories.</span>`},
 {id:'stab',ic:'scales',n:'Low Stability',sev:n=>n.stability<25?'r':'y',tab:'pol',on:n=>n.stability<40,
  tip:n=>`Stability <b>${Math.round(n.stability)}</b> → heading to <b>${Math.round(n.stabTarget)}</b>. Low stability cuts income and creates rebels.${rows(n.stabF.filter(x=>x[1]<0).sort((a,b)=>a[1]-b[1]).map(x=>[x[0],`<span class="r">${x[1].toFixed(1)}</span>`]))}`},
 {id:'rebels',ic:'flame',n:'Unrest',sev:'r',tab:'pol',on:n=>n.rp>4,
  tip:n=>`Rebel pressure <b class="r">${n.rp.toFixed(1)} / 10</b>. At 10 a revolt starts and cities break away.<br>Raise stability above 50 to calm it down.`},
 {id:'fac',ic:'factory',n:'Factory Supply',sev:'y',tab:'econ',on:n=>Object.values(n.fac||{}).some(([r,c])=>c&&r<c-.01),
  tip:n=>`Some factories are stopped because they lack materials:${rows(Object.entries(n.fac).filter(([,v])=>v[1]&&v[0]<v[1]-.01).map(([k,[r,c]])=>[`${FAC_IN[k][0]} ${r.toFixed(1)}/${c} running`,`<span class="r">needs ${(c-r).toFixed(1)} more ${FAC_IN[k][1]}/day</span>`]))}<span class="mut">Buy the materials on the market, sign trade deals, or build Mine Upgrades.</span>`},
 {id:'oil',ic:'barrel',n:'Oil Shortage',sev:'r',tab:'econ',on:n=>n.oilShort,
  tip:n=>`Your army burns <b>${n.oilUse.toFixed(1)}</b> oil/day but you produce <b>${(n.prod.oil||0).toFixed(1)}</b> and your stock is empty.<br><b class="r">Oil-using units move at 60% speed.</b><br><span class="mut">Buy oil, trade for it, or capture oil fields.</span>`},
 {id:'mp',ic:'people',n:'Low Manpower',sev:'y',tab:'mil',on:n=>n.mpCap>0&&n.manpower<Math.max(UNITS.inf.mp,n.mpCap*.1),
  tip:n=>`Only <b>${fmt(n.manpower)}</b> men available of a <b>${fmt(n.mpCap)}</b> pool (${fmt(n.deployed)} already serving).<br>Infantry needs ${fmt(UNITS.inf.mp)}. Manpower slowly refills; conscription laws make the pool bigger.`},
 {id:'warex',ic:'drop',n:'War Exhaustion',sev:n=>n.warEx>50?'r':'y',tab:'wars',on:n=>n.warEx>=25,
  tip:n=>`War exhaustion <b class="r">${Math.round(n.warEx)}</b>, costing <b class="r">${(n.warEx*.45).toFixed(1)}</b> stability. It rises while your homeland is occupied and falls in peacetime.`},
 {id:'occ',ic:'flag',n:'Homeland Occupied',sev:'r',tab:'wars',on:n=>G.cities.some(c=>c.core===n.id&&c.owner!==n.id),
  tip:n=>{const cs=G.cities.filter(c=>c.core===n.id&&c.owner!==n.id),by={};for(const c of cs)by[c.owner]=(by[c.owner]||0)+1;
   return`<b class="r">${cs.length}</b> of your core cities are held by others:${rows(Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([o,k])=>[`${flag(nat(+o),'sm')} ${esc(nat(+o).name)}`,k+' cities']))}`}},
 {id:'siege',ic:'swords',n:'Cities Under Attack',sev:'r',tab:null,on:n=>G.cities.some(c=>c.owner===n.id&&c.cp),
  tip:n=>{const cs=G.cities.filter(c=>c.owner===n.id&&c.cp).sort((a,b)=>b.cp.p-a.cp.p);return`Enemy troops are occupying:${rows(cs.slice(0,8).map(c=>[esc(c.name),`<span class="r">${Math.round(c.cp.p*100)}%</span>`]))}${cs.length>8?`<span class="mut">…and ${cs.length-8} more</span>`:''}<span class="mut">Click to jump to the closest one to falling.</span>`},
  click:n=>{const c=G.cities.filter(c=>c.owner===n.id&&c.cp).sort((a,b)=>b.cp.p-a.cp.p)[0];if(c){centerOn(c.x,c.y,Math.max(cam.z,3));openCity(c)}}},
 {id:'blk',ic:'anchor',n:'Blockaded',sev:'y',tab:null,on:n=>G.cities.some(c=>c.owner===n.id&&G.day-(c.blk??-9)<=1),
  tip:n=>{const cs=G.cities.filter(c=>c.owner===n.id&&G.day-(c.blk??-9)<=1);return`Enemy warships are blocking <b>${cs.length}</b> port${cs.length>1?'s':''} (−40% income there):<br>${cs.slice(0,8).map(c=>esc(c.name)).join(', ')}<br><span class="mut">Click to jump there. Sink the ships to end it.</span>`},
  click:n=>{const c=G.cities.find(c=>c.owner===n.id&&G.day-(c.blk??-9)<=1);if(c){centerOn(c.x,c.y,Math.max(cam.z,2.5));openCity(c)}}},
 {id:'sanc',ic:'ban',n:'Sanctioned',sev:'y',tab:'diplo',on:n=>n.sancPen>0,
  tip:n=>`Sanctions cost you <b class="r">${Math.round(n.sancPen*100)}%</b> income, worse market prices and <b class="r">${(n.sancPen*30).toFixed(1)}</b> stability. Placed by:<br>${G.nations.filter(s=>s.alive&&s.sanc.has(n.id)).slice(0,12).map(s=>flag(s,'sm')+' '+esc(s.name)).join('<br>')}`},
 {id:'puppet',ic:'chain',n:'Puppet State',sev:'y',tab:'diplo',on:n=>n.overlord>=0,
  tip:n=>`You are a puppet of ${flag(nat(n.overlord),'sm')} <b>${esc(nat(n.overlord).name)}</b>: 20% of income (${money(n.tribOut)}/day) goes to them, −6 stability.`},
 {id:'idle',ic:'zzz',n:'Idle Cities',sev:'g',tab:null,on:n=>n.money>200&&G.cities.some(c=>c.owner===n.id&&c.b.base&&!c.queue.length),
  tip:n=>{const cs=G.cities.filter(c=>c.owner===n.id&&c.b.base&&!c.queue.length);return`<b>${cs.length}</b> cities with a Military Base are producing nothing, and you have ${money(n.money)} in the bank.<br>${cs.slice(0,8).map(c=>esc(c.name)).join(', ')}<br><span class="mut">Click to select them all.</span>`},
  click:n=>{const cs=G.cities.filter(c=>c.owner===n.id&&c.b.base&&!c.queue.length);G.sel.cities=new Set(cs.map(c=>c.id));G.sel.nation=null;if(cs.length>1){G.leftMode='multi';G.sel.city=null}else{G.leftMode='city';G.sel.city=cs[0].id}G.prodTab='u';renderLeft();G.mapDirty=true}}];
function sgnMoney(v){return`<span class="${v<0?'r':'g'}">${v<0?'−':'+'}$${fmt(Math.abs(v))}</span>`}
function rows(list){list=list.filter(Boolean);return list.length?`<table class="altab">${list.map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`:'<br>'}
function alertTip(id){const a=ALERTS.find(x=>x.id===id),n=nat(G.player);if(!a||!n)return'';return`<b>${ico(a.ic)} ${a.n}</b><div style="margin-top:4px">${a.tip(n)}</div>`}
let alertSig='';
function renderAlerts(){const el=$('#alerts');if(!el)return;const n=G.player>=0?nat(G.player):null;
  const act=n&&n.alive&&n.fac?ALERTS.filter(a=>{try{return a.on(n)}catch(e){return false}}):[];
  const sig=act.map(a=>a.id+(typeof a.sev==='function'?a.sev(n):a.sev)).join();
  // keep the bar above the selected-army bar
  const army=$('#army');el.style.bottom=(army&&!army.classList.contains('hidden')?army.offsetHeight+6:8)+'px';
  if(sig===alertSig)return;alertSig=sig;el.classList.toggle('hidden',!act.length);
  el.innerHTML=act.map(a=>{const s=typeof a.sev==='function'?a.sev(n):a.sev;return`<div class="al ${s}" data-act="alert" data-t="${a.id}" data-tip="al:${a.id}"><span>${ico(a.ic)}</span><i>${a.n}</i></div>`}).join('')}
function alertClick(id){const a=ALERTS.find(x=>x.id===id),n=nat(G.player);if(!a||!n)return;if(a.click)a.click(n);else if(a.tab){if(G.bigTab!==a.tab)toggleBig(a.tab)}}
