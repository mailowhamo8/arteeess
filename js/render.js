'use strict';
/* ================= RENDER =================
   Provinces and cities are drawn to an offscreen canvas only when something changes (pan, zoom, conquest).
   Units, battles, occupation bars and the selection box are drawn every frame on top. */
const FONT='Arial,Helvetica,sans-serif';
const cv=$('#map'),ctx=cv.getContext('2d'),mapCv=document.createElement('canvas'),mctx=mapCv.getContext('2d');
let W=innerWidth,H=innerHeight,dpr=1;const cam={x:0,y:0,z:.4};
const hatchCv=document.createElement('canvas');hatchCv.width=hatchCv.height=8;{const h=hatchCv.getContext('2d');h.strokeStyle='rgba(0,0,0,.45)';h.lineWidth=2;h.beginPath();h.moveTo(0,8);h.lineTo(8,0);h.stroke()}
const hatch=mctx.createPattern(hatchCv,'repeat');
const ICONP={};for(const t of UT)ICONP[t]=new Path2D(UICON[t]);
function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(2,devicePixelRatio||1);for(const c of [cv,mapCv]){c.width=W*dpr;c.height=H*dpr}G.mapDirty=true}
// The map wraps east-west: every point is drawn at the copy nearest the middle of the screen
const toBase=(x,y)=>[wrapX((x-cam.x)/cam.z),(y-cam.y)/cam.z];
function toScr(x,y){const ww=WORLD*cam.z;let sx=x*cam.z+cam.x;sx-=Math.floor((sx-(W/2-ww/2))/ww)*ww;return[sx,y*cam.z+cam.y]}
const minZoom=()=>Math.max(.28,W/WORLD*1.02);
// keep the camera's centre inside one world width so numbers never drift
function normCam(){const ww=WORLD*cam.z,cx=(W/2-cam.x)/cam.z;if(cx<0)cam.x-=ww;else if(cx>=WORLD)cam.x+=ww;else return;RC.shift=(RC.shift||0)+(cx<0?-ww:ww)/cam.z*RC.z}
// While zooming or panning, the last map picture is stretched/moved to fit (cheap); a full redraw follows once the camera rests.
const RC={x:0,y:0,z:1,shift:0};
function camMoved(){G.camT=performance.now()}
function viewBox(){return[(0-cam.x)/cam.z,(0-cam.y)/cam.z,(W-cam.x)/cam.z,(H-cam.y)/cam.z]}
// world copies (-1, 0, +1) that overlap the screen, with the view box shifted into each copy
function worldCopies(){const v=viewBox(),out=[];for(const k of [-1,0,1]){const ox=k*WORLD,vk=[v[0]-ox,v[1],v[2]-ox,v[3]];if(vk[2]<-200||vk[0]>WORLD+200)continue;out.push([ox,vk])}return out}
const inter=(b,v)=>!(b[2]<v[0]||b[0]>v[2]||b[3]<v[1]||b[1]>v[3]);
function centerOn(x,y,z){if(z)cam.z=Math.max(minZoom(),z);cam.x=W/2-wrapX(x)*cam.z;cam.y=H/2-y*cam.z;G.mapDirty=true}

/* City size tiers (by real city population): tiny circle, circle, big circle, square (1M+), big square (5M+), huge square (10M+) */
const cityTier=c=>c.upop>=1e7?5:c.upop>=5e6?4:c.upop>=1e6?3:c.upop>=3e5?2:c.upop>=1e5?1:0;
const TIER_NAME=['Town','Small city','City','Large city (1M+)','Huge city (5M+)','Megacity (10M+)'];
const TIER_SZ=[2.8,3.7,4.8,5.6,7,8.8],TIER_MINZ=[2.3,1.4,.8,0,0,0];
const cityScale=()=>clamp(.8+cam.z*.1,.85,1.8);
const cityVis=(ct,z)=>z>=TIER_MINZ[cityTier(ct)]||nat(ct.owner).capital===ct.id||G.sel.city===ct.id||G.sel.cities.has(ct.id);

