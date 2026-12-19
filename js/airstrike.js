'use strict';
/* ================= AUTO-ATTACK (air wings) =================
   Fighters and bombers set to auto-attack pick their own targets every day, within ~15° of where they are:
   - mode 'all' (units and cities), 'units' (enemy armies and fleets only) or 'cities' (enemy cities only),
     against every enemy or one country in the war (u.strike = {m, t}).
   - Bombers go for big enemy stacks, above all ones fighting our troops or sitting near our cities, and for enemy
     cities that matter: cities our troops are occupying (softening the defence), capitals, bases, silos, factories
     and large populations. They avoid anti-air guns and cities already in ruins.
   - Fighters hunt enemy bombers first, then other aircraft, then ground units. On 'cities' they escort our bombers to
     the cities they are hitting.
   - Wings spread out: a target already covered by other wings is worth less.
   - A wing that has lost 40% of its planes breaks off and rests for 20 days at a safe city away from the front
     (preferring military bases), then carries on by itself. Targets guarded by enemy fighters or AA count for less.
   A move or halt order takes a wing off auto-attack. */
const STRIKE_R=15;
const strikeFoe=(o,t,owner)=>owner!==o&&atWar(o,owner)&&(t==null||owner===t);
function strikeValid(o,u){const k=u.stk;if(!k||k[0]==='e')return false;const st=u.strike;
  if(k[0]==='c'){const c=G.cities[+k.slice(1)];return!!c&&strikeFoe(o,st.t,c.owner)&&(c.dmg||0)<85}
  const e=unitById(+k.slice(1));return!!e&&!e.dead&&strikeFoe(o,st.t,e.owner)}
function aaAround(o,x,y,r){let s=0;forNear(x,y,r*S,e=>{if(!e.dead&&e.t==='aa'&&atWar(o,e.owner)&&(e.x-x)**2+(e.y-y)**2<=(r*S)**2)s+=uB(e)});return s}
function figAround(o,x,y,r){let s=0;forNear(x,y,r*S,e=>{if(!e.dead&&e.t==='fig'&&atWar(o,e.owner)&&(e.x-x)**2+(e.y-y)**2<=(r*S)**2)s+=uB(e)});return s}
function cityStrikeVal(o,c){const b=c.b;let v=(1+c.upop/1e6)*(1+(b.base?1:0)+(b.silo?1.5:0)+.3*((b.civ||0)+(b.steel||0)+(b.elec||0)+(b.motor||0))+(b.port?.4:0));
  if(c.cp&&(c.cp.by===o||friendly(c.cp.by,o)))v*=3;if(nat(c.owner).capital===c.id)v*=2;return v*(1-(c.dmg||0)/100)}
function pickStrike(o,u,claims){const U=UNITS[u.t],st=u.strike,R=STRIKE_R*S,bomber=u.t==='bomb',fig=u.t==='fig',mine=nat(o);
  const cover=k=>1+(claims.get(k)||0)/Math.max(uB(u),.05),near=d2=>1+Math.sqrt(d2)/(3*S);
  let bu=null,bus=0,urgent=false;
  if(st.m!=='cities'||fig){forNear(u.x,u.y,R,e=>{if(e.dead||!strikeFoe(o,st.t,e.owner))return;const E=UNITS[e.t],v0=vsOf(U,ecls(e));if(!v0)return;if(bomber&&e.t==='aa')return;
      const d2=wrapD(e.x-u.x)**2+(e.y-u.y)**2;if(d2>R*R)return;
      // fighters out on 'cities' only go after aircraft (they are there to clear the sky for the bombers)
      if(fig&&st.m==='cities'&&!E.air)return;
      let v=v0*uB(e)*E.pw;if(fig&&e.t==='bomb')v*=4;else if(fig&&E.air)v*=2;
      const tgt=e.eng!=null?unitById(e.eng):null,hitsUs=!!tgt&&(tgt.owner===o||friendly(tgt.owner,o)),c=cityNear(e.x,e.y,2*S),byUs=!!c&&c.owner===o;
      if(hitsUs)v*=2.2;if(byUs)v*=1.6;if(bomber)v/=1+aaAround(o,e.x,e.y,1)*2+figAround(o,e.x,e.y,3)*1.2;
      v/=near(d2)*cover('u'+e.id);if(v>bus){bus=v;bu=e;urgent=hitsUs||byUs||d2<(3*S)**2}})}
  let bc=null,bcs=0;
  if(bomber&&st.m!=='units'){for(const c of G.cities){if(!strikeFoe(o,st.t,c.owner)||(c.dmg||0)>=85)continue;const d2=wrapD(c.x-u.x)**2+(c.y-u.y)**2;if(d2>R*R)continue;
      const v=cityStrikeVal(o,c)/(1+aaNear(nat(c.owner),c)*1.5+figAround(o,c.x,c.y,3)*1.2)/near(d2)/cover('c'+c.id);if(v>bcs){bcs=v;bc=c}}}
  // fighters on 'cities' escort our bombers to their targets when no enemy aircraft are about
  if(fig&&st.m==='cities'&&bu)return{k:'u'+bu.id,e:bu};
  if(fig&&st.m==='cities'){let best=null,bd=R*R;for(const w of G.units){if(w.dead||w.owner!==o||w.t!=='bomb'||!w.stk||w.stk[0]!=='c')continue;const c=G.cities[+w.stk.slice(1)];
      const d2=wrapD(c.x-u.x)**2+(c.y-u.y)**2;if(d2<bd){bd=d2;best=c}}return best?{k:'e'+best.id,c:best}:null}
  if(st.m==='units')return bu?{k:'u'+bu.id,e:bu}:null;
  if(st.m==='cities')return bc?{k:'c'+bc.id,c:bc}:null;
  // both: armies fighting our troops, threatening our cities or close by come first, otherwise the best city
  if(bu&&(urgent||!bc))return{k:'u'+bu.id,e:bu};return bc?{k:'c'+bc.id,c:bc}:bu?{k:'u'+bu.id,e:bu}:null}
