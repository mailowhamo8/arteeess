'use strict';
/* ================= GAME DATA =================
   Static tables: resources, units, buildings, governments, laws, starting relations. */
const RAW=['oil','iron','copper','aluminum','chromium','titanium','tungsten','uranium','gold','diamond','phosphate'];
const PROC=['steel','electronics','motor','fertilizer'];
const RES=[...RAW,...PROC];
// i = map icon only, c = colour in the Resources map mode
const RINFO={oil:{n:'Oil',i:'barrel',p:3,c:'#2b2b2b'},iron:{n:'Iron',i:'pick',p:2,c:'#8a5a44'},copper:{n:'Copper',i:'coin',p:3,c:'#d4793a'},aluminum:{n:'Aluminum',i:'can',p:3,c:'#a9b6c4'},chromium:{n:'Chromium',i:'gear',p:4,c:'#6f8f9e'},titanium:{n:'Titanium',i:'nut',p:6,c:'#c9d3dd'},tungsten:{n:'Tungsten',i:'rock',p:6,c:'#5d6470'},uranium:{n:'Uranium',i:'rad',p:12,c:'#7ee04a'},gold:{n:'Gold',i:'ingot',p:10,c:'#e8c02e'},diamond:{n:'Diamond',i:'gem',p:12,c:'#7fe0ff'},phosphate:{n:'Phosphate',i:'flask',p:2,c:'#c48be0'},steel:{n:'Steel',p:5},electronics:{n:'Electronics',p:12},motor:{n:'Motor Parts',p:9},fertilizer:{n:'Fertilizer',p:4}};
const PROD={
oil:'US5 SA5 RU5 CA4 IQ4 CN3 AE4 IR4 BR3 KW3 NO3 MX3 KZ3 QA3 NG3 LY2 DZ2 AO2 VE2 OM2 AZ2 GY2 GB1 CO1 EG1 IN1 ID1 MY1 AR1 EC1 GA1 CG1 TM1 BH1 SS1 GQ1 TD1',
iron:'AU5 BR5 CN4 IN4 RU3 UA2 ZA2 CA2 SE2 IR2 KZ2 US2 CL1 MR1 PE1 MX1 TR1 VN1 NO1 LR1 SL1',
copper:'CL5 PE4 CD4 CN3 US3 AU2 ZM3 RU2 MX2 KZ2 ID2 PL1 CA1 MN1 PA1 IR1 AR1 PH1 LA1',
aluminum:'AU5 GN5 CN4 BR3 ID2 IN3 JM1 RU2 KZ1 SA1 VN1 MY1 GH1 SL1 GY1 SR1 CA2 AE1 BH1 NO1 IS1',
chromium:'ZA5 KZ4 TR3 IN3 FI2 ZW2 AL1 BR1 OM1 IR1 PK1 RU1 MG1',
titanium:'CN4 ZA3 AU3 MZ3 CA3 NO2 UA2 KE1 SN1 MG1 IN1 US1 RU2 JP1 KZ1 SL1 VN1',
tungsten:'CN5 VN3 RU2 BO2 RW2 AT1 PT1 ES1 MN1 KR1 GB1 CD1',
uranium:'KZ5 NA3 CA4 AU3 UZ2 RU2 NE2 CN1 UA1 IN1 ZA1 US1',
gold:'CN3 AU3 RU3 US2 CA2 PE2 GH2 ZA2 ML2 BF2 MX2 UZ2 ID1 BR1 PG1 SD1 TZ1 KZ1 GN1 CO1 AR1 KG1 SR1 CI1',
diamond:'RU5 BW5 CA3 CD3 AU2 AO3 ZA2 NA2 SL1 ZW1 LS1 TZ1 GN1 CF1 LR1 GY1',
phosphate:'MA5 CN4 US3 RU3 JO2 SA2 EG2 VN1 PE1 BR2 TN1 IL1 KZ1 SN1 TG1 DZ1 AU1 IN1 SY1 FI1'};
const PRODMAP={};for(const r in PROD)for(const tok of PROD[r].split(' ')){const iso=tok.slice(0,2),w=+tok.slice(2);(PRODMAP[iso]||(PRODMAP[iso]={}))[r]=w}

