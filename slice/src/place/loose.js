// Things that hang. Each piece knows the point it hangs from, the graphics card swings it around that point.
//   hang(geometry, { at, tint, light, give, flap, phase })   geometry is built around the hook at 0,0,0
//     light  glows by itself      give  how far it swings      flap  how much the cloth ripples away from the hook
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, cos, makeRandom, sin } from '../core/math.js';
import { skin } from '../skin/index.js';

const SWING = `
  float phase = hook.w, far = position.y - hook.y;
  float angle = loose.x * (uLean * .85 + .05 * sin(uTime * 1.3 + phase) + .03 * sin(uTime * 2.1 + phase * 1.7));
  vec3 arm = position - hook.xyz;
  float ripple = loose.y * (sin(uTime * (3.2 + 5. * abs(uLean)) + phase + arm.z * 1.1 + far * .9) * (.10 + .32 * abs(uLean)));
  arm.x += ripple * min(3., -far); arm.z += ripple * .45 * min(3., -far);
  float ca = cos(angle), sa = sin(angle);
  arm = vec3(arm.x, arm.y * ca + arm.z * sa, arm.z * ca - arm.y * sa);`;

export function loose(group, breeze, cloth = 'wool') {
  const lit = [], lamps = [], color = new T.Color(), rnd = makeRandom(55);
  function hang(geometry, { at, tint, light = false, give = 1, flap = 0, phase = rnd(9) }) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, { position: p, uv } = g.attributes, n = p.count, colors = new Float32Array(n * 3), hook = new Float32Array(n * 4), slack = new Float32Array(n * 2);
    g.translate(at.x, at.y, at.z); g.computeVertexNormals();
    for (let i = 0; i < n; i++) {
      color.set(typeof tint === 'function' ? tint(uv.getX(i), uv.getY(i)) : tint).toArray(colors, i * 3);
      hook.set([at.x, at.y, at.z, phase], i * 4); slack.set([give, flap], i * 2);
    }
    if (flap) for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * 2.5, uv.getY(i) * 2.5); // a finer weave on cloth
    g.setAttribute('color', new T.BufferAttribute(colors, 3)); g.setAttribute('hook', new T.BufferAttribute(hook, 4)); g.setAttribute('loose', new T.BufferAttribute(slack, 2));
    (light ? lamps : lit).push(g);
  }
  function finish() {
    for (const [pieces, glows] of [[lit, false], [lamps, true]]) {
      if (!pieces.length) continue;
      const material = glows ? new T.MeshBasicMaterial() : skin(cloth).clone();
      material.vertexColors = true; material.side = T.DoubleSide;
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = breeze.u.uTime; shader.uniforms.uLean = breeze.u.uLean;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 hook; attribute vec2 loose; uniform float uTime, uLean;').replace('#include <begin_vertex>', `${SWING}\nvec3 transformed = hook.xyz + arm;`);
      };
      const mesh = new T.Mesh(mergeGeometries(pieces), material);
      mesh.name = glows ? 'Lights that hang' : 'Things that hang'; mesh.receiveShadow = !glows; group.add(mesh);
    }
  }
  return { hang, finish };
}

/** A line that sags between two points, as a curve to hang things on. */
export function slack(a, b, sag) {
  const point = (t) => a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t), 0));
  return { point, points: Array.from({ length: 9 }, (_, i) => point(i / 8)) };
}

/** Cloth cut as a strip: `left(v)` and `right(v)` are its edges, v runs down from the hook. */
export function strip(left, right, long, across = 4, down = 6, x = 0, tilt = 0) {
  const g = new T.PlaneGeometry(1, 1, across, down), { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) { const v = 1 - uv.getY(i), z = left(v) + (right(v) - left(v)) * uv.getX(i) + x, y = -v * long; p.setXYZ(i, 0.09 * sin(z * 2.3) + 0.05 * cos(v * 9), y * cos(tilt) - z * sin(tilt), z * cos(tilt) + y * sin(tilt)); }
  return g;
}
export const lathe = (profile, sides = 12) => new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), sides);
export const ball = (r, x = 0, y = 0, z = 0) => new T.SphereGeometry(r, 7, 5).translate(x, y, z);
export const rod = (from, to, r, r2 = r, sides = 5) => new T.TubeGeometry(new T.LineCurve3(from, to), 1, (r + r2) / 2, sides);
