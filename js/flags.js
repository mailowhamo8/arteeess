'use strict';
/* ================= FLAGS & NAMES =================
   Nations can fly other versions of their flag and take other names.
   - Historical and alternate flags are in histflags.js.
   - Flag variants are drawn here from the nation's own colours (read from its real flag): the official flag with an emblem
     added (star, crown, crescent, cross, sun, wreath), or a new design (tricolours, Nordic cross, canton, border...).
     Nations without a real flag (released states, rebels) get a drawn flag of their own.
   - Names: forms that fit each government ("People's Republic of ...", "Kingdom of ...") plus historical names for many
     nations, some needing land (Polish-Lithuanian Commonwealth needs Lithuania's capital, etc.).
   - AI nations restyle themselves when their government changes and sometimes adopt a historical name once they qualify.
     The player picks freely from the Politics tab. */
const FW=60,FH=40;
const FOFF=new Map(),FPAL=new Map(),FGEN=new Map();let FVER=0;
function offImg(iso){let im=FOFF.get(iso);if(!im){im=new Image();im.crossOrigin='anonymous';im.onload=()=>{FVER++;readPal(iso,im);G.mapDirty=true;if(typeof renderLeft==='function'&&G.leftMode)renderLeft();if(G.bigTab)renderBig();if(document.querySelector('#modal [data-act="flagset"]'))flagDialog()};im.src=`https://flagcdn.com/w80/${iso.toLowerCase()}.png`;FOFF.set(iso,im)}return im.complete&&im.naturalWidth?im:null}
// the flag's main colours, most common first, kept only if clearly different from each other
function readPal(iso,im){try{const c=document.createElement('canvas');c.width=40;c.height=26;const x=c.getContext('2d');x.drawImage(im,0,0,40,26);const d=x.getImageData(0,0,40,26).data,m=new Map();
  for(let i=0;i<d.length;i+=4){const k=(d[i]>>4)<<8|(d[i+1]>>4)<<4|(d[i+2]>>4);m.set(k,(m.get(k)||0)+1)}
  const out=[];for(const [k] of [...m].sort((a,b)=>b[1]-a[1])){const r=((k>>8)&15)*17,g=((k>>4)&15)*17,b=(k&15)*17;if(out.every(o=>Math.abs(o[0]-r)+Math.abs(o[1]-g)+Math.abs(o[2]-b)>110))out.push([r,g,b]);if(out.length>=3)break}
  if(out.length===1)out.push([245,245,245]);if(out.length===2){const [r,g,b]=lum('rgb('+out[0]+')')>.6?out[1]:out[0];out.push([r*.55|0,g*.55|0,b*.55|0])}FPAL.set(iso,out.map(([r,g,b])=>`rgb(${r},${g},${b})`))}catch(e){FPAL.set(iso,null)}}
function palette(n){if(n.iso2){offImg(n.iso2);const p=FPAL.get(n.iso2);if(p)return p}const [h,s,l]=n.hsl||[0,50,40];return[`hsl(${h},${Math.min(80,s+15)}%,${Math.max(28,l)}%)`,'#f2f2f2',`hsl(${(h+150)%360},${Math.min(70,s+10)}%,${Math.max(22,l-12)}%)`]}
const GOLD='#f2c230';
function embPath(c,e,x,y,r,col){c.save();c.fillStyle=col;c.strokeStyle=col;c.beginPath();
  if(e==='star'){for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.42:r;c.lineTo(x+q*Math.cos(a),y+q*Math.sin(a))}c.closePath();c.fill()}
  else if(e==='crown'){const w=r*1.5,h=r*1.1;c.moveTo(x-w/2,y+h/2);c.lineTo(x-w/2,y-h/2);c.lineTo(x-w/4,y);c.lineTo(x,y-h/2-r*.2);c.lineTo(x+w/4,y);c.lineTo(x+w/2,y-h/2);c.lineTo(x+w/2,y+h/2);c.closePath();c.fill()}
  else if(e==='cres'){c.arc(x,y,r,0,7);c.clip();c.beginPath();c.rect(x-r*2,y-r*2,r*4,r*4);c.arc(x+r*.38,y-r*.1,r*.8,0,7);c.fill('evenodd')}
  else if(e==='cross'){const t=r*.34;c.fillRect(x-t/2,y-r,t,r*2);c.fillRect(x-r*.7,y-r*.45,r*1.4,t)}
  else if(e==='sun'){c.arc(x,y,r*.48,0,7);c.fill();c.lineWidth=r*.16;for(let i=0;i<12;i++){const a=i*Math.PI/6;c.moveTo(x+r*.62*Math.cos(a),y+r*.62*Math.sin(a));c.lineTo(x+r*Math.cos(a),y+r*Math.sin(a))}c.stroke()}
  else if(e==='ring'){c.lineWidth=r*.22;c.arc(x,y,r*.8,0,7);c.stroke();c.beginPath();for(let i=0;i<5;i++){const a=-Math.PI/2+i*Math.PI*4/5;c.lineTo(x+r*.42*Math.cos(a),y+r*.42*Math.sin(a))}c.closePath();c.fill()}
  c.restore()}
