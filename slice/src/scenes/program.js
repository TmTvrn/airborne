// Every scene by its id. A scene is a plain description:
//   place, seconds, cast { name: kind | [kind, seed] }, props [names, `rope:2` for a second one], shots, act(stage, t), box? (half the field that gets shadows)
//   shots   [{ at (second), eye, eyeTo?, to, toTo?, fov, fovTo?, focus?, open? (how shallow), tilt?, light?, from? }]: `eye` goes to `eyeTo` until the next shot
//   act     puts everybody where they are at second `t`, twelve times a second. Whoever is not put anywhere is not in the picture
//   cues    [[second, sound, options?], ...]   tune   the phrase of the band, see sound/phrases.js
// Right in the picture is +z, away is +x, a small one is three and a half units tall. The set is only built for eyes that look along +x.
import { GLADE } from './glade.js';
import { LANTERN } from './lantern.js';
import { STORM } from './storm.js';
import { HEART } from './heart.js';
import { DOORS } from './doors.js';

export const SCENES = Object.fromEntries(Object.entries({ ...GLADE, ...LANTERN, ...STORM, ...HEART, ...DOORS }).map(([id, x]) => [id, { id, ...x }]));
