// Read-only views of the threats on the field, for renderers and pacing.
import { UNITS } from '../config.js';
import type { Game, ThreatKind } from '../game.js';
import { carrierEta, chargeEta, commandoFallTime, frontRunner, jetEta, mineEta, roundEta, salvoEta, shellFlight } from './estimates.js';
import { isSuppressive } from './projectileKinds.js';

export interface Threat { id: number; kind: ThreatKind; x: number; y: number; eta: number; }

/** Every live attack with the entity delivering it and its estimated time to impact (s), soonest first. */
export function nextThreats(g: Game): Threat[] {
  const out: Threat[] = [];
  if (g.status !== 'active') return out;
  const push = (e: { id: number; x: number; y: number }, kind: ThreatKind, eta: number) => out.push({ id: e.id, kind, x: e.x, y: e.y, eta });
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
    if (lead) out.push({ id: group.id, kind: 'banzai', x: lead.x, y: lead.y, eta: (group.committed ? 0 : Math.max(0, group.timer)) + chargeEta(g, lead) });
  }
  for (const t of g.troopers) {
    if (!t.alive || !t.commando) continue;
    if (t.state === 'ledge') push(t, 'commando', t.stateTimer);
    else if (t.state === 'falling' || t.state === 'parachute') push(t, 'commando', commandoFallTime(t) + UNITS.commandoLedgeTime);
  }
  for (const m of g.mines) if (m.alive && m.armed) push(m, 'mine', mineEta(m.x, m.y, m.vy));
  return out.sort((a, b) => a.eta - b.eta);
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
