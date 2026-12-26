import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { APPROACH, CAMERA, FAR, HEALTH, KIND, REACH } from '../src/core/config.js';
import { frameCamera } from '../src/core/framing.js';
import { makeWorld } from '../src/sim/world.js';
import { FOCUS_TIME, RECOVERY, SIP } from '../src/sim/longshot.js';

function range(width = 1600, height = 900) {
  const camera = new PerspectiveCamera(CAMERA.fov, 1, .5, 260);
  camera.position.set(...CAMERA.at);
  camera.lookAt(...CAMERA.to);
  camera.updateMatrixWorld();
  frameCamera(camera, width/height);
  const w = makeWorld({ seed:3, acts:[{ name:'Test', list:[] }] });
  w.start();
  function step(frames, foe, focus = false, other = {}) {
    for (let i = 0; i < frames; i++) {
      const {x, y} = foe ? foe.p.clone().project(camera) : {x:0, y:0};
      if (foe) assert.ok(Math.abs(x) < 1 && Math.abs(y) < 1, 'target in frame');
      w.step(1/60, { x, y, focus, ...other }, camera, width, height);
    }
  }
  function shoot(foe) {
    step(Math.ceil(60 * FOCUS_TIME), foe, true);
    assert.equal(w.nose.focus, 1);
    assert.equal(w.nose.locked, foe);
    step(1, foe);
  }
  return { w, step, shoot };
}

test('Haulers can be intercepted beyond the bridges without releasing their payload', () => {
  for (const size of [[960,540], [1024,768], [2560,1080], [3840,1080]]) {
    for (const side of [0, 1]) {
      const { w, shoot, step } = range(...size);
      w.call('hauler', 2);
      const foe = w.foes[side];
      assert.ok(foe.d >= APPROACH);
      shoot(foe);
      assert.ok(foe.d > FAR && foe.dead);
      assert.equal(w.stats.intercepts, 1);
      assert.equal(w.stats.sniped, 1);
      assert.equal(w.nose.wet, 1-SIP);
      assert.equal(w.nose.reload, RECOVERY);
      step(60, w.foes[0], true);
      assert.equal(w.nose.focus, 0);
      step(60);
      shoot(w.foes[0]);
      step(500);
      assert.equal(w.stats.intercepts, 2);
      assert.ok(!w.events.some(e=>e.type==='drop'));
      w.start();
      assert.equal(w.nose.reload + w.nose.focus + w.stats.intercepts + w.stats.sniped, 0);
    }
  }
});

test('a tap cancels for free, other weapons cancel focus and near shots lose power', () => {
  const { w, step, shoot } = range();
  const foe = w.spawn('ram', { d:REACH-1 });
  step(10, foe, true);
  step(1, foe);
  step(30, foe, true);
  step(1, foe, true, {suck:true});
  assert.equal(w.nose.focus + w.nose.reload, 0);
  assert.equal(w.nose.wet, 1);
  assert.equal(foe.hp, KIND.ram.hp);
  shoot(foe);
  assert.equal(foe.hp, KIND.ram.hp-6);
  assert.equal(w.stats.sniped, 0);
  assert.equal(w.events.filter(e=>e.type==='snipe').length, 1);
});

test('a missed Hauler warns, drops one Ram, then leaves while the cannon advances and fires', () => {
  const { w, step } = range();
  w.call('hauler', 1);
  const carrier = w.foes[0];
  step(360);
  assert.equal(carrier.s, 'tell');
  assert.ok(carrier.wind > 0 && carrier.d > REACH);
  step(80);
  const [drop] = w.events.filter(e=>e.type==='drop');
  const ram = drop.cargo;
  assert.equal(drop.what, 'ram');
  assert.equal(ram.s, 'drop');
  assert.ok(ram.y > 2 && ram.d < REACH);
  assert.ok(carrier.leaving && !carrier.load);
  step(60);
  assert.equal(ram.s, 'in');
  assert.ok(ram.landed > 0 && ram.d < 34);
  assert.equal(ram.y, 2);
  assert.equal(w.events.find(e=>e.type==='land').foe, ram);
  step(190); // rolls up faster than it used to, then stops to aim
  assert.equal(ram.d, 21);
  assert.equal(ram.s, 'tell');
  assert.equal(w.throws.length, 0);
  step(70);
  assert.ok(ram.fired);
  assert.equal(w.events.find(e=>e.type==='toss').foe, ram);
  step(60);
  assert.equal(w.health, HEALTH-1);
  assert.equal(w.events.filter(e=>e.type==='drop').length, 1);
});

test('the marked glider can be shot on approach but the staggered one is still hidden', () => {
  const { w, step, shoot } = range();
  w.call('glider', 2);
  const [first, second] = w.foes;
  step(1, second, true);
  assert.equal(w.nose.locked, null);
  shoot(first);
  assert.ok(first.s === 'warn' && first.dead && first.d > FAR);
  assert.equal(w.stats.sniped, 1);
  assert.equal(w.stats.intercepts, 0);
  step(170); // a flock keeps 1.7 seconds between its gliders
  assert.equal(second.s, 'dive');
  assert.equal(w.events.filter(e=>e.type==='dive').length, 1);
});

test('basket and bomb flights cross the gallery before attacking', () => {
  for (const type of ['dragon','bomb']) {
    const { w, step, shoot } = range();
    w.call(type, 4);
    const foe = w.foes[3];
    step(120);
    assert.ok(w.foes.every(e=>e.d > FAR && e.s==='approach'));
    assert.ok(!w.events.some(e=>e.type==='drop'));
    shoot(foe);
    assert.ok(foe.dead);
    assert.equal(w.stats.sniped, 1);
    assert.equal(w.stats.intercepts, 0);
  }
});
