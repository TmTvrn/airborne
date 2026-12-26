// What you need to know while everything is happening. It reads the world and never changes it.
import { KIND } from '../core/config.js';
import { COAT } from './critters.js';
import { leaf, put, thousands } from './parts.js';
import { makeSight, sight, sightStyle } from './sight.js';

const meter = (id, name) => `<div class="bar"><span>${name}</span><div class="track"><i id="${id}"></i></div></div>`;
// One word for everything that can hurt, the most urgent first.
const alerts = {
  drop: 'Hauler dropping a Ram', cannon: 'Ram firing', bomb: 'Bomb coming', net: 'Net! Swat it', dive: 'Glider diving', carrier: 'Bomb above', line: 'Glider lining up',
  dirt: 'Digger throwing', grab: 'Too close. Vacuum them', plug: 'Nose is plugged. Full goop blows it out', music: 'A piper makes them quick', dry: 'Dry. Wait, or eat somebody',
};
const HURTS = ['drop', 'cannon', 'bomb', 'net', 'dive'];
function threat(w) {
  const some = (test) => w.foes.some(test);
  if (w.throws.some((x) => x.bomb && x.v.x < 0)) return 'bomb';
  if (w.throws.some((x) => x.net)) return 'net';
  if (some((e) => e.s === 'dive')) return 'dive';
  if (some((e) => e.load === 'bomb' && e.wind > 0)) return 'carrier';
  if (some((e) => e.load === 'ram' && e.wind > 0)) return 'drop';
  if (some((e) => e.kind === 'ram' && e.wind > 0.3)) return 'cannon';
  if (w.plug > 0) return 'plug';
  if (some((e) => e.s === 'warn' && e.wind > 0)) return 'line';
  if (some((e) => e.kind === 'digger' && e.wind > 0.3)) return 'dirt';
  if (some((e) => KIND[e.kind].small && e.s === 'tell' && e.wind > 0.45 && e.d <= 10)) return 'grab';
  if (w.nose.dry) return 'dry';
  return some((e) => e.kind === 'piper' && e.s === 'play') ? 'music' : '';
}
const hearts = (n) => '<i><svg viewBox="0 0 30 27"><path d="M15 25C-3 14 1 1 9 2Q14 2 15 8Q16 2 21 2C29 1 33 14 15 25Z"/></svg></i>'.repeat(n);
const EVERYBODY = { floater: 'green', runner: 'green', captain: 'pink', glider: 'blue', digger: 'silver', piper: 'ice', netter: 'mint' };

export const hud = `<div id="hud" hidden>
  <div class="hurt"></div>
  <div class="vitals patch"><div id="hp"></div>${meter('wet', 'Acid')}<div class="precision"><b><kbd data-g="focus"></kbd>Longshot</b><span></span></div></div>
  ${sight}<div class="dot" hidden></div>
  <div class="tally"><div class="score"></div><div class="wave"></div></div>
  <div class="chain" hidden><b></b><span></span><i><i></i></i></div>
  <div class="charge patch"><div class="belly">${'<i></i>'.repeat(6)}</div><span class="return">Return is ready</span>${meter('goop', 'Goop')}</div>
  <div class="boss" hidden><span class="name"></span><div class="track"><i></i></div><span class="pips"></span></div>
  <div class="gust patch" hidden><svg viewBox="0 0 60 30"><path d="M4 11H38q9 0 8 -6M4 18H48q8 0 6 7M10 25H30" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg><span>Wind</span></div>
  <div class="alarm patch" hidden><span></span></div><div class="notice patch" hidden></div><div class="earned" hidden></div><div class="course" hidden></div>
</div>`;

