// Tank shell arcs, tank wind-ups and laser sights.
import { clamp } from '../../../collision.js';
import { UNITS } from '../../../config.js';
import type { EnemyProjectile, Tank } from '../../../types.js';
import { clock, fract } from '../../common.js';
import { TEL, TEL_HOT, blink, pulse, still } from '../palette.js';
import { scratch, shellEnd, shellPath, tankMuzzle } from './layout.js';
import { alongPolyline, yieldingPath } from './lineGaps.js';
import { impactCross } from './marks.js';
import { inPit, inStandoff, trimToStandoff } from './pitGeometry.js';
import { type ThreatView, lineA, telA, telW } from './ranking.js';
import { NO_DASH, candy, chevron, countdownRing, inked, lineArrow } from './shapes.js';

/**
 * Tank shell in flight (shell class): its ballistic arc (mirrors the sim's shell gravity), traced
 * until it reaches the pit bracket, the ground or the screen edge, and an impact cross where it
 * comes down. The next two hits draw the whole arc; later ones a short stub of it.
 */
export function drawShellArc(ctx: CanvasRenderingContext2D, pr: EnemyProjectile, v: ThreatView) {
  // inside the pit bracket the round is a blink from impact: the flashing bracket answers it
  if (inPit(pr.x, pr.y)) return;
  const s = v.s, a = telA(s);
  // the full arc (laid out already) for the next two hits; the next ~0.4 s of flight for the rest
  const P = v.hasLine ? v.pts : scratch;
  shellPath(pr, P, v.hasLine ? Infinity : 13);
  const cut = trimToStandoff(P);
  const hot = shellEnd.n * 0.03 < 0.5 && blink(12, 0.5);
  ctx.save();
  if (P.length >= 4) {
    ctx.globalAlpha = v.hasLine ? lineA(s) : 0.85;
    yieldingPath(ctx, P, v.hasLine ? v.rank : 99); candy(ctx, v.hasLine ? telW(s, 3) : 1.8, 200, false, 8);
    if (cut) lineArrow(ctx, P, v.hasLine ? 11 : 8, hot);
  }
  // impact cross where it comes down short of the pit (a round bound for the pit ends in the arrowhead instead)
  ctx.globalAlpha = Math.max(a, 0.9);
  if (shellEnd.ground && !inStandoff(shellEnd.x, shellEnd.y)) impactCross(ctx, shellEnd.x, shellEnd.y - 1, 8, hot);
  ctx.restore();
}

/**
 * Aiming tank (shell class): the shell's predicted ballistic arc from the muzzle to the pit bracket
 * (the candy stripe; the second-ranked one thinner and softer), ending in an impact cross. The
 * stripes run faster as the shot charges and flash in its last instant; a muzzle ring marks which
 * tank, and a chevron running the arc shows the direction of fire. Later ranks keep the laser sight.
 */
export function drawTankAim(ctx: CanvasRenderingContext2D, t: Tank, v: ThreatView) {
  const s = v.s;
  if (!v.hasLine) { drawTankLaser(ctx, t, 1, true); return; }
  const k = 1 - clamp(t.stateTimer / (t.aimTotal ?? UNITS.tankAimTime), 0, 1);
  const flash = k > 0.78 && blink(12, 0.5);
  const P = v.pts;
  ctx.save();
  ctx.globalAlpha = lineA(s);
  // a heavy gun: the arc is drawn bold (above every explosion, on its dark underlay), fading only across the reticle
  yieldingPath(ctx, P, v.rank); candy(ctx, telW(s, 3.2 + 1 * k), 70 + 170 * k, flash, 10);
  // a white-hot chevron running down the arc shows the direction of fire (a chevron, never a
  // round shape, so it cannot be mistaken for a real shell in flight)
  const [cx, cy, ang] = alongPolyline(P, still() ? 0.5 : 0.12 + 0.76 * fract(clock * 0.9 + t.id * 0.37));
  chevron(ctx, cx, cy, 8, ang); inked(ctx, TEL_HOT, 2.4, 3.6);
  // the arc ends short of the pit in an arrowhead; the countdown sits on the muzzle: which tank, and how long
  lineArrow(ctx, P, 13, flash);
  ctx.globalAlpha = Math.max(telA(s), 0.9);
  countdownRing(ctx, P[0]!, P[1]!, 9.5, 2.8, k, flash);
  ctx.restore();
}

const BEAM_CUTS = [0.45, 0.75, 1] as const, BEAM_FADE = [1, 0.55, 0.22] as const;
const SIGHT_DASH = [1.6, 4.2];

/**
 * Laser sight: a thin red line from the barrel along the gun's lay toward the pit (60-90 px, fading
 * out), on every loaded tank in range. `k` is how loaded it is; an aiming tank below the top two ranks
 * (`aiming`) burns brighter, longer and gets its muzzle ring, so every tank that can fire is marked.
 */
function drawTankLaser(ctx: CanvasRenderingContext2D, t: Tank, k: number, aiming: boolean) {
  if (k <= 0.02) return;
  const [mx, my] = tankMuzzle(t), c = Math.cos(t.barrel), sn = Math.sin(t.barrel);
  const len = aiming ? 92 : 58 + 26 * k;
  const pk = aiming ? pulse(14, t.id) : pulse(4, t.id);
  ctx.save();
  ctx.lineCap = 'round';
  // three fading lengths: the beam thins out away from the barrel
  let from = 0.04;
  for (let i = 0; i < 3; i++) {
    const to = BEAM_CUTS[i]!;
    scratch.length = 0; scratch.push(mx + c * len * from, my + sn * len * from, mx + c * len * to, my + sn * len * to);
    ctx.globalAlpha = k * BEAM_FADE[i]! * (aiming ? 0.95 : 0.74 + 0.2 * pk);
    yieldingPath(ctx, scratch, 99);
    // A loaded-but-idle sight is a dotted amber range-finder line, so it can never be read as a
    // round in flight; only a gun actually being laid burns as a solid red line.
    if (!aiming) ctx.setLineDash(SIGHT_DASH);
    ctx.strokeStyle = 'rgba(16,4,4,0.5)'; ctx.lineWidth = aiming ? 3.6 : 3.1; ctx.stroke();
    ctx.strokeStyle = aiming ? TEL : '#FFC550'; ctx.lineWidth = aiming ? 1.7 : 1.4; ctx.stroke();
    ctx.setLineDash(NO_DASH);
    from = to;
  }
  if (aiming) {
    // a later-ranked gun being laid still shows its countdown on the muzzle (a touch smaller)
    const k2 = 1 - clamp(t.stateTimer / (t.aimTotal ?? UNITS.tankAimTime), 0, 1);
    ctx.globalAlpha = 0.9;
    countdownRing(ctx, mx, my, 8, 2.2, k2, false);
  }
  ctx.restore();
}
