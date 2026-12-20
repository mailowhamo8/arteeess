'use strict';
/* ================= DIPLOMACY =================
   Alliances, factions, puppets, sanctions, gifts, rebels, government change, uprisings. */
function sharedEnemy(a,b){return G.wars.some(w=>sideOf(w,a)&&sideOf(w,a)===sideOf(w,b))||[...nat(a).nbrs].some(x=>op(a,x)<-40&&op(b,x)<-40)}
function coalitionStr(t,vs){const T=nat(t);let s=T.str;for(const n of G.nations){if(!n.alive||n.id===t||n.id===vs)continue;if(T.overlord===n.id||n.overlord===t)s+=n.str;else if(T.faction>=0&&n.faction===T.faction)s+=n.str*.8;else if(T.allies.has(n.id))s+=n.str*.6}return s}

/* ---- Alliances ---- */
function aiAcceptAlliance(b,a){const B=nat(b);if(B.overlord>=0||B.rebel||B.allies.size>=6)return false;
  const threatBonus=B.threat>=0&&B.threat!==a&&op(a,B.threat)<-10?20:0;
  return op(b,a)+(nat(a).ideo===B.ideo?10:kin(nat(a).ideo,B.ideo)?4:-5)+(sharedEnemy(a,b)?25:0)+threatBonus-(nat(a).atWar?15:0)+(nat(a).str>B.str?8:0)>45}
function proposeAlliance(a,b){const A=nat(a),B=nat(b);if(friendly(a,b)||atWar(a,b))return;
  const ok=()=>{A.allies.add(b);B.allies.add(a);addOp(a,b,10,5);addOp(b,a,10,5);news(`${flag(A,'sm')} ${esc(A.name)} and ${flag(B,'sm')} ${esc(B.name)} formed an alliance.`,[a,b],'good',5000)};
  if(isHuman(b)){pushP(b);try{if(!canAskPlayer(a,'ally'))return;ask(`${flag(A,'sm')} <b>${esc(A.name)}</b> offers an alliance.`,ok);return}finally{popP()}}
  if(isHuman(a)){pushP(a);try{const left=cdLeft(A,'ally:'+b,60);if(left)return feed(`${esc(B.name)} will not think about another alliance offer for ${left} days.`,'warn')}finally{popP()}}
  if(aiAcceptAlliance(b,a))ok();else if(isHuman(a)){pushP(a);try{setCD(A,'ally:'+b);feed(`${esc(B.name)} said no to our alliance.`,'warn')}finally{popP()}}}
function breakAlliance(a,b){nat(a).allies.delete(b);nat(b).allies.delete(a);addOp(b,a,-25,-5);news(`${esc(nat(a).name)} broke its alliance with ${esc(nat(b).name)}.`,[a,b],'warn',5000)}

/* ---- Factions ---- */
const FNAMES={soc:['Progressive Alliance','Social Front'],lib:['Liberal Accord','Free Trade Pact'],cmon:['Concert of Crowns','Realm League'],nat:['National Front','Sovereign Pact'],amon:['Council of Thrones','Sovereign Crowns'],rdem:['Faith and Freedom Pact','Covenant of Nations'],ssoc:['Revolutionary Front',"People's Bloc"],dem:['Democratic Alliance','Free Nations Pact','Atlantic Accord'],com:['Red Pact','Socialist Bloc','Workers\' Union'],aut:['Axis of Order','Iron Pact','Eastern Coalition'],mon:['Crown League','Royal Concord'],the:['Holy Union','Covenant League']};
function createFaction(a,name){const A=nat(a);if(A.faction>=0||A.overlord>=0)return;if(a===G.player&&G.factions.some(f=>f.alive&&f.name===(name||'').trim()))return feed('That name is taken.','warn',null,2500);let nm=(name||'').trim()||pick(FNAMES[A.ideo]||FNAMES[IDEO[A.ideo].base]);if(G.factions.some(f=>f.alive&&f.name===nm))nm+=' '+(G.factions.length+1);
  const f={id:G.factions.length,name:nm,leader:a,members:[a],alive:true,closed:false,born:G.day};G.factions.push(f);A.faction=f.id;
  news(`${flag(A,'sm')} <b>${esc(A.name)}</b> founded the faction <b>${esc(nm)}</b>.`,[a],'good');toP(a,()=>sfx('faction'));for(const x of [...A.allies])inviteFaction(f.id,x)}
