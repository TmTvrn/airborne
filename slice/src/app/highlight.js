// The one moment of an evening worth telling at home. Pure: it listens to the events and answers a sentence.
//
// Everything memorable is noted with a weight, and only the heaviest is kept. The weights are what players brag about:
// a Return that empties the clearing beats a long row, a long row beats a narrow escape, and anything beats nothing.
import { KIND } from '../core/config.js';

const CLEAR = 0.45; // seconds within which one ball of goop counts as one ball of goop
const the = (foe) => { const { name = 'last one', boss } = KIND[foe?.kind] ?? {}; return boss ? name : `the ${name}`; };
const NARROW = {
  nick: (e) => [20, `You stopped ${the(e.foe)} when the blow was already on its way.`],
  bomb: () => [27, 'You popped a bomb right in front of your nose. On purpose, you say.'],
  close: () => [9, 'One of their shots came close enough to smell. Then you popped it.'],
  intercept: (e) => [12, `You took ${the(e.foe)} out of the sky, parcel and all.`],
  mouthful: () => [14, 'You took five of them in one breath, and you did not chew.'],
  over: () => [11, 'You held a ball until it trembled, and it was worth the wait.'],
};

export function makeHighlight() {
  let best = { weight: 0, text: '', t: 0 }, ball = { n: 0, t: -9 }, thin = 0, row = 0;
  function note(weight, text, t) { if (weight > best.weight) best = { weight, text, t }; }
  return {
    /** { text, t: the second it happened }, or null on an evening without any. */
    get best() { return best.weight ? { text: best.text, t: best.t } : null; },
    on(e, w) {
      if (e.type === 'bonus' && NARROW[e.id]) note(...NARROW[e.id](e), w.t);
      if (e.type === 'gold' && e.state === 'caught') note(17, 'You caught the golden one. Nobody ever catches the golden one.', w.t);
      if (e.type === 'gone' && e.by === 'return' && w.returnHits >= 6) note(12 + w.returnHits, `One Return knocked over ${w.returnHits}. They landed on each other.`, w.t);
      if (e.type === 'gone' && e.by === 'goop') {
        ball = w.t - ball.t < CLEAR ? { n: ball.n + 1, t: ball.t } : { n: 1, t: w.t };
        if (ball.n >= 5) note(6 + ball.n * 2, `A single ball of goop, and ${ball.n} of them went flying.`, w.t);
      }
      if (e.type === 'chain') { row = w.chain.count; if (row >= 15) note(4 + row / 3, `You dealt with ${row} in a row before anybody could object.`, w.t); }
    },
    /** Called now and then. Somebody who goes on with a single heart has a story to tell. */
    watch(w, dt) {
      thin = w.health === 1 ? thin + dt : 0;
      if (thin >= 15) note(10 + thin / 3, `You went on for ${Math.round(thin)} seconds with a single heart.`, w.t);
    },
  };
}
