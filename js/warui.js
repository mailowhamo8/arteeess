'use strict';
/* ================= WAR TRAY & WAR PANEL =================
   Bottom-right: one flag per war we are in (the enemy's main nation). Hover for a summary, click for the war panel:
   both sides, casualties, cities occupied, calls to arms for our friends, and peace (demand or concede).
   Flag ring colour: green = we can force peace on them, red = they can force it on us, amber = neither yet. */
const enemyOf=(w,s)=>s==='att'?w.ld:w.la;
// cities whose rightful owner (core) is on side `of`, and how many of them are held by side `by`
function warCities(w,of,by){const A=w[of],B=w[by];let tot=0,held=0;for(const c of G.cities){if(!A.includes(c.core))continue;tot++;if(B.includes(c.owner))held++}return{tot,held}}
const sideCas=(w,s)=>w[s].reduce((a,i)=>a+((w.cas||{})[i]||0),0);
// Can either side dictate terms? (we use the same rules the AI uses to accept a deal)
function warForce(w){const s=sideOf(w,G.player);if(!s)return{we:false,they:false};const e=enemyOf(w,s),os=s==='att'?'def':'att';
  return{we:canForce(w,s),they:canForce(w,os)}}
function myWars(){return G.player<0?[]:G.wars.filter(w=>sideOf(w,G.player))}
let trayKey='';
function renderWarTray(){const el=$('#wartray');if(!el)return;const ws=myWars();
  const html=ws.map(w=>{const s=sideOf(w,G.player),e=nat(enemyOf(w,s)),f=warForce(w),cls=f.we?'win':f.they?'lose':'even';
    return`<div class="wt ${cls}" data-act="wardlg" data-id="${w.id}" data-tip="war:${w.id}">${flag(e)}${w.la===G.player||w.ld===G.player?'':'<i>ally</i>'}</div>`}).join('');
  if(html!==trayKey){trayKey=html;el.innerHTML=html?`<div class="wtl">AT WAR</div>${html}`:''}el.classList.toggle('hidden',!ws.length)}
function warTip(id){const w=G.wars.find(w=>w.id===id);if(!w)return'';const s=sideOf(w,G.player),os=s==='att'?'def':'att',e=nat(enemyOf(w,s)),sc=warScore(w,s),f=warForce(w);
  const attacker=s==='att'?(w.la===G.player?'You are attacking':`Your side (${esc(nat(w.la).name)}) is attacking`):(w.ld===G.player?'They are attacking you':`They are attacking your ally ${esc(nat(w.ld).name)}`);
  const ours=warCities(w,s,os),theirs=warCities(w,os,s);
  return`<div class="th">${flag(e,'sm')} <b>${esc(w.name)}</b></div><div>${attacker} · <span class="chip">${goalName(w.goal)}</span> · ${G.day-w.start} days</div>
  <table class="tt">${tr('War score',sgn(Math.round(sc*100),'',x=>x+'%'))}${tr('Their cities we hold',`<span class="g">${theirs.held}/${theirs.tot}</span>`)}${tr('Our cities they hold',`<span class="${ours.held?'r':''}">${ours.held}/${ours.tot}</span>`)}
  ${tr('Our casualties',`<span class="r">${fmt(sideCas(w,s))}</span>`)}${tr('Their casualties',`<span class="g">${fmt(sideCas(w,os))}</span>`)}</table>
  <div class="${f.we?'g':f.they?'r':'mut'}">${f.we?'We can force them to make peace.':f.they?'They can force peace on us.':'Neither side can dictate terms yet.'}</div><div class="mut">Click to open the war.</div>`}
// Friends who could be asked to join on our side
function joinCandidates(w,s){const me=nat(G.player),os=s==='att'?'def':'att';return G.nations.filter(n=>n.alive&&n.id!==G.player&&!sideOf(w,n.id)&&!n.rebel&&
  (me.allies.has(n.id)||n.overlord===G.player||(me.faction>=0&&n.faction===me.faction)||op(n.id,G.player)>40)&&!w[os].some(e=>friendly(n.id,e)&&nat(e).overlord!==n.id))}
