'use strict';
/* ================= UI =================
   Notifications, top bar (with hover breakdowns), side panels, tabs, unit bar, dialogs.
   Green = good, red = bad. Flags act as buttons: click opens the nation, hover shows its name. */
const FEED_LABEL={war:'Alert',warn:'Notice',good:''};
function logOnly(html){G.log.push(dateStr()+': '+html.replace(/<[^>]+>/g,''));if(G.log.length>300)G.log.shift()}
function feed(html,cls='',btns=null,ttl=6000){const box=$('#feed'),d=document.createElement('div');d.className='f '+cls;
  const lbl=FEED_LABEL[cls]||'';d.innerHTML=`<div class="fh">${dateStr()}${lbl?' · '+lbl:''}</div>`+html;
  if(btns){const b=document.createElement('div');b.className='btns';for(const [l,c,fn] of btns){const x=document.createElement('button');x.className=c;x.textContent=l;x.onclick=ev=>{ev.stopPropagation();d.remove();fn&&fn()};b.appendChild(x)}d.appendChild(b)}
  box.prepend(d);let guard=0;while(box.children.length>5&&guard++<20){const last=[...box.children].reverse().find(x=>!x.querySelector('button'));if(!last)break;last.remove()}
  if(ttl)setTimeout(()=>d.remove(),ttl);logOnly(html);return d}
function ask(html,yes,no,cls=''){G.pendingAsks++;let done=false;
  const fin=()=>{if(done)return false;done=true;G.pendingAsks=Math.max(0,G.pendingAsks-1);return true};
  const el=feed(html,cls,[['Accept','',()=>{if(fin())yes&&yes()}],['Decline','',()=>{if(fin())no&&no()}]],0);
  setTimeout(()=>{if(fin()){el.remove();no&&no()}},60000)}
function modal(html){$('#mbox').innerHTML=html;$('#modal').classList.remove('hidden');G.modalOpen=true}
function closeModal(){$('#modal').classList.add('hidden');G.modalOpen=false}

/* ---- small HTML helpers ---- */
const btn=(l,c,a,id,extra='')=>`<button class="${c}" data-act="${a}" data-id="${id}" ${extra}>${l}</button>`;
const kv=(l,v,tip)=>`<div class="kv"${tip?` data-tip="${tip}"`:''}><span>${l}</span><b>${v}</b></div>`;
const bar=(p,col)=>`<div class="bar"><i style="width:${clamp(p,0,100)}%${col?';background:'+col:''}"></i></div>`;
const sgn=(v,pre='$',f=fmt)=>`<span class="${v>=0?'g':'r'}">${v>=0?'+':'−'}${pre}${f(Math.abs(v))}</span>`;
const uicon=(t,col='#555')=>`<svg class="uic" viewBox="0 0 24 16"><rect width="24" height="16" fill="${col}"/><path d="${UICON[t]}" fill="#fff" stroke="rgba(0,0,0,.6)" stroke-width="1.2" paint-order="stroke"/></svg>`;
const cityIcon=c=>{const t=cityTier(c),cap=nat(c.owner).capital===c.id;const nc=neonCol(nat(c.owner));return`<span class="cic ${cap?'cap':t>=3?'sq':'ci'} t${t}" style="background:${nc[0]};box-shadow:0 0 4px ${nc[0]}"></span>`};
function tradeFlows(n){let i=0,o=0;for(const d of G.deals){if(d.from===n.id)i+=d.amt*d.price;if(d.to===n.id)o+=d.amt*d.price}return[i,o]}

/* ---- Hover tooltips (anything with data-tip="key") ---- */
const tr=(l,v,c='')=>`<tr><td>${l}</td><td class="${c}">${v}</td></tr>`,sh=l=>`<tr><td colspan="2" class="sh">${l}</td></tr>`;
const TIPS={
 money(){const n=nat(G.player),[ti,to]=tradeFlows(n),inc=n.income+n.tribOut+n.tribIn+ti,exp=n.upkeep+n.tribOut+to,net=inc-exp;
  return`<div class="th"><b>Treasury</b> $${fmt(n.money)}</div><table class="tt">${sh('Income per day')}
   ${tr('Taxes &amp; industry','+$'+fmt(n.income+n.tribOut),'g')}${n.tribIn?tr('Tribute from puppets','+$'+fmt(n.tribIn),'g'):''}${ti?tr('Trade sales','+$'+fmt(ti),'g'):''}
   ${sh('Expenses per day')}${tr('Military upkeep','−$'+fmt(n.upkeep),'r')}${n.tribOut?tr('Tribute to overlord','−$'+fmt(n.tribOut),'r'):''}${to?tr('Trade purchases','−$'+fmt(to),'r'):''}
   ${sh('Balance')}${tr('Net per day',sgn(net))}${tr('After 1 day','$'+fmt(n.money+net),n.money+net<0?'r':'')}${tr('After 30 days','$'+fmt(n.money+net*30),n.money+net*30<0?'r':'')}
   ${sh('Spending (construction, training, market)')}${tr('This month','−$'+fmt(n.spent||0),'r')}${tr('Last month','−$'+fmt(n.spentLast||0),'r')}</table>
   ${n.sancPen>0?`<div class="r">Sanctions cut income by ${Math.round(n.sancPen*100)}%</div>`:''}${n.money<0?'<div class="r">Bankrupt: −20 stability target</div>':''}`},
 mp(){const n=nat(G.player),avail=Math.max(0,n.mpCap-n.deployed),reg=n.manpower<avail?(avail-n.manpower)*.01+avail*.0005:0,train=n.cl.reduce((s,c)=>s+c.queue.filter(q=>q.k==='u').reduce((a,q)=>a+UNITS[q.t].mp,0),0);
  return`<div class="th"><b>Manpower</b> ${fmt(n.manpower)} available</div><table class="tt">${tr('Total pool',fmt(n.mpCap))}${tr('Serving in units','−'+fmt(n.deployed-train),'r')}${train?tr('In training','−'+fmt(train),'r'):''}
   ${tr('Recovery per day',sgn(reg,'',fmt))}${tr('Law',CONS[n.laws.cons].n)}${tr('Population',fmt(n.pop))}</table><div class="mut">Pool = population × conscription law × government.</div>`},
 army(){const n=nat(G.player);return`<div class="th"><b>Army</b> ${fmt(n.deployed)} troops</div><table class="tt">${UT.map(t=>tr(uicon(t,n.col)+' '+UNITS[t].n,fmt(n.ucount[t]||0)+' '+UNITS[t].lbl)).join('')}
   ${tr('Upkeep per day','−$'+fmt(n.upkeep),'r')}${tr('Oil per day',(n.oilShort?'<b class="r">SHORT</b> ':'')+n.oilUse.toFixed(1),n.oilShort?'r':'')}${tr('Nuclear missiles',n.nukes)}</table>`},
 stab(){const n=nat(G.player);return`<div class="th"><b>Stability</b> ${Math.round(n.stability)}% → target ${Math.round(n.stabTarget||0)}%</div><table class="tt">${(n.stabF||[]).map(([l,v])=>tr(l,l==='Base'?Math.round(v):sgn(v,'',x=>x.toFixed(1)))).join('')}</table>
   <div class="mut">Below 30% rebels gain strength. Stability raises income.</div>`},
 we(){const n=nat(G.player);return`<div class="th"><b>War exhaustion</b> ${n.warEx.toFixed(1)}</div><div>Rises with casualties and occupied homeland, falls in peacetime.</div><table class="tt">${tr('Stability effect',sgn(-n.warEx*.45,'',x=>x.toFixed(1)))}${tr('Trend',n.atWar?'<span class="r">rising (at war)</span>':'<span class="g">falling</span>')}</table>`},
 gov(){const n=nat(G.player),I=IDEO[n.ideo];return`<div class="th"><b>${I.n}</b></div><table class="tt">${tr('Income',sgn((I.inc-1)*100,'',x=>x.toFixed(0)+'%'))}${tr('Manpower',sgn((I.mp-1)*100,'',x=>x.toFixed(0)+'%'))}${tr('Stability',sgn(I.stab,'',x=>x))}${tr('War exhaustion gain',`<span class="${I.we>1?'r':'g'}">×${I.we}</span>`)}</table>`}};
