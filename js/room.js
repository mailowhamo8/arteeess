'use strict';
/* ================= ROOM CODES: no copy-paste, still no server of our own =================
   A room code (e.g. K7Q-M3H) lets the host and a guest find each other and swap the WebRTC offer/answer automatically.
   The swap goes through free public MQTT brokers (no account, no key). Several are used at once, so one being down does
   not stop anyone joining. Every message is AES-GCM encrypted with a key made from the room code, and the topic name is
   a hash of the code, so the brokers only see opaque bytes. Once the WebRTC link is up the brokers carry nothing: all
   game traffic goes directly between the players. If the direct link fails within a few seconds (different home
   networks often block it), the guest asks to be relayed and the game's messages keep going through the brokers,
   still encrypted with the room key. Copy-paste invite codes still work when no broker can be reached.
   Tests can point BROKERS elsewhere by setting window.WO_BROKERS before the scripts load. */
const BROKERS=(typeof window!=='undefined'&&window.WO_BROKERS)||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const ROOM_ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newRoomCode(){const r=crypto.getRandomValues(new Uint8Array(6));let s='';for(let i=0;i<6;i++){s+=ROOM_ABC[r[i]%ROOM_ABC.length];if(i===2)s+='-'}return s}
const roomNorm=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
// a random id kept in this browser, so a host can ban a player even if they rejoin under another name
const MY_UID=(()=>{try{let u=localStorage.getItem('wo-uid');if(!u){u=[...crypto.getRandomValues(new Uint8Array(8))].map(b=>b.toString(16).padStart(2,'0')).join('');localStorage.setItem('wo-uid',u)}return u}catch(e){return'x'+Math.random().toString(36).slice(2)}})();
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
  constructor(code,onmsg){this.code=roomNorm(code);this.onmsg=onmsg;this.seen=new Set();this.cl=[];this.listen=[];this.onstate=null;this.onraw=null}
  async open(){const h=new Uint8Array(await crypto.subtle.digest('SHA-256',TE.encode('wo-room-v1:'+this.code)));
    this.topic='worldorder/v1/'+[...h.subarray(0,16)].map(b=>b.toString(16).padStart(2,'0')).join('');
    this.key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',TE.encode('wo-key-v1:'+this.code)),'AES-GCM',false,['encrypt','decrypt']);
    this.cl=BROKERS.map(u=>new Mqtt(u,(t,p)=>this.recv(p),()=>this.onstate&&this.onstate()));for(const pa of this.listen)this.cl.forEach(c=>c.sub(this.topic+pa));return this}
  sub(path){this.listen.push(path);if(this.topic)this.cl.forEach(c=>c.sub(this.topic+path))}   // paths given before open() are subscribed once the topic is known
  get live(){return this.cl.filter(c=>c.ok).length}
  async send(path,obj){obj.n=rid();const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},this.key,TE.encode(JSON.stringify(obj))));
    const pl=mqCat(iv,ct);for(const c of this.cl)c.pub(this.topic+path,pl)}
  // relay frames (binary, see relayFrame in net.js)
  // game data goes through one broker (the first one up) to keep traffic low; pings and goodbyes go through all
  async sendRaw(path,bytes){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},this.key,bytes));
    const pl=mqCat(iv,ct),one=bytes[0]===1&&this.cl.find(c=>c.ok);if(one)one.pub(this.topic+path,pl);else for(const c of this.cl)c.pub(this.topic+path,pl)}
  seenAdd(k){if(this.seen.size>20000)this.seen=new Set();this.seen.add(k)}
  // each message arrives once per broker: keep the first
  async recv(p){if(p.length<29)return;const ivk=[...p.subarray(0,12)].join(',');if(this.seen.has(ivk))return;let u;
    try{u=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:p.subarray(0,12)},this.key,p.subarray(12)))}catch(e){return}
    if(this.seen.has(ivk))return;this.seenAdd(ivk);
    if(u[0]!==123){const f=relayParse(u);if(f&&this.onraw)this.onraw(f);return}
    let m;try{m=JSON.parse(TD8.decode(u))}catch(e){return}
    if(!m||!m.n||this.seen.has(m.n))return;this.seenAdd(m.n);this.onmsg&&this.onmsg(m)}
  close(){for(const c of this.cl)c.close();this.cl=[]}}

