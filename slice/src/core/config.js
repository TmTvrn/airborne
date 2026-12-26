// Everything two owners need to agree on. Change it only with the director.
// Units: 1 = one small creature's head height. y up from the ground, the player looks along +x, enemies come from +x and face -x.

// Four colors mean something and never decorate.
export const YOU = '#b8f23c'; // glowing lime: goop and acid, always the brightest thing
export const RED = '#ff2f2f'; // this part can hurt
export const AMBER = '#ffae1a'; // about to hurt
export const BONE = '#f3ead6'; // safe, neutral, words
export const ROOM = { near: '#2a1044', mid: '#59298a', far: '#8a69c2', floor: '#47206e' }; // one purple family, dark near, pale far

// The cast. `size` is the hit radius. Colors are the ones of the approved picture, one per kind.
export const KIND = {
  floater: { name: 'Floater', color: '#6f9e34', hp: 1, size: 1.4, small: true, fly: true }, // dangles from dandelion seeds
  runner: { name: 'Runner', color: '#6f9e34', hp: 1, size: 1.4, small: true }, // the floater after landing
  captain: { name: 'Captain', color: '#ff4fa8', hp: 1, size: 1.4, small: true }, // leads a squad, rides the brute
  glider: { name: 'Glider', color: '#4a86ff', hp: 3, size: 2.1, fly: true }, // dives on wings it built itself
  brute: { name: 'Brute', color: '#ffd23c', hp: 14, size: 3 }, // walking shield in a coat of leaves
  packer: { name: 'Packer', color: '#ff7a33', hp: 12, size: 2.7 }, // four legs, basket, crew
  hauler: { name: 'Hauler', color: '#ffe3a2', hp: 18, size: 3.5, fly: true },
  ram: { name: 'Ram', color: '#ce7442', hp: 16, size: 2.75 },
  dragon: { name: 'Dragon', color: '#2fe0d0', hp: 20, size: 3.5, fly: true }, // carries a basket of floaters or a bomb
  // One new team player per place. They answer to a verb first and to force second.
  roof: { name: 'Leaf Roof', color: '#e9e2c0', hp: 10, size: 3 }, // four runners under one leaf, acid runs off
  digger: { name: 'Digger', color: '#c3c7dc', hp: 4, size: 1.9 }, // travels under ground, throws dirt
  piper: { name: 'Piper', color: '#bfe6ff', hp: 6, size: 2.2 }, // plays for the others from far back
  netter: { name: 'Netter', color: '#7ff0c0', hp: 9, size: 2.8, fly: true }, // two on a loom, one net, your nose
  // Bosses carry their own health in parts. `size` is only the body around them.
  airship: { name: 'The Good Ship Enough', color: '#f3ead6', hp: 100, size: 7, fly: true, boss: true },
  tower: { name: 'Everyone on Top', color: '#ffd23c', hp: 100, size: 5, boss: true },
  kite: { name: 'The Long Argument', color: '#2fe0d0', hp: 100, size: 3, fly: true, boss: true },
  double: { name: 'You, But Better', color: '#b98a5a', hp: 100, size: 5, boss: true },
};
export const SMALL = Object.keys(KIND).filter((k) => KIND[k].small);

export const HALF = 1; // half the angle of the cone, in radians: 115 degrees in all. The owner asked for twice the first width.
export const STRETCH = 1.05;
export const FAR = 58 * STRETCH; // Edge of the walkable clearing.
export const APPROACH = 86; // Airborne transports cross the galleries first.
export const REACH = 36; // how far acid goes
export const HEALTH = 6;
export const MOST = 48; // enemies at once
export const SIZE = 1.45; // drawn scale of an enemy
export const CAMERA = { at: [-18, 24, 16], to: [20, 6.5, 9.25], fov: 63 }; // Fixed shoulder shot at 16:9. Leave room for the far right approach.
