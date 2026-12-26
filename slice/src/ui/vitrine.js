// One puppet on a turntable, under the lamp of a workshop. The same bodies as in play, in a small room of their own, drawn by the same renderer.
// Lamps, fog and shadows are of the same kinds and numbers as on the clearing, so the graphics card needs no new programs for it.
import * as T from 'three';
import { makeActor } from '../actors/index.js';
import { ARRIVAL, enter } from '../actors/boss/entrance.js';
import { makeAntics } from '../actors/antics.js';
import { follow, remember } from '../actors/farewell.js';
import { makeStruck } from '../actors/struck.js';
import { KIND } from '../core/config.js';
import { clamp, ease } from '../core/math.js';
import { makeWorld, twos } from '../sim/world.js';
import { makeRandom } from '../core/math.js';
import { warnings } from './warnings.js';

// How high it stands or flies, where the middle of the body is above the table, and how much room it needs.
const FRAME = {
  floater: [3.2, 4.6, 10.4], runner: [2, 2.3, 8], captain: [2, 2.5, 8.2], glider: [4, 4.2, 10], brute: [2, 4.2, 14.2], packer: [2, 4.2, 14], hauler: [7, 6.2, 17], ram: [2, 2.8, 11],
  dragon: [6, 5.8, 18], roof: [2, 3.4, 13], digger: [2, 2.5, 10], piper: [2, 4.3, 14.6], netter: [5, 5, 13],
  airship: [10, 14.5, 49], tower: [2, 14.5, 44], kite: [9, 11, 46], double: [2, 8, 33],
};
const AWAY = 20; // the rules only let somebody be silly who is far from the nose
const BY = ['goop', 'acid', 'snipe', 'return', 'bomb', 'fizz'];
const HOME = 1.45, BACK = 0.5, FALL = 4.6, SHOW = 1.9; // seconds of a farewell that fit on the table · to step back onto it · of a boss coming down · of a gag
const LAZY = 0.32, REST = 4; // how fast the table turns by itself, and how long it waits after somebody has touched it
const LIFT = 0.045; // everything stands a little higher than the middle, below it is the row of portraits
const FRONT = 0.6; // the angle from which everybody looks best, and from which every act is played
const NOSE = new T.Vector3(8, 6, 0);

function cloth(renderer) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), rand = makeRandom(5);
  g.fillStyle = '#b9a4b4'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { g.strokeStyle = i % 2 ? '#ffffff20' : '#3a183024'; g.lineWidth = 0.6 + rand(1.2); const x = rand(512), y = rand(512), a = rand(6.3); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke(); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
}

