import {
  AIRSPACE, ARMOR_WATCH, BUNKER, BUNKER_RADIUS, COLORS, DIRECTOR, EGRESS, FIXED_DT, GAMEPLAY_SEED, GROUND_LANES, GROUND_Y, HOLD_CAPS, KEEPER, KNOLL_FOOT_X, LIMITS, MERCY_AFTER_HIT, MISSION_SECONDS,
  BANZAI_FORM, INFANTRY_GAP, MORTAR_ORIGIN, PHASE_TIME, PHASES, PIVOT, PRESSURE, RALLY_COL_GAP, RALLY_COLS, RALLY_LANE_DX, RALLY_X, RIBBONS, SCHEDULE, SETPIECE, SKY, SURGE, TANK_CROSS_GAP, TANK_LANE_SLOTS, TANK_LANES, TANK_MIN_X,
  TANK_SEPARATION, TANK_SLOTS, TRANSPORT_SCALE, UNITS, W, WEAPONS, groundAt
} from './config.js';
import { clamp, dist2, lerp, norm, sweptHit, turnToward } from './collision.js';
import { Rng } from './rng.js';
import type {
  AAShell, MissionStats, Aircraft, AirMine, BanzaiGroup, Decal, DebrisChunk, EnemyProjectile, Explosion, FriendlyJet, GameEvent, GunshipRocket, HeatState, Helicopter, InputState, Jet,
  MortarShell, Particle, QueuedBlast, ReliefRocket, RibbonId, RuinPiece, SpawnEventState, Status, Tank, Transport, Trooper, WeaponMode
} from './types.js';

const TAU = Math.PI * 2;
const deg = (v: number) => v * Math.PI / 180;
const RIBBON_STORAGE_KEY = 'airborne.ribbons.v1';
/** Captions that teach a mechanic. They never cover the screen while a telegraphed attack is in play. */
const TUTORIAL_CAPTIONS = new Set(['heat', 'transport', 'cut', 'ricochet', 'rally', 'hotswap', 'cargo']);
/** Gunship rocket speed and the commando's fall + ledge time after leaving the helicopter (attack-clock estimates). */
const ROCKET_SPEED = 212, TANK_SHELL_SPEED = 210, TANK_SHELL_GRAVITY = 70;
/**
 * An aimed gunship rocket drops off its rail nose-low (`angle` rad below its line to the pit) at `speed0` of full speed,
 * then its motor lights over `boost` s and it curves onto the pit at up to `turn` rad/s. It leaves the pod below the line
 * the gunner's fire is walking along, so a salvo is a visible pair of rockets in flight to be shot down, not a round that
 * dies on its own launch rail. `lag`: the extra seconds that adds to its flight.
 */
const ROCKET_DROP = { angle: 0.36, speed0: 0.55, boost: 0.4, turn: 1.1, lag: 0.16 } as const;
/**
 * Seconds after launch before AA fire can pick off an aimed gunship rocket or a jet's missile (see offTheRail): a missile
 * clears the jet's wake first, so its lock ring and line to the pit are always read in flight before it can be engaged.
 */
const RAIL_TIME = { rocket: 0.35, missile: 0.6 } as const;
/** Gunship salvo wind-up (nose down, pods lit) before the first rocket. */
const GUNSHIP_TELL = 1.4;
/** Minimum seconds between a ground assault's impact (banzai, commando) and any other attack's impact. */
const GROUND_ASSAULT_GAP = 4.2;
/**
 * After a hit the sandbags shrug off further damage for this long: covers a rippled gunship salvo, stragglers of
 * the same charge and the second half of a pincer, so one combined attack costs at most one sandbag.
 */
const DAMAGE_GRACE = MERCY_AFTER_HIT;
/**
 * Relief finale: infantry at or right of this x is the enemy's staging area. The first strike wing clears the sky
 * and the near field (knoll foot, cactus) and cripples the armor, which falls back toward the right edge with a
 * reserve rolling in; the staging area and the retreating armor are left for the second wave's rolling bomb line and
 * carpet, so the victory frame shows live armor and infantry being destroyed.
 */
const STAGING_X = 690;
/** Armor the relief finds on the field (a reserve rolls in to make it up), and the stand-offs at the right edge. */
const RESERVE_TANKS = 3, RESERVE_EDGE = 890, RESERVE_GAP = 98;
/**
 * The second strike's bomb line. The wing launches once the near field is clear and the victory banner follows
 * `banner` s later. Its bombs land in sequence left to right, from x0 at `from` s to x1 at `to` s after the launch, so
 * the victory frame (~0.9 s after the banner) catches a rolling line: smoke columns on the left, fireballs mid-field,
 * a fresh flash and shock ring at the front and bombs still falling onto the armor on the right.
 */
const ROLL = { x0: 418, x1: 952, from: 1.25, to: 2.2, banner: 0.85 } as const;
/** Second wave: a bomber's bomb keeps this share of its speed (it trails the jet a little as it falls). */
const BOMB_CARRY = 0.82;
/** Relief carpet bombs fall under this gravity (px/s^2), so they arc down instead of flying ruler-straight. */
const BOMB_GRAVITY = 1050;
/** Ruin pieces never come to rest left of this x (the HUD frame and the plate's edge vignette would clip them). */
const RUIN_MIN_X = 46;
/** Where the loader thrown forward out of the pit comes to rest on the slope (the overrun leaves him a gap). */
const CREW_REST_X = 332;
/** Height (px) of a transport's tail fin above its centre as drawn (1.15x sprite, per-airframe size and tilt included). */
const TRANSPORT_FIN = 44;
/** Machine-gun tracer speed (px/s) for strafing runs and door guns. */
const TRACER_SPEED = 720;
/** A settled ground scar's `life` while it is held on the field (renderers read it as an old, fully opaque mark). */
const SCAR_SETTLED = 8;

export type ThreatKind = 'jet' | 'missile' | 'rocket' | 'shell' | 'tank' | 'gunship' | 'banzai' | 'commando' | 'mine';

export class Game {
  elapsed = 0;
  status: Status = 'active';
  statusTimer = 0;
  integrity = 3;
  spawnProtection = 1.2;
  damageGrace = 0;
  weapon: WeaponMode = 'aa';
  aaHeat: HeatState = { value: 0, overheated: false, lock: 0, cooldown: 0 };
  mortarHeat: HeatState = { value: 0, overheated: false, lock: 0, cooldown: 0 };
  aimAngle = deg(30);
  aimDelta = 0;
  mortarTargetX = 520;
  switchAnim = 0;          // 0 = AA station, 1 = mortar station (gunner slides between)
  aaRecoil = 0;
  mortarRecoil = 0;
  muzzleFlash = 0;
  fireBuffer = 0;
  ventFlash = 0;
  hitMarker = 0;
  hitMarkerColor: string = COLORS.fireCore;
  nextId = 1;
  seed = GAMEPLAY_SEED;
  private readonly seedProvider: (() => number) | undefined;
  rng = new Rng(GAMEPLAY_SEED);
  fx = new Rng(0xA17B0A);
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
  events: GameEvent[] = [];
  hintElapsed = 0;
  hintReplay = false;
  hintAimed = false;
  hintFired = false;
  hintSwitched = false;
  caption = '';
  captionSub = '';
  captionTimer = 0;
  captionsShown = new Set<string>();
  phaseIndex = 0;
  shake = 0;
  shakePhase = 0;
  flash = 0;
  flashColor: string = COLORS.fireCore;
  hitStop = 0;
  damageVignette = 0;
  heldFor = 0;
  lastInput: InputState = { mouse: { x: 520, y: 220 }, fireHeld: false, focused: true };
  initialMouse: { x: number; y: number } | null = null;
  pendingDamage: Array<'missile' | 'tank' | 'banzai' | 'commando'> = [];
  reliefPhase = 0;
  reliefBannerAt = 0;
  christmas = false;
  didDominoOrCrush = false;
  hotSwapVents = 0;
  everOverheated = false;
  downedLoadedTransport = false;
  interceptedMissile = false;
  earnedRibbons: RibbonId[] = [];
  stats: MissionStats = Game.emptyStats();
  unlockedRibbons = new Set<RibbonId>();
  // Pressure director: reinforcement cadence and the shared "attack launch" clock that keeps
  // tank shots, gunship salvos, missiles and banzai charges arriving one readable beat at a time.
  directorTimer = 0;
  /** Countdown to the next squad marching in from the right edge (troops that landed beyond the field). */
  squadTimer = 0;
  threatReadyAt = 0;
  /** After a hit, no new attack may be timed to land before this mission time. */
  mercyUntil = 0;
  tankFireReadyAt = 0;
  banzaiReadyAt = 0;
  /** Mission time since which the position has been ahead of par (-1 while at or behind par). */
  aheadSince = -1;
  /** Mission time of the last sandbag lost (-1 before the first). */
  lastHitAt = -1;
  /** Scripted blasts keyed on statusTimer: the relief carpet run and the defeat cascade. */
  blasts: QueuedBlast[] = [];
  /** statusTimer by which the relief's bomb line has crossed the field (the last of the enemy reserve goes up then). */
  reliefSweepEnd = Infinity;
  /** Gun-pit wreckage thrown when the position is lost (AA barrel, mortar tube, gunner). Drawn by the bunker layer. */
  ruin: RuinPiece[] = [];
  /** Whether the caption currently shown is a tutorial (cleared the moment a telegraphed attack starts). */
  captionTutorial = false;
  /** Whether the caption currently shown carries the mission (see sayMajor). */
  private captionMajor = false;
  /** Seconds no telegraphed wind-up has been on screen (the telegraph keeper starts one past KEEPER.delay). */
  quietFor = 0;
  /** The set piece's armored push has rolled. */
  private pushed = false;
  /** Relief: hulls the second wave blows up and chutes it sets alight (entity id, statusTimer), and its screen-flash beats. */
  private reliefTargets: Array<{ id: number; at: number }> = [];
  private reliefFlashes: number[] = [];
  /** statusTimer at which the relief's second wave launched (-1 before). The banner follows ROLL.banner s later. */
  private wave2At = -1;
  /** Second-wave bomb releases still to come: from jet `jet` at statusTimer `at`, to burst at (x, gy) at statusTimer `t`. */
  private bombQueue: Array<{ at: number; jet: number; x: number; t: number; gy: number; size: number; blast: 'ground' | 'big' | 'air'; tank: number }> = [];
  private readonly impactBuf: number[] = [];
  /** Parallel to impactBuf: true when that pending attack is a ground assault answered by the mortar (banzai, commando). */
  private readonly impactGround: boolean[] = [];
  /** Indices (into impactBuf) of armor-watch wind-ups: they keep clear of other attacks by re-timing, so launches ignore them. */
  private readonly impactWatch: number[] = [];
  /** Pending attacks that occupy an attack slot (a commando still aboard its carrier only reserves its impact time). */
  private impactSlots = 0;
  /** Impact times held for set-piece jets not yet launched (see pendingImpacts). */
  private reservedImpacts = 0;
  /** Carrier whose own reservation is ignored while it checks whether it may drop its commando. */
  private checkingCarrier = -1;
  private puffCount = 0;
  private fireCount = 0;
  private readonly chunkSmoke: number[] = [];
  /** Simulation tick counter (caches per-tick queries such as the strafing window). */
  private tick = 0;
  private strafeTick = -1;
  private strafeOk = false;
  private idleTick = -1;
  private idle = false;

  static emptyStats(): MissionStats { return { aircraftDowned: 0, troopersKilled: 0, tanksDestroyed: 0, missilesIntercepted: 0, shotsFired: 0, shotsHit: 0 }; }

  constructor(seedProvider?: () => number) {
    this.seedProvider = seedProvider;
    this.unlockedRibbons = this.loadRibbons();
    this.reset();
  }

  private loadRibbons(): Set<RibbonId> {
    const out = new Set<RibbonId>();
    try {
      const raw = globalThis.localStorage?.getItem(RIBBON_STORAGE_KEY);
      if (!raw) return out;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return out;
      const valid = new Set<string>(RIBBONS.map(r => r.id));
      for (const id of parsed) if (typeof id === 'string' && valid.has(id)) out.add(id as RibbonId);
    } catch { /* storage unavailable or malformed */ }
    return out;
  }
  private saveRibbons() {
    try {
      globalThis.localStorage?.setItem(RIBBON_STORAGE_KEY, JSON.stringify([...this.unlockedRibbons]));
    } catch { /* storage unavailable */ }
  }

  reset(seed?: number) {
    this.elapsed = 0; this.status = 'active'; this.statusTimer = 0; this.integrity = 3; this.spawnProtection = 1.2; this.damageGrace = 0;
    this.weapon = 'aa'; this.aaHeat = { value: 0, overheated: false, lock: 0, cooldown: 0 }; this.mortarHeat = { value: 0, overheated: false, lock: 0, cooldown: 0 };
    this.aimAngle = deg(30); this.aimDelta = 0; this.mortarTargetX = 520; this.switchAnim = 0; this.aaRecoil = 0; this.mortarRecoil = 0; this.muzzleFlash = 0;
    this.fireBuffer = 0; this.ventFlash = 0; this.hitMarker = 0; this.hitMarkerColor = COLORS.fireCore;
    this.nextId = 1;
    const chosen = seed ?? (this.seedProvider ? this.seedProvider() : GAMEPLAY_SEED);
    this.seed = (chosen >>> 0) || 1;
    this.rng = new Rng(this.seed); this.fx = new Rng(0xA17B0A);
    this.aircraft = []; this.troopers = []; this.tanks = []; this.mines = []; this.aaShells = []; this.mortarShells = []; this.enemyProjectiles = [];
    this.banzai = []; this.explosions = []; this.particles = []; this.decals = []; this.friendlies = []; this.rockets = []; this.events = [];
    this.hintElapsed = 0; this.hintReplay = false; this.hintAimed = false; this.hintFired = false; this.hintSwitched = false;
    this.caption = ''; this.captionSub = ''; this.captionTimer = 0; this.captionsShown = new Set(); this.phaseIndex = 0; this.captionMajor = false;
    this.shake = 0; this.shakePhase = 0; this.flash = 0; this.hitStop = 0; this.damageVignette = 0; this.heldFor = 0;
    this.initialMouse = null; this.pendingDamage = []; this.reliefPhase = 0; this.reliefBannerAt = 0;
    this.didDominoOrCrush = false; this.hotSwapVents = 0; this.everOverheated = false;
    this.downedLoadedTransport = false; this.interceptedMissile = false; this.earnedRibbons = []; this.stats = Game.emptyStats();
    this.directorTimer = 0; this.squadTimer = 0; this.threatReadyAt = 0; this.mercyUntil = 0; this.tankFireReadyAt = 0; this.banzaiReadyAt = 0; this.aheadSince = -1; this.lastHitAt = -1; this.blasts = []; this.ruin = []; this.reliefSweepEnd = Infinity;
    this.captionTutorial = false; this.quietFor = 0; this.reliefTargets = []; this.reliefFlashes = []; this.pushed = false; this.wave2At = -1; this.bombQueue = [];
    const d = new Date(); this.christmas = d.getMonth() === 11 && d.getDate() >= 24 && d.getDate() <= 26;
    this.schedule = SCHEDULE.map(s => ({
      time: s.time, due: s.time + (s.exact ? 0 : this.rng.range(-1.5, 1.5)), kind: s.kind, drops: s.drops ?? 1,
      phaseEnd: s.phaseEnd, commando: s.commando ?? false, lane: s.lane, variant: s.variant ?? 'troop', done: false,
      count: s.count ?? 1, cargo: s.cargo ?? 1, caption: s.caption ?? '', captionSub: s.captionSub ?? '', force: s.force ?? false,
      ...(s.mines !== undefined ? { mines: s.mines } : {}), ...(s.wingDelay !== undefined ? { wingDelay: s.wingDelay } : {})
    })).sort((a, b) => a.due - b.due);
  }

  consumeEvents() { const e = this.events; this.events = []; return e; }
  showHint() { this.hintReplay = true; this.hintElapsed = 0; }
  queueFire() { if (this.status === 'active') this.fireBuffer = 0.14; }
  toggleWeapon() {
    if (this.status !== 'active') return;
    const out = this.weapon === 'aa' ? this.aaHeat : this.mortarHeat;
    const warn = this.weapon === 'aa' ? WEAPONS.aa.warn : WEAPONS.mortar.warn;
    if (!out.overheated && out.value >= warn) {
      out.value = Math.max(0, out.value - WEAPONS.hotSwapVent);
      this.hotSwapVents++;
      this.ventFlash = 1;
      this.events.push({ type: 'hotSwapVent', x: PIVOT.x, y: PIVOT.y });
      const ox = this.weapon === 'aa' ? PIVOT.x + 12 : MORTAR_ORIGIN.x + 8;
      const oy = this.weapon === 'aa' ? PIVOT.y - 6 : MORTAR_ORIGIN.y - 6;
      for (let i = 0; i < 8; i++) {
        this.addParticle(ox, oy, 'smoke', this.fx.range(-35, 35), this.fx.range(-85, -35), this.fx.range(0.4, 0.75), 3.5, 11, 'rgba(245,250,255,0.65)');
      }
    }
    this.weapon = this.weapon === 'aa' ? 'mortar' : 'aa'; this.hintSwitched = true;
  }
  canRestart() { return (this.status === 'lost' && this.statusTimer > 1.2) || (this.status === 'relief' && this.reliefPhase >= 3); }
  banzaiSize() { return this.elapsed < PHASE_TIME.airAlarm ? UNITS.banzaiSizeEarly : UNITS.banzaiSizeLate; }

  private triggerHitMarker(color: string) { this.hitMarker = 0.11; this.hitMarkerColor = color; }
  private addTrauma(amount: number) { this.shake = clamp(Math.max(this.shake, amount), 0, 1); }

  private freezeInterpolation() {
    for (const a of this.aircraft) { a.px = a.x; a.py = a.y; }
    for (const t of this.troopers) { t.px = t.x; t.py = t.y; }
    for (const t of this.tanks) { t.px = t.x; t.py = t.y; }
    for (const m of this.mines) { m.px = m.x; m.py = m.y; }
    for (const s of this.aaShells) { s.px = s.x; s.py = s.y; }
    for (const m of this.mortarShells) { m.px = m.x; m.py = m.y; }
    for (const p of this.enemyProjectiles) { p.px = p.x; p.py = p.y; }
    for (const f of this.friendlies) { f.px = f.x; f.py = f.y; }
    for (const r of this.rockets) { r.px = r.x; r.py = r.y; }
  }

  // ---------------------------------------------------------------------------
  update(input: InputState, dt = FIXED_DT) {
    this.lastInput = input; this.tick++;
    this.shake = Math.max(0, this.shake - dt * 2.2); this.shakePhase += dt * 32;
    this.flash = Math.max(0, this.flash - dt * 4); this.damageVignette = Math.max(0, this.damageVignette - dt * 1.2);
    this.aaRecoil = Math.max(0, this.aaRecoil - dt * 11); this.mortarRecoil = Math.max(0, this.mortarRecoil - dt * 5); this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
    this.fireBuffer = Math.max(0, this.fireBuffer - dt);
    this.ventFlash = Math.max(0, this.ventFlash - dt * 2.8);
    this.hitMarker = Math.max(0, this.hitMarker - dt);
    this.switchAnim = clamp(this.switchAnim + (this.weapon === 'mortar' ? dt : -dt) * 9, 0, 1);
    if (this.captionTimer > 0) { this.captionTimer -= dt; if (this.captionTimer <= 0) { this.caption = ''; this.captionSub = ''; this.captionTutorial = false; } }
    this.hintElapsed += dt;
    if (this.hitStop > 0) { this.hitStop -= dt; this.freezeInterpolation(); this.updateCosmetics(dt * 0.25); this.explosions = this.explosions.filter(e => e.life > 0); return; }

    if (!this.initialMouse) this.initialMouse = { ...input.mouse };
    else if (Math.abs(input.mouse.x - this.initialMouse.x) + Math.abs(input.mouse.y - this.initialMouse.y) > 6) this.hintAimed = true;
    const prevAim = this.aimAngle;
    const dx = input.mouse.x - PIVOT.x, dy = PIVOT.y - input.mouse.y;
    const raw = dx < 0 && dy < 0 ? deg(WEAPONS.aa.maxDeg) : Math.atan2(dy, dx);
    const target = clamp(raw, deg(WEAPONS.aa.minDeg), deg(WEAPONS.aa.maxDeg));
    this.aimAngle = turnToward(this.aimAngle, target, deg(WEAPONS.aa.turretDegPerSec) * dt);
    this.aimDelta = this.status === 'active' && this.weapon === 'aa' ? this.aimAngle - prevAim : 0;
    this.mortarTargetX = clamp(input.mouse.x, WEAPONS.mortar.minX, WEAPONS.mortar.maxX);

    if (this.status === 'lost') {
      this.statusTimer += dt; this.updateAircraft(dt); this.updateTroopers(dt); this.updateTanks(dt); this.updateMines(dt);
      this.updatePlayerProjectiles(dt, false); this.updateEnemyProjectiles(dt);
      this.updateBlasts();
      this.updateLossFire(dt);
      this.updateRuin(dt);
      this.updateCosmetics(dt); this.cleanup();
      if (this.statusTimer > 6) this.reset();
      return;
    }
    if (this.status === 'relief') { this.updateRelief(dt); return; }

    this.elapsed += dt; this.heldFor = this.elapsed;
    this.spawnProtection = Math.max(0, this.spawnProtection - dt); this.damageGrace = Math.max(0, this.damageGrace - dt);
    this.updatePhaseCaption();
    if (this.elapsed >= MISSION_SECONDS) { this.beginRelief(); return; }

    if (this.deficit() >= 0) this.aheadSince = -1;
    else if (this.aheadSince < 0) this.aheadSince = this.elapsed;
    this.updateHeat(input, dt);
    if ((input.fireHeld || this.fireBuffer > 0) && this.tryFire()) this.fireBuffer = 0;
    this.processSchedule();
    this.armoredPush();
    this.updateDirector(dt);
    this.updateAircraft(dt);
    this.updateTroopers(dt);
    this.updateTanks(dt);
    this.updateMines(dt);
    this.updateBanzai(dt);
    this.updatePlayerProjectiles(dt, true);
    this.updateEnemyProjectiles(dt);
    this.resolvePendingDamage();
    this.updateCosmetics(dt);
    this.cleanup();
    this.keepTelegraph(dt);
    this.keepArmorWatch();
    this.contextCaptions();
    // A tutorial caption never sits over a live wind-up: the telegraph is the message.
    if (this.captionTutorial && this.captionTimer > 0 && this.telegraphActive()) { this.caption = ''; this.captionSub = ''; this.captionTimer = 0; this.captionTutorial = false; }
  }

  private say(caption: string, sub = '', time = 2.2) { this.caption = caption; this.captionSub = sub; this.captionTimer = time; this.captionTutorial = false; this.captionMajor = false; }
  /** A caption that carries the mission (phase, countdown, set piece, a hit on the pit): small kill call-outs never cut it short. */
  private sayMajor(caption: string, sub = '', time = 2.2) { this.say(caption, sub, time); this.captionMajor = true; }
  /** A kill call-out (DOMINO CUT, CRUSHED, HARD LANDING ...): shown unless a mission caption is still up. */
  private sayMinor(caption: string, sub = '', time = 1.2) { if (this.captionMajor && this.captionTimer > 0.5) return; this.say(caption, sub, time); }
  private sayOnce(key: string, caption: string, sub = '', time = 2.2) {
    if (this.captionsShown.has(key)) return;
    const tutorial = TUTORIAL_CAPTIONS.has(key);
    // Tutorials wait for a quiet moment (they are not marked shown, so they still get their turn).
    if (tutorial && this.telegraphActive()) return;
    this.captionsShown.add(key);
    // Teaching captions belong to the first phases; late in the mission they would only cover the sky.
    if (this.elapsed >= PHASE_TIME.combinedArms && !key.startsWith('cd')) return;
    this.say(caption, sub, time);
    this.captionTutorial = tutorial; this.captionMajor = key.startsWith('cd');
  }
  /** No telegraphed attack on the field this tick (cached per tick). */
  private telegraphIdle() {
    if (this.idleTick !== this.tick) { this.idleTick = this.tick; this.idle = !this.telegraphActive(); }
    return this.idle;
  }
  /** A threat with a visible wind-up is on screen (same test as the pacing telemetry, plus armed jets on approach). */
  telegraphActive() {
    for (const t of this.tanks) if (t.alive && t.state === 'aiming') return true;
    for (const a of this.aircraft) if (a.alive && a.kind === 'jet' && a.state === 'flying' && !a.fired) return true;
    for (const p of this.enemyProjectiles) if (p.alive && !this.isSuppressive(p)) return true;
    for (const b of this.banzai) if (!b.resolved) return true;
    for (const t of this.troopers) if (t.alive && t.commando && t.state === 'ledge') return true;
    for (const m of this.mines) if (m.alive) return true;
    return false;
  }

  private updatePhaseCaption() {
    let idx = 0; for (let i = 0; i < PHASES.length; i++) if (this.elapsed >= PHASES[i]!.start) idx = i;
    if (idx !== this.phaseIndex || (idx === 0 && !this.captionsShown.has('phase0'))) {
      this.phaseIndex = idx;
      if (idx === 0) this.captionsShown.add('phase0');
      const subs = ['Hold the ridge. Relief in six minutes.', 'Transports and gunships inbound.', 'Enemy jets and air-mines in the sky.', 'Armor, commandos, and air strikes.', 'Everything they have left.'];
      if (this.elapsed > 0.5 || idx === 0) this.sayMajor(PHASES[idx]!.name, subs[idx] ?? '', 2.6);
    }
    if (this.elapsed >= 350) this.sayOnce('cd10', '10 SECONDS', "Final push—don't give an inch!", 2.2);
    else if (this.elapsed >= 330) this.sayOnce('cd30', '30 SECONDS', 'Relief wing inbound—hold the ridge!', 2.2);
  }

  private updateHeat(input: InputState, dt: number) {
    const aa = this.aaHeat, mo = this.mortarHeat;
    aa.cooldown = Math.max(0, aa.cooldown - dt); mo.cooldown = Math.max(0, mo.cooldown - dt);
    aa.lock = Math.max(0, aa.lock - dt); mo.lock = Math.max(0, mo.lock - dt);
    const aaCool = input.fireHeld && this.weapon === 'aa' ? WEAPONS.aa.coolHeld : WEAPONS.aa.coolIdle;
    // The stowed weapon cools faster: rewards juggling.
    aa.value = Math.max(0, aa.value - aaCool * (this.weapon === 'mortar' ? WEAPONS.stowedCoolMult : 1) * dt);
    mo.value = Math.max(0, mo.value - WEAPONS.mortar.cool * (this.weapon === 'aa' ? WEAPONS.stowedCoolMult : 1) * dt);
    if (aa.overheated && aa.lock <= 0 && aa.value <= WEAPONS.aa.resumeHeat) { aa.overheated = false; this.events.push({ type: 'vented', x: PIVOT.x, y: PIVOT.y }); }
    if (mo.overheated && mo.lock <= 0 && mo.value <= WEAPONS.mortar.resumeHeat) { mo.overheated = false; this.events.push({ type: 'vented', x: PIVOT.x, y: PIVOT.y }); }
    const hot = this.weapon === 'aa' ? aa : mo;
    if (hot.overheated && this.fx.next() < dt * 14) this.addParticle(PIVOT.x + 10, PIVOT.y - 10, 'smoke', this.fx.range(-15, 15), this.fx.range(-60, -30), 0.9, 4, 10, 'rgba(235,235,235,0.6)');
  }

  muzzlePos() { const a = this.aimAngle, r = WEAPONS.aa.muzzle - this.aaRecoil * 5; return { x: PIVOT.x + Math.cos(a) * r, y: PIVOT.y - Math.sin(a) * r }; }

  mortarSolution(tx: number) {
    const x0 = MORTAR_ORIGIN.x, y0 = MORTAR_ORIGIN.y, gy = groundAt(tx);
    const k = clamp((tx - WEAPONS.mortar.minX) / (WEAPONS.mortar.maxX - WEAPONS.mortar.minX), 0, 1);
    const t = lerp(WEAPONS.mortar.minT, WEAPONS.mortar.maxT, k);
    const vx = (tx - x0) / t, vy = (gy - y0 - 0.5 * WEAPONS.mortar.gravity * t * t) / t;
    return { x0, y0, vx, vy, t };
  }

  private tryFire(): boolean {
    if (this.status !== 'active' || (this.switchAnim > 0.05 && this.switchAnim < 0.95)) return false;
    if (this.weapon === 'aa') {
      const h = this.aaHeat;
      if (h.cooldown > 0 || h.overheated || this.aaShells.length >= LIMITS.aaShells) return false;
      const a = this.aimAngle, m = this.muzzlePos();
      const vx = Math.cos(a) * WEAPONS.aa.speed, vy = -Math.sin(a) * WEAPONS.aa.speed;
      const heading = -a;
      this.aaShells.push({ id: this.id(), kind: 'aa', x: m.x, y: m.y, px: m.x, py: m.y, vx, vy, alive: true, life: WEAPONS.aa.life, angle: heading, initialAngle: heading, turnRate: 0, radius: WEAPONS.aa.radius, trail: [{ x: m.x, y: m.y }] });
      h.cooldown = WEAPONS.aa.interval; h.value = Math.min(1.08, h.value + WEAPONS.aa.heatPerShot);
      this.aaRecoil = 1; this.muzzleFlash = 0.09; this.stats.shotsFired++;
      this.events.push({ type: 'aaShot', x: m.x, y: m.y, strength: h.value }); this.hintFired = true;
      for (let i = 0; i < 2; i++) {
        this.addParticle(
          PIVOT.x - 4 + this.fx.range(-2, 2), PIVOT.y + 1 + i * 2, 'brass',
          this.fx.range(-85, -32), this.fx.range(-145, -80), this.fx.range(0.85, 1.2),
          this.fx.range(1.7, 2.2), 0, i === 0 ? '#F2CC66' : '#DFB248'
        );
      }
      this.addParticle(m.x, m.y, 'spark', Math.cos(a) * this.fx.range(160, 260) + this.fx.range(-40, 40), -Math.sin(a) * this.fx.range(160, 260) + this.fx.range(-40, 40), 0.12, 1.6, 0, '#FFF5CC', true);
      if (h.value >= 1) { h.overheated = true; this.everOverheated = true; h.lock = WEAPONS.aa.lockMin; this.events.push({ type: 'overheat', x: PIVOT.x, y: PIVOT.y }); this.addTrauma(0.18); this.sayOnce('heat', 'GUN OVERHEATED', 'Ease off, or swap to the mortar.', 2); }
      return true;
    } else {
      const h = this.mortarHeat;
      if (h.cooldown > 0 || h.overheated || this.mortarShells.length >= LIMITS.mortarShells) return false;
      const s = this.mortarSolution(this.mortarTargetX);
      this.mortarShells.push({ id: this.id(), kind: 'mortar', x: s.x0, y: s.y0, px: s.x0, py: s.y0, vx: s.vx, vy: s.vy, alive: true, radius: WEAPONS.mortar.radius, whistled: false, trail: [] });
      h.cooldown = WEAPONS.mortar.interval; h.value = Math.min(1.08, h.value + WEAPONS.mortar.heatPerShot);
      this.mortarRecoil = 1; this.addTrauma(0.22); this.stats.shotsFired++;
      this.events.push({ type: 'mortarShot', x: s.x0, y: s.y0 }); this.hintFired = true;
      const mAng = Math.atan2(s.vy, s.vx), cosM = Math.cos(mAng), sinM = Math.sin(mAng);
      const tipX = MORTAR_ORIGIN.x + cosM * 22, tipY = MORTAR_ORIGIN.y + sinM * 22;
      this.addParticle(tipX, tipY, 'fire', cosM * 30, sinM * 30, 0.16, 8, 18, COLORS.fireCore, true);
      for (let i = 0; i < 10; i++) {
        const ringAng = (i / 10) * TAU + this.fx.range(-0.15, 0.15);
        const perp = Math.cos(ringAng), radial = Math.sin(ringAng);
        const rvx = cosM * (36 + radial * 18) - sinM * (perp * 55);
        const rvy = sinM * (36 + radial * 18) + cosM * (perp * 55);
        this.addParticle(tipX, tipY, i % 3 === 0 ? 'dust' : 'smoke', rvx, rvy, this.fx.range(0.45, 0.95), this.fx.range(3.5, 5.5), 14, i % 3 === 0 ? 'rgba(224,190,145,0.6)' : 'rgba(235,228,242,0.62)');
      }
      for (let i = 0; i < 4; i++) {
        this.addParticle(tipX, tipY, 'spark', cosM * this.fx.range(90, 180) + this.fx.range(-35, 35), sinM * this.fx.range(90, 180) + this.fx.range(-35, 35), this.fx.range(0.18, 0.32), 1.6, 0, '#FFF5CC', true);
      }
      if (h.value >= 1) { h.overheated = true; this.everOverheated = true; h.lock = WEAPONS.mortar.lockMin; this.events.push({ type: 'overheat', x: PIVOT.x, y: PIVOT.y }); }
      return true;
    }
  }

