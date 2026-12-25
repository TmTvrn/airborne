import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSound } from '../src/sound/index.js';

test('effects are finite, bounded, reused and silenced by mute, pause and restart', t => {
  const played = [], buffers = [];
  let stops = 0;
  const node = { connect(next) { return next; }, value:0 };
  const previous = globalThis.AudioContext;
  t.after(() => {
    if (previous) globalThis.AudioContext = previous;
    else delete globalThis.AudioContext;
  });
  globalThis.AudioContext = class {
    sampleRate = 44100;
    currentTime = 0;
    createGain() { return { ...node, gain:{} }; }
    createDynamicsCompressor() { return { ...node, threshold:{}, attack:{}, release:{} }; }
    createBuffer() { return { copyToChannel(samples) { buffers.push(samples); } }; }
    createBufferSource() {
      return { ...node, playbackRate:{}, start() { played.push(this.buffer); }, stop() { stops++; } };
    }
    async resume() {}
  };
  const sound = makeSound();
  sound.wake();
  const count = buffers.length;
  assert.ok(count>0);
  for (const samples of buffers) {
    assert.ok(samples.some(x=>Math.abs(x)>.01));
    assert.ok(samples.every(x=>Number.isFinite(x) && Math.abs(x)<=1));
    assert.ok(Math.abs(samples.at(-1))<.0001);
  }
  const fire = () => sound.on({type:'spray'});
  fire(); fire();
  assert.equal(played[0],played[1]);
  sound.toggle(); fire();
  assert.equal(stops,2);
  sound.toggle();
  sound.pause(true); fire();
  assert.equal(played.length,2);
  sound.pause(false);
  for(let i=0;i<50;i++) fire();
  assert.equal(played.length,22);
  sound.on({type:'start'});
  assert.equal(stops,22);
  assert.equal(buffers.length,count);
});
