'use strict';
/* ================= MULTIPLAYER LOBBY, PLAYERS AND NATION SWITCHING =================
   Host: opens a lobby with a room code and a player limit. Friends join with the code (or a copy-paste invite code as a
   fallback). "Start game" sends everyone to the normal start screen, where each player picks a free nation; the game
   begins when the host picks theirs (players who picked earlier are seated then, later ones join as they pick).
   Every nation without a human is run by the normal AI, exactly as in single-player.
   Players are tracked apart from nations (MP.pl), so anyone can leave their nation to the AI and take another one
   (Settings > Switch nation, also offered when a nation falls). This works in single-player too.
   Friends can join a running game with the same room code at any time; the host can also turn a single-player game
   into a hosted one from Settings. */
const LB={mode:null,name:'',err:'',busy:false,offer:'',answer:'',status:'',info:null,room:'',max:8,inv:null};
const PRIVACY=`<div class="mut" style="font-size:11px;margin:6px 0 10px;border-left:3px solid #ffd84a;padding-left:8px">Playing online shares your IP address with the other players.
  <details style="margin-top:4px"><summary style="cursor:pointer;color:var(--txt)">Privacy details</summary><div style="margin-top:4px">
  Multiplayer links the players' browsers directly (peer-to-peer WebRTC), so each player's browser learns the others' public IP addresses. That is how the game data travels without a server.
  To set up a connection, the room code sends the connection details (which include those addresses) through free public message relays (EMQX, HiveMQ and Eclipse Mosquitto). They are locked with a key made from the room code, so the relays only see scrambled data and the fact that your browser connected to them.
  A public Google STUN server tells your browser its own public address. Like any website, those services can see the IP address that connects to them.
  The game has no accounts and no server of its own, and keeps nothing about you except the saves in your own browser. Only share a room code with people you are happy to connect to.</div></details></div>`;
const codeBox=(id,val,ro,ph)=>`<textarea id="${id}" ${ro?'readonly':''} placeholder="${ph||''}" spellcheck="false" style="width:100%;height:58px;font:11px monospace;background:#1a1a1a;color:var(--txt);border:0;padding:6px;resize:vertical" ${ro?'onclick="this.select()"':''}>${esc(val||'')}</textarea>`;
const copied=()=>feed('Copied. Paste it to your friends on Discord.','good',null,2000);
function copyStr(v){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(copied,()=>{})}
function copyText(id){const el=document.getElementById(id);if(!el)return;if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(el.value).then(copied,()=>{el.select();document.execCommand('copy');copied()});else{el.select();document.execCommand('copy');copied()}}
const maxPlayers=()=>Math.max(2,G.nations.filter(n=>n.alive&&!n.rebel).length);

/* ---- host: the players (MP.pl: id -> {pid,name,peer,nation,res}) ---- */
MP.pl=new Map();MP.pid=0;MP.taken=new Map();MP.bans=new Set();
const mpCount=()=>1+MP.pl.size+(RM.gs?RM.gs.size:0)+(LB.inv&&LB.inv.peer&&!LB.inv.peer.open?1:0);
// nations held by humans or reserved before the start: nation -> player name
function mpTaken(){if(MP.role==='guest')return MP.taken;const t=new Map();
  if(MP.role==='host'){if(MP.me>=0&&G.player>=0)t.set(G.player,LB.name||'Host');for(const p of MP.pl.values()){if(p.nation>=0)t.set(p.nation,p.name||'Player');else if(p.res>=0)t.set(p.res,p.name||'Player')}}
  return t}
const nationFree=(n,mine)=>{const x=nat(n);if(!x||!x.alive||x.rebel)return false;const by=mpTaken();return!by.has(n)||n===mine};
function mpBecomeHost(){if(MP.role)return;MP.role='host';MP.me=G.player;if(G.started)MP.begun=true;if(G.started&&G.player>=0){G.hum.add(G.player);MP.names.set(G.player,LB.name||'Host')}mpStartTick()}
function mpAddPlayer(peer,name,uid){mpBecomeHost();const pl={pid:++MP.pid,name:String(name||'Player').slice(0,24),uid:uid||'',peer,nation:-1,res:-1};MP.pl.set(pl.pid,pl);
  peer.onmsg=m=>mpPlMsg(pl,m);peer.onclose=()=>mpPlGone(pl);
  if(MP.begun){peer.send({t:'begin'});if(G.started)peer.send({t:'snap',s:hostSnap(),nation:-1});
    feed(`<b>${esc(pl.name)}</b> joined and is choosing a nation.`,'good',null,6000)}
  mpPickBroadcast();lobbyBroadcast();mpRefresh();return pl}
