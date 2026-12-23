// One-line event captions pinned under the top edge.
import { clamp } from '../../collision.js';
import { COLORS, PHASES, W } from '../../config.js';
import type { Game } from '../../game.js';
import { cachedLayer } from './layer-cache.js';
import { brassFrame, paintedFace } from './paint.js';
import { floatingCard } from './panels.js';
import { UI, UI_DISPLAY, UI_FONT, ease, measure, rr, still, text } from './theme.js';

const CRITICAL_CAPS = new Set(['MISSILE HIT', 'TANK SHELL HIT', 'OVERRUN!', 'SATCHEL CHARGE!']);

const THREAT_CAPS = new Set([
  'JET INBOUND', 'GUNSHIP INBOUND', 'COMMANDO DROP', 'BANZAI CHARGE!', 'HEAVY TRANSPORT', 'TROOPS GATHERING', 'GUN OVERHEATED', 'ARMOR!',
  'AIR MINE!', 'TANK AIMING'
]);

const RELIEF_CAPS = new Set(['RELIEF INBOUND', '30 SECONDS', '10 SECONDS']);

/** Explanatory sublines for short event callouts, used whenever the sim says one without a subline,
 *  so every caption plate reads as headline + what it means for the player. */
const CAPTION_SUBS: Readonly<Record<string, string>> = {
  'HARD LANDING': 'The fall cracked its hull. Mortar it now.',
  'CRASH LANDING': 'It fell onto another tank and broke up.',
  'DOMINO CUT!': 'A falling trooper cut the chute below him.',
  'CRUSHED!': 'A falling body flattened the men below.',
  'CHAIN BLAST!': 'The mine took everything near it down.',
  'AIM SPOILED': "A near miss threw off the tank's shot.",
  'OFFICER DOWN': 'His squad is stunned. Hit them now!'
};

let capText = '', capSub = '', capSeenAt = 0, capGoneAt = -1, capPrevSim = -1;

/** Caption open / close: a fast centre-out clip-wipe on an always-opaque plate. The plate is fully
 *  open for the caption's whole life; the 0.1 s close wipe runs only AFTER the sim clears it, and only
 *  while frames are rendered continuously. A captured frame therefore shows the whole caption or none
 *  (stepped QA frames never catch a wipe), and live play still gets a clean slide-shut. */
const CAP_WIPE = 0.1;

export function drawCaption(ctx: CanvasRenderingContext2D, g: Game) {
  const simT = g.elapsed + g.statusTimer;
  const cont = capPrevSim >= 0 && simT >= capPrevSim && simT - capPrevSim < CAP_WIPE;
  const advanced = cont && simT > capPrevSim;
  let open = 1;
  if (g.caption) {
    // A fresh caption wipes open only if we are watching it happen; otherwise it is already settled.
    // The same caption said again (or re-said while closing) simply stays / snaps open.
    if (g.caption !== capText || simT < capPrevSim) capSeenAt = advanced ? simT : simT - 1;
    else if (capGoneAt >= 0) capSeenAt = simT - 1;
    capText = g.caption; capSub = g.captionSub || (CAPTION_SUBS[g.caption] ?? ''); capGoneAt = -1;
    open = ease((simT - capSeenAt) / CAP_WIPE);
  } else if (capText) {
    if (capGoneAt < 0) capGoneAt = advanced ? capPrevSim : simT - 1;
    open = 1 - (simT - capGoneAt) / CAP_WIPE;
    if (open <= 0 || still()) { capText = ''; capSub = ''; capGoneAt = -1; }
  }
  capPrevSim = simT;
  // Never over the end-of-mission banners.
  if (!capText || g.status === 'lost' || (g.status === 'relief' && g.reliefPhase >= 2)) return;
  if (still()) open = 1;
  if (open <= 0.02) return;
  drawCaptionPlate(ctx, g, capText, capSub, clamp(open, 0, 1));
}

/** Caption plate: ONE line (kicker, headline, a ruled break, then what it means), pinned flush to the top
 *  edge of the frame like a tab hanging from the bezel. It ends at y 30 (its tight shadow by y 34), well
 *  above the lanes anything flies in (aircraft stay below y 62), so nothing ever passes behind it. */
const CAPTION_PLATE = { y: 0, h: 30, hNoSub: 30 } as const;

const CAP = { title: 17, sub: 11, kicker: 8, padX: 22, rule: 13, subMax: 330 } as const;

