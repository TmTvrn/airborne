// The relief finale. Timeline (statusTimer):
//   0    the enemy breaks: armor falls back right, the staging area holds, falling wrecks blow apart in the air;
//   0.6  the enemy reserve moves up while a seven-ship wing crosses in a V, rocketing the near field and carpet-bombing
//        the knoll foot and cactus (its bombs only cripple armor);
//   W    once the near field is clear the second wave sweeps in (secondStrike.ts); the banner follows ROLL.banner later,
//        so the victory frame catches the bomb line mid-field; the last of the enemy goes up at finale.sweepEnd.
import { COLORS, GROUND_Y, MISSION_SECONDS, TANK_MIN_X, W, groundAt } from '../config.js';
import { clamp, lerp, norm, sweptHit } from '../collision.js';
import type { Game } from '../game.js';
import type { FriendlyJet, ReliefRocket, Trooper } from '../types.js';
import { updateAircraft } from './aircraft.js';
import { updateTanks } from './armor.js';
import { updateBlasts } from './blasts.js';
import { resolvePendingDamage } from './bunker.js';
import { showCaption } from './captions.js';
import { cutCanopy, damageAircraft, damageTank, killTrooper } from './damage.js';
import { addParticle, addTrauma, explode, updateEffects } from './effects.js';
import { updateEnemyProjectiles } from './enemyFire.js';
import { STAGING_X, updateTroopers } from './infantry.js';
import { compact, isAlive, pushTrail } from './math.js';
import { detonateAirMine, updateMines } from './mines.js';
import { strikeDamage } from './ordnance.js';
import { isTracer } from './projectileKinds.js';
import { updateAAShells, updateMortarShells } from './playerShots.js';
import { awardRibbons } from './ribbons.js';
import { BOMB_GRAVITY, ROLL, launchSecondStrike, releaseBombs, rollFront } from './secondStrike.js';
import { spawnReserveTank, spawnReserveTrooper } from './spawn.js';

/** Armor the relief finds on the field (a reserve rolls in to make it up) and its stand-offs at the right edge. */
const RESERVE_TANKS = 3, RESERVE_EDGE = 890, RESERVE_GAP = 98;
const RESERVE_SQUAD = 5;
const RESTART_AFTER = 14;
/** Carpet bombs are released this far (px) ahead of their mark. */
const BOMB_LEAD = 260;

export function beginRelief(g: Game) {
  g.elapsed = MISSION_SECONDS; g.status = 'relief'; g.statusTimer = 0; g.reliefPhase = 0; g.reliefBannerAt = 0;
  for (const s of g.schedule) s.done = true;
  showCaption(g, 'RELIEF INBOUND', 'Friendly strike wing on approach.', 2.4);
  // The gun is held: its damage smoke dies down instead of burning on into the victory.
  for (const p of g.particles) if ((p.kind === 'smoke' || p.kind === 'fire') && p.x < 240 && p.y > 300 && p.y < 420) p.life = Math.min(p.life, 0.35);
  for (const t of g.tanks) {
    if (!t.alive) continue;
    if (t.state === 'aiming' || t.state === 'recovery') t.state = 'driving';
    t.crawl = g.rng.range(38, 50); t.blocked = 0;
  }
}

export function updateRelief(g: Game, dt: number) {
  g.statusTimer += dt;
  // Hostile rounds already in the air still count for a moment.
  if (g.statusTimer < 0.5) { updateEnemyProjectiles(g, dt); if (resolvePendingDamage(g)) return; }
  else clearEnemyRounds(g);
  if (g.reliefPhase === 0 && g.statusTimer >= 0.6) {
    g.reliefPhase = 1;
    callReserve(g);
    launchStrikeWing(g);
  }
  // After the second wave, a celebratory pair keeps sweeping the sunset sky.
  if (g.reliefPhase >= 2 && g.friendlies.length === 0) launchFlyover(g);
  // Enemies keep moving (without firing) until struck; armor falls back to its stand-offs.
  assignStandOffs(g);
  updateAircraft(g, dt); updateTroopers(g, dt); updateTanks(g, dt); updateMines(g, dt);
  releaseBombs(g);
  for (const f of g.friendlies) if (f.alive) updateStrikeJet(g, f, dt);
  for (const r of g.rockets) if (r.alive) updateRocket(g, r, dt);
  compact(g.rockets, isAlive);
  updateBlasts(g);
  strikeTargets(g);
  strikeFlashes(g);
  embers(g, dt);
  updateAAShells(g, dt, false); updateMortarShells(g, dt, false);
  updateEffects(g, dt);
  g.cleanup();
  advanceTimeline(g);
  if (g.statusTimer > RESTART_AFTER) g.reset();
}