/* ---- host side: open the room while a lobby or invite dialog is up ---- */
const RM={code:'',room:null,relay:new Map(),gs:new Map(),guest:null,wait:new Map(),ok:new Set(),no:new Set()};   // wait/ok/no: join requests when the host approves players   // gs: guests connecting through the room (id -> {name,peer,code})
async function roomHostOpen(){if(RM.room)return;if(!RM.code)RM.code=newRoomCode();const r=new Room(RM.code,roomHostMsg);RM.room=r;r.onstate=()=>mpRefresh();
  r.onraw=f=>{const p=RM.relay.get(f.key);if(p)p.relayIn(f.type,f.seq,f.i,f.n,f.z,f.body)};
  r.sub('/h');await r.open();mpRefresh()}
function roomHostClose(){pubStop();RM.wait.clear();for(const p of RM.relay.values())p.close();RM.relay.clear();if(RM.room){RM.room.close();RM.room=null;for(const e of RM.gs.values())e.peer&&e.peer.close();RM.gs.clear()}}
async function roomHostMsg(m){const r=RM.room;if(!r||MP.role!=='host'||typeof m.gid!=='string')return;const gid=m.gid.slice(0,32),to='/g/'+gid;
  if(m.t==='hello'){const e=RM.gs.get(gid);
    if(e){if(e.code&&!e.peer.open)r.send(to,{t:'offer',code:e.code});return}   // the guest has not got the offer yet: resend it
    const uid=String(m.uid||'').slice(0,32),nm=String(m.name||'').slice(0,24)||'Player';
    if(uid&&MP.bans.has(uid))return r.send(to,{t:'err',msg:'The host has banned you from this game.'});
    if(RM.no.has(gid))return r.send(to,{t:'err',msg:'The host declined your request to join.'});
    if(mpCount()>=LB.max)return r.send(to,{t:'err',msg:`This game is full (${LB.max} players). Ask the host to raise the limit.`});
    if(LB.approve&&!RM.ok.has(gid)){if(!RM.wait.has(gid)){RM.wait.set(gid,{name:nm,uid,t:Date.now()});mpRefresh();
        if(G.started)ask(`<b>${esc(nm)}</b> wants to join your multiplayer game.`,()=>joinDecide(gid,true),()=>joinDecide(gid,false))}
      return r.send(to,{t:'wait'})}
    RM.ok.delete(gid);const en={name:nm,uid,peer:null,code:''};RM.gs.set(gid,en);mpRefresh();
    let p;try{p=await netOffer()}catch(err){RM.gs.delete(gid);mpRefresh();return r.send(to,{t:'err',msg:'The host could not create a connection. Try again.'})}
    en.peer=p;en.code=p.code;p.onfail=()=>{};   // the direct link failed: wait for the guest to ask for the relay
    p.onopen=()=>{RM.gs.delete(gid);mpAddPlayer(p,en.name,en.uid)};
    p.onclose=()=>{if(RM.relay.get(gid)===p)RM.relay.delete(gid);if(RM.gs.get(gid)===en){RM.gs.delete(gid);mpRefresh()}};
    setTimeout(()=>{if(!p.open&&!p.closed)p.close()},45000);   // never connected: free the place
    r.send(to,{t:'offer',code:p.code})}
  else if(m.t==='relay'){const rp=RM.relay.get(gid);if(rp&&!rp.closed)return r.send(to,{t:'relayok'});
    const e=RM.gs.get(gid);if(!e||!e.peer||e.peer.open||e.peer.closed)return;RM.relay.set(gid,e.peer);e.peer.goRelay(r,to,gid,false);r.send(to,{t:'relayok'})}
  else if(m.t==='answer'){const e=RM.gs.get(gid);if(!e||!e.peer||e.peer.open)return;netAcceptAnswer(e.peer,String(m.code||'')).catch(()=>{})}}

