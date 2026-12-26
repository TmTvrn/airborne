import * as T from 'three';
import { CAMERA } from '../core/config.js';
import { sin, cos, PI, makeRandom } from '../core/math.js';

// The last rows of the forest are painted onto the inside of a cyclorama.
// Distance here is arc length, with the center of the clearing at x = 0.
// `ink` holds the colors of the mood, `ink.more` what only this place has in the distance.
function paintForest(canvas, ink) {
  const rnd = makeRandom(91), c = canvas.getContext('2d');
  c.setTransform(1,0,0,1,0,0);
  c.translate(1440,672);
  c.scale(9.6,-9.6);
  const haze = c.createLinearGradient(0,0,0,50);
  ink.haze.forEach((tone,i) => haze.addColorStop(i/2,tone));
  c.fillStyle = haze;
  c.fillRect(-150,-10,300,80);
  function twig(x,y,a,len,r,depth) {
    const tx=x+sin(a)*len, ty=y+cos(a)*len;
    const curve=rnd(-.3,.3)*len;
    c.beginPath();
    c.moveTo(x,y);
    c.quadraticCurveTo((x+tx)*.5+curve,(y+ty)*.5,tx,ty);
    c.lineWidth=r;
    c.stroke();
    if(depth) {
      for(const s of [-1,1]) twig(tx,ty,a*.75+s*rnd(.25,1.04),len*rnd(.6,.92),r*.56,depth-1);
    } else {
      for(let i=0;i<12;i++) {
        c.beginPath();
        c.ellipse(tx+rnd(-3.5,3.5),ty+rnd(-2,2),rnd(.6,2.6),rnd(.4,1.6),rnd(-1,1),0,PI*2);
        c.fill();
      }
    }
  }
  ink.behind?.(c,rnd);
  c.lineCap = 'round';
  for(let i=0;i<26;i++) {
    c.strokeStyle = ink.trees[0];
    c.fillStyle = i%3===0 ? ink.trees[1] : ink.trees[2];
    twig(i*12-150,-3,rnd(-.48,.48) + (ink.slant ?? 0),rnd(13,24),rnd(2,6),3);
  }
  // A high, far gallery. Broken strokes of light pick out heads and hands.
  const height = x=>26+5*sin(x*.062)+2*cos(x*.14);
  c.lineWidth=2.6;
  c.strokeStyle=ink.bridge;
  c.beginPath();
  for(let x=-150;x<150;x++) c.lineTo(x,height(x));
  c.stroke();
  for(let x=-150;x<150;x+=14) {
    const h=height(x);
    c.lineWidth=rnd(2,4);
    c.beginPath();
    c.moveTo(x+rnd(-4,4),-5);
    c.quadraticCurveTo(x,h-8,x,h-1);
    c.stroke();
    for (const s of [-1,1]) {
      c.beginPath();
      c.moveTo(x,h-10);
      c.quadraticCurveTo(x,h-1,x+6*s,height(x+6*s)-.5);
      c.stroke();
    }
  }
  for(let x=-150;x<150;x+=rnd(.58,1.37)) {
    const y=height(x)+rnd(1.65,2.5);
    c.fillStyle=ink.bridge;
    c.beginPath();
    c.ellipse(x,y,.39,.72,rnd(-.6,.6),0,PI*2);
    c.fill();
    c.lineWidth=.17;
    c.beginPath();
    c.moveTo(x-.61,y+rnd(.7));
    c.lineTo(x,y-.3);
    c.lineTo(x+.57,y+rnd(.8));
    c.stroke();
    c.fillStyle=ink.rim;
    c.fillRect(x,y+.45,.35,.22);
  }
  const mist = c.createLinearGradient(0,0,0,52);
  [0,.6,1].forEach((at,i) => mist.addColorStop(at,ink.mist[i]));
  c.fillStyle=mist;
  c.fillRect(-150,-10,300,80);
  const [sx,sy,sr] = ink.sunAt, sun = c.createRadialGradient(sx,sy,4,sx,sy,sr);
  [0,.3,1].forEach((at,i) => sun.addColorStop(at,ink.sun[i]));
  c.fillStyle=sun;
  c.fillRect(-150,-10,300,80);
  for(let i=0;i<3200;i++) {
    c.fillStyle=ink.dust[i%3?0:1];
    c.beginPath();
    c.arc(rnd(-150,150),rnd(3,64),rnd(.04,.26),0,PI*2);
    c.fill();
  }
  ink.more?.(c,rnd,height);
}

