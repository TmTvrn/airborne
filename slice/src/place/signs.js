// Tiny signs, painted by tiny hands. All words live on one sheet, each board shows one cell of it.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRandom } from '../core/math.js';

// Two lines are split by a slash. `nose` is a drawing: you, crossed out.
const WORDS = ['nose', 'NO', 'SHOO', 'GO HOME', 'OUT', 'BOO', 'RUDE', 'HA!', '10', '10', '9½', '0', 'DAVE?!', 'GIVE HIM/BACK', 'OOOH', 'POST!',
  'MUM?', 'AGAIN?', 'FINE.', 'SIGH', 'BYE!', 'TA-TA', 'BACK/SOON', 'DO NOT/SIT', 'HOLD ON', 'WIND!', 'PUT IT/BACK', 'YES!', '1', '2', 'ENCORE', 'CAKE?',
  'WOW', 'BIG!', 'OUCH', 'MY LEAF!', 'RUN!', 'SHHH', 'HOW DARE/YOU', 'GOLD!', 'HELLO!', 'LIGHTS?', 'BLESS/YOU', 'BOING'];
const COLS = 4, ROWS = 11;
export const cell = (word) => WORDS.indexOf(word);

function sheet() {
  if (typeof document === 'undefined') return null;
  const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 1408 }), c = canvas.getContext('2d'), rnd = makeRandom(12), w = canvas.width / COLS, h = canvas.height / ROWS;
  WORDS.forEach((word, i) => {
    const x = (i % COLS) * w, y = Math.floor(i / COLS) * h;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.fillStyle = ['#cdb6df', '#d9bfd6', '#bdb4dc'][i % 3]; c.fillRect(x, y, w, h);
    for (let k = 0; k < 16; k++) { c.strokeStyle = '#7b5a9226'; c.lineWidth = rnd(1, 4); c.beginPath(); c.moveTo(x, y + rnd(h)); c.lineTo(x + w, y + rnd(h)); c.stroke(); }
    c.strokeStyle = '#5b3472'; c.lineWidth = 9; c.strokeRect(x + 4, y + 4, w - 8, h - 8);
    c.translate(x + w / 2, y + h / 2); c.rotate(rnd(-0.07, 0.07)); c.fillStyle = c.strokeStyle = '#2f1244';
    if (word === 'nose') {
      c.lineCap = 'round'; c.lineWidth = 26; c.beginPath(); c.moveTo(-46, 6); c.quadraticCurveTo(10, -34, 56, 28); c.stroke();
      c.beginPath(); c.arc(-52, 2, 30, 0, 7); c.fill(); c.fillStyle = '#cdb6df'; c.beginPath(); c.arc(-46, -8, 8, 0, 7); c.fill();
      c.lineWidth = 12; c.strokeStyle = '#8a3f86'; c.beginPath(); c.moveTo(-88, 44); c.lineTo(88, -44); c.stroke();
    } else {
      const lines = word.split('/'), size = Math.min(lines.length > 1 ? 54 : 92, 330 / Math.max(...lines.map((l) => l.length)) * 1.15);
      c.font = `900 ${size}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      lines.forEach((l, k) => c.fillText(l, 0, (k - (lines.length - 1) / 2) * size * 0.95 + size * 0.06, w - 34));
    }
    c.restore();
  });
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
  return map;
}

/** `count` boards. The holder sits at the lower end of the stick. */
export function makeSigns(scene, count) {
  const board = new T.PlaneGeometry(2, 1, 1, 1).translate(0, 1.75, 0), stick = new T.PlaneGeometry(0.1, 1.5).translate(0, 0.7, -0.02), dark = stick.attributes.uv;
  for (let i = 0; i < 4; i++) dark.setXY(i, 0.008, 0.01); // a corner of the sheet is frame colored
  const geometry = mergeGeometries([board, stick]), cells = new T.InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute('cell', cells);
  const material = new T.MeshLambertMaterial({ map: sheet(), side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float cell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = (uv + vec2(mod(cell, ${COLS}.), ${ROWS - 1}. - floor(cell / ${COLS}.))) / vec2(${COLS}., ${ROWS}.);\n#endif`);
  };
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.name = 'Signs'; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(mesh);
  return { mesh, write(i, word) { cells.setX(i, Math.max(0, cell(word))); cells.needsUpdate = true; } };
}