function room(scene, renderer) {
  scene.background = new T.Color('#2c1433'); scene.fog = new T.Fog('#2c1433', 60, 190);
  const sky = new T.HemisphereLight('#ffe9f6', '#5a2f52', 0.7), lamp = new T.DirectionalLight('#ffe6c4', 4.2), rim = new T.DirectionalLight('#e6c9ff', 2.6);
  lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.normalBias = 0.03; lamp.shadow.bias = -0.0003;
  scene.add(sky, lamp, lamp.target, rim, rim.target);
  const felt = cloth(renderer), of = (color, repeat, more) => { const map = felt.clone(); map.repeat.set(repeat, repeat); return new T.MeshStandardMaterial({ color, map, roughness: 0.95, ...more }); };
  // A curtain with real folds, one figure high per unit. It hangs still, and somebody has left a warm pool of light on it, which is dyed into the cloth.
  const folds = new T.PlaneGeometry(9, 3.4, 420, 24), at = folds.attributes.position, glow = new Float32Array(at.count * 3), warm = new T.Color('#c07fb4'), deep = new T.Color('#3f1d58'), dye = new T.Color();
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i) + 1.7;
    at.setZ(i, 0.05 * Math.sin(x * 26 + 1.4 * Math.sin(x * 3)) + 0.03 * Math.sin(x * 9 + 1));
    dye.copy(deep).lerp(warm, Math.exp(-(x * x) / 1.1 - ((y - 0.62) ** 2) / 0.5) * 0.85).toArray(glow, i * 3);
  }
  folds.setAttribute('color', new T.BufferAttribute(glow, 3)); folds.translate(0, 1.7, 0); folds.computeVertexNormals();
  const curtain = new T.Mesh(folds, of('#ffffff', 9, { vertexColors: true })); curtain.rotation.y = -Math.PI / 2; curtain.receiveShadow = true;
  const ground = new T.Mesh(new T.PlaneGeometry(400, 400), of('#6b3a62', 40)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  // The turntable: a slice of a branch, a round of felt on top, and pins around the edge that show that it moves.
  const table = new T.Group(), bark = new T.MeshStandardMaterial({ color: '#8a5236', roughness: 0.8 }), brass = new T.MeshStandardMaterial({ color: '#e8b063', roughness: 0.32, metalness: 0.75 });
  const plate = new T.Mesh(new T.CylinderGeometry(1, 1.05, 0.16, 72), bark), top = new T.Mesh(new T.CylinderGeometry(0.93, 0.93, 0.02, 72), of('#8f6d9a', 3)); plate.position.y = -0.1; top.position.y = -0.012;
  const pins = new T.InstancedMesh(new T.SphereGeometry(0.02, 12, 8), brass, 24), m = new T.Matrix4(); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; pins.setMatrixAt(i, m.makeTranslation(Math.cos(a) * 0.965, -0.016, Math.sin(a) * 0.965)); }
  for (const x of [plate, top, pins]) { x.castShadow = x.receiveShadow = true; table.add(x); }
  scene.add(curtain, ground, table);
  return {
    table,
    /** Everything is as large as whoever stands on it needs. */
    fit(size) {
      table.scale.setScalar(size * 0.46); ground.position.y = -size * 0.083; curtain.position.set(size * 1.25, ground.position.y, 0); curtain.scale.setScalar(size);
      lamp.position.set(-size * 0.9, size * 1.5, -size * 0.75); rim.position.set(size, size * 0.8, size * 0.9);
      Object.assign(lamp.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: size * 4 }); lamp.shadow.camera.updateProjectionMatrix();
      scene.fog.near = size * 2.2; scene.fog.far = size * 7;
    },
    /** 1 everything lit, 0 the evening before the introduction. */
    light(k) { lamp.intensity = 1.3 + 2.9 * k; sky.intensity = 0.35 + 0.35 * k; },
  };
}

