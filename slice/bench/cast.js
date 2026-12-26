// A close-up turntable for the same nine meshes and finishes that ship in play.
import * as T from 'three';
import { makeActor } from '../src/actors/index.js';
import { KIND } from '../src/core/config.js';
import { studio } from '../src/skin/studio.js';

// The same twelve poses a second as in play, without pulling the rules in.
const twos = t => Math.floor(t*12)/12;
const cast = ['hauler', 'ram', 'brute', 'packer', 'dragon', 'floater', 'runner', 'captain', 'glider', 'roof', 'digger', 'piper', 'netter'];
// Height above ground, target relative to the hips, space around the silhouette.
const framing = {
  hauler: [7, -.6, 16.6], ram: [2, .7, 10.2],
  brute: [2, 2.46, 14.6], packer: [2, 2.30, 14.2], dragon: [6, .1, 17.8],
  floater: [3, 1.25, 10.2], runner: [2, .31, 7.8], captain: [2, .48, 7.9], glider: [4, .3, 9.6],
  roof: [2, 1.6, 13.5], digger: [2, .6, 10.5], piper: [2, 1.5, 12.5], netter: [6, .2, 13],
};
const canvas = document.querySelector('canvas');
const renderer = new T.WebGLRenderer({ canvas, antialias:true, alpha:true });
const scene = new T.Scene(), camera = new T.PerspectiveCamera(29, 1, .1, 170);
studio(renderer, scene, .62);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const light = new T.DirectionalLight('#ffe8ca', 2.8);
light.position.set(-7,15,8);
light.castShadow = true;
light.shadow.mapSize.set(2048,2048);
Object.assign(light.shadow.camera, {left:-15,right:15,bottom:-15,top:15,near:.2,far:48});
light.shadow.camera.updateProjectionMatrix();
light.shadow.normalBias = .023;
light.shadow.bias = -.00028;
const kicker = new T.DirectionalLight('#f4deff', 3.1);
kicker.position.set(3,4,-3);
const floor = new T.Mesh(new T.PlaneGeometry(100,100), new T.ShadowMaterial({color:'#150d20',opacity:.42}));
floor.rotation.x = -Math.PI/2;
floor.receiveShadow = true;
scene.add(light, kicker, floor, new T.HemisphereLight('#ffebfe','#b58294',.62));

