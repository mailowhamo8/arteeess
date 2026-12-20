'use strict';
/* ================= MUSIC: the built-in score =================
   Original pieces written for World Order, played live with the Web Audio API (no music files).
   The score is dark and serious, in the mood of a world on the edge of war: minor keys, slow tempos, low strings,
   a wordless choir, a lonely piano, a cold synth pulse, low brass, string ostinatos and war drums.
   Each piece has a key, tempo, chord progression and a written melody in sections (intro, A, B, A again, ending).
   Peace pieces play while your nation is at peace, war pieces while it is at war; the music moves to the right mood
   at the next bar. Keys shift a little each time a piece comes round, and pieces have short rests between them.
   Players can still load their own music files in Settings, which replaces this score while it plays. */
const MUS={p:null,sec:0,bar:0,key:0,mood:'',last:'',voice:null,rest:0};
const SCALE={maj:[0,2,4,5,7,9,11],min:[0,2,3,5,7,8,10]};
const CHORD={I:[0,4,7],ii:[2,5,9],iii:[4,7,11],IV:[5,9,12],V:[7,11,14],V7:[7,11,14,17],vi:[9,12,16],
  i:[0,3,7],iv:[5,8,12],III:[3,7,10],VI:[8,12,15],VII:[10,14,17],bII:[1,5,8]};
// melody text: "3/1.5" = scale degree 3 for 1.5 beats; ' = octave up, , = octave down, # = sharpen, b = flatten; r = rest
const mel=s=>s.trim().split(/\s+/).map(t=>{const [n,d]=t.split('/');return{n,d:+d}});
// acc: how the bar is filled under the tune. oct: moves the tune up or down.
const PIECES=[
  {name:'Long Winter',mood:'peace',root:62,sc:'min',bpm:58,m:4,lead:'piano',lead2:'strings',acc:'piano',oct:12,
    A:{ch:'i i VI VI iv iv V V i i VI III iv V i i',mel:mel(`5/3 4/1  3/4  3/2 1/2  1/3 r/1  4/3 3/1  2/2 1/2  7#,/4  2/2 r/2
      5/3 4/1  3/2 5/2  6/3 5/1  5/2 3/2  4/2 1/1 2/1  7#,/2 2/2  1/4  r/4`)},
    B:{ch:'VI VII i i VI VII V V',mel:mel(`1'/2 7/1 6/1  7/3 r/1  1'/2 5/2  3/3 r/1  6/2 5/1 4/1  4/2 2/2  7#,/3 2/1  7#,/4`)}},
  {name:'Cold Front',mood:'peace',root:64,sc:'min',bpm:64,m:4,lead:'piano',lead2:'choir',acc:'pulse',oct:0,
    A:{ch:'i bII i bII VI iv V V i bII i bII VI VII i i',mel:mel(`5/1.5 3/.5 1/2  2b/3 1/1  5/1.5 3/.5 1/2  2b/2 4/2  3/3 1/1  4/2 6/2  7#,/4  r/4
      5/1.5 3/.5 1/2  2b/3 1/1  1'/1.5 7/.5 5/2  6/2 4/2  3/2 1'/2  7/3 4/1  1/4  r/4`)},
    B:{ch:'iv iv i i VI bII V V',mel:mel(`1'/2 6/2  4/4  5/2 3/2  1/4  3/2 6/2  6/2 4/2  7#,/2 2/2  7#,/3 r/1`)}},
  {name:'Lines on the Map',mood:'war',root:60,sc:'min',bpm:84,m:4,lead:'brass',lead2:'strings',acc:'ost',oct:-12,
    A:{ch:'i i VI VI iv iv V V i i VI VI iv V i i',mel:mel(`1/1.5 1/.5 5/2  3/1.5 2/.5 1/2  6,/1.5 1/.5 3/2  3/3 r/1
      4/1.5 4/.5 6/2  5/1.5 4/.5 3/1 1/1  7#,/1.5 7#,/.5 2/2  5,/4
      1/1.5 1/.5 5/2  1'/1.5 7/.5 5/2  6/2 5/1 3/1  1/3 r/1  4/1.5 6/.5 1'/2  7#/2 5/2  1'/4  r/4`)},
    B:{ch:'iv iv VI VI III III V V',mel:mel(`1'/2 6/2  4/3 r/1  1'/2 3/2  6/4  5/2 3/2  7/2 5/2  7#/2 2'/2  5/3 r/1`)}},
  {name:'Grey Ash',mood:'war',root:57,sc:'min',bpm:92,m:4,lead:'strings',lead2:'brass',acc:'ost',oct:12,
    A:{ch:'i VI III VII i VI iv V',mel:mel(`5/2 3/1 1/1  3/2 1/2  5/1 3/1 7/2  7/3 2/1  1/2 5/2  6/2 3/2  4/2 1/2  7#,/4`)},
    B:{ch:'iv VI i V iv VI V V',mel:mel(`4/1 6/1 1'/2  1'/2 6/2  5/1.5 3/.5 1/2  7#,/2 2/2  4/1 6/1 1'/2  3'/2 1'/2  7#/2 5/2  7#/4`)}}];
