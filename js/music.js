'use strict';
/* ================= MUSIC: the built-in score =================
   Original pieces written for World Order, played live with the Web Audio API (no music files).
   Each piece has a key, tempo, chord progression and a written melody in sections (intro, A, B, A again, ending).
   Instruments are synthesised: strings, horn, flute, harp, cello, timpani, snare and cymbal.
   Peace pieces play while your nation is at peace, marches while it is at war; the music moves to the right mood at
   the next bar. Keys change a little each time a piece comes round, and pieces have short rests between them.
   Players can still load their own music files in Settings, which replaces this score while it plays. */
const MUS={p:null,sec:0,bar:0,key:0,mood:'',last:'',voice:null,rest:0};
const SCALE={maj:[0,2,4,5,7,9,11],min:[0,2,3,5,7,8,10]};
const CHORD={I:[0,4,7],ii:[2,5,9],iii:[4,7,11],IV:[5,9,12],V:[7,11,14],V7:[7,11,14,17],vi:[9,12,16],
  i:[0,3,7],iv:[5,8,12],III:[3,7,10],VI:[8,12,15],VII:[10,14,17],bII:[1,5,8]};
// melody text: "3/1.5" = scale degree 3 for 1.5 beats; ' = octave up, , = octave down, # = sharpen; r = rest
const mel=s=>s.trim().split(/\s+/).map(t=>{const [n,d]=t.split('/');return{n,d:+d}});
const PIECES=[
  {name:'Dawn of Nations',mood:'peace',root:62,sc:'maj',bpm:80,m:4,lead:'horn',lead2:'flute',acc:'harp',
    A:{ch:'I vi IV V I vi ii V I iii IV I ii V I I',mel:mel(`3/1.5 2/.5 1/1 5,/1  6,/2 5,/1 3/1  4/1.5 3/.5 4/1 6/1  5/3 r/1
      3/1.5 2/.5 1/1 5,/1  1'/2 7/1 6/1  6/1 5/1 4/1 2/1  5/4
      5/1 1'/1.5 7/.5 6/1  5/2 3/2  4/1 6/1 1'/1 6/1  5/3 r/1  2/1 4/1 6/1 4/1  5/1 7,/1 2/1 5/1  3/2 2/1 1/1  1/3 r/1`)},
    B:{ch:'IV V iii vi ii V I I',mel:mel(`1'/2 6/1 4/1  2'/2 7/1 5/1  7/1.5 6/.5 5/1 3/1  6/3 r/1  4/1 6/1 2'/1 1'/1  7/2 5/2  1'/3 5/1  1'/4`)}},
  {name:'Quiet Harvest',mood:'peace',root:64,sc:'min',bpm:72,m:3,lead:'flute',lead2:'horn',acc:'harp',
    A:{ch:'i VII VI VII i iv VII III VI VII i i',mel:mel(`5/2 4/.5 3/.5  2/1 1/1 7,/1  1/2 3/1  2/3  5/1 6/1 7/1  1'/2 6/1  5/1.5 4/.5 2/1  3/3
      3/1 4/1 5/1  4/1 2/1 7,/1  1/3  r/3`)},
    B:{ch:'VI III VII i VI III iv V',mel:mel(`3'/2 1'/1  7/2 5/1  2'/1.5 1'/.5 7/1  1'/3  6/1 1'/1 3'/1  2'/2 7/1  6/1 4/1 1/1  2/2 7#,/1`)}},
  {name:'March to the Front',mood:'war',root:57,sc:'min',bpm:108,m:4,lead:'horn',lead2:'strings',acc:'march',
    A:{ch:'i i VI VII i i iv V VI III iv V i VII i i',mel:mel(`1/1.5 1/.5 5/1 5/1  6/1.5 5/.5 4/1 3/1  1/1.5 3/.5 6/1 5/1  4/3 r/1
      1/1.5 1/.5 5/1 1'/1  7/1.5 6/.5 5/2  4/1 6/1 1'/1 6/1  7#/3 r/1
      1'/2 7/1 6/1  5/2 3/2  4/1 6/1 4/1 1/1  2/1 7#,/1 2/1 5/1  1/4  2/2 4/2  3/1 2/1 1/1 7#,/1  1/3 r/1`)},
    B:{ch:'VI VII i i iv V i V',mel:mel(`3'/1 3'/1 1'/1 6/1  2'/1 2'/1 7/1 5/1  1'/2 5/2  1'/4  6/1 1'/1 6/1 4/1  7#/1 2'/1 7#/1 5/1  1'/3 r/1  7#/2 5/2`)}},
  {name:'Iron Tide',mood:'war',root:59,sc:'min',bpm:118,m:4,lead:'strings',lead2:'horn',acc:'march',
    A:{ch:'i iv i V i VI iv V',mel:mel(`5/.5 5/.5 5/.5 6/.5 5/1 3/1  4/.5 4/.5 4/.5 5/.5 4/1 1/1  3/1 5/1 1'/1 5/1  7#/2 5/2
      5/.5 5/.5 5/.5 6/.5 5/1 3/1  6/.5 6/.5 6/.5 5/.5 3/1 1/1  4/1 6/1 5/1 4/1  2/2 7#,/2`)},
    B:{ch:'VI VII III VI iv i bII V',mel:mel(`1'/2 6/2  2'/2 7/2  3'/1 2'/1 1'/1 7/1  6/4  4/1 6/1 1'/1 6/1  5/2 3/2  2/2 1/1 2/1  7#,/4`)}}];
