// The score, our own. One sneaky little tune, "Somebody is in the Hall": root, third, fifth, and then it slips
// on the step below the fifth and pretends nothing happened. Every place tells it in another limp:
// seven eighths in the glade, ten in the lantern night, three-three-two in the storm, a round dance in the heart,
// nine for the bosses, and a polite waltz for the menu. Only at the very end does the wrong step find its way home:
// in 'tender' it leads up into the major chord it was leaning on all evening.
//
// Whenever the tune takes a breath, a small music box answers from somewhere up in the branches. The box plays along with
// the strings, so in a quiet moment only the answers are left, and the ear puts the question in by itself.
//
// unit    seconds of one eighth      bar  eighths in a bar
// chords  one per bar                tune one string per bar, "note length" in eighths, r rests
// Patterns have one sign per eighth and take turns from bar to bar:
//   strings  B bass note  b its fifth  c the chord  1 2 3 its notes one by one
//   tuba     R root  F fifth  O octave  n the step that leads to the next root
//   drums    k low skin  s slap  t wood  h shaker  x two woods
//   fever    1 2 3 notes of the chord high up  j jingle
// lead    who carries the tune: reed or box
export const THEMES = {
  menu: {
    unit: 0.29, bar: 6, lead: 'reed', low: 0.55,
    chords: 'Dm Dm Gm A7 Dm Bb A7 Dm F C Gm Dm Bb Gm A7 Dm',
    tune: ['D4 3 F4 1 A4 2', 'G#4 1 A4 3 F4 2', 'Bb4 3 G4 1 D5 2', 'C#5 2 A4 2 E4 2', 'D4 3 F4 1 A4 2', 'D5 3 Bb4 1 F4 2', 'G4 1 F4 1 E4 2 C#4 2', 'D4 4 r 2',
      'C5 3 A4 1 F4 2', 'G4 3 E4 1 C4 2', 'D4 1 G4 1 Bb4 2 A4 1 G4 1', 'A4 4 r 2', 'F5 3 D5 1 Bb4 2', 'G4 1 Bb4 1 D5 2 G4 2', 'C#5 1 Bb4 1 A4 1 G4 1 E4 2', 'D4 4 r 2'],
    strings: ['B.c.c.', 'B.c.c3'], tuba: ['R.....', 'F.....'], drums: ['k...h.', 'k.h.t.'], fever: ['..3.2.', '1.3...'],
  },
  glade: {
    unit: 0.252, bar: 7, lead: 'reed',
    chords: 'Dm Dm Gm A7 Dm Bb A7 Dm F C Gm Dm Bb Gm A7 Dm',
    tune: ['D4 2 F4 2 A4 1 G#4 1 A4 1', 'F4 2 D4 2 r 3', 'Bb4 2 G4 2 D5 1 C#5 1 D5 1', 'A4 2 E4 2 C#4 3', 'D4 2 F4 2 A4 1 G#4 1 A4 1', 'D5 2 Bb4 2 F4 3', 'G4 1 F4 1 E4 1 D4 1 C#4 1 E4 1 A3 1', 'D4 4 r 3',
      'C5 2 A4 2 F4 1 G4 1 A4 1', 'G4 2 E4 2 C4 3', 'Bb4 2 G4 2 D4 1 F4 1 G4 1', 'A4 4 r 3', 'F5 2 D5 2 Bb4 1 C5 1 D5 1', 'Bb4 2 G4 2 D4 3', 'C#5 1 D5 1 C#5 1 Bb4 1 A4 1 G4 1 E4 1', 'D4 2 r 2 D5 1 r 2'],
    strings: ['B.c.b.c', 'B.c.b32'], tuba: ['R...F..', 'R...F.n'], drums: ['k.s.k.h', 'khs.kst'], fever: ['1232123', '321j2j3'],
  },
  lantern: {
    unit: 0.226, bar: 10, lead: 'reed', glass: true,
    chords: 'Gm Gm Eb D7 Gm Cm F Bb Eb Cm D7 Gm',
    tune: ['G4 3 Bb4 3 D5 2 C#5 2', 'D5 6 r 4', 'Eb5 3 D5 3 Bb4 2 G4 2', 'F#4 3 A4 3 D4 4', 'G4 3 Bb4 3 D5 2 C#5 2', 'C5 3 Eb5 3 G5 4', 'F5 3 C5 3 A4 2 F4 2', 'D5 6 r 4',
      'Eb5 3 G5 3 F5 2 Eb5 2', 'C5 3 Eb5 3 D5 2 C5 2', 'A4 3 F#4 3 C5 2 A4 2', 'G4 6 r 4'],
    strings: ['B.23.21.3.', 'B.2b.32.1.'], tuba: ['R.....F...', 'R.....F.n.'], drums: ['k..t..k.s.', 'k.ht.hk.sh'], fever: ['1231232323', '3213212j1j'],
  },
  storm: {
    unit: 0.188, bar: 8, lead: 'reed',
    chords: 'Am Am F E7 Am G F E7 Dm Am Dm E7 F G E7 Am',
    tune: ['A4 3 C5 3 E5 2', 'D#5 1 E5 2 C5 2 A4 1 r 2', 'F5 3 C5 3 A4 2', 'G#4 3 B4 3 E4 2', 'A4 3 C5 3 E5 2', 'D5 3 B4 3 G4 2', 'A4 1 B4 1 C5 1 F5 3 C5 2', 'B4 5 r 3',
      'D5 3 F5 3 A5 2', 'E5 3 C5 3 A4 2', 'F5 1 E5 1 D5 1 A4 3 D5 2', 'E5 3 G#4 3 B4 2', 'C5 3 A4 3 r 2', 'B4 3 D5 3 G5 2', 'E5 1 D5 1 C5 1 B4 1 A4 1 G#4 1 F4 1 E4 1', 'A4 3 r 3 A4 2'],
    strings: ['B12b12b1', 'B.2b.2b3'], tuba: ['R..F..R.', 'R..F..n.'], drums: ['khhkhhsh', 'khhkhtst'], fever: ['12321232', '3.23.2jj'],
  },
  heart: {
    unit: 0.196, bar: 6, lead: 'reed',
    chords: 'G G C D7 G Em Am D7 C G C G Am Em A7 D7 G G C D7 G E7 D7 G',
    tune: ['G4 2 B4 1 D5 1 C#5 1 D5 1', 'B4 2 G4 1 D4 1 r 2', 'E5 2 C5 1 G4 1 A4 1 B4 1', 'A4 2 F#4 1 D4 1 r 2', 'G4 2 B4 1 D5 1 C#5 1 D5 1', 'G5 2 E5 1 B4 3', 'C5 1 B4 1 A4 1 G4 1 F#4 1 E4 1', 'D4 3 r 3',
      'E5 3 G5 2 E5 1', 'D5 3 B4 3', 'E5 2 D5 1 C5 1 B4 1 C5 1', 'D5 4 r 2', 'C5 3 E5 2 C5 1', 'B4 3 G4 3', 'A4 1 C#5 1 E5 1 G5 2 E5 1', 'F#5 3 D5 3',
      'G4 2 B4 1 D5 1 C#5 1 D5 1', 'B4 2 G4 1 D4 3', 'E5 2 C5 1 G4 1 A4 1 B4 1', 'A4 2 F#4 1 D4 3', 'G4 2 B4 1 D5 1 C#5 1 D5 1', 'G#5 2 E5 1 B4 3', 'C5 1 A4 1 F#4 1 E5 1 C5 1 F#4 1', 'G4 3 G5 1 r 2'],
    strings: ['B.cb.c', 'B.cb32'], tuba: ['R..F..', 'R..F.n'], drums: ['k.hs.h', 'k.hsth'], fever: ['123j32', '321j23'],
  },
  boss: {
    unit: 0.176, bar: 9, lead: 'reed', low: 1.2,
    chords: 'Cm Cm Fm G7 Cm Ab Db G7 Eb Bb Fm Cm Ab Fm G7 Cm',
    tune: ['C4 2 Eb4 2 G4 2 F#4 1 G4 1 F#4 1', 'G4 4 C4 2 r 3', 'Ab4 2 F4 2 C5 2 B4 1 C5 1 B4 1', 'G4 2 D4 2 B3 2 G3 3', 'C4 2 Eb4 2 G4 2 F#4 1 G4 1 F#4 1', 'C5 4 Ab4 2 Eb4 3', 'Db5 2 Ab4 2 F4 2 Db4 1 Eb4 1 F4 1', 'G4 6 r 3',
      'Bb4 2 G4 2 Eb5 2 D5 1 Eb5 1 D5 1', 'F5 4 D5 2 Bb4 3', 'Ab4 2 C5 2 F5 2 E5 1 F5 1 E5 1', 'Eb5 6 r 3', 'C5 2 Ab4 2 Eb4 2 Ab4 3', 'F4 2 Ab4 2 C5 2 Ab4 3', 'B4 1 C5 1 B4 1 Ab4 1 G4 1 F4 1 D4 1 B3 1 G3 1', 'C4 4 G4 2 C5 1 r 2'],
    strings: ['B.c.c.c32', 'B.c.b.123'], tuba: ['R.F.R.F..', 'R.F.O.R.n'], drums: ['k.s.k.sth', 'khshkhsxs'], fever: ['12323212j', '1j2j3j321'],
  },
  tender: {
    unit: 0.31, bar: 6, lead: 'box', low: 0.5,
    chords: 'D D G A7 D Bm Em A7 G A7 D Bm G Em A7 D',
    tune: ['D4 2 F#4 1 A4 2 r 1', 'G#4 1 A4 3 r 2', 'B4 2 G4 1 D5 3', 'C#5 2 A4 1 E4 3', 'D4 2 F#4 1 A4 2 r 1', 'G#4 1 A4 1 B4 1 D5 3', 'G5 2 F#5 1 E5 3', 'A4 4 r 2',
      'B4 3 D5 2 B4 1', 'C#5 3 E5 3', 'F#5 2 E5 1 D5 3', 'D5 2 C#5 1 B4 3', 'G4 2 B4 1 D5 3', 'E5 2 B4 1 G4 3', 'E4 2 G4 1 C#5 2 r 1', 'D5 3 r 3'],
    strings: ['B..c..', 'B.2.3.'], tuba: ['R.....', '......'], drums: ['k.....', '...h..'], fever: ['..3...', '....j.'],
  },
};
export const LAYERS = ['strings', 'drums', 'tuba', 'lead', 'fever'];

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, SHIFT = { '#': 1, b: -1 };
const CHORD = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 10] };
const PHRASE = 4; // bars. The tunes are written in fours
export function midi(name) { const [, n, s, o] = /^([A-G])([#b]?)(\d)$/.exec(name); return STEP[n] + (SHIFT[s] ?? 0) + 12 * (Number(o) + 1); }
/** 'Bbm' → { root (0..11), notes } */
export function chord(name) { const [, n, s, q] = /^([A-G])([#b]?)(m|7|)$/.exec(name), root = (STEP[n] + (SHIFT[s] ?? 0) + 12) % 12; return { root, notes: CHORD[q].map((x) => root + x) }; }
/** 'D4 2 r 1' → [{ note, at, len }] and how long the bar turned out to be */
export function bar(text) {
  const words = text.split(' '), notes = []; let at = 0;
  for (let i = 0; i < words.length; i += 2) { const len = Number(words[i + 1]); if (words[i] !== 'r') notes.push({ note: midi(words[i]), at, len }); at += len; }
  return { notes, length: at };
}
/** The music box: where the tune holds a note or its breath for long enough, it hops down the chord. At the end of a phrase it asks back. */
function answers(theme, i, notes) {
  const { bar: length } = theme, last = bar(theme.tune[i]).notes.at(-1), hole = last ? last.at + Math.min(2, last.len) : 0, room = length - hole;
  if (room < 2 || theme.lead === 'box') return [];
  const high = notes.map((n) => 81 + ((n - 81) % 12 + 12) % 12).sort((a, b) => b - a), row = (i + 1) % PHRASE ? high : [high[2], high[1], high[1] - 1, high[1]];
  return row.slice(0, Math.min(row.length, Math.floor(room))).map((note, k) => ({ at: hole + k, note, len: 2, loud: k ? 0.5 : 0.62 }));
}
/** Everything one layer plays: [{ at (eighths), what, note?, len, loud }] in the order of time. */
export function part(theme, layer) {
  const chords = theme.chords.split(' ').map(chord), list = [];
  const low = (n) => 36 + ((n - 36) % 12 + 12) % 12, mid = (n) => 57 + ((n - 57) % 12 + 12) % 12;
  chords.forEach((c, i) => {
    const start = i * theme.bar, next = chords[(i + 1) % chords.length], add = (at, what, note, len, loud = 1) => list.push({ at: start + at, what, note, len, loud });
    const signs = [...(theme[layer] ?? [''])[i % (theme[layer]?.length || 1)]];
    if (layer === 'lead') { for (const x of bar(theme.tune[i]).notes) add(x.at, theme.lead, x.note + (theme.lead === 'box' ? 12 : 0), x.len, x.at ? 0.9 : 1); return; }
    if (layer === 'strings') for (const x of answers(theme, i, c.notes)) add(x.at, 'box', x.note, x.len, x.loud);
    signs.forEach((s, at) => {
      if (s === '.') return;
      const root = low(c.root), high = '123'.indexOf(s);
      if (layer === 'strings') {
        if (s === 'B') add(at, 'string', root + 12, 5, 1); else if (s === 'b') add(at, 'string', root + 7, 4, 0.8);
        else if (s === 'c') c.notes.forEach((n, k) => add(at + k * 0.03, theme.glass ? 'glass' : 'string', mid(n), 1.6, 0.42)); else add(at, theme.glass ? 'glass' : 'string', mid(c.notes[high]), 2.4, 0.55);
      } else if (layer === 'tuba') {
        const n = { R: root, F: low(c.root + 7) - (low(c.root + 7) > root + 7 ? 12 : 0), O: root + 12, n: low(next.root) - 1 }[s];
        add(at, 'tuba', n, s === 'n' ? 0.9 : 1.7, s === 'R' ? 1 : 0.8);
      } else if (layer === 'fever') { if (s === 'j') add(at, 'jingle', 0, 1, 0.7); else add(at, 'string', mid(c.notes[high]) + 12, 1.4, at % 2 ? 0.45 : 0.6); }
      else if (s === 'x') { add(at, 't', 0, 1, 0.8); add(at + 0.5, 't', 4, 1, 0.6); } else add(at, s, 0, 1, at ? 0.8 : 1);
    });
    // When it gets hot the strings run along with the tune, one octave up.
    if (layer === 'fever') for (const x of bar(theme.tune[i]).notes) add(x.at, 'string', x.note + 12, min2(x.len, 2), 0.75);
  });
  return list.sort((a, b) => a.at - b.at);
}
const min2 = (a, b) => (a < b ? a : b);
