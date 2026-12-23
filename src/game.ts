// The simulation's state and public face. Behaviour lives in ./sim/: each tick `update` runs the modules in a fixed
// order (the order and the rng call sequence are part of the game's determinism).
import { COLORS, FIXED_DT, GAMEPLAY_SEED, MISSION_SECONDS, SCHEDULE, SETPIECE } from './config.js';
import { clamp } from './collision.js';
import { Rng } from './rng.js';
import type {
  AAShell, MissionStats, Aircraft, AirMine, BanzaiGroup, Decal, EnemyProjectile, Explosion, FriendlyJet, GameEvent, HeatState, InputState,
  MortarShell, Particle, QueuedBlast, ReliefRocket, RibbonId, RuinPiece, SpawnEventState, Status, Tank, Trooper, WeaponMode
} from './types.js';
import { updateAircraft } from './sim/aircraft.js';
import { armoredPush, updateTanks } from './sim/armor.js';
import { updateBanzai } from './sim/banzai.js';
import { resolvePendingDamage, type DamageSource } from './sim/bunker.js';
import { hideTutorialUnderThreat, updatePhaseCaption, updateTutorials } from './sim/captions.js';
import { updateDefeat } from './sim/defeat.js';
import { deficit, enemies } from './sim/difficulty.js';
import { processSchedule, updateDirector } from './sim/director.js';
import { updateEffects } from './sim/effects.js';
import { updateEnemyProjectiles } from './sim/enemyFire.js';
import { updateTroopers } from './sim/infantry.js';
import { compact, deg, isAlive } from './sim/math.js';
import { updateMines } from './sim/mines.js';
import { updateAAShells, updateMortarShells } from './sim/playerShots.js';
import { isSuppressive, isTracer } from './sim/projectileKinds.js';
import { beginRelief, updateRelief } from './sim/relief.js';
import { loadRibbons } from './sim/ribbons.js';
import { newClock, newDirector, newFinale, newScratch } from './sim/state.js';
import { keepArmorWatch, keepTelegraph } from './sim/telegraphKeeper.js';
import { nextThreats } from './sim/threats.js';
import { mortarSolution, toggleWeapon, tryFire, updateAim, updateHeat } from './sim/weapons.js';

export type ThreatKind = 'jet' | 'missile' | 'rocket' | 'shell' | 'tank' | 'gunship' | 'banzai' | 'commando' | 'mine';

/** Seed of the cosmetic rng: visuals never disturb the gameplay sequence. */
const COSMETIC_SEED = 0xA17B0A;
/** A click shortly before the gun can fire still counts. */
const FIRE_BUFFER = 0.14;

const coldWeapon = (): HeatState => ({ value: 0, overheated: false, lock: 0, cooldown: 0 });
const emptyStats = (): MissionStats => ({ aircraftDowned: 0, troopersKilled: 0, tanksDestroyed: 0, missilesIntercepted: 0, shotsFired: 0, shotsHit: 0 });

export class Game {
  // Mission.
  elapsed = 0;
  /** Time held, for the debrief. Equals `elapsed` while the mission runs. */
  heldFor = 0;
  status: Status = 'active';
  /** Seconds since the status left 'active'. */
  statusTimer = 0;
  integrity = 3;
  spawnProtection = 1.2;
  damageGrace = 0;
  phaseIndex = 0;
  seed = GAMEPLAY_SEED;
  christmas = false;
  nextId = 1;
  rng = new Rng(GAMEPLAY_SEED);
  cosmeticRng = new Rng(COSMETIC_SEED);

  // Gun pit.
  weapon: WeaponMode = 'aa';
  aaHeat = coldWeapon();
  mortarHeat = coldWeapon();
  aimAngle = deg(30);
  aimDelta = 0;
  mortarTargetX = 520;
  /** 0 = AA station, 1 = mortar station (the gunner slides between them). */
  switchAnim = 0;
  aaRecoil = 0;
  mortarRecoil = 0;
  muzzleFlash = 0;
  fireBuffer = 0;
  lastInput: InputState = { mouse: { x: 520, y: 220 }, fireHeld: false, focused: true };
  initialMouse: { x: number; y: number } | null = null;

  // Entities.
  schedule: SpawnEventState[] = [];
  aircraft: Aircraft[] = [];
  troopers: Trooper[] = [];
  tanks: Tank[] = [];
  mines: AirMine[] = [];
  aaShells: AAShell[] = [];
  mortarShells: MortarShell[] = [];
  enemyProjectiles: EnemyProjectile[] = [];
  banzai: BanzaiGroup[] = [];
  explosions: Explosion[] = [];
  particles: Particle[] = [];
  decals: Decal[] = [];
  friendlies: FriendlyJet[] = [];
  rockets: ReliefRocket[] = [];
  /** Scripted blasts keyed on statusTimer (relief carpet run, defeat cascade). */
  blasts: QueuedBlast[] = [];
  /** Gun-pit wreckage thrown when the position is lost. */
  ruin: RuinPiece[] = [];
  events: GameEvent[] = [];
  pendingDamage: DamageSource[] = [];

