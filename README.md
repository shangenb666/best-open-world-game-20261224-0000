# best-open-world-game-20261224-0000

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/shangenb666/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/shangenb666/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# FOLDCOAST

**Fold a seam and the far shore comes to your feet — but the last fold unfolds behind you. The road home is never the road out.**

An open world on a paper coast: you are the post rider of a map that folds.
Sixteen crease seams join far-apart corners of the coast, but only one fold
can stay open at a time, so every shortcut you take moves the shortcut.
Cross on foot or by post trike, ring the harbor bell to scatter the foxes
that snatch at your parcels, row the river where there is no bridge, and
deliver twelve named parcels — a jar of harbor bells, one very patient
turtle, the last tram ticket, framed — against par, for stamps.

## The coast, counted

- **12 named regions** (Saltmarsh Reach to Night Market Flats), each tinted
  on the paper map, creases dashed between them
- **24 named landmarks**, from the giant Paper Crane you navigate by to the
  Bell Lighthouse, the Hollow Oak and the Night Market
- **16 fold seams** — the rule-changing mechanic: folding one unfolds the last
- **64 hidden paper cranes** to find, **12 deliveries** against par,
  **18 named neighbours** who wave when the bell rings
- **8 tools**, all wired: Fold (F), post trike (E), route pin (click),
  coast map (M), kite-sprint (Shift), harbor bell (B), lantern (L),
  rowboat (R). N mutes the synthesized sound.
- A live route line that re-plans through the best fold, a minimap and a
  full unfolded map, quantified decision cards at every crease post
  ("Bell Lighthouse: 1.68 km → 550 m, saves 1.13 km, 67% shorter"), a day
  cycle with dusk, thorn patches, a river with two bridges, and foxes.

Screenshots in `screenshots/` are real renders of the game's own code
(`?shot=cover|fold|map|harbor` staged scenes): the Paper Crane cover with
fold decision cards, the fold itself at the Harbor crease, the unfolded
coast map, and dusk at the Harbor of Bells with the lantern lit.

## Play it

Open `game/index.html` in a desktop browser (no network, no build step), or:

```sh
node serve.ts          # then open http://localhost:8080
```

WASD / arrows move, E picks up, delivers and mounts the trike, F folds the
nearest seam, click drops a route pin, M opens the coast map.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library. Node 22, standard
library only; the game is plain HTML/CSS/JS under `game/`.