/* Units are Rise-of-Nations style stacks of one type. B = head-count of one freshly trained unit
   (10,000 infantry, 100 tanks …); a stack can be split in halves (10K → 5K → 2.5K …) and merged back.
   Cost, manpower, upkeep and stats are per B. spd and rng are in degrees (spd per day).
   cls = what kind of target it is; vs = damage multiplier against each class; hp = toughness;
   cap = can occupy cities; eq = troop-equivalents per head when occupying (a tank counts as 100 men).
   Target classes: soft, hard, air, sea (surface ships), sub (submarines), trans (land units crossing water).
   naval = sea-only, trained at a Naval Dockyard in a coastal city. Submarines can only be hit by units with a 'sub' value. */
const UNITS={
 inf:{n:'Infantry',B:10000,lbl:'men',cost:45,mp:10000,res:{},up:.45,oil:0,spd:.5,rng:.3,hp:1,cls:'soft',vs:{soft:1,hard:.5,air:.04},pw:1,days:10,base:false,cap:true,eq:1},
 tank:{n:'Tanks',B:100,lbl:'tanks',cost:110,mp:400,res:{steel:3,motor:2},up:1,oil:.12,spd:.85,rng:.3,hp:1.8,cls:'hard',vs:{soft:1.8,hard:1.4,air:0,sea:.1},pw:2.5,days:25,base:true,cap:true,eq:100},
 art:{n:'Artillery',B:100,lbl:'guns',cost:70,mp:2000,res:{steel:2},up:.5,oil:.02,spd:.42,rng:1.1,hp:.6,cls:'soft',vs:{soft:1.8,hard:1,air:0,sea:.7},pw:1.6,days:15,base:true,cap:false},
 aa:{n:'Anti-Air',B:100,lbl:'guns',cost:60,mp:1500,res:{steel:1,electronics:1},up:.45,oil:.02,spd:.48,rng:.8,hp:.8,cls:'soft',vs:{soft:.25,hard:.15,air:3.2},pw:1,days:15,base:true,cap:false},
 fig:{n:'Fighters',B:25,lbl:'jets',cost:130,mp:50,res:{aluminum:2,electronics:1},up:1,oil:.1,spd:3,rng:.6,hp:.8,cls:'air',vs:{soft:.5,hard:.3,air:2.6,sea:.35,trans:1},pw:1.5,days:25,base:true,cap:false,air:true},
 bomb:{n:'Bombers',B:15,lbl:'planes',cost:180,mp:75,res:{aluminum:3,electronics:1,steel:1},up:1.4,oil:.15,spd:2.5,rng:.6,hp:.7,cls:'air',vs:{soft:2.8,hard:2.2,air:0,sea:1.8,trans:2.5},pw:2.2,days:30,base:true,cap:false,air:true},
 dd:{n:'Destroyers',carry:2,B:10,lbl:'ships',cost:120,mp:2500,res:{steel:4,electronics:1},up:.9,oil:.15,spd:1.2,rng:.7,hp:1.2,cls:'sea',vs:{soft:.5,hard:.35,air:.8,sea:1.2,sub:1.8,trans:2.5},pw:2,days:30,naval:true,cap:false},
 cru:{n:'Cruisers',carry:1.5,B:5,lbl:'ships',cost:170,mp:3000,res:{steel:6,electronics:2},up:1.2,oil:.2,spd:1,rng:.9,hp:1.6,cls:'sea',vs:{soft:.7,hard:.5,air:2.2,sea:1.3,sub:.6,trans:2.5},pw:2.6,days:40,naval:true,cap:false},
 bb:{n:'Battleships',carry:1,B:2,lbl:'ships',cost:300,mp:3500,res:{steel:12,electronics:2},up:2,oil:.3,spd:.8,rng:1.6,hp:3,cls:'sea',vs:{soft:2,hard:1.6,air:.6,sea:2.4,sub:.2,trans:3},pw:4,days:60,naval:true,cap:false},
 sub:{n:'Submarines',B:6,lbl:'subs',cost:130,mp:600,res:{steel:4,electronics:1},up:.8,oil:.1,spd:1,rng:.6,hp:.9,cls:'sub',vs:{sea:2.4,sub:.6,trans:3},pw:2,days:35,naval:true,cap:false},
 cv:{n:'Carriers',carry:3,B:1,lbl:'carrier',cost:420,mp:5000,res:{steel:15,electronics:4,aluminum:4},up:2.6,oil:.3,spd:.8,rng:2,hp:3.5,cls:'sea',vs:{soft:1.2,hard:1,air:1.6,sea:1.6,sub:.3,trans:2},pw:4.5,days:80,naval:true,cap:false}};
