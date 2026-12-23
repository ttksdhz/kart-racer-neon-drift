[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ttksdhz/kart-racer-neon-drift/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ttksdhz/kart-racer-neon-drift/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

# Neon Drift Karts

An original 2D top-down kart racer, built for the make.fun "best kart racer game" bounty. No external libraries, no network requests — a single self-contained HTML5 canvas game.

**Race:** 3 laps around the Neon Drift Circuit against 3 AI opponents (Nova, Bolt, Pip), starting 3rd on the grid. **Items:** drive through `?` boxes to pick up a boost, a homing missile, or an oil slick. **Drift:** hold SPACE while turning to charge a drift boost, release for a burst. **Shortcut:** an amber dashed road cuts the top-left hairpin — find it, and the lap is yours.

## Controls

| Key | Action |
| --- | --- |
| ↑ ↓ ← → / WASD | Drive / brake / reverse / steer |
| SPACE (hold while turning) | Drift — release for a boost |
| E | Use held item |
| ENTER | Start race |
| R | Race again after the finish |

## How to run

Serve `game/` with any static HTTP server and open `game/index.html` in a desktop browser:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Or with Node: `npx serve game` / `node serve.ts` if present.

## Screenshots

`?shot=start` shows the title screen and starting grid, `?shot=play` a mid-race moment, `?shot=end` the results screen.

## Layout

- `game/index.html` — page shell, loads the game
- `game/src/main.js` — bootstrap, input, game loop, screenshot staging
- `game/src/race.js` — race state machine, laps, positions, results
- `game/src/track.js` — circuit geometry, road test, lap progress, shortcut
- `game/src/kart.js` — kart physics, drift, spin-outs, AI driving
- `game/src/items.js` — item boxes, homing missiles, oil slicks
- `game/src/render.js` — all drawing: track, karts, HUD, minimap, screens
- `game/src/sound.js` — tiny WebAudio synth (engine, pickup, boost)
- `main.ts` — the make.fun entry program: copies `game/` + `screenshots/` to the output dir and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).
