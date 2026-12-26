// Behind a side door one rule is different. Here is the number that matters there, in the middle at the top, and on the left what the keys do tonight.
import { cap } from './glyphs.js';
import { put } from './parts.js';

const KEY = { acid: 'acid', goop: 'goop', vacuum: 'suck', longshot: 'focus', return: 'goop' };
export const houseHtml = '<div class="house" hidden><b class="big"></b><div class="line"><span></span><i class="track"><i></i><u></u></i><em></em></div></div>';
export const houseStyle = `
#hud .house { position:absolute; top:.9em; left:50%; translate:-50% 0; display:grid; justify-items:center; gap:.35em; transition:opacity .3s }
#hud .heading:not([hidden]) ~ .house { opacity:0; transition:none } /* one thing at a time in the middle, and the heading does not wait */
#hud .house::before { content:''; position:absolute; z-index:-1; inset:-1.6em -4em -1.4em; background:radial-gradient(closest-side,#1b0822c4,#1b082280 60%,#1b082200) }
#hud .boss:not([hidden]) ~ .house { top:4.1em }
#hud .house .big { font:900 2.1em/1 var(--head); color:#ffe9c0; font-variant-numeric:tabular-nums; text-shadow:0 .06em 0 #4a1c2c,0 0 .4em #1b0822; white-space:nowrap }
#hud .house .big:empty, #hud .house span:empty, #hud .house em:empty { display:none }
#hud .house .big.in { animation:thump .22s ease-out }
#hud .house .line { display:flex; align-items:center; gap:.7em; white-space:nowrap }
#hud .house span { font:900 1.08em/1 var(--head); color:#ffe9c0 }
#hud .house em { font-style:normal; font-size:.92em; color:var(--thread) }
#hud .house .track { width:15em; height:.95em }
#hud .house .track u { position:absolute; top:0; bottom:0; width:.14em; background:#fff6cf }
#hud .house.hot .track { border-color:#fff0c4; box-shadow:0 0 .6em #ff9a4a } #hud .house.hot .track i { background:linear-gradient(#fff0c4,#ff9a4a 45%,#c4402f) }
#hud .house .dots { width:auto; height:auto; border:none; background:none; display:flex; gap:.3em; overflow:visible }
#hud .house .dots b { width:.95em; height:.95em; border-radius:50%; background:radial-gradient(circle at 35% 30%,#fff0c4,#ff9a4a 60%,#c4402f); box-shadow:0 0 0 .12em #2a1526 }
#hud .house .dots b.out { background:#1c0b1f; opacity:.7 }
/* The keys that are different tonight stand where the longshot usually stands. */
#hud .how { display:grid; gap:.4em; margin-top:.5em; padding-top:.45em; border-top:1px dashed #cc947d77; font-size:.84em; color:var(--thread) }
#hud .how:empty { display:none }
#hud .how p { display:flex; align-items:center; gap:.6em; white-space:nowrap }`;

/** What there is to show, whatever the rule is: { name, value, max, note, big, mark, hot }. Null when everything is as always. */
export function gauge({ rules }) {
  if (!rules.id) return null;
  const { meter, blast, snow, tennis, ball, cake, sneeze } = rules, most = Math.max(0, ...snow.map((s) => s.n));
  if (tennis) return { big: tennis.calls, name: tennis.rally > 1 ? `${tennis.rally} times over the net` : '' };
  if (snow.length) return { big: String(most), name: 'in the largest ball' };
  if (!meter) return null;
  const { name, value, max } = meter;
  return {
    name, value, max, big: blast && blast.n > 1 ? `${blast.n} bangs` : '',
    note: ball?.beat > 1 ? `${ball.beat} on the beat` : cake && cake.slices < 6 ? `${cake.slices} of 6 slices` : '',
    ...(rules.id === 'bless' ? { mark: 0.8, hot: sneeze >= 0.8 } : {}),
  };
}

export function makeHouse(hud, key) {
  const el = hud.querySelector('.house'), [big, line] = el.children, [name, track, note] = line.children, how = hud.querySelector('.how');
  const vitals = { acid: hud.querySelector('.vitals .bar'), longshot: hud.querySelector('.precision') }, charge = hud.querySelector('.charge'), belly = hud.querySelector('.belly');
  let dressed, dots = 0;
  /** Buttons that have nothing to do tonight are not on the table. */
  function dress({ id, verbs, how: ways, byKind }) {
    dressed = `${id}|${key('goop')}`;
    how.innerHTML = Object.entries(ways).map(([verb, what]) => `<p><kbd>${cap(key(KEY[verb]))}</kbd>${verb === 'return' ? 'Return: ' + what.toLowerCase() : what}</p>`).join('');
    vitals.acid.hidden = !verbs.acid; vitals.longshot.hidden = !verbs.longshot || !!ways.longshot; charge.hidden = !verbs.goop; belly.hidden = !verbs.vacuum || byKind;
  }
  return {
    draw(w) {
      const { rules } = w; if (dressed !== `${rules.id}|${key('goop')}`) dress(rules);
      const g = gauge(w); el.hidden = !g; if (!g) return;
      if (big.textContent !== (g.big ?? '')) { put(big, g.big ?? ''); big.classList.remove('in'); void big.offsetWidth; big.classList.add('in'); }
      put(name, g.name); put(note, g.note ?? ''); el.classList.toggle('hot', !!g.hot);
      track.hidden = !g.max; if (!g.max) return;
      const many = g.max > 1 ? g.max : 0;
      if (many !== dots) { dots = many; track.classList.toggle('dots', !!many); track.innerHTML = many ? '<b></b>'.repeat(many) : '<i></i><u></u>'; }
      if (many) [...track.children].forEach((b, i) => b.classList.toggle('out', i >= g.value)); else { track.firstChild.style.transform = `scaleX(${g.value})`; track.lastChild.hidden = !g.mark; track.lastChild.style.left = `${(g.mark ?? 0) * 100}%`; }
    },
  };
}
