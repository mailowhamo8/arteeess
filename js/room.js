'use strict';
/* ================= ROOM CODES: no copy-paste, still no server of our own =================
   A room code (e.g. K7Q-M3H) lets the host and a guest find each other and swap the WebRTC offer/answer automatically.
   The swap goes through free public MQTT brokers (no account, no key). Several are used at once, so one being down does
   not stop anyone joining. Every message is AES-GCM encrypted with a key made from the room code, and the topic name is
   a hash of the code, so the brokers only see opaque bytes. Once the WebRTC link is up the brokers carry nothing: all
   game traffic goes directly between the players. Copy-paste invite codes still work when no broker can be reached.
   Tests can point BROKERS elsewhere by setting window.WO_BROKERS before the scripts load. */
const BROKERS=(typeof window!=='undefined'&&window.WO_BROKERS)||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const ROOM_ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newRoomCode(){const r=crypto.getRandomValues(new Uint8Array(6));let s='';for(let i=0;i<6;i++){s+=ROOM_ABC[r[i]%ROOM_ABC.length];if(i===2)s+='-'}return s}
const roomNorm=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const rid=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(b=>b.toString(16).padStart(2,'0')).join('');

/* ---- minimal MQTT 3.1.1 client over WebSocket (QoS 0 only: connect, subscribe, publish, ping) ---- */
const mqStr=s=>{const b=TE.encode(s),o=new Uint8Array(2+b.length);o[0]=b.length>>8;o[1]=b.length&255;o.set(b,2);return o};
const mqCat=(...a)=>{const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;for(const x of a){o.set(x,i);i+=x.length}return o};
function mqPkt(type,body){const len=[];let n=body.length;do{let d=n%128;n=Math.floor(n/128);if(n>0)d|=128;len.push(d)}while(n>0);return mqCat(new Uint8Array([type,...len]),body)}
class Mqtt{
  constructor(url,onmsg,onstate){this.url=url;this.onmsg=onmsg;this.onstate=onstate;this.subs=new Set();this.q=[];this.ok=false;this.stopped=false;this.tries=0;this.buf=new Uint8Array(0);this.pid=1;this.connect()}
  connect(){if(this.stopped)return;let ws;try{ws=new WebSocket(this.url,['mqtt'])}catch(e){return this.retry()}this.ws=ws;ws.binaryType='arraybuffer';
    ws.onopen=()=>ws.send(mqPkt(0x10,mqCat(mqStr('MQTT'),new Uint8Array([4,2,0,60]),mqStr('wo'+rid()))));
    ws.onmessage=e=>this.feed(new Uint8Array(e.data));ws.onerror=()=>{};
    ws.onclose=()=>{const was=this.ok;this.ok=false;clearInterval(this.pt);if(was)this.onstate&&this.onstate();this.retry()}}
  retry(){if(this.stopped||++this.tries>6)return;setTimeout(()=>this.connect(),Math.min(15000,1500*this.tries))}
  feed(u){let b=this.buf.length?mqCat(this.buf,u):u;
    for(;;){if(b.length<2)break;let n=0,m=1,i=1,d;do{if(i>=b.length)return void(this.buf=b);d=b[i++];n+=(d&127)*m;m*=128}while(d&128);
      if(b.length<i+n)break;const type=b[0]>>4,qos=(b[0]>>1)&3,body=b.subarray(i,i+n);b=b.subarray(i+n);
      if(type===2&&body[1]===0){this.ok=true;this.tries=0;for(const t of this.subs)this.sendSub(t);const q=this.q;this.q=[];for(const [t,p] of q)this.pub(t,p);
        this.pt=setInterval(()=>{try{this.ws.send(new Uint8Array([0xC0,0]))}catch(e){}},30000);this.onstate&&this.onstate()}
      else if(type===3){const tl=(body[0]<<8)|body[1],topic=TD8.decode(body.subarray(2,2+tl));this.onmsg(topic,body.slice(2+tl+(qos?2:0)))}}
    this.buf=b.length?b.slice():new Uint8Array(0)}
  sendSub(t){const id=this.pid++&65535||1;this.ws.send(mqPkt(0x82,mqCat(new Uint8Array([id>>8,id&255]),mqStr(t),new Uint8Array([0]))))}
  sub(t){this.subs.add(t);if(this.ok)this.sendSub(t)}
  pub(t,payload){if(!this.ok){if(this.q.length<50)this.q.push([t,payload]);return}try{this.ws.send(mqPkt(0x30,mqCat(mqStr(t),payload)))}catch(e){}}
  close(){this.stopped=true;clearInterval(this.pt);try{if(this.ok)this.ws.send(new Uint8Array([0xE0,0]))}catch(e){}try{this.ws&&this.ws.close()}catch(e){}}}

