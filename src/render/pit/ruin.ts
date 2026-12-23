// The overrun position: slumped ring, broken gun, thrown bags, parts and crew.
import { BUNKER, PIVOT, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import { FillBatch, SMOKE, clock, drawGlow, hash01, puffCache, smokePuff, sootHalo } from '../common.js';
import { drawRagdoll } from './crew.js';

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

export const RUIN_WAVES = [0, 0.85, 1.7, 2.55, 3.4];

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

export function drawRuin(ctx: CanvasRenderingContext2D, g: Game, mx: number, my: number) {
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
