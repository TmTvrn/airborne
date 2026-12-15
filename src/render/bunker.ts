// The player position: sandbag pit, AA gun, mortar, gunner, aim aids and cursor reticle.
import { assets } from '../assets.js';
import { BUNKER, COLORS, H, MORTAR_ORIGIN, PIVOT, SANDBAG_OVERLAY, W, WEAPONS, groundAt } from '../config.js';
import { clamp, lerp } from '../collision.js';
import type { Game } from '../game.js';
import { TAU, clock, reducedMotion, mixHeat, fract, hash01, drawGlow, drawFlame, drawSmokeColumn, sootHalo, smokePuff, SMOKE } from './common.js';

// Damage spots on the sandbag ring (match the sim's smoke emitters at BUNKER.x - 40 + i * 38).
const SPOT_A = { x: BUNKER.x - 40, y: BUNKER.y + 4 } as const;
const SPOT_B = { x: BUNKER.x + 36, y: BUNKER.y + 4 } as const;

function drawTornBags(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  ctx.save();
  // Soot + blast hole punched into the ring
  sootHalo(ctx, x, y - 1, 26, 10, 1);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#140D09';
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 4); ctx.lineTo(x - 6, y - 9); ctx.lineTo(x + 1, y - 6); ctx.lineTo(x + 7, y - 10); ctx.lineTo(x + 12, y - 3);
  ctx.lineTo(x + 9, y + 3); ctx.lineTo(x - 8, y + 4); ctx.closePath(); ctx.fill();
  // Spilled sand fanning down the slope
  ctx.fillStyle = '#C99A62';
  ctx.beginPath(); ctx.moveTo(x - 7, y + 2); ctx.quadraticCurveTo(x + 2, y + 6, x + 16, y + 15); ctx.lineTo(x - 12, y + 15); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#E8C48E';
  ctx.beginPath(); ctx.moveTo(x - 4, y + 3); ctx.quadraticCurveTo(x + 2, y + 6, x + 9, y + 13); ctx.lineTo(x - 3, y + 13); ctx.closePath(); ctx.fill();
  // Ripped bag halves with frayed edges
  const bags: ReadonlyArray<readonly [number, number, number]> = [[-15, -3, -0.5], [15, -4, 0.45], [2, 6, 0.15]];
  bags.forEach(([bx, by, rot], i) => {
    ctx.save(); ctx.translate(x + bx, y + by); ctx.rotate(rot + (hash01(seed + i) - 0.5) * 0.2);
    ctx.fillStyle = '#8E6E4A'; ctx.strokeStyle = '#2C1E14'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-7, -3); ctx.lineTo(4, -3.5); ctx.lineTo(6, -1.5); ctx.lineTo(4.5, 0); ctx.lineTo(6.5, 1.8); ctx.lineTo(4, 3.4); ctx.lineTo(-7, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#B9966A'; ctx.fillRect(-5.5, -2.4, 8, 1.4);
    ctx.restore();
  });
  ctx.restore();
}

