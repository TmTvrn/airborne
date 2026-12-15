// World layer: painted plate, decals, cactus, contact shadows and the final colour grade.
import { assets, drawSpriteAt } from '../assets.js';
import { BUNKER, CACTUS, GROUND_Y, H, W, groundAt } from '../config.js';
import { clamp } from '../collision.js';
import type { Game } from '../game.js';
import { TAU, clock, pos, duskFilter, getPuff, star } from './common.js';

export function drawPlateWithBleed(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
  const pad = 10, iw = img.naturalWidth, ih = img.naturalHeight;
  ctx.drawImage(img, 0, 0, W, H);
  // Clamped edge strips prevent black borders during unified world camera shake without zooming.
  ctx.drawImage(img, 0, 0, iw, 2, -pad, -pad, W + pad * 2, pad);
  ctx.drawImage(img, 0, ih - 2, iw, 2, -pad, H, W + pad * 2, pad);
  ctx.drawImage(img, 0, 0, 2, ih, -pad, 0, pad, H);
  ctx.drawImage(img, iw - 2, 0, 2, ih, W, 0, pad, H);
}

export function drawBackdrop(ctx: CanvasRenderingContext2D, dusk: number) {
  if (assets.plateDay) drawPlateWithBleed(ctx, assets.plateDay);
  else {
    const pad = 10;
    const gr = ctx.createLinearGradient(0, -pad, 0, GROUND_Y); gr.addColorStop(0, '#3C74B5'); gr.addColorStop(1, '#F2D3A0');
    ctx.fillStyle = gr; ctx.fillRect(-pad, -pad, W + pad * 2, H + pad * 2);
    ctx.fillStyle = '#D9A86A'; ctx.fillRect(-pad, GROUND_Y - 80, W + pad * 2, 90);
    ctx.fillStyle = '#5A3A28'; ctx.fillRect(-pad, GROUND_Y + 8, W + pad * 2, H + pad);
    drawKnollFallback(ctx);
  }
  if (assets.plateDusk && dusk > 0.001) { ctx.globalAlpha = dusk; drawPlateWithBleed(ctx, assets.plateDusk); ctx.globalAlpha = 1; }
}

export function drawKnollFallback(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#9A6B45'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= 430; x += 10) ctx.lineTo(x, groundAt(x)); ctx.lineTo(430, H); ctx.closePath(); ctx.fill();
}

