// A soldier's look: depth grading, uniform palette, pose and silhouette.
import { clamp } from '../../collision.js';
import type { Trooper } from '../../types.js';
import { TAU, clock } from '../common.js';
import { INK, mixHex, still } from './palette.js';

// Ground infantry stand in three depth lanes (Trooper.depth, px: negative = further back). The lanes are
// drawn spread wider than the sim's offsets (laneDepthR) and graded by depth: the far lane smaller, hazier
// and softer-edged, the near lane larger, deeper-toned and bolder-outlined, so a crowd of 10+ is countable.
// Each soldier is drawn back to front with its own ink silhouette outline and a pale rim light. Figures are
// Metal Slug proportioned: a big helmeted head, a chunky rifle. Banzai chargers bare their heads under a red
// headband with streaming tails and run bent forward, bayonet raised.
/**
 * Infantry draw scale: a ground soldier stands about 39 px tall on the middle lane (far lane ~33, near ~44;
 * the friendly crew is drawn ~30 px in bunker.ts).
 */
const TROOPER_SCALE = 1.4;
export const isAirborne = (t: Trooper) => t.state === 'parachute' || t.state === 'falling' || t.state === 'hardFall';

/** Drawn depth (px) of a ground soldier: the sim's lane offset spread wider (far lane well back, near lane forward). */
export function laneDepthR(d: number) { const c = clamp(d, -14, 10); return c < 0 ? Math.max(-20, c * 1.6) : Math.min(4.6, c * 0.92); }
/** Draw scale of a ground soldier at drawn depth `dR`. */
export const trooperScale = (dR: number) => TROOPER_SCALE * (1 + dR * 0.012);
/** Head-top height above the feet, in local (unscaled) units. */
export const HEAD_TOP = 22.4;

interface TrooperPal { main: string; shade: string; helmet: string; pack: string; rim: string; ink: string; }
// Light khaki-olive fatigues with a dark steel helmet and dark webbing: a strong light/dark value
// break inside a crisp ink outline, so a soldier never melts into the tan sand.
const TROOPER_BASE: ReadonlyArray<readonly [string, string, string, string]> = [
  ['#AEB06C', '#7D8146', '#363C24', '#4A3A28'], // rifleman
  ['#9CA25F', '#6E743E', '#354022', '#4A3A28'], // officer
  ['#2B3139', '#191D23', '#2B3139', '#202329']  // commando
];
const palCache = new Map<number, TrooperPal>();
/**
 * Uniform palette per kind, depth lane (0 back, 1 mid, 2 front), day/dusk and a per-soldier shade
 * (0 as issued, 1 sun-faded, 2 darker): the back lane hazier with a softer outline, the front lane deeper,
 * and neighbours in a crowd never share one flat colour, so every soldier stays countable.
 */
export function trooperPal(kind: number, lane: number, dusk: boolean, shade = 0): TrooperPal {
  const key = ((kind * 4 + lane) * 2 + (dusk ? 1 : 0)) * 3 + shade;
  let p = palCache.get(key);
  if (p) return p;
  const haze = dusk ? '#C48A84' : '#CDB18C';
  const sh = (c: string) => shade === 1 ? mixHex(c, '#E2D6A0', 0.14) : shade === 2 ? mixHex(c, '#1E2414', 0.16) : c;
  const f = (c: string) => { const k = sh(c); return lane === 0 ? mixHex(k, haze, 0.3) : lane === 2 ? mixHex(k, '#0C0906', 0.12) : mixHex(k, k, 0); };
  const b = TROOPER_BASE[kind]!;
  p = {
    main: f(b[0]), shade: f(b[1]), helmet: f(b[2]), pack: f(b[3]),
    rim: dusk ? (lane === 0 ? 'rgba(255,226,166,0.6)' : 'rgba(255,230,170,0.96)') : (lane === 0 ? 'rgba(255,242,214,0.55)' : 'rgba(255,244,218,0.92)'),
    ink: lane === 0 ? mixHex(INK, haze, 0.3) : INK
  };
  palCache.set(key, p);
  return p;
}

/** Pose shared by the silhouette passes and the detail pass (reused object, no per-frame allocation). */
interface Pose { lx1: number; lx2: number; arms: number[]; rifle: number[] | null; c4: boolean; bare: boolean; }
const POSE: Pose = { lx1: 0, lx2: 0, arms: [], rifle: null, c4: false, bare: false };
const RIFLE = [0, 0, 0, 0, 0, 0];
// head (face) and helmet geometry, local units: a big Metal Slug head
export const HEAD_X = -0.5, HEAD_Y = -7.7, HEAD_R = 3;
export const HELM_Y = -8.9, HELM_R = 4.5;

