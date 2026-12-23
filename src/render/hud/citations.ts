// Console: the live standing of the four service ribbons.
import { clamp } from '../../collision.js';
import { RIBBONS } from '../../config.js';
import type { Game } from '../../game.js';
import type { RibbonId } from '../../types.js';
import { consolePanel, infoTab, well } from './panels.js';
import { checkBadge, forfeitRibbon, lockedRibbon, medalRibbon, provisionalRibbon } from './ribbons.js';
import { MIN_TEXT, UI, UI_FONT, measure, text } from './theme.js';
import { isTouch } from '../common.js';

// The right slot does not run a body count during play (that reads as a shooting gallery; the full
// tally waits for the after-action report). It tracks the four service ribbons this run is still in
// line for instead: woven in as they qualify, padlocked while open, scorched once forfeited.
interface CitationState { p: number; lost: boolean; }

/** Live standing of one ribbon, mirroring Game.awardRibbons: p is progress (1 = qualifying now). */
function citationState(g: Game, id: RibbonId): CitationState {
  switch (id) {
    case 'ironRidge': return { p: g.integrity >= 3 ? 1 : 0, lost: g.integrity < 3 };
    case 'domino': return { p: g.didDominoOrCrush ? 1 : 0, lost: false };
    case 'coldSteel': return { p: g.everOverheated ? 0 : clamp(g.hotSwapVents / 3, 0, 1), lost: g.everOverheated };
    case 'interceptor': return { p: (g.downedLoadedTransport ? 0.5 : 0) + (g.interceptedMissile ? 0.5 : 0), lost: false };
  }
}

/** How a citation shows on the console. Nothing is EARNED until the mission is won (Game.earnedRibbons);
 *  during play a citation the run currently qualifies for is only ON TRACK (provisional), never earned. */
type CiteMark = 'earned' | 'track' | 'partial' | 'open' | 'lost';

interface CiteView { mark: CiteMark; p: number; status: string; }

/** Steps behind each partly met citation (Game.awardRibbons): three hot-swap vents; a transport and a missile. */
const CITE_STEPS: Readonly<Partial<Record<RibbonId, number>>> = { coldSteel: 3, interceptor: 2 };

export function citationView(g: Game, id: RibbonId): CiteView {
  if (g.earnedRibbons.includes(id)) return { mark: 'earned', p: 1, status: 'EARNED' };
  const s = citationState(g, id);
  const decided = g.status === 'lost' || (g.status === 'relief' && g.reliefPhase >= 2);
  if (s.lost) return { mark: 'lost', p: 0, status: 'LOST' };
  if (decided) return { mark: 'open', p: 0, status: 'MISSED' };
  if (s.p >= 1) return { mark: 'track', p: 1, status: 'ON TRACK' };
  if (s.p > 0) { const n = CITE_STEPS[id] ?? 2; return { mark: 'partial', p: s.p, status: `${Math.round(s.p * n)} OF ${n}` }; }
  return { mark: 'open', p: 0, status: 'OPEN' };
}

const CITE = { rbW: 21, rbH: 10, pad: 6, gap: 8 } as const;

export function citationsChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  consolePanel(c, x, y, w, h, 'CITATIONS');
  c.textBaseline = 'middle';
  if (!isTouch()) infoTab(c, x + w - 9, y, [['H', UI.text], [' CONTROLS', UI.label]]);  // the collapsed placard
  const wx = x + 8, wy = y + 11, ww = w - 16, wh = h - 18;
  well(c, wx, wy, ww, wh);
  c.fillStyle = 'rgba(255,236,205,0.08)';
  c.fillRect(wx + ww / 2 - 0.5, wy + 5, 1, wh - 10);
}

/** Each slot: the ribbon, whose style says where it stands (pinned, pencilled in, padlocked or scorched),
 *  and its name. Only partial progress adds a count: eight lines of status words were unreadable clutter. */
export function citationsModule(c: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  c.textBaseline = 'middle';
  const wx = x + 8, wy = y + 11, ww = w - 16, wh = h - 18;
  const { rbW, rbH, pad, gap } = CITE, cw = (ww - pad * 2 - gap) / 2;
  RIBBONS.forEach((r, i) => {
    const v = citationView(g, r.id), col = i % 2, row = Math.floor(i / 2);
    const cx = wx + pad + col * (cw + gap), cy = wy + wh * (row === 0 ? 0.255 : 0.745), by = cy - rbH / 2;
    if (v.mark === 'lost') forfeitRibbon(c, cx, by, rbW, rbH);
    else if (v.mark === 'earned') { medalRibbon(c, cx, by, rbW, rbH, r.stripes); checkBadge(c, cx + rbW - 3, by + 0.5, 4); }
    else if (v.mark === 'open') lockedRibbon(c, cx, by, rbW, rbH, true);
    else provisionalRibbon(c, cx, by, rbW, rbH, r.stripes, v.p, v.mark === 'track' ? 'rgba(125,240,200,0.85)' : 'rgba(220,202,170,0.6)');
    const lx = cx + rbW + 7, maxW = cw - rbW - 7, ny = v.mark === 'partial' ? cy - 4.4 : cy + 0.3;
    const nameCol = v.mark === 'earned' ? UI.text : v.mark === 'lost' ? 'rgba(255,143,168,0.6)' : v.mark === 'open' ? UI.muted : UI.label;
    text(c, r.label, lx, ny, { size: 8, weight: 800, spacing: 0.3, color: nameCol, maxW });
    if (v.mark === 'lost') {
      const lw = Math.min(maxW, measure(c, r.label, 8, 800, UI_FONT, 0.3));
      c.fillStyle = 'rgba(255,61,110,0.85)'; c.fillRect(lx - 1, ny - 0.4, lw + 2, 1.2);
    }
    if (v.mark === 'partial') text(c, v.status, lx, cy + 5.4, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: UI.amber, maxW });
  });
}
