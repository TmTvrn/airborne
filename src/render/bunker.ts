// The player position: sandbag pit, AA gun, mortar, gunner, aim aids and cursor reticle.
import { assets } from '../assets.js';
import { BUNKER, COLORS, H, MORTAR_ORIGIN, PIVOT, SANDBAG_OVERLAY, W, WEAPONS, groundAt } from '../config.js';
import { clamp, lerp } from '../collision.js';
import type { Game } from '../game.js';
import { TAU, clock, mixHeat } from './common.js';

export function drawBunker(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const lost = g.status === 'lost';
  const sw = g.switchAnim;
  // Mortar tube: sits left of the AA mount, angle follows the actual ballistic solution.
  const sol = g.mortarSolution(g.mortarTargetX);
  const mAng = Math.atan2(sol.vy, sol.vx);
  const mx = MORTAR_ORIGIN.x, my = MORTAR_ORIGIN.y;
  if (!lost) {
    ctx.save(); ctx.translate(mx, my + g.mortarRecoil * 2.4); ctx.rotate(mAng);
    const hot = g.mortarHeat.value;
    ctx.fillStyle = mixHeat('#5C5A6E', hot); ctx.strokeStyle = '#1E1B24'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-3, -4.5, 26, 9, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2C2A36'; ctx.fillRect(21, -5.5, 4, 11);
    // Mortar tube blast flash & shock ring on launch
    if (g.mortarRecoil > 0.2) {
      const mk = clamp((g.mortarRecoil - 0.2) / 0.8, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const flR = 10 + (1 - mk) * 14;
      const mgr = ctx.createRadialGradient(27, 0, 0, 27, 0, flR);
      mgr.addColorStop(0, `rgba(255,252,230,${mk})`);
      mgr.addColorStop(0.45, `rgba(255,186,88,${mk * 0.85})`);
      mgr.addColorStop(1, 'rgba(234,140,60,0)');
      ctx.fillStyle = mgr;
      ctx.beginPath(); ctx.arc(27, 0, flR, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(248,238,220,${mk * 0.85})`;
      ctx.lineWidth = 2.2 * mk + 0.6;
      ctx.beginPath(); ctx.ellipse(29 + (1 - mk) * 10, 0, 4 + (1 - mk) * 4, 10 + (1 - mk) * 12, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    ctx.strokeStyle = '#3A3644'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - 8, my + 14); ctx.moveTo(mx + 4, my + 2); ctx.lineTo(mx + 10, my + 14); ctx.stroke();
  }
  // AA gun: twin barrels on a swivel with alternating recoil.
  if (!lost) {
    const topActive = (g.nextId & 1) === 0;
    const recTop = g.aaRecoil * (topActive ? 6.5 : 1.4);
    const recBot = g.aaRecoil * (topActive ? 1.4 : 6.5);
    const hot = g.aaHeat.value;
    ctx.save(); ctx.translate(PIVOT.x, PIVOT.y); ctx.rotate(-g.aimAngle);
    ctx.fillStyle = mixHeat('#4E5A60', hot); ctx.strokeStyle = '#1C2226'; ctx.lineWidth = 1;
    ctx.fillRect(4 - recTop, -5, 30, 3.4); ctx.strokeRect(4 - recTop, -5, 30, 3.4);
    ctx.fillRect(4 - recBot, 1.6, 30, 3.4); ctx.strokeRect(4 - recBot, 1.6, 30, 3.4);
    ctx.fillStyle = '#2A3236';
    ctx.fillRect(32 - recTop, -5.7, 4.5, 4.8);
    ctx.fillRect(32 - recBot, 0.9, 4.5, 4.8);
    ctx.fillStyle = '#5E6B70'; ctx.strokeStyle = '#1E2428'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-10, -8, 18, 16, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3B4549'; ctx.fillRect(-14, -3, 6, 10);
    if (g.muzzleFlash > 0) {
      const mf = clamp(g.muzzleFlash / 0.055, 0, 1);
      const fx = 37 - (topActive ? recTop : recBot);
      const fy = topActive ? -3.3 : 3.3;
      const jitter = Math.sin(clock * 140 + g.nextId) * 0.14;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(jitter);
      ctx.globalCompositeOperation = 'lighter';
      // Soft golden-amber outer bloom
      const glowR = 16 + mf * 8;
      const gr = ctx.createRadialGradient(4, 0, 0, 4, 0, glowR);
      gr.addColorStop(0, `rgba(255,252,220,${0.95 * mf})`);
      gr.addColorStop(0.45, `rgba(255,176,58,${0.75 * mf})`);
      gr.addColorStop(1, 'rgba(255,100,25,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(4, 0, glowR, 0, TAU); ctx.fill();
      // Jagged multi-spike golden-orange flash
      ctx.fillStyle = `rgba(255,168,48,${0.95 * mf})`;
      ctx.beginPath();
      ctx.moveTo(0, -2.5); ctx.lineTo(10, -9.5); ctx.lineTo(8, -3.5);
      ctx.lineTo(24 + mf * 8, 0);
      ctx.lineTo(8, 3.5); ctx.lineTo(10, 9.5); ctx.lineTo(0, 2.5);
      ctx.closePath(); ctx.fill();
      // Blinding white-hot inner spikes
      ctx.fillStyle = `rgba(255,254,235,${mf})`;
      ctx.beginPath();
      ctx.moveTo(0, -1.5); ctx.lineTo(6.5, -5.2); ctx.lineTo(5.5, -1.8);
      ctx.lineTo(16 + mf * 5, 0);
      ctx.lineTo(5.5, 1.8); ctx.lineTo(6.5, 5.2); ctx.lineTo(0, 1.5);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // pedestal
    ctx.fillStyle = '#3B4549'; ctx.strokeStyle = '#1C2226'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(PIVOT.x - 7, PIVOT.y + 4); ctx.lineTo(PIVOT.x + 7, PIVOT.y + 4); ctx.lineTo(PIVOT.x + 10, PIVOT.y + 18); ctx.lineTo(PIVOT.x - 10, PIVOT.y + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // Chunky, shaded military gunner silhouette sliding between AA mount and mortar.
  if (!lost) {
    const gx = lerp(PIVOT.x - 14, mx - 12, sw), gy = PIVOT.y + 4 - Math.sin(sw * Math.PI) * 3;
    const outline = '#181410';
    ctx.save(); ctx.translate(gx, gy);
    // Shaded olive jacket/shoulders + backpack
    ctx.fillStyle = '#4B4432'; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-7.5, -2.5, 4.2, 8.5, 1.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#355240';
    ctx.beginPath(); ctx.roundRect(-4.2, -3.5, 8.6, 12, 2.6); ctx.fill(); ctx.stroke();
    // Shaded back half of jacket
    ctx.fillStyle = '#24382B';
    ctx.fillRect(-3.5, -2.6, 3.2, 10.2);
    // Arms reaching forward to weapon grips
    ctx.lineCap = 'round';
    ctx.strokeStyle = outline; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.moveTo(0.8, -0.8); ctx.lineTo(9.2, sw > 0.5 ? 2.2 : -3.2); ctx.stroke();
    ctx.strokeStyle = '#3B5C47'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0.8, -0.8); ctx.lineTo(9.2, sw > 0.5 ? 2.2 : -3.2); ctx.stroke();
    // Head + face
    ctx.fillStyle = '#E2B08C'; ctx.strokeStyle = outline; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0.8, -5.6, 3.1, 0, TAU); ctx.fill(); ctx.stroke();
    // Tactical goggles
    ctx.fillStyle = '#1C2228'; ctx.fillRect(0.2, -7.2, 4.2, 2.1);
    ctx.fillStyle = '#E6D2A2'; ctx.fillRect(1.2, -6.8, 2.4, 1.2);
    // Rounded steel helmet with brim + sunlit top highlight
    ctx.fillStyle = '#3F5D46'; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0.2, -7.2, 4.8, Math.PI * 0.96, Math.PI * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3F5D46'; ctx.fillRect(-5.2, -7.8, 11, 1.7);
    ctx.strokeStyle = dusk > 0.45 ? 'rgba(255,198,132,0.72)' : 'rgba(240,245,220,0.62)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(-0.2, -7.5, 3.4, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.restore();
  }
  // When position is lost: shattered gun wreckage + bent barrel + glowing ember bed
  if (lost) {
    ctx.save();
    // Cracked pedestal stump
    ctx.fillStyle = '#2B3034'; ctx.strokeStyle = '#141210'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(PIVOT.x - 10, PIVOT.y + 18); ctx.lineTo(PIVOT.x - 7, PIVOT.y + 6);
    ctx.lineTo(PIVOT.x - 1, PIVOT.y + 9); ctx.lineTo(PIVOT.x + 6, PIVOT.y + 5);
    ctx.lineTo(PIVOT.x + 11, PIVOT.y + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Bent/broken AA barrel slumped over sandbags
    ctx.save(); ctx.translate(PIVOT.x + 2, PIVOT.y + 8); ctx.rotate(0.46);
    ctx.fillStyle = '#3B4246'; ctx.strokeStyle = '#141210'; ctx.lineWidth = 1.1;
    ctx.fillRect(-4, -3, 24, 3.4); ctx.strokeRect(-4, -3, 24, 3.4);
    ctx.rotate(0.32);
    ctx.fillRect(14, -2.2, 16, 3.2); ctx.strokeRect(14, -2.2, 16, 3.2);
    ctx.restore();
    // Toppled mortar tube
    ctx.save(); ctx.translate(mx - 4, my + 12); ctx.rotate(-0.32);
    ctx.fillStyle = '#3E3A48'; ctx.strokeStyle = '#141210'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.roundRect(-10, -4, 22, 8, 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  // Re-draw the front sandbags over the gun bases so the pit has depth.
  const src = [assets.plateDay, assets.plateDusk];
  const { x: fx, y: fy, w: fw, h: fh } = SANDBAG_OVERLAY;
  for (let i = 0; i < 2; i++) {
    const img = src[i]; if (!img) continue;
    const al = i === 0 ? 1 : dusk; if (al <= 0.001) continue;
    const sxk = img.naturalWidth / W, syk = img.naturalHeight / H;
    ctx.globalAlpha = al; ctx.drawImage(img, fx * sxk, fy * syk, fw * sxk, fh * syk, fx, fy, fw, fh);
  }
  ctx.globalAlpha = 1;

  // Warm muzzle bounce-light wash across sandbags and gunner when firing
  if (!lost && g.muzzleFlash > 0) {
    const mf = clamp(g.muzzleFlash / 0.055, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bgr = ctx.createRadialGradient(PIVOT.x + 14, PIVOT.y + 4, 2, PIVOT.x + 6, PIVOT.y + 12, 58);
    bgr.addColorStop(0, `rgba(255,196,92,${0.38 * mf})`);
    bgr.addColorStop(0.55, `rgba(255,132,42,${0.16 * mf})`);
    bgr.addColorStop(1, 'rgba(255,100,20,0)');
    ctx.fillStyle = bgr;
    ctx.beginPath(); ctx.arc(PIVOT.x + 6, PIVOT.y + 12, 58, 0, TAU); ctx.fill();
    ctx.restore();
  }

  if (lost) {
    // Shattered/tumbled sandbags + glowing ember bed instead of a black blob
    ctx.save();
    const bags: ReadonlyArray<[number, number, number, number, number]> = [
      [BUNKER.x - 42, BUNKER.y + 6, 15, 7, -0.22],
      [BUNKER.x - 18, BUNKER.y + 10, 16, 7.5, 0.18],
      [BUNKER.x + 12, BUNKER.y + 8, 15, 7, -0.14],
      [BUNKER.x + 36, BUNKER.y + 5, 14, 6.5, 0.28],
    ];
    for (const [bx, by, bw, bh, rot] of bags) {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(rot);
      ctx.fillStyle = '#7E6448'; ctx.strokeStyle = '#2B2016'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#A68863'; ctx.fillRect(-bw * 0.35, -bh * 0.3, bw * 0.7, bh * 0.28);
      ctx.restore();
    }
    // Glowing ember bed + flickering coals
    const emberPulse = 0.7 + 0.3 * Math.sin(clock * 7.5);
    ctx.globalCompositeOperation = 'lighter';
    const egr = ctx.createRadialGradient(BUNKER.x - 4, BUNKER.y + 4, 4, BUNKER.x - 4, BUNKER.y + 4, 48);
    egr.addColorStop(0, `rgba(255,132,42,${0.48 * emberPulse})`);
    egr.addColorStop(0.55, `rgba(220,62,24,${0.22 * emberPulse})`);
    egr.addColorStop(1, 'rgba(180,35,10,0)');
    ctx.fillStyle = egr;
    ctx.beginPath(); ctx.ellipse(BUNKER.x - 4, BUNKER.y + 4, 48, 16, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 9; i++) {
      const ex = BUNKER.x - 36 + i * 9 + Math.sin(i * 4.1) * 3;
      const ey = BUNKER.y + 3 + Math.cos(i * 2.7) * 4;
      const flick = 0.45 + 0.55 * Math.sin(clock * (8 + i * 1.7) + i * 2.3);
      ctx.fillStyle = flick > 0.75 ? `rgba(255,216,115,${flick})` : `rgba(255,96,36,${flick * 0.9})`;
      ctx.beginPath(); ctx.arc(ex, ey, 1.4 + flick * 1.3, 0, TAU); ctx.fill();
    }
    ctx.restore();
  } else {
    // damage: scorch marks per missing integrity (smoke emitted in sim)
    for (let i = 0; i < 3 - g.integrity; i++) {
      const x = BUNKER.x - 40 + i * 38, y = BUNKER.y + 2;
      ctx.fillStyle = 'rgba(34,24,18,0.52)'; ctx.beginPath(); ctx.ellipse(x, y, 16, 7, 0, 0, TAU); ctx.fill();
    }
  }
}

export function drawAimAids(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status !== 'active') return;
  if (g.weapon === 'mortar') {
    const s = g.mortarSolution(g.mortarTargetX), gy = groundAt(g.mortarTargetX);
    const traceArc = () => {
      ctx.beginPath();
      for (let i = 0; i <= 28; i++) {
        const t = s.t * i / 28, x = s.x0 + s.vx * t, y = s.y0 + s.vy * t + 0.5 * WEAPONS.mortar.gravity * t * t;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    };
    ctx.save();
    ctx.lineCap = 'round';
    ctx.setLineDash([7, 6]);
    // Dark charcoal outer stroke for crisp contrast over bright sky & desert
    ctx.strokeStyle = 'rgba(18,12,10,0.68)'; ctx.lineWidth = 4.5;
    traceArc();
    // Bright glowing lavender-ivory dashed arc
    ctx.strokeStyle = '#EAE2FF'; ctx.lineWidth = 2.2;
    traceArc();
    ctx.setLineDash([]);

    // Crisp landing zone ellipses with dark underlay + bright inner lethal ring
    const pulse = 0.5 + 0.5 * Math.sin(clock * 6);
    ctx.strokeStyle = 'rgba(18,12,10,0.52)'; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.ellipse(g.mortarTargetX, gy, WEAPONS.mortar.lethalOuter, WEAPONS.mortar.lethalOuter * 0.18, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = `rgba(234,226,255,${0.72 + pulse * 0.25})`; ctx.lineWidth = 2.1;
    ctx.beginPath(); ctx.ellipse(g.mortarTargetX, gy, WEAPONS.mortar.lethalOuter, WEAPONS.mortar.lethalOuter * 0.18, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(234,226,255,0.34)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(g.mortarTargetX, gy, WEAPONS.mortar.stunOuter, WEAPONS.mortar.stunOuter * 0.18, 0, 0, TAU); ctx.stroke();

    // Subtle pulsing target brackets on any enemies/tanks inside the mortar blast zone
    const bp = 0.55 + 0.45 * Math.sin(clock * 12);
    const drawBracket = (ux: number, uy: number, rw: number, rh: number, lethal: boolean) => {
      const col = lethal ? `rgba(255,220,120,${0.65 + 0.35 * bp})` : `rgba(234,226,255,${0.45 + 0.35 * bp})`;
      ctx.strokeStyle = 'rgba(18,12,10,0.65)'; ctx.lineWidth = 3;
      const strokeCorners = () => {
        ctx.beginPath();
        // top-left
        ctx.moveTo(ux - rw, uy - rh + 5); ctx.lineTo(ux - rw, uy - rh); ctx.lineTo(ux - rw + 5, uy - rh);
        // top-right
        ctx.moveTo(ux + rw - 5, uy - rh); ctx.lineTo(ux + rw, uy - rh); ctx.lineTo(ux + rw, uy - rh + 5);
        // bottom-left
        ctx.moveTo(ux - rw, uy + rh - 5); ctx.lineTo(ux - rw, uy + rh); ctx.lineTo(ux - rw + 5, uy + rh);
        // bottom-right
        ctx.moveTo(ux + rw - 5, uy + rh); ctx.lineTo(ux + rw, uy + rh); ctx.lineTo(ux + rw, uy + rh - 5);
        ctx.stroke();
      };
      strokeCorners();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      strokeCorners();
    };
    for (const t of g.tanks) {
      if (!t.alive || t.state === 'descending' || t.state === 'hardFall') continue;
      const dist = Math.abs(t.x - g.mortarTargetX);
      if (dist <= WEAPONS.mortar.stunOuter) drawBracket(t.x, t.y - 4, 34, 21, dist <= WEAPONS.mortar.lethalOuter);
    }
    for (const tr of g.troopers) {
      if (!tr.alive || tr.state === 'falling' || tr.state === 'parachute' || tr.state === 'hardFall') continue;
      const dist = Math.abs(tr.x - g.mortarTargetX);
      if (dist <= WEAPONS.mortar.stunOuter) drawBracket(tr.x, tr.y - 2 + tr.depth * 0.4, 12, 14, dist <= WEAPONS.mortar.lethalOuter);
    }
    ctx.restore();
  }
}

export function drawCursor(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status !== 'active') return;
  const m = g.lastInput.mouse;
  if (!g.lastInput.focused) return;
  ctx.save(); ctx.translate(m.x, m.y);
  const col = g.weapon === 'aa' ? COLORS.friendly : COLORS.mortar;
  const heat = g.weapon === 'aa' ? g.aaHeat : g.mortarHeat;
  ctx.strokeStyle = 'rgba(10,10,10,0.5)'; ctx.lineWidth = 3.5; reticle(ctx, g.weapon === 'aa');
  ctx.strokeStyle = heat.overheated ? COLORS.heatHot : col; ctx.lineWidth = 1.6; reticle(ctx, g.weapon === 'aa');
  // heat arc around the reticle
  ctx.strokeStyle = heat.value > 0.85 ? COLORS.heatHot : heat.value > 0.65 ? COLORS.warning : 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(heat.value, 0, 1)); ctx.stroke();
  if (g.hitMarker > 0) {
    const hm = clamp(g.hitMarker / 0.11, 0, 1);
    ctx.globalAlpha = hm;
    ctx.strokeStyle = g.hitMarkerColor; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
      ctx.moveTo(dx * 6, dy * 6); ctx.lineTo(dx * 12, dy * 12);
    }
    ctx.stroke();
    ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function reticle(ctx: CanvasRenderingContext2D, aa: boolean) {
  ctx.beginPath();
  if (aa) { ctx.arc(0, 0, 10, 0, TAU); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { ctx.moveTo(dx * 5, dy * 5); ctx.lineTo(dx * 13, dy * 13); } }
  else { ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.moveTo(0, -12); ctx.lineTo(0, 4); ctx.moveTo(-6, -6); ctx.lineTo(0, 0); ctx.lineTo(6, -6); }
  ctx.stroke();
}
