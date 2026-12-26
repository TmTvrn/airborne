// Every big body has two skins over the same points: the full one, and a thrifty one in which feathers and stems
// take every second row. All pieces are still there and end where they ended before.
// Shadows always use the thrifty one, the picture only uses it for somebody far away.
import { Vector3 } from 'three';

const AWAY = 52; // units from the camera: a feather is three pixels wide there
const at = new Vector3(), eye = new Vector3();

/** The rows or columns a thrifty patch keeps: every second one and always the last. */
export const everySecond = (n) => Array.from({ length: Math.ceil(n / 2) + 1 }, (_, i) => Math.min(n, i * 2));

/** Puts both skins into one index, first the full one. Returns where the thrifty one lies. */
export function twoSkins(g, thrifty) {
  const full = g.index.count; g.setIndex([...g.index.array, ...thrifty]); g.setDrawRange(0, full);
  return { full, start: full, count: thrifty.length };
}

/** Lets a mesh change skins. A boss is large at any distance: `whole` leaves it the full one in the picture. */
export function wear(mesh, skins, whole) {
  const short = (g) => g.setDrawRange(skins.start, skins.count), full = (g) => g.setDrawRange(0, skins.full);
  mesh.onBeforeShadow = (r, o, c, s, g) => short(g);
  mesh.onAfterShadow = (r, o, c, s, g) => full(g);
  if (whole) return;
  mesh.onBeforeRender = (r, s, camera, g) => { if (at.setFromMatrixPosition(mesh.matrixWorld).distanceTo(eye.setFromMatrixPosition(camera.matrixWorld)) > AWAY) short(g); };
  mesh.onAfterRender = (r, s, camera, g) => full(g);
}
