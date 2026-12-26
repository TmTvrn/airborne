// What you need to know while everything is happening. It reads the world and never changes it.
// Everything has one place at the edge, and every sentence goes through one queue: app/notices.js.
import { PLACES } from '../app/campaign.js';
import { makeNotices } from '../app/notices.js';
import { SNACKS } from '../sim/kit.js';
import { threat } from '../app/threats.js';
import { bonusHtml, makeBonus } from './bonus.js';
import { bossHtml, makeBossBar } from './bossbar.js';
import { chainHtml, makeChain } from './chain.js';
import { face } from './faces.js';
import { headingHtml, makeHeading } from './heading.js';
import { cap } from './glyphs.js';
import { houseHtml, makeHouse } from './house.js';
import { hudStyle } from './hudstyle.js';
import { parcel, put, thousands } from './parts.js';
import { makeSight, sight } from './sight.js';

const meter = (id, name, verb) => `<div class="bar"><span><kbd class="first" data-g="${verb}"></kbd>${name}</span><div class="track"><i id="${id}"></i></div></div>`;
const hearts = (n) => '<i><svg viewBox="0 0 30 27"><path d="M15 25C-3 14 1 1 9 2Q14 2 15 8Q16 2 21 2C29 1 33 14 15 25Z"/></svg></i>'.repeat(n);
const SERVED = 3.6, LOW = 0.4; // seconds a menu card stays · below this much acid the ring at the pointer appears
const LAST = { airship: 'It sinks, politely', tower: 'Timber', kite: 'Agreed, then', double: 'There is only one of you' };
const NEAR = 24; // somebody this close needs the middle of the picture

export const hud = `<div id="hud" hidden>
  <div class="hurt"></div>
  <div class="vitals patch"><span class="gift" hidden>${parcel}</span><div id="hp"></div>${meter('wet', 'Acid', 'acid')}<div class="first"><b><kbd data-g="suck"></kbd>Vacuum</b></div><div class="precision"><b><kbd data-g="focus"></kbd>Longshot</b><span></span></div><div class="how"></div></div>
  <div class="gust patch" hidden><svg viewBox="0 0 60 30"><path d="M4 11H38q9 0 8 -6M4 18H48q8 0 6 7M10 25H30" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg><span>Wind</span></div>
  ${sight}<div class="dot" hidden><svg viewBox="-22 -22 44 44" fill="none" stroke-linecap="round"><circle class="rail" r="17"/><circle class="arc" r="17" pathLength="1" stroke-dasharray="0 1" transform="rotate(-90)"/></svg><i></i></div>
  <div class="tally"><div class="score"></div><div class="wave"></div></div>
  ${chainHtml}${bossHtml}${headingHtml}${houseHtml}${bonusHtml}
  <div class="charge patch"><p class="return"><b>Give them back</b><kbd data-g="goop"></kbd></p><div class="belly">${'<i></i>'.repeat(6)}</div>${meter('goop', 'Goop', 'goop')}</div>
  <div class="notice patch" hidden></div><div class="course" hidden></div>
</div>`;
export { hudStyle };

