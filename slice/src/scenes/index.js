// Little films between the evenings: who is new tonight, a boss who makes an entrance, how it ended.
// The same puppets on the same set, wordless, on twos. The play camera is never touched: a scene brings a camera of its own.
//
//   view.scene.play(id, { onEnd })   starts at once, behind a closed iris. False when there is no such scene, onEnd is then called at once
//   view.scene.skip()                any key: the iris closes quickly, then onEnd
//   view.scene.stop()                gone in this very picture, without onEnd
//   view.scene.active, .id, .t, .seconds
//   view.scene.prepare(id)           while a card covers the clearing: sews, builds and rehearses one bit per picture by itself
//   view.scene.ready(id)             is there nothing left to prepare?
//   view.scene.has(id), .ids
// While `active` the shell does not step the world, hides its play screen and calls view.draw(world, dt) with real seconds:
// that is the only clock a scene has, so tools can step it. When onEnd comes the iris is closed; it opens over the play picture by itself.
//
// Ids: every level by its name (`rim` ... `double`) and every side door (`buffet` ... `cake`), `boss:airship` `boss:tower` `boss:kite`
// `boss:double`, `won:glade` `lost:glade` and so on for the four places, and `finale` before the last evening.
//
// `set` is the three.js scene everything stands on. `traverse` and `userData` are its own, for whoever still calls the set `scene`.
import { SCENES } from './program.js';
import { makeCurtain } from './curtain.js';
import { makeLens } from './lens.js';
import { makeStage } from './stage.js';

const OPEN = 0.5, CLOSE = 0.42, HURRY = 0.2; // seconds the iris takes, and when somebody is impatient

export function makeScenes({ renderer, scene: set, hero, place, troupe }) {
  const stage = makeStage({ renderer, set, hero, place, troupe }), lens = makeLens(renderer), curtain = makeCurtain(renderer);
  let now = null, t = 0, cut = Infinity, onEnd = null, after = 0, listener = null, chores = []; const known = new Set(), waiting = new Set();
  const seconds = () => now?.seconds ?? 0;

  function finish(tell = true) {
    const then = onEnd; stage.leave(); now = null; onEnd = null; after = OPEN;
    lens.dispose(); listener?.({ type: 'end' }); if (tell) then?.();
  }
  /** What is left to do before `id` can start without a hitch, in bites of one picture each. */
  function prepare(id) {
    if (known.has(id) || waiting.has(id) || !SCENES[id]) return;
    waiting.add(id); const film = SCENES[id];
    chores.push(...stage.chores(film), () => { waiting.delete(id); known.add(id); if (now) return; stage.enter(film); stage.pose(0.5, 0); lens.shoot(set, stage.camera, stage.shot, false); stage.leave(); });
  }
  const api = {
    get active() { return !!now; }, get id() { return now?.id ?? null; }, get t() { return t; }, get seconds() { return seconds(); },
    ids: Object.keys(SCENES), has: (id) => !!SCENES[id], prepare,
    ready: (id) => known.has(id),
    /** Sound listens here: { type: 'play' | 'cue' | 'end', id?, cue? }. */
    listen(f) { listener = f; },
    play(id, { onEnd: then } = {}) {
      if (now) finish(false);
      const film = SCENES[id]; if (!film) { then?.(); return false; }
      now = film; t = 0; cut = film.seconds - CLOSE; onEnd = then ?? null; after = 0;
      stage.enter(film); listener?.({ type: 'play', id, film });
      return true;
    },
    skip() { if (now && cut > t && t < seconds() - CLOSE) cut = t; },
    stop() { if (now) finish(false); after = 0; },
    /** One picture. Answers false when no scene is running and the view has to draw the clearing itself. */
    draw(dt) {
      if (!now) return false;
      const before = t; t += dt;
      for (const cue of now.cues ?? []) if (cue[0] >= before && cue[0] < t && t < cut + CLOSE) listener?.({ type: 'cue', cue });
      const close = cut < seconds() - CLOSE - 0.001 ? HURRY : CLOSE, left = 1 - (t - cut) / close;
      if (left <= 0) { finish(); return false; }
      stage.pose(t, dt); lens.shoot(set, stage.camera, stage.shot, true);
      curtain.draw(Math.min(1, t / OPEN, left), stage.eye);
      return true;
    },
    /** Over the first pictures of the play that follows. */
    veil(dt) { if (after > 0) { curtain.draw(1 - after / OPEN); after -= dt || 1 / 60; } },
    /** Behind a card: one bite. True when something was done. */
    work() { const chore = chores.shift(); chore?.(); return !!chore; },
    /** Everything the graphics card needs to know about the machinery itself. */
    rehearse() { lens.rehearse(); curtain.draw(0.5); },
    set, traverse: (f) => set.traverse(f), userData: set.userData,
  };
  return api;
}
