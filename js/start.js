'use strict';
/* ================= START SCREEN ================= */
function showStart(){$('#loading').classList.add('hidden');const s=$('#start');s.classList.remove('hidden');
  s.innerHTML=`<div class="ph"><div><h2>WORLD ORDER</h2><div class="sub">Choose a nation — click the map or pick from the list</div></div></div>
  <div style="padding:0 10px 8px;display:flex;gap:4px"><input id="sq" placeholder="Search ${G.nations.length} nations…" style="flex:1"><button data-act="load">Load save</button></div><div class="list" id="slist"></div><div id="sinfo" style="padding:10px" class="mut">No nation selected.</div>`;
  $('#sq').oninput=renderStartList;renderStartList();$('#modes').classList.remove('hidden');renderModes()}
function renderStartList(){const q=($('#sq').value||'').toLowerCase();$('#slist').innerHTML=G.nations.filter(n=>n.alive&&n.name.toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name)).map(n=>`<div class="nrow ${G.startSel===n.id?'on':''}" data-act="startpick" data-id="${n.id}">${flag(n,'sm')}<span>${esc(n.name)}</span><small>${IDEO[n.ideo].n}</small></div>`).join('')}
function startSelect(id){const n=nat(id);G.startSel=id;G.sel.nation=id;G.mapDirty=true;const c=G.cities[n.capital];if(c)centerOn(c.x,c.y,Math.max(cam.z,1.5));
  const res=[...new Set(n.cl.filter(c=>c.res).map(c=>RINFO[c.res.t].n))];const si=$('#sinfo');si.classList.remove('mut');
  si.innerHTML=`<div style="display:flex;gap:10px;align-items:center">${flag(n,'big')}<div><b style="font-size:16px">${esc(n.name)}</b><div class="mut">${IDEO[n.ideo].n} · Pop ${fmt(n.pop)} · Income $${fmt(n.income)}/d</div><div class="mut">${n.provN} provinces · ${n.cl.length} cities · army ${fmt(n.deployed)} · strength #${n.rank+1}</div><div class="mut">${res.join(', ')||'No mines'}</div></div></div><button style="width:100%;margin-top:8px;padding:11px" data-act="play">LEAD ${esc(n.name.toUpperCase())}</button>`;renderStartList()}
function startGame(id){if(id<0)return;G.player=id;G.started=true;G.sel.nation=null;$('#start').classList.add('hidden');['#top','#resbar','#right','#modes'].forEach(s=>$(s).classList.remove('hidden'));
  const n=nat(id),c=G.cities[n.capital];centerOn(c.x,c.y,3);G.paused=true;renderSpeed();updateTop();renderModes();audioInit();
  feed(`Welcome, leader of ${flag(n,'sm')} <b>${esc(n.name)}</b>. Press <b>Space</b> or 1–5 to begin. Click cities to build and train (Shift+click several). Click or Shift+drag your units, then right-click to move. Hover the top bar for details.`,'good',null,15000)}
