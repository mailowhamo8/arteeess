'use strict';
/* ================= UNITS =================
   Rise-of-Nations style stacks. Each unit is one type with a head-count (10,000 infantry, 100 tanks …).
   They move freely across the map: A* on the 0.25° grid, then the path is straightened into a few waypoints.
   Land units may cross water (as slow, vulnerable transports). They stop and fight as soon as an enemy they
   can hurt is in range, and occupy a city by standing in it with nobody defending it.
   Positions are map pixels (S px per degree). Simulation runs every frame in fractions of a day (simUnits). */
const uB=u=>u.n/UNITS[u.t].B;
const unitMen=u=>u.n*UNITS[u.t].mp/UNITS[u.t].B;
const unitPow=u=>uB(u)*UNITS[u.t].pw;
const fmtN=v=>v<10&&v%1?(+v.toFixed(1))+'':v>=1e6?(v/1e6).toFixed(v>=1e7?0:1).replace(/\.0$/,'')+'M':v>=1e3?(v/1e3).toFixed(v>=1e4?0:1).replace(/\.0$/,'')+'K':Math.round(v)+'';
const unitLabel=u=>fmtN(u.n)+' '+UNITS[u.t].n;
function spawnUnit(owner,t,n,x,y,o){const u=Object.assign({id:G.nextId++,owner,t,n,x,y,path:[],tc:-1,auto:false,am:true,xp:0,eng:null,force:false,sea:!!UNITS[t].naval,face:1,dead:false},o);G.units.push(u);G.umap.set(u.id,u);return u}
function killUnit(u){u.dead=true;G.sel.units.delete(u.id);if(u.cargo&&u.cargo.length&&isHuman(u.owner)&&uB(u)<.03){pushP(u.owner);try{feed('A troop ship went down with everyone aboard.','war',null,4000)}finally{popP()}}}
const unitById=id=>G.umap.get(id);
function pruneUnits(){if(G.units.some(u=>u.dead)){G.units=G.units.filter(u=>!u.dead);G.umap=new Map(G.units.map(u=>[u.id,u]))}}

/* ---- Path-finding ---- */
const HEAP={f:new Float64Array(1<<15),i:new Int32Array(1<<15),n:0};
function hpush(f,i){const H=HEAP;if(H.n>=H.f.length){const nf=new Float64Array(H.f.length*2);nf.set(H.f);H.f=nf;const ni=new Int32Array(H.i.length*2);ni.set(H.i);H.i=ni}
  let k=H.n++;while(k>0){const p=(k-1)>>1;if(H.f[p]<=f)break;H.f[k]=H.f[p];H.i[k]=H.i[p];k=p}H.f[k]=f;H.i[k]=i}
function hpop(){const H=HEAP,top=H.i[0],f=H.f[--H.n],i=H.i[H.n];let k=0;
  for(;;){let c=2*k+1;if(c>=H.n)break;if(c+1<H.n&&H.f[c+1]<H.f[c])c++;if(H.f[c]>=f)break;H.f[k]=H.f[c];H.i[k]=H.i[c];k=c}H.f[k]=f;H.i[k]=i;return top}
let SEAMODE=false;   // true while path-finding for a warship: only water cells are open
let SEAIDX=-1;const enter=(o,v)=>SEAMODE?NAV.big[SEAIDX]===1:v===-1||(v>=0&&passO(o,G.provs[v].owner));
// Nearest water point to (x,y) within r cells (warships spawn and aim there), or null
function seaPointNear(x,y,r=8){const w=NAV.w,h=NAV.h,c0=GX(x),r0=GY(y);let best=null,bd=1e9;
  for(let dr=-r;dr<=r;dr++)for(let dc=-r;dc<=r;dc++){const c=wrapC(c0+dc),q=r0+dr;if(q<0||q>=h||NAV.p[q*w+c]!==-1||!NAV.big[q*w+c])continue;const d=dc*dc+dr*dr;if(d<bd){bd=d;best=[CX(c),CY(q)]}}return best}
// What kind of target a unit is right now (land units crossing water are 'trans'ports)
const ecls=e=>{const E=UNITS[e.t];return e.sea&&!E.air&&!E.naval?'trans':E.cls};
const vsOf=(U,c)=>U.vs[c]??(c==='trans'?(U.vs.soft||0)*.5:0);
// Straight line over grid cells; water=false forbids crossing the sea
function los(o,a,b,water){const w=NAV.w,P=NAV.p,cn=NAV.cn;let x0=a%w,y0=(a/w)|0;let x1=b%w;const y1=(b/w)|0;if(x1-x0>cn/2)x1-=cn;else if(x0-x1>cn/2)x1+=cn;const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;
  for(;;){const v=P[SEAIDX=y0*w+wrapC(x0)];if(!enter(o,v)||(!water&&v===-1))return false;if(x0===x1&&y0===y1)return true;const e2=2*e,mx=e2>=dy,my=e2<=dx;
    if(mx&&my){const a=P[SEAIDX=y0*w+wrapC(x0+sx)],b=P[SEAIDX=(y0+sy)*w+wrapC(x0)];if(!enter(o,a)||!enter(o,b)||(!water&&(a===-1||b===-1)))return false}
    if(mx){e+=dy;x0+=sx}if(my){e+=dx;y0+=sy}}}
