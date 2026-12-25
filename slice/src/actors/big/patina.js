// A small shared dye / roughness / tangent normal sheet for the whole herd.
// Keep the relief that makes a glint in register with the dye it rubbed off.
import * as T from 'three';
export const WOOL = 0, LEAF = 1, BARK = 2, GLASS = 3, WING = 4, CORD = 5, HIDE = 6, FELT = 7;
const { abs, min, max, floor, sin, cos, sqrt } = Math;
const sat = x => min(1,max(0,x));
const ramp = x => x*x*(3-2*x);

export function cloth(rand) {
  const N = 192, W = N*4, H = N*2;
  const grain = Float32Array.from({length:65536},()=>rand()-.5);
  function noise(x,y) {
    const i = floor(x), j = floor(y), a = ramp(x-i), b = ramp(y-j);
    const h = (i+256*j)&65535;
    return (1-b)*((1-a)*grain[h]+a*grain[(h+1)&65535]) +
      b*((1-a)*grain[(h+256)&65535]+a*grain[(h+257)&65535]);
  }
  const dye = new Uint8ClampedArray(W*H*4), relief = new Float32Array(W*H);
  // Needle-punched filaments in short overlapping locks. Combed at the cheeks.
  const nap = new Float32Array(N*N);
  for (let j=0;j<6100;j++) {
    const x = rand()*N, y = rand()*N, a = noise(x*.035,y*.035)*7+rand()*1.8;
    const l = 4+rand()*8, k = rand()*.45+.26;
    for (let i=0;i<l;i++) {
      const p = floor(x+sin(a+i*.08)*i)+N*floor(y+cos(a)*i);
      if(p>=0 && p+N<nap.length) { nap[p]+=k; nap[p+N]-=k*.6; }
    }
  }
  for (let tile=0;tile<8;tile++) for(let j=0;j<N;j++) for(let i=0;i<N;i++) {
    const p = i+(tile%4)*N + W*(j+(tile>>2)*N);
    const u = (i/N-.04)/.92, v = (j/N-.04)/.92;
    const low = noise(6*u,8*v), pulp = noise(19*u,24*v), fibre = noise(68*u,48*v);
    const fine = grain[(j*N+i)&65535], tuft = nap[j*N+i];
    let c = .87 + .26*low + .23*pulp + .17*fibre + .13*fine;
    let r = .82+.16*pulp, h = .47*pulp+.34*fibre+.27*fine, wear = 0;
    if (tile===LEAF || tile===WING) {
      const paper = tile===WING;
      const x = abs(u-.5+.009*pulp+.004*fibre);
      const mid = sat(1-x*(40+34*v));
      const edge = sat((x-.441+.038*pulp+.013*fine)*24);
      // The vein forks as it approaches the ragged margin.
      const d = abs(sin(26*v-11*x-5*x*x+.52*low+.2*fibre+.13*fine));
      const vein = sat(1-5*d);
      const fineVein = sat(1-6*abs(sin(99*v+37*x+3*low+.4*fibre)));
      let ridge = .88*mid+.55*vein+.18*fineVein-.35*sat(1-2.1*d);
      if (paper) {
        // Irregular cell walls in the translucent wing tissue.
        const a = u*29+.63*pulp, b = v*15+.47*pulp;
        let one=9, two=9;
        for (let x=floor(a)-1;x<=floor(a)+1;x++) for(let y=floor(b)-1;y<=floor(b)+1;y++) {
          const k = (x+y*157)&65535;
          const q = (a-x-.5-.84*grain[k])**2 + (b-y-.5-.82*grain[k+7])**2;
          if (q<one) { two=one; one=q; } else two=min(q,two);
        }
        ridge = sat(1-8*(two-one))+.7*sat((v-.84)*7);
      }
      wear = sat(edge + ridge + .28*sat(6*(v-.8)+pulp));
      c = .75+.25*low+.28*pulp+.21*fibre+.24*fine+.21*edge+.49*ridge;
      r = (paper ? .49 : .68) + .18*pulp-.24*wear;
      h += 1.4*ridge+.66*edge+.16*tuft;
    } else if(tile===BARK || tile===CORD) {
      const bark = tile===BARK;
      const g = sin(bark ? u*56+3*low+.42*fibre : u*18.85+v*43+.4*pulp);
      const groove = sat((g-.43)*1.9), polished = sat(-1.6*g+.42*low);
      c += .19*polished-.48*groove+.18*fine;
      h += .46*polished-.95*groove;
      wear = polished*sat(.48+low+pulp);
      r = .7-.28*polished+.21*fibre;
    } else if(tile===GLASS) {
      c=1; h=.003*fine; r=.148+.046*low;
    } else if(tile===HIDE) {
      const cut = sat(1-19*abs(v-.31-.24*u+.008*fibre))*sat(low*3+.7);
      const rub = sat(1-7*min(u,1-u)+pulp);
      c += .23*rub-.36*cut; h += .29*rub-.8*cut;
      r = .63-.31*rub+.26*pulp; wear=rub;
    } else {
      c+=.27*tuft+.18*pulp;
      h=(h+.64*tuft+.3*low)*.34;
      r+=.12*tuft;
    }
    relief[p]=h;
    dye[4*p]=255*c; dye[4*p+1]=255*c; dye[4*p+2]=255*c;
    dye[4*p+3]=255*r;
    // Exposed pulp is lighter and less saturated than the dye.
    if(wear) dye[4*p+2] -= 14*wear;
  }
  const normal = new Uint8Array(dye.length);
  for(let p=0;p<relief.length;p++){
    const x = ((relief[p-1]||0)-(relief[p+1]||0))*.66;
    const y = ((relief[p-W]||0)-(relief[p+W]||0))*.66;
    const k = 127/sqrt(x*x+y*y+1);
    normal[4*p]=128+x*k; normal[4*p+1]=128+y*k; normal[4*p+2]=128+k;
    normal[4*p+3]=dye[4*p+3]; dye[4*p+3]=255;
  }
  function texture(data) {
    const t = new T.DataTexture(new Uint8Array(data.buffer),W,H);
    t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipMapLinearFilter;
    t.generateMipmaps = t.needsUpdate = true;
    return t;
  }
  const finish = texture(normal);
  return new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide, map:texture(dye),
    normalMap:finish, roughnessMap:finish, fog:false});
}

