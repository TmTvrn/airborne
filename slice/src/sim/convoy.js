import { APPROACH, FAR } from '../core/config.js';
import { clamp, cos, ease, mix, sin, V } from '../core/math.js';

// Lift over the gallery, then settle into the normal flight lane. This is a
// real, targetable part of the approach. Only the ground grew by five percent.
export function approach(e, dt) {
  e.d -= (e.kind === 'hauler' ? 8.5 : 10) * dt;
  const u = clamp((e.d-FAR)/(e.entry-FAR));
  e.y = mix(e.cruise, 24, ease(u)) + .48*sin(e.t*3.2+e.seed)*sin(Math.PI*u);
  if (e.d <= FAR) e.s = 'in';
}

export function convoy(spawn, tell, toss) {
  function hauler(e, dt) {
    if (e.leaving) {
      e.d += dt*12;
      e.y += dt*7;
      if (e.y > 34 || e.d > APPROACH) e.dead = true;
      return;
    }
    // The catch rattles for a little over one second before it opens.
    e.d -= dt*7;
    e.wind = clamp((42-e.d)/8);
    e.s = e.wind > 0 ? 'tell' : 'in';
    if (e.wind < 1) return;
    const y = e.y-4.35;
    const ram = spawn('ram',{a:e.a, d:e.d, y, s:'drop', vy:0});
    if (ram) tell('drop',{foe:e, what:'ram', cargo:ram});
    e.load = null;
    e.leaving = true;
    e.s = 'in';
    e.wind = 0;
  }
  function ram(e, dt) {
    if (e.s === 'drop') {
      e.vy -= 18*dt;
      e.y += e.vy*dt;
      if (e.y <= 2) {
        e.y = 2;
        e.s = 'in';
        e.vy = 0; e.landed = e.t;
        tell('land',{foe:e, p:V(cos(e.a)*e.d,0,sin(e.a)*e.d)});
      }
      return;
    }
    if (e.d > 21) {
      e.d = Math.max(21,e.d-dt*4.4*(e.stuck ? .3 : 1));
      return;
    }
    e.timer += dt;
    e.wind = clamp((e.timer-.85)/1.25);
    e.s = e.wind > 0 ? 'tell' : 'aim';
    if (e.wind >= 1) {
      const muzzle = e.d-3.4;
      e.fired = true;
      toss(e,V(muzzle*cos(e.a),2.1,muzzle*sin(e.a)),V(0,6.5,0),22,false);
      e.timer = e.wind = 0;
      e.s = 'aim';
    }
  }
  return { hauler, ram };
}