function askJoinWar(i,w,s){const n=nat(i),me=nat(G.player),os=s==='att'?'def':'att',e=enemyOf(w,s);w.asked=w.asked||{};
  if(n.overlord!==G.player&&G.day-(w.asked[i]??-999)<30)return feed(`We asked ${esc(n.name)} recently — wait a month.`,'warn',null,2500);w.asked[i]=G.day;
  const enemyStr=w[os].reduce((a,x)=>a+nat(x).str,0),ourStr=w[s].reduce((a,x)=>a+nat(x).str,0);
  let p=n.overlord===G.player?1:(me.faction>=0&&n.faction===me.faction?.55:me.allies.has(i)?.45:.15)+op(i,G.player)/250-op(i,e)/200+(ourStr>enemyStr?.15:-.1)-(n.atWar?.25:0)-n.warEx/150;
  if(rnd()<p){w[s].push(i);rebuildWarSet();addOp(e,i,-30);feed(`${flag(n,'sm')} <b>${esc(n.name)}</b> joined the war on our side!`,'good',null,5000);sfx('war')}
  else{addOp(i,G.player,-4);feed(`${flag(n,'sm')} <b>${esc(n.name)}</b> declined to join the war.`,'warn',null,3500)}}
/* Separate peace: one nation that is NOT a war leader leaves the war (white peace for it: land occupied from or by it goes back).
   i is the nation leaving. If it is us, the enemy leader must agree; if it is an enemy member, that member decides. */
function separatePeace(w,i){if(!w||!G.wars.includes(w))return;const s=sideOf(w,i);if(!s)return;const me=G.player;
  if(w.la===i||w.ld===i){feed('A war leader cannot sign a separate peace. Negotiate the full peace instead.','warn',null,3500);return}
  if(w[s].length<2)return;w.sp=w.sp||{};if(G.day-(w.sp[i]??-999)<30){feed('We asked recently. Wait a month before asking again.','warn',null,2500);return}w.sp[i]=G.day;
  const os=OS(s),n=nat(i);let ok,who;
  if(i===me){const L=leaderOf(w,os);who=nat(L);ok=warScore(w,os)<.3}
  else{who=n;const sc=warScore(w,s),lost=G.cities.filter(c=>c.core===i&&c.owner!==i).length/Math.max(1,G.cities.filter(c=>c.core===i).length);
    ok=sc<.05||n.warEx>25||lost>.2||op(i,me)>-15||(sc<.2&&rnd()<.35)}
  if(!ok){feed(`${flag(who,'sm')} <b>${esc(who.name)}</b> refused a separate peace.`,'warn',null,3500);return}
  leaveWar(w,i,false);n.lastWarEnd=G.day;   // no peace sound: that is for the end of the whole war
  feed(i===me?`We signed a separate peace and left the ${esc(w.name)}.`:`${flag(n,'sm')} <b>${esc(n.name)}</b> signed a separate peace and left the war. The rest of the war goes on.`,'good',null,5000)}
