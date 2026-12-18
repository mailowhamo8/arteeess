'use strict';
/* ================= TILES =================
   Big provinces / states are cut into tiles (territorial claim areas). Each tile grows outward over the
   0.25° grid from one of the province's larger cities, so every tile holds at least one city.
   Tiny provinces stay a single tile. The bigger the province, the more tiles it gets (but each is a smaller
   share of it): k ≈ √(area / 6,000 km²), at most 30.
   A tile counts as held by a nation once every city in it is held by that nation; the province flips once every tile has. */
const TILE_KM2=6000,TILE_MIN_KM2=12000,TILE_MAX=30;
function buildTiles(){const {w,h,p}=NAV,P=G.provs,N=w*h;G.tiles=[];const TG=new Int32Array(N).fill(-1);NAV.tile=TG;
  const cells=P.map(()=>[]);for(let i=0;i<N;i++){const a=p[i];if(a>=0)cells[a].push(i)}
  const cellOf=(x,y)=>{const c=GX(x),r=GY(y);return c<0||r<0||c>=w||r>=h?-1:r*w+c};
  const D4=[1,-1,w,-w];
  for(const pr of P){pr.tiles=[];const cl=cells[pr.id],nC=cl.length;
    const lat=90-((pr.bb[1]+pr.bb[3])/2)/S,km2=nC*(27.8*27.8)*Math.max(.15,Math.cos(lat*Math.PI/180));
    let k=km2<TILE_MIN_KM2?1:Math.min(TILE_MAX,Math.round(Math.sqrt(km2/TILE_KM2)));k=Math.max(1,Math.min(k,pr.cities.length,Math.floor(nC/3)||1));
    const mk=seedCity=>{const t={id:G.tiles.length,prov:pr.id,cities:[],seed:seedCity,n:0,path:null};G.tiles.push(t);pr.tiles.push(t.id);return t};
    if(k<=1){const t=mk(pr.main>=0?pr.main:pr.cities[0]);for(const i of cl)TG[i]=t.id;t.n=nC;for(const id of pr.cities){t.cities.push(id);G.cities[id].tile=t.id}continue}
    // seed cities: biggest first, spaced apart
    const inP=new Set(cl),cellIn=id=>{const c=G.cities[id];let i=cellOf(c.x,c.y);if(i>=0&&inP.has(i))return i;let b=-1,bd=1e18;const cx=GX(c.x),cy=GY(c.y);for(const j of cl){const d=(j%w-cx)**2+(((j/w)|0)-cy)**2;if(d<bd){bd=d;b=j}}return b};
    const byPop=pr.cities.slice().sort((a,b)=>G.cities[b].upop-G.cities[a].upop);const seeds=[];
    for(let dmin=Math.sqrt(nC/k)*.8;seeds.length<k&&dmin>=1;dmin*=.6)
      for(const id of byPop){if(seeds.length>=k)break;if(seeds.some(s=>s.id===id))continue;const ci=cellIn(id);if(ci<0||seeds.some(s=>s.ci===ci))continue;
        const x=ci%w,y=(ci/w)|0;if(seeds.some(s=>(s.x-x)**2+(s.y-y)**2<dmin*dmin))continue;seeds.push({id,ci,x,y})}
    if(seeds.length<2){const t=mk(byPop[0]);for(const i of cl)TG[i]=t.id;t.n=nC;for(const id of pr.cities){t.cities.push(id);G.cities[id].tile=t.id}continue}
    const ts=seeds.map(s=>mk(s.id));
    // grow every tile at the same pace across the province's own land
    let fr=[];seeds.forEach((s,j)=>{TG[s.ci]=ts[j].id;fr.push(s.ci)});
    while(fr.length){const nx=[];for(const i of fr){const t=TG[i],c=i%w;for(const d of D4){const j=i+d;if(j<0||j>=N||(d===1&&c===w-1)||(d===-1&&c===0))continue;if(p[j]!==pr.id||TG[j]>=0)continue;TG[j]=t;nx.push(j)}}fr=nx}
    // pieces cut off by water go to the nearest seed
    for(const i of cl){if(TG[i]>=0)continue;const x=i%w,y=(i/w)|0;let b=0,bd=1e18;seeds.forEach((s,j)=>{const d=(s.x-x)**2+(s.y-y)**2;if(d<bd){bd=d;b=j}});TG[i]=ts[b].id}
    for(const i of cl)G.tiles[TG[i]].n++;
    const seedT=new Map(seeds.map((s,j)=>[s.id,ts[j].id]));
    for(const id of pr.cities){const c=G.cities[id];let i=cellOf(c.x,c.y),t;
      if(seedT.has(id))t=seedT.get(id);else if(i>=0&&inP.has(i))t=TG[i];else{const cx=GX(c.x),cy=GY(c.y);let b=0,bd=1e18;seeds.forEach((s,j)=>{const d=(s.x-cx)**2+(s.y-cy)**2;if(d<bd){bd=d;b=j}});t=ts[b].id}
      c.tile=t;G.tiles[t].cities.push(id)}}
  buildTileBorders()}
