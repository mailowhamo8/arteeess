'use strict';
/* ================= SAVE / LOAD =================
   Saves are kept in the browser's IndexedDB (gzip-compressed, a few hundred KB each), in named slots:
   - manual saves with any name (Ctrl+S = quick save to "Quicksave"),
   - autosaves every month / 3 months / year, rotating through three "Autosave" slots,
   - export to a .wosave file on disk and import from one (plain .json saves are accepted too).
   An old single save left in localStorage by earlier versions is moved into a slot named "Old save". */
const SKEY='world_order_save_v3';

/* ---- the save itself ---- */
function buildSave(){return{v:3,hum:[...G.hum],nc:G.cities.length,np:G.provs.length,day:G.day,t:G.t,player:G.player,mkt:G.mkt,nextId:G.nextId,aggMul:G.aggMul,cap:G.cap,recol:!!G.recol,formed:G.formed||{},
  nations:G.nations.map(n=>Object.assign({},n,{allies:[...n.allies],sanc:[...n.sanc],nbrs:[],border:null,cl:[],lab:null})),
  provs:G.provs.map(p=>[p.owner,p.core,p.occ,p.integ]),
  cities:G.cities.map(c=>[c.owner,c.core,c.b,c.queue,c.res,Math.round(c.pop),c.econ,c.occ,c.cp,Math.round(c.upop),c.dmg?Math.round(c.dmg):0,c.dmgT||0]),
  units:G.units.filter(u=>!u.dead).map(u=>Object.assign({},u,{eng:null})),wars:G.wars,factions:G.factions,deals:G.deals,reps:G.reps||[],msl:G.msl.filter(m=>m.st===0||m.st===1),fall:G.fall,ten:G.ten,disp:G.disp,
  op:Array.from(G.op,v=>Math.round(v)),ob:Array.from(G.ob,v=>Math.round(v))}}
function applySave(s){if(!s||!s.nations)return feed('That is not a World Order save.','war');if(s.nc!==G.cities.length||s.np!==G.provs.length)return feed('This save does not work with the current map data.','war');
  G.day=s.day;G.t=s.t??s.day;G.formed=s.formed||{};G.mkt=s.mkt;G.nextId=s.nextId;G.aggMul=s.aggMul;G.cap=s.cap;G.lastAsk={};G.pendingAsks=0;
  G.nations=s.nations.map(n=>Object.assign({lastWarEnd:-9999,puppetSince:0,cd:{},gifts:{},threat:-1,spent:0,spentLast:0,stabF:[]},n,{allies:new Set(n.allies),sanc:new Set(n.sanc),nbrs:new Set(),border:new Map(),cl:[]}));
  for(const n of G.nations){n.support=n.support||{};for(const k of IK)n.support[k]??=2}   // saves from before the in-between governments
  s.provs.forEach((a,i)=>{const p=G.provs[i];[p.owner,p.core,p.occ,p.integ]=a;p.pp=null;if(p.owner>=0&&p.owner===G.countries[p.country].nation)p.core=p.owner});
  G.capSet=new Set();s.cities.forEach((a,i)=>{const c=G.cities[i];[c.owner,c.core,c.b,c.queue,c.res,c.pop,c.econ,c.occ,c.cp,c.upop,c.dmg,c.dmgT]=a;c.dmg=c.dmg||0;c.b=Object.assign(B0(),c.b);if(c.cp)G.capSet.add(c)});
  G.units=s.units;G.umap=new Map(G.units.map(u=>[u.id,u]));G.wars=s.wars;G.factions=s.factions;G.deals=s.deals;G.reps=s.reps||[];G.fall=s.fall||[];G.ten=s.ten||{};G.disp=s.disp||{};G.tenSeeded=!!s.ten;G.msel=new Set();G.blasts=[];G.msl=s.msl||[];if(!s.msl)for(const n of G.nations){const c=G.cities.find(c=>c.owner===n.id&&c.b.silo)||G.cities[n.capital];if(c)for(let i=0;i<(n.nukes||0);i++)G.msl.push({id:G.nextId++,o:n.id,c:c.id,st:0,auto:false})}syncNukes();for(const d of G.deals){d.id??=G.nextId++;d.kind??='rec';d.del??=0;d.miss??=0;d.tot??=d.days}G.op=Float32Array.from(s.op);G.ob=Float32Array.from(s.ob);for(let i=0;i<G.op.length;i++){if(G.op[i]!==G.op[i])G.op[i]=0;if(G.ob[i]!==G.ob[i])G.ob[i]=0}growOp(G.nations.length);if(!s.recol){const k=recolourClashes();if(k)setTimeout(()=>feed(`Gave ${k} puppet or released nation${k>1?'s':''} a colour that stands out from ${k>1?'their':'its'} neighbours.`,'good',null,4000),50)}G.recol=true;
  G.sel.units.clear();rebuildWarSet();dailyEconomy();recomputeBorders();closeModal();G.mapDirty=true;
  if(!G.started)startGame(s.player);else{G.player=s.player;G.hum=new Set([s.player]);updateTop();closeLeft()}G.paused=true;renderSpeed();feed('Game loaded.','good',null,3000);return true}

