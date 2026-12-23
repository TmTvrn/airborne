// Device-pixel geometry of the frame, for layers baked at native resolution and blitted 1:1.
import { H, W } from '../../config.js';

// Measured (Round 4, headless CPU raster at 1402x876): a scaled, filtered full-canvas draw costs
// 3-8 ms (the 1920x1200 plate downscaled, twice while dusk crossfades), a 'saturation' composite
// ~3 ms and a full-canvas gradient ~1 ms, while a 1:1 blit of a device-resolution canvas at an
// integer offset is nearly free. So the plate and every static world grade (dusk mute + sky
// multiply, relief wash, world vignette) are baked per quantised (dusk, relief) level into
// device-resolution canvases (with a bleed margin for the camera shake) and blitted pixel-aligned;
// the two neighbouring levels crossfade, so dusk still falls continuously.
export const PLATE_PAD = 16;

export interface DevGeom { sx: number; sy: number; dw: number; dh: number; px: number; py: number; ox: number; oy: number; }

/** Device geometry of the current (scale + translate) transform, or null if it is rotated/skewed. */
export function devGeom(ctx: CanvasRenderingContext2D): DevGeom | null {
  const t = ctx.getTransform();
  if (Math.abs(t.b) > 1e-6 || Math.abs(t.c) > 1e-6 || t.a <= 0 || t.d <= 0) return null;
  return { sx: t.a, sy: t.d, dw: Math.round(W * t.a), dh: Math.round(H * t.d), px: Math.ceil(PLATE_PAD * t.a), py: Math.ceil(PLATE_PAD * t.d), ox: Math.round(t.e), oy: Math.round(t.f) };
}