export function drawDecals(ctx: CanvasRenderingContext2D, g: Game) {
  for (const d of g.decals) {
    const a = Math.min(1, d.life / 6) * (d.kind === 'wreck' ? 0.92 : 0.78);
    const r = d.r;
    const nearBunkerLost = g.status === 'lost' && d.kind === 'scorch' && Math.hypot(d.x - BUNKER.x, d.y - BUNKER.y) < 115;

    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(d.x, d.y + 2);

    // Sunlit displaced desert sand crater rim (berm)
    ctx.save();
    ctx.scale(1, 0.27);
    const rim = ctx.createRadialGradient(0, 0, r * 0.45, 0, 0, r * 1.18);
    rim.addColorStop(0, 'rgba(92,62,40,0)');
    rim.addColorStop(0.55, 'rgba(186,138,88,0.62)');
    rim.addColorStop(0.82, 'rgba(216,168,112,0.42)');
    rim.addColorStop(1, 'rgba(216,168,112,0)');
    ctx.fillStyle = rim;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.18, 0, TAU); ctx.fill();

    // Recessed warm-umber crater bowl (never pitch-black ink)
    const bowl = ctx.createRadialGradient(0, -r * 0.08, 0, 0, 0, r * 0.85);
    bowl.addColorStop(0, d.kind === 'crater' ? 'rgba(66,44,30,0.88)' : 'rgba(54,36,26,0.86)');
    bowl.addColorStop(0.55, 'rgba(90,58,38,0.68)');
    bowl.addColorStop(1, 'rgba(90,58,38,0)');
    ctx.fillStyle = bowl;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, TAU); ctx.fill();

    // Crisp inner crater rim lip highlight along bottom edge
    ctx.strokeStyle = 'rgba(224,180,126,0.38)';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

    // Glowing ember core while fresh (scorch, wreck, or fresh crater)
    const emberFade = d.kind === 'crater' ? clamp((d.life - 10) / 14, 0, 0.55) : clamp(d.life / 16, 0.2, 1);
    if (emberFade > 0.05) {
      const pulse = 0.72 + 0.28 * Math.sin(clock * 7 + d.seed * 3.1);
      const em = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.42);
      em.addColorStop(0, `rgba(255,210,115,${0.75 * emberFade * pulse})`);
      em.addColorStop(0.45, `rgba(236,92,34,${0.55 * emberFade * pulse})`);
      em.addColorStop(1, 'rgba(200,50,20,0)');
      ctx.fillStyle = em;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, TAU); ctx.fill();
    }
    ctx.restore();

    if (nearBunkerLost) {
      // Shattered sandbags + spilled sand + bent broken AA gun barrel
      const bags = [
        [-22, -2, 14, 6, -0.18], [-8, -5, 13, 6, 0.22], [10, -3, 15, 6, -0.12],
        [24, 0, 12, 5.5, 0.3], [-15, 2, 13, 5.5, 0.1]
      ] as const;
      for (const [bx, by, bw, bh, rot] of bags) {
        ctx.save(); ctx.translate(bx, by); ctx.rotate(rot);
        ctx.fillStyle = '#8C6C49'; ctx.strokeStyle = '#3A281A'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 2.5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#B8956A'; ctx.fillRect(-bw * 0.32, -bh * 0.35, bw * 0.64, bh * 0.3);
        ctx.restore();
      }
      // Bent broken gun barrel jutting from the ruined pit
      ctx.save();
      ctx.strokeStyle = '#2B2524'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(14, -14); ctx.lineTo(28, -9); ctx.stroke();
      ctx.strokeStyle = '#6A615B'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-5, -3); ctx.lineTo(14, -14.5); ctx.lineTo(27, -9.8); ctx.stroke();
      ctx.restore();
    }

    if (d.kind === 'wreck') {
      const s = d.seed;
      const flip = (Math.floor(s * 10) & 1) === 0 ? 1 : -1;
      ctx.save();
      ctx.scale(flip, 1);
      // Broken tank treads & bogie wheels
      ctx.fillStyle = '#2D231E'; ctx.strokeStyle = '#191310'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(-20, -4.5, 40, 6.5, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#524238';
      for (let i = -14; i <= 14; i += 7) { ctx.beginPath(); ctx.arc(i, -1, 2.1, 0, TAU); ctx.fill(); }
      // Tilted charred armored hull
      ctx.fillStyle = '#3F3128'; ctx.strokeStyle = '#1B1411'; ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-18, -4); ctx.lineTo(-13, -11.5); ctx.lineTo(14, -10.5); ctx.lineTo(19, -4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Sunlit scorched armor edge highlight
      ctx.strokeStyle = '#7E6553'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-12, -10.8); ctx.lineTo(13, -9.8); ctx.stroke();
      // Dislodged cracked turret
      ctx.save(); ctx.translate(-3, -12); ctx.rotate(-0.22);
      ctx.fillStyle = '#4B3A2F'; ctx.strokeStyle = '#1B1411'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-9, 1); ctx.lineTo(-6, -6.5); ctx.lineTo(7, -6); ctx.lineTo(10, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Angled/bent broken cannon barrel
      ctx.strokeStyle = '#231C18'; ctx.lineWidth = 3.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-7, -3.2); ctx.lineTo(-24, -7.5); ctx.stroke();
      ctx.strokeStyle = '#6E5A4C'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-7, -3.8); ctx.lineTo(-23, -8); ctx.stroke();
      ctx.restore();
      // Flickering internal engine-deck ember glow
      const ep = 0.55 + 0.45 * Math.sin(clock * 12 + s * 5);
      ctx.fillStyle = `rgba(255,148,54,${0.75 * ep})`;
      ctx.beginPath(); ctx.ellipse(5, -10, 4.5, 2, -0.1, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(255,235,165,${0.7 * ep})`;
      ctx.beginPath(); ctx.ellipse(5, -10, 2.1, 1, -0.1, 0, TAU); ctx.fill();
      ctx.restore();

      // Lingering contoured warm-taupe smoke column (never pitch-black ink)
      if (d.life > 14) {
        const puff = getPuff('rgba(108,92,80,0.34)');
        const rimPuff = getPuff('rgba(196,172,148,0.22)');
        const fade = Math.min(1, (d.life - 14) / 6);
        for (let i = 0; i < 6; i++) {
          const t = (clock * 0.22 + i / 6 + s) % 1;
          const sy = -10 - t * 76, sx = Math.sin(t * 4 + s) * 6 + t * 18, rad = 5 + t * 15;
          ctx.globalAlpha = (1 - t) * fade * a;
          ctx.drawImage(puff, sx - rad, sy - rad, rad * 2, rad * 2);
          ctx.drawImage(rimPuff, sx - rad * 0.9, sy - rad * 1.08, rad * 1.5, rad * 1.5);
        }
      }
    }
    ctx.restore();
  }
}

export function drawCactus(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const s = assets.sprites.cactus;
  const x = CACTUS.x, y = CACTUS.y + 2;
  const ch = s ? s.h : 58;

  // Grounded soft directional cast shadow stretching across the desert sand
  ctx.save();
  const shadowLen = 28 + dusk * 22;
  ctx.fillStyle = `rgba(42,22,12,${0.26 + dusk * 0.08})`;
  ctx.beginPath();
  ctx.ellipse(x - shadowLen * 0.42, y + 1.5, shadowLen * 0.65, 5.2, -0.05, 0, TAU);
  ctx.fill();
  // Tight root ambient occlusion contact shadow
  ctx.fillStyle = 'rgba(34,18,10,0.38)';
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 11, 3.2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  if (s) {
    drawSpriteAt(ctx, s, x, y - s.h / 2, 0, false, duskFilter(dusk));
  } else {
    ctx.save();
    ctx.fillStyle = dusk > 0.35 ? '#486836' : '#3F7A3A';
    ctx.strokeStyle = '#1E3A1C'; ctx.lineWidth = 2;
    const part = (px: number, py: number, w: number, h: number) => { ctx.beginPath(); ctx.roundRect(px, py, w, h, w / 2); ctx.fill(); ctx.stroke(); };
    part(x - 6, y - 58, 12, 58); part(x - 22, y - 40, 9, 22); part(x - 22, y - 24, 18, 8); part(x + 12, y - 48, 9, 24); part(x + 4, y - 30, 17, 8);
    ctx.restore();
  }

  // Subtle warm sunset rim highlight when dusk sets in
  if (dusk > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rimGrad = ctx.createLinearGradient(x - 14, y - ch, x + 16, y);
    rimGrad.addColorStop(0, `rgba(255,165,85,${0.22 * dusk})`);
    rimGrad.addColorStop(0.5, `rgba(255,115,90,${0.12 * dusk})`);
    rimGrad.addColorStop(1, 'rgba(255,115,90,0)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath(); ctx.ellipse(x + 2, y - ch * 0.52, 13, ch * 0.44, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  if (g.christmas) {
    const h = ch, cols = ['#FF4040', '#FFD040', '#40C0FF', '#FF80FF'];
    for (let i = 0; i < 9; i++) {
      const tw = 0.5 + 0.5 * Math.sin(clock * 4 + i * 1.7);
      ctx.fillStyle = cols[i % 4]!; ctx.globalAlpha = 0.6 + tw * 0.4;
      ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.3) * 9, y - 8 - (i / 9) * (h - 14), 2.4, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = '#FFE070'; star(ctx, x, y - h - 4, 6);
  }
}

export function drawShadows(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  ctx.fillStyle = 'rgba(40,20,10,0.22)';
  const shadow = (x: number, y: number, w: number) => {
    const gy = groundAt(x), h = gy - y; if (h < 0) return;
    const k = clamp(1 - h / 420, 0.15, 1);
    ctx.globalAlpha = k; ctx.beginPath(); ctx.ellipse(x - h * 0.12, gy + 1, w * (0.6 + 0.4 * k), 2.5 + 2 * k, 0, 0, TAU); ctx.fill();
  };
  for (const c of g.aircraft) { if (c.kind === 'jet' && c.state === 'warning') continue; const p = pos(c, a); shadow(p.x, p.y, c.kind === 'transport' ? 70 : 34); }
  for (const t of g.troopers) if (t.state === 'parachute' || t.state === 'hardFall' || t.state === 'falling') { const p = pos(t, a); shadow(p.x, p.y, 8); }
  for (const m of g.mines) if (m.alive) { const p = pos(m, a); shadow(p.x, p.y, 12); }
  for (const t of g.tanks) if (t.state === 'descending' || t.state === 'hardFall') { const p = pos(t, a); shadow(p.x, p.y, 24); }
  ctx.globalAlpha = 1;
}

export function drawGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  // Warm golden-amber sunset light bloom during relief climax
  if (g.status === 'relief') {
    const rk = clamp(g.statusTimer / 1.4, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bloom = ctx.createRadialGradient(W * 0.22, H * 0.22, 20, W * 0.35, H * 0.32, W * 0.82);
    bloom.addColorStop(0, `rgba(255,214,120,${0.26 * rk})`);
    bloom.addColorStop(0.45, `rgba(255,154,68,${0.14 * rk})`);
    bloom.addColorStop(1, 'rgba(255,110,48,0)');
    ctx.fillStyle = bloom; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  // warm sun haze + vignette
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.5, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(25,10,20,${0.32 + dusk * 0.15})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  if (g.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = g.flash * 0.35; ctx.fillStyle = g.flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  if (g.damageVignette > 0) {
    const r = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
    r.addColorStop(0, 'rgba(255,40,70,0)'); r.addColorStop(1, `rgba(255,40,70,${g.damageVignette * 0.5})`); ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  }
  if (g.integrity === 1 && g.status === 'active') {
    const k = 0.5 + 0.5 * Math.sin(clock * 5);
    const r = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.9);
    r.addColorStop(0, 'rgba(255,40,70,0)'); r.addColorStop(1, `rgba(255,40,70,${0.12 + 0.1 * k})`); ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  }
}