function provColor(p){const o=nat(p.owner),pl=G.player;switch(G.mapMode){
  case'ideo':return IDEO[o.ideo].c;case'res':{let r=null;for(const id of p.cities){const c=G.cities[id];if(c.res){r=c.res.t;break}}return r?RINFO[r].c:'#39404c'}case'stab':return`hsl(${o.stability*1.2},55%,42%)`;
  case'rel':{if(pl<0)return o.col;if(o.id===pl)return'#3fae5a';if(atWar(pl,o.id))return'#c63b3b';if(o.overlord===pl)return'#9a6be0';if(friendly(pl,o.id))return'#3f7fd6';const v=op(o.id,pl);return v>=0?`hsl(120,${v*.6}%,36%)`:`hsl(0,${-v*.6}%,38%)`}
  default:return o.col}}
// One outline per country (union of its province shapes), rebuilt when borders change
/* Province edges, classified once at load: for every edge of every province, which province lies across it (-1 = coast,
   or a gap too wide to be a seam). Provinces of one country rarely meet exactly (hairline gaps and overlaps), so an edge
   counts as shared when another province's edge runs within 0.06° of its midpoint. Then only real borders are drawn. */
function buildEdges(){if(G.edges)return G.edges;const T=.6,T2=T*T,grid=new Map(),sg=[];
  WDATA.p.forEach((d,pid)=>{for(const r of d.r){let lx=0,ly=0,px=0,py=0,fx=0,fy=0;for(let i=0;i<r.length;i+=2){lx+=r[i];ly+=r[i+1];const x=(lx/100+180)*S,y=(90-ly/100)*S;if(i)sg.push(pid,px,py,x,y);else{fx=x;fy=y}px=x;py=y}if(px!==fx||py!==fy)sg.push(pid,px,py,fx,fy)}});
  const n=sg.length/5,nb=new Int32Array(n).fill(-1);
  for(let k=0;k<n;k++){const o=k*5,x0=Math.floor(Math.min(sg[o+1],sg[o+3])),x1=Math.floor(Math.max(sg[o+1],sg[o+3])),y0=Math.floor(Math.min(sg[o+2],sg[o+4])),y1=Math.floor(Math.max(sg[o+2],sg[o+4]));
    if((x1-x0+1)*(y1-y0+1)>400)continue;for(let gx=x0;gx<=x1;gx++)for(let gy=y0;gy<=y1;gy++){const key=gx*4096+gy;let a=grid.get(key);if(!a)grid.set(key,a=[]);a.push(k)}}
  for(let k=0;k<n;k++){const o=k*5,pid=sg[o],mx=(sg[o+1]+sg[o+3])/2,my=(sg[o+2]+sg[o+4])/2;let bd=T2,b=-1;
    for(let gx=Math.floor(mx-T);gx<=Math.floor(mx+T);gx++)for(let gy=Math.floor(my-T);gy<=Math.floor(my+T);gy++){const a=grid.get(gx*4096+gy);if(!a)continue;
      for(const j of a){const q=j*5;if(sg[q]===pid)continue;const ax=sg[q+1],ay=sg[q+2],dx=sg[q+3]-ax,dy=sg[q+4]-ay,l=dx*dx+dy*dy;let t=l?((mx-ax)*dx+(my-ay)*dy)/l:0;t=t<0?0:t>1?1:t;const ex=ax+t*dx-mx,ey=ay+t*dy-my,dd=ex*ex+ey*ey;if(dd<bd){bd=dd;b=sg[q]}}}
    nb[k]=b}
  const first=new Int32Array(G.provs.length+1);for(let k=0;k<n;k++)first[sg[k*5]+1]=k+1;for(let i=1;i<first.length;i++)if(first[i]<first[i-1])first[i]=first[i-1];
  return G.edges={sg,nb,first}}
