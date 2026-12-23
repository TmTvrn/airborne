// Craters and scorch marks, baked into a few layers bucketed by expiry.
import { clamp } from '../../collision.js';
import { groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import type { Decal } from '../../types.js';
import { duskAmount, hash01, sootHalo, sootStain } from '../common.js';
import { TAU } from '../hud/theme.js';
import { devGeom, type DevGeom } from './device.js';
import { wreckKind } from './wrecks.js';

/** The sim's decal lifetime in seconds. */
const MARK_LIFE = 30;

/** Irregular filled ellipse (optionally only its upper half) for organic ground marks. */
function blob(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, seed: number, jag: number, color: string, upper = false) {
  ctx.fillStyle = color;
  ctx.beginPath();
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = upper ? Math.PI + (i / n) * Math.PI : (i / n) * TAU;
    const j = 1 + (hash01(seed * 3.1 + (i % n) * 1.93) - 0.5) * 2 * jag;
    const px = cx + Math.cos(t) * rx * j, py = cy + Math.sin(t) * ry * j;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  if (upper) ctx.quadraticCurveTo(cx, cy + ry * 0.35, cx - rx, cy);
  ctx.closePath(); ctx.fill();
}

/** Sand slumps back into a crater in two steps (at these ages, in seconds); each step is an incremental overlay. */
const SLUMP_AGES = [6, 13] as const;

const slumpSteps = (age: number) => (age >= SLUMP_AGES[1] ? 2 : age >= SLUMP_AGES[0] ? 1 : 0);

// Ground-mark palette, day -> dusk (the dusk plate's sand is a darker rose-umber).
const MARK_DAY = { berm: [168, 122, 72], lit: [217, 174, 116], wall: [82, 54, 36], lip: [242, 210, 158] } as const;

const MARK_DUSK = { berm: [122, 72, 60], lit: [160, 104, 86], wall: [62, 36, 32], lip: [190, 128, 104] } as const;

let markCol = { berm: '', lit: '', wall: '', lip: '' };

function setMarkPalette(dusk: number) {
  const mix = (k: keyof typeof MARK_DAY) => { const a = MARK_DAY[k], b = MARK_DUSK[k]; return `rgb(${Math.round(a[0] + (b[0] - a[0]) * dusk)},${Math.round(a[1] + (b[1] - a[1]) * dusk)},${Math.round(a[2] + (b[2] - a[2]) * dusk)})`; };
  markCol = { berm: mix('berm'), lit: mix('lit'), wall: mix('wall'), lip: mix('lip') };
}

/** Soft scorch burn centred at (x, y) (in the mark's local frame): brown halo, sooty heart, short streaks. */
function scorchBurn(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, s: number, fade: number) {
  sootStain(ctx, x, y, r * 2.3, r * 0.56, 0.7 * fade, 'burn');
  sootStain(ctx, x + (hash01(s * 2.3) - 0.5) * r * 0.3, y - r * 0.02, r * 1.15, r * 0.3, 0.62 * fade, 'soot');
  // A few short, irregular soot streaks thrown out along the ground (tapered, faint).
  ctx.globalAlpha = 0.3 * fade;
  ctx.fillStyle = 'rgb(44,28,18)';
  ctx.beginPath();
  const n = 5 + Math.floor(hash01(s * 7.9) * 3);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + (hash01(s + i * 1.7) - 0.5) * 0.7, ca = Math.cos(ang), sa = Math.sin(ang);
    const r0 = r * 0.55, r1 = r * (1 + 0.7 * hash01(s + i * 2.9)), w = r * (0.05 + 0.05 * hash01(s + i * 3.1));
    const ax = x + ca * r0 * 1.15, ay = y + sa * r0 * 0.27, bx = x + ca * r1 * 1.15, by = y + sa * r1 * 0.27;
    ctx.moveTo(ax - sa * w, ay + ca * w * 0.3); ctx.quadraticCurveTo((ax + bx) / 2 + sa * w * 0.5, (ay + by) / 2, bx, by); ctx.lineTo(ax + sa * w, ay - ca * w * 0.3); ctx.closePath();
  }
  ctx.fill();
  ctx.globalAlpha = fade;
}

