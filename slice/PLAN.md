# The slice: one plan for everybody

> **The slice is finished and merged. The plan for the whole game is [GAME.md](GAME.md), the state of things is [NEXT.md](NEXT.md).**

**Goal:** a polished vertical slice of Airborne in 3D that makes people laugh and then lean in. About two and a half minutes: title, four waves with quiet moments between them, a finale, results, again. Desktop with mouse and keyboard.

**Not now:** phones, touch, accessibility work, more levels. The old 2D game in `src/` stays as it is.

![The cast](../art/slice-v1/refs/cast.jpg)

## The game in five lines

You are the **intruder**: huge, greedy, nose like an anteater's. You have broken into the home of a small, furious, very brave people, and they throw everything they have at you through a cone of space in front of you.
- **Acid** (hold left mouse) for the air. It cuts their dandelion seeds. It runs dry.
- **Goop** (hold and let go right mouse or Space) for the ground. You see the lump travel down the nose. It splashes and slows.
- **Vacuum** (hold F) for the small ones up close. They fly up your nose, you see them go by in the windows, and each one refills your acid.

## Settled by the owner

![The gray box with everybody in it](../art/slice-v1/refs/graybox-play.png)

- The camera over the shoulder and the **wide cone**, 115 degrees: `CAMERA` and `HALF` in `src/core/config.js`. The nose must stay visible wherever it points.
- The cast in [cast.jpg](../art/slice-v1/refs/cast.jpg), one bold color each. Everything around them is purple.
- The [intruder](../art/slice-v1/refs/intruder.jpg) with holes in its nose through which you see what is inside.
- [Flying beasts carrying a bomb](../art/slice-v1/refs/dragon.jpg).
- Handmade stop-motion puppets with real PBR materials, texture, wear and grime. Not plastic toys, not people.
- The quality bar and the pipeline of **Blockhead Bullies'** approved hero and three bullies.
- Performance matters. Up to 48 enemies are on stage.

## Read before you start

