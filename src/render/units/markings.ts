// Painted insignia: roundels, fin flashes and identification bands.
import { TAU, star } from '../common.js';
import { INK, INSIGNIA } from './palette.js';
import type { Livery, UnitName } from './spriteLayers.js';

export function roundel(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, friendly: boolean) {
  x.fillStyle = INK; x.beginPath(); x.arc(cx, cy, r + 0.9, 0, TAU); x.fill();
  x.fillStyle = friendly ? '#EFFBFF' : '#FFE6C4'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
  x.fillStyle = friendly ? '#2FB8D3' : INSIGNIA; x.beginPath(); x.arc(cx, cy, r * 0.74, 0, TAU); x.fill();
  x.fillStyle = friendly ? '#EFFBFF' : '#FFD24D'; star(x, cx, cy, r * 0.62);
}

/** Painted insignia, clipped to the sprite by the caller's source-atop composite. */
export function paintMarkings(x: CanvasRenderingContext2D, name: UnitName, w: number, h: number, livery: Livery) {
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * h;
  const friendly = livery === 'friendly';
  const main = friendly ? '#36C6DE' : INSIGNIA;
  const band = (u0: number, v0: number, u1: number, v1: number, col: string) => { x.fillStyle = col; x.fillRect(X(u0), Y(v0), X(u1) - X(u0), Y(v1) - Y(v0)); };
  if (name === 'heli') {
    band(0.855, -0.1, 1.1, 0.25, main); band(0.855, 0.25, 1.1, 0.29, INK);           // fin flash
    band(0.775, 0.1, 0.83, 0.7, INK); band(0.785, 0.1, 0.82, 0.7, main);           // tail-boom band
    roundel(x, X(0.685), Y(0.45), 3.3, friendly);
  } else if (name === 'jet') {
    band(0.78, -0.1, 1.1, 0.19, main); band(0.78, 0.19, 1.1, 0.25, INK);              // fin flash
    band(-0.1, 0.3, 0.075, 1.1, main);                                                // radome
    band(0.075, 0.3, 0.09, 1.1, INK);
    roundel(x, X(0.76), Y(0.61), 2.9, friendly);
  } else if (name === 'transport') {
    band(0.82, -0.1, 1.1, 0.16, main); band(0.82, 0.16, 1.1, 0.205, INK);            // fin flash
    band(0.82, 0.205, 1.1, 0.245, main);
    band(-0.1, 0.4, 0.035, 1.1, main);                                                // nose cap
    roundel(x, X(0.695), Y(0.655), 5, friendly);
  } else if (name === 'tank' || name === 'tank1' || name === 'tank2') {
    // short insignia flashes, not full-length pinstripes (those read as candy striping)
    band(0.42, 0.335, 0.6, 0.375, INK); band(0.43, 0.345, 0.59, 0.368, main);         // turret band
    band(0.66, 0.585, 0.82, 0.645, INK); band(0.67, 0.595, 0.81, 0.635, main);        // hull flash
    roundel(x, X(0.375), Y(0.255), 3.3, friendly);
  }
  // procedural airframes (gunship, relief jet) paint their own markings
}
