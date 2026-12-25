// Right-hand figure on the title card. Overlapping cut pieces, lit from the left.
export function portrait({ c, rand, dye, light, line, oval, seam, at, paint }) {
  const leather = '#41202b',
    thread = '#ffe2a4';
  const ochre = ['#ffe391', '#de9033', '#803423', '#40202b'];
  const rust = ['#ffb070', '#c34d20', '#752030', '#33152a'];
  const teal = ['#7cb9aa', '#30717d', '#183242', '#2d1830'];
  const fur = ['#ffe1a3', '#c5844d', '#87422d', '#381828'];

  function petal(x, y, angle, size, palette, stitches = false) {
    at(x, y, angle, size, () => {
      paint('M0 0 C-40 26 -54 99 -4 149 C26 161 57 75 0 0', dye(-40, 55, 36, 65, ...palette), leather, 2);
      line('M-3 20 Q-15 75 1 135', '#3e132777', 3);
      for (let j = 0; j < 10; j++) {
        const k = 28 + j * 9;
        line(`M-6 ${k + 17}l-18 -19m20 20l21 -24`, '#ffdaa261', 1.5);
      }
      if (stitches) seam('M-22 43 Q-36 97 -3 141 Q27 128 21 67', 2.5);
    });
  }
  function button(x, y, r, palette) {
    oval(x, y, r, r, light(x - r / 3, y - r * 0.6, r * 1.6, ...palette), leather, 4);
    seam(oval(x, y, r * 0.84, r * 0.84), 2);
    oval(x, y, r * 0.46, r * 0.46, '#7e352d', '#e39850', 4);
    line(`M${x - 6} ${y - 6}l12 12m0 -12l-12 12`, thread, 3);
  }
  // Belly, arm and layers of the mane.
  c.save();
  c.clip(oval(1440, 802, 340, 365, light(1224, 625, 430, ...fur), leather, 6));
  for (let i = 0; i < 4; i++) {
    const y = 574 + 83 * i;
    line(`M1110 ${y} Q1322 ${y + 91} 1492 ${y - 80}`, '#47142488', 11);
    seam(`M1110 ${y} Q1322 ${y + 91} 1492 ${y - 80}`, 4, '#dfa668');
  }
  c.restore();
  oval(1514, 840, 200, 350, light(1390, 585, 364, ...teal), leather, 8);
  for (let i = 0; i < 3; i++) {
    at(1348, 612 + i * 105, -0.22, 1, () => {
      paint('M0 0Q142 70 304 7L316 120Q135 179 -12 95Z', dye(0, 0, 326, 92, ...[rust, ochre, teal][i]), leather, 3);
      seam('M0 86Q135 166 316 109', 5);
    });
  }
  button(1450, 795, 64, teal);
  for (let row = 0; row < 5; row++)
    for (let j = 12; j >= 0; j--) {
      const a = j * 0.235 - 1.3;
      petal(
        1372 + Math.sin(a) * (234 - row * 19),
        380 - Math.cos(a) * (222 - row * 20),
        a * 0.6 - 1.92 + rand(-0.12, 0.12),
        rand(1.15, 1.65),
        [fur, fur, ochre, fur, rust][(row + j) % 5],
        j % 4 === 0,
      );
    }
  // Tufts at the crown.
  for (const [x, y, a] of [
    [1160, 116, 2.55],
    [1362, 75, -2.66],
    [1254, 70, 3.07],
  ]) {
    line(`M1280 208 Q1258 137 ${x} ${y}`, leather, 13);
    line(`M1277 206 Q1256 137 ${x} ${y}`, '#c47c3a', 5);
    for (let j = -2; j <= 2; j++) petal(x, y, a + j * 0.32, 0.4, ochre);
  }
  oval(1321, 373, 199, 219, light(1218, 246, 349, ...fur), leather, 3);
  for (let i = 0; i < 3; i++) {
    at(1380 + i * 6, 278 - i * 7, -0.56 + i * 0.26, 1, () => {
      paint('M0 0 Q-128 273 1 359 Q121 333 64 95Z', dye(-76, 155, 88, 204, ...[teal, rust, ochre][i]), leather, 5);
      seam('M-7 46Q-94 264 0 346Q100 310 50 113', 4);
      button(2, 238, 45, [ochre, teal, rust][i]);
    });
  }
  // Smile and an eye turned toward the seed.
  paint('M1158 412Q1273 516 1363 389C1337 599 1207 583 1158 412Z', '#2e101b', leather, 8);
  paint('M1236 522Q1266 470 1314 507Q1281 551 1236 522', '#b95351');
  paint('M1310 436q35 -27 7 12q-9 5 -7 -12M1204 441q25 4 13 20q-12 1 -13 -20', thread);
  line('M1210 531Q1314 601 1366 405', '#bc7147', 8);
  line('M1339 393Q1364 365 1380 406', leather, 8);
  for (const [x, y, s] of [
    [1140, 290, 0.6],
    [1292, 284, 1],
  ]) {
    at(x, y, -0.1, s, () => {
      oval(1, 2, 73, 76, light(-22, -40, 105, ...fur), leather, 4);
      oval(0, 3, 60, 58, light(-21, -15, 82, '#fffbd9', '#ebbc87', '#864027'), leather, 6);
      oval(-18, 15, 37, 40, light(-24, 39, 48, '#d67721', '#672c14', '#26101b'), leather, 4);
      oval(-26, 17, 26, 31, '#160e1d');
      oval(-38, 4, 8, 10, '#fffade');
      oval(-13, 26, 3, 3, '#fffade');
      paint('M-65 -4Q-28 -111 64 -12Q-5 -39 -65 -4', dye(0, -60, 2, -4, ...fur), leather, 6);
      line('M-57 -75Q-8 -108 49 -62', leather, 23);
      line('M-59 -81Q-8 -114 49 -68', '#ab6642', 9);
    });
  }
  // Bellows and three little portholes, sewn in between raised collars.
  const curve = 'M1209 388C1056 369 1064 635 824 576';
  line(curve, leather, 154);
  line(curve, dye(1164, 598, 924, 350, ...teal.slice().reverse()), 141);
  for (const [x, y, a, s] of [
    [1196, 394, 0.18, 0.985],
    [1110, 435, -0.94, 1.12],
    [1017, 532, -0.71, 1],
    [918, 579, -0.07, 0.98],
  ]) {
    at(x, y, a, s, () => {
      for (const dir of [-1, 1])
        at(dir * 48, 0, 0, 1, () => {
          const seamPath = 'M0 -73Q-23 -3 0 73';
          line(seamPath, leather, 21);
          line(seamPath, dye(0, -72, 0, 74, ...ochre), 16);
          seam(seamPath, 3);
        });
      if (x === 1196) {
        button(-8, 1, 38, rust);
        return;
      }
      oval(-4, 1, 49, 65, dye(0, -66, 0, 64, ...rust), leather, 4);
      seam(oval(-4, 1, 44, 59), 3);
      oval(-4, 1, 39, 51, light(-4, 30, 78, '#fff79b', '#9fb42f', '#523447', '#261728'), thread, 3);
      oval(-4, 18, 31, 27, light(-9, 11, 38, '#fdffbe', '#c7ff32', '#779719'));
      oval(-15, -6, 6, 6, '#eaff8a');
      oval(11, -16, 8, 9, '#daff6c');
      oval(14, -22, 10, 20, '#fffdeb88');
      line('M-29 -9Q-28 -33 -11 -38', '#fff6cf', 5);
    });
  }
  at(813, 574, -0.18, 1, () => {
    for (let i = 0; i < 13; i++) at(0, 0, (i * Math.PI * 2) / 13, 1, () => petal(0, 0, 0, 0.65, i % 2 ? rust : ochre));
    oval(0, 0, 48, 63, dye(0, -60, 0, 63, '#8b2944', '#331327', '#190b1c', '#9c3645'), leather, 5);
    oval(-8, 5, 30, 43, '#150c1a');
    seam(oval(0, 0, 52, 68), 3);
  });
}
