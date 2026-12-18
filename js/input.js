'use strict';
/* ================= INPUT =================
   Map:  left-drag pans · Shift+drag box-selects your units · Ctrl+drag box-selects your cities · click a unit to select it (Shift adds/removes)
         double-click a unit selects every unit of that type on screen · click a city/province to open it
         (Shift+click adds territories to a multi-selection) · right-click orders selected units to move there.
   Keys: Space pause · 1-5 speed · Esc clear · H halt · M merge · X split · C auto-capture · Ctrl+A all units */
let drag=null,mouseDown=false,tipKey=null,tipEv=null;
cv.addEventListener('mousedown',e=>{audioInit();if(e.button!==0&&e.button!==1)return;
  drag={x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y,moved:false,btn:e.button,box:e.button===0&&(e.shiftKey||e.ctrlKey)&&G.started,cbox:e.ctrlKey}});
addEventListener('mousedown',()=>mouseDown=true);
addEventListener('mousemove',e=>{
  if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true;
    if(drag.moved){if(drag.box)G.box={x0:drag.x,y0:drag.y,x1:e.clientX,y1:e.clientY,city:drag.cbox};else{cam.x=drag.cx+dx;cam.y=drag.cy+dy;const ox=cam.x;normCam();drag.cx+=cam.x-ox;camMoved()}}hideTip();return}
  const el=e.target.closest&&e.target.closest('[data-tip]');
  if(el){tipKey=el.dataset.tip;tipEv=e;showTip(tipHTML(tipKey),e);return}tipKey=null;
  if(e.target===cv){G.mouse=[e.clientX,e.clientY];if(G.cities.length)hover(e)}else{G.mouse=null;hideTip();G.hoverCity=null}});
addEventListener('mouseup',e=>{mouseDown=false;if(!drag)return;const d=drag;drag=null;
  if(d.box&&d.moved){if(G.peaceSel)peaceBox(G.box,d.cbox);else if(d.cbox)cityBoxSelect(G.box,e.shiftKey);else boxSelect(G.box,e.shiftKey);G.box=null;return}G.box=null;
  if(!d.moved&&d.btn===0&&e.target===cv)mapClick(e)});
cv.addEventListener('dblclick',e=>{if(!G.started)return;const mc=missileAt(e.clientX,e.clientY);if(mc){missileDbl(mc);return}const u=unitAt(e.clientX,e.clientY);if(!u){if(e.shiftKey&&!G.peaceSel&&!G.targetMode)provinceCitySel(e);return}
  for(const h of G.hitA)if(h.u.t===u.t)G.sel.units.add(h.u.id);renderUnitBar()});
cv.addEventListener('contextmenu',e=>{e.preventDefault();if(!G.started||!G.sel.units.size||G.peaceSel)return;const [bx,by]=toBase(e.clientX,e.clientY);
  const tgt=unitAt(e.clientX,e.clientY),land=selUnits().filter(u=>!UNITS[u.t].naval&&!UNITS[u.t].air);
  if(tgt&&canCarry(tgt)&&land.length){const k=orderBoard(land,tgt);feed(k?`${k} unit(s) heading to board the ${UNITS[tgt.t].n}.`:'They cannot reach that ship.',k?'good':'warn',null,2500);sfx('recruit');return}
  const c=cityAt(bx,by,true);moveSelected(c?c.x:bx,c?c.y:by,c,e.shiftKey)});
cv.addEventListener('wheel',e=>{e.preventDefault();const nz=clamp(cam.z*Math.exp(-e.deltaY*.0015),minZoom(),40),bx=(e.clientX-cam.x)/cam.z,by=(e.clientY-cam.y)/cam.z;cam.z=nz;cam.x=e.clientX-bx*nz;cam.y=e.clientY-by*nz;normCam();camMoved()},{passive:false});
addEventListener('resize',resize);
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||!G.started)return;
  if(e.code==='Space'){e.preventDefault();G.paused=!G.paused;if(!G.paused&&!G.speed)G.speed=2;renderSpeed()}
  else if(/^Digit[1-5]$/.test(e.code)){G.speed=+e.code.slice(5);G.paused=false;renderSpeed()}
  else if(e.key==='Escape'&&G.peaceSel){endPeaceSel()}
  else if(e.key==='Escape'){G.msel.clear();G.sel.units.clear();renderUnitBar();closeLeft();G.targetMode=null}
  else if(e.ctrlKey&&e.code==='KeyA'){e.preventDefault();for(const u of G.units)if(u.owner===G.player&&!u.dead)G.sel.units.add(u.id);renderUnitBar()}
  else if(!e.ctrlKey&&G.sel.units.size){const k={KeyH:'ahalt',KeyM:'amerge',KeyX:'asplit',KeyC:'aautoC',KeyA:'astrike',KeyB:'aboard',KeyU:'aunload'}[e.code];if(k)act(k,{})}});

