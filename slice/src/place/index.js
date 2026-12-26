// The place: one clearing with four moods. Everything solid stands still, a mood changes light, paint, weather
// and what hangs from the branches. What a mood needs of its own is built the first time and kept.
//
//   place.tick(world, time, dt)   goes where a new world.level.place says, so tools and tests need nothing else
//   place.prepare(id)             the same change ahead of time, while a menu covers the clearing
//   place.on(event, world)        the crowd and the wind listen
//   place.quality(name)           'high' | 'medium' | 'low'
// The shell finds it as scene.userData.place.
import * as T from 'three';
import { audience } from './crowd.js';
import { canopy, sunbeams } from './canopy.js';
import { carpet } from './floor.js';
import { home } from './home.js';
import { makeBreeze } from './breeze.js';
import { makeLife } from './life.js';
import { MOODS } from './moods.js';
import { makeNight } from './night.js';
import { SCENERY } from './scenery.js';
import { weather } from './weather.js';
import { makeTracks } from './tracks.js';
import { verge } from './verge.js';
import { workshop } from './workshop.js';

function lamps(scene) {
  scene.background = new T.Color();
  scene.fog = new T.Fog('#ffffff', 1, 2);
  const sky = new T.HemisphereLight(), sun = new T.DirectionalLight(), fill = new T.DirectionalLight();
  sun.target.position.set(25,7,0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera, { left:-56, right:56, top:42, bottom:-42, near:1, far:145 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.00035;
  sun.shadow.normalBias = .042;
  scene.add(sky,sun,sun.target,fill);
  let soft = 1;
  const deep = new T.Color('#0d0b24');
  return { sky, sun, fill, flash(f) { fill.intensity = soft*(1+f); }, set(m, dark = 0) {
    soft = m.fill[1]*(1-.55*dark);
    sky.color.set(m.sky[0]); sky.groundColor.set(m.sky[1]); sky.intensity = m.sky[2]*(1-.45*dark);
    sun.color.set(m.sun[0]); sun.intensity = m.sun[1]*(1-.84*dark); sun.position.set(...m.sun[2]);
    fill.color.set(m.fill[0]); fill.intensity = soft; fill.position.set(...m.fill[2]);
    scene.background.set(m.fog[0]); scene.fog.color.set(m.fog[0]); scene.fog.near = m.fog[1]; scene.fog.far = m.fog[2];
    scene.background.lerp(deep,.9*dark); scene.fog.color.lerp(deep,.9*dark);
    scene.environmentIntensity = m.shine*(1-.4*dark);
  } };
}
// What makes the leaves duck: [how far, how much, 1 when it happens out on the clearing]
const PUSH = {
  lob: (e) => (e.riders ? [52, 2.4, 0] : [26, 0.35 + 0.7 * (e.big ?? 0), 0]),
  snipe: () => [44, 1.2, 0], unplug: (e) => (e.blown ? [60, 2.6, 0] : [14, 0.4, 0]), burp: () => [50, 1.9, 0], ouch: () => [40, 1, 0],
  splash: (e) => [9 + 16 * (e.big ?? 0), 1 + (e.big ?? 0), 1], return: (e) => (e.burst ? [55, 3, 1] : [50, 2, 0]), boom: () => [34, 2.4, 1], stomp: () => [22, 1, 1], sneeze: (e) => [30 + 40 * e.power, 1.2 + 2.4 * e.power, 0], bounce: (e) => [e.super ? 30 : 18, e.super ? 2 : 1, 1], sitdown: () => [40, 2.6, 1],
};
const paint = (color, tone) => (Array.isArray(tone) ? color.setRGB(...tone) : color.set(tone));

export function makePlace({ scene, renderer }) {
  const breeze = makeBreeze(), light = lamps(scene), far = canopy(scene), veil = sunbeams(scene), night = makeNight(), tracks = makeTracks(), floor = carpet(scene, breeze, night, tracks);
  const tools = workshop(scene, breeze); verge(tools);
  const seats = home(tools), crowd = audience(scene, seats, breeze), air = weather(scene, breeze), life = makeLife(scene, seats, breeze, tracks), own = {};
  let now = '', level = 'high', seen = null, flare = 0, dark = 0;

  function build(id) {
    if (!SCENERY[id] || own[id]) return false;
    scene.add(own[id] = new T.Group()); own[id].userData.solid = true; SCENERY[id](own[id], breeze); own[id].visible = id === now;
    return true;
  }
  function enter(id) {
    const m = MOODS[id] ?? MOODS.glade;
    id = MOODS[id] ? id : 'glade';
    if (id === now) return false;
    if (dark) dim(0); // the next place has its lamps on
    now = id;
    light.set(m); far.paint(m.ink); floor.paint(id, m.floor);
    paint(breeze.u.uTint.value, m.tint); paint(breeze.u.uGlow.value, m.glow); breeze.u.uGray.value = m.gray;
    breeze.u.uSwing.value = m.swing; breeze.u.uBend.value = m.bend; breeze.rest();
    veil.visible = m.beams > 0; veil.material.opacity = m.beams; veil.material.color.set(m.beam ?? '#ffffff');
    build(id);
    for (const [name, group] of Object.entries(own)) group.visible = name === id;
    crowd.dress(m.crowd); life.enter(id, m.crowd.coats); air.enter(id, m); air.quality(level);
    return true;
  }
  enter('glade');
  // What stays when a scene clears the stage. The arc on the floor belongs to the play.
  for (const o of scene.children) o.userData.solid = o.name !== 'Spray reach';
  /** Somebody blows out the lanterns, or finds the switch. */
  function dim(k) {
    if (k === dark) return;
    const m = MOODS[now]; dark = k; light.set(m,k); crowd.dim(1-.8*k); own[now]?.traverse((o) => { if (o.name === 'Lights that hang') o.material.color.setScalar(1-.93*k); }); veil.material.opacity = m.beams*(1-k);
    paint(breeze.u.uTint.value, m.tint).multiplyScalar(1-.72*k); paint(breeze.u.uGlow.value, m.glow).multiplyScalar(1-.93*k);
  }
  /** Lightning far behind the trees: the sky and the soft light swell, nothing blinks. */
  function sheet(f) { far.sky.material.color.setScalar((1 + .34*f)*(1-.86*dark)); light.flash(.7*f); }

  return scene.userData.place = {
    life,
    /** The lamps of the set, for scenes that move them, and `relight` to have them where the place wants them. */
    lamps: light, relight() { light.set(MOODS[now], dark); },
    get now() { return now; },
    enter,
    /** Builds one thing that will be needed later, while the title is up. Answers whether there was anything left to do. */
    ahead: () => Object.keys(SCENERY).some(build),
    /** Changes the mood and sends the new picture and shaders to the graphics card before anybody is looking. */
    prepare(id, camera) {
      if (!enter(id) || !renderer) return;
      if (far.sky.material.map) renderer.initTexture(far.sky.material.map);
      renderer.compile(scene, camera);
    },
    on(e, w) {
      if (e.type === 'gust') breeze.announce(e.dir);
      if (e.type === 'start') breeze.rest();
      if (e.type === 'checkpoint') flare = 1;
      if (e.type in PUSH) { const [reach, strength, far] = PUSH[e.type](e); breeze.puff(far ? e.p : w.nose.tip, reach, strength, far); }
      crowd.on(e, w); life.on(e, w);
    },
    quality(name) { level = name; air.quality(name); },
    tick(w, time, dt) {
      // Every new world says once where it is. After that only prepare() moves house, as the feast does.
      if (w !== seen && w.state !== 'title' && w.level) { seen = w; enter(w.level.place); }
      const m = MOODS[now];
      // At a checkpoint every lamp in the galleries burns brighter for a moment.
      if (flare > 0) { flare = Math.max(0, flare - dt * 0.7); paint(breeze.u.uGlow.value, m.glow).multiplyScalar(1 + 1.3 * Math.sin(Math.PI * flare)); }
      dim(night.tick(w));
      breeze.tick(w, dt, m.calm); sheet(air.tick(w, dt)); crowd.tick(w, time, dt); if (!w.staged) life.tick(w, time);
    },
  };
}
