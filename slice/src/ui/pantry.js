// Three shelves with four jars each, and somebody below who can hardly wait.
import { SHELVES, SNACKS } from '../sim/kit.js';
import { slots } from '../app/campaign.js';
import { pairsOf } from '../app/pairs.js';
import { twos } from '../sim/world.js';
import { tools } from './paint.js';
import { jars } from './jars.js';
import { trunk } from './trunk.js';
import { crumb, footer, hint, put, thousands } from './parts.js';

const WALL = 2400, X = [122, 292, 462, 632], Y = [286, 520, 754]; // width of the wall, and where the feet of the jars stand on it

function wall(canvas) {
  const b = tools(canvas, { seed: 12 }), { paint, dye, light, line, at, oval, rand, seam } = b;
  paint(`M0 0H${WALL}V900H0Z`, light(560, 330, 1500, '#7a4478', '#4a2458', '#210e2c'));
  // Wallpaper of stitched leaves. Whoever lives here has patience.
  for (let y = 0; y < 11; y++) for (let x = 0; x < 28; x++) at(x * 90 + (y % 2) * 45, y * 90, 0.5 + (x % 2), 0.36, () => { paint('M0 0Q-62 18 3 98Q56 18 0 0', '#8d558833', '#e8b0d022', 3); line('M0 0Q-13 28 3 98', '#e8b0d022', 3); });
  for (const y of Y) {
    paint(`M40 ${y - 4}H770V${y + 40}H40Z`, '#12061a55');
    paint(`M26 ${y - 14}Q420 ${y - 24} 786 ${y - 14}L796 ${y + 14}Q420 ${y + 24} 16 ${y + 14}Z`, dye(0, y - 14, 0, y + 20, '#d08a58', '#8a4a36', '#472027'), '#241026', 5);
    for (let i = 0; i < 7; i++) line(`M${40 + rand(200)} ${y - 10 + i * 3.4}Q420 ${y - 14 + i * 4} ${580 + rand(190)} ${y - 9 + i * 3.4}`, i % 2 ? '#ffd9a14a' : '#3b182455', rand(1, 3), [rand(60, 200), rand(16, 60)]);
    for (const x of [70, 742]) { paint(`M${x - 15} ${y + 16}H${x + 15}Q${x + 13} ${y + 62} ${x - 5} ${y + 74}Q${x - 15} ${y + 50} ${x - 15} ${y + 16}`, dye(x - 15, 0, x + 15, 0, '#a8623f', '#4a2027'), '#241026', 4); }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) at(X[i] + s * 62, y + 10, s * 0.3, 0.2, () => paint('M0 0Q-62 18 3 98Q56 18 0 0', '#a45774', '#33162f', 6));
  }
  for (const [x, y] of [[850, 104], [1690, 130], [2240, 90]]) { line(`M${x} -10V${y}`, '#241026', 5); oval(x, y + 34, 190, 190, light(x, y + 34, 190, '#ffb35c88', '#ff965b00')); oval(x, y + 34, 25, 38, light(x, y + 34, 41, '#fff9b2', '#ffac52', '#862039'), '#54222e', 5); }
  seam('M20 16H2380', 4, '#e8b87a');
  b.grain(20);
}

