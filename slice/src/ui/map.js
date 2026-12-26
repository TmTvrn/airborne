// The map: one branch, twelve stops, a few crooked doors in between, one nose that cannot wait.
import { DOORS } from '../sim/doors.js';
import { LEVELS } from '../sim/levels.js';
import { EVENINGS, PLACES, closest, dayOf, eveningOf, feastOpen, isOpen, leaves, record, tempted, wish } from '../app/campaign.js';
import { twos } from '../sim/world.js';
import { dishOf } from '../app/dish.js';
import { short } from '../app/goals.js';
import { HOST, critters } from './critters.js';
import { door } from './door.js';
import { DEPTH, HIGH, STOPS, WIDE, branch, ledges, paintFar, paintNear } from './panorama.js';
import { tools } from './paint.js';
import { crown, crumb, footer, hint, leaf, leafRow, minor, put, thousands } from './parts.js';
import { trunk } from './trunk.js';

const ground = (i) => branch(STOPS[i]) - 30 - (STOPS[i] / WIDE) * 26;
const AT = (id) => LEVELS.findIndex((l) => l.id === id), LEDGES = ledges(DOORS.map((d) => AT(d.after)));
/** Where every evening stands on the map, in the order of EVENINGS: its feet, and where its tag hangs. */
const SPOTS = [...LEVELS.map((l, i) => ({ x: STOPS[i], y: ground(i), tag: branch(STOPS[i]) + 52 })), ...LEDGES.map(({ x, y }) => ({ x, y: y - 8, tag: y + 24 }))];
// How much room each host needs. Bosses are allowed to be too big for their mushroom.
const SIZE = { runner: 1.12, hauler: 0.92, airship: 0.98, roof: 1.05, digger: 1.12, tower: 0.86, piper: 1.05, netter: 1, kite: 0.88, parade: 0.92, kitchen: 1.12, double: 1.02 };
const COMPANY = { glade: ['runner', 'captain'], lantern: ['runner', 'digger'], storm: ['glider', 'runner'], heart: ['captain', 'packer'] };

