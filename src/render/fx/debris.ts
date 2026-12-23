// Debris rendering: tumbling vehicle pieces in muted wreck colours. Big pieces are recognisable parts
// with a crisp dark outline (turret, rotor blade, road wheel, track run, skin panel); small ones stay
// plain dark shards and sand clods. Hot pieces glow along one edge and trail a grey wisp: no bright
// tail, no dot head, so debris never reads as a falling munition.
import { TAU, FillBatch } from '../common.js';
import { flameLick } from './licks.js';
import { Chunk, clearShards, shardCount, shC, shHot, shK, shR, shS, shVX, shVY, shX, shY } from './shards.js';
import { BARREL_PTS, CLOD_PTS, EDGE, OUTLINE, PANEL_FACE, SHAPES, SHARD_BODY, TURRET_PTS, polyInto, type Poly } from './shardShapes.js';

const shardBatch = new FillBatch();

/** The batch paths of one debris flush. Creation order is draw order. */
function shardPaths(b: FillBatch) {
  const dust = b.path('rgb(206,172,124)', 0.26);
  const heavy = b.path('rgb(46,40,37)', 0.5, 'source-over', 5);
  const wisp = b.path('rgb(104,96,90)', 0.28, 'source-over', 2.8);
  const ghost = b.path('#2A2522', 0.24);
  const outline = b.path(OUTLINE, 0.7, 'source-over', 1.4);
  const bodies = SHARD_BODY.map(c => b.path(c, 1)), faces = PANEL_FACE.map(c => b.path(c, 1));
  const tur = b.path('#5A5638', 1), turDark = b.path('#3A3726', 1), steel = b.path('#3C3E38', 1);
  const hub = b.path('#16120F', 1), hubLit = b.path('#77705A', 1), scorch = b.path('#1E1713', 0.62);
  const detail = b.path('#15110E', 0.85, 'source-over', 0.9);
  const tip = b.path('#E2B23A', 1);
  const edge = b.path('rgb(228,214,192)', 0.72, 'source-over', 0.9);
  const hotEdge = b.path('#E8582A', 0.85, 'lighter', 1.1);
  const ring = b.path('#FF8A2A', 0.9, 'lighter', 1.8);
  return { dust, heavy, wisp, ghost, outline, bodies, faces, tur, turDark, steel, hub, hubLit, scorch, detail, tip, edge, hotEdge, ring };
}
type Paths = ReturnType<typeof shardPaths>;

/** A sand clod, with a faint dust streak behind a flying one. */
function clodInto({ dust }: Paths, body: Path2D, x: number, y: number, sp: number, ux: number, uy: number, s: number, rot: number) {
  if (sp > 90 && s > 1.4) {
    const L = Math.min(14, sp * 0.028), w = s * 0.55;
    dust.moveTo(x - uy * w, y + ux * w); dust.lineTo(x - ux * L, y - uy * L); dust.lineTo(x + uy * w, y - ux * w); dust.closePath();
  }
  polyInto(body, CLOD_PTS, x, y, Math.cos(rot) * s, Math.sin(rot) * s);
}

/** The hero piece of a tank kill: a turret with its gun, a thick smoke trail and flame from the torn ring. */
function turretInto(paths: Paths, b: FillBatch, x: number, y: number, vx: number, vy: number, size: number, rot: number, hot: boolean) {
  const { heavy, outline, steel, tur, turDark, detail, ring, edge } = paths;
  const sp = Math.hypot(vx, vy) || 1, ux = vx / sp, uy = vy / sp, s = Math.max(size, 7.2);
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
}

/** Road wheel tumbling: a tyre foreshortened by its spin, hub with spokes, outline and a lit rim. */
function wheelInto({ outline, hub, hubLit, detail, edge }: Paths, x: number, y: number, size: number, rot: number, hero: boolean, showEdge: boolean) {
  const s = Math.max(size, 4);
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
}

