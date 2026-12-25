// Painted flats. Long crossing bridges recede towards the seed's backlight.
export function glen({ c, rand, light, dye, paint, oval, at, line }) {
  const sky = light(916, 140, 1040, '#ffebcc', '#c092c5', '#623875', '#341638', '#120b1b');
  paint('M0 0H1600V900H0Z', sky);
  for (let i = 0; i < 54; i++) {
    const x = rand(1600),
      y = rand(70, 590);
    const tone = y < 270 ? '#73347c30' : '#3d194c39';
    at(x, y, rand(-0.2, 0.2), rand(0.35, 1.4), () => {
      paint('M-26 850Q26 50 -28 5L27 -6Q-15 65 108 850Z', tone);
      oval(0, 0, rand(42, 105), rand(8, 24), tone);
    });
  }
  for (let i = 0; i < 4; i++) {
    at(0, 145 + 145 * i, -0.22 + i * 0.038, 1, () => {
      const tone = ['#70397844', '#63266665', '#45154495', '#260f38c0'][i];
      paint('M0 -120Q790 420 1600 10V40Q790 465 0 -70Z', tone);
      for (let j = 0; j < 12; j++) {
        const x = j * 136,
          t = x / 1600;
        const y = -120 + 1080 * t - 950 * t * t;
        at(x, y, 0.64 - t * 1.2, 1, () => {
          paint('M-76 33Q0 25 0 250Q3 27 70 30Z', tone);
          for (let k = 0; k < 13; k++) oval(rand(-60, 60), 0, rand(1, 6), rand(4, 15), tone);
        });
      }
    });
  }
  paint('M0 0H820Q498 120 485 268Q422 500 220 761L0 900Z', dye(80, 300, 590, 150, '#190c22', '#311733', '#592b55'));
  for (let i = 0; i < 32; i++) {
    const x = rand(-40, 650);
    line(`M${x} -60Q${x - 85} 130 ${x - 430} 425`, '#130b2244', rand(3, 40));
  }
  for (let i = 0; i < 20; i++) {
    const x = rand(300, 1490),
      y = rand(-110, 85);
    paint(`M${x} ${y} q80 -20 115 -140 q-100 25 -115 140`, '#24102899');
  }
  paint('M0 730C450 925 920 530 1600 730V900H0Z', dye(0, 675, 0, 900, '#643466', '#180d21'));
  for (let i = 0; i < 110; i++) {
    const x = rand(1600),
      y = 788 + 52 * Math.cos((x - 200) / 260) + rand(-80, 90);
    oval(x, y, rand(20, 115), rand(18, 92), light(x - 20, y - 40, 82, '#6a3565', '#2b113a', '#150b21'));
  }
  paint('M0 0H1600V900H0Z', light(290, 410, 675, '#180d24ee', '#220e2ac7', '#1d092500'));
  for (let i = 0; i < 240; i++) {
    const x = rand(1600),
      y = rand(900),
      r = rand(0.5, 3);
    oval(x, y, r, r, '#ffdaa286');
  }
}

