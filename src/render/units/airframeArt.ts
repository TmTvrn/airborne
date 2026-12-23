// Procedural airframe paint jobs: the attack gunship and the friendly strike jet.
import { FONT_DISPLAY, TAU, puffCache } from '../common.js';
import { roundel } from './markings.js';
import { INK, INSIGNIA } from './palette.js';
import { buildRim, cachedSrc, composeLayers, layerCanvas, paintSrc, procSrc } from './spriteLayers.js';

export const GUNSHIP_W = 116, GUNSHIP_H = 40;
const inkStroke = (x: CanvasRenderingContext2D, width: number) => { x.strokeStyle = INK; x.lineWidth = width; x.stroke(); };

/** Tall swept tail fin with a red tip. */
function paintGunshipFin(x: CanvasRenderingContext2D) {
  const ink = (width = 1.1) => inkStroke(x, width);
  // tail fin (tall, swept) with a red tip
  const fin = () => { x.beginPath(); x.moveTo(45, -4); x.lineTo(51, -19.5); x.lineTo(57.5, -19.5); x.lineTo(56.5, -2.5); x.closePath(); };
  fin(); x.fillStyle = '#34372A'; x.fill(); ink();
  x.save(); fin(); x.clip(); x.fillStyle = INSIGNIA; x.fillRect(48, -21, 12, 5.4); x.restore();
  fin(); ink();
}

/** Far rocket pod, then the narrow tandem fuselage and long thin boom with its camo. */
function paintGunshipFuselage(x: CanvasRenderingContext2D) {
  const ink = (width = 1.1) => inkStroke(x, width);
  // far rocket pod (behind the stub wing)
  x.beginPath(); x.roundRect(-8, 6.6, 15, 5, 2.4); x.fillStyle = '#1E1D1B'; x.fill(); ink(0.9);
  // narrow fuselage + long thin boom
  const body = () => {
    x.beginPath();
    x.moveTo(-55, 3); x.quadraticCurveTo(-54, -1.5, -47, -3.4);            // nose
    x.lineTo(-41, -9); x.lineTo(-34, -9.2); x.lineTo(-31.5, -5.2);         // gunner canopy
    x.lineTo(-26, -12.4); x.lineTo(-16, -12.6); x.lineTo(-13, -9.4);       // pilot canopy, stepped up
    x.lineTo(-8, -11.4); x.lineTo(8, -11.4); x.lineTo(14, -6.2);           // engine hump
    x.lineTo(52, -4.6); x.lineTo(57, -4.2); x.lineTo(57, -0.6); x.lineTo(50, -0.2);   // tail boom
    x.lineTo(14, 1.4); x.lineTo(9, 5.2);
    x.lineTo(-30, 6.4); x.quadraticCurveTo(-48, 6.6, -55, 3); x.closePath();
  };
  body(); x.fillStyle = '#3A3E2D'; x.fill();
  x.save(); body(); x.clip();
  x.fillStyle = '#4A4E39'; x.fillRect(-58, 2.2, 72, 6);                   // slightly lighter belly
  x.fillStyle = '#262A1F';                                                 // near-black camo
  x.beginPath(); x.ellipse(-20, -3, 7, 3.2, -0.3, 0, TAU); x.ellipse(2, -6, 7, 3, 0.2, 0, TAU); x.ellipse(26, -2.6, 8, 1.8, 0, 0, TAU); x.ellipse(-42, 1, 4, 2, 0.3, 0, TAU); x.fill();
  x.fillStyle = '#55492F';
  x.beginPath(); x.ellipse(-8, 1, 5, 2.4, 0.2, 0, TAU); x.ellipse(40, -2.6, 4, 1.2, 0, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(10,8,6,0.55)'; x.lineWidth = 0.7;                  // panel lines
  x.beginPath(); x.moveTo(-12, -10); x.lineTo(-13, 6.4); x.moveTo(9, -10); x.lineTo(9, 5); x.moveTo(16, -5.6); x.lineTo(16, 1.2); x.stroke();
  x.restore();
  body(); ink(1.2);
}

/** Engine hump intake and exhausts, and the two canopies. */
function paintGunshipTopside(x: CanvasRenderingContext2D) {
  const ink = (width = 1.1) => inkStroke(x, width);
  // engine intake + exhaust on the hump
  x.fillStyle = '#16140F'; x.beginPath(); x.ellipse(-5, -9.2, 2.2, 1.6, 0, 0, TAU); x.fill();
  x.fillStyle = '#211D1B'; x.beginPath(); x.ellipse(11, -8.6, 2.6, 1.8, 0.5, 0, TAU); x.fill();
  x.fillStyle = '#5E4636'; x.beginPath(); x.ellipse(15.4, -6.2, 3.4, 1.2, 0.3, 0, TAU); x.fill();
  // tandem canopy glass: gunner low in front, pilot stepped up behind
  const glass = (pts: number[]) => { x.beginPath(); x.moveTo(pts[0]!, pts[1]!); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i]!, pts[i + 1]!); x.closePath(); x.fillStyle = '#22353B'; x.fill(); ink(0.9); };
  glass([-46.4, -3.6, -40.6, -8.2, -34.4, -8.2, -32.6, -4.6]);
  glass([-30.6, -5.2, -25.6, -11.6, -16.8, -11.8, -14.4, -9.2, -16.8, -6.4]);
  x.strokeStyle = 'rgba(190,240,250,0.7)'; x.lineWidth = 0.9;
  x.beginPath(); x.moveTo(-43, -5); x.lineTo(-40, -7); x.moveTo(-27, -9.6); x.lineTo(-24, -10.8); x.stroke();
}

