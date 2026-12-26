// The end of the evening: everybody comes out from behind the curtain once more, one after the other, and takes a bow.
import { ease, clamp } from '../core/math.js';
import { twos } from '../sim/world.js';
import { critters } from './critters.js';
import { tools } from './paint.js';
import { trunk } from './trunk.js';
import { button, put } from './parts.js';

const EACH = 3.3, LONG = 5; // seconds on stage: one of the cast · a card with words
const INK = '#2a1526';
// who, how large, the name, and what they would like it to say about them
const CAST = [
  ['floater', 1.5, 'The Floaters', 'Did their own stunts. Regret most of them.'],
  ['runner', 2, 'The Runners', 'Green. Forty of them. All called Dave.'],
  ['captain', 2, 'The Captain', 'Would like it noted that the whistle was her own idea.'],
  ['glider', 1.9, 'The Gliders', 'Built the wings at home, from a kit, without the manual.'],
  ['brute', 1.6, 'The Brute', 'Actually very gentle. Leaves by a friend.'],
  ['packer', 1.55, 'The Packer', 'Carried everybody. Says so often.'],
  ['dragon', 1.7, 'The Dragons', 'Dropped it. All of it. Every time.'],
  ['hauler', 1.6, 'Hauler and Sons', 'Your parcel has been left with a neighbour.'],
  ['roof', 1.5, 'Four Under a Leaf', 'Rent is shared equally. Except by one.'],
  ['digger', 2, 'The Digger', 'Has asked for the spoon to be billed separately.'],
  ['piper', 1.6, 'The Piper', 'Knows a second song. Has been asked not to.'],
  ['netter', 1.6, 'The Sewing Circle', 'It was a cardigan. It was always a cardigan.'],
  ['tower', 1.15, 'Everyone on Top', 'The one at the bottom would like a word.'],
  ['airship', 1.6, 'The Good Ship Enough', 'Enough for whom, nobody ever said.'],
  ['kite', 1.6, 'The Long Argument', 'Still going, behind the third tree.'],
  ['double', 1.7, 'You, But Better', 'Sends thank-you cards.'],
  ['nose', 1, 'And You', 'As the uninvited guest.'],
];
const WORDS = [
  { name: 'Airborne', role: 'Made by TmTvrn, with a small and furious crew of agents.' },
  { name: 'All of it by hand', role: 'Every leaf, stitch and shout is code. Set in motion with three.js.' },
  { name: 'Lettering', role: 'Fraunces and Nunito, drawn by the Fraunces and Nunito Project Authors, under the SIL Open Font License 1.1.' },
];
const ROLL = [{ ...WORDS[0], time: LONG }, ...CAST.map(([kind, size, name, role]) => ({ kind, size, name, role, time: EACH })), { ...WORDS[1], time: LONG }, { ...WORDS[2], time: LONG }, { name: 'The cake was real', role: 'Thank you for coming. Next time, knock.', party: true, time: 9 }];

