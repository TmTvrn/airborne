// One shared, indexed skin per kind. The sculptor works in each joint’s own
// coordinates, so inverse binds are identity. Only the skeleton moves per copy.
import * as T from 'three';
import { distanceLight } from '../distance.js';
import { SIZE, KIND } from '../../core/config.js';
import { everySecond, twoSkins, wear } from './thrift.js';
export const sides = [-1, 1], tau = 2 * Math.PI;
const { sin, cos, abs, pow } = Math;
const V = (a) => new T.Vector3(...a);
const axisZ = new T.Vector3(0,0,1);
import { struckLight } from '../struck.js';
import { cloth, sky, WOOL, LEAF, BARK, GLASS } from './patina.js';
export { WOOL, LEAF, BARK, GLASS, WING, CORD, HIDE, FELT } from './patina.js';
function random(seed) {
  return () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
}

function sculpt(build) {
  const seams = [], positions = [], colors = [], uv = [], indices = [], thrifty = [], ids = [], weights = [], rig = [], rand = random(241);
  function joint(name, parent, x = 0, y = 0, z = 0) {
    return rig.push({ name, parent, x, y, z }) - 1;
  }
  function point(b, p, c, tile, u, v, ao = 1) {
    positions.push(...p); colors.push(c.r * ao, c.g * ao, c.b * ao);
    uv.push((tile%4 + .04 + u*.92)/4, ((tile>>2) + .04 + v*.92)/2);
    ids.push(b, 0, 0, 0); weights.push(1, 0, 0, 0);
  }
  function patch(b, color, tile, cols, rows, sample, omit, fewer) {
    const c = new T.Color(color), start = positions.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows, [p, ao] = sample(u, v);
      point(b, p, c, tile, u, v, ao);
      if (!i || !j || omit?.(u, v)) continue;
      const k = start + j * (cols + 1) + i;
      indices.push(k-cols-2,k-cols-1,k, k-cols-2,k,k-1);
      if (!fewer) thrifty.push(...indices.slice(-6));
    }
    if (!fewer) return;
    const [us, vs] = fewer, id = (i, j) => start + vs[j]*(cols+1) + us[i];
    for (let j = 1; j < vs.length; j++) for (let i = 1; i < us.length; i++) {
      thrifty.push(id(i-1,j-1),id(i,j-1),id(i,j), id(i-1,j-1),id(i,j),id(i-1,j));
    }
  }
  function ball(b, color, center, size, tilt = 0, n = 10, tile = WOOL, shape) {
    const p = V(center), s = V(size), c = new T.Color(color), start = positions.length / 3;
    const g = new T.SphereGeometry(1, n, Math.ceil(n*.69));
    const q = new T.Vector3();
    for (let i = 0; i < g.attributes.position.count; i++) {
      q.fromBufferAttribute(g.attributes.position, i);
      const shade = tile === GLASS ? 1 : (.83 + .21*q.y + rand()*.08)*(shape?.(q) ?? 1);
      if (i%(n+1)===n) seams.push(start+i-n,start+i);
      q.multiply(s).applyAxisAngle(axisZ,tilt).add(p);
      point(b, q.toArray(), c, tile, g.attributes.uv.getX(i), g.attributes.uv.getY(i), shade);
    }
    for (const i of g.index.array) { indices.push(start+i); thrifty.push(start+i); }
  }
  // The parallel frame follows curved stems without rolling at a vertical tangent.
  function rod(b, color, path, r, end = r, tile = BARK, steps = path.length*2-2, sides = 5) {
    const pts = path.map(V), curve = new T.CatmullRomCurve3(pts);
    curve.arcLengthDivisions = steps*3;
    const frames = curve.computeFrenetFrames(steps, false);
    const centers = curve.getSpacedPoints(steps);
    for(let i=0;i<=steps;i++) {
      const k = positions.length/3 + i*(sides+1);
      seams.push(k,k+sides);
    }
    patch(b,color,tile,sides,steps,(u,v) => {
      const i = Math.round(steps*v), a = u*tau, radius = r + (end-r)*v;
      return [centers[i].clone().addScaledVector(frames.normals[i],radius*cos(a))
        .addScaledVector(frames.binormals[i],radius*sin(a)).toArray(), .76 + .15*sin(a*2)+rand()*.15];
    }, null, [Array.from({ length: sides+1 }, (_, i) => i), everySecond(steps)]);
  }
  // Folded and cupped blade. Nicks and the varying root shadow break up rows.
  function leaf(b,color,base,tip,width,normal,round = .68) {
    const p = V(base), d = V(tip).sub(p), side = d.clone().cross(V(normal)).normalize();
    const face = side.clone().cross(d).normalize(), tint = .73 + rand()*.48, curl = rand();
    const rows = width > .32 ? 9 : width > .20 ? 6 : 5;
    const cols = width > .2 ? 4 : 2, nick = .42+rand()*.48, torn = rand()>.54 ? 1 : -1;
    patch(b,color,LEAF,cols,rows,(u,v) => {
      const w = 2*u-1, edge = pow(Math.max(.001,sin(v*Math.PI)),round) * (1 + rand()*.18)
        * (w===torn && abs(v-nick)<.08 ? .78 : 1);
      const height = sin(v*Math.PI)*(.67 - abs(w)*.59) + (.18+.51*curl)*v**4 + .12*sin(19*v+curl*7)*w;
      return [p.clone().addScaledVector(d,v).addScaledVector(side,width*w*edge)
        .addScaledVector(face,width*height).toArray(), tint*(.096+1.08*v**1.38+.12*abs(w)+.084*cos(w*6))];
    }, null, [everySecond(cols), everySecond(rows)]);
  }
  // A secondary joint can drive a continuous patch across a hinge. Both
  // bones use the same rest origin, so the blend never changes the bind pose.
  function blend(b, child, weight) {
    for (let i=0;i<ids.length;i+=4) {
      if (ids[i]!==b) continue;
      const t=weight(positions[3*i/4+2],positions[3*i/4]);
      if (!t) continue;
      ids[i+1]=child;
      weights[i]=1-t; weights[i+1]=t;
    }
  }
  build({ joint, ball, rod, leaf, patch, rand, blend });
  const g = new T.BufferGeometry();
  for (const [name, a, n] of [['position', positions,3],['color',colors,3],['uv',uv,2],['skinWeight',weights,4]]) {
    g.setAttribute(name,new T.Float32BufferAttribute(a,n));
  }
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4)); g.setIndex(indices); g.computeVertexNormals();
  const normals=g.attributes.normal, a=new T.Vector3(), b=new T.Vector3();
  for(let i=0;i<seams.length;i+=2) {
    const l=seams[i], r=seams[i+1];
    a.fromBufferAttribute(normals,l).add(b.fromBufferAttribute(normals,r)).normalize();
    normals.setXYZ(l,a.x,a.y,a.z); normals.setXYZ(r,a.x,a.y,a.z);
  }
  sky(g,rig);
  return { rig, g, skins: twoSkins(g, thrifty) };
}