/** Stub wing, near rocket pod, pylon and chin gun. */
function paintGunshipArms(x: CanvasRenderingContext2D) {
  const ink = (width = 1.1) => inkStroke(x, width);
  // stub wing (a swept plate across the body) + near rocket pod with red warhead tips
  x.beginPath(); x.moveTo(-17, 0.6); x.lineTo(7, -0.6); x.lineTo(12, 4); x.lineTo(-13, 6); x.closePath();
  x.fillStyle = '#2F3225'; x.fill(); ink(1);
  x.beginPath(); x.roundRect(-19, 6.2, 19, 6.6, 3); x.fillStyle = '#26241F'; x.fill(); ink(1);
  x.fillStyle = '#14100D'; x.beginPath(); x.ellipse(-19, 9.5, 1.4, 3, 0, 0, TAU); x.fill();
  x.fillStyle = INSIGNIA; x.fillRect(-19.6, 7.1, 2.3, 1.7); x.fillRect(-19.6, 10.2, 2.3, 1.7);
  x.fillStyle = '#5A5244'; x.fillRect(-11, 6.4, 1.2, 6.2); x.fillRect(-5, 6.4, 1.2, 6.2);
  // wing-tip pylon
  x.strokeStyle = INK; x.lineWidth = 1.4; x.beginPath(); x.moveTo(10, 3.4); x.lineTo(10, 7.4); x.stroke();
  // chin gun under the gunner
  x.strokeStyle = INK; x.lineWidth = 2.6; x.beginPath(); x.moveTo(-41, 7.6); x.lineTo(-52, 10.6); x.stroke();
  x.strokeStyle = '#4B4D52'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-42, 7.6); x.lineTo(-51.4, 10.3); x.stroke();
  x.beginPath(); x.arc(-40, 7, 3.2, 0, TAU); x.fillStyle = '#232325'; x.fill(); ink(1);
}

/** Skids and the shark mouth on the nose. */
function paintGunshipUnderside(x: CanvasRenderingContext2D) {
  // skids (thin, well below the slim body)
  x.strokeStyle = INK; x.lineWidth = 1.6;
  x.beginPath(); x.moveTo(-27, 6.2); x.lineTo(-29, 15.6); x.moveTo(3, 5.4); x.lineTo(5, 15.6);
  x.moveTo(-38, 13.8); x.quadraticCurveTo(-37, 15.8, -33, 15.8); x.lineTo(11, 15.8); x.stroke();
  // shark mouth on the nose
  x.fillStyle = INSIGNIA;
  x.beginPath(); x.moveTo(-54.4, 3.2); x.quadraticCurveTo(-49, 3, -44.6, 4.6); x.quadraticCurveTo(-49, 7.4, -53.6, 5.6); x.closePath(); x.fill();
  x.strokeStyle = '#FFF4E6'; x.lineWidth = 0.7; x.beginPath();
  for (let i = 0; i <= 6; i++) x.lineTo(-53.6 + i * 1.4, i % 2 ? 5.3 : 3.8);
  x.stroke();
  x.fillStyle = '#FFF4E6'; x.beginPath(); x.arc(-49.6, 0.9, 0.9, 0, TAU); x.fill();
}

