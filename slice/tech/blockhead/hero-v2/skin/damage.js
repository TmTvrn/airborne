// Damage that stays. One small picture for the whole toy: r dents, g scrapes, b chips, a soot.
// A blow stamps into it once; a hundred blows cost no more to draw than one.
import * as T from 'three';
export function makeDamage(renderer, toys, joints, size = 1024) {
  const rt = new T.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, type: T.HalfFloatType }),
    scene = new T.Scene(), cam = new T.Camera(),
    stamp = new T.ShaderMaterial({ side: T.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
      uniforms: { at: { value: new T.Vector3() }, along: { value: new T.Vector3(1, 0, 0) }, r: { value: 0.2 }, power: { value: new T.Vector4() }, seed: { value: 0 } },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=vec4(uv*2.-1.,0.,1.);}',
      fragmentShader: `varying vec3 p;uniform vec3 at,along;uniform float r,seed;uniform vec4 power;
        float h(vec3 q){q=fract(q*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.x+q.y)*q.z);}
        float noise(vec3 q){vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
        void main(){vec3 d=p-at;float l=length(d);if(l>r*3.)discard;float run=dot(d,along);vec3 o=d-along*run;float n=noise(p*30.+seed),f=noise(p*85.+seed);
          float dent=exp(-l*l/(r*r)*2.2)*(.9+.2*n);
          float chip=smoothstep(.05,.22,1.-l/(r*.55)+(n-.5)*1.5+(f-.5)*.6)*.95;
          float line=noise(vec3(o.x*150.+seed,o.y*150.,o.z*150.)+along*run*5.);float scrape=smoothstep(.58,.82,line)*smoothstep(r*.75,r*.2,length(o))*smoothstep(r*1.9,r*.5,abs(run));
          gl_FragColor=vec4(dent,scrape,chip,exp(-l*l/(r*r)*.8)*(.5+.5*n))*power;}` });
  const meshes = toys.map((g) => { const m = new T.Mesh(g, stamp); m.frustumCulled = false; scene.add(m); return m; });
  const run = (f) => { const o = renderer.getRenderTarget(), a = renderer.autoClear, s = renderer.shadowMap.autoUpdate, t = renderer.toneMapping; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = T.NoToneMapping; renderer.setRenderTarget(rt); f(); renderer.setRenderTarget(o); Object.assign(renderer, { autoClear: a, toneMapping: t }); renderer.shadowMap.autoUpdate = s; };
  const c = new T.Color();
  const clear = () => run(() => { renderer.getClearColor(c); const a = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.clear(); renderer.setClearColor(c, a); });
  clear();
  return { texture: rt.texture, clear, hits: 0,
    // `which` is the mesh that was hit, `at` a place on it before it bends.
    hit(which, at, { r = 0.2, dent = 1, scrape = 0.8, chip = 0.8, soot = 0, along } = {}) {
      const u = stamp.uniforms; u.at.value.copy(at); along ? u.along.value.copy(along).normalize() : u.along.value.randomDirection(); u.r.value = r; u.power.value.set(dent, scrape, chip, soot); u.seed.value = Math.random() * 90;
      meshes.forEach((m, i) => (m.visible = joints[i] === joints[which]));
      run(() => renderer.render(scene, cam)); this.hits++;
    } };
}