// per province: bP = border with another country (drawn once, from the lower owner id), cP = coast, sP = seams inside a country
function edgePaths(){if(G.ebd)return;const {sg,nb,first}=buildEdges();
  for(const p of G.provs){const bP=new Path2D(),cP=new Path2D(),sP=new Path2D(),last=[null,null,null],P=[bP,cP,sP];const k0=p.id?first[p.id]:0;
    for(let k=k0;k<first[p.id+1];k++){const o=k*5,q=nb[k]>=0?G.provs[nb[k]]:null;const t=!q?1:q.owner===p.owner?2:(q.owner<0||p.owner<q.owner)?0:-1;if(t<0)continue;
      const L=last[t],path=P[t];if(!L||L[0]!==sg[o+1]||L[1]!==sg[o+2])path.moveTo(sg[o+1],sg[o+2]);path.lineTo(sg[o+3],sg[o+4]);last[t]=[sg[o+3],sg[o+4]]}
    p.bP=bP;p.cP=cP;p.sP=sP}
  // seams batched per country (one stroke each), with the country's bounding box for culling
  const m=new Map();for(const p of G.provs){if(p.owner<0)continue;let b=m.get(p.owner);if(!b)m.set(p.owner,b={p0:p,path:new Path2D(),bb:[1e9,1e9,-1e9,-1e9]});b.path.addPath(p.sP);for(let i=0;i<2;i++){b.bb[i]=Math.min(b.bb[i],p.bb[i]);b.bb[i+2]=Math.max(b.bb[i+2],p.bb[i+2])}}
  G.seams=[...m.values()];G.ebd=true}function selProvs(){const s=new Set();for(const id of G.sel.cities)s.add(G.cities[id].prov);if(G.sel.city!=null)s.add(G.cities[G.sel.city].prov);return s}