/** lessons: see app/lessons.js · key(name): the key or button of an action, as text · known(): the ones already learned · reminder(): one open goal, as text · coach(): the line of the practice corner, or null */
export function makeHud(root, { key, lessons, known, coach, reminder }) {
  const box = root.querySelector('#hud'), $ = (s) => box.querySelector(s);
  const hp = $('#hp'), note = $('.notice'), hurt = $('.hurt'), acid = $('#wet'), goop = $('#goop'), seats = [...box.querySelectorAll('.belly i')], charge = $('.charge'), gust = $('.gust'), dot = $('.dot'), arc = $('.dot .arc'), menu = $('.course');
  const aim = makeSight(box), notices = makeNotices(), chain = makeChain(box), bonus = makeBonus(box), boss = makeBossBar(box), heading = makeHeading(box), house = makeHouse(box, key);
  let shown = 0, served = 0, blows = 1, plate = '', written = '', hearty = 0, told = false;
  const again = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
  const say = notices.say;
  /** The card of the next course comes while the clearing is still empty, so that nobody arrives behind it. */
  function serve(card) {
    if (!card || plate === card.dish) return;
    plate = card.dish; menu.innerHTML = `<small>${card.course}</small><b>${card.dish}</b><em>${card.hint}</em>`;
    menu.hidden = false; served = SERVED; again(menu, 'in');
  }
  function begin(w) {
    notices.clear(); chain.on({ type: 'start' }); bonus.clear(); boss.clear(); heading.clear(); plate = written = ''; served = hearty = 0; told = false; note.hidden = menu.hidden = true; shown = w.score ?? 0;
    $('.vitals .gift').hidden = !w.gift?.taken;
    // Until the three plain verbs are learned their keys stand next to their names, for the whole evening, so that nothing vanishes while somebody reads it.
    box.classList.toggle('green', !w.rules.id && !['acid', 'goop', 'suck'].every((id) => known().includes(id)));
    if (w.practice) heading.show({ name: 'Practice corner', line: 'Everybody on this stage is paid.' });
    else if (!w.endless && !w.level.boss) heading.show({ over: w.act ? `${w.level.name}, ${w.act + 1} of ${w.level.acts.length}` : PLACES.find((p) => p.id === w.level.place).name, name: w.act ? w.level.acts[w.act].name : w.level.name, line: w.act ? '' : w.level.rule ?? w.level.line });
  }
  /** Between two acts nobody is there yet: the right time to say what is next. */
  function between(w) {
    const next = w.endless ? null : w.level.acts[w.act + 1];
    if (next?.menu) serve(next.menu);
    else if (next) { heading.show({ over: `${w.act + 2} of ${w.level.acts.length}`, name: next.name, line: told ? reminder() : 'Quiet for a moment. You may start again from here.' }); told = true; }
  }

  /** One sentence at the bottom. Danger first, then a lesson, then whatever just happened. */
  function words(w, dt) {
    const practice = coach();
    if (!practice) lessons.draw(w, dt);
    const l = practice ?? lessons.now, danger = practice ? null : threat(w);
    const lesson = l && { id: l.id, kind: 'lesson', text: l.done ? l.praise ?? 'Exactly' : l.text, done: l.done, count: l.of ? `${l.step} of ${l.of}` : '' };
    const m = notices.draw(dt, [danger && !l?.covers?.includes(danger.id) ? danger : null, lesson]);
    const look = m ? `${m.kind}|${m.text}|${m.count ?? ''}|${key('goop')}` : '';
    if (look !== written) {
      const fresh = m && note.dataset.id !== m.id;
      written = look; note.hidden = !m; note.dataset.id = m?.id ?? '';
      if (m) { note.dataset.kind = m.kind; note.innerHTML = (m.count ? `<small>${m.count}</small>` : '') + m.text.replace(/\[(\w+)\]/g, (_, name) => `<kbd>${cap(key(name))}</kbd>`); }
      note.classList.toggle('done', !!m?.done); if (fresh) again(note, 'in');
    }
    const windy = w.gust > 0.05; gust.hidden = !windy; if (windy) gust.classList.toggle('left', blows < 0);
    heading.draw(dt, danger?.kind === 'danger' || (!w.boss && w.foes.some((e) => !e.dead && !e.leaving && e.t >= 0 && e.d < NEAR)));
  }
  function health(w) {
    const all = w.maxHealth ?? 6;
    if (hp.children.length !== all) hp.innerHTML = hearts(all);
    if (hearty !== w.health) {
      [...hp.children].forEach((el, i) => { el.classList.toggle('out', i >= w.health); if (i >= w.health && i < hearty) again(el, 'gone'); if (i < w.health && i >= hearty) again(el, 'back'); });
      hearty = w.health; hp.classList.toggle('last', w.health === 1);
    }
  }
  function numbers(w, dt) {
    const real = w.score ?? 0;
    // The score runs after the real one, so that a big one is seen arriving.
    shown += (real - shown) * Math.min(1, dt * 9);
    put($('.tally .score'), thousands(Math.abs(real - shown) < 1 ? real : shown));
    put($('.wave'), w.endless ? `Course ${(w.course ?? w.act) + 1}` : '');
  }
  /** How full, where the eyes are: a thin ring around the pointer, only while it has something to say. */
  function pointer(w, camera, pointed) {
    const n = w.nose; aim(n, camera, w.plug > 0);
    dot.hidden = !!n.focus; if (dot.hidden) return;
    dot.style.left = (n.cursorX ?? pointed.x) * 50 + 50 + '%'; dot.style.top = 50 - (n.cursorY ?? pointed.y) * 50 + '%';
    const tickle = w.rules.sneeze; // it is held like a ball of goop, so it is shown like one
    const mode = tickle ? (tickle >= 0.8 ? 'full' : 'filling') : w.plug > 0 && !n.charge ? 'plugged' : n.charge > 0 ? (n.charge >= 1 ? 'full' : 'filling') : n.dry ? 'dry' : n.wet < LOW ? 'low' : '';
    if (dot.dataset.mode !== mode) dot.dataset.mode = mode;
    if (mode) arc.setAttribute('stroke-dasharray', `${mode === 'plugged' ? w.plug / 3 : tickle || n.charge || n.wet} 2`);
    dot.classList.toggle('on', !!(n.locked || n.swat)); dot.classList.toggle('sending', !!w.belly?.ready && n.charge > 0);
  }
  function belly(w) {
    const list = w.belly?.list ?? [];
    seats.forEach((el, i) => {
      const kind = list[i] ?? ''; if ((el.dataset.kind ?? '') === kind) return;
      el.dataset.kind = kind; el.classList.toggle('in', !!kind); el.innerHTML = kind ? face(kind) : '';
    });
    charge.classList.toggle('ready', !!w.belly?.ready);
  }

  return {
    say,
    on(e, w) {
      lessons.on(e, w); chain.on(e); bonus.on(e);
      switch (e.type) {
        case 'start': begin(w); break;
        case 'act': if (e.menu) serve(e.menu); break;
        case 'breath': between(w); break;
        case 'bossIn': heading.show({ over: w.endless ? 'A guest of honor' : 'Somebody large', name: w.boss.name, line: e.line }); break;
        case 'phase': heading.show({ over: `Round ${w.boss.phase} of ${w.boss.phases}`, name: w.endless ? w.boss.name : w.level.acts[w.act]?.name ?? w.boss.name, line: e.line }); break;
        case 'bossDown': heading.show({ name: LAST[e.foe.kind] ?? 'Down it comes', seconds: 3 }); break;
        case 'rules': if (w.endless && e.id) heading.show({ over: 'The chef’s surprise', name: e.name, line: e.line }); break;
        case 'gift': say(e.line, 'event', 3.4); break;
        case 'combo': heading.show({ over: `${e.of.map((id) => SNACKS.find((s) => s.id === id).name).join(' and ')} belong together`, name: e.name, line: e.line, seconds: 3.6 }); break;
        case 'lastOrders': heading.show({ over: 'The kitchen is closing', name: 'Last orders', line: `One heart goes with every second course now. ${e.left > 1 ? `${e.left} are left` : 'This one is yours'}.`, seconds: 3.6 }); break;
        case 'snipe': if (e.foe?.dead && e.foe.load === 'ram') say('Return to sender', 'flavor', 1.6); else if (e.foe && !e.foe.dead && !e.far && !e.foe.boss) say('Too close for a longshot', 'event', 1.4); break;
        case 'gust': blows = e.dir; break;
        case 'unplug': say(e.blown ? 'Bless you' : 'That took a while', 'flavor', 1.4); break;
        case 'spill': say('The bib caught it. Everybody is out again', 'event', 2); break;
        case 'heal': say('That did you good. One heart back', 'event', 1.8); break;
        case 'home': if (!w.passengers.some((x) => !x.dead) && w.returnHits >= 8) say(`${w.returnHits} with one Return`, 'event', 1.8); break;
      }
    },
    draw(w, dt, camera, pointed) {
      if (served > 0 && (served -= dt) <= 0) menu.hidden = true;
      const n = w.nose;
      health(w); numbers(w, dt); pointer(w, camera, pointed); belly(w); chain.draw(w, dt); house.draw(w); bonus.draw(dt, camera); boss.draw(w, dt, camera); words(w, dt);
      acid.parentElement.classList.toggle('dry', n.dry || w.plug > 0); goop.parentElement.classList.toggle('full', n.charge === 1);
      acid.style.transform = `scaleX(${n.wet})`; goop.style.transform = `scaleX(${n.charge})`;
      hurt.style.opacity = w.hurt * 0.8;
    },
  };
}
