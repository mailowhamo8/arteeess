'use strict';
/* ================= WORLD BUILD =================
   Builds nations, provinces (real states / provinces) and cities from data/world.js,
   which tools/build-data.ps1 generates from Natural Earth. Also owns the 0.25° navigation grid
   that units path-find on (each cell = province id, or -1 for water). */
function setLoad(t,p){$('#ltxt').textContent=t;$('#lbar i').style.width=p+'%'}
const idle=()=>new Promise(r=>setTimeout(r,30));

/* ---- Navigation grid ---- */
const NAV={};
/* The world wraps east-west: x is taken modulo WORLD (360°). Grid columns c0..c0+cn-1 are the canonical ring;
   the data's extra columns past ±180° are folded into it at load. */
const WORLD=360*S,wrapX=x=>((x%WORLD)+WORLD)%WORLD,wrapD=d=>d>WORLD/2?d-WORLD:d<-WORLD/2?d+WORLD:d;
const GX=x=>Math.floor((wrapX(x)/S-180-NAV.lon0)*NAV.r),GY=y=>Math.floor((y/S-90+NAV.lat0)*NAV.r);
const wrapC=c=>{const k=c-NAV.c0;return((k%NAV.cn)+NAV.cn)%NAV.cn+NAV.c0};
const CX=c=>((c+.5)/NAV.r+NAV.lon0+180)*S,CY=r=>(90-NAV.lat0+(r+.5)/NAV.r)*S;
// Province id under a map point: >=0 province, -1 water, -2 off the grid
function cellAt(x,y){const c=GX(x),r=GY(y);if(c<0||r<0||c>=NAV.w||r>=NAV.h)return-2;return NAV.p[r*NAV.w+c]}
function initGrid(g){Object.assign(NAV,{w:g.w,h:g.h,r:g.r,lon0:g.lon0,lat0:g.lat0});const a=new Int16Array(g.w*g.h);let i=0;
  for(let k=0;k<g.d.length;k+=2){a.fill(g.d[k],i,i+g.d[k+1]);i+=g.d[k+1]}
  // fold the columns beyond ±180° onto the canonical ring
  NAV.c0=Math.round((-180-g.lon0)*g.r);NAV.cn=360*g.r;
  for(let q=0;q<g.h;q++)for(let c=0;c<g.w;c++){if(c>=NAV.c0&&c<NAV.c0+NAV.cn)continue;const v=a[q*g.w+c];if(v<0)continue;const t=q*g.w+wrapC(c);if(a[t]===-1)a[t]=v}
  // Shore cells (land touching water) let warships through narrow straits, canals and bays the coarse grid closes off
  const sh=new Uint8Array(a.length),w=g.w;for(let i=0;i<a.length;i++){if(a[i]<0)continue;const c=i%w;for(const d of [-1,1,-w,w,-w-1,-w+1,w-1,w+1]){const j=i+d;if(j<0||j>=a.length||Math.abs((j%w)-c)>1)continue;if(a[j]===-1){sh[i]=1;break}}}NAV.shore=sh;
  const N=a.length;Object.assign(NAV,{p:a,gs:new Float32Array(N),stamp:new Uint32Array(N),from:new Int32Array(N),closed:new Uint32Array(N),sid:0})
  // Ships only sail on open water: bodies of water (with their shore cells) smaller than LAKE_MIN square degrees,
  // such as lakes and river slivers inland, are closed to warships and do not make a city coastal
  const big=new Uint8Array(N),comp=new Int32Array(N).fill(-1),h=g.h,min=LAKE_MIN*g.r*g.r;let cid=0;NAV.lakes=[];
  // water joins water directly or across one shore cell (a strait the coarse grid closed); longer chains of shore do not
  const nbr=(i,f)=>{const c=i%w,q=(i/w)|0;for(let dq=-1;dq<=1;dq++)for(let dc=-1;dc<=1;dc++){if(!dq&&!dc)continue;const qq=q+dq;if(qq<0||qq>=h)continue;let cc=c+dc;if(cc<0||cc>=w)continue;if(cc<NAV.c0||cc>=NAV.c0+NAV.cn)cc=wrapC(cc);f(qq*w+cc)}};
  for(let i0=0;i0<N;i0++){if(comp[i0]>=0||a[i0]!==-1)continue;const st=[i0],cells=[];comp[i0]=cid;
    const add=j=>{if(a[j]===-1&&comp[j]<0){comp[j]=cid;st.push(j)}};
    while(st.length){const i=st.pop();cells.push(i);nbr(i,j=>{if(a[j]===-1)add(j);else if(sh[j])nbr(j,add)})}
    if(cells.length>=min)for(const i of cells){big[i]=1;nbr(i,j=>{if(sh[j])big[j]=1})}else NAV.lakes.push(cells.length);cid++}
  NAV.comp=comp;NAV.big=big}