// split each section's melody into bars
for(const P of PIECES)for(const s of ['A','B']){const S=P[s];S.ch=S.ch.split(' ');S.bars=S.ch.map(()=>[]);let b=0;
  for(const e of S.mel){const bar=Math.floor(b/P.m+1e-6);if(S.bars[bar])S.bars[bar].push({n:e.n,at:b-bar*P.m,d:e.d});b+=e.d}}
const FORM=['in','A','B','A2','out'];

/* ---- instruments (all into the music bus AU.m, which has the reverb) ---- */
function vib(o,t,d,rate,cents,delay){const C=AU.ctx,l=C.createOscillator(),g=C.createGain();l.frequency.value=rate;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(cents,t+delay+.4);l.connect(g);g.connect(o.detune);l.start(t);l.stop(t+d+.1)}
// dark section strings
function strings(f,t,d,v,att=.6){const C=AU.ctx,g=C.createGain(),lp=C.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1100;lp.Q.value=.4;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(att,d*.5));g.gain.setValueAtTime(v,t+d*.85);g.gain.linearRampToValueAtTime(0,t+d+.5);lp.connect(g);g.connect(AU.m);
  for(const dt of [-10,0,9]){const o=C.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=dt;vib(o,t,d,4.6+Math.random()*.8,5,.4);o.connect(lp);o.start(t);o.stop(t+d+.6)}}
// wordless choir ("ah"): detuned saws through two vowel formants
function choir(f,t,d,v){const C=AU.ctx,g=C.createGain(),f1=C.createBiquadFilter(),f2=C.createBiquadFilter(),lp=C.createBiquadFilter();
  f1.type='bandpass';f1.frequency.value=720;f1.Q.value=2.2;f2.type='bandpass';f2.frequency.value=1150;f2.Q.value=3;lp.type='lowpass';lp.frequency.value=2400;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(1,d*.5));g.gain.setValueAtTime(v,t+d*.8);g.gain.linearRampToValueAtTime(0,t+d+.8);
  f1.connect(lp);f2.connect(lp);lp.connect(g);g.connect(AU.m);
  for(const dt of [-14,-4,6,15]){const o=C.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=dt;vib(o,t,d,4.2+Math.random(),7,.5);o.connect(f1);o.connect(f2);o.start(t);o.stop(t+d+.9)}}
// soft, felt piano
function piano(f,t,v){const C=AU.ctx,g=C.createGain(),lp=C.createBiquadFilter();lp.type='lowpass';lp.frequency.value=Math.min(2600,f*5);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(v*.35,t+.35);g.gain.exponentialRampToValueAtTime(.0001,t+3.2);
  lp.connect(g);g.connect(AU.m);
  for(const [mul,a,ty] of [[1,1,'triangle'],[2,.28,'sine'],[3,.08,'sine'],[1.003,.5,'sine']]){const o=C.createOscillator(),og=C.createGain();o.type=ty;o.frequency.value=f*mul;og.gain.value=a;o.connect(og);og.connect(lp);o.start(t);o.stop(t+3.3)}
  noise(t,.03,v*.15,AU.m,'bandpass',1800)}
// low brass (horns and trombones together)
function brass(f,t,d,v){const C=AU.ctx,g=C.createGain(),lp=C.createBiquadFilter();lp.type='lowpass';lp.Q.value=1;
  lp.frequency.setValueAtTime(300,t);lp.frequency.linearRampToValueAtTime(1300,t+.18);lp.frequency.linearRampToValueAtTime(800,t+Math.max(.3,d*.8));
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.12);g.gain.setValueAtTime(v*.85,t+d*.8);g.gain.linearRampToValueAtTime(0,t+d+.2);lp.connect(g);g.connect(AU.m);
  for(const [m,dt] of [[1,-6],[1,6],[.5,0]]){const o=C.createOscillator();o.type='sawtooth';o.frequency.value=f*m;o.detune.value=dt;vib(o,t,d,4.8,6,.5);o.connect(lp);o.start(t);o.stop(t+d+.3)}}
