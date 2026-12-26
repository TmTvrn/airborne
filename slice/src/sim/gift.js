// A small gift for somebody who has been carried out of the same place twice. Never silent, and always refusable.
//
// The shell counts: makeWorld({ ...as before, from, defeats: n }), where n is how often this checkpoint (or the start of the level) was lost before.
//   w.gift    null, or { id, line, taken: false } as soon as an evening is lost for the second time in one place. That is the offer: show the line and two buttons.
//             It fits what went wrong: a full belly against crowds, longer warnings against whatever takes aim, a heart when nobody in particular was at fault.
//   accepted  makeWorld({ ...as before, defeats: n + 1, gift: w.gift.id }). The new world has w.gift = { id, line, taken: true } from the first step on, so the
//             screen can go on saying that it is there, and it tells { type: 'gift', id, line } when it starts.
//   refused   the same call without `gift`. Whoever loses again is asked again.
// One gift lasts for one attempt, the checkpoints it reaches included. Ferocious, the daily dish and the feast give nothing: there it is the point.
import { KIND } from '../core/config.js';

export const GIFTS = {
  heart: 'One heart more. Somebody left it at the door for you.',
  belly: 'Six of them have climbed into your belly on their own. One full ball, and they fly.',
  patience: 'They take a little longer to aim. You looked like you needed it.',
};
const AFTER = 2, SLOWER = 1.25, SEATS = 6; // defeats in one place · how much longer every warning gets · passengers

export function makeGift(w, id, defeats) {
  const taken = GIFTS[id] ? id : null, blame = { crowd: 0, aimed: 0 };
  return {
    /** What a world has to know before it begins. */
    hearts: taken === 'heart' ? 1 : 0, warn: taken === 'patience' ? SLOWER : 1,
    begin() {
      blame.crowd = blame.aimed = 0; w.gift = taken && { id: taken, line: GIFTS[taken], taken: true }; if (!taken) return;
      if (taken === 'belly') { w.belly.list = Array(SEATS).fill('runner'); w.belly.ready = true; } w.tell('gift', { id: taken, line: w.gift.line });
    },
    hit(by) { blame[KIND[by?.kind]?.small ? 'crowd' : 'aimed']++; },
    offer() {
      w.gift = null; if (w.endless || w.mode === 'ferocious' || defeats + 1 < AFTER) return;
      const { crowd, aimed } = blame, fits = crowd > aimed && !w.rules.id ? 'belly' : aimed > crowd ? 'patience' : 'heart'; // behind a side door the belly may be good for nothing
      const next = fits === taken ? 'heart' : fits; w.gift = { id: next, line: GIFTS[next], taken: false };
    },
  };
}
