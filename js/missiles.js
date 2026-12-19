'use strict';
/* ================= NUCLEAR MISSILES (Rise of Nations style) =================
   Missiles are built in cities with a Missile Silo and sit there as markers (☢ + count) until fired.
   Click a marker to select a missile (Shift-click adds one more, double-click takes every missile at that silo),
   then left-click anywhere on enemy land: each click fires one missile, which arcs across the map and detonates.
   Auto-target makes the selected missiles fire by themselves at the most populous enemy cities, one city each.
   A blast (radius ~1.3°) wrecks population, economy and buildings, shreds units, and costs stability everywhere it lands;
   the world turns on whoever fired. Losing the silo city destroys the missiles stored there. */
const NUKE_R=1.3*S;
// radiation trefoil (☢) pictogram for the unit badge, in the same 24×16 box as the other unit icons
UICON.nuke=(()=>{const cx=12,cy=8,r1=2.3,r2=7.4,p=v=>v.toFixed(2);let d=`M${p(cx+1.5)} ${cy}a1.5 1.5 0 1 0 -3 0a1.5 1.5 0 1 0 3 0z`;
  for(const m of [-90,30,150]){const a1=(m-30)*Math.PI/180,a2=(m+30)*Math.PI/180;
    d+=`M${p(cx+r1*Math.cos(a1))} ${p(cy+r1*Math.sin(a1))}L${p(cx+r2*Math.cos(a1))} ${p(cy+r2*Math.sin(a1))}A${r2} ${r2} 0 0 1 ${p(cx+r2*Math.cos(a2))} ${p(cy+r2*Math.sin(a2))}L${p(cx+r1*Math.cos(a2))} ${p(cy+r1*Math.sin(a2))}A${r1} ${r1} 0 0 0 ${p(cx+r1*Math.cos(a1))} ${p(cy+r1*Math.sin(a1))}z`}return d})();
ICONP.nuke=new Path2D(UICON.nuke);
G.msl=G.msl||[];G.msel=G.msel||new Set();G.blasts=G.blasts||[];G.fall=G.fall||[];
const readyAt=c=>G.msl.filter(m=>m.st===0&&m.c===c.id);
function syncNukes(){for(const n of G.nations)n.nukes=0;for(const m of G.msl)if(m.st===0&&nat(m.o))nat(m.o).nukes++}
function addMissile(n,c){G.msl.push({id:G.nextId++,o:n.id,c:c.id,st:0,auto:false});syncNukes();if(isHuman(n.id)){pushP(n.id);try{feed(`${ico('rad')} A nuclear missile is ready at ${esc(c.name)}. Click its missile marker, then click a target.`,'warn',null,6000)}finally{popP()}}}
// a silo city changing hands (or its silo destroyed) loses the missiles stored there
function dropMissilesAt(c){const k=G.msl.filter(m=>m.st===0&&m.c===c.id&&m.o===G.player).length;if(!G.msl.some(m=>m.st===0&&m.c===c.id))return;if(!k)return;G.msl=G.msl.filter(m=>!(m.st===0&&m.c===c.id));for(const id of [...G.msel])if(!G.msl.some(m=>m.id===id))G.msel.delete(id);syncNukes();
  if(k)feed(`${k} nuclear missile${k>1?'s were':' was'} lost at ${esc(c.name)}.`,'warn',null,4000)}
// Who would we hit at (x,y)?
function targetOwner(x,y){const v=cellAt(x,y);if(v>=0)return G.provs[v].owner;const c=cityNear(x,y,NUKE_R);return c?c.owner:-1}
function fireMissile(m,x,y){const o=nat(m.o),own=targetOwner(x,y);if(own<0||!atWar(m.o,own)){toP(m.o,()=>feed('Nuclear missiles can only be fired at land of a country we are at war with.','warn',null,3000));return false}
  const c=G.cities[m.c];x=wrapX(x);const dist=Math.hypot(wrapD(x-c.x),y-c.y);
  Object.assign(m,{st:1,sx:c.x,sy:c.y,tx:x,ty:y,t0:G.t,dur:clamp(dist/(40*S),.7,2.5)});G.msel.delete(m.id);syncNukes();sfx('launch');
  const tc=cityNear(x,y,NUKE_R);toP(m.o,()=>feed(`${ico('rad')} Missile launched from ${esc(c.name)}${tc?` at ${esc(tc.name)}`:''}.`,'war',null,4000));
  for(const h of humans())if(h!==m.o&&(h===own||friendly(h,own)))inCtx(h,()=>feed(`${ico('rad')} <b>${esc(o.name)}</b> launched a nuclear missile${tc?` at <b>${esc(tc.name)}</b>`:''}!`,'war',null,8000));return true}
