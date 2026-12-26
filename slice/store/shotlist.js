// The trailer, cut by cut: 45 seconds. Every shot is an evening of the real game, played by its own pilot and picked up at a good moment.
//
// name · seconds        the file it becomes, and how long it is on screen
// level, from, skill    which evening, from which act, and who plays: 'ace' unless told otherwise. 'nobody' keeps the hands still
// t · when · then       starts `t` seconds into it · then waits until `when` is true of the world `w` · then `then` seconds more
// screen, data          a screen of the game instead of an evening: the title, a picture of the story (`beat`: which one of its pictures)
// close                 a cut-out of the picture instead of all of it: [x, y of its middle, its width], 0..1
// say                   the title card, `at` seconds into the shot, `until` then · hud: true shows the play screen, 'boss' only the name of who has just come in
// The seconds of the boss shots are whole bars of their music, so the cuts fall on the beat.
const BAR = 9 * 0.176, STORM = 8 * 0.188, HEART = 6 * 0.196;

export const SHOTS = [
  { name: '01-quiet', seconds: 3, level: 'rim', skill: 'nobody', t: 0, say: 'You were not invited.', at: 0.7 },
  { name: '02-title', seconds: 2.4, screen: 'title' },
  { name: '03-acid', seconds: 2, level: 'rim', t: 1.9, close: [0.5, 0.42, 0.66], say: 'Spit.' },
  { name: '04-goop', seconds: 2, level: 'rim', from: 2, t: 6.4, close: [0.45, 0.55, 0.66], say: 'Throw goop.' },
  { name: '05-vacuum', seconds: 2, level: 'roofs', from: 2, t: 8, when: 'w.nose.suck > .8 && w.foes.filter((e) => e.pull > 0).length >= 4', close: [0.42, 0.55, 0.66], say: 'Breathe in.' },
  { name: '06-longshot', seconds: 2, level: 'parcel', from: 1, t: 4, when: 'w.nose.focus > .6', close: [0.33, 0.45, 0.66], say: 'Decline parcels.' },
  { name: '07-return', seconds: 4.2, level: 'music', from: 2, t: 9, when: 'w.belly.ready && w.belly.list.length > 3 && w.nose.charge > .3', close: [0.44, 0.52, 0.8], say: 'Give everybody back.', until: 1.9 },
  { name: '08-airship', seconds: BAR * 2, level: 'airship', t: 1.5, hud: 'boss' },
  { name: '09-tower', seconds: BAR * 2, level: 'tower', t: 27, close: [0.42, 0.42, 0.84] },
  { name: '10-kite', seconds: BAR * 2, level: 'kite', t: 13.4, close: [0.5, 0.48, 0.74] },
  { name: '11-double', seconds: BAR * 2, level: 'double', t: 17.2, close: [0.45, 0.5, 0.72] },
  { name: '12-lights', seconds: STORM, level: 'lights', t: 8, when: 'w.foes.filter((e) => !e.dead && e.lit > .5).length > 5', close: [0.5, 0.55, 0.72], say: 'Eight crooked doors.', at: 0.1 },
  { name: '13-snowball', seconds: STORM, level: 'snowball', t: 14, when: 'Math.max(0, ...w.rules.snow.map((s) => s.n)) > 9', close: [0.42, 0.45, 0.68] },
  { name: '14-tennis', seconds: STORM, level: 'tennis', t: 20, close: [0.45, 0.5, 0.74] },
  { name: '15-chain', seconds: HEART * 3, level: 'kitchen', from: 3, t: 15, when: 'w.chain.n > 15 && w.foes.length > 9', hud: true },
  { name: '16-smallest', seconds: 3, screen: 'story', data: 'cake', beat: 0 },
  { name: '17-end', seconds: 3.7, screen: 'title', say: 'Wipe your feet.', at: 0.6 },
];
