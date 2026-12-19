'use strict';
/* ================= LOOP / BOOT =================
   SPEEDS = real milliseconds per in-game day for speeds 1..5. Units simulate every frame in fractions of a day;
   the daily economy/AI tick runs whenever a whole day has passed. */
const SPEEDS=[0,1500,800,400,200,90];
let last=performance.now(),lastUI=0;
function simStep(dt){if(G.started&&!G.paused&&(!G.modalOpen||MP.role)){const dd=Math.min(.6,dt/SPEEDS[G.speed]),steps=Math.max(1,Math.ceil(dd/.12));
    for(let i=0;i<steps;i++){simUnits(dd/steps);G.t+=dd/steps}
    let k=0;while(G.t>=G.day+1&&k<2){dayTick();k++}if(G.t>G.day+1.5)G.t=G.day+1}}
function loop(t){const dt=Math.min(250,t-last);last=t;
  if(MP.role==='guest')mpGuestFrame(dt);else simStep(dt);
  if(G.cities.length){if(G.mapDirty||(G.camT&&t-G.camT>120))renderMapLayer();drawFrame()}
  if(G.started&&t-lastUI>400){lastUI=t;updateTop();renderWarTray();renderAlerts();if(!mouseDown&&!G.modalOpen){if(G.leftMode&&t%1200<400)renderLeft();if(G.bigTab&&!NOREF.includes(G.bigTab)&&t%1200<400)renderBig();renderUnitBar()}}
  requestAnimationFrame(loop)}
async function boot(){resize();try{
  if(typeof WDATA==='undefined')throw new Error('data/world.js is missing — run tools/build-data.ps1');
  setLoad('Building provinces, borders and economies…',50);await idle();initWorld();dailyEconomy();
  setLoad('Ready',100);await idle();centerOn(180*S+150,90*S-450,.45);showStart();requestAnimationFrame(loop)}
  catch(e){console.error(e);setLoad('Error: '+e.message,100)}}
/* A hidden tab gets no animation frames and slowed timers, which would freeze a multiplayer host (and every guest
   with it) whenever the host switches tab or minimises. A worker's timer is not slowed, so it keeps the host's
   simulation and state broadcasts running while the tab is hidden. Single-player is unaffected (it pauses as before). */
try{const w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'],{type:'text/javascript'})));
  w.onmessage=()=>{if(!document.hidden||MP.role!=='host')return;const t=performance.now();simStep(Math.min(250,t-last));last=t;mpHostClock(t)}}
catch(e){console.warn('No background clock',e)}
boot();
