import type { Session } from './session.js';

/** Longest stretch of wall time one frame may simulate, in seconds. */
const MAX_FRAME_SECONDS = 0.25;

/** `isManual` lets the QA bridge take over stepping. */
export function startLoop(session: Session, isManual: () => boolean) {
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame); // queue first so one bad frame can never freeze the game
    const interval = now - last;
    last = now;
    if (isManual()) return;
    try {
      const delta = Math.max(0, Math.min(MAX_FRAME_SECONDS, interval / 1000));
      if (session.advance(delta)) session.display.sampleFrame(interval);
    } catch (err) {
      console.error(err);
    }
  };
  requestAnimationFrame(frame);
}
