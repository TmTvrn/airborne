// The player position: guns, crew, sandbags and the pit's damage states.
import { assets } from '../../assets.js';
import { clamp, lerp, smoothstep } from '../../collision.js';
import { BUNKER, COLORS, MORTAR_ORIGIN, PIVOT, SANDBAG_OVERLAY, W, WEAPONS } from '../../config.js';
import type { Game } from '../../game.js';
import { BEDROCK_Y, SMOKE, clock, drawFlame, drawGlow, drawLightPool, drawSmokeColumn, fract, getFlash, hash01, mixHeat, reducedMotion, smokePuff } from '../common.js';
import { TAU } from '../hud/theme.js';
import { drawStatusUnderlay } from '../world/defeat-grade.js';
import { drawPlateClip, regradePlateClip } from '../world/live-grade.js';
import { drawAlarmBeacon } from './beacon.js';
import { drawCrewman } from './crew.js';
import { drawHeroBeat, drawRuinBlasts } from './ruin-blast.js';
import { drawRuin } from './ruin.js';
import { bagFrontPath, drawEmbers, drawTornBags, platePatch } from './sandbags.js';

// Damage spots on the sandbag ring (match the sim's smoke emitters at BUNKER.x - 40 + i * 38).
const SPOT_A = { x: BUNKER.x - 40, y: BUNKER.y + 4 } as const;

const SPOT_B = { x: BUNKER.x + 36, y: BUNKER.y + 4 } as const;

