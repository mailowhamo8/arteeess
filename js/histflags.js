'use strict';
/* ================= HISTORICAL & ALTERNATE FLAGS =================
   Hand-drawn historical and alternate flags for many nations, chosen in the flag dialog (Politics tab) and flown by AI
   nations when they take the matching historical name or government. Drawn on a 60x40 grid (the canvas is 2x).
   Some historical flags carry symbols many people find offensive. They are marked s:1: while "Censor sensitive
   symbols" is on (Settings, off by default) a censored version is drawn instead. The AI never picks them either way. */
let CENSOR=(()=>{try{return localStorage.getItem('wo_censor')==='1'}catch(e){return false}})();
function setCensor(on){CENSOR=on;try{localStorage.setItem('wo_censor',on?'1':'0')}catch(e){}FGEN.clear();if(typeof BADGE!=='undefined')BADGE.clear();G.mapDirty=true}

/* ---- drawing helpers (x: 2d context, 60x40 units) ---- */
const hRC=(x,c,a,b,w,h)=>{x.fillStyle=c;x.fillRect(a,b,w,h)};
const hHS=(x,cs,y0=0,y1=40,x0=0,x1=60)=>{const h=(y1-y0)/cs.length;cs.forEach((c,i)=>hRC(x,c,x0,y0+i*h,x1-x0,h+.3))};
const VS=(x,cs,x0=0,x1=60,y0=0,y1=40)=>{const w=(x1-x0)/cs.length;cs.forEach((c,i)=>hRC(x,c,x0+i*w,y0,w+.3,y1-y0))};
function STAR(x,cx,cy,r,c,n=5,ir=.4,rot=-Math.PI/2){x.fillStyle=c;x.beginPath();for(let i=0;i<n*2;i++){const a=rot+i*Math.PI/n,q=i%2?r*ir:r;x.lineTo(cx+q*Math.cos(a),cy+q*Math.sin(a))}x.closePath();x.fill()}
function DISC(x,cx,cy,r,c){x.fillStyle=c;x.beginPath();x.arc(cx,cy,r,0,7);x.fill()}
function RING(x,cx,cy,r,c,w){x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.arc(cx,cy,r,0,7);x.stroke()}
function POLY(x,c,pts){x.fillStyle=c;x.beginPath();pts.forEach(([a,b])=>x.lineTo(a,b));x.closePath();x.fill()}
function LINE(x,c,w,pts){x.strokeStyle=c;x.lineWidth=w;x.lineCap='butt';x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.stroke()}
function CRES(x,cx,cy,r,c,bg,off=.32,rr=.8){DISC(x,cx,cy,r,c);DISC(x,cx+r*off,cy,r*rr,bg)}
function GCROSS(x,c,t,cx=30,cy=20){hRC(x,c,cx-t/2,0,t,40);hRC(x,c,0,cy-t/2,60,t)}
function SALT(x,c,t,x0=0,y0=0,w=60,h=40){x.save();x.beginPath();x.rect(x0,y0,w,h);x.clip();LINE(x,c,t,[[x0,y0],[x0+w,y0+h]]);LINE(x,c,t,[[x0+w,y0],[x0,y0+h]]);x.restore()}
// the Union Flag in a box; pre: before 1801 (no St Patrick's saltire)
function UNION(x,x0,y0,w,h,pre){hRC(x,'#012169',x0,y0,w,h);const s=h/30;SALT(x,'#fff',6*s,x0,y0,w,h);if(!pre)SALT(x,'#c8102e',2*s,x0,y0,w,h);
  hRC(x,'#fff',x0+w/2-5*s,y0,10*s,h);hRC(x,'#fff',x0,y0+h/2-5*s,w,10*s);hRC(x,'#c8102e',x0+w/2-3*s,y0,6*s,h);hRC(x,'#c8102e',x0,y0+h/2-3*s,w,6*s)}
function STRIPES(x,n,a,b,y0=0,y1=40){const h=(y1-y0)/n;for(let i=0;i<n;i++)hRC(x,i%2?b:a,0,y0+i*h,60,h+.3)}
function GRID(x,x0,y0,w,h,cols,rows,r,c,stag){for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){if(stag&&(i+j)%2)continue;STAR(x,x0+(i+.5)*w/cols,y0+(j+.5)*h/rows,r,c)}}
function STARRING(x,cx,cy,R,n,r,c){for(let i=0;i<n;i++){const a=-Math.PI/2+i*2*Math.PI/n;STAR(x,cx+R*Math.cos(a),cy+R*Math.sin(a),r,c)}}
function EAGLE(x,cx,cy,r,c,heads=1){const s=r/10,P=pts=>POLY(x,c,pts.map(([a,b])=>[cx+a*s,cy+b*s]));
  P([[-1.5,-4],[-10,-9],[-8.5,-5],[-10,-4],[-8,-1],[-9.5,0],[-6.5,1.5],[-7,3],[-2,2]]);P([[1.5,-4],[10,-9],[8.5,-5],[10,-4],[8,-1],[9.5,0],[6.5,1.5],[7,3],[2,2]]);
  P([[-2.4,-5],[2.4,-5],[2.6,3.5],[4.5,8.5],[-4.5,8.5],[-2.6,3.5]]);
  if(heads===2){DISC(x,cx-2.6*s,cy-6.6*s,1.7*s,c);DISC(x,cx+2.6*s,cy-6.6*s,1.7*s,c);P([[-4.3,-6.9],[-6,-6.2],[-4.2,-6]]);P([[4.3,-6.9],[6,-6.2],[4.2,-6]])}
  else{DISC(x,cx,cy-6.6*s,2.1*s,c);P([[1.8,-7.2],[4,-6.3],[1.8,-5.7]])}}
function CROWN(x,cx,cy,r,c){const s=r/10;POLY(x,c,[[cx-8*s,cy+4*s],[cx-9*s,cy-4*s],[cx-4*s,cy],[cx,cy-6*s],[cx+4*s,cy],[cx+9*s,cy-4*s],[cx+8*s,cy+4*s]]);DISC(x,cx,cy-7*s,1.6*s,c)}
function FLEUR(x,cx,cy,r,c){const s=r/10;x.fillStyle=c;x.beginPath();x.ellipse(cx,cy-3*s,2*s,6*s,0,0,7);x.fill();
  x.beginPath();x.ellipse(cx-4.4*s,cy-.5*s,1.8*s,5*s,-.75,0,7);x.fill();x.beginPath();x.ellipse(cx+4.4*s,cy-.5*s,1.8*s,5*s,.75,0,7);x.fill();
  hRC(x,c,cx-6*s,cy+2*s,12*s,2*s);POLY(x,c,[[cx-1.6*s,cy+4*s],[cx+1.6*s,cy+4*s],[cx,cy+9*s]])}
const MAPLE=[[0,-1],[.12,-.7],[.3,-.78],[.24,-.35],[.55,-.55],[.5,-.38],[.85,-.42],[.7,-.15],[.82,-.08],[.45,.2],[.5,.32],[.08,.3],[.06,.62],[-.06,.62],[-.08,.3],[-.5,.32],[-.45,.2],[-.82,-.08],[-.7,-.15],[-.85,-.42],[-.5,-.38],[-.55,-.55],[-.24,-.35],[-.3,-.78],[-.12,-.7]];
function LEAF(x,cx,cy,r,c){POLY(x,c,MAPLE.map(([a,b])=>[cx+a*r,cy+b*r]))}
function HAMMER(x,cx,cy,r,c){x.save();x.translate(cx,cy);x.strokeStyle=c;x.fillStyle=c;x.lineWidth=r*.24;x.beginPath();x.arc(.05*r,-.05*r,r*.68,Math.PI*.1,Math.PI*1.15);x.stroke();
  LINE(x,c,r*.26,[[-r*.42,r*.42],[-r*.82,r*.82]]);x.rotate(-Math.PI/4);x.fillRect(-r*.1,-r*.6,r*.2,r*1.45);x.fillRect(-r*.42,-r*.82,r*.84,r*.32);x.restore()}
