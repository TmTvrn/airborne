// Projectiles, explosions and particles.
// Colour language: friendly fire is cyan-white (AA) and lavender (mortar); hostile fire is hot
// red/orange with dark outlines and smoke. Explosions are multi-stage Metal Slug blasts built
// from cached sprites and union-filled lobes (no per-entity gradients, no shadowBlur).
import { COLORS, W } from '../config.js';
import { clamp, lerp, smoothstep } from '../collision.js';
import type { Game } from '../game.js';
import type { Explosion, Particle } from '../types.js';
import { TAU, BEDROCK_Y, clock, pos, duskAmount, reducedMotion, hash01, parseColor, darkenColor, getSmokeSprite, drawGlow, celPuff, celColors, fxBudget, spend } from './common.js';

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

export function drawProjectiles(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // ---- Player AA tracers: friendly cyan-white hot heads with cyan ribbons --------------------
  for (const s of g.aaShells) {
    if (!s.alive) continue;
    const p = pos(s, a);
    const curving = s.turnRate > 0.008;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // Deep-teal underlay so the cyan ribbon holds against bright sky and pale sand.
    strokeTrail(ctx, s.trail, p, k => `rgba(6,34,46,${k * 0.42})`, k => 3.6 + k * (curving ? 4.6 : 3.6));
    ctx.globalCompositeOperation = 'lighter';
    strokeTrail(ctx, s.trail, p, k => `rgba(96,214,240,${k * 0.9})`, k => 1.8 + k * (curving ? 3.6 : 2.8));
    strokeTrail(ctx, s.trail, p, k => `rgba(236,255,255,${k * 0.95})`, k => 0.7 + k * 1.5);
    drawGlow(ctx, 'cyan', p.x, p.y, curving ? 15 : 12, 0.95);
    ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(s.angle);
    ctx.fillStyle = '#F4FFFF';
    ctx.beginPath(); ctx.ellipse(0.5, 0, curving ? 7.5 : 6.2, curving ? 2.4 : 2, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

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
  for (const pr of g.enemyProjectiles) {
    if (!pr.alive) continue;
    const p = pos(pr, a);
    const heavy = pr.kind === 'missile';
    if (pr.kind === 'missile' || pr.kind === 'rocket') {
      const sc = heavy ? 1.45 : 1.1;
      // Smoke trail: dark billows along the exhaust path, hot streak near the motor.
      ctx.globalCompositeOperation = 'source-over';
      const tr = pr.trail;
      ctx.globalAlpha = 1;
      strokeTrail(ctx, tr, p, k => `rgba(58,52,50,${0.25 + k * 0.4})`, k => (heavy ? 13 : 10) * (1.2 - k * 0.55));
      strokeTrail(ctx, tr, p, k => `rgba(150,140,134,${0.2 + k * 0.35})`, k => (heavy ? 7 : 5) * (1.2 - k * 0.6));
      ctx.globalCompositeOperation = 'lighter';
      strokeTrail(ctx, tr, p, k => `rgba(255,96,30,${k * k * 0.9})`, k => 1.2 + k * (heavy ? 4.4 : 3.2));
      strokeTrail(ctx, tr, p, k => `rgba(255,236,170,${k * k * 0.85})`, k => 0.5 + k * 1.6);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(pr.angle); ctx.scale(sc, sc);
      // Flame plume
      const fl = 12 + Math.sin(clock * 83 + pr.id * 3.1) * 3.5 + Math.sin(clock * 41 + pr.id) * 2;
      drawGlow(ctx, 'ember', -11, 0, 13, 0.9);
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
      if (heavy) {
        // Hostile homing ring: dark under-stroke + pulsing red so it holds over sky and fire.
        const pulse = 0.5 + 0.5 * Math.sin(clock * (pr.weave > 0 ? 40 : 26) + pr.id);
        const rr = 17 + pulse * 2.5;
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(20,6,8,0.55)'; ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.stroke();
        ctx.strokeStyle = `rgba(255,61,72,${0.7 + 0.3 * pulse})`; ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 4]); ctx.lineDashOffset = -clock * 30;
        ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.stroke();
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
    } else {
      // Tank shell: glowing red-orange slug with a dark core outline and a grey smoke wake.
      ctx.globalCompositeOperation = 'source-over';
      const tr = pr.trail;
      ctx.globalAlpha = 1;
      strokeTrail(ctx, tr, p, k => `rgba(90,82,78,${0.15 + k * 0.3})`, k => 9 * (1.2 - k * 0.5));
      strokeTrail(ctx, tr, p, k => `rgba(40,10,6,${k * 0.5})`, k => 2.4 + k * 3.6);
      ctx.globalCompositeOperation = 'lighter';
      strokeTrail(ctx, tr, p, k => `rgba(255,84,40,${k * 0.9})`, k => 1.2 + k * 2.8);
      drawGlow(ctx, 'red', p.x, p.y, 18, 1);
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

// ---------------------------------------------------------------------------------------------
// Explosions

const OUTLINE = '#2A0C05';
const chunkX = new Float32Array(12), chunkY = new Float32Array(12), chunkS = new Float32Array(12);

interface Lobe { x: number; y: number; r: number; }
const lobeBuf: Lobe[] = Array.from({ length: 12 }, () => ({ x: 0, y: 0, r: 0 }));

function fillLobes(ctx: CanvasRenderingContext2D, n: number, color: string, grow: number, scale: number, dx: number, dy: number, cx: number, cy: number, pull: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const l = lobeBuf[i]!;
    const r = l.r * scale + grow;
    if (r <= 0.3) continue;
    const x = lerp(l.x, cx, pull) + dx, y = lerp(l.y, cy, pull) + dy;
    ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fill();
}

/** Lit caps offset relative to each lobe's own radius (light from the upper right). */
function fillLobeCaps(ctx: CanvasRenderingContext2D, n: number, color: string, scale: number, rx: number, ry: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const l = lobeBuf[i]!, r = l.r * scale;
    if (r <= 0.3) continue;
    const x = l.x + l.r * rx, y = l.y + l.r * ry;
    ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fill();
}

/** Metal Slug cel smoke: union of lobeBuf[0..n) with an ink rim, charcoal body and lit caps. */
function celCloud(ctx: CanvasRenderingContext2D, n: number, alpha: number, rim: number, body = '#2B2523', lit = '#4D4541') {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = Math.min(1, alpha);
  fillLobes(ctx, n, '#0D0908', rim, 1, 0, 0, 0, 0, 0);
  fillLobes(ctx, n, body, 0, 1, 0, 0, 0, 0, 0);
  fillLobeCaps(ctx, n, lit, 0.58, 0.2, -0.3);
}

function drawFlak(ctx: CanvasRenderingContext2D, e: Explosion, seed: number) {
  const k = clamp(1 - e.life / e.maxLife, 0, 1), R = e.radius;
  ctx.globalCompositeOperation = 'lighter';
  if (k < 0.45) {
    const f = 1 - k / 0.45;
    drawGlow(ctx, 'warm', e.x, e.y, R * 2.6, f * 0.9);
    drawGlow(ctx, 'hot', e.x, e.y, R * 1.1, f);
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 3; i++) {
    const ang = seed * TAU + i * 2.1, d = R * (0.2 + k * 0.45), l = lobeBuf[i]!;
    l.r = R * (0.42 + k * 0.5) * (i === 0 ? 1.1 : 0.85);
    l.x = e.x + Math.cos(ang) * d; l.y = e.y + Math.sin(ang) * d * 0.8;
  }
  celCloud(ctx, 3, 0.95 * (1 - k * 0.3), 1);
  if (k < 0.3) {
    ctx.globalAlpha = 1 - k / 0.3;
    ctx.fillStyle = '#FFE9A0';
    ctx.beginPath(); ctx.arc(e.x, e.y, R * 0.32, 0, TAU); ctx.fill();
  }
  // short spark rays
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1 - k;
  ctx.strokeStyle = '#FFD27A'; ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const ang = seed * 31 + i * 1.26, r0 = R * (0.5 + k * 1.2), r1 = r0 + R * 0.5 * (1 - k);
    ctx.moveTo(e.x + Math.cos(ang) * r0, e.y + Math.sin(ang) * r0); ctx.lineTo(e.x + Math.cos(ang) * r1, e.y + Math.sin(ang) * r1);
  }
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

function drawBlast(ctx: CanvasRenderingContext2D, e: Explosion, seed: number, dusk: number, detail: boolean) {
  const k = clamp(1 - e.life / e.maxLife, 0, 1);
  const age = e.maxLife - e.life;
  const R = e.radius;
  const grounded = e.kind !== 'air';
  const big = e.kind === 'big';
  const rnd = (i: number) => hash01(seed * 1013 + i * 7.31);
  const sc = R / 56; // outline/detail scale relative to a size-1 blast
  const ease = 1 - (1 - Math.min(1, k / 0.4)) ** 3;

  // 0. Light: warm additive bloom on sky/ground (stronger at dusk).
  ctx.globalCompositeOperation = 'lighter';
  if (detail) {
    const lightA = (1 - k) ** 1.3 * (0.34 + 0.18 * dusk) * (big ? 1.15 : 1);
    drawGlow(ctx, 'warm', e.x, e.y - (grounded ? R * 0.35 : 0), R * (2.2 + k * 0.8), lightA);
  }
  ctx.globalCompositeOperation = 'source-over';

  // 1. Smoke: dark cel billows that boil out of the fireball and rise into a column.
  const smokeK = smoothstep(0.06, 0.4, k);
  if (smokeK > 0.01) {
    const fadeOut = 1 - smoothstep(0.72, 1, k) * 0.5;
    let n = 0;
    if (grounded) {
      n = big ? 5 : 4;
      for (let j = 0; j < n; j++) {
        const hj = j / (n - 1), l = lobeBuf[j]!;
        const rise = R * (0.2 + hj * (big ? 1.9 : 1.5)) * (0.3 + 0.7 * ease) + age * 26 * hj;
        l.x = e.x + (rnd(j) - 0.5) * R * 0.55 + k * R * 0.3 * hj;
        l.y = e.y - rise;
        l.r = R * (0.24 + 0.14 * hj + 0.08 * rnd(j + 7)) * (0.5 + 0.75 * k);
      }
    } else {
      n = 5;
      for (let j = 0; j < n; j++) {
        const ang = rnd(j + 3) * TAU, d = R * (0.22 + 0.42 * k) * (0.7 + 0.5 * rnd(j + 11)), l = lobeBuf[j]!;
        l.x = e.x + Math.cos(ang) * d; l.y = e.y + Math.sin(ang) * d * 0.8 - k * R * 0.35;
        l.r = R * (0.24 + 0.26 * k) * (0.8 + 0.4 * rnd(j + 5));
      }
    }
    celCloud(ctx, n, smokeK * fadeOut * 0.95, 1.2 * sc + 0.4);
  }

  // 2. Ground dust skirt rolling out along the sand.
  if (grounded && k < 0.98 && detail) {
    for (let j = 0; j < 6; j++) {
      const side = j % 2 ? 1 : -1, l = lobeBuf[j]!;
      const d = R * (0.25 + (0.35 + 0.65 * (j >> 1) / 2) * ease * (big ? 1.6 : 1.3)) * (0.85 + 0.3 * rnd(j + 30));
      l.r = R * (0.17 + 0.2 * k) * (0.8 + 0.4 * rnd(j + 40)) * (1 - (j >> 1) * 0.15);
      l.x = e.x + side * d; l.y = e.y - l.r * 0.5;
    }
    ctx.globalAlpha = (1 - k) * 0.85;
    fillLobes(ctx, 6, '#B08A5E', 0, 1, 0, 0, 0, 0, 0);
    fillLobeCaps(ctx, 6, '#E6C89A', 0.6, 0.15, -0.3);
  }

  // 3. Shockwave ring.
  if (k < 0.5) {
    const kk = k / 0.5, f = 1 - kk;
    ctx.globalAlpha = 1;
    if (grounded) {
      const rx = R * (0.5 + kk * (big ? 2.1 : 1.7)), ry = rx * 0.2;
      ctx.strokeStyle = `rgba(60,30,14,${0.4 * f})`; ctx.lineWidth = 2 + 5 * f;
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 1, rx, ry, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = `rgba(255,244,214,${0.9 * f})`; ctx.lineWidth = 0.8 + 2.8 * f;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, rx, ry, 0, 0, TAU); ctx.stroke();
      // Heat dome above the impact
      ctx.strokeStyle = `rgba(255,236,200,${0.55 * f})`; ctx.lineWidth = 0.8 + 2 * f;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, rx * 0.8, rx * 0.62, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    } else {
      const rr = R * (0.45 + kk * 1.35);
      ctx.strokeStyle = `rgba(255,244,214,${0.85 * f})`; ctx.lineWidth = 0.8 + 3 * f;
      ctx.beginPath(); ctx.arc(e.x, e.y, rr, 0, TAU); ctx.stroke();
    }
  }

  // 4. Fireball: union-filled lobes with a dark outline, red body, orange, yellow, white core.
  //    Late in life it breaks into separate fire puffs that rise and char into black smoke.
  if (k < 0.84) {
    const fk = k / 0.84;
    const late = smoothstep(0.38, 1, fk);
    const F = R * (0.36 + 0.46 * ease);
    const cy = grounded ? e.y - F * (0.6 + 0.6 * fk) : e.y - F * 0.25 * fk;
    const n = detail ? (big ? 8 : 6) : 5;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU + rnd(i) * 0.6 + fk * 0.5;
      const d = F * (0.38 + 0.22 * rnd(i + 3)) * (1 + 0.12 * Math.sin(age * 9 + i)) * (1 + late * 0.45);
      const l = lobeBuf[i]!;
      l.x = e.x + Math.cos(ang) * d * (grounded ? 1.15 : 1);
      l.y = cy + Math.sin(ang) * d * (grounded ? 0.78 : 0.92) - late * F * (0.35 + 0.4 * rnd(i + 9));
      l.r = F * (0.4 + 0.22 * rnd(i + 5)) * (1 - late * 0.7);
    }
    const l = lobeBuf[n]!; l.x = e.x; l.y = cy - late * F * 0.3; l.r = F * 0.62 * (1 - late * 0.85);
    const nn = n + 1;
    ctx.globalAlpha = 1 - smoothstep(0.7, 1, fk);
    fillLobes(ctx, nn, OUTLINE, 2.6 * sc + 0.6, 1, 0, 0, e.x, cy, 0);
    fillLobes(ctx, nn, fk < 0.4 ? '#EC4A1C' : '#CC3A1A', 0, 1, 0, 0, e.x, cy, 0);
    fillLobes(ctx, nn, '#FF8E22', 0, 0.74, 0, -F * 0.07, e.x, cy, 0.18 * (1 - late));
    if (fk < 0.75 && detail) fillLobes(ctx, nn, '#FFD444', 0, 0.48 * (1 - fk * 0.5), 0, -F * 0.12, e.x, cy, 0.38 * (1 - late));
    if (fk < 0.5) {
      ctx.fillStyle = '#FFFAE8';
      ctx.beginPath(); ctx.arc(e.x, cy - F * 0.1, F * 0.36 * (1 - fk / 0.5), 0, TAU); ctx.fill();
    }
    // Charring: each fire puff is swallowed from the top by its own black smoke.
    if (late > 0.02) {
      for (let i = 0; i < nn; i++) {
        const lb = lobeBuf[i]!;
        const r = lb.r * (1.2 + late * 0.95) + F * 0.08;
        lb.y -= r * (0.25 + late * 0.35); lb.r = r;
      }
      celCloud(ctx, nn, Math.min(1, late * 1.3) * 0.95, 1.2 * sc + 0.4);
    }
  }

  // 5. White-hot flash frame + star rays.
  if (k < 0.22) {
    const f = (1 - k / 0.22) * (reducedMotion?.matches ? 0.45 : 1);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'hot', e.x, e.y - (grounded ? R * 0.3 : 0), R * (1.5 + 0.8 * (1 - f)), f);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = f;
    ctx.fillStyle = '#FFFFF4';
    const fy = e.y - (grounded ? R * 0.32 : 0);
    const rays = big ? 10 : 8, r0 = R * (0.42 + 0.4 * (1 - f)), r1 = R * (1.15 + 0.5 * (1 - f));
    ctx.beginPath();
    for (let i = 0; i < rays * 2; i++) {
      const ang = (i / (rays * 2)) * TAU + seed * 3;
      const rr = i % 2 ? r0 * 0.62 : (grounded && Math.sin(ang) > 0.35 ? r0 * 1.05 : r1 * (0.75 + 0.35 * rnd(i + 60)));
      const px = e.x + Math.cos(ang) * rr, py = fy + Math.sin(ang) * rr;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(e.x, fy, r0 * 0.95, 0, TAU); ctx.fill();
  }

  // 6. Debris chunks with smoke streaks, some of them burning embers.
  if (detail) {
    const chunks = big ? 8 : 6;
    const chunkA = 1 - smoothstep(0.75, 1, k);
    const t = age + 0.02;
    ctx.globalAlpha = chunkA * 0.5;
    ctx.strokeStyle = '#2E2622'; ctx.lineWidth = 2.4 * Math.max(0.7, sc);
    ctx.beginPath();
    for (let i = 0; i < chunks; i++) {
      const ang = grounded ? -Math.PI * (0.1 + 0.8 * rnd(i + 20)) : rnd(i + 20) * TAU;
      const sp = R * (2.8 + 3.4 * rnd(i + 30));
      const vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp + 760 * t;
      const x = e.x + vx * t, y = e.y - (grounded ? 4 : 0) + Math.sin(ang) * sp * t + 380 * t * t;
      if (grounded && y > e.y + 2) continue;
      const cl = Math.hypot(vx, vy) || 1, s = (1.6 + 2.6 * rnd(i + 40)) * Math.max(0.7, sc);
      chunkX[i] = x; chunkY[i] = y; chunkS[i] = s;
      ctx.moveTo(x, y); ctx.lineTo(x - (vx / cl) * s * 5, y - (vy / cl) * s * 5);
    }
    ctx.stroke();
    ctx.globalAlpha = chunkA;
    for (let i = 0; i < chunks; i++) {
      const s = chunkS[i]!, x = chunkX[i]!, y = chunkY[i]!;
      if (s <= 0) continue;
      const tumble = Math.abs(Math.cos(age * (8 + i) + i));
      ctx.fillStyle = i % 3 === 0 ? '#3A1A0E' : '#1E1714';
      ctx.fillRect(x - s * (0.6 + 0.5 * tumble), y - s * (0.35 + 0.3 * (1 - tumble)), s * (1.2 + tumble), s * (0.7 + 0.6 * (1 - tumble)));
      if (i % 3 === 0) { ctx.fillStyle = '#FFB040'; ctx.fillRect(x - s * 0.35, y - s * 0.35, s * 0.7, s * 0.7); }
      chunkS[i] = 0;
    }
  }

  // 7. Air bursts: spark rays and secondary flak puffs.
  if (!grounded) {
    if (k < 0.55) {
      const f = 1 - k / 0.55;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f;
      ctx.strokeStyle = '#FFE7A8'; ctx.lineWidth = 1.2 + 1.2 * f;
      ctx.beginPath();
      for (let i = 0; i < 11; i++) {
        const ang = rnd(i + 80) * TAU, r0 = R * (0.35 + k * 1.5), r1 = r0 + R * (0.3 + 0.5 * rnd(i + 90)) * f;
        ctx.moveTo(e.x + Math.cos(ang) * r0, e.y + Math.sin(ang) * r0); ctx.lineTo(e.x + Math.cos(ang) * r1, e.y + Math.sin(ang) * r1);
      }
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    if (k > 0.12) {
      const pk = smoothstep(0.12, 0.4, k) * (1 - smoothstep(0.75, 1, k));
      for (let i = 0; i < 4; i++) {
        const ang = rnd(i + 100) * TAU, d = R * (0.95 + 0.35 * k), l = lobeBuf[i]!;
        l.r = R * 0.16 * (0.7 + k) * (0.8 + 0.5 * rnd(i + 110));
        l.x = e.x + Math.cos(ang) * d; l.y = e.y + Math.sin(ang) * d * 0.85;
        if (k < 0.45) { ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, 'warm', l.x, l.y, l.r * 2, (0.45 - k) * 2); ctx.globalCompositeOperation = 'source-over'; }
      }
      celCloud(ctx, 4, pk * 0.92, 0.8);
    }
  }
  ctx.globalAlpha = 1;
}

export function drawExplosions(ctx: CanvasRenderingContext2D, g: Game) {
  const dusk = duskAmount(g);
  ctx.save();
  let blasts = 0; // past six live blasts, older ones drop debris and dust detail (draw-call budget)
  // Keep blast light out of the bedrock strip (HUD lives there).
  ctx.beginPath(); ctx.rect(-40, -40, W + 80, BEDROCK_Y + 40); ctx.clip();
  for (let i = g.explosions.length - 1; i >= 0; i--) {
    const e = g.explosions[i]!;
    if (e.life <= 0) continue;
    const seed = hash01(e.x * 0.731 + e.y * 1.913 + e.maxLife * 17.3);
    if (e.kind === 'flak') drawFlak(ctx, e, seed);
    else drawBlast(ctx, e, seed, dusk, ++blasts <= 5);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Particles

const smokeSizes: number[] = [];
let spriteCut = 0; // smoke particles at least this big get volumetric sprites (the rest: cel puffs)

// Batched particle rendering: smoke keeps per-puff draws (layering matters), everything else is
// bucketed by kind/colour/alpha so a few hundred particles cost a few dozen fills and strokes.
const buckets = new Map<string, Particle[]>();
function bucket(key: string, p: Particle) {
  let b = buckets.get(key);
  if (!b) { b = []; buckets.set(key, b); }
  b.push(p);
}

export function drawParticles(ctx: CanvasRenderingContext2D, g: Game, a: number, front: boolean) {
  // Once the pit is lost its fire and smoke column are drawn by the bunker layer: keep sim smoke behind it.
  const lost = g.status === 'lost';
  if (!front) {
    // Give the frame's sprite budget to the biggest billows.
    smokeSizes.length = 0;
    for (const p of g.particles) if (p.alive && (p.kind === 'smoke' || p.kind === 'dust') && p.size > 4) smokeSizes.push(p.size);
    const budget = fxBudget.part;
    if (smokeSizes.length > budget && budget > 0) { smokeSizes.sort((x, y) => y - x); spriteCut = smokeSizes[budget - 1]!; }
    else spriteCut = budget > 0 ? 4 : Infinity;
  }
  for (const b of buckets.values()) b.length = 0;
  for (const p of g.particles) {
    if (!p.alive || p.life <= 0) continue;
    const isFront = p.kind === 'brass' || (!lost && p.kind === 'smoke' && p.x < 230 && p.y < 400 && p.y > 300);
    if (isFront !== front) continue;
    const k = clamp(p.life / p.maxLife, 0, 1);
    switch (p.kind) {
      case 'smoke': case 'dust': {
        const q = smokeParams(p, a);
        if (!q) break;
        if (!q.wisp && p.size >= spriteCut && spend('part')) {
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, q.alpha);
          ctx.drawImage(getSmokeSprite(q.col, Math.floor((p.spin + 8) * 5.3)), q.x - q.r, q.y - q.r * 0.92, q.r * 2, q.r * 2);
        } else bucket(`${q.wisp ? 'w' : 'c'}${Math.min(5, Math.round(q.alpha * 6))}${q.col}`, p);
        break;
      }
      case 'brass': case 'rag': drawParticle(ctx, p, a); break;
      case 'debris': bucket(`d${k > 0.33 ? 1 : 0}${p.color}`, p); break;
      case 'fire': bucket(`f${k > 0.62 ? 0 : k > 0.3 ? 1 : 2}${k > 0.5 ? 1 : 0}`, p); break;
      case 'spark':
        if (p.maxLife > 0.9) bucket(`g${p.color}`, p);
        else bucket(`s${k > 0.45 ? 1 : 0}${p.size >= 1.9 ? 1 : 0}${p.color}`, p);
        break;
    }
  }
  // Smoke buckets first (under fire and sparks): one union fill per tone/alpha level, so puffs merge
  // into billows instead of stacking translucent discs.
  for (const [key, list] of buckets) {
    const t = key[0];
    if (!list.length || (t !== 'c' && t !== 'w')) continue;
    const lvl = +key[1]! / 6, col = key.slice(2);
    ctx.globalCompositeOperation = 'source-over';
    if (t === 'w') {
      ctx.fillStyle = wispColor(parseColor(col));
      for (let layer = 0; layer < 2; layer++) {
        ctx.globalAlpha = lvl * (layer ? 0.3 : 0.22);
        ctx.beginPath();
        for (const p of list) {
          const q = smokeParams(p, a); if (!q) continue;
          const f = layer ? 1.05 : 1.75;
          ctx.moveTo(q.x + q.r * f, q.y); ctx.ellipse(q.x, q.y, q.r * f, q.r * f * 0.69, 0, 0, TAU);
        }
        ctx.fill();
      }
      continue;
    }
    const cols = celColors(col), pcol = parseColor(col);
    const light = pcol.r * 0.3 + pcol.g * 0.59 + pcol.b * 0.11 > 140;
    // Light dust reads as one soft cloud (no lit caps, thinner); dark smoke keeps its lit caps.
    ctx.globalAlpha = light ? lvl * 0.7 : lvl;
    for (let layer = 0; layer < (light ? 1 : 2); layer++) {
      ctx.fillStyle = cols[layer]!;
      ctx.beginPath();
      for (const p of list) {
        const q = smokeParams(p, a); if (!q) continue;
        const r = q.r * 0.92, y = q.y - q.r * 0.05, v = (p.spin + 8) * 1.7, ca = Math.cos(v) * 0.12, sa = Math.sin(v) * 0.12;
        if (layer === 0) {
          if (r < 7) { ctx.moveTo(q.x + r * 0.8, y); ctx.ellipse(q.x, y, r * 0.8, r * 0.66, 0, 0, TAU); continue; }
          ctx.moveTo(q.x - r * (0.22 - ca) + r * 0.62, y + r * 0.06); ctx.ellipse(q.x - r * (0.22 - ca), y + r * 0.06, r * 0.62, r * 0.5, 0, 0, TAU);
          ctx.moveTo(q.x + r * (0.24 + sa) + r * 0.56, y - r * 0.12); ctx.ellipse(q.x + r * (0.24 + sa), y - r * 0.12, r * 0.56, r * 0.58, 0, 0, TAU);
        } else if (r >= 7) {
          ctx.moveTo(q.x + r * (0.3 + sa) + r * 0.32, y - r * 0.32); ctx.ellipse(q.x + r * (0.3 + sa), y - r * 0.32, r * 0.32, r * 0.28, 0, 0, TAU);
        }
      }
      ctx.fill();
    }
  }
  for (const [key, list] of buckets) {
    if (!list.length) continue;
    const t = key[0];
    if (t === 'd') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = key[1] === '1' ? 1 : 0.55;
      ctx.fillStyle = key.slice(2);
      ctx.beginPath();
      for (const p of list) {
        const x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a), s = p.size, tumble = Math.abs(Math.cos(p.angle));
        ctx.rect(x - s * (0.55 + 0.5 * tumble), y - s * (0.3 + 0.3 * (1 - tumble)), s * (1.1 + tumble), s * (0.6 + 0.6 * (1 - tumble)));
      }
      ctx.fill();
    } else if (t === 'f') {
      // Cel fire blobs: hot stage glows additively, cooling stages turn opaque orange-red.
      const stage = +key[1]!;
      ctx.globalCompositeOperation = stage === 0 ? 'lighter' : 'source-over';
      ctx.globalAlpha = (key[2] === '1' ? 1 : 0.6) * (stage === 0 ? 0.85 : 1);
      for (let layer = 0; layer < 2; layer++) {
        ctx.fillStyle = layer ? FIRE_IN[stage]! : FIRE_OUT[stage]!;
        ctx.beginPath();
        for (const p of list) {
          const x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a);
          const r = Math.max(0.6, p.size) * 0.95 * (0.82 + 0.18 * Math.sin(clock * 47 + p.spin * 11));
          if (layer) { ctx.moveTo(x + r * 0.6, y - r * 0.18); ctx.arc(x + r * 0.08, y - r * 0.18, r * 0.52, 0, TAU); }
          else { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
        }
        ctx.fill();
      }
    } else if (t === 's') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = key[1] === '1' ? 1 : 0.45;
      ctx.lineWidth = key[2] === '1' ? 2 : 1.3; ctx.lineCap = 'round';
      ctx.strokeStyle = key.slice(3);
      ctx.beginPath();
      for (const p of list) {
        const x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a);
        ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.032, y - p.vy * 0.032);
      }
      ctx.stroke();
      ctx.lineCap = 'butt';
    } else if (t === 'g') {
      // Long-lived sparks are drifting embers / victory glitter: twinkling glints, not rain streaks.
      const col = key.slice(1);
      const glow = col === COLORS.relief ? GLITTER_GLOW.cyan : col === COLORS.warning ? GLITTER_GLOW.gold : GLITTER_GLOW.ember;
      ctx.globalCompositeOperation = 'lighter';
      for (let layer = 0; layer < 2; layer++) {
        ctx.globalAlpha = layer ? 0.95 : 0.24;
        ctx.fillStyle = layer ? col : glow;
        ctx.beginPath();
        for (const p of list) {
          const x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a), k = clamp(p.life / p.maxLife, 0, 1);
          const tw = (0.55 + 0.45 * Math.sin(clock * 17 + p.spin * 9)) * Math.min(1, k * 1.6);
          if (!layer) { const r = p.size * 3 * tw; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); continue; }
          const sz = p.size * (0.9 + 0.8 * tw);
          ctx.moveTo(x, y - sz * 1.6); ctx.lineTo(x + sz * 0.4, y - sz * 0.4); ctx.lineTo(x + sz * 1.6, y); ctx.lineTo(x + sz * 0.4, y + sz * 0.4);
          ctx.lineTo(x, y + sz * 1.6); ctx.lineTo(x - sz * 0.4, y + sz * 0.4); ctx.lineTo(x - sz * 1.6, y); ctx.lineTo(x - sz * 0.4, y - sz * 0.4);
          ctx.closePath();
        }
        ctx.fill();
      }
    }
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

