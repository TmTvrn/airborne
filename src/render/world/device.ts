// Device-pixel geometry of the frame, for layers baked at native resolution and blitted 1:1.
import { H, W } from '../../config.js';

/** Logical px of bleed around baked full-frame layers, so the camera shake never reveals an edge. */
export const PLATE_PAD = 16;
export interface DevGeom { sx: number; sy: number; dw: number; dh: number; px: number; py: number; ox: number; oy: number; }

/** Geometry of the current transform, which is only ever a scale plus the shake translation. */
export function devGeom(ctx: CanvasRenderingContext2D): DevGeom {
  const t = ctx.getTransform();
  return { sx: t.a, sy: t.d, dw: Math.round(W * t.a), dh: Math.round(H * t.d), px: Math.ceil(PLATE_PAD * t.a), py: Math.ceil(PLATE_PAD * t.d), ox: Math.round(t.e), oy: Math.round(t.f) };
}
