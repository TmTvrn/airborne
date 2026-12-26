// The capsule pictures, painted in a page by the same hands that paint the title: src/ui.
// Every picture is a stage (the night forest, larger than needed), then whoever is in it, then the name.
import { DEEDS, steam } from '../src/app/deeds.js';
import { badge } from '../src/ui/badges.js';
import { critters } from '../src/ui/critters.js';
import { glen } from '../src/ui/glen.js';
import { tools } from '../src/ui/paint.js';
import { portrait } from '../src/ui/portrait.js';
import { wordmark } from '../src/ui/wordmark.js';

const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** `place`: { x, y, size } puts a drawing made for 1600 x 900 with its upper left corner at x, y. */
function put(brush, { x, y, size }, draw) { brush.at(x, y, 0, size, () => draw(brush)); }
function name(c, { x, y, width, turn = 0 }) {
  const word = sheet(width * 2, Math.round(width * 2 * 0.315)); wordmark(word);
  c.save(); c.translate(x, y); c.rotate(turn); c.shadowColor = '#130617'; c.shadowBlur = width * 0.03; c.shadowOffsetY = width * 0.012;
  c.drawImage(word, 0, 0, width, width * 0.315); c.restore();
}

/** Three guests who did not come voluntarily, each at a window. In the portrait's own coordinates. */
const GUESTS = [['pink', 1107, 440, 1.55], ['green', 1014, 540, 1.35], ['blue', 916, 586, 1.25]];
function guest(brush) {
  portrait(brush);
  const draw = critters(brush);
  GUESTS.forEach(([coat, x, y, size], i) => draw('face', x, y, size, { coat, mad: 1, t: i * 0.4, crest: 7, tilt: 0.1 - i * 0.1 }));
}
/** The clearing: a lit hill for the crowd to stand on. `top` is its height at the left edge, in pixels. */
function ground({ paint, dye, oval, light }, w, h, top) {
  paint(`M0 ${top}Q${w * 0.3} ${top - h * 0.055} ${w * 0.62} ${top + h * 0.03}T${w} ${top + h * 0.05}V${h}H0Z`, dye(0, top - h * 0.05, 0, h, '#a2587f', '#5a2450', '#2a0f30'), '#3a1530', h * 0.007);
  oval(w * 0.26, top + h * 0.08, w * 0.3, h * 0.09, light(w * 0.26, top + h * 0.05, w * 0.3, '#ffc09055', '#ffc09000'));
}

/**
 * w, h     size in pixels            night    where the forest goes       hero    where the uninvited guest goes
 * crowd    [kind, x, y, size, turn] of everybody else, in pixels. A turn means that somebody has lost the ground
 * hill     height of the clearing    shade    [x, y, radius, how dark] behind the name     word    where the name goes     grain    how rough the paper is
 */
