// The player position: sandbag pit, AA gun, mortar, gunner, aim aids and cursor reticle.
import { assets } from '../assets.js';
import { BUNKER, COLORS, GROUND_Y, H, MORTAR_ORIGIN, PIVOT, SANDBAG_OVERLAY, UNITS, W, WEAPONS, groundAt } from '../config.js';
import { clamp, lerp, smoothstep } from '../collision.js';
import type { Game } from '../game.js';
import {
  TAU, BEDROCK_Y, clock, reducedMotion, mixHeat, fract, hash01, drawGlow, drawFlame, drawSmokeColumn, sootHalo, sootStain, smokePuff, SMOKE, getFlash,
  FillBatch, glowInto, drawLightPool, drawFireball, puffCache, spend, puffInto, drawFireFrame, fireBallR, drawSmokeFrame
} from './common.js';
import { regradePlateClip, drawPlateClip } from './world.js';
import { drawStatusUnderlay } from './hud.js';

// Damage spots on the sandbag ring (match the sim's smoke emitters at BUNKER.x - 40 + i * 38).
const SPOT_A = { x: BUNKER.x - 40, y: BUNKER.y + 4 } as const;
const SPOT_B = { x: BUNKER.x + 36, y: BUNKER.y + 4 } as const;

/** Day -> dusk colour mix for pit props that sit on the painted plate (the dusk sand is a darker rose-umber). */
function duskMix(day: readonly [number, number, number], duskC: readonly [number, number, number], dusk: number) {
  const k = clamp(dusk, 0, 1);
  return `rgb(${Math.round(day[0] + (duskC[0] - day[0]) * k)},${Math.round(day[1] + (duskC[1] - day[1]) * k)},${Math.round(day[2] + (duskC[2] - day[2]) * k)})`;
}
/**
 * A blown section of the sandbag ring: a soft soot burn, a ragged dark breach, sand slumped out of
 * it in a lumpy, shaded pile (matched to the plate's sand, day or dusk) and burst bags with frayed
 * ends. Everything is shaded so it sits in the painting (no flat wedges).
 */
function drawTornBags(ctx: CanvasRenderingContext2D, bx0: number, by0: number, seed: number, dusk = 0) {
  ctx.save();
  // Drawn 1.4x so a breach reads at a glance in a still: the ring visibly holed, scorched and spilled.
  ctx.translate(bx0, by0); ctx.scale(1.4, 1.4);
  const x = 0, y = 0;
  sootStain(ctx, x, y - 1, 30, 10, 0.62, 'burn');
  sootStain(ctx, x, y - 3, 17, 7, 0.7, 'soot');
  // Scorch licked up the neighbouring bags.
  sootStain(ctx, x - 12, y - 5, 7, 5, 0.45, 'soot'); sootStain(ctx, x + 12, y - 6, 6, 5, 0.4, 'soot');
  ctx.globalAlpha = 1;
  // Breach punched into the ring (a small dark notch with a lit lip: a gap in the bags, not a body)
  ctx.fillStyle = '#2A1A10';
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 3.5); ctx.lineTo(x - 4.5, y - 7); ctx.lineTo(x + 1, y - 5); ctx.lineTo(x + 5.5, y - 7.5); ctx.lineTo(x + 9, y - 2.5);
  ctx.lineTo(x + 6.5, y + 1.5); ctx.lineTo(x - 6, y + 2.2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = duskMix([226, 190, 136], [176, 124, 100], dusk); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - 8, y - 3.5); ctx.lineTo(x - 4.5, y - 7); ctx.lineTo(x + 1, y - 5); ctx.lineTo(x + 5.5, y - 7.5); ctx.lineTo(x + 9, y - 2.5); ctx.stroke();
  // Spilled sand: a lumpy pile slumping down the slope, shadowed underneath, lit on top, grainy.
  const sandD = duskMix([150, 112, 72], [112, 68, 58], dusk), sandM = duskMix([186, 146, 98], [140, 92, 76], dusk), sandL = duskMix([214, 178, 128], [168, 116, 94], dusk);
  const lumps: ReadonlyArray<readonly [number, number, number, number]> = [[-3, 4, 8, 3.4], [3, 7, 7, 3], [-6, 8, 5.5, 2.6], [7, 10.5, 5, 2.2], [0, 11, 4.5, 2]];
  ctx.fillStyle = sandD;
  ctx.beginPath();
  for (const [lx, ly, rx, ry] of lumps) { ctx.moveTo(x + lx + rx, y + ly + 0.8); ctx.ellipse(x + lx, y + ly + 0.8, rx, ry, 0, 0, TAU); }
  ctx.fill();
  ctx.fillStyle = sandM;
  ctx.beginPath();
  for (const [lx, ly, rx, ry] of lumps) { ctx.moveTo(x + lx + rx * 0.86, y + ly - 0.3); ctx.ellipse(x + lx, y + ly - 0.3, rx * 0.86, ry * 0.78, 0, 0, TAU); }
  ctx.fill();
  ctx.fillStyle = sandL;
  ctx.beginPath();
  for (const [lx, ly, rx, ry] of lumps) { ctx.moveTo(x + lx + rx * 0.45 - 1, y + ly - ry * 0.45); ctx.ellipse(x + lx - 1, y + ly - ry * 0.45, rx * 0.45, ry * 0.3, 0, 0, TAU); }
  ctx.fill();
  ctx.fillStyle = sandD;
  for (let i = 0; i < 7; i++) ctx.fillRect(x - 8 + hash01(seed + i * 2.1) * 18, y + 3 + hash01(seed + i * 3.7) * 9, 1.1, 1.1);
  // Burst bags with tied ends and a seam, dusk-matched light burlap, lying nearly flat (never limb-like).
  const bagC = duskMix([178, 124, 74], [150, 94, 76], dusk), bagL = duskMix([214, 162, 102], [186, 114, 90], dusk), bagD = duskMix([112, 74, 44], [92, 56, 48], dusk);
  const bags: ReadonlyArray<readonly [number, number, number]> = [[-14, -2.5, -0.22], [14, -3.5, 0.2], [3, 5, 0.06]];
  bags.forEach(([bx, by, rot], i) => {
    ctx.save(); ctx.translate(x + bx, y + by); ctx.rotate(rot + (hash01(seed + i) - 0.5) * 0.12);
    ctx.fillStyle = bagC; ctx.strokeStyle = '#3A2A1C'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(-6.5, -3); ctx.quadraticCurveTo(0, -4.4, 5, -3); ctx.lineTo(6.8, -1.2); ctx.lineTo(5.6, 0); ctx.lineTo(6.8, 1.4); ctx.lineTo(5, 3); ctx.quadraticCurveTo(0, 4, -6.5, 3); ctx.quadraticCurveTo(-8, 0, -6.5, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = bagL; ctx.fillRect(-5, -2.6, 8.5, 1.4);
    ctx.fillStyle = bagD; ctx.fillRect(-6, 1.2, 10, 1.2);
    ctx.strokeStyle = bagD; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-4.4, -2.6); ctx.lineTo(-4.4, 2.6); ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
}

const emberBatch = new FillBatch();
/** Rising embers: glow halo + hot speck each, two union fills for the whole swarm. */
function drawEmbers(ctx: CanvasRenderingContext2D, x: number, y: number, spread: number, height: number, n: number, seed: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const t = fract(clock * (0.45 + 0.3 * hash01(seed + i)) + hash01(seed + i * 3.3));
    const ex = x + (hash01(seed + i * 5.1) - 0.5) * spread + Math.sin(t * 6 + i) * 6 + t * height * 0.25;
    const ey = y - t * height;
    const a = alpha * (1 - t) * (0.6 + 0.4 * Math.sin(clock * 20 + i * 2.1));
    if (a <= 0.05) continue;
    glowInto(emberBatch, 'gold', ex, ey, 4, a * 0.8);
    const sp = emberBatch.path(t < 0.4 ? '#FFF6D0' : '#FFDC80', a, 'lighter');
    sp.rect(ex - 0.9, ey - 0.9, 1.8, 1.8);
  }
  emberBatch.flush(ctx);
}

// ---- Crew ------------------------------------------------------------------------------------
const INK = '#14100C', OLIVE = '#7A9466', OLIVE_D = '#5A7350', OLIVE_L = '#A2BA88', TROUSER = '#7E7556', SKIN = '#EDBE98';
const HELMET = '#6A8A60', CYAN_D = '#1C8FA6';
/**
 * Friendly crewman, feet at (0, 0), facing right, about 30 px tall at scale 1: a crisp dark
 * outline all round, light sage kit with a lit back edge (never a dark blob, even next to fire or
 * under smoke), and the friendly cyan language: helmet band, scarf and shoulder flash, so the
 * defenders can never be mistaken for enemy infantry. pose: 0 gunner (arms on the gun),
 * 1 spotter (binoculars), 2 loader (shell), 3 victory (both fists punched up in a V),
 * 4 victory (helmet off, waved high in one hand, the other fist up).
 */
