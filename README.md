# arteeess

A browser real-time strategy game in the style of Rise of Nations, played on a real world map
(3,656 states and provinces and 8,258 cities from Natural Earth).

## Play

- **Any device:** open the GitHub Pages link for this repository (Settings → Pages shows it once deployed).
- **On your PC:** open `index.html`, or run `pwsh tools/serve.ps1` and go to http://localhost:8765.

Saves live in each browser. To move a game between devices, use **Export** in the save menu
(a `.wosave` file) and **Import** it on the other device.

## Edit from any device

Open this repository in Claude Code (web, desktop or mobile app), make changes, and they are pushed
to `main`. Every push to `main` redeploys the playable page automatically
(`.github/workflows/pages.yml`).

## Layout

- `index.html` – entry point
- `js/` – game code (`units.js`, `ai.js`, `render.js`, `input.js`, `ui.js`, `actions.js`, `data.js`,
  `tiles.js`, `warui.js`, `peace.js`, `missiles.js`, `borders.js`, `politics.js`)
- `data/world.js` – generated map data (built by `tools/build-data.ps1`)
- `tools/` – `serve.ps1` (local server), `build-data.ps1` (map data builder)