function resTip(r){const n=nat(G.player),p=n.prod[r]||0,c=n.cons[r]||0;return`<div class="th"><b>${RINFO[r].n}</b> ${fmt(n.res[r])} in stock</div><table class="tt">${tr('Produced per day','+'+p.toFixed(2),'g')}${tr('Used per day','−'+c.toFixed(2),c?'r':'')}${tr('Net per day',sgn(p-c,'',x=>x.toFixed(2)))}${tr('Market price','$'+mprice(r).toFixed(1))}</table>`}
function nationTip(n){const p=G.player;let h=`<div class="th">${flag(n,'sm')} <b>${esc(n.name)}</b></div><div class="mut">${IDEO[n.ideo].n} · ${n.alive?`${n.provN||0} provinces · strength #${(n.rank??0)+1}`:'gone'}</div>`;
  if(p>=0&&n.id!==p&&n.alive){const o=op(n.id,p);h+=`<div>Opinion of us: <b class="${o>=0?'g':'r'}">${Math.round(o)}</b>${atWar(p,n.id)?' · <b class="r">AT WAR</b>':friendly(p,n.id)?' · <b class="g">Friendly</b>':''}</div>`}return h}
function unitTip(u){const U=UNITS[u.t],o=nat(u.owner),st=u.eng!=null?'<b class="r">In combat</b>':u.strike?(u.rest&&G.day<u.rest?'Resting (auto-attack)':'Auto-attacking'):u.path.length?(u.auto?'Auto-capturing':'Moving'):'Idle';const p=cellAt(u.x,u.y);
  return`<div class="th">${uicon(u.t,o.col)} <b>${fmtN(u.n)} ${U.n}</b> <span class="mut">· ${esc(o.name)}</span></div><div>${st}${u.sea?' · at sea':''}${p>=0?' · '+esc(G.provs[p].name):''}</div>
   <div class="mut">Experience ${Math.round(u.xp*100)}% · ${uB(u).toFixed(2)}× a full unit${u.auto?' · auto-capture':''}${u.am?' · auto-merge':''}</div>${u.cargo&&u.cargo.length?'<div class="g">Carrying '+u.cargo.map(c=>fmtN(c.n)+' '+UNITS[c.t].n).join(', ')+'</div>':''}${canCarry(u)&&u.owner===G.player?'<div class="mut">Troop space '+(+cargoSlots(u).toFixed(2))+'/'+(+shipCap(u).toFixed(2))+' slots</div>':''}`}
function unitTypeTip(t){const U=UNITS[t],vs=c=>{const v=+vsOf(U,c).toFixed(2);return v?`<span class="${v>=1.5?'g':v<.5?'r':''}">${v}×</span>`:'<span class="r">-</span>'},vs0=0;
  return`<div class="th">${uicon(t)} <b>${U.n}</b>: ${fmtN(U.B)} ${U.lbl} per unit</div><table class="tt">${tr('vs Infantry/soft',vs('soft'))}${tr('vs Tanks',vs('hard'))}${tr('vs Aircraft',vs('air'))}${tr('vs Warships',vs('sea'))}${tr('vs Submarines',vs('sub'))}${tr('vs Troop transports',vs('trans'))}${tr('Toughness',U.hp+'×')}${tr('Range',U.rng+'°')}${tr('Speed',U.spd+'°/day')}${tr('Can occupy cities',U.cap?'<span class="g">Yes</span>':'<span class="r">No</span>')}</table>${U.naval?'<div class="mut">Sea only. Trained at a Naval Dockyard.'+(U.carry?' Carries '+U.carry+' slot(s) of troops per unit (1 slot = 10K infantry or 100 tanks).':'')+(t==='sub'?' Hidden from enemies unless they come close.':'')+'</div>':''}`}
function tipHTML(k){if(TIPS[k])return TIPS[k]();const [a,b]=k.split(':');if(a==='res')return resTip(b);if(a==='n')return nationTip(nat(+b));if(a==='ut')return unitTypeTip(b);if(a==='war')return warTip(+b);if(a==='al')return alertTip(b);if(a==='c'){const c=G.cities[+b];return`${cityIcon(c)} <b>${esc(c.name)}</b> <span class="mut">${TIER_NAME[cityTier(c)]} · ${fmt(c.upop)}</span>`}return esc(k)}

function renderSpeed(){$('#spd').innerHTML=[['II',0],['1',1],['2',2],['3',3],['4',4],['5',5]].map(([l,v])=>`<button data-act="speed" data-v="${v}" class="${(G.paused?0:G.speed)===v?'on':''}">${l}</button>`).join('')}
function updateTop(){const n=nat(G.player);if(!n)return;$('#tFlag').innerHTML=flag(n);$('#tName').textContent=n.name;
  const [ti,to]=tradeFlows(n),net=n.net+ti-to;$('#sMoney').innerHTML=`<span class="${n.money<0?'r':''}">$${fmt(n.money)}</span>`;$('#sNet').innerHTML=sgn(net);
  $('#sMp').textContent=fmt(n.manpower);$('#sDiv').textContent=fmt(n.deployed);
  $('#sStab').innerHTML=`<span class="${n.stability<35?'r':n.stability>60?'g':''}">${Math.round(n.stability)}%</span>`;$('#sWe').innerHTML=`<span class="${n.warEx>20?'r':''}">${n.warEx.toFixed(1)}</span>`;$('#sIdeo').textContent=IDEO[n.ideo].n;$('#date').textContent=dateStr();
  $('#resbar').innerHTML=(n.oilShort?'<div class="rc r">OIL SHORTAGE</div>':'')+RES.map(r=>{const d=(n.prod[r]||0)-(n.cons[r]||0);return`<div class="rc" data-tip="res:${r}">${RINFO[r].n} ${fmt(n.res[r])}${Math.abs(d)>.005?` <small class="${d>0?'g':'r'}">${d>0?'+':''}${d.toFixed(1)}</small>`:''}</div>`}).join('');
  if(tipKey&&tipEv&&$('#tip').style.display==='block')showTip(tipHTML(tipKey),tipEv)}

/* ---- Left panel: city / multi-selection / nation ---- */
function openCity(c){G.sel.city=c.id;G.sel.cities=new Set([c.id]);G.sel.nation=null;G.leftMode='city';renderLeft();G.mapDirty=true}
function toggleCitySel(c){const s=G.sel.cities;if(G.leftMode!=='city'&&G.leftMode!=='multi')s.clear();if(s.has(c.id))s.delete(c.id);else s.add(c.id);G.sel.nation=null;
  if(s.size>=2){G.leftMode='multi';G.sel.city=null}else if(s.size===1){G.leftMode='city';G.sel.city=[...s][0]}else{closeLeft();return}renderLeft();G.mapDirty=true}
function openNation(n){if(!n)return;G.sel.nation=n.id;G.sel.city=null;G.sel.cities.clear();G.leftMode='nation';renderLeft();G.mapDirty=true}
function closeLeft(){G.leftMode=null;G.sel.city=null;G.sel.nation=null;G.sel.cities.clear();$('#left').classList.add('hidden');G.mapDirty=true}
function renderLeft(){const el=$('#left');if(!G.leftMode||!G.started){el.classList.add('hidden');return}el.classList.remove('hidden');
  const sc=el.querySelector('.pb')?.scrollTop||0;el.innerHTML=G.leftMode==='city'?cityHTML(G.cities[G.sel.city]):G.leftMode==='multi'?multiHTML():nationHTML(nat(G.sel.nation));const pb=el.querySelector('.pb');if(pb)pb.scrollTop=sc}
