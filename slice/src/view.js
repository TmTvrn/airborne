// Puts everybody on stage and keeps bodies in step with the rules.
import * as T from 'three';
import { CAMERA } from './core/config.js';
import { frameCamera } from './core/framing.js';
import { nearestFirst } from './core/order.js';
import { twos } from './sim/world.js';
import { ACTORS, WARMUP } from './actors/index.js';
import { makeTroupe } from './actors/troupe.js';
import { makeHero } from './hero/index.js';
import { makePlace } from './place/index.js';
import { studio } from './skin/studio.js';
import { makeFx } from './fx/index.js';
import { makeScenes } from './scenes/index.js';
export function makeView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(CAMERA.fov, 1, 0.5, 260), ctx = { scene, renderer }, place = makePlace(ctx), hero = makeHero(ctx), fx = makeFx(ctx), troupe = makeTroupe(ctx); scene.add(hero.root);
  const scenes = makeScenes({ renderer, scene, hero, place, troupe });
  studio(renderer, scene); nearestFirst(scene, hero.root);
  // Shadows are drawn some forty times a second, never in a picture in which the puppets take a new pose: those have enough to do.
  // The soft patches under the feet follow every picture, so nobody comes off the ground in between.
  renderer.shadowMap.autoUpdate = false; let since = 1, posed = -1;
  function shadows(time, dt) { since += dt; const busy = time !== posed; posed = time; if (since < (busy ? 0.045 : 0.022)) return; since = 0; renderer.shadowMap.needsUpdate = true; }
  let titleDrawn = false;
  // Every effect goes over the graphics card once as well. The first net or the first Return must not cost a frame.
  function rehearse() {
    const shy = []; scene.traverse((o) => { if (o.isMesh && !o.visible) shy.push(o); });
    for (const o of shy) { o.visible = true; if (o.isInstancedMesh && !o.count) { o.count = 1; o.userData.shy = true; } }
    renderer.shadowMap.needsUpdate = true; troupe.parade(camera); scenes.rehearse();
    for (const o of shy) { o.visible = false; if (o.userData.shy) { o.count = 0; delete o.userData.shy; } }
  }
  // Sewing takes time. One small job per frame while a menu covers the clearing, never in play.
  const chores = [...WARMUP, ...Object.keys(ACTORS).map((kind) => () => troupe.sew(kind)), () => { rehearse(); titleDrawn = false; }];
  const size = (w, h, ratio = 1) => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    frameCamera(camera, w / h);
    titleDrawn = false;
  };
  const still = () => { camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld(); }; still();
  return {
    renderer, scene: scenes, set: scene, camera, size, bodies: troupe.bodies, troupe,
    on(e, w) {
      if (e.type === 'start') since = 1; // a new evening begins with shadows
      troupe.on(e, w);
      hero.on?.(e, w);
      fx.on(e, w);
    },
    draw(w, dt) {
      if (scenes.draw(dt)) { titleDrawn = false; return; }
      // The illustrated title covers the world. Keep one frame for the help
      // scrim and spend the next ones preparing the reusable puppets.
      if (w.state === 'title' && titleDrawn) {
        const chore = chores.shift(); if (chore) chore(); else scenes.work();
        return;
      }
      titleDrawn = w.state === 'title';
      const time = twos(w.t);
      troupe.draw(w, time, dt);
      hero.pose(w, time); hero.tick(dt, w); place.tick(w, time, dt); fx.draw(w, dt, troupe.home, troupe.wrecks);
      still(); const j = w.shake ** 2 * 0.7, r = () => (Math.random() * 2 - 1) * j; if (j > 0.001) { camera.position.add({ x: r(), y: r(), z: r() }); camera.updateMatrixWorld(); }
      // Exposure belongs to the place. Effects only dip or lift it for the length of a breath.
      const daylight = renderer.toneMappingExposure; renderer.toneMappingExposure = daylight * fx.light;
      shadows(time, dt); renderer.render(scene, camera);
      renderer.toneMappingExposure = daylight; scenes.veil(dt);
    },
  };
}
