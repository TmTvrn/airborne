// Projectiles, explosions and particles.
// Colour language: friendly fire is cyan-white (AA) and lavender (mortar); hostile fire is hot
// red/orange with dark outlines and smoke. Explosions are multi-stage Metal Slug blasts built
// from cached sprites and union-filled batches (no per-entity gradients, no shadowBlur).
import { COLORS, W, WEAPONS, groundAt } from '../config.js';
import { clamp, lerp, smoothstep } from '../collision.js';
import type { Game } from '../game.js';
import type { Explosion, Particle } from '../types.js';
import {
  TAU, BEDROCK_Y, clock, pos, reducedMotion, hash01, parseColor, darkenColor, drawGlow, smokeSprite, drawFireball, getFireball, getGlow, toneLum,
  fxBudget, spend, FillBatch, glowInto, puffInto, fireballInto, getFlash, type GlowKind
} from './common.js';

type Pt = { x: number; y: number };

/** Tapered trail in at most three polyline strokes (tail, middle, head) to keep draw calls low. */
function strokeTrail(ctx: CanvasRenderingContext2D, trail: readonly Pt[], head: Pt | null, style: (k: number) => string, width: (k: number) => number) {
  const n = trail.length + (head ? 1 : 0);
  if (n < 2) return;
  const at = (i: number) => (i < trail.length ? trail[i]! : head!);
  const chunks = Math.min(3, n - 1);
  for (let c = 0; c < chunks; c++) {
    const i0 = Math.floor((c * (n - 1)) / chunks), i1 = Math.floor(((c + 1) * (n - 1)) / chunks);
    const k = (c + 1) / chunks;
    ctx.strokeStyle = style(k); ctx.lineWidth = width(k);
    ctx.beginPath();
    for (let i = i0; i <= i1; i++) { const p = at(i); if (i === i0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }
    ctx.stroke();
  }
}

/** strokeTrail into a union batch: three chunks (tail, middle, head) whose style/width come from per-chunk tables. */
function trailInto(b: FillBatch, trail: readonly Pt[], head: Pt, styles: readonly string[], widths: readonly number[], op: GlobalCompositeOperation) {
  const n = trail.length + 1;
  if (n < 2) return;
  const at = (i: number) => (i < trail.length ? trail[i]! : head);
  const chunks = Math.min(3, n - 1);
  for (let c = 0; c < chunks; c++) {
    const i0 = Math.floor((c * (n - 1)) / chunks), i1 = Math.floor(((c + 1) * (n - 1)) / chunks);
    // Same chunk weighting as strokeTrail: the head chunk always takes the k = 1 style.
    const ki = Math.round(((c + 1) / chunks) * 3) - 1;
    const p = b.path(styles[ki]!, 1, op, widths[ki]!);
    for (let i = i0; i <= i1; i++) { const q = at(i); if (i === i0) p.moveTo(q.x, q.y); else p.lineTo(q.x, q.y); }
  }
}
const KS = [1 / 3, 2 / 3, 1] as const;
const tbl = (f: (k: number) => string) => KS.map(f);
const wtbl = (f: (k: number) => number) => KS.map(k => Math.round(f(k) * 4) / 4);
const MISSILE_TRAIL = [false, true].map(heavy => ({
  smoke: tbl(k => `rgba(58,52,50,${(0.25 + k * 0.4).toFixed(3)})`), smokeW: wtbl(k => (heavy ? 13 : 10) * (1.2 - k * 0.55)),
  haze: tbl(k => `rgba(150,140,134,${(0.2 + k * 0.35).toFixed(3)})`), hazeW: wtbl(k => (heavy ? 7 : 5) * (1.2 - k * 0.6)),
  hot: tbl(k => `rgba(255,96,30,${(k * k * 0.9).toFixed(3)})`), hotW: wtbl(k => 1.2 + k * (heavy ? 4.4 : 3.2)),
  core: tbl(k => `rgba(255,236,170,${(k * k * 0.85).toFixed(3)})`), coreW: wtbl(k => 0.5 + k * 1.6)
}));
const SHELL_TRAIL = {
  smoke: tbl(k => `rgba(90,82,78,${(0.15 + k * 0.3).toFixed(3)})`), smokeW: wtbl(k => 9 * (1.2 - k * 0.5)),
  dark: tbl(k => `rgba(40,10,6,${(k * 0.5).toFixed(3)})`), darkW: wtbl(k => 2.4 + k * 3.6),
  hot: tbl(k => `rgba(255,84,40,${(k * 0.9).toFixed(3)})`), hotW: wtbl(k => 1.2 + k * 2.8)
};
const trailBatch = new FillBatch();

export function drawProjectiles(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // ---- Player AA tracers: short, thick, hot twin-barrel streaks (white-cyan core, cyan glow) ---
  drawTracers(ctx, g, a);

  // ---- Mortar shells: lavender arc trail + dark round with lavender band ----------------------
  for (const m of g.mortarShells) {
    if (!m.alive) continue;
    const p = pos(m, a);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    strokeTrail(ctx, m.trail, p, k => `rgba(30,22,52,${k * 0.38})`, k => 3 + k * 3.2);
    ctx.globalCompositeOperation = 'lighter';
    strokeTrail(ctx, m.trail, p, k => `rgba(185,174,255,${k * 0.85})`, k => 1.4 + k * 2.4);
    strokeTrail(ctx, m.trail, p, k => `rgba(246,242,255,${k * 0.75})`, k => 0.6 + k * 0.9);
    drawGlow(ctx, 'lav', p.x, p.y, 13, 0.85);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(m.vy, m.vx));
    ctx.fillStyle = '#26222E'; ctx.strokeStyle = '#0E0B12'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, 0, 6.8, 3.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.mortar; ctx.fillRect(-8, -2.4, 3.4, 4.8);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(-1, -2.6, 4, 1);
    ctx.restore();
  }

  // ---- Hostile fire: hot red/orange bodies, dark outlines, smoke + flame -----------------------
  // Smoke wakes and hot exhaust streaks of every round, union-batched (a dozen strokes in all),
  // then the bodies on top.
  // Strafing tracers (small harmless door-gun / gunship rounds) draw as short hot hostile streaks,
  // three strokes for all of them, never as rocket bodies.
  // Drawn source-over in saturated hostile red-orange (additive blending washed overlapping bursts
  // out to pale cream dashes that read like telegraph lines); a short hot-yellow front third gives
  // direction without a "warhead" dot.
  const tr = new Path2D(), head = new Path2D(); let nTr = 0;
  for (const pr of g.enemyProjectiles) {
    if (!pr.alive || !g.isTracer(pr)) continue;
    const p = pos(pr, a), sp = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / sp, uy = pr.vy / sp;
    tr.moveTo(p.x, p.y); tr.lineTo(p.x - ux * 13, p.y - uy * 13);
    head.moveTo(p.x, p.y); head.lineTo(p.x - ux * 4.5, p.y - uy * 4.5); nTr++;
  }
  if (nTr) {
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(30,8,6,0.6)'; ctx.lineWidth = 3.4; ctx.stroke(tr);
    ctx.strokeStyle = '#E8401C'; ctx.lineWidth = 2; ctx.stroke(tr);
    ctx.strokeStyle = '#FFB13B'; ctx.lineWidth = 2; ctx.stroke(head);
    ctx.restore();
  }
  for (const pr of g.enemyProjectiles) {
    if (!pr.alive || g.isTracer(pr)) continue;
    const p = pos(pr, a), tb = trailBatch;
    if (pr.kind === 'missile' || pr.kind === 'rocket') {
      const T = MISSILE_TRAIL[pr.kind === 'missile' ? 1 : 0]!;
      trailInto(tb, pr.trail, p, T.smoke, T.smokeW, 'source-over');
      trailInto(tb, pr.trail, p, T.haze, T.hazeW, 'source-over');
      trailInto(tb, pr.trail, p, T.hot, T.hotW, 'lighter');
      trailInto(tb, pr.trail, p, T.core, T.coreW, 'lighter');
    } else {
      trailInto(tb, pr.trail, p, SHELL_TRAIL.smoke, SHELL_TRAIL.smokeW, 'source-over');
      trailInto(tb, pr.trail, p, SHELL_TRAIL.dark, SHELL_TRAIL.darkW, 'source-over');
      trailInto(tb, pr.trail, p, SHELL_TRAIL.hot, SHELL_TRAIL.hotW, 'lighter');
    }
  }
  if (trailBatch.size) { ctx.lineCap = 'round'; trailBatch.flush(ctx); }
  for (const pr of g.enemyProjectiles) {
    if (!pr.alive || g.isTracer(pr)) continue;
    const p = pos(pr, a);
    const heavy = pr.kind === 'missile';
    if (pr.kind === 'missile' || pr.kind === 'rocket') {
      const sc = heavy ? 1.45 : 1.1;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(pr.angle); ctx.scale(sc, sc);
      // Flame plume
      // (No glow disc around the round: a small hot core at the nozzle, the plume does the rest.)
      const fl = (heavy ? 15 : 12) + Math.sin(clock * 83 + pr.id * 3.1) * 3.5 + Math.sin(clock * 41 + pr.id) * 2;
      drawGlow(ctx, 'hot', -10, 0, 5.5, 0.8);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FF5A1E'; ctx.beginPath(); ctx.moveTo(-9, -3.6); ctx.quadraticCurveTo(-9 - fl * 0.5, -3.2, -9 - fl, 0); ctx.quadraticCurveTo(-9 - fl * 0.5, 3.2, -9, 3.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFD45A'; ctx.beginPath(); ctx.moveTo(-9, -2.2); ctx.lineTo(-9 - fl * 0.66, 0); ctx.lineTo(-9, 2.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFFBE6'; ctx.beginPath(); ctx.moveTo(-9, -1.1); ctx.lineTo(-9 - fl * 0.32, 0); ctx.lineTo(-9, 1.1); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      // Fins, body, warhead with a thick dark outline
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#140806';
      ctx.fillStyle = '#7C1A12';
      ctx.beginPath(); ctx.moveTo(-9.5, -2.6); ctx.lineTo(-13.5, -7.2); ctx.lineTo(-5, -2.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9.5, 2.6); ctx.lineTo(-13.5, 7.2); ctx.lineTo(-5, 2.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = heavy ? '#E23A26' : '#D8461E';
      ctx.beginPath(); ctx.roundRect(-10, -3, 17.5, 6, 2.6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,214,180,0.75)'; ctx.fillRect(-8, -2.1, 13, 1.2);
      ctx.fillStyle = '#FFC550'; ctx.fillRect(1.5, -3, 2.2, 6);
      ctx.fillStyle = '#2A1612';
      ctx.beginPath(); ctx.moveTo(7, -3); ctx.quadraticCurveTo(12.5, -1.8, 13.5, 0); ctx.quadraticCurveTo(12.5, 1.8, 7, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else {
      // Tank shell: glowing red-orange slug with a dark core outline (its grey smoke wake is batched above).
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
      drawGlow(ctx, 'red', p.x, p.y, 9, 0.85);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(pr.angle);
      ctx.fillStyle = '#FF5A26'; ctx.strokeStyle = '#1A0806'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-6.5, -3.2); ctx.lineTo(3, -3.2); ctx.quadraticCurveTo(8.5, -2.6, 9, 0); ctx.quadraticCurveTo(8.5, 2.6, 3, 3.2); ctx.lineTo(-6.5, 3.2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFF2C8'; ctx.beginPath(); ctx.ellipse(2.5, -0.8, 4, 1.2, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}


// ---- AA tracers ---------------------------------------------------------------------------------
// Each shell reads as a short, thick, white-hot tracer with a cyan glow, plus a slightly offset
// twin streak trailing it by half a firing interval (the second barrel's round), so a burst reads
// as a dense, alternating twin-barrel stream rather than a few long thin lasers. Every tracer of
// the frame shares one union batch: about ten fills/strokes however many rounds are in the air.
const tBatch = new FillBatch();
const TRACER_LEN = 24, TWIN_OFF = 4.6, TWIN_LAG = WEAPONS.aa.speed * WEAPONS.aa.interval * 0.5;
function tracerSeg(p: Path2D, x: number, y: number, ux: number, uy: number, back0: number, back1: number) {
  p.moveTo(x - ux * back0, y - uy * back0); p.lineTo(x - ux * back1, y - uy * back1);
}
function drawTracers(ctx: CanvasRenderingContext2D, g: Game, a: number) {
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
    // Under-stroke (definition against bright sky and pale sand), faint afterimage tail, cyan glow, hot core.
    tracerSeg(b.path('rgb(4,30,40)', 0.45, 'source-over', 8), p.x, p.y, ux, uy, 0, len);
    if (twin) tracerSeg(b.path('rgb(4,30,40)', 0.38, 'source-over', 7), tx, ty, ux, uy, 0, tlen);
    tracerSeg(b.path('rgb(96,214,240)', 0.3, 'lighter', 2.2), p.x, p.y, ux, uy, len, len + 22);
    tracerSeg(b.path('rgb(90,214,242)', 0.95, 'lighter', 5.6), p.x, p.y, ux, uy, 0, len);
    if (twin) tracerSeg(b.path('rgb(90,214,242)', 0.8, 'lighter', 4.8), tx, ty, ux, uy, 0, tlen);
    tracerSeg(b.path('#F2FFFF', 1, 'source-over', 2.6), p.x, p.y, ux, uy, 0.5, len * 0.72);
    if (twin) tracerSeg(b.path('#E6FCFF', 0.95, 'source-over', 2.2), tx, ty, ux, uy, 0.5, tlen * 0.66);
    // Hot round at the head + a soft cyan bloom (the newest few only: a long burst stays cheap).
    b.circle('#FFFFFF', 1, p.x + ux * 0.6, p.y + uy * 0.6, curving ? 2.6 : 2.2);
    if (n++ < 6) glowInto(b, 'cyan', p.x, p.y, curving ? 15 : 12, 0.85);
  }
  if (!n) return;
  ctx.lineCap = 'round';
  b.flush(ctx);
  ctx.lineCap = 'butt';
}

// ---------------------------------------------------------------------------------------------
// Explosions: flash -> fireball -> black smoke -> debris, each stage in its own shape language.
// Everything is accumulated into union-fill batches (one fill per style, see FillBatch) plus a
// few budgeted sprites for the newest blasts, so a carpet of blasts costs a few dozen draw ops.

const SMOKE_PALE = 'rgb(150,142,136)';
const BLAST_SMOKE = 'rgb(50,43,38)', BLAST_SMOKE_TOP = 'rgb(100,90,80)', AIR_SMOKE = 'rgb(72,63,56)', DUST_TONE = 'rgb(208,172,124)';
const blastSeed = (e: Explosion) => hash01(e.x * 0.731 + e.y * 1.913 + e.maxLife * 17.3);
const easeOut = (k: number) => 1 - (1 - Math.min(1, k / 0.4)) ** 3;

// Draw-order layers for one explosion pass.
const bBack = new FillBatch();   // scene bloom (additive), shock rings
const bSmoke = new FillBatch();  // soft vector smoke
const bFire = new FillBatch();   // vector fireballs
const bLight = new FillBatch();  // fireball glow (additive)
const bFlash = new FillBatch();  // flak flash cores (over the fireballs)
const bFront = new FillBatch();  // flash streaks, spark streaks (additive)
/** White-flash stage: held at full strength for FLASH_HOLD s, then gone in FLASH_FADE s (about three frames). */
const FLASH_HOLD = 0.03, FLASH_FADE = 0.035;
interface PendingSprite { kind: 0 | 1; x: number; y: number; r: number; a: number; heat: number; v: number; col: string; lit: boolean; tilt: number; }
const smokeSprites: PendingSprite[] = [], fireSprites: PendingSprite[] = [], backGlows: PendingSprite[] = [], lightGlows: PendingSprite[] = [];
const spritePool: PendingSprite[] = [];
function pending(list: PendingSprite[]): PendingSprite {
  const s = spritePool.pop() ?? { kind: 0, x: 0, y: 0, r: 0, a: 0, heat: 0, v: 0, col: '', lit: false, tilt: 0 };
  list.push(s);
  return s;
}
function releaseSprites(list: PendingSprite[]) { for (const s of list) spritePool.push(s); list.length = 0; }

/**
 * Big glows get the smooth sprite while the 'glow' budget lasts; small ones are batched bands. A big
 * glow without budget is skipped unless `bands` (stacked hard-edged bands read as a pale disc).
 */
function glow(b: FillBatch, list: PendingSprite[], kind: GlowKind, x: number, y: number, r: number, alpha: number, bands = true) {
  if (alpha <= 0.02) return;
  if (r >= 34 && spend('glow')) { const s = pending(list); s.col = kind; s.x = x; s.y = y; s.r = r; s.a = alpha; }
  else if (r < 34 || bands) glowInto(b, kind, x, y, r, r >= 34 ? alpha * 0.55 : alpha);
}
function drawGlowSprites(ctx: CanvasRenderingContext2D, list: PendingSprite[]) {
  if (!list.length) return;
  ctx.globalCompositeOperation = 'lighter';
  for (const s of list) { ctx.globalAlpha = Math.min(1, s.a); ctx.drawImage(getGlow(s.col as GlowKind), s.x - s.r, s.y - s.r, s.r * 2, s.r * 2); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  releaseSprites(list);
}

/** One smoke puff: a soft sprite if the 'expl' budget allows and the puff is big enough, else a batched vector puff. */
function blastPuff(sprite: boolean, col: string, variant: number, x: number, y: number, r: number, alpha: number, fireLit = false, tilt = 0) {
  if (alpha <= 0.03 || r < 0.6) return;
  if (sprite && r >= 9 && spend('expl')) {
    const s = pending(smokeSprites);
    s.x = x; s.y = y; s.r = r; s.a = alpha; s.v = variant; s.col = col; s.lit = fireLit; s.tilt = tilt;
  } else puffInto(bSmoke, col, x, y, r * 0.95, alpha, variant * 1.37, fireLit);
}

/** Smoke behind the fireball: rising black column + rolling dust skirt, or an air burst's flak ring. */
function blastSmoke(e: Explosion, seed: number, detail: boolean, spriteOK = detail) {
  const k = clamp(1 - e.life / e.maxLife, 0, 1), age = e.maxLife - e.life, R = e.radius;
  const rnd = (i: number) => hash01(seed * 1013 + i * 7.31);
  const vb = Math.floor(seed * 97);
  const grounded = e.kind !== 'air', big = e.kind === 'big';
  const ease = easeOut(k);
  const smokeK = smoothstep(0.05, 0.36, k), fade = 1 - smoothstep(0.7, 1, k) * 0.55;
  if (grounded) {
    // Black smoke column boiling up out of the fireball: mixed puff sizes, dense low, thinning up.
    const n = detail ? (big ? 6 : 4) : 2;
    for (let j = 0; j < n; j++) {
      const hj = j / (n - 1);
      const rise = R * (0.25 + hj * (big ? 2.0 : 1.6)) * (0.3 + 0.7 * ease) + age * 30 * hj;
      const sizeMix = j % 3 === 0 ? 1.25 : j % 3 === 1 ? 0.74 : 1;
      const r = R * (0.27 + 0.17 * hj) * (0.5 + 0.8 * k) * sizeMix;
      const low = 0.45 + 0.55 * smoothstep(12, 70, rise); // thin near the ground, thick once it has risen
      blastPuff(spriteOK && j % 2 === 1, hj > 0.6 ? BLAST_SMOKE_TOP : BLAST_SMOKE, vb + j, e.x + (rnd(j) - 0.5) * R * 0.6 + k * R * 0.35 * hj, e.y - rise, r,
        smokeK * fade * (0.98 - 0.3 * hj) * low, k < 0.55 && hj < 0.5, (rnd(j + 50) - 0.5) * 0.5);
    }
    // Rolling dust skirt low along the sand: thin, so it never buries the ground band.
    if (detail && k < 0.95) {
      for (let j = 0; j < 4; j++) {
        const side = j % 2 ? 1 : -1, tier = j >> 1;
        const d = R * (0.3 + (0.35 + 0.65 * tier / 2) * ease * (big ? 1.6 : 1.3)) * (0.85 + 0.3 * rnd(j + 30));
        const r = R * (0.2 + 0.24 * k) * (0.8 + 0.4 * rnd(j + 40)) * (1 - tier * 0.15);
        blastPuff(false, DUST_TONE, vb + j + 11, e.x + side * d, e.y - r * 0.45, r, (1 - k) * 0.5);
      }
    }
  } else {
    // Air burst: a ragged ring of dark flak smoke, underlit by the burst so each puff has a lit rim.
    for (let j = 0; j < 6; j++) {
      const ang = (j / 6) * TAU + rnd(j + 3) * 0.9, d = R * (0.25 + 0.52 * ease) * (0.75 + 0.5 * rnd(j + 11));
      const r = R * (0.22 + 0.3 * k) * (j % 3 === 0 ? 1.25 : 0.8 + 0.3 * rnd(j + 5));
      blastPuff(spriteOK && j % 3 === 0, AIR_SMOKE, vb + j, e.x + Math.cos(ang) * d, e.y + Math.sin(ang) * d * 0.82 - k * R * 0.3, r, smokeK * fade * 0.9, k < 0.62, ang + Math.PI / 2);
    }
  }
}

/** Fireball geometry shared by the fire and light passes. */
function fireballAt(e: Explosion, k: number) {
  // Each blast gets its own size (0.8-1.2x), so a carpet never stamps a row of equal discs.
  const fk = k / 0.92, F = e.radius * (0.36 + 0.46 * easeOut(k)) * (0.8 + 0.4 * hash01(blastSeed(e) * 3.7 + 0.2));
  const cy = e.kind !== 'air' ? e.y - F * (0.55 + 0.75 * fk) : e.y - F * 0.3 * fk;
  return { fk, F, cy };
}

/** A fireball: a lobed gradient sprite while the 'fire' budget lasts, else a batched vector ball. */
function fireball(sprite: boolean, x: number, y: number, F: number, heat: number, variant: number, alpha: number) {
  if (F < 0.5 || alpha <= 0.03) return;
  // Small, cooling lobes have charred into fire-lit black smoke by now.
  if (!sprite && F < 16 && heat > 2) { puffInto(bFire, BLAST_SMOKE, x, y, F * 1.1, alpha * 0.9, variant * 1.7, true); return; }
  if (sprite && F > 8 && spend('fire')) {
    const s = pending(fireSprites);
    s.x = x; s.y = y; s.r = F; s.heat = heat; s.v = variant; s.a = alpha;
  } else fireballInto(bFire, x, y, F, heat, variant, alpha);
}

/** Lobed gradient fireball: white-hot, cools to orange and deep red, then chars into black smoke while lobes tear away. */
function blastFire(e: Explosion, seed: number, detail: boolean, lite = false, spriteOK = detail) {
  const k = clamp(1 - e.life / e.maxLife, 0, 1);
  if (k >= 0.92) return;
  const { fk, F, cy } = fireballAt(e, k);
  const grounded = e.kind !== 'air';
  const rnd = (i: number) => hash01(seed * 1013 + i * 7.31);
  const heat = clamp(fk * 3.3 - 0.1, 0, 3);
  const a = 1 - smoothstep(0.72, 1, fk);
  const vb = Math.floor(seed * 89);
  if (detail && fk > 0.18) {
    const lk = smoothstep(0.18, 0.8, fk);
    for (let i = 0; i < 3; i++) {
      const ang = grounded ? -Math.PI * (0.12 + 0.76 * rnd(i + 21)) : rnd(i + 21) * TAU;
      const d = F * (0.45 + 0.7 * lk);
      fireball(i === 0, e.x + Math.cos(ang) * d * 1.1, cy + Math.sin(ang) * d - lk * F * 0.35, F * (0.52 - 0.14 * lk), heat + 0.5, vb + i + 1, a * smoothstep(0.18, 0.3, fk));
    }
  }
  // The oldest blasts of a carpet char faster and sooner: a smoke-wrapped, cooling three-layer ball.
  if (lite && !detail) { fireballInto(bFire, e.x, cy, F * (1 + 0.12 * fk), Math.min(3, heat + 0.8), vb, a * (1 - smoothstep(0.5, 0.88, fk)), 3); return; }
  fireball(spriteOK, e.x, cy, F * (1 + 0.12 * fk), heat, vb, a);
}

/**
 * Shock ring (behind), fireball glow and the white flash (over the fireball). The flash is a
 * short additive starburst no bigger than the victim (<= ~56 px across), soft-edged and gone in
 * about three frames, so the unit stays readable while it breaks apart; big blasts add a soft
 * warm bloom. Never an opaque or hard-edged disc.
 */
function blastLight(e: Explosion, seed: number, detail: boolean, ring = true) {
  const k = clamp(1 - e.life / e.maxLife, 0, 1);
  const R = e.radius;
  const grounded = e.kind !== 'air';
  const big = e.kind === 'big';
  const rnd = (i: number) => hash01(seed * 1013 + i * 7.31);
  const fy = e.y - (grounded ? R * 0.3 : 0);
  const age = e.maxLife - e.life;
  // Shock ring (skipped for the oldest blasts of a carpet: they are lost in the smoke anyway).
  if (ring && k < (grounded ? 0.45 : 0.32)) {
    const kk = k / (grounded ? 0.45 : 0.32), f = 1 - kk, lw = Math.round((1 + 2 * f) * 2) / 2;
    if (grounded) {
      // A flat dust ring racing out along the ground.
      const rx = R * (0.5 + kk * (big ? 1.9 : 1.5)), ry = rx * 0.18;
      let p = bBack.path('rgb(60,30,14)', 0.36 * f, 'source-over', lw + 2); p.moveTo(e.x + rx, e.y + 1); p.ellipse(e.x, e.y + 1, rx, ry, 0, 0, TAU);
      p = bBack.path('rgb(255,236,204)', 0.8 * f, 'source-over', lw); p.moveTo(e.x + rx, e.y); p.ellipse(e.x, e.y, rx, ry, 0, 0, TAU);
    } else {
      // Air burst: a broken, warm pressure ring (three arcs), never a closed bubble outline.
      const rr = R * (0.4 + kk * 0.85), p = bBack.path('rgb(255,214,160)', 0.55 * f, 'source-over', Math.max(1, lw - 0.5));
      const a0 = rnd(140) * TAU;
      for (let i = 0; i < 3; i++) {
        const s0 = a0 + i * (TAU / 3), s1 = s0 + TAU / 3 * (0.45 + 0.25 * rnd(i + 141));
        p.moveTo(e.x + Math.cos(s0) * rr, e.y + Math.sin(s0) * rr); p.arc(e.x, e.y, rr, s0, s1);
      }
    }
  }
  if (detail && k < 0.5) {
    // Fire light around the young fireball: one soft sprite (skipped when the budget is out).
    const { F, cy } = fireballAt(e, k), f = 1 - k / 0.5;
    glow(bLight, lightGlows, 'ember', e.x, cy, Math.min(70, F * 1.5), f * 0.36, false);
  }
  if (big && k < 0.3) glow(bLight, lightGlows, 'warm', e.x, fy, Math.min(84, R * 1.5), (1 - k / 0.3) * 0.42, false);
  // Flash stage: a white-hot starburst for FLASH_HOLD s, gone FLASH_FADE s later.
  if (age < FLASH_HOLD + FLASH_FADE) {
    const f = (age < FLASH_HOLD ? 1 : 1 - (age - FLASH_HOLD) / FLASH_FADE) * (reducedMotion?.matches ? 0.45 : 1);
    const fr = Math.min(28, R * (big ? 0.62 : 0.5)) * (0.85 + 0.3 * Math.min(1, age / FLASH_HOLD)) * (detail ? 1 : 0.8);
    const fl = pending(flashes);
    fl.x = e.x; fl.y = fy; fl.r = fr; fl.a = f; fl.tilt = rnd(150) * TAU;
    if (detail) {
      // A few thin streaks shooting out of the burst (short, within ~1.4x the flash).
      const p = bFront.path('#FFF6DC', f * 0.7, 'lighter');
      const n = big ? 4 : grounded ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const ang = grounded ? -Math.PI * (0.06 + 0.88 * rnd(i + 60)) : rnd(i + 60) * TAU;
        const r0 = fr * 0.35, r1 = fr * (1.1 + 0.5 * rnd(i + 70));
        const w = 0.8 + 0.8 * rnd(i + 80);
        const ca = Math.cos(ang), sa = Math.sin(ang);
        p.moveTo(e.x + ca * r0 - sa * w, fy + sa * r0 + ca * w);
        p.lineTo(e.x + ca * r1, fy + sa * r1);
        p.lineTo(e.x + ca * r0 + sa * w, fy + sa * r0 - ca * w);
        p.closePath();
      }
    }
  }
  // Air bursts: thin spark streaks flying out of the burst (after the flash, so the two never stack into a star).
  if (!grounded && k > 0.12 && k < 0.45) {
    const f = 1 - k / 0.45, p = bFront.path('#FFB24A', f * 0.8, 'lighter', 1.1);
    for (let i = 0; i < 6; i++) {
      const ang = rnd(i + 80) * TAU, r0 = R * (0.45 + k * 1.4), r1 = r0 + R * (0.1 + 0.16 * rnd(i + 90)) * f;
      p.moveTo(e.x + Math.cos(ang) * r0, e.y + Math.sin(ang) * r0); p.lineTo(e.x + Math.cos(ang) * r1, e.y + Math.sin(ang) * r1);
    }
  }
}
/** Flash starbursts of this frame (additive sprites; tiny vector cores if the canvas has no sprite). */
const flashes: PendingSprite[] = [];
function drawFlashes(ctx: CanvasRenderingContext2D) {
  if (!flashes.length) return;
  ctx.globalCompositeOperation = 'lighter';
  const spr = getFlash();
  for (const s of flashes) {
    ctx.globalAlpha = Math.min(1, s.a);
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.tilt);
    ctx.drawImage(spr, -s.r, -s.r, s.r * 2, s.r * 2);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  releaseSprites(flashes);
}

/** Procedural debris thrown by a blast (into the shared chunk queue): vehicle pieces, plus sand clods from ground blasts. */
function blastDebris(e: Explosion, seed: number) {
  const k = clamp(1 - e.life / e.maxLife, 0, 1);
  if (k > 0.97) return;
  const age = e.maxLife - e.life, R = e.radius, grounded = e.kind !== 'air', big = e.kind === 'big', sc = R / 56;
  const rnd = (i: number) => hash01(seed * 1013 + i * 7.31);
  const t = age + 0.02, shrink = 1 - smoothstep(0.75, 1, k) * 0.6;
  for (let i = 0; i < (big ? 9 : 6); i++) {
    const ang = grounded ? -Math.PI * (0.1 + 0.8 * rnd(i + 20)) : rnd(i + 20) * TAU;
    const sp = R * (2.8 + 3.4 * rnd(i + 30));
    const vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp + 760 * t;
    const x = e.x + vx * t, y = e.y - (grounded ? 4 : 0) + Math.sin(ang) * sp * t + 380 * t * t;
    if (grounded && y > e.y + 2) continue;
    // Air bursts shed blades and skin panels; ground blasts mix vehicle parts with sand clods.
    const h = rnd(i + 50);
    const shape = grounded ? (h < (big ? 0.18 : 0.4) ? Chunk.Clod : h < 0.52 ? Chunk.Panel : h < 0.66 ? Chunk.Track : h < 0.78 ? Chunk.Wheel : h < 0.88 ? Chunk.Blade : Chunk.Shard)
      : h < 0.3 ? Chunk.Blade : h < 0.66 ? Chunk.Panel : Chunk.Shard;
    const cls = shape === Chunk.Clod ? 2 : rnd(i + 55) < 0.28 ? 1 : rnd(i + 56) < 0.3 ? 3 : 0;
    const size = (1.5 + 2.3 * rnd(i + 40)) * Math.max(0.75, sc) * shrink * (shape === Chunk.Blade ? 0.9 : shape === Chunk.Wheel ? 0.8 : 1);
    pushShard(x, y, vx, vy, size, age * (5 + 8 * rnd(i + 45)) + rnd(i + 46) * TAU, i % 4 === 0 && shape !== Chunk.Clod, cls, shape);
  }
}

// ---- Flak ---------------------------------------------------------------------------------------
// WWII AA airburst: a quick white-orange flash core, then a small dark, ragged, lingering smoke
// puff with a few sparks thrown out. 12-22 px whatever radius the sim gives the burst, vector only
// (batched), and past FLAK_DETAIL bursts the older ones drop to a single cheap puff.
const FLAK_DETAIL = 10;
const flakSmoke = new FillBatch();
const FLAK_LOBES: ReadonlyArray<readonly [number, number, number]> = [[-0.42, 0.1, 0.52], [0.36, 0.16, 0.5], [0.04, -0.3, 0.56], [0.5, -0.24, 0.32], [-0.36, -0.3, 0.34]];
function flakBurst(e: Explosion, seed: number, detail: boolean) {
  // S: the burst's on-screen diameter, 12-22 px for any sim radius (14 for a shell's fuse, ~38 for explode()).
  const S = clamp(12 + (e.radius - 14) * 0.42, 12, 22), R = S * 0.5, age = e.maxLife - e.life, k = clamp(age / e.maxLife, 0, 1);
  const rnd = (i: number) => hash01(seed * 1013 + i * 7.31);
  const flashEnd = Math.min(0.06, e.maxLife * 0.22), coreEnd = Math.min(0.16, e.maxLife * 0.45);
  // Smoke puff: swells and drifts up a little, dense then thinning; ragged lobes, dark heart, lit cap.
  const sk = smoothstep(0, coreEnd * 1.2, age), fade = 1 - smoothstep(0.55, 1, k);
  const pr = R * (0.7 + 0.45 * sk + 0.2 * k), al = 0.92 * sk * fade * (detail ? 1 : 0.8);
  const cx = e.x + (rnd(1) - 0.5) * 3, cy = e.y - k * R * 0.35;
  if (al > 0.05) {
    if (!detail) flakSmoke.circle('rgb(44,40,40)', al * 0.8, cx, cy, pr * 0.8);
    else {
      const body = flakSmoke.path('rgb(42,38,38)', al * 0.88), heart = flakSmoke.path('rgb(24,21,21)', al * 0.45), cap = flakSmoke.path('rgb(122,114,108)', al * 0.5);
      const flip = rnd(2) < 0.5 ? -1 : 1;
      for (let i = 0; i < FLAK_LOBES.length; i++) {
        const [ox, oy, rr] = FLAK_LOBES[i]!, lx = cx + ox * pr * flip, ly = cy + oy * pr, lr = rr * pr * (0.85 + 0.3 * rnd(i + 3));
        body.moveTo(lx + lr, ly); body.arc(lx, ly, lr, 0, TAU);
        if (oy < -0.2) { const qx = lx + lr * 0.25, qy = ly - lr * 0.35, qr = lr * 0.42; cap.moveTo(qx + qr, qy); cap.arc(qx, qy, qr, 0, TAU); }
      }
      heart.moveTo(cx + pr * 0.42, cy + pr * 0.22); heart.ellipse(cx, cy + pr * 0.22, pr * 0.42, pr * 0.28, 0, 0, TAU);
      // ragged wisps torn off the rim
      for (let i = 0; i < 3; i++) {
        const ang = rnd(i + 9) * TAU, d = pr * (0.95 + 0.25 * k), wr = pr * (0.14 + 0.08 * rnd(i + 12));
        body.moveTo(cx + Math.cos(ang) * d + wr, cy + Math.sin(ang) * d * 0.8); body.arc(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d * 0.8, wr, 0, TAU);
      }
    }
  }
  // Flash: white-hot pinpoint inside an orange fire core that shrinks back into the smoke.
  if (age < coreEnd) {
    const ck = age / coreEnd, f = (1 - ck) * (reducedMotion?.matches ? 0.5 : 1);
    if (detail) glowInto(bLight, 'warm', e.x, e.y, R * (2.4 + 0.8 * ck), f * 0.8);
    bFlash.circle('#FF8A24', f, e.x, e.y, R * (0.95 - 0.45 * ck));
    bFlash.circle('#FFD25A', f, e.x, e.y, R * (0.68 - 0.36 * ck));
    if (age < flashEnd) bFlash.circle('#FFFFFF', 1, e.x, e.y, R * 0.46 * (0.8 + 0.4 * age / flashEnd));
  }
  // A few sparks thrown out of the burst.
  if (detail && age < 0.3 && k < 0.8) {
    const t = age + 0.02, p = bFront.path('#FFC25A', Math.min(1, 1.3 - age * 3.2), 'lighter', 1.3);
    for (let i = 0; i < 4; i++) {
      const ang = rnd(i + 20) * TAU, sp = R * (9 + 7 * rnd(i + 25)), d = sp * t, l = Math.min(7, sp * 0.03 + 2);
      const sx = e.x + Math.cos(ang) * d, sy = e.y + Math.sin(ang) * d + 60 * t * t;
      p.moveTo(sx, sy); p.lineTo(sx - Math.cos(ang) * l, sy - Math.sin(ang) * l);
    }
  }
}

export function drawExplosions(ctx: CanvasRenderingContext2D, g: Game) {
  const ex = g.explosions;
  ctx.save();
  // FX sprites are soft and mostly upscaled: bilinear ('medium') rasters at about half the cost of bicubic.
  ctx.imageSmoothingQuality = 'medium';
  // Keep blast light out of the bedrock strip (HUD lives there).
  ctx.beginPath(); ctx.rect(-40, -40, W + 80, BEDROCK_Y + 40); ctx.clip();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Only the three newest blasts (two in a carpet strike) get dust skirts, debris, fire lobes, flash
  // streaks and sprites (draw-op budget); the newest FLAK_DETAIL flak bursts get the full puff.
  let live = 0, flak = 0;
  for (const e of ex) if (e.life > 0) { if (e.kind === 'flak') flak++; else live++; }
  let rank = live, frank = flak; // newest has rank 1
  for (const e of ex) {
    if (e.life <= 0) continue;
    const seed = blastSeed(e);
    if (e.kind === 'flak') { flakBurst(e, seed, frank-- <= FLAK_DETAIL); continue; }
    const r = rank--, detail = r <= (live > 6 ? 2 : 3);
    // The five newest blasts may use soft sprites (budget permitting): a carpet keeps real fireballs.
    blastSmoke(e, seed, detail, r <= 5);
    blastFire(e, seed, detail, r > 6, r <= 5);
    blastLight(e, seed, detail, r <= 8);
    if (detail) blastDebris(e, seed);
  }
  bBack.flush(ctx);
  drawGlowSprites(ctx, backGlows);
  bSmoke.flush(ctx);
  flakSmoke.flush(ctx);
  for (const s of smokeSprites) smokeSprite(ctx, s.col, s.v, s.x, s.y, s.r, s.a, s.lit, s.tilt);
  releaseSprites(smokeSprites);
  bFire.flush(ctx);
  for (const s of fireSprites) drawFireballSprite(ctx, s.x, s.y, s.r, s.heat, s.v, s.a);
  releaseSprites(fireSprites);
  bLight.flush(ctx);
  drawGlowSprites(ctx, lightGlows);
  bFlash.flush(ctx);
  drawFlashes(ctx);
  bFront.flush(ctx);
  flushShards(ctx);
  ctx.restore();
}

/** Fireball sprite (budget already spent), crossfading to the next heat stage when a spare sprite is left. */
function drawFireballSprite(ctx: CanvasRenderingContext2D, x: number, y: number, F: number, heat: number, variant: number, alpha: number) {
  const h = clamp(heat, 0, 3), i = Math.floor(h), f = h - i;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(getFireball(variant, i), x - F * 1.1, y - F, F * 2.2, F * 2);
  if (f > 0.2 && i < 3 && fxBudget.fire > 2 && spend('fire')) {
    ctx.globalAlpha = Math.min(1, alpha * f);
    ctx.drawImage(getFireball(variant + 1, i + 1), x - F * 1.1, y - F, F * 2.2, F * 2);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------------------------
// Debris chunks: one shared queue of tumbling vehicle pieces in muted wreck colours (charcoal,
// rust, scorched olive) with a light edge catching the sky. Shapes: bent scrap, skin panels,
// rotor-blade / spar slivers, linked track plates, road wheels, and sand clods. Hot pieces glow
// along one edge and trail a short grey smoke wisp: no bright tail, no dot head, so debris never
// reads as a falling munition (darts and capsules are reserved for real projectiles).
const enum Chunk { Shard = 0, Panel = 1, Blade = 2, Track = 3, Wheel = 4, Clod = 5 }
const SHARD_MAX = 160;
const shX = new Float32Array(SHARD_MAX), shY = new Float32Array(SHARD_MAX), shVX = new Float32Array(SHARD_MAX), shVY = new Float32Array(SHARD_MAX);
const shS = new Float32Array(SHARD_MAX), shR = new Float32Array(SHARD_MAX), shHot = new Uint8Array(SHARD_MAX), shC = new Uint8Array(SHARD_MAX), shK = new Uint8Array(SHARD_MAX);
let shN = 0;
/** cls: 0 charcoal, 1 rust, 2 sand, 3 scorched olive. shape: a Chunk. */
function pushShard(x: number, y: number, vx: number, vy: number, s: number, rot: number, hot: boolean, cls: number, shape: Chunk = Chunk.Shard) {
  if (shN >= SHARD_MAX || s < 0.4) return;
  shX[shN] = x; shY[shN] = y; shVX[shN] = vx; shVY[shN] = vy; shS[shN] = s; shR[shN] = rot; shHot[shN] = hot ? 1 : 0;
  shC[shN] = cls; shK[shN] = cls === 2 ? Chunk.Clod : shape; shN++;
}
type Poly = ReadonlyArray<readonly [number, number]>;
// Outlines in units of the piece size; the light edge runs from point EDGE[shape][0] to [1].
const SHAPES: ReadonlyArray<ReadonlyArray<Poly>> = [
  [[[1.25, 0.15], [0.35, 0.72], [-0.95, 0.5], [-0.8, -0.42], [0.45, -0.78]], [[1.1, -0.3], [0.7, 0.55], [-0.6, 0.78], [-1.15, -0.05], [-0.2, -0.62]]],
  [[[1.55, -0.62], [1.45, 0.48], [0.05, 0.72], [-1.5, 0.52], [-1.6, -0.48], [0.02, -0.28]], [[1.4, -0.4], [1.6, 0.35], [-0.2, 0.62], [-1.45, 0.66], [-1.3, -0.55], [0.1, -0.7]]],
  [[[2.3, -0.12], [2.1, 0.22], [-2.05, 0.3], [-2.3, -0.04], [-1.95, -0.22], [1.95, -0.3]], [[2.0, 0.05], [1.7, 0.3], [-1.6, 0.18], [-2.2, 0.32], [-2.3, -0.1], [1.8, -0.24]]],
];
const EDGE: ReadonlyArray<readonly [number, number]> = [[4, 0], [4, 5], [4, 5]];
const CLOD_PTS: Poly = [[0.95, 0.1], [0.2, 0.85], [-0.85, 0.45], [-0.7, -0.6], [0.5, -0.75]];
const SHARD_BODY = ['#2E2926', '#6A3C26', '#B89064', '#4C4934'] as const;
const shardBatch = new FillBatch();
function polyInto(p: Path2D, pts: Poly, x: number, y: number, c: number, sn: number, sx = 1) {
  for (let j = 0; j < pts.length; j++) {
    const u = pts[j]![0] * sx, v = pts[j]![1], px = x + u * c - v * sn, py = y + u * sn + v * c;
    if (j) p.lineTo(px, py); else p.moveTo(px, py);
  }
  p.closePath();
}
function flushShards(ctx: CanvasRenderingContext2D) {
  if (!shN) return;
  const b = shardBatch;
  const dust = b.path('rgb(206,172,124)', 0.26);
  const wisp = b.path('rgb(104,96,90)', 0.28, 'source-over', 2.8);
  const bodies = [b.path(SHARD_BODY[0], 1), b.path(SHARD_BODY[1], 1), b.path(SHARD_BODY[2], 1), b.path(SHARD_BODY[3], 1)];
  const hub = b.path('#16120F', 1);
  const edge = b.path('rgb(228,214,192)', 0.72, 'source-over', 0.9);
  const hotEdge = b.path('#E8582A', 0.85, 'lighter', 1.1);
  // LOD: in a debris-heavy frame (a carpet strike throws 100+ pieces) only the bigger pieces keep
  // their edge and wisp; every piece keeps its tumbling silhouette.
  const busy = shN > 48, edgeMin = busy ? 2.6 : 1.6, minSize = shN > 72 ? 1.3 : 0;
  for (let i = 0; i < shN; i++) {
    const x = shX[i]!, y = shY[i]!, vx = shVX[i]!, vy = shVY[i]!, s = shS[i]!, shape = shK[i]! as Chunk;
    const hot = shHot[i] === 1;
    if (s < minSize && !hot) continue; // a debris storm drops its tiniest specks
    const sp = Math.hypot(vx, vy) || 1, ux = vx / sp, uy = vy / sp;
    const rot = shR[i]!, c = Math.cos(rot) * s, sn = Math.sin(rot) * s, body = bodies[shC[i]!]!;
    if (shape === Chunk.Clod) {
      if (sp > 90 && s > 1.4) {
        // Faint dust streak behind a flying clod.
        const L = Math.min(14, sp * 0.028), w = s * 0.55;
        dust.moveTo(x - uy * w, y + ux * w); dust.lineTo(x - ux * L, y - uy * L); dust.lineTo(x + uy * w, y - ux * w); dust.closePath();
      }
      polyInto(body, CLOD_PTS, x, y, c, sn);
      continue;
    }
    // Hot pieces trail a short, soft smoke wisp (grey, curling up as it lags), never a fiery tail.
    if (hot && (!busy || s > 1.8) && sp > 30) {
      const L = Math.min(9, 3 + sp * 0.012) * Math.min(1.3, s / 2.6 + 0.5);
      const w0 = x - ux * s * 0.7, h0 = y - uy * s * 0.7;
      wisp.moveTo(w0, h0); wisp.quadraticCurveTo(w0 - ux * L * 0.6 + uy * L * 0.2, h0 - uy * L * 0.6 - L * 0.25, w0 - ux * L, h0 - uy * L - L * 0.55);
    }
    const showEdge = s > edgeMin;
    if (shape === Chunk.Wheel) {
      // Road wheel / tyre tumbling: a disc foreshortened by its spin, dark hub, lit rim.
      const rx = s * 1.05, ry = s * (0.35 + 0.65 * Math.abs(Math.cos(rot * 1.3)));
      body.moveTo(x + rx, y); body.ellipse(x, y, rx, ry, rot * 0.2, 0, TAU);
      hub.moveTo(x + rx * 0.4, y); hub.ellipse(x, y, rx * 0.4, ry * 0.4, rot * 0.2, 0, TAU);
      if (showEdge) { edge.moveTo(x - rx * 0.8, y - ry * 0.55); edge.ellipse(x, y, rx * 0.98, ry * 0.98, rot * 0.2, Math.PI * 1.12, Math.PI * 1.88); }
      continue;
    }
    if (shape === Chunk.Track) {
      // Two or three linked track plates, kinked at the pins.
      const n = s > 2.6 ? 3 : 2, kink = Math.sin(rot * 2.1) * 0.35;
      let ax = x - (n - 1) * 0.55 * c, ay = y - (n - 1) * 0.55 * sn;
      for (let k = 0; k < n; k++) {
        const ka = rot + (k - (n - 1) / 2) * kink, kc = Math.cos(ka) * s, ks = Math.sin(ka) * s;
        body.moveTo(ax - 0.5 * kc + 0.42 * ks, ay - 0.5 * ks - 0.42 * kc);
        body.lineTo(ax + 0.5 * kc + 0.42 * ks, ay + 0.5 * ks - 0.42 * kc);
        body.lineTo(ax + 0.5 * kc - 0.42 * ks, ay + 0.5 * ks + 0.42 * kc);
        body.lineTo(ax - 0.5 * kc - 0.42 * ks, ay - 0.5 * ks + 0.42 * kc);
        body.closePath();
        if (showEdge && k !== 1) { const e = edge; e.moveTo(ax - 0.45 * kc + 0.42 * ks, ay - 0.45 * ks - 0.42 * kc); e.lineTo(ax + 0.45 * kc + 0.42 * ks, ay + 0.45 * ks - 0.42 * kc); }
        ax += 1.1 * kc; ay += 1.1 * ks;
      }
      continue;
    }
    const variants = SHAPES[shape]!, v = (Math.floor(s * 7.3 + rot * 0.17) & 1), pts = variants[v]!;
    // Blades and panels flip their apparent width as they tumble (foreshortening).
    const sx = shape === Chunk.Blade ? 1 : 0.75 + 0.25 * Math.abs(Math.cos(rot * 0.7));
    polyInto(body, pts, x, y, c, sn, sx);
    if (showEdge || hot) {
      const [e0, e1] = EDGE[shape]!, P0 = pts[e0]!, P1 = pts[e1]!, e = hot ? hotEdge : edge;
      e.moveTo(x + P0[0] * sx * c - P0[1] * sn, y + P0[0] * sx * sn + P0[1] * c);
      e.lineTo(x + P1[0] * sx * c - P1[1] * sn, y + P1[0] * sx * sn + P1[1] * c);
    }
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  b.flush(ctx);
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  shN = 0;
}
/** Chunk shape for a sim debris particle: the sim's `chunk` hint if present, else picked from its id. */
function chunkOf(p: Particle, cls: number): Chunk {
  if (cls === 2) return Chunk.Clod;
  const hint = (p as { chunk?: string }).chunk;
  if (hint === 'blade') return Chunk.Blade;
  if (hint === 'panel') return Chunk.Panel;
  if (hint === 'track') return Chunk.Track;
  if (hint === 'shard') return Chunk.Shard;
  const h = hash01(p.id * 0.731 + 0.17);
  // Big pieces shed by a downed aircraft are blades and panels; smaller ones a mixed bag.
  if (p.size >= 5) return h < 0.5 ? Chunk.Blade : Chunk.Panel;
  return h < 0.34 ? Chunk.Shard : h < 0.62 ? Chunk.Panel : h < 0.78 ? Chunk.Blade : h < 0.9 ? Chunk.Track : Chunk.Wheel;
}
/** Wreck colour class for a sim debris colour: sand clods, rust/brown, charcoal or scorched olive. */
function chunkClass(p: Particle): number {
  const lum = toneLum(p.color);
  if (lum > 120) return 2;
  if (lum > 60) return 1;
  return hash01(p.id * 1.37) < 0.3 ? 3 : hash01(p.id * 2.11) < 0.3 ? 1 : 0;
}

// ---------------------------------------------------------------------------------------------
// Particles

// Batched particle rendering: the biggest smoke puffs get soft sprites, the rest are batched soft
// vector puffs; fire, sparks and debris are union-filled by style, so a few hundred particles cost
// a few dozen draw ops.
const pSmoke = new FillBatch(), pFire = new FillBatch(), pFront = new FillBatch();
const smokeW: number[] = [];
const spriteList: number[] = [];
// Per-frame smoke draw queue (structure of arrays, no allocation).
const SQ_MAX = 256;
const sqX = new Float32Array(SQ_MAX), sqY = new Float32Array(SQ_MAX), sqR = new Float32Array(SQ_MAX), sqA = new Float32Array(SQ_MAX), sqV = new Float32Array(SQ_MAX);
const sqF = new Uint8Array(SQ_MAX), sqC: string[] = new Array<string>(SQ_MAX).fill('');
let sN = 0;
const isFront = (p: Particle, lost: boolean) => p.kind === 'brass' || (!lost && p.kind === 'smoke' && p.x < 230 && p.y < 400 && p.y > 300);
/** Rotated rectangle (local u0,v0,w,h; rotation given as cos/sin) appended to a path. */
function rquad(p: Path2D, x: number, y: number, c: number, s: number, u0: number, v0: number, w: number, h: number) {
  p.moveTo(x + u0 * c - v0 * s, y + u0 * s + v0 * c);
  p.lineTo(x + (u0 + w) * c - v0 * s, y + (u0 + w) * s + v0 * c);
  p.lineTo(x + (u0 + w) * c - (v0 + h) * s, y + (u0 + w) * s + (v0 + h) * c);
  p.lineTo(x + u0 * c - (v0 + h) * s, y + u0 * s + (v0 + h) * c);
  p.closePath();
}
/** Teardrop (round head at x,y; tip L along unit direction dx,dy) appended to a path. */
function teardrop(p: Path2D, x: number, y: number, r: number, dx: number, dy: number, L: number) {
  const nx = -dy, ny = dx, a0 = Math.atan2(-ny, -nx);
  p.moveTo(x + nx * r, y + ny * r);
  p.quadraticCurveTo(x + nx * r * 0.55 + dx * L * 0.55, y + ny * r * 0.55 + dy * L * 0.55, x + dx * (r + L), y + dy * (r + L));
  p.quadraticCurveTo(x - nx * r * 0.55 + dx * L * 0.55, y - ny * r * 0.55 + dy * L * 0.55, x - nx * r, y - ny * r);
  p.arc(x, y, r, a0, a0 - Math.PI, true);
  p.closePath();
}
/** Fire blob layers per cooling stage: rim, body, core. */
const FIRE_LAYERS = [['#FF8E26', '#FFD24A', '#FFF8DC'], ['#E8601C', '#FFA832', '#FFE27A'], ['#A8341A', '#E0621E', '#FF9A30']] as const;
const WHITE_HOT = ['#FFE9A6', '#FFFFFF', '#FFFFFF'] as const;
const GLITTER_GLOW = { cyan: '#78E4F5', gold: '#FFCC70', ember: '#FF6A1C' } as const;

export function drawParticles(ctx: CanvasRenderingContext2D, g: Game, a: number, front: boolean) {
  // Once the pit is lost its fire and smoke column are drawn by the bunker layer: keep sim smoke behind it.
  const lost = g.status === 'lost', relief = g.status === 'relief';
  ctx.imageSmoothingQuality = 'medium'; // soft, mostly upscaled sprites (see drawExplosions)
  // Pass 1: smoke. Sprites go to the puffs with the most visual weight (area x opacity).
  smokeW.length = 0; spriteList.length = 0; sN = 0;
  for (const p of g.particles) {
    if (!p.alive || p.life <= 0 || (p.kind !== 'smoke' && p.kind !== 'dust') || isFront(p, lost) !== front || sN >= SQ_MAX) continue;
    const q = smokeParams(p, a);
    if (!q) continue;
    // Victory: the pit's damage smoke thins to a pale smoulder (the position is not burning).
    if (relief && q.x < 240 && q.y > 250 && q.y < 420) { q.alpha *= 0.4; q.col = SMOKE_PALE; q.fireLit = false; }
    if (q.alpha < 0.07) continue;
    sqX[sN] = q.x; sqY[sN] = q.y - q.r * 0.06; sqR[sN] = q.r; sqA[sN] = q.alpha; sqC[sN] = q.col; sqF[sN] = q.fireLit ? 1 : 0; sqV[sN] = p.spin;
    if (q.r >= 9) smokeW.push(q.r * q.r * q.alpha);
    sN++;
  }
  const budget = fxBudget.part;
  let cut = Infinity;
  if (budget > 0) { if (smokeW.length > budget) { smokeW.sort((x, y) => y - x); cut = smokeW[budget - 1]!; } else cut = 0; }
  for (let i = 0; i < sN; i++) {
    const r = sqR[i]!, al = sqA[i]!;
    if (r >= 9 && r * r * al >= cut && spend('part')) spriteList.push(i);
    else puffInto(pSmoke, sqC[i]!, sqX[i]!, sqY[i]!, r * 0.95, al, (sqV[i]! + 8) * 7.21, sqF[i] === 1);
  }
  pSmoke.flush(ctx);
  for (const i of spriteList) smokeSprite(ctx, sqC[i]!, Math.floor((sqV[i]! + 8) * 5.3), sqX[i]!, sqY[i]!, sqR[i]!, sqA[i]!, sqF[i] === 1);
  // Pass 2: fire blobs, sparks, embers and debris, union-filled by style.
  const fb = front ? pFront : pFire;
  for (const p of g.particles) {
    if (!p.alive || p.life <= 0 || p.kind === 'smoke' || p.kind === 'dust' || isFront(p, lost) !== front) continue;
    const k = clamp(p.life / p.maxLife, 0, 1);
    const x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a);
    switch (p.kind) {
      case 'brass': {
        // Spent casings: chunky, outlined and glinting (rotated quads into the style batch), big
        // enough to read as brass at gameplay scale.
        const s = p.size * 1.5, al = Math.min(1, k * 3), c = Math.cos(p.angle), sn = Math.sin(p.angle);
        rquad(fb.path('#3E2808', al), x, y, c, sn, -s * 1.35, -s * 0.62, s * 2.7, s * 1.24);
        rquad(fb.path(p.color, al), x, y, c, sn, -s * 1.1, -s * 0.42, s * 2.2, s * 0.84);
        rquad(fb.path('#B88A2E', al), x, y, c, sn, -s * 1.1, s * 0.1, s * 2.2, s * 0.32);
        rquad(fb.path('#FFF6D0', al), x, y, c, sn, -s * 0.9, -s * 0.38, s * 1.6, s * 0.3);
        const glint = Math.cos(p.angle * 2);
        if (glint > 0.4) glowInto(fb, 'gold', x, y, 6, (glint - 0.4) * 1.7 * k);
        break;
      }
      case 'rag': drawParticle(ctx, p, a); break;
      case 'debris': {
        const cls = chunkClass(p), shape = chunkOf(p, cls);
        const sp = Math.hypot(p.vx, p.vy);
        // Big aircraft pieces (rotor blades, panels) always trail smoke; a third of the rest are hot.
        const hot = cls !== 2 && k > 0.25 && sp > 40 && (p.size >= 5 || hash01(p.id * 3.3) < 0.3);
        pushShard(x, y, p.vx, p.vy, p.size * (cls === 2 ? 0.85 : shape === Chunk.Blade ? 1.05 : 1.15) * Math.min(1, k * 3), p.angle, hot, cls, shape);
        break;
      }
      case 'fire': {
        // Flame lick: a teardrop that trails upward (fire rises), rim/body/core per cooling stage;
        // hot ones also bloom additively.
        // Blast-core fire is white-hot for its first instant (the white-flash stage), then yellow, orange, red.
        const young = (1 - k) * p.maxLife < FLASH_HOLD && (p.color === COLORS.fireCore || p.vx * p.vx + p.vy * p.vy > 4900);
        const stage = k > 0.62 ? 0 : k > 0.3 ? 1 : 2, aa = k > 0.5 ? 1 : 0.6, cols = young ? WHITE_HOT : FIRE_LAYERS[stage]!;
        const r = Math.max(0.6, p.size) * 0.9 * (0.84 + 0.16 * Math.sin(clock * 47 + p.spin * 11));
        if (stage === 0 && r > 4.5) { const pb = fb.path('#FF9A3A', 0.28 * aa, 'lighter'); const rr = r * 2; pb.moveTo(x + rr, y); pb.arc(x, y, rr, 0, TAU); }
        let dx = -p.vx * 0.004, dy = -1;
        const dl = Math.hypot(dx, dy); dx /= dl; dy /= dl;
        const L = r * (0.7 + 0.35 * Math.sin(clock * 23 + p.spin * 5)) * (stage === 0 ? 0.7 : stage === 1 ? 1.4 : 1.1);
        // Rim over, body and core additive: licks blend into the fireball instead of sitting on it as flat drops.
        teardrop(fb.path(cols[0], 0.72 * aa), x, y, r, dx, dy, L);
        if (r > 3.2 && stage < 2) teardrop(fb.path(cols[1], 0.8 * aa, 'lighter'), x + dx * r * 0.12, y + dy * r * 0.12, r * 0.64, dx, dy, L * 0.62);
        if (r > 4.5 && stage === 0) fb.circle(cols[2], 0.9 * aa, x + dx * r * 0.15, y + dy * r * 0.15, r * 0.3, 'lighter');
        break;
      }
      case 'spark': {
        if (p.maxLife > 0.9) {
          // Long-lived sparks are drifting embers / victory glitter: twinkling glints, not rain streaks.
          const glow = p.color === COLORS.relief ? GLITTER_GLOW.cyan : p.color === COLORS.warning ? GLITTER_GLOW.gold : GLITTER_GLOW.ember;
          const tw = (0.55 + 0.45 * Math.sin(clock * 17 + p.spin * 9)) * Math.min(1, k * 1.6);
          const r = p.size * 3 * tw, gp = fb.path(glow, 0.24, 'lighter');
          gp.moveTo(x + r, y); gp.arc(x, y, r, 0, TAU);
          const sz = p.size * (0.9 + 0.8 * tw), sp = fb.path(p.color, 0.95, 'lighter');
          sp.moveTo(x, y - sz * 1.6); sp.lineTo(x + sz * 0.4, y - sz * 0.4); sp.lineTo(x + sz * 1.6, y); sp.lineTo(x + sz * 0.4, y + sz * 0.4);
          sp.lineTo(x, y + sz * 1.6); sp.lineTo(x - sz * 0.4, y + sz * 0.4); sp.lineTo(x - sz * 1.6, y); sp.lineTo(x - sz * 0.4, y - sz * 0.4);
          sp.closePath();
          break;
        }
        // Embers: tiny, thin glints (a few px, square-capped, no bright head), never a dart.
        const sp = Math.hypot(p.vx, p.vy) || 1, L = Math.min(6, 1.5 + sp * 0.018);
        const st = fb.path(p.color, k > 0.45 ? 0.95 : 0.45, 'lighter', p.size >= 1.9 ? 1.4 : 1.1);
        st.moveTo(x, y); st.lineTo(x - (p.vx / sp) * L, y - (p.vy / sp) * L);
        break;
      }
    }
  }
  ctx.lineCap = 'butt';
  fb.flush(ctx);
  flushShards(ctx);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.imageSmoothingQuality = 'high';
}

interface SmokeDraw { x: number; y: number; r: number; alpha: number; col: string; fireLit: boolean; age: number; }
const sd: SmokeDraw = { x: 0, y: 0, r: 0, alpha: 0, col: '', fireLit: false, age: 0 };
/**
 * Shared smoke/dust maths: position, radius, fade and tone. Blast smoke waits for the fireball,
 * starts fire-lit and black, and lightens as it ages; smoke hugging the ground stays thin and
 * only thickens once it has risen clear of the ground band where threats walk.
 */
function smokeParams(p: Particle, a: number): SmokeDraw | null {
  const k = clamp(p.life / p.maxLife, 0, 1);
  const age = (1 - k) * p.maxLife;
  const born = p.size - p.grow * age;
  const blast = born > 4.5 && p.kind === 'smoke';
  const alphaIn = blast ? smoothstep(0.08, 0.4, age) : p.kind === 'dust' && born > 3.5 ? smoothstep(0.18, 0.5, age) : Math.min(1, age * 14 + 0.3);
  const big = p.size > 14;
  const pc = parseColor(p.color);
  const lum = pc.r * 0.3 + pc.g * 0.59 + pc.b * 0.11;
  const wisp = born <= 3.4 && lum > 150;
  sd.x = lerp(p.px, p.x, a); sd.y = lerp(p.py, p.y, a);
  const h = groundAt(sd.x) - sd.y;
  const low = p.kind === 'dust' ? 0.42 + 0.58 * smoothstep(6, 70, h) : 0.32 + 0.68 * smoothstep(10, 90, h);
  sd.alpha = clamp(pc.a * (big ? 1.4 : 1.22) * (p.kind === 'dust' ? 0.8 : 1), 0, 1) * Math.min(1, k * 1.7) * alphaIn * low * (wisp ? 0.62 : 1);
  if (sd.alpha < 0.03) return null;
  sd.r = Math.max(0.8, p.size) * (big ? 1.5 : 1.4) * (wisp ? 1.25 : 1);
  sd.col = blast && lum < 140 ? (k < 0.38 ? darkenColor(p.color, 0.85) : darkenColor(p.color, 0.5)) : p.color;
  sd.fireLit = blast && age < 0.55;
  sd.age = age;
  return sd;
}

/** Single-particle draw on the main canvas (brass, rags, and one-off use by other layers). */
export function drawParticle(ctx: CanvasRenderingContext2D, p: Particle, a: number) {
  if (p.life <= 0) return;
  const x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a), k = clamp(p.life / p.maxLife, 0, 1);
  const variant = Math.floor((p.spin + 8) * 5.3);
  switch (p.kind) {
    case 'smoke': case 'dust': {
      const q = smokeParams(p, a);
      if (!q) break;
      if (spend('part')) smokeSprite(ctx, q.col, variant, q.x, q.y - q.r * 0.06, q.r, q.alpha, q.fireLit);
      else { puffInto(pSmoke, q.col, q.x, q.y - q.r * 0.06, q.r * 0.95, q.alpha, variant * 1.37, q.fireLit); pSmoke.flush(ctx); }
      break;
    }
    case 'fire':
      drawFireball(ctx, x, y, Math.max(0.8, p.size) * 1.08, clamp((1 - k) * 2.7, 0, 2.9), variant, Math.min(1, k * 1.8 + 0.15));
      break;
    case 'spark': {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, k * 1.4);
      const sp = Math.hypot(p.vx, p.vy) || 1, L = Math.min(6, 1.5 + sp * 0.018);
      ctx.strokeStyle = p.color; ctx.lineWidth = p.size >= 1.9 ? 1.4 : 1.1; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (p.vx / sp) * L, y - (p.vy / sp) * L); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'debris': {
      const cls = chunkClass(p);
      pushShard(x, y, p.vx, p.vy, p.size * (cls === 2 ? 0.85 : 1.15), p.angle, false, cls, chunkOf(p, cls));
      flushShards(ctx);
      break;
    }
    case 'brass': {
      // Spent casings: chunky, outlined and glinting so they read at gameplay scale.
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, k * 3);
      const s = p.size * 1.25;
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.angle);
      ctx.fillStyle = '#4A300C'; ctx.fillRect(-s * 1.35, -s * 0.62, s * 2.7, s * 1.24);
      ctx.fillStyle = p.color; ctx.fillRect(-s * 1.1, -s * 0.42, s * 2.2, s * 0.84);
      ctx.fillStyle = '#FFF4C8'; ctx.fillRect(-s * 0.9, -s * 0.38, s * 1.6, s * 0.3);
      ctx.restore();
      const glint = Math.cos(p.angle * 2);
      if (glint > 0.55) { ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, 'gold', x, y, 5, (glint - 0.55) * 2 * k); }
      break;
    }
    case 'rag': {
      // Torn canopy scrap: flutters (spins) as it drifts down and fades once it has slowed.
      const sp = Math.hypot(p.vx, p.vy);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, k * 2) * (sp < 25 ? 0.55 + sp / 55 : 1);
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.angle * 0.6 + Math.sin(p.angle * 1.7) * 0.6); ctx.fillStyle = p.color;
      const fl = Math.sin(p.angle * 3);
      ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.quadraticCurveTo(0, -p.size * (0.4 + 0.4 * fl), p.size, 0); ctx.quadraticCurveTo(0, p.size * 0.3, -p.size, 0); ctx.fill();
      ctx.restore();
      break;
    }
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
