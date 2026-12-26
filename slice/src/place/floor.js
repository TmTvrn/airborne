// The clearing: moss, a rug, wet ground or the rings of the oldest tree. One mesh, one shader, four looks.
// Broad light lives in the vertices, the pattern in the pixels. Patterns stay quiet, because warnings are drawn on top of them.
import { NIGHT } from './night.js';
import { TRACKS } from './tracks.js';
import * as T from 'three';
import { HALF, REACH, STRETCH, YOU } from '../core/config.js';
import { PI, sin, clamp, ease } from '../core/math.js';
import { skin } from '../skin/index.js';
import { dapple } from './canopy.js';

const LOOK = { glade: 0, lantern: 1, storm: 2, heart: 3 };
// Round pools below the lanterns: [x, z, radius]. They keep to the sides, the middle belongs to feet and warnings.
const pools = [[12,16,7],[16,-13,6],[27,30,8],[30,-26,8],[45,20,8],[47,-10,7],[44,40,8],[46,-38,8],[33,3,6],[58,6,8],[24,10,5]];
function glow(x, z) {
  let sum = 0;
  for (const [a, b, r] of pools) sum += Math.exp(-(((x - a) ** 2 + (z - b) ** 2) / r ** 2) * 1.6);
  return Math.min(1, sum);
}
// One broad honey beam falls in from the kitchen and widens towards the front.
const beam = (x, z) => Math.exp(-(((z - 4 - (x - 30) * .12) / (15 + (60 - x) * .12)) ** 2)) * clamp((x - 2) / 26);
const LIGHT = { glade: dapple, lantern: glow, storm: (x, z) => .45 * dapple(x * .7 + 9, z * .7), heart: beam };

