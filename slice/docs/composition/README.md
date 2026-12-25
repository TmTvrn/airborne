# Airborne camera and light review

The previous six-seat assembly is at the top. The new build uses the same enemy placements and attack state below. The images are captures from the game. All the geometry and paint in the playable file are made at runtime.

![Previous playfield and revised playfield](compare.jpg)

[Full play frame](play.jpg) · [Turntable samples](cast.jpg) · [Vacuum in color and grayscale](values.jpg) · [Art reference](https://github.com/TmTvrn/airborne/blob/a77bd3e/art/slice-v1/v1/key-1-play.jpg)

## Where to look

- Look down the nose, then follow the rightmost dive lane. At 1600 × 900, the high right endpoint of the spawn arc moved from x=2314 to x=1547. The left endpoint is at x=74. Both now fit. The simulation still uses the full 115° cone.
- Aim away from a runner on the left at distance 10. The intruder ducks and folds its crest. The center of the runner remains visible in six raycast cases. Aim directly at it and the muzzle can still overlap the lower body.
- Compare the near plants, the middle of the moss and the galleries. The dim foreground frames the shot. Directional pools of light fall mostly outside the central warning lane. The distant crowd loses contrast behind each arch.
- Watch the window reflections during a turn. The softboxes and black cards from Blockhead Bullies are prefiltered at startup. Occlusion, normals, roughness and diffuse color vary across the surfaces. The resin is transparent. The felt uses shaped layers and stitches. The canopy and wings use ribbing and transmitted light.
- The closest remaining gap to the study is the visibility of fine fibers and wing seams at a distance. A full 48-character crowd still produces overlaps between enemies.

## Measurements

The revision tested was 1baa06a. These are staged frames in Chromium with software WebGL at 1536 × 864. They measure the game's main WebGL render and exclude browser compositing.

| Scene | Draw calls | Triangles |
| --- | ---: | ---: |
| 16 enemies and charged goop | 59 | 579,767 |
| 19 enemies and vacuum | 59 | 584,355 |
| 28 mixed enemies | 67 | 722,571 |
| 48 mixed enemies | 87 | 921,173 |

At 48 enemies the 70 active WebGL textures account for about 57.2 MB, calculated from their dimensions, formats and mip levels. This excludes driver overhead and renderbuffers. After clearing the cast and restoring the 28-enemy formation, the counts returned to 67 draws and 722,571 triangles. Hardware frame time and human playtesting are still open.

## Run the checks from slice

Use the project's Chromium and Playwright setup for the browser checks.

```sh
npm ci
npm run check
node --test test/*.test.mjs src/skin/verify.mjs src/actors/big/verify.mjs src/actors/small/verify.mjs
node src/hero/verify.mjs
node src/fx/check.mjs
mkdir -p out
node src/ui/verify.cjs
```

Open `dist/index.html` to play. To study a repeatable round, append `?seed=3&watch` and press **Break in**. The interactive cast viewer at `dist/cast.html` lets you turn, zoom and pause the seven enemies under studio lighting. The actor bench at `dist/actor.html?kind=brute&yaw=.6` lets you drag to turn the camera around the puppet.
