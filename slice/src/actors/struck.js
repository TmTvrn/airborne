// A blow on a body: 65 thousandths of a second of light on the side it came from, brightest along the outline, and a squash.
// The puppet stays readable all the time, because the light follows its form and never covers it.
import { Vector4 } from 'three';
import { clamp, cos, max } from '../core/math.js';
import { about } from './about.js';

const FLASH = 0.065, SQUASH = 0.3, AGAIN = 0.28; // seconds: light, wobble, and the pause before acid may flash the same body once more

/** Teaches a material the light. `more` is a shader expression for joints that are struck on their own. */
export function struckLight(shader, material, more = '0.') {
  shader.uniforms.uStruck = lightOf(material);
  shader.fragmentShader = 'uniform vec4 uStruck;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
    float struck = max(uStruck.w, ${more});
    if (struck > .003) {
      float side = smoothstep(-.15, .85, dot(normal, normalize((viewMatrix * vec4(uStruck.xyz, 0.)).xyz)));
      float outline = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.);
      outgoingLight *= 1. + .85 * struck * side;
      outgoingLight += struck * vec3(1., .9, .72) * outline * (.3 + 2.1 * side);
    }
    #include <opaque_fragment>`);
}
const lightOf = (material) => (material.userData.struck ??= { value: new Vector4(-1, 0.3, 0, 0) });

/** Follows the blows on one body of the troupe. */
export function makeStruck(root) {
  const lights = new Set(); let age = 9, before = 0, power = 1, share = 1;
  root.traverse((o) => { for (const m of [o.material].flat()) if (m?.userData.struck) lights.add(m.userData.struck.value); });
  const self = {
    /** Once per blow. `from` is where it came from. */
    hit(foe, from, strong = 1) {
      const { size } = about(foe.kind); age = 0; power = (foe.boss ? 0.02 : 0.2 / max(1, size * 0.55)) * strong; share = foe.boss ? 0.3 : strong;
      for (const l of lights) { l.x = from.x - foe.p.x; l.y = from.y - foe.p.y; l.z = from.z - foe.p.z; }
    },
    /** The rules say `flash` 1 when something lands. Spray lands all the time, so it counts now and then. */
    watch(foe, from) { if (foe.flash > before + 0.05 && age > AGAIN) self.hit(foe, from); before = foe.flash; },
    /** After the body has been posed and scaled. Broad and flat first, then it swings back. */
    apply(dt) {
      const light = age < FLASH ? share * (1 - age / FLASH) : 0; for (const l of lights) l.w = light;
      if (age < SQUASH) { const k = power * cos(age * 27) * clamp(1 - age / SQUASH) ** 1.5; root.scale.x *= 1 + k * 0.6; root.scale.y *= 1 - k; root.scale.z *= 1 + k * 0.6; }
      age += dt;
    },
    rest() { age = 9; before = 0; for (const l of lights) l.w = 0; },
  };
  return self;
}
