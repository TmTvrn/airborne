// Victory: the RELIEF ARRIVED strip, then the gilt unit citation with its medals.
import { clamp } from '../../collision.js';
import { COLORS, H, RIBBONS, W } from '../../config.js';
import type { Game } from '../../game.js';
import type { RibbonId } from '../../types.js';
import { cachedLayer } from './layer-cache.js';
import { brassFrame, paintedFace, rivet } from './paint.js';
import { TAB, drawCtaPill, floatingCard, nameplate } from './panels.js';
import { citationReport } from './report.js';
import { RIBBON_BANDS } from './ribbons.js';
import { CONSOLE_TOP, ENAMEL, GILT, TAU, UI, UI_DISPLAY, UI_FONT, ease, font, measure, rr, still, text } from './theme.js';
import { VICTORY, reportSlide, victoryTime } from './timeline.js';
import { pressVerb } from '../common.js';

/** Both verdicts are opaque documents at the top edge. Victory opens on a slim strip (y 0-34) and later
 *  rolls down the full citation (y 8-64, its medals hanging to about y 74); the defeat telegram is pinned
 *  flush under the frame with its torn edge at about y 64. The relief strike wing (second wave leads at
 *  y 96, the victory pair at y 84) and the defeat's transports pass below. The numbers live in the report. */
const BANNER = { y: 8, h: 56 } as const;

/** One laurel branch: a stem bowing out by `bow` from its base (x0, y0) to its tip (x1, y1), with pointed
 *  leaves splayed alternately off both sides toward the tip, shrinking as they climb. Gold on a dark keyline. */
function laurelBranch(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, bow: number, n = 6) {
  const mx = (x0 + x1) / 2 + bow, my = (y0 + y1) / 2;
  const P = (t: number) => [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1] as const;
  const A = (t: number) => Math.atan2(2 * (1 - t) * (my - y0) + 2 * t * (y1 - my), 2 * (1 - t) * (mx - x0) + 2 * t * (x1 - mx));
  const leaves: Array<[number, number, number, number, number]> = [];
  for (let i = 0; i < n * 2; i++) {
    const side = i % 2 ? 1 : -1, t = 0.06 + 0.8 * i / (n * 2 - 1), [px, py] = P(t);
    leaves.push([px, py, 8.2 - t * 3.2, 2.7 - t * 0.9, A(t) + side * 0.78]);
  }
  const [tx, ty] = P(1);
  leaves.push([tx, ty, 5.6, 2, A(1)]);
  const leaf = (bx: number, by: number, len: number, wid: number, a: number, inset = 0) => {
    const ca = Math.cos(a), sa = Math.sin(a), l = len - inset * 1.6, w = wid - inset;
    const ex = bx + ca * l, ey = by + sa * l, cx = bx + ca * l * 0.45, cy = by + sa * l * 0.45;
    ctx.beginPath(); ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(cx - sa * w * 1.6, cy + ca * w * 1.6, ex, ey);
    ctx.quadraticCurveTo(cx + sa * w * 1.6, cy - ca * w * 1.6, bx, by);
  };
  const stem = () => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // keyline pass, then the gilt leaves, then a lit inner blade on each
  ctx.strokeStyle = GILT.ink; ctx.lineWidth = 2.6; stem(); ctx.stroke();
  ctx.lineWidth = 1.6;
  for (const l of leaves) { leaf(...l); ctx.stroke(); }
  ctx.strokeStyle = GILT.lo; ctx.lineWidth = 1.1; stem(); ctx.stroke();
  ctx.fillStyle = GILT.mid;
  for (const l of leaves) { leaf(...l); ctx.fill(); }
  ctx.fillStyle = GILT.hi;
  for (const [bx, by, len, wid, a] of leaves) { leaf(bx - Math.sin(a) * 0.5, by + Math.cos(a) * -0.5, len, wid, a, 1.1); ctx.fill(); }
}

