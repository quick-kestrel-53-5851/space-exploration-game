# Cinder Survey — a rover expedition on the ash moon

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/quick-kestrel-53-5851/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/quick-kestrel-53-5851/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Drive a rover across a seeded volcanic ash moon. Survey six named sites —
Glass Crater, The Singing Vent, Old Lander Wreck, Ice Cavern, Obsidian Spire
and Ashfall Basin — and bring the rover home to the lander before the
6-sol window closes. Manage power (solar beacons and the lander recharge
it), hull (lava cracks burn through it), and the clock. Dust storms drift
across the moon and cut visibility.

## How to play

- **WASD / arrow keys** — drive the rover
- **Click the map** — set a waypoint; the rover drives itself there
- **Hold E** near a site — survey it (takes ~1.6 s)
- **Enter** — start the expedition · **R** — survey again after the end screen

Win by surveying all six sites and returning to the lander. Lose if the
hull or the power hits zero, or the 6 sols run out.

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network: `game/` is plain static files. `main.ts`
(Node 22) hands the entry in — it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun
library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, taken in a browser
at 1280×800: `1-start.jpg` (title vista), `2-play.jpg` (mid-expedition),
`3-end.jpg` (survey complete). The deterministic `?shot=` states that
produce them live in `game/src/shots.js`.

## Files

- `game/index.html` — the page; `game/src/main.js` — loop and states
- `game/src/moon.js` — seeded world generation (seed 20261204)
- `game/src/rover.js` — driving, power, hull, scanning, the sol clock
- `game/src/render.js` — terrain, rover, HUD, minimap, title and end
- `game/src/rng.js` — mulberry32 and value noise (no Math.random)
- `game/src/log.js` — the discovery log · `game/src/input.js` — keys/mouse
- `game/src/shots.js` — deterministic screenshot states
- `main.ts` — hand-in · `serve.ts` — local static server · `shots.json`

Made for the make.fun bounty
[best-space-exploration-game-20261204-1200](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
