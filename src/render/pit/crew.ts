// The friendly crew: standing poses and the thrown ragdoll.
import { COLORS, groundAt } from '../../config.js';
import { clock } from '../common.js';
import { TAU } from '../hud/theme.js';

const INK = '#14100C', OLIVE = '#7A9466', OLIVE_D = '#5A7350', OLIVE_L = '#A2BA88', TROUSER = '#7E7556', SKIN = '#EDBE98';

const HELMET = '#6A8A60', CYAN_D = '#1C8FA6';

/**
 * Friendly crewman, feet at (0, 0), facing right, about 30 px tall at scale 1: a crisp dark
 * outline all round, light sage kit with a lit back edge (never a dark blob, even next to fire or
 * under smoke), and the friendly cyan language: helmet band, scarf and shoulder flash, so the
 * defenders can never be mistaken for enemy infantry. pose: 0 gunner (arms on the gun),
 * 1 spotter (binoculars), 2 loader (shell), 3 victory (both fists punched up in a V),
 * 4 victory (helmet off, waved high in one hand, the other fist up).
 */
export function drawCrewman(ctx: CanvasRenderingContext2D, pose: 0 | 1 | 2 | 3 | 4, dusk: number, armLift = 0) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const hx = pose === 0 ? 12 : pose === 1 ? 7 : 8, hy = pose === 0 ? -17 - armLift : pose === 1 ? -25 : -15;
  // Arms as [shoulder x, y, hand x, y]; the first of a victory pose is the far arm (behind the torso).
  const arms: ReadonlyArray<readonly [number, number, number, number]> = pose === 3
    ? [[-2, -20.5, -8.5 - armLift * 0.4, -37 - armLift * 0.6], [1.5, -20, 9 + armLift * 0.3, -38 + armLift * 0.5]]
    : pose === 4 ? [[-2, -20.5, -7.5, -36 + armLift * 0.3], [1.5, -20, 5 + armLift * 1.2, -41 - Math.abs(armLift) * 0.3]]
    : [[1, -19, hx, hy]];
  const bare = pose === 4;
  // Silhouette underlay: one dark pass a touch larger than the figure = crisp outline.
  ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-7.2, -24.6, 14.4, 25.6, 4.4); ctx.fill();
  ctx.beginPath(); ctx.arc(0.8, -26.2, 5.4, 0, TAU); ctx.fill();
  if (!bare) { ctx.beginPath(); ctx.ellipse(0, -28.6, 7.9, 5.6, 0, Math.PI, TAU); ctx.fill(); }
  ctx.lineWidth = 6.6; ctx.beginPath();
  for (const [sx, sy, ex, ey] of arms) { ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); }
  ctx.stroke();
  const arm = (sx: number, sy: number, ex: number, ey: number, fist: number) => {
    ctx.strokeStyle = OLIVE; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = OLIVE_L; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, sy - 1.3); ctx.lineTo(ex - 0.5, ey - 1.3); ctx.stroke();
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(ex, ey, fist, 0, TAU); ctx.fill();
  };
  if (arms.length > 1) { const [sx, sy, ex, ey] = arms[0]!; arm(sx, sy, ex, ey, 2.4); }
  // Legs + torso
  ctx.fillStyle = TROUSER; ctx.fillRect(-4.6, -11, 4, 11); ctx.fillRect(0.8, -11, 4, 11);
  ctx.fillStyle = '#4A4430'; ctx.fillRect(-4.6, -2.2, 4, 2.2); ctx.fillRect(0.8, -2.2, 4, 2.2); // boots
  ctx.fillStyle = OLIVE; ctx.beginPath(); ctx.roundRect(-5.6, -23.2, 11.2, 13.8, 3.2); ctx.fill();
  ctx.fillStyle = OLIVE_D; ctx.fillRect(-1.4, -22, 6.2, 12);                        // shaded front
  ctx.fillStyle = OLIVE_L; ctx.fillRect(-5, -22.4, 1.6, 11.6);                       // lit back edge
  ctx.fillStyle = '#3A3020'; ctx.fillRect(-5.4, -12.8, 10.8, 1.9);                   // belt
  ctx.fillStyle = '#8A7448'; ctx.fillRect(-7.6, -21.5, 2.8, 8);                       // pack strap / canteen
  // Cyan scarf and shoulder flash (friendly accent)
  ctx.fillStyle = COLORS.friendly;
  ctx.beginPath(); ctx.moveTo(-3.8, -23.8); ctx.lineTo(4.2, -23.8); ctx.lineTo(1.8, -20.4); ctx.lineTo(-1.4, -20.8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-3.2, -22.4); ctx.lineTo(-7.4, -19 + Math.sin(clock * 9) * 0.9); ctx.lineTo(-4.4, -21.2); ctx.closePath(); ctx.fill();
  ctx.fillRect(-5.3, -19.6, 2.2, 2.4);
  // Near arm, hand (and what it holds)
  { const [sx, sy, ex, ey] = arms[arms.length - 1]!; arm(sx, sy, ex, ey, pose >= 3 ? 2.4 : 1.9); }
  if (pose === 1) { ctx.fillStyle = '#1C2228'; ctx.fillRect(hx - 1, hy - 2.4, 4.6, 3); ctx.fillStyle = 'rgba(170,236,255,0.9)'; ctx.fillRect(hx + 2.8, hy - 2, 1, 2); }
  if (pose === 2) { ctx.fillStyle = '#6A6878'; ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(hx - 2, hy - 6, 4, 8, 1.6); ctx.fill(); ctx.stroke(); ctx.fillStyle = COLORS.mortar; ctx.fillRect(hx - 2, hy - 2, 4, 1.2); }
  // Head + helmet with a broad cyan band and a rim light (or bare-headed, the helmet waved overhead)
  ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(1, -26, 3.8, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1C1612'; ctx.fillRect(2.6, -27, 1.4, 1.4);
  if (bare) {
    ctx.fillStyle = '#4A3222'; ctx.beginPath(); ctx.ellipse(0.4, -27.8, 4.3, 2.8, 0, Math.PI * 0.95, TAU + 0.1); ctx.fill();
    const [, , ex, ey] = arms[1]!;
    ctx.save(); ctx.translate(ex + 0.5, ey - 3.6); ctx.rotate(-0.35 + armLift * 0.12);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, 0, 8.2, 5.8, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(-8.4, -0.6, 16.8, 3.2);
    ctx.fillStyle = HELMET; ctx.beginPath(); ctx.ellipse(0, 0, 6.8, 4.7, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(-7, -0.3, 14, 1.9);
    ctx.fillStyle = COLORS.friendly; ctx.fillRect(-6.2, -2, 12.4, 2.1);
    ctx.restore();
  } else {
    ctx.fillStyle = HELMET; ctx.beginPath(); ctx.ellipse(0, -28.4, 6.6, 4.6, 0, Math.PI, TAU); ctx.fill();
    ctx.fillRect(-6.8, -28.7, 13.8, 1.9);
    ctx.fillStyle = COLORS.friendly; ctx.fillRect(-6, -30.3, 12, 2);
    ctx.fillStyle = CYAN_D; ctx.fillRect(-6, -28.6, 12, 0.6);
    ctx.strokeStyle = dusk > 0.45 ? 'rgba(255,210,150,0.85)' : 'rgba(244,250,226,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(-0.4, -28.6, 4.6, Math.PI * 1.12, Math.PI * 1.62); ctx.stroke();
  }
  ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
}

/**
 * A crewman thrown by the blast (defeat): a full-colour ragdoll in an ink outline (olive kit, cyan
 * scarf and helmet band: unmistakably one of ours, even in the middle of the enemy rush), limbs
 * flung by `flail`. Lying down (`down`), the helmet has been knocked off beside him.
 */
export function drawRagdoll(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, flail: number, scale: number, down: boolean) {
  const limbs: ReadonlyArray<readonly [number, number, number, number, string]> = [
    [-1.5, 5, -4.5 - flail * 2, 13.5, TROUSER], [1.5, 5, 5 + flail, 13, TROUSER],
    [0, -3, -8 + flail, -7.5 - flail * 3, OLIVE], [0, -3, 8, -1 + flail * 3.5, OLIVE]
  ];
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // a soft friendly-cyan rim round the whole figure (enemy infantry carry a red one), then the ink outline;
  // soft, because a full-strength rim made the thrown crew look like stickers
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * 0.5;
  ctx.strokeStyle = COLORS.friendly; ctx.lineWidth = 7.2;
  ctx.beginPath(); for (const [u0, v0, u1, v1] of limbs) { ctx.moveTo(u0, v0); ctx.lineTo(u1, v1); } ctx.stroke();
  ctx.fillStyle = COLORS.friendly;
  ctx.beginPath(); ctx.roundRect(-6.4, -7.7, 12.8, 15.8, 4); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -9.6, 6, 0, TAU); ctx.fill();
  if (!down) { ctx.beginPath(); ctx.ellipse(0, -11.6, 8.4, 6.2, 0, Math.PI, TAU); ctx.fill(); }
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
  ctx.beginPath(); for (const [u0, v0, u1, v1] of limbs) { ctx.moveTo(u0, v0); ctx.lineTo(u1, v1); } ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(-5.3, -6.6, 10.6, 13.6, 3.2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -9.6, 4.9, 0, TAU); ctx.fill();
  if (!down) { ctx.beginPath(); ctx.ellipse(0, -11.6, 7.3, 5.2, 0, Math.PI, TAU); ctx.fill(); }
  ctx.lineWidth = 3;
  for (const [u0, v0, u1, v1, col] of limbs) { ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(u0, v0); ctx.lineTo(u1, v1); ctx.stroke(); }
  ctx.fillStyle = SKIN; for (const [, , u1, v1, col] of limbs) if (col === OLIVE) { ctx.beginPath(); ctx.arc(u1, v1, 1.7, 0, TAU); ctx.fill(); }
  ctx.fillStyle = OLIVE; ctx.beginPath(); ctx.roundRect(-4, -5.2, 8, 11, 2.4); ctx.fill();
  ctx.fillStyle = OLIVE_D; ctx.fillRect(-0.4, -4.6, 3.8, 10);
  ctx.fillStyle = OLIVE_L; ctx.fillRect(-3.6, -4.6, 1.2, 9);
  ctx.fillStyle = COLORS.friendly; ctx.fillRect(-3.4, -5.8, 6.8, 2.2);
  ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(0, -9.6, 3.5, 0, TAU); ctx.fill();
  if (!down) {
    ctx.fillStyle = HELMET; ctx.beginPath(); ctx.ellipse(0, -11.4, 6, 4.2, 0, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = COLORS.friendly; ctx.fillRect(-5.4, -12.9, 10.8, 1.9);
  } else { ctx.fillStyle = '#4A3222'; ctx.beginPath(); ctx.ellipse(0, -10.8, 3.8, 2.4, 0, Math.PI, TAU); ctx.fill(); }
  ctx.restore();
  if (down) {
    // the helmet, knocked off and lying on the sand beyond his head
    const c = Math.cos(rot), sn = Math.sin(rot), hx = x - (-16) * sn * scale, gy = groundAt(hx) - 1;
    ctx.save(); ctx.translate(hx, gy); ctx.rotate(Math.atan2(groundAt(hx + 4) - groundAt(hx - 4), 8) + 0.25 * Math.sign(c || 1));
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, 0, 7.4, 5.4, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(-7.6, -0.4, 15.2, 2.2);
    ctx.fillStyle = HELMET; ctx.beginPath(); ctx.ellipse(0, -0.2, 6, 4.2, 0, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = COLORS.friendly; ctx.fillRect(-5.2, -2.1, 10.4, 1.9);
    ctx.restore();
  }
}
