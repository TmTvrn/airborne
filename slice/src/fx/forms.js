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

// Keep the core slightly darker than the meniscus. Single opaque pass, even over other drops.
export function jelly() {
  const mat = new T.MeshStandardMaterial({ roughness: .19 });
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = 1.0 - max(0., dot(normal, normalize(vViewPosition)));
      float shine = max(0., dot(normal, normalize(vec3(-.31,.68,.68))));
      outgoingLight = outgoingLight * .67 + diffuseColor.rgb * (.23 + 1.64 * rim * rim)
        + vec3(1.,1.,.72) * (.62 * pow(rim, 6.) + .9 * pow(shine, 54.));
      #include <opaque_fragment>`);
  };
  return mat;
}

export function puddle() {
  // A raised lip around the live footprint, then a scalloped skirt with little lobes.
  const p = [], c = [], index = [], n = 56;
  for (const [r, y, tint] of [[0,.68,'#567409'], [.58,.46,'#70920d'], [.87,.53,'#8db817'],
    [.94,.8,YOU], [1,.32,'#9bc609'], [1.01,-.9,'#568206']]) {
    const color = new T.Color(tint);
    for (let i = 0; i < n; i++) {
      const a = i * 2 * PI / n;
      const wobble = .034 * sin(7*a) + .025 * cos(11*a) + .078 * sin(4*a) ** 8;
      const radius = r * (1 + wobble);
      const j = p.length / 3, k = i === n - 1 ? j - n + 1 : j + 1;
      p.push(cos(a)*radius, y*(1+wobble*3), sin(a)*radius);
      c.push(...color);
      if (j >= n) index.push(j-n, k, j, j-n, k-n, k);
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
