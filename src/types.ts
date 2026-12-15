export type WeaponMode = 'aa' | 'mortar';
export interface Vec { x: number; y: number; }
export interface Kinematic { id: number; x: number; y: number; px: number; py: number; vx: number; vy: number; alive: boolean; }
export interface HeatState { value: number; overheated: boolean; lock: number; cooldown: number; }
export interface InputState { mouse: Vec; fireHeld: boolean; focused: boolean; }

export type GameEventType =
  | 'aaShot' | 'mortarShot' | 'mortarWhistle' | 'overheat' | 'vented' | 'hotSwapVent' | 'impact' | 'vehicleHit' | 'vehicleDestroyed' | 'ricochet'
  | 'canopyCut' | 'trooperDown' | 'splat' | 'crush' | 'officerWhistle' | 'airMineDrop' | 'tankFire' | 'tankLock' | 'jetWarning' | 'missileRelease' | 'banzaiWarning'
  | 'commandoWarning' | 'bunkerHit' | 'bunkerDestroyed' | 'relief' | 'friendlyJet' | 'transportDrop' | 'lost';
export interface GameEvent { type: GameEventType; x?: number; y?: number; strength?: number; }

/**
 * Shape hint for a 'debris' particle, so it reads as a recognisable vehicle part rather than a generic shard:
 * - 'blade': a long thin rotor / propeller blade (helicopters, transport props), tumbling fast;
 * - 'panel': a flat skin or armour plate, hatch, wing or tail panel (aircraft and tanks; sandbag slabs in the defeat);
 * - 'track': a short run of tank-track links (tank kills only);
 * - 'shard': a small fragment of a blast or a body (no warhead-like hot tip: it is not a projectile);
 * - 'turret': a tank turret blown off its hull (the Metal Slug turret pop): one per tank kill, thrown high, tumbling
 *   slowly and burning, then bouncing on the sand (size ~7-8: half the turret's length, barrel included);
 * - 'wheel': a road wheel or landing-gear wheel, a small disc that rolls and bounces (size ~2.6-3.6 = its radius).
 * Undefined on sand clods (light, earth-coloured debris) and on non-debris particles. `size` stays the piece's
 * half-length in px (blades and panels are 5-9.5, tracks ~3.5-5, shards 1.6-4).
 */
export type DebrisChunk = 'blade' | 'panel' | 'track' | 'shard' | 'turret' | 'wheel';
export interface Particle extends Kinematic {
  life: number; maxLife: number; size: number; grow: number; color: string; gravity: number; drag: number;
  kind: 'spark' | 'smoke' | 'fire' | 'debris' | 'dust' | 'brass' | 'rag';
  spin: number; angle: number; additive: boolean;
  /** Debris shape hint (see DebrisChunk); renderers fall back to a generic shard when it is missing. */
  chunk?: DebrisChunk;
  /** Debris that is still burning (big airframe pieces on the way down): it may trail smoke or flame; nothing else should. */
  burning?: boolean;
}
export interface Decal {
  x: number; y: number; r: number; life: number; kind: 'crater' | 'scorch' | 'wreck'; seed: number;
  /**
   * Seconds a settled scar (crater, scorch) stays on the field before it starts to fade. While it is held,
   * `life` stops counting down at a settled value, so renderers keep reading it as an old, fully opaque mark.
   */
  hold?: number;
}
export interface SpawnEventState {
  time: number; due: number; kind: 'helicopter' | 'transport' | 'jet'; drops: number; phaseEnd: number; commando: boolean; lane: 0 | 1 | 2 | undefined;
  variant: 'troop' | 'gunship'; done: boolean;
  /** Formation size: helicopters fly in echelon, jets in pairs. */
  count: number;
  /** Tanks carried by a transport. */
  cargo: number;
  caption: string; captionSub: string; force: boolean;
  /** Air mines a scheduled transport carries (overrides the phase default). */
  mines?: number;
  /** Jet pair: seconds the wingman enters behind the lead (default 0.32). */
  wingDelay?: number;
}

