// Outlines and colours of the debris pieces, in units of the piece size.

export type Poly = ReadonlyArray<readonly [number, number]>;
// Outlines in units of the piece size; the light edge runs from point EDGE[shape][0] to [1].
export const SHAPES: ReadonlyArray<ReadonlyArray<Poly>> = [
  [[[1.25, 0.15], [0.35, 0.72], [-0.95, 0.5], [-0.8, -0.42], [0.45, -0.78]], [[1.1, -0.3], [0.7, 0.55], [-0.6, 0.78], [-1.15, -0.05], [-0.2, -0.62]]],
  [[[1.55, -0.62], [1.45, 0.48], [0.05, 0.72], [-1.5, 0.52], [-1.6, -0.48], [0.02, -0.28]], [[1.4, -0.4], [1.6, 0.35], [-0.2, 0.62], [-1.45, 0.66], [-1.3, -0.55], [0.1, -0.7]]],
  [[[2.3, -0.12], [2.1, 0.22], [-2.05, 0.3], [-2.3, -0.04], [-1.95, -0.22], [1.95, -0.3]], [[2.0, 0.05], [1.7, 0.3], [-1.6, 0.18], [-2.2, 0.32], [-2.3, -0.1], [1.8, -0.24]]],
];
export const EDGE: ReadonlyArray<readonly [number, number]> = [[4, 0], [4, 5], [4, 5]];
export const CLOD_PTS: Poly = [[0.95, 0.1], [0.2, 0.85], [-0.85, 0.45], [-0.7, -0.6], [0.5, -0.75]];
/** Tank turret (barrel along +u): sloped cast body, then the gun tube and muzzle brake. */
export const TURRET_PTS: Poly = [[-1.35, 0.42], [0.95, 0.42], [1.22, 0.05], [1.0, -0.4], [0.3, -0.62], [-0.85, -0.6], [-1.42, -0.15]];
export const BARREL_PTS: Poly = [[0.9, -0.13], [2.85, -0.11], [2.85, -0.19], [3.15, -0.19], [3.15, 0.15], [2.85, 0.15], [2.85, 0.08], [0.9, 0.1]];
/** Debris classes: 0 charcoal, 1 rust, 2 sand, 3 scorched olive drab (armour), 4 gun steel (armour), 5 burnt tan airframe skin. */
export const SHARD_BODY = ['#2E2926', '#6A3C26', '#B89064', '#46443A', '#3B3E40', '#6E5440'] as const;
/** Painted outer face of a skin panel per wreck class (the back of a panel shows the dark body colour): never a bright green. */
export const PANEL_FACE = ['#56504A', '#764A32', '#C8A070', '#5A5746', '#5E6466', '#725943'] as const;
export const OUTLINE = '#120D0A';
export function polyInto(p: Path2D, pts: Poly, x: number, y: number, c: number, sn: number, sx = 1) {
  for (let j = 0; j < pts.length; j++) {
    const u = pts[j]![0] * sx, v = pts[j]![1], px = x + u * c - v * sn, py = y + u * sn + v * c;
    if (j) p.lineTo(px, py); else p.moveTo(px, py);
  }
  p.closePath();
}
