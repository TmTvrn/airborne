// Banzai squads: which soldier each tag points at, where it sits, and the charge's ground strip.
import { clamp } from '../../../collision.js';
import { UNITS, W } from '../../../config.js';
import type { Game } from '../../../game.js';
import type { Trooper } from '../../../types.js';
import { inFrontOfFarTank, isOnGround } from '../tanks.js';
import { HEAD_TOP, laneDepthR, trooperScale } from '../trooperLook.js';
import { groundStrip } from './banzaiStrip.js';
import { type SquadMode, banzaiLabel, banzaiTagWidth } from './banzaiTag.js';
import { BoxList } from './boxList.js';
import { byId } from './byId.js';
import { queueSquadTag } from './labels.js';
import { telA } from './ranking.js';

/** The members of the squad being drawn. */
const squad: Trooper[] = [];
/** Screen boxes of the landed tanks a tag must clear. */
const tankBoxes = new BoxList();

/** Head-top y of a ground trooper (matches drawTrooper's scale and depth lane). */
function trooperHeadY(t: Trooper) {
  const depth = laneDepthR(t.depth);
  return t.y + depth + UNITS.trooperH - HEAD_TOP * trooperScale(depth);
}

/** True if a ground soldier stands hidden behind a tank hull (infantry draw before armour). */
function hiddenByTank(g: Game, s: Trooper) {
  for (const t of g.tanks) if (isOnGround(t) && Math.abs(t.x - s.x) < 30) return !inFrontOfFarTank(s);
  return false;
}
/** The soldier a squad tag points at: the one nearest the pit that is not hidden behind a hull. */
function squadAnchor(g: Game): Trooper | null {
  let best: Trooper | null = null;
  for (const t of squad) if (!hiddenByTank(g, t) && (!best || t.x < best.x)) best = t;
  return best;
}

/**
 * Queues a tag just above the anchor soldier's head, the plate mostly to his right (the lane banner runs
 * left from it), nudged sideways and then up until it is clear of every tank hull.
 */
function queueTagOver(ctx: CanvasRenderingContext2D, g: Game, anchor: Trooper, label: string, mode: SquadMode) {
  const ax = anchor.x, headY = trooperHeadY(anchor), w = banzaiTagWidth(ctx, label);
  const base = Math.min(headY, 452) - 14;
  const fit = (x: number) => clamp(x, 6 + w / 2, W - 6 - w / 2);
  tankBoxes.clear();
  for (const t of g.tanks) if (isOnGround(t)) tankBoxes.add(t.x - 38, t.y - (t.state === 'aiming' ? 44 : 31), t.x + 37, t.y + 16);
  for (const dy of TAG_LIFTS) {
    for (const dx of TAG_SHIFTS) {
      const x = fit(ax + w * dx), y = base + dy;
      if (!tankBoxes.overlaps(x - w / 2 - 2, y - 9, x + w / 2 + 2, y + 11)) { queueSquadTag(x, y, w, label, ax, headY, mode); return; }
    }
  }
  queueSquadTag(fit(ax + w * 0.12), base - 44, w, label, ax, headY, mode);
}
const TAG_LIFTS = [0, -10, -20, -32, -44] as const, TAG_SHIFTS = [0.12, 0.34, -0.2] as const;

/** One banzai group: the ground danger strip along its charge lane and a small squad tag over the lead soldier. */
export function drawBanzaiGroup(ctx: CanvasRenderingContext2D, g: Game, id: number, s: number) {
  const b = byId(g.banzai, id);
  if (!b || b.resolved) return;
  squad.length = 0;
  let lead: Trooper | null = null;
  for (const member of b.members) {
    const t = byId(g.troopers, member);
    if (!t || !t.alive || (b.committed && t.state !== 'charging' && t.state !== 'climbing')) continue;
    squad.push(t);
    if (!lead || t.x < lead.x) lead = t;
  }
  if (!lead) return;
  const mode: SquadMode = b.committed ? 2 : 1;
  // the ground strip is the charge's identity: it stays (barely softened) even when other attacks rank first
  groundStrip(ctx, g, lead, b.committed, Math.max(telA(s), 0.85), squad.length);
  queueTagOver(ctx, g, squadAnchor(g) ?? lead, banzaiLabel(squad.length, b.members.length, mode), mode);
}

/** True if a squad is already winding up (it carries the tag instead of the rally point). */
function windingUp(g: Game) {
  for (const b of g.banzai) {
    if (b.resolved || b.committed) continue;
    for (const id of b.members) if (byId(g.troopers, id)?.alive) return true;
  }
  return false;
}

/** Squad still mustering at the rally point (no charge yet): its tag only, pointing at a soldier you can see. */
export function drawRallyTag(ctx: CanvasRenderingContext2D, g: Game) {
  if (windingUp(g)) return;
  squad.length = 0;
  let officer = false;
  for (const t of g.troopers) {
    if (!t.alive || t.commando || t.state !== 'rallied' || t.chargeGroup !== null) continue;
    squad.push(t); officer = officer || t.officer;
  }
  // every mustering soldier is hidden behind armour: no tag pointing at a tank
  const anchor = squadAnchor(g);
  if (!anchor) return;
  const need = officer ? Math.max(2, g.banzaiSize() - 1) : g.banzaiSize();
  // a squad still far from charge strength carries no tag (the signal appears once a charge is near)
  if (squad.length < Math.max(2, need - 1)) return;
  queueTagOver(ctx, g, anchor, banzaiLabel(Math.min(squad.length, need), need, 0), 0);
}