const LAKE_MIN=4;

/* ---- City spatial hash (cities never move) ---- */
const CH=new Map(),CHS=S;
function buildCityHash(){CH.clear();for(const c of G.cities){const k=Math.floor(c.x/CHS)*4096+Math.floor(c.y/CHS);let a=CH.get(k);if(!a)CH.set(k,a=[]);a.push(c)}}
function cityNear(x,y,r,f){let best=null,bd=r*r;const c0=Math.floor((x-r)/CHS),c1=Math.floor((x+r)/CHS),r0=Math.floor((y-r)/CHS),r1=Math.floor((y+r)/CHS);
  for(let c=c0;c<=c1;c++)for(let q=r0;q<=r1;q++){const a=CH.get(c*4096+q);if(a)for(const ct of a){if(f&&!f(ct))continue;const d=(ct.x-x)**2+(ct.y-y)**2;if(d<=bd){bd=d;best=ct}}}return best}

// Lakes (Great Lakes, Victoria, Baikal …): drawn as water over the provinces; their grid cells are already water
function buildLakes(){G.lakes=(WDATA.k||[]).map(rs=>{const path=new Path2D(),bb=[1e9,1e9,-1e9,-1e9];
  for(const r of rs){let lx=0,ly=0;for(let i=0;i<r.length;i+=2){lx+=r[i];ly+=r[i+1];const x=(lx/100+180)*S,y=(90-ly/100)*S;if(i)path.lineTo(x,y);else path.moveTo(x,y);
    if(x<bb[0])bb[0]=x;if(y<bb[1])bb[1]=y;if(x>bb[2])bb[2]=x;if(y>bb[3])bb[3]=y}path.closePath()}return{path,bb}})}
const inLake=(x,y)=>G.lakes.some(l=>[x,x+WORLD,x-WORLD].some(px=>px>=l.bb[0]&&px<=l.bb[2]&&y>=l.bb[1]&&y<=l.bb[3]&&HC.isPointInPath(l.path,px,y,'evenodd')));
function buildProvinces(){
  G.provs=WDATA.p.map((d,id)=>{const path=new Path2D(),bb=[1e9,1e9,-1e9,-1e9];let area=0;
    for(const r of d.r){let lx=0,ly=0,a=0,px=0,py=0,fx=0,fy=0;
      for(let i=0;i<r.length;i+=2){lx+=r[i];ly+=r[i+1];const x=(lx/100+180)*S,y=(90-ly/100)*S;
        if(i){path.lineTo(x,y);a+=px*y-x*py}else{path.moveTo(x,y);fx=x;fy=y}px=x;py=y;
        if(x<bb[0])bb[0]=x;if(y<bb[1])bb[1]=y;if(x>bb[2])bb[2]=x;if(y>bb[3])bb[3]=y}
      a+=px*fy-fx*py;path.closePath();area+=Math.abs(a/2)/(S*S)}
    return{id,name:d.n,country:d.c,path,bb,area,lab:[(d.l[0]/100+180)*S,(90-d.l[1]/100)*S],cities:[],nb:[],owner:-1,core:-1,occ:null,integ:0,main:-1}})}

