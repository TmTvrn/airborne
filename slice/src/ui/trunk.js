// The intruder on the map: two eyes and a crown of leaves behind the lower edge, and a very long nose that goes ahead.
const INK = '#33152a', THREAD = '#ffe2a4';
const TEAL = ['#8ad0be', '#30717d', '#183242'], OCHRE = ['#ffe391', '#de9033', '#803423'], RUST = ['#ffb070', '#c34d20', '#752030'], FUR = ['#ffe1a3', '#c5844d', '#87422d', '#4b2130'];

export function trunk(brush) {
  const { light, dye, paint, oval, at, line, seam } = brush;
  const petal = (x, y, angle, size, coat) => at(x, y, angle, size, () => {
    paint('M0 0C-40 26 -54 99 -4 149C26 161 57 75 0 0', dye(-40, 55, 36, 65, ...coat), INK, 3);
    line('M-3 20Q-15 75 1 135', '#3e132777', 4);
  });
  /** The part of the face that dares to look over the edge. `look` is where the tip is, `blink` 0..1. */
  function face(x, y, look, blink, t) {
    for (let i = 0; i < 11; i++) { const u = i / 10; petal(x - 150 + u * 330, y + 30 - Math.sin(u * 3.14) * 120, 3.14 + (u - 0.5) * 1.9 + Math.sin(t * 2 + i) * 0.03, 0.62 + (i % 3) * 0.1, [FUR, OCHRE, RUST, TEAL][i % 4]); }
    oval(x, y + 56, 178, 150, light(x - 60, y - 60, 300, ...FUR), INK, 5);
    for (const [ex, ey, r] of [[-66, -6, 44], [44, -10, 52]]) {
      const dx = look.x - (x + ex), dy = look.y - (y + ey), d = Math.hypot(dx, dy) || 1;
      oval(x + ex, y + ey, r, r, light(x + ex - r * 0.4, y + ey - r * 0.4, r * 1.7, '#fffbd9', '#ebbc87', '#864027'), INK, 5);
      const px = x + ex + (dx / d) * r * 0.34, py = y + ey + (dy / d) * r * 0.34;
      oval(px, py, r * 0.6, r * 0.62, light(px - 6, py + 10, r * 0.8, '#d67721', '#672c14', '#26101b'), INK, 3);
      oval(px, py, r * 0.4, r * 0.44, '#160e1d');
      oval(px - r * 0.18, py - r * 0.2, r * 0.13, r * 0.15, '#fffade');
      const lid = r * (0.42 + blink * 1.6);
      paint(`M${x + ex - r - 3} ${y + ey - r * 0.2}Q${x + ex} ${y + ey - r * 1.7} ${x + ex + r + 3} ${y + ey - r * 0.2}Q${x + ex} ${y + ey - r * 1.1 + lid} ${x + ex - r - 3} ${y + ey - r * 0.2}`, dye(0, y + ey - r, 0, y + ey, ...FUR), INK, 4);
      line(`M${x + ex - r * 0.8} ${y + ey - r * 1.24}Q${x + ex} ${y + ey - r * 1.6} ${x + ex + r * 0.8} ${y + ey - r * 1.1}`, INK, 17);
      line(`M${x + ex - r * 0.8} ${y + ey - r * 1.28}Q${x + ex} ${y + ey - r * 1.64} ${x + ex + r * 0.8} ${y + ey - r * 1.14}`, '#ab6642', 8);
    }
  }
  /** The nose from `a` to `tip` over two bends. `sniff` 0..1 opens the end, `gulps` are lumps on their way down. */
  function nose(a, tip, sniff, t, gulps = []) {
    const way = tip.x < a.x ? -1 : 1, b = { x: a.x + (tip.x - a.x) * 0.62, y: a.y + 24 }, d = { x: tip.x - 118 * way, y: tip.y + 66 };
    const p = (u) => { const v = 1 - u; return { x: v * v * v * a.x + 3 * v * v * u * b.x + 3 * v * u * u * d.x + u * u * u * tip.x, y: v * v * v * a.y + 3 * v * v * u * b.y + 3 * v * u * u * d.y + u * u * u * tip.y }; };
    const curve = `M${a.x} ${a.y}C${b.x} ${b.y} ${d.x} ${d.y} ${tip.x} ${tip.y}`;
    line(curve, '#1a081c55', 104); line(curve, INK, 88); line(curve, TEAL[2], 78); line(curve, TEAL[1], 62); line(curve, '#5fa79f66', 26); line(curve, '#c9f0dd44', 9);
    const turn = (u) => { const q = p(Math.min(1, u + 0.01)), r = p(u - 0.01); return Math.atan2(q.y - r.y, q.x - r.x); };
    const long = Math.hypot(tip.x - a.x, tip.y - a.y), windows = Math.max(3, Math.round(long / 130));
    for (let i = 0; i < windows; i++) {
      const u = 0.16 + (i / (windows - 1)) * 0.66, q = p(u);
      at(q.x, q.y, turn(u), 1, () => {
        for (const s of [-1, 1]) { const ring = `M${s * 32} -44Q${s * 32 + 9} 0 ${s * 32} 44`; line(ring, INK, 14); line(ring, OCHRE[1], 9); seam(ring, 2.2); }
        oval(0, 0, 25, 31, RUST[1], INK, 3); seam(oval(0, 0, 22, 28), 2);
        oval(0, 0, 18, 23, light(-3, 12, 36, '#8b9d2c', '#4b2f45', '#241026'), THREAD, 2);
        const slosh = Math.sin(t * 3 + i * 1.3) * 3;
        oval(slosh * 0.5, 9, 15, 12, light(-4, 4, 18, '#fdffbe', '#b8f23c', '#6d8c1a'));
        oval(-6, -9, 4, 6, '#fff6cf77');
      });
    }
    for (const u of gulps) { const q = p(1 - u); oval(q.x, q.y, 40, 40, light(q.x - 10, q.y - 14, 60, ...TEAL), INK, 3); }
    at(tip.x, tip.y, turn(0.99), 1, () => {
      const open = 1 + sniff * 0.2;
      for (let i = 0; i < 13; i++) petal(0, 0, (i * Math.PI * 2) / 13 + Math.sin(t * 6 + i) * 0.04 * sniff, 0.4 * open, i % 2 ? RUST : OCHRE);
      oval(0, 0, 32 * open, 40 * open, dye(0, -40, 0, 42, '#a33a55', '#3a142b', '#190b1c'), INK, 4);
      oval(3, 2, 20 * open, 28 * open, '#12081a');
      seam(oval(0, 0, 35 * open, 43 * open), 2.2);
    });
  }
  return { face, nose };
}