// split each section's melody into bars
for(const P of PIECES)for(const s of ['A','B']){const S=P[s];S.ch=S.ch.split(' ');S.bars=S.ch.map(()=>[]);let b=0;
  for(const e of S.mel){const bar=Math.floor(b/P.m+1e-6);if(S.bars[bar])S.bars[bar].push({n:e.n,at:b-bar*P.m,d:e.d});b+=e.d}}
const FORM=['in','A','B','A2','out'];

/* ---- instruments (all into the music bus AU.m, which has the reverb) ---- */
function vib(o,t,d,rate,cents,delay){const C=AU.ctx,l=C.createOscillator(),g=C.createGain();l.frequency.value=rate;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(cents,t+delay+.4);l.connect(g);g.connect(o.detune);l.start(t);l.stop(t+d+.1)}
function strings(f,t,d,v,att=.35){const C=AU.ctx,g=C.createGain(),lp=C.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1500;lp.Q.value=.5;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(att,d*.4));g.gain.setValueAtTime(v,t+d*.85);g.gain.linearRampToValueAtTime(0,t+d+.25);lp.connect(g);g.connect(AU.m);
  for(const dt of [-9,0,8]){const o=C.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=dt;vib(o,t,d,5+Math.random(),6,.3);o.connect(lp);o.start(t);o.stop(t+d+.3)}}
function horn(f,t,d,v){const C=AU.ctx,g=C.createGain(),lp=C.createBiquadFilter(),o=C.createOscillator(),o2=C.createOscillator();o.type='sawtooth';o2.type='sine';o.frequency.value=f;o2.frequency.value=f;
  lp.type='lowpass';lp.Q.value=1.2;lp.frequency.setValueAtTime(500,t);lp.frequency.linearRampToValueAtTime(1900,t+.09);lp.frequency.linearRampToValueAtTime(1100,t+Math.max(.15,d*.7));
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.07);g.gain.setValueAtTime(v*.85,t+d*.8);g.gain.linearRampToValueAtTime(0,t+d+.12);
  vib(o,t,d,5.2,9,.35);o.connect(lp);o2.connect(lp);lp.connect(g);g.connect(AU.m);o.start(t);o2.start(t);o.stop(t+d+.2);o2.stop(t+d+.2)}
function flute(f,t,d,v){const C=AU.ctx,g=C.createGain(),o=C.createOscillator(),o2=C.createOscillator(),g2=C.createGain();o.type='triangle';o2.type='sine';o.frequency.value=f;o2.frequency.value=f*2;g2.gain.value=.25;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.06);g.gain.setValueAtTime(v*.9,t+d*.85);g.gain.linearRampToValueAtTime(0,t+d+.1);
  vib(o,t,d,5.5,12,.25);o.connect(g);o2.connect(g2);g2.connect(g);g.connect(AU.m);o.start(t);o2.start(t);o.stop(t+d+.15);o2.stop(t+d+.15);noise(t,.08,v*.35,AU.m,'bandpass',2400)}
function harp(f,t,v){const C=AU.ctx,g=C.createGain(),o=C.createOscillator(),o2=C.createOscillator();o.type='triangle';o2.type='sine';o.frequency.value=f;o2.frequency.value=f*3;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+1.4);const g2=C.createGain();g2.gain.value=.12;
  o.connect(g);o2.connect(g2);g2.connect(g);g.connect(AU.m);o.start(t);o2.start(t);o.stop(t+1.5);o2.stop(t+1.5)}
