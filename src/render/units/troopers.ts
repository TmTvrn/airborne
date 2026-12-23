// The infantry layer.
import { COLORS, UNITS } from '../../config.js';
import type { Game } from '../../game.js';
import type { Trooper } from '../../types.js';
import { TAU, clock, fract, getPuff, pos, star } from '../common.js';
import { idHash } from './airGeometry.js';
import { drawCanopy } from './canopy.js';
import { DANGER, INK, INSIGNIA, blink, still } from './palette.js';
import { HEAD_R, HEAD_TOP, HEAD_X, HEAD_Y, HELM_R, HELM_Y, isAirborne, laneDepthR, trooperPal, trooperPose, trooperScale, trooperSil } from './trooperFigure.js';

const groundTroops: Trooper[] = [], airTroops: Trooper[] = [];

export function drawTroopers(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  groundTroops.length = 0; airTroops.length = 0;
  for (const t of g.troopers) if (t.alive) (isAirborne(t) ? airTroops : groundTroops).push(t);
  groundTroops.sort((p, q) => p.depth - q.depth || p.id - q.id);
  for (const t of groundTroops) drawTrooper(ctx, t, pos(t, a), g, dusk);
  for (const t of airTroops) drawTrooper(ctx, t, pos(t, a), g, dusk);
}

