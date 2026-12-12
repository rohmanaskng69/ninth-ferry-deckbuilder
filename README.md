# ninth-ferry-deckbuilder

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/rohmanaskng69/ninth-ferry-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/rohmanaskng69/ninth-ferry-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**The Ninth Ferry** — a roguelike deckbuilder on black water. Eight rooms of
drowned things stand between your ferry and the far shore: draft cards (or
skip and stay lean), read every enemy intent before it lands, ride the Tide
gauge — Attacks raise it for +2 damage at high tide, Skills lower it for
+3 Block at low tide — collect relics, thin your deck at the toll-booth
market, and face Mother of Low Water, who ends the run one way or the other.

## Play it

Open `game/index.html` in a desktop browser — no build step, no network.
Mouse: click a card, then a foe; click rooms on the crossing chart.
Keyboard: `1`–`9` play cards / pick drafts, `E` or Enter ends the turn.
Add `?seed=N` to replay a run exactly; every shuffle, draft and map is
seeded, so the same seed is the same crossing.

## How it is built

- `game/src/cards.js` — the card catalogue as data; card text is generated
  from the same ops the engine executes, so text never lies about effects.
- `game/src/enemies.js` — drowned things with exact telegraphed intents.
- `game/src/map.js` — the branching crossing chart (fight / elite / shop /
  rest / event / boss).
- `game/src/engine.js` — pure run logic: zones (draw/hand/discard/exhaust),
  Tide, statuses, draft-with-skip, shop removal, relics — plus bot policies
  used to balance-test the game (intent-aware bot wins ~75% of runs, a
  random bot ~19%, measured over 600 seeded runs each).
- `game/src/render.js` — canvas rendering: parchment cards, intent pills,
  the night-water scene. `game/src/audio.js` — synthesized sound, no assets.
- `main.ts` — the make.fun hand-in program; copies `game/` and
  `screenshots/` to the output and writes `dossier.json`.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of this build (`?shot=1..4`
stages the same states a player reaches: elite combat, the chart, a draft,
the market). MIT licensed; all names, art and sounds are original.