/* ---- a room: encrypted messages on <topic>/h (to the host) and <topic>/g/<guest id> (to one guest) ---- */
class Room{
  constructor(code,onmsg){this.code=roomNorm(code);this.onmsg=onmsg;this.seen=new Set();this.cl=[];this.listen=[];this.onstate=null}
  async open(){const h=new Uint8Array(await crypto.subtle.digest('SHA-256',TE.encode('wo-room-v1:'+this.code)));
    this.topic='worldorder/v1/'+[...h.subarray(0,16)].map(b=>b.toString(16).padStart(2,'0')).join('');
    this.key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',TE.encode('wo-key-v1:'+this.code)),'AES-GCM',false,['encrypt','decrypt']);
    this.cl=BROKERS.map(u=>new Mqtt(u,(t,p)=>this.recv(p),()=>this.onstate&&this.onstate()));for(const pa of this.listen)this.cl.forEach(c=>c.sub(this.topic+pa));return this}
  sub(path){this.listen.push(path);if(this.topic)this.cl.forEach(c=>c.sub(this.topic+path))}   // paths given before open() are subscribed once the topic is known
  get live(){return this.cl.filter(c=>c.ok).length}
  async send(path,obj){obj.n=rid();const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},this.key,TE.encode(JSON.stringify(obj))));
    const pl=mqCat(iv,ct);for(const c of this.cl)c.pub(this.topic+path,pl)}
  async recv(p){if(p.length<29)return;let m;try{m=JSON.parse(TD8.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:p.subarray(0,12)},this.key,p.subarray(12))))}catch(e){return}
    if(!m||!m.n||this.seen.has(m.n))return;this.seen.add(m.n);this.onmsg&&this.onmsg(m)}   // each message arrives once per broker: keep the first
  close(){for(const c of this.cl)c.close();this.cl=[]}}

/* ---- host side: open the room while a lobby or invite dialog is up ---- */
const RM={code:'',room:null,gs:new Map(),guest:null};
async function roomHostOpen(){if(RM.room)return;if(!RM.code)RM.code=newRoomCode();const r=new Room(RM.code,roomHostMsg);RM.room=r;r.onstate=()=>LB.mode&&renderLobby();
  r.sub('/h');await r.open();if(LB.mode)renderLobby()}
function roomHostClose(){if(RM.room){RM.room.close();RM.room=null;RM.gs.clear()}}
async function roomHostMsg(m){const r=RM.room;if(!r||!LB.mode||typeof m.gid!=='string')return;const to='/g/'+m.gid.slice(0,32);
  if(m.t==='hello'){const known=RM.gs.get(m.gid);
    if(known){if(known.peer&&!known.peer.open&&known.code&&known.gid===m.gid)r.send(to,{t:'offer',code:known.code});return}   // guest has not got the offer yet: resend it
    let i;if(LB.mode==='invite'){const s=LB.slots[0];if(!s||s.nation<0)return r.send(to,{t:'err',msg:'The host has not picked a nation for you yet. Try again in a moment.'});
      if(s.peer||s.busy)return r.send(to,{t:'err',msg:'The host is already connecting another player. Try again in a moment.'});i=0}
    else{i=LB.slots.findIndex(s=>s.type==='human'&&!s.peer&&!s.busy);if(i<0&&LB.slots.length<MAX_GUESTS){LB.slots.push(newSlot());i=LB.slots.length-1}
      if(i<0)return r.send(to,{t:'err',msg:'This game is full.'})}
    const s=LB.slots[i];s.gid=m.gid;s.name=String(m.name||'').slice(0,24);RM.gs.set(m.gid,s);
    const p=await lobbyInvite(i);if(!p||s.peer!==p){RM.gs.delete(m.gid);return r.send(to,{t:'err',msg:'The host could not create a connection. Try again.'})}
    s.status='Connecting '+(s.name||'a player')+'…';renderLobby();r.send(to,{t:'offer',code:p.code})}
  else if(m.t==='answer'){const s=RM.gs.get(m.gid);if(!s||!s.peer||s.peer.open||s.gid!==m.gid)return;s.ans=String(m.code||'');lobbyConnect(LB.slots.indexOf(s))}}

/* ---- guest side ---- */
async function roomJoin(code){if(roomNorm(code).length!==6){LB.err='A room code has 6 letters and numbers, like K7Q-M3H.';return renderLobby()}
  roomGuestStop();LB.err='';const gid=rid(),r=new Room(code,m=>roomGuestMsg(m)),g={gid,r,got:false,t0:Date.now()};RM.guest=g;
  r.sub('/g/'+gid);LB.status='Looking for the host…';LB.busy=true;renderLobby();await r.open();
  const hello=()=>{if(RM.guest!==g||g.got)return;if(Date.now()-g.t0>25000){const live=r.live;roomGuestStop();LB.busy=false;LB.status='';
      LB.err=live?'No host answered with that code. Check it, and that the host has the multiplayer lobby open.':'Could not reach any room service from this network. Use an invite code instead (below).';return renderLobby()}
    r.send('/h',{t:'hello',gid,name:LB.name||'Player'});g.ht=setTimeout(hello,2000)};
  hello()}
async function roomGuestMsg(m){const g=RM.guest;if(!g)return;
  if(m.t==='err'){roomGuestStop();LB.busy=false;LB.status='';LB.err=String(m.msg||'The host refused.');return renderLobby()}
  if(m.t==='offer'&&!g.got){g.got=true;clearTimeout(g.ht);LB.status='Connecting to the host…';renderLobby();
    try{const p=await netAnswer(m.code);guestPeer(p);g.r.send('/h',{t:'answer',gid:g.gid,code:p.code});
      // the room is only needed for the handshake: close it once connected (or give up after 30 s)
      const done=()=>{if(RM.guest===g)roomGuestStop()};const po=p.onopen;p.onopen=()=>{po&&po();setTimeout(done,1000)};setTimeout(()=>{if(!p.open){done();if(!p.closed)p.close()}},30000)}
    catch(e){roomGuestStop();LB.err=e.message}LB.busy=false;renderLobby()}}
function roomGuestStop(){const g=RM.guest;if(!g)return;clearTimeout(g.ht);g.r.close();RM.guest=null}
