// What a kind is, also for kinds nobody has told us about yet. Bodies, effects and
// sounds ask here, so a new name in the rules never stops the picture.
import { KIND } from '../core/config.js';
const stranger = { name: 'Somebody', color: '#cdb9dc', hp: 1, size: 2 };
export const about = (kind) => KIND[kind] ?? stranger;