  // ---- spawning ---------------------------------------------------------------
  /** Phase index for a mission time (does not rely on phaseIndex, which lags a frame after a QA jump). */
  phaseAt(t = this.elapsed) { let idx = 0; for (let i = 0; i < PHASES.length; i++) if (t >= PHASES[i]!.start) idx = i; return idx; }
  /** The final crescendo is on (the last half-minute of HOLD THE LINE, see SURGE). */
  surging() { return this.status === 'active' && this.elapsed >= SURGE.start; }
  private tune() { return DIRECTOR[this.surging() ? DIRECTOR.length - 1 : this.phaseAt()]!; }
  /** The COMBINED ARMS set piece is on (see SETPIECE). */
  setPiece() { return this.status === 'active' && this.elapsed >= SETPIECE.start && this.elapsed < SETPIECE.end; }
  /** Live cap for a class of unit: LIMITS, raised during the set piece and the final crescendo. */
  private limit(kind: 'helicopters' | 'transports' | 'jets' | 'infantry' | 'tracers') {
    return this.surging() ? SURGE[kind] : this.setPiece() ? SETPIECE[kind] : this.status === 'active' && this.phaseAt() >= 4 ? HOLD_CAPS[kind] : LIMITS[kind];
  }
  /** 0..1: progress through the current phase (the director's floor and ceiling climb with it). */
  private phaseRamp() {
    const p = this.phaseAt(), start = PHASES[p]!.start, end = PHASES[p + 1]?.start ?? MISSION_SECONDS;
    return clamp((this.elapsed - start) / (end - start), 0, 1);
  }
  /** On-screen ceiling now: it climbs through each phase (DIRECTOR cap -> capEnd) and jumps for the set piece. */
  private capNow() {
    if (this.setPiece()) return SETPIECE.cap;
    const t = this.tune(); return Math.round(lerp(t.cap, t.capEnd, this.phaseRamp()));
  }
  /** Live hostiles the director tops the field up to now (DIRECTOR floor -> floorEnd through the phase). */
  private floorNow() {
    if (this.setPiece()) return SETPIECE.floor;
    const t = this.tune(); return Math.round(lerp(t.floor, t.floorEnd, this.phaseRamp()));
  }

  private processSchedule() {
    for (const s of this.schedule) {
      if (s.done || s.due > this.elapsed) continue;
      if (this.atCap(s.kind)) { s.due += 0.5; if (s.due >= s.phaseEnd) s.done = true; continue; }
      // Troop formations hold back while the field is at the phase's ceiling: the curve climbs phase by
      // phase instead of saturating early (exact set pieces always launch; their drops are still gated).
      if (s.kind === 'helicopter' && s.variant === 'troop' && !s.commando && !s.caption && s.due !== s.time && this.fieldCount() >= this.capNow()) {
        s.due += 0.5; if (s.due >= s.phaseEnd) s.done = true; continue;
      }
      // Jets are the fastest threat: they only enter when their missile can land in a free impact slot.
      if (s.kind === 'jet' && !s.force && !this.canLaunch(this.jetSpawnLead())) { s.due += 0.25; if (s.due >= s.phaseEnd) s.done = true; continue; }
      if (s.kind === 'helicopter') this.spawnHeliFormation(s.count, s.drops, s.commando, s.lane, s.variant);
      else if (s.kind === 'transport') this.spawnTransport(s.cargo, s.mines);
      else this.spawnJetFlight(s.count, s.wingDelay);
      if (s.caption) this.sayMajor(s.caption, s.captionSub, 2.4);
      s.done = true;
    }
    // Dead-air compression: a clean sky pulls the next wave forward (clock unchanged),
    // without pulling a wave from a future phase before that phase begins.
    const busy = this.aircraft.length + this.troopers.filter(t => t.state !== 'rallied').length + this.tanks.length + this.mines.length + this.enemyProjectiles.length;
    if (busy === 0) {
      let next: SpawnEventState | undefined;
      for (const s of this.schedule) if (!s.done && (!next || s.due < next.due)) next = s;
      const floor = this.elapsed < PHASE_TIME.heavyDrop ? 1.8 : 1.4;
      const nextPhaseStart = PHASES[this.phaseIndex + 1]?.start ?? MISSION_SECONDS;
      if (next && next.time < nextPhaseStart && next.due - this.elapsed > floor) {
        next.due = Math.max(this.elapsed + floor, next.time - 6);
      }
    }
  }
  private atCap(kind: 'helicopter' | 'transport' | 'jet') {
    return this.liveOf(kind) >= this.limit(kind === 'helicopter' ? 'helicopters' : kind === 'transport' ? 'transports' : 'jets');
  }
  private liveOf(kind: 'helicopter' | 'transport' | 'jet') {
    let n = 0; for (const a of this.aircraft) if (a.alive && a.kind === kind && a.state !== 'dying') n++;
    return n;
  }
  /** Everything hostile on the field, burning wrecks and chutes included (the pacing telemetry's count). */
  fieldCount() { return this.aircraft.length + this.troopers.length + this.tanks.length + this.mines.length; }
  /** Hostiles the player can see and must answer (falling wrecks and jets still off-screen excluded). */
  liveHostiles() {
    let n = 0;
    for (const a of this.aircraft) if (a.alive && a.state !== 'dying' && !(a.kind === 'jet' && a.state === 'warning')) n++;
    for (const t of this.troopers) if (t.alive) n++;
    for (const t of this.tanks) if (t.alive) n++;
    for (const m of this.mines) if (m.alive) n++;
    return n;
  }

  // The director keeps the field busy: when the live count drops under the phase floor it sends a
  // reinforcement wave chosen by what the field is missing (armor first, then air variety).
  private updateDirector(dt: number) {
    const phase = this.phaseAt(), tune = this.tune();
    this.updateSquads(dt, phase);
    this.directorTimer -= dt;
    if (this.directorTimer > 0 || this.elapsed > MISSION_SECONDS - 3) return;
    // Floors ramp up within each phase (and jump for the set piece) so pressure keeps building toward the next one.
    if (this.liveHostiles() >= this.floorNow()) { this.directorTimer = 0.3; return; }
    this.reinforce(phase);
    this.directorTimer = tune.gap;
  }
  private reinforce(phase: number) {
    const tune = this.tune();
    let cargoPending = 0;
    for (const a of this.aircraft) if (a.alive && a.kind === 'transport' && a.state !== 'dying') cargoPending += (a.cargo ?? 1) - (a.cargoDropped ?? 0);
    const tanks = this.tanks.filter(t => t.alive).length;
    const entering = this.aircraft.some(a => a.alive && a.kind === 'transport' && a.x > W - 260);
    if (tanks + cargoPending < tune.tanks && !this.atCap('transport') && !entering) { this.spawnTransport(phase >= 3 ? 2 : 1); return; }
    const r = this.rng.next();
    const live = (pred: (a: Aircraft) => boolean) => this.aircraft.some(a => a.alive && a.state !== 'dying' && pred(a));
    // Variety from AIR ALARM on: a lone jet when its missile has a free impact slot, a gunship, a commando drop.
    if (phase >= 2 && r < 0.16 && !live(a => a.kind === 'jet') && !this.atCap('jet') && this.canLaunch(this.jetSpawnLead())) { this.spawnJetFlight(1); return; }
    const gunships = this.aircraft.filter(a => a.alive && a.kind === 'helicopter' && a.variant === 'gunship' && a.state !== 'dying').length;
    const maxGunships = ([0, 1, 1, 2, 3] as const)[phase] ?? 3;
    // With the ground crowd near its cap, late reinforcements come from the sky (gunships, transports, jets),
    // so the climax grows overhead and the ground band stays readable.
    const crowded = phase >= 2 && this.troopers.filter(t => t.alive).length >= this.limit('infantry') - 3;
    if (crowded) {
      if (gunships < maxGunships && !this.atCap('helicopter')) { this.spawnHeliFormation(1, 1, false, undefined, 'gunship'); return; }
      if (!this.atCap('transport') && !entering) { this.spawnTransport(phase >= 3 ? 2 : 1); return; }
      if (!live(a => a.kind === 'jet') && !this.atCap('jet') && this.canLaunch(this.jetSpawnLead())) { this.spawnJetFlight(phase >= 4 ? 2 : 1); return; }
    }
    if (phase >= 1 && r >= 0.16 && r < (phase >= 3 ? 0.4 : 0.28) && gunships < maxGunships) { this.spawnHeliFormation(1, 1, false, undefined, 'gunship'); return; }
    if (phase >= 1 && r >= 0.4 && r < 0.48 && !live(a => a.kind === 'helicopter' && a.commando && !a.commandoDone) && !this.troopers.some(t => t.alive && t.commando)) {
      this.spawnHeliFormation(1, 1, true, undefined, 'troop'); return;
    }
    if (this.atCap('helicopter') || this.fieldCount() >= this.capNow()) return;
    const count = ([1, 1, 2, 2, 3] as const)[phase] ?? 3;
    this.spawnHeliFormation(count, phase === 0 ? 1 : phase <= 2 ? 2 : 3, false, undefined, 'troop');
  }

  /**
   * Ground pressure: when the field has too few soldiers on the ground to form a charge (every chute shot
   * down), a squad that landed beyond the right edge marches in to the cactus. Early phases only; later
   * the drops alone keep the rally point busy. The mission opens on one: a probing squad already doubling in
   * to the cactus as the first troop ship arrives.
   */
  private updateSquads(dt: number, phase: number) {
    if (phase > 1 || this.elapsed < 0.4) return;
    this.squadTimer -= dt;
    if (this.squadTimer > 0) return;
    let onGround = 0;
    for (const t of this.troopers) if (t.alive && !t.commando && (t.state === 'walking' || t.state === 'rallied')) onGround++;
    const need = this.banzaiSize() - onGround;
    // They advance under air cover: only while helicopters hold the sky.
    let cover = 0; for (const a of this.aircraft) if (a.alive && a.state !== 'dying' && a.kind !== 'jet' && a.x < W) cover++;
    if (need <= 0 || (cover < 1 && this.elapsed > 5) || this.banzai.some(g => !g.resolved)) { this.squadTimer = 0.5; return; }
    const n = phase === 0 ? 3 : Math.min(Math.max(need + 1, 2), 4);
    const squad = this.spawnSquad(n);
    // Early on a squad doubles in already formed up for a charge: the banzai telegraph (banner and ground
    // arrow) rides with it from the edge, and its wind-up starts once the squad reaches the cactus.
    if (squad.length >= 2 && this.status === 'active' && this.elapsed >= this.banzaiReadyAt && !this.banzai.some(g => !g.committed && !g.resolved)) {
      const windup = this.banzaiWindup(false);
      let run = Infinity; for (const t of squad) run = Math.min(run, this.runTime(t.x));
      if (this.canLaunch(windup + run, false, true)) this.formBanzai(squad, windup);
    }
    this.squadTimer = phase === 0 ? this.rng.range(2.4, 3.6) : this.rng.range(3.2, 5);
  }
  /** A squad that landed beyond the right edge doubles in to the cactus. */
  private spawnSquad(n: number) {
    const lead = Math.floor(this.rng.next() * 3);
    const squad: Trooper[] = [];
    for (let i = 0; i < n; i++) {
      if (this.troopers.filter(t => t.alive).length >= this.limit('infantry')) break;
      const x = W - 4 + i * this.rng.range(INFANTRY_GAP.squad[0], INFANTRY_GAP.squad[1]), y = GROUND_Y - UNITS.trooperH, id = this.id(), lane = (lead + i) % 3;
      const t: Trooper = {
        id, kind: 'trooper', x, y, px: x, py: y, vx: 0, vy: 0, alive: true, state: 'walking', stateTimer: 0, canopy: 0, fallStartY: y, drift: 0,
        chargeGroup: null, slot: -1, depth: this.laneDepth(lane, id), lane, phase: this.rng.range(0, TAU), swing: 0, commando: false, officer: false, speedMult: this.rng.range(0.9, 1.12),
        march: true
      };
      this.troopers.push(t); squad.push(t);
    }
    return squad;
  }

