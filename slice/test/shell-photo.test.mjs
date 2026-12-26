// Photographs: the frames fit every window, and the album of the desktop shell takes pictures and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeAlbum } from '../desktop/album.js';
import { FRAMES } from '../src/ui/frames.js';

test('every frame leaves a picture inside every window', () => {
  for (const [id, f] of Object.entries(FRAMES)) for (const [w, h] of [[1600, 900], [1280, 800], [3440, 1440], [960, 540]]) {
    const { out, hole } = f.window(w, h);
    assert.ok(out.x >= 0 && out.y >= 0 && out.x + out.w <= w && out.y + out.h <= h, `${id} at ${w}`);
    assert.ok(hole.x >= out.x && hole.y >= out.y && hole.x + hole.w <= out.x + out.w && hole.y + hole.h <= out.y + out.h, `${id} at ${w}`);
    assert.ok(hole.w * hole.h > out.w * out.h * 0.55, `${id} is mostly frame`);
  }
});
test('the album keeps pictures under names of its own and refuses the rest', () => {
  const folder = mkdtempSync(join(tmpdir(), 'album-'));
  try {
    const album = makeAlbum(join(folder, 'Airborne'), () => new Date(2026, 0, 2, 3, 4, 5)), png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7]);
    assert.equal(album.add(png), 'Airborne 2026-01-02 03.04.05.png'); assert.equal(album.add(png), 'Airborne 2026-01-02 03.04.05 (2).png');
    assert.equal(readFileSync(join(folder, 'Airborne', 'Airborne 2026-01-02 03.04.05.png')).length, 9);
    for (const bad of [Uint8Array.from([1, 2, 3]), 'text', null, { length: 9 }]) assert.equal(album.add(bad), null);
    assert.equal(readdirSync(join(folder, 'Airborne')).length, 2);
  } finally { rmSync(folder, { recursive: true }); }
});
