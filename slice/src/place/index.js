// The audience wraps around the attack cone. All the hard edges sit outside it.
import * as T from 'three';
import { HALF, REACH, STRETCH, YOU } from '../core/config.js';
import { PI, V, cos, sin, clamp, ease, makeRandom } from '../core/math.js';
import { skin } from '../skin/index.js';
import { workshop } from './workshop.js';
import { audience } from './crowd.js';
import { canopy, sunbeams, dapple } from './canopy.js';

const polar = (a,r,y) => V(cos(a)*r,y,sin(a)*r);
const border = (side,d,gap,y) => polar(HALF*side,d,y).add(polar(side*(HALF+PI/2),gap,0));

function canopyLight(scene) {
  scene.background = new T.Color('#ab86b8');
  scene.fog = new T.Fog('#ab86b8',53,126);
  const sky = new T.HemisphereLight('#ecdfff','#b172a9',.61);
  const sun = new T.DirectionalLight('#ffefd9',5.05);
  sun.target.position.set(25,7,0);
  sun.position.set(81,52,34);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera, { left:-56, right:56, top:42, bottom:-42, near:1, far:145 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.00035;
  sun.shadow.normalBias = .042;
  const fill = new T.DirectionalLight('#e6ecff',1.13);
  fill.position.set(-.9,.56,-1);
  scene.add(sky,sun,sun.target,fill);
}

function carpet(scene) {
  const mat = skin('moss').clone();
  mat.vertexColors = true;
  // Reserve the fine grid for the pools of light. Under the trees only
  // the broad slope of the bank shows, even on an ultrawide screen.
  const floor = new T.PlaneGeometry(90,156,120,176);
  floor.rotateX(-PI/2);
  floor.translate(32,0,0);
  const { position:p,uv } = floor.attributes;
  const colors = [], shade = new T.Color('#301736'), light = new T.Color('#885881');
  const sun = new T.Color('#e89c9e');
  for(let i=0; i<p.count; ++i) {
    const u=p.getX(i), v=p.getZ(i);
    const x=u+Math.max(0,u-65)*2-Math.max(0,-6-u);
    const z=v+Math.sign(v)*Math.max(0,Math.abs(v)-60)*3;
    p.setXYZ(i,x,0,z);
    const d=Math.hypot(x,z);
    // Shadow under the gallery, then a bank of moss below the seats.
    const edge = Math.min(66*STRETCH-d,x*.84-.54*Math.abs(z)+7);
    const lit = ease(clamp(edge/15));
    const fleck = .09*sin(x*.82+z*.23)+.08*sin(z*.95-x*.23)+.06*sin(d*.31+z*.59);
    const tint = shade.clone().lerp(light, (.43+fleck)*lit);
    // Keep the strongest openings in the canopy around the sides. Inside
    // the attack lane the value breaks belong to feet and warning stripes.
    const borderLight = ease(clamp((d - REACH + 6) / 15));
    tint.lerp(sun,dapple(x,z)*lit*(.41 + .31*borderLight + .78*fleck));
    colors.push(...tint);
    if(edge<0) p.setY(i,ease(clamp(-edge/7))*(1.65+sin(z*.48)+.69*sin(x*.83-z*.6)));
    uv.setXY(i,(x+z*.28)/6, (z-x*.28)/6);
  }
  floor.computeVertexNormals();
  floor.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh = new T.Mesh(floor,mat);
  mesh.name = 'Moss clearing';
  mesh.receiveShadow = true;
  scene.add(mesh);
  const arc = new T.Mesh(new T.RingGeometry(REACH-.09, REACH+.09, 80, 1, -HALF,2*HALF),
    new T.MeshBasicMaterial({color:YOU,transparent:true,opacity:.42,depthWrite:false}));
  arc.rotation.x = -PI/2;
  arc.position.y = .075;
  arc.name = 'Spray reach';
  scene.add(arc);
}

export function makePlace({scene}) {
  canopyLight(scene);
  canopy(scene);
  sunbeams(scene);
  carpet(scene);
  const {bough, shelf, pod, frond, finish} = workshop(scene);
  const rnd = makeRandom(723), seats = [];
  const bark = '#482342', rind = '#70345f', soft = '#a55084';

  // The bridge is a single swooping limb. Branches fork into its underside
  // and run along the grain of the arch for several feet before joining.
  function gallery(coords, radius, width) {
    const spine = coords.map(([a,h])=>polar(a,radius+rnd(-3,3),h));
    const span = bough(spine,width,width*.9,bark,10,84);
    for(let i=0;i<spine.length;i++) {
      const shoulder=spine[i];
      const foot=shoulder.clone().setY(-1);
      if(i>0 && i<spine.length-1) foot.add(V(rnd(-3,3),0,rnd(-3,3)));
      const joint=foot.clone().lerp(shoulder,.46);
      bough([foot,joint,shoulder],2.1*width,.86*width,bark,9,11);
      for(const s of [-1,1]) {
        if(!spine[i+s]) continue;
        const top=span.getPoint((i+s*.61)/(spine.length-1));
        const knee=shoulder.clone().lerp(top,.28).add(V(0,-width*1.9,0));
        bough([joint,knee,top],width,width*.6,rind);
        const toe=foot.clone().add(V(-6,-1,s*7));
        bough([toe,joint.clone().lerp(toe,.58).add(V(0,-2,0)),joint],.44,width,rind,6,8);
      }
    }
    for(let j=0;j<3;j++) {
      const vine=[];
      for(let i=0;i<=88;i++) {
        const a=.5*i+j*2.1;
        vine.push(span.getPoint(i/88).add(V(-width*(.65+.32*sin(a)),.79*width*cos(a),0)));
      }
      bough(vine,.28,.17,j===1?soft:rind,5,138);
    }
    const count = Math.ceil(span.getLength()/1.43);
    for(let i=0;i<count;i++) {
      const foot=span.getPointAt((i+.5)/count);
      foot.y+=width*.88;
      if(rnd()>.13) seats.push(foot);
      const side=foot.clone().add(V(-width,-width*.64,0));
      if(i%7<3) {
        const r=rnd(.46,1.12);
        shelf(side,r,rind);
        for(let j=0;j<4;j++) {
          frond(side,side.clone().add(polar(rnd(1,4),r*1.4,rnd(-1.7,.2))),r*.32,bark);
        }
      }
      if(i%11===3) pod(side,rnd(.68,1.08));
    }
  }
  gallery([[-1.46,9],[-1.16,14],[-.91,19],[-.66,21],[-.4,18],[-.11,16],[.15,11],[.42,12],[.73,17],[.99,23],[1.34,18]],79,1.6);
  gallery([[-1.4,3],[-1.03,6],[-.75,4],[-.53,7],[-.23,3],[.07,1],[.45,1],[.67,5],[.9,9],[1.36,6]],68*STRETCH,1.04);

  // Bracken in the hollows hides the roots where they meet the clearing.
  for(let i=0;i<65;i++) {
    const a=rnd(-1.14,1.17), r=rnd(.48,1.48);
    const p=polar(a,rnd(64.5,70)*STRETCH,rnd(.12,.49));
    if(i%3===1) shelf(p,r,bark);
    for(let j=0;j<8;j++) {
      const tip=p.clone().add(polar(rnd(PI*2),rnd(.9,2.7),rnd(.2,2.6)));
      frond(p,tip,rnd(.16,.42),j%2?rind:bark);
    }
  }

  // A dark hollow on the left with a sweep of live wood overhead.
  function tree(points,r) {
    const trunk=bough(points,r,r*.34,bark,16,38);
    for(let k=0;k<10;k++) {
      const path=[];
      for(let j=0;j<10;j++) {
        const t=j/9, a=k*PI/5+t*2;
        path.push(trunk.getPointAt(t).add(polar(a,r*(1-t*.72),sin(a)*r*.36)));
      }
      bough(path,r*.27,r*.07,k%3?bark:rind,7,34);
    }
    return trunk;
  }
  const trunk=tree([border(-1,35,9,-4),border(-1,36,11,16),border(-1,35,10,27),
    V(18,31,-20),V(38,35,-15),V(60,53,-4)],6);
  tree([V(43,-5,65),V(45,10,65),V(46,27,67),V(49,36,55),V(55,53,30)],6.8);
  const crook=tree([V(26,-1,-55),V(22,11,-50),V(24,21,-46),V(33,28,-34),V(43,34,-15),V(63,43,-8)],2.1);
  for(let i=0;i<5;i++) {
    const a=crook.getPoint(.42+.05*i);
    const b=trunk.getPoint(.5+.06*i);
    const vine=bough([a,a.clone().lerp(b,.53).add(V(0,-2-i*.57,0)),b],.42,.22,rind,6,16);
    for(let j=0;j<13;j++) {
      const p=vine.getPoint(j/13);
      frond(p,p.clone().add(polar(j*4,1.6,-1.5-.57*sin(j))),.56,j%3?bark:rind);
    }
  }
  for(let i=0;i<6;i++) {
    const a = trunk.getPoint(.24+.019*i);
    const b = trunk.getPoint(.41+.045*i);
    const sag = a.clone().lerp(b,.54).add(V(-rnd(3),-rnd(2.4,6.4),rnd(5)));
    const twine = bough([a,sag,b],.44,.19,rind,5,22);
    if(i%2===1) pod(twine.getPoint(.52),rnd(.8,1.42));
    for(let j=0; j<17; ++j) {
      const joint = twine.getPoint(.057*j);
      frond(joint,joint.clone().add(polar(rnd(6.28),rnd(1.3,3.6),-rnd(1.5,4))),rnd(.57,1.12),j%4 ? bark : soft);
    }
  }
  for(const [side,d,gap,height,r] of [[-1,23,7.5,13,6.5],[-1,32,6.5,7,6.4],[-1,46,7,15,7],[-1,54,12,4,6],
    [1,72,1,12,7],[1,68,2,5,6],[1,55,15,9,6]]) {
    const seat = border(side,d,gap,height);
    bough([seat.clone().setY(-3),border(side,d-2,gap+1,height*.6),seat],r*.41,r*.21,bark);
    shelf(seat,r,rind);
    for(let i=0;i<12;i++) {
      const a = i*.23-.66 + (side===1 ? PI : 0);
      const s = seat.clone().add(polar(a,r*rnd(.5,.83),r*.09));
      seats.push(s);
    }
    for(let i=0; i<13; ++i) {
      const a = .27*i-.9 + (side===1 ? PI : 0);
      const knot = seat.clone().add(polar(a,r*.94,0));
      const foot = seat.clone().add(polar(a,r*.23,-.86*r));
      const elbow = seat.clone().add(polar(a,r*.54,-.27*r));
      bough([foot,elbow,knot],.24,.12,soft,5,6);
    }
    if(height>6) pod(seat.clone().add(V(-side*r*.38,-.12,r*.74)),1.38);
  }

  // Irregular clumps grow out of the root entwined around the stage lip.
  for (const side of [-1,1]) {
    const edge = d => border(side,d,side===1 ? 6+d*.145 : 4.5, .51+.44*sin(d*.57));
    for(let k=0;k<3;k++) {
      const path = [];
      for(let i=0; i<28; ++i) {
        const t = i*.94 + 2*PI*k/3;
        path.push(edge(i*2.75).add(V(.52*sin(t),.46*cos(t),0)));
      }
      bough(path,.44,.82,k ? bark : rind,6,88);
    }
    for(let i=0;i<(side===1?29:52);++i) {
      const d = rnd(4,70), r=rnd(.59,side>0?1.35:2.12);
      const cap = edge(d).add(V(-rnd(.3,3),rnd(.15,1.3),side*rnd(.4,2)));
      shelf(cap,r,side>0 ? bark : rind);
      for(let j=0;j<9;++j){
        const blade = polar(rnd(PI*2),rnd(.9,2.3),rnd(.25,1.4));
        const stem = cap.clone().add(V(0,-.46,0));
        frond(stem,stem.clone().add(blade),rnd(.14,.51),j%2 ? rind : bark);
      }
      if(i%3===0) {
        const stalk = cap.clone().add(V(.35,1.35+r*.42,.46));
        bough([cap,stalk.clone().add(V(.7,-.18,-.2)),stalk],.13,.067,soft,5,7);
        for(let o=0;o<4;o++) frond(stalk,stalk.clone().add(polar(PI/2*o,.69,.5)),.27,rind);
      }
    }
  }
  // Three outcrops separated by low twined roots. Tilt the caps toward
  // the clearing so the light grazes their curled edges and exposed gills.
  const ink='#36182f';
  for(const [d,gap,height,r] of [[11,10,2.4,1.8],[15,10,1.6,2.2],[30,14,2.9,2.4],[35,16,3.2,2.65],[46,19,3,2.85]]) {
    const root=border(1,d,gap,-1.5);
    const center=border(1,d,gap,height);
    bough([root,root.clone().lerp(center,.47).add(V(-1,0,.4)),center],r*.65,r*.26,ink,8,10);
    for(let i=0;i<5;i++) {
      const size=i===0?r:r*rnd(.28,.68);
      const cap=i===0 ? center : center.clone().add(polar(1.55*i,r*rnd(.76,1.38),rnd(-1.44,.85)));
      const elbow=cap.clone().lerp(root,.42).add(V(-.38,.1,.4));
      bough([root,elbow,cap],size*.47,size*.18,bark,7,10);
      shelf(cap,size,i%2?ink:bark,rnd(.2,.76));
    }
    for(let i=0;i<24;i++) {
      const bottom=center.clone().add(polar(i*2.4,r*.87,-1.35));
      const end=bottom.clone().add(polar(i*2.4,rnd(1.5,3.75),rnd(.12,1.8)));
      frond(bottom,end,rnd(.34,.92),i%4 ? ink : rind);
    }
    for(let i=0;i<8;i++) {
      const base=center.clone().add(polar(i*2.4,r*.93,-1.3));
      const tip=base.clone().add(V(rnd(-1,1),rnd(1.5,3.7),rnd(-1.8,.6)));
      const bend=tip.clone().add(V(rnd(-1.3,1.3),rnd(-1.2,.4),.45));
      bough([base,bend,tip],.093,.04,i%2?rind:bark,5,10);
      for(let j=0;j<5;j++) {
        const petal=tip.clone().add(polar(j*PI*.4,rnd(.32,.63),rnd(-.25,.46)));
        frond(tip,petal,.21,i%3?rind:soft);
      }
    }
  }
  // From wider seats one can see behind the side balconies. Two older
  // trees close off the ends of the galleries and shelter the outer bank.
  for (const side of [-1,1]) {
    const left=side===-1;
    const foot=left ? V(-9,-2,-31) : V(14,-2,68);
    const bend=left ? V(-3,17,-37) : V(19,19,66);
    const top=left ? V(8,37,-30) : V(40,37,68);
    bough([foot,bend,top,top.clone().add(V(10,18,-4))],11,5,ink,16,20);
    for(let i=0;i<10;i++) {
      const heel=foot.clone().add(polar(i*2.4,11,rnd(-2,1)));
      const fork=bend.clone().add(polar(i*2.4,7.5,rnd(-2,3)));
      const elbow=heel.clone().lerp(fork,.46).add(polar(i*2.4+1.3,3.4,-2.8));
      bough([heel,elbow,fork,top],2.6,1.46,i%3?ink:bark,7,16);
      if(i%2) {
        const r=rnd(3,5);
        shelf(fork,r,rind,.22);
        const anchor=fork.clone().add(V(-r*.6,0,-r*.53*side));
        if(i===3 || i===7) pod(anchor,1.18);
        for(let j=0;j<7;j++) {
          const tip=anchor.clone().add(polar(2*j,2,.6+sin(j)));
          frond(anchor,tip,.62,j%3?bark:rind);
        }
      }
    }
    for(let i=0;i<32;i++) {
      const base=border(side,rnd(4,60),rnd(10,19),rnd(.6,2.7));
      const size=rnd(.8,2.6);
      shelf(base,size,i%3 ? ink : bark,.47*sin(i));
      for(let j=0;j<5;j++) {
        const tip=base.clone().add(polar(1.3*j,rnd(1,2.4),rnd(.5,2.4)));
        frond(base,tip,rnd(.4,.84),j%3?bark:rind);
      }
    }
  }
  finish();
  return { tick:audience(scene,seats) };
}
