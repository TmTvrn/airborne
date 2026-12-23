// Tank hull variants, painted over the one tank sprite.
import { type Sprite, assets } from '../../assets.js';
import { TAU } from '../common.js';
import { INK } from './palette.js';
import { type Src, cachedSrc, procSrc } from './spriteLayers.js';
import type { TankVariant } from './tanks.js';

type Frac = (u: number) => number;
const ink = (x: CanvasRenderingContext2D, width: number) => { x.strokeStyle = INK; x.lineWidth = width; x.stroke(); };

/** Armoured side skirts hide the tops of the road wheels. */
function paintSkirts(x: CanvasRenderingContext2D, X: Frac, Y: Frac, w: number, h: number) {
  const skirt = () => { x.beginPath(); x.moveTo(X(0.1), Y(0.705)); x.lineTo(X(0.92), Y(0.705)); x.lineTo(X(0.9), Y(0.845)); x.lineTo(X(0.13), Y(0.845)); x.closePath(); };
  skirt(); x.fillStyle = '#7A7046'; x.fill();
  x.save(); x.clip();
  x.fillStyle = '#5F5636'; x.fillRect(X(0.1), Y(0.79), w, h * 0.06);
  x.fillStyle = '#A9603F'; x.beginPath(); x.ellipse(X(0.42), Y(0.74), 6, 2.4, 0, 0, TAU); x.ellipse(X(0.74), Y(0.77), 4, 2, 0, 0, TAU); x.fill();
  x.restore();
  skirt(); ink(x, 1);
  x.beginPath(); for (const u of [0.31, 0.51, 0.71]) { x.moveTo(X(u), Y(0.71)); x.lineTo(X(u), Y(0.84)); } ink(x, 0.6);
  x.fillStyle = '#2A241B'; for (let u = 0.15; u < 0.9; u += 0.1) x.fillRect(X(u), Y(0.73), 0.9, 0.9);
}

/** A stowage bustle (basket rack) on the turret rear. */
function paintBustle(x: CanvasRenderingContext2D, X: Frac, Y: Frac, w: number, h: number) {
  x.beginPath(); x.roundRect(X(0.74), Y(0.17), w * 0.15, h * 0.18, 1); x.fillStyle = '#5E5438'; x.fill(); ink(x, 1);
  x.beginPath(); for (const u of [0.78, 0.82, 0.86]) { x.moveTo(X(u), Y(0.18)); x.lineTo(X(u), Y(0.34)); } x.moveTo(X(0.745), Y(0.255)); x.lineTo(X(0.885), Y(0.255)); ink(x, 0.5);
  x.fillStyle = '#8C7A50'; x.beginPath(); x.roundRect(X(0.76), Y(0.12), w * 0.08, h * 0.07, 1); x.fill(); ink(x, 0.6);
}

/** A rounded cast turret over the boxy one, with its cupola ring and mantlet collar. */
function paintCastTurret(x: CanvasRenderingContext2D, X: Frac, Y: Frac, w: number, h: number) {
  const dome = () => {
    x.beginPath(); x.moveTo(X(0.26), Y(0.39)); x.bezierCurveTo(X(0.26), Y(0.1), X(0.36), Y(0.05), X(0.5), Y(0.05));
    x.bezierCurveTo(X(0.64), Y(0.05), X(0.74), Y(0.12), X(0.76), Y(0.39)); x.closePath();
  };
  dome(); x.fillStyle = '#C7A06A'; x.fill();
  x.save(); dome(); x.clip();
  x.fillStyle = '#A65E3E'; x.beginPath(); x.ellipse(X(0.58), Y(0.16), 6.4, 3.4, -0.3, 0, TAU); x.ellipse(X(0.33), Y(0.33), 3.6, 2.4, 0, 0, TAU); x.fill();
  x.fillStyle = 'rgba(255,240,200,0.35)'; x.beginPath(); x.ellipse(X(0.42), Y(0.12), 7, 1.6, -0.1, 0, TAU); x.fill();
  x.fillStyle = 'rgba(40,24,12,0.28)'; x.fillRect(X(0.26), Y(0.31), w * 0.5, h * 0.08);
  x.restore();
  dome(); ink(x, 1.1);
  x.beginPath(); x.roundRect(X(0.4), Y(0.0), w * 0.09, h * 0.08, 1.2); x.fillStyle = '#B08A58'; x.fill(); ink(x, 0.8);
  x.beginPath(); x.ellipse(X(0.25), Y(0.24), 3, 4.4, 0, 0, TAU); x.fillStyle = '#8D7556'; x.fill(); ink(x, 0.9);
}

function paintJerryCans(x: CanvasRenderingContext2D, X: Frac, Y: Frac, w: number, h: number) {
  for (const u of [0.85, 0.905]) { x.beginPath(); x.roundRect(X(u), Y(0.27), w * 0.048, h * 0.14, 0.8); x.fillStyle = '#5C6A3A'; x.fill(); ink(x, 0.7); }
}

/**
 * Hull variants painted over the tank sprite once: 1 = side skirts and a stowage bustle;
 * 2 = a cast turret and jerry cans on the rear deck.
 */
function paintTankVariant(x: CanvasRenderingContext2D, s: Sprite, v: 1 | 2) {
  const { w, h } = s;
  const X = (u: number) => (u - 0.5) * w, Y = (q: number) => (q - 0.5) * h;
  x.drawImage(s.img, -w / 2, -h / 2, w, h);
  if (v === 1) { paintSkirts(x, X, Y, w, h); paintBustle(x, X, Y, w, h); }
  else { paintCastTurret(x, X, Y, w, h); paintJerryCans(x, X, Y, w, h); }
}

export function tankSrc(v: TankVariant): Src | null {
  const s = assets.sprites.tank;
  if (!s) return null;
  if (v === 0) return s;
  const name = v === 1 ? 'tank1' : 'tank2';
  return cachedSrc(name) ?? procSrc(name, s.w, s.h, x => paintTankVariant(x, s, v));
}
