import { assets, drawSpriteAt, type Sprite } from './assets.js';
import { BUNKER, CACTUS, COLORS, GROUND_Y, H, MISSION_SECONDS, MORTAR_ORIGIN, PHASES, PIVOT, RALLY_X, RIBBONS, SANDBAG_OVERLAY, UNITS, W, WEAPONS, groundAt } from './config.js';
import { clamp, lerp, smoothstep } from './collision.js';
import type { Game } from './game.js';
import type { Aircraft, Kinematic, Particle, Tank, Trooper } from './types.js';

const TAU = Math.PI * 2;
let clock = 0;
const pos = (k: Kinematic, a: number) => ({ x: lerp(k.px, k.x, a), y: lerp(k.py, k.y, a) });

// Pre-rendered radial puff sprites eliminate hundreds of per-frame CanvasGradient allocations.
// Cleared on canvas contextrestored so evicted offscreen canvases are rebuilt automatically.
const PUFF_SIZE = 64;
const puffCache = new Map<string, HTMLCanvasElement>();
export function resetRenderCaches() { puffCache.clear(); }
function clearColor(c: string) {
  if (c.startsWith('rgba(')) return c.replace(/,\s*[\d.]+\)$/, ',0)');
  if (c.startsWith('rgb(')) return c.replace(/^rgb\(/, 'rgba(').replace(/\)$/, ',0)');
  if (c.startsWith('#') && (c.length === 7 || c.length === 4)) {
    const hex = c.length === 4 ? c[1]! + c[1]! + c[2]! + c[2]! + c[3]! + c[3]! : c.slice(1);
    const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return `rgba(${r},${g},${b},0)`;
  }
  return 'rgba(0,0,0,0)';
}
const FONT_DISPLAY = '"Impact", "Arial Narrow", "Franklin Gothic Heavy", system-ui, sans-serif';

function duskFilter(dusk: number, extra = ''): string {
  if (dusk <= 0.05) return extra;
  const warm = `sepia(${(dusk * 0.28).toFixed(2)}) saturate(${(1 + dusk * 0.34).toFixed(2)}) hue-rotate(${(-dusk * 9).toFixed(1)}deg) brightness(${(1 - dusk * 0.08).toFixed(2)})`;
  return extra ? `${extra} ${warm}` : warm;
}

function getPuff(color: string, fire = false): HTMLCanvasElement {
  const key = fire ? 'fire' : color;
  let c = puffCache.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = PUFF_SIZE; c.height = PUFF_SIZE;
  const pctx = c.getContext('2d');
  if (pctx) {
    const half = PUFF_SIZE / 2;
    const gr = pctx.createRadialGradient(half, half, 0, half, half, half);
    if (fire) {
      gr.addColorStop(0, 'rgba(255,248,208,0.95)');
      gr.addColorStop(0.45, 'rgba(255,176,58,0.82)');
      gr.addColorStop(0.78, 'rgba(232,74,36,0.45)');
      gr.addColorStop(1, 'rgba(200,50,20,0)');
    } else {
      gr.addColorStop(0, color);
      gr.addColorStop(0.58, color);
      gr.addColorStop(1, clearColor(color));
    }
    pctx.fillStyle = gr; pctx.fillRect(0, 0, PUFF_SIZE, PUFF_SIZE);
  }
  puffCache.set(key, c);
  return c;
}

const reducedMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

export function render(ctx: CanvasRenderingContext2D, g: Game, alpha: number, scaleX: number, scaleY: number, dt: number, showCursor = true, showHud = true) {
  clock += dt;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const dusk = duskAmount(g);
  const amp = reducedMotion?.matches ? 0 : g.shake * g.shake;
  const sx = amp > 0.001 ? (Math.sin(g.shakePhase) * 0.65 + Math.sin(g.shakePhase * 1.73 + 1.1) * 0.35) * amp * 6 : 0;
  const sy = amp > 0.001 ? (Math.cos(g.shakePhase * 1.29 + 0.7) * 0.65 + Math.sin(g.shakePhase * 2.11) * 0.35) * amp * 4.5 : 0;
  ctx.save(); ctx.translate(sx, sy);
  drawBackdrop(ctx, dusk);
  drawDecals(ctx, g);
  drawCactus(ctx, g, dusk);
  drawShadows(ctx, g, alpha);
  drawRallyMarker(ctx, g);
  drawTanks(ctx, g, alpha, dusk);
  drawTroopers(ctx, g, alpha, dusk);
  drawMines(ctx, g, alpha);
  drawAircraft(ctx, g, alpha, dusk);
  drawFriendlies(ctx, g, alpha, dusk);
  drawProjectiles(ctx, g, alpha);
  drawExplosions(ctx, g);
  drawParticles(ctx, g, alpha, false);
  drawBunker(ctx, g, dusk);
  drawParticles(ctx, g, alpha, true);
  drawAimAids(ctx, g);
  drawWarnings(ctx, g);
  ctx.restore();
  drawGrade(ctx, g, dusk);
  if (showHud) drawHud(ctx, g);
  drawCaption(ctx, g);
  if (showHud) drawFooter(ctx, g);
  drawStatus(ctx, g);
  if (showCursor) drawCursor(ctx, g);
}

function duskAmount(g: Game) { return smoothstep(0.18, 1, g.elapsed / MISSION_SECONDS); }