function plateInto(p: Path2D, x: number, y: number, c: number, s: number) {
  p.moveTo(x - 0.5 * c + 0.42 * s, y - 0.5 * s - 0.42 * c);
  p.lineTo(x + 0.5 * c + 0.42 * s, y + 0.5 * s - 0.42 * c);
  p.lineTo(x + 0.5 * c - 0.42 * s, y + 0.5 * s + 0.42 * c);
  p.lineTo(x - 0.5 * c - 0.42 * s, y - 0.5 * s + 0.42 * c);
  p.closePath();
}

/** Two or three linked track plates, kinked at the pins, with grousers on the outer face. */
function trackInto({ outline, detail, edge }: Paths, body: Path2D, x: number, y: number, s: number, rot: number, hero: boolean, showEdge: boolean) {
  const c = Math.cos(rot) * s, sn = Math.sin(rot) * s;
  const n = s > 2.6 ? 3 : 2, kink = Math.sin(rot * 2.1) * 0.35;
  let ax = x - (n - 1) * 0.55 * c, ay = y - (n - 1) * 0.55 * sn;
  for (let k = 0; k < n; k++) {
    const ka = rot + (k - (n - 1) / 2) * kink, kc = Math.cos(ka) * s, ks = Math.sin(ka) * s;
    if (hero) plateInto(outline, ax, ay, kc, ks);
    plateInto(body, ax, ay, kc, ks);
    if (hero) { detail.moveTo(ax - 0.05 * kc + 0.42 * ks, ay - 0.05 * ks - 0.42 * kc); detail.lineTo(ax - 0.05 * kc + 0.7 * ks, ay - 0.05 * ks - 0.7 * kc); }
    if (showEdge && k !== 1) { edge.moveTo(ax - 0.45 * kc + 0.42 * ks, ay - 0.45 * ks - 0.42 * kc); edge.lineTo(ax + 0.45 * kc + 0.42 * ks, ay + 0.45 * ks - 0.42 * kc); }
    ax += 1.1 * kc; ay += 1.1 * ks;
  }
}

/** Cartwheeling rotor blade: a faint smear a quarter-turn behind, outline, painted tip. */
function bladeInto({ ghost, outline, tip }: Paths, pts: Poly, body: Path2D, x: number, y: number, s: number, rot: number, sx: number) {
  const c = Math.cos(rot) * s, sn = Math.sin(rot) * s;
  const gr = rot - 0.45, gc = Math.cos(gr) * s, gs = Math.sin(gr) * s;
  polyInto(ghost, pts, x, y, gc, gs, sx);
  polyInto(outline, pts, x, y, c, sn, sx);
  polyInto(body, pts, x, y, c, sn, sx);
  const t0x = x + 1.75 * c, t0y = y + 1.75 * sn;
  tip.moveTo(t0x - 0.3 * sn, t0y + 0.3 * c); tip.lineTo(x + 2.2 * c - 0.2 * sn, y + 2.2 * sn + 0.2 * c); tip.lineTo(x + 2.25 * c + 0.12 * sn, y + 2.25 * sn - 0.12 * c); tip.lineTo(t0x + 0.3 * sn, t0y - 0.3 * c); tip.closePath();
}