const DC=[1,-1,0,0,1,1,-1,-1],DR=[0,0,1,-1,1,-1,1,-1];
// Returns waypoints [[x,y],…] ending at (x1,y1), or null if there is no route (closed borders)
function findPath(o,x0,y0,x1,y1,maxIt=150000,sea=false){SEAMODE=sea;try{return findPath0(o,x0,y0,x1,y1,maxIt)}finally{SEAMODE=false}}
function findPath0(o,x0,y0,x1,y1,maxIt){const w=NAV.w,h=NAV.h,P=NAV.p;
  const c1=GX(x1),r1=GY(y1);if(c1<0||r1<0||c1>=w||r1>=h)return null;
  const s=clamp(GY(y0),0,h-1)*w+GX(x0),g=r1*w+c1;SEAIDX=g;if(!enter(o,P[g]))return null;
  if(s===g||los(o,s,g,P[s]===-1||P[g]===-1))return[[x1,y1]];
  const sid=++NAV.sid,GS=NAV.gs,ST=NAV.stamp,FR=NAV.from,CL=NAV.closed;HEAP.n=0;
  const cn=NAV.cn,hx=i=>{let dx=Math.abs(i%w-c1);if(dx>cn/2)dx=cn-dx;const dy=Math.abs(((i/w)|0)-r1);return(dx+dy-.5858*Math.min(dx,dy))*1.25};
  GS[s]=0;ST[s]=sid;FR[s]=-1;hpush(hx(s),s);let it=0,found=false;
  while(HEAP.n&&it++<maxIt){const u=hpop();if(CL[u]===sid)continue;CL[u]=sid;if(u===g){found=true;break}
    const uc=u%w,ur=(u/w)|0,gu=GS[u];
    for(let k=0;k<8;k++){const nc=wrapC(uc+DC[k]),nr=ur+DR[k];if(nr<0||nr>=h)continue;const v=nr*w+nc;if(CL[v]===sid)continue;const pv=P[v];SEAIDX=v;if(!enter(o,pv))continue;
      const ng=gu+(k<4?1:1.4142)*(SEAMODE?(pv===-1?1:4):pv===-1?1.6:1)+(!SEAMODE&&pv===-1&&P[u]>=0?12:0);if(ST[v]!==sid||ng<GS[v]){ST[v]=sid;GS[v]=ng;FR[v]=u;hpush(ng+hx(v),v)}}}
  if(!found)return null;
  const cells=[];for(let x=g;x!==-1;x=FR[x])cells.push(x);cells.reverse();
  // Straighten: jump to the farthest cell in sight. Only cut across water where the found route also went by water.
  const wc=[0];for(let i=1;i<cells.length;i++)wc.push(wc[i-1]+(P[cells[i]]===-1?1:0));
  const pts=[];let i=0;while(i<cells.length-1){let j=Math.min(cells.length-1,i+90);for(;j>i+1;j--)if(los(o,cells[i],cells[j],SEAMODE||wc[j]-wc[i]>=(j-i)*.6))break;pts.push(j);i=j}
  return pts.map(k=>k===cells.length-1?[x1,y1]:[CX(cells[k]%w),CY((cells[k]/w)|0)])}

// Order a unit to walk to a point. byAI/auto orders keep auto-capture on; a manual order turns it off.
// append=true (Shift+right-click) adds the leg after the current route instead of replacing it.
function orderMove(u,x,y,keepAuto=false,append=false){const U=UNITS[u.t],it=isHuman(u.owner)?400000:60000;let p;
  x=wrapX(x);y=clamp(y,CY(0),CY(NAV.h-1));
  const st=append&&u.path.length?u.path[u.path.length-1]:[u.x,u.y],sx=st[0],sy=st[1];
  if(U.air)p=[[x,y]];
  else if(U.naval){if(cellAt(x,y)!==-1){const q=seaPointNear(x,y,12);if(!q)return false;[x,y]=q}p=findPath(u.owner,sx,sy,x,y,isHuman(u.owner)?900000:150000,true)}
  else{p=findPath(u.owner,sx,sy,x,y,it);if(!p&&isHuman(u.owner)){const q=nearestEnterable(u.owner,x,y,16);if(q){p=findPath(u.owner,sx,sy,q[0],q[1],it);if(p)u.blocked=1}}}if(!p)return false;
  if(append&&u.path.length){u.path=u.path.concat(p);u.wps=(u.wps||[]).concat([[x,y]]);if(!keepAuto){u.auto=false;u.tc=-1;u.strike=null;u.stk=null}return true}
  u.wps=[[x,y]];u.path=p;u.rpl=0;u.capC=null;u.capSkip=isHuman(u.owner)&&!keepAuto?(cityNear(u.x,u.y,CAPR*1.5)||{}).id:-1;u.force=u.eng!=null;if(!keepAuto){u.auto=false;u.tc=-1;u.board=null;u.land=null;u.pend=null;u.strike=null;u.stk=null}return true}
