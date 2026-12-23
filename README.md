# Airborne!

A six-minute browser arcade defense inspired by Silicon Beach Software's 1984 Macintosh classic **Airborne!** (with a nod to **Banzai!**). You man a gun pit on a low rocky knoll at the left edge of a desert battlefield. Helicopters, cargo planes, paratroopers, tanks, and jets come in from the right. Hold the ridge until the relief wing arrives at sunset.

There is no score and no menu. Click, hold out for six minutes, and win or lose. The debrief lists what you stopped, and four service ribbons reward particular feats.

## Play locally

```bash
npm install
npm run dev
```

Then open <http://localhost:4173/>. The dev server rebuilds on save and includes the QA bridge (`window.__airborne`).

Each run is different. Add `?seed=N` to the address to replay one, or `?daily` for a run everyone shares that UTC day.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 4173, with the QA bridge |
| `npm run typecheck` / `npm run lint` | TypeScript only / with the unused-code and fall-through checks |
| `npm test` | Headless simulation and production-build tests |
| `npm run check` | Typecheck, strict unused-code checks and the headless tests (simulation and production build) |
| `npm run build` | Minified, content-hashed static site in `dist/`, without the QA bridge |
| `npm run qa:capture` | Builds with the QA bridge and writes a fixed set of screenshots to `qa-out/` |
| `npm run deploy:itch` | Builds and pushes `dist/` to itch.io with `butler` |

The GitHub Pages workflow builds `dist/` in CI, so it is not committed.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Aim. AA shells in flight steer toward the cursor (bounded, never backwards). |
| Click / hold | Fire |
| Space or right-click | Switch between the **AA gun** and the **mortar** |
| R | Restart the mission |
| P or Esc | Pause |
| M | Mute (remembered) |
| H | Show controls again |

The game pauses when the window loses focus. Click to resume.

On a touch screen, drag to aim and hold to fire; the **SWAP**, pause and mute buttons sit in the bottom-right corner. Only one finger works the gun at a time.

After a win or a loss, click or tap to play again. The next mission never starts on its own.

## How a run plays

The layout follows the original game:

- Your gun sits low on the left.
- Every threat enters from the right.
- A lone saguaro cactus stands mid-field and marks where enemy infantry rally.

| Time | Phase | What's new |
| --- | --- | --- |
| 0:00 | Contact | Troop helicopters drop paratroopers. Learn to lead a target and cut chutes |
| 0:36 | Heavy Drop | A transport parachutes the first tank (mortar), troops rally at the cactus and charge, then the first gunship |
| 1:25 | Air Alarm | Jets announce themselves at the right edge, then fire homing missiles; air mines drift down |
| 2:30 | Combined Arms | Commandos drop onto the ridge; everything in combination, with the Combined Assault at 3:16 |
| 4:15 | Hold the Line | Bigger, closer waves, and the All-Out Assault from 5:22 |
| 6:00 | Relief | A friendly strike wing sweeps in and clears the field |

The mission is a fixed list of waves. Clear the field quickly and, after a short breather, the next wave comes early.

The position takes three hits. Missiles, tank shells, a banzai charge that reaches the sandbags, or a commando landing in the pit each cost one. After a hit there is a breather before anything can land again, and with fewer sandbags left the enemy's attacks come further apart.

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

| Path | Role |
| --- | --- |
| `src/config.ts` | Layout measured against the painted plate (ground line, knoll profile, gun pivot), limits and unit tuning |
| `src/game.ts` | The simulation's state and public face; `update` runs one fixed 60 Hz tick |
| `src/sim/` | Simulation behaviour: weapons, units, damage, the wave director and attack clock, relief finale, effects. The authored waves are in `timeline.ts`, difficulty in `pacing.ts` |
| `src/render.ts`, `src/render/` | Canvas 2D renderer: `world/`, `units/` (with `telegraph/` warnings), `fx/`, `pit/` (gun pit and aim aids), `hud/` and shared `common/` |
| `src/main.ts`, `src/app/` | Bootstrap and app shell: session state and loop, input, title demo, canvas resolution, seeds, QA bridge |
| `src/audio.ts`, `src/audio/` | Fully procedural Web Audio: mix and mute, per-event sounds, voice synthesis, engine and wind loops |
| `src/assets.ts` | Image loading; every sprite is optional and falls back to procedural shapes |
| `src/collision.ts`, `src/rng.ts`, `src/types.ts` | Swept circle tests (so fast jets and big transports can't tunnel), the seeded generator, shared types |
| `src/autopilot.ts` | "Skilled human" player for the title demo, screenshot captures and sim tests |
| `scripts/build.mjs` | esbuild production build and dev server |
| `scripts/qa-capture.mjs` | Headless screenshot capture |
| `test/` | Full-mission simulation tests (determinism, NaN checks, victory and defeat) and a production-build check |
| `tools/process_art.py` | Offline art pipeline: crops plates to 16:10, chroma-keys and splits sprite sheets |

## Art

The battlefield plates (day and dusk, pixel-aligned for crossfading) and the vehicle and cactus sprites were generated with Nano Banana at 4K and processed with `tools/process_art.py`. The 4K source files are kept out of the repo. Gun, troopers, parachutes, rotors, effects and HUD are drawn procedurally.

On December 24–26 the cactus gets decorated.
