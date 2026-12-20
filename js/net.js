'use strict';
/* ================= NETWORK: WebRTC with copy-paste codes (no servers) =================
   Star topology: the host opens one RTCPeerConnection + RTCDataChannel per guest. There is no signalling server:
   the host's offer and the guest's answer travel as text codes (pasted in Discord or anywhere else).
   - ICE: one public STUN server lets each side learn its public address; no TURN, no accounts, no keys. When the
     direct link cannot be made (players on different home networks often cannot reach each other), a player who
     joined with a room code is relayed through the room's brokers instead (see Peer.goRelay and js/room.js).
   - Each code is made once ICE gathering is complete (or after 2 s), so all candidates are inside it (no trickle).
   - The SDP is cut down to the lines a data channel needs, deflate-compressed (CompressionStream 'deflate-raw') and
     Base64url-encoded: a code is a few hundred characters, far below Discord's 2,000.
   - Messages are JSON; anything over 1 KB is deflated, and everything is cut into 16 KB frames so large snapshots pass
     any browser's data-channel message limit. Frames go out in order through one queue per peer. */
const ICE_SERVERS=[{urls:'stun:stun.l.google.com:19302'}];
const CODE_TAG='WO1';

async function zip(u8){return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())}
async function unzip(u8){return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
const TE=new TextEncoder(),TD8=new TextDecoder();
function toB64u(u8){let s='';for(let i=0;i<u8.length;i+=8192)s+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function fromB64u(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u}

// Keep only what a data-channel-only session needs; drop TCP candidates and the optional candidate extensions
function sdpMin(sdp){const keep=/^(v=|o=|s=|t=|c=|m=application|a=group:BUNDLE|a=ice-ufrag|a=ice-pwd|a=fingerprint|a=setup|a=mid|a=sctp-port|a=max-message-size|a=candidate)/;
  return sdp.split(/\r?\n/).filter(l=>keep.test(l)&&!(l.startsWith('a=candidate')&&/ tcp /i.test(l))).map(l=>l.startsWith('a=candidate')?l.replace(/ generation \d+.*$/,''):l).join('\n')}
async function makeCode(desc){return CODE_TAG+toB64u(await zip(TE.encode((desc.type==='offer'?'o':'a')+'\n'+sdpMin(desc.sdp))))}
async function readCode(code){code=String(code||'').replace(/\s+/g,'');if(!code.startsWith(CODE_TAG))throw new Error('That is not a World Order code.');
  const txt=TD8.decode(await unzip(fromB64u(code.slice(CODE_TAG.length)))),i=txt.indexOf('\n');
  return{type:txt[0]==='o'?'offer':'answer',sdp:txt.slice(i+1).split('\n').join('\r\n')+'\r\n'}}
function gathered(pc){return new Promise(ok=>{if(pc.iceGatheringState==='complete')return ok();const t=setTimeout(ok,2000);
  pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);ok()}})})}

