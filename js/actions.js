'use strict';
/* ================= ACTIONS =================
   Every clickable element has data-act="name"; this routes it. */
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;audioInit();act(el.dataset.act,el.dataset)});
function act(a,d){const id=d.id!=null?+d.id:null,Pn=nat(G.player);sfx('click');
  switch(a){
  case'speed':G.speed=+d.v;G.paused=G.speed===0;if(!G.speed)G.speed=2;renderSpeed();break;
  case'tab':toggleBig(d.t);break;case'closebig':closeBig();break;case'closeleft':closeLeft();break;case'closemodal':closeModal();break;
  case'nation':openNation(nat(id));break;case'me':if(Pn)openNation(Pn);break;
  case'build':{const c=G.cities[id],e=canBuild(Pn,c,d.t);if(e)feed(e,'warn',null,2500);else{startBuild(Pn,c,d.t);sfx('build')}renderLeft();break}
  case'recruit':{const e=recruit(Pn,G.cities[id],d.t);if(e)feed(e,'warn',null,2500);else sfx('recruit');renderLeft();break}
  case'alert':alertClick(d.t);break;
  case'ptab':G.prodTab=G.prodTab===d.t?null:d.t;renderLeft();break;
  case'cancelq':{const c=G.cities[id];if(!c||c.owner!==G.player)break;const q=c.queue.splice(+d.v,1)[0];if(q){const cost=q.k==='b'?BLD[q.t].cost:q.k==='nuke'?400:UNITS[q.t].cost;Pn.money+=cost*.5;if(q.k==='u')Pn.manpower+=UNITS[q.t].mp}renderLeft();break}
  case'movecap':moveCapital(Pn,G.cities[id]);renderLeft();break;
  case'nuke':launchNuke(Pn,G.cities[id]);renderLeft();break;
  case'selunit':{G.sel.units.clear();G.sel.units.add(id);renderUnitBar();const u=unitById(id);if(u)centerOn(u.x,u.y);break}
  case'selcity':{const c=G.cities[id];G.sel.units.clear();for(const u of unitsNear(c.x,c.y,.7*S))if(u.owner===G.player)G.sel.units.add(u.id);renderUnitBar();break}
  case'selcities':{G.sel.units.clear();for(const cid of G.sel.cities){const c=G.cities[cid];for(const u of unitsNear(c.x,c.y,.7*S))if(u.owner===G.player)G.sel.units.add(u.id)}renderUnitBar();break}
  case'selall':G.sel.units.clear();for(const u of G.units)if(u.owner===G.player&&!u.dead)G.sel.units.add(u.id);renderUnitBar();break;
  case'selidle':G.sel.units.clear();for(const u of G.units)if(u.owner===G.player&&!u.dead&&!u.path.length&&u.eng==null)G.sel.units.add(u.id);renderUnitBar();break;
  case'autoall':for(const u of G.units)if(u.owner===G.player&&!u.dead&&UNITS[u.t].cap){u.auto=true;u.autoT=null;u.tc=-1}feed(Pn.atWar?'All infantry and tanks are now auto-capturing enemy cities.':'Auto-capture is set. It starts once we are at war.','good',null,3000);break;
  case'unselcity':toggleCitySel(G.cities[id]);break;
  case'city':openCity(G.cities[id]);centerOn(G.cities[id].x,G.cities[id].y);break;
  case'mbuild':{let k=0;for(const cid of G.sel.cities){const c=G.cities[cid];if(c.owner===G.player&&!canBuild(Pn,c,d.t)){startBuild(Pn,c,d.t);k++}}if(k){sfx('build');feed(`${BLD[d.t].n} ordered in ${k} territories.`,'good',null,2500)}else feed('Nothing could be built. Check money, resources and limits.','warn',null,2500);renderLeft();break}
  case'mrecruit':{let k=0,err=null;for(const cid of G.sel.cities){const c=G.cities[cid];if(c.owner!==G.player)continue;const e=recruit(Pn,c,d.t);if(e)err=e;else k++}if(k){sfx('recruit');feed(`Training ${k} × ${UNITS[d.t].n}.`,'good',null,2500)}if(err)feed(`Some could not train: ${esc(err)}`,'warn',null,3000);renderLeft();break}
  case'amove':G.targetMode='move';feed('Click a destination.','',null,2500);break;
  case'ahalt':selUnits().forEach(haltUnit);renderUnitBar();break;
  case'aboard':{const us=selUnits(),land=us.filter(u=>!UNITS[u.t].naval&&!UNITS[u.t].air);if(!land.length)break;
    let ships=us.filter(canCarry);if(!ships.length){const cx=land.reduce((s,u)=>s+u.x,0)/land.length,cy=land.reduce((s,u)=>s+u.y,0)/land.length;let b=null,bd=(4*S)**2;
      for(const s of G.units)if(s.owner===G.player&&canCarry(s)&&shipCap(s)-cargoSlots(s)>.05){const d=(s.x-cx)**2+(s.y-cy)**2;if(d<bd){bd=d;b=s}}if(b)ships=[b]}
    if(!ships.length){feed('No friendly transport ship within 4°. Move a destroyer, cruiser, battleship or carrier close to the coast first.','warn',null,3500);break}
    ships.sort((a,b)=>(shipCap(b)-cargoSlots(b))-(shipCap(a)-cargoSlots(a)));const k=orderBoard(land,ships[0]);feed(`${k} unit(s) boarding the ${UNITS[ships[0].t].n}.`,'good',null,2500);renderUnitBar();break}
  case'aunload':{let k=0;for(const s of selUnits())if(s.cargo&&s.cargo.length){s.path=[];k+=unloadShip(s)}if(!k)feed('No troops aboard, or no beach in reach.','warn',null,2500);renderUnitBar();break}
  case'nkall':for(const m of G.msl)if(m.st===0&&m.o===G.player)G.msel.add(m.id);renderUnitBar();break;
  case'nkauto':{const ms=G.msl.filter(m=>G.msel.has(m.id)&&m.st===0),on=!ms.every(m=>m.auto);ms.forEach(m=>m.auto=on);if(on)feed(Pn.atWar?'Auto-target on: these missiles will hit the biggest enemy cities.':'Auto-target on: they will fire once we are at war.','war',null,4000);renderUnitBar();break}
  case'nkclear':G.msel.clear();renderUnitBar();break;
  case'aauto':G.autoMenu=!G.autoMenu;G.strikeMenu=false;renderUnitBar();break;
  // pick what the selected infantry & tanks auto-capture: 'all' enemies, one country's id, or 'off'
  case'aautoset':{const us=selUnits(),v=d.v,on=v!=='off';let k=0;for(const u of us){if(!UNITS[u.t].cap)continue;u.auto=on;u.autoT=on&&v!=='all'?+v:null;u.tc=-1;u.autoFail=0;if(!on)u.path=[];k++}
    G.autoMenu=false;if(!k)feed('Only infantry and tanks can occupy cities.','warn',null,3000);else if(on)feed(`${k} stack(s) auto-capturing ${v==='all'?'every enemy':esc(nat(+v).name)}.`,'good',null,2500);if(on&&!Pn.atWar)feed('Auto-capture will start once we are at war.','warn',null,3000);renderUnitBar();break}
  case'aautoC':{const us=selUnits(),on=!us.every(u=>u.auto);us.forEach(u=>u.autoT=null);let skip=0;for(const u of us){if(!UNITS[u.t].cap){if(on)skip++;continue}u.auto=on;u.tc=-1;if(!on)u.path=[]}
    if(on&&skip)feed(`${skip} stack(s) can't occupy cities (only infantry and tanks can).`,'warn',null,3000);if(on&&!Pn.atWar)feed('Auto-capture will start once we are at war.','warn',null,3000);renderUnitBar();break}
  case'aam':{const us=selUnits(),on=!us.every(u=>u.am);us.forEach(u=>u.am=on);renderUnitBar();break}
  case'amerge':{const r=mergeUnits(selUnits());if(r.far)feed(`${r.far} stack(s) were too far away to merge. Move them together first.`,'warn',null,3000);renderUnitBar();break}
  case'asplit':{let k=0;for(const u of selUnits()){const v=splitUnit(u);if(v){G.sel.units.add(v.id);k++}}if(!k)feed('These stacks are already as small as they can be.','warn',null,2500);renderUnitBar();break}
  case'adisband':{for(const u of selUnits()){Pn.manpower+=unitMen(u)*.8;killUnit(u)}pruneUnits();renderUnitBar();break}
  case'aclear':G.sel.units.clear();renderUnitBar();break;
  case'justdlg':justDialog(id);break;case'just':if(startJustify(G.player,id,d.t))feed(`Justification started (${Pn.just[id].need} days).`,'good');closeModal();renderLeft();break;
  case'canceljust':delete Pn.just[id];renderLeft();break;
  case'declare':{const j=Pn.just[id];if(j&&j.ready)declareWar(G.player,id,j.type);renderLeft();break}
  case'ally':proposeAlliance(G.player,id);renderLeft();break;case'unally':breakAlliance(G.player,id);renderLeft();break;
  case'finvite':inviteFaction(Pn.faction,id);break;case'fcreate':createFaction(G.player,$('#fname').value);renderBig();break;case'fleave':leaveFaction(G.player);renderBig();break;
  case'fjoin':{const e=requestJoinFaction(G.player,id);if(e==='declined'||e==='busy'){}else if(e)feed(esc(e),'warn',null,2500);renderBig();break}
  case'fkick':{const f=G.factions[Pn.faction];if(f&&f.leader===G.player)kickFromFaction(f,id,'kicked out by the leader');renderBig();break}
  case'fpromote':{const f=G.factions[Pn.faction];if(f&&f.leader===G.player){f.leader=id;news(`${esc(nat(id).name)} now leads <b>${esc(f.name)}</b>.`,[id],'good')}renderBig();break}
  case'ftoggle':{const f=G.factions[Pn.faction];if(f&&f.leader===G.player)f.closed=!f.closed;renderBig();break}
  case'fdisband':{const f=G.factions[Pn.faction];if(f&&f.leader===G.player)disbandFaction(f,'broken up by its leader');renderBig();break}
  case'tradedlg':tradeDialog(id);break;case'bfix':borderFixDialog(id);break;case'reldlg':releaseDialog(id,releasables(G.player).get(id)||[]);break;case'relgrp':{const g=G.relG&&G.relG[id];if(g)releaseDialog(g[0]===G.player?-1:g[0],g[1]);break}case'relpup':case'relideo':case'relgo':relAct(a,d);break;case'formdlg':case'formgo':formAct(a,d);break;case'techgo':case'techcancel':techAct(a,d);break;case'flagdlg':case'namedlg':case'flagset':case'flaghset':case'nameset':identityAct(a,d);break;case'bft':case'bfpay':case'bfgo':bfAct(a,d);break;
  case'lsdlg':saleDialog(G.saleSel||[]);break;case'lspick':case'lsprice':case'lsgo':lsAct(a,d);break;
  case'selcore':{const c=G.cities[id];if(!c)break;const s=new Set(G.cities.filter(x=>x.core===c.core&&x.owner===c.owner).map(x=>x.id));
    G.sel.cities=s;G.sel.nation=null;if(s.size>1){G.leftMode='multi';G.sel.city=null}else{G.leftMode='city';G.sel.city=c.id}renderLeft();G.mapDirty=true;sfx('click');
    if(s.size>1)feed(`Selected ${s.size} cities of ${esc(nat(c.owner).name)} that are cores of ${esc(nat(c.core).name)}.`,'good',null,2500);break}
  case'censor':setCensor(!CENSOR);renderBig();updateTop();if(G.leftMode)renderLeft();break;
  case'astrike':case'astrikeset':strikeAct(a,d);break;
  case'tdset':tdSet(d.t,d.v);break;case'tdsend':tdSend();break;
  case'canceldeal':cancelDeal(id);renderBig();break;
  case'sanction':toggleSanction(G.player,id);renderLeft();break;
  case'rebeldlg':rebelDialog(id);break;case'fund':fundRebels(G.player,id,+d.v);closeModal();break;
  case'subj':requestSubjugation(G.player,id);renderLeft();break;case'gift':gift(G.player,id);renderLeft();break;
  case'joinwar':askToJoin(G.wars.find(w=>w.id===id),d.v);break;
  case'forcepeace':forcePeace(G.player,G.wars.find(w=>w.id===id));break;
  case'peacedlg':startPeaceSel(G.wars.find(w=>w.id===id),'demand');break;
  case'peacecon':startPeaceSel(G.wars.find(w=>w.id===id),'concede');break;
  case'psall':peaceSelAll(d.v);break;
  case'pssend':peaceSend(false);break;
  case'psforce':peaceSend(true);break;
  case'pscancel':endPeaceSel();break;
  case'wardlg':warDialog(id);break;
  case'callpup':{const w=G.wars.find(w=>w.id===id);if(w){const s=sideOf(w,G.player);for(const n of joinCandidates(w,s))if(n.overlord===G.player)askJoinWar(n.id,w,s);warDialog(id)}break}
  case'calljoin':{const w=G.wars.find(w=>w.id===id);if(w){askJoinWar(+d.v,w,sideOf(w,G.player));warDialog(id)}break}
  case'concede':{const w=G.wars.find(w=>w.id===id);if(w)concede(w,d.v);break}
  case'peacesend':{const w=G.peaceW,s=sideOf(w,G.player),other=s==='att'?w.ld:w.la,t=peaceTerms();closeModal();if(aiAcceptPeace(other,w,t))endWar(w,s,t.type,t.treasury,t.tidy);else{feed(`${esc(nat(other).name)} rejected our peace terms.`,'warn');w.lastPeace=G.day}break}
  case'sepeace':{const w=G.wars.find(w=>w.id===id);separatePeace(w,d.v!=null?+d.v:G.player);if($('#modal')&&!$('#modal').classList.contains('hidden')&&G.wars.includes(w))warDialog(w.id);renderLeft();break}
  case'indep':declareIndependence(G.player);renderLeft();break;case'annexpup':annexPuppet(G.player,id);renderLeft();break;case'release':releasePuppet(G.player,id,false);renderLeft();break;case'releaseally':releasePuppet(G.player,id,true);renderLeft();break;
  case'preturn':releaseToOwner(G.player,id);renderLeft();break;case'ptrib':setTribute(id,d.t);renderLeft();break;case'pannexoff':cancelAnnex(id);renderLeft();break;
  case'law':Pn.laws[d.t]=+d.v;Pn.stability-=2;renderBig();break;case'bonds':Pn.laws.bonds=!Pn.laws.bonds;renderBig();break;
  case'gov':{const cost=Pn.income*15;if(Pn.money<cost){feed(`Need $${fmt(cost)}`,'warn');break}Pn.money-=cost;Pn.stability-=Pn.support[d.t]>=25?20:35;changeIdeo(Pn,d.t);renderBig();break}
  case'mbuy':if(!buy(Pn,d.t,+d.v))feed('Not enough money.','warn',null,2000);renderBig();break;case'msell':sell(Pn,d.t,+d.v);renderBig();break;
  case'mode':G.mapMode=d.t;G.mapDirty=true;renderModes();break;
  case'evopt':{const ev=G.curEvent;closeModal();if(ev){ev.e.o[+d.v].f(ev.n,ev.c);G.curEvent=null}break}
  case'save':case'load':savesDialog();break;case'svsave':case'svauto':case'svload':case'svexport':case'svimport':case'svdel':saveAct(a,d);break;case'music':$('#musicIn').click();break;
  case'proc':AU.proc=!AU.proc;renderBig();break;case'aggm':G.aggMul=+d.v;renderBig();break;
  case'startpick':startSelect(id);break;case'play':if(G.switching)switchNation(G.startSel);else startGame(G.startSel);break;
  default:if(a.startsWith('mp'))lobbyAct(a,d)}}
document.addEventListener('input',e=>{if(e.target.id==='mvol'){AU.mv=+e.target.value;if(AU.m)AU.m.gain.value=AU.mv;if(AU.el)AU.el.volume=AU.mv}if(e.target.id==='svol'){AU.sv=+e.target.value;if(AU.s)AU.s.gain.value=AU.sv}});
$('#musicIn').onchange=e=>{const fs=[...e.target.files];if(!fs.length)return;AU.custom=fs.map(f=>URL.createObjectURL(f)).sort(()=>Math.random()-.5);AU.ci=0;playCustom();feed(`Playing ${fs.length} track(s).`,'good',null,3000)};
