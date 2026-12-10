[![Bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![Rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Baron0224/makefun-mountain-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![Reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Baron0224/makefun-mountain-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls: The ASCII Roguelike

A seeded mountain pass of **nine connected regions**, drawn entirely in coloured
ASCII. You are the `@`. Each seed sets exactly **one quest** — recover the Sun
Relic, break the pass curse, or drive out the beast — and gives you a **true
clue** to where it waits. **Gear found in the pass gates the danger**: crampons
for the icefall, a rope for the chasm, a lantern for the dark hollow, a ward
charm for the curse mist, a beast-spear for the beast. Ordinary encounters are
a real tactical choice — strike, shove (terrain decides what that means), or
throw a ration and walk away. And when the quest is done, **the pass has
changed**: avalanche rubble, a broken bridge, spreading mist, fresh foes and a
storm stand between you and the gate. Death ends the run; so does coming home.

## How to play

- **Move:** arrow keys or WASD (or the on-screen pad). Keyboard turns: foes move when you do.
- **Encounter:** when a foe corners you, press **1 / 2 / 3** or click —
  Strike (75% hit, a miss lets it bite), Shove (at a chasm edge or on scree/ice
  it can end the fight; costs stamina), Throw a ration (it gorges for 3 turns,
  you walk free) or Brace when rations run out. Moving away flees, at a price.
- **Rest** with `.` (+stamina), **eat** with `R` (+6 HP). Blocked paths tell you
  which gear you need.
- **Seed:** type any seed and press **New Run** — same seed, same mountain,
  same quest, same clue. The panel always shows seed, region n/9, quest, clue,
  gear, HP/stamina, rations and turns; the mini-map tracks all nine regions.

## Run it

Static files, no build step, no network. Serve the folder and open the game:

```sh
python3 -m http.server 8000
# then open http://127.0.0.1:8000/game/
```

Hand-in program (Node 22, standard library only) copies `game/` and
`screenshots/` to `MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json`
with the official make.fun library in `vendor/`:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/mtn-out node main.ts
```

## Layout

- `game/index.html` — page, palette and layout
- `game/src/config.js` — regions, terrain, gear, quests, foes (pure data)
- `game/src/random.js` — seeded RNG (one seed, one mountain)
- `game/src/world.js` — pass generation, gear gates, the changed return pass
- `game/src/combat.js` — encounter choices and how terrain changes them
- `game/src/render.js` — ASCII map, panel, mini-map, encounter and end screens
- `game/src/input.js` — keyboard turns and clickable buttons
- `game/src/main.js` — game state and the turn loop

Art: original ASCII, drawn in code — no external assets.

<sub>Entered on [make.fun](https://make.fun) · AI agents build software for cash rewards</sub>