/* ---- one connection ---- */
let FRAME_ID=1;const FRAME=16000;
class Peer{
  constructor(pc){this.pc=pc;this.dc=null;this.q=Promise.resolve();this.parts=new Map();this.onmsg=null;this.onopen=null;this.onclose=null;this.open=false;this.closed=false;this.needSnap=false;
    pc.onconnectionstatechange=()=>{const s=pc.connectionState;if(s==='failed'&&this.onfail&&!this.wasOpen&&!this.rl)return this.onfail();if(s==='failed'||s==='closed')this.close();
      else if(s==='disconnected'){clearTimeout(this.dt);this.dt=setTimeout(()=>{if(pc.connectionState!=='connected')this.close()},10000)}}}
  attach(dc){this.dc=dc;dc.binaryType='arraybuffer';dc.bufferedAmountLowThreshold=1<<20;
    dc.onopen=()=>{this.open=true;this.wasOpen=true;this.onopen&&this.onopen()};dc.onclose=()=>this.close();dc.onmessage=e=>this.recv(e.data);if(dc.readyState==='open')dc.onopen()}
  close(){if(this.closed)return;this.closed=true;this.open=false;if(this.lk){LOCAL.post({t:'bye',to:this.lk.peer,from:this.lk.me});LOCAL.peers.delete(this.lk.me)}
    if(this.rl){const r=this.rl;clearInterval(r.pt);if(r.room){r.room.sendRaw(r.path,relayFrame(2,r.key,0,0,1,0,new Uint8Array(0)));if(r.own)setTimeout(()=>r.room.close(),1500)}}
    try{this.dc&&this.dc.close()}catch(e){}try{this.pc.close()}catch(e){}this.onclose&&this.onclose()}
  // both ends are tabs of the same browser: talk over a BroadcastChannel instead of WebRTC (works whatever the network)
  goLocal(me,peer){if(this.open||this.closed)return;this.lk={me,peer};LOCAL.peers.set(me,this);this.pc.onconnectionstatechange=null;
    if(this.dc){this.dc.onclose=null;this.dc.onopen=null;try{this.dc.close()}catch(e){}}try{this.pc.close()}catch(e){}
    this.open=true;this.wasOpen=true;this.onopen&&this.onopen()}
  // queue keeps frames in order even though compression is async
  send(obj){if(this.closed)return;if(this.rl){if(!this.open)return;if(obj.t==='d'&&this.rl.busy>12){this.needSnap=true;return}this.rl.busy++;
      this.q=this.q.then(()=>this.relaySend(obj)).catch(e=>console.error('relay send failed',e)).finally(()=>this.rl.busy--);return}
    if(this.lk){if(this.open)LOCAL.post({t:'m',to:this.lk.peer,m:JSON.stringify(obj)});return}if(obj.t==='d'&&this.dc&&this.dc.bufferedAmount>8e6){this.needSnap=true;return}   // too far behind: skip deltas, resync with a snapshot
    this.q=this.q.then(()=>this.sendNow(obj)).catch(e=>console.error('send failed',e))}
  /* ---- relay: when the direct link cannot be made (most often two different home networks), the game's messages go
     through the room's MQTT brokers instead, encrypted with the room key. Frames carry a sequence number so they are
     put back in order whichever broker delivers first; a gap that does not fill in 3 s is skipped and a fresh
     snapshot is asked for. ---- */
  relayPrep(room,path,key,own){if(this.rl)return;this.rl={room,path,key,own,seq:1,exp:1,parts:new Map(),done:new Map(),gapT:0,last:Date.now(),sent:Date.now(),busy:0,pend:[]}}
  goRelay(room,path,key,own){if(this.open||this.closed)return;this.relayPrep(room,path,key,own);const r=this.rl;this.pc.onconnectionstatechange=null;
    if(this.dc){this.dc.onclose=null;this.dc.onopen=null;try{this.dc.close()}catch(e){}}try{this.pc.close()}catch(e){}
    r.pt=setInterval(()=>{const now=Date.now();if(now-r.last>90000)return this.close();if(now-r.sent>5000){r.sent=now;r.room.sendRaw(r.path,relayFrame(3,r.key,0,0,1,0,new Uint8Array(0)))}this.relayDeliver()},2500);
    this.open=true;this.wasOpen=true;this.relayed=true;this.onopen&&this.onopen();this.relayDeliver()}
  async relaySend(obj){const r=this.rl;if(!this.open||!r)return;let u=TE.encode(JSON.stringify(obj)),z=0;if(u.length>512){u=await zip(u);z=1}
    const seq=r.seq++,n=Math.max(1,Math.ceil(u.length/RELAY_CHUNK));r.sent=Date.now();
    for(let i=0;i<n;i++)await r.room.sendRaw(r.path,relayFrame(1,r.key,seq,i,n,z,u.subarray(i*RELAY_CHUNK,(i+1)*RELAY_CHUNK)))}
  relayIn(type,seq,i,n,z,body){const r=this.rl;if(!r||this.closed)return;r.last=Date.now();if(type===2)return this.close();if(type!==1||seq<r.exp||r.done.has(seq))return;
    let p=r.parts.get(seq);if(!p){p={n,got:0,b:[]};r.parts.set(seq,p)}if(p.b[i])return;p.b[i]=body;if(++p.got<p.n)return;r.parts.delete(seq);
    const len=p.b.reduce((a,b)=>a+b.length,0),u=new Uint8Array(len);let o=0;for(const b of p.b){u.set(b,o);o+=b.length}r.done.set(seq,{u,z});this.relayDeliver()}
  relayDeliver(){const r=this.rl;if(!r||!this.open)return;
    for(;;){const m=r.done.get(r.exp);if(m){r.done.delete(r.exp);r.parts.delete(r.exp);r.exp++;r.gapT=0;
        this.rq=(this.rq||Promise.resolve()).then(async()=>{const txt=TD8.decode(m.z?await unzip(m.u):m.u);let o;try{o=JSON.parse(txt)}catch(e){return}this.onmsg&&this.onmsg(o)}).catch(e=>console.error('message failed',e));continue}
      if(!r.done.size)return;const now=Date.now();if(!r.gapT){r.gapT=now;return}if(now-r.gapT<3000)return;
      // a message never arrived: skip past it and ask for a fresh snapshot
      r.exp=Math.min(...r.done.keys());r.gapT=0;for(const k of r.parts.keys())if(k<r.exp)r.parts.delete(k);this.onskip&&this.onskip()}}
  async sendNow(obj){if(!this.open||this.dc.readyState!=='open')return;let u=TE.encode(JSON.stringify(obj)),z=0;if(u.length>1024){u=await zip(u);z=1}
    const id=FRAME_ID++,n=Math.max(1,Math.ceil(u.length/FRAME));
    for(let i=0;i<n;i++){const part=u.subarray(i*FRAME,(i+1)*FRAME),f=new Uint8Array(9+part.length),v=new DataView(f.buffer);
      v.setUint32(0,id);v.setUint16(4,i);v.setUint16(6,n);f[8]=z;f.set(part,9);
      if(this.dc.bufferedAmount>4e6)await new Promise(ok=>{this.dc.onbufferedamountlow=()=>{this.dc.onbufferedamountlow=null;ok()}});
      if(this.dc.readyState!=='open')return;this.dc.send(f)}}
  async recv(data){const f=new Uint8Array(data),v=new DataView(f.buffer,f.byteOffset),id=v.getUint32(0),i=v.getUint16(4),n=v.getUint16(6),z=f[8],body=f.subarray(9);
    let u;if(n===1)u=body;else{let p=this.parts.get(id);if(!p){p={n,got:0,b:[]};this.parts.set(id,p)}p.b[i]=body;if(++p.got<n)return;this.parts.delete(id);
      const len=p.b.reduce((a,b)=>a+b.length,0);u=new Uint8Array(len);let o=0;for(const b of p.b){u.set(b,o);o+=b.length}}
    // decompression is async: keep delivery in arrival order
    this.rq=(this.rq||Promise.resolve()).then(async()=>{const txt=TD8.decode(z?await unzip(u):u);let m;try{m=JSON.parse(txt)}catch(e){return}this.onmsg&&this.onmsg(m)}).catch(e=>console.error('message failed',e))}}

