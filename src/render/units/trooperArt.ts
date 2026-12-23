// Paints one soldier frame: rim light and ink silhouette, then legs, torso, weapons and head. Figures are
// Metal Slug proportioned (a big helmeted head, a chunky rifle); banzai chargers bare their heads under a
// red headband and carry a fixed bayonet.
import { COLORS } from '../../config.js';
import { TAU, getPuff } from '../common.js';
import { DANGER, INSIGNIA } from './palette.js';
import type { TrooperPalette } from './trooperLook.js';
import { HEAD_R, HEAD_X, HEAD_Y, HELM_R, HELM_Y, type Pose } from './trooperPose.js';

export interface Figure {
  readonly pose: Pose;
  readonly palette: TrooperPalette;
  readonly lane: number;
  readonly officer: boolean;
  readonly commando: boolean;
  readonly banzai: boolean;
  /** Banzai charger on his feet: bare head and headband. */
  readonly bare: boolean;
  /** Commando planting his satchel charge. */
  readonly planting: boolean;
  /** Blink phases of the commando's satchel lamp and of the charge. */
  readonly lampOn: boolean;
  readonly chargeLit: boolean;
}

/** The soldier's outer silhouette, grown by `grow` (local units), filled flat: used for the rim light and the ink outline. */
function paintSilhouette(ctx: CanvasRenderingContext2D, f: Figure, col: string, grow: number) {
  const P = f.pose;
  ctx.fillStyle = col; ctx.strokeStyle = col;
  ctx.beginPath();
  ctx.roundRect(-3.1, -5.6, 6.2, 8.2, 1.8);
  ctx.roundRect(1.8, -5.2, 3.8, 6.4, 1.2);
  ctx.moveTo(HEAD_X + HEAD_R, HEAD_Y); ctx.arc(HEAD_X, HEAD_Y, HEAD_R, 0, TAU);
  if (f.bare) { ctx.moveTo(HEAD_X + HEAD_R + 0.3, HEAD_Y - 0.6); ctx.arc(HEAD_X, HEAD_Y - 0.6, HEAD_R + 0.3, 0, Math.PI, true); ctx.closePath(); }
  else { ctx.moveTo(HELM_R, HELM_Y); ctx.arc(0, HELM_Y, HELM_R, 0, Math.PI, true); ctx.closePath(); }
  if (f.planting) ctx.rect(-8.2, -3.8, 5.2, 4.2);
  ctx.moveTo(P.lx1 + 1.6, 8.8); ctx.ellipse(P.lx1 - 0.8, 8.8, 2.5, 1.5, 0, 0, TAU);
  ctx.moveTo(P.lx2 + 1.6, 8.8); ctx.ellipse(P.lx2 - 0.8, 8.8, 2.5, 1.5, 0, 0, TAU);
  ctx.fill(); ctx.lineWidth = grow * 2; ctx.stroke();
  legsPath(ctx, P);
  ctx.lineWidth = 2.6 + grow * 2; ctx.stroke();
  ctx.beginPath();
  const A = P.arms;
  for (let i = 0; i + 3 < A.length; i += 4) { ctx.moveTo(A[i]!, A[i + 1]!); ctx.lineTo(A[i + 2]!, A[i + 3]!); }
  ctx.lineWidth = 1.9 + grow * 2; ctx.stroke();
  if (P.rifle) { ctx.beginPath(); ctx.moveTo(P.rifle[0]!, P.rifle[1]!); ctx.lineTo(P.rifle[4]!, P.rifle[5]!); ctx.lineWidth = 2.3 + grow * 2; ctx.stroke(); }
}

function legsPath(ctx: CanvasRenderingContext2D, P: Pose) {
  ctx.beginPath(); ctx.moveTo(-0.8, 1.8); ctx.lineTo(P.lx1, 8.2); ctx.moveTo(0.8, 1.8); ctx.lineTo(P.lx2, 8.2);
}

function paintLegs(ctx: CanvasRenderingContext2D, f: Figure) {
  const P = f.pose;
  ctx.strokeStyle = f.palette.shade; ctx.lineWidth = 2.6;
  legsPath(ctx, P); ctx.stroke();
  ctx.fillStyle = '#1A1411';
  ctx.beginPath(); ctx.ellipse(P.lx1 - 0.8, 8.8, 2.5, 1.5, 0, 0, TAU); ctx.ellipse(P.lx2 - 0.8, 8.8, 2.5, 1.5, 0, 0, TAU); ctx.fill();
}

