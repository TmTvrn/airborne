// Solids for toys: faceted blocks, cut plates and turned parts, every one with a
// narrow bevel that knows it is an edge. All parts of one toy go into one mesh.
import * as T from 'three';

const { cos, sin, min, max, abs, PI, hypot } = Math;
const EPS = 1e-4;
const V = (x, y, z) => new T.Vector3(x, y, z);

// The flat faces around a set of corner points.
function hull(points) {
  const faces = [],
    a = V(),
    b = V(),
    n = points.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        const nor = a.subVectors(points[j], points[i]).cross(b.subVectors(points[k], points[i])).clone();
        if (nor.lengthSq() < 1e-9) continue;
        nor.normalize();
        let d = nor.dot(points[i]),
          lo = 0,
          hi = 0;
        for (const p of points) {
          const e = nor.dot(p) - d;
          if (e > EPS * 10) hi++;
          else if (e < -EPS * 10) lo++;
          if (lo && hi) break;
        }
        if (lo && hi) continue;
        if (hi) {
          nor.negate();
          d = -d;
        }
        if (faces.some((f) => f.n.dot(nor) > 1 - 1e-6 && abs(f.d - d) < EPS * 20)) continue;
        const on = [];
        points.forEach((p, q) => abs(nor.dot(p) - d) <= EPS * 12 && on.push(q));
        const mid = on.reduce((s, q) => s.add(points[q]), V()).divideScalar(on.length),
          u = V().subVectors(points[on[0]], mid).normalize(),
          v = V().crossVectors(nor, u),
          turn = (q) => Math.atan2(a.subVectors(points[q], mid).dot(v), a.dot(u));
        on.sort((p, q) => turn(p) - turn(q));
        // Drop points in the middle of a straight side.
        const ids = on.filter((q, i) => {
          const p = points[on[(i + on.length - 1) % on.length]],
            r = points[on[(i + 1) % on.length]];
          return a.subVectors(points[q], p).normalize().cross(b.subVectors(r, points[q]).normalize()).length() > 1e-3;
        });
        faces.push({ n: nor, d, ids });
      }
  return faces;
}

