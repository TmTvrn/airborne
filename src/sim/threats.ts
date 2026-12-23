// Read-only views of the threats on the field, for renderers and pacing.
import { UNITS } from '../config.js';
import type { Game, ThreatKind } from '../game.js';
import { carrierEta, chargeEta, commandoFallTime, frontRunner, jetEta, mineEta, roundEta, salvoEta, shellFlight } from './estimates.js';
import { isSuppressive } from './projectileKinds.js';

export interface Threat { id: number; kind: ThreatKind; x: number; y: number; eta: number; }

/** Recycled entries: the renderer asks several times a frame. */
const pool: Threat[] = [];
const list: Threat[] = [];

function add(id: number, x: number, y: number, kind: ThreatKind, eta: number) {
  const t = pool[list.length] ?? (pool[list.length] = { id, kind, x, y, eta });
  t.id = id; t.kind = kind; t.x = x; t.y = y; t.eta = eta;
  list.push(t);
}
const push = (e: { id: number; x: number; y: number }, kind: ThreatKind, eta: number) => add(e.id, e.x, e.y, kind, eta);
const sooner = (a: Threat, b: Threat) => a.eta - b.eta;

/**
 * Every live attack with the entity delivering it and its estimated time to impact (s), soonest first.
 * The list and its entries are reused: read it before the next call.
 */
export function nextThreats(g: Game): readonly Threat[] {
  list.length = 0;
  if (g.status !== 'active') return list;
  for (const a of g.aircraft) {
    if (!a.alive || a.state === 'dying') continue;
    if (a.kind === 'jet') { if (!a.fired) push(a, 'jet', jetEta(g, a)); }
    else if (a.kind === 'helicopter') {
      if (a.variant === 'gunship' && a.state === 'dropTell') push(a, 'gunship', salvoEta(a));
      else if (a.commando && !a.commandoDone) push(a, 'commando', carrierEta(a.x, a.y, Math.abs(a.vx)));
    }
  }
  for (const p of g.enemyProjectiles) {
    if (!p.alive || isSuppressive(p)) continue;
    push(p, p.kind === 'tankShell' ? 'shell' : p.kind, roundEta(g, p));
  }
  for (const t of g.tanks) if (t.alive && t.state === 'aiming') push(t, 'tank', t.stateTimer + shellFlight(t));
  for (const group of g.banzai) {
    if (group.resolved) continue;
    const lead = frontRunner(g, group);
    if (lead) add(group.id, lead.x, lead.y, 'banzai', (group.committed ? 0 : Math.max(0, group.timer)) + chargeEta(g, lead));
  }
  for (const t of g.troopers) {
    if (!t.alive || !t.commando) continue;
    if (t.state === 'ledge') push(t, 'commando', t.stateTimer);
    else if (t.state === 'falling' || t.state === 'parachute') push(t, 'commando', commandoFallTime(t) + UNITS.commandoLedgeTime);
  }
  for (const m of g.mines) if (m.alive && m.armed) push(m, 'mine', mineEta(m.x, m.y, m.vy));
  return list.sort(sooner);
}

/**
 * A threat with a visible wind-up is on the field. A jet counts from its lock line, or from the start of its attack
 * run when `approachingJets` is set.
 */
export function telegraphing(g: Game, approachingJets: boolean) {
  for (const t of g.tanks) if (t.alive && t.state === 'aiming') return true;
  for (const a of g.aircraft) if (a.alive && a.kind === 'jet' && (approachingJets ? a.state === 'flying' : a.lockStarted) && !a.fired) return true;
  for (const p of g.enemyProjectiles) if (p.alive && !isSuppressive(p)) return true;
  for (const b of g.banzai) if (!b.resolved) return true;
  for (const t of g.troopers) if (t.alive && t.commando && t.state === 'ledge') return true;
  for (const m of g.mines) if (m.alive) return true;
  return false;
}

/** Nothing left to engage: no live airframe on task, soldier, tank, mine or aimed round. */
export function fieldIsClear(g: Game) {
  for (const a of g.aircraft) if (a.alive && a.state !== 'dying' && a.egress === undefined) return false;
  for (const t of g.troopers) if (t.alive) return false;
  for (const t of g.tanks) if (t.alive) return false;
  for (const m of g.mines) if (m.alive) return false;
  for (const p of g.enemyProjectiles) if (p.alive && !isSuppressive(p)) return false;
  return true;
}
