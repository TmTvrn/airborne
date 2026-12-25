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
  moss(u, v, dye, fuzz) {
    const pad = noise(u, v, 19) * .25 + noise(u, v, 43) * .22;
    const pile = .21 * noise(u, v, 95) + .12 * fuzz;
    const h = pad + pile, dirt = clamp(-pad * 4);
    return [.9 + .24 * h + .1 * dye - .13 * dirt, .5 + h, .92 - .1 * pile];
  },
  feather(u, v, dye, fuzz) {
    const x = abs(u - .5), shaft = clamp(1 - x * 46);
    const line = v - .77 * x - .74 * x*x + .009 * dye;
    const split = clamp(9 * wave(13 * line) - 8) * x;
    const h = .46 * shaft + .14 * wave(53 * line) + .04 * fuzz - .33 * split;
    return [.91 + .29 * h + .05 * dye - .32 * split, .39 + h, .62 - .35 * h];
  },
  wicker(u, v, dye, fuzz) {
    const x = 10 * u + .018 * dye, y = 14 * v + .025 * dye;
    const across = (Math.floor(x) + Math.floor(y)) % 2 === 0;
    const [a,b] = across ? [y,x] : [x,y];
    const ramp = clamp((1 - wave(a)) * 8);
    const h = ramp * (.45 - .14 * wave(b) - .045 * wave(a * 6) + .06 * fuzz);
    return [.54 + .67 * h + .085 * dye, .19 + h, .85 - .44 * h];
  },
  leather(u, v, dye, fuzz) {
    const ridge = noise(u, v, 68, 49), pore = clamp(-2 * ridge - .63);
    const crease = clamp(-noise(u, v, 9, 15) * 2 - .65);
    const h = .2 * ridge - .08 * pore - .23 * crease + .075 * fuzz;
    return [.88 + .3 * h + .06 * dye, .56 + h, .57 - .36 * h];
  },
  hide(u, v, dye, fuzz) {
    // Pinched joint with stitches drawn across it, dark at each needle hole.
    const [value,base,rough] = recipes.leather(u, v, dye, fuzz);
    const x = abs(u - .5 - .007 * dye), y = 16 * (v + .075 * x);
    const seam = clamp(1 - 30 * x), lip = clamp(1 - 43 * abs(x - .027));
    const point = clamp(1 - 55 * abs(x - .059)) * clamp(1.4 * wave(y));
    const thread = clamp(3 * wave(y) - 1.9) * clamp(5.6 - x * 100);
    const edge = .07 * lip - .32 * seam - .34 * point;
    return [mix(value + edge, 1, thread), base + edge + .41 * thread, mix(rough - edge, .9, thread)];
  },
  resin(u, v, dye, fuzz) {
    const scuff = clamp(2 * noise(u, v, 152, 8) - 1.45) * clamp(dye);
    return [1 - .2 * scuff, .5 + .006 * fuzz - .08 * scuff, .13 + .49 * scuff];
  },
  wax(u, v, dye, fuzz) {
    const wax = noise(u + .018 * dye, v, 11, 3);
    const dimple = clamp(-4 * noise(u, v, 39) - 3.1);
    const h = .11 * wax - .14 * dimple + .02 * fuzz;
    return [.94 + h * .43 + dye * .045, .5 + h, .41 - .7 * h];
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
    const params = { ...sheets.get(kind), color };
    // Alpha glass allows a moving passenger behind the window in the same render pass.
    if (kind === 'resin') Object.assign(params, { transparent:true, depthWrite:false, opacity:.27 });
    const material = kind === 'wool' || kind === 'feather'
      ? new T.MeshPhysicalMaterial({ ...params, sheen:.35, sheenColor:color, sheenRoughness:.76 })
      : new T.MeshStandardMaterial(params);
    material.name = key;
    paints.set(key, material);
  }
  return paints.get(key);
}