// a wing that has lost 40% since it was last at full strength (out of combat) breaks off and rests for 20 days at a
// safe city of ours (no enemy unit within 3°), preferring military bases; then it carries on by itself
const foeNear=(o,x,y,r)=>{let f=false;forNear(x,y,r*S,e=>{if(!f&&!e.dead&&atWar(o,e.owner)&&(e.x-x)**2+(e.y-y)**2<=(r*S)**2)f=true});return f};
// fly somewhere without stopping to fight whatever is underneath (planes over a battle keep going)
function strikeFly(u,x,y){if(orderMove(u,x,y,true))u.force=true}
function safeBase(n,u){let h=null,bd=1e18;for(const c of n.cl){if(c.cp||foeNear(n.id,c.x,c.y,3))continue;const d=(wrapD(c.x-u.x)**2+(c.y-u.y)**2)*(c.b.base?.5:1);if(d<bd){bd=d;h=c}}return h}
function strikeRetreat(n,u){if(u.rest&&G.day<u.rest){// resting: if the enemy comes close, move to another safe city
    if(!u.path.length&&foeNear(n.id,u.x,u.y,3)){const h=safeBase(n,u);if(h)strikeFly(u,h.x,h.y)}return true}
  const calm=u.eng==null&&G.day-(u.flak??-99)>5;if(u.n0==null||calm&&!u.path.length)u.n0=u.n;if(u.n>=u.n0*.6)return false;
  const h=safeBase(n,u);u.n0=null;if(!h)return false;u.eng=null;strikeFly(u,h.x,h.y);u.rest=G.day+20;
  if(isHuman(u.owner)&&G.day-(G.sRet??-9)>2){pushP(u.owner);try{G.sRet=G.day;feed(`Battered ${UNITS[u.t].n.toLowerCase()} are breaking off to rest at ${esc(h.name)}.`,'warn',null,3000)}finally{popP()}}return true}