function inviteFaction(fid,b){const f=G.factions[fid],B=nat(b);if(!f||!f.alive||B.faction>=0||B.overlord>=0||!B.alive||B.rebel)return;
  const ok=()=>facAddMember(f,b);
  if(isHuman(b)){pushP(b);try{if(!canAskPlayer(f.leader,'faction'))return;ask(`${flag(nat(f.leader),'sm')} You are invited to join the faction <b>${esc(f.name)}</b>.`,ok);return}finally{popP()}}
  if(op(b,f.leader)>38&&!f.members.some(m=>atWar(m,b)))ok();else if(isHuman(f.leader)){pushP(f.leader);try{feed(`${esc(B.name)} said no to joining.`,'warn')}finally{popP()}}}
function leaveFaction(i,quiet){const n=nat(i);if(n.faction<0)return;const f=G.factions[n.faction];n.faction=-1;if(!f)return;f.members=f.members.filter(m=>m!==i);
  if(!quiet&&f.alive&&n.alive)news(`${flag(n,'sm')} <b>${esc(n.name)}</b> left the faction <b>${esc(f.name)}</b>.`,[i,f.leader],'warn',5000);
  if(f.leader===i){if(f.members.length>=2)passLeadership(f,'leader left');else disbandFaction(f,'its leader left')}
  else if(f.members.length<2&&f.alive)disbandFaction(f,'too few members were left')}

/* ---- Faction life: join requests, kicks, leadership changes and disbanding ---- */
const facOf=i=>{const n=nat(i);return n.faction>=0?G.factions[n.faction]:null};
function facAddMember(f,b){const B=nat(b);if(B.faction>=0||!f.alive)return;B.faction=f.id;f.members.push(b);
  news(`${flag(B,'sm')} <b>${esc(B.name)}</b> joined the faction <b>${esc(f.name)}</b>.`,[b,f.leader],'good',5000);
  // the sound is for the nation that joined and for the faction's leader, not every member
  for(const h of humans())if(h===b||h===f.leader)inCtx(h,()=>sfx('faction'));
  for(const m of f.members)if(m!==b){addOp(m,b,10);addOp(b,m,10)}}
// Strongest remaining member takes over
function passLeadership(f,why){const m=f.members.filter(x=>nat(x).alive);if(!m.length)return disbandFaction(f,why);
  const nl=m.reduce((a,b)=>nat(b).str>nat(a).str?b:a);f.leader=nl;
  news(`${flag(nat(nl),'sm')} <b>${esc(nat(nl).name)}</b> now leads <b>${esc(f.name)}</b> (${why}).`,[nl,...f.members],'warn',5000)}
function disbandFaction(f,why){if(!f.alive)return;f.alive=false;f.endDay=G.day;
  for(const m of f.members){const n=nat(m);if(n.faction===f.id)n.faction=-1}
  news(`The faction <b>${esc(f.name)}</b> was broken up${why?' ('+esc(why)+')':''}.`,[...f.members],'warn',7000);f.members=[]}
function kickFromFaction(f,b,why){const B=nat(b);if(B.faction!==f.id||b===f.leader)return;B.faction=-1;f.members=f.members.filter(m=>m!==b);
  addOp(b,f.leader,-35);setCD(B,'fjoin:'+f.id);
  news(`${flag(B,'sm')} <b>${esc(B.name)}</b> was kicked out of <b>${esc(f.name)}</b>${why?' ('+esc(why)+')':''}.`,[b,f.leader],'warn',6000);
  if(f.members.length<2)disbandFaction(f,'too few members were left')}
