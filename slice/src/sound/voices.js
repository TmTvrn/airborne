// Tiny outraged people. Nobody says a real word, everybody clearly has an opinion.
// say: rows of [start, seconds, vowels, pitch curve in hertz, loudness, how]. Three moods per kind:
//   call  "there it is!"      yelp  hit, swallowed, outraged      huff  on the way home, not finished with you
const HIGH = { head: 1.55, rough: 0.12 }, BIG = { head: 0.92, rough: 0.55, breath: 0.1 };
export const VOICES = {
  runner: {
    call: [[[0, .09, 'ui', [420, 560], .8], [.11, .15, 'a', [640, 520], 1]], [[0, .08, 'e', [500, 540], .9], [.1, .08, 'e', [540, 600], .9], [.2, .13, 'o', [660, 470], 1]], [[0, .2, 'ia', [470, 720, 560], 1]]],
    yelp: [[[0, .26, 'aia', [560, 980, 610], 1]], [[0, .12, 'o', [720, 560], 1], [.13, .2, 'u', [520, 330], .8]], [[0, .3, 'iaeu', [900, 700, 420], 1, { trill: 16, beat: .5 }]]],
    huff: [[[0, .07, 'n', [310, 350], .8], [.09, .07, 'e', [380, 340], .9], [.18, .07, 'n', [330, 380], .8], [.27, .14, 'a', [430, 310], 1]], [[0, .09, 'na', [360, 470], 1], [.11, .09, 'na', [380, 490], 1], [.22, .16, 'na', [420, 560, 380], 1]]],
    ...HIGH,
  },
  captain: {
    call: [[[0, .1, 'i', [620, 760], 1], [.12, .1, 'i', [620, 760], 1], [.25, .2, 'a', [880, 640], 1]], [[0, .24, 'ea', [560, 900, 700], 1]]],
    yelp: [[[0, .3, 'iai', [760, 1180, 700], 1]], [[0, .1, 'e', [840, 900], 1], [.12, .26, 'ao', [980, 460], 1, { trill: 14, beat: .4 }]]],
    huff: [[[0, .08, 'e', [500, 560], 1], [.1, .08, 'e', [540, 480], 1], [.21, .2, 'ia', [680, 420], 1]]],
    head: 1.45, rough: 0.05,
  },
  glider: {
    call: [[[0, .3, 'iu', [520, 840, 960], 1]], [[0, .12, 'i', [640, 700], 1], [.14, .2, 'iu', [700, 980], 1]]],
    yelp: [[[0, .42, 'iau', [980, 760, 280], 1, { trill: 11, beat: .5 }]], [[0, .16, 'a', [760, 900], 1], [.17, .2, 'u', [620, 300], .9]]],
    huff: [[[0, .1, 'n', [420, 460], .8], [.12, .18, 'ni', [460, 620, 380], 1]]],
    head: 1.32, rough: 0.05, breath: 0.12,
  },
  brute: {
    call: [[[0, .16, 'u', [110, 128], 1], [.19, .3, 'oa', [130, 150, 92], 1]], [[0, .42, 'uo', [96, 140, 88], 1, { trill: 21, beat: .4 }]]],
    yelp: [[[0, .5, 'oau', [170, 210, 84], 1]], [[0, .15, 'o', [190, 160], 1], [.17, .38, 'uo', [150, 72], 1]]],
    huff: [[[0, .13, 'n', [100, 112], 1], [.17, .13, 'n', [96, 108], 1], [.34, .22, 'o', [118, 78], 1]]],
    ...BIG,
  },
  packer: {
    call: [[[0, .14, 'e', [180, 230], 1], [.17, .22, 'ea', [240, 170], 1]], [[0, .3, 'iea', [160, 260, 180], 1, { trill: 17, beat: .6 }]]],
    yelp: [[[0, .4, 'eao', [260, 320, 130], 1]], [[0, .34, 'ae', [300, 170], 1, { trill: 24, beat: .7 }]]],
    huff: [[[0, .11, 'ne', [190, 210], 1], [.14, .11, 'ne', [180, 200], 1], [.29, .16, 'o', [200, 130], 1]]],
    head: 1.08, rough: 0.35, breath: 0.1,
  },
  dragon: {
    call: [[[0, .5, 'uau', [230, 380, 210], 1, { trill: 13, beat: .3 }]], [[0, .2, 'ao', [330, 260], 1], [.24, .26, 'ao', [360, 220], 1]]],
    yelp: [[[0, .6, 'aiau', [420, 560, 180], 1, { trill: 15, beat: .5 }]]],
    huff: [[[0, .3, 'nu', [240, 200], 1], [.32, .2, 'u', [260, 190], 1]]],
    head: 0.98, rough: 0.3, breath: 0.16,
  },
  digger: {
    call: [[[0, .06, 'e', [340, 360], 1], [.09, .06, 'e', [340, 360], 1], [.18, .06, 'e', [350, 380], 1]], [[0, .22, 'nie', [300, 420, 350], 1]]],
    yelp: [[[0, .3, 'ieu', [520, 640, 260], 1]], [[0, .08, 'u', [420, 520], 1], [.1, .24, 'iu', [560, 240], 1]]],
    huff: [[[0, .28, 'neno', [290, 330, 260, 300], 1, { trill: 12, beat: .6 }]]],
    head: 1.25, rough: 0.25, breath: 0.14,
  },
  piper: {
    call: [[[0, .34, 'uo', [440, 494, 440], 1]]],
    yelp: [[[0, .5, 'oue', [620, 480, 700, 330], 1]], [[0, .14, 'o', [540, 620], 1], [.17, .34, 'uou', [660, 360], 1]]],
    huff: [[[0, .32, 'nuo', [380, 460, 330], 1]]],
    head: 1.2, rough: 0, breath: 0.2,
  },
  netter: {
    call: [[[0, .1, 'i', [560, 600], 1], [.08, .16, 'o', [390, 340], .8], [.24, .12, 'a', [600, 520], 1]]],
    yelp: [[[0, .32, 'aia', [700, 860, 420], 1], [.06, .34, 'ouo', [430, 520, 260], .8]]],
    huff: [[[0, .12, 'e', [470, 520], 1], [.1, .14, 'o', [340, 300], .9], [.24, .1, 'e', [560, 500], 1], [.33, .18, 'o', [330, 240], .9]]],
    head: 1.42, rough: 0.12,
  },
  crowd: {},
};
// Who shares a throat with whom.
Object.assign(VOICES, { floater: VOICES.runner, roof: VOICES.runner, hauler: VOICES.dragon, ram: VOICES.brute, airship: VOICES.captain, tower: VOICES.brute, kite: VOICES.dragon, double: VOICES.packer });

/** Adds one remark to a strip. */
export function speak(s, who, rows, at = 0, gain = 1, bend = 1) {
  const { head, rough, breath = 0.06 } = who;
  for (const [from, len, say, f, loud, how] of rows) s.voice(at + from, len, say, f.map((x) => x * bend), loud * gain, { head, rough, breath, ...how });
  return s;
}
export const lengthOf = (rows) => Math.max(...rows.map(([at, len]) => at + len)) + 0.02;