function mpPlMsg(pl,m){
  if(m.t==='name'){pl.name=String(m.name||'').slice(0,24)||'Player';if(pl.nation>=0){MP.names.set(pl.nation,pl.name);MP.dirty=true}mpPickBroadcast();lobbyBroadcast();return mpRefresh()}
  if(m.t==='claim')return mpClaim(pl,+m.nation);
  if(m.t==='chat')return chatFromGuest(pl,m);
  if(pl.nation>=0&&MP.peers.get(pl.nation)===pl.peer)hostMsg(pl.nation,m)}
function mpPlGone(pl){MP.pl.delete(pl.pid);if(pl.nation>=0&&MP.peers.get(pl.nation)===pl.peer)guestLeft(pl.nation);
  else if(MP.begun)feed(`<b>${esc(pl.name)}</b> left.`,'warn',null,5000);mpPickBroadcast();lobbyBroadcast();mpRefresh()}
function mpClaim(pl,n){if(n===pl.nation)return;
  if(!nationFree(n,pl.res))return pl.peer.send({t:'pickerr',msg:`${nat(n)?nat(n).name:'That nation'} is already taken.`});
  if(!G.started){pl.res=n;pl.peer.send({t:'pickok',nation:n,wait:true});mpPickBroadcast();return mpRefresh()}
  mpAssign(pl,n)}
// hand a nation back to the AI (the player stays connected)
function mpRelease(n){G.hum.delete(n);MP.peers.delete(n);HUI.delete(n);MP.names.delete(n);for(const [id,a] of MP.asks)if(a.g===n)MP.asks.delete(id);MP.dirty=true}
function mpAssign(pl,n){const old=pl.nation;if(old>=0&&MP.peers.get(old)===pl.peer){mpRelease(old);
    if(nat(old)&&nat(old).alive)feed(`<b>${esc(pl.name)}</b> left ${flag(nat(old),'sm')} <b>${esc(nat(old).name)}</b> to the AI.`,'warn',null,6000)}
  pl.nation=n;pl.res=-1;G.hum.add(n);MP.peers.set(n,pl.peer);MP.names.set(n,pl.name);HUI.delete(n);if(MP.left)MP.left.delete(n);pl.peer.needSnap=true;MP.dirty=true;
  feed(`<b>${esc(pl.name)}</b> now leads ${flag(nat(n),'sm')} <b>${esc(nat(n).name)}</b>.`,'good',null,6000);mpPickBroadcast();mpRefresh()}
function mpPickBroadcast(){if(MP.role!=='host')return;const taken=[...mpTaken()];for(const p of MP.pl.values())p.peer.send({t:'pick',taken,res:p.res})}
// the host picked their nation on the start screen: the game begins, players who already picked are seated
function mpHostBegin(id){MP.me=id;G.hum=new Set([id]);MP.names=new Map([[id,LB.name||'Host']]);
  for(const p of MP.pl.values())if(p.res>=0){if(p.res===id){p.res=-1;p.peer.send({t:'pickerr',msg:'The host took that nation. Pick another one.'})}else mpAssign(p,p.res)}
  mpStartTick();mpPickBroadcast();
  const n=MP.pl.size;feed(`Multiplayer game started${n?` with ${n} other player${n===1?'':'s'}`:''}. Friends can still join with room code <b>${esc(RM.code)}</b> (Settings). Only the host sets the game speed; anyone can pause.`,'good',null,10000)}
function mpRefresh(){if(LB.mode==='host')renderLobby();if(PK.open)renderPicker();if(!G.started&&MP.role&&$('#slist'))renderStartList();if(G.bigTab==='settings'&&typeof renderBig==='function')renderBig()}