// Land neighbours from the grid; sea links by searching a short way across water (islands search further)
function buildAdjacency(){const {w,h,p}=NAV,P=G.provs,land=P.map(()=>new Set()),sea=P.map(()=>new Set()),cells=P.map(()=>[]);
  for(let r=0;r<h;r++)for(let c=0;c<w;c++){const i=r*w+c,a=p[i];if(a<0)continue;cells[a].push(i);
    if(c<w-1){const b=p[i+1];if(b>=0&&b!==a){land[a].add(b);land[b].add(a)}}
    if(r<h-1){const b=p[i+w];if(b>=0&&b!==a){land[a].add(b);land[b].add(a)}}}
  const seen=new Uint32Array(w*h),D4=[1,-1,w,-w];let stamp=0;
  for(const pr of P){const lim=land[pr.id].size?8:24;let seeds=cells[pr.id];
    if(!seeds.length){const c=GX(pr.lab[0]),r=GY(pr.lab[1]);if(c<0||r<0||c>=w||r>=h)continue;seeds=[r*w+c]}
    stamp++;let fr=[];for(const i of seeds){seen[i]=stamp;for(const d of D4){const j=i+d;if(j<0||j>=w*h||seen[j]===stamp)continue;if(p[j]===-1){seen[j]=stamp;fr.push(j)}}}
    let found=-1;
    for(let d=0;d<lim&&fr.length;d++){const nx=[];
      for(const i of fr)for(const dd of D4){const j=i+dd;if(j<0||j>=w*h||seen[j]===stamp)continue;seen[j]=stamp;const v=p[j];
        if(v===-1)nx.push(j);else if(v>=0&&v!==pr.id&&!land[pr.id].has(v)){sea[pr.id].add(v);sea[v].add(pr.id);if(found<0)found=d}}
      fr=nx;if(found>=0&&d>found+3)break}}
  for(const pr of P){pr.nb=[...land[pr.id]].map(to=>({to,sea:false}));for(const to of sea[pr.id])if(!land[pr.id].has(to))pr.nb.push({to,sea:true})}}

