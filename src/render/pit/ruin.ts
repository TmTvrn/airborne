// The overrun position: slumped ring, broken gun, thrown sandbags, gun parts and crew.
import { BUNKER, PIVOT, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import type { RuinPiece } from '../../types.js';
import { FillBatch, clock, drawGlow, hash01, puffCache, sootHalo } from '../common.js';
import { drawRagdoll } from './crew.js';

/** When each secondary blast goes off (s after the position falls); also used by ruin-blast.ts. */
export const RUIN_WAVES = [0, 0.85, 1.7, 2.55, 3.4];
const GRAVITY = 700;

/** A sandbag thrown by one of the blasts. Its flight is ballistic and known up front. */
interface Thrown { t0: number; x0: number; y0: number; vx: number; vy: number; spin: number; landAfter: number; }

const flightY = (o: Thrown, tt: number) => o.y0 + o.vy * tt + 0.5 * GRAVITY * tt * tt;
const isBelowGround = (o: Thrown, tt: number) => o.vy + GRAVITY * tt > 0 && flightY(o, tt) > groundAt(o.x0 + o.vx * tt) - 2;

/** Seconds of flight before the bag meets the slope. */
function landingTime(o: Thrown): number {
  let lo = 0, hi = 0;
  while (hi < 10 && !isBelowGround(o, hi)) { lo = hi; hi += 1 / 60; }
  for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (isBelowGround(o, mid)) hi = mid; else lo = mid; }
  return hi;
}

const BAGS: readonly Thrown[] = Array.from({ length: 12 }, (_, i) => {
  const side = hash01(i * 7.7) < 0.35 ? -1 : 1;
  const bag: Thrown = {
    t0: RUIN_WAVES[i % 4]! + 0.04 * (i >> 2), x0: BUNKER.x + (hash01(i * 3.1) - 0.5) * 90, y0: BUNKER.y - 4,
    vx: side * (70 + 170 * hash01(i * 5.3)), vy: -(240 + 170 * hash01(i * 9.1)), spin: (hash01(i * 2.2) - 0.5) * 18, landAfter: 0
  };
  bag.landAfter = landingTime(bag);
  return bag;
});

const at = { x: 0, y: 0, rot: 0, landed: false, tt: 0 };
/** Where a thrown bag is at time t: in flight, or resting where it came down. Returns a shared object. */
function flight(o: Thrown, t: number) {
  const tt = Math.max(0, t - o.t0), flown = Math.min(tt, o.landAfter);
  at.tt = tt;
  at.landed = tt >= o.landAfter;
  at.x = o.x0 + o.vx * flown;
  at.y = at.landed ? groundAt(at.x) - 2 : flightY(o, tt);
  at.rot = o.spin * flown;
  return at;
}

/** The bags of the slumped ring, with two gaps blown in it. */
const RING_BAGS = Array.from({ length: 13 }, (_, i) => {
  const th = Math.PI * (0.04 + 0.92 * (i / 12)) + (hash01(i * 3.7) - 0.5) * 0.12;
  return {
    bx: BUNKER.x + 6 + Math.cos(th) * 80, by: BUNKER.y + 6 + Math.sin(th) * 15 - (hash01(i * 2.3) - 0.3) * 6,
    rot: (hash01(i * 5.1) - 0.5) * 0.9, bw: 15 + hash01(i * 1.9) * 6, bh: 7 + hash01(i * 7.3) * 2.5,
    blown: i === 4 || i === 9, glowing: i % 3 === 0
  };
});

const RING = { x: BUNKER.x - 90, y: BUNKER.y - 14, w: 192, h: 52, s: 2 } as const;

/** The burnt, slumped sandbag ring, baked once (it never moves). */
function ruinRing(): HTMLCanvasElement {
  let c = puffCache.get('ruin:ring');
  if (c) return c;
  c = document.createElement('canvas'); c.width = RING.w * RING.s; c.height = RING.h * RING.s;
  const x = c.getContext('2d');
  if (x) {
    x.setTransform(RING.s, 0, 0, RING.s, -RING.x * RING.s, -RING.y * RING.s);
    const body = new Path2D(), top = new Path2D();
    for (const { bx, by, bw, bh, rot, blown } of RING_BAGS) {
      if (blown) continue;
      bag(body, bx, by, bw, bh, rot);
      bag(top, bx - Math.sin(rot) * bh * 0.22, by - bh * 0.24, bw * 0.78, bh * 0.36, rot);
    }
    x.fillStyle = '#2A1E16'; x.fill(body);
    x.fillStyle = '#4E3C2A'; x.fill(top);
  }
  puffCache.set('ruin:ring', c);
  return c;
}

