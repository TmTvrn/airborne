// The muzzle and its contents follow simulation time, the rest acts on twos.
import * as T from 'three';
import { atan2, clamp, ease, exp, sin } from '../core/math.js';
import { makeCloth } from './cloth.js';
import { workshop } from './pieces.js';
import { makeBellows } from './bellows.js';
import { costume } from './costume.js';
import { face } from './face.js';
import { makeMoods } from './moods.js';
import { makeBelly } from './belly.js';
import { makePlug } from './plug.js';
import { closeup } from './closeup.js';

export function makeHero() {
  const root = new T.Group(),
    cloth = makeCloth(),
    tools = workshop(cloth);
  root.name = 'Intruder';
  const { body, tail, layers } = costume(root, tools);
  const { head, lids, ears, crests, pupils, cheeks, jaw } = face(root, tools);
  const nose = makeBellows(root, cloth);
  const moods = makeMoods(), mood = moods.now;
  const belly = makeBelly(body, tools, cloth), net = makePlug(root);
  const front = closeup({ body, head, jaw, lids, ears, pupils }, tools); front(false);
  const resting = layers.map((layer) => layer.position.clone());
  function foldPlumes(amount) {
    head.position.x -= .28 * amount;
    for (const crest of crests) {
      crest.rotation.z += .86 * amount;
      crest.rotation.x -= .31 * amount;
      crest.scale.y -= .31 * amount;
      crest.scale.z -= .36 * amount;
    }
  }
  let tucked = 0,
    duck = 0,
    wag = 0,
    speed = 0,
    lastTime = -1,
    burp = 0,
    turned = null,
    haul = 0,
    drag = 0;
  const self = {
    root,
    parts: { body, tail, layers, head, lids, ears, crests, pupils, cheeks, jaw },
    on: moods.on,
    /** In a scene somebody else decides how it feels. No springs, so the same second always looks the same. */
    stage(w, t, dt, feel) { front(true); Object.assign(mood, feel); self.pose(w, t); belly(w.belly.list, t, dt, feel.strain, feel.strain + feel.guilt); },
    rest() { front(false); moods.reset(); },
    pose(w, t) {
      const n = w.nose,
        sting = w.hurt,
        sleepy = w.rest > 0 || w.state === 'won' || mood.doze > 0.4;
      const { guilt, strain, heave, stuff, sneeze } = mood, strut = mood.strut;
      const held = w.plug > 0 ? 0.55 + 0.45 * sin(w.t * 9) ** 2 : 0, quake = strain ** 3 * sin(w.t * 43);
      const breathing = sin(t * 2.2),
        lean = atan2(n.aim.z, n.aim.x);
      const gulp = n.gulps.reduce((v, g) => Math.max(v, clamp(1 - g.u)), 0);
      const effort = n.charge + n.suck * 0.65 + 0.6 * strain;
      // Fold the far-side plumes out of the muzzle's projection at the left limit.
      tucked = clamp((-lean - 0.25) * 1.55);
      const droop = sleepy ? 0.74 + 0.12 * breathing : 0;
      const blink = Math.max(0, 1 - Math.abs((t % 4.33) - 3.8) * 7);
      // Everything that went in has to be somewhere. Before a Return it sits back and swells.
      const fat = 0.075 * stuff + 0.07 * strain + 0.02 * quake - 0.05 * heave;
      body.scale.set(1.14 - 0.05 * strain + 0.05 * heave, 1 + 0.012 * breathing + 0.025 * gulp + 0.6 * fat - 0.055 * sting, 0.995 + 0.015 * gulp + fat + 0.03 * sting);
      body.position.x = -0.23 * n.kick - 0.75 * strain + 0.3 * heave;
      body.rotation.set(0.075 * strut, 0.035 * strut, 0.03 * strain);
      const puff = Math.max(held, 0.85 * strain, 0.5 * gulp);
      for (const cheek of cheeks) cheek.scale.setScalar(0.9 + 1.15 * puff + 0.05 * quake);
      head.position.set(n.base.x - 2.54, 6.51 + 0.12 * breathing + 0.22 * n.aim.y - 0.31 * sting, 0);
      head.rotation.set(-0.16 * sting, -lean * 0.52 - 0.62 * guilt + 0.1 * strut, n.aim.y * 0.34 + 0.09 * n.kick - (sleepy ? 0.15 : 0) - 0.42 * mood.nod - 0.12 * guilt - 0.16 * strain + 0.3 * heave + 0.22 * sneeze);
      head.position.y -= 0.75 * mood.nod + 0.25 * guilt - 0.12 * Math.abs(strut) + 0.05 * quake;
      head.position.x -= 0.5 * strain - 0.35 * heave + 0.3 * sting;
      jaw.rotation.z = -0.11 - 0.22 * gulp + 0.17 * effort;
      for (let i = 0; i < 2; i++) {
        const s = i * 2 - 1;
        lids[i].rotation.z = -0.05 - 1.17 * Math.max(blink, sting, 0.92 * mood.wince, 0.1 * guilt, sleepy ? 0.81 : 0.3 * effort, 0.9 * strain * (i ? 1 : 0.8), 0.6 * Math.abs(strut));
        pupils[i].scale.x = lids[i].rotation.z < -0.9 ? 0.4 : 1; // or it looks through a closed lid
        pupils[i].rotation.set(0, -lean * 0.36 - 0.75 * guilt, n.aim.y * 0.4 + 0.22 * guilt);
        ears[i].rotation.set(
          -s * (0.17 + 0.09 * sin(t * 3 + i) + 0.53 * sting + 0.22 * effort),
          -0.13 * s,
          -0.18 - 0.15 * effort + 0.22 * gulp - 0.3 * droop - 0.62 * guilt - 0.5 * mood.wince + 0.5 * strut * s + 0.06 * quake,
        );
      }
      for (let i = 0; i < 3; i++) {
        crests[i].rotation.z = -0.13 + 0.14 * sin(t * 2 + i) + 0.95 * sting + 0.18 * effort + droop + 0.75 * guilt - 0.35 * strain + 0.12 * quake - 0.8 * heave + 0.35 * strut;
        crests[i].rotation.x = 0.12 * (i - 1) * effort + 0.16 * (i - 1) * Math.abs(strut);
        crests[i].scale.setScalar(1);
      }
      foldPlumes(tucked);
      for (let i = 0; i < layers.length; i++) {
        // The rows part a little to let the bulges through.
        layers[i].position.copy(resting[i]).y += 0.12 * stuff + 0.25 * strain + 0.1 * Math.abs(strut);
        layers[i].rotation.z = -0.028 * sin(t * 2.2 - i * 0.54) - 0.085 * gulp - 0.118 * sting - 0.073 * n.charge - 0.12 * strain - 0.05 * quake - 0.1 * stuff + 0.06 * strut;
      }
      tail.rotation.x = 0.39 * sin(t * 2.22) + 0.9 * strut;
      nose(n, w.t, { belly: w.belly?.list ?? [], strain, heave, stuck: held, bubble: mood.bubble });
      net(n, w.plug ?? 0, w.t, Math.max(held - 0.55, n.charge) * 1.6);
    },
    tick(dt, w) {
      if (lastTime > w.t) {
        duck = 0;
        wag = 0;
        speed = 0;
        burp = 0;
        turned = null;
        haul = drag = 0;
      }
      lastTime = w.t;
      moods.tick(dt, w);
      belly(w.belly?.list ?? [], w.t, dt, mood.strain, mood.strain + mood.guilt);
      // A runner at the left shoulder can vanish behind the crest before
      // the player even sees it. Duck as it approaches, ease back on release.
      // The simulation still owns the entire muzzle, including its root.
      let near = 0;
      for (const e of w.foes) {
        if (e.kind !== 'runner' && e.kind !== 'captain') continue;
        const left = ease(clamp((-e.a - .18) / .22));
        const range = ease(clamp((16 - e.d) / 6));
        near = Math.max(near, left * range * (1 - e.pull) * clamp((6 - e.p.y) / 4));
      }
      duck = Math.max(near, duck * exp(-dt * 9));
      if (duck > .001) {
        head.position.y -= 1.15 * duck;
        foldPlumes(Math.max(0, duck - tucked));
      }
      const swallow = w.nose.gulps.some((g) => g.u < 0.11);
      burp = swallow ? 1 : burp * exp(-dt * 7);
      const h = Math.min(dt, 0.04);
      speed += h * (115 * (0.51 * w.nose.kick + 0.69 * burp - wag) - 12 * speed);
      wag += h * speed;
      // The nose is heavier than the rest of it. Swung round, it drags the head and then the whole body along,
      // and swings on when it stops. A kick pushes everybody back onto the tail. The aim itself never waits.
      const lean = atan2(w.nose.aim.z, w.nose.aim.x), swing = clamp((lean - (turned ?? lean)) / Math.max(h, .001), -5, 5);
      turned = lean;
      drag += h * (60 * (0.085 * swing - haul) - 9 * drag);
      haul += h * drag;
      body.rotation.x += 0.42 * haul;
      body.rotation.y -= 0.3 * haul;
      head.rotation.x += 0.55 * haul;
      tail.rotation.x -= 1.3 * haul;
      body.position.x -= 1.05 * wag;
      body.rotation.z += 0.12 * wag;
      body.scale.y *= 1 - 0.07 * wag;
      head.position.x -= 0.55 * wag;
      head.rotation.z += 0.12 * burp;
      jaw.rotation.z -= 0.21 * burp;
      for (const ear of ears) ear.rotation.z -= 0.4 * wag;
      for (const crest of crests) crest.rotation.z += 0.55 * wag;
    },
  };
  return self;
}
