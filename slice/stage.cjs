// The two staged frames for the image lane.
const { chromium } = require('playwright'), path=require('path');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),bad=[];
for(const name of ['play','vacuum']){const p=await b.newPage({viewport:{width:1536,height:864}});p.on('pageerror',e=>bad.push(e.message));
await p.goto('file://'+path.resolve('dist/index.html')+'?still&seed=2');await p.waitForSelector('body.ready',{state:'attached'});
await p.evaluate((name)=>{const g=window.game;g.go.start();const w=g.world,c=g.view.camera;w.actT=-999;w.events.length=0;document.querySelector('#ui').style.display='none';
const put=(k,a,d,y,o={})=>{const e=w.spawn(k,{a,d,...o});if(!e)return;if(y){e.y=y;e.p.y=y;e.old.y=y}return e};
put('dragon',-.62,46,19);put('dragon',.02,45,20);put('dragon',.5,40,19,{load:'bomb'});
put('floater',-.8,40,10);put('floater',-.3,36,12);put('floater',.2,38,10);put('floater',.72,33,11);
put('brute',.62,25);put('packer',-.55,31);const gl=put('glider',.32,27,13);gl.s='dive';
const v=name==='vacuum',near=[];
if(v){let i=0;for(const [a,d,y] of [[-.05,18,4],[.1,20,6],[.24,18,3],[.02,23,4.5],[.18,24,6.5],[.3,22,3]])near.push(put(i++===2?'captain':'runner',a,d,y));put('runner',-.3,30);put('runner',-.15,29);put('runner',0,33)}
else{for(const [a,d] of [[-.35,21],[-.2,25],[-.08,20],[.08,24],[.2,19]])put('runner',a,d);put('captain',-.45,18);w.splats.push({p:gl.p.clone().set(22,.1,15),r:4.5,t:1})}
const aim=v?near[1].p.clone():gl.p.clone().set(26,3,5),q=aim.project(c);Object.assign(g.input,{x:q.x,y:q.y,suck:v,goop:!v});const keep=w.foes.map(e=>[e,e.d,e.y,e.a]);
for(let i=0;i<(v?14:34);i++){w.step(1/60,g.input,c,1536,864);if(v&&i<8||!v)for(const [e,d,y,a] of keep){if(v&&near.includes(e)&&i>4)continue;Object.assign(e,{d,y,a,pull:0,wind:0});e.p.set(Math.cos(a)*d,y,Math.sin(a)*d);if(e.kind!=='floater'&&e.kind!=='glider'&&e.kind!=='dragon'){}}}
if(v)w.nose.gulps=[{u:.62,kind:'runner'},{u:.28,kind:'captain'}];else w.shots.push({p:gl.p.clone().set(17,11,2),v:gl.p.clone().set(20,2,3),r:1.6,big:1,t:.3,g:0});
w.events.length=0;w.shake=0;g.view.draw(w,1/60)},name);
await p.screenshot({path:`out/graybox-${name}.png`});await p.close()}
await b.close();console.log(bad)})()
