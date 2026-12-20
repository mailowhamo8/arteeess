'use strict';
/* ================= AUDIO =================
   Music is synthesised with the Web Audio API. Key game events play recorded samples from sounds/;
   small UI sounds (clicks, battles, missiles) stay synthesised. */
const AU={ctx:null,m:null,s:null,mv:.35,sv:.6,proc:true,custom:[],ci:0,el:null,next:0,bar:0,noise:null};
const NOTE=m=>440*Math.pow(2,(m-69)/12);
function audioInit(){if(AU.ctx)return;try{const C=new (window.AudioContext||window.webkitAudioContext)();AU.ctx=C;const master=C.createGain();master.connect(C.destination);
  AU.m=C.createGain();AU.m.gain.value=AU.mv;AU.s=C.createGain();AU.s.gain.value=AU.sv;AU.s.connect(master);
  const len=C.sampleRate*2.8,ir=C.createBuffer(2,len,C.sampleRate);for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.5)}
  const rev=C.createConvolver();rev.buffer=ir;const wet=C.createGain();wet.gain.value=.45;const dry=C.createGain();dry.gain.value=.7;AU.m.connect(rev);rev.connect(wet);wet.connect(master);AU.m.connect(dry);dry.connect(master);
  const nb=C.createBuffer(1,C.sampleRate,C.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;AU.noise=nb;
  AU.next=C.currentTime+.3;setInterval(musicSched,200);loadSamples()}catch(e){}}
/* Recorded sound effects (sounds/*.mp3). Each key plays its sample; until it has loaded (or if it cannot load,
   e.g. when opened from file://) the procedural sound in sfx() is used instead. */
const SAMPLES={built:'building_constructed',declared:'declared_against',enemywar:'enemy_declares_war',event:'event_pop_up',
  faction:'faction_joined',alert:'news_event_alert',newspop:'news_pop_up',peace:'peace_treaty',war:'war_declaration',
  justify:'war_justification',world:'world_news'};
AU.buf={};AU.el2={};AU.last={};
function loadSamples(){for(const [k,f] of Object.entries(SAMPLES)){const url='sounds/'+f+'.mp3';
  fetch(url).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>new Promise((ok,no)=>AU.ctx.decodeAudioData(b,ok,no))).then(d=>{AU.buf[k]=d})
    .catch(()=>{const a=new Audio(url);a.preload='auto';AU.el2[k]=a})}}
function playSample(k){const b=AU.buf[k];if(b){const s=AU.ctx.createBufferSource();s.buffer=b;s.connect(AU.s);s.start();return true}
  const a=AU.el2[k];if(a&&a.readyState>=2){const c=a.cloneNode();c.volume=AU.sv;c.play().catch(()=>{});return true}return false}
function env(g,t,a,v,d){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+d)}
function osc(type,f,t,d,v,out,a=.02,f2){const C=AU.ctx,o=C.createOscillator(),g=C.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);env(g,t,a,v,d);o.connect(g);g.connect(out);o.start(t);o.stop(t+d+.05);return g}
function noise(t,d,v,out,type='lowpass',fq=1000){const C=AU.ctx,s=C.createBufferSource(),f=C.createBiquadFilter(),g=C.createGain();s.buffer=AU.noise;f.type=type;f.frequency.value=fq;env(g,t,.005,v,d);s.connect(f);f.connect(g);g.connect(out);s.start(t);s.stop(t+d+.05)}
function pad(f,t,d,v){const C=AU.ctx,g=C.createGain(),lp=C.createBiquadFilter();lp.type='lowpass';lp.frequency.value=900;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+d*.3);g.gain.linearRampToValueAtTime(0,t+d);lp.connect(g);g.connect(AU.m);
  for(const dt of [-7,0,7]){const o=C.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=dt;o.connect(lp);o.start(t);o.stop(t+d+.05)}}