function airStrikeStep(){buildHash();const by=new Map();
  for(const u of G.units){if(u.dead||!u.strike||!UNITS[u.t].air)continue;if(!by.has(u.owner))by.set(u.owner,[]);by.get(u.owner).push(u)}
  for(const [o,list] of by){const n=nat(o);if(!n.atWar){for(const u of list)u.stk=null;continue}
    const claims=new Map();for(const u of list)if(u.stk&&strikeValid(o,u))claims.set(u.stk,(claims.get(u.stk)||0)+uB(u));
    for(const u of list){const st=u.strike;if(st.t!=null&&(!nat(st.t).alive||!atWar(o,st.t)))st.t=null;
      if(strikeRetreat(n,u)){if(u.stk)claims.set(u.stk,Math.max(0,(claims.get(u.stk)||0)-uB(u)));u.stk=null;continue}
      if(u.eng!=null)continue;
      // keep going for a target that is still worth it; chase a moving army
      if(u.stk&&u.stk[0]!=='e'&&strikeValid(o,u)){if(u.stk[0]==='u'){const e=unitById(+u.stk.slice(1)),l=u.path[u.path.length-1];if(!l||(l[0]-e.x)**2+(l[1]-e.y)**2>(1*S)**2)strikeFly(u,e.x,e.y)}
        if(u.path.length)continue}
      if(u.stk)claims.set(u.stk,Math.max(0,(claims.get(u.stk)||0)-uB(u)));
      const tg=pickStrike(o,u,claims);if(!tg){u.stk=null;continue}
      // already on station over that city: stay and keep bombing
      if(tg.c&&(tg.c.x-u.x)**2+(tg.c.y-u.y)**2<(.6*S)**2&&!u.path.length){u.stk=tg.k;claims.set(tg.k,(claims.get(tg.k)||0)+uB(u));continue}
      u.stk=tg.k;claims.set(tg.k,(claims.get(tg.k)||0)+uB(u));
      if(tg.c){const a=Math.atan2(u.y-tg.c.y,wrapD(u.x-tg.c.x));strikeFly(u,tg.c.x+Math.cos(a)*.35*S,tg.c.y+Math.sin(a)*.35*S)}else strikeFly(u,tg.e.x,tg.e.y)}}}

/* ---- unit bar ---- */
const STRIKE_M={all:'Units and cities',units:'Enemy units only',cities:'Enemy cities only'};
const strikeLabel=us=>{const a=us.filter(u=>UNITS[u.t].air);if(!a.length||!a.every(u=>u.strike))return'Auto-attack OFF';const m=a[0].strike.m,t=a[0].strike.t;
  if(!a.every(u=>u.strike.m===m&&u.strike.t===t))return'Auto-attack: mixed';return`Auto-attack: ${m==='all'?'all':m}${t!=null?' · '+esc(nat(t).name):''}`};
function strikeMenuHTML(us){const a=us.filter(u=>UNITS[u.t].air),en=[...new Set(G.wars.flatMap(w=>{const s=sideOf(w,G.player);return s?w[OS(s)]:[]}))].map(nat).filter(n=>n.alive);
  const cur=a.every(u=>u.strike)?a[0].strike:null,m=cur?cur.m:'all',on=(mm,t)=>a.every(u=>u.strike&&u.strike.m===mm&&u.strike.t===t);
  return`<div class="amenu"><div class="sec">Auto-attack: what to hit</div>${Object.entries(STRIKE_M).map(([k,l])=>`<div class="arow ${a.every(u=>u.strike&&u.strike.m===k)?'on':''}" data-act="astrikeset" data-v="${k}" data-t="${cur&&cur.t!=null?cur.t:''}"><b>${l}</b><small class="mut">${k==='all'?'armies fighting our troops first, then key cities':k==='units'?'armies and fleets; fighters hunt bombers first':'bombers hit key cities; fighters escort them'}</small></div>`).join('')}
  <div class="sec">Against</div><div class="arow ${cur&&cur.t==null?'on':''}" data-act="astrikeset" data-v="${m}" data-t=""><b>${ico('swords')} All enemies</b></div>
  ${en.length?en.map(n=>`<div class="arow ${on(m,n.id)?'on':''}" data-act="astrikeset" data-v="${m}" data-t="${n.id}">${flag(n,'sm')} <b>${esc(n.name)}</b></div>`).join(''):'<div class="mut" style="padding:4px 6px">We are not at war with anyone: they start once we are.</div>'}
  <div class="arow ${a.every(u=>!u.strike)?'on':''}" data-act="astrikeset" data-v="off"><b>${ico('cross')} Turn off</b></div></div>`}
function strikeAct(a,d){const us=selUnits().filter(u=>UNITS[u.t].air);
  if(a==='astrike'){G.strikeMenu=!G.strikeMenu;G.autoMenu=false;renderUnitBar();return}
  if(!us.length)return;
  if(d.v==='off'){for(const u of us){u.strike=null;u.stk=null}feed('Auto-attack off.','good',null,1500)}
  else{const t=d.t===''||d.t==null?null:+d.t;for(const u of us){u.strike={m:d.v,t};u.stk=null}
    feed(`${us.length} air wing${us.length>1?'s':''} on auto-attack: ${STRIKE_M[d.v].toLowerCase()}${t!=null?` of ${esc(nat(t).name)}`:''}.${nat(G.player).atWar?'':' They start once we are at war.'}`,'good',null,3000);
    if(nat(G.player).atWar)airStrikeStep()}
  G.strikeMenu=false;renderUnitBar()}
