// Lights Out: every lantern has been blown out, and what still shines is goop. The night is no black screen, it is blue and very deep,
// and wherever there is a puddle, a ball or a small lantern, the floor around it comes back.
//   night.tick(world) answers how dark it is, 0..1, and hands the lamps to the floor
import { Vector4 } from 'three';

export const LAMPS = 16;
export function makeNight() {
  const u = { uNight: { value: 0 }, uLamps: { value: Array.from({ length: LAMPS }, () => new Vector4()) } };
  return {
    u,
    tick(w) {
      const k = u.uNight.value = w.rules?.dark ?? 0, n = w.nose; if (!k) return 0;
      let i = 0; const lamp = (p, r, strength) => { if (i < LAMPS) u.uLamps.value[i++].set(p.x, p.z, r, strength); }; // a negative strength is candle light
      if (n.tip) lamp(n.tip, 13 + 20 * n.charge, 0.3 + 0.5 * n.charge);
      for (const s of w.splats) lamp(s.p, s.r + 8, 1.1 * Math.min(1, (s.t ?? 9)));
      for (const s of w.shots) if (s.big) lamp(s.p, 15, 0.8);
      for (const e of w.foes) if (e.kind === 'floater' && !e.dead && e.t >= 0) lamp(e.p, 7.5, -0.55);
      while (i < LAMPS) u.uLamps.value[i++].set(0, 0, 1, 0);
      return k;
    },
  };
}
/** For the floor: the ground keeps a trace of itself, the light brings back the rest. Goes around the pattern, before any lamp of the scene. */
export const NIGHT = `
  uniform float uNight; uniform vec4 uLamps[${LAMPS}];
  vec3 lamplight(vec2 at) {
    vec3 sum = vec3(0.);
    for (int i = 0; i < ${LAMPS}; i++) { vec4 l = uLamps[i]; float q = max(0., 1. - length(at - l.xy) / l.z); sum += q * q * (3. - 2. * q) * (l.w < 0. ? -l.w * vec3(1.5, .86, .4) : l.w * vec3(.62, 1.15, .2)); }
    return min(sum, vec3(1.7));
  }`;
