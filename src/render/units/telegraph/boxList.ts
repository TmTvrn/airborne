// A reusable list of axis-aligned boxes (flat numbers, so filling it every frame allocates nothing).
export class BoxList {
  private readonly v: number[] = [];
  clear() { this.v.length = 0; }
  add(x0: number, y0: number, x1: number, y1: number) { this.v.push(x0, y0, x1, y1); }
  overlaps(x0: number, y0: number, x1: number, y1: number) {
    const v = this.v;
    for (let i = 0; i < v.length; i += 4) if (x0 < v[i + 2]! && x1 > v[i]! && y0 < v[i + 3]! && y1 > v[i + 1]!) return true;
    return false;
  }
}
