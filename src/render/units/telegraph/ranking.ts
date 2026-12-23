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
  // Hysteresis: the current leader keeps its place unless another threat is clearly sooner.
  const keyed = list.map(t => { const v = threatViews.get(t.id); return { t, e: t.eta - (v?.rank === 0 ? 0.25 : v?.rank === 1 ? 0.1 : 0) }; });
  keyed.sort((p, q) => p.e - q.e);
  for (const v of threatViews.values()) v.seen = false;
  ranked.length = 0;
  keyed.forEach(({ t }, i) => {
    const target = i < RANK_TARGET.length ? RANK_TARGET[i]! : 0;
    let v = threatViews.get(t.id);
    if (!v) { v = { id: t.id, rank: i, s: snap ? target : 0, target, eta: t.eta, kind: t.kind, x: t.x, y: t.y, seen: true, pts: [], hasLine: false }; threatViews.set(t.id, v); }
    v.rank = i; v.target = target; v.eta = t.eta; v.kind = t.kind; v.x = t.x; v.y = t.y; v.seen = true;
    ranked.push(v);
  });
  const k = snap ? 1 : 1 - Math.exp(-dt * 10);
  for (const [id, v] of threatViews) {
    if (!v.seen) { threatViews.delete(id); continue; }
    v.s += (v.target - v.s) * k;
  }
  // The pit brackets and icon row show only while the pit is actually targeted; they fade in fast and out slowly.
  const want = pitTargeted(g, list) ? 1 : 0;
  frame.pitAlert = snap ? want : frame.pitAlert + (want - frame.pitAlert) * (1 - Math.exp(-Math.max(0, dt) * (want > frame.pitAlert ? 12 : 3.5)));
}
/** A lethal hit closer than this (s) puts the brackets up. */
const PIT_ETA = 2.5;
/** The position is actually targeted: a lethal hit inside PIT_ETA, a jet lock running or a tank laying its gun. */
function pitTargeted(g: Game, list: ReadonlyArray<{ eta: number; kind: ThreatKind }>) {
  if (!frame.telegraphs) return false;
  // a lethal hit inside PIT_ETA, or a missile in flight (the jet lock's own follow-through)
  if (list.some(t => t.eta < PIT_ETA || t.kind === 'missile')) return true;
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