/* ---- storage: IndexedDB, gzip ---- */
let SDB=null;
function sdb(){return SDB||(SDB=new Promise((ok,no)=>{const r=indexedDB.open('world_order',1);r.onupgradeneeded=()=>r.result.createObjectStore('saves',{keyPath:'name'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}))}
async function sreq(mode,fn){const db=await sdb();return new Promise((ok,no)=>{const tx=db.transaction('saves',mode),st=tx.objectStore('saves'),r=fn(st);tx.oncomplete=()=>ok(r&&r.result);tx.onerror=()=>no(tx.error)})}
async function gz(str){return new Uint8Array(await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())}
async function gunz(bytes){return await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()}
async function saveSlot(name,auto=false){const t0=performance.now();const n=nat(G.player),data=await gz(JSON.stringify(buildSave()));
  const rec={name,auto,data,meta:{nation:n.name,pid:n.id,date:dateStr(),day:G.day,real:Date.now(),size:data.length}};
  await sreq('readwrite',st=>st.put(rec));return{ms:performance.now()-t0,size:data.length}}
async function listSlots(){await migrateOld();const all=await sreq('readonly',st=>st.getAll());return(all||[]).map(r=>({name:r.name,auto:r.auto,...r.meta})).sort((a,b)=>b.real-a.real)}
async function slotData(name){const r=await sreq('readonly',st=>st.get(name));return r?JSON.parse(await gunz(r.data)):null}
async function slotBytes(name){const r=await sreq('readonly',st=>st.get(name));return r?r.data:null}
async function deleteSlot(name){await sreq('readwrite',st=>st.delete(name))}
let migrated=false;
async function migrateOld(){if(migrated)return;migrated=true;let raw;try{raw=localStorage.getItem(SKEY)}catch(e){return}if(!raw)return;
  try{const s=JSON.parse(raw),n=s.nations[s.player],data=await gz(raw);
    await sreq('readwrite',st=>st.put({name:'Old save',auto:false,data,meta:{nation:n?n.name:'?',pid:s.player,date:'day '+s.day,day:s.day,real:Date.now(),size:data.length}}));localStorage.removeItem(SKEY)}catch(e){}}

/* ---- actions ---- */
async function saveGame(name){if(!G.started)return;name=(name||'').trim()||`${nat(G.player).name}, ${dateStr()}`;
  try{const r=await saveSlot(name);feed(`Game saved: <b>${esc(name)}</b> (${(r.size/1024).toFixed(0)} KB).`,'good',null,3000);if($('#svlist'))renderSaves()}catch(e){feed('Save failed: '+esc(e.message),'war')}}
async function loadSlot(name){try{const s=await slotData(name);if(!s)return feed('Save not found.','warn');applySave(s)}catch(e){feed('Load failed: '+esc(e.message),'war')}}
async function exportSlot(name){const b=await slotBytes(name);if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([b],{type:'application/octet-stream'}));
  a.download=name.replace(/[^\w\- ]+/g,'').replace(/\s+/g,'_').slice(0,60)+'.wosave';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
function importSave(){const inp=document.createElement('input');inp.type='file';inp.accept='.wosave,.json,application/json';
  inp.onchange=async()=>{const f=inp.files[0];if(!f)return;try{const b=new Uint8Array(await f.arrayBuffer());const txt=b[0]===0x1f&&b[1]===0x8b?await gunz(b):new TextDecoder().decode(b);const s=JSON.parse(txt);
      if(!s.nations)throw new Error('not a World Order save');const name=f.name.replace(/\.(wosave|json)$/i,'')+' (imported)',n=s.nations[s.player];
      const data=await gz(txt);await sreq('readwrite',st=>st.put({name,auto:false,data,meta:{nation:n?n.name:'?',pid:s.player,date:'day '+s.day,day:s.day,real:Date.now(),size:data.length}}));
      feed(`Imported <b>${esc(name)}</b>.`,'good',null,3000);if($('#svlist'))renderSaves()}catch(e){feed('Import failed: '+esc(e.message),'war')}};inp.click()}

/* ---- autosave ---- */
const AUTOS={0:'Off',30:'Every month',91:'Every 3 months',365:'Every year'};
const autoEvery=()=>{try{return +(localStorage.getItem('wo_autosave')??30)}catch(e){return 30}};
let autoN=0,autoBusy=false;
function autoSaveTick(){const k=autoEvery();if(!k||!G.started||autoBusy||G.day<=0||G.day%k)return;autoBusy=true;
  const name=`Autosave ${(autoN++%3)+1}`;saveSlot(name,true).then(()=>feed(`Autosaved (${esc(name)}).`,'good',null,1500)).catch(e=>feed('Autosave failed: '+esc(e.message),'war')).finally(()=>autoBusy=false)}
// Ctrl+S: quick save
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(G.started)saveGame('Quicksave')}});

