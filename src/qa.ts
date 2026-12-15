// Deterministic "skilled human" autopilot. Drives the real InputState so the
// title-screen attract demo, headless QA captures and sim tests show the game
// being played (tracers in flight, chutes cut, mortar blasts) instead of an
// idle gun.
import { GROUND_Y, PIVOT, W, WEAPONS } from './config.js';
import type { Game } from './game.js';
import type { InputState } from './types.js';

interface Target { x: number; y: number; vx: number; vy: number; score: number; ground: boolean; }

// "Skilled human" model: reaction delay before re-targeting, a finite mouse
// speed, and per-target aim error. A perfect aimbot clears the sky so fast that
// captures show empty frames, which is not what a player sees.
const REACTION = 0.42, MOUSE_SPEED = 820, AIM_ERROR = 34;
let switchHold = 0, burst = 0, retarget = 0, errX = 0, errY = 0, seed = 1;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

export function resetAutopilot() { switchHold = 0; burst = 0; retarget = 0; errX = 0; errY = 0; seed = 1; }

function moveMouse(input: InputState, tx: number, ty: number, dt: number) {
  const dx = tx - input.mouse.x, dy = ty - input.mouse.y, d = Math.hypot(dx, dy), step = MOUSE_SPEED * dt;
  if (d <= step) { input.mouse.x = tx; input.mouse.y = ty; }
  else { input.mouse.x += dx / d * step; input.mouse.y += dy / d * step; }
}

export function autopilot(g: Game, input: InputState, dt: number) {
  if (g.status !== 'active') { input.fireHeld = false; return; }
  const air: Target[] = [], ground: Target[] = [];
  for (const p of g.enemyProjectiles) {
    // Harmless suppressive fire (ranging shells, strafing tracers) never threatens the pit; a
    // person ignores it rather than wasting rounds on it.
    if (!p.alive || g.isSuppressive(p)) continue;
    air.push({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, score: 200 - Math.hypot(p.x - PIVOT.x, p.y - PIVOT.y) * 0.2, ground: false });
  }
  for (const a of g.aircraft) {
    if (!a.alive || a.state === 'dying' || a.x > W - 10 || a.x < 0) continue;
    air.push({ x: a.x, y: a.y, vx: a.vx, vy: a.vy, score: (a.kind === 'transport' ? 90 : a.kind === 'jet' ? 110 : 70) - a.x * 0.05, ground: false });
  }
  for (const m of g.mines) if (m.alive) air.push({ x: m.x, y: m.y, vx: m.vx, vy: m.vy, score: 80, ground: false });
  for (const t of g.troopers) {
    if (!t.alive || t.state === 'dead') continue;
    if (t.state === 'parachute' || t.state === 'falling') {
      if (t.y < GROUND_Y - 70) air.push({ x: t.x, y: t.y - 14, vx: t.vx, vy: t.vy, score: 60 - t.y * 0.04, ground: false });
    } else {
      const urgency = t.state === 'charging' || t.state === 'climbing' || t.state === 'ledge' ? 120 : 40;
      ground.push({ x: t.x, y: t.y, vx: t.vx, vy: 0, score: urgency - t.x * 0.04, ground: true });
    }
  }
  for (const t of g.tanks) {
    if (!t.alive || t.state === 'dead') continue;
    if (t.state === 'descending') air.push({ x: t.x, y: t.y - 20, vx: t.vx, vy: t.vy, score: 85, ground: false });
    else ground.push({ x: t.x, y: t.y, vx: t.vx, vy: 0, score: t.state === 'aiming' ? 150 : 70, ground: true });
  }
  air.sort((a, b) => b.score - a.score); ground.sort((a, b) => b.score - a.score);
  const bestAir = air[0], bestGround = ground[0];
  let want: 'aa' | 'mortar' = g.weapon;
  if (bestGround && (!bestAir || bestGround.score > bestAir.score + 20)) want = 'mortar';
  else if (bestAir) want = 'aa';
  switchHold = Math.max(0, switchHold - dt);
  if (want !== g.weapon && switchHold <= 0) { g.toggleWeapon(); switchHold = 0.9; }

  const heat = g.weapon === 'aa' ? g.aaHeat : g.mortarHeat;
  burst += dt; retarget -= dt;
  if (retarget <= 0) { retarget = REACTION; errX = (rand() - 0.5) * 2 * AIM_ERROR; errY = (rand() - 0.5) * 2 * AIM_ERROR; }
  // Trigger discipline: short bursts with breathing room, like a person feathering the trigger.
  const onBeat = (burst % 1.6) < 1.05;
  if (g.weapon === 'aa' && bestAir) {
    const d = Math.hypot(bestAir.x - PIVOT.x, bestAir.y - PIVOT.y);
    const t = d / WEAPONS.aa.speed;
    moveMouse(input, Math.max(0, Math.min(W, bestAir.x + bestAir.vx * t + errX)), Math.max(0, bestAir.y + bestAir.vy * t + errY), dt);
    input.fireHeld = onBeat && !heat.overheated && heat.value < 0.86;
  } else if (g.weapon === 'mortar' && bestGround) {
    moveMouse(input, Math.max(WEAPONS.mortar.minX, Math.min(WEAPONS.mortar.maxX, bestGround.x + bestGround.vx * 0.9 + errX)), GROUND_Y - 30, dt);
    input.fireHeld = onBeat && !heat.overheated && heat.value < 0.7;
  } else {
    input.fireHeld = false;
    moveMouse(input, 600 + Math.sin(burst * 0.7) * 120, 200, dt);
  }
}