function renderMapLayer(){G.mapDirty=false;G.camT=0;RC.x=cam.x;RC.y=cam.y;RC.z=cam.z;RC.shift=0;const c=mctx,z=cam.z;c.setTransform(1,0,0,1,0,0);c.fillStyle='#173352';c.fillRect(0,0,mapCv.width,mapCv.height);
  try{hatch.setTransform(new DOMMatrix().scale(1/z))}catch(e){}const seln=G.sel.nation,allVis=[];
  for(const [ox,v] of worldCopies()){const vis=[];
  c.setTransform(dpr*z,0,0,dpr*z,dpr*(cam.x+ox*z),dpr*cam.y);c.strokeStyle='rgba(255,255,255,.05)';c.lineWidth=1/z;c.beginPath();
  for(let lo=-180;lo<180;lo+=15){c.moveTo((lo+180)*S,0);c.lineTo((lo+180)*S,180*S)}for(let la=-75;la<=90;la+=15){c.moveTo(0,(90-la)*S);c.lineTo(WORLD,(90-la)*S)}c.stroke();
  c.lineWidth=.8/z;
  for(const p of G.provs){if(p.owner<0||!inter(p.bb,v))continue;vis.push(p);const col=p._col=provColor(p);c.fillStyle=col;c.strokeStyle=col;c.fill(p.path,'evenodd');c.stroke(p.path)}
  // seams inside a country (hairline gaps between its provinces in the map data) painted over in the province's colour
  edgePaths();c.lineWidth=1.6/z;
  // (only when zoomed in: further out the gaps are under a pixel and the fills' own outline already hides them)
  if(z<1.5);else if(G.mapMode!=='res'){for(const b of G.seams)if(inter(b.bb,v)){c.strokeStyle=provColor(b.p0);c.stroke(b.path)}}else for(const p of vis){c.strokeStyle=p._col;c.stroke(p.sP)}
  for(const p of vis){if(p.occ||p.owner!==p.core){c.fillStyle=hatch;c.fill(p.path,'evenodd')}
    if(seln!=null&&p.owner===seln){c.fillStyle='rgba(255,255,255,.15)';c.fill(p.path,'evenodd')}}
  // Country borders only (as in Rise of Nations): province lines stay hidden unless a province is selected
  c.strokeStyle=z>2?'rgba(0,0,0,.72)':z>1?'rgba(0,0,0,.6)':'rgba(0,0,0,.45)';c.lineWidth=(z>2?1.6:z>1?1.3:1)/z;c.lineJoin='round';for(const p of vis)c.stroke(p.bP);
  c.lineWidth=(z>2?1.1:.8)/z;for(const p of vis)c.stroke(p.cP);
  // Land held inside a province by someone else is drawn like a small province of the holder: one smooth outline per
  // holder with a border line round it. Where it meets a neighbouring province the holder also owns, it spills over the
  // province edge so the old border line there disappears, as if the two had merged.
  const pbw=(z>2?1.6:z>1?1.3:1)/z,pbc=z>2?'rgba(0,0,0,.72)':z>1?'rgba(0,0,0,.6)':'rgba(0,0,0,.45)';
  for(const p of vis){if(!p.cities.some(id=>G.cities[id].owner!==p.owner))continue;const pl=provPatches(p);if(!pl.length)continue;
    for(const x of pl){const cl=new Path2D();cl.addPath(p.path);for(const e of p.nb){if(e.sea)continue;const q=G.provs[e.to];if(q.owner===x.o&&!!q.occ===x.occ)cl.addPath(q.path)}
      c.save();c.clip(cl);c.fillStyle=G.mapMode==='pol'?nat(x.o).col:'rgba(0,0,0,.35)';c.fill(x.path);if(x.occ){c.fillStyle=hatch;c.fill(x.path)}c.restore()}
    c.save();c.clip(p.path,'evenodd');c.strokeStyle=pbc;c.lineWidth=pbw;c.lineJoin='round';
    // outline only where the patch meets land of a different holder (not along neighbours it has merged with)
    for(const x of pl){c.save();for(const e of p.nb){if(e.sea)continue;const q=G.provs[e.to];if(q.owner===x.o&&!!q.occ===x.occ){const o=new Path2D();o.rect(-WORLD,-50,WORLD*3,180*S+100);o.addPath(q.path);c.clip(o,'evenodd')}}c.stroke(x.path);c.restore()}
    c.restore()}  const sp=selProvs();if(sp.size){c.strokeStyle='#fff';c.lineWidth=2.2/z;for(const id of sp){const p=G.provs[id];if(inter(p.bb,v))c.stroke(p.path)}}
  // lakes on top: open water with a soft shoreline, hiding the province lines that run across them
  c.fillStyle='#173352';c.strokeStyle='rgba(0,0,0,.45)';c.lineWidth=.9/z;for(const l of G.lakes){if(!inter(l.bb,v))continue;c.fill(l.path,'evenodd');c.stroke(l.path)}
  allVis.push(...vis)}
  const vis=allVis;c.setTransform(dpr,0,0,dpr,0,0);
  // province names when zoomed in
  if(z>=4.5){c.font=`italic 10px ${FONT}`;c.textAlign='center';c.fillStyle='rgba(255,255,255,.5)';for(const p of vis){if(p.area*z*z<900)continue;const [sx,sy]=toScr(p.lab[0],p.lab[1]);c.fillText(p.name.toUpperCase(),sx,sy+16)}}
  // cities
  // Names are not drawn here: they appear when hovering (see drawFrame). Capitals get a white star on top of their marker.
  const ms=cityScale(),selC=new Set(G.sel.cities);if(G.sel.city!=null)selC.add(G.sel.city);const caps=[];
  for(const ct of G.cities){if(!cityVis(ct,z))continue;const t=cityTier(ct),isC=nat(ct.owner).capital===ct.id;
    const [sx,sy]=toScr(ct.x,ct.y);if(sx<-30||sy<-30||sx>W+30||sy>H+30)continue;const s=TIER_SZ[t]*ms,occ=!!ct.occ;
    // Neon look: a soft halo in the holder's bright colour, then the bright marker with a dark rim (white rim = occupied)
    const nc=neonCol(nat(ct.owner)),sq=t>=3||isC,q=isC?Math.max(s,5.6*ms):s;
    c.fillStyle=nc[1];if(sq)c.fillRect(sx-q-2.5,sy-q-2.5,2*q+5,2*q+5);else{c.beginPath();c.arc(sx,sy,s+2.5,0,7);c.fill()}
    c.lineWidth=occ?2:1.3;c.strokeStyle=occ?'#fff':'rgba(0,0,0,.85)';c.fillStyle=nc[0];
    if(sq){c.fillRect(sx-q,sy-q,2*q,2*q);c.strokeRect(sx-q,sy-q,2*q,2*q)}
    else{c.beginPath();c.arc(sx,sy,s,0,7);c.fill();c.stroke()}
    const capR=isC?q*1.5:0;if(isC)caps.push([sx,sy-q-2.5-capR*.85,capR]);   // the capital star sits above the city
    if(selC.has(ct.id)){c.strokeStyle='#ffd84a';c.lineWidth=2;c.beginPath();c.arc(sx,sy,s+5,0,7);c.stroke()}
    if(ct.res&&(z>3||G.mapMode==='res')){const R=RINFO[ct.res.t],im=icoImg(R.i,resCol(ct.res.t)),y=sy-s-11-(isC?capR*2:0);c.fillStyle='rgba(0,0,0,.75)';c.fillRect(sx-7,y-7,14,14);if(im.complete)c.drawImage(im,sx-6,y-6,12,12)}}
  for(const [sx,sy,s] of caps){star(c,sx,sy,s);c.fillStyle='#fff';c.fill();c.lineWidth=1.2;c.strokeStyle='#000';c.stroke()}
  if(z<4){c.textAlign='center';for(const n of G.nations){if(!n.alive||!n.lab)continue;const px=Math.min(36,Math.sqrt(n.lab.a)*1.25*z);if(px<8)continue;const [sx,sy]=toScr(n.lab.x,n.lab.y);if(sx<-300||sx>W+300||sy<-50||sy>H+50)continue;
    c.font=`bold ${px}px ${FONT}`;c.lineWidth=Math.max(2,px/6);c.strokeStyle='rgba(0,0,0,.55)';const t=n.name.toUpperCase();c.strokeText(t,sx,sy);c.fillStyle='rgba(255,255,255,.85)';c.fillText(t,sx,sy)}}}
