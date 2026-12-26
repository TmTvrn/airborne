// What the scenes need and the play does not have: sewn on the same loom as the big puppets, so it is the same felt, wood and wool.
import { puppet } from '../actors/big/loom.js';

export const PROPS = {
};
/** `at(x, y, z, { yaw, roll, pitch, size })` puts it into this picture. The joints are in `parts`. One unit of a prop is one unit of the set. */
export function makeProp(name) {
  const p = puppet(`prop:${name}`, PROPS[name]), { root } = p; root.name = name; root.rotation.order = 'YXZ';
  p.at = (x, y, z, { yaw = 0, roll = 0, pitch = 0, size = 1 } = {}) => { root.visible = true; root.position.set(x, y, z); root.rotation.set(roll, yaw, pitch); root.scale.setScalar(size); return p; };
  return p;
}