interface SmokeDraw { x: number; y: number; r: number; alpha: number; col: string; wisp: boolean; }
const sd: SmokeDraw = { x: 0, y: 0, r: 0, alpha: 0, col: '', wisp: false };
/** Shared smoke/dust maths: position, radius, fade (blast smoke waits for the fireball), tone. */
function smokeParams(p: Particle, a: number): SmokeDraw | null {
  const k = clamp(p.life / p.maxLife, 0, 1);
  const age = (1 - k) * p.maxLife;
  const born = p.size - p.grow * age;
  const blast = born > 4.5 && p.kind === 'smoke';
  const alphaIn = blast ? smoothstep(0.1, 0.42, age) : p.kind === 'dust' && born > 3.5 ? smoothstep(0.18, 0.5, age) : Math.min(1, age * 14 + 0.3);
  const big = p.size > 14;
  const pc = parseColor(p.color);
  const lum = pc.r * 0.3 + pc.g * 0.59 + pc.b * 0.11;
  sd.alpha = clamp(pc.a * (big ? 1.3 : 1.12) * (p.kind === 'dust' ? 0.85 : 1), 0, 1) * Math.min(1, k * 1.7) * alphaIn;
  if (sd.alpha < 0.025) return null;
  sd.x = lerp(p.px, p.x, a); sd.y = lerp(p.py, p.y, a);
  sd.r = Math.max(0.6, p.size) * (big ? 1.42 : 1.34);
  sd.wisp = born <= 3.4 && lum > 150;
  sd.col = blast && lum < 140 ? darkenColor(p.color, 0.62) : p.color;
  return sd;
}

