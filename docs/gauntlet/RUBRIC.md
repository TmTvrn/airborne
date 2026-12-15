# Airborne! Gauntlet Rubric (100 points)

The Blind Critic scores **only what rendered** in the round's screenshots and
`telemetry.json`. Code that exists but did not visibly render earns nothing.

## Reference benchmarks

These are the bar. Score against them, not against "good for a browser game".

1. **Metal Slug 3 / Metal Slug X (SNK, desert stages).** Chunky, instantly
   readable vehicle and soldier silhouettes against a painted desert. Explosions
   in several stages (white flash, fireball, black smoke column, debris and
   embers). Hit flashes on damaged vehicles. Destroyed vehicles visibly break
   apart and leave burning wrecks. Every kill feels physical.
2. **Luftrausers (Vlambeer).** Figure-ground separation that holds at any
   density, with aircraft readable as silhouettes in one glance. Screen shake,
   hit-stop and muzzle flash sell every shot. The sky escalates from a few planes
   to overwhelming chaos, and the player can still read it.
3. **Nex Machina (Housemarque).** Razor-sharp danger telegraphs (lock-on lines,
   warning glyphs, ground markers) that read through heavy VFX. A climax that
   is the most spectacular moment of the run. Clean, minimal HUD that never
   fights the playfield.

## Dimensions

| # | Dimension | Points | 70% floor |
|---|---|---|---|
| 1 | Silhouette & color readability | 20 | 14 |
| 2 | Telegraph clarity & combat fairness | 15 | 10.5 |
| 3 | Juice, VFX & kinetic energy | 20 | 14 |
| 4 | World / UI cohesion & HUD | 15 | 10.5 |
| 5 | Pacing, escalation & climax spectacle | 15 | 10.5 |
| 6 | Technical stability & polish | 15 | 10.5 |

### 1. Silhouette & color readability (/20)
- Every hostile (helicopter, gunship, transport, jet, paratrooper, tank, mine,
  missile, shell) separates from the painted plate at a glance, in day *and*
  dusk lighting.
- Archetypes are distinct from each other by shape, not only by color.
- Friendly (cyan/teal) vs hostile (red/orange) language is consistent.
- Player shots, enemy shots and FX never camouflage each other.

### 2. Telegraph clarity & combat fairness (/15)
- Each threat to the position (missile lock, tank aim, banzai charge, commando
  drop, air mine) has an unmistakable wind-up visible *before* impact.
- Telegraphs read through clutter: their contrast, motion and placement survive
  a busy frame.
- Danger to the player is legible in the world, not only in HUD text.

- Note on telemetry: `enemyProjectiles` / `maxEnemyProjectiles` count every hostile round, including
  *suppressive* fire (strafing tracers, ranging shells) that is aimed at the slope and can never damage
  the position. `peakLethalRounds` / `maxLethalRounds` count only rounds that can hit the position;
  `telegraphShare` is the share of samples with at least one telegraphed threat to the position on screen.

### 3. Juice, VFX & kinetic energy (/20)
- Multi-stage explosions (flash, fireball, smoke, debris, embers, shockwave).
- Muzzle flash, tracers, recoil, brass, impacts and hit flashes on the gun.
- Kills feel physical: wrecks, scorch marks, falling burning aircraft.
- The environment reacts (dust, craters, lighting from fire).

### 4. World / UI cohesion & HUD (/15)
- HUD is legible, framed, and never covers critical play space or overlaps
  itself.
- Captions and banners are well-typeset, centered and never clip.
- HUD art direction matches the painted world (one cohesive style).
- Title, victory and defeat screens are bespoke and polished.

### 5. Pacing, escalation & climax spectacle (/15)
- Visible escalation from the opening (00–01) to the climax (05).
- On-screen threat density grows phase by phase. Use `telemetry.pacingSummary`
  and `pacingTrace` (a full autopilot run): the late phases should be clearly
  busier than the early ones.
- The relief finale (06) is the single most spectacular frame of the run.
- The defeat (07) feels like a dramatic loss, not a static screen.

### 6. Technical stability & polish (/15)
- `consoleErrors`, `pageErrors` and `failedRequests` must be empty (any error
  caps this dimension at 5/15 and fails the round).
- No NaN, no visual glitches (smears, ghosting, mis-layered sprites, clipped
  text, stray artifacts).
- Live loop holds about 60 fps (`liveLoopFps`), with sane render cost. Captures run in headless Chromium with CPU software rasterization (see `telemetry.environment`); judge `sceneFps` against the baseline reference given there, not against a GPU desktop. Render cost
  per shot: `sceneFps` is frames presented in 1 s while re-rendering that exact scene from requestAnimationFrame; `renderMs` / `renderMsMax` are the median / worst script time per frame in that second.
- Typography is crisp and consistent.

## Pass bar
- Total **≥ 85 / 100**, **and**
- **≥ 70%** on every dimension (see floor column), **and**
- **0** console errors, page errors and failed requests.

## Capture suite
| File | State |
|---|---|
| `00_title.png` | Title / attract screen |
| `01_contact.png` | Phase 1 CONTACT, about 0:14 |
| `02_heavy_drop.png` | Phase 2 HEAVY DROP, about 0:54 |
| `03_air_alarm.png` | Phase 3 AIR ALARM, about 1:28 (jet lock + missile) |
| `04_combined_arms.png` | Phase 4 COMBINED ARMS, about 3:29 |
| `05_hold_the_line.png` | Phase 5 HOLD THE LINE, about 5:34 (dusk climax) |
| `06_relief_victory.png` | Relief finale + victory banner |
| `07_defeat.png` | Position overrun |
| `08_victory_debrief.png` | Same run 2.6 s after 06: victory ceremony and after-action report |

Gameplay frames are played by a deterministic "skilled human" autopilot
(reaction delay, finite mouse speed, aim error, burst fire) at fixed sim times.
They are not cherry-picked.
