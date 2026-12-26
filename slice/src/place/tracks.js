// What is left on the ground: goop that has soaked in, and the one footprint. Both change the moss itself, so its
// pile, its shadows and every lamp go on working on top of them.
//   tracks.stains   { p, r, left 0..1, age } newest last, life.js looks after the list      tracks.print(p, yaw, size)   0 takes it away
import { Vector4 } from 'three';
import { clamp, min } from '../core/math.js';

export const MOST = 6;
export function makeTracks() {
  const u = { uStains: { value: Array.from({ length: MOST }, () => new Vector4()) }, uPrint: { value: new Vector4() } }, stains = [];
  return {
    u, stains,
    add(stain) { stains.push(stain); if (stains.length > MOST) stains.shift(); },
    /** `yaw` is where the toes point, `size` half the length of the sole. */
    print(p, yaw, size) { u.uPrint.value.set(p.x, p.z, yaw, size); },
    clear() { stains.length = 0; u.uPrint.value.w = 0; for (const s of u.uStains.value) s.z = 0; },
    // It dries slowly, after the goop itself is gone.
    tick(dt) { for (const s of stains) s.age += dt; u.uStains.value.forEach((v, i) => { const s = stains[i]; if (s) v.set(s.p.x, s.p.z, s.r * clamp((s.age - 5) / 2), min(1, s.left)); else v.z = 0; }); },
  };
}
/** For the floor, after its pattern: it needs cloud() from there. */
export const TRACKS = `
  uniform vec4 uStains[${MOST}], uPrint;
  vec3 soaked(vec3 c, vec2 p) {
    for (int i = 0; i < ${MOST}; i++) {
      vec4 s = uStains[i]; vec2 d = p - s.xy; float far = length(d); if (s.z < .05 || far > s.z * 1.7) continue;
      // A ragged edge with a dark tide line, crumbs of dried goop inside, a few drops around it.
      float a = atan(d.y, d.x) + s.x, q = far / s.z + .34 * (cloud(p * 1.3) - .5) + .09 * sin(a * 5.) + .06 * sin(a * 11. + s.y);
      float in_ = smoothstep(1.02, .86, q), tide = in_ * smoothstep(.62, .92, q), drops = smoothstep(.72, .8, cloud(p * 2.1 + s.xy)) * smoothstep(1.65, 1.1, q) * (1. - in_);
      float crust = smoothstep(.45, .8, cloud(p * 3.4 + 7.));
      c = mix(c, dot(c, vec3(.4, .45, .15)) * mix(vec3(.62, .86, .3), vec3(1.05, 1.5, .42), crust * .7), s.w * max(in_ * .68, drops * .55)) * (1. - .38 * s.w * tide);
    }
    return c;
  }
  // One sole and three toes, pressed into the moss.
  float pressed(vec2 q) {
    float rough = .1 * (cloud(q * 5.) - .5), deep = smoothstep(1.04, .8, length(q / vec2(.8, .95)) + rough);
    for (int i = -1; i <= 1; i++) { float t = float(i); deep = max(deep, smoothstep(1.08, .72, length((q - vec2(1.36 - .24 * t * t, t * .86)) / vec2(.5, .36)) + rough)); }
    return deep;
  }
  vec3 trodden(vec3 c, vec2 p) {
    vec2 d = p - uPrint.xy; if (uPrint.w < .1 || dot(d, d) > 8. * uPrint.w * uPrint.w) return c;
    float s = sin(uPrint.z), k = cos(uPrint.z); vec2 q = vec2(d.x * k + d.y * s, d.y * k - d.x * s) / uPrint.w;
    // The rim towards the light throws its shade in, the far one catches it.
    float deep = pressed(q), slope = deep - pressed(q + .09 * vec2(k - s, -k - s));
    return c * (1. - .62 * deep) * (1. + 1.1 * slope);
  }`;