function cello(f,t,d,v){const C=AU.ctx,g=C.createGain(),lp=C.createBiquadFilter(),o=C.createOscillator();o.type='sawtooth';o.frequency.value=f;lp.type='lowpass';lp.frequency.value=420;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.12,d*.3));g.gain.setValueAtTime(v*.8,t+d*.8);g.gain.linearRampToValueAtTime(0,t+d+.08);o.connect(lp);lp.connect(g);g.connect(AU.m);o.start(t);o.stop(t+d+.1)}
function timp(f,t,v){const C=AU.ctx,g=C.createGain(),o=C.createOscillator();o.type='sine';o.frequency.setValueAtTime(f*1.6,t);o.frequency.exponentialRampToValueAtTime(f,t+.08);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+1.1);o.connect(g);g.connect(AU.m);o.start(t);o.stop(t+1.2);noise(t,.12,v*.35,AU.m,'lowpass',300)}
function snare(t,v){noise(t,.14,v,AU.m,'highpass',1800);noise(t,.06,v*.6,AU.m,'bandpass',220)}
function cymbal(t,d,v){const C=AU.ctx,s=C.createBufferSource(),f=C.createBiquadFilter(),g=C.createGain();s.buffer=AU.noise;s.loop=true;f.type='highpass';f.frequency.value=6000;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+d);g.gain.exponentialRampToValueAtTime(.0001,t+d+1.2);s.connect(f);f.connect(g);g.connect(AU.m);s.start(t);s.stop(t+d+1.3)}
const INST={horn,flute,strings:(f,t,d,v)=>strings(f,t,d,v*.55,.08)};

/* ---- arranging one bar ---- */
// keep the string chord close to the last one (smooth voice leading), inside a middle range
function voicing(pcs){const prev=MUS.voice||[55,60,64,67];return pcs.map((pc,i)=>{let best=0,bd=99;for(let m=48;m<=74;m++){if(((m-pc)%12+12)%12)continue;const d=Math.abs(m-(prev[i]??60));if(d<bd){bd=d;best=m}}return best}).sort((a,b)=>a-b)}
function noteOf(P,tok){const s=SCALE[P.sc];let o=0,sh=0;const dg=+tok[0];for(const c of tok.slice(1)){if(c==="'")o+=12;else if(c===',')o-=12;else if(c==='#')sh++}return P.root+MUS.key+s[(dg-1)%7]+o+sh}
function playBar(P,secName,bi,t){const S=P[secName==='B'?'B':'A'],spb=60/P.bpm,bd=spb*P.m,war=P.mood==='war';
  const name=secName==='in'?S.ch[bi%2]:secName==='out'?(P.sc==='min'?'i':'I'):S.ch[bi],ch=CHORD[name]||CHORD.I,root=P.root+MUS.key;
  // strings: the chord, held through the bar (the ending holds longer)
  const v=voicing(ch.map(x=>(root+x)%12));MUS.voice=v;const hold=secName==='out'?bd*2:bd*1.02;for(const m of v)strings(NOTE(m),t,hold,war?.016:.014);
  // bass
  const bass=root-24+ch[0]-(ch[0]>=7?12:0);
  if(war&&secName!=='in'&&secName!=='out'){for(let i=0;i<P.m*2;i++)cello(NOTE(bass+(i%4===2?12:0)),t+i*spb/2,spb/2*.8,i%2?.05:.08)}
  else{cello(NOTE(bass),t,secName==='out'?bd*2:(P.m===3?bd:bd/2),.075);if(P.m===4&&secName!=='out')cello(NOTE(bass+7),t+bd/2,bd/2,.06)}
  // accompaniment
  if(secName!=='out'){
    if(P.acc==='harp'&&secName!=='in'){const tones=[...ch,ch[0]+12,ch[1]+12,ch[2]+12],pat=P.m===3?[0,2,4,5,4,2]:[0,1,2,3,4,3,2,1];
      pat.forEach((k,i)=>harp(NOTE(root+tones[k]),t+i*spb/2,(i===0?.07:.045)))}
    if(war){timp(NOTE(root-24+ch[0]%12),t,.32);timp(NOTE(root-24+(ch[0]+7)%12),t+bd/2,.22);
      if(secName!=='in'){const acc=[.12,0,.05,.05,.09,0,.05,.07];for(let i=0;i<8;i++)if(acc[i])snare(t+i*spb/2,acc[i])}
      else for(let i=0;i<8;i++)snare(t+i*spb/2,.02+i*.012)}}
  // melody
  if(secName==='A'||secName==='B'||secName==='A2'){const lead=INST[secName==='A2'?P.lead2:P.lead];
    for(const e of S.bars[bi]||[]){if(e.n[0]==='r')continue;const m=noteOf(P,e.n)+(secName==='A2'&&P.lead2==='flute'?12:0);lead(NOTE(m),t+e.at*spb,e.d*spb*.97,war?.075:.065);
      if(secName==='A2')strings(NOTE(m-12),t+e.at*spb,e.d*spb,.012,.1)}}
  // a cymbal swell into the return of the main tune
  if(secName==='B'&&bi===S.ch.length-1)cymbal(t+bd*.4,bd*.6,.05);
  return secName==='out'?bd*2:bd}
function pickPiece(mood){const opts=PIECES.filter(p=>p.mood===mood&&p.name!==MUS.last);const P=opts[Math.floor(Math.random()*opts.length)]||PIECES.find(p=>p.mood===mood);
  MUS.p=P;MUS.last=P.name;MUS.sec=0;MUS.bar=0;MUS.key=[-2,0,0,2,3][Math.floor(Math.random()*5)];MUS.mood=mood}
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