// Sample the open sky in a joint's bind space, once per shared sculpt.
// Splat to small depth buffers. The short reach keeps a passing wing from
// casting a permanent shadow on the face. Alternate cargo gets its own space.
export function sky(g,rig) {
  const {position,normal,color,skinIndex} = g.attributes, count=position.count;
  const n=256, depth = new Float32Array(n*n), keys = new Uint32Array(count);
  const z = new Float32Array(count), seen = new Float32Array(count);
  const at = new Float32Array(count*3), center=[];
  for (const b of rig) {
    const v = new T.Vector3(b.x,b.y,b.z);
    if (b.parent!=null) v.add(center[b.parent]);
    if (b.name==='basket') v.y-=7;
    if (b.name.includes(':')) {
      const [x,s] = b.name.replace(/^(foot|leg)/,'').split(':').map(Number);
      v.set(x*1.2,b.name.startsWith('foot')?-2:-1.42,s*.94);
    }
    if (b.name.endsWith('shot')) v.y+=7;
    center.push(v);
  }
  for(let i=0;i<count;i++) {
    const p=center[skinIndex.getX(i)];
    at[3*i]=position.getX(i)+p.x; at[3*i+1]=position.getY(i)+p.y; at[3*i+2]=position.getZ(i)+p.z;
  }
  const rays = 20;
  for(let j=0;j<rays;j++) {
    const a=j*2.399963, b=1-(2*j+1)/rays, c=sqrt(1-b*b), x=cos(a), y=sin(a);
    depth.fill(-50);
    for(let i=0;i<count;i++){
      const u=at[3*i], v=at[3*i+1], w=at[3*i+2], h=u*x+w*y;
      const k = ((floor((u*y-w*x)*16)+n)%n)+n*((floor((v*c-h*b)*16)+2*n)%n);
      const d=h*c+v*b;
      keys[i]=k; z[i]=d;
      if(depth[k]<d) depth[k]=d;
    }
    for(let i=0;i<count;i++){
      const d=depth[keys[i]]-z[i];
      if(d<.035 || d>.61) continue;
      const cosAngle=(normal.getX(i)*x+normal.getZ(i)*y)*c+normal.getY(i)*b;
      seen[i]+=max(0,cosAngle)*(1-d/.61);
    }
  }
  for(let i=0;i<count;i++){
    const ao=max(.29,1-6.7*seen[i]/rays);
    color.setXYZ(i,color.getX(i)*(.09+.91*ao),color.getY(i)*ao,color.getZ(i)*ao);
  }
}
