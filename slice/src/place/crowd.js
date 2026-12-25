// The neighbours lean in, put their arms up and jeer when the intruder takes a hit.
import * as T from 'three';
import { V, sin, cos, PI, makeRandom } from '../core/math.js';
import { skin } from '../skin/index.js';

export function audience(scene, seats) {
  const rnd = makeRandom(121), body = new T.Object3D(), part = new T.Object3D();
  const colors = ['#a468a2','#d194a2','#735495','#bc79ae','#825370','#7c79b0'];
  const dark = new T.MeshStandardMaterial({ color:'#291333' });
  const coat = skin('wool');
  function group(n, geo, material) {
    const mesh = new T.InstancedMesh(geo,material,n*seats.length);
    mesh.name = 'Balcony';
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }
  const round = new T.SphereGeometry(1,7,5), finger = new T.CapsuleGeometry(1,1,1,4);
  const heads = group(1,round,coat), fists = group(2,finger,coat), hair = group(2,new T.ConeGeometry(1,1,4),coat);
  const eyes = group(2,new T.SphereGeometry(1,5,3),dark), mouths = group(1,new T.SphereGeometry(1,6,3),dark);
  const cast = seats.map(p => ({
    p, size:rnd(.72,1.28), side:rnd(-.32,.32), speed:rnd(3.1,6.3), phase:rnd(2*PI),
    yaw:Math.atan2(-p.x,-p.z), tint:new T.Color(colors[Math.floor(rnd(colors.length))])
  }));
  cast.forEach(({tint},i) => {
    heads.setColorAt(i,tint);
    for(const j of [2*i,2*i+1]) {
      fists.setColorAt(j,tint);
      hair.setColorAt(j,tint);
    }
  });
  function put(batch,i,x,y,z,sx,sy,sz,roll=0) {
    part.position.set(x,y,z);
    part.scale.set(sx,sy,sz);
    part.rotation.z = roll;
    part.updateMatrix();
    part.matrix.premultiply(body.matrix);
    batch.setMatrixAt(i,part.matrix);
  }

  let last = -1;
  return function update(w,t) {
    if(t === last) return;
    last = t;
    const cheer = w.state === 'lost' ? 1 : w.hurt;
    cast.forEach(({p,size,side,speed,phase,yaw},i) => {
      const a = t*speed + phase, rise = Math.max(0,sin(a)) ** 3;
      const leap = rise * (i%4 === 0 ? .42 : .09) + cheer*rise;
      body.position.copy(p);
      body.position.y += size*(.52 + leap);
      body.rotation.set(.16 + side*.4,yaw + .18*sin(a*.45),side*.4 + .08*cos(a),'YXZ');
      body.scale.setScalar(size);
      body.updateMatrix();
      put(heads,i,0,0,0,.48,.63,.43);
      put(mouths,i,0,.025,.433,.145,.035+.105*rise,.05);
      for(let k=0; k<2; ++k) {
        const s = k*2-1, j=i*2+k;
        put(eyes,j,.19*s,.23,.37,.073,.085,.064);
        put(hair,j,.24*s,.7,0,.11,.54,.102,-s*.52);
        const lift = .4+.52*sin(a+k*1.3)+.4*cheer;
        put(fists,j,s*(.41+.22*cos(lift)),.04+.25*sin(lift),.06,.1,.23,.1,s*(lift-PI/2));
      }
    });
    for(const batch of [heads,fists,hair,eyes,mouths]) batch.instanceMatrix.needsUpdate = true;
  };
}