/* ---- guest side ---- */
async function roomJoin(code){if(roomNorm(code).length!==6){LB.err='A room code has 6 letters and numbers, like K7Q-M3H.';return renderLobby()}
  roomGuestStop();LB.err='';const gid=rid(),r=new Room(code,m=>roomGuestMsg(m)),g={gid,r,got:false,t0:Date.now()};RM.guest=g;
  r.sub('/g/'+gid);LB.status='Looking for the host…';LB.busy=true;renderLobby();await r.open();
  const hello=()=>{if(RM.guest!==g||g.got)return;if(Date.now()-g.t0>(g.wait?180000:25000)){const live=r.live;roomGuestStop();LB.busy=false;LB.status='';
      LB.err=live?'No host answered with that code. Check it, and that the host has the multiplayer lobby open.':'Could not reach any room service from this network. Use an invite code instead (below).';return renderLobby()}
    r.send('/h',{t:'hello',gid,name:LB.name||'Player',uid:MY_UID});g.ht=setTimeout(hello,2000)};
  hello()}
async function roomGuestMsg(m){const g=RM.guest;if(!g)return;
  if(m.t==='relayok'){if(g.p&&!g.p.open&&!g.p.closed){clearTimeout(g.rt);g.p.goRelay(g.r,'/h',g.gid,true)}return}
  if(m.t==='wait'){if(!g.wait){g.wait=true;LB.status='Waiting for the host to let you in…';renderLobby()}return}
  if(m.t==='err'){roomGuestStop();LB.busy=false;LB.status='';LB.err=String(m.msg||'The host refused.');return renderLobby()}
  if(m.t==='offer'&&!g.got){g.got=true;clearTimeout(g.ht);LB.status='Connecting to the host…';renderLobby();
    try{const p=await netAnswer(m.code);guestPeer(p);g.p=p;g.r.send('/h',{t:'answer',gid:g.gid,code:p.code});
      // the room is only needed for the handshake: close it once connected directly (or give up after 40 s)
      const done=()=>{if(RM.guest===g&&!p.rl)roomGuestStop()};const po=p.onopen;p.onopen=()=>{po&&po();if(p.rl){if(RM.guest===g){clearTimeout(g.ht);RM.guest=null}}else setTimeout(done,1000)};
      setTimeout(()=>{if(!p.open){done();if(!p.closed)p.close();if(LB.mode==='guest'&&!G.started){LB.err='Could not connect to the host.';renderLobby()}}},40000);
      // no direct link after 6 s (or it failed): ask the host to relay through the room
      const askRelay=()=>{if(p.open||p.closed||g.relayAsked)return;g.relayAsked=true;LB.status='Direct link blocked. Connecting through a relay…';renderLobby();
        p.relayPrep(g.r,'/h',g.gid,true);g.r.onraw=f=>{if(f.key===g.gid)p.relayIn(f.type,f.seq,f.i,f.n,f.z,f.body)};
        const again=()=>{if(p.open||p.closed)return;g.r.send('/h',{t:'relay',gid:g.gid});g.rt=setTimeout(again,2000)};again()};
      p.onfail=askRelay;g.ft=setTimeout(askRelay,6000)}
    catch(e){roomGuestStop();LB.err=e.message}LB.busy=false;renderLobby()}}
function roomGuestStop(){const g=RM.guest;if(!g)return;clearTimeout(g.ht);clearTimeout(g.ft);clearTimeout(g.rt);g.r.close();RM.guest=null}

// the host answers a join request (approval mode); the guest is let in on its next hello, which comes every 2 s
function joinDecide(gid,yes){const w=RM.wait.get(gid);if(!w)return;RM.wait.delete(gid);if(yes)RM.ok.add(gid);else RM.no.add(gid);mpRefresh()}

