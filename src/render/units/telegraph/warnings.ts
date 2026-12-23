// The telegraph pass: the top of the world stack.
import { clamp, smoothstep } from '../../../collision.js';
import { UNITS, groundAt } from '../../../config.js';
import type { Game } from '../../../game.js';
import { frame } from '../hud.js';
import { daggerChip } from '../icons.js';
import { drawGunshipLock, drawIncoming, drawJetThreat } from './airThreats.js';
import { drawShellArc, drawTankAim } from './armourThreats.js';
import { drawBanzaiGroup, drawRallyTag, onGround, tankBox } from './banzai.js';
import { drawCommandoCarrier, drawDropZone, drawLedgeDanger } from './commando.js';
import { drawInboundEdge, drawJetInbound } from './inbound.js';
import { flushLabels, keepOut } from './labels.js';
import { layoutLine } from './layout.js';
import { reticle } from './lineGaps.js';
import { MINE_RING_ETA, drawMineThreat } from './mine.js';
import { drawPitIndicator } from './pit.js';
import { type ThreatView, ranked, telA } from './ranking.js';

/** The player's reticle is visible (a started, focused game: not the attract demo behind the title). */
export function cursorShown(g: Game) {
  return g.lastInput.focused && typeof document !== 'undefined' && document.body?.classList.contains('playing') === true;
}

/** One ranked threat's in-world telegraph, at its displayed strength. */
function drawThreat(ctx: CanvasRenderingContext2D, g: Game, v: ThreatView, ringMine: number) {
  const s = v.s;
  switch (v.kind) {
    case 'jet': {
      const j = g.aircraft.find(c => c.id === v.id);
      if (!j || j.kind !== 'jet') return;
      if (j.state === 'warning') drawJetInbound(ctx, j, s); else drawJetThreat(ctx, j, v);
      return;
    }
    case 'missile': case 'rocket': case 'shell': {
      const pr = g.enemyProjectiles.find(p => p.id === v.id && p.alive);
      if (!pr) return;
      if (v.kind === 'shell') drawShellArc(ctx, pr, v); else drawIncoming(ctx, pr, v);
      return;
    }
    case 'tank': {
      const t = g.tanks.find(o => o.id === v.id && o.alive);
      if (t) drawTankAim(ctx, t, v);
      return;
    }
    case 'gunship': {
      const h = g.aircraft.find(c => c.id === v.id && c.alive);
      if (h) drawGunshipLock(ctx, h, v);
      return;
    }
    case 'commando': {
      const h = g.aircraft.find(c => c.id === v.id && c.alive);
      if (h && h.kind === 'helicopter') { drawCommandoCarrier(ctx, h, v); return; }
      const t = g.troopers.find(o => o.id === v.id && o.alive);
      if (!t) return;
      if (t.state === 'ledge') drawLedgeDanger(ctx, t, s);
      else {
        const fall = Math.max(0, groundAt(t.x) - UNITS.trooperH - t.y);
        drawDropZone(ctx, clamp(t.x + t.vx * fall / 58, 170, 420), telA(s));
        // the dagger chip rides beside the falling commando at every rank
        ctx.save(); daggerChip(ctx, t.x + 20, t.y - 4, false); ctx.restore();
      }
      return;
    }
    case 'mine': {
      const m = g.mines.find(o => o.id === v.id && o.alive);
      // the blast ring fades in over the last ~1.2 s (never pops in at full strength)
      if (m) drawMineThreat(ctx, m, v, m.id === ringMine ? smoothstep(MINE_RING_ETA, MINE_RING_ETA - 0.3, v.eta) : 0);
      return;
    }
    case 'banzai': drawBanzaiGroup(ctx, g, v.id, s); return;
  }
}

export function drawWarnings(ctx: CanvasRenderingContext2D, g: Game) {
  // Nothing telegraphs once the mission is over (relief or lost), nor behind the title: the attract demo is
  // key art, not a playfield.
  if (g.status !== 'active' || !frame.telegraphs || frame.demo) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // (suppressive fire never threatens the pit and carries no telegraph: its dust kicks show where it lands)
  // labels keep clear of every landed tank
  for (const t of g.tanks) if (onGround(t)) keepOut.push(tankBox(t));
  // (a harmless, unarmed mine carries no telegraph either: only armed mines drifting onto the pit are marked)
  drawInboundEdge(ctx, g);
  // at most one blast-radius ring: the soonest armed mine, in its last ~1.2 s
  let ringMine = -1, ringEta = MINE_RING_ETA;
  for (const v of ranked) if (v.kind === 'mine' && v.eta < ringEta) { ringEta = v.eta; ringMine = v.id; }
  drawRallyTag(ctx, g);
  // lay out the long lines of the next two hits first, so lower-ranked lines can break where they cross them
  for (const v of ranked) v.hasLine = telA(v.s) > 0.03 && layoutLine(g, v);
  // lines fade where they cross the player's reticle (the aim point is never hidden by a telegraph)
  reticle.on = !frame.demo; reticle.x = g.lastInput.mouse.x; reticle.y = g.lastInput.mouse.y;
  // back to front: markers first, the next threat to hit last (on top)
  for (let i = ranked.length - 1; i >= 0; i--) drawThreat(ctx, g, ranked[i]!, ringMine);
  // the pit itself carries ONE alert glyph (every countdown otherwise rides its own threat)
  drawPitIndicator(ctx);
  reticle.on = false;
  flushLabels(ctx);
  keepOut.length = 0;
  ctx.restore();
}
