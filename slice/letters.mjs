// The two typefaces, cut down to the letters the game writes and sewn into the page. Both are free under the SIL Open Font License, see licences/.
//   Fraunces  headings, buttons, numbers, whatever somebody says. Its softest and most crooked cut
//   Nunito    everything that has to be read quickly or small
import { readFileSync } from 'node:fs';
import subset from 'subset-font';

const file = (path) => readFileSync(new URL(path, import.meta.url)), wonky = { SOFT: 100, WONK: 1, opsz: 72 };
const CUTS = [
  { name: 'Airborne Head', from: 'fraunces/files/fraunces-latin-full-normal', axes: { ...wonky, wght: 900 }, weight: 900 },
  { name: 'Airborne Head', from: 'fraunces/files/fraunces-latin-full-italic', axes: { ...wonky, wght: 600 }, weight: 600, style: 'italic' },
  { name: 'Airborne Text', from: 'nunito/files/nunito-latin-wght-normal', axes: { wght: { min: 600, max: 900 } }, weight: '600 900' },
];
const PLAIN = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');

/** What goes into the head of the page. `code` tells which letters beyond the plain ones are needed. */
export async function letters(code) {
  const text = PLAIN + [...new Set(code.replace(/\\u([0-9a-f]{4})/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).match(/[^\x00-\x7f]/g))].join('');
  const faces = await Promise.all(CUTS.map(async ({ name, from, axes, weight, style = 'normal' }) => {
    const cut = await subset(file(`node_modules/@fontsource-variable/${from}.woff2`), text, { targetFormat: 'woff2', variationAxes: axes, preserveNameIds: [0, 13, 14] });
    return `@font-face{font-family:"${name}";font-weight:${weight};font-style:${style};font-display:block;src:url(data:font/woff2;base64,${cut.toString('base64')}) format("woff2")}`;
  }));
  // The licence asks to travel with the letters, and the game is a single file.
  const licence = ['Fraunces', 'Nunito'].map((name) => `${name}\n${file(`licences/${name}.txt`)}`).join('\n').replaceAll('--', '- -');
  return `<!--\n${licence}\n-->\n<style>${faces.join('')}</style>`;
}
