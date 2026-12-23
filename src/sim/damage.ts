// What the player's fire (and crashing wreckage) does to aircraft, armor and soldiers.
import { COLORS, GROUND_Y, UNITS, groundAt } from '../config.js';
import type { Game } from '../game.js';
import type { Aircraft, DebrisChunk, Tank, Trooper } from '../types.js';
import { callOut, showOnce } from './captions.js';
import { phaseOf } from './difficulty.js';
import { addBurst, addChunk, addDebris, addParticle, addWreck, explode, flakPuff, hitMarker } from './effects.js';
import { GUNSHIP_TELL } from './estimates.js';

/** Break-up pieces per airframe (size, shape): helicopters shed rotor blades, transports a prop, skin and wheels. */
const SHED_PIECES: Record<'transport' | 'jet' | 'gunship' | 'troop', ReadonlyArray<readonly [number, DebrisChunk]>> = {
  transport: [[9.5, 'panel'], [8, 'panel'], [7, 'blade'], [6, 'panel'], [3.6, 'wheel'], [3.4, 'wheel']],
  jet: [[7.5, 'panel'], [6, 'panel'], [5.5, 'panel']],
  gunship: [[8.5, 'blade'], [7.5, 'blade'], [6, 'panel'], [5.5, 'panel']],
  troop: [[8, 'blade'], [7, 'blade'], [5.5, 'panel']]
};

/** (hx, hy) is an AA round's hit point: it gets sparks and a small flak blast. */
export function damageAircraft(g: Game, a: Aircraft, dmg: number, hx?: number, hy?: number) {
  if (!a.alive || a.state === 'dying') return;
  a.hp -= dmg; a.hitFlash = 1; hitMarker(g, COLORS.warning); g.events.push({ type: 'vehicleHit', x: a.x, y: a.y });
  if (hx !== undefined && hy !== undefined) {
    addBurst(g, hx, hy, 'spark', 7, 210, COLORS.fireCore);
    addBurst(g, hx, hy, 'spark', 3, 150, '#FFFFFF');
    flakPuff(g, hx, hy, 0.9);
  } else addBurst(g, a.x, a.y, 'spark', 8, 170, COLORS.fireCore);
  flinch(g, a);
  if (a.hp <= 0) shootDown(g, a);
}

/** AA fire delays a gunship's salvo until its last half second. Early gunships flinch only once (`hold` counts). */
function flinch(g: Game, a: Aircraft) {
  if (a.hp <= 0 || a.kind !== 'helicopter' || a.variant !== 'gunship' || a.state !== 'dropTell' || a.dropTell <= 0.45) return;
  if (phaseOf(g) < 2 && (a.hold ?? 0) >= 1) return;
  a.dropTell = Math.min(GUNSHIP_TELL, a.dropTell + 0.45); a.hold = (a.hold ?? 0) + 1;
}

function shootDown(g: Game, a: Aircraft) {
  const rng = g.cosmeticRng;
  if (g.status === 'active') g.stats.aircraftDowned++;
  a.state = 'dying'; a.vy = a.kind === 'helicopter' ? -40 : a.kind === 'transport' ? -10 : 20; a.vx *= a.kind === 'jet' ? 0.85 : 0.6;
  if (a.kind === 'helicopter') a.salvoLeft = 0;
  a.burn = 0; a.smokeTimer = 0;
  // Airframes break apart in stages on the way down (heavier ones take longer).
  a.secondaries = a.kind === 'transport' ? 4 : a.kind === 'helicopter' && a.variant === 'gunship' ? 3 : 2;
  a.secondaryTimer = rng.range(0.18, 0.3);
  const big = a.kind === 'transport' ? 1.8 : a.kind === 'jet' ? 1.4 : 1.1;
  explode(g, a.x, a.y, big * 0.8, 'air'); g.events.push({ type: 'vehicleDestroyed', x: a.x, y: a.y, strength: big });
  // Right over the pit, and in the relief strike, it disintegrates in the air instead of falling as a hulk.
  if (g.status === 'relief') breakUp(g, a, big);
  else if (g.status === 'active' && a.x < 236 && a.y < 230) {
    a.alive = false; explode(g, a.x + rng.range(-12, 12), a.y + rng.range(-8, 8), big, 'air', 0.6);
  }
  // Hit-stop is saved for the big ones; routine helicopter kills flow straight through.
  const gunship = a.kind === 'helicopter' && a.variant === 'gunship';
  if (g.status === 'active' && (a.kind !== 'helicopter' || gunship)) g.hitStop = a.kind === 'transport' ? 0.07 : 0.045;
  if (a.kind === 'transport' && !a.cargoReleased) {
    if (g.status === 'active') g.downedLoadedTransport = true;
    showOnce(g, 'cargo', 'CARGO DESTROYED', 'The tank went down with its transport.', 1.6);
  }
  for (let i = 0; i < (a.kind === 'transport' ? 6 : 4); i++) addDebris(g, a.x, a.y, rng.range(-130, 130), rng.range(-190, -40), rng.range(0.8, 1.5), rng.range(2, 3.6), '#3A2A22', 'shard');
  const shed = a.kind === 'transport' ? SHED_PIECES.transport : a.kind === 'jet' ? SHED_PIECES.jet : a.variant === 'gunship' ? SHED_PIECES.gunship : SHED_PIECES.troop;
  for (const [size, chunk] of shed) addChunk(g, a.x + rng.range(-12, 12), a.y + rng.range(-6, 6), a.vx * 0.35 + rng.range(-150, 150), rng.range(-240, -70), size, chunk);
}

