import { FIXED_DT, GAMEPLAY_SEED, H, MISSION_SECONDS, PHASES, W } from './config.js';
import { AudioManager } from './audio.js';
import { assets, loadAssets } from './assets.js';
import { Game } from './game.js';
import { render, resetRenderCaches } from './render.js';
import { drawPaused, drawTitle } from './render/screens.js';
import { resetHudCache } from './render/hud.js';
import { autopilot, resetAutopilot } from './qa.js';
import type { InputState, WeaponMode } from './types.js';

const canvasEl = document.querySelector<HTMLCanvasElement>('#game');
if (!canvasEl) throw new Error('Missing game canvas');
const canvas: HTMLCanvasElement = canvasEl;
const context = canvas.getContext('2d', { alpha: false });
if (!context) throw new Error('Canvas 2D unavailable');
const ctx: CanvasRenderingContext2D = context;

const urlParams = new URLSearchParams(location.search);
const qaEnabled = urlParams.has('qa') || location.hostname === 'localhost' || location.hostname === '127.0.0.1';

function createSeedProvider(): () => number {
  const rawSeed = urlParams.get('seed')?.trim();
  if (rawSeed !== undefined && /^-?\d+$/.test(rawSeed)) {
    const fixed = (Number(rawSeed) >>> 0) || 1;
    return () => fixed;
  }
  if (urlParams.has('daily')) {
    const now = new Date();
    const daily = now.getUTCFullYear() * 10000 + (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
    return () => daily;
  }
  let runCounter = 0;
  return () => ((Date.now() ^ (++runCounter * 2654435761)) >>> 0) || 1;
}

const game = new Game(createSeedProvider()), audio = new AudioManager();
const input: InputState = { mouse: { x: 560, y: 220 }, fireHeld: false, focused: true };
let running = true, last = performance.now(), acc = 0, started = false, assetsReady = false;
let manualQA = urlParams.has('qa');

// ---- attract mode ------------------------------------------------------------------------------
// While the title card is up, a silent demo plays behind it: the QA autopilot fights a mid-mission
// wave (fixed seed, fixed 60 Hz steps), so the battlefield is alive before the first click.
// It drives its own InputState, drops every sim event (no audio) and hides captions.
// The demo cycles through short segments of the mission, cutting through a quick fade so the title always
// has fresh action. It opens on early COMBINED ARMS: a spaced line of helicopters, a tank floating down
// under its chute, a charge forming on the slope and the gun firing, all clear of the cartouche. That is
// lively and readable without the stacked fireballs and smoke of the late phases, so the title renders as
// smoothly as early gameplay (explosion overdraw is what costs most under software raster). The busier
// segments come later in the loop.
const ATTRACT_SEGMENTS = [180, 80, 240, 300] as const;
const ATTRACT_SEGMENT_SECONDS = 30;
const ATTRACT_PREROLL = 7;     // seconds simulated up front so the sky is already busy
const attractInput: InputState = { mouse: { x: 600, y: 200 }, fireHeld: false, focused: true };
let attractActive = false, attractSeed = GAMEPLAY_SEED, attractSegment = 0, attractT = 0, attractAcc = 0;

/** Same jump the QA bridge uses: skip the schedule up to `targetSec`. */
function jumpGameTo(targetSec: number, suppressBanner: boolean) {
  game.spawnProtection = 0;
  game.elapsed = targetSec;
  game.heldFor = targetSec;
  let idx = 0;
  for (let i = 0; i < PHASES.length; i++) if (targetSec >= PHASES[i]!.start) idx = i;
  game.phaseIndex = suppressBanner ? idx : Math.max(0, idx - 1);
  for (const s of game.schedule) s.done = s.due < targetSec;
}
function beginAttract(seed = attractSeed, from: number = ATTRACT_SEGMENTS[attractSegment % ATTRACT_SEGMENTS.length]!) {
  attractSeed = seed;
  game.reset(seed);
  game.christmas = false;
  resetAutopilot();
  attractInput.mouse.x = 600; attractInput.mouse.y = 200; attractInput.fireHeld = false;
  jumpGameTo(from, true);
  attractActive = true; attractAcc = 0;
  for (let i = 0, n = Math.round(ATTRACT_PREROLL / FIXED_DT); i < n; i++) stepAttract(false);
  attractT = 0;
}
// Attract-only airspace. The logo cartouche covers the top-centre sky (to y 134, feathered to 154), so in
// the demo the heavy transports cruise high enough (y <= 76) to pass wholly behind it, and every helicopter
// lane sits one step lower (top lane y 186), clear of its soft edge. Jets keep their lanes (62-80): they
// streak behind the plate. Applied once per airframe, before it enters the screen.
const ATTRACT_TRANSPORT_ALT = 76, ATTRACT_HELI_DROP = 14;
const attractTuned = new WeakSet<object>();
function tuneAttractAirspace() {
  for (const a of game.aircraft) {
    if (attractTuned.has(a)) continue;
    attractTuned.add(a);
    if (a.x < W || a.state === 'dying') continue;
    if (a.kind === 'transport') {
      const alt = Math.min(a.alt ?? a.y, ATTRACT_TRANSPORT_ALT);
      a.alt = alt; a.y = alt; a.py = alt;
    } else if (a.kind === 'helicopter') {
      a.lane += ATTRACT_HELI_DROP; a.y += ATTRACT_HELI_DROP; a.py += ATTRACT_HELI_DROP;
    }
  }
}
function stepAttract(allowRestart = true) {
  tuneAttractAirspace();
  autopilot(game, attractInput, FIXED_DT);
  game.update(attractInput, FIXED_DT);
  tuneAttractAirspace();
  game.consumeEvents();
  game.caption = ''; game.captionSub = ''; game.captionTimer = 0;
  attractT += FIXED_DT;
  // Cut to the next segment before the demo can reach the relief finale (which would award
  // ribbons) or linger on a loss.
  if (allowRestart && (game.status !== 'active' || game.elapsed > MISSION_SECONDS - 8 || attractT > ATTRACT_SEGMENT_SECONDS)) {
    attractSegment++;
    beginAttract();
  }
}
function endAttract() { attractActive = false; attractAcc = 0; }

function syncBodyCursor() {
  document.body.classList.toggle('playing', started && input.focused);
}
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1), r = canvas.getBoundingClientRect();
  const baseW = Math.max(W, Math.round(r.width * dpr));
  canvas.width = baseW;
  canvas.height = Math.max(H, Math.round(baseW * (H / W)));
}
function updatePointer(ev: PointerEvent) {
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return;
  input.mouse.x = Math.max(0, Math.min(W, (ev.clientX - r.left) * W / r.width));
  input.mouse.y = Math.max(0, Math.min(H, (ev.clientY - r.top) * H / r.height));
}