// How keen is a faction's leader to let b in (score > 0 = yes)
function facAcceptScore(f,b){const L=nat(f.leader),B=nat(b);if(f.members.some(m=>atWar(m,b)))return -99;
  return op(f.leader,b)-25+(L.ideo===B.ideo?12:kin(L.ideo,B.ideo)?6:0)+Math.min(20,B.str/Math.max(1,L.str)*40)-(B.atWar?10:0)-f.members.length*3-(f.members.length>=20?40:0)}
const FJOIN_CD=90;
// Ask to join a faction. Player-led factions ask the player (unless join requests are switched off).
function requestJoinFaction(b,fid){const f=G.factions[fid],B=nat(b);
  if(!f||!f.alive||B.faction>=0||B.overlord>=0||B.rebel)return'Not possible right now';
  if(cdLeft(B,'fjoin:'+fid,FJOIN_CD))return`Asked recently. Wait ${cdLeft(B,'fjoin:'+fid,FJOIN_CD)} days`;
  if(f.closed)return`${f.name} is not taking new members`;
  setCD(B,'fjoin:'+fid);
  if(isHuman(f.leader)){pushP(f.leader);try{if(!canAskPlayer(b,'faction'))return'busy';
    ask(`${flag(B,'sm')} <b>${esc(B.name)}</b> asks to join your faction <b>${esc(f.name)}</b>.`,()=>facAddMember(f,b),()=>addOp(b,G.player,-8));return null}finally{popP()}}
  const s=facAcceptScore(f,b)+(b===G.player?0:rnd()*10-5);
  if(s>0){facAddMember(f,b);return null}
  if(isHuman(b)){pushP(b);try{feed(`${esc(nat(f.leader).name)} turned down your request to join <b>${esc(f.name)}</b>.`,'warn',null,4000);}finally{popP()}}
  addOp(b,f.leader,-5);return'declined'}
// Daily-ish housekeeping: dead members, wars between members, weak cohesion, solitary factions
function factionTick(){for(const f of G.factions){if(!f.alive)continue;
  for(const m of [...f.members])if(!nat(m).alive||nat(m).overlord>=0&&!f.members.includes(nat(m).overlord)){nat(m).faction=-1;f.members=f.members.filter(x=>x!==m)}
  if(!f.alive)continue;if(!f.members.includes(f.leader)||!nat(f.leader).alive){passLeadership(f,'its leader fell');if(!f.alive)continue}
  if(f.members.length<2){f.alone=(f.alone||0)+7;if(f.alone>180){disbandFaction(f,'no one joined');continue}}else f.alone=0;
  // members fighting each other: the leader expels whichever side is not theirs (or the faction collapses)
  for(const a of f.members)for(const b of f.members)if(a<b&&atWar(a,b)){
    if(a===f.leader||b===f.leader){const o=a===f.leader?b:a;if(!isHuman(f.leader))kickFromFaction(f,o,'at war with the leader')}
    else if(rnd()<.5)disbandFaction(f,'its members went to war with each other');break}
  if(!f.alive)continue;
  // friction (weekly): members of another ideology, crowded factions and a leader dragging everyone into wars wear down loyalty
  const L=nat(f.leader),crowd=Math.max(0,f.members.length-8)*.35;
  for(const m of f.members){if(m===f.leader)continue;const M=nat(m);let dlt=-crowd-(M.ideo===L.ideo?0:kin(M.ideo,L.ideo)?1:2.2)-(L.atWar&&!M.atWar?1.2:0)-(M.str>L.str*.6?1.5:0);addOp(m,f.leader,dlt-1)}
  // occasional disputes (border spats, trade rows, insults) between the leader and one member
  if(f.members.length>2&&rnd()<.06){const m=pick(f.members.filter(x=>x!==f.leader));addOp(m,f.leader,-45);addOp(f.leader,m,-30);
    news(`A dispute broke out inside <b>${esc(f.name)}</b> between ${esc(L.name)} and ${esc(nat(m).name)}.`,[m,f.leader],'warn',5000)}
  // cohesion: average opinion of the leader. Very low cohesion can break the faction apart
  const others=f.members.filter(m=>m!==f.leader);if(!others.length)continue;
  const coh=others.reduce((s,m)=>s+op(m,f.leader),0)/others.length;f.coh=coh;
  if(coh<-5&&rnd()<.12){disbandFaction(f,'members lost trust in its leader');continue}
  // a much stronger member may take over the leadership (AI leaders only)
  if(!isHuman(f.leader)&&rnd()<.03){const top=others.reduce((a,b)=>nat(b).str>nat(a).str?b:a);if(!isHuman(top)&&nat(top).str>nat(f.leader).str*2&&op(top,f.leader)<30){
    const old=f.leader;f.leader=top;addOp(old,top,-20);news(`${flag(nat(top),'sm')} <b>${esc(nat(top).name)}</b> took over as leader of <b>${esc(f.name)}</b> from ${esc(nat(old).name)}.`,[top,old,...f.members],'warn',6000)}}}}