export function trooperPose(t: Trooper, air: boolean, charging: boolean, banzai: boolean): Pose {
  const P = POSE; P.arms.length = 0; P.rifle = null; P.c4 = false; P.bare = banzai && !air;
  const run = t.state === 'walking' || charging;
  const stride = run ? Math.sin(t.phase * (t.state === 'walking' ? 13 : 19)) : 0;
  const flail = t.state === 'hardFall' ? Math.sin(t.phase * 30) * 0.9 : 0;
  const reach = charging ? 4.6 : 3.6;
  P.lx1 = -stride * reach + flail * 3; P.lx2 = stride * reach - flail * 3;
  if (t.state === 'hardFall') P.arms.push(-2, -4, -6.2, -6 + flail * 4, 2, -4, 6.2, -6 - flail * 4);
  else if (air) P.arms.push(-2, -4.2, -4.8, -9.6, 2, -4.2, 4.8, -9.6);
  else if (t.commando && t.state === 'ledge') { P.c4 = true; P.arms.push(-0.5, -3.4, -5.2, -2.2); }
  else if (charging && banzai) {
    // banzai charge: rifle thrust high and forward, bayonet up, both fists on it
    RIFLE[0] = -1.4; RIFLE[1] = -1.2; RIFLE[2] = -4.2; RIFLE[3] = -5; RIFLE[4] = -9.6; RIFLE[5] = -12.4;
    P.rifle = RIFLE;
    P.arms.push(-0.5, -3.4, -4.9, -5.9, 1.2, -3.2, -2.1, -2);
  } else {
    // rifle: raised forward-up when charging, shaken overhead in the windup
    const raise = t.state === 'windup' ? (still() ? -3 : Math.sin(clock * 16 + t.id) * 1.8 - 3.6) : 0;
    RIFLE[0] = 1.4; RIFLE[1] = -0.6 + raise * 0.5;
    RIFLE[2] = charging ? -3.2 : -3.8; RIFLE[3] = charging ? -5.2 : -2.4 + raise * 0.9;
    RIFLE[4] = charging ? -9.2 : -11.6; RIFLE[5] = charging ? -11.2 : -4.6 + raise * 1.6;
    P.rifle = RIFLE;
    P.arms.push(-0.5, -3.4, charging ? -4.4 : -5.4, charging ? -6.4 : -2.2 + raise);
  }
  return P;
}

/** The soldier's outer silhouette, grown by `grow` (local units), filled flat: used for the rim light and the ink outline. */
export function trooperSil(ctx: CanvasRenderingContext2D, P: Pose, col: string, grow: number) {
  ctx.fillStyle = col; ctx.strokeStyle = col;
  ctx.beginPath();
  ctx.roundRect(-3.1, -5.6, 6.2, 8.2, 1.8);
  ctx.roundRect(1.8, -5.2, 3.8, 6.4, 1.2);
  ctx.moveTo(HEAD_X + HEAD_R, HEAD_Y); ctx.arc(HEAD_X, HEAD_Y, HEAD_R, 0, TAU);
  if (P.bare) { ctx.moveTo(HEAD_X + HEAD_R + 0.3, HEAD_Y - 0.6); ctx.arc(HEAD_X, HEAD_Y - 0.6, HEAD_R + 0.3, 0, Math.PI, true); ctx.closePath(); }
  else { ctx.moveTo(HELM_R, HELM_Y); ctx.arc(0, HELM_Y, HELM_R, 0, Math.PI, true); ctx.closePath(); }
  if (P.c4) ctx.rect(-8.2, -3.8, 5.2, 4.2);
  ctx.moveTo(P.lx1 + 1.6, 8.8); ctx.ellipse(P.lx1 - 0.8, 8.8, 2.5, 1.5, 0, 0, TAU);
  ctx.moveTo(P.lx2 + 1.6, 8.8); ctx.ellipse(P.lx2 - 0.8, 8.8, 2.5, 1.5, 0, 0, TAU);
  ctx.fill(); ctx.lineWidth = grow * 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.8, 1.8); ctx.lineTo(P.lx1, 8.2); ctx.moveTo(0.8, 1.8); ctx.lineTo(P.lx2, 8.2);
  ctx.lineWidth = 2.6 + grow * 2; ctx.stroke();
  ctx.beginPath();
  const A = P.arms;
  for (let i = 0; i + 3 < A.length; i += 4) { ctx.moveTo(A[i]!, A[i + 1]!); ctx.lineTo(A[i + 2]!, A[i + 3]!); }
  ctx.lineWidth = 1.9 + grow * 2; ctx.stroke();
  if (P.rifle) { ctx.beginPath(); ctx.moveTo(P.rifle[0]!, P.rifle[1]!); ctx.lineTo(P.rifle[4]!, P.rifle[5]!); ctx.lineWidth = 2.3 + grow * 2; ctx.stroke(); }
}
