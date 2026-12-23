// Tank hull variants and the snapped parachute of a falling tank.
import { type Sprite, assets } from '../../assets.js';
import { clamp, smoothstep } from '../../collision.js';
import type { Tank } from '../../types.js';
import { TAU, clock } from '../common.js';
import { INK, INSIGNIA, still } from './palette.js';
import { type Src, cachedSrc, procSrc } from './spriteLayers.js';

/**
 * Hull variants painted over the tank sprite once: 1 = side skirts over the road wheels and a
 * stowage bustle on the turret rear; 2 = a rounded cast turret and jerry cans on the rear deck.
 */
function paintTankVariant(x: CanvasRenderingContext2D, s: Sprite, v: number) {
  const w = s.w, h = s.h;
  const X = (u: number) => (u - 0.5) * w, Y = (q: number) => (q - 0.5) * h;
  x.drawImage(s.img, -w / 2, -h / 2, w, h);
  const ink = (lw = 0.9) => { x.strokeStyle = INK; x.lineWidth = lw; x.stroke(); };
  if (v === 1) {
    // armoured side skirts hide the tops of the road wheels
    x.beginPath(); x.moveTo(X(0.1), Y(0.705)); x.lineTo(X(0.92), Y(0.705)); x.lineTo(X(0.9), Y(0.845)); x.lineTo(X(0.13), Y(0.845)); x.closePath();
    x.fillStyle = '#7A7046'; x.fill();
    x.save(); x.clip();
    x.fillStyle = '#5F5636'; x.fillRect(X(0.1), Y(0.79), w, h * 0.06);
    x.fillStyle = '#A9603F'; x.beginPath(); x.ellipse(X(0.42), Y(0.74), 6, 2.4, 0, 0, TAU); x.ellipse(X(0.74), Y(0.77), 4, 2, 0, 0, TAU); x.fill();
    x.restore();
    x.beginPath(); x.moveTo(X(0.1), Y(0.705)); x.lineTo(X(0.92), Y(0.705)); x.lineTo(X(0.9), Y(0.845)); x.lineTo(X(0.13), Y(0.845)); x.closePath(); ink(1);
    x.beginPath(); for (const u of [0.31, 0.51, 0.71]) { x.moveTo(X(u), Y(0.71)); x.lineTo(X(u), Y(0.84)); } ink(0.6);
    x.fillStyle = '#2A241B'; for (let u = 0.15; u < 0.9; u += 0.1) x.fillRect(X(u), Y(0.73), 0.9, 0.9);
    // stowage bustle (a basket rack) on the turret rear
    x.beginPath(); x.roundRect(X(0.74), Y(0.17), w * 0.15, h * 0.18, 1); x.fillStyle = '#5E5438'; x.fill(); ink(1);
    x.beginPath(); for (const u of [0.78, 0.82, 0.86]) { x.moveTo(X(u), Y(0.18)); x.lineTo(X(u), Y(0.34)); } x.moveTo(X(0.745), Y(0.255)); x.lineTo(X(0.885), Y(0.255)); ink(0.5);
    x.fillStyle = '#8C7A50'; x.beginPath(); x.roundRect(X(0.76), Y(0.12), w * 0.08, h * 0.07, 1); x.fill(); ink(0.6);
  } else if (v === 2) {
    // rounded cast turret over the boxy one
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
    dome(); ink(1.1);
    // cupola ring and mantlet collar
    x.beginPath(); x.roundRect(X(0.4), Y(0.0), w * 0.09, h * 0.08, 1.2); x.fillStyle = '#B08A58'; x.fill(); ink(0.8);
    x.beginPath(); x.ellipse(X(0.25), Y(0.24), 3, 4.4, 0, 0, TAU); x.fillStyle = '#8D7556'; x.fill(); ink(0.9);
    // jerry cans on the rear deck
    for (const u of [0.85, 0.905]) { x.beginPath(); x.roundRect(X(u), Y(0.27), w * 0.048, h * 0.14, 0.8); x.fillStyle = '#5C6A3A'; x.fill(); ink(0.7); }
  }
}

export function tankSrc(v: number): Src | null {
  const s = assets.sprites.tank;
  if (!s) return null;
  if (v === 0) return s;
  const name = v === 1 ? 'tank1' : 'tank2';
  return cachedSrc(name) ?? procSrc(name, s.w, s.h, x => paintTankVariant(x, s, v));
}

/**
 * A tank whose chute was shot away: the torn, collapsed canopy flutters away above it (lagging further
 * behind the faster it drops), its snapped risers whip from the lift points, and speed streaks trail the hull.
 * (x, y) is the hull's lift point.
 */