/* ---- Puppets ---- */
function setOverlord(T,a){for(const x of T.allies)nat(x).allies.delete(T.id);T.allies.clear();leaveFaction(T.id);T.just={};T.overlord=a;T.puppetSince=G.day;T.integ=null;T.trib=T.trib||'norm';
  for(const n of G.nations)if(n.overlord===T.id){n.overlord=a;n.puppetSince=G.day}
  const txt=`${flag(T,'sm')} ${esc(T.name)} became a puppet of ${flag(nat(a),'sm')} ${esc(nat(a).name)}.`;news(txt,[T.id,a],'warn')}

// Would nation b give up its sovereignty to a without a war? Large or proud nations never do.
function subjugationWill(b,a){const B=nat(b);if(B.atWar||B.faction>=0||B.rebel||B.overlord>=0)return false;
  const size=B.cl.length;if(B.rank<25||size>=10||B.pop>2e7)return false;
  const ratio=coalitionStr(a,b)/Math.max(1,coalitionStr(b,a));
  let need=10+size*2;if(B.stability>60)need*=1.4;if(B.allies.size)need*=2;if(!kin(nat(a).ideo,B.ideo))need*=1.3;
  return ratio>need&&op(b,a)>40}
function requestSubjugation(a,b){const A=nat(a),B=nat(b);
  const left=cdLeft(A,'subj:'+b,SUBJ_COOLDOWN);if(left){if(isHuman(a)){pushP(a);try{feed(`${esc(B.name)} will not listen to another demand like this for ${left} days.`,'warn');}finally{popP()}}return}
  setCD(A,'subj:'+b);
  if(isHuman(b)){pushP(b);try{if(!canAskPlayer(a,'subj'))return;ask(`${flag(A,'sm')} <b>${esc(A.name)}</b> demands that we become their puppet.`,()=>setOverlord(B,a),()=>addOp(a,b,-15),'war');return}finally{popP()}}
  if(subjugationWill(b,a))setOverlord(B,a);
  else{addOp(b,a,-25,-8);if(isHuman(a)){pushP(a);try{feed(`${esc(B.name)} refused to give up its independence.`,'warn')}finally{popP()}}}}
const annexCost=t=>Math.round(nat(t).income*60+50);
/* ---- Puppet management ----
   Tribute: low 10% / normal 20% / heavy 35% of the puppet's income. Heavy tribute erodes loyalty, low tribute builds it.
   Annexation is a process: after a year as a puppet, with loyalty of at least 20, the overlord pays up front and the
   puppet is integrated over 3-24 months. Loyalty falling below −10 during it can make the puppet resist and break free.
   Release: grant independence (optionally as an ally), or hand a carved-out puppet state back to the nation it came from. */
const TRIB={low:[.1,'Low (10%)',1.2],norm:[.2,'Normal (20%)',0],heavy:[.35,'Heavy (35%)',-2.5]};
const loyalty=t=>op(t,nat(t).overlord);
const integDays=t=>clamp(60+G.cities.filter(c=>c.owner===t).length*4,90,720);
function canStartAnnex(a,t){const T=nat(t);if(T.overlord!==a)return'Not our puppet';if(T.integ)return'Already being annexed';const held=G.day-(T.puppetSince||0);
  if(held<ANNEX_DAYS)return`Must be our puppet for ${ANNEX_DAYS-held} more days`;if(loyalty(t)<20)return`Loyalty too low (${Math.round(loyalty(t))}, need 20)`;
  if(T.atWar)return'They are at war';if(nat(a).money<annexCost(t))return`Need $${fmt(annexCost(t))}`;return null}