function clearEnemyRounds(g: Game) {
  for (const p of g.enemyProjectiles) if (p.alive) { p.alive = false; if (!isTracer(p)) explode(g, p.x, p.y, 0.4, 'air'); }
}

function advanceTimeline(g: Game) {
  const finale = g.finale;
  // The second wave comes once the sky and the near field are clear.
  if (g.reliefPhase === 1 && finale.waveTwoAt < 0 && g.statusTimer > 1.2 && (nearFieldClear(g) || g.statusTimer > 3.2)) {
    mopUpNearField(g);
    finale.waveTwoAt = g.statusTimer;
    launchSecondStrike(g);
  }
  if (g.reliefPhase === 1 && finale.waveTwoAt >= 0 && g.statusTimer >= finale.waveTwoAt + ROLL.banner) {
    awardRibbons(g);
    g.reliefPhase = 2; g.reliefBannerAt = g.statusTimer;
    g.events.push({ type: 'relief', x: W / 2, y: 150 }); g.flash = Math.max(g.flash, 0.5); g.flashColor = COLORS.relief;
  }
  if (g.reliefPhase === 2 && g.statusTimer - g.reliefBannerAt > 1.4) g.reliefPhase = 3;
  if (g.reliefPhase >= 2 && g.statusTimer > finale.sweepEnd) sweepSurvivors(g);
}

const nearFieldClear = (g: Game) =>
  g.mines.length === 0 && g.aircraft.every(a => a.state === 'dying') && g.troopers.every(t => t.x >= STAGING_X);

/** Anything that slipped past the first wave. */
function mopUpNearField(g: Game) {
  for (const a of g.aircraft) if (a.state !== 'dying') damageAircraft(g, a, 9);
  for (const t of g.troopers) if (t.x < STAGING_X) { explode(g, t.x, t.y, 0.7, 'ground', 0.5); killTrooper(g, t, 'blast'); }
  for (const m of g.mines) if (m.alive) detonateAirMine(g, m);
}

/** The last of the reserve goes up once the bomb line has crossed (men falling from burnt chutes are left to fall). */
function sweepSurvivors(g: Game) {
  for (const t of g.troopers) {
    if (!t.alive || t.state === 'hardFall') continue;
    if (t.state === 'parachute' || t.state === 'falling') { burnChute(g, t); continue; }
    explode(g, t.x, t.y, 0.7, 'ground', 0.4); killTrooper(g, t, 'blast');
  }
  for (const t of g.tanks) if (t.alive) damageTank(g, t, 9);
}

// ---- the enemy reserve -------------------------------------------------------

function callReserve(g: Game) {
  let onField = 0;
  for (const t of g.tanks) if (t.alive) onField++;
  for (let k = 0; k < RESERVE_TANKS - onField; k++) spawnReserveTank(g, k);
  assignStandOffs(g);
  // A reserve squad doubles in behind the armor if the rear of the staging area is thin.
  let rear = 0;
  for (const t of g.troopers) if (t.alive && t.x >= 780 && !t.commando) rear++;
  for (let i = 0; i < RESERVE_SQUAD - rear; i++) {
    spawnReserveTrooper(g, i, jitter => RESERVE_EDGE - RESERVE_GAP * (0.5 + (i % 2)) + (i >> 1) * 22 - 8 + jitter);
  }
}

/** Stand-offs one hull apart from the right edge, in the hulls' current order so none has to pass another. */
function assignStandOffs(g: Game) {
  g.tanks.filter(t => t.alive && t.state === 'driving').sort((a, b) => b.x - a.x).forEach((t, j) => {
    t.slotX = Math.max(TANK_MIN_X, RESERVE_EDGE - j * RESERVE_GAP + (((t.id * 37) % 13) - 6) * 2.2);
  });
}