const PATTERN = `
  uniform float uFloor, uRain, uGust, uFront, uDir; uniform vec3 uDrift; varying vec2 vFloor;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 9871.7); }
  float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
  float line(float x, float w) { float s = fwidth(x) + .001; return 1. - smoothstep(w, w + s, abs(x)); }
  float wet = 0.; vec3 mirror = vec3(0.);
  vec3 pattern(vec3 c) {
    vec2 p = vFloor;
    if (uFloor < .5) return c;
    float fade = 1. - smoothstep(.25, 1.1, fwidth(p.x));
    if (uFloor < 1.5) {
      // A rug as big as the clearing. Nobody has beaten it for eighty years.
      vec2 q = p + (vec2(cloud(p * .16), cloud(p * .16 + 9.)) - .5) * 1.3;
      float inside = smoothstep(53., 52.4, q.x + step(.5, fract(q.y * .8)) * 1.4) * smoothstep(38., 37.4, abs(q.y));
      float row = q.x / 6.5, k = floor(row), v = fract(row) - .5, tone = 0.;
      float zig = abs(fract(q.y / 5.2 + .5 * mod(k, 2.)) - .5) * 2.;
      if (mod(k, 3.) < .5) tone = .34 * line(abs(v) + (zig - .5) * .42 - .22, .055) + .26 * step(abs(v) * 2.1 + zig, .52);
      else if (mod(k, 3.) < 1.5) tone = .24 * step(abs(v), .2) - .4 * step(abs(v), .11) * step(.35, zig);
      else tone = .3 * step(zig + abs(v) * 1.9, .72) - .42 * step(zig + abs(v) * 1.9, .4) + .24 * step(zig + abs(v) * 1.9, .16);
      tone += .22 * line(abs(v) - .485, .012);
      float worn = smoothstep(.45, .85, cloud(p * .11 + 4.)) * .6;
      float rib = .06 * sin(q.x * 9.) * fade;
      return c * (1. + inside * (1.9 * tone * (1. - worn) * mix(.6, 1., fade) + rib) - .4 * (1. - inside));
    }
    if (uFloor < 2.5) {
      // Rain stands in the hollows and shows a piece of the sky.
      float n = cloud(p * vec2(.13, .085) + 3.) * .72 + cloud(p * .37) * .28;
      wet = smoothstep(.56, .62, n) * smoothstep(1., 6., p.x) * (1. - smoothstep(54., 61., length(p)));
      float bank = smoothstep(.49, .56, n) * (1. - wet);
      vec2 cell = p * .55, id = floor(cell); vec2 at = fract(cell) - .5;
      float age = fract(uRain * .9 + hash(id)), ring = length(at + (hash(id + 3.) - .5) * .4);
      // A drop makes a ring with a light side and a dark one, never two alike.
      float ripple = line(ring - age * (.2 + .3 * hash(id + 5.)), .016) * (1. - age) * fade * (.35 + .65 * step(.45, hash(id + floor(uRain * .9 + hash(id))))), side = dot(normalize(at + .001), vec2(.7, -.7));
      float strewn = step(.86, hash(floor(p * 1.7))) * step(length(fract(p * 1.7) - .5), .36) * bank;
      // The tear in the clouds lies across the water as a lagoon-colored path, the lamps at the sides as a rosy one.
      float path = exp(-pow((p.y - 4. - p.x * .16) / (7. + p.x * .1), 2.)), shimmer = cloud(p * vec2(.3, 1.4) + uRain * .22);
      // Water you look down into is dark, far away it lies flat and is all sky. What stands on it leaves no shadow, only wet feet.
      float flat_ = smoothstep(4., 46., p.x), depth = smoothstep(.56, .8, n);
      mirror = mix(vec3(.045, .02, .12), vec3(.16, .15, .42), flat_) + path * (.35 + .9 * shimmer) * mix(vec3(.0, .17, .23), vec3(.05, .27, .3), flat_);
      mirror += vec3(.13, .02, .08) * smoothstep(16., 38., abs(p.y)) * shimmer * .8;
      mirror = (mirror * (.75 + .5 * cloud(p * vec2(.3, .07) + uRain * .1)) * mix(1.25, .85, depth) + (.05 + .06 * flat_) * ripple * (.5 + side) * vec3(.8, 1., 1.15)) * wet * .95;
      return mix(c * (1. - .42 * bank) * (1. + .5 * strewn), c * .1, wet * .95);
    }
    // The rings of the oldest tree, polished by eight hundred years of tiny feet.
    vec2 q = p - vec2(35., 6.);
    float a = atan(q.y, q.x), r = length(q * vec2(1.06, 1.)) + 1.5 * cloud(q * .09 + 5.) + .9 * sin(a * 3. + 1.) + .4 * cloud(q * .5);
    float year = r * .62, late = smoothstep(.55, .97, fract(year)) * (1. - smoothstep(.97, 1., fract(year)));
    float good = hash(vec2(floor(year), 2.)), ray = smoothstep(.75, 1., cloud(vec2(a * 34., r * .22))) * fade;
    float split = line(a - 2.25 - .05 * cloud(q * .6), .012 + .004 * r / 10.) + line(a + 1.05 + .06 * cloud(q * .5), .01) * smoothstep(12., 16., r);
    return c * (1.1 + .26 * (good - .5) - .42 * late * mix(.5, 1., fade) + .1 * ray) * (1. - .55 * min(1., split) * smoothstep(4., 8., r));
  }`;

// Wind on the floor is a change of light: broad soft bands run with it, the first one along its front.
const GUST = `
  float blown() {
    float front = uFront * 75. - vFloor.y * uDir, here = smoothstep(-3., 9., front);
    float band = smoothstep(.42, .85, cloud(vec2(vFloor.x * .03 + vFloor.y * .012, (vFloor.y - uDrift.z * 1.1) * .055)));
    return uGust * here * (.5 * band + .4 * exp(-front * front * .012));
  }`;