/** Backpack (or commando satchel, behind the shoulder), torso, belt and insignia. */
function paintTorso(ctx: CanvasRenderingContext2D, f: Figure) {
  const { palette } = f, outline = palette.ink;
  ctx.fillStyle = palette.pack; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.roundRect(1.8, -5.2, 3.8, 6.4, 1.2); ctx.fill(); ctx.stroke();
  if (f.commando) {
    ctx.fillStyle = f.lampOn ? '#FFE2E6' : DANGER; ctx.beginPath(); ctx.arc(3.7, -2.2, 1.1, 0, TAU); ctx.fill();
    if (f.lampOn) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(getPuff('rgba(255,50,70,0.9)'), -2.3, -8.2, 12, 12); ctx.restore(); }
  }
  // shaded chunky torso
  ctx.fillStyle = palette.main; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(-3.1, -5.6, 6.2, 8.2, 1.8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = palette.shade; ctx.fillRect(0.5, -5.0, 2.1, 7.0);
  if (f.commando) { ctx.fillStyle = '#3C434D'; ctx.fillRect(-2.6, -4.2, 1.6, 1.4); ctx.fillRect(-1.2, -1.6, 1.8, 1.3); }
  else {
    // dark webbing: cross straps and ammo pouches
    ctx.strokeStyle = palette.pack; ctx.lineWidth = 1.15;
    ctx.beginPath(); ctx.moveTo(-2.6, -5.2); ctx.lineTo(2.2, 0.4); ctx.moveTo(2.4, -5.2); ctx.lineTo(-2.2, 0.4); ctx.stroke();
    ctx.fillStyle = palette.pack; ctx.fillRect(-2.9, -1.4, 1.9, 1.8);
  }
  ctx.fillStyle = '#241B15'; ctx.fillRect(-3.0, 0.4, 6.0, 1.5);
  ctx.fillStyle = f.officer ? '#FFD24D' : '#8C7A56'; ctx.fillRect(-1.2, 0.4, 1.8, 1.5);
  if (f.officer) {
    ctx.fillStyle = '#B83232'; ctx.fillRect(-2.6, -5.2, 5.2, 1.5);
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-2.4, -4.4, 1.6, 1.1);
  }
  if (f.banzai) {
    // red sash across the chest: the charge's colour accent
    ctx.strokeStyle = '#D8231A'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(2.6, -5.0); ctx.lineTo(-2.6, 0.2); ctx.stroke();
  }
}

function paintRifle(ctx: CanvasRenderingContext2D, R: readonly number[], outline: string, bayonet: boolean) {
  const [bx, by, rx, ry, tx, ty] = R as [number, number, number, number, number, number];
  const dx = tx - rx, dy = ty - ry, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  if (bayonet) {
    // long fixed bayonet: ink edge, bright steel
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + ux * 4.6, ty + uy * 4.6);
    ctx.strokeStyle = outline; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = '#F4F2EA'; ctx.lineWidth = 1.1; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty);
  ctx.strokeStyle = outline; ctx.lineWidth = 3.9; ctx.stroke();
  ctx.strokeStyle = '#6B462B'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(bx - 0.2, by - 0.1); ctx.lineTo(rx, ry); ctx.stroke();
  ctx.strokeStyle = '#4B525A'; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(tx, ty); ctx.stroke();
  // magazine under the receiver (a chunkier weapon silhouette)
  const mx = rx + ux * 1.6, my = ry + uy * 1.6;
  ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - uy * 2.6 + ux * 0.6, my + ux * 2.6 + uy * 0.6);
  ctx.strokeStyle = outline; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#3A3E44'; ctx.lineWidth = 1.1; ctx.stroke();
}

/** The charge or rifle, the arms over it, and the hostile armband. */
function paintArms(ctx: CanvasRenderingContext2D, f: Figure) {
  const { palette, pose } = f, outline = palette.ink;
  if (f.planting) {
    ctx.fillStyle = '#3B2820'; ctx.strokeStyle = outline; ctx.lineWidth = 1;
    ctx.fillRect(-8.2, -3.8, 5.2, 4.2); ctx.strokeRect(-8.2, -3.8, 5.2, 4.2);
    if (f.chargeLit) { ctx.fillStyle = COLORS.critical; ctx.beginPath(); ctx.arc(-5.6, -1.7, 1.7, 0, TAU); ctx.fill(); }
  }
  if (pose.rifle) paintRifle(ctx, pose.rifle, outline, f.banzai);
  const A = pose.arms;
  for (let i = 0; i + 3 < A.length; i += 4) {
    ctx.beginPath(); ctx.moveTo(A[i]!, A[i + 1]!); ctx.lineTo(A[i + 2]!, A[i + 3]!);
    ctx.strokeStyle = outline; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.strokeStyle = palette.main; ctx.lineWidth = 1.9; ctx.stroke();
  }
  if (!f.officer) { ctx.fillStyle = INSIGNIA; ctx.fillRect(-2.5, -4.9, 1.6, 1.5); }
}

