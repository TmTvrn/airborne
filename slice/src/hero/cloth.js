// The puppet has its own cutting pattern. All six pieces share one dye and
// relief atlas. Long fibers run down a panel, scuffs and holes follow the seams.
import * as T from 'three';
import { makeRandom, cos, sin, PI } from '../core/math.js';
export const LEAF = 0,
  COAT = 1,
  HIDE = 2,
  EAR = 3,
  PETAL = 4,
  PLAIN = 5;
const size = 512;

function tailor() {
  const rnd = makeRandom(421);
  const sheet = () => {
    const c = document.createElement('canvas');
    c.width = size * 3;
    c.height = size * 2;
    return c.getContext('2d', { willReadFrequently: true });
  };
  const dye = sheet(),
    height = sheet();
  const both = [dye, height];
  function thread(x, y, u, v, width, color, relief) {
    for (const c of both) {
      c.lineWidth = width;
      c.strokeStyle = c === dye ? color : relief;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.stroke();
    }
  }
  function seam(x, y, u, v, step = 24) {
    const l = Math.hypot(u - x, v - y),
      dx = (u - x) / l,
      dy = (v - y) / l;
    thread(x, y, u, v, 18, '#47170055', '#686868');
    thread(x, y, u, v, 5, '#382021', '#383838');
    for (let i = step * 0.5; i < l; i += step + rnd(-2, 2)) {
      const a = x + dx * i,
        b = y + dy * i,
        h = rnd(9, 15),
        t = rnd(-4, 5);
      const X = a + dy * h,
        Y = b - dx * h,
        U = a - dy * h + dx * t,
        V = b + dx * h + dy * t;
      thread(X, Y, U, V, 9, '#502329', '#474747');
      thread(X + 1, Y - 1, U + 1, V - 1, 6, '#dea765', '#dbdbdb');
      thread(X + 1, Y - 3, U + 1, V - 3, 1.6, '#ffe8be', '#f7f7f7');
    }
  }
  function roundel(x, y, r) {
    for (const [f, color, level] of [
      [1, '#45312d', 64],
      [0.95, '#315861', 155],
      [0.68, '#ddaa69', 144],
      [0.36, '#77362a', 168],
      [0.15, '#ba7042', 190],
    ]) {
      for (const c of both) {
        c.fillStyle = c === dye ? color : 'rgb(' + [level, level, level] + ')';
        c.beginPath();
        c.arc(x, y, r * f, 0, 2 * PI);
        c.fill();
      }
    }
    for (let i = 0; i < 24; i++) {
      const a = (i * PI) / 12;
      const d = i % 2 ? 0.79 : 0.42;
      thread(x + cos(a) * r * d, y + sin(a) * r * d, x + cos(a) * r, y + sin(a) * r, 5, '#f7b969', '#e9e9e9');
    }
  }
  for (let tile = 0; tile < 6; tile++) {
    for (const c of both) {
      c.save();
      c.translate((tile % 3) * size, Math.floor(tile / 3) * size);
      c.beginPath();
      c.rect(0, 0, size, size);
      c.clip();
      c.lineCap = 'round';
      c.fillStyle = c === height ? '#858585' : tile === PLAIN ? 'white' : '#f2e9dc';
      c.fillRect(0, 0, size, size);
    }
    if (tile === COAT) {
      const colors = ['#bd562d', '#883c4e', '#e19029', '#487787', '#cd9055', '#e0a554'];
      both.forEach((c) => c.scale(0.5, 0.5));
      for (let j = 0; j < 5; j++) {
        const y = j * 205,
          start = j % 2 ? -128 : 0;
        for (let x = start; x < 1024; x += 256) {
          dye.fillStyle = colors[Math.floor(rnd(6))];
          dye.fillRect(x, y, 256, 205);
          seam(x, y, x, y + 205, 28);
          if (x > 0 && x < 876 && rnd() < 0.36) roundel(x + 124, y + 97, 76);
        }
        seam(0, y, 1024, y, 31);
      }
    }
    if (tile === COAT) {
      // The right shoulder bears the same repaired rosette as the ears.
      roundel(96, 517, 75);
      both.forEach((c) => c.scale(2, 2));
    }
    if (tile === EAR) {
      roundel(256, 185, 70);
      for (const x of [145, 365]) seam(x, 10, x, 495, 33);
    }
    if (tile === LEAF || tile === PETAL) {
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 14; j++) {
          const y = 540 - j * 39;
          thread(256, y, 256 + sign * 129, y - rnd(66, 116), rnd(2, 6), '#6e35102b', '#505050a0');
        }
      }
      thread(256, 0, 256, 512, 9, '#6f392443', '#696969');
      thread(253, 0, 253, 512, 4, '#ffe3b788', '#b8b8b8');
    }
    if (tile === HIDE) {
      seam(0, 327, 512, 327, 25);
      seam(0, 11, 0, 327);
      seam(261, 327, 261, 512);
    }
    if (tile !== PLAIN) {
      // Pigment puddles and short combed strands from the same seed.
      for (let i = 0; i < 200; i++) {
        const x = rnd(512),
          y = rnd(512),
          r = rnd(10, 50);
        const g = dye.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, '#47121131');
        g.addColorStop(1, '#47121100');
        dye.fillStyle = g;
        dye.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      // Clumps of combed wool. Short crosses collect on the larger fibres.
      for (let i = 0; i < 3200; i++) {
        const x = rnd(512), y = rnd(512);
        const step = tile === COAT || tile === HIDE ? 0.47 : 0.84;
        const lean = rnd(-8, 8) + 6 * sin(x * 0.052 + y * 0.032);
        const dark = rnd() < 0.48;
        thread(x, y, x + lean * step, y + rnd(7, 30) * step, rnd(2, 5) * step,
          dark ? '#41130a29' : '#fff6de49', dark ? '#28282888' : '#f8f8f888');
        for (let h = 0; h < 3; h++) {
          const a = x + rnd(-4, 4), b = y + rnd(-6, 6);
          thread(a, b, a + (lean + rnd(-7, 7)) * step, b + rnd(4, 21) * step, rnd(0.6, 1.9) * step,
            dark ? '#260e1427' : '#fff0cc47', dark ? '#22222293' : '#ffffffaf');
        }
      }
    }
    both.forEach((c) => c.restore());
  }
  // Pack roughness beside the height. Smooth the waxed stitches where
  // fingers have rubbed the proudest part of the yarn.
  const relief = height.getImageData(0, 0, size * 3, size * 2);
  for (let i = 0; i < relief.data.length; i += 4) {
    const h = relief.data[i];
    relief.data[i + 1] = 224 - Math.max(0, h - 132) * 0.76;
  }
  height.putImageData(relief, 0, 0);
  const map = new T.CanvasTexture(dye.canvas),
    bumpMap = new T.CanvasTexture(height.canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = bumpMap.anisotropy = 4;
  return new T.MeshPhysicalMaterial({
    map, bumpMap, bumpScale: 0.82, vertexColors: true, roughnessMap: bumpMap,
    color: new T.Color(.67,.63,.62), sheen: 0.32, sheenColor: '#ffce99', sheenRoughness: 0.86,
  });
}

export function makeCloth() {
  return typeof document === 'undefined' ? new T.MeshStandardMaterial({ vertexColors: true }) : tailor();
}