function startAnnex(a,t){const e=canStartAnnex(a,t);if(e){if(isHuman(a)){pushP(a);try{feed(e,'warn',null,2500);}finally{popP()}}return}const T=nat(t);nat(a).money-=annexCost(t);
  T.integ={start:G.day,days:integDays(t)};addOp(t,a,-10);T.stability-=8;
  const txt=`${flag(nat(a),'sm')} <b>${esc(nat(a).name)}</b> began annexing its puppet ${flag(T,'sm')} <b>${esc(T.name)}</b> (${T.integ.days} days).`;if(isHuman(a)){pushP(a);try{feed(txt,'',null,5000);}finally{popP()}}else news(txt,[a,t],'warn',5000)}
function cancelAnnex(t){const T=nat(t);if(!T.integ)return;T.integ=null;addOp(t,T.overlord,8);if(isHuman(T.overlord)){pushP(T.overlord);try{feed(`Stopped annexing ${esc(T.name)}.`,'',null,3000)}finally{popP()}}}
function releaseToOwner(a,t){const T=nat(t),F=T.carvedFrom!=null?nat(T.carvedFrom):null;if(T.overlord!==a||!F||!F.alive||atWar(a,F.id))return;
  for(const c of G.cities)if(c.owner===t){c.owner=F.id;c.core=F.id;c.queue=[];c.occ=null}for(const p of G.provs)if(p.owner===t){p.owner=F.id;p.core=F.id;p.integ=0}
  for(const u of G.units)if(u.owner===t){u.owner=F.id;if(u.cargo)for(const c of u.cargo)c.owner=F.id}addOp(F.id,a,45,15);for(const m of G.nations)if(m.alive&&m.id!==a&&op(m.id,F.id)>20)addOp(m.id,a,5);
  const txt=`${flag(nat(a),'sm')} <b>${esc(nat(a).name)}</b> returned <b>${esc(T.name)}</b> to ${flag(F,'sm')} ${esc(F.name)}.`;if(isHuman(a)){pushP(a);try{feed(txt,'good',null,6000);}finally{popP()}}else news(txt,[a,F.id],'good',5000);
  T.overlord=-1;eliminate(t,F.id);G.mapDirty=G.bordersDirty=true}
function setTribute(t,k){if(TRIB[k])nat(t).trib=k}
// weekly: tribute shifts loyalty, annexations progress (or fail)
function puppetTick(){for(const T of G.nations){if(!T.alive||T.overlord<0)continue;const L=T.overlord;
  addOp(T.id,L,TRIB[T.trib||'norm'][2]);
  if(T.integ){if(loyalty(T.id)<-10&&rnd()<.2){T.integ=null;const txt=`${flag(T,'sm')} <b>${esc(T.name)}</b> fought back against being annexed and declared independence from ${esc(nat(L).name)}!`;
      if(isHuman(L)){pushP(L);try{feed(txt,'war',null,9000);}finally{popP()}}else news(txt,[T.id,L],'war',6000);declareIndependence(T.id);continue}
    if(G.day-T.integ.start>=T.integ.days){T.integ=null;const txt=`${flag(T,'sm')} <b>${esc(T.name)}</b> has been annexed by ${esc(nat(L).name)}.`;if(isHuman(L)){pushP(L);try{feed(txt,'good',null,6000);}finally{popP()}}else news(txt,[T.id,L],'warn',5000);doAnnex(L,T.id)}}}}
// AI overlords: annex loyal puppets eventually, ease up on restless ones, release hopeless ones
function aiPuppets(n){for(const T of G.nations){if(!T.alive||T.overlord!==n.id||T.integ)continue;const loy=loyalty(T.id);
  if(loy<-20&&(T.trib||'norm')!=='low')T.trib='low';else if(loy>40&&(T.trib||'norm')==='low')T.trib='norm';
  if(!canStartAnnex(n.id,T.id)&&rnd()<.04)startAnnex(n.id,T.id);
  else if(loy<-40&&T.str>n.str*.3&&rnd()<.1){if(T.carvedFrom!=null&&nat(T.carvedFrom).alive&&!atWar(n.id,T.carvedFrom)&&rnd()<.5)releaseToOwner(n.id,T.id);else releasePuppet(n.id,T.id,false)}}}