export function drawBunker(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const lost = g.status === 'lost';
  // Damage smoke rises from behind the guns and crew (drawn first), so a defender is never swallowed
  // into a dark blob by the column over a breach, and the muzzle bloom stays clean; torn bags and
  // flames go in front of the bags below.
  const settle = g.status === 'relief' ? smoothstep(0, 2.2, g.statusTimer) : 0, burn = 1 - settle;
  if (!lost) {
    if (g.integrity <= 2 && burn > 0.02) {
      drawSmokeColumn(ctx, SPOT_A.x + 2, SPOT_A.y - 8, 0.43, {
        height: g.integrity <= 1 ? 150 : 95, width: g.integrity <= 1 ? 13 : 9, count: 7, color: g.integrity <= 1 ? SMOKE.black : SMOKE.dark, topColor: SMOKE.grey,
        alpha: (g.integrity <= 1 ? 0.85 : 0.7) * burn, speed: 0.3, drift: 0.4
      }, 'pit');
      ctx.globalAlpha = 1;
    }
    if (g.integrity <= 1 && burn > 0.02) {
      drawSmokeColumn(ctx, SPOT_B.x + 2, SPOT_B.y - 22, 0.83, { height: 210, width: 20, count: 7, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.92 * burn, speed: 0.24, drift: 0.42 }, 'pit');
      ctx.globalAlpha = 1;
    }
    if (settle > 0.02 && g.integrity <= 2) {
      // Smouldering: a thin pale wisp curling off each breach.
      drawSmokeColumn(ctx, SPOT_A.x + 1, SPOT_A.y - 5, 0.37, { height: 70, width: 4.5, count: 4, color: SMOKE.grey, topColor: SMOKE.light, alpha: 0.5 * settle, speed: 0.32, drift: 0.55 }, 'none');
      if (g.integrity <= 1) drawSmokeColumn(ctx, SPOT_B.x + 1, SPOT_B.y - 5, 0.61, { height: 80, width: 5, count: 4, color: SMOKE.grey, topColor: SMOKE.light, alpha: 0.5 * settle, speed: 0.3, drift: 0.6 }, 'none');
      ctx.globalAlpha = 1;
    }
  }
  const sw = g.switchAnim;
  // Mortar tube: sits left of the AA mount, angle follows the actual ballistic solution.
  const sol = g.mortarSolution(g.mortarTargetX);
  const mAng = Math.atan2(sol.vy, sol.vx);
  const mx = MORTAR_ORIGIN.x, my = MORTAR_ORIGIN.y;
  if (!lost) {
    // Tube kick: the round's recoil drives the tube back down its own axis and dips the bipod.
    const mk0 = g.mortarRecoil, kickBack = (mk0 > 0.5 ? 1 : mk0 * 2) * 4.5;
    if (mk0 > 0.05) {
      // Dust slapped off the baseplate by the kick.
      for (let i = 0; i < 2; i++) smokePuff(ctx, 'pit', SMOKE.dust, i + 3, mx - 6 + i * 12 + (1 - mk0) * (i ? 8 : -8), my + 12 - (1 - mk0) * 6, 4 + (1 - mk0) * 7, 0.55 * mk0);
      ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.translate(mx - Math.cos(mAng) * kickBack, my - Math.sin(mAng) * kickBack + mk0 * 2.4); ctx.rotate(mAng);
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
  const firingAA = active && (fresh > 0 || (g.lastInput.fireHeld && g.aaHeat.cooldown > 0) || sinceShot < 0.55);
  const flick = reducedMotion?.matches ? 0.5 : 0.5 + 0.5 * Math.sin(clock * 97 + g.nextId * 1.7);
  const mf = Math.max(fresh, firingAA ? (0.55 + 0.3 * flick) * (1 - 0.5 * clamp(sinceShot / 0.55, 0, 1)) : 0);
  // Visual recoil: the sim's kick (1 at a shot, gone in ~0.09 s) stretched by the newest tracer's
  // age, so most frames of a burst catch the barrel thrown back and the cradle rocked up.
  const kickT = firingAA || fresh > 0 ? clamp(1 - sinceShot / 0.15, 0, 1) : 0;
  const kick = reducedMotion?.matches ? g.aaRecoil * 0.5 : Math.max(g.aaRecoil, kickT ** 0.7);
  if (!lost) {
    const topActive = (g.nextId & 1) === 0;
    const recTop = kick * (topActive ? 9 : 2);
    const recBot = kick * (topActive ? 2 : 9);
    const hot = g.aaHeat.value;
    ctx.save(); ctx.translate(PIVOT.x, PIVOT.y + kick * 0.8); ctx.rotate(-g.aimAngle - kick * 0.07); ctx.translate(-kick * 3, 0);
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
      // Star bloom, re-rolled for every round (ray lengths, spread, tilt) so a burst flickers instead
      // of stamping one decal: a long forward spike, two forward diagonals and two side spikes, each a
      // sharp wedge with a dark-red rim, an orange body and a white-hot heart (opaque, so it holds
      // against a bright sky), over a soft warm bloom.
      const shot = g.nextId, rr = (i: number) => hash01(shot * 0.917 + i * 3.71);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate((rr(0) - 0.5) * 0.24);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 'warm', 12, 0, 42 + mf * 24, 0.95 * mf);
      drawGlow(ctx, 'hot', 6, 0, 17 + mf * 10, mf);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      const L0 = 44 + mf * 22 + flick * 8, side = 17 + mf * 9;
      const rays: ReadonlyArray<readonly [number, number, number]> = [
        [0, L0, 4.8],
        [0.48 + 0.18 * rr(1), L0 * (0.44 + 0.2 * rr(2)), 3.6], [-(0.48 + 0.18 * rr(3)), L0 * (0.44 + 0.2 * rr(4)), 3.6],
        [1.5 + 0.25 * rr(5), side * (0.8 + 0.4 * rr(6)), 3.2], [-(1.5 + 0.25 * rr(7)), side * (0.8 + 0.4 * rr(8)), 3.2]
      ];
      const star = (kl: number, kw: number, core: number) => {
        ctx.beginPath();
        for (const [a, L, w] of rays) {
          const ca = Math.cos(a), sa = Math.sin(a), ww = w * kw;
          ctx.moveTo(2 * ca - sa * ww, 2 * sa + ca * ww); ctx.lineTo(L * kl * ca, L * kl * sa); ctx.lineTo(2 * ca + sa * ww, 2 * sa - ca * ww); ctx.closePath();
        }
        ctx.moveTo(4 + core, 0); ctx.arc(4, 0, core, 0, TAU);
        ctx.fill();
      };
      // (Opacity stays high through a burst: the star must read in a still, not only at the shot frame.)
      const so = Math.min(1, 0.5 + 0.7 * mf);
      ctx.fillStyle = `rgba(110,24,6,${0.6 * so})`; star(1.08, 1.6, 8 + mf * 3);
      ctx.fillStyle = `rgba(255,124,28,${so})`; star(1, 1, 6.5 + mf * 3);
      ctx.fillStyle = `rgba(255,222,110,${so})`; star(0.74, 0.62, 5 + mf * 2.5);
      ctx.fillStyle = `rgba(255,255,246,${so})`; star(0.46, 0.34, 3.6 + mf * 2);
      // White-hot starburst bloom at the muzzle (soft additive sprite).
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, mf);
      const fr = 15 + mf * 9;
      ctx.drawImage(getFlash(), 4 - fr, -fr, fr * 2, fr * 2);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.restore();
      // the idle barrel keeps a faint afterglow
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 'warm', 37 - (topActive ? recBot : recTop), topActive ? 3.3 : -3.3, 9, 0.35 * mf);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    ctx.restore();
    // pedestal (jolts down under each shot)
    const pj = kick * 0.9;
    ctx.fillStyle = '#3B4549'; ctx.strokeStyle = '#1C2226'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(PIVOT.x - 7, PIVOT.y + 4 + pj); ctx.lineTo(PIVOT.x + 7, PIVOT.y + 4 + pj); ctx.lineTo(PIVOT.x + 10, PIVOT.y + 18); ctx.lineTo(PIVOT.x - 10, PIVOT.y + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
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
  // Crew: the gunner slides between AA mount and mortar; a spotter glasses the field from the
  // left of the pit, standing clear of the left breach. Drawn a touch larger than enemy infantry
  // (~28 px above the bags: the player's own position needs presence), crisp outlines and cyan
  // accents. In the relief both stand up and cheer.
  const gx = lerp(PIVOT.x - 15, mx - 13, sw) - kick * 1.2 * (1 - sw), gy0 = PIVOT.y + 17 - Math.sin(sw * Math.PI) * 3 + kick * 1.1 * (1 - sw);
  if (!lost) {
    // (1.2: about 36 px, so the crew reads at the size of the enemy infantry on the near lanes.)
    const sc = 1.2;
    const cheer = g.status === 'relief';
    const hop = (ph: number) => (cheer ? -Math.abs(Math.sin(clock * 5.2 + ph)) * 3.4 : 0);
    // Spotter (crouches while the mortar is laid, glasses the field otherwise; fists up in the relief)
    const sx = BUNKER.x - 52, sy = BUNKER.y + 3 + (cheer ? -1 : sw * 3) + Math.sin(clock * 1.7) * 0.4 + hop(1.3);
    ctx.save(); ctx.translate(sx, sy); ctx.scale(sc, sc);
    drawCrewman(ctx, cheer ? 3 : sw > 0.5 ? 2 : 1, dusk, cheer ? Math.sin(clock * 10.4 + 1.3) * 2 : 0);
    ctx.restore();
    // Gunner (in the relief he steps back off the gun, helmet off and waved overhead)
    // (Feet a touch lower and back, so at this scale the gunner's hands still find the gun.)
    ctx.save(); ctx.translate(gx - (cheer ? 4 : 3), gy0 + 4 + hop(0)); ctx.scale(sc, sc);
    drawCrewman(ctx, cheer ? 4 : sw > 0.5 ? 2 : 0, dusk, cheer ? Math.sin(clock * 7.6) * 3 : sw > 0.5 ? 0 : Math.sin(g.aimAngle) * 6);
    ctx.restore();
  }
  // Re-draw the front sandbags over the gun bases so the pit has depth: the baked, graded plate's
  // own pixels inside the bag silhouette (plus this frame's live world light), so the patch matches
  // the world exactly; raw plate patches + a re-applied grade only without a baked plate.
  if (!drawPlateClip(ctx, bagFrontPath())) {
    const src = [assets.plateDay, assets.plateDusk];
    const { x: fx, y: fy, w: fw, h: fh } = SANDBAG_OVERLAY;
    const duskOnly = !!assets.plateDusk && dusk >= 0.97; // same blend as drawBackdrop
    for (let i = 0; i < 2; i++) {
      const img = src[i]; if (!img || (i === 0 && duskOnly)) continue;
      const al = i === 0 ? 1 : duskOnly ? 1 : dusk; if (al <= 0.001) continue;
      ctx.globalAlpha = al; ctx.drawImage(platePatch(img, i), fx, fy, fw, fh);
    }
    ctx.globalAlpha = 1;
    regradePlateClip(ctx, bagFrontPath());
  }
  ctx.save(); ctx.clip(bagFrontPath()); drawStatusUnderlay(ctx, g); ctx.restore();
  if (g.status === 'active' && g.integrity === 1) drawAlarmBeacon(ctx);

  // Muzzle light-cast: each round throws a warm pool across the sandbag tops and lights the gunner.
  if (mf > 0.02 && !lost) {
    ctx.globalCompositeOperation = 'lighter';
    const lc = 0.3 + 0.5 * mf;
    drawLightPool(ctx, PIVOT.x + 6, BUNKER.y - 7, 100, 0.7 * lc, 0.3);
    drawGlow(ctx, 'warm', gx + 3, gy0 - 17, 30, 0.5 * lc);
    drawGlow(ctx, 'warm', PIVOT.x + 22, PIVOT.y + 2, 52, 0.45 * lc);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  if (lost) {
    // Burning ruin: stacked secondary blasts, the torn-loose barrel, thrown sandbags and crew,
    // real flames over a fire-lit smoke column, and the fire lighting the sandbags and slope.
    const t = g.statusTimer;
    drawRuin(ctx, g, mx, my);
    ctx.save();
    ctx.beginPath(); ctx.rect(-20, 0, W + 40, BEDROCK_Y); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const emberPulse = 0.78 + 0.22 * Math.sin(clock * 7.5) * Math.sin(clock * 3.1 + 1);
    drawLightPool(ctx, BUNKER.x + 14, BUNKER.y + 14, 170, (0.42 + 0.3 * dusk) * emberPulse, 0.3);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    drawSmokeColumn(ctx, BUNKER.x + 8, BUNKER.y - 30, 0.71, { height: 300, width: 30, count: 8, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.95, speed: 0.2, drift: 0.45, fireLit: true }, 'pit');
    drawSmokeColumn(ctx, BUNKER.x - 38, BUNKER.y - 16, 0.29, { height: 170, width: 16, count: 5, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.8, speed: 0.26, drift: 0.4 }, 'pit');
    const flames: ReadonlyArray<readonly [number, number, number, number]> = [[-46, 4, 26, 44], [-12, -2, 34, 72], [22, 0, 30, 60], [50, 6, 22, 40]];
    flames.forEach(([dx, dy, w, h], i) => drawFlame(ctx, BUNKER.x + dx, BUNKER.y + dy, w, h * (0.88 + 0.12 * Math.sin(clock * 2 + i)), 3.1 + i * 1.37));
    ctx.globalAlpha = 1;
    drawRuinBlasts(ctx, t);
    drawHeroBeat(ctx, t);
    drawEmbers(ctx, BUNKER.x, BUNKER.y - 10, 120, 170, 22, 5.5, 1);
  } else {
    // Damage states. integrity 2: torn, smoking sandbags. integrity 1: the ring is on fire.
    // Once the relief wing arrives the fires die down to smouldering wisps: victory must not look
    // like the position burning. (Their smoke columns were drawn behind the crew above.)
    if (g.integrity <= 2) drawTornBags(ctx, SPOT_A.x, SPOT_A.y, 1.3, dusk);
    if (g.integrity <= 1) {
      drawTornBags(ctx, SPOT_B.x, SPOT_B.y, 4.1, dusk);
      if (burn > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        const fl = 0.8 + 0.2 * Math.sin(clock * 12) * Math.sin(clock * 4.7);
        drawGlow(ctx, 'warm', SPOT_B.x, SPOT_B.y - 12, 40, 0.55 * fl * burn);
        ctx.globalCompositeOperation = 'source-over';
        drawFlame(ctx, SPOT_B.x - 4, SPOT_B.y + 1, 20, 30 * burn, 1.1, burn);
        drawFlame(ctx, SPOT_B.x + 9, SPOT_B.y + 3, 16, 22 * burn, 2.7, burn);
        drawFlame(ctx, SPOT_A.x + 4, SPOT_A.y + 2, 13, 18 * burn, 6.6, burn);
        ctx.globalAlpha = 1;
        drawEmbers(ctx, SPOT_B.x + 4, SPOT_B.y - 8, 30, 90, 8, 2.2, 0.9 * burn);
      }
    }
    if (settle > 0.02 && g.integrity <= 1) { drawEmbers(ctx, SPOT_B.x, SPOT_B.y - 3, 14, 26, 3, 7.7, 0.55 * settle); ctx.globalAlpha = 1; }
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
