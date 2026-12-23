// The red rotating alarm lamp of the last sandbag.
import { clock, drawGlow, puffCache, reducedMotion } from '../common.js';
import { TAU } from '../hud/theme.js';

// On the last sandbag a red rotating beacon on the left end of the pit sweeps its beam across the
// knoll (and flashes when it faces the camera): danger read in the world, quiet enough never to
// compete with a telegraph. The beam is one baked additive wedge.
const BEACON = { x: 70, y: 382 } as const;

function beamSprite(): HTMLCanvasElement {
  let c = puffCache.get('beacon:beam');
  if (c) return c;
  c = document.createElement('canvas'); c.width = 128; c.height = 40;
  const x = c.getContext('2d');
  if (x) {
    for (const [w, a] of [[1, 0.3], [0.62, 0.36], [0.3, 0.5]] as const) {
      const gr = x.createLinearGradient(0, 0, 128, 0);
      gr.addColorStop(0, `rgba(255,70,52,${a})`); gr.addColorStop(0.55, `rgba(255,52,40,${a * 0.45})`); gr.addColorStop(1, 'rgba(255,40,30,0)');
      x.fillStyle = gr;
      x.beginPath(); x.moveTo(0, 20 - 1.5 * w); x.lineTo(128, 20 - 19 * w); x.lineTo(128, 20 + 19 * w); x.lineTo(0, 20 + 1.5 * w); x.closePath(); x.fill();
    }
  }
  puffCache.set('beacon:beam', c);
  return c;
}

export function drawAlarmBeacon(ctx: CanvasRenderingContext2D) {
  const th = clock * 3.4, c = Math.cos(th), face = Math.sin(th), ac = Math.abs(c);
  const calm = reducedMotion?.matches ? 0.5 : 1;
  ctx.save();
  // post and lamp housing
  ctx.fillStyle = '#26221E'; ctx.strokeStyle = '#0E0B09'; ctx.lineWidth = 1;
  ctx.fillRect(BEACON.x - 1.1, BEACON.y + 3, 2.2, 11);
  ctx.beginPath(); ctx.roundRect(BEACON.x - 3.6, BEACON.y + 2, 7.2, 2.6, 0.8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = face > 0.3 ? '#FF5A44' : '#C42222';
  ctx.beginPath(); ctx.moveTo(BEACON.x - 3, BEACON.y + 2); ctx.lineTo(BEACON.x - 3, BEACON.y - 1.5); ctx.arc(BEACON.x, BEACON.y - 1.5, 3, Math.PI, TAU); ctx.lineTo(BEACON.x + 3, BEACON.y + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,236,220,0.85)'; ctx.fillRect(BEACON.x - 1.6, BEACON.y - 3, 1, 3);
  // the sweeping beam (pointing left or right as it turns, slightly down onto the knoll)
  ctx.globalCompositeOperation = 'lighter';
  const L = 110 + 110 * ac, hh = 32 * (0.65 + 0.35 * ac);
  ctx.globalAlpha = 0.6 * (0.6 + 0.4 * ac) * calm;
  ctx.translate(BEACON.x, BEACON.y - 1);
  ctx.rotate(c >= 0 ? 0.1 : Math.PI - 0.1);
  ctx.drawImage(beamSprite(), 0, -hh / 2, L, hh);
  ctx.restore();
  // lamp glow, flaring when the beam faces the camera
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'red', BEACON.x, BEACON.y - 1, 10 + 10 * Math.max(0, face), (0.45 + 0.55 * Math.max(0, face)) * calm);
  ctx.restore();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
