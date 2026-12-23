// Pointer, touch and keyboard bindings.
import type { AudioManager } from '../audio.js';
import { H, W } from '../config.js';
import type { Session } from './session.js';

export function bindControls(session: Session, audio: AudioManager) {
  const canvas = session.display.canvas;
  const { input, game } = session;
  const muteChip = document.querySelector<HTMLButtonElement>('#muted');
  let firingPointer: number | null = null;
  let lastPointerType = 'mouse';

  const muteButton = document.querySelector<HTMLButtonElement>('#mute');
  const showMuteState = () => {
    if (muteChip) muteChip.hidden = !audio.muted;
    muteButton?.setAttribute('aria-pressed', String(audio.muted));
  };
  const toggleMute = () => { void audio.unlock(); audio.toggleMute(); showMuteState(); };
  const toggleWeapon = () => { if (session.playing) game.toggleWeapon(); };

  const aimAt = (ev: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    input.mouse.x = Math.max(0, Math.min(W, (ev.clientX - r.left) * W / r.width));
    input.mouse.y = Math.max(0, Math.min(H, (ev.clientY - r.top) * H / r.height));
  };
  const releaseFire = (ev: PointerEvent) => {
    if (ev.pointerId !== firingPointer) return;
    firingPointer = null;
    input.fireHeld = false;
  };
  const primaryAction = (ev: PointerEvent) => {
    if (!session.started) { session.start(); return; }
    if (session.paused) { session.resume(); return; }
    if (game.canRestart()) { session.restart(); return; }
    firingPointer = ev.pointerId;
    input.fireHeld = true;
    game.queueFire();
    canvas.setPointerCapture?.(ev.pointerId);
  };

  canvas.addEventListener('pointermove', ev => {
    // A second finger must not drag the aim away from the one that is firing.
    if (firingPointer === null || ev.pointerId === firingPointer) aimAt(ev);
  });
  canvas.addEventListener('pointerdown', ev => {
    lastPointerType = ev.pointerType;
    if (ev.pointerType !== 'mouse') document.body.classList.add('touch');
    if (ev.button !== 0) return;
    // While one finger is firing, another neither re-aims the gun nor takes over the trigger.
    if (input.fireHeld && ev.pointerId !== firingPointer) return;
    aimAt(ev);
    canvas.focus();
    void audio.unlock();
    primaryAction(ev);
  });
  window.addEventListener('pointerup', ev => {
    releaseFire(ev);
    // Browsers grant touch "user activation" on release, not on press.
    if (session.started) void audio.unlock();
  });
  window.addEventListener('pointercancel', releaseFire);
  canvas.addEventListener('contextmenu', ev => {
    ev.preventDefault();
    if (lastPointerType === 'mouse') toggleWeapon(); // a touch long-press also raises contextmenu
  });

  // Keys live on window so clicking the page margin never breaks controls; modified keys
  // (Cmd+R, Ctrl+M ...) are left to the browser.
  window.addEventListener('keydown', ev => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.repeat) return;
    switch (ev.code) {
      case 'Space': ev.preventDefault(); toggleWeapon(); void audio.unlock(); break;
      case 'KeyP':
      case 'Escape': session.togglePause(); void audio.unlock(); break;
      case 'KeyR': session.restart(); break;
      case 'KeyM': toggleMute(); break;
      case 'KeyH': if (session.started) game.showHint(); break;
    }
  });

  bindButton('#swap', toggleWeapon);
  bindButton('#pause', () => session.pause());
  bindButton('#mute', toggleMute);
  bindButton('#muted', toggleMute);
  if (window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  showMuteState();
}

/** Acts on press, so it also works while another finger is holding fire on the canvas. */
function bindButton(selector: string, action: () => void) {
  const button = document.querySelector<HTMLButtonElement>(selector);
  button?.addEventListener('pointerdown', ev => { ev.preventDefault(); action(); });
  // Keyboard and assistive activation arrives as a click with no pointer (detail 0).
  button?.addEventListener('click', ev => { if (ev.detail === 0) action(); });
}