export function makeVitrine({ renderer, set }) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(29, 1, 0.5, 400), stage = room(scene, renderer), seat = new T.Group(), bodies = new Map(), dry = new T.PerspectiveCamera();
  scene.environment = set.environment; scene.add(seat);
  let kind = '', body = null, foe = null, world = null, antics = null, act = { id: 'idle', t: 0 }, bye = null, seed = 0, t = 0;
  let turn = FRONT, tilt = 0.14, zoom = 1, spin = 0, idle = REST, front = null, known = true, frame = FRAME.runner;

  const person = () => ({ id: 1, kind, p: new T.Vector3(AWAY, frame[0], 0), v: new T.Vector3(), old: new T.Vector3(), a: 0, d: AWAY, yaw: 0, y: frame[0], s: 'in', wind: 0, flash: 0, pull: 0, up: 1, roof: kind === 'roof' ? 1 : 0, timer: 1, t: 1, seed: ++seed * 0.37, sail: kind === 'floater', load: { dragon: 'bomb', hauler: 'ram' }[kind] ?? null, crew: kind === 'brute', leaving: false, stuck: false });
  /** A boss comes with parts that only the rules can put in their places. So a real evening is begun, without guests, and stopped the moment it stands there. */
  function boss() {
    world = makeWorld({ level: kind, seed: 2, mode: 'gentle' }); world.start();
    for (let i = 0; i < 900 && !(world.boss && !(world.boss.foe.limp > 0)); i++) step(1 / 30);
    return world.boss.foe;
  }
  function step(dt) { world.health = world.maxHealth; world.step(dt, { x: 0, y: 0 }, dry); world.events.length = 0; world.foes = world.foes.filter((e) => e.boss); for (const list of ['throws', 'splats', 'shots']) world[list].length = 0; }

  function show(next, isKnown) {
    if (body) { seat.remove(body.root); if (KIND[kind].boss) { body.dispose?.(); bodies.delete(kind); } }
    kind = next; frame = FRAME[kind]; known = isKnown; world = null; t = 0; zoom = 1; tilt = 0.14; turn = FRONT; front = null; spin = 0; bye = null;
    foe = KIND[kind].boss ? boss() : person();
    body = bodies.get(kind) ?? makeActor({ scene, renderer, kind, foe, size: 1024 }); bodies.set(kind, body);
    body.full ??= body.root.scale.x; body.struck ??= makeStruck(body.root); body.struck.rest();
    seat.add(body.root); stage.fit(frame[2]); play('idle');
  }
  function play(id) {
    antics = makeAntics(); bye = null; act = { id, t: 0 };
    if (id !== 'idle') { front = FRONT + Math.round((turn - FRONT) / (2 * Math.PI)) * 2 * Math.PI; idle = 0; } // nobody performs with the back to the audience
    if (!KIND[kind].boss) { const p = person(); if (id === 'idle') p.seed = foe.seed; foe = p; }
    else if (id === 'defeat') foe = { ...foe, parts: foe.parts.map((x) => ({ ...x, p: x.p.clone(), open: 0 })), s: 'in', wind: 0, flash: 0, limp: 0, down: 0 };
    else { if (foe.down !== undefined) { const was = kind; show(was, known); act = { id, t: 0 }; } if (id === 'warning') for (let i = 0; i < 900 && !(foe.wind > 0.04); i++) step(1 / 30); }
    if (id === 'hit') { foe.flash = 1; body.struck.hit(foe, NOSE); }
    if (id === 'defeat' && !foe.boss) bye = remember(foe, BY[seed % BY.length]);
    // A gag comes when it wants to. Here it is told to want to at once: another one every time, and the dance when the intruder is nearly beaten.
    if (id === 'gag' || id === 'dance') { antics.plan({ foes: [foe], state: 'title' }, t); Object.assign(antics.now.get(foe.id), { turn: seed, next: t - 9 }); antics.plan({ foes: [foe], state: 'play', health: id === 'dance' ? 1 : 6, maxHealth: 6 }, t); }
    if (id === 'shock') { antics.on({ type: 'gulp', foe: { p: foe.p } }); antics.plan({ foes: [foe], state: 'title' }, t); }
  }

  function pose(dt) {
    const time = twos(t), { root, full } = body;
    root.position.copy(foe.p); root.rotation.set(0, foe.yaw, 0); root.scale.setScalar(full);
    foe.flash = Math.max(0, foe.flash - dt * 4);
    if (foe.boss) {
      if (act.id === 'warning') { step(dt); if (act.t > 0.5 && !(foe.wind > 0)) act = { id: 'idle', t: 0 }; }
      if (act.id === 'defeat') { foe.down += dt; if (foe.down > FALL) { show(kind, known); return pose(0); } }
      const e = act.id === 'entrance' && act.t < ARRIVAL ? Object.create(foe, { t: { value: act.t } }) : foe;
      // It argues, swings and turns while the rules run. On the table it stays in the middle.
      const mid = foe.kind === 'kite' && act.id !== 'defeat' ? foe.parts.reduce((sum, x) => sum.add(x.p), new T.Vector3()).divideScalar(foe.parts.length) : foe.p; // the longest one turns around its waist
      seat.position.set(-mid.x, 0, -mid.z); root.position.copy(foe.p); root.rotation.y = foe.yaw;
      body.pose(e, time); body.tick(dt, e); body.struck.apply(dt); enter(root, e);
      if (act.id === 'entrance' && act.t > ARRIVAL) act = { id: 'idle', t: 0 };
      return;
    }
    seat.position.set(-AWAY, 0, 0); foe.t = 1 + act.t;
    if (bye) {
      if (bye.age < HOME) { follow(bye, Math.min(dt, HOME - bye.age), root, full); body.pose(bye.ghost, time); body.tick(dt, bye.ghost); return; }
      bye = null; play('idle'); act.t = -BACK;
    }
    if (act.id === 'warning') { if (!warnings(foe, act.t)) play('idle'); }
    if (act.id === 'hit') { foe.daze = act.t > 0.12 && act.t < 1.5 ? 1 : 0; if (act.t > 1.6) act = { id: 'idle', t: 0 }; }
    if ((act.id === 'gag' || act.id === 'dance' || act.id === 'shock') && act.t > SHOW) act = { id: 'idle', t: 0 };
    if (kind === 'digger') foe.up = clamp(1 + act.t / BACK);
    root.position.copy(foe.p); body.pose(foe, time); body.tick(dt, foe); antics.play(foe, body, time);
    // Back on the table after having left it: a small hop, or up through the floor.
    if (act.t < 0 && kind !== 'digger') { const u = clamp(1 + act.t / BACK); root.scale.multiplyScalar(ease(Math.min(1, u * 1.6))); root.position.y += 2.2 * Math.sin(Math.PI * u); }
    body.struck.apply(dt);
  }

  /** Whoever has not been introduced is cut out of black paper: first the room without him, then him alone, with next to no exposure. */
  function outline() {
    const { background } = scene, { autoClear } = renderer, others = scene.children.filter((x) => x.isMesh || x === stage.table);
    seat.visible = false; renderer.render(scene, camera); seat.visible = true;
    for (const x of others) x.visible = false; scene.background = null; renderer.autoClear = false; renderer.clearDepth(); renderer.toneMappingExposure = 0.004;
    renderer.render(scene, camera);
    for (const x of others) x.visible = true; scene.background = background; renderer.autoClear = autoClear;
  }

  const api = {
    show, play,
    get act() { return act.id; }, get kind() { return kind; },
    /** In radians and in shares. Whoever touches the table stops it for a while. */
    turn(x, y = 0) { spin = x * 14; turn += x; front = null; tilt = clamp(tilt + y, -0.05, 1.05); idle = 0; },
    zoom(by) { zoom = clamp(zoom * by, 0.75, 2.8); idle = Math.min(idle, REST - 1.5); },
    draw(dt, shift = 0) {
      if (!body) return;
      t += dt; act.t += dt; idle += dt; spin *= Math.exp(-dt * 5);
      if (idle > REST) { front = null; turn += LAZY * Math.min(1, idle - REST) * dt; }
      turn += spin * dt;
      if (front !== null) turn += (front - turn) * (1 - Math.exp(-dt * 7));
      stage.light(known ? 1 : 0);
      pose(dt);
      stage.table.rotation.y = turn; seat.position.applyAxisAngle(T.Object3D.DEFAULT_UP, turn); seat.rotation.y = turn;
      const { width, height } = renderer.domElement, d = frame[2] / (2 * Math.tan((camera.fov * Math.PI) / 360)) / zoom, y = frame[1] * (0.92 - 0.1 * (zoom - 1));
      camera.aspect = width / height; camera.setViewOffset(width, height, width * shift, height * LIFT, width, height);
      camera.position.set(-Math.cos(tilt) * d, y + Math.sin(tilt) * d, 0); camera.lookAt(0, y, 0);
      const exposure = renderer.toneMappingExposure; renderer.toneMappingExposure = 1; renderer.shadowMap.needsUpdate = true;
      if (known) renderer.render(scene, camera); else outline();
      renderer.toneMappingExposure = exposure;
    },
    /** The next visitor finds an empty table. Small puppets are kept, a boss is too large to be stored. */
    clear() { if (body) seat.remove(body.root); if (kind && KIND[kind].boss) { body.dispose?.(); bodies.delete(kind); } body = null; kind = ''; world = null; },
  };
  return api;
}
