// A cardboard stage for practising. No rules and no world, only what every key looks like.
import { twos } from '../sim/world.js';
import { critters } from './critters.js';
import { tools } from './paint.js';
import { trunk } from './trunk.js';

export const theatre = '<canvas class="theatre" width="1500" height="330"></canvas>';
export const theatreStyle = `
#ui .theatre { width:100%; border-radius:.9em 1.1em 1em 1.2em; box-shadow:0 0 0 .13em #2a1526,0 0 0 .2em #b17254 }
#ui .help .menu { width:39em; gap:.95em; padding:1.5em 2.4em 1.6em!important }
#ui .help h2 { font-size:2.1em }
#ui .help .actions { display:flex; align-items:center; gap:1.4em }
`;
const GOOP = ['#fdffbe', '#b8f23c', '#6d8c1a'];

export function rehearse(canvas) {
  const back = Object.assign(document.createElement('canvas'), { width: 1500, height: 330 });
  let brush, draw, body, time = 0, last = -1, mode = '', since = 0, sag = 0, daze = 0;
  function build() {
    const b = tools(back, { seed: 5 }), { paint, dye, oval, light, rand, line, seam } = b;
    paint('M0 0H1500V330H0Z', dye(0, 0, 0, 330, '#5b2f74', '#b985b4', '#7a4478'));
    for (let i = 0; i < 26; i++) { const x = rand(1500), w = rand(10, 30); paint(`M${x - w} 330Q${x} 170 ${x - w * 1.3} 0H${x + w * 1.3}Q${x} 170 ${x + w} 330Z`, '#4a245f3a'); }
    oval(960, 110, 420, 260, light(960, 110, 420, '#ffe2ea99', '#ffe2ea00'));
    paint('M0 268Q360 238 760 262T1500 250V330H0Z', dye(0, 240, 0, 330, '#8a4a72', '#3d1b3b'), '#2a1526', 4);
    // Curtains, because it is a performance.
    for (const s of [0, 1]) b.at(s * 1500, 0, 0, 1, () => { const w = s ? -1 : 1; for (let i = 0; i < 4; i++) paint(`M${w * i * 26} 0Q${w * (i * 26 + 40)} 150 ${w * i * 20} 330H0V0Z`, dye(0, 0, w * 120, 0, '#8a2f4a', '#c4506a', '#5a1a34')); });
    for (let i = 0; i < 15; i++) paint(`M${i * 100} 0Q${i * 100 + 50} 64 ${i * 100 + 100} 0Z`, dye(0, 0, 0, 40, '#c4506a', '#6d2340'), '#3a1226', 3);
    seam('M10 6H1490', 4); b.grain(18);
    brush = tools(canvas, { live: true }); draw = critters(brush); body = trunk(brush);
  }
  function paint(t) {
    const { c, oval, light, line } = brush, tip = { x: 560, y: 150 }, u = since;
    c.drawImage(back, 0, 0);
    // The glider minds the acid, the small one minds the vacuum, the brute minds the goop.
    const drops = mode === 'acid', load = mode === 'goop' ? Math.min(1, u / 0.95) : 0, aim = mode === 'focus' ? Math.min(1, u / 0.82) : 0;
    const eaten = mode === 'suck' ? (u * 0.8) % 1.3 : 0, pull = Math.min(1, eaten), ball = mode === 'lob' ? Math.min(1, u / 0.6) : 0;
    draw('brute', 1290, 262 + sag, 0.72, { t, mad: sag ? 1 : 0.3 });
    draw('glider', 1010 + (drops ? Math.sin(t * 40) * 6 : 0), 178 + Math.sin(t * 2) * 8, 0.86, { t, mad: drops ? 1 : 0.2 });
    if (pull < 0.96) brush.at(800 + (tip.x + 30 - 800) * pull ** 2, 262 + (tip.y - 230) * pull ** 2 * 1.2, -pull * 5, 1 - pull * 0.7, () => draw('runner', 0, 0, 0.85, { t, mad: mode === 'suck' ? 1 : 0.4 }));
    if (mode === 'suck') for (let i = 0; i < 7; i++) line(`M${tip.x + 60} ${tip.y + (i - 3) * 6}Q${tip.x + 150} ${tip.y + (i - 3) * 16} ${tip.x + 270} ${tip.y + (i - 3) * 26}`, '#fff6dc88', 3, [22 + i * 3, 16]);
    if (drops) for (let i = 0; i < 9; i++) { const k = (i / 9 + t * 2.2) % 1; oval(tip.x + 40 + k * 390, tip.y - 16 - k * 26, 14, 6, light(tip.x + 36 + k * 390, tip.y - 20 - k * 26, 16, ...GOOP), '#33471a', 2); }
    const back1 = 24 * load + 20 * aim;
    body.nose({ x: -40, y: 300 }, { x: tip.x - back1, y: tip.y + (drops ? Math.sin(t * 60) * 2 : 0) }, mode === 'suck' ? 1 : drops ? 0.5 : 0, t, mode === 'suck' && pull > 0.96 ? [(eaten - 0.96) * 2.6] : []);
    if (load) oval(tip.x - back1 + 8, tip.y, 14 + load * 34, 14 + load * 34, light(tip.x - 14, tip.y - 16, 60, ...GOOP), '#33471a', 3);
    if (ball && ball < 1) { const x = tip.x + (1270 - tip.x) * ball, y = tip.y + 60 * ball - Math.sin(ball * 3.14) * 110; oval(x, y, 44, 42, light(x - 14, y - 16, 58, ...GOOP), '#33471a', 3); }
    if (mode === 'lob' && ball >= 1) brush.paint('M1110 272Q1150 236 1210 250Q1240 196 1290 232Q1352 194 1370 246Q1440 236 1460 270Q1440 300 1290 296Q1130 300 1110 272', light(1270, 240, 180, ...GOOP), '#33471a', 3);
    if (aim) { const ink = aim >= 1 ? '#b8f23c' : '#f3ead6'; brush.c.lineWidth = 5; brush.c.strokeStyle = '#2a152699'; brush.c.beginPath(); brush.c.arc(1010, 104, 62, 0, 7); brush.c.stroke(); brush.c.strokeStyle = ink; brush.c.beginPath(); brush.c.arc(1010, 104, 62, -1.57, -1.57 + aim * 6.283); brush.c.stroke(); }
    if (daze > 0) line(`M600 146L1000 108`, `rgba(230,255,170,${daze})`, 16 * daze);
  }
  return {
    set(next) {
      if (next === mode) return;
      if (mode === 'focus' && since > 0.8) daze = 1;
      mode = mode === 'goop' && !next && since > 0.2 ? 'lob' : next; since = 0;
    },
    draw(dt) {
      if (!brush) build();
      time += dt; since += dt; daze = Math.max(0, daze - dt * 3);
      if (mode === 'lob' && since > 1.8) mode = '';
      sag = mode === 'lob' && since > 0.6 ? Math.min(14, (since - 0.6) * 60) : 0;
      const beat = twos(time);
      // Flying things and filling rings stay smooth, the puppets do not.
      if (beat === last && !mode && !daze) return;
      last = beat; paint(mode === 'acid' ? time : beat);
    },
  };
}
