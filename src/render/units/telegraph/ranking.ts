// Threat priority: which attacks on the pit get the long line, and whether the pit alert shows.
import { smoothstep } from '../../../collision.js';
import type { Game, ThreatKind } from '../../../game.js';
import { frame } from '../hud.js';
import { cursorShown } from './warnings.js';

// Game.nextThreats() lists every live attack on the pit, soonest first. Each threat keeps a
// displayed strength that eases toward its rank's target (1 for the next to hit, 0.8 for the one
// after, 0 for the rest), so a rank change cross-fades instead of popping. Every rank keeps its
// class shape on the unit or round; ranks 0 and 1 add the long line or arc (the candy stripe, rank 1
// a touch thinner and softer). The
// ranking is refreshed once per frame by drawRallyMarker (the first units layer the compositor calls).
export interface ThreatView {
  id: number; rank: number; s: number; target: number; eta: number; kind: ThreatKind; x: number; y: number; seen: boolean;
  /** This frame's long line or arc (flat x,y list; laid out by layoutLine for the next two hits) and whether it has one. */
  pts: number[]; hasLine: boolean;
  /** Time to impact used for ordering (the current leaders get a head start). */
  key: number;
}
const threatViews = new Map<number, ThreatView>();
/** Live threats in rank order (index 0 = next to hit). Rebuilt each frame. */
export const ranked: ThreatView[] = [];
let tvGame: Game | null = null, tvTime = -1;
const RANK_TARGET = [1, 0.8] as const;

function rankThreats(g: Game) {
  // (Not behind the title either: the attract demo shows no gameplay markers at all.)
  frame.telegraphs = g.status === 'active' && cursorShown(g);
  const list = frame.telegraphs ? g.nextThreats() : [];
  // Sim time since the last ranked frame: a normal frame eases, a jump (QA step, restart) snaps.
  const dt = g === tvGame ? g.elapsed - tvTime : -1;
  const snap = !(dt >= 0 && dt < 0.25);
  tvGame = g; tvTime = g.elapsed;
  for (const v of threatViews.values()) v.seen = false;
  ranked.length = 0;
  for (const t of list) insertByImpact(track(t));
  for (let i = 0; i < ranked.length; i++) {
    const v = ranked[i]!;
    v.rank = i; v.target = RANK_TARGET[i] ?? 0;
    // a threat first seen on a snap frame starts at full strength for its rank
    if (snap && v.s < 0) v.s = v.target;
    else if (v.s < 0) v.s = 0;
  }
  const k = snap ? 1 : 1 - Math.exp(-dt * 10);
  for (const v of threatViews.values()) {
    if (!v.seen) { threatViews.delete(v.id); continue; }
    v.s += (v.target - v.s) * k;
  }
  // The pit brackets and icon row show only while the pit is actually targeted; they fade in fast and out slowly.
  const want = pitTargeted(g, list) ? 1 : 0;
  frame.pitAlert = snap ? want : frame.pitAlert + (want - frame.pitAlert) * (1 - Math.exp(-Math.max(0, dt) * (want > frame.pitAlert ? 12 : 3.5)));
}
type Threat = ReturnType<Game['nextThreats']>[number];

/** The persistent view of a live threat, updated with this frame's position and timing. */
function track(t: Threat): ThreatView {
  let v = threatViews.get(t.id);
  if (!v) { v = { id: t.id, rank: -1, s: -1, target: 0, eta: t.eta, kind: t.kind, x: t.x, y: t.y, seen: true, pts: [], hasLine: false, key: 0 }; threatViews.set(t.id, v); }
  // Hysteresis: the current leader keeps its place unless another threat is clearly sooner.
  v.key = t.eta - (v.rank === 0 ? 0.25 : v.rank === 1 ? 0.1 : 0);
  v.eta = t.eta; v.kind = t.kind; v.x = t.x; v.y = t.y; v.seen = true;
  return v;
}

/** Stable insertion into `ranked`, soonest first (the list arrives almost sorted). */
function insertByImpact(v: ThreatView) {
  let i = ranked.length;
  while (i > 0 && ranked[i - 1]!.key > v.key) { ranked[i] = ranked[i - 1]!; i--; }
  ranked[i] = v;
}

/** A lethal hit closer than this (s) puts the brackets up. */
const PIT_ETA = 2.5;
/** The position is actually targeted: a lethal hit inside PIT_ETA, a jet lock running or a tank laying its gun. */
function pitTargeted(g: Game, list: ReadonlyArray<{ eta: number; kind: ThreatKind }>) {
  if (!frame.telegraphs) return false;
  // a lethal hit inside PIT_ETA, or a missile in flight (the jet lock's own follow-through)
  for (const t of list) if (t.eta < PIT_ETA || t.kind === 'missile') return true;
  for (const c of g.aircraft) if (c.alive && c.kind === 'jet' && c.state === 'flying' && c.lockStarted && !c.fired) return true;
  for (const t of g.tanks) if (t.alive && t.state === 'aiming') return true;
  return false;
}
/** Displayed telegraph strength of a live threat (about 1, 0.8 or 0 by rank), or -1 if `id` is not a live threat. */
export function strength(id: number) { const v = threatViews.get(id); return v ? v.s : -1; }
/** Opacity of a rank-0/1 telegraph: full for both, fading out only as a threat drops to rank 2+. */
export const telA = (s: number) => smoothstep(0.06, 0.42, s);
/** Opacity of a long line or arc: full for the next hit, about 70% for the one after (same pattern, softer). */
export const lineA = (s: number) => telA(s) * (0.7 + 0.3 * smoothstep(0.82, 0.98, s));
/** Stroke width of a telegraph: `w` for the next threat to hit, about 75% of it for the one after. */
export const telW = (s: number, w = 2.8) => w * 0.76 * (0.75 + 0.25 * smoothstep(0.82, 0.98, s));
/** Alpha of the rank-2+ (muted) form of a wind-up on the unit itself. */
export const markerAlpha = (s: number) => s < 0 ? 0 : 0.9 * (1 - smoothstep(0.05, 0.42, s));
/** Alpha of rank-0/1 labels and plates. */
export const labelAlpha = (s: number) => smoothstep(0.5, 0.74, s);

/** Refreshes the threat ranking for this frame (every telegraph is drawn later, in drawWarnings). */
export function drawRallyMarker(_ctx: CanvasRenderingContext2D, g: Game) {
  frame.lost = g.status === 'lost';
  rankThreats(g);
}
