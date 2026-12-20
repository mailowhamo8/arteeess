'use strict';
/* ================= MULTIPLAYER LOBBY =================
   Host: pick your nation, add player slots (Human – invite, or Closed), generate one invite code per human slot,
   paste back each friend's answer code, then start. Every nation not taken by a human is run by the normal AI,
   exactly as in single-player. Guests: paste the host's invite, send back the answer, pick a nation, wait for the start.
   During a game the host can invite more players (or a dropped player back) from Settings. */
const LB={mode:null,slots:[],hostNation:-1,name:'',err:'',busy:false,offer:'',answer:'',status:'',info:null,pick:-1};
const MAX_GUESTS=7;
const PRIVACY=`<div class="mut" style="font-size:11px;margin:6px 0 10px;border-left:3px solid #ffd84a;padding-left:8px">Privacy: multiplayer connects browsers directly (peer-to-peer WebRTC), so connected players can see each other's public IP address. Room codes swap the connection details through free public message relays (EMQX, HiveMQ, Mosquitto), encrypted with the room code; a public Google STUN server only helps find addresses. No account is needed and no game data goes through any server.</div>`;
function copyStr(v){const done=()=>feed('Copied — paste it to your friend on Discord.','good',null,2000);if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(done,()=>{});}
const natOpts=(sel,taken)=>`<option value="-1"${sel<0?' selected':''}>— choose a nation —</option>`+G.nations.filter(n=>n.alive&&!n.rebel).sort((a,b)=>a.name.localeCompare(b.name)).map(n=>`<option value="${n.id}"${n.id===sel?' selected':''}${taken.has(n.id)&&n.id!==sel?' disabled':''}>${esc(n.name)}${taken.has(n.id)&&n.id!==sel?' (taken)':''}</option>`).join('');
const codeBox=(id,val,ro,ph)=>`<textarea id="${id}" ${ro?'readonly':''} placeholder="${ph||''}" spellcheck="false" style="width:100%;height:58px;font:11px monospace;background:#1a1a1a;color:var(--txt);border:0;padding:6px;resize:vertical" ${ro?'onclick="this.select()"':''}>${esc(val||'')}</textarea>`;
function copyText(id){const el=document.getElementById(id);if(!el)return;const v=el.value;const done=()=>feed('Copied — paste it to your friend on Discord.','good',null,2000);
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(done,()=>{el.select();document.execCommand('copy');done()});else{el.select();document.execCommand('copy');done()}}

/* ---- host lobby ---- */
const takenH=()=>new Set([LB.hostNation,...LB.slots.filter(s=>s.type==='human').map(s=>s.nation)].filter(i=>i>=0));
function hostLobby(){if(!LB.mode){LB.mode='host';LB.hostNation=G.startSel>=0?G.startSel:-1;LB.slots=[newSlot()]}renderLobby();roomHostOpen()}
function roomBox(){const live=RM.room?RM.room.live:0;return`<div style="background:#1a1a1a;padding:10px;margin-bottom:10px"><div style="display:flex;gap:10px;align-items:center"><span>Room code</span><b id="mproomcode" style="font:22px monospace;letter-spacing:3px;color:#ffd84a">${esc(RM.code||'…')}</b>${btn('Copy','','mpcopyroom',0)}</div>
  <div class="mut" style="font-size:11px;margin-top:4px">Friends click <b>Join multiplayer</b> and type this code. ${!RM.room?'Opening…':live?`Room open (${live} of ${BROKERS.length} relays reachable).`:'Reaching the relays… if this stays, use invite codes below.'}</div></div>`}
