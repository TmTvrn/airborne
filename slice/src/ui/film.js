// While a little film is running: nothing on top of it but a word in the corner, and that only after somebody has moved.
import { hint } from './parts.js';

export const film = {
  name: 'film', base: true, solid: true,
  html: `<p class="enough">${hint('ok', 'Enough')}</p>`,
  style: `
#ui .film { background:none; cursor:none }
#ui .film .enough { position:absolute; right:2.2em; bottom:1.6em; font-size:.9em; opacity:0; animation:enough 5s .5s ease-out }
#ui .film .hint-key { display:flex; align-items:center; gap:.5em; text-shadow:0 .1em .3em #1a0826 }
@keyframes enough { 12%,60% { opacity:.85 } }`,
  make(el, { go }) {
    el.addEventListener('pointerdown', () => go.skip());
    return { enter() {}, back: () => go.skip(), press: () => go.skip() };
  },
};