const lum=col=>{const m=col.match(/\d+(\.\d+)?/g)||[0,0,0];if(col.startsWith('hsl'))return+m[2]/100;return(.3*m[0]+.59*m[1]+.11*m[2])/255};
// spec: {p:pattern, e:emblem, at:'c'|'k' (centre or canton), red:1 (red field)}
function drawFlag(n,v){const c=document.createElement('canvas');c.width=FW*2;c.height=FH*2;const x=c.getContext('2d');x.scale(2,2);if(v.p==='hist'){drawHist(x,v);return c.toDataURL()}const P=palette(n),[a,b,d]=v.red?['#c8102e',P[0]==='#c8102e'?P[1]:P[1],P[2]]:P;
  if(v.p==='off'){const im=n.iso2&&offImg(n.iso2);if(!im)return null;x.drawImage(im,0,0,FW,FH)}
  else if(v.p==='h3'){x.fillStyle=a;x.fillRect(0,0,FW,FH/3);x.fillStyle=b;x.fillRect(0,FH/3,FW,FH/3);x.fillStyle=d;x.fillRect(0,FH*2/3,FW,FH/3+1)}
  else if(v.p==='v3'){x.fillStyle=a;x.fillRect(0,0,FW/3,FH);x.fillStyle=b;x.fillRect(FW/3,0,FW/3,FH);x.fillStyle=d;x.fillRect(FW*2/3,0,FW/3+1,FH)}
  else if(v.p==='h2'){x.fillStyle=a;x.fillRect(0,0,FW,FH/2);x.fillStyle=b;x.fillRect(0,FH/2,FW,FH/2)}
  else if(v.p==='nordic'){x.fillStyle=a;x.fillRect(0,0,FW,FH);x.fillStyle=b;x.fillRect(16,0,10,FH);x.fillRect(0,15,FW,10);x.fillStyle=d;x.fillRect(19,0,4,FH);x.fillRect(0,18,FW,4)}
  else if(v.p==='canton'){x.fillStyle=a;x.fillRect(0,0,FW,FH);x.fillStyle=b;x.fillRect(0,0,FW*.45,FH/2)}
  else if(v.p==='diag'){x.fillStyle=a;x.fillRect(0,0,FW,FH);x.fillStyle=b;x.beginPath();x.moveTo(FW,0);x.lineTo(FW,FH);x.lineTo(0,FH);x.fill();x.strokeStyle=d;x.lineWidth=5;x.beginPath();x.moveTo(0,FH);x.lineTo(FW,0);x.stroke()}
  else if(v.p==='border'){x.fillStyle=a;x.fillRect(0,0,FW,FH);x.fillStyle=b;x.fillRect(6,6,FW-12,FH-12)}
  else if(v.p==='tri'){x.fillStyle=a;x.fillRect(0,0,FW,FH/2);x.fillStyle=b;x.fillRect(0,FH/2,FW,FH/2);x.fillStyle=d;x.beginPath();x.moveTo(0,0);x.lineTo(FW*.42,FH/2);x.lineTo(0,FH);x.fill()}
  else{x.fillStyle=a;x.fillRect(0,0,FW,FH)}
  if(v.e){const can=v.at==='k'||v.p==='canton',cx=v.p==='tri'?FW*.14:can?FW*.22:FW/2,cy=v.p==='tri'?FH/2:can?FH*.25:FH/2,r=can||v.p==='tri'?7:10;
    const bg=v.p==='off'?null:can&&v.p==='canton'?b:v.p==='tri'?d:v.p==='border'?b:v.p==='nordic'?a:v.p==='v3'||v.p==='h3'?b:a;
    // no see-through backing (real flags have none): the emblem takes a solid colour that stands out from what is under it
    const under=v.p==='off'?sampleLum(x,cx,cy,r):bg?lum(bg):.5,pref=v.ec||(['star','crown','sun','ring'].includes(v.e)?GOLD:'#f4f4f4');
    const col=v.ec||[pref,GOLD,'#f4f4f4','#c8102e','#141414'].find(k=>Math.abs(lumHex(k)-under)>.38)||(under>.5?'#141414':'#f4f4f4');embPath(x,v.e,cx,cy,r,col)}
  return c.toDataURL()}