// Closest cell to (x,y) this owner may stand on (own/friendly/at-war land), for orders into closed borders
function nearestEnterable(o,x,y,r){const w=NAV.w,c0=GX(x),r0=GY(y);let best=null,bd=1e9;
  for(let dr=-r;dr<=r;dr++)for(let dc=-r;dc<=r;dc++){const c=wrapC(c0+dc),q=r0+dr;if(q<0||q>=NAV.h)continue;const v=NAV.p[q*w+c];if(v<0||!passO(o,G.provs[v].owner))continue;const d=dc*dc+dr*dr;if(d<bd){bd=d;best=[CX(c),CY(q)]}}return best}
function haltUnit(u){u.path=[];u.force=false;u.auto=false;u.strike=null;u.stk=null;u.tc=-1;u.board=null;u.land=null;u.pend=null}

/* ---- Spatial hash for units (rebuilt every sim step) ---- */
const HS=S;
function buildHash(){const m=new Map();for(const u of G.units){if(u.dead)continue;const k=Math.floor(u.x/HS)*4096+Math.floor(u.y/HS);let a=m.get(k);if(!a)m.set(k,a=[]);a.push(u)}G.uhash=m}
function forNear(x,y,r,fn){const m=G.uhash,c0=Math.floor((x-r)/HS),c1=Math.floor((x+r)/HS),r0=Math.floor((y-r)/HS),r1=Math.floor((y+r)/HS);
  for(let c=c0;c<=c1;c++)for(let q=r0;q<=r1;q++){const a=m.get(c*4096+q);if(a)for(const u of a)if(!u.dead)fn(u)}}

/* ---- Simulation (dd = fraction of a day) ---- */
function simUnits(dd){moveUnits(dd);buildHash();boardStep();unloadStep();combat(dd);captureStep(dd);spotSubs();pruneUnits();missileStep()}

/* ---- Naval transport ----
   Land units board a friendly warship (they leave the map and ride inside it as cargo), the ship sails,
   and on reaching a coast the troops wade ashore. Landing troops are stuck on the beach for a day and fight at a disadvantage.
   Capacity in slots: 1 slot = 10,000 infantry or 100 tanks; artillery/AA take half. If the ship is hit, its cargo suffers equally. */
const slotsPer=t=>t==='inf'||t==='tank'?1:.5;
const cargoSlots=s=>(s.cargo||[]).reduce((a,c)=>a+uB(c)*slotsPer(c.t),0);
const shipCap=s=>uB(s)*(UNITS[s.t].carry||0);
const canCarry=s=>!s.dead&&(UNITS[s.t].carry||0)>0;
// Put (part of) a land unit on a ship. Returns true when the whole unit is aboard.
function embark(u,s){const free=shipCap(s)-cargoSlots(s);if(free<=1e-6)return false;const U=UNITS[u.t],need=uB(u)*slotsPer(u.t);
  let part,all=need<=free+1e-6;if(!all){const n=Math.floor(free/slotsPer(u.t)*16)*(U.B/16);if(n<U.B/16)return false;u.n-=n;part=Object.assign({},u,{id:G.nextId++,n})}
  else{part=Object.assign({},u);killUnit(u)}
  Object.assign(part,{dead:false,path:[],eng:null,force:false,auto:false,tc:-1,board:null,sea:true});(s.cargo=s.cargo||[]).push(part);return all}
// Units with a boarding order walk to their ship and climb aboard once within 1.2°
function boardStep(){for(const u of G.units){if(u.dead||u.board==null)continue;const s=unitById(u.board);
  if(!s||!canCarry(s)||s.owner!==u.owner){u.board=null;continue}
  if((s.x-u.x)**2+(s.y-u.y)**2<=(1.2*S)**2){if(embark(u,s)){if(isHuman(u.owner)){pushP(u.owner);try{G.sel.units.delete(u.id)}finally{popP()}}}else{u.board=null;u.path=[];if(isHuman(u.owner)){pushP(u.owner);try{feed('The ship is full.','warn',null,2500)}finally{popP()}}}}
  else if(!u.path.length&&!orderMove(u,s.x,s.y,true))u.board=null}}
// Order land units to board a ship (they keep their selection until they are aboard)
function orderBoard(list,s){let k=0;for(const u of list){if(UNITS[u.t].naval||UNITS[u.t].air)continue;u.board=s.id;u.auto=false;u.tc=-1;
  if((s.x-u.x)**2+(s.y-u.y)**2<=(1.2*S)**2||orderMove(u,s.x,s.y,true)){u.board=s.id;k++}else u.board=null}return k}
// Nearest land cell around a ship that its troops may enter, preferring the side facing the target
function beachNear(s,tx,ty,r=7){const w=NAV.w,c0=GX(s.x),r0=GY(s.y);let best=null,bd=1e18;
  for(let dr=-r;dr<=r;dr++)for(let dc=-r;dc<=r;dc++){const c=c0+dc,q=r0+dr;if(c<0||q<0||c>=w||q>=NAV.h)continue;const v=NAV.p[q*w+c];if(v<0||!passO(s.owner,G.provs[v].owner))continue;
    const x=CX(c),y=CY(q),d=(dc*dc+dr*dr)*40+(tx!=null?((x-tx)**2+(y-ty)**2)/(S*S):0);if(d<bd){bd=d;best=[x,y]}}return best}