const batch = new FillBatch();

/** Bevelled rotated sandbag outline appended to a path. */
function bag(p: Path2D, x: number, y: number, w: number, h: number, rot: number) {
  const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2, hh = h / 2, bv = Math.min(hw, hh) * 0.55;
  const line = (u: number, v: number) => p.lineTo(x + u * c - v * s, y + u * s + v * c);
  p.moveTo(x + (-hw + bv) * c - -hh * s, y + (-hw + bv) * s + -hh * c);
  line(hw - bv, -hh); line(hw, -hh + bv); line(hw, hh - bv); line(hw - bv, hh); line(-hw + bv, hh); line(-hw, hh - bv); line(-hw, -hh + bv);
  p.closePath();
}

function drawRing(ctx: CanvasRenderingContext2D) {
  ctx.drawImage(ruinRing(), RING.x, RING.y, RING.w, RING.h);
  const seams = batch.path('#FF7A22', 0.85, 'lighter', 1.2);
  for (let i = 0; i < RING_BAGS.length; i++) {
    const { bx, by, bw, blown, glowing } = RING_BAGS[i]!;
    if (blown || !glowing) continue;
    seams.moveTo(bx - bw * 0.3, by + 0.5); seams.lineTo(bx + bw * 0.25, by - 0.5 + Math.sin(clock * 6 + i));
  }
  ctx.lineCap = 'round';
  batch.flush(ctx);
  ctx.lineCap = 'butt';
}

/** The cracked mount with its cradle knocked onto its side and one barrel bent over the bags. */
function drawBrokenMount(ctx: CanvasRenderingContext2D) {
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
}

/** Tumbling arcs from each secondary blast, then bags lying split on the slope. */
function drawThrownBags(ctx: CanvasRenderingContext2D, t: number) {
  const flying = batch.path('#7A6046', 1), resting = batch.path('#5E4A36', 1), seam = batch.path('#A88A62', 1), spill = batch.path('#C8A272', 1);
  const rim = batch.path('#1E150E', 1, 'source-over', 1.2), sand = batch.path('rgb(200,164,112)', 0.55, 'source-over', 2.4);
  for (let i = 0; i < BAGS.length; i++) {
    const o = BAGS[i]!;
    if (t < o.t0) continue;
    const { x, y, landed, rot: tumble, tt } = flight(o, t);
    const rot = landed ? Math.atan2(groundAt(x + 5) - groundAt(x - 5), 10) + (hash01(i * 4.4) - 0.5) * 0.5 : tumble;
    const bw = 11 + hash01(i * 6.6) * 5, bh = 5.4 + hash01(i * 8.8) * 2;
    bag(landed ? resting : flying, x, y, bw, bh, rot);
    bag(rim, x, y, bw, bh, rot);
    bag(seam, x - Math.sin(rot) * bh * 0.2, y - Math.cos(rot) * bh * 0.2, bw * 0.7, bh * 0.26, rot);
    if (!landed && tt > 0.04) {
      bag(spill, x + Math.cos(rot) * bw * 0.55, y + Math.sin(rot) * bw * 0.55, 3.5, bh * 0.4, rot);
      const trail = flight(o, t - 0.06);
      sand.moveTo(x, y); sand.lineTo(trail.x, trail.y);
    }
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  batch.flush(ctx);
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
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

function drawRuinPart(ctx: CanvasRenderingContext2D, r: RuinPiece) {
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

/** Gun parts and crew are thrown by the sim (Game.ruin); the bags and the broken mount are scenery. */
export function drawRuin(ctx: CanvasRenderingContext2D, g: Game) {
  sootHalo(ctx, BUNKER.x, BUNKER.y - 4, 96, 30, 1.35); // the charred crater of the pit
  drawRing(ctx);
  drawBrokenMount(ctx);
  for (const piece of g.ruin) if (piece.kind !== 'crew') drawRuinPart(ctx, piece);
  drawThrownBags(ctx, g.statusTimer);
  // The crew thrown clear: full-colour ragdolls, tumbling, then lying flat with the helmet knocked off.
  for (const piece of g.ruin) {
    if (piece.kind !== 'crew') continue;
    const scale = (piece.len / 14) * 1.22;
    if (piece.grounded) drawRagdoll(ctx, piece.x, piece.y - 1.5, piece.angle - Math.PI / 2, 0.15, scale, true);
    else drawRagdoll(ctx, piece.x, piece.y, piece.angle, Math.sin(piece.age * 14 + piece.x), scale, false);
  }
}