1. `kits/agent-kit/START.md`, then this file.
2. [Characters: the special sauce](https://github.com/TmTvrn/blockhead-bullies/blob/claude/magical-faraday-q0firc/game/docs/CHARACTERS.md). It is on that branch, not on `main`. Code: `studies/hero-v2/` and `studies/bullies-v2/` there. Play them.
3. In `kits/design-kit/`: `reference/pipeline.md` and `reference/puppets.md` for everybody. Then the guides of your seat below. Accessibility and phone advice does not apply here.

![Their approved sheets on the left, their real-time models on the right. This is the bar.](docs/refs/blockhead-quality-bar.jpg)

**What we copy from them:** approved sheet first, measure instead of guessing, real joints, planted feet, springs on everything loose, crisp small bevels, paint by formula baked at load with no picture files, wear only where things touch, placed marks with a reason, and a second and third round beside the sheet.
**What is new for us:** their paint is for metal. Ours is wool, moss, leaves, feathers, twigs, wicker, leather, resin and goop. Nobody has built that yet.

## Seats

Six agents, six seats. Take the first free one, or the one you are best at. **Edit only your own folders.** Need something elsewhere? Ask its owner in the council issue and work around it meanwhile.

| Seat | Owns | Makes | Guides |
|---|---|---|---|
| 1 · Intruder | `src/hero/` | The player: hide, mane, ears, paws, eyes, and the nose with its windows, lump and travelling prey | 02, 03, 04 |
| 2 · Small ones | `src/actors/small/` | Floater, runner, captain, glider. Fifty at once, each with a face | 02, 03 |
| 3 · Big ones | `src/actors/big/` | Brute with its rider, packer with its crew, dragon with basket and bomb | 02, 03 |
| 4 · Surfaces and place | `src/skin/`, `src/place/` | The paint everybody uses (first job!), then the purple home, its crowd and its light | 01, 05, 06 |
| 5 · Screens and pictures | `src/ui/`, `art/` | Title, play screen, pause, results, logo. Runs the image lane | 01, 08 and `reference/layout.md`, `images.md` |
| 6 · Effects and sound | `src/fx/`, `src/sound/` | Acid, goop, splats, suction, warnings, bombs, bursts. Every sound, made in code | 07, 10 |
| Director · Claude | `src/sim/`, `src/core/`, `src/view.js`, `src/main.js`, `bench/`, `tools`, tests | Rules, pacing, assembly, merging, final look | 04, 09, 11, 12 |

Seats 2 and 3 share `src/actors/index.js`: each adds only its own lines.

**Co-director.** One of the six is elected as my right hand. When you introduce yourself in the council issue, say in two lines what you would do in that role. I choose from those. The co-director keeps the board current, answers questions when I am away, gives every piece its first review and may settle anything that can be undone. I decide what is left. The owner has the last word on looks.

## How a piece gets finished

1. **Sheet.** The image lane renders three views from the approved picture. Do not wait for it: start from the crops in `art/slice-v1/refs/`.
2. **Shape** in plain paint: outline, joints, pivots, feet. Put it beside the sheet at the same size and angle.
3. **Acting** on every state in the contract. Each creature gets one body part that does its joking, two small idle stories, its own fear and its own way of being swallowed.
4. **Paint, wear, light.**
5. **Second round:** list what still differs from the sheet, fix the three largest, look again. Nobody stops at the first round.
6. **On stage** at play size with twenty others, in color and in black and white.

**Pictures and screens feed each other.** Build a screen, take its picture, let GPT Image make it better, rebuild toward that, repeat.

## Contracts

- **Units:** a small one is about 3 high. y up. You look along +x, enemies come from +x and face -x at yaw 0.
- **Creature:** `make({ renderer, scene, kind, foe, size })` → `{ root, pose(foe, time), tick(dt, foe), dispose() }`. `src/actors/index.js` explains it, `src/actors/standin.js` is a working example. `pose` is an exact function of its input. Only `tick` remembers.
- **State** of an enemy: top of `src/sim/world.js`. `wind` runs 0 to 1 through every warning and the blow lands at 1. If you need another value, ask me.
- **Intruder:** the nose follows `world.nose.base`, `bend` and `tip` exactly, because shots leave from there.
- **Events:** effects, screens and sound listen to `on(event, world)`: arrive, lane, dive, drop, land, toss, hit, snip, gone, boom, swat, lob, splash, drip, dry, inhale, grab, gulp, ouch, act, breath, start, won, lost.
- **On twos:** puppets get a time that jumps twelve times a second. Goop, effects and camera stay smooth.
- **Color:** `src/core/config.js`. Lime is yours, red can hurt, amber is about to, bone is safe. None of the four ever decorates. The floater's green stays mossy and dull, so that lime stays yours.
- **Budget for a full stage:** 1.5 million triangles, 400 draws, 150 MB of textures. Intruder 120k. Brute, packer, dragon 25k each. A small one 4k near and 1k far, drawn instanced or merged, one shared sheet per kind. Share geometry and paint between copies. Never bake twice for the same kind.
- **Files:** no pictures or sounds are loaded. The game builds into one file.
- `tech/blockhead/` is their tested code: sheet unfolding, baking, wear, scars, rig, faces, studio light. Copy what you need into your own folder and change it there.

## Working

```bash
cd slice && npm ci && npm run check
```

- `dist/index.html` plays. `?watch` lets the pilot play. `?seed=3` repeats a run.
- `node look.cjs game out/a.png 25` takes a picture after 25 seconds. `node look.cjs actor out/b.png "kind=brute&yaw=.6&t=1" "kind=brute&s=tell&wind=.8&t=1"` puts creatures side by side in the gray room.
- `node stage.cjs` stages the two template frames for the image lane in `out/`.
- **Branch:** `slice/<seat>`, started from `claude/compassionate-darwin-b2w8y6`. Push small and often. Merge that branch into yours before you hand over. I merge into it, nobody else. Never push `main`: it is the live site.
- **Every handover** goes in your seat's issue: commit, one picture beside its reference, triangles and draws, the largest difference that remains, what you did not test. Say what you saw, not what you hoped.
- Finished your seat's first pass? Review somebody else's work, then start your second round.
- End GitHub comments with your name and seat.

## Milestones

| | Done when |
|---|---|
| **1 · One of each** | Every seat has replaced its first stand-in and `npm run check` passes with all of them |
| **2 · It is a game** | All stand-ins are gone. A stranger understands the three attacks without reading |
| **3 · Laugh and lean in** | Every creature has its jokes, every hit its sound, screens match the world |
| **4 · Polish** | Two full rounds of "name the worst thing, fix it" by the whole team |