const FIRE_OUT = ['#FFC23A', '#FF7A1C', '#C8361A'] as const;
const GLITTER_GLOW = { cyan: '#78E4F5', gold: '#FFCC70', ember: '#FF6A1C' } as const;
const FIRE_IN = ['#FFF8DC', '#FFD040', '#FF8A1E'] as const;
const wispCache = new Map<string, string>();
function wispColor(pc: { r: number; g: number; b: number; key: string }) {
  let c = wispCache.get(pc.key);
  if (!c) { c = `rgb(${pc.r},${pc.g},${pc.b})`; wispCache.set(pc.key, c); }
  return c;
}

export function drawParticle(ctx: CanvasRenderingContext2D, p: Particle, a: number) {
  if (p.life <= 0) return;
  const x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a), k = clamp(p.life / p.maxLife, 0, 1);
  const variant = Math.floor((p.spin + 8) * 5.3);
  switch (p.kind) {
    case 'smoke': case 'dust': {
      // Volumetric billow: lit top, darker core, soft lumpy edge. Fades in, swells, thins out.
      // Blast smoke (born large) waits for the fireball to burn out, then rolls in as dark billows;
      // trail and wisp smoke (born small) shows immediately.
      const age = (1 - k) * p.maxLife;
      const born = p.size - p.grow * age;
      const blast = born > 4.5 && p.kind === 'smoke';
      // Blast dust geysers stay hidden until the fireball has started to char (never tan over fire).
      const alphaIn = blast ? smoothstep(0.1, 0.42, age) : p.kind === 'dust' && born > 3.5 ? smoothstep(0.18, 0.5, age) : Math.min(1, age * 14 + 0.3);
      const big = p.size > 14;
      const r = Math.max(0.6, p.size) * (big ? 1.42 : 1.34);
      const pc = parseColor(p.color);
      const lum = pc.r * 0.3 + pc.g * 0.59 + pc.b * 0.11;
      const col = blast && lum < 140 ? darkenColor(p.color, 0.62) : p.color;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = clamp(pc.a * (big ? 1.3 : 1.12) * (p.kind === 'dust' ? 0.85 : 1), 0, 1) * Math.min(1, k * 1.7) * alphaIn;
      if (ctx.globalAlpha < 0.025) return;
      if (born <= 3.4 && lum > 150) {
        // Light trail wisps (contrails, missile exhaust): soft stacked discs that merge into one streak.
        const wa = ctx.globalAlpha * 0.5;
        ctx.fillStyle = wispColor(pc);
        ctx.globalAlpha = wa * 0.45; ctx.beginPath(); ctx.ellipse(x, y, r * 1.75, r * 1.2, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = wa * 0.6; ctx.beginPath(); ctx.ellipse(x, y, r * 1.05, r * 0.72, 0, 0, TAU); ctx.fill();
      } else if (p.size >= spriteCut && spend('part')) ctx.drawImage(getSmokeSprite(col, variant), x - r, y - r * 0.92, r * 2, r * 2);
      else celPuff(ctx, col, x, y - r * 0.05, r * 0.92, ctx.globalAlpha, variant);
      break;
    }
    case 'fire': {
      // Cel fire blob: hot stage glows additively, cooling stages turn opaque orange-red.
      const flick = 0.82 + 0.18 * Math.sin(clock * 47 + p.spin * 11);
      const r = Math.max(0.6, p.size) * 0.95 * flick;
      const stage = k > 0.62 ? 0 : k > 0.3 ? 1 : 2;
      ctx.globalCompositeOperation = stage === 0 ? 'lighter' : 'source-over';
      ctx.globalAlpha = Math.min(1, k * 1.6 + 0.1) * (stage === 0 ? 0.85 : 1);
      ctx.fillStyle = FIRE_OUT[stage]!;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = FIRE_IN[stage]!;
      ctx.beginPath(); ctx.arc(x + r * 0.08, y - r * 0.18, r * 0.52, 0, TAU); ctx.fill();
      break;
    }
    case 'spark': {
      ctx.globalCompositeOperation = 'lighter';
      if (p.maxLife > 0.9) {
        // Long-lived sparks are drifting embers / victory glitter: twinkling glints, not rain streaks.
        const tw = 0.55 + 0.45 * Math.sin(clock * 17 + p.spin * 9);
        const a = Math.min(1, k * 1.6) * tw;
        const kind = p.color === COLORS.relief ? 'cyan' : p.color === COLORS.warning ? 'gold' : 'ember';
        ctx.globalAlpha = a * 0.22; ctx.fillStyle = GLITTER_GLOW[kind];
        ctx.beginPath(); ctx.arc(x, y, p.size * 3, 0, TAU); ctx.fill();
        ctx.globalAlpha = a; ctx.fillStyle = p.color;
        const s = p.size * (0.9 + 0.8 * tw);
        ctx.beginPath();
        ctx.moveTo(x, y - s * 1.6); ctx.lineTo(x + s * 0.4, y - s * 0.4); ctx.lineTo(x + s * 1.6, y); ctx.lineTo(x + s * 0.4, y + s * 0.4);
        ctx.lineTo(x, y + s * 1.6); ctx.lineTo(x - s * 0.4, y + s * 0.4); ctx.lineTo(x - s * 1.6, y); ctx.lineTo(x - s * 0.4, y - s * 0.4);
        ctx.closePath(); ctx.fill();
        break;
      }
      ctx.globalAlpha = Math.min(1, k * 1.4);
      const dx = p.vx * 0.032, dy = p.vy * 0.032;
      ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, p.size * 0.95); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx, y - dy); ctx.stroke();
      ctx.lineCap = 'butt';
      break;
    }
    case 'debris': {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, k * 3);
      const s = p.size, c = Math.cos(p.angle) * s, sn = Math.sin(p.angle) * s;
      const P = (u: number, v: number) => [x + u * c - v * sn, y + u * sn + v * c] as const;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      let q = P(-1.1, -0.45); ctx.moveTo(q[0], q[1]); q = P(0.6, -0.7); ctx.lineTo(q[0], q[1]);
      q = P(1.05, 0.35); ctx.lineTo(q[0], q[1]); q = P(-0.4, 0.62); ctx.lineTo(q[0], q[1]);
      ctx.closePath(); ctx.fill();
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
    case 'rag':
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, k * 2); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(p.angle) * 0.8); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.quadraticCurveTo(0, -p.size * (0.4 + 0.4 * Math.sin(p.angle * 3)), p.size, 0); ctx.quadraticCurveTo(0, p.size * 0.3, -p.size, 0); ctx.fill(); ctx.restore(); break;
  }
}