function RAYS(x,cx,cy,r,c,n=12,ir=.55,rot=-Math.PI/2){STAR(x,cx,cy,r,c,n,ir,rot)}
function SUNBURST(x,cx,cy,c,n=16,rot=0){x.fillStyle=c;for(let i=0;i<n;i++){const a=rot+i*2*Math.PI/n,b=a+Math.PI/n;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+99*Math.cos(a),cy+99*Math.sin(a));x.lineTo(cx+99*Math.cos(b),cy+99*Math.sin(b));x.fill()}}
function WHEEL(x,cx,cy,r,c,n=24){RING(x,cx,cy,r,c,r*.16);x.strokeStyle=c;x.lineWidth=r*.08;x.beginPath();for(let i=0;i<n;i++){const a=i*2*Math.PI/n;x.moveTo(cx,cy);x.lineTo(cx+r*Math.cos(a),cy+r*Math.sin(a))}x.stroke();DISC(x,cx,cy,r*.2,c)}
function LION(x,cx,cy,r,c,face=1){const s=r/10;x.save();x.translate(cx,cy);x.scale(face,1);x.fillStyle=c;
  x.beginPath();x.ellipse(-1*s,0,6*s,3.2*s,0,0,7);x.fill();DISC(x,5.5*s,-2.8*s,3*s,c);
  for(const lx of [-5.5,-3,2,4])hRC(x,c,lx*s,1.5*s,1.4*s,5*s);LINE(x,c,1.1*s,[[-6.5*s,-.5*s],[-9*s,-3.5*s],[-8*s,-6.5*s]]);x.restore()}
function TAEGUK(x,cx,cy,r,rot=-.59){x.save();x.translate(cx,cy);x.rotate(rot);DISC(x,0,0,r,'#0047a0');x.fillStyle='#cd2e3a';x.beginPath();x.arc(0,0,r,Math.PI,0);x.fill();
  DISC(x,r/2,0,r/2,'#0047a0');DISC(x,-r/2,0,r/2,'#cd2e3a');x.restore()}
function TRIG(x,cx,cy,pat,s=1){const ang=Math.atan2(cy-20,cx-30)+Math.PI/2;x.save();x.translate(cx,cy);x.rotate(ang);x.fillStyle='#000';
  pat.forEach((b,i)=>{const y=(i-1)*2.3*s;if(b)x.fillRect(-4.5*s,y-.8*s,9*s,1.6*s);else{x.fillRect(-4.5*s,y-.8*s,4*s,1.6*s);x.fillRect(.5*s,y-.8*s,4*s,1.6*s)}});x.restore()}
function SHIELD(x,cx,cy,w,h,c){POLY(x,c,[[cx-w/2,cy-h/2],[cx+w/2,cy-h/2],[cx+w/2,cy+h*.1],[cx,cy+h/2],[cx-w/2,cy+h*.1]])}
function SCRIPT(x,c,x0,y0,w,rows=1){x.strokeStyle=c;x.lineWidth=1.1;for(let j=0;j<rows;j++){x.beginPath();for(let i=0;i<=w;i+=1){const y=y0+j*4+Math.sin(i*1.7+j)*1.2;i?x.lineTo(x0+i,y):x.moveTo(x0+i,y)}x.stroke()}}
const TRICOL_FR=x=>VS(x,['#002395','#fff','#ed2939']),TRICOL_IT=x=>VS(x,['#009246','#fff','#ce2b37']);
const SWASTIKA=(x,cx,cy,r,c)=>{x.save();x.translate(cx,cy);x.rotate(Math.PI/4);const t=r*.24;x.fillStyle=c;
  x.fillRect(-t/2,-r,t,2*r);x.fillRect(-r,-t/2,2*r,t);x.fillRect(-t/2,-r,r+t/2,t);x.fillRect(r-t,-t/2,t,r+t/2);x.fillRect(-r,r-t,r+t/2,t);x.fillRect(-r,-r,t,r+t/2);x.restore()};

/* ---- the flags: key 'ISO:id' -> {n: name, d: draw, s: sensitive, c: censored draw, nm: matching historical name,
   ideo: matching government (the AI may switch to it when it takes that name or government)} ---- */
const HFLAGS=new Map();
function HF(iso,id,o){o.k=iso+':'+id;o.iso=iso;HFLAGS.set(o.k,o)}
const UNION_FULL=x=>UNION(x,0,0,60,40);
// USA
HF('US','grand',{n:'Grand Union Flag (1775)',d:x=>{STRIPES(x,13,'#b22234','#fff');UNION(x,0,0,26,21.5,true)}});
HF('US','ross',{n:'Betsy Ross flag (1777)',d:x=>{STRIPES(x,13,'#b22234','#fff');hRC(x,'#3c3b6e',0,0,26,21.5);STARRING(x,13,10.8,7,13,1.6,'#fff')}});
HF('US','48',{n:'48-star flag (1912)',d:x=>{STRIPES(x,13,'#b22234','#fff');hRC(x,'#3c3b6e',0,0,26,21.5);GRID(x,1,1,24,19.5,8,6,1.05,'#fff')}});
const BONNIE=x=>{hRC(x,'#0f3f8f',0,0,60,40);STAR(x,30,20,9,'#fff')};
HF('US','bonnie',{n:'Bonnie Blue Flag (1810)',d:BONNIE});
HF('US','csa1',{n:'Confederate States: Stars and Bars (1861)',s:1,d:x=>{hHS(x,['#c8102e','#fff','#c8102e']);hRC(x,'#002868',0,0,26,26.7);STARRING(x,13,13.3,7,7,1.9,'#fff')},c:BONNIE});
HF('US','csab',{n:'Confederate battle flag',s:1,d:x=>{hRC(x,'#c8102e',0,0,60,40);SALT(x,'#fff',9);SALT(x,'#002868',6.5);
  for(let i=-3;i<=3;i++){const t=i/3.4;STAR(x,30+t*27,20+t*18,1.7,'#fff');if(i)STAR(x,30-t*27,20+t*18,1.7,'#fff')}},c:BONNIE});
// Canada
HF('CA','union',{n:'Royal Union Flag (1867)',d:UNION_FULL});
HF('CA','red',{n:'Canadian Red Ensign (1957)',d:x=>{hRC(x,'#c8102e',0,0,60,40);UNION(x,0,0,30,20);SHIELD(x,45,22,11,14,'#f4f4f4');
  hRC(x,'#c8102e',39.5,15,5.5,4);hRC(x,'#f2c230',45,15,5.5,4);hRC(x,'#1d5fb4',39.5,19,5.5,4);hRC(x,'#f4f4f4',45,19,5.5,4);LEAF(x,45,25.5,2.6,'#c8102e')}});
HF('CA','pearson',{n:'Pearson Pennant (1964 proposal)',d:x=>{hRC(x,'#1a4fa0',0,0,60,40);hRC(x,'#fff',13,0,34,40);LEAF(x,22.5,20,6,'#c8102e');LEAF(x,30,20,6,'#c8102e');LEAF(x,37.5,20,6,'#c8102e')}});
// Mexico
HF('MX','emp1',{n:'First Mexican Empire (1821)',nm:'Mexican Empire',ideo:'mon',d:x=>{VS(x,['#006847','#fff','#ce1126']);EAGLE(x,30,21.5,6.5,'#6b4a1e');CROWN(x,30,11,3.5,'#d4a017')}});
HF('MX','trig',{n:'Army of the Three Guarantees (1821)',d:x=>{x.save();x.beginPath();x.rect(0,0,60,40);x.clip();
  for(const [c,o] of [['#fff',-1],['#006847',0],['#ce1126',1]]){x.fillStyle=c;x.beginPath();x.moveTo(-20+o*26,40);x.lineTo(6+o*26,40);x.lineTo(46+o*26,0);x.lineTo(20+o*26,0);x.fill()}x.restore();
  STAR(x,10,32,3,'#f2c230');STAR(x,30,20,3,'#f2c230');STAR(x,50,8,3,'#f2c230')}});
