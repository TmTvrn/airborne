// What moves through the air: leaves, fireflies, rain, mist, and the gust itself.
// Every drop and leaf is worked out by the graphics card from a seed and the shared drift. Nothing is written per frame.
import * as T from 'three';
import { max, makeRandom, sin } from '../core/math.js';

// The air is a box that repeats. Things leaving on one side come back on the other.
const AIR = `
  attribute vec4 seed; attribute float order;
  uniform vec3 uDrift; uniform float uTime, uLean, uFront, uDir, uGust, uAmount; varying float vFade; varying vec2 vUv; varying float vSeed;
  const vec3 BOX = vec3(88., 46., 150.), LOW = vec3(-6., .3, -75.);
  vec3 travel(vec3 speed) { return mod(seed.xyz * BOX + uDrift * speed, BOX) + LOW; }
  // A gust arrives from one side. Only what lies behind its front is already flying.
  float behind(vec3 p) { return step(p.z * uDir / 75., uFront + .12 * sin(p.x * .3 + p.y)); }`;
const PAINT = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>`;

function cloud(scene, breeze, name, { geometry, count, vertex, fragment, uniforms = {}, glow = false, solid = false }) {
  const geo = new T.InstancedBufferGeometry(), rnd = makeRandom(41 + count), seeds = new Float32Array(count * 4), order = new Float32Array(count);
  geo.index = geometry.index;
  for (const k of ['position', 'uv']) geo.setAttribute(k, geometry.attributes[k]);
  for (let i = 0; i < count; i++) { for (let j = 0; j < 4; j++) seeds[i * 4 + j] = rnd(); order[i] = i / count; }
  geo.instanceCount = count;
  geo.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4)); geo.setAttribute('order', new T.InstancedBufferAttribute(order, 1));
  const material = new T.ShaderMaterial({
    uniforms: { ...breeze.u, uAmount: { value: 0 }, uColor: { value: new T.Color() }, uOther: { value: new T.Color() }, ...uniforms },
    vertexShader: AIR + vertex, fragmentShader: `varying float vFade; varying vec2 vUv; varying float vSeed; uniform vec3 uColor, uOther; uniform float uTime;\n${fragment}`,
    transparent: !solid, depthWrite: solid, side: T.DoubleSide, blending: glow ? T.AdditiveBlending : T.NormalBlending,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(geo, material);
  mesh.name = name; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return { mesh, u: material.uniforms, count, few(share) { geo.instanceCount = Math.ceil(count * share); } };
}

// A curled leaf, two triangles wide, with a bend along its rib.
function leafShape() {
  const g = new T.PlaneGeometry(1, 1.7, 2, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.85; p.setXYZ(i, p.getX(i) * (1.02 - y * y), p.getY(i), 0.35 * Math.abs(p.getX(i)) + 0.22 * y * y); }
  return g;
}

export function weather(scene, breeze) {
  const card = new T.PlaneGeometry(1, 1);
  const leaves = cloud(scene, breeze, 'Flying leaves', { geometry: leafShape(), count: 300, solid: true, vertex: `
    void main() {
      vec3 p = travel(vec3(1., .9 + seed.w, .75 + .5 * seed.w));
      float always = step(order, uAmount), here = max(always, step(.01, uGust) * behind(p));
      float a = uTime * (2. + 4. * seed.w) + seed.x * 40., b = uTime * (1.4 + 3. * seed.y) + seed.z * 40.;
      p.y += 1.2 * sin(a * .4); p.x += 1.5 * sin(b * .3);
      vec3 q = position * (.34 + .5 * seed.w) * here * smoothstep(16., 30., length(p - cameraPosition));
      q.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.xy; q.yz = mat2(cos(b), sin(b), -sin(b), cos(b)) * q.yz;
      vFade = .62 + .38 * sin(b); vUv = uv; vSeed = seed.w;
      gl_Position = projectionMatrix * viewMatrix * vec4(p + q, 1.);
    }`, fragment: `void main() { float rib = 1. - .35 * smoothstep(.06, .0, abs(vUv.x - .5)); gl_FragColor = vec4(mix(uColor, uOther, step(.5, fract(vSeed * 7.))) * vFade * rib, 1.); ${PAINT}\n}` });
  // Fireflies in the night, flour and dust in the honey light. They keep out of the lane where one has to aim.
  const sparks = cloud(scene, breeze, 'Fireflies', { geometry: card, count: 230, glow: true, vertex: `
    void main() {
      vec3 p = travel(vec3(.4, .12, .5));
      p += vec3(sin(uTime * .5 + seed.x * 30.) * 2.4, sin(uTime * .8 + seed.y * 30.) * 1.3, sin(uTime * .37 + seed.z * 30.) * 2.6);
      p.y = max(p.y, .8);
      float lane = smoothstep(9., 20., p.y) + smoothstep(40., 56., length(p.xz)) + smoothstep(.62, .84, abs(atan(p.z, p.x)));
      float blink = pow(.5 + .5 * sin(uTime * (.7 + seed.w * 1.3) + seed.x * 50.), 3.);
      vFade = (.2 + .8 * blink) * clamp(lane, .12, 1.) * step(order, uAmount); vUv = uv - .5; vSeed = seed.w;
      vec4 mv = viewMatrix * vec4(p, 1.);
      mv.xy += position.xy * (.7 + 1.1 * seed.w) * smoothstep(18., 46., -mv.z) * (1. - .4 * uGust);
      gl_Position = projectionMatrix * mv;
    }`, fragment: `void main() { float d = length(vUv) * 2.; float g = pow(max(0., 1. - d), 2.6) * .7 + smoothstep(.2, .1, d); gl_FragColor = vec4(mix(uColor, uOther, vSeed) * g * vFade, 1.); ${PAINT}\n}` });
  const rain = cloud(scene, breeze, 'Rain', { geometry: card, count: 620, vertex: `
    void main() {
      vec3 p = travel(vec3(1.5, 62. + 20. * seed.w, .8));
      vec3 way = normalize(vec3(-.12, -1., .16 + .75 * uLean)) * (1.6 + 2.2 * seed.w);
      p.z -= way.z / way.y * p.y;
      vec4 a = viewMatrix * vec4(p, 1.), b = viewMatrix * vec4(p + way, 1.), mv = mix(a, b, uv.y);
      vec2 along = normalize(b.xy - a.xy + .0001); mv.xy += vec2(-along.y, along.x) * position.x * .055;
      vFade = smoothstep(8., 24., -a.z) * (.3 + .7 * seed.w) * sin(uv.y * 3.14); vUv = uv; vSeed = seed.w;
      gl_Position = projectionMatrix * mv;
    }`, fragment: `void main() { gl_FragColor = vec4(uColor, .34 * vFade); ${PAINT}\n}` });
  // Low banks that lie in front of the galleries, drift along and get torn away by a gust.
  const mist = cloud(scene, breeze, 'Mist', { geometry: card, count: 22, vertex: `
    void main() {
      float z = mod(seed.z * 190. + uDrift.z * (.25 + .25 * seed.w), 190.) - 95.;
      float r = 48. + 24. * seed.x; vec3 p = vec3(sqrt(max(0., r * r - z * z * .72)), 1.7 + 1.6 * seed.y, z);
      vec4 mv = viewMatrix * vec4(p, 1.);
      mv.xy += position.xy * vec2(34. + 26. * seed.w + 14. * abs(uLean), 6.5 + 4. * seed.y);
      vFade = (1. - smoothstep(70., 95., abs(z))) * (.6 + .4 * sin(uTime * .3 + seed.x * 20.)); vUv = uv; vSeed = seed.w;
      gl_Position = projectionMatrix * mv;
    }`, fragment: `void main() { vec2 q = vUv * 2. - 1.; float edge = .16 * sin(vUv.x * 17. + vSeed * 30. + uTime * .2) + .08 * sin(vUv.x * 41. + vSeed * 9.);
      float a = smoothstep(1., .1, length(vec2(q.x, q.y + edge * (1. - q.x * q.x)))) ; gl_FragColor = vec4(uColor, a * vFade * uOther.r); ${PAINT}\n}` });
  // The gust drawn with a brush: long strokes that end in a curl, running in from the windward side.
  const strokes = cloud(scene, breeze, 'Gust', { geometry: new T.PlaneGeometry(1, 1, 26, 1), count: 26, vertex: `
    void main() {
      float z = mod(seed.z * 150. + uDrift.z * (1.1 + .5 * seed.w), 150.) - 75., u = uv.x, curl = smoothstep(.72, 1., u) * 4.4, r = .9 + .9 * seed.w;
      vec3 p = vec3(12. + 64. * seed.x, 2.5 + 20. * seed.y * seed.y, z);
      float here = step(.01, uGust) * step(z * uDir / 75., uFront);
      float len = 17. + 14. * seed.w, w = position.y * (.08 + .2 * sin(u * 3.14)) * (1. + p.x * .02);
      vec3 q = vec3(0., .55 * sin(u * 7. + seed.x * 20.), (min(u, .72) - .72) * len);
      q.z += sin(curl) * r; q.y += (1. - cos(curl)) * r;
      q += vec3(0., cos(curl), -sin(curl)) * w; q.z *= uDir;
      vFade = here * smoothstep(0., .4, u) * smoothstep(1., .9, u) * (.45 + .55 * uGust); vUv = uv; vSeed = seed.w;
      gl_Position = projectionMatrix * viewMatrix * vec4(p + q, 1.);
    }`, fragment: `void main() { gl_FragColor = vec4(uColor, vFade * .5); ${PAINT}\n}` });

  const AIRS = {
    glade: {},
    lantern: { sparks: [0.75, '#ffe1ee', '#d9d2ff'], mist: [0.26, '#8f8bd8'] },
    storm: { leaves: 0.34, rain: 1, mist: [0.42, '#b9b6ca'], flash: true },
    heart: { sparks: [1, '#ffd9b8', '#ffc9c4'], mist: [0.2, '#e0a9a4'] },
  };
  const LEAF = { glade: ['#6d2f63', '#a55084'], lantern: ['#3d3a80', '#7a6fc0'], storm: ['#4b4060', '#8d7f9c'], heart: ['#8a3a52', '#d99a94'] };
  let air = AIRS.glade, share = 1, wait = 6, flash = 0, twice = false;
  return {
    enter(id) {
      air = AIRS[id];
      leaves.u.uAmount.value = air.leaves ?? 0;
      leaves.u.uColor.value.set(LEAF[id][0]); leaves.u.uOther.value.set(LEAF[id][1]);
      strokes.u.uColor.value.set(id === 'heart' ? '#ffeade' : '#f1ecff'); rain.u.uColor.value.set('#e9ecff');
      if (air.sparks) { sparks.u.uAmount.value = air.sparks[0]; sparks.u.uColor.value.set(air.sparks[1]); sparks.u.uOther.value.set(air.sparks[2]); }
      if (air.mist) { mist.u.uOther.value.setRGB(air.mist[0], 0, 0); mist.u.uColor.value.set(air.mist[1]); }
      wait = 5; flash = 0;
    },
    quality(name) {
      share = { high: 1, medium: 0.6, low: 0.3 }[name] ?? 1;
      for (const x of [leaves, sparks, rain]) x.few(share);
      sparks.mesh.visible = !!air.sparks; rain.mesh.visible = !!air.rain; mist.mesh.visible = !!air.mist && name !== 'low';
    },
    on() {},
    /** Gives back 0..1: how much the sky is lit up from behind right now. Slow and soft, never a strobe. */
    tick(w, dt) {
      const windy = w.gust > 0;
      strokes.mesh.visible = windy; leaves.mesh.visible = windy || !!air.leaves;
      flash = max(0, flash - dt * 1.7);
      if (air.flash && (wait -= dt) < 0) { flash = twice ? 1 : 0.55; wait = twice ? 9 + 5 * sin(w.t * 3) : 0.45; twice = !twice; }
      return flash * flash;
    },
  };
}
