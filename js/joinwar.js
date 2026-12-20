'use strict';
/* ================= JOINING OTHER NATIONS' WARS =================
   The player can ask to join either side of a war it is not in; that side's leader decides. AI nations can ask
   to join the player's wars. Both weigh friendship (opinion, alliance, faction, ideology), hostility towards the
   other side (opinion, tension, rivalry), how the war is going, strength, the asker's own wars and exhaustion. */

// Why `i` cannot fight on `side` of war w at all (null if it can)
function joinBlock(w,i,side){const n=nat(i),os=OS(side);if(sideOf(w,i))return'Already in this war';
  if(n.overlord>=0&&n.overlord!==leaderOf(w,side))return`As a puppet, ${esc(n.name)} follows its overlord`;
  for(const e of w[os]){if(friendly(i,e))return`Friendly with ${esc(nat(e).name)} (ally, faction, overlord or puppet)`}
  for(const f of w[side])if(atWar(i,f))return`At war with ${esc(nat(f).name)}`;
  return null}
// How keen nation `n` is to fight `foes` alongside `mates` in war w (positive = keen)
function warInterest(n,w,side){const os=OS(side),foe=leaderOf(w,os),mate=leaderOf(w,side),M=nat(mate);let hate=0,like=0;
  for(const e of w[os]){hate+=Math.max(-op(n.id,e),0)/110+tension(n.id,e)/160;like+=Math.max(op(n.id,e),0)/120}
  hate/=Math.sqrt(w[os].length);like/=Math.sqrt(w[os].length);
  const bond=(M.allies.has(n.id)?.25:0)+(M.faction>=0&&M.faction===n.faction?.2:0);
  // nobody goes to war against a country it has no quarrel with, unless bound by an alliance
  let s=hate-like+op(n.id,mate)/260+bond;if(hate<.15&&!bond)s-=.4;
  if(kin(n.ideo,nat(mate).ideo))s+=.08;if(kin(n.ideo,nat(foe).ideo))s-=.1;
  if([...n.nbrs].some(t=>w[os].includes(t)))s+=.08;               // a neighbour to gain land from (or to fear)
  const sc=warScore(w,side),mine=w[side].reduce((a,x)=>a+nat(x).str,0),theirs=w[os].reduce((a,x)=>a+nat(x).str,0);
  s+=sc*.3+(mine+n.str>theirs*1.2?.1:-.2);                        // bandwagon: nobody likes joining a losing side
  s-=(n.atWar?.3:0)+n.warEx/120+(n.stability<40?.15:0)+(n.ai?(1-n.ai.agg)*.15:0);
  return s}

/* ---- the player asks to join a side ---- */
function joinChance(w,side){const L=nat(leaderOf(w,side)),me=nat(G.player),os=OS(side);
  const b=joinBlock(w,G.player,side);if(b)return{p:0,why:b};
  let p=.1+op(L.id,G.player)/140+(L.allies.has(G.player)?.35:0)+(L.faction>=0&&L.faction===me.faction?.3:0)+(kin(L.ideo,me.ideo)?.07:0);
  // help is more welcome the worse the war is going for them and the stronger we are next to the enemy
  const sc=warScore(w,side),theirs=w[os].reduce((a,x)=>a+nat(x).str,0);p+=Math.max(0,-sc)*.5+Math.min(.25,me.str/Math.max(1,theirs)*.15);
  if(tension(L.id,G.player)>50)p-=.25;if(me.str>L.str*3&&op(L.id,G.player)<20)p-=.15;     // wary of a powerful partner it does not trust
  p=clamp(p,0,.97);const why=p>=.6?'They would welcome us':p>=.35?'They might accept':'They are unlikely to accept';return{p,why}}
function askToJoin(w,side){if(!w||!G.wars.includes(w))return;const L=nat(leaderOf(w,side)),os=OS(side);w.jask=w.jask||{};
  const k=side+G.player;if(G.day-(w.jask[k]??-999)<30)return feed(`We asked ${esc(L.name)} recently. Wait a month before asking again.`,'warn',null,3000);
  const {p,why}=joinChance(w,side);if(!p)return feed(why+'.','warn',null,3500);w.jask[k]=G.day;
  if(rnd()<p){joinSide(w,G.player,side);feed(`${flag(L,'sm')} <b>${esc(L.name)}</b> accepted: we joined <b>${esc(w.name)}</b> against ${esc(nat(leaderOf(w,os)).name)}.`,'good',null,6000);sfx('war')}
  else{addOp(L.id,G.player,-2);feed(`${flag(L,'sm')} <b>${esc(L.name)}</b> said no to our offer to join the war.`,'warn',null,4000)}
  renderBig()}
