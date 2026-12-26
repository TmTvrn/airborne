import test from 'node:test';
import assert from 'node:assert/strict';
import { sharpness } from '../src/app/quality.js';

test('auto pays for pixels, not for the size of the screen, and never draws more than the screen has', () => {
  const cost = (name, w, h, device) => w * h * sharpness(name, true, w, h, device) ** 2;
  assert.equal(sharpness('high', true, 1920, 1080, 1), 1);
  assert.ok(cost('high', 3840, 2160, 1) <= 5.2e6 + 1);
  assert.ok(cost('medium', 1920, 1080, 1) < cost('high', 1920, 1080, 1) * 0.8);
  assert.ok(cost('low', 1920, 1080, 1) <= cost('high', 1920, 1080, 1) * 0.5);
  assert.equal(sharpness('high', false, 3840, 2160, 1), 1);
});
