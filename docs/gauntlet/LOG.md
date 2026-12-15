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

## Harness changes
- Round 2: the 07 defeat capture is now a *fighting* loss (autopilot on its last sandbag from 4:50 until overrun, idle fallback) instead of an idle gunner, so the after-action report shows real numbers. Gameplay frames 01–06 are unchanged fixed-time scenarios.
- Round 3: frames 01–06 are one continuous autopilot playthrough (the same run as the pacing trace) captured at fixed mission times, so stats, integrity and escalation are continuous across the suite (the Round 2 judge flagged staged, non-monotonic kill counters). Shots that had to be staged are flagged `staged: true`.
- Round 3: the QA autopilot ignores harmless suppressive fire (ranging shells, strafing tracers) instead of wasting rounds on it, as a skilled player would. 11/11 surveyed seeds still reach relief.
- Round 3: render telemetry now replays each captured scene from requestAnimationFrame for 1 s (`sceneFps`, plus median and worst script time per frame), and `telemetry.environment` records the CPU software rasterizer and a Round 0 baseline reference. The old metric (12 back-to-back renders) was dominated by deferred raster flush artifacts and could not tell a fast frame from a stalled one.
- Round 4: the 07 defeat replays the same continuous run to 4:50 before the last-sandbag stand, so its debrief covers the whole run.
