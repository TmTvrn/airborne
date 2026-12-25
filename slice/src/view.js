// Puts everybody on stage and keeps bodies in step with the rules.
import * as T from 'three';
import { CAMERA } from './core/config.js';
import { frameCamera } from './core/framing.js';
import { clamp } from './core/math.js';
import { twos } from './sim/world.js';
import { makeActor, warmCast } from './actors/index.js';
import { makeHero } from './hero/index.js';
import { makePlace } from './place/index.js';
import { studio } from './skin/studio.js';
import { makeFx } from './fx/index.js';
export function makeView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(CAMERA.fov, 1, 0.5, 260), ctx = { scene, renderer }, place = makePlace(ctx), hero = makeHero(ctx), fx = makeFx(ctx), bodies = new Map(); scene.add(hero.root);
  studio(renderer, scene);
  let titleDrawn = false, prepared = false;
  const size = (w, h, ratio = 1) => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    frameCamera(camera, w / h);
    titleDrawn = false;
  };
  const still = () => { camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld(); }; still();
  return {
    renderer, scene, camera, size, bodies,
    on(e, w) {
      // Restarting constructs a new world whose IDs begin at one again.
      if (e.type === 'start') {
        for (const body of bodies.values()) { scene.remove(body.root); body.dispose?.(); }
        bodies.clear();
      }
      fx.on(e, w);
    },
    draw(w, dt) {
      // The illustrated title covers the world. Keep one frame for the help
      // scrim and spend the next frame preparing the reusable puppets.
      if (w.state === 'title' && titleDrawn) {
        if (!prepared) {
          warmCast();
          prepared = true;
        }
        return;
      }
      titleDrawn = w.state === 'title';
      const time = twos(w.t), seen = new Set();
      for (const e of w.foes) {
        if (e.t < 0) continue; seen.add(e.id); let b = bodies.get(e.id);
        if (!b) { b = makeActor({ ...ctx, kind: e.kind, foe: e, size: 1024 }); bodies.set(e.id, b); scene.add(b.root); }
        b.root.position.copy(e.p); if (e.pull) { b.root.rotation.set(time * 5, e.yaw, time * 7); b.root.scale.setScalar((b.full ??= b.root.scale.x) * clamp(1.15 - e.pull, 0.3)); } else { b.root.rotation.set(0, e.yaw, e.s === 'fall' ? time * 9 : 0); if (b.full) b.root.scale.setScalar(b.full); }
        b.pose(e, time); b.tick(dt, e);
      }
      for (const [id, b] of bodies) if (!seen.has(id)) { scene.remove(b.root); b.dispose?.(); bodies.delete(id); }
      hero.pose(w, time); hero.tick(dt, w); place.tick(w, time, dt); fx.draw(w, dt);
      still(); const j = w.shake ** 2 * 0.7, r = () => (Math.random() * 2 - 1) * j; if (j > 0.001) { camera.position.add({ x: r(), y: r(), z: r() }); camera.updateMatrixWorld(); }
      renderer.render(scene, camera);
    },
  };
}
