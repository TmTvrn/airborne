// A side door on the map: a twig that turned the wrong way, a ledge, and a door nobody measured. Drawn with its feet at x, y.
const INK = '#2a1526';

/** What never moves. It is painted onto the near layer, behind the branch it grows from. */
export function twig(b, x, y, from, { bark, dark, leaf }) {
  const grow = `M${x + 78} ${from}Q${x + 128} ${y - 96} ${x + 96} ${y - 26}Q${x + 80} ${y + 6} ${x + 30} ${y + 9}`;
  b.line(grow, dark, 30); b.line(grow, bark, 20); b.line(grow, '#ffd2a033', 4, [40, 26]);
  b.paint(`M${x - 88} ${y - 4}Q${x} ${y - 13} ${x + 88} ${y - 4}Q${x + 84} ${y + 20} ${x} ${y + 24}Q${x - 80} ${y + 20} ${x - 88} ${y - 4}`, b.dye(x - 88, 0, x + 88, 0, dark, '#e0ab8c', dark), '#24102b', 3.4);
  b.line(`M${x - 66} ${y + 5}Q${x} ${y + 12} ${x + 66} ${y + 5}`, '#4a214055', 3);
  for (const [dx, a] of [[92, 2.5], [112, 1.2], [-84, 0.5]]) b.at(x + dx, y - (dx > 100 ? 60 : -8), a, 0.34, () => b.paint('M0 0Q-62 18 3 98Q56 18 0 0', leaf, dark, 6));
}

const PANEL = 'M-36 0L-41 -84Q-32 -118 4 -117Q38 -112 37 -80L35 0Z';
/** The door itself. `open` has its level been finished, `done` has somebody been in there, `mad` 0..1 how close the nose is. */
export function door(b, x, y, t, { open, done, mad }) {
  const { paint, line, oval, light, dye, at, seam } = b;
  at(x, y, 0, 1, () => {
    if (open) oval(0, -56, 130, 120, light(0, -56, 130, `rgba(255,206,130,${0.3 + mad * 0.3})`, 'rgba(255,190,120,0)'));
    at(0, 0, -0.07, 1, () => {
      paint('M-50 2L-55 -86Q-44 -134 4 -133Q52 -128 51 -82L49 2Z', dye(-50, 0, 50, 0, '#a8623f', '#7a3f30', '#472027'), INK, 4);
      paint(PANEL, open ? light(0, -40, 90, '#fff6c9', '#ffc766', '#d9743f') : '#170a1e', INK, 3);
      if (open) {
        // Somebody holds it open from inside and looks who it is this time.
        if (mad > 0.3) for (const s of [-1, 1]) oval(8 + s * 6, -42 + (1 - mad) * 20, 3.4, 4.4, '#2a1526');
        const w = 1 - (0.28 + mad * 0.42 + Math.sin(t * 1.3) * 0.02); // how much of the opening the leaf of the door still covers
        b.c.save(); b.c.translate(-36, 0); b.c.scale(w, 1); b.c.translate(36, 0); leaf(b); b.c.restore();
      } else {
        leaf(b);
        for (const [cy, a] of [[-82, 0.16], [-34, -0.2]]) at(0, cy, a, 1, () => { paint('M-56 -8H56V8H-56Z', dye(0, -8, 0, 8, '#c08a5c', '#6d3a2c'), INK, 3); for (const s of [-1, 1]) oval(s * 46, 0, 3, 3, INK); });
        if (Math.sin(t * 0.8 + x) > -0.1) for (const s of [-1, 1]) oval(s * 7 + 2, -58, 3.6, 4.6, '#fff3c9');
      }
      // A house number that fell and was put back by somebody short.
      at(2, -146, 0.12, 1, () => { paint('M-17 -9H17V9H-17Z', dye(0, -9, 0, 9, '#ffedb8', '#d99a5c'), INK, 2.6); line('M-6 -3q6 -7 10 0t-4 6', INK, 2.6); });
    });
    if (done) { paint('M-70 -2Q-40 -10 0 -7T72 -2Q66 10 52 7Q50 28 44 28Q38 27 38 8Q0 13 -34 8Q-36 34 -43 34Q-50 33 -50 7Q-66 8 -70 -2Z', light(-20, 0, 100, '#eaff9a', '#b8f23c', '#739a20'), '#33471a', 2.6); }
  });
  function leaf() {
    paint(PANEL, dye(-40, 0, 40, 0, '#8d5a86', '#5d3463'), INK, 3.2);
    line('M-14 -112L-13 -2M13 -115L12 -2', '#2f1738aa', 3); seam('M-30 -8L-34 -82Q-26 -108 4 -108Q30 -104 30 -78L28 -8Z', 2);
    oval(24, -50, 5, 5, '#f7cf94', INK, 2.4);
  }
}
