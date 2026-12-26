// Small rewards, seen in the corner of the eye. One look for each: a save is a ring of cream feathers that opens where it nearly went wrong,
// the golden one leaves glitter behind it, and every stage of the chain throws a wreath round your nose with one more color than the last.
import { BONE } from '../core/config.js';
import { PI, V, cos, makeRandom, sin } from '../core/math.js';

const GILT = ['#ffe9a8', '#ffcf5c', '#fff8dc'], PETALS = ['#ffd9e6', '#cfc0ff', '#bfe9ff', '#ffc7a8', '#fff3c4'];
const BONUS = { nick: [2.6, 8], close: [2.4, 10], bomb: [5.5, 18], intercept: [4.2, 12], over: [6, 14], gold: [5.5, 16] }; // [size of the ring, feathers]
const LONG = 0.75;

export function makeJoys({ seed, pop, fire }) {
  const wreaths = [], saves = [], rnd = makeRandom(31), at = V(), up = V(), side = V(), dir = V(); let stage = 0, wait = 0;
  function trail(e, t, dt) {
    for (let i = 0; i < 5; i++) { // glints that turn around it and catch the light one after the other
      const a = t * 4 + i * 1.257, s = 0.3 * Math.abs(sin(t * 6 + i * 2)); at.set(e.p.x + cos(a) * 1.7, e.p.y + 0.5 + sin(a * 1.7) * 1.4, e.p.z + sin(a) * 1.7); seed(at, s * 0.45, s * 1.8, s * 0.45, GILT[2]); seed(at, s * 1.8, s * 0.45, s * 0.45, GILT[i % 2]);
    }
    if (dt && (wait -= dt) < 0) { wait = 0.05; pop(at.copy(e.p).setY(e.p.y - 0.6), GILT[Math.floor(rnd(3))], 1, 3, 0.26); }
  }
  /** Feathers that open like a fan in front of the camera. */
  function fan(p, u, r, n, colors, turn) {
    for (let i = 0; i < n; i++) {
      const a = turn + i / n * 2 * PI + u * 1.4, far = r * (0.35 + 0.65 * (1 - (1 - u) ** 3)), s = r * 0.085 * sin(PI * Math.min(1, u * 1.1 + 0.12));
      dir.set(0.2 * cos(a), cos(a), sin(a)).normalize(); at.copy(p).addScaledVector(dir, far); at.y -= 1.6 * u * u; seed(at, s * 0.8, s * 2.7, s * 0.4, colors[i % colors.length], dir, a);
    }
  }
  return {
    on(e, w) {
      if (e.type === 'start') { wreaths.length = saves.length = 0; stage = w.chain?.stage ?? 0; }
      if (e.type === 'bonus' && BONUS[e.id]) {
        const [r, n] = BONUS[e.id], golden = e.id === 'gold'; saves.push({ p: (e.p ?? w.nose.tip).clone(), age: 0, r, n, colors: golden ? GILT : [BONE, BONE, '#cfeeb4'], turn: rnd(6) }); if (saves.length > 5) saves.shift();
        if (golden) for (const c of GILT) pop(e.p, c, 12, 13, 0.34);
      }
      if (e.type === 'gold' && e.state === 'in') fire(e.p, 5, 0.6, GILT[1], 12);
      if (e.type === 'chain') { if (e.stage > stage) wreaths.push({ age: 0, stage: e.stage }); stage = e.stage; }
      if (e.type === 'chainDrop') { // it wilts
        stage = e.stage ?? 0; for (let i = 0; i < 7; i++) pop(at.set(w.nose.tip.x - 1 + rnd(3), w.nose.tip.y + rnd(1.5), w.nose.tip.z + rnd(-3, 3)), '#7d6a86', 1, 2, 0.3);
      }
    },
    draw(w, dt) {
      for (const e of w.foes) if (e.gold && !e.dead && e.t >= 0) trail(e, w.t, dt);
      for (let i = saves.length - 1; i >= 0; i--) { const s = saves[i]; s.age += dt; if (s.age > 0.55) saves.splice(i, 1); else fan(s.p, s.age / 0.55, s.r, s.n, s.colors, s.turn); }
      const n = w.nose; up.set(0, 1, 0); side.crossVectors(n.aim, up).normalize(); up.crossVectors(side, n.aim);
      for (let i = wreaths.length - 1; i >= 0; i--) { // slips off over the nose, along the way it points
        const x = wreaths[i], u = (x.age += dt) / LONG, many = 10 + 5 * x.stage; if (u >= 1) { wreaths.splice(i, 1); continue; }
        for (let k = 0; k < many; k++) {
          const a = k / many * 2 * PI + u * 5, r = 1.7 + 0.35 * x.stage * u + 0.9 * u, s = 0.34 * sin(PI * Math.min(1, u + 0.1)); dir.copy(side).multiplyScalar(cos(a)).addScaledVector(up, sin(a));
          at.copy(n.tip).addScaledVector(n.aim, -3.5 + 6.5 * u + 0.4 * sin(a * 3)).addScaledVector(dir, r); seed(at, s * 0.8, s * 1.7, s * 0.4, PETALS[k % Math.min(PETALS.length, x.stage + 1)], dir, a);
        }
      }
    },
  };
}