const PICTURES = {
  header: {
    w: 920, h: 430, night: { x: -30, y: -40, size: 0.6 }, hero: { x: -46, y: -14, size: 0.59 }, hill: 372, shade: [230, 150, 330, 'b0'], word: { x: 20, y: 62, width: 462, turn: -0.05 },
    crowd: [['runner', 116, 384, 0.8], ['digger', 216, 390, 0.86], ['runner', 44, 408, 1.05], ['captain', 140, 420, 1.12], ['runner', 282, 416, 0.98], ['runner', 392, 322, 0.86, -1.1]],
  },
  small: { w: 462, h: 174, night: { x: -10, y: -40, size: 0.3 }, hero: { x: -8, y: -14, size: 0.3 }, shade: [140, 90, 240, '90'], word: { x: 6, y: 36, width: 292, turn: -0.04 }, grain: 12 },
  main: {
    w: 1232, h: 706, night: { x: -20, y: -4, size: 0.79 }, hero: { x: -30, y: -2, size: 0.79 }, hill: 606, shade: [320, 220, 460, 'b0'], word: { x: 30, y: 92, width: 620, turn: -0.06 },
    crowd: [['brute', 470, 640, 0.98], ['runner', 146, 622, 1.1], ['digger', 306, 632, 1.15], ['runner', 62, 668, 1.4], ['captain', 206, 690, 1.6], ['runner', 366, 688, 1.35], ['glider', 196, 436, 1], ['runner', 548, 440, 1.15, -1.1]],
  },
  vertical: {
    w: 748, h: 896, night: { x: -520, y: -20, size: 1.05 }, hero: { x: -468, y: 206, size: 0.72 }, hill: 788, shade: [374, 120, 480, 'a0'], word: { x: 44, y: 44, width: 660, turn: -0.04 },
    crowd: [['glider', 236, 420, 1.05], ['brute', 390, 838, 0.72], ['runner', 62, 818, 0.95], ['digger', 206, 824, 0.95], ['captain', 120, 874, 1.25], ['runner', 282, 872, 1.1], ['runner', 92, 592, 1, -0.6]],
  },
  library: {
    w: 600, h: 900, night: { x: -560, y: -20, size: 1.05 }, hero: { x: -396, y: 256, size: 0.62 }, hill: 772, shade: [300, 130, 420, 'a0'], word: { x: 24, y: 62, width: 552, turn: -0.04 },
    crowd: [['glider', 200, 432, 0.92], ['brute', 330, 832, 0.66], ['runner', 54, 804, 0.9], ['digger', 176, 812, 0.9], ['captain', 106, 872, 1.25], ['runner', 240, 872, 1.05], ['runner', 84, 592, 0.85, -0.6]],
  },
  // Steam lays the logo over this one and cuts its sides, so nothing here has a name and the middle holds.
  hero: {
    w: 3840, h: 1240, night: { x: 0, y: -420, size: 2.4 }, hero: { x: 700, y: 20, size: 1.4 }, hill: 1050, grain: 14,
    crowd: [['brute', 1290, 1120, 1.7], ['runner', 480, 1080, 1.9], ['digger', 900, 1100, 2], ['runner', 1560, 1120, 1.9], ['packer', 230, 1150, 1.7], ['captain', 700, 1200, 2.8], ['runner', 1050, 1200, 2.3], ['glider', 1180, 470, 2], ['floater', 560, 700, 2.4], ['runner', 1690, 800, 2, -1.1]],
  },
  page: { w: 1438, h: 810, night: { x: 0, y: 0, size: 0.9 }, dim: '88', grain: 14 },
};

export function capsule(id) {
  const p = PICTURES[id], canvas = sheet(p.w, p.h), brush = tools(canvas), { c, light, oval } = brush, draw = critters(brush);
  put(brush, p.night, glen);
  if (p.shade) { const [x, y, r, dark] = p.shade; oval(x, y, r, r, light(x, y, r, `#170a24${dark}`, '#170a2400')); }
  if (p.hero) put(brush, p.hero, guest);
  if (p.hill) ground(brush, p.w, p.h, p.hill);
  p.crowd?.forEach(([kind, x, y, size, turn = 0], i) => brush.at(x, y, turn, 1, () => draw(kind, 0, 0, size, { t: 0.4 + i * 0.37, mad: 1, arms: turn || i % 2 ? 'up' : 'shake', flip: true })));
  if (p.dim) { c.fillStyle = `#180a24${p.dim}`; c.fillRect(0, 0, p.w, p.h); }
  brush.grain(p.grain ?? 20);
  if (p.word) name(c, p.word);
  return canvas;
}
/** The name alone on nothing. */
export function logo(width) { const word = sheet(width, Math.round(width * 0.315)); wordmark(word); return word; }
/** One eye, the nose and a button of the guest: enough to be recognised at 32 pixels. */
export function icon(size) {
  const canvas = sheet(size, size), brush = tools(canvas), { c, light } = brush, u = size / 512;
  c.save(); c.beginPath(); c.roundRect(0, 0, size, size, size * 0.2); c.clip();
  c.fillStyle = light(size * 0.4, size * 0.3, size * 0.9, '#a86ab8', '#4b2260', '#1c0b28'); c.fillRect(0, 0, size, size);
  put(brush, { x: -770 * 0.72 * u, y: -44 * u, size: 0.72 * u }, portrait);
  c.restore();
  return canvas;
}
/** A trophy the way Steam wants it: 256 pixels, once earned and once still open. */
export async function patch(id, on) {
  const canvas = sheet(256, 256), { c, light } = tools(canvas), sewn = new Image();
  c.fillStyle = light(100, 80, 240, ...(on ? ['#7a4a8c', '#2f1640'] : ['#3a2946', '#180c20'])); c.fillRect(0, 0, 256, 256);
  sewn.src = `data:image/svg+xml,${encodeURIComponent(badge(id, on).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="236" height="236"'))}`;
  await sewn.decode(); c.drawImage(sewn, 10, 10);
  return canvas;
}
window.easel = { capsule, logo, icon, patch, names: Object.keys(PICTURES), deeds: DEEDS.map((d) => [d.id, steam(d.id)]) };
