// The relief's second wave: bombers whose sticks land in sequence left to right, a rolling line over the enemy.
import { FIXED_DT, groundAt } from '../config.js';
import { clamp } from '../collision.js';
import type { Game } from '../game.js';
import type { FriendlyJet } from '../types.js';

/**
 * The bomb line: impacts run from x0 at `from` s to x1 at `to` s after launch; the victory banner follows `banner` s
 * after launch, so the victory frame catches smoke on the left, fireballs mid-field and bombs still falling right.
 */
export const ROLL = { x0: 418, x1: 952, from: 1.25, to: 2.2, banner: 0.85 } as const;
/** Relief bombs fall under this gravity (px/s^2), so they arc down. */
export const BOMB_GRAVITY = 1050;
/** A bomber's bomb keeps about this share of its speed. */
const BOMB_CARRY = 0.82;
/** The wing is posed for the frame this long after the banner. */
const FRAME_AFTER_BANNER = 0.9;

/** [x, y at the victory frame, speed, bank (negative: nose down), scale, role] */
const WING: ReadonlyArray<readonly [number, number, number, number, number, 'bomber' | 'escort']> = [
  [650, 250, 430, -0.05, 1.04, 'bomber'], [775, 175, 490, -0.04, 0.95, 'bomber'], [905, 268, 560, -0.07, 1.12, 'bomber'],
  [232, 334, 520, -0.06, 1.17, 'escort'], [440, 212, 540, -0.04, 1.0, 'escort'], [1025, 212, 640, -0.03, 0.93, 'escort']
];

interface PlannedImpact { x: number; t: number; size: number; blast: 'ground' | 'big' | 'air'; gy: number; tank: number; }

/** statusTimer at which the bomb line reaches x. */
const rollAt = (g: Game, x: number) => g.finale.waveTwoAt + ROLL.from + clamp((x - ROLL.x0) / (ROLL.x1 - ROLL.x0), 0, 1) * (ROLL.to - ROLL.from);
/** Where the line's front is now. */
export const rollFront = (g: Game) => ROLL.x0 + clamp((g.statusTimer - g.finale.waveTwoAt - ROLL.from) / (ROLL.to - ROLL.from), 0, 1) * (ROLL.x1 - ROLL.x0);

export function launchSecondStrike(g: Game) {
  const finale = g.finale, start = finale.waveTwoAt;
  const bombers = launchWing(g);
  const impacts = planBombLine(g);
  aimAtHulls(g, impacts);
  addHeavyBeats(g, impacts, start + (ROLL.banner + FRAME_AFTER_BANNER));
  impacts.sort((a, b) => a.t - b.t);
  assignSticks(g, bombers, impacts);
  finale.bombs.sort((a, b) => a.at - b.at);
  finale.flashes.sort((a, b) => a - b);
  // Chutes still in the sky catch fire as the line passes under them.
  for (const t of g.troopers) if (t.alive && (t.state === 'parachute' || t.state === 'falling')) finale.targets.push({ id: t.id, at: clamp(rollAt(g, t.x) - 0.06, start + ROLL.from, start + ROLL.to) });
  finale.sweepEnd = start + ROLL.to + 0.08;
  queueCookOffs(g);
}

/** Ships launch off-screen left so each is where the victory frame wants it. Returns the bombers. */
function launchWing(g: Game) {
  const lead = ROLL.banner + FRAME_AFTER_BANNER;
  const bombers: FriendlyJet[] = [];
  for (const [xc, yc, vx, bank, scale, role] of WING) {
    const vy = -vx * Math.sin(bank) * 0.5, x = xc - vx * lead, y = yc - vy * lead;
    const f: FriendlyJet = { id: g.takeId(), x, y, px: x, py: y, vx, vy, alive: true, fired: role === 'bomber' ? 99 : 0, bombs: [], bank, scale, role };
    g.friendlies.push(f);
    if (role === 'bomber') bombers.push(f);
  }
  g.events.push({ type: 'friendlyJet', x: 0, y: 240 });
  return bombers;
}

/** Heavy bombs, cluster bombs bursting in the air and smaller bombs, well apart: never a stamped row. */
function planBombLine(g: Game) {
  const rng = g.cosmeticRng;
  const impacts: PlannedImpact[] = [];
  for (let x = ROLL.x0 + rng.range(0, 10), i = 0; x <= ROLL.x1; x += rng.range(40, 56), i++) {
    const gy = groundAt(x);
    const blast = (['big', 'air', 'ground'] as const)[i % 3]!;
    const size = blast === 'big' ? rng.range(1.35, 1.65) : blast === 'air' ? rng.range(0.6, 0.75) : rng.range(0.85, 1.1);
    impacts.push({ x, t: rollAt(g, x) + rng.range(-0.03, 0.03), size, blast, gy: blast === 'air' ? gy - rng.range(78, 132) : gy, tank: -1 });
  }
  return impacts;
}

/** Every hull gets a bomb of its own as the line reaches it; its eruption is the big blast. */
function aimAtHulls(g: Game, impacts: PlannedImpact[]) {
  for (const t of g.tanks) {
    if (!t.alive) continue;
    const x = clamp(t.slotX, t.x - 60, t.x + 60);
    for (let i = impacts.length - 1; i >= 0; i--) if (Math.abs(impacts[i]!.x - x) < 16) impacts.splice(i, 1);
    const at = rollAt(g, x);
    impacts.push({ x, t: at, size: 0.95, blast: 'ground', gy: groundAt(x), tank: t.id });
    g.finale.targets.push({ id: t.id, at: at + 0.02 });
  }
}

