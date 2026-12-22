# Gauntlet log

Each round: parallel builders with disjoint file ownership → one coordinator
gate (`npm run check`) → `npm run qa:capture` → a fresh-context Blind Critic
scores the screenshots + `telemetry.json` against `RUBRIC.md`.

| Round | D1 Silhouette /20 | D2 Telegraph /15 | D3 Juice /20 | D4 HUD /15 | D5 Pacing /15 | D6 Tech /15 | Total | Verdict |
|---|---|---|---|---|---|---|---|---|
| 0 (baseline) | 12 | 6 | 10 | 10 | 3 | 11 | **52** | FAIL (5 dims under floor) |
| 1 | 15 | 10 | 14 | 12 | 11 | 12 | **74** | FAIL (D2 67%) |
| 2 | 14 | 11 | 14 | 11 | 11 | 12.5 | **73.5** | FAIL (total; all dims ≥ 70%) |
| 3 | 15 | 10 | 15 | 11.5 | 11 | 11.5 | **74** | FAIL (D2 67%) |
| 4 | 15 | 11 | 15 | 11 | 11.5 | 12.5 | **76** | FAIL (total; all dims ≥ 70%) |
| 5 | 15 | 11 | 15 | 12 | 11 | 13 | **77** | FAIL (total; all dims ≥ 70%) |
| 6 | 15 | 12 | 14 | 12 | 11.5 | 12.5 | **77** | FAIL (total; D3 on the floor) |
| 7 | 15 | 11.5 | 15 | 12 | 11 | 12.5 | **77** | FAIL (total; all dims ≥ 70%) |

## Round 0 → 1 defects addressed
1. Empty battlefield, no escalation → density director (avg peak hostiles 1.3–1.9 → 4.7 → 23.7 by phase).
2. Weak relief finale → strike wing + carpet bombing + golden grade, compact banner.
3. Missing telegraphs → jet lock line, pit hazard glyph, tank/banzai/commando/mine overlays.
4. Kills not physical → multi-stage explosions, charred wrecks, muzzle bloom, burning aircraft.
5. Miter-spike text, weak victory layout → HUD console in the bedrock strip, round-joined type, debrief banners.

## Round 1 → 2 top defects (from the Blind Critic)
1. Only the jet lock is telegraphed in frames; tanks, mines, banzai and mortar wind-ups are not visible (telegraph coverage 0/5/19/43/54% by phase).
2. Ground band collapses: infantry blobs, tanks hidden, enemy soldiers twice the size of the gunner.
3. Smoke, fire and debris are crude primitives (outlined disc smoke, flat triangle flames, floating sticks).
4. Danger does not escalate, only head-count (≤3 enemy rounds, integrity barely touched, HEAVY DROP flat).
5. Defeat is a static tableau, not an overrun.

## Round 2 → 3 top defects (from the Blind Critic)
1. Telegraph spaghetti at the climax: 3 dashed arcs, the player's own mortar arc, two 340 px mine rings and a pit reticle all converge on the gun.
2. Ground band collapses at density and under dusk/defeat grading (stacked tanks, 20–25 px olive blobs, tint washes out outlines).
3. Escalation plateaus late (HEAVY DROP→AIR ALARM +5%), ≤4 enemy rounds on screen, integrity untouched until 4:35.
4. The AA gun lacks punch (thin laser-like streaks, no flak bursts, no visible hit flash, aircraft fall whole).
5. In-world UI glitches: orphan ARMOR bar at the screen edge, caption caught mid-fade, telegraphs on the defeat screen, a static BANZAI pill, floating threat glyphs.

## Round 3 → 4 top defects (from the Blind Critic)
1. Telegraph coverage gaps; the jet lock line regressed to a faint dashed line under priority dimming; mines unmarked.
2. Telegraphs collapse under clutter: threat and player aim aids overlap; the banzai arrow vanishes behind tanks.
3. FX look like projectiles (dart-like debris streaks) and a 220 px hit-flash disc erases its target.
4. The climax has no incoming fire (0 rounds in 05) and the position is untouched until 5:02.
5. In-world overlays clip ("SATCHEL CH RGE") and occlude (title panel over a transport, tags over their own unit).

