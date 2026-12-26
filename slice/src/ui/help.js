// The instructions, and a small stage to try them on without starting a level.
import { rehearse } from './rehearsal.js';

const rows = [
  ['acid', 'Acid', 'for everything in the air. It runs dry.'],
  ['goop', 'Goop', 'for the ground and for armor. Hold, let go.'],
  ['suck', 'Vacuum', 'for small ones close by. They refill your acid.'],
  ['focus', 'Longshot', 'for far away. Let go when the ring is full.'],
];
export const controls = `<div class="controls">${rows.map(([key, name, use]) => `<p><kbd data-g="${key}"></kbd><span><b>${name}</b> ${use}</span></p>`).join('')}
  <p class="rule">Swallow three, then let go of a full goop ball. They all come out again. That is a <b>Return</b>.<br>Change weapons often. The chain likes it, and so does the score.</p></div>`;

const MODES = ['acid', 'goop', 'suck', 'focus'];
export function practice(card, keys) {
  const lines = [...card.querySelectorAll('.controls p')], down = new Set(), stage = rehearse(card.querySelector('.theatre'));
  function show(held) {
    const mode = MODES.find((m) => held[m]) ?? '';
    lines.forEach((el, i) => el.classList.toggle('active', !!mode && MODES[i] === mode));
    stage.set(mode);
  }
  const fold = () => show(Object.fromEntries(MODES.map((m) => [m, keys()[m].some((k) => k && down.has(k))])));
  const clear = () => { down.clear(); fold(); };
  const key = (e) => {
    if (card.hidden || card.inert || !MODES.some((m) => keys()[m].includes(e.code))) return;
    e.preventDefault();
    if (e.type === 'keydown') { e.stopPropagation(); down.add(e.code); } else down.delete(e.code);
    fold();
  };
  addEventListener('keydown', key, true);
  addEventListener('keyup', key, true);
  card.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) { down.add('Mouse' + e.button); fold(); } });
  addEventListener('pointerup', (e) => { if (down.delete('Mouse' + e.button)) fold(); });
  addEventListener('blur', clear);
  return { clear, show, draw: stage.draw };
}