// AI, the city panel's "Launch nuke" button and the old target mode: nearest ready missile of n at city c
function launchNuke(n,c){if(!c||!atWar(n.id,c.owner))return;let best=null,bd=1e18;for(const m of G.msl){if(m.st||m.o!==n.id)continue;const s=G.cities[m.c],d=wrapD(s.x-c.x)**2+(s.y-c.y)**2;if(d<bd){bd=d;best=m}}if(best)fireMissile(best,c.x,c.y)}
// sim step: missiles in flight land when their time is up
function missileStep(){if(!G.msl.length)return;let hit=false;for(const m of G.msl)if(m.st===1&&G.t>=m.t0+m.dur){m.st=2;nukeImpact(m.o,m.tx,m.ty);hit=true}if(hit)G.msl=G.msl.filter(m=>m.st!==2)}
function nukeImpact(o,x,y){const N=nat(o),hitN=new Map();let main=null,bd=1e18;
  for(const c of G.cities){const d=wrapD(c.x-x)**2+(c.y-y)**2;if(d>NUKE_R*NUKE_R)continue;const k=1-Math.sqrt(d)/NUKE_R;   // 1 at ground zero, 0 at the edge
    const f=.1+.55*k;c.pop*=1-f;c.upop*=1-f;c.econ*=1-(.05+.5*k);c.nuked=G.day;cityDamage(c,15+85*k);
    const silo=c.b.silo;for(const b in c.b)c.b[b]=k>.6?0:Math.max(0,(+c.b[b]||0)-1);if(k>.6)c.queue=[];if(silo&&!c.b.silo)dropMissilesAt(c);
    hitN.set(c.owner,Math.max(hitN.get(c.owner)||0,k));if(d<bd){bd=d;main=c}}
  for(const u of G.units){if(u.dead)continue;const d=wrapD(u.x-x)**2+(u.y-y)**2;if(d>NUKE_R*NUKE_R)continue;const k=1-Math.sqrt(d)/NUKE_R;u.n*=1-(.15+.8*k);if(u.cargo)for(const c of u.cargo)c.n*=1-(.15+.8*k);if(u.n<UNITS[u.t].B*.02)killUnit(u)}pruneUnits();
  for(const [t,k] of hitN){const T=nat(t);if(t!==o)(T.nukedBy=T.nukedBy||{})[o]=G.day;T.stability-=8+14*k;T.warEx=addWarEx(T,6+10*k);if(t!==o)addOp(t,o,-60,-20)}
  N.stability-=6;for(const m of G.nations)if(m.alive&&m.id!==o&&!hitN.has(m.id))addOp(m.id,o,-25,-8);
  G.blasts.push({x,y,t:performance.now()});sfx('nuke');G.mapDirty=true;
  const txt=`${ico('rad')} Nuclear detonation${main?` over <b>${esc(main.name)}</b>`:''}, fired by ${flag(N,'sm')} <b>${esc(N.name)}</b>.`;
  for(const h of humans())inCtx(h,()=>{if(o===h||hitN.has(h))feed(txt,'war',null,12000);else news1(txt,[o,...hitN.keys()],'war',8000)})}
// daily: auto-target missiles fire at the most populous enemy cities not already struck or targeted, one city each
function autoNukes(){const by=new Map();for(const m of G.msl)if(m.st===0&&(m.auto||(!isHuman(m.o)&&m.aiAuto))){if(!by.has(m.o))by.set(m.o,[]);by.get(m.o).push(m)}
  for(const [o,ms] of by){if(!nat(o).atWar)continue;const taken=new Set();for(const m of G.msl)if(m.st===1){const c=cityNear(m.tx,m.ty,.3*S);if(c)taken.add(c.id)}
    const tg=G.cities.filter(c=>atWar(o,c.owner)&&!taken.has(c.id)&&!(G.day-(c.nuked??-999)<60)).sort((a,b)=>b.upop-a.upop);let i=0;for(const m of ms){const c=tg[i++];if(!c)break;fireMissile(m,c.x,c.y)}}}

