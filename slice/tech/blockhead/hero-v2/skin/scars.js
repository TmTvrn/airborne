// His history, scar by scar, in the space of the part it is on. Nothing is strewn at random.
// cut: a healed slash with raised lips; scrape: a bundle of fine lines; dent; chip; print: a fingerprint; scuff.
import * as T from 'three';
import { NODES } from './fields.js';
const KIND = { cut: 0, scrape: 1, dent: 2, chip: 3, print: 4, scuff: 5 };
const RAD = Math.PI / 180, E = [1, 0.91, 0.98];
export const onHead = (lon, lat, off = 0) => { const c = Math.cos(lat * RAD); return [Math.sin(lon * RAD) * c * (E[0] + off), Math.sin(lat * RAD) * (E[1] + off), Math.cos(lon * RAD) * c * (E[2] + off)]; };
let n = 0;
export function scar(kind, node, a, b, w, power = 1, m) {
  b ??= [a[0] + 0.0001, a[1] + 0.02, a[2]];
  m ??= a.map((v, i) => (v + b[i]) / 2);
  return { kind: KIND[kind], node: NODES.indexOf(node), a, b, m, w, power, seed: ((n++ * 7.31) % 50) + 1 };
}
// A stroke over the head from one place to another by degrees, bowed by `bow` degrees.
export function headScar(kind, [lonA, latA], [lonB, latB], w, power = 1, bow = 0, off = 0.03) {
  const mid = [(lonA + lonB) / 2 + bow * 0.6, (latA + latB) / 2 + bow];
  return scar(kind, 'head', onHead(lonA, latA, off), onHead(lonB, latB, off), w, power, onHead(...mid, off));
}
