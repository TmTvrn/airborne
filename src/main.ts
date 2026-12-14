import { FIXED_DT, GAMEPLAY_SEED, H, PHASES, RIBBONS, W } from './config.js';
import { AudioManager } from './audio.js';
import { assets, loadAssets } from './assets.js';
import { Game } from './game.js';
import { drawRibbonBar, render, resetRenderCaches } from './render.js';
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
  if (!started) { started = true; syncBodyCursor(); return; }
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
canvas.addEventListener('contextrestored', () => { resetRenderCaches(); resize(); });

function renderFrame(alpha: number, dt: number) {
  render(ctx, game, alpha, canvas.width / W, canvas.height / H, dt, started && input.focused);
  if (!started) drawTitle();
  if (!input.focused && started) drawPaused();
}

function frame(now: number) {
  if (!running) return;
  requestAnimationFrame(frame); // queue first so one bad frame can never freeze the game
  if (manualQA) return;
  try { tick(now); } catch (err) { console.error(err); }
}
function tick(now: number) {
  const delta = Math.min(0.25, (now - last) / 1000); last = now;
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

function drawTitle() {
  ctx.fillStyle = 'rgba(20,10,8,0.45)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 64px system-ui'; ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(20,10,8,0.6)'; ctx.strokeText('AIRBORNE!', W / 2, H / 2 - 50);
  ctx.fillStyle = '#FFF7EA'; ctx.fillText('AIRBORNE!', W / 2, H / 2 - 50);
  ctx.font = '600 16px system-ui'; ctx.fillStyle = '#E7D3BE'; ctx.fillText('Hold the ridge for six minutes until relief arrives.', W / 2, H / 2 + 2);
  ctx.font = '800 14px system-ui'; ctx.fillStyle = '#7FE3F0'; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(performance.now() / 300);
  ctx.fillText('CLICK TO MAN THE GUN', W / 2, H / 2 + 44); ctx.globalAlpha = 1;
  const unlocked = RIBBONS.filter(r => game.unlockedRibbons.has(r.id));
  if (unlocked.length > 0) {
    const pw = 16, ph = 5, gap = 6, total = unlocked.length * pw + (unlocked.length - 1) * gap;
    let x = W / 2 - total / 2;
    ctx.globalAlpha = 0.85;
    for (const r of unlocked) { drawRibbonBar(ctx, x, H - 26, pw, ph, r.stripes); x += pw + gap; }
    ctx.globalAlpha = 1;
  }
}
function drawPaused() {
  ctx.fillStyle = 'rgba(20,10,8,0.5)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 28px system-ui'; ctx.fillStyle = '#FFF7EA'; ctx.fillText('PAUSED', W / 2, H / 2);
  ctx.font = '600 13px system-ui'; ctx.fillStyle = '#E7D3BE'; ctx.fillText('Click to resume', W / 2, H / 2 + 28);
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
      input.fireHeld = false;
      input.focused = true;
      input.mouse.x = 560;
      input.mouse.y = 220;
      syncBodyCursor();
      game.reset(seed);
      game.christmas = false;
      renderFrame(1, 0);
    },
    start: () => {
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
      syncBodyCursor();
      game.spawnProtection = 0;
      game.elapsed = targetSec;
      game.heldFor = targetSec;
      let idx = 0;
      for (let i = 0; i < PHASES.length; i++) if (targetSec >= PHASES[i]!.start) idx = i;
      game.phaseIndex = suppressBanner ? idx : Math.max(0, idx - 1);
      for (const s of game.schedule) s.done = s.due < targetSec;
    },
    stepSim: (seconds: number) => {
      started = true;
      syncBodyCursor();
      const n = Math.max(0, Math.round(seconds / FIXED_DT));
      for (let i = 0; i < n; i++) {
        game.update(input, FIXED_DT);
        game.consumeEvents();
      }
      renderFrame(1, seconds);
    },
    renderNow: () => renderFrame(1, 0),
    getTelemetry: () => ({
      started,
      focused: input.focused,
      assetsReady,
      loadedAssets: Object.keys(assets).filter(k => Boolean(assets[k as keyof typeof assets])),
      status: game.status,
      elapsed: Number(game.elapsed.toFixed(2)),
      heldFor: Number(game.heldFor.toFixed(2)),
      phaseIndex: game.phaseIndex,
      phaseName: PHASES[game.phaseIndex]?.name ?? 'UNKNOWN',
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