/** Display type struck in gold: a dark keyline, a bronze bevel under-layer and a bright gilt face. */
function giltText(ctx: CanvasRenderingContext2D, s: string, cx: number, cy: number, size: number, spacing: number) {
  ctx.save();
  ctx.font = font(900, size, UI_DISPLAY); ctx.letterSpacing = `${spacing}px`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  const x = cx + spacing / 2;
  ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#140A02'; ctx.strokeText(s, x, cy + 1.8);
  ctx.fillStyle = '#7A4C10'; ctx.fillText(s, x, cy + 1.8);
  ctx.lineWidth = size * 0.11; ctx.strokeText(s, x, cy);
  const gr = ctx.createLinearGradient(0, cy - size * 0.42, 0, cy + size * 0.38);
  gr.addColorStop(0, '#FFF8DA'); gr.addColorStop(0.42, '#FFE28E'); gr.addColorStop(0.55, '#EDB94F'); gr.addColorStop(1, '#C98B2A');
  ctx.fillStyle = gr; ctx.fillText(s, x, cy);
  ctx.restore();
}

/** A ceremonial scroll ribbon (band with swallow-tail ends folded behind), riveted over a plate's top edge. */
function scrollRibbon(ctx: CanvasRenderingContext2D, cx: number, cy: number, label: string, fill: string, shade: string) {
  const size = 8.5, sp = 1.4, w = Math.round(measure(ctx, label, size, 800, UI_FONT, sp) + 28), h = 15, x = Math.round(cx - w / 2), y = Math.round(cy - h / 2);
  for (const side of [-1, 1] as const) {
    const ex = side < 0 ? x : x + w, ty = y + 4;
    ctx.fillStyle = UI.edge;
    ctx.beginPath(); ctx.moveTo(ex - side * 5, ty - 1.5); ctx.lineTo(ex + side * 15.5, ty - 1.5); ctx.lineTo(ex + side * 10.5, ty + h / 2); ctx.lineTo(ex + side * 15.5, ty + h + 1.5); ctx.lineTo(ex - side * 5, ty + h + 1.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade;
    ctx.beginPath(); ctx.moveTo(ex - side * 4, ty); ctx.lineTo(ex + side * 13, ty); ctx.lineTo(ex + side * 8.5, ty + h / 2); ctx.lineTo(ex + side * 13, ty + h); ctx.lineTo(ex - side * 4, ty + h); ctx.closePath(); ctx.fill();
    // the fold where the band turns under
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.moveTo(ex, y + h); ctx.lineTo(ex - side * 4, ty + h); ctx.lineTo(ex - side * 4, y + h); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = UI.edge; rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, 2.5); ctx.fill();
  const gr = ctx.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#C8FFEC'); gr.addColorStop(0.35, fill); gr.addColorStop(1, shade);
  ctx.fillStyle = gr; rr(ctx, x, y, w, h, 1.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 3, y + 1, w - 6, 1);
  text(ctx, label, cx, y + h / 2 + 0.5, { size, weight: 800, spacing: sp, color: UI.ink, align: 'center' });
}

/** A medal on its ribbon drape, pinned by a gilt bar at `top` and hanging below it: the drape carries
 *  the ribbon's woven stripes, the medal is a struck gold star on a beaded disc. */
const MEDAL = { dw: 16, dh: 19, r: 8.5 } as const;

function medalPendant(ctx: CanvasRenderingContext2D, cx: number, top: number, stripes: readonly [string, string, string]) {
  const { dw, dh, r } = MEDAL, x = cx - dw / 2;
  // drape: stripes across its width, tapering a touch toward the ring
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.moveTo(x + 1, top + 1); ctx.lineTo(x + dw + 1, top + 1); ctx.lineTo(x + dw - 1, top + dh + 1.5); ctx.lineTo(x + 3, top + dh + 1.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + dw, top); ctx.lineTo(x + dw - 2, top + dh); ctx.lineTo(x + 2, top + dh); ctx.closePath(); ctx.clip();
  for (const [a, b, c] of RIBBON_BANDS) { ctx.fillStyle = stripes[c]; ctx.fillRect(x + dw * a, top, dw * (b - a) + 0.3, dh); }
  const sheen = ctx.createLinearGradient(x, 0, x + dw, 0);
  sheen.addColorStop(0, 'rgba(0,0,0,0.3)'); sheen.addColorStop(0.35, 'rgba(255,255,255,0.18)'); sheen.addColorStop(0.6, 'rgba(255,255,255,0.04)'); sheen.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = sheen; ctx.fillRect(x, top, dw, dh);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, top + dh - 3, dw, 3);
  ctx.restore();
  // pin bar across the top of the drape
  ctx.fillStyle = UI.edge; rr(ctx, x - 2.5, top - 2.5, dw + 5, 5, 1.5); ctx.fill();
  const bar = ctx.createLinearGradient(0, top - 2, 0, top + 2);
  bar.addColorStop(0, GILT.hi); bar.addColorStop(1, GILT.lo);
  ctx.fillStyle = bar; rr(ctx, x - 1.8, top - 1.8, dw + 3.6, 3.6, 1.2); ctx.fill();
  // suspension ring
  const ry = top + dh + 1.6;
  ctx.strokeStyle = UI.edge; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cx, ry, 2, 0, TAU); ctx.stroke();
  ctx.strokeStyle = GILT.mid; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, ry, 2, 0, TAU); ctx.stroke();
  // medal: beaded rim, gilt disc, struck star
  const my = ry + 2 + r;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(cx + 0.8, my + 1.4, r + 1, 0, TAU); ctx.fill();
  ctx.fillStyle = UI.edge; ctx.beginPath(); ctx.arc(cx, my, r + 1.1, 0, TAU); ctx.fill();
  const disc = ctx.createRadialGradient(cx - r * 0.4, my - r * 0.45, 0.5, cx, my, r);
  disc.addColorStop(0, '#FFF4CC'); disc.addColorStop(0.45, GILT.mid); disc.addColorStop(1, GILT.lo);
  ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(cx, my, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,8,0.75)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(cx, my, r - 1.9, 0, TAU); ctx.stroke();
  const star = (R: number, oy: number) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? R * 0.45 : R; ctx.lineTo(cx + Math.cos(a) * rad, my + oy + Math.sin(a) * rad); }
    ctx.closePath();
  };
  ctx.fillStyle = 'rgba(70,40,8,0.8)'; star(r - 2.4, 0.7); ctx.fill();
  ctx.fillStyle = '#FFF1C2'; star(r - 2.4, 0); ctx.fill();
  ctx.fillStyle = stripes[2]; ctx.beginPath(); ctx.arc(cx, my, 1.3, 0, TAU); ctx.fill();
}

