// Everything the play screen says in words goes through one queue and stands in one place.
// Pure: it decides what may be read now. ui/hud.js draws it.
//
// A message is { id, kind, text }. Two sorts arrive:
//   states   what is true right now (a danger, a lesson). They are handed in every frame and leave when they stop being true
//   said     what just happened (event, flavor). Said once, shown for `seconds`, dropped when its moment has passed
export const RANK = { danger: 5, lesson: 4, care: 3, event: 2, flavor: 1 };
export const READ = 1.2; // nothing leaves before it can have been read, unless somebody is in danger
const FRESH = { event: 3, flavor: 0.8 }; // seconds a said thing is still worth saying

const CALM = 0.5; // a danger keeps the place this long after it has passed. Often there is a second one right behind it

export function makeNotices() {
  let now = null, queue = [], calm = CALM;
  const first = () => queue.reduce((a, b) => (!a || RANK[b.kind] > RANK[a.kind] ? b : a), null);

  function show(next) {
    // Whoever is interrupted before anybody could read it gets a second try.
    if (now?.seconds && now.age < READ) queue.unshift({ ...now, wait: 0 });
    queue = queue.filter((m) => m !== next);
    now = next && { ...next, age: 0 };
  }
  return {
    get now() { return now; },
    clear() { now = null; queue = []; calm = CALM; },
    say(text, kind = 'event', seconds = 2) {
      // The same thing twice is one thing.
      if (now?.text === text || queue.some((m) => m.text === text)) return;
      queue.push({ id: text, kind, text, seconds: Math.max(READ, seconds), wait: 0 });
    },
    /** `states`: whatever is true this frame, in any order. Answers the message to show, or null. */
    draw(dt, states = []) {
      queue = queue.filter((m) => (m.wait += dt) <= FRESH[m.kind]);
      const live = states.filter(Boolean), same = now && live.find((m) => m.id === now.id && m.kind === now.kind);
      if (now) { now.age += dt; if (same) { now.text = same.text; now.done = same.done; } }
      calm = live.some((m) => m.kind === 'danger') ? 0 : calm + dt;
      const next = [...live.filter((m) => m !== same), first()].filter(Boolean).reduce((a, b) => (!a || RANK[b.kind] > RANK[a.kind] ? b : a), null);
      const over = now && (now.seconds ? now.age >= now.seconds : !same && now.age >= READ && (now.kind !== 'danger' || next?.kind === 'danger' || calm >= CALM));
      if (!now || over) { if (over) now.seconds = 0; show(next); } else if (next && RANK[next.kind] > RANK[now.kind] && (next.kind === 'danger' || now.age >= READ)) show(next);
      return now;
    },
  };
}