HF('MX','rep1823',{n:'First Mexican Republic (1823)',d:x=>{VS(x,['#006847','#fff','#ce1126']);EAGLE(x,30,20,6.5,'#6b4a1e')}});
// Russia
HF('RU','imp',{n:'Russian Empire (1858)',nm:'Russian Empire',ideo:'mon',d:x=>hHS(x,['#000','#f6c700','#fff'])});
HF('RU','tsar',{n:'Imperial Standard (Tsardom)',nm:'Tsardom of Russia',ideo:'mon',d:x=>{hRC(x,'#f6c700',0,0,60,40);EAGLE(x,30,21,9,'#111',2);CROWN(x,30,8,3.5,'#111')}});
const SOVIET=x=>{hRC(x,'#cc0000',0,0,60,40);HAMMER(x,11,10,5.2,'#ffd700');x.strokeStyle='#ffd700';x.lineWidth=.6;x.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?1.1:2.6;x.lineTo(11+q*Math.cos(a),3.3+q*Math.sin(a))}x.closePath();x.stroke()};
HF('RU','su',{n:'Soviet Union (1923)',nm:'Soviet Union',ideo:'com',d:SOVIET});
HF('RU','rsfsr',{n:'Russian SFSR (1954)',ideo:'com',d:x=>{hRC(x,'#cc0000',0,0,60,40);hRC(x,'#0039a6',0,0,7.5,40);HAMMER(x,15,9,4.5,'#ffd700')}});
// China
HF('CN','roc',{n:'Republic of China (1928)',nm:'Republic of China',ideo:'dem',d:x=>{hRC(x,'#fe0000',0,0,60,40);hRC(x,'#000095',0,0,30,20);RAYS(x,15,10,7.5,'#fff',12,.58);DISC(x,15,10,4.2,'#000095');DISC(x,15,10,3.5,'#fff')}});
HF('CN','five',{n:'Five Races Under One Union (1912)',d:x=>hHS(x,['#d72828','#f8d417','#3b6ec8','#fff','#111'])});
HF('CN','qing',{n:'Qing dynasty dragon flag (1889)',nm:'Chinese Empire',ideo:'mon',d:x=>{hRC(x,'#f7d117',0,0,60,40);DISC(x,10,9,4,'#d52b1e');
  LINE(x,'#1c4fa1',3.4,[[50,30],[44,22],[36,30],[28,20],[20,28],[16,18]]);DISC(x,15,16,3.4,'#1c4fa1');LINE(x,'#1c4fa1',1,[[12,14],[9,11]]);for(const [a,b] of [[44,26],[32,26],[22,24]])LINE(x,'#1c4fa1',1.2,[[a,b],[a-2,b+5]])}});
HF('CN','manchu',{n:'Manchukuo (1932)',d:x=>{hRC(x,'#f7d117',0,0,60,40);hHS(x,['#c8102e','#1c3f94','#fff','#111'],0,20,0,30)}});
HF('CN','csr',{n:'Chinese Soviet Republic (1931)',ideo:'com',d:x=>{hRC(x,'#c8102e',0,0,60,40);DISC(x,30,20,8,'#f2c230');DISC(x,30,20,6.4,'#c8102e');HAMMER(x,30,20,5,'#f2c230')}});
// Taiwan
HF('TW','formosa',{n:'Republic of Formosa (1895)',d:x=>{hRC(x,'#1c4fa1',0,0,60,40);x.save();x.translate(30,22);x.fillStyle='#f7d117';x.beginPath();x.ellipse(0,0,13,5,0,0,7);x.fill();DISC(x,12,-4,5,'#f7d117');
  LINE(x,'#f7d117',1.8,[[-12,-1],[-18,-8],[-14,-13]]);for(const lx of [-10,-5,4,9])hRC(x,'#f7d117',lx,2,2.2,8);for(const sx of [-6,-1,4])LINE(x,'#111',1,[[sx,-4.5],[sx+1.5,4.5]]);x.restore()}});
HF('TW','kmt',{n:'Kuomintang: Blue Sky, White Sun',d:x=>{hRC(x,'#000095',0,0,60,40);RAYS(x,30,20,14,'#fff',12,.58);DISC(x,30,20,7.8,'#000095');DISC(x,30,20,6.6,'#fff')}});
HF('TW','ind',{n:'Taiwanese independence (proposal)',d:x=>{hRC(x,'#1f8a3b',0,0,60,40);DISC(x,30,20,12,'#fff');x.save();x.translate(30,20);x.rotate(.35);x.fillStyle='#1f8a3b';x.beginPath();x.ellipse(0,0,4,9.5,0,0,7);x.fill();x.restore()}});
// Korea (both)
const KOREA_OLD=x=>{hRC(x,'#fff',0,0,60,40);TAEGUK(x,30,20,9.5);TRIG(x,15,10,[1,1,1]);TRIG(x,45,30,[0,0,0]);TRIG(x,45,10,[0,1,0]);TRIG(x,15,30,[1,0,1])};
const KOREA_UNI=x=>{hRC(x,'#fff',0,0,60,40);POLY(x,'#3e86d6',[[33,6],[38,5],[40,9],[37,13],[38,18],[36,24],[33,30],[29,33],[25,31],[26,26],[24,22],[27,18],[26,14],[29,11]]);DISC(x,22,36,1.4,'#3e86d6');DISC(x,44,17,.9,'#3e86d6')};
for(const iso of ['KR','KP']){HF(iso,'emp',{n:'Korean Empire (1899)',nm:'Korean Empire',ideo:'mon',d:x=>{hRC(x,'#fff',0,0,60,40);TAEGUK(x,30,20,9.5,.59);TRIG(x,15,10,[1,0,1]);TRIG(x,45,30,[0,1,0]);TRIG(x,45,10,[0,0,0]);TRIG(x,15,30,[1,1,1])}});
  HF(iso,'tae',{n:'Taegukgi (1883)',d:KOREA_OLD});HF(iso,'uni',{n:'Korean Unification Flag',nm:'Korea',d:KOREA_UNI})}
// Japan
const HINO=x=>{hRC(x,'#fff',0,0,60,40);DISC(x,30,20,12,'#bc002d')};
HF('JP','rs',{n:'Rising Sun Flag',nm:'Empire of Japan',ideo:'mon',s:1,d:x=>{hRC(x,'#fff',0,0,60,40);SUNBURST(x,26,20,'#bc002d',16,Math.PI/32);DISC(x,26,20,9,'#bc002d')},c:HINO});
HF('JP','toku',{n:'Tokugawa shogunate',d:x=>{hRC(x,'#fff',0,0,60,40);DISC(x,30,20,11,'#111');DISC(x,30,20,9.6,'#fff');for(let i=0;i<3;i++){const a=-Math.PI/2+i*2*Math.PI/3;DISC(x,30+4.5*Math.cos(a),20+4.5*Math.sin(a),3.6,'#111')}}});
HF('JP','imp',{n:'Imperial Standard (Chrysanthemum)',ideo:'mon',d:x=>{hRC(x,'#c8102e',0,0,60,40);RAYS(x,30,20,11,'#f2c230',16,.55);DISC(x,30,20,4,'#f2c230');RING(x,30,20,4,'#c8102e',.5)}});
// France
HF('FR','roy',{n:'Royal Standard of the Kingdom of France',nm:'Kingdom of France',ideo:'mon',d:x=>{hRC(x,'#1c3f94',0,0,60,40);FLEUR(x,20,13,6,'#f2c230');FLEUR(x,40,13,6,'#f2c230');FLEUR(x,30,29,6,'#f2c230')}});
HF('FR','bour',{n:'Bourbon Restoration (1815)',ideo:'mon',d:x=>{hRC(x,'#fff',0,0,60,40);for(let j=0;j<3;j++)for(let i=0;i<4;i++)FLEUR(x,9+i*14+(j%2)*7,8+j*12,3.2,'#e1b12c')}});
HF('FR','emp',{n:'First French Empire (1804)',nm:'French Empire',ideo:'mon',d:x=>{TRICOL_FR(x);EAGLE(x,30,21,6.5,'#d4a017');CROWN(x,30,10.5,3,'#d4a017')}});
HF('FR','vichy',{n:'Vichy France (1940)',s:1,d:x=>{TRICOL_FR(x);LINE(x,'#d4a017',1.4,[[30,9],[30,32]]);
  x.fillStyle='#d4a017';x.beginPath();x.arc(30,15,6,Math.PI*.5,Math.PI*1.5);x.fill();x.fillStyle='#d4a017';x.beginPath();x.arc(30,15,6,-Math.PI*.5,Math.PI*.5);x.fill();hRC(x,'#fff',29.3,9,1.4,12);STAR(x,30,30,2,'#d4a017',7)},c:TRICOL_FR});
HF('FR','free',{n:'Free France (1940)',d:x=>{TRICOL_FR(x);hRC(x,'#ed2939',29,10,2,22);hRC(x,'#ed2939',26,14,8,2);hRC(x,'#ed2939',24.5,19,11,2)}});
HF('FR','commune',{n:'Paris Commune (1871)',ideo:'com',d:x=>hRC(x,'#c8102e',0,0,60,40)});
// Germany
HF('DE','emp',{n:'German Empire (1871)',nm:'German Empire',ideo:'mon',d:x=>hHS(x,['#000','#fff','#dd0000'])});
HF('DE','war',{n:'Imperial War Ensign (1903)',ideo:'mon',d:x=>{hRC(x,'#fff',0,0,60,40);hRC(x,'#111',20,0,4.5,40);hRC(x,'#111',0,17.7,60,4.5);hHS(x,['#000','#fff','#dd0000'],0,14,0,17);DISC(x,22.25,20,6.5,'#fff');EAGLE(x,22.25,20.5,5,'#111')}});
HF('DE','prus',{n:'Kingdom of Prussia',nm:'Kingdom of Prussia',ideo:'mon',d:x=>{hRC(x,'#fff',0,0,60,40);EAGLE(x,30,21,9,'#111');CROWN(x,30,9,3,'#d4a017')}});
HF('DE','hre',{n:'Holy Roman Empire',nm:'Holy Roman Empire',ideo:'mon',d:x=>{hRC(x,'#f6c700',0,0,60,40);EAGLE(x,30,21,9,'#111',2)}});
HF('DE','gdr',{n:'German Democratic Republic (1959)',nm:'German Democratic Republic',ideo:'com',d:x=>{hHS(x,['#000','#dd0000','#ffce00']);DISC(x,30,20,7.4,'#ffce00');DISC(x,30,20,6.2,'#dd0000');
  x.save();x.translate(30,20);LINE(x,'#ffce00',1.2,[[-3,4],[0,-4],[3,4]]);x.rotate(-.5);hRC(x,'#ffce00',-.6,-4,1.2,8);hRC(x,'#ffce00',-2.2,-4.5,4.4,1.6);x.restore()}});
