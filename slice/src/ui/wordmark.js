// Eight hand-cut capitals. Each cut gets a dark welt, a felt face and a running stitch.
// Laid out on 680 x 214, as large as the canvas is.
import { tools } from './paint.js';
const cuts = {
  A: 'M0 105L23 2L60 0L84 102L57 105L53 83L30 85L27 106ZM33 62L48 61L40 24Z',
  I: 'M3 2L38 0L35 104L2 105Z',
  R: 'M2 104L1 3Q75 -9 75 30Q78 53 57 61L81 98L50 106L32 66L30 104ZM29 20L30 46Q49 46 48 32Q48 20 29 20Z',
  B: 'M0 102L1 3Q75 -10 70 28Q70 41 56 48C95 57 86 121 0 102ZM29 20V40Q46 42 45 30Q45 19 29 20ZM29 61V85Q51 88 51 72Q51 58 29 61Z',
  O: 'M44 1C101 -1 100 106 43 107C-16 108 -11 2 44 1ZM44 23C24 23 24 85 43 85C62 85 62 23 44 23Z',
  N: 'M3 106L1 3L30 1L56 54L54 0L81 1L80 103L54 105L28 53L30 104Z',
  E: 'M3 105L1 1L69 0L67 25L31 24L30 41L60 39L61 63L31 64L31 82L71 79L73 104Z',
};
export function wordmark(canvas) {
  const { c, paint, at, dye, line, grain, oval, rand } = tools(canvas);
  c.scale(canvas.width / 680, canvas.width / 680);
  const offsets = [23, 111, 155, 239, 322, 414, 500, 588];
  const colors = ['#f7b547', '#ed9088', '#ec7545', '#70c9c1', '#ffbb45', '#c6b669', '#e87e9b', '#ffc04a'];
  // A bent twig with woven ties holds the letters up.
  const branch = 'M16 193 Q117 141 253 163 T447 163 Q544 147 661 191';
  line(branch, '#341520', 12);
  line(branch, '#b36a3f', 6);
  line(branch, '#ffd18a', 2, [3, 7]);
  for (let i = 0; i < 6; i++) {
    const x = [38, 70, 286, 332, 580, 626][i];
    at(x, i === 3 ? 172 : 168, i % 2 ? -0.45 : 0.46, 1, () => {
      paint('M0 0Q-33 8 -43 30Q-9 34 0 0', dye(-20, 0, -17, 34, '#b04b74', '#fcad72', '#6f3936'), '#431827', 2);
      line('M0 0Q-22 23 -43 30', '#793a36', 2);
      oval(0, 0, 5, 5, '#fbc275');
    });
  }
  Array.from('AIRBORNE').forEach((ch, i) => {
    const y = [55, 45, 31, 24, 23, 29, 36, 54][i];
    at(offsets[i], y, [-0.14, -0.09, -0.02, -0.09, 0.05, -0.03, 0.09, 0.14][i], 1, () => {
      const cut = new Path2D(cuts[ch]);
      c.save();
      c.translate(0, 9);
      paint(cut, '#55243b', '#1e0a1c', 18);
      line(cut, '#9d573f', 9);
      c.restore();
      paint(cut, dye(0, 0, 16, 116, '#ffecc5', colors[i], colors[i], '#733529'), '#512732', 6);
      c.clip(cut, 'evenodd');
      for (let k = 0; k < 440; k++) {
        const x = rand(84),
          y = rand(115);
        line(`M${x} ${y}l${rand(-5, 3)} -5`, k % 3 ? '#fff5e130' : '#43121326', 1);
      }
      line(cut, '#542737', 14, [2, 6]);
      line(cut, '#fff6ce', 6);
    });
  });
  grain(54);
}