function hideTip(){$('#tip').style.display='none'}
function showTip(html,e){const tip=$('#tip');if(!html){hideTip();return}tip.innerHTML=html;tip.style.display='block';
  const w=tip.offsetWidth,h=tip.offsetHeight;tip.style.left=Math.min(W-w-6,e.clientX+14)+'px';tip.style.top=Math.min(H-h-6,e.clientY+16)+'px'}
let lastHover=0;
function hover(e){const t=performance.now();if(t-lastHover<60)return;lastHover=t;if(!G.started&&!G.nations.length)return;
  const u=G.started&&unitAt(e.clientX,e.clientY);if(u){G.hoverCity=null;showTip(unitTip(u),e);return}
  const [bx,by]=toBase(e.clientX,e.clientY),near=cityMarkerAt(bx,by);G.hoverCity=near?near.id:null;cv.style.cursor=near?'pointer':'';const p0=0,p=near?G.provs[near.prov]:provAt(bx,by);if(!p){hideTip();return}
  const o=nat(p.owner);let h=`<div class="th">${flag(o,'sm')} <b>${esc(p.name)}</b> <span class="mut">· ${esc(o.name)}</span></div>`;
  if(p.occ)h+=`<div class="r">Occupied from ${esc(nat(p.occ.from).name)}</div>`;else if(p.core!==p.owner)h+=`<div class="mut">Core of ${esc(nat(p.core).name)} · integrating ${Math.round(p.integ/INTEG_DAYS*100)}%</div>`;
  if(near){const c=near;h+=`<div style="margin-top:4px"><b>${esc(c.name)}</b>${nat(c.owner).capital===c.id?' ★ Capital':''}<br><span class="mut">${TIER_NAME[cityTier(c)]} · pop ${fmt(c.upop)}${c.res?` · ${RINFO[c.res.t].n}`:''}</span>${c.owner!==p.owner?`<br><span class="r">Held by ${esc(nat(c.owner).name)}</span>`:''}${c.cp?`<br><b class="r">Being occupied by ${esc(nat(c.cp.by).name)} — ${Math.round(c.cp.p*100)}%</b>`:''}</div>`}
  else h+=`<div class="mut">${p.cities.length} cit${p.cities.length===1?'y':'ies'}</div>`;
  const tl=tileAt(bx,by);if(tl&&p.tiles.length>1){const o=tileHolder(tl),held=tl.cities.filter(id=>G.cities[id].owner!==p.owner).length;
    h+=`<div class="mut" style="margin-top:3px">Tile ${p.tiles.indexOf(tl.id)+1} of ${p.tiles.length} · ${tl.cities.length} cit${tl.cities.length===1?'y':'ies'}</div>`+(o!=null&&o!==p.owner?`<div class="r">Tile held by ${esc(nat(o).name)}</div>`:held?`<div class="r">${held}/${tl.cities.length} cities in this tile held by ${[...new Set(tl.cities.map(id=>G.cities[id].owner).filter(o=>o!==p.owner))].map(o=>esc(nat(o).name)).join(', ')}</div>`:'')}
  showTip(h,e)}
function mapClick(e){if(G.peaceSel){const [bx,by]=toBase(e.clientX,e.clientY);peaceClick(bx,by);return}if(G.started){
    // nuclear missiles: click a ☢ marker to select, then click a target to fire
    const mc=missileAt(e.clientX,e.clientY);if(mc){missileClick(mc,e);return}
    if(G.msel.size){const [bx,by]=toBase(e.clientX,e.clientY);if(missileFire(bx,by))return}
    const u=unitAt(e.clientX,e.clientY);
    if(u){G.msel.clear();if(e.shiftKey){if(G.sel.units.has(u.id))G.sel.units.delete(u.id);else G.sel.units.add(u.id)}else{G.sel.units.clear();G.sel.units.add(u.id)}renderUnitBar();sfx('click');return}}
  const [bx,by]=toBase(e.clientX,e.clientY),c=cityAt(bx,by);
  if(G.targetMode){const m=G.targetMode;G.targetMode=null;if(c&&m==='nuke')launchNuke(nat(G.player),c);else if(m==='move')moveSelected(c?c.x:bx,c?c.y:by,c);return}
  if(!c){if(!e.shiftKey){G.sel.units.clear();renderUnitBar();closeLeft()}return}
  if(!G.started){startSelect(c.owner);return}
  if(e.shiftKey){const H=G.clickHist||(G.clickHist=[]);H.push({t:performance.now(),sel:new Set(G.sel.cities),mode:G.leftMode,city:G.sel.city});if(H.length>2)H.shift();toggleCitySel(c);sfx('click');return}
  if(G.sel.units.size&&!e.ctrlKey){G.sel.units.clear();renderUnitBar()}
  openCity(c);sfx('click')}