interface VictoryLayout {
  px: number; py: number; pw: number; ph: number; lx: number; titleW: number; title: string; sub: string;
  medals: ReadonlyArray<{ x: number; r: (typeof RIBBONS)[number] }>; medalTop: number; ctaX: number; ctaW: number; dividers: number[];
}

const VIC = { padX: 22, gap: 20, title: 29, sub: 11.5, laurel: 25, medalGap: 14 } as const;

/** The layout only depends on which ribbons were earned. */
let cachedLayout: { key: string; layout: VictoryLayout } | null = null;
function victoryLayout(ctx: CanvasRenderingContext2D, g: Game): VictoryLayout {
  const key = g.earnedRibbons.join(',');
  if (cachedLayout?.key !== key) cachedLayout = { key, layout: computeLayout(ctx, g) };
  return cachedLayout.layout;
}
function computeLayout(ctx: CanvasRenderingContext2D, g: Game): VictoryLayout {
  const title = 'RELIEF ARRIVED', sub = commendation(g.earnedRibbons);
  const titleW = measure(ctx, title, VIC.title, 900, UI_DISPLAY, 1.2);
  const leftW = Math.max(titleW + VIC.laurel * 2, measure(ctx, sub, VIC.sub, 600)) + 8;
  const earned = RIBBONS.filter(r => g.earnedRibbons.includes(r.id));
  const itemW = earned.map(r => Math.max(MEDAL.dw + 12, measure(ctx, r.label, 7.5, 800, UI_FONT, 0.5)));
  const medalsW = itemW.reduce((a, b) => a + b, 0) + Math.max(0, earned.length - 1) * VIC.medalGap;
  const ctaW = Math.max(196, measure(ctx, `${pressVerb()} TO PLAY AGAIN`, 11.5, 800, UI_FONT, 1.6) + 64);
  const pw = Math.round(VIC.padX * 2 + leftW + (earned.length ? VIC.gap * 2 + medalsW : 0) + VIC.gap * 2 + ctaW);
  const px = Math.round(W / 2 - pw / 2), py = BANNER.y, ph = BANNER.h;
  const lx = px + VIC.padX + leftW / 2;
  let dx = px + VIC.padX + leftW + VIC.gap;
  const dividers = [dx], medals: Array<{ x: number; r: (typeof RIBBONS)[number] }> = [];
  if (earned.length) {
    let mx = dx + VIC.gap;
    earned.forEach((r, i) => { medals.push({ x: mx + itemW[i]! / 2, r }); mx += itemW[i]! + VIC.medalGap; });
    dx += VIC.gap + medalsW + VIC.gap;
    dividers.push(dx);
  }
  return { px, py, pw, ph, lx, titleW, title, sub, medals, medalTop: py + 22, ctaX: dx + VIC.gap + ctaW / 2, ctaW, dividers };
}