// ---- first strike wing -------------------------------------------------------

/** A loose V of seven; six carry a carpet for the near field (the staging area is the second wave's). */
function launchStrikeWing(g: Game) {
  const carpet = [0, 1, 2, 3, 4, 5].map(j => [444 + j * 20, 444 + (j + 6) * 20]);
  const rng = g.cosmeticRng;
  for (let i = 0; i < 7; i++) {
    const k = i - 3, y = 150 + k * 24 + rng.range(-9, 9), x = -90 - Math.abs(k) * 58 + rng.range(-22, 22);
    const bombs = k === 0 ? [] : (carpet[i > 3 ? i - 1 : i] ?? []).map(b => b + rng.range(-10, 10));
    const vx = rng.range(540, 590), bank = rng.range(-0.05, 0.05);
    g.friendlies.push({ id: g.takeId(), x, y, px: x, py: y, vx, vy: -vx * Math.sin(bank) * 0.35, alive: true, fired: 0, bombs, bank, scale: rng.range(0.93, 1.07) });
  }
  g.events.push({ type: 'friendlyJet', x: 0, y: 150 });
}

const FLYOVER: ReadonlyArray<readonly [x: number, y: number, bank: number]> = [[-60, 96, 0.06], [-132, 128, -0.03]];
function launchFlyover(g: Game) {
  for (const [x, y, bank] of FLYOVER) g.friendlies.push({ id: g.takeId(), x, y, px: x, py: y, vx: 310, vy: -310 * Math.sin(bank) * 0.35, alive: true, fired: 99, bombs: [], bank, scale: bank > 0 ? 1.04 : 0.95 });
}

function updateStrikeJet(g: Game, f: FriendlyJet, dt: number) {
  f.px = f.x; f.py = f.y; f.x += f.vx * dt; f.y += f.vy * dt;
  contrail(g, f);
  if (g.reliefPhase === 1 && f.role === undefined && f.fired < 12) fireAtNearest(g, f);
  if (f.role === 'escort' && f.fired < 4 && f.x > 60 && f.x < 700 && g.cosmeticRng.next() < dt / 0.16) strafeStaging(g, f);
  dropCarpetBomb(g, f);
  if (f.x > W + 150) f.alive = false;
}

function contrail(g: Game, f: FriendlyJet) {
  const rng = g.cosmeticRng;
  if (rng.next() < 0.7) addParticle(g, f.x - 26, f.y + rng.range(-1, 1), 'spark', -f.vx * 0.45 + rng.range(-25, 25), rng.range(-4, 4), rng.range(0.1, 0.17), 1.1, 0, 'rgba(255,248,232,0.85)', true);
  if (rng.next() < 0.45) addParticle(g, f.x - 24, f.y, 'fire', rng.range(-50, -15), rng.range(-8, 8), 0.1, 2.6, 2, rng.next() < 0.4 ? COLORS.fireCore : COLORS.fire, true);
}

const isTargeted = (g: Game, id: number) => g.rockets.some(r => r.target === id);

/** Aimed from the jet's centre so as to arrive after `time` s; leaves the rail `offX`, `offY` from it. */
function launchRocket(g: Game, f: FriendlyJet, e: { id: number; x: number; y: number }, time: number, offX = 0, offY = 0) {
  const x = f.x + offX, y = f.y + offY;
  g.rockets.push({ id: g.takeId(), x, y, px: x, py: y, vx: (e.x - f.x) / time, vy: (e.y - f.y) / time, target: e.id, alive: true, trail: [] });
}

/** First wave: a rocket at the first unclaimed hostile just ahead (aircraft, then near infantry, then mines). */
function fireAtNearest(g: Game, f: FriendlyJet) {
  const inReach = (e: { id: number; x: number }) => !isTargeted(g, e.id) && e.x > f.x + 40 && e.x < f.x + 260;
  const target = g.aircraft.find(a => a.alive && a.state !== 'dying' && inReach(a))
    ?? g.troopers.find(t => t.alive && t.x < STAGING_X && inReach(t))
    ?? g.mines.find(m => m.alive && inReach(m));
  if (!target) return;
  launchRocket(g, f, target, 0.45);
  f.fired++;
}