const NAVAL=Object.keys(UNITS).filter(t=>UNITS[t].naval);
const UT=Object.keys(UNITS);
const K_DMG=.12;          // batches destroyed per day by one batch at multiplier 1
const MIN_SPLIT=1/16;     // smallest stack you can split down to, as a fraction of B
// White pictograms in a 24×16 box, used on the map (as Path2D) and in the UI (as SVG)
const UICON={
 inf:'M10.2 3.6a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0zM9.6 6h4.8l1 4.6h-1.6l-.6 4.4h-1.4l-.3-3.6h-.2l-.3 3.6h-1.4l-.6-4.4H8.6zM14.6 6.4l5-4.4.8.8-5 4.4z',
 tank:'M2.5 10.2h19l-2.2 3.8H4.7zM7.5 6h7l1.2 4h-9.4zM15 7.2h7.5v1.4H15z',
 art:'M6.4 11.6a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0zM8.6 10.2l11.8-6.4.8 1.4-11.8 6.4zM9.8 12.4l-7.4 2.2.3 1 7.4-2.2z',
 aa:'M5 11.5h14V14H5zM8.5 8.2h7v3.3h-7zM9.6 8.4l3.6-7.2h1.3l-3.6 7.2zM12.6 8.4l3.6-7.2h1.3l-3.6 7.2z',
 fig:'M3 7.2h14.5l4.5.8-4.5.8H3zM8.5 7.2l3.4-5.4h2l-1.4 5.4zM8.5 8.8l3.4 5.4h2l-1.4-5.4zM3 7.2l-1.2-3h1.8l2.4 3zM3 8.8l-1.2 3h1.8l2.4-3z',
 bomb:'M2 7h15.5l4.5 1-4.5 1H2zM6.5 7l4.6-6h3l-2.4 6zM6.5 9l4.6 6h3l-2.4-6zM2 7l-1-2.4h1.8L5 7zM2 9l-1 2.4h1.8L5 9zM9.5 3.8h2v1.6h-2zM9.5 10.6h2v1.6h-2z',
 dd:'M1 10h22l-3 4H4zM8 7h7v3H8zM11 3h1.2v4H11zM15 8h5.5v1H15z',
 cru:'M1 10h22l-3 4H4zM6 6.5h10V10H6zM9 3h3v3.5H9zM16 7.5h5.5v1H16zM2.5 7.5H6v1H2.5z',
 bb:'M0 10h24l-3 4.5H3zM7.5 6h9v4h-9zM10 2.5h4V6h-4zM2.5 8h4v2h-4zM17.5 8h4v2h-4zM0 8.4h2.5v.9H0zM21.5 8.4H24v.9h-2.5z',
 sub:'M2 10c0-2 2-3 4-3h12c2.5 0 4 1.5 4 3s-1.5 3-4 3H6c-2 0-4-1-4-3zM10 3.5h3V7h-3zM11 2h1v1.6h-1z',
 cv:'M0 9h24l-2 5H3zM16.5 4h3.5v5h-3.5zM2 7.6h13v.9H2z'};