const cityIncome=c=>c.econ*K_INC*(1+.15*c.b.civ)*(c.core===c.owner?1:.5)*(1-(c.dmg||0)*.008);
function unitsNear(x,y,r){return G.units.filter(u=>!u.dead&&(u.x-x)**2+(u.y-y)**2<r*r)}
function cityHTML(c){const o=nat(c.owner),Pn=nat(G.player),mine=c.owner===G.player,isC=o.capital===c.id,p=G.provs[c.prov],po=nat(p.owner);
  let h=`<div class="ph">${fb(o,false,'big')}<div><h2>${cityIcon(c)} ${esc(c.name)}${isC?' ★':''}</h2><div class="sub">${TIER_NAME[cityTier(c)]} · ${esc(p.name)} · <span class="link" data-act="nation" data-id="${o.id}">${esc(o.name)}</span></div></div><button class="x" data-act="closeleft">X</button></div><div class="pb">
  <div class="grid2">${kv('City population',fmt(c.upop))}${kv('Income / day',`<span class="${c.core===c.owner?'':'r'}">$${cityIncome(c).toFixed(2)}</span>`)}
  ${kv('Resource',c.res?`${RINFO[c.res.t].n} ${(c.res.amt*.5*(1+c.b.mine)).toFixed(1)}/d`:'None')}<div class="kv"><span>Core of</span><b><span class="fb nm" data-act="selcore" data-id="${c.id}" data-tip="Select every city of ${esc(o.name)} that is a core of ${esc(nat(c.core).name)}">${flag(nat(c.core),'sm')}<i>${esc(nat(c.core).name)}</i></span></b></div></div>`;
  if(c.cp){const r=capRate(c,c.cp.eq||0);h+=`<div class="card warnc"><div class="t"><b class="r">BEING OCCUPIED BY ${esc(nat(c.cp.by).name.toUpperCase())}</b><small>${Math.round(c.cp.p*100)}% · ${fmt(c.cp.eq||0)} troops · ~${r>0?Math.ceil((1-c.cp.p)/r):'∞'} days left</small>${bar(c.cp.p*100,nat(c.cp.by).col)}</div></div>`}
  if(c.dmg){const d=Math.round(c.dmg),hot=G.day-(c.dmgT??-9)<=3;h+=`<div class="card ${d>40?'warnc':''}"><div class="t"><b class="${d>40?'r':''}">DESTRUCTION ${d}%</b><small>−${Math.round(d*.8)}% income${d>20?' · no growth':''} · ${hot?'<span class="r">under bombardment</span>':`rebuilding ~${Math.ceil(d/(.25+.05*c.b.civ))} days`}</small>${bar(d,`hsl(${Math.round(110-1.1*d)},85%,48%)`)}</div></div>`}
  if(G.day-(c.blk??-9)<=1)h+=`<div class="card warnc"><div class="t"><b class="r">BLOCKADED</b><small>Enemy warships offshore: −40% income</small></div></div>`;
  if(c.occ)h+=`<div class="card"><div class="t"><b class="r">Occupied</b><small>Taken from ${esc(nat(c.occ.from).name)}. The peace treaty decides who keeps it</small></div>${fb(nat(c.occ.from))}</div>`;
  if(mine)h+=prodMenu([c]);if(mine)h+=saleHTML([c.id]);
  // Province
  h+=`<div class="sec">Province: ${esc(p.name)}</div><div class="card"><div class="t"><small>Owner</small>${fb(po,true)}</div><div class="t"><small>Core</small>${fb(nat(p.core),true)}</div></div>`+provReleaseHTML(p,c);
  if(p.occ)h+=`<div class="mut">Occupied from ${esc(nat(p.occ.from).name)}. Keep it in the peace deal (annex) or it goes back.</div>`;
  else if(p.core!==p.owner)h+=`<div class="card"><div class="t"><b>Absorbing</b><small>${INTEG_DAYS-p.integ} days until this province becomes a core</small>${bar(p.integ/INTEG_DAYS*100)}</div></div>`;
  if(p.cities.length>1){const held=p.cities.filter(id=>G.cities[id].owner!==p.owner).length;
    h+=`<div class="mut" style="margin:2px 0 4px">${p.cities.length} cities${held?` · <span class="r">${held} held by others</span>`:''}. Take every city to take the province</div>`+
      p.cities.map(id=>G.cities[id]).sort((a,b)=>b.upop-a.upop).map(x=>`<div class="crow${x.id===c.id?' on':''}" data-act="city" data-id="${x.id}">${cityIcon(x)}<span class="cn">${esc(x.name)}</span><small>${fmt(x.upop)}</small>${x.owner!==p.owner?fb(nat(x.owner)):''}${x.cp?'<b class="r">⚑</b>':''}</div>`).join('')}
  if(mine){
    h+=`<div class="sec">Actions</div><div class="btns">${!isC&&c.core===c.owner?btn(`Move capital here ($${fmt(Pn.income*10)}, −15 stab)`,'','movecap',c.id):''}${btn('Select my units here','','selcity',c.id)}</div>`}
  else if(G.player>=0&&atWar(G.player,c.owner)&&Pn.nukes>0)h+=`<div class="btns" style="margin-top:10px">${btn(`Launch nuke (${Pn.nukes})`,'','nuke',c.id)}</div>`;
  const here=unitsNear(c.x,c.y,.7*S);if(here.length)h+=`<div class="sec">Units nearby</div>`+here.map(u=>`<div class="card">${uicon(u.t,nat(u.owner).col)}${fb(nat(u.owner))}<div class="t"><b>${unitLabel(u)}</b><small>${u.eng!=null?'<span class="r">in combat</span>':u.path.length?'moving':'idle'}</small></div>${u.owner===G.player?btn('Select','','selunit',u.id):''}</div>`).join('');
  return h+`<div class="mut" style="margin-top:10px">Shift+click more territories to give orders to several at once.</div></div>`}

/* Rise of Nations-style production: a Units button and a Buildings button open a grid of tiles; the queue sits underneath.
   Works for one city or for every selected city at once (tiles then order in each city that can). */
