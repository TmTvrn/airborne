// The house goes dark, two spotlights find somebody large, and on the last note the light comes back.
// Also darker for as long as the other you takes the deepest breath of its life.
import * as T from 'three';
import { PI, V, clamp, cos, max, min, sin } from '../core/math.js';
import { ARRIVAL, LANDS, REVEAL } from '../actors/boss/entrance.js';

const LAMPS = [V(26, 52, -40), V(26, 52, 40)], DARK = 0.6;

export function overture(scene, { thud, pop }) {
  // One cone of dusty light: bright at the lamp, faint at the floor, and soft at its sides, where there is less dust to look through.
  const cone = new T.CylinderGeometry(0.05, 1, 1, 32, 1, true).translate(0, -0.5, 0);
  const glow = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
  const haze = new T.ShaderMaterial({
    ...glow, uniforms: { strength: { value: 0 } },
    vertexShader: `varying float vDown; varying vec3 vSide, vEye;
      void main() { vDown = -position.y; vec4 p = modelViewMatrix * vec4(position, 1.); vEye = -p.xyz;
        vSide = normalMatrix * normal; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float strength; varying float vDown; varying vec3 vSide, vEye;
      void main() { float side = abs(dot(normalize(vSide), normalize(vEye)));
        gl_FragColor = vec4(vec3(1., .86, .62) * strength * pow(side, 1.3) * (.95 - .72 * vDown), 1.); }`,
  });
  const beams = LAMPS.map(() => new T.Mesh(cone, haze));
  // Where they meet on the floor: bright in the middle, with the crisp edge of a real spotlight.
  const spill = new T.ShaderMaterial({
    ...glow, uniforms: haze.uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float strength; varying vec2 vAt;
      void main() { float r = length(vAt); gl_FragColor = vec4(vec3(1., .86, .62) * strength * (.3 - .2 * r * r) * smoothstep(1., .93, r), 1.); }`,
  });
  const pool = new T.Mesh(new T.CircleGeometry(1, 40).rotateX(-PI / 2), spill);
  for (const m of [...beams, pool]) { m.visible = false; m.frustumCulled = false; m.name = 'Overture'; scene.add(m); }
  const down = V(0, -1, 0), at = V(), way = V(), spot = V();
  let who = null, landed = 0, dark = 0, glare = 0, shown = false;

  function lit(strength, t) {
    beams.forEach((beam, i) => {
      // They search for a moment before they meet.
      const lost = 26 * (1 - clamp(t / 0.62)) ** 2, s = i * 2 - 1;
      way.set(at.x, 0, at.z + s * lost * cos(t * 6)).sub(LAMPS[i]); const long = way.length();
      beam.position.copy(LAMPS[i]); beam.quaternion.setFromUnitVectors(down, way.divideScalar(long)); beam.scale.set(9.5, long, 9.5);
      beam.visible = strength > 0.01;
    });
    haze.uniforms.strength.value = strength;
    pool.position.set(at.x, 0.5, at.z); pool.scale.set(11, 1, 11); pool.visible = strength > 0.01;
  }
  // Two others earn the light as well: a captain nobody has followed, and a piper with a full house.
  let star = null, warm = 0;
  function soloist(w) {
    if (w.state !== 'play' || w.boss) return null; const here = w.foes.filter((e) => !e.dead && e.t >= 0 && !e.pull);
    if (here.length === 1 && here[0].kind === 'captain') return here[0];
    return here.filter((e) => e.ward > 0).length >= 8 ? here.find((e) => e.kind === 'piper' && e.playing) ?? null : null;
  }
  return {
    on(e) { if (e.type === 'start') { who = star = null; dark = glare = warm = 0; } if (e.type === 'bossIn') { who = e.foe; landed = 0; shown = false; } },
    draw(w, dt) {
      const last = w.boss?.foe, breath = last?.final && !last.dead ? 0.36 * (last.inhale ?? 0) : 0;
      let want = breath, strength = 0;
      if (who && (who.dead || who.t > ARRIVAL + 0.4)) who = null;
      if (who) {
        const t = max(0, who.t); at.copy(who.p);
        want = t < REVEAL ? DARK : 0; strength = min(1, t * 5) * clamp((ARRIVAL + 0.3 - t) / 0.6);
        while (dt && landed < LANDS[who.kind].length && t >= LANDS[who.kind][landed]) {
          thud(spot.set(at.x - 2, 0.4, at.z), 4.5, 26, 9); landed++;
        }
        if (dt && !shown && t >= REVEAL) { // confetti, in the colors of the crew
          shown = true; glare = 1;
          for (const [z, tint] of [[-7, '#ffd071'], [-3.5, '#ff8fb0'], [0, '#fff3c4'], [3.5, '#8fc4ff'], [7, '#ffd071']]) pop(spot.set(at.x - 3, 3, at.z + z), tint, 14, 21, 0.4);
        }
        strength *= 0.9 + 0.1 * sin(t * 40);
      }
      if (!who) {
        const next = soloist(w); if (next) star = next; warm = clamp(warm + (next ? dt * 0.8 : -dt * 3)); if (!warm) star = null;
        if (star) { at.set(star.p.x, 0, star.p.z); strength = 0.42 * warm; want = max(want, 0.14 * warm); }
      }
      lit(strength, who?.t ?? (star ? 9 : 0));
      dark += (want - dark) * min(1, dt * (want > dark ? 7 : 11)); glare = max(0, glare - dt * 2.2);
    },
    /** What the picture's exposure is multiplied with. */
    get light() { return 1 - dark + 0.4 * glare * glare; },
  };
}
