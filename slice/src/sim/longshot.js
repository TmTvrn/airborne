import { REACH } from '../core/config.js';
import { clamp } from '../core/math.js';

export const FOCUS_TIME = .68;
export const RECOVERY = 1.65;
export const SIP = .25;

// A compressed pulse crosses the air in one step. The normal acid stream
// still falls off at the green arc. Up close the jet has yet to cohere.
export function longshot(w, input, dt) {
  const n = w.nose;
  n.reload = Math.max(0, n.reload - dt);
  n.cursorX = input.x;
  n.cursorY = input.y;
  if (w.state !== 'play' || input.goop || n.charge || input.suck) {
    n.focus = 0;
    return false;
  }
  if (input.focus) {
    if (n.reload || n.wet < SIP || n.dry) return false;
    n.focus = clamp(n.focus + dt/FOCUS_TIME);
    return true;
  }
  if (!n.focus) return false;
  const ready = n.focus >= 1;
  n.focus = 0;
  if (!ready) return false;
  const foe = n.locked;
  const far = !!foe && foe.d >= REACH;
  const from = n.tip.clone();
  const p = (foe?.p ?? n.target).clone();
  n.wet = Math.max(0,n.wet-SIP);
  n.reload = RECOVERY;
  n.kick = 1.05;
  n.fired = 0;
  w.shake = Math.max(w.shake, .24);
  w.tell('snipe', {from,p,foe,far});
  if (foe) {
    const carried = foe.load === 'ram';
    w.harm(foe, far ? 20 : 6, 'snipe');
    if (foe.dead && far) {
      w.stats.sniped++;
      if (carried) w.stats.intercepts++;
    }
  }
  return true;
}
