// What they do when they think nobody is looking. Every kind has two gags for the way, one little dance that only comes out
// when the intruder is nearly beaten, and one face for the moment a friend goes up the nose.
//
// All of it sits on top of the pose, on the bones a body gives us as `parts`, and never on the ones that carry a warning.
// It stops in the same picture in which somebody becomes dangerous: whoever aims, dives, whistles or stands close is serious.
import { PI, abs, clamp, ease, max, sin } from '../core/math.js';

const TURN = 2 * PI, both = [-1, 1];
const SERIOUS = new Set(['tell', 'whistle', 'dive', 'fall', 'under', 'flip', 'drop', 'approach']);
const NEAR = 15, WATCHED = 3, WITNESSES = 5; // units · gags at the same time · how many mourn one friend
const LONG = { gag: 1.9, dance: 1.7, horror: 1.1 };
const POLITE = 0.13; // next to the one with the cake the rules only ever stop them for this long
const BEATEN = 0.2; // of its hearts left: the clearing smells victory

const arms = (p, up, wave = 0, bend = 0) => { for (const s of both) { p['arm' + s].rotation.z += up + wave * s; p['elbow' + s].rotation.z += bend; } };
const shiver = (root, t, k) => { root.position.z += 0.09 * sin(t * 70) * k; };
const hop = (u, n) => abs(sin(u * PI * n));