const BLD={
 civ:{n:'Civilian Factory',cost:60,res:{steel:1},days:30,max:5,d:'+15% city income'},
 mine:{n:'Mine Upgrade',cost:40,res:{},days:20,max:3,d:'+100% resource output',req:c=>!!c.res},
 steel:{n:'Steel Mill',cost:70,res:{},days:30,max:3,d:'1 Iron → 1 Steel /day per level'},
 elec:{n:'Electronics Plant',cost:100,res:{steel:2},days:40,max:3,d:'1 Copper (+0.2 Gold) → 1 Electronics'},
 motor:{n:'Motor Works',cost:90,res:{steel:2},days:35,max:3,d:'1 Steel + 0.5 Aluminum → 1 Motor Parts'},
 fert:{n:'Fertilizer Plant',cost:50,res:{},days:25,max:2,d:'1 Phosphate → 1 Fertilizer (growth, stability)'},
 fort:{n:'Fortifications',cost:35,res:{steel:1},days:20,max:3,d:'+25% defense, slower occupation'},
 base:{n:'Military Base',cost:80,res:{steel:2},days:30,max:1,d:'Unlocks tanks, artillery, aircraft'},
 port:{n:'Naval Dockyard',cost:90,res:{steel:3},days:30,max:1,d:'Builds warships (coastal cities only)',req:c=>c.coast},
 silo:{n:'Missile Silo',cost:400,res:{steel:20,electronics:10},days:90,max:1,d:'Allows nuclear missiles'}};

// c = map colour in the Ideology map mode
// Governments. The five base ideologies, then the in-between ones (like Rise of Nations): fam lists the base ideologies
// a government is related to (related governments get along, see kin), base picks names, flags and faction names,
// agg is how warlike the AI is under it, dem/mon mark democratic and royal systems.
const IDEO={
 dem:{n:'Democracy',c:'#4f8fff',inc:1.1,mp:.9,stab:8,just:1.5,we:1.3,atk:1,up:1,bld:1,agg:.08,dem:1},
 com:{n:'Communism',c:'#e03b3b',inc:.95,mp:1.4,stab:0,just:1,we:.9,atk:1,up:1,bld:.8,agg:.3},
 aut:{n:'Authoritarian',c:'#9c7a3c',inc:1,mp:1.25,stab:-3,just:.6,we:.8,atk:1.1,up:.9,bld:1,agg:.5},
 mon:{n:'Monarchy',c:'#b48be0',inc:1,mp:1,stab:10,just:1,we:1,atk:1,up:1,bld:1,agg:.2,mon:1},
 the:{n:'Theocracy',c:'#3fae6a',inc:.9,mp:1.2,stab:6,just:.9,we:.7,atk:1.05,up:1,bld:1,agg:.35},
 soc:{n:'Socialism',c:'#e8789a',inc:1.02,mp:1.15,stab:4,just:1.25,we:1.1,atk:1,up:1,bld:.9,agg:.14,dem:1,fam:['dem','com'],base:'com'},
 lib:{n:'Liberalism',c:'#f2c94c',inc:1.18,mp:.8,stab:4,just:1.6,we:1.4,atk:1,up:1,bld:1.05,agg:.06,dem:1,fam:['dem'],base:'dem'},
 cmon:{n:'Constitutional Monarchy',c:'#86a6ec',inc:1.06,mp:.95,stab:10,just:1.3,we:1.15,atk:1,up:1,bld:1,agg:.12,dem:1,mon:1,fam:['dem','mon'],base:'mon'},
 nat:{n:'Nationalism',c:'#5d8a96',inc:1.04,mp:1.12,stab:2,just:.95,we:1.05,atk:1.05,up:1,bld:1,agg:.35,fam:['dem','aut'],base:'aut'},
 amon:{n:'Absolute Monarchy',c:'#7d4fb0',inc:1,mp:1.15,stab:6,just:.8,we:.9,atk:1.05,up:.95,bld:1,agg:.3,mon:1,fam:['mon','aut'],base:'mon'},
 rdem:{n:'Religious Democracy',c:'#9fd68f',inc:1,mp:1.05,stab:7,just:1.2,we:1.05,atk:1,up:1,bld:1,agg:.15,dem:1,fam:['dem','the'],base:'the'},
 ssoc:{n:'State Socialism',c:'#a8323e',inc:.97,mp:1.35,stab:-1,just:.8,we:.85,atk:1.05,up:.95,bld:.85,agg:.4,fam:['com','aut'],base:'com'}};
