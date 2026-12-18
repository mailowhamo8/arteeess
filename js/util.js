'use strict';
/* ================= UTIL =================
   Small helpers shared by every other file. */
const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const fmt=n=>{if(!isFinite(n))return'0';const a=Math.abs(n),s=n<0?'-':'';return s+(a>=1e9?(a/1e9).toFixed(2)+'B':a>=1e6?(a/1e6).toFixed(2)+'M':a>=1e4?(a/1e3).toFixed(1)+'K':a>=100?Math.round(a):a>=10?a.toFixed(1):a.toFixed(2))};

// Seeded RNG so the starting world is the same every time
let SEED=20260101;
function rnd(){SEED|=0;SEED=SEED+0x6D2B79F5|0;let t=Math.imul(SEED^SEED>>>15,1|SEED);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const rr=(a,b)=>a+rnd()*(b-a),pick=a=>a[Math.floor(rnd()*a.length)];

// Read a GeoJSON property regardless of key case
const P=(p,k)=>p[k]??p[k.toLowerCase()]??p[k.toUpperCase()];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

const S=10;          // map scale: pixels per degree
const K_INC=0.004;   // city economy -> daily income
const HC=document.createElement('canvas').getContext('2d'); // hit-testing context