// ---- world --------------------------------------------------------------------
function drawPlateWithBleed(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
  const pad = 10, iw = img.naturalWidth, ih = img.naturalHeight;
  ctx.drawImage(img, 0, 0, W, H);
  // Clamped edge strips prevent black borders during unified world camera shake without zooming.
  ctx.drawImage(img, 0, 0, iw, 2, -pad, -pad, W + pad * 2, pad);
  ctx.drawImage(img, 0, ih - 2, iw, 2, -pad, H, W + pad * 2, pad);
  ctx.drawImage(img, 0, 0, 2, ih, -pad, 0, pad, H);
  ctx.drawImage(img, iw - 2, 0, 2, ih, W, 0, pad, H);
}
function drawBackdrop(ctx: CanvasRenderingContext2D, dusk: number) {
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
function drawKnollFallback(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#9A6B45'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= 430; x += 10) ctx.lineTo(x, groundAt(x)); ctx.lineTo(430, H); ctx.closePath(); ctx.fill();
}

function drawDecals(ctx: CanvasRenderingContext2D, g: Game) {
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

function drawCactus(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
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
function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
}

function drawShadows(ctx: CanvasRenderingContext2D, g: Game, a: number) {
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

function drawRallyMarker(ctx: CanvasRenderingContext2D, g: Game) {
  const n = g.troopers.filter(t => t.state === 'rallied' || t.state === 'windup').length;
  if (n === 0) return;
  const need = g.banzaiSize();
  ctx.save(); ctx.translate(RALLY_X + 30, GROUND_Y + 14);
  for (let i = 0; i < need; i++) { ctx.fillStyle = i < n ? COLORS.hostile : 'rgba(255,240,220,0.25)'; ctx.beginPath(); ctx.arc(-((need - 1) * 7) / 2 + i * 7, 0, 2.6, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---- aircraft -------------------------------------------------------------------
function drawAlertDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, fill: string, symbol = '!', scale = 1) {
  const s = 10.5 * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#180E0E';
  ctx.beginPath();
  ctx.moveTo(0, -s - 2.2); ctx.lineTo(s + 2.2, 0); ctx.lineTo(0, s + 2.2); ctx.lineTo(-s - 2.2, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s, 0); ctx.lineTo(0, s); ctx.lineTo(-s, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-s * 0.65, -s * 0.25); ctx.lineTo(0, -s * 0.85); ctx.lineTo(s * 0.65, -s * 0.25); ctx.stroke();
  ctx.fillStyle = fill === COLORS.warning ? '#1B110A' : '#FFF8EE';
  ctx.font = `900 ${Math.round(13 * scale)}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 0, 0.8);
  ctx.restore();
}

function drawDuskRim(ctx: CanvasRenderingContext2D, dusk: number, x: number, y: number, rx: number, ry: number) {
  if (dusk <= 0.05) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createLinearGradient(x, y - ry, x, y + ry * 0.6);
  gr.addColorStop(0, `rgba(255,168,88,${0.24 * dusk})`);
  gr.addColorStop(0.55, `rgba(255,108,96,${0.1 * dusk})`);
  gr.addColorStop(1, 'rgba(255,108,96,0)');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.ellipse(x, y - ry * 0.2, rx, ry * 0.75, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawSprite(ctx: CanvasRenderingContext2D, s: Sprite, flash: number, dusk = 0, extraFilter = '') {
  drawSpriteAt(ctx, s, 0, 0, flash, false, duskFilter(dusk, extraFilter));
}

function drawAircraft(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  for (const c of g.aircraft) {
    if (!c.alive || (c.kind === 'jet' && c.state === 'warning')) continue;
    const p = pos(c, a);
    ctx.save(); ctx.translate(p.x, p.y);
    if (c.state === 'dying') ctx.rotate(c.kind === 'helicopter' ? Math.sin(c.spin) * 0.6 + c.spin * 0.15 : -c.spin * 0.25);
    else ctx.rotate(c.tilt);
    if (c.kind === 'helicopter') drawHeli(ctx, c, g, dusk);
    else if (c.kind === 'transport') drawTransport(ctx, c, dusk);
    else drawJet(ctx, c, dusk);
    ctx.restore();
  }
}

function drawHeli(ctx: CanvasRenderingContext2D, h: Aircraft & { kind: 'helicopter' }, g: Game, dusk: number) {
  const s = assets.sprites.heli;
  const gunship = h.variant === 'gunship';
  if (s) {
    if (gunship) drawSprite(ctx, s, h.hitFlash, dusk, 'brightness(0.76) contrast(1.22)');
    else drawSprite(ctx, s, h.hitFlash, dusk);
  } else {
    ctx.fillStyle = gunship ? '#5D544E' : '#C79A62'; ctx.beginPath(); ctx.ellipse(-8, 0, 26, 13, 0, 0, TAU); ctx.fill(); ctx.fillRect(10, -5, 32, 6);
  }
  const w = s?.w ?? 84, hh = s?.h ?? 36;
  drawDuskRim(ctx, dusk, -4, -hh * 0.15, w * 0.34, hh * 0.38);
  if (gunship) {
    // underslung twin rocket pods + red warhead tips
    ctx.fillStyle = '#2B282B';
    ctx.beginPath(); ctx.roundRect(-w * 0.22, hh * 0.16, 18, 7, 2); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-w * 0.08, hh * 0.22, 16, 6, 2); ctx.fill();
    ctx.fillStyle = COLORS.hostile;
    ctx.fillRect(-w * 0.24, hh * 0.175, 3, 2); ctx.fillRect(-w * 0.24, hh * 0.215, 3, 2);
    ctx.fillRect(-w * 0.10, hh * 0.235, 3, 2.5);
  }
  // main rotor: blurred disc + two flickering blades
  const mx = -w * 0.08, my = -hh * 0.5 - 1, R = w * 0.56, spin = clock * 38 + h.id;
  ctx.fillStyle = 'rgba(40,40,40,0.16)'; ctx.beginPath(); ctx.ellipse(mx, my, R, 2.6, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,30,0.75)'; ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) { const k = Math.cos(spin + i * Math.PI); ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + k * R, my + Math.sin(spin + i * Math.PI) * 1.2); ctx.stroke(); }
  // tail rotor
  const tx = w * 0.43, ty = -hh * 0.18;
  ctx.fillStyle = 'rgba(40,40,40,0.25)'; ctx.beginPath(); ctx.arc(tx, ty, 8, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,30,0.7)'; ctx.lineWidth = 1.5; const ts = clock * 45;
  ctx.beginPath(); ctx.moveTo(tx + Math.cos(ts) * 8, ty + Math.sin(ts) * 8); ctx.lineTo(tx - Math.cos(ts) * 8, ty - Math.sin(ts) * 8); ctx.stroke();
  if (h.state === 'dropTell') {
    const k = 0.5 + 0.5 * Math.sin(clock * 28);
    if (gunship) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,61,110,${0.6 + k * 0.4})`;
      ctx.beginPath(); ctx.arc(-w * 0.32, hh * 0.16, 5.5 + k * 2.8, 0, TAU); ctx.fill();
      ctx.restore();
      drawAlertDiamond(ctx, 0, -hh * 0.5 - 18 - k * 2, COLORS.critical, '!', 1.05 + k * 0.12);
    } else {
      // Bold downward drop chevron + high-contrast amber diamond alert badge
      ctx.fillStyle = '#18100C';
      ctx.beginPath(); ctx.moveTo(-8, hh * 0.44); ctx.lineTo(8, hh * 0.44); ctx.lineTo(0, hh * 0.44 + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,197,80,${0.75 + k * 0.25})`;
      ctx.beginPath(); ctx.moveTo(-6, hh * 0.45); ctx.lineTo(6, hh * 0.45); ctx.lineTo(0, hh * 0.45 + 8); ctx.closePath(); ctx.fill();
      drawAlertDiamond(ctx, 0, -hh * 0.5 - 17 - k * 2, COLORS.warning, '!', 0.96 + k * 0.1);
    }
  }
  if (gunship && h.hp < h.maxHp && h.state !== 'dying') {
    for (let i = 0; i < h.maxHp; i++) { ctx.fillStyle = i < h.hp ? COLORS.warning : 'rgba(0,0,0,0.45)'; ctx.fillRect(-8 + i * 9, -hh * 0.65, 7, 3.2); }
  }
  if (h.commando && !h.commandoDone && h.state !== 'dying' && g.status === 'active') {
    const pulse = 0.5 + 0.5 * Math.sin(clock * 18);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,61,110,${0.5 + 0.5 * pulse})`;
    ctx.beginPath(); ctx.arc(-w * 0.32, hh * 0.12, 4.5 + pulse * 2, 0, TAU); ctx.fill();
    ctx.restore();
    if (h.state !== 'dropTell') {
      drawAlertDiamond(ctx, 0, -hh * 0.5 - 18 - pulse * 2, COLORS.critical, '!', 1.0 + pulse * 0.12);
    }
  }
}

function drawTransport(ctx: CanvasRenderingContext2D, t: Aircraft & { kind: 'transport' }, dusk: number) {
  const s = assets.sprites.transport;
  const w = s?.w ?? 168, hh = s?.h ?? 74;
  if (t.state === 'dropTell' && !t.cargoReleased) {
    // open rear ramp + pulsing jump light
    ctx.fillStyle = '#1E1612'; ctx.beginPath(); ctx.moveTo(w * 0.18, hh * 0.18); ctx.lineTo(w * 0.36, hh * 0.18); ctx.lineTo(w * 0.32, hh * 0.42); ctx.closePath(); ctx.fill();
  }
  if (s) drawSprite(ctx, s, t.hitFlash, dusk);
  else { ctx.fillStyle = '#C79A62'; ctx.beginPath(); ctx.ellipse(0, 4, 80, 14, 0, 0, TAU); ctx.fill(); }
  drawDuskRim(ctx, dusk, 0, -hh * 0.12, w * 0.4, hh * 0.25);
  // propellers (side-on discs at the nacelle fronts)
  for (const [px, py] of [[-w * 0.2, hh * 0.05], [-w * 0.165, hh * 0.19]] as const) {
    ctx.fillStyle = 'rgba(30,30,30,0.18)'; ctx.beginPath(); ctx.ellipse(px, py, 2.4, 13, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(20,20,20,0.55)'; ctx.lineWidth = 2; const k = Math.sin(clock * 50 + px);
    ctx.beginPath(); ctx.moveTo(px, py - 13 * k); ctx.lineTo(px, py + 13 * k); ctx.stroke();
  }
  if (t.state === 'dropTell' && !t.cargoReleased) {
    const k = 0.5 + 0.5 * Math.sin(clock * 24);
    ctx.fillStyle = `rgba(255,197,80,${0.55 + k * 0.45})`; ctx.beginPath(); ctx.arc(w * 0.28, hh * 0.2, 3.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,197,80,${0.5 + k * 0.5})`; ctx.lineWidth = 2.4;
    for (let i = 0; i < 2; i++) { const yy = hh * 0.48 + 4 + i * 7; ctx.beginPath(); ctx.moveTo(w * 0.21, yy); ctx.lineTo(w * 0.28, yy + 6); ctx.lineTo(w * 0.35, yy); ctx.stroke(); }
    drawAlertDiamond(ctx, w * 0.26, -hh * 0.45 - 10 - k * 2, COLORS.warning, '!', 1.05 + k * 0.1);
  }
  // hp pips
  if (t.hp < t.maxHp && t.state !== 'dying') for (let i = 0; i < t.maxHp; i++) { ctx.fillStyle = i < t.hp ? COLORS.warning : 'rgba(0,0,0,0.45)'; ctx.fillRect(-12 + i * 9, -hh * 0.62, 7, 3.2); }
}

function drawJet(ctx: CanvasRenderingContext2D, j: Aircraft & { kind: 'jet' }, dusk: number) {
  const s = assets.sprites.jet, w = s?.w ?? 82;
  // afterburner
  const fl = 16 + Math.sin(clock * 60) * 4;
  const gr = ctx.createLinearGradient(w * 0.44, 0, w * 0.44 + fl * 2, 0); gr.addColorStop(0, 'rgba(255,252,225,0.98)'); gr.addColorStop(0.4, 'rgba(255,170,60,0.85)'); gr.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(w * 0.44, -4.5); ctx.lineTo(w * 0.44 + fl * 2, 0); ctx.lineTo(w * 0.44, 5.5); ctx.closePath(); ctx.fill();
  if (s) drawSprite(ctx, s, j.hitFlash, dusk);
  else { ctx.fillStyle = '#C79A62'; ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(30, -8); ctx.lineTo(30, 8); ctx.closePath(); ctx.fill(); }
  drawDuskRim(ctx, dusk, 0, -4, w * 0.36, 9);
  if (j.lockStarted && !j.fired && Math.sin(clock * 40) > 0) { ctx.fillStyle = COLORS.critical; ctx.beginPath(); ctx.arc(-w * 0.1, 12, 4, 0, TAU); ctx.fill(); }
}

function drawFriendlies(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  const s = assets.sprites.jet;
  for (const f of g.friendlies) {
    const p = pos(f, a);
    ctx.save(); ctx.translate(p.x, p.y);
    const w = s?.w ?? 82;
    const fl = 28 + Math.sin(clock * 70 + f.id) * 6;
    const gr = ctx.createLinearGradient(-w * 0.44, 0, -w * 0.44 - fl, 0);
    gr.addColorStop(0, 'rgba(255,248,210,0.98)');
    gr.addColorStop(0.38, 'rgba(255,168,68,0.85)');
    gr.addColorStop(1, 'rgba(255,100,40,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-w * 0.44, -4.5); ctx.lineTo(-w * 0.44 - fl, 0); ctx.lineTo(-w * 0.44, 5.5); ctx.closePath(); ctx.fill();
    if (s) drawSpriteAt(ctx, s, 0, 0, 0, true, duskFilter(dusk * 0.5, 'hue-rotate(165deg) saturate(0.78) brightness(1.08)'));
    else { ctx.fillStyle = '#4FA9C8'; ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(-30, -8); ctx.lineTo(-30, 8); ctx.closePath(); ctx.fill(); }
    drawDuskRim(ctx, Math.max(dusk, 0.55), 0, -4, w * 0.36, 9);
    ctx.restore();
  }
  for (const r of g.rockets) {
    const p = pos(r, a);
    const ang = Math.atan2(r.vy, r.vx);
    // Thick smoky-orange exhaust plume trail (readable over bright sky & dusk)
    if (r.trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < r.trail.length; i++) {
        const p0 = r.trail[i - 1]!, p1 = r.trail[i]!, k = i / r.trail.length;
        ctx.strokeStyle = `rgba(180,152,130,${k * 0.55})`;
        ctx.lineWidth = 2.5 + k * 5.5;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < r.trail.length; i++) {
        const p0 = r.trail[i - 1]!, p1 = r.trail[i]!, k = i / r.trail.length;
        ctx.strokeStyle = `rgba(255,122,40,${k * 0.88})`;
        ctx.lineWidth = 1.6 + k * 4.2;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        ctx.strokeStyle = `rgba(255,245,192,${k * 0.92})`;
        ctx.lineWidth = 0.8 + k * 1.8;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.restore();
    }
    // Fiery exhaust cone + dark missile body
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.globalCompositeOperation = 'lighter';
    const flame = 12 + Math.sin(clock * 85 + r.id) * 3.5;
    ctx.fillStyle = '#FF7A28';
    ctx.beginPath(); ctx.moveTo(-7, -3.6); ctx.lineTo(-7 - flame, 0); ctx.lineTo(-7, 3.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFF5C0';
    ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(-7 - flame * 0.65, 0); ctx.lineTo(-7, 2); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // Swept tail fins
    ctx.fillStyle = '#1E252C';
    ctx.beginPath();
    ctx.moveTo(-8, -2.5); ctx.lineTo(-11, -6.2); ctx.lineTo(-4, -2.5);
    ctx.moveTo(-8, 2.5); ctx.lineTo(-11, 6.2); ctx.lineTo(-4, 2.5);
    ctx.fill();
    // Dark steel missile body + crisp friendly relief stripe
    ctx.fillStyle = '#2B353E'; ctx.strokeStyle = '#14191E'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(-8, -2.6, 15, 5.2, 2.2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.relief; ctx.fillRect(-2, -2.2, 3.5, 4.4);
    ctx.fillStyle = '#E8F2F6';
    ctx.beginPath(); ctx.moveTo(7, -2.5); ctx.lineTo(12, 0); ctx.lineTo(7, 2.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// ---- ground units ---------------------------------------------------------------
function drawTanks(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  for (const t of g.tanks) { if (!t.alive) continue; drawTank(ctx, t, pos(t, a), dusk); }
}
function drawTank(ctx: CanvasRenderingContext2D, t: Tank, p: { x: number; y: number }, dusk: number) {
  const s = assets.sprites.tank, w = s?.w ?? 64, h = s?.h ?? 35;
  const air = t.state === 'descending' || t.state === 'hardFall';
  if (air && t.canopy) drawCanopy(ctx, p.x, p.y - h * 0.45, 1, 42, 30, Math.sin(clock * 1.6 + t.id) * 0.06, true);
  ctx.save(); ctx.translate(p.x + t.recoil * 2.5, p.y);
  if (air) ctx.rotate(Math.sin(clock * 2 + t.id) * 0.05);
  // barrel from the turret mantlet (shared with sim muzzle calculation)
  const bx = UNITS.tankBarrelOffset.x, by = UNITS.tankBarrelOffset.y, len = UNITS.tankBarrelLen - t.recoil * 6;
  ctx.strokeStyle = '#2B211A'; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(t.barrel) * len, by + Math.sin(t.barrel) * len); ctx.stroke();
  ctx.strokeStyle = dusk > 0.35 ? '#A07E56' : '#8D7556'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(t.barrel) * (len - 1), by + Math.sin(t.barrel) * (len - 1)); ctx.stroke();
  ctx.lineCap = 'butt';
  if (s) drawSprite(ctx, s, t.hitFlash, dusk);
  else { ctx.fillStyle = '#B48A5A'; ctx.fillRect(-28, -6, 56, 14); ctx.fillRect(-14, -16, 26, 11); }
  drawDuskRim(ctx, dusk, 0, -h * 0.22, w * 0.42, h * 0.34);

  if (t.state === 'aiming') {
    const k = 1 - clamp(t.stateTimer / UNITS.tankAimTime, 0, 1);
    const tip = { x: bx + Math.cos(t.barrel) * len, y: by + Math.sin(t.barrel) * len };
    const pulse = 0.5 + 0.5 * Math.sin(clock * (22 + k * 24));
    // Sighting line telegraph as shot approaches
    if (t.stateTimer <= 0.7) {
      ctx.save();
      ctx.strokeStyle = `rgba(255,${Math.round(135 - k * 80)},55,${(0.28 + 0.34 * k) * (0.72 + 0.28 * pulse)})`;
      ctx.lineWidth = 1.4; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(BUNKER.x - (p.x + t.recoil * 2.5), BUNKER.y - p.y); ctx.stroke();
      ctx.restore();
    }
    // Bright amber-to-white muzzle warning glint + star cross
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glR = 4.5 + k * 6.5 + pulse * 2;
    const gl = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, glR);
    gl.addColorStop(0, 'rgba(255,252,225,0.98)');
    gl.addColorStop(0.42, `rgba(255,${Math.round(205 - k * 125)},58,${0.85})`);
    gl.addColorStop(1, 'rgba(255,70,40,0)');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.arc(tip.x, tip.y, glR, 0, TAU); ctx.fill();
    // Crisp 4-point star glint at muzzle
    const sp = 5 + k * 7 + pulse * 2.5;
    ctx.strokeStyle = `rgba(255,244,195,${0.65 + 0.35 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tip.x - sp, tip.y); ctx.lineTo(tip.x + sp, tip.y);
    ctx.moveTo(tip.x, tip.y - sp); ctx.lineTo(tip.x, tip.y + sp);
    ctx.stroke();
    ctx.restore();

    // Unmistakable shot-charge countdown meter above the tank turret
    const barW = 42, barH = 6.5;
    const barX = -barW / 2, barY = -h * 0.5 - 16;
    const chargeCol = k < 0.55 ? COLORS.warning : k < 0.82 ? '#FF7A28' : COLORS.critical;
    ctx.save();
    ctx.fillStyle = 'rgba(20,12,10,0.88)';
    ctx.beginPath(); ctx.roundRect(barX - 2, barY - 2, barW + 4, barH + 4, 3); ctx.fill();
    ctx.strokeStyle = k > 0.72 ? `rgba(255,61,110,${0.75 + 0.25 * pulse})` : 'rgba(255,220,165,0.6)';
    ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,235,210,0.16)';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = chargeCol;
    ctx.fillRect(barX, barY, barW * k, barH);
    // Bright leading-edge tick
    ctx.fillStyle = '#FFF8E4';
    ctx.fillRect(barX + Math.max(0, barW * k - 2), barY, 2, barH);
    // Radial warning pip to left of bar
    const rx = barX - 8, ry = barY + barH / 2;
    ctx.fillStyle = 'rgba(20,12,10,0.88)';
    ctx.beginPath(); ctx.arc(rx, ry, 5.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = chargeCol; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(rx, ry, 4, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
    if (k > 0.72) {
      ctx.fillStyle = pulse > 0.45 ? '#FFF8E4' : COLORS.critical;
      ctx.beginPath(); ctx.arc(rx, ry, 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  if (!air && t.hp < 2) { ctx.fillStyle = 'rgba(255,120,40,0.75)'; ctx.beginPath(); ctx.arc(w * 0.1 + Math.sin(clock * 20) * 1, -h * 0.4, 2.8, 0, TAU); ctx.fill(); }
  ctx.restore();
}

function drawCanopy(ctx: CanvasRenderingContext2D, x: number, y: number, open: number, wide: number, lines: number, swing: number, big = false, officer = false) {
  const r = wide * (0.25 + 0.75 * open), hh = r * 0.62 * (0.6 + 0.4 * open);
  ctx.save(); ctx.translate(x, y); ctx.rotate(swing);
  ctx.strokeStyle = 'rgba(60,50,40,0.6)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-r * 0.92, -lines); ctx.lineTo(0, 0); ctx.lineTo(r * 0.92, -lines); ctx.moveTo(-r * 0.4, -lines - hh * 0.2); ctx.lineTo(0, 0); ctx.lineTo(r * 0.4, -lines - hh * 0.2); ctx.stroke();
  ctx.translate(0, -lines);
  ctx.fillStyle = officer ? '#B83232' : COLORS.canopy; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0);
  const scallops = 6, step = (r * 2) / scallops;
  for (let i = 0; i < scallops; i++) {
    const x0 = r - i * step, x1 = x0 - step;
    ctx.quadraticCurveTo((x0 + x1) * 0.5, -hh * 0.18, x1, 0);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = officer ? '#FFD24D' : big ? '#8C6F4A' : COLORS.canopyStripe; ctx.beginPath(); ctx.moveTo(-r * 0.25, 0); ctx.bezierCurveTo(-r * 0.25, -hh * 1.1, r * 0.25, -hh * 1.1, r * 0.25, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,50,40,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0); ctx.stroke();
  ctx.restore();
}

function drawTroopers(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  for (const t of g.troopers) { if (!t.alive) continue; drawTrooper(ctx, t, pos(t, a), g, dusk); }
}
function drawTrooper(ctx: CanvasRenderingContext2D, t: Trooper, p: { x: number; y: number }, g: Game, dusk: number) {
  const air = t.state === 'parachute' || t.state === 'falling' || t.state === 'hardFall';
  const y = p.y + (air ? 0 : t.depth * 0.4);
  if (t.state === 'parachute' && t.canopy > 0) drawCanopy(ctx, p.x, y - 8, t.canopy, 17, 18, t.swing, false, t.officer);

  const outline = '#18120E';
  const uniformMain = t.commando ? '#2E343C' : t.officer ? '#4B5730' : '#586737';
  const uniformShade = t.commando ? '#1C2026' : t.officer ? '#333C1F' : '#3E4926';
  const packColor = t.commando ? '#23262C' : '#6A563C';
  const helmetMain = t.commando ? '#262B32' : t.officer ? '#354022' : '#4E5F30';
  const rimHighlight = dusk > 0.45 ? 'rgba(255,196,125,0.68)' : 'rgba(245,240,210,0.58)';

  ctx.save(); ctx.translate(p.x, y); ctx.scale(1.32, 1.32);
  if (t.state === 'parachute') ctx.rotate(t.swing * 0.6);
  if (t.state === 'hardFall' || t.state === 'falling') ctx.rotate(Math.sin(t.phase * 14) * 0.5);
  const run = t.state === 'walking' || t.state === 'charging' || t.state === 'climbing';
  const stunned = t.state === 'stunned';
  const lean = t.state === 'charging' || t.state === 'climbing' ? -0.32 : t.state === 'windup' ? 0.14 : 0;
  const stride = run ? Math.sin(t.phase * (t.state === 'walking' ? 13 : 19)) : 0;
  if (stunned) ctx.rotate(Math.PI / 2 * 0.9);
  ctx.rotate(lean);

  // Chunky legs + boots with dark outline
  const flail = t.state === 'hardFall' ? Math.sin(t.phase * 30) * 0.9 : 0;
  const lx1 = -stride * 3.4 + flail * 3, lx2 = stride * 3.4 - flail * 3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = outline; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(-0.8, 1.8); ctx.lineTo(lx1, 8.2); ctx.moveTo(0.8, 1.8); ctx.lineTo(lx2, 8.2); ctx.stroke();
  ctx.strokeStyle = uniformShade; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-0.8, 1.8); ctx.lineTo(lx1, 8.2); ctx.moveTo(0.8, 1.8); ctx.lineTo(lx2, 8.2); ctx.stroke();
  // Sturdy boots
  ctx.fillStyle = '#1E1815';
  ctx.beginPath(); ctx.ellipse(lx1 - 0.8, 8.8, 2.3, 1.3, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(lx2 - 0.8, 8.8, 2.3, 1.3, 0, 0, TAU); ctx.fill();

  // Backpack (behind shoulder on right side, since troopers face left)
  ctx.fillStyle = packColor; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.roundRect(1.8, -5.2, 3.6, 6.2, 1.2); ctx.fill(); ctx.stroke();
  if (t.commando) {
    // Tactical crimson strap accent on commando pack
    ctx.fillStyle = COLORS.critical; ctx.fillRect(2.4, -3.4, 2.4, 1.2);
  }

  // Shaded chunky torso + belt
  ctx.fillStyle = uniformMain; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(-3.1, -5.6, 6.2, 8.2, 1.8); ctx.fill(); ctx.stroke();
  // Shaded right-side torso shadow
  ctx.fillStyle = uniformShade;
  ctx.fillRect(0.5, -5.0, 2.1, 7.0);
  // Belt + buckle
  ctx.fillStyle = '#241B15'; ctx.fillRect(-3.0, 0.4, 6.0, 1.5);
  ctx.fillStyle = t.officer ? '#FFD24D' : '#8C7A56'; ctx.fillRect(-1.2, 0.4, 1.8, 1.5);
  if (t.officer) {
    // Crimson/gold officer sash & shoulder trim
    ctx.fillStyle = '#B83232'; ctx.fillRect(-2.6, -5.2, 5.2, 1.5);
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-2.4, -4.4, 1.6, 1.1);
  }

  // Arms + angled chunky rifle (or C4 charge on ledge)
  if (air && t.state !== 'hardFall') {
    ctx.strokeStyle = outline; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-2, -4.2); ctx.lineTo(-4.8, -9.6); ctx.moveTo(2, -4.2); ctx.lineTo(4.8, -9.6); ctx.stroke();
    ctx.strokeStyle = uniformMain; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(-2, -4.2); ctx.lineTo(-4.8, -9.6); ctx.moveTo(2, -4.2); ctx.lineTo(4.8, -9.6); ctx.stroke();
  } else if (t.state === 'hardFall') {
    ctx.strokeStyle = outline; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(-6.2, -6 + flail * 4); ctx.moveTo(2, -4); ctx.lineTo(6.2, -6 - flail * 4); ctx.stroke();
    ctx.strokeStyle = uniformMain; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(-6.2, -6 + flail * 4); ctx.moveTo(2, -4); ctx.lineTo(6.2, -6 - flail * 4); ctx.stroke();
  } else {
    const raise = t.state === 'windup' ? Math.sin(clock * 16 + t.id) * 1.8 - 3.6 : 0;
    if (t.commando && t.state === 'ledge') {
      ctx.fillStyle = '#3B2820'; ctx.strokeStyle = outline; ctx.lineWidth = 1;
      ctx.fillRect(-8.2, -3.8, 5.2, 4.2); ctx.strokeRect(-8.2, -3.8, 5.2, 4.2);
      if (Math.sin(clock * 26) > 0) { ctx.fillStyle = COLORS.critical; ctx.beginPath(); ctx.arc(-5.6, -1.7, 1.7, 0, TAU); ctx.fill(); }
    } else {
      // Chunky rifle stock + steel barrel
      ctx.strokeStyle = outline; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(1.2, -0.8 + raise * 0.5); ctx.lineTo(-10.2, -4.4 + raise * 1.5); ctx.stroke();
      ctx.strokeStyle = '#6B462B'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(1.0, -0.9 + raise * 0.5); ctx.lineTo(-3.6, -2.4 + raise * 0.9); ctx.stroke();
      ctx.strokeStyle = '#4B525A'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-3.6, -2.4 + raise * 0.9); ctx.lineTo(-10.0, -4.3 + raise * 1.5); ctx.stroke();
      if (t.state === 'windup' || t.state === 'charging' || t.state === 'climbing') {
        ctx.fillStyle = '#F2F2EA'; ctx.beginPath(); ctx.arc(-10.8, -4.7 + raise * 1.5, 1.2, 0, TAU); ctx.fill();
      }
    }
    // Forward gripping arm
    ctx.strokeStyle = outline; ctx.lineWidth = 3.1;
    ctx.beginPath(); ctx.moveTo(-0.5, -3.4); ctx.lineTo(-5.2, -2.2 + raise); ctx.stroke();
    ctx.strokeStyle = uniformMain; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(-0.5, -3.4); ctx.lineTo(-5.2, -2.2 + raise); ctx.stroke();
  }

  // Face
  ctx.fillStyle = '#D9A47C'; ctx.strokeStyle = outline; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.arc(-0.4, -7.2, 2.5, 0, TAU); ctx.fill(); ctx.stroke();
  if (t.commando) {
    // Dark tactical goggles/mask band
    ctx.fillStyle = '#181B20'; ctx.fillRect(-3.0, -8.1, 3.6, 1.5);
    ctx.fillStyle = '#FF557A'; ctx.fillRect(-2.6, -7.8, 1.4, 0.9);
  }

  // Rounded steel helmet with top rim highlight / officer peaked cap
  if (t.officer) {
    ctx.fillStyle = '#B83232'; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(0, -8.8, 3.8, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-3.8, -9.2, 7.6, 1.3);
    ctx.fillStyle = '#1B1D16'; ctx.fillRect(-5.4, -8.4, 3.8, 1.2);
  } else {
    ctx.fillStyle = helmetMain; ctx.strokeStyle = outline; ctx.lineWidth = 1.15;
    ctx.beginPath(); ctx.arc(0, -8.2, 3.9, Math.PI * 0.96, Math.PI * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Helmet brim flare
    ctx.fillStyle = helmetMain; ctx.fillRect(-4.3, -8.7, 8.6, 1.3);
    // Sunlit top rim highlight
    ctx.strokeStyle = rimHighlight; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(-0.4, -8.4, 2.8, Math.PI * 1.12, Math.PI * 1.72); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.restore();

  if (t.officer && !air && !stunned) {
    // bright gold officer chevron above head
    const cy = y - 21 + Math.sin(clock * 8 + t.id) * 1.2;
    ctx.strokeStyle = '#18120E'; ctx.lineWidth = 3.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - 4.5, cy + 2.2); ctx.lineTo(p.x, cy - 2.2); ctx.lineTo(p.x + 4.5, cy + 2.2); ctx.stroke();
    ctx.strokeStyle = '#FFD24D'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x - 4.5, cy + 2.2); ctx.lineTo(p.x, cy - 2.2); ctx.lineTo(p.x + 4.5, cy + 2.2); ctx.stroke();
    ctx.lineCap = 'butt';
  }
  if (stunned) { ctx.fillStyle = COLORS.warning; for (let i = 0; i < 3; i++) { const ang = clock * 6 + i * TAU / 3; ctx.beginPath(); ctx.arc(p.x + Math.cos(ang) * 6, y - 8 + Math.sin(ang) * 2, 1.2, 0, TAU); ctx.fill(); } }
  if (t.commando && (t.state === 'parachute' || t.state === 'ledge') && g.status === 'active') {
    ctx.strokeStyle = COLORS.critical; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.65 + 0.35 * Math.sin(clock * 20);
    ctx.beginPath(); ctx.arc(p.x, y - 4, 14, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  }
}

function drawMines(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  for (const m of g.mines) {
    if (!m.alive) continue;
    const p = pos(m, a);
    const swing = Math.sin(clock * 2.1 + m.id) * 0.14;
    // dark charcoal parachute with crimson trim
    ctx.save(); ctx.translate(p.x, p.y - 8); ctx.rotate(swing);
    const r = 18, hh = 11, lines = 16;
    ctx.strokeStyle = 'rgba(40,36,36,0.7)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-r * 0.9, -lines); ctx.lineTo(0, 0); ctx.lineTo(r * 0.9, -lines); ctx.moveTo(-r * 0.35, -lines - hh * 0.15); ctx.lineTo(0, 0); ctx.lineTo(r * 0.35, -lines - hh * 0.15); ctx.stroke();
    ctx.translate(0, -lines);
    ctx.fillStyle = '#2B282C'; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#A8263A'; ctx.beginPath(); ctx.moveTo(-r * 0.28, 0); ctx.bezierCurveTo(-r * 0.28, -hh * 1.15, r * 0.28, -hh * 1.15, r * 0.28, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,18,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0); ctx.stroke();
    ctx.restore();

    // spiked black mine body + pulsing crimson LED
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(swing * 0.5);
    ctx.strokeStyle = '#1B191D'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const ang = i * (TAU / 8);
      ctx.beginPath(); ctx.moveTo(Math.cos(ang) * 7, Math.sin(ang) * 7); ctx.lineTo(Math.cos(ang) * 12, Math.sin(ang) * 12); ctx.stroke();
    }
    ctx.fillStyle = '#242228'; ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#4B4652'; ctx.lineWidth = 1; ctx.stroke();
    const pulse = 0.5 + 0.5 * Math.sin(m.pulse * 14);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,61,110,${0.55 + 0.45 * pulse})`;
    ctx.beginPath(); ctx.arc(0, 0, 3 + pulse * 1.8, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    // outer faint blast hint ring on pulse peak
    ctx.strokeStyle = `rgba(255,61,110,${0.18 + 0.22 * pulse})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, 14 + pulse * 2, 0, TAU); ctx.stroke();
  }
}

// ---- projectiles ------------------------------------------------------------------
function drawProjectiles(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  // AA shells: blazing high-contrast gold-amber / white-hot steerable tracer ribbons
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of g.aaShells) {
    if (!s.alive) continue;
    const curving = s.turnRate > 0.008;
    const p = pos(s, a);
    // Subtle dark halo behind the hottest part of the ribbon so gold pops against bright desert sky
    if (s.trail.length > 1) {
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 1; i < s.trail.length; i++) {
        const p0 = s.trail[i - 1]!, p1 = s.trail[i]!, k = i / s.trail.length;
        ctx.strokeStyle = `rgba(92,38,10,${k * 0.34})`;
        ctx.lineWidth = (curving ? 4.8 : 3.8) + k * (curving ? 4.4 : 3.2);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < s.trail.length; i++) {
        const p0 = s.trail[i - 1]!, p1 = s.trail[i]!, k = i / s.trail.length;
        // Glowing outer amber-gold ribbon
        ctx.strokeStyle = curving ? `rgba(255,172,48,${k * 0.92})` : `rgba(255,156,42,${k * 0.78})`;
        ctx.lineWidth = (curving ? 2.8 : 2.1) + k * (curving ? 3.8 : 2.8);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        // Crisp white-gold inner core
        ctx.strokeStyle = `rgba(255,252,222,${k * 0.96})`;
        ctx.lineWidth = (curving ? 1.2 : 0.9) + k * (curving ? 1.8 : 1.3);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
    }
    // Directional nose flare oriented along flight angle
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(s.angle);
    ctx.globalCompositeOperation = 'lighter';
    const r = curving ? 10.5 : 8.5;
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, 'rgba(255,255,240,1)');
    gr.addColorStop(0.38, curving ? 'rgba(255,216,105,0.92)' : 'rgba(255,196,82,0.85)');
    gr.addColorStop(1, 'rgba(255,120,25,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    // Elongated white-hot tracer spearhead
    ctx.fillStyle = '#FFFDF0';
    ctx.beginPath(); ctx.ellipse(1.5, 0, curving ? 7.5 : 6, curving ? 2.4 : 1.9, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  for (const m of g.mortarShells) {
    if (!m.alive) continue;
    ctx.strokeStyle = 'rgba(234,226,255,0.48)'; ctx.lineWidth = 2.2; ctx.setLineDash([3, 4]); ctx.beginPath();
    m.trail.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); ctx.setLineDash([]);
    const p = pos(m, a); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(m.vy, m.vx));
    ctx.fillStyle = '#2A2630'; ctx.strokeStyle = '#141118'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 3.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.mortar; ctx.fillRect(-7.5, -2.2, 3.2, 4.4);
    ctx.restore();
  }

  for (const pr of g.enemyProjectiles) {
    if (!pr.alive) continue;
    const p = pos(pr, a);
    if (pr.kind === 'missile') {
      // Bold thick smoke + orange flame trail
      if (pr.trail.length > 1) {
        ctx.save(); ctx.lineCap = 'round';
        for (let i = 1; i < pr.trail.length; i++) {
          const p0 = pr.trail[i - 1]!, p1 = pr.trail[i]!, k = i / pr.trail.length;
          ctx.strokeStyle = `rgba(176,154,136,${k * 0.62})`;
          ctx.lineWidth = 3 + k * 6.2;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 1; i < pr.trail.length; i++) {
          const p0 = pr.trail[i - 1]!, p1 = pr.trail[i]!, k = i / pr.trail.length;
          ctx.strokeStyle = `rgba(255,112,38,${k * 0.88})`;
          ctx.lineWidth = 1.6 + k * 3.8;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          ctx.strokeStyle = `rgba(255,244,190,${k * 0.9})`;
          ctx.lineWidth = 0.8 + k * 1.6;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(pr.angle);
      ctx.globalCompositeOperation = 'lighter';
      const fl = 11 + Math.sin(clock * 78 + pr.id) * 3.5;
      ctx.fillStyle = '#FF7A28'; ctx.beginPath(); ctx.moveTo(-8, -3.4); ctx.lineTo(-8 - fl, 0); ctx.lineTo(-8, 3.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFF5C0'; ctx.beginPath(); ctx.moveTo(-8, -1.9); ctx.lineTo(-8 - fl * 0.62, 0); ctx.lineTo(-8, 1.9); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#C24330';
      ctx.beginPath(); ctx.moveTo(-9, -2.4); ctx.lineTo(-12.5, -6.5); ctx.lineTo(-5, -2.4); ctx.moveTo(-9, 2.4); ctx.lineTo(-12.5, 6.5); ctx.lineTo(-5, 2.4); ctx.fill();
      ctx.fillStyle = '#E8E2D8'; ctx.strokeStyle = '#1E1614'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(-9, -2.6, 16, 5.2, 2.4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COLORS.hostile; ctx.beginPath(); ctx.moveTo(7, -2.5); ctx.lineTo(12, 0); ctx.lineTo(7, 2.5); ctx.closePath(); ctx.fill();
      ctx.restore();

      // High-contrast dual pulsing crimson/amber target-lock rings
      const ringRate = pr.weave > 0 ? 44 : 28;
      const pulse = 0.5 + 0.5 * Math.sin(clock * ringRate + pr.id);
      ctx.save();
      ctx.strokeStyle = `rgba(255,197,80,${0.5 + 0.45 * pulse})`;
      ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(p.x, p.y, 16.5 + pulse * 2.5, clock * 3, clock * 3 + TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255,61,110,${0.65 + 0.35 * (1 - pulse)})`;
      ctx.lineWidth = pr.weave > 0 ? 2.2 : 1.9;
      ctx.beginPath(); ctx.arc(p.x, p.y, 12.2, 0, TAU); ctx.stroke();
      ctx.restore();
    } else if (pr.kind === 'rocket') {
      // Bold thick smoke + orange flame trail for gunship rockets
      if (pr.trail.length > 1) {
        ctx.save(); ctx.lineCap = 'round';
        for (let i = 1; i < pr.trail.length; i++) {
          const p0 = pr.trail[i - 1]!, p1 = pr.trail[i]!, k = i / pr.trail.length;
          ctx.strokeStyle = `rgba(170,148,132,${k * 0.56})`;
          ctx.lineWidth = 2.4 + k * 4.8;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 1; i < pr.trail.length; i++) {
          const p0 = pr.trail[i - 1]!, p1 = pr.trail[i]!, k = i / pr.trail.length;
          ctx.strokeStyle = `rgba(255,132,48,${k * 0.85})`;
          ctx.lineWidth = 1.4 + k * 3.2;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          ctx.strokeStyle = `rgba(255,244,195,${k * 0.85})`;
          ctx.lineWidth = 0.7 + k * 1.4;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(pr.angle);
      ctx.globalCompositeOperation = 'lighter';
      const fl = 9 + Math.sin(clock * 80 + pr.id) * 2.5;
      ctx.fillStyle = '#FF8230'; ctx.beginPath(); ctx.moveTo(-7, -2.8); ctx.lineTo(-7 - fl, 0); ctx.lineTo(-7, 2.8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFF5C0'; ctx.beginPath(); ctx.moveTo(-7, -1.5); ctx.lineTo(-7 - fl * 0.6, 0); ctx.lineTo(-7, 1.5); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#3A3230'; ctx.strokeStyle = '#181412'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(-7.5, -2.2, 13, 4.4, 1.6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COLORS.hostile; ctx.beginPath(); ctx.moveTo(5.5, -2.2); ctx.lineTo(10, 0); ctx.lineTo(5.5, 2.2); ctx.closePath(); ctx.fill();
      ctx.restore();

      // Dual pulsing crimson/amber target-lock rings
      const pulse = 0.5 + 0.5 * Math.sin(clock * 28 + pr.id);
      ctx.save();
      ctx.strokeStyle = `rgba(255,197,80,${0.45 + 0.4 * pulse})`;
      ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(p.x, p.y, 13.5 + pulse * 1.8, -clock * 2.5, -clock * 2.5 + TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255,61,110,${0.55 + 0.35 * (1 - pulse)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, TAU); ctx.stroke();
      ctx.restore();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < pr.trail.length; i++) { const p0 = pr.trail[i - 1]!, p1 = pr.trail[i]!, k = i / pr.trail.length; ctx.strokeStyle = `rgba(255,120,60,${k * 0.7})`; ctx.lineWidth = 1.2 + k * 3.2; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
      const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 9.5); gr.addColorStop(0, 'rgba(255,245,210,1)'); gr.addColorStop(0.5, 'rgba(255,115,50,0.85)'); gr.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, 9.5, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }
}

function drawExplosions(ctx: CanvasRenderingContext2D, g: Game) {
  for (const e of g.explosions) {
    if (e.life <= 0) continue;
    const k = clamp(1 - e.life / e.maxLife, 0, 1);
    const seed = Math.sin(e.x * 12.9898 + e.y * 78.233) * 43758.5453;
    const baseAng = (seed - Math.floor(seed)) * TAU;

    if (e.kind === 'flak') {
      // Contoured warm gray-taupe flak puff cluster with sunlit top rim (zero black smudge)
      const fade = 1 - k;
      const r = e.radius * (0.55 + k * 0.85);
      ctx.save();
      ctx.globalAlpha = fade * 0.82;
      for (let i = 0; i < 3; i++) {
        const ang = baseAng + i * (TAU / 3);
        const ox = Math.cos(ang) * r * 0.34, oy = Math.sin(ang) * r * 0.28;
        const lr = r * (0.52 + (i === 0 ? 0.14 : 0));
        ctx.fillStyle = '#7C6D60';
        ctx.beginPath(); ctx.arc(e.x + ox, e.y + oy, lr, 0, TAU); ctx.fill();
        ctx.fillStyle = '#C9B59E';
        ctx.beginPath(); ctx.arc(e.x + ox - lr * 0.18, e.y + oy - lr * 0.22, lr * 0.62, 0, TAU); ctx.fill();
      }
      ctx.restore();
      continue;
    }

    const grounded = e.kind === 'ground' || e.kind === 'big';
    const lobeCount = e.kind === 'big' ? 5 : 4;
    const cy = grounded ? e.y - e.radius * (0.26 + k * 0.36) : e.y;

    // 1. Contoured warm gray-taupe billowing smoke clouds with sunlit top rim highlight
    if (k > 0.16) {
      const sk = clamp((k - 0.16) / 0.84, 0, 1);
      const smokeAlpha = Math.sin(Math.min(1, sk * 1.6) * Math.PI * 0.5) * (1 - sk * 0.88) * 0.9;
      ctx.save();
      ctx.globalAlpha = clamp(smokeAlpha, 0, 1);
      for (let i = 0; i < lobeCount; i++) {
        const ang = baseAng + (i / lobeCount) * TAU + (i % 2 ? 0.25 : -0.2);
        const spread = e.radius * (0.28 + sk * 0.62);
        const ox = Math.cos(ang) * spread * (grounded ? 1.15 : 0.95);
        const oy = Math.sin(ang) * spread * (grounded ? 0.52 : 0.85) - sk * e.radius * (grounded ? 0.42 : 0.2);
        const lr = e.radius * (0.26 + sk * 0.32) * (0.82 + (i % 3) * 0.14);
        // Warm taupe shadow body
        ctx.fillStyle = '#736459';
        ctx.beginPath(); ctx.arc(e.x + ox, cy + oy, lr, 0, TAU); ctx.fill();
        // Mid warm gray contour
        ctx.fillStyle = '#928173';
        ctx.beginPath(); ctx.arc(e.x + ox - lr * 0.1, cy + oy - lr * 0.12, lr * 0.82, 0, TAU); ctx.fill();
        // Sunlit top rim highlight
        ctx.fillStyle = '#DFCBB2';
        ctx.beginPath(); ctx.arc(e.x + ox - lr * 0.22, cy + oy - lr * 0.26, lr * 0.48, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // 2. Crisp expanding shockwave ring
    if (k < 0.82) {
      const rk = k / 0.82;
      ctx.save();
      ctx.strokeStyle = `rgba(255,244,212,${0.82 * (1 - rk)})`;
      ctx.lineWidth = Math.max(0.8, 3.6 * (1 - rk));
      ctx.beginPath();
      if (grounded) ctx.ellipse(e.x, e.y, e.radius * (0.38 + rk * 1.18), e.radius * (0.38 + rk * 1.18) * 0.32, 0, 0, TAU);
      else ctx.arc(e.x, e.y, e.radius * (0.32 + rk * 1.05), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Sculpted layered Metal Slug fireball lobes (#E84A24 -> #FFB03A -> #FFF6C8)
    if (k < 0.78) {
      const fk = k / 0.78;
      const fireAlpha = 1 - fk * fk;
      const expand = 0.42 + Math.sqrt(fk) * 0.62;
      ctx.save();
      ctx.globalAlpha = clamp(fireAlpha, 0, 1);
      // Outer orange-red sculpted lobes
      for (let i = 0; i < lobeCount; i++) {
        const ang = baseAng + (i / lobeCount) * TAU;
        const dist = e.radius * 0.26 * expand;
        const ox = Math.cos(ang) * dist * (grounded ? 1.15 : 1);
        const oy = Math.sin(ang) * dist * (grounded ? 0.55 : 0.9) - fk * e.radius * (grounded ? 0.18 : 0.05);
        const lr = e.radius * (0.38 + (i % 2) * 0.1) * expand * (1 - fk * 0.28);
        ctx.fillStyle = '#E84A24';
        ctx.beginPath(); ctx.arc(e.x + ox, cy + oy, lr, 0, TAU); ctx.fill();
      }
      // Mid bright amber-gold lobes
      for (let i = 0; i < lobeCount; i++) {
        const ang = baseAng + (i / lobeCount) * TAU + 0.35;
        const dist = e.radius * 0.18 * expand;
        const ox = Math.cos(ang) * dist * (grounded ? 1.05 : 0.9);
        const oy = Math.sin(ang) * dist * (grounded ? 0.48 : 0.8) - e.radius * 0.05;
        const lr = e.radius * 0.32 * expand * (1 - fk * 0.34);
        ctx.fillStyle = '#FFB03A';
        ctx.beginPath(); ctx.arc(e.x + ox, cy + oy, lr, 0, TAU); ctx.fill();
      }
      // Hot inner cream-gold core lobes
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < Math.min(3, lobeCount); i++) {
        const ang = baseAng + i * (TAU / 3) - 0.2;
        const dist = e.radius * 0.1 * expand;
        const lr = e.radius * 0.24 * expand * (1 - fk * 0.45);
        ctx.fillStyle = '#FFF6C8';
        ctx.beginPath(); ctx.arc(e.x + Math.cos(ang) * dist, cy + Math.sin(ang) * dist * 0.7, lr, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // 4. Blinding white-hot inner core flash in first 35% of life
    if (k < 0.35) {
      const ck = 1 - k / 0.35;
      const flashR = e.radius * (0.48 + (1 - ck) * 0.38);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(e.x, cy, 0, e.x, cy, flashR);
      gr.addColorStop(0, `rgba(255,255,245,${ck})`);
      gr.addColorStop(0.5, `rgba(255,246,200,${ck * 0.9})`);
      gr.addColorStop(1, 'rgba(255,176,58,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(e.x, cy, flashR, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, g: Game, a: number, front: boolean) {
  for (const p of g.particles) {
    if (!p.alive) continue;
    const isFront = p.kind === 'brass' || (p.kind === 'smoke' && p.x < 230 && p.y < 400 && p.y > 300);
    if (isFront !== front) continue;
    drawParticle(ctx, p, a);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
function drawParticle(ctx: CanvasRenderingContext2D, p: Particle, a: number) {
  if (p.life <= 0) return;
  const x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a), k = clamp(p.life / p.maxLife, 0, 1);
  ctx.globalCompositeOperation = p.additive ? 'lighter' : 'source-over';
  switch (p.kind) {
    case 'smoke': case 'dust': {
      // soft puff: solid core fading to transparent edge so overlapping puffs blend into a plume
      const r = Math.max(0.5, p.size) * 1.35;
      ctx.globalAlpha = Math.min(1, k * 1.8) * 0.85;
      ctx.drawImage(getPuff(p.color), x - r, y - r, r * 2, r * 2);
      break;
    }
    case 'fire': {
      ctx.globalAlpha = k; const r = Math.max(0.5, p.size);
      ctx.drawImage(getPuff(p.color, true), x - r, y - r, r * 2, r * 2);
      break;
    }
    case 'spark':
      ctx.globalAlpha = k; ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.03, y - p.vy * 0.03); ctx.stroke(); break;
    case 'debris': case 'brass':
      ctx.globalAlpha = Math.min(1, k * 3); ctx.save(); ctx.translate(x, y); ctx.rotate(p.angle); ctx.fillStyle = p.color; ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size); ctx.restore(); break;
    case 'rag':
      ctx.globalAlpha = Math.min(1, k * 2); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(p.angle) * 0.8); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.quadraticCurveTo(0, -p.size * (0.4 + 0.4 * Math.sin(p.angle * 3)), p.size, 0); ctx.quadraticCurveTo(0, p.size * 0.3, -p.size, 0); ctx.fill(); ctx.restore(); break;
  }
}

// ---- player emplacement ----------------------------------------------------------
function drawBunker(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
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
function mixHeat(base: string, heat: number) {
  if (heat < 0.55) return base;
  const k = clamp((heat - 0.55) / 0.5, 0, 1), b = parseInt(base.slice(1), 16);
  const r = (b >> 16) & 255, gg = (b >> 8) & 255, bb = b & 255;
  return `rgb(${Math.round(lerp(r, 255, k * 0.85))},${Math.round(lerp(gg, 110, k * 0.7))},${Math.round(lerp(bb, 50, k * 0.8))})`;
}

function drawAimAids(ctx: CanvasRenderingContext2D, g: Game) {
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

function drawWarnings(ctx: CanvasRenderingContext2D, g: Game) {
  for (const j of g.aircraft) {
    if (j.kind !== 'jet' || j.state !== 'warning') continue;
    const k = 0.5 + 0.5 * Math.sin(clock * 22);
    ctx.fillStyle = `rgba(255,197,80,${0.5 + k * 0.5})`;
    for (let i = 0; i < 2; i++) { const x = W - 12 - i * 12; ctx.beginPath(); ctx.moveTo(x, j.y - 10); ctx.lineTo(x - 10, j.y); ctx.lineTo(x, j.y + 10); ctx.lineTo(x - 4, j.y); ctx.closePath(); ctx.fill(); }
  }
  for (const b of g.banzai) {
    if (b.committed) continue;
    const k = 0.5 + 0.5 * Math.sin(clock * 20);
    ctx.fillStyle = `rgba(255,61,110,${0.5 + 0.5 * k})`; ctx.font = '800 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('!!', RALLY_X + 30, GROUND_Y - 30);
  }
}

// ---- grade, HUD -------------------------------------------------------------
function drawGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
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

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, accent = 'rgba(255,212,138,0.55)') {
  ctx.save();
  ctx.fillStyle = 'rgba(24,15,12,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,215,0.2)'; ctx.lineWidth = 1; ctx.stroke();
  // Tactical corner brackets
  const b = 7;
  ctx.strokeStyle = accent; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 1, y + b); ctx.lineTo(x + 1, y + 1); ctx.lineTo(x + b, y + 1);
  ctx.moveTo(x + w - b, y + 1); ctx.lineTo(x + w - 1, y + 1); ctx.lineTo(x + w - 1, y + b);
  ctx.moveTo(x + 1, y + h - b); ctx.lineTo(x + 1, y + h - 1); ctx.lineTo(x + b, y + h - 1);
  ctx.moveTo(x + w - b, y + h - 1); ctx.lineTo(x + w - 1, y + h - 1); ctx.lineTo(x + w - 1, y + h - b);
  ctx.stroke();
  ctx.restore();
}
function drawHud(ctx: CanvasRenderingContext2D, g: Game) {
  ctx.textBaseline = 'middle';
  // Relief clock
  panel(ctx, 14, 12, 198, 42);
  const remain = Math.max(0, Math.ceil(MISSION_SECONDS - g.elapsed)), mm = Math.floor(remain / 60), ss = remain % 60;
  ctx.fillStyle = COLORS.textMuted; ctx.font = `700 10px ${FONT_DISPLAY}`; ctx.textAlign = 'left'; ctx.fillText('RELIEF IN', 26, 23);
  ctx.fillStyle = remain <= 30 && g.status === 'active' ? COLORS.relief : COLORS.text; ctx.font = `700 22px ${FONT_DISPLAY}`;
  ctx.fillText(`${mm}:${String(ss).padStart(2, '0')}`, 26, 41);
  // phase progress ticks
  for (let i = 0; i < PHASES.length; i++) {
    const s = PHASES[i]!.start, e = PHASES[i + 1]?.start ?? MISSION_SECONDS, k = clamp((g.elapsed - s) / (e - s), 0, 1);
    const x = 104 + i * 20;
    ctx.fillStyle = 'rgba(255,240,220,0.2)'; ctx.fillRect(x, 38, 17, 4.5);
    ctx.fillStyle = k >= 1 ? COLORS.relief : COLORS.warning; ctx.fillRect(x, 38, 17 * k, 4.5);
  }
  ctx.fillStyle = COLORS.text; ctx.font = `700 11px ${FONT_DISPLAY}`; ctx.fillText(PHASES[Math.max(0, g.phaseIndex)]!.name.toUpperCase(), 104, 24);

  // Weapons
  const cx = W / 2; panel(ctx, cx - 150, 12, 300, 42);
  weaponChip(ctx, cx - 142, 19, 'AA GUN', g.weapon === 'aa', g.aaHeat, WEAPONS.aa.warn, COLORS.friendly, g.weapon !== 'aa' ? g.ventFlash : 0);
  weaponChip(ctx, cx + 4, 19, 'MORTAR', g.weapon === 'mortar', g.mortarHeat, WEAPONS.mortar.warn, COLORS.mortar, g.weapon !== 'mortar' ? g.ventFlash : 0);

  // Integrity
  panel(ctx, W - 152, 12, 138, 42, g.integrity === 1 ? 'rgba(255,61,110,0.85)' : 'rgba(255,212,138,0.55)');
  ctx.fillStyle = COLORS.textMuted; ctx.font = `700 10px ${FONT_DISPLAY}`; ctx.textAlign = 'left'; ctx.fillText('POSITION', W - 140, 23);
  for (let i = 0; i < 3; i++) {
    const x = W - 140 + i * 38, on = i < g.integrity;
    ctx.fillStyle = on ? '#E2BD7E' : 'rgba(255,61,110,0.25)';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2 - r; c++) { ctx.beginPath(); ctx.roundRect(x + c * 14 + r * 7, 43 - r * 7, 13, 6.5, 3); ctx.fill(); }
    if (!on) { ctx.strokeStyle = COLORS.critical; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 2, 35); ctx.lineTo(x + 26, 47); ctx.stroke(); }
  }
}
function weaponChip(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, active: boolean, heat: { value: number; overheated: boolean }, warn: number, color: string, ventFlash = 0) {
  ctx.globalAlpha = active ? 1 : Math.max(0.45, ventFlash);
  if (active) { ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.roundRect(x, y, 138, 28, 5); ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.stroke(); }
  else if (ventFlash > 0.02) {
    ctx.fillStyle = `rgba(255,255,255,${ventFlash * 0.22})`; ctx.beginPath(); ctx.roundRect(x, y, 138, 28, 5); ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${ventFlash * 0.9})`; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = active ? color : COLORS.textMuted; ctx.font = `700 12px ${FONT_DISPLAY}`; ctx.textAlign = 'left'; ctx.fillText(label, x + 8, y + 10);
  const bw = 122, bx = x + 8, by = y + 18;
  ctx.fillStyle = 'rgba(255,240,220,0.18)'; ctx.fillRect(bx, by, bw, 5.5);
  let c: string = color; if (heat.value > warn) c = COLORS.warning; if (heat.value > 0.85) c = COLORS.heatWarm; if (heat.value > 0.95) c = COLORS.heatHot;
  ctx.fillStyle = c; ctx.fillRect(bx, by, bw * clamp(heat.value, 0, 1), 5.5);
  if (heat.overheated) { ctx.fillStyle = Math.sin(clock * 18) > 0 ? COLORS.heatHot : COLORS.text; ctx.font = `700 11px ${FONT_DISPLAY}`; ctx.textAlign = 'right'; ctx.fillText('VENTING', x + 130, y + 10); }
  ctx.globalAlpha = 1;
}

function drawCaption(ctx: CanvasRenderingContext2D, g: Game) {
  if (!g.caption) return;
  const a = clamp(g.captionTimer / 0.3, 0, 1);
  // During relief climax, position banner in the lower-third so it never obscures the incoming F-16 formation
  const isRelief = g.status === 'relief';
  const y = isRelief ? H - 108 : 92;
  const subY = isRelief ? H - 80 : 118;
  ctx.save();
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 30px ${FONT_DISPLAY}`; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,10,8,0.78)'; ctx.strokeText(g.caption, W / 2, y);
  ctx.fillStyle = isRelief ? COLORS.warning : COLORS.text; ctx.fillText(g.caption, W / 2, y);
  if (g.captionSub) { ctx.font = '700 14px system-ui'; ctx.lineWidth = 4.5; ctx.strokeText(g.captionSub, W / 2, subY); ctx.fillStyle = COLORS.text; ctx.fillText(g.captionSub, W / 2, subY); }
  ctx.restore();
}

function drawFooter(ctx: CanvasRenderingContext2D, g: Game) {
  const all = g.hintAimed && g.hintFired && g.hintSwitched;
  const show = g.status === 'active' && g.hintElapsed < 14 && (g.hintElapsed < 6 || !all || g.hintReplay);
  if (!show) return;
  const a = clamp((14 - g.hintElapsed) / 1, 0, 1);
  ctx.globalAlpha = a;
  ctx.textBaseline = 'middle'; ctx.font = '700 12px system-ui'; ctx.textAlign = 'left';
  const items: Array<[string, string, boolean]> = [['MOUSE', 'aim', g.hintAimed], ['CLICK / HOLD', 'fire', g.hintFired], ['SPACE / RIGHT-CLICK', 'switch gun ↔ mortar', g.hintSwitched], ['M', 'mute', false], ['H', 'help', false]];
  const gap = 22, widths = items.map(([k, v]) => ctx.measureText(k).width + 6 + ctx.measureText(v).width);
  const total = widths.reduce((s, w) => s + w, 0) + gap * (items.length - 1);
  panel(ctx, W / 2 - total / 2 - 16, H - 44, total + 32, 30);
  let x = W / 2 - total / 2;
  items.forEach(([k, v, done], i) => {
    ctx.fillStyle = done ? COLORS.relief : COLORS.warning; ctx.fillText(k, x, H - 29);
    const kw = ctx.measureText(k).width; ctx.fillStyle = done ? COLORS.relief : COLORS.text; ctx.font = '500 12px system-ui'; ctx.fillText(v, x + kw + 6, H - 29); ctx.font = '700 12px system-ui';
    x += widths[i]! + gap;
  });
  ctx.globalAlpha = 1;
}

export function drawRibbonBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stripes: readonly [string, string, string]) {
  const outer = w * 0.3, mid = w - outer * 2;
  ctx.fillStyle = stripes[0]; ctx.fillRect(x, y, outer, h);
  ctx.fillStyle = stripes[1]; ctx.fillRect(x + outer, y, mid, h);
  ctx.fillStyle = stripes[2]; ctx.fillRect(x + outer + mid, y, outer, h);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x, y, w, Math.max(1, h * 0.25));
  ctx.strokeStyle = 'rgba(15,10,8,0.65)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function drawCtaPill(ctx: CanvasRenderingContext2D, label: string, cx: number, cy: number, borderCol: string, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 15px ${FONT_DISPLAY}`;
  const tw = ctx.measureText(label).width;
  const pw = Math.max(220, tw + 48), ph = 36;
  ctx.fillStyle = '#1E1410';
  ctx.beginPath(); ctx.roundRect(cx - pw / 2, cy - ph / 2, pw, ph, ph / 2); ctx.fill();
  ctx.strokeStyle = borderCol; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#FFF7EA'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 0.5);
  ctx.restore();
}

function drawStatus(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status === 'relief' && g.reliefPhase >= 2) {
    const k = clamp((g.statusTimer - g.reliefBannerAt) / 0.6, 0, 1);
    ctx.fillStyle = `rgba(12,24,24,${0.38 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = k;
    const earned = RIBBONS.filter(r => g.earnedRibbons.includes(r.id));
    const panelW = Math.max(460, earned.length * 98 + 80);
    const panelH = earned.length > 0 ? 234 : 184;
    const panelY = H / 2 - panelH / 2;
    panel(ctx, W / 2 - panelW / 2, panelY, panelW, panelH, COLORS.relief);

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const titleY = panelY + 48;
    ctx.font = `700 54px ${FONT_DISPLAY}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(10,18,18,0.82)'; ctx.strokeText('RELIEF ARRIVED', W / 2, titleY);
    ctx.fillStyle = COLORS.relief; ctx.fillText('RELIEF ARRIVED', W / 2, titleY);
    ctx.font = '600 16px system-ui'; ctx.fillStyle = '#FFF7EA'; ctx.fillText('You held the ridge for six minutes.', W / 2, titleY + 42);

    if (earned.length > 0) {
      const bw = 76, bh = 14, gap = 18;
      const total = earned.length * bw + (earned.length - 1) * gap;
      let rx = W / 2 - total / 2;
      const ry = titleY + 72;
      for (const r of earned) {
        drawRibbonBar(ctx, rx, ry, bw, bh, r.stripes);
        ctx.font = `700 10px ${FONT_DISPLAY}`; ctx.fillStyle = COLORS.textMuted;
        ctx.fillText(r.label.toUpperCase(), rx + bw / 2, ry + bh + 12);
        rx += bw + gap;
      }
    }
    const promptY = panelY + panelH - 34;
    if (g.reliefPhase >= 3) {
      const pulse = 0.82 + 0.18 * Math.sin(clock * 3.5);
      drawCtaPill(ctx, 'CLICK TO DEFEND AGAIN', W / 2, promptY, COLORS.warning, k * pulse);
    }
    ctx.restore();
  }
  if (g.status === 'lost') {
    const k = clamp(g.statusTimer / 0.8, 0, 1);
    ctx.fillStyle = `rgba(26,6,10,${0.48 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = k;
    const panelW = 470, panelH = 194;
    const panelY = H / 2 - panelH / 2;
    panel(ctx, W / 2 - panelW / 2, panelY, panelW, panelH, COLORS.critical);

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const titleY = panelY + 50;
    ctx.font = `700 52px ${FONT_DISPLAY}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(20,4,8,0.85)'; ctx.strokeText('POSITION LOST', W / 2, titleY);
    ctx.fillStyle = COLORS.critical; ctx.fillText('POSITION LOST', W / 2, titleY);
    const held = Math.floor(g.heldFor), mm = Math.floor(held / 60), ss = held % 60, left = Math.ceil(MISSION_SECONDS - g.heldFor);
    ctx.font = '600 16px system-ui'; ctx.fillStyle = '#FFF7EA';
    ctx.fillText(`Held for ${mm}:${String(ss).padStart(2, '0')}. Relief was ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} away.`, W / 2, titleY + 46);
    if (g.canRestart()) {
      const pulse = 0.82 + 0.18 * Math.sin(clock * 3.5);
      drawCtaPill(ctx, 'CLICK TO TRY AGAIN', W / 2, panelY + panelH - 36, '#FFF7EA', k * pulse);
    }
    ctx.restore();
  }
}

function drawCursor(ctx: CanvasRenderingContext2D, g: Game) {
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
function reticle(ctx: CanvasRenderingContext2D, aa: boolean) {
  ctx.beginPath();
  if (aa) { ctx.arc(0, 0, 10, 0, TAU); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { ctx.moveTo(dx * 5, dy * 5); ctx.lineTo(dx * 13, dy * 13); } }
  else { ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.moveTo(0, -12); ctx.lineTo(0, 4); ctx.moveTo(-6, -6); ctx.lineTo(0, 0); ctx.lineTo(6, -6); }
  ctx.stroke();
}