function unloadShip(s,tx,ty){if(!s.cargo||!s.cargo.length)return 0;const b=beachNear(s,tx,ty);if(!b){if(isHuman(s.owner)){pushP(s.owner);try{feed('No beach within reach to land on — sail closer to the coast.','warn',null,3000);}finally{popP()}}return 0}
  let k=0;for(const c of s.cargo){Object.assign(c,{x:b[0]+rr(-.15,.15)*S,y:b[1]+rr(-.15,.15)*S,sea:false,landT:G.t+1,path:[],dead:false});G.units.push(c);G.umap.set(c.id,c);k++;
    if(tx!=null&&cellAt(tx,ty)>=0)c.pend=[tx,ty];if(!isHuman(s.owner))c.auto=true}
  const hostile=(()=>{const v=cellAt(b[0],b[1]);return v>=0&&atWar(s.owner,G.provs[v].owner)})();
  if(isHuman(s.owner)){pushP(s.owner);try{feed(hostile?'Our troops are storming the beach!':'Troops disembarked.',hostile?'war':'good',null,3000);}finally{popP()}}
  s.cargo=[];s.land=null;return k}
// Ships that reached their landing point unload; landed troops start walking after a day on the beach
function unloadStep(){for(const s of G.units){if(s.dead||!s.land||s.path.length)continue;unloadShip(s,s.land[0],s.land[1]);s.land=null}
  for(const u of G.units){if(u.dead||!u.pend||G.t<(u.landT||0))continue;const p=u.pend;u.pend=null;orderMove(u,p[0],p[1],true)}}
// Enemy submarines are only shown when one of the player's units is within 1.5° (or they are fighting)
function spotSubs(){const pl=G.player;for(const u of G.units){if(u.t!=='sub'||u.dead)continue;let s=u.eng!=null;if(!s)forNear(u.x,u.y,1.5*S,e=>{if(e.owner===pl)s=true});u.seen=s}}
function moveUnits(dd){
  for(const u of G.units){if(u.dead||!u.path.length)continue;if(u.eng!=null&&!u.force)continue;if(u.landT&&G.t<u.landT)continue;const U=UNITS[u.t],n=nat(u.owner);
    // Rise of Nations: troops stop at an enemy city on their route and occupy it before moving on
    if(u.capC!=null){const c=G.cities[u.capC];if(atWar(u.owner,c.owner)&&(G.t-u.capT<1||(c.cp&&c.cp.t>G.t-1&&(c.cp.by===u.owner||friendly(c.cp.by,u.owner)))))continue;u.capSkip=u.capC;u.capC=null}
    if(u.embT&&G.t<u.embT)continue;   // boarding / leaving the transport boats
    // land units on water become naval infantry: their own boats, ~1°/day, no ship needed
    let v=U.spd*S*dd*(n.oilShort&&U.oil?.6:1)*(!U.air&&!U.naval?1+tf(n,'spd'):1);if(!U.air&&!U.naval&&u.sea)v=1*S*dd;const ox=u.x,oy=u.y;
    while(v>0&&u.path.length){const [tx,ty]=u.path[0],dx=wrapD(tx-u.x),dy=ty-u.y,d=Math.hypot(dx,dy);if(Math.abs(dx)>.01)u.face=dx>0?1:-1;
      if(d<=v){u.x=tx;u.y=ty;u.path.shift();if(u.wps&&u.wps.length&&Math.abs(wrapD(u.wps[0][0]-tx))<.01&&Math.abs(u.wps[0][1]-ty)<.01)u.wps.shift();v-=d}else{u.x+=dx/d*v;u.y+=dy/d*v;v=0}}
    u.x=wrapX(u.x);
    if(U.naval){const c=GX(u.x),r=GY(u.y),i=r*NAV.w+c;if(r<0||r>=NAV.h||!NAV.big[i]){u.x=ox;u.y=oy;const end=u.path[u.path.length-1];u.rpl=(u.rpl||0)+1;
      const p=end&&u.rpl<=4&&findPath(u.owner,u.x,u.y,end[0],end[1],isHuman(u.owner)?900000:150000,true);u.path=p&&!(p.length===1&&u.rpl>2)?p:[]}else if(!u.path.length)u.rpl=0;u.sea=true}
    else if(!U.air){const pid=cellAt(u.x,u.y);if(pid>=0&&!passO(u.owner,G.provs[pid].owner)){u.x=ox;u.y=oy;const end=u.path[u.path.length-1];u.rpl=(u.rpl||0)+1;
      const p=end&&u.rpl<=4&&findPath(u.owner,u.x,u.y,end[0],end[1],isHuman(u.owner)?400000:60000);u.path=p&&!(p.length===1&&u.rpl>2)?p:[]}else if(!u.path.length)u.rpl=0;
      const ns=cellAt(u.x,u.y)===-1;if(ns!==!!u.sea&&u.path.length){u.embT=G.t+(ns?.5:.3)}u.sea=ns}
    if(U.cap&&!u.sea&&u.path.length){const c=cityNear(u.x,u.y,CAPR);if(c&&c.id!==u.capSkip&&atWar(u.owner,c.owner)){u.capC=c.id;u.capT=G.t}}
    if(!u.path.length)u.force=false}}