const newSlot=()=>({type:'human',nation:-1,peer:null,code:'',ans:'',status:'',name:'',gid:''});
function renderLobby(){if(LB.mode==='host')return renderHostLobby();if(LB.mode==='guest')return renderGuestLobby();if(LB.mode==='invite')return renderInvite()}
function renderHostLobby(){const tk=takenH();
  const rows=LB.slots.map((s,i)=>{const con=s.peer&&s.peer.open;
    return`<div style="border-top:1px solid #333;padding:8px 0"><div style="display:flex;gap:6px;align-items:center"><b style="width:58px">Slot ${i+2}</b>
      <select onchange="lobbySet(${i},'type',this.value)"><option value="human"${s.type==='human'?' selected':''}>Human (invite)</option><option value="closed"${s.type==='closed'?' selected':''}>Closed</option></select>
      ${s.type==='human'?`<select style="flex:1;min-width:0" onchange="lobbySet(${i},'nation',+this.value)">${natOpts(s.nation,tk).replace('— choose a nation —','— player chooses —')}</select>`:'<span class="mut" style="flex:1">Not used</span>'}
      ${btn('Remove','','mpdel',i)}</div>
      ${s.type!=='human'?'':con?`<div class="g" style="margin-top:6px">Connected${s.name?': <b>'+esc(s.name)+'</b>':''}${s.nation>=0?' — '+esc(nat(s.nation).name):' — choosing a nation'} ${btn('Disconnect','','mpkick',i)}</div>`
        :s.gid?`<div class="mut" style="margin-top:6px">${esc(s.status||'Connecting…')}</div>`
        :!s.code?`<div style="margin-top:6px"><span class="mut" style="font-size:11px">Waiting for a player to join with the room code, or </span>${btn(s.busy?'Generating…':'use an invite code','','mpinv',i)}</div>`
        :`<div style="margin-top:6px"><small class="mut">1. Send this invite code to your friend:</small>${codeBox('mpoff'+i,s.code,true)}${btn('Copy invite','','mpcopy',0,`data-v="mpoff${i}"`)}
          <div style="margin-top:6px"><small class="mut">2. Paste the answer code they send back:</small>${codeBox('mpans'+i,s.ans,false,'Answer code…').replace('<textarea',`<textarea oninput="LB.slots[${i}].ans=this.value"`)}${btn('Connect','primary','mpconn',i)} <span class="mut">${esc(s.status)}</span></div></div>`}</div>`}).join('');
  modal(`<div class="ph"><div><h2>Host a multiplayer game</h2><div class="sub">Every nation without a human player is run by the AI, as in single-player</div></div><button class="x" data-act="mpclose">X</button></div><div class="pb">${PRIVACY}${roomBox()}
    <div style="display:flex;gap:6px;align-items:center"><b style="width:58px">You</b><input id="mpname" placeholder="Your name" value="${esc(LB.name)}" oninput="LB.name=this.value" style="width:110px"><select style="flex:1;min-width:0" onchange="LB.hostNation=+this.value;lobbyBroadcast()">${natOpts(LB.hostNation,tk)}</select></div>
    ${rows}<div class="btns" style="margin-top:10px">${LB.slots.length<MAX_GUESTS?btn('Add player slot','','mpadd',0):''}${btn('Start game','primary','mpstart',0)}</div>
    ${LB.err?`<div class="r" style="margin-top:6px">${esc(LB.err)}</div>`:''}</div>`)}
function lobbySet(i,k,v){const s=LB.slots[i];if(!s)return;s[k]=v;if(k==='type'&&v==='closed'){if(s.peer)s.peer.close();Object.assign(s,newSlot(),{type:'closed'})}lobbyBroadcast();renderLobby()}
function lobbyBroadcast(){if(LB.mode!=='host')return;const tk=[...takenH()];
  LB.slots.forEach((s,i)=>{if(s.peer&&s.peer.open)s.peer.send({t:'lobby',host:{name:LB.name||'Host',nation:LB.hostNation},you:i,
    slots:LB.slots.filter(x=>x.type==='human').map((x,j)=>({name:x.name,nation:x.nation,on:!!(x.peer&&x.peer.open),you:x===s})),taken:tk})})}
async function lobbyInvite(i,forNation){const s=LB.slots[i];if(!s||s.busy)return;s.busy=true;LB.err='';renderLobby();
  let p=null;try{p=await netOffer();s.peer=p;s.code=p.code;s.status='';p.onmsg=m=>lobbyHostMsg(s,m);
    p.onopen=()=>{s.status='';if(LB.mode==='invite')inviteJoined(s);else lobbyBroadcast();if(LB.mode)renderLobby()};
    p.onclose=()=>{if(s.peer!==p)return;if(!p.wasOpen&&s.ans)LB.err=s.gid?`Could not connect to ${s.name||'the player'}: they can try joining again. If it keeps failing, one of the networks blocks direct connections.`:`Slot ${i+2}: the connection could not be made. Generate a new invite and try again (each invite works once). If it keeps failing, one of the networks blocks direct connections.`;s.peer=null;s.code='';s.ans='';s.status='';s.gid='';if(LB.mode)renderLobby()}}
  catch(e){LB.err='Could not create an invite: '+e.message}s.busy=false;renderLobby();return p}
