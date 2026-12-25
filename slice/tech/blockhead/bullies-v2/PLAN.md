# Bullies v2: the plan everyone builds to

Goal: ONE definitive version each of the **saw**, the **bomb** and the **walker**: the best ideas of the original game and of the four scenes, real joints, finished from every side, in the hero's quality (`studies/hero-v2`), standing together in one gray room and moving with the original's moves.

**Owner's words.** The scene versions are janky in play "because their parts were placed just to make them look good for the scene. But the reference images had some good ideas." Look at "the scuff marks and the materials on each one, where we put the joints, how sharp we make their blades". "The guy with the buzzsaws, I really like the little comic-like swishes. We need to keep that idea." "Keep all the good ideas for each of those 3 models, including the original gameplay." "All the little details, all the little scuff marks, all the beautiful PBR stuff."

**Settled, do not redesign:** colors (red, blue, yellow, black, brass), the faces, the silhouettes. Pictures: `assets/requests/bully-sheets/v1/bully-*.png` are the look; `audit/*.md` says which version did each thing best (its sheets: scratchpad `audit/*.jpg`).
World rule: own toy world, hard cast and machined surfaces, no humans, no giant household objects.

**Done when**, for each bully: (1) beside his bully sheet he holds up from front, side, back, above and in close-up; (2) every joint turns about a real axis, nothing floats, gaps or cuts in through his whole range of motion; (3) soles are flat on y = 0 and planted feet do not slide; (4) every state of the original plays with its timing and character; (5) no picture files, no page errors.

## Units and space
1 unit = 0.43 m (`SCALE`, same as the hero, who is about 4 units tall). y up from the soles, he faces +z, his left is +x. Sizes follow the ORIGINAL GAME (so hit shapes and anchors fit): total height of the original in metres / 0.43. Measures from the bully sheet are fractions of that height.

## Files and owners (edit only your own; no commits, the lead commits)
| Owner | Files | Gives |
|---|---|---|
| lead | `rig.js`, `kit/solid.js`, `skin/fields.js`, `skin/bake.js`, `build.mjs`, `views.cjs`, `bench/stage.js`, `main.js`, `page.html`, this plan | foundation and assembly |
| paint | `skin/enamel.js`, `skin/metal.js`, `skin/material.js`, `skin/marks.js`, `bench/paint.js` | enamel, bare metals, brass, wear, live detail, placed scars |
| face | `kit/face.js`, `kit/hardware.js`, `bench/face.js` | faces with every mood; screws, bolts, nuts, hinge pins, wind-up key |
| fx | `fx/*`, `bench/fx.js` | swishes, sparks, beams, smoke, pops, rocket |
| saw | `saw/*`, `bench/saw.js` | model + acting |
| bomb | `bomb/*`, `bench/bomb.js` | model + acting |
| walker | `walker/*`, `bench/walker.js` | model + acting |

Need a change in a file that is not yours: message its owner's name is not possible; write it in your report and work around it.

## Modelling contract
`model.js` exports `makeModel()` → `{ nodes, parts, marks?, face?, ...anything acting needs }`.
- `nodes`: list for `rig.js`, parents first: `{ name, parent, at, turn, shade }`. A node's origin IS its joint: put it on the hinge line. Parts that never move against each other share a `shade` name (their corner shadows fall on each other).
- `parts`: from `kit/solid.js`: `const b = new Board(); b.box(...); parts.push(b.take(node, kind, name))`. Kinds: `red blue yellow black` (painted cast metal; black is satin black, also soles), `steel chrome brass`, `ink` (cut-outs), `dark` (holes). Turned metal passes `axis` so its brushing runs round.
- Finished meshes with their own shader (face, lamps, flames): `{ node, mesh, name }`.
- Model real relief where silhouette or highlight shows it: bevels, panel seams, lips, recesses, slots. Fine wear is paint: list placed marks in your folder's `marks.js` as `marks()` using `skin/marks.js`.
- Bevels small and crisp against size: cast blocks .03 to .06 units.
- Budget: saw and bomb 25k triangles, walker 35k. Under 45 draws each.

## Acting contract: a drop-in for the game
`acting.js` exports `makeActing(me)` → `{ pose(state), tick(dt, camera) }`; `me` = model + rig (`me.joints[name]`, `me.meshes`, `me.face`).
`state` is exactly what the game hands its actors (`game/src/view/bullies.js:52`, `game/src/actors/actor.js` `pose()`): `{ time, phase, p (0..1), move (0..1), flash, mode, yaw, enraged, locked, reduce, extra }`. Port the original's `animate` for your bully AND what `makeRig` adds for everybody (reaction faces, blink, squash of a hit, `kit/feel.js`, `kit/body.js` aloft/tumble/wear, `kit/blend.js`): import those game modules where they work on plain Object3Ds, else port. Then make it better: weight, follow-through, small secondary motion (spring wobble of key, fuse, plates, lamps), feet that stay planted. `pose` must work for any `time`, with no hidden order of calls; springs live in `tick` and must survive dt 0..0.1. `reduce` shrinks motion.
Effects are requested, not made: `me.fx?.emit(name, {...})` and continuous values in `me.live = { spin, power: [..], burn, ... }`; the fx owner reads them (names in `fx/README.md`).

## Checking your own work
`node build.mjs saw` then `ROUGH=1 node views.cjs saw out.png 500 500 "go.set({yaw:.6,far:7})" ...` (plain paint, fast); without ROUGH with `SIZE=1024` for the baked skin. `go.act({phase:'wind',p:.5})`, `go.run(1/60)`. Sheets go in the scratchpad `/tmp/claude-0/s/031349650890/scratchpad/bv2/<owner>/`. LOOK at every picture, beside a crop of the bully sheet at the same size and angle; look at strips of motion (8 frames) for every state. Seven of us share 4 cores with software graphics: one browser at a time, 1024 sheets, commands under a minute, close browsers. Another owner's file may be half-edited: if a build breaks outside your files, wait a minute and retry; never repair it.

## Report
At most 25 lines: what is done against "Done when", pictures (paths), what is missing or unsure, requests to other owners.
