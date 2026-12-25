// The alcove runs around the outside of the attack cone. Nothing here enters its floor.
import * as T from 'three';
import { HALF, ROOM, REACH, YOU } from '../core/config.js';
import { PI, V, cos, sin, clamp, mix, makeRandom } from '../core/math.js';
import { skin } from '../skin/index.js';
import { workshop } from './workshop.js';
import { audience } from './crowd.js';

const polar = (a,r,y) => V(cos(a)*r,y,sin(a)*r);
const border = (side,d,gap,y) => polar(HALF*side,d,y).add(polar(side*(HALF+PI/2),gap,0));

function canopyLight(scene) {
  scene.background = new T.Color('#d2addf');
  scene.fog = new T.Fog('#b797d2', 48, 156);
  const sky = new T.HemisphereLight('#f9dfff', '#a678ce', 1.25);
  const sun = new T.DirectionalLight('#ffead8', 3.15);
  sun.position.set(76,48,-18);
  sun.target.position.set(24,0,0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera, { left:-56, right:56, top:50, bottom:-50, far:156 });
  sun.shadow.bias = -.00045;
  sun.shadow.normalBias = .08;
  const fill = new T.DirectionalLight('#dcd9ff', 1.35);
  fill.position.set(-3,3,2);
  scene.add(sky,sun,sun.target,fill);
}

function carpet(scene) {
  const mat = skin('moss').clone();
  mat.vertexColors = true;
  const floor = new T.PlaneGeometry(150,204,96,138);
  floor.rotateX(-PI/2);
  floor.translate(47,0,0);
  const { position:p,uv } = floor.attributes;
  const colors = [], under = new T.Color(ROOM.near), light = new T.Color('#825280');
  for(let i=0; i<p.count; ++i) {
    const x=p.getX(i), z=p.getZ(i), d=Math.hypot(x,z);
    const falloff = clamp((82-d)/21)*clamp((x+14-.47*Math.abs(z))*.12);
    const gap = sin(.45*z + .08*x + .54*sin(.64*x)) + sin(.5*x - .3*z)*.55 + cos(z*.83+.63*x)*.32;
    // Shafts of light filtered through the roof and a worn path around the lip.
    const lit = clamp(.52+.13*sin(d*.34)+.22*gap + .045*sin(1.2*z));
    const tint = under.clone().lerp(light, (.26 + .74*lit)*falloff);
    colors.push(...tint);
    uv.setXY(i,(x+z*.28)/14, (z-x*.28)/14);
  }
  floor.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh = new T.Mesh(floor,mat);
  mesh.name = 'Moss clearing';
  mesh.receiveShadow = true;
  scene.add(mesh);
  const arc = new T.Mesh(new T.RingGeometry(REACH-.09, REACH+.09, 80, 1, -HALF,2*HALF),
    new T.MeshBasicMaterial({color:YOU,transparent:true,opacity:.47,depthWrite:false}));
  arc.rotation.x = -PI/2;
  arc.position.y = .075;
  scene.add(arc);
}

export function makePlace({scene}) {
  canopyLight(scene);
  carpet(scene);
  const {bough, shelf, pod, finish} = workshop(scene);
  const rnd = makeRandom(723), seats = [];
  const bark = '#543059', rind = '#774275', soft = '#925181';
  function bridge(a,b,rise,width,occupied) {
    const mid = a.clone().lerp(b,.5);
    mid.y += rise;
    const span = bough([a,mid,b], width,width*.8,rind,8,20);
    const from = span.getPoint(.24), to = span.getPoint(.74);
    for (const foot of [from,to]) {
      const base = foot.clone().setY(-2);
      bough([base,foot.clone().lerp(base,.55),foot],width*2.8,width,bark);
      const knot = foot.clone().lerp(base,.36);
      for (const side of [-1,1]) {
        const top = span.getPoint((foot === from ? .24 : .74) + side*.18);
        bough([knot,foot.clone().lerp(top,.27).lerp(knot,.3),top],width*.91,width*.6,bark);
      }
    }
    if (occupied) {
      for(let i=0; i<28; ++i) {
        const t = (i + rnd(.6))/28;
        const point = span.getPoint(t);
        point.y += width*(1-.2*t);
        seats.push(point);
      }
      for(const t of [.16,.55,.89]) pod(span.getPoint(t),rnd(.9,1.55));
    }
  }

  // Two tiers of root bridges. Haze hides the feet of the furthest spans.
  for(let row=0; row<2; ++row) {
    const r = row ? 109 : 80;
    let start = polar(-1.55,r,16);
    for(let i=0; i<6; ++i) {
      const end = polar(-1.55+ .45*(i+1),r+rnd(7), row ? 22+rnd(13) : 6+rnd(10));
      bridge(start,end,rnd(1,6),row?2.6:1.26,!row);
      start = end;
    }
  }

  // Mushroom balconies under the branch overhanging the left bank.
  for(const [d,gap,height,r] of [[18,22,12,8],[25,13,5,6.6],[33,21,18,8],[43,14,9,7],[58,15,7,8],[72,16,15,8]]) {
    const seat = border(-1,d,gap,height);
    bough([seat.clone().setY(-3),border(-1,d-2,gap+1,height*.6),seat],r*.45,r*.28,bark);
    shelf(seat,r,rind);
    for(let i=0;i<13;i++) {
      const a = i*.29-.86;
      const s = seat.clone().add(polar(a,r*rnd(.56,.84),r*.085));
      seats.push(s);
    }
    if (height>6) pod(seat.clone().add(V(r*.45,-.15,r*.62)),1.3);
  }
  const root = border(-1,48,11,-1);
  const trunk = bough([root, V(12,15,-51),V(10,31,-34),V(29,35,-19),V(59,41,-10)],4.2,1.1,bark,14,32);
  for(let i=0;i<7;i++){
    const foot = root.clone().add(polar(rnd(PI),rnd(4,12),.5));
    bough([foot,trunk.getPoint(.06),trunk.getPoint(.21)],.3,1.3,rind);
  }
  for(let i=0;i<8;i++) {
    const offset = V(rnd(-5,5),rnd(-4,5),rnd(-6,6));
    bough([trunk.getPoint(.14), trunk.getPoint(.36).add(offset), trunk.getPoint(.61).sub(offset), trunk.getPoint(1)],1.24,.23,i%2?bark:rind);
  }
  for (const t of [.36,.49,.55,.71]) pod(trunk.getPoint(t).add(V(0,-1.6,0)),rnd(1.7,2.6));

  // Low braided rim below the camera. Leave a gap for the visible paw and nose.
  for (const side of [-1,1]) {
    const edge = d => border(side,d,side===1 ? 9+.9*sin(d*.41) : 5, (side===1 ? -.55 : .16) + .31*sin(d*.57));
    for(let k=0;k<3;k++) {
      const path = [];
      for(let i=0; i<28; ++i) {
        const t = i*.94 + 2*PI*k/3;
        path.push(edge(i*2.75).add(V(.52*sin(t),.46*cos(t),0)));
      }
      bough(path,.6,.69,k ? bark : rind,6,88);
    }
    for(let i=0;i<46;++i) {
      const d = rnd(4,69), r=rnd(.5,2.2);
      const cap = edge(d).add(V(-rnd(1,3),rnd(.15,1.3),side*rnd(.4,2)));
      shelf(cap,r,i%3?rind:soft);
    }
  }
  finish();
  const cheer = audience(scene,seats);
  return { tick:cheer };
}
