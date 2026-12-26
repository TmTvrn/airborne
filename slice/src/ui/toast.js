// Something good happened: a leaf, a trophy. One at a time in a corner of its own, over every screen.
import { leaf } from './parts.js';
import { badge } from './badges.js';

export const toastHtml = '<div class="toast patch" hidden></div>';
export const toastStyle = `
#ui .toast { position:absolute; z-index:5; right:1.2em; bottom:10.4em; display:flex; align-items:center; gap:.8em; max-width:25em; padding:.7em 1.3em .7em .8em; pointer-events:none; animation:pop .4s cubic-bezier(.3,1.6,.5,1) }
/* In the menus it hangs from the top, where nothing can be chosen. Only the results and the shelf have their best corner at the bottom left. */
#ui .toast.menu { right:auto; bottom:auto; left:52%; top:.5em; translate:-50% 0; max-width:21em; font-size:.8em; padding-block:.45em; animation-name:drop }
#ui .card:not([hidden]) ~ .toast.menu { left:27% }
#ui .pause:not([hidden]) ~ .toast.menu { left:1.2em; top:1.2em; translate:none }
#ui .photo:not([hidden]) ~ .toast, #ui .film:not([hidden]) ~ .toast { display:none }
#ui .results:not([hidden]) ~ .toast.menu, #ui .shelf:not([hidden]) ~ .toast.menu { top:auto; bottom:1.4em; left:1.2em; translate:none; animation-name:pop }
#ui .toast.menu svg { width:2.8em }
#ui .toast svg { width:3.4em; flex:none; overflow:visible }
#ui .toast .leaf { width:2.4em }
#ui .toast div { display:grid; gap:.16em }
#ui .toast small { font-size:.8em; color:var(--thread) }
#ui .toast b { font:900 1.2em/1.08 var(--head); color:#ffe9c0 }
#ui .toast span { font-size:.88em; font-weight:600; color:#f0d9ea }
@keyframes drop { from { transform:translateY(-4em) } }
@keyframes pop { from { transform:translateY(1.4em) scale(.85) } }`;

const STAY = 3.8;
export function makeToast(root) {
  const el = root.querySelector('.toast'), queue = [];
  let left = 0;
  return {
    leaf(text) { queue.push(`${leaf(true)}<div><small>A leaf</small><b>${text}</b></div>`); },
    /** Whoever comes with an old save gets many at once, and does not want to hear about all of them. */
    deeds(list) {
      for (const d of list.slice(0, 2)) queue.push(`${badge(d.id, true)}<div><small>For the shelf</small><b>${d.name}</b><span>${d.line}</span></div>`);
      if (list.length > 2) queue.push(`${badge(list[2].id, true)}<div><small>For the shelf</small><b>And ${list.length - 2} more</b><span>They are waiting next to each other.</span></div>`);
    },
    /** An answer to a key, at once and short. */
    note(text) { el.innerHTML = `<b>${text}</b>`; el.hidden = true; void el.offsetWidth; el.hidden = false; left = 1; },
    draw(dt, playing) {
      el.classList.toggle('menu', !playing);
      if (left > 0) { if ((left -= dt) > 0) return; el.hidden = true; }
      if (!queue.length) return;
      el.innerHTML = queue.shift(); el.hidden = true; void el.offsetWidth; el.hidden = false; left = STAY;
    },
  };
}