function makeNation(o){
  const id=G.nations.length;const pr=PRESET[o.iso2];let h,s,l;
  if(o.hsl)[h,s,l]=o.hsl;else if(pr)[h,s,l]=pr;else{const x=(id*137.508+(o.key||'').length*31)%360;h=x;s=35+(id*17)%30;l=38+(id*23)%22}
  const n={id,key:o.key,name:o.name,iso2:o.iso2&&/^[A-Z]{2}$/.test(o.iso2)?o.iso2:'',cont:o.cont||'',col:`hsl(${h},${s}%,${l}%)`,hsl:[h,s,l],gdp:o.gdp||1,pop:o.pop||1,ideo:o.ideo||'dem',
    support:{},money:0,income:0,upkeep:0,net:0,manpower:0,mpCap:0,deployed:0,stability:60,warEx:0,laws:{tax:1,cons:1,bonds:false},res:Object.fromEntries(RES.map(r=>[r,0])),prod:{},cons:{},
    capital:-1,origCap:-1,alive:true,overlord:-1,allies:new Set(),faction:-1,sanc:new Set(),just:{},rp:0,mods:[],nukes:0,str:0,divs:0,nbrs:new Set(),border:new Map(),cl:[],
    ai:{agg:.2,caution:.5},rebel:!!o.rebel,host:o.host??-1,lastElection:0,lab:null,atWar:false,econ:0,econBase:Math.pow(Math.max(o.gdp||5,5),0.7)+150,sancPen:0,oilShort:false,oilUse:0,fert:false,
    lastWarEnd:-9999,puppetSince:0,cd:{},gifts:{},threat:-1,spent:0,spentLast:0,stabF:[]};
  for(const k of IK)n.support[k]=k===n.ideo?55:kin(k,n.ideo)?rr(6,14):rr(2,8);
  G.nations.push(n);if(G.op)growOp(G.nations.length);return n;
}
const B0=()=>Object.fromEntries(Object.keys(BLD).map(k=>[k,0]));
function initWorld(){
  SEED=20260101;initGrid(WDATA.g);buildProvinces();buildLakes();
  const C=WDATA.c.map((c,i)=>({i,name:c.n,admin:c.a,sov:c.s,iso:c.i,pop:c.p,gdp:c.g,cont:c.k,provs:[],nation:-1}));G.countries=C;
  for(const p of G.provs)C[p.country].provs.push(p);
  const groups=new Map();for(const f of C){if(!f.provs.length)continue;if(!groups.has(f.sov))groups.set(f.sov,[]);groups.get(f.sov).push(f)}
  for(const [sov,fs] of groups){
    const main=fs.find(f=>f.admin===sov)||fs.slice().sort((a,b)=>b.pop-a.pop)[0];
    const n=makeNation({key:sov,name:main.name,iso2:main.iso,cont:main.cont,pop:fs.reduce((s,f)=>s+f.pop,0),gdp:fs.reduce((s,f)=>s+f.gdp,0),ideo:START_IDEO[main.iso]||'dem'});
    n.mainC=main.i;for(const f of fs){f.nation=n.id;for(const p of f.provs)p.owner=p.core=n.id}
  }
  G.cap=G.nations.length+90;
  // Cities: real population for the map icon (upop); the country's population is shared out for manpower (pop)
  const byC=new Map();
  for(const [name,pid,lo,la,pop,cap] of WDATA.t){const p=G.provs[pid];if(p.owner<0)continue;
    const c={id:G.cities.length,name,x:wrapX((lo/100+180)*S),y:(90-la/100)*S,prov:pid,upop:pop,pop:0,econ:0,core:p.owner,owner:p.owner,res:null,b:B0(),queue:[],occ:null,cp:null,isCap:!!cap&&p.country===nat(p.owner).mainC};
    G.cities.push(c);p.cities.push(c.id);if(!byC.has(p.country))byC.set(p.country,[]);byC.get(p.country).push(c)}
  for(const [ci,cl] of byC){const f=C[ci],n=nat(f.nation),fe=n.econBase*(f.gdp/Math.max(1,n.gdp)),ws=cl.map(c=>Math.sqrt(c.upop)),sw=ws.reduce((a,b)=>a+b,0)||1;
    cl.forEach((c,i)=>{c.pop=Math.max(500,f.pop*ws[i]/sw);c.econ=Math.max(.3,fe*ws[i]/sw)})}
  for(const p of G.provs){let b=null;for(const id of p.cities){const c=G.cities[id];if(!b||c.upop>b.upop)b=c}p.main=b?b.id:-1}
  for(const n of G.nations){const cl=G.cities.filter(c=>c.owner===n.id);const c=cl.find(c=>c.isCap)||cl.sort((a,b)=>b.upop-a.upop)[0];n.capital=n.origCap=c?c.id:-1}
  buildAdjacency();buildCityHash();buildTiles();for(const c of G.cities)c.coast=!!seaPointNear(c.x,c.y,2);
  for(const n of G.nations)setupNation(n);for(const n of G.nations)if(n.alive)seedNukes(n);   // today's nuclear powers start with a small arsenal
  initOpinions();recomputeBorders();rebuildWarSet();
}
function setupNation(n){
  const cl=G.cities.filter(c=>c.owner===n.id);if(!cl.length){n.alive=false;return}
  const sh=cl.slice().sort(()=>rnd()-.5),pm=PRODMAP[n.iso2]||{};
  for(const r in pm){const w=pm[r];let k=Math.min(Math.ceil(w*.7),cl.length);for(const c of sh){if(k<=0)break;if(c.res)continue;c.res={t:r,amt:+(w*rr(.6,1.1)).toFixed(1)};k--}}
  if(!cl.some(c=>c.res)&&rnd()<.6){const c=pick(cl);c.res={t:pick(['iron','copper','phosphate','gold','oil','aluminum']),amt:1}}
  if(cl.length>=8)for(let i=0;i<2;i++){const c=pick(cl);if(!c.res)c.res={t:pick(RAW),amt:1}}
  const econ=cl.reduce((s,c)=>s+c.econ,0);n.econ=econ;const cap=G.cities[n.capital];
  const byE=cl.slice().sort((a,b)=>b.econ-a.econ);
  if(econ>2500){cap.b.base=1;cap.b.fort=1}
  const civN=Math.min(6,Math.floor(econ/12000));for(let i=0;i<civN;i++)byE[i%byE.length].b.civ++;
  if(cl.some(c=>c.res&&c.res.t==='iron')||econ>20000)byE[0].b.steel=clamp(Math.round(econ/30000),1,3);
  if(econ>15000)(byE[1]||byE[0]).b.elec=1;
  if(econ>25000)cap.b.motor=1;
  Object.assign(n.res,{steel:econ/250+5,motor:econ/700,electronics:econ/900,oil:20+econ/400,aluminum:econ/1500});
  n.pop=cl.reduce((s,c)=>s+c.pop,0);
  n.income=econ*K_INC*IDEO[n.ideo].inc;n.money=n.income*60+30;
  n.mpCap=n.pop*CONS[1].r*IDEO[n.ideo].mp;
  // Starting army in "batches" (1 = 10,000 infantry / 100 tanks …)
  const d=Math.max(.5,Math.min(n.mpCap/10000*.1,n.income*.7));
  const tank=econ>8000?d*.12:0,art=econ>4000?d*.1:0,aa=econ>15000?d*.06:0,fig=econ/12000,bomb=econ/40000,inf=Math.max(.5,d-tank-art-aa);
  // Garrisons: infantry spread over the biggest cities in stacks of up to 40K; heavy units at the capital and next two cities
  const cap0=G.cities[n.capital],big=[cap0,...cl.filter(c=>c!==cap0).sort((a,b)=>b.upop-a.upop)];
  const put=(t,n2,c)=>{if(n2>=UNITS[t].B*MIN_SPLIT)spawnUnit(n.id,t,n2,c.x+rr(-.8,.8),c.y+rr(-.8,.8))};
  let left=Math.round(inf*8)*1250,k=0;while(left>0&&k<14){const s=Math.min(left,k?40000:60000,Math.max(10000,left/3));put('inf',s,big[k%big.length]);left-=s;k++}
  if(left>0)put('inf',left,cap0);
  const heavy=big.slice(0,3),hs=heavy.length===1?[1]:heavy.length===2?[.6,.4]:[.5,.25,.25];
  heavy.forEach((c,i)=>{for(const [t,b] of [['tank',tank],['art',art],['aa',aa],['fig',i?0:fig/hs[0]],['bomb',i?0:bomb/hs[0]]])put(t,Math.round(b*hs[i]*UNITS[t].B),c)});
  // Navies: a dockyard in the main port and a fleet for coastal economies
  const port=[cap0,...big].find(c=>c.coast);
  if(port&&econ>6000){port.b.port=1;const sp=seaPointNear(port.x,port.y,3);
    if(sp)for(const [t,b] of [['dd',econ/40000],['cru',econ/90000],['bb',econ/130000],['sub',econ/60000],['cv',econ/110000]]){const k=Math.round(b*UNITS[t].B);if(k>=1)spawnUnit(n.id,t,k,sp[0]+rr(-.5,.5),sp[1]+rr(-.5,.5),{sea:true})}}
  const men=G.units.filter(u=>u.owner===n.id).reduce((s,u)=>s+unitMen(u),0);
  n.manpower=Math.max(0,n.mpCap-men)*.5;
  n.stability=isMon(n.ideo)?70:isDem(n.ideo)?65:55;n.stability+=rr(-8,8);
  n.ai.agg=IDEO[n.ideo].agg*rr(.4,1.5);n.ai.caution=rr(.4,1);
}
function initOpinions(){
  const N=G.nations.length,cap=G.cap;G.op=new Float32Array(cap*cap);G.ob=new Float32Array(cap*cap);
  const iso=new Map(G.nations.filter(n=>n.iso2).map(n=>[n.iso2,n.id]));
  const add=(a,b,v)=>{if(a==null||b==null||a===b)return;G.ob[a*cap+b]+=v;G.ob[b*cap+a]+=v};
  for(let a=0;a<N;a++)for(let b=0;b<N;b++){if(a===b)continue;const A=nat(a),B=nat(b);G.ob[a*cap+b]=(A.ideo===B.ideo?15:kin(A.ideo,B.ideo)?8:0)+(isDem(A.ideo)!==isDem(B.ideo)?-8:0)+(A.cont===B.cont?4:0)+rr(-8,8)}
  for(const [list,v] of BLOCS){const ids=list.split(' ').map(i=>iso.get(i)).filter(x=>x!=null);for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)add(ids[i],ids[j],v)}
  for(const r of RIVALS.split(' ')){const [a,b,v]=r.split('-');add(iso.get(a),iso.get(b),-v)}
  for(let i=0;i<G.ob.length;i++){G.ob[i]=clamp(G.ob[i],-100,100);G.op[i]=G.ob[i]}
}
/* Opinions live in a cap x cap table (cap = nations at the start + 90 spare rows). Puppets, releases and rebels add
   nations, so the table grows when it runs out; a nation created past the end (older saves) had no row of its own,
   which made its opinions NaN: it gets fresh opinions here. */