  // Screen feedback.
  ventFlash = 0;
  hitMarker = 0;
  hitMarkerColor: string = COLORS.fireCore;
  shake = 0;
  shakePhase = 0;
  flash = 0;
  flashColor: string = COLORS.fireCore;
  hitStop = 0;
  damageVignette = 0;
  caption = '';
  captionSub = '';
  captionTimer = 0;
  captionsShown = new Set<string>();
  /** The caption showing is a tutorial (cleared the moment a telegraphed attack starts). */
  captionTutorial = false;
  /** The caption showing carries the mission (kill call-outs do not replace it). */
  captionMajor = false;
  hintElapsed = 0;
  hintReplay = false;
  hintAimed = false;
  hintFired = false;
  hintSwitched = false;

  // Debrief.
  reliefPhase = 0;
  reliefBannerAt = 0;
  stats = emptyStats();
  earnedRibbons: RibbonId[] = [];
  unlockedRibbons: Set<RibbonId>;
  didDominoOrCrush = false;
  hotSwapVents = 0;
  everOverheated = false;
  downedLoadedTransport = false;
  interceptedMissile = false;

  // Simulation bookkeeping (see sim/state.ts).
  clock = newClock();
  director = newDirector();
  finale = newFinale();
  scratch = newScratch();

  constructor(private readonly seedProvider?: () => number) {
    this.unlockedRibbons = loadRibbons();
    this.reset();
  }

  reset(seed?: number) {
    this.elapsed = 0; this.heldFor = 0; this.status = 'active'; this.statusTimer = 0; this.integrity = 3; this.spawnProtection = 1.2; this.damageGrace = 0;
    this.phaseIndex = 0; this.nextId = 1;
    this.seed = ((seed ?? this.seedProvider?.() ?? GAMEPLAY_SEED) >>> 0) || 1;
    this.rng = new Rng(this.seed); this.cosmeticRng = new Rng(COSMETIC_SEED);

    this.weapon = 'aa'; this.aaHeat = coldWeapon(); this.mortarHeat = coldWeapon();
    this.aimAngle = deg(30); this.aimDelta = 0; this.mortarTargetX = 520; this.switchAnim = 0;
    this.aaRecoil = 0; this.mortarRecoil = 0; this.muzzleFlash = 0; this.fireBuffer = 0; this.initialMouse = null;

    this.aircraft = []; this.troopers = []; this.tanks = []; this.mines = []; this.aaShells = []; this.mortarShells = []; this.enemyProjectiles = [];
    this.banzai = []; this.explosions = []; this.particles = []; this.decals = []; this.friendlies = []; this.rockets = [];
    this.blasts = []; this.ruin = []; this.events = []; this.pendingDamage = [];

    this.ventFlash = 0; this.hitMarker = 0; this.hitMarkerColor = COLORS.fireCore;
    this.shake = 0; this.shakePhase = 0; this.flash = 0; this.hitStop = 0; this.damageVignette = 0;
    this.caption = ''; this.captionSub = ''; this.captionTimer = 0; this.captionsShown = new Set(); this.captionTutorial = false; this.captionMajor = false;
    this.hintElapsed = 0; this.hintReplay = false; this.hintAimed = false; this.hintFired = false; this.hintSwitched = false;

    this.reliefPhase = 0; this.reliefBannerAt = 0; this.stats = emptyStats(); this.earnedRibbons = [];
    this.didDominoOrCrush = false; this.hotSwapVents = 0; this.everOverheated = false; this.downedLoadedTransport = false; this.interceptedMissile = false;

    this.clock = newClock(); this.director = newDirector(); this.finale = newFinale();
    const today = new Date(); this.christmas = today.getMonth() === 11 && today.getDate() >= 24 && today.getDate() <= 26;
    this.schedule = SCHEDULE.map(s => ({
      time: s.time, due: s.time + (s.exact ? 0 : this.rng.range(-1.5, 1.5)), kind: s.kind, drops: s.drops ?? 1,
      phaseEnd: s.phaseEnd, commando: s.commando ?? false, lane: s.lane, variant: s.variant ?? 'troop', done: false,
      count: s.count ?? 1, cargo: s.cargo ?? 1, caption: s.caption ?? '', captionSub: s.captionSub ?? '', force: s.force ?? false,
      ...(s.mines !== undefined ? { mines: s.mines } : {}), ...(s.wingDelay !== undefined ? { wingDelay: s.wingDelay } : {})
    })).sort((a, b) => a.due - b.due);
  }

  // ---- commands and queries -----------------------------------------------------

