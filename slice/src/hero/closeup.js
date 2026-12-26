// The front of the intruder, which the play camera never sees: the mane, the smile, the rims of the eyes, buttons and the stitched belly
// of the portrait on the title page. Sewn onto the same joints, shown only while a scene films it, so that play neither changes nor pays.
import { V, UP, cos, sin } from '../core/math.js';
import { EAR, HIDE, LEAF, PLAIN } from './cloth.js';
import { bone, clay, honey, suede, umber } from './pieces.js';

const THREAD = '#ffe9c2', WINE = '#8c3143', TEAL = '#2f6f78', STRAW = ['#d79a55', '#b76941', '#e9ac53', '#cb8a56', WINE, '#d7b489', '#be703d', '#a55849'];
const sides = [-1, 1];

export function closeup({ body, head, jaw, lids, ears, pupils }, { joint, rnd }) {
  const all = [], on = (parent, ...at) => { const j = joint(parent, ...at); all.push(j); return j; };
  /** Stitches along a line, each lying across the last one's end as a hand would sew them. */
  const stitch = (j, at, n, r = 0.045, color = THREAD) => { for (let i = 0; i < n; i++) j.cord([at((i + 0.14) / n), at((i + 0.5) / n).multiplyScalar(1.004), at((i + 0.8) / n)], r, color, PLAIN, 2); };

  // A mane in two rows, longest at the crown. It lies behind the ears and leaves the chin free.
  const mane = on(head);
  for (let row = 0; row < 2; row++) for (let i = 0, n = 15 - row * 2; i < n; i++) {
    const a = ((i - (n - 1) / 2) / n) * 4.5 + rnd(-0.05, 0.05), long = (row ? 5.3 : 6.5) - 0.42 * Math.abs(a) + rnd(-0.25, 0.25), out = V(0, cos(a), sin(a));
    const start = out.clone().multiplyScalar(2.35).setX(-1.5 + row * 0.55), end = out.clone().multiplyScalar(long).setX(-3.0 + row * 0.8);
    mane.petal(start, end, V(1, 0.45 * cos(a), 0.45 * sin(a)), rnd(0.86, 1.08), 0.24, i % 7 === 3 ? TEAL : STRAW[(i * 5 + row * 3) % STRAW.length], LEAF, rnd(0.1, 0.3));
  }

  // The smile: the dark inside, an upper lip that belongs to the head, a lower one that belongs to the jaw.
  const face = on(head), lip = on(jaw);
  const curve = (low, x) => (u) => { const s = 2 * u - 1, k = 1 - s * s; return V(x * Math.sqrt(1 - 0.72 * s * s) + 0.1, -0.95 - low * k, 2.72 * s); };
  face.oval(V(1.3, -2.1, 0), [1.42, 1.12, 2.3], '#34121f', PLAIN, UP, 22);
  const upper = curve(0.62, 2.62), row = (f, n) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
  face.cord(row(upper, 13), 0.17, '#a8683f', HIDE, 26);
  const lower = (u) => { const p = curve(2.5, 2.55)(u); return p.sub(V(1.4, -1.35, 0)); };
  lip.cord(row(lower, 13), 0.31, suede, HIDE, 26);
  lip.oval(V(-0.1, -1.95, 0), [1.35, 0.55, 1.9], suede, HIDE, UP, 18);
  lip.oval(V(0.42, -1.42, 0), [1.0, 0.42, 1.2], '#e07b78', HIDE, V(-0.2, 1, 0), 16);
  lip.cord([V(-0.3, -1.03, 0), V(0.5, -0.99, 0), V(1.3, -1.2, 0)], 0.045, '#a94a52', PLAIN, 6);
  for (const s of sides) {
    face.oval(upper(0.5 + 0.27 * s).add(V(0.28, -0.26, 0)), [0.2, 0.42, 0.26], bone, PLAIN, V(0, 1, 0.12 * s), 10);
    // Where the smile ends, thread holds it up.
    const end = upper(0.5 + 0.5 * s);
    face.cord([end.clone().add(V(0.12, 0.5, -0.22 * s)), end.clone().add(V(0.2, 0.05, 0.12 * s)), end.clone().add(V(0.06, -0.42, 0.02 * s))], 0.085, umber, PLAIN, 6);

    // A felt rim round the eye, and stitches round the rim.
    const eye = V(1.99, 1.22, 1.61 * s), ring = (r, x) => (u) => eye.clone().add(V(x, r * cos(u * 6.2832), r * sin(u * 6.2832)));
    face.cord(row(ring(1.0, 0.16), 17), 0.15, '#6b3b29', HIDE, 28);
    stitch(face, ring(1.24, -0.02), 15, 0.036, '#e7b87b');

    const look = on(pupils[(s + 1) / 2]);
    for (let i = 0; i < 14; i++) { const a = i * 0.4488, c = (r, x) => V(x, 0.01 + r * cos(a), 0.265 * s + r * 0.96 * sin(a)); look.cord([c(0.3, 1.13), c(0.44, 1.02)], 0.026, i % 2 ? '#c4824a' : '#99572f', PLAIN, 1); }
    look.oval(V(1.255, 0.17, 0.33 * s), [0.05, 0.12, 0.13], '#ffffff', PLAIN, UP, 9); look.oval(V(1.24, -0.16, 0.2 * s), [0.04, 0.055, 0.06], '#ffe9c8', PLAIN, UP, 7);

    stitch(on(lids[(s + 1) / 2]), (u) => { const a = (u - 0.5) * 2.2; return V(1.13 * cos(a) * 0.98, 0.52, 1.1 * sin(a)); }, 7, 0.036, '#e7b87b');

    // Two more layers under each ear, and the button that holds them together.
    const ear = on(ears[(s + 1) / 2]), out = V(0.18, 0, s).normalize();
    ear.petal(V(-0.3, 0.05, -0.1 * s), V(-0.35, -5.0, 0.75 * s), V(0, 0, s), 1.2, 0.26, WINE, EAR);
    ear.petal(V(-0.75, 0.1, -0.25 * s), V(-2.3, -4.6, 0.7 * s), V(0, 0, s), 1.15, 0.24, TEAL, EAR);
    const mid = V(0.86, -2.35, 0.98 * s).addScaledVector(out, 0.3), side = V(s, 0, -0.18).normalize(), disc = (r, h) => (u) => mid.clone().addScaledVector(out, h).add(V(0, r * cos(u * 6.2832), 0)).addScaledVector(side, r * sin(u * 6.2832));
    ear.oval(mid, [0.6, 0.15, 0.6], clay, PLAIN, out, 18); ear.cord(row(disc(0.52, 0.1), 13), 0.1, '#c9673a', PLAIN, 20); ear.cord(row(disc(0.27, 0.14), 9), 0.04, honey, PLAIN, 12);
    for (const k of sides) ear.cord([mid.clone().addScaledVector(out, 0.17).add(V(0.15, 0.15 * k, 0)), mid.clone().addScaledVector(out, 0.17).add(V(-0.15, -0.15 * k, 0))], 0.045, THREAD, PLAIN, 1);
  }

  // The belly, a lighter hide in five panels.
  const belly = on(body), at = V(-4.95, 4.1, 0), size = [3.46, 3.85, 3.25];
  belly.oval(at, size, '#ffc98e', HIDE, UP, 28);
  for (let i = 0; i < 5; i++) {
    const h = 0.72 - i * 0.36, r = Math.sqrt(1 - h * h), line = (k) => (u) => { const a = (u - 0.5) * 2.7; return at.clone().add(V(size[0] * r * cos(a) * k, size[1] * h * k - 0.16 * cos(a), size[2] * r * sin(a) * k)); };
    belly.cord(row(line(1), 13), 0.055, '#6b3a26', PLAIN, 20); stitch(belly, line(1.012), 13, 0.05);
  }
  for (const j of all) j.finish();
  /** Dressed for the camera, or not. The jaw of the play is only a chin seen from above, this one can laugh. */
  const plain = jaw.children.find((o) => o.isMesh);
  return (show) => { plain.visible = !show; for (const j of all) j.group.visible = show; };
}