/* ---- host lobby (before the game, or "Players" during a hosted game) ---- */
function hostLobby(){if(!LB.mode){LB.mode='host';LB.err='';if(!G.started)MP.role='host';else mpBecomeHost()}renderLobby();roomHostOpen()}
function renderLobby(){if(LB.mode==='host')return renderHostLobby();if(LB.mode==='guest')return renderGuestLobby()}
function roomBox(){const live=RM.room?RM.room.live:0;return`<div style="background:#1a1a1a;padding:10px;margin-bottom:10px"><div style="display:flex;gap:10px;align-items:center"><span>Room code</span><b id="mproomcode" style="font:22px monospace;letter-spacing:3px;color:#ffd84a">${esc(RM.code||'…')}</b>${btn('Copy','','mpcopyroom',0)}</div>
  <div class="mut" style="font-size:11px;margin-top:4px">Friends click <b>Join multiplayer</b> and type this code${G.started?' (they can join at any time)':''}. ${!RM.room?'Opening…':live?`Room open (${live} of ${BROKERS.length} relays reachable).`:'Reaching the relays… If this does not change, use an invite code below.'}</div></div>`}
function renderHostLobby(){const st=G.started,inv=LB.inv;
  const rows=[`<div class="card"><div class="t"><b>${esc(LB.name||'You')}</b><small>host${st&&G.player>=0?': '+esc(nat(G.player).name):''}</small></div></div>`,
    ...[...MP.pl.values()].map(p=>`<div class="card"><div class="t"><b>${esc(p.name)}</b><small>${p.nation>=0?esc(nat(p.nation).name):p.res>=0?'picked '+esc(nat(p.res).name):MP.begun?'choosing a nation':'connected'}</small></div>${btn(st?'Kick':'Remove','','mpkick',p.pid)}${p.uid?btn('Ban','','mpban',p.pid,'data-tip="Remove them and refuse them if they try to rejoin this game"'):''}</div>`),
    ...[...RM.wait].map(([gid,w])=>`<div class="card"><div class="t"><b>${esc(w.name)}</b><small class="y">wants to join</small></div>${btn('Let in','primary','mpok',0,`data-g="${gid}"`)}${btn('Decline','','mpno',0,`data-g="${gid}"`)}</div>`),
    ...[...(RM.gs||new Map()).values()].map(e=>`<div class="card"><div class="t"><b>${esc(e.name||'Player')}</b><small class="mut">connecting…</small></div></div>`)].join('');
  modal(`<div class="ph"><div><h2>${st?'Multiplayer players':'Host a multiplayer game'}</h2><div class="sub">${st?'Friends join this running game with the room code; the AI hands them a nation':'Every nation without a human player is run by the AI, as in single-player'}</div></div><button class="x" data-act="mpclose">X</button></div><div class="pb">${PRIVACY}${roomBox()}
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px"><b>Your name</b><input id="mpname" placeholder="Host" value="${esc(LB.name)}" oninput="LB.name=this.value" onchange="lobbyBroadcast();if(MP.me>=0&&G.started){MP.names.set(G.player,this.value||'Host');MP.dirty=true}" style="flex:1">
      <b>Max players</b><input id="mpmax" type="number" min="2" max="${maxPlayers()}" value="${LB.max}" onchange="LB.max=Math.max(2,Math.min(${maxPlayers()},+this.value||2));lobbyBroadcast();renderLobby()" style="width:64px"></div>
    <div style="background:#1a1a1a;padding:8px 10px;margin-bottom:6px">
      <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" ${PUB.on?'checked':''} onchange="pubSet(this.checked);renderLobby()"><b>List publicly</b><span class="mut" style="font-size:11px">anyone can find and join this game from the Join screen</span></label>
      ${PUB.on?`<div style="display:flex;gap:6px;align-items:center;margin-top:6px"><span>Game name</span><input id="mppubname" maxlength="40" placeholder="${esc((LB.name||'Host')+"'s game")}" value="${esc(LB.pubName||'')}" oninput="LB.pubName=this.value" style="flex:1"></div>
        <div class="y" style="font-size:11px;margin-top:4px">Strangers who join will be able to see your public IP address, as with any player.</div>`:''}
      <label style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" ${LB.approve?'checked':''} onchange="LB.approve=this.checked;renderLobby()"><b>Ask me before players join</b></label></div>
    <div class="sec">Players (${1+MP.pl.size} of ${LB.max})</div>${rows}
    <details style="margin-top:8px"${inv&&inv.code?' open':''}><summary class="mut" style="cursor:pointer">Or invite with a code instead (if room codes do not work for a friend)</summary><div style="margin-top:6px">
      ${!inv||!inv.code?btn(inv&&inv.busy?'Generating…':'Generate invite code','','mpinv',0)
        :`<small class="mut">1. Send this invite code to your friend:</small>${codeBox('mpoff',inv.code,true)}${btn('Copy invite','','mpcopy',0,'data-v="mpoff"')}
        <div style="margin-top:6px"><small class="mut">2. Paste the answer code they send back:</small>${codeBox('mpansin',inv.ans,false,'Answer code…').replace('<textarea','<textarea oninput="LB.inv.ans=this.value"')}${btn('Connect','primary','mpconn',0)} <span class="mut">${esc(inv.status||'')}</span></div>`}</div></details>
    <div class="btns" style="margin-top:10px">${st?btn('Close','primary','mpclose',0):btn('Start game','primary','mpstart',0)}</div>
    ${st?'':'<div class="mut" style="font-size:11px">After the start everyone picks a nation on the normal start screen. The game begins when you pick yours.</div>'}
    ${LB.err?`<div class="r" style="margin-top:6px">${esc(LB.err)}</div>`:''}</div>`)}
