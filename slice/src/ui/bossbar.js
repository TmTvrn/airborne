// Who it is, how it feels and how far along: a face, a name, and one piece of the bar for every phase.
// The bosses are tall and their friends can fly, so all of it turns to glass while somebody is behind it.
import { Vector3 } from 'three';
import { critters } from './critters.js';
import { tools } from './paint.js';
import { put } from './parts.js';

export const bossHtml = `<div class="boss" hidden><canvas width="180" height="180"></canvas><div><span class="name"></span><div class="pieces"></div></div></div>`;
export const bossStyle = `
#hud .boss { position:absolute; top:.8em; left:50%; transform:translateX(-50%); width:23em; display:grid; grid-template-columns:2.7em 1fr; align-items:center; gap:.6em }
#hud .boss::before { content:''; position:absolute; z-index:-1; inset:-1.6em -3em -1.3em; background:radial-gradient(closest-side,#1b0822b8,#1b082277 60%,#1b082200) }
#hud .boss canvas { width:2.7em; height:2.7em; border-radius:50%; background:radial-gradient(#8a5a92,#35193f); box-shadow:0 0 0 .1em #2a1526,0 0 0 .18em #e1b679 }
#hud .boss.hit canvas { animation:flinch .22s ease-out }
#hud .boss > div { display:grid; gap:.3em }
#hud .boss .name { font:900 1.08em/1 var(--head); color:#ffe9c0; text-shadow:0 .07em 0 #4a1c2c,0 0 .4em #1b0822,0 0 .4em #1b0822; white-space:nowrap }
#hud .boss canvas, #hud .boss .name, #hud .boss .pieces, #hud .boss::before { transition:opacity .25s }
#hud .boss.glass canvas, #hud .boss.glass .name { opacity:.3 } #hud .boss.glass .pieces { opacity:.6 } #hud .boss.glass::before { opacity:0 }
#hud .pieces { display:grid; grid-auto-flow:column; grid-auto-columns:1fr; gap:.35em }
#hud .pieces .track { width:auto; height:.62em; border-width:.1em }
#hud .pieces .track i { background:linear-gradient(#ffe9c9,#e88a7a 45%,#a23c55) }
#hud .pieces .track u { position:absolute; inset:0; background:#fff0c4; transform-origin:left; opacity:.8 }
#hud .pieces .now { border-color:#fff0c4; box-shadow:0 0 .5em #ffb79a88 }
#hud .pieces .down { opacity:.5 }
@keyframes flinch { 30% { transform:scale(1.12) rotate(-7deg) } 60% { transform:rotate(5deg) } }`;

// Where each of them has its face on the painted cut-out, and how much larger it has to be to fill the medal.
const FACE = { airship: [-32, -122, 1.25], tower: [-62, -88, 1.7], kite: [-73, -156, 1.5], double: [-14, -108, 1.4] };
export function makeBossBar(hud) {
  const el = hud.querySelector('.boss'), canvas = el.querySelector('canvas'), row = el.querySelector('.pieces');
  let brush = null, draw = null, drawn = '', pieces = [], late = [], flash = 0, glass = 0;
  function portrait(kind, mad) {
    brush ??= tools(canvas, { live: true }); draw ??= critters(brush);
    const [x, y, size] = FACE[kind];
    brush.c.clearRect(0, 0, 180, 180); draw(kind, 90 - x * size, 90 - y * size, size, { t: 0.3, mad });
  }
  const spot = new Vector3(), HOLD = 0.4; // seconds it stays glass, so that nobody flickers through it
  /** Is somebody large or in the air where the bar hangs? The middle third of the picture, its upper sixth. */
  function covered(w, camera) {
    const at = (p, r = 0) => { spot.copy(p); spot.y += r; spot.project(camera); return Math.abs(spot.x) < 0.36 && spot.y > 0.76 && spot.y < 1.1; };
    return w.foes.some((e) => !e.dead && !(e.t < 0) && ((e.boss || e.p.y > 6) && at(e.p, 2) || e.parts?.some((p) => !p.dead && at(p.p, p.r))));
  }
  const again = (name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
  return {
    clear() { el.hidden = true; drawn = ''; },
    draw(w, dt, camera) {
      const b = w.boss; el.hidden = !b; if (!b) { drawn = ''; return; }
      const { phases = 3, phase = 1 } = b, look = b.foe.kind + phase;
      if (drawn !== look) {
        if (!drawn.startsWith(b.foe.kind)) { row.innerHTML = '<div class="track"><u></u><i></i></div>'.repeat(phases); pieces = [...row.children]; late = pieces.map((_, i) => (i < phases - phase + 1 ? 1 : 0)); }
        drawn = look; portrait(b.foe.kind, phase === 1 ? 0.35 : phase === 2 ? 0.7 : 1);
        put(el.querySelector('.name'), b.name);
        pieces.forEach((p, i) => { p.classList.toggle('now', i === phases - phase); p.classList.toggle('down', i > phases - phase); });
      }
      // The last round lies on the left, so the bar empties towards its own name.
      pieces.forEach((p, i) => {
        const u = Math.min(1, Math.max(0, b.hp - i));
        p.lastChild.style.transform = `scaleX(${u})`;
        late[i] = Math.max(u, late[i] - Math.max(0.06, (late[i] - u) * 1.8) * dt); p.firstChild.style.transform = `scaleX(${late[i]})`;
      });
      glass = covered(w, camera) ? HOLD : glass - dt; el.classList.toggle('glass', glass > 0);
      if (b.foe.flash > flash + 0.2) again('hit');
      flash = b.foe.flash;
    },
  };
}
