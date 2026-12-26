// What can hurt right now, in a few words, the most urgent first. Pure: it reads the world.
// `danger` is about to land. `care` is good to know and gives way to a lesson.
import { KIND } from '../core/config.js';

const DANGER = {
  drop: 'Hauler dropping a Ram', cannon: 'Ram firing', bomb: 'Bomb coming', net: 'Net! Swat it', dive: 'Glider diving', goop: 'Your own goop! Breathe it in', final: 'It takes a very deep breath. Feed it',
  swoop: 'They all agree! Shoot its nose', knot: 'That knot glows. Shoot it', foot: 'It lifts a foot. Goop it', run: 'They run at you with the bomb', hatch: 'A hatch opens. Shoot into it',
  ballast: 'Ballast overboard', chairs: 'They throw the furniture', snipe: 'It takes aim. Hit its nose', back: 'It gives them back. All of them', boss: 'Here it comes',
};
const CARE = {
  carrier: 'Bomb above', line: 'Glider lining up', lane: 'The dragon lines up', dirt: 'Digger throwing', grab: 'Too close. Vacuum them', plug: 'Nose plugged. Full goop blows it out',
  pods: 'They let the next ones down', music: 'A piper makes them quick', dry: 'Dry. Wait, or eat somebody',
};
// What a boss is up to, by the name its own file gives the attack.
const VOLLEY = { stomp: 'foot', bomb: 'bomb', run: 'run', hatch: 'hatch', ballast: 'ballast', pods: 'pods', chairs: 'chairs', goop: 'goop', snipe: 'snipe', return: 'back' };

function find(w) {
  const some = (test) => w.foes.some((e) => !e.dead && test(e)), boss = w.boss?.foe;
  if (w.throws.some((x) => x.bomb && x.v.x < 0 && !x.dead)) return 'bomb';
  if (w.throws.some((x) => x.net && !x.dead)) return 'net';
  if (boss && !boss.dead) {
    if (boss.final) return 'final';
    if (boss.s === 'dive') return 'swoop';
    if (w.throws.some((x) => x.goop && !x.dead)) return 'goop';
    if (boss.mode === 'line' && boss.wind > 0) return 'lane';
    if (boss.wind > 0.15) return boss.kind === 'kite' ? 'knot' : VOLLEY[boss.volley] ?? 'boss';
  }
  if (some((e) => e.kind === 'glider' && e.s === 'dive')) return 'dive';
  if (some((e) => e.load === 'ram' && e.wind > 0)) return 'drop';
  if (some((e) => e.kind === 'ram' && e.wind > 0.3)) return 'cannon';
  if (some((e) => e.load === 'bomb' && e.wind > 0)) return 'carrier';
  if (w.plug > 0) return 'plug';
  if (some((e) => e.kind === 'glider' && e.s === 'warn' && e.wind > 0)) return 'line';
  if (some((e) => e.kind === 'digger' && e.wind > 0.3)) return 'dirt';
  if (some((e) => KIND[e.kind].small && e.s === 'tell' && e.wind > 0.45 && e.d <= 10)) return 'grab';
  if (w.nose.dry) return 'dry';
  return some((e) => e.kind === 'piper' && e.s === 'play') ? 'music' : '';
}
/** The one threat worth a word: { id, kind: 'danger' | 'care', text }, or null. */
export function threat(w) {
  const id = w.state === 'play' ? find(w) : '';
  return id ? { id, kind: DANGER[id] ? 'danger' : 'care', text: DANGER[id] ?? CARE[id] } : null;
}
