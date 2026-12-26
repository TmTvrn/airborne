// Shapes shared by all instances of a kind. All highlights respond to the camera or lights.
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RED, YOU } from '../core/config.js';
import { PI, UP, V, cos, sin, sqrt } from '../core/math.js';

export function batches(scene) {
  const all = [], known = new Map(), stamp = new T.Object3D();
  // Reading a color from its name for every drop is slow, there are only a few of them.
  const color = (tint) => { if (tint.isColor) return tint; if (!known.has(tint)) known.set(tint,new T.Color(tint)); return known.get(tint); };
  /** `plain` ones are never dyed. All others get their colors now, so that the first drop does not need another shader. */
  function batch(name, capacity, geo, material, plain = false) {
    const mesh = new T.InstancedMesh(geo, material, capacity);
    if (!plain) mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity*3).fill(1), 3);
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
      if (tint != null) mesh.setColorAt(mesh.count, color(tint));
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
/** 1 when somebody has blown out all the lights: then goop shines by itself. */
export const DARKNESS = { value: 0 };
/** Lime by itself. With `dyed` the rim keeps the color of whoever it belongs to. */
export function jelly(dyed = false) {
  const mat = new T.MeshPhysicalMaterial({
    roughness: .20, clearcoat: .62, clearcoatRoughness: .13, ior: 1.4,
  });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uDark = DARKNESS;
    shader.fragmentShader = 'uniform float uDark;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      vec3 edge = ${dyed ? 'vec3(1.)' : 'vec3(1.06, .99, .48)'};
      outgoingLight = outgoingLight * .78 +
        diffuseColor.rgb * (.18 + 1.65 * rim * rim) * edge
        + ${dyed ? 'mix(vec3(1.), diffuseColor.rgb, .4)' : 'vec3(.85,1.,.54)'} * (.54 * pow(rim, 6.));
      outgoingLight += uDark * .85 * diffuseColor.rgb;
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'jelly' + dyed;
  return mat;
}

