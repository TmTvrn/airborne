import { W } from '../config.js';

/** Stereo position of a battlefield x; off-field sounds stay just short of hard left/right. */
export const panFor = (x: number | undefined) => x === undefined ? 0 : Math.max(-0.9, Math.min(0.9, (x / W) * 2 - 1));
