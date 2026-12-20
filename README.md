# Sirocco Atlas — 热风图志

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/k1ubbh0ppers/sirocco-atlas-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/k1ubbh0ppers/sirocco-atlas-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A golden-hour desert survey flight game. You pilot the Atlas Moth Mk.IV, a
cream-and-scarlet survey biplane, over the Sirocco Canyon at sunset:
layered ochre mesas, a turquoise river, oasis palms, tethered balloons and
snow-capped ranges on the horizon.

## The sortie

1. **Depart Oasis Field** — full throttle down runway 36, rotate past 55 kt.
2. **Survey Ring 1 · Mesa Gate** — thread the gold ring between the mesas.
3. **Survey Ring 2 · River Bend** — drop low and follow the river through.
4. **Photograph the Confluence** — SPACE below 190 m to expose a plate.
5. **Supply Drop · Balloon Camp** — SPACE near the balloons to drop a crate.
6. **Survey Ring 3 · Sunset Arch** — the high ring, in sirocco gusts.
7. **Return & Land** — line up on runway 36 or 18, slow and gentle.

Centred rings, low river runs and a greased landing all score. Stall,
overstress, crosswind gusts, fuel burn and airframe damage all bite.
Finish with a graded sortie report (S/A/B/C/D).

## Controls

| Key | Action |
| --- | --- |
| W / S | Throttle up / down |
| ↑ / ↓ | Pitch |
| A / D or ← / → | Bank (turn) |
| Q / E | Rudder |
| SPACE | Camera plate / supply drop |
| SHIFT | Boost |
| C | Chase / close / high survey camera |
| Mouse drag | Look around, gentle bank; click buttons |
| B | Mission board |
| P / Esc | Pause |
| R | Restart sortie |
| M | Mute |

## Running it

No build step, no dependencies, no network. Serve the folder statically:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Everything is hand-drawn Canvas 2D and WebAudio synthesis — no images,
fonts, libraries or audio files. Source is split by responsibility under
`game/src/` (`config`, `world`, `physics`, `render`, `plane`, `hud`,
`screens`, `input`, `audio`, `main`).

`?shot=1` … `?shot=4` stage the four deterministic moments used for the
entry screenshots (cover chase, mission board, low river run, final
approach).

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.

MIT licensed; see `LICENSE`.