interface AirBase extends Kinematic {
  hp: number; maxHp: number; spin: number; tilt: number; hitFlash: number; smokeTimer: number;
  /** Seconds since the aircraft was shot down (0 while flying). */
  burn?: number;
  /** Mid-air secondary explosions still to come while it falls, and the countdown to the next one. */
  secondaries?: number; secondaryTimer?: number;
  /**
   * Seconds since the airframe began its climb-out (undefined while on task). Its job done (drops, salvo, cargo), a
   * helicopter or transport climbs away off the top of the frame before it reaches the left third of the sky, so it
   * never crosses over the gun pit (jets never set it). A climbing-out airframe is never an attack. Also set on every
   * helicopter and transport once the position is lost: they pull up and break away.
   */
  egress?: number;
  /**
   * Coordinated strike id: airframes that attack together (a gunship pair rippling its salvos at once, a jet pair firing
   * twin missiles) share it. The attack clock counts the strike as one attack with one impact slot, and the sandbags'
   * post-hit grace means one strike costs at most one sandbag, however many of its rounds get through.
   */
  strike?: number;
}
export interface Helicopter extends AirBase {
  kind: 'helicopter'; variant: 'troop' | 'gunship'; speed: number; lane: number; dropXs: number[]; dropsDone: number; dropTell: number; commando: boolean; commandoDone: boolean;
  state: 'flying' | 'dropTell' | 'dying';
  /** Paratroopers released per drop point. */
  stick?: number;
  /** Seconds a gunship has hovered at its firing point waiting for a clear shot window. */
  hold?: number;
  /** Countdown to the next suppressive rocket a holding gunship puts into the knoll slope. */
  suppress?: number;
  /** Rockets still to come in the current salvo (late gunships ripple 2-3 rockets, 0.12-0.24 s apart, staying in 'dropTell'). */
  salvoLeft?: number;
  /** Altitude offset (px) the helicopter is easing toward to stay clear of a falling wreck or another airframe. */
  dodge?: number;
  /** Countdown to the next strafing burst (gunships) or door-gun burst (troop ships). Cosmetic suppressive fire. */
  strafe?: number;
  /** Tracer rounds left in the current burst, and the slope x the burst is walking toward the pit. */
  burstLeft?: number; burstX?: number;
  /** Position lost: this ship breaks away to the left (it was over the ridge) rather than backing off to the right. */
  breakLeft?: boolean;
}
export interface Transport extends AirBase {
  kind: 'transport'; speed: number; releaseX: number; tell: number; cargoReleased: boolean; mineReleased: boolean; state: 'flying' | 'dropTell' | 'dying';
  /** Tanks carried and tanks already dropped; cargoReleased turns true once every tank is out. */
  cargo?: number; cargoDropped?: number;
  /** Cruise altitude (y) it eases back to after dipping for a drop. */
  alt?: number;
  /** Air mines still aboard (released one after another once the tanks are out, AIR ALARM onward). */
  mines?: number;
}
export interface Jet extends AirBase {
  kind: 'jet'; altitude: number; state: 'warning' | 'flying' | 'dying'; warning: number; lock: number; lockStarted: boolean; fired: boolean;
  /** Attack dive depth (px below cruise altitude) the jet is easing toward: dips on the lock, pulls up after release. */
  dive?: number;
}
export type Aircraft = Helicopter | Transport | Jet;