// Conceding: the enemy always takes a deal that gives them what they want
function concede(w,type){const s=sideOf(w,G.player),os=s==='att'?'def':'att';closeModal();if(type==='white')nat(G.player).stability-=5;endWar(w,os,type,false,true)}   // endWar plays the peace sound
function warDialog(id){const w=G.wars.find(w=>w.id===id);if(!w)return;const s=sideOf(w,G.player);if(!s)return;const os=s==='att'?'def':'att',e=nat(enemyOf(w,s)),sc=warScore(w,s),f=warForce(w),lead=w.la===G.player||w.ld===G.player;
  const ours=warCities(w,s,os),theirs=warCities(w,os,s);
  const col=(side,title)=>`<div class="wcol"><div class="sec">${title}</div>${w[side].map(i=>{const n=nat(i);return`<div class="crow">${fb(n,true)}<small class="r" title="Casualties">${fmt((w.cas||{})[i]||0)} lost</small>${lead&&side===os&&i!==w.la&&i!==w.ld?btn('Separate peace','','sepeace',w.id,`data-v="${i}" data-tip="Offer ${esc(n.name)} a white peace so it leaves the war"`):''}</div>`}).join('')}<div class="mut" style="margin-top:4px">Total losses: <b>${fmt(sideCas(w,side))}</b></div></div>`;
  const cand=joinCandidates(w,s);
  modal(`<div class="ph">${flag(e,'big')}<div><h2>${esc(w.name)}</h2><div class="sub">${s==='att'?'Attacking':'Defending'} · goal: ${goalName(w.goal)} · ${G.day-w.start} days</div></div></div><div class="pb">
  <div style="font-size:12px">Our war score: <b class="${sc>=0?'g':'r'}">${Math.round(sc*100)}%</b></div>${bar((sc+1)*50,sc>=0?'#5fdc7a':'#ff6b6b')}
  <div class="wstat"><div><b class="g">${theirs.held}</b>/${theirs.tot}<small>of their cities occupied by us</small></div><div><b class="${ours.held?'r':''}">${ours.held}</b>/${ours.tot}<small>of our cities occupied by them</small></div>
   <div><b class="r">${fmt(sideCas(w,s))}</b><small>our casualties</small></div><div><b class="g">${fmt(sideCas(w,os))}</b><small>their casualties</small></div></div>
  <div class="mut" style="font-size:11px;margin-top:4px">Force peace needs the enemy leader to hold under 10% of its cities: ${esc(nat(w[os].includes(w.la)?w.la:w.ld).name)} holds <b>${Math.round(cityLeft(w[os].includes(w.la)?w.la:w.ld)*100)}%</b>, we hold <b>${Math.round(cityLeft(G.player)*100)}%</b>.</div><div class="wforce ${f.we?'win':f.they?'lose':'even'}">${f.we?ico('check')+' We can force them to make peace — demand terms now.':f.they?ico('warn')+' They can force peace on us — consider conceding before it gets worse.':'Neither side can force peace yet.'}</div>
  <div class="wsides">${col(s,'Our side')}<b class="wvs">VS</b>${col(os,'Enemy side')}</div>
  <div class="sec">Call to arms</div>${cand.filter(n=>n.overlord===G.player).length>1?`<div class="btns">${btn(`Call all ${cand.filter(n=>n.overlord===G.player).length} puppets`,'','callpup',w.id)}</div>`:''}${cand.length?`<div class="flags">${cand.map(n=>`<div class="crow">${fb(n,true)}<small class="mut">${nat(G.player).allies.has(n.id)?'ally':n.overlord===G.player?'puppet':nat(G.player).faction>=0&&n.faction===nat(G.player).faction?'faction':'friendly'}</small>${btn('Ask to join','','calljoin',w.id,`data-v="${n.id}"`)}</div>`).join('')}</div>`:'<div class="mut">No allies, puppets, faction members or friends available to ask.</div>'}
  <div class="sec">Peace</div>${lead?`<div class="btns">${btn(ico('dove')+' Negotiate peace on the map','primary big','peacedlg',w.id)}</div>
  <div class="mut" style="font-size:11px">Opens a map mode: enemy land is red, land we occupy is yellow, and what we ask for turns green. Sliders add treasury, resources, reparations and disarmament. Switch to Concede to offer our own land instead.</div>`
  :`<div class="btns">${btn('Request separate peace','','sepeace',w.id,`data-v="${G.player}"`)}</div><div class="mut" style="font-size:11px">Only the war leaders (${esc(nat(w.la).name)} and ${esc(nat(w.ld).name)}) can sign the full peace.</div>`}
  <div class="btns" style="margin-top:10px"><button data-act="closemodal">Close</button></div></div>`)}