// low strings, bowed
function cello(f,t,d,v){const C=AU.ctx,g=C.createGain(),lp=C.createBiquadFilter(),o=C.createOscillator(),o2=C.createOscillator();o.type='sawtooth';o2.type='sine';o.frequency.value=f;o2.frequency.value=f/2;lp.type='lowpass';lp.frequency.value=380;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.25,d*.3));g.gain.setValueAtTime(v*.85,t+d*.8);g.gain.linearRampToValueAtTime(0,t+d+.2);o.connect(lp);o2.connect(lp);lp.connect(g);g.connect(AU.m);o.start(t);o2.start(t);o.stop(t+d+.3);o2.stop(t+d+.3)}
// short, hard string notes for the war ostinato
function spic(f,t,d,v){const C=AU.ctx,g=C.createGain(),lp=C.createBiquadFilter();lp.type='lowpass';lp.frequency.value=900;lp.Q.value=.8;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);lp.connect(g);g.connect(AU.m);
  for(const dt of [-8,8]){const o=C.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=dt;o.connect(lp);o.start(t);o.stop(t+d+.02)}}
// cold analogue synth pulse
function pulse(f,t,d,v){const C=AU.ctx,g=C.createGain(),lp=C.createBiquadFilter(),o=C.createOscillator();o.type='square';o.frequency.value=f;lp.type='lowpass';lp.Q.value=5;
  lp.frequency.setValueAtTime(900,t);lp.frequency.exponentialRampToValueAtTime(220,t+d);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(lp);lp.connect(g);g.connect(AU.m);o.start(t);o.stop(t+d+.02)}
// deep sine underneath everything
function sub(f,t,d,v){const C=AU.ctx,g=C.createGain(),o=C.createOscillator();o.type='sine';o.frequency.value=f;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.8);g.gain.setValueAtTime(v,t+d*.9);g.gain.linearRampToValueAtTime(0,t+d+.6);o.connect(g);g.connect(AU.m);o.start(t);o.stop(t+d+.7)}
function timp(f,t,v){const C=AU.ctx,g=C.createGain(),o=C.createOscillator();o.type='sine';o.frequency.setValueAtTime(f*1.5,t);o.frequency.exponentialRampToValueAtTime(f,t+.08);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+1.4);o.connect(g);g.connect(AU.m);o.start(t);o.stop(t+1.5);noise(t,.12,v*.3,AU.m,'lowpass',260)}
// big low war drum
function boom(t,v){const C=AU.ctx,g=C.createGain(),o=C.createOscillator();o.type='sine';o.frequency.setValueAtTime(95,t);o.frequency.exponentialRampToValueAtTime(38,t+.35);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+1.8);o.connect(g);g.connect(AU.m);o.start(t);o.stop(t+1.9);noise(t,.2,v*.4,AU.m,'lowpass',180)}
function snare(t,v){noise(t,.12,v,AU.m,'bandpass',2200);noise(t,.05,v*.5,AU.m,'bandpass',200)}
function tick(t,v){noise(t,.02,v,AU.m,'highpass',5000)}
function cymbal(t,d,v){const C=AU.ctx,s=C.createBufferSource(),f=C.createBiquadFilter(),g=C.createGain();s.buffer=AU.noise;s.loop=true;f.type='highpass';f.frequency.value=5000;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+d);g.gain.exponentialRampToValueAtTime(.0001,t+d+1.5);s.connect(f);f.connect(g);g.connect(AU.m);s.start(t);s.stop(t+d+1.6)}
const INST={piano:(f,t,d,v)=>piano(f,t,v*1.2),brass,strings:(f,t,d,v)=>strings(f,t,d,v*.5,.3),choir:(f,t,d,v)=>choir(f,t,d,v*.35)};

