// Bake short, original effects on the first user gesture. Each layer combines
// a pitch sweep with filtered noise. All shots reuse the same few buffers.
import { makeRandom } from '../core/math.js';
import { about } from '../actors/about.js';
import { FALL } from '../fx/fall.js';

// delay, seconds, start/end Hz, body gain, noise gain, noise cutoff Hz
const bank = {
  spray: [[0,.087,530,138,.16,.1,2400],[.018,.06,420,930,.04,.03,4400]],
  lob: [[0,.25,260,48,.47,.18,960],[.035,.15,119,470,.14,.06,1800]],
  ready: [[0,.115,590,1520,.075,.025,4800]],
  snipe: [[0,.12,2200,210,.18,.38,7800],[.008,.34,196,43,.6,.17,1300],[.068,.32,770,100,.09,.075,2400]],
  hit: [[0,.085,890,258,.12,.25,4200]],
  pop: [[0,.13,370,75,.33,.2,2800],[.033,.086,590,990,.075,.05,3900]],
  splash: [[0,.29,159,47,.39,.26,1540],[.04,.37,390,71,.06,.19,3800]],
  boom: [[0,.15,430,60,.34,.55,5500],[.009,.57,117,32,.65,.32,660],[.07,.74,65,36,.25,.31,440]],
  cannon: [[0,.22,183,53,.36,.36,1900]],
  land: [[0,.29,106,36,.39,.26,780]],
  gulp: [[0,.17,145,465,.18,.07,700]],
  ouch: [[0,.24,250,59,.31,.25,940],[.072,.18,133,44,.16,.16,1600]],
};
const CRASH = { rip: ['pop'], dust: ['land'], thud: ['land','boom'], party: ['ready','pop'] };

export function bake(layers, rate, rand) {
  const samples = new Float32Array(Math.ceil(rate*Math.max(...layers.map(([d,s])=>d+s))));
  for (const [delay, seconds, start, end, gain, noise, cutoff] of layers) {
    let phase = 0, low = 0;
    const offset = Math.round(delay*rate), count = Math.floor(seconds*rate);
    for (let i=0; i<count; i++) {
      const u = i/count;
      phase += 2*Math.PI/rate * (end + (start-end)*(1-u)**4);
      low += (rand(-1,1)-low)*Math.min(1,cutoff*5/rate);
      const envelope = Math.min(1,i/(rate*.002))*(1-u)**2.6;
      samples[offset+i] += (Math.sin(phase)*gain + low*noise*2)*envelope;
    }
  }
  for (let i=0; i<samples.length; i++) samples[i] = Math.tanh(samples[i]);
  return samples;
}

export function makeSound() {
  const rand = makeRandom(182), buffers = {}, active = new Set();
  let ctx, bus, muted = false, ready = false, paused = false;
  function wake() {
    if (!globalThis.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      bus = ctx.createGain();
      bus.gain.value = .52;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.attack.value = .003;
      compressor.release.value = .15;
      bus.connect(compressor).connect(ctx.destination);
      for (const [name,layers] of Object.entries(bank)) {
        const samples = bake(layers,ctx.sampleRate,rand);
        const buffer = ctx.createBuffer(1,samples.length,ctx.sampleRate);
        buffer.copyToChannel(samples,0);
        buffers[name] = buffer;
      }
    }
    ctx.resume().catch(()=>{});
  }
  function play(name, p, delay=0) {
    if (!ctx || muted || paused || active.size >= 20) return;
    const source = ctx.createBufferSource();
    source.buffer = buffers[name];
    source.playbackRate.value = rand(.925,1.075);
    if (p && ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.max(-.8,Math.min(.8,p.z/(12+Math.abs(p.x))));
      source.connect(pan).connect(bus);
    } else source.connect(bus);
    active.add(source);
    source.onended = () => active.delete(source);
    source.start(ctx.currentTime+delay);
  }
  function clear() {
    for (const source of active) source.stop();
    active.clear();
    ready = false;
  }
  function on(e) {
    const p = e.p ?? e.foe?.p;
    switch (e.type) {
      case 'start': clear(); paused = false; break;
      case 'spray': case 'lob': case 'snipe': case 'gulp': case 'ouch': play(e.type); break;
      case 'boom': case 'splash': case 'hit': play(e.type,p); break;
      case 'land': if (e.foe.kind === 'ram') play('land',p); break;
      case 'toss': play('cannon',p); break;
      case 'swat': case 'snip': play('pop',p); break;
      // A part of a boss comes off: a crack, and something rolling away.
      case 'partGone': play('boom',e.part?.p ?? p); play('pop',e.part?.p ?? p,.12); play('pop',p,.21); break;
      case 'phase': play('cannon',p); play('land',p,.16); break;
      // Falls apart in the rhythm of its body.
      case 'bossDown': for (const [at,what] of FALL[e.foe?.kind] ?? []) for (const name of CRASH[what]) play(name,p,at); break;
      case 'gone':
        if (e.by !== 'bomb') play(about(e.foe.kind).size>2 ? 'boom' : 'pop',p,e.by==='snipe' ? .065 : 0);
        break;
    }
  }
  return {
    wake, on,
    pause(on) { paused = on; if (paused) clear(); },
    toggle() { muted = !muted; if (muted) clear(); else wake(); return muted; },
    draw(w) {
      const full = w.nose.focus >= 1 || w.nose.charge >= 1;
      if (full && !ready) play('ready');
      ready = full;
    },
  };
}