canvas.addEventListener('pointermove', updatePointer);
canvas.addEventListener('pointerdown', ev => {
  if (ev.button !== 0) return;
  updatePointer(ev); canvas.focus(); void audio.unlock();
  if (!started) { started = true; endAttract(); game.reset(); acc = 0; syncBodyCursor(); return; }
  if (game.canRestart()) { game.reset(); return; }
  input.fireHeld = true; game.queueFire(); canvas.setPointerCapture?.(ev.pointerId);
});
window.addEventListener('pointerup', ev => { if (ev.button === 0) input.fireHeld = false; });
canvas.addEventListener('pointercancel', () => { input.fireHeld = false; });
canvas.addEventListener('contextmenu', ev => { ev.preventDefault(); if (started && input.focused) game.toggleWeapon(); });

// Keys live on window so clicking the page margin never breaks controls;
// modified keys (Cmd+R, Ctrl+M ...) are left to the browser.
window.addEventListener('keydown', ev => {
  if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.repeat) return;
  if (ev.code === 'Space') { ev.preventDefault(); if (started && input.focused) game.toggleWeapon(); void audio.unlock(); }
  else if (ev.code === 'KeyR' && started) game.reset();
  else if (ev.code === 'KeyM') { void audio.unlock(); audio.toggle(); }
  else if (ev.code === 'KeyH' && started) game.showHint();
});

function suspend() { input.fireHeld = false; input.focused = false; syncBodyCursor(); audio.setSuspended(true); last = performance.now(); acc = 0; }
function resume() { input.focused = true; syncBodyCursor(); audio.setSuspended(false); last = performance.now(); acc = 0; }
window.addEventListener('blur', suspend); window.addEventListener('focus', resume);
document.addEventListener('visibilitychange', () => document.hidden ? suspend() : resume());
window.addEventListener('resize', resize);
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(canvas);
// A 2D canvas can be evicted in the background; repaint and clear cached offscreen sprites on restore.
canvas.addEventListener('contextrestored', () => { resetRenderCaches(); resetHudCache(); resize(); });

