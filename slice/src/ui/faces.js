// A small face per kind, for the six seats of the belly and for the cast. Same coats as the painted cut-outs.
import { COAT } from './critters.js';

const WEARS = { floater: 'green', runner: 'green', captain: 'pink', glider: 'blue', digger: 'silver', piper: 'ice', netter: 'mint', brute: 'yellow', packer: 'orange', dragon: 'teal', hauler: 'cream', ram: 'wood' };
const LEAVES = [-62, -34, -8, 18, 44];
/** Coat colors from light to dark. Somebody unknown comes in green. */
export const coatOf = (kind) => COAT[WEARS[kind]] ?? COAT.green;
export function face(kind) {
  const [light, mid, dark] = coatOf(kind);
  return `<svg viewBox="-20 -27 40 45"><g stroke="#2a1526" stroke-width="2.4" stroke-linejoin="round">
    ${LEAVES.map((a, i) => `<path d="M0 0C-6 -5 -5 -13 0 -17C5 -13 6 -5 0 0" transform="rotate(${a}) translate(0 -9)" fill="${i % 2 ? dark : mid}"/>`).join('')}
    <circle r="14.5" fill="${mid}"/></g><ellipse cx="-4" cy="-5" rx="7" ry="5" fill="${light}" opacity=".7"/>
    <g fill="#150c18"><circle cx="-6" cy="0" r="3.3"/><circle cx="6" cy="0" r="3.3"/></g><g fill="#fffbe6"><circle cx="-7" cy="-1.3" r="1.2"/><circle cx="5" cy="-1.3" r="1.2"/></g>
    <path class="brow" d="M-11 -7L-3 -4M11 -7L3 -4" stroke="#2a1526" stroke-width="2.2" stroke-linecap="round"/><ellipse class="mouth" cy="8" rx="3.6" ry="2.6" fill="#3a0f22"/></svg>`;
}
