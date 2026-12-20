# Project notes for Claude

Browser RTS modelled on Rise of Nations. Plain HTML/JS, no build step: `index.html` loads `data/world.js`
and the scripts in `js/`. Deployed to GitHub Pages from `main` by `.github/workflows/pages.yml`.
Push changes straight to `main` (no pull requests) unless the owner says otherwise.

Live game: https://mailowhamo8.github.io/arteeess/ (GitHub Pages, redeploys on every push to `main`).
This is where the owner plays, so check a change works before pushing it.
An older private Claude artifact copy exists (slug `409fc178-469c-47d5-b6bb-c5a438de6900`); it is not kept
up to date unless the owner asks.

## Owner's standing rules (do not undo these)

- Province outlines show only when the player is selecting provinces; otherwise draw full country borders only.
- City names are hidden on the map unless hovered or the city is a capital.
- One production job active per city: no unit while a building is in progress and vice versa, one unit at a time.
- No automatic capitulation. Only the war's declarer ends a war, by accepting an offer or by being force-peaced.
- Never end the player's wars on their behalf (e.g. through occupation).
- "Request separate peace" must not end the player's whole war with the other country.
- AI should avoid border gore when forcing peace or redrawing borders.
- AI releases of land are realistic and personality-driven; AI does not have to release land connected to it
  (e.g. Poland should not hand over Belarus unless its personality wants that).
- A nation ceases to exist once all its land is formally annexed (peace deal, Border Fix, release, etc.): its trades,
  sanctions (both ways), alliances, faction, puppets, tensions and nukes are wiped, but its cores remain so it can be
  released/returned. A nation that is only occupied during a war still exists until peace is signed.
- The player's puppets do not auto-join wars the player declares; the player calls them in (Call to arms, they always
  accept, no cooldown). They still auto-defend the player. AI overlords still bring their puppets.
- Peace deals: only the nation war was declared on can be made to give up land, plus other enemy-side members whose
  land was occupied or whose troops were fought in that war. Each member whose land is in a deal must agree to its share
  (a forced peace is imposed). AI-to-AI deals never take the player's land without asking, except by forced peace.
- Governments (js/data.js IDEO): five base ideologies plus in-between ones (Socialism, Liberalism, Constitutional
  Monarchy, Nationalism, Absolute Monarchy, Religious Democracy, State Socialism). fam = related base ideologies; use
  kin(a,b) for "same side" checks, isDem/isMon for democratic/royal systems, IDEO[k].base for per-ideology tables.
  Support is shared across all of them, so fixed thresholds are scaled by SUPK.
- Regime change war goal: no land is taken; the winner installs its ideology and the loser becomes its ally (money,
  resources, reparations and disarmament allowed). Cheaper justification and smaller opinion/stability costs.
- Formable nations (js/formables.js; historical empires, unions and alternate-history/proposed states, e.g. a US with
  extra stars): proclaimed by holding each required nation's original capital or having it as a
  puppet; once per world; required lands become cores and required puppets are folded in. The AI forms them too.
- Research (js/tech.js): an original tech tree in RoN's spirit (not a copy of RoN's techs): four branches, four
  tiers, prerequisites, one project at a time plus a queue of 4. Effects go through tf(n,key). Missile Silos need the
  Nuclear Weapons Programme tech. The AI researches too.
- Multiplayer (js/net.js, js/room.js, js/mp.js, js/lobby.js, js/chat.js; chat goes through the host, which relays it;
  nation panels show "Leader: AI" or the player name): WebRTC, host-authoritative star. Players join with a
  room code (handshake via free public MQTT brokers, AES-encrypted, no account) or copy-paste invite codes. If the
  direct WebRTC link fails (different home networks), room-code players are relayed through the brokers; tabs of one
  browser link over BroadcastChannel. No server of our own and no sign-up: keep it that way.
  No lobby slots: a max-players limit (up to every nation), then everyone picks on the normal start screen; the game
  begins when the host picks. Players (MP.pl) are separate from nations: anyone can switch nation mid-game
  (Settings > Switch nation, also in single-player, reopens the main nation-pick screen over the running world); a nation nobody leads is run by the AI. Friends can join a running
  game with the room code. The privacy notice is a one-line summary with expandable details.
  Public games: hosts can tick "List publicly" (announced every 5 s on an unencrypted shared MQTT topic, listed in
  the Join screen; treat every listing as untrusted text). Hosts can ban (per-browser id) and require approval to join.
  The host runs the whole simulation; guests send commands and get state deltas. Humans are `G.hum`; any nation
  not in it is AI-run, and a guest who drops is handed to the AI. Code meant only for human players must use
  `isHuman(id)` / `toP(id,fn)` / `inCtx(id,fn)` / `humans()`, never a bare `id===G.player` check (G.player is only
  the nation whose context is currently active). New UI-only actions go in LOCAL_ACTS in mp.js.
- Nukes: no radiation/fallout effect; use a destruction meter on cities. Missiles look like regular units with a nuke icon.
- Sound effects for key events are the owner's recorded samples in `sounds/` (mapped in SAMPLES in js/audio.js:
  building completed, war declared by/against/enemy, justification ready, event pop-up, faction joined, alerts,
  news pop-up, world news, peace treaty). Clicks, battles and missiles stay synthesised; music stays procedural.
- Game text: no em dashes, and plain simple words (about a 12-year-old's reading level). Keep the game terms
  consistent (Stability, Manpower, Justify, Annex, Puppet, Separate peace, Give in, Take Control, Occupy & Divide...).
- Music is the original built-in score in js/music.js (dark, serious written pieces in minor keys: two for peace, two for war; switches
  with the player's war state). Players can still load their own music files.
- UI uses drawn SVG icons (no emoji) and square corners, except city dots.

## Notes

- Unit stats, occupation, treaty, war-exhaustion and AI numbers are estimates, not checked against RoN.
- Save/province/city counts must stay stable so existing saves keep loading.
- Flags load from flagcdn.com (online only); there is a drawn/colour fallback offline.
- `data/world.js` is large; keep each file under GitHub's 100 MB push limit (25 MB for browser uploads).