/** The cartouche itself (baked): gilt frame, teal enamel field, laurel-framed title, citation, the
 *  engraved medal captions and the scroll ribbon over the top edge. */
function victoryPlate(c: CanvasRenderingContext2D, L: VictoryLayout) {
  const { px, py, pw, ph, lx, titleW } = L;
  floatingCard(c, px, py, pw, ph, 10, 0.5);
  brassFrame(c, px, py, pw, ph, 10, UI.brass, 7);
  paintedFace(c, px + 2.5, py + 2.5, pw - 5, ph - 5, 8, ENAMEL.top, ENAMEL.bot, 7, 0.26);
  // inner gilt bead: the plate reads as an engraved presentation cartouche
  c.strokeStyle = 'rgba(255,226,150,0.42)'; c.lineWidth = 1; rr(c, px + 5.5, py + 5.5, pw - 11, ph - 11, 6); c.stroke();
  rivet(c, px + 10, py + 10); rivet(c, px + pw - 10, py + 10); rivet(c, px + 10, py + ph - 10); rivet(c, px + pw - 10, py + ph - 10);
  c.textBaseline = 'middle';
  // a laurel wreath framing the verdict: two branches rising from under the title's ends, curling in
  const half = titleW / 2 + 12;
  laurelBranch(c, lx - half + 2, py + 37, lx - half + 5, py + 8, -14);
  laurelBranch(c, lx + half - 2, py + 37, lx + half - 5, py + 8, 14);
  giltText(c, L.title, lx, py + 24, VIC.title, 1.2);
  text(c, L.sub, lx, py + 46, { size: VIC.sub, weight: 600, color: '#F4ECD8', align: 'center' });
  for (const d of L.dividers) {
    c.fillStyle = 'rgba(255,226,150,0.32)'; c.fillRect(d, py + 11, 1, ph - 22);
    c.fillStyle = GILT.hi; c.beginPath(); c.moveTo(d + 0.5, py + ph / 2 - 3); c.lineTo(d + 3, py + ph / 2); c.lineTo(d + 0.5, py + ph / 2 + 3); c.lineTo(d - 2, py + ph / 2); c.closePath(); c.fill();
  }
  for (const m of L.medals) text(c, m.r.label, m.x, py + 13, { size: 7.5, weight: 800, spacing: 0.5, color: GILT.hi, align: 'center' });
  // the medal group carries the same brass CITATIONS nameplate as the console panel and the title rack
  if (L.medals.length) {
    const first = L.medals[0]!.x, last = L.medals[L.medals.length - 1]!.x;
    const tw = measure(c, 'CITATIONS', TAB.size, 800, UI_FONT, TAB.spacing) + 12;
    nameplate(c, Math.round((first + last) / 2 - tw / 2), py - TAB.lift - 1, 'CITATIONS');
  }
  scrollRibbon(c, lx, py, 'MISSION COMPLETE', COLORS.relief, '#2E9C7C');
}

