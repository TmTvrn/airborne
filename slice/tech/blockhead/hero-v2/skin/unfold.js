// Lays every painted part of him out flat in one square, so that one set of maps holds the whole toy.
// Each piece of skin is nearly flat, buried pieces get few texels, and the frame of the normal map is
// worked out in bake.js, so no seam can show between pieces.
// Turned rings and the spring wire (parts with `axisdir`) are unrolled into straight ribbons instead: their lines
// then run along the rows of the sheet, stay crisp, and turns that lie above each other never share a spot.
import * as T from 'three';
const { max, min, ceil, floor, abs, sin, cos, atan2, sqrt, PI } = Math;
const V = () => new T.Vector3(), turn = (a) => a - 2 * PI * Math.round(a / (2 * PI));
const ROUND = 1.92, LONG = 1.75, ALONG = 0.8, ACROSS = 1.3; // a ribbon goes this far around the section and around the ring (radians); its texels favour the way across the lines

// Buried pieces get few texels.
const near2 = (deep) => 1 - 0.7 * (min(1, max(0, (deep - 0.55) / 0.3)) || 0);
// The ribbon of one piece: u runs along `axisdir`, v across it, as true to size as the piece allows (least squares over all edges).
function ribbon(list, I, P, X, W) {
  const at = new Map(), ids = [], n = list.length, idx = new Int32Array(n * 3), e = new Float64Array(n * 9), a = V(), b = V();
  list.forEach((t, i) => { for (let c = 0; c < 3; c++) { const v = I[t * 3 + c]; let k = at.get(v); if (k === undefined) at.set(v, (k = ids.length)), ids.push(v); idx[i * 3 + c] = k; } });
  const m = ids.length, u = new Float64Array(m), v = new Float64Array(m), diag = new Float64Array(m), bu = new Float64Array(m), bv = new Float64Array(m), done = new Uint8Array(m);
  list.forEach((t, i) => { for (let c = 0; c < 3; c++) {
    const d = (c + 1) % 3, o = I[t * 3 + ((c + 2) % 3)], p = I[t * 3 + c], q = I[t * 3 + d];
    a.set(P.getX(p) - P.getX(o), P.getY(p) - P.getY(o), P.getZ(p) - P.getZ(o)); b.set(P.getX(q) - P.getX(o), P.getY(q) - P.getY(o), P.getZ(q) - P.getZ(o));
    const w = min(20, max(0.05, a.dot(b) / max(1e-12, a.clone().cross(b).length()))); b.sub(a);
    const du = b.x * X[t * 3] + b.y * X[t * 3 + 1] + b.z * X[t * 3 + 2], dv = b.x * W[t * 3] + b.y * W[t * 3 + 1] + b.z * W[t * 3 + 2], k = i * 9 + c * 3, x = idx[i * 3 + c], y = idx[i * 3 + d];
    e[k] = w; e[k + 1] = du; e[k + 2] = dv; diag[x] += w; diag[y] += w; bu[x] -= w * du; bu[y] += w * du; bv[x] -= w * dv; bv[y] += w * dv;
    // The list grew outwards, so walking it gives a good first guess.
    if (!i && !c) done[x] = 1;
    if (done[x] && !done[y]) (u[y] = u[x] + du), (v[y] = v[x] + dv), (done[y] = 1); else if (done[y] && !done[x]) (u[x] = u[y] - du), (v[x] = v[y] - dv), (done[x] = 1);
  } });
  const mul = (x, r) => { r.fill(0); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const p = idx[i * 3 + c], q = idx[i * 3 + ((c + 1) % 3)], g = e[i * 9 + c * 3] * (x[p] - x[q]); r[p] += g; r[q] -= g; } };
  for (const [x, g] of [[u, bu], [v, bv]]) {
    const r = new Float64Array(m), d = new Float64Array(m), h = new Float64Array(m); let old = 0;
    mul(x, h); for (let i = 0; i < m; i++) { r[i] = g[i] - h[i]; d[i] = r[i] / diag[i]; old += r[i] * d[i]; }
    for (let k = 0; k < 90 && old > 1e-9; k++) {
      mul(d, h); let s = 0; for (let i = 0; i < m; i++) s += d[i] * h[i];
      const w = old / max(1e-30, s); let now = 0; for (let i = 0; i < m; i++) { x[i] += w * d[i]; r[i] -= w * h[i]; now += (r[i] * r[i]) / diag[i]; }
      for (let i = 0; i < m; i++) d[i] = r[i] / diag[i] + (now / old) * d[i]; old = now;
    }
  }
  let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9; for (let i = 0; i < m; i++) (u0 = min(u0, u[i])), (u1 = max(u1, u[i])), (v0 = min(v0, v[i])), (v1 = max(v1, v[i]));
  const out = new Float32Array(m * 2); for (let i = 0; i < m; i++) (out[i * 2] = (u[i] - u0) * ALONG), (out[i * 2 + 1] = (v[i] - v0) * ACROSS);
  return { ids, at: out, w: (u1 - u0) * ALONG, h: (v1 - v0) * ACROSS };
}

