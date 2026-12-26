// Windows and macOS want one drawing in a wrapper of their own. Both wrappers may simply hold a PNG.
const sizeOf = (png) => [png.readUInt32BE(16), png.readUInt32BE(20)];

/** @param {Buffer} png a square picture of 256 pixels. Windows makes the small ones from it */
export function ico(png) {
  const [w, h] = sizeOf(png);
  if (w !== 256 || h !== 256) throw new Error(`icon.png has to be 256 x 256, not ${w} x ${h}`);
  const head = Buffer.alloc(22);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); // an icon, one picture. Width and height 0 mean 256
  head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
  return Buffer.concat([head, png]);
}
/** 'ic08' is a PNG of 256 pixels. */
export function icns(png) {
  const head = Buffer.alloc(16);
  head.write('icns', 0); head.writeUInt32BE(png.length + 16, 4); head.write('ic08', 8); head.writeUInt32BE(png.length + 8, 12);
  return Buffer.concat([head, png]);
}