// Bright "neon" version of a nation's colour for city markers: [marker, halo]
const NEON=new Map();
function neonCol(n){const k=n.hsl.join();let v=NEON.get(k);if(!v){const [h,s]=n.hsl,S2=Math.min(100,s+40),L=Math.max(58,Math.min(70,n.hsl[2]+24));v=[`hsl(${h},${S2}%,${L}%)`,`hsla(${h},100%,${L}%,.35)`];NEON.set(k,v)}return v}
function star(c,x,y,r){c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr2=i%2?r*.45:r;c.lineTo(x+Math.cos(a)*rr2,y+Math.sin(a)*rr2)}c.closePath()}

/* ---- Units ---- */
// Nation flags for unit badges (same images the UI uses, so the browser cache serves them); null until loaded
const FLAGIMG=new Map();
function flagImg(n){if(!n.iso2)return null;let im=FLAGIMG.get(n.iso2);if(!im){im=new Image();im.src=`https://flagcdn.com/w80/${n.iso2.toLowerCase()}.png`;FLAGIMG.set(n.iso2,im)}return im.complete&&im.naturalWidth?im:null}
// Badge (flag, frame, icon, number) drawn once into a small picture and reused every frame
const BADGE=new Map(),BG_W=48,BG_H=36,BG_T=12,BG_R=2.5;
function badge(o,t,flip,sel,txt){const fi=flagImg(o),key=o.id+'|'+t+'|'+(flip?1:0)+(sel?1:0)+(fi?fi._k:0)+'|'+txt;let b=BADGE.get(key);if(b)return b;
  if(BADGE.size>4000)BADGE.clear();b=document.createElement('canvas');b.width=BG_W*BG_R;b.height=BG_H*BG_R;const c=b.getContext('2d');c.scale(BG_R,BG_R);c.translate(BG_W/2,BG_T);
  if(fi){c.drawImage(fi,-13,-9,26,18);c.fillStyle='rgba(0,0,0,.3)';c.fillRect(-13,-9,26,18)}else{c.fillStyle=o.col;c.fillRect(-13,-9,26,18)}c.lineWidth=sel?2.4:1.4;c.strokeStyle=sel?'#ffd84a':'#000';c.strokeRect(-13,-9,26,18);
  c.save();c.translate(-12,-8);if(flip){c.translate(24,0);c.scale(-1,1)}c.lineWidth=1.6;c.strokeStyle='rgba(0,0,0,.65)';c.stroke(ICONP[t]);c.fillStyle='#fff';c.fill(ICONP[t]);c.restore();
  c.font=`bold 10px ${FONT}`;c.textAlign='center';const tw=c.measureText(txt).width;c.fillStyle='rgba(0,0,0,.85)';c.fillRect(-tw/2-3,10,tw+6,12);c.fillStyle='#fff';c.fillText(txt,0,19.5);
  BADGE.set(key,b);return b}
