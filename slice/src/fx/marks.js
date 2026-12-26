// Where to hit a boss. An open weak part wears a soft halo and a ring of glow-worms that close in on it
// while it threatens. One draw for all of them, over everything, because a weak spot behind a rope is unfair.
import * as T from 'three';
import { AMBER, CAMERA } from '../core/config.js';
import { V, clamp, max } from '../core/math.js';

const MOST = 12;
export function makeMarks(scene) {
  const geo = new T.PlaneGeometry(2, 2), state = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); // open, threat, hit, own beat
  geo.setAttribute('state', state);
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, uniforms: { time: { value: 0 }, calm: { value: new T.Color('#ffdf9e') }, hot: { value: new T.Color(AMBER) } },
    vertexShader: 'attribute vec4 state; varying vec4 s; varying vec2 q; void main() { s = state; q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float time; uniform vec3 calm, hot; varying vec4 s; varying vec2 q;
      void main() {
        float r = length(q), ring = mix(.86, .64, s.y) + .025 * sin(time * 5. + s.w), n = 9.;
        float a = atan(q.y, q.x) + time * (.7 + 2.2 * s.y) + s.w, k = a * n / 6.2831853, cell = (fract(k) - .5) * 6.2831853 * ring / n;
        float d = sqrt(cell * cell + (r - ring) * (r - ring)), beat = .75 + .25 * sin(time * 9. + floor(k) * 2.4), size = .05 + .02 * s.y;
        float worm = smoothstep(size, size * .6, d), rim = smoothstep(size + .035, size, d);
        float line = smoothstep(.022, .008, abs(r - ring)), glow = exp(-pow((r - ring) * 8., 2.)) * .3;
        float hit = s.z * smoothstep(.09, .0, abs(r - .35 - .6 * (1. - s.z)));
        vec3 c = mix(calm, hot, s.y);
        // Dark rims, so the ring reads on pale fog as well as on a bright patchwork.
        gl_FragColor = vec4(mix(vec3(.09, .02, .1), mix(c, vec3(1., .97, .85), worm * .45 * beat), max(max(worm, line * .8), max(glow * 2., hit))), max(max(rim * .95, line * .65), max(glow, hit)) * s.x);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.InstancedMesh(geo, mat, MOST), at = V(), size = V(), look = new T.Matrix4().lookAt(V(...CAMERA.at), V(...CAMERA.to), V(0, 1, 0)), turn = new T.Quaternion().setFromRotationMatrix(look), m = new T.Matrix4();
  mesh.name = 'weak spots'; mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.count = 0;
  scene.add(mesh);
  const known = new Map();
  return {
    clear() { known.clear(); },
    draw(w, dt) {
      let n = 0;
      for (const e of w.foes) {
        if (!e.parts || e.dead || e.t < 0) continue;
        const threat = e.s === 'tell' ? max(0, e.wind) : 0;
        for (const part of e.parts) {
          const key = `${e.id}:${part.id}`, mine = known.get(key) ?? { open: 0, hit: 0, hp: part.hp };
          known.set(key, mine);
          mine.open += ((part.dead ? 0 : part.open ?? 0) - mine.open) * clamp(dt * 9);
          if (part.hp < mine.hp) mine.hit = 1;
          mine.hp = part.hp; mine.hit = max(0, mine.hit - dt * 3.5);
          if (n >= MOST || !part.p || mine.open < 0.04) continue;
          const r = (part.r ?? 1.5) * 1.55 * (0.8 + 0.2 * mine.open);
          mesh.setMatrixAt(n, m.compose(at.copy(part.p), turn, size.set(r, r, r)));
          state.setXYZW(n++, mine.open, threat, mine.hit, (part.p.z + n) % 6.28);
        }
      }
      mesh.count = n; mesh.visible = n > 0;
      mat.uniforms.time.value = w.t;
      mesh.instanceMatrix.needsUpdate = state.needsUpdate = true;
    },
  };
}
