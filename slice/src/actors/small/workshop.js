// Fit every surface of a puppet in one cutout draw, including the eye glass.
// Four tiles shared across the cast. R relief, G roughness, B unused.
import * as T from 'three';
import { V, UP, PI, sin, cos, abs, makeRandom } from '../../core/math.js';

const tau = 2 * PI;
export const FELT = 0, LEAF = 1, SAIL = 2, GLASS = 3;
let cloth;
export function paint() {
  if (cloth) return cloth;
  const n = 256, d = n * 2, color = new Uint8Array(d*d*4), relief = new Uint8Array(d*d*4);
  const rng = makeRandom(389), noise = Float32Array.from({ length: n*n }, () => rng(-1,1));
  function grain(x, y) {
    const i = Math.floor(x), j = Math.floor(y), a = x-i, b = y-j;
    const sample = (u,v) => noise[(u&255) + (v&255)*n];
    return (sample(i,j)*(1-a) + sample(i+1,j)*a)*(1-b) + (sample(i,j+1)*(1-a)+sample(i+1,j+1)*a)*b;
  }
  const channel = x => Math.round(T.MathUtils.clamp(x,0,1)*255);
  const seam = (p,f) => Math.exp(-f*(p-Math.round(p))**2);
  for (let i = 0; i < d*d; i++) {
    const x = i%d, y = i/d|0, u = x%n/n, v = y%n/n, tile = (x/n|0)+2*(y/n|0);
    const lump = grain(u*9,v*9), hair = grain(u*140+lump*4+sin(36*v+u*8)*2,v*26);
    const fuzz = grain(x,y)*.12 + lump*.06 + hair*.19;
    let h=.5+fuzz, g=.87+fuzz, r=.88+fuzz, alpha=1;
    if (tile===LEAF) {
      const w = abs(u-.5), ridge = seam(w,1100)+.5*seam(8*v-w*4+lump*.23,135);
      h=.37+ridge*.38+fuzz*.7; g=.78+ridge*.24+fuzz*.72+.12*v; r=.79-ridge*.23;
    } else if (tile===SAIL) {
      // Irregular branching cell edges over the ribs of each membrane.
      const px=u*15, py=v*12;
      let first=10, second=10;
      for(let k=-1;k<=1;k++) for(let l=-1;l<=1;l++) {
        const a=Math.floor(px)+k, b=Math.floor(py)+l;
        const dx=a+.5+.41*grain(a,b)-px, dy=b+.5+.41*grain(a+63,b+4)-py;
        const dist=dx*dx+dy*dy;
        if(dist<first) { second=first; first=dist; }
        else if(dist<second) second=dist;
      }
      const twig=seam(u*13+.31*lump,250), vein=Math.exp(-22*(second-first));
      const net=seam(v*7+grain(u*9,v*8)*.91,230);
      h=.3+.45*twig+.14*(vein+net)+.3*fuzz;
      g=1-.33*twig-.35*(vein+net)+.44*fuzz;
      r=.67+fuzz; alpha = .8+fuzz+twig+vein+net;
    } else if (tile===GLASS) { h=.5; r=.18; g=1; }
    color.set([channel(g),channel(g),channel(g),channel(alpha)],i*4);
    relief.set([channel(h),channel(r),0,255],i*4);
  }
  function texture(data) {
    const tex = new T.DataTexture(data,d,d);
    tex.magFilter=T.LinearFilter; tex.minFilter=T.LinearMipmapLinearFilter;
    tex.generateMipmaps=true; tex.needsUpdate=true;
    return tex;
  }
  const map=texture(color), bumpMap=texture(relief);
  map.colorSpace=T.SRGBColorSpace;
  cloth = new T.MeshStandardMaterial({map,bumpMap,bumpScale:.012,roughnessMap:bumpMap,
    roughness:1, vertexColors:true, side:T.DoubleSide, alphaTest:.61});
  return cloth;
}

// Parts are modelled in their own hinge coordinates. Skin each point rigidly to
// one hinge. Near and distant cuts share the exact same palette of joints.
export function workshop(far) {
  const positions=[], colors=[], uvs=[], bones=[], weights=[], faces=[];
  let joint=0;
  function grid(m,n,point,tint,tile=FELT) {
    const base=positions.length/3, c=new T.Color(tint);
    for (let j=0; j<=n; j++) for (let i=0; i<=m; i++) {
      const u=i/m, v=j/n, [x,y,z,a=1]=point(u,v,j);
      positions.push(x,y,z); colors.push(c.r*a,c.g*a,c.b*a);
      bones.push(joint,0,0,0); weights.push(1,0,0,0);
      uvs.push(((tile%2)+.02+.96*u)/2,((tile>>1)+.02+.96*v)/2);
      if (j && i) {
        const p=base+j*(m+1)+i;
        faces.push(p-m-2,p-m-1,p,p-m-2,p,p-1);
      }
    }
  }
  function oval(p,r,c,m=7,n=5,tile=FELT) {
    grid(far?Math.max(4,m>>1):m,far?Math.max(2,n>>1):n,(u,v) => {
      const a=tau*u,b=PI*(v-.5);
      return [p[0]-r[0]*cos(a)*cos(b),p[1]+r[1]*sin(b),p[2]+r[2]*sin(a)*cos(b),.78+.32*v];
    },c,tile);
  }
  function cord(line,r,c,m=5,tile=FELT) {
    const pts=line.map(p=>V(...p)), end=pts.length-1;
    let b, t, width;
    grid(far?3:m,end,(u,v,j)=>{
      if (!u) {
        const axis = pts[Math.min(j+1,end)].clone().sub(pts[Math.max(0,j-1)]).normalize();
        b = (t || (abs(axis.y)>.85?V(1):UP).clone()).cross(axis).normalize();
        t = axis.clone().cross(b).normalize();
        width = Array.isArray(r) ? r[j] : r;
      }
      const p=pts[j].clone().addScaledVector(b,cos(u*tau)*width).addScaledVector(t,sin(u*tau)*width);
      return [p.x,p.y,p.z,.72+.34*v];
    },c,tile);
  }
  // A centre fold, bowed spine and lighter tip on every feather and petal.
  function blade(p,q,w,c,axis=[0,0,1]) {
    const a=V(...p), b=V(...q), across=V(...axis).normalize(), normal=b.clone().sub(a).cross(across).normalize();
    grid(far?1:2,far?2:3,(u,v)=>{
      const width=w*(v===1?.015:v===0?.44:1);
      const z=a.clone().lerp(b,v).addScaledVector(across,(2*u-1)*width)
        .addScaledVector(normal,w*(.38*sin(v*PI)+(u===.5?.24:0)));
      return [z.x,z.y,z.z,.48+.64*v+(u===.5?.21:0)];
    },c,LEAF);
  }
  function finish() {
    const geo=new T.BufferGeometry();
    for (const [k,list,n] of [['position',positions,3],['color',colors,3],['uv',uvs,2],['skinWeight',weights,4]])
      geo.setAttribute(k,new T.Float32BufferAttribute(list,n));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
    geo.setIndex(faces); geo.computeVertexNormals();
    return geo;
  }
  return { grid,oval,cord,blade,finish,part(index){joint=index;} };
}
