// Battlefield scars: ground marks, wreck hulks, their fire light and smoke.
import { assets } from '../../assets.js';
import { smoothstep } from '../../collision.js';
import { W, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import { BEDROCK_Y, FillBatch, SMOKE, clock, drawLightPool, drawSmokeColumn, duskAmount, extendFxBudget, hash01, poolSprite, ruinFxBudget } from '../common.js';
import { drawGroundMarks, markAge } from './ground-marks.js';
import { syncPlateRelief } from './plate.js';
import { WRECK_LIFE, charred, drawAirWreck, drawTankWreck, wreckFlames, wreckKind, wreckLane, wreckY } from './wrecks.js';

let wrecksWarm = false;

export function drawDecals(ctx: CanvasRenderingContext2D, g: Game) {
  syncPlateRelief(ctx, g);
  // Bake the burnt-out hulks with the rest of the FX on the first frame, never mid-fight.
  if (!wrecksWarm && assets.sprites.tank) { wrecksWarm = true; charred('tank', 'hull'); charred('tank', 'turret'); }
  ctx.imageSmoothingQuality = 'medium'; // soft FX sprites (glows, flames, smoke) raster at half the bicubic cost
  const ds = g.decals;
  if (g.status === 'lost') ruinFxBudget();
  // A sky crowded with airframes (each several image draws) leaves fewer sprites for the smoke plumes.
  else if (g.aircraft.length > 12) extendFxBudget('decal', -6);
  const crowded = g.status !== 'lost' && g.aircraft.length > 12;
  // 1. Ground marks (craters, scorch, soot beds under wrecks) from the cached layer + live embers.
  drawGroundMarks(ctx, g);
  let embers = 0;
  for (let i = ds.length - 1; i >= 0 && embers < 8; i--) {
    const d = ds[i]!;
    if (d.kind === 'wreck') continue;
    embers++;
    const age = markAge(g, d), ember = 1 - smoothstep(d.kind === 'crater' ? 2 : 1.5, d.kind === 'crater' ? 9 : 7, age);
    if (ember <= 0.02) continue;
    // Glowing flecks scattered in the fresh crater (the warm light itself is the ground pool): no flat glow disc.
    const fl = ember * (0.7 + 0.3 * Math.sin(clock * 8 + d.seed * 3.1));
    for (let k = 0; k < 6; k++) {
      const u = (hash01(d.seed * 3.7 + k * 1.9) - 0.5) * 1.6, ex = d.x + u * d.r, ey = d.y - 1 + (hash01(d.seed * 5.3 + k * 2.3) - 0.6) * d.r * 0.22;
      lightBatch.circle(k % 3 ? '#FF7A26' : '#FFD27A', fl * (0.55 + 0.45 * hash01(d.seed + k)), ex, ey, 0.9 + 0.9 * hash01(d.seed * 7.1 + k), 'lighter');
    }
  }
  drawGroundLight(ctx, g);
  // 2. Wreck hulks. An older wreck buried under a newer one is drawn as scattered debris only.
  for (let i = 0; i < ds.length; i++) {
    const d = ds[i]!;
    if (d.kind !== 'wreck') continue;
    const kind = wreckKind(d.r);
    let remnant = false;
    for (let j = i + 1; j < ds.length; j++) { const o = ds[j]!; if (o.kind === 'wreck' && Math.abs(o.x - d.x) < (kind === 'transport' ? 50 : 30)) { remnant = true; break; } }
    const age = WRECK_LIFE - d.life, burn = 1 - smoothstep(4, 20, age);
    ctx.save();
    ctx.globalAlpha = Math.min(1, d.life / 6);
    // Sat on the ground line, never sunk below it into the dirt band.
    ctx.translate(d.x + (hash01(d.seed * 4.7) - 0.5) * 6, wreckY(d));
    // A hulk on the far depth lane (its bed above the base line) is drawn ~0.9x, like the live tanks.
    if (kind === 'tank') { const ls = wreckLane(d); if (ls !== 1) ctx.scale(ls, ls); drawTankWreck(ctx, d, burn, remnant); }
    else if (!remnant) drawAirWreck(ctx, d, kind, burn);
    ctx.restore();
    if (!remnant) wreckFlames(ctx, d, kind, burn);
  }
  // 3. Smoke: dense black columns off burning hulks, short-lived plumes off the newest craters.
  // The newest burning hulk gets the full rolling column; older ones the cached plume with a few
  // young puffs; fresh craters a short plume only while sprites remain (never vector stand-ins).
  let plumes = 0, columns = 0;
  for (let i = ds.length - 1; i >= 0; i--) {
    const d = ds[i]!;
    const fade = Math.min(1, d.life / 6);
    if (d.kind === 'wreck') {
      const age = WRECK_LIFE - d.life, kind = wreckKind(d.r);
      const dense = 1 - smoothstep(22, 40, age);
      const w = kind === 'transport' ? 20 : 14;
      drawSmokeColumn(ctx, d.x + 3, wreckY(d) - 2 - (kind === 'tank' ? 20 : 12), d.seed, {
        height: 130 + 100 * dense, width: w * (0.55 + 0.45 * dense), count: 7, color: SMOKE.black, topColor: SMOKE.dark,
        alpha: (0.35 + 0.6 * dense) * fade, speed: 0.22, drift: 0.32, fireLit: age < 20, cheap: crowded || columns++ > 0
      });
    } else if (plumes < 3 && (d.kind === 'crater' || (d.kind === 'scorch' && d.r <= 30))) {
      const age = markAge(g, d), k = 1 - smoothstep(0.5, 4.5, age);
      if (k > 0.02 && ++plumes) drawSmokeColumn(ctx, d.x, d.y - 4, d.seed, { height: 60 + d.r * 2.4, width: 7 + d.r * 0.45, count: 3, color: SMOKE.dark, topColor: SMOKE.grey, alpha: 0.8 * k, speed: 0.45, drift: 0.3, optional: true }, 'decal');
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingQuality = 'high';
}

const lightBins = new Float32Array(24);

const lightBatch = new FillBatch(); // crater embers

/**
 * Fire lights the terrain: a warm additive pool on the sand under every live blast, burning
 * wreck, burning crater, napalm fire and low burning aircraft (stronger at dusk). The two
 * strongest get the smooth sprite, the rest are batched bands. Kept above the bedrock strip.
 */
function drawGroundLight(ctx: CanvasRenderingContext2D, g: Game) {
  const dusk = duskAmount(g), gain = 0.62 + 0.5 * dusk;
  ctx.save();
  ctx.beginPath(); ctx.rect(-20, 0, W + 40, BEDROCK_Y); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  // Every pool is the soft sprite (no hard-edged bands), at most POOL_MAX of them, strongest sources first.
  let n = 0, pools = 0;
  const pool = (x: number, y: number, rx: number, a: number, sy: number, hot = false) => {
    if (pools >= POOL_MAX || a <= 0.02) return;
    pools++;
    if (hot) drawLightPool(ctx, x, y, rx, a, sy); else poolSprite(ctx, x, y, rx, a, sy);
  };
  for (let i = g.explosions.length - 1; i >= 0 && n < 6; i--) {
    const e = g.explosions[i]!;
    if (e.life <= 0 || e.kind === 'flak') continue;
    const gy = groundAt(e.x), h = gy - e.y;
    if (h > 180) continue;
    n++;
    const k = Math.min(1, Math.max(0, 1 - e.life / e.maxLife));
    const a = (1 - k) ** 1.1 * gain * (e.kind === 'big' ? 1.1 : 1) * (1 - h / 180);
    pool(e.x, gy + 1, e.radius * (2.3 + 1.2 * k), a, 0.22, n <= 2 && a > 0.25);
  }
  let hulks = 0;
  for (let i = g.decals.length - 1; i >= 0 && hulks < 4; i--) {
    const d = g.decals[i]!;
    if (d.kind !== 'wreck') continue;
    const burn = 1 - smoothstep(6, 26, WRECK_LIFE - d.life);
    if (burn <= 0.02) continue;
    hulks++;
    const fl = 0.82 + 0.18 * Math.sin(clock * 13 + d.seed * 3) * Math.sin(clock * 5.3 + d.seed);
    pool(d.x, d.y + 1, 56 + d.r * 1.3, burn * gain * 0.85 * fl, 0.24, hulks <= 1);
  }
  for (const c of g.aircraft) {
    if (c.state !== 'dying') continue;
    const gy = groundAt(c.x), h = gy - c.y;
    if (h < 160 && h > -10) pool(c.x, gy + 1, 50 + (160 - h) * 0.3, gain * 0.6 * (1 - h / 160), 0.22);
  }
  // Napalm and ground fires: bin the fire particles hugging the ground and light each burning stretch.
  lightBins.fill(0);
  for (const p of g.particles) {
    if (!p.alive || p.kind !== 'fire' || p.x < 0 || p.x >= W) continue;
    if (groundAt(p.x) - p.y < 40) lightBins[Math.floor(p.x / 40)]! += p.size * 0.05;
  }
  for (let i = 0; i < lightBins.length; i++) {
    const v = Math.min(1, lightBins[i]!);
    if (v > 0.12) { const x = i * 40 + 20; pool(x, groundAt(x) + 1, 46 + 30 * v, v * gain * 0.7, 0.24); }
  }
  let craters = 0;
  for (let i = g.decals.length - 1; i >= 0 && craters < 5; i--) {
    const d = g.decals[i]!;
    if (d.kind === 'wreck') continue;
    // Fresh craters keep burning for a few seconds.
    const ember = 1 - smoothstep(1.5, 7, markAge(g, d));
    if (ember > 0.05 && ++craters) pool(d.x, d.y + 1, d.r * 2.6, ember * gain * 0.34 * (0.8 + 0.2 * Math.sin(clock * 9 + d.seed)), 0.24);
  }
  lightBatch.flush(ctx); // the small ember glows in fresh craters (queued by drawDecals)
  ctx.restore();
}

const POOL_MAX = 7;
