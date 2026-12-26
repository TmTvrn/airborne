// The photographer of the photo mode: a camera that may walk about in the held clearing, three lamps to choose from, and the finished picture.
// The camera of the play is only read, never touched. Lamps are changed for one picture at a time, so there is nothing to put back on leaving.
import * as T from 'three';
import { clamp } from '../core/math.js';
import { FRAMES } from './frames.js';

// Where one may stand: on the clearing, above the ground, and above the back of the host. The set is built for one side only,
// so the edge of the picture never turns further than EDGE away from straight ahead. A long lens may therefore look around more.
const ROOM = { x: [-20, 30], y: [2.6, 30], z: [-22, 22] }, BACK = { from: 3, over: 12, high: 13 }, EDGE = 1.2, PITCH = [-0.95, 0.42], FOV = [16, 75];
const SPEED = 15, SLOW = 6; // paces in a second at the widest lens, and how softly it starts and stops

// Factors on the three lamps of the place: [sky, sun, fill], what is mixed into their colour, and the exposure.
export const LIGHTS = [
  { id: 'is', name: 'As it is' },
  { id: 'noon', name: 'Noon', power: [1.25, 1.2, 1.1], tint: '#fff6e0', mix: 0.55, exposure: 1.1 },
  { id: 'gold', name: 'Last sun', power: [0.55, 1.35, 0.7], tint: '#ff9a4a', mix: 0.6, exposure: 1 },
  { id: 'moon', name: 'Moon', power: [0.5, 0.75, 1.2], tint: '#7f9dff', mix: 0.75, exposure: 0.8 },
  { id: 'stage', name: 'One lamp', power: [0.12, 1.5, 0.15], tint: '#fff0d8', mix: 0.4, exposure: 1 },
];

export function makeDarkroom({ renderer, set, camera: seat }) {
  const camera = new T.PerspectiveCamera(), way = new T.Vector3(), go = new T.Vector3(), glide = new T.Vector3(), turn = new T.Euler(0, 0, 0, 'YXZ'), lamps = [];
  let yaw = 0, pitch = 0, fov = 50;
  const FRONT = -Math.PI / 2; // looking down the clearing

  const floor = (x) => ROOM.y[0] + BACK.high * clamp((BACK.from - x) / BACK.over);
  function aim(aspect) { const side = Math.max(0.2, EDGE - Math.atan(Math.tan((fov * Math.PI) / 360) * aspect)); yaw = clamp(yaw, -side, side); }

  function light(look, draw) {
    lamps.length = 0; set.traverse((o) => { if (o.isLight) lamps.push(o); });
    const order = [(o) => o.isHemisphereLight, (o) => o.castShadow, () => true], had = lamps.map((o) => [o.intensity, o.color.clone(), o.groundColor?.clone()]), exposure = renderer.toneMappingExposure;
    if (look.power) {
      const tint = new T.Color(look.tint);
      for (const o of lamps) { o.intensity *= look.power[order.findIndex((is) => is(o))]; o.color.lerp(tint, look.mix); o.groundColor?.lerp(tint, look.mix * 0.5); }
      renderer.toneMappingExposure = exposure * look.exposure;
    }
    draw();
    renderer.toneMappingExposure = exposure; lamps.forEach((o, i) => { o.intensity = had[i][0]; o.color.copy(had[i][1]); if (had[i][2]) o.groundColor.copy(had[i][2]); });
  }

  return {
    /** Back to the seat of the player. */
    reset() { turn.setFromQuaternion(seat.quaternion); yaw = turn.y - FRONT; pitch = turn.x; fov = seat.fov; camera.position.copy(seat.position); glide.set(0, 0, 0); },
    look(x, y) { const k = fov / 63; yaw -= x * k; pitch = clamp(pitch - y * k, ...PITCH); },
    zoom(by) { fov = clamp(fov / by, ...FOV); },
    /** Wishes between -1 and 1: right, up, ahead. */
    walk(right, up, ahead, dt) {
      go.set(right, 0, -ahead).applyAxisAngle(T.Object3D.DEFAULT_UP, yaw + FRONT); go.y = up; if (go.length() > 1) go.normalize();
      glide.lerp(go, 1 - Math.exp(-dt * SLOW)); way.copy(camera.position).addScaledVector(glide, SPEED * (0.35 + 0.65 * (fov / FOV[1])) * dt);
      camera.position.set(clamp(way.x, ...ROOM.x), clamp(way.y, floor(way.x), ROOM.y[1]), clamp(way.z, ...ROOM.z));
    },
    draw(look) {
      const { width, height } = renderer.domElement;
      aim(width / height); camera.rotation.set(pitch, yaw + FRONT, 0, 'YXZ'); camera.fov = fov; camera.aspect = width / height; camera.near = 0.3; camera.far = seat.far; camera.updateProjectionMatrix();
      light(look, () => renderer.render(set, camera));
    },
    /** The picture as it is on the screen, cut to its frame. The canvas forgets it after this very moment, so it is copied at once. */
    take(look, frame) {
      this.draw(look);
      const from = renderer.domElement, cut = FRAMES[frame].window(from.width, from.height), c = document.createElement('canvas'); c.width = cut.out.w; c.height = cut.out.h;
      const g = c.getContext('2d'); g.translate(-cut.out.x, -cut.out.y); g.drawImage(from, 0, 0); FRAMES[frame].paint(g, cut);
      return new Promise((done) => c.toBlob(done, 'image/png'));
    },
  };
}