  /**
   * Helicopters fly in echelon: distinct lanes, staggered entry in time and altitude so silhouettes never stack. A gunship
   * pair is a coordinated strike: the wingman's firing point sits behind the lead's by their spacing, so both reach station
   * together and ripple their salvos at once (one attack on the clock).
   */
  private spawnHeliFormation(count: number, drops: number, commando: boolean, laneIdx: 0 | 1 | 2 | undefined, variant: 'troop' | 'gunship') {
    const lead = laneIdx ?? Math.min(2, Math.floor(this.rng.next() * 3));
    const order = [lead, (lead + 1) % 3, (lead + 2) % 3];
    const strike = variant === 'gunship' && count > 1 ? this.id() : undefined;
    let xOff = 0, first: Helicopter | undefined;
    for (let i = 0; i < count; i++) {
      if (i > 0 && this.atCap('helicopter')) break;
      const h = this.spawnHelicopter(drops, commando && i === 0, order[i]! as 0 | 1 | 2, variant, xOff, i, strike !== undefined ? first : undefined);
      if (!h) break;
      if (strike !== undefined) {
        h.strike = strike;
        if (!first) first = h;
      }
      xOff += this.rng.range(96, 122);
    }
  }
  /**
   * A new helicopter, or none when the queue of airframes waiting to enter its altitude band already reaches far past the
   * right edge (a commando carrier always comes): the sky fills as fast as the edge can take them, never as a column of
   * ships stacked up off-screen.
   */
  private spawnHelicopter(drops: number, commando: boolean, laneIdx: 0 | 1 | 2, variant: 'troop' | 'gunship' = 'troop', xOff = 0, wing = 0, pairOf?: Helicopter): Helicopter | undefined {
    const x = W + 60 + xOff;
    const phase = this.phaseAt();
    if (variant === 'gunship') {
      // Gunships on station never line up at one altitude: each takes the band step the others leave free. A strike pair
      // flies a stepped echelon: the wingman a full airframe height below the lead and a little behind it, at its speed,
      // so the two reach station together and never overlap (the wingman steps down, below the troop ships' lanes).
      let onStation = 0; for (const o of this.aircraft) if (o.alive && o.kind === 'helicopter' && o.variant === 'gunship' && o.state !== 'dying') onStation++;
      const lane = pairOf ? pairOf.lane + AIRSPACE.gunshipPairStep + this.rng.range(-3, 3) : SKY.gunship + ([0, -15, 13, -7] as const)[onStation % 4]! + this.rng.range(-4, 4);
      // (The opening pair runs in fast: it is on station before the gunner has found it.)
      const speed = pairOf ? pairOf.speed : phase === 0 ? this.rng.range(126, 136) : this.rng.range(92, 108);
      const sx = this.laneEntryX(lane, x);
      if (sx > W + 360 + xOff) return undefined;
      // The opening gunships (CONTACT) stand off further out and are armored (a hit more): the first rockets of the fight
      // get away.
      const hp = phase === 0 ? 4 : phase >= 3 ? 3 : 2;
      const station = pairOf ? Math.min(W - 64, pairOf.dropXs[0]! + this.rng.range(78, 96))
        : phase === 0 ? this.rng.range(846, 866) + wing * 50 : this.gunshipStation(lane, this.rng.range(640, 740) + wing * 50);
      const g: Helicopter = {
        id: this.id(), kind: 'helicopter', variant: 'gunship', hp, maxHp: hp, x: sx, y: lane, px: sx, py: lane, vx: -speed, vy: 0, alive: true,
        speed, lane, dropXs: [station], dropsDone: 0, dropTell: 0, commando: false, commandoDone: false, state: 'flying',
        spin: 0, tilt: 0, hitFlash: 0, smokeTimer: 0, burn: 0, secondaries: 0, secondaryTimer: 0, stick: 1, hold: 0, salvoLeft: 0, dodge: 0
      };
      this.aircraft.push(g);
      return g;
    }
    // Each lane is a band, not a line: a few px of variation per airframe.
    const lane = SKY.heli[laneIdx] + this.rng.range(-5, 5);
    const speed = this.elapsed < PHASE_TIME.heavyDrop ? this.rng.range(86, 98)
      : this.elapsed < PHASE_TIME.airAlarm ? this.rng.range(92, 106)
      : this.elapsed < PHASE_TIME.combinedArms ? this.rng.range(98, 112)
      : this.elapsed < PHASE_TIME.holdLine ? this.rng.range(104, 118)
      : this.rng.range(108, 122);
    // Drops start as soon as the helicopter is over the battlefield, so chutes fill the sky even when the gunner kills
    // the helicopter quickly. Each ship of a formation opens its door a little further on than the one ahead, so the
    // echelon never bunches up into a column while the lead slows to drop.
    const xs: number[] = [];
    const first = this.rng.range(872, 930) - wing * 34;
    for (let i = 0; i < drops; i++) xs.push(first - i * this.rng.range(96, 124));
    // Sticks of two from the first minute (after the opening single), so some troops always make the ground.
    // In the final crescendo every ship jumps a full stick of three: chutes everywhere.
    const stick = this.surging() ? 3 : phase >= 3 ? 2 : this.elapsed < 6 ? 1 : this.rng.next() < ([0.25, 0.5, 0.65] as const)[phase]! ? 2 : 1;
    const sx = this.laneEntryX(lane, x);
    if (!commando && sx > W + 300 + xOff) return undefined;
    const h: Helicopter = {
      id: this.id(), kind: 'helicopter', variant: 'troop', hp: 1, maxHp: 1, x: sx, y: lane, px: sx, py: lane, vx: -speed, vy: 0, alive: true, speed, lane,
      dropXs: xs, dropsDone: 0, dropTell: 0, commando, commandoDone: false, state: 'flying', spin: 0, tilt: 0, hitFlash: 0, smokeTimer: 0,
      burn: 0, secondaries: 0, secondaryTimer: 0, stick: commando ? 1 : stick, hold: 0, dodge: 0
    };
    this.aircraft.push(h);
    return h;
  }
  /**
   * Firing station for a new gunship: the preferred x unless another gunship already holds (or is heading for) a station
   * there at a similar altitude, in which case the nearest x in 600-800 a full hull and a half clear of every such station:
   * gunships hovering on station never stack nose to tail or overlap.
   */
  private gunshipStation(lane: number, want: number) {
    const taken: number[] = [];
    for (const o of this.aircraft) {
      if (!o.alive || o.kind !== 'helicopter' || o.variant !== 'gunship' || o.state === 'dying' || o.egress !== undefined || Math.abs(o.lane - lane) > 44) continue;
      const st = o.dropXs[o.dropsDone]; if (st !== undefined) taken.push(st);
    }
    const clear = (x: number) => taken.every(t => Math.abs(t - x) >= 118);
    if (clear(want)) return want;
    for (let d = 8; d <= 200; d += 8) for (const x of [want - d, want + d]) if (x >= 600 && x <= 800 && clear(x)) return x;
    return want;
  }
  /**
   * Entry x that keeps a new helicopter clear of everything already entering: a full airframe behind anything in its own
   * band (burning wrecks included), half an airframe behind anything in the neighbouring bands (a staggered echelon,
   * never a column of lanes stacked at one x at the edge) and well behind a transport it would pass under.
   */
  private laneEntryX(lane: number, x: number) {
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (const o of this.aircraft) {
        if (!o.alive || o.kind === 'jet' || o.egress !== undefined) continue;
        const ref = o.kind === 'helicopter' && o.state !== 'dying' ? o.lane : o.y, dy = Math.abs(ref - lane);
        const need = o.kind === 'transport' ? (dy < 58 ? 150 : 0) : dy < 26 ? 112 : dy < 66 ? 62 : 0;
        if (need && o.x > x - need) { x = o.x + need; moved = true; }
      }
      if (!moved) break;
    }
    return x;
  }
  /** Silhouette half extents (px) used for airspace separation (AIRSPACE). */
  private airBox(a: Aircraft): readonly [number, number] {
    return a.kind === 'transport' ? AIRSPACE.transport : a.kind === 'jet' ? AIRSPACE.jet : a.variant === 'gunship' ? AIRSPACE.gunship : AIRSPACE.heli;
  }
  /**
   * The nearest airframe ahead of a helicopter (left of it) that its silhouette would run into at its current altitude:
   * it never overtakes through one (it matches that airframe's speed until its altitude search finds a way past).
   */
  private laneLeader(h: Helicopter, egressing = false) {
    let lead: Aircraft | undefined;
    const [hw, hh] = this.airBox(h);
    for (const o of this.aircraft) {
      if (o === h || !o.alive || o.state === 'dying' || o.kind === 'jet' || (o.egress !== undefined) !== egressing) continue;
      const [ow, oh] = this.airBox(o);
      if (o.x < h.x && h.x - o.x < hw + ow + 14 && Math.abs(o.y - h.y) < hh + oh + 2 && (!lead || o.x > lead.x)) lead = o;
    }
    return lead;
  }
  private spawnTransport(cargo = 1, mines?: number) {
    const phase = this.phaseAt();
    let x = W + 130, y: number = this.rng.pick(SKY.transport) + this.rng.range(-7, 7);
    // Never stack two transports: a second one enters behind the first (a full airframe back), on the other altitude.
    const sep = 250;
    for (const o of this.aircraft) {
      if (o.alive && o.kind === 'transport' && o.state !== 'dying' && o.x > x - sep) {
        x = o.x + sep; y = (o.alt ?? o.y) < (SKY.transport[0] + SKY.transport[1]) / 2 ? SKY.transport[1] + this.rng.range(-2, 8) : SKY.transport[0] + this.rng.range(-8, 2);
      }
    }
    y = Math.max(y, EGRESS.transportFinTop + TRANSPORT_FIN);
    const hp = phase >= 3 ? 6 : phase >= 2 ? 5 : 4, speed = this.rng.range(92, 102);
    // First tank goes out early over the right of the field so armor actually lands.
    this.aircraft.push({
      id: this.id(), kind: 'transport', hp, maxHp: hp, x, y, px: x, py: y, vx: -speed, vy: 0, alive: true, speed, releaseX: this.rng.range(850, 920),
      tell: 0, cargoReleased: false, mineReleased: false, state: 'flying', spin: 0, tilt: 0, hitFlash: 0, smokeTimer: 0,
      burn: 0, secondaries: 0, secondaryTimer: 0, cargo, cargoDropped: 0, alt: y, mines: mines ?? (phase >= 4 ? 2 : phase >= 2 ? 1 : 0)
    });
    this.sayOnce('transport', 'HEAVY TRANSPORT', 'Down it before the tank drops.', 2.4);
  }
  private spawnJetFlight(count = 1, wingDelay = 0.32) {
    const lead = Math.min(2, Math.floor(this.rng.next() * 3));
    // From AIR ALARM on a pair is a coordinated strike: both jets lock and fire (twin missiles, one attack on the clock).
    const twin = count > 1 && this.elapsed >= PHASE_TIME.airAlarm - 2, strike = twin ? this.id() : undefined;
    // With a transport in the sky the pair streaks across the top band, clear over the transport's fin.
    const high = this.aircraft.some(a => a.alive && a.kind === 'transport' && a.state !== 'dying' && a.egress === undefined && a.x < W + 320 && (a.alt ?? a.y) < 165);
    for (let i = 0; i < count; i++) {
      if (i > 0 && this.atCap('jet')) break;
      // Wingman flies a band step off the lead's altitude and enters a beat later; early on only the lead carries a missile.
      const altitude = high ? SKY.jet[0] - 2 + this.rng.range(-2, 2) + (i === 0 ? 0 : 5)
        : SKY.jet[i === 0 ? lead : (lead + 2) % 3]! + this.rng.range(-4, 4) + (i === 0 ? 0 : 6);
      const j = this.spawnJet(altitude, i * wingDelay, i === 0 || twin);
      if (strike !== undefined) j.strike = strike;
    }
  }
  private spawnJet(altitude: number, delay = 0, armed = true) {
    const j: Jet = {
      id: this.id(), kind: 'jet', hp: 2, maxHp: 2, x: W + 140, y: altitude, px: W + 140, py: altitude, vx: -480, vy: 0, alive: true, altitude,
      state: 'warning', warning: 1.25 + delay, lock: 0, lockStarted: false, fired: !armed, spin: 0, tilt: 0, hitFlash: 0, smokeTimer: 0,
      burn: 0, secondaries: 0, secondaryTimer: 0, dive: 0
    };
    this.aircraft.push(j); this.events.push({ type: 'jetWarning', x: W - 20, y: altitude });
    this.sayOnce('jet', 'JET INBOUND', 'Shoot the jet or its missile.', 2.2);
    return j;
  }

  // ---- attack clock -----------------------------------------------------------
  // Every attack on the pit (tank shot, gunship salvo, jet missile, banzai charge, commando satchel,
  // armed air mine) has a predictable impact time. Wind-ups may overlap (up to the phase's maxAttacks),
  // but a new attack only launches when its predicted impact keeps impactGap seconds clear of every
  // other pending impact, so the hits themselves still arrive one answerable beat at a time.
  private missileSpeed() { return this.elapsed < PHASE_TIME.combinedArms ? 200 : this.elapsed < PHASE_TIME.holdLine ? 208 : 214; }
  private chargeSpeed() { return ([120, 122, 128, 135, 142] as const)[this.phaseAt()] ?? 142; }
  /** Climb speed up the knoll (the answerable last stretch of a charge). */
  private climbSpeed() { return ([68, 68, 70, 73, 77] as const)[this.phaseAt()] ?? 77; }
  private muzzleOf(t: Tank) {
    const bx = t.x + UNITS.tankBarrelOffset.x, by = t.y + UNITS.tankBarrelOffset.y;
    return { x: bx + Math.cos(t.barrel) * UNITS.tankBarrelLen, y: by + Math.sin(t.barrel) * UNITS.tankBarrelLen };
  }
  private shellFlight(t: Tank) { const m = this.muzzleOf(t); return Math.max(0.25, Math.hypot(BUNKER.x + 6 - m.x, BUNKER.y - 4 - m.y) / TANK_SHELL_SPEED); }
  /** A gunship rocket's flight to the pit: its drop off the rail and boost (ROCKET_DROP) add a little to the straight run. */
  private rocketFlight(x: number, y: number) { return Math.hypot(BUNKER.x - x, BUNKER.y - y) / ROCKET_SPEED + ROCKET_DROP.lag; }
  private missileFlight(x: number, y: number) { return Math.hypot(BUNKER.x - x, BUNKER.y - y) / this.missileSpeed() + 0.3; }
  /** Seconds for a charging trooper at x to reach the sandbags. */
  private runTime(x: number) {
    const sp = this.chargeSpeed();
    return Math.max(0, x - KNOLL_FOOT_X) / sp + Math.max(0, Math.min(x, KNOLL_FOOT_X) - (BUNKER.x + 52)) / this.climbSpeed();
  }
  /** Spawn-to-impact estimate for an armed jet: warning, run-in to the lock point, lock, missile flight. */
  private jetSpawnLead() {
    const lockX = PIVOT.x + 680, fireX = lockX - 0.38 * 480;
    return 1.25 + (W + 80 - lockX) / 480 + 0.38 + this.missileFlight(fireX - 20, SKY.jet[1] + 20);
  }
  private jetLead(j: Jet) {
    const lockX = PIVOT.x + 680;
    if (j.state === 'warning') return j.warning + (W + 80 - lockX) / 480 + 0.38 + this.missileFlight(lockX - 0.38 * 480 - 20, j.altitude + 20);
    if (!j.lockStarted) return Math.max(0, j.x - lockX) / 480 + 0.38 + this.missileFlight(lockX - 0.38 * 480 - 20, j.altitude + 20);
    return Math.max(0, j.lock) + this.missileFlight(j.x - j.lock * 480 - 20, j.y + 8);
  }
  /** Commando: from the carrier's position (or his own descent) to the satchel going off. */
  private commandoLead(x: number, y: number, speed: number) {
    const dropX = BUNKER.x + UNITS.commandoDropOffset;
    return Math.max(0, x - dropX) / Math.max(40, speed) + 0.3 + Math.max(0, groundAt(dropX) - UNITS.trooperH - y - 18) / 42 + UNITS.commandoLedgeTime;
  }
  /** Predicted impact times of every live attack on the pit, one entry per attack (a rocket salvo counts once). */
  private pendingImpacts(): number[] {
    const out = this.impactBuf; out.length = 0;
    const ground = this.impactGround; ground.length = 0; this.impactWatch.length = 0;
    const mark = (n: number) => { while (ground.length < out.length - n) ground.push(false); for (let i = 0; i < n; i++) ground.push(true); };
    const now = this.elapsed;
    // A coordinated strike (gunship pair, twin-missile jet pair) is one attack: one entry, keyed on its strike id.
    let salvos: number[] | null = null, carriers = 0, watch = 0, inbound = 0;
    const opening = this.status === 'active' && this.phaseAt() <= 1;
    for (const a of this.aircraft) {
      if (!a.alive || a.state === 'dying') continue;
      if (a.kind === 'jet') {
        if (a.fired) continue;
        if (a.strike !== undefined) { if (salvos?.includes(a.strike)) continue; (salvos ??= []).push(a.strike); }
        out.push(now + this.jetLead(a));
      } else if (a.kind === 'helicopter') {
        if (a.variant === 'gunship' && a.state === 'dropTell') {
          const key = a.strike ?? a.id;
          if (salvos?.includes(key)) continue;
          out.push(now + a.dropTell + this.rocketFlight(a.x - 24, a.y + 10));
          (salvos ??= []).push(key);
        } else if (a.commando && !a.commandoDone && a.id !== this.checkingCarrier) { out.push(now + this.commandoLead(a.x, a.y, Math.abs(a.vx))); mark(1); carriers++; }
        else if (opening && a.variant === 'gunship' && a.state === 'flying' && a.egress === undefined && a.dropsDone === 0 && a.x > (a.dropXs[0] ?? 0) + 2) {
          // An early gunship strike (CONTACT, HEAVY DROP) holds its impact slot while it flies in to station, so it fires the
          // moment it gets there: the first rockets of the fight are not crowded out by the banzai and armor rhythm.
          const key = a.strike ?? a.id;
          if (salvos?.includes(key)) continue;
          (salvos ??= []).push(key);
          out.push(now + (a.x - (a.dropXs[0] ?? a.x)) / Math.max(40, Math.abs(a.vx), a.speed * 0.8) + this.gunshipTell() + this.rocketFlight(a.x - 24, a.y + 10)); inbound++;
        }
      }
    }
    for (const p of this.enemyProjectiles) {
      if (!p.alive || this.isSuppressive(p)) continue;
      if (p.salvo !== undefined) { if (salvos?.includes(p.salvo)) continue; (salvos ??= []).push(p.salvo); }
      const left = p.kind === 'tankShell' ? Math.max(0, (BUNKER.x + 6 - p.x) / Math.min(-1, p.vx)) : Math.hypot(BUNKER.x - p.x, BUNKER.y - p.y) / (p.kind === 'missile' ? this.missileSpeed() : ROCKET_SPEED);
      out.push(now + left);
    }
    for (const t of this.tanks) {
      if (!t.alive || t.state !== 'aiming') continue;
      if (t.strike !== undefined) { if (salvos?.includes(t.strike)) continue; (salvos ??= []).push(t.strike); }
      out.push(now + t.stateTimer + this.shellFlight(t)); if (t.watch) { watch++; this.impactWatch.push(out.length - 1); }
    }
    for (const g of this.banzai) {
      if (g.resolved) continue;
      let best = Infinity;
      for (const id of g.members) {
        const t = this.troopers.find(o => o.id === id && o.alive);
        if (t) best = Math.min(best, this.runTime(t.x) + (t.state === 'stunned' ? Math.max(0, t.stateTimer) : 0));
      }
      if (best < Infinity) { out.push(now + (g.committed ? 0 : Math.max(0, g.timer)) + best); mark(1); }
    }
    for (const t of this.troopers) {
      if (!t.alive || !t.commando) continue;
      if (t.state === 'ledge') { out.push(now + t.stateTimer); mark(1); }
      else if (t.state === 'falling' || t.state === 'parachute') { out.push(now + Math.max(0, groundAt(t.x) - UNITS.trooperH - t.y) / 42 + UNITS.commandoLedgeTime); mark(1); }
      else if (t.state === 'stunned' && t.x < KNOLL_FOOT_X - 120) { out.push(now + t.stateTimer + UNITS.commandoLedgeTime); mark(1); }
    }
    for (const m of this.mines) if (m.alive && m.armed) out.push(now + Math.max(0, groundAt(m.x) - 10 - m.y) / Math.max(1, m.vy));
    // A set-piece jet launches on time whatever else is in the air, so its missile's impact is reserved on the clock
    // a few seconds before it appears: nothing else is timed to land on top of its clean lock-on read.
    let reserved = 0;
    if (this.status === 'active') {
      for (const s of this.schedule) {
        if (s.done || s.due - now > 9) continue;
        if (s.force && s.kind === 'jet') { out.push(Math.max(now, s.due) + this.jetSpawnLead()); reserved++; }
        // (So is an early scheduled gunship strike's: entry, the run in to station, its quick wind-up and the rockets' flight.)
        else if (s.kind === 'helicopter' && s.variant === 'gunship' && s.time < PHASE_TIME.airAlarm) {
          out.push(Math.max(now, s.due) + (s.time < PHASE_TIME.heavyDrop ? 1.3 + 0.5 + 3.6 : 3.4 + 1.0 + 3.0)); reserved++;
        }
      }
    }
    mark(0);
    reserved += inbound;
    this.impactSlots = out.length - carriers - reserved - watch; this.reservedImpacts = reserved;
    return out;
  }
  /**
   * True when an attack whose impact lands `lead` seconds from now may launch. Ground assaults (banzai,
   * commando) are answered with the mortar while everything else is answered with the AA gun, so their
   * impacts keep a wider berth from other attacks: nobody can mortar a charge and shoot down a missile at once.
   */
  private canLaunch(lead: number, ignoreCount = false, groundAssault = false, reserved = false) {
    // (`reserved`: an early gunship strike that held its slot on the way in needs only the plain impact gaps.)
    if (this.status !== 'active' || (this.elapsed < this.threatReadyAt && !reserved)) return false;
    const tune = this.tune();
    const imp = this.pendingImpacts(), gnd = this.impactGround;
    if (!ignoreCount && this.impactSlots >= this.maxAttacks()) return false;
    const at = this.elapsed + lead, gap = tune.impactGap * this.strain();
    if (at < this.mercyUntil) return false;
    // Ahead of par, a ground assault may land close to another attack (a pincer: mortar and AA needed at once).
    const wide = this.deficit() < 0
      ? Math.min(tune.pincer * (1 - this.aheadRamp() * (1 - PRESSURE.rampPincer)), GROUND_ASSAULT_GAP * this.strain())
      : Math.max(gap, GROUND_ASSAULT_GAP * this.strain());
    for (let i = 0; i < imp.length; i++) {
      if (this.impactWatch.includes(i)) continue; // an armor-watch wind-up re-times itself around a new attack
      if (Math.abs(imp[i]! - at) < ((groundAssault || gnd[i]) && !reserved ? wide : gap)) return false;
    }
    return true;
  }
  /** Any attack on the pit in progress (wind-up, round in flight, charge, commando, armed mine); a reserved set-piece slot is not one. */
  attackInProgress() { return this.pendingImpacts().length - this.reservedImpacts > 0; }
  /**
   * Every live attack on the pit with the entity that will deliver it and its estimated time to
   * impact (s), soonest first. Renderers use it to rank telegraphs (the next hit draws at full
   * strength, later ones recede). Read-only; never used for gameplay decisions.
   */
  nextThreats(): Array<{ id: number; kind: ThreatKind; x: number; y: number; eta: number }> {
    const out: Array<{ id: number; kind: ThreatKind; x: number; y: number; eta: number }> = [];
    if (this.status !== 'active') return out;
    for (const a of this.aircraft) {
      if (!a.alive || a.state === 'dying') continue;
      if (a.kind === 'jet') { if (!a.fired) out.push({ id: a.id, kind: 'jet', x: a.x, y: a.y, eta: this.jetLead(a) }); }
      else if (a.kind === 'helicopter') {
        if (a.variant === 'gunship' && a.state === 'dropTell') out.push({ id: a.id, kind: 'gunship', x: a.x, y: a.y, eta: a.dropTell + this.rocketFlight(a.x - 24, a.y + 10) });
        else if (a.commando && !a.commandoDone) out.push({ id: a.id, kind: 'commando', x: a.x, y: a.y, eta: this.commandoLead(a.x, a.y, Math.abs(a.vx)) });
      }
    }
    for (const p of this.enemyProjectiles) {
      if (!p.alive || this.isSuppressive(p)) continue;
      const left = p.kind === 'tankShell' ? Math.max(0, (BUNKER.x + 6 - p.x) / Math.min(-1, p.vx)) : Math.hypot(BUNKER.x - p.x, BUNKER.y - p.y) / (p.kind === 'missile' ? this.missileSpeed() : ROCKET_SPEED);
      out.push({ id: p.id, kind: p.kind === 'tankShell' ? 'shell' : p.kind, x: p.x, y: p.y, eta: left });
    }
    for (const t of this.tanks) if (t.alive && t.state === 'aiming') out.push({ id: t.id, kind: 'tank', x: t.x, y: t.y, eta: t.stateTimer + this.shellFlight(t) });
    for (const g of this.banzai) {
      if (g.resolved) continue;
      let best = Infinity, lead: Trooper | undefined;
      for (const id of g.members) {
        const t = this.troopers.find(o => o.id === id && o.alive);
        if (!t) continue;
        const e = this.runTime(t.x) + (t.state === 'stunned' ? Math.max(0, t.stateTimer) : 0);
        if (e < best) { best = e; lead = t; }
      }
      if (lead) out.push({ id: g.id, kind: 'banzai', x: lead.x, y: lead.y, eta: (g.committed ? 0 : Math.max(0, g.timer)) + best });
    }
    for (const t of this.troopers) {
      if (!t.alive || !t.commando) continue;
      if (t.state === 'ledge') out.push({ id: t.id, kind: 'commando', x: t.x, y: t.y, eta: t.stateTimer });
      else if (t.state === 'falling' || t.state === 'parachute') out.push({ id: t.id, kind: 'commando', x: t.x, y: t.y, eta: Math.max(0, groundAt(t.x) - UNITS.trooperH - t.y) / 42 + UNITS.commandoLedgeTime });
    }
    for (const m of this.mines) if (m.alive && m.armed) out.push({ id: m.id, kind: 'mine', x: m.x, y: m.y, eta: Math.max(0, groundAt(m.x) - 10 - m.y) / Math.max(1, m.vy) });
    return out.sort((a, b) => a.eta - b.eta);
  }
  /**
   * A missile or aimed rocket still within RAIL_TIME s of its launch: AA fire walking onto the launcher cannot pick it off
   * on the rail (the rounds strike the airframe), so every salvo is a visible round in flight that has to be shot down.
   */
  offTheRail(p: EnemyProjectile) { return p.kind === 'missile' ? (p.age ?? 1) < RAIL_TIME.missile : p.kind === 'rocket' && p.boost !== undefined && p.boost < RAIL_TIME.rocket; }
  /** Ranging shells and suppressive rockets: visible incoming fire that never targets the pit. */
  isSuppressive(p: EnemyProjectile) { return (p.kind === 'tankShell' || p.kind === 'rocket') && p.ranging === true; }
  /** Small machine-gun tracer round (strafing, door guns): suppressive, harmless and not interceptable. */
  isTracer(p: EnemyProjectile) { return p.kind === 'rocket' && p.tracer === true; }
  /** Heavy suppressive rounds in flight (ranging shells, slope rockets); tracers have their own budget. */
  private suppressiveInFlight() { let n = 0; for (const p of this.enemyProjectiles) if (p.alive && this.isSuppressive(p) && !this.isTracer(p)) n++; return n; }
  /** Live rockets, shells and missiles (tracers excluded), for the LIMITS.enemyProjectiles cap. */
  private heavyRounds() { let n = 0; for (const p of this.enemyProjectiles) if (p.alive && !this.isTracer(p)) n++; return n; }
  /**
   * Machine-gun fire may open up now. Early on it holds while a charge or a satchel crawl is under way (the
   * first mortar jobs must read cleanly) and in the seconds before an aimed impact, so the answerable threat reads first;
   * from COMBINED ARMS the slope is raked through everything and only the last instant before a hit is kept clear.
   */
  private strafeWindow() {
    if (this.strafeTick === this.tick) return this.strafeOk;
    this.strafeTick = this.tick;
    const tune = this.tune();
    const imp = this.pendingImpacts();
    let ok = !tune.assaultHold || (!this.banzai.some(b => b.committed && !b.resolved) && !this.troopers.some(t => t.alive && t.commando && t.state === 'ledge'));
    if (ok) for (const t of imp) if (t - this.elapsed < tune.strafeClear) { ok = false; break; }
    this.strafeOk = ok;
    return ok;
  }
  /** Harmless suppressive fire (ranging shells, slope rockets) is allowed now: early on never during a ground assault, and sparingly during other attacks. */
  private suppressionAllowed() {
    const tune = this.tune();
    const imp = this.pendingImpacts();
    if (tune.assaultHold && this.impactGround.some(Boolean)) return false;
    return this.suppressiveInFlight() < (imp.length ? tune.suppressBusy : tune.suppress);
  }
  private spendThreat(scale = 1) { this.threatReadyAt = Math.max(this.threatReadyAt, this.elapsed) + this.tune().threatGap * scale * this.strain(); }
  /**
   * Adaptive pressure. The director expects the sandbags to start failing mid-mission (par: intact to 1:45,
   * one hit by 4:22). Ahead of par it pushes at full rate; at par it spaces attacks slightly; behind
   * par it eases right off (wider impact gaps, fewer concurrent attacks) so a damaged position can recover.
   * Unanswered attacks still land, so an idle gunner is overrun regardless.
   */
  parIntegrity() { return this.elapsed < PRESSURE.par[0] ? 3 : this.elapsed < PRESSURE.par[1] ? 2 : 1; }
  private deficit() { return this.parIntegrity() - this.integrity; }
  /** 0..1: how far the ahead-of-par push has hardened (0 at par or behind). */
  private aheadRamp() { return this.aheadSince < 0 ? 0 : clamp((this.elapsed - this.aheadSince) / PRESSURE.ramp, 0, 1); }
  private strain() {
    const d = this.deficit(), P = PRESSURE;
    // At par after the first sandbag is gone (a hit already taken), the position gets a little breathing room.
    const even = this.elapsed >= P.par[0] ? P.evenLate : P.even;
    let k = d <= -2 ? P.ahead2 : d === -1 ? P.ahead1 : d === 0 ? even : d === 1 ? P.behind1 : P.behind2;
    if (d < 0) k *= 1 - this.aheadRamp() * (1 - P.rampFloor);
    // Shortly after a hit the position gets room to recover, whatever the par says.
    if (this.lastHitAt >= 0 && this.elapsed - this.lastHitAt < P.recover) k = Math.max(k, P.recoverStrain);
    // Last sandbag: one attack at a time with wide gaps, so a damaged position can make its last stand.
    return this.integrity <= 1 ? Math.max(k, P.lastStand) : k;
  }
  private maxAttacks() {
    const d = this.deficit(), base = this.tune().maxAttacks;
    return Math.max(1, d >= 2 ? 1 : d === 1 ? base - 1 : this.integrity <= 1 ? 1 : d <= -1 ? base + 1 : base);
  }

  // ---- telegraph keeper ---------------------------------------------------------
  // A strained position (late game, last sandbag) spaces its attacks far apart, which used to leave seconds of
  // dead air between wind-ups exactly when the screen is busiest. The keeper never lets the field go dark: once
  // nothing telegraphed has been on screen for KEEPER.delay s it starts a wind-up at once and stretches it, so the
  // impact still lands in a free slot of the attack clock (impact gaps and the mercy window are honoured; only the
  // launch spacing and, above the last sandbag, the concurrent-attack count are waived, and only while nothing else
  // is telegraphing).

  /** A telegraphed wind-up or a live attack on the pit is on screen (the pacing telemetry's own test). */
  telegraphShown() {
    for (const t of this.tanks) if (t.alive && t.state === 'aiming') return true;
    for (const a of this.aircraft) if (a.alive && a.kind === 'jet' && a.lockStarted && !a.fired) return true;
    for (const p of this.enemyProjectiles) if (p.alive && !this.isSuppressive(p)) return true;
    for (const b of this.banzai) if (!b.resolved) return true;
    for (const t of this.troopers) if (t.alive && t.commando && t.state === 'ledge') return true;
    for (const m of this.mines) if (m.alive) return true;
    return false;
  }
  private keepTelegraph(dt: number) {
    if (this.status !== 'active' || this.telegraphShown()) { this.quietFor = 0; return; }
    this.quietFor += dt;
    if (this.quietFor < KEEPER.delay) return;
    // Until COMBINED ARMS, a jet on its attack run (its edge warning, then its lock line) reads on its own: a mortar job
    // started now would pull the gunner off the missile that is about to come.
    if (this.elapsed < PHASE_TIME.combinedArms) for (const a of this.aircraft) if (a.alive && a.kind === 'jet' && a.state !== 'dying' && !a.fired) return;
    // On the last sandbag it is still one attack at a time: the keeper only fills a field with no attack under way
    // (a commando carrier still inbound and a set-piece jet's reserved slot only constrain its timing).
    if (this.integrity <= 1) { this.pendingImpacts(); if (this.impactSlots > 0) return; }
    // Alternate the two long wind-ups when both are possible (armor laying its gun, a charge forming at the cactus).
    const banzaiFirst = this.troopers.filter(t => t.alive && t.state === 'rallied' && t.chargeGroup === null).length >= this.banzaiSize();
    if (banzaiFirst ? this.keeperBanzai() || this.keeperTank() : this.keeperTank() || this.keeperBanzai()) { this.quietFor = 0; return; }
    if (this.keeperSquad()) this.quietFor = 0;
  }
  /**
   * Lead (s from now) in [minLead, maxLead] at which an attack's impact keeps the attack clock's gaps to every pending
   * impact and lands after the mercy window; -1 if there is none. The opening phases and a strained position (behind
   * par, last sandbag) get the latest such slot: the longest read, and the fewest extra attacks for the same unbroken
   * telegraph. From COMBINED ARMS a position at or ahead of par gets the earliest.
   */
  private slotLead(minLead: number, maxLead: number, groundAssault: boolean, preferLate = false) {
    const now = this.elapsed, tune = this.tune();
    const imp = [...this.pendingImpacts()], gnd = [...this.impactGround];
    // Gaps use the strain up to KEEPER.strainCap: on the last sandbag that is still wider spacing than a healthy position
    // ever sees, without a dead second before every air attack while its lock is still to come.
    const gap = tune.impactGap * Math.min(this.strain(), KEEPER.strainCap);
    const wide = this.deficit() < 0
      ? Math.min(tune.pincer * (1 - this.aheadRamp() * (1 - PRESSURE.rampPincer)), GROUND_ASSAULT_GAP * this.strain())
      : Math.max(gap, GROUND_ASSAULT_GAP * Math.min(this.strain(), KEEPER.strainCap));
    // A wind-up the keeper stretches is answered at leisure, so against a ground assault it keeps the plain impact gap
    // (never less than the unstrained ground-assault gap) instead of the strained one.
    const ground = Math.min(wide, Math.max(gap, GROUND_ASSAULT_GAP));
    const need = (i: number) => (groundAssault || gnd[i] ? ground : gap);
    const late = preferLate || this.elapsed < PHASE_TIME.combinedArms || this.integrity <= 1 || this.deficit() > 0;
    const cands = [maxLead, minLead, this.mercyUntil - now + 0.02];
    for (let i = 0; i < imp.length; i++) cands.push(imp[i]! - now + need(i) + 0.02, imp[i]! - now - need(i) - 0.02);
    cands.sort((a, b) => (late ? b - a : a - b));
    for (const c of cands) {
      if (c < minLead || c > maxLead) continue;
      const at = now + c;
      if (at < this.mercyUntil) continue;
      let ok = true;
      for (let i = 0; i < imp.length; i++) if (Math.abs(imp[i]! - at) < need(i)) { ok = false; break; }
      if (ok) return c;
    }
    return -1;
  }
  /** Extra wind-up (s) the keeper may add once the field has been dark for a while: a far-off pending impact (a commando
   *  carrier still crossing the field) never leaves the screen without a wind-up for long. */
  private keeperStretch() { return this.quietFor > 0.9 ? KEEPER.stretch : 0; }
  /** A parked tank lays its gun on the pit, with a wind-up stretched to the next free impact slot. */
  private keeperTank() {
    // A parked tank, or one just settling from its last shot, lays its gun again.
    let best: Tank | undefined;
    const rank = (t: Tank) => (t.state === 'recovery' ? 100 + t.stateTimer : t.shotCooldown);
    for (const t of this.tanks) {
      if (!t.alive || (t.state !== 'driving' && t.state !== 'recovery') || t.x > W - 34 || t.y < GROUND_Y - 40) continue;
      if (!best || rank(t) < rank(best)) best = t;
    }
    if (!best) return false;
    const tune = this.tune(), flight = this.shellFlight(best);
    const base = Math.min(UNITS.tankAimTime, tune.aim + (this.strain() - 1) * 0.4);
    const lead = this.slotLead(base + flight, KEEPER.maxAim + this.keeperStretch() + flight, false);
    if (lead < 0) return false;
    const aim = lead - flight;
    best.state = 'aiming'; best.aimTotal = aim; best.stateTimer = aim; best.vx = 0; best.watch = false;
    this.events.push({ type: 'tankLock', x: best.x, y: best.y });
    this.spendThreat(0.3); this.tankFireReadyAt = Math.max(this.tankFireReadyAt, this.elapsed + 0.9);
    return true;
  }
  /**
   * Armor watch (HOLD THE LINE, and the set piece's armored push): ARMOR_WATCH.want tanks keep a gun laid on the pit at
   * all times. Each wind-up stretches to the latest free impact slot (up to ARMOR_WATCH.maxAim s): a long, readable aim
   * that keeps the impact gaps and the mercy window, without taking one of the concurrent-attack slots, so the climax
   * always shows armor that can fire while every hit still lands one beat at a time.
   */
  private keepArmorWatch() {
    if (this.status !== 'active' || !(this.phaseAt() >= 4 || this.setPiece())) return;
    // Armor never fires over its own infantry's charge: while a banzai charge or a satchel crawl is on (on the last sandbag,
    // from the moment one forms or a commando is inbound), the watch stands down (the guns come off the pit) and the
    // ground assault is the one threat to answer.
    const last = this.integrity <= 1;
    const assault = this.banzai.some(b => !b.resolved && (b.committed || (last && b.timer < 1.2)))
      || this.troopers.some(t => t.alive && t.commando && (t.state === 'ledge' || last))
      || (last && this.aircraft.some(a => a.alive && a.kind === 'helicopter' && a.commando && !a.commandoDone && a.state !== 'dying' && a.x < 640));
    // Nor does it lay a gun while the sky is the threat (an armed mine drifting onto the pit, a jet on its attack run,
    // and on the last sandbag a rocket or missile just launched): the gunner is on the AA gun, and the next hit must come
    // from up there.
    const air = this.mines.some(m => m.alive && m.armed)
      || this.aircraft.some(a => a.alive && a.kind === 'jet' && a.state === 'flying' && !a.fired)
      || (last && this.enemyProjectiles.some(p => p.alive && !this.isSuppressive(p) && p.kind !== 'tankShell' && dist2(p.x, p.y, PIVOT.x, PIVOT.y) > 340 ** 2));
    if (assault || air) {
      for (const t of this.tanks) if (t.alive && t.state === 'aiming' && t.watch) { t.state = 'driving'; t.watch = false; t.shotCooldown = Math.max(t.shotCooldown, 0.8); }
      return;
    }
    // A watch wind-up yields to any attack launched since: it holds its aim longer so its shell lands a full impact gap
    // after that attack (or comes off its aim when that would hold it too long).
    for (const t of this.tanks) if (t.alive && t.state === 'aiming' && t.watch) this.retimeWatch(t);
    let aiming = 0; for (const t of this.tanks) if (t.alive && t.state === 'aiming') aiming++;
    const want = this.surging() && this.integrity >= 2 ? ARMOR_WATCH.wantSurge : ARMOR_WATCH.want;
    if (aiming >= want) return;
    // A parked hull first (one still creeping in stops to lay its gun), the one that has waited longest.
    let best: Tank | undefined;
    const rank = (t: Tank) => (Math.abs(t.slotX - t.x) > 1 ? 50 : 0) + t.shotCooldown;
    for (const t of this.tanks) {
      if (!t.alive || t.state !== 'driving' || t.x > W - 34 || t.y < GROUND_Y - 40 || this.skidTarget(t) !== null) continue;
      if (!best || rank(t) < rank(best)) best = t;
    }
    if (!best) return;
    const flight = this.shellFlight(best);
    const base = Math.min(UNITS.tankAimTime, this.tune().aim + (this.strain() - 1) * 0.4);
    const lead = this.slotLead(base + flight, ARMOR_WATCH.maxAim + flight, false, true);
    if (lead < 0) return;
    const aim = lead - flight;
    best.state = 'aiming'; best.aimTotal = aim; best.stateTimer = aim; best.vx = 0; best.watch = true;
    this.events.push({ type: 'tankLock', x: best.x, y: best.y });
  }
  private retimeWatch(t: Tank) {
    const imp = this.pendingImpacts(), gnd = this.impactGround, flight = this.shellFlight(t);
    const gap = this.tune().impactGap * Math.min(this.strain(), KEEPER.strainCap);
    let at = this.elapsed + t.stateTimer + flight;
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (let i = 0; i < imp.length; i++) {
        if (this.impactWatch.includes(i)) continue;
        const need = gnd[i] ? Math.max(gap, GROUND_ASSAULT_GAP) : gap;
        if (Math.abs(imp[i]! - at) < need) { at = imp[i]! + need + 0.05; moved = true; }
      }
      if (!moved) break;
    }
    const hold = at - this.elapsed - flight;
    if (hold <= t.stateTimer + 1e-6) return;
    if (hold > ARMOR_WATCH.maxAim + 2.5) { t.state = 'driving'; t.watch = false; t.shotCooldown = Math.max(t.shotCooldown, 0.6); return; }
    t.stateTimer = hold; t.aimTotal = Math.max(t.aimTotal ?? hold, hold);
  }
  /** The set piece opens with an armored push: every tank on the field rolls up to a firing position nearer the ridge. */
  private armoredPush() {
    if (this.pushed || this.status !== 'active' || this.elapsed < SETPIECE.start) return;
    this.pushed = true;
    for (const t of this.tanks) {
      if (!t.alive || t.state !== 'driving') continue;
      const next = this.chooseTankSlot(t, true);
      if (next !== undefined) t.slotX = this.slotWithJitter(t, next);
      t.shotCooldown = Math.min(t.shotCooldown, 1.2);
    }
  }
  /** Soldiers waiting at the cactus form a charge, holding their wind-up until the next free impact slot. */
  private keeperBanzai() {
    if (this.banzai.some(g => !g.committed && !g.resolved)) return false;
    // Soldiers at the cactus, or walking in to it (the wind-up holds until they have arrived).
    const ready = this.troopers.filter(t => t.alive && !t.commando && t.chargeGroup === null && (t.state === 'rallied' || (t.state === 'walking' && t.x > KNOLL_FOOT_X)))
      .sort((a, b) => Number(b.officer) - Number(a.officer) || a.x - b.x);
    if (ready.length < 2) return false;
    const members = ready.slice(0, this.banzaiSize());
    let run = Infinity; for (const t of members) run = Math.min(run, this.runTime(t.x));
    const base = this.banzaiWindup(members.some(t => t.officer));
    const lead = this.slotLead(base + run, KEEPER.maxWindup + this.keeperStretch() + run, true);
    if (lead < 0) return false;
    this.formBanzai(members, lead - run);
    return true;
  }
  /** Early phases: the next squad doubles in from the edge already formed up for its charge. */
  private keeperSquad() {
    if (this.phaseAt() > 2 || this.banzai.some(g => !g.resolved) || this.troopers.filter(t => t.alive && t.march).length >= 2) return false;
    if (this.troopers.filter(t => t.alive).length + 3 > this.limit('infantry')) return false;
    const run = this.runTime(W - 4), base = this.banzaiWindup(false);
    const lead = this.slotLead(base + run, KEEPER.maxWindup + this.keeperStretch() + run, true);
    if (lead < 0) return false;
    const squad = this.spawnSquad(this.phaseAt() === 0 ? 3 : this.banzaiSize());
    if (squad.length < 2) return false;
    this.formBanzai(squad, lead - run);
    this.squadTimer = Math.max(this.squadTimer, 2.4);
    return true;
  }

  // ---- aircraft -------------------------------------------------------------
  private updateAircraft(dt: number) {
    for (const a of this.aircraft) {
      if (!a.alive) continue;
      // Hit flash holds bright for >= 0.14 s after every damaging hit (1 -> 0 over 0.25 s), so stills catch it.
      a.px = a.x; a.py = a.y; a.hitFlash = Math.max(0, a.hitFlash - dt * 4);
      if (a.state === 'dying') { this.updateDying(a, dt); continue; }
      if (a.hp < a.maxHp) {
        a.smokeTimer -= dt;
        if (a.smokeTimer <= 0) {
          a.smokeTimer = 0.06;
          const ox = a.kind === 'transport' ? -18 : 10;
          this.addParticle(a.x + ox, a.y - 4, 'smoke', this.fx.range(10, 40), this.fx.range(-30, -10), 1.0, 4, 12, 'rgba(52,44,40,0.55)');
          if (a.hp <= a.maxHp / 2 && this.fx.next() < 0.6) this.addParticle(a.x + ox, a.y - 2, 'fire', this.fx.range(10, 30), this.fx.range(-20, 0), 0.22, 4, 4, COLORS.fire, true);
        }
      }
      if (a.kind === 'helicopter') this.updateHelicopter(a, dt);
      else if (a.kind === 'transport') this.updateTransport(a, dt);
      else this.updateJet(a, dt);
    }
  }
  // Shot-down aircraft fall nose-down (jets, transports) or spiral (helicopters), trailing dense
  // fire and black smoke, and the bigger ones break apart with mid-air secondary explosions.
  private updateDying(a: Aircraft, dt: number) {
    const burn = (a.burn ?? 0) + dt; a.burn = burn;
    // Once the relief arrives, anything still falling blows apart in the air: no hulk comes down across the victory.
    if (this.status === 'relief' && burn > 0.25 + (a.id % 4) * 0.08) { this.breakUp(a, a.kind === 'transport' ? 1.6 : a.kind === 'jet' ? 1.3 : 1.0); return; }
    if (a.kind === 'helicopter') {
      a.vy += 230 * dt; a.vx = a.vx * (1 - 0.5 * dt) + Math.sin(burn * 9 + a.id) * 140 * dt; a.spin += 9 * dt;
    } else if (a.kind === 'jet') {
      a.vy += 340 * dt; a.vx *= 1 - 0.25 * dt; a.spin += 3.2 * dt;
    } else {
      a.vy += 150 * dt; a.vx *= 1 - 0.35 * dt; a.spin += 1.9 * dt;
    }
    a.x += a.vx * dt; a.y += a.vy * dt;
    a.smokeTimer -= dt;
    if (a.smokeTimer <= 0) {
      a.smokeTimer = 0.04;
      const emitters = a.kind === 'transport' ? 2 : 1;
      for (let e = 0; e < emitters; e++) {
        const ex = a.x + (a.kind === 'transport' ? (e === 0 ? -26 : 22) : this.fx.range(-6, 6)), ey = a.y + this.fx.range(-4, 4);
        this.addParticle(ex, ey, 'fire', this.fx.range(-30, 30) - a.vx * 0.15, this.fx.range(-50, -10) - a.vy * 0.15, this.fx.range(0.28, 0.45), this.fx.range(6, 9), 10, this.fx.next() < 0.35 ? COLORS.fireCore : COLORS.fire, true);
        this.addParticle(ex, ey, 'smoke', this.fx.range(-20, 20) - a.vx * 0.1, this.fx.range(-45, -15), this.fx.range(0.9, 1.3), this.fx.range(6, 9), 13, this.fx.next() < 0.5 ? 'rgba(34,28,26,0.62)' : 'rgba(58,48,42,0.55)');
        if (this.fx.next() < 0.3) this.addParticle(ex, ey, 'spark', this.fx.range(-120, 120), this.fx.range(-160, 20), this.fx.range(0.25, 0.5), 1.6, 0, this.fx.next() < 0.5 ? '#FFF5CC' : '#FFB84D', true);
      }
    }
    if ((a.secondaries ?? 0) > 0) {
      a.secondaryTimer = (a.secondaryTimer ?? 0) - dt;
      if (a.secondaryTimer <= 0) {
        a.secondaries = (a.secondaries ?? 1) - 1; a.secondaryTimer = this.fx.range(0.22, 0.4);
        const span = a.kind === 'transport' ? 50 : 18;
        this.explode(a.x + this.fx.range(-span, span), a.y + this.fx.range(-10, 10), a.kind === 'transport' ? 1.0 : 0.7, 'air', 0.6);
        this.events.push({ type: 'impact', x: a.x, y: a.y, strength: 0.8 });
        for (let i = 0; i < 3; i++) this.addDebris(a.x, a.y, this.fx.range(-150, 150), this.fx.range(-200, -40), this.fx.range(0.9, 1.5), this.fx.range(2.5, 4), i % 2 ? '#2E2620' : '#4A3C30', 'shard');
        this.addChunk(a.x, a.y, a.vx * 0.3 + this.fx.range(-130, 130), this.fx.range(-200, -60), this.fx.range(5, 6.5), 'panel');
      }
    }
    const gy = groundAt(a.x) - (a.kind === 'transport' ? 6 : 2);
    if (a.y >= gy || a.x < -150 || a.x > W + 200) {
      a.alive = false;
      if (a.y >= gy) {
        const big = a.kind === 'transport' ? 2.2 : a.kind === 'jet' ? 1.6 : 1.3;
        this.explode(a.x, gy, big, 'big');
        this.events.push({ type: 'impact', x: a.x, y: gy, strength: big });
        // Burning crash site: a scorched crater (tank-hull wreck decals are reserved for armor).
        this.addDecal(a.x, groundAt(a.x), a.kind === 'transport' ? 34 : 24, 'scorch');
        // Wreckage crushes infantry underneath.
        for (const t of this.troopers) if (t.alive && Math.abs(t.x - a.x) < 34 + big * 8 && t.y > gy - 60) this.killTrooper(t, 'crush');
        for (const t of this.tanks) if (t.alive && Math.abs(t.x - a.x) < 36 && t.state !== 'descending') this.damageTank(t, 1);
      }
    }
  }
  private updateHelicopter(h: Helicopter, dt: number) {
    const active = this.status === 'active';
    if (h.egress === undefined && this.heliDone(h)) { h.egress = 0; h.vy = 0; h.state = 'flying'; h.salvoLeft = 0; }
    if (h.egress !== undefined) { this.climbOut(h, dt); return; }
    const tx = h.dropXs[h.dropsDone];
    let hovering = false;
    const tune = this.tune();
    this.updateStrafe(h, dt);
    if (active && h.state === 'flying' && tx !== undefined && h.x <= tx) {
      if (h.variant === 'gunship') {
        // A gunship pair strikes together: the first on station holds (bounded) until its wingman is on station too.
        const mates = this.strikeMates(h);
        const late = mates.filter(o => { const ox = o.dropXs[o.dropsDone]; return ox === undefined || o.x > ox + 3; });
        // (The opening pair barely waits: its first rockets must get away before the gunner finds it.)
        if (late.length && (h.hold ?? 0) < (this.phaseAt() === 0 ? 0.45 : 3.5)) { h.hold = (h.hold ?? 0) + dt; hovering = true; }
        else {
          const group = [h, ...mates.filter(o => !late.includes(o))];
          let flight = 0; for (const o of group) flight = Math.max(flight, this.rocketFlight(o.x - 24, o.y + 10));
          // (An early strike held its slot on the way in: it only needs the impact gaps, not the launch spacing.)
          const tell = this.gunshipTell();
          if (this.canLaunch(tell + flight, false, false, this.phaseAt() <= 1)) {
            // On the last sandbag a pair strike ripples one rocket fewer per ship (still a wall of fire, still answerable).
            const salvo = group.length > 1 && this.integrity <= 1 ? Math.max(1, tune.salvo - 1) : tune.salvo;
            group.forEach((o, i) => {
              o.state = 'dropTell'; o.dropTell = tell + i * 0.14; o.salvoLeft = salvo; o.hold = 0;
              this.events.push({ type: 'tankLock', x: o.x, y: o.y });
            });
            this.spendThreat(group.length > 1 ? 1.4 : 1);
            this.joinFire(h.strike ?? h.id, tell + flight);
            this.sayOnce('gunship', 'GUNSHIP INBOUND', 'AA fire flinches its salvo.', 2.2);
          } else if ((h.hold ?? 0) < 7) {
            // Gunships hover on station until the attack clock gives them an impact slot (bounded).
            h.hold = (h.hold ?? 0) + dt; hovering = true;
            // While it waits it rakes the knoll foot: suppressive fire that never reaches the pit.
            h.suppress = (h.suppress ?? 0.8) - dt;
            if (h.suppress <= 0 && this.suppressionAllowed()) {
              h.suppress = this.rng.range(1.6, 2.6);
              this.spawnGunshipRocket(h.x - 24, h.y + 10, 0, this.rng.range(340, 470));
            }
          } else h.dropsDone++; // no clear window: break off the attack run
        }
      } else if (!h.commando && this.fieldCount() >= this.capNow()) {
        h.dropsDone++; // the field is at the phase's ceiling: this stick stays aboard
      } else if (!h.commando && !this.dropColumnClear(h)) {
        if (h.x < tx - 90) h.dropsDone++; // never found clear air below: this stick stays aboard
      } else {
        h.state = 'dropTell'; h.dropTell = 0.4;
      }
    }
    if (active && h.state === 'flying' && h.commando && !h.commandoDone && h.x <= BUNKER.x + UNITS.commandoDropOffset) {
      // The carrier holds over the drop zone (bounded) until the satchel's impact slot is clear; the drop-zone marker stays up meanwhile.
      const lead = this.commandoLead(h.x, h.y, 1);
      this.checkingCarrier = h.id;
      const clear = this.canLaunch(lead, false, true);
      this.checkingCarrier = -1;
      if (clear) {
        h.commandoDone = true; this.spawnTrooper(h.x, h.y + 18, true);
        this.events.push({ type: 'commandoWarning', x: h.x, y: h.y }); this.say('COMMANDO DROP', 'Shoot him before he plants the charge!', 1.8);
      } else if ((h.hold ?? 0) > 5) h.commandoDone = true; // no clear window: the drop is called off
      else { h.hold = (h.hold ?? 0) + dt; hovering = true; }
    }
    if (h.state === 'dropTell') {
      if (!active) { h.state = 'flying'; h.salvoLeft = 0; }
      else {
        h.vx = lerp(h.vx, 0, Math.min(1, dt * 8)); h.dropTell -= dt; h.x += h.vx * dt; h.tilt = lerp(h.tilt, h.variant === 'gunship' ? 0.2 : 0.12, dt * 6);
        if (h.dropTell <= 0) {
          if (h.variant === 'gunship') {
            // Rippled salvo (1-3 rockets by phase) on one attack: they share a salvo id (a pair's two salvos share the
            // strike's) and the post-hit grace, so a salvo can cost at most one sandbag, but every rocket must be shot down
            // to avoid it. Ripple offsets by the rockets still to come (independent of the live tuning, which can change
            // mid-salvo when the final crescendo begins): the last rocket of every salvo flies straight at the pit.
            const left = Math.max(1, Math.round(h.salvoLeft ?? 1));
            this.spawnGunshipRocket(h.x - 24, h.y + 10, ([0, -12, 10] as const)[(left - 1) % 3]!, undefined, h.strike ?? h.id);
            this.events.push({ type: 'missileRelease', x: h.x, y: h.y });
            h.salvoLeft = Math.max(0, (h.salvoLeft ?? 1) - 1);
            // (Late salvos ripple faster: a pair's whole salvo is in the air at once, a wall of rockets to shoot down. On the
            // last sandbag they ripple at the gentler early pace.)
            if (h.salvoLeft > 0) { h.dropTell = this.phaseAt() >= 3 && this.integrity >= 2 ? 0.12 : 0.24; }
            else { h.dropsDone++; h.state = 'flying'; }
          } else {
            const officer = h.dropXs.length === 3 && h.dropsDone === h.dropXs.length - 1;
            const stick = h.commando ? 1 : Math.max(1, Math.min(h.stick ?? 1, this.capNow() - this.fieldCount()));
            for (let i = 0; i < stick; i++) this.spawnTrooper(h.x + i * 12, h.y + 18, false, officer && i === 0, i * 0.22, h.id);
            h.dropsDone++; h.state = 'flying';
          }
        }
      }
    } else if (hovering || (this.status === 'lost' && h.variant === 'gunship')) {
      // (Position lost: a gunship loiters over the field, nose up, before it too climbs away.)
      h.vx = lerp(h.vx, 0, Math.min(1, dt * (hovering ? 3 : 1.2))); h.x += h.vx * dt; h.tilt = lerp(h.tilt, hovering ? 0.06 : 0.14, dt * 4);
    } else {
      // Never overtake (and overlap) the airframe ahead at this altitude: match its speed, and drop back to open the gap
      // when the altitude search could not find a way past it.
      const lead = this.laneLeader(h);
      const close = lead !== undefined && h.x - lead.x < this.airBox(h)[0] + this.airBox(lead)[0] + 6;
      const want = lead ? Math.max(-h.speed, Math.min(0, lead.vx + (close ? 28 : 0))) : -h.speed;
      h.vx = lerp(h.vx, want, Math.min(1, dt * (lead ? 6 : 2))); h.x += h.vx * dt; h.tilt = lerp(h.tilt, -0.08, dt * 3);
    }
    // Stay clear of other airframes: altitude first (the airspace search below), speed second (the leader rule above).
    const base = this.heliBaseY(h);
    h.dodge = lerp(h.dodge ?? 0, this.heliDodge(h, base), Math.min(1, dt * 3.2));
    h.y = base + h.dodge + Math.sin(this.elapsed * 2.1 + h.id) * 2.5;
    if (h.x < -90) h.alive = false;
  }
  /**
   * Combined fire (AIR ALARM on; from HEAVY DROP a second tank joins a tank's shot as a two-gun battery): a parked, loaded
   * tank lays its gun to land its shell with a gunship salvo (or the other tank's shell), a beat after it. Its wind-up and the salvo are one strike (one attack on the clock, at most one sandbag), so the gunner
   * has the rockets and the shell inbound at once: the lethal side of the fight climbs without hits arriving faster.
   */
  private joinFire(strike: number, impactIn: number, fromPhase = 2) {
    if (this.phaseAt() < fromPhase || this.status !== 'active' || this.integrity <= 1) return;
    let best: Tank | undefined, bestAim = 0;
    for (const t of this.tanks) {
      if (!t.alive || t.state !== 'driving' || t.x > W - 34 || t.y < GROUND_Y - 40 || t.shotCooldown > 2.5 || this.skidTarget(t) !== null) continue;
      const aim = impactIn + 0.35 - this.shellFlight(t);
      if (aim < 1.3 || aim > 4.2) continue;
      if (!best || t.shotCooldown < best.shotCooldown) { best = t; bestAim = aim; }
    }
    if (!best) return;
    best.state = 'aiming'; best.aimTotal = bestAim; best.stateTimer = bestAim; best.vx = 0; best.watch = false; best.strike = strike;
    this.events.push({ type: 'tankLock', x: best.x, y: best.y });
  }
  /**
   * Gunship salvo wind-up (s). The early gunships (CONTACT, HEAVY DROP) wind up faster, so their rockets get away before
   * the gunner can knock them down: the first lethal rounds of the fight are in the air early, and each is answered by
   * shooting it down (a rocket takes ~3 s to reach the pit).
   */
  private gunshipTell() { return ([0.5, 1.0] as const)[this.phaseAt()] ?? GUNSHIP_TELL; }
  /** Wingmen of a coordinated gunship strike that have not attacked yet. */
  private strikeMates(h: Helicopter) {
    const out: Helicopter[] = [];
    if (h.strike === undefined) return out;
    for (const o of this.aircraft) {
      if (o !== h && o.alive && o.kind === 'helicopter' && o.strike === h.strike && o.state === 'flying' && o.egress === undefined && o.dropsDone === 0) out.push(o);
    }
    return out;
  }
  /**
   * The helicopter's job is done and it should climb away: every stick dropped (troop ships, once past EGRESS.heliX), the
   * commando out, the salvo fired or the run broken off (gunships); the position lost (everyone but the gunships, which
   * loiter over the field).
   */
  private heliDone(h: Helicopter) {
    if (h.state === 'dying') return false;
    if (this.status === 'lost') return h.variant !== 'gunship' || !this.loiters(h);
    if (this.status !== 'active' || h.state !== 'flying') return false;
    if (h.commando) return h.commandoDone && h.x < BUNKER.x + UNITS.commandoDropOffset + 60;
    if (h.dropsDone < h.dropXs.length) return false;
    return h.x < (h.variant === 'gunship' ? EGRESS.gunshipX : EGRESS.heliX);
  }
  /**
   * Position lost: the two gunships nearest the ridge loiter over the overrun, nose up; every other ship breaks away.
   */
  private loiters(h: Helicopter) {
    let rank = 0;
    for (const o of this.aircraft) {
      if (o === h || !o.alive || o.kind !== 'helicopter' || o.variant !== 'gunship' || o.state === 'dying' || o.x < 150 || o.x > 820) continue;
      if (o.x < h.x) rank++;
    }
    return h.x >= 150 && h.x <= 820 && rank < 2;
  }
  /**
   * Position lost: a ship breaks away at its own pace, holding its altitude well below the telegram band at the top of the
   * frame (it never climbs over the debrief), so the sky over the overrun clears: one already over the ridge runs on out to
   * the left, nose down; the rest back off to the right, nose high.
   */
  private breakAway(h: Helicopter, dt: number) {
    const e = (h.egress ?? 0) + dt; h.egress = e;
    if (h.breakLeft === undefined) h.breakLeft = h.x < 420;
    const sp = (150 + (h.id % 4) * 22) * clamp(e / 0.7, 0.3, 1) * (h.breakLeft ? -1 : 1);
    h.vx = lerp(h.vx, sp, Math.min(1, dt * 2.6));
    const floor = 132 + (h.id % 3) * 14;
    h.vy = lerp(h.vy, h.y < floor ? 45 : 0, Math.min(1, dt * 2));
    h.x += h.vx * dt; h.y += h.vy * dt;
    h.tilt = lerp(h.tilt, h.breakLeft ? -0.16 : 0.16 + (h.id % 3) * 0.04, Math.min(1, dt * 3));
    if (h.x > W + 100 || h.x < -100) h.alive = false;
  }
  /**
   * Climb-out: nose down, accelerating up and away off the top of the frame (it levels off for a moment rather than climb
   * into a transport above it). Once the position is lost a ship breaks away instead (see breakAway).
   */
  private climbOut(h: Helicopter, dt: number) {
    if (this.status === 'lost') { this.breakAway(h, dt); return; }
    const e = (h.egress ?? 0) + dt; h.egress = e;
    // It never climbs into another airframe: with one just above (in its path up), it holds level (or, under another ship
    // that is itself climbing away, climbs gently) and eases off to let that one draw ahead, then climbs out behind it.
    const above = this.climbBlocker(h);
    // (Nor up through a chute or an air mine drifting down: it dips and slips under it instead.)
    const chute = this.chuteOverhead(h);
    const climb = chute ? -26 : EGRESS.heliClimb * clamp(e / 0.6, 0.3, 1) * (!above ? 1 : above.egress !== undefined && above.vy < -20 ? 0.3 : 0);
    h.vy = lerp(h.vy, -climb, Math.min(1, dt * 3.5));
    let speed = Math.max(EGRESS.heliSpeed, h.speed);
    // (It drops back behind a blocker ahead of it; one coming up from behind it is left to pass, and from under a transport
    // running out behind it, it pulls ahead so it can climb out in front of it.)
    if (above && above.x < h.x) speed *= 0.55;
    else if (above && above.kind === 'transport') speed *= 1.45;
    // ...and never runs up behind (into) an airframe ahead of it at its altitude.
    const lead = this.laneLeader(h, true);
    if (lead) speed = Math.min(speed, Math.max(0, -lead.vx) * (h.x - lead.x < this.airBox(h)[0] + this.airBox(lead)[0] ? 0.8 : 1));
    h.vx = lerp(h.vx, -speed, Math.min(1, dt * 2.5));
    h.x += h.vx * dt; h.y += h.vy * dt;
    h.tilt = lerp(h.tilt, -0.15, Math.min(1, dt * 3));
    if (h.y < EGRESS.gone || h.x < -90) h.alive = false;
  }
  /**
   * A chute, air mine or tank canopy just above (or on) a climbing helicopter, in its way up over the next half second. Over
   * the left third it climbs on regardless (it never crosses the sky above the pit).
   */
  private chuteOverhead(h: Helicopter) {
    if (h.x < 380) return false;
    const [hw, hh] = this.airBox(h);
    const hit = (ox: number, oy: number, ow: number, oh: number) => ox - h.x < hw + ow + 4 && h.x - ox < hw + ow + 4 - h.vx * 0.5 && h.y - oy > -(hh + oh) && h.y - oy < hh + oh + 30;
    for (const t of this.troopers) if (t.alive && t.carrier !== h.id && (t.state === 'parachute' || t.state === 'falling') && hit(t.x, t.y - 14, AIRSPACE.chute[0], AIRSPACE.chute[1])) return true;
    for (const m of this.mines) if (m.alive && hit(m.x, m.y - 14, AIRSPACE.mine[0], AIRSPACE.mine[1])) return true;
    for (const t of this.tanks) if (t.alive && t.state === 'descending' && hit(t.x, t.y - 30, 30, 46)) return true;
    return false;
  }
  /**
   * What blocks a climbing-out airframe's path up, if anything: an airframe just above it (it would climb into it) or a
   * jet about to streak through the band it is climbing into (jets still announced off-screen included).
   */
  private climbBlocker(a: Aircraft): Aircraft | undefined {
    const [hw, hh] = this.airBox(a);
    for (const o of this.aircraft) {
      if (o === a || !o.alive || o.state === 'dying') continue;
      const [ow, oh] = this.airBox(o);
      if (o.kind === 'jet') {
        if (this.status !== 'active') continue;
        // (Only while still below the jet's band: once in it, the quickest way clear is up and through.)
        const jx = o.state === 'warning' ? W + 80 : o.x, ahead = jx - a.x;
        if (ahead > -ow - hw && ahead < 600 && a.y - hh > o.y + oh - 2 && a.y - hh - o.y < 70 + oh) return o;
        continue;
      }
      if (Math.abs(o.x - a.x) < hw + ow + 8 && o.y < a.y && a.y - o.y < hh + oh + 26) {
        // (A transport running out from behind it is only a block if it would arrive before the ship has climbed clear
        // of its altitude: otherwise the ship climbs out ahead of it instead of crawling level across the ridge under it.)
        if (o.kind === 'transport' && o.egress !== undefined && o.x > a.x) {
          const reach = (o.x - a.x - (hw + ow)) / Math.max(1, a.vx - o.vx), clear = (a.y + hh - (o.y - oh)) / EGRESS.heliClimb;
          if (reach > clear + 0.25) continue;
        }
        return o;
      }
    }
    return undefined;
  }
  /**
   * Airspace search: the altitude offset (one of AIRSPACE.steps, inside AIRSPACE.heliBand) at which this helicopter's
   * silhouette stays clear of every airframe it must yield to (older helicopters, transports, a gunship holding on station,
   * burning wrecks), looking half a second ahead; a small penalty keeps it on its lane and its current offset.
   */
  private heliDodge(h: Helicopter, base: number) {
    const [hw, hh] = this.airBox(h), cur = h.dodge ?? 0;
    const holding = (o: Aircraft) => o.kind === 'helicopter' && (o.state === 'dropTell' || Math.abs(o.vx) < 30);
    let best = cur, bestCost = Infinity;
    const steps = AIRSPACE.steps;
    for (let k = -1; k < steps.length; k++) {
      const c = k < 0 ? cur : steps[k]!;
      const y = base + c;
      if (k >= 0 && (y < AIRSPACE.heliBand[0] || y > (h.variant === 'gunship' ? AIRSPACE.gunshipFloor : AIRSPACE.heliBand[1]))) continue;
      let cost = Math.abs(c) * 0.9 + Math.abs(c - cur) * 0.6;
      for (const o of this.aircraft) {
        if (o === h || !o.alive || o.kind === 'jet') continue;
        const wreck = o.state === 'dying';
        // Newer airframes yield to older ones; transports, wrecks and gunships holding on station never yield.
        if (!wreck && o.kind === 'helicopter' && o.id > h.id && !(holding(o) && !holding(h))) continue;
        const [ow, oh] = wreck ? [46, 40] : this.airBox(o);
        for (const T of [0, 0.5]) {
          const ix = hw + ow + 6 - Math.abs(h.x + h.vx * T - (o.x + o.vx * T));
          const iy = hh + oh + 3 - Math.abs(y - (o.y + (wreck ? o.vy * T : 0)));
          // (Another airframe weighs far more than a chute: a ship never dodges a canopy into a hull.)
          if (ix > 0 && iy > 0) cost += ix * iy * (wreck ? 8 : 4);
        }
      }
      // Nor through a chute (another ship's stick, an air mine on its drogue, a tank under its canopy): the ship steps up
      // or down a band rather than run its rotor through a canopy.
      for (const t of this.troopers) {
        if (!t.alive || t.carrier === h.id || (t.state !== 'parachute' && t.state !== 'falling')) continue;
        cost += 0.5 * this.chuteCost(h, hw, hh, y, t.x, t.y - 14, t.vx, t.vy, AIRSPACE.chute[0], AIRSPACE.chute[1]);
      }
      for (const m of this.mines) if (m.alive) cost += 0.6 * this.chuteCost(h, hw, hh, y, m.x, m.y - 14, m.vx, m.vy, AIRSPACE.mine[0], AIRSPACE.mine[1]);
      for (const t of this.tanks) if (t.alive && t.state === 'descending') cost += 0.6 * this.chuteCost(h, hw, hh, y, t.x, t.y - 30, t.vx, 88, 30, 46);
      if (cost < bestCost - 1e-6) { bestCost = cost; best = c; }
    }
    return best;
  }
  /** Airspace cost of a helicopter at altitude y against a falling chute (box centre ox, oy; half extents ow, oh), now and 0.5 s on. */
  private chuteCost(h: Helicopter, hw: number, hh: number, y: number, ox: number, oy: number, ovx: number, ovy: number, ow: number, oh: number) {
    let cost = 0;
    for (const T of [0, 0.5]) {
      const ix = hw + ow + 4 - Math.abs(h.x + h.vx * T - (ox + ovx * T));
      const iy = hh + oh + 2 - Math.abs(y - (oy + ovy * T));
      if (ix > 0 && iy > 0) cost += ix * iy * 1.5;
    }
    return cost;
  }
  /**
   * A troop ship only opens its door over clear air: no airframe in the drop column below it (its stick would fall through
   * a rotor). It flies on a little and tries again; past that it keeps the stick aboard.
   */
  private dropColumnClear(h: Helicopter) {
    for (const o of this.aircraft) {
      if (o === h || !o.alive || o.state === 'dying' || o.kind === 'jet') continue;
      const [ow] = this.airBox(o), dy = o.y - h.y;
      if (dy > 12 && dy < 170 && Math.abs(o.x + o.vx * 0.6 - h.x) < ow + 22) return false;
    }
    return true;
  }
  /** Altitude before collision avoidance: the lane plus a slow weave (bands, not lines); troop ships dip to drop. */
  private heliBaseY(h: Helicopter) {
    const weave = h.variant === 'gunship' ? Math.sin(this.elapsed * 0.7 + h.id) * 4 : Math.sin(this.elapsed * 0.55 + h.id * 1.7) * 7;
    return h.lane + weave + (h.state === 'dropTell' && h.variant === 'troop' ? 8 : 0);
  }
  private updateTransport(t: Transport, dt: number) {
    const active = this.status === 'active';
    if (active && t.state === 'flying' && !t.cargoReleased && t.x <= t.releaseX) {
      // Armor is never dropped onto armor: the ramp only opens over clear ground (a little further on if not).
      const dropX = t.x + 20 * TRANSPORT_SCALE;
      // (A chute still in the air needs a full hull of room; landed armor on either depth lane a little over half a hull.)
      const clear = this.tanks.every(o => {
        if (!o.alive) return true;
        const air = o.state === 'descending' || o.state === 'hardFall', gap = air ? TANK_SEPARATION + 12 : TANK_CROSS_GAP + 22;
        return Math.abs(o.x - dropX) >= gap && (air || Math.abs(o.slotX - dropX) >= gap);
      });
      if (clear) { t.state = 'dropTell'; t.tell = 0.7; this.events.push({ type: 'transportDrop', x: t.x, y: t.y }); }
      else if (t.x > 520) t.releaseX = t.x - 14;
      else t.cargoReleased = true; // no clear ground left on the flat: the armor stays aboard
    }
    // Air mines go out after the armor (AIR ALARM onward), one by one over the middle of the field.
    // (Out of the rear ramp, behind the transport, and only over clear air: never onto a helicopter flying below.)
    if (active && this.elapsed >= PHASE_TIME.airAlarm && t.state === 'flying' && t.egress === undefined && t.cargoReleased && (t.mines ?? 0) > 0 && t.x <= Math.min(t.releaseX - 70, 700)
      && this.mineColumnClear(t.x + 40 * TRANSPORT_SCALE, t.y)) {
      t.mines = (t.mines ?? 1) - 1; t.mineReleased = true;
      this.releaseAirMine(t.x + 40 * TRANSPORT_SCALE, t.y + 22 * TRANSPORT_SCALE);
      if ((t.mines ?? 0) > 0) t.releaseX = t.x - this.rng.range(140, 200) + 70;
    }
    if (t.state === 'dropTell') {
      if (!active) { t.state = 'flying'; }
      else {
        t.vx = lerp(t.vx, -55, Math.min(1, dt * 4)); t.tell -= dt;
        if (t.tell <= 0) {
          this.spawnTank(t.x + 20 * TRANSPORT_SCALE, t.y + 26 * TRANSPORT_SCALE);
          t.cargoDropped = (t.cargoDropped ?? 0) + 1; t.state = 'flying';
          if (t.cargoDropped >= (t.cargo ?? 1)) t.cargoReleased = true;
          else t.releaseX = t.x - this.rng.range(110, 150);
        }
      }
    } else if (t.egress !== undefined) {
      // Run-out: its job done, it opens the throttle and flies out to the left level at its cruise altitude, never climbing
      // into the caption strip (its fin stays below EGRESS.transportFinTop, so the whole airframe is always in frame); over
      // the ridge it passes far above the pit. It never runs up behind another transport.
      const e = t.egress + dt; t.egress = e;
      // (One cruising up in the caption strip already, as the attract demo flies them behind its title, climbs away off the
      // top instead.)
      if ((t.alt ?? t.y) < EGRESS.transportFinTop + TRANSPORT_FIN - 1) {
        t.vy = lerp(t.vy, -EGRESS.transportClimb * clamp(e / 1.2, 0.2, 1), Math.min(1, dt * 2));
        t.vx = lerp(t.vx, -EGRESS.transportSpeed, Math.min(1, dt * 1.5));
        t.x += t.vx * dt; t.y += t.vy * dt; t.alt = t.y; t.tilt = lerp(t.tilt, 0.07, Math.min(1, dt * 2));
        if (t.y < EGRESS.gone - 12 || t.x < -160) t.alive = false;
        return;
      }
      // (Nor over a helicopter climbing away through its altitude: it eases off behind it until that one is clear.)
      let lead: Aircraft | undefined, need = 0;
      const [tw, th] = this.airBox(t);
      for (const o of this.aircraft) {
        if (o === t || !o.alive || o.kind === 'jet' || o.state === 'dying' || o.x >= t.x) continue;
        const [ow, oh] = this.airBox(o), gap = o.kind === 'transport' ? 230 : tw + ow + 16;
        // (A ship holding level below it, waiting for it to pass, is flown over.)
        const near = o.kind === 'transport' ? Math.abs((o.alt ?? o.y) - (t.alt ?? t.y)) < 80 : Math.abs(o.y - t.y) < th + oh - 4;
        if (near && t.x - o.x < gap + 30 && (!lead || o.x > lead.x)) { lead = o; need = gap; }
      }
      const cruise = this.status === 'lost' ? 165 + (t.id % 3) * 15 : EGRESS.transportSpeed;
      const want = lead && t.x - lead.x < need ? Math.min(cruise, Math.max(0, -lead.vx)) : cruise;
      t.vx = lerp(t.vx, -want, Math.min(1, dt * clamp(e / 1.5, 0.4, 1.2)));
      t.vy = 0; t.x += t.vx * dt;
      const alt = Math.max(t.alt ?? t.y, EGRESS.transportFinTop + TRANSPORT_FIN);
      t.y = lerp(t.y, alt + Math.sin(this.elapsed * 0.45 + t.id) * 3, Math.min(1, dt * 1.6));
      t.tilt = lerp(t.tilt, -0.03, Math.min(1, dt * 2));
      if (t.x < -170) t.alive = false;
      return;
    } else {
      // Never closes on a slower transport ahead at a similar altitude (one slowing to drop its cargo): it holds a full
      // airframe and a half of air behind it. Nor does it run over a helicopter ahead that is climbing away under it.
      let lead: Aircraft | undefined, gap = 0;
      const [tw, th] = this.airBox(t);
      for (const o of this.aircraft) {
        if (o === t || !o.alive || o.state === 'dying' || o.kind === 'jet' || o.x >= t.x || (o.kind === 'transport' && o.egress !== undefined)) continue;
        const [ow, oh] = this.airBox(o);
        const need = o.kind === 'transport' ? 250 : tw + ow + 10;
        const near = o.kind === 'transport' ? Math.abs((o.alt ?? o.y) - (t.alt ?? t.y)) < 80 : Math.abs(o.y - t.y) < th + oh + 2;
        if (near && t.x - o.x < need && (!lead || o.x > lead.x)) { lead = o; gap = o.kind === 'transport' ? 215 : tw + ow + 4; }
      }
      const want = lead ? Math.max(-t.speed, Math.min(0, lead.vx + (t.x - lead.x < gap ? 16 : 0))) : -t.speed;
      t.vx = lerp(t.vx, want, Math.min(1, dt * (lead ? 3 : 1.5)));
    }
    t.x += t.vx * dt;
    // Sinks a little while the ramp is open, then climbs back to cruise.
    const want = (t.alt ?? t.y) + (t.state === 'dropTell' ? 10 : 0) + Math.sin(this.elapsed * 0.45 + t.id) * 4;
    t.y = lerp(t.y, want, Math.min(1, dt * 1.6));
    t.tilt = lerp(t.tilt, 0, Math.min(1, dt * 2));
    if (t.x < -160) t.alive = false;
    // Its cargo and mines away (or the position lost), it climbs out before it reaches the left third of the sky.
    if (t.state === 'flying' && t.egress === undefined && (this.status === 'lost' || (active && t.cargoReleased && ((t.mines ?? 0) === 0 || t.x < 470) && t.x < EGRESS.transportX))) {
      t.egress = 0; t.vy = 0;
    }
  }
  /**
   * Air mine under a drogue chute. Armed mines (when the attack clock has an impact slot free) drift
   * onto the gun pit and must be shot down; the rest drift down harmlessly onto the knoll foot.
   */
  /** No helicopter in the fall column below a mine released at (x, y), now or over the next second. */
  private mineColumnClear(x: number, y: number) {
    for (const a of this.aircraft) {
      if (!a.alive || a.state === 'dying' || a.kind !== 'helicopter') continue;
      const dy = a.y - y;
      if (dy > 0 && dy < 230 && Math.min(Math.abs(a.x - x), Math.abs(a.x + a.vx - x)) < this.airBox(a)[0] + AIRSPACE.mine[0] + 10) return false;
    }
    return true;
  }
  private releaseAirMine(mx: number, my: number) {
    const vy = this.rng.range(27, 32);
    const fall = (x: number) => (groundAt(x) - 10 - my) / vy;
    // Armed mines come down on the front lip of the pit, so interceptions burst over the slope, not on the sandbags.
    const armedX = BUNKER.x + this.rng.range(52, 96);
    // The first mines of AIR ALARM drift down onto the slope (they teach the drop line and the chain blast); armed
    // mines join the attack clock once the opening jet run is over.
    const armed = mx > armedX + 160 && this.elapsed >= PHASE_TIME.airAlarm + 9 && this.canLaunch(fall(armedX));
    const landX = armed ? armedX : Math.min(mx - 30, this.rng.range(345, 480));
    const vx = Math.min(-12, (landX - mx) / fall(landX));
    this.mines.push({ id: this.id(), kind: 'airMine', x: mx, y: my, px: mx, py: my, vx, vy, alive: true, pulse: 0, armed, landX, drift: 0 });
    if (armed) this.spendThreat(0.5);
    this.events.push({ type: 'airMineDrop', x: mx, y: my });
    this.sayOnce('airMine', 'AIR MINE!', 'Shoot it near enemies for a chain blast.', 2.4);
  }
  private updateJet(j: Jet, dt: number) {
    if (j.state === 'warning') {
      if (this.status !== 'active') { j.alive = false; return; }
      j.warning -= dt; if (j.warning <= 0) { j.state = 'flying'; j.x = W + 80; j.px = j.x; } return;
    }
    j.x += j.vx * dt;
    if (this.status === 'active' && !j.fired) {
      // Lock and release well out over the field so the missile's whole approach is readable. A twin-missile pair is one
      // attack: only the first of the pair to lock spends the launch spacing.
      if (!j.lockStarted && j.x < PIVOT.x + 680) {
        const mate = j.strike !== undefined && this.aircraft.some(o => o !== j && o.alive && o.kind === 'jet' && o.strike === j.strike && o.lockStarted);
        j.lockStarted = true; j.lock = 0.38; if (!mate) this.spendThreat(0.6);
      }
      if (j.lockStarted) {
        j.lock -= dt;
        if (j.lock <= 0) {
          this.spawnMissile(j.x - 20, j.y + 8); j.fired = true; this.events.push({ type: 'missileRelease', x: j.x, y: j.y });
          const m = this.enemyProjectiles[this.enemyProjectiles.length - 1];
          if (m && m.kind === 'missile' && j.strike !== undefined) m.salvo = j.strike;
        }
      }
    }
    // Attack profile: level run-in, a shallow dive through the lock, then a hard pull-up after release. Once the position
    // is lost the jets break off and climb away off the top of the frame.
    const lost = this.status === 'lost';
    // (The lock dive stays shallow over a transport, so the jet never cuts through its fin.)
    const over = j.lockStarted && !j.fired && this.aircraft.some(a => a.alive && a.kind === 'transport' && a.state !== 'dying' && a.x < j.x + 60 && a.x > j.x - 360 && a.y - j.y < 70);
    // (Position lost: the jets break off level, low under the telegram band, and streak out of the frame.)
    const want = lost ? Math.max(0, 106 - j.altitude) : j.fired ? -14 : j.lockStarted ? (over ? 2 : 16) : 0;
    j.dive = lerp(j.dive ?? 0, want, Math.min(1, dt * (lost ? 1.5 : j.fired ? 1.6 : 3.2)));
    const prevY = j.y;
    // Never climbs into the caption strip at the top of the frame.
    j.y = Math.max(SKY.jetCeiling, j.altitude + j.dive);
    j.tilt = lerp(j.tilt, clamp((prevY - j.y) / Math.max(1e-3, dt) / Math.max(1, -j.vx), -0.25, 0.25), Math.min(1, dt * 6));
    if (j.x < -130 || j.y < -50) j.alive = false;
  }

  // ---- infantry ---------------------------------------------------------------
  private spawnTrooper(x: number, y: number, commando: boolean, officer = false, fallDelay = 0, carrier?: number) {
    if (!commando && this.troopers.filter(t => t.alive).length >= this.limit('infantry')) return;
    // A commando steers his chute onto the knoll's right slope (x ~240-265), so his satchel crawl ends inside
    // the mortar's reach from its closest aim point; a drifting stick spreads out.
    const drift = commando ? this.rng.range(-3, 1.5) : this.rng.range(-8, 4);
    const id = this.id(), lane = this.pickLane(x);
    this.troopers.push({
      id, kind: 'trooper', x, y, px: x, py: y, vx: commando ? this.rng.range(-8, -2) : this.rng.range(-20, -6), vy: 60, alive: true, state: 'falling', stateTimer: 0.3 + fallDelay, canopy: 0, fallStartY: y, drift,
      chargeGroup: null, slot: -1, depth: this.laneDepth(lane, id), lane, phase: this.rng.range(0, TAU), swing: 0, commando, officer, speedMult: this.rng.range(0.90, 1.12),
      ...(carrier !== undefined ? { carrier } : {})
    });
  }
  private isGround(t: Trooper) { return t.state !== 'falling' && t.state !== 'parachute' && t.state !== 'hardFall' && t.state !== 'dead'; }
  /** Depth offset for a lane: the lane's base plus a stable ±1.5 px jitter per soldier. */
  laneDepth(lane: number, id: number) { return (GROUND_LANES[lane] ?? 0) + ((((id * 7919) % 13) / 12) - 0.5) * 3; }
  /** Least crowded ground lane around x (ties broken by the gameplay rng). */
  private pickLane(x: number) {
    const n = [0, 0, 0];
    for (const o of this.troopers) if (o.alive && this.isGround(o) && Math.abs(o.x - x) < 70) n[o.lane]!++;
    const min = Math.min(n[0]!, n[1]!, n[2]!);
    const opts = [0, 1, 2].filter(i => n[i] === min);
    return opts[Math.min(opts.length - 1, Math.floor(this.rng.next() * opts.length))]!;
  }
  // Rally crowd at the cactus: a grid of RALLY_COLS columns x 3 depth lanes, each lane staggered in x,
  // so a crowd of 15+ stays individually countable. Slot s -> column floor(s / 3), lane s % 3.
  slotLane(slot: number) { return slot % 3; }
  slotX(slot: number) { return RALLY_X + Math.floor(slot / 3) * RALLY_COL_GAP + RALLY_LANE_DX[slot % 3]!; }
  /** Nearest-to-the-cactus free slot whose lane is clear between the soldier and the slot (no walking through a rallied man). */
  private freeSlot(t: Trooper) {
    const used = new Set<number>();
    for (const o of this.troopers) if (o.alive && o !== t && o.slot >= 0) used.add(o.slot);
    // The grid grows a column during the final crescendo (more infantry allowed); slot s -> column floor(s / 3).
    const n = Math.max(RALLY_COLS * 3, this.limit('infantry'));
    let fallback = -1, fallbackD = Infinity;
    for (let s = 0; s < n; s++) {
      if (used.has(s)) continue;
      const sx = this.slotX(s), lane = this.slotLane(s);
      const d = Math.abs(sx - t.x) + (lane === t.lane ? 0 : 6);
      if (d < fallbackD) { fallback = s; fallbackD = d; }
      const lo = Math.min(sx, t.x) + 4, hi = Math.max(sx, t.x) - 4;
      let clear = true;
      for (const o of this.troopers) {
        if (!o.alive || o === t || o.lane !== lane || (o.state !== 'rallied' && o.state !== 'windup')) continue;
        if (o.x > lo && o.x < hi) { clear = false; break; }
      }
      if (clear) return s;
    }
    return fallback >= 0 ? fallback : n - 1;
  }
  /** Keep `spacing` px behind the nearest soldier ahead in the same lane (moving the same way): no overtaking through a man. */
  private laneSpaced(t: Trooper, nx: number, dir: number, spacing: number, states: ReadonlyArray<Trooper['state']>) {
    let out = nx;
    for (const o of this.troopers) {
      if (o === t || !o.alive || o.lane !== t.lane || !states.includes(o.state)) continue;
      // Only queue behind soldiers heading the same way (two walkers meeting head-on just pass).
      if (o.state === 'walking' && o.slot >= 0 && Math.sign(this.slotX(o.slot) - o.x) !== dir) continue;
      const ahead = (o.x - t.x) * dir;
      if (ahead <= 0) continue;
      const limit = o.x - dir * spacing;
      if (dir < 0 ? out < limit : out > limit) out = dir < 0 ? Math.min(t.x, limit) : Math.max(t.x, limit);
    }
    return out;
  }

  private updateTroopers(dt: number) {
    const speed = this.elapsed < PHASE_TIME.heavyDrop ? 66 : this.elapsed < PHASE_TIME.combinedArms ? 70 : 76;
    const lost = this.status === 'lost';
    for (const t of this.troopers) {
      if (!t.alive) continue;
      t.px = t.x; t.py = t.y; t.phase += dt;
      const floor = groundAt(t.x) - UNITS.trooperH;
      // Depth eases onto the soldier's lane (lane changes while walking to a rally slot read as a sidestep).
      if (this.isGround(t)) t.depth = lerp(t.depth, this.laneDepth(t.lane, t.id), Math.min(1, dt * 3));
      switch (t.state) {
        case 'falling':
          t.stateTimer -= dt; t.vy += 260 * dt; t.x += t.vx * dt; t.y += t.vy * dt;
          if (t.stateTimer <= 0) { t.state = 'parachute'; t.canopy = 0.01; }
          break;
        case 'parachute':
          t.canopy = Math.min(1, t.canopy + dt * 5.5);
          t.vy = lerp(t.vy, t.commando ? 40 : 46, dt * 4); t.vx = lerp(t.vx, t.drift, dt * 1.2);
          t.swing = Math.sin(t.phase * 2.4) * 0.22 * t.canopy;
          t.x += t.vx * dt; t.y += t.vy * dt;
          if (t.y >= floor) this.land(t, false);
          break;
        case 'hardFall':
          t.vy += 520 * dt; t.y += t.vy * dt; t.x += t.vx * dt; t.swing += dt * 9;
          for (const o of this.troopers) {
            if (o !== t && o.alive && o.state === 'parachute' && o.canopy > 0.35 && Math.abs(o.x - t.x) < 18 && Math.abs((o.y - 22) - t.y) < 22) {
              this.cutCanopy(o);
              if (this.status === 'active') this.didDominoOrCrush = true;
              this.sayMinor('DOMINO CUT!', 'A falling body cut the chute below.', 1.2);
            }
          }
          if (t.y >= floor) this.land(t, true);
          break;
        case 'stunned':
          t.stateTimer -= dt;
          if (t.stateTimer <= 0) {
            if (lost && !t.commando) this.joinOverrun(t);
            else if (t.commando && t.x < KNOLL_FOOT_X - 120) { t.state = 'ledge'; t.stateTimer = UNITS.commandoLedgeTime; }
            else {
              const grp = t.chargeGroup !== null ? this.banzai.find(b => b.id === t.chargeGroup && !b.resolved) : undefined;
              t.state = grp?.committed ? (t.x <= KNOLL_FOOT_X ? 'climbing' : 'charging') : grp ? 'windup' : 'walking';
            }
          }
          break;
        case 'walking': {
          if (lost) { this.joinOverrun(t); break; }
          if (this.status === 'relief' && (t.goalX !== undefined || t.x >= STAGING_X)) {
            // The reserve holds the staging area (and doubles in to it).
            const gx = t.goalX ?? t.x, sp = speed * 1.9;
            if (Math.abs(gx - t.x) <= sp * dt) { t.x = gx; t.vx = 0; t.march = false; t.state = 'rallied'; }
            else { t.vx = Math.sign(gx - t.x) * sp; t.x += t.vx * dt; }
            t.y = groundAt(t.x) - UNITS.trooperH;
            break;
          }
          // (A man whose squad is forming a charge steps out to his jump-off spot instead of a rally slot.)
          if (t.formX === undefined && t.slot < 0) { t.slot = this.freeSlot(t); t.lane = this.slotLane(t.slot); }
          const goal = t.formX ?? this.slotX(t.slot), dir = Math.sign(goal - t.x), sp = speed * (t.march ? 1.9 : 1);
          if (Math.abs(goal - t.x) <= sp * dt) {
            t.x = goal; t.vx = 0; t.march = false;
            t.state = t.chargeGroup !== null && this.banzai.some(b => b.id === t.chargeGroup && !b.resolved && !b.committed) ? 'windup' : 'rallied';
            if (t.officer) this.events.push({ type: 'officerWhistle', x: t.x, y: t.y });
          } else {
            const nx = this.laneSpaced(t, t.x + dir * sp * dt, dir, INFANTRY_GAP.walk, ['walking']);
            t.vx = (nx - t.x) / dt; t.x = nx;
          }
          t.y = groundAt(t.x) - UNITS.trooperH;
          break;
        }
        case 'rallied': t.vx = 0; if (lost) this.joinOverrun(t); break;
        case 'windup': t.vx = 0; if (lost && t.goalX === undefined) this.joinOverrun(t); break;
        case 'charging': {
          if (this.status === 'relief') { t.vx = 0; break; } // the charge breaks under the strike wing
          if (lost && t.goalX === undefined) this.joinOverrun(t);
          const base = lost ? -230 : -this.chargeSpeed();
          // (The overrun rushes up in open order, a few paces apart, never a single mass.)
          const nx = this.laneSpaced(t, t.x + base * t.speedMult * dt, -1, lost ? INFANTRY_GAP.overrun : INFANTRY_GAP.charge, ['charging', 'climbing']);
          t.vx = (nx - t.x) / dt; t.x = nx; t.y = groundAt(t.x) - UNITS.trooperH;
          if (this.fx.next() < dt * 10) this.addParticle(t.x + 4, t.y + 8, 'dust', this.fx.range(10, 40), this.fx.range(-20, -5), 0.5, 2, 5, 'rgba(216,176,122,0.5)');
          if (t.x <= KNOLL_FOOT_X) t.state = 'climbing';
          break;
        }
        case 'climbing': {
          if (this.status === 'relief') { t.vx = 0; break; }
          if (lost && t.goalX === undefined) this.joinOverrun(t);
          const nx = this.laneSpaced(t, t.x - (lost ? 165 : this.climbSpeed()) * t.speedMult * dt, -1, lost ? INFANTRY_GAP.overrun : INFANTRY_GAP.charge, ['charging', 'climbing']);
          t.vx = (nx - t.x) / dt; t.x = nx; t.y = groundAt(t.x) - UNITS.trooperH;
          if (lost) {
            // Overrun: they crest the knoll and take the sandbags, rifles raised.
            if (this.fx.next() < dt * 8) this.addParticle(t.x + 4, t.y + 8, 'dust', this.fx.range(10, 40), this.fx.range(-24, -6), 0.5, 2, 5, 'rgba(216,176,122,0.5)');
            if (t.x <= (t.goalX ?? BUNKER.x)) { t.x = t.goalX ?? BUNKER.x; t.vx = 0; t.state = 'windup'; t.y = groundAt(t.x) - UNITS.trooperH; }
          } else if (t.x <= BUNKER.x + 52) {
            if (this.status === 'active') this.queueBunkerDamage('banzai');
            this.killTrooper(t, 'blast', true); this.explode(t.x, t.y, 0.8, 'ground');
          }
          break;
        }
        case 'ledge': {
          if (this.status === 'relief') { t.vx = 0; break; } // no satchel goes off in the held pit
          // Crawls in while setting the satchel: slow enough to stay inside the mortar's splash from the knoll.
          t.stateTimer -= dt; t.vx = Math.sign(BUNKER.x - t.x) * 12; t.x += t.vx * dt; t.y = groundAt(t.x) - UNITS.trooperH;
          if (t.stateTimer <= 0) {
            if (this.status === 'active') this.queueBunkerDamage('commando');
            this.killTrooper(t, 'blast', true); this.explode(t.x, t.y, 0.8, 'ground');
          }
          break;
        }
        default: break;
      }
    }
  }
  /** Position lost: this soldier rushes the knoll to a spot on the sandbags or the crest. */
  private joinOverrun(t: Trooper) {
    if (t.goalX === undefined) {
      // The first man up in each depth lane takes the sandbag lip right beside the burning pit (in the open, rifle raised
      // over the ruin); the rest spread down the slope behind them in their own lanes, a man every ~44 px per lane and the
      // lanes staggered, so the crowd stays individually countable and never masses into one blob. The spot where the
      // second crewman was thrown onto the slope is left open.
      let n = 0; for (const o of this.troopers) if (o !== t && o.alive && o.goalX !== undefined && o.lane === t.lane) n++;
      let x = BUNKER.x + 84 + n * 50 + t.lane * 17 + ((t.id * 0.6180339) % 1) * 5;
      if (Math.abs(x - CREW_REST_X) < 16) x = CREW_REST_X + 16 + (x - CREW_REST_X + 16) * 0.4;
      t.goalX = x;
    }
    t.slot = -1;
    if (t.x <= t.goalX + 1) { t.state = 'windup'; t.vx = 0; return; }
    t.state = t.x <= KNOLL_FOOT_X ? 'climbing' : 'charging';
  }
  private land(t: Trooper, hard: boolean) {
    t.y = groundAt(t.x) - UNITS.trooperH; t.vy = 0; t.vx = 0; t.canopy = 0;
    const fell = groundAt(t.x) - t.fallStartY;
    if (hard && fell > UNITS.lethalFall) {
      this.killTrooper(t, 'splat'); this.events.push({ type: 'splat', x: t.x, y: t.y });
      // Falling body crushes buddies underneath and disrupts nearby windup/rallied troops.
      let crushed = false;
      for (const o of this.troopers) {
        if (o === t || !o.alive || o.state === 'parachute' || o.state === 'falling' || o.state === 'hardFall') continue;
        const dx = Math.abs(o.x - t.x);
        // A falling body only flattens soldiers in its own or the neighbouring depth lane.
        if (dx < UNITS.crushRadius && Math.abs(o.depth - t.depth) < 9) { this.killTrooper(o, 'crush'); crushed = true; }
        else if (dx < UNITS.crushStunRadius && (o.state === 'windup' || o.state === 'rallied')) { o.state = 'stunned'; o.stateTimer = 0.9; o.vx = 0; }
      }
      if (crushed) { this.events.push({ type: 'crush', x: t.x, y: t.y }); this.sayMinor('CRUSHED!', 'A falling body flattened the men below.', 1.2); }
      return;
    }
    if (hard) { t.state = 'stunned'; t.stateTimer = 1.3; }
    else if (t.commando && t.x < KNOLL_FOOT_X - 120) { t.state = 'ledge'; t.stateTimer = UNITS.commandoLedgeTime; }
    else t.state = 'walking';
    for (let i = 0; i < 4; i++) this.addParticle(t.x, t.y + 8, 'dust', this.fx.range(-40, 40), this.fx.range(-25, -5), 0.45, 2, 5, 'rgba(216,176,122,0.5)');
  }

  /** Wind-up is the banzai telegraph (raised rifles at the cactus): long enough to read in a crowded frame. */
  private banzaiWindup(officer: boolean) {
    const base = ([3.0, 1.9, 1.8, 1.75, 1.7] as const)[this.phaseAt()] ?? 1.7;
    return Math.max(0.6, base - (officer ? 0.15 : 0));
  }
  private formBanzai(members: Trooper[], windup: number) {
    const g: BanzaiGroup = { id: this.id(), members: members.map(t => t.id), timer: windup, committed: false, resolved: false };
    this.banzai.push(g);
    if (this.status === 'active') { this.spendThreat(); this.banzaiReadyAt = this.elapsed + this.tune().banzaiGap * this.strain(); }
    // The squad steps out of the crowd onto the jump-off line: a man every BANZAI_FORM.gap px across the depth lanes, in the
    // open between the cactus and the crowd and clear of any parked hull (armor draws in front of infantry).
    const spots = this.jumpOffSpots(members.length);
    const order = [...members].sort((a, b) => a.x - b.x);
    order.forEach((t, i) => {
      t.chargeGroup = g.id; t.formX = spots[i]!; t.lane = BANZAI_FORM.lanes[i % BANZAI_FORM.lanes.length]!; t.slot = -1;
      if (t.state === 'rallied' || t.state === 'windup') t.state = Math.abs(t.x - t.formX) > 2 ? 'walking' : 'windup';
    });
    this.events.push({ type: 'banzaiWarning', x: RALLY_X, y: GROUND_Y }); this.sayOnce('banzai', 'BANZAI CHARGE!', 'Mortar them before they reach the ridge.', 2);
  }
  /** Jump-off x for each man of a squad of n: left to right from BANZAI_FORM.x, stepping past any parked hull. */
  private jumpOffSpots(n: number) {
    const out: number[] = [];
    const hulls = this.tanks.filter(t => t.alive && t.state !== 'descending' && t.state !== 'hardFall').map(t => t.x);
    let x = BANZAI_FORM.x;
    for (let i = 0; i < n; i++) {
      while (hulls.some(h => Math.abs(h - x) < BANZAI_FORM.tankClear) && x < BANZAI_FORM.x + 160) x += 8;
      out.push(x + ((i * 0.6180339) % 1 - 0.5) * 4);
      x += BANZAI_FORM.gap;
    }
    return out;
  }
  private updateBanzai(dt: number) {
    // Early on, a squad doubling in from the edge may form up for its charge on the move (the telegraph rides in with it).
    const marching = this.phaseAt() <= 1;
    const ready = this.troopers.filter(t => t.alive && t.chargeGroup === null && (t.state === 'rallied' || (marching && t.march && t.state === 'walking')))
      .sort((a, b) => Number(b.officer) - Number(a.officer) || a.x - b.x);
    const hasOfficer = ready.some(t => t.officer);
    const effectiveSize = hasOfficer ? Math.max(2, this.banzaiSize() - 1) : this.banzaiSize();
    const windup = this.banzaiWindup(hasOfficer);
    if (ready.length >= effectiveSize && !this.banzai.some(g => !g.committed && !g.resolved)) {
      const members = ready.slice(0, effectiveSize);
      let lead = Infinity; for (const t of members) lead = Math.min(lead, this.runTime(t.x));
      const gateOpen = this.status !== 'active' || (this.elapsed >= this.banzaiReadyAt && this.canLaunch(windup + lead, false, true));
      if (gateOpen) this.formBanzai(members, windup);
    }
    for (const g of this.banzai) {
      if (g.resolved) continue;
      const members = g.members.map(id => this.troopers.find(t => t.id === id && t.alive)).filter((t): t is Trooper => Boolean(t));
      if (!g.committed && members.length < 2) {
        for (const t of members) { t.chargeGroup = null; delete t.formX; t.slot = -1; if (t.state === 'windup') t.state = 'walking'; }
        g.resolved = true; continue;
      }
      // A squad still doubling in to the cactus (or stepping out to its jump-off line) holds its wind-up until it is there.
      if (!g.committed && !members.some(t => t.state === 'walking')) {
        g.timer -= dt;
        if (g.timer <= 0) {
          g.committed = true;
          for (const t of members) { t.slot = -1; delete t.formX; if (t.state === 'windup') t.state = 'charging'; }
        }
      }
      if (g.committed && members.length === 0) g.resolved = true;
    }
  }

  // ---- armour ---------------------------------------------------------------
  private spawnTank(x: number, y: number) {
    if (this.tanks.filter(t => t.alive).length >= LIMITS.tanks) return;
    const hp = this.phaseAt() >= 1 ? 4 : 2, lane = this.pickTankLane(x);
    this.tanks.push({
      id: this.id(), kind: 'tank', x, y, px: x, py: y, vx: -20, vy: 50, alive: true, state: 'descending', canopy: true, fallStartY: y, hp, maxHp: hp,
      stateTimer: 0, slotX: x, shotCooldown: 1.4, recoil: 0, hitFlash: 0, barrel: deg(160), smokeTimer: 0, aimTotal: UNITS.tankAimTime, crawl: this.rng.range(19, 29),
      lane, depth: 0
    });
    const t = this.tanks[this.tanks.length - 1]!; t.depth = this.tankLaneDepth(lane, t.id);
  }
  /** Depth (px) of a hull on a lane: the lane's offset plus a stable +-1.5 px per hull (never a ruler-straight row). */
  private tankLaneDepth(lane: 0 | 1, id: number) { return TANK_LANES[lane] + ((((id * 37) % 7) / 6) - 0.5) * 3; }
  /**
   * Depth lane for a new hull: the lane with more free firing positions on the side of the field it lands on (ties: the
   * lane the last hull did not take), so armor fills both lanes staggered instead of queueing along one.
   */
  private pickTankLane(x: number): 0 | 1 {
    const free = (lane: 0 | 1) => TANK_LANE_SLOTS[lane].filter(s => (s < 650) === (x < 650) && this.tanks.every(o => !o.alive || o.lane !== lane || Math.abs(o.slotX - s) >= TANK_SEPARATION)).length;
    const a = free(0), b = free(1);
    if (a !== b) return a > b ? 0 : 1;
    let last: Tank | undefined; for (const o of this.tanks) if (o.alive && (!last || o.id > last.id)) last = o;
    return last ? (last.lane === 0 ? 1 : 0) : (this.rng.next() < 0.5 ? 0 : 1);
  }
  /** Closest two hulls may sit in x: a full hull on the same depth lane, about half a hull across lanes. */
  private tankGap(a: Tank, b: Tank) { return a.lane === b.lane ? TANK_SEPARATION : TANK_CROSS_GAP; }
  /**
   * Free firing slot: not held by another tank, clear of wreck decals, and reachable without driving
   * through a parked tank (hulls never visibly pass through each other). Prefers the nearest slot at or
   * left of the landing point; `ahead` asks for a slot strictly closer to the ridge (armor creeping in).
   */
  private chooseTankSlot(t: Tank, ahead = false): number | undefined {
    const pick = this.laneSlot(t, t.lane, ahead);
    if (pick !== undefined || ahead) return pick;
    // Its own lane is full: take a position on the other lane (the hull eases across in depth as it drives).
    const other: 0 | 1 = t.lane === 0 ? 1 : 0, alt = this.laneSlot(t, other, false);
    if (alt !== undefined) { t.lane = other; t.depth = this.tankLaneDepth(other, t.id); return alt; }
    return this.laneSlot(t, t.lane, false, true) ?? TANK_LANE_SLOTS[t.lane][0];
  }
  /** Best free firing position on one depth lane (see chooseTankSlot); `any` ignores wrecks and reachability. */
  private laneSlot(t: Tank, lane: 0 | 1, ahead: boolean, any = false): number | undefined {
    const others = this.tanks.filter(o => o !== t && o.alive && o.state !== 'descending' && o.state !== 'hardFall');
    // A slot is held by another hull's firing position and by where that hull is right now: a full hull on the same lane,
    // about half a hull across lanes (the near hull never fully hides the far one).
    const clearOf = (s: number) => others.every(o => {
      const gap = (o.lane === lane ? TANK_SEPARATION : TANK_CROSS_GAP) + 4;
      return Math.abs(o.slotX - s) >= gap && Math.abs(o.x - s) >= gap;
    });
    const wrecks = this.decals.filter(d => d.kind === 'wreck' && d.life > 3).map(d => d.x);
    // Reachable without driving through a hull on the same lane (hulls on the other lane pass in front or behind).
    const reachable = (s: number) => others.every(o => o.lane !== lane || !(s >= t.x ? o.x > t.x && o.x < s + 30 : o.x < t.x && o.x > s - 30));
    const byPref = (pool: number[]) => {
      const left = pool.filter(s => s <= t.x + 10).sort((a, b) => b - a);
      return left[0] ?? (ahead ? undefined : [...pool].sort((a, b) => Math.abs(a - t.x) - Math.abs(b - t.x))[0]);
    };
    let free: number[] = TANK_LANE_SLOTS[lane].filter(clearOf);
    if (ahead) free = free.filter(s => s < t.slotX - 20);
    if (any) return byPref(free);
    return byPref(free.filter(s => wrecks.every(w => Math.abs(w - s) >= 46) && reachable(s))) ?? byPref(free.filter(reachable));
  }
  /** Ground depth offset (px) of the tank's lane: far -10, near +6 (negative = further back). Already included in its y once landed. */
  tankDepth(t: Tank): number { return t.depth; }
  /** Slot position with a small per-tank offset, so parked armor never lines up evenly (slots are 70-84 px apart, so hulls stay >= 64 apart). */
  private slotWithJitter(t: Tank, s: number) { return Math.max(TANK_MIN_X, s + (((t.id * 37) % 11) - 5) * 0.6); }
  /**
   * Nearest x to a descending tank that keeps TANK_SEPARATION from every other hull (where it is and where
   * it is driving to) and from other chutes, so armor never lands on top of armor.
   */
  private clearLandingX(t: Tank) {
    const occ: Array<[number, number]> = [];
    for (const o of this.tanks) {
      if (o === t || !o.alive) continue;
      const gap = this.tankGap(t, o) + 6;
      occ.push([o.x, gap]);
      if (o.state !== 'descending' && o.state !== 'hardFall') occ.push([o.slotX, gap]);
    }
    const ok = (x: number) => occ.every(([v, gap]) => Math.abs(v - x) >= gap);
    if (ok(t.x)) return t.x;
    // Keep drifting the way the chute already drifts (no flip-flopping between two equally near gaps).
    const first = Math.abs(t.vx) > 2 ? Math.sign(t.vx) : t.x > 700 ? -1 : 1;
    for (let dx = 6; dx <= 240; dx += 6) {
      for (const sgn of [first, -first]) {
        const x = clamp(t.x + sgn * dx, TANK_MIN_X + 8, W - 24);
        if (ok(x)) return x;
      }
    }
    return t.x;
  }
  /**
   * Where a hull overlapping an older one (within TANK_SEPARATION) should skid to: the nearest spot that is
   * clear of every other hull. null when it is not overlapping anything (or the flat has no room left).
   */
  private skidTarget(t: Tank): number | null {
    let overlap = false;
    for (const o of this.tanks) {
      if (o === t || !o.alive || o.state === 'descending' || o.state === 'hardFall' || o.id > t.id) continue;
      if (Math.abs(t.x - o.x) < this.tankGap(t, o) - 1) { overlap = true; break; }
    }
    if (!overlap) return null;
    const clearAt = (x: number) => this.tanks.every(o => o === t || !o.alive || o.state === 'descending' || Math.abs(o.x - x) >= this.tankGap(t, o));
    for (let dx = 4; dx <= 520; dx += 4) {
      for (const sgn of [1, -1]) {
        const x = t.x + sgn * dx;
        if (x >= TANK_MIN_X && x <= W - 24 && clearAt(x)) return x;
      }
    }
    return null;
  }
  /** True if a hull moving to nx would close within BANZAI_FORM.tankClear of a soldier of a squad still forming its charge. */
  private squadAhead(t: Tank, nx: number) {
    for (const o of this.troopers) {
      if (!o.alive || o.chargeGroup === null || (o.state !== 'windup' && !(o.state === 'walking' && o.formX !== undefined))) continue;
      const x = o.formX ?? o.x;
      if (Math.abs(x - nx) < BANZAI_FORM.tankClear + 4 && Math.abs(x - nx) < Math.abs(x - t.x)) return true;
    }
    return false;
  }
  /** True if a hull at nx moving in direction dir would close within TANK_SEPARATION of another ground tank ahead of it on its lane. */
  private hullAhead(t: Tank, nx: number, dir: number) {
    for (const o of this.tanks) {
      if (o === t || !o.alive || o.lane !== t.lane || o.state === 'descending' || (o.state === 'hardFall' && o.y < GROUND_Y - 60)) continue;
      const gap = o.x - nx;
      if (Math.abs(gap) < TANK_SEPARATION && Math.sign(gap) === dir) return true;
    }
    return false;
  }
  private updateTanks(dt: number) {
    const active = this.status === 'active', lost = this.status === 'lost';
    const tune = this.tune();
    for (const t of this.tanks) {
      if (!t.alive) continue;
      t.px = t.x; t.py = t.y; t.recoil = Math.max(0, t.recoil - dt * 4); t.hitFlash = Math.max(0, t.hitFlash - dt * 4);
      const floor = GROUND_Y - UNITS.tankH + this.tankDepth(t);
      if (t.hp < (t.maxHp ?? 2)) {
        t.smokeTimer -= dt;
        if (t.smokeTimer <= 0) {
          // Thin smoke while lightly damaged, a heavier plume only near death, so the hull stays readable.
          const heavy = t.hp <= 1;
          t.smokeTimer = heavy ? 0.08 : 0.16; this.addParticle(t.x + 6, t.y - 10, 'smoke', this.fx.range(-6, 12), this.fx.range(-45, -25), heavy ? 1.3 : 0.9, 3.5, heavy ? 12 : 8, 'rgba(36,30,28,0.5)');
          if (t.hp <= 1 && this.fx.next() < 0.5) this.addParticle(t.x + 6, t.y - 10, 'fire', this.fx.range(-6, 6), this.fx.range(-40, -20), 0.3, 4, 4, COLORS.fire, true);
        }
      }
      // Barrel tracks the gun pit from the turret mantlet.
      const bx = t.x + UNITS.tankBarrelOffset.x, by = t.y + UNITS.tankBarrelOffset.y;
      const want = Math.atan2(PIVOT.y - by, PIVOT.x - bx);
      t.barrel = turnToward(t.barrel, want, dt * 1.5);
      if (t.state === 'descending') {
        // The chute drifts clear of other armor so hulls never land on top of each other.
        const want = this.clearLandingX(t);
        t.vx = lerp(t.vx, clamp((want - t.x) * 0.9, -40, 40), Math.min(1, dt * 2.5)); t.x += t.vx * dt; t.y += 88 * dt;
        if (t.y >= floor) this.tankLand(t, false);
      } else if (t.state === 'hardFall') {
        t.vy += 480 * dt; t.y += t.vy * dt; t.vx *= 1 - dt; t.x += t.vx * dt;
        if (t.y >= floor) this.tankLand(t, true);
      } else if (t.state === 'driving') {
        // A hull re-planned onto the other depth lane eases across in depth as it drives.
        if (t.y !== floor) t.y = Math.abs(t.y - floor) < 0.2 ? floor : lerp(t.y, floor, Math.min(1, dt * 2.2));
        // A hull that came down too close to another (a cut chute) skids clear of it first.
        const skid = this.skidTarget(t);
        if (skid !== null) {
          const dir = Math.sign(skid - t.x), step = Math.min(Math.abs(skid - t.x), 75 * dt);
          t.vx = dir * 75; t.x += dir * step; t.slotX = skid;
          if (this.fx.next() < dt * 14) this.addParticle(t.x - dir * 18, GROUND_Y - 2, 'dust', -dir * this.fx.range(20, 60), this.fx.range(-30, -8), 0.6, 3, 8, 'rgba(216,176,122,0.5)');
          continue;
        }
        // Armor crawls in toward its firing slot, never closing within TANK_SEPARATION of a hull ahead of it.
        const d = t.slotX - t.x, crawl = (t.crawl ?? 24) * (lost ? 1.1 : 1);
        const nx = Math.abs(d) <= crawl * dt ? t.slotX : t.x + Math.sign(d) * crawl * dt;
        // (Armor halts short of a squad forming its charge: it never rolls in front of the wind-up, and goes on once they go.)
        if (d !== 0 && active && this.squadAhead(t, nx)) { t.vx = 0; }
        else if (d !== 0 && this.hullAhead(t, nx, Math.sign(d))) {
          t.vx = 0; t.blocked = (t.blocked ?? 0) + dt;
          // Held up too long: take the nearest firing position that does not mean driving through that hull.
          if (t.blocked > 1.2 && this.status !== 'relief') {
            t.blocked = 0;
            const alt = this.chooseTankSlot(t);
            const ax = alt === undefined ? t.x : this.slotWithJitter(t, alt);
            t.slotX = this.hullAhead(t, t.x + Math.sign(ax - t.x) * 2, Math.sign(ax - t.x)) ? t.x : ax;
          }
        } else if (Math.abs(d) <= crawl * dt) { t.x = t.slotX; t.vx = 0; t.blocked = 0; } else { t.vx = Math.sign(d) * crawl; t.x = nx; t.blocked = 0; }
        if (t.vx !== 0 && this.fx.next() < dt * 8) this.addParticle(t.x + 18, GROUND_Y - 2, 'dust', this.fx.range(10, 40), this.fx.range(-20, -5), 0.7, 3, 7, 'rgba(216,176,122,0.45)');
        if (active) {
          // With no telegraphed attack on the field, armor reloads faster: a readable wind-up instead of dead air.
          t.shotCooldown -= dt * (this.telegraphIdle() ? tune.idleReload : 1);
          // A strained (behind-par) position gets longer, more readable wind-ups rather than fewer of them.
          const aim = Math.min(UNITS.tankAimTime, tune.aim + (this.strain() - 1) * 0.4 - this.rng.range(0, 0.12));
          // Aimed shots: per-tank reload, a short global stagger, and a free impact slot on the attack clock.
          if (t.shotCooldown <= 0 && this.elapsed >= this.tankFireReadyAt && this.canLaunch(aim + this.shellFlight(t))) {
            t.state = 'aiming'; t.aimTotal = aim; t.stateTimer = aim; t.vx = 0; t.watch = false; this.events.push({ type: 'tankLock', x: t.x, y: t.y });
            this.spendThreat(0.6); this.tankFireReadyAt = this.elapsed + 0.9;
            // From HEAVY DROP on, a second loaded hull lays its gun with it: a two-gun battery, one strike on the clock.
            if (this.phaseAt() >= 1 && this.integrity >= 2) { const id = this.id(); t.strike = id; this.joinFire(id, aim + this.shellFlight(t), 1); }
          } else {
            // Between real attacks, armor walks ranging shots onto the knoll foot: incoming fire that
            // reads as artillery but always lands well short of the pit (x >= 335).
            t.rangeTimer = (t.rangeTimer ?? this.rng.range(1.5, 3)) - dt;
            if (t.rangeTimer <= 0) {
              t.rangeTimer = this.rng.range(tune.rangeGap[0], tune.rangeGap[1]);
              if (t.x > 470 && this.suppressionAllowed()) this.fireTankShell(t, this.rng.range(335, Math.min(480, t.x - 70)));
            }
          }
        }
        // (Position lost: the armor rolls in and holds its fire; there is nothing left to shoot at.)
      } else if (t.state === 'aiming') {
        if (!active) { t.state = 'driving'; t.watch = false; delete t.strike; continue; }
        t.stateTimer -= dt;
        if (t.stateTimer <= 0) {
          this.fireTankShell(t); t.state = 'recovery'; t.watch = false; delete t.strike; t.stateTimer = this.elapsed < PHASE_TIME.combinedArms ? 1.5 : this.elapsed < PHASE_TIME.holdLine ? 1.3 : 1.15;
        }
      } else if (t.state === 'recovery') {
        t.stateTimer -= dt;
        if (t.stateTimer <= 0) {
          t.state = 'driving'; t.shotCooldown = tune.tankGap * this.rng.range(0.85, 1.2) * this.strain();
          // From HEAVY DROP on, armor creeps toward the ridge between shots.
          if (this.phaseAt() >= 1 && this.rng.next() < 0.55) {
            const next = this.chooseTankSlot(t, true);
            if (next !== undefined) t.slotX = this.slotWithJitter(t, next);
          }
        }
      }
    }
  }
  /** Fire from the muzzle: at the pit, or at targetX (ranging shot on the slope / shelling the ruin). */
  private fireTankShell(t: Tank, targetX?: number, ranging = true) {
    const m = this.muzzleOf(t);
    if (targetX === undefined) { this.spawnTankShell(m.x, m.y); const sh = this.enemyProjectiles[this.enemyProjectiles.length - 1]; if (sh && sh.kind === 'tankShell' && t.strike !== undefined) sh.salvo = t.strike; }
    else this.spawnTankShell(m.x, m.y, targetX, groundAt(targetX), ranging);
    t.recoil = 1;
    this.events.push({ type: 'tankFire', x: t.x, y: t.y }); this.flashAt(0.15);
    for (let i = 0; i < 6; i++) this.addParticle(m.x, m.y, 'smoke', Math.cos(t.barrel) * 60 + this.fx.range(-20, 20), Math.sin(t.barrel) * 60 + this.fx.range(-20, 20), 0.8, 3, 12, 'rgba(70,60,55,0.5)');
    for (let i = 0; i < 4; i++) this.addParticle(m.x, m.y, 'fire', Math.cos(t.barrel) * this.fx.range(60, 140), Math.sin(t.barrel) * this.fx.range(60, 140), 0.12, 5, 10, i ? COLORS.fire : COLORS.fireCore, true);
  }
  private tankLand(t: Tank, hard: boolean) {
    t.x = Math.max(TANK_MIN_X, t.x);
    // A hull that falls straight onto another one is wrecked on impact (and dents the one underneath).
    if (hard && this.status === 'active') {
      const under = this.tanks.find(o => o !== t && o.alive && o.state !== 'descending' && o.state !== 'hardFall' && Math.abs(o.x - t.x) < 30);
      if (under) { this.damageTank(under, 1); this.damageTank(t, 99); this.sayMinor('CRASH LANDING', 'The falling tank wrecked the one below.', 1.2); return; }
    }
    t.y = GROUND_Y - UNITS.tankH + this.tankDepth(t); t.vy = 0; t.vx = 0; t.canopy = false; t.state = 'driving'; t.slotX = this.slotWithJitter(t, this.chooseTankSlot(t) ?? TANK_SLOTS[0]);
    if (this.status === 'lost') t.slotX = Math.max(TANK_MIN_X, t.x - this.fx.range(60, 160));
    else if (this.status === 'relief') t.slotX = t.x;
    for (let i = 0; i < 12; i++) this.addParticle(t.x + this.fx.range(-20, 20), GROUND_Y - 2, 'dust', this.fx.range(-60, 60), this.fx.range(-50, -10), 0.8, 3, 10, 'rgba(216,176,122,0.55)');
    this.addTrauma(0.22);
    if (hard && GROUND_Y - t.fallStartY > UNITS.tankCrashFall) { this.damageTank(t, 1); t.shotCooldown = 2.4; this.sayMinor('HARD LANDING', 'Chute cut: the tank lands damaged.', 1.2); }
    else t.shotCooldown = hard ? 1.8 : 1.2;
  }

  // ---- air-mines ----------------------------------------------------------------
  private updateMines(dt: number) {
    for (const m of this.mines) {
      if (!m.alive) continue;
      m.px = m.x; m.py = m.y; m.pulse += dt;
      if (m.landX !== undefined && this.status !== 'lost') this.steerMine(m, dt);
      m.x += m.vx * dt; m.y += m.vy * dt;
      const gy = groundAt(m.x) - 10;
      if (m.y >= gy) {
        m.alive = false;
        if (this.status === 'active' && m.armed && m.x < 260) this.queueBunkerDamage('missile');
        this.explode(m.x, groundAt(m.x), m.armed ? 1.4 : 0.9, 'ground');
        this.events.push({ type: 'impact', x: m.x, y: groundAt(m.x), strength: 1.4 });
      } else if (m.x < -40) {
        m.alive = false;
      }
    }
  }
  /**
   * An air mine steers its drogue onto its landing point, swinging sideways (AIRSPACE.mineClear px of separation) away from
   * any airframe it would come down on, so its chute never sits on a rotor; the swing fades out over its last two seconds.
   */
  private steerMine(m: AirMine, dt: number) {
    const fall = Math.max(0.4, (groundAt(m.x) - 10 - m.y) / Math.max(1, m.vy));
    let push = 0;
    if (fall > 2) {
      for (const a of this.aircraft) {
        if (!a.alive || a.state === 'dying' || a.kind === 'jet') continue;
        const [aw, ah] = this.airBox(a), dx = m.x - (a.x + a.vx * 0.4), dy = (m.y - 14) - a.y;
        const reachX = aw + AIRSPACE.mine[0] + AIRSPACE.mineClear, reachY = ah + AIRSPACE.mine[1] + AIRSPACE.mineClear;
        if (Math.abs(dx) < reachX && Math.abs(dy) < reachY) push += (dx >= 0 ? 1 : -1) * (1 - Math.abs(dx) / reachX + 0.35) * 70;
      }
    }
    m.drift = lerp(m.drift ?? 0, clamp(push, -70, 70), Math.min(1, dt * 3));
    m.vx = clamp((m.landX! - m.x) / fall, -60, 60) + m.drift;
  }
  private detonateAirMine(m: AirMine) {
    if (!m.alive) return;
    m.alive = false;
    this.triggerHitMarker(COLORS.critical);
    this.hitStop = Math.max(this.hitStop, 0.025);
    this.explode(m.x, m.y, 1.9, 'big');
    this.events.push({ type: 'impact', x: m.x, y: m.y, strength: 1.8 });
    const r2 = UNITS.airMineRadius ** 2;
    let hits = 0;
    for (const t of this.troopers) {
      if (t.alive && dist2(m.x, m.y, t.x, t.y) <= r2) { this.killTrooper(t, 'blast'); hits++; }
    }
    for (const p of this.enemyProjectiles) {
      if (p.alive && !this.isTracer(p) && !this.offTheRail(p) && dist2(m.x, m.y, p.x, p.y) <= r2) {
        this.interceptProjectile(p);
        this.explode(p.x, p.y, 0.4, 'air'); hits++;
      }
    }
    for (const a of this.aircraft) {
      if (a.alive && a.state !== 'dying' && !(a.kind === 'jet' && a.state === 'warning') && dist2(m.x, m.y, a.x, a.y) <= r2) {
        this.damageAircraft(a, 2); hits++;
      }
    }
    for (const t of this.tanks) {
      if (t.alive && dist2(m.x, m.y, t.x, t.y) <= r2) { this.damageTank(t, 1); hits++; }
    }
    for (const o of this.mines) {
      if (o !== m && o.alive && dist2(m.x, m.y, o.x, o.y) <= r2) { this.detonateAirMine(o); hits++; }
    }
    if (hits >= 2) this.sayMinor('CHAIN BLAST!', 'The air mine took its neighbours with it.', 1.4);
  }

  // ---- player projectiles -------------------------------------------------------
  private updatePlayerProjectiles(dt: number, collide: boolean) {
    // Original 1984 Airborne! AA feel: shots travel straight, and moving the mouse
    // up/down gently nudges the whole airborne stream with your elevation change.
    const maxStep = deg(WEAPONS.aa.maxNudgeStepDeg);
    const maxNudge = deg(WEAPONS.aa.maxNudgeDeg);
    const streamStep = this.status === 'active' && this.weapon === 'aa'
      ? clamp(this.aimDelta * WEAPONS.aa.nudgeGain, -maxStep, maxStep)
      : 0;
    for (const s of this.aaShells) {
      if (!s.alive) continue;
      // Time fuse: once a round in the sky has slid past everything it could still hit, it airbursts as flak
      // a moment later. Gameplay-neutral (it would have missed anyway); the sky fills with WWII-style puffs
      // around the formation being engaged.
      if (collide && !s.fused && s.y < 400 && WEAPONS.aa.life - s.life > 0.26 && this.willMissEverything(s)) { s.fused = true; s.life = Math.min(s.life, this.fx.range(0.02, 0.12)); }
      s.px = s.x; s.py = s.y; s.life -= dt; if (s.life <= 0) { this.flakPuff(s.x, s.y); s.alive = false; continue; }
      if (streamStep !== 0) {
        const prevAngle = s.angle;
        const a = clamp(s.angle - streamStep, s.initialAngle - maxNudge, s.initialAngle + maxNudge);
        s.turnRate = Math.abs(a - prevAngle);
        s.angle = a; s.vx = Math.cos(a) * WEAPONS.aa.speed; s.vy = Math.sin(a) * WEAPONS.aa.speed;
      } else {
        s.turnRate = 0;
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (collide) this.resolveAAHit(s);
      if (collide && s.alive && !s.prox) this.proximityBurst(s);
      s.trail.push({ x: s.x, y: s.y }); if (s.trail.length > 7) s.trail.shift();
      if (s.alive && s.y >= groundAt(s.x)) { s.alive = false; this.addBurst(s.x, groundAt(s.x), 'dust', 5, 70, 'rgba(216,176,122,0.6)'); }
      // A round about to leave the sky airbursts at the edge of the frame instead of vanishing.
      else if (s.alive && collide && (s.x > W - 8 || s.y < 10) && WEAPONS.aa.life - s.life > 0.2) { this.flakPuff(s.x, Math.max(8, s.y), 0.8); s.alive = false; }
      if (s.x < -30 || s.x > W + 30 || s.y < -30) s.alive = false;
    }
    for (const m of this.mortarShells) {
      if (!m.alive) continue;
      m.px = m.x; m.py = m.y; m.vy += WEAPONS.mortar.gravity * dt; m.x += m.vx * dt; m.y += m.vy * dt;
      m.trail.push({ x: m.x, y: m.y }); if (m.trail.length > 12) m.trail.shift();
      if (!m.whistled && m.vy > 120) { m.whistled = true; this.events.push({ type: 'mortarWhistle', x: m.x, y: m.y }); }
      let direct = false;
      if (collide) {
        for (const a of this.aircraft) {
          if (!a.alive || a.state === 'dying' || (a.kind === 'jet' && a.state === 'warning')) continue;
          const ht = sweptHit(m.px, m.py, m.x, m.y, a.px, a.py, a.x, a.y, this.airRadius(a) + m.radius);
          if (ht !== null) { m.x = lerp(m.px, m.x, ht); m.y = lerp(m.py, m.y, ht); this.damageAircraft(a, 2); direct = true; break; }
        }
        if (!direct) for (const mine of this.mines) if (mine.alive) {
          const ht = sweptHit(m.px, m.py, m.x, m.y, mine.px, mine.py, mine.x, mine.y, 16 + m.radius);
          if (ht !== null) { m.x = lerp(m.px, m.x, ht); m.y = lerp(m.py, m.y, ht); this.detonateAirMine(mine); direct = true; break; }
        }
        if (!direct) for (const p of this.enemyProjectiles) if (p.alive && !this.isTracer(p)) {
          const ht = sweptHit(m.px, m.py, m.x, m.y, p.px, p.py, p.x, p.y, 10 + m.radius);
          if (ht !== null) {
            m.x = lerp(m.px, m.x, ht); m.y = lerp(m.py, m.y, ht); this.interceptProjectile(p);
            this.triggerHitMarker(COLORS.friendly); direct = true; break;
          }
        }
        if (!direct) for (const t of this.tanks) if (t.alive && (t.state === 'descending' || t.state === 'hardFall')) {
          const ht = sweptHit(m.px, m.py, m.x, m.y, t.px, t.py, t.x, t.y, 22 + m.radius);
          if (ht !== null) { m.x = lerp(m.px, m.x, ht); m.y = lerp(m.py, m.y, ht); this.damageTank(t, 2); direct = true; break; }
        }
      }
      if (direct || m.y >= groundAt(m.x)) {
        const hit = this.detonateMortar(m.x, Math.min(m.y, groundAt(m.x)), !direct);
        if ((direct || hit) && collide) this.stats.shotsHit++;
        m.alive = false;
      }
    }
  }
  airRadius(a: Aircraft) { return a.kind === 'transport' ? 34 * TRANSPORT_SCALE : a.kind === 'helicopter' ? 22 : 20; }
  /**
   * True when an AA round's straight path over the rest of its life passes well clear (30-50 px margins) of
   * every target it could still hit, allowing for each target's own motion.
   */
  private willMissEverything(s: AAShell) {
    const L = Math.min(s.life, 1.2);
    const near = (px: number, py: number, vx: number, vy: number, r: number) => {
      const rx = px - s.x, ry = py - s.y, wx = s.vx - vx, wy = s.vy - vy;
      const t = clamp((rx * wx + ry * wy) / (wx * wx + wy * wy || 1), 0, L);
      const dx = rx - wx * t, dy = ry - wy * t;
      return dx * dx + dy * dy < r * r;
    };
    for (const a of this.aircraft) if (a.alive && a.state !== 'dying' && !(a.kind === 'jet' && a.state === 'warning') && near(a.x, a.y, a.vx, a.vy, this.airRadius(a) + s.radius + 30)) return false;
    for (const t of this.troopers) {
      if (!t.alive) continue;
      if (near(t.x, t.y, t.vx, t.vy, 40) || (t.state === 'parachute' && near(t.x, t.y - 26, t.vx, t.vy, 48))) return false;
    }
    for (const m of this.mines) if (m.alive && near(m.x, m.y, m.vx, m.vy, 50)) return false;
    for (const p of this.enemyProjectiles) if (p.alive && !this.isTracer(p) && near(p.x, p.y, p.vx, p.vy, p.radius + s.radius + 45)) return false;
    for (const t of this.tanks) if (t.alive && (near(t.x, t.y, t.vx, t.vy, 50) || near(t.x, t.y - 50, t.vx, t.vy, 60))) return false;
    return true;
  }
  /** Proximity burst: a round that just slid past an aircraft (within ~22 px of its hull) throws a flak puff beside it. Cosmetic: the round flies on. */
  private proximityBurst(s: AAShell) {
    for (const a of this.aircraft) {
      if (!a.alive || a.state === 'dying' || (a.kind === 'jet' && a.state === 'warning')) continue;
      const rx = s.x - a.x, ry = s.y - a.y, reach = this.airRadius(a) + s.radius + 22;
      if (rx * rx + ry * ry < reach * reach && rx * s.vx + ry * s.vy > 0) {
        s.prox = true;
        this.flakPuff(s.x + this.fx.range(-4, 4), s.y + this.fx.range(-4, 4), 0.75);
        return;
      }
    }
  }

  private resolveAAHit(s: AAShell) {
    type Hit = { t: number; priority: number; act: () => void };
    const hits: Hit[] = [];
    const add = (t: number | null, priority: number, act: () => void) => { if (t !== null) hits.push({ t, priority, act }); };
    // Proximity fuse: AA rounds burst near hostile rounds, so interceptions stay answerable in a busy sky.
    for (const p of this.enemyProjectiles) if (p.alive && !this.isTracer(p) && !this.offTheRail(p)) add(sweptHit(s.px, s.py, s.x, s.y, p.px, p.py, p.x, p.y, s.radius + p.radius + (this.isSuppressive(p) ? 2 : 15)), 1, () => {
      this.interceptProjectile(p);
      this.triggerHitMarker(COLORS.friendly); this.events.push({ type: 'impact', x: p.x, y: p.y, strength: 0.6 }); this.explode(p.x, p.y, 0.5, 'air');
    });
    for (const m of this.mines) if (m.alive) add(sweptHit(s.px, s.py, s.x, s.y, m.px, m.py, m.x, m.y, 16 + s.radius), 1, () => this.detonateAirMine(m));
    for (const t of this.troopers) {
      if (!t.alive) continue;
      const bodyR = (t.state === 'parachute' || t.state === 'falling' ? 5 : 6) + s.radius;
      add(sweptHit(s.px, s.py, s.x, s.y, t.px, t.py, t.x, t.y, bodyR), 2, () => this.killTrooper(t, 'shot'));
      if (t.state === 'parachute' && t.canopy > 0.5) add(sweptHit(s.px, s.py, s.x, s.y, t.px, t.py - 26, t.x, t.y - 26, 16 + s.radius), 3, () => this.cutCanopy(t));
    }
    for (const a of this.aircraft) {
      if (!a.alive || a.state === 'dying' || (a.kind === 'jet' && a.state === 'warning')) continue;
      add(sweptHit(s.px, s.py, s.x, s.y, a.px, a.py, a.x, a.y, this.airRadius(a) + s.radius), 4, () => this.damageAircraft(a, 1, s.x, s.y));
    }
    for (const t of this.tanks) {
      if (!t.alive) continue;
      // Hull armor shrugs off AA rounds, in the air as on the ground: cut the chute (a hard landing
      // damages it), drop the transport first, or use the mortar.
      if ((t.state === 'descending' || t.state === 'hardFall') && t.canopy) add(sweptHit(s.px, s.py, s.x, s.y, t.px, t.py - 50, t.x, t.y - 50, 28 + s.radius), 3, () => this.cutTankCanopy(t));
      add(sweptHit(s.px, s.py, s.x, s.y, t.px, t.py, t.x, t.y, (t.state === 'descending' || t.state === 'hardFall' ? 17 : 20) + s.radius), 5, () => {
        this.events.push({ type: 'ricochet', x: s.x, y: s.y }); this.addBurst(s.x, s.y, 'spark', 6, 160, COLORS.fireCore);
        this.sayOnce('ricochet', 'ARMOR!', 'Bullets bounce off. Use the mortar (SPACE).', 2.2);
      });
    }
    if (hits.length === 0) return;
    hits.sort((a, b) => a.t - b.t || a.priority - b.priority);
    const best = hits[0]!;
    s.x = s.px + (s.x - s.px) * best.t; s.y = s.py + (s.y - s.py) * best.t; s.alive = false;
    if (best.priority !== 5) this.stats.shotsHit++; // a ricochet off landed armor is not a hit
    best.act();
  }

  private cutCanopy(t: Trooper) {
    if (t.state !== 'parachute') return;
    t.state = 'hardFall'; t.fallStartY = t.y; t.vy = 40; t.canopy = 0;
    this.triggerHitMarker(COLORS.fireCore);
    this.events.push({ type: 'canopyCut', x: t.x, y: t.y - 24 });
    this.addParticle(t.x, t.y - 26, 'rag', this.fx.range(-20, 20), -30, 1.6, 10, 0, COLORS.canopy);
    if (groundAt(t.x) - t.y > UNITS.lethalFall) this.sayOnce('cut', 'CHUTE CUT', 'High cuts are fatal. Low cuts stun.', 2);
  }
  private cutTankCanopy(t: Tank) {
    if (!t.canopy) return;
    t.canopy = false; t.fallStartY = t.y; t.state = 'hardFall'; t.vy = 30;
    this.triggerHitMarker(COLORS.fireCore);
    this.events.push({ type: 'canopyCut', x: t.x, y: t.y - 36 });
    this.addParticle(t.x, t.y - 38, 'rag', this.fx.range(-20, 20), -20, 1.8, 16, 0, COLORS.canopy);
  }

  /** Mortar burst. Returns true when it killed, stunned, damaged or intercepted anything. */
  private detonateMortar(x: number, y: number, ground: boolean) {
    this.explode(x, y, 1, ground ? 'ground' : 'air');
    this.events.push({ type: 'impact', x, y, strength: 1.2 });
    let hit = false;
    for (const t of this.troopers) {
      if (!t.alive) continue;
      const d = Math.sqrt(dist2(x, y, t.x, t.y));
      if (d <= WEAPONS.mortar.lethalInner || (d <= WEAPONS.mortar.lethalOuter && t.state !== 'parachute')) { this.killTrooper(t, 'blast'); hit = true; }
      else if (d <= WEAPONS.mortar.stunOuter && (t.state === 'charging' || t.state === 'climbing' || t.state === 'walking' || t.state === 'rallied' || t.state === 'windup')) {
        t.stateTimer = t.state === 'charging' || t.state === 'climbing' ? 1.2 : 0.9; t.state = 'stunned'; t.vx = 0; hit = true;
      }
    }
    for (const t of this.tanks) {
      if (!t.alive || t.state === 'descending' || t.state === 'hardFall') continue;
      const d2 = dist2(x, y, t.x, t.y);
      if (d2 <= WEAPONS.mortar.tankRadius ** 2) {
        this.damageTank(t, 1); hit = true;
        if (t.alive && t.state === 'aiming') { t.state = 'recovery'; t.stateTimer = 1.2; t.watch = false; delete t.strike; }
      } else if (d2 <= WEAPONS.mortar.stunOuter ** 2 && t.state === 'aiming') {
        t.state = 'recovery'; t.stateTimer = 1.2; t.hitFlash = 0.5; hit = true; t.watch = false; delete t.strike;
        this.sayOnce('aimSpoiled', 'AIM SPOILED', 'A near miss throws off the tank\'s shot.', 1.4);
      }
    }
    for (const m of this.mines) if (m.alive && dist2(x, y, m.x, m.y) <= 46 ** 2) { this.detonateAirMine(m); hit = true; }
    for (const p of this.enemyProjectiles) if (p.alive && !this.isTracer(p) && dist2(x, y, p.x, p.y) <= 46 ** 2) {
      this.interceptProjectile(p); hit = true;
      this.triggerHitMarker(COLORS.friendly); this.explode(p.x, p.y, 0.4, 'air'); this.events.push({ type: 'impact', x: p.x, y: p.y, strength: 0.5 });
    }
    return hit;
  }
  /** A hostile round destroyed by the player's fire (AA burst, mortar, air-mine chain). */
  private interceptProjectile(p: EnemyProjectile) {
    if (!p.alive) return;
    p.alive = false;
    if (this.status !== 'active') return;
    if (p.kind === 'missile' || p.kind === 'rocket') this.interceptedMissile = true;
    if (!this.isSuppressive(p)) this.stats.missilesIntercepted++;
  }

  // ---- enemy projectiles -------------------------------------------------------
  private updateEnemyProjectiles(dt: number) {
    for (const p of this.enemyProjectiles) {
      if (!p.alive) continue;
      p.px = p.x; p.py = p.y;
      if (p.kind === 'missile') {
        p.age = (p.age ?? 0) + dt;
        let desired = Math.atan2(BUNKER.y - p.y, BUNKER.x - p.x);
        if (p.weave > 0 && dist2(p.x, p.y, BUNKER.x, BUNKER.y) > 180 ** 2) {
          desired += Math.sin(this.elapsed * 9 + p.id) * p.weave;
        }
        p.angle = turnToward(p.angle, desired, deg(42) * dt);
        // Missiles get faster as the mission escalates.
        const sp = this.missileSpeed(); p.vx = Math.cos(p.angle) * sp; p.vy = Math.sin(p.angle) * sp;
        const smokeColor = p.weave > 0 ? 'rgba(245,165,215,0.55)' : 'rgba(225,220,215,0.5)';
        if (this.fx.next() < 0.8) this.addParticle(p.x - Math.cos(p.angle) * 10, p.y - Math.sin(p.angle) * 10, 'smoke', this.fx.range(-8, 8), this.fx.range(-12, 4), 0.9, 2.5, 9, smokeColor);
      } else if (p.kind === 'rocket') {
        if (p.boost !== undefined && p.boost < ROCKET_DROP.boost + 0.6) {
          // Aimed rocket: off the rail nose-low, then the motor lights and it curves onto the pit.
          p.boost += dt;
          const desired = Math.atan2(BUNKER.y - p.y, BUNKER.x - p.x);
          p.angle = turnToward(Math.atan2(p.vy, p.vx), desired, ROCKET_DROP.turn * dt);
          const sp = ROCKET_SPEED * lerp(ROCKET_DROP.speed0, 1, clamp(p.boost / ROCKET_DROP.boost, 0, 1));
          p.vx = Math.cos(p.angle) * sp; p.vy = Math.sin(p.angle) * sp;
        } else p.angle = Math.atan2(p.vy, p.vx);
        if (!p.tracer && this.fx.next() < 0.75) this.addParticle(p.x - Math.cos(p.angle) * 8, p.y - Math.sin(p.angle) * 8, 'smoke', this.fx.range(-8, 8), this.fx.range(-10, 4), 0.65, 2.2, 7, 'rgba(255,155,85,0.5)');
      } else {
        p.vy += TANK_SHELL_GRAVITY * dt; p.angle = Math.atan2(p.vy, p.vx);
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.trail.push({ x: p.x, y: p.y }); if (p.trail.length > (this.isTracer(p) ? 4 : 8)) p.trail.shift();
      if (this.isTracer(p)) {
        // Tracer strike: a dust spurt and a skipping spark on the slope (no blast, no crater).
        if (p.y >= groundAt(p.x)) { p.alive = false; this.tracerImpact(p.x, groundAt(p.x), p.vx); }
        else if (p.x < -40 || p.x > W + 40 || p.y < -60) p.alive = false;
        continue;
      }
      if (this.status !== 'lost' && !this.isSuppressive(p) && sweptHit(p.px, p.py, p.x, p.y, BUNKER.x, BUNKER.y, BUNKER.x, BUNKER.y, BUNKER_RADIUS - 8 + p.radius) !== null) {
        p.alive = false; this.queueBunkerDamage(p.kind === 'tankShell' ? 'tank' : 'missile'); this.explode(p.x, p.y, 1.1, 'ground');
      } else if (p.y >= groundAt(p.x)) {
        const gy = groundAt(p.x);
        // Suppressive rounds burst small and varied (no stamped rows of identical craters on the slope).
        const size = this.isSuppressive(p) ? this.fx.range(0.38, 0.72) : this.status === 'lost' ? this.fx.range(0.7, 1.2) : 0.6;
        p.alive = false; this.explode(p.x, gy, size, 'ground', this.isSuppressive(p) ? 0.7 : 1); this.events.push({ type: 'impact', x: p.x, y: gy, strength: size + 0.1 });
      } else if (p.x < -40 || p.x > W + 40 || p.y < -60) p.alive = false;
    }
  }
  private tracerImpact(x: number, y: number, vx: number) {
    // Every round kicks a dust puff where it strikes, even in a frame already full of smoke (a small reserve on the
    // puff budget): the slope in front of the pit visibly takes the fire, and nothing reaches the pit.
    this.addParticle(x, y - 1, 'dust', this.fx.range(-24, 24), this.fx.range(-95, -45), this.fx.range(0.4, 0.6), this.fx.range(2.2, 3), 10, 'rgba(222,186,136,0.7)', false, 12);
    if (this.fx.next() < 0.5) this.addParticle(x, y - 1, 'dust', this.fx.range(-40, 10), this.fx.range(-50, -20), 0.5, 2, 8, 'rgba(204,166,118,0.55)');
    this.addParticle(x, y - 2, 'spark', vx * 0.35 + this.fx.range(-40, 40), this.fx.range(-170, -80), this.fx.range(0.12, 0.22), 1.6, 0, this.fx.next() < 0.5 ? '#FFE6A0' : '#FFB84D', true);
  }
  private spawnTankShell(x: number, y: number, tx: number = BUNKER.x + 6, ty: number = BUNKER.y - 4, ranging = false) {
    if (this.heavyRounds() >= LIMITS.enemyProjectiles) return;
    // Lob that lands on the target point: solve with mild gravity (ranging shots arc higher and slower).
    const T = Math.max(0.25, Math.hypot(tx - x, ty - y) / (ranging ? 168 : TANK_SHELL_SPEED));
    const vx = (tx - x) / T, vy = (ty - y - 0.5 * TANK_SHELL_GRAVITY * T * T) / T;
    this.enemyProjectiles.push({ id: this.id(), kind: 'tankShell', x, y, px: x, py: y, vx, vy, alive: true, radius: 6, angle: Math.atan2(vy, vx), trail: [], ranging });
  }
  private spawnMissile(x: number, y: number) {
    if (this.heavyRounds() >= LIMITS.enemyProjectiles) return;
    const n = norm(BUNKER.x - x, BUNKER.y - y), a = Math.atan2(n.y, n.x) - 0.22;
    const weave = this.elapsed >= PHASE_TIME.holdLine ? 0.27 : 0;
    this.enemyProjectiles.push({ id: this.id(), kind: 'missile', x, y, px: x, py: y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, alive: true, radius: 8, angle: a, weave, trail: [], age: 0 });
  }
  private spawnGunshipRocket(x: number, y: number, offsetY: number, slopeX?: number, salvo?: number) {
    if (this.heavyRounds() >= LIMITS.enemyProjectiles) return;
    const tx = slopeX ?? BUNKER.x, ty = slopeX !== undefined ? groundAt(slopeX) : BUNKER.y + offsetY;
    const n = norm(tx - x, ty - y), aimed = slopeX === undefined;
    // (An aimed rocket drops off the rail nose-low below its line to the pit; a slope rocket flies straight.)
    const a = Math.atan2(n.y, n.x) + (aimed ? Math.sign(n.x || -1) * ROCKET_DROP.angle : 0), sp = ROCKET_SPEED * (aimed ? ROCKET_DROP.speed0 : 1);
    const r: GunshipRocket = { id: this.id(), kind: 'rocket', x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, alive: true, radius: 8, angle: a, trail: [], ranging: !aimed };
    if (aimed) r.boost = 0;
    if (salvo !== undefined) r.salvo = salvo;
    this.enemyProjectiles.push(r);
    // Launch flash + exhaust puff at the pod: the salvo reads in a still frame.
    this.addParticle(x, y, 'fire', n.x * 60, n.y * 60, 0.12, 6, 12, COLORS.fireCore, true);
    for (let i = 0; i < 3; i++) this.addParticle(x, y, 'smoke', -n.x * 30 + this.fx.range(-15, 15), -n.y * 30 + this.fx.range(-15, 15), 0.6, 3, 10, 'rgba(70,60,55,0.5)');
  }
  /** One machine-gun tracer round from (x, y) to a point on the ground (suppressive: never the pit). */
  private spawnTracer(x: number, y: number, tx: number, ty: number) {
    let n = 0; for (const p of this.enemyProjectiles) if (p.alive && this.isTracer(p)) n++;
    if (n >= Math.min(this.limit('tracers'), this.tune().tracers)) return;
    const d = norm(tx - x, ty - y), sp = TRACER_SPEED * this.fx.range(0.92, 1.08);
    this.enemyProjectiles.push({
      id: this.id(), kind: 'rocket', x, y, px: x, py: y, vx: d.x * sp, vy: d.y * sp, alive: true, radius: 2.5, angle: Math.atan2(d.y, d.x), trail: [],
      ranging: true, tracer: true
    });
  }
  /**
   * Suppressive machine-gun fire: gunships strafe and troop ships' door gunners fire short bursts of tracer
   * rounds that walk up the slope in front of the pit (never onto it). Pressure you can see, with no damage
   * and no telegraph; the burst size and rate climb phase by phase.
   */
  private updateStrafe(h: Helicopter, dt: number) {
    const gun = h.variant === 'gunship';
    if (this.status !== 'active' || h.x > W - 24 || h.x < (gun ? 300 : 430) || (gun && h.state === 'dropTell')) return;
    const tune = this.tune();
    h.strafe = (h.strafe ?? this.fx.range(0.4, 1.4)) - dt;
    if (h.strafe > 0) return;
    if ((h.burstLeft ?? 0) <= 0) {
      if (!this.strafeWindow()) { h.strafe = 0.3; return; }
      h.burstLeft = gun ? tune.strafe : tune.doorBurst - (this.fx.next() < 0.35 ? 1 : 0);
      h.burstX = gun ? this.fx.range(330, 445) : this.fx.range(300, 470);
    }
    const mx = h.x - (gun ? 24 : 4), my = h.y + (gun ? 9 : 12);
    const tx = Math.max(236, (h.burstX ?? 380) + this.fx.range(-5, 5));
    this.spawnTracer(mx, my, tx, groundAt(tx) + this.fx.range(-1, 3));
    // The burst walks up the slope toward the pit, round by round.
    h.burstX = Math.max(236, (h.burstX ?? 380) - this.fx.range(9, 17));
    h.burstLeft = (h.burstLeft ?? 1) - 1;
    h.strafe = h.burstLeft > 0 ? (gun ? 0.045 : 0.08) : (gun ? tune.strafeGap : tune.doorGun) * this.fx.range(0.75, 1.3);
    this.addParticle(mx, my, 'spark', -this.fx.range(120, 200), this.fx.range(30, 90), 0.08, 1.9, 0, '#FFE6A0', true);
  }

  // ---- damage ---------------------------------------------------------------
  /** Damage an aircraft. (hx, hy) is the AA round's hit point: it gets a spark burst and a small flak blast. */
  private damageAircraft(a: Aircraft, dmg: number, hx?: number, hy?: number) {
    if (!a.alive || a.state === 'dying') return;
    a.hp -= dmg; a.hitFlash = 1; this.triggerHitMarker(COLORS.warning); this.events.push({ type: 'vehicleHit', x: a.x, y: a.y });
    if (hx !== undefined && hy !== undefined) {
      this.addBurst(hx, hy, 'spark', 7, 210, COLORS.fireCore);
      this.addBurst(hx, hy, 'spark', 3, 150, '#FFFFFF');
      this.flakPuff(hx, hy, 0.9);
    } else this.addBurst(a.x, a.y, 'spark', 8, 170, COLORS.fireCore);
    // AA fire flinches a gunship's salvo, until its last half second: by then the rockets are committed. An early gunship
    // (CONTACT, HEAVY DROP) flinches once, then fires anyway (`hold` counts its flinches while it winds up).
    if (a.hp > 0 && a.kind === 'helicopter' && a.variant === 'gunship' && a.state === 'dropTell' && a.dropTell > 0.45 && (this.phaseAt() >= 2 || (a.hold ?? 0) < 1)) {
      a.dropTell = Math.min(this.gunshipTell(), a.dropTell + 0.45); a.hold = (a.hold ?? 0) + 1;
    }
    if (a.hp <= 0) {
      if (this.status === 'active') this.stats.aircraftDowned++;
      a.state = 'dying'; a.vy = a.kind === 'helicopter' ? -40 : a.kind === 'transport' ? -10 : 20; a.vx *= a.kind === 'jet' ? 0.85 : 0.6;
      if (a.kind === 'helicopter') a.salvoLeft = 0;
      a.burn = 0; a.smokeTimer = 0;
      // Every airframe breaks apart in stages on the way down (heavier ones take longer).
      a.secondaries = a.kind === 'transport' ? 4 : a.kind === 'helicopter' && a.variant === 'gunship' ? 3 : 2;
      a.secondaryTimer = this.fx.range(0.18, 0.3);
      const big = a.kind === 'transport' ? 1.8 : a.kind === 'jet' ? 1.4 : 1.1;
      this.explode(a.x, a.y, big * 0.8, 'air'); this.events.push({ type: 'vehicleDestroyed', x: a.x, y: a.y, strength: big });
      // Kills right over the gun pit, and every kill of the relief strike, disintegrate in the air: no wreck crashing onto
      // the pit or filling the sky above the gunner, and the victory frame is never dominated by a falling black hulk.
      // Everywhere else the airframe goes down burning.
      if (this.status === 'relief') this.breakUp(a, big);
      else if (this.status === 'active' && a.x < 236 && a.y < 230) {
        a.alive = false; this.explode(a.x + this.fx.range(-12, 12), a.y + this.fx.range(-8, 8), big, 'air', 0.6);
      }
      if (this.status === 'active') this.hitStop = a.kind === 'helicopter' ? 0.03 : 0.06;
      if (a.kind === 'transport' && !a.cargoReleased) {
        if (this.status === 'active') this.downedLoadedTransport = true;
        this.sayOnce('cargo', 'CARGO DESTROYED', 'The tank went down with its transport.', 1.6);
      }
      // Debris, plus the big pieces the airframe sheds: rotor blades and tail boom, wing and tail panels.
      for (let i = 0; i < (a.kind === 'transport' ? 6 : 4); i++) this.addDebris(a.x, a.y, this.fx.range(-130, 130), this.fx.range(-190, -40), this.fx.range(0.8, 1.5), this.fx.range(2, 3.6), '#3A2A22', 'shard');
      // Recognisable parts: helicopters shed rotor blades first, transports a prop blade, then skin and tail panels.
      const pieces: ReadonlyArray<readonly [number, DebrisChunk]> = a.kind === 'transport' ? [[9.5, 'panel'], [8, 'panel'], [7, 'blade'], [6, 'panel'], [3.6, 'wheel'], [3.4, 'wheel']]
        : a.kind === 'jet' ? [[7.5, 'panel'], [6, 'panel'], [5.5, 'panel']]
        : a.kind === 'helicopter' && a.variant === 'gunship' ? [[8.5, 'blade'], [7.5, 'blade'], [6, 'panel'], [5.5, 'panel']] : [[8, 'blade'], [7, 'blade'], [5.5, 'panel']];
      for (const [size, chunk] of pieces) this.addChunk(a.x + this.fx.range(-12, 12), a.y + this.fx.range(-6, 6), a.vx * 0.35 + this.fx.range(-150, 150), this.fx.range(-240, -70), size, chunk);
    }
  }
  /**
   * An airframe blown apart in mid-air (relief strike): a main burst and a smaller secondary torn off along the
   * fuselage, the airframe gone at once (no falling hulk), its parts flung out burning.
   */
  private breakUp(a: Aircraft, big: number) {
    if (!a.alive) return;
    a.alive = false;
    const span = a.kind === 'transport' ? 44 : 16;
    this.explode(a.x + this.fx.range(-8, 8), a.y + this.fx.range(-6, 6), big * 1.1, 'air', 0.55);
    this.explode(a.x + this.fx.range(-span, span), a.y + this.fx.range(-10, 10), big * 0.6, 'air', 0.3);
    for (let i = 0; i < 3; i++) this.addChunk(a.x + this.fx.range(-span, span), a.y + this.fx.range(-6, 6), a.vx * 0.25 + this.fx.range(-170, 170), this.fx.range(-260, -60), this.fx.range(4.5, 7), i ? 'panel' : (a.kind === 'jet' ? 'panel' : 'blade'));
  }
  private damageTank(t: Tank, dmg: number) {
    if (!t.alive) return;
    // Until the relief's second wave, armor is only crippled (it is that wave's target in the finale).
    if (this.status === 'relief' && this.reliefPhase < 2) dmg = Math.min(dmg, t.hp - 1);
    t.hp -= dmg; t.hitFlash = 1; this.triggerHitMarker(COLORS.warning); this.events.push({ type: 'vehicleHit', x: t.x, y: t.y });
    if (t.hp <= 0) {
      t.alive = false; t.state = 'dead';
      if (this.status === 'active') this.stats.tanksDestroyed++;
      // In the relief strike a hull goes up in one huge eruption (the victory frame's centrepieces).
      this.explode(t.x, t.y - (this.status === 'relief' ? 6 : 0), this.status === 'relief' ? 2.3 : 1.8, 'big'); this.events.push({ type: 'vehicleDestroyed', x: t.x, y: t.y, strength: 2 });
      if (t.y > GROUND_Y - 40) this.addWreck(t.x, this.tankDepth(t));
      if (this.status === 'active') this.hitStop = 0.06;
      // The turret pops off the hull (the Metal Slug turret pop): thrown high, tumbling slowly and burning, then it
      // bounces on the sand. A small reserve on the particle budget so it always shows, even in the relief carpet.
      const turret = this.addParticle(t.x + this.fx.range(-3, 3), t.y - 9, 'debris', t.vx * 0.3 + this.fx.range(-50, 50), -this.fx.range(340, 410), this.fx.range(2.0, 2.4), this.fx.range(7, 8), 0, '#3E3C2C', false, 24);
      if (turret) { turret.chunk = 'turret'; turret.spin = (this.fx.next() < 0.5 ? -1 : 1) * this.fx.range(3.5, 6.5); turret.angle = this.fx.range(-0.3, 0.3); turret.burning = true; }
      // Road wheels bounce away, track links, a hatch and armour plates, and a few small fragments.
      for (let i = 0; i < 2; i++) {
        const w = this.addParticle(t.x + (i ? 13 : -13), t.y + 6, 'debris', (i ? 1 : -1) * this.fx.range(80, 150), -this.fx.range(150, 230), this.fx.range(1.4, 1.9), this.fx.range(2.8, 3.4), 0, '#2A2622', false, 24);
        if (w) { w.chunk = 'wheel'; w.spin = (i ? 1 : -1) * this.fx.range(12, 16); }
      }
      for (let i = 0; i < 7; i++) {
        const chunk: DebrisChunk = i < 3 ? 'track' : i < 5 ? 'panel' : 'shard';
        this.addDebris(t.x + this.fx.range(-10, 10), t.y, this.fx.range(-140, 140), this.fx.range(-250, -70), this.fx.range(0.9, 1.6),
          chunk === 'track' ? this.fx.range(3.5, 5) : chunk === 'panel' ? this.fx.range(4, 5.5) : this.fx.range(2, 3), chunk === 'shard' ? '#2E2620' : i % 2 ? '#3B3A2C' : '#4A4632', chunk);
      }
    }
  }
  private killTrooper(t: Trooper, how: 'shot' | 'blast' | 'splat' | 'crush', selfDestruct = false) {
    if (!t.alive) return;
    t.alive = false; t.state = 'dead';
    if (this.status === 'active' && !selfDestruct) this.stats.troopersKilled++;
    if (how === 'crush') {
      this.triggerHitMarker(COLORS.critical);
      if (this.status === 'active') this.didDominoOrCrush = true;
    }
    if (t.officer && this.status === 'active') {
      for (const o of this.troopers) {
        if (o !== t && o.alive && (o.state === 'rallied' || o.state === 'walking' || o.state === 'windup') && Math.abs(o.x - t.x) <= 90) {
          o.state = 'stunned'; o.stateTimer = 0.85; o.vx = 0;
        }
      }
      this.sayMinor('OFFICER DOWN', 'His squad is stunned. Hit them now!', 1.3);
    }
    this.events.push({ type: 'trooperDown', x: t.x, y: t.y });
    this.addBurst(t.x, t.y, 'debris', how === 'blast' ? 6 : 3, 110, COLORS.infantryDark);
    if (t.canopy > 0.3 && how === 'shot') this.addParticle(t.x, t.y - 24, 'rag', this.fx.range(-10, 10), -10, 1.6, 10, 0, COLORS.canopy);
  }

  private queueBunkerDamage(source: 'missile' | 'tank' | 'banzai' | 'commando') { this.pendingDamage.push(source); }
  private resolvePendingDamage(): boolean {
    const [src] = this.pendingDamage;
    if (!src) return false;
    this.pendingDamage = [];
    if (this.spawnProtection > 0 || this.damageGrace > 0) { this.events.push({ type: 'impact', x: BUNKER.x, y: BUNKER.y, strength: 0.6 }); return false; }
    // Grace covers a rippled gunship salvo, stragglers of the same charge and the other half of a pincer:
    // one attack costs at most one sandbag.
    this.integrity--; this.damageGrace = DAMAGE_GRACE; this.damageVignette = 1; this.lastHitAt = this.elapsed;
    // Mercy is on impacts, not wind-ups: new attacks may start telegraphing after a short breather,
    // but none can land inside the mercy window.
    // Down to the last sandbag, the breather is longer: attacks already in flight cannot finish it off at once.
    const mercy = this.integrity === 1 ? MERCY_AFTER_HIT * 1.5 : MERCY_AFTER_HIT;
    this.mercyUntil = this.elapsed + mercy; this.damageGrace = Math.max(this.damageGrace, mercy);
    this.threatReadyAt = Math.max(this.threatReadyAt, this.elapsed + 1.5);
    // The enemy regroups: a wind-up that would land within a couple of seconds after the breather is called off (a jet
    // breaks off its run, a gunship aborts its salvo, a tank comes off its aim), and an armed mine still drifting down
    // swings off onto the slope on its drogue. One hit, then a real breather.
    const calm = this.mercyUntil + 2;
    for (const a of this.aircraft) {
      if (!a.alive || a.state === 'dying') continue;
      if (a.kind === 'jet' && !a.fired && this.elapsed + this.jetLead(a) < calm) a.fired = true;
      else if (a.kind === 'helicopter' && a.variant === 'gunship' && a.state === 'dropTell') { a.state = 'flying'; a.salvoLeft = 0; a.dropsDone = a.dropXs.length; }
    }
    for (const t of this.tanks) {
      if (t.alive && t.state === 'aiming' && this.elapsed + t.stateTimer + this.shellFlight(t) < calm) { t.state = 'recovery'; t.stateTimer = 1.0; t.watch = false; delete t.strike; }
    }
    for (const m of this.mines) {
      if (!m.alive || !m.armed) continue;
      const landX = this.rng.range(330, 420), fall = Math.max(0.5, (groundAt(landX) - 10 - m.y) / Math.max(1, m.vy));
      m.armed = false; m.vx = clamp((landX - m.x) / fall, -40, 60); m.landX = landX;
    }
    this.events.push({ type: 'bunkerHit', x: BUNKER.x, y: BUNKER.y, strength: 4 }); this.addTrauma(0.78); this.flash = 0.6; this.flashColor = COLORS.critical; this.hitStop = 0.08;
    this.explode(BUNKER.x + 10, BUNKER.y - 10, 1.4, 'big');
    const why = { missile: 'MISSILE HIT', tank: 'TANK SHELL HIT', banzai: 'OVERRUN!', commando: 'SATCHEL CHARGE!' }[src];
    if (this.integrity > 0) this.sayMajor(why, this.integrity === 1 ? 'One more hit and the position falls.' : 'The sandbags are failing.', 1.8);
    if (this.integrity <= 0) {
      this.integrity = 0; this.status = 'lost'; this.statusTimer = 0;
      this.events.push({ type: 'bunkerDestroyed', x: BUNKER.x, y: BUNKER.y, strength: 6 }); this.events.push({ type: 'lost' });
      this.addTrauma(1); this.flash = 1; this.explode(BUNKER.x, BUNKER.y - 10, 3, 'big'); this.addDecal(BUNKER.x, BUNKER.y + 4, 50, 'scorch');
      this.caption = ''; this.captionTimer = 0; this.captionTutorial = false;
      this.queueLossCascade();
      this.beginOverrun();
      return true;
    }
    return false;
  }

  // ---- relief finale ---------------------------------------------------------
  private beginRelief() {
    this.elapsed = MISSION_SECONDS; this.status = 'relief'; this.statusTimer = 0; this.reliefPhase = 0; this.reliefBannerAt = 0;
    for (const s of this.schedule) s.done = true;
    this.say('RELIEF INBOUND', 'Friendly strike wing on approach.', 2.4);
    // The gun is held: its damage smoke dies down (the pit visuals calm with it) instead of burning on into the victory.
    for (const p of this.particles) if ((p.kind === 'smoke' || p.kind === 'fire') && p.x < 240 && p.y > 300 && p.y < 420) p.life = Math.min(p.life, 0.35);
    for (const t of this.tanks) if (t.alive) { if (t.state === 'aiming' || t.state === 'recovery') t.state = 'driving'; t.crawl = this.rng.range(38, 50); t.blocked = 0; }
  }
  /**
   * The enemy breaks as the relief arrives: its armor falls back (reversing toward the right edge, queueing behind
   * the hull ahead) and, if the field holds fewer than RESERVE_TANKS hulls, reserve armor rolls in from the edge to
   * meet it; infantry in the staging area holds, and a reserve squad doubles in if it is thin. They are the second
   * strike wave's target (see STAGING_X).
   */
  private callReserve() {
    let field = 0;
    for (const t of this.tanks) if (t.alive) field++;
    const reserve = Math.max(0, RESERVE_TANKS - field);
    for (let k = 0; k < reserve; k++) {
      // Rolling in from just beyond the edge at speed, so every hull is on screen when the second wave strikes.
      const x = W + 14 + k * 70, id = this.id(), lane: 0 | 1 = k % 2 === 0 ? 0 : 1;
      const t: Tank = {
        id, kind: 'tank', x, y: 0, px: x, py: 0, vx: -60, vy: 0, alive: true, state: 'driving', canopy: false, fallStartY: GROUND_Y, hp: 4, maxHp: 4,
        stateTimer: 0, slotX: x, shotCooldown: 99, recoil: 0, hitFlash: 0, barrel: deg(172), smokeTimer: 0, aimTotal: UNITS.tankAimTime, crawl: this.rng.range(76, 86),
        lane, depth: this.tankLaneDepth(lane, id)
      };
      t.y = GROUND_Y - UNITS.tankH + this.tankDepth(t); t.py = t.y;
      this.tanks.push(t);
    }
    this.reserveLayout();
    // Infantry: a reserve squad doubles in behind the armor if the rear of the staging area is thin.
    let infantry = 0;
    for (const t of this.troopers) if (t.alive && t.x >= 780 && !t.commando) infantry++;
    for (let i = 0; i < 5 - infantry; i++) {
      const x = W + 14 + i * this.rng.range(INFANTRY_GAP.squad[0], INFANTRY_GAP.squad[1]), y = GROUND_Y - UNITS.trooperH, id = this.id(), lane = i % 3;
      this.troopers.push({
        id, kind: 'trooper', x, y, px: x, py: y, vx: 0, vy: 0, alive: true, state: 'walking', stateTimer: 0, canopy: 0, fallStartY: y, drift: 0,
        chargeGroup: null, slot: -1, depth: this.laneDepth(lane, id), lane, phase: this.rng.range(0, TAU), swing: 0, commando: false, officer: false,
        speedMult: 1, march: true, goalX: RESERVE_EDGE - RESERVE_GAP * (0.5 + (i % 2)) + (i >> 1) * 22 - 8 + this.rng.range(-4, 4)
      });
    }
  }
  /**
   * Stand-offs for the armor during the relief, one hull apart from the right edge, assigned in the hulls' current
   * order (the reserve entering from the edge takes the rightmost), so no hull ever has to pass another.
   */
  private reserveLayout() {
    const ground = this.tanks.filter(t => t.alive && t.state === 'driving').sort((a, b) => b.x - a.x);
    ground.forEach((t, j) => { t.slotX = this.reserveSpot(j, t.id); });
  }
  /** The j-th stand-off from the right edge, ~100 px apart with a per-hull offset (never an even, stamped row). */
  private reserveSpot(j: number, id: number) {
    return Math.max(TANK_MIN_X, RESERVE_EDGE - j * RESERVE_GAP + (((id * 37) % 13) - 6) * 2.2);
  }
  private awardRibbons() {
    const earned: RibbonId[] = [];
    if (this.integrity === 3) earned.push('ironRidge');
    if (this.didDominoOrCrush) earned.push('domino');
    if (!this.everOverheated && this.hotSwapVents >= 3) earned.push('coldSteel');
    if (this.downedLoadedTransport && this.interceptedMissile) earned.push('interceptor');
    this.earnedRibbons = earned;
    let changed = false;
    for (const id of earned) {
      if (!this.unlockedRibbons.has(id)) { this.unlockedRibbons.add(id); changed = true; }
    }
    if (changed) this.saveRibbons();
  }
  // Relief finale timeline (statusTimer):
  //   0    the enemy breaks: armor falls back toward the right edge, infantry in the staging area holds; anything still
  //        falling blows apart in the air;
  //   0.6  the enemy reserve moves up (tanks rolling in from the edge, a squad doubling in) while a seven-ship
  //        strike wing crosses in a V, rocketing every aircraft, mine and soldier in the near field (each kill bursts in
  //        the air) and carpet-bombing the knoll foot and the cactus (its bombs only cripple armor);
  //   W    (once the near field is clear) the second wave sweeps in low over the ridge: bombers whose sticks land in
  //        sequence left to right (ROLL), escorts firing rockets into the staging area; the banner follows ROLL.banner s
  //        later (reliefPhase 2), so the victory frame catches the rolling line mid-field: the armor goes up as the line
  //        reaches it, a heavy beat (flash, shake, shock ring) lands just before the frame, then wreck cook-offs; the
  //        last of the reserve goes up at reliefSweepEnd.
  private updateRelief(dt: number) {
    this.statusTimer += dt;
    // Hostile rounds already in the air still count for a moment.
    if (this.statusTimer < 0.5) { this.updateEnemyProjectiles(dt); if (this.resolvePendingDamage()) return; }
    else for (const p of this.enemyProjectiles) if (p.alive) { p.alive = false; if (!this.isTracer(p)) this.explode(p.x, p.y, 0.4, 'air'); }
    if (this.reliefPhase === 0 && this.statusTimer >= 0.6) {
      this.reliefPhase = 1;
      // The enemy reserve moves up as the strike wing comes in (after the gunner's last rounds have landed).
      this.callReserve();
      // Its carpet falls on the near field (knoll foot to the cactus); the staging area is left for the second wave.
      const wing = [0, 1, 2, 3, 4, 5].map(j => [444 + j * 20, 444 + (j + 6) * 20]);
      for (let i = 0; i < 7; i++) {
        // A loose V: each ship holds its own slot a little off the ideal (spacing, altitude, speed, attitude).
        const k = i - 3, y = 150 + k * 24 + this.fx.range(-9, 9), x = -90 - Math.abs(k) * 58 + this.fx.range(-22, 22);
        const bombs = k === 0 ? [] : (wing[i > 3 ? i - 1 : i] ?? []).map(b => b + this.fx.range(-10, 10));
        const vx = this.fx.range(540, 590), bank = this.fx.range(-0.05, 0.05);
        this.friendlies.push({ id: this.id(), x, y, px: x, py: y, vx, vy: -vx * Math.sin(bank) * 0.35, alive: true, fired: 0, bombs, bank, scale: this.fx.range(0.93, 1.07) });
      }
      this.events.push({ type: 'friendlyJet', x: 0, y: 150 });
    }
    // After the second wave, a celebratory pair keeps sweeping high across the sunset sky.
    if (this.reliefPhase >= 2 && this.friendlies.length === 0) {
      const pair: ReadonlyArray<readonly [number, number, number]> = [[-60, 96, 0.06], [-132, 128, -0.03]];
      for (const [x, y, bank] of pair) this.friendlies.push({ id: this.id(), x, y, px: x, py: y, vx: 310, vy: -310 * Math.sin(bank) * 0.35, alive: true, fired: 99, bombs: [], bank, scale: bank > 0 ? 1.04 : 0.95 });
    }
    // Enemies keep moving (minus spawning/firing) until struck; the armor falls back to its stand-offs.
    this.reserveLayout();
    this.updateAircraft(dt); this.updateTroopers(dt); this.updateTanks(dt); this.updateMines(dt);
    this.releaseBombs();
    for (const f of this.friendlies) {
      if (!f.alive) continue;
      f.px = f.x; f.py = f.y; f.x += f.vx * dt; f.y += f.vy * dt;
      // Thin, short-lived contrail streaks (never puff rows) plus a small afterburner flicker.
      if (this.fx.next() < 0.7) this.addParticle(f.x - 26, f.y + this.fx.range(-1, 1), 'spark', -f.vx * 0.45 + this.fx.range(-25, 25), this.fx.range(-4, 4), this.fx.range(0.1, 0.17), 1.1, 0, 'rgba(255,248,232,0.85)', true);
      if (this.fx.next() < 0.45) this.addParticle(f.x - 24, f.y, 'fire', this.fx.range(-50, -15), this.fx.range(-8, 8), 0.1, 2.6, 2, this.fx.next() < 0.4 ? COLORS.fireCore : COLORS.fire, true);
      // First wave: each strike jet looks for the nearest unclaimed hostile just ahead and fires a rocket at it.
      if (this.reliefPhase === 1 && f.role === undefined && f.fired < 12) {
        const claimed = new Set(this.rockets.map(r => r.target));
        const pool: Array<{ id: number; x: number; y: number }> = [
          ...this.aircraft.filter(a => a.alive && a.state !== 'dying'), ...this.troopers.filter(t => t.alive && t.x < STAGING_X), ...this.mines.filter(m => m.alive)
        ];
        for (const e of pool) {
          if (claimed.has(e.id)) continue;
          if (e.x > f.x + 40 && e.x < f.x + 260) {
            const T = 0.45, vx = (e.x - f.x) / T, vy = (e.y - f.y) / T;
            this.rockets.push({ id: this.id(), x: f.x, y: f.y, px: f.x, py: f.y, vx, vy, target: e.id, alive: true, trail: [] });
            f.fired++; claimed.add(e.id); break;
          }
        }
      }
      // Second-wave escorts: low over the ridge, they ripple rockets into the staging area well ahead of them (infantry
      // and chutes only: the armor is the bomb line's), one every ~0.16 s.
      if (f.role === 'escort' && f.fired < 4 && f.x > 60 && f.x < 700 && this.fx.next() < dt / 0.16) {
        const claimed = new Set(this.rockets.map(r => r.target));
        let best: Trooper | undefined;
        for (const t of this.troopers) {
          if (!t.alive || claimed.has(t.id) || t.state === 'hardFall' || t.x < f.x + 160 || t.x > f.x + 620) continue;
          if (!best || Math.abs(t.x - f.x - 380) < Math.abs(best.x - f.x - 380)) best = t;
        }
        if (best) {
          const T = 0.55, vx = (best.x - f.x) / T, vy = (best.y - f.y) / T;
          this.rockets.push({ id: this.id(), x: f.x + 10, y: f.y + 4, px: f.x + 10, py: f.y + 4, vx, vy, target: best.id, alive: true, trail: [] });
          f.fired++;
        }
      }
      // First-wave carpet bombs: released ahead of the target so they arc down onto the near field.
      const bx = f.bombs?.[0];
      if (bx !== undefined && f.x >= bx - (f.reach ?? 260)) {
        f.bombs!.shift();
        // A bomb, not a rocket: it leaves the rack slower than the jet and curves down under gravity onto its mark.
        const T = 0.8, vx = (bx - f.x) / T, vy = Math.max(-40, (GROUND_Y - f.y - 6 - 0.5 * BOMB_GRAVITY * T * T) / T);
        this.rockets.push({ id: this.id(), x: f.x, y: f.y + 6, px: f.x, py: f.y + 6, vx, vy, target: -1, alive: true, trail: [] });
      }
      if (f.x > W + 150) f.alive = false;
    }
    for (const r of this.rockets) {
      if (!r.alive) continue;
      const tgt = r.target < 0 ? undefined : [...this.aircraft, ...this.troopers, ...this.tanks, ...this.mines].find(e => e.id === r.target && e.alive);
      if (tgt) { const n = norm(tgt.x - r.x, tgt.y - r.y); r.vx = lerp(r.vx, n.x * 700, dt * 6); r.vy = lerp(r.vy, n.y * 700, dt * 6); }
      else if (r.target < 0) r.vy += BOMB_GRAVITY * dt;
      r.px = r.x; r.py = r.y; r.x += r.vx * dt; r.y += r.vy * dt; r.trail.push({ x: r.x, y: r.y }); if (r.trail.length > 10) r.trail.shift();
      if (r.target < 0) {
        // A falling bomb: no motor, only a faint glint off its fins now and then.
        if (this.fx.next() < 0.3) this.addParticle(r.x, r.y, 'spark', -r.vx * 0.1 + this.fx.range(-20, 20), -r.vy * 0.1 + this.fx.range(-20, 20), this.fx.range(0.08, 0.14), 1.2, 0, '#FFF5CC', true);
      } else {
        this.addParticle(r.x, r.y, 'fire', -r.vx * 0.08 + this.fx.range(-16, 16), -r.vy * 0.08 + this.fx.range(-16, 16), this.fx.range(0.12, 0.2), this.fx.range(3, 4.5), 4, this.fx.next() < 0.4 ? COLORS.fireCore : COLORS.fire, true);
        if (this.fx.next() < 0.5) {
          this.addParticle(r.x, r.y, 'spark', -r.vx * 0.14 + this.fx.range(-38, 38), -r.vy * 0.14 + this.fx.range(-38, 38), this.fx.range(0.14, 0.28), 1.4, 0, this.fx.next() < 0.5 ? '#FFF5CC' : '#FFB84D', true);
        }
      }
      const floor = r.ground ?? GROUND_Y;
      const hit = tgt ? sweptHit(r.px, r.py, r.x, r.y, tgt.px, tgt.py, tgt.x, tgt.y, 24) !== null : r.y >= floor - 0.01 || r.x > W + 40;
      if (hit) {
        r.alive = false;
        if (r.target < 0) {
          const gx = clamp(r.x, 0, W), gy = r.ground !== undefined ? Math.min(r.ground, groundAt(gx)) : groundAt(gx);
          const blast = r.blast ?? (this.fx.next() < 0.5 ? 'big' : 'ground');
          this.explode(gx, gy, r.size ?? 1.25, blast, blast === 'big' ? 0.42 : 0.5);
          if (blast === 'air') {
            // A cluster bomb pops open over the line and its bomblets pepper the ground below it a beat later.
            for (let b = 0; b < 3; b++) {
              const bx = gx + (b - 1) * this.fx.range(20, 30) + this.fx.range(-5, 5);
              this.blasts.push({ at: this.statusTimer + this.fx.range(0.12, 0.24), x: bx, y: groundAt(bx), size: this.fx.range(0.5, 0.68), kind: 'ground', particles: 0.3 });
            }
          } else this.strikeDamage(gx, groundAt(gx), r.target === -2);
        } else this.explode(r.x, Math.min(r.y, GROUND_Y), 1, r.y > GROUND_Y - 30 ? 'ground' : 'air', 0.7);
        if (tgt) {
          if (tgt.kind === 'trooper') this.killTrooper(tgt, 'blast');
          else if (tgt.kind === 'tank') this.damageTank(tgt, 9);
          else if (tgt.kind === 'airMine') this.detonateAirMine(tgt);
          else this.damageAircraft(tgt, 9);
        }
        this.events.push({ type: 'impact', x: r.x, y: r.y, strength: 0.9 });
      }
    }
    this.rockets = this.rockets.filter(r => r.alive);
    this.updateBlasts();
    // The second wave's bombs reach each hull (it goes up in one huge eruption, turret thrown high) and the line sets each
    // chute still in the air alight (the canopy bursts into flame and the man falls).
    if (this.reliefTargets.length) {
      const due = this.reliefTargets.filter(c => c.at <= this.statusTimer);
      if (due.length) {
        this.reliefTargets = this.reliefTargets.filter(c => c.at > this.statusTimer);
        for (const c of due) {
          const tank = this.tanks.find(o => o.id === c.id && o.alive);
          if (tank) { this.damageTank(tank, 9); continue; }
          const t = this.troopers.find(o => o.id === c.id && o.alive);
          if (t) this.burnChute(t);
        }
      }
    }
    // The heavy beats: a screen-wide flash and a hard shake.
    while (this.reliefFlashes.length && this.reliefFlashes[0]! <= this.statusTimer) {
      this.reliefFlashes.shift();
      this.flash = Math.max(this.flash, 0.9); this.flashColor = COLORS.fireCore; this.addTrauma(0.85);
    }
    // Warm embers drifting up off the burning field once the line has passed over it.
    if (this.wave2At >= 0 && this.statusTimer > this.wave2At + ROLL.from && this.fx.next() < dt * 30) {
      const front = this.rollFront();
      if (front > 450) this.addParticle(this.fx.range(430, front), GROUND_Y - this.fx.range(0, 8), 'fire', this.fx.range(-14, 14), this.fx.range(-90, -40), this.fx.range(0.7, 1.2), this.fx.range(2, 3.2), -1, this.fx.next() < 0.4 ? COLORS.fireCore : COLORS.fire, true);
    }
    this.updatePlayerProjectiles(dt, false);
    this.updateCosmetics(dt);
    this.cleanup();
    // The second wave comes once the sky and the near field are clear (the staging area is its job).
    let near = this.mines.length;
    for (const a of this.aircraft) if (a.state !== 'dying') near++;
    for (const t of this.troopers) if (t.x < STAGING_X) near++;
    if (this.reliefPhase === 1 && this.wave2At < 0 && this.statusTimer > 1.2 && (near === 0 || this.statusTimer > 3.2)) {
      // anything that slipped past the first wave is mopped up (aircraft blow apart in the air)
      for (const a of this.aircraft) if (a.state !== 'dying') this.damageAircraft(a, 9);
      for (const t of [...this.troopers]) if (t.x < STAGING_X) { this.explode(t.x, t.y, 0.7, 'ground', 0.5); this.killTrooper(t, 'blast'); }
      for (const m of [...this.mines]) if (m.alive) this.detonateAirMine(m);
      this.wave2At = this.statusTimer;
      this.launchSecondStrike();
    }
    if (this.reliefPhase === 1 && this.wave2At >= 0 && this.statusTimer >= this.wave2At + ROLL.banner) {
      this.awardRibbons();
      this.reliefPhase = 2; this.reliefBannerAt = this.statusTimer;
      this.events.push({ type: 'relief', x: W / 2, y: 150 }); this.flash = Math.max(this.flash, 0.5); this.flashColor = COLORS.relief;
    }
    if (this.reliefPhase === 2 && this.statusTimer - this.reliefBannerAt > 1.4) this.reliefPhase = 3;
    // The last of the reserve goes up once the bomb line has crossed the staging area.
    if (this.reliefPhase >= 2 && this.statusTimer > this.reliefSweepEnd) {
      // (Men already falling from burnt chutes are left to fall.)
      for (const t of [...this.troopers]) {
        if (!t.alive || t.state === 'hardFall') continue;
        if (t.state === 'parachute' || t.state === 'falling') { this.burnChute(t); continue; }
        this.explode(t.x, t.y, 0.7, 'ground', 0.4); this.killTrooper(t, 'blast');
      }
      for (const t of [...this.tanks]) if (t.alive) this.damageTank(t, 9);
    }
    if (this.statusTimer > 14) this.reset();
  }
  /** Mission time (statusTimer) at which the second wave's bomb line reaches x. */
  private rollAt(x: number) { return this.wave2At + ROLL.from + clamp((x - ROLL.x0) / (ROLL.x1 - ROLL.x0), 0, 1) * (ROLL.to - ROLL.from); }
  /** Where the bomb line's front is now (x). */
  private rollFront() { return ROLL.x0 + clamp((this.statusTimer - this.wave2At - ROLL.from) / (ROLL.to - ROLL.from), 0, 1) * (ROLL.x1 - ROLL.x0); }
  /**
   * Second strike wave: three bombers and three escorts sweep in low over the ridge in a loose, uneven gaggle (own
   * altitude, speed, size and a slight dive each). The bombers' sticks are timed so their bombs land in sequence left to
   * right along ROLL: each impact is handed to the bomber that can drop it most naturally (its bomb keeping ~BOMB_CARRY of
   * the jet's speed as it falls; a high-drag retarded bomb keeps less, a toss from the pull-up more), the armor goes up as
   * the line reaches it, and a heavy beat lands just
   * before the victory frame. Impact sizes and kinds alternate, so the line rolls instead of stamping a wall.
   */
  private launchSecondStrike() {
    const w = this.wave2At, cap = ROLL.banner + 0.9;
    // [x, y at the victory frame, speed, bank (- = nose down), scale, role]: launched off-screen left, so each ship is
    // where the frame wants it ~0.9 s after the banner: escorts low over the ridge, bombers spread over the field.
    const wing: ReadonlyArray<readonly [number, number, number, number, number, 'bomber' | 'escort']> = [
      [650, 250, 430, -0.05, 1.04, 'bomber'], [775, 175, 490, -0.04, 0.95, 'bomber'], [905, 268, 560, -0.07, 1.12, 'bomber'],
      [232, 334, 520, -0.06, 1.17, 'escort'], [440, 212, 540, -0.04, 1.0, 'escort'], [1025, 212, 640, -0.03, 0.93, 'escort']
    ];
    const bombers: FriendlyJet[] = [];
    for (const [xc, yc, vx, bank, scale, role] of wing) {
      const vy = -vx * Math.sin(bank) * 0.5, x = xc - vx * cap, y = yc - vy * cap;
      const f: FriendlyJet = { id: this.id(), x, y, px: x, py: y, vx, vy, alive: true, fired: role === 'bomber' ? 99 : 0, bombs: [], bank, scale, role };
      this.friendlies.push(f);
      if (role === 'bomber') bombers.push(f);
    }
    this.events.push({ type: 'friendlyJet', x: 0, y: 240 });
    // The bomb line: impacts every 26-38 px, sizes and kinds alternating (a small pop, a fireball, a low airburst, a
    // heavy eruption), each landing as the line reaches it.
    type Imp = { x: number; t: number; size: number; blast: 'ground' | 'big' | 'air'; gy: number; tank: number };
    const imps: Imp[] = [];
    // Heavy bombs, cluster bombs that pop open in the air and scatter bomblets, and smaller bombs, each well apart: blasts
    // of every size and at every height, never a stamped row.
    for (let x = ROLL.x0 + this.fx.range(0, 10), i = 0; x <= ROLL.x1; x += this.fx.range(40, 56), i++) {
      const r = i % 3, gy = groundAt(x);
      const blast: Imp['blast'] = r === 0 ? 'big' : r === 1 ? 'air' : 'ground';
      const size = blast === 'big' ? this.fx.range(1.35, 1.65) : blast === 'air' ? this.fx.range(0.6, 0.75) : this.fx.range(0.85, 1.1);
      imps.push({ x, t: this.rollAt(x) + this.fx.range(-0.03, 0.03), size, blast, gy: blast === 'air' ? gy - this.fx.range(78, 132) : gy, tank: -1 });
    }
    // Every hull gets a heavy bomb of its own as the line reaches it (aimed where it will be when the bomb lands).
    for (const t of this.tanks) {
      if (!t.alive) continue;
      const tx = clamp(t.slotX, t.x - 60, t.x + 60);
      for (let i = imps.length - 1; i >= 0; i--) if (Math.abs(imps[i]!.x - tx) < 16) imps.splice(i, 1);
      const at = this.rollAt(tx);
      // (The hull's own eruption is the big blast: the bomb itself only throws up the dirt under it.)
      imps.push({ x: tx, t: at, size: 0.95, blast: 'ground', gy: groundAt(tx), tank: t.id });
      this.reliefTargets.push({ id: t.id, at: at + 0.02 });
    }
    // The heavy beat: the biggest bomb of the strike lands at the front just before the victory frame (white flash, hard
    // shake, the shock ring racing out), and a second heavy one a beat earlier so its ring is already spreading.
    for (const [dtc, size] of [[0.07, 2.8], [0.2, 2.0]] as const) {
      const at = w + cap - dtc;
      let best = -1;
      for (let i = 0; i < imps.length; i++) if (imps[i]!.tank < 0 && (best < 0 || Math.abs(imps[i]!.t - at) < Math.abs(imps[best]!.t - at))) best = i;
      const im = best >= 0 && Math.abs(imps[best]!.t - at) < 0.1 ? imps[best]! : undefined;
      if (im) { im.t = at; im.size = Math.max(im.size, size); im.blast = 'big'; im.gy = groundAt(im.x); }
      this.reliefFlashes.push(at);
    }
    imps.sort((a, b) => a.t - b.t);
    // Hand each impact to the bomber that drops it most naturally; one with no bomber in reach lands as a scripted blast.
    const sticks = new Map<number, number[]>();
    for (const im of imps) {
      let best: FriendlyJet | undefined, bestS = Infinity, bestTau = 0;
      for (const f of bombers) {
        const s0 = f.x, y0 = f.y;
        const yAt = (s: number) => y0 + f.vy * (s - w);
        let T = Math.sqrt(2 * Math.max(40, im.gy - yAt(im.t - 0.6)) / BOMB_GRAVITY);
        T = Math.sqrt(2 * Math.max(40, im.gy - yAt(im.t - T)) / BOMB_GRAVITY);
        const tau = im.t - T, xr = s0 + f.vx * (tau - w), k = (im.x - xr) / (f.vx * T);
        if (tau < w + 0.05 || xr < -6 || k < 0.3 || k > 1.6) continue;
        const own = sticks.get(f.id) ?? [];
        if (own.length >= 6 || own.some(u => Math.abs(u - tau) < 0.07)) continue;
        // (Sticks are shared out: every bomber drops, so bombs fall from several jets at once.)
        const score = Math.abs(k - BOMB_CARRY) + own.length * 0.07;
        if (score < bestS) { bestS = score; best = f; bestTau = tau; }
      }
      if (best) {
        sticks.set(best.id, [...(sticks.get(best.id) ?? []), bestTau]);
        this.bombQueue.push({ at: bestTau, jet: best.id, x: im.x, t: im.t, gy: im.gy, size: im.size, blast: im.blast, tank: im.tank });
      } else this.blasts.push({ at: im.t, x: im.x, y: im.gy, size: im.size, kind: im.blast, particles: 0.4 });
    }
    this.bombQueue.sort((a, b) => a.at - b.at);
    this.reliefFlashes.sort((a, b) => a - b);
    // Chutes still in the sky catch fire as the line passes under them.
    for (const t of this.troopers) if (t.alive && (t.state === 'parachute' || t.state === 'falling')) this.reliefTargets.push({ id: t.id, at: clamp(this.rollAt(t.x) - 0.06, w + ROLL.from, w + ROLL.to) });
    this.reliefSweepEnd = w + ROLL.to + 0.08;
    // Wreck cook-offs and secondary fires keep the field erupting after the line has passed.
    const wrecks = this.decals.filter(d => d.kind === 'wreck' && d.x > 430);
    for (let i = 0; i < 9; i++) {
      const wr = wrecks[i % Math.max(1, wrecks.length)];
      const x = wr && i < wrecks.length ? wr.x : this.fx.range(500, 930);
      this.blasts.push({ at: this.reliefSweepEnd + 0.25 + i * 0.16 + this.fx.range(0, 0.06), x, y: groundAt(x), size: this.fx.range(0.9, 1.5), kind: i % 3 === 0 ? 'big' : 'ground', particles: 0.3 });
    }
  }
  /**
   * Second-wave bombs due for release now: each leaves its bomber's rack with the velocity that lands it on its mark at
   * its time (solved for the fixed-step integration, so the line keeps its rhythm). A bomb for a hull re-aims at the hull.
   */
  private releaseBombs() {
    while (this.bombQueue.length && this.bombQueue[0]!.at <= this.statusTimer) {
      const q = this.bombQueue.shift()!;
      const f = this.friendlies.find(o => o.id === q.jet && o.alive);
      // (The bomb takes its first step this tick: it lands n - 1 ticks from now, at its time.)
      const n = Math.max(2, Math.round((q.t - this.statusTimer) / FIXED_DT) + 1);
      if (!f) { this.blasts.push({ at: q.t, x: q.x, y: q.gy, size: q.size, kind: q.blast, particles: 0.4 }); continue; }
      let x = q.x;
      const tank = q.tank >= 0 ? this.tanks.find(o => o.id === q.tank && o.alive) : undefined;
      if (tank) x = clamp(tank.x + tank.vx * n * FIXED_DT, Math.min(tank.x, tank.slotX), Math.max(tank.x, tank.slotX));
      const x0 = f.x + 4, y0 = f.y + 7, T = n * FIXED_DT;
      // Semi-implicit Euler: y_n = y0 + n dt vy + g dt^2 n (n + 1) / 2.
      const vx = (x - x0) / T, vy = (q.gy - y0 - BOMB_GRAVITY * FIXED_DT * FIXED_DT * n * (n + 1) / 2) / T;
      this.rockets.push({ id: this.id(), x: x0, y: y0, px: x0, py: y0, vx, vy, target: -2, alive: true, trail: [], size: q.size, blast: q.blast, ground: q.gy });
    }
  }
  /** A chute set alight by the strike: the canopy bursts into flame and tears away, the man falls. */
  private burnChute(t: Trooper) {
    const cy = t.y - 26;
    this.explode(t.x, cy, 0.5, 'air', 0.35);
    for (let i = 0; i < 5; i++) this.addParticle(t.x + this.fx.range(-10, 10), cy + this.fx.range(-5, 5), 'fire', this.fx.range(-30, 30), this.fx.range(-50, 10), this.fx.range(0.3, 0.55), this.fx.range(4, 7), 6, i % 2 ? COLORS.fire : COLORS.fireCore, true, 20);
    if (t.state === 'parachute') this.cutCanopy(t);
    else { t.state = 'hardFall'; t.fallStartY = Math.min(t.fallStartY, t.y - 60); t.canopy = 0; }
    // The torn canopy goes down scorched.
    const rag = this.particles[this.particles.length - 1];
    if (rag && rag.kind === 'rag') rag.color = '#A2502E';
  }
  /** Relief ordnance clears infantry caught in the blast; the first wave only cripples armor (lethal: false), the second destroys it. */
  private strikeDamage(x: number, y: number, lethal: boolean) {
    for (const t of this.troopers) if (t.alive && dist2(x, y, t.x, t.y) < 60 ** 2) this.killTrooper(t, 'blast');
    for (const t of this.tanks) {
      if (!t.alive || dist2(x, y, t.x, t.y) >= 52 ** 2) continue;
      if (lethal) this.damageTank(t, 9);
      else if (t.hp > 1) this.damageTank(t, 1);
    }
  }
  private updateBlasts() {
    if (!this.blasts.length) return;
    const due = this.blasts.filter(b => b.at <= this.statusTimer);
    if (!due.length) return;
    this.blasts = this.blasts.filter(b => b.at > this.statusTimer);
    for (const b of due) {
      this.explode(b.x, b.y, b.size, b.kind, b.particles);
      this.events.push({ type: 'impact', x: b.x, y: b.y, strength: b.size });
      if (this.status === 'relief') this.strikeDamage(b.x, b.y, true);
      else if (this.status === 'lost') {
        // Sandbag chunks and dark gun parts thrown by each secondary.
        for (let i = 0; i < 6; i++) this.addDebris(b.x, b.y - 4, this.fx.range(-190, 190), this.fx.range(-330, -120), this.fx.range(0.9, 1.5), this.fx.range(2.6, 4.8), i % 3 === 0 ? '#3A332E' : i % 3 === 1 ? '#8C6C49' : '#B8956A', i % 3 === 0 ? 'shard' : 'panel');
      }
    }
  }

  // ---- defeat cascade ----------------------------------------------------------
  // Secondary explosions pop around the pit for ~4 s, throwing sandbags and gun parts, while ammo cooks off.
  // Times, positions and sizes are irregular so the cascade never leaves a stamped row of craters.
  private queueLossCascade() {
    let at = 0.1;
    for (let i = 0; i < 17; i++) {
      at += this.fx.range(0.1, 0.38);
      // (Never on the crest behind the pit, where the gunner comes down; the big ones over the pit and its lip.)
      const big = this.fx.next() < 0.3;
      const x = BUNKER.x + (big ? this.fx.range(4, 88) : this.fx.range(-24, 90)), y = groundAt(x) - this.fx.range(0, 20);
      this.blasts.push({ at, x, y, size: big ? this.fx.range(1.3, 1.9) : this.fx.range(0.55, 1.25), kind: big ? 'big' : 'ground', particles: this.fx.range(0.3, 0.55) });
    }
  }
  /**
   * The position falls: the gun barrel tears off its mount and tumbles, the mortar tube and the gunner are
   * thrown clear, every soldier on the ground rushes the knoll and the armor rolls in, still firing.
   */
  private beginOverrun() {
    const a = this.aimAngle;
    const piece = (kind: RuinPiece['kind'], x: number, y: number, vx: number, vy: number, angle: number, spin: number, len: number): RuinPiece =>
      ({ id: this.id(), kind, x, y, px: x, py: y, vx, vy, alive: true, angle, spin, len, grounded: false, age: 0 });
    // Every piece comes down on screen, clear of the frame's left edge (RUIN_MIN_X) and out in the open in front of the
    // pit (never lost in its fire): the barrel and the mortar tube on the lip, the two crewmen out over the slope, where
    // the enemy is coming up.
    // The gunner is blown back out of the pit onto the open crest behind it (clear of the fire and of the enemy), the
    // loader forward onto the slope, where the enemy leaves him a gap: both come down in plain view.
    this.ruin = [
      piece('barrel', PIVOT.x + Math.cos(a) * 12, PIVOT.y - Math.sin(a) * 12, this.fx.range(48, 72), -this.fx.range(335, 360), -a, this.fx.range(7.5, 9.5), 30),
      piece('tube', MORTAR_ORIGIN.x, MORTAR_ORIGIN.y - 4, this.fx.range(96, 110), -this.fx.range(300, 330), -0.9, -this.fx.range(6, 8), 20),
      piece('crew', PIVOT.x - 6, PIVOT.y - 6, -this.fx.range(50, 56), -this.fx.range(252, 266), 0, -this.fx.range(5, 6.5), 14.5),
      piece('crew', BUNKER.x - 30, BUNKER.y - 8, this.fx.range(104, 110), -this.fx.range(276, 284), 0.4, this.fx.range(4, 5.5), 14)
    ];
    for (const t of this.troopers) if (t.alive && this.isGround(t) && !t.commando && t.state !== 'stunned') this.joinOverrun(t);
    // Armor rolls forward to irregular stand-offs (never an even row) and keeps shelling the ruin.
    const armor = this.tanks.filter(t => t.alive && t.state !== 'descending' && t.state !== 'hardFall').sort((p, q) => p.x - q.x);
    let prev = -Infinity;
    for (const t of armor) {
      // Some hulls hold where they are and shell the ruin, others push in; gaps between them vary widely.
      let goal = Math.max(TANK_MIN_X, t.x - (this.fx.next() < 0.3 ? 0 : this.fx.range(30, 190)));
      goal = Math.max(goal, prev + this.fx.range(TANK_SEPARATION + 6, 150));
      t.slotX = Math.min(t.x, goal); prev = t.slotX;
      t.crawl = this.fx.range(16, 36);
      t.state = 'driving'; t.rangeTimer = this.fx.range(0.2, 1.4);
    }
  }
  /** Tumbling wreckage from the pit: ballistic, bouncing, trailing fire and smoke, then resting on the knoll. */
  private updateRuin(dt: number) {
    for (const r of this.ruin) {
      r.px = r.x; r.py = r.y; r.age += dt;
      if (r.grounded) continue;
      r.vy += 385 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.angle += r.spin * dt;
      if (r.x < RUIN_MIN_X) { r.x = RUIN_MIN_X; r.vx = Math.abs(r.vx) * 0.4; }
      if (this.fx.next() < dt * (r.kind === 'crew' ? 14 : 30)) {
        this.addParticle(r.x, r.y, 'smoke', this.fx.range(-12, 12), this.fx.range(-30, -8), this.fx.range(0.6, 1.0), this.fx.range(3, 5), 9, 'rgba(34,28,26,0.6)');
        if (r.kind !== 'crew') this.addParticle(r.x, r.y, 'fire', this.fx.range(-15, 15), this.fx.range(-20, 5), this.fx.range(0.14, 0.24), this.fx.range(3, 5), 4, this.fx.next() < 0.4 ? COLORS.fireCore : COLORS.fire, true);
      }
      const gy = groundAt(r.x) - (r.kind === 'crew' ? 3 : 2);
      if (r.y >= gy && r.vy > 0) {
        r.y = gy;
        if (r.vy < 90) {
          r.grounded = true; r.vx = 0; r.vy = 0; r.spin = 0;
          // Settle flat along the slope.
          const slope = Math.atan2(groundAt(r.x + 4) - groundAt(r.x - 4), 8);
          r.angle = slope + (Math.cos(r.angle) < 0 ? Math.PI : 0);
        } else {
          r.vy = -r.vy * 0.32; r.vx *= 0.55; r.spin *= -0.5;
          this.addBurst(r.x, gy, 'dust', 4, 60, 'rgba(216,176,122,0.55)');
          if (r.kind === 'barrel') this.addBurst(r.x, gy - 2, 'spark', 5, 150, COLORS.fireCore);
        }
      }
    }
  }
  private updateLossFire(dt: number) {
    const t = this.statusTimer;
    // Persistent pit fire, rising embers and ammo cook-off tracers.
    if (this.fx.next() < dt * 44) {
      this.addParticle(BUNKER.x + this.fx.range(-30, 30), BUNKER.y - 4 + this.fx.range(-4, 4), 'fire', this.fx.range(-18, 18), this.fx.range(-110, -50), this.fx.range(0.35, 0.7),
        this.fx.range(6, 12), 6, this.fx.next() < 0.35 ? COLORS.fireCore : COLORS.fire, true);
    }
    if (this.fx.next() < dt * 20) {
      this.addParticle(BUNKER.x + this.fx.range(-26, 26), BUNKER.y - 6, 'spark', this.fx.range(-60, 60), this.fx.range(-220, -90), this.fx.range(0.5, 1.0),
        this.fx.range(1.4, 2.2), 0, this.fx.next() < 0.5 ? '#FFF5CC' : '#FFB84D', true);
    }
    if (t < 3 && this.fx.next() < dt * 7) {
      const a = this.fx.range(Math.PI * 1.1, Math.PI * 1.9), sp = this.fx.range(260, 420);
      this.addParticle(BUNKER.x + this.fx.range(-10, 10), BUNKER.y - 8, 'spark', Math.cos(a) * sp, Math.sin(a) * sp, this.fx.range(0.35, 0.6), 2.2, 0, '#FFE08A', true);
    }
    // Black smoke column leaning with the wind.
    if (this.fx.next() < dt * 20) {
      this.addParticle(BUNKER.x + 14 + this.fx.range(-16, 16), BUNKER.y - 22, 'smoke', this.fx.range(10, 34), this.fx.range(-125, -80), this.fx.range(1.6, 2.3),
        this.fx.range(5, 8), 11, this.fx.next() < 0.6 ? 'rgba(30,25,23,0.6)' : 'rgba(56,46,40,0.52)');
    }
  }

  // ---- cosmetics -------------------------------------------------------------
  /** Multi-stage explosion. `particles` scales the particle budget (scripted carpets use less per blast). */
  explode(x: number, y: number, size: number, kind: Explosion['kind'], particles = 1) {
    this.explosions.push({ x, y, life: 0.42 + size * 0.12, maxLife: 0.42 + size * 0.12, radius: 30 + size * 26, kind });
    this.addTrauma(Math.min(0.45, 0.10 + size * 0.14)); this.flashAt(Math.min(0.5, 0.12 + size * 0.1));
    // Ground blasts leave a crater ringed by scorch.
    if ((kind === 'ground' || kind === 'big') && size >= 0.5 && y >= groundAt(x) - 18 && (x > 236 || this.status === 'lost')) this.groundMark(x, size);
    // Particle counts are kept lean: the explosion sprite carries the fireball, and canvas cost
    // scales with draw calls, so busy frames stay cheap enough to render.
    const n = Math.max(3, Math.round((6 + size * 7) * particles));
    const grounded = kind === 'ground' || kind === 'big';
    // Stage 1: bright white-gold fire core bursts + roaring orange fireball
    const coreCount = Math.max(2, Math.round(n * 0.35));
    for (let i = 0; i < coreCount; i++) {
      const a = grounded ? this.fx.range(Math.PI * 1.05, Math.PI * 1.95) : this.fx.range(0, TAU);
      const sp = this.fx.range(24, 95) * (0.7 + size * 0.35);
      this.addParticle(x + this.fx.range(-4, 4), y + this.fx.range(-4, 2), 'fire', Math.cos(a) * sp, Math.sin(a) * sp, this.fx.range(0.14, 0.32), this.fx.range(5, 9) * (0.7 + size * 0.3), 14, COLORS.fireCore, true);
    }
    const fireCount = Math.round(n * 0.7);
    for (let i = 0; i < fireCount; i++) {
      const a = grounded ? this.fx.range(Math.PI * 1.05, Math.PI * 1.95) : this.fx.range(0, TAU);
      const sp = this.fx.range(45, 160) * (0.7 + size * 0.4);
      this.addParticle(x, y, 'fire', Math.cos(a) * sp, Math.sin(a) * sp, this.fx.range(0.22, 0.52), this.fx.range(4.5, 9) * (0.7 + size * 0.3), 12, i % 3 === 0 ? COLORS.fireCore : COLORS.fire, true);
    }
    // Stage 2: warm-tan/charcoal billowing smoke puffs (no pitch-black blobs)
    const smokeCount = Math.round(n * 0.6);
    for (let i = 0; i < smokeCount; i++) {
      const a = this.fx.range(Math.PI * 1.08, Math.PI * 1.92), sp = this.fx.range(22, 84) * (0.6 + size * 0.3);
      const smokeCol = i % 2 === 0 ? 'rgba(92,78,66,0.62)' : 'rgba(116,100,86,0.52)';
      this.addParticle(x + this.fx.range(-10, 10), y + this.fx.range(-6, 4), 'smoke', Math.cos(a) * sp, Math.sin(a) * sp - 22, this.fx.range(1.0, 2.1) * (grounded ? 0.8 + size * 0.2 : 0.6), this.fx.range(7, 13) * (0.7 + size * 0.3), grounded ? 17 : 9, smokeCol);
    }
    // Stage 3: hot velocity-streaked spark showers
    const sparkCount = Math.round(n * 0.9);
    for (let i = 0; i < sparkCount; i++) {
      const a = grounded ? this.fx.range(Math.PI * 1.02, Math.PI * 1.98) : this.fx.range(0, TAU);
      const sp = this.fx.range(140, 350) * (0.65 + size * 0.3);
      this.addParticle(x, y, 'spark', Math.cos(a) * sp, Math.sin(a) * sp, this.fx.range(0.22, 0.62), this.fx.range(1.5, 2.2), 0, i % 2 === 0 ? '#FFF5CC' : '#FFB84D', true);
    }
    // Stage 4: a few crisp fragments (small and short-lived: vehicle parts come from the kill itself, and a sky full of
    // fast specks would read as incoming fire).
    const debrisCount = grounded ? Math.round(n * 0.4) : Math.max(2, Math.round(n * 0.2));
    for (let i = 0; i < debrisCount; i++) {
      const a = grounded ? this.fx.range(Math.PI * 1.12, Math.PI * 1.88) : this.fx.range(0, TAU);
      const sp = this.fx.range(60, 190) * (0.75 + size * 0.25);
      this.addDebris(x, y, Math.cos(a) * sp, Math.sin(a) * sp, this.fx.range(0.5, 1.05), this.fx.range(1.6, 3), i % 2 === 0 ? '#6A4A32' : '#4A382B', 'shard');
    }
    // Stage 5: tall vertical desert sand-and-fire geyser for ground & big impacts
    if (grounded) {
      const dustCount = Math.round((5 + size * 4) * particles);
      for (let i = 0; i < dustCount; i++) {
        this.addParticle(
          x + this.fx.range(-10, 10), y, 'dust',
          this.fx.range(-46, 46) * (0.7 + size * 0.25), this.fx.range(-300, -110) * (0.75 + size * 0.28),
          this.fx.range(0.65, 1.35), this.fx.range(4, 9) * (0.75 + size * 0.2), 10,
          i % 2 === 0 ? 'rgba(222,184,132,0.72)' : 'rgba(204,162,110,0.62)'
        );
      }
      const geyserFire = Math.round((3 + size * 2.5) * Math.max(0.5, particles));
      for (let i = 0; i < geyserFire; i++) {
        this.addParticle(
          x + this.fx.range(-7, 7), y - 2, 'fire',
          this.fx.range(-30, 30), this.fx.range(-240, -105) * (0.75 + size * 0.25),
          this.fx.range(0.24, 0.48), this.fx.range(5, 9.5) * (0.7 + size * 0.25), 10,
          i % 2 === 0 ? COLORS.fireCore : COLORS.fire, true
        );
      }
      const sandClods = Math.round((3 + size * 2) * particles);
      for (let i = 0; i < sandClods; i++) {
        this.addParticle(
          x + this.fx.range(-8, 8), y, 'debris',
          this.fx.range(-38, 38) * (0.7 + size * 0.2), this.fx.range(-340, -175) * (0.75 + size * 0.25),
          this.fx.range(0.7, 1.35), this.fx.range(1.8, 3.4), 0,
          i % 2 === 0 ? '#C89E68' : '#A67C4B'
        );
      }
    }
  }
  /**
   * Flak airburst (cosmetic): a bare `flak` explosion (the renderer draws the flash core and the dark ragged
   * puff for its whole 0.6-0.9 s life) plus two sparks. No screen flash, no shake, no smoke particles, so a
   * busy sky of small puffs stays crisp. Used for AA fuse bursts, near misses and hits on airframes.
   */
  private flakPuff(x: number, y: number, size = 1) {
    const life = 0.62 + 0.18 * size;
    this.explosions.push({ x, y, life, maxLife: life, radius: 10 + 9 * size, kind: 'flak' });
    for (let i = 0; i < 2; i++) {
      const a = this.fx.range(0, TAU), sp = this.fx.range(90, 190);
      this.addParticle(x, y, 'spark', Math.cos(a) * sp, Math.sin(a) * sp, this.fx.range(0.1, 0.2), 1.5, 0, i ? '#FFD27A' : '#FFF5CC', true);
    }
  }
  /** A big piece shed by a downed aircraft (rotor blade, tail boom, panel): tumbling fast, burning and trailing smoke as it falls. */
  private addChunk(x: number, y: number, vx: number, vy: number, size: number, chunk: DebrisChunk = 'panel') {
    const p = this.addDebris(x, y, vx, vy, this.fx.range(1.9, 2.6), size, this.fx.next() < 0.6 ? '#2B2420' : '#4E4038', chunk);
    if (p) { p.spin = (this.fx.next() < 0.5 ? -1 : 1) * this.fx.range(chunk === 'blade' ? 11 : 7, chunk === 'blade' ? 16 : 12); p.burning = true; }
  }
  /** A debris particle with a shape hint (see DebrisChunk). */
  private addDebris(x: number, y: number, vx: number, vy: number, life: number, size: number, color: string, chunk: DebrisChunk) {
    const p = this.addParticle(x, y, 'debris', vx, vy, life, size, 0, color);
    if (p) p.chunk = chunk;
    return p;
  }
  private flashAt(k: number) { if (k > this.flash) { this.flash = k; this.flashColor = COLORS.fireCore; } }
  /** `reserve`: extra headroom on the particle and puff budgets for a must-show particle (tracer strikes). */
  addParticle(x: number, y: number, kind: Particle['kind'], vx: number, vy: number, life: number, size: number, grow: number, color: string, additive = false, reserve = 0): Particle | undefined {
    if (this.particles.length >= LIMITS.particles + reserve) return undefined;
    if (kind === 'smoke' || kind === 'dust') { if (this.puffCount >= LIMITS.puffs + reserve) return undefined; this.puffCount++; }
    else if (kind === 'fire') { if (this.fireCount >= LIMITS.fireParticles) return undefined; this.fireCount++; }
    const gravity = kind === 'debris' || kind === 'brass' ? 520 : kind === 'spark' ? 260 : kind === 'smoke' ? -14 : kind === 'rag' ? 30 : kind === 'fire' ? -40 : kind === 'dust' ? 40 : 0;
    const drag = kind === 'smoke' || kind === 'dust' ? 1.6 : kind === 'fire' ? 3 : kind === 'rag' ? 0.8 : 0.4;
    const p: Particle = { id: 0, x, y, px: x, py: y, vx, vy, alive: true, life, maxLife: life, size, grow, color, gravity, drag, kind, spin: this.fx.range(-8, 8), angle: this.fx.range(0, TAU), additive };
    this.particles.push(p);
    return p;
  }
  private addBurst(x: number, y: number, kind: Particle['kind'], count: number, speed: number, color: string) {
    for (let i = 0; i < count; i++) {
      const a = this.fx.range(0, TAU), s = this.fx.range(speed * 0.3, speed);
      const p = this.addParticle(x, y, kind, Math.cos(a) * s, Math.sin(a) * s, this.fx.range(0.25, 0.6), this.fx.range(1.5, 3), kind === 'dust' ? 5 : 0, color, kind === 'spark');
      if (p && kind === 'debris') p.chunk = 'shard';
    }
  }
  private groundMark(x: number, size: number) {
    const gy = groundAt(x);
    this.addDecal(x, gy, 9 + size * 7, 'crater');
    if (size >= 0.9) this.addDecal(x + this.fx.range(-4, 4), gy, 14 + size * 9, 'scorch');
  }
  private addDecal(x: number, y: number, r: number, kind: Decal['kind']) {
    if (kind !== 'wreck') {
      // Repeated hits on one spot deepen the existing mark instead of stacking new ones.
      const near = this.decals.find(d => d.kind === kind && Math.abs(d.x - x) < r * 0.55 && Math.abs(d.y - y) < 10);
      if (near) { near.r = Math.min(Math.max(near.r, r) + 1.5, r * 1.4); near.life = Math.max(near.life, 30); return; }
    }
    const d: Decal = { x, y, r, life: kind === 'wreck' ? 45 : 30, kind, seed: this.fx.next() * 1000 };
    // Craters and scorch settle and stay for minutes, so the field scars up as the battle goes on.
    if (kind !== 'wreck') d.hold = this.fx.range(150, 210);
    this.decals.push(d);
    // Past the cap, the oldest settled scar starts fading out (never a pop); a hard cap backs it up.
    let scars = 0;
    for (const o of this.decals) if (o.kind !== 'wreck' && o.life > 6) scars++;
    if (scars > LIMITS.decals) {
      const old = this.decals.find(o => o.kind !== 'wreck' && o.life > 6);
      if (old) { old.hold = 0; old.life = 6; }
    }
    if (this.decals.length > LIMITS.decals + 24) {
      const i = this.decals.findIndex(o => o.kind !== 'wreck');
      this.decals.splice(i >= 0 ? i : 0, 1);
    }
  }
  /**
   * Tank wreck at the kill point, on the hull's depth lane (decal y = GROUND_Y + lane depth, so a far-lane hulk renders at
   * the far lane's scale and depth). Older wrecks it would overlap by more than ~30% sink away under the blast, and only
   * the newest few stay.
   */
  private addWreck(x: number, depth = 0) {
    for (const d of this.decals) if (d.kind === 'wreck' && Math.abs(d.x - x) < 34 && Math.abs(d.y - (GROUND_Y + depth)) < 9) d.life = Math.min(d.life, 1.2);
    this.addDecal(x, GROUND_Y + depth, 30, 'wreck');
    // The relief strike's hulks all stay burning for the victory (the strike is the end of the fight).
    const wrecks = this.decals.filter(d => d.kind === 'wreck' && d.life > 3), keep = this.status === 'relief' ? LIMITS.wrecks + 2 : LIMITS.wrecks;
    for (let i = 0; i < wrecks.length - keep; i++) wrecks[i]!.life = Math.min(wrecks[i]!.life, 3);
  }
  private updateCosmetics(dt: number) {
    // Damaged sandbags smoulder while the fight is on; once the relief arrives the gun is held and the pit goes quiet.
    for (let i = 0; i < (this.status === 'relief' ? 0 : 3 - this.integrity); i++) {
      if (this.fx.next() < dt * 9) {
        const x = BUNKER.x - 40 + i * 38, y = BUNKER.y - 4;
        this.addParticle(x, y, 'smoke', this.fx.range(-5, 5), -30, 1.2, 3, 10, 'rgba(92,78,66,0.48)');
      }
    }
    for (const e of this.explosions) e.life -= dt;
    // A settled scar holds at SCAR_SETTLED life (an old, opaque mark) until its hold runs out, then fades.
    for (const d of this.decals) {
      if ((d.hold ?? 0) > 0 && d.life <= SCAR_SETTLED) d.hold = (d.hold ?? 0) - dt;
      else d.life -= dt;
    }
    let puffs = 0, fires = 0, trails = 0;
    for (const p of this.particles) {
      if (!p.alive) continue;
      p.px = p.x; p.py = p.y; p.life -= dt; if (p.life <= 0) { p.alive = false; continue; }
      if (p.kind === 'smoke' || p.kind === 'dust') puffs++;
      else if (p.kind === 'fire') fires++;
      p.vy += p.gravity * dt; const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k;
      p.x += p.vx * dt; p.y += p.vy * dt; p.size += p.grow * dt; p.angle += p.spin * dt;
      if ((p.kind === 'debris' || p.kind === 'brass') && p.y > groundAt(p.x)) { p.y = groundAt(p.x); p.vy *= -0.3; p.vx *= 0.6; }
      // Big airframe chunks trail thin smoke while they tumble down (a few at a time).
      if (p.kind === 'debris' && p.size >= 5 && trails < 6 && p.y < groundAt(p.x) - 12 && p.life > 0.4) {
        trails++;
        if (this.fx.next() < dt * 7) this.chunkSmoke.push(p.x, p.y);
      }
    }
    this.puffCount = puffs; this.fireCount = fires;
    for (let i = 0; i < this.chunkSmoke.length; i += 2) {
      this.addParticle(this.chunkSmoke[i]!, this.chunkSmoke[i + 1]!, 'smoke', this.fx.range(-10, 10), this.fx.range(-24, -8), this.fx.range(0.5, 0.75), 2.6, 9, 'rgba(40,34,32,0.55)');
    }
    this.chunkSmoke.length = 0;
  }
  private cleanup() {
    this.aircraft = this.aircraft.filter(a => a.alive); this.troopers = this.troopers.filter(t => t.alive); this.tanks = this.tanks.filter(t => t.alive); this.mines = this.mines.filter(m => m.alive);
    // Armor draws back to front (renderers iterate in array order).
    this.tanks.sort((a, b) => a.y - b.y || a.id - b.id);
    this.aaShells = this.aaShells.filter(s => s.alive); this.mortarShells = this.mortarShells.filter(m => m.alive); this.enemyProjectiles = this.enemyProjectiles.filter(p => p.alive);
    this.explosions = this.explosions.filter(e => e.life > 0); this.particles = this.particles.filter(p => p.alive); this.decals = this.decals.filter(d => d.life > 0);
    this.banzai = this.banzai.filter(g => !g.resolved); this.friendlies = this.friendlies.filter(f => f.alive);
  }
  private contextCaptions() {
    if (this.elapsed > 8 && this.troopers.some(t => t.state === 'rallied')) {
      const n = this.banzaiSize() === 4 ? 'Four' : 'Three';
      this.sayOnce('rally', 'TROOPS GATHERING', `${n} at the cactus will charge.`, 2.4);
    }
    if (this.tanks.some(t => t.state === 'aiming')) this.sayOnce('tankAim', 'TANK AIMING', 'A mortar hit spoils its shot.', 2);
    const activeHeat = this.weapon === 'aa' ? this.aaHeat : this.mortarHeat;
    const activeWarn = this.weapon === 'aa' ? WEAPONS.aa.warn : WEAPONS.mortar.warn;
    if (!activeHeat.overheated && activeHeat.value >= activeWarn) {
      this.sayOnce('hotswap', 'HOT SWAP', 'SPACE vents heat as you swap.', 2.2);
    }
  }
  private id() { return this.nextId++; }
}