const vkey=v=>v?`${v.p}|${v.e||''}|${v.at||''}|${v.red?1:0}|${v.h||''}${v.h&&CENSOR&&HFLAGS.get(v.h)?.s?'|c':''}`:'';
const lumHex=h=>{const m=h.match(/[0-9a-f]{2}/gi);return(.3*parseInt(m[0],16)+.59*parseInt(m[1],16)+.11*parseInt(m[2],16))/255};
// average brightness of the flag under where an emblem goes (canvas is drawn at 2x)
function sampleLum(x,cx,cy,r){try{const d=x.getImageData((cx-r)*2,(cy-r)*2,r*4,r*4).data;let s=0,k=0;for(let i=0;i<d.length;i+=16){s+=.3*d[i]+.59*d[i+1]+.11*d[i+2];k++}return s/k/255}catch(e){return .5}}
// non-iso nations fly a drawn flag picked from their id
const autoV=n=>({p:['h3','v3','tri','canton','border','diag','h2'][n.id%7],e:n.id%3?['star','sun','ring','crown','cross'][n.id%5]:null});
function flagSpec(n){return n.flagV||(n.iso2?null:autoV(n))}
function flagURL(n){const v=flagSpec(n);if(!v)return n.iso2?`https://flagcdn.com/w80/${n.iso2.toLowerCase()}.png`:null;
  const k=(n.iso2||'#'+n.id)+'|'+vkey(v)+'|'+(n.iso2&&FPAL.get(n.iso2)?1:0);let u=FGEN.get(k);if(u===undefined){u=drawFlag(n,v);if(u)FGEN.set(k,u)}return u||(n.iso2?`https://flagcdn.com/w80/${n.iso2.toLowerCase()}.png`:null)}
// overrides of state.js / render.js
function flag(n,cls=''){if(!n)return'';const u=flagURL(n);if(u)return`<img class="flag ${cls}" src="${u}" alt="" onerror="this.style.visibility='hidden'">`;return`<span class="flag ${cls}" style="background:${n.col}"></span>`}
const FIMG=new Map();
function flagImg(n){const u=flagURL(n);if(!u)return null;let im=FIMG.get(u);if(!im){im=new Image();im._k=FIMG.size+1;im.onload=()=>{G.mapDirty=true};im.src=u;FIMG.set(u,im)}return im.complete&&im.naturalWidth?im:null}

/* ---- variants on offer ---- */
const FLAG_OPTS=[{p:'off'},{p:'off',e:'star',at:'k'},{p:'off',e:'crown'},{p:'off',e:'sun'},{p:'off',e:'cres'},{p:'off',e:'cross'},{p:'off',e:'ring'},
  {p:'h3'},{p:'v3'},{p:'h2',e:'star',at:'k'},{p:'tri',e:'star'},{p:'nordic'},{p:'canton',e:'star'},{p:'border',e:'ring'},{p:'diag'},{p:'h3',e:'crown'},{p:'v3',e:'sun'},
  {p:'field',e:'star',at:'k',red:1},{p:'h2',red:1,e:'ring'}];
const flagOpts=n=>FLAG_OPTS.filter(v=>v.p!=='off'||n.iso2);
// the restyle a new government gives itself
const CRES_ISO=new Set('TR DZ TN LY MR PK MY AZ UZ TM KM MV EG SA IR IQ SY AF YE OM AE QA KW BH JO SD SO NE ML'.split(' '));
function ideoFlag(n,k){if(k===n.ideo0)return null;const kk=k;k=IDEO[k].base;if(kk==='lib'||kk==='soc')return rnd()<.5?null:{p:'h3'};
  if(k==='com')return rnd()<.6?{p:'field',e:'star',at:'k',red:1}:{p:n.iso2?'off':'h3',e:'star',at:'k'};
  if(k==='mon')return{p:n.iso2?'off':'border',e:'crown'};
  if(k==='the')return{p:n.iso2?'off':'v3',e:CRES_ISO.has(n.iso2)?'cres':'cross'};
  if(k==='aut')return rnd()<.5?{p:n.iso2?'off':'h2',e:'sun'}:{p:'tri',e:'star'};
  return rnd()<.5?null:{p:'h3'}}