/** Blown apart in mid-air: two bursts, the airframe gone at once, its parts flung out burning. */
export function breakUp(g: Game, a: Aircraft, big: number) {
  if (!a.alive) return;
  a.alive = false;
  const span = a.kind === 'transport' ? 44 : 16, rng = g.cosmeticRng;
  explode(g, a.x + rng.range(-8, 8), a.y + rng.range(-6, 6), big * 1.1, 'air', 0.55);
  explode(g, a.x + rng.range(-span, span), a.y + rng.range(-10, 10), big * 0.6, 'air', 0.3);
  for (let i = 0; i < 3; i++) addChunk(g, a.x + rng.range(-span, span), a.y + rng.range(-6, 6), a.vx * 0.25 + rng.range(-170, 170), rng.range(-260, -60), rng.range(4.5, 7), i ? 'panel' : (a.kind === 'jet' ? 'panel' : 'blade'));
}

export function damageTank(g: Game, t: Tank, dmg: number) {
  if (!t.alive) return;
  // Until the relief's second wave, armor is only crippled: it is that wave's target.
  if (g.status === 'relief' && g.reliefPhase < 2) dmg = Math.min(dmg, t.hp - 1);
  t.hp -= dmg; t.hitFlash = 1; hitMarker(g, COLORS.warning); g.events.push({ type: 'vehicleHit', x: t.x, y: t.y });
  if (t.hp <= 0) destroyTank(g, t);
}

function destroyTank(g: Game, t: Tank) {
  const relief = g.status === 'relief';
  t.alive = false; t.state = 'dead';
  if (g.status === 'active') g.stats.tanksDestroyed++;
  explode(g, t.x, t.y - (relief ? 6 : 0), relief ? 2.3 : 1.8, 'big'); g.events.push({ type: 'vehicleDestroyed', x: t.x, y: t.y, strength: 2 });
  if (t.y > GROUND_Y - 40) addWreck(g, t.x, t.depth);
  if (g.status === 'active') g.hitStop = 0.06;
  popTurret(g, t);
  scatterHull(g, t);
}
/** The turret is thrown high, tumbles burning and bounces; its budget reserve means it always shows. */
function popTurret(g: Game, t: Tank) {
  const rng = g.cosmeticRng;
  const turret = addParticle(g, t.x + rng.range(-3, 3), t.y - 9, 'debris', t.vx * 0.3 + rng.range(-50, 50), -rng.range(340, 410), rng.range(2.0, 2.4), rng.range(7, 8), 0, '#3E3C2C', false, 24);
  if (turret) { turret.chunk = 'turret'; turret.spin = (rng.next() < 0.5 ? -1 : 1) * rng.range(3.5, 6.5); turret.angle = rng.range(-0.3, 0.3); turret.burning = true; }
}
/** Road wheels bounce away; track links, plates and fragments follow. */
function scatterHull(g: Game, t: Tank) {
  const rng = g.cosmeticRng;
  for (let i = 0; i < 2; i++) {
    const wheel = addParticle(g, t.x + (i ? 13 : -13), t.y + 6, 'debris', (i ? 1 : -1) * rng.range(80, 150), -rng.range(150, 230), rng.range(1.4, 1.9), rng.range(2.8, 3.4), 0, '#2A2622', false, 24);
    if (wheel) { wheel.chunk = 'wheel'; wheel.spin = (i ? 1 : -1) * rng.range(12, 16); }
  }
  for (let i = 0; i < 7; i++) {
    const chunk: DebrisChunk = i < 3 ? 'track' : i < 5 ? 'panel' : 'shard';
    addDebris(g, t.x + rng.range(-10, 10), t.y, rng.range(-140, 140), rng.range(-250, -70), rng.range(0.9, 1.6),
      chunk === 'track' ? rng.range(3.5, 5) : chunk === 'panel' ? rng.range(4, 5.5) : rng.range(2, 3), chunk === 'shard' ? '#2E2620' : i % 2 ? '#3B3A2C' : '#4A4632', chunk);
  }
}

