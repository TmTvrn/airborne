// Player AA tracers.
import { WEAPONS } from '../../config.js';
import type { Game } from '../../game.js';
import { FillBatch, glowInto, pos } from '../common.js';

// ---- AA tracers ---------------------------------------------------------------------------------
// Each shell reads as a fine, hot tracer: a thin white core inside a narrow cyan glow that tapers
// away behind it, plus a fainter twin streak trailing it by half a firing interval (the second
// barrel's round), so a burst reads as a twin-barrel stream of light rather than pills. Every tracer of
// the frame shares one union batch: about ten fills/strokes however many rounds are in the air.
const tBatch = new FillBatch();
const TRACER_LEN = 34, TWIN_OFF = 3.4, TWIN_LAG = WEAPONS.aa.speed * WEAPONS.aa.interval * 0.5;
function tracerSeg(p: Path2D, x: number, y: number, ux: number, uy: number, back0: number, back1: number) {
  p.moveTo(x - ux * back0, y - uy * back0); p.lineTo(x - ux * back1, y - uy * back1);
}
/** A faint dark edge (definition against pale sky and sand), a long thinning tail, a narrow cyan glow and a fine white core. */
function streakInto(b: FillBatch, x: number, y: number, ux: number, uy: number, len: number) {
  tracerSeg(b.path('rgb(4,30,40)', 0.3, 'source-over', 4.2), x, y, ux, uy, 0, len * 0.7);
  tracerSeg(b.path('rgb(96,214,240)', 0.28, 'lighter', 1.1), x, y, ux, uy, len, len + 24);
  tracerSeg(b.path('rgb(90,214,242)', 0.55, 'lighter', 2.2), x, y, ux, uy, len * 0.45, len);
  tracerSeg(b.path('rgb(90,214,242)', 0.95, 'lighter', 3.4), x, y, ux, uy, 0, len * 0.55);
  tracerSeg(b.path('#F2FFFF', 1, 'source-over', 1.4), x, y, ux, uy, 0, len * 0.5);
}
function twinInto(b: FillBatch, x: number, y: number, ux: number, uy: number, len: number) {
  tracerSeg(b.path('rgb(90,214,242)', 0.6, 'lighter', 2.2), x, y, ux, uy, 0, len * 0.8);
  tracerSeg(b.path('#E6FCFF', 0.9, 'source-over', 1), x, y, ux, uy, 0, len * 0.4);
}
export function drawTracers(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  const b = tBatch;
  let n = 0;
  for (const s of g.aaShells) {
    if (!s.alive) continue;
    const p = pos(s, a);
    // Direction of travel: from the shell's recent trail (follows aim-assist curves), else its heading.
    const tr = s.trail, q = tr.length >= 2 ? tr[tr.length - 2]! : null;
    let ux = Math.cos(s.angle), uy = Math.sin(s.angle);
    if (q) { const dx = p.x - q.x, dy = p.y - q.y, l = Math.hypot(dx, dy); if (l > 2) { ux = dx / l; uy = dy / l; } }
    const curving = s.turnRate > 0.008, L = TRACER_LEN * (curving ? 1.15 : 1);
    // Fresh out of the barrel the tracer is still short (it grows to full length over ~0.05 s).
    const flown = Math.max(0, WEAPONS.aa.life - s.life) * WEAPONS.aa.speed, len = Math.min(L, 6 + flown);
    const nx = -uy, ny = ux, side = s.id & 1 ? 1 : -1;
    const tx = p.x + nx * TWIN_OFF * side - ux * TWIN_LAG, ty = p.y + ny * TWIN_OFF * side - uy * TWIN_LAG;
    // The twin only shows once it would have left the muzzle; it grows out of it like the lead round.
    const tlen = Math.min(L * 0.85, flown - TWIN_LAG + 2), twin = tlen > 3;
    streakInto(b, p.x, p.y, ux, uy, len);
    if (twin) twinInto(b, tx, ty, ux, uy, tlen);
    b.circle('#FFFFFF', 1, p.x, p.y, curving ? 1.8 : 1.5);
    if (n++ < 6) glowInto(b, 'cyan', p.x, p.y, curving ? 10 : 8, 0.7);
  }
  if (!n) return;
  ctx.lineCap = 'round';
  b.flush(ctx);
  ctx.lineCap = 'butt';
}