/* Map colours for new nations (puppets and releases): pick the colour that stands out most from every nation it borders,
   its overlord and the overlord's other puppets, so puppets released side by side do not all look alike. */
function hslRgb(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));return[f(0)*255,f(8)*255,f(4)*255]}
function colDist(a,b){const x=hslRgb(...a),y=hslRgb(...b),r=(x[0]+y[0])/2,dr=x[0]-y[0],dg=x[1]-y[1],db=x[2]-y[2];return Math.sqrt((2+r/256)*dr*dr+4*dg*dg+(2+(255-r)/256)*db*db)}
function nearNations(cs,self){const s=new Set();for(const c of cs){const p=G.provs[c.prov];for(const id of p.cities)s.add(G.cities[id].owner);s.add(p.owner);for(const e of p.nb)s.add(G.provs[e.to].owner)}s.delete(self);s.delete(-1);s.delete(undefined);return s}
function distinctHsl(cs,lord,self){const avoid=new Set(nearNations(cs,self));if(lord!=null&&lord>=0){avoid.add(lord);for(const n of G.nations)if(n.alive&&n.overlord===lord&&n.id!==self)avoid.add(n.id)}
  const others=[...avoid].map(nat).filter(n=>n&&n.alive&&n.hsl);let best=null,bv=-1;
  for(let i=0;i<48;i++){const c=[rnd()*360,32+rnd()*36,34+rnd()*26];const v=others.length?Math.min(...others.map(n=>colDist(c,n.hsl))):1e9;if(v>bv){bv=v;best=c}}
  return best.map(x=>Math.round(x))}
