import * as T from 'three';
import { YOU } from '../core/config.js';
import { V, UP, PI, sin, cos, clamp, sqrt } from '../core/math.js';
import { blot, jelly, pooled, puddle, tear } from './forms.js';

export function liquid(batch) {
  const p = V(), dir = V(), tint = new T.Color();
  const drop = batch('drops', 640, new T.IcosahedronGeometry(1, 1), jelly());
  const ball = batch('goop', 24, new T.SphereGeometry(1, 20, 14), jelly());
  const pools = pooled(24), pool = batch('puddles', 24, puddle(), pools.mat);
  const fly = batch('tears', 420, tear(), jelly(true));
  const flat = batch('blots', 200, blot(), jelly(true));
  const aim = batch('landing', 1, new T.TorusGeometry(.97,.033,6,64).rotateX(-PI/2), jelly());

  function shot(s) {
    const { r, t, big, v } = s;
    dir.copy(v).normalize();
    if (!big) {
      // A taut head, a thinning string, then a detached pearl as the acid starts falling.
      const stretch = Math.min(1, t * 34) * Math.min(1, v.length()/66);
      drop(s.p, r, 2.6*r, r, YOU, dir);
      const len = 3.7 * stretch;
      p.copy(s.p).addScaledVector(dir, -len*.5);
      drop(p, r*.45, len*.53, r*.45, '#95ce11', dir);
      p.copy(s.p).addScaledVector(dir, -len);
      drop(p, r*.6, r, r*.6, '#9bcd26', dir);
      return;
    }
    const k = s.giant ? squash(s,dir) : 1.26 + .16 * sin(21*t) + .12 * Math.min(1, v.length()/40);
    const width = r / sqrt(k);
    ball(s.p, width, r*k, width, s.borrowed ? '#f0b321' : '#abd30e', dir);
    // Small air pockets creep around the outside as the lump rolls.
    for (let i = 0; i < 9; i++) {
      const a = 2.4*i + t*4, y = .19*i - .76, w = sqrt(1-y*y)*width*.95;
      p.set(w*cos(a), y*r*k, w*sin(a)).applyQuaternion(rotation.setFromUnitVectors(UP, dir)).add(s.p);
      const b = r * (.07 + .06 * (1+sin(i*3.5)));
      drop(p,b,b,b, i%3 ? '#d4f83b' : '#f4ff9c');
    }
    if (!s.giant) for (let i = 1; i <= 3; i++) {
      const b = width * (.31 - .075*i);
      p.copy(s.p).addScaledVector(dir, -r*(1.26 + i*.63));
      p.y -= i*i*.04;
      drop(p,b,b*1.6,b, YOU, dir);
    }
  }
  // The ball of Boing is no missile: long in the air, a pancake on the floor.
  function squash(s, dir) { dir.copy(UP); return s.p.y < s.r ? .7 : 1 + .2*Math.min(1,Math.abs(s.v.y)/24) + .03*sin(s.left*19); }
  const rotation = new T.Quaternion();
  function draw(w) {
    for (const s of w.shots) shot(s);
    pools.tell(w.splats);
    for (const s of w.splats) {
      // Don't shrink the sticky footprint while the simulation still slows runners.
      const fade = clamp(s.t-5), height = .24 + .22*Math.exp(-5*s.t)*(1+sin(26*s.t));
      tint.set(0xffffff).multiplyScalar(1-.66*fade);
      const angle = s.p.x + 2*s.p.z;
      pool(s.p, s.r, height*(1-.72*fade), s.r, tint, null, angle);
      for (let i = 0; i < 11; i++) {
        const a = angle + i*2.4, d = s.r*(.9+.05*cos(i*5)); // pearls sit on the lip and leave the middle clear
        const b = (.18+.14*sin(1.6*i)) * (1-.85*fade);
        p.set(s.p.x+d*cos(a), s.p.y+height*.7, s.p.z+d*sin(a));
        if (w.splats.some((o) => o !== s && (p.x-o.p.x)**2+(p.z-o.p.z)**2 < o.r*o.r*.8)) continue; // that lip has run into another puddle
        drop(p, b*1.3, b*(1+.21*sin(w.t*6+i)), b, YOU);
      }
    }
    const n = w.nose;
    if (!n.charge) return;
    const r = 3 + n.charge*4.2;
    p.copy(n.land);
    if (p.y < 1.2) p.y = .44;
    aim(p,r,r,r,YOU);
    for (let i = 0; i < 25; i++) {
      const a = i * 2.4 + w.t*.32, d = r*(.97+.05*sin(9*i));
      const b = .09 + .09 * (1+cos(4*i));
      dir.set(p.x+d*cos(a), p.y, p.z+d*sin(a));
      drop(dir,b,b,b,'#daff60');
    }
  }
  return { draw, drop, flat, fly };
}