// Every move gets the bones, the outermost group, u 0..1 through it, k how much it counts right now, and the time.
const FOLK = {
  gags: [
    // walks backwards and waves the others on
    (p, r, u, k, t) => { r.rotation.y += PI * k; p['arm1'].rotation.z += (-2.2 + 0.6 * sin(t * 13)) * k; },
    // jumps, to see over the ones in front
    (p, r, u, k) => { r.position.y += 1.5 * hop(u, 3) * k; arms(p, -1.1 * k * hop(u, 3)); },
  ],
  dance: (p, r, u, k, t) => { r.position.y += 0.7 * hop(u, 6) * k; r.rotation.x += 0.24 * sin(u * TURN * 3) * k; arms(p, -2.1 * k, 0.7 * k * sin(u * TURN * 3)); p.head.rotation.x += 0.3 * k * sin(t * 11); },
  // hands to the cheeks, a jump, and shaking knees
  horror: (p, r, u, k, t) => { r.position.y += 1.3 * sin(PI * clamp(u * 3)); shiver(r, t, k); arms(p, -1.5 * k, 0, -1.7 * k); p.mouth.scale.y += 2.2 * k; p.head.rotation.z -= 0.2 * k; },
};
const ANTICS = {
  runner: FOLK,
  floater: {
    gags: [
      (p, r, u, k) => { r.rotation.x += 0.55 * sin(u * TURN * 2) * k; }, // as high as the swing goes
      (p, r, u, k, t) => { p['arm-1'].rotation.z += (-1.2 + 1.3 * sin(t * 8)) * k; p.body.rotation.z += 0.5 * k; }, // swims
    ],
    dance: (p, r, u, k, t) => { r.rotation.y += TURN * ease(u); p['arm-1'].rotation.z += (-2.3 + 0.5 * sin(t * 15)) * k; },
    horror: (p, r, u, k, t) => { p['arm-1'].rotation.z -= 1.9 * k; p.mouth.scale.y += 2.4 * k; p.body.rotation.z -= 0.35 * k; shiver(r, t, k); },
  },
  captain: {
    gags: [
      (p, r, u, k) => { r.rotation.y += TURN * ease(u); r.position.y += 0.5 * k; p['arm1'].rotation.z -= 1.4 * k; }, // a turn for the gallery
      // steps on the cape, looks round whether anybody saw it
      (p, r, u, k) => { const trip = sin(PI * clamp(u * 3)); r.rotation.z += 0.7 * trip; arms(p, -1.6 * trip, trip); p.head.rotation.y += 1.1 * sin((u - 0.33) * TURN * 1.5) * (u > 0.33 ? k : 0); },
    ],
    dance: (p, r, u, k) => { r.rotation.z += 0.75 * hop(u, 2) * k; arms(p, 0.9 * hop(u, 2) * k, 0.6 * k); }, // takes a bow, a bit early
    horror: FOLK.horror,
  },
  glider: {
    gags: [
      (p, r, u) => { r.rotation.x += TURN * ease(u); },
      (p, r, u, k, t) => { p.head.rotation.y += 1.3 * sin(u * TURN) * k; r.rotation.z += 0.3 * sin(t * 6) * k; }, // checks the wings, both still there
    ],
    dance: (p, r, u) => { r.rotation.x -= 2 * TURN * ease(u); },
    horror: (p, r, u, k, t) => { r.position.y += 2.4 * k; r.rotation.z -= 0.4 * k; shiver(r, t, k); },
  },
  brute: {
    gags: [
      (p, r, u, k, t) => { r.rotation.x += 0.16 * sin(t * 37) * k; p.neck.rotation.x -= 0.4 * sin(t * 37 - 1) * k; }, // shakes out the coat
      // Ah. Ah. Its captain knows what comes next.
      (p, r, u, k) => { const ah = clamp(u / 0.6) * (u < 0.62 ? 1 : 0), choo = u < 0.62 ? 0 : (1 - clamp((u - 0.62) / 0.3)) ** 2; p.neck.rotation.z += -0.55 * ah + 0.8 * choo; p.mouth.scale.y += 1.6 * ah + 3 * choo; r.position.y += 0.7 * choo; p.rider.position.y += 0.75 * choo; for (const s of both) p['lids' + s].scale.y *= 1 - 0.8 * max(ah * k, choo); },
    ],
    dance: (p, r, u, k) => { r.rotation.y += 0.42 * sin(u * TURN * 4) * k; r.rotation.x += 0.12 * sin(u * TURN * 4 + 1.5) * k; p.neck.rotation.z -= 0.35 * k; }, // the bottom has its own opinion
    horror: (p, r, u, k, t) => { p.neck.rotation.z += 0.75 * k; for (const s of both) p['lids' + s].scale.y *= 1 - 0.88 * k; shiver(r, t, k); }, // does not want to see it
  },
  packer: {
    gags: [
      (p, r, u, k, t) => { p.blue.rotation.x -= 0.5 * abs(sin(t * 12)) * k; p.green.rotation.x += 0.5 * abs(sin(t * 12 + 1)) * k; p.bag.rotation.x += 0.16 * sin(t * 24) * k; }, // whose elbow is that
      (p, r, u, k, t) => { p.neck.rotation.y += 1.9 * k; p.neck.rotation.x += 0.15 * sin(t * 9) * k; }, // looks back: quiet in there
    ],
    dance: (p, r, u, k) => { p.blue.position.y += 0.7 * hop(u, 5) * k; p.green.position.y += 0.7 * hop(u + 0.1, 5) * k; r.rotation.x += 0.1 * sin(u * TURN * 3) * k; },
    horror: (p, r, u, k, t) => { p.blue.position.y -= 0.62 * k; p.green.position.y -= 0.62 * k; p.neck.rotation.z -= 0.4 * k; shiver(r, t, k); }, // nobody at home
  },
  ram: {
    gags: [
      (p, r, u, k) => { r.rotation.y += 0.6 * sin(u * TURN * 2) * k; r.position.z += 0.8 * sin(u * TURN * 2) * k; }, // three steps left, three steps right
      (p, r, u, k) => { p.stem.rotation.y += 3 * TURN * ease(u); p['iris-1'].position.y += 0.12 * k; p['iris1'].position.y += 0.12 * k; }, // what is that on my head
    ],
    dance: (p, r, u, k) => { r.rotation.y += TURN * ease(u); r.position.y += 0.45 * hop(u, 6) * k; },
    horror: (p, r, u, k, t) => { p.body.position.y -= 0.3 * k; for (const s of both) p['iris' + s].scale.multiplyScalar(1 - 0.45 * k); shiver(r, t, 1.4 * k); },
  },
  hauler: {
    gags: [
      (p, r, u, k) => { const nod = u < 0.75 ? ease(u / 0.75) : 0; r.position.y -= 1.5 * nod; p.head.rotation.z += 0.75 * nod; for (const s of both) p['eye' + s].scale.y *= 1 - 0.85 * nod * k; }, // only a moment with closed eyes
      (p, r, u, k, t) => { p.head.rotation.z += 0.7 * k; p.sling.rotation.x += 0.4 * sin(t * 10) * k; }, // does it rattle
    ],
    dance: (p, r, u, k) => { r.rotation.x += 0.35 * sin(u * TURN * 3) * k; r.position.y += 0.8 * hop(u, 6) * k; },
    horror: (p, r, u, k, t) => { r.position.y += 1.8 * k; p.head.rotation.z -= 0.5 * k; shiver(r, t, k); },
  },
  dragon: {
    gags: [
      (p, r, u, k, t) => { p.neck.rotation.x += 0.7 * sin(t * 26) * k; p.tail.rotation.x += 0.6 * sin(t * 26) * k; }, // water in the ear
      (p, r, u, k, t) => { p.neck.rotation.z += 0.95 * k; p.neck.rotation.y += 0.3 * sin(t * 7) * k; }, // one, two, three, where is Dave
    ],
    dance: (p, r, u, k) => { r.position.y += 2 * sin(u * TURN * 2) * k; r.rotation.x += 0.45 * sin(u * TURN * 2 + 1) * k; },
    horror: (p, r, u, k, t) => { r.position.y += 1.6 * k; p.neck.rotation.z -= 0.75 * k; p.mouth.scale.y += 1.5 * k; shiver(r, t, k); },
  },
  roof: {
    gags: [
      (p, r, u, k) => { for (let i = 0; i < 4; i++) p['m' + i].position.y += 0.6 * max(0, sin(u * TURN * 2 - i * 1.1)) * k; }, // a wave, all four of them
      (p, r, u) => { r.rotation.y += TURN * ease(u); }, // left. No, the other left
    ],
    dance: (p, r, u, k) => { r.position.y += 0.9 * hop(u, 5) * k; p.leaf.position.y += 0.35 * hop(u + 0.08, 5) * k; },
    horror: (p, r, u, k, t) => { p.leaf.position.y -= 0.55 * k; for (let i = 0; i < 4; i++) p['m' + i].position.y -= 0.12 * k; shiver(r, t, 1.3 * k); }, // the door is closed
  },
  digger: {
    gags: [
      (p, r, u, k) => { p.hat.position.y += 0.5 * hop(u, 2) * k; }, // good evening
      (p, r, u, k) => { p.nose.rotation.x += 2 * TURN * ease(u); p.nose.scale.multiplyScalar(1 + 0.3 * k); },
    ],
    dance: (p, r, u, k) => { p.hat.position.y += 1.5 * sin(PI * u); p.hat.rotation.x += 2 * TURN * u; r.position.y += 0.3 * hop(u, 4) * k; },
    horror: (p, r, u, k, t) => { p.hat.position.y -= 0.36 * k; shiver(r, t, k); }, // the hat comes down like a shutter
  },
  piper: {
    gags: [
      (p, r, u) => { r.rotation.y += TURN * ease(u); },
      (p, r, u, k, t) => { for (let i = 1; i < 4; i++) p['neck' + i].scale.y *= 1 + 0.16 * k; p.head.rotation.x += 0.12 * sin(t * 30) * k; }, // the high note
    ],
    dance: (p, r, u, k) => { r.position.y += 0.9 * hop(u, 4) * k; r.rotation.y += 0.6 * sin(u * TURN * 2) * k; },
    horror: (p, r, u, k, t) => { for (let i = 1; i < 4; i++) p['neck' + i].scale.y *= 1 - 0.2 * k; p.horn.rotation.z += 0.6 * k; shiver(r, t, k); }, // wrong note, no neck
  },
  netter: {
    gags: [
      (p, r, u, k) => { r.rotation.x += 0.4 * sin(u * TURN * 2) * k; }, // seesaw
      (p, r, u, k, t) => { for (const s of both) { p['w' + s + 'head'].rotation.y += 0.9 * s * k; p['w' + s + 'head'].rotation.z += 0.12 * sin(t * 15 + s) * k; } }, // not talking to each other
    ],
    dance: (p, r, u, k, t) => { p['seat-1'].position.y += 0.45 * max(0, sin(t * 12)) * k; p['seat1'].position.y += 0.45 * max(0, -sin(t * 12)) * k; r.rotation.y += 0.4 * sin(u * TURN * 2) * k; },
    horror: (p, r, u, k, t) => { for (const s of both) p['seat' + s].position.z -= 0.55 * s * k; r.position.y += 0.9 * k; shiver(r, t, k); }, // suddenly the best of friends
  },
};
export const KINDS = Object.keys(ANTICS);