function annexPuppet(a,t){startAnnex(a,t)}
function doAnnex(a,t){const A=nat(a),T=nat(t);if(T.overlord!==a)return;
  // Cities keep their old core and must integrate over time (half income, unrest) like conquered land
  for(const p of G.provs)if(p.owner===t){p.owner=a;p.integ=0;p.occ=null}
  for(const c of G.cities)if(c.owner===t){c.owner=a;c.occ=null}
  for(const x of G.units)if(x.owner===t){x.owner=a;if(x.cargo)for(const c of x.cargo)c.owner=a}A.stability-=10;eliminate(t,a);G.bordersDirty=true}
function releasePuppet(a,t,asAlly){const T=nat(t);if(T.overlord!==a)return;T.overlord=-1;T.integ=null;addOp(t,a,30,10);
  if(asAlly){nat(a).allies.add(t);T.allies.add(a)}
  const txt=`${flag(T,'sm')} <b>${esc(T.name)}</b> was given independence by ${esc(nat(a).name)}${asAlly?' and became an ally':''}.`;if(isHuman(a)){pushP(a);try{feed(txt,'good',null,5000);}finally{popP()}}else news(txt,[a,t],'good',5000);G.mapDirty=true}
function declareIndependence(i){const n=nat(i),o=n.overlord;if(o<0)return;n.overlord=-1;n.integ=null;declareWar(i,o,'independence')}

/* ---- Pressure ---- */
function toggleSanction(a,b,follow){const A=nat(a);if(A.sanc.has(b)){A.sanc.delete(b);addOp(b,a,10);news(`${esc(A.name)} lifted sanctions on ${esc(nat(b).name)}.`,[a,b],'good',4000)}
  else{A.sanc.add(b);addOp(b,a,-30,-10);G.deals=G.deals.filter(d=>!((d.from===a&&d.to===b)||(d.from===b&&d.to===a)));news(`${flag(A,'sm')} ${esc(A.name)} put sanctions on ${flag(nat(b),'sm')} ${esc(nat(b).name)}.`,[a,b],'warn',5000);
    if(!follow)spreadSanction(a,b)}}
/* Sanctions spread: allies, faction members and puppets of the country imposing them are asked to join. Each decides
   on its own relations with both sides (and its trade with the target); the player is asked. Joiners do not pass it on. */
function sanctionJoinOdds(m,a,b){const M=nat(m),B=nat(b);if(M.allies.has(b)||(M.faction>=0&&M.faction===B.faction)||M.overlord===b||B.overlord===m)return 0;
  const trade=G.deals.filter(d=>(d.from===m&&d.to===b)||(d.from===b&&d.to===m)).length;
  return clamp(.35+(op(m,a)-op(m,b))/160+(M.faction>=0&&M.faction===nat(a).faction?.15:0)+(M.overlord===a?.5:0)-trade*.12-(kin(M.ideo,B.ideo)?.1:0),0,.95)}