export function carpet(scene, breeze, night, tracks) {
  const mat = skin('moss').clone(), floorAs = { value: 0 };
  mat.vertexColors = true;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, night.u, tracks.u); shader.uniforms.uFloor = floorAs; shader.uniforms.uRain = breeze.u.uTime; for (const k of ['uGust', 'uFront', 'uDir', 'uDrift']) shader.uniforms[k] = breeze.u[k];
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFloor;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor = position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + PATTERN + TRACKS + GUST + NIGHT)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = trodden(soaked(pattern(diffuseColor.rgb), vFloor), vFloor);\nif (uGust > .01) diffuseColor.rgb *= 1. + blown();\nvec3 dyed = diffuseColor.rgb; diffuseColor.rgb *= 1. - .72 * uNight;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += mirror;\nif (uNight > .01) totalEmissiveRadiance += uNight * 2.2 * mix(dyed, vec3(dot(dyed, vec3(.4))), .75) * lamplight(vFloor);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = wet > 0. ? mix(roughnessFactor, .95, wet) : uFloor > 2.5 ? 1. : roughnessFactor;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (wet > 0.) normal = normalize(mix(normal, nonPerturbedNormal, wet));');
  };
  // Reserve the fine grid for the pools of light. Under the trees only
  // the broad slope of the bank shows, even on an ultrawide screen.
  const floor = new T.PlaneGeometry(90,156,88,126);
  floor.rotateX(-PI/2);
  floor.translate(32,0,0);
  const { position:p,uv } = floor.attributes, spots = [];
  for(let i=0; i<p.count; ++i) {
    const u=p.getX(i), v=p.getZ(i);
    const x=u+Math.max(0,u-65)*2-Math.max(0,-6-u);
    const z=v+Math.sign(v)*Math.max(0,Math.abs(v)-60)*3;
    p.setXYZ(i,x,0,z);
    const d=Math.hypot(x,z);
    // Shadow under the gallery, then a bank of moss below the seats.
    const edge = Math.min(66*STRETCH-d,x*.84-.54*Math.abs(z)+7);
    const lit = ease(clamp(edge/15));
    const fleck = .09*sin(x*.82+z*.23)+.08*sin(z*.95-x*.23)+.06*sin(d*.31+z*.59);
    // Keep the strongest openings in the canopy around the sides. Inside
    // the attack lane the value breaks belong to feet and warning stripes.
    const borderLight = ease(clamp((d - REACH + 6) / 15));
    spots.push([x,z,(.43+fleck)*lit,lit*(.41 + .31*borderLight + .78*fleck)]);
    if(edge<0) p.setY(i,ease(clamp(-edge/7))*(1.65+sin(z*.48)+.69*sin(x*.83-z*.6)));
    uv.setXY(i,(x+z*.28)/6, (z-x*.28)/6);
  }
  floor.computeVertexNormals();
  const mesh = new T.Mesh(floor,mat);
  mesh.name = 'Moss clearing';
  mesh.receiveShadow = true;
  scene.add(mesh);
  const arc = new T.Mesh(new T.RingGeometry(REACH-.09, REACH+.09, 80, 1, -HALF,2*HALF),
    new T.MeshBasicMaterial({color:YOU,transparent:true,opacity:.42,depthWrite:false}));
  arc.rotation.x = -PI/2;
  arc.position.y = .075;
  arc.name = 'Spray reach';
  scene.add(arc);

  const colors = new T.Float32BufferAttribute(3*p.count,3), shade = new T.Color(), light = new T.Color(), sun = new T.Color(), tint = new T.Color();
  floor.setAttribute('color',colors);
  return {
    /** `tones`: [in the shade, open ground, where light falls] */
    paint(name, { tones, cloth = 'moss', relief = 1 }) {
      shade.set(tones[0]); light.set(tones[1]); sun.set(tones[2]);
      spots.forEach(([x,z,open,bright],i) => {
        tint.copy(shade).lerp(light,open).lerp(sun,LIGHT[name](x,z)*bright);
        colors.setXYZ(i,tint.r,tint.g,tint.b);
      });
      colors.needsUpdate = true;
      floorAs.value = LOOK[name];
      const { map, normalMap, aoMap } = skin(cloth);
      Object.assign(mat, { map, normalMap, aoMap, roughnessMap: aoMap });
      mat.normalScale.setScalar(relief);
    },
  };
}
