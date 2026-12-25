// Screws, rivets, bolts, hinge pins, bearings, hubs and the wind-up key. Every function RETURNS a list of finished parts for
// `parts.push(...)`; it uses a drawing board of its own, so your half-drawn Board is never disturbed.
//
// All take `(node, { at: [x, y, z], out: [x, y, z], spin, ... })` in the space of `node`: `at` is the spot ON the surface, `out` points
// away from it (need not be unit length; default +z), `spin` turns the piece about `out`. `r` is the radius of its widest part.
//
//   parts.push(...screw('head', { at: [.6, .6, .7], r: .06, spin: .4 }))          cross slot, really cut          ~190 triangles
//       washer: true          a steel washer under it (+130); gap: false leaves out the dark line of grime round the head
//       sink: .04             countersunk: stands .04 deeper in a steel cup. Cut the hole for it: b.plate(line, z0, z1, o, [hole(x, y, .06)])
//   parts.push(...rivet('body', { at, out, r: .05 }))                              domed; kind: 'steel' | 'brass'     ~110
//   parts.push(...bolt('hips', { at, out, r: .08, washer: true }))                 hex head, kind: 'steel' | 'black'  ~190 (+130)
//   parts.push(...nut('hips', { at, out, r: .09 }))                                hex nut on a threaded end          ~330
//   parts.push(...pin('thigh', { from: [-.3, 0, 0], to: [.3, 0, 0], r: .05 }))     hinge pin with domed end caps, both ends. Its line is the joint's
//       caps: .08 (their radius), kind: 'steel', cross: true cuts a cross slot into both caps, bare: true leaves out the hidden rod
//   parts.push(...bearing('body', { at, out, r: .3, hole: .2, h: .06 }))           two steel races, a dark gap with balls between them  ~600
//   parts.push(...hub('wheelL', { at, out, r: .2, h: .3 }))                        stepped brass axle hub like the saw's, domed end     ~380
//   const k = key('saw', { parent: 'body', at: [0, 0, -.8], out: [0, 0, -1], size: 1.1 });   the brass wind-up key
//   nodes.push(k.node); parts.push(...k.parts);                                    each ~2100 triangles
//       `size` is its full width over both loops. Socket or boss plate stay on `parent`; the key is its own node (name: 'key').
//       Turn it with  joints.key.rotation.z = angle  (its z is the axis, whatever `out` is). clickKey(time) gives that angle: it turns
//       in eighths with a snap and a small ring after it, one click every `every` seconds.
//   many([[x, y], ...], (at, i) => screw('head', { at: [...at, .7], spin: i * 1.7 }))   lays out several
import * as T from 'three';
import { Board, circle } from './solid.js';
const { PI, sin, cos, sqrt, hypot, asin, atan2, exp, floor, max, min } = Math, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
// Local y points out of the surface.
export function seat(p = [0, 0, 0], out = [0, 0, 1], spin = 0) {
  const n = V(...out).normalize(), q = new T.Quaternion().setFromUnitVectors(UP, n);
  if (n.y < -0.9999) q.set(1, 0, 0, 0);
  return new T.Matrix4().compose(V(...p), q.multiply(new T.Quaternion().setFromAxisAngle(UP, spin)), V(1, 1, 1));
}
export const hole = (x, y, r, n = 20) => circle(r * 1.12, n, x, y);
export const many = (list, make) => list.flatMap((p, i) => make(p, i));
const axisOf = (m) => ({ axis: [[0, 0, 0], [0, 1, 0]].map((v, i) => (i ? V(...v).transformDirection(m) : V(...v).applyMatrix4(m)).toArray()) });
const lathe = (node, kind, name, m, line, n) => new Board().turned(line, n, { at: m }).take(node, kind, name, axisOf(m));
const washerOf = (node, m, r, n = 20) => lathe(node, 'steel', 'washer', m, [[r * 1.42, 0], [r * 1.42, r * 0.09, 1], [r * 1.34, r * 0.17, 1], [r * 1.2, r * 0.17], [r * 0.5, r * 0.17]], n);
const gapOf = (node, m, r, y, n = 20) => lathe(node, 'dark', 'grime', m, [[r * 1 + min(r * 0.06, 0.012), y], [r * 0.9, y + 0.0015]], n);

