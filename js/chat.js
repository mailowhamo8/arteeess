'use strict';
/* ================= CHAT and LEADER NAMES =================
   Multiplayer chat: a small box at the bottom left while a multiplayer game runs. Guests send their lines to the host,
   which checks them (length, rate) and sends them on to every player, so all players see the same log. Text from
   other players is untrusted and always escaped. Press Enter to type, Enter to send, Escape to leave the box.
   leaderName(id): who leads a nation ("AI" or the player's name), shown in each nation's panel like Rise of Nations. */
const CHAT={log:[],min:false,unread:0,last:new Map()};
const inMP=()=>typeof MP!=='undefined'&&(MP.role==='host'||MP.role==='guest');
function leaderName(id){if(!isHuman(id))return'AI';const nm=typeof MP!=='undefined'&&MP.names&&MP.names.get(id);
  return nm||(id===G.player?((typeof LB!=='undefined'&&LB.name)||'You'):'Player')}
function chatEl(){let el=document.getElementById('chat');if(el)return el;el=document.createElement('div');el.id='chat';el.className='panel hidden';
  el.innerHTML=`<div class="chh"><b>Chat</b><span class="mut" id="chatun"></span><span style="flex:1"></span><button id="chatmin" title="Hide or show the chat">_</button></div>
  <div id="chatlog"></div><input id="chatin" maxlength="200" placeholder="Press Enter to chat" autocomplete="off">`;
  document.getElementById('feed').after(el);
  el.querySelector('#chatmin').onclick=()=>{CHAT.min=!CHAT.min;CHAT.unread=0;chatRender()};
  const inp=el.querySelector('#chatin');
  inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){const t=inp.value.trim();inp.value='';if(t)chatSend(t);inp.blur()}else if(e.key==='Escape'){inp.value='';inp.blur()}});
  inp.addEventListener('focus',()=>{if(CHAT.min){CHAT.min=false;CHAT.unread=0;chatRender()}});
  return el}
function chatRender(){const el=chatEl(),on=inMP()&&G.started;el.classList.toggle('hidden',!on);if(!on)return;
  el.classList.toggle('min',CHAT.min);el.querySelector('#chatun').textContent=CHAT.min&&CHAT.unread?`${CHAT.unread} new`:'';
  const log=el.querySelector('#chatlog');
  log.innerHTML=CHAT.log.map(m=>{const n=m.nation>=0&&nat(m.nation);
    return m.sys?`<div class="cm sys">${esc(m.text)}</div>`:`<div class="cm">${n?flag(n,'sm')+' ':''}<b style="color:${n?n.col:'#ccc'}">${esc(m.name)}</b>: ${esc(m.text)}</div>`}).join('');
  log.scrollTop=log.scrollHeight}
function chatAdd(m){CHAT.log.push(m);if(CHAT.log.length>100)CHAT.log.shift();if(CHAT.min)CHAT.unread++;chatRender();
  if(!m.sys&&m.nation!==G.player&&typeof sfx==='function')sfx('click')}
const chatClean=t=>String(t||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,200);
// host: post a line to everyone (its own lines too)
function chatPost(name,nation,text){text=chatClean(text);if(!text)return;const m={t:'chat',name:String(name||'Player').slice(0,24),nation,text};
  for(const p of MP.pl.values())p.peer.send(m);chatAdd(m)}
function chatSend(text){if(!inMP())return;if(MP.role==='host')return chatPost(LB.name||'Host',G.player,text);
  if(MP.host)MP.host.send({t:'chat',text:chatClean(text)})}
// host: a line from a guest (at most 2 a second each)
function chatFromGuest(pl,m){const now=performance.now();if(now-(CHAT.last.get(pl.pid)||0)<500)return;CHAT.last.set(pl.pid,now);chatPost(pl.name,pl.nation,m.text)}
// guest: a line from the host
function chatFromHost(m){chatAdd({name:chatClean(m.name).slice(0,24)||'Player',nation:Number.isInteger(m.nation)?m.nation:-1,text:chatClean(m.text)})}
// Enter opens the chat box while playing
addEventListener('keydown',e=>{if(e.key!=='Enter'||!inMP()||!G.started)return;const t=e.target.tagName;if(t==='INPUT'||t==='TEXTAREA'||t==='SELECT'||G.modalOpen)return;
  e.preventDefault();chatEl().querySelector('#chatin').focus()});
setInterval(()=>{const el=document.getElementById('chat'),on=inMP()&&G.started;if(on!==(el?!el.classList.contains('hidden'):false))chatRender()},1000);
