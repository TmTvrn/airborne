import { wordmark } from './wordmark.js';
import { tools } from './paint.js';
import { glen, scout, proscenium } from './glen.js';
import { portrait } from './portrait.js';

export const scenery = () => '<canvas class="stage" width="1600" height="900"></canvas>';
export function logo() {
  return '<h1 aria-label="Airborne"><canvas width="1360" height="428"></canvas></h1>';
}
export function paintTitle(root) {
  wordmark(root.querySelector('h1 canvas'));
  const brush = tools(root.querySelector('.stage'));
  glen(brush);
  scout(brush);
  portrait(brush);
  proscenium(brush);
  brush.grain(29);
}