## Round 4 → 5 top defects (from the Blind Critic)
1. Telegraph coverage dips at the climax (0.4–0.6 in the last 25 s); rockets and MG bursts have no wind-up; one stripe style for every threat class.
2. Explosions are one generic blob cluster; no visible hit-flash; small muzzle flash; anonymous debris.
3. Enemy fire camouflages against the dusk palette and the red defeat wash.
4. No last-30 s crescendo; the relief leaves tanks and paratroopers intact; identical relief jets.
5. HUD/caption layers collide with in-world elements ("DEMO PLAY" over a label, caption over the jet lane, off-frame lock source, "ARMOR" word clutter).

## Round 5 → 6 top defects (from the Blind Critic)
1. Harmless suppressive fire and lethal fire look identical (27 red capsules on screen, 1 lethal); no tank aim telegraphs in the climax frame.
2. Silhouettes merge at density (helicopter knot, a nose-to-tail tank row, infantry blobs).
3. Big explosions are flat repeated two-tone templates (mushroom wall; the cactus shows through).
4. Lethal danger stays flat (0/1/1/3/3 rounds) and the first hit comes at 4:04; the middle of the run plateaus.
5. Static floating UI glyphs (pit brackets, cursor pin, diamonds, pips, labels) clutter the painted world.

## Round 6 → 7 top defects (from the Blind Critic)
1. Charred wrecks are flat black cut-outs that keep the hostile red rim and steal the frame (and sink below the ground line).
2. Explosions/fire are flat, unlit, repeated puffs; smoke columns are stacked translucent discs.
3. The relief finale is not clearly the peak (UI weight, a dead black wreck as centrepiece, a static wing).
4. Telegraphs pile up on the pit; suppressive and lethal fire still read alike.
5. Infantry too small, merging into one band on one lane.

## Round 7 → 8 top defects (from the Blind Critic)
1. The relief finale is not the peak: a pastel-bleached grade, no shockwaves, no black smoke, and the enemy fleet vanishes with no visible shoot-down.
2. The climax escalates in suppressive fire, not lethal threat (avg peak lethal 1.45 → 1.43; mines rare).
3. Full-white hit flashes erase large targets (fixed by the coordinator after the round: tint capped at 55%).
4. Telegraph knots: overlapping lock reticles, two near-parallel lines to the gun, tank arcs ending in mid-air, an AIR MINE caption with no mine.
5. Scale and debris clutter: soldiers taller than tanks (fixed by the coordinator: TROOPER_SCALE 1.85 → 1.4), tan card debris, washed-out far tanks, a horde drawn through hulls.

Note: judges now contradict each other round to round (wreck visibility, infantry size), and the total has held at 77 for three rounds.

## Harness changes
- Round 2: the 07 defeat capture is now a *fighting* loss (autopilot on its last sandbag from 4:50 until overrun, idle fallback) instead of an idle gunner, so the after-action report shows real numbers. Gameplay frames 01–06 are unchanged fixed-time scenarios.
- Round 3: frames 01–06 are one continuous autopilot playthrough (the same run as the pacing trace) captured at fixed mission times, so stats, integrity and escalation are continuous across the suite (the Round 2 judge flagged staged, non-monotonic kill counters). Shots that had to be staged are flagged `staged: true`.
- Round 3: the QA autopilot ignores harmless suppressive fire (ranging shells, strafing tracers) instead of wasting rounds on it, as a skilled player would. 11/11 surveyed seeds still reach relief.
- Round 3: render telemetry now replays each captured scene from requestAnimationFrame for 1 s (`sceneFps`, plus median and worst script time per frame), and `telemetry.environment` records the CPU software rasterizer and a Round 0 baseline reference. The old metric (12 back-to-back renders) was dominated by deferred raster flush artifacts and could not tell a fast frame from a stalled one.
- Round 4: the 07 defeat replays the same continuous run to 4:50 before the last-sandbag stand, so its debrief covers the whole run.
- Round 7: added shot 08_victory_debrief (the same continuous run 2.6 s after 06), since the climax frame now shows a slim victory strip and the full ceremony slides in afterwards.

## After Round 7: loop stopped, hands-on polish

The loop was stopped at 77/100 (three rounds flat, with judges contradicting each other) in favour of a
direct polish pass by eye and live play. That pass also reversed some changes made to satisfy the score:
the opening no longer starts with a charge or a gunship, the telegraph keeper only fills real lulls from
AIR ALARM on, and the pressure director no longer pushes hard against a gunner who is ahead. These lower
the telegraph-share metrics above on purpose. The build was not re-scored by a blind judge.