export class Toy {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.kind = [];
    this.bone = [];
    this.index = [];
    this.now = 0;
  }
  // The joint that the next parts hang on.
  on(bone) {
    this.now = bone;
    return this;
  }
  put(p, n, o, edge) {
    const m = o.at;
    if (m) {
      p = p.clone().applyMatrix4(m);
      n = n.clone().transformDirection(m);
    }
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    const c = o.paint.color;
    this.col.push(c.r, c.g, c.b);
    this.kind.push(edge * (o.wear ?? 1), o.paint.metal, o.paint.rough, o.paint.glow);
    this.bone.push(this.now);
    return this.pos.length / 3 - 1;
  }
  tri(a, b, c) {
    this.index.push(a, b, c);
  }
  // A faceted solid given by its corners.
  block(points, o) {
    const P = points.map((p) => (p.isVector3 ? p : V(...p))),
      F = hull(P),
      b = o.bevel ?? 0.04,
      sides = new Map(),
      caps = P.map(() => []);
    for (const f of F) {
      const L = f.ids.length,
        e = f.ids.map((q, i) => V().subVectors(P[f.ids[(i + 1) % L]], P[q]).normalize()),
        inward = e.map((d) => V().crossVectors(f.n, d)),
        mid = f.ids.reduce((s, q) => s.add(P[q]), V()).divideScalar(L),
        room = min(...f.ids.map((q, i) => inward[i].dot(V().subVectors(mid, P[q])))),
        b1 = min(b, room * 0.45),
        b2 = min(b1 + (o.band ?? b * 1.8), room * 0.8),
        ring = (w, edge) =>
          f.ids.map((q, i) => {
            const m0 = inward[(i + L - 1) % L],
              m1 = inward[i],
              k = w / max(0.2, 1 + m0.dot(m1));
            return this.put(V().addVectors(m0, m1).multiplyScalar(k).add(P[q]), f.n, o, edge);
          });
      const r1 = ring(b1, 1),
        r2 = ring(b2, 0);
      for (let i = 0; i < L; i++) {
        const j = (i + 1) % L;
        this.tri(r1[i], r1[j], r2[j]);
        this.tri(r1[i], r2[j], r2[i]);
        if (i > 1) this.tri(r2[0], r2[i - 1], r2[i]);
        const [p, q] = [f.ids[i], f.ids[j]],
          key = p < q ? `${p},${q}` : `${q},${p}`;
        if (sides.has(key)) {
          const [c, d] = sides.get(key);
          this.tri(r1[j], r1[i], c);
          this.tri(r1[j], c, d);
        } else sides.set(key, [r1[j], r1[i]]);
        caps[p].push({ v: r1[i], n: f.n });
      }
    }
    caps.forEach((c) => {
      if (c.length < 3) return;
      const n = c.reduce((s, x) => s.add(x.n), V()).normalize(),
        u = V().copy(c[0].n).addScaledVector(n, -n.dot(c[0].n)).normalize(),
        v = V().crossVectors(n, u);
      c.sort((x, y) => Math.atan2(x.n.dot(v), x.n.dot(u)) - Math.atan2(y.n.dot(v), y.n.dot(u)));
      for (let i = 2; i < c.length; i++) this.tri(c[0].v, c[i - 1].v, c[i].v);
    });
    return this;
  }
  box(x, y, z, w, h, d, o) {
    const p = [];
    for (const i of [-0.5, 0.5]) for (const j of [-0.5, 0.5]) for (const k of [-0.5, 0.5]) p.push([x + i * w, y + j * h, z + k * d]);
    return this.block(p, o);
  }
  // A plate cut to an outline in x and y, from z0 to z1, with holes.
  plate(line, z0, z1, o, holes = []) {
    const b = o.bevel ?? 0.04,
      band = o.band ?? b * 1.8,
      all = [line, ...holes].map((l, h) => {
        const L = l.map(([x, y]) => new T.Vector2(x, y));
        if (T.ShapeUtils.isClockWise(L) !== h > 0) L.reverse();
        const m = L.length,
          out = L.map((p, i) => {
            const q = L[(i + 1) % m],
              l2 = hypot(q.x - p.x, q.y - p.y) || 1;
            return new T.Vector2((q.y - p.y) / l2, (p.x - q.x) / l2);
          }),
          inset = (w) =>
            L.map((p, i) => {
              const a = out[(i + m - 1) % m],
                c = out[i],
                k = w / max(0.35, 1 + a.dot(c));
              return new T.Vector2(p.x - (a.x + c.x) * k, p.y - (a.y + c.y) * k);
            });
        return { L, m, out, r1: inset(b), r2: inset(b + band) };
      });
    for (const s of [1, -1]) {
      const z = s > 0 ? z1 : z0,
        n = V(0, 0, s),
        lay = (r, e) => r.map((p) => this.put(V(p.x, p.y, z), n, o, e)),
        inner = [];
      for (const c of all) {
        const a = lay(c.r1, 1),
          d = lay(c.r2, o.face ?? 0);
        c[s] = a;
        inner.push(...d);
        for (let i = 0; i < c.m; i++) {
          const j = (i + 1) % c.m;
          if (s > 0) {
            this.tri(a[i], a[j], d[j]);
            this.tri(a[i], d[j], d[i]);
          } else {
            this.tri(a[j], a[i], d[j]);
            this.tri(a[i], d[i], d[j]);
          }
        }
      }
      for (const [i, j, k] of T.ShapeUtils.triangulateShape(all[0].r2, all.slice(1).map((c) => c.r2)))
        if (s > 0) this.tri(inner[i], inner[j], inner[k]);
        else this.tri(inner[i], inner[k], inner[j]);
    }
    const deep = z1 - z0 > 6 * b && !o.bareSides,
      rows = deep ? [[z1 - b, 1], [z1 - b - band, 0], [z0 + b + band, 0], [z0 + b, 1]] : [[z1 - b, 1], [z0 + b, 1]],
      soft = (p, q) => (p.dot(q) > 0.8 ? new T.Vector2().addVectors(p, q).normalize() : null);
    for (const c of all)
      for (let i = 0; i < c.m; i++) {
        const j = (i + 1) % c.m,
          na = soft(c.out[(i + c.m - 1) % c.m], c.out[i]) ?? c.out[i],
          nb = soft(c.out[i], c.out[j]) ?? c.out[i],
          side = rows.map(([z, e]) => [this.put(V(c.L[i].x, c.L[i].y, z), V(na.x, na.y, 0), o, e), this.put(V(c.L[j].x, c.L[j].y, z), V(nb.x, nb.y, 0), o, e)]),
          k = side.at(-1);
        this.tri(c[1][i], side[0][0], c[1][j]);
        this.tri(c[1][j], side[0][0], side[0][1]);
        for (let r = 1; r < side.length; r++) {
          this.tri(side[r - 1][0], side[r][0], side[r - 1][1]);
          this.tri(side[r - 1][1], side[r][0], side[r][1]);
        }
        this.tri(k[0], c[-1][i], k[1]);
        this.tri(k[1], c[-1][i], c[-1][j]);
      }
    return this;
  }
  // A turned part: [radius, height, edge] from the bottom up, around y.
  turned(line, n, o) {
    const rows = line.map(([r, y, e = 0], i) => {
      const p = line[max(0, i - 1)],
        q = line[min(line.length - 1, i + 1)],
        nx = q[1] - p[1],
        ny = p[0] - q[0],
        l = hypot(nx, ny) || 1,
        row = [];
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * 2 * PI;
        row.push(this.put(V(sin(a) * r, y, cos(a) * r), V((sin(a) * nx) / l, ny / l, (cos(a) * nx) / l), o, e));
      }
      return row;
    });
    for (let i = 1; i < rows.length; i++)
      for (let k = 0; k < n; k++) {
        const [a, b, c, d] = [rows[i - 1][k], rows[i - 1][k + 1], rows[i][k + 1], rows[i][k]];
        if (line[i - 1][0] > 1e-6) this.tri(a, b, c);
        if (line[i][0] > 1e-6) this.tri(a, c, d);
      }
    return this;
  }
  // A bent rod along points.
  hose(points, r, n, o) {
    const line = new T.CatmullRomCurve3(points.map((p) => V(...p))),
      N = o.steps ?? 8,
      f = line.computeFrenetFrames(N, false),
      rows = [];
    for (let i = 0; i <= N; i++) {
      const c = line.getPoint(i / N),
        row = [];
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * 2 * PI,
          d = V().addScaledVector(f.normals[i], cos(a)).addScaledVector(f.binormals[i], sin(a));
        row.push(this.put(c.clone().addScaledVector(d, r), d, o, 0.35));
      }
      rows.push(row);
    }
    for (let i = 1; i <= N; i++)
      for (let k = 0; k < n; k++) {
        this.tri(rows[i - 1][k], rows[i - 1][k + 1], rows[i][k + 1]);
        this.tri(rows[i - 1][k], rows[i][k + 1], rows[i][k]);
      }
    return this;
  }
  // A flat cut-out of paint, a hair above the surface, with a thin bare line around it.
  decal(line, z, o, bare) {
    const L = line.map(([x, y]) => new T.Vector2(x, y));
    if (T.ShapeUtils.isClockWise(L)) L.reverse();
    const m = L.length,
      n = V(0, 0, 1),
      grow = (w) =>
        L.map((p, i) => {
          const q = L[(i + 1) % m],
            r = L[(i + m - 1) % m],
            a = new T.Vector2(p.y - r.y, r.x - p.x).normalize(),
            c = new T.Vector2(q.y - p.y, p.x - q.x).normalize(),
            k = w / max(0.3, 1 + a.dot(c));
          return new T.Vector2(p.x + (a.x + c.x) * k, p.y + (a.y + c.y) * k);
        }),
      lay = (pts, zz, oo) => {
        const v = pts.map((p) => this.put(V(p.x, p.y, zz), n, oo, 0));
        for (const [i, j, k] of T.ShapeUtils.triangulateShape(pts, [])) this.tri(v[i], v[j], v[k]);
      };
    if (bare) lay(grow(0.022), z, { ...o, paint: bare });
    lay(L, z + 0.008, o);
    return this;
  }
  geometry(skinned = true) {
    const g = new T.BufferGeometry(),
      n = this.pos.length / 3;
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.setAttribute('kind', new T.Float32BufferAttribute(this.kind, 4));
    if (skinned) {
      const i = new Uint16Array(n * 4),
        w = new Float32Array(n * 4);
      this.bone.forEach((b, k) => {
        i[k * 4] = b;
        w[k * 4] = 1;
      });
      g.setAttribute('skinIndex', new T.BufferAttribute(i, 4));
      g.setAttribute('skinWeight', new T.BufferAttribute(w, 4));
    }
    g.setIndex(this.index);
    return g;
  }
}

export const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(s, s, s));
export const circle = (r, n, x = 0, y = 0, from = 0) => Array.from({ length: n }, (_, i) => [x + r * cos(from + (i / n) * 2 * PI), y + r * sin(from + (i / n) * 2 * PI)]);
export function cog(teeth, root, tip, wide = 0.5, narrow = 0.36) {
  const p = [];
  for (let i = 0; i < teeth; i++)
    for (const [k, r] of [[-wide / 2, root], [-narrow / 2, tip], [narrow / 2, tip], [wide / 2, root]]) {
      const a = ((i + k) / teeth) * 2 * PI;
      p.push([r * cos(a), r * sin(a)]);
    }
  return p;
}