export type TrooperState = 'falling' | 'parachute' | 'hardFall' | 'stunned' | 'walking' | 'rallied' | 'windup' | 'charging' | 'climbing' | 'ledge' | 'dead';
export interface Trooper extends Kinematic {
  kind: 'trooper'; state: TrooperState; stateTimer: number; canopy: number; fallStartY: number; drift: number;
  chargeGroup: number | null; slot: number;
  /** Ground depth-lane offset in px, range [-12, 8] (negative = further back). Three staggered lanes plus jitter. */
  depth: number;
  phase: number; swing: number; commando: boolean; officer: boolean; speedMult: number;
  /** Ground lane index (0 back, 1 middle, 2 front) that `depth` settles toward. */
  lane: number;
  /** Overrun target x on the knoll once the position is lost. */
  goalX?: number;
  /** Marching in at the double from beyond the right edge (cleared on reaching the rally point). */
  march?: boolean;
  /** Id of the troop ship that dropped this soldier (it never dodges its own stick). */
  carrier?: number;
  /** Banzai jump-off spot (x) this soldier steps out to while his squad forms its charge (cleared when it goes). */
  formX?: number;
}
export interface Tank extends Kinematic {
  kind: 'tank'; state: 'descending' | 'hardFall' | 'driving' | 'aiming' | 'recovery' | 'dead'; canopy: boolean; fallStartY: number;
  hp: number; maxHp?: number; stateTimer: number; slotX: number; shotCooldown: number; recoil: number; hitFlash: number; barrel: number; smokeTimer: number;
  /** Countdown to the next harmless ranging shot that falls short on the knoll slope. */
  rangeTimer?: number;
  /** Length (s) of the current aiming wind-up: stateTimer counts down from this while state is 'aiming' (<= UNITS.tankAimTime). */
  aimTotal?: number;
  /** Crawl speed (px/s): varies per tank so armor never moves in lockstep. */
  crawl?: number;
  /** Seconds this tank has been held up behind another hull (it re-plans its firing position when stuck). */
  blocked?: number;
  /**
   * Strike id while this tank's aimed shot is timed to land with a gunship salvo (combined fire, AIR ALARM on) or with
   * another tank's shot (a two-gun battery, HEAVY DROP on): both wind-ups are one attack on the clock, and the post-hit
   * grace makes them cost at most one sandbag.
   */
  strike?: number;
  /**
   * Ground depth lane: 0 = far (further back: higher on screen, drawn slightly smaller and hazier), 1 = near.
   * Armor parks staggered across the two lanes, so a group reads as a formation in depth, never a row nose to tail.
   */
  lane: 0 | 1;
  /**
   * Depth offset (px) of the tank's lane (TANK_LANES: far -10, near +6). It is ALREADY INCLUDED in `y` once the tank
   * is on the ground (y = GROUND_Y - UNITS.tankH + depth): renderers use it for scale and haze, never add it to y.
   */
  depth: number;
  /**
   * The current aimed wind-up was started by the armor watch (HOLD THE LINE keeps a gun laid on the pit, wound up to the
   * next free impact slot): it keeps its impact gap to every other attack but does not take one of the concurrent-attack slots.
   */
  watch?: boolean;
}
export interface AirMine extends Kinematic {
  kind: 'airMine'; pulse: number;
  /** Drifting onto the gun pit (a real attack); unarmed mines drift down harmlessly onto the slope. */
  armed?: boolean;
  /** Where it comes down (x): it steers its drogue onto it, swinging clear of aircraft on the way (see `drift`). */
  landX?: number;
  /** Sideways swing (px/s) on its drogue away from a nearby airframe; it fades out before landing. */
  drift?: number;
}
export interface AAShell extends Kinematic {
  kind: 'aa'; life: number; angle: number; initialAngle: number; turnRate: number; radius: number; trail: Vec[];
  /** Time fuse set: the round has climbed clear of every target and airbursts as flak shortly. */
  fused?: boolean;
  /** Already threw a proximity flak burst beside an aircraft it narrowly missed (cosmetic, once per round). */
  prox?: boolean;
}
export interface MortarShell extends Kinematic { kind: 'mortar'; radius: number; whistled: boolean; trail: Vec[]; }
export interface TankShell extends Kinematic {
  kind: 'tankShell'; radius: number; angle: number; trail: Vec[]; /** Ranging shot: lands short, never aimed at the pit. */ ranging?: boolean;
  /** Strike id when this shot is part of a combined strike (fired to land with a gunship salvo): one attack on the clock. */
  salvo?: number;
}
export interface Missile extends Kinematic {
  kind: 'missile'; radius: number; angle: number; weave: number; trail: Vec[];
  /** Seconds since launch (a round just off the rail cannot be hit yet: AA fire there strikes the launcher). */
  age?: number;
  /** Strike id of a twin-missile jet pair (both missiles are one attack on the clock). */
  salvo?: number;
}
export interface GunshipRocket extends Kinematic {
  kind: 'rocket'; radius: number; angle: number; trail: Vec[];
  /** Suppressive fire into the slope, never aimed at the pit. */ ranging?: boolean;
  /** Salvo id: rockets rippled from one gunship attack share it (one attack, one possible hit). */
  salvo?: number;
  /** Aimed rocket only: seconds since it left the rail (it drops nose-low, then boosts and curves onto the pit). */
  boost?: number;
  /**
   * Small machine-gun tracer round (always with `ranging: true`): gunship strafing runs and door-gun bursts
   * raking the slope in front of the pit. Purely suppressive: no damage, no telegraph, cannot be shot down.
   * Renderers should draw it as a short hot streak (radius ~2.5), not as a rocket.
   */
  tracer?: boolean;
}
export type EnemyProjectile = TankShell | Missile | GunshipRocket;
export interface BanzaiGroup { id: number; members: number[]; timer: number; committed: boolean; resolved: boolean; }
export interface Explosion { x: number; y: number; life: number; maxLife: number; radius: number; kind: 'ground' | 'air' | 'big' | 'flak'; }
export interface FriendlyJet extends Kinematic {
  fired: number;
  /** Ground x positions this jet still has to bomb (relief carpet run), in release order. */
  bombs?: number[];
  /**
   * Per-jet attitude (radians, + = nose up), so a strike wing never reads as stamped clones: each airframe flies its own
   * shallow climb or dive (vy follows it) and the sprite and its contrail should be drawn rotated by it. |bank| <= ~0.09.
   */
  bank?: number;
  /** Per-jet size variation (~0.92-1.18; undefined = 1): the depth cue of a loose formation (the low, nearer ships are larger). */
  scale?: number;
  /** Horizontal lead (px) ahead of its bomb point at which this jet releases (default 260). */
  reach?: number;
  /** Second wave: 'bomber' (drops a stick onto the rolling bomb line) or 'escort' (low top cover firing rockets ahead). */
  role?: 'bomber' | 'escort';
}
/** A scripted ground or air blast queued against statusTimer (relief carpet run, defeat cascade). */
export interface QueuedBlast { at: number; x: number; y: number; size: number; kind: 'ground' | 'air' | 'big'; particles: number; }
/**
 * A relief rocket (target >= 0: homing on that entity id) or bomb (target -1 first wave, -2 second wave: falls under
 * gravity). A second-wave bomb carries its own blast: it bursts at `ground` (y) with `size` / `blast`, so the bomb line
 * rolls across the field left to right with varied blasts instead of a stamped wall.
 */
