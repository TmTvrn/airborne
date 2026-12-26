// Something brave or clever has just happened, told where it happened: two or three words and what they were worth. Never more than two at once.
import { Vector3 } from 'three';
import { crumb, thousands } from './parts.js';

const WORDS = { nick: 'In the nick of time', close: 'Close one', bomb: 'Not today', intercept: 'Undelivered', over: 'Worth the wait', mouthful: 'Mouthful' };
const STAY = 1.25, HIGH = 3.2, EDGE = [12, 78, 20, 74]; // seconds · above whoever it was · how far to the sides, up and down it may stand, in percent

export const bonusHtml = '<div class="bonus" hidden></div>'.repeat(2);
export const bonusStyle = `
#hud .bonus { position:absolute; translate:-50% -50%; white-space:nowrap; font:900 1.15em/1 var(--head); color:#fff3dc; text-shadow:0 .07em 0 #4a1c2c,0 0 .35em #1b0822,0 0 .8em #1b0822; pointer-events:none }
#hud .bonus.in { animation:cheer 1.25s ease-out both }
#hud .bonus small { margin-left:.4em; font:900 .92em/1 var(--text); color:var(--lime) }
#hud .bonus.gold { font-size:1.4em; color:#ffd76a }
#hud .bonus .crumb { width:1em; vertical-align:-.12em }
@keyframes cheer { 0% { transform:scale(.5) } 14% { transform:scale(1.18) rotate(-2deg) } 24%,72% { transform:none; opacity:1 } 100% { transform:translateY(-1.1em); opacity:0 } }`;

const GAP = 12; // pixels between a word and the hearts
export function makeBonus(hud) {
  let corner = null; // where the panel with the hearts ends, right and bottom. It grows with what is on it
  const marks = [...hud.querySelectorAll('.bonus')].map((el) => ({ el, left: 0, x: 0, y: 0, half: 0, p: new Vector3() })), panel = hud.querySelector('.vitals'), seen = new Vector3(), between = (x, a, b) => Math.min(b, Math.max(a, x));
  function show(html, p, gold = false) {
    const mark = marks.reduce((a, b) => (b.left < a.left ? b : a)), { el } = mark;
    mark.left = STAY; mark.p.copy(p); mark.p.y += HIGH;
    el.innerHTML = html; el.classList.toggle('gold', gold); el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
    mark.half = el.offsetWidth * 0.75; corner = panel.getBoundingClientRect(); // with the swell at the start
  }
  return {
    clear() { for (const m of marks) { m.left = 0; m.el.hidden = true; } },
    on(e) {
      if (e.type === 'bonus' && WORDS[e.id]) show(`${WORDS[e.id]}<small>+${thousands(e.points)}</small>`, e.p);
      if (e.type === 'gold' && e.state === 'caught') show(`Golden<small>+${e.crumbs} ${crumb}</small>`, e.p, true);
    },
    draw(dt, camera) {
      for (const m of marks) {
        if (m.left <= 0) continue;
        if ((m.left -= dt) <= 0) { m.el.hidden = true; continue; }
        seen.copy(m.p).project(camera);
        let x = between(seen.x * 50 + 50, EDGE[0], EDGE[1]); const other = marks.find((o) => o !== m && o.left > m.left);
        // The newer of two stands above the older one.
        let y = between(50 - seen.y * 50, EDGE[2], EDGE[3]); if (other && Math.abs(other.x - x) < 26 && Math.abs(other.y - y) < 5) y = other.y + 5;
        // Nothing is ever said on top of the hearts.
        if ((y * innerHeight) / 100 < corner.bottom + 2 * GAP) x = Math.max(x, ((corner.right + GAP + m.half) / innerWidth) * 100);
        m.x = x; m.y = y; m.el.style.left = x + '%'; m.el.style.top = y + '%';
      }
    },
  };
}