function brass(f,t,d,v){const C=AU.ctx,o=C.createOscillator(),lp=C.createBiquadFilter(),g=C.createGain();o.type='sawtooth';o.frequency.value=f;lp.type='lowpass';lp.frequency.setValueAtTime(400,t);lp.frequency.linearRampToValueAtTime(2200,t+.08);lp.frequency.linearRampToValueAtTime(900,t+d);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.06);g.gain.setValueAtTime(v,t+d*.8);g.gain.linearRampToValueAtTime(0,t+d);o.connect(lp);lp.connect(g);g.connect(AU.m);o.start(t);o.stop(t+d+.05)}
const PROGS={a:[[57,60,64],[53,57,60],[48,52,55],[55,59,62]],b:[[57,60,64],[50,53,57],[53,57,60],[52,56,59]],war:[[57,60,64],[55,59,62],[53,57,60],[52,56,59]]};
function musicSched(){if(!AU.ctx||!AU.proc||(AU.el&&!AU.el.paused))return;const C=AU.ctx;if(AU.next<C.currentTime)AU.next=C.currentTime+.1;const Pn=G.player>=0&&nat(G.player),war=Pn&&Pn.atWar,beat=war?.5:.75;
  while(AU.next<C.currentTime+1.2){const bar=AU.bar++,prog=war?PROGS.war:(Math.floor(bar/8)%2?PROGS.b:PROGS.a),ch=prog[bar%4],t=AU.next,dur=beat*4;
    ch.forEach(m=>pad(NOTE(m-12),t,dur*1.05,war?.03:.025));osc('triangle',NOTE(ch[0]-24),t,dur,.09,AU.m,.05);
    const notes=war?8:(bar%2?3:2);for(let i=0;i<notes;i++){if(Math.random()<.25)continue;const m=Math.random()<.65?ch[Math.floor(Math.random()*3)]+12:[69,71,72,74,76][Math.floor(Math.random()*5)];brass(NOTE(m),t+i*dur/notes,dur/notes*.95,war?.045:.035)}
    if(war){for(let i=0;i<8;i++)noise(t+i*beat/2,.12,i%4===2?.12:.05,AU.m,'highpass',1500);osc('sine',NOTE(ch[0]-12),t,1.2,.25,AU.m,.005,NOTE(ch[0]-24));osc('sine',NOTE(ch[0]-12),t+beat*2,1,.18,AU.m,.005,NOTE(ch[0]-24))}
    else if(bar%4===0)osc('sine',NOTE(ch[0]-12),t,1.5,.12,AU.m,.005,NOTE(ch[0]-24));AU.next+=dur}}
function playCustom(){if(!AU.custom.length)return;if(AU.el)AU.el.pause();AU.el=new Audio(AU.custom[AU.ci%AU.custom.length]);AU.el.volume=AU.mv;AU.el.onended=()=>{AU.ci++;playCustom()};AU.el.play().catch(()=>{})}
// gaps between repeats of one sample (ms), so a burst of news does not stack the same sound
const SFX_GAP={newspop:2500,world:4000,alert:800,built:1200,event:1000};
// generic news sounds wait a moment and give way to any more specific sound raised by the same event
const SFX_LOW=new Set(['newspop','world']);
// news and alert sounds belong to full-screen pop-ups with buttons (events, game over...): never for notifications
const SFX_POPUP=new Set(['newspop','world','alert','event']);
function sfx(k){if(!AU.ctx)return;if(SFX_POPUP.has(k)&&!G.modalOpen)return;const now=performance.now();
  if(SFX_LOW.has(k)){if(now-(AU.lastAny||0)<1500)return;setTimeout(()=>{if(performance.now()-(AU.lastAny||0)>=1500)sfx1(k)},0);return}
  if(k!=='click')AU.lastAny=now;sfx1(k)}
function sfx1(k){const now=performance.now();if(SAMPLES[k]){if(now-(AU.last[k]||0)<(SFX_GAP[k]||300))return;AU.last[k]=now;if(playSample(k))return}
  const t=AU.ctx.currentTime,o=AU.s;switch(k){
  case'built':case'event':k='alert';break;case'declared':case'enemywar':case'justify':k=k==='justify'?'alert':'war';break;
  case'faction':k='peace';break;case'newspop':case'world':return}switch(k){
  case'click':osc('square',880,t,.05,.04,o,.003,660);break;case'build':osc('triangle',523,t,.15,.12,o);osc('triangle',784,t+.1,.2,.12,o);break;
  case'launch':noise(t,1.6,.35,o,'bandpass',700);osc('sawtooth',90,t,1.4,.12,o,.08,300);break;
  case'recruit':for(let i=0;i<3;i++)noise(t+i*.11,.1,.25,o,'highpass',1500);break;
  case'war':[45,52,57].forEach(m=>osc('sawtooth',NOTE(m),t,1.6,.07,o,.05));osc('sine',110,t,1.2,.5,o,.005,45);noise(t,1.5,.2,o,'lowpass',300);break;
  case'peace':[60,64,67,72].forEach((m,i)=>osc('sine',NOTE(m),t+i*.08,1.2,.08,o));break;
  case'alert':osc('sine',988,t,.12,.12,o);osc('sine',1319,t+.13,.2,.12,o);break;
  case'battle':noise(t,.3,.3,o,'lowpass',600);osc('sine',90,t,.3,.3,o,.005,40);break;
  case'capture':osc('sawtooth',NOTE(67),t,.18,.07,o);osc('sawtooth',NOTE(74),t+.15,.4,.07,o);break;
  case'nuke':noise(t,3,.6,o,'lowpass',250);osc('sine',60,t,2.5,.6,o,.01,25);break}}