/** Boom band, roundel and horizontal stabiliser. */
function paintGunshipTailMarks(x: CanvasRenderingContext2D) {
  const ink = (width = 1.1) => inkStroke(x, width);
  // boom band + roundel
  x.fillStyle = INK; x.fillRect(22.6, -5.6, 3.4, 6.4); x.fillStyle = INSIGNIA; x.fillRect(23.2, -5.4, 2.2, 6);
  roundel(x, 33, -2.4, 2.4, false);
  // horizontal stabiliser
  x.beginPath(); x.moveTo(40, -0.6); x.lineTo(48, -2); x.lineTo(49.4, 0.6); x.lineTo(41, 1.8); x.closePath();
  x.fillStyle = '#34372A'; x.fill(); ink(0.9);
}

/**
 * Attack gunship (nose left), built to read apart from the bulbous troop ship by silhouette alone:
 * a narrow tandem body (gunner low in front, pilot stepped up behind), stub wings carrying two
 * rocket pods, a long thin tail boom with a tall swept fin, skids, a chin gun and a shark mouth.
 * Painted dark: charcoal olive drab with near-black camo.
 */
function paintGunship(x: CanvasRenderingContext2D) {
  paintGunshipFin(x);
  paintGunshipFuselage(x);
  paintGunshipTopside(x);
  paintGunshipArms(x);
  paintGunshipUnderside(x);
  paintGunshipTailMarks(x);
}

export const FJET_W = 92, FJET_H = 34;
/**
 * Friendly strike jet (nose left, flipped at draw time): a cranked-delta wing, canards, twin
 * canted tails and twin nozzles. Pale blue-grey with cyan friendly accents.
 */
