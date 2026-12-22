# Airborne!

A six-minute browser arcade defense inspired by Silicon Beach Software's 1984 Macintosh classic **Airborne!** (with a nod to **Banzai!**). You man a gun pit on a low rocky knoll at the left edge of a desert battlefield. Helicopters, cargo planes, paratroopers, tanks, and jets come in from the right. Hold the ridge until the relief wing arrives at sunset.

There is no score and no menu. Click, hold out for six minutes, and win or lose. The debrief lists what you stopped, and four service ribbons reward particular feats.

## Play locally

```bash
npm install
npm run dev
```

Then open <http://localhost:4173/>.

`npm run typecheck` checks types, `npm run lint` adds unused-code checks, and `npm test` builds and runs the headless simulation tests. `npm run check` runs all three. `npm run build` writes the static site to `dist/`. The GitHub Pages workflow builds `dist/` in CI, so `dist/` is not committed.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Aim. AA shells in flight steer toward the cursor (bounded, never backwards). |
| Click / hold | Fire |
| Space or right-click | Switch between the **AA gun** and the **mortar** |
| R | Restart now |
| M | Mute |
| H | Show controls again |

The game pauses when the window loses focus. Click to resume.

## How a run plays

The layout follows the original game:

- Your gun sits low on the left.
- Every threat enters from the right.
- A lone saguaro cactus stands mid-field and marks where enemy infantry rally.

| Time | Phase | What's new |
| --- | --- | --- |
| 0:00 | Contact | Helicopters drop paratroopers. A quiet opening to learn the gun |
| 0:36 | Heavy Drop | Transports parachute tanks, gunships arrive, troops rally at the cactus and charge |
| 1:25 | Air Alarm | Jets announce themselves at the right edge, then fire homing missiles; air mines drift down |
| 2:30 | Combined Arms | Everything together, with a combined assault around 3:12 |
| 4:15 | Hold the Line | The sky fills; commandos drop onto the ridge |
| 6:00 | Relief | A friendly strike wing sweeps in and clears the field |

The position takes three hits. Missiles, tank shells, a banzai charge that reaches the sandbags, or a commando landing in the pit each cost one.

### Two weapons, one decision

**AA gun**
- Fast, steerable tracer rounds that heat up as you fire.
- Kills aircraft, missiles, tank shells and paratroopers.
- Cutting a chute high up is a fatal fall, and the falling body can crush a soldier below. A low cut only stuns.
- Shooting a tank's chute makes it crash-land. AA rounds don't damage the hull itself.
- Rounds **ricochet off tanks on the ground**.

**Mortar**
- Lobbed shells with a visible arc and blast ring.
- Kills infantry, damages tanks and spoils a tank's aim.
- Stuns charging troops at the edge of the blast.

Each weapon has its own heat bar. The stowed weapon cools 25% faster, which rewards switching back and forth.

## Code map

| File | Role |
| --- | --- |
| `src/config.ts` | Layout measured against the painted plate (ground line, knoll profile, gun pivot), tuning, and the authored spawn schedule |
| `src/game.ts` | Fixed 60 Hz simulation: weapons, units, banzai groups, damage, pacing director, relief finale, particles and decals |
| `src/render.ts`, `src/render/` | Canvas 2D renderer, one module per layer: world, units, effects, gun pit, HUD and screens |
| `src/audio.ts` | Fully procedural Web Audio: filtered-noise explosions, helicopter chop, jet roar, wind bed |
| `src/assets.ts` | Image loading; every sprite is optional and falls back to procedural shapes |
| `src/collision.ts` | Swept circle tests in the target's frame, so fast jets and big transports can't tunnel |
| `src/qa.ts` | QA-only "skilled human" autopilot, used by the `?qa=1` bridge and the sim tests |
| `scripts/qa-capture.mjs` | Headless capture harness: numbered screenshots and `telemetry.json` (`npm run qa:capture`) |
| `test/sim.test.mjs` | Full-mission simulation tests (no DOM): determinism, NaN checks, victory and defeat paths |
| `tools/process_art.py` | Offline art pipeline: crops plates to 16:10, chroma-keys and splits sprite sheets |

## Art

The battlefield plates (day and dusk, pixel-aligned for crossfading) and the vehicle and cactus sprites were generated with Nano Banana at 4K and processed with `tools/process_art.py`. The 4K source files are kept out of the repo. Gun, troopers, parachutes, rotors, effects and HUD are drawn procedurally.

On December 24–26 the cactus gets decorated.
