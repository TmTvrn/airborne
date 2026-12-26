import { KIND, REACH } from '../core/config.js';
import { V, clamp } from '../core/math.js';

export const FOCUS_TIME = .68;
export const RECOVERY = 1.65;
export const SIP = .25;
const SWEEP = 1.6; // how close to the line a stone or a net is taken along
const CLOSE = 15, QUICK = .42; // with the Long Skewer: what it does up close · seconds to aim
const SKEWER = 3; // how far from the line the Long Skewer still catches somebody

// A compressed pulse crosses the air in one step. The normal acid stream
// still falls off at the green arc. Up close the jet has yet to cohere.
export function makeLongshot(g) {
  const { w } = g, n = w.nose;
  function hit(foe) {
    const leads = foe.kind === 'captain' && foe.squad?.state === 'march';
    const far = foe.d >= REACH, carried = foe.load === 'ram', bomber = foe.load === 'bomb', piper = foe.kind === 'piper';
    g.harm(foe, far ? (foe.boss ? 20 : 30) : w.has('skewer') ? CLOSE : 6, 'snipe'); // whoever is far away goes down, only bosses take several
    if (!foe.dead || !far) return;
    w.stats.sniped++;
    if (leads) g.headless(foe);
    if (carried) w.stats.intercepts++;
    if (carried || bomber) g.bonus('intercept', foe);
    if (piper) w.stats.critic++;
  }
  /** With the Long Skewer: everybody close to the line, in front of the first one and behind. */
  function behind(from, foe) {
    const dir = foe.p.clone().sub(from).normalize(), q = V();
    return w.foes.filter((e) => { if (e === foe || e.boss || !g.here(e) || e.s === 'under') return false; q.copy(e.p).sub(from); const u = q.dot(dir); return u > 4 && q.addScaledVector(dir, -u).length() < KIND[e.kind].size + SKEWER; });
  }
  /** Pinball: from one to the next that is close enough, three times. */
  function jump(from, met) {
    for (let i = 0, at = from; i < 3; i++) {
      const next = w.foes.filter((e) => !e.boss && !met.includes(e) && g.here(e) && e.s !== 'under' && !e.cake && e.p.distanceTo(at.p) < 18).sort((a, b) => a.p.distanceTo(at.p) - b.p.distanceTo(at.p))[0]; if (!next) return;
      w.tell('snipe', { from: at.p.clone(), p: next.p.clone(), foe: next, far: true }); g.harm(next, 14, 'snipe'); met.push(at = next);
    }
  }
  /** It also clears the air: whatever they have thrown and is close to the line is gone. */
  function clear(from, p) {
    const dir = p.clone().sub(from), long = dir.length(), q = V(); dir.divideScalar(long);
    for (const x of w.throws) { if (x.dead || x.back || x.goop) continue; q.copy(x.p).sub(from); const u = q.dot(dir); if (u > 0 && u < long && q.addScaledVector(dir, -u).length() < x.r + SWEEP) { x.hp = 1; g.swat(x); } }
  }
  return function longshot(input, dt) {
    n.reload = Math.max(0, n.reload - dt);
    n.cursorX = input.x;
    n.cursorY = input.y;
    if (w.state !== 'play' || input.goop || n.charge || input.suck || w.plug > 0) {
      n.focus = 0;
      return false;
    }
    if (input.focus) {
      if (n.reload || n.wet < SIP || n.dry) return false;
      n.focus = clamp(n.focus + dt / (w.has('skewer') ? QUICK : FOCUS_TIME));
      return true;
    }
    if (!n.focus) return false;
    const ready = n.focus >= 1;
    n.focus = 0;
    if (!ready) return false;
    const foe = n.locked, from = n.tip.clone(), p = (foe?.p ?? n.target).clone();
    n.wet = Math.max(0, n.wet - SIP);
    n.reload = RECOVERY;
    n.kick = 1.05;
    n.fired = 0;
    w.shake = Math.max(w.shake, .24);
    w.tell('snipe', { from, p, foe, far: !!foe && foe.d >= REACH });
    clear(from, p);
    if (foe) { const more = w.has('skewer') ? behind(from, foe) : []; hit(foe); more.forEach(hit); if (w.combo('pinball')) jump(foe, [foe, ...more]); if (more.length) { n.reload = RECOVERY * .35; n.wet = Math.min(1, n.wet + SIP); } } // two on one skewer cost nothing
    return true;
  };
}