// `items` is a list of { geometry, dense } where dense is a weight for how closely he is looked at there.
export function unfold(items, size, pad = 4) {
  pad = min(pad, 3); // every gap is filled from the nearest piece (bake.js)
  const charts = []; let mark = 0;
  items.forEach((item, which) => {
    const g = item.geometry, P = g.attributes.position, I = g.index.array, n = I.length / 3, mine = new Int32Array(n).fill(-1), nor = new Float32Array(n * 3), area = new Float32Array(n), D = g.attributes.shade;
    const a = V(), b = V(), c = V(), x = V(), edge = new Map(), near = new Int32Array(n * 3).fill(-1);
    for (let t = 0; t < n; t++) {
      a.fromBufferAttribute(P, I[t * 3]); b.fromBufferAttribute(P, I[t * 3 + 1]).sub(a); c.fromBufferAttribute(P, I[t * 3 + 2]).sub(a);
      x.crossVectors(b, c); area[t] = x.length() / 2; x.normalize().toArray(nor, t * 3);
      for (let e = 0; e < 3; e++) {
        const p = I[t * 3 + e], q = I[t * 3 + ((e + 1) % 3)], k = p < q ? p * 1048576 + q : q * 1048576 + p, o = edge.get(k);
        if (o === undefined) edge.set(k, t * 3 + e); else (near[t * 3 + e] = (o / 3) | 0), (near[o] = t);
      }
    }
    const lay = (l, u, v, level) => {
      const ids = [...new Set(l.flatMap((t) => [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]))];
      let best = null;
      for (let k = 0; k < 16; k++) {
        const s = sin((k / 32) * PI), o = cos((k / 32) * PI), at = new Float32Array(ids.length * 2);
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        ids.forEach((i, j) => { a.fromBufferAttribute(P, i); const p = a.dot(u), q = a.dot(v), X = p * o - q * s, Y = p * s + q * o; at[j * 2] = X; at[j * 2 + 1] = Y; x0 = min(x0, X); x1 = max(x1, X); y0 = min(y0, Y); y1 = max(y1, Y); });
        if (!best || (x1 - x0) * (y1 - y0) < best.w * best.h) { for (let j = 0; j < at.length; j += 2) (at[j] -= x0), (at[j + 1] -= y0); best = { w: x1 - x0, h: y1 - y0, at }; }
      }
      if (best.h > best.w) { const { w, h, at } = best, r = new Float32Array(at.length); for (let j = 0; j < at.length; j += 2) (r[j] = at[j + 1]), (r[j + 1] = w - at[j]); best = { w: h, h: w, at: r }; }
      const full = l.reduce((s, t) => s + area[t], 0) / max(1e-9, best.w * best.h);
      // Rings and hooks leave their middle empty: cut them across, up to four times.
      if (full < 0.5 && l.length > 24 && level < 4) {
        const X = new Map(ids.map((i, j) => [i, best.at[j * 2]])), mid = (t) => X.get(I[t * 3]) + X.get(I[t * 3 + 1]) + X.get(I[t * 3 + 2]) < best.w * 1.5, p = l.filter(mid), q = l.filter((t) => !mid(t));
        if (p.length && q.length) { lay(p, u, v, level + 1); lay(q, u, v, level + 1); return; }
      }
      charts.push({ which, ids, list: l, ...best, k: (item.dense ?? 1) * near2(deepOf(ids)) * roomy(l), area: l.reduce((s, t) => s + area[t], 0) });
    };
    // Skin that stretches (`userData.tight` names the shape it is tightest in) gets room for its larger size.
    const Q = g.morphAttributes.position?.[g.userData.tight], roomy = (l) => {
      if (!Q) return 1;
      let small = 1e-9, large = 0;
      for (const t of l) { a.fromBufferAttribute(Q, I[t * 3]).add(x.fromBufferAttribute(P, I[t * 3])); b.fromBufferAttribute(Q, I[t * 3 + 1]).add(x.fromBufferAttribute(P, I[t * 3 + 1])).sub(a); c.fromBufferAttribute(Q, I[t * 3 + 2]).add(x.fromBufferAttribute(P, I[t * 3 + 2])).sub(a); small += area[t]; large += b.cross(c).length() / 2; }
      return min(1.5, max(1, Math.sqrt(large / small)));
    };
    const deepOf = (ids) => (D ? ids.reduce((q, i) => q + D.getX(i), 0) / ids.length : 0), A = g.attributes.axisdir;
    if (A && [0, 1, 2].some((i) => A.getX(i * 7) || A.getY(i * 7) || A.getZ(i * 7))) {
      // The ring's own axis is what all brushing directions stand square to.
      const X = new Float32Array(n * 3), W = new Float32Array(n * 3), S = new Float32Array(n), R = new Float32Array(n), ok = new Uint8Array(n), C = [0, 0, 0, 0, 0, 0], mid = V(), N = V(); let sum = 0;
      for (let t = 0; t < n; t++) {
        x.set(0, 0, 0); for (let c = 0; c < 3; c++) x.add(a.fromBufferAttribute(A, I[t * 3 + c]));
        N.fromArray(nor, t * 3); x.normalize(); C[0] += x.x * x.x * area[t]; C[1] += x.x * x.y * area[t]; C[2] += x.x * x.z * area[t]; C[3] += x.y * x.y * area[t]; C[4] += x.y * x.z * area[t]; C[5] += x.z * x.z * area[t];
        mid.addScaledVector(a.fromBufferAttribute(P, I[t * 3]), area[t]); sum += area[t];
        x.addScaledVector(N, -x.dot(N)); ok[t] = x.length() > 0.5 ? 1 : 0; x.normalize().toArray(X, t * 3); a.crossVectors(N, x).toArray(W, t * 3);
      }
      mid.divideScalar(sum); const Y = V().set(0.3, 1, 0.2), e1 = V(), e2 = V();
      for (let k = 0; k < 40; k++) Y.set(sum * Y.x - C[0] * Y.x - C[1] * Y.y - C[2] * Y.z, sum * Y.y - C[1] * Y.x - C[3] * Y.y - C[4] * Y.z, sum * Y.z - C[2] * Y.x - C[4] * Y.y - C[5] * Y.z).normalize();
      e1.set(1, 0, 0).addScaledVector(Y, -Y.x).normalize(); e2.crossVectors(Y, e1);
      for (let t = 0; t < n; t++) { // where on the section it looks, 0 = outwards, and where on the ring it lies
        a.fromBufferAttribute(P, I[t * 3]).sub(mid); b.fromArray(X, t * 3); c.crossVectors(Y, b).normalize(); if (c.dot(a) < 0) c.negate();
        N.fromArray(nor, t * 3); S[t] = atan2(N.dot(Y), N.dot(c)); R[t] = atan2(c.dot(e2), c.dot(e1));
      }
      // One closeness for all that looks outwards and one for the inside, so that no step shows where two ribbons meet.
      let deep = 0, many = 1e-9; if (D) for (let t = 0; t < n; t++) if (abs(S[t]) >= ROUND) (deep += (D.getX(I[t * 3]) || 0) * area[t]), (many += area[t]);
      const ps = new Float32Array(n), pr = new Float32Array(n);
      for (const seed of [...area.keys()].sort((p, q) => floor(abs(S[p]) * 2) - floor(abs(S[q]) * 2) || abs(R[p] - 0.4) - abs(R[q] - 0.4))) {
        if (mine[seed] >= 0 || !ok[seed] || area[seed] < 1e-10) continue;
        const list = [seed]; mine[seed] = ++mark; ps[seed] = pr[seed] = 0;
        for (let i = 0; i < list.length; i++) for (let e = 0; e < 3; e++) {
          const o = list[i], t = near[o * 3 + e]; if (t < 0 || mine[t] >= 0 || !ok[t]) continue;
          const s = ps[o] + turn(S[t] - S[o]), r = pr[o] + turn(R[t] - R[o]);
          if (abs(s) < ROUND && abs(r) < LONG) (mine[t] = mark), (ps[t] = s), (pr[t] = r), list.push(t);
        }
        const r = ribbon(list, I, P, X, W);
        charts.push({ which, list, ...r, k: (item.dense ?? 1) * near2(abs(S[seed]) < ROUND ? 0 : deep / many), area: list.reduce((s, t) => s + area[t], 0) * ALONG * ACROSS });
      }
    }
    for (const seed of [...area.keys()].sort((p, q) => area[q] - area[p])) {
      if (mine[seed] >= 0 || area[seed] < 1e-10) continue;
      const list = [seed], N = V().fromArray(nor, seed * 3), id = ++mark;
      mine[seed] = id;
      // Grow, then aim along the middle of what was found and grow once more from there.
      const grow = (lim) => { for (let i = 0; i < list.length; i++) for (let e = 0; e < 3; e++) { const t = near[list[i] * 3 + e]; if (t >= 0 && mine[t] < 0 && nor[t * 3] * N.x + nor[t * 3 + 1] * N.y + nor[t * 3 + 2] * N.z > lim) (mine[t] = id), list.push(t); } };
      grow(max(0.8, item.bend ?? 0));
      N.set(0, 0, 0); for (const t of list) N.addScaledVector(x.fromArray(nor, t * 3), area[t]); N.normalize();
      grow(item.bend ?? 0.55);
      const u = V().set(abs(N.x) < 0.9 ? 1 : 0, abs(N.x) < 0.9 ? 0 : 1, 0).cross(N).normalize();
      lay(list, u, V().crossVectors(N, u), 0);
    }
  });
  // Pieces drop into the sheet like falling blocks: each looks for the lowest place where its own outline fits onto those below.
  for (const o of charts) {
    const at = new Map(o.ids.map((id, j) => [id, j])), I = items[o.which].geometry.index.array, rim = new Map(), m = o.ids.length; // edges with one triangle only are its outline
    for (const t of o.list) for (let c = 0; c < 3; c++) { const p = at.get(I[t * 3 + c]), q = at.get(I[t * 3 + ((c + 1) % 3)]), k = p < q ? p * m + q : q * m + p; if (!rim.delete(k)) rim.set(k, 1); }
    o.rim = Int32Array.from([...rim.keys()].flatMap((k) => [floor(k / m), k % m]));
  }
  const order = [...charts].sort((p, q) => max(q.w, q.h) * q.k - max(p.w, p.h) * p.k), CELL = 4, COLS = floor(size / CELL);
  // Lower and upper outline per column of 4 texels, border included. `r`: 0 as it lies, 1 a quarter turn, 2 and 3 the same upside down.
  const padOf = (o, s) => (max(o.w, o.h) * o.k * s < 60 ? min(pad, 2) : pad); // crumbs may stand closer
  const outline = (o, s, r) => {
    const q = o.k * s, pad = padOf(o, s), W = (r & 1 ? o.h : o.w) * q, H = (r & 1 ? o.w : o.h) * q, n = ceil((W + 2 * pad) / CELL), lo = new Float32Array(n).fill(1e9), hi = new Float32Array(n).fill(-1e9), X = (i) => (r & 1 ? o.at[i * 2 + 1] : o.at[i * 2]) * q, Y = (i) => { const y = (r & 1 ? o.at[i * 2] : o.at[i * 2 + 1]) * q; return r > 1 ? H - y : y; };
    for (let t = 0; t < o.rim.length; t += 2) { // every edge marks the columns it crosses
      const i = o.rim[t], j = o.rim[t + 1];
      let x0 = X(i), y0 = Y(i), x1 = X(j), y1 = Y(j); if (x0 > x1) [x0, y0, x1, y1] = [x1, y1, x0, y0];
      const c0 = floor(x0 / CELL), c1 = min(n - 1, floor((x1 + 2 * pad) / CELL)), k = x1 - x0 > 1e-6 ? (y1 - y0) / (x1 - x0) : 0;
      for (let c = c0; c <= c1; c++) { const a = max(x0, c * CELL - 2 * pad), b = min(x1, (c + 1) * CELL), ya = y0 + k * (max(a, x0) - x0), yb = y0 + k * (max(b, x0) - x0); lo[c] = min(lo[c], ya, yb); hi[c] = max(hi[c], ya, yb); }
    }
    return { n, lo, hi, W, H, r };
  };
  const pack = (s, put) => {
    const top = new Float32Array(COLS);
    for (const o of order) {
      const gap = padOf(o, s), small = max(o.w, o.h) * o.k * s < 60; let best = null, cost = 1e9;
      for (const r of small ? [0, 1] : [0, 1, 2, 3]) {
        const f = outline(o, s, r); if (f.n > COLS) continue;
        for (let x = 0; x + f.n <= COLS; x++) {
          let y = 0; for (let c = 0; c < f.n; c++) { const d = top[x + c] - f.lo[c]; if (d > y) { y = d; if (y + f.H * 0.5 >= cost) break; } }
          const z = y + f.H * 0.5; if (z < cost && ceil(y) + f.H + 2 * gap <= size) (cost = z), (best = { f, x, y: ceil(y) });
        }
      }
      if (!best) return false;
      const { f, x, y } = best; for (let c = 0; c < f.n; c++) if (f.hi[c] > -1e8) top[x + c] = y + f.hi[c] + 2 * gap;
      if (put) Object.assign(o, { x: x * CELL + gap, y: y + gap, r: f.r, H: f.H });
    }
    return true;
  };
  const full = charts.reduce((s, o) => s + o.area * o.k * o.k, 0) / size ** 2;
  let lo = sqrt(0.4 / full), hi = sqrt(0.8 / full);
  for (let i = 0; i < 4; i++) { const m = (lo + hi) / 2; if (pack(m)) lo = m; else hi = m; }
  while (!pack(lo, true)) lo *= 0.93;
  const out = items.map((item, which) => {
    const g = item.geometry, I = g.index.array, from = [], uv = [], index = [];
    for (const o of charts) {
      if (o.which !== which) continue;
      const at = new Map();
      o.ids.forEach((id, j) => { at.set(id, from.length); from.push(id); const q = o.k * lo, a = o.at[j * 2] * q, b = o.at[j * 2 + 1] * q, h = o.r & 1 ? a : b; uv.push((o.x + (o.r & 1 ? b : a)) / size, (o.y + (o.r > 1 ? o.H - h : h)) / size); });
      for (const t of o.list) index.push(at.get(I[t * 3]), at.get(I[t * 3 + 1]), at.get(I[t * 3 + 2]));
    }
    const pick = (q) => { const k = q.itemSize, d = new q.array.constructor(from.length * k); from.forEach((id, i) => { for (let j = 0; j < k; j++) d[i * k + j] = q.array[id * k + j]; }); return new T.BufferAttribute(d, k, q.normalized); };
    const r = new T.BufferGeometry();
    for (const [name, q] of Object.entries(g.attributes)) r.setAttribute(name, pick(q));
    for (const [name, qs] of Object.entries(g.morphAttributes)) r.morphAttributes[name] = qs.map(pick);
    r.morphTargetsRelative = g.morphTargetsRelative;
    r.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    r.setIndex(index);
    r.userData.from = from;
    return r;
  });
  const used = charts.reduce((s, o) => s + o.area * (o.k * lo) ** 2, 0) / size ** 2;
  const per = items.map((_, i) => { const c = charts.filter((o) => o.which === i); return [c.length, +(c.reduce((q, o) => q + (o.w * o.k * lo + 2 * pad) * (o.h * o.k * lo + 2 * pad), 0) / size ** 2).toFixed(4)]; });
  return { geometries: out, texels: lo, pieces: charts.length, used, per };
}