const NAZI_C=x=>{hRC(x,'#dd0000',0,0,60,40);DISC(x,26,20,11,'#fff');hRC(x,'#111',24,12,4,16);hRC(x,'#111',18,18,16,4)};
HF('DE','reich',{n:'Nazi Germany (1935)',s:1,d:x=>{hRC(x,'#dd0000',0,0,60,40);DISC(x,26,20,11,'#fff');SWASTIKA(x,26,20,7.2,'#111')},c:NAZI_C});
// Poland
HF('PL','king',{n:'Kingdom of Poland',nm:'Kingdom of Poland',ideo:'mon',d:x=>{hRC(x,'#dc143c',0,0,60,40);EAGLE(x,30,22,8,'#fff');CROWN(x,30,10,3,'#f2c230')}});
HF('PL','plc',{n:'Polish–Lithuanian Commonwealth',nm:'Polish-Lithuanian Commonwealth',d:x=>hHS(x,['#dc143c','#fff','#1c3f94'])});
HF('PL','ens',{n:'Polish Republic state flag (1927)',d:x=>{hHS(x,['#fff','#dc143c']);SHIELD(x,30,13,9,11,'#dc143c');EAGLE(x,30,13.5,3.5,'#fff')}});
// United Kingdom
HF('GB','gb',{n:'Kingdom of Great Britain (1707)',nm:'Great Britain',d:x=>UNION(x,0,0,60,40,true)});
HF('GB','eng',{n:"England: St George's Cross",d:x=>{hRC(x,'#fff',0,0,60,40);GCROSS(x,'#ce1124',8)}});
HF('GB','red',{n:'Red Ensign',nm:'British Empire',ideo:'mon',d:x=>{hRC(x,'#c8102e',0,0,60,40);UNION(x,0,0,30,20)}});
HF('GB','blue',{n:'Blue Ensign',d:x=>{hRC(x,'#012169',0,0,60,40);UNION(x,0,0,30,20)}});
HF('GB','royal',{n:'Royal Standard',ideo:'mon',d:x=>{hRC(x,'#c8102e',0,0,30,20);hRC(x,'#f2c230',30,0,30,20);hRC(x,'#1c3f94',0,20,30,20);hRC(x,'#c8102e',30,20,30,20);
  for(const [ox,oy] of [[0,0],[30,20]])for(let i=0;i<3;i++)LION(x,ox+15,oy+4.5+i*5.5,2.4,'#f2c230');LION(x,45,10,5,'#c8102e');
  x.save();x.translate(15,30);LINE(x,'#f2c230',1.2,[[-4,5],[-4,-4],[3,-5],[4,5],[-4,5]]);for(let i=-2;i<=2;i++)LINE(x,'#f2c230',.5,[[i*1.3,-4],[i*1.3,5]]);x.restore()}});