function drawCaptionPlate(ctx: CanvasRenderingContext2D, _g: Game, caption: string, sub: string, open: number) {
  const phaseIdx = PHASES.findIndex(p => p.name === caption);
  let accent: string = COLORS.friendly, titleCol: string = UI.text;
  if (CRITICAL_CAPS.has(caption)) { accent = COLORS.critical; titleCol = '#FF7A99'; }
  else if (THREAT_CAPS.has(caption) || phaseIdx >= 0) { accent = COLORS.warning; titleCol = COLORS.warning; }
  else if (RELIEF_CAPS.has(caption)) { accent = COLORS.relief; titleCol = COLORS.relief; }

  ctx.save();
  ctx.textBaseline = 'middle';
  const kicker = phaseIdx >= 0 ? `PHASE ${phaseIdx + 1}` : '';
  const kw = kicker ? measure(ctx, kicker, CAP.kicker, 800, UI_FONT, 0.8) + 12 : 0;
  const titleW = measure(ctx, caption, CAP.title, 900, UI_DISPLAY, 1);
  const subW = sub ? Math.min(CAP.subMax, measure(ctx, sub, CAP.sub, 600)) : 0;
  const contentW = (kicker ? kw + 8 : 0) + titleW + (sub ? CAP.rule * 2 + subW : 0);
  const pw = Math.round(contentW + CAP.padX * 2), ph = CAPTION_PLATE.h;
  const px = Math.round(W / 2 - pw / 2), py = CAPTION_PLATE.y, top = py - 10;
  // Plate shadow and keyline wipe open with the plate itself.
  const half = (pw / 2 + 4) * open;
  ctx.beginPath(); ctx.rect(W / 2 - half, 0, half * 2, py + ph + 8); ctx.clip();
  // The whole plate (chrome and type) is baked once per caption; the wipe clips the cached blit.
  cachedLayer(ctx, 'caption', `${caption}|${sub}`, px - 8, 0, px + pw + 8, py + ph + 8, c => {
    c.textBaseline = 'middle';
    // the plate runs up under the bezel: only its bottom corners show
    floatingCard(c, px, top, pw, ph - top, 7, 0.4);
    brassFrame(c, px, top, pw, ph - top, 7, UI.brass, pw);
    paintedFace(c, px + 1.5, top, pw - 3, ph - top - 1.5, 5.5, '#211812', '#140E0A', pw);
    // accent rails on both ends
    c.fillStyle = accent;
    rr(c, px + 7, py + 7, 3, ph - 14, 1.5); c.fill();
    rr(c, px + pw - 10, py + 7, 3, ph - 14, 1.5); c.fill();
    const cy = py + ph / 2;
    let tx = px + CAP.padX;
    if (kicker) {
      c.fillStyle = accent; rr(c, tx, cy - 6.5, kw, 13, 2.5); c.fill();
      text(c, kicker, tx + kw / 2, cy + 0.5, { size: CAP.kicker, weight: 800, spacing: 0.8, color: UI.ink, align: 'center' });
      tx += kw + 8;
    }
    text(c, caption, tx, cy + 0.5, { size: CAP.title, weight: 900, family: UI_DISPLAY, spacing: 1, color: titleCol, outline: 'rgba(8,4,2,0.9)', outlineW: 3 });
    if (sub) {
      tx += titleW + CAP.rule;
      // a riveted brass rule between the headline and what it means
      c.fillStyle = 'rgba(235,203,139,0.38)'; c.fillRect(Math.round(tx) - 0.5, cy - 7, 1, 14);
      c.fillStyle = accent; c.beginPath(); c.moveTo(tx, cy - 3); c.lineTo(tx + 2.6, cy); c.lineTo(tx, cy + 3); c.lineTo(tx - 2.6, cy); c.closePath(); c.fill();
      text(c, sub, tx + CAP.rule, cy + 0.5, { size: CAP.sub, weight: 600, color: '#F6EBDA', maxW: CAP.subMax });
    }
  });
  if (open < 1) {
    // bright accent edges ride the wipe so a mid-wipe frame reads as motion, not a glitch
    ctx.fillStyle = accent;
    ctx.fillRect(W / 2 - half, 0, 2, ph + 1); ctx.fillRect(W / 2 + half - 2, 0, 2, ph + 1);
  }
  ctx.restore();
}
