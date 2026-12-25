// Everything with words: title, health, acid, messages, pause, results. Gray stand-in.
// makeUi({ root, go }) → { on(event, world), draw(world, dt) }. `go` has start(), pause(on) and quit().
import { HEALTH } from '../core/config.js';
export function makeUi({ root, go }) {
  root.innerHTML = `<style>
    #ui{position:fixed;inset:0;color:#f3ead6;font:500 18px/1.35 "Trebuchet MS",sans-serif;pointer-events:none;text-shadow:0 2px 10px #0d0f22}
    #ui section{position:absolute;inset:0;display:none;place-content:center;text-align:center;gap:14px;background:#0d0f2266;pointer-events:auto}#ui section.on{display:grid}
    #ui h1{font-size:72px;margin:0;line-height:1}#ui p{margin:0}#ui button{font:700 22px "Trebuchet MS",sans-serif;padding:12px 34px;border:0;border-radius:12px;background:#b8f23c;color:#0d0f22;cursor:pointer;justify-self:center}
    #hud{position:absolute;left:24px;bottom:22px;display:none}#hud.on{display:block}#hp{display:flex;gap:6px;margin-bottom:8px}#hp i{width:26px;height:26px;border-radius:50% 50% 50% 8px;background:#b8f23c}#hp i.out{background:#ffffff26}#wet{width:186px;height:10px;border-radius:9px;background:#ffffff26;overflow:hidden}#wet b{display:block;height:100%;background:#b8f23c;transform-origin:left}
    #say{position:absolute;inset:16% 0 auto;text-align:center;font-size:42px;font-weight:700}#ow{position:absolute;inset:0;box-shadow:inset 0 0 120px 30px #ff2d2d;opacity:0}</style>
    <div id="ow"></div><div id="hud"><div id="hp">${'<i></i>'.repeat(HEALTH)}</div><div id="wet"><b></b></div></div><div id="say"></div>
    <section data-at="title"><h1>Airborne</h1><p>Left mouse: acid, for the air. Right mouse or Space: goop, for the ground. F: vacuum, for small ones up close.</p><button data-do="start">Break in</button></section>
    <section data-at="pause"><h1>Paused</h1><button data-do="resume">Go on</button></section>
    <section data-at="won"><h1>All eaten</h1><p class="sum"></p><button data-do="start">Again</button></section>
    <section data-at="lost"><h1>They drove you out</h1><p class="sum"></p><button data-do="start">Again</button></section>`;
  root.id = 'ui'; const $ = (s) => root.querySelector(s), all = (s) => [...root.querySelectorAll(s)]; let left = 0, shown = '';
  root.addEventListener('click', (e) => { const d = e.target.dataset.do; if (d === 'start') go.start(); if (d === 'resume') go.pause(false); });
  const say = (t) => { $('#say').textContent = t; left = 2; };
  return {
    on(e, w) { if (e.type === 'act') say(e.name); if (e.type === 'breath') say('Quiet'); if (e.type === 'won' || e.type === 'lost') for (const s of all('.sum')) s.textContent = `${w.stats.eaten} swallowed, ${w.stats.melted} melted, hit ${w.stats.hits} times`; },
    draw(w, dt, paused) {
      const at = paused ? 'pause' : w.state; if (at !== shown) { shown = at; for (const s of all('section')) s.classList.toggle('on', s.dataset.at === at); $('#hud').classList.toggle('on', w.state === 'play'); }
      all('#hp i').forEach((p, i) => p.classList.toggle('out', i >= w.health)); $('#wet b').style.transform = `scaleX(${w.nose.wet})`; $('#ow').style.opacity = w.hurt * 0.8; if (left > 0 && (left -= dt) <= 0) $('#say').textContent = '';
    },
  };
}
