// The story: pictures without words, and one line below each. A card may have more than one picture, see scenes.js.
import { STORY } from '../app/campaign.js';
import { twos } from '../sim/world.js';
import { critters } from './critters.js';
import { tools } from './paint.js';
import { SCENES } from './scenes.js';
import { button, put } from './parts.js';

export const story = {
  name: 'story', base: true, solid: true,
  html: `<canvas class="stage" width="1600" height="900"></canvas><canvas class="stage move" width="1600" height="900"></canvas>
    <div class="caption"><p></p>${button('told', 'Go on', 'data-first')}</div>`,
  style: `
#ui .story .stage { object-position:50% 88% }
#ui .story .caption { position:absolute; left:0; right:0; bottom:0; padding:2.6em 4em 1.4em; display:flex; justify-content:center; align-items:center; gap:2.4em; background:linear-gradient(#1a082600,#1a0826f2 46%) }
#ui .story .caption p { font:900 1.75em/1.25 Georgia,serif; text-shadow:0 .08em #34111c; color:#fff0d2 }
#ui .story .caption.in p { animation:spoken .7s ease-out both }
#ui .story .caption button { font-size:1.05em; min-width:7em }
#ui .story .stage.in { animation:arrive .5s ease-out }
@keyframes arrive { from { opacity:0 } }
@keyframes spoken { from { opacity:0; transform:translateY(.4em) } }`,
  make(el, { go }) {
    const [back, front] = el.querySelectorAll('canvas'), caption = el.querySelector('.caption'), next = el.querySelector('[data-do=told] span');
    let card = STORY[0], beat = 0, brush, draw, hero = null, time = 0, last = -1;
    const scene = () => SCENES[card.id][beat];
    const again = (node) => { node.classList.remove('in'); void node.offsetWidth; node.classList.add('in'); };
    function open(n) {
      beat = n;
      const { still, hero: figure, line } = scene(), b = tools(back, { seed: 818 });
      b.c.clearRect(0, 0, 1600, 900); still(b); b.speckle(24);
      // Somebody painted once, who still has to move.
      hero = null;
      if (figure) { hero = Object.assign(document.createElement('canvas'), { width: 1600, height: 900 }); const h = tools(hero, { seed: 818 }); figure(h); h.speckle(24); }
      brush ??= tools(front, { live: true }); draw ??= critters(brush);
      put(caption.firstElementChild, line ?? card.line);
      put(next, beat + 1 < SCENES[card.id].length ? 'Go on' : card.id === 'cake' ? 'Sit down' : 'Go on');
      time = 0; last = -1; again(caption); again(front); again(back);
    }
    function on() { if (beat + 1 < SCENES[card.id].length) open(beat + 1); else go.told(); }
    return {
      enter(id) { card = STORY.find((s) => s.id === id) ?? card; open(0); },
      draw(dt) { const t = twos(time += dt); if (t === last) return; last = t; brush.c.clearRect(0, 0, 1600, 900); scene().live(brush, draw, t, () => brush.c.drawImage(hero, 0, 0)); },
      act(name) { if (name === 'told') { on(); return true; } },
      back: on,
    };
  },
};
