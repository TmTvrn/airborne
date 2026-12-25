// Paints every map of him on the graphics card while the page loads, from the formulas in fields.js.
//   sky     how open each spot lies (a) and which way the open air is (rgb), from 64 directions
//   color   colour, and in a how much clear lacquer lies on it
//   normal  relief, and in a how dull that lacquer is
//   orm     r what it is made of, g roughness, b metal
//   brush   which way the metal was brushed (rg) and how strongly (b)
//   relief  heights, only used on the way and by the map viewer
import * as T from 'three';
import { FIELDS, KINDS, SCARS } from './fields.js';
const { max, sqrt, sin, cos } = Math;
const FULL = 'out vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const target = (size, o = {}) => new T.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o });

// `toys`: [{ geometry (uv, position, normal, kind, node, edge, axisdir?), rest: Matrix4, group }]. Things of one group shade each other.
export function bakeMaps(renderer, toys, { size = 2048, texels, scars = [], wear = 1, rays = 64, anisotropy = 8, before }) {
  const old = { rt: renderer.getRenderTarget(), color: renderer.getClearColor(new T.Color()), a: renderer.getClearAlpha(), tone: renderer.toneMapping, shadow: renderer.shadowMap.autoUpdate, clear: renderer.autoClear };
  renderer.toneMapping = T.NoToneMapping; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; renderer.setClearColor(0, 0);
  const cam = new T.Camera(), scene = new T.Scene(), plane = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.Scene(), trash = [plane.geometry];
  plane.frustumCulled = false; flat.add(plane);
  const meshes = toys.map((t) => { const m = new T.Mesh(t.geometry); m.matrixAutoUpdate = false; m.matrix.copy(t.rest); m.frustumCulled = false; scene.add(m); return m; });
  scene.updateMatrixWorld(true);
  const go = (rt, mat, clear = true) => { for (const m of meshes) (m.material = mat), (m.visible = true); renderer.setRenderTarget(rt); if (clear) renderer.clear(); renderer.render(scene, cam); };
  const screen = (rt, mat) => { plane.material = mat; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(flat, cam); };
  // Every empty spot takes the paint of the nearest piece, so that neither filtering nor small mip levels ever show a border.
  // `near` holds the way to that piece (rg, in texels), found by jump flooding: steps of 32, 16 ... 1.
  const jump = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, uniforms: { t: { value: null }, hop: { value: 0 } }, vertexShader: FULL,
    fragmentShader: `in vec2 u;uniform sampler2D t;uniform int hop;out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy),z=textureSize(t,0)-1;
      if(hop==0){o=vec4(128./255.,128./255.,0.,step(.5,texelFetch(t,p,0).a));return;}
      o=texelFetch(t,p,0);if(o.a>.5&&o.rg==vec2(128./255.))return;float best=o.a>.5?length(o.rg*255.-128.):1e9;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=p+ivec2(x,y)*hop;if(any(lessThan(q,ivec2(0)))||any(greaterThan(q,z)))continue;vec4 c=texelFetch(t,q,0);if(c.a<.5)continue;
        vec2 w=floor(c.rg*255.+.5)-128.+vec2(x,y)*float(hop);float d=length(w);if(d<best&&d<126.){best=d;o=vec4((w+128.)/255.,0.,1.);}}}` });
  const nearest = (mask) => {
    let a = target(mask.width), b = target(mask.width); for (const x of [a, b]) x.texture.minFilter = x.texture.magFilter = T.NearestFilter;
    for (const hop of [0, 32, 16, 8, 4, 2, 1]) { jump.uniforms.t.value = hop ? a.texture : mask.texture; jump.uniforms.hop.value = hop; screen(b, jump); [a, b] = [b, a]; }
    b.dispose(); return a;
  };
  const spreadMat = (n) => new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, uniforms: { t: { value: [] } }, vertexShader: FULL,
    fragmentShader: `in vec2 u;uniform sampler2D t[${n + 1}];${[...Array(n)].map((_, i) => `layout(location=${i}) out vec4 o${i};`).join('')}
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 w=texelFetch(t[${n}],p,0);if(w.a>.5)p+=ivec2(floor(w.rg*255.+.5)-128.);
        ${[...Array(n)].map((_, i) => `o${i}=texelFetch(t[${i}],p,0);`).join('')}}` });
  const finish = (rt, n, near, spaces, mips = true, type) => {
    const end = target(rt.width, { count: n, generateMipmaps: mips, minFilter: mips ? T.LinearMipmapLinearFilter : T.LinearFilter, type: type ?? T.UnsignedByteType }), m = spreadMat(n);
    end.textures.forEach((x, i) => { x.anisotropy = anisotropy; x.colorSpace = spaces?.[i] ?? T.NoColorSpace; if (type?.[i]) x.type = type[i]; });
    m.uniforms.t.value = [...rt.textures.slice(0, n), near.texture]; screen(end, m); m.dispose(); return end;
  };

  // ---- 1. the open sky, seen from every spot
  const half = Math.min(1536, size * 0.75), sky0 = target(half, { type: T.HalfFloatType }), depth = new T.DepthTexture(768, 768, T.UnsignedIntType), eye = target(768, { depthBuffer: true, depthTexture: depth });
  depth.minFilter = depth.magFilter = T.NearestFilter;
  const see = new T.OrthographicCamera(-4.2, 4.2, 4.2, -4.2, 0.1, 20), black = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false }),
    look = new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation,
      uniforms: { d: { value: depth }, m: { value: new T.Matrix4() }, dir: { value: new T.Vector3() }, k: { value: 4 / rays } },
      vertexShader: 'uniform mat4 m;uniform vec3 dir;out vec3 at;out vec3 n;out vec3 w;void main(){n=normal;vec4 q=modelMatrix*vec4(position+normal*.012,1.);at=(m*q).xyz*.5+.5;w=transpose(mat3(modelMatrix))*dir;gl_Position=vec4(uv*2.-1.,0.,1.);}',
      fragmentShader: `in vec3 at;in vec3 n;in vec3 w;uniform sampler2D d;uniform float k;out vec4 o;void main(){float c=dot(normalize(n),w);if(c<=0.)discard;float s=0.;
        for(int i=0;i<4;i++){vec2 e=(vec2(float(i&1),float(i>>1))-.5)/768.;s+=step(at.z-.0016,texture(d,at.xy+e).r);}s*=.25;o=vec4(w*c*s,c*s)*k;}` });
  const groups = [...new Set(toys.map((t) => t.group))];
  renderer.setRenderTarget(sky0); renderer.clear();
  const heads = groups.map((g) => { const b = new T.Box3(); meshes.forEach((m, i) => toys[i].group === g && b.expandByObject(m)); const s = b.getBoundingSphere(new T.Sphere()); return s; });
  for (let i = 0; i < rays; i++) {
    const y = 1 - (2 * i + 1) / rays, r = sqrt(max(0, 1 - y * y)), a = i * 2.399963, dir = look.uniforms.dir.value.set(cos(a) * r, y, sin(a) * r);
    groups.forEach((g, n) => {
      const { center, radius } = heads[n];
      Object.assign(see, { left: -radius, right: radius, top: radius, bottom: -radius, far: radius * 2.2 }); see.updateProjectionMatrix();
      see.position.copy(center).addScaledVector(dir, radius * 1.1); see.up.set(Math.abs(y) > 0.9 ? 1 : 0, Math.abs(y) > 0.9 ? 0 : 1, 0); see.lookAt(center); see.updateMatrixWorld();
      look.uniforms.m.value.multiplyMatrices(see.projectionMatrix, see.matrixWorldInverse);
      meshes.forEach((m, j) => ((m.visible = toys[j].group === g), (m.material = black)));
      renderer.setRenderTarget(eye); renderer.clear(); renderer.render(scene, see);
      meshes.forEach((m) => (m.material = look));
      renderer.setRenderTarget(sky0); renderer.render(scene, cam);
    });
  }
  const maskMat = new T.ShaderMaterial({ side: T.DoubleSide, depthTest: false, vertexShader: 'void main(){gl_Position=vec4(uv*2.-1.,0.,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' }), maskHalf = target(half), mask = target(size);
  go(maskHalf, maskMat); go(mask, maskMat);
  // Smooth out the grain of so few directions, only inside each piece.
  const sky1 = target(half, { type: T.HalfFloatType }), calm = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, uniforms: { t: { value: null }, m: { value: maskHalf.texture } }, vertexShader: FULL,
    fragmentShader: 'in vec2 u;uniform sampler2D t,m;out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy);o=vec4(0.);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=p+ivec2(x,y);float k=texelFetch(m,q,0).a*(x==0?4.:1.)*(y==0?4.:1.);o+=texelFetch(t,q,0)*k;w+=k;}o/=max(w,1e-3);}' });
  for (const [from, to] of [[sky0, sky1], [sky1, sky0]]) { calm.uniforms.t.value = from.texture; screen(to, calm); }
  const nearHalf = nearest(maskHalf), near = nearest(mask), sky = finish(sky0, 1, nearHalf, null, true, T.HalfFloatType);
  before?.();

  // ---- 2. the paint
  const four = (f) => Array.from({ length: SCARS }, (_, i) => new T.Vector4(...(scars[i] ? f(scars[i]) : [0, 0, 0, -9]))),
    coat = new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, depthTest: false,
      uniforms: { sA: { value: four((s) => [...s.a, s.node]) }, sB: { value: four((s) => [...s.b, s.w]) }, sC: { value: four((s) => [...s.m, s.power]) }, sD: { value: four((s) => [s.kind, s.seed, 0, 0]) }, sN: { value: scars.length }, uWear: { value: wear }, tSky: { value: sky.texture } },
      vertexShader: 'in float kind;in float node;in float edge;in vec3 axisdir;out vec3 p;out vec3 n;out vec3 x;out vec2 u;out float e;flat out float k;flat out float o;void main(){p=position;n=normal;x=axisdir;e=edge;k=kind;o=node;u=uv;gl_Position=vec4(uv*2.-1.,0.,1.);}',
      fragmentShader: `precision highp float;in vec3 p;in vec3 n;in vec3 x;in vec2 u;in float e;flat in float k;flat in float o;uniform sampler2D tSky;
        layout(location=0) out vec4 a;layout(location=1) out vec4 b;layout(location=2) out vec4 h;layout(location=3) out vec4 c;${FIELDS}
        void main(){vec3 m=normalize(n);Skin s=skin(p,m,k,o,e,clamp(texture(tSky,u).a,0.,1.),x);a=vec4(s.col,s.coat);b=vec4(k/${KINDS.length - 1}.,s.rough,s.metal,1.);h=vec4(s.high,s.brush,s.worn,1.);c=vec4(s.coatRough,0.,0.,1.);}` });
  const raw = target(size, { count: 4, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  raw.textures[0].type = raw.textures[2].type = T.HalfFloatType;
  go(raw, coat);
  before?.();
  const done = finish(raw, 3, near, [T.SRGBColorSpace, T.NoColorSpace], true, [T.UnsignedByteType, T.UnsignedByteType, T.HalfFloatType]);

  // ---- 3. relief into a normal map, in the very frame three.js will read it with
  const bend = new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, depthTest: false, uniforms: { h: { value: done.textures[2] }, c: { value: raw.textures[3] }, px: { value: 1 / size } },
    vertexShader: 'in vec3 axisdir;out vec3 p;out vec3 n;out vec3 x;out vec2 u;void main(){p=position;n=normal;x=axisdir;u=uv;gl_Position=vec4(uv*2.-1.,0.,1.);}',
    fragmentShader: `precision highp float;in vec3 p;in vec3 n;in vec3 x;in vec2 u;uniform sampler2D h,c;uniform float px;layout(location=0) out vec4 o;layout(location=1) out vec4 b;
      void main(){vec3 N=normalize(n),dx=dFdx(p),dy=dFdy(p);
        #define H(a,b) textureLod(h,u+vec2(a,b)*px,0.).r
        vec2 g=vec2(H(1.,0.)-H(-1.,0.),H(0.,1.)-H(0.,-1.))*.5;
        vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);vec3 m=normalize(abs(det)*N-sign(det)*(g.x*r1+g.y*r2));
        // three.js: T and B from the slope of uv over the surface, scaled by the longer one.
        float s=sign(det)/sqrt(max(dot(r1,r1),dot(r2,r2)));vec3 t=r1*s,v=r2*s;
        float a=dot(t,t),d=dot(v,v),e=dot(t,v),w=max(a*d-e*e,1e-8),mt=dot(m,t),mv=dot(m,v);
        vec3 l=vec3((mt*d-mv*e)/w,(mv*a-mt*e)/w,dot(m,N));l=normalize(l);
        // A little noise under the last bit, so that 8 bits never show as steps in a mirror image.
        vec2 e2=fract(52.9829189*fract(gl_FragCoord.xy*.06711056+gl_FragCoord.yx*.00583715+vec2(0.,.37)))-.5;o=vec4(l*.5+.5+vec3(e2,0.)/255.,texture(c,u).r);
        vec3 q=normalize(x-N*dot(x,N)+1e-6);vec2 z=normalize(vec2(dot(q,t),dot(q,v))+1e-6);b=vec4(z*.5+.5,textureLod(h,u,0.).g,1.);}` });
  const raw2 = target(size, { count: 2 });
  go(raw2, bend);
  const last = finish(raw2, 2, near);
  for (const x of [sky0, sky1, calm, eye, depth, maskHalf, mask, nearHalf, near, jump, raw, raw2, look, black, coat, bend, maskMat, ...trash]) x.dispose();
  Object.assign(renderer.shadowMap, { autoUpdate: old.shadow }); renderer.autoClear = old.clear; renderer.toneMapping = old.tone; renderer.setClearColor(old.color, old.a); renderer.setRenderTarget(old.rt);
  const px = size * size * (4 / 3);
  return { color: done.textures[0], orm: done.textures[1], relief: done.textures[2], normal: last.textures[0], brush: last.textures[1], sky: sky.texture, size, texels,
    bytes: px * (4 * 4 + 8) + half * half * (4 / 3) * 8, targets: [done, last, sky], dispose() { [done, last, sky].forEach((t) => t.dispose()); } };
}
