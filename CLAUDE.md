# Project notes for Claude

Browser RTS modelled on Rise of Nations. Plain HTML/JS, no build step: `index.html` loads `data/world.js`
and the scripts in `js/`. Deployed to GitHub Pages from `main` by `.github/workflows/pages.yml`.
Push changes straight to `main` (no pull requests) unless the owner says otherwise.

The owner also plays it as a private Claude artifact (slug `409fc178-469c-47d5-b6bb-c5a438de6900`,
https://claude.ai/artifact/8yqu3MSAHAp42CvddaA3FM). After changing game files, republish the changed files to it
with publish_files (index.html, css/, data/, js/ at the same paths). Inside that page, remote images (flags) and
file downloads (save export) are blocked by the sandbox.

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
- Nukes: no radiation/fallout effect; use a destruction meter on cities. Missiles look like regular units with a nuke icon.
- UI uses drawn SVG icons (no emoji) and square corners, except city dots.

## Notes

- Unit stats, occupation, treaty, war-exhaustion and AI numbers are estimates, not checked against RoN.
- Save/province/city counts must stay stable so existing saves keep loading.
- Flags load from flagcdn.com (online only); there is a drawn/colour fallback offline.
- `data/world.js` is large; keep each file under GitHub's 100 MB push limit (25 MB for browser uploads).