function lobbyBroadcast(){if(MP.role!=='host'||MP.begun)return;const m={t:'lobby',host:LB.name||'Host',players:[...MP.pl.values()].map(p=>p.name),max:LB.max};for(const p of MP.pl.values())p.peer.send(m)}
// copy-paste invite (fallback when the relays cannot be reached)
async function lobbyInvite(){if(LB.inv&&(LB.inv.busy||LB.inv.code))return;if(mpCount()>=LB.max){LB.err='The game is full (raise Max players).';return renderLobby()}
  const inv=LB.inv={busy:true,code:'',ans:'',status:'',peer:null};LB.err='';renderLobby();
  try{const p=await netOffer();inv.peer=p;inv.code=p.code;
    p.onopen=()=>{if(LB.inv===inv)LB.inv=null;mpAddPlayer(p,'Player')};
    p.onclose=()=>{if(LB.inv!==inv)return;LB.inv=null;if(inv.ans)LB.err='The connection could not be made. Generate a new invite and try again (each invite works once).';if(LB.mode)renderLobby()}}
  catch(e){LB.err='Could not create an invite: '+e.message;LB.inv=null}inv.busy=false;if(LB.mode)renderLobby()}
async function lobbyConnect(){const inv=LB.inv;if(!inv||!inv.peer)return;try{await netAcceptAnswer(inv.peer,inv.ans);inv.status='Connecting…'}catch(e){inv.status=e.message}renderLobby()}
function lobbyStart(){if(MP.begun)return;MP.begun=true;LB.mode=null;closeModal();for(const p of MP.pl.values())p.peer.send({t:'begin'});mpPickBroadcast();showStart();
  feed('Pick your nation. The game begins when you do; your friends pick theirs on the same screen.','good',null,8000)}

