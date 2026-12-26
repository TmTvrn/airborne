import test from 'node:test';
import assert from 'node:assert/strict';
import { brand, curve, makePad, slowdown } from '../src/app/pad.js';

const device = (index, id = 'Xbox') => ({ index, id, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
const press = (p, i, on = true) => { p.buttons[i] = { pressed: on, value: +on }; };

test('the stick rests, creeps and sweeps', () => {
  assert.deepEqual(curve(0.1, 0.1), { x: 0, y: 0 });
  const small = curve(0.4, 0).x, full = curve(1, 0).x;
  assert.ok(small > 0 && small < 0.2 && full === 1, `${small} ${full}`);
  const slant = curve(0.7, 0.7);
  assert.ok(Math.abs(slant.x - slant.y) < 1e-9 && Math.hypot(slant.x, slant.y) <= 1.0001);
  assert.ok(slowdown(0) < 0.5 && slowdown(1) === 1 && slowdown(Infinity) === 1);
});
test('buttons report once, directions repeat, and the last one touched is used', () => {
  let all = [];
  const pad = makePad(() => all);
  assert.equal(pad.poll(0.016), null);
  const one = device(0), two = device(1, 'DualSense Wireless Controller');
  all = [one];
  assert.equal(pad.poll(0.016).used, false);
  press(one, 7);
  const r = pad.poll(0.016);
  assert.ok(r.pressed.has('acid') && r.down.acid);
  assert.ok(!pad.poll(0.016).pressed.has('acid'));
  press(one, 7, false);
  one.axes[0] = 1;
  const steps = Array.from({ length: 60 }, () => pad.poll(1 / 60).move).filter(Boolean).length;
  assert.ok(steps >= 4 && steps <= 7, String(steps));
  one.axes[0] = 0;
  all = [one, two];
  press(two, 0);
  pad.poll(0.016);
  assert.equal(pad.brand, 'sony');
  all = [];
  assert.ok(pad.poll(0.016).lost);
  assert.equal(pad.poll(0.016), null);
  assert.equal(brand('Xbox Wireless Controller'), 'xbox');
  assert.equal(brand('Wireless Controller (Vendor: 054c)'), 'sony');
});
test('one controller that shows up twice still presses once, and pulling out the one in use is noticed', () => {
  const real = device(0), twin = device(1), pad = makePad(() => all);
  let all = [real, twin];
  pad.poll(0.016);
  let times = 0;
  for (let i = 0; i < 6; i++) { press(real, 0, i < 3); press(twin, 0, i < 3); times += pad.poll(0.016).pressed.has('ok'); }
  assert.equal(times, 1);
  // The first press on another one already counts.
  press(twin, 7);
  assert.ok(pad.poll(0.016).pressed.has('acid'));
  press(twin, 7, false); pad.poll(0.016);
  all = [real];
  assert.ok(pad.poll(0.016).lost);
  assert.ok(!pad.poll(0.016).lost);
});
