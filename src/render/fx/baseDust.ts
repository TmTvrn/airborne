// The ragged bank of kicked-up earth across the foot of a grounded blast.
import { groundAt } from '../../config.js';
import { lerp, smoothstep } from '../../collision.js';
import { BEDROCK_Y, TAU } from '../common.js';
import { easeOut, rnd, type Blast } from './blast.js';
import { bDust } from './queues.js';

/** Every point sits on the terrain under it (the knoll slopes), a couple of px into the ground. */
const footY = (px: number, y0: number) => Math.min(BEDROCK_Y - 2, Math.max(y0, groundAt(px)) + 3);
/** The bank of heaved-up earth: uneven billows rising to the middle, ragged at both ends, its crest lit. */
function heapInto(body: Path2D, lit: Path2D, x: number, y0: number, spread: number, m: number) {
  const X = (j: number) => x - spread + (j / m) * spread * 2, Xm = (j: number) => x - spread + ((j + 0.5) / m) * spread * 2;
  const G = (px: number) => footY(px, y0);
  body.moveTo(x - spread, G(x - spread));
  for (let j = 0; j <= m; j++) body.quadraticCurveTo(X(j), G(X(j)) - bankH[j]! * 1.25, Xm(j), G(Xm(j)) - bankH[j]! * 0.75);
  body.lineTo(x + spread, G(x + spread));
  for (let j = m; j >= 0; j--) body.lineTo(X(j), G(X(j)));
  body.closePath();
  lit.moveTo(X(1), G(X(1)) - bankH[1]! * 0.5);
  for (let j = 1; j < m; j++) lit.quadraticCurveTo(X(j), G(X(j)) - bankH[j]! * 1.25 + 1.2, Xm(j), G(Xm(j)) - bankH[j]! * 0.75 + 1.2);
  for (let j = m - 1; j >= 1; j--) lit.lineTo(X(j), G(X(j)) - bankH[j]! * 0.55);
  lit.closePath();
}

const bankH: number[] = [];
/** Earth colours of this frame's ground (day sand -> dusk umber), set by drawExplosions. */
const bankCol = { body: 'rgb(150,108,66)', lit: 'rgb(206,162,106)', fire: 'rgb(226,150,84)' };
export function setBankColours(dusk: number) {
  const mix = (a: readonly number[], b: readonly number[]) => `rgb(${Math.round(lerp(a[0]!, b[0]!, dusk))},${Math.round(lerp(a[1]!, b[1]!, dusk))},${Math.round(lerp(a[2]!, b[2]!, dusk))})`;
  bankCol.body = mix([150, 108, 66], [104, 62, 52]); bankCol.lit = mix([210, 166, 110], [158, 100, 82]); bankCol.fire = mix([236, 160, 92], [214, 120, 80]);
}
/**
 * Ragged, dust-fanned base of a grounded blast: an opaque lumpy bank of kicked-up earth along the
 * ground across the foot of the fireballs (drawn over them), its top a row of uneven billows with
 * a lit crest and a few clods spraying off it, so a blast never sits on a ruler-flat edge. It
 * heaves up with the blast and settles back as it ends.
 */
export function baseDust(b: Blast, x: number, y0: number, width: number, n: number) {
  const { k } = b;
  if (k > 0.96) return;
  const R = b.e.radius, ease = easeOut(k), settle = 1 - smoothstep(0.55, 0.96, k);
  const spread = R * width * (0.45 + 0.55 * ease), H = R * 0.3 * (0.55 + 0.45 * ease) * settle;
  if (H < 1.5) return;
  const body = bDust.path(bankCol.body, 1), lit = bDust.path(k < 0.35 ? bankCol.fire : bankCol.lit, 0.95), m = n * 2 + 1;
  bankH.length = 0;
  for (let j = 0; j <= m; j++) bankH.push(H * Math.sin(Math.PI * (j / m)) ** 0.6 * (0.35 + 0.9 * rnd(b, j + 300)));
  heapInto(body, lit, x, y0, spread, m);
  // clods spraying off the crest
  for (let j = 0; j < n; j++) {
    const u = (rnd(b, j + 340) - 0.5) * 1.6, cx = x + u * spread, cy = footY(cx, y0) - H * (1.1 + 1.4 * rnd(b, j + 350) * ease) - R * 0.25 * k;
    const cr = R * (0.018 + 0.014 * rnd(b, j + 360)) * settle;
    if (cr > 0.6) { body.moveTo(cx + cr, cy); body.arc(cx, cy, cr, 0, TAU); }
  }
}