// Defence bonus: forts and capitals for units standing in a friendly city; transports at sea are easy targets
function defMul(e){if(UNITS[e.t].naval)return 1;if(e.landT&&G.t<e.landT)return .6;if(e.sea&&!UNITS[e.t].air)return .7;const c=cityNear(e.x,e.y,.4*S);if(!c||!(c.owner===e.owner||friendly(c.owner,e.owner)))return 1+tf(nat(e.owner),'def');return (1+.25*c.b.fort+(nat(c.owner).capital===c.id?.1:0))*(1+tf(nat(e.owner),'def'))}
let lastBattleSfx=0;
function combat(dd){const dmg=new Map(),dmgBy=new Map();let pb=false;
  for(const u of G.units){u.eng=null;if(u.dead||!nat(u.owner).atWar)continue;const U=UNITS[u.t],R=U.rng*S;let best=null,bd=R*R;
    // anti-air (and anything else built to kill aircraft) goes for planes first
    const aaF=(U.vs.air||0)>=2;forNear(u.x,u.y,R,e=>{if(e.owner===u.owner||!vsOf(U,ecls(e))||!atWar(u.owner,e.owner))return;const d=((e.x-u.x)**2+(e.y-u.y)**2)*(aaF&&UNITS[e.t].air?.1:1);if(d<=bd){bd=d;best=e}});
    if(!best){// nothing to fight: bombers, artillery and big-gun ships shell the nearest enemy city in range instead
      const bk=BOMBARD[u.t];if(bk){let c=null,cd=R*R;for(const k of G.cities){const d=wrapD(k.x-u.x)**2+(k.y-u.y)**2;if(d<=cd&&atWar(u.owner,k.owner)){cd=d;c=k}}
        if(c){cityDamage(c,bk*uB(u)*dd*.6);u.bmb=c.id;if(U.air)flak(u,c,dmg,dmgBy);if(c.owner===G.player||u.owner===G.player)pb=true}else u.bmb=null}continue}
    u.bmb=null;u.eng=best.id;if(u.owner===G.player||best.owner===G.player)pb=true;
    const E=UNITS[best.t],n=nat(u.owner);
    const a=uB(u)*vsOf(U,ecls(best))*(1+u.xp*.6)*(IDEO[n.ideo].atk||1)*(1+tf(n,'atk')+(U.air?tf(n,'air'):U.naval?tf(n,'sea'):0))*(n.oilShort&&U.oil?.7:1)*(u.sea&&!U.air&&!U.naval?.5:1)*rr(.85,1.15);
    dmg.set(best,(dmg.get(best)||0)+a);dmgBy.set(best,u.owner);
    // bombers, artillery and big-gun warships fighting at a city also wreck the city itself
    const bk=BOMBARD[u.t];if(bk){const c=cityNear(best.x,best.y,.45*S);if(c&&atWar(u.owner,c.owner)){cityDamage(c,bk*uB(u)*dd);if(U.air)flak(u,c,dmg,dmgBy)}}u.xp=Math.min(1,u.xp+dd*.004)}
  for(const [e,a] of dmg){if(e.dead)continue;e.hitT=G.t;const E=UNITS[e.t];const loss=Math.min(uB(e)*.5,a*K_DMG*dd/(E.hp*defMul(e)));
    const fr=loss/Math.max(uB(e),1e-9);let men=loss*E.mp;e.n-=loss*E.B;casualties(nat(e.owner),loss*E.mp);if(e.cargo)for(const c of e.cargo){men+=unitMen(c)*fr;casualties(nat(c.owner),unitMen(c)*fr);c.n*=1-fr}
    const cw=warBetween(e.owner,dmgBy.get(e));if(cw){cw.cas=cw.cas||{};cw.cas[e.owner]=(cw.cas[e.owner]||0)+men}
    if(e.n<E.B*.02){killUnit(e);const shot=E.air&&e.flak===G.day;toP(e.owner,()=>feed(shot?`Our bombers were shot down by anti-air fire.`:`Our ${UNITS[e.t].n.toLowerCase()} were destroyed.`,'war',null,3000));if(shot)toP(dmgBy.get(e),()=>feed(`Our air defences shot down ${esc(nat(e.owner).name)}'s bombers.`,'good',null,3000))}}
  if(pb&&performance.now()-lastBattleSfx>4000){lastBattleSfx=performance.now();sfx('battle')}}
