// One dry sentence about how it was played. The first rule that fits speaks, so the rarest things stand on top.
const share = (s, verb) => { const v = s.verbs ?? {}, all = Object.values(v).reduce((a, b) => a + b, 0); return all > 8 ? (v[verb] ?? 0) / all : 0; };
const RULES = [
  { when: (r, s) => r.feast && r.courses >= 10, say: ['Ten courses. Somewhere, a chef is crying with pride.', 'They have run out of plates and started on hats.'] },
  { when: (r) => r.feast, say: ['You were told there would be dessert. There was.', 'The kitchen is closed. The kitchen is also on fire.', 'They carried you out. It took all of them.'] },
  { when: (r) => !r.won && r.boss, say: ['It bows. It has practised that.', 'They are already painting your picture. It is not flattering.'] },
  { when: (r, s) => !r.won && (s.eaten ?? 0) === 0, say: ['You went hungry. On principle, they assume.', 'Not one bite. They are almost offended.'] },
  { when: (r, s) => !r.won && (s.dried ?? 0) >= 4, say: ['Mostly dry nose. A little more vacuum, a little less dignity.'] },
  { when: (r) => !r.won, say: ['They are having a small parade. You are in it.', 'You have been put outside. Next to the shoes.', 'They wrote a song about this. It is short.'] },
  { when: (r, s) => s.hits === 0 && r.mode === 'ferocious', say: ['Untouched, and rude about it.'] },
  { when: (r, s) => s.hits === 0, say: ['Not a scratch. They demand a second opinion.', 'Nobody touched you. Several have written letters.'] },
  { when: (r) => r.health === 1, say: ['One heart left. You are calling it a plan.', 'That was close. They have already told it differently.'] },
  { when: (r, s) => (s.bestReturn ?? 0) >= 8, say: ['You returned them all at once. They had not kept the receipt.'] },
  { when: (r, s) => (s.bestChain ?? 0) >= 25, say: ['That went so smoothly that they applauded by accident.'] },
  { when: (r, s) => share(s, 'vacuum') > 0.5, say: ['You ate your way through. They say it echoes in there.', 'Mostly eaten. They have asked for the smallest one back.'] },
  { when: (r, s) => share(s, 'goop') > 0.6, say: ['There is goop in the good curtains.', 'It will take them a week to mop this.'] },
  { when: (r, s) => share(s, 'acid') > 0.7, say: ['Acid, mostly. The leaves are going to talk about this.'] },
  { when: (r, s) => (s.sniped ?? 0) >= 12, say: ['Such good eyes, such poor manners.'] },
  { when: (r, s) => (s.dried ?? 0) >= 5, say: ['You ran dry a lot. It sounded like a sad bagpipe.'] },
  { when: (r, s) => s.hits >= 8, say: ['You caught most of it with your face. It is a large face.'] },
  { when: (r, s) => (s.eaten ?? 0) >= 25, say: ['You are full. Your eyes are not.'] },
  { when: () => true, say: ['They will tell their children you were taller.', 'You wiped your feet on the way out. Too late, but still.', 'Everybody is fine. Everybody is furious.', 'You left through the window. It was not a window.'] },
];
/** run: { won, boss, mode, health, feast, courses, stats }. The same `pick` always gives the same words. */
export function remark(run, pick = 0) {
  const { say } = RULES.find((r) => r.when(run, run.stats));
  return say[Math.floor(pick * say.length) % say.length];
}
