# BLADE & PETAL — Ronin vs Oni Brute

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/akuraposo/fighting-game-2p-ronin/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/akuraposo/fighting-game-2p-ronin/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A complete, original two-player fighting game that runs offline in a desktop
browser from its own static files. **Ronin** (katana — fast, long reach, can
parry) duels **Oni Brute** (kanabo — slow, heavy, armoured) in a moonlit temple
while sakura petals fall. **A perfectly-timed parry turns the round around.**

## How to play

Serve `game/` with any static server, or run `node serve.ts` and open
http://localhost:8080. No network request is made at runtime; all art is
procedural canvas drawing and all sound is synthesised with Web Audio.

| | Ronin — Player 1 | Oni Brute — Player 2 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Light (short, fast) | F — Quick Cut | , — Club Jab |
| Medium (longer reach) | G — Iaido Slash | . — Overhead Smash |
| Special (long range, cooldown) | H — Moon Crescent | / — Quake Slam |

- **Enter** — 2 players · **1** — you are Ronin vs CPU · **2** — you are Oni vs CPU
- Best of 3 rounds, 60 seconds a round, first to 2 round wins.
- **Parry:** block within 0.12s of a hit landing — no damage, your rival is
  staggered for a counter. Blocking builds **posture**; a full posture meter
  breaks your guard.
- **Depth:** every move has a distinct reach, startup and recovery; Ronin's
  speed and range against Oni's armour and heavy damage is a match-up you
  can learn. Hits freeze the action for a frame (hitstop) and burst into
  sparks; heavy hits shake the screen.

## Structure

- `game/src/1-fighter.js` — the two fighters: stats, physics, procedural art
- `game/src/2-combat.js` — moves, hit detection, parry / posture, sparks, projectiles
- `game/src/3-stage.js` — the moonlit temple stage, torii gate, falling petals
- `game/src/4-hud.js` — health bars, timer, round pips, banners, menu, KO screen
- `game/src/5-ai.js` — the demo / CPU brain: spacing, blocking, punishes
- `game/src/6-main.js` — game loop, input, match flow, screenshot & self-test hooks
- `game/src/7-sound.js` — synthesised sound effects (Web Audio, no files)
- `game/src/8-shots.js` — deterministic screenshot scenes (`?shot=play|parry|end|start`)

Screenshots in `screenshots/` are real renders of the game's own code, taken
in headless Chromium (see `shots.json` for the exact URLs).

## Entry

Built for the make.fun bounty
[best-two-player-fighting-game-20261129-1200](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).
`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored `vendor/makefun-game.ts`.