async function lobbyConnect(i){const s=LB.slots[i];if(!s||!s.peer)return;try{await netAcceptAnswer(s.peer,s.ans);if(!s.gid)s.status='Connecting…'}catch(e){s.status=e.message}renderLobby()}
function lobbyHostMsg(s,m){if(m.t==='name'){s.name=String(m.name||'').slice(0,24)}
  else if(m.t==='pick'){const n=+m.nation,tk=takenH();tk.delete(s.nation);if(n<0||(nat(n)&&nat(n).alive&&!tk.has(n)))s.nation=n}
  lobbyBroadcast();renderLobby()}
function lobbyStart(){const hs=LB.slots.filter(s=>s.type==='human'&&s.peer&&s.peer.open);
  if(LB.hostNation<0){LB.err='Choose your own nation first.';return renderLobby()}
  if(hs.some(s=>s.nation<0)){LB.err='Every connected player needs a nation (they can pick one, or you can set it).';return renderLobby()}
  for(const s of LB.slots)if(s.peer&&!s.peer.open)s.peer.close();
  MP.role='host';MP.me=LB.hostNation;G.hum=new Set([LB.hostNation]);MP.names.set(LB.hostNation,LB.name||'Host');
  for(const s of hs)addGuest(s.nation,s.peer,s.name);
  LB.mode=null;roomHostClose();closeModal();startGame(LB.hostNation);mpStartTick();
  feed(`Multiplayer game started with ${hs.length} other player${hs.length===1?'':'s'}. Only the host can change the game speed for everyone; any player can pause.`,'good',null,9000)}
function addGuest(nation,p,name){G.hum.add(nation);MP.peers.set(nation,p);MP.names.set(nation,name||'Player');p.needSnap=true;
  p.onmsg=m=>hostMsg(nation,m);p.onclose=()=>guestLeft(nation);MP.dirty=true}

/* ---- host: invite during a game (also turns a single-player game into a hosted one) ---- */
function inviteDialog(){if(MP.role==='guest')return;LB.mode='invite';if(!LB.slots.length||LB.slots[0].peer&&LB.slots[0].peer.open)LB.slots=[newSlot()];
  const s=LB.slots[0];if(s.nation<0){const free=[...(MP.left||[])].filter(i=>nat(i)?.alive&&!G.hum.has(i));s.nation=free.length?free[0]:-1}renderLobby();roomHostOpen()}
function renderInvite(){const s=LB.slots[0],tk=new Set(G.hum);
  modal(`<div class="ph"><div><h2>Invite a player</h2><div class="sub">They take over a nation in this running game; the AI hands it over</div></div><button class="x" data-act="mpclose">X</button></div><div class="pb">${PRIVACY}${roomBox()}
    <div style="display:flex;gap:6px;align-items:center"><b>Nation for them</b><select style="flex:1;min-width:0" onchange="LB.slots[0].nation=+this.value">${natOpts(s.nation,tk)}</select></div>
    ${s.gid?`<div class="mut" style="margin-top:8px">${esc(s.status||'Connecting…')}</div>`:!s.code?`<div style="margin-top:8px"><span class="mut" style="font-size:11px">Pick their nation, then they join with the room code, or </span>${btn(s.busy?'Generating…':'use an invite code','','mpinv',0)}</div>`
      :`<div style="margin-top:8px"><small class="mut">1. Send this invite code to your friend:</small>${codeBox('mpoff0',s.code,true)}${btn('Copy invite','','mpcopy',0,'data-v="mpoff0"')}
        <div style="margin-top:6px"><small class="mut">2. Paste the answer code they send back:</small>${codeBox('mpans0',s.ans,false,'Answer code…').replace('<textarea','<textarea oninput="LB.slots[0].ans=this.value"')}${btn('Connect','primary','mpconn',0)} <span class="mut">${esc(s.status)}</span></div></div>`}
    ${LB.err?`<div class="r" style="margin-top:6px">${esc(LB.err)}</div>`:''}</div>`)}