// City destruction (0-100, as in Rise of Nations): cuts the city's income by up to 80% and stops its growth until rebuilt
const BOMBARD={bomb:5,art:1.6,bb:2.5,cru:1};
// Bombers over a city are fired on by its air defences: every enemy anti-air gun within 1.2° of the city (on top of the
// AA's normal fire), plus the city's own flak, which grows with its forts, military base and size.
function flak(u,c,dmg,dmgBy){let a=.03+.07*(c.b.fort||0)+(c.b.base?.1:0)+(nat(c.owner).capital===c.id?.1:0)+(c.upop>2e6?.06:0),by=c.owner;
  forNear(c.x,c.y,1.2*S,e=>{if(e.dead||e.t!=='aa'||!atWar(u.owner,e.owner))return;if((e.x-c.x)**2+(e.y-c.y)**2<=(1.2*S)**2){a+=uB(e)*UNITS.aa.vs.air*.35;by=e.owner}});
  a*=rr(.8,1.2)*(1+tf(nat(by),'aa'));dmg.set(u,(dmg.get(u)||0)+a);if(!dmgBy.has(u))dmgBy.set(u,by);u.flak=G.day;if(u.n0==null)u.n0=u.n;
  // the raid is remembered (the AI defends and retaliates); once a day it angers the victim and wears on its people
  c.air=G.day;c.airBy=u.owner;if(c.airD!==G.day){c.airD=G.day;const V=nat(c.owner);addOp(c.owner,u.owner,-.6);V.warEx=addWarEx(V,.04+(c.dmg||0)*.002)}}
function cityDamage(c,v){c.dmg=Math.min(100,(c.dmg||0)+v*(1-(c.dmg||0)/110));c.dmgT=G.day}
function casualties(n,men){const c=G.cities[n.capital];if(c&&c.owner===n.id)c.pop=Math.max(1000,c.pop-men*.5);n.warEx=addWarEx(n,48*men/Math.max(n.pop,1e6)**.8*IDEO[n.ideo].we)}
// War exhaustion from losses, scaled to population and climbing ever more slowly as it gets high:
// a 40M nation losing 1M men gains ~30-40, a 5M nation losing 50K ~10, a 300M nation losing 100K ~1
const addWarEx=(n,x)=>Math.min(100,n.warEx+x*(1-tf(n,'we'))*(1-n.warEx/100)**1.5);

/* ---- Occupation ----
   Infantry and tanks standing within CAPR of an enemy city, with no defenders within 0.5°, occupy it.
   Speed grows with the number of troops and falls with the city's population, forts and capital status. */
const CAPR=.3*S;
function capRate(c,eq){return Math.min(3,eq/(Math.sqrt(c.upop)*45))/(1+.5*c.b.fort)*(nat(c.owner).capital===c.id?.6:1)}
function captureStep(dd){const by=new Map();
  for(const u of G.units){if(u.dead||!UNITS[u.t].naval||!nat(u.owner).atWar)continue;const c=cityNear(u.x,u.y,1.2*S);if(c&&atWar(u.owner,c.owner))c.blk=G.day}
  // troops fighting only aircraft overhead can still occupy; a fight with enemy ground forces stops them
  for(const u of G.units){if(u.dead||(u.sea&&u.path.length))continue;const U=UNITS[u.t];if(!U.cap||(u.path.length>1&&u.capC==null))continue;
    const c=cityNear(u.x,u.y,CAPR);if(!c||!atWar(u.owner,c.owner))continue;c.sg=G.t;if(u.eng!=null){const e=unitById(u.eng);if(e&&!UNITS[e.t].air)continue}let a=by.get(c);if(!a)by.set(c,a=[]);a.push(u)}
  for(const [c,list] of by){
    // the strongest attacker leads; allies taking turns keep the progress (it used to reset whenever the lead changed)
    const pw=new Map();for(const u of list)pw.set(u.owner,(pw.get(u.owner)||0)+u.n*(UNITS[u.t].eq||0)+1e-6);
    let lead=-1,lv=-1;for(const [o,v] of pw){const b=v*(c.cp&&c.cp.by===o?1.25:1);if(b>lv){lv=b;lead=o}}
    // defenders are enemy land troops within 0.5° (ships in the harbour and aircraft cannot hold a city)
    let def=null,dd2=1e18;forNear(c.x,c.y,.5*S,e=>{if(e.dead||UNITS[e.t].air||UNITS[e.t].naval||e.sea||!(e.owner===c.owner||friendly(e.owner,c.owner))||!atWar(lead,e.owner))return;
      const d=wrapD(e.x-c.x)**2+(e.y-c.y)**2;if(d<=(.5*S)**2&&d<dd2){dd2=d;def=e}});
    // a defender standing just out of gun range would stall the siege forever: idle attackers close in on it
    if(def){if(c.push!==G.day){c.push=G.day;for(const u of list){if(u.eng!=null||u.path.length||!vsOf(UNITS[u.t],ecls(def)))continue;
        if(wrapD(def.x-u.x)**2+(def.y-u.y)**2>(UNITS[u.t].rng*S*.85)**2){const keep=u.tc;if(orderMove(u,def.x,def.y,true))orderMove(u,c.x+rr(-.8,.8),c.y+rr(-.8,.8),true,true);u.tc=keep}}}continue}
    if(!c.cp||!friendly(c.cp.by,lead))c.cp={by:lead,p:0};else c.cp.by=lead;
    const eq=list.reduce((s,u)=>s+(friendly(u.owner,lead)?u.n*(UNITS[u.t].eq||0):0),0);c.cp.eq=eq;
    c.cp.p+=capRate(c,eq)*dd*(1+tf(nat(lead),'cap'));c.cp.t=G.t;G.capSet.add(c);if(c.cp.p>=1)capture(c,lead)}
  for(const c of G.capSet){if(!c.cp){G.capSet.delete(c);continue}if(c.cp.t<G.t-.01){c.cp.p-=dd*.4;if(c.cp.p<=0){c.cp=null;G.capSet.delete(c)}}}}