const library = new Map();
let fabric;
export function prepare(kind,build) {
  if (!library.has(kind)) library.set(kind, sculpt(build));
  fabric ??= cloth(random(48));
  return library.get(kind);
}

/** `struckJoint`: a shader expression for how hard a single joint has just been struck. */
export function puppet(kind, build, struckJoint) {
  const { rig, g, skins } = prepare(kind,build), root = new T.Group(), parts = {}, list = [];
  const paint = fabric.clone(), body = new T.SkinnedMesh(g,paint); paint.userData = {};
  // Scatter some of the dyed light through the thin pulp. Keep the
  // eyes black and give warning tips a readable core in shadow.
  const flying = KIND[kind]?.fly || KIND[kind]?.boss || kind==='piper'; // seen from far away, all of them
  paint.customProgramCacheKey = () => flying ? 'airborne' : 'walker';
  paint.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = texture2D(roughnessMap,vRoughnessMapUv).a;')
      .replace('#include <opaque_fragment>', `
      bool glass = vMapUv.x > 0.75 && vMapUv.y < 0.5;
      bool wing = vMapUv.x < 0.25 && vMapUv.y > 0.5;
      float fuzz = 1.0 - abs(dot(normalize(vViewPosition),normal));
      outgoingLight += diffuseColor.rgb * (glass ? .36 : (wing ? .25 : .064));
      outgoingLight += sqrt(diffuseColor.rgb) * roughnessFactor * fuzz*fuzz * .16;
      #include <opaque_fragment>
    `);
    struckLight(shader, paint, struckJoint);
    distanceLight(shader, flying ? { rim: 1.15, from: 30 } : { glow: .7, rim: .7 });
  };
  body.receiveShadow = true;
  wear(body, skins, KIND[kind]?.boss);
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