function drawCrewman(ctx: CanvasRenderingContext2D, pose: 0 | 1 | 2 | 3 | 4, dusk: number, armLift = 0) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const hx = pose === 0 ? 12 : pose === 1 ? 7 : 8, hy = pose === 0 ? -17 - armLift : pose === 1 ? -25 : -15;
  // Arms as [shoulder x, y, hand x, y]; the first of a victory pose is the far arm (behind the torso).
  const arms: ReadonlyArray<readonly [number, number, number, number]> = pose === 3
    ? [[-2, -20.5, -8.5 - armLift * 0.4, -37 - armLift * 0.6], [1.5, -20, 9 + armLift * 0.3, -38 + armLift * 0.5]]
    : pose === 4 ? [[-2, -20.5, -7.5, -36 + armLift * 0.3], [1.5, -20, 5 + armLift * 1.2, -41 - Math.abs(armLift) * 0.3]]
    : [[1, -19, hx, hy]];
  const bare = pose === 4;
  // Silhouette underlay: one dark pass a touch larger than the figure = crisp outline.
  ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-7.2, -24.6, 14.4, 25.6, 4.4); ctx.fill();
  ctx.beginPath(); ctx.arc(0.8, -26.2, 5.4, 0, TAU); ctx.fill();
  if (!bare) { ctx.beginPath(); ctx.ellipse(0, -28.6, 7.9, 5.6, 0, Math.PI, TAU); ctx.fill(); }
  ctx.lineWidth = 6.6; ctx.beginPath();
  for (const [sx, sy, ex, ey] of arms) { ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); }
  ctx.stroke();
  const arm = (sx: number, sy: number, ex: number, ey: number, fist: number) => {
    ctx.strokeStyle = OLIVE; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = OLIVE_L; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, sy - 1.3); ctx.lineTo(ex - 0.5, ey - 1.3); ctx.stroke();
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(ex, ey, fist, 0, TAU); ctx.fill();
  };
  if (arms.length > 1) { const [sx, sy, ex, ey] = arms[0]!; arm(sx, sy, ex, ey, 2.4); }
  // Legs + torso
  ctx.fillStyle = TROUSER; ctx.fillRect(-4.6, -11, 4, 11); ctx.fillRect(0.8, -11, 4, 11);
  ctx.fillStyle = '#4A4430'; ctx.fillRect(-4.6, -2.2, 4, 2.2); ctx.fillRect(0.8, -2.2, 4, 2.2); // boots
  ctx.fillStyle = OLIVE; ctx.beginPath(); ctx.roundRect(-5.6, -23.2, 11.2, 13.8, 3.2); ctx.fill();
  ctx.fillStyle = OLIVE_D; ctx.fillRect(-1.4, -22, 6.2, 12);                        // shaded front
  ctx.fillStyle = OLIVE_L; ctx.fillRect(-5, -22.4, 1.6, 11.6);                       // lit back edge
  ctx.fillStyle = '#3A3020'; ctx.fillRect(-5.4, -12.8, 10.8, 1.9);                   // belt
  ctx.fillStyle = '#8A7448'; ctx.fillRect(-7.6, -21.5, 2.8, 8);                       // pack strap / canteen
  // Cyan scarf and shoulder flash (friendly accent)
  ctx.fillStyle = COLORS.friendly;
  ctx.beginPath(); ctx.moveTo(-3.8, -23.8); ctx.lineTo(4.2, -23.8); ctx.lineTo(1.8, -20.4); ctx.lineTo(-1.4, -20.8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-3.2, -22.4); ctx.lineTo(-7.4, -19 + Math.sin(clock * 9) * 0.9); ctx.lineTo(-4.4, -21.2); ctx.closePath(); ctx.fill();
  ctx.fillRect(-5.3, -19.6, 2.2, 2.4);
  // Near arm, hand (and what it holds)
  { const [sx, sy, ex, ey] = arms[arms.length - 1]!; arm(sx, sy, ex, ey, pose >= 3 ? 2.4 : 1.9); }
  if (pose === 1) { ctx.fillStyle = '#1C2228'; ctx.fillRect(hx - 1, hy - 2.4, 4.6, 3); ctx.fillStyle = 'rgba(170,236,255,0.9)'; ctx.fillRect(hx + 2.8, hy - 2, 1, 2); }
  if (pose === 2) { ctx.fillStyle = '#6A6878'; ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(hx - 2, hy - 6, 4, 8, 1.6); ctx.fill(); ctx.stroke(); ctx.fillStyle = COLORS.mortar; ctx.fillRect(hx - 2, hy - 2, 4, 1.2); }
  // Head + helmet with a broad cyan band and a rim light (or bare-headed, the helmet waved overhead)
  ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(1, -26, 3.8, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1C1612'; ctx.fillRect(2.6, -27, 1.4, 1.4);
  if (bare) {
    ctx.fillStyle = '#4A3222'; ctx.beginPath(); ctx.ellipse(0.4, -27.8, 4.3, 2.8, 0, Math.PI * 0.95, TAU + 0.1); ctx.fill();
    const [, , ex, ey] = arms[1]!;
    ctx.save(); ctx.translate(ex + 0.5, ey - 3.6); ctx.rotate(-0.35 + armLift * 0.12);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, 0, 8.2, 5.8, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(-8.4, -0.6, 16.8, 3.2);
    ctx.fillStyle = HELMET; ctx.beginPath(); ctx.ellipse(0, 0, 6.8, 4.7, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(-7, -0.3, 14, 1.9);
    ctx.fillStyle = COLORS.friendly; ctx.fillRect(-6.2, -2, 12.4, 2.1);
    ctx.restore();
  } else {
    ctx.fillStyle = HELMET; ctx.beginPath(); ctx.ellipse(0, -28.4, 6.6, 4.6, 0, Math.PI, TAU); ctx.fill();
    ctx.fillRect(-6.8, -28.7, 13.8, 1.9);
    ctx.fillStyle = COLORS.friendly; ctx.fillRect(-6, -30.3, 12, 2);
    ctx.fillStyle = CYAN_D; ctx.fillRect(-6, -28.6, 12, 0.6);
    ctx.strokeStyle = dusk > 0.45 ? 'rgba(255,210,150,0.85)' : 'rgba(244,250,226,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(-0.4, -28.6, 4.6, Math.PI * 1.12, Math.PI * 1.62); ctx.stroke();
  }
  ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
}

// ---- Defeat: scripted ruin (deterministic in statusTimer) -----------------------------------
const G_RUIN = 700;
interface Thrown { t0: number; x0: number; y0: number; vx: number; vy: number; spin: number; }
/** Ballistic position at time t (or the resting spot on the ground once it has landed). */
function flight(o: Thrown, t: number) {
  const tt = Math.max(0, t - o.t0);
  let x = o.x0 + o.vx * tt, y = o.y0 + o.vy * tt + 0.5 * G_RUIN * tt * tt, landed = false, rot = o.spin * tt;
  if (y > groundAt(x) - 2 && o.vy * 1 + G_RUIN * tt > 0) {
    // Find the landing time by bisection, then rest there.
    let lo = 0, hi = tt;
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2, mx = o.x0 + o.vx * m, my = o.y0 + o.vy * m + 0.5 * G_RUIN * m * m; if (my > groundAt(mx) - 2 && o.vy + G_RUIN * m > 0) hi = m; else lo = m; }
    x = o.x0 + o.vx * hi; y = groundAt(x) - 2; landed = true; rot = o.spin * hi;
  }
  return { x, y, landed, rot, tt };
}
const RUIN_WAVES = [0, 0.85, 1.7, 2.55, 3.4];
const BAGS: Thrown[] = [];
for (let i = 0; i < 12; i++) {
  const w = RUIN_WAVES[i % 4]! + 0.04 * (i >> 2);
  const side = hash01(i * 7.7) < 0.35 ? -1 : 1;
  BAGS.push({ t0: w, x0: BUNKER.x + (hash01(i * 3.1) - 0.5) * 90, y0: BUNKER.y - 4, vx: side * (70 + 170 * hash01(i * 5.3)), vy: -(240 + 170 * hash01(i * 9.1)), spin: (hash01(i * 2.2) - 0.5) * 18 });
}
const BARREL: Thrown = { t0: 0.04, x0: PIVOT.x + 8, y0: PIVOT.y - 4, vx: 165, vy: -360, spin: 7.5 };
const CREW: Thrown[] = [
  { t0: 0.06, x0: PIVOT.x - 14, y0: PIVOT.y - 6, vx: 118, vy: -330, spin: 6.2 },
  { t0: 0.1, x0: BUNKER.x - 44, y0: BUNKER.y - 12, vx: -96, vy: -280, spin: -5.4 }
];

/** One bag of the slumped ruin ring (deterministic). */
function ringBag(i: number) {
  const th = Math.PI * (0.04 + 0.92 * (i / 12)) + (hash01(i * 3.7) - 0.5) * 0.12;
  const bx = BUNKER.x + 6 + Math.cos(th) * 80, by = BUNKER.y + 6 + Math.sin(th) * 15 - (hash01(i * 2.3) - 0.3) * 6;
  const rot = (hash01(i * 5.1) - 0.5) * 0.9, bw = 15 + hash01(i * 1.9) * 6, bh = 7 + hash01(i * 7.3) * 2.5;
  return { bx, by, bw, bh, rot };
}
const RING = { x: BUNKER.x - 90, y: BUNKER.y - 14, w: 192, h: 52, s: 2 } as const;
/** The burnt, slumped sandbag ring of the lost pit, baked once (it never moves). */
function ruinRing(): HTMLCanvasElement {
  let c = puffCache.get('ruin:ring');
  if (c) return c;
  c = document.createElement('canvas'); c.width = RING.w * RING.s; c.height = RING.h * RING.s;
  const x = c.getContext('2d');
  if (x) {
    x.setTransform(RING.s, 0, 0, RING.s, -RING.x * RING.s, -RING.y * RING.s);
    const body = new Path2D(), top = new Path2D();
    for (let i = 0; i < 13; i++) {
      if (i === 4 || i === 9) continue; // blown gaps
      const { bx, by, bw, bh, rot } = ringBag(i);
      bag(body, bx, by, bw, bh, rot);
      bag(top, bx - Math.sin(rot) * bh * 0.22, by - bh * 0.24, bw * 0.78, bh * 0.36, rot);
    }
    x.fillStyle = '#2A1E16'; x.fill(body);
    x.fillStyle = '#4E3C2A'; x.fill(top);
  }
  puffCache.set('ruin:ring', c);
  return c;
}