/* ---- names ---- */
const NAME_FORMS={dem:['{b}','Republic of {b}','Federal Republic of {b}','Commonwealth of {b}'],
  com:["People's Republic of {b}",'Socialist Republic of {b}','Democratic Republic of {b}','{b} Socialist Union'],
  aut:['State of {b}','National Republic of {b}','{b} State','Union of {b}'],
  mon:['Kingdom of {b}','Empire of {b}','Grand Duchy of {b}','Principality of {b}'],
  the:['Holy State of {b}','Theocratic Republic of {b}','Sacred Realm of {b}'],
  soc:['{b}','Social Republic of {b}','Socialist Federation of {b}'],lib:['{b}','Free State of {b}','Commonwealth of {b}'],
  cmon:['Kingdom of {b}','United Kingdom of {b}','Grand Duchy of {b}','Principality of {b}'],nat:['{b}','National Republic of {b}','{b} State'],
  amon:['Kingdom of {b}','Sultanate of {b}','Emirate of {b}'],rdem:['{b}','Republic of {b}'],ssoc:["People's Republic of {b}",'Revolutionary Republic of {b}','Socialist State of {b}']};
// [name, fitting government (or ''), iso2 codes whose capital (or puppet) we need]
const HIST={RU:[['Russian Empire','mon'],['Tsardom of Russia','mon'],['Soviet Union','com'],['Russian Federation','']],DE:[['German Empire','mon'],['Kingdom of Prussia','mon'],['Holy Roman Empire','mon',['AT','CZ']],['Federal Republic of Germany','dem'],['German Democratic Republic','com']],
  GB:[['British Empire','mon'],['Great Britain',''],['United Kingdom of Great Britain and Ireland','',['IE']]],FR:[['French Republic','dem'],['French Empire','mon'],['Kingdom of France','mon']],
  IT:[['Kingdom of Italy','mon'],['Italian Republic','dem']],ES:[['Kingdom of Spain','mon'],['Spanish Republic','dem']],PT:[['Kingdom of Portugal','mon']],
  TR:[['Ottoman Empire','mon'],['Ottoman Caliphate','the'],['Republic of Türkiye','']],IR:[['Persia',''],['Imperial State of Iran','mon'],['Islamic Republic of Iran','the']],
  JP:[['Empire of Japan','mon'],['State of Japan','']],CN:[["People's Republic of China",'com'],['Chinese Empire','mon'],['Republic of China','dem']],
  IN:[['Republic of India','dem'],['Bharat',''],['Mughal Empire','mon'],['Maratha Empire','mon']],EG:[['Kingdom of Egypt','mon'],['United Arab Republic','',['SY']]],ET:[['Ethiopian Empire','mon'],['Abyssinia','']],
  TH:[['Kingdom of Siam','mon'],['Siam','']],MM:[['Burma','']],LK:[['Ceylon','']],CD:[['Zaire','']],KH:[['Kampuchea','com'],['Kingdom of Cambodia','mon']],
  AT:[['Austrian Empire','mon'],['Austria-Hungary','mon',['HU']]],HU:[['Kingdom of Hungary','mon']],PL:[['Kingdom of Poland','mon'],['Polish-Lithuanian Commonwealth','',['LT']]],
  SE:[['Swedish Empire','mon',['FI']],['Kalmar Union','mon',['NO','DK']]],DK:[['Kalmar Union','mon',['NO','SE']]],NO:[['Kalmar Union','mon',['SE','DK']]],
  RS:[['Kingdom of Serbia','mon'],['Yugoslavia','',['HR','BA']]],GR:[['Kingdom of Greece','mon'],['Hellenic Republic','dem'],['Byzantine Empire','mon',['TR']]],
  MX:[['Mexican Empire','mon'],['United Mexican States','']],BR:[['Empire of Brazil','mon'],['United States of Brazil','']],US:[['United States of America',''],['American Union','',['CA']]],
  KR:[['Korean Empire','mon'],['Korea','',['KP']]],KP:[['Korea','',['KR']]],VN:[['Empire of Vietnam','mon']],SA:[['Kingdom of Hejaz and Nejd','mon']],MA:[['Sultanate of Morocco','mon']],
  CO:[['Gran Colombia','',['VE','EC']]],VE:[['Gran Colombia','',['CO','EC']]],GT:[['United Provinces of Central America','',['HN','SV','NI']]],
  SY:[['United Arab Republic','',['EG']]],IQ:[['Kingdom of Iraq','mon'],['Arab Federation','mon',['JO']]],CZ:[['Czechoslovakia','',['SK']]],SK:[['Czechoslovakia','',['CZ']]],
  MY:[['Malaysia',''],['Malaya','']],ID:[['United States of Indonesia','']],LT:[['Grand Duchy of Lithuania','mon']],UA:[['Kievan Rus\'','mon',['BY']]],RO:[['Kingdom of Romania','mon'],['Greater Romania','',['MD']]],
  BG:[['Tsardom of Bulgaria','mon']],AR:[['United Provinces of the Río de la Plata','',['UY']]],PE:[['Peru-Bolivian Confederation','',['BO']]],NG:[['Federation of Nigeria','']]};