export interface ReliefRocket extends Kinematic {
  target: number; trail: Vec[];
  /** Bomb only: blast size and kind on impact, and the y at which it bursts (ground, or a low airburst above it). */
  size?: number; blast?: 'ground' | 'big' | 'air'; ground?: number;
}
/**
 * Wreckage thrown out of the gun pit when the position is lost: the AA barrel torn off its mount,
 * the mortar tube and the gunner. Tumbles ballistically (angle/spin), bounces, then rests on the knoll.
 */
export interface RuinPiece extends Kinematic {
  kind: 'barrel' | 'tube' | 'crew';
  angle: number; spin: number;
  /** Length of the piece in px (barrel ~30, tube ~20, crew ~14). */
  len: number;
  /** True once it has come to rest on the ground. */
  grounded: boolean;
  /** Seconds since it was thrown. */
  age: number;
}
export type Status = 'active' | 'relief' | 'lost';
export type RibbonId = 'ironRidge' | 'domino' | 'coldSteel' | 'interceptor';
/** Per-run tallies for the debrief. Reset with the mission; never used for gameplay decisions. */
export interface MissionStats {
  aircraftDowned: number; troopersKilled: number; tanksDestroyed: number; missilesIntercepted: number;
  shotsFired: number; shotsHit: number;
}
