// One creature in the gray room: actor.html?kind=brute&s=tell&wind=.5&yaw=.6&t=1.2 . Without t it moves.
import * as T from 'three';
import { makeActor } from '../src/actors/index.js';
import { KIND } from '../src/core/config.js';
import { V } from '../src/core/math.js';
import { studio } from '../src/skin/studio.js';
// The same twelve poses a second as in play, without pulling the rules in.
const twos = (t) => Math.floor(t * 12) / 12;
const ask = new URLSearchParams(location.search), num = (k, d) => (ask.has(k) ? Number(ask.get(k)) : d), renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, 0.1, 200);
document.body.append(renderer.domElement); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NeutralToneMapping; scene.background = new T.Color('#7b7a79');
studio(renderer, scene, .7);
const sun = new T.DirectionalLight('#fff3dc', 3); sun.position.set(-8, 14, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 }); scene.add(sun, new T.HemisphereLight('#fff', '#777', 0.8));
const floor = new T.Mesh(new T.PlaneGeometry(80, 80), new T.MeshStandardMaterial({ color: '#7b7a79', roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const kind = ask.get('kind') ?? 'brute', k = KIND[kind] ?? { size: 2 }, high = kind === 'floater' ? 4 : k.fly ? 6 : 2, foe = { id: 1, kind, p: V(0, high), v: V(-num('speed', 5)), yaw: 0, s: ask.get('s') ?? 'in', wind: num('wind', 0), flash: num('flash', 0), pull: 0, sail: kind === 'floater', load: ask.get('load') ?? (kind === 'dragon' ? 'basket' : kind === 'hauler' ? 'ram' : null), crew: kind === 'brute', leaving: false, stuck: false, t: 0, seed: 0 };
// Any other value of a foe can be typed into the address too: roof=.4, up=.5, away=.3, roll=1.
for (const [key, value] of ask) if (!['kind', 'yaw', 'far', 'size', 'speed', 'pitch', 'roll'].includes(key)) foe[key] = Number.isNaN(Number(value)) ? value : Number(value);
const actor = makeActor({ renderer, scene, kind, foe, size: num('size', 2048) }); actor.root.position.copy(foe.p); scene.add(actor.root);
const look = (yaw, pitch = num('pitch', 0.15)) => { const d = num('far', k.size * 11), y = high + k.size * 0.4; camera.position.set(-Math.cos(yaw) * Math.cos(pitch) * d, y + Math.sin(pitch) * d, Math.sin(yaw) * Math.cos(pitch) * d); camera.lookAt(0, y, 0); };
actor.root.rotation.z = num('roll', 0);
const draw = (t, dt = 1 / 60) => { foe.t = t; actor.pose(foe, twos(t)); actor.tick(dt, foe); renderer.render(scene, camera); };
const fit = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', fit); fit(); look(num('yaw', 0.6)); draw(num('t', 0));
if (!ask.has('t')) { let turn = num('yaw', 0.6); addEventListener('pointermove', (e) => { if (e.buttons) { turn += e.movementX * 0.01; look(turn); } }); renderer.setAnimationLoop((n) => draw(n / 1000)); }
window.bench = { foe, actor, look, draw, scene, camera, renderer, T }; document.body.classList.add('ready');