// Lines between tiles of the same province, merged into long runs, one Path2D per province
function buildTileBorders(){const {w,h,p,r}=NAV,TG=NAV.tile,P=G.provs,cw=S/r,x0=c=>(c/r+NAV.lon0+180)*S,y0=q=>(90-NAV.lat0+q/r)*S;
  for(const pr of P)pr.tpath=pr.tiles.length>1?new Path2D():null;
  // vertical edges (between c and c+1), merged down the rows
  for(let c=0;c<w-1;c++){let run=-1,rp=-1;for(let q=0;q<=h;q++){let pv=-1;if(q<h){const i=q*w+c,a=p[i];if(a>=0&&a===p[i+1]&&TG[i]!==TG[i+1]&&P[a].tpath)pv=a}
      if(pv!==rp){if(rp>=0){const X=x0(c+1);P[rp].tpath.moveTo(X,y0(run));P[rp].tpath.lineTo(X,y0(q))}rp=pv;run=q}}}
  // horizontal edges (between q and q+1), merged along the columns
  for(let q=0;q<h-1;q++){let run=-1,rp=-1;for(let c=0;c<=w;c++){let pv=-1;if(c<w){const i=q*w+c,a=p[i];if(a>=0&&a===p[i+w]&&TG[i]!==TG[i+w]&&P[a].tpath)pv=a}
      if(pv!==rp){if(rp>=0){const Y=y0(q+1);P[rp].tpath.moveTo(x0(run),Y);P[rp].tpath.lineTo(x0(c),Y)}rp=pv;run=c}}}}
// Filled shape of one tile (row runs of grid cells), built the first time it is needed
function tilePath(t){if(t.path)return t.path;const {w,h,r}=NAV,TG=NAV.tile,pr=G.provs[t.prov],path=new Path2D(),cw=S/r;
  const rc=x=>Math.floor((x/S-180-NAV.lon0)*NAV.r),c0=Math.max(0,rc(pr.bb[0])-1),c1=Math.min(w-1,rc(pr.bb[2])+1),q0=Math.max(0,GY(pr.bb[1])-1),q1=Math.min(h-1,GY(pr.bb[3])+1);
  for(let q=q0;q<=q1;q++){let s=-1;for(let c=c0;c<=c1+1;c++){const on=c<=c1&&TG[q*w+c]===t.id;if(on&&s<0)s=c;else if(!on&&s>=0){path.rect((s/r+NAV.lon0+180)*S,(90-NAV.lat0+q/r)*S,(c-s)*cw,cw);s=-1}}}
  return t.path=path}
// Who holds a tile: the nation holding all of its cities (null while it is split)
function tileHolder(t){if(!t.cities.length)return G.provs[t.prov].owner;const o=G.cities[t.cities[0]].owner;for(const id of t.cities)if(G.cities[id].owner!==o)return null;return o}
const tileAt=(x,y)=>{const c=GX(x),r=GY(y);if(c<0||r<0||c>=NAV.w||r>=NAV.h)return null;const t=NAV.tile[r*NAV.w+c];return t>=0?G.tiles[t]:null};
// Each city's own patch of land: the grid cells of its tile that are nearest to it (built per tile the first time it is needed)
function cityArea(ct){if(ct.apath)return ct.apath;
  if(!G.ctile){G.ctile=new Int32Array(G.cities.length).fill(-1);for(const t of G.tiles)for(const id of t.cities)G.ctile[id]=t.id}
  const t=G.tiles[G.ctile[ct.id]];if(!t)return ct.apath=new Path2D();if(t.cities.length<2)return ct.apath=tilePath(t);
  const {w,h,r}=NAV,TG=NAV.tile,pr=G.provs[t.prov],cw=S/r,cs=t.cities.map(id=>G.cities[id]),paths=new Map(cs.map(x=>[x.id,new Path2D()]));
  const rc=x=>Math.floor((x/S-180-NAV.lon0)*NAV.r),c0=Math.max(0,rc(pr.bb[0])-1),c1=Math.min(w-1,rc(pr.bb[2])+1),q0=Math.max(0,GY(pr.bb[1])-1),q1=Math.min(h-1,GY(pr.bb[3])+1);
  const X=c=>(c/r+NAV.lon0+180)*S,Y=q=>(90-NAV.lat0+q/r)*S;
  for(let q=q0;q<=q1;q++){let run=null,s=0;const yc=CY(q);
    for(let c=c0;c<=c1+1;c++){let near=null;
      if(c<=c1&&TG[q*w+c]===t.id){const xc=CX(c);let bd=1e18;for(const x of cs){const d=wrapD(x.x-xc)**2+(x.y-yc)**2;if(d<bd){bd=d;near=x.id}}}
      if(near!==run){if(run!=null)paths.get(run).rect(X(s),Y(q),(c-s)*cw,cw);run=near;s=c}}}
  for(const x of cs)x.apath=paths.get(x.id);return ct.apath}