export function drawTrooper(ctx: CanvasRenderingContext2D, t: Trooper, p: { x: number; y: number }, g: Game, dusk: number) {
  const air = isAirborne(t);
  const depth = air ? 0 : laneDepthR(t.depth);
  const y = p.y + depth;
  const S = trooperScale(depth);
  const lane = air ? 1 : depth < -10 ? 0 : depth > 2.5 ? 2 : 1;
  const pal = trooperPal(t.commando ? 2 : t.officer ? 1 : 0, lane, dusk > 0.45, t.commando ? 0 : idHash(t.id) % 3);
  const banzai = t.chargeGroup !== null && (t.state === 'windup' || t.state === 'charging' || t.state === 'climbing');
  const charging = t.state === 'charging' || t.state === 'climbing';
  const live = g.status === 'active';
  const chute = S / 1.5;
  if (t.state === 'parachute' && t.canopy > 0) drawCanopy(ctx, p.x, y - 9.8 * S, t.canopy, 22 * chute, 13 * chute, t.swing, false, t.officer, t.commando);

  const outline = pal.ink;
  const feetY = y + UNITS.trooperH;

  if (!air) {
    // contact shadow anchors the figure on the sand
    ctx.fillStyle = 'rgba(22,10,6,0.5)';
    ctx.beginPath(); ctx.ellipse(p.x + 0.5, feetY + 0.4, 6.4 * S, 1.6 * S, 0, 0, TAU); ctx.fill();
  }
  if (charging && live) {
    // kicked-up dust trailing the runner, plus red speed streaks
    const q = still() ? 0.5 : fract(clock * 2.4 + t.id * 0.37);
    for (let i = 0; i < 5; i++) {
      const u = i + q, r = (3 + u * 2.3) * S / 1.3, dx = p.x + 7 + u * 11, dy = feetY - 2.5 - u * 2.8;
      ctx.globalAlpha = 0.8 * (1 - u / 5);
      ctx.fillStyle = dusk > 0.45 ? '#9C6A66' : '#A88458';
      ctx.beginPath(); ctx.ellipse(dx + 1, dy + r * 0.35, r * 1.35, r * 0.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = dusk > 0.45 ? '#F2C8B4' : '#F4DDB6';
      ctx.beginPath(); ctx.ellipse(dx, dy, r * 1.25, r * 0.85, 0, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!still()) {
      ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        const sy = y - 6 + i * 7, len = 12 + ((i * 7 + Math.floor(clock * 20)) % 3) * 4;
        ctx.beginPath(); ctx.moveTo(p.x + 10, sy); ctx.lineTo(p.x + 10 + len, sy);
        ctx.strokeStyle = 'rgba(18,8,6,0.4)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,74,52,0.85)'; ctx.lineWidth = 1.4; ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
  }

  ctx.save();
  if (air) { ctx.translate(p.x, y); ctx.scale(S, S); }
  else { ctx.translate(p.x, feetY); ctx.scale(S, S); ctx.translate(0, -UNITS.trooperH); }
  if (t.state === 'parachute') ctx.rotate(t.swing * 0.6);
  if (t.state === 'hardFall' || t.state === 'falling') ctx.rotate(Math.sin(t.phase * 14) * 0.5);
  const stunned = t.state === 'stunned';
  // a banzai charger runs bent hard forward
  const lean = charging ? (banzai ? -0.36 : -0.4) : t.state === 'windup' ? 0.12 : 0;
  if (stunned) ctx.rotate(Math.PI / 2 * 0.9);
  ctx.rotate(lean);
  const P = trooperPose(t, air, charging, banzai);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // Rim light (offset toward the sun, upper right) then a crisp ink silhouette: every soldier
  // separates from the one behind him even when the crowd overlaps. The near lane's outline is bolder.
  ctx.translate(0.85, -0.95); trooperSil(ctx, P, pal.rim, 1.0);
  ctx.translate(-0.85, 0.95); trooperSil(ctx, P, outline, lane === 2 ? 0.95 : lane === 0 ? 0.7 : 0.82);

  // Legs + boots
  ctx.strokeStyle = pal.shade; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-0.8, 1.8); ctx.lineTo(P.lx1, 8.2); ctx.moveTo(0.8, 1.8); ctx.lineTo(P.lx2, 8.2); ctx.stroke();
  ctx.fillStyle = '#1A1411';
  ctx.beginPath(); ctx.ellipse(P.lx1 - 0.8, 8.8, 2.5, 1.5, 0, 0, TAU); ctx.ellipse(P.lx2 - 0.8, 8.8, 2.5, 1.5, 0, 0, TAU); ctx.fill();

  // Backpack / commando satchel (behind the shoulder; troopers face left)
  ctx.fillStyle = pal.pack; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.roundRect(1.8, -5.2, 3.8, 6.4, 1.2); ctx.fill(); ctx.stroke();
  if (t.commando) {
    const on = blink(3.2, 0.5, t.id * 0.13);
    ctx.fillStyle = on ? '#FFE2E6' : DANGER; ctx.beginPath(); ctx.arc(3.7, -2.2, 1.1, 0, TAU); ctx.fill();
    if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(getPuff('rgba(255,50,70,0.9)'), -2.3, -8.2, 12, 12); ctx.restore(); }
  }

  // Shaded chunky torso + belt
  ctx.fillStyle = pal.main; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(-3.1, -5.6, 6.2, 8.2, 1.8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.shade; ctx.fillRect(0.5, -5.0, 2.1, 7.0);
  if (t.commando) { ctx.fillStyle = '#3C434D'; ctx.fillRect(-2.6, -4.2, 1.6, 1.4); ctx.fillRect(-1.2, -1.6, 1.8, 1.3); }
  else {
    // dark webbing: cross straps and ammo pouches
    ctx.strokeStyle = pal.pack; ctx.lineWidth = 1.15;
    ctx.beginPath(); ctx.moveTo(-2.6, -5.2); ctx.lineTo(2.2, 0.4); ctx.moveTo(2.4, -5.2); ctx.lineTo(-2.2, 0.4); ctx.stroke();
    ctx.fillStyle = pal.pack; ctx.fillRect(-2.9, -1.4, 1.9, 1.8);
  }
  ctx.fillStyle = '#241B15'; ctx.fillRect(-3.0, 0.4, 6.0, 1.5);
  ctx.fillStyle = t.officer ? '#FFD24D' : '#8C7A56'; ctx.fillRect(-1.2, 0.4, 1.8, 1.5);
  if (t.officer) {
    ctx.fillStyle = '#B83232'; ctx.fillRect(-2.6, -5.2, 5.2, 1.5);
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-2.4, -4.4, 1.6, 1.1);
  }
  if (banzai) {
    // red sash across the chest: the charge's colour accent
    ctx.strokeStyle = '#D8231A'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(2.6, -5.0); ctx.lineTo(-2.6, 0.2); ctx.stroke();
  }

  // Arms + chunky rifle (or C4 charge on the ledge)
  const arm = (i: number) => {
    const A = P.arms;
    ctx.beginPath(); ctx.moveTo(A[i]!, A[i + 1]!); ctx.lineTo(A[i + 2]!, A[i + 3]!);
    ctx.strokeStyle = outline; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.strokeStyle = pal.main; ctx.lineWidth = 1.9; ctx.stroke();
  };
  if (P.c4) {
    ctx.fillStyle = '#3B2820'; ctx.strokeStyle = outline; ctx.lineWidth = 1;
    ctx.fillRect(-8.2, -3.8, 5.2, 4.2); ctx.strokeRect(-8.2, -3.8, 5.2, 4.2);
    if (blink(4.2, 0.5)) { ctx.fillStyle = COLORS.critical; ctx.beginPath(); ctx.arc(-5.6, -1.7, 1.7, 0, TAU); ctx.fill(); }
  }
  const R = P.rifle;
  if (R) {
    const dx = R[4]! - R[2]!, dy = R[5]! - R[3]!, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    if (banzai) {
      // long fixed bayonet: ink edge, bright steel, glint
      ctx.beginPath(); ctx.moveTo(R[4]!, R[5]!); ctx.lineTo(R[4]! + ux * 4.6, R[5]! + uy * 4.6);
      ctx.strokeStyle = outline; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.strokeStyle = '#F4F2EA'; ctx.lineWidth = 1.1; ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(R[0]!, R[1]!); ctx.lineTo(R[4]!, R[5]!);
    ctx.strokeStyle = outline; ctx.lineWidth = 3.9; ctx.stroke();
    ctx.strokeStyle = '#6B462B'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(R[0]! - 0.2, R[1]! - 0.1); ctx.lineTo(R[2]!, R[3]!); ctx.stroke();
    ctx.strokeStyle = '#4B525A'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(R[2]!, R[3]!); ctx.lineTo(R[4]!, R[5]!); ctx.stroke();
    // magazine under the receiver (a chunkier weapon silhouette)
    const mx = R[2]! + ux * 1.6, my = R[3]! + uy * 1.6;
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - uy * 2.6 + ux * 0.6, my + ux * 2.6 + uy * 0.6);
    ctx.strokeStyle = outline; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = '#3A3E44'; ctx.lineWidth = 1.1; ctx.stroke();
  }
  for (let i = 0; i + 3 < P.arms.length; i += 4) arm(i);
  // red armband on the near arm (hostile marker)
  if (!t.officer) { ctx.fillStyle = INSIGNIA; ctx.fillRect(-2.5, -4.9, 1.6, 1.5); }

  // Face
  ctx.fillStyle = '#D9A47C'; ctx.strokeStyle = outline; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.arc(HEAD_X, HEAD_Y, HEAD_R, 0, TAU); ctx.fill(); ctx.stroke();
  // eye + brow (a face that reads at a glance)
  ctx.fillStyle = '#1A1210'; ctx.fillRect(HEAD_X - 2.2, HEAD_Y - 0.5, 1.1, 1.1);
  if (t.commando) {
    ctx.fillStyle = '#181B20'; ctx.fillRect(HEAD_X - 2.7, HEAD_Y - 0.9, 3.9, 1.7);
    ctx.fillStyle = '#FF557A'; ctx.fillRect(HEAD_X - 2.2, HEAD_Y - 0.5, 1.4, 0.9);
  }

  // Headgear: officer peaked cap / commando red beret / banzai headband / steel helmet with red band
  if (P.bare) {
    // bare cropped head under a red headband, its long tails streaming back
    ctx.fillStyle = '#2A1E16'; ctx.strokeStyle = outline; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(HEAD_X, HEAD_Y - 0.6, HEAD_R + 0.3, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#E8241A'; ctx.fillRect(HEAD_X - HEAD_R - 0.2, HEAD_Y - 2.5, HEAD_R * 2 + 0.4, 1.7);
    ctx.fillStyle = '#FFF2E0'; ctx.beginPath(); ctx.arc(HEAD_X - 1.4, HEAD_Y - 1.65, 0.65, 0, TAU); ctx.fill();
    // (the tails stream level behind him in the world: they counter his forward lean)
    const wv = still() ? 0 : Math.sin(clock * 22 + t.id) * 0.9, dl = -lean * 6.4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(HEAD_X + HEAD_R - 0.2, HEAD_Y - 1.8);
    ctx.quadraticCurveTo(HEAD_X + HEAD_R + 3, HEAD_Y - 2 + wv + dl * 0.4, HEAD_X + HEAD_R + 6.6, HEAD_Y - 1.4 - wv + dl);
    ctx.moveTo(HEAD_X + HEAD_R - 0.2, HEAD_Y - 1.4);
    ctx.quadraticCurveTo(HEAD_X + HEAD_R + 2.6, HEAD_Y - 0.2 - wv + dl * 0.4, HEAD_X + HEAD_R + 5.4, HEAD_Y + 0.9 + wv + dl);
    ctx.strokeStyle = outline; ctx.lineWidth = 2.3; ctx.stroke();
    ctx.strokeStyle = '#E8241A'; ctx.lineWidth = 1.25; ctx.stroke();
  } else if (t.officer) {
    ctx.fillStyle = '#B83232'; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(0, HELM_Y - 0.4, HELM_R - 0.3, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-4.2, HELM_Y - 0.8, 8.4, 1.4);
    ctx.fillStyle = '#1B1D16'; ctx.fillRect(-6, HELM_Y + 0.2, 4.2, 1.3);
  } else if (t.commando) {
    ctx.fillStyle = '#C8231C'; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.ellipse(0.4, HELM_Y - 1, 4.4, 2.1, 0.22, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-2.8, HELM_Y - 1.2, 1.3, 1.3);
  } else {
    ctx.fillStyle = pal.helmet; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, HELM_Y, HELM_R, Math.PI * 0.96, Math.PI * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.helmet; ctx.fillRect(-HELM_R - 0.5, HELM_Y - 0.5, HELM_R * 2 + 1, 1.4);
    ctx.fillStyle = INSIGNIA; ctx.fillRect(-HELM_R + 0.6, HELM_Y - 1.8, HELM_R * 2 - 1.2, 1.2);
    ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(-0.4, HELM_Y - 0.4, HELM_R - 1.1, Math.PI * 1.12, Math.PI * 1.6); ctx.stroke();
  }
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  ctx.restore();

  const headY = air ? y - 13.5 * S : feetY - HEAD_TOP * S;
  if (t.officer && !air && !stunned) {
    // small gold rank star above the officer (a rank badge, not a direction marker)
    const cy = headY - 5 + (still() ? 0 : Math.sin(clock * 8 + t.id) * 1);
    ctx.fillStyle = INK; star(ctx, p.x, cy, 5.4);
    ctx.fillStyle = '#FFD24D'; star(ctx, p.x, cy, 3.8);
  }
  if (stunned) { ctx.fillStyle = COLORS.warning; for (let i = 0; i < 3; i++) { const ang = clock * 6 + i * TAU / 3; ctx.beginPath(); ctx.arc(p.x + Math.cos(ang) * 8 * S / 1.5, y - 10 + Math.sin(ang) * 2.5, 1.5, 0, TAU); ctx.fill(); } }
}