const BICO={civ:'factory',mine:'pick',steel:'nut',elec:'bulb',motor:'gear',fert:'wheat',fort:'shield',base:'medal',port:'anchor',silo:'rad'};
function prodMenu(cs){const Pn=nat(G.player),one=cs.length===1,c0=cs[0],tab=G.prodTab;
  const resTxt=r=>Object.entries(r).map(([k,v])=>`${v} ${RINFO[k].n}`).join(' · ');
  let h=`<div class="ptabs">${btn(ico('swords')+' Units',tab==='u'?'on':'','ptab',0,'data-t="u"')}${btn(ico('build')+' Buildings',tab==='b'?'on':'','ptab',0,'data-t="b"')}</div>`;
  if(tab==='u'){const types=UT.filter(t=>!UNITS[t].naval||cs.some(c=>c.coast));
    h+=`<div class="pgrid">`+types.map(t=>{const U=UNITS[t],ok=cs.filter(c=>!canRecruit(Pn,c,t)),err=one?canRecruit(Pn,c0,t):ok.length?'':'No selected city can train this now';
      const tip=err||`${U.n}: ${fmtN(U.B)} ${U.lbl} · $${uCost(Pn,t)}${Object.keys(U.res).length?' · '+resTxt(U.res):''} · ${fmt(U.mp)} manpower · ${uDays(Pn,t)} days · upkeep $${U.up}/d`;
      return`<button class="ptile${err?' off':''}" data-act="${one?'recruit':'mrecruit'}" data-id="${c0.id}" data-t="${t}" data-tip="${esc(tip)}">${uicon(t,Pn.col)}<b>${U.n}</b><small>$${uCost(Pn,t)} · ${uDays(Pn,t)}d</small>${one?'':`<i>×${ok.length}</i>`}</button>`}).join('');
    if(cs.some(c=>c.b.silo)){const ok=cs.filter(c=>c.b.silo&&!canRecruit(Pn,c,'nuke')),err=one?canRecruit(Pn,c0,'nuke'):ok.length?'':'No silo can build one now';
      h+=`<button class="ptile${err?' off':''}" data-act="${one?'recruit':'mrecruit'}" data-id="${c0.id}" data-t="nuke" data-tip="${esc(err||'Nuclear Missile · $400 · 10 Uranium · 5 Electronics · 60 days')}"><span class="bico">${ico('rad')}</span><b>Nuke</b><small>$400 · 60d</small>${one?'':`<i>×${ok.length}</i>`}</button>`}
    h+=`</div>`}
  else if(tab==='b'){h+=`<div class="pgrid">`+Object.entries(BLD).map(([k,B])=>{if(B.req&&!cs.some(c=>B.req(c)||c.b[k]))return'';
      const ok=cs.filter(c=>!canBuild(Pn,c,k)),err=one?canBuild(Pn,c0,k):ok.length?'':'No selected city can build this now';
      const cost=one?bCost(Pn,c0,k):ok.reduce((s,c)=>s+bCost(Pn,c,k),0);
      const tip=err||`${B.n}: ${B.d} · $${cost}${one?'':' total'}${Object.keys(B.res).length?' · '+resTxt(B.res):''} · ${B.days} days`;
      return`<button class="ptile${err?' off':''}" data-act="${one?'build':'mbuild'}" data-id="${c0.id}" data-t="${k}" data-tip="${esc(tip)}"><span class="bico">${ico(BICO[k]||'build')}</span><b>${B.n}</b><small>$${fmt(cost)} · ${B.days}d</small><i>${one?c0.b[k]+'/'+B.max:'×'+ok.length}</i></button>`}).join('')+`</div>`}
  // queue
  const qrow=(c,q,i)=>`<div class="qrow${i?' wait':''}">${q.k==='u'?uicon(q.t,Pn.col):`<span class="bico">${ico(q.k==='nuke'?'rad':BICO[q.t]||'build')}</span>`}<div class="t"><b>${i?(i+1)+'. ':''}${jobName(q)}${one?'':` <small class="mut">${esc(c.name)}</small>`}</b>${i?`<small class="mut">waiting · ${q.tot} days</small>`:bar((1-q.d/q.tot)*100,q.k==='b'?'#ffd84a':'#fff')}</div>${btn('X','','cancelq',c.id,`data-v="${i}" data-tip="Cancel (50% refund)"`)}</div>`;
  if(one){h+=`<div class="sec">Queue (${c0.queue.length}/${QMAX})</div>`+(c0.queue.length?c0.queue.map((q,i)=>qrow(c0,q,i)).join(''):'<div class="mut">Nothing queued.</div>')}
  else{const busy=cs.filter(c=>c.queue.length);h+=`<div class="sec">Queues (${busy.length}/${cs.length} cities busy)</div>`+(busy.length?busy.map(c=>qrow(c,c.queue[0],0)+(c.queue.length>1?`<div class="mut qmore">+${c.queue.length-1} more queued in ${esc(c.name)}</div>`:'')).join(''):'<div class="mut">Nothing queued.</div>')}
  return h}
function multiHTML(){const Pn=nat(G.player),cs=[...G.sel.cities].map(id=>G.cities[id]),mine=cs.filter(c=>c.owner===G.player);
  let h=`<div class="ph"><div><h2>${cs.length} territories selected</h2><div class="sub">${mine.length} yours · Shift+click to add or remove</div></div><button class="x" data-act="closeleft">X</button></div><div class="pb">`;
  if(mine.length){
    h+=prodMenu(mine);
    h+=`<div class="btns" style="margin-top:8px">${btn('Select my units in these territories','','selcities',0)}</div>`;const rg=relGroupsHTML(tileExpand(mine));if(rg)h+=`<div class="sec">Release</div>${rg}`;const sh=saleHTML(mine.map(c=>c.id));if(sh)h+=`<div class="sec">Sell or give away</div>${sh}`}
  h+=`<div class="sec">Selected territories</div>`;
  h+=cs.map(c=>`<div class="crow" data-act="city" data-id="${c.id}">${cityIcon(c)}${fb(nat(c.owner))}<span class="cn">${esc(c.name)} <small class="mut">${esc(G.provs[c.prov].name)}</small></span>${btn('×','','unselcity',c.id)}</div>`).join('');
  return h+'</div>'}