/* ---- Selection and input ---- */
function missileAt(mx,my){for(const h of G.mhit||[])if(mx>=h.x&&mx<=h.x+h.w&&my>=h.y&&my<=h.y+h.h)return h.c;return null}
function missileClick(c,e){const ms=readyAt(c);if(!ms.length)return;if(!e.shiftKey){G.msel.clear();G.sel.units.clear()}const nx=ms.find(m=>!G.msel.has(m.id));if(nx)G.msel.add(nx.id);sfx('click');renderUnitBar()}
function missileDbl(c){for(const m of readyAt(c))G.msel.add(m.id);renderUnitBar()}
// left-click on the map with missiles selected: fire one of them there
function missileFire(bx,by){const m=G.msl.find(m=>G.msel.has(m.id)&&m.st===0);if(!m){G.msel.clear();return false}if(fireMissile(m,bx,by)){renderUnitBar();return true}return true}
function missileBar(el){const ms=G.msl.filter(m=>G.msel.has(m.id)&&m.st===0);if(!ms.length){G.msel.clear();return false}el.classList.remove('hidden');
  const at=new Map();for(const m of ms)at.set(m.c,(at.get(m.c)||0)+1);const auto=ms.every(m=>m.auto),all=G.msl.filter(m=>m.st===0&&m.o===G.player).length;
  el.innerHTML=`<div class="ugrp"><div class="ug nk">${uicon('nuke',nat(G.player).col)}<b>${ms.length}</b><small>missile${ms.length>1?'s':''}</small></div></div>
  <div class="ust"><small>${[...at].map(([c,k])=>`${k} at ${esc(G.cities[c].name)}`).join(' · ')}</small><small class="mut">Left-click enemy land to fire · each click fires one · blast radius ≈1.3°</small></div>
  <div class="btns">${all>ms.length?`<button data-act="nkall">Select all ${all}</button>`:''}<button class="${auto?'on':''}" data-act="nkauto" data-tip="Missiles fire by themselves at the most populous enemy cities (one city each), as soon as we are at war">Auto-target ${auto?'ON':'OFF'}</button><button data-act="nkclear">×</button></div>`;return true}

