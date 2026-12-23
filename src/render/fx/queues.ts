// The blast layer's draw queues. Families queue fill geometry into the batches and sprites into the
// pools; flushBlastLayer then draws everything back to front.
import { clamp } from '../../collision.js';
import {
  FillBatch, drawFireFrame, drawSmokeFrame, fireBallR, getFireLight, getFlash, getGlow, puffInto, reducedMotion, spend, toneLum
} from '../common.js';

export const bBack = new FillBatch();   // shock rings
export const bSmoke = new FillBatch();  // fragment trails, vector puffs
export const bDirt = new FillBatch();   // dirt and sand spray fans
export const bFire = new FillBatch();   // flame tongues
export const bDust = new FillBatch();   // ragged dust along the foot of grounded blasts (over the fire)
export const bLight = new FillBatch();  // flak glow (additive)
export const bFlash = new FillBatch();  // flak flash cores (over the fireballs)
export const bFront = new FillBatch();  // flash streaks, burning fragments, glints
export const flakSmoke = new FillBatch();

/** A grow-only array of reusable requests, refilled every frame. */
class Queue<T> {
  private readonly items: T[] = [];
  length = 0;
  constructor(private readonly create: () => T) {}
  next(): T {
    let item = this.items[this.length];
    if (!item) { item = this.create(); this.items.push(item); }
    this.length++;
    return item;
  }
  at(i: number): T { return this.items[i]!; }
}

interface Smoke { x: number; y: number; r: number; a: number; variant: number; col: string; lit: boolean; rot: number; t: number; }
interface Fire { x: number; y: number; s: number; t: number; variant: number; a: number; sx: number; sy: number; flip: number; rot: number; }
/** A flash, a ground glow or a fire light: a square-ish sprite of half-size r. */
interface Burst { x: number; y: number; r: number; a: number; rot: number; }
const newBurst = (): Burst => ({ x: 0, y: 0, r: 0, a: 0, rot: 0 });
const smokes = new Queue<Smoke>(() => ({ x: 0, y: 0, r: 0, a: 0, variant: 0, col: '', lit: false, rot: 0, t: 0 }));
const fires = new Queue<Fire>(() => ({ x: 0, y: 0, s: 0, t: 0, variant: 0, a: 0, sx: 1, sy: 1, flip: 1, rot: 0 }));
const flashes = new Queue(newBurst), groundGlows = new Queue(newBurst), lights = new Queue(newBurst);

/** Puffs smaller than this are drawn as vector dots: a sprite would add nothing. */
const SPRITE_MIN_R = 3;
/** Additive fire lights stack into a washed-out frame, so only the strongest few are drawn. */
const MAX_LIGHTS = 2;

/** One rolling smoke puff: flipbook time t, turned by rot. */
export function blastPuff(col: string, variant: number, x: number, y: number, r: number, alpha: number, lit = false, rot = 0, t = 0.3) {
  if (alpha <= 0.03 || r < 0.6) return;
  if (r < SPRITE_MIN_R) { puffInto(bSmoke, col, x, y, r, alpha, variant * 1.37, lit, toneLum(col) < 80 ? 1.4 : 1); return; }
  const s = smokes.next();
  s.x = x; s.y = y; s.r = r; s.a = alpha; s.variant = variant; s.col = col; s.lit = lit; s.rot = rot; s.t = t;
}
/**
 * A flipbook fireball: sprite half-size s (its ball reaches fireBallR(t) * s), flipbook time t (0
 * white-hot flash .. 1 rolling smoke), stretched (sx, sy), mirrored (flip) and turned (rot). Drawn
 * in the order queued, so queue a blast's back lobes before its front ones.
 */
