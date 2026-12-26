// What to press, in the language of the device in the player's hands.
const NAMES = { Mouse0: 'Left mouse', Mouse1: 'Middle mouse', Mouse2: 'Right mouse', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', Escape: 'Esc', Enter: 'Enter', Backspace: 'Back', Tab: 'Tab', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\' };
export const keyName = (code) => NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
const PADS = {
  xbox: { ok: 'A', back: 'B', x: 'X', y: 'Y', gift: 'Y', spin: 'RS', walk: 'LS', rise: 'LB RB', gaze: 'RS', hide: 'Y', zoom: 'LT RT', pause: '☰', acid: 'RT', goop: 'LT', focus: 'RB', suck: 'LB', move: '✥', aim: 'Stick', side: '◂▸', turn: 'LB RB' },
  sony: { ok: '✕', back: '○', x: '□', y: '△', gift: '△', spin: 'R', walk: 'L', rise: 'L1 R1', gaze: 'R', hide: '△', zoom: 'L2 R2', pause: 'Options', acid: 'R2', goop: 'L2', focus: 'R1', suck: 'L1', move: '✥', aim: 'Stick', side: '◂▸', turn: 'L1 R1' },
};
const KEYS = { ok: 'Enter', back: 'Esc', x: 'R', y: 'C', gift: 'G', spin: 'Drag', walk: 'WASD', rise: 'Q E', gaze: 'Drag', hide: 'H', zoom: 'Wheel', move: 'Arrows', aim: 'Mouse', side: '← →', turn: 'Q E' };

export function glyph(name, device, keys) {
  if (device !== 'keys') return PADS[device]?.[name] ?? name;
  return KEYS[name] ?? (keys[name] ? keyName(keys[name].find(Boolean)) : name);
}
// Signs no typeface of the game has. They are drawn, so that they look the same on every computer.
const arrow = (turn) => `<path transform="rotate(${turn} 8 8)" d="M8 13.5V3M3.6 7.2 8 2.8l4.4 4.4"/>`;
const SIGNS = {
  '↑': arrow(0), '→': arrow(90), '↓': arrow(180), '←': arrow(270),
  '✕': '<path d="M3.4 3.4l9.2 9.2M12.6 3.4 3.4 12.6"/>', '○': '<circle cx="8" cy="8" r="5.4"/>', '□': '<path d="M3 3h10v10H3Z"/>', '△': '<path d="M8 2.4 14 13H2Z"/>',
  '☰': '<path d="M2.6 4h10.8M2.6 8h10.8M2.6 12h10.8"/>', '✥': '<path class="full" d="M8 1l2.4 3H9v3h3V5.6L15 8l-3 2.4V9H9v3h1.4L8 15l-2.4-3H7V9H4v1.4L1 8l3-2.4V7h3V4H5.6Z"/>',
  '◂': '<path class="full" d="M11 3v10L4 8Z"/>', '▸': '<path class="full" d="M5 3v10l7-5Z"/>',
};
/** The same words as HTML, with the signs drawn. */
export const cap = (text) => [...text].map((c) => (SIGNS[c] ? `<svg class="sign" viewBox="0 0 16 16">${SIGNS[c]}</svg>` : c === '<' ? '&lt;' : c)).join('');
/** Writes it into a key, but only when it has changed. */
export function label(el, text) { if (el.dataset.said !== text) { el.dataset.said = text; el.innerHTML = cap(text); } }

export function relabel(root, device, keys) {
  root.dataset.device = device;
  for (const el of root.querySelectorAll('[data-g]')) {
    label(el, glyph(el.dataset.g, device, keys));
    el.classList.toggle('round', device !== 'keys' && ['ok', 'back', 'x', 'y', 'gift'].includes(el.dataset.g));
  }
}
