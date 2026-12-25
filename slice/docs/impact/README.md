# Airborne · Impact

The camera, projection, field, attack timings and damage values are unchanged from [Longshot](../longshot/README.md). The frames below compare that build on the left with the new one on the right.

![Gliders crossing the distant gallery, then a Dragon and Hauler entering the clearing](visibility.jpg)

The top row shows two gliders against different parts of the sky. Their blue bodies and cream wings now keep their color through the haze. A distance-dependent edge light follows the curvature of the wings. Dark seams and bead eyes receive less of this light. The bottom row shows the same treatment on a Dragon and Hauler.

![The same longshot before and after the effects pass](shot.jpg)

Spray, lob and longshot share a muzzle effect that follows the moving bellows. Rings travel down the longshot. Hits flash at the surface of the creature. Kills send out a pressure wave, splinters dyed to match the target, then falling debris. Ground blasts spread a second ring over the moss. The effect pool keeps the newest 24 bursts and draws them in one batch.

![Staged encounter showing the burst after a dragon hit](burst.jpg)

## Sound and controls

Press **M** in play or use the sound button in the pause menu. Sound starts with the first game gesture. The Web Audio effects use short pitch sweeps and filtered noise, baked once and reused. The compressor and 20-voice limit keep simultaneous kills from stacking indefinitely. A distant kill follows the longshot crack with a brief delay.

## Verification

From `slice`, use the project's Playwright and Chromium setup.

```sh
npm run check
node --test test/*.test.mjs src/skin/verify.mjs src/actors/big/verify.mjs src/actors/small/verify.mjs
node src/fx/check.mjs
node src/ui/verify.cjs
node bench/longshot.cjs
node bench/impact.cjs
```

The staged 1280 × 720 shot above used 53 main-pass draws and 538,035 triangles in software WebGL. The first-wave interception used 39 draws and 432,097 triangles, up one draw and 320 triangles from the same Longshot capture. The browser check inspects generated sound buffers and their playback events. It does not measure loudness on speakers or hardware GPU frame time.