// Denmark
HF('DK','kalmar',{n:'Kalmar Union',nm:'Kalmar Union',ideo:'mon',d:x=>{hRC(x,'#f6c700',0,0,60,40);GCROSS(x,'#c8102e',6,21,20)}});
HF('DK','sh',{n:'Schleswig-Holstein',d:x=>hHS(x,['#1c3f94','#fff','#c8102e'])});
HF('NO','kalmar',HFLAGS.get('DK:kalmar')&&{...HFLAGS.get('DK:kalmar')});HF('SE','kalmar',{...HFLAGS.get('DK:kalmar')});
// Italy
HF('IT','king',{n:'Kingdom of Italy (1861)',nm:'Kingdom of Italy',ideo:'mon',d:x=>{TRICOL_IT(x);SHIELD(x,30,20,9,12,'#1c3f94');SHIELD(x,30,20,7.4,10.2,'#c8102e');hRC(x,'#fff',29,15.2,2,9);hRC(x,'#fff',26.6,18.4,6.8,2);CROWN(x,30,10.5,2.6,'#f2c230')}});
HF('IT','rsi',{n:'Italian Social Republic (1943)',s:1,d:x=>{TRICOL_IT(x);EAGLE(x,30,18,6.5,'#111');hRC(x,'#8a6d3b',28.6,20,2.8,10)},c:TRICOL_IT});
HF('IT','papal',{n:'Papal States (1825)',ideo:'the',d:x=>{VS(x,['#ffe000','#fff'],0,60);LINE(x,'#d4a017',1.6,[[37,12],[53,28]]);LINE(x,'#9aa0a6',1.6,[[53,12],[37,28]]);CROWN(x,45,8.5,2.5,'#d4a017')}});
HF('IT','cisp',{n:'Cispadane Republic (1797)',d:x=>hHS(x,['#c8102e','#fff','#009246'])});
HF('IT','ven',{n:'Republic of Venice',d:x=>{hRC(x,'#a3142b',0,0,60,40);LION(x,30,20,8,'#f2c230',-1)}});
// India
HF('IN','raj',{n:'British Raj: Star of India ensign',d:x=>{hRC(x,'#c8102e',0,0,60,40);UNION(x,0,0,30,20);DISC(x,45,25,7,'#1c3f94');RING(x,45,25,7,'#f2c230',1);STAR(x,45,25,4,'#fff')}});
HF('IN','swaraj',{n:'Swaraj flag (1931)',d:x=>{hHS(x,['#ff9933','#fff','#138808']);WHEEL(x,30,20,5,'#000080',12)}});
HF('IN','mughal',{n:'Mughal Empire',nm:'Mughal Empire',ideo:'mon',d:x=>{hRC(x,'#0f7a3d',0,0,60,40);CRES(x,30,20,9,'#f2c230','#0f7a3d');RAYS(x,36,20,3.2,'#f2c230',8,.5)}});
HF('IN','maratha',{n:'Maratha Empire (Bhagwa Dhwaj)',nm:'Maratha Empire',ideo:'mon',d:x=>hRC(x,'#f37d16',0,0,60,40)});
// Israel
HF('IL','mand',{n:'Mandatory Palestine ensign',d:x=>{hRC(x,'#c8102e',0,0,60,40);UNION(x,0,0,30,20);DISC(x,45,26,7,'#fff');SCRIPT(x,'#111',40,25,10)}});
HF('IL','prop',{n:'1948 proposal (seven stars)',d:x=>{hRC(x,'#fff',0,0,60,40);hRC(x,'#0038b8',0,6,60,4);hRC(x,'#0038b8',0,30,60,4);STARRING(x,30,20,6.5,7,1.9,'#d4a017')}});
// Iran
HF('IR','pah',{n:'Imperial State of Iran (1964)',nm:'Imperial State of Iran',ideo:'mon',d:x=>{hHS(x,['#239f40','#fff','#da0000']);RAYS(x,32,17,4.5,'#f2c230',12,.6);LION(x,30,21.5,4.5,'#d4a017',1);LINE(x,'#d4a017',.8,[[34,19],[37,14]])}});
HF('IR','saf',{n:'Safavid Persia',nm:'Persia',d:x=>{hRC(x,'#1f8a3b',0,0,60,40);RAYS(x,34,14,6,'#f2c230',12,.6);LION(x,30,24,7,'#f2c230',1)}});
// Saudi Arabia
HF('SA','revolt',{n:'Arab Revolt / Kingdom of Hejaz (1917)',nm:'Kingdom of Hejaz and Nejd',ideo:'mon',d:x=>{hHS(x,['#000','#007a3d','#fff']);POLY(x,'#ce1126',[[0,0],[22,20],[0,40]])}});
HF('SA','hn',{n:'Kingdom of Hejaz and Nejd (1926)',ideo:'mon',d:x=>{hRC(x,'#006c35',0,0,60,40);hRC(x,'#fff',0,0,12,40);SCRIPT(x,'#fff',20,14,32,2);LINE(x,'#fff',1.4,[[20,28],[50,28]]);hRC(x,'#fff',48,26,1.4,4)}});
HF('SA','first',{n:'First Saudi State (Diriyah)',ideo:'the',d:x=>{hRC(x,'#006c35',0,0,60,40);SCRIPT(x,'#fff',12,16,36,2)}});
// others
HF('BR','emp',{n:'Empire of Brazil (1822)',nm:'Empire of Brazil',ideo:'mon',d:x=>{hRC(x,'#009b3a',0,0,60,40);POLY(x,'#fedf00',[[6,20],[30,4],[54,20],[30,36]]);SHIELD(x,30,21,10,12,'#009b3a');RING(x,30,21,4,'#fedf00',.8);CROWN(x,30,12,3,'#d4a017')}});
HF('BR','usb',{n:'United States of Brazil (1889)',nm:'United States of Brazil',d:x=>{STRIPES(x,13,'#009b3a','#fedf00');hRC(x,'#002776',0,0,26,21.5);GRID(x,1,1,24,19.5,5,4,1.3,'#fff')}});
HF('ES','rep',{n:'Second Spanish Republic (1931)',nm:'Spanish Republic',ideo:'dem',d:x=>hHS(x,['#da121a','#f1bf00','#6b2c91'])});
HF('ES','king',{n:'Kingdom of Spain (1785)',nm:'Kingdom of Spain',ideo:'mon',d:x=>{hHS(x,['#aa151b','#f1bf00','#f1bf00','#aa151b']);CROWN(x,18,20,4,'#aa151b')}});
HF('ES','burg',{n:'Cross of Burgundy',ideo:'mon',d:x=>{hRC(x,'#fff',0,0,60,40);SALT(x,'#c8102e',4.5)}});
const ES_PLAIN=x=>hHS(x,['#aa151b','#f1bf00','#f1bf00','#aa151b']);
HF('ES','franco',{n:'Francoist Spain (1945)',s:1,d:x=>{ES_PLAIN(x);EAGLE(x,30,20,8,'#111');SHIELD(x,30,21,6,7,'#aa151b')},c:ES_PLAIN});
HF('TR','ott',{n:'Ottoman Empire (1844)',nm:'Ottoman Empire',ideo:'mon',d:x=>{hRC(x,'#c8102e',0,0,60,40);CRES(x,24,20,9,'#fff','#c8102e',.3,.78);STAR(x,34,20,4,'#fff',5,.4,Math.PI)}});
HF('TR','cal',{n:'Ottoman Caliphate banner',nm:'Ottoman Caliphate',ideo:'the',d:x=>{hRC(x,'#0b6b3a',0,0,60,40);CRES(x,26,20,9,'#fff','#0b6b3a',.3,.78);STAR(x,35,20,3.6,'#fff',5,.4,Math.PI)}});
const ZA_PLAIN=x=>hHS(x,['#f77f00','#fff','#002395']);
HF('ZA','union',{n:'Union of South Africa (1928)',s:1,d:x=>{ZA_PLAIN(x);UNION(x,21,15.5,6,4.5);hRC(x,'#f77f00',27.5,15.5,5,4.5);hRC(x,'#fff',28.3,16.3,3.4,2.9);VS(x,['#c8102e','#fff','#002395'],33,39,15.5,20);hRC(x,'#007a3d',33,15.5,1.8,4.5)},c:ZA_PLAIN});
HF('ZA','vier',{n:'South African Republic (Vierkleur)',d:x=>{hHS(x,['#c8102e','#fff','#002395']);hRC(x,'#007a3d',0,0,15,40)}});
const RH_PLAIN=x=>VS(x,['#008751','#fff','#008751']);
HF('ZW','rhod',{n:'Rhodesia (1968)',s:1,d:x=>{RH_PLAIN(x);SHIELD(x,30,19,8,10,'#008751');LINE(x,'#d4a017',1,[[26,15],[34,15]]);LION(x,30,13,2.2,'#c8102e')},c:RH_PLAIN});
HF('UA','ssr',{n:'Ukrainian SSR (1949)',ideo:'com',d:x=>{hHS(x,['#cc0000','#cc0000','#0057b7']);HAMMER(x,10,8,4,'#ffd700')}});
HF('AT','hab',{n:'Habsburg Monarchy',nm:'Austrian Empire',ideo:'mon',d:x=>hHS(x,['#000','#f6c700'])});
HF('AT','auhu',{n:'Austria-Hungary (civil ensign)',nm:'Austria-Hungary',ideo:'mon',d:x=>{hHS(x,['#c8102e','#fff','#c8102e'],0,40,0,30);hHS(x,['#c8102e','#fff','#007a3d'],0,40,30,60);SHIELD(x,22,20,5,7,'#c8102e');SHIELD(x,38,20,5,7,'#c8102e');CROWN(x,22,14,1.8,'#d4a017');CROWN(x,38,14,1.8,'#d4a017')}});
HF('HU','king',{n:'Kingdom of Hungary',nm:'Kingdom of Hungary',ideo:'mon',d:x=>{hHS(x,['#ce2939','#fff','#477050']);SHIELD(x,30,21,7,9,'#ce2939');hRC(x,'#fff',29.3,17,1.4,7);hRC(x,'#fff',27.5,19,5,1.4);CROWN(x,30,13.5,2.4,'#d4a017')}});
HF('EG','king',{n:'Kingdom of Egypt (1923)',nm:'Kingdom of Egypt',ideo:'mon',d:x=>{hRC(x,'#0b8a3c',0,0,60,40);CRES(x,27,20,10,'#fff','#0b8a3c',.32,.8);STAR(x,33,13,2.4,'#fff');STAR(x,35.5,20,2.4,'#fff');STAR(x,33,27,2.4,'#fff')}});
const UAR=x=>{hHS(x,['#ce1126','#fff','#000']);STAR(x,22,20,3.4,'#007a3d');STAR(x,38,20,3.4,'#007a3d')};
HF('EG','uar',{n:'United Arab Republic (1958)',nm:'United Arab Republic',d:UAR});HF('SY','uar',{n:'United Arab Republic (1958)',nm:'United Arab Republic',d:UAR});
HF('GR','king',{n:'Kingdom of Greece',nm:'Kingdom of Greece',ideo:'mon',d:x=>{hRC(x,'#0d5eaf',0,0,60,40);GCROSS(x,'#fff',8);CROWN(x,30,20,2.6,'#d4a017')}});
HF('GR','byz',{n:'Byzantine Empire (Palaiologos)',nm:'Byzantine Empire',ideo:'mon',d:x=>{hRC(x,'#b3001b',0,0,60,40);GCROSS(x,'#f2c230',4.5);
  for(const [a,b] of [[15,10],[45,10],[15,30],[45,30]]){x.strokeStyle='#f2c230';x.lineWidth=1.6;x.beginPath();x.arc(a,b,4,-Math.PI/2,Math.PI/2);x.stroke()}}});
HF('RS','yug',{n:'Yugoslavia (1946)',nm:'Yugoslavia',ideo:'com',d:x=>{hHS(x,['#0c4076','#fff','#c6363c']);STAR(x,30,20,7.5,'#f2c230');STAR(x,30,20,6.3,'#c6363c')}});
HF('RS','kys',{n:'Kingdom of Yugoslavia',nm:'Yugoslavia',ideo:'mon',d:x=>hHS(x,['#0c4076','#fff','#c6363c'])});
HF('VN','emp',{n:'Empire of Vietnam (1945)',nm:'Empire of Vietnam',ideo:'mon',d:x=>{hRC(x,'#f7d117',0,0,60,40);hRC(x,'#da251d',12,13,36,3);hRC(x,'#da251d',12,18.5,16,3);hRC(x,'#da251d',32,18.5,16,3);hRC(x,'#da251d',12,24,36,3)}});
HF('ET','emp',{n:'Ethiopian Empire',nm:'Ethiopian Empire',ideo:'mon',d:x=>{hHS(x,['#078930','#fcdd09','#da121a']);LION(x,30,21,6,'#7a4b0b',1);LINE(x,'#7a4b0b',.8,[[34,18],[36,11]]);POLY(x,'#da121a',[[36,11],[40,12],[36,13.5]])}});
HF('KH','dk',{n:'Democratic Kampuchea (1976)',nm:'Kampuchea',ideo:'com',s:1,d:x=>{hRC(x,'#da251d',0,0,60,40);POLY(x,'#f7d117',[[19,27],[22,17],[25,20],[30,12],[35,20],[38,17],[41,27]])},c:x=>hRC(x,'#da251d',0,0,60,40)});
HF('CD','zaire',{n:'Zaire (1971)',nm:'Zaire',d:x=>{hRC(x,'#007a3d',0,0,60,40);DISC(x,30,20,10,'#f7d117');LINE(x,'#ce1126',2.6,[[26,28],[32,16]]);POLY(x,'#ce1126',[[31,16],[33,10],[35,16]])}});
HF('MM','burma',{n:'Union of Burma (1948)',nm:'Burma',d:x=>{hRC(x,'#d01c1f',0,0,60,40);hRC(x,'#0f3f8f',0,0,30,20);STAR(x,15,10,6,'#fff');for(let i=0;i<5;i++){const a=-Math.PI/2+i*2*Math.PI/5;STAR(x,15+3.4*Math.cos(a),10+3.4*Math.sin(a),1.1,'#fff')}}});