/* ---- guest ---- */
function joinLobby(){pubWatch();LB.mode='guest';LB.offer='';LB.answer='';LB.status='';LB.info=null;LB.err='';LB.busy=false;renderLobby();setTimeout(()=>{const e=document.getElementById('mproom');e&&e.focus()},50)}
function renderGuestLobby(){const I=LB.info,con=MP.host&&MP.host.open;
  const players=I?`<div class="sec">Players (${1+I.players.length} of ${I.max})</div><div class="card"><b>${esc(I.host)}</b>&nbsp;<span class="mut">(host)</span></div>`+I.players.map(n=>`<div class="card"><b>${esc(n)}</b></div>`).join(''):'';
  modal(`<div class="ph"><div><h2>Join a multiplayer game</h2><div class="sub">You play your nation exactly as in single-player; the host runs the world</div></div><button class="x" data-act="mpclose">X</button></div><div class="pb">${PRIVACY}
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:8px"><b>Your name</b><input id="mpname" value="${esc(LB.name)}" placeholder="Player" oninput="LB.name=this.value" onchange="MP.host&&MP.host.send({t:'name',name:this.value})" style="flex:1"></div>
    ${con?`<div class="g">Connected to the host.</div>${players}<p class="mut">Waiting for the host to start. Then everyone picks a nation on the start screen.</p>`
    :`<small class="mut">Type the room code the host sent you:</small><div style="display:flex;gap:6px;margin:4px 0"><input id="mproom" value="${esc(LB.room||'')}" placeholder="ABC-123" maxlength="8" autocomplete="off" spellcheck="false" oninput="LB.room=this.value" onkeydown="if(event.key==='Enter')act('mproom',{})" style="flex:1;font:20px monospace;letter-spacing:3px;text-transform:uppercase">${btn(RM.guest?'Joining…':'Join','primary','mproom',0)}</div>
      ${LB.status&&!LB.answer?`<p class="mut">${esc(LB.status)}</p>`:''}
      <div class="sec" style="margin-top:10px">Public games</div><div id="publist">${pubListHTML()}</div>
      <details style="margin-top:10px"${LB.offer?' open':''}><summary class="mut" style="cursor:pointer">Or use an invite code instead</summary><div style="margin-top:6px"><small class="mut">1. Paste the invite code from the host:</small>${codeBox('mpoffer',LB.offer,false,'Invite code…').replace('<textarea','<textarea oninput="LB.offer=this.value"')}${btn(LB.busy?'Working…':'Create answer code','primary','mpans',0)}
      ${LB.answer?`<div style="margin-top:8px"><small class="mut">2. Send this answer code back to the host:</small>${codeBox('mpanswer',LB.answer,true)}${btn('Copy answer','','mpcopy',0,'data-v="mpanswer"')}<p class="mut">${esc(LB.status||'Waiting for the host to connect…')}</p></div>`:''}</div></details>`}
    ${LB.err?`<div class="r" style="margin-top:6px">${esc(LB.err)}</div>`:''}</div>`)}
async function guestAnswer(){if(LB.busy)return;LB.busy=true;LB.err='';renderLobby();
  try{const p=await netAnswer(LB.offer);LB.answer=p.code;guestPeer(p)}
  catch(e){LB.err=e.message}LB.busy=false;renderLobby()}
function guestPeer(p){MP.host=p;p.onskip=()=>p.send({t:"resync"});
  p.onopen=()=>{pubUnwatch();MP.role='guest';p.send({t:'name',name:LB.name||'Player'});LB.status='';if(LB.mode)renderLobby()};
  p.onmsg=guestMsg;p.onclose=()=>{if(G.started&&MP.role==='guest')return hostLost();
    const was=MP.role==='guest';MP.role=null;MP.host=null;MP.taken=new Map();LB.answer='';LB.info=null;
    if(LB.mode==='guest'){LB.err=LB.err||(!p.wasOpen?'Could not connect to the host. Ask them for a new invite (each one works once).':'The connection to the host closed.');renderLobby()}
    else if(was){showStart();modal(`<div class="ph"><h2>The host left</h2></div><div class="pb"><p>The connection to the host closed before the game started.</p><div class="btns">${btn('OK','primary','closemodal',0)}</div></div>`)}}}
