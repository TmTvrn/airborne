// Projectiles, explosions and particles.
// Colour language: friendly fire is cyan-white (AA) and lavender (mortar); hostile fire is hot
// red/orange with dark outlines and smoke. Explosions are multi-stage Metal Slug blasts built
// from baked volumetric flipbooks and union-filled batches (no per-entity gradients, no shadowBlur).
import { COLORS, GROUND_Y, KNOLL, KNOLL_FOOT_X, W, WEAPONS, groundAt } from '../config.js';
import { clamp, lerp, smoothstep } from '../collision.js';
import type { Game } from '../game.js';
import type { Explosion, Particle } from '../types.js';
import {
  TAU, BEDROCK_Y, clock, pos, reducedMotion, hash01, parseColor, darkenColor, drawGlow, smokeSprite, drawFireball, getGlow, toneLum,
  fxBudget, spend, FillBatch, glowInto, puffInto, getFlash, duskAmount, drawFireFrame, fireBallR, drawSmokeFrame, getFireLight, extendFxBudget, type GlowKind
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
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(0.8, 0.8);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.92;
  // Outline-free, thin and desaturated: a dull gunmetal body with a darker underside (that is what
  // holds it against pale sand and dark dusk ground), never the ink outline, red body and white-hot
  // core that mark a round that can hurt the position.
  if (rocket) {
    const fl = 2.6 + Math.sin(clock * 60 + id * 2.3) * 0.8;
    ctx.fillStyle = 'rgba(196,170,140,0.5)';
    ctx.beginPath(); ctx.moveTo(-7.5, -1); ctx.lineTo(-7.5 - fl, 0); ctx.lineTo(-7.5, 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4E504A';
    ctx.beginPath(); ctx.moveTo(-7, -1.6); ctx.lineTo(-9.2, -3.8); ctx.lineTo(-4.4, -1.6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-7, 1.6); ctx.lineTo(-9.2, 3.8); ctx.lineTo(-4.4, 1.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8E9088';
    ctx.beginPath(); ctx.roundRect(-7.5, -1.7, 12.5, 3.4, 1.6); ctx.fill();
    ctx.fillStyle = 'rgba(40,40,36,0.75)'; ctx.fillRect(-7, 0.3, 11.5, 1.4);
    ctx.fillStyle = 'rgba(226,228,218,0.6)'; ctx.fillRect(-5.5, -1.2, 8, 0.7);
    ctx.fillStyle = '#44463F';
    ctx.beginPath(); ctx.moveTo(5, -1.7); ctx.quadraticCurveTo(8.4, -1, 9, 0); ctx.quadraticCurveTo(8.4, 1, 5, 1.7); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#93948A';
    ctx.beginPath(); ctx.moveTo(-4.6, -2); ctx.lineTo(2, -2); ctx.quadraticCurveTo(5.8, -1.6, 6.2, 0); ctx.quadraticCurveTo(5.8, 1.6, 2, 2); ctx.lineTo(-4.6, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(44,44,38,0.8)'; ctx.fillRect(-4.6, 0.4, 9.5, 1.6);
    ctx.fillStyle = 'rgba(232,232,222,0.65)'; ctx.fillRect(-3.6, -1.3, 6, 0.7);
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
    strokeTrail(ctx, m.trail, p, k => `rgba(30,22,52,${k * 0.24})`, k => 1.6 + k * 2);
    strokeTrail(ctx, m.trail, p, k => `rgba(170,156,255,${k * 0.7})`, k => 0.6 + k * 1.6);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'lav', p.x, p.y, 9, 0.55);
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
// Each shell reads as a fine, hot tracer: a thin white core inside a narrow cyan glow that tapers
// away behind it, plus a fainter twin streak trailing it by half a firing interval (the second
// barrel's round), so a burst reads as a twin-barrel stream of light rather than pills. Every tracer of
// the frame shares one union batch: about ten fills/strokes however many rounds are in the air.
const tBatch = new FillBatch();
const TRACER_LEN = 34, TWIN_OFF = 3.4, TWIN_LAG = WEAPONS.aa.speed * WEAPONS.aa.interval * 0.5;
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
    // A faint dark edge (definition against pale sky and sand), a long thinning tail, a narrow
    // cyan glow and a fine white core: a hot streak, not a capsule.
    tracerSeg(b.path('rgb(4,30,40)', 0.3, 'source-over', 4.2), p.x, p.y, ux, uy, 0, len * 0.7);
    tracerSeg(b.path('rgb(96,214,240)', 0.28, 'lighter', 1.1), p.x, p.y, ux, uy, len, len + 24);
    tracerSeg(b.path('rgb(90,214,242)', 0.55, 'lighter', 2.2), p.x, p.y, ux, uy, len * 0.45, len);
    tracerSeg(b.path('rgb(90,214,242)', 0.95, 'lighter', 3.4), p.x, p.y, ux, uy, 0, len * 0.55);
    tracerSeg(b.path('#F2FFFF', 1, 'source-over', 1.4), p.x, p.y, ux, uy, 0, len * 0.5);
    if (twin) {
      tracerSeg(b.path('rgb(90,214,242)', 0.6, 'lighter', 2.2), tx, ty, ux, uy, 0, tlen * 0.8);
      tracerSeg(b.path('#E6FCFF', 0.9, 'source-over', 1), tx, ty, ux, uy, 0, tlen * 0.4);
    }
    b.circle('#FFFFFF', 1, p.x, p.y, curving ? 1.8 : 1.5);
    if (n++ < 6) glowInto(b, 'cyan', p.x, p.y, curving ? 10 : 8, 0.7);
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
// Every fireball is a volumetric noise-textured flipbook (common.ts: white-hot flash -> turbulent
// temperature-graded ball -> soot creeping in from the rim -> rolling smoke), picked by variant and
// mirrored, turned, stretched, scaled and played at its own rate per blast, so no two blasts match;
// smoke is the matching flipbook puff. The biggest of the frame get the sprites (weight-ranked
// budgets); the rest, and everything else, are accumulated into union-fill batches (one fill per
// style), so a carpet of blasts costs a few dozen draw ops.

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
interface PendingSprite { x: number; y: number; r: number; a: number; heat: number; v: number; col: string; lit: boolean; tilt: number; sx: number; sy: number; t: number; z: number; }
const smokeSprites: PendingSprite[] = [], lightGlows: PendingSprite[] = [], lightPools: PendingSprite[] = [];
const spritePool: PendingSprite[] = [];
function pending(list: PendingSprite[]): PendingSprite {
  const s = spritePool.pop() ?? { x: 0, y: 0, r: 0, a: 0, heat: 0, v: 0, col: '', lit: false, tilt: 0, sx: 1, sy: 1, t: 0, z: 0 };
  s.tilt = 0; s.sx = 1; s.sy = 1; s.t = 0; s.z = 0;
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

/**
 * One smoke puff: queued as a rolling flipbook sprite (flipbook time ft, turned by tilt) if `sprite`
 * and big enough; the 'expl' budget goes to the heaviest puffs of the frame (resolveSmoke), the rest
 * are batched vector puffs.
 */
function blastPuff(sprite: boolean, col: string, variant: number, x: number, y: number, r: number, alpha: number, fireLit = false, tilt = 0, ft = 0.3) {
  if (alpha <= 0.03 || r < 0.6) return;
  if (sprite && r >= 9) {
    const s = pending(smokeSprites);
    s.x = x; s.y = y; s.r = r; s.a = alpha; s.v = variant; s.col = col; s.lit = fireLit; s.tilt = tilt; s.t = ft; s.z = blastZ++;
  } else vectorPuff(bSmoke, col, x, y, r, alpha, variant * 1.37, fireLit, toneLum(col) < 80 ? 1.4 : 1);
}
const smokeIdx: number[] = [];
/** Gives the 'expl' sprite budget to the heaviest queued puffs; the rest become vector puffs. */
function resolveSmoke() {
  smokeIdx.length = 0;
  for (let i = 0; i < smokeSprites.length; i++) smokeIdx.push(i);
  const w = (q: PendingSprite) => q.r * q.r * Math.min(1, q.a);
  smokeIdx.sort((p, q) => w(smokeSprites[q]!) - w(smokeSprites[p]!));
  let n = 0;
  for (const i of smokeIdx) {
    const q = smokeSprites[i]!;
    if (spend('expl')) { q.heat = 1; n++; continue; }
    q.heat = 0;
    vectorPuff(bSmoke, q.col, q.x, q.y, q.r, q.a, q.v * 1.37, q.lit, toneLum(q.col) < 80 ? 1.4 : 1);
  }
  return n;
}
/**
 * Vector stand-in for a puff that got no sprite. Big translucent vector lobes read as stacked discs,
 * so a big one shrinks to its dense heart (a faint big one is left to the sprites around it).
 */
function vectorPuff(b: FillBatch, col: string, x: number, y: number, r: number, a: number, seed: number, lit: boolean, density = 1) {
  if (r > 18) { if (a < 0.3) return; r = 18 + (r - 18) * 0.35; a *= 0.75; }
  // Pale dust and smoke as flat lobes read as cartoon clouds; keep them as a light haze.
  if (r >= 8 && toneLum(col) >= 100) { r *= 0.85; a *= 0.45; }
  // Dark columns past the sprite budget: faint, or the lobes stack into rows of identical circles.
  else if (r >= 8) a *= 0.6;
  puffInto(b, col, x, y, r * 0.95, a, seed, lit, density, true);
}
function drawSmokeSprites(ctx: CanvasRenderingContext2D) {
  smokeIdx.length = 0;
  for (let i = 0; i < smokeSprites.length; i++) if (smokeSprites[i]!.heat > 0) smokeIdx.push(i);
  smokeIdx.sort((p, q) => smokeSprites[p]!.z - smokeSprites[q]!.z);
  for (const i of smokeIdx) { const q = smokeSprites[i]!; drawSmokeFrame(ctx, q.col, q.v, q.t, q.x, q.y, q.r, q.a, q.tilt, q.lit, q.v & 1 ? -1 : 1); }
  ctx.globalAlpha = 1;
  releaseSprites(smokeSprites);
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
function raggedInto(b: FillBatch, x: number, y: number, rx: number, ry: number, rot: number, seed: number, heat: number, alpha: number, layers = 4, spikes = true) {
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
      const spike = spikes && L === 0 && rx >= 16 && (i === 2 || i === 9) && hash01(seed * 7.1 + i) < 0.8;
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
// Every fireball of the frame is queued as a volumetric flipbook draw (common.ts: a noise-textured
// ball that flashes white-hot, boils out through yellow and orange, cools from the rim into soot
// and ends as rolling smoke). The biggest visible ones get the sprite while the 'fire' budget lasts;
// the rest (small, far) are batched ragged vector balls. Draw order: older blasts first, and within
// a blast its back lobes before its front ones (z).
interface FireReq { x: number; y: number; s: number; t: number; v: number; a: number; sx: number; sy: number; flip: number; rot: number; z: number; sprite: boolean; }
const fireQ: FireReq[] = [];
let fireN = 0, blastZ = 0;
/**
 * Queues a flipbook fireball: sprite half-size s (its ball reaches fireBallR(t) * s), flipbook time
 * t (0 white-hot flash .. 1 rolling smoke), stretched (sx, sy), mirrored (flip) and turned (rot).
 */
function fireball(x: number, y: number, s: number, t: number, variant: number, alpha: number, sx = 1, sy = 1, flip = 1, rot = 0) {
  if (s < 2 || alpha <= 0.03 || t >= 0.999) return;
  let r = fireQ[fireN];
  if (!r) { r = { x: 0, y: 0, s: 0, t: 0, v: 0, a: 0, sx: 1, sy: 1, flip: 1, rot: 0, z: 0, sprite: false }; fireQ.push(r); }
  fireN++;
  r.x = x; r.y = y; r.s = s; r.t = clamp(t, 0, 1); r.v = variant; r.a = alpha; r.sx = sx; r.sy = sy; r.flip = flip; r.rot = rot; r.z = blastZ++; r.sprite = false;
}
const fireOrder: number[] = [];
const fireW = (r: FireReq) => { const F = r.s * fireBallR(r.t); return F * F * r.sx * r.sy * Math.min(1, r.a) * (r.t < 0.8 ? 1 : 0.55); };
/** Hands the sprite budget to the biggest visible balls, and queues the rest as vector balls into bFire. */
function resolveFire() {
  fireOrder.length = 0;
  for (let i = 0; i < fireN; i++) { const r = fireQ[i]!; if (r.s * fireBallR(r.t) > 5) fireOrder.push(i); }
  fireOrder.sort((p, q) => fireW(fireQ[q]!) - fireW(fireQ[p]!));
  for (const i of fireOrder) { if (!spend('fire')) break; fireQ[i]!.sprite = true; }
  for (let i = 0; i < fireN; i++) {
    const r = fireQ[i]!;
    if (r.sprite) continue;
    const F = r.s * fireBallR(r.t);
    // Past the sprite budget: a soft two-tone ball (never the white-cored third layer, which read as a donut).
    raggedInto(bFire, r.x, r.y, F * r.sx, F * r.sy, r.rot, r.v * 0.37 + 0.11, Math.max(r.t, 0.3) * 3.1, r.a * 0.75, 2, false);
  }
}
const drawIdx: number[] = [];
/** The flipbook fireballs, older blasts first, back lobes before front ones. */
function drawFireSprites(ctx: CanvasRenderingContext2D) {
  drawIdx.length = 0;
  for (let i = 0; i < fireN; i++) if (fireQ[i]!.sprite) drawIdx.push(i);
  drawIdx.sort((p, q) => fireQ[p]!.z - fireQ[q]!.z);
  ctx.globalCompositeOperation = 'source-over';
  for (const i of drawIdx) { const r = fireQ[i]!; drawFireFrame(ctx, r.v, r.t, r.x, r.y, r.s, r.a, r.rot, r.sx, r.sy, r.flip); }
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
/**
 * Black smoke boiling up from (x, y0): volumetric flipbook puffs that swell, roll (each turns as it
 * climbs) and drift downwind, dense low and thinning up top, further along their flipbook the
 * higher they sit (dense billow -> wisps). Fire-lit from below while the blast is young.
 */
function smokeColumn(e: Explosion, seed: number, rnd: Rnd, x: number, y0: number, k: number, n: number, tall: number, width: number, spriteOK: boolean) {
  const R = e.radius, age = e.maxLife - e.life, ease = easeOut(k), vb = Math.floor(seed * 97), dir = rnd(70) < 0.5 ? -1 : 1;
  const smokeK = smoothstep(0.06, 0.34, k), fade = 1 - smoothstep(0.72, 1, k) * 0.5;
  for (let j = 0; j < n; j++) {
    const hj = n > 1 ? j / (n - 1) : 0;
    const rise = R * (0.25 + hj * tall) * (0.3 + 0.7 * ease) + age * 34 * hj;
    const r = R * width * (0.28 + 0.18 * hj) * (0.55 + 0.75 * k) * (j % 3 === 1 ? 0.8 : 1.08);
    const low = 0.5 + 0.5 * smoothstep(12, 70, rise); // thin near the ground, thick once it has risen
    blastPuff(spriteOK, hj > 0.6 ? BLAST_SMOKE_TOP : BLAST_SMOKE, vb + j, x + (rnd(j) - 0.5) * R * 0.45 + k * R * 0.4 * hj, y0 - rise, r,
      smokeK * fade * (0.98 - 0.3 * hj) * low, k < 0.55 && hj < 0.5, (rnd(j + 50) - 0.5) * 1.6 + k * 1.3 * dir, 0.08 + 0.55 * k + 0.25 * hj);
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
/** Warm fire light (~150 px) a young fireball throws on the sand and the units around it (the strongest few per frame). */
function blastLight(x: number, y: number, R: number, k: number, until = 0.55, gain = 0.5) {
  if (k >= until) return;
  const a = (1 - k / until) ** 1.3 * gain;
  if (a < 0.03) return;
  const L = pending(lightPools);
  L.x = x; L.y = y; L.r = Math.min(140, 52 + R * 1.1); L.a = a;
}
let lightsMax = 2;
function drawBlastLights(ctx: CanvasRenderingContext2D) {
  if (!lightPools.length) return;
  lightPools.sort((p, q) => q.a - p.a);
  ctx.globalCompositeOperation = 'lighter';
  const img = getFireLight();
  for (let i = 0; i < lightPools.length && i < lightsMax; i++) {
    const L = lightPools[i]!;
    if (!spend('glow')) break;
    ctx.globalAlpha = Math.min(0.7, L.a) * (reducedMotion?.matches ? 0.6 : 1);
    ctx.drawImage(img, L.x - L.r, L.y - L.r * 0.82, L.r * 2, L.r * 1.64);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  releaseSprites(lightPools);
}

// ---- Families -----------------------------------------------------------------------------------
/**
 * Airframe torn apart in flight. Enemy aircraft fly in from the right, so the burst is torn back to
 * the right of the kill (mostly): a ragged flipbook fireball stretched and turned along that axis, a
 * cooler second ball dragged back behind it, flame tongues licking back, a rolling black smoke
 * streak, burning fragments on ballistic arcs.
 */
function airBurst(e: Explosion, seed: number, rnd: Rnd, k: number, detail: boolean, spriteOK: boolean) {
  const R = e.radius, age = e.maxLife - e.life, ease = easeOut(k), vb = Math.floor(seed * 89);
  const dir = rnd(1) < 0.8 ? 1 : -1, th = (rnd(2) - 0.62) * 0.55;
  const ax = Math.cos(th) * dir, ay = Math.sin(th);
  const rate = 0.95 + 0.3 * rnd(16), t = Math.min(1, k * rate), fa = 1 - smoothstep(0.9, 1, k);
  const s = R * (0.74 + 0.26 * rnd(3)), F = s * fireBallR(t);
  const cx = e.x + ax * R * 0.2 * ease, cy = e.y + ay * R * 0.2 * ease - k * R * 0.12;
  // Trailing black smoke streak: rolling flipbook billows dragged back along the tear axis, growing
  // and thinning as they lag and curling up at the tail (fire-lit next to the burst).
  if (k > 0.05) {
    const sk = smoothstep(0.05, 0.28, k) * (1 - 0.45 * smoothstep(0.72, 1, k));
    const Ls = R * (0.55 + 1.5 * ease) * (0.85 + 0.3 * rnd(4)), n = detail ? 3 : 2;
    for (let j = 0; j < n; j++) {
      const tt = 0.3 + 0.7 * (j + 0.5) / n, w = R * (0.24 + 0.2 * tt) * (0.6 + 0.6 * k);
      const px = cx + ax * Ls * tt + (rnd(j + 40) - 0.5) * w * 0.3, py = cy + ay * Ls * tt - R * 0.3 * tt * tt * (0.4 + k);
      blastPuff(spriteOK, tt > 0.72 ? AIR_SMOKE : STREAK_SMOKE, vb + j * 2, px, py, w * (1 + 0.2 * rnd(j + 41)),
        sk * (1 - 0.35 * tt), tt < 0.5 && k < 0.6, th + (rnd(j + 42) - 0.5) * 1.4 + k * 1.2 * dir, 0.12 + 0.6 * k + 0.2 * tt);
    }
  }
  // Flame tongues licking back along the tear (behind the fireball).
  if (detail && fa > 0.05 && k > 0.02 && k < 0.7) {
    const lk = (0.45 + 0.55 * ease) * (1 - smoothstep(0.4, 0.7, k));
    for (let i = 0; i < 3; i++) {
      const ang = Math.atan2(ay, ax) + (i - 1) * 0.55 + (rnd(i + 10) - 0.5) * 0.3, o = F * 0.55;
      flameLick(bFire, cx + Math.cos(ang) * o, cy + Math.sin(ang) * o, ang, R * (0.6 + 0.4 * rnd(i + 12)) * lk, F * 0.36, (rnd(i + 14) - 0.5) * F * 0.8, t * 2.6, fa);
    }
  }
  // The burst torn in two: a cooler ball dragged back along the tear, then the ragged main ball.
  if (fa > 0.03) {
    if (k > 0.03) {
      const d = R * 0.6 * (0.4 + 0.6 * ease);
      fireball(cx + ax * d, cy + ay * d - R * 0.08 * k, s * 0.6, Math.min(1, t * 1.12 + 0.1), vb + 1, fa, 1.18, 0.9, -dir, th);
    }
    fireball(cx, cy, s, t, vb, fa, 1.2, 0.9, dir, th * 0.8);
  }
  blastLight(cx, cy, R, k, 0.5, 0.42);
  // Burning fragments arcing out on ballistic paths, each trailing flame and a thin smoke line.
  if (detail && k < 0.95) {
    const tq = age + 0.02, G = 400, fade = 1 - smoothstep(0.75, 0.95, k);
    const trail = bSmoke.path('rgb(78,70,66)', 0.5 * fade, 'source-over', 2.4), tail = bSmoke.path('rgb(96,88,82)', 0.22 * fade, 'source-over', 3.2);
    const at = (i: number) => {
      const ang = i === 2 ? Math.PI * (0.25 + 0.5 * rnd(i + 30)) : -Math.PI / 2 + (rnd(i + 30) - 0.5) * 2.7;
      const sp = R * (2.4 + 2.6 * rnd(i + 33)), vx0 = Math.cos(ang) * sp, vy0 = Math.sin(ang) * sp;
      return (q: number) => [e.x + vx0 * q, e.y + vy0 * q + 0.5 * G * q * q, vx0, vy0 + G * q] as const;
    };
    for (let i = 0; i < 3; i++) {
      const P = at(i), [x, y, vx, vy] = P(tq);
      const [x1, y1] = P(Math.max(0, tq - 0.035)), [x2, y2] = P(Math.max(0, tq - 0.07)), [x3, y3] = P(Math.max(0, tq - 0.11));
      trail.moveTo(x, y); trail.quadraticCurveTo(x1, y1 - 1.5, x2, y2 - 3);
      tail.moveTo(x2, y2 - 3); tail.quadraticCurveTo((x2 + x3) / 2 + 2, (y2 + y3) / 2 - 6, x3, y3 - 9);
      flameLick(bFront, x, y, Math.atan2(-vy, -vx), (11 + 7 * rnd(i + 36)) * (1 - 0.4 * k), 6, (rnd(i + 37) - 0.5) * 4, 0.3 + 1.6 * k, fade);
    }
    const chunk = bFront.path('#1E1814', fade);
    for (let i = 0; i < 3; i++) {
      const [x, y] = at(i)(tq);
      const sz = 1.8 + 1.2 * rnd(i + 38), rot = tq * (9 + 6 * rnd(i + 39)), c = Math.cos(rot) * sz, sn = Math.sin(rot) * sz;
      chunk.moveTo(x + c, y + sn); chunk.lineTo(x - sn * 0.7, y + c * 0.7); chunk.lineTo(x - c, y - sn); chunk.lineTo(x + sn * 0.5, y - c * 0.5); chunk.closePath();
    }
  }
  shockRing(e, rnd, e.x, e.y, k, false, 0.85, 0.32);
  flashStage(e, rnd, e.x, e.y, Math.min(40, R * 0.7), 4, false, detail);
  // A white tear streak along the axis in the flash frames.
  if (detail && age < FLASH_HOLD + FLASH_FADE) {
    const f = age < FLASH_HOLD ? 1 : 1 - (age - FLASH_HOLD) / FLASH_FADE, L = R * 0.9;
    tongueInto(bFront.path('#FFF8E4', f * 0.85, 'lighter'), e.x - ax * L * 0.3, e.y - ay * L * 0.3, Math.atan2(ay, ax), L, 6, 0);
  }
}
/** Trooper or small hit: a quick flipbook pop and a dust burst on the ground, a dark flak-like puff in the air. */
function popBlast(e: Explosion, seed: number, rnd: Rnd, k: number, detail: boolean) {
  const R = e.radius, ease = easeOut(k), vb = Math.floor(seed * 89);
  const grounded = e.kind !== 'air' && groundAt(e.x) - e.y < 44, y0 = grounded ? baseOf(e) : e.y;
  const fa = 1 - smoothstep(0.55, 0.85, k), t = Math.min(1, k * 1.45), s = R * 0.46 * (0.9 + 0.2 * rnd(5));
  if (fa > 0.04) {
    const fy = grounded ? y0 - s * fireBallR(t) * 0.8 - R * 0.15 * k : e.y;
    fireball(e.x, fy, s, t, vb + 1, fa, 1.06, grounded ? 0.96 : 0.88, rnd(6) < 0.5 ? -1 : 1, (rnd(7) - 0.5) * 0.6);
  }
  if (grounded) {
    // Dust burst: low tan puffs kicked sideways and up, a short spray of grit.
    const n = detail ? 5 : 3;
    for (let j = 0; j < n; j++) {
      const a = -Math.PI * (0.08 + 0.84 * (j + 0.5) / n) + (rnd(j + 20) - 0.5) * 0.3;
      const d = R * (0.18 + 0.55 * ease) * (0.8 + 0.4 * rnd(j + 21));
      const r = R * (0.14 + 0.2 * k) * (0.8 + 0.4 * rnd(j + 22));
      puffInto(bSmoke, DUST_TONE, e.x + Math.cos(a) * d * 1.3, y0 + Math.sin(a) * d * 0.7 - r * 0.3, r, (1 - k) * 0.75, vb + j * 1.7);
    }
    if (detail) dirtFan(e, rnd, e.x, y0, k, 4, 0.95, 0.62);
    shockRing(e, rnd, e.x, y0, k, true, 1.1, 0.4, 0.75);
  } else {
    const sk = smoothstep(0.08, 0.35, k), fade = 1 - smoothstep(0.6, 1, k);
    puffInto(bSmoke, AIR_SMOKE, e.x, e.y - k * R * 0.2, R * (0.22 + 0.2 * k), sk * fade * 0.8, vb + 3, k < 0.5);
    if (detail && k < 0.4) {
      const f = 1 - k / 0.4, p = bFront.path('#FFF2C0', f * 0.85, 'lighter', 1.1);
      for (let i = 0; i < 5; i++) {
        const ang = rnd(i + 80) * TAU, r0 = R * (0.3 + k * 1.3), r1 = r0 + R * (0.08 + 0.1 * rnd(i + 90)) * f;
        p.moveTo(e.x + Math.cos(ang) * r0, e.y + Math.sin(ang) * r0); p.lineTo(e.x + Math.cos(ang) * r1, e.y + Math.sin(ang) * r1);
      }
    }
  }
  flashStage(e, rnd, e.x, grounded ? y0 - R * 0.2 : e.y, Math.min(26, R * 0.46), grounded ? 3 : 2, grounded, detail);
}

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
/**
 * Shell / mortar / bomb impact: a flipbook fireball erupting out of the ground, a lobe torn off low
 * to one side and a cooler billow boiling off the top (layout, lean, mirror, scale and playback rate
 * vary per blast), black smoke rolling off it, a dirt fan, a ragged dust base and the ground ring.
 */
function groundBlast(e: Explosion, seed: number, rnd: Rnd, k: number, detail: boolean, spriteOK: boolean, lite: boolean, ring: boolean) {
  const R = e.radius, vb = Math.floor(seed * 89), y0 = baseOf(e);
  const flip = rnd(9) < 0.5 ? -1 : 1, sc = 0.85 + 0.3 * rnd(3), rate = 0.88 + 0.3 * rnd(15), t = Math.min(1, k * rate);
  if (detail) dirtFan(e, rnd, e.x, y0, k, 6, 0.85 + 0.3 * rnd(10), 0.85 + 0.35 * rnd(11));
  if (detail) dustSkirt(e, seed, rnd, e.x, y0, k, 1.3);
  smokeColumn(e, seed, rnd, e.x + flip * R * 0.08, y0 - R * 0.55, k, detail ? 3 : 2, 1.5, 1.0, spriteOK);
  if (k < 0.97) {
    const a = 1 - smoothstep(0.9, 1, k), s = R * 0.8 * sc, F = s * fireBallR(t);
    const lean = (rnd(5) - 0.5) * 0.5, cx = e.x + lean * R * 0.3 * k, cy = y0 - F * 0.8 - R * 0.2 * k;
    if (!lite) fireball(e.x - flip * F * 0.85, y0 - F * 0.42, s * 0.6, Math.min(1, t * 1.15 + 0.06), vb + 3, a, 1.15, 0.9, -flip, -flip * 0.2);
    fireball(cx, cy, s, t, vb, a, 0.96 + 0.14 * rnd(6), 1.02 + 0.12 * rnd(7), flip, lean * 0.5);
    if (!lite && rnd(8) < 0.7) fireball(cx + flip * F * 0.3, cy - F * 0.9, s * 0.52, Math.min(1, t * 1.2 + 0.12), vb + 5, a * smoothstep(0.03, 0.1, k), 1, 1, -flip, (rnd(12) - 0.5) * 0.8);
    blastLight(cx, cy, R, k);
  }
  if (!lite) baseDust(e, rnd, e.x, y0, k, 0.8, detail ? 4 : 3);
  if (ring) shockRing(e, rnd, e.x, y0, k, true, 1.5, 0.45);
  flashStage(e, rnd, e.x, y0 - R * 0.3, Math.min(34, R * 0.56), 3, true, detail);
}
/**
 * Tank kill, heavy crash, carpet bomb, pit hit: a stacked pair of flipbook fireballs (the upper one
 * lighting a beat later and cooling first) in one of three silhouettes (a broad low eruption, a
 * leaning tower, a lopsided twin), mirrored, scaled and played at its own rate, so a barrage rolls
 * instead of stamping clones; a rolling black smoke column climbs off the top. A wide dirt fan, a
 * ragged dust base, a double ground ring and a warm ground flash.
 */
function heavyBlast(e: Explosion, seed: number, rnd: Rnd, k: number, detail: boolean, spriteOK: boolean, lite: boolean, ring: boolean) {
  const R = e.radius, ease = easeOut(k), vb = Math.floor(seed * 89), y0 = baseOf(e);
  const flip = rnd(9) < 0.5 ? -1 : 1, sc = 0.86 + 0.28 * rnd(3), shape = Math.floor(rnd(12) * 3) % 3;
  // The upper ball starts past the flipbook's white flash frames: on its own, high above the blast, a
  // flash frame read as a detached white-and-orange donut.
  const rate = 0.85 + 0.3 * rnd(15), t1 = Math.min(1, k * rate), t2 = 0.34 + 0.66 * clamp((k - 0.05) * rate * 1.12, 0, 1);
  const a = 1 - smoothstep(0.9, 1, k), late = a * smoothstep(0.03, 0.1, k);
  const s1 = R * 0.76 * sc, F1 = s1 * fireBallR(t1), s2 = R * 0.6 * sc, F2 = s2 * fireBallR(t2);
  const ln = flip * (shape === 1 ? 0.35 + 0.3 * rnd(13) : (rnd(13) - 0.5) * 0.3);
  const lowY = y0 - F1 * 0.78, topX = e.x + ln * R * (0.2 + 0.25 * ease), topY = lowY - F1 * 0.55 - F2 * 0.5 - R * (shape === 1 ? 0.26 : 0.14) * ease;
  if (detail) dirtFan(e, rnd, e.x, y0, k, 8, 1.0 + 0.2 * rnd(10), 1.0 + 0.25 * rnd(11));
  if (detail) dustSkirt(e, seed, rnd, e.x, y0, k, 1.7, 4);
  // Black smoke column rolling up off the top of the stack, drifting downwind as it climbs.
  smokeColumn(e, seed, rnd, topX + flip * R * 0.1, topY - F2 * 0.3, k, detail ? 4 : 2, 1.45, 1.15, spriteOK);
  if (k < 0.97) {
    if (shape === 2 && !lite) {
      // Lopsided twin: a second low ball beside the first.
      fireball(e.x + flip * F1 * 1.1, y0 - F1 * 0.62, s1 * 0.7, Math.min(1, t1 * 1.1 + 0.05), vb + 4, a, 1.1, 0.95, -flip, flip * 0.25);
    } else if (shape === 0 && !lite) {
      // Broad eruption: a flat side lobe torn off low.
      fireball(e.x - flip * F1 * 1.05, y0 - F1 * 0.5, s1 * 0.64, Math.min(1, t1 * 1.15 + 0.08), vb + 2, a, 1.25, 0.86, -flip, -flip * 0.15);
    }
    fireball(e.x, lowY, s1, t1, vb, a, shape === 0 ? 1.2 : 1.05, shape === 0 ? 0.92 : 1, flip, (rnd(14) - 0.5) * 0.4);
    if (spriteOK || !lite) fireball(topX, topY, s2, t2, vb + 1, late, 1, 1.04, -flip, ln * 0.4);
    blastLight(e.x, lowY, R * 1.15, k, 0.6, 0.55);
  }
  // Ground flash: a hot, flat pool of light under the blast for its first instant.
  if (detail && k < 0.25) glow(bLight, lightGlows, 'warm', e.x, y0 - R * 0.25, Math.min(66, R * 1.05), (1 - k / 0.25) * 0.5, false);
  if (!lite) baseDust(e, rnd, e.x, y0, k, 1.0, detail ? 5 : 4);
  if (ring) { shockRing(e, rnd, e.x, y0, k, true, 2.0, 0.5); shockRing(e, rnd, e.x, y0, Math.max(0, k - 0.12), true, 1.2, 0.5, 0.6); }
  flashStage(e, rnd, e.x, y0 - R * 0.35, Math.min(56, R * 0.72), 5, true, detail);
}
/**
 * The very largest blast (the pit going up): the heavy stack plus one irregular, smoky mushroom:
 * a rising cap of flattened flipbook fireballs over a ragged column of rolling dark billows.
 */
function heroBlast(e: Explosion, seed: number, rnd: Rnd, k: number, detail: boolean, spriteOK: boolean, ring: boolean) {
  heavyBlast(e, seed, rnd, k, detail, spriteOK, false, ring);
  const R = e.radius, ease = easeOut(k), y0 = baseOf(e), vb = Math.floor(seed * 71);
  const capY = y0 - R * (0.7 + 1.1 * ease), capX = e.x + R * 0.12 * k, capS = R * (0.34 + 0.2 * ease);
  if (k > 0.08) {
    const sk = smoothstep(0.08, 0.3, k);
    for (let j = 0; j < 4; j++) {
      const tt = (j + 0.5) / 4, px = lerp(e.x, capX, tt) + (rnd(j + 400) - 0.5) * R * 0.22, py = lerp(y0 - R * 0.2, capY + capS * 0.3, tt);
      blastPuff(spriteOK && j === 2, BLAST_SMOKE, vb + j * 3, px, py, R * (0.17 - 0.04 * tt) * (0.8 + 0.5 * rnd(j + 410)), sk * 0.92, tt < 0.5 && k < 0.6, (rnd(j + 420) - 0.5) * 2, 0.2 + 0.5 * k);
    }
  }
  if (k < 0.97) {
    const t = clamp((k - 0.04) * 1.05, 0, 1), a = 1 - smoothstep(0.86, 0.99, k);
    fireball(capX - capS * 0.5, capY + capS * 0.08, capS * 0.8, Math.min(1, t + 0.08), vb + 1, a, 1.3, 0.8, 1, 0.1);
    fireball(capX + capS * 0.52, capY + capS * 0.04, capS * 0.76, Math.min(1, t + 0.12), vb + 4, a, 1.3, 0.82, -1, -0.1);
    fireball(capX, capY - capS * 0.14, capS, t, vb + 2, a, 1.45, 0.86, 1, 0);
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
    // Tinted from the source: airframe skin (burnt tan, rust, charcoal), armour (olive drab, steel), ground blasts mostly sand and rust.
    const hc = rnd(i + 55);
    const cls = shape === Chunk.Clod ? 2 : fam === Fam.Air ? (hc < 0.4 ? 5 : hc < 0.7 ? 1 : 0) : armour ? (hc < 0.45 ? 3 : hc < 0.75 ? 4 : 0) : hc < 0.35 ? 1 : 0;
    const size = (1.5 + 2.3 * rnd(i + 40)) * Math.max(0.75, sc) * shrink * (shape === Chunk.Blade ? 0.9 : shape === Chunk.Wheel ? 0.9 : 1);
    pushShard(x, y, vx, vy, size * 0.8, age * (5 + 8 * rnd(i + 45)) + rnd(i + 46) * TAU, i % 4 === 0 && shape !== Chunk.Clod, cls, shape);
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
      // Soft, see-through smoke: a faint halo, the lobes, a lit cap. No hard dark knot or loose dots,
      // which read as pellets against the sky.
      flakSmoke.circle('rgb(86,80,78)', al * 0.2, cx, cy, pr * 1.2);
      const body = flakSmoke.path('rgb(74,68,68)', al * 0.55), cap = flakSmoke.path('rgb(150,142,134)', al * 0.4);
      const flip = rnd(2) < 0.5 ? -1 : 1;
      for (let i = 0; i < FLAK_LOBES.length; i++) {
        const [ox, oy, rr] = FLAK_LOBES[i]!, lx = cx + ox * pr * flip, ly = cy + oy * pr, lr = rr * pr * (0.85 + 0.3 * rnd(i + 3));
        body.moveTo(lx + lr, ly); body.arc(lx, ly, lr, 0, TAU);
        if (oy < -0.2) { const qx = lx + lr * 0.25, qy = ly - lr * 0.35, qr = lr * 0.42; cap.moveTo(qx + qr, qy); cap.arc(qx, qy, qr, 0, TAU); }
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

let groundClipPath: Path2D | null = null;
/** Everything above the ground line plus a few px (the knoll profile, then the flat): the clip of the blast layer. */
function groundClip(): Path2D {
  if (!groundClipPath) {
    const p = new Path2D();
    p.moveTo(-40, -60); p.lineTo(W + 40, -60); p.lineTo(W + 40, GROUND_Y + 5);
    for (let i = KNOLL.length - 1; i >= 0; i--) { const k = KNOLL[i]!; p.lineTo(k.x, Math.min(BEDROCK_Y, k.y + (k.x < KNOLL_FOOT_X ? 9 : 5))); }
    p.lineTo(-40, KNOLL[0]!.y + 9);
    p.closePath();
    groundClipPath = p;
  }
  return groundClipPath;
}
export function drawExplosions(ctx: CanvasRenderingContext2D, g: Game) {
  const ex = g.explosions;
  setBankColours(duskAmount(g));
  ctx.save();
  // FX sprites are soft and mostly upscaled: bilinear ('medium') rasters at about half the cost of bicubic.
  ctx.imageSmoothingQuality = 'medium';
  // Blasts erupt out of the ground: nothing of them (fire, flash, light) is drawn more than a few px
  // below the ground line, into the dirt band or the bedrock strip (HUD lives there).
  ctx.clip(groundClip());
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Only the three newest blasts (two in a carpet strike) get dirt fans, debris, flame licks, flash
  // streaks and fragments (draw-op budget); the newest FLAK_DETAIL flak bursts get the full puff.
  let live = 0, flak = 0;
  for (const e of ex) if (e.life > 0) { if (e.kind === 'flak') flak++; else live++; }
  let rank = live, frank = flak; // newest has rank 1
  blastZ = 0;
  // A sky crowded with airframes (each several image draws) leaves fewer flipbook sprites for blasts.
  // (So does a carpet of a dozen blasts at once: older ones are smoke by then.)
  const crowded = g.aircraft.length > 12 || live > 10;
  if (crowded) { extendFxBudget('fire', -6); extendFxBudget('expl', -3); }
  lightsMax = crowded ? 1 : 2;
  for (const e of ex) {
    if (e.life <= 0) continue;
    const seed = blastSeed(e);
    if (e.kind === 'flak') { flakBurst(e, seed, frank-- <= FLAK_DETAIL); continue; }
    const r = rank--, detail = r <= (live > 6 ? 2 : 3), spriteOK = r <= 9, lite = r > 6, ring = r <= 8;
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
  resolveSmoke();
  // Fire light first: it warms the sand and the units around each young fireball, under its smoke and fire.
  drawBlastLights(ctx);
  bBack.flush(ctx);
  bSmoke.flush(ctx);
  flakSmoke.flush(ctx);
  drawSmokeSprites(ctx);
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
/** cls: a debris class (SHARD_BODY). shape: a Chunk. */
function pushShard(x: number, y: number, vx: number, vy: number, s: number, rot: number, hot: boolean, cls: number, shape: Chunk = Chunk.Shard) {
  if (shN >= SHARD_MAX || s < 0.4) return;
  // A piece never lies below the ground line (in the dirt band): it rests on the surface.
  const gy = groundAt(x) - s * 0.4;
  if (y > gy) y = gy;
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
/** Debris classes: 0 charcoal, 1 rust, 2 sand, 3 scorched olive drab (armour), 4 gun steel (armour), 5 burnt tan airframe skin. */
const SHARD_BODY = ['#2E2926', '#6A3C26', '#B89064', '#46443A', '#3B3E40', '#6E5440'] as const;
/** Painted outer face of a skin panel per wreck class (the back of a panel shows the dark body colour): never a bright green. */
const PANEL_FACE = ['#56504A', '#764A32', '#C8A070', '#5A5746', '#5E6466', '#725943'] as const;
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
  const bodies = SHARD_BODY.map(c => b.path(c, 1)), faces = PANEL_FACE.map(c => b.path(c, 1));
  const tur = b.path('#5A5638', 1), turDark = b.path('#3A3726', 1), steel = b.path('#3C3E38', 1);
  const hub = b.path('#16120F', 1), hubLit = b.path('#77705A', 1), scorch = b.path('#1E1713', 0.62);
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
      // a scorched, torn end: the paint burnt off one third of the panel (never a clean card)
      if (flipK > -0.2) { const q = [P(-1.5, -0.42), P(-0.45, -0.3), P(-0.2, 0.08), P(-0.5, 0.6), P(-1.45, 0.48)]; scorch.moveTo(q[0]![0], q[0]![1]); for (let k = 1; k < 5; k++) scorch.lineTo(q[k]![0], q[k]![1]); scorch.closePath(); }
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
/**
 * Debris class from the sim colour's source: sand clods; armour (olive-drab hues: green >= red) as
 * olive drab, gun steel or charcoal; airframes and everything else (red > green: tan and brown
 * skins) as burnt tan, rust or charcoal. Never a bright green panel.
 */
function chunkClass(p: Particle): number {
  const lum = toneLum(p.color);
  if (lum > 120) return 2;
  const c = parseColor(p.color), h = hash01(p.id * 1.37);
  if (c.g >= c.r * 0.92) return h < 0.45 ? 3 : h < 0.75 ? 4 : 0;
  return h < 0.4 ? 5 : h < 0.7 ? 1 : 0;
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
const sqF = new Uint8Array(SQ_MAX), sqC: string[] = new Array<string>(SQ_MAX).fill(''), sqT = new Float32Array(SQ_MAX), sqRot = new Float32Array(SQ_MAX);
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

/** Live fireballs of this frame (x, y, radius^2), so blast fire particles inside one can defer to it. */
const blastsNow: number[] = [];
function insideBlast(x: number, y: number) {
  for (let i = 0; i < blastsNow.length; i += 3) { const dx = x - blastsNow[i]!, dy = y - blastsNow[i + 1]!; if (dx * dx + dy * dy < blastsNow[i + 2]!) return true; }
  return false;
}
export function drawParticles(ctx: CanvasRenderingContext2D, g: Game, a: number, front: boolean) {
  blastsNow.length = 0;
  for (const e of g.explosions) if (e.life > 0 && e.kind !== 'flak' && e.life / e.maxLife > 0.15) blastsNow.push(e.x, e.y - e.radius * 0.3, (e.radius * 0.95) ** 2);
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
    // Flipbook time: a puff rolls (turns slowly) and plays from a dense billow into wisps over its life.
    sqT[sN] = clamp(1 - p.life / p.maxLife, 0, 1) * 0.85 + 0.08; sqRot[sN] = p.angle * 0.12;
    if (q.r >= 9) smokeW.push(q.r * q.r * q.alpha);
    sN++;
  }
  // A frame with few airframes (each costs several image draws) has headroom under the ~250-draw
  // flush threshold: its smoke gets more of the volumetric sprites.
  if (!front) extendFxBudget('part', clamp(14 - g.aircraft.length - g.friendlies.length, 0, 10));
  const budget = fxBudget.part;
  let cut = Infinity;
  if (budget > 0) { if (smokeW.length > budget) { smokeW.sort((x, y) => y - x); cut = smokeW[budget - 1]!; } else cut = 0; }
  for (let i = 0; i < sN; i++) {
    const r = sqR[i]!, al = sqA[i]!;
    if (r >= 9 && r * r * al >= cut && spend('part')) spriteList.push(i);
    // (Past the sprite budget a big puff fades back: big translucent vector lobes read as stacked discs.)
    else vectorPuff(pSmoke, sqC[i]!, sqX[i]!, sqY[i]!, r, al, (sqV[i]! + 8) * 7.21, sqF[i] === 1);
  }
  pSmoke.flush(ctx);
  for (const i of spriteList) drawSmokeFrame(ctx, sqC[i]!, Math.floor((sqV[i]! + 8) * 5.3), sqT[i]!, sqX[i]!, sqY[i]!, sqR[i]!, sqA[i]!, sqR[i]! < 14 ? sqRot[i]! : 0, sqF[i] === 1, sqV[i]! > 0 ? 1 : -1);
  ctx.globalAlpha = 1;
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
        pushShard(x, y, p.vx, p.vy, p.size * (cls === 2 ? 0.85 : big) * (shape === Chunk.Turret ? 1 : 0.76) * Math.min(1, k * 3), p.angle, hot, cls, shape);
        break;
      }
      case 'fire': {
        // Flame lick: a pointed tongue with a rounded root, licking upward (fire rises) and leaning
        // away from its motion, rim/body/core per cooling stage: never a round blob.
        // Blast-core fire is white-hot for its first instant (the white-flash stage), then yellow, orange, red.
        // Inside a live fireball the flipbook carries the fire: thrown licks there stay small accents.
        const inBlast = insideBlast(x, y);
        const young = (1 - k) * p.maxLife < FLASH_HOLD && (p.color === COLORS.fireCore || p.vx * p.vx + p.vy * p.vy > 4900);
        const stage = k > 0.62 ? 0 : k > 0.3 ? 1 : 2, aa = (k > 0.5 ? 1 : 0.6) * (inBlast ? 0.8 : 1), cols = young ? WHITE_HOT : FIRE_LAYERS[stage]!;
        const r = Math.max(0.6, p.size) * (inBlast ? 0.3 : 0.56) * (0.84 + 0.16 * Math.sin(clock * 47 + p.spin * 11));
        if (stage === 0 && r > 6) { const pb = fb.path('#FF9A3A', 0.22 * aa, 'lighter'); const rr = r * 1.4; pb.moveTo(x + rr, y); pb.arc(x, y, rr, 0, TAU); }
        // Fast licks (a blast throwing fire out) trail back toward where they came from, a starburst of
        // comets; as they slow they turn upward and lean with the wind.
        const spd = Math.hypot(p.vx, p.vy) || 1, fast = smoothstep(40, 140, spd);
        let dx = (-p.vx / spd) * fast + (clamp(-p.vx * 0.006, -0.8, 0.8) + Math.sin(clock * 9 + p.spin * 7) * 0.12) * (1 - fast), dy = (-p.vy / spd) * fast - (1 - fast);
        const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        const L = r * (1.25 + 0.3 * Math.sin(clock * 23 + p.spin * 5)) * (stage === 0 ? 0.9 : stage === 1 ? 1.15 : 1);
        // Rim over, body and core additive: licks blend into the fireball instead of sitting on it as flat drops.
        flameInto(fb.path(cols[0], 0.78 * aa), x, y, r, dx, dy, L);
        if (r > 3.2 && stage < 2 && !inBlast) flameInto(fb.path(cols[1], 0.8 * aa, 'lighter'), x, y + r * 0.1, r * 0.6, dx, dy, L * 0.62);
        if (r > 4.5 && stage === 0) flameInto(fb.path(cols[2], 0.9 * aa, 'lighter'), x, y + r * 0.15, r * 0.3, dx, dy, L * 0.35);
        break;
      }
      case 'spark': {
        // Sparks and embers are small yellow-white glints with no outline (red with an ink outline is
        // reserved for hostile rounds, so the two never read alike). None below the ground line.
        if (y > groundAt(x) + 0.5) break;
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
      pushShard(x, y, p.vx, p.vy, p.size * (cls === 2 ? 0.85 : 1.15) * 0.76, p.angle, false, cls, chunkOf(p, cls));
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
