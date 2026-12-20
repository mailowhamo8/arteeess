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

/* ---- alternate history and proposed states ---- */
// a US flag with n stars: 13 stripes and a canton with as many rows of stars as fit
function USF(x,n){STRIPES(x,13,'#b31942','#fff');const W=24,H=40*7/13;hRC(x,'#0a3161',0,0,W,H);
  const rows=Math.max(1,Math.round(Math.sqrt(n*H/W))),cols=Math.ceil(n/rows),r=Math.min(W/cols,H/rows)*.4;let k=0;
  for(let j=0;j<rows;j++){const inRow=Math.min(cols,n-k);for(let i=0;i<inRow;i++)STAR(x,(W-inRow*W/cols)/2+(i+.5)*W/cols,(j+.5)*H/rows,r,'#fff');k+=inRow}}
FMF('continental','Continental Union',x=>USF(x,60));
FMF('allmexico','Greater United States',x=>USF(x,55));
FMF('uscarib','American Caribbean Commonwealth',x=>USF(x,54));
FMF('uspacific','American Pacific Commonwealth',x=>USF(x,53));
FMF('usamericas','United States of the Americas',x=>USF(x,72));
FMF('grcanada','Greater Canada',x=>{VS(x,['#d52b1e','#fff','#fff','#d52b1e']);LEAF(x,30,19,9,'#d52b1e');STARRING(x,30,20,13,3,1.6,'#0a3161')});
FMF('germconf','German Confederation',x=>hHS(x,['#000','#dd0000','#ffce00']));
FMF('caroling','Carolingian Empire',x=>{hRC(x,'#1c2f6b',0,0,60,40);CROWN(x,30,17,10,'#e0b43a');hRC(x,'#e0b43a',0,34,60,2);hRC(x,'#e0b43a',0,4,60,2)});
FMF('angevin','Angevin Empire',x=>{hRC(x,'#c8102e',0,0,60,40);LION(x,30,12,7,'#f2c230');LION(x,30,28,7,'#f2c230')});
FMF('francobrit','Franco-British Union',x=>{TRICOL_FR(x);UNION(x,0,0,30,20)});
FMF('czsl','Czechoslovakia',x=>{hHS(x,['#fff','#d7141a']);POLY(x,'#11457e',[[0,0],[30,20],[0,40]])});
FMF('polczech','Polish-Czechoslovak Confederation',x=>{hHS(x,['#fff','#dc143c']);POLY(x,'#11457e',[[0,0],[20,20],[0,40]]);EAGLE(x,40,10,5,'#dc143c')});
FMF('grgreece','Greater Greece',x=>{hRC(x,'#0d5eaf',0,0,60,40);GCROSS(x,'#fff',7);CROWN(x,30,20,4,'#f2c230')});
FMF('grromania','Greater Romania',x=>{VS(x,['#002b7f','#fcd116','#ce1126']);EAGLE(x,30,20,8,'#7a5a10')});
FMF('sanstef','San Stefano Bulgaria',x=>{hHS(x,['#fff','#00966e','#d62612']);LION(x,12,8,5,'#f2c230')});
FMF('gralbania','Greater Albania',x=>{hRC(x,'#e41e20',0,0,60,40);EAGLE(x,30,20,11,'#000',2);STAR(x,30,5,2.4,'#f2c230')});
FMF('grfinland','Greater Finland',x=>{hRC(x,'#fff',0,0,60,40);hRC(x,'#002f6c',17,0,8,40);hRC(x,'#002f6c',0,16,60,8);LION(x,46,8,4,'#f2c230')});
FMF('unionstate','Union State',x=>{hHS(x,['#fff','#0039a6','#d52b1e'],0,20);hHS(x,['#4aa657','#c8313e'],20,40);STARRING(x,30,20,0,1,4,'#f2c230')});
FMF('irredenta','Italia Irredenta',x=>{TRICOL_IT(x);STAR(x,30,20,6,'#ce2b37')});
FMF('pinkmap','Pink Map (Portuguese Africa)',x=>{VS(x,['#0033a0','#fff']);SHIELD(x,30,20,10,13,'#fff');SHIELD(x,30,20,7,10,'#0033a0');CROWN(x,30,9,4,'#f2c230');hRC(x,'#e48fae',0,36,60,4)});
FMF('capecairo','Cape to Cairo Dominion',x=>{hRC(x,'#012169',0,0,60,40);UNION(x,0,0,30,20);hRC(x,'#c8102e',43,0,3,40);LION(x,46,30,6,'#f2c230')});
FMF('mittelafr','Mittelafrika',x=>{hHS(x,['#000','#fff','#dd0000']);DISC(x,30,20,8,'#fff');RING(x,30,20,8,'#000',1);LION(x,30,21,5,'#000')});
FMF('frunion','French Union',x=>{TRICOL_FR(x);STARRING(x,30,20,6,8,1.3,'#f2c230')});
FMF('cafed','Federation of Rhodesia and Nyasaland',x=>{hRC(x,'#012169',0,0,60,40);UNION(x,0,0,30,20);SHIELD(x,45,27,12,15,'#fff');DISC(x,45,22,2.4,'#f2c230');for(let i=0;i<3;i++)LINE(x,'#000',1.4,[[39.5,27+i*3],[50.5,27+i*3]])});
FMF('senegambia','Senegambia Confederation',x=>{hHS(x,['#ce1126','#0c1c8c','#00853f']);hRC(x,'#fdef42',0,12,60,2);hRC(x,'#fdef42',0,26,60,2);STAR(x,30,20,4,'#fdef42')});
FMF('malifed','Mali Federation',x=>{VS(x,['#14b53a','#fcd116','#ce1126']);LINE(x,'#000',1.6,[[30,11],[30,29]]);LINE(x,'#000',1.6,[[25,14],[35,14]]);LINE(x,'#000',1.6,[[25,14],[25,10]]);LINE(x,'#000',1.6,[[35,14],[35,10]]);LINE(x,'#000',1.6,[[25,29],[35,29]])});
FMF('uas','Union of African States',x=>{hHS(x,['#ce1126','#fcd116','#006b3f']);for(const cx of [20,30,40])STAR(x,cx,20,4,'#000')});
FMF('grsomalia','Greater Somalia',x=>{hRC(x,'#4189dd',0,0,60,40);STAR(x,30,20,9,'#fff');STARRING(x,30,20,14,5,1.4,'#fff')});
FMF('kongo','Kingdom of Kongo',x=>{hRC(x,'#a3121f',0,0,60,40);GCROSS(x,'#f2c230',5);for(const [a,b] of [[14,10],[46,10],[14,30],[46,30]])STAR(x,a,b,3,'#fff')});
FMF('westindies','West Indies Federation',x=>{hRC(x,'#003c8f',0,0,60,40);for(let j=0;j<4;j++)LINE(x,'#fff',1.6,Array.from({length:31},(_,i)=>[i*2,12+j*5+Math.sin(i*.8)*1.2]));DISC(x,30,10,5,'#f7941d')});
FMF('antilles','Antillean Confederation',x=>{STRIPES(x,5,'#002a8f','#fff');POLY(x,'#cf142b',[[0,0],[26,20],[0,40]]);for(let i=0;i<3;i++)STAR(x,7,10+i*10,2.6,'#fff')});
FMF('hispaniola','Unified Hispaniola',x=>{hHS(x,['#00209f','#d21034']);hRC(x,'#fff',22,13,16,14);DISC(x,30,20,4,'#016a16')});
FMF('perubol','Peru-Bolivian Confederation',x=>{hRC(x,'#d91023',0,0,60,40);for(const cx of [16,30,44])DISC(x,cx,20,5,'#f2c230');RING(x,30,20,16,'#fff',1)});
FMF('abc','ABC Union',x=>{VS(x,['#75aadb','#009c3b','#d52b1e']);for(const cx of [10,30,50])STAR(x,cx,20,4.5,'#fff')});
FMF('ukpba','United Kingdom of Portugal, Brazil and the Algarves',x=>{hRC(x,'#fff',0,0,60,40);DISC(x,30,21,10,'#0033a0');RING(x,30,21,7,'#f2c230',1.6);SHIELD(x,30,21,6,7,'#fff');CROWN(x,30,7,5,'#f2c230')});
FMF('lusophone','Lusophone Commonwealth',x=>{hRC(x,'#fff',0,0,60,40);const cs=['#046a38','#da291c','#002776','#fcd116','#000','#009b3a','#ce1126','#0033a0','#fff200'];cs.forEach((c,i)=>{const a=-Math.PI/2+i*2*Math.PI/cs.length;DISC(x,30+12*Math.cos(a),20+12*Math.sin(a),2.6,c)})});
FMF('hashemite','Hashemite Arabia',x=>{hHS(x,['#000','#007a3d','#fff']);POLY(x,'#ce1126',[[0,0],[26,20],[0,40]]);CROWN(x,8,20,4,'#f2c230')});
FMF('far','Federation of Arab Republics',x=>{hHS(x,['#ce1126','#fff','#000']);EAGLE(x,30,20,6,'#c09300')});
FMF('arabislam','Arab Islamic Republic',x=>{hHS(x,['#ce1126','#fff','#000']);CRES(x,28,20,5,'#239e46','#fff');STAR(x,33,20,2,'#239e46')});
FMF('grsyria','Greater Syria',x=>{hHS(x,['#000','#007a3d','#fff']);POLY(x,'#ce1126',[[0,0],[24,20],[0,40]]);STAR(x,8,20,3,'#fff',7)});
FMF('gulf','Gulf Union',x=>{hRC(x,'#00539b',0,0,60,40);hRC(x,'#fff',0,30,60,10);STARRING(x,30,15,9,6,2,'#f2c230')});
FMF('turan','Turan',x=>{hRC(x,'#00afca',0,0,60,40);hRC(x,'#c8102e',0,0,60,6);CRES(x,26,22,8,'#fff','#00afca',.35,.82);STAR(x,36,22,3.4,'#fff')});
FMF('maphilindo','Maphilindo',x=>{hHS(x,['#ce1126','#fff','#0038a8']);RAYS(x,30,20,8,'#fcd116',16,.55);DISC(x,30,20,4,'#fcd116')});
FMF('grmalaysia','Greater Malaysia',x=>{STRIPES(x,10,'#cc0001','#fff');hRC(x,'#010066',0,0,30,24);CRES(x,13,12,7,'#fc0','#010066',.4,.8);STAR(x,22,12,4,'#fc0',14)});
FMF('indoraya','Greater Indonesia',x=>{hHS(x,['#ce1126','#fff']);STAR(x,30,20,6,'#f2c230');STARRING(x,30,20,12,4,1.6,'#f2c230')});
FMF('indochina','Indochinese Federation',x=>{hRC(x,'#0b3d91',0,0,60,40);hRC(x,'#da251d',0,14,60,12);for(const cx of [16,30,44])STAR(x,cx,20,4,'#ffde00')});
FMF('pacific','Pacific Islands Federation',x=>{hRC(x,'#5ab1e8',0,0,60,40);for(let j=0;j<2;j++)LINE(x,'#fff',1.6,Array.from({length:31},(_,i)=>[i*2,30+j*5+Math.sin(i*.8)*1.2]));STARRING(x,30,14,8,5,2.4,'#fff')});
FMF('imperial','Imperial Federation',x=>{hRC(x,'#012169',0,0,60,40);UNION(x,0,0,30,20);CROWN(x,45,10,5,'#f2c230');STARRING(x,45,27,7,6,1.8,'#fff')});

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
 // alternate history and proposed states (what might have been)
 ['continental','Continental Union','US CA','US CA',null,'FM:continental'],
 ['allmexico','Greater United States','US','US MX',null,'FM:allmexico'],
 ['uscarib','American Caribbean Commonwealth','US','US CU DO HT PA',null,'FM:uscarib'],
 ['uspacific','American Pacific Commonwealth','US','US PH PW MH FM',null,'FM:uspacific'],
 ['usamericas','United States of the Americas','US','US CA MX CU GT HN SV NI CR PA',null,'FM:usamericas'],
 ['grcanada','Greater Canada','CA','CA JM BS BB',null,'FM:grcanada'],
 ['mexemp','First Mexican Empire','MX','MX GT HN SV NI CR','mon','MX:emp1'],
 ['germconf','German Confederation','DE AT','DE AT LU LI CZ',null,'FM:germconf'],
 ['caroling','Carolingian Empire','FR DE','FR DE IT NL BE LU AT CH','mon','FM:caroling'],
 ['napoleon','Napoleonic Empire','FR','FR BE NL IT ES DE PL','mon','FR:emp'],
 ['angevin','Angevin Empire','GB','GB FR IE','mon','FM:angevin'],
 ['francobrit','Franco-British Union','GB FR','GB FR',null,'FM:francobrit'],
 ['czsl','Czechoslovakia','CZ SK','CZ SK',null,'FM:czsl'],
 ['polczech','Polish-Czechoslovak Confederation','PL CZ','PL CZ SK',null,'FM:polczech'],
 ['grgreece','Greater Greece','GR','GR CY TR AL',null,'FM:grgreece'],
 ['grromania','Greater Romania','RO MD','RO MD',null,'FM:grromania'],
 ['sanstef','San Stefano Bulgaria','BG','BG MK',null,'FM:sanstef'],
 ['gralbania','Greater Albania','AL XK','AL XK',null,'FM:gralbania'],
 ['holycrown','Lands of the Holy Crown','HU','HU SK HR','mon','HU:king'],
 ['grfinland','Greater Finland','FI','FI EE',null,'FM:grfinland'],
 ['rusemp','Russian Empire','RU','RU FI PL UA BY LT LV EE GE AM AZ MD','mon','RU:imp'],
 ['unionstate','Union State','RU BY','RU BY',null,'FM:unionstate'],
 ['irredenta','Italia Irredenta','IT','IT MT SM VA SI',null,'FM:irredenta'],
 ['pinkmap','Pink Map (Portuguese Africa)','PT','PT AO MZ ZM ZW MW',null,'FM:pinkmap'],
 ['capecairo','Cape to Cairo Dominion','GB','GB EG SD SS UG KE TZ ZM ZW ZA',null,'FM:capecairo'],
 ['mittelafr','Mittelafrika','DE','DE CD TZ AO CM NA',null,'FM:mittelafr'],
 ['frunion','French Union','FR','FR DZ MA TN SN ML CI MG VN',null,'FM:frunion'],
 ['cafed','Federation of Rhodesia and Nyasaland','ZW ZM','ZW ZM MW',null,'FM:cafed'],
 ['senegambia','Senegambia Confederation','SN GM','SN GM',null,'FM:senegambia'],
 ['malifed','Mali Federation','SN ML','SN ML',null,'FM:malifed'],
 ['uas','Union of African States','GH GN ML','GH GN ML',null,'FM:uas'],
 ['nilevalley','Kingdom of Egypt and the Sudan','EG','EG SD SS','mon','EG:king'],
 ['ethfed','Federation of Ethiopia and Eritrea','ET','ET ER',null,'ET:emp'],
 ['grsomalia','Greater Somalia','SO','SO DJ',null,'FM:grsomalia'],
 ['kongo','Kingdom of Kongo','CD CG AO','CD CG AO','mon','FM:kongo'],
 ['grza','Greater South Africa','ZA','ZA LS SZ BW NA',null,'ZA:union'],
 ['westindies','West Indies Federation','JM TT BB','JM TT BB LC GD DM AG KN VC',null,'FM:westindies'],
 ['antilles','Antillean Confederation','CU DO','CU DO HT',null,'FM:antilles'],
 ['hispaniola','Unified Hispaniola','HT DO','HT DO',null,'FM:hispaniola'],
 ['perubol','Peru-Bolivian Confederation','PE BO','PE BO',null,'FM:perubol'],
 ['abc','ABC Union','AR BR CL','AR BR CL',null,'FM:abc'],
 ['ukpba','United Kingdom of Portugal, Brazil and the Algarves','PT BR','PT BR','mon','FM:ukpba'],
 ['brazemp','Empire of Brazil','BR','BR UY','mon','BR:emp'],
 ['spanemp','Spanish Empire','ES','ES MX CO PE AR CU PH','mon','ES:burg'],
 ['lusophone','Lusophone Commonwealth','PT BR','PT BR AO MZ',null,'FM:lusophone'],
 ['arabfed','Arab Federation','IQ JO','IQ JO','mon','SA:revolt'],
 ['hashemite','Hashemite Arabia','JO','JO IQ SA SY','mon','FM:hashemite'],
 ['far','Federation of Arab Republics','EG LY SY','EG LY SY',null,'FM:far'],
 ['arabislam','Arab Islamic Republic','LY TN','LY TN',null,'FM:arabislam'],
 ['grsyria','Greater Syria','SY','SY LB JO',null,'FM:grsyria'],
 ['gulf','Gulf Union','SA AE','SA KW BH QA AE OM',null,'FM:gulf'],
 ['turan','Turan','TR','TR AZ TM UZ KZ KG',null,'FM:turan'],
 ['maphilindo','Maphilindo','MY PH ID','MY PH ID',null,'FM:maphilindo'],
 ['grmalaysia','Greater Malaysia','MY','MY SG BN',null,'FM:grmalaysia'],
 ['indoraya','Greater Indonesia','ID','ID MY BN TL',null,'FM:indoraya'],
 ['indochina','Indochinese Federation','VN LA KH','VN LA KH',null,'FM:indochina'],
 ['roc','Republic of China (Reunified)','TW','TW CN MN',null,'CN:roc'],
 ['pacific','Pacific Islands Federation','FJ TO WS VU SB','FJ TO WS VU SB',null,'FM:pacific'],
 ['imperial','Imperial Federation','GB','GB CA AU NZ ZA IE IN',null,'FM:imperial'],
].map(([id,nm,who,need,ideo,f])=>({id,nm,who:who.split(' '),need:need.split(' '),ideo,f}));

