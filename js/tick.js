'use strict';
/* ================= TICK =================
   dayTick = one in-game day (economy, politics, AI). Units move and fight continuously in simUnits (units.js). */
function dayTick(){G.day++;dailyEconomy();dailyTech();dailyPeople();queues();dailyDeals();dailyReps();autoNukes();staleOccupations();formerNations();autoSaveTick();dailyJust();autoStep();airStrikeStep();strandedShips();autoMerge();
  if(G.day%7===0){weeklyOpinions();aiJoinRequests();allyCalls();factionTick();puppetTick();tensionTick()}if(G.day%30===0)monthly();if(G.bordersDirty||G.day%15===0)recomputeBorders();
  for(const n of G.nations){if(!n.alive||n.id===G.player)continue;if((G.day+n.id)%7===0)aiTick(n);if((G.day+n.id)%(n.atWar?2:4)===0||(n.armyWar&&!n.atWar))aiArmies(n)}
  dailyEvents();for(const r of RES)G.mkt[r]+=(1-G.mkt[r])*.01}
