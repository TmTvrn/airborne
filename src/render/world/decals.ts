// Battlefield scars: ground marks, wreck hulks, their fire light and smoke.
import { assets } from '../../assets.js';
import { smoothstep } from '../../collision.js';
import type { Game } from '../../game.js';
import { FillBatch, SMOKE, clock, drawSmokeColumn, extendFxBudget, hash01, ruinFxBudget } from '../common.js';
import { drawGroundLight } from './fire-light.js';
import { drawGroundMarks, markAge } from './ground-marks.js';
import { WRECK_LIFE, charred, drawAirWreck, drawTankWreck, wreckFlames, wreckKind, wreckLane, wreckY } from './wrecks.js';

let wrecksWarm = false;
/** Glowing flecks of fresh craters, filled in one batch over the ground light. */
const emberBatch = new FillBatch();

function queueCraterEmbers(g: Game) {
  const ds = g.decals;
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
      emberBatch.circle(k % 3 ? '#FF7A26' : '#FFD27A', fl * (0.55 + 0.45 * hash01(d.seed + k)), ex, ey, 0.9 + 0.9 * hash01(d.seed * 7.1 + k), 'lighter');
    }
  }
}

/** Wreck hulks. An older wreck buried under a newer one is drawn as scattered debris only. */
function drawHulks(ctx: CanvasRenderingContext2D, g: Game) {
  const ds = g.decals;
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
}

/**
 * Dense black columns off burning hulks, short plumes off the newest craters. The newest hulk gets
 * the full rolling column; older ones the cached plume; craters only while sprite budget remains.
 */
function drawWreckSmoke(ctx: CanvasRenderingContext2D, g: Game, crowded: boolean) {
  const ds = g.decals;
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
}

export function drawDecals(ctx: CanvasRenderingContext2D, g: Game) {
  // Bake the burnt-out hulks with the rest of the FX on the first frame, never mid-fight.
  if (!wrecksWarm && assets.sprites.tank) { wrecksWarm = true; charred('tank', 'hull'); charred('tank', 'turret'); }
  ctx.imageSmoothingQuality = 'medium'; // soft FX sprites (glows, flames, smoke) raster at half the bicubic cost
  // A sky crowded with airframes (each several image draws) leaves fewer sprites for the smoke plumes.
  const crowded = g.status !== 'lost' && g.aircraft.length > 12;
  if (g.status === 'lost') ruinFxBudget();
  else if (crowded) extendFxBudget('decal', -6);
  drawGroundMarks(ctx, g);
  queueCraterEmbers(g);
  drawGroundLight(ctx, g, emberBatch);
  drawHulks(ctx, g);
  drawWreckSmoke(ctx, g, crowded);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingQuality = 'high';
}