function drawUnit(u,sx,sy,sc,sel){const o=nat(u.owner),U=UNITS[u.t];ctx.save();ctx.translate(sx,sy);ctx.scale(sc,sc);
  if(u.sea&&!U.air&&!U.naval){ctx.fillStyle='#6b5134';ctx.beginPath();ctx.moveTo(-16,6);ctx.lineTo(16,6);ctx.lineTo(11,12);ctx.lineTo(-11,12);ctx.closePath();ctx.fill()}
  if(sel){ctx.fillStyle='rgba(255,216,74,.35)';ctx.beginPath();ctx.ellipse(0,2,20,15,0,0,7);ctx.fill()}
  ctx.drawImage(badge(o,u.t,u.face<0,sel,fmtN(u.n)),-BG_W/2,-BG_T,BG_W,BG_H);
  if(u.eng!=null){ctx.fillStyle='#ff4d4d';ctx.beginPath();ctx.arc(13,-9,4,0,7);ctx.fill()}
  if(u.auto||u.strike){ctx.fillStyle='#000';ctx.fillRect(-17,-11,9,9);ctx.fillStyle='#ffd84a';ctx.font=`bold 8px ${FONT}`;ctx.fillText('A',-12.5,-3.6)}
  if(u.cargo&&u.cargo.length){const m=fmtN(u.cargo.reduce((s,c)=>s+unitMen(c),0));ctx.font=`bold 8px ${FONT}`;const tw=ctx.measureText(m).width;ctx.fillStyle='#ffd84a';ctx.fillRect(-13,-20,tw+12,10);ctx.fillStyle='#000';ctx.save();ctx.translate(-13,-20);ctx.scale(.42,.6);ctx.fill(ICONP.inf);ctx.restore();ctx.textAlign='left';ctx.fillText(m,-3,-12)}
  if(u.landT&&G.t<u.landT){ctx.strokeStyle='#ffd84a';ctx.setLineDash([3,2]);ctx.lineWidth=1.5;ctx.strokeRect(-15,-11,30,22);ctx.setLineDash([])}
  ctx.restore()}
