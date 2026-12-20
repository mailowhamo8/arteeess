'use strict';
/* ================= START SCREEN ================= */
function showStart(){$('#loading').classList.add('hidden');const s=$('#start');s.classList.remove('hidden');
  const sw=!!G.switching;
  s.innerHTML=`<div class="ph"><div><h2>${sw?'SWITCH NATION':'WORLD ORDER'}</h2><div class="sub">Choose a nation: click the map or pick from the list${sw&&G.player>=0&&nat(G.player).alive?'. The AI takes over the nation you leave.':''}</div></div>${sw?'<button class="x" data-act="mpswcancel">X</button>':''}</div>
  <div style="padding:0 10px 8px;display:flex;gap:4px"><input id="sq" placeholder="Search ${G.nations.filter(n=>n.alive).length} nations…" style="flex:1">${MP.role||sw?'':'<button data-act="load">Load save</button>'}</div>
  ${sw?'':MP.role?`<div class="mut" style="padding:0 10px 8px;font-size:12px">Multiplayer: pick your nation. ${MP.role==='host'?'The game begins when you pick yours; friends pick theirs before or after.':'You join the game as soon as the host has started and you pick.'} Greyed nations are taken.</div>`
  :`<div style="padding:0 10px 8px;display:flex;gap:4px"><button style="flex:1" data-act="mphost" data-tip="Play with friends: you host, they join with a room code you send them (e.g. on Discord)">Host multiplayer</button><button style="flex:1" data-act="mpjoin" data-tip="Join a friend's game with the room code they sent you">Join multiplayer</button></div>`}<div class="list" id="slist"></div><div id="sinfo" style="padding:10px" class="mut">No nation selected.</div>`;
  $('#sq').oninput=renderStartList;renderStartList();$('#modes').classList.remove('hidden');renderModes()}
function renderStartList(){const q=($('#sq').value||'').toLowerCase(),tk=MP.role?mpTaken():new Map(),mine=MP.role==='guest'&&!G.switching?MP.res:-1;
  $('#slist').innerHTML=G.nations.filter(n=>n.alive&&n.name.toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name)).map(n=>{const by=n.id!==mine&&tk.get(n.id);
    return`<div class="nrow ${G.startSel===n.id?'on':''}" ${by?'style="opacity:.45"':''} data-act="startpick" data-id="${n.id}">${flag(n,'sm')}<span>${esc(n.name)}</span><small>${G.switching&&n.id===G.player?'you':by?esc(by):n.id===mine?'your pick':IDEO[n.ideo].n}</small></div>`}).join('')}
function startSelect(id){const n=nat(id);G.startSel=id;G.sel.nation=id;G.mapDirty=true;const c=G.cities[n.capital];if(c)centerOn(c.x,c.y,Math.max(cam.z,1.5));
  const res=[...new Set(n.cl.filter(c=>c.res).map(c=>RINFO[c.res.t].n))];const si=$('#sinfo');si.classList.remove('mut');
  si.innerHTML=`<div style="display:flex;gap:10px;align-items:center">${flag(n,'big')}<div><b style="font-size:16px">${esc(n.name)}</b><div class="mut">${IDEO[n.ideo].n} · Pop ${fmt(n.pop)} · Income $${fmt(n.income)}/d</div><div class="mut">${n.provN} provinces · ${n.cl.length} cities · army ${fmt(n.deployed)} · strength #${n.rank+1}</div><div class="mut">${res.join(', ')||'No mines'}</div></div></div>${startBtn(n)}`;renderStartList()}
function startBtn(n){const by=MP.role&&mpTaken().get(n.id),mine=MP.role==='guest'&&MP.res===n.id;
  if(G.switching&&n.id===G.player)return`<div class="mut" style="margin-top:8px">You lead this nation.</div>`;
  if(mine)return`<div class="g" style="margin-top:8px">You picked ${esc(n.name)}. ${G.started?'Joining…':'Waiting for the host to pick their nation and begin…'}</div>`;
  if(by)return`<div class="mut" style="margin-top:8px">Taken by ${esc(by)}.</div>`;
  return`<button style="width:100%;margin-top:8px;padding:11px" data-act="play">LEAD ${esc(n.name.toUpperCase())}</button>`}
function startGame(id){if(id<0)return;if(MP.role==='host'&&!G.started&&!nationFree(id,-1))return;G.player=id;if(!MP.role)G.hum=new Set([id]);G.started=true;G.sel.nation=null;$('#start').classList.add('hidden');['#top','#resbar','#right','#modes'].forEach(s=>$(s).classList.remove('hidden'));
  const n=nat(id),c=G.cities[n.capital];centerOn(c.x,c.y,3);G.paused=true;renderSpeed();updateTop();renderModes();audioInit();
  feed(`Welcome, leader of ${flag(n,'sm')} <b>${esc(n.name)}</b>. Press <b>Space</b> or 1–5 to begin. Click cities to build and train (Shift+click several). Click or Shift+drag your units, then right-click to move. Hover the top bar for details.`,'good',null,15000);
  if(MP.role==='host')mpHostBegin(id)}
