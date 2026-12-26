import { wordmark } from './wordmark.js';
import { tools } from './paint.js';
import { glen, scout, proscenium } from './glen.js';
import { portrait } from './portrait.js';

export const scenery = () => '<canvas class="stage" width="1600" height="900"></canvas>';
export function logo() {
  return '<h1 aria-label="Airborne"><canvas width="1360" height="428"></canvas></h1>';
}
let painted = null;
/** Painted once. Whoever asks again, like the real screens after the curtain, gets the same two canvases. */
export function paintTitle(root) {
  const places = [root.querySelector('h1 canvas'), root.querySelector('.stage')];
  if (painted) { places.forEach((el, i) => el.replaceWith(painted[i])); return; }
  painted = places;
  wordmark(places[0]);
  const brush = tools(places[1]);
  glen(brush);
  scout(brush);
  portrait(brush);
  proscenium(brush);
  brush.grain(29);
}