function drawRuin(ctx: CanvasRenderingContext2D, g: Game, mx: number, my: number) {
  const t = g.statusTimer;
  // Charred crater of the pit
  sootHalo(ctx, BUNKER.x, BUNKER.y - 4, 96, 30, 1.35);
  // The sandbag ring blown apart: slumped, burnt bags (static: one cached sprite) with glowing seams.
  {
    ctx.drawImage(ruinRing(), RING.x, RING.y, RING.w, RING.h);
    const seamP = ruinBatch.path('#FF7A22', 0.85, 'lighter', 1.2);
    for (let i = 0; i < 13; i += 3) {
      if (i === 9) continue; // blown gap
      const { bx, by, bw } = ringBag(i);
      seamP.moveTo(bx - bw * 0.3, by + 0.5); seamP.lineTo(bx + bw * 0.25, by - 0.5 + Math.sin(clock * 6 + i));
    }
    ctx.lineCap = 'round';
    ruinBatch.flush(ctx);
    ctx.lineCap = 'butt';
  }
  // Cracked mount with the gun cradle knocked onto its side and one barrel bent over the bags
  ctx.save();
  ctx.fillStyle = '#1E2124'; ctx.strokeStyle = '#0C0A08'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(PIVOT.x - 10, PIVOT.y + 18); ctx.lineTo(PIVOT.x - 8, PIVOT.y + 7);
  ctx.lineTo(PIVOT.x - 1, PIVOT.y + 10); ctx.lineTo(PIVOT.x + 6, PIVOT.y + 4);
  ctx.lineTo(PIVOT.x + 11, PIVOT.y + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.translate(PIVOT.x + 4, PIVOT.y + 7); ctx.rotate(1.05);
  ctx.fillStyle = '#2A3034';
  ctx.beginPath(); ctx.roundRect(-9, -7, 17, 14, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4A1E10'; ctx.fillRect(-7, -5, 4, 10);
  ctx.restore();
  bentBarrel(ctx, [[PIVOT.x + 4, PIVOT.y + 6], [PIVOT.x + 18, PIVOT.y + 12], [PIVOT.x + 29, PIVOT.y + 24]], 3.4);
  ctx.restore();
  // Gun parts and crew thrown by the sim (Game.ruin, when present), else a scripted barrel and crew.
  const ruin = (g as unknown as { ruin?: RuinPieceLike[] }).ruin ?? [];
  const simRuin = ruin.length > 0;
  // Toppled mortar tube (unless the sim threw it clear)
  if (!ruin.some(r => r.kind === 'tube')) drawRuinPart(ctx, { kind: 'tube', x: mx - 5, y: my + 13, angle: -0.42, len: 22, grounded: true, age: 9 });
  if (simRuin) {
    for (const r of ruin) if (r.kind === 'barrel' || r.kind === 'tube') drawRuinPart(ctx, r);
  } else {
    // The other barrel torn loose: tumbling through the air, then lying bent and glowing on the slope.
    const b = flight(BARREL, t);
    if (!b.landed && t < 3) {
      for (let i = 1; i <= 4; i++) {
        const p = flight(BARREL, t - i * 0.07);
        smokePuff(ctx, 'pit', SMOKE.dark, i, p.x, p.y, 4 + i * 2.2, 0.5 - i * 0.09);
      }
    }
    drawRuinPart(ctx, { kind: 'barrel', x: b.x, y: b.y, angle: b.landed ? Math.atan2(groundAt(b.x + 6) - groundAt(b.x - 6), 12) + 0.08 : b.rot, len: 34, grounded: b.landed, age: t });
  }
  // Thrown sandbags: tumbling arcs from each secondary blast, then lying split on the slope.
  const rb = ruinBatch;
  const flyBody = rb.path('#7A6046', 1), restBody = rb.path('#5E4A36', 1), seam = rb.path('#A88A62', 1), spill = rb.path('#C8A272', 1);
  const rim = rb.path('#1E150E', 1, 'source-over', 1.2), sand = rb.path('rgb(200,164,112)', 0.55, 'source-over', 2.4);
  for (let i = 0; i < BAGS.length; i++) {
    const o = BAGS[i]!;
    if (t < o.t0) continue;
    const f = flight(o, t);
    const rot = f.landed ? Math.atan2(groundAt(f.x + 5) - groundAt(f.x - 5), 10) + (hash01(i * 4.4) - 0.5) * 0.5 : f.rot;
    const bw = 11 + hash01(i * 6.6) * 5, bh = 5.4 + hash01(i * 8.8) * 2;
    bag(f.landed ? restBody : flyBody, f.x, f.y, bw, bh, rot);
    bag(rim, f.x, f.y, bw, bh, rot);
    bag(seam, f.x - Math.sin(rot) * bh * 0.2, f.y - Math.cos(rot) * bh * 0.2, bw * 0.7, bh * 0.26, rot);
    if (!f.landed && f.tt > 0.04) {
      bag(spill, f.x + Math.cos(rot) * bw * 0.55, f.y + Math.sin(rot) * bw * 0.55, 3.5, bh * 0.4, rot);
      const p = flight(o, t - 0.06);
      sand.moveTo(f.x, f.y); sand.lineTo(p.x, p.y);
    }
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  rb.flush(ctx);
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  // The crew thrown clear by the magazine going up: full-colour ragdolls (olive kit, cyan helmet band
  // and scarf, ink outline), tumbling, then lying flat along the slope with the helmet knocked off.
  for (const r of ruin) {
    if (r.kind !== 'crew') continue;
    const sc = (r.len / 14) * 1.22;
    if (r.grounded) drawRagdoll(ctx, r.x, r.y - 1.5, r.angle - Math.PI / 2, 0.15, sc, true);
    else drawRagdoll(ctx, r.x, r.y, r.angle, Math.sin(r.age * 14 + r.x), sc, false);
  }
  for (let i = 0; i < CREW.length && !simRuin; i++) {
    if (t < CREW[i]!.t0) continue;
    const f = flight(CREW[i]!, t);
    const sl = Math.atan2(groundAt(f.x + 6) - groundAt(f.x - 6), 12);
    drawRagdoll(ctx, f.x, f.landed ? f.y - 1.5 : f.y, f.landed ? sl + (i ? -Math.PI / 2 : Math.PI / 2) : f.rot, f.landed ? 0.15 : Math.sin(t * 14 + i), 1.1, f.landed);
  }
}
const ruinBatch = new FillBatch();
/** Bevelled rotated sandbag outline appended to a path. */
function bag(p: Path2D, x: number, y: number, w: number, h: number, rot: number) {
  const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2, hh = h / 2, bv = Math.min(hw, hh) * 0.55;
  const pts: ReadonlyArray<readonly [number, number]> = [[-hw + bv, -hh], [hw - bv, -hh], [hw, -hh + bv], [hw, hh - bv], [hw - bv, hh], [-hw + bv, hh], [-hw, hh - bv], [-hw, -hh + bv]];
  for (let i = 0; i < pts.length; i++) { const [u, v] = pts[i]!, px = x + u * c - v * s, py = y + u * s + v * c; if (i) p.lineTo(px, py); else p.moveTo(px, py); }
  p.closePath();
}
/**
 * A crewman thrown by the blast (defeat): a full-colour ragdoll in an ink outline (olive kit, cyan
 * scarf and helmet band: unmistakably one of ours, even in the middle of the enemy rush), limbs
 * flung by `flail`. Lying down (`down`), the helmet has been knocked off beside him.
 */
function drawRagdoll(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, flail: number, scale: number, down: boolean) {
  const limbs: ReadonlyArray<readonly [number, number, number, number, string]> = [
    [-1.5, 5, -4.5 - flail * 2, 13.5, TROUSER], [1.5, 5, 5 + flail, 13, TROUSER],
    [0, -3, -8 + flail, -7.5 - flail * 3, OLIVE], [0, -3, 8, -1 + flail * 3.5, OLIVE]
  ];
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // friendly cyan rim round the whole figure (enemy infantry carry a red one), then the ink outline
  ctx.strokeStyle = COLORS.friendly; ctx.lineWidth = 7.6;
  ctx.beginPath(); for (const [u0, v0, u1, v1] of limbs) { ctx.moveTo(u0, v0); ctx.lineTo(u1, v1); } ctx.stroke();
  ctx.fillStyle = COLORS.friendly;
  ctx.beginPath(); ctx.roundRect(-6.4, -7.7, 12.8, 15.8, 4); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -9.6, 6, 0, TAU); ctx.fill();
  if (!down) { ctx.beginPath(); ctx.ellipse(0, -11.6, 8.4, 6.2, 0, Math.PI, TAU); ctx.fill(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
  ctx.beginPath(); for (const [u0, v0, u1, v1] of limbs) { ctx.moveTo(u0, v0); ctx.lineTo(u1, v1); } ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(-5.3, -6.6, 10.6, 13.6, 3.2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -9.6, 4.9, 0, TAU); ctx.fill();
  if (!down) { ctx.beginPath(); ctx.ellipse(0, -11.6, 7.3, 5.2, 0, Math.PI, TAU); ctx.fill(); }
  ctx.lineWidth = 3;
  for (const [u0, v0, u1, v1, col] of limbs) { ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(u0, v0); ctx.lineTo(u1, v1); ctx.stroke(); }
  ctx.fillStyle = SKIN; for (const [, , u1, v1, col] of limbs) if (col === OLIVE) { ctx.beginPath(); ctx.arc(u1, v1, 1.7, 0, TAU); ctx.fill(); }
  ctx.fillStyle = OLIVE; ctx.beginPath(); ctx.roundRect(-4, -5.2, 8, 11, 2.4); ctx.fill();
  ctx.fillStyle = OLIVE_D; ctx.fillRect(-0.4, -4.6, 3.8, 10);
  ctx.fillStyle = OLIVE_L; ctx.fillRect(-3.6, -4.6, 1.2, 9);
  ctx.fillStyle = COLORS.friendly; ctx.fillRect(-3.4, -5.8, 6.8, 2.2);
  ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(0, -9.6, 3.5, 0, TAU); ctx.fill();
  if (!down) {
    ctx.fillStyle = HELMET; ctx.beginPath(); ctx.ellipse(0, -11.4, 6, 4.2, 0, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = COLORS.friendly; ctx.fillRect(-5.4, -12.9, 10.8, 1.9);
  } else { ctx.fillStyle = '#4A3222'; ctx.beginPath(); ctx.ellipse(0, -10.8, 3.8, 2.4, 0, Math.PI, TAU); ctx.fill(); }
  ctx.restore();
  if (down) {
    // the helmet, knocked off and lying on the sand beyond his head
    const c = Math.cos(rot), sn = Math.sin(rot), hx = x - (-16) * sn * scale, gy = groundAt(hx) - 1;
    ctx.save(); ctx.translate(hx, gy); ctx.rotate(Math.atan2(groundAt(hx + 4) - groundAt(hx - 4), 8) + 0.25 * Math.sign(c || 1));
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, 0, 7.4, 5.4, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(-7.6, -0.4, 15.2, 2.2);
    ctx.fillStyle = HELMET; ctx.beginPath(); ctx.ellipse(0, -0.2, 6, 4.2, 0, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = COLORS.friendly; ctx.fillRect(-5.2, -2.1, 10.4, 1.9);
    ctx.restore();
  }
}

/** A piece of the gun thrown by the blast (sim Game.ruin piece or the scripted fallback). */
interface RuinPieceLike { kind: string; x: number; y: number; angle: number; len: number; grounded: boolean; age: number; }
function drawRuinPart(ctx: CanvasRenderingContext2D, r: RuinPieceLike) {
  const L = r.len / 2, hot = Math.max(0, 1 - r.age / 7);
  ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.angle);
  if (r.kind === 'tube') {
    // Mortar tube: a charred, soot-black steel tube in a thick ink outline, a scorched muzzle ring,
    // a dented base plate and a dull ash-grey highlight (no paint left on it).
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#2A2622'; ctx.strokeStyle = '#0A0806'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-L, -4, L * 2, 8, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#16120F'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.rect(L - 3, -5, 3, 10); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-L - 2, -6.5); ctx.lineTo(-L + 1.5, -5.5); ctx.lineTo(-L + 1, 6); ctx.lineTo(-L - 2.5, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(150,140,128,0.55)'; ctx.fillRect(-L + 2, -3, L * 1.6, 1.3);
    ctx.fillStyle = 'rgba(60,34,22,0.7)'; ctx.fillRect(-L * 0.2, -4, 3, 8);
  } else {
    // Barrel: bent and charred, glowing where it tore off the cradle.
    bentBarrel(ctx, [[-L, 2], [-L * 0.1, 0], [L * 0.5, -3], [L, -8]], 3.2);
  }
  if (hot > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'ember', r.kind === 'tube' ? -L : L, r.kind === 'tube' ? 0 : -8, 7, hot * (0.75 + 0.25 * Math.sin(clock * 7 + r.x)));
    if (r.kind !== 'tube') drawGlow(ctx, 'ember', -L, 2, 6, hot * 0.6);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

function bentBarrel(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>, w: number) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0C0A08'; ctx.lineWidth = w + 2.2;
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  ctx.strokeStyle = '#3A4044'; ctx.lineWidth = w;
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  ctx.strokeStyle = 'rgba(170,176,170,0.55)'; ctx.lineWidth = Math.max(0.8, w * 0.3);
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - w * 0.28) : ctx.moveTo(x, y - w * 0.28))); ctx.stroke();
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}

/** Stretched volumetric flipbook fireball for the hero beat (the pit's own sprites: never a flat vector ball). */
function heroBall(ctx: CanvasRenderingContext2D, x: number, y: number, F: number, heat: number, v: number, a: number, sx: number, sy: number) {
  if (a <= 0.02) return;
  spend('fire');
  const t = clamp(heat / 3, 0, 1) * 0.94;
  ctx.globalCompositeOperation = 'source-over';
  drawFireFrame(ctx, v, t, x, y, (F / fireBallR(t)) * 0.92, a, 0, sx, sy, v & 1 ? -1 : 1);
  ctx.globalAlpha = 1;
}
const heroBatch = new FillBatch();
const HERO = { x: BUNKER.x + 4, y: BUNKER.y - 8 } as const;
/**
 * The final beat of a lost position: the magazine goes up in one hero-sized blast (a white flash
 * and a hot ground flare in the first instant), and its fireball climbs out of the pit into a
 * mushroom: a cap of flattened fireballs cooling and wrapped in soot, over a ragged stem of dark
 * billows, drifting downwind. Deterministic in statusTimer; it still towers over the ruin seconds later.
 */
function drawHeroBeat(ctx: CanvasRenderingContext2D, t: number) {
  if (t > 5.4) return;
  const fade = 1 - smoothstep(3.9, 5.4, t), grow = smoothstep(0, 0.35, t), rise = 1 - Math.exp(-t * 0.95);
  const F = 20 + 14 * grow + 3.5 * Math.min(t, 3), capX = HERO.x - 4 * Math.min(t, 3), capY = HERO.y - 24 - 150 * rise;
  const heat = clamp(0.05 + t * 0.78, 0, 2.8);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (t < 1.8) drawLightPool(ctx, HERO.x, HERO.y + 14, 200, (1 - t / 1.8) * 0.85, 0.3);
  ctx.restore();
  // stem: a ragged column of dark billows from the pit up into the cap, fire-lit low down
  const sk = smoothstep(0.1, 0.5, t) * fade;
  if (sk > 0.03) {
    for (let j = 0; j < 7; j++) {
      const tt = (j + 0.5) / 7, wob = Math.sin(j * 2.1 + t * 1.3) * 7 * tt + (hash01(j * 3.3) - 0.5) * 12;
      const px = lerp(HERO.x, capX, tt) + wob, py = lerp(HERO.y - 4, capY + F * 0.55, tt);
      const r = (17 - 7 * tt) * (0.8 + 0.4 * hash01(j * 5.1)) * (0.55 + 0.45 * grow);
      // Rolling flipbook billows (the odd ones a vector puff under them, to keep the draw count down).
      if (j % 2 === 0 && spend('pit')) drawSmokeFrame(ctx, SMOKE.black, j + 1, 0.15 + 0.4 * tt + 0.1 * t, px, py, r * 1.15, 0.94 * sk, (hash01(j * 2.7) - 0.5) * 2 + t * 0.6, tt < 0.4, j & 2 ? -1 : 1);
      else puffInto(heroBatch, SMOKE.black, px, py, r, 0.8 * sk, j * 1.7 + 3, tt < 0.4, 1, true);
    }
    heroBatch.flush(ctx);
    ctx.globalAlpha = 1;
  }
  // the cap: two flanking lobes and a wide crown ball, cooling from white-hot into soot-wrapped orange
  heroBall(ctx, capX - F * 0.95, capY + F * 0.2, F * 0.72, heat + 0.3, 3, fade, 1.25, 0.86);
  heroBall(ctx, capX + F * 0.95, capY + F * 0.16, F * 0.7, heat + 0.4, 6, fade, 1.25, 0.86);
  heroBall(ctx, capX, capY - F * 0.1, F, heat, 1, fade, 1.4, 0.88);
  // roll-under: dark billows curling under the cap's rim, lit from the fire above
  if (sk > 0.03) {
    for (let j = 0; j < 4; j++) {
      const u = (j / 3 - 0.5) * 2;
      const px = capX + u * F * 1.4, py = capY + F * (0.62 + 0.1 * Math.abs(u)), r = F * (0.34 - 0.06 * Math.abs(u));
      if ((j === 1 || j === 2) && spend('pit')) drawSmokeFrame(ctx, SMOKE.black, j + 5, 0.3 + 0.15 * t, px, py, r * 1.2, 0.9 * sk, 0, true, j === 1 ? -1 : 1);
      else puffInto(heroBatch, SMOKE.black, px, py, r, 0.6 * sk, j * 2.9 + 1, false, 1, true);
    }
    heroBatch.flush(ctx);
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (t < 1.5) drawGlow(ctx, 'warm', capX, capY, F * 1.5, 0.5 * (1 - t / 1.5) * fade);
  if (t < 0.24) {
    // white flash: a soft starburst far bigger than any other blast of the run
    const f = (1 - t / 0.24) * (reducedMotion?.matches ? 0.4 : 1), r = 120 + 60 * t;
    ctx.globalAlpha = f; ctx.translate(HERO.x, HERO.y - 20); ctx.rotate(0.3);
    ctx.drawImage(getFlash(), -r, -r, r * 2, r * 2);
  }
  ctx.restore();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
/** Stacked secondary blasts in the pit (ammo cooking off): fireballs rising and charring, newest brightest. */
function drawRuinBlasts(ctx: CanvasRenderingContext2D, t: number) {
  for (let w = 1; w < RUIN_WAVES.length; w++) {
    const age = t - RUIN_WAVES[w]!;
    if (age < 0 || age > 1.1) continue;
    const k = age / 1.1, size = w === 0 ? 1.35 : 1 - w * 0.08;
    const x = BUNKER.x + (hash01(w * 5.5) - 0.5) * 60, y = BUNKER.y - 10;
    const F = 34 * size * (0.55 + 0.6 * smoothstep(0, 0.35, k));
    const cy = y - F * (0.4 + 1.6 * k);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'warm', x, cy, F * 2, (1 - k) * 0.45);
    if (k < 0.16) drawGlow(ctx, 'hot', x, cy, F * 1.5, (1 - k / 0.16) * (reducedMotion?.matches ? 0.35 : 0.8));
    ctx.globalCompositeOperation = 'source-over';
    drawFireball(ctx, x, cy, F, k * 3.2, w * 3 + 1, 1 - smoothstep(0.75, 1, k));
    if (k > 0.3) drawFireball(ctx, x + F * 0.8, cy + F * 0.2, F * 0.5, k * 3.2 + 0.4, w * 3 + 2, (1 - smoothstep(0.7, 1, k)) * smoothstep(0.3, 0.45, k));
  }
}

/** Silhouette of the painted front sandbag stack (logical px): the only part of the plate redrawn over the gun bases and crew. */
const BAG_FRONT: ReadonlyArray<readonly [number, number]> = [
  [66, 401], [70, 394], [80, 388], [92, 381], [104, 377.5], [120, 376.5], [150, 376], [172, 375.5], [190, 375], [201, 376.5], [208, 380],
  [212, 386], [212, 393], [207, 398.5], [192, 401], [165, 403], [135, 404.5], [105, 405], [82, 404.5], [69, 404]
];
let bagPath: Path2D | null = null;
function bagFrontPath(): Path2D {
  if (!bagPath) {
    const p = new Path2D();
    BAG_FRONT.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    bagPath = p;
  }
  return bagPath;
}
/**
 * The front sandbags of a plate, cut once into a small cached canvas masked to the bag silhouette
 * (so whatever was drawn around the bags stays visible: no rectangular seam). Also avoids a
 * per-frame sub-rect draw of the full-size plate JPEG, which makes headless Chrome pin a fresh
 * image copy each frame and stall on a ~600 ms flush every dozen frames.
 */
function platePatch(img: HTMLImageElement, i: number): HTMLCanvasElement {
  const key = `bags:${i}:${img.naturalWidth}`;
  let c = puffCache.get(key);
  if (c) return c;
  const { x: fx, y: fy, w: fw, h: fh } = SANDBAG_OVERLAY;
  const sxk = img.naturalWidth / W, syk = img.naturalHeight / H;
  c = document.createElement('canvas'); c.width = Math.max(1, Math.round(fw * sxk)); c.height = Math.max(1, Math.round(fh * syk));
  const x = c.getContext('2d');
  if (x) {
    x.drawImage(img, fx * sxk, fy * syk, fw * sxk, fh * syk, 0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in';
    x.setTransform(c.width / fw, 0, 0, c.height / fh, -fx * c.width / fw, -fy * c.height / fh);
    x.fill(bagFrontPath());
  }
  puffCache.set(key, c);
  return c;
}

export function drawBunker(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const lost = g.status === 'lost';
  // Damage smoke rises from behind the guns and crew (drawn first), so a defender is never swallowed
  // into a dark blob by the column over a breach, and the muzzle bloom stays clean; torn bags and
  // flames go in front of the bags below.
  const settle = g.status === 'relief' ? smoothstep(0, 2.2, g.statusTimer) : 0, burn = 1 - settle;
  if (!lost) {
    if (g.integrity <= 2 && burn > 0.02) {
      drawSmokeColumn(ctx, SPOT_A.x + 2, SPOT_A.y - 8, 0.43, {
        height: g.integrity <= 1 ? 150 : 95, width: g.integrity <= 1 ? 13 : 9, count: 7, color: g.integrity <= 1 ? SMOKE.black : SMOKE.dark, topColor: SMOKE.grey,
        alpha: (g.integrity <= 1 ? 0.85 : 0.7) * burn, speed: 0.3, drift: 0.4
      }, 'pit');
      ctx.globalAlpha = 1;
    }
    if (g.integrity <= 1 && burn > 0.02) {
      drawSmokeColumn(ctx, SPOT_B.x + 2, SPOT_B.y - 22, 0.83, { height: 210, width: 20, count: 7, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.92 * burn, speed: 0.24, drift: 0.42 }, 'pit');
      ctx.globalAlpha = 1;
    }
    if (settle > 0.02 && g.integrity <= 2) {
      // Smouldering: a thin pale wisp curling off each breach.
      drawSmokeColumn(ctx, SPOT_A.x + 1, SPOT_A.y - 5, 0.37, { height: 70, width: 4.5, count: 4, color: SMOKE.grey, topColor: SMOKE.light, alpha: 0.5 * settle, speed: 0.32, drift: 0.55 }, 'none');
      if (g.integrity <= 1) drawSmokeColumn(ctx, SPOT_B.x + 1, SPOT_B.y - 5, 0.61, { height: 80, width: 5, count: 4, color: SMOKE.grey, topColor: SMOKE.light, alpha: 0.5 * settle, speed: 0.3, drift: 0.6 }, 'none');
      ctx.globalAlpha = 1;
    }
  }
  const sw = g.switchAnim;
  // Mortar tube: sits left of the AA mount, angle follows the actual ballistic solution.
  const sol = g.mortarSolution(g.mortarTargetX);
  const mAng = Math.atan2(sol.vy, sol.vx);
  const mx = MORTAR_ORIGIN.x, my = MORTAR_ORIGIN.y;
  if (!lost) {
    // Tube kick: the round's recoil drives the tube back down its own axis and dips the bipod.
    const mk0 = g.mortarRecoil, kickBack = (mk0 > 0.5 ? 1 : mk0 * 2) * 4.5;
    if (mk0 > 0.05) {
      // Dust slapped off the baseplate by the kick.
      for (let i = 0; i < 2; i++) smokePuff(ctx, 'pit', SMOKE.dust, i + 3, mx - 6 + i * 12 + (1 - mk0) * (i ? 8 : -8), my + 12 - (1 - mk0) * 6, 4 + (1 - mk0) * 7, 0.55 * mk0);
      ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.translate(mx - Math.cos(mAng) * kickBack, my - Math.sin(mAng) * kickBack + mk0 * 2.4); ctx.rotate(mAng);
    const hot = g.mortarHeat.value;
    ctx.fillStyle = mixHeat('#5C5A6E', hot); ctx.strokeStyle = '#1E1B24'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-3, -4.5, 26, 9, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2C2A36'; ctx.fillRect(21, -5.5, 4, 11);
    ctx.fillStyle = COLORS.mortar; ctx.fillRect(8, -4.5, 2.2, 9);
    // Tube blast: white flash, lavender-tinged fire tongue, shock ring.
    if (g.mortarRecoil > 0.12) {
      const mk = clamp((g.mortarRecoil - 0.12) / 0.88, 0, 1);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 'warm', 30, 0, 22 + (1 - mk) * 12, mk);
      drawGlow(ctx, 'hot', 28, 0, 12, mk);
      ctx.globalAlpha = mk;
      ctx.fillStyle = '#FFE6A8';
      ctx.beginPath(); ctx.moveTo(24, -4); ctx.lineTo(36 + mk * 10, -7); ctx.lineTo(44 + mk * 12, 0); ctx.lineTo(36 + mk * 10, 7); ctx.lineTo(24, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFFFF4';
      ctx.beginPath(); ctx.moveTo(24, -2.4); ctx.lineTo(38 + mk * 8, 0); ctx.lineTo(24, 2.4); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `rgba(248,238,220,${mk * 0.85})`;
      ctx.lineWidth = 2.2 * mk + 0.6;
      ctx.beginPath(); ctx.ellipse(29 + (1 - mk) * 10, 0, 4 + (1 - mk) * 4, 10 + (1 - mk) * 12, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.strokeStyle = '#3A3644'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - 8, my + 14); ctx.moveTo(mx + 4, my + 2); ctx.lineTo(mx + 10, my + 14); ctx.stroke();
    // Lingering propellant smoke rolling out of the tube after each round.
    const cd = g.mortarHeat.cooldown;
    if (cd > 0 && g.mortarHeat.lock <= 0) {
      const t = 1 - cd / WEAPONS.mortar.interval;
      const tx = mx + Math.cos(mAng) * 26, ty = my + Math.sin(mAng) * 26;
      for (let i = 0; i < 4; i++) {
        const tt = clamp(t - i * 0.08, 0, 1);
        const r = 5 + tt * 14 + i * 2;
        if (tt > 0) smokePuff(ctx, 'pit', SMOKE.light, i, tx + Math.cos(mAng) * tt * 20 + i * 3, ty + Math.sin(mAng) * tt * 14 - tt * 18 - i * 4, r, 0.7 * (1 - tt));
      }
      ctx.globalAlpha = 1;
    }
  }
  // AA gun: twin barrels on a swivel with alternating recoil.
  // The sim's flash lasts 0.09 s of a 0.21 s cycle; keep a flickering bloom alive through a burst
  // (and briefly after the latest tracer left the barrel) so the gun reads as firing.
  const fresh = clamp(g.muzzleFlash / 0.09, 0, 1);
  let sinceShot = 9;
  for (const sh of g.aaShells) if (sh.alive) sinceShot = Math.min(sinceShot, WEAPONS.aa.life - sh.life);
  const active = !lost && g.status === 'active' && g.weapon === 'aa' && sw < 0.5 && !g.aaHeat.overheated;
  const firingAA = active && (fresh > 0 || (g.lastInput.fireHeld && g.aaHeat.cooldown > 0) || sinceShot < 0.55);
  const flick = reducedMotion?.matches ? 0.5 : 0.5 + 0.5 * Math.sin(clock * 97 + g.nextId * 1.7);
  const mf = Math.max(fresh, firingAA ? (0.55 + 0.3 * flick) * (1 - 0.5 * clamp(sinceShot / 0.55, 0, 1)) : 0);
  // Visual recoil: the sim's kick (1 at a shot, gone in ~0.09 s) stretched by the newest tracer's
  // age, so most frames of a burst catch the barrel thrown back and the cradle rocked up.
  const kickT = firingAA || fresh > 0 ? clamp(1 - sinceShot / 0.15, 0, 1) : 0;
  const kick = reducedMotion?.matches ? g.aaRecoil * 0.5 : Math.max(g.aaRecoil, kickT ** 0.7);
  if (!lost) {
    const topActive = (g.nextId & 1) === 0;
    const recTop = kick * (topActive ? 9 : 2);
    const recBot = kick * (topActive ? 2 : 9);
    const hot = g.aaHeat.value;
    ctx.save(); ctx.translate(PIVOT.x, PIVOT.y + kick * 0.8); ctx.rotate(-g.aimAngle - kick * 0.07); ctx.translate(-kick * 3, 0);
    ctx.fillStyle = mixHeat('#4E5A60', hot); ctx.strokeStyle = '#1C2226'; ctx.lineWidth = 1;
    ctx.fillRect(4 - recTop, -5, 30, 3.4); ctx.strokeRect(4 - recTop, -5, 30, 3.4);
    ctx.fillRect(4 - recBot, 1.6, 30, 3.4); ctx.strokeRect(4 - recBot, 1.6, 30, 3.4);
    ctx.fillStyle = '#2A3236';
    ctx.fillRect(32 - recTop, -5.7, 4.5, 4.8);
    ctx.fillRect(32 - recBot, 0.9, 4.5, 4.8);
    // Barrel heat glow: dull red -> orange -> yellow-white as the gun heats up.
    if (hot > 0.3) {
      const hk = clamp((hot - 0.3) / 0.7, 0, 1);
      const pulse = g.aaHeat.overheated ? 0.75 + 0.25 * Math.sin(clock * 14) : 1;
      const col = hk < 0.45 ? `rgba(220,52,20,${0.55 + hk})` : hk < 0.8 ? 'rgba(255,128,36,0.95)' : 'rgba(255,226,150,1)';
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (0.35 + 0.65 * hk) * pulse;
      ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(16 - recTop, -3.3); ctx.lineTo(35 - recTop, -3.3); ctx.moveTo(16 - recBot, 3.3); ctx.lineTo(35 - recBot, 3.3); ctx.stroke();
      ctx.lineCap = 'butt';
      drawGlow(ctx, hk > 0.8 ? 'gold' : 'ember', 30, 0, 12 + 10 * hk, hk * 0.8 * pulse);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#5E6B70'; ctx.strokeStyle = '#1E2428'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-10, -8, 18, 16, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3B4549'; ctx.fillRect(-14, -3, 6, 10);
    if (mf > 0.02) {
      const fx = 37 - (topActive ? recTop : recBot);
      const fy = topActive ? -3.3 : 3.3;
      // Star bloom, re-rolled for every round (ray lengths, spread, tilt) so a burst flickers instead
      // of stamping one decal: a long forward spike, two forward diagonals and two side spikes, each a
      // sharp wedge with a dark-red rim, an orange body and a white-hot heart (opaque, so it holds
      // against a bright sky), over a soft warm bloom.
      const shot = g.nextId, rr = (i: number) => hash01(shot * 0.917 + i * 3.71);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate((rr(0) - 0.5) * 0.24);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 'warm', 12, 0, 42 + mf * 24, 0.95 * mf);
      drawGlow(ctx, 'hot', 6, 0, 17 + mf * 10, mf);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      const L0 = 44 + mf * 22 + flick * 8, side = 17 + mf * 9;
      const rays: ReadonlyArray<readonly [number, number, number]> = [
        [0, L0, 4.8],
        [0.48 + 0.18 * rr(1), L0 * (0.44 + 0.2 * rr(2)), 3.6], [-(0.48 + 0.18 * rr(3)), L0 * (0.44 + 0.2 * rr(4)), 3.6],
        [1.5 + 0.25 * rr(5), side * (0.8 + 0.4 * rr(6)), 3.2], [-(1.5 + 0.25 * rr(7)), side * (0.8 + 0.4 * rr(8)), 3.2]
      ];
      const star = (kl: number, kw: number, core: number) => {
        ctx.beginPath();
        for (const [a, L, w] of rays) {
          const ca = Math.cos(a), sa = Math.sin(a), ww = w * kw;
          ctx.moveTo(2 * ca - sa * ww, 2 * sa + ca * ww); ctx.lineTo(L * kl * ca, L * kl * sa); ctx.lineTo(2 * ca + sa * ww, 2 * sa - ca * ww); ctx.closePath();
        }
        ctx.moveTo(4 + core, 0); ctx.arc(4, 0, core, 0, TAU);
        ctx.fill();
      };
      // (Opacity stays high through a burst: the star must read in a still, not only at the shot frame.)
      const so = Math.min(1, 0.5 + 0.7 * mf);
      ctx.fillStyle = `rgba(110,24,6,${0.6 * so})`; star(1.08, 1.6, 8 + mf * 3);
      ctx.fillStyle = `rgba(255,124,28,${so})`; star(1, 1, 6.5 + mf * 3);
      ctx.fillStyle = `rgba(255,222,110,${so})`; star(0.74, 0.62, 5 + mf * 2.5);
      ctx.fillStyle = `rgba(255,255,246,${so})`; star(0.46, 0.34, 3.6 + mf * 2);
      // White-hot starburst bloom at the muzzle (soft additive sprite).
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, mf);
      const fr = 15 + mf * 9;
      ctx.drawImage(getFlash(), 4 - fr, -fr, fr * 2, fr * 2);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.restore();
      // the idle barrel keeps a faint afterglow
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 'warm', 37 - (topActive ? recBot : recTop), topActive ? 3.3 : -3.3, 9, 0.35 * mf);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    ctx.restore();
    // pedestal (jolts down under each shot)
    const pj = kick * 0.9;
    ctx.fillStyle = '#3B4549'; ctx.strokeStyle = '#1C2226'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(PIVOT.x - 7, PIVOT.y + 4 + pj); ctx.lineTo(PIVOT.x + 7, PIVOT.y + 4 + pj); ctx.lineTo(PIVOT.x + 10, PIVOT.y + 18); ctx.lineTo(PIVOT.x - 10, PIVOT.y + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Gun smoke curling off the muzzles during a burst.
    if (firingAA || sinceShot < 0.9) {
      const ca = Math.cos(g.aimAngle), sa = Math.sin(g.aimAngle);
      const mxp = PIVOT.x + ca * 38, myp = PIVOT.y - sa * 38;
      const ph = clock * 2.2;
      for (let i = 0; i < 3; i++) {
        const t = fract(ph + i / 3);
        const r = 4 + t * 10;
        smokePuff(ctx, 'pit', SMOKE.light, i, mxp + ca * t * 16 - 4 * t, myp - sa * t * 16 - t * 20, r, 0.42 * (1 - t) * Math.min(1, t * 6));
      }
      ctx.globalAlpha = 1;
    }
  }
  // Crew: the gunner slides between AA mount and mortar; a spotter glasses the field from the
  // left of the pit, standing clear of the left breach. Drawn a touch larger than enemy infantry
  // (~28 px above the bags: the player's own position needs presence), crisp outlines and cyan
  // accents. In the relief both stand up and cheer.
  const gx = lerp(PIVOT.x - 15, mx - 13, sw) - kick * 1.2 * (1 - sw), gy0 = PIVOT.y + 17 - Math.sin(sw * Math.PI) * 3 + kick * 1.1 * (1 - sw);
  if (!lost) {
    // (1.2: about 36 px, so the crew reads at the size of the enemy infantry on the near lanes.)
    const sc = 1.2;
    const cheer = g.status === 'relief';
    const hop = (ph: number) => (cheer ? -Math.abs(Math.sin(clock * 5.2 + ph)) * 3.4 : 0);
    // Spotter (crouches while the mortar is laid, glasses the field otherwise; fists up in the relief)
    const sx = BUNKER.x - 52, sy = BUNKER.y + 3 + (cheer ? -1 : sw * 3) + Math.sin(clock * 1.7) * 0.4 + hop(1.3);
    ctx.save(); ctx.translate(sx, sy); ctx.scale(sc, sc);
    drawCrewman(ctx, cheer ? 3 : sw > 0.5 ? 2 : 1, dusk, cheer ? Math.sin(clock * 10.4 + 1.3) * 2 : 0);
    ctx.restore();
    // Gunner (in the relief he steps back off the gun, helmet off and waved overhead)
    // (Feet a touch lower and back, so at this scale the gunner's hands still find the gun.)
    ctx.save(); ctx.translate(gx - (cheer ? 4 : 3), gy0 + 4 + hop(0)); ctx.scale(sc, sc);
    drawCrewman(ctx, cheer ? 4 : sw > 0.5 ? 2 : 0, dusk, cheer ? Math.sin(clock * 7.6) * 3 : sw > 0.5 ? 0 : Math.sin(g.aimAngle) * 6);
    ctx.restore();
  }
  // Re-draw the front sandbags over the gun bases so the pit has depth: the baked, graded plate's
  // own pixels inside the bag silhouette (plus this frame's live world light), so the patch matches
  // the world exactly; raw plate patches + a re-applied grade only without a baked plate.
  if (!drawPlateClip(ctx, bagFrontPath())) {
    const src = [assets.plateDay, assets.plateDusk];
    const { x: fx, y: fy, w: fw, h: fh } = SANDBAG_OVERLAY;
    const duskOnly = !!assets.plateDusk && dusk >= 0.97; // same blend as drawBackdrop
    for (let i = 0; i < 2; i++) {
      const img = src[i]; if (!img || (i === 0 && duskOnly)) continue;
      const al = i === 0 ? 1 : duskOnly ? 1 : dusk; if (al <= 0.001) continue;
      ctx.globalAlpha = al; ctx.drawImage(platePatch(img, i), fx, fy, fw, fh);
    }
    ctx.globalAlpha = 1;
    regradePlateClip(ctx, bagFrontPath());
  }
  ctx.save(); ctx.clip(bagFrontPath()); drawStatusUnderlay(ctx, g); ctx.restore();
  if (g.status === 'active' && g.integrity === 1) drawAlarmBeacon(ctx);

  // Muzzle light-cast: each round throws a warm pool across the sandbag tops and lights the gunner.
  if (mf > 0.02 && !lost) {
    ctx.globalCompositeOperation = 'lighter';
    const lc = 0.3 + 0.5 * mf;
    drawLightPool(ctx, PIVOT.x + 6, BUNKER.y - 7, 100, 0.7 * lc, 0.3);
    drawGlow(ctx, 'warm', gx + 3, gy0 - 17, 30, 0.5 * lc);
    drawGlow(ctx, 'warm', PIVOT.x + 22, PIVOT.y + 2, 52, 0.45 * lc);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  if (lost) {
    // Burning ruin: stacked secondary blasts, the torn-loose barrel, thrown sandbags and crew,
    // real flames over a fire-lit smoke column, and the fire lighting the sandbags and slope.
    const t = g.statusTimer;
    drawRuin(ctx, g, mx, my);
    ctx.save();
    ctx.beginPath(); ctx.rect(-20, 0, W + 40, BEDROCK_Y); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const emberPulse = 0.78 + 0.22 * Math.sin(clock * 7.5) * Math.sin(clock * 3.1 + 1);
    drawLightPool(ctx, BUNKER.x + 14, BUNKER.y + 14, 170, (0.42 + 0.3 * dusk) * emberPulse, 0.3);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    drawSmokeColumn(ctx, BUNKER.x + 8, BUNKER.y - 30, 0.71, { height: 300, width: 30, count: 8, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.95, speed: 0.2, drift: 0.45, fireLit: true }, 'pit');
    drawSmokeColumn(ctx, BUNKER.x - 38, BUNKER.y - 16, 0.29, { height: 170, width: 16, count: 5, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.8, speed: 0.26, drift: 0.4 }, 'pit');
    const flames: ReadonlyArray<readonly [number, number, number, number]> = [[-46, 4, 26, 44], [-12, -2, 34, 72], [22, 0, 30, 60], [50, 6, 22, 40]];
    flames.forEach(([dx, dy, w, h], i) => drawFlame(ctx, BUNKER.x + dx, BUNKER.y + dy, w, h * (0.88 + 0.12 * Math.sin(clock * 2 + i)), 3.1 + i * 1.37));
    ctx.globalAlpha = 1;
    drawRuinBlasts(ctx, t);
    drawHeroBeat(ctx, t);
    drawEmbers(ctx, BUNKER.x, BUNKER.y - 10, 120, 170, 22, 5.5, 1);
  } else {
    // Damage states. integrity 2: torn, smoking sandbags. integrity 1: the ring is on fire.
    // Once the relief wing arrives the fires die down to smouldering wisps: victory must not look
    // like the position burning. (Their smoke columns were drawn behind the crew above.)
    if (g.integrity <= 2) drawTornBags(ctx, SPOT_A.x, SPOT_A.y, 1.3, dusk);
    if (g.integrity <= 1) {
      drawTornBags(ctx, SPOT_B.x, SPOT_B.y, 4.1, dusk);
      if (burn > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        const fl = 0.8 + 0.2 * Math.sin(clock * 12) * Math.sin(clock * 4.7);
        drawGlow(ctx, 'warm', SPOT_B.x, SPOT_B.y - 12, 40, 0.55 * fl * burn);
        ctx.globalCompositeOperation = 'source-over';
        drawFlame(ctx, SPOT_B.x - 4, SPOT_B.y + 1, 20, 30 * burn, 1.1, burn);
        drawFlame(ctx, SPOT_B.x + 9, SPOT_B.y + 3, 16, 22 * burn, 2.7, burn);
        drawFlame(ctx, SPOT_A.x + 4, SPOT_A.y + 2, 13, 18 * burn, 6.6, burn);
        ctx.globalAlpha = 1;
        drawEmbers(ctx, SPOT_B.x + 4, SPOT_B.y - 8, 30, 90, 8, 2.2, 0.9 * burn);
      }
    }
    if (settle > 0.02 && g.integrity <= 1) { drawEmbers(ctx, SPOT_B.x, SPOT_B.y - 3, 14, 26, 3, 7.7, 0.55 * settle); ctx.globalAlpha = 1; }
  }
  // Hit flash: sandbags blow out white-hot and the pit flares when a round lands.
  if (g.damageVignette > 0.02) {
    const dv = g.damageVignette * (reducedMotion?.matches ? 0.45 : 1);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'white', BUNKER.x + 4, BUNKER.y - 2, 86, dv * 0.75, 0.32);
    drawGlow(ctx, 'hot', BUNKER.x + 6, BUNKER.y - 10, 70 + (1 - dv) * 40, dv * 0.9);
    drawGlow(ctx, 'red', BUNKER.x + 6, BUNKER.y - 4, 110, dv * 0.55);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
}

// ---- Critical state: the alarm beacon ---------------------------------------------------------
// On the last sandbag a red rotating beacon on the left end of the pit sweeps its beam across the
// knoll (and flashes when it faces the camera): danger read in the world, quiet enough never to
// compete with a telegraph. The beam is one baked additive wedge.
const BEACON = { x: 70, y: 382 } as const;
function beamSprite(): HTMLCanvasElement {
  let c = puffCache.get('beacon:beam');
  if (c) return c;
  c = document.createElement('canvas'); c.width = 128; c.height = 40;
  const x = c.getContext('2d');
  if (x) {
    for (const [w, a] of [[1, 0.3], [0.62, 0.36], [0.3, 0.5]] as const) {
      const gr = x.createLinearGradient(0, 0, 128, 0);
      gr.addColorStop(0, `rgba(255,70,52,${a})`); gr.addColorStop(0.55, `rgba(255,52,40,${a * 0.45})`); gr.addColorStop(1, 'rgba(255,40,30,0)');
      x.fillStyle = gr;
      x.beginPath(); x.moveTo(0, 20 - 1.5 * w); x.lineTo(128, 20 - 19 * w); x.lineTo(128, 20 + 19 * w); x.lineTo(0, 20 + 1.5 * w); x.closePath(); x.fill();
    }
  }
  puffCache.set('beacon:beam', c);
  return c;
}
function drawAlarmBeacon(ctx: CanvasRenderingContext2D) {
  const th = clock * 3.4, c = Math.cos(th), face = Math.sin(th), ac = Math.abs(c);
  const calm = reducedMotion?.matches ? 0.5 : 1;
  ctx.save();
  // post and lamp housing
  ctx.fillStyle = '#26221E'; ctx.strokeStyle = '#0E0B09'; ctx.lineWidth = 1;
  ctx.fillRect(BEACON.x - 1.1, BEACON.y + 3, 2.2, 11);
  ctx.beginPath(); ctx.roundRect(BEACON.x - 3.6, BEACON.y + 2, 7.2, 2.6, 0.8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = face > 0.3 ? '#FF5A44' : '#C42222';
  ctx.beginPath(); ctx.moveTo(BEACON.x - 3, BEACON.y + 2); ctx.lineTo(BEACON.x - 3, BEACON.y - 1.5); ctx.arc(BEACON.x, BEACON.y - 1.5, 3, Math.PI, TAU); ctx.lineTo(BEACON.x + 3, BEACON.y + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,236,220,0.85)'; ctx.fillRect(BEACON.x - 1.6, BEACON.y - 3, 1, 3);
  // the sweeping beam (pointing left or right as it turns, slightly down onto the knoll)
  ctx.globalCompositeOperation = 'lighter';
  const L = 110 + 110 * ac, hh = 32 * (0.65 + 0.35 * ac);
  ctx.globalAlpha = 0.6 * (0.6 + 0.4 * ac) * calm;
  ctx.translate(BEACON.x, BEACON.y - 1);
  ctx.rotate(c >= 0 ? 0.1 : Math.PI - 0.1);
  ctx.drawImage(beamSprite(), 0, -hh / 2, L, hh);
  ctx.restore();
  // lamp glow, flaring when the beam faces the camera
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'red', BEACON.x, BEACON.y - 1, 10 + 10 * Math.max(0, face), (0.45 + 0.55 * Math.max(0, face)) * calm);
  ctx.restore();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

/**
 * Hostile telegraph anchors of this frame: every threat position, the tag zone above ground threats,
 * and points along the telegraph each one draws (an aiming tank's muzzle ring and predicted shell
 * lob, a banzai charge lane to the gun, an inbound round's line to the pit), every ~16 px.
 */
const anchors: number[] = [];
const SHELL_AIM = { x: BUNKER.x + 6, y: BUNKER.y - 4 } as const, SHELL_V = 210, SHELL_G = 70; // mirrors the tank-aim telegraph
function threatAnchors(g: Game) {
  anchors.length = 0;
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.min(40, Math.ceil(d / 16));
    for (let i = 1; i < n; i++) anchors.push(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
  };
  for (const t of g.nextThreats()) {
    anchors.push(t.x, t.y);
    if (t.kind === 'tank' || t.kind === 'banzai' || t.kind === 'commando') anchors.push(t.x, t.y - 30);
    if (t.kind === 'tank') {
      const tk = g.tanks.find(o => o.id === t.id);
      const ang = tk ? tk.barrel : Math.PI + 0.3;
      const mx = t.x + UNITS.tankBarrelOffset.x + Math.cos(ang) * UNITS.tankBarrelLen, my = t.y + UNITS.tankBarrelOffset.y + Math.sin(ang) * UNITS.tankBarrelLen;
      anchors.push(mx, my);
      const T = Math.max(0.25, Math.hypot(SHELL_AIM.x - mx, SHELL_AIM.y - my) / SHELL_V);
      const vx = (SHELL_AIM.x - mx) / T, vy = (SHELL_AIM.y - my - 0.5 * SHELL_G * T * T) / T, n = Math.min(40, Math.ceil(Math.abs(SHELL_AIM.x - mx) / 16));
      for (let i = 1; i < n; i++) { const q = T * i / n; anchors.push(mx + vx * q, my + vy * q + 0.5 * SHELL_G * q * q); }
    } else if (t.kind === 'banzai') {
      for (let x = t.x - 16; x > BUNKER.x + 50; x -= 16) anchors.push(x, groundAt(x) - 8);
    } else if (t.kind === 'shell' || t.kind === 'missile' || t.kind === 'rocket' || t.kind === 'gunship' || t.kind === 'jet') {
      line(t.x, t.y, SHELL_AIM.x, SHELL_AIM.y);
    }
  }
}
/** Distance from a point to the nearest hostile telegraph anchor (Infinity when none). */
function anchorDist(x: number, y: number) {
  let best = Infinity;
  for (let i = 0; i < anchors.length; i += 2) best = Math.min(best, Math.hypot(anchors[i]! - x, anchors[i + 1]! - y));
  return best;
}
/** True while the mortar reticle sits within ~50 px of a hostile telegraph (drawCursor then shows only a pip). */
let reticleQuiet = false;
const QUIET_R = 50;

/**
 * The player's own mortar preview, in the friendly cyan language: a thin dotted arc, a cyan landing
 * ellipse and corner brackets on targets in the blast. Deliberately quiet (drawn under the enemy
 * telegraphs, which come after), and it gets out of the way of hostile telegraphs entirely: the arc
 * is cut wherever it would cross one, and when the landing zone sits within ~50 px of a threat
 * (an aiming tank's muzzle ring, a banzai lane, an inbound round) the ellipse, stun ring and
 * brackets are hidden, leaving a minimal cyan pip, so the threat is the only thing read there.
 */
export function drawAimAids(ctx: CanvasRenderingContext2D, g: Game) {
  reticleQuiet = false;
  if (g.status !== 'active' || g.weapon !== 'mortar') return;
  const s = g.mortarSolution(g.mortarTargetX), gy = groundAt(g.mortarTargetX), tx = g.mortarTargetX;
  threatAnchors(g);
  const m = g.lastInput.mouse;
  reticleQuiet = anchorDist(m.x, m.y) < QUIET_R;
  // Dotted arc, cut where it crosses a hostile telegraph, and starting ~36 px out from the tube so
  // the pit itself stays clear of aim aids.
  const clear = new Path2D();
  let prev: { x: number; y: number; n: boolean } | null = null;
  for (let i = 0; i <= 28; i++) {
    const t = s.t * i / 28, x = s.x0 + s.vx * t, y = s.y0 + s.vy * t + 0.5 * WEAPONS.mortar.gravity * t * t;
    const n = anchorDist(x, y) < 15 || Math.hypot(x - s.x0, y - s.y0) < 36;
    if (prev && !prev.n && !n) { clear.moveTo(prev.x, prev.y); clear.lineTo(x, y); }
    prev = { x, y, n };
  }
  const hideZone = anchorDist(tx, gy - 8) < QUIET_R;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Dotted arc: dark pips under cyan pips, marching toward the impact point.
  ctx.setLineDash([0.1, 8]); ctx.lineDashOffset = -clock * 22;
  ctx.strokeStyle = 'rgba(4,18,24,0.55)'; ctx.lineWidth = 3.2; ctx.stroke(clear);
  ctx.strokeStyle = 'rgba(127,227,240,0.9)'; ctx.lineWidth = 1.6; ctx.stroke(clear);
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
  if (hideZone) {
    // Minimal landing pip only (a hostile telegraph owns this spot).
    ctx.fillStyle = 'rgba(4,18,24,0.7)'; ctx.beginPath(); ctx.ellipse(tx, gy, 3.6, 2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = COLORS.friendly; ctx.beginPath(); ctx.ellipse(tx, gy, 2.2, 1.1, 0, 0, TAU); ctx.fill();
    ctx.restore();
    return;
  }
  // Landing zone: cyan lethal ellipse over a dark underlay, a faint stun ring, a centre pip.
  const pulse = 0.5 + 0.5 * Math.sin(clock * 6);
  const lo = WEAPONS.mortar.lethalOuter, so = WEAPONS.mortar.stunOuter;
  ctx.strokeStyle = 'rgba(4,18,24,0.5)'; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.ellipse(tx, gy, lo, lo * 0.18, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = COLORS.friendly; ctx.globalAlpha = 0.7 + 0.25 * pulse; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.ellipse(tx, gy, lo, lo * 0.18, 0, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 0.3; ctx.lineWidth = 1.2; ctx.setLineDash([5, 6]);
  ctx.beginPath(); ctx.ellipse(tx, gy, so, so * 0.18, 0, 0, TAU); ctx.stroke();
  ctx.setLineDash([]); ctx.globalAlpha = 0.85;
  ctx.fillStyle = 'rgba(4,18,24,0.6)'; ctx.beginPath(); ctx.ellipse(tx, gy, 4.2, 1.9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = COLORS.friendly; ctx.beginPath(); ctx.ellipse(tx, gy, 2.6, 1.1, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  // Corner brackets on targets inside the blast zone (lethal: bright, stun: dim), one path per tone.
  const under = new Path2D(), lethalP = new Path2D(), stunP = new Path2D();
  const bracket = (ux: number, uy: number, rw: number, rh: number, lethal: boolean) => {
    for (const p of [under, lethal ? lethalP : stunP]) {
      p.moveTo(ux - rw, uy - rh + 5); p.lineTo(ux - rw, uy - rh); p.lineTo(ux - rw + 5, uy - rh);
      p.moveTo(ux + rw - 5, uy - rh); p.lineTo(ux + rw, uy - rh); p.lineTo(ux + rw, uy - rh + 5);
      p.moveTo(ux - rw, uy + rh - 5); p.lineTo(ux - rw, uy + rh); p.lineTo(ux - rw + 5, uy + rh);
      p.moveTo(ux + rw - 5, uy + rh); p.lineTo(ux + rw, uy + rh); p.lineTo(ux + rw, uy + rh - 5);
    }
  };
  let any = false;
  for (const t of g.tanks) {
    if (!t.alive || t.state === 'descending' || t.state === 'hardFall') continue;
    const dist = Math.abs(t.x - tx);
    // (Far-lane hulls are drawn ~0.9x: the bracket follows the lane scale.)
    const ls = 1 + clamp(t.y - (GROUND_Y - UNITS.tankH), -12, 8) * 0.01;
    if (dist <= so) { bracket(t.x, t.y - 4 * ls, 34 * ls, 21 * ls, dist <= lo); any = true; }
  }
  for (const tr of g.troopers) {
    if (!tr.alive || tr.state === 'falling' || tr.state === 'parachute' || tr.state === 'hardFall') continue;
    const dist = Math.abs(tr.x - tx);
    // (Sized for the 1.15x infantry; scaled with the soldier's depth lane.)
    const ds = 1 + tr.depth * 0.012;
    if (dist <= so) { bracket(tr.x, tr.y - 4 * ds + tr.depth * 0.4, 14 * ds, 16.5 * ds, dist <= lo); any = true; }
  }
  if (any) {
    const bp = 0.55 + 0.45 * Math.sin(clock * 12);
    ctx.strokeStyle = 'rgba(4,18,24,0.6)'; ctx.lineWidth = 3; ctx.stroke(under);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = `rgba(200,250,255,${0.7 + 0.3 * bp})`; ctx.stroke(lethalP);
    ctx.strokeStyle = `rgba(127,227,240,${0.4 + 0.3 * bp})`; ctx.stroke(stunP);
  }
  ctx.restore();
}

/**
 * Player crosshair: about 31 logical px across (~46 px in a 1440 capture), every stroke laid over a
 * solid dark outline so it holds over smoke, fire and bright sky; heat arc just outside it.
 */
export function drawCursor(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status !== 'active') return;
  const m = g.lastInput.mouse;
  if (!g.lastInput.focused) return;
  ctx.save(); ctx.translate(m.x, m.y);
  ctx.lineCap = 'round';
  const aa = g.weapon === 'aa';
  // Friendly language: both reticles are cyan (the mortar's is told apart by its shape and kept thin).
  const col = COLORS.friendly;
  const heat = aa ? g.aaHeat : g.mortarHeat;
  if (!aa && reticleQuiet) {
    // On top of a hostile telegraph: only a small cyan pip, so the threat marker stays clean.
    ctx.fillStyle = 'rgba(6,10,12,0.88)'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, TAU); ctx.fill();
    ctx.fillStyle = heat.overheated ? COLORS.heatHot : col; ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill();
    ctx.restore();
    return;
  }
  ctx.strokeStyle = 'rgba(6,10,12,0.88)'; ctx.lineWidth = aa ? 4.6 : 3.6; reticle(ctx, aa);
  ctx.strokeStyle = heat.overheated ? COLORS.heatHot : col; ctx.lineWidth = aa ? 2.1 : 1.5; reticle(ctx, aa);
  threatTick(ctx, g, m.x, m.y, aa ? 10.5 : 11);
  // centre pip
  ctx.fillStyle = 'rgba(6,10,12,0.88)'; ctx.beginPath(); ctx.arc(0, 0, 2.3, 0, TAU); ctx.fill();
  ctx.fillStyle = heat.overheated ? COLORS.heatHot : col; ctx.beginPath(); ctx.arc(0, 0, 1.2, 0, TAU); ctx.fill();
  // heat arc around the reticle
  if (heat.value > 0.02) {
    const end = -Math.PI / 2 + TAU * clamp(heat.value, 0, 1);
    ctx.strokeStyle = 'rgba(6,10,12,0.8)'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.arc(0, 0, 19.5, -Math.PI / 2, end); ctx.stroke();
    ctx.strokeStyle = heat.value > 0.85 ? COLORS.heatHot : heat.value > 0.65 ? COLORS.warning : 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, 19.5, -Math.PI / 2, end); ctx.stroke();
  }
  if (g.hitMarker > 0) {
    const hm = clamp(g.hitMarker / 0.11, 0, 1);
    ctx.globalAlpha = hm;
    const marks = () => { ctx.beginPath(); for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { ctx.moveTo(dx * 7, dy * 7); ctx.lineTo(dx * 14, dy * 14); } ctx.stroke(); };
    ctx.strokeStyle = 'rgba(6,10,12,0.85)'; ctx.lineWidth = 4.2; marks();
    ctx.strokeStyle = g.hitMarkerColor; ctx.lineWidth = 2.2; marks();
    ctx.globalAlpha = 1;
  }
  ctx.lineCap = 'butt';
  ctx.restore();
}

/**
 * The next attack on the pit, merged into the crosshair: the stretch of the ring facing it lights up
 * with a short pointer out of it, red when it lands within ~2 s, orange within ~4 s, amber after.
 * Hidden once the cursor is already on the threat (within ~110 px).
 */
function threatTick(ctx: CanvasRenderingContext2D, g: Game, mx: number, my: number, ring: number) {
  const th = g.nextThreats()[0];
  if (!th) return;
  const dx = th.x - mx, dy = th.y - my, d = Math.hypot(dx, dy);
  if (d < 110) return;
  const ang = Math.atan2(dy, dx);
  const urgent = th.eta < 2, col = urgent ? '#FF3B2E' : th.eta < 4 ? '#FF8A1E' : '#FFC23A';
  const pulse = urgent && !reducedMotion?.matches ? 0.75 + 0.25 * Math.sin(clock * 14) : 1;
  ctx.save();
  ctx.rotate(ang);
  const tip = ring + 9, half = 4.6;
  const wedge = () => { ctx.beginPath(); ctx.moveTo(ring + 0.5, -half); ctx.lineTo(tip, 0); ctx.lineTo(ring + 0.5, half); ctx.closePath(); };
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(6,10,12,0.9)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, ring, -0.78, 0.78); ctx.stroke();
  wedge(); ctx.lineWidth = 2.6; ctx.stroke();
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = col; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, ring, -0.74, 0.74); ctx.stroke();
  ctx.fillStyle = col; wedge(); ctx.fill();
  ctx.restore();
}

export function reticle(ctx: CanvasRenderingContext2D, aa: boolean) {
  ctx.beginPath();
  if (aa) { ctx.arc(0, 0, 10.5, 0, TAU); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { ctx.moveTo(dx * 6, dy * 6); ctx.lineTo(dx * 15.5, dy * 15.5); } }
  else { ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.moveTo(0, -15); ctx.lineTo(0, 5); ctx.moveTo(-8, -8); ctx.lineTo(0, 0); ctx.lineTo(8, -8); ctx.moveTo(11, 0); ctx.arc(0, 0, 11, 0, TAU); }
  ctx.stroke();
}
