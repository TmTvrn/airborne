import * as T from 'three';
import { V, sin, cos, clamp, makeRandom } from '../core/math.js';

// A translucent canopy painted on the backcloth and three staggered layers
// of crooked boughs that break up its light. The next tier carries the crossing bridges.
export function canopy(scene, bough) {
  const rnd = makeRandom(91);
  const cloth = new T.PlaneGeometry(360,156,130,19);
  const { position:p } = cloth.attributes;
  const shade = new T.Color('#774b95'), light = new T.Color('#ffe3f6'), colors = [];
  for(let i=0; i<p.count; ++i) {
    const x = p.getX(i), y=p.getY(i), t = x-.68*y;
    const fold = sin(t*.24)*.12 + cos(t*.63)*.054 + sin(.1*y+.2*x)*.04;
    const beam = clamp(1 - Math.abs(t-73)*.011 + fold);
    colors.push(...shade.clone().lerp(light,.19 + beam*.8));
  }
  cloth.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  const sky = new T.Mesh(cloth,new T.MeshBasicMaterial({vertexColors:true,fog:false}));
  sky.name = 'Backcloth';
  sky.position.set(122,23,-71);
  sky.rotation.y = -.98;
  scene.add(sky);
  for(let i=0; i<14; ++i) {
    const a = -.12*i+.55, d = rnd(101,133);
    const base = V(d*cos(a),-5,d*sin(a));
    const bend = base.clone().add(V(rnd(-14,14),rnd(14,25),rnd(-11,11)));
    const crown = base.clone().add(V(rnd(-12,12),58,rnd(-11,11)));
    const color = i%3 ? '#573059' : '#865789';
    const path = bough([base,bend,crown],rnd(1,4),1.6,color);
    for(const s of [-1,1]) {
      const tip = crown.clone().add(V(rnd(-14,14),rnd(-8,5),s*rnd(16,36)));
      const elbow = bend.clone().lerp(tip,.45);
      elbow.y += rnd(-5,8);
      bough([path.getPoint(rnd(.2,.56)),elbow,tip],2.1,.46,color);
    }

  }
}

// Light visible through the canopy dust. Feather both ends in world space
// so a flying body always occludes the shafts behind it.
export function sunbeams(scene) {
  const spots = [
    [19,-6,2.5,.13], [23,-4,1.5,.18], [18,13,3,.08],
    [40,-9,5,.12], [43,-5,1.6,.2], [51,-7,3,.14], [56,-32,3,.14],
  ];
  const positions = [], color = [], triangles = [];
  for(const [x,z,r,density] of spots) {
    const first = positions.length/3;
    for(let i=0; i<=4; ++i) {
      const t = i/4, fog = [0,.34,.64,.85,1][i];
      for(let j=0; j<=6; ++j) {
        const u = (j/3-1)*r*(1.65-t);
        positions.push(x+36*t+u*.56,38*t,z+12*t+u*.83);
        color.push(1,.8,.85,fog*density*sin(j*Math.PI/6)**2);
        if(i*j) {
          const k = first + i*7 + j;
          triangles.push(k-8,k-7,k,k-8,k,k-1);
        }
      }
    }
  }
  const rays = new T.BufferGeometry();
  rays.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  rays.setAttribute('color',new T.Float32BufferAttribute(color,4));
  rays.setIndex(triangles);
  const mat = new T.MeshBasicMaterial({ vertexColors:true, transparent:true, depthWrite:false, fog:false, side:T.DoubleSide });
  mat.forceSinglePass = true;
  const veil = new T.Mesh(rays,mat);
  veil.name = 'Canopy dust';
  scene.add(veil);
  return (x,z) => {
    let dapple = 0;
    for (const [cx,cz,r] of spots) dapple += Math.exp(-(((x-cx)*.53)**2+(z-cz)**2) / (r*r));
    return clamp(dapple);
  };
}