function paintFace(ctx: CanvasRenderingContext2D, f: Figure) {
  ctx.fillStyle = '#D9A47C'; ctx.strokeStyle = f.palette.ink; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.arc(HEAD_X, HEAD_Y, HEAD_R, 0, TAU); ctx.fill(); ctx.stroke();
  // eye + brow (a face that reads at a glance)
  ctx.fillStyle = '#1A1210'; ctx.fillRect(HEAD_X - 2.2, HEAD_Y - 0.5, 1.1, 1.1);
  if (f.commando) {
    ctx.fillStyle = '#181B20'; ctx.fillRect(HEAD_X - 2.7, HEAD_Y - 0.9, 3.9, 1.7);
    ctx.fillStyle = '#FF557A'; ctx.fillRect(HEAD_X - 2.2, HEAD_Y - 0.5, 1.4, 0.9);
  }
}

/** Banzai headband (its streaming tails are drawn live) / officer cap / commando beret / steel helmet. */
function paintHeadgear(ctx: CanvasRenderingContext2D, f: Figure) {
  const { palette } = f, outline = palette.ink;
  if (f.bare) {
    ctx.fillStyle = '#2A1E16'; ctx.strokeStyle = outline; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(HEAD_X, HEAD_Y - 0.6, HEAD_R + 0.3, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#E8241A'; ctx.fillRect(HEAD_X - HEAD_R - 0.2, HEAD_Y - 2.5, HEAD_R * 2 + 0.4, 1.7);
    ctx.fillStyle = '#FFF2E0'; ctx.beginPath(); ctx.arc(HEAD_X - 1.4, HEAD_Y - 1.65, 0.65, 0, TAU); ctx.fill();
  } else if (f.officer) {
    ctx.fillStyle = '#B83232'; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(0, HELM_Y - 0.4, HELM_R - 0.3, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-4.2, HELM_Y - 0.8, 8.4, 1.4);
    ctx.fillStyle = '#1B1D16'; ctx.fillRect(-6, HELM_Y + 0.2, 4.2, 1.3);
  } else if (f.commando) {
    ctx.fillStyle = '#C8231C'; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.ellipse(0.4, HELM_Y - 1, 4.4, 2.1, 0.22, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-2.8, HELM_Y - 1.2, 1.3, 1.3);
  } else {
    ctx.fillStyle = palette.helmet; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, HELM_Y, HELM_R, Math.PI * 0.96, Math.PI * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = palette.helmet; ctx.fillRect(-HELM_R - 0.5, HELM_Y - 0.5, HELM_R * 2 + 1, 1.4);
    ctx.fillStyle = INSIGNIA; ctx.fillRect(-HELM_R + 0.6, HELM_Y - 1.8, HELM_R * 2 - 1.2, 1.2);
    ctx.strokeStyle = palette.rim; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(-0.4, HELM_Y - 0.4, HELM_R - 1.1, Math.PI * 1.12, Math.PI * 1.6); ctx.stroke();
  }
}

export function paintFigure(ctx: CanvasRenderingContext2D, f: Figure) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Rim light (offset toward the sun, upper right) then a crisp ink silhouette: every soldier separates
  // from the one behind him even when the crowd overlaps. The near lane's outline is bolder.
  ctx.translate(0.85, -0.95); paintSilhouette(ctx, f, f.palette.rim, 1.0);
  ctx.translate(-0.85, 0.95); paintSilhouette(ctx, f, f.palette.ink, f.lane === 2 ? 0.95 : f.lane === 0 ? 0.7 : 0.82);
  paintLegs(ctx, f);
  paintTorso(ctx, f);
  paintArms(ctx, f);
  paintFace(ctx, f);
  paintHeadgear(ctx, f);
}

/** Local-space box that holds every pose once turned by `angle`, as [x0, y0, x1, y1]. */
export function figureBounds(f: Figure, angle: number): [number, number, number, number] {
  const c = Math.cos(angle), s = Math.sin(angle);
  let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
  const add = (x: number, y: number, r: number) => {
    const u = c * x - s * y, v = s * x + c * y;
    x0 = Math.min(x0, u - r); x1 = Math.max(x1, u + r); y0 = Math.min(y0, v - r); y1 = Math.max(y1, v + r);
  };
  const P = f.pose;
  add(0, HELM_Y, 8);                                  // head and every headgear
  add(0, -1.5, 8);                                    // torso, pack and satchel lamp glow
  add(3.7, -2.2, 8);
  if (f.planting) add(-6, -2, 5);
  add(P.lx1, 8.8, 5); add(P.lx2, 8.8, 5);
  for (let i = 0; i + 3 < P.arms.length; i += 4) add(P.arms[i + 2]!, P.arms[i + 3]!, 4);
  if (P.rifle) { add(P.rifle[0]!, P.rifle[1]!, 4); add(P.rifle[4]!, P.rifle[5]!, f.banzai ? 8 : 4); }
  return [x0, y0, x1, y1];
}
