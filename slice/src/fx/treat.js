// The Return, the biggest treat in the game. Everybody who was swallowed keeps their own color, and here the goop takes it over:
// it is sucked together at the nose while you strain, trails behind the ball in ribbons, bursts into a fountain,
// and then everyone bowls across the clearing on a string of their own dye that leaves a blot at every bounce.
import * as T from 'three';
import { BONE, RED, YOU } from '../core/config.js';
import { about } from '../actors/about.js';
import { V, UP, PI, clamp, cos, makeRandom, max, min, sin, sqrt } from '../core/math.js';
import { jelly } from './forms.js';

const LINKS = 13, TRAILS = 14, BLOTS = 44, BLOBS = 130, STAY = 2.6; // seconds a blot stays on the ground
export function makeTreat(batch, seed) {
  const goo = batch('dyed goop', 760, new T.IcosahedronGeometry(1, 2), jelly(true)), rnd = makeRandom(77);
  const trails = Array.from({ length: TRAILS }, () => ({ id: null, color: '', points: Array.from({ length: LINKS }, () => V()), n: 0, wait: 0, live: false, width: 0 }));
  const blots = Array.from({ length: BLOTS }, () => ({ p: V(), r: 0, age: STAY, color: '', turn: 0 })), blobs = Array.from({ length: BLOBS }, () => ({ p: V(), v: V(), age: 1, life: 0, r: 0, color: '' }));
  const p = V(), q = V(), dir = V(), side = V(), up = V(), colors = new Map();
  let blot = 0, blob = 0, crew = [], fever = 0, dark = 0, glare = 0;
  // Dye in goop looks deeper than cloth, so every color gets a little more juice.
  const dye = (kind) => { if (!colors.has(kind)) { const c = new T.Color(about(kind).color), h = {}; c.getHSL(h); colors.set(kind, '#' + c.setHSL(h.h, min(1, h.s * 1.15), clamp(h.l, 0.36, 0.66)).getHexString()); } return colors.get(kind); };

  // On the floor the dye has soaked in: never as bright as goop that still counts.
  const soaked = new Map(), shade = (c) => { if (!soaked.has(c)) soaked.set(c, '#' + new T.Color(c).multiplyScalar(0.5).getHexString()); return soaked.get(c); };
  function stain(at, r, color) { const b = blots[blot++ % BLOTS]; b.p.set(at.x, 0.09 + (blot % 7) * 0.012, at.z); b.r = r; b.age = 0; b.color = shade(color); b.turn = blot * 2.4; }
  function throwBlob(at, color, speed, lift, r) { const b = blobs[blob++ % BLOBS], a = rnd(2 * PI), v = speed * rnd(0.35, 1); b.p.copy(at); b.v.set(cos(a) * v, lift * rnd(0.55, 1.1), sin(a) * v); b.age = 0; b.life = rnd(0.7, 1.25); b.r = r * (0.35 + 1.5 * rnd() ** 3); b.color = color; }

  function trail(id, at, color, width, dt) {
    let t = null; for (const x of trails) if (x.id === id) { t = x; break; }
    if (!t) { for (const x of trails) if (!x.id) { t = x; break; } if (!t) return; t.id = id; t.n = 1; t.wait = 0; t.color = color; t.points[0].copy(at); }
    t.live = true; t.width = width; t.wait += dt;
    if (t.wait > 0.024) { t.wait = 0; const last = t.points.pop(); t.points.unshift(last.copy(at)); t.n = min(LINKS, t.n + 1); } else t.points[0].copy(at);
  }
  // One long drop between every two points, thick near the front and torn at the end.
  function pour(t) {
    for (let i = 0; i < t.n - 1; i++) {
      const a = t.points[i], b = t.points[i + 1], u = i / LINKS, len = q.subVectors(a, b).length(); if (len < 0.02) continue;
      const r = t.width * (1 - u) ** 0.8 * (1 + 0.24 * sin(i * 2.1 + len));
      goo(p.addVectors(a, b).multiplyScalar(0.5), r, len * 0.62 + r * 0.5, r, t.color, q.divideScalar(len));
    }
  }

  function on(e, w) {
    switch (e.type) {
      // The belly is full. Everybody in there says so, one after the other, in their own color.
      case 'feast': w.belly.list.forEach((kind) => { for (let i = 0; i < 9; i++) throwBlob(w.nose.tip, dye(kind), 10, 15, 0.42); }); break;
      case 'start': for (const t of trails) t.id = null; for (const b of blots) b.age = STAY; for (const b of blobs) b.age = b.life; crew = []; fever = dark = glare = 0; break;
      case 'lob': if (e.riders) crew = e.riders.map(dye); break;
      case 'return':
        if (!e.burst) { for (let i = 0; i < 12; i++) throwBlob(e.p, crew[i % crew.length] ?? YOU, 9, 9, 0.3); break; }
        glare = 1; fever = 1;
        crew.forEach((color, i) => { const a = i / crew.length * 2 * PI + 0.4; for (let k = 0; k < 15; k++) throwBlob(e.p, color, 21, 24, 0.8); for (let k = 0; k < 3; k++) stain(p.set(e.p.x + cos(a + k * 0.35) * (4.4 + k * 2.6), 0, e.p.z + sin(a + k * 0.35) * (4.4 + k * 2.6)), 1.9 - 0.42 * k, color); });
        break;
      case 'passenger': {
        const color = dye(e.kind); for (let i = 0; i < (e.foe ? 7 : 4); i++) throwBlob(e.p, color, e.foe ? 11 : 7, e.foe ? 11 : 7, 0.3);
        if (!e.foe) stain(e.p, 1.35, color);
        break;
      }
      case 'home': for (let i = 0; i < 8; i++) throwBlob(e.p, dye(e.who?.kind), 9, 12, 0.3); break;
    }
  }

  function strain(w) {
    const n = w.nose, force = w.belly?.ready ? n.charge : 0; if (!force) return;
    const list = w.belly.list, many = list.length; dir.copy(n.aim).normalize(); side.crossVectors(dir, UP).normalize(); up.crossVectors(side, dir);
    for (let i = 0; i < many * 5; i++) { // drawn in from all around, faster and faster
      const u = (i * 0.618 + w.t * (0.7 + 1.5 * force)) % 1, a = i * i * 1.7 + u * 3.6 + w.t * 1.4, r = 5.4 * (1 - u) ** 1.5 + 0.35, s = force * 0.2 * sin(PI * min(1, u * 1.15));
      p.copy(n.tip).addScaledVector(dir, 0.9 + 2.2 * (1 - u)).addScaledVector(side, cos(a) * r).addScaledVector(up, sin(a) * r);
      q.copy(side).multiplyScalar(-sin(a)).addScaledVector(up, cos(a)).addScaledVector(dir, -0.4).normalize(); goo(p, s, s * 2.6, s, dye(list[i % many]), q);
    }
    // Where they will come down, everybody already has a place.
    for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI - w.t * 0.9, r = 9.4 * (0.5 + 0.5 * force) + 0.35 * sin(w.t * 9 + i), s = (0.2 + 0.16 * (i % 2)) * force; goo(p.set(n.land.x + cos(a) * r, max(0.35, n.land.y < 1.2 ? 0.35 : n.land.y), n.land.z + sin(a) * r), s, s, s, dye(list[Math.floor(i / 24 * many)])); }
  }

  // What you took from the other one still tastes of it.
  function loan(w) { const n = w.nose; if (!n.borrowed) return; for (let i = 0; i < 5; i++) { const a = w.t * 5 + i * 1.257; goo(p.set(n.tip.x + 0.4, n.tip.y + cos(a) * 1.9, n.tip.z + sin(a) * 1.9), 0.3, 0.3, 0.3, '#e0a02a'); } }
  function draw(w, dt) {
    strain(w); loan(w); for (const t of trails) t.live = false;
    let flying = false;
    for (const s of w.shots) if (s.riders && !s.dead) {
      flying = true; dir.copy(s.v).normalize(); side.crossVectors(dir, UP).normalize(); up.crossVectors(side, dir);
      for (let i = 0; i < s.riders.length; i++) { const a = i / s.riders.length * 2 * PI + s.t * 9; p.copy(s.p).addScaledVector(side, cos(a) * s.r * 0.95).addScaledVector(up, sin(a) * s.r * 0.95); trail('ball' + i, p, dye(s.riders[i]), 0.42, dt); goo(p, 0.62, 0.62, 0.62, dye(s.riders[i])); }
    }
    for (const x of w.passengers) if (!x.dead) trail(x.id, x.p, dye(x.kind), 0.62, dt);
    for (const t of trails) {
      if (!t.id) continue;
      if (!t.live && dt && (t.n -= 1) < 2) { t.id = null; continue; } // lands bit by bit
      pour(t);
    }
    for (const b of blots) {
      if (b.age >= STAY) continue; b.age += dt; const grow = 1 - (1 - min(1, b.age / 0.14)) ** 3, r = b.r * grow * sqrt(clamp((STAY - b.age) / 0.8)); if (r < 0.03) continue;
      goo(b.p, r, 0.13, r * 0.86, b.color, null, b.turn);
      for (let k = 0; k < 3; k++) { const a = b.turn + k * 2.1, s = r * (0.2 + 0.07 * k); goo(p.set(b.p.x + cos(a) * r * 1.25, b.p.y, b.p.z + sin(a) * r * 1.25), s, 0.12, s, b.color); }
    }
    for (const b of blobs) {
      if (b.age >= b.life) continue; b.age += dt; b.v.y -= 38 * dt; b.p.addScaledVector(b.v, dt);
      if (b.p.y < 0.15) { if (b.r > 0.5 && dt) stain(b.p, b.r * 1.5, b.color); b.age = b.life; continue; }
      // Every lump pulls a thread with a pearl at its end, so it reads as goop and not as sweets.
      const r = b.r * (1 - (b.age / b.life) ** 3), v = b.v.length() || 1, long = r * (1 + v * 0.025); q.copy(b.v).divideScalar(v); goo(b.p, r, long, r, b.color, q);
      goo(p.copy(b.p).addScaledVector(q, -long * 1.35), r * 0.36, long * 0.8, r * 0.36, b.color, q); goo(p.addScaledVector(q, -long * 0.95), r * 0.5, r * 0.6, r * 0.5, b.color, q);
    }
    if (fever > 0 && w.passengers.length) for (let i = 0; i < 2; i++) { const x = w.passengers[Math.floor(rnd(w.passengers.length))], a = w.t * 20 + i * 3; seed(p.set(x.p.x + cos(a) * 1.8, x.p.y + sin(a * 1.3), x.p.z + sin(a) * 1.8), 0.14, 0.34, 0.07, BONE, null, a); }
    // The light holds its breath with everybody else, then comes back all at once.
    const hush = w.belly?.ready && w.nose.charge ? 0.24 * w.nose.charge ** 2 : flying ? 0.34 : 0;
    dark += (hush - dark) * min(1, dt * (hush > dark ? 9 : 16)); glare = max(0, glare - dt * 3.4);
  }
  /** Goop that is not yours: the color has gone off, and red thorns say that it hurts. Breathe it in and it is lunch. */
  function stolen(s, t) {
    const r = s.r * 0.82, wob = 0.1 * sin(t * 19); goo(s.p, r * (1 + wob), r * (1 - wob), r * (1 + wob), '#e0a02a');
    for (let i = 0; i < 12; i++) { const y = (i + 0.5) / 6 - 1, k = sqrt(1 - y * y), a = i * 2.4 + t * 4; dir.set(cos(a) * k, y, sin(a) * k); goo(p.copy(s.p).addScaledVector(dir, r * 1.05), 0.2, 0.55, 0.2, i % 3 ? RED : '#ffd071', dir); }
    dir.copy(s.v).normalize(); for (let i = 1; i < 4; i++) goo(p.copy(s.p).addScaledVector(dir, -r * (0.8 + i * 0.55)), r * (0.42 - 0.1 * i), r * 0.5, r * (0.42 - 0.1 * i), '#c98a1e', dir);
  }
  /** Somebody it has swallowed and sends back: thorns outside, their own color behind. */
  function rider(s, t) { dir.copy(s.v).normalize(); const color = dye(s.rider); for (let i = 1; i < 6; i++) goo(p.copy(s.p).addScaledVector(dir, -0.5 - i * 0.75), 0.62 - 0.1 * i, 0.7, 0.62 - 0.1 * i, color, dir, t); }
  return { on, draw, stolen, rider, /** What the picture's exposure is multiplied with. */ get light() { return 1 - dark + 0.38 * glare * glare; } };
}