function inviteJoined(s){const n=s.nation;if(n<0||!nat(n)?.alive||G.hum.has(n)){s.peer.send({t:'lobby',err:'The host has not picked a free nation for you yet.'});s.peer.close();return}
  if(!MP.role){MP.role='host';MP.me=G.player;MP.names.set(G.player,LB.name||'Host');mpStartTick()}
  addGuest(n,s.peer,s.name);MP.left&&MP.left.delete(n);
  LB.mode=null;LB.slots=[];roomHostClose();closeModal();feed(`A player joined and now leads ${flag(nat(n),'sm')} <b>${esc(nat(n).name)}</b>.`,'good',null,6000);if(G.bigTab)renderBig()}

/* ---- guest ---- */
function joinLobby(){LB.mode='guest';LB.offer='';LB.answer='';LB.status='';LB.info=null;LB.err='';LB.busy=false;renderLobby();setTimeout(()=>{const e=document.getElementById('mproom');e&&e.focus()},50)}
function renderGuestLobby(){const I=LB.info,con=MP.host&&MP.host.open;
  const players=I?`<div class="sec">Players</div><div class="card">${flag(nat(I.host.nation),'sm')}<b>${esc(I.host.name)}</b> <span class="mut">(host)${I.host.nation>=0?' — '+esc(nat(I.host.nation).name):''}</span></div>`+
    I.slots.map(s=>`<div class="card">${s.nation>=0?flag(nat(s.nation),'sm'):''}<b>${esc(s.name||'Player')}</b>${s.you?' <span class="g">(you)</span>':''} <span class="mut">${s.nation>=0?esc(nat(s.nation).name):'choosing…'}${s.on?'':' · not connected'}</span></div>`).join(''):'';
  const me=I&&I.slots.find(s=>s.you),tk=new Set(I?I.taken:[]);
  modal(`<div class="ph"><div><h2>Join a multiplayer game</h2><div class="sub">You play your nation exactly as in single-player; the host runs the world</div></div><button class="x" data-act="mpclose">X</button></div><div class="pb">${PRIVACY}
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:8px"><b>Your name</b><input id="mpname" value="${esc(LB.name)}" placeholder="Player" oninput="LB.name=this.value" onchange="MP.host&&MP.host.send({t:'name',name:this.value})" style="flex:1"></div>
    ${con?`<div class="g">Connected to the host.</div>${players}
      ${me?`<div class="sec">Your nation</div><select style="width:100%" onchange="MP.host.send({t:'pick',nation:+this.value})">${natOpts(me.nation,tk)}</select>`:''}
      <p class="mut">Waiting for the host to start the game…</p>`
    :`<small class="mut">Type the room code the host sent you:</small><div style="display:flex;gap:6px;margin:4px 0"><input id="mproom" value="${esc(LB.room||'')}" placeholder="ABC-123" maxlength="8" autocomplete="off" spellcheck="false" oninput="LB.room=this.value" onkeydown="if(event.key==='Enter')act('mproom',{})" style="flex:1;font:20px monospace;letter-spacing:3px;text-transform:uppercase">${btn(RM.guest?'Joining…':'Join','primary','mproom',0)}</div>
      ${LB.status&&!LB.answer?`<p class="mut">${esc(LB.status)}</p>`:''}
      <details style="margin-top:10px"${LB.offer?' open':''}><summary class="mut" style="cursor:pointer">Or use an invite code instead</summary><div style="margin-top:6px"><small class="mut">1. Paste the invite code from the host:</small>${codeBox('mpoffer',LB.offer,false,'Invite code…').replace('<textarea','<textarea oninput="LB.offer=this.value"')}${btn(LB.busy?'Working…':'Create answer code','primary','mpans',0)}
      ${LB.answer?`<div style="margin-top:8px"><small class="mut">2. Send this answer code back to the host:</small>${codeBox('mpanswer',LB.answer,true)}${btn('Copy answer','','mpcopy',0,'data-v="mpanswer"')}<p class="mut">${esc(LB.status||'Waiting for the host to connect…')}</p></div>`:''}</div></details>`}
    ${LB.err?`<div class="r" style="margin-top:6px">${esc(LB.err)}</div>`:''}</div>`)}
