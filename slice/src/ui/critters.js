// The little furious people as painted cut-outs, for the map, the cards and the story.
// Every painter stands with its feet at 0,0 and looks to the left, where the nose comes from.
// `t` is time in seconds, already on twos. `mad` runs from 0 (minding its own business) to 1 (shaking everything it has). `glad` is for birthdays.

const INK = '#2a1526', STRAW = '#fff0c4';
export const COAT = {
  green: ['#e6ee86', '#8fae3c', '#45621f'], pink: ['#ffb3d6', '#f0479c', '#8d1c58'], blue: ['#a9ceff', '#4a86ff', '#243b96'],
  yellow: ['#fff0a0', '#f5c338', '#a8691a'], orange: ['#ffc48a', '#f0722f', '#8f3115'], teal: ['#b4fff0', '#2fcfc0', '#15665f'],
  cream: ['#fff6dc', '#eccd94', '#97693f'], silver: ['#f3f4ff', '#b4b8d2', '#5d5f84'], ice: ['#f0fbff', '#a9d8f2', '#4d7ea6'], mint: ['#d5ffe9', '#74dfb2', '#28785e'],
  wood: ['#e8bd86', '#a8713f', '#4f2c20'],
};
const PLAIN = { floater: 'green', runner: 'green', captain: 'pink', glider: 'blue', brute: 'yellow', packer: 'orange', dragon: 'teal', hauler: 'cream', digger: 'silver', piper: 'ice', netter: 'mint' };