function nationHTML(o){const p=G.player,Pn=nat(p),me=o.id===p;const ch=[];const chip=t=>ch.push(`<span class="chip">${t}</span>`);
  if(me)chip('You');if(!o.alive)chip('Gone');
  if(!me){if(atWar(p,o.id))chip('<span class="r">At war with us</span>');if(Pn.allies.has(o.id))chip('<span class="g">Ally</span>');if(o.faction>=0&&o.faction===Pn.faction)chip('Faction member');if(o.overlord===p)chip('Our puppet');if(Pn.overlord===o.id)chip('Our overlord');if(Pn.sanc.has(o.id))chip('Sanctioned');if(o.sanc.has(p))chip('Sanctions us')}
  if(o.faction>=0)chip(esc(G.factions[o.faction].name));if(o.atWar)chip('In a war');if(o.rebel)chip('Rebel movement');
  const j=Pn.just[o.id],tj=o.just[p];
  let h=`<div class="ph">${flag(o,'big')}<div><h2>${esc(o.name)}</h2><div class="sub">Leader: <b>${esc(leaderName(o.id))}</b> · ${IDEO[o.ideo].n} · ${esc(o.cont)}</div></div><button class="x" data-act="closeleft">X</button></div><div class="pb"><div>${ch.join('')}</div>
  <div class="grid3" style="margin-top:8px">${kv('Stability',Math.round(o.stability)+'%')}${kv('Population',fmt(o.pop))}${kv('Provinces',o.provN||0)}
  ${kv('Strength',`${fmt(o.str)} <span class="mut">#${(o.rank??0)+1}</span>`)}${kv('Income','$'+fmt(o.income))}${kv('Army',fmt(o.deployed))}
  ${me?'':kv('Opinion of us',`<span class="${op(o.id,p)>=0?'g':'r'}">${Math.round(op(o.id,p))}</span>`)+kv('Our opinion',Math.round(op(p,o.id)))+(nat(p).nbrs.has(o.id)?kv('Tension',`<span class="${tension(p,o.id)>65?'r':tension(p,o.id)>35?'y':''}">${Math.round(tension(p,o.id))}</span>`):'')+kv('Cities',o.cl.length)}</div>`;
  const row=(l,ids)=>ids.length?`<div class="sec">${l}</div><div class="flags">${ids.map(i=>fb(nat(i),true)).join('')}</div>`:'';
  if(o.overlord>=0)h+=row('Overlord',[o.overlord]);
  h+=row('Allies',[...o.allies].filter(i=>nat(i).alive));
  h+=row('Puppets',G.nations.filter(n=>n.alive&&n.overlord===o.id).map(n=>n.id));
  h+=row('At war with',G.nations.filter(n=>n.alive&&atWar(o.id,n.id)).map(n=>n.id));
  const lost=[...new Set(G.provs.filter(q=>q.core===o.id&&q.owner!==o.id).map(q=>q.owner))];h+=row('Holding our cores',lost);
  if(tj)h+=`<div class="card"><div class="t"><b class="r">JUSTIFYING ${tj.type.toUpperCase()} AGAINST US</b>${bar(tj.p/tj.need*100,'#ff6b6b')}</div></div>`;
  if(j)h+=`<div class="card"><div class="t"><b>Our justification: ${j.type}</b><small>${j.ready?'<span class="g">Ready. You can declare war</span>':`${j.p}/${j.need} days`}</small>${bar(j.p/j.need*100)}</div></div>`;
  if(o.overlord===p)h+=puppetHTML(o);
  else if(o.overlord>=0)h+=`<div class="mut" style="margin:4px 0">Puppet of ${fb(nat(o.overlord),true)} · loyalty ${Math.round(loyalty(o.id))} · tribute ${TRIB[o.trib||'norm'][1]}${o.integ?' · <span class="r">being annexed</span>':''}</div>`;
  if(me)h+=`<div class="sec">Overview</div><div class="btns">${[['econ','Economy'],['mil','Military'],['pol','Politics'],['wars','Wars']].map(([t,l])=>`<button data-act="tab" data-t="${t}">${l}</button>`).join('')}</div>`;
  else if(o.alive&&!Pn.rebel)h+=`<div class="sec">Diplomacy</div><div class="btns">${diploButtons(o)}</div>`;
  h+=`<div class="sec">Ideology support</div>`+IK.slice().sort((a,b)=>o.support[b]-o.support[a]).slice(0,6).map(k=>`<div style="font-size:11px;margin-bottom:4px">${IDEO[k].n} ${Math.round(o.support[k])}%${bar(o.support[k])}</div>`).join('');
  return h+'</div>'}

/* Puppet management card (nation panel of one of our puppets) */
function puppetList(){const ps=G.nations.filter(n=>n.alive&&n.overlord===G.player);if(!ps.length)return'';
  return`<div class="sec">Our puppets</div>`+ps.map(o=>{const l=loyalty(o.id);return`<div class="crow" data-act="nation" data-id="${o.id}">${fb(o,true)}<small class="mut">loyalty <b class="${l<-10?'r':l<20?'y':'g'}">${Math.round(l)}</b> · ${TRIB[o.trib||'norm'][1]}${o.integ?' · <span class="y">annexing</span>':canStartAnnex(G.player,o.id)?'':' · <span class="g">can annex</span>'}</small></div>`}).join('')+'<div class="sec">All nations</div>'}
function puppetHTML(o){const id=o.id,held=G.day-(o.puppetSince||0),loy=loyalty(id),tr=o.trib||'norm',F=o.carvedFrom!=null?nat(o.carvedFrom):null,err=canStartAnnex(G.player,id);
  let h=`<div class="sec">Our puppet</div><div class="grid2">${kv('Puppet for',held+' days')}${kv('Loyalty',`<span class="${loy<-10?'r':loy<20?'y':'g'}">${Math.round(loy)}</span>`)}${kv('Tribute to us',`$${fmt(o.tribOut||0)}/day`)}${kv('Their strength',`${Math.round(o.str/Math.max(1,nat(G.player).str)*100)}% of ours`)}</div>`;
  h+=`<div class="mut" style="margin:6px 0 3px">Tribute (heavy lowers loyalty, low raises it)</div><div class="tseg">${Object.entries(TRIB).map(([k,v])=>`<button class="${tr===k?'on':''}" data-act="ptrib" data-id="${id}" data-t="${k}">${v[1]}</button>`).join('')}</div>`;
  if(o.integ){const p=(G.day-o.integ.start)/o.integ.days;h+=`<div class="card"><div class="t"><b>Annexing now</b><small>${Math.max(0,o.integ.days-(G.day-o.integ.start))} days left${loy<-10?' · <span class="r">loyalty below −10: they may fight back and break free</span>':''}</small>${bar(p*100,'#ffd84a')}</div>${btn('Call off','','pannexoff',id)}</div>`}
  else h+=`<div class="card"><div class="t"><b>Annex</b><small>$${fmt(annexCost(id))} up front · takes ${integDays(id)} days · needs a year as our puppet and loyalty 20+. Their land joins us as non-core territory.</small></div>${btn('Start annexing',err?'off':'','annexpup',id,`data-tip="${esc(err||'Start absorbing '+o.name)}"`)}</div>`;
  h+=`<div class="sec">Release</div><div class="btns">${btn('Give independence','','release',id,'data-tip="They become fully free (+30 relations)"')}${btn('Release as ally','','releaseally',id,'data-tip="Independent, and bound to us by an alliance"')}${F&&F.alive&&!atWar(G.player,F.id)?btn(`Return to ${esc(F.name)}`,'','preturn',id,`data-tip="Give the land back to ${esc(F.name)}: they will be very grateful (+45), and so will their friends"`):''}</div>`;
  return h}
function diploButtons(o){const p=G.player,Pn=nat(p),id=o.id,war=atWar(p,id),fr=friendly(p,id),j=Pn.just[id],b=[];
  if(Pn.overlord===id)b.push(btn('Declare Independence','','indep',id));

  if(!war&&!fr&&Pn.overlord<0){if(!j)b.push(btn('Justify War…','','justdlg',id));else if(j.ready)b.push(btn('DECLARE WAR','','declare',id));else b.push(btn('Cancel justification','','canceljust',id))}
  if(war){const w=warBetween(p,id);if(w&&(w.la===p||w.ld===p)&&(w.la===id||w.ld===id))b.push(btn(ico('dove')+' Make peace (map)','primary','peacedlg',w.id));else if(w&&id!==w.la&&id!==w.ld)b.push(btn('Offer separate peace','','sepeace',w.id,`data-v="${id}"`));else if(w&&p!==w.la&&p!==w.ld)b.push(btn('Request separate peace','','sepeace',w.id,`data-v="${p}"`))}
  if(!war&&Pn.overlord<0){if(Pn.allies.has(id))b.push(btn('Break Alliance','','unally',id));else if(!fr)b.push(btn('Propose Alliance',cdLeft(Pn,'ally:'+id,60)?'off':'','ally',id))}
  if(Pn.faction>=0&&G.factions[Pn.faction].leader===p&&o.faction<0&&!war)b.push(btn('Invite to Faction','','finvite',id));
  if(!war)b.push(btn('Trade…','','tradedlg',id));if(!war&&bfPartners(G.player).has(id))b.push(btn('Border fix…','','bfix',id));b.push(btn(Pn.sanc.has(id)?'End Sanctions':'Place Sanctions','','sanction',id));
  if(!fr)b.push(btn('Fund Rebels…','','rebeldlg',id));if(!war&&!fr&&o.overlord<0&&Pn.overlord<0)b.push(btn('Demand they become our puppet',cdLeft(Pn,'subj:'+id,SUBJ_COOLDOWN)?'off':'','subj',id));
  if(!war)b.push(btn(`Send Gift ($${fmt(Math.max(20,Pn.income*10))})`,'','gift',id));
  const ow=G.wars.find(w=>w.la===id&&!sideOf(w,p));if(ow)b.push(btn('Demand they make Peace','','forcepeace',ow.id));return b.join('')}

/* ---- Big panel tabs ---- */
const NOREF=['diplo','fac','set'];
function toggleBig(t){if(G.bigTab===t){closeBig();return}G.bigTab=t;renderBig()}
function closeBig(){G.bigTab=null;$('#big').classList.add('hidden');document.querySelectorAll('#right button').forEach(b=>b.classList.remove('on'))}
function renderBig(){const el=$('#big'),t=G.bigTab;if(!t){el.classList.add('hidden');return}el.classList.remove('hidden');document.querySelectorAll('#right button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  const Pn=nat(G.player),title={econ:'Economy & Trade',mil:'Military',diplo:'Nations of the World',pol:'Politics & Laws',fac:'Factions',wars:'Wars',log:'Event Log',set:'Settings',tech:'Research'}[t];
  const sc=el.querySelector('.pb')?.scrollTop||0;
  el.innerHTML=`<div class="ph"><h2>${title}</h2><button class="x" data-act="closebig">X</button></div><div class="pb">${TABS[t](Pn)}</div>`;el.querySelector('.pb').scrollTop=sc;
  if(t==='diplo'){const q=$('#dq');q.oninput=()=>{$('#dlist').innerHTML=diploRows(q.value)};q.focus()}}
const diploRows=q=>G.nations.filter(n=>n.alive&&n.id!==G.player&&n.name.toLowerCase().includes((q||'').toLowerCase())).sort((a,b)=>a.rank-b.rank).map(n=>{const o=op(n.id,G.player);return`<tr class="cl" data-act="nation" data-id="${n.id}"><td>${flag(n,'sm')} ${esc(n.name)}</td><td>${IDEO[n.ideo].n}</td><td>${fmt(n.str)}</td><td class="${o>=0?'g':'r'}">${Math.round(o)}</td><td>${atWar(G.player,n.id)?'<b class="r">WAR</b>':friendly(G.player,n.id)?'<span class="g">Friend</span>':''}</td></tr>`}).join('');
const TABS={
 tech:Pn=>techHTML(Pn),
 econ:Pn=>{const [ti,to]=tradeFlows(Pn);return`<div class="grid3">${kv('Taxes & industry',sgn(Pn.income+Pn.tribOut),'money')}${kv('Upkeep',sgn(-Pn.upkeep),'money')}${kv('Tribute',sgn((Pn.tribIn||0)-(Pn.tribOut||0)),'money')}
  ${kv('Trade',sgn(ti-to),'money')}${kv('Net / day',sgn(Pn.net+ti-to),'money')}${kv('Spent this month','$'+fmt(Pn.spent||0),'money')}${kv('Sanction penalty',`<span class="${Pn.sancPen?'r':''}">${Math.round(Pn.sancPen*100)}%</span>`)}${kv('Oil use / day',Pn.oilUse.toFixed(1),'army')}</div>
  <div class="sec">World market</div><table><tr><th>Resource</th><th>Stock</th><th>Net / day</th><th>Price</th><th></th></tr>${RES.map(r=>{const d=(Pn.prod[r]||0)-(Pn.cons[r]||0);return`<tr data-tip="res:${r}"><td>${RINFO[r].n}</td><td>${fmt(Pn.res[r])}</td><td class="${d>0?'g':d<0?'r':''}">${d.toFixed(1)}</td><td>$${mprice(r).toFixed(1)}</td><td>${btn('Buy 10','','mbuy',0,`data-t="${r}" data-v="10"`)} ${btn('Sell 10','','msell',0,`data-t="${r}" data-v="10"`)}</td></tr>`}).join('')}</table>
  <div class="sec">Trade deals</div>${dealsHTML()}`},
 mil:Pn=>{const my=G.units.filter(u=>u.owner===G.player&&!u.dead).sort((a,b)=>UT.indexOf(a.t)-UT.indexOf(b.t)||b.n-a.n);
  return`<div class="grid3">${kv('Manpower',fmt(Pn.manpower),'mp')}${kv('Pool',fmt(Pn.mpCap),'mp')}${kv('Troops',fmt(Pn.deployed),'army')}${kv('Upkeep / day',sgn(-Pn.upkeep),'money')}${kv('Stacks',my.length)}${kv('Nukes',Pn.nukes)}</div>
  <div class="utot">${UT.map(t=>`<div data-tip="ut:${t}">${uicon(t,Pn.col)}<b>${fmtN(Pn.ucount[t]||0)}</b><small>${UNITS[t].n}</small></div>`).join('')}</div>
  <div class="btns" style="margin:8px 0">${btn('Select all units','','selall',0)}${btn('Select idle units','','selidle',0)}${btn('All infantry & tanks: auto-capture','','autoall',0)}</div>
  <div class="sec">Unit stacks</div>${my.map(u=>{const p=cellAt(u.x,u.y);return`<div class="card">${uicon(u.t,Pn.col)}<div class="t"><b>${unitLabel(u)}</b><small>${p>=0?esc(G.provs[p].name):'At sea'} · ${u.eng!=null?'<span class="r">in combat</span>':u.path.length?(u.auto?'auto-capturing':'moving'):'idle'} · xp ${Math.round(u.xp*100)}%</small></div>${btn('Select','','selunit',u.id)}</div>`}).join('')||'<div class="mut">No units. Train some in a city.</div>'}
  <p class="mut">Click a unit (Shift adds), Shift+drag to box-select, double-click for all of one type on screen. Right-click anywhere to move. Units walk there and stop to fight enemies they meet. Standing in an enemy city with no defenders occupies it; take every city in a province to take the province.</p>`},
 diplo:()=>puppetList()+releaseHTML()+hotSpotsHTML()+`<input id="dq" placeholder="Search nations…" style="width:100%;margin-bottom:8px"><table><thead><tr><th>Nation</th><th>Gov</th><th>Str</th><th>Opinion</th><th></th></tr></thead><tbody id="dlist">${diploRows('')}</tbody></table>`,
 pol:Pn=>`<div class="sec">Tax law</div><div class="btns">${TAX.map((x,i)=>`<button class="${Pn.laws.tax===i?'on':''}" data-act="law" data-t="tax" data-v="${i}">${x.n}</button>`).join('')}</div>
  <div class="sec">Conscription law</div><div class="btns">${CONS.map((x,i)=>`<button class="${Pn.laws.cons===i?'on':''}" data-act="law" data-t="cons" data-v="${i}">${x.n} (${(x.r*100).toFixed(1)}%)</button>`).join('')}</div>
  <div class="sec">War bonds</div><div class="btns"><button class="${Pn.laws.bonds?'on':''}" data-act="bonds">${Pn.laws.bonds?'On':'Off'}: +15% income, −10% upkeep, −10 stability</button></div>
  ${identityHTML()}${formablesHTML()}<div class="sec">Government (now: ${IDEO[Pn.ideo].n})</div>${IK.map(k=>`<div class="card"><div class="t"><b>${IDEO[k].n} ${Math.round(Pn.support[k])}%</b><small>Income ×${IDEO[k].inc} · Manpower ×${IDEO[k].mp} · Justify ×${IDEO[k].just} · Stability ${IDEO[k].stab>=0?'+':''}${IDEO[k].stab}</small>${bar(Pn.support[k])}</div>${k!==Pn.ideo?btn('Change','','gov',0,`data-t="${k}"`):''}</div>`).join('')}
  <div class="sec">Stability</div><div class="grid2">${kv('Current / target',`${Math.round(Pn.stability)} / ${Math.round(Pn.stabTarget||0)}`,'stab')}${kv('Rebel pressure',`<span class="${Pn.rp>5?'r':''}">${Pn.rp.toFixed(1)} / 10</span>`)}</div>
  ${Pn.mods.length?`<div class="sec">Active effects</div>`+Pn.mods.map(m=>`<span class="chip">${esc(m.name)} (${m.days}d)</span>`).join(''):''}`,
 fac:Pn=>{const my=Pn.faction>=0?G.factions[Pn.faction]:null,lead=my&&my.leader===G.player,p=G.player;
  const cohTxt=f=>f.coh==null?'':f.coh>30?'<span class="g">united</span>':f.coh>0?'steady':f.coh>-15?'<span class="y">shaky</span>':'<span class="r">falling apart</span>';
  let h='';
  if(my){h+=`<div class="sec">Your faction</div><div class="card" style="display:block"><b style="font-size:15px">${esc(my.name)}</b> <span class="mut">· leader ${esc(nat(my.leader).name)}${my.coh!=null?' · '+cohTxt(my):''}</span>
      <div class="mut" style="margin:3px 0">${lead?(my.closed?'Join requests are <b class="r">off</b>: nations cannot ask to join.':'Join requests are <b class="g">on</b>: nations can ask to join.'):''}</div></div>`;
    h+=my.members.map(m=>{const n=nat(m);return`<div class="crow">${fb(n,true)}<small class="mut">${m===my.leader?'★ leader':'opinion of leader '+Math.round(op(m,my.leader))}</small>${lead&&m!==p?btn('Kick out','danger','fkick',m,`data-tip="Remove ${esc(n.name)} from the faction (they will resent it)"`):''}${lead&&m!==p?btn('Make leader','','fpromote',m):''}</div>`}).join('');
    h+=`<div class="btns" style="margin-top:8px">${lead?btn(my.closed?'Turn join requests ON':'Turn join requests OFF','','ftoggle',0):''}${lead?btn('Break up faction','danger','fdisband',0):''}${btn('Leave faction','','fleave',0)}</div>${lead?'<p class="mut">Invite nations from their diplomacy panel. Other nations may also ask to join while requests are on.</p>':''}`}
  else h+=`<div class="sec">Found a faction</div><div class="btns"><input id="fname" placeholder="Faction name" style="flex:1"><button data-act="fcreate">Create faction</button></div>`;
  const fs=G.factions.filter(f=>f.alive&&f!==my);
  h+=`<div class="sec">World factions</div>`+(fs.map(f=>{const cd=cdLeft(Pn,'fjoin:'+f.id,FJOIN_CD),war=f.members.some(m=>atWar(m,p)),
      why=my?'Leave your faction first':Pn.overlord>=0?'Puppets cannot join factions':war?'You are at war with a member':f.closed?'Not accepting members':cd?`Asked recently (${cd}d)`:'',
      sc=facAcceptScore(f,p),odds=sc>15?'<span class="g">likely</span>':sc>0?'possible':sc>-20?'<span class="y">unlikely</span>':'<span class="r">very unlikely</span>';
    return`<div class="card" style="display:block"><div style="display:flex;align-items:center;gap:6px"><b style="flex:1">${esc(f.name)}</b>${f.closed?'<span class="chip">closed</span>':''}${btn('Request to join',why?'off':'','fjoin',f.id,`data-tip="${esc(why||'Ask '+nat(f.leader).name+' to let you in')}"`)}</div>
      <span class="mut">Leader ${esc(nat(f.leader).name)} · ${f.members.length} members${f.coh!=null?' · '+cohTxt(f):''}${!why?' · chance they say yes: '+odds:''}</span><div class="flags">${f.members.map(m=>fb(nat(m),true)).join('')}</div></div>`}).join('')||'<div class="mut">No other factions.</div>');
  const dead=G.factions.filter(f=>!f.alive&&f.endDay!=null).slice(-4).reverse();
  if(dead.length)h+=`<div class="sec">Recently broken up</div>`+dead.map(f=>`<div class="mut">${esc(f.name)} · ${dateStr(f.endDay)}</div>`).join('');
  return h}, wars:()=>G.wars.map(w=>{const s=sideOf(w,G.player),sc=warScore(w,s||'att');return`<div class="card" style="display:block"><b>${esc(w.name)}</b> <span class="chip">${goalName(w.goal)}</span><span class="mut">${G.day-w.start} days</span>
  <div class="vs"><div class="flags">${w.att.map(i=>fb(nat(i),true)).join('')}</div><b>VS</b><div class="flags">${w.def.map(i=>fb(nat(i),true)).join('')}</div></div>
  <div style="font-size:11px">${s?'Our':'Attacker'} war score: <b class="${sc>=0?'g':'r'}">${Math.round(sc*100)}%</b></div>${bar((sc+1)*50,sc>=0?'#5fdc7a':'#ff6b6b')}
  <div class="btns" style="margin-top:6px">${s&&(w.la===G.player||w.ld===G.player)?btn(ico('dove')+' Make peace','primary','peacedlg',w.id):s?btn('Separate peace','','sepeace',w.id,`data-v="${G.player}"`):btn('Demand Peace','','forcepeace',w.id)+joinHTML(w)}</div></div>`}).join('')||'<div class="mut">The world is at peace.</div>',
 log:()=>G.log.slice().reverse().slice(0,150).map(l=>`<div style="padding:4px 0;font-size:12px">${esc(l)}</div>`).join(''),
 set:()=>`<div class="sec">Audio</div><div>Music volume <input type="range" min="0" max="1" step=".05" value="${AU.mv}" id="mvol"></div><div style="margin-top:6px">Sound effects <input type="range" min="0" max="1" step=".05" value="${AU.sv}" id="svol"></div>
  <div class="btns" style="margin-top:8px"><button data-act="music">Load your own music files…</button><button data-act="proc">${AU.proc?'Turn off':'Turn on'} built-in music</button></div>
  <p class="mut">The built-in music is made live in your browser. Load your own music files to play them in random order instead.</p>
  <div class="sec">Game</div><div class="btns"><button data-act="save">Save / Load games…</button></div>${mpSettingsHTML()}<div class="mut" style="font-size:11px">Ctrl+S quick saves. Autosave: ${AUTOS[autoEvery()]||'Off'}.</div>
  <div class="sec">Content</div><div class="btns"><button class="${CENSOR?'on':''}" data-act="censor" data-tip="Some old flags have symbols many people find offensive. While this is on, they are covered up.">Censor sensitive symbols: ${CENSOR?'ON':'OFF'}</button></div><div class="mut" style="font-size:11px">Historical flags with offensive symbols (e.g. Nazi Germany, the Confederacy, the Rising Sun) are covered up while this is on.</div>
  <div class="sec">AI aggression</div><div class="btns">${[['Peaceful',.5],['Realistic',1],['Warmongering',1.8]].map(([l,v])=>`<button class="${G.aggMul===v?'on':''}" data-act="aggm" data-v="${v}">${l}</button>`).join('')}</div>
  <div class="sec">Controls</div><p class="mut">Drag: pan · Shift+drag: box-select units · Click/Shift+click units · Double-click: all of that type on screen · Right-click: move · Shift+click territories: multi-select · H halt · M merge · X split · C auto-capture · Ctrl+A all units · Space pause · 1–5 speed</p>
  <p class="mut">Map data: Natural Earth (public domain). Flags: flagcdn.com.</p>`};

/* ---- Unit command bar ---- */
function renderUnitBar(){const el=$('#army'),us=selUnits();for(const id of [...G.sel.units])if(!unitById(id))G.sel.units.delete(id);if(!us.length){if(!missileBar(el))el.classList.add('hidden');return}el.classList.remove('hidden');
  const col=nat(G.player).col,by={};for(const u of us){(by[u.t]=by[u.t]||[]).push(u)}
  const eng=us.filter(u=>u.eng!=null).length,mov=us.filter(u=>u.path.length).length,auto=us.every(u=>u.auto),am=us.every(u=>u.am),canSplit=us.some(u=>u.n/2>=UNITS[u.t].B*MIN_SPLIT-1e-6),canMerge=Object.values(by).some(l=>l.length>1);
  const ships=us.filter(canCarry),cargo=ships.flatMap(s=>s.cargo||[]),landU=us.filter(u=>!UNITS[u.t].naval&&!UNITS[u.t].air),boarding=landU.filter(u=>u.board!=null).length;
  const cap=ships.reduce((a,s)=>a+shipCap(s),0),used=ships.reduce((a,s)=>a+cargoSlots(s),0);
  const cinfo=ships.length?`<div class="ui1"><small>Troop space ${(+used.toFixed(2))}/${(+cap.toFixed(2))} slots${cargo.length?' · aboard: '+cargo.map(c=>uicon(c.t,col)+fmtN(c.n)).join(' '):''}${ships.some(s=>s.land)?' · <b class="g">landing</b>':''}</small></div>`:'';
  let info='';if(us.length===1){const u=us[0],p=cellAt(u.x,u.y);info=`<div class="ui1"><b>${unitLabel(u)}</b><small>${u.landT&&G.t<u.landT?'<span class="r">landing on the beach</span> · ':''}${u.board!=null?'<span class="g">boarding a ship</span> · ':''}${p>=0?esc(G.provs[p].name):'At sea'} · xp ${Math.round(u.xp*100)}% · ${u.eng!=null?'<span class="r">in combat</span>':u.path.length?'moving':'idle'}</small></div>`}
  el.innerHTML=`<div class="ugrp">${UT.filter(t=>by[t]).map(t=>`<div class="ug" data-tip="ut:${t}">${uicon(t,col)}<b>${fmtN(by[t].reduce((s,u)=>s+u.n,0))}</b><small>${by[t].length>1?by[t].length+' stacks':UNITS[t].n}</small></div>`).join('')}</div>${info}
  <div class="ust"><small>${us.length} stack${us.length>1?'s':''}${eng?` · <span class="r">${eng} fighting</span>`:''}${mov?` · ${mov} moving`:''}${(()=>{const id=us.filter(u=>u.auto&&UNITS[u.t].cap&&!u.path.length&&u.tc<0&&u.eng==null);if(!id.length)return'';const k=id.filter(u=>u.autoWhy==='unreach').length,f=id.filter(u=>u.autoWhy==='far').length;
    return` · <span class="y">${id.length} auto idle${k?`: no route to the target cities (${k})`:f?': no enemy city within reach':!nat(G.player).atWar?': not at war':': looking for targets'}</span>`})()}</small><small class="mut">${landU.length?'Right-click a ship to board · ':''}${cargo.length?'Right-click land to invade · ':''}Right-click to move</small></div>${cinfo}
  <div class="btns"><button data-act="ahalt" data-tip="Stop where they are (H)">Halt</button>${landU.length?`<button data-act="aboard" data-tip="Walk to the nearest friendly warship (or a selected one) and climb aboard (B). 1 slot = 10K infantry or 100 tanks.">Board ship${boarding?` (${boarding})`:''}</button>`:''}${cargo.length?`<button data-act="aunload" data-tip="Put the troops ashore on the nearest beach (U)">Unload</button>`:''}${us.some(u=>UNITS[u.t].cap)?`<button class="${auto?'on':''}${G.autoMenu?' open':''}" data-act="aauto" data-tip="Choose which enemy country to auto-capture, or all of them (C toggles all)">${autoLabel(us)} ▾</button>`:''}
${us.some(u=>UNITS[u.t].air)?`<button class="${us.filter(u=>UNITS[u.t].air).every(u=>u.strike)?'on':''}${G.strikeMenu?' open':''}" data-act="astrike" data-tip="Air wings pick their own targets: enemy armies, enemy cities, or both (A)">${strikeLabel(us)} ▾</button>`:''}
  <button class="${am?'on':''}" data-act="aam" data-tip="Idle stacks of the same type standing together combine">Auto-merge ${am?'ON':'OFF'}</button><button class="${canMerge?'':'off'}" data-act="amerge" data-tip="Combine selected stacks of the same type within 1.5° (M)">Merge</button>
  <button class="${canSplit?'':'off'}" data-act="asplit" data-tip="Halve every selected stack: 10K → 5K + 5K (X)">Split</button><button data-act="adisband" data-tip="Send them home: 80% of the manpower returns">Send home</button><button data-act="aclear">×</button></div>${G.autoMenu&&us.some(u=>UNITS[u.t].cap)?autoMenuHTML(us):''}${G.strikeMenu&&us.some(u=>UNITS[u.t].air)?strikeMenuHTML(us):''}`}
const autoLabel=us=>{const c=us.filter(u=>UNITS[u.t].cap);if(!c.length||!c.every(u=>u.auto))return'Auto-capture OFF';const t=c[0].autoT;return c.every(u=>u.autoT===t)?(t!=null?`Auto-capture: ${esc(nat(t).name)}`:'Auto-capture: all'):'Auto-capture: mixed'};
// Rise of Nations-style list: auto-capture every enemy, or only one country in the war
function autoMenuHTML(us){const c=us.filter(u=>UNITS[u.t].cap),en=[...new Set(G.wars.flatMap(w=>{const s=sideOf(w,G.player);return s?w[OS(s)]:[]}))].map(nat).filter(n=>n.alive);
  const cnt=new Map();for(const x of G.cities)cnt.set(x.owner,(cnt.get(x.owner)||0)+1);const isAll=c.every(u=>u.auto&&u.autoT==null),off=c.every(u=>!u.auto);
  return`<div class="amenu"><div class="sec">Auto-capture target</div><div class="arow ${isAll?'on':''}" data-act="aautoset" data-v="all"><b>${ico('swords')} All enemies</b><small class="mut">nearest enemy city of any country</small></div>
  ${en.length?en.map(n=>`<div class="arow ${c.every(u=>u.auto&&u.autoT===n.id)?'on':''}" data-act="aautoset" data-v="${n.id}">${flag(n,'sm')} <b>${esc(n.name)}</b><small class="mut">${cnt.get(n.id)||0} cities · ${Math.round(cityLeft(n.id)*100)}% of its own left</small></div>`).join(''):'<div class="mut" style="padding:4px 6px">We are not at war with anyone.</div>'}
  <div class="arow ${off?'on':''}" data-act="aautoset" data-v="off"><b>${ico('cross')} Turn off</b></div></div>`}
function renderModes(){$('#modes').innerHTML=[['pol','Political'],['ideo','Ideology'],['res','Resources'],['rel','Relations'],['stab','Stability']].map(([k,l])=>`<button data-act="mode" data-t="${k}" class="${G.mapMode===k?'on':''}">${l}</button>`).join('')}

/* ---- Dialogs ---- */
function justDialog(id){const o=nat(id),p=G.player;modal(`<div class="ph">${flag(o,'big')}<div><h2>Justify war on ${esc(o.name)}</h2><div class="sub">Every nation will be notified.</div></div></div><div class="pb">
  ${[['conquest','Conquest','Annex occupied provinces, take their treasury'],['subjugation','Take Control','Turn them into your puppet'],['liberation','Liberation','Free their puppets & give back occupied cores'],['partition','Occupy & Divide','Occupy them and split their land into puppet states. Allies keep the areas they hold'],['regime','Regime Change','No land taken: put in a government like ours and make them our ally, take money and resources. Smaller opinion and stability costs']].map(([k,n,d])=>`<div class="card"><div class="t"><b>${n}</b><small>${d} · ${justNeed(p,id,k)} days</small></div>${btn('Justify','','just',id,`data-t="${k}"`)}</div>`).join('')}<div class="btns" style="margin-top:8px"><button data-act="closemodal">Cancel</button></div></div>`)}
function rebelDialog(id){const o=nat(id),Pn=nat(G.player);modal(`<div class="ph">${flag(o,'big')}<div><h2>Fund rebels in ${esc(o.name)}</h2><div class="sub">Their stability: ${Math.round(o.stability)}% · rebel pressure ${o.rp.toFixed(1)}/10 · 30% chance of being caught</div></div></div><div class="pb"><div class="btns">${[5,15,40].map(m=>{const a=Math.round(Math.max(20,Pn.income*m));return btn(`$${fmt(a)}`,'','fund',id,`data-v="${a}"`)}).join('')}<button data-act="closemodal">Cancel</button></div></div>`)}
function peaceDialog(wid){const w=G.wars.find(w=>w.id===wid);if(!w)return;const s=sideOf(w,G.player),other=s==='att'?w.ld:w.la;G.peaceW=w;
  const occ=G.provs.filter(p=>p.occ&&p.occ.w===w.id&&sideOf(w,p.owner)===s).length;
  modal(`<div class="ph">${flag(nat(other),'big')}<div><h2>Peace with ${esc(nat(other).name)}</h2><div class="sub">Our war score: ${Math.round(warScore(w,s)*100)}% · we fully occupy ${occ} province(s)</div></div></div><div class="pb">
  ${[['white','White peace: everything goes back'],['annex','Annex every province we fully occupy'],['puppet','Make them our puppet'],['liberate','Free their puppets and occupied cores']].map(([k,d],i)=>`<label class="card"><input type="radio" name="pt" value="${k}" ${i?'':'checked'} onchange="peacePred()"><div class="t"><b>${d}</b></div></label>`).join('')}
  <label class="card"><input type="checkbox" id="ptr" onchange="peacePred()"><div class="t"><b>Take half their treasury</b></div></label>
  <label class="card"><input type="checkbox" id="ptidy" checked><div class="t"><b>Tidy borders</b><small>Only annex land connected to ours, and absorb small cut-off pockets</small></div></label><div id="ppred" style="margin:8px 0;font-weight:700"></div>
  <div class="btns"><button data-act="peacesend">Send offer</button><button data-act="closemodal">Cancel</button></div></div>`);peacePred()}
function peaceTerms(){return{type:document.querySelector('input[name=pt]:checked').value,treasury:$('#ptr').checked,tidy:$('#ptidy').checked}}
function peacePred(){const w=G.peaceW,s=sideOf(w,G.player),other=s==='att'?w.ld:w.la,ok=aiAcceptPeace(other,w,peaceTerms());$('#ppred').innerHTML=ok?'<span class="g">They will likely accept.</span>':'<span class="r">They will refuse.</span>'}
function gameOver(){modal(`<div class="ph"><h2>Your nation has fallen</h2></div><div class="pb"><p>History will remember you. You can keep watching the world or start again.</p><div class="btns"><button class="primary" data-act="mpswitch">Lead another nation</button><button data-act="closemodal">Just watch</button>${MP.role==='guest'?'':'<button onclick="location.reload()">New game</button>'}</div></div>`);sfx('alert');G.hum.delete(G.player);G.player=-1}