async function guestAnswer(){if(LB.busy)return;LB.busy=true;LB.err='';renderLobby();
  try{const p=await netAnswer(LB.offer);LB.answer=p.code;guestPeer(p)}
  catch(e){LB.err=e.message}LB.busy=false;renderLobby()}
function guestPeer(p){MP.host=p;
    p.onopen=()=>{MP.role='guest';p.send({t:'name',name:LB.name||'Player'});LB.status='';if(LB.mode)renderLobby()};
    p.onmsg=guestMsg;p.onclose=()=>{if(G.started&&MP.role==='guest')hostLost();else if(LB.mode==='guest'){MP.role=null;MP.host=null;LB.answer='';LB.info=null;LB.err=LB.err||(!p.wasOpen?'Could not connect to the host. Ask them for a new invite (each one works once).':'The connection to the host closed.');renderLobby()}}}
function lobbyMsg(m){if(m.t==='lobby'){if(m.err){LB.err=m.err;return renderLobby()}LB.info=m;if(LB.mode==='guest')renderLobby()}}

/* ---- actions ---- */
function lobbyAct(a,d){const i=+d.id;
  if(a==='mphost')return hostLobby();if(a==='mpjoin')return joinLobby();if(a==='mpdlg')return inviteDialog();
  if(a==='mpclose'){roomHostClose();roomGuestStop();LB.busy=false;if(LB.mode==='host')for(const s of LB.slots)s.peer&&s.peer.close();if(LB.mode==='guest'&&!G.started&&MP.host){MP.host.onclose=null;MP.host.close();MP.host=null;MP.role=null}
    if(LB.mode==='invite')for(const s of LB.slots)if(s.peer&&!s.peer.open)s.peer.close();LB.mode=null;LB.slots=[];closeModal();return}
  if(a==='mpadd'){if(LB.slots.length<MAX_GUESTS)LB.slots.push(newSlot());return renderLobby()}
  if(a==='mpdel'){const s=LB.slots[i];if(s&&s.peer)s.peer.close();LB.slots.splice(i,1);lobbyBroadcast();return renderLobby()}
  if(a==='mpkick'){const s=LB.slots[i];if(s&&s.peer)s.peer.close();return renderLobby()}
  if(a==='mpinv'){if(LB.mode==='invite'&&LB.slots[0].nation<0){LB.err='Pick the nation they will lead first.';return renderLobby()}return lobbyInvite(i)}
  if(a==='mpconn')return lobbyConnect(i);
  if(a==='mpcopy')return copyText(d.v);
  if(a==='mpstart')return lobbyStart();
  if(a==='mpans')return guestAnswer();
  if(a==='mproom'){if(RM.guest||(MP.host&&!MP.host.closed))return;const e=document.getElementById('mproom');return roomJoin(e?e.value:LB.room)}
  if(a==='mpcopyroom')return copyStr(RM.code)}

/* ---- Settings tab section ---- */
function mpSettingsHTML(){
  if(MP.role==='guest')return`<div class="sec">Multiplayer</div><div class="mut" style="font-size:11px">Connected to the host. Players: ${[...G.hum].map(i=>`${flag(nat(i),'sm')} ${esc(MP.names.get(i)||'Player')} (${esc(nat(i).name)})`).join(', ')}</div>`;
  const rows=MP.role==='host'?[...G.hum].map(i=>`<div class="card">${flag(nat(i),'sm')}<div class="t"><b>${esc(MP.names.get(i)||'Player')}</b><small>${esc(nat(i).name)}${i===MP.me?' · host (you)':' · connected'}</small></div></div>`).join(''):'';
  return`<div class="sec">Multiplayer</div>${rows}<div class="btns">${btn(MP.role==='host'?'Invite a player…':'Invite a friend into this game…','','mpdlg',0)}</div><div class="mut" style="font-size:11px">${MP.role==='host'?'If a player drops, the AI takes over their nation; invite them again to hand it back.':'Turns this game into a hosted multiplayer game. Your friend takes over a nation of your choice.'}</div>`}