export function drawSnappedChute(ctx: CanvasRenderingContext2D, t: Tank, x: number, y: number) {
  const d = Math.max(0, t.y - t.fallStartY), fade = 1 - smoothstep(170, 300, d);
  const fl = still() ? 0 : clock * 9 + t.id;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // speed streaks above the hull (it is falling free)
  const len = clamp(12 + Math.abs(t.vy) * 0.09, 12, 42);
  // (each streak tapers: bright and thick at the hull, thin and faint at its tail)
  for (let seg = 0; seg < 3; seg++) {
    ctx.beginPath();
    for (const [dx, k] of [[-22, 0.8], [-9, 1], [7, 0.9], [20, 0.7]] as const) {
      const ox = x + dx, oy = y - 6 - (dx === -9 || dx === 7 ? 4 : 0);
      ctx.moveTo(ox, oy - len * k * seg / 3); ctx.lineTo(ox, oy - len * k * (seg + 1) / 3);
    }
    ctx.strokeStyle = `rgba(40,20,12,${0.3 - seg * 0.09})`; ctx.lineWidth = 3.4 - seg * 0.8; ctx.stroke();
    ctx.strokeStyle = `rgba(255,248,232,${0.85 - seg * 0.27})`; ctx.lineWidth = 1.7 - seg * 0.45; ctx.stroke();
  }
  // snapped riser stubs whipping on the hull's lift points
  ctx.beginPath();
  for (const s of [-1, 1] as const) {
    const w = Math.sin(fl * 1.3 + s) * 3;
    ctx.moveTo(x + s * 9, y + 2); ctx.quadraticCurveTo(x + s * 11 + w, y - 5, x + s * 8 - w, y - 11);
  }
  ctx.strokeStyle = 'rgba(26,18,14,0.9)'; ctx.lineWidth = 1.3; ctx.stroke();
  if (fade > 0.02) {
    // the cut canopy tumbling free above the hull: the same olive cargo chute (so it reads as the tank's own
    // chute), ripped open on one side, its severed rigging trailing loose below it
    const cy = y - 50 - Math.min(48, d * 0.3), cx = x + 6 + Math.min(18, d * 0.08), rot = 0.42 + Math.sin(fl * 0.6) * 0.16;
    ctx.globalAlpha = fade;
    ctx.translate(cx, cy); ctx.rotate(rot);
    const r = 19, hh = 11, wv = (k: number) => Math.sin(fl + k) * 2.2;
    // loose rigging: from the hem toward where the load hung, snapped short and whipping
    ctx.beginPath();
    for (const f of [-0.95, -0.45, 0.05, 0.55, 0.95]) {
      const ex = f * 5 + wv(f * 4) * 1.5, ey = 15 + (1 - Math.abs(f)) * 5;
      ctx.moveTo(r * f, 0); ctx.quadraticCurveTo(r * f * 0.6 + wv(f * 4 + 1), ey * 0.5, ex, ey);
    }
    ctx.strokeStyle = 'rgba(26,18,14,0.85)'; ctx.lineWidth = 1; ctx.stroke();
    const dome = () => {
      ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0);
      // scalloped hem, with a ragged rip torn up into the right side
      ctx.quadraticCurveTo(r * 0.85, -hh * 0.2, r * 0.66, 0);
      ctx.lineTo(r * 0.55, -hh * 0.55 + wv(2) * 0.3); ctx.lineTo(r * 0.42, -hh * 0.2); ctx.lineTo(r * 0.3, -hh * 0.75); ctx.lineTo(r * 0.2, 0);
      for (let k = 0; k < 4; k++) { const x0 = r * 0.2 - k * r * 0.3, x1 = x0 - r * 0.3; ctx.quadraticCurveTo((x0 + x1) / 2, -hh * 0.2, Math.max(-r, x1), 0); }
      ctx.closePath();
    };
    dome(); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2.3; ctx.stroke();
    ctx.fillStyle = '#7C6B45'; ctx.fill();
    ctx.save(); dome(); ctx.clip();
    ctx.fillStyle = '#5C4F33'; ctx.fillRect(-r, -hh * 0.32, r * 2, hh);
    ctx.fillStyle = INSIGNIA;
    for (const c of [-0.5, 0.5]) { const gx = r * c, gw = r * 0.2; ctx.beginPath(); ctx.moveTo(gx - gw, 0); ctx.bezierCurveTo(gx - gw * 0.9, -hh * 1.1, gx + gw * 0.9, -hh * 1.1, gx + gw, 0); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.ellipse(-r * 0.28, -hh * 0.78, r * 0.36, hh * 0.16, -0.2, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