// A pan head with a tapering cross cut into its dome. y0 = underside.
function crossHead(node, m, r, y0, { kind = 'chrome', n = 20, dome = 0.52, edge = 0.16, name = 'screw', under = 0 } = {}) {
  const b = new Board(), o = { at: m }, ri = r * 0.84, top = r * dome, rim = r * edge,
    high = (q) => y0 + rim + (top - rim) * sqrt(max(0, 1 - (q / r) ** 2 * 0.96)) ,
    nor = (x, z) => { const q = hypot(x, z), d = 1e-3 * r, s = (high(q + d) - high(max(q - d, 0))) / (q > d ? 2 * d : d + q); return q < 1e-6 ? V(0, 1, 0) : V((-s * x) / q, 1, (-s * z) / q).normalize(); };
  // side and shoulder
  b.turned([...(under ? [[under, y0]] : []), [r * 0.97, y0], [r, y0 + rim * 0.4, 1], [r, y0 + rim, 1], [r * 0.95, high(r * 0.95), 1], [ri, high(ri), 0]], n, o);
  const w = r * 0.1, l = r * 0.57, cross = (g, k) => { const W = w * k + g, L = l * k + g, P = []; for (let i = 0; i < 4; i++) { const c = [1, 0, -1, 0][i], s = [0, 1, 0, -1][i]; for (const [x, y] of [[W, -W], [L, -W], [L, W]]) P.push([x * c - y * s, x * s + y * c]); } return P; };
  const outer = circle(ri, n), lip = cross(r * 0.035, 1), cut = cross(0, 1), low = cross(0, 0.55), deep = y0 + top * 0.12;
  const pt = ([x, y], h, N, e = 0) => b.put(V(x, h, -y), N ?? nor(x, -y), o, e);
  const a = outer.map((p) => pt(p, high(ri))), c = lip.map((p) => pt(p, high(hypot(...p)), null, 1)), v2 = (l) => l.map((p) => new T.Vector2(...p));
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(v2(outer), [v2(lip)])) b.tri([...a, ...c][i], [...a, ...c][j], [...a, ...c][k]);
  const wall = (A, ha, B, hb, tilt, e0, e1) => A.forEach((p, i) => { const j = (i + 1) % A.length, dx = A[j][0] - p[0], dy = A[j][1] - p[1], L = hypot(dx, dy), N = V(-dy / L, tilt, -dx / L).normalize(), q = [pt(p, ha(p), N, e0), pt(A[j], ha(A[j]), N, e0), pt(B[j], hb(B[j]), N, e1), pt(B[i], hb(B[i]), N, e1)]; b.tri(q[0], q[1], q[2]); b.tri(q[0], q[2], q[3]); });
  const below = (p) => high(hypot(...p)) - r * 0.035;
  wall(lip, (p) => high(hypot(...p)), cut, below, 1, 1, 0.8);
  const head = b.take(node, kind, name, axisOf(m));
  wall(cut, below, low, () => deep, 0.3, 0, 0);
  const f = low.map((p) => pt(p, deep, V(0, 1, 0)));
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(v2(low), [])) b.tri(f[i], f[j], f[k]);
  return [head, b.take(node, 'dark', name + ' slot')];
}
export function screw(node, { at, out, spin = 0.5, r = 0.06, washer = false, sink = 0, gap = true, kind, n = 18 } = {}) {
  const m = seat(at, out, spin), y = (washer ? r * 0.17 : 0) - sink, parts = crossHead(node, m, r, y, { kind, n });
  if (washer) parts.push(washerOf(node, m, r));
  if (sink) parts.push(lathe(node, 'steel', 'cup', m, [[r * 0.8, y + 0.001], [r * 1.02, y + 0.001], [r * 1.1, 0, 1], [r * 1.18, 0.003, 1], [r * 1.24, 0]].map(([a, b, c]) => [a, b, c ?? 0]).reverse(), n));
  else if (gap) parts.push(gapOf(node, m, washer ? r * 1.38 : r, 0.0015, n));
  return parts;
}
export function rivet(node, { at, out, r = 0.05, h = 0.55, kind = 'steel', gap = true, n = 14 } = {}) {
  const m = seat(at, out), H = r * h, line = [[r, 0], [r, H * 0.14, 1]];
  for (const a of [0.35, 0.75, 1.15]) line.push([r * cos(a) * 0.97, H * (0.14 + 0.86 * sin(a)), a < 0.5 ? 0.6 : 0]);
  line.push([0, H]);
  return [lathe(node, kind, 'rivet', m, line, n), ...(gap ? [gapOf(node, m, r, 0.0015, n)] : [])];
}
const hexagon = (r, y) => circle(r, 6).map(([x, z]) => [x, y, z]);
export function bolt(node, { at, out, spin = 0.3, r = 0.08, h = 0.62, washer = false, gap = true, kind = 'steel' } = {}) {
  const m = seat(at, out, spin), y = washer ? r * 0.17 : 0, H = r * h, parts = [new Board().block([...hexagon(r, y - r * 0.05), ...hexagon(r, y + H)], { at: m, bevel: r * 0.09 }).take(node, kind, 'bolt')];
  parts.push(lathe(node, kind, 'bolt face', m, [[r * 0.76, y + H - 0.002], [r * 0.7, y + H + r * 0.06, 1], [r * 0.35, y + H + r * 0.085], [0, y + H + r * 0.09]], 16));
  if (washer) parts.push(washerOf(node, m, r));
  if (gap) parts.push(gapOf(node, m, r * (washer ? 1.38 : 0.95), 0.0015, 18));
  return parts;
}
export function nut(node, { at, out, spin = 0.3, r = 0.09, h = 0.7, washer = false, kind = 'steel', stud = 0.35 } = {}) {
  const m = seat(at, out, spin), y = washer ? r * 0.17 : 0, H = y + r * h, flat = m.clone().multiply(new T.Matrix4().makeRotationX(-PI / 2)), t = r * 0.5, top = H + r * stud, line = [[t, y]];
  const parts = [new Board().plate(circle(r, 6), y, H, { at: flat, bevel: r * 0.09 }, [circle(r * 0.56, 12)]).take(node, kind, 'nut')];
  for (let i = 0, s = r * 0.11; i < 4; i++) { const b = top - r * 0.08 - (4 - i) * s; line.push([t * 0.86, b], [t, b + s * 0.5, 1]); }
  line.push([t * 0.8, top, 1], [0, top]);
  parts.push(lathe(node, kind === 'black' ? 'steel' : kind, 'stud', m, line, 12), gapOf(node, m, washer ? r * 1.38 : r, 0.0015, 18));
  if (washer) parts.push(washerOf(node, m, r));
  return parts;
}
export function pin(node, { from, to, r = 0.05, caps = r * 1.6, kind = 'steel', cross = false, bare = false, n = 20 } = {}) {
  const a = V(...from), d = V(...to).sub(a), L = d.length(), dir = d.clone().normalize(), parts = [];
  if (!bare) parts.push(lathe(node, kind, 'pin', seat(from, dir.toArray()), [[r, 0], [r, L]], n));
  for (const s of [0, 1]) {
    const m = seat(s ? to : from, dir.clone().multiplyScalar(s ? 1 : -1).toArray(), 0.4 + s), H = caps * 0.42;
    if (cross) parts.push(...crossHead(node, m, caps, -caps * 0.1, { kind, n, name: 'cap', under: r * 0.9 }));
    else parts.push(lathe(node, kind, 'cap', m, [[r * 0.9, -caps * 0.12], [caps * 0.94, -caps * 0.12, 1], [caps, -caps * 0.04, 1], [caps, H * 0.55, 1], [caps * 0.9, H * 0.85, 1], [caps * 0.45, H], [0, H * 1.04]], n));
  }
  return parts;
}
export function bearing(node, { at, out, r = 0.3, hole: q = r * 0.62, h = r * 0.2, balls = 10, kind = 'steel', n = 32 } = {}) {
  const m = seat(at, out), t = (r - q) * 0.3, e = min(t, h) * 0.22, parts = [], b = new Board(), R = (r + q) / 2;
  parts.push(lathe(node, kind, 'outer race', m, [[r, 0], [r, h - e, 1], [r - e, h, 1], [r - t + e, h, 1], [r - t, h - e, 1], [r - t, 0]], n));
  parts.push(lathe(node, kind, 'inner race', m, [[q + t, 0], [q + t, h - e, 1], [q + t - e, h, 1], [q + e, h, 1], [q, h - e, 1], [q, 0]], n));
  parts.push(lathe(node, 'dark', 'race', m, [[r - t + 0.002, h * 0.35], [q + t - 0.002, h * 0.35]], n));
  const rb = (r - q - 2 * t) * 0.5, c = (k) => sqrt(1 - k * k);
  for (let i = 0; i < balls; i++) { const a = (i / balls) * 2 * PI; b.turned([-0.1, 0.45, 0.85, 1].map((k) => [rb * c(k), rb * k]), 7, { at: m.clone().multiply(new T.Matrix4().makeTranslation(sin(a) * R, h * 0.42, cos(a) * R)) }); }
  if (balls) parts.push(b.take(node, 'chrome', 'balls'));
  return parts;
}
export function hub(node, { at, out, r = 0.2, h = r * 1.3, kind = 'brass', n = 28 } = {}) {
  const m = seat(at, out), e = r * 0.05;
  return [lathe(node, kind, 'hub', m, [[r, 0], [r, h * 0.16 - e, 1], [r - e, h * 0.16, 1], [r * 0.8, h * 0.18], [r * 0.76, h * 0.2, 0.5], [r * 0.76, h * 0.42, 1], [r * 0.7, h * 0.46, 1], [r * 0.52, h * 0.47], [r * 0.5, h * 0.5], [r * 0.5, h * 0.8, 0.8], [r * 0.42, h * 0.93, 0.6], [r * 0.22, h * 0.99], [0, h]], n), gapOf(node, m, r, 0.0015, n)];
}

