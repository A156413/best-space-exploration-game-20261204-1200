# best-space-exploration-game-20261204-1200

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/A156413/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/A156413/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Kestrel's Reach

An original space exploration game for the make.fun competition
**best-space-exploration-game-20261204-1200**. It runs offline in a desktop
browser from static files — no libraries, no network requests, no build step.

You are the survey skiff Kestrel, alone in the Ember Reach, a star system
nobody has mapped. Scan all six worlds, mine the asteroid belt, and bring the
Reach home — before your fuel runs out.

## The Reach

Six worlds orbit the star Emberheart, each with its own resources and story:

| World | Kind | Resource |
| --- | --- | --- |
| Cinder | Scorched rock | Ferric Ore |
| Thalassa | Ocean world | Water Ice |
| Rustfall | Desert dunes | Rare Metals |
| Glacies | Ice giant | Helium Ice |
| Verdania | Garden world | Biosamples |
| The Hollow | Dead precursor station | Precursor Relic |

Waystation Kestrel, trailing Thalassa, is the only place to sell cargo,
refuel and repair. Fuel is the decision: every burn spends it, and the
station is the only place to buy more. Run dry far from help and a rescue tug
will tow you back — for 200 points.

## How to play

Open http://localhost:8080 in a desktop browser and click (or press Enter) to
launch.

| Key / Mouse | Action |
| --- | --- |
| W / ↑ | Thrust (uses fuel) |
| A D / ← → | Steer |
| S / ↓ | Retro burn — brake |
| Mouse click | Autopilot to a point; click a planet to fly there and scan it |
| E | Scan a planet in range (drifting into range starts the scan too) |
| SPACE (hold) | Mine a belt rock in range |
| F | Dock at the Waystation: sell cargo, refuel, repair — or call a rescue tug when adrift |
| P | Pause |
| H | Help |
| M | Mute |
| R | Fly again after the contract ends |

Survey all six worlds to complete the contract and win. The HUD shows fuel,
hull, cargo, credits and the mission clock; the system map tracks every world;
the discovery log records each find with its sol stamp.

## Run it locally

```sh
node serve.ts
# open http://localhost:8080
```

## Hand it in

`main.ts` is the make.fun hand-in program: it copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
vendored make.fun library.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