/** Bent skin panel: painted face (or the dark back as it flips), a scorched torn end, a fold line and rivets. */
function panelInto({ outline, scorch, detail, hub }: Paths, pts: Poly, body: Path2D, face: Path2D, x: number, y: number, c: number, sn: number, sx: number, s: number, flipK: number) {
  polyInto(outline, pts, x, y, c, sn, sx);
  polyInto(flipK > -0.2 ? face : body, pts, x, y, c, sn, sx);
  const fu = 0.15 * sx, P = (u: number, w: number) => [x + u * sx * c - w * sn, y + u * sx * sn + w * c] as const;
  if (flipK > -0.2) { const q = [P(-1.5, -0.42), P(-0.45, -0.3), P(-0.2, 0.08), P(-0.5, 0.6), P(-1.45, 0.48)]; scorch.moveTo(q[0]![0], q[0]![1]); for (let k = 1; k < 5; k++) scorch.lineTo(q[k]![0], q[k]![1]); scorch.closePath(); }
  const [f0x, f0y] = P(fu + 0.2, -0.6), [f1x, f1y] = P(fu - 0.25, 0.62);
  detail.moveTo(f0x, f0y); detail.lineTo(f1x, f1y);
  for (let k = 0; k < 3; k++) { const [rx, ry] = P(-1.1 + k * 0.45, -0.2); hub.moveTo(rx + 0.6, ry); hub.arc(rx, ry, Math.max(0.45, s * 0.07), 0, TAU); }
}

export function flushShards(ctx: CanvasRenderingContext2D) {
  if (!shardCount) return;
  const b = shardBatch, P = shardPaths(b);
  const { wisp, outline, bodies, faces, edge, hotEdge } = P;
  // LOD: in a debris-heavy frame (a carpet strike throws 100+ pieces) only the bigger pieces keep
  // their outline, edge and wisp; every piece keeps its tumbling silhouette.
  const busy = shardCount > 48, edgeMin = busy ? 2.6 : 1.6, heroMin = busy ? 3.4 : 2.6, minSize = shardCount > 72 ? 1.3 : 0;
  for (let i = 0; i < shardCount; i++) {
    const x = shX[i]!, y = shY[i]!, vx = shVX[i]!, vy = shVY[i]!, shape = shK[i]! as Chunk;
    const s = shS[i]!;
    const hot = shHot[i] === 1;
    if (s < minSize && !hot) continue; // a debris storm drops its tiniest specks
    const sp = Math.hypot(vx, vy) || 1, ux = vx / sp, uy = vy / sp;
    const rot = shR[i]!, cls = shC[i]!, body = bodies[cls]!;
    if (shape === Chunk.Clod) { clodInto(P, body, x, y, sp, ux, uy, s, rot); continue; }
    if (shape === Chunk.Turret) { turretInto(P, b, x, y, vx, vy, s, rot, hot); continue; }
    // Hot pieces trail a short, soft smoke wisp (grey, curling up as it lags), never a fiery tail.
    if (hot && (!busy || s > 1.8) && sp > 30) {
      const L = Math.min(9, 3 + sp * 0.012) * Math.min(1.3, s / 2.6 + 0.5);
      const w0 = x - ux * s * 0.7, h0 = y - uy * s * 0.7;
      wisp.moveTo(w0, h0); wisp.quadraticCurveTo(w0 - ux * L * 0.6 + uy * L * 0.2, h0 - uy * L * 0.6 - L * 0.25, w0 - ux * L, h0 - uy * L - L * 0.55);
    }
    const showEdge = s > edgeMin, hero = s >= heroMin;
    if (shape === Chunk.Wheel) { wheelInto(P, x, y, s, rot, hero, showEdge); continue; }
    const c = Math.cos(rot) * s, sn = Math.sin(rot) * s;
    if (shape === Chunk.Track) { trackInto(P, body, x, y, s, rot, hero, showEdge); continue; }
    const variants = SHAPES[shape]!, v = (Math.floor(s * 7.3 + rot * 0.17) & 1), pts = variants[v]!;
    // Blades and panels flip their apparent width as they tumble (foreshortening).
    const flipK = Math.cos(rot * 0.7), sx = shape === Chunk.Blade ? 1 : 0.75 + 0.25 * Math.abs(flipK);
    if (shape === Chunk.Blade && hero) {
      bladeInto(P, pts, body, x, y, s, rot, sx);
    } else if (shape === Chunk.Panel && hero) {
      panelInto(P, pts, body, faces[cls]!, x, y, c, sn, sx, s, flipK);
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
  clearShards();
}