// ---- the wind-up key
// Two loops of radius R round (+-d, 0), joined over a waist of half height w with hollow curves that run tangent into them.
function loops(d, R, w, n = 14, k = 5) {
  const f = (w * w + d * d - R * R) / (2 * (R - w)), h = w + f, a = atan2(h, -d), c = atan2(-h, d), P = [];
  const arc = (x, y, r, a0, a1, m, from = 0) => { for (let i = from; i <= m - from; i++) { const t = a0 + ((a1 - a0) * i) / m; P.push([x + r * cos(t), y + r * sin(t)]); } };
  arc(d, 0, R, -a, a, n); arc(0, h, f, c, -PI - c, k + 1, 1); arc(-d, 0, R, PI - a, PI + a, n); arc(0, -h, f, PI + c, -c, k + 1, 1);
  return P;
}
export function key(look = 'saw', { parent = 'body', at = [0, 0, 0], out = [0, 0, 1], size = 1, name = 'key', spin = 0, n = 28 } = {}) {
  const o = V(...out).normalize(), ry = o.z < 0 ? PI - asin(o.x) : asin(o.x), rx = o.z < 0 ? atan2(o.y, -o.z) : atan2(-o.y, o.z), base = seat(at, out), Z = seat([0, 0, 0], [0, 0, 1]), parts = [], T4 = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
  const inKey = (kind, nm, line, k = n) => parts.push(lathe(name, kind, nm, Z, line, k)), still = (kind, nm, line, k = n) => parts.push(lathe(parent, kind, nm, base, line, k));
  if (look === 'bomb') {
    // The plate stands in line with its thick stem, on a stepped flange.
    const u = size / 4.4, R = u * 1.2, hub = u * 0.95;
    still('brass', 'key flange', [[hub, 0], [hub, u * 0.12, 1], [hub * 0.94, u * 0.18, 1], [hub * 0.8, u * 0.2], [hub * 0.76, u * 0.26, 0.6], [hub * 0.74, u * 0.42, 1], [hub * 0.66, u * 0.48, 1], [hub * 0.52, u * 0.48, 1], [hub * 0.48, u * 0.42, 0.6], [hub * 0.48, u * 0.1]]);
    still('dark', 'key socket', [[hub * 0.5, u * 0.2], [0, u * 0.2]]); parts.push(gapOf(parent, base, hub, 0.0015, n));
    inKey('brass', 'key stem', [[u * 0.4, u * 0.15], [u * 0.4, u * 0.62, 0.4], [u * 0.36, u * 0.7], [u * 0.36, u * 1.35], [u * 0.42, u * 1.62, 0.3], [u * 0.5, u * 1.78, 0.6], [u * 0.3, u * 2.0], [0, u * 2.02]], 20);
    const m = T4(0, 0, u * 2.55).multiply(new T.Matrix4().makeRotationX(PI / 2));
    parts.push(new Board().plate(loops(u, R, u * 0.84), -u * 0.23, u * 0.23, { at: m, bevel: u * 0.07 }, [-1, 1].map((s) => circle(u * 0.56, 18, s * u))).take(name, 'brass', 'key'));
  } else {
    // A flat bow across a slim stem; the boss is a stepped rosette (saw) or a riveted plate (walker).
    const u = size / 3.2, saw = look === 'saw', R = u * 0.6, hub = u * (saw ? 0.62 : 0.66), top = u * (saw ? 0.72 : 0.78);
    still('brass', 'key boss', saw ? [[hub, 0], [hub, u * 0.07, 1], [hub * 0.94, u * 0.11, 1], [hub * 0.8, u * 0.11], [hub * 0.77, u * 0.15, 0.6], [hub * 0.75, u * 0.24, 1], [hub * 0.69, u * 0.28, 1], [hub * 0.52, u * 0.28, 1], [hub * 0.48, u * 0.24, 1], [hub * 0.48, u * 0.08]]
      : [[hub, 0], [hub, u * 0.08, 1], [hub * 0.94, u * 0.12, 1], [hub * 0.6, u * 0.12, 0.6], [hub * 0.55, u * 0.2, 1], [hub * 0.5, u * 0.23, 1], [hub * 0.44, u * 0.2, 1], [hub * 0.44, u * 0.05]]);
    still('dark', 'key socket', [[hub * 0.5, u * 0.09], [0, u * 0.09]]); parts.push(gapOf(parent, base, hub, 0.0015, n));
    if (!saw) for (let i = 0; i < 6; i++) { const a = (i + 0.5) * (PI / 3), p = V(sin(a) * hub * 0.78, u * 0.12, cos(a) * hub * 0.78).applyMatrix4(base); parts.push(...rivet(parent, { at: p.toArray(), out, r: u * 0.055, n: 8, gap: false, kind: 'brass' })); }
    inKey('brass', 'key stem', [[u * 0.17, u * 0.04], [u * 0.17, u * 0.36, 0.3], [u * 0.24, u * 0.4, 1], [u * 0.26, u * 0.46, 1], [u * 0.26, top - u * 0.16, 0.6], [u * 0.24, top - u * 0.05]], 18);
    inKey('brass', 'key cap', saw ? [[u * 0.21, top + u * 0.06], [u * 0.2, top + u * 0.17, 1], [u * 0.15, top + u * 0.22, 1], [u * 0.07, top + u * 0.24], [0, top + u * 0.245]]
      : [[u * 0.2, top + u * 0.06], [u * 0.2, top + u * 0.16, 1], [u * 0.17, top + u * 0.2, 1], [u * 0.12, top + u * 0.22, 0.4], [u * 0.12, top + u * 0.5, 1], [u * 0.09, top + u * 0.54, 1], [0, top + u * 0.54]], 16);
    parts.push(new Board().plate(loops(u, R, u * 0.32), top - u * 0.075, top + u * 0.075, { bevel: u * 0.03 }, [-1, 1].map((s) => circle(u * 0.32, 18, s * u))).take(name, 'brass', 'key'));
  }
  return { node: { name, parent, at, turn: [rx, ry, spin] }, parts };
}
// The angle of a clicking key: one eighth in `every` seconds, .09 s of it a snap, then a ring that dies away.
export function clickKey(t, { every = 0.7, step = PI / 4, way = 1 } = {}) {
  const n = floor(t / every), s = t - n * every, k = min(s / 0.09, 1);
  return way * step * (n + k * k * (3 - 2 * k) + (s > 0.09 ? 0.09 * sin((s - 0.09) * 55) * exp(-(s - 0.09) * 14) : 0));
}