// messages the guest gets outside the game state stream
function lobbyMsg(m){
  if(m.t==='lobby'){if(m.err){LB.err=m.err;return renderLobby()}LB.info=m;if(LB.mode==='guest')renderLobby();return}
  if(m.t==='begin'){if(G.started)return;LB.mode=null;closeModal();showStart();feed('The host started the game. Pick your nation.','good',null,6000);return}
  if(m.t==='pick'){MP.taken=new Map(m.taken);MP.res=m.res;if(!G.started&&$('#slist')){renderStartList();if(G.startSel>=0)startSelect(G.startSel)}if(PK.open)renderPicker();return}
  if(m.t==='pickok'){MP.res=m.nation;if(!G.started&&G.startSel>=0)startSelect(G.startSel);return}
  if(m.t==='pickerr'){MP.res=-1;feed(esc(m.msg),'warn',null,5000);if(!G.started&&G.startSel>=0)startSelect(G.startSel);if(PK.open)renderPicker()}}
// a guest on the start screen asks the host for a nation
function guestClaim(n){if(n<0||!MP.host)return;MP.host.send({t:'claim',nation:n})}

/* ---- switch nation (single-player and multiplayer) ---- */
const PK={open:false,q:'',sel:-1};
function openPicker(){PK.open=true;PK.q='';PK.sel=-1;renderPicker();setTimeout(()=>{const e=document.getElementById('pkq');e&&e.focus()},50)}
function renderPicker(){if(!PK.open)return;const tk=mpTaken(),q=PK.q.toLowerCase(),me=G.player;
  const list=G.nations.filter(n=>n.alive&&!n.rebel&&n.name.toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name)).map(n=>{const by=tk.get(n.id),own=n.id===me;
    return`<div class="nrow ${PK.sel===n.id?'on':''}" ${by&&!own?'style="opacity:.45"':''} data-act="mppk" data-id="${n.id}">${flag(n,'sm')}<span>${esc(n.name)}</span><small>${own?'you':by?esc(by):IDEO[n.ideo].n}</small></div>`}).join('');
  const s=PK.sel>=0?nat(PK.sel):null,by=s&&tk.get(s.id);
  modal(`<div class="ph"><div><h2>Switch nation</h2><div class="sub">${G.player>=0&&nat(G.player)&&nat(G.player).alive?`The AI takes over ${esc(nat(G.player).name)} and you lead the nation you pick`:'Lead another nation in this world'}</div></div><button class="x" data-act="mpclose">X</button></div><div class="pb">
    <input id="pkq" placeholder="Search nations…" value="${esc(PK.q)}" oninput="PK.q=this.value;renderPickerList()" style="width:100%;margin-bottom:6px">
    <div class="list" id="pklist" style="max-height:340px;overflow:auto">${list}</div>
    ${s?`<div style="display:flex;gap:10px;align-items:center;margin-top:8px">${flag(s,'big')}<div><b>${esc(s.name)}</b><div class="mut">${IDEO[s.ideo].n} · Pop ${fmt(s.pop)} · ${s.cl.length} cities · strength #${s.rank+1}</div></div></div>
      <div class="btns" style="margin-top:8px">${s.id===me?'<span class="mut">You lead this nation.</span>':by?`<span class="mut">Taken by ${esc(by)}.</span>`:btn('Lead '+esc(s.name),'primary','mplead',s.id)}</div>`:'<div class="mut" style="margin-top:8px">Pick a nation from the list.</div>'}</div>`)}
function renderPickerList(){const el=document.getElementById('pklist');if(!el)return;const q=document.getElementById('pkq');const pos=q?q.selectionStart:0;renderPicker();const q2=document.getElementById('pkq');if(q2){q2.focus();q2.setSelectionRange(pos,pos)}}
function switchNation(n){if(!nationFree(n,G.player))return feed('That nation is already taken.','warn',null,3000);
  PK.open=false;closeModal();
  if(MP.role==='guest'){guestClaim(n);return feed(`Asking the host for ${esc(nat(n).name)}…`,'',null,3000)}
  const old=G.player;if(old>=0){G.hum.delete(old);if(MP.role==='host'){MP.names.delete(old);MP.dirty=true}}
  G.hum.add(n);if(MP.role==='host'){MP.me=n;MP.names.set(n,LB.name||'Host');MP.dirty=true}
  localSwitch(n,old);mpPickBroadcast()}
