// A staged incoming formation. Test the actual firing inputs and Web Audio
// buffers, then compare a bolt's first frame with its fading fragments.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(120000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
    await page.addInitScript(() => {
      window.fired = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function(...args) {
        const samples = this.buffer.getChannelData(0);
        const peak = samples.reduce((v,s) => Math.max(v,Math.abs(s)),0);
        fired.push({peak, seconds:this.buffer.duration});
        return start.apply(this,args);
      };
    });
    await page.goto('file://'+path.resolve('dist/index.html')+'?still&seed=3');
    await page.waitForSelector('body.ready',{state:'attached'});
    fs.mkdirSync('out/impact',{recursive:true});
    const capture = async name => {
      await page.screenshot({path:'out/impact/'+name+'.png'});
      console.log(name,await page.evaluate(()=>{
        const {calls,triangles}=game.view.renderer.info.render;
        return {calls,triangles,sounds:fired.length};
      }));
    };
    await page.evaluate(()=>game.frame(.02));
    await page.locator('.title [data-do=start]').click();
    const aim = await page.evaluate(()=>{
      const {world:w,view:v}=game;
      w.actT=-999;
      w.events=w.events.filter(e=>e.type==='start');
      const target=w.spawn('dragon',{a:.29,d:59,load:'bomb'});
      w.spawn('hauler',{a:-.28,d:55});
      w.spawn('dragon',{a:.65,d:84,s:'approach'});
      w.spawn('glider',{a:-.56,d:86,s:'approach'});
      w.spawn('packer',{a:.5,d:34});
      w.spawn('brute',{a:-.48,d:32});
      for (let i=0;i<6;i++) w.spawn(i===0?'captain':'runner',{a:-.18+i*.085,d:24+i%3*2.8});
      const p=target.p.clone().project(v.camera);
      return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2];
    });
    await page.mouse.move(...aim);
    await page.keyboard.down('Shift');
    await page.evaluate(()=>{
      const {world:w,view:v,input}=game;
      for(let i=0;i<42;i++) w.step(1/60,input,v.camera,innerWidth,innerHeight);
      game.frame(.02);
    });
    await capture('focus');
    await page.keyboard.up('Shift');
    await page.evaluate(()=>game.frame(.04));
    await capture('fire');
    await page.evaluate(()=>game.frame(.04));
    await capture('burst');
    const sounds = await page.evaluate(()=>fired);
    assert.ok(sounds.length >= 3 && sounds.every(s=>s.peak>.01 && s.peak<=1));
    assert.ok(sounds.some(s=>s.seconds>.7));
    await page.keyboard.press('m');
    await page.mouse.down();
    await page.evaluate(()=>game.frame(.04));
    assert.equal(await page.evaluate(()=>fired.length),sounds.length);
    await page.keyboard.press('m');
    await page.evaluate(()=>game.frame(.08));
    assert.ok(await page.evaluate(()=>fired.length)>sounds.length);
    await page.mouse.up();
    assert.deepEqual(errors,[]);
    console.log('Audio, mute and unmute passed');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
