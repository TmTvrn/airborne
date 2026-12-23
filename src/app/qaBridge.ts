// Deterministic QA and playtest bridge on `window.__airborne`. Only dev and capture builds include it.
import { FIXED_DT, GAMEPLAY_SEED, PHASES } from '../config.js';
import type { Game } from '../game.js';
import { autopilot, resetAutopilot } from '../autopilot.js';
import type { WeaponMode } from '../types.js';
import { jumpToMissionTime } from './missionJump.js';
import type { Session } from './session.js';

interface InputPatch { x?: number; y?: number; fireHeld?: boolean; weapon?: WeaponMode; focused?: boolean; }

function hasNonFiniteState(g: Game) {
  const lists = [g.aircraft, g.troopers, g.tanks, g.enemyProjectiles, g.aaShells, g.mortarShells];
  const values = [g.elapsed, g.aaHeat.value, g.mortarHeat.value, ...lists.flatMap(list => list.flatMap(e => [e.x, e.y]))];
  return !values.every(Number.isFinite);
}

function countEntities(g: Game) {
  return {
    aircraft: g.aircraft.length, troopers: g.troopers.length, tanks: g.tanks.length, mines: g.mines.length,
    enemyProjectiles: g.enemyProjectiles.length, aaShells: g.aaShells.length, mortarShells: g.mortarShells.length,
    explosions: g.explosions.length, particles: g.particles.length, decals: g.decals.length,
    banzai: g.banzai.length, friendlies: g.friendlies.length, rockets: g.rockets.length
  };
}

/** `manual` starts true for `?qa=1`: the bridge, not the animation loop, then advances time. */
export function createQaBridge(session: Session, manual: boolean) {
  const { game, input, attract } = session;
  let assetsReady = false;

  const play = () => { session.started = true; attract.end(); session.sync(); };
  const stepCount = (seconds: number) => Math.max(0, Math.round(seconds / FIXED_DT));

  const bridge = {
    game, input,
    isReady: () => assetsReady,
    restoreState: (seed = GAMEPLAY_SEED) => {
      bridge.manual = true;
      session.started = false;
      attract.rewind(seed);
      input.fireHeld = false;
      input.focused = true;
      input.mouse.x = 560;
      input.mouse.y = 220;
      session.sync();
      game.reset(seed);
      game.christmas = false;
      resetAutopilot();
      session.draw();
    },
    start: () => {
      // Leaving the attract demo always starts a clean run, as the real click does.
      if (attract.active) { game.reset(game.seed); game.christmas = false; resetAutopilot(); }
      input.focused = true;
      play();
      session.draw();
    },
    setInput: (patch: InputPatch) => {
      if (patch.x !== undefined) input.mouse.x = patch.x;
      if (patch.y !== undefined) input.mouse.y = patch.y;
      if (patch.fireHeld !== undefined) input.fireHeld = patch.fireHeld;
      if (patch.focused !== undefined) { input.focused = patch.focused; session.sync(); }
      if (patch.weapon !== undefined) game.weapon = patch.weapon;
    },
    jumpToTime: (targetSec: number, suppressBanner = false) => {
      play();
      jumpToMissionTime(game, targetSec, suppressBanner);
    },
    /** Title screen with the demo stepped for `seconds`; `from` restarts it at another mission time. */
    attract: (seconds: number, from?: number) => {
      session.started = false;
      session.sync();
      if (!attract.active || from !== undefined) attract.begin(from);
      for (let i = 0, n = stepCount(seconds); i < n; i++) attract.step();
      session.draw(1, seconds);
    },
    stepSim: (seconds: number) => {
      play();
      for (let i = 0, n = stepCount(seconds); i < n; i++) {
        game.update(input, FIXED_DT);
        game.consumeEvents();
      }
      session.draw(1, seconds);
    },
    /** Fixed-step play with the autopilot driving aim, fire and weapon swaps. */
    autoplay: (seconds: number, until?: 'lost' | 'relief2') => {
      play();
      for (let i = 0, n = stepCount(seconds); i < n; i++) {
        autopilot(game, input, FIXED_DT);
        game.update(input, FIXED_DT);
        game.consumeEvents();
        if (until === 'lost' && game.status === 'lost') break;
        if (until === 'relief2' && game.status === 'relief' && game.reliefPhase >= 2) break;
      }
      session.draw(1, FIXED_DT);
    },
    renderNow: () => session.draw(),
    getTelemetry: () => ({
      started: session.started,
      attract: attract.active,
      focused: input.focused,
      status: game.status,
      elapsed: Number(game.elapsed.toFixed(2)),
      phaseName: PHASES[Math.max(0, game.phaseIndex)]?.name ?? 'CONTACT',
      integrity: game.integrity,
      weapon: game.weapon,
      counts: countEntities(game),
      canvas: { width: session.display.canvas.width, height: session.display.canvas.height },
      hasNaN: hasNonFiniteState(game)
    }),
    manual,
    markReady: () => { assetsReady = true; if (bridge.manual) session.draw(); }
  };
  Object.assign(window, { __airborne: bridge });
  return bridge;
}