export const hudStyle = `${sightStyle}
#hud { font:700 max(.95em,14px)/1.1 Georgia,serif; text-shadow:0 .1em .12em #16051b }
#hud .patch { position:absolute }
#hud .vitals { top:1.25em; left:1.25em; min-width:12.6em }
#hud .charge { bottom:1.25em; right:1.25em }
#hud .tally { position:absolute; top:1em; right:1.4em; text-align:right }
#hud .score { font:900 1.9em/1 Georgia,serif; color:#ffe9c0; font-variant-numeric:tabular-nums; text-shadow:0 .06em 0 #4a1c2c,0 0 .5em #1b0822 }
#hud .wave { margin-top:.35em; font-size:.92em; color:#f3dcee }
#hud .chain { position:absolute; top:4.6em; right:1.4em; text-align:right; transform-origin:100% 0 }
#hud .chain b { font:900 2.1em/1 Georgia,serif; color:var(--thread); display:inline-block }
#hud .chain span { font-size:.9em; margin-left:.4em; text-shadow:0 0 .3em #1c0b1f,0 0 .5em #1c0b1f,0 .1em .2em #1c0b1f }
#hud .chain > i { display:block; height:.34em; width:7em; margin:.3em 0 0 auto; background:#1c0b1f99; border-radius:1em; overflow:hidden }
#hud .chain > i i { display:block; height:100%; background:var(--thread); transform-origin:right }
#hud .chain.up b { animation:thump .22s ease-out }
@keyframes thump { 30% { transform:scale(1.35) rotate(-4deg) } }
#hud .alarm,#hud .notice { left:50%; transform:translateX(-50%); white-space:nowrap }
#hud .alarm { bottom:1.25em; color:var(--amber) }
#hud .alarm::after { content:'!'; display:inline-block; margin-left:.6em; padding:0 .38em; color:#231329; background:var(--amber); text-shadow:none; border-radius:50% }
#hud .notice { top:1.25em; animation:unfold .2s ease-out }
#hud.bossy .notice { top:4.6em }
#hud .notice.lesson { top:auto; bottom:1.25em }
#hud .bar { display:flex; align-items:center; justify-content:space-between; gap:.6em }
#hud .track { display:block; background:#1c0b1f; height:.82em; width:7em; border-radius:1em; overflow:hidden; border:.08em solid #e1b679 }
#hud .vitals .track { flex:1 }
#hud .track i { display:block; height:100%; background:linear-gradient(#fafed0,var(--lime) 45%,#6f9c21); transform-origin:left }
#hp { display:flex; gap:.28em; margin-bottom:.4em }
#hp i { width:1.42em; line-height:0 }
#hp svg { width:100%; overflow:visible }
#hp path { fill:var(--bone); stroke:#2a1526; stroke-width:2; transition:fill .2s }
#hp .out path { fill:#1c0b1f99; stroke:#c7935f88 }
#hud .belly { display:flex; gap:.28em; margin-bottom:.45em; justify-content:flex-end }
#hud .belly i { width:1.25em; height:1.25em; border-radius:50%; background:#1c0b1f; box-shadow:inset 0 0 0 .09em #c7935f77; transition:transform .16s cubic-bezier(.3,1.8,.5,1); transform:scale(.72) }
#hud .belly i.in { transform:none; background:radial-gradient(circle at 34% 28%,var(--a),var(--b) 55%,var(--c)); box-shadow:0 0 0 .1em #2a1526,inset -.1em -.1em .1em #0004 }
#hud .return { display:none; position:absolute; right:.4em; bottom:104%; margin-bottom:.35em; white-space:nowrap; color:var(--lime); font-size:1.05em }
#hud .ready .return { display:block }
#hud .ready.patch { border-color:var(--lime); box-shadow:0 .12em 0 #1c0923,0 0 1.1em #b8f23c88 }
#hud .boss { position:absolute; top:1em; left:50%; transform:translateX(-50%); width:25em; text-align:center }
#hud .boss .name { display:block; font:900 1.25em/1 Georgia,serif; margin-bottom:.4em }
#hud .boss .track { width:100%; height:.95em; border-width:.13em }
#hud .boss .track i { background:linear-gradient(#ffe9c9,#e88a7a 45%,#a23c55) }
#hud .pips { position:absolute; left:0; right:0; bottom:.05em; display:flex; justify-content:space-evenly }
#hud .pips i { width:.16em; height:.85em; background:#2a1526 }
#hud .gust { left:50%; bottom:4.6em; transform:translateX(-50%); display:flex; gap:.5em; align-items:center }
#hud .gust svg { width:2.4em }
#hud .gust.left svg { transform:scaleX(-1) }
#hud .dot { position:absolute; width:.5em; height:.5em; margin:-.25em 0 0 -.25em; border-radius:50%; background:var(--bone); box-shadow:0 0 0 .13em #1c0923cc }
#hud .dot.on { background:var(--lime); transform:scale(1.35) }
#hud .earned { position:absolute; right:1.4em; top:38%; display:flex; align-items:center; gap:.6em; font-size:1.02em; max-width:17em; text-align:right; animation:slip .3s ease-out }
#hud .earned .leaf { width:2em; flex:none }
#hud .course { position:absolute; left:50%; top:3.4em; width:19em; margin-left:-9.5em; padding:1em 1.2em 1.1em; display:grid; gap:.35em; text-align:center; color:#3b1a28; text-shadow:none; background:var(--weave),linear-gradient(#fff6dc,#f0d6ab); border-radius:.4em .6em .5em .7em; box-shadow:0 0 0 .14em #2a1526,0 .5em 1em #12061a99,inset 0 0 0 .28em #fff6dc,inset 0 0 0 .34em #b9763f; animation:serve 4s both }
#hud .course small { font-size:.8em; letter-spacing:.06em; color:#9a4a3a }
#hud .course b { font:900 1.55em/1.05 Georgia,serif }
#hud .course em { font:italic 600 .95em/1.3 Georgia,serif }
@keyframes serve { 0% { transform:translateY(-14em) rotate(-9deg) } 9% { transform:rotate(2deg) } 13%,86% { transform:rotate(-1.4deg) } 100% { transform:translateY(-16em) rotate(6deg) } }
@keyframes slip { from { transform:translateX(8em); opacity:0 } }
#hud .alarm:is([data-threat=dive],[data-threat=line])::after { content:""; vertical-align:middle; width:1.82em; height:.88em; padding:0; border-radius:0; clip-path:polygon(0 0,37% 23%,50% 56%,63% 23%,100% 0,80% 53%,62% 66%,50% 100%,38% 66%,20% 53%) }
#hud .alarm.hurts { color:var(--bone); border-color:var(--red); background:var(--weave),linear-gradient(#882b45,#4d142e) }
#hud .alarm.hurts::after { background:var(--red) }
#hud .alarm:is([data-threat=dry],[data-threat=music]) { color:var(--bone) }
#hud .alarm:is([data-threat=dry],[data-threat=music])::after { display:none }
#hud .track.dry i { background:#977484 }
#hud .track.full { box-shadow:0 0 .48em var(--lime); border-color:var(--bone) }
#hud .patch::before { content:""; position:absolute; inset:.22em; border:.07em dashed var(--thread); opacity:.58; border-radius:inherit; pointer-events:none }
#hud .notice::after, #hud .charge::after, #hud .vitals::after { content:""; position:absolute; top:0; left:-.26em; width:.6em; height:.9em; border-radius:100% 0; transform:rotate(-60deg); background:linear-gradient(59deg,#703d51,#eaac71 49%,#ffdfb3 51%,#a15054); box-shadow:.15em .52em 0 -.06em #c76b6a,-.45em .12em 0 -.09em #936393 }
#hud .vitals::after { left:auto; right:-.3em; transform:scaleX(-1) rotate(-60deg) }
@keyframes unfold { from { opacity:0; transform:translate(-50%,-.55em) } }`;