/* ---- Drawing ---- */
function drawMissiles(){const z=cam.z,now=performance.now(),pl=G.player;G.mhit=[];
  // destruction meters: a small bar under every damaged city (green → red), like Rise of Nations
  if(z>1.2)for(const c of G.cities){if(!c.dmg)continue;const [sx,sy]=toScr(c.x,c.y);if(sx<-30||sy<-30||sx>W+30||sy>H+30)continue;const f=c.dmg/100,w=22,x=sx-w/2,y=sy+7;
    ctx.fillStyle='rgba(0,0,0,.8)';ctx.fillRect(x-1,y-1,w+2,5);ctx.fillStyle=`hsl(${Math.round(110-110*f)},85%,48%)`;ctx.fillRect(x,y,w*f,3)}
  // stored missiles of every nation (only ours can be selected)
  const at=new Map();for(const m of G.msl)if(m.st===0){const k=m.c;if(!at.has(k))at.set(k,[]);at.get(k).push(m)}
  // drawn like any other unit: the owner's flag badge with a missile pictogram and the count (selected/total when selected)
  const sc=clamp(.62+z*.07,.66,1.1);
  for(const [cid,ms] of at){const c=G.cities[cid],[sx,sy]=toScr(c.x,c.y);if(sx<-60||sy<-60||sx>W+60||sy>H+60)continue;const o=nat(ms[0].o),mine=o.id===pl,ns=ms.filter(m=>G.msel.has(m.id)).length,sel=ns>0;
        // sits just left of the city, beside any garrison stacks (which are laid out to the right)
    const bx=sx-30*sc,by=sy;ctx.save();ctx.translate(bx,by);ctx.scale(sc,sc);
    if(sel){ctx.fillStyle='rgba(255,216,74,.35)';ctx.beginPath();ctx.ellipse(0,2,20,15,0,0,7);ctx.fill()}
    ctx.drawImage(badge(o,'nuke',false,sel,sel?`${ns}/${ms.length}`:`${ms.length}`),-BG_W/2,-BG_T,BG_W,BG_H);
    ctx.restore();
    if(mine)G.mhit.push({c,x:bx-14*sc,y:by-10*sc,w:28*sc,h:32*sc})}
  // aiming: blast circle under the cursor
  if(G.msel.size&&G.mouse){const [mx,my]=G.mouse,r=NUKE_R*z;ctx.setLineDash([6,4]);ctx.strokeStyle='rgba(255,80,60,.9)';ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(mx,my,r,0,7);ctx.stroke();ctx.setLineDash([]);
    ctx.beginPath();ctx.moveTo(mx-8,my);ctx.lineTo(mx+8,my);ctx.moveTo(mx,my-8);ctx.lineTo(mx,my+8);ctx.stroke()}
  // missiles in flight: a ballistic arc, a glowing trail and the warhead
  for(const m of G.msl){if(m.st!==1)continue;const p=clamp((G.t-m.t0)/m.dur,0,1),[ax,ay]=toScr(m.sx,m.sy),bx=ax+wrapD(m.tx-m.sx)*z,by=ay+(m.ty-m.sy)*z;
    const L=Math.hypot(bx-ax,by-ay),cx=(ax+bx)/2,cy=(ay+by)/2-Math.max(40,L*.45),pt=s=>[(1-s)**2*ax+2*(1-s)*s*cx+s*s*bx,(1-s)**2*ay+2*(1-s)*s*cy+s*s*by];
    ctx.setLineDash([4,5]);ctx.strokeStyle='rgba(255,110,70,.6)';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(cx,cy,bx,by);ctx.stroke();ctx.setLineDash([]);
    for(let i=0;i<14;i++){const s0=Math.max(0,p-.18*(i+1)/14),s1=Math.max(0,p-.18*i/14),[x0,y0]=pt(s0),[x1,y1]=pt(s1);ctx.strokeStyle=`rgba(255,${200-i*8},${120-i*6},${.9*(1-i/14)})`;ctx.lineWidth=3.2*(1-i/14)+.6;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke()}
    const [hx,hy]=pt(p),[qx,qy]=pt(Math.max(0,p-.01)),ang=Math.atan2(hy-qy,hx-qx);ctx.save();ctx.translate(hx,hy);ctx.rotate(ang);
    ctx.fillStyle='rgba(255,180,80,.35)';ctx.beginPath();ctx.arc(0,0,7,0,7);ctx.fill();ctx.fillStyle='#eee';ctx.beginPath();ctx.moveTo(7,0);ctx.lineTo(-5,-2.6);ctx.lineTo(-5,2.6);ctx.closePath();ctx.fill();ctx.restore();
    ctx.strokeStyle='rgba(255,60,60,.7)';ctx.lineWidth=1.2;const pr=6+3*Math.sin(now/120);ctx.beginPath();ctx.arc(bx,by,pr,0,7);ctx.stroke()}
  // detonations: flash, fireball, shock ring, then a rising mushroom cloud
  G.blasts=G.blasts.filter(b=>now-b.t<4500);
  for(const b of G.blasts){const t=(now-b.t)/1000,[sx,sy]=toScr(b.x,b.y),R=Math.max(70,NUKE_R*z*1.6);
    if(t<.35){ctx.fillStyle=`rgba(255,255,240,${1-t/.35})`;ctx.fillRect(0,0,W,H)}
    const ring=Math.min(1,t/1.6);ctx.strokeStyle=`rgba(255,240,220,${.8*(1-ring)})`;ctx.lineWidth=3;ctx.beginPath();ctx.arc(sx,sy,R*ring*1.4,0,7);ctx.stroke();
    const fb=Math.min(1,t/.6),fa=Math.max(0,1-Math.max(0,t-1.2)/3.3),fr2=R*.55*fb;const g=ctx.createRadialGradient(sx,sy,0,sx,sy,fr2+1);g.addColorStop(0,`rgba(255,255,200,${fa})`);g.addColorStop(.4,`rgba(255,160,40,${fa*.9})`);g.addColorStop(1,`rgba(120,30,10,0)`);
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(sx,sy,fr2+1,0,7);ctx.fill();
    if(t>.5){const k=Math.min(1,(t-.5)/2.2),h=R*1.05*k,ca=Math.max(0,1-Math.max(0,t-2.6)/1.9),cw=R*.5*(.6+.4*k);
      ctx.fillStyle=`rgba(120,80,60,${.75*ca})`;ctx.fillRect(sx-cw*.18,sy-h,cw*.36,h);
      const g2=ctx.createRadialGradient(sx,sy-h,0,sx,sy-h,cw);g2.addColorStop(0,`rgba(255,170,80,${.95*ca})`);g2.addColorStop(.6,`rgba(150,90,60,${.85*ca})`);g2.addColorStop(1,`rgba(80,60,50,0)`);
      ctx.fillStyle=g2;ctx.beginPath();ctx.ellipse(sx,sy-h,cw,cw*.62,0,0,7);ctx.fill()}}}