/** Is this one allowed to be silly right now? A glider only while it is still up among the bridges. */
export function idle(e) {
  if (e.boss || e.dead || e.pull > 0 || e.panic > 0 || e.daze > 0 || e.flash > 0.2 || e.torn > 0 || e.stuck || e.d < NEAR || e.t < 0.8) return false;
  if (e.kind === 'glider') return e.s === 'warn' && e.wind < 0.4;
  return !SERIOUS.has(e.s) && !(e.wind > 0) && !(e.whistle > 0) && !(e.kind === 'digger' && e.up < 1);
}

export function makeAntics() {
  // What everybody is up to, by id: { what, move, from, last } and when they may be silly again.
  const now = new Map(); let mourned = null, shock = 0, before = 0;
  const begin = (id, e, t, what, wait = 0) => { const mine = now.get(id) ?? { turn: Math.floor((e.seed ?? 0) * 5) }; Object.assign(mine, { what, from: t + wait, move: what === 'gag' ? ANTICS[e.kind].gags[mine.turn++ % 2] : ANTICS[e.kind][what], next: t + wait + LONG[what] + 3 + ((e.seed ?? 0) * 3.7) % 5 }); now.set(id, mine); };
  return {
    on(e) {
      if (e.type === 'start') { now.clear(); mourned = null; shock = 0; }
      if (e.type === 'gasp') shock = e.seconds; // everybody at once, hands to the cheeks
      if (e.type === 'gulp' && e.foe && !e.goop) mourned = e.foe;
    },
    /** Before anybody is posed: who starts something? */
    plan(w, t) {
      shock = max(0, shock - clamp(t - before, 0, 0.2)); before = t;
      if (mourned) {
        const p = mourned.p; mourned = null;
        w.foes.filter((e) => ANTICS[e.kind] && idle(e) && e.d < 46).sort((a, b) => a.p.distanceToSquared(p) - b.p.distanceToSquared(p)).slice(0, WITNESSES).forEach((e, i) => { if (now.get(e.id)?.what !== 'horror') begin(e.id, e, t, 'horror', 0.09 * i); });
      }
      let busy = 0; for (const m of now.values()) if (m.what === 'gag' && t < m.from + LONG.gag) busy++;
      const beaten = w.state === 'play' && w.maxHealth > 1 && w.health <= max(1, w.maxHealth * BEATEN);
      for (const e of w.foes) {
        if (!ANTICS[e.kind]) continue;
        const m = now.get(e.id);
        if (!m) { now.set(e.id, { turn: Math.floor((e.seed ?? 0) * 5), what: null, next: t + 1 + ((e.seed ?? 0) * 2.3) % 4 }); continue; }
        if (m.what || !idle(e)) continue;
        if (beaten ? t > m.next - 2.6 : t > m.next && busy < WATCHED) { begin(e.id, e, t, beaten ? 'dance' : 'gag'); busy++; }
      }
    },
    /** Who is too shocked to sit down and see stars, or only stops to say hello, as they should be posed. */
    seen: (e) => ((shock > 0 || (e.polite && e.daze < POLITE)) && e.daze > 0 && ANTICS[e.kind] ? Object.create(e, { daze: { value: 0 } }) : e),
    /** On top of the pose of this one. */
    play(e, body, t) {
      if (shock > 0 && e.daze > 0 && !e.pull && ANTICS[e.kind] && body.parts) { ANTICS[e.kind].horror(body.parts, body.root, 0.6, clamp(shock * 4), t); return; }
      if (e.polite && e.daze > 0 && e.daze < POLITE && body.parts?.['arm-1']) { body.parts['arm-1'].rotation.z = -2.5 + 0.55 * sin(t * 13 + e.seed); return; } // hello!
      const m = now.get(e.id); if (!m?.what) return;
      const u = (t - m.from) / LONG[m.what];
      if (u >= 1 || !idle(e)) { m.what = null; return; }
      if (u >= 0 && body.parts) m.move(body.parts, body.root, u, clamp(u * 7) * clamp((1 - u) * 6), t);
    },
    forget(id) { now.delete(id); },
    get now() { return now; },
  };
}
