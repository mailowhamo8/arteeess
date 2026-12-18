'use strict';
/* ================= ICONS =================
   Simple drawn icons (24×24 SVG, white by default) used instead of emoji so the UI looks the same on every system.
   ico(name) gives inline SVG markup for HTML; icoImg(name,colour) gives a cached image for drawing on the canvas. */
const ICO={
  money:'<circle cx="12" cy="12" r="9"/><path d="M15 9.2c-.6-1-1.7-1.6-3-1.6-1.7 0-3 .9-3 2.1 0 2.8 6 1.4 6 4.3 0 1.2-1.3 2.1-3 2.1-1.4 0-2.6-.6-3.1-1.7M12 5.8v1.8M12 16.4v1.8"/>',
  down:'<path d="M3 4v16h18"/><path d="M6 8l4.5 4.5 3-3L20 16"/><path d="M20 11.5V16h-4.5"/>',
  scales:'<path d="M12 4v16M7.5 20h9M5 7.5h14M12 4.5l-7 3M12 4.5l7 3"/><path d="M5 7.5l-3 6.5h6zM19 7.5l-3 6.5h6z"/>',
  flame:'<path class="f" d="M12 2.5c.6 3.8 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4 2.3-5.7 1 1.6 1.2 2.6 2.6 3.2.6-3.2-.7-5.8.6-8.5z"/>',
  factory:'<path class="f" d="M2.5 21V10.5l5.5 3.3v-3.3l5.5 3.3v-3.3l5 3V3h3v18z"/>',
  barrel:'<path d="M6.5 3h11v18h-11zM6.5 8h11M6.5 16h11"/>',
  people:'<circle cx="9" cy="8" r="3.2"/><circle cx="17.2" cy="9" r="2.5"/><path d="M2.8 20.5c0-3.6 2.8-6.2 6.2-6.2s6.2 2.6 6.2 6.2M15.5 14.3c3.2-.2 5.7 2 5.7 5.2"/>',
  drop:'<path class="f" d="M12 2.8C9 7.8 6 11 6 14.6a6 6 0 0 0 12 0C18 11 15 7.8 12 2.8z"/>',
  flag:'<path d="M5.5 21.5V3.5"/><path class="f" d="M5.5 4h13l-2.5 4.2 2.5 4.3h-13z"/>',
  swords:'<path d="M4 4l11 11M4 4h3.5L18 14.5M14 18l4-4M15.5 16.5l4.5 4.5M20 4L9 15M20 4h-3.5L6 14.5M10 18l-4-4M8.5 16.5L4 21"/>',
  anchor:'<circle cx="12" cy="5" r="2.2"/><path d="M12 7.2V21M4.5 12.5a7.5 7.5 0 0 0 15 0M8 11h8"/>',
  ban:'<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
  chain:'<path d="M10 8.5H6a3.5 3.5 0 0 0 0 7h4M14 8.5h4a3.5 3.5 0 0 1 0 7h-4M8 12h8"/>',
  zzz:'<path d="M3.5 9.5h6l-6 7h6M13 4h5l-5 6h5M15 14.5h4.5l-4.5 5.5h4.5"/>',
  map:'<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5zM9 4v13.5M15 6.5V20"/>',
  warn:'<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 17.3v.6"/>',
  shake:'<path d="M2 11l4-4 4 1.5L13 6l3 1 2 0 4 4M6 7v7l5 5 2-1.5 2.5 1.5 2-2.5 1.5-1V10"/><path d="M11 13l3 3M13 11l3.5 3.5"/>',
  rad:'<circle class="f" cx="12" cy="12" r="1.8"/><path class="f" d="M12 9.2L8.3 2.8a9.5 9.5 0 0 1 7.4 0zM9.6 13.4l-7.4 0a9.5 9.5 0 0 1 3.7-6.4zM14.4 13.4l3.7 6.4a9.5 9.5 0 0 1-12.2 0l0 0 3.7-6.4z"/>',
  gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle cx="12" cy="12" r="6.6"/>',
  pick:'<path d="M3.5 20.5l10-10"/><path d="M8 5.5c4.5-2.5 9.5-1.5 12.5 3.5M12 4.5l7.5 7.5"/>',
  gem:'<path d="M6.5 3.5h11l4 5.5L12 20.5 2.5 9z"/><path d="M2.5 9h19M9.5 3.5L12 20.5M14.5 3.5L12 20.5"/>',
  nut:'<path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z"/><circle cx="12" cy="12" r="3.3"/>',
  ingot:'<path class="f" d="M2.5 18l3-7.5h13l3 7.5z"/><path d="M7.5 10.5l2-4h5l2 4"/>',
  can:'<path d="M7 5.5h10v14H7z"/><path d="M7 5.5c0-1.3 2.2-2 5-2s5 .7 5 2M7 10h10M7 15h10"/>',
  flask:'<path d="M9 3h6M10 3v6.5L4 20.5h16L14 9.5V3"/><path d="M7 15.5h10"/>',
  rock:'<path class="f" d="M3 18.5l2.5-7.5 5-4.5 6.5 2 4 6-2 4z"/>',
  coin:'<circle class="f" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5" style="stroke:#000;stroke-opacity:.35"/>',
  build:'<path d="M3 21h18M6 21V8.5l8-4.5v17M14 8.5h6.5M17.5 8.5v4"/>',
  dove:'<path class="f" d="M2.5 12.5c4 .2 6.5-2.8 8.3-7 .9 3 2 5.2 5 6.2l5.7-1.4-3.3 3.4c-1 4-5 7-11 7l-4-1 3-2.2c-2-1-3.3-2.8-3.7-5z"/>',
  wheat:'<path d="M12 21.5V7"/><path class="f" d="M12 7c-2-1-3-3-3-5 2 1 3 3 3 5zm0 0c2-1 3-3 3-5-2 1-3 3-3 5zM12 12.5c-2.2-.6-4.2-1-5.2-3.2 2.2 0 4.2 1 5.2 3.2zm0 0c2.2-.6 4.2-1 5.2-3.2-2.2 0-4.2 1-5.2 3.2zM12 17.5c-2.2-.6-4.2-1-5.2-3.2 2.2 0 4.2 1 5.2 3.2zm0 0c2.2-.6 4.2-1 5.2-3.2-2.2 0-4.2 1-5.2 3.2z"/>',
  medal:'<circle cx="12" cy="15" r="5.5"/><path d="M7.5 3l4.5 7 4.5-7"/><path class="f" d="M12 12.4l.8 1.7 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2z"/>',
  bulb:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.6 1 2.5h6c0-.9.2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
  shield:'<path d="M12 2.8l8 3v6.2c0 5-3.6 8.3-8 9.5-4.4-1.2-8-4.5-8-9.5V5.8z"/>',
  check:'<path d="M4 12.5l5 5L20 6.5"/>',
  cross:'<path d="M5 5l14 14M19 5L5 19"/>'};
const ICO_SVG=(name,col)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${col||'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${(ICO[name]||ICO.build).replace(/class="f"/g,`fill="${col||'currentColor'}" stroke-width="1"`)}</svg>`;
function ico(name,col){return ICO_SVG(name,col).replace('<svg ','<svg class="ico" ')}
const ICOIMG=new Map();
function icoImg(name,col='#fff'){const k=name+col;let im=ICOIMG.get(k);if(!im){im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(ICO_SVG(name,col));ICOIMG.set(k,im);im.onload=()=>{G.mapDirty=true}}return im}
// resource icon colour (oil's own colour is too dark to read)
const resCol=r=>r==='oil'?'#d8d8d8':RINFO[r].c||'#fff';
