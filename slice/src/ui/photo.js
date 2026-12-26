// Photo mode: the evening holds its breath, and somebody walks around in it with a camera.
import { LIGHTS } from './darkroom.js';
import { FRAMES } from './frames.js';
import { footer, hint, put } from './parts.js';

const LOOK = 0.0026, STICK = 1.7, LENS = 1.6; // radians per pixel · radians and lens in a second with a full stick
// Hands on the letters, as in any other walk. Read by place on the keyboard, not by letter.
const WALK = { KeyW: [0, 0, 1], KeyS: [0, 0, -1], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyE: [0, 1, 0], KeyQ: [0, -1, 0] };
const frames = Object.keys(FRAMES);

export const photo = {
  name: 'photo', base: true,
  html: `<canvas class="mount"></canvas><button type="button" class="stand" tabindex="-1" data-do="ground" aria-label="The clearing"></button>
    <div class="tray"><p class="say"></p><div class="tools">
      <button type="button" class="chip" data-do="light"><small>Light</small><span></span></button>
      <button type="button" class="chip" data-do="frame"><small>Frame</small><span></span></button>
      <button type="button" class="chip" data-do="moment"><small>Time</small><span>A moment on</span></button>
      <button type="button" class="chip" data-do="reset"><small>Camera</small><span>Back to my seat</span></button>
      <button type="button" class="main" data-do="take" data-first><span>Take it</span></button></div>
      ${footer(hint('walk', 'Walk'), hint('rise', 'Down, up'), hint('gaze', 'Look'), hint('zoom', 'Lens'), hint('hide', 'Hide all this', 'hide'), hint('back', 'Back', 'back'))}</div><i class="flash"></i>`,
  style: `
#ui .photo { display:block; background:none }
#ui .photo .mount { position:absolute; inset:0; width:100%; height:100%; pointer-events:none }
#ui .photo .stand { position:absolute; inset:0; width:100%; height:100%; min-width:0; background:none; box-shadow:none; border-radius:0; cursor:grab; outline:none; transform:none; filter:none; touch-action:none }
#ui .photo .stand::before { display:none } #ui .photo .stand:active { cursor:grabbing }
#ui .photo .tray { position:absolute; left:50%; bottom:1em; translate:-50% 0; display:grid; justify-items:center; gap:.7em; padding:1em 1.4em .8em; border-radius:1.4em 1.6em 1.3em 1.5em; background:#1c0b1fd9; box-shadow:0 .3em 1em #12061a90; transition:opacity .15s }
#ui .photo .tools { display:flex; gap:.7em; align-items:stretch }
#ui .photo .chip { display:grid; min-width:9.6em; padding:.45em 1em .5em; line-height:1.15 }
#ui .photo .chip small { font:700 .74em/1.2 var(--body,inherit); color:var(--thread) }
#ui .photo .main { font-size:1.2em; min-width:7em }
#ui .photo footer { position:static }
#ui .photo .say { position:absolute; bottom:calc(100% + .7em); padding:.4em 1em; border-radius:1em; background:#1c0b1fd9; white-space:nowrap; transition:opacity .25s } #ui .photo .say:empty { display:none }
#ui .photo.bare .tray { opacity:0; pointer-events:none } #ui .photo.bare .stand { cursor:none }
#ui .photo .flash { position:absolute; inset:0; background:#fff7e4; opacity:0; pointer-events:none }
#ui .photo .flash.go { animation:flash .4s ease-out }
@keyframes flash { from { opacity:.85 } }`,

  make(el, { go, darkroom }) {
    const $ = (s) => el.querySelector(s), mount = $('.mount'), stand = $('.stand'), down = new Set();
    let room = null, light = 0, frame = 0, held = null, painted = '', quiet = 0, busy = false;
    const say = (text) => { put($('.say'), text); quiet = 3.2; };
    const bare = (on = !el.classList.contains('bare')) => { el.classList.toggle('bare', on); if (!on) $('.main').focus(); };
    const label = () => { put($('[data-do=light] span'), LIGHTS[light].name); put($('[data-do=frame] span'), FRAMES[frames[frame]].name); };

    /** The frame over the screen. What will not be in the file is dimmed. */
    function dress() {
      const w = Math.round(el.clientWidth * devicePixelRatio), h = Math.round(el.clientHeight * devicePixelRatio), key = `${w} ${h} ${frame}`; if (key === painted) return;
      painted = key; mount.width = w; mount.height = h; const g = mount.getContext('2d'), v = FRAMES[frames[frame]].window(w, h);
      g.fillStyle = '#12061ab8'; g.beginPath(); g.rect(0, 0, w, h); g.rect(v.out.x, v.out.y, v.out.w, v.out.h); g.fill('evenodd'); FRAMES[frames[frame]].paint(g, v);
    }
    async function take() {
      if (busy) return; busy = true;
      const picture = await room.take(LIGHTS[light], frames[frame]);
      const flash = $('.flash'); flash.classList.remove('go'); flash.getBoundingClientRect(); flash.classList.add('go');
      const where = picture && await go.album(picture); busy = false; say(where ? `Hung up in ${where}` : 'The picture did not come out. Is the disk full?');
    }

    addEventListener('keyup', (e) => down.delete(e.code)); addEventListener('blur', () => down.clear());
    stand.addEventListener('pointerdown', (e) => { stand.setPointerCapture(e.pointerId); held = e.pointerId; });
    stand.addEventListener('pointermove', (e) => { if (held === e.pointerId) room.look(-e.movementX * LOOK, -e.movementY * LOOK); });
    for (const type of ['pointerup', 'pointercancel']) stand.addEventListener(type, () => { held = null; });
    el.addEventListener('wheel', (e) => room?.zoom(Math.exp(-e.deltaY * 0.0011)), { passive: true });

    return {
      enter() { room ??= darkroom(); room.reset(); down.clear(); light = 0; label(); el.classList.remove('bare'); put($('.say'), ''); return $('.main'); },
      /** The letters walk. True when a key was for the legs and not for the buttons. */
      key(code) {
        if (WALK[code]) { down.add(code); return true; }
        if (code === 'KeyH') { bare(); return true; }
        const by = { Equal: 1.12, NumpadAdd: 1.12, Minus: 1 / 1.12, NumpadSubtract: 1 / 1.12 }[code]; if (by) { room.zoom(by); return true; }
        return false;
      },
      /** Left stick walks, right stick looks, shoulders go down and up, triggers change the lens. The cross is left for the buttons. */
      pad(read) {
        const { stick, look, down: b, dt, pressed } = read;
        room.look(look.x * STICK * dt, look.y * STICK * dt); room.walk(stick.x, (b.focus ? 1 : 0) - (b.suck ? 1 : 0), -stick.y, dt);
        if (b.acid) room.zoom(1 + LENS * dt); if (b.goop) room.zoom(1 / (1 + LENS * dt));
        if (pressed.has('y')) bare();
        if (!(b.up || b.down || b.left || b.right)) read.move = '';
      },
      draw(dt) {
        const sum = [0, 0, 0]; for (const code of down) WALK[code].forEach((x, i) => { sum[i] += x; });
        room.walk(...sum, dt); room.draw(LIGHTS[light]); dress();
        if (quiet > 0 && (quiet -= dt) <= 0) put($('.say'), '');
      },
      act(name) {
        if (name === 'light') { light = (light + 1) % LIGHTS.length; label(); return true; }
        if (name === 'frame') { frame = (frame + 1) % frames.length; label(); return true; }
        if (name === 'moment') { if (!go.moment()) say('That was the last moment'); return true; }
        if (name === 'reset') { room.reset(); return true; }
        if (name === 'take') { take(); return true; }
        if (name === 'hide') { bare(); return true; }
        if (name === 'ground') return true;
      },
      /** Whoever has hidden everything wants it back first. */
      back() { if (el.classList.contains('bare')) bare(false); else go.back(); },
    };
  },
};
