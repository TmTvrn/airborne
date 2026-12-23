// Lower-ranked lines break where they cross a higher-ranked line or the reticle.
import { clamp } from '../../../collision.js';
import { PIT_CX, PIT_CY, PIT_RX, PIT_RY } from './pitGeometry.js';
import { ranked } from './ranking.js';

// The long lines of the next two hits are laid out first (geometry only, ThreatView.pts), then drawn.
// A lower-ranked line (and any stub or laser sight) fades to a faint ghost wherever it runs within
// GAP_R of a higher-ranked one (a crossing or a stretch running alongside), so two telegraphs never
// tangle; inside the convergence zone around the pit they stay joined (every line ends there).
const GAP_R = 7.5;
/** Higher-ranked polylines the line being drawn gives way to, with their bounding boxes (grown by GAP_R). */
const yieldTo: number[][] = [], yieldBox: number[] = [];
const nearPit = (x: number, y: number) => ((x - PIT_CX) / (PIT_RX + 34)) ** 2 + ((y - PIT_CY) / (PIT_RY + 30)) ** 2 <= 1;

/** The player's reticle this frame (lines fade to a ghost where they cross it, so the aim point stays clear). */
export const reticle = { on: false, x: 0, y: 0 };
const RET_R = 19;
const nearReticle = (x: number, y: number) => reticle.on && (x - reticle.x) ** 2 + (y - reticle.y) ** 2 < RET_R * RET_R;
/** True if the polyline's bounding box comes within RET_R of the reticle. */
function boxNearReticle(p: ArrayLike<number>, n: number) {
  if (!reticle.on) return false;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let j = 0; j + 1 < n; j += 2) { const x = p[j]!, y = p[j + 1]!; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return reticle.x > x0 - RET_R && reticle.x < x1 + RET_R && reticle.y > y0 - RET_R && reticle.y < y1 + RET_R;
}
/** True if (x,y) lies within GAP_R of one of the yieldTo polylines. */
function nearHigherLine(x: number, y: number) {
  for (let k = 0; k < yieldTo.length; k++) {
    if (x < yieldBox[k * 4]! || x > yieldBox[k * 4 + 2]! || y < yieldBox[k * 4 + 1]! || y > yieldBox[k * 4 + 3]!) continue;
    const q = yieldTo[k]!;
    for (let j = 0; j + 3 < q.length; j += 2) {
      const cx = q[j]!, cy = q[j + 1]!, sx = q[j + 2]! - cx, sy = q[j + 3]! - cy, l2 = sx * sx + sy * sy;
      const u = l2 > 1e-9 ? clamp(((x - cx) * sx + (y - cy) * sy) / l2, 0, 1) : 0;
      const dx = cx + sx * u - x, dy = cy + sy * u - y;
      if (dx * dx + dy * dy < GAP_R * GAP_R) return true;
    }
  }
  return false;
}

/**
 * Starts a path along the polyline `p` (n numbers), with gaps wherever it runs into a line ranked above
 * `rank` (or, with `invert`, only those stretches). Returns true if any stretch gave way.
 */
function gappedPath(ctx: CanvasRenderingContext2D, p: ArrayLike<number>, rank: number, invert = false, n = p.length) {
  ctx.beginPath();
  if (n < 4) return false;
  yieldTo.length = 0; yieldBox.length = 0;
  for (const v of ranked) {
    if (v.rank >= rank || !v.hasLine || v.pts === p) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let j = 0; j + 1 < v.pts.length; j += 2) { const x = v.pts[j]!, y = v.pts[j + 1]!; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    yieldTo.push(v.pts); yieldBox.push(x0 - GAP_R, y0 - GAP_R, x1 + GAP_R, y1 + GAP_R);
  }
  if (!yieldTo.length && !boxNearReticle(p, n)) {
    if (invert) return false;
    ctx.moveTo(p[0]!, p[1]!); for (let i = 2; i + 1 < n; i += 2) ctx.lineTo(p[i]!, p[i + 1]!);
    return false;
  }
  // walk the line in ~3 px steps, lifting the pen wherever it runs into a higher-ranked line or the reticle
  let down = false, any = false;
  for (let i = 0; i + 3 < n; i += 2) {
    const ax = p[i]!, ay = p[i + 1]!, dx = p[i + 2]! - ax, dy = p[i + 3]! - ay;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
    for (let k = i === 0 ? 0 : 1; k <= steps; k++) {
      const x = ax + dx * k / steps, y = ay + dy * k / steps;
      const blocked = nearReticle(x, y) || (!nearPit(x, y) && nearHigherLine(x, y));
      any = any || blocked;
      if (blocked !== invert) { down = false; continue; }
      if (down) ctx.lineTo(x, y); else { ctx.moveTo(x, y); down = true; }
    }
  }
  return any;
}

/** Strokes a telegraph line (`stroke` strokes the current path): full where it is clear, faded to a ghost where it gives way to a higher-ranked line. */
export function yieldLine(ctx: CanvasRenderingContext2D, p: ArrayLike<number>, rank: number, stroke: () => void) {
  // Where a higher-ranked line runs, this one simply stops: a faint ghost of it alongside read as a glitch.
  gappedPath(ctx, p, rank);
  stroke();
}

/** Point and heading at fraction `f` of the polyline's length. */
export function alongPolyline(p: ArrayLike<number>, f: number): [number, number, number] {
  let total = 0;
  for (let i = 0; i + 3 < p.length; i += 2) total += Math.hypot(p[i + 2]! - p[i]!, p[i + 3]! - p[i + 1]!);
  let want = total * clamp(f, 0, 1);
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2]! - p[i]!, dy = p[i + 3]! - p[i + 1]!, l = Math.hypot(dx, dy);
    if (want <= l || i + 4 >= p.length - 1) { const u = l > 0 ? clamp(want / l, 0, 1) : 0; return [p[i]! + dx * u, p[i + 1]! + dy * u, Math.atan2(dy, dx)]; }
    want -= l;
  }
  return [p[0] ?? 0, p[1] ?? 0, 0];
}