const isoNat=iso=>G.nations.find(m=>m.iso2===iso);
// Requirements for nation n: every required nation (other than n) that exists in this world
function formReq(n,F){return F.need.filter(i=>i!==n.iso2&&isoNat(i)).map(i=>({iso:i,n:isoNat(i),ok:holdsNation(n,i)}))}
function canFormAt(n,F){return!!n.iso2&&F.who.includes(n.iso2)&&n.formed!==F.id&&!(G.formed||{})[F.id]&&n.overlord<0}
function formStatus(n,F){const req=formReq(n,F),miss=req.filter(r=>!r.ok),ideo=!F.ideo||IDEO[n.ideo].fam.includes(F.ideo);return{req,miss,ideo,ok:!miss.length&&ideo&&!n.atWar}}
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
  const txt=`${flag(n,'sm')} <b>${esc(n.name)}</b> has been declared${k?`, uniting ${k} cities as its own`:''}.`;
  if(isHuman(n.id)){pushP(n.id);try{feed(txt,'good',null,9000);sfx('capture')}finally{popP()}}else news(txt,[n.id],'warn',8000);return true}

// AI: proclaim a formable once it qualifies (checked with the weekly identity tick)
function aiFormables(n){if((isHuman(n.id)||n.rebel))return;for(const F of formablesFor(n)){if(formStatus(n,F).ok&&rnd()<.5){formNation(n,F);return}}}

