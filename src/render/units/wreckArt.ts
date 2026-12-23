// The torn, burnt-out copy of an airframe that a shot-down unit turns into.
import { TAU } from '../common.js';
import { PAD, SS, type Src, layerCanvas, procSrc, unitLayer, cachedSrc } from './spriteLayers.js';
import { type BaseUnit, type UnitName, baseUnit, BASE_UNITS } from './unitNames.js';

const WRECK_SRC = Object.fromEntries(BASE_UNITS.map(n => [n, `wreck:${n}`])) as Record<BaseUnit, string>;
/**
 * The burnt-out copy of an airframe: the sprite with jagged bites torn out of its edges and a few panels
 * burnt through (seeded per unit, so a wreck never changes shape while it falls). Built once, cached.
 */
export function wreckSrc(name: BaseUnit, s: Src): Src | null {
  return cachedSrc(WRECK_SRC[name]) ?? procSrc(WRECK_SRC[name], s.w, s.h, x => {
    x.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
    x.globalCompositeOperation = 'destination-out';
    let seed = name.length * 977 + Math.round(s.w * 13 + s.h * 7);
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xffff) / 0xffff; };
    const big = Math.max(s.w, s.h);
    // jagged bites along the rim (a bite landing on empty sprite area simply has no effect)
    for (let i = 0; i < 9; i++) {
      const u = rnd(), side = rnd();
      const bx = (u - 0.5) * s.w * 0.92, by = (side < 0.5 ? -1 : 1) * s.h * (0.3 + rnd() * 0.22);
      const r = big * (0.035 + rnd() * 0.035);
      x.beginPath();
      for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + rnd() * 0.5, rr = r * (0.45 + rnd() * 0.75); x.lineTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr * 0.8); }
      x.closePath(); x.fill();
    }
    // a few burnt-through holes in the skin
    for (let i = 0; i < 4; i++) {
      const bx = (rnd() - 0.5) * s.w * 0.6, by = (rnd() - 0.5) * s.h * 0.3, r = big * (0.012 + rnd() * 0.014);
      x.beginPath();
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + rnd() * 0.6, rr = r * (0.5 + rnd() * 0.7); x.lineTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr); }
      x.closePath(); x.fill();
    }
    x.globalCompositeOperation = 'source-over';
  });
}

/**
 * Wreck body: the airframe's own painted body (markings and all) ~50% darker and desaturated toward
 * burnt umber, with soot blotches, glowing seams and ember speckles: a broken machine, not a cut-out.
 */
export function buildWreckBody(name: UnitName, s: Src): HTMLCanvasElement {
  const body = unitLayer(name, s, 'body');
  const [c, x] = layerCanvas(s);
  if (!x || !body) return c;
  x.setTransform(1, 0, 0, 1, 0, 0);
  // ~50% darker, toward burnt umber; the already-dark gunship only a little (half its value would be black)
  const dark = baseUnit(name) === 'gunship';
  x.filter = dark ? 'brightness(0.92) saturate(0.6) sepia(0.3)' : 'brightness(0.52) saturate(0.6) sepia(0.22) contrast(1.04)';
  x.drawImage(body, 0, 0);
  x.filter = 'none';
  // a burnt-umber lift: every wreck stays a mid-dark brown machine with readable panels, never a black cut-out
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = dark ? 'rgba(128,92,60,0.3)' : 'rgba(112,80,52,0.2)'; x.fillRect(0, 0, c.width, c.height);
  x.setTransform(SS, 0, 0, SS, (s.w / 2 + PAD) * SS, (s.h / 2 + PAD) * SS);
  let seed = Math.round(s.w * 31 + s.h * 17);
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xffff) / 0xffff; };
  // soot blotches
  x.fillStyle = 'rgba(16,10,8,0.42)';
  for (let i = 0; i < 7; i++) { x.beginPath(); x.ellipse((rnd() - 0.5) * s.w * 0.9, (rnd() - 0.5) * s.h * 0.7, s.w * (0.05 + rnd() * 0.06), s.h * (0.06 + rnd() * 0.08), rnd() * 3, 0, TAU); x.fill(); }
  // glowing seams (short cracks)
  x.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const cx = (rnd() - 0.5) * s.w * 0.8, cy = (rnd() - 0.5) * s.h * 0.5, len = Math.min(5, s.w * (0.015 + rnd() * 0.02)), a = rnd() * TAU;
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len * 0.6); x.lineTo(cx + Math.cos(a + 0.5) * len * 1.8, cy + Math.sin(a + 0.5) * len * 1.1);
    x.strokeStyle = 'rgba(255,110,36,0.6)'; x.lineWidth = 0.9; x.stroke();
    x.strokeStyle = 'rgba(255,220,140,0.75)'; x.lineWidth = 0.35; x.stroke();
  }
  // ember speckles
  for (let i = 0; i < 26; i++) {
    const r = 0.35 + rnd() * 0.6;
    x.fillStyle = rnd() < 0.3 ? '#FFE08A' : rnd() < 0.6 ? '#FF8A2A' : '#D24A18';
    x.beginPath(); x.arc((rnd() - 0.5) * s.w * 0.95, (rnd() - 0.5) * s.h * 0.8, r, 0, TAU); x.fill();
  }
  return c;
}