function renderFrame(alpha: number, dt: number) {
  render(ctx, game, alpha, canvas.width / W, canvas.height / H, dt, started && input.focused, started);
  if (!started && attractActive && attractT < 0.6) {
    // fade up from black on each attract cut
    ctx.fillStyle = `rgba(10,6,4,${(1 - attractT / 0.6) * 0.9})`; ctx.fillRect(0, 0, W, H);
  }
  if (!started) drawTitle(ctx, game);
  if (!input.focused && started) drawPaused(ctx);
}

function frame(now: number) {
  if (!running) return;
  requestAnimationFrame(frame); // queue first so one bad frame can never freeze the game
  if (manualQA) return;
  try { tick(now); } catch (err) { console.error(err); }
}
function tick(now: number) {
  const delta = Math.min(0.25, (now - last) / 1000); last = now;
  if (!started) {
    if (!attractActive) beginAttract();
    attractAcc = Math.min(attractAcc + delta, FIXED_DT * 5);
    while (attractAcc >= FIXED_DT) { stepAttract(); attractAcc -= FIXED_DT; }
    renderFrame(Math.min(1, attractAcc / FIXED_DT), delta);
    return;
  }
  if (input.focused && started) acc += delta;
  let ticks = 0;
  while (acc >= FIXED_DT && ticks < 5) { game.update(input, FIXED_DT); acc -= FIXED_DT; ticks++; }
  if (ticks === 5 && acc >= FIXED_DT) acc = 0;
  if (started && input.focused) {
    audio.handle(game.consumeEvents());
    audio.updateContinuous(game);
  } else {
    game.consumeEvents();
  }
  renderFrame(Math.min(1, acc / FIXED_DT), input.focused && started ? delta : 0);
}

resize();
void loadAssets().then(() => {
  assetsReady = true;
  if (manualQA) renderFrame(1, 0);
  requestAnimationFrame(frame);
});
window.addEventListener('beforeunload', () => { running = false; input.fireHeld = false; audio.setSuspended(true); });
canvas.focus();