function setNationHsl(n,hsl){n.hsl=hsl;n.col=`hsl(${hsl[0]},${hsl[1]}%,${hsl[2]}%)`}
// existing saves: puppets and released nations whose colour almost matches a neighbour's get a new one (once)
function recolourClashes(){let k=0;for(const n of G.nations){if(!n.alive||!n.key||!/^P/.test(n.key))continue;const cs=G.cities.filter(c=>c.owner===n.id);if(!cs.length)continue;
    const lord=n.overlord>=0?n.overlord:null,near=[...nearNations(cs,n.id),...(lord!=null?[lord,...G.nations.filter(m=>m.alive&&m.overlord===lord&&m.id!==n.id).map(m=>m.id)]:[])].map(nat).filter(m=>m&&m.alive&&m.hsl);
    if(near.some(m=>colDist(n.hsl,m.hsl)<90)){setNationHsl(n,distinctHsl(cs,lord,n.id));k++}}
  if(k&&typeof FGEN!=='undefined')FGEN.clear();return k}
function seedOp(a,b){const A=nat(a),B=nat(b);if(A.overlord===b)return 40;if(B.overlord===a)return 30;if(A.allies.has(b))return 40;return A.ideo===B.ideo?10:kin(A.ideo,B.ideo)?5:0}
function growOp(need){const old=G.cap;if(need<=old&&G.op.length>=old*old)return;const cap=need+90,o2=new Float32Array(cap*cap),b2=new Float32Array(cap*cap);
  for(let a=0;a<old;a++)for(let b=0;b<old;b++){const i=a*old+b,v=G.op[i],w=G.ob[i];o2[a*cap+b]=v===v?v:0;b2[a*cap+b]=w===w?w:0}
  G.op=o2;G.ob=b2;G.cap=cap;
  for(const n of G.nations){if(n.id<old)continue;for(const m of G.nations){if(m===n)continue;
    const v=seedOp(n.id,m.id),w=seedOp(m.id,n.id);o2[n.id*cap+m.id]=b2[n.id*cap+m.id]=v;o2[m.id*cap+n.id]=b2[m.id*cap+n.id]=w}}}
