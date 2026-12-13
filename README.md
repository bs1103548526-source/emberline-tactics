# Emberline Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bs1103548526-source/emberline-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bs1103548526-source/emberline-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics campaign in the browser: four heroes, three maps, one
lantern-lit war against the ash. Units act in initiative turn order — move
on blue tiles with a path preview, then strike a red target after reading
the damage forecast (damage, hit %, crit, counterattack, and *why*).

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts        # http://localhost:8080
```

No build step, no network requests, no image or audio files: plain HTML,
CSS and ES modules under `game/`, every unit painted on canvas and every
sound synthesized with WebAudio. Mouse, or WASD/arrows + Enter; 1–3 pick an
ability, E ends the turn, Tab inspects the next hero, M mutes.

## What's inside

- **Initiative turn order** — heroes and foes interleave by speed in the
  top bar; the active unit is ringed in gold, spent units dim
- **Four classes, twelve abilities** — Blade (dash, whirlwind), Archer
  (piercing shot, Hunter's Mark), Mage (burn, Cinder Nova splash, slow),
  Cleric (heal, shield, smite-the-burning); combos are the point
- **Terrain that changes the plan** — pinewood cover (-25 hit), high rock
  (+1 range, +2 damage), a river with one bridge, walls that block shots,
  lantern shrines that heal, ember beds that burn
- **Honest forecasts** — every attack shows damage, hit, crit, the
  counterattack you will eat, and the reasons (cover, flank, mark, height);
  misses explain themselves in the combat log
- **An enemy that thinks** — it pathfinds, focuses your wounded, hunts the
  cleric and mage, takes cover and high ground, avoids embers, and saves
  its splash for when it catches two heroes
- **A campaign that ends** — three maps (bridge, pinewood ambush, the
  Lantern Warden boss), a boon draft between maps, heroes who carry wounds
  forward, and a star rating at the end; `?seed=yourword` replays the dice

## Layout

- `game/src/data.js` — classes, abilities, terrain, the three maps, boons
- `game/src/board.js` — Dijkstra movement, line of sight, ranges, flanking
- `game/src/combat.js` — the forecast maths the player reads before striking
- `game/src/ai.js` — enemy planning: focus fire, cover, splash discipline
- `game/src/render.js` — terrain, unit silhouettes, overlays, panels, screens
- `game/src/main.js` — state, turn flow, input, animation, screenshot staging
- `game/src/audio.js` — synthesized WebAudio effects, no audio files
- `game/src/rng.js` — seeded randomness
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`

MIT licensed. Built for the make.fun turn-based tactics game bounty.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