/* Land held inside a province by someone other than its owner, drawn like a province of its own: one smooth outline per
   holder (and per occupied/annexed state) instead of the blocky grid cells of each city's patch. Every grid cell of the
   province goes to the holder of its nearest city; the cells of each holder are traced into outlines, grown
   two cells past the province edge (so no sliver of the owner is left along the border once clipped) and rounded with
   Chaikin smoothing. Cached per province until one of its cities changes hands. */
function provPatches(p){if(!G.ctile){G.ctile=new Int32Array(G.cities.length).fill(-1);for(const t of G.tiles)for(const id of t.cities)G.ctile[id]=t.id}const sig=p.cities.map(id=>{const c=G.cities[id];return c.owner+(c.occ?'*':'')}).join(',')+'|'+p.owner;
  if(p.pp&&p.pp.sig===sig)return p.pp.list;const {w,h,r}=NAV,TG=NAV.tile,PV=NAV.p;
  const rc=x=>Math.floor((x/S-180-NAV.lon0)*r),c0=Math.max(0,rc(p.bb[0])-3),c1=Math.min(w-1,rc(p.bb[2])+3),q0=Math.max(0,GY(p.bb[1])-3),q1=Math.min(h-1,GY(p.bb[3])+3);
  const W=c1-c0+1,H=q1-q0+1,key=new Int32Array(W*H).fill(-1),keys=[],kid=new Map(),K=c=>{const k=c.owner+(c.occ?'*':'');let i=kid.get(k);if(i==null){i=keys.length;kid.set(k,i);keys.push({o:c.owner,occ:!!c.occ})}return i};
  // nearest city anywhere in the province (not just in the cell's tile), so the shapes follow the cities, not the grid blocks
  const cs=p.cities.map(id=>G.cities[id]);
  for(let q=q0;q<=q1;q++)for(let c=c0;c<=c1;c++){const i=q*w+c;if(PV[i]!==p.id)continue;
    const xc=CX(c),yc=CY(q);let near=null,bd=1e18;for(const x of cs){const d=wrapD(x.x-xc)**2+(x.y-yc)**2;if(d<bd){bd=d;near=x}}
    if(near.owner!==p.owner)key[(q-q0)*W+(c-c0)]=K(near);else key[(q-q0)*W+(c-c0)]=-2}
  // grow held land outward into cells outside the province (two steps), so the patch reaches the province's real edge
  for(let step=0;step<2;step++){const nk=key.slice();for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(key[i]!==-1||PV[(q0+y)*w+c0+x]===p.id)continue;   // the owner's part (-2) grows too, so outside cells go to whichever side is nearer

      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=H)continue;const v=key[Y*W+X];if(v>=0||v===-2){nk[i]=v;break}}}key.set(nk)}
  const X=v=>((c0+v)/r+NAV.lon0+180)*S,Y=v=>(90-NAV.lat0+(q0+v)/r)*S,list=[];
  for(let k=0;k<keys.length;k++){const M=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&key[y*W+x]===k,out=new Map(),add=(a,b,c2,d)=>{const s=a+','+b;if(!out.has(s))out.set(s,[]);out.get(s).push([c2,d])};
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(!M(x,y))continue;if(!M(x,y-1))add(x,y,x+1,y);if(!M(x+1,y))add(x+1,y,x+1,y+1);if(!M(x,y+1))add(x+1,y+1,x,y+1);if(!M(x-1,y))add(x,y+1,x,y)}
    const path=new Path2D();
    for(const [s0,l0] of out){while(l0.length){let [x,y]=s0.split(',').map(Number);const pts=[[x,y]];let guard=0;
        for(;;){const l=out.get(x+','+y);if(!l||!l.length||guard++>1e5)break;const [nx,ny]=l.pop();x=nx;y=ny;if(x+','+y===s0)break;pts.push([x,y])}
        // keep only the corners, then round them off
        let poly=pts.filter((pt,i)=>{const a=pts[(i-1+pts.length)%pts.length],b=pts[(i+1)%pts.length];return(pt[0]-a[0])*(b[1]-pt[1])!==(pt[1]-a[1])*(b[0]-pt[0])});
        if(poly.length<3)continue;
        for(let it=0;it<3;it++){const np=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];np.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75])}poly=np}
        path.moveTo(X(poly[0][0]),Y(poly[0][1]));for(let i=1;i<poly.length;i++)path.lineTo(X(poly[i][0]),Y(poly[i][1]));path.closePath()}}
    list.push({o:keys[k].o,occ:keys[k].occ,path})}
  p.pp={sig,list};return list}