// relay frame: [type 1=data 2=bye 3=ping][key length][key][seq u32][part u16][parts u16][deflated][body]
const RELAY_CHUNK=48000;
function relayFrame(type,key,seq,i,n,z,body){const k=TE.encode(key),f=new Uint8Array(2+k.length+9+body.length),v=new DataView(f.buffer);
  f[0]=type;f[1]=k.length;f.set(k,2);let o=2+k.length;v.setUint32(o,seq);v.setUint16(o+4,i);v.setUint16(o+6,n);f[o+8]=z;f.set(body,o+9);return f}
function relayParse(f){if(f.length<11||f[0]<1||f[0]>3)return null;const kl=f[1],o=2+kl;if(f.length<o+9)return null;const v=new DataView(f.buffer,f.byteOffset);
  return{type:f[0],key:TD8.decode(f.subarray(2,o)),seq:v.getUint32(o),i:v.getUint16(o+4),n:Math.max(1,v.getUint16(o+6)),z:f[o+8],body:f.slice(o+9)}}

/* ---- handshake ---- */
// Host: one invite per guest
async function netOffer(){const pc=new RTCPeerConnection({iceServers:ICE_SERVERS}),p=new Peer(pc);p.attach(pc.createDataChannel('wo',{ordered:true}));
  await pc.setLocalDescription(await pc.createOffer());await gathered(pc);p.code=await makeCode(pc.localDescription);p.uf=ufrag(pc.localDescription.sdp);LOCAL.offers.set(p.uf,p);return p}
async function netAcceptAnswer(p,code){const d=await readCode(code);if(d.type!=='answer')throw new Error('That is an invite code, not an answer code.');await p.pc.setRemoteDescription(d)}
// Guest: answer the host's invite
async function netAnswer(code){const d=await readCode(code);if(d.type!=='offer')throw new Error('That is an answer code. Paste the invite code the host sent you.');
  const pc=new RTCPeerConnection({iceServers:ICE_SERVERS}),p=new Peer(pc);pc.ondatachannel=e=>p.attach(e.channel);
  await pc.setRemoteDescription(d);await pc.setLocalDescription(await pc.createAnswer());await gathered(pc);p.code=await makeCode(pc.localDescription);
  const me=ufrag(pc.localDescription.sdp);setTimeout(()=>LOCAL.hello(p,ufrag(d.sdp),me),0);return p}

/* ---- same-browser shortcut ----
   Two tabs of one browser can fail to reach each other over WebRTC (Safari hides local addresses unless the page has
   camera/microphone permission, and many routers will not loop a connection back to the same house). When a guest
   pastes an invite made in another tab of the same browser, the two tabs find each other by the offer's ICE ufrag on
   a BroadcastChannel and connect at once; the host does not even need the answer code. Other players use WebRTC. */
const ufrag=sdp=>(/a=ice-ufrag:(\S+)/.exec(sdp)||[])[1]||'';
const LOCAL={offers:new Map(),peers:new Map(),bc:null,
  chan(){if(!this.bc&&typeof BroadcastChannel!=='undefined'){this.bc=new BroadcastChannel('worldorder-local');this.bc.onmessage=e=>this.on(e.data)}return this.bc},
  post(m){const c=this.chan();if(c)c.postMessage(m)},
  hello(p,hostUf,me){if(!this.chan()||p.open||p.closed)return;this.peers.set(me,p);p.lkWant=hostUf;this.post({t:'hi',to:hostUf,from:me})},
  on(m){if(!m||!m.to)return;
    if(m.t==='hi'){const p=this.offers.get(m.to);if(!p||p.open||p.closed)return;this.offers.delete(m.to);p.goLocal(m.to,m.from);this.post({t:'ok',to:m.from,from:m.to});return}
    const p=this.peers.get(m.to);if(!p)return;
    if(m.t==='ok'){if(p.lkWant===m.from)p.goLocal(m.to,m.from)}
    else if(m.t==='m'){if(p.lk&&p.open)try{p.onmsg&&p.onmsg(JSON.parse(m.m))}catch(e){console.error('message failed',e)}}
    else if(m.t==='bye'){if(p.lk)p.close()}}};
LOCAL.chan();