export const credits = {
  name: 'credits', base: true, solid: true,
  html: `<canvas class="stage" width="1600" height="900"></canvas><canvas class="stage move" width="1600" height="900"></canvas>
    <div class="plaque"><h2></h2><p></p></div><div class="corner">${button('back', 'Good night', 'data-first')}</div>`,
  style: `
#ui .credits .stage { object-position:50% 74% }
#ui .credits .plaque { position:absolute; left:0; right:0; bottom:1.7em; text-align:center; display:grid; gap:.35em; justify-items:center }
#ui .credits .plaque.in { animation:spoken .5s ease-out }
#ui .credits h2 { font-size:2.5em }
#ui .credits p { font:italic 600 1.18em/1.35 var(--head); color:#f7e3ef; max-width:32em; text-shadow:0 .08em .2em #1a0826 }
#ui .credits .corner { position:absolute; right:2em; bottom:1.8em }
#ui .credits .corner button { font-size:1.05em; min-width:7em }`,
  make(el) {
    const [back, front] = el.querySelectorAll('canvas'), plaque = el.querySelector('.plaque');
    let brush, draw, body, drape, at = 0, since = 0, time = 0, last = -1, ready = false;
    function house() {
      const b = tools(back, { seed: 31 }), { paint, dye, light, oval, seam, rand, line } = b;
      paint('M0 0H1600V900H0Z', dye(0, 0, 0, 900, '#3a1b52', '#a273a8', '#5a2d62'));
      for (let i = 0; i < 30; i++) { const x = rand(1600), w = rand(12, 38); paint(`M${x - w} 700Q${x} 360 ${x - w * 1.3} 0H${x + w * 1.3}Q${x} 360 ${x + w} 700Z`, '#4a245f33'); }
      paint('M640 0H960L1210 680Q800 740 390 680Z', dye(0, 0, 0, 700, '#fff0c400', '#ffe6b844')); oval(800, 420, 520, 380, light(800, 460, 520, '#ffe9d088', '#ffe2ea00'));
      paint('M-10 636Q800 700 1610 636V900H-10Z', dye(0, 640, 0, 900, '#a8623f', '#5a2a35', '#1d0c22'), INK, 6);
      for (let i = -7; i < 8; i++) line(`M${800 + i * 110} 660L${800 + i * 210} 900`, '#2a152655', 3);
      oval(800, 684, 330, 34, light(800, 684, 330, '#ffe9b877', '#ffe9b800'));
      // The lamps at their feet.
      for (let i = 0; i < 12; i++) { const x = 80 + i * 131; oval(x, 716, 60, 60, light(x, 716, 60, '#ffd98a99', '#ffb35c00')); paint(`M${x - 24} 728Q${x} 688 ${x + 24} 728Z`, '#e9ac55', INK, 3.4); }
      paint('M0 730H1600V900H0Z', dye(0, 730, 0, 900, '#1d0c2200', '#1a0826f5', '#1a0826'));
      b.speckle(20);
      // The curtain hangs in front of everybody who is not on yet.
      drape = Object.assign(document.createElement('canvas'), { width: 1600, height: 900 }); const d = tools(drape, { seed: 7 });
      for (const s of [1, -1]) d.at(s > 0 ? 0 : 1600, 0, 0, 1, () => { for (let i = 5; i >= 0; i--) d.paint(`M0 0H${s * (70 + i * 46)}Q${s * (30 + i * 50)} 400 ${s * (54 + i * 36)} 760H0Z`, d.dye(0, 0, s * 300, 0, '#5a1a34', '#c4506a', '#8a2f4a'), '#3a1226', 3); });
      for (let i = 0; i < 9; i++) d.paint(`M${i * 200 - 100} 0Q${i * 200} 190 ${i * 200 + 100} 0Z`, d.dye(0, 0, 0, 100, '#8a2f4a', '#c4506a', '#6d2340'), '#3a1226', 4);
      for (let i = 0; i < 9; i++) d.seam(`M${i * 200 - 88} 10Q${i * 200} 160 ${i * 200 + 88} 10`, 4);
      d.paint('M0 730H1600V900H0Z', d.dye(0, 730, 0, 900, '#1d0c2200', '#1a0826f5', '#1a0826')); d.speckle(20);
      brush = tools(front, { live: true }); draw = critters(brush); body = trunk(brush);
    }
    const call = (n) => { at = n % ROLL.length; since = 0; put(plaque.children[0], ROLL[at].name); put(plaque.children[1], ROLL[at].role); plaque.classList.remove('in'); void plaque.offsetWidth; plaque.classList.add('in'); };
    function paint(t) {
      const now = ROLL[at], u = since / now.time;
      brush.c.clearRect(0, 0, 1600, 900);
      if (now.kind === 'nose') {
        const come = ease(clamp(u * 3)) - ease(clamp((u - 0.8) * 5)) * 0.6, sniff = Math.max(0, Math.sin(t * 9));
        body.nose({ x: 180, y: 760 }, { x: 360 + come * 560, y: 430 + Math.sin(t * 2) * 14 }, sniff, t, u > 0.5 ? [(u - 0.5) * 3] : []); body.face(250, 610, { x: 900, y: 430 }, Math.max(0, 1 - Math.abs((t % 1.9) - 0.6) * 8), t);
      } else if (now.kind) {
        // In from the right, a bow, and off to the left before anybody can boo.
        const x = 800 + (1 - ease(clamp(u * 4.5))) * 900 - ease(clamp((u - 0.8) * 5)) * 1000, bow = Math.sin(clamp((u - 0.36) * 4) * Math.PI) ** 2;
        brush.at(x, 678, -bow * 0.42, 1, () => draw(now.kind, 0, 0, now.size, { t, mad: u < 0.3 || u > 0.8 ? 0.7 : 0.05, glad: u > 0.36 && u < 0.8, arms: u > 0.6 ? 'up' : 'cross' }));
      } else if (now.party) {
        ['glider', 'captain', 'digger', 'runner', 'brute', 'piper', 'packer', 'netter'].forEach((kind, i) => draw(kind, 270 + i * 152, 684 + (i % 2) * 14, ['brute', 'packer'].includes(kind) ? 0.66 : 0.95, { t: t + i, glad: true, arms: 'up', hat: kind === 'runner' }));
      } else for (let i = 0; i < 3; i++) draw(['runner', 'captain', 'runner'][i], 560 + i * 240, 684, i === 1 ? 1.5 : 1.15, { t: t + i, glad: true, arms: 'up', hat: i === 2 });
      brush.c.drawImage(drape, 0, 0);
    }
    return {
      enter() { if (!ready) house(); ready = true; time = 0; last = -1; call(0); },
      draw(dt) { since += dt; if (since > ROLL[at].time) call(at + 1); const t = twos(time += dt); if (t !== last) { last = t; paint(t); } },
    };
  },
};
