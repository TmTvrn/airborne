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
  fxBudget, spend, FillBatch, glowInto, puffInto, getFlash, FIREBALL_SPAN, fireStage, duskAmount, type GlowKind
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
  dark: tbl(k => `rgba(24,6,8,${(0.15 + k * 0.6).toFixed(3)})`), darkW: wtbl(k => 2.6 + k * 3.8),
  hot: tbl(k => `rgba(255,40,48,${(k * k * 0.95).toFixed(3)})`), hotW: wtbl(k => 1 + k * 2.2)
};
/** Suppressive rounds' trail: thin grey smoke, no hot streak. */
const DUD_TRAIL = { smoke: tbl(k => `rgba(112,106,100,${(0.12 + k * 0.3).toFixed(3)})`), smokeW: wtbl(k => 6 * (1.1 - k * 0.5)) };
/**
 * Suppressive ordnance (ranging tank shells, rockets walked into the slope: they never hit the
 * pit and carry no telegraph): visibly lesser than lethal fire. Smaller, a dull gunmetal-olive
 * body in an ink outline, a weak short exhaust flicker on rockets, and none of the hot red body,
 * white core or bright plume that marks a round that can hurt the position.
 */
function drawDud(ctx: CanvasRenderingContext2D, rocket: boolean, x: number, y: number, angle: number, id: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(0.82, 0.82);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  // A light steel body inside a thin dark edge: it holds against dark dusk ground and pale day sand
  // alike, but stays small, grey and plain next to the hot red lethal rounds.
  ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(22,18,16,0.9)'; ctx.lineWidth = 1.2;
  if (rocket) {
    const fl = 3 + Math.sin(clock * 60 + id * 2.3) * 1;
    ctx.fillStyle = 'rgba(214,150,90,0.6)';
    ctx.beginPath(); ctx.moveTo(-7.5, -1.2); ctx.lineTo(-7.5 - fl, 0); ctx.lineTo(-7.5, 1.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5C5E56';
    ctx.beginPath(); ctx.moveTo(-7, -1.8); ctx.lineTo(-9.5, -4.2); ctx.lineTo(-4.2, -1.8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-7, 1.8); ctx.lineTo(-9.5, 4.2); ctx.lineTo(-4.2, 1.8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9A9C92';
    ctx.beginPath(); ctx.roundRect(-7.5, -2, 12.5, 4, 1.8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(64,64,58,0.8)'; ctx.fillRect(-6.5, 0.6, 10.5, 1.1);
    ctx.fillStyle = 'rgba(232,234,224,0.75)'; ctx.fillRect(-5.5, -1.3, 8, 0.8);
    ctx.fillStyle = '#4A4C46';
    ctx.beginPath(); ctx.moveTo(5, -2); ctx.quadraticCurveTo(8.6, -1.2, 9.2, 0); ctx.quadraticCurveTo(8.6, 1.2, 5, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = '#A2A398';
    ctx.beginPath(); ctx.moveTo(-4.6, -2.3); ctx.lineTo(2, -2.3); ctx.quadraticCurveTo(6, -1.9, 6.4, 0); ctx.quadraticCurveTo(6, 1.9, 2, 2.3); ctx.lineTo(-4.6, 2.3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(70,70,62,0.8)'; ctx.fillRect(-4, 0.7, 7, 1.2);
    ctx.fillStyle = 'rgba(236,236,226,0.8)'; ctx.fillRect(-3.6, -1.5, 6, 0.8);
  }
  ctx.restore();
}
/** Hostile-round palette: ink outline, hot red body, white-hot core (never used by embers or sparks). */
const HOSTILE_INK = '#14060A', HOSTILE_RED = '#FF2234', HOSTILE_CORE = '#FFF6F0';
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

  // ---- Hostile fire ------------------------------------------------------------------------------
  // Luftrausers figure-ground: every hostile round is a hot red body with a white-hot core inside a
  // thick near-black outline, so it pops off blue day sky, pink dusk and the red defeat wash alike.
  // Red-with-ink is reserved for hostile rounds: embers and sparks are small yellow-white glints
  // with no outline, and friendly fire is cyan / lavender.
  // Strafing tracers (harmless door-gun / gunship rounds raking the slope) never compete with lethal
  // fire: a thin, desaturated dusty-khaki streak with a faint dark edge and a fading tail, no white
  // core, no capsule, no ink outline. Each one kicks a dirt puff where it strikes (sim dust).
  const tr = new Path2D(), tail = new Path2D(); let nTr = 0;
  for (const pr of g.enemyProjectiles) {
    if (!pr.alive || !g.isTracer(pr)) continue;
    const p = pos(pr, a), sp = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / sp, uy = pr.vy / sp;
    tr.moveTo(p.x, p.y); tr.lineTo(p.x - ux * 7, p.y - uy * 7);
    tail.moveTo(p.x - ux * 7, p.y - uy * 7); tail.lineTo(p.x - ux * 15, p.y - uy * 15); nTr++;
  }
  if (nTr) {
    ctx.save(); ctx.lineCap = 'butt'; ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.3; ctx.strokeStyle = 'rgb(44,30,20)'; ctx.lineWidth = 2.4; ctx.stroke(tr);
    ctx.globalAlpha = 0.85; ctx.strokeStyle = 'rgb(214,182,122)'; ctx.lineWidth = 1.3; ctx.stroke(tr);
    ctx.globalAlpha = 0.38; ctx.lineWidth = 1; ctx.stroke(tail);
    ctx.restore();
  }
  for (const pr of g.enemyProjectiles) {
    if (!pr.alive || g.isTracer(pr)) continue;
    const p = pos(pr, a), tb = trailBatch;
    if (g.isSuppressive(pr)) {
      // Suppressive ordnance (ranging shells, slope rockets): a thin grey smoke trail only.
      trailInto(tb, pr.trail, p, DUD_TRAIL.smoke, DUD_TRAIL.smokeW, 'source-over');
      continue;
    }
    if (pr.kind === 'missile' || pr.kind === 'rocket') {
      const T = MISSILE_TRAIL[pr.kind === 'missile' ? 1 : 0]!;
      trailInto(tb, pr.trail, p, T.smoke, T.smokeW, 'source-over');
      trailInto(tb, pr.trail, p, T.haze, T.hazeW, 'source-over');
      trailInto(tb, pr.trail, p, T.hot, T.hotW, 'lighter');
      trailInto(tb, pr.trail, p, T.core, T.coreW, 'lighter');
    } else {
      trailInto(tb, pr.trail, p, SHELL_TRAIL.smoke, SHELL_TRAIL.smokeW, 'source-over');
      trailInto(tb, pr.trail, p, SHELL_TRAIL.dark, SHELL_TRAIL.darkW, 'source-over');
      trailInto(tb, pr.trail, p, SHELL_TRAIL.hot, SHELL_TRAIL.hotW, 'source-over');
    }
  }
  if (trailBatch.size) { ctx.lineCap = 'round'; trailBatch.flush(ctx); }
  for (const pr of g.enemyProjectiles) {
    if (!pr.alive || g.isTracer(pr)) continue;
    const p = pos(pr, a);
    if (g.isSuppressive(pr)) { drawDud(ctx, pr.kind === 'rocket', p.x, p.y, pr.angle, pr.id); continue; }
    const heavy = pr.kind === 'missile';
    if (pr.kind === 'missile' || pr.kind === 'rocket') {
      const sc = heavy ? 1.45 : 1.1;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(pr.angle); ctx.scale(sc, sc);
      // Flame plume (no glow disc around the round: a small hot core at the nozzle, the plume does the rest).
      const fl = (heavy ? 15 : 12) + Math.sin(clock * 83 + pr.id * 3.1) * 3.5 + Math.sin(clock * 41 + pr.id) * 2;
      drawGlow(ctx, 'hot', -10, 0, 5.5, 0.8);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FF5A1E'; ctx.beginPath(); ctx.moveTo(-9, -3.6); ctx.quadraticCurveTo(-9 - fl * 0.5, -3.2, -9 - fl, 0); ctx.quadraticCurveTo(-9 - fl * 0.5, 3.2, -9, 3.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFD45A'; ctx.beginPath(); ctx.moveTo(-9, -2.2); ctx.lineTo(-9 - fl * 0.66, 0); ctx.lineTo(-9, 2.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFFBE6'; ctx.beginPath(); ctx.moveTo(-9, -1.1); ctx.lineTo(-9 - fl * 0.32, 0); ctx.lineTo(-9, 1.1); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      // Fins, body and warhead inside a thick ink outline; a white-hot core stripe down the body.
      ctx.lineWidth = 2.1 / sc + 0.6; ctx.strokeStyle = HOSTILE_INK;
      ctx.fillStyle = '#6E0E14';
      ctx.beginPath(); ctx.moveTo(-9.5, -2.6); ctx.lineTo(-13.5, -7.2); ctx.lineTo(-5, -2.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9.5, 2.6); ctx.lineTo(-13.5, 7.2); ctx.lineTo(-5, 2.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = heavy ? HOSTILE_RED : '#F0302A';
      ctx.beginPath(); ctx.roundRect(-10, -3, 17.5, 6, 2.6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = HOSTILE_CORE; ctx.fillRect(-7.5, -1.6, 12, 1.5);
      ctx.fillStyle = '#FFE070'; ctx.fillRect(1.5, -3, 2, 6);
      ctx.fillStyle = '#24100E';
      ctx.beginPath(); ctx.moveTo(7, -3); ctx.quadraticCurveTo(12.5, -1.8, 13.5, 0); ctx.quadraticCurveTo(12.5, 1.8, 7, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else {
      // Tank shell: a hot red slug with a white-hot core inside a thick ink outline (no additive
      // glow: over the red defeat wash a glow turned the round cream). Its smoke wake is batched above.
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(pr.angle);
      ctx.fillStyle = HOSTILE_RED; ctx.strokeStyle = HOSTILE_INK; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-7, -3.6); ctx.lineTo(3, -3.6); ctx.quadraticCurveTo(9, -3, 9.6, 0); ctx.quadraticCurveTo(9, 3, 3, 3.6); ctx.lineTo(-7, 3.6); ctx.closePath(); ctx.stroke(); ctx.fill();
      ctx.fillStyle = '#9C0E16'; ctx.fillRect(-7, 1.2, 10, 2.4);
      ctx.fillStyle = HOSTILE_CORE; ctx.beginPath(); ctx.ellipse(2.6, -0.9, 4.4, 1.35, 0, 0, TAU); ctx.fill();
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
// Explosions, by archetype. Every blast keeps the Metal Slug staging (white core flash ->
// fireball -> black smoke -> debris), but its silhouette depends on what blew up, read from the
// blast's kind, radius, height above the ground and a per-blast seed:
//  - Air: an airframe torn apart in flight: a fireball stretched back along its flight path, flame
//    tongues, a trailing black smoke streak and burning fragments arcing out;
//  - Pop: a trooper or a small hit: a quick flash and a dust pop (a dark flak puff in the air);
//  - Ground: a shell, mortar or bomb impact: a lumpy fireball erupting off a fan of dirt, a side
//    lobe and a cooler top billow, black smoke drifting off it, a ragged dust base, the ground ring;
//  - Heavy: a tank kill, crash, carpet bomb or pit hit: a cluster of 3-4 fireballs in one of three
//    silhouettes (broad, leaning tower, lopsided twin), black smoke, dirt fan, double ring;
//  - Hero: the very largest blast (the pit going up): the heavy cluster under one smoky mushroom.
// Every fireball is an opaque gradient sprite (white-hot core -> yellow -> orange -> deep red rim)
// for the biggest hot ones of the frame, a ragged banded vector ball for the rest; mirrored,
// stretched and scaled per blast. Everything else is accumulated into union-fill batches (one fill
// per style), so a carpet of blasts costs a few dozen draw ops.

const SMOKE_PALE = 'rgb(150,142,136)';
const BLAST_SMOKE = 'rgb(50,43,38)', BLAST_SMOKE_TOP = 'rgb(100,90,80)', AIR_SMOKE = 'rgb(72,63,56)', DUST_TONE = 'rgb(208,172,124)';
const STREAK_SMOKE = 'rgb(38,33,31)';
const DIRT = 'rgb(104,70,42)', DIRT_LIT = 'rgb(192,142,86)';
const blastSeed = (e: Explosion) => hash01(e.x * 0.731 + e.y * 1.913 + e.maxLife * 17.3);
const easeOut = (k: number) => 1 - (1 - Math.min(1, k / 0.4)) ** 3;

const enum Fam { Air = 0, Pop = 1, Ground = 2, Heavy = 3, Hero = 4 }
/** Archetype of a blast (see above). Blasts well above the ground are air bursts whatever their kind. */
function familyOf(e: Explosion): Fam {
  const R = e.radius, h = groundAt(e.x) - e.y;
  if (e.kind === 'air' || h > 44) return R >= (e.kind === 'air' ? 46 : 60) ? Fam.Air : Fam.Pop;
  if (e.kind === 'ground') return R >= 53 ? Fam.Ground : Fam.Pop;
  return R >= 100 ? Fam.Hero : Fam.Heavy;
}
/** Ground line under a grounded blast (tank kills explode at hull centre, 13 px above the treads). */
const baseOf = (e: Explosion) => Math.max(e.y, Math.min(groundAt(e.x), e.y + 16));

// Draw-order layers for one explosion pass.
const bBack = new FillBatch();   // shock rings
const bSmoke = new FillBatch();  // smoke streaks, columns, dust
const bDirt = new FillBatch();   // dirt and sand spray fans
const bFire = new FillBatch();   // flame tongues and vector fireballs
const bOver = new FillBatch();   // smoke over the fire (the hero blast's roll-under)
const bDust = new FillBatch();   // ragged dust along the foot of grounded blasts (over the fire)
const bLight = new FillBatch();  // fireball glow (additive)
const bFlash = new FillBatch();  // flak flash cores (over the fireballs)
const bFront = new FillBatch();  // flash streaks, burning fragments, glints
/** White-flash stage: held at full strength for FLASH_HOLD s, then gone in FLASH_FADE s (about three frames). */
const FLASH_HOLD = 0.03, FLASH_FADE = 0.035;
interface PendingSprite { x: number; y: number; r: number; a: number; heat: number; v: number; col: string; lit: boolean; tilt: number; sx: number; sy: number; }
const smokeSprites: PendingSprite[] = [], lightGlows: PendingSprite[] = [];
const spritePool: PendingSprite[] = [];
function pending(list: PendingSprite[]): PendingSprite {
  const s = spritePool.pop() ?? { x: 0, y: 0, r: 0, a: 0, heat: 0, v: 0, col: '', lit: false, tilt: 0, sx: 1, sy: 1 };
  s.tilt = 0; s.sx = 1; s.sy = 1;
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
  } else if (r < 28 || alpha > 0.22) puffInto(bSmoke, col, x, y, r * 0.95, alpha, variant * 1.37, fireLit, toneLum(col) < 80 ? 1.4 : 1); // (a big, faint vector puff reads as a pale bubble)
}

// ---- Fire shapes --------------------------------------------------------------------------------
const RAG_N = 14;
const ragU = new Float32Array(RAG_N), ragV = new Float32Array(RAG_N), ragS = new Uint8Array(RAG_N);
const RAG_FILL: ReadonlyArray<readonly [string, string, string, string]> = [
  ['#F2661E', '#FF9A2C', '#FFD456', '#FFFBE6'], ['#C8401A', '#F27422', '#FFA834', '#FFE07A'], ['#8E2A16', '#C2461C', '#E86A22', '#FFA03A'], ['#2E2522', '#4A2C22', '#6C3420', '#9A4620']
];
/**
 * Irregular fireball (vector, batched): a lumpy outline with a couple of pointed flame licks, in up
 * to four heat bands pulled toward an off-centre hot spot, each band with its own turbulence so
 * they never read as concentric copies. rx/ry stretch it (rot turns the stretch axis). Past heat
 * 2.5 it has charred into a fire-lit black billow.
 */
function raggedInto(b: FillBatch, x: number, y: number, rx: number, ry: number, rot: number, seed: number, heat: number, alpha: number, layers = 4) {
  if (alpha <= 0.04 || rx < 1 || ry < 1) return;
  const h = clamp(heat, 0, 3);
  if (h > 2.5) { puffInto(b, BLAST_SMOKE, x, y, (rx + ry) * 0.56, Math.min(1, alpha) * 0.92, seed * 3.1, h < 2.85); return; }
  const st = Math.min(3, Math.floor(h + 0.3)), cols = RAG_FILL[st]!;
  const c = Math.cos(rot), s = Math.sin(rot);
  const hu = (hash01(seed * 9.1) - 0.5) * 0.5, hv = -0.28;
  const n = Math.min(layers, rx < 12 ? 2 : 3);
  const last = RAG_N - 1;
  for (let L = 0; L < n; L++) {
    for (let i = 0; i < RAG_N; i++) {
      const a = (i / RAG_N) * TAU + (hash01(seed * 3.3 + i * 1.7 + L * 0.37) - 0.5) * 0.36;
      const spike = L === 0 && rx >= 16 && (i === 2 || i === 9) && hash01(seed * 7.1 + i) < 0.8;
      const r = spike ? 1.1 + 0.18 * hash01(seed * 5.9 + i) : 0.84 + 0.2 * hash01(seed * 2.7 + i * 3.1 + L * 1.9);
      ragU[i] = Math.cos(a) * r; ragV[i] = Math.sin(a) * r; ragS[i] = spike ? 1 : 0;
    }
    // bands: deep rim, body, bright heart (a fourth, white-hot core only on big young balls)
    const ci = L === 0 ? 0 : L === 1 ? 2 : 3;
    const p = b.path(cols[L === 1 && n === 2 ? 1 : ci]!, Math.min(1, alpha) * (L === 0 ? 0.92 : 1));
    const k = L === 0 ? 1 : L === 1 ? 0.66 : 0.36, pl = L * 0.3;
    const ou = hu * pl, ov = hv * pl;
    // Vertex i in world space (scaled by the band, pulled toward the hot spot).
    const X = (i: number) => { const u = (ragU[i]! * k + ou) * rx, v = (ragV[i]! * k + ov) * ry; return x + u * c - v * s; };
    const Y = (i: number) => { const u = (ragU[i]! * k + ou) * rx, v = (ragV[i]! * k + ov) * ry; return y + u * s + v * c; };
    p.moveTo((X(last) + X(0)) / 2, (Y(last) + Y(0)) / 2);
    for (let i = 0; i < RAG_N; i++) {
      const j = i === last ? 0 : i + 1, mx = (X(i) + X(j)) / 2, my = (Y(i) + Y(j)) / 2;
      if (ragS[i]) { p.lineTo(X(i), Y(i)); p.lineTo(mx, my); } else p.quadraticCurveTo(X(i), Y(i), mx, my);
    }
    p.closePath();
  }
  // Big balls get internal structure: bright knots where fresh fuel burns, soot creases as it cools.
  if (rx >= 14 && n >= 3) {
    const knot = b.path(st >= 2 ? cols[3]! : '#FFFDF0', Math.min(1, alpha) * 0.85), soot = st >= 1 ? b.path(st >= 2 ? '#3A1E16' : '#7A2A14', Math.min(1, alpha) * 0.45) : null;
    for (let i = 0; i < 3; i++) {
      const u = (hash01(seed * 4.3 + i * 2.9) - 0.5) * 1.0 + hu * 0.5, v = (hash01(seed * 6.7 + i * 1.3) - 0.6) * 0.9;
      const kx = x + u * rx * c - v * ry * s, ky = y + u * rx * s + v * ry * c, kr = rx * (0.1 + 0.07 * hash01(seed + i * 3.7));
      knot.moveTo(kx + kr, ky); knot.ellipse(kx, ky, kr, kr * 0.8, rot, 0, TAU);
      if (soot && i < 2) {
        const sx = x - u * rx * 0.8 * c - 0.45 * ry * s, sy = y - u * rx * 0.8 * s + 0.45 * ry * c;
        soot.moveTo(sx + kr * 1.3, sy); soot.ellipse(sx, sy, kr * 1.3, kr * 0.55, rot + 0.3, 0, TAU);
      }
    }
  }
}
/** Curved, tapering flame tongue (base width w at x,y; tip len along ang, an S-bend of size curl). */
function tongueInto(p: Path2D, x: number, y: number, ang: number, len: number, w: number, curl: number) {
  const bx = Math.cos(ang), by = Math.sin(ang), nx = -by, ny = bx, hw = w * 0.5;
  // spine: bends one way low down and the other near the tip
  const m1x = x + bx * len * 0.38 + nx * curl * 0.6, m1y = y + by * len * 0.38 + ny * curl * 0.6;
  const m2x = x + bx * len * 0.72 - nx * curl * 0.4, m2y = y + by * len * 0.72 - ny * curl * 0.4;
  const tx = x + bx * len + nx * curl * 0.3, ty = y + by * len + ny * curl * 0.3;
  p.moveTo(x + nx * hw, y + ny * hw);
  p.quadraticCurveTo(m1x + nx * hw * 1.05, m1y + ny * hw * 1.05, (m1x + m2x) / 2 + nx * hw * 0.62, (m1y + m2y) / 2 + ny * hw * 0.62);
  p.quadraticCurveTo(m2x + nx * hw * 0.3, m2y + ny * hw * 0.3, tx, ty);
  p.quadraticCurveTo(m2x - nx * hw * 0.38, m2y - ny * hw * 0.38, (m1x + m2x) / 2 - nx * hw * 0.62, (m1y + m2y) / 2 - ny * hw * 0.62);
  p.quadraticCurveTo(m1x - nx * hw * 1.05, m1y - ny * hw * 1.05, x - nx * hw, y - ny * hw);
  p.quadraticCurveTo(x - bx * hw * 0.8, y - by * hw * 0.8, x + nx * hw, y + ny * hw);
  p.closePath();
}
/** A flame lick in heat bands (deep rim, body, bright heart while it is young). */
function flameLick(b: FillBatch, x: number, y: number, ang: number, len: number, w: number, curl: number, heat: number, alpha: number) {
  if (alpha <= 0.04 || len < 2) return;
  const st = clamp(Math.floor(heat), 0, 2), cols = RAG_FILL[st]!, al = Math.min(1, alpha);
  tongueInto(b.path(cols[0], al * 0.9), x, y, ang, len, w, curl);
  tongueInto(b.path(cols[2], al), x, y, ang, len * 0.68, w * 0.56, curl * 0.7);
  if (len > 14 && st < 2) tongueInto(b.path(cols[3], al), x, y, ang, len * 0.34, w * 0.26, curl * 0.35);
}

// ---- Fireball queue -----------------------------------------------------------------------------
// Every fireball of the frame is queued; then the biggest hot ones get the opaque gradient sprite
// (getFireball: white-hot core -> yellow -> orange -> deep red rim, crisp silhouette) while the
// 'fire' budget lasts, and the rest (small, far or charred) are batched ragged vector balls. Sprites
// are drawn at full opacity until the ball has charred into smoke, so fire occludes the scenery
// behind it instead of ghosting over it. flip mirrors the silhouette (no rotated blits: those
// raster slower than an axis-aligned stretch).
interface FireReq { x: number; y: number; F: number; heat: number; v: number; a: number; sx: number; sy: number; flip: number; sprite: boolean; }
const fireQ: FireReq[] = [];
let fireN = 0;
function fireball(x: number, y: number, F: number, heat: number, variant: number, alpha: number, sx = 1, sy = 1, flip = 1) {
  if (F < 0.5 || alpha <= 0.03) return;
  let r = fireQ[fireN];
  if (!r) { r = { x: 0, y: 0, F: 0, heat: 0, v: 0, a: 0, sx: 1, sy: 1, flip: 1, sprite: false }; fireQ.push(r); }
  fireN++;
  r.x = x; r.y = y; r.F = F; r.heat = heat; r.v = variant; r.a = alpha; r.sx = sx; r.sy = sy; r.flip = flip; r.sprite = false;
}
const fireOrder: number[] = [];
/** Hands the sprite budget to the largest visible hot balls, and queues the rest as vector balls into bFire. */
function resolveFire() {
  fireOrder.length = 0;
  for (let i = 0; i < fireN; i++) { const r = fireQ[i]!; if (r.F > 9 && r.heat < 2.8) fireOrder.push(i); }
  const w = (r: FireReq) => r.F * r.F * r.sx * r.sy * Math.min(1, r.a);
  fireOrder.sort((p, q) => w(fireQ[q]!) - w(fireQ[p]!));
  for (const i of fireOrder) { if (!spend('fire')) break; fireQ[i]!.sprite = true; }
  for (let i = 0; i < fireN; i++) {
    const r = fireQ[i]!;
    // (A vector ball that is small or cooling keeps two bands: overdraw is the cost in a busy frame.)
    if (!r.sprite) raggedInto(bFire, r.x, r.y, r.F * r.sx * 1.02, r.F * r.sy * 0.96, 0, r.v * 0.37 + 0.11, r.heat, r.a, r.F < 16 || r.heat > 1.6 ? 2 : 4);
  }
}
/** The sprite fireballs, in queue order (older blasts first, back lobes before front ones). */
function drawFireSprites(ctx: CanvasRenderingContext2D) {
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < fireN; i++) {
    const r = fireQ[i]!;
    if (!r.sprite) continue;
    const s = r.F * FIREBALL_SPAN, img = getFireball(r.v, fireStage(r.heat));
    ctx.globalAlpha = Math.min(1, r.a);
    if (r.flip > 0 && r.sx === 1 && r.sy === 1) ctx.drawImage(img, r.x - s, r.y - s, s * 2, s * 2);
    else { ctx.save(); ctx.translate(r.x, r.y); ctx.scale(r.flip < 0 ? -r.sx : r.sx, r.sy); ctx.drawImage(img, -s, -s, s * 2, s * 2); ctx.restore(); }
  }
  ctx.globalAlpha = 1;
  fireN = 0;
}

// ---- Shared stages ------------------------------------------------------------------------------
type Rnd = (i: number) => number;
/**
 * White-flash stage: an additive starburst no bigger than the victim (<= ~44 px radius), soft
 * edged and gone in about three frames, plus a few thin streaks; never an opaque disc.
 */
function flashStage(e: Explosion, rnd: Rnd, x: number, y: number, fr: number, streaks: number, upward: boolean, detail: boolean) {
  const age = e.maxLife - e.life;
  if (age >= FLASH_HOLD + FLASH_FADE) return;
  const f = (age < FLASH_HOLD ? 1 : 1 - (age - FLASH_HOLD) / FLASH_FADE) * (reducedMotion?.matches ? 0.45 : 1);
  const r = fr * (0.85 + 0.3 * Math.min(1, age / FLASH_HOLD)) * (detail ? 1 : 0.8);
  const fl = pending(flashes);
  fl.x = x; fl.y = y; fl.r = r; fl.a = f; fl.tilt = rnd(150) * TAU;
  if (!detail || streaks <= 0) return;
  const p = bFront.path('#FFF6DC', f * 0.75, 'lighter');
  for (let i = 0; i < streaks; i++) {
    const ang = upward ? -Math.PI * (0.06 + 0.88 * rnd(i + 60)) : rnd(i + 60) * TAU;
    const r0 = r * 0.35, r1 = r * (1.1 + 0.55 * rnd(i + 70)), w = 0.8 + 0.9 * rnd(i + 80);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    p.moveTo(x + ca * r0 - sa * w, y + sa * r0 + ca * w); p.lineTo(x + ca * r1, y + sa * r1); p.lineTo(x + ca * r0 + sa * w, y + sa * r0 - ca * w); p.closePath();
  }
}
/** Shock ring: a flat dust ring racing out along the ground, or a broken warm pressure ring in the air. */
function shockRing(e: Explosion, rnd: Rnd, x: number, y: number, k: number, grounded: boolean, reach: number, until: number, weight = 1) {
  if (k >= until) return;
  const kk = k / until, f = (1 - kk) * weight, lw = Math.round((1 + 2 * f) * 2) / 2, R = e.radius;
  if (grounded) {
    // (Capped: a huge blast's ring stays a local shockwave, never a thin ellipse across half the field.)
    const rx = Math.min(150, R * (0.5 + kk * reach)), ry = rx * 0.18;
    let p = bBack.path('rgb(60,30,14)', 0.36 * f, 'source-over', lw + 2); p.moveTo(x + rx, y + 1); p.ellipse(x, y + 1, rx, ry, 0, 0, TAU);
    p = bBack.path('rgb(255,236,204)', 0.8 * f, 'source-over', lw); p.moveTo(x + rx, y); p.ellipse(x, y, rx, ry, 0, 0, TAU);
  } else {
    // Three arcs, never a closed bubble outline.
    const rr = R * (0.4 + kk * reach), p = bBack.path('rgb(255,214,160)', 0.55 * f, 'source-over', Math.max(1, lw - 0.5));
    const a0 = rnd(140) * TAU;
    for (let i = 0; i < 3; i++) {
      const s0 = a0 + i * (TAU / 3), s1 = s0 + TAU / 3 * (0.45 + 0.25 * rnd(i + 141));
      p.moveTo(x + Math.cos(s0) * rr, y + Math.sin(s0) * rr); p.arc(x, y, rr, s0, s1);
    }
  }
}
/**
 * Dirt and sand thrown out of a ground impact: a fan of tapering earth jets (narrow at the crater,
 * widening into a clumpy head) that shoot up and outward, droop under gravity and thin out.
 */
function dirtFan(e: Explosion, rnd: Rnd, x: number, y: number, k: number, n: number, spread: number, lenK: number) {
  if (k > 0.86) return;
  const R = e.radius, ek = 1 - (1 - Math.min(1, k / 0.3)) ** 2, al = 0.85 * (1 - smoothstep(0.38, 0.86, k));
  const body = bDirt.path(DIRT, al * 0.92), lit = bDirt.path(DIRT_LIT, al * 0.75), clod = bDirt.path(DIRT, al);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / n - 0.5) * spread * 2 + (rnd(i + 200) - 0.5) * 0.3;
    const L = R * lenK * (0.55 + 0.65 * rnd(i + 210)) * ek, ca = Math.cos(a), sa = Math.sin(a);
    if (L < 3) continue;
    const w = R * (0.045 + 0.035 * rnd(i + 220)) * (1 + 0.8 * k), drop = R * 1.5 * k * k;
    const tx = x + ca * L, ty = y + sa * L + drop, mx = x + ca * L * 0.55, my = y + sa * L * 0.55 + drop * 0.3;
    const nx = -sa, ny = ca;
    // a tapering jet of earth, widest just short of its head, thinning to a frayed tip
    body.moveTo(x + nx * w * 0.3, y + ny * w * 0.3);
    body.quadraticCurveTo(mx + nx * w, my + ny * w, tx + nx * w * 0.5, ty + ny * w * 0.5);
    body.lineTo(tx + ca * w * 1.6, ty + sa * w * 1.6);
    body.lineTo(tx - nx * w * 0.5, ty - ny * w * 0.5);
    body.quadraticCurveTo(mx - nx * w, my - ny * w, x - nx * w * 0.3, y - ny * w * 0.3);
    body.closePath();
    const side = ca > 0 ? -1 : 1;
    lit.moveTo(x, y); lit.quadraticCurveTo(mx + side * nx * w * 0.75, my + side * ny * w * 0.75, tx + ca * w, ty + sa * w);
    lit.quadraticCurveTo(mx + side * nx * w * 0.2, my + side * ny * w * 0.2, x, y); lit.closePath();
    // a few small clods flung off the head
    for (let q = 0; q < 2; q++) {
      const d = L * (1.05 + 0.15 * q) + w * 2, cr = w * (0.55 + 0.35 * rnd(i * 3 + q + 240));
      const qx = x + Math.cos(a + (q - 0.5) * 0.18) * d, qy = y + Math.sin(a + (q - 0.5) * 0.18) * d + drop * 1.15;
      clod.moveTo(qx + cr, qy); clod.arc(qx, qy, cr, 0, TAU);
    }
  }
}
/** Black smoke column boiling up from (x, y0): mixed puff sizes, dense low, thinning and lighter up top. */
function smokeColumn(e: Explosion, seed: number, rnd: Rnd, x: number, y0: number, k: number, n: number, tall: number, width: number, spriteOK: boolean) {
  const R = e.radius, age = e.maxLife - e.life, ease = easeOut(k), vb = Math.floor(seed * 97);
  const smokeK = smoothstep(0.05, 0.36, k), fade = 1 - smoothstep(0.7, 1, k) * 0.55;
  for (let j = 0; j < n; j++) {
    const hj = n > 1 ? j / (n - 1) : 0;
    const rise = R * (0.25 + hj * tall) * (0.3 + 0.7 * ease) + age * 30 * hj;
    const sizeMix = j % 3 === 0 ? 1.25 : j % 3 === 1 ? 0.74 : 1;
    const r = R * width * (0.27 + 0.17 * hj) * (0.5 + 0.8 * k) * sizeMix;
    const low = 0.45 + 0.55 * smoothstep(12, 70, rise); // thin near the ground, thick once it has risen
    blastPuff(spriteOK && j % 2 === 1, hj > 0.6 ? BLAST_SMOKE_TOP : BLAST_SMOKE, vb + j, x + (rnd(j) - 0.5) * R * 0.5 + k * R * 0.35 * hj, y0 - rise, r,
      smokeK * fade * (0.98 - 0.3 * hj) * low, k < 0.55 && hj < 0.5, (rnd(j + 50) - 0.5) * 0.5);
  }
}
/** Rolling dust skirt low along the sand (thin, so it never buries the ground band). */
function dustSkirt(e: Explosion, seed: number, rnd: Rnd, x: number, y: number, k: number, reach: number, n = 4) {
  if (k >= 0.95) return;
  const R = e.radius, ease = easeOut(k), vb = Math.floor(seed * 97);
  for (let j = 0; j < n; j++) {
    const side = j % 2 ? 1 : -1, tier = j >> 1;
    const d = R * (0.3 + (0.35 + 0.65 * tier / 2) * ease * reach) * (0.85 + 0.3 * rnd(j + 30));
    const r = R * (0.2 + 0.24 * k) * (0.8 + 0.4 * rnd(j + 40)) * (1 - tier * 0.15);
    blastPuff(false, DUST_TONE, vb + j + 11, x + side * d, y - r * 0.45, r, (1 - k) * 0.5);
  }
}
/** Warm fire light around a young fireball (one soft sprite while the glow budget lasts). */
function fireLight(x: number, y: number, F: number, k: number, until = 0.5, gain = 0.36) {
  if (k < until) glow(bLight, lightGlows, 'ember', x, y, Math.min(56, F * 1.35), (1 - k / until) * gain * 1.1, false);
}

// ---- Families -----------------------------------------------------------------------------------
/**
 * Airframe torn apart in flight. Enemy aircraft fly in from the right, so the burst is torn back to
 * the right of the kill (mostly): fireball stretched along that axis with trailing lobes cooling as
 * they lag, flame tongues licking back, a black smoke streak, burning fragments on ballistic arcs.
 */
function airBurst(e: Explosion, seed: number, rnd: Rnd, k: number, detail: boolean, spriteOK: boolean) {
  const R = e.radius, age = e.maxLife - e.life, ease = easeOut(k), vb = Math.floor(seed * 89);
  const dir = rnd(1) < 0.8 ? 1 : -1, th = (rnd(2) - 0.62) * 0.55;
  const ax = Math.cos(th) * dir, ay = Math.sin(th);
  // (The ball stays opaque and dies back into its smoke streak instead of fading: no ghostly fire.)
  const F = R * (0.3 + 0.34 * ease) * (0.85 + 0.3 * rnd(3)) * dieBack(k);
  const heat = clamp(k * 3.0 - 0.1, 0, 3), fa = 1 - smoothstep(0.92, 1, k);
  const cx = e.x + ax * R * 0.2 * ease, cy = e.y + ay * R * 0.2 * ease - k * R * 0.12;
  // Trailing black smoke streak: a chain of overlapping soft billows dragged back along the tear
  // axis, growing and thinning as they lag and curling up at the tail (fire-lit next to the burst).
  if (k > 0.04) {
    const sk = smoothstep(0.04, 0.24, k) * (1 - 0.45 * smoothstep(0.7, 1, k));
    const Ls = R * (0.55 + 1.55 * ease) * (0.85 + 0.3 * rnd(4)), w0 = F * 0.62, w1 = R * (0.3 + 0.18 * k);
    const n = detail ? 4 : 2;
    for (let j = 0; j < n; j++) {
      const t = 0.2 + 0.8 * (j + 0.5) / n, w = w0 + (w1 - w0) * t;
      const px = cx + ax * Ls * t + (rnd(j + 40) - 0.5) * w * 0.3, py = cy + ay * Ls * t - R * 0.3 * t * t * (0.4 + k) + (rnd(j + 43) - 0.5) * w * 0.3;
      blastPuff(spriteOK && j === 1, t > 0.75 ? AIR_SMOKE : STREAK_SMOKE, vb + j * 2, px, py, w * (1 + 0.2 * rnd(j + 41)),
        sk * (1 - 0.4 * t), t < 0.45 && k < 0.6, th + (rnd(j + 42) - 0.5) * 0.6);
    }
  }
  // Flame tongues licking back along the tear (behind the fireball), plus a couple flung forward.
  if (fa > 0.05 && k > 0.02) {
    const lk = (0.45 + 0.55 * ease) * (1 - smoothstep(0.45, 0.85, k));
    const n = detail ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const back = i < 3, spreadA = back ? (i - 1) * 0.5 + (rnd(i + 10) - 0.5) * 0.3 : (rnd(i + 10) - 0.5) * 2.2 + Math.PI;
      const ang = Math.atan2(ay, ax) + spreadA, o = back ? F * 0.5 : F * 0.3;
      const len = R * (back ? 0.7 + 0.45 * rnd(i + 12) : 0.34 + 0.22 * rnd(i + 12)) * lk;
      flameLick(bFire, cx + Math.cos(ang) * o, cy + Math.sin(ang) * o, ang, len, F * (back ? 0.4 : 0.3), (rnd(i + 14) - 0.5) * F * 0.8, heat * 0.8, fa);
    }
  }
  // The burst torn in two: the main ball, a cooler second ball dragged back along the tear, and a
  // charring lobe further back.
  if (fa > 0.03) {
    if (k > 0.03) {
      const d = R * 0.5 * (0.4 + 0.6 * ease);
      if (detail) fireball(cx + ax * d * 1.75, cy + ay * d * 1.75 - R * 0.1 * k, F * 0.44, heat + 1.0, vb + 5, fa, 1.25, 0.85, -dir);
      fireball(cx + ax * d, cy + ay * d - R * 0.05 * k, F * 0.7, heat + 0.45, vb + 3, fa, 1.3, 0.86, dir);
    }
    fireball(cx, cy, F, heat, vb, fa, 1.18, 0.92, dir); // (stretched, not rotated: the licks carry the tear angle)
  }
  fireLight(cx, cy, F, k, 0.45);
  // Burning fragments arcing out on ballistic paths, each trailing flame and a thin smoke line.
  if (detail && k < 0.95) {
    const t = age + 0.02, G = 400, fade = 1 - smoothstep(0.75, 0.95, k);
    const trail = bSmoke.path('rgb(78,70,66)', 0.5 * fade, 'source-over', 2.4), tail = bSmoke.path('rgb(96,88,82)', 0.22 * fade, 'source-over', 3.2);
    const at = (i: number) => {
      const ang = i === 2 ? Math.PI * (0.25 + 0.5 * rnd(i + 30)) : -Math.PI / 2 + (rnd(i + 30) - 0.5) * 2.7;
      const sp = R * (2.4 + 2.6 * rnd(i + 33)), vx0 = Math.cos(ang) * sp, vy0 = Math.sin(ang) * sp;
      return (q: number) => [e.x + vx0 * q, e.y + vy0 * q + 0.5 * G * q * q, vx0, vy0 + G * q] as const;
    };
    for (let i = 0; i < 3; i++) {
      const P = at(i), [x, y, vx, vy] = P(t);
      // a short smoke wake, thinning out behind (never a long straight line)
      const [x1, y1] = P(Math.max(0, t - 0.035)), [x2, y2] = P(Math.max(0, t - 0.07)), [x3, y3] = P(Math.max(0, t - 0.11));
      trail.moveTo(x, y); trail.quadraticCurveTo(x1, y1 - 1.5, x2, y2 - 3);
      tail.moveTo(x2, y2 - 3); tail.quadraticCurveTo((x2 + x3) / 2 + 2, (y2 + y3) / 2 - 6, x3, y3 - 9);
      flameLick(bFront, x, y, Math.atan2(-vy, -vx), (11 + 7 * rnd(i + 36)) * (1 - 0.4 * k), 6, (rnd(i + 37) - 0.5) * 4, 0.3 + 1.6 * k, fade);
    }
    // the burning bits themselves, over their flames
    const chunk = bFront.path('#1E1814', fade);
    for (let i = 0; i < 3; i++) {
      const [x, y] = at(i)(t);
      const s = 1.8 + 1.2 * rnd(i + 38), rot = t * (9 + 6 * rnd(i + 39)), c = Math.cos(rot) * s, sn = Math.sin(rot) * s;
      chunk.moveTo(x + c, y + sn); chunk.lineTo(x - sn * 0.7, y + c * 0.7); chunk.lineTo(x - c, y - sn); chunk.lineTo(x + sn * 0.5, y - c * 0.5); chunk.closePath();
    }
  }
  shockRing(e, rnd, e.x, e.y, k, false, 0.85, 0.32);
  flashStage(e, rnd, e.x, e.y, Math.min(34, R * 0.6), 4, false, detail);
  // A white tear streak along the axis in the flash frames.
  if (detail && age < FLASH_HOLD + FLASH_FADE) {
    const f = age < FLASH_HOLD ? 1 : 1 - (age - FLASH_HOLD) / FLASH_FADE, L = R * 0.9;
    tongueInto(bFront.path('#FFF8E4', f * 0.85, 'lighter'), e.x - ax * L * 0.3, e.y - ay * L * 0.3, Math.atan2(ay, ax), L, 6, 0);
  }
}
/** Trooper or small hit: a quick flash and a dust pop on the ground, a dark flak-like puff in the air. */
function popBlast(e: Explosion, seed: number, rnd: Rnd, k: number, detail: boolean) {
  const R = e.radius, ease = easeOut(k), vb = Math.floor(seed * 89);
  const grounded = e.kind !== 'air' && groundAt(e.x) - e.y < 44, y0 = grounded ? baseOf(e) : e.y;
  // Tiny fireball, gone in a blink.
  const fa = 1 - smoothstep(0.18, 0.42, k), F = R * 0.27 * (0.6 + 0.6 * ease);
  if (fa > 0.04) {
    const fy = grounded ? y0 - F * (0.6 + 0.6 * k) : e.y;
    fireball(e.x, fy, F, k * 4.2, vb + 1, fa, 1.08, grounded ? 0.96 : 0.86, rnd(5) < 0.5 ? -1 : 1);
    if (detail && grounded) for (let i = 0; i < 2; i++) flameLick(bFire, e.x, fy, -Math.PI / 2 + (i ? 0.5 : -0.4) + (rnd(i + 6) - 0.5) * 0.4, F * 1.5, F * 0.7, 0, k * 4, fa);
  }
  if (grounded) {
    // Dust burst: low tan puffs kicked sideways and up, a short spray of grit.
    const n = detail ? 5 : 3;
    for (let j = 0; j < n; j++) {
      const a = -Math.PI * (0.08 + 0.84 * (j + 0.5) / n) + (rnd(j + 20) - 0.5) * 0.3;
      const d = R * (0.18 + 0.55 * ease) * (0.8 + 0.4 * rnd(j + 21));
      const r = R * (0.14 + 0.2 * k) * (0.8 + 0.4 * rnd(j + 22));
      puffInto(bSmoke, DUST_TONE, e.x + Math.cos(a) * d * 1.3, y0 + Math.sin(a) * d * 0.7 - r * 0.3, r, (1 - k) * 0.8, vb + j * 1.7);
    }
    if (detail) dirtFan(e, rnd, e.x, y0, k, 4, 0.95, 0.62);
    if (k > 0.25) puffInto(bSmoke, BLAST_SMOKE, e.x + k * R * 0.15, y0 - R * (0.3 + 0.5 * k), R * (0.16 + 0.12 * k), (1 - k) * 0.7, vb + 9);
    shockRing(e, rnd, e.x, y0, k, true, 1.1, 0.4, 0.75);
  } else {
    // Dark ragged puff with a lit cap (the round blew up in the air), a few yellow-white glints.
    const sk = smoothstep(0.08, 0.35, k), fade = 1 - smoothstep(0.6, 1, k);
    puffInto(bSmoke, AIR_SMOKE, e.x, e.y - k * R * 0.2, R * (0.22 + 0.2 * k), sk * fade * 0.9, vb + 3, k < 0.5);
    if (detail && k < 0.4) {
      const f = 1 - k / 0.4, p = bFront.path('#FFF2C0', f * 0.85, 'lighter', 1.1);
      for (let i = 0; i < 5; i++) {
        const ang = rnd(i + 80) * TAU, r0 = R * (0.3 + k * 1.3), r1 = r0 + R * (0.08 + 0.1 * rnd(i + 90)) * f;
        p.moveTo(e.x + Math.cos(ang) * r0, e.y + Math.sin(ang) * r0); p.lineTo(e.x + Math.cos(ang) * r1, e.y + Math.sin(ang) * r1);
      }
    }
  }
  flashStage(e, rnd, e.x, grounded ? y0 - R * 0.2 : e.y, Math.min(24, R * 0.42), grounded ? 3 : 2, grounded, detail);
}
/**
 * Fire dies back into its smoke: an opaque fireball shrinks away over the last third of its life
 * instead of fading (a fading ball ghosts the scenery through it).
 */
const dieBack = (k: number) => 1 - 0.85 * smoothstep(0.62, 1, k);
/**
 * Ragged, dust-fanned base of a grounded blast: an opaque lumpy bank of kicked-up earth along the
 * ground across the foot of the fireballs (drawn over them), its top a row of uneven billows with
 * a lit crest and a few clods spraying off it, so a blast never sits on a ruler-flat edge. It
 * heaves up with the blast and settles back as it ends.
 */
const bankH: number[] = [];
/** Earth colours of this frame's ground (day sand -> dusk umber), set by drawExplosions. */
const bankCol = { body: 'rgb(150,108,66)', lit: 'rgb(206,162,106)', fire: 'rgb(226,150,84)' };
function setBankColours(dusk: number) {
  const mix = (a: readonly number[], b: readonly number[]) => `rgb(${Math.round(lerp(a[0]!, b[0]!, dusk))},${Math.round(lerp(a[1]!, b[1]!, dusk))},${Math.round(lerp(a[2]!, b[2]!, dusk))})`;
  bankCol.body = mix([150, 108, 66], [104, 62, 52]); bankCol.lit = mix([210, 166, 110], [158, 100, 82]); bankCol.fire = mix([236, 160, 92], [214, 120, 80]);
}
function baseDust(e: Explosion, rnd: Rnd, x: number, y0: number, k: number, width: number, n: number) {
  if (k > 0.96) return;
  const R = e.radius, ease = easeOut(k), settle = 1 - smoothstep(0.55, 0.96, k);
  const spread = R * width * (0.45 + 0.55 * ease), H = R * 0.3 * (0.55 + 0.45 * ease) * settle;
  if (H < 1.5) return;
  const body = bDust.path(bankCol.body, 1), lit = bDust.path(k < 0.35 ? bankCol.fire : bankCol.lit, 0.95), m = n * 2 + 1;
  bankH.length = 0;
  for (let j = 0; j <= m; j++) bankH.push(H * Math.sin(Math.PI * (j / m)) ** 0.6 * (0.35 + 0.9 * rnd(j + 300)));
  // Every point sits on the terrain under it (the knoll slopes), a couple of px into the ground.
  const X = (j: number) => x - spread + (j / m) * spread * 2, Xm = (j: number) => x - spread + ((j + 0.5) / m) * spread * 2;
  const G = (px: number) => Math.min(BEDROCK_Y - 2, Math.max(y0, groundAt(px)) + 3);
  // the bank of heaved-up earth: uneven billows rising to the middle, ragged at both ends, its crest lit
  body.moveTo(x - spread, G(x - spread));
  for (let j = 0; j <= m; j++) body.quadraticCurveTo(X(j), G(X(j)) - bankH[j]! * 1.25, Xm(j), G(Xm(j)) - bankH[j]! * 0.75);
  body.lineTo(x + spread, G(x + spread));
  for (let j = m; j >= 0; j--) body.lineTo(X(j), G(X(j)));
  body.closePath();
  lit.moveTo(X(1), G(X(1)) - bankH[1]! * 0.5);
  for (let j = 1; j < m; j++) lit.quadraticCurveTo(X(j), G(X(j)) - bankH[j]! * 1.25 + 1.2, Xm(j), G(Xm(j)) - bankH[j]! * 0.75 + 1.2);
  for (let j = m - 1; j >= 1; j--) lit.lineTo(X(j), G(X(j)) - bankH[j]! * 0.55);
  lit.closePath();
  // clods spraying off the crest
  for (let j = 0; j < n; j++) {
    const u = (rnd(j + 340) - 0.5) * 1.6, cx = x + u * spread, cy = G(cx) - H * (1.1 + 1.4 * rnd(j + 350) * ease) - R * 0.25 * k;
    const cr = R * (0.018 + 0.014 * rnd(j + 360)) * settle;
    if (cr > 0.6) { body.moveTo(cx + cr, cy); body.arc(cx, cy, cr, 0, TAU); }
  }
}
/** Young flame tongues licking up out of a fireball's crown (short, few: the sprite carries the fire). */
function crownLicks(rnd: Rnd, x: number, y: number, F: number, k: number, heat: number, a: number, n: number, base: number) {
  if (k > 0.6 || a < 0.1) return;
  const lk = (0.5 + 0.5 * easeOut(k)) * (1 - smoothstep(0.35, 0.6, k));
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (i - (n - 1) / 2) * 0.62 + (rnd(i + base) - 0.5) * 0.4;
    flameLick(bFire, x + Math.cos(ang) * F * 0.55, y + Math.sin(ang) * F * 0.5, ang, F * (0.7 + 0.5 * rnd(i + base + 3)) * lk, F * 0.34, (rnd(i + base + 6) - 0.5) * F * 0.5, heat * 0.8, a);
  }
}
/**
 * Shell / mortar / bomb impact: a lumpy gradient fireball erupting out of the ground, a side lobe
 * torn off low and a cooler billow boiling off the top (layout, lean, mirror and scale vary per
 * blast), black smoke drifting off it, a dirt fan, a ragged dust base and the ground ring.
 */
function groundBlast(e: Explosion, seed: number, rnd: Rnd, k: number, detail: boolean, spriteOK: boolean, lite: boolean, ring: boolean) {
  const R = e.radius, ease = easeOut(k), vb = Math.floor(seed * 89), y0 = baseOf(e);
  const flip = rnd(9) < 0.5 ? -1 : 1, sc = 0.85 + 0.3 * rnd(3);
  if (detail) dirtFan(e, rnd, e.x, y0, k, 6, 0.85 + 0.3 * rnd(10), 0.85 + 0.35 * rnd(11));
  if (detail) dustSkirt(e, seed, rnd, e.x, y0, k, 1.3);
  smokeColumn(e, seed, rnd, e.x + flip * R * 0.08, y0 - R * 0.35, k, detail ? 4 : 2, 1.5, 0.95, spriteOK);
  if (k < 0.97) {
    // (Hot for most of its life; it shrinks back into its smoke as it chars, and only then fades.)
    const F = R * (0.33 + 0.4 * ease) * sc * dieBack(k), heat = clamp(k * 2.7 - 0.1, 0, 3), a = 1 - smoothstep(0.93, 1, k);
    const lean = (rnd(5) - 0.5) * 0.6, cx = e.x + lean * F * k, cy = y0 - F * (0.7 + 0.8 * k);
    if (!lite) fireball(e.x - flip * F * 0.8, y0 - F * (0.42 + 0.3 * k), F * (0.5 + 0.12 * rnd(12)), heat + 0.35, vb + 3, a, 1.12, 0.9, -flip);
    fireball(cx, cy, F, heat, vb, a, 0.94 + 0.16 * rnd(6), 1.0 + 0.16 * rnd(7), flip);
    if (!lite && rnd(8) < 0.75) fireball(cx + flip * F * (0.3 + 0.25 * rnd(13)), cy - F * (0.7 + 0.3 * k), F * (0.5 + 0.12 * rnd(14)), heat + 0.6, vb + 5, a * smoothstep(0.03, 0.1, k), 1, 1, -flip);
    if (detail) { crownLicks(rnd, cx, cy - F * 0.3, F, k, heat, a, 2, 21); fireLight(cx, cy, F, k); }
  }
  if (!lite) baseDust(e, rnd, e.x, y0, k, 0.8, detail ? 4 : 3);
  if (ring) shockRing(e, rnd, e.x, y0, k, true, 1.5, 0.45);
  flashStage(e, rnd, e.x, y0 - R * 0.3, Math.min(30, R * 0.5), 3, true, detail);
}
/**
 * Tank kill, heavy crash, carpet bomb, pit hit: a cluster of three or four gradient fireballs in one
 * of three silhouettes (a broad low eruption, a leaning tower cooling upward, a lopsided twin),
 * mirrored, scaled and stretched per blast, so a barrage of them rolls instead of stamping clones.
 * Black smoke boils off the top and drifts downwind; a wide dirt fan, a ragged dust base, a double
 * ground ring and a warm ground flash. No fire stem.
 */
function heavyBlast(e: Explosion, seed: number, rnd: Rnd, k: number, detail: boolean, spriteOK: boolean, lite: boolean, ring: boolean) {
  const R = e.radius, ease = easeOut(k), vb = Math.floor(seed * 89), y0 = baseOf(e);
  const flip = rnd(9) < 0.5 ? -1 : 1, sc = 0.86 + 0.28 * rnd(3), shape = Math.floor(rnd(12) * 3) % 3;
  const heat = clamp(k * 2.6 - 0.1, 0, 3), a = 1 - smoothstep(0.93, 1, k);
  const F = R * (0.29 + 0.31 * ease) * sc * dieBack(k), rise = R * (0.29 + 0.31 * ease) * sc * (0.62 + 0.95 * k);
  if (detail) dirtFan(e, rnd, e.x, y0, k, 8, 1.0 + 0.2 * rnd(10), 1.0 + 0.25 * rnd(11));
  if (detail) dustSkirt(e, seed, rnd, e.x, y0, k, 1.7, 4);
  // Black smoke boiling up off the top of the cluster, drifting downwind as it climbs.
  smokeColumn(e, seed, rnd, e.x + flip * F * 0.25, y0 - rise - F * 0.7, k, detail ? 5 : 2, 1.35, 1.1, spriteOK);
  if (k < 0.97) {
    const late = a * smoothstep(0.03, 0.11, k);
    let tx = e.x, ty = y0 - rise;
    if (shape === 0 || lite) {
      // Broad eruption: a wide low ball flanked by two lobes (one hotter), a small ball flung high.
      if (!lite) fireball(e.x - flip * F * 1.02, y0 - F * (0.5 + 0.35 * k), F * 0.7, heat + 0.3, vb + 2, a, 1.15, 0.9, -flip);
      fireball(e.x + flip * F * 0.98, y0 - F * (0.55 + 0.45 * k), F * 0.62, heat + 0.15, vb + 4, a, 1.05, 1, flip);
      fireball(e.x, ty, F, heat, vb, a, 1.2, 0.94, flip);
      if (spriteOK) fireball(e.x + flip * F * 0.35, ty - F * (0.85 + 0.4 * k), F * 0.5, heat + 0.7, vb + 6, late, 1, 1, -flip);
      ty -= F * 0.4;
    } else if (shape === 1) {
      // Leaning tower: balls stacked on a slant, the top one coolest.
      const ln = flip * (0.35 + 0.3 * rnd(13));
      fireball(e.x, y0 - F * (0.55 + 0.25 * k), F * 0.86, heat + 0.1, vb + 1, a, 1.22, 0.9, flip);
      fireball(e.x + ln * F * 0.9, ty - F * 0.5, F * 0.95, heat + 0.2, vb, a, 1, 1.08, -flip);
      tx = e.x + ln * F * 1.85; ty = ty - F * (1.4 + 0.35 * k);
      if (spriteOK) fireball(tx, ty, F * 0.66, heat + 0.6, vb + 5, late, 1, 1, flip);
    } else {
      // Lopsided twin: two big balls side by side, the smaller one higher, a third thrown up and out.
      fireball(e.x - flip * F * 0.6, y0 - rise * 0.92, F * 0.95, heat, vb, a, 1.06, 1, flip);
      fireball(e.x + flip * F * 0.66, y0 - rise * 1.15 - F * 0.2, F * 0.78, heat + 0.25, vb + 3, a, 1, 1.05, -flip);
      tx = e.x + flip * F * 1.45; ty = y0 - rise * 1.3 - F * 0.95;
      if (spriteOK) fireball(tx, ty, F * 0.44, heat + 0.65, vb + 7, late, 1, 1, flip);
    }
    if (detail) crownLicks(rnd, tx, ty, F * 0.8, k, heat, a, 3, 31);
    fireLight(e.x, y0 - rise, F * 1.35, k, 0.55, 0.45);
  }
  // Ground flash: a hot, flat pool of light under the blast for its first instant.
  if (detail && k < 0.25) glow(bLight, lightGlows, 'warm', e.x, y0 - R * 0.25, Math.min(66, R * 1.05), (1 - k / 0.25) * 0.5, false);
  if (!lite) baseDust(e, rnd, e.x, y0, k, 1.0, detail ? 5 : 4);
  if (ring) { shockRing(e, rnd, e.x, y0, k, true, 2.0, 0.5); shockRing(e, rnd, e.x, y0, Math.max(0, k - 0.12), true, 1.2, 0.5, 0.6); }
  flashStage(e, rnd, e.x, y0 - R * 0.35, Math.min(44, R * 0.58), 5, true, detail);
}
/**
 * The very largest blast (the pit going up): the heavy cluster plus one irregular, smoky mushroom:
 * a rising cap of flattened fireballs wrapped in black smoke, over a ragged column of dark billows
 * (never a solid pillar of fire).
 */
function heroBlast(e: Explosion, seed: number, rnd: Rnd, k: number, detail: boolean, spriteOK: boolean, ring: boolean) {
  heavyBlast(e, seed, rnd, k, detail, spriteOK, false, ring);
  const R = e.radius, ease = easeOut(k), y0 = baseOf(e), vb = Math.floor(seed * 71);
  const capY = y0 - R * (0.7 + 1.1 * ease), capX = e.x + R * 0.12 * k, capF = R * (0.2 + 0.18 * ease);
  // ragged smoke column: staggered billows, thick and fire-lit low, thinning up into the cap
  if (k > 0.08) {
    const sk = smoothstep(0.08, 0.3, k);
    for (let j = 0; j < 5; j++) {
      const t = (j + 0.5) / 5, px = lerp(e.x, capX, t) + (rnd(j + 400) - 0.5) * R * 0.22, py = lerp(y0 - R * 0.2, capY + capF * 0.6, t);
      blastPuff(spriteOK && j === 2, BLAST_SMOKE, vb + j * 3, px, py, R * (0.16 - 0.04 * t) * (0.8 + 0.5 * rnd(j + 410)), sk * 0.92, t < 0.5 && k < 0.6, (rnd(j + 420) - 0.5) * 0.5);
    }
  }
  if (k < 0.97) {
    const heat = clamp(k * 2.8 + 0.3, 0, 3), a = 1 - smoothstep(0.86, 0.99, k);
    fireball(capX - capF * 0.75, capY + capF * 0.12, capF * 0.8, heat + 0.25, vb + 1, a, 1.3, 0.8, 1);
    fireball(capX + capF * 0.8, capY + capF * 0.05, capF * 0.75, heat + 0.35, vb + 4, a, 1.3, 0.82, -1);
    fireball(capX, capY - capF * 0.2, capF, heat, vb + 2, a, 1.45, 0.86, 1);
  }
  // roll-under: dark billows curling under the cap's rim
  if (k > 0.12) for (let j = 0; j < 4; j++) {
    const u = (j / 3 - 0.5) * 2;
    puffInto(bOver, STREAK_SMOKE, capX + u * capF * 1.45, capY + capF * (0.55 + 0.12 * Math.abs(u)), capF * (0.42 - 0.08 * Math.abs(u)), smoothstep(0.12, 0.32, k) * 0.9, vb + j * 2.3, k < 0.6);
  }
}
/** Flash starbursts of this frame (additive sprites). */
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

/** Procedural debris thrown by a blast (into the shared chunk queue): parts by archetype, plus sand clods from ground blasts. */
function blastDebris(e: Explosion, seed: number, fam: Fam) {
  const k = clamp(1 - e.life / e.maxLife, 0, 1);
  if (k > 0.97 || fam === Fam.Pop) return;
  const age = e.maxLife - e.life, R = e.radius, grounded = fam !== Fam.Air, sc = R / 56;
  const rnd = (i: number) => hash01(seed * 1013 + i * 7.31);
  const t = age + 0.02, shrink = 1 - smoothstep(0.75, 1, k) * 0.6, y0 = grounded ? baseOf(e) - 4 : e.y;
  const armour = fam >= Fam.Heavy && R >= 74, n = armour ? 9 : fam === Fam.Air ? 5 : 6;
  for (let i = 0; i < n; i++) {
    const ang = grounded ? -Math.PI * (0.1 + 0.8 * rnd(i + 20)) : rnd(i + 20) * TAU;
    const sp = R * (2.8 + 3.4 * rnd(i + 30));
    const vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp + 760 * t;
    const x = e.x + vx * t, y = y0 + Math.sin(ang) * sp * t + 380 * t * t;
    if (grounded && y > y0 + 6) continue;
    // Air bursts shed blades and skin panels; a tank kill throws track runs, road wheels and plates; other ground blasts mostly sand.
    const h = rnd(i + 50);
    const shape = fam === Fam.Air ? (h < 0.35 ? Chunk.Blade : h < 0.75 ? Chunk.Panel : Chunk.Shard)
      : armour ? (h < 0.22 ? Chunk.Clod : h < 0.5 ? Chunk.Track : h < 0.68 ? Chunk.Wheel : h < 0.88 ? Chunk.Panel : Chunk.Shard)
      : (h < 0.55 ? Chunk.Clod : h < 0.8 ? Chunk.Panel : Chunk.Shard);
    const cls = shape === Chunk.Clod ? 2 : rnd(i + 55) < 0.28 ? 1 : rnd(i + 56) < 0.3 ? 3 : 0;
    const size = (1.5 + 2.3 * rnd(i + 40)) * Math.max(0.75, sc) * shrink * (shape === Chunk.Blade ? 0.9 : shape === Chunk.Wheel ? 0.9 : 1);
    pushShard(x, y, vx, vy, size, age * (5 + 8 * rnd(i + 45)) + rnd(i + 46) * TAU, i % 4 === 0 && shape !== Chunk.Clod, cls, shape);
  }
}

// ---- Flak ---------------------------------------------------------------------------------------
// WWII AA airburst: a quick white-orange flash core, then a small dark, ragged, lingering smoke
// puff with a few glints thrown out. 12-22 px whatever radius the sim gives the burst, vector only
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
  // A few yellow-white glints thrown out of the burst.
  if (detail && age < 0.3 && k < 0.8) {
    const t = age + 0.02, p = bFront.path('#FFF0B8', Math.min(1, 1.3 - age * 3.2), 'lighter', 1.1);
    for (let i = 0; i < 4; i++) {
      const ang = rnd(i + 20) * TAU, sp = R * (9 + 7 * rnd(i + 25)), d = sp * t, l = Math.min(5, sp * 0.02 + 2);
      const sx = e.x + Math.cos(ang) * d, sy = e.y + Math.sin(ang) * d + 60 * t * t;
      p.moveTo(sx, sy); p.lineTo(sx - Math.cos(ang) * l, sy - Math.sin(ang) * l);
    }
  }
}

export function drawExplosions(ctx: CanvasRenderingContext2D, g: Game) {
  const ex = g.explosions;
  setBankColours(duskAmount(g));
  ctx.save();
  // FX sprites are soft and mostly upscaled: bilinear ('medium') rasters at about half the cost of bicubic.
  ctx.imageSmoothingQuality = 'medium';
  // Keep blast light out of the bedrock strip (HUD lives there).
  ctx.beginPath(); ctx.rect(-40, -40, W + 80, BEDROCK_Y + 40); ctx.clip();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Only the three newest blasts (two in a carpet strike) get dirt fans, debris, flame licks, flash
  // streaks and fragments (draw-op budget); the newest FLAK_DETAIL flak bursts get the full puff.
  let live = 0, flak = 0;
  for (const e of ex) if (e.life > 0) { if (e.kind === 'flak') flak++; else live++; }
  let rank = live, frank = flak; // newest has rank 1
  for (const e of ex) {
    if (e.life <= 0) continue;
    const seed = blastSeed(e);
    if (e.kind === 'flak') { flakBurst(e, seed, frank-- <= FLAK_DETAIL); continue; }
    const r = rank--, detail = r <= (live > 6 ? 2 : 3), spriteOK = r <= 5, lite = r > 6, ring = r <= 8;
    const k = clamp(1 - e.life / e.maxLife, 0, 1), fam = familyOf(e);
    const rnd = (i: number) => hash01(seed * 1013 + i * 7.31);
    switch (fam) {
      case Fam.Air: airBurst(e, seed, rnd, k, detail, spriteOK); break;
      case Fam.Pop: popBlast(e, seed, rnd, k, detail); break;
      case Fam.Ground: groundBlast(e, seed, rnd, k, detail, spriteOK, lite, ring); break;
      case Fam.Heavy: heavyBlast(e, seed, rnd, k, detail, spriteOK, lite, ring); break;
      case Fam.Hero: heroBlast(e, seed, rnd, k, detail, spriteOK, ring); break;
    }
    if (detail) blastDebris(e, seed, fam);
  }
  resolveFire();
  bBack.flush(ctx);
  bSmoke.flush(ctx);
  flakSmoke.flush(ctx);
  for (const s of smokeSprites) smokeSprite(ctx, s.col, s.v, s.x, s.y, s.r, s.a, s.lit, s.tilt);
  releaseSprites(smokeSprites);
  bDirt.flush(ctx);
  bFire.flush(ctx);
  drawFireSprites(ctx);
  bOver.flush(ctx);
  bDust.flush(ctx);
  bLight.flush(ctx);
  drawGlowSprites(ctx, lightGlows);
  bFlash.flush(ctx);
  drawFlashes(ctx);
  bFront.flush(ctx);
  flushShards(ctx);
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Debris chunks: one shared queue of tumbling vehicle pieces in muted wreck colours (charcoal,
// rust, scorched olive). Big pieces are recognisable parts with a crisp dark outline: a tank
// turret with its barrel (tumbling, smoking, its torn ring glowing), long rotor blades cartwheeling
// with a motion smear and a painted tip, road wheels with hub and spokes, kinked runs of track
// links, and bent skin panels (painted face, fold line, rivets). Small fragments stay plain dark
// shards and sand clods. Hot pieces glow along one edge and trail a grey smoke wisp: no bright
// tail, no dot head, so debris never reads as a falling munition.
const enum Chunk { Shard = 0, Panel = 1, Blade = 2, Track = 3, Wheel = 4, Clod = 5, Turret = 6 }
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
/** Tank turret (barrel along +u): sloped cast body, then the gun tube and muzzle brake. */
const TURRET_PTS: Poly = [[-1.35, 0.42], [0.95, 0.42], [1.22, 0.05], [1.0, -0.4], [0.3, -0.62], [-0.85, -0.6], [-1.42, -0.15]];
const BARREL_PTS: Poly = [[0.9, -0.13], [2.85, -0.11], [2.85, -0.19], [3.15, -0.19], [3.15, 0.15], [2.85, 0.15], [2.85, 0.08], [0.9, 0.1]];
const SHARD_BODY = ['#2E2926', '#6A3C26', '#B89064', '#4C4934'] as const;
/** Painted outer face of a skin panel per wreck class (the back of a panel shows the dark body colour). */
const PANEL_FACE = ['#6E695C', '#8E5A36', '#C8A070', '#707248'] as const;
const OUTLINE = '#120D0A';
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
  // Creation order is draw order: trails and smears, outlines, bodies, faces, details, light edges.
  const dust = b.path('rgb(206,172,124)', 0.26);
  const heavy = b.path('rgb(46,40,37)', 0.5, 'source-over', 5);
  const wisp = b.path('rgb(104,96,90)', 0.28, 'source-over', 2.8);
  const ghost = b.path('#2A2522', 0.24);
  const outline = b.path(OUTLINE, 1, 'source-over', 1.7);
  const bodies = [b.path(SHARD_BODY[0], 1), b.path(SHARD_BODY[1], 1), b.path(SHARD_BODY[2], 1), b.path(SHARD_BODY[3], 1)];
  const faces = [b.path(PANEL_FACE[0], 1), b.path(PANEL_FACE[1], 1), b.path(PANEL_FACE[2], 1), b.path(PANEL_FACE[3], 1)];
  const tur = b.path('#5A5638', 1), turDark = b.path('#3A3726', 1), steel = b.path('#3C3E38', 1);
  const hub = b.path('#16120F', 1), hubLit = b.path('#77705A', 1);
  const detail = b.path('#15110E', 0.85, 'source-over', 0.9);
  const tip = b.path('#E2B23A', 1);
  const edge = b.path('rgb(228,214,192)', 0.72, 'source-over', 0.9);
  const hotEdge = b.path('#E8582A', 0.85, 'lighter', 1.1);
  const ring = b.path('#FF8A2A', 0.9, 'lighter', 1.8);
  // LOD: in a debris-heavy frame (a carpet strike throws 100+ pieces) only the bigger pieces keep
  // their outline, edge and wisp; every piece keeps its tumbling silhouette.
  const busy = shN > 48, edgeMin = busy ? 2.6 : 1.6, heroMin = busy ? 3.4 : 2.6, minSize = shN > 72 ? 1.3 : 0;
  for (let i = 0; i < shN; i++) {
    const x = shX[i]!, y = shY[i]!, vx = shVX[i]!, vy = shVY[i]!, shape = shK[i]! as Chunk;
    let s = shS[i]!;
    const hot = shHot[i] === 1;
    if (s < minSize && !hot) continue; // a debris storm drops its tiniest specks
    const sp = Math.hypot(vx, vy) || 1, ux = vx / sp, uy = vy / sp;
    const rot = shR[i]!, cls = shC[i]!, body = bodies[cls]!;
    if (shape === Chunk.Clod) {
      if (sp > 90 && s > 1.4) {
        // Faint dust streak behind a flying clod.
        const L = Math.min(14, sp * 0.028), w = s * 0.55;
        dust.moveTo(x - uy * w, y + ux * w); dust.lineTo(x - ux * L, y - uy * L); dust.lineTo(x + uy * w, y - ux * w); dust.closePath();
      }
      polyInto(body, CLOD_PTS, x, y, Math.cos(rot) * s, Math.sin(rot) * s);
      continue;
    }
    if (shape === Chunk.Turret) {
      // The hero piece of a tank kill: a turret with its gun, tumbling, a thick smoke trail and a
      // flame licking out of the torn turret ring.
      s = Math.max(s, 7.2);
      const c = Math.cos(rot) * s, sn = Math.sin(rot) * s;
      if (sp > 20) {
        const L = Math.min(30, 10 + sp * 0.06);
        heavy.moveTo(x, y); heavy.quadraticCurveTo(x - ux * L * 0.6, y - uy * L * 0.6 - L * 0.2, x - ux * L, y - uy * L - L * 0.6);
      }
      polyInto(outline, TURRET_PTS, x, y, c, sn); polyInto(outline, BARREL_PTS, x, y, c, sn);
      polyInto(steel, BARREL_PTS, x, y, c, sn);
      polyInto(tur, TURRET_PTS, x, y, c, sn);
      // camo blotch, hatch, and the torn ring glowing along the underside
      const P = (u: number, v: number) => [x + u * c - v * sn, y + u * sn + v * c] as const;
      const [bx, by] = P(-0.35, -0.12);
      turDark.moveTo(bx + 0.42 * s, by); turDark.ellipse(bx, by, 0.42 * s, 0.17 * s, rot, 0, TAU);
      const [hx, hy] = P(-0.25, -0.6);
      tur.moveTo(hx, hy); tur.arc(hx, hy, 0.22 * s, rot + Math.PI, rot + TAU); tur.closePath();
      detail.moveTo(hx + 0.22 * s * Math.cos(rot + Math.PI), hy + 0.22 * s * Math.sin(rot + Math.PI)); detail.arc(hx, hy, 0.22 * s, rot + Math.PI, rot + TAU);
      const [r0x, r0y] = P(-1.1, 0.44), [r1x, r1y] = P(0.8, 0.44);
      ring.moveTo(r0x, r0y); ring.lineTo(r1x, r1y);
      const [e0x, e0y] = P(-0.85, -0.6), [e1x, e1y] = P(0.3, -0.62);
      edge.moveTo(e0x, e0y); edge.lineTo(e1x, e1y);
      if (hot) {
        const [fx, fy] = P(-0.2, 0.5);
        flameLick(b, fx, fy, sp > 20 ? Math.atan2(-vy, -vx) : -Math.PI / 2, s * 1.4, s * 0.7, s * 0.2 * Math.sin(rot * 3), 1, 0.9);
      }
      continue;
    }
    // Hot pieces trail a short, soft smoke wisp (grey, curling up as it lags), never a fiery tail.
    if (hot && (!busy || s > 1.8) && sp > 30) {
      const L = Math.min(9, 3 + sp * 0.012) * Math.min(1.3, s / 2.6 + 0.5);
      const w0 = x - ux * s * 0.7, h0 = y - uy * s * 0.7;
      wisp.moveTo(w0, h0); wisp.quadraticCurveTo(w0 - ux * L * 0.6 + uy * L * 0.2, h0 - uy * L * 0.6 - L * 0.25, w0 - ux * L, h0 - uy * L - L * 0.55);
    }
    const showEdge = s > edgeMin, hero = s >= heroMin;
    if (shape === Chunk.Wheel) {
      // Road wheel tumbling: a tyre foreshortened by its spin, hub with spokes, outline and a lit rim.
      s = Math.max(s, 4);
      const rx = s * 1.1, ry = s * (0.4 + 0.6 * Math.abs(Math.cos(rot * 1.3))), tw = rot * 0.2;
      if (hero || s >= 3) { outline.moveTo(x + rx, y); outline.ellipse(x, y, rx, ry, tw, 0, TAU); }
      hub.moveTo(x + rx, y); hub.ellipse(x, y, rx, ry, tw, 0, TAU);
      hubLit.moveTo(x + rx * 0.58, y); hubLit.ellipse(x, y, rx * 0.58, ry * 0.58, tw, 0, TAU);
      for (let k = 0; k < 3; k++) {
        const a = rot * 2 + k * (TAU / 3), ca = Math.cos(a), sa = Math.sin(a);
        detail.moveTo(x, y); detail.lineTo(x + ca * rx * 0.52 * Math.cos(tw) - sa * ry * 0.52 * Math.sin(tw), y + ca * rx * 0.52 * Math.sin(tw) + sa * ry * 0.52 * Math.cos(tw));
      }
      hub.moveTo(x + rx * 0.16, y); hub.ellipse(x, y, rx * 0.16, ry * 0.16, tw, 0, TAU);
      if (showEdge) { edge.moveTo(x - rx * 0.8, y - ry * 0.55); edge.ellipse(x, y, rx * 0.98, ry * 0.98, tw, Math.PI * 1.12, Math.PI * 1.88); }
      continue;
    }
    const c = Math.cos(rot) * s, sn = Math.sin(rot) * s;
    if (shape === Chunk.Track) {
      // Two or three linked track plates, kinked at the pins, with grousers on the outer face.
      const n = s > 2.6 ? 3 : 2, kink = Math.sin(rot * 2.1) * 0.35;
      let ax = x - (n - 1) * 0.55 * c, ay = y - (n - 1) * 0.55 * sn;
      for (let k = 0; k < n; k++) {
        const ka = rot + (k - (n - 1) / 2) * kink, kc = Math.cos(ka) * s, ks = Math.sin(ka) * s;
        for (const p of hero ? [outline, body] : [body]) {
          p.moveTo(ax - 0.5 * kc + 0.42 * ks, ay - 0.5 * ks - 0.42 * kc);
          p.lineTo(ax + 0.5 * kc + 0.42 * ks, ay + 0.5 * ks - 0.42 * kc);
          p.lineTo(ax + 0.5 * kc - 0.42 * ks, ay + 0.5 * ks + 0.42 * kc);
          p.lineTo(ax - 0.5 * kc - 0.42 * ks, ay - 0.5 * ks + 0.42 * kc);
          p.closePath();
        }
        if (hero) { detail.moveTo(ax - 0.05 * kc + 0.42 * ks, ay - 0.05 * ks - 0.42 * kc); detail.lineTo(ax - 0.05 * kc + 0.7 * ks, ay - 0.05 * ks - 0.7 * kc); }
        if (showEdge && k !== 1) { const e = edge; e.moveTo(ax - 0.45 * kc + 0.42 * ks, ay - 0.45 * ks - 0.42 * kc); e.lineTo(ax + 0.45 * kc + 0.42 * ks, ay + 0.45 * ks - 0.42 * kc); }
        ax += 1.1 * kc; ay += 1.1 * ks;
      }
      continue;
    }
    const variants = SHAPES[shape]!, v = (Math.floor(s * 7.3 + rot * 0.17) & 1), pts = variants[v]!;
    // Blades and panels flip their apparent width as they tumble (foreshortening).
    const flipK = Math.cos(rot * 0.7), sx = shape === Chunk.Blade ? 1 : 0.75 + 0.25 * Math.abs(flipK);
    if (shape === Chunk.Blade && hero) {
      // Cartwheeling rotor blade: a faint smear a quarter-turn behind, outline, painted tip.
      const gr = rot - 0.45, gc = Math.cos(gr) * s, gs = Math.sin(gr) * s;
      polyInto(ghost, pts, x, y, gc, gs, sx);
      polyInto(outline, pts, x, y, c, sn, sx);
      polyInto(body, pts, x, y, c, sn, sx);
      const t0x = x + 1.75 * c, t0y = y + 1.75 * sn;
      tip.moveTo(t0x - 0.3 * sn, t0y + 0.3 * c); tip.lineTo(x + 2.2 * c - 0.2 * sn, y + 2.2 * sn + 0.2 * c); tip.lineTo(x + 2.25 * c + 0.12 * sn, y + 2.25 * sn - 0.12 * c); tip.lineTo(t0x + 0.3 * sn, t0y - 0.3 * c); tip.closePath();
    } else if (shape === Chunk.Panel && hero) {
      // Bent skin panel: painted face (or the dark back as it flips), a fold line and rivets.
      polyInto(outline, pts, x, y, c, sn, sx);
      polyInto(flipK > -0.2 ? faces[cls]! : body, pts, x, y, c, sn, sx);
      const fu = 0.15 * sx, P = (u: number, w: number) => [x + u * sx * c - w * sn, y + u * sx * sn + w * c] as const;
      const [f0x, f0y] = P(fu + 0.2, -0.6), [f1x, f1y] = P(fu - 0.25, 0.62);
      detail.moveTo(f0x, f0y); detail.lineTo(f1x, f1y);
      for (let k = 0; k < 3; k++) { const [rx, ry] = P(-1.1 + k * 0.45, -0.2); hub.moveTo(rx + 0.6, ry); hub.arc(rx, ry, Math.max(0.45, s * 0.07), 0, TAU); }
    } else {
      if (hero) polyInto(outline, pts, x, y, c, sn, sx);
      polyInto(body, pts, x, y, c, sn, sx);
    }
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
/** Chunk shape for a sim debris particle: the sim's `chunk` hint if present (read as a string), else picked from its id. */
function chunkOf(p: Particle, cls: number): Chunk {
  const hint = (p as { chunk?: string }).chunk;
  if (hint === 'turret') return Chunk.Turret;
  if (cls === 2) return Chunk.Clod;
  if (hint === 'blade') return Chunk.Blade;
  if (hint === 'panel') return Chunk.Panel;
  if (hint === 'track') return Chunk.Track;
  if (hint === 'wheel') return Chunk.Wheel;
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
/** Flame tongue: a rounded root of radius r at (x, y), tapering to a point L beyond it along (dx, dy). */
function flameInto(p: Path2D, x: number, y: number, r: number, dx: number, dy: number, L: number) {
  const nx = -dy, ny = dx, tx = x + dx * (r + L), ty = y + dy * (r + L), w = r * 0.78;
  p.moveTo(x + nx * w, y + ny * w);
  p.quadraticCurveTo(x + nx * w * 0.9 + dx * L * 0.45, y + ny * w * 0.9 + dy * L * 0.45, tx, ty);
  p.quadraticCurveTo(x - nx * w * 0.9 + dx * L * 0.45, y - ny * w * 0.9 + dy * L * 0.45, x - nx * w, y - ny * w);
  p.quadraticCurveTo(x - nx * w * 0.8 - dx * r * 1.1, y - ny * w * 0.8 - dy * r * 1.1, x - dx * r * 0.9, y - dy * r * 0.9);
  p.quadraticCurveTo(x + nx * w * 0.8 - dx * r * 1.1, y + ny * w * 0.8 - dy * r * 1.1, x + nx * w, y + ny * w);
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
        const hot = shape === Chunk.Turret ? k > 0.08 : cls !== 2 && k > 0.25 && sp > 40 && (p.size >= 5 || hash01(p.id * 3.3) < 0.3);
        // Hero pieces (turret, rotor blades, big panels) draw a touch larger than their sim size.
        const big = shape === Chunk.Turret ? 1.1 : shape === Chunk.Blade ? (p.size >= 5 ? 1.2 : 1.05) : shape === Chunk.Panel && p.size >= 5 ? 1.25 : 1.15;
        pushShard(x, y, p.vx, p.vy, p.size * (cls === 2 ? 0.85 : big) * Math.min(1, k * 3), p.angle, hot, cls, shape);
        break;
      }
      case 'fire': {
        // Flame lick: a pointed tongue with a rounded root, licking upward (fire rises) and leaning
        // away from its motion, rim/body/core per cooling stage: never a round blob.
        // Blast-core fire is white-hot for its first instant (the white-flash stage), then yellow, orange, red.
        const young = (1 - k) * p.maxLife < FLASH_HOLD && (p.color === COLORS.fireCore || p.vx * p.vx + p.vy * p.vy > 4900);
        const stage = k > 0.62 ? 0 : k > 0.3 ? 1 : 2, aa = k > 0.5 ? 1 : 0.6, cols = young ? WHITE_HOT : FIRE_LAYERS[stage]!;
        const r = Math.max(0.6, p.size) * 0.78 * (0.84 + 0.16 * Math.sin(clock * 47 + p.spin * 11));
        if (stage === 0 && r > 6) { const pb = fb.path('#FF9A3A', 0.22 * aa, 'lighter'); const rr = r * 1.4; pb.moveTo(x + rr, y); pb.arc(x, y, rr, 0, TAU); }
        // Fast licks (a blast throwing fire out) trail back toward where they came from, a starburst of
        // comets; as they slow they turn upward and lean with the wind.
        const spd = Math.hypot(p.vx, p.vy) || 1, fast = smoothstep(40, 140, spd);
        let dx = (-p.vx / spd) * fast + (clamp(-p.vx * 0.006, -0.8, 0.8) + Math.sin(clock * 9 + p.spin * 7) * 0.12) * (1 - fast), dy = (-p.vy / spd) * fast - (1 - fast);
        const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        const L = r * (1.7 + 0.5 * Math.sin(clock * 23 + p.spin * 5)) * (stage === 0 ? 0.9 : stage === 1 ? 1.25 : 1.05);
        // Rim over, body and core additive: licks blend into the fireball instead of sitting on it as flat drops.
        flameInto(fb.path(cols[0], 0.78 * aa), x, y, r, dx, dy, L);
        if (r > 3.2 && stage < 2) flameInto(fb.path(cols[1], 0.8 * aa, 'lighter'), x, y + r * 0.1, r * 0.6, dx, dy, L * 0.62);
        if (r > 4.5 && stage === 0) flameInto(fb.path(cols[2], 0.9 * aa, 'lighter'), x, y + r * 0.15, r * 0.3, dx, dy, L * 0.35);
        break;
      }
      case 'spark': {
        // Sparks and embers are small yellow-white glints with no outline (red with an ink outline is
        // reserved for hostile rounds, so the two never read alike).
        const tint = p.color === COLORS.relief || p.color === COLORS.warning ? p.color : null;
        if (p.maxLife > 0.9) {
          // Long-lived sparks are drifting embers / victory glitter: twinkling glints, not rain streaks.
          const glow = p.color === COLORS.relief ? GLITTER_GLOW.cyan : GLITTER_GLOW.gold;
          const tw = (0.55 + 0.45 * Math.sin(clock * 17 + p.spin * 9)) * Math.min(1, k * 1.6);
          const r = p.size * 2.6 * tw, gp = fb.path(glow, 0.22, 'lighter');
          gp.moveTo(x + r, y); gp.arc(x, y, r, 0, TAU);
          const sz = p.size * (0.8 + 0.7 * tw), sp = fb.path(tint ?? '#FFF2C4', 0.95, 'lighter');
          sp.moveTo(x, y - sz * 1.6); sp.lineTo(x + sz * 0.4, y - sz * 0.4); sp.lineTo(x + sz * 1.6, y); sp.lineTo(x + sz * 0.4, y + sz * 0.4);
          sp.lineTo(x, y + sz * 1.6); sp.lineTo(x - sz * 0.4, y + sz * 0.4); sp.lineTo(x - sz * 1.6, y); sp.lineTo(x - sz * 0.4, y - sz * 0.4);
          sp.closePath();
          break;
        }
        // Short sparks: tiny, thin yellow-white glints (a few px, no bright head), never a dart.
        const sp = Math.hypot(p.vx, p.vy) || 1, L = Math.min(4.5, 1.2 + sp * 0.012);
        const st = fb.path(tint ?? (k > 0.5 ? '#FFF6D4' : '#FFE18C'), k > 0.45 ? 0.95 : 0.5, 'lighter', p.size >= 1.9 ? 1.2 : 1);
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
      // Torn canopy panel: a crumpled, striped scrap of chute with a dark hem and two dangling
      // shroud lines, fluttering as it drifts down (never a bare white sliver), fading once it slows.
      const sp = Math.hypot(p.vx, p.vy), s = Math.min(11, p.size * 0.72);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, k * 2.2) * (sp < 25 ? 0.5 + sp / 50 : 1);
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.angle * 0.6 + Math.sin(p.angle * 1.7) * 0.6);
      const fl = Math.sin(p.angle * 3), sag = s * (0.35 + 0.3 * fl);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(58,36,30,0.8)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-s * 0.8, s * 0.2); ctx.lineTo(-s * 0.3 + fl, s * 1.5); ctx.moveTo(s * 0.8, s * 0.15); ctx.lineTo(s * 0.35 - fl, s * 1.45); ctx.stroke();
      const cloth = () => { ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -sag * 2, s, 0); ctx.lineTo(s * 0.55, s * 0.34); ctx.lineTo(s * 0.15, s * 0.12); ctx.lineTo(-s * 0.3, s * 0.38); ctx.lineTo(-s * 0.7, s * 0.16); ctx.closePath(); };
      cloth(); ctx.fillStyle = p.color; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = COLORS.canopyStripe; ctx.fillRect(-s * 0.32, -s * 1.4, s * 0.38, s * 2.2);
      ctx.fillStyle = 'rgba(60,30,24,0.25)'; ctx.fillRect(-s, s * 0.02, s * 2, s * 0.5);
      ctx.restore();
      cloth(); ctx.strokeStyle = 'rgba(52,30,24,0.85)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
      break;
    }
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
