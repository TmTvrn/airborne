// What the eight side doors look like while they are played. The rules hand over a few numbers in w.rules (their header in src/sim/doors.js says
// which), and one small file per door turns them into something to look at. The darkness of Lights Out itself belongs to the place, see place/night.js.
//
// Every door is { on(e, w)?, draw(w, dt) } and gets the same tools.
import * as T from 'three';
import { MOST } from '../../core/config.js';
import { PI } from '../../core/math.js';
import { birthday, bomb, flat, lump, pepper } from './shapes.js';
import { cake } from './cake.js';
import { dark } from './dark.js';
import { boing, snow } from './balls.js';
import { fuse } from './fuse.js';
import { appetite, bless } from './noses.js';
import { tennis } from './tennis.js';

export function makeDoors({ scene, batch, seed, wool, fly, pop, thud, fire }) {
  const felt = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), plain = new T.MeshBasicMaterial({ toneMapped: false, fog: false });
  const tools = {
    scene, seed, wool, fly, pop, thud, fire,
    glow: batch('glints', 160, new T.IcosahedronGeometry(1, 1), plain), // shines by itself: eyes in the dark, sparks, a candle
    ring: batch('rings on the floor', 14, new T.TorusGeometry(1, 0.035, 5, 56).rotateX(-PI / 2), new T.MeshBasicMaterial({ toneMapped: false })),
    cloth: batch('round cloth', 3, flat(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, transparent: true, opacity: 0.6, depthWrite: false })),
    slice: batch('birthday cake', 6, birthday(), felt, true), bomb: batch('their own bombs', MOST, bomb(), felt, true),
    lump: batch('snowballs', 4, lump(), felt, true), pepper: batch('pepper', 60, pepper(), felt),
  };
  const makers = { appetite, bless, boing, cake, dark, fuse, snow, tennis }, built = {}, idle = { draw() {} };
  const now = (w) => { const id = w?.rules?.id; return id && makers[id] ? (built[id] ??= makers[id](tools)) : idle; };
  let before = idle;
  return {
    on(e, w) { if (e.type === 'start') for (const door of Object.values(built)) door.on?.(e, w); else now(w).on?.(e, w); },
    draw(w, dt) { const door = now(w); if (door !== before) before.leave?.(); (before = door).draw(w, dt); },
  };
}
