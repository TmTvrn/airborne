import { CAMERA } from './config.js';

// Keep both ends of the spawn arc on narrower screens. On wide displays
// tighten the shot only until the gun and the high dive lanes need the height.
export function frameCamera(camera, aspect) {
  const halfHeight = Math.tan(CAMERA.fov * Math.PI / 360);
  camera.aspect = aspect;
  camera.fov = Math.atan(halfHeight * Math.max(16 / 9 / aspect, 0.93)) * 360 / Math.PI;
  camera.updateProjectionMatrix();
}