/** Second-wave escorts ripple rockets into the staging area (infantry and chutes; the armor is the bomb line's). */
function strafeStaging(g: Game, f: FriendlyJet) {
  const aim = (t: Trooper) => Math.abs(t.x - f.x - 380);
  let best: Trooper | undefined;
  for (const t of g.troopers) {
    if (!t.alive || isTargeted(g, t.id) || t.state === 'hardFall' || t.x < f.x + 160 || t.x > f.x + 620) continue;
    if (!best || aim(t) < aim(best)) best = t;
  }
  if (!best) return;
  launchRocket(g, f, best, 0.55, 10, 4);
  f.fired++;
}

/** First-wave carpet bombs leave the rack ahead of their mark and arc down onto it. */
function dropCarpetBomb(g: Game, f: FriendlyJet) {
  const mark = f.bombs?.[0];
  if (mark === undefined || f.x < mark - BOMB_LEAD) return;
  f.bombs!.shift();
  const T = 0.8, vx = (mark - f.x) / T, vy = Math.max(-40, (GROUND_Y - f.y - 6 - 0.5 * BOMB_GRAVITY * T * T) / T);
  g.rockets.push({ id: g.takeId(), x: f.x, y: f.y + 6, px: f.x, py: f.y + 6, vx, vy, target: -1, alive: true, trail: [] });
}

// ---- rockets and bombs -------------------------------------------------------

function findTarget(g: Game, id: number) {
  const match = (e: { id: number; alive: boolean }) => e.id === id && e.alive;
  return g.aircraft.find(match) ?? g.troopers.find(match) ?? g.tanks.find(match) ?? g.mines.find(match);
}

/** `target` >= 0 homes on that entity; negative is a bomb falling under gravity (-2: second wave). */
function updateRocket(g: Game, r: ReliefRocket, dt: number) {
  const bomb = r.target < 0;
  const target = bomb ? undefined : findTarget(g, r.target);
  if (target) { const n = norm(target.x - r.x, target.y - r.y); r.vx = lerp(r.vx, n.x * 700, dt * 6); r.vy = lerp(r.vy, n.y * 700, dt * 6); }
  else if (bomb) r.vy += BOMB_GRAVITY * dt;
  r.px = r.x; r.py = r.y; r.x += r.vx * dt; r.y += r.vy * dt; pushTrail(r.trail, r.x, r.y, 10);
  rocketExhaust(g, r);
  const floor = r.ground ?? GROUND_Y;
  const hit = target ? sweptHit(r.px, r.py, r.x, r.y, target.px, target.py, target.x, target.y, 24) !== null : r.y >= floor - 0.01 || r.x > W + 40;
  if (!hit) return;
  r.alive = false;
  if (bomb) burstBomb(g, r);
  else explode(g, r.x, Math.min(r.y, GROUND_Y), 1, r.y > GROUND_Y - 30 ? 'ground' : 'air', 0.7);
  if (target) {
    if (target.kind === 'trooper') killTrooper(g, target, 'blast');
    else if (target.kind === 'tank') damageTank(g, target, 9);
    else if (target.kind === 'airMine') detonateAirMine(g, target);
    else damageAircraft(g, target, 9);
  }
  g.events.push({ type: 'impact', x: r.x, y: r.y, strength: 0.9 });
}

/** A falling bomb only glints off its fins; a rocket burns and sparks. */
function rocketExhaust(g: Game, r: ReliefRocket) {
  const rng = g.cosmeticRng;
  if (r.target < 0) {
    if (rng.next() < 0.3) addParticle(g, r.x, r.y, 'spark', -r.vx * 0.1 + rng.range(-20, 20), -r.vy * 0.1 + rng.range(-20, 20), rng.range(0.08, 0.14), 1.2, 0, '#FFF5CC', true);
    return;
  }
  addParticle(g, r.x, r.y, 'fire', -r.vx * 0.08 + rng.range(-16, 16), -r.vy * 0.08 + rng.range(-16, 16), rng.range(0.12, 0.2), rng.range(3, 4.5), 4, rng.next() < 0.4 ? COLORS.fireCore : COLORS.fire, true);
  if (rng.next() < 0.5) {
    addParticle(g, r.x, r.y, 'spark', -r.vx * 0.14 + rng.range(-38, 38), -r.vy * 0.14 + rng.range(-38, 38), rng.range(0.14, 0.28), 1.4, 0, rng.next() < 0.5 ? '#FFF5CC' : '#FFB84D', true);
  }
}