/* ---- public games: hosts who tick "List publicly" announce their room every 5 s on one shared, unencrypted topic;
   the Join screen lists what it hears. Anyone can post there, so entries are only ever names, numbers and a room code,
   shown escaped; joining still goes through the normal room handshake and the host's own checks. ---- */
const PUB_TOPIC='worldorder/v1/public';
const PUB={on:false,t:null,id:rid(),watch:null,wt:null,games:new Map()};
function pubPayload(m){return TE.encode(JSON.stringify(m))}
function pubSend(){if(!PUB.on||MP.role!=='host'||!RM.room||!RM.code)return;
  const m={v:1,id:PUB.id,name:String(LB.pubName||((LB.name||'Host')+"'s game")).slice(0,40),host:String(LB.name||'Host').slice(0,24),n:1+MP.pl.size,max:LB.max,st:!!G.started,day:G.started?G.day:0,code:RM.code,ap:!!LB.approve};
  for(const c of RM.room.cl)c.pub(PUB_TOPIC,pubPayload(m))}
function pubSet(on){PUB.on=!!on;if(PUB.on){if(!PUB.t)PUB.t=setInterval(pubSend,5000);pubSend()}else pubStop()}
function pubStop(){if(PUB.t){clearInterval(PUB.t);PUB.t=null}if(RM.room)for(const c of RM.room.cl)c.pub(PUB_TOPIC,pubPayload({v:1,id:PUB.id,gone:true}))}
function pubWatch(){if(PUB.watch)return;PUB.games.clear();
  PUB.watch=BROKERS.map(u=>{const c=new Mqtt(u,(t,p)=>pubRecv(p),()=>renderPubList());c.sub(PUB_TOPIC);return c});
  PUB.wt=setInterval(()=>{const now=Date.now();for(const [k,g] of PUB.games)if(now-g.seen>16000)PUB.games.delete(k);renderPubList()},3000)}
function pubUnwatch(){if(!PUB.watch)return;for(const c of PUB.watch)c.close();PUB.watch=null;clearInterval(PUB.wt);PUB.games.clear()}
function pubRecv(p){let m;try{m=JSON.parse(TD8.decode(p))}catch(e){return}
  if(!m||m.v!==1||typeof m.id!=='string'||m.id.length>40)return;
  if(m.gone){PUB.games.delete(m.id);return renderPubList()}
  const code=roomNorm(m.code);if(code.length!==6||!(m.n>=1)||!(m.max>=2))return;
  if(!PUB.games.has(m.id)&&PUB.games.size>=60)return;
  PUB.games.set(m.id,{id:m.id,name:String(m.name||'Game').slice(0,40),host:String(m.host||'').slice(0,24),n:Math.min(999,m.n|0),max:Math.min(999,m.max|0),st:!!m.st,day:m.day|0,code,ap:!!m.ap,seen:Date.now()});renderPubList()}
function pubListHTML(){const live=PUB.watch?PUB.watch.filter(c=>c.ok).length:0;
  const gs=[...PUB.games.values()].sort((a,b)=>(a.st-b.st)||(b.n-a.n));
  if(!gs.length)return`<div class="mut" style="font-size:11px;padding:6px 0">${live?'No public games right now. Host one and tick “List publicly”.':'Looking for public games…'}</div>`;
  return gs.map(g=>{const full=g.n>=g.max;return`<div class="card"><div class="t"><b>${esc(g.name)}</b><small>${g.n} / ${g.max} players · ${g.st?'in progress, '+esc(dateStr(g.day)):'in the lobby'}${g.ap?' · host approves players':''}</small></div>${full?'<span class="mut">Full</span>':btn('Join','primary','mppub',g.id)}</div>`}).join('')}
function renderPubList(){const el=document.getElementById('publist');if(el)el.innerHTML=pubListHTML()}