/* ---- more historical and alternate flags ---- */
// Russia
HF('RU','fed91',{n:'Russian Federation (1991, lighter colours)',ideo:'dem',d:x=>hHS(x,['#fff','#3a86d6','#e4403a'])});
HF('RU','navy',{n:"St Andrew's naval ensign",d:x=>{hRC(x,'#fff',0,0,60,40);SALT(x,'#1f5ca8',6)}});
HF('RU','prov',{n:'Russian Republic (1917)',ideo:'dem',d:x=>{hHS(x,['#fff','#0039a6','#d52b1e']);EAGLE(x,30,20,6,'#f2c230',2)}});
// United States
HF('US','15',{n:'Star-Spangled Banner (1795, 15 stars)',d:x=>{STRIPES(x,15,'#b22234','#fff');hRC(x,'#3c3b6e',0,0,26,18.7);GRID(x,1,1,24,16.7,5,3,1.4,'#fff')}});
HF('US','texas',{n:'Republic of Texas (1839)',d:x=>{hRC(x,'#002868',0,0,20,40);STAR(x,10,20,6,'#fff');hRC(x,'#fff',20,0,40,20);hRC(x,'#bf0a30',20,20,40,20)}});
HF('US','51',{n:'51-star flag (proposal)',d:x=>{STRIPES(x,13,'#b22234','#fff');hRC(x,'#3c3b6e',0,0,26,21.5);GRID(x,1,1,24,19.5,9,6,.95,'#fff')}});
// United Kingdom
HF('GB','scot',{n:'Kingdom of Scotland (Saltire)',ideo:'mon',d:x=>{hRC(x,'#005eb8',0,0,60,40);SALT(x,'#fff',7)}});
HF('GB','eic',{n:'East India Company ensign',d:x=>{STRIPES(x,13,'#c8102e','#fff');UNION(x,0,0,26,21.5)}});
// France
HF('FR','1790',{n:'French tricolour (1790 naval order)',d:x=>VS(x,['#ed2939','#fff','#002395'])});
HF('FR','bzh',{n:'Brittany (Gwenn-ha-du)',d:x=>{STRIPES(x,9,'#000','#fff');hRC(x,'#fff',0,0,26,22);for(const [a,b] of [[6,6],[13,6],[20,6],[9.5,15],[16.5,15]]){hRC(x,'#000',a-.8,b-2.5,1.6,5);hRC(x,'#000',a-2,b-.8,4,1.6)}}});
HF('FR','oc',{n:'Occitania (Occitan cross)',d:x=>{hRC(x,'#d81e05',0,0,60,40);GCROSS(x,'#f6c700',5);for(const [a,b] of [[24,14],[36,14],[24,26],[36,26]])DISC(x,a,b,1.6,'#f6c700')}});
// Germany
HF('DE','ngc',{n:'North German Confederation (1867)',d:x=>hHS(x,['#000','#fff','#dd0000'])});
HF('DE','bav',{n:'Kingdom of Bavaria',nm:'Kingdom of Bavaria',ideo:'mon',d:x=>{x.save();x.beginPath();x.rect(0,0,60,40);x.clip();hRC(x,'#fff',0,0,60,40);x.fillStyle='#0098d4';
  for(let i=-4;i<12;i++)for(let j=-2;j<8;j++)if((i+j)%2===0){const cx=i*7+j*3.5,cy=j*7;x.beginPath();x.moveTo(cx,cy-3.5);x.lineTo(cx+3.5,cy);x.lineTo(cx,cy+3.5);x.lineTo(cx-3.5,cy);x.fill()}x.restore()}});
HF('DE','saar',{n:'Saar Protectorate (1947)',d:x=>{hRC(x,'#002f9c',0,0,60,40);hRC(x,'#e30613',26,0,34,40);hRC(x,'#fff',18,0,8,40);hRC(x,'#fff',0,16,60,8)}});
// Italy
HF('IT','savoy',{n:'Kingdom of Sardinia (Savoy)',ideo:'mon',d:x=>{hRC(x,'#c8102e',0,0,60,40);GCROSS(x,'#fff',7)}});
HF('IT','sicil',{n:'Kingdom of the Two Sicilies',ideo:'mon',d:x=>{hRC(x,'#fff',0,0,60,40);SHIELD(x,30,21,14,18,'#1e3c8c');for(const [a,b] of [[26,16],[34,16],[30,22]])FLEUR(x,a,b,2.4,'#f2c230');CROWN(x,30,9,4,'#f2c230')}});
// Spain
HF('ES','cat',{n:'Catalonia (Senyera)',d:x=>STRIPES(x,9,'#fcdd09','#da121a')});
HF('ES','rep1873',{n:'First Spanish Republic (1873)',ideo:'dem',d:ES_PLAIN});
// Portugal
HF('PT','mon',{n:'Kingdom of Portugal (1830)',nm:'Kingdom of Portugal',ideo:'mon',d:x=>{VS(x,['#0033a0','#fff']);SHIELD(x,30,21,10,13,'#fff');SHIELD(x,30,21,7.5,10,'#0033a0');RING(x,30,21,7.5,'#f2c230',1);CROWN(x,30,9,5,'#f2c230')}});
HF('PT','cross',{n:'Order of Christ cross',d:x=>{hRC(x,'#fff',0,0,60,40);GCROSS(x,'#c8102e',8);GCROSS(x,'#fff',2.4)}});
// Netherlands and Belgium
HF('NL','prince',{n:"Prince's Flag (Prinsenvlag)",d:x=>hHS(x,['#ff8200','#fff','#002f87'])});
HF('NL','batav',{n:'Batavian Republic (1796)',ideo:'dem',d:x=>{hHS(x,['#ae1c28','#fff','#21468b']);hRC(x,'#ae1c28',0,0,16,14);LION(x,8,7,3,'#fff')}});
HF('BE','1830',{n:'Belgian Revolution (1830)',d:x=>hHS(x,['#ef3340','#fdda24','#000'])});
// Switzerland
HF('CH','helv',{n:'Helvetic Republic (1798)',ideo:'dem',d:x=>hHS(x,['#0b8f3c','#d52b1e','#f2c230'])});
// Nordic
// the Swedish-Norwegian union mark ("herring salad") in a box
function UMARK(x,x0,y0,w,h){const cx=x0+w/2,cy=y0+h/2;POLY(x,'#ba0c2f',[[x0,y0],[x0+w,y0],[cx,cy]]);POLY(x,'#ba0c2f',[[x0,y0+h],[x0+w,y0+h],[cx,cy]]);
  POLY(x,'#006aa7',[[x0,y0],[x0,y0+h],[cx,cy]]);POLY(x,'#006aa7',[[x0+w,y0],[x0+w,y0+h],[cx,cy]]);SALT(x,'#fecc00',h*.14,x0,y0,w,h);
  hRC(x,'#fff',cx-h*.12,y0,h*.24,h);hRC(x,'#fff',x0,cy-h*.12,w,h*.24);hRC(x,'#00205b',cx-h*.06,y0,h*.12,h);hRC(x,'#00205b',x0,cy-h*.06,w,h*.12)}