/** The biggest bomb lands just before the victory frame, a second heavy one a beat earlier. */
function addHeavyBeats(g: Game, impacts: PlannedImpact[], frameAt: number) {
  for (const [before, size] of [[0.07, 2.8], [0.2, 2.0]] as const) {
    const at = frameAt - before;
    let best: PlannedImpact | undefined;
    for (const im of impacts) if (im.tank < 0 && (!best || Math.abs(im.t - at) < Math.abs(best.t - at))) best = im;
    if (best && Math.abs(best.t - at) < 0.1) { best.t = at; best.size = Math.max(best.size, size); best.blast = 'big'; best.gy = groundAt(best.x); }
    g.finale.flashes.push(at);
  }
}

/** The release time at which this bomber drops `im` most naturally, or null if it cannot. */
function releasePoint(g: Game, f: FriendlyJet, im: PlannedImpact) {
  const start = g.finale.waveTwoAt;
  const yAt = (s: number) => f.y + f.vy * (s - start);
  let T = Math.sqrt(2 * Math.max(40, im.gy - yAt(im.t - 0.6)) / BOMB_GRAVITY);
  T = Math.sqrt(2 * Math.max(40, im.gy - yAt(im.t - T)) / BOMB_GRAVITY);
  const tau = im.t - T, xr = f.x + f.vx * (tau - start), carry = (im.x - xr) / (f.vx * T);
  return tau < start + 0.05 || xr < -6 || carry < 0.3 || carry > 1.6 ? null : { tau, carry };
}

/** Each impact goes to the bomber that drops it best (sticks shared out); one out of reach lands as a scripted blast. */
function assignSticks(g: Game, bombers: FriendlyJet[], impacts: PlannedImpact[]) {
  const sticks = new Map<number, number[]>();
  for (const im of impacts) {
    let best: FriendlyJet | undefined, bestScore = Infinity, bestTau = 0;
    for (const f of bombers) {
      const release = releasePoint(g, f, im);
      if (!release) continue;
      const own = sticks.get(f.id) ?? [];
      if (own.length >= 6 || own.some(u => Math.abs(u - release.tau) < 0.07)) continue;
      const score = Math.abs(release.carry - BOMB_CARRY) + own.length * 0.07;
      if (score < bestScore) { bestScore = score; best = f; bestTau = release.tau; }
    }
    if (best) {
      sticks.set(best.id, [...(sticks.get(best.id) ?? []), bestTau]);
      g.finale.bombs.push({ at: bestTau, jet: best.id, x: im.x, t: im.t, gy: im.gy, size: im.size, blast: im.blast, tank: im.tank });
    } else g.blasts.push({ at: im.t, x: im.x, y: im.gy, size: im.size, kind: im.blast, particles: 0.4 });
  }
}

/** Wreck cook-offs keep the field erupting after the line has passed. */
function queueCookOffs(g: Game) {
  const rng = g.cosmeticRng;
  const wrecks = g.decals.filter(d => d.kind === 'wreck' && d.x > 430);
  for (let i = 0; i < 9; i++) {
    const wreck = i < wrecks.length ? wrecks[i] : undefined;
    const x = wreck ? wreck.x : rng.range(500, 930);
    g.blasts.push({ at: g.finale.sweepEnd + 0.25 + i * 0.16 + rng.range(0, 0.06), x, y: groundAt(x), size: rng.range(0.9, 1.5), kind: i % 3 === 0 ? 'big' : 'ground', particles: 0.3 });
  }
}

/** Releases bombs now due, each with the velocity that lands it on its mark on time. A hull bomb re-aims at its hull. */
export function releaseBombs(g: Game) {
  const queue = g.finale.bombs;
  while (queue.length && queue[0]!.at <= g.statusTimer) {
    const q = queue.shift()!;
    const f = g.friendlies.find(o => o.id === q.jet && o.alive);
    if (!f) { g.blasts.push({ at: q.t, x: q.x, y: q.gy, size: q.size, kind: q.blast, particles: 0.4 }); continue; }
    // The bomb takes its first step this tick.
    const n = Math.max(2, Math.round((q.t - g.statusTimer) / FIXED_DT) + 1);
    const tank = q.tank >= 0 ? g.tanks.find(o => o.id === q.tank && o.alive) : undefined;
    const x = tank ? clamp(tank.x + tank.vx * n * FIXED_DT, Math.min(tank.x, tank.slotX), Math.max(tank.x, tank.slotX)) : q.x;
    const x0 = f.x + 4, y0 = f.y + 7, T = n * FIXED_DT;
    // Semi-implicit Euler: y_n = y0 + n dt vy + g dt^2 n (n + 1) / 2.
    const vx = (x - x0) / T, vy = (q.gy - y0 - BOMB_GRAVITY * FIXED_DT * FIXED_DT * n * (n + 1) / 2) / T;
    g.rockets.push({ id: g.takeId(), x: x0, y: y0, px: x0, py: y0, vx, vy, target: -2, alive: true, trail: [], size: q.size, blast: q.blast, ground: q.gy });
  }
}
