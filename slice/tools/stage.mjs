// What every measuring tool needs: the game's camera without a screen, and a few sums.
import * as T from 'three';
import { CAMERA } from '../src/core/config.js';
import { frameCamera } from '../src/core/framing.js';

/** The real camera at one shape of the picture. */
export function cameraFor(aspect = 16 / 9) {
  const camera = new T.PerspectiveCamera(CAMERA.fov, aspect, 0.5, 260);
  camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld(); frameCamera(camera, aspect); return camera;
}
export const sum = (list, f) => list.reduce((s, x) => s + f(x), 0), mean = (list, f) => sum(list, f) / list.length;
export const merge = (list) => { const o = {}; for (const x of list) for (const k in x) o[k] = (o[k] ?? 0) + x[k]; return o; };
export const show = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ');