/* ---- arranging one bar ---- */
// keep the chord close to the last one (smooth voice leading), inside a low middle range
function voicing(pcs){const prev=MUS.voice||[50,55,58,62];return pcs.map((pc,i)=>{let best=0,bd=99;for(let m=45;m<=67;m++){if(((m-pc)%12+12)%12)continue;const d=Math.abs(m-(prev[i]??57));if(d<bd){bd=d;best=m}}return best}).sort((a,b)=>a-b)}
function noteOf(P,tok){const s=SCALE[P.sc];let o=0,sh=0;const dg=+tok[0];for(const c of tok.slice(1)){if(c==="'")o+=12;else if(c===',')o-=12;else if(c==='#')sh++;else if(c==='b')sh--}return P.root+MUS.key+s[(dg-1)%7]+o+sh}
function playBar(P,secName,bi,t){const S=P[secName==='B'?'B':'A'],spb=60/P.bpm,bd=spb*P.m,war=P.mood==='war';
  const name=secName==='in'?S.ch[bi%2]:secName==='out'?'i':S.ch[bi],ch=CHORD[name]||CHORD.i,root=P.root+MUS.key,body=secName!=='in'&&secName!=='out';
  const hold=secName==='out'?bd*2:bd*1.05;
  // pad: choir and strings holding the chord
  const v=voicing(ch.map(x=>(root+x)%12));MUS.voice=v;for(const m of v){choir(NOTE(m),t,hold,.006);strings(NOTE(m),t,hold,war?.011:.008)}
  // bass and a deep drone
  const bass=root-24+ch[0]-(ch[0]>=7?12:0);cello(NOTE(bass),t,hold,.07);sub(NOTE(bass-12),t,hold,.09);
  if(P.acc==='piano'&&body){// a few lonely notes
    piano(NOTE(bass+12),t,.05);piano(NOTE(root+ch[2]-12),t+spb*1.5,.03);piano(NOTE(root+ch[1]),t+spb*3,.028)}
  if(P.acc==='pulse'){// cold synth pulse and a ticking clock
    if(secName!=='out')for(let i=0;i<P.m*2;i++)pulse(NOTE(bass+12+(i%4===3?ch[2]:0)),t+i*spb/2,spb/2*.9,(i%2?.022:.034)*(secName==='in'?.6:1));
    if(body)for(let i=0;i<P.m;i++)tick(t+i*spb,i?.012:.02)}
  if(P.acc==='ost'&&secName!=='out'){// driving low strings and war drums
    const pat=[0,0,ch[2],0,12,0,ch[2],ch[1]];for(let i=0;i<8;i++)spic(NOTE(bass+12+pat[i]),t+i*spb/2,spb/2*.85,(i%2?.03:.045)*(secName==='in'?.5+bi*.3:1));
    timp(NOTE(bass),t,.26);if(bi%2===0)boom(t,.32);
    if(body){snare(t+spb,.03);snare(t+spb*3,.03);if(bi%4===3)for(let i=0;i<4;i++)snare(t+spb*3+i*spb/4,.015+i*.012)}
    else for(let i=0;i<8;i++)timp(NOTE(bass),t+i*spb/2,.04+i*.02*(bi+1))}
  // melody
  if(body){const lead=INST[secName==='A2'?P.lead2:P.lead],o=P.oct||0;
    for(const e of S.bars[bi]||[]){if(e.n[0]==='r')continue;const m=noteOf(P,e.n)+o;lead(NOTE(m),t+e.at*spb,e.d*spb*.97,war?.07:.06);
      if(secName==='A2')strings(NOTE(m-12),t+e.at*spb,e.d*spb,.01,.2)}}
  // a swell into the return of the main tune
  if(secName==='B'&&bi===S.ch.length-1){if(war)for(let i=0;i<8;i++)timp(NOTE(root-24),t+bd/2+i*spb/4,.05+i*.025);else cymbal(t+bd*.3,bd*.7,.025)}
  if(secName==='out'&&war)boom(t,.4);
  return secName==='out'?bd*2:bd}
function pickPiece(mood){const opts=PIECES.filter(p=>p.mood===mood&&p.name!==MUS.last);const P=opts[Math.floor(Math.random()*opts.length)]||PIECES.find(p=>p.mood===mood);
  MUS.p=P;MUS.last=P.name;MUS.sec=0;MUS.bar=0;MUS.key=[-2,-1,0,0,1][Math.floor(Math.random()*5)];MUS.mood=mood}
const secLen=(P,s)=>s==='in'?2:s==='out'?1:P[s==='A2'?'A':s].ch.length;
function musicMood(){const n=G.started&&G.player>=0&&nat(G.player);return n&&n.atWar?'war':'peace'}
function musicSched(){if(!AU.ctx||!AU.proc||(AU.el&&!AU.el.paused))return;const C=AU.ctx;if(AU.next<C.currentTime)AU.next=C.currentTime+.1;
  while(AU.next<C.currentTime+2.5){const mood=musicMood();
    if(!MUS.p){if(MUS.rest>0){AU.next+=MUS.rest;MUS.rest=0;continue}pickPiece(mood)}
    const P=MUS.p;let s=FORM[MUS.sec];
    // the mood changed: finish this piece with its ending at the next bar
    if(mood!==P.mood&&s!=='out'){MUS.sec=FORM.indexOf('out');MUS.bar=0;s='out'}
    AU.next+=playBar(P,s,MUS.bar,AU.next);
    if(++MUS.bar>=secLen(P,s)){MUS.bar=0;if(++MUS.sec>=FORM.length){MUS.p=null;MUS.rest=musicMood()===P.mood?1.5+Math.random()*3:.3}}}}