// Deterministic QA & playtest bridge (gated to ?qa=1 or localhost).
if (qaEnabled) {
  const hasNaNState = () => {
    const coords: number[] = [game.elapsed, game.aaHeat.value, game.mortarHeat.value];
    for (const a of game.aircraft) coords.push(a.x, a.y);
    for (const t of game.troopers) coords.push(t.x, t.y);
    for (const t of game.tanks) coords.push(t.x, t.y);
    for (const p of game.enemyProjectiles) coords.push(p.x, p.y);
    for (const s of game.aaShells) coords.push(s.x, s.y);
    for (const m of game.mortarShells) coords.push(m.x, m.y);
    return coords.some(v => !Number.isFinite(v));
  };
  const qaBridge = {
    game, input,
    isReady: () => assetsReady,
    restoreState: (seed = GAMEPLAY_SEED) => {
      manualQA = true;
      started = false;
      endAttract();
      attractSeed = seed; attractSegment = 0;
      input.fireHeld = false;
      input.focused = true;
      input.mouse.x = 560;
      input.mouse.y = 220;
      syncBodyCursor();
      game.reset(seed);
      game.christmas = false;
      resetAutopilot();
      renderFrame(1, 0);
    },
    start: () => {
      // Leaving the attract demo always starts a clean run, as the real click does.
      if (attractActive) { endAttract(); game.reset(attractSeed); game.christmas = false; resetAutopilot(); }
      started = true;
      input.focused = true;
      syncBodyCursor();
      renderFrame(1, 0);
    },
    setInput: (opts: { x?: number; y?: number; fireHeld?: boolean; weapon?: WeaponMode; focused?: boolean }) => {
      if (opts.x !== undefined) input.mouse.x = opts.x;
      if (opts.y !== undefined) input.mouse.y = opts.y;
      if (opts.fireHeld !== undefined) input.fireHeld = opts.fireHeld;
      if (opts.focused !== undefined) { input.focused = opts.focused; syncBodyCursor(); }
      if (opts.weapon !== undefined && game.weapon !== opts.weapon) game.weapon = opts.weapon;
    },
    jumpToTime: (targetSec: number, suppressBanner = false) => {
      started = true;
      endAttract();
      syncBodyCursor();
      jumpGameTo(targetSec, suppressBanner);
    },
    // Title screen with the attract demo stepped deterministically (fixed 60 Hz) for `seconds`.
    // `from` optionally restarts the demo at another mission time (QA exploration only).
    attract: (seconds: number, from?: number) => {
      started = false;
      syncBodyCursor();
      if (!attractActive || from !== undefined) beginAttract(attractSeed, from);
      const n = Math.max(0, Math.round(seconds / FIXED_DT));
      for (let i = 0; i < n; i++) stepAttract();
      renderFrame(1, seconds);
    },
    stepSim: (seconds: number) => {
      started = true;
      endAttract();
      syncBodyCursor();
      const n = Math.max(0, Math.round(seconds / FIXED_DT));
      for (let i = 0; i < n; i++) {
        game.update(input, FIXED_DT);
        game.consumeEvents();
      }
      renderFrame(1, seconds);
    },
    // Fixed-timestep play with the QA autopilot driving aim, fire and weapon swaps.
    autoplay: (seconds: number, until?: 'lost' | 'relief2') => {
      started = true;
      endAttract();
      syncBodyCursor();
      const n = Math.max(0, Math.round(seconds / FIXED_DT));
      for (let i = 0; i < n; i++) {
        autopilot(game, input, FIXED_DT);
        game.update(input, FIXED_DT);
        game.consumeEvents();
        if (until === 'lost' && game.status === 'lost') break;
        if (until === 'relief2' && game.status === 'relief' && game.reliefPhase >= 2) break;
      }
      renderFrame(1, FIXED_DT);
    },
    // Average wall-clock cost of a full render pass, for telemetry.
    benchmarkRender: (frames = 30) => {
      const t0 = performance.now();
      for (let i = 0; i < frames; i++) renderFrame(1, 0);
      return Number(((performance.now() - t0) / frames).toFixed(2));
    },
    renderNow: () => renderFrame(1, 0),
    getTelemetry: () => ({
      started,
      attract: attractActive,
      focused: input.focused,
      assetsReady,
      loadedAssets: Object.keys(assets).filter(k => Boolean(assets[k as keyof typeof assets])),
      status: game.status,
      elapsed: Number(game.elapsed.toFixed(2)),
      heldFor: Number(game.heldFor.toFixed(2)),
      phaseIndex: game.phaseIndex,
      phaseName: PHASES[Math.max(0, game.phaseIndex)]?.name ?? 'CONTACT',
      integrity: game.integrity,
      weapon: game.weapon,
      aaHeat: Number(game.aaHeat.value.toFixed(3)),
      aaOverheated: game.aaHeat.overheated,
      mortarHeat: Number(game.mortarHeat.value.toFixed(3)),
      mortarOverheated: game.mortarHeat.overheated,
      reliefPhase: game.reliefPhase,
      statusTimer: Number(game.statusTimer.toFixed(2)),
      caption: game.caption,
      earnedRibbons: [...game.earnedRibbons],
      counts: {
        aircraft: game.aircraft.length,
        troopers: game.troopers.length,
        tanks: game.tanks.length,
        mines: game.mines.length,
        enemyProjectiles: game.enemyProjectiles.length,
        aaShells: game.aaShells.length,
        mortarShells: game.mortarShells.length,
        explosions: game.explosions.length,
        particles: game.particles.length,
        decals: game.decals.length,
        banzai: game.banzai.length,
        friendlies: game.friendlies.length,
        rockets: game.rockets.length
      },
      canvas: { width: canvas.width, height: canvas.height, dpr: window.devicePixelRatio || 1 },
      hasNaN: hasNaNState()
    }),
    // Legacy alias
    step: (seconds: number) => qaBridge.stepSim(seconds)
  };
  (window as unknown as { __airborne: unknown; __airborneQA: unknown }).__airborne = qaBridge;
  (window as unknown as { __airborne: unknown; __airborneQA: unknown }).__airborneQA = qaBridge;
}