/* ---- player UI: Politics tab section and dialog ---- */
function formablesHTML(){const P=nat(G.player);const fs=formablesFor(P);if(!fs.length)return'';
  const ready=fs.filter(F=>formStatus(P,F).ok).length;
  return`<div class="sec">Formable nations</div><div class="card" style="display:flex;align-items:center;gap:10px"><div class="t" style="flex:1"><b>${fs.length} nation${fs.length>1?'s':''} we could form</b><small>${ready?`<span class="g">${ready} ready to form</span>`:'Control the required lands (their capitals, or as our puppets) to unlock them'}</small></div>${btn('Formables…',ready?'primary':'','formdlg',0)}</div>`}
function formDialog(){const P=nat(G.player),fs=formablesFor(P);
  modal(`<div class="ph"><div><h2>Formable nations</h2><div class="sub">Hold each required nation's original capital, or have it as our puppet. Forming makes those lands our cores and merges the required puppets into us.</div></div><button class="x" data-act="closemodal">X</button></div><div class="pb">
  ${fs.map(F=>{const st=formStatus(P,F),fl=F.f&&HFLAGS.get(F.f)?`<img src="${flagURL({...P,id:-1,iso2:'',flagV:{p:'hist',h:F.f}})}" style="width:54px;height:36px;display:block;flex:none">`:'';
    const req=st.req.map(r=>`<span class="chip ${r.ok?'g':''}" style="${r.ok?'':'opacity:.6'}">${r.ok?ico('check'):''} ${esc(r.n.name)}</span>`).join(' ');
    const why=st.ok?'':!st.ideo?`Needs a ${IDEO[F.ideo].n.toLowerCase()} government`:P.atWar&&!st.miss.length?'Cannot form during a war':`${st.miss.length} of ${st.req.length} still needed`;
    return`<div class="card" style="display:flex;gap:10px;align-items:flex-start">${fl}<div class="t" style="flex:1"><b>${esc(F.nm)}</b>${F.ideo?` <small class="mut">${IDEO[F.ideo].n}</small>`:''}<div style="margin-top:4px;line-height:1.9">${req||'<span class="mut">No other nations needed</span>'}</div>${why?`<small class="mut">${why}</small>`:''}</div>${btn('Form',st.ok?'primary':'','formgo',0,`data-v="${F.id}" ${st.ok?'':'disabled style="opacity:.35"'}`)}</div>`}).join('')}
  <div class="btns" style="margin-top:8px"><button data-act="closemodal">Close</button></div></div>`)}
function formAct(a,d){if(a==='formdlg')return formDialog();if(a==='formgo'){const F=FORMABLES.find(f=>f.id===d.v);if(F&&formNation(nat(G.player),F)){closeModal();updateTop();if(G.bigTab)renderBig()}}}
