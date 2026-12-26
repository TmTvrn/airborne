import { Vector3 } from 'three';
import { KIND, REACH } from '../core/config.js';
import { SIP } from '../sim/longshot.js';

export const sight = `<div class="sight" hidden>
  <svg viewBox="-44 -44 88 88" fill="none" stroke="currentColor" stroke-width="2">
    <circle r="34" opacity=".36"/>
    <circle class="sweep" r="34" pathLength="1" stroke-dasharray="1" transform="rotate(-90)"/>
    <path d="M-42 0h16 M26 0h16 M0-42v16 M0 26v16"/>
    <circle r="2" fill="currentColor" stroke="none"/>
  </svg><span></span></div>`;

export const sightStyle = `
#hud .sight {position:absolute;transform:translate(-50%,-50%);width:clamp(56px,10vh,116px);aspect-ratio:1;color:var(--bone)}
#hud .sight svg {width:100%;filter:drop-shadow(0 1px 1px #170620) drop-shadow(0 0 2px #200d28)}
#hud .sight .sweep {stroke-width:3.2}
#hud .sight span {position:absolute;top:105%;left:50%;transform:translateX(clamp(calc(8px - var(--aim-x)), -50%, calc(100vw - 100% - var(--aim-x) - 8px)));padding:.33em .8em;white-space:nowrap;background:#26162beb;border:1px solid #b58969;border-radius:1em;font-size:.81em}
#hud .sight.above span {top:auto;bottom:105%}
#hud .sight.ready {color:var(--lime)}
#hud .sight.ready span {border-color:var(--lime)}
#hud .precision {display:flex;gap:1em;justify-content:space-between;margin-top:.5em;padding-top:.4em;border-top:1px dashed #cc947d77;font-size:.78em}
#hud .precision b {color:var(--thread);display:flex;gap:.5em;align-items:center}
#hud .precision {align-items:center}
#hud .precision span {color:var(--lime)}
`;

export function makeSight(hud) {
  const ring = hud.querySelector('.sight'), label = ring.querySelector('span');
  const sweep = ring.querySelector('.sweep'), readout = hud.querySelector('.precision span');
  const projected = new Vector3();
  return (n, camera, plugged) => {
    const locked = n.locked && !n.locked.dead ? n.locked : null;
    const ready = n.focus >= 1;
    const state = plugged ? 'Plugged' : n.reload > 0 ? n.reload.toFixed(1)+'s' : n.dry || n.wet < SIP ? 'Low acid' :
      ready ? 'Release' : n.focus ? 'Aiming' : 'Ready';
    if (state !== readout.textContent) readout.textContent = state;
    ring.hidden = !n.focus;
    if (ring.hidden) return;
    if (locked) projected.copy(locked.p).project(camera);
    else projected.set(n.cursorX, n.cursorY, 0);
    ring.style.left = (projected.x + 1)*50 + '%';
    ring.style.top = (1 - projected.y)*50 + '%';
    ring.classList.toggle('ready', ready && !!locked);
    ring.classList.toggle('above', projected.y < -.57);
    sweep.style.strokeDashoffset = 1-n.focus;
    const message = locked
      ? KIND[locked.kind].name + (locked.d >= REACH ? ' · Far' : ' · Near') + (ready ? ' · Release' : '')
      : 'Find a target';
    if (label.textContent !== message) label.textContent = message;
    label.style.setProperty('--aim-x', (projected.x + 1)*50 + 'vw');
  };
}
