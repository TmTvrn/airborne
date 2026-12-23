// The queue of tumbling debris pieces waiting to be drawn (structure of arrays, no allocation).
import { groundAt } from '../../config.js';

export const enum Chunk { Shard = 0, Panel = 1, Blade = 2, Track = 3, Wheel = 4, Clod = 5, Turret = 6 }
export const SHARD_MAX = 160;
export const shX = new Float32Array(SHARD_MAX), shY = new Float32Array(SHARD_MAX), shVX = new Float32Array(SHARD_MAX), shVY = new Float32Array(SHARD_MAX);
export const shS = new Float32Array(SHARD_MAX), shR = new Float32Array(SHARD_MAX), shHot = new Uint8Array(SHARD_MAX), shC = new Uint8Array(SHARD_MAX), shK = new Uint8Array(SHARD_MAX);
export let shardCount = 0;
export function clearShards() { shardCount = 0; }
/** cls: a debris class (SHARD_BODY). shape: a Chunk. */
export function pushShard(x: number, y: number, vx: number, vy: number, s: number, rot: number, hot: boolean, cls: number, shape: Chunk = Chunk.Shard) {
  if (shardCount >= SHARD_MAX || s < 0.4) return;
  // A piece never lies below the ground line (in the dirt band): it rests on the surface.
  const gy = groundAt(x) - s * 0.4;
  if (y > gy) y = gy;
  shX[shardCount] = x; shY[shardCount] = y; shVX[shardCount] = vx; shVY[shardCount] = vy; shS[shardCount] = s; shR[shardCount] = rot; shHot[shardCount] = hot ? 1 : 0;
  shC[shardCount] = cls; shK[shardCount] = cls === 2 ? Chunk.Clod : shape; shardCount++;
}