function drawEmbers(ctx: CanvasRenderingContext2D, x: number, y: number, spread: number, height: number, n: number, seed: number, alpha: number) {
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const t = fract(clock * (0.45 + 0.3 * hash01(seed + i)) + hash01(seed + i * 3.3));
    const ex = x + (hash01(seed + i * 5.1) - 0.5) * spread + Math.sin(t * 6 + i) * 6 + t * height * 0.25;
    const ey = y - t * height;
    const a = alpha * (1 - t) * (0.6 + 0.4 * Math.sin(clock * 20 + i * 2.1));
    drawGlow(ctx, 'ember', ex, ey, 4.5, a);
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = t < 0.4 ? '#FFF0B0' : '#FFA040';
    ctx.fillRect(ex - 0.9, ey - 0.9, 1.8, 1.8);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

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
    ctx.fillStyle = COLORS.mortar; ctx.fillRect(8, -4.5, 2.2, 9);
    // Tube blast: white flash, lavender-tinged fire tongue, shock ring.
    if (g.mortarRecoil > 0.12) {
      const mk = clamp((g.mortarRecoil - 0.12) / 0.88, 0, 1);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 'warm', 30, 0, 22 + (1 - mk) * 12, mk);
      drawGlow(ctx, 'hot', 28, 0, 12, mk);
      ctx.globalAlpha = mk;
      ctx.fillStyle = '#FFE6A8';
      ctx.beginPath(); ctx.moveTo(24, -4); ctx.lineTo(36 + mk * 10, -7); ctx.lineTo(44 + mk * 12, 0); ctx.lineTo(36 + mk * 10, 7); ctx.lineTo(24, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFFFF4';
      ctx.beginPath(); ctx.moveTo(24, -2.4); ctx.lineTo(38 + mk * 8, 0); ctx.lineTo(24, 2.4); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `rgba(248,238,220,${mk * 0.85})`;
      ctx.lineWidth = 2.2 * mk + 0.6;
      ctx.beginPath(); ctx.ellipse(29 + (1 - mk) * 10, 0, 4 + (1 - mk) * 4, 10 + (1 - mk) * 12, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.strokeStyle = '#3A3644'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - 8, my + 14); ctx.moveTo(mx + 4, my + 2); ctx.lineTo(mx + 10, my + 14); ctx.stroke();
    // Lingering propellant smoke rolling out of the tube after each round.
    const cd = g.mortarHeat.cooldown;
    if (cd > 0 && g.mortarHeat.lock <= 0) {
      const t = 1 - cd / WEAPONS.mortar.interval;
      const tx = mx + Math.cos(mAng) * 26, ty = my + Math.sin(mAng) * 26;
      for (let i = 0; i < 4; i++) {
        const tt = clamp(t - i * 0.08, 0, 1);
        const r = 5 + tt * 14 + i * 2;
        if (tt > 0) smokePuff(ctx, 'pit', SMOKE.light, i, tx + Math.cos(mAng) * tt * 20 + i * 3, ty + Math.sin(mAng) * tt * 14 - tt * 18 - i * 4, r, 0.7 * (1 - tt));
      }
      ctx.globalAlpha = 1;
    }
  }
  // AA gun: twin barrels on a swivel with alternating recoil.
  // The sim's flash lasts 0.09 s of a 0.21 s cycle; keep a flickering bloom alive through a burst
  // (and briefly after the latest tracer left the barrel) so the gun reads as firing.
  const fresh = clamp(g.muzzleFlash / 0.09, 0, 1);
  let sinceShot = 9;
  for (const sh of g.aaShells) if (sh.alive) sinceShot = Math.min(sinceShot, WEAPONS.aa.life - sh.life);
  const active = !lost && g.status === 'active' && g.weapon === 'aa' && sw < 0.5 && !g.aaHeat.overheated;
  const firingAA = active && (fresh > 0 || (g.lastInput.fireHeld && g.aaHeat.cooldown > 0) || sinceShot < 0.4);
  const flick = reducedMotion?.matches ? 0.5 : 0.5 + 0.5 * Math.sin(clock * 97 + g.nextId * 1.7);
  const mf = Math.max(fresh, firingAA ? (0.5 + 0.3 * flick) * (1 - 0.5 * clamp(sinceShot / 0.4, 0, 1)) : 0);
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
    // Barrel heat glow: dull red -> orange -> yellow-white as the gun heats up.
    if (hot > 0.3) {
      const hk = clamp((hot - 0.3) / 0.7, 0, 1);
      const pulse = g.aaHeat.overheated ? 0.75 + 0.25 * Math.sin(clock * 14) : 1;
      const col = hk < 0.45 ? `rgba(220,52,20,${0.55 + hk})` : hk < 0.8 ? 'rgba(255,128,36,0.95)' : 'rgba(255,226,150,1)';
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (0.35 + 0.65 * hk) * pulse;
      ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(16 - recTop, -3.3); ctx.lineTo(35 - recTop, -3.3); ctx.moveTo(16 - recBot, 3.3); ctx.lineTo(35 - recBot, 3.3); ctx.stroke();
      ctx.lineCap = 'butt';
      drawGlow(ctx, hk > 0.8 ? 'gold' : 'ember', 30, 0, 12 + 10 * hk, hk * 0.8 * pulse);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#5E6B70'; ctx.strokeStyle = '#1E2428'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-10, -8, 18, 16, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3B4549'; ctx.fillRect(-14, -3, 6, 10);
    if (mf > 0.02) {
      const fx = 37 - (topActive ? recTop : recBot);
      const fy = topActive ? -3.3 : 3.3;
      const jitter = Math.sin(clock * 140 + g.nextId) * 0.16;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(jitter);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 'warm', 8, 0, 30 + mf * 18, 0.95 * mf);
      drawGlow(ctx, 'hot', 4, 0, 12 + mf * 7, mf);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      // Jagged multi-spike flash: long forward tongue, side petals, white-hot core (opaque, so it
      // stays saturated orange against a bright sky instead of washing out).
      const L = 26 + mf * 22 + flick * 7;
      ctx.fillStyle = 'rgba(120,30,8,0.55)';
      ctx.beginPath();
      ctx.moveTo(-1, -4); ctx.lineTo(7, -14 * mf - 3); ctx.lineTo(10, -5); ctx.lineTo(L * 0.6, -7.5 * mf); ctx.lineTo(L + 2, 0);
      ctx.lineTo(L * 0.6, 7.5 * mf); ctx.lineTo(10, 5); ctx.lineTo(7, 14 * mf + 3); ctx.lineTo(-1, 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,124,28,${0.95 * mf + 0.05})`;
      ctx.beginPath();
      ctx.moveTo(0, -3); ctx.lineTo(7, -12 * mf - 2); ctx.lineTo(9, -4); ctx.lineTo(L * 0.6, -6 * mf); ctx.lineTo(L, 0);
      ctx.lineTo(L * 0.6, 6 * mf); ctx.lineTo(9, 4); ctx.lineTo(7, 12 * mf + 2); ctx.lineTo(0, 3);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,214,90,${mf})`;
      ctx.beginPath(); ctx.moveTo(0, -2.2); ctx.lineTo(6, -6.5 * mf); ctx.lineTo(7, -2.4); ctx.lineTo(L * 0.72, 0); ctx.lineTo(7, 2.4); ctx.lineTo(6, 6.5 * mf); ctx.lineTo(0, 2.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,255,244,${mf})`;
      ctx.beginPath(); ctx.ellipse(4, 0, 6 + mf * 4, 2.2, 0, 0, TAU); ctx.fill();
      ctx.restore();
      // the idle barrel keeps a faint afterglow
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 'warm', 37 - (topActive ? recBot : recTop), topActive ? 3.3 : -3.3, 9, 0.35 * mf);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    ctx.restore();
    // pedestal
    ctx.fillStyle = '#3B4549'; ctx.strokeStyle = '#1C2226'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(PIVOT.x - 7, PIVOT.y + 4); ctx.lineTo(PIVOT.x + 7, PIVOT.y + 4); ctx.lineTo(PIVOT.x + 10, PIVOT.y + 18); ctx.lineTo(PIVOT.x - 10, PIVOT.y + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Gun smoke curling off the muzzles during a burst.
    if (firingAA || sinceShot < 0.9) {
      const ca = Math.cos(g.aimAngle), sa = Math.sin(g.aimAngle);
      const mxp = PIVOT.x + ca * 38, myp = PIVOT.y - sa * 38;
      const ph = clock * 2.2;
      for (let i = 0; i < 3; i++) {
        const t = fract(ph + i / 3);
        const r = 4 + t * 10;
        smokePuff(ctx, 'pit', SMOKE.light, i, mxp + ca * t * 16 - 4 * t, myp - sa * t * 16 - t * 20, r, 0.42 * (1 - t) * Math.min(1, t * 6));
      }
      ctx.globalAlpha = 1;
    }
  }
  // Chunky, shaded military gunner silhouette sliding between AA mount and mortar.
  if (!lost) {
    const gx = lerp(PIVOT.x - 14, mx - 12, sw), gy = PIVOT.y + 4 - Math.sin(sw * Math.PI) * 3;
    const outline = '#181410';
    ctx.save(); ctx.translate(gx, gy);
    ctx.fillStyle = '#4B4432'; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-7.5, -2.5, 4.2, 8.5, 1.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#355240';
    ctx.beginPath(); ctx.roundRect(-4.2, -3.5, 8.6, 12, 2.6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#24382B';
    ctx.fillRect(-3.5, -2.6, 3.2, 10.2);
    ctx.lineCap = 'round';
    ctx.strokeStyle = outline; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.moveTo(0.8, -0.8); ctx.lineTo(9.2, sw > 0.5 ? 2.2 : -3.2); ctx.stroke();
    ctx.strokeStyle = '#3B5C47'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0.8, -0.8); ctx.lineTo(9.2, sw > 0.5 ? 2.2 : -3.2); ctx.stroke();
    ctx.fillStyle = '#E2B08C'; ctx.strokeStyle = outline; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0.8, -5.6, 3.1, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1C2228'; ctx.fillRect(0.2, -7.2, 4.2, 2.1);
    ctx.fillStyle = '#E6D2A2'; ctx.fillRect(1.2, -6.8, 2.4, 1.2);
    ctx.fillStyle = '#3F5D46'; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0.2, -7.2, 4.8, Math.PI * 0.96, Math.PI * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3F5D46'; ctx.fillRect(-5.2, -7.8, 11, 1.7);
    ctx.strokeStyle = dusk > 0.45 ? 'rgba(255,198,132,0.72)' : 'rgba(240,245,220,0.62)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(-0.2, -7.5, 3.4, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.restore();
  }
  // Position lost: toppled, twisted gun on a cracked mount (charred, tips still glowing).
  if (lost) {
    ctx.save();
    ctx.fillStyle = '#1E2124'; ctx.strokeStyle = '#0C0A08'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(PIVOT.x - 10, PIVOT.y + 18); ctx.lineTo(PIVOT.x - 8, PIVOT.y + 7);
    ctx.lineTo(PIVOT.x - 1, PIVOT.y + 10); ctx.lineTo(PIVOT.x + 6, PIVOT.y + 4);
    ctx.lineTo(PIVOT.x + 11, PIVOT.y + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Gun cradle knocked over onto its side
    ctx.save(); ctx.translate(PIVOT.x + 4, PIVOT.y + 5); ctx.rotate(0.95);
    ctx.fillStyle = '#2A3034'; ctx.strokeStyle = '#0C0A08';
    ctx.beginPath(); ctx.roundRect(-9, -7, 17, 14, 4); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Two barrels: one bent down over the sandbags, one snapped and splayed upward.
    const barrel = (pts: ReadonlyArray<readonly [number, number]>, w: number) => {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0C0A08'; ctx.lineWidth = w + 2;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#353B3F'; ctx.lineWidth = w;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    };
    barrel([[PIVOT.x + 4, PIVOT.y + 4], [PIVOT.x + 20, PIVOT.y + 10], [PIVOT.x + 33, PIVOT.y + 22]], 3.4);
    barrel([[PIVOT.x + 2, PIVOT.y + 1], [PIVOT.x + 14, PIVOT.y - 9], [PIVOT.x + 21, PIVOT.y - 22]], 3);
    ctx.globalCompositeOperation = 'lighter';
    const tipPulse = 0.7 + 0.3 * Math.sin(clock * 6);
    drawGlow(ctx, 'ember', PIVOT.x + 33, PIVOT.y + 22, 8, tipPulse);
    drawGlow(ctx, 'ember', PIVOT.x + 21, PIVOT.y - 22, 7, tipPulse);
    ctx.globalCompositeOperation = 'source-over';
    // Toppled mortar tube
    ctx.save(); ctx.translate(mx - 4, my + 12); ctx.rotate(-0.32);
    ctx.fillStyle = '#2E2A36'; ctx.strokeStyle = '#0C0A08'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.roundRect(-10, -4, 22, 8, 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  // Re-draw the front sandbags over the gun bases so the pit has depth.
  const src = [assets.plateDay, assets.plateDusk];
  const { x: fx, y: fy, w: fw, h: fh } = SANDBAG_OVERLAY;
  const drawBags = (base: number) => {
    for (let i = 0; i < 2; i++) {
      const img = src[i]; if (!img) continue;
      const al = (i === 0 ? 1 : dusk) * base; if (al <= 0.001) continue;
      const sxk = img.naturalWidth / W, syk = img.naturalHeight / H;
      ctx.globalAlpha = al; ctx.drawImage(img, fx * sxk, fy * syk, fw * sxk, fh * syk, fx, fy, fw, fh);
    }
  };
  drawBags(1);
  ctx.globalAlpha = 1;

  // Warm muzzle bounce-light across sandbags and gunner while the gun is firing.
  if (mf > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'warm', PIVOT.x + 14, PIVOT.y + 6, 62, 0.45 * mf);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  if (lost) {
    // Burning ruin: charred ring, tumbled bags, a wall of fire, black smoke column, embers.
    ctx.save();
    sootHalo(ctx, BUNKER.x, BUNKER.y - 4, 92, 28, 1.3);
    ctx.globalAlpha = 1;
    const bags: ReadonlyArray<[number, number, number, number, number]> = [
      [BUNKER.x - 46, BUNKER.y + 8, 15, 7, -0.22],
      [BUNKER.x - 20, BUNKER.y + 12, 16, 7.5, 0.18],
      [BUNKER.x + 14, BUNKER.y + 10, 15, 7, -0.14],
      [BUNKER.x + 40, BUNKER.y + 7, 14, 6.5, 0.28],
      [BUNKER.x + 62, BUNKER.y + 16, 13, 6, 0.6],
    ];
    for (const [bx, by, bw, bh, rot] of bags) {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(rot);
      ctx.fillStyle = '#5E4A36'; ctx.strokeStyle = '#1E150E'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8A7052'; ctx.fillRect(-bw * 0.35, -bh * 0.3, bw * 0.7, bh * 0.28);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    const emberPulse = 0.72 + 0.28 * Math.sin(clock * 7.5) * Math.sin(clock * 3.1 + 1);
    drawGlow(ctx, 'ember', BUNKER.x, BUNKER.y + 2, 80, 0.75 * emberPulse, 0.32);
    drawGlow(ctx, 'warm', BUNKER.x, BUNKER.y - 22, 78, 0.55 * emberPulse);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    drawSmokeColumn(ctx, BUNKER.x + 8, BUNKER.y - 22, 0.71, { height: 300, width: 30, count: 8, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.95, speed: 0.2, drift: 0.45 }, 'pit');
    drawSmokeColumn(ctx, BUNKER.x - 34, BUNKER.y - 12, 0.29, { height: 180, width: 18, count: 5, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.85, speed: 0.26, drift: 0.4 }, 'pit');
    const flames: ReadonlyArray<readonly [number, number, number, number]> = [
      [-60, 6, 18, 30], [-36, 0, 28, 52], [-8, -4, 32, 68], [20, -2, 28, 58], [46, 4, 20, 38], [-22, 10, 16, 24], [34, 12, 16, 22]
    ];
    flames.forEach(([dx, dy, w, h], i) => drawFlame(ctx, BUNKER.x + dx, BUNKER.y + dy, w, h * (0.85 + 0.15 * Math.sin(clock * 2 + i)), 3.1 + i * 1.37));
    ctx.globalAlpha = 1;
    drawEmbers(ctx, BUNKER.x, BUNKER.y - 10, 110, 150, 18, 5.5, 1);
  } else {
    // Damage states. integrity 2: torn, smoking sandbags. integrity 1: the ring is on fire.
    if (g.integrity <= 2) {
      drawTornBags(ctx, SPOT_A.x, SPOT_A.y, 1.3);
      drawSmokeColumn(ctx, SPOT_A.x + 2, SPOT_A.y - 8, 0.43, {
        height: g.integrity <= 1 ? 150 : 95, width: g.integrity <= 1 ? 13 : 9, count: 7, color: g.integrity <= 1 ? SMOKE.black : SMOKE.dark, topColor: SMOKE.grey,
        alpha: g.integrity <= 1 ? 0.85 : 0.7, speed: 0.3, drift: 0.4
      }, 'pit');
      ctx.globalAlpha = 1;
    }
    if (g.integrity <= 1) {
      drawTornBags(ctx, SPOT_B.x, SPOT_B.y, 4.1);
      ctx.globalCompositeOperation = 'lighter';
      const fl = 0.8 + 0.2 * Math.sin(clock * 12) * Math.sin(clock * 4.7);
      drawGlow(ctx, 'warm', SPOT_B.x, SPOT_B.y - 12, 46, 0.6 * fl);
      ctx.globalCompositeOperation = 'source-over';
      drawSmokeColumn(ctx, SPOT_B.x + 2, SPOT_B.y - 22, 0.83, { height: 210, width: 20, count: 7, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.92, speed: 0.24, drift: 0.42 }, 'pit');
      drawFlame(ctx, SPOT_B.x - 4, SPOT_B.y + 1, 20, 30, 1.1);
      drawFlame(ctx, SPOT_B.x + 9, SPOT_B.y + 3, 16, 22, 2.7);
      drawFlame(ctx, SPOT_A.x + 2, SPOT_A.y + 2, 13, 18, 6.6);
      ctx.globalAlpha = 1;
      drawEmbers(ctx, SPOT_B.x + 4, SPOT_B.y - 8, 30, 90, 8, 2.2, 0.9);
    }
  }
  // Hit flash: sandbags blow out white-hot and the pit flares when a round lands.
  if (g.damageVignette > 0.02) {
    const dv = g.damageVignette * (reducedMotion?.matches ? 0.45 : 1);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'white', BUNKER.x + 4, BUNKER.y - 2, 86, dv * 0.75, 0.32);
    drawGlow(ctx, 'hot', BUNKER.x + 6, BUNKER.y - 10, 70 + (1 - dv) * 40, dv * 0.9);
    drawGlow(ctx, 'red', BUNKER.x + 6, BUNKER.y - 4, 110, dv * 0.55);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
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
    // Bright lavender dashed arc (friendly mortar language)
    ctx.strokeStyle = '#D2C9FF'; ctx.lineWidth = 2.2;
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
