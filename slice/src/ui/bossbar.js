// Who it is, how it feels and how far along: a face, a name, and one piece of the bar for every phase.
import { critters } from './critters.js';
import { tools } from './paint.js';
import { put } from './parts.js';

export const bossHtml = `<div class="boss" hidden><canvas width="180" height="180"></canvas><div><span class="name"></span><span class="round"></span><div class="pieces"></div></div></div>`;
export const bossStyle = `
#hud .boss { position:absolute; top:1em; left:50%; transform:translateX(-50%); width:29em; display:grid; grid-template-columns:4.2em 1fr; align-items:center; gap:.7em }
#hud .boss::before { content:''; position:absolute; z-index:-1; inset:-2.5em -4em -2em; background:radial-gradient(closest-side,#1b0822c4,#1b082288 60%,#1b082200) }
#hud .boss canvas { width:4.2em; height:4.2em; border-radius:50%; background:radial-gradient(#8a5a92,#35193f); box-shadow:0 0 0 .13em #2a1526,0 0 0 .24em #e1b679,0 .3em .7em #12061a }
#hud .boss.hit canvas { animation:flinch .22s ease-out }
#hud .boss > div { display:grid; grid-template-columns:1fr auto; gap:.36em .8em; align-items:baseline }
#hud .boss .name { font:900 1.42em/1 Georgia,serif; color:#ffe9c0; text-shadow:0 .07em 0 #4a1c2c,0 0 .5em #1b0822; white-space:nowrap }
#hud .boss .round { font-size:.9em; color:var(--thread); white-space:nowrap }
#hud .pieces { grid-column:1/-1; display:grid; grid-auto-flow:column; grid-auto-columns:1fr; gap:.4em }
#hud .pieces .track { width:auto; height:1em; border-width:.12em }
#hud .pieces .track i { background:linear-gradient(#ffe9c9,#e88a7a 45%,#a23c55) }
#hud .pieces .track u { position:absolute; inset:0; background:#fff0c4; transform-origin:left; opacity:.8 }
#hud .pieces .now { border-color:#fff0c4; box-shadow:0 0 .5em #ffb79a88 }
#hud .pieces .down { opacity:.5 }
@keyframes flinch { 30% { transform:scale(1.12) rotate(-7deg) } 60% { transform:rotate(5deg) } }`;

// Where each of them has its face on the painted cut-out, and how much larger it has to be to fill the medal.
const FACE = { airship: [-32, -122, 1.25], tower: [-62, -88, 1.7], kite: [-73, -156, 1.5], double: [-14, -108, 1.4] };
export function makeBossBar(hud) {
  const el = hud.querySelector('.boss'), canvas = el.querySelector('canvas'), row = el.querySelector('.pieces');
  let brush = null, draw = null, drawn = '', pieces = [], late = [], flash = 0;
  function portrait(kind, mad) {
    brush ??= tools(canvas, { live: true }); draw ??= critters(brush);
    const [x, y, size] = FACE[kind];
    brush.c.clearRect(0, 0, 180, 180); draw(kind, 90 - x * size, 90 - y * size, size, { t: 0.3, mad });
  }
  const again = (name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
  return {
    clear() { el.hidden = true; drawn = ''; },
    draw(w, dt) {
      const b = w.boss; el.hidden = !b; if (!b) { drawn = ''; return; }
      const { phases = 3, phase = 1 } = b, look = b.foe.kind + phase;
      if (drawn !== look) {
        if (!drawn.startsWith(b.foe.kind)) { row.innerHTML = '<div class="track"><u></u><i></i></div>'.repeat(phases); pieces = [...row.children]; late = pieces.map((_, i) => (i < phases - phase + 1 ? 1 : 0)); }
        drawn = look; portrait(b.foe.kind, phase === 1 ? 0.35 : phase === 2 ? 0.7 : 1);
        put(el.querySelector('.name'), b.name); put(el.querySelector('.round'), `Round ${phase} of ${phases}`);
        pieces.forEach((p, i) => { p.classList.toggle('now', i === phases - phase); p.classList.toggle('down', i > phases - phase); });
      }
      // The last round lies on the left, so the bar empties towards its own name.
      pieces.forEach((p, i) => {
        const u = Math.min(1, Math.max(0, b.hp - i));
        p.lastChild.style.transform = `scaleX(${u})`;
        late[i] = Math.max(u, late[i] - Math.max(0.06, (late[i] - u) * 1.8) * dt); p.firstChild.style.transform = `scaleX(${late[i]})`;
      });
      if (b.foe.flash > flash + 0.2) again('hit');
      flash = b.foe.flash;
    },
  };
}
