// What the four bosses share: one skinned draw whose joints can each glow, go sooty or light up when they are struck,
// and the small memory of which part was open, hit or lost a moment ago.
//
// What the bodies read from a foe: p, yaw, v, phase 1..3, s 'tell' with wind 0..1, timer < 0 right after a blow, flash, and
// parts [{ id, p (world), r, hp, open 0..1, dead }]. A part is drawn where its p is. Where it looks best, in world units
// from foe.p, first number towards the nose:
//   airship  p at the middle of the hull, y 9 to 11. Balloons (ids start with b) r 2.8: 7.7 aside and 8.8 up, 0 and 8.3, then 10.7 aside
//            and 14.8 up, 3.7 and 15.4. Hatches (any other id) r 1.6: 3.7 forward, 1.2 down, 4.8 aside and in the middle
//   tower    p.y 2. Five parts from the bottom up (an id with 'bomb' in it is left out), 4.3 apart, the last one is the three
//            gliders. The lowest living one shows its sole while open > 0: 5 forward, 0.8 up, 2.8 aside, side by foe.foot -1|1
//   kite     p is the head. Seven parts, front to back, r about 2, 3.8 to 4.5 apart
//   double   p.y 2. Any spots, up to five: 5 forward, 4 to 9 up. The one called nose is the bell, about 11 forward and 4 to 9 up
// `foe.down` is set by the troupe after the last blow and counts the seconds of the fall.
import * as T from 'three';
import { AMBER } from '../../core/config.js';
import { clamp } from '../../core/math.js';
import { puppet } from '../big/loom.js';

const amber = new T.Color(AMBER).toArray(), UP = new T.Vector3(0, 1, 0);

/** The puppet of loom.js plus tone(joint, glow, soot, struck): light and dirt for one joint instead of the whole sheet. */
export function bossRig(kind, build) {
  const rig = puppet(kind, build, 'vTone.g'), names = Object.keys(rig.parts), index = new Map(names.map((n, i) => [n, i]));
  // Joints may share a name on purpose (the crew), so rows are found through the skeleton, not by counting names.
  const bones = rig.root.getObjectByProperty('isSkinnedMesh', true).skeleton.bones;
  bones.forEach((b, i) => { if (rig.parts[b.name] === b) index.set(b.name, i); });
  const data = new Float32Array(bones.length * 4), sheet = new T.DataTexture(data, bones.length, 1, T.RGBAFormat, T.FloatType);
  const { paint } = rig, cloth = paint.onBeforeCompile;
  sheet.needsUpdate = true;
  paint.customProgramCacheKey = () => 'boss';
  paint.onBeforeCompile = (shader) => {
    cloth(shader);
    shader.uniforms.tones = { value: sheet };
    shader.vertexShader = 'uniform highp sampler2D tones; varying vec4 vTone;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vTone = texelFetch(tones, ivec2(int(skinIndex.x + .5), 0), 0);');
    shader.fragmentShader = 'varying vec4 vTone;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05,.035,.06) + .22 * vec3(dot(diffuseColor.rgb, vec3(.33))), vTone.a);')
      // After the tone curve, which would bleach a bright amber into cream just when it has to be amber.
      .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
        float glow = vTone.r;
        if (glow > .001) { float form = dot(gl_FragColor.rgb, vec3(.33)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${amber.map((x) => x.toFixed(4))}) * (.62 + .6 * form), clamp(glow, 0., 1.) * .88); }`);
  };
  function tone(name, glow = 0, soot = 0, struck = 0) {
    const i = index.get(name) * 4;
    data[i] = glow; data[i + 1] = struck; data[i + 3] = soot;
    sheet.needsUpdate = true;
  }
  const dispose = rig.dispose;
  return { ...rig, tone, dispose() { sheet.dispose(); dispose(); } };
}

/** Ages of the parts, in seconds since they broke, and how far a door or a knot really stands open.
    A part that already is broken when it is first seen has been broken for a long time. */
export function memory() {
  const seen = new Map();
  return {
    of(part) {
      let m = seen.get(part.id);
      if (!m) seen.set(part.id, m = { age: part.dead ? 9 : -1, open: part.open ?? 0, hp: part.hp, hit: 0, snap: 0, calm: 1 });
      if (part.dead && m.age < 0) m.age = 0;
      if (!part.dead) m.age = -1;
      return m;
    },
    tick(dt, parts) {
      for (const part of parts) {
        const m = this.of(part);
        if (m.age >= 0) m.age += dt;
        m.snap = Math.max(0, m.snap - dt * 15); m.calm += dt;
        // Acid lands all the time. The joints flinch with every drop, the light comes at most three times a second.
        if (part.hp < m.hp) { m.hit = 1; if (m.calm > 0.33) { m.snap = 1; m.calm = 0; } }
        m.hp = part.hp;
        m.hit = Math.max(0, m.hit - dt * 5);
        m.open += ((part.open ?? 0) - m.open) * clamp(dt * 11);
      }
    },
  };
}

/** Lays a rope, one unit tall when it was sculpted, from a to b. */
export function stretch(rope, a, b, slack = 1) {
  const d = b.clone().sub(a), l = Math.max(0.001, d.length());
  rope.position.copy(a);
  rope.scale.set(slack, l, slack);
  rope.quaternion.setFromUnitVectors(UP, d.divideScalar(l));
}

/** World to the boss' own room. */
export const inside = (root, p, out) => out.copy(p).sub(root.position).applyQuaternion(root.quaternion.clone().invert()).divide(root.scale);

/** How far a stage of a collapse has come: 0 before `from`, 1 after `to`, eased. */
export const stage = (t, from, to) => { const u = clamp((t - from) / (to - from)); return u * u * (3 - 2 * u); };
/** Falls from height h in `time` seconds, then bounces twice, lower each time. */
export function thump(t, h, time) {
  if (t <= 0) return h;
  if (t < time) return h * (1 - (t / time) ** 2);
  const u = (t - time) / (time * 0.6);
  return u < 1 ? h * 0.14 * 4 * u * (1 - u) : u < 1.6 ? h * 0.04 * 4 * ((u - 1) / 0.6) * (1 - (u - 1) / 0.6) : 0;
}
