// Batch pieces by finish. Fixed pieces can have their own curved profiles. Moving
// figures share one mesh per part and a single pose is written per puppet frame.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMERA } from '../core/config.js';
import { skin } from '../skin/index.js';
import { PI, V, sin, cos, mix } from '../core/math.js';

export function workshop(scene, breeze) {
  const batches = new Map(), paint = new T.Color();
  const lights = [];
  function piece(geometry, kind, tint, stain) {
    const { position, uv } = geometry.attributes;
    const colors = new Float32Array(3 * position.count);
    for (let i = 0; i < position.count; ++i) {
      paint.set(tint);
      if (stain) paint.multiplyScalar(stain(uv.getX(i), uv.getY(i)));
      paint.toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
    if (!batches.has(kind)) batches.set(kind, []);
    batches.get(kind).push(geometry);
  }
  function finish() {
    for (const [kind, pieces] of batches) {
      const mat = kind === 'light' ? new T.MeshBasicMaterial() : skin(kind).clone();
      mat.vertexColors = true;
      // Fog normally uses camera-space Z. Around a curved stage this
      // makes the ends of the same gallery much darker than its center.
      mat.onBeforeCompile = shader => {
        breeze.grade(shader);
        breeze.sway(shader, kind === 'leaf');
        shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>', `
          #include <fog_vertex>
          #ifdef USE_FOG
            float haze = smoothstep(24., 56., transformed.x);
            vFogDepth = max(vFogDepth, length(transformed.xz)*1.23*haze);
          #endif
        `);
      };
      if(kind === 'leaf') mat.side = T.DoubleSide;
      const mesh = new T.Mesh(mergeGeometries(pieces), mat);
      mesh.name = 'Home • ' + kind;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    batches.clear();

    // The lanterns share one faint bloom, drawn in a single instanced pass.
    if (!lights.length) return;
    const mat = new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false});
    mat.onBeforeCompile = shader => {
      breeze.grade(shader, 'uGlow');
      breeze.sway(shader);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlare;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlare = position.xy;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlare;')
        .replace('#include <color_fragment>', 'float flare = max(0., 1. - 2. * length(vFlare));\ndiffuseColor.rgb = vec3(.18, .048, .017) * flare * flare * flare;\n#include <color_fragment>');
    };
    const flares = new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,lights.length);
    flares.name = 'Lanterns';
    const o = new T.Object3D();
    lights.forEach(([middle,s],i) => {
      o.position.copy(middle);
      o.lookAt(...CAMERA.at);
      o.translateZ(s);
      o.scale.setScalar(s*5.5);
      o.updateMatrix();
      flares.setMatrixAt(i,o.matrix);
    });
    scene.add(flares);
  }

  function bough(points, start, end, tint, sides = 7, steps = 12) {
    const curve = new T.CatmullRomCurve3(points);
    const pipe = new T.TubeGeometry(curve, steps, 1, sides, false);
    const {position,normal,uv} = pipe.attributes;
    const along = Math.max(1, curve.getLength() / (5 * start));
    for (let i=0; i < position.count; ++i) {
      const t = uv.getX(i), a = uv.getY(i);
      const radius = mix(start, end, t) * (1 + .075 * sin(6*PI*a + t*6) + .04 * sin(25*t));
      const point = V().fromBufferAttribute(position,i).addScaledVector(V().fromBufferAttribute(normal,i),radius-1);
      position.setXYZ(i,point.x,point.y,point.z);
      uv.setXY(i,a,t*along);
    }
    pipe.computeVertexNormals();
    piece(pipe, 'twig', tint, (a,t) => (.68 + .3 * cos(6*PI*a + t*2)) * (.73 + .27*Math.min(1, t*3)));
    return curve;
  }

  // A soft shelf with gills underneath, a rolled outer lip, and a cushion of moss.
  function shelf(at, r, tint, tilt = 0) {
    const cap = r<3 ? .19+.14*sin(3*r+at.x):0;
    const profile = [[.05,-.97],[.26,-.63],[.48,-.39],[.85,-.15],[1,-.06],[1,0],[.91,.067+cap*.47],[.69,.11+cap*.78],[.32,.14+cap],[0,.15+cap]];
    if(r<1.4) profile.splice(7,2,[.5,.13+cap*.93]); // too small for anybody to count the steps
    const g = new T.LatheGeometry(profile.map(([x,y]) => new T.Vector2(x,y)), r<1.4 ? 8 : r<3 ? 13 : r<5 ? 20 : 28);
    const {position: p, uv} = g.attributes;
    for (let i=0; i<p.count; ++i) {
      const a = uv.getX(i)*2*PI, t = uv.getY(i);
      const wobble = 1 + .043*sin(5*a + r) + .036*cos(3*a+r) + (t < .6 ? .042 : .012)*cos(19*a);
      p.setXYZ(i, r*p.getX(i)*wobble, r*(p.getY(i) + .035*sin(4*a)*Math.min(1,p.getX(i)**2+p.getZ(i)**2)), r*p.getZ(i)*wobble);
    }
    g.computeVertexNormals();
    g.rotateZ(-tilt);
    g.rotateX(-.6*tilt);
    g.translate(...at);
    piece(g, 'moss', tint, (a,t) => t < .4 ? .36 + .22*cos(a*38*PI) : t < .67 ? 1.47 : .62);
  }

  function pod(top, scale) {
    const bottom = top.clone().add(V(0,-3*scale,0));
    const middle = top.clone().lerp(bottom,.68);
    if (middle.x < 65) lights.push([middle,scale]);
    const lamp = new T.SphereGeometry(1,9,7);
    lamp.scale(.56*scale,.78*scale,.56*scale);
    lamp.translate(...middle);
    piece(lamp, 'light', '#ffb98c', (a,t) => .24 + 1.27*sin(t*PI)**2 + .16*sin(a*12*PI));
    for (let j=0; j<6; ++j) {
      const a = j*PI/3;
      const side = middle.clone().add(V(.75*cos(a),0,.75*sin(a)).multiplyScalar(scale));
      bough([top, side, bottom], .1*scale, .048*scale, '#78365a', 4, 7);
    }
  }
  function frond(base,end,width,tint) {
    const axis = end.clone().sub(base);
    const right = V(-axis.z,0,axis.x).normalize();
    const g = new T.PlaneGeometry(1,1,2,width > .5 ? 5 : 3);
    const { position:p, uv } = g.attributes;
    for(let i=0; i<p.count; ++i) {
      const u = uv.getX(i)*2-1, v = uv.getY(i);
      const curve = sin(v*PI);
      const point = base.clone().lerp(end,v).addScaledVector(right,u*width*(.04+curve));
      point.y += width*curve*(1.1-.43*Math.abs(u));
      p.setXYZ(i, ...point);
    }
    g.computeVertexNormals();
    piece(g,'leaf',tint,(u,v) => .23 + .58*v + .47*Math.abs(2*u-1));
  }
  return { bough, shelf, pod, frond, finish, bloom: (at, size) => lights.push([at, size]) };
}
