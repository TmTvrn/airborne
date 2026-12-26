// The big line between two fights: where you are, what is next, who has just arrived. It stands in the middle while nobody is
// there to be hidden, and makes room the moment somebody is.
import { READ } from '../app/notices.js';
import { put } from './parts.js';

export const headingHtml = '<div class="heading" hidden><small></small><b></b><em></em></div>';
export const headingStyle = `
#hud .heading { position:absolute; left:50%; top:6%; width:max-content; max-width:35em; translate:-50% 0; display:grid; justify-items:center; gap:.45em; text-align:center }
#hud .heading::before { content:''; position:absolute; z-index:-1; inset:-3em -2em; background:radial-gradient(closest-side,#1b0822d8,#1b08229c 55%,#1b082200) }
#hud .heading small { font-size:1.04em; color:var(--thread) }
#hud .heading b { font:900 2.7em/1.04 var(--head); letter-spacing:-.02em; color:#ffe9c0; text-shadow:0 .05em 0 #4a1c2c,0 0 .4em #1b0822 }
#hud .heading em { font:italic 600 1.24em/1.3 var(--head); color:#f7e3ef; text-shadow:0 0 .4em #1b0822,0 .08em .1em #1b0822 }
#hud .boss:not([hidden]) + .heading { top:17% }
/* A narrow screen and the long panel of the first evening: the words go on in a second line. */
#hud.green .heading { max-width:40vw; text-wrap:balance }
#hud .heading :empty { display:none }
#hud .heading.in b { animation:stamp .3s cubic-bezier(.3,1.5,.5,1) }
@keyframes stamp { from { transform:scale(1.25) rotate(-2deg) } }`;

export function makeHeading(hud) {
  const el = hud.querySelector('.heading'), [small, big, line] = el.children;
  let left = 0, age = 0;
  const clear = () => { left = 0; el.hidden = true; };
  return {
    clear,
    get open() { return left > 0; },
    show({ over = '', name, line: words = '', seconds = 2.8 }) {
      put(small, over); put(big, name); put(line, words);
      el.hidden = false; left = seconds; age = 0; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
    },
    /** `busy`: somebody needs the space. */
    draw(dt, busy) { if (left <= 0) return; age += dt; left -= dt; if (left <= 0 || (busy && age >= READ)) clear(); },
  };
}
