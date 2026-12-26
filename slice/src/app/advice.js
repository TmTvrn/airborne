// Whose fault it was, and what helps. For the one who has just been carried out and does not want to read a manual.
import { KIND } from '../core/config.js';

const HELP = {
  floater: 'Cut the seeds early, while they still hang on them.', runner: 'A full ball of goop takes the whole row, the vacuum takes the rest.', captain: 'Without him the others forget what they came for.',
  glider: 'Meet it with acid while it is still taking aim.', brute: 'Goop first. After that even acid gets through.', packer: 'Goop the basket before it is unpacked.',
  hauler: 'One longshot while it is far away, and nothing gets delivered.', ram: 'Goop slows it down, a longshot stops it.', dragon: 'Shoot it when its bomb hangs over the others.',
  roof: 'Rip the leaf off with the vacuum, then spit.', digger: 'Goop on the moving bump turns it out of bed.', piper: 'A longshot ends any concert.', netter: 'Acid pops the net in the air. Caught? A full goop is a sneeze.',
  airship: 'It only hurts where it opens.', tower: 'Wait for the lifted foot, then goop.', kite: 'Cut the knot that glows, not the one that is close.', double: 'Breathe in its goop and hand it back.',
};
const idOf = (name) => Object.keys(KIND).find((id) => KIND[id].name === name);

/** `blame`: hits by name, see game.js. A sentence and what helps, or nothing when nobody in particular was at fault. */
export function advice(blame) {
  const [name] = Object.entries(blame).sort((a, b) => b[1] - a[1])[0] ?? [], id = idOf(name);
  if (!id) return '';
  return `Mostly ${KIND[id].boss ? '' : 'the '}${name}’s fault. ${HELP[id] ?? ''}`.trim();
}