/* ---- AI nuclear doctrine ----
   Deterrence first: missiles are for retaliation (when we or someone on our side was nuked) or a last resort when the
   homeland is being overrun. A nuclear-armed enemy is only struck first when nearly everything is lost (mutually assured
   destruction); democracies almost never strike first. Last-resort strikes go after the largest enemy army that is not
   standing on our own land; retaliation goes for the enemy's biggest city. At most one launch every two weeks. */
const NUKE_START={US:6,RU:6,CN:4,GB:2,FR:2,IN:2,PK:2,IL:2,KP:1};
function seedNukes(n){const k=NUKE_START[n.iso2];if(!k)return;const c=G.cities[n.capital];if(!c)return;c.b.silo=1;for(let i=0;i<k;i++)G.msl.push({id:G.nextId++,o:n.id,c:c.id,st:0,auto:false});n.nukes=k}
const hasNukes=i=>G.msl.some(m=>m.o===i&&m.st===0);
function nearestMissile(o,x,y){let best=null,bd=1e18;for(const m of G.msl){if(m.st||m.o!==o)continue;const s=G.cities[m.c],d=wrapD(s.x-x)**2+(s.y-y)**2;if(d<bd){bd=d;best=m}}return best}
function aiNukes(n){if(n.nukes<1||!n.atWar||G.day-(n.nkT??-999)<14)return;
  const mine=new Set(),en=new Set();for(const w of G.wars){const s=sideOf(w,n.id);if(!s)continue;for(const i of w[s])mine.add(i);for(const i of w[OS(s)])en.add(i)}
  const enemies=[...en].map(nat).filter(e=>e&&e.alive);if(!enemies.length)return;
  const left=cityLeft(n.id),dem=n.ideo==='dem',cap=G.cities[n.origCap],capLost=cap&&cap.owner!==n.id;let tgt=null,mode;
  const rev=enemies.find(e=>[...mine].some(i=>{const b=nat(i).nukedBy;return b&&b[e.id]!=null&&G.day-b[e.id]<60}));
  if(rev&&rnd()<(dem?.45:.6)){tgt=rev;mode='value'}
  else{const desperate=dem?left<.35:(left<.5+n.ai.agg*.2||(capLost&&left<.7));if(!desperate)return;
    const pool=enemies.filter(e=>!hasNukes(e.id)||left<.3);if(!pool.length||rnd()>(dem?.15:.25+n.ai.agg*.3))return;tgt=pool;mode='force'}
  let x=null,y=null;
  if(mode==='force'){const ids=new Set(tgt.map(e=>e.id)),us=G.units.filter(u=>!u.dead&&ids.has(u.owner)&&!u.sea);let bv=0;
    for(const u of us){const v=cellAt(u.x,u.y);if(v<0||G.provs[v].core===n.id||!atWar(n.id,targetOwner(u.x,u.y)))continue;let s=0;
      for(const e of us)if(wrapD(e.x-u.x)**2+(e.y-u.y)**2<NUKE_R*NUKE_R*.5)s+=UNITS[e.t].pw*e.n/UNITS[e.t].B;if(s>bv){bv=s;x=u.x;y=u.y}}
    if(bv<6){const c=G.cities.filter(c=>ids.has(c.owner)&&c.core!==n.id&&!(G.day-(c.nuked??-999)<60)).sort((a,b)=>(b.b.base-a.b.base)||(b.upop-a.upop))[0];if(c){x=c.x;y=c.y}}}
  else{const c=G.cities.filter(c=>c.owner===tgt.id&&c.core===tgt.id&&!(G.day-(c.nuked??-999)<60)).sort((a,b)=>b.upop-a.upop)[0];if(c){x=c.x;y=c.y}}
  if(x==null)return;const m=nearestMissile(n.id,x,y);if(m&&fireMissile(m,x,y))n.nkT=G.day}
