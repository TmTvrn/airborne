// What to press, in the language of the device in the player's hands.
const NAMES = { Mouse0: 'Left mouse', Mouse1: 'Middle mouse', Mouse2: 'Right mouse', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', Escape: 'Esc', Enter: 'Enter', Backspace: 'Back', Tab: 'Tab', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\' };
export const keyName = (code) => NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
const PADS = {
  xbox: { ok: 'A', back: 'B', x: 'X', y: 'Y', pause: '☰', acid: 'RT', goop: 'LT', focus: 'RB', suck: 'LB', move: '✥', aim: 'Stick', side: '◂▸' },
  sony: { ok: '✕', back: '○', x: '□', y: '△', pause: 'Options', acid: 'R2', goop: 'L2', focus: 'R1', suck: 'L1', move: '✥', aim: 'Stick', side: '◂▸' },
};
const KEYS = { ok: 'Enter', back: 'Esc', x: 'X', y: 'C', move: 'Arrows', aim: 'Mouse', side: '← →' };

export function glyph(name, device, keys) {
  if (device !== 'keys') return PADS[device]?.[name] ?? name;
  return KEYS[name] ?? (keys[name] ? keyName(keys[name].find(Boolean)) : name);
}
export function relabel(root, device, keys) {
  root.dataset.device = device;
  for (const el of root.querySelectorAll('[data-g]')) {
    const text = glyph(el.dataset.g, device, keys);
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle('round', device !== 'keys' && ['ok', 'back', 'x', 'y'].includes(el.dataset.g));
  }
}
