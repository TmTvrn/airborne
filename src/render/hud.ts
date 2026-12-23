// Screen-space HUD layers, called by the frame compositor: console, right slot and end-of-mission documents.
import { H, RIBBONS, W } from '../config.js';
import type { Game } from '../game.js';
import { armsChrome, armsModule } from './hud/armament.js';
import { citationView, citationsChrome, citationsModule } from './hud/citations.js';
import { controlsModule, tutorialActive } from './hud/controls.js';
import { missionChrome, missionModule } from './hud/mission.js';
import { consolePanel } from './hud/panels.js';
import { positionModule } from './hud/position.js';
import { citationReport, formReportChrome, reportModule } from './hud/report.js';
import { CONSOLE_H, CONSOLE_TOP, LAYOUT, UI, resetTextCache } from './hud/theme.js';
import { reportSlide } from './hud/timeline.js';
import { drawVictory, resetVictoryCache } from './hud/victory.js';
import { cachedLayer, resetLayerCache } from './hud/layer-cache.js';
import { drawDefeat, resetStampCache } from './hud/defeat.js';
import { resetPaintCache } from './hud/paint.js';

export function resetHudCache() { resetLayerCache(); resetStampCache(); resetPaintCache(); resetTextCache(); resetVictoryCache(); }

type HudMode = 'play' | 'relief' | 'won' | 'lost';

function hudMode(g: Game): HudMode {
  if (g.status === 'lost') return 'lost';
  if (g.status === 'relief') return reportSlide(g) >= 1 ? 'won' : 'relief';
  return 'play';
}

/** Console row: mission clock, armament, position and (via drawFooter) the right slot. Once the
 *  mission is decided the whole row becomes the after-action report (on a win it slides up over the
 *  console from drawStatus, and is drawn here once it has landed). */
export function drawHud(ctx: CanvasRenderingContext2D, g: Game) {
  ctx.save();
  ctx.textBaseline = 'middle';
  const y = CONSOLE_TOP, h = CONSOLE_H, mode = hudMode(g);
  const M = LAYOUT.mission, A = LAYOUT.arms, P = LAYOUT.position;
  if (mode === 'won') citationReport(ctx, g, 0);
  else if (mode === 'lost') {
    cachedLayer(ctx, 'console', mode, 0, y - 8, W, H, c => formReportChrome(c, y, h));
    reportModule(ctx, g, false, y);
  } else {
    cachedLayer(ctx, 'console', mode, 0, y - 8, W, H, c => {
      missionChrome(c, M.x, y, M.w, h, mode === 'play' ? 'RELIEF ETA' : 'MISSION');
      armsChrome(c, A.x, y, A.w, h); consolePanel(c, P.x, y, P.w, h, 'POSITION');
    });
    missionModule(ctx, g, M.x, y, M.w, h); armsModule(ctx, g, A.x, y, A.w); positionModule(ctx, g, P.x, y, P.w, h);
  }
  ctx.restore();
}

/** Right console slot: the controls placard while the opening tutorial runs, then the live citations
 *  panel. The victory / defeat report covers this slot, so nothing is drawn there at the end. */
export function drawFooter(ctx: CanvasRenderingContext2D, g: Game) {
  const mode = hudMode(g);
  if (mode === 'won' || mode === 'lost') return;
  const { x, w } = LAYOUT.controls, y = CONSOLE_TOP, h = CONSOLE_H;
  ctx.save();
  ctx.textBaseline = 'middle';
  if (tutorialActive(g)) {
    cachedLayer(ctx, 'footer', 'training', x - 2, y - 6, x + w + 3, y + h + 6, c => consolePanel(c, x, y, w, h, 'TRAINING', UI.amber));
    controlsModule(ctx, x, y, w, h, { aimed: g.hintAimed, fired: g.hintFired, switched: g.hintSwitched }, false);
  } else {
    // The standing only changes a few times a mission, so the whole panel is baked per state.
    const key = RIBBONS.map(r => { const v = citationView(g, r.id); return `${v.mark}${v.status}`; }).join(',');
    cachedLayer(ctx, 'footer', `cite|${key}`, x - 2, y - 6, x + w + 3, y + h + 6, c => { citationsChrome(c, x, y, w, h); citationsModule(c, g, x, y, w, h); });
  }
  ctx.restore();
}

export function drawStatus(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status === 'relief' && g.reliefPhase >= 2) drawVictory(ctx, g);
  else if (g.status === 'lost') drawDefeat(ctx, g);
}