function capture(c,by){dropMissilesAt(c);
  const prev=c.owner,w=warBetween(by,prev);let nw=by;
  if(c.core!==prev&&c.core!==by&&nat(c.core).alive&&friendly(by,c.core))nw=c.core;
  if(!c.occ)c.occ={w:w?w.id:-1,from:prev};else if(c.occ.from===nw||c.core===nw)c.occ=null;
  c.owner=nw;c.cp=null;c.queue=[];G.capSet.delete(c);G.mapDirty=true;
  const Pn=nat(prev);
  if(Pn.capital===c.id){relocateCapital(Pn);Pn.stability-=12;toP(prev,()=>feed(`Our capital ${esc(c.name)} has fallen. The government relocated.`,'war'))}
  toP(nw,()=>{sfx('capture');if(Pn.capital===c.id||c.upop>1e6)feed(`We captured ${esc(c.name)}.`,'good',null,4000)});
  if(c.upop>3e5)toP(prev,()=>feed(`${esc(c.name)} was captured by ${esc(nat(nw).name)}.`,'war',null,5000));
  updateProv(G.provs[c.prov],w);
  // No automatic capitulation (as in Rise of Nations): wars end only through a peace deal or a forced peace
  // A nation that loses every city while at war is NOT removed: its government fights on in exile until a peace deal is signed
  if(!G.cities.some(x=>x.owner===prev)){if(Pn.rebel||!Pn.atWar)eliminate(prev,nw);else for(const h of humans())if(h===nw||friendly(h,nw))inCtx(h,()=>feed(`${flag(Pn,'sm')} <b>${esc(Pn.name)}</b> is fully occupied. The war goes on until you negotiate peace.`,'good',null,7000))}
}
// A province changes owner once every city in it is held by the same nation
function updateProv(p,w){const o=G.cities[p.cities[0]].owner;if(o===p.owner)return;for(const id of p.cities)if(G.cities[id].owner!==o)return;
  const prev=p.owner;p.owner=o;if(o===p.core||(p.occ&&p.occ.from===o))p.occ=null;else if(!p.occ)p.occ={w:w?w.id:-1,from:prev};
  G.bordersDirty=true;G.mapDirty=true;
  if(isHuman(o)){pushP(o);try{feed(`Province <b>${esc(p.name)}</b> is now under our control.`,'good',null,2500);}finally{popP()}}else if(isHuman(prev)){pushP(prev);try{feed(`We lost control of <b>${esc(p.name)}</b>.`,'war',null,3000)}finally{popP()}}}
function syncProvCities(p){for(const id of p.cities){const c=G.cities[id];c.owner=p.owner;c.core=p.core;c.occ=null;c.cp=null}}
function relocateCapital(n){let best=null;for(const c of G.cities)if(c.owner===n.id&&(!best||(c.core===n.id)>(best.core===n.id)||c.upop>best.upop&&(c.core===n.id)===(best.core===n.id)))best=c;n.capital=best?best.id:-1}

/* ---- Auto-capture: each auto unit heads for the nearest enemy city nobody else is going for ---- */
function autoStep(){const byO=new Map();for(const u of G.units)if(!u.dead&&u.auto&&UNITS[u.t].cap){if(!byO.has(u.owner))byO.set(u.owner,[]);byO.get(u.owner).push(u)}
  for(const [o,list] of byO){const en=G.cities.filter(c=>c.owner!==o&&atWar(o,c.owner));
    const claimed=new Set();
    for(const u of list){if(u.tc<0)continue;const c=G.cities[u.tc];if(atWar(o,c.owner)&&(u.path.length||cityNear(u.x,u.y,CAPR)===c))claimed.add(c.id);else{if(!atWar(o,c.owner))u.path=[];u.tc=-1}}
    if(!en.length)continue;let budget=isHuman(o)?14:6;
    // auto-capture only looks for cities within reach (~25° for the AI, ~40° for the player); a unit whose searches all fail rests 10 days
    const R2=(isHuman(o)?40:25)**2*S*S;
    for(const u of list){if(u.autoT!=null&&(!nat(u.autoT).alive||!atWar(o,u.autoT))){u.autoT=null;u.autoFail=0}
      if(u.tc>=0||u.eng!=null||budget<=0||(u.autoFail||0)>G.day)continue;
      // a unit told to auto-capture one country only goes for that country's cities (at any distance)
      // a chosen target with no cities left (all occupied already) moves on to its war allies, then to any enemy nearby
      let pool=u.autoT!=null?en.filter(c=>c.owner===u.autoT):en,lim=u.autoT!=null?Infinity:R2;u.autoWhy=null;
      if(u.autoT!=null&&!pool.length){const w=warBetween(o,u.autoT),sd=w&&sideOf(w,u.autoT);pool=sd?en.filter(c=>w[sd].includes(c.owner)):[];if(!pool.length){pool=en;lim=R2}u.autoWhy='none';
        if(isHuman(o)&&(G.autoNote||(G.autoNote={}))[u.autoT]!==G.day){pushP(o);try{G.autoNote[u.autoT]=G.day;if(!G.autoNoteT||G.day-G.autoNoteT>20){G.autoNoteT=G.day;feed(`${esc(nat(u.autoT).name)} holds no more cities. Units set to capture it move on to ${pool===en?'the nearest enemy cities':'its allies in the war'}.`,'warn',null,5000)}}finally{popP()}}}
      const cand=pool.map(c=>[c,wrapD(c.x-u.x)**2+(c.y-u.y)**2]).filter(a=>a[1]<lim).sort((a,b)=>a[1]-b[1]);if(!cand.length){u.autoFail=G.day+10;u.autoWhy='far';continue}
      const free=cand.filter(([c])=>!claimed.has(c.id));
      for(const [c] of (free.length?free:cand).filter(([c])=>!(UNREACH.get(o*1e5+c.id)>G.day)).slice(0,3)){budget--;const p=findPath(o,u.x,u.y,c.x,c.y,isHuman(o)?120000:30000);if(p){u.path=p;u.tc=c.id;claimed.add(c.id);break}
        UNREACH.set(o*1e5+c.id,G.day+15+((rnd()*10)|0))}if(u.tc<0){u.autoFail=G.day+(isHuman(o)?4:10);u.autoWhy='unreach'}}}}