/** Puddles that touch run together: where one lies inside another its lip is gone, and the floor is covered only once. */
export function pooled(most) {
  const mat = jelly(), base = mat.onBeforeCompile, uPools = { value: Array.from({ length: most }, () => new T.Vector3()) }, uCount = { value: 0 };
  Object.assign(mat,{ vertexColors: true, transparent: true, depthWrite: false });
  mat.onBeforeCompile = shader => {
    base(shader); Object.assign(shader.uniforms,{ uPools, uCount });
    shader.vertexShader = shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vSpot; flat varying int vMine;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSpot = (modelMatrix * instanceMatrix * vec4(position, 1.)).xz; vMine = gl_InstanceID;');
    shader.fragmentShader = `uniform vec3 uPools[${most}]; uniform int uCount; varying vec2 vSpot; flat varying int vMine;\n` + shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      for (int i = 0; i < uCount; i++) if (i != vMine) {
        float q = distance(vSpot, uPools[i].xy) / uPools[i].z;
        if (q < .77 && i < vMine || q < (i < vMine ? .9 : .8) && vColor.a > .7) discard;
      }`);
  };
  mat.customProgramCacheKey = () => 'pooled'+most;
  return { mat, tell(splats) { uCount.value = Math.min(most,splats.length); for (let i = 0; i < uCount.value; i++) uPools.value[i].set(splats[i].p.x,splats[i].p.z,splats[i].r); } };
}

// A skin of goop, not a cushion: thin and dark in the middle where feet and warnings have to read, with one thick bright lip.
export function puddle() {
  // One center vertex prevents a ring of coincident, differently lit points.
  // The body settles in small waves while a raised edge catches the key. The fourth number is how much it covers.
  const p = [0,.24,0], c = [...new T.Color('#3f7408'),.46], index = [], n = 56;
  for (const [r, y, tint, cover] of [[.22,.20,'#3d7008',.47], [.44,.26,'#4d8509',.52], [.62,.22,'#50890a',.56],
    [.78,.30,'#6fa70a',.66], [.87,.48,'#96cb12',.88], [.94,.92,YOU,1], [1,.32,'#a9d810',1], [1.01,-.9,'#3c5e08',1]]) {
    const color = new T.Color(tint);
    const start = p.length / 3;
    for (let i = 0; i < n; i++) {
      const a = i * 2 * PI / n;
      const wobble = .034 * sin(7*a) + .025 * cos(11*a) + .078 * sin(4*a) ** 8;
      const wave = r < .8 ? .04 * sin(4*a + r*14) : .08 * sin(4*a + r*14) + .09 * cos(7*a - 8*r);
      const radius = r * (1 + wobble);
      const j = start + i, k = start + (i+1) % n;
      p.push(cos(a)*radius, y*(1+wobble*2) + wave, sin(a)*radius);
      const gleam = 1 + .78 * wave;
      c.push(color.r * gleam, color.g * gleam, color.b * gleam, cover);
      if (start === 1) index.push(0, k, j);
      else index.push(j-n, k, j, j-n, k-n, k);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 4));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// What a lump of goop becomes when it hits the floor: a thick ragged blot with fingers and three drops that got further. Radius about 1.
export function blot() {
  const p = [], index = [];
  function dome(x, z, size, high, n, fringe) {
    const rings = [[.45,.72],[.8,1],[.97,.62],[1.04,-.15]], start = p.length/3; p.push(x,.62*high,z);
    rings.forEach(([r,y],k) => { for (let i = 0; i < n; i++) {
      const a = i*2*PI/n, far = size*r*(1+fringe*r*r*(.5*sin(3*a+1)+.34*sin(5*a)+.4*max0(sin(7*a+2))**3));
      p.push(x+cos(a)*far,y*high*(1+.12*sin(4*a+k)),z+sin(a)*far);
      const j = start+1+k*n+i, m = start+1+k*n+(i+1)%n;
      if (!k) index.push(start,m,j); else index.push(j-n,m,j,j-n,m-n,m);
    } });
  }
  dome(0,0,1,1,22,.36);
  for (const [a,d,s] of [[.4,1.5,.24],[2.3,1.42,.17],[4.1,1.62,.2]]) dome(cos(a)*d,sin(a)*d,s,.7,7,0);
  const geo = new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(p,3)); geo.setIndex(index); geo.computeVertexNormals(); return geo;
}
const max0 = (x) => Math.max(0,x);

// Goop in the air: a head at the front and a thread that thins out behind it, bent a little so that no two look turned on a lathe. Moves along +y.
export function tear() {
  const line = [[0,1],[.5,.88],[.86,.56],[1,.12],[.86,-.4],[.5,-.95],[.25,-1.5],[.15,-2],[.2,-2.35],[.12,-2.62],[0,-2.75]].map(([x,y]) => new T.Vector2(x,y));
  const geo = new T.LatheGeometry(line,9), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), back = Math.min(0,y+.3); p.setX(i,p.getX(i)*(1+.1*sin(4*y))+.09*back*back); p.setZ(i,p.getZ(i)+.12*sin(2*back)); }
  geo.computeVertexNormals(); return geo;
}

// Whatever flies about dry is one of two things: a scrap of leaf, curled, or a tuft of cotton wool, which is what dust and smoke are made of here.
export function scrap() {
  const geo = new T.PlaneGeometry(2,2,2,4), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), wide = sqrt(Math.max(0,1-y*y))*(.92-.3*y); p.setXYZ(i,x*wide,y,.75*(x*wide)**2+.6*y*y-.4); }
  geo.computeVertexNormals(); return geo;
}
export function tuft() {
  const geo = mergeVertices(new T.IcosahedronGeometry(1,2).deleteAttribute('uv').deleteAttribute('normal')), p = geo.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p,i); v.multiplyScalar(.86+.1*sin(v.x*4+1)*cos(v.y*3)+.08*sin(v.z*4+v.y*2)+.02*sin(i*7)); p.setXYZ(i,v.x,v.y,v.z); }
  // Seen from above and from the front, so that the fibres run over it like over a ball of wool.
  geo.setAttribute('uv',new T.Float32BufferAttribute(Array.from({ length: p.count },(_,i) => [p.getX(i)*.5+p.getZ(i)*.3,p.getY(i)*.5-p.getZ(i)*.3]).flat(),2));
  geo.computeVertexNormals(); return geo;
}

// Small things made of several dyed pieces, merged into one shape.
function pieces() {
  const parts = [], color = new T.Color();
  return {
    part(geo, tint) {
      const colors = [];
      color.set(tint);
      for (let i = 0; i < geo.attributes.position.count; i++) colors.push(color.r, color.g, color.b);
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      parts.push(geo);
    },
    merge: () => mergeGeometries(parts),
  };
}

// A round fishing net of radius 1, belly first. The weights on the rim are red: they do the wrapping.
export function net() {
  const { part, merge } = pieces(), at = (a, r) => V(cos(a)*r, .32*(1-r*r), sin(a)*r);
  const cord = (points, r, tint, n) => part(new T.TubeGeometry(new T.CatmullRomCurve3(points), n, r, 4), tint);
  for (let i = 0; i < 14; i++) for (const s of [-1,1]) {
    cord([.04,.35,.68,1].map((r) => at(i*PI/7+s*r*.7,r)),.026,s > 0 ? '#7ff0c0' : '#e9f7e4',6);
  }
  cord(Array.from({length:33},(_,i) => at(i*PI/16,1)),.05,'#f7edd2',36);
  for (let i = 0; i < 14; i++) {
    const a = i*PI/7;
    part(new T.SphereGeometry(.13,6,5).translate(...at(a,1.06)),RED);
  }
  return merge();
}

// A spoonful of ground: lumps, one root, and thorns that came along.
export function clod() {
  const { part, merge } = pieces();
  part(new T.IcosahedronGeometry(.7,2),'#64405c');
  for (let i = 0; i < 9; i++) {
    const y = (i+.5)*2/9-1, r = sqrt(1-y*y), a = i*2.4;
    part(new T.IcosahedronGeometry(.22+.08*sin(i*4),1).translate(cos(a)*r*.62,y*.62,sin(a)*r*.62),i%2 ? '#7d5273' : '#533450');
    if (i%2) {
      const q = new T.Quaternion().setFromUnitVectors(UP,V(cos(a+1)*r,y,sin(a+1)*r));
      part(new T.ConeGeometry(.13,.42,5).toNonIndexed().translate(0,.82,0).applyQuaternion(q),RED);
    }
  }
  return merge();
}

// What goes overboard when a village needs to weigh less. Radius 1 each, with the corners that hurt in red.
export function furniture(what) {
  const { part, merge } = pieces(), box = (x, y, z, w, h, d, tint) => part(new T.BoxGeometry(w,h,d,2,2,2).toNonIndexed().translate(x,y,z),tint);
  const spike = (x, y, z) => part(new T.ConeGeometry(.13,.4,6).toNonIndexed().rotateZ(y < 0 ? PI : 0).translate(x,y,z),RED);
  if (what === 'chair') {
    box(0,0,0,.95,.14,.95,'#c9704f');
    for (const x of [-1,1]) for (const z of [-1,1]) { box(x*.38,-.38,z*.38,.13,.7,.13,'#7c4a3a'); spike(x*.38,-.85,z*.38); }
    for (const z of [-1,1]) { box(.41,.5,z*.38,.13,1,.13,'#e3a548'); spike(.41,1.1,z*.38); }
    for (const y of [.42,.78]) box(.41,y,0,.09,.2,.8,'#e3a548');
  } else if (what === 'kettle') {
    part(new T.SphereGeometry(.66,14,10).toNonIndexed(),'#6fa7a0');
    part(new T.CylinderGeometry(.34,.4,.12,14).toNonIndexed().translate(0,.6,0),'#f3e4c4');
    part(new T.SphereGeometry(.13,8,6).toNonIndexed().translate(0,.74,0),RED);
    part(new T.TubeGeometry(new T.CatmullRomCurve3([V(-.5,-.1,0),V(-.85,.1,0),V(-.95,.5,0)]),8,.12,7).toNonIndexed(),'#6fa7a0');
    part(new T.TorusGeometry(.17,.07,5,10).toNonIndexed().rotateX(PI/2).translate(-.95,.52,0),RED);
    part(new T.TorusGeometry(.42,.07,6,16,PI*1.1).toNonIndexed().rotateZ(-PI*.55).translate(.45,.02,0),'#8a5a3a');
  } else {
    box(0,-.05,0,.6,1.5,.72,'#8a5a3a'); box(0,.78,0,.72,.14,.86,'#e3a548'); box(0,-.82,0,.72,.16,.86,'#e3a548');
    part(new T.CylinderGeometry(.27,.27,.08,18).toNonIndexed().rotateZ(PI/2).translate(-.32,.36,0),'#fff3da');
    box(-.38,.43,0,.03,.2,.05,'#1b1226'); box(-.38,.36,.07,.03,.05,.16,'#1b1226');
    box(-.31,-.3,0,.03,.55,.36,'#3a1f3a'); part(new T.SphereGeometry(.1,8,6).toNonIndexed().translate(-.36,-.42,0),'#f8bc61');
    for (const z of [-1,1]) spike(0,1.03,z*.34);
  }
  return merge();
}

// A woven seed pod bound in three cords. Thorn tips reach the collision radius.
export function burr() {
  const { part, merge } = pieces();
  part(new T.SphereGeometry(.69, 12, 8), '#902336');
  for (let i = 0; i < 3; i++) {
    part(new T.TorusGeometry(.685, .048, 4, 20).rotateX(.32).rotateY(PI*i/3), '#cc8055');
  }
  for (let i = 0; i < 14; i++) {
    const y = (i+.5)/7-1, r = sqrt(1-y*y), a = i * 2.4;
    const q = new T.Quaternion().setFromUnitVectors(UP, V(cos(a)*r, y, sin(a)*r));
    part(new T.ConeGeometry(.18,.4,5).translate(0,.8,0).applyQuaternion(q), RED);
  }
  return merge();
}