function paintStrikeJet(x: CanvasRenderingContext2D, stripe: string, code: string) {
  const ink = (w = 1) => { x.strokeStyle = INK; x.lineWidth = w; x.stroke(); };
  const fin = (dx: number, dy: number, fill: string) => {
    x.beginPath(); x.moveTo(17 + dx, -3 + dy); x.lineTo(28 + dx, -16 + dy); x.lineTo(34 + dx, -16 + dy); x.lineTo(34 + dx, -3 + dy); x.closePath();
    x.fillStyle = fill; x.fill(); ink();
    x.fillStyle = stripe; x.beginPath(); x.moveTo(25.5 + dx, -13 + dy); x.lineTo(28 + dx, -16 + dy); x.lineTo(34 + dx, -16 + dy); x.lineTo(34 + dx, -11 + dy); x.lineTo(27 + dx, -11 + dy); x.closePath(); x.fill();
  };
  fin(5, -1, '#7598AA');                                                   // far tail
  // fuselage
  const body = () => {
    x.beginPath();
    x.moveTo(-46, 1.6); x.lineTo(-35, -1.6); x.lineTo(-29, -3.4); x.lineTo(-10, -4.2); x.lineTo(30, -3.8); x.lineTo(41, -3.2);
    x.lineTo(42, 4.2); x.lineTo(30, 5.2); x.lineTo(-8, 6.4); x.lineTo(-17, 6.2); x.lineTo(-21, 3.6); x.lineTo(-34, 3.2); x.closePath();
  };
  body(); x.fillStyle = '#A3C6D6'; x.fill();
  x.save(); body(); x.clip();
  x.fillStyle = '#6F98AC'; x.fillRect(-48, 1.8, 92, 6);                   // belly shade
  x.fillStyle = stripe; x.fillRect(-9, -4.8, 40, 2.4);                     // friendly spine stripe
  x.fillStyle = stripe; x.fillRect(-37, -4, 2.2, 9);                       // friendly nose band
  x.fillStyle = '#E4EEF3'; x.fillRect(-46, -4, 10, 2.2);                   // radome sheen
  x.restore();
  body(); ink(1.1);
  // intake
  x.beginPath(); x.moveTo(-19, 3.4); x.lineTo(-8, 3.2); x.lineTo(-8, 6.6); x.lineTo(-16, 6.6); x.closePath(); x.fillStyle = '#25313A'; x.fill(); ink(0.8);
  // twin nozzles
  x.beginPath(); x.roundRect(39, -3.6, 6, 4.6, 1.4); x.fillStyle = '#3B4652'; x.fill(); ink(0.9);
  x.beginPath(); x.roundRect(38.4, 0.6, 6.6, 4.8, 1.4); x.fillStyle = '#2B343E'; x.fill(); ink(0.9);
  // cranked-delta wing (upper surface catching the light)
  x.beginPath(); x.moveTo(-22, 2.2); x.lineTo(-6, 5.4); x.lineTo(21, 12.4); x.lineTo(27, 12.4); x.lineTo(33, 5); x.lineTo(29, 3.2); x.closePath();
  x.fillStyle = '#BCD9E6'; x.fill(); ink(1.1);
  x.strokeStyle = 'rgba(40,60,72,0.5)'; x.lineWidth = 0.7; x.beginPath(); x.moveTo(-6, 5.4); x.lineTo(30, 4.2); x.moveTo(8, 8.6); x.lineTo(31, 5.2); x.stroke();
  x.fillStyle = stripe; x.beginPath(); x.moveTo(19.4, 11.8); x.lineTo(27, 12.4); x.lineTo(28.4, 10.6); x.lineTo(21.6, 10.6); x.closePath(); x.fill();
  // canards
  x.beginPath(); x.moveTo(-28, 1.2); x.lineTo(-18.6, -1.6); x.lineTo(-16.4, 1.6); x.lineTo(-24, 2.6); x.closePath(); x.fillStyle = '#93A9B8'; x.fill(); ink(0.9);
  // canopy
  x.beginPath(); x.moveTo(-31, -3.2); x.quadraticCurveTo(-24, -10.6, -12, -4.2); x.closePath(); x.fillStyle = '#1E4A5A'; x.fill(); ink(0.9);
  x.strokeStyle = 'rgba(170,240,252,0.85)'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(-26, -6); x.quadraticCurveTo(-22, -8.2, -17.4, -6.8); x.stroke();
  fin(0, 0, '#97BCCD');                                                    // near tail
  // tail code on the near fin, painted mirrored (the airframe is flipped to fly right)
  // (8.2 px: never below the 7.5 px in-world text floor, even on the smallest airframe of the wing)
  x.save(); x.translate(28.8, -7.3); x.scale(-1, 1);
  x.font = `900 8.2px ${FONT_DISPLAY}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#132A33'; x.fillText(code, 0, 0.4);
  x.restore();
  roundel(x, 6, 0.4, 2.9, true);
  // pitot
  x.strokeStyle = INK; x.lineWidth = 0.9; x.beginPath(); x.moveTo(-46, 1.6); x.lineTo(-49, 1.6); x.stroke();
}

export const gunshipSrc = () => cachedSrc('gunship') ?? procSrc('gunship', GUNSHIP_W, GUNSHIP_H, paintGunship);
/** Relief-wing liveries: every jet wears its own friendly stripe colour and tail code. */
const FJET_STRIPE = ['#2FD2EA', '#7DF0C8', '#E6F8FF', '#5DBBFF', '#3BE3C2'] as const;
/**
 * Tail code of a relief jet, from its entity id: 10-99, unique within a wing (ids of one wing lie well within
 * 90 of each other, and id*7 mod 90 never repeats inside 90 consecutive ids). Its stripe follows the code.
 */
export const fjetCode = (id: number) => 10 + ((id * 7) % 90 + 90) % 90;

/** A relief jet's finished day and dusk sprites (rim, then airframe). */
export interface StrikeJetSprites { day: HTMLCanvasElement; dusk: HTMLCanvasElement }
const jetKeys = new Map<number, { day: string; dusk: string }>();
/**
 * Every jet has its own tail code, so only the finished sprites are cached per code: the airframe painting
 * and graded body are temporaries, and the rim (same silhouette for all) is shared by the whole wing.
 */
export function strikeJetSprites(code: number): StrikeJetSprites | null {
  if (typeof document === 'undefined') return null;
  let keys = jetKeys.get(code);
  if (!keys) jetKeys.set(code, keys = { day: `fjet:${code}:day`, dusk: `fjet:${code}:dusk` });
  const day = puffCache.get(keys.day), dusk = puffCache.get(keys.dusk);
  if (day && dusk) return { day, dusk };
  const src = paintSrc(FJET_W, FJET_H, x => paintStrikeJet(x, FJET_STRIPE[code % FJET_STRIPE.length]!, String(code)));
  const [body, x] = layerCanvas(src);
  if (x) { x.filter = 'contrast(1.06) saturate(1.05)'; x.drawImage(src.img, -FJET_W / 2, -FJET_H / 2, FJET_W, FJET_H); }
  const rim = (key: string, color: string) => {
    let c = puffCache.get(key);
    if (!c) puffCache.set(key, c = buildRim(src, color));
    return c;
  };
  const made = { day: composeLayers(src, rim('fjet:rim:day', '#6FE6F5'), body, false), dusk: composeLayers(src, rim('fjet:rim:dusk', '#B4F5FF'), body, true) };
  puffCache.set(keys.day, made.day); puffCache.set(keys.dusk, made.dusk);
  return made;
}