const baseName=n=>(n.base??=n.name).replace(/^(Republic|Kingdom|People's Republic|Protectorate|Emirate|Reichskommissariat|State|Empire|Principality|Grand Duchy) of /,'');
// do we hold this nation's old capital, or is it our puppet?
function holdsNation(n,iso){const t=G.nations.find(m=>m.iso2===iso);if(!t)return false;if(t.alive&&t.overlord===n.id)return true;const c=G.cities[t.origCap??t.capital];return!!c&&c.owner===n.id}
function nameOpts(n){const b=baseName(n),out=new Map();out.set(n.base,{why:'Original name'});
  for(const k of IK)for(const f of NAME_FORMS[k]){const nm=f.replace('{b}',b);if(!out.has(nm))out.set(nm,{ideo:k})}
  for(const [nm,ide,req] of (HIST[n.iso2]||[])){const miss=(req||[]).filter(i=>!holdsNation(n,i));out.set(nm,{ideo:ide||null,hist:1,req,miss:miss.length?miss:null})}
  return[...out].map(([nm,o])=>({nm,...o}))}
function renameNation(n,nm,quiet){nm=String(nm).trim().slice(0,48);if(!nm||nm===n.name)return;const old=n.name;n.base??=old;n.name=nm;G.mapDirty=true;
  if(!quiet){const txt=`${flag(n,'sm')} <b>${esc(old)}</b> is now known as <b>${esc(nm)}</b>.`;if(isHuman(n.id)){pushP(n.id);try{feed(txt,'good',null,5000);}finally{popP()}}else news(txt,[n.id],'',4000)}}
function setFlag(n,v){n.flagV=v&&v.p?v:null;BADGE&&BADGE.clear();G.mapDirty=true}

/* ---- AI: restyle on a change of government, and occasionally take a historical name it has earned ---- */
function restyleForIdeo(n,k){n.ideo0??=n.ideo;n.base??=n.name;if(isHuman(n.id)){pushP(n.id);try{feed(`New government: you can change our flag and name in the Politics tab.`,'good',null,5000);return}finally{popP()}}
  {const hf=histFlagFor(n,null,k)||(isMon(k)&&k!=='mon'?histFlagFor(n,null,'mon'):null);if(hf&&rnd()<.5)setFlag(n,{p:'hist',h:hf.k});else if(rnd()<.8)setFlag(n,ideoFlag(n,k))}
  if(rnd()<.75){const h=(HIST[n.iso2]||[]).filter(([nm,ide,req])=>ide===k&&!(req||[]).some(i=>!holdsNation(n,i)));
    const nm=h.length&&rnd()<.6?h[0][0]:k===n.ideo0?n.base:NAME_FORMS[k][rnd()<.7?0:Math.floor(rnd()*NAME_FORMS[k].length)].replace('{b}',baseName(n));renameNation(n,nm);
    const hf=histFlagFor(n,nm,null);if(hf&&hf.nm===nm)setFlag(n,{p:'hist',h:hf.k});else if(k===n.ideo0&&n.flagV?.p==='hist')setFlag(n,null)}}
function aiIdentityTick(n){if(rnd()>.04)return;const h=(HIST[n.iso2]||[]).filter(([nm,ide,req])=>req&&nm!==n.name&&(!ide||ide===n.ideo||IDEO[n.ideo].fam.includes(ide))&&!req.some(i=>!holdsNation(n,i)));
  if(h.length){renameNation(n,h[0][0]);const hf=histFlagFor(n,h[0][0],null);if(hf&&hf.nm===h[0][0])setFlag(n,{p:'hist',h:hf.k});else if(rnd()<.5)setFlag(n,{p:n.iso2?'off':'h3',e:isMon(n.ideo)?'crown':'ring'})}}

/* ---- player UI ---- */
function identityHTML(){const P=nat(G.player);return`<div class="sec">Flag and name</div><div class="card" style="display:flex;align-items:center;gap:10px">${flag(P,'big')}<div class="t" style="flex:1"><b>${esc(P.name)}</b><small>${P.base&&P.base!==P.name?'Originally '+esc(P.base):'Our original name'}</small></div>${btn('Flag…','','flagdlg',0)}${btn('Name…','','namedlg',0)}</div>`}
function flagDialog(){const P=nat(G.player),cur=vkey(flagSpec(P));
  modal(`<div class="ph"><div><h2>Choose a flag</h2><div class="sub">Versions made from our national colours</div></div><button class="x" data-act="closemodal">X</button></div><div class="pb">
  ${histFlags(P.iso2).length?`<div class="sec">Historical and other</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${histFlags(P.iso2).map(h=>{const v={p:'hist',h:h.k},u=flagURL({...P,flagV:v});
    return`<button class="${vkey(v)===cur?'on':''}" data-act="flaghset" data-v="${h.k}" style="padding:6px" data-tip="${esc(h.n)}${h.s?(CENSOR?' (censored: turn off censoring in Settings to show the original)':' (sensitive)'):''}"><img src="${u}" style="width:100%;aspect-ratio:3/2;display:block"><small style="display:block;margin-top:3px;font-size:10px;line-height:1.2">${esc(h.n)}${h.s&&CENSOR?' · censored':''}</small></button>`}).join('')}</div><div class="sec">Made from our colours</div>`:''}
  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${flagOpts(P).map((v,i)=>{const u=flagURL({...P,flagV:v});return`<button class="${vkey(v.p==='off'&&!v.e?null:v)===cur?'on':''}" data-act="flagset" data-v="${i}" style="padding:6px">${u?`<img src="${u}" style="width:100%;aspect-ratio:3/2;display:block">`:'…'}</button>`}).join('')}</div></div>`)}
function nameDialog(){const P=nat(G.player),os=nameOpts(P);
  const row=o=>`<button class="${o.nm===P.name?'on':''}" ${o.miss?'disabled':''} data-act="nameset" data-v="${esc(o.nm)}" style="text-align:left;display:block;width:100%;margin-bottom:3px">${esc(o.nm)} <small class="mut">${o.why||''}${o.ideo?IDEO[o.ideo].n:''}${o.miss?' · needs '+o.miss.map(i=>esc(G.nations.find(m=>m.iso2===i)?.name||i)).join(', '):''}</small></button>`;
  modal(`<div class="ph"><div><h2>Choose a name</h2><div class="sub">Now: ${esc(P.name)}</div></div><button class="x" data-act="closemodal">X</button></div><div class="pb">
  <div class="sec">Custom</div><div style="display:flex;gap:4px"><input id="nmIn" maxlength="48" style="flex:1" value="${esc(P.name)}"><button class="on" data-act="nameset" data-v="">Rename</button></div>
  ${os.some(o=>o.hist)?`<div class="sec">Historical</div>${os.filter(o=>o.hist).map(row).join('')}`:''}
  <div class="sec">By government</div>${os.filter(o=>!o.hist).map(row).join('')}</div>`)}
function identityAct(a,d){const P=nat(G.player);
  if(a==='flagdlg')return flagDialog();if(a==='namedlg')return nameDialog();
  if(a==='flaghset'){setFlag(P,{p:'hist',h:d.v});closeModal();updateTop();if(G.bigTab)renderBig();return}
  if(a==='flagset'){const v=flagOpts(P)[+d.v];setFlag(P,v.p==='off'&&!v.e?null:v);closeModal();updateTop();if(G.bigTab)renderBig();return}
  if(a==='nameset'){renameNation(P,d.v||$('#nmIn').value);closeModal();updateTop();if(G.bigTab)renderBig()}}
