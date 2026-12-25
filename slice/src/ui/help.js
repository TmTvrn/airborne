// Let the player try the attack inputs on the instructions card without starting a wave.
const rows = [
  ['Hold left mouse', 'Spray acid at flyers'],
  ['Hold right or Space', 'Release goop on the ground'],
  ['Hold F', 'Vacuum small ones to refill acid'],
  ['Esc or P', 'Pause or resume'],
];
export const controls = `<div class="controls">${rows.map(([key, action]) =>
  `<p><b>${key}</b>${action}</p>`).join('')}</div>`;

export function practice(card) {
  const keys = [...card.querySelectorAll('.controls p')];
  const set = (i,on) => keys[i].classList.toggle('active', on);
  const clear = () => keys.forEach(el => el.classList.remove('active'));
  const key = e => {
    if (card.hidden || (e.code !== 'Space' && e.code !== 'KeyF')) return;
    e.preventDefault();
    e.stopPropagation();
    set(e.code === 'Space' ? 1 : 2, e.type === 'keydown');
  };
  window.addEventListener('keydown',key,true);
  window.addEventListener('keyup',key,true);
  card.addEventListener('pointerdown', e => {
    if (!e.target.closest('button') && [0,2].includes(e.button)) {
      card.setPointerCapture(e.pointerId);
      set(e.button === 0 ? 0 : 1,true);
    }
  });
  card.addEventListener('lostpointercapture',clear);
  window.addEventListener('blur',clear);
  return clear;
}
