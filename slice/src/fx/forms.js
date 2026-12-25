// Shapes shared by all instances of a kind. All highlights respond to the camera or lights.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RED, YOU } from '../core/config.js';
import { PI, UP, V, cos, sin, sqrt } from '../core/math.js';

export function batches(scene) {
  const all = [], color = new T.Color(), stamp = new T.Object3D();
  function batch(name, capacity, geo, material) {
    const mesh = new T.InstancedMesh(geo, material, capacity);
    mesh.count = 0;
    mesh.name = 'FX ' + name;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    all.push(mesh);
    scene.add(mesh);
    return (p, x, y, z, tint, axis, roll = 0) => {
      if (mesh.count >= capacity) return;
      stamp.position.copy(p);
      stamp.scale.set(x, y, z);
      if (axis) stamp.quaternion.setFromUnitVectors(UP, axis);
      else stamp.quaternion.identity();
      if (roll) stamp.rotateY(roll);
      stamp.updateMatrix();
      if (tint != null) mesh.setColorAt(mesh.count, color.set(tint));
      mesh.setMatrixAt(mesh.count++, stamp.matrix);
    };
  }
  return {
    batch,
    begin() { for (const m of all) m.count = 0; },
    end() {
      for (const m of all) {
        m.visible = m.count > 0;
        if (!m.visible) continue;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
  };
}

// The reflection is the same softbox that shows up in the glass and eyes.
// Simulate the longer light path at the lip without a second refraction pass.
export function jelly() {
  const mat = new T.MeshPhysicalMaterial({
    roughness: .20, clearcoat: .62, clearcoatRoughness: .13, ior: 1.4,
  });
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      vec3 amberGreen = vec3(1.06, .99, .48);
      outgoingLight = outgoingLight * .78 +
        diffuseColor.rgb * (.18 + 1.65 * rim * rim) * amberGreen
        + vec3(.85,1.,.54) * (.54 * pow(rim, 6.));
      #include <opaque_fragment>`);
  };
  return mat;
}

export function puddle() {
  // One center vertex prevents a ring of coincident, differently lit points.
  // The body settles in small waves while a raised edge catches the key.
  const p = [0,.54,0], c = [...new T.Color('#658807')], index = [], n = 56;
  for (const [r, y, tint] of [[.22,.43,'#638908'], [.44,.56,'#79a30b'], [.58,.42,'#63860c'],
    [.76,.49,'#7eab12'], [.87,.57,'#8ec112'], [.94,.86,YOU], [1,.32,'#9bc609'], [1.01,-.9,'#568206']]) {
    const color = new T.Color(tint);
    const start = p.length / 3;
    for (let i = 0; i < n; i++) {
      const a = i * 2 * PI / n;
      const wobble = .034 * sin(7*a) + .025 * cos(11*a) + .078 * sin(4*a) ** 8;
      const wave = .08 * sin(4*a + r*14) + .09 * cos(7*a - 8*r);
      const radius = r * (1 + wobble);
      const j = start + i, k = start + (i+1) % n;
      p.push(cos(a)*radius, y*(1+wobble*2) + wave, sin(a)*radius);
      const gleam = 1 + .78 * wave;
      c.push(color.r * gleam, color.g * gleam, color.b * gleam);
      if (start === 1) index.push(0, k, j);
      else index.push(j-n, k, j, j-n, k-n, k);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// A woven seed pod bound in three cords. Thorn tips reach the collision radius.
export function burr() {
  const parts = [];
  function part(geo, tint) {
    const colors = [], color = new T.Color(tint);
    for (let i = 0; i < geo.attributes.position.count; i++) colors.push(...color);
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    parts.push(geo);
  }
  part(new T.SphereGeometry(.69, 12, 8), '#902336');
  for (let i = 0; i < 3; i++) {
    part(new T.TorusGeometry(.685, .048, 4, 20).rotateX(.32).rotateY(PI*i/3), '#cc8055');
  }
  for (let i = 0; i < 14; i++) {
    const y = (i+.5)/7-1, r = sqrt(1-y*y), a = i * 2.4;
    const q = new T.Quaternion().setFromUnitVectors(UP, V(cos(a)*r, y, sin(a)*r));
    part(new T.ConeGeometry(.18,.4,5).translate(0,.8,0).applyQuaternion(q), RED);
  }
  return mergeGeometries(parts);
}