export const map = {
  name: 'map', base: true,
  html: `<div class="reel"><canvas class="live"></canvas><div class="stops">${EVENINGS.map((l, i) => `
      <button type="button" class="stop${l.door ? ' side' : ''}" data-do="stop" data-id="${l.id}" style="left:${SPOTS[i].x}px;top:${Math.round(SPOTS[i].tag)}px" aria-label="${l.name}">
        <span class="tag">${l.door ? '' : `<b>${l.n}</b>`}${leafRow([false, false, false])}</span></button>`).join('')}</div></div>
    <header><div class="where"><h2></h2><p></p><span class="count">${leaf(true)}<b></b></span></div>
      <div class="purse patch"><span class="count">${leaf(true)}<b class="n-leaves"></b></span><span class="count">${crumb}<b class="n-crumbs"></b></span></div></header>
    <div class="pick patch"><h3></h3><p class="order"></p><p class="line"></p><p class="open"></p></div>
    <nav>${minor('pantry', 'Pantry')}${minor('feast', 'Midnight Feast')}${minor('daily', 'Dish of the Day')}${minor('shelf', 'Shelf')}${minor('settings', 'Settings')}</nav>
    ${footer(hint('turn', 'Next place'), hint('move', 'Sniff about'), hint('ok', 'Look closer'), hint('back', 'Leave', 'back'))}`,
  style: `
#ui .map { background:#2a1044; overflow:hidden }
#ui .map .reel { position:absolute; left:0; top:0; height:900px; transform-origin:0 0 }
#ui .map .reel canvas { position:absolute; left:0; top:0; display:block; will-change:transform }
#ui .map .stops { position:absolute; left:0; top:0; will-change:transform }
#ui .map .stop { position:absolute; width:300px; height:330px; margin:-330px 0 0 -150px; padding:0; min-width:0; background:none; box-shadow:none; border-radius:40px; outline:none; transform:none; filter:none }
#ui .map .stop.side { width:170px; height:190px; margin:-180px 0 0 -85px }
#ui .map .stop::before, #ui .map .stop::after { display:none }
#ui .map .tag { position:absolute; left:50%; top:100%; transform:translateX(-50%) rotate(-1.5deg); transform-origin:50% -20px; display:flex; align-items:center; gap:10px; padding:7px 16px 7px 13px; white-space:nowrap;
  font:900 27px/1 var(--head); color:#f7e6c4; border-radius:14px 18px 15px 19px; background:var(--weave),linear-gradient(#7d4a35,#4a2529); box-shadow:0 0 0 3px #2a1526,0 7px 12px #0d0414aa,inset 0 2px 1px #d59a68; text-shadow:0 2px #2a1526; transition:transform .18s }
#ui .map .tag::before { content:''; position:absolute; left:18%; right:18%; bottom:100%; height:22px; border:solid #2a1526; border-width:0 4px }
#ui .map .stop:nth-child(2n) .tag { transform:translateX(-50%) rotate(1.8deg) }
#ui .map .tag .leaf { width:23px }
#ui .map .stop:hover .tag { transform:translateX(-50%) translateY(3px) }
#ui .map .stop.here .tag { color:#231329; text-shadow:none; background:var(--weave),linear-gradient(#ffedb8,#ffce82 40%,#dd8f50); transform:translateX(-50%) scale(1.22) }
#ui .map .side .tag { padding:5px 11px; transform:translateX(-50%) rotate(-3deg) scale(.9) }
#ui .map .side.shut .tag { visibility:hidden }
#ui .map .stop.shut .tag { opacity:.8; filter:saturate(.3) brightness(.8) }
#ui .map .stop.shut .leaves { display:none }
#ui .map .tag .crown { position:absolute; width:30px; top:-20px; right:-10px; transform:rotate(14deg) }
#ui .map header { position:absolute; left:2.4em; right:2.4em; top:1.5em; display:flex; justify-content:space-between; align-items:flex-start }
#ui .map .where { text-shadow:0 .08em .5em #1a0826,0 .06em #34111c }
#ui .map .where h2 { font-size:2.15em }
#ui .map .where p { margin-top:.25em; font-size:1em; color:#f0d9ea }
#ui .map .where .count { margin-top:.5em; font:900 1.05em/1 var(--head) }
#ui .map .open { grid-column:1/-1; font-size:.88em; line-height:1.35; color:var(--thread) }
#ui .map .open:empty { display:none }
#ui .purse { position:relative; display:flex; gap:1.4em; font:900 1.25em/1 var(--head) }
#ui .count { display:flex; align-items:center; gap:.42em }
#ui .count svg { width:1.3em; height:1.3em }
#ui .map .pick { position:absolute; right:2.4em; bottom:3.5em; width:26em; padding:.75em 1.4em .9em; display:grid; grid-template-columns:1fr auto; gap:.3em .8em; align-items:baseline }
#ui .map .pick h3 { margin:0; font:900 1.6em/1.05 var(--head); letter-spacing:-.02em }
#ui .map .order { font-size:.82em; color:var(--thread) }
#ui .map .line { grid-column:1/-1; font:italic 600 1em/1.3 var(--head); color:#f0d9ea }
#ui .map nav { position:absolute; right:2.4em; top:5.2em; display:grid; gap:.5em; justify-items:end }
#ui .map nav button { font-size:.86em; min-width:11.4em; padding-block:.5em }
#ui .map nav .tempting::after { content:''; position:absolute; right:-.3em; top:-.3em; width:.95em; height:.95em; border-radius:50%; background:radial-gradient(circle at 35% 30%,#fff0c4,#f0b25c 55%,#c4703a); box-shadow:0 0 0 .14em #2a1526; animation:tempt 1.2s ease-in-out infinite alternate }
@keyframes tempt { to { transform:scale(1.25) translateY(-.12em) } }
#ui .map.under header, #ui .map.under nav, #ui .map.under .pick, #ui .map.under footer { display:none }`,

  make(el, { go, state, viewport, sound }) {
    const $ = (s) => el.querySelector(s), reel = $('.reel'), live = $('.live'), stops = [...el.querySelectorAll('.stop')], rail = $('.stops');
    const rnd = (n) => Math.abs(Math.sin(n * 91.7)) % 1;
    let far, near, draw, body, brush, cam = 0, at = 0, card = false, time = 0, last = -1, drag = null, free = 0;
    const tip = { x: 300, y: 700 }, mad = EVENINGS.map(() => 0);
    let width = 1600, sniffed = 0;
    // Painted once, on the first quiet moment after the title.
    function prepare() {
      if (far) return;
      far = paintFar(); near = paintNear(LEDGES);
      reel.prepend(far, near);
      brush = tools(live, { live: true }); draw = critters(brush); body = trunk(brush);
      fit();
    }
    function fit() {
      const k = viewport.height / HIGH;
      width = viewport.width / k;
      reel.style.transform = `scale(${k})`;
      const sharp = Math.min(2, k * viewport.ratio);
      live.width = Math.round(width * sharp); live.height = Math.round(HIGH * sharp);
      live.style.width = width + 'px'; live.style.height = HIGH + 'px';
      last = -1;
    }
    const goal = () => Math.min(WIDE - width, Math.max(0, SPOTS[at].x - width * (card ? 0.3 : 0.45)));
    function select(i, jump = false) {
      at = i; free = 0;
      const l = EVENINGS[i], s = state(), open = isOpen(s, l.id), rec = record(s, l.id), place = PLACES.find((p) => p.id === l.place);
      stops.forEach((b, k) => b.classList.toggle('here', k === i));
      put($('.where h2'), place.name); put($('.where p'), place.line);
      const home = EVENINGS.filter((x) => x.place === place.id); put($('.where b'), `${leaves(s, home)} / ${home.length * 3}`);
      put($('.open'), rec.leaves[0] ? missing(s, l) : '');
      put($('.order'), !open ? 'Still shut' : rec.best ? `Best ${thousands(rec.best)}` : l.door ? 'A side door' : l.boss ? 'A big one' : 'Smells new');
      put($('.pick h3'), open ? l.name : l.door ? 'A crooked door' : 'Somebody is hiding here');
      put($('.pick .line'), open ? l.rule ?? l.line : l.door ? `Nailed shut until you are done with “${eveningOf(l.after).name}”.` : `They will come out once you are done with “${LEVELS[i - 1].name}”.`);
      if (jump) { cam = goal(); tip.x = SPOTS[i].x - 260; tip.y = 640; }
    }
    /** Whoever has been here wants to know what is still hanging there. */
    function missing(s, l) {
      const list = l.goals.map((g, i) => (record(s, l.id).leaves[i] ? '' : short(g) + (closest(s, l.id, i) ? `, ${closest(s, l.id, i)}` : ''))).filter(Boolean);
      return list.length ? `Still hanging: ${list.join(' · ')}` : 'Every leaf is yours';
    }
    function refresh() {
      const s = state();
      EVENINGS.forEach((l, i) => {
        const rec = record(s, l.id), b = stops[i];
        b.classList.toggle('shut', !isOpen(s, l.id));
        b.querySelector('.leaves').outerHTML = leafRow(rec.leaves);
        b.querySelector('.crown')?.remove();
        if (rec.crown) b.querySelector('.tag').insertAdjacentHTML('beforeend', crown);
      });
      put($('.n-leaves'), `${leaves(s)} / ${EVENINGS.length * 3}`); put($('.n-crumbs'), thousands(s.crumbs));
      $('[data-do=pantry]').classList.toggle('tempting', tempted(s));
      for (const what of ['feast', 'daily']) {
        const b = $(`[data-do=${what}]`), open = feastOpen(s);
        b.classList.toggle('shut', !open); b.title = open ? '' : 'Opens after level 6';
      }
    }
    el.addEventListener('focusin', (e) => { const i = stops.indexOf(e.target); if (i >= 0) select(i); });
    // What the five buttons are for, in the same frame that describes the stops.
    const ASIDE = {
      pantry: ['Pantry', 'Twelve jars. They change how you play, not how much.'], settings: ['Settings', 'Louder, softer, other keys.'], shelf: ['Shelf', 'Trophies, numbers, and the story once more.'],
      feast: ['Midnight Feast', 'Courses without end, a snack after every second one.'], daily: ['Dish of the Day', ''],
    };
    el.addEventListener('focusin', (e) => {
      const [name, line] = ASIDE[e.target.dataset?.do] ?? []; if (!name) return;
      const shut = ['feast', 'daily'].includes(e.target.dataset.do) && !feastOpen(state());
      put($('.open'), ''); put($('.pick h3'), name); put($('.pick .line'), shut ? 'Opens after level 6. They are still laying the table.' : line || `${dishOf(dayOf(new Date()))}. The same for everybody, until midnight.`); put($('.order'), shut ? 'Still shut' : '');
    });
    // Along the branch left and right are the neighbours, wherever the picture stands. Up leads to the five buttons, down to a door if there is one.
    const side = [...el.querySelectorAll('nav button')];
    /** From a door the way leads to the big stops on either side of it. */
    const next = (i, dir) => stops[(dir < 0 ? STOPS.findLastIndex((x) => x < SPOTS[i].x) : STOPS.findIndex((x) => x > SPOTS[i].x))];
    el.addEventListener('step', (e) => {
      const i = stops.indexOf(e.target), way = e.detail, k = side.indexOf(e.target), last = side.length - 1;
      const to = i >= LEVELS.length ? { left: next(i, -1), right: next(i, 1), up: stops[AT(EVENINGS[i].after)] }[way]
        : i >= 0 ? { left: stops[i - 1], right: stops[i + 1], up: side[0], down: stops[EVENINGS.findIndex((l) => l.after === EVENINGS[i].id)] }[way]
          : { left: stops[at], up: side[k - 1], down: side[k + 1] ?? (k === last ? stops[at] : null) }[way];
      e.preventDefault();
      if (to) { to.focus({ preventScroll: true }); sound('move'); }
    });
    el.addEventListener('wheel', (e) => { free = 3; cam = Math.min(WIDE - width, Math.max(0, cam + e.deltaY + e.deltaX)); }, { passive: true });
    reel.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, cam, moved: false }; });
    addEventListener('pointermove', (e) => {
      if (!drag) return;
      const by = ((drag.x - e.clientX) * HIGH) / viewport.height;
      if (Math.abs(by) > 8) drag.moved = true;
      if (drag.moved) { free = 3; cam = Math.min(WIDE - width, Math.max(0, drag.cam + by)); }
    });
    // Letting go after a pull must not open the stop below the hand.
    addEventListener('click', (e) => { if (drag?.moved && el.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } drag = null; }, true);

    function paint(t) {
      const k = live.width / width, { c, oval, light, paint: cut, line, at: put } = brush, s = state();
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, live.width, live.height);
      c.setTransform(k, 0, 0, k, -cam * k, 0);
      const seen = (x, m = 260) => x > cam - m && x < cam + width + m;
      // Neighbours on their way to complain, one in every gap.
      for (let i = 0; i < 11; i++) {
        const left = STOPS[i] + 178, right = STOPS[i + 1] - 178, u = (t * (0.05 + 0.04 * rnd(i)) + rnd(i + 5)) % 2, x = left + (right - left) * (u < 1 ? u : 2 - u), kinds = COMPANY[LEVELS[i].place];
        if (seen(x)) draw(kinds[i % 2], x, branch(x) - 25 - (x / WIDE) * 26, 0.52, { t, seed: i * 2.1, mad: 0.5 + 0.5 * mad[i], flip: u < 1 });
      }
      LEVELS.forEach((l, i) => {
        const x = STOPS[i], y = ground(i);
        if (!seen(x, 330)) return;
        if (!isOpen(s, l.id)) return bud(x, y, t, i);
        const warm = 0.55 + 0.45 * mad[i];
        oval(x, y - 60, 210, 190, light(x, y - 60, 210, `rgba(255,214,150,${0.34 * warm})`, 'rgba(255,190,120,0)'));
        if (record(s, l.id).leaves[0]) {
          cut(`M${x - 96} ${y + 4}Q${x - 60} ${y - 9} ${x - 4} ${y - 4}T${x + 104} ${y + 3}Q${x + 90} ${y + 17} ${x + 74} ${y + 13}Q${x + 70} ${y + 44} ${x + 62} ${y + 43}Q${x + 54} ${y + 42} ${x + 54} ${y + 15}Q${x} ${y + 23} ${x - 44} ${y + 14}Q${x - 48} ${y + 58} ${x - 57} ${y + 57}Q${x - 66} ${y + 56} ${x - 66} ${y + 13}Z`, light(x - 30, y, 130, '#eaff9a', '#b8f23c', '#739a20'), '#33471a', 2.6);
        }
        draw(HOST[l.id], x + (l.id === 'kite' ? -40 : l.id === 'parade' ? -30 : 0), y + 4, SIZE[HOST[l.id]] ?? 1, { t: t + i, mad: mad[i] });
      });
      DOORS.forEach((d, k) => { const i = LEVELS.length + k, { x, y } = SPOTS[i]; if (seen(x)) door(brush, x, y, t + k, { open: isOpen(s, d.id), done: record(s, d.id).leaves[0], mad: mad[i] }); });
      const eyes = { x: cam + (card ? 40 : 178), y: 806 }, blink = Math.max(0, 1 - Math.abs(((t + 1) % 4.3) - 0.12) * 9);
      body.nose({ x: eyes.x + 96, y: eyes.y + 66 }, tip, sniffed, t);
      body.face(eyes.x, eyes.y, tip, blink, t);
      // Leaves in the air. On the windy side they are in a hurry.
      for (let i = 0; i < 16; i++) {
        const windy = Math.min(1, Math.max(0, (cam + width / 2 - 3100) / 300)) * Math.min(1, Math.max(0, (4550 - cam - width / 2) / 300)), speed = 26 + 40 * rnd(i) + windy * 300;
        const x = cam + width - ((t * speed + rnd(i + 9) * 2000) % (width + 120)), y = 80 + rnd(i + 3) * 660 + Math.sin(t * 1.4 + i) * 30;
        put(x, y, t * (1 + windy * 3) + i, 0.16 + rnd(i) * 0.12, () => { cut('M0 0Q-62 18 3 98Q56 18 0 0', i % 2 ? '#e89aa6cc' : '#c98ab8cc', '#4a1f3f', 5); line('M0 0Q-13 28 3 98', '#ffe2b288', 5); });
      }
    }
    // Whoever lives here has seen what happened to the neighbours.
    function bud(x, y, t, i) {
      const { cut, oval, line, light } = { ...brush, cut: brush.paint }, peep = Math.sin(t * 0.9 + i * 2) > -0.2, shiver = mad[i] * Math.sin(t * 30) * 2.4;
      brush.at(x + shiver, y + 4, Math.sin(t + i) * 0.02, 1, () => {
        cut('M-66 0Q-104 -78 -10 -148Q14 -160 24 -146Q104 -70 62 0Q0 14 -66 0', light(-30, -90, 150, '#8d5a86', '#5d3463', '#2f1738'), '#241029', 3.6);
        cut('M-34 2Q-66 -70 -4 -146Q60 -66 34 2Z', light(-14, -80, 120, '#a56c96', '#6b3d70', '#391c42'), '#241029', 3);
        line('M-4 -140Q-10 -60 0 0', '#d79bb055', 3);
        cut('M-26 -40Q0 -64 26 -40Q0 -26 -26 -40', '#150a1c');
        if (peep) for (const s of [-1, 1]) { oval(s * 9 - 2, -44, 5, 6, '#fff3c9'); oval(s * 9 - 4, -44, 2.4, 3, '#150c18'); }
      });
    }
    const first = () => { const { id, kind } = wish(state()); return kind === 'feast' ? LEVELS.at(-1).id : id; };
    return {
      prepare, fit,
      enter(data) {
        prepare(); refresh();
        const wish = data?.id ?? (last < 0 && !free ? first() : EVENINGS[at].id);
        select(EVENINGS.findIndex((l) => l.id === wish), time === 0 || data?.jump);
        return stops[at];
      },
      refresh,
      /** To the first stop of the next place. A place nobody has reached is worth a look too. */
      turn(by) { const here = PLACES.findIndex((p) => p.id === EVENINGS[at].place), to = PLACES[(here + by + PLACES.length) % PLACES.length]; return stops[LEVELS.findIndex((l) => l.place === to.id)]; },
      select: (id) => { select(EVENINGS.findIndex((l) => l.id === id)); return stops[at]; },
      act(what, b) { if (what === 'stop') { const i = stops.indexOf(b); if (i !== at) select(i); go.look(EVENINGS[i].id); return true; } },
      /** `aside`: a card covers the right half, so the stop moves over to the left. */
      draw(dt, aside) {
        time += dt; card = aside;
        const was = cam, i = at, home = goal();
        if (free > 0) free -= dt; else cam += (home - cam) * (1 - Math.exp(-dt * 5.5));
        if (Math.abs(home - cam) < 0.3 && free <= 0) cam = home;
        // Two short sniffs and a long one, then a moment to enjoy it.
        const beat = (time * 1.15) % 2.6, sniff = Math.max(0, Math.sin(beat * 9)) * (beat < 1.4 ? 1 : 0);
        sniffed = sniff;
        const wide = { parade: 150, airship: 150, kite: 176, tower: 116, double: 168, packer: 120, roof: 146, netter: 128 }[HOST[EVENINGS[i].id]] ?? 96;
        const x = SPOTS[i].x - wide - sniff * 9, y = SPOTS[i].y - 52 + Math.sin(time * 1.7) * 9, k = 1 - Math.exp(-dt * 5);
        tip.x += (x - tip.x) * k; tip.y += (y + Math.min(150, Math.abs(x - tip.x) * 0.6) - tip.y) * k;
        const close = Math.hypot(x - tip.x, y - tip.y) < 90;
        mad.forEach((m, j) => { const to = (j === i && close) || stops[j].matches(':hover') ? 1 : 0; mad[j] = m + (to - m) * (1 - Math.exp(-dt * 7)); });
        const beatNow = twos(time);
        if (beatNow === last && Math.abs(cam - was) < 0.05) return;
        last = beatNow;
        far.style.transform = `translateX(${-cam * DEPTH}px)`;
        near.style.transform = rail.style.transform = `translateX(${-cam}px)`;
        paint(beatNow);
      },
    };
  },
};
