// The neighbours who leave their seats. The same round people as in the galleries, with legs. All of them are one draw,
// the graphics card swings arms and legs from four numbers each.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, abs, makeRandom, max, sin } from '../core/math.js';
import { skin } from '../skin/index.js';
import { makeProps } from './props.js';

export const FOLK = 12;
const INK = '#291333';

// Limbs carry the number of their joint: 1, 2 arms (left, right as they see it), 3, 4 legs. The pivot goes along.
function person() {
  const parts = [], color = new T.Color();
  const add = (g, tint, limb = 0, pivot = [0, 0, 0]) => {
    const n = g.attributes.position.count, colors = new Float32Array(n * 3), joint = new Float32Array(n * 4); color.set(tint);
    for (let i = 0; i < n; i++) { color.toArray(colors, i * 3); joint.set([...pivot, limb], i * 4); }
    g.setAttribute('color', new T.BufferAttribute(colors, 3)); g.setAttribute('joint', new T.BufferAttribute(joint, 4)); parts.push(g.index ? g.toNonIndexed() : g);
  };
  const ball = (x, y, z, a, b, c, w = 7, h = 5) => new T.SphereGeometry(1, w, h).scale(a, b, c).translate(x, y, z);
  add(ball(0, 1.05, 0, 0.48, 0.63, 0.43, 9, 6), '#ffffff');
  add(ball(0, 1.08, 0.4, 0.12, 0.05, 0.06, 6, 3), INK);
  for (const s of [-1, 1]) {
    add(ball(0.19 * s, 1.28, 0.37, 0.075, 0.09, 0.065, 5, 4), INK);
    add(new T.ConeGeometry(0.11, 0.54, 4).rotateZ(-s * 0.5).translate(0.28 * s, 1.78, 0), '#ffffff');
    const arm = s < 0 ? 1 : 2, leg = s < 0 ? 3 : 4;
    add(ball(0.5 * s, 0.86, 0.02, 0.11, 0.3, 0.11, 5, 4), '#ffffff', arm, [0.46 * s, 1.1, 0]);
    add(ball(0.2 * s, 0.32, 0, 0.12, 0.3, 0.12, 5, 4), '#e6d6e6', leg, [0.2 * s, 0.56, 0]);
    add(ball(0.2 * s, 0.07, 0.07, 0.15, 0.08, 0.2, 5, 3), '#7d6488', leg, [0.2 * s, 0.56, 0]);
  }
  return mergeGeometries(parts);
}

export function makeFolk(scene) {
  const geometry = person(), gait = new T.InstancedBufferAttribute(new Float32Array(FOLK * 4), 4).setUsage(T.DynamicDrawUsage); // step, how far the legs go, left arm, right arm
  geometry.setAttribute('gait', gait);
  const material = skin('wool').clone(); material.vertexColors = true;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 joint, gait;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (joint.w > .5) {
          float swing = joint.w < 2.5 ? mix(gait.z, gait.w, step(1.5, joint.w)) + gait.y * .6 * sin(gait.x) * (joint.w < 1.5 ? -1. : 1.) : gait.y * sin(gait.x) * (joint.w < 3.5 ? 1. : -1.);
          vec3 arm = transformed - joint.xyz; float c = cos(swing), s = sin(swing);
          transformed = joint.xyz + vec3(arm.x, arm.y * c + arm.z * s, arm.z * c - arm.y * s);
        }`);
  };
  const mesh = new T.InstancedMesh(geometry, material, FOLK), props = makeProps(scene), rnd = makeRandom(17), color = new T.Color();
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(FOLK * 3).fill(1), 3);
  mesh.name = 'Neighbours on foot'; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.count = 0; scene.add(mesh);
  // arms: 0 hangs down, 1.6 points forward, 3 is up in the air
  const people = Array.from({ length: FOLK }, (_, i) => ({ i, on: false, p: V(), yaw: 0, lean: 0, roll: 0, up: 0, squash: 0, size: 1.7 * (0.85 + rnd(0.3)), step: rnd(6), run: 0, arms: [0, 0], blind: false }));
  const stamp = new T.Object3D(), tool = new T.Object3D(), m = new T.Matrix4();

  return {
    mesh, props, people,
    /** Puts them into the coats of the place, half a tone duller than whoever sits. */
    dress(coats) { people.forEach((f) => { color.set(coats[f.i % coats.length]).multiplyScalar(0.82); mesh.setColorAt(f.i, color); }); mesh.instanceColor.needsUpdate = true; },
    begin() { props.begin(); },
    /** Something in the hands or on the head of one of them: where it is, seen from their feet, and how it is turned. */
    hold(f, name, at, turn = [0, 0, 0], size = 1) {
      place(f); tool.position.set(...at); tool.rotation.set(...turn); tool.scale.setScalar(size); tool.updateMatrix(); props.put(name, m.multiplyMatrices(stamp.matrix, tool.matrix));
    },
    /** Something that stands or lies by itself. `size` is a number or [x, y, z]. */
    lay(name, p, yaw = 0, size = 1, pitch = 0, roll = 0) {
      tool.position.copy(p); tool.rotation.set(pitch, yaw, roll, 'YXZ'); if (Array.isArray(size)) tool.scale.set(...size); else tool.scale.setScalar(size); tool.updateMatrix(); props.put(name, tool.matrix); tool.rotation.order = 'XYZ';
    },
    /** Tape, rope and garland reach from a to b. */
    span(name, a, b, wide = 1) { tool.position.copy(a); tool.up.set(0, 1, 0); tool.lookAt(b); tool.scale.set(wide, wide, max(0.01, a.distanceTo(b))); tool.updateMatrix(); props.put(name, tool.matrix); },
    end() {
      let any = false;
      for (const f of people) {
        if (f.on && !f.blind) { place(f); any = true; gait.setXYZW(f.i, f.step, f.run, ...f.arms); } else stamp.matrix.makeScale(0, 0, 0);
        mesh.setMatrixAt(f.i, stamp.matrix);
      }
      mesh.count = FOLK; mesh.visible = any; mesh.instanceMatrix.needsUpdate = gait.needsUpdate = true; props.end();
    },
  };
  function place(f) {
    stamp.position.copy(f.p); stamp.position.y += f.up + f.run * 0.16 * abs(sin(f.step)); stamp.rotation.set(f.lean, f.yaw, f.roll, 'YXZ');
    stamp.scale.set(f.size * (1 + f.squash * 0.4), f.size * (1 - f.squash), f.size * (1 + f.squash * 0.4)); stamp.updateMatrix();
  }
}
