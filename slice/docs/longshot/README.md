# Airborne · Longshot

[Play code at e363677](https://github.com/TmTvrn/airborne/tree/e363677bdfcbe52923b337f7469a0859aed0b77d/slice) · [Approved composition](../composition/README.md)

The left frame shows the approved composition. The right frame shows a new decision in wave one. The Ram is about to fire, but the next two dragons are already in range of a longshot. The frames show different encounters at the same camera angle.

![Previous playfield and a new encounter at the same angle](comparison.jpg)

The clearing extends from 58 to 60.9 units. The cone, shoulder camera, foreground drop and high gallery keep their previous framing. Flights start at 86 units or farther. The pale painted backdrop sits behind the most distant wings.

## Try the first flight

Open the built game with `?seed=3`. Point at the moth over the bridges and hold **Shift**. Release when the green ring fills. The first two frames show the interception. Let the moth through on the next run to see the warning and the drop in the lower two frames.

![Lock, interception, drop warning and falling Ram](approach.jpg)

- A full charge takes 0.68 seconds. Releasing early cancels for free. A fired shot costs one quarter of the acid tank and takes 1.65 seconds to reload.
- Beyond the green arc a longshot deals 20 damage. Inside the arc it deals 6. The Hauler has 18 health. The regular acid stream, charged goop and vacuum are still available.
- At 42 units the Hauler rattles its catch. At 34 it releases the Ram. The beetle lands, advances to 21 units and braces before firing. A charged goop hit and a near longshot together can destroy it.
- [Gliders](gliders.jpg) are vulnerable as soon as their lane lights up. Basket and bomb flights descend over the bridges before they can release their cargo.

## Inspect the puppets

Open `dist/cast.html` and drag to rotate. Scroll to zoom. The sling carries a simplified version of the Ram’s own shell and cannon. The legs unfold on the way down. Watch the cap stem bend on landing and the barrel kick after each shot. Dragons bank and flex their wingtips, gliders tuck into dives, walkers brace before throwing and the seed heads trail behind the falling creatures.

![Hauler carrying a folded Ram and the deployed Ram](cast.jpg)

## Checks

The render counts below come from the main WebGL pass in Chromium with software rendering. The first three captures use the wave-one script with simulation steps between frames. The last two are staged mixed crowds at 1536 × 864. Clearing the crowd and restoring 28 enemies returned to the same draw and triangle counts.

| Moment | Draws | Triangles |
| --- | ---: | ---: |
| First lock | 39 | 451,893 |
| Drop warning | 39 | 474,859 |
| Aiming at a dragon as the Ram fires | 53 | 547,839 |
| 28 enemies | 67 | 764,163 |
| 48 enemies | 87 | 1,008,577 |

The Hauler uses 20,562 triangles with its cargo. The Ram uses 16,146. Each uses one skinned mesh with shared geometry and paint. A seed 3 browser pilot completed all four waves with five intercepted Haulers at a 30 Hz simulation step. Three of six pilot runs won at a 60 Hz step. These runs exercise the rules. Human difficulty and hardware frame timing remain unmeasured. The main visual limitation is overlap between distant wings and the dark gallery at the far left.

Run from `slice` with the project's Chromium and Playwright setup. The longshot check uses real mouse movement and Shift events. Its captures go to `out/longshot`.

```sh
npm ci
npm run check
node --test test/*.test.mjs src/skin/verify.mjs src/actors/big/verify.mjs src/actors/small/verify.mjs
node src/hero/verify.mjs
node src/fx/check.mjs
node src/ui/verify.cjs
node bench/longshot.cjs
```
