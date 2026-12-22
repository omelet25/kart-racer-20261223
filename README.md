# kart-racer-20261223

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/omelet25/kart-racer-20261223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/omelet25/kart-racer-20261223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Verdant Glasshouse Karting is a pseudo-3D kart racer set in a botanical glasshouse: 9 circuits across 3 cups, a 12-racer grid, 9 garden items weighted by race position, and 3 laps per race. Hold a drift through corners to charge a three-tier boost, and drift through Bloom Gates to charge it faster. Cup races, single races and time trials all run offline from static files in a desktop browser, with keyboard and mouse controls and synthesised sound.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. Drive with the arrow keys or WASD (or hold the mouse), drift with Shift plus steering, and use items with Space or right-click. The hand-in entry point is `main.ts` (Node 22), which copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
