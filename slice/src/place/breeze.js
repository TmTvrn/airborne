// Wind and paint for everything that is part of the place. One set of numbers, shared by all shaders.
//
// A gust is announced one second ahead: first everything is sucked the wrong way and shivers, a front of
// leaves runs in from the side the wind will come from, and only then does it hit.
import * as T from 'three';
import { clamp, max, sin } from '../core/math.js';

// Bridges and branches ride the wind. Written twice, once for the graphics card and once for the
// people sitting on them, so nobody floats beside the seat.
const SWING = `
  vec3 swing(vec3 p) {
    float far = smoothstep(50., 74., p.x) * smoothstep(1., 11., p.y) * (1. - smoothstep(26., 36., p.y));
    float a = uTime * 1.15 + p.z * .045;
    return far * vec3(0., sin(a * 1.7 + p.z * .05) * .42 * uSwing, sin(a) * uSwing + uLean * uSwing * .9);
  }`;

export function makeBreeze() {
  const u = {
    uTime: { value: 0 }, uLean: { value: 0 }, uSwing: { value: 0 }, uBend: { value: 0 }, uDrift: { value: new T.Vector3() },
    uFront: { value: -2 }, uDir: { value: 1 }, uGust: { value: 0 },
    uPuff: { value: [new T.Vector4(), new T.Vector4()] }, // [x, z, reach, strength now] of the last push from the nose and of the last one out there
    uTint: { value: new T.Color(1, 1, 1) }, uGray: { value: 0 }, uGlow: { value: new T.Color(1, 1, 1) },
  };
  const pushes = [{ x: 0, v: 0 }, { x: 0, v: 0 }]; // two springs, one per puff
  let lean = 0, speed = 0, dir = 1, warn = 0;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  return {
    u,
    /** `calm` is the wind that always blows here: { x, z } in units per second. */
    tick(w, dt, calm) {
      const blow = w.wind?.z ?? 0, gust = w.gust ?? 0;
      if (blow) dir = Math.sign(blow);
      warn = blow ? 0 : gust;
      u.uTime.value += dt;
      // Pulled the wrong way while it gathers, thrown over when it lands, and back with a wobble.
      const goal = blow / 9 - 0.38 * warn * dir + (blow || warn ? 0 : calm.z * 0.05);
      speed += ((goal - lean) * 46 - speed * 7) * Math.min(dt, 0.04);
      lean += speed * Math.min(dt, 0.04);
      u.uLean.value = lean + 0.07 * max(warn, Math.abs(blow) / 9) * sin(u.uTime.value * 23);
      u.uDir.value = dir;
      u.uGust.value = gust;
      u.uFront.value = blow ? 2 : warn > 0 ? -1.2 + 1.2 * warn : -2;
      pushes.forEach((s, i) => { const h = Math.min(dt, 0.04); s.v += (-s.x * 120 - s.v * 5) * h; s.x += s.v * h; u.uPuff.value[i].w = s.x; });
      const d = u.uDrift.value;
      d.x += calm.x * dt; d.y -= dt; d.z += (calm.z + blow * 2.6 + dir * warn * 5) * dt;
    },
    /** Called when the rules announce wind, before it has a direction one could read. */
    announce(side) { dir = side; },
    /** Somebody sneezed, shot or burst something. Leaves within `reach` duck away from `p` and swing back. `far` is out on the clearing. */
    puff(p, reach, strength, far = 0) { u.uPuff.value[far].set(p.x, p.z, reach, 0); pushes[far].x = 0; pushes[far].v = strength * 16; },
    /** Everything at rest, as before the first second. */
    rest() { lean = speed = warn = 0; for (const s of pushes) s.x = s.v = 0; u.uLean.value = u.uGust.value = 0; u.uFront.value = -2; },
    /** The twin of the shader's swing(). Adds it to `out`. */
    ride(p, out) {
      const s = u.uSwing.value; if (!s) return out;
      const far = smooth(50, 74, p.x) * smooth(1, 11, p.y) * (1 - smooth(26, 36, p.y)), a = u.uTime.value * 1.15 + p.z * 0.045;
      out.y += far * sin(a * 1.7 + p.z * 0.05) * 0.42 * s; out.z += far * (sin(a) * s + u.uLean.value * s * 0.9);
      return out;
    },
    /** Repaints vertex colors for the mood. White and no gray leave every pixel alone. */
    grade(shader, tint = 'uTint') {
      shader.uniforms.uMoodTint = u[tint]; shader.uniforms.uGray = u.uGray;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uMoodTint; uniform float uGray;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .5, .2))), uGray) * uMoodTint;');
    },
    /** Bridges swing. Leaves also bend from their stem, which sits at uv.y = 0, in the wind and away from a puff. */
    sway(shader, leaf = false) {
      for (const k of ['uTime', 'uLean', 'uSwing', 'uBend', 'uPuff']) shader.uniforms[k] = u[k];
      const bend = leaf ? 'float tip = uv.y * uv.y * uBend; transformed.z += tip * (uLean * 1.5 + .16 * sin(uTime * 2.6 + position.x * .7 + position.z * .4)); transformed.y -= tip * abs(uLean) * .5; for (int i = 0; i < 2; i++) if (uPuff[i].z > 0.) { vec2 away = position.xz - uPuff[i].xy; float near = length(away), push = uv.y * uv.y * uPuff[i].w * (1. - smoothstep(.2, 1., near / uPuff[i].z)); transformed.xz += away / (near + .5) * push; transformed.y -= .45 * abs(push); }' : '';
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime, uLean, uSwing, uBend; uniform vec4 uPuff[2];${SWING}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          if (uSwing > 0.) {
            #ifdef USE_INSTANCING
              transformed += (swing(instanceMatrix[3].xyz) * mat3(instanceMatrix)) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
            #else
              transformed += swing(position);
            #endif
          }
          ${bend}`);
    },
  };
}