for(const k in IDEO){IDEO[k].fam??=[k];IDEO[k].base??=k}
// related governments: the same, or sharing a base ideology (Socialism is kin to both Democracy and Communism)
const kin=(a,b)=>a===b||IDEO[a].fam.some(x=>IDEO[b].fam.includes(x));
const isDem=k=>!!IDEO[k]?.dem,isMon=k=>!!IDEO[k]?.mon;
// support is shared across all governments, so thresholds made for five ideologies are scaled down
const SUPK=.6;
const IK=Object.keys(IDEO);
const TAX=[{n:'Low Taxes',inc:.8,stab:6},{n:'Normal Taxes',inc:1,stab:0},{n:'High Taxes',inc:1.2,stab:-8},{n:'Extreme Taxes',inc:1.4,stab:-18}];
const CONS=[{n:'Volunteer Army',r:.012,stab:4,inc:1},{n:'Limited Conscription',r:.025,stab:0,inc:1},{n:'Wide Conscription',r:.05,stab:-6,inc:.95},{n:'Total Call-up',r:.1,stab:-15,inc:.85}];

const START_IDEO={};Object.entries({com:'CU KP',the:'IR AF VA',mon:'MA JO',amon:'SA AE QA KW OM BH BN SZ',aut:'RU BY TM TJ ER MM SD AZ UZ KH',
  ssoc:'CN VN LA VE NI',soc:'BO NP LK',lib:'CH IE EE AR UY',cmon:'GB ES NL BE SE NO DK JP TH MY BT LU LI MC TO LS AD',nat:'TR HU RS GE SG',rdem:'PK LB MR'}).forEach(([k,v])=>v.split(' ').forEach(i=>START_IDEO[i]=k));
// [members, opinion bonus between each pair]
const BLOCS=[['US CA GB FR DE IT ES PT NL BE LU DK NO IS PL CZ SK HU RO BG GR TR HR SI AL ME MK EE LV LT FI SE',30],['FR DE IT ES PT NL BE LU DK PL CZ SK HU RO BG GR HR SI EE LV LT FI SE AT IE CY MT',20],['RU BY KZ KG TJ AM',25],['CN RU IR KP BY',25],['US JP KR AU NZ TW PH',25],['SA AE QA KW OM BH',25],['VE CU NI BO',20],['US GB CA AU NZ',20]];
// A-B-penalty
const RIVALS='IN-PK-45 IL-IR-70 KR-KP-65 CN-TW-60 RU-UA-85 GR-TR-15 SA-IR-40 AM-AZ-55 US-IR-50 US-KP-55 CN-IN-25 US-CN-20 US-RU-40 MA-DZ-30 ET-ER-30 VE-GY-35 SD-SS-30 CN-JP-25 RS-XK-40 IL-LB-40 IL-SY-40 AF-PK-25 GB-AR-20 CN-PH-20 RU-GE-40 RU-PL-35 RU-EE-30 RU-LT-30 RU-LV-30 GB-RU-35 JP-KP-45 CD-RW-40';
// Map colours [h,s,l] for well-known nations
const PRESET={US:[215,55,50],GB:[355,60,45],FR:[218,58,52],DE:[0,0,45],RU:[130,38,36],CN:[45,65,48],IN:[28,72,52],JP:[30,25,80],BR:[130,50,40],CA:[0,50,48],AU:[175,57,38],IT:[140,45,45],ES:[45,78,48],TR:[2,58,40],IR:[100,35,40],SA:[145,45,32],MX:[160,40,35],ID:[0,55,55],PK:[150,55,28],EG:[40,55,58],NG:[115,45,45],UA:[50,80,55],PL:[350,60,62],KR:[205,60,55],KP:[0,65,30],ZA:[90,40,40],AR:[195,60,65]};

/* ---- Pacing / diplomacy tuning (edit these to taste) ---- */
// Minimum days between AI proposals of a kind reaching the player, from anyone
const ASK_GLOBAL={trade:30,ally:20,faction:30,subj:120,peace:0,forcepeace:60,joinwar:25,callarms:15};
// Minimum days before the SAME nation may send the player that kind of proposal again
const ASK_NATION={trade:240,ally:180,faction:180,subj:365,peace:30,forcepeace:180,joinwar:120,callarms:45};
const MAX_PENDING_ASKS=3;     // AI proposals stop while this many are waiting for an answer
const INTEG_DAYS=1095;        // days before an annexed province becomes a core
const ANNEX_DAYS=365;         // a puppet must be held this long before it can be annexed
const SUBJ_COOLDOWN=365;      // days before the same nation can be asked to submit again
const WAR_RECOVERY=400;       // days an AI waits after a war before planning another