/** A crater's shape, all derived from its seed so a run of hits never reads as a row of identical ovals. */
function craterShape(d: Decal) {
  const s = d.seed;
  const size = 0.72 + 0.62 * hash01(s * 1.37), slope = Math.atan2(groundAt(d.x + 8) - groundAt(d.x - 8), 16);
  const radius = d.r * size;
  return {
    radius, slope,
    aspect: 0.78 + 0.5 * hash01(s * 2.11),
    tilt: slope * 0.85 + (hash01(s * 3.3) - 0.5) * 0.14,
    offset: (hash01(s * 4.4) - 0.5) * radius * 0.36,
    jag: 0.12 + 0.16 * hash01(s * 5.9),
    /** < 0.4 deep hole, < 0.72 shallow scoop, otherwise a scorched scar. */
    type: hash01(s * 11.7)
  };
}
type CraterShape = ReturnType<typeof craterShape>;

/** Soft brown blast stain around the crater, sootier near the hole. */
function craterStain(ctx: CanvasRenderingContext2D, s: number, { radius, aspect, offset }: CraterShape) {
  sootStain(ctx, offset * 0.5, 0, radius * (2.1 + 0.8 * hash01(s * 7.7)), radius * 0.62 * aspect, 0.6, 'burn');
  sootStain(ctx, offset * 0.6, 0, radius * 1.3, radius * 0.36 * aspect, 0.32, 'soot');
}

/** The raised rim, with sand thrown downhill in a ragged spray. */
function craterBerm(ctx: CanvasRenderingContext2D, s: number, { radius, aspect, jag, slope }: CraterShape) {
  const side = slope > 0.05 ? 1 : slope < -0.05 ? -1 : hash01(s * 6.6) < 0.5 ? -1 : 1;
  ctx.globalAlpha = 1;
  blob(ctx, side * radius * 0.12, -radius * 0.08, radius * (1.28 + 0.2 * hash01(s * 8.1)), radius * 0.44 * aspect, s, jag, markCol.berm);
  ctx.globalAlpha = 0.8;
  blob(ctx, side * radius * 0.08, -radius * 0.16, radius * 1.12, radius * 0.3 * aspect, s + 2, jag * 0.9, markCol.lit, true);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = markCol.berm;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a0 = (hash01(s + i * 2.9) - 0.5) * 0.9, len = radius * (1.5 + 1.1 * hash01(s + i * 3.7)), w = radius * (0.08 + 0.08 * hash01(s + i * 4.3));
    const ex = side * Math.cos(a0) * len, ey = Math.sin(a0) * len * 0.22 * aspect;
    ctx.moveTo(side * radius * 0.8, -w); ctx.quadraticCurveTo(ex * 0.7, ey - w * 2, ex, ey); ctx.quadraticCurveTo(ex * 0.7, ey + w, side * radius * 0.8, w);
  }
  ctx.fill();
}