function spreadSanction(a,b){const A=nat(a),B=nat(b),joined=[],refused=[];
  for(const M of G.nations){if(!M.alive||M.id===a||M.id===b||M.sanc.has(b))continue;
    if(!(A.allies.has(M.id)||(A.faction>=0&&M.faction===A.faction)||M.overlord===a))continue;
    if(isHuman(M.id)){pushP(M.id);try{if(canAskPlayer(a,'sanction'))ask(`${flag(A,'sm')} <b>${esc(A.name)}</b> asks us to join its sanctions on ${flag(B,'sm')} <b>${esc(B.name)}</b>. Joining ends our trade with them and angers ${esc(B.name)}. Saying no upsets ${esc(A.name)}.`,()=>{toggleSanction(G.player,b,true);addOp(a,G.player,6)},()=>addOp(a,G.player,-5),'warn');continue}finally{popP()}}
    if(rnd()<sanctionJoinOdds(M.id,a,b)){toggleSanction(M.id,b,true);addOp(a,M.id,4);joined.push(M)}else refused.push(M)}
  if(!joined.length&&!refused.length)return;
  const txt=`${ico('ban')} ${flag(A,'sm')} <b>${esc(A.name)}</b>’s sanctions on ${esc(B.name)}: ${joined.length?`joined by ${joined.slice(0,8).map(m=>flag(m,'sm')+' '+esc(m.name)).join(', ')}${joined.length>8?` +${joined.length-8} more`:''}`:'no partners joined'}${refused.length?` · ${refused.length} said no`:''}.`;
  if((isHuman(a)||isHuman(b)))forP([a,b],()=>{feed(txt,joined.length?'good':'warn',null,7000)});else if(joined.length)news(txt,[a,b],'warn',5000)}
function fundRebels(a,b,amt){const A=nat(a),B=nat(b);if(A.money<amt)return feed('Not enough money.','warn');A.money-=amt;B.rp+=amt/(B.income*3+5)*4;B.funder=a;
  if(rnd()<.3){addOp(b,a,-40,-10);if(isHuman(b)){pushP(b);try{feed(`Our spies report: ${esc(A.name)} is paying rebels in our country.`,'war');}finally{popP()}}if(isHuman(a)){pushP(a);try{feed(`${esc(B.name)} found out we are paying rebels there.`,'warn')}finally{popP()}}}
  else if(isHuman(a)){pushP(a);try{feed(`Money sent to rebels in ${esc(B.name)}. Rebel pressure: ${B.rp.toFixed(1)}/10`,'good')}finally{popP()}}}
function forcePeace(a,w){if(!w)return;const L=w.la,A=nat(a),Ln=nat(L),D=nat(w.ld);
  const refuse=()=>{addOp(a,L,-25);if(!A.just[L]&&!friendly(a,L)){A.just[L]={type:'conquest',p:0,need:15,ready:false,done:0};notifyJust(A,Ln,'conquest')}};
  if(isHuman(L)){pushP(L);try{if(!canAskPlayer(a,'forcepeace'))return;ask(`${flag(A,'sm')} <b>${esc(A.name)}</b> demands we end our war against ${esc(D.name)} (white peace).`,()=>endWar(w,'def','white'),refuse,'war');return}finally{popP()}}
  if(A.str>coalitionStr(L,a)*1.1||op(L,a)>40){endWar(w,'def','white');addOp(w.ld,a,20,5);news(`${esc(A.name)} forced ${esc(Ln.name)} to make peace.`,[a,L],'good')}
  else{if(isHuman(a)){pushP(a);try{feed(`${esc(Ln.name)} rejected our demand. We gained a reason for war.`,'warn');}finally{popP()}}refuse()}}

// Gifts have diminishing returns: repeated gifts within a year matter less and less
function gift(a,b){const A=nat(a),amt=Math.max(20,A.income*10);if(A.money<amt)return feed('Not enough money.','warn');A.money-=amt;nat(b).money+=amt;
  A.gifts=A.gifts||{};let g=A.gifts[b];if(!g||G.day-g.day>365)g={n:0,day:G.day};g.n++;g.day=G.day;A.gifts[b]=g;
  const v=12/(g.n*g.n);addOp(b,a,v,g.n===1?3:0);
  if(isHuman(a)){pushP(a);try{feed(`Sent $${fmt(amt)} to ${esc(nat(b).name)} (opinion +${v.toFixed(1)}).`,'good',null,3000)}finally{popP()}}}

