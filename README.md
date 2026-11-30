# Emberfall Vale — a survival game

A lone wanderer. Five nights. One small fire against the dark.

Gather wood, stone and berries by day. Build a campfire before dusk, raise a
shelter, light a torch. When night falls the gloomhounds hunt — firelight and
shelter keep them out, hunger keeps draining, and dawn is never guaranteed.
Survive five nights to see the dawn of the sixth day.

## How to play

- **WASD / arrow keys** — walk (or click anywhere to walk there)
- **E (hold)** — gather beside a tree (wood), a rock (stone) or a bush (berries)
- **1** — build a campfire (5 wood, 3 stone): its light holds the wolves back
- **2** — build a shelter (8 wood): wolves cannot reach you inside it
- **3** — light a torch (2 wood): a small circle of safety that travels with you
- **Q** — eat a berry (+hunger, +a little health)
- **F** — feed the campfire a wood while standing near it
- **P / Esc** — pause · **Space** — start / restart

Watch your health and hunger bars, the day clock, and the weather — some days
it rains. Trees, rocks and bushes regrow each dawn. The pack grows bolder
every night.

## Run it

```sh
node serve.ts   # then open http://localhost:8080/
```

No build step, no network requests: `game/index.html` and its ES modules are
the whole game. `?seed=N` fixes the vale's layout; `?shot=day|dusk|night|dawn`
stages a screenshot scene.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the vendored make.fun
library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
