// Batch pieces by finish. Fixed pieces can have their own curved profiles. Moving
// figures share one mesh per part and a single pose is written per puppet frame.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skin } from '../skin/index.js';
import { PI, V, sin, cos, mix } from '../core/math.js';

export function workshop(scene) {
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
      if(kind === 'leaf') mat.side = T.DoubleSide;
      const mesh = new T.Mesh(mergeGeometries(pieces), mat);
      mesh.name = 'Home • ' + kind;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    batches.clear();

    // The lanterns share one faint bloom, drawn in a single instanced pass.
    const halo = new T.PlaneGeometry(1,1,10,10);
    const color = [];
    const p = halo.attributes.position;
    for(let i=0; i<p.count; ++i) {
      const glow = Math.max(0,1-2*Math.hypot(p.getX(i),p.getY(i)))**3;
      color.push(glow*.045,glow*.013,glow*.015);
    }
    halo.setAttribute('color', new T.Float32BufferAttribute(color,3));
    const mat = new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false});
    const flares = new T.InstancedMesh(halo,mat,lights.length);
    flares.name = 'Lanterns';
    const o = new T.Object3D();
    lights.forEach(([middle,s],i) => {
      o.position.copy(middle);
      o.lookAt(-17,21,22);
      o.translateZ(s);
      o.scale.setScalar(s*6);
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
    piece(pipe, 'twig', tint, (a,t) => (.86 + .11 * cos(6*PI*a + t*2)) * (.73 + .27*Math.min(1, t*3)));
    return curve;
  }

  // A soft shelf with gills underneath, a rolled outer lip, and a cushion of moss.
  function shelf(at, r, tint) {
    const profile = [[.05,-.97],[.31,-.63],[.48,-.39],[.85,-.15],[1,-.06],[1,0],[.91,.067],[.69,.11],[.32,.14],[0,.15]];
    const g = new T.LatheGeometry(profile.map(([x,y]) => new T.Vector2(x,y)), r<3 ? 12 : 30);
    const {position: p, uv} = g.attributes;
    for (let i=0; i<p.count; ++i) {
      const a = uv.getX(i)*2*PI, t = uv.getY(i);
      const wobble = 1 + .043*sin(5*a + r) + .036*cos(3*a+r) + (t < .6 ? .042 : .012)*cos(19*a);
      p.setXYZ(i, r*p.getX(i)*wobble, r*(p.getY(i) + .035*sin(4*a)*Math.min(1,p.getX(i)**2+p.getZ(i)**2)), r*p.getZ(i)*wobble);
    }
    g.computeVertexNormals();
    g.translate(...at);
    piece(g, 'moss', tint, (a,t) => t < .4 ? .55 + .23*cos(a*38*PI) : t < .67 ? 1.37 : .81);
  }

  function pod(top, scale) {
    const bottom = top.clone().add(V(0,-3*scale,0));
    const middle = top.clone().lerp(bottom,.68);
    if (middle.x < 56) lights.push([middle,scale]);
    const lamp = new T.SphereGeometry(1,9,7);
    lamp.scale(.56*scale,.78*scale,.56*scale);
    lamp.translate(...middle);
    piece(lamp, 'light', '#d58281', (a,t) => .32 + .58*sin(t*PI) + .16*sin(a*12*PI));
    for (let j=0; j<6; ++j) {
      const a = j*PI/3;
      const side = middle.clone().add(V(.75*cos(a),0,.75*sin(a)).multiplyScalar(scale));
      bough([top, side, bottom], .1*scale, .048*scale, '#994883', 4, 7);
    }
  }
  function frond(base,end,width,tint) {
    const axis = end.clone().sub(base);
    const right = V(-axis.z,0,axis.x).normalize();
    const g = new T.PlaneGeometry(1,1,2,5);
    const { position:p, uv } = g.attributes;
    for(let i=0; i<p.count; ++i) {
      const u = uv.getX(i)*2-1, v = uv.getY(i);
      const curve = sin(v*PI);
      const point = base.clone().lerp(end,v).addScaledVector(right,u*width*(.04+curve));
      point.y += width*curve*(1.1-.43*Math.abs(u));
      p.setXYZ(i, ...point);
    }
    g.computeVertexNormals();
    piece(g,'leaf',tint,(u,v) => .51 + .44*v + .39*Math.abs(2*u-1));
  }
  return { bough, shelf, pod, frond, finish };
}