/** The hole itself. Sand slumps back in as the crater ages, so an old barrage fades into ragged scars. */
function craterBowl(ctx: CanvasRenderingContext2D, s: number, { radius, aspect, offset, jag, slope, type }: CraterShape, slump: number) {
  const side = slope > 0.05 ? 1 : slope < -0.05 ? -1 : hash01(s * 6.6) < 0.5 ? -1 : 1;
  const settle = slump * 0.5, bowlAlpha = 1 - 0.62 * settle;
  if (type < 0.72) {
    const deep = type < 0.4, width = deep ? 0.92 : 0.66;
    ctx.globalAlpha = bowlAlpha;
    blob(ctx, offset, -radius * 0.03, radius * (width + 0.16 * hash01(s * 9.2)), radius * (deep ? 0.25 : 0.18) * aspect, s + 4, jag * 0.8, '#24170F');
    blob(ctx, offset, -radius * 0.1, radius * width * 0.84, radius * 0.14 * aspect, s + 6, 0.1, markCol.wall, true);
    ctx.globalAlpha = bowlAlpha * 0.8;
    if (deep) blob(ctx, offset + radius * 0.1, -radius * 0.02, radius * 0.52, radius * 0.12 * aspect, s + 8, 0.1, '#0E0907');
    if (settle < 0.6) {
      ctx.globalAlpha = 0.3 * (1 - settle);
      ctx.strokeStyle = markCol.lip; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.ellipse(offset, -radius * 0.02, radius * width, radius * 0.27 * aspect, 0, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
    }
  } else {
    // Scorched scar: a soft burn with a shallow scoop, no bowl.
    scorchBurn(ctx, offset, 0, radius * 0.8, s + 3, bowlAlpha);
    ctx.globalAlpha = bowlAlpha * 0.45;
    blob(ctx, offset, -radius * 0.04, radius * 0.55, radius * 0.1 * aspect, s + 4, 0.12, markCol.wall);
  }
  // Thrown clods: sand-dark (not black), so a run of craters reads as churned ground, not noise.
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = markCol.wall;
  const clods = 3 + Math.floor(hash01(s * 10.3) * 5);
  for (let i = 0; i < clods; i++) {
    const ang = hash01(s + i * 1.7) * TAU, dist = radius * (1.3 + hash01(s + i * 2.3) * 1.4), size = 1 + hash01(s + i * 4.1) * 2.4;
    ctx.fillRect(Math.cos(ang) * dist - size / 2 + side * radius * 0.2, Math.sin(ang) * dist * 0.28 * aspect - size / 2, size, size * 0.75);
  }
}

/** Craters render in passes (0 stain, 1 berm, 2 bowl) so overlapping impacts merge into one trench. */
function drawGroundMark(ctx: CanvasRenderingContext2D, d: Decal, pass = 2, slump = 0) {
  ctx.save();
  ctx.translate(d.x, d.y + 1);
  if (d.kind === 'crater') {
    const shape = craterShape(d);
    ctx.rotate(shape.tilt);
    if (pass === 0) craterStain(ctx, d.seed, shape);
    else if (pass === 1) craterBerm(ctx, d.seed, shape);
    else craterBowl(ctx, d.seed, shape, slump);
  } else if (d.kind === 'scorch') {
    scorchBurn(ctx, 0, 0, d.r, d.seed, 1);
  } else {
    // Wreck bed: the wide soot stain the hulk sits in.
    sootHalo(ctx, 0, 0, d.r * (wreckKind(d.r) === 'transport' ? 2.6 : 2.2), d.r * 0.42, 1.2);
  }
  ctx.restore();
}

/**
 * Incremental "sand slumps back in" step for a crater already baked into its layer: the berm colour
 * washed over the bowl lightens it toward a settled scar without re-rendering the layer.
 */
function slumpMark(ctx: CanvasRenderingContext2D, d: Decal) {
  if (d.kind !== 'crater') return;
  const { radius, aspect, offset, jag, tilt, type } = craterShape(d);
  const width = type < 0.4 ? 0.92 : type < 0.72 ? 0.66 : 0.9;
  ctx.save();
  ctx.translate(d.x, d.y + 1);
  ctx.rotate(tilt);
  ctx.globalAlpha = 0.34;
  blob(ctx, offset, -radius * 0.04, radius * (width + 0.12), radius * 0.27 * aspect, d.seed + 4, jag * 0.8, markCol.berm);
  ctx.globalAlpha = 0.18;
  blob(ctx, offset, -radius * 0.1, radius * width * 0.8, radius * 0.13 * aspect, d.seed + 6, 0.1, markCol.lit, true);
  ctx.restore();
}

// Static marks (craters, scorch, soot beds) are baked into a few cached layers, one per expiry
// bucket ("generation"). A new mark is drawn incrementally into its bucket's layer, sand slumping
// back into a crater is an incremental overlay, and a whole generation fades out as one draw
// (globalAlpha), so the field carries 60+ scars for a handful of drawImages and no full
// re-render per frame. Marks linger up to GEN_SPAN s past their sim life and fade gracefully as a
// group instead of popping when the decal cap evicts them. Full rebuilds happen only on a time
// jump (QA stepping, restart), a status change or a dusk-palette step.
const MARKS = { x0: -40, y0: 330, w: 1040, h: 176 } as const;

const GEN_SPAN = 15, GEN_FADE = 5, GEN_MAX = 4;

/** One mark layer; (x0, y0)-(x1, y1) bounds what was baked into it (logical px), so its blit covers only that. */
interface MarkGen { slot: number; c: HTMLCanvasElement; bucket: number; expiry: number; x0: number; y0: number; x1: number; y1: number; }

function growGen(gen: MarkGen, d: Decal) {
  const ex = d.r * 4.4 + 3, up = d.r * 1.2 + 3, dn = d.r * 0.9 + 3;
  gen.x0 = Math.min(gen.x0, d.x - ex); gen.x1 = Math.max(gen.x1, d.x + ex);
  gen.y0 = Math.min(gen.y0, d.y - up); gen.y1 = Math.max(gen.y1, d.y + dn);
}

interface MarkInfo { gen: MarkGen; born: number; expiry: number; r: number; slump: number; }

let gens: MarkGen[] = [];

let markInfo = new WeakMap<Decal, MarkInfo>();

/** What the layers were last rebuilt for: any change (or a time jump) repaints them. */
const baked = { lost: false, dusk: -1, sx: 0, sy: 0, time: -1e9 };
/** One reusable canvas per layer slot. */
const layerCanvases: HTMLCanvasElement[] = [];

export function resetMarkCache() { layerCanvases.length = 0; gens = []; markInfo = new WeakMap(); baked.dusk = -1; }

/** Monotonic sim time (elapsed freezes once the mission ends; statusTimer runs on). */
const markClock = (g: Game) => g.elapsed + (g.status === 'active' ? 0 : g.statusTimer);

/** Age of a mark in seconds (tracked from first sight; falls back to the sim's default life). */
export function markAge(g: Game, d: Decal) { const m = markInfo.get(d); return m ? markClock(g) - m.born : MARK_LIFE - d.life; }

/** Device scale the mark layers are baked at (so they blit pixel-aligned; see the plate bake). */
const markScale = { sx: 1, sy: 1 };

function genCanvas(slot: number): HTMLCanvasElement {
  const c = layerCanvases[slot] ??= document.createElement('canvas');
  const w = Math.ceil(MARKS.w * markScale.sx), h = Math.ceil(MARKS.h * markScale.sy);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c;
}

function clearLayer(c: HTMLCanvasElement) {
  const x = c.getContext('2d');
  if (x) { x.restore(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); }
}

function genCtx(gen: MarkGen) {
  const x = gen.c.getContext('2d');
  if (x) {
    x.restore(); x.save(); // (drops the previous bake's clip; a no-op the first time)
    x.setTransform(markScale.sx, 0, 0, markScale.sy, -MARKS.x0 * markScale.sx, -MARKS.y0 * markScale.sy);
    // Ground marks stay on the ground: nothing is painted more than a few px below the ground line.
    x.clip(markClip());
  }
  return x;
}

let markClipPath: Path2D | null = null;

function markClip(): Path2D {
  if (!markClipPath) {
    const p = new Path2D();
    p.moveTo(MARKS.x0, MARKS.y0); p.lineTo(MARKS.x0 + MARKS.w, MARKS.y0);
    for (let x = MARKS.x0 + MARKS.w; x >= MARKS.x0; x -= 6) p.lineTo(x, groundAt(x) + 4);
    p.closePath();
    markClipPath = p;
  }
  return markClipPath;
}

function genFor(bucket: number, expiry: number): MarkGen {
  let gen = gens.find(q => q.bucket === bucket);
  if (!gen && gens.length >= GEN_MAX) {
    // Out of layers: fold into the generation with the nearest expiry bucket.
    gen = gens.reduce((a, b) => (Math.abs(b.bucket - bucket) < Math.abs(a.bucket - bucket) ? b : a));
  }
  if (!gen) {
    let slot = 0;
    while (gens.some(q => q.slot === slot)) slot++;
    gen = { slot, c: genCanvas(slot), bucket, expiry, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    clearLayer(gen.c);
    gens.push(gen);
    gens.sort((a, b) => a.bucket - b.bucket);
  }
  gen.expiry = Math.max(gen.expiry, expiry);
  return gen;
}

const markVisible = (g: Game, d: Decal) => !(g.status === 'lost' && d.kind === 'scorch' && d.r > 30);

/** Bakes one mark (all passes) into its generation layer. */
function appendMark(g: Game, d: Decal, now: number, born: number) {
  const expiry = now + d.life, gen = genFor(Math.floor(expiry / GEN_SPAN), expiry);
  const slump = slumpSteps(now - born);
  markInfo.set(d, { gen, born, expiry, r: d.r, slump });
  if (!markVisible(g, d)) return;
  growGen(gen, d);
  const x = genCtx(gen);
  if (!x) return;
  if (d.kind === 'crater') { drawGroundMark(x, d, 0); drawGroundMark(x, d, 1); }
  drawGroundMark(x, d, 2, slump);
  x.globalAlpha = 1;
}

function rebuildMarks(g: Game, now: number) {
  for (const gen of gens) clearLayer(gen.c);
  gens = []; markInfo = new WeakMap();
  // Group by expiry bucket, then bake each layer pass by pass so overlapping impacts merge into one trench.
  const groups = new Map<MarkGen, Decal[]>();
  for (const d of g.decals) {
    const expiry = now + d.life, gen = genFor(Math.floor(expiry / GEN_SPAN), expiry);
    const born = now - Math.max(0, MARK_LIFE - d.life);
    markInfo.set(d, { gen, born, expiry, r: d.r, slump: slumpSteps(now - born) });
    let list = groups.get(gen);
    if (!list) { list = []; groups.set(gen, list); }
    list.push(d);
  }
  for (const [gen, list] of groups) {
    const x = genCtx(gen);
    if (!x) continue;
    for (const d of list) if (d.kind === 'crater') drawGroundMark(x, d, 0);
    for (const d of list) if (d.kind === 'crater') drawGroundMark(x, d, 1);
    for (const d of list) if (markVisible(g, d)) { drawGroundMark(x, d, 2, markInfo.get(d)!.slump); growGen(gen, d); }
    x.globalAlpha = 1;
  }
}

/** Brings the layers up to date: a full rebuild on a jump or palette change, else only new and ageing marks. */
function updateMarks(g: Game, now: number, gm: DevGeom) {
  const lost = g.status === 'lost', dusk = Math.round(duskAmount(g) * 4) / 4;
  const jumped = now < baked.time - 0.01 || now > baked.time + 2.5;
  const stale = jumped || lost !== baked.lost || dusk !== baked.dusk || gm.sx !== baked.sx || gm.sy !== baked.sy;
  markScale.sx = gm.sx; markScale.sy = gm.sy;
  if (dusk !== baked.dusk) setMarkPalette(dusk);
  baked.lost = lost; baked.dusk = dusk; baked.sx = gm.sx; baked.sy = gm.sy; baked.time = now;
  if (stale) { rebuildMarks(g, now); return; }
  for (const d of g.decals) {
    const m = markInfo.get(d);
    // New mark, or an old one deepened by a repeat hit (bigger radius / refreshed life): bake it (again).
    if (!m || d.r > m.r + 0.9 || now + d.life > m.expiry + 2) { appendMark(g, d, now, m && d.r <= m.r + 0.9 ? m.born : now); continue; }
    const slump = slumpSteps(now - m.born);
    if (slump <= m.slump) continue;
    m.slump = slump;
    const x = genCtx(m.gen);
    if (x && markVisible(g, d)) { slumpMark(x, d); x.globalAlpha = 1; }
  }
}

/** Each generation is one pixel-aligned blit of the part of its layer that holds marks. */
export function drawGroundMarks(ctx: CanvasRenderingContext2D, g: Game) {
  const now = markClock(g), gm = devGeom(ctx);
  updateMarks(g, now, gm);
  if (gens.some(q => q.expiry <= now)) gens = gens.filter(q => q.expiry > now);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const bx = Math.round(gm.ox + MARKS.x0 * gm.sx), by = Math.round(gm.oy + MARKS.y0 * gm.sy);
  for (const gen of gens) {
    const a = clamp((gen.expiry - now) / GEN_FADE, 0, 1);
    if (a <= 0.01 || gen.x1 <= gen.x0) continue;
    const sx0 = clamp(Math.floor((gen.x0 - MARKS.x0) * gm.sx), 0, gen.c.width), sy0 = clamp(Math.floor((gen.y0 - MARKS.y0) * gm.sy), 0, gen.c.height);
    const sx1 = clamp(Math.ceil((gen.x1 - MARKS.x0) * gm.sx), 0, gen.c.width), sy1 = clamp(Math.ceil((gen.y1 - MARKS.y0) * gm.sy), 0, gen.c.height);
    if (sx1 - sx0 < 1 || sy1 - sy0 < 1) continue;
    ctx.globalAlpha = a;
    ctx.drawImage(gen.c, sx0, sy0, sx1 - sx0, sy1 - sy0, bx + sx0, by + sy0, sx1 - sx0, sy1 - sy0);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}