function joinSide(w,i,side){const os=OS(side);w[side].push(i);for(const e of w[os])addOp(e,i,-30);addOp(leaderOf(w,side),i,8);
  const n=nat(i);n.atWar=true;rebuildWarSet();G.bordersDirty=true;
  news(`${flag(n,'sm')} <b>${esc(n.name)}</b> joined <b>${esc(w.name)}</b> on the side of ${esc(nat(leaderOf(w,side)).name)}.`,[i,leaderOf(w,side)],'war')}
function joinHTML(w){if(sideOf(w,G.player)||G.player<0||nat(G.player).overlord>=0)return'';
  return['att','def'].map(sd=>{const L=nat(leaderOf(w,sd)),{p,why}=joinChance(w,sd);
    return btn(`Join ${esc(L.name)}'s side`,'','joinwar',w.id,`${p?'':'style="opacity:.5" '}data-v="${sd}" data-tip="${p?`${why} (about ${Math.round(p*100)}%).`:why}"`)}).join('')}

/* ---- AI nations ask to join the player's wars (checked weekly) ---- */
function aiJoinRequests(){for(const h of humans())inCtx(h,aiJoinRequests1)}
function aiJoinRequests1(){if(G.player<0)return;
  for(const w of G.wars){const side=sideOf(w,G.player);if(!side||G.day-w.start<5)continue;w.jreq=w.jreq||{};
    let best=null,bs=.42;
    for(const n of G.nations){if(!n.alive||n.rebel||isHuman(n.id)||G.day-(w.jreq[n.id]??-999)<120)continue;
      if(n.overlord===G.player||joinBlock(w,n.id,side))continue;
      const s=warInterest(n,w,side)+op(n.id,G.player)/300;if(s>bs){bs=s;best=n}}
    if(!best||rnd()>.35)continue;w.jreq[best.id]=G.day;if(!canAskPlayer(best.id,'joinwar'))continue;
    const n=best,foe=nat(leaderOf(w,OS(side)));
    ask(`${flag(n,'sm')} <b>${esc(n.name)}</b> asks to join our war against ${flag(foe,'sm')} <b>${esc(foe.name)}</b> (${esc(w.name)}).`,
      ()=>{if(!G.wars.includes(w)||joinBlock(w,n.id,side))return feed('It can no longer join that war.','warn',null,3000);joinSide(w,n.id,side);addOp(n.id,G.player,6);sfx('war')},
      ()=>addOp(n.id,G.player,-5),'warn');break}}

/* ---- allies call the player into wars they are already fighting (checked weekly) ----
   Allies, faction members and our overlord ask when they need help: the war is going badly, the enemy is
   stronger, or they are defending. Refusing a defensive call strains the friendship more than an offensive one. */
function allyCalls(){for(const h of humans())inCtx(h,allyCalls1)}
function allyCalls1(){if(G.player<0)return;const me=nat(G.player);
  for(const w of G.wars){if(sideOf(w,G.player)||G.day-w.start<3)continue;w.creq=w.creq||{};
    for(const side of ['att','def']){const os=OS(side);
      const callers=w[side].filter(i=>{const n=nat(i);return n.alive&&(me.allies.has(i)||(me.faction>=0&&n.faction===me.faction)||me.overlord===i)});if(!callers.length||joinBlock(w,G.player,side))continue;
      const n=nat(callers.includes(leaderOf(w,side))?leaderOf(w,side):callers[0]);if(G.day-(w.creq[n.id]??-999)<60)continue;
      const ours=w[side].reduce((a,x)=>a+nat(x).str,0),theirs=w[os].reduce((a,x)=>a+nat(x).str,0),def=w.def.includes(n.id);
      const need=Math.max(0,-warScore(w,side))*1.2+(theirs>ours?.3:0)+(def?.2:0)+(n.warEx>30?.15:0)+op(n.id,G.player)/300;
      if(need<.35||rnd()>.5)continue;w.creq[n.id]=G.day;if(!canAskPlayer(n.id,'callarms'))continue;
      const foe=nat(leaderOf(w,os)),why=warScore(w,side)<-.1?' The war is going badly for them.':theirs>ours?' The enemy is stronger.':'';
      ask(`${flag(n,'sm')} Our ${me.overlord===n.id?'overlord':me.allies.has(n.id)?'ally':'faction partner'} <b>${esc(n.name)}</b> asks us to join its war against ${flag(foe,'sm')} <b>${esc(foe.name)}</b> (${esc(w.name)}).${why}`,
        ()=>{if(!G.wars.includes(w)||sideOf(w,G.player))return;const b=joinBlock(w,G.player,side);if(b)return feed(b+'.','warn',null,3500);joinSide(w,G.player,side);addOp(n.id,G.player,10);sfx('war')},
        ()=>addOp(n.id,G.player,def?-12:-4),'war');return}}}