function drawFrame(){ctx.setTransform(1,0,0,1,0,0);
  if(cam.x===RC.x&&cam.y===RC.y&&cam.z===RC.z)ctx.drawImage(mapCv,0,0);
  else{const k=cam.z/RC.z;ctx.fillStyle='#173352';ctx.fillRect(0,0,cv.width,cv.height);ctx.setTransform(k,0,0,k,dpr*(cam.x-(RC.x+RC.shift)*k),dpr*(cam.y-RC.y*k));ctx.drawImage(mapCv,0,0);ctx.setTransform(1,0,0,1,0,0)}ctx.setTransform(dpr,0,0,dpr,0,0);G.hitA=[];const z=cam.z,sel=G.sel.units,pl=G.player;
  const sc=clamp(.62+z*.07,.66,1.1),stack=new Map(),now=performance.now();
  // occupation progress
  for(const c of G.capSet){if(!c.cp)continue;const [sx,sy]=toScr(c.x,c.y);if(sx<-40||sy<-40||sx>W+40||sy>H+40)continue;ctx.fillStyle='#000';ctx.fillRect(sx-18,sy+9,36,6);ctx.fillStyle=nat(c.cp.by).col;ctx.fillRect(sx-17,sy+10,34*clamp(c.cp.p,0,1),4)}
  // Construction / training rings around cities (only when zoomed in): yellow = building, white = unit
  if(z>=2.2){const ms=cityScale(),fr=clamp(G.t-G.day,0,1);ctx.lineCap='round';
    for(const c of G.cities){const q=c.queue[0];if(!q||c.cp)continue;const [sx,sy]=toScr(c.x,c.y);if(sx<-20||sy<-20||sx>W+20||sy>H+20)continue;
      const t=cityTier(c),r=Math.max(TIER_SZ[t]*ms,nat(c.owner).capital===c.id?5.6*ms:0)*(t>=3||nat(c.owner).capital===c.id?1.42:1)+5,p=clamp((q.tot-q.d+fr)/q.tot,0,1);
      ctx.lineWidth=3.5;ctx.strokeStyle='rgba(0,0,0,.55)';ctx.beginPath();ctx.arc(sx,sy,r,0,7);ctx.stroke();
      ctx.lineWidth=2.4;ctx.strokeStyle=q.k==='b'?'#ffd84a':'#fff';ctx.beginPath();ctx.arc(sx,sy,r,-Math.PI/2,-Math.PI/2+p*Math.PI*2);ctx.stroke()
      if(c.queue.length>1){ctx.font=`bold 9px ${FONT}`;ctx.textAlign='left';ctx.lineWidth=2.5;ctx.strokeStyle='#000';const s2='+'+(c.queue.length-1);ctx.strokeText(s2,sx+r+2,sy-r+4);ctx.fillStyle='#fff';ctx.fillText(s2,sx+r+2,sy-r+4)}}
    ctx.lineCap='butt'}
  drawPeaceSel();
  const draw=[];
  for(const u of G.units){if(u.dead)continue;const own=u.owner===pl;if(z<.8&&!own&&!(pl>=0&&atWar(pl,u.owner)))continue;
    if(u.t==='sub'&&!own&&!friendly(pl,u.owner)&&!u.seen)continue;
    const [sx,sy]=toScr(u.x,u.y);if(sx<-60||sy<-60||sx>W+60||sy>H+60)continue;draw.push([u,sx,sy])}
  // Stacks standing on top of each other are laid out in a row (then further rows) so each stays readable
  draw.sort((a,b)=>a[2]-b[2]||a[1]-b[1]);const bw=28*sc,bh=34*sc,placed=[];
  const PG=new Map(),pk=(x,y)=>Math.floor(x/bw)*4096+Math.floor(y/bh),
    near=(x,y)=>{const gx=Math.floor(x/bw),gy=Math.floor(y/bh);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=PG.get((gx+i)*4096+gy+j);if(l)for(const p of l)if(Math.abs(p[0]-x)<bw&&Math.abs(p[1]-y)<bh)return p}return null};
  for(const d of draw){let [u,x,y]=d;if(u.path.length)continue;for(let tries=0;tries<12;tries++){const hit=near(x,y);if(!hit)break;x=hit[0]+bw;if(x-d[1]>bw*4){x=d[1];y=hit[1]+bh}}d[1]=x;d[2]=y;const k=pk(x,y);(PG.get(k)||PG.set(k,[]).get(k)).push([x,y])}
  // battle tracers
  for(const [u,sx,sy] of draw){if(u.eng==null)continue;const e=unitById(u.eng);if(!e)continue;const [ex,ey]=toScr(e.x,e.y);if(Math.abs(ex-sx)>W)continue;
    ctx.strokeStyle=`rgba(255,${120+((now/90+u.id*7)%120)|0},60,${.35+.4*Math.abs(Math.sin(now/140+u.id))})`;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(ex,ey);ctx.stroke()}
  // paths of selected units
  ctx.setLineDash([5,4]);ctx.lineWidth=1.6;
  const half=WORLD*z/2;
  for(const [u,sx,sy] of draw){if(!sel.has(u.id)||!u.path.length)continue;ctx.strokeStyle=u.auto?'rgba(255,216,74,.8)':'rgba(255,255,255,.85)';ctx.beginPath();ctx.moveTo(sx,sy);let lx=sx;
    for(const p of u.path){const [px,py]=toScr(p[0],p[1]);if(Math.abs(px-lx)>half)ctx.moveTo(px,py);else ctx.lineTo(px,py);lx=px}ctx.stroke();
    // numbered waypoints (Shift+right-click) and the final destination
    const wp=u.wps&&u.wps.length?u.wps:[u.path[u.path.length-1]];ctx.setLineDash([]);
    wp.forEach((p,i)=>{const [px,py]=toScr(p[0],p[1]);ctx.beginPath();ctx.arc(px,py,4,0,7);ctx.stroke();if(wp.length>1){ctx.font=`bold 9px ${FONT}`;ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(i+1,px,py-7)}});ctx.setLineDash([5,4])}
  ctx.setLineDash([]);
  // combat: a pulsing yellow bubble of gunfire around every unit that is fighting or being shot at (as in Rise of Nations)
  for(const [u,sx,sy] of draw){if(u.eng==null&&!(u.hitT>G.t-.2))continue;const ph=(now/700+u.id*.37)%1,r0=24*sc;
    const g=ctx.createRadialGradient(sx,sy+2,0,sx,sy+2,r0*1.35);g.addColorStop(0,'rgba(255,214,60,.42)');g.addColorStop(.6,'rgba(255,190,40,.2)');g.addColorStop(1,'rgba(255,170,30,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(sx,sy+2,r0*1.35,0,7);ctx.fill();
    ctx.strokeStyle=`rgba(255,220,80,${.7*(1-ph)})`;ctx.lineWidth=2;ctx.beginPath();ctx.arc(sx,sy+2,r0*(.6+ph*.8),0,7);ctx.stroke();
    ctx.fillStyle='#fff3b0';for(let i=0;i<3;i++){const k=Math.floor(now/110)+i*7+u.id;if((k*2654435761>>>0)%3)continue;const a=(k*1.7)%6.28,d=r0*(.45+((k*.13)%.5));ctx.fillRect(sx+Math.cos(a)*d-1.2,sy+2+Math.sin(a)*d-1.2,2.4,2.4)}}
  for(const [u,sx,sy] of draw){const s=sel.has(u.id);drawUnit(u,sx,sy,sc,s);if(u.owner===pl)G.hitA.push({u,x:sx-13*sc,y:sy-9*sc,w:26*sc,h:31*sc})}
  if(G.hoverCity!=null)drawCityName(G.cities[G.hoverCity]);if(G.sel.city!=null&&G.sel.city!==G.hoverCity)drawCityName(G.cities[G.sel.city]);
  if(G.box){const b=G.box;ctx.fillStyle=b.city?'rgba(90,220,255,.12)':'rgba(255,216,74,.12)';ctx.strokeStyle=b.city?'#5adcff':'#ffd84a';ctx.lineWidth=1;const x=Math.min(b.x0,b.x1),y=Math.min(b.y0,b.y1),w=Math.abs(b.x1-b.x0),h=Math.abs(b.y1-b.y0);ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h)}
  drawMissiles();
  if(G.flash){const t=(now-G.flash.t)/1500;if(t>1)G.flash=null;else{const [sx,sy]=toScr(G.flash.x,G.flash.y);ctx.fillStyle=`rgba(255,255,255,${1-t})`;ctx.beginPath();ctx.arc(sx,sy,20+t*120,0,7);ctx.fill()}}}