// Cities an owner recently failed to find a route to (skipped by auto-capture for a couple of weeks)
const UNREACH=new Map();

/* ---- Merging and splitting ---- */
function mergeInto(a,b){if(b.cargo&&b.cargo.length){a.cargo=(a.cargo||[]).concat(b.cargo);b.cargo=[]}const tot=a.n+b.n;a.xp=(a.xp*a.n+b.xp*b.n)/tot;a.n=tot;a.auto=a.auto||b.auto;const s=G.sel.units.has(b.id);killUnit(b);if(s)G.sel.units.add(a.id)}
// Auto-merge: idle stacks of the same type and owner standing together combine
function autoMerge(){buildHash();const R=.25*S;
  for(const u of G.units){if(u.dead||!u.am||u.path.length||u.eng!=null||u.board!=null||u.land)continue;
    forNear(u.x,u.y,R,e=>{if(e===u||e.dead||u.dead||e.owner!==u.owner||e.t!==u.t||!e.am||e.path.length||e.eng!=null||e.board!=null||e.land)return;if((e.x-u.x)**2+(e.y-u.y)**2>R*R)return;mergeInto(u,e)})}
  pruneUnits()}
// Manual merge: same-type selected stacks within 1.5° of the biggest one fold into it
function mergeUnits(list){let merged=0,far=0;for(const t of UT){const l=list.filter(u=>u.t===t&&!u.dead).sort((a,b)=>b.n-a.n);if(l.length<2)continue;const a=l[0];
    for(const b of l.slice(1)){if((b.x-a.x)**2+(b.y-a.y)**2>(1.5*S)**2){far++;continue}mergeInto(a,b);merged++}}pruneUnits();return{merged,far}}
function splitUnit(u){const U=UNITS[u.t];if(u.n/2<U.B*MIN_SPLIT-1e-6)return null;u.n/=2;const v=spawnUnit(u.owner,u.t,u.n,u.x+rr(-1.2,1.2),u.y+rr(-1.2,1.2),{xp:u.xp,am:false,auto:u.auto});u.am=false;return v}

// After a peace, units left on land they may not enter are sent home
function expelUnits(){for(const u of G.units){if(u.dead||UNITS[u.t].air)continue;const v=cellAt(u.x,u.y);if(v<0||passO(u.owner,G.provs[v].owner))continue;
  u.path=[];u.auto=false;u.tc=-1;const n=nat(u.owner);let c=G.cities[n.capital];if(!c||c.owner!==u.owner)c=G.cities.find(x=>x.owner===u.owner);if(c){u.x=c.x+rr(-1,1);u.y=c.y+rr(-1,1)}else killUnit(u)}pruneUnits()}
// Warships caught on a lake or river sliver (older saves, or ones built before lakes were closed) move out to open sea,
// or back to one of their nation's ports; with neither nearby they are scrapped
function strandedShips(){for(const u of G.units){if(u.dead||!UNITS[u.t].naval)continue;const i=GY(u.y)*NAV.w+GX(u.x);if(NAV.big[i])continue;
  let sp=seaPointNear(u.x,u.y,16);if(!sp){const c=G.cities.find(c=>c.owner===u.owner&&c.coast&&c.b.port);if(c)sp=seaPointNear(c.x,c.y,4)}
  if(sp){u.x=sp[0];u.y=sp[1];u.path=[];u.eng=null}else{if(isHuman(u.owner)){pushP(u.owner);try{feed(`Our ${UNITS[u.t].n.toLowerCase()} stranded inland were scrapped.`,'war',null,3000);}finally{popP()}}killUnit(u)}}pruneUnits()}
