// Particles: smoke and dust as flipbook puffs, then fire, sparks, casings, chute rags and debris.
import { COLORS, groundAt } from '../../config.js';
import { clamp, lerp, smoothstep } from '../../collision.js';
import type { Game } from '../../game.js';
import type { Particle } from '../../types.js';
import { TAU, FillBatch, clock, glowInto } from '../common.js';
import { bodyInto } from './bodies.js';
import { flushShards } from './debris.js';
import { pushDebris } from './simDebris.js';
import { drawSmokeParticles } from './smokeParticles.js';
import { FLASH_HOLD } from './stages.js';

const batch = new FillBatch();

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
/** Spent casings: chunky, outlined and glinting, big enough to read as brass at gameplay scale. */
function brassInto(fb: FillBatch, p: Particle, x: number, y: number, k: number) {
    const s = p.size * 1.5, al = Math.min(1, k * 3), c = Math.cos(p.angle), sn = Math.sin(p.angle);
    rquad(fb.path('#3E2808', al), x, y, c, sn, -s * 1.35, -s * 0.62, s * 2.7, s * 1.24);
    rquad(fb.path(p.color, al), x, y, c, sn, -s * 1.1, -s * 0.42, s * 2.2, s * 0.84);
    rquad(fb.path('#B88A2E', al), x, y, c, sn, -s * 1.1, s * 0.1, s * 2.2, s * 0.32);
    rquad(fb.path('#FFF6D0', al), x, y, c, sn, -s * 0.9, -s * 0.38, s * 1.6, s * 0.3);
    const glint = Math.cos(p.angle * 2);
    if (glint > 0.4) glowInto(fb, 'gold', x, y, 6, (glint - 0.4) * 1.7 * k);
}
/**
 * Flame lick: a pointed tongue with a rounded root, licking upward and leaning away from its motion,
 * rim/body/core per cooling stage. Blast-core fire is white-hot for its first instant; inside a live
 * fireball the flipbook carries the fire and thrown licks stay small accents.
 */
function fireInto(fb: FillBatch, p: Particle, x: number, y: number, k: number) {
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
}
function glitterInto(fb: FillBatch, p: Particle, x: number, y: number, k: number, tint: string | null) {
    const glow = p.color === COLORS.relief ? GLITTER_GLOW.cyan : GLITTER_GLOW.gold;
    const tw = (0.55 + 0.45 * Math.sin(clock * 17 + p.spin * 9)) * Math.min(1, k * 1.6);
    const r = p.size * 2.6 * tw, gp = fb.path(glow, 0.22, 'lighter');
    gp.moveTo(x + r, y); gp.arc(x, y, r, 0, TAU);
    const sz = p.size * (0.8 + 0.7 * tw), sp = fb.path(tint ?? '#FFF2C4', 0.95, 'lighter');
    sp.moveTo(x, y - sz * 1.6); sp.lineTo(x + sz * 0.4, y - sz * 0.4); sp.lineTo(x + sz * 1.6, y); sp.lineTo(x + sz * 0.4, y + sz * 0.4);
    sp.lineTo(x, y + sz * 1.6); sp.lineTo(x - sz * 0.4, y + sz * 0.4); sp.lineTo(x - sz * 1.6, y); sp.lineTo(x - sz * 0.4, y - sz * 0.4);
    sp.closePath();
}
/**
 * Sparks and embers are small yellow-white glints with no outline, none below the ground line.
 * Long-lived ones are drifting embers or victory glitter: twinkling stars rather than streaks.
 */
function sparkInto(fb: FillBatch, p: Particle, x: number, y: number, k: number) {
  if (y > groundAt(x) + 0.5) return;
  const tint = p.color === COLORS.relief || p.color === COLORS.warning ? p.color : null;
  if (p.maxLife > 0.9) { glitterInto(fb, p, x, y, k, tint); return; }
  // Short sparks: thin glints a few px long, no bright head.
    const sp = Math.hypot(p.vx, p.vy) || 1, L = Math.min(4.5, 1.2 + sp * 0.012);
    const st = fb.path(tint ?? (k > 0.5 ? '#FFF6D4' : '#FFE18C'), k > 0.45 ? 0.95 : 0.5, 'lighter', p.size >= 1.9 ? 1.2 : 1);
    st.moveTo(x, y); st.lineTo(x - (p.vx / sp) * L, y - (p.vy / sp) * L);
}
function clothPath(ctx: CanvasRenderingContext2D, s: number, sag: number) {
  ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -sag * 2, s, 0); ctx.lineTo(s * 0.55, s * 0.34); ctx.lineTo(s * 0.15, s * 0.12); ctx.lineTo(-s * 0.3, s * 0.38); ctx.lineTo(-s * 0.7, s * 0.16); ctx.closePath();
}
function drawRag(ctx: CanvasRenderingContext2D, p: Particle, x: number, y: number, k: number) {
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
  clothPath(ctx, s, sag); ctx.fillStyle = p.color; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = COLORS.canopyStripe; ctx.fillRect(-s * 0.32, -s * 1.4, s * 0.38, s * 2.2);
  ctx.fillStyle = 'rgba(60,30,24,0.25)'; ctx.fillRect(-s, s * 0.02, s * 2, s * 0.5);
  ctx.restore();
  clothPath(ctx, s, sag); ctx.strokeStyle = 'rgba(52,30,24,0.85)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function drawParticles(ctx: CanvasRenderingContext2D, g: Game, a: number, front: boolean) {
  blastsNow.length = 0;
  for (const e of g.explosions) if (e.life > 0 && e.kind !== 'flak' && e.life / e.maxLife > 0.15) blastsNow.push(e.x, e.y - e.radius * 0.3, (e.radius * 0.95) ** 2);
  // Once the pit is lost its fire and smoke column are drawn by the bunker layer: keep sim smoke behind it.
  const lost = g.status === 'lost';
  const inLayer = (p: Particle) => isFront(p, lost) === front;
  ctx.imageSmoothingQuality = 'medium'; // soft, mostly upscaled sprites
  drawSmokeParticles(ctx, g, a, inLayer);
  for (const p of g.particles) {
    if (!p.alive || p.life <= 0 || p.kind === 'smoke' || p.kind === 'dust' || !inLayer(p)) continue;
    const k = clamp(p.life / p.maxLife, 0, 1), x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a);
    switch (p.kind) {
      case 'brass': brassInto(batch, p, x, y, k); break;
      case 'rag': drawRag(ctx, p, x, y, k); break;
      case 'debris': if (p.chunk === 'body') bodyInto(batch, p, x, y, p.life); else pushDebris(p, x, y, k); break;
      case 'fire': fireInto(batch, p, x, y, k); break;
      case 'spark': sparkInto(batch, p, x, y, k); break;
    }
  }
  ctx.lineCap = 'butt';
  batch.flush(ctx);
  flushShards(ctx);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.imageSmoothingQuality = 'high';
}
