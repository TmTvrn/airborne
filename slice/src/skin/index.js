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
    // Worn, bent tufts. Darken the seam beneath each tuft and let the
    // rubbed tips pick up a tighter streak of the key light.
    const stem = u + .027 * noise(u,v,7) + .005 * dye;
    const tuft = noise(stem, v, 91, 32);
    const h = pad + .74 * pile + .17 * tuft, dirt = clamp(-pad * 4);
    return [.925 + .26 * h + .053 * dye - .09 * dirt, .5 + h, .86 - .26 * h];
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
// Keep the scale of the relief specific to the substrate. A polished coat of
// wax and the deep notches in bark should catch very different highlights.
const reliefScale = { wool: 1.42, leaf: 1.32, twig: 2.1, moss: 2.25, feather: 1.1,
  wicker: 1.48, leather: 1.12, hide: 1.15, resin: .56, wax: .85 };

function bake(kind) {
  const albedo = new Uint8ClampedArray(4 * size * size);
  const finish = new Uint8ClampedArray(albedo.length);
  const normal = new Uint8ClampedArray(albedo.length);
  const heights = new Float32Array(size * size);
  const recipe = recipes[kind], scale = reliefScale[kind];
  for (let i = 0; i < size * size; i++) {
    const u = (i % size) / size, v = Math.floor(i / size) / size;
    const [value, height, roughness] = recipe(u, v, noise(u, v, 9), table[i]);
    const p = i * 4;
    albedo[p] = albedo[p+1] = albedo[p+2] = 255 * value;
    heights[i] = height;
    finish[p+1] = 255 * roughness;
    albedo[p+3] = finish[p+3] = normal[p+3] = 255;
  }
  // Derivatives wrap across the tile. Broad slopes keep their shape after
  // mipmapping, fine ridges break up the grazing highlight. Occlusion belongs
  // in the recess, leaving the tops clear to reflect the light.
  const heightAt = (x,y) => heights[(x & (size-1)) + (y & (size-1)) * size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = (y * size + x) * 4;
    const a = heightAt(x-1,y), b = heightAt(x+1,y), c = heightAt(x,y-1), d = heightAt(x,y+1);
    const l = heightAt(x-3,y), r = heightAt(x+3,y), t = heightAt(x,y-3), q = heightAt(x,y+3);
    const dx = scale * (.7 * (a-b) + .3 * (l-r));
    const dy = scale * (.7 * (c-d) + .3 * (t-q));
    const z = 1 / Math.sqrt(1 + dx*dx + dy*dy);
    normal[p] = 127.5 * (1 + dx*z);
    normal[p+1] = 127.5 * (1 + dy*z);
    normal[p+2] = 127.5 * (1 + z);
    const recess = clamp((a+b+c+d+l+r+t+q) / 8 - heightAt(x,y));
    finish[p] = 255 * (1 - Math.min(.57, recess * 1.45));
  }
  function tile(data, space) {
    const t = new T.DataTexture(new Uint8Array(data.buffer), size, size);
    t.colorSpace = space;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  }
  const map = tile(albedo, T.SRGBColorSpace), aoMap = tile(finish, T.NoColorSpace);
  return { map, normalMap: tile(normal, T.NoColorSpace), aoMap, roughnessMap: aoMap, roughness: 1 };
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
