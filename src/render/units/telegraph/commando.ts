// Commando carrier, drop zone and satchel fuse.
import { clamp } from '../../../collision.js';
import { UNITS, W, groundAt } from '../../../config.js';
import type { Aircraft, Trooper } from '../../../types.js';
import { FONT_DISPLAY, TAU, clock, drawAlertDiamond } from '../../common.js';
import { heliGeo } from '../helicopter.js';
import { daggerChip } from '../icons.js';
import { TEL, TEL_HOT, TEL_UNDER, blink, pulse, still } from '../palette.js';
import { laneDepthR } from '../trooperFigure.js';
import { queueLabel, queueTag } from './labels.js';
import { DROP_X } from './layout.js';
import { yieldLine } from './lineGaps.js';
import { type ThreatView, labelAlpha, lineA, telA, telW } from './ranking.js';
import { candy, chevron, inked } from './shapes.js';

/** Commando drop zone: a ground ring on the knoll with a drop chevron. */
export function drawDropZone(ctx: CanvasRenderingContext2D, x: number, a: number) {
  if (a <= 0.03) return;
  const y = groundAt(x) + 1, pk = pulse(7);
  ctx.save(); ctx.globalAlpha = a;
  ctx.beginPath(); ctx.ellipse(x, y, 32 + pk * 4, 9.5 + pk * 1.2, 0, 0, TAU); candy(ctx, 2.4, 50, false, 7);
  const bob = still() ? 0 : Math.sin(clock * 6) * 3;
  chevron(ctx, x, y - 20 + bob, 11, Math.PI / 2); inked(ctx, TEL, 3, 3.4);
  ctx.restore();
}

/**
 * Commando aboard a helicopter. Its one label is a red "!" diamond over the rotor, shown only while
 * the carrier is inbound to its drop (the only "!" diamond in the game); the next two hits also draw
 * the drop line and the drop zone ring on the knoll. The door light (drawHeli) marks it in the world.
 */
export function drawCommandoCarrier(ctx: CanvasRenderingContext2D, h: Aircraft & { kind: 'helicopter' }, v: ThreatView) {
  const G = heliGeo(h.variant === 'gunship');
  const s = v.s, a = telA(s);
  const dz = DROP_X;
  // still off screen: the right-edge chip (commando glyph) announces it
  if (h.x - G.w * 0.4 > W) return;
  if (a > 0.03) {
    if (v.hasLine) {
      ctx.save(); ctx.globalAlpha = lineA(s);
      ctx.lineCap = 'round';
      yieldLine(ctx, v.pts, v.rank, () => candy(ctx, telW(s, 2.6), 90, false, 8));
      ctx.restore();
    }
    if (h.x < W + 20) drawDropZone(ctx, dz, a);
  }
  // inbound to the drop: the "!" diamond rides just above the rotor (nudged clear of other labels)
  if (h.x > dz - 10 && h.x < W - 6) {
    const k = pulse(7), sc = 0.82 + k * 0.06, top = h.y + G.my - 4;
    queueLabel(h.x + G.mx, top - 14, 26, 26, Math.max(0.8, a), (lx, ly) => drawAlertDiamond(ctx, lx, ly, TEL, '!', sc));
  }
}

/** Commando planting a charge on the ridge: fuse ring burning down, and ONE label (SATCHEL CHARGE for the next two hits, else the dagger chip). */
export function drawLedgeDanger(ctx: CanvasRenderingContext2D, t: Trooper, s: number) {
  const cy = t.y + laneDepthR(t.depth) - 4;
  const a = telA(s);
  const k = 1 - clamp(t.stateTimer / UNITS.commandoLedgeTime, 0, 1);
  const on = blink(5 + 10 * k, 0.55);
  if (a > 0.03) {
    ctx.save(); ctx.globalAlpha = a;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(t.x, cy, 26, 0, TAU); ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = 8; ctx.stroke();
    ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(255,58,34,0.45)'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(t.x, cy, 26, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k));
    ctx.strokeStyle = on ? TEL_HOT : TEL; ctx.lineWidth = 4; ctx.stroke();
    // fuse spark at the burning end of the ring
    const fa = -Math.PI / 2 + TAU * (1 - k), fx = t.x + Math.cos(fa) * 26, fy = cy + Math.sin(fa) * 26;
    ctx.fillStyle = '#FFF4C0'; ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, TAU); ctx.fill();
    ctx.restore();
    // label to the right of the fuse ring (away from the gun and the pit bracket corners)
    ctx.font = `900 9px ${FONT_DISPLAY}`;
    const w = ctx.measureText('SATCHEL CHARGE').width + 10;
    queueTag(ctx, t.x + 34 + w / 2, cy - 6, 'SATCHEL CHARGE', on ? TEL_HOT : TEL, labelAlpha(s), 9);
  }
  // later ranks: the dagger chip rides above the saboteur instead (one label per threat)
  if (labelAlpha(s) < 0.5) { ctx.save(); daggerChip(ctx, t.x + 2, cy - 36, on && a > 0.5); ctx.restore(); }
}
