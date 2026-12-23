// Explosions, by archetype. Every blast keeps the same staging (white flash, fireball, black smoke,
// debris), but its silhouette depends on what blew up, read from the blast's kind, radius, height
// above the ground and a per-blast seed: air (an airframe torn apart), pop (a trooper or small hit),
// ground (a shell or bomb impact), heavy (tank kill, crash, carpet bomb, pit hit) and hero (the pit
// going up). Flak bursts are their own small thing.
import { GROUND_Y, KNOLL, KNOLL_FOOT_X, W, groundAt } from '../../config.js';
import { clamp } from '../../collision.js';
import type { Game } from '../../game.js';
import { BEDROCK_Y, duskAmount } from '../common.js';
import { airBurst } from './airBurst.js';
import { setBankColours } from './baseDust.js';
import { blastSeed, type Blast } from './blast.js';
import { flushShards } from './debris.js';
import { FLAK_DETAIL, flakBurst } from './flak.js';
import { groundBlast, heavyBlast, heroBlast } from './groundBlasts.js';
import { popBlast } from './popBlast.js';
import { flushBlastLayer } from './queues.js';
import { blastDebris } from './simDebris.js';

/** How many of the newest blasts get dirt fans, debris, licks, rings and every lobe. */
const DETAIL_BLASTS = 8;

let groundClipPath: Path2D | null = null;
/** Everything above the ground line plus a few px (the knoll profile, then the flat): the clip of the blast layer. */
function groundClip(): Path2D {
  if (!groundClipPath) {
    const p = new Path2D();
    p.moveTo(-40, -60); p.lineTo(W + 40, -60); p.lineTo(W + 40, GROUND_Y + 5);
    for (let i = KNOLL.length - 1; i >= 0; i--) { const k = KNOLL[i]!; p.lineTo(k.x, Math.min(BEDROCK_Y, k.y + (k.x < KNOLL_FOOT_X ? 9 : 5))); }
    p.lineTo(-40, KNOLL[0]!.y + 9);
    p.closePath();
    groundClipPath = p;
  }
  return groundClipPath;
}

function drawBlast(b: Blast) {
  const { e } = b, R = e.radius;
  // Blasts well above the ground are air bursts whatever their kind.
  if (e.kind === 'air' || groundAt(e.x) - e.y > 44) {
    if (R < (e.kind === 'air' ? 46 : 60)) { popBlast(b); return; }
    airBurst(b);
    if (b.detail) blastDebris(b, 'air');
    return;
  }
  if (e.kind === 'ground' && R < 53) { popBlast(b); return; }
  if (e.kind === 'ground') groundBlast(b);
  else if (R >= 100) heroBlast(b);
  else heavyBlast(b);
  if (b.detail) blastDebris(b, e.kind !== 'ground' && R >= 74 ? 'armour' : 'ground');
}

export function drawExplosions(ctx: CanvasRenderingContext2D, g: Game) {
  setBankColours(duskAmount(g));
  ctx.save();
  // FX sprites are soft and mostly upscaled: bilinear rasters at about half the cost of bicubic.
  ctx.imageSmoothingQuality = 'medium';
  // Blasts erupt out of the ground: nothing of them is drawn into the dirt band or the bedrock strip.
  ctx.clip(groundClip());
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  let live = 0, flak = 0;
  for (const e of g.explosions) if (e.life > 0) { if (e.kind === 'flak') flak++; else live++; }
  for (const e of g.explosions) {
    if (e.life <= 0) continue;
    // live and flak count down to 1 at the newest.
    if (e.kind === 'flak') { flakBurst(e, blastSeed(e), flak-- <= FLAK_DETAIL); continue; }
    drawBlast({ e, seed: blastSeed(e), k: clamp(1 - e.life / e.maxLife, 0, 1), detail: live-- <= DETAIL_BLASTS });
  }
  flushBlastLayer(ctx);
  flushShards(ctx);
  ctx.restore();
}
