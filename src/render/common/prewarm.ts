// Bakes the FX sprites in small slices during idle time, so no frame pays for the whole set.
// Anything needed before its turn is baked on demand by its getter.
import { onCacheReset } from './cache.js';
import { SMOKE } from './color.js';
import { noise } from './noise.js';
import { FIRE_FRAMES, FIRE_VARIANTS, getFireFrame } from './fireball.js';
import { FLAME_LOOP, getFlameFrame } from './flame.js';
import { SMOKE_FRAMES, SMOKE_SHAPES, smokeFrameTone } from './smoke.js';
import { COL_VARIANTS, getColumnSprite } from './column.js';

const SLICE_MS = 4;
/** Smoke tone families blasts, wrecks, dust and gun smoke use; tones below FIRE_LIT_TONES also get a fire-lit set. */
const PREWARM_TONES = [0, 1, 2, 3, 4, 6, 8] as const;
const FIRE_LIT_TONES = 4;

function bakeJobs(): Array<() => void> {
  const jobs: Array<() => void> = [() => { noise(); }];
  for (let f = 0; f < FIRE_FRAMES; f++) for (let v = 0; v < FIRE_VARIANTS; v++) jobs.push(() => getFireFrame(v, f));
  for (let f = 0; f < FLAME_LOOP; f++) jobs.push(() => getFlameFrame(f));
  for (const tone of PREWARM_TONES) for (let sh = 0; sh < SMOKE_SHAPES; sh++) for (let f = 0; f < SMOKE_FRAMES; f++) {
    jobs.push(() => smokeFrameTone(tone, sh, f, false));
    if (tone < FIRE_LIT_TONES) jobs.push(() => smokeFrameTone(tone, sh, f, true));
  }
  for (let v = 0; v < COL_VARIANTS; v++) jobs.push(() => getColumnSprite(SMOKE.black, SMOKE.dark, v));
  return jobs;
}

let jobs: Array<() => void> = [];
let next = 0;
let started = false;
onCacheReset(() => { started = false; });

const schedule = (run: () => void) => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 100 });
  else setTimeout(run, 16);
};
function runSlice() {
  const until = performance.now() + SLICE_MS;
  while (next < jobs.length && performance.now() < until) jobs[next++]!();
  if (next < jobs.length) schedule(runSlice);
}
export function startPrewarm() {
  if (started || typeof document === 'undefined') return;
  const running = next < jobs.length;
  started = true;
  jobs = bakeJobs(); next = 0;
  if (!running) schedule(runSlice);
}