export function fireball(x: number, y: number, s: number, t: number, variant: number, alpha: number, sx = 1, sy = 1, flip = 1, rot = 0) {
  if (s < 2 || alpha <= 0.03 || t >= 0.999 || s * fireBallR(t) < 1) return;
  const f = fires.next();
  f.x = x; f.y = y; f.s = s; f.t = clamp(t, 0, 1); f.variant = variant; f.a = alpha; f.sx = sx; f.sy = sy; f.flip = flip; f.rot = rot;
}
export function flash(x: number, y: number, r: number, alpha: number, rot: number) {
  const b = flashes.next();
  b.x = x; b.y = y; b.r = r; b.a = alpha; b.rot = rot;
}
/** A warm additive pool of light under a blast. */
export function groundGlow(x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0.02) return;
  const b = groundGlows.next();
  b.x = x; b.y = y; b.r = r; b.a = alpha;
}
/** Warm fire light a young fireball throws on the sand and the units around it. */
export function blastLight(x: number, y: number, R: number, k: number, until = 0.55, gain = 0.5) {
  if (k >= until) return;
  const a = (1 - k / until) ** 1.3 * gain;
  if (a < 0.03) return;
  const b = lights.next();
  b.x = x; b.y = y; b.r = Math.min(140, 52 + R * 1.1); b.a = a;
}

const picked: number[] = [];
function drawLights(ctx: CanvasRenderingContext2D) {
  if (!lights.length) return;
  picked.length = 0;
  for (let i = 0; i < lights.length; i++) picked.push(i);
  picked.sort((p, q) => lights.at(q).a - lights.at(p).a);
  ctx.globalCompositeOperation = 'lighter';
  const img = getFireLight(), dim = reducedMotion?.matches ? 0.6 : 1;
  for (let i = 0; i < picked.length && i < MAX_LIGHTS && spend('glow'); i++) {
    const L = lights.at(picked[i]!);
    ctx.globalAlpha = Math.min(0.7, L.a) * dim;
    ctx.drawImage(img, L.x - L.r, L.y - L.r * 0.82, L.r * 2, L.r * 1.64);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  lights.length = 0;
}
function drawSmokes(ctx: CanvasRenderingContext2D) {
  for (let i = 0; i < smokes.length && spend('expl'); i++) {
    const q = smokes.at(i);
    drawSmokeFrame(ctx, q.col, q.variant, q.t, q.x, q.y, q.r, q.a, q.rot, q.lit, q.variant & 1 ? -1 : 1);
  }
  ctx.globalAlpha = 1;
  smokes.length = 0;
}
function drawFires(ctx: CanvasRenderingContext2D) {
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < fires.length && spend('fire'); i++) {
    const f = fires.at(i);
    drawFireFrame(ctx, f.variant, f.t, f.x, f.y, f.s, f.a, f.rot, f.sx, f.sy, f.flip);
  }
  ctx.globalAlpha = 1;
  fires.length = 0;
}
function drawGroundGlows(ctx: CanvasRenderingContext2D) {
  if (!groundGlows.length) return;
  ctx.globalCompositeOperation = 'lighter';
  const img = getGlow('warm');
  for (let i = 0; i < groundGlows.length && spend('glow'); i++) {
    const s = groundGlows.at(i);
    ctx.globalAlpha = Math.min(1, s.a);
    ctx.drawImage(img, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  groundGlows.length = 0;
}
function drawFlashes(ctx: CanvasRenderingContext2D) {
  if (!flashes.length) return;
  ctx.globalCompositeOperation = 'lighter';
  const img = getFlash();
  for (let i = 0; i < flashes.length && spend('glow'); i++) {
    const s = flashes.at(i);
    ctx.globalAlpha = Math.min(1, s.a);
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
    ctx.drawImage(img, -s.r, -s.r, s.r * 2, s.r * 2);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  flashes.length = 0;
}

export function flushBlastLayer(ctx: CanvasRenderingContext2D) {
  // Fire light first: it warms the sand and the units around each young fireball, under its smoke and fire.
  drawLights(ctx);
  bBack.flush(ctx);
  bSmoke.flush(ctx);
  flakSmoke.flush(ctx);
  drawSmokes(ctx);
  bDirt.flush(ctx);
  bFire.flush(ctx);
  drawFires(ctx);
  bDust.flush(ctx);
  bLight.flush(ctx);
  drawGroundGlows(ctx);
  bFlash.flush(ctx);
  drawFlashes(ctx);
  bFront.flush(ctx);
}
