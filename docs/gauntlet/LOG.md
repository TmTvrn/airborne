# Gauntlet log

Each round: parallel builders with disjoint file ownership → one coordinator
gate (`npm run check`) → `npm run qa:capture` → a fresh-context Blind Critic
scores the screenshots + `telemetry.json` against `RUBRIC.md`.

| Round | D1 Silhouette /20 | D2 Telegraph /15 | D3 Juice /20 | D4 HUD /15 | D5 Pacing /15 | D6 Tech /15 | Total | Verdict |
|---|---|---|---|---|---|---|---|---|
| 0 (baseline) | 12 | 6 | 10 | 10 | 3 | 11 | **52** | FAIL (5 dims under floor) |
| 1 | 15 | 10 | 14 | 12 | 11 | 12 | **74** | FAIL (D2 67%) |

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

## Harness changes
- Round 2: the 07 defeat capture is now a *fighting* loss (autopilot on its last sandbag from 4:50 until overrun, idle fallback) instead of an idle gunner, so the after-action report shows real numbers. Gameplay frames 01–06 are unchanged fixed-time scenarios.