function victoryBanner(ctx: CanvasRenderingContext2D, g: Game, medalsIn: number, drop: number, progress: number) {
  const L = victoryLayout(ctx, g);
  // Baked once at its seat; the roll-down only slides the blit.
  cachedLayer(ctx, 'debrief', `win|${L.px}|${L.pw}|${g.earnedRibbons.join(',')}`, L.px - 26, L.py - 12, L.px + L.pw + 26, L.py + L.ph + 10, c => victoryPlate(c, L), -drop);
  // Medals are pinned one after another, each dropping onto its pin.
  for (let i = 0; i < L.medals.length; i++) {
    const m = L.medals[i]!, k = still() ? 1 : ease(clamp(medalsIn * L.medals.length - i, 0, 1));
    if (k <= 0.01) continue;
    const top = L.medalTop, bottom = top + MEDAL.dh + MEDAL.r * 2 + 8;
    ctx.globalAlpha = Math.min(1, k * 1.6);
    cachedLayer(ctx, `medal${i}`, m.r.id, m.x - 13, top - 4, m.x + 13, bottom, c => medalPendant(c, m.x, top, m.r.stripes), -drop - 9 * (1 - k));
  }
  ctx.globalAlpha = 1;
  drawCtaPill(ctx, `${pressVerb()} TO PLAY AGAIN`, L.ctaX, L.py - drop + L.ph / 2 + 0.5, COLORS.relief, 1, progress, L.ctaW, 30);
}

/** The opening victory beat: the same gilt-on-teal cartouche cut down to one line and pinned under the
 *  bezel (y 0-34), laurelled RELIEF ARRIVED and the restart pill, so the strike owns the frame. */
const STRIP = { h: 34, title: 21, padX: 16, gap: 18, laurel: 24, ctaH: 24 } as const;

interface StripLayout { px: number; pw: number; ph: number; lx: number; titleW: number; ctaX: number; ctaW: number; divX: number; }

function stripLayout(ctx: CanvasRenderingContext2D): StripLayout {
  const titleW = measure(ctx, 'RELIEF ARRIVED', STRIP.title, 900, UI_DISPLAY, 1);
  const leftW = titleW + STRIP.laurel * 2;
  const ctaW = Math.max(176, measure(ctx, `${pressVerb()} TO PLAY AGAIN`, 11.5, 800, UI_FONT, 1.6) + 56);
  const pw = Math.round(STRIP.padX * 2 + leftW + STRIP.gap * 2 + ctaW);
  const px = Math.round(W / 2 - pw / 2), lx = px + STRIP.padX + leftW / 2, divX = Math.round(px + STRIP.padX + leftW + STRIP.gap);
  return { px, pw, ph: STRIP.h, lx, titleW, ctaX: divX + STRIP.gap + ctaW / 2, ctaW, divX };
}

function stripPlate(c: CanvasRenderingContext2D, L: StripLayout) {
  const top = -10, { px, pw, ph } = L, cy = ph / 2;
  floatingCard(c, px, top, pw, ph - top, 9, 0.4);
  brassFrame(c, px, top, pw, ph - top, 9, UI.brass, 5);
  paintedFace(c, px + 2.5, top, pw - 5, ph - top - 2.5, 7, ENAMEL.top, ENAMEL.bot, 5, 0.26);
  c.strokeStyle = 'rgba(255,226,150,0.42)'; c.lineWidth = 1; rr(c, px + 5.5, top, pw - 11, ph - top - 5.5, 5); c.stroke();
  rivet(c, px + 10, ph - 10, 1.8); rivet(c, px + pw - 10, ph - 10, 1.8);
  c.textBaseline = 'middle';
  const half = L.titleW / 2 + 13;
  laurelBranch(c, L.lx - half + 1, cy + 11, L.lx - half + 4, cy - 10, -9, 5);
  laurelBranch(c, L.lx + half - 1, cy + 11, L.lx + half - 4, cy - 10, 9, 5);
  giltText(c, 'RELIEF ARRIVED', L.lx, cy + 0.5, STRIP.title, 1);
  const d = L.divX;
  c.fillStyle = 'rgba(255,226,150,0.32)'; c.fillRect(d, 8, 1, ph - 16);
  c.fillStyle = GILT.hi; c.beginPath(); c.moveTo(d + 0.5, cy - 3); c.lineTo(d + 3, cy); c.lineTo(d + 0.5, cy + 3); c.lineTo(d - 2, cy); c.closePath(); c.fill();
}