export function critters(brush) {
  const { c, light, dye, paint, oval, at, line, seam } = brush;
  const s = Math.sin;
  const petal = (len, wide, coat, dark = false) => {
    paint(`M0 0C${-wide} ${-len * 0.25} ${-wide} ${-len * 0.75} 0 ${-len}C${wide} ${-len * 0.75} ${wide} ${-len * 0.25} 0 0`, dye(-wide, 0, wide, -len * 0.6, dark ? coat[2] : coat[1], dark ? coat[1] : coat[0]), INK, 1.6);
    line(`M0 ${-len * 0.12}L0 ${-len * 0.84}`, coat[2] + '99', 1.2);
  };
  const eye = (x, y, r, look = 0) => {
    oval(x, y, r, r * 1.12, '#150c18');
    oval(x - r * 0.34 + look, y - r * 0.4, r * 0.34, r * 0.36, '#fffbe6');
    oval(x + r * 0.3, y + r * 0.45, r * 0.16, r * 0.16, '#d9b9d6');
  };
  const limb = (d, coat, w = 8) => { line(d, INK, w + 4); line(d, coat[1], w); line(d, coat[0] + '77', w * 0.3); };
  /** A bead-eyed head with a leaf crest. Used by everybody, at every size. */
  function head(x, y, r, coat, { t = 0, mad = 0, crest = 7, shout = mad, glad = false, tilt = 0 } = {}) {
    at(x, y, tilt, r / 24, () => {
      for (let i = 0; i < crest; i++) {
        const u = crest > 1 ? i / (crest - 1) : 0.5;
        at(4 + (u - 0.5) * 26, -11 + Math.abs(u - 0.5) * 16, (u - 0.42) * 2.5 + s(t * 7 + i) * 0.05 * (1 + mad * 2), 1, () => petal(25 + (i % 2) * 8, 8, coat, i % 2));
      }
      oval(0, 0, 25, 22, light(-8, -9, 40, ...coat), INK, 3);
      // A softer snout keeps them from being a smiley.
      oval(-12, 6, 13, 10, light(-16, 2, 18, coat[0], coat[1]));
      if (glad) line('M-22 -3Q-16 -12 -10 -3M1 -3Q8 -13 15 -3', INK, 3.6); else { eye(-15, -5, 5.4); eye(7, -5, 6.2); }
      if (!glad) { const a = 3 + mad * 4; line(`M-23 ${-12 - (1 - mad) * 4}L-11 ${-14 + a}M1 ${-14 + a}L15 ${-14 - (1 - mad) * 3}`, INK, 3.4); }
      if (glad) { paint('M-21 7Q-11 11 -1 7Q-3 20 -11 20Q-19 20 -21 7', '#3a0f22', INK, 2); oval(-11, 16.5, 5, 2.6, '#d6566a'); } else if (shout > 0.35) {
        const open = 4 + shout * 5 + s(t * 19) * 1.6 * mad;
        oval(-11, 11, 7.5, open, '#3a0f22', INK, 1.6);
        oval(-11, 11 + open * 0.5, 4.5, open * 0.36, '#d6566a');
      } else line('M-18 11Q-11 7 -5 11', INK, 2.6);
    });
  }
  const crossArms = (coat, y) => limb(`M-16 ${y}Q-20 ${y + 14} 2 ${y + 13}M16 ${y}Q18 ${y + 16} -6 ${y + 11}`, coat);

  /** Anyone small. arms: 'shake' (default), 'cross', 'up', 'wide', 'push', 'none'. `hat` marks the one whose birthday it is. */
  function small(kind, { t = 0, mad = 0, seed = 0, glad = false, arms = 'shake', hold = null, hat = false, coat = COAT[PLAIN[kind]] } = {}) {
    const j = t + seed, hop = mad * Math.abs(s(j * 9)) * 9, sway = s(j * 2.3) * 0.03;
    at(0, 0, 0, 1, () => {
      c.save(); c.translate(0, 1); c.scale(1, 0.2); oval(0, 0, 25 - hop * 0.5, 25 - hop * 0.5, '#1a081c66'); c.restore();
      c.translate(0, -hop); c.rotate(sway);
      if (kind === 'captain') at(6, -58, -0.1 + s(j * 5) * 0.06, 1, () => {
        const flap = 12 + s(j * 6) * 6;
        paint(`M-8 -2Q44 ${flap} 52 ${40 + flap}Q36 ${46 + flap * 0.4} 24 54Q12 48 -2 52Z`, dye(0, 0, 44, 50, '#ffd9f0', '#c25fb8', '#6b2c7c'), INK, 2.4);
        line(`M0 4Q26 ${14 + flap} 46 ${40 + flap}M-2 8Q12 30 22 50`, '#fff1d888', 1.6);
      });
      if (kind === 'glider') for (const side of [-1, 1]) at(side * 10, -62, side * (0.2 + s(j * 4) * 0.08), 1, () => {
        paint(`M0 0Q${side * 34} -44 ${side * 78} -28Q${side * 60} -8 ${side * 56} 10Q${side * 38} 2 ${side * 28} 20Q${side * 14} 10 0 14Z`, dye(0, -30, side * 70, 12, '#fff0c9ee', '#d99a63dd'), INK, 2);
        line(`M0 0Q${side * 34} -44 ${side * 78} -28M${side * 4} 0L${side * 56} 10M${side * 4} 2L${side * 28} 20`, '#754430', 3);
      });
      limb(`M-7 -28Q-11 -14 ${-12 - mad * 3 * s(j * 11)} -4l-6 1M8 -28Q12 -14 11 -4l-6 1`, coat);
      oval(0, -44, 18, 25, light(-8, -56, 38, ...coat), INK, 3);
      for (let i = 0; i < 6; i++) at(-9 + (i % 3) * 9, -50 + Math.floor(i / 3) * 13, 3.14 + (i % 3 - 1) * 0.24, 1, () => petal(17, 7, coat, (i + 1) % 2));
      if (arms === 'cross') crossArms(coat, -57);
      else if (arms === 'up') { const w = s(j * 8) * 5; limb(`M-14 -56Q-34 -70 ${-31 + w} -94M14 -56Q34 -70 ${31 + w} -94`, coat); }
      else if (arms === 'wide') { const w = s(j * 9) * 3; limb(`M-14 -54Q-34 -58 -46 ${-60 + w}M14 -54Q34 -58 46 ${-60 - w}`, coat); }
      else if (arms === 'push') limb(`M-14 -56Q-34 -50 -46 ${-46 + s(j * 9) * 3}M10 -50Q-16 -38 -40 ${-34 + s(j * 9) * 3}`, coat);
      else if (arms === 'shake') {
        // One fist goes up, the other stays on the hip. That is how you talk to a nose.
        const w = s(j * 14) * (2 + 9 * mad), up = 20 + mad * 24;
        limb(`M-14 -56Q-34 -54 ${-32 + w} ${-56 - up}`, coat);
        oval(-32 + w, -60 - up, 8, 7.5, light(-34 + w, -63 - up, 11, ...coat), INK, 2.6);
        limb('M14 -56Q32 -48 17 -36', coat);
      }
      hold?.(j);
      head(-2, -83, 24, coat, { t: j, mad, glad, tilt: s(j * 3.1) * 0.06 });
      if (hat) at(4, -112, 0.12 + s(j * 3.1) * 0.05, 1, () => { paint('M-19 8L2 -44L21 6Q2 15 -19 8', dye(-18, 0, 20, 0, '#fff0c4', '#ff8bb8', '#a22d62'), INK, 2.6); line('M-13 -6L14 -9M-6 -24L9 -26', '#4a86ff', 4); oval(2, -46, 6.5, 6.5, '#f5c338', INK, 2); });
      if (kind === 'captain') line(`M-10 -104Q-22 -128 ${-34 + s(j * 5) * 4} -130M2 -105Q-2 -130 ${-10 + s(j * 5 + 1) * 4} -142`, coat[1], 3.4);
    });
  }
  function floater(o = {}) {
    const j = (o.t ?? 0) + (o.seed ?? 0);
    at(0, -42 + s(j * 1.8) * 8, s(j * 1.4) * 0.09, 1, () => {
      for (const [x, y, a] of [[-46, -186, -0.4], [4, -208, 0], [52, -184, 0.42]]) {
        line(`M12 -84Q${x * 0.6} -130 ${x} ${y}`, '#7a4632', 3);
        at(x, y, a, 1, () => {
          paint('M0 0Q-56 -14 -34 -38Q2 -56 36 -36Q56 -12 0 0', '#ffeccbd0', '#8d4a40', 1.8);
          for (let i = 0; i < 9; i++) { const u = (i / 8) * Math.PI; line(`M0 0L${Math.cos(u) * 40} ${-20 - 22 * s(u)}`, '#c98a5c', 1.1); }
        });
      }
      small('floater', { ...o, mad: (o.mad ?? 0) * 0.4 });
    });
  }
  /** Four legs, a coat of leaves, no sense of humour. */
  function big(kind, { t = 0, mad = 0, glad = false, seed = 0, coat = COAT[PLAIN[kind]], step = 0 } = {}) {
    const j = t + seed, breath = s(j * 2) * 2, lift = (k) => Math.max(0, s(j * 5 + k)) * 10 * Math.max(step, mad * 0.6);
    c.save(); c.scale(1, 0.16); oval(8, 0, 92, 90, '#1a081c66'); c.restore();
    for (const [x, k, back] of [[-34, 0, 1], [62, 2, 1], [-54, 3.1, 0], [44, 5.1, 0]]) {
      const h = lift(k);
      paint(`M${x - 15} -64L${x - 13} ${-6 - h}Q${x - 24} ${1 - h} ${x - 8} ${1 - h}H${x + 12}Q${x + 18} ${-4 - h} ${x + 14} -64Z`, dye(x - 16, 0, x + 16, 0, back ? coat[1] : coat[0], back ? coat[2] : coat[1]), INK, 3);
    }
    oval(6, -78 - breath, 82, 48, light(-20, -112, 120, ...coat), INK, 3.5);
    for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) at(-46 + i * 21 + (row % 2) * 9, -110 + row * 18 - Math.abs(i - 2.5) * -3 - breath, 2.5 + s(j * 3 + i) * 0.04, 1, () => petal(34, 13, coat, (i + row) % 2));
    head(-74, -104 - breath, 35, coat, { t: j, mad, glad, crest: 9, tilt: -0.06 + s(j * 2.2) * 0.05 });
  }
  function basket(t, load) {
    at(12, -118, 0, 1, () => {
      load?.(t);
      paint('M-42 -4Q-38 36 0 36Q38 36 42 -4Z', dye(-40, 0, 40, 20, '#d79a5a', '#6c3b28'), INK, 3);
      for (let i = 0; i < 4; i++) line(`M${-39 + i * 2} ${4 + i * 8}Q0 ${14 + i * 8} ${39 - i * 2} ${4 + i * 8}`, i % 2 ? '#f2c484' : '#51291f', 2.4);
      line('M-44 -4H44', INK, 9); line('M-44 -4H44', '#c98a4d', 5);
    });
  }
  function bomb(x, y, r, t) {
    oval(x, y, r, r, light(x - r * 0.4, y - r * 0.5, r * 1.6, '#8d6a92', '#3b2145', '#190d20'), INK, 3);
    seam(`M${x - r * 0.8} ${y}Q${x} ${y + r * 0.5} ${x + r * 0.8} ${y}`, 2.4);
    line(`M${x} ${y - r}q3 -14 14 -16`, '#caa074', 4);
    oval(x + 15, y - r - 17, 6 + s(t * 20) * 2, 6 + s(t * 23) * 2, light(x + 15, y - r - 17, 9, '#fff6c0', '#ffae1a', '#ff7a2f'));
  }
  const wing = (side, flap, coat) => at(side * 14, 0, side * flap, 1, () => {
    paint(`M0 0Q${side * 40} -62 ${side * 104} -56Q${side * 90} -26 ${side * 96} 4Q${side * 72} -8 ${side * 60} 18Q${side * 38} 2 ${side * 26} 24Q${side * 10} 14 0 20Z`, dye(0, -40, side * 90, 10, coat[0], coat[1], coat[2]), INK, 3);
    line(`M2 0Q${side * 40} -54 ${side * 100} -54M4 4L${side * 94} 2M4 8L${side * 60} 16`, INK, 2.6);
  });

  const draw = {
    /** Only a head, for windows. */
    face: (o) => head(0, 0, 24, COAT[o.coat] ?? COAT.green, o),
    floater, brute: (o) => big('brute', o),
    packer: (o) => { big('packer', o); basket(o.t, (t) => { for (const x of [-18, 17]) head(x, -20 + s(t * 6 + x) * 3, 17, x < 0 ? COAT.green : COAT.blue, { t: t + x, mad: o.mad, crest: 5 }); }); },
    dragon(o) {
      const j = o.t + (o.seed ?? 0), flap = s(j * 5) * 0.42;
      at(0, -120 + s(j * 5) * 7, 0, 1, () => {
        wing(1, flap, COAT.teal); wing(-1, flap, COAT.teal);
        line('M0 40V72', '#7a4632', 4);
        oval(0, 14, 25, 36, light(-10, 0, 52, ...COAT.teal), INK, 3);
        head(-4, -30, 26, COAT.teal, { ...o, t: j });
        if (o.bomb === false) at(-12, 190, 0, 1, () => basket(j, (t) => head(0, -18, 16, COAT.green, { t, mad: o.mad, crest: 5 })));
        else bomb(0, 96, 26, j);
      });
    },
    hauler(o) {
      const j = o.t + (o.seed ?? 0), flap = s(j * 7) * 0.3;
      at(0, -130 + s(j * 7) * 5, 0, 1, () => {
        wing(1, flap, COAT.cream); wing(-1, flap, COAT.cream);
        for (const side of [-1, 1]) oval(side * 66, -26, 12, 12, '#d9835e', '#7a3a2c', 3);
        line('M-22 34L-32 66M22 34L32 66', '#7a4632', 4);
        oval(0, 14, 32, 34, light(-10, -4, 54, ...COAT.cream), INK, 3);
        for (let i = 0; i < 3; i++) line(`M-28 ${8 + i * 10}Q0 ${22 + i * 9} 28 ${8 + i * 10}`, '#a8693f', 4);
        head(-2, -24, 29, COAT.cream, { ...o, t: j, crest: 0 });
        line('M-14 -44Q-30 -66 -44 -62M8 -46Q18 -70 34 -68', INK, 4);
        // The parcel. This side up, it says, on the underside.
        paint('M-42 66H42V122H-42Z', dye(-40, 66, 40, 122, '#e8b06d', '#9a5a35'), INK, 3.4);
        line('M-42 86H42M0 66V122', '#fff0c4', 5); line('M0 66q-18 -18 -20 -4t20 4q18 -18 20 -4t-20 4', '#e2574d', 4.5);
      });
    },
    ram: (o) => { big('packer', { ...o, coat: COAT.wood }); line('M-100 -120q-34 4 -26 34q16 4 14 -12', STRAW, 9); },
    roof(o) {
      const j = o.t;
      for (const x of [-54, -18, 18, 54]) at(x, 0, 0, 0.8, () => small('runner', { ...o, seed: x, mad: o.mad * 0.7, arms: 'up' }));
      at(0, -92 + s(j * 4) * 3, s(j * 2) * 0.03, 1, () => {
        paint('M-118 8Q-60 -58 14 -46Q84 -42 126 2Q70 -4 44 10Q12 -4 -22 10Q-66 -2 -118 8', dye(-90, -40, 60, 14, '#fffbe2', '#e9e2c0', '#a99a6a'), INK, 3.4);
        line('M-112 6Q0 -36 120 2M-60 -10L-74 -28M-20 -20L-26 -44M22 -20L34 -40M60 -12L80 -26', '#968554', 3);
        line('M122 2q18 4 22 -8', '#7a6a3f', 6);
      });
    },
    digger(o) {
      const j = o.t, up = 0.5 + 0.5 * s(j * 1.5) + o.mad * 0.5, high = Math.min(1, up);
      at(0, 34 - high * 34, 0, 1, () => small('digger', { ...o, arms: 'none', hold: () => {
        limb('M-14 -56Q-36 -58 -40 -78M14 -56Q32 -48 17 -36', COAT.silver);
        line('M-34 -44L-46 -108', INK, 9); line('M-34 -44L-46 -108', '#cfd0dd', 5);
        oval(-48, -118, 11, 15, light(-52, -122, 17, '#ffffff', '#b9bcd0', '#6b6d8a'), INK, 3);
      } }));
      paint('M-62 8Q-58 -14 -36 -14Q-24 -30 -4 -20Q18 -32 32 -14Q58 -16 64 8Z', dye(0, -26, 0, 10, '#a3617c', '#4a2140'), INK, 3);
      for (let i = 0; i < 7; i++) oval(-46 + i * 15, -6 + (i % 3) * 4, 4, 3, i % 2 ? '#c98799' : '#33142e');
    },
    piper(o) {
      const j = o.t, coat = COAT.ice, sway = s(j * 4) * 8;
      limb('M-7 -28L-12 -4l-6 1M8 -28L11 -4l-6 1', coat);
      oval(0, -44, 21, 27, light(-8, -58, 42, ...coat), INK, 3);
      line(`M0 -64Q${8 + sway} -104 ${sway} -146`, INK, 19); line(`M0 -64Q${8 + sway} -104 ${sway} -146`, coat[1], 13);
      for (let i = 0; i < 4; i++) line(`M${-6 + sway * (i / 4)} ${-78 - i * 17}h13`, '#e58a5b', 5);
      head(sway - 2, -158, 23, coat, { t: j, mad: o.mad, crest: 6, shout: 0 });
      line(`M${sway - 14} -148Q-46 -132 -52 -100`, INK, 11); line(`M${sway - 14} -148Q-46 -132 -52 -100`, '#e9ac55', 6);
      paint('M-46 -104Q-40 -84 -30 -76Q-62 -58 -82 -80Q-62 -86 -58 -104Z', dye(-70, -100, -40, -70, '#ffe6a3', '#d7873b'), INK, 3);
      limb('M-14 -58Q-36 -74 -38 -118M14 -58Q10 -92 -22 -136', coat, 7);
      for (let i = 0; i < 3; i++) { const u = (j * 0.7 + i / 3) % 1; c.globalAlpha = 1 - u; at(-86 - u * 50, -88 - u * 60 + s(u * 9) * 8, 0.2, 1, () => { oval(0, 0, 6, 4.6, STRAW, INK, 2); line('M5 -1V-22q10 3 9 12', STRAW, 3); }); c.globalAlpha = 1; }
    },
    netter(o) {
      const j = o.t;
      at(0, s(j * 2) * 6 - 22, s(j * 1.7) * 0.03, 1, () => {
        for (const x of [-46, 46]) at(x, 0, 0, 0.86, () => small('netter', { ...o, seed: x, arms: 'up' }));
        line('M-92 -4H92M-84 -128H84', INK, 12); line('M-92 -4H92M-84 -128H84', '#b9763f', 7);
        line('M-78 -128V-4M78 -128V-4', INK, 9); line('M-78 -128V-4M78 -128V-4', '#d89a55', 5);
        for (let i = 0; i < 9; i++) line(`M${-64 + i * 16} -126V-6`, '#fff0c455', 1.6);
        for (let i = 0; i < 4; i++) seam(`M-74 ${-24 - i * 9}H74`, 2.4, ['#ffb35c', '#ff8bb8', '#74dfb2', '#fff0c4'][i]);
        for (const x of [-60, 60]) at(x, -128, 0, 0.8, () => { paint('M0 0Q-46 -20 -30 -44Q0 -62 32 -42Q46 -18 0 0', '#ffeccbd8', '#8d4a40', 2); line('M0 0L-26 -36M0 0V-50M0 0L28 -36', '#c98a5c', 1.6); });
      });
    },
    airship(o) {
      const j = o.t;
      at(0, -60 + s(j * 1.3) * 7, s(j) * 0.02, 1, () => {
        for (let i = 0; i < 7; i++) {
          const x = -96 + i * 32, y = -168 - [0, 26, 44, 52, 42, 28, 2][i] + s(j * 1.6 + i) * 4;
          line(`M${x * 0.7} -60L${x} ${y + 26}`, '#6d3f33', 2.4);
          oval(x, y, 23, 28, light(x - 8, y - 12, 36, '#fff8dc', '#f0c9a0', '#9d6a86'), INK, 2.6);
          line(`M${x} ${y - 28}V${y + 26}M${x - 13} ${y - 22}Q${x - 20} ${y} ${x - 6} ${y + 26}M${x + 13} ${y - 22}Q${x + 20} ${y} ${x + 6} ${y + 26}`, '#9a5d5088', 1.8);
        }
        paint('M-104 -56Q-92 0 -30 6H52Q98 -6 108 -58Q0 -40 -104 -56', dye(0, -56, 0, 8, '#d79a5a', '#6c3b28'), INK, 3.4);
        for (const x of [-56, -14, 30, 68]) paint(`M${x} -38h22v18h-22z`, '#3a1a2c', '#f2c484', 2.6);
        seam('M-96 -48Q0 -32 100 -50', 3);
        for (const x of [-70, -34, 40]) head(x, -66 + s(j * 7 + x) * 3, 15, x === 40 ? COAT.pink : COAT.green, { t: j + x, mad: o.mad, crest: 5 });
        paint('M-6 -56V-104L20 -80L48 -104V-56Z', dye(0, -100, 0, -56, '#e2574d', '#7b2440'), INK, 3); paint('M12 -56v-16q9 -10 18 0v16z', '#ffd98a', INK, 2);
      });
    },
    tower(o) {
      const j = o.t, lean = s(j * 1.4) * 0.05;
      at(0, 0, lean, 0.8, () => {
        big('brute', { ...o, seed: 1 });
        at(4, -126, lean, 0.78, () => big('packer', { ...o, seed: 3 }));
        at(2, -224, lean * 1.6, 0.92, () => small('glider', { ...o, arms: 'up' }));
        at(2, -330, lean * 2, 1, () => bomb(0, -16, 36, j));
      });
    },
    kite(o) {
      const j = o.t, hues = ['teal', 'orange', 'yellow', 'pink', 'blue', 'cream', 'green'];
      at(-40, -150, 0, 1, () => {
        for (let i = 6; i >= 0; i--) {
          const x = i * 33, y = s(j * 2.2 - i * 0.7) * 18 + i * 5, r = 27 - i * 1.7, coat = COAT[hues[i]];
          if (i) line(`M${x} ${y}L${x - 30} ${s(j * 2.2 - (i - 1) * 0.7) * 18 + (i - 1) * 5}`, '#6d3f33', 6);
          at(x, y, 0.1, 1, () => {
            if (i === 1 || i === 3) for (const side of [-1, 1]) paint(`M0 0Q${10 + side * 8} ${side * 46} 34 ${side * 60}Q30 ${side * 26} 20 0Z`, dye(0, 0, 20, side * 50, coat[1], coat[2]), INK, 2.6);
            paint(`M${-r} ${-r * 0.8}Q0 ${-r * 1.3} ${r} ${-r * 0.8}Q${r * 1.2} 0 ${r} ${r * 0.8}Q0 ${r * 1.2} ${-r} ${r * 0.8}Q${-r * 1.2} 0 ${-r} ${-r * 0.8}`, light(-8, -8, 44, ...coat), INK, 3);
            seam(`M${-r * 0.7} ${-r * 0.6}H${r * 0.7}V${r * 0.6}H${-r * 0.7}Z`, 2);
          });
        }
        head(-34, s(j * 2.2) * 14 - 6, 34, COAT.teal, { ...o, t: j, crest: 8 });
        // The crews. Each has its own idea about where to go.
        for (const i of [2, 4, 6]) head(i * 33, s(j * 2.2 - i * 0.7) * 18 + i * 5 - 32, 11, COAT[hues[(i + 3) % 7]], { t: j + i, mad: 1, crest: 4 });
      });
    },
    parade(o) { for (const [x, k] of [[96, 2.4], [0, 1.1]]) at(x, k > 2 ? -10 : 0, 0, k > 2 ? 0.66 : 0.8, () => { big('brute', { ...o, step: 1, seed: k }); line('M30 -120V-196', INK, 7); line('M30 -120V-196', '#d89a55', 3.6); paint(`M32 -194Q58 ${-206 + s(o.t * 6 + k) * 5} 84 -190V-154Q58 ${-168 + s(o.t * 6 + k) * 5} 32 -158Z`, dye(30, -200, 80, -150, '#ff8bb8', '#a22d62'), INK, 2.6); }); },
    kitchen(o) {
      const j = o.t;
      at(46, 0, 0, 1, () => { paint('M-44 -46Q-48 0 -26 2H28Q48 0 44 -46Z', dye(-40, 0, 40, 0, '#d98a56', '#6b2f34'), INK, 3.4); oval(0, -46, 45, 11, '#ffb35c', INK, 3); for (let i = 0; i < 3; i++) oval(-18 + i * 18, -48 - Math.abs(s(j * 3 + i)) * 7, 6, 6, '#ffdf95'); line('M-52 -30h-10M52 -30h10', INK, 7); });
      small('captain', { ...o, arms: 'none', hold: () => { const w = s(j * 9) * 6 * (0.4 + o.mad); limb(`M-14 -56Q-34 -60 ${-34 + w} -92M14 -56Q32 -48 17 -36`, COAT.pink); line(`M${-32 + w} -78L${-40 + w} -142`, INK, 8); line(`M${-32 + w} -78L${-40 + w} -142`, '#e2b27a', 4.5); oval(-42 + w, -148, 13, 10, '#e2b27a', INK, 3); } });
      at(-3, -104, -0.1, 1, () => paint('M-20 6V-12Q-36 -22 -24 -34Q-14 -44 -2 -36Q12 -46 22 -34Q34 -22 18 -12V6Z', dye(-20, -30, 20, 6, '#fffdf0', '#e6cfc0'), INK, 3));
    },
    /** Their puppet of you: planks, buttons and somebody pedalling. */
    double(o) {
      const j = o.t, coat = COAT.wood;
      c.save(); c.scale(1, 0.16); oval(10, 0, 80, 80, '#1a081c66'); c.restore();
      for (const x of [-36, 40]) { paint(`M${x - 14} -40L${x - 18} 0H${x + 18}L${x + 12} -40Z`, dye(0, -40, 0, 0, ...coat), INK, 3); }
      paint('M-56 -30Q-64 -136 6 -146Q82 -136 74 -30Q10 -10 -56 -30', dye(-60, -100, 70, -40, ...coat), INK, 3.6);
      for (let i = 0; i < 5; i++) line(`M${-44 + i * 25} ${-128 + Math.abs(i - 2) * 6}V-26`, '#5b3323aa', 3);
      for (let i = 0; i < 6; i++) at(-6 + i * 15, -140 + i * i * 1.6, 0.3 + i * 0.2 + s(j * 5 + i) * 0.03, 1, () => paint('M-8 6L-5 -46L7 -48L10 6Z', dye(0, -48, 0, 6, ['#e9ac55', '#c4573a', '#4f8f8c'][i % 3], '#5b2c26'), INK, 2.4));
      for (const [x, r] of [[-38, 13], [-6, 17]]) { oval(x, -106, r, r, '#fff0c4', INK, 3.4); oval(x - 3 + s(j * 3) * 3, -104, r * 0.42, r * 0.42, INK); line(`M${x - 5} -111l10 10m0 -10l-10 10`, '#c4573a88', 1.6); }
      const swing = s(j * 2.4) * 7;
      for (let i = 0; i < 5; i++) { const x = -56 - i * 21, y = -74 + i * 9 + (swing * i) / 4 - (i === 4 ? 6 : 0); paint(`M${x + 12} ${y - 19 + i * 1.5}h-24v${36 - i * 3}h24z`, dye(x, y - 18, x, y + 18, ...coat), INK, 3); if (i % 2) oval(x, y, 8, 9, '#b8f23c', INK, 2.4); }
      paint('M30 -86h30v26h-30z', '#33172d', '#e9ac55', 3); head(45, -70 + s(j * 8) * 2, 11, COAT.pink, { t: j, mad: 1, crest: 4 });
      line('M66 -40q22 -4 20 -26', INK, 7); line('M66 -40q22 -4 20 -26', '#cfd0dd', 3.6);
    },
  };
  for (const kind of ['runner', 'captain', 'glider']) draw[kind] = (o) => small(kind, o);
  /** Draws one of them. Kinds nobody has painted yet come as a runner, so a screen is never empty. */
  return (kind, x, y, scale, o = {}) => at(x, y, 0, 1, () => { c.scale(scale * (o.flip ? -1 : 1), scale); (draw[kind] ?? draw.runner)({ t: 0, mad: 0, ...o }); });
}
/** Who lives at each stop, in front of everybody else who came to complain. */
export const HOST = { rim: 'runner', parcel: 'hauler', airship: 'airship', roofs: 'roof', cellar: 'digger', tower: 'tower', music: 'piper', loom: 'netter', kite: 'kite', parade: 'parade', kitchen: 'kitchen', double: 'double' };
