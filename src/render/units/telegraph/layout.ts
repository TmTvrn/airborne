// Geometry of the long lines and arcs: shell flight, tank lob, mine landing.
import { BUNKER, H, UNITS, W, groundAt } from '../../../config.js';
import type { Game } from '../../../game.js';
import type { AirMine, EnemyProjectile, Tank } from '../../../types.js';
import { JET_HALF } from '../airGeometry.js';
import { heliGeo } from '../helicopter.js';
import { TANK_BARREL, tankScale, tankVariant } from '../tanks.js';
import { gunshipSource, jetSource } from './inbound.js';
import { SHELL_GRAVITY, SHELL_SPEED, SHELL_TARGET, inPit, inStandoff, standoffEdge, trimToStandoff } from './pitGeometry.js';
import type { ThreatView } from './ranking.js';

/** Where a tank shell in flight comes down (filled by shellPath). */
export const shellEnd = { x: 0, y: 0, ground: false, n: 0 };
/** The ballistic path of a shell in flight (mirrors the sim's gravity) until the pit, the ground or the edge; keeps the first `keep` points. */
export function shellPath(pr: EnemyProjectile, out: number[], keep = Infinity) {
  out.length = 0; out.push(pr.x, pr.y);
  let x = pr.x, y = pr.y, vy = pr.vy, ground = false, n = 0;
  const vx = pr.vx, dt = 0.03;
  for (let i = 0; i < 300; i++) {
    vy += SHELL_GRAVITY * dt;
    const nx = x + vx * dt, ny = y + vy * dt, gy = groundAt(nx);
    if (!inPit(nx, ny) && ny >= gy) { x = nx; y = gy; ground = true; } else { x = nx; y = ny; }
    n++;
    if (n <= keep) out.push(x, y);
    if (ground || inPit(x, y) || x < -30 || x > W + 30 || y > H) break;
  }
  shellEnd.x = x; shellEnd.y = y; shellEnd.ground = ground; shellEnd.n = n;
}

/** An aiming tank's predicted lob from its muzzle to the pit bracket (30 steps), into `out`. */
function tankArc(t: Tank, out: number[]) {
  const { mx, my, T, at } = tankLob(t);
  out.length = 0; out.push(mx, my);
  for (let i = 1; i <= 30; i++) { const q = at(T * i / 30); out.push(q.x, q.y); if (inPit(q.x, q.y)) break; }
}

export const DROP_X = BUNKER.x + UNITS.commandoDropOffset;
/** Lays out a ranked threat's long line (rank 0/1) into v.pts; false if it has none this frame. */
export function layoutLine(g: Game, v: ThreatView): boolean {
  const P = v.pts; P.length = 0;
  switch (v.kind) {
    case 'jet': {
      const j = g.aircraft.find(c => c.id === v.id);
      if (!j || j.kind !== 'jet' || j.state !== 'flying' || j.x - JET_HALF > W - 8) return false;
      // a seek line waits until the whole jet is in frame (a lock line never waits)
      if (!j.lockStarted && j.x + JET_HALF > W - 2) return false;
      const [sx, sy] = jetSource(j), [ex, ey] = standoffEdge(sx, sy);
      if (inStandoff(sx, sy)) return false;
      P.push(sx, sy, ex, ey); return true;
    }
    case 'missile': case 'rocket': {
      const pr = g.enemyProjectiles.find(p => p.id === v.id && p.alive);
      if (!pr || inStandoff(pr.x, pr.y)) return false;
      const [ex, ey] = standoffEdge(pr.x, pr.y), d = Math.hypot(ex - pr.x, ey - pr.y) || 1, r0 = pr.kind === 'missile' ? 34 : 22;
      if (d <= r0 + 16) return false;
      P.push(pr.x + (ex - pr.x) / d * r0, pr.y + (ey - pr.y) / d * r0, ex, ey); return true;
    }
    case 'shell': {
      const pr = g.enemyProjectiles.find(p => p.id === v.id && p.alive);
      if (!pr || inPit(pr.x, pr.y)) return false;
      shellPath(pr, P); trimToStandoff(P); return P.length >= 4;
    }
    case 'tank': {
      const t = g.tanks.find(o => o.id === v.id && o.alive);
      if (!t || t.state !== 'aiming') return false;
      tankArc(t, P); trimToStandoff(P); return P.length >= 4;
    }
    case 'gunship': {
      const h = g.aircraft.find(c => c.id === v.id && c.alive);
      if (!h) return false;
      const [sx, sy] = gunshipSource(h), [ex, ey] = standoffEdge(sx, sy);
      if (inStandoff(sx, sy)) return false;
      P.push(sx, sy, ex, ey); return true;
    }
    case 'commando': {
      const h = g.aircraft.find(c => c.id === v.id && c.alive);
      if (!h || h.kind !== 'helicopter' || !(h.x < W && h.x - DROP_X < 420 && h.x > DROP_X - 10)) return false;
      P.push(h.x, h.y + heliGeo(h.variant === 'gunship').h * 0.5 + 4, DROP_X, groundAt(DROP_X) - 30); return true;
    }
    case 'mine': {
      const m = g.mines.find(o => o.id === v.id && o.alive);
      if (!m) return false;
      const [lx, ly] = mineLanding(m), x0 = m.x + m.vx * 0.25, y0 = m.y + 24, y1 = ly - 8;
      if (y1 - y0 <= 12) return false;
      P.push(x0, y0, lx, y1); trimToStandoff(P);
      return P.length >= 4 && Math.hypot(P[2]! - P[0]!, P[3]! - P[1]!) > 12;
    }
    default: return false;
  }
}
/** Scratch polyline for stubs and laser sights. */
export const scratch: number[] = [];

/** World position of a tank's drawn muzzle (matches drawTank, lane scale included). */
export function tankMuzzle(t: Tank): [number, number] {
  const S = tankScale(t), len = TANK_BARREL[tankVariant(t)]!;
  const lx = t.recoil * 2.5 + UNITS.tankBarrelOffset.x + Math.cos(t.barrel) * len, ly = UNITS.tankBarrelOffset.y + Math.sin(t.barrel) * len;
  return [t.x + lx * S, t.y + UNITS.tankH + (ly - UNITS.tankH) * S];
}
/** Muzzle of an aiming tank and its predicted lob toward the pit, as a function of flight time. */
function tankLob(t: Tank) {
  const [mx, my] = tankMuzzle(t);
  const T = Math.max(0.25, Math.hypot(SHELL_TARGET.x - mx, SHELL_TARGET.y - my) / SHELL_SPEED);
  const vx = (SHELL_TARGET.x - mx) / T, vy = (SHELL_TARGET.y - my - 0.5 * SHELL_GRAVITY * T * T) / T;
  return { mx, my, T, at: (q: number) => ({ x: mx + vx * q, y: my + vy * q + 0.5 * SHELL_GRAVITY * q * q }) };
}

/** Where a drifting mine will hit the ground (it falls in a straight line), and whether it comes down in the pit. */
export function mineLanding(m: AirMine): [number, number] {
  const vy = Math.max(1, m.vy);
  let x = m.x, y = m.y;
  for (let i = 0; i < 400 && y < groundAt(x) - 10; i++) { x += m.vx * 0.05; y += vy * 0.05; }
  return [x, groundAt(x)];
}
