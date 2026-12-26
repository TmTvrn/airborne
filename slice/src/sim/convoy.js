import { APPROACH, FAR } from '../core/config.js';
import { clamp, cos, ease, mix, sin, V } from '../core/math.js';

// Lift over the gallery, then settle into the normal flight lane. This is a
// real, targetable part of the approach. Only the ground grew by five percent.
export function approach(e, go) {
  e.d -= (e.kind === 'hauler' ? 8.5 : 10) * go;
  const u = clamp((e.d - FAR) / (e.entry - FAR));
  e.y = mix(e.cruise, 24, ease(u)) + .48 * sin(e.t * 3.2 + e.seed) * sin(Math.PI * u);
  if (e.d <= FAR) e.s = 'in';
}

export function convoy(spawn, tell, toss, windUp) {
  // Not for you: a parcel on its way from one side to the other, far back and high up, over the heads of everybody who waits there.
  // It never delivers and never hurts. Whoever shoots it down decides where it lands.
  function passing(e, go) {
    e.d += clamp(e.lane - e.d, -go * 9, go * 9); e.a += e.pass * go * 6.5 / e.d; e.leaving = true;
    if (e.a * e.pass > 1) { e.dead = true; tell('passed', { foe: e }); }
  }
  function hauler(e, dt, go) {
    if (e.pass) return passing(e, go);
    if (e.leaving) {
      e.d += go * 12;
      e.y += go * 7;
      if (e.y > 34 || e.d > APPROACH) e.dead = true;
      return;
    }
    // The catch rattles for a little over one second before it opens.
    e.d -= go * 7;
    e.wind = clamp((42 - e.d) / 8);
    e.s = e.wind > 0 ? 'tell' : 'in';
    if (e.wind < 1) return;
    const y = e.y - 4.35;
    const ram = spawn('ram', { a: e.a, d: e.d, y, s: 'drop', vy: 0 });
    if (ram) tell('drop', { foe: e, what: 'ram', cargo: ram });
    e.load = null;
    e.leaving = true;
    e.s = 'in';
    e.wind = 0;
  }
  function ram(e, dt, go) {
    if (e.s === 'drop') {
      e.vy -= 18 * dt;
      e.y += e.vy * dt;
      if (e.y <= 2) {
        e.y = 2;
        e.s = 'in';
        e.vy = 0; e.landed = e.t;
        tell('land', { foe: e, p: V(cos(e.a) * e.d, 0, sin(e.a) * e.d) });
      }
      return;
    }
    // It was sent for a reason: the toughest shell on the ground, and it rolls closer after every shot.
    e.stop ??= 21;
    if (e.d > e.stop) { e.d = Math.max(e.stop, e.d - go * 6); e.s = 'in'; return; }
    if (windUp(e, dt, .85, 1.25, .8)) {
      const muzzle = e.d - 3.4;
      e.fired = true;
      for (const z of [-1.6, 1.6]) toss(e, V(muzzle * cos(e.a), 2.1, muzzle * sin(e.a)), V(0, 6.5, z), 22, false);
      e.stop = Math.max(13, e.stop - 4);
    }
  }
  return { hauler, ram };
}
