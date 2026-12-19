'use strict';
/* ================= FORMABLE NATIONS =================
   Historical empires and modern unions a nation can proclaim once it controls the lands they need: for each
   required nation, its original capital is ours or it is our puppet. Forming renames us, raises a new flag,
   makes the required lands our cores, folds the required puppets into us and lifts stability. Each formable can
   be proclaimed once in the world. The AI forms them too. Requirements are our own estimates. */

// flags drawn for formables that have no historical flag elsewhere (60x40 grid, see histflags.js)
const FMF=(id,n,d)=>HF('FM',id,{n,d});
FMF('eu','European Federation',x=>{hRC(x,'#003399',0,0,60,40);STARRING(x,30,20,12,12,2.4,'#ffcc00')});
FMF('nordic','Nordic Union',x=>{hRC(x,'#0b4ea2',0,0,60,40);hRC(x,'#fecc00',17,0,8,40);hRC(x,'#fecc00',0,16,60,8);hRC(x,'#c8102e',19.5,0,3,40);hRC(x,'#c8102e',0,18.5,60,3)});
FMF('benelux','Benelux Union',x=>{hHS(x,['#ae1c28','#fdda24','#21468b'])});
FMF('iberia','Iberian Union',x=>{VS(x,['#046a38','#aa151b']);hRC(x,'#f1bf00',0,15,60,10);CROWN(x,30,20,6,'#aa151b')});
FMF('rome','Roman Empire',x=>{hRC(x,'#8b0000',0,0,60,40);EAGLE(x,30,19,12,'#f2c230');hRC(x,'#f2c230',18,33,24,2)});
FMF('danube','Danubian Federation',x=>{hHS(x,['#fff','#c8102e','#fff']);hRC(x,'#0b4ea2',0,0,22,40);STARRING(x,11,20,7,6,1.6,'#fff')});
FMF('baltic','Baltic Federation',x=>{hHS(x,['#0072ce','#9e3039','#fdb913','#000'])});
FMF('eurasia','Eurasian Union',x=>{hHS(x,['#fff','#0039a6','#d52b1e']);DISC(x,30,20,7,'#f2c230');RING(x,30,20,7,'#0039a6',1.2)});
FMF('arab','Pan-Arab Union',x=>{hHS(x,['#000','#fff','#007a3d']);POLY(x,'#ce1126',[[0,0],[24,20],[0,40]])});
FMF('maghreb','Arab Maghreb Union',x=>{hHS(x,['#006233','#fff','#006233']);CRES(x,27,20,7,'#d21034','#fff');STAR(x,33,20,3,'#d21034')});
FMF('persia','Persian Empire',x=>{hHS(x,['#239f40','#fff','#da0000']);LION(x,30,21,7,'#c8a400')});
FMF('southasia','South Asian Union',x=>{hHS(x,['#ff9933','#fff','#138808']);WHEEL(x,30,20,6,'#000080')});
FMF('qing','Qing Empire',x=>{hRC(x,'#f5c400',0,0,60,40);DISC(x,14,10,4,'#c8102e');LINE(x,'#1f4fa0',2.6,[[18,14],[26,26],[34,16],[42,28],[50,20]])});
FMF('sea','Southeast Asian Federation',x=>{hRC(x,'#0039a6',0,0,60,40);DISC(x,30,20,11,'#c8102e');RING(x,30,20,11,'#fff',1.6);for(let i=0;i<10;i++)LINE(x,'#f2c230',1.2,[[30,26],[24+i*1.3,13]])});
FMF('bolivar','Bolivarian Union',x=>{hHS(x,['#fcd116','#003893','#ce1126']);STARRING(x,30,20,8,8,1.6,'#fff')});
FMF('northam','North American Union',x=>{hRC(x,'#fff',0,0,60,40);hRC(x,'#0a3161',0,0,60,13);hRC(x,'#b31942',0,27,60,13);LEAF(x,30,20,6,'#b31942');STAR(x,30,6.5,3.6,'#fff')});
FMF('netherl','United Kingdom of the Netherlands',x=>{hHS(x,['#ae1c28','#fff','#21468b']);LION(x,30,20,6,'#f2c230')});
FMF('canzuk','CANZUK Union',x=>{hRC(x,'#012169',0,0,60,40);UNION(x,0,0,30,20);LEAF(x,45,14,6,'#c8102e');STARRING(x,45,28,6,4,1.8,'#fff')});
FMF('australasia','Australasia',x=>{hRC(x,'#012169',0,0,60,40);UNION(x,0,0,30,20);STAR(x,15,31,5,'#fff',7);STAR(x,45,10,2.4,'#c8102e');STAR(x,40,20,2.4,'#c8102e');STAR(x,50,20,2.4,'#c8102e');STAR(x,45,31,2.4,'#c8102e')});
FMF('africa','United States of Africa',x=>{hRC(x,'#078930',0,0,60,40);DISC(x,30,20,10,'#fcdd09');STARRING(x,30,20,10,12,1.6,'#da121a');DISC(x,30,20,5,'#078930')});
FMF('eastafr','East African Federation',x=>{hHS(x,['#3a75c4','#fff','#000','#fff','#1eb53a']);STAR(x,30,20,5,'#fcdd09')});
FMF('mali','Mali Empire',x=>{VS(x,['#14b53a','#fcd116','#ce1126']);DISC(x,30,20,5,'#7a4a12')});
FMF('caucasus','Caucasian Federation',x=>{VS(x,['#00a3dd','#fff','#d90012']);STARRING(x,30,20,7,3,2.4,'#f2a800')});
FMF('turkestan','Turkestan',x=>{hRC(x,'#00afca',0,0,60,40);CRES(x,24,20,8,'#fff','#00afca',.35,.82);STARRING(x,40,20,6,5,1.6,'#fff')});
FMF('mongol','Mongol Empire',x=>{hRC(x,'#0066b3',0,0,60,40);hRC(x,'#c4272f',0,0,14,40);DISC(x,7,14,3,'#f9cf02');hRC(x,'#f9cf02',4,19,6,1.5);hRC(x,'#f9cf02',4,22,6,8)});
FMF('intermarium','Intermarium',x=>{hHS(x,['#fff','#dc143c']);hRC(x,'#0057b7',0,0,60,8);hRC(x,'#ffd700',0,32,60,8);EAGLE(x,30,20,7,'#ffd700')});
FMF('inca','Inca Empire (Tawantinsuyu)',x=>{hRC(x,'#b5121b',0,0,60,40);RAYS(x,30,20,11,'#f2c230',16,.6);DISC(x,30,20,6,'#f2c230');DISC(x,30,20,4.4,'#d99a00')});
FMF('grancol','Gran Colombia',x=>{hRC(x,'#fcd116',0,0,60,20);hRC(x,'#003893',0,20,60,10);hRC(x,'#ce1126',0,30,60,10);STARRING(x,30,21,5,3,1.6,'#fff')});
FMF('centam','United Provinces of Central America',x=>{hHS(x,['#0047ab','#fff','#0047ab']);POLY(x,'#2e8b57',[[24,23],[27,17],[30,21],[33,16],[36,23]]);RING(x,30,20,7,'#f2c230',1)});
FMF('plata','United Provinces of the Río de la Plata',x=>{hHS(x,['#75aadb','#fff','#75aadb']);RAYS(x,30,20,6,'#f6b40e',16,.6);DISC(x,30,20,3,'#f6b40e')});
FMF('balkan','Balkan Federation',x=>{hHS(x,['#0c4076','#fff','#c6363c']);STAR(x,30,20,7,'#c6363c');RING(x,30,20,8.5,'#f2c230',1)});
FMF('ussr','Union of Soviet Socialist Republics',x=>{hRC(x,'#cc0000',0,0,60,40);HAMMER(x,13,12,5,'#ffd700');STAR(x,13,4.5,2,'#ffd700')});
FMF('scand','Scandinavian Empire',x=>{hRC(x,'#c8102e',0,0,60,40);hRC(x,'#fff',17,0,8,40);hRC(x,'#fff',0,16,60,8);hRC(x,'#0b4ea2',19.5,0,3,40);hRC(x,'#0b4ea2',0,18.5,60,3);CROWN(x,8,8,4,'#f2c230')});

