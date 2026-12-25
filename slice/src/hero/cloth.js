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
      c.fillStyle = c === height ? '#858585' : tile === PLAIN ? 'white' : '#e4dcd0';
      c.fillRect(0, 0, size, size);
    }
    if (tile === COAT) {
      const colors = ['#a34b31', '#7f3543', '#cf8b42', '#396270', '#d09862', '#e0a554'];
      both.forEach((c) => c.scale(0.5, 0.5));
      for (let j = 0; j < 8; j++) {
        const y = j * 128,
          start = j % 2 ? -85 : 0;
        for (let x = start; x < 1024; x += 171) {
          dye.fillStyle = colors[Math.floor(rnd(6))];
          dye.fillRect(x, y, 171, 128);
          seam(x, y, x, y + 128, 17);
          if (x > 0 && x < 876 && rnd() < 0.36) roundel(x + 82, y + 64, 49);
        }
        seam(0, y, 1024, y, 18);
      }
    }
    if (tile === COAT) both.forEach((c) => c.scale(2, 2));
    if (tile === EAR) {
      roundel(129, 302, 69);
      roundel(384, 302, 69);
      for (let x = 0; x <= 512; x += 256) seam(x, 10, x, 500, 22);
    }
    if (tile === LEAF || tile === PETAL) {
      for (const x of [128, 384]) {
        for (let j = 0; j < 72; j++) {
          for (const sign of [-1, 1]) {
            const y = 500 - j * 7;
            thread(x, y, x + sign * 125, y - rnd(48, 130), rnd(2, 9), '#6e351029', '#6a6a6a80');
          }
        }
        thread(x, 0, x, 512, 11, '#6f39245f', '#606060');
        thread(x - 3, 0, x - 3, 512, 6, '#fff4cfb0', '#b8b8b8');
      }
      if (tile === LEAF) {
        seam(36, 40, 36, 475);
        seam(220, 40, 220, 475);
        seam(292, 40, 292, 475);
        seam(476, 40, 476, 475);
      }
    }
    if (tile === HIDE) {
      seam(0, 230, 512, 231, 19);
      seam(10, 230, 10, 512);
      seam(271, 0, 271, 230);
    }
    if (tile !== PLAIN) {
      // Pigment puddles and short combed strands from the same seed.
      for (let i = 0; i < 200; i++) {
        const x = rnd(512),
          y = rnd(512),
          r = rnd(10, 50);
        const g = dye.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, '#47121122');
        g.addColorStop(1, '#47121100');
        dye.fillStyle = g;
        dye.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      for (let i = 0; i < 9600; i++) {
        const x = rnd(512),
          y = rnd(512),
          dark = rnd() < 0.44;
        thread(x, y, x + rnd(-6, 6), y + rnd(3, 19), rnd(0.5, 2), dark ? '#260e1426' : '#fff0cc36', dark ? '#22222270' : '#ffffff70');
      }
    }
    both.forEach((c) => c.restore());
  }
  const map = new T.CanvasTexture(dye.canvas),
    bumpMap = new T.CanvasTexture(height.canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = bumpMap.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, bumpMap, bumpScale: 0.095, vertexColors: true, roughness: 0.85 });
}

export function makeCloth() {
  return typeof document === 'undefined' ? new T.MeshStandardMaterial({ vertexColors: true }) : tailor();
}