  consumeEvents() { const e = this.events; this.events = []; return e; }
  takeId() { return this.nextId++; }
  showHint() { this.hintReplay = true; this.hintElapsed = 0; }
  queueFire() { if (this.status === 'active') this.fireBuffer = FIRE_BUFFER; }
  toggleWeapon() { toggleWeapon(this); }
  canRestart() { return (this.status === 'lost' && this.statusTimer > 1.2) || (this.status === 'relief' && this.reliefPhase >= 3); }
  banzaiSize() { return enemies(this).banzaiSize; }
  mortarSolution(tx: number) { return mortarSolution(tx); }
  isSuppressive(p: EnemyProjectile) { return isSuppressive(p); }
  isTracer(p: EnemyProjectile) { return isTracer(p); }
  nextThreats() { return nextThreats(this); }
  /** Depth offset (px) of a tank's lane, already included in its y once landed. */
  tankDepth(t: Tank) { return t.depth; }

  // ---- tick ---------------------------------------------------------------------

  update(input: InputState, dt = FIXED_DT) {
    this.lastInput = input; this.scratch.tick++;
    this.decayTimers(dt);
    if (this.hitStop > 0) { this.holdFrame(dt); return; }
    updateAim(this, input, dt);
    if (this.status === 'lost') updateDefeat(this, dt);
    else if (this.status === 'relief') updateRelief(this, dt);
    else this.updateMission(input, dt);
  }

  private decayTimers(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 2.2); this.shakePhase += dt * 32;
    this.flash = Math.max(0, this.flash - dt * 4); this.damageVignette = Math.max(0, this.damageVignette - dt * 1.2);
    this.aaRecoil = Math.max(0, this.aaRecoil - dt * 11); this.mortarRecoil = Math.max(0, this.mortarRecoil - dt * 5); this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
    this.fireBuffer = Math.max(0, this.fireBuffer - dt);
    this.ventFlash = Math.max(0, this.ventFlash - dt * 2.8);
    this.hitMarker = Math.max(0, this.hitMarker - dt);
    this.switchAnim = clamp(this.switchAnim + (this.weapon === 'mortar' ? dt : -dt) * 9, 0, 1);
    if (this.captionTimer > 0) {
      this.captionTimer -= dt;
      if (this.captionTimer <= 0) { this.caption = ''; this.captionSub = ''; this.captionTutorial = false; }
    }
    this.hintElapsed += dt;
  }

  /** Hit-stop: the world freezes while effects creep on. */
  private holdFrame(dt: number) {
    this.hitStop -= dt;
    this.freezeInterpolation();
    updateEffects(this, dt * 0.25);
    compact(this.explosions, e => e.life > 0);
  }

  private updateMission(input: InputState, dt: number) {
    this.elapsed += dt; this.heldFor = this.elapsed;
    this.spawnProtection = Math.max(0, this.spawnProtection - dt); this.damageGrace = Math.max(0, this.damageGrace - dt);
    updatePhaseCaption(this);
    if (this.elapsed >= MISSION_SECONDS) { beginRelief(this); return; }

    if (deficit(this) >= 0) this.clock.aheadSince = -1;
    else if (this.clock.aheadSince < 0) this.clock.aheadSince = this.elapsed;
    updateHeat(this, input, dt);
    if ((input.fireHeld || this.fireBuffer > 0) && tryFire(this)) this.fireBuffer = 0;

    processSchedule(this);
    if (!this.director.armorPushed && this.elapsed >= SETPIECE.start) { this.director.armorPushed = true; armoredPush(this); }
    updateDirector(this, dt);

    updateAircraft(this, dt);
    updateTroopers(this, dt);
    updateTanks(this, dt);
    updateMines(this, dt);
    updateBanzai(this, dt);
    updateAAShells(this, dt, true);
    updateMortarShells(this, dt, true);
    updateEnemyProjectiles(this, dt);
    resolvePendingDamage(this);
    updateEffects(this, dt);
    this.cleanup();

    keepTelegraph(this, dt);
    keepArmorWatch(this);
    updateTutorials(this);
    hideTutorialUnderThreat(this);
  }

  private freezeInterpolation() {
    const lists = [this.aircraft, this.troopers, this.tanks, this.mines, this.aaShells, this.mortarShells, this.enemyProjectiles, this.friendlies, this.rockets];
    for (const list of lists) for (const e of list) { e.px = e.x; e.py = e.y; }
  }

  /** Drops dead entities, in place. */
  cleanup() {
    compact(this.aircraft, isAlive); compact(this.troopers, isAlive); compact(this.tanks, isAlive); compact(this.mines, isAlive);
    // Armor draws back to front (renderers iterate in array order).
    this.tanks.sort((a, b) => a.y - b.y || a.id - b.id);
    compact(this.aaShells, isAlive); compact(this.mortarShells, isAlive); compact(this.enemyProjectiles, isAlive);
    compact(this.explosions, e => e.life > 0); compact(this.particles, isAlive); compact(this.decals, d => d.life > 0);
    compact(this.banzai, b => !b.resolved); compact(this.friendlies, isAlive);
  }
}