// id, name, who may form it (ISO codes), required nations (beyond itself), government needed (optional), flag key
const FORMABLES=[
 ['eu','European Federation','DE FR IT ES PL NL BE','DE FR IT ES PL NL BE AT',null,'FM:eu'],
 ['rome','Roman Empire','IT','GR TR EG TN LY FR ES PT HR','mon','FM:rome'],
 ['byz','Byzantine Empire','GR TR','GR TR BG MK AL','mon','GR:byz'],
 ['hre','Holy Roman Empire','DE AT','DE AT CZ NL BE CH SI','mon','DE:hre'],
 ['austhu','Austria-Hungary','AT HU','AT HU CZ SK SI HR BA','mon','AT:auhu'],
 ['danube','Danubian Federation','AT HU CZ','AT HU CZ SK SI HR',null,'FM:danube'],
 ['plc','Polish-Lithuanian Commonwealth','PL LT','PL LT BY LV UA',null,'PL:plc'],
 ['intermarium','Intermarium','PL UA','PL UA LT LV EE CZ SK HU RO',null,'FM:intermarium'],
 ['baltic','Baltic Federation','EE LV LT','EE LV LT',null,'FM:baltic'],
 ['nordic','Nordic Union','SE NO DK FI IS','SE NO DK FI IS',null,'FM:nordic'],
 ['kalmar','Kalmar Union','DK SE NO','DK SE NO','mon','DK:kalmar'],
 ['scand','Scandinavian Empire','SE DK NO','SE DK NO FI IS EE','mon','FM:scand'],
 ['benelux','Benelux Union','NL BE LU','NL BE LU',null,'FM:benelux'],
 ['netherl','United Kingdom of the Netherlands','NL BE','NL BE LU','mon','FM:netherl'],
 ['iberia','Iberian Union','ES PT','ES PT',null,'FM:iberia'],
 ['yugo','Yugoslavia','RS HR','RS HR BA SI MK ME',null,'RS:yug'],
 ['balkan','Balkan Federation','RS BG','RS BG GR MK AL ME RO','com','FM:balkan'],
 ['ussr','Union of Soviet Socialist Republics','RU','RU UA BY KZ UZ GE AM AZ LT LV EE MD','com','FM:ussr'],
 ['eurasia','Eurasian Union','RU KZ','RU BY KZ KG AM',null,'FM:eurasia'],
 ['caucasus','Caucasian Federation','GE AM AZ','GE AM AZ',null,'FM:caucasus'],
 ['turkestan','Turkestan','KZ UZ','KZ UZ TM KG TJ',null,'FM:turkestan'],
 ['mongol','Mongol Empire','MN','MN CN KZ RU','mon','FM:mongol'],
 ['uar','United Arab Republic','EG SY','EG SY',null,'EG:uar'],
 ['arab','Pan-Arab Union','EG SA SY IQ JO','EG SA SY IQ JO LB YE',null,'FM:arab'],
 ['maghreb','Arab Maghreb Union','MA DZ TN LY','MA DZ TN LY MR',null,'FM:maghreb'],
 ['ottoman','Ottoman Empire','TR','TR SY IQ JO LB EG SA GR BG','mon','TR:ott'],
 ['persia','Persian Empire','IR','IR IQ AF TJ AZ','mon','FM:persia'],
 ['mughal','Mughal Empire','IN PK','IN PK BD AF','mon','IN:mughal'],
 ['southasia','South Asian Union','IN PK BD','IN PK BD LK NP',null,'FM:southasia'],
 ['qing','Qing Empire','CN','CN MN TW','mon','FM:qing'],
 ['korea','Korea','KR KP','KR KP',null,'KR:uni'],
 ['sea','Southeast Asian Federation','ID MY TH VN PH','ID MY TH VN PH',null,'FM:sea'],
 ['northam','North American Union','US CA MX','US CA MX',null,'FM:northam'],
 ['canzuk','CANZUK Union','GB CA AU NZ','GB CA AU NZ',null,'FM:canzuk'],
 ['australasia','Australasia','AU NZ','AU NZ',null,'FM:australasia'],
 ['grancol','Gran Colombia','CO VE','CO VE EC PA',null,'FM:grancol'],
 ['bolivar','Bolivarian Union','VE CO','VE CO EC PE BO',null,'FM:bolivar'],
 ['inca','Inca Empire (Tawantinsuyu)','PE BO','PE BO EC',null,'FM:inca'],
 ['centam','United Provinces of Central America','GT HN','GT HN SV NI CR',null,'FM:centam'],
 ['plata','United Provinces of the Río de la Plata','AR UY','AR UY PY',null,'FM:plata'],
 ['africa','United States of Africa','NG EG ZA ET','NG EG ZA ET CD KE DZ',null,'FM:africa'],
 ['eastafr','East African Federation','KE TZ UG','KE TZ UG RW BI',null,'FM:eastafr'],
 ['mali','Mali Empire','ML SN GN','ML SN GN MR GM',null,'FM:mali'],
].map(([id,nm,who,need,ideo,f])=>({id,nm,who:who.split(' '),need:need.split(' '),ideo,f}));

