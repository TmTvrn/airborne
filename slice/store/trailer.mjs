// Renders the trailer from the real game: 1920 x 1080, 30 frames a second, 45 seconds, with the game's own music and sounds.
//   node store/trailer.mjs look [shot ...]    a sheet of ten moments of every shot, to choose better ones in shotlist.js
//   node store/trailer.mjs shots [shot ...]   the pictures, piped into one film per shot. What is finished is not done again, delete a file to repeat it
//   node store/trailer.mjs sound              the whole film once more without pictures, written down by an offline desk
//   node store/trailer.mjs join               out/trailer/airborne.mp4, and store/trailer.jpg to see it at a glance
// Without a graphics card a frame takes about three seconds, so `shots` needs an hour. Two at once are fine: LAST=1 starts from the end.
// Nothing runs in real time. The game is stepped by exactly 1/30 s, and so is every animation of the page. ffmpeg is the one of the machine or FFMPEG=path.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEEDS } from '../src/app/deeds.js';
import { LESSONS } from '../src/app/lessons.js';
import { browser } from './browser.mjs';
import { SHOTS } from './shotlist.js';
import { stage } from './stage.js';

const FPS = 30, RATE = 48000, LARGE = { width: 1920, height: 1080 }, SMALL = { width: 480, height: 270 }, RUNUP = 1.2; // seconds before a shot that are drawn too, so that splashes have a past
const here = dirname(fileURLToPath(import.meta.url)), out = join(here, '../out/trailer'), ffmpeg = process.env.FFMPEG ?? 'ffmpeg', [, , what = 'look', ...wish] = process.argv;
const page = `file://${join(here, '..', process.env.DIST ?? 'dist', 'index.html')}?still&seed=2`, frames = (s) => Math.round(s.seconds * FPS), film = (s) => join(out, `${s.name}.mp4`);
const mine = SHOTS.filter((s) => !wish.length || wish.some((x) => s.name.includes(x)));
mkdirSync(out, { recursive: true });

async function open(b, viewport, before) {
  const p = await b.newPage({ viewport }); p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
  if (before) await p.addInitScript(before);
  await p.goto(page); await p.waitForSelector('body.ready', { state: 'attached', timeout: 60000 });
  // Somebody who has seen everything already: no lessons and no trophies in the way.
  await p.evaluate(([deeds, taught]) => window.game.progress(9, { deeds, taught, seen: ['smell', 'follow', 'alarm', 'build', 'cake'] }), [DEEDS.map((d) => d.id), LESSONS.map((l) => l.id)]);
  await p.evaluate(stage);
  return p;
}

async function look(b) {
  for (const s of mine) {
    const p = await open(b, SMALL), n = frames(s), sheet = join(out, `look-${s.name}.jpg`), parts = [];
    console.log(s.name, await p.evaluate(([s, runup]) => window.film.begin(s, runup, true), [s, RUNUP]));
    for (let i = 0; i < 10; i++) { await p.evaluate((n) => window.film.run(n), Math.max(1, Math.round(n / 10))); parts.push((await p.screenshot({ type: 'png' })).toString('base64')); }
    const q = await b.newPage({ viewport: { width: 2400, height: 540 } }); await q.setContent(`<body style="margin:0;font-size:0">${parts.map((x) => `<img src="data:image/png;base64,${x}">`).join('')}`); await q.screenshot({ path: sheet, type: 'jpeg', quality: 85 }); await q.close(); await p.close();
  }
}

async function shots(b) {
  for (const s of process.env.LAST ? [...mine].reverse() : mine) {
    const half = film(s) + '.part.mp4'; if (existsSync(film(s)) || existsSync(half + '.lock')) continue;
    writeFileSync(half + '.lock', '');
    const p = await open(b, SMALL), n = frames(s); await p.evaluate(([s, runup]) => window.film.begin(s, runup, true), [s, RUNUP]); await p.setViewportSize(LARGE);
    const pipe = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-pix_fmt', 'yuv420p', half], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((ok) => pipe.on('close', ok));
    for (let i = 0; i < n; i++) { await p.evaluate(() => window.film.run(1)); const jpg = await p.screenshot({ type: 'jpeg', quality: 96, animations: 'allow', timeout: 120000 }); if (!pipe.stdin.write(jpg)) await new Promise((ok) => pipe.stdin.once('drain', ok)); }
    pipe.stdin.end(); if (await done) throw new Error(`ffmpeg failed at ${s.name}`);
    writeFileSync(film(s) + '.json', JSON.stringify(await p.evaluate(() => window.film.print()))); renameSync(half, film(s)); unlinkSync(half + '.lock'); console.log(s.name, n, 'frames'); await p.close();
  }
}

