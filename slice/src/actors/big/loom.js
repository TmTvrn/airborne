// One shared, indexed skin per kind. The sculptor works in each joint’s own
// coordinates, so inverse binds are identity. Only the skeleton moves per copy.
import * as T from 'three';
import { SIZE } from '../../core/config.js';
export const sides = [-1, 1], tau = 2 * Math.PI;
const { sin, cos, abs, sqrt, pow } = Math;
const V = (a) => new T.Vector3(...a);
export const WOOL = 0, LEAF = 1, BARK = 2, GLASS = 3;
function random(seed) {
  return () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
}

// Four UV islands. Height, dye and roughness share grain and raised veins.
// No repeats on leaves: the pale stem always runs from root to tip.
function cloth() {
  const N = 256, L = N * 2, dye = new Uint8Array(L * L * 4), finish = dye.slice(), rand = random(48);
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
    const k = i + L * j, tile = (i >= N ? 1 : 0) + (j >= N ? 2 : 0);
    const u = (i % N) / N, v = (j % N) / N, x = abs(u - .5), grain = rand() - .5;
    const fuzz = .45 * sin(131*u + 63*v + 2*sin(76*v)) + .55 * sin(297*u - 211*v + 2*sin(118*u));
    const pulp = sin(32*u + sin(23*v)) * cos(53*v + 2*sin(17*u));
    const vein = x < .016 * (1.3 - v) || abs(sin(23*v - 12*x + 2*x*x + .15*fuzz)) < .09;
    const ridge = tile === LEAF ? (vein ? 1 : 0) : tile === BARK ? sin(41*u + 2*sin(8*v) + .5*fuzz) : fuzz;
    const flat = tile === GLASS, c = flat ? 255 : 209 + 45 * grain + 12 * pulp + 26 * ridge;
    dye.fill(Math.min(255,c), 4*k, 4*k+3);
    dye[4*k+3] = 255;
    finish.set([flat ? 128 : 108 + 65*grain + 65*ridge + 16*pulp, flat ? 43 : 216 + 24*grain - 16*ridge, 0, 255], k*4);
  }
  const texture = (data) => {
    const t = new T.DataTexture(data, L, L);
    t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipMapLinearFilter;
    t.generateMipmaps = t.needsUpdate = true;
    return t;
  };
  const relief = texture(finish);
  return new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, map: texture(dye),
    bumpMap: relief, bumpScale: .032, roughnessMap: relief, fog: false });
}

function sculpt(build) {
  const positions = [], colors = [], uv = [], indices = [], ids = [], weights = [], rig = [], rand = random(241);
  function joint(name, parent, x = 0, y = 0, z = 0) {
    return rig.push({ name, parent, x, y, z }) - 1;
  }
  function point(b, p, c, tile, u, v, ao = 1) {
    positions.push(...p); colors.push(c.r * ao, c.g * ao, c.b * ao);
    uv.push((tile%2 + .02 + u*.96)/2, ((tile>>1) + .02 + v*.96)/2);
    ids.push(b, 0, 0, 0); weights.push(1, 0, 0, 0);
  }
  function patch(b, color, tile, cols, rows, sample, omit) {
    const c = new T.Color(color), start = positions.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows, [p, ao] = sample(u, v);
      point(b, p, c, tile, u, v, ao);
      if (!i || !j || omit?.(u, v)) continue;
      const k = start + j * (cols + 1) + i;
      indices.push(k-cols-2,k-cols-1,k, k-cols-2,k,k-1);
    }
  }
  function ball(b, color, center, size, tilt = 0, n = 10, tile = WOOL) {
    const p = V(center), s = V(size), c = new T.Color(color), start = positions.length / 3;
    const g = new T.SphereGeometry(1, n, Math.ceil(n*.69));
    const q = new T.Vector3();
    for (let i = 0; i < g.attributes.position.count; i++) {
      q.fromBufferAttribute(g.attributes.position, i);
      const shade = tile === GLASS ? 1 : .85 + .16*q.y + rand()*.08;
      q.multiply(s).applyAxisAngle(new T.Vector3(0,0,1),tilt).add(p);
      point(b, q.toArray(), c, tile, g.attributes.uv.getX(i), g.attributes.uv.getY(i), shade);
    }
    for (const i of g.index.array) indices.push(start+i);
  }
  // The parallel frame follows curved stems without rolling at a vertical tangent.
  function rod(b, color, path, r, end = r, tile = BARK, steps = path.length*2-2, sides = 5) {
    const pts = path.map(V), curve = new T.CatmullRomCurve3(pts);
    const frames = curve.computeFrenetFrames(steps, false);
    patch(b,color,tile,sides,steps,(u,v) => {
      const i = Math.round(steps*v), a = u*tau, radius = r + (end-r)*v;
      return [curve.getPointAt(v).addScaledVector(frames.normals[i],radius*cos(a))
        .addScaledVector(frames.binormals[i],radius*sin(a)).toArray(), .86 + .14*sin(a*2)+rand()*.1];
    });
  }
  // Folded and cupped blade. Nicks and the varying root shadow break up rows.
  function leaf(b,color,base,tip,width,normal,round = .68) {
    const p = V(base), d = V(tip).sub(p), side = d.clone().cross(V(normal)).normalize();
    const face = side.clone().cross(d).normalize(), tint = .84 + rand()*.32;
    patch(b,color,LEAF,4,6,(u,v) => {
      const w = 2*u-1, edge = pow(Math.max(.001,sin(v*Math.PI)),round) * (.87 + rand()*.18);
      const height = sin(v*Math.PI)*(.46 - abs(w)*.32) + .28*v**4;
      return [p.clone().addScaledVector(d,v).addScaledVector(side,width*w*edge)
        .addScaledVector(face,width*height).toArray(), tint*(.48+.6*sqrt(v)+.13*abs(w))];
    });
  }
  build({ joint, ball, rod, leaf, patch, rand });
  const g = new T.BufferGeometry();
  for (const [name, a, n] of [['position', positions,3],['color',colors,3],['uv',uv,2],['skinWeight',weights,4]]) {
    g.setAttribute(name,new T.Float32BufferAttribute(a,n));
  }
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4)); g.setIndex(indices); g.computeVertexNormals();
  return { rig, g };
}

const library = new Map();
let fabric;
export function puppet(kind, build) {
  if (!library.has(kind)) library.set(kind, sculpt(build));
  const { rig, g } = library.get(kind), root = new T.Group(), parts = {}, list = [];
  fabric ??= cloth();
  const paint = fabric.clone(), body = new T.SkinnedMesh(g,paint);
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;
  for (const { name, parent, x, y, z } of rig) {
    const b = new T.Bone();
    (list[parent] ?? body).add(b); b.name = name; b.position.set(x,y,z);
    parts[name] = b; list.push(b);
  }
  const skeleton = new T.Skeleton(list, list.map(() => new T.Matrix4()));
  body.bind(skeleton, new T.Matrix4());
  root.add(body); root.scale.setScalar(SIZE);
  return { root, parts, paint, dispose() { skeleton.dispose(); paint.dispose(); } };
}

export function spring() {
  let x = 0, v = 0;
  return (dt, target) => {
    const h = Math.min(.04, dt);
    v += ((target - x)*95 - v*10)*h;
    x += v*h;
    return x;
  };
}