HF('SE','union',{n:'Sweden with the union mark (1844)',ideo:'mon',d:x=>{hRC(x,'#006aa7',0,0,60,40);hRC(x,'#fecc00',17,0,8,40);hRC(x,'#fecc00',0,16,60,8);UMARK(x,0,0,17,16)}});
HF('NO','union',{n:'Norway with the union mark (1844)',ideo:'mon',d:x=>{hRC(x,'#ba0c2f',0,0,60,40);hRC(x,'#fff',16,0,10,40);hRC(x,'#fff',0,15,60,10);hRC(x,'#00205b',18,0,6,40);hRC(x,'#00205b',0,17,60,6);UMARK(x,0,0,16,15)}});
HF('FI','red',{n:"Finnish Socialist Workers' Republic (1918)",ideo:'com',d:x=>hRC(x,'#d40000',0,0,60,40)});
HF('FI','lion',{n:'Kingdom of Finland (1918)',nm:'Kingdom of Finland',ideo:'mon',d:x=>{hRC(x,'#c8102e',0,0,60,40);LION(x,30,21,9,'#f2c230');CROWN(x,30,8,3.5,'#f2c230')}});
HF('IS','falcon',{n:'Icelandic falcon flag (1870s)',d:x=>{hRC(x,'#0048e0',0,0,60,40);POLY(x,'#fff',[[30,9],[34,13],[33,19],[37,27],[33,26],[30,31],[27,26],[23,27],[27,19],[26,13]])}});
// Ireland
HF('IE','harp',{n:'Green harp flag',d:x=>{hRC(x,'#169b62',0,0,60,40);x.strokeStyle='#f2c230';x.lineWidth=1.6;x.beginPath();x.moveTo(25,30);x.lineTo(25,10);x.quadraticCurveTo(33,8,37,14);x.lineTo(25,30);x.stroke();for(let i=0;i<5;i++)LINE(x,'#f2c230',.6,[[27+i*2,12+i*.6],[27+i*2,27-i*2.6]])}});
HF('IE','plough',{n:'Starry Plough (1914)',d:x=>{hRC(x,'#3e5c37',0,0,60,40);for(const [a,b] of [[14,12],[22,14],[30,16],[37,18],[39,27],[48,28],[46,19]])STAR(x,a,b,2,'#f2c230')}});
// Central and Eastern Europe
HF('CZ','boh',{n:'Kingdom of Bohemia',ideo:'mon',d:x=>hHS(x,['#fff','#d7141a'])});
HF('HU','56',{n:'Hungarian Revolution (1956)',ideo:'dem',d:x=>{hHS(x,['#cd2a3e','#fff','#436f4d']);DISC(x,30,20,7,'#1a1a1a')}});
HF('HU','hpr',{n:"Hungarian People's Republic (1949)",ideo:'com',d:x=>{hHS(x,['#cd2a3e','#fff','#436f4d']);DISC(x,30,20,6,'#6db33f');RING(x,30,20,6,'#f2c230',1);STAR(x,30,15,2,'#cd2a3e')}});
HF('BG','prb',{n:"People's Republic of Bulgaria",ideo:'com',d:x=>{hHS(x,['#fff','#00966e','#d62612']);DISC(x,10,13,5,'#f2c230');LION(x,10,13,3.5,'#fff');STAR(x,10,7,1.6,'#d62612')}});
HF('RO','srr',{n:'Socialist Republic of Romania',ideo:'com',d:x=>{VS(x,['#002b7f','#fcd116','#ce1126']);DISC(x,30,20,6,'#2a8c3c');RAYS(x,30,20,5,'#f2c230',12,.5);STAR(x,30,13,2,'#ce1126')}});
HF('RO','89',{n:'Romanian Revolution (1989)',ideo:'dem',d:x=>{VS(x,['#002b7f','#fcd116','#ce1126']);DISC(x,30,20,6,'#1a1a1a')}});
HF('AL','psr',{n:"People's Socialist Republic of Albania",ideo:'com',d:x=>{hRC(x,'#e41e20',0,0,60,40);EAGLE(x,30,21,10,'#000',2);STAR(x,30,6,2.6,'#f2c230')}});
HF('BY','wrw',{n:'White-red-white flag (1991)',ideo:'dem',d:x=>hHS(x,['#fff','#ce1720','#fff'])});
HF('BY','ssr',{n:'Byelorussian SSR',ideo:'com',d:x=>{hHS(x,['#c8313e','#c8313e','#4aa657']);hRC(x,'#fff',0,0,7,40);for(let i=0;i<8;i++)hRC(x,'#c8313e',2.5,2+i*5,2,2.4);HAMMER(x,13,7,3.5,'#f2c230')}});
HF('UA','unr',{n:"Ukrainian People's Republic (1918, light blue)",ideo:'dem',d:x=>hHS(x,['#4aa8e8','#ffd500'])});
HF('UA','coss',{n:'Zaporozhian Host (Cossacks)',d:x=>{hRC(x,'#a3121f',0,0,60,40);GCROSS(x,'#f2c230',3);STAR(x,15,10,3,'#f2c230');DISC(x,45,10,3,'#f2c230')}});
HF('LT','ssr',{n:'Lithuanian SSR',ideo:'com',d:x=>{hRC(x,'#c1272d',0,0,60,40);hRC(x,'#fff',0,30,60,2);hRC(x,'#00843d',0,32,60,8);HAMMER(x,10,8,4,'#f2c230')}});
HF('LV','ssr',{n:'Latvian SSR',ideo:'com',d:x=>{hRC(x,'#c8102e',0,0,60,40);for(let j=0;j<4;j++)LINE(x,j%2?'#1e50a0':'#fff',2,Array.from({length:31},(_,i)=>[i*2,28+j*3+Math.sin(i*.9)*.8]));HAMMER(x,10,8,4,'#f2c230')}});
HF('EE','ssr',{n:'Estonian SSR',ideo:'com',d:x=>{hRC(x,'#c8102e',0,0,60,40);hRC(x,'#1e50a0',0,28,60,8);for(let i=0;i<6;i++)LINE(x,'#fff',1.2,[[i*12,31],[i*12+6,33],[i*12+12,31]]);HAMMER(x,10,8,4,'#f2c230')}});
HF('GE','dem18',{n:'Democratic Republic of Georgia (1918)',ideo:'dem',d:x=>{hRC(x,'#8b0c13',0,0,60,40);hRC(x,'#000',0,0,24,8);hRC(x,'#fff',0,8,24,6)}});
HF('AZ','adr',{n:'Azerbaijan Democratic Republic (1918)',ideo:'dem',d:x=>{hRC(x,'#e00034',0,0,60,40);CRES(x,27,20,7,'#fff','#e00034');STAR(x,34,20,3,'#fff',8)}});
HF('AM','fra',{n:'First Republic of Armenia (1918)',ideo:'dem',d:x=>hHS(x,['#d90012','#0033a0','#f2a800'])});
// Middle East and Central Asia
HF('AF','king',{n:'Kingdom of Afghanistan (1930)',nm:'Kingdom of Afghanistan',ideo:'mon',d:x=>{VS(x,['#000','#d32011','#007a36']);RING(x,30,20,6,'#fff',1.2);hRC(x,'#fff',28,17,4,6)}});
HF('AF','dra',{n:'Democratic Republic of Afghanistan (1978)',ideo:'com',d:x=>{hRC(x,'#c8102e',0,0,60,40);DISC(x,10,10,5,'#f2c230');DISC(x,10,10,3.8,'#c8102e');STAR(x,10,6,1.6,'#f2c230')}});
HF('AF','rep',{n:'Islamic Republic of Afghanistan (2004)',ideo:'rdem',d:x=>{VS(x,['#000','#d32011','#007a36']);RING(x,30,20,7,'#fff',1.2);hRC(x,'#fff',27,16,6,7)}});
HF('IQ','king',{n:'Kingdom of Iraq (1924)',nm:'Kingdom of Iraq',ideo:'mon',d:x=>{hHS(x,['#000','#fff','#007a3d']);POLY(x,'#ce1126',[[0,0],[16,10],[16,30],[0,40]]);STAR(x,6,16,2.2,'#fff',7);STAR(x,6,24,2.2,'#fff',7)}});
HF('LY','king',{n:'Kingdom of Libya (1951)',nm:'Kingdom of Libya',ideo:'mon',d:x=>{hHS(x,['#e70013','#000','#000','#239e46']);CRES(x,28,20,4.5,'#fff','#000');STAR(x,33,20,2,'#fff')}});
HF('LY','jam',{n:'Libyan Arab Jamahiriya (1977)',ideo:'aut',d:x=>hRC(x,'#009a00',0,0,60,40)});
HF('SY','fr',{n:'State of Syria (French mandate)',d:x=>{hHS(x,['#007a3d','#fff','#007a3d']);hRC(x,'#002395',0,0,6,13);hRC(x,'#fff',6,0,6,13);hRC(x,'#ed2939',12,0,6,13)}});
HF('YE','north',{n:'Mutawakkilite Kingdom of Yemen',nm:'Kingdom of Yemen',ideo:'mon',d:x=>{hRC(x,'#c8102e',0,0,60,40);LINE(x,'#fff',2.4,[[14,26],[44,26]]);for(const a of [18,26,34,42,30])STAR(x,a,a===30?32:14,2.4,'#fff')}});
HF('YE','south',{n:"People's Democratic Republic of Yemen",ideo:'com',d:x=>{hHS(x,['#ce1126','#fff','#000']);POLY(x,'#3aa0e8',[[0,0],[20,20],[0,40]]);STAR(x,6,20,3.4,'#ce1126')}});
HF('MN','mpr',{n:"Mongolian People's Republic (1945)",ideo:'com',d:x=>{VS(x,['#c4272f','#015197','#c4272f']);STAR(x,10,9,2.6,'#f9cf02');DISC(x,10,16,2.6,'#f9cf02');hRC(x,'#f9cf02',8,20,4,12)}});
// South and East Asia
HF('BD','71',{n:'Bangladesh Liberation War flag (1971)',d:x=>{hRC(x,'#006a4e',0,0,60,40);DISC(x,27,20,11,'#f42a41');POLY(x,'#f2c230',[[24,13],[30,12],[31,17],[29,20],[31,26],[27,28],[25,24],[23,19]])}});
HF('TH','siam',{n:'Kingdom of Siam (1855)',nm:'Siam',ideo:'mon',d:x=>{hRC(x,'#c8102e',0,0,60,40);x.fillStyle='#fff';x.beginPath();x.ellipse(29,20,10,6,0,0,7);x.fill();DISC(x,39,17,4,'#fff');hRC(x,'#fff',41,18,2,9);for(const a of [21,25,32,36])hRC(x,'#fff',a,23,2.4,7)}});
HF('LA','king',{n:'Kingdom of Laos (1952)',nm:'Kingdom of Laos',ideo:'mon',d:x=>{hRC(x,'#ce1126',0,0,60,40);for(const a of [-7,0,7]){x.fillStyle='#fff';x.beginPath();x.ellipse(30+a,18,5,4,0,0,7);x.fill()}hRC(x,'#fff',18,20,24,6);hRC(x,'#fff',20,26,2,5);hRC(x,'#fff',38,26,2,5);hRC(x,'#fff',27,30,6,3)}});
HF('VN','rvn',{n:'State/Republic of Vietnam (1949)',ideo:'dem',d:x=>{hRC(x,'#ffde00',0,0,60,40);for(const y of [14,19,24])hRC(x,'#da251d',0,y,60,2.4)}});
HF('VN','nlf',{n:'National Liberation Front (1960)',ideo:'com',d:x=>{hHS(x,['#da251d','#0d5eaf']);STAR(x,30,20,8,'#ffde00')}});
HF('KH','khrep',{n:'Khmer Republic (1970)',ideo:'aut',d:x=>{hRC(x,'#032ea1',0,0,60,40);hRC(x,'#e00025',0,0,26,18);POLY(x,'#fff',[[6,15],[9,8],[11,11],[13,4],[15,11],[17,8],[20,15]]);for(const [a,b] of [[50,6],[50,34],[10,34]])STAR(x,a,b,2.4,'#fff')}});
HF('MM','sru',{n:'Socialist Republic of the Union of Burma (1974)',ideo:'ssoc',d:x=>{hRC(x,'#d52b1e',0,0,60,40);hRC(x,'#000080',0,0,26,20);RING(x,13,10,5,'#fff',1.4);STARRING(x,13,10,7.6,14,.9,'#fff')}});
HF('JP','ezo',{n:'Republic of Ezo (1869)',d:x=>{hRC(x,'#1e3c8c',0,0,60,40);STAR(x,30,20,10,'#c8102e',5,.5);STAR(x,30,20,6,'#f2c230',5,.5)}});
// Africa
HF('ET','derg',{n:"People's Democratic Republic of Ethiopia (1987)",ideo:'com',d:x=>{hHS(x,['#078930','#fcdd09','#da121a']);DISC(x,30,20,6,'#fcdd09');RING(x,30,20,6,'#078930',1);STAR(x,30,16,2,'#da121a')}});
HF('CG','prc',{n:"People's Republic of the Congo (1970)",ideo:'com',d:x=>{hRC(x,'#e00025',0,0,60,40);LINE(x,'#f2c230',1.6,[[6,14],[8,6],[14,4]]);HAMMER(x,10,8,4,'#f2c230');STAR(x,10,3,1.4,'#f2c230')}});
HF('GH','64',{n:'Ghana (1964)',d:x=>{hHS(x,['#ce1126','#fff','#006b3f']);STAR(x,30,20,5,'#000')}});
HF('TZ','tang',{n:'Tanganyika (1961)',d:x=>{hHS(x,['#1eb53a','#fcd116','#000','#000','#fcd116','#1eb53a'])}});
HF('NG','biafra',{n:'Republic of Biafra (1967)',d:x=>{hHS(x,['#ce1126','#000','#008751']);for(let i=0;i<11;i++){const a=Math.PI+i*Math.PI/10;LINE(x,'#f2c230',1.2,[[30+5*Math.cos(a),21+5*Math.sin(a)],[30+9*Math.cos(a),21+9*Math.sin(a)]])}x.fillStyle='#f2c230';x.beginPath();x.arc(30,21,5,Math.PI,0);x.fill()}});
// Americas
HF('CA','qc',{n:'Quebec (Fleurdelise)',d:x=>{hRC(x,'#003da5',0,0,60,40);GCROSS(x,'#fff',6);for(const [a,b] of [[13,8.5],[47,8.5],[13,31.5],[47,31.5]])FLEUR(x,a,b,4,'#fff')}});
HF('CU','m26',{n:'26th of July Movement',ideo:'com',d:x=>hHS(x,['#e00','#000'])});
HF('VE','7',{n:'Venezuela (1954, seven stars)',d:x=>{hHS(x,['#ffcc00','#00247d','#cf142b']);x.save();for(let i=0;i<7;i++){const a=Math.PI*(1.15+i*.117);STAR(x,30+9*Math.cos(a),26+9*Math.sin(a),1.5,'#fff')}x.restore()}});
HF('CL','pv',{n:'Patria Vieja (1812)',d:x=>hHS(x,['#0039a6','#fff','#ffd700'])});
HF('PE','sm',{n:'Peru (San Martin, 1820)',d:x=>{x.fillStyle='#d91023';x.fillRect(0,0,60,40);POLY(x,'#fff',[[0,0],[30,20],[0,40]]);POLY(x,'#fff',[[60,0],[30,20],[60,40]]);DISC(x,30,20,6,'#fff');RING(x,30,20,6,'#2e7d32',1.4)}});
HF('UY','art',{n:'Flag of Artigas',d:x=>{hHS(x,['#0038a8','#fff','#0038a8']);LINE(x,'#d52b1e',5,[[0,0],[60,40]])}});
HF('HT','duv',{n:'Haiti (1964, black and red)',ideo:'aut',d:x=>VS(x,['#000','#d21034'])});
// Oceania
HF('AU','eureka',{n:'Eureka flag (1854)',d:x=>{hRC(x,'#1c3f94',0,0,60,40);GCROSS(x,'#fff',3);for(const [a,b] of [[30,8],[30,32],[16,20],[44,20],[30,20]])STAR(x,a,b,2.8,'#fff',8)}});
HF('NZ','tribes',{n:'United Tribes of New Zealand (1834)',d:x=>{hRC(x,'#fff',0,0,60,40);GCROSS(x,'#c8102e',6);hRC(x,'#1c3f94',0,0,27,17);GCROSS(x,'#c8102e',2.4,13.5,8.5);hRC(x,'#fff',0,0,0,0);for(const [a,b] of [[6.5,4],[20.5,4],[6.5,13],[20.5,13]])STAR(x,a,b,2,'#fff',8)}});
HF('NZ','fern',{n:'Silver fern flag (proposal)',d:x=>{hRC(x,'#000',0,0,60,40);LINE(x,'#fff',1.4,[[20,36],[40,4]]);for(let i=1;i<14;i++){const t=i/14,px=20+20*t,py=36-32*t,l=7*(1-t*.6);LINE(x,'#fff',1.2,[[px,py],[px+l*.9,py+l*.3]]);LINE(x,'#fff',1.2,[[px,py],[px-l*.4,py-l*.9]])}}});

const histFlags=iso=>[...HFLAGS.values()].filter(h=>h.iso===iso);
// a non-sensitive historical flag that fits a name (or failing that a government) for this nation
function histFlagFor(n,nm,ideo){const l=histFlags(n.iso2).filter(h=>!h.s);return(nm&&l.find(h=>h.nm===nm))||(ideo&&l.find(h=>h.ideo===ideo&&!h.nm))||null}
function drawHist(x,v){const h=HFLAGS.get(v.h);if(!h){hRC(x,'#777',0,0,60,40);return}(CENSOR&&h.s&&h.c?h.c:h.d)(x)}
