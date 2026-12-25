// The muzzle and its contents follow simulation time, the rest acts on twos.
import * as T from 'three';
import { atan2, clamp, ease, exp, sin } from '../core/math.js';
import { makeCloth } from './cloth.js';
import { workshop } from './pieces.js';
import { makeBellows } from './bellows.js';
import { costume } from './costume.js';
import { face } from './face.js';

export function makeHero() {
  const root = new T.Group(),
    cloth = makeCloth(),
    tools = workshop(cloth);
  root.name = 'Intruder';
  const { body, tail, layers } = costume(root, tools);
  const { head, lids, ears, crests, pupils, jaw } = face(root, tools);
  const nose = makeBellows(root, cloth);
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
    burp = 0;
  return {
    root,
    pose(w, t) {
      const n = w.nose,
        sting = w.hurt,
        sleepy = w.rest > 0 || w.state === 'won';
      const breathing = sin(t * 2.2),
        lean = atan2(n.aim.z, n.aim.x);
      const gulp = n.gulps.reduce((v, g) => Math.max(v, clamp(1 - g.u)), 0);
      const effort = n.charge + n.suck * 0.65;
      // Fold the far-side plumes out of the muzzle's projection at the left limit.
      tucked = clamp((-lean - 0.25) * 1.55);
      const droop = sleepy ? 0.74 + 0.12 * breathing : 0;
      const blink = Math.max(0, 1 - Math.abs((t % 4.33) - 3.8) * 7);
      body.scale.set(1.14, 1 + 0.012 * breathing + 0.025 * gulp, 0.995 + 0.015 * gulp);
      body.position.x = -0.23 * n.kick;
      head.position.set(n.base.x - 2.54, 6.51 + 0.12 * breathing + 0.22 * n.aim.y - 0.31 * sting, 0);
      head.rotation.set(-0.16 * sting, -lean * 0.52, n.aim.y * 0.34 + 0.09 * n.kick - (sleepy ? 0.15 : 0));
      jaw.rotation.z = -0.11 - 0.22 * gulp + 0.17 * effort;
      for (let i = 0; i < 2; i++) {
        const s = i * 2 - 1;
        lids[i].rotation.z = -0.05 - 1.17 * Math.max(blink, sting, sleepy ? 0.81 : 0.3 * effort);
        pupils[i].rotation.set(0, -lean * 0.36, n.aim.y * 0.4);
        ears[i].rotation.set(
          -s * (0.17 + 0.09 * sin(t * 3 + i) + 0.53 * sting + 0.22 * effort),
          -0.13 * s,
          -0.18 - 0.15 * effort + 0.22 * gulp - 0.3 * droop,
        );
      }
      for (let i = 0; i < 3; i++) {
        crests[i].rotation.z = -0.13 + 0.14 * sin(t * 2 + i) + 0.53 * sting + 0.18 * effort + droop;
        crests[i].rotation.x = 0.12 * (i - 1) * effort;
        crests[i].scale.setScalar(1);
      }
      foldPlumes(tucked);
      for (let i = 0; i < layers.length; i++)
        layers[i].rotation.z = -0.028 * sin(t * 2.2 - i * 0.54) - 0.085 * gulp - 0.118 * sting - 0.073 * n.charge;
      tail.rotation.x = 0.39 * sin(t * 2.22);
      nose(n, w.t);
    },
    tick(dt, w) {
      if (lastTime > w.t) {
        duck = 0;
        wag = 0;
        speed = 0;
        burp = 0;
      }
      lastTime = w.t;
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
      head.rotation.z += 0.12 * burp;
      jaw.rotation.z -= 0.21 * burp;
      for (const ear of ears) ear.rotation.z -= 0.4 * wag;
      for (const crest of crests) crest.rotation.z += 0.55 * wag;
    },
  };
}