/** Gives back `paint(ink)`: one canvas and one texture, repainted for every mood. */
export function canopy(scene) {
  // A geometry-only test or inspector has no drawing canvas.
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
  if(canvas) { canvas.width = 2880; canvas.height = 768; }
  const map = canvas && new T.CanvasTexture(canvas);
  if(map) map.colorSpace = T.SRGBColorSpace;
  const cloth = new T.PlaneGeometry(300,80,64,1);
  const p = cloth.attributes.position;
  const [x,,z] = CAMERA.at;
  const yaw = Math.atan2(CAMERA.to[2]-z,CAMERA.to[0]-x);
  for(let i=0; i<p.count; ++i) {
    const a = yaw + p.getX(i)/108;
    p.setXYZ(i,x+108*cos(a),p.getY(i)+30,z+108*sin(a));
  }
  const sky = new T.Mesh(cloth,new T.MeshBasicMaterial({map,fog:false,toneMapped:false}));
  // Keep the painted skyline behind even the outermost wing tips. Scaling
  // about the camera leaves every brushstroke in its original screen position.
  sky.scale.setScalar(1.2);
  sky.position.set(...CAMERA.at).multiplyScalar(1 - sky.scale.x);
  sky.name = 'Far gallery';
  scene.add(sky);
  return { sky, paint(ink) { if(canvas) { paintForest(canvas,ink); map.needsUpdate = true; } } };
}

// Pools on the moss and dust above them share the same openings in the leaves.
const gaps = [
  [33,20,4,1.5], [38,25,5,.7], [36,22,4,1.1],
  [7,8,6,2], [14,17,5,2.3], [13,10,4,2], [20,3,4,1.6], [17,-10,5,2], [23,-15,6,2.1],
  [24,14,4,2.6], [30,18,5,1.2], [33,5,6,2.2], [38,-6,4,1.2],
  [43,-5,5,2.1], [37,-18,6,2], [49,15,5,2.5], [35,44,6,3.6], [29,36,7,2.6], [26,29,5,2.7], [41,28,5,1.7], [55,22,8,3.2],
  [29,-31,5,3.5], [38,34,5,2.5], [52,-25,7,2.5], [55,-3,7,2],
];
export function dapple(x,z) {
  let sum=0;
  const u=x+sin(z*.74+x*.52)*1.6+cos(z*1.4-x*.4)*.64;
  const v=z+sin(x*.89-z*.07)*.7+sin(z*.65+x*1.5)*.47;
  for(const [cx,cz,w,h] of gaps) {
    const a=(u-cx)/w,b=(v-cz-.23*(u-cx))/h;
    sum+=Math.exp(-a*a-b*b);
  }
  return Math.min(1,sum);
}

export function sunbeams(scene) {
  const positions = [], color = [], triangles = [];
  for(const [x,z,,r] of gaps) {
    if(x<32 || z<-15) continue;
    const first = positions.length/3;
    for(let i=0; i<=4; ++i) {
      const t = i/4, alpha = [0,.04,.15,.31,.42][i]*(z<10 ? .48 : 1);
      for(let j=0; j<=6; ++j) {
        const u = (j/3-1)*r*(2.1-t);
        positions.push(x+35*t+u*.4,45*t,z+34*t+u*.91);
        color.push(1,.78,.67,alpha*sin(j*PI/6)**2);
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
  return veil;
}