function moveCapital(n,c){if(c.owner!==n.id||c.core!==n.id||n.capital===c.id)return;const cost=n.income*10;if(n.money<cost)return feed(`Need $${fmt(cost)}`,'warn');n.money-=cost;n.capital=n.origCap=c.id;n.stability-=15;feed(`Capital moved to ${esc(c.name)} (−15 stability).`,'warn');G.mapDirty=true}
function launchNuke(n,c){if(n.nukes<1||!atWar(n.id,c.owner))return;n.nukes--;c.pop*=.6;c.upop*=.6;c.econ*=.5;for(const k in c.b)c.b[k]=0;
  for(const u of G.units)if(!u.dead&&(u.x-c.x)**2+(u.y-c.y)**2<(1.2*S)**2){u.n*=.15;if(u.n<UNITS[u.t].B*.02)killUnit(u)}pruneUnits();const t=nat(c.owner);t.stability-=15;t.warEx+=15;n.stability-=8;
  for(const m of G.nations)if(m.alive&&m.id!==n.id)addOp(m.id,n.id,-40,-10);feed(`${flag(n,'sm')} <b>${esc(n.name)}</b> launched a nuclear strike on <b>${esc(c.name)}</b>.`,'war',null,15000);sfx('nuke');G.flash={x:c.x,y:c.y,t:performance.now()};G.mapDirty=true}
function changeIdeo(n,k){const old=n.ideo;if(old===k)return;n.ideo0??=old;n.ideo=k;restyleForIdeo(n,k);n.support[k]=Math.max(n.support[k]||0,55*SUPK);
  for(const m of G.nations){if(!m.alive||m===n)continue;if(kin(m.ideo,k)){addOp(m.id,n.id,10,10);addOp(n.id,m.id,10,10)}else if(kin(m.ideo,old)){addOp(m.id,n.id,-10,-10);addOp(n.id,m.id,-10,-10)}}
  if(n.faction>=0&&op(n.id,G.factions[n.faction].leader)<0)leaveFaction(n.id);
  news(`${flag(n,'sm')} <b>${esc(n.name)}</b> is now a <b>${IDEO[k].n}</b>.`,[n.id],'warn',6000);G.mapDirty=true}
function uprising(n){if(G.nations.length>=G.cap)return;const capP=(G.cities[n.capital]||{}).prov;
  const pool=G.provs.filter(p=>p.owner===n.id&&p.id!==capP&&p.cities.every(id=>G.cities[id].owner===n.id));if(!pool.length)return;
  pool.sort((a,b)=>((b.core!==n.id)-(a.core!==n.id))||(rnd()-.5));const P=pool[0],c=G.cities[P.main];const ide=IK.filter(k=>k!==n.ideo).sort((a,b)=>n.support[b]-n.support[a])[0];
  const r=makeNation({key:'R'+G.nextId++,name:`Free ${P.name.length<22?P.name:c.name}`,cont:n.cont,pop:c.pop,gdp:1,ideo:ide,rebel:true,host:n.id,hsl:[(n.hsl[0]+180)%360,30,28]});
  registerNation(r);G.op[r.id*G.cap+n.id]=G.op[n.id*G.cap+r.id]=-100;G.ob[r.id*G.cap+n.id]=G.ob[n.id*G.cap+r.id]=-60;
  r.money=n.income*10+(n.funder!=null?nat(n.funder).income*5:0);r.stability=60;r.ai.agg=.9;r.res.steel=10;
  const w={id:G.nextId++,att:[r.id],def:[n.id],la:r.id,ld:n.id,goal:'rebellion',start:G.day,lastPeace:G.day,name:`${r.name} Uprising`};G.wars.push(w);
  for(const id of P.cities){const x=G.cities[id];x.occ={w:w.id,from:n.id};x.owner=r.id;x.queue=[];x.cp=null}P.owner=r.id;P.occ={w:w.id,from:n.id};r.capital=r.origCap=c.id;
  rebuildWarSet();expelUnits();
  spawnUnit(r.id,'inf',Math.round(Math.max(1,n.divs*.1+1)*4)*2500,c.x,c.y);n.funder=null;G.bordersDirty=true;
  const txt=`Rebellion: <b>${esc(r.name)}</b> rose up against ${flag(n,'sm')} ${esc(n.name)} in ${esc(c.name)}.`;
  if(isHuman(n.id)){pushP(n.id);try{feed(txt,'war',null,12000);sfx('declared')}finally{popP()}}else news(txt,[n.id],'war',5000)}
