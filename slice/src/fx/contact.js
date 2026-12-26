// One instanced layer per penumbra. The sun casts the actual silhouettes.
// These soft patches account for the indirect light blocked close to a foot,
// and keep a faint, vertical depth cue below moving targets.
import * as T from 'three';
import { MOST } from '../core/config.js';
import { about } from '../actors/about.js';
import { V, clamp } from '../core/math.js';

export function contacts(batch) {
  const size = 64, data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; ++i) {
    const x = (i % size + .5) * 2 / size - 1;
    const z = (Math.floor(i / size) + .5) * 2 / size - 1;
    const falloff = Math.max(0, 1 - x*x - z*z);
    data.set([255, 255, 255, Math.round(255 * falloff ** 2.6)], i * 4);
  }
  const map = new T.DataTexture(data, size, size);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  const quad = new T.PlaneGeometry(2, 2).rotateX(-Math.PI/2);
  const layer = (name, count, opacity) => batch(name, count, quad, new T.MeshBasicMaterial({
    color: '#140a21', map, transparent: true, opacity, depthWrite: false, toneMapped: false,
  }), true);
  const near = layer('foot contact', MOST, .70), soft = layer('shadows', MOST + 64, .32);
  const point = V();
  function shade(o, radius) {
    const h = Math.max(0, o.p.y - 2);
    point.set(o.p.x, .036, o.p.z);
    const wide = radius * (1.5 + .45 * clamp(h / 16));
    soft(point, wide, 1, wide);
    if (o.kind && h < 3) {
      const r = radius * (1 - h / 3);
      const long = o.kind === 'brute' || o.kind === 'packer';
      if (o.stuck) point.y = .4; // feet in goop press on its surface
      near(point, r * (long ? 1.54 : 1.12), 1, r * (long ? 1.19 : .87), null, null, o.yaw);
    }
  }
  return w => {
    for (const e of w.foes) if (e.s !== 'warn') shade(e, about(e.kind).size);
    for (const s of w.shots) if (s.big) shade(s, s.r);
    for (const s of w.throws) shade(s, s.bomb ? 2.2 : 1.1);
  };
}