export const pantry = {
  name: 'pantry', base: true, solid: true,
  html: `<canvas class="stage" width="${WALL}" height="900"></canvas><canvas class="live" width="${WALL}" height="900"></canvas>
    <div class="shelves">${SHELVES.map((s, r) => `<h3 style="top:${((Y[r] + 27) / 9).toFixed(2)}%">${s.name}</h3>${SNACKS.filter((x) => x.shelf === s.id).map((x, i) => `
      <button type="button" class="jar" data-do="snack" data-id="${x.id}" style="left:${(X[i] / WALL) * 100}%;top:${(Y[r] - 8) / 9}%"><img alt="${x.name}"><span class="price">${crumb}<b>${x.price}</b></span></button>`).join('')}`).join('')}</div>
    <div class="purse patch"><span class="count">${crumb}<b></b></span></div>
    <div class="menu detail"><p class="order"></p><h2></h2><p class="line"></p><div class="pairs"></div><p class="deal"></p></div>
    ${footer(hint('move', 'Browse'), hint('ok', 'Buy or pack'), hint('back', 'Close the door quietly', 'back'))}`,
  style: `
#ui .pantry { background:#210e2c }
/* The wall is wider than any screen and hangs from the left, so that the shelves are always all there. */
#ui .pantry > canvas, #ui .pantry .shelves { position:absolute; left:0; top:0; height:100vh; width:266.67vh; object-fit:fill }
#ui button.jar { background:none; box-shadow:none; min-width:0; padding:0; border-radius:.8em; transform:none }
#ui button.jar::before { display:none }
#ui .pantry .shelves h3 { position:absolute; left:3.75%; margin:0; font:900 1em/1 var(--head); color:#ffe9c4; text-shadow:0 .1em .1em #241026 }
#ui .pantry .jar { position:absolute; width:5.8%; margin-left:-2.9%; transform:translateY(-100%)!important; outline:none; transition:none }
#ui .pantry .jar img { width:100%; display:block; transition:transform .16s; transform-origin:50% 95% }
#ui .pantry .jar:not(.own) img { filter:brightness(.94) saturate(.9) }
#ui .pantry .jar.dear:not(.own) img { filter:brightness(.68) saturate(.7) }
#ui .pantry .jar:hover, #ui .pantry .jar:focus { filter:none; z-index:2 }
#ui .pantry .jar:focus img { transform:scale(1.2) rotate(-2deg); filter:drop-shadow(0 0 .7em #ffce82)!important }
#ui .pantry .price { position:absolute; left:50%; bottom:-.2em; transform:translateX(-50%); display:flex; align-items:center; gap:.25em; white-space:nowrap; padding:.25em .55em; font:900 .66em/1 var(--head); color:#231329; text-shadow:none; background:linear-gradient(#ffedb8,#efb36c); border-radius:.5em .7em .6em .5em; box-shadow:0 0 0 .13em #2a1526 }
#ui .pantry .price .crumb { width:1.1em }
#ui .pantry .own .price { background:linear-gradient(#5c3a63,#35193f); color:#f7e6c4 }
#ui .pantry .own .price .crumb { display:none }
#ui .pantry .packed .price { background:linear-gradient(#fff6d4,#ffce82); color:#231329 }
#ui .pantry .dear:not(.own) .price { opacity:.75; filter:saturate(.4) }
#ui .pantry .purse { position:absolute; right:2.4em; top:1.6em }
#ui .pantry .detail { position:absolute; right:3em; top:24%; width:24em; min-height:15em; align-content:start; justify-items:start; gap:.7em; padding:1.9em 2.1em!important }
#ui .pantry .detail .order { font-size:.8em; color:var(--thread) }
#ui .pantry .detail h2 { font-size:2.2em; margin-top:-.2em }
#ui .pantry .detail .line { font:italic 600 1.12em/1.36 var(--head); color:#f7e3ef }
/* Two jars tied together with one thread. */
#ui .pantry .pairs { display:grid; gap:.5em; width:100%; margin-top:.2em }
#ui .pairs p { padding:.5em .8em .55em; border-radius:.8em 1em .7em .9em; border:.09em dashed #c7935f77; font-size:.9em; line-height:1.3; color:#d9bcd2 }
#ui .pairs b { font:900 1.12em/1.2 var(--head); color:#e9cfae }
#ui .pairs p.on { border-style:solid; border-color:var(--lime); color:#f3e6f0 } #ui .pairs p.on b { color:var(--lime) }
#ui .pantry .deal { font-size:.96em; color:var(--thread); margin-top:auto!important }
#ui .patch { border-radius:1.3em 1.6em 1.2em 1.5em; border:.08em solid #c7935f; background:var(--felt); padding:.61em 1.07em; box-shadow:0 .12em 0 #1c0923,0 .25em .35em #1105256b,inset 0 .1em .12em #a16262 }`,

  make(el, { state, viewport }) {
    const $ = (s) => el.querySelector(s), list = [...el.querySelectorAll('.jar')], live = $('.live');
    let brush, body, time = 0, last = -1, at = list[0], chew = 0;
    const tip = { x: 1180, y: 700 };
    function prepare() {
      if (brush) return;
      wall($('.stage'));
      const pics = jars();
      for (const b of list) b.querySelector('img').src = pics[b.dataset.id];
      brush = tools(live, { live: true }); body = trunk(brush);
    }
    function describe() {
      const s = state(), x = SNACKS.find((q) => q.id === at.dataset.id), own = s.owned.includes(x.id), packed = s.packed.includes(x.id), short = x.price - s.crumbs;
      put($('.detail .order'), SHELVES.find((r) => r.id === x.shelf).name); put($('.detail h2'), x.name); put($('.detail .line'), x.line);
      $('.pairs').innerHTML = pairsOf(x.id, s.packed).map((c) => `<p class="${packed && c.ready ? 'on' : ''}"><b>${c.name}</b>, with ${c.other.name}. ${c.line}</p>`).join('');
      put($('.deal'), packed ? `In the bib, ${s.packed.length} of ${slots(s)}. Choose it again to put it back.` : own ? `Yours. Choose it to take it along (${s.packed.length} of ${slots(s)}).` : short > 0 ? `${x.price} crumbs. You are ${short} short.` : `${x.price} crumbs. You have been looking at it for a while.`);
    }
    function refresh() {
      const s = state();
      put($('.purse b'), thousands(s.crumbs));
      for (const b of list) {
        const x = SNACKS.find((q) => q.id === b.dataset.id), own = s.owned.includes(x.id), packed = s.packed.includes(x.id);
        b.classList.toggle('own', own); b.classList.toggle('packed', packed); b.classList.toggle('dear', x.price > s.crumbs);
        put(b.querySelector('b'), packed ? 'In the bib' : own ? 'Yours' : String(x.price));
      }
      describe();
    }
    el.addEventListener('focusin', (e) => { if (list.includes(e.target)) { at = e.target; describe(); } });
    return {
      prepare, refresh,
      enter() { prepare(); refresh(); return at; },
      ate() { chew = 1; },
      draw(dt) {
        time += dt; chew = Math.max(0, chew - dt * 1.4);
        const i = list.indexOf(at), to = { x: X[i % 4] + 84, y: Y[Math.floor(i / 4)] - 172 }, k = 1 - Math.exp(-dt * 5);
        tip.x += (to.x - tip.x) * k; tip.y += (to.y + Math.min(120, Math.abs(to.x - tip.x)) - tip.y) * k;
        const beat = twos(time);
        if (beat === last) return;
        last = beat;
        brush.c.clearRect(0, 0, WALL, 900);
        const eyes = { x: Math.min(WALL, (viewport.width / viewport.height) * 900) - 230, y: 800 }, sniff = Math.max(0, Math.sin(time * 8)) * (time % 2.4 < 1.3 ? 1 : 0);
        body.nose({ x: eyes.x - 90, y: eyes.y + 70 }, { x: tip.x + sniff * 8, y: tip.y }, sniff, beat, chew ? [1 - chew] : []);
        body.face(eyes.x, eyes.y, tip, Math.max(0, 1 - Math.abs((beat % 3.7) - 0.1) * 9), beat);
      },
    };
  },
};