const panel = document.querySelector('#screens');
panel.innerHTML = `<style>
body{background:radial-gradient(ellipse at 53% 46%,#91767e 0%,#5b495f 48%,#211a2c 100%);color:#fff2d6;font:15px system-ui;user-select:none}
canvas{cursor:grab;touch-action:none}canvas:active{cursor:grabbing}
header{position:fixed;left:4vw;top:6vh;pointer-events:none}
small{font:700 12px system-ui;letter-spacing:.18em;color:#ffe1af}
h1{font:normal clamp(36px,5.8vw,96px)/1 Georgia;letter-spacing:-.045em;margin:.14em 0}
p{margin:1.1em 0 0;line-height:1.55;opacity:.85}
button{cursor:pointer;border:0;background:none;color:inherit;border-radius:22px;font:600 clamp(13px,1.2vw,17px) system-ui;padding:.58em 1em}
nav,#freeze{position:fixed;background:#24192be6;border:1px solid #d69d7777;border-radius:32px;box-shadow:0 5px 21px #1b10214a}
nav{display:flex;justify-content:center;align-items:center;gap:3px;padding:5px;bottom:4vh;left:50%;transform:translateX(-50%)}
button:hover{background:#7a5966}button[aria-pressed=true]{color:#2a1423;background:#ffdb9d}
#freeze{right:4vw;top:6vh;min-width:7em}#freeze:hover{border-color:#ffdb9d}
@media(max-width:930px){nav{width:93vw;flex-wrap:wrap}button{padding:.52em .7em}p{display:none}}
</style>
<header><small>AIRBORNE &nbsp; / &nbsp; THE CAST</small><h1></h1>
<p>Drag to rotate<br>Scroll to zoom</p></header>
<button id="freeze">Pause</button>
<nav aria-label="Choose a puppet">${cast.map(k=>'<button data-kind="'+k+'">'+KIND[k].name+'</button>').join('')}</nav>`;
const freeze = document.querySelector('#freeze');
let actor, foe, turn, pitch, zoom, clock = 0, last = 0;
const still = new URLSearchParams(location.search).has('still');
let paused = still;
function placeCamera() {
  const [height, y, extent] = framing[foe.kind];
  const clearance = foe.kind === 'dragon' || foe.kind === 'hauler' ? 1.44 : .94;
  const d = extent * Math.max(1,clearance/camera.aspect) / (2*Math.tan(camera.fov*Math.PI/360)*zoom);
  const center = height + y - extent * .022;
  camera.position.set(-Math.cos(turn)*Math.cos(pitch)*d, center+Math.sin(pitch)*d,Math.sin(turn)*Math.cos(pitch)*d);
  camera.lookAt(0,center,0);
}
function draw(dt=0) {
  foe.t = clock;
  if (foe.kind === 'ram') {
    // Walk, brace the cannon, then let the recoil settle before walking again.
    const phase = clock % 5;
    foe.d = 31 - 4.4 * Math.min(phase, 2.25);
    foe.timer = Math.max(0, phase - 2.25) % 2.1;
    foe.fired = phase >= 4.35;
    foe.wind = Math.max(0, (foe.timer - .85) / 1.25);
    foe.s = phase < 2.25 ? 'in' : foe.wind ? 'tell' : 'aim';
  }
  if (foe.kind === 'hauler') {
    const phase = clock % 6;
    // Let the viewer inspect both the pin and the folded legs at any angle.
    foe.wind = Math.max(0, 1 - Math.abs(4 - phase));
    foe.s = foe.wind ? 'tell' : 'in';
  }
  actor.pose(foe,twos(clock));
  actor.tick(dt,foe);
  placeCamera();
  renderer.render(scene,camera);
}
function select(kind) {
  if (actor) {
    scene.remove(actor.root);
    actor.dispose?.();
  }
  turn = kind === 'dragon' ? .29 : .60;
  pitch = .17;
  zoom = 1;
  clock = 0;
  foe = {id:1,kind,p:new T.Vector3(0,framing[kind][0],0),v:new T.Vector3(),a:0,d:18,yaw:0,s:'in',
    wind:0,flash:0,pull:0,sail:kind==='floater',load:kind==='dragon'?'bomb':kind==='hauler'?'ram':null,
    crew:kind==='brute',leaving:false,stuck:false,t:0,seed:0};
  actor = makeActor({renderer, scene, kind, foe, size:1024});
  actor.root.position.copy(foe.p);
  scene.add(actor.root);
  panel.querySelector('h1').textContent = KIND[kind].name;
  for (const b of panel.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed',b.dataset.kind===kind);
  draw();
}
function fit() {
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect = innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  if (actor) draw();
}
function run() {
  freeze.textContent = paused ? 'Resume' : 'Pause';
  renderer.setAnimationLoop(paused ? null : now => {
    const dt = Math.min(.05, (now-last) / 1000);
    last = now;
    clock += dt;
    draw(dt);
  });
}
panel.addEventListener('click', e => {
  if (e.target.dataset.kind) select(e.target.dataset.kind);
  if (e.target===freeze) { paused=!paused; run(); }
});
canvas.addEventListener('pointerdown',e=>canvas.setPointerCapture(e.pointerId));
canvas.addEventListener('pointermove',e=>{
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  turn += e.movementX*.009;
  pitch = T.MathUtils.clamp(pitch+e.movementY*.006,-.18,1.1);
  if (paused) draw();
});
canvas.addEventListener('wheel',e=>{
  zoom = T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.75,2.6);
  if (paused) draw();
});
addEventListener('resize',fit);
document.title = 'Airborne · The Cast';
fit();
select('hauler');
run();
document.body.classList.add('ready');