function registerNation(n){const cap=G.cap;for(const m of G.nations){if(m===n)continue;const v=(m.ideo===n.ideo?10:kin(m.ideo,n.ideo)?5:0)+rr(-5,5);G.ob[m.id*cap+n.id]=G.op[m.id*cap+n.id]=v;G.ob[n.id*cap+m.id]=G.op[n.id*cap+m.id]=v}}
// Neighbours, border provinces (n.border: nation -> Set of the main city id of each of our border provinces) and map labels
function recomputeBorders(){
  G.bordersDirty=false;G.cbp=null;G.ebd=false;
  for(const n of G.nations){n.nbrs=new Set();n.border=new Map();n.provN=0;n.area=0}
  for(const p of G.provs){if(p.owner<0)continue;const n=nat(p.owner);n.provN++;n.area+=p.area;
    for(const e of p.nb){const q=G.provs[e.to];if(q.owner<0||q.owner===p.owner)continue;
      n.nbrs.add(q.owner);if(!n.border.has(q.owner))n.border.set(q.owner,new Set());if(p.main>=0)n.border.get(q.owner).add(p.main)}}
  // Label each nation on its largest connected block of land
  const seen=new Uint8Array(G.provs.length);for(const n of G.nations)n.lab=null;
  for(const p of G.provs){if(seen[p.id]||p.owner<0)continue;const o=p.owner,st=[p];seen[p.id]=1;let a=0,x=0,y=0;
    while(st.length){const q=st.pop();a+=q.area;x+=q.lab[0]*q.area;y+=q.lab[1]*q.area;for(const e of q.nb){if(e.sea)continue;const r=G.provs[e.to];if(!seen[r.id]&&r.owner===o){seen[r.id]=1;st.push(r)}}}
    const n=nat(o);if(!n.lab||a>n.lab.a)n.lab={x:x/a,y:y/a,a}}
  G.mapDirty=true;
}
// Province at a map point, exact (polygon test); falls back to the grid
function provAt(bx,by){bx=wrapX(bx);if(cellAt(bx,by)===-1&&inLake(bx,by))return null;for(const p of G.provs){const b=p.bb;if(by<b[1]||by>b[3])continue;for(const x of [bx,bx+WORLD,bx-WORLD]){if(x<b[0]||x>b[2])continue;if(HC.isPointInPath(p.path,x,by,'evenodd'))return p}}const v=cellAt(bx,by);return v>=0?G.provs[v]:null}