const isoNat=iso=>G.nations.find(m=>m.iso2===iso);
// Requirements for nation n: every required nation (other than n) that exists in this world
function formReq(n,F){return F.need.filter(i=>i!==n.iso2&&isoNat(i)).map(i=>({iso:i,n:isoNat(i),ok:holdsNation(n,i)}))}
function canFormAt(n,F){return!!n.iso2&&F.who.includes(n.iso2)&&n.formed!==F.id&&!(G.formed||{})[F.id]&&n.overlord<0}
function formStatus(n,F){const req=formReq(n,F),miss=req.filter(r=>!r.ok),ideo=!F.ideo||n.ideo===F.ideo;return{req,miss,ideo,ok:!miss.length&&ideo&&!n.atWar}}
function formablesFor(n){return FORMABLES.filter(F=>canFormAt(n,F))}

function formNation(n,F){const st=formStatus(n,F);if(!canFormAt(n,F)||!st.ok)return false;(G.formed=G.formed||{})[F.id]=n.id;n.formed=F.id;
  const isos=new Set(F.need.filter(i=>i!==n.iso2)),ids=new Set([...isos].map(i=>isoNat(i)?.id).filter(x=>x!=null));
  // required puppets are folded into the new nation
  for(const t of ids){const T=nat(t);if(!T.alive||T.overlord!==n.id)continue;
    for(const c of G.cities)if(c.owner===t){c.owner=n.id;c.queue=[];c.occ=null;c.cp=null}
    for(const p of G.provs)if(p.owner===t){p.owner=n.id;p.occ=null}
    for(const u of G.units)if(u.owner===t&&!u.dead)u.owner=n.id;eliminate(t,n.id)}
  // their lands that we hold become our cores
  let k=0;for(const c of G.cities)if(c.owner===n.id&&ids.has(c.core)){c.core=n.id;c.occ=null;k++}
  for(const p of G.provs)if(p.owner===n.id&&ids.has(p.core)){p.core=n.id;p.occ=null;p.integ=0}
  renameNation(n,F.nm,true);if(F.f&&HFLAGS.get(F.f))setFlag(n,{p:'hist',h:F.f});
  n.stability=Math.min(100,n.stability+10);
  for(const t of ids){const T=nat(t);if(T.alive)addOp(t,n.id,-30,-10)}for(const t of n.nbrs)if(!ids.has(t))addOp(t,n.id,-5);
  G.bordersDirty=true;G.mapDirty=true;rebuildWarSet();
  const txt=`${flag(n,'sm')} <b>${esc(n.name)}</b> has been proclaimed${k?`, uniting ${k} cities as its own`:''}.`;
  if(isHuman(n.id)){pushP(n.id);try{feed(txt,'good',null,9000);sfx('capture')}finally{popP()}}else news(txt,[n.id],'warn',8000);return true}