// A scout just out of reach.
export function scout({ rand, light, dye, paint, oval, at, line }) {
  const dark = '#281b27',
    straw = '#fff3c9';
  const moss = dye(760, 300, 840, 360, '#f4df68', '#9bb645', '#5a7722', '#242011');
  for (const [x, y, a] of [
    [725, 221, -0.52],
    [838, 177, -0.1],
    [963, 210, 0.34],
  ]) {
    line(`M858 357Q${x + 15} 235 ${x} ${y}`, '#6a392a', 4);
    at(x, y, a, 1, () => {
      paint('M0 0Q-130 -36 -62 -79Q8 -117 68 -72Q129 -30 0 0', '#ffe1b688', '#884138', 2);
      for (let j = 0; j < 35; j++) {
        const u = (j / 34) * Math.PI;
        const px = Math.cos(u) * 86,
          py = -49 - 43 * Math.sin(u);
        line(`M0 0Q${px * 0.4} -30 ${px} ${py}`, j % 2 ? straw : '#985637', 1.6);
      }
      oval(0, 0, 8, 7, dark);
    });
  }
  const limb = 'M773 344Q760 377 716 347M809 330Q832 372 856 322M787 382Q774 406 752 423L735 416M795 375Q818 412 798 449L785 452';
  line(limb, dark, 14);
  line(limb, moss, 10);
  for (let i = 0; i < 3; i++) oval(856, 317 + i * 6, 10, 4, moss, dark, 1);
  oval(714, 346, 10, 8, moss, dark, 2);
  oval(792, 347, 28, 48, moss, dark, 3);
  for (let i = 0; i < 18; i++) {
    at(799, 298, i * 0.21 - 1.8, 1, () =>
      oval(0, rand(-53, -41), 7, rand(19, 34), i % 2 ? '#9ea331' : '#6f8229', '#52432c', 1.5),
    );
  }
  for (let i = 0; i < 6; i++) at(783 + (i % 2) * 16, 333 + i * 7, i % 2 ? -0.3 : 0.3, 1, () => oval(0, 0, 13, 23, moss, dark, 1));
  oval(804, 300, 38, 33, light(806, 288, 53, '#ebf196', '#98ac49', '#455c26'), dark, 3);
  for (const x of [790, 824]) {
    oval(x, 304, 8, 11, '#170e18');
    oval(x, 299, 3, 3, straw);
  }
  oval(808, 321, 5, 8, dark);
}

export function proscenium({ light, dye, paint, at, line, oval, rand }) {
  const limb = 'M-30 225Q105 53 345 63T893 -50';
  line(limb, '#1b0917', 56);
  line(limb, dye(0, 0, 0, 120, '#aa635f', '#602c41', '#1c1120'), 47);
  for (let k = 0; k < 8; k++) {
    at(0, rand(-15, 18), 0, 1, () => line(limb, k % 3 ? '#1009214d' : '#ffc89641', rand(1, 5), [rand(20, 130), rand(16, 80)]));
  }
  function leaf(x, y, r, s) {
    at(x, y, r, s, () => {
      paint('M0 0Q-71 18 3 98Q58 18 0 0', dye(-31, 22, 26, 26, '#36192d', '#a45774', '#40183f'), '#240f27', 2);
      line('M0 0Q-15 28 3 98', '#f68f8f94', 3);
      line('M-26 24L-7 48L18 20M-18 55L-5 70L17 46', '#ffbf9261', 2);
    });
  }
  for (let j = 0; j < 10; j++) leaf(84 + j * 73, 128 - 13 * j, rand(-1.6, 1.2), rand(0.5, 1));
  for (const [x, y, s] of [
    [56, 206, 0.8],
    [129, 138, 0.46],
    [521, 93, 0.5],
  ]) {
    at(x, y, 0, s, () => {
      line('M0 -72V0', '#521e38', 4);
      oval(0, 40, 96, 96, light(0, 40, 96, '#ffac6abf', '#ff965b00'));
      oval(0, 40, 26, 42, light(0, 40, 41, '#fff9b2', '#ffac52', '#862039'), '#713331', 5);
      for (let j = -1; j <= 1; j++) line(`M0 -4q${j * 33} 35 0 86`, '#773533', 3);
      for (const r of [-1, 0, 1]) leaf(0, -3, r * 0.94, 0.24);
    });
  }
  for (let j = 0; j < 26; j++) {
    const x = j * 64;
    leaf(x, 865 + Math.sin(x / 135) * 40, 3 + rand(-1.1, 1.1), rand(0.45, 1.06));
  }
  paint(
    'M0 828C225 640 432 1042 798 819Q961 745 1172 906Q1400 716 1600 737V900H0Z',
    dye(0, 770, 0, 900, '#844068', '#431739', '#1a0a20'),
    '#481837',
    9,
  );
}
