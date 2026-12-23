// Flames that cling to a falling airframe, streaming up and back (world space).
import type { Aircraft } from '../../types.js';
import { clock, getPuff } from '../common.js';
import { heliGeo } from './helicopter.js';
import { still } from './palette.js';

type Points = ReadonlyArray<readonly [x: number, y: number]>;
/** Where each airframe burns, in its own coordinates. */
const JET_FIRES: Points = [[42, 3], [8, 2]];
const TRANSPORT_FIRES: Points = [[-39, -5], [-32, 14], [35, -2]];
/** The first helicopter fire sits at the break, which depends on the model. */
const TROOP_FIRES: [number, number][] = [[0, -1], [-4, -12]], GUNSHIP_FIRES: [number, number][] = [[0, -1], [-4, -12]];
function fires(c: Aircraft): Points {
  if (c.kind === 'jet') return JET_FIRES;
  if (c.kind === 'transport') return TRANSPORT_FIRES;
  const gunship = c.variant === 'gunship', pts = gunship ? GUNSHIP_FIRES : TROOP_FIRES;
  pts[0]![0] = heliGeo(gunship).brk - 3;
  return pts;
}

export function drawAirframeFire(ctx: CanvasRenderingContext2D, c: Aircraft, x: number, y: number, rot: number) {
  const pts = fires(c);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const fire = getPuff('', true), smoke = getPuff('rgba(26,20,18,0.85)');
  ctx.save();
  for (let i = 0; i < pts.length; i++) {
    const lx = pts[i]![0], ly = pts[i]![1];
    const wx = x + cs * lx - sn * ly, wy = y + sn * lx + cs * ly;
    ctx.globalCompositeOperation = 'source-over';
    for (let k = 3; k >= 1; k--) {
      const s = 12 + k * 6;
      ctx.globalAlpha = 0.5 - k * 0.08;
      ctx.drawImage(smoke, wx + k * 9 - s / 2, wy - k * 13 - s / 2, s, s);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const fl = still() ? 0.8 : 0.7 + 0.3 * Math.sin(clock * (26 + k * 7) + i * 2.3 + c.id);
      const s = (17 - k * 3) * fl * (i === 0 ? 1.15 : 0.9);
      ctx.globalAlpha = 0.95 - k * 0.17;
      ctx.drawImage(fire, wx + k * 4.5 - s / 2, wy - k * 6.5 - s / 2, s, s);
    }
  }
  ctx.restore();
}