// AI: proclaim a formable once it qualifies (checked with the weekly identity tick)
function aiFormables(n){if((isHuman(n.id)||n.rebel))return;for(const F of formablesFor(n)){if(formStatus(n,F).ok&&rnd()<.5){formNation(n,F);return}}}

/* ---- player UI: Politics tab section and dialog ---- */
function formablesHTML(){const P=nat(G.player);const fs=formablesFor(P);if(!fs.length)return'';
  const ready=fs.filter(F=>formStatus(P,F).ok).length;
  return`<div class="sec">Formable nations</div><div class="card" style="display:flex;align-items:center;gap:10px"><div class="t" style="flex:1"><b>${fs.length} nation${fs.length>1?'s':''} we could proclaim</b><small>${ready?`<span class="g">${ready} ready to form</span>`:'Control the required lands (their capitals, or as our puppets) to unlock them'}</small></div>${btn('Formables…',ready?'primary':'','formdlg',0)}</div>`}
function formDialog(){const P=nat(G.player),fs=formablesFor(P);
  modal(`<div class="ph"><div><h2>Formable nations</h2><div class="sub">Hold each required nation's original capital, or have it as our puppet. Forming makes those lands our cores and folds required puppets into us.</div></div><button class="x" data-act="closemodal">X</button></div><div class="pb">
  ${fs.map(F=>{const st=formStatus(P,F),fl=F.f&&HFLAGS.get(F.f)?`<img src="${flagURL({...P,id:-1,iso2:'',flagV:{p:'hist',h:F.f}})}" style="width:54px;height:36px;display:block;flex:none">`:'';
    const req=st.req.map(r=>`<span class="chip ${r.ok?'g':''}" style="${r.ok?'':'opacity:.6'}">${r.ok?ico('check'):''} ${esc(r.n.name)}</span>`).join(' ');
    const why=st.ok?'':!st.ideo?`Needs a ${IDEO[F.ideo].n.toLowerCase()} government`:P.atWar&&!st.miss.length?'Cannot form during a war':`${st.miss.length} of ${st.req.length} still needed`;
    return`<div class="card" style="display:flex;gap:10px;align-items:flex-start">${fl}<div class="t" style="flex:1"><b>${esc(F.nm)}</b>${F.ideo?` <small class="mut">${IDEO[F.ideo].n}</small>`:''}<div style="margin-top:4px;line-height:1.9">${req||'<span class="mut">No other nations needed</span>'}</div>${why?`<small class="mut">${why}</small>`:''}</div>${btn('Form',st.ok?'primary':'','formgo',0,`data-v="${F.id}" ${st.ok?'':'disabled style="opacity:.35"'}`)}</div>`}).join('')}
  <div class="btns" style="margin-top:8px"><button data-act="closemodal">Close</button></div></div>`)}
function formAct(a,d){if(a==='formdlg')return formDialog();if(a==='formgo'){const F=FORMABLES.find(f=>f.id===d.v);if(F&&formNation(nat(G.player),F)){closeModal();updateTop();if(G.bigTab)renderBig()}}}
