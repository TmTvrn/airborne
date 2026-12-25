// Let the player try the attack inputs on the instructions card without starting a wave.
const rows = [
  ['Hold left mouse', 'Spray acid at flyers'],
  ['Hold right or Space', 'Release goop on the ground'],
  ['Hold F', 'Vacuum small ones to refill acid'],
  ['Hold Shift', 'Release when the ring fills'],
  ['Esc or P', 'Pause or resume'],
];
export const controls = `<div class="controls">${rows.map(([key, action]) => `<p><b>${key}</b>${action}</p>`).join('')}</div>`;

export function practice(card) {
  const keys = [...card.querySelectorAll('.controls p')];
  const set = (i, on) => {
    const modes = ['acid', 'goop', 'suck', 'focus'];
    keys[i].classList.toggle('active', on);
    if (on) card.dataset.mode = modes[i];
    else if (card.dataset.mode === modes[i]) card.dataset.mode = i === 1 ? 'lob' : '';
  };
  const clear = () => {
    card.dataset.mode = '';
    keys.forEach((el) => el.classList.remove('active'));
  };
  const key = (e) => {
    if (card.hidden || (e.code !== 'Space' && e.code !== 'KeyF' && e.key !== 'Shift')) return;
    e.preventDefault();
    // Forward releases so holding a key on entry cannot latch the live input.
    if (e.type === 'keydown') e.stopPropagation();
    set(e.code === 'Space' ? 1 : e.code === 'KeyF' ? 2 : 3, e.type === 'keydown');
  };
  window.addEventListener('keydown', key, true);
  window.addEventListener('keyup', key, true);
  card.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('button') && [0, 2].includes(e.button)) {
      card.setPointerCapture(e.pointerId);
      set(e.button === 0 ? 0 : 1, true);
    }
  });
  card.addEventListener('pointerup', (e) => {
    if (card.hasPointerCapture(e.pointerId)) set(e.button === 0 ? 0 : 1, false);
  });
  card.addEventListener('pointercancel', clear);
  window.addEventListener('blur', clear);
  return clear;
}