export function killTrooper(g: Game, t: Trooper, how: 'shot' | 'blast' | 'splat' | 'crush', selfDestruct = false) {
  if (!t.alive) return;
  t.alive = false; t.state = 'dead';
  if (g.status === 'active' && !selfDestruct) g.stats.troopersKilled++;
  if (how === 'crush') {
    hitMarker(g, COLORS.critical);
    if (g.status === 'active') g.didDominoOrCrush = true;
  }
  if (t.officer && g.status === 'active') stunSquad(g, t);
  g.events.push({ type: 'trooperDown', x: t.x, y: t.y });
  // Crushed men are flattened and splats burst on impact; the shot and the blasted are thrown.
  if (how === 'shot' || how === 'blast') { if (!selfDestruct) throwBody(g, t, how === 'blast'); }
  else addBurst(g, t.x, t.y, 'debris', 4, 110, COLORS.infantryDark);
  if (t.canopy > 0.3 && how === 'shot') addParticle(g, t.x, t.y - 24, 'rag', g.cosmeticRng.range(-10, 10), -10, 1.6, 10, 0, COLORS.canopy);
}
/** The dead man goes down: knocked back off his feet by a round, flung and tumbling by a blast. */
function throwBody(g: Game, t: Trooper, blasted: boolean) {
  const rng = g.cosmeticRng;
  const vx = blasted ? rng.range(-130, 150) : t.vx * 0.5 + rng.range(20, 70), vy = blasted ? -rng.range(170, 290) : -rng.range(60, 130);
  const body = addDebris(g, t.x, t.y + UNITS.trooperH / 2, vx, vy, rng.range(1.5, 2), 4.5, COLORS.infantryDark, 'body');
  if (body) { body.spin = (rng.next() < 0.5 ? -1 : 1) * (blasted ? rng.range(7, 12) : rng.range(3, 5)); body.angle = 0; }
}
function stunSquad(g: Game, officer: Trooper) {
  for (const o of g.troopers) {
    if (o !== officer && o.alive && (o.state === 'rallied' || o.state === 'walking' || o.state === 'windup') && Math.abs(o.x - officer.x) <= 90) {
      o.state = 'stunned'; o.stateTimer = 0.85; o.vx = 0;
    }
  }
  callOut(g, 'OFFICER DOWN', 'His squad is stunned. Hit them now!', 1.3);
}

export function cutCanopy(g: Game, t: Trooper) {
  if (t.state !== 'parachute') return;
  t.state = 'hardFall'; t.fallStartY = t.y; t.vy = 40; t.canopy = 0;
  hitMarker(g, COLORS.fireCore);
  g.events.push({ type: 'canopyCut', x: t.x, y: t.y - 24 });
  addParticle(g, t.x, t.y - 26, 'rag', g.cosmeticRng.range(-20, 20), -30, 1.6, 10, 0, COLORS.canopy);
  if (groundAt(t.x) - t.y > UNITS.lethalFall) showOnce(g, 'cut', 'CHUTE CUT', 'High cuts are fatal. Low cuts stun.', 2);
}

export function cutTankCanopy(g: Game, t: Tank) {
  if (!t.canopy) return;
  t.canopy = false; t.fallStartY = t.y; t.state = 'hardFall'; t.vy = 30;
  hitMarker(g, COLORS.fireCore);
  g.events.push({ type: 'canopyCut', x: t.x, y: t.y - 36 });
  addParticle(g, t.x, t.y - 38, 'rag', g.cosmeticRng.range(-20, 20), -20, 1.8, 16, 0, COLORS.canopy);
}
