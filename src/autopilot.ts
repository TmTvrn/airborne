// A deterministic "skilled human" player. It drives a real InputState, so the title-screen demo,
// headless captures and sim tests show the game being played rather than an idle gun.
import { GROUND_Y, PIVOT, W, WEAPONS } from './config.js';
import type { Game } from './game.js';
import type { InputState, WeaponMode } from './types.js';

// Human limits: a re-aim delay, a finite mouse speed and an aim error. A perfect aimbot clears the
// sky so fast that the demo shows empty frames.
const REACTION = 0.42;
const MOUSE_SPEED = 820;
const AIM_ERROR = 34;
/** Seconds between weapon swaps. */
const SWITCH_COOLDOWN = 0.9;
/** Trigger discipline: fire for the first part of every burst cycle. */
const BURST_CYCLE = 1.6;
const BURST_FIRING = 1.05;

interface Target { x: number; y: number; vx: number; vy: number; score: number; }

/** Highest-scoring target offered since the last clear; the first one wins ties. Reused each tick. */
class Pick implements Target {
  found = false;
  x = 0; y = 0; vx = 0; vy = 0; score = 0;
  clear() { this.found = false; }
  offer(x: number, y: number, vx: number, vy: number, score: number) {
    if (this.found && score <= this.score) return;
    this.found = true;
    this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.score = score;
  }
}

const air = new Pick(), ground = new Pick();
let switchHold = 0, burst = 0, retarget = 0, errX = 0, errY = 0, seed = 1;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

export function resetAutopilot() { switchHold = 0; burst = 0; retarget = 0; errX = 0; errY = 0; seed = 1; }

function moveMouse(input: InputState, tx: number, ty: number, dt: number) {
  const dx = tx - input.mouse.x, dy = ty - input.mouse.y, d = Math.hypot(dx, dy), step = MOUSE_SPEED * dt;
  if (d <= step) { input.mouse.x = tx; input.mouse.y = ty; }
  else { input.mouse.x += dx / d * step; input.mouse.y += dy / d * step; }
}

function pickAirTargets(g: Game) {
  for (const p of g.enemyProjectiles) {
    // A person ignores harmless suppressive fire rather than wasting rounds on it.
    if (!p.alive || g.isSuppressive(p)) continue;
    air.offer(p.x, p.y, p.vx, p.vy, 200 - Math.hypot(p.x - PIVOT.x, p.y - PIVOT.y) * 0.2);
  }
  for (const a of g.aircraft) {
    if (!a.alive || a.state === 'dying' || a.x > W - 10 || a.x < 0) continue;
    air.offer(a.x, a.y, a.vx, a.vy, (a.kind === 'transport' ? 90 : a.kind === 'jet' ? 110 : 70) - a.x * 0.05);
  }
  for (const m of g.mines) if (m.alive) air.offer(m.x, m.y, m.vx, m.vy, 80);
}

function pickTroopersAndTanks(g: Game) {
  for (const t of g.troopers) {
    if (!t.alive || t.state === 'dead') continue;
    if (t.state === 'parachute' || t.state === 'falling') {
      if (t.y < GROUND_Y - 70) air.offer(t.x, t.y - 14, t.vx, t.vy, 60 - t.y * 0.04);
    } else {
      const urgency = t.state === 'charging' || t.state === 'climbing' || t.state === 'ledge' ? 120 : 40;
      ground.offer(t.x, t.y, t.vx, 0, urgency - t.x * 0.04);
    }
  }
  for (const t of g.tanks) {
    if (!t.alive || t.state === 'dead') continue;
    if (t.state === 'descending') air.offer(t.x, t.y - 20, t.vx, t.vy, 85);
    else ground.offer(t.x, t.y, t.vx, 0, t.state === 'aiming' ? 150 : 70);
  }
}

function chooseWeapon(current: WeaponMode): WeaponMode {
  if (ground.found && (!air.found || ground.score > air.score + 20)) return 'mortar';
  return air.found ? 'aa' : current;
}

function aimAndFire(g: Game, input: InputState, dt: number) {
  const heat = g.weapon === 'aa' ? g.aaHeat : g.mortarHeat;
  const onBeat = (burst % BURST_CYCLE) < BURST_FIRING;
  if (g.weapon === 'aa' && air.found) {
    const t = Math.hypot(air.x - PIVOT.x, air.y - PIVOT.y) / WEAPONS.aa.speed; // lead the target
    moveMouse(input, Math.max(0, Math.min(W, air.x + air.vx * t + errX)), Math.max(0, air.y + air.vy * t + errY), dt);
    input.fireHeld = onBeat && !heat.overheated && heat.value < 0.86;
  } else if (g.weapon === 'mortar' && ground.found) {
    const lead = ground.x + ground.vx * 0.9 + errX;
    moveMouse(input, Math.max(WEAPONS.mortar.minX, Math.min(WEAPONS.mortar.maxX, lead)), GROUND_Y - 30, dt);
    input.fireHeld = onBeat && !heat.overheated && heat.value < 0.7;
  } else {
    input.fireHeld = false;
    moveMouse(input, 600 + Math.sin(burst * 0.7) * 120, 200, dt); // idle sweep
  }
}

export function autopilot(g: Game, input: InputState, dt: number) {
  if (g.status !== 'active') { input.fireHeld = false; return; }
  air.clear(); ground.clear();
  pickAirTargets(g);
  pickTroopersAndTanks(g);
  const want = chooseWeapon(g.weapon);
  switchHold = Math.max(0, switchHold - dt);
  if (want !== g.weapon && switchHold <= 0) { g.toggleWeapon(); switchHold = SWITCH_COOLDOWN; }
  burst += dt; retarget -= dt;
  if (retarget <= 0) { retarget = REACTION; errX = (rand() - 0.5) * 2 * AIM_ERROR; errY = (rand() - 0.5) * 2 * AIM_ERROR; }
  aimAndFire(g, input, dt);
}