// Shift+double-click a province: add every city in it (held by the same nation as the clicked city) to the city selection,
// or take them all out again if they are all selected already
function provinceCitySel(e){const [bx,by]=toBase(e.clientX,e.clientY),c=cityAt(bx,by);if(!c)return;const p=G.provs[c.prov];if(!p)return;
  // undo the two Shift+clicks that made up this double-click, so the toggle starts from the selection before them
  const H=G.clickHist||[];if(H.length===2&&performance.now()-H[0].t<800){const h=H[0];G.sel.cities=new Set(h.sel);G.leftMode=h.mode;G.sel.city=h.city}G.clickHist=[];
  const s=G.sel.cities;if(G.leftMode!=='city'&&G.leftMode!=='multi')s.clear();
  // a second Shift+double-click on a province whose cities are all selected deselects them again
  const ids=p.cities.filter(id=>G.cities[id].owner===c.owner),all=ids.every(id=>s.has(id));
  for(const id of ids)all?s.delete(id):s.add(id);
  G.sel.nation=null;if(G.sel.units.size){G.sel.units.clear();renderUnitBar()}
  if(!s.size){closeLeft();G.mapDirty=true;sfx('click');return}
  if(s.size>=2){G.leftMode='multi';G.sel.city=null}else{G.leftMode='city';G.sel.city=[...s][0]}renderLeft();G.mapDirty=true;sfx('click')}
// Ctrl+drag: select every city of yours inside the box (Ctrl+Shift+drag adds to the current selection)
function cityBoxSelect(b,add){if(!b)return;const x0=Math.min(b.x0,b.x1),x1=Math.max(b.x0,b.x1),y0=Math.min(b.y0,b.y1),y1=Math.max(b.y0,b.y1);
  const s=add&&(G.leftMode==='city'||G.leftMode==='multi')?G.sel.cities:new Set();
  for(const c of G.cities){if(c.owner!==G.player)continue;const [sx,sy]=toScr(c.x,c.y);if(sx>=x0&&sx<=x1&&sy>=y0&&sy<=y1)s.add(c.id)}
  if(!s.size){feed('No cities of yours in that box.','warn',null,2000);return}
  G.sel.cities=s;G.sel.nation=null;if(s.size>=2){G.leftMode='multi';G.sel.city=null}else{G.leftMode='city';G.sel.city=[...s][0]}renderLeft();G.mapDirty=true;sfx('click')}
function boxSelect(b,add){if(!b)return;if(!add)G.sel.units.clear();const x0=Math.min(b.x0,b.x1),x1=Math.max(b.x0,b.x1),y0=Math.min(b.y0,b.y1),y1=Math.max(b.y0,b.y1);
  for(const h of G.hitA||[]){const cx=h.x+h.w/2,cy=h.y+h.h/3;if(cx>=x0&&cx<=x1&&cy>=y0&&cy<=y1)G.sel.units.add(h.u.id)}renderUnitBar();if(G.sel.units.size)sfx('click')}
// Spread a group around the destination so the stacks don't sit on top of each other
function moveSelected(x,y,city,append=false){const us=selUnits();if(!us.length)return;let fail=0;const k=us.length;
  const toLand=cellAt(x,y)>=0;let ld=0;
  const onCity=(()=>{const c=cityNear(x,y,.4*S);return c&&us.some(u=>atWar(u.owner,c.owner))})();
  us.forEach((u,i)=>{const a=i*2.39996,r=k>1?Math.sqrt(i)*(onCity?Math.min(.5,2.4/Math.sqrt(k)):1.1):0;const ok=orderMove(u,x+Math.cos(a)*r,y+Math.sin(a)*r,false,append);if(!ok)fail++;else if(toLand&&u.cargo&&u.cargo.length){u.land=[x,y];ld++}});
  if(ld)feed('The fleet will land its troops on the nearest beach.','good',null,2500);
  const blk=us.filter(u=>u.blocked).length;us.forEach(u=>u.blocked=0);
  if(blk){const v=cellAt(x,y),o=v>=0?nat(G.provs[v].owner):null;feed(`That is ${o?esc(o.name):'foreign'} territory — moving ${blk>1?blk+' units':'the unit'} to the border. Declare war or get military access (alliance) to go further.`,'warn',null,5000)}
  if(fail)feed(`No route for ${fail} unit(s) — you need military access (allies) or a war with the land's owner.`,'warn',null,3500);sfx('recruit');
  G.moveMark={x,y,t:performance.now()}}
const selUnits=()=>G.units.filter(u=>!u.dead&&G.sel.units.has(u.id)&&u.owner===G.player);
