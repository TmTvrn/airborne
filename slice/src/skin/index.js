// UV grain runs along V. Use skin('wool', tint) for a shared material.
// Clone before changing a setting. Do not dispose the shared material or maps with an actor.
import * as T from 'three';
import { clamp, ease, makeRandom, mix, PI, cos, sin, abs } from '../core/math.js';

const size = 256, sheets = new Map(), paints = new Map();
const rnd = makeRandom(187), table = Float32Array.from({ length: size * size }, () => rnd(-1, 1));
const wave = t => cos(2 * PI * t);
// Tileable fields. Different octaves let rubbed edges stay visible when grain mips away.
function noise(u, v, nx, ny = nx) {
  const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y);
  const a = ease(x - i), b = ease(y - j);
  const sample = (p, q) => table[((p + nx) % nx) + size * ((q + ny) % ny)];
  return mix(mix(sample(i,j), sample(i+1,j), a), mix(sample(i,j+1), sample(i+1,j+1), a), b);
}

// [dyed value, relief, roughness]. Raised ridges polish first, hollows keep dust.
const recipes = {
  wool(u, v, dye, fuzz) {
    const bend = noise(u, v, 6) * .048 + noise(u, v, 20) * .012;
    const yarn = noise(u + bend, v, 57, 12);
    const tufts = noise(u + bend, v, 136, 26);
    const h = .27 * tufts + .21 * yarn + .18 * fuzz;
    return [.91 + .11 * dye + h * .28, .5 + h, .94 - .1 * h];
  },
  leaf(u, v, dye, fuzz) {
    const x = abs(u - .5 - .01 * sin(v * PI * 4)), rib = clamp(1 - x * 38);
    const side = v - .75 * x + .3 * x * x + .006 * dye;
    const vein = clamp(5 * wave(side * 9) - 4) * (1 - 1.8 * x);
    const h = .53 * rib + .16 * vein + .04 * wave(47 * side) + .05 * fuzz;
    return [.84 + h * .5 + .08 * dye + .08 * fuzz, .27 + h, .69 - .33 * h];
  },
  twig(u, v, dye, fuzz) {
    const x = u + .04 * noise(u, v, 5, 3) + .003 * dye;
    const bark = noise(x, v, 38, 5), split = clamp(-bark * 3 - 1.5);
    const h = .27 * bark - .15 * split + .12 * noise(x, v, 108, 14) + .07 * fuzz;
    return [.87 + h * .43 + dye * .08, .55 + h, .79 - h * .38];
  },
};

export const surfaces = Object.keys(recipes);
function bake(kind) {
  const albedo = new Uint8ClampedArray(4 * size * size), relief = new Uint8ClampedArray(albedo.length);
  const recipe = recipes[kind];
  for (let i = 0; i < size * size; i++) {
    const u = (i % size) / size, v = Math.floor(i / size) / size;
    const [value, height, roughness] = recipe(u, v, noise(u, v, 9), table[i]);
    const p = i * 4;
    albedo[p] = albedo[p+1] = albedo[p+2] = 255 * value;
    relief[p] = 255 * height;
    relief[p+1] = 255 * roughness;
    albedo[p+3] = relief[p+3] = 255;
  }
  function tile(data, space) {
    const t = new T.DataTexture(new Uint8Array(data.buffer), size, size);
    t.colorSpace = space;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  }
  const map = tile(albedo, T.SRGBColorSpace), bumpMap = tile(relief, T.NoColorSpace);
  return { map, bumpMap, roughnessMap: bumpMap, roughness: 1, bumpScale: .035 };
}

export function skin(kind, tint = 0xffffff) {
  if (!surfaces.includes(kind)) throw new RangeError('Unknown surface ' + kind);
  const color = new T.Color(tint), key = kind + ':' + color.getHexString();
  if (!sheets.has(kind)) sheets.set(kind, bake(kind));
  if (!paints.has(key)) {
    const material = new T.MeshStandardMaterial({ ...sheets.get(kind), color });
    material.name = key;
    paints.set(key, material);
  }
  return paints.get(key);
}
