// Parachute canopies for troopers, officers, commandos and tanks, baked once per size and opening step.
import { TAU } from '../common.js';
import { atlasSprite, bakeAtlasSprite, drawAtlasSpriteRotated } from './atlas.js';
import { INK, INSIGNIA } from './palette.js';

export type CanopyKind = 'trooper' | 'officer' | 'commando' | 'cargo';
interface CanopyColors { cloth: string; panel: string; shade: string; index: number; }
const COLOURS: Record<CanopyKind, CanopyColors> = {
  trooper: { cloth: '#F4EEE2', panel: INSIGNIA, shade: '#D9CFBD', index: 0 },
  officer: { cloth: '#C2342A', panel: '#FFD24D', shade: '#8E2219', index: 1 },
  commando: { cloth: '#2C2F36', panel: INSIGNIA, shade: '#1B1D22', index: 2 },
  cargo: { cloth: '#7C6B45', panel: INSIGNIA, shade: '#5C4F33', index: 3 }
};
const OPEN_STEPS = 8;
const SHROUDS = [-0.94, -0.48, 0, 0.48, 0.94] as const, SEAMS = [-0.5, 0, 0.5] as const;
const ONE_GORE = [0] as const, TWO_GORES = [-0.5, 0.5] as const;

/** Draws a canopy whose load hangs at (x, y): `wide` is its open half width, `lines` the rigging length. */
export function drawCanopy(ctx: CanvasRenderingContext2D, kind: CanopyKind, x: number, y: number, open: number, wide: number, lines: number, swing: number) {
  const step = Math.round(open * OPEN_STEPS), q = step / OPEN_STEPS;
  const r = wide * (0.25 + 0.75 * q), hh = r * 0.62 * (0.6 + 0.4 * q);
  // (negative keys: the atlas is shared with the soldiers)
  const key = -1 - (((Math.round(wide * 4) * 512 + Math.round(lines * 4)) * (OPEN_STEPS + 1) + step) * 4 + COLOURS[kind].index);
  const sprite = atlasSprite(key)
    ?? bakeAtlasSprite(key, -r - 3, -lines - hh * 1.3 - 3, r + 3, 3, c => paintCanopy(c, kind, r, hh, lines));
  drawAtlasSpriteRotated(ctx, sprite, x, y, swing);
}

function domePath(ctx: CanvasRenderingContext2D, r: number, hh: number) {
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0);
  const scallops = 6, step = (r * 2) / scallops;
  for (let i = 0; i < scallops; i++) { const x0 = r - i * step, x1 = x0 - step; ctx.quadraticCurveTo((x0 + x1) * 0.5, -hh * 0.2, x1, 0); }
  ctx.closePath();
}

function paintCanopy(ctx: CanvasRenderingContext2D, kind: CanopyKind, r: number, hh: number, lines: number) {
  const { cloth, panel, shade } = COLOURS[kind], big = kind === 'cargo';
  // rigging: dark, clearly drawn shroud lines
  ctx.strokeStyle = 'rgba(26,18,14,0.85)'; ctx.lineWidth = big ? 1.1 : 0.95;
  ctx.beginPath();
  for (const f of SHROUDS) { ctx.moveTo(r * f, -lines - (Math.abs(f) < 0.1 ? hh * 0.12 : 0)); ctx.lineTo(0, 0); }
  ctx.stroke();
  ctx.translate(0, -lines);
  domePath(ctx, r, hh);
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = big ? 2.4 : 2; ctx.stroke();
  ctx.fillStyle = cloth; ctx.fill();
  ctx.save(); domePath(ctx, r, hh); ctx.clip();
  // underside shade, then bold hostile gores
  ctx.fillStyle = shade; ctx.fillRect(-r, -hh * 0.32, r * 2, hh);
  ctx.fillStyle = panel;
  for (const c of kind === 'officer' ? ONE_GORE : TWO_GORES) {
    const cx = r * c, gw = r * (kind === 'officer' ? 0.27 : 0.2);
    ctx.beginPath(); ctx.moveTo(cx - gw, 0); ctx.bezierCurveTo(cx - gw * 0.9, -hh * 1.1, cx + gw * 0.9, -hh * 1.1, cx + gw, 0); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.beginPath(); ctx.ellipse(-r * 0.28, -hh * 0.78, r * 0.36, hh * 0.16, -0.2, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(18,10,8,0.55)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); for (const f of SEAMS) { ctx.moveTo(r * f, 0); ctx.quadraticCurveTo(r * f * 0.9, -hh * 0.8, r * f * 0.5, -hh * 1.02); } ctx.stroke();
}