// City under the cursor: a city marker within reach, else the largest city of the province clicked
// Generous hit area: the nearest visible marker within its drawn size + 8px. markerOnly skips the province fallback.
function cityMarkerAt(bx,by,pad=8){const z=cam.z,ms=cityScale();const c=cityNear(bx,by,(TIER_SZ[5]*ms+8)/z,ct=>cityVis(ct,z));if(!c)return null;
  const r=(Math.max(TIER_SZ[cityTier(c)]*ms,nat(c.owner).capital===c.id?5.6*ms:0)+pad)/z;return(c.x-bx)**2+(c.y-by)**2<=r*r?c:null}
function cityAt(bx,by,markerOnly){const near=cityMarkerAt(bx,by,markerOnly?2:8);if(near||markerOnly)return near;const p=provAt(bx,by);return p&&p.main>=0?G.cities[p.main]:null}
// Name label for the hovered (and selected) city, drawn on the overlay
function drawCityName(ct){const [sx,sy]=toScr(ct.x,ct.y),t=cityTier(ct),isC=nat(ct.owner).capital===ct.id,s=Math.max(TIER_SZ[t]*cityScale(),isC?5.6*cityScale():0);
  ctx.font=`bold ${t>=3||isC?13:12}px ${FONT}`;ctx.textAlign='left';ctx.lineWidth=3.5;ctx.strokeStyle='rgba(0,0,0,.9)';ctx.strokeText(ct.name,sx+s+4,sy+4);ctx.fillStyle='#fff';ctx.fillText(ct.name,sx+s+4,sy+4);
  ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(sx,sy,s+3.5,0,7);ctx.stroke()}
function unitAt(x,y){for(let i=(G.hitA||[]).length-1;i>=0;i--){const h=G.hitA[i];if(x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h)return h.u}return null}
