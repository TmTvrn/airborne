// Is the mix right? Plays whole levels with a pilot and measures what comes out of the speakers.
//   node bench/mix.cjs rim,tower [seconds 150] [human]       WAV=folder also writes what was heard, DIST=folder reads the page from there
// Loudness in LUFS. `warnOverMusic`: decibels a warning stands above the music in all but a quarter of its moments.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const [levels = 'rim', seconds = 150, skill = 'human'] = process.argv.slice(2), wav = process.env.WAV;
(async () => {
  const b = await chromium.launch(); let bad = 0;
  try {
    const p = await b.newPage(); p.setDefaultTimeout(200000); p.on('pageerror', (e) => { bad++; console.log(e.stack.slice(0, 500)); });
    await p.goto('file://' + path.resolve(__dirname, '..', process.env.DIST ?? 'dist', 'mix.html')); await p.waitForSelector('body.ready', { state: 'attached' });
    for (const level of levels.split(',')) {
      const { report, said, wave, curve } = await p.evaluate(([l, o]) => window.listen(l, o), [level, { seconds: +seconds, skill, wav: !!wav }]);
      console.log(JSON.stringify(report, (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v))); console.log('  events', JSON.stringify(said)); console.log('  every second', curve.join(' '));
      if (wave) { const h = Buffer.alloc(44), d = Buffer.from(Int16Array.from(wave).buffer); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(32000, 24); h.writeUInt32LE(64000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.mkdirSync(wav, { recursive: true }); fs.writeFileSync(`${wav}/${level}.wav`, Buffer.concat([h, d])); }
    }
  } finally { await b.close(); }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1); });