/** The same evenings, step for step, while the game's sound code plays into a desk that writes everything down. */
async function sound(b) {
  const total = SHOTS.reduce((n, s) => n + frames(s), 0), p = await open(b, SMALL, `(() => {
    const real = performance.now.bind(performance); performance.now = () => real() / 200; // tapes are written in a share of real time. Here nobody waits
    const Offline = OfflineAudioContext, ctx = new Offline(2, ${Math.ceil((total / FPS) * RATE)}, ${RATE});
    Object.defineProperty(ctx, 'state', { get: () => 'running' }); ctx.pauseAt = (t) => Offline.prototype.suspend.call(ctx, t); ctx.goOn = () => Offline.prototype.resume.call(ctx); ctx.suspend = ctx.resume = async () => {};
    // The help with aiming counts in pixels, so the page has to believe in the window that the pictures use: small for the run-up, large from the cut on.
    window.pretend = (w, h) => { for (const [k, v] of [['innerWidth', w], ['innerHeight', h]]) Object.defineProperty(window, k, { get: () => v, configurable: true }); };
    window.desk = ctx; window.AudioContext = function () { return ctx; };
  })()`);
  const { wave, prints } = await p.evaluate(async ([list, runup, fps, small, large]) => {
    const { desk, film, pretend } = window, cuts = [], prints = {}; let k = 0; for (const s of list) { cuts[k] = s; k += s.n; } const total = k; let shot = null; k = 0;
    const step = () => { if (cuts[k]) { if (shot) prints[shot.name] = film.print(); shot = cuts[k]; pretend(small.width, small.height); film.begin(shot, runup, false); pretend(large.width, large.height); } film.run(1, false); k++; };
    dispatchEvent(new Event('pointerdown')); step();
    const next = () => { if (k < total) desk.pauseAt(k / fps).then(() => { step(); next(); desk.goOn(); }); }; next();
    const tape = await desk.startRendering(); prints[shot.name] = film.print();
    const [l, r] = [0, 1].map((c) => tape.getChannelData(c)), pcm = new Int16Array(l.length * 2); l.forEach((v, i) => { pcm[i * 2] = Math.max(-1, Math.min(1, v)) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; });
    let text = ''; const bytes = new Uint8Array(pcm.buffer); for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { wave: btoa(text), prints };
  }, [SHOTS.map((s) => ({ ...s, n: frames(s) })), RUNUP, FPS, SMALL, LARGE]);
  writeFileSync(join(out, 'sound.pcm'), Buffer.from(wave, 'base64')); writeFileSync(join(out, 'sound.json'), JSON.stringify(prints)); console.log('sound', (total / FPS).toFixed(1), 's');
}

function join_() {
  const heard = JSON.parse(readFileSync(join(out, 'sound.json'), 'utf8')), list = join(out, 'list.txt'), whole = join(out, 'airborne.mp4'), length = SHOTS.reduce((n, s) => n + frames(s), 0) / FPS;
  for (const s of SHOTS) { const seen = JSON.parse(readFileSync(film(s) + '.json', 'utf8')); if (JSON.stringify(seen) !== JSON.stringify(heard[s.name])) { console.error(`${s.name}: picture and sound are not the same evening`, seen, heard[s.name]); process.exitCode = 1; } }
  writeFileSync(list, SHOTS.map((s) => `file '${film(s)}'`).join('\n'));
  const run = (...args) => execFileSync(ffmpeg, ['-y', '-loglevel', 'error', ...args]);
  run('-f', 'concat', '-safe', '0', '-i', list, '-f', 's16le', '-ar', RATE, '-ac', '2', '-i', join(out, 'sound.pcm'), '-vf', `fade=in:0:15,fade=out:st=${length - 0.7}:d=0.7`, '-af', `afade=t=in:d=0.3,afade=t=out:st=${length - 1.2}:d=1.2,loudnorm=I=-15:TP=-1.5:LRA=11`,
    '-ar', RATE, '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-t', length, '-movflags', '+faststart', whole);
  run('-i', whole, '-vf', `fps=24/${length},scale=480:-1,tile=4x6:padding=6:color=0x2a1044`, '-frames:v', '1', '-q:v', '4', join(here, 'trailer.jpg')); console.log(whole);
}

if (what === 'join') join_(); else { const b = await browser(); try { await { look, shots, sound }[what](b); } finally { await b.close(); } }