export function makeHud(root, { key }) {
  const box = root.querySelector('#hud'), $ = (s) => box.querySelector(s);
  const hp = $('#hp'), alarm = $('.alarm'), note = $('.notice'), hurt = $('.hurt'), acid = $('#wet'), goop = $('#goop'), chain = $('.chain'), boss = $('.boss'), belly = [...box.querySelectorAll('.belly i')], charge = $('.charge'), gust = $('.gust'), dot = $('.dot'), earned = $('.earned'), menu = $('.course');
  const aim = makeSight(box);
  let left = 0, shown = 0, links = 0, taught = false, praise = 0, served = 0, blows = 1;
  function say(text, seconds = 2, lesson = false) { note.classList.toggle('lesson', lesson); put(note, text); note.hidden = false; left = seconds; }
  function serve({ course, dish, hint }) {
    menu.innerHTML = `<small>${course}</small><b>${dish}</b><em>${hint}</em>`;
    menu.hidden = false; served = 4;
  }
  return {
    say,
    /** A leaf is safe before the level is over. */
    earn(text) { earned.innerHTML = `<span>${text}</span>${leaf(true)}`; earned.hidden = false; praise = 3.2; },
    on(e, w) {
      switch (e.type) {
        case 'start': left = 0; note.hidden = earned.hidden = menu.hidden = true; shown = w.score ?? 0; links = 0; taught = false; break;
        case 'act': if (e.menu) serve(e.menu); else if (!w.boss) say(e.name); break;
        case 'arrive': if (e.foe.kind === 'hauler' && !taught && !w.stats.sniped) { taught = true; say(`Aim at the moth. Hold ${key('focus')}, let go when the ring is full`, 4.5, true); } break;
        case 'snipe': if (e.foe?.dead && e.foe.load === 'ram') say('Return to sender', 1.4); else if (e.foe && !e.foe.dead && !e.far) say('Too close for a longshot', 1.2); break;
        case 'feast': say(`${w.belly?.list.length ?? 3} in the belly. Hold ${key('goop')} all the way`, 2.6); break;
        case 'gust': blows = e.dir; break;
        case 'breath': say('Catch your breath'); break;
        case 'unplug': say('Bless you', 1.2); break;
        case 'phase': if (e.line) say(e.line, 2.6); break;
      }
    },
    draw(w, dt, camera, pointed) {
      if (left > 0 && (left -= dt) <= 0) note.hidden = true;
      if (served > 0 && (served -= dt) <= 0) menu.hidden = true;
      if (praise > 0 && (praise -= dt) <= 0) earned.hidden = true;
      const n = w.nose, warning = threat(w), most = w.maxHealth ?? 6;
      if (hp.children.length !== most) hp.innerHTML = hearts(most);
      [...hp.children].forEach((el, i) => el.classList.toggle('out', i >= w.health));
      // The score runs after the real one, so that a big one is seen arriving.
      shown += ((w.score ?? 0) - shown) * Math.min(1, dt * 9);
      put($('.tally .score'), thousands(Math.abs((w.score ?? 0) - shown) < 1 ? (w.score ?? 0) : shown));
      put($('.wave'), w.endless ? `Course ${(w.course ?? w.act) + 1}` : w.boss ? '' : `${w.act + 1} of ${w.level?.acts?.length ?? 1}`);
      const c = w.chain ?? { n: 0, t: 0 };
      chain.hidden = c.n < 2;
      if (!chain.hidden) {
        put(chain.firstChild, `× ${(1 + Math.min(4, c.n / 10)).toFixed(1)}`); put(chain.children[1], `chain of ${c.n}`);
        chain.querySelector('i i').style.transform = `scaleX(${c.t})`;
        if (c.n > links) { chain.classList.remove('up'); void chain.offsetWidth; chain.classList.add('up'); }
      }
      links = c.n;
      aim(n, camera);
      dot.hidden = !!n.focus;
      if (!dot.hidden) { dot.style.left = (n.cursorX ?? pointed.x) * 50 + 50 + '%'; dot.style.top = 50 - (n.cursorY ?? pointed.y) * 50 + '%'; dot.classList.toggle('on', !!n.locked); }
      if (note.classList.contains('lesson') && (n.focus || HURTS.includes(warning))) note.hidden = true;
      if (alarm.dataset.threat !== warning) {
        alarm.dataset.threat = warning; put(alarm.firstChild, alerts[warning] ?? '');
        alarm.hidden = !warning; alarm.classList.toggle('hurts', HURTS.includes(warning));
      }
      acid.parentElement.classList.toggle('dry', n.dry || w.plug > 0); goop.parentElement.classList.toggle('full', n.charge === 1);
      acid.style.transform = `scaleX(${n.wet})`; goop.style.transform = `scaleX(${n.charge})`;
      const list = w.belly?.list ?? [];
      belly.forEach((el, i) => {
        const kind = list[i] ?? '';
        if (el.dataset.kind === kind) return;
        el.dataset.kind = kind; el.classList.toggle('in', !!kind);
        if (kind) (COAT[EVERYBODY[kind]] ?? COAT.green).forEach((ink, k) => el.style.setProperty(['--a', '--b', '--c'][k], ink));
      });
      charge.classList.toggle('ready', !!w.belly?.ready);
      boss.hidden = !w.boss; box.classList.toggle('bossy', !!w.boss);
      if (w.boss) {
        put($('.boss .name'), w.boss.name); boss.querySelector('.track i').style.transform = `scaleX(${Math.max(0, w.boss.hp / w.boss.max)})`;
        const pips = $('.pips'), marks = Math.max(0, (w.boss.phases ?? 1) - 1);
        if (pips.children.length !== marks) pips.innerHTML = '<i></i>'.repeat(marks);
      }
      const windy = w.gust > 0.05; gust.hidden = !windy || !!warning;
      if (windy) gust.classList.toggle('left', blows < 0);
      hurt.style.opacity = w.hurt * 0.8;
    },
  };
}
