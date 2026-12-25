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
    // Fluffy tufts follow a wavy nap. Bright tips stand proud of the
    // tangled base. Keep a few flatter, smoother rubbed patches.
    const comb=grain(173*u+3.7*lump+3*sin(v*24),17*v+u*5);
    const rub=Math.max(0,lump-.27)*Math.max(.2,grain(4*u,5*v)+.6);
    let h=.48+.7*fuzz+.15*comb-.17*rub, g=.86+fuzz+.09*comb, r=.89+.2*fuzz-.3*rub, alpha=1;
    let stain=0;
    if (tile===LEAF) {
      const w=abs(u-.5+.007*lump), ridge=seam(w,950)+.63*seam(8*v-w*4+lump*.16,74);
      // Fraying and tiny tears start at a leaf edge. Dry ochre borders
      // surround each wound, exposing smoother veins beneath the surface.
      const wear=Math.max(0,(w-.37)*7)*Math.max(0,.5+grain(41*u,37*v)+lump*.6);
      stain=wear;
      alpha=1-.74*wear;
      h=.34+ridge*.42+fuzz*.56-.22*wear; g=.79+ridge*.23+fuzz*.72+.1*v; r=.82-ridge*.34-.19*wear;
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
      stain=.38*(twig+vein+net);
      g=1-.45*twig-.43*(vein+net)+.44*fuzz;
      r=.56+fuzz-.13*vein; alpha = .89+fuzz+twig+vein+net;
    } else if (tile===GLASS) { h=.5; r=.124; g=1; }
    color.set([channel(g+.08*stain),channel(g-.14*stain),channel(g-.37*stain),channel(alpha)],i*4);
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
  const normals=[], exposure=[];
  let joint=0;
  function grid(m,n,point,tint,tile=FELT) {
    const base=positions.length/3, c=new T.Color(tint);
    for (let j=0; j<=n; j++) for (let i=0; i<=m; i++) {
      const u=i/m, v=j/n, [x,y,z,a=1,open=1,normal]=point(u,v,j);
      exposure.push(open);
      if(normal) normals.push([positions.length/3,normal]);
      positions.push(x,y,z); colors.push(c.r*a,c.g*a,c.b*a);
      bones.push(joint,0,0,0); weights.push(1,0,0,0);
      uvs.push(((tile%2)+.02+.96*u)/2,((tile>>1)+.02+.96*v)/2);
      if (j && i) {
        const p=base+j*(m+1)+i;
        faces.push(p-m-2,p-m-1,p,p-m-2,p,p-1);
      }
    }
  }
  function oval(p,r,c,m=7,n=5,tile=FELT,head=false) {
    grid(far?Math.max(4,m>>1):m,far?Math.max(2,n>>1):n,(u,v) => {
      const a=tau*u,b=PI*(v-.5);
      const x=-cos(a)*cos(b), y=sin(b), z=sin(a)*cos(b);
      // The felt is pinched in the eye sockets and shaded under the chin.
      const socket=head&&x<0?Math.exp(-8*((abs(z)-.57)**2+(y-.22)**2)):0;
      const open=tile===GLASS?1:.51+.49*Math.min(1,v*2)-.68*socket;
      return [p[0]+r[0]*x,p[1]+r[1]*y,p[2]+r[2]*z,.78+.32*v,open,
        V(x/r[0],y/r[1],z/r[2]).normalize()];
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
      return [p.x,p.y,p.z,.8+.22*v,.73+.27*v,p.clone().sub(pts[j]).normalize()];
    },c,tile);
  }
  // A centre fold, bowed spine and lighter tip on every feather and petal.
  function blade(p,q,w,c,axis=[0,0,1],curl=0) {
    const a=V(...p), b=V(...q), across=V(...axis).normalize(), normal=b.clone().sub(a).cross(across).normalize();
    grid(far?1:2,far?2:3,(u,v)=>{
      const width=w*(v===1?.06:v===0?.44:v>.5?.86:1);
      const z=a.clone().lerp(b,v).addScaledVector(across,(2*u-1)*width+curl*sin(PI*v))
        .addScaledVector(normal,w*(.38*sin(v*PI)+(u===.5?.24:0)));
      return [z.x,z.y,z.z,.74+.36*v+(u===.5?.19:0),.23+.77*v];
    },c,LEAF);
  }
  function finish() {
    const geo=new T.BufferGeometry();
    for (const [k,list,n] of [['position',positions,3],['color',colors,3],['uv',uvs,2],['skinWeight',weights,4]])
      geo.setAttribute(k,new T.Float32BufferAttribute(list,n));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
    geo.setAttribute('exposure',new T.Float32BufferAttribute(exposure,1));
    geo.setIndex(faces); geo.computeVertexNormals();
    // Analytic normals bridge UV seams and collapsed poles, especially on
    // the tiny glass eyes where a seam can split a studio reflection in two.
    for(const [i,n] of normals) geo.attributes.normal.setXYZ(i,n.x,n.y,n.z);
    return geo;
  }
  return { grid,oval,cord,blade,finish,part(index){joint=index;} };
}