function victoryStrip(ctx: CanvasRenderingContext2D, alpha: number, drop: number, progress: number) {
  const L = stripLayout(ctx);
  ctx.globalAlpha = alpha;
  cachedLayer(ctx, 'strip', `${L.px}|${L.pw}`, L.px - 12, 0, L.px + L.pw + 12, L.ph + 10, c => stripPlate(c, L), -drop);
  drawCtaPill(ctx, `${pressVerb()} TO PLAY AGAIN`, L.ctaX, L.ph / 2 + 0.5 - drop, COLORS.relief, alpha, progress, L.ctaW, STRIP.ctaH);
  ctx.globalAlpha = 1;
}

/** What each ribbon commends, for the victory citation line. */
const CITATION: Readonly<Record<RibbonId, string>> = {
  ironRidge: 'an unbroken line', domino: 'chain kills', coldSteel: 'a cool barrel', interceptor: 'sharp intercepts'
};

/** One short citation tied to the ribbons this run earned (falls back to the plain verdict). */
function commendation(earned: ReadonlyArray<RibbonId>): string {
  const p = RIBBONS.filter(r => earned.includes(r.id)).map(r => CITATION[r.id]);
  if (p.length === 0) return 'You held the ridge for six minutes.';
  if (p.length === RIBBONS.length) return 'Full rack: every citation earned.';
  return `Cited for ${p.length === 1 ? p[0] : `${p.slice(0, -1).join(', ')} and ${p[p.length - 1]}`}.`;
}

let vignette: CanvasGradient | null = null;

export function drawVictory(ctx: CanvasRenderingContext2D, g: Game) {
  const t = victoryTime(g);
  const ks = still() ? 1 : ease(t / VICTORY.strip);                               // the slim strip drops in with the banner beat
  const kb = still() ? 1 : ease((t - VICTORY.ceremony) / VICTORY.banner);         // the full citation, once the field has swept
  const km = still() ? 1 : clamp((t - VICTORY.medals) / VICTORY.medalDur, 0, 1);  // then its medals are pinned one by one
  const kr = reportSlide(g);                                                      // and the report slides up over the console
  const progress = g.canRestart() ? 1 : clamp(t / 1.4, 0, 0.97);
  ctx.save();
  ctx.textBaseline = 'middle';
  // A light warm edge vignette only, once the ceremony starts: the strike stays fully visible.
  if (kb > 0.01) {
    if (!vignette) {
      vignette = ctx.createRadialGradient(W / 2, 250, 300, W / 2, 250, 660);
      vignette.addColorStop(0, 'rgba(20,12,6,0)'); vignette.addColorStop(1, 'rgba(20,12,6,0.18)');
    }
    ctx.globalAlpha = kb; ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, CONSOLE_TOP - 10); ctx.globalAlpha = 1;
  }
  // The full citation is opaque and wider than the strip: it rolls down over it from above the frame.
  if (kb < 1) victoryStrip(ctx, ks, (1 - ks) * 22, progress);
  if (kb > 0) victoryBanner(ctx, g, km, (1 - kb) * (BANNER.y + BANNER.h + 14), progress);
  if (kr > 0 && kr < 1) citationReport(ctx, g, (1 - kr) * (H - CONSOLE_TOP + 16));
  ctx.restore();
}

export function resetVictoryCache() { cachedLayout = null; }