function burstBomb(g: Game, r: ReliefRocket) {
  const rng = g.cosmeticRng;
  const x = clamp(r.x, 0, W), y = r.ground !== undefined ? Math.min(r.ground, groundAt(x)) : groundAt(x);
  const blast = r.blast ?? (rng.next() < 0.5 ? 'big' : 'ground');
  explode(g, x, y, r.size ?? 1.25, blast, blast === 'big' ? 0.42 : 0.5);
  if (blast !== 'air') { strikeDamage(g, x, groundAt(x), r.target === -2); return; }
  // A cluster bomb pops open and its bomblets pepper the ground a beat later.
  for (let b = 0; b < 3; b++) {
    const bx = x + (b - 1) * rng.range(20, 30) + rng.range(-5, 5);
    g.blasts.push({ at: g.statusTimer + rng.range(0.12, 0.24), x: bx, y: groundAt(bx), size: rng.range(0.5, 0.68), kind: 'ground', particles: 0.3 });
  }
}

// ---- second-wave effects -----------------------------------------------------

/** Each hull goes up as the bomb line reaches it, and each chute still in the air catches fire. */
function strikeTargets(g: Game) {
  const finale = g.finale;
  if (!finale.targets.some(c => c.at <= g.statusTimer)) return;
  const due = finale.targets.filter(c => c.at <= g.statusTimer);
  finale.targets = finale.targets.filter(c => c.at > g.statusTimer);
  for (const c of due) {
    const tank = g.tanks.find(o => o.id === c.id && o.alive);
    if (tank) { damageTank(g, tank, 9); continue; }
    const t = g.troopers.find(o => o.id === c.id && o.alive);
    if (t) burnChute(g, t);
  }
}
/** The heavy beats: a screen-wide flash and a hard shake. */
function strikeFlashes(g: Game) {
  const flashes = g.finale.flashes;
  while (flashes.length && flashes[0]! <= g.statusTimer) {
    flashes.shift();
    g.flash = Math.max(g.flash, 0.9); g.flashColor = COLORS.fireCore; addTrauma(g, 0.85);
  }
}
/** Warm embers drifting up off the field the line has passed. */
function embers(g: Game, dt: number) {
  const { waveTwoAt } = g.finale, rng = g.cosmeticRng;
  if (waveTwoAt < 0 || g.statusTimer <= waveTwoAt + ROLL.from || rng.next() >= dt * 30) return;
  const front = rollFront(g);
  if (front > 450) addParticle(g, rng.range(430, front), GROUND_Y - rng.range(0, 8), 'fire', rng.range(-14, 14), rng.range(-90, -40), rng.range(0.7, 1.2), rng.range(2, 3.2), -1, rng.next() < 0.4 ? COLORS.fireCore : COLORS.fire, true);
}

/** The canopy bursts into flame and tears away; the man falls. */
function burnChute(g: Game, t: Trooper) {
  const y = t.y - 26, rng = g.cosmeticRng;
  explode(g, t.x, y, 0.5, 'air', 0.35);
  for (let i = 0; i < 5; i++) addParticle(g, t.x + rng.range(-10, 10), y + rng.range(-5, 5), 'fire', rng.range(-30, 30), rng.range(-50, 10), rng.range(0.3, 0.55), rng.range(4, 7), 6, i % 2 ? COLORS.fire : COLORS.fireCore, true, 20);
  if (t.state === 'parachute') cutCanopy(g, t);
  else { t.state = 'hardFall'; t.fallStartY = Math.min(t.fallStartY, t.y - 60); t.canopy = 0; }
  // The torn canopy goes down scorched.
  const rag = g.particles[g.particles.length - 1];
  if (rag && rag.kind === 'rag') rag.color = '#A2502E';
}