/* ---- saves dialog ---- */
const ago=t=>{const m=(Date.now()-t)/6e4;return m<1?'just now':m<60?Math.round(m)+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' days ago'};
let delArm=null;
function savesDialog(){delArm=null;modal(`<div class="ph"><div><h2>Saved games</h2><div class="sub">Kept in this browser · Ctrl+S quick saves · export to keep a copy on disk</div></div><button class="x" data-act="closemodal">X</button></div><div class="pb">
  ${G.started?`<div class="sec">Save this game</div><div style="display:flex;gap:4px"><input id="svname" style="flex:1" placeholder="${esc(nat(G.player).name)}, ${dateStr()}"><button class="on" data-act="svsave">Save</button></div>`:''}
  <div class="sec">Autosave</div><div class="tseg">${Object.entries(AUTOS).map(([k,v])=>`<button class="${+k===autoEvery()?'on':''}" data-act="svauto" data-v="${k}">${v}</button>`).join('')}</div><div class="mut" style="font-size:11px">Keeps the last three autosaves.</div>
  <div class="sec">Saves <button style="float:right;padding:3px 8px" data-act="svimport">Import file…</button></div><div id="svlist" class="mut">Loading…</div></div>`);renderSaves()}
async function renderSaves(){const el=$('#svlist');if(!el)return;let ls;try{ls=await listSlots()}catch(e){el.textContent='Could not open saved games: '+e.message;return}
  if(!ls.length){el.innerHTML='No saved games yet.';return}el.classList.remove('mut');
  el.innerHTML=ls.map(s=>{const n=G.nations[s.pid],k=esc(s.name);return`<div class="card" style="display:flex;align-items:center;gap:8px">${n?flag(n,'sm'):''}<div class="t" style="flex:1;min-width:0"><b>${k}</b><small>${esc(s.nation)} · ${esc(s.date)} · saved ${ago(s.real)} · ${(s.size/1024).toFixed(0)} KB</small></div>
    <button data-act="svload" data-v="${k}">Load</button><button data-act="svexport" data-v="${k}" data-tip="Download as a .wosave file">Export</button><button data-act="svdel" data-v="${k}">${delArm===s.name?'Confirm':'Delete'}</button></div>`}).join('')}
function saveAct(a,d){
  if(a==='svsave')return saveGame($('#svname')?.value);
  if(a==='svauto'){try{localStorage.setItem('wo_autosave',d.v)}catch(e){}savesDialog();return}
  if(a==='svload')return loadSlot(d.v);
  if(a==='svexport')return exportSlot(d.v);
  if(a==='svimport')return importSave();
  if(a==='svdel'){if(delArm!==d.v){delArm=d.v;renderSaves();return}delArm=null;deleteSlot(d.v).then(renderSaves)}}
