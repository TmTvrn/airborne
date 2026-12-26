// Moving through a screen without a mouse. The next thing is the closest one in the direction pressed, so no screen needs a table.
export function choose(from, others, way) {
  const across = way === 'left' || way === 'right', sign = way === 'left' || way === 'up' ? -1 : 1;
  const mid = (r) => (across ? [r.left + r.width / 2, r.top + r.height / 2] : [r.top + r.height / 2, r.left + r.width / 2]);
  const [a, b] = mid(from);
  let best = null, least = Infinity, far = null, most = 0;
  for (const o of others) {
    const [p, q] = mid(o.box), ahead = (p - a) * sign;
    // Something wide that begins behind us is not ahead, even when its middle is.
    const edge = across ? (sign > 0 ? o.box.left : -o.box.left - o.box.width) : (sign > 0 ? o.box.top : -o.box.top - o.box.height), begins = edge >= a * sign;
    // Things that overlap sideways count as straight ahead, whatever their width.
    const low = across ? o.box.top - (from.top + from.height) : o.box.left - (from.left + from.width), high = across ? from.top - (o.box.top + o.box.height) : from.left - (o.box.left + o.box.width);
    const aside = Math.max(0, low, high) * 3 + Math.abs(q - b) * 0.25;
    if (begins && ahead > 4 && ahead + aside < least) { least = ahead + aside; best = o; }
    if (ahead < -4 && aside < 60 && -ahead > most) { most = -ahead; far = o; }
  }
  // Lists run around at their ends. Rows do not, that would feel like falling off a shelf.
  return best ?? (across ? null : far);
}

export function makeNav({ screen, sound, onBack }) {
  const all = () => [...screen().querySelectorAll('button:not([disabled]):not([tabindex="-1"])')].filter((b) => b.offsetParent);
  const now = () => (screen().contains(document.activeElement) ? document.activeElement : null);
  const focus = (el) => el?.focus({ preventScroll: true });
  return {
    focus,
    /** The place to start: where the player was last time, else the one marked `data-first`, else the first. */
    enter(wish) { const list = all(); focus((wish?.isConnected && list.includes(wish) && wish) || list.find((b) => 'first' in b.dataset) || list[0]); },
    step(way) {
      const from = now();
      if (!from) return this.enter();
      // A slider or a choice may use left and right for itself.
      if (!from.dispatchEvent(new CustomEvent('step', { detail: way, cancelable: true, bubbles: true }))) return;
      const to = choose(from.getBoundingClientRect(), all().filter((b) => b !== from).map((el) => ({ el, box: el.getBoundingClientRect() })), way);
      if (to) { focus(to.el); sound('move'); }
    },
    press() { const el = now(); if (el) el.click(); else this.enter(); },
    back: onBack,
  };
}