// this browser now leads nation n (also called on a guest when the host confirms a switch)
function localSwitch(n,old){G.player=n;MP.me=MP.role?n:MP.me;closeLeft();closeBig();G.targetMode=null;endPeaceSel();G.strikeMenu=false;G.autoMenu=false;G.saleSel=null;G.sel.units.clear();G.msel=new Set();BF=RL=LS=TD=null;
  const c=G.cities[nat(n).capital];if(c)centerOn(c.x,c.y,3);G.mapDirty=true;updateTop();renderModes();renderSpeed();
  feed(`You now lead ${flag(nat(n),'sm')} <b>${esc(nat(n).name)}</b>.${old>=0&&nat(old)&&nat(old).alive?` The AI runs ${esc(nat(old).name)}.`:''}`,'good',null,7000)}

/* ---- actions ---- */
function lobbyAct(a,d){const i=+d.id;
  if(a==='mphost')return hostLobby();if(a==='mpjoin')return joinLobby();if(a==='mpdlg')return hostLobby();
  if(a==='mpswitch')return openPicker();
  if(a==='mppk'){PK.sel=i;return renderPicker()}
  if(a==='mplead')return switchNation(i);
  if(a==='mpclose'){
    if(PK.open){PK.open=false;return closeModal()}
    if(LB.mode==='host'&&!G.started&&!MP.begun){for(const p of MP.pl.values())p.peer.close();MP.pl.clear();if(LB.inv&&LB.inv.peer)LB.inv.peer.close();LB.inv=null;roomHostClose();MP.role=null}
    if(LB.mode==='guest')pubUnwatch();
    if(LB.mode==='guest'&&!G.started){roomGuestStop();LB.busy=false;if(MP.host){MP.host.onclose=null;MP.host.close();MP.host=null;MP.role=null}}
    LB.mode=null;closeModal();return}
  if(a==='mpkick'){const p=MP.pl.get(i);if(p)p.peer.close();return}
  if(a==='mpban'){const p=MP.pl.get(i);if(p){if(p.uid)MP.bans.add(p.uid);feed(`<b>${esc(p.name)}</b> is banned from this game.`,'warn',null,5000);p.peer.close()}return}
  if(a==='mpok'||a==='mpno')return joinDecide(d.g,a==='mpok');
  if(a==='mppub'){const g=PUB.games.get(d.id);if(!g||RM.guest||(MP.host&&!MP.host.closed))return;LB.room=g.code;return roomJoin(g.code)}
  if(a==='mpinv')return lobbyInvite();
  if(a==='mpconn')return lobbyConnect();
  if(a==='mpcopy')return copyText(d.v);
  if(a==='mpstart')return lobbyStart();
  if(a==='mpans')return guestAnswer();
  if(a==='mproom'){if(RM.guest||(MP.host&&!MP.host.closed))return;const e=document.getElementById('mproom');return roomJoin(e?e.value:LB.room)}
  if(a==='mpcopyroom')return copyStr(RM.code)}

/* ---- Settings tab section ---- */
function mpSettingsHTML(){const sw=`<button data-act="mpswitch" data-tip="Leave your nation to the AI and lead another one">Switch nation…</button>`;
  const who=[...G.hum].filter(i=>nat(i)).map(i=>`<div class="card">${flag(nat(i),'sm')}<div class="t"><b>${esc(MP.names.get(i)||(i===G.player?LB.name||'You':'Player'))}</b><small>${esc(nat(i).name)}${i===G.player?' · you':''}</small></div></div>`).join('');
  if(MP.role==='guest')return`<div class="sec">Players</div>${who}<div class="btns">${sw}</div>`;
  if(MP.role==='host')return`<div class="sec">Multiplayer</div><div class="mut" style="font-size:11px">Room code <b style="font:15px monospace;letter-spacing:2px;color:#ffd84a">${esc(RM.code)}</b>. Friends can join at any time.</div>${who}<div class="btns">${btn('Players and invites…','','mpdlg',0)}${sw}</div>`;
  return`<div class="sec">Nation and multiplayer</div><div class="btns">${sw}${btn('Play this game online…','','mpdlg',0)}</div><div class="mut" style="font-size:11px">Online: friends join this game with a room code and pick a nation; the AI hands it over.</div>`}
