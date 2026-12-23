// Damage to the gun pit: one attack costs at most one sandbag, followed by a breather.
import { BUNKER, COLORS, MERCY_AFTER_HIT, groundAt } from '../config.js';
import { clamp } from '../collision.js';
import type { Game } from '../game.js';
import { announce, clearCaption } from './captions.js';
import { beginOverrun, queueLossCascade } from './defeat.js';
import { addDecal, addTrauma, explode } from './effects.js';
import { jetEta, shellFlight } from './estimates.js';

export type DamageSource = 'missile' | 'tank' | 'banzai' | 'commando';
const HIT_CAPTION: Record<DamageSource, string> = { missile: 'MISSILE HIT', tank: 'TANK SHELL HIT', banzai: 'OVERRUN!', commando: 'SATCHEL CHARGE!' };

export function queueBunkerDamage(g: Game, source: DamageSource) { g.pendingDamage.push(source); }

/** Applies this tick's hit, if any. Returns true when it lost the position. */
export function resolvePendingDamage(g: Game): boolean {
  const [source] = g.pendingDamage;
  if (!source) return false;
  g.pendingDamage.length = 0;
  if (g.spawnProtection > 0 || g.damageGrace > 0) { g.events.push({ type: 'impact', x: BUNKER.x, y: BUNKER.y, strength: 0.6 }); return false; }
  g.integrity--; g.damageVignette = 1; g.clock.lastHitAt = g.elapsed;
  // Mercy is on impacts, not wind-ups: attacks may telegraph again soon, but none can land inside the window.
  // Down to the last sandbag it is longer, so attacks already in flight cannot finish it off at once.
  const mercy = g.integrity === 1 ? MERCY_AFTER_HIT * 1.5 : MERCY_AFTER_HIT;
  g.clock.mercyUntil = g.elapsed + mercy; g.damageGrace = Math.max(MERCY_AFTER_HIT, mercy);
  g.clock.threatReadyAt = Math.max(g.clock.threatReadyAt, g.elapsed + 1.5);
  callOffAttacks(g);
  g.events.push({ type: 'bunkerHit', x: BUNKER.x, y: BUNKER.y, strength: 4 }); addTrauma(g, 0.78); g.flash = 0.6; g.flashColor = COLORS.critical; g.hitStop = 0.08;
  explode(g, BUNKER.x + 10, BUNKER.y - 10, 1.4, 'big');
  if (g.integrity > 0) {
    announce(g, HIT_CAPTION[source], g.integrity === 1 ? 'One more hit and the position falls.' : 'The sandbags are failing.', 1.8);
    return false;
  }
  losePosition(g);
  return true;
}

/** The enemy regroups: wind-ups that would land just after the breather are called off. */
function callOffAttacks(g: Game) {
  const calm = g.clock.mercyUntil + 2;
  for (const a of g.aircraft) {
    if (!a.alive || a.state === 'dying') continue;
    if (a.kind === 'jet' && !a.fired && g.elapsed + jetEta(g, a) < calm) a.fired = true;
    else if (a.kind === 'helicopter' && a.variant === 'gunship' && a.state === 'dropTell') { a.state = 'flying'; a.salvoLeft = 0; a.dropsDone = a.dropXs.length; }
  }
  for (const t of g.tanks) {
    if (t.alive && t.state === 'aiming' && g.elapsed + t.stateTimer + shellFlight(t) < calm) { t.state = 'recovery'; t.stateTimer = 1.0; t.watch = false; delete t.strike; }
  }
  // Armed mines swing off onto the slope.
  for (const m of g.mines) {
    if (!m.alive || !m.armed) continue;
    const landX = g.rng.range(330, 420), fall = Math.max(0.5, (groundAt(landX) - 10 - m.y) / Math.max(1, m.vy));
    m.armed = false; m.vx = clamp((landX - m.x) / fall, -40, 60); m.landX = landX;
  }
}

function losePosition(g: Game) {
  g.integrity = 0; g.status = 'lost'; g.statusTimer = 0;
  g.events.push({ type: 'bunkerDestroyed', x: BUNKER.x, y: BUNKER.y, strength: 6 }); g.events.push({ type: 'lost' });
  addTrauma(g, 1); g.flash = 1; explode(g, BUNKER.x, BUNKER.y - 10, 3, 'big'); addDecal(g, BUNKER.x, BUNKER.y + 4, 50, 'scorch');
  clearCaption(g);
  queueLossCascade(g);
  beginOverrun(g);
}
