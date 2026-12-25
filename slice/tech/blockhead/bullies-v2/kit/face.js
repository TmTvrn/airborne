// Faces cut into the yellow plate: real depth, a beveled bare rim, chipped paint, a dark inside, and moods that glide and snap.
//
// FOR THE MODELLER. Leave the plate WHOLE and flat; do not cut it. The face is one thin panel laid on its front that draws only the
// holes, their rim and their walls (worked out per pixel, exact at any distance and angle); everywhere else your painted plate shows.
//   const face = makeFace('bomb', { node: 'head', size: 1.45, z: .62 });
//   parts.push(...face.parts);  return { nodes, parts, face };
//     node   joint of the plate;  size  what the ORIGINAL calls size: one unit of the face drawing, about the plate's width
//     z      where the front surface of the plate lies in the node's space (panel sits .003 before it);  x, y  shift of the middle
//     deep   thickness of the plate as seen in the cut, default .10 * size (it need not be the real one);  inside  how far back the hollow goes
//     tint   linear color of the paint on the walls, default the enamel yellow
//   The widest moods leave room for the screws of the sheets: corners at .41, .39 size, cheeks at .43, .08 size, each up to .035 size in
//     radius (washers less). The raging eyes reach .39, .335; the mouth .41, -.46. Nothing else may cover the panel.
//
// FOR THE ACTOR.  Call express() in pose() and tick() in tick():
//   face.express(mood, k = 1, snap = false)   every mood of the game: idle blink wink grit angry rage bellow shock manic haha chuckle smug
//       sleepy yawn sniff stun dazed chatter ko. Outlines spring over in .08 s with a small overshoot. k < 1 = only part of the way from idle.
//       Same mood again costs nothing. `snap` jumps (stills). 'blink' shuts only the eyes; the mouth keeps the mood before.
//   face.blink(hold = .05)       one quick blink on top of any mood
//   face.look(x, y)              -1..1: the eyes (and the light behind them) shift that way
//   face.glow = 0..1             warm light behind eyes and mouth: wind-ups. Rage and bellow bring .35 and .45 by themselves (face.fury = false stops it)
//   face.brow = -1..1            lasting brow: -1 pulls the inner corners down (menace), +1 lifts them (worry). Mood changes give a short one by themselves
//   face.flash = 0..1            the white of a hit, as uFlash of the skin.   face.reduce = true: no overshoot, no flicker
//   face.flinch = -1..1          the original's squash of the whole face in a blow (its `flinch`)
//   face.tick(dt)                any dt from 0 up; never blows up
import * as T from 'three';
import { drawFace, registerMask } from '../../../game/src/actors/faces.js';
const { min, max, abs, exp, sin, cos, sqrt, hypot, PI } = Math;
const EYE = 34, MOUTH = 40, TOOTH = 4, TOTAL = EYE * 2 + MOUTH + TOOTH * 2, START = [0, EYE, EYE * 2, EYE * 2 + MOUTH, EYE * 2 + MOUTH + TOOTH];
export const MOODS = ['idle', 'blink', 'wink', 'grit', 'angry', 'rage', 'bellow', 'shock', 'manic', 'haha', 'chuckle', 'smug', 'sleepy', 'yawn', 'sniff', 'stun', 'dazed', 'chatter', 'ko'];
// What a mood does to the brow the moment it comes, and the light it brings.
const ACCENT = { grit: -1, angry: -1.2, rage: -1.6, bellow: -1.4, shock: 1.3, manic: 0.9, haha: 0.6, chuckle: 0.4, stun: -0.8, dazed: 0.6, smug: 0.5, ko: 1, chatter: -0.5 }, LIT = { rage: 0.35, bellow: 0.45 };

// Eyes, tense eyes, gasp and smirk are the game's own (game/src/actors/bullies/*.js, registerMask). The resting eyes and teeth are measured off
// the bully sheets, where the same shapes are cleaner; every mood that keeps or stretches them follows.
const SMIRK = [-33, -10, -19, -19, -7, -15, 3, -21, 14, -14, 22, -17, 36, -3, 25, -28, 12, -25, 2, -35, -10, -26, -21, -30], REST = {
  saw: { mask: { eyes: ['low', 'peak'], tense: ['blade', 'hook'], side: 1, gasp: 3, teeth: [-34.7, -13.5, -16.7, -19.2, -8.6, -13.1, 3.1, -19.2, 14.7, -11.3, 21.6, -14.9, 40.8, -4.5, 26.4, -26.4, 18.3, -24.5, 8.1, -33.1, -5.9, -26.6, -17.1, -32.4] },
    eyes: [[-40.5, 16.2, -6.3, 10.3, -27.9, -2.7], [31.5, 28.8, 8.5, 3.6, 40.8, 1.4]] },
  bomb: { mask: { eyes: ['drop', 'high'], tense: ['low', 'peak'], side: 1, gasp: 2, grin: SMIRK, smirk: SMIRK, teeth: [-28.9, -19.5, -13.5, -4.4, -1.8, -10.5, 9.6, -3.3, 22.8, -14.0, 24.2, -26.5, 10.5, -20.4, -0.5, -27.0, -10.9, -20.7, -21.1, -26.8] },
    eyes: [[-37.7, 21.1, -2.6, 24.4, -22.8, 2.6], [32.8, 33.2, 8.2, 10.4, 37.7, 4.7]] },
  walker: { mask: { eyes: ['dart', 'wedge'], tense: ['low', 'blade'], gasp: 2, teeth: [-41.1, -7.5, -25.3, -17.6, -17.8, -9.8, -9.5, -17.4, -1.4, -9.7, 6.6, -17.4, 15.6, -9.8, 23.9, -17.6, 40.5, -7.5, 24.3, -37.6, 15.4, -29.0, 6.2, -37.6, -1.2, -31.5, -6.2, -37.6, -14.7, -29.0, -25.3, -37.6] },
    eyes: [[-36.7, 29.9, -7.7, 8.9, -30.9, -1.5], [38.2, 25.5, 5.6, 5.8, 29.7, -2.7]] },
};
for (const id in REST) registerMask('cut/' + id, REST[id].mask);

// ---- outlines
const area = (l) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const wound = (flat) => { const l = []; for (let i = 0; i < flat.length; i += 2) l.push([flat[i], flat[i + 1]]); return area(l) < 0 ? l.reverse() : l; };
const cache = new Map();
// The game's own drawing, listened to: { eyes: [left, right], mouth, teeth: [2] or [], hot: [2] or [] }.
function outlines(id, mood) {
  const key = `${id}/${mood}`;
  if (cache.has(key)) return cache.get(key);
  const ink = [], gold = [], hot = [];
  drawFace((c, l) => (c === 'ink' ? ink : c === 'gold' ? gold : hot).push(wound(l)), 'cut/' + id, mood, 'ink', 'gold');
  if (!REST[id].plain) drawFace((c, l) => (REST[id].plain ??= []).push(l.join()), 'cut/' + id, 'idle');
  drawFace((c, l) => { const i = REST[id].plain.indexOf(l.join()); if (i === 0 || i === 1) ink[i] = wound(REST[id].eyes[i].map((v) => v / 100)); }, 'cut/' + id, mood);
  // The game's plate has no screws. Room for those of the sheets: corners and, on the walker, the middle of the sides.
  for (const i of [0, 1]) if (!REST[id].eyes.some((e) => wound(e.map((v) => v / 100)).join() === ink[i].join())) ink[i] = ink[i].map(([x, y]) => [max(-0.39, min(0.39, x)), min(y, abs(x) > 0.26 ? 0.335 : 0.4)]);
  // The raging eyes lose height at the tip that way; the inner corners go down instead, so the scowl stays as steep.
  if (hot.length) for (const i of [0, 1]) ink[i] = ink[i].map(([x, y]) => (abs(abs(x) - 0.065) < 0.004 ? [x, 0.145] : y < 0.03 && abs(x) > 0.3 ? [x * 0.94, y] : [x, y]));
  // Teeth are plate left standing: their roots reach up into the lip.
  const teeth = gold.map((t) => { const top = max(...t.map((p) => p[1])); const up = t.map(([x, y]) => [x, y > top - 0.05 ? y + 0.07 : y]); if (up.length === 3) up.push([...up[2]]); return up; });
  const o = { eyes: [ink[0], ink[1]], mouth: ink[2], teeth, hot }; cache.set(key, o); return o;
}
// Pairs the corners of two closed outlines, in order and all the way round, with the least travel. A corner may split or join.
export function pair(A, B) {
  const m = A.length, n = B.length, mid = (l) => l.reduce((s, p) => [s[0] + p[0] / l.length, s[1] + p[1] / l.length], [0, 0]), a = mid(A), b = mid(B);
  const d = (p, q) => { const x = p[0] - q[0], y = p[1] - q[1], u = x - a[0] + b[0], v = y - a[1] + b[1]; return x * x + y * y + 2 * (u * u + v * v); }, D = A.map((p) => B.map((q) => d(p, q)));
  let best = Infinity, path = null;
  // Every way to begin: corner 0 of A with corner s of B, closing on the same pair.
  for (let s = 0; s < n; s++) {
    const C = new Float64Array((m + 1) * (n + 1)).fill(Infinity), W = n + 1; C[0] = D[0][s];
    for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { if (!i && !j) continue; const c = D[i % m][(j + s) % n]; C[i * W + j] = c + min(i && j ? C[(i - 1) * W + j - 1] : Infinity, i ? C[(i - 1) * W + j] : Infinity, j ? C[i * W + j - 1] : Infinity); }
    if (C[m * W + n] >= best) continue; best = C[m * W + n]; path = [];
    for (let i = m, j = n; i || j; ) { if (i < m || j < n) path.push([i % m, (j + s) % n]); else path.push([0, s]); const di = i && j ? C[(i - 1) * W + j - 1] : Infinity, up = i ? C[(i - 1) * W + j] : Infinity, le = j ? C[i * W + j - 1] : Infinity; if (di <= up && di <= le) (i--, j--); else if (up <= le) i--; else j--; }
  }
  return path.reverse();
}
const close = (p, q) => abs(p[0] - q[0]) + abs(p[1] - q[1]) < 0.0012;
// One closed outline on springs.
class Line {
  constructor(cap) { this.cap = cap; this.p = []; this.v = []; this.to = []; this.goal = null; this.still = true; }
  set(goal) { this.goal = goal; this.p = goal.map((p) => [...p]); this.v = goal.map(() => [0, 0]); this.to = goal; this.still = true; }
  aim(goal) {
    if (goal === this.goal) return;
    if (!this.goal) return this.set(goal);
    // Corners that lie together count as one; if there are still too many, the flattest go.
    let P = this.p.map((p, i) => ({ p, v: this.v[i] })).filter((q, i, l) => !close(q.p, l[(i + 1) % l.length].p));
    if (P.length < 3) P = this.p.slice(0, 3).map((p, i) => ({ p, v: this.v[i] }));
    while (P.length + goal.length > this.cap) { let k = 0, low = Infinity; P.forEach((q, i) => { const a = P[(i + P.length - 1) % P.length].p, b = P[(i + 1) % P.length].p, s = abs((q.p[0] - a[0]) * (b[1] - a[1]) - (q.p[1] - a[1]) * (b[0] - a[0])); if (s < low) (low = s), (k = i); }); P.splice(k, 1); }
    const way = pair(P.map((q) => q.p), goal);
    this.p = way.map(([i]) => [...P[i].p]); this.v = way.map(([i]) => [...P[i].v]); this.to = way.map(([, j]) => goal[j]); this.goal = goal; this.still = false;
  }
  // The exact course of a damped spring, so any step is safe.
  tick(dt, w, z) {
    if (this.still || !dt) return;
    const e = exp(-z * w * dt), W = w * sqrt(1 - z * z), c = cos(W * dt), s = sin(W * dt); let rest = 0;
    this.p.forEach((p, i) => { const v = this.v[i], t = this.to[i]; for (let k = 0; k < 2; k++) { const x = p[k] - t[k], b = (v[k] + z * w * x) / W; p[k] = t[k] + e * (x * c + b * s); v[k] = e * (v[k] * c - (x * W + z * w * b) * s); rest = max(rest, abs(p[k] - t[k]) + abs(v[k]) * 0.02); } });
    if (rest < 2e-4) this.set(this.goal);
  }
}

// ---- the panel
const HEAD = `
uniform vec2 uP[${TOTAL}];uniform vec2 uL[5];uniform vec4 uB[5];uniform vec2 uHot[8];uniform vec3 uTint;uniform float uDeep,uInside,uGlow,uHotK,uFlashK,uPaint;uniform vec2 uLook;uniform mat3 normalMatrix;
varying vec2 vF;varying vec3 vRay;
float gAlpha,gHole,gLit,gOpen;vec3 gN,gCol,gSelf,gHalo;float gRough,gMetal;
float fh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float fn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh(i),fh(i+vec2(1.,0.)),f.x),mix(fh(i+vec2(0.,1.)),fh(i+vec2(1.,1.)),f.x),f.y);}
// How far p lies from outline k (inside < 0) and which way is out (g). On the way round, where the ray r leaves through its wall (t, nor).
float outline(int k,vec2 p,vec2 r,inout float t,inout vec2 nor,out vec2 g){
  float best=1e9,s=1.;g=vec2(0.,1.);int a0=int(uL[k].x),n=int(uL[k].y);
  for(int i=0;i<n;i++){vec2 a=uP[a0+i],e=uP[a0+(i+1==n?0:i+1)]-a;float ee=dot(e,e);if(ee<1e-9)continue;vec2 w=p-a,q=w-e*clamp(dot(w,e)/ee,0.,1.);float d=dot(q,q);if(d<best){best=d;g=q;}
    float cr=e.x*w.y-e.y*w.x;bool up=p.y>=a.y,lo=p.y<a.y+e.y,le=cr>0.;if((up&&lo&&le)||(!up&&!lo&&!le))s=-s;
    float den=r.x*e.y-r.y*e.x;if(abs(den)>1e-9){float h=(e.x*w.y-e.y*w.x)/den,u=(r.x*w.y-r.y*w.x)/den;if(h>0.&&u>=0.&&u<=1.&&h<t){t=h;nor=vec2(e.y,-e.x)/sqrt(ee);if(dot(nor,r)>0.)nor=-nor;}}}
  best=sqrt(best);g=best>1e-6?g/best*s:g;return best*s;}
// The lamp in his head: hot in the middle behind each hole, amber on the back wall.
vec3 lamp(vec2 q){float eyes=exp(-40.*dot(q-vec2(.21,.14)-uLook*.03,q-vec2(.21,.14)-uLook*.03))+exp(-40.*dot(q+vec2(.21,-.14)-uLook*.03,q+vec2(.21,-.14)-uLook*.03)),m=exp(-dot((q-vec2(0.,-.22))*vec2(3.6,9.),(q-vec2(0.,-.22))*vec2(3.6,9.)));
  float h=max(eyes,m);return vec3(1.,.15,.004)*(.05+.55*h)+vec3(3.,2.15,.75)*h*h*h*h*uGlow;}
float hot(vec2 q,int k){float d=-1e9;for(int i=0;i<4;i++){vec2 a=uHot[k+i],e=uHot[k+(i==3?0:i+1)]-a;d=max(d,dot(q-a,vec2(e.y,-e.x))/max(length(e),1e-5));}return d;}
void cut(){
  vec2 p=vF;vec3 r3=normalize(vRay);vec2 r=r3.xy/max(-r3.z,.02);float px=max(length(vec2(length(dFdx(p)),length(dFdy(p))))*.75,1e-5);
  float d=1e9,t=1e9;vec2 g=vec2(0.,1.),nor=vec2(0.,1.),h;
  const float FAR=.10;
  for(int k=0;k<3;k++){vec4 b=uB[k];vec2 o=max(b.xy-p,p-b.zw);if(max(o.x,o.y)>FAR){d=min(d,length(max(o,0.)));continue;}
    float e=outline(k,p,r,t,nor,h);if(k==2)for(int j=3;j<5;j++)if(uL[j].y>0.){vec2 h2;float f=-outline(j,p,r,t,nor,h2);if(f>e){e=f;h=-h2;}}if(e<d){d=e;g=h;}}
  // Edges, from the hole outward: chamfer, bare metal, the broken lip of the paint.
  float n1=fn(p*46.+3.),n2=fn(p*150.),n3=fn(p*11.+7.),cham=.0036,bare=cham+.0008+.0022*n1+.011*smoothstep(.66,.84,n1*.55+n3*.45)*uPaint;
  gHole=clamp(.5-d/px,0.,1.);float ch=clamp(.5+(d-cham)/px,0.,1.),pr=smoothstep(-.0022,.0008,d-bare);gAlpha=clamp(.5-(d-bare-.0022)/max(px,.0012),0.,1.);
  // The rim, seen from the front.
  float slope=mix(1.15,mix(.05,.75,pr),ch);gN=normalize(vec3(-g*slope+(vec2(n2,fn(p*150.+31.))-.5)*.35*ch,1.));
  vec3 steel=vec3(.56,.53,.49)*(.75+.5*n2),prim=vec3(.62,.56,.46);gCol=mix(mix(vec3(.60,.56,.47),steel,ch),prim,pr);gRough=mix(.36,.6,pr)+.12*n2;gMetal=mix(mix(.55,.8,ch),0.,pr);gLit=1.;gOpen=1.;gSelf=vec3(0.);
  // Through the hole.
  if(gHole>0.){float back=uDeep,wall=clamp((back-t)/(length(r)*px+1e-4)+.5,0.,1.),f=min(t/back,1.);
    vec3 N=vec3(nor,0.);float skin=smoothstep(.10,.22,f+.12*(n2-.5));vec3 c=mix(steel,mix(uTint,vec3(.05,.035,.02),.25+.55*f),skin);
    float open=mix(.62,.02,smoothstep(0.,1.,f))*wall;
    vec2 q=p+r*uInside;float dim=uGlow;
    vec3 room=vec3(.0075,.0065,.0068)*(.55+.9*fn(q*38.))+lamp(q)*dim*mix(.12,1.,smoothstep(.0,.052,-d));
    vec3 side=lamp(p+r*t)*dim*(.10+.9*f*f)*mix(vec3(1.),uTint*1.6,.6);
    float ember=0.;if(uHotK>0.){vec2 z=p+r*back*.55;float v=min(hot(z,0),hot(z,4));float v0=clamp(.5-v/px,0.,1.);ember=v0;room=mix(room,vec3(.86,.012,.006)+vec3(.25,.36,.02)*smoothstep(-.012,-.04,v),v0*uHotK);room+=vec3(.5,.02,.004)*exp(-max(v,0.)*26.)*uHotK*(1.-v0)*.5;}
    float w=wall*(1.-ember*uHotK*step(back*.55,t));
    gCol=mix(gCol,c,gHole);gN=normalize(mix(gN,N+vec3(0.,0.,.12),gHole));gRough=mix(gRough,.62,gHole);gMetal=mix(gMetal,.25*(1.-skin),gHole);gLit=mix(1.,open,gHole);gSelf=mix(room,side,w)*gHole;gAlpha=max(gAlpha,gHole);}
  // Light that leaks out over the rim and the paint.
  float rimlight=exp(-max(d,0.)*42.)*(1.-gHole);gHalo=(vec3(1.,.26,.02)*uGlow*.4+vec3(.8,.05,.01)*uHotK*.18*step(0.,p.y))*rimlight*smoothstep(.5,.43,max(abs(p.x),abs(p.y)));
  gSelf+=gHalo*2.*(1.-gHole)*(1.-pr);
}
`;
function panelMaterial(u) {
  const m = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, metalness: 1, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = `varying vec2 vF;varying vec3 vRay;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=position.xy;vRay=position-(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;');
    s.fragmentShader = (HEAD + s.fragmentShader)
      .replace('#include <map_fragment>', 'cut();if(gAlpha<.003&&max(gHalo.r,gHalo.g)<.002)discard;diffuseColor.rgb=gCol;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normalMatrix*gN);')
      .replace('#include <opaque_fragment>', 'outgoingLight=outgoingLight*gLit+gSelf+uFlashK*vec3(1.,.55,.7)*gLit;\n#include <opaque_fragment>')
      .replace('#include <premultiplied_alpha_fragment>', 'gl_FragColor=vec4(gl_FragColor.rgb*gAlpha+gHalo*(1.-gAlpha),gAlpha);');
  };
  m.customProgramCacheKey = () => 'bully2face';
  return m;
}

export function makeFace(id, { node = 'head', size = 1, z = 0, x = 0, y = 0, deep = 0.1, inside = 0.34, tint = [0.8, 0.4, 0.01] } = {}) {
  const P = Array.from({ length: TOTAL }, () => new T.Vector2()), L = START.map((a) => new T.Vector2(a, 0)), B = START.map(() => new T.Vector4()), hot = Array.from({ length: 8 }, () => new T.Vector2());
  const u = { uP: { value: P }, uL: { value: L }, uB: { value: B }, uHot: { value: hot }, uTint: { value: new T.Vector3(...tint) }, uDeep: { value: deep }, uInside: { value: inside }, uGlow: { value: 0 }, uHotK: { value: 0 }, uFlashK: { value: 0 }, uPaint: { value: 1 }, uLook: { value: new T.Vector2() } };
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), panelMaterial(u)); mesh.name = 'face'; mesh.position.set(x, y, z + 0.003); mesh.scale.setScalar(size); mesh.receiveShadow = true; mesh.renderOrder = -1;
  const lines = [new Line(EYE), new Line(EYE), new Line(MOUTH)], rest = outlines(id, 'idle');
  let mood = '', kept = 'idle', much = 1, shut = 0, teeth = [], grow = 0, growTo = 0, kick = 0, kickV = 0, brow = 0, gx = 0, gy = 0, lx = 0, ly = 0, warm = 0, hotK = 0, hotTo = 0, time = 0, dirty = true;
  // k of the way from idle to a mood, corner by corner.
  const part = new Map(), between = (a, b, k, tag) => { if (k >= 0.999 || a === b) return b; const q = Math.round(max(k, 0) * 20) / 20, key = `${tag}/${q}`; if (!part.has(key)) part.set(key, pair(a, b).map(([i, j]) => [a[i][0] + (b[j][0] - a[i][0]) * q, a[i][1] + (b[j][1] - a[i][1]) * q])); return part.get(key); };
  function aim(snap) {
    const lids = shut > 0 || mood === 'blink', E = outlines(id, lids ? 'blink' : mood), M = outlines(id, kept);
    const goals = [0, 1].map((i) => (lids ? E.eyes[i] : between(rest.eyes[i], E.eyes[i], much, `${mood}/${i}`))); goals.push(between(rest.mouth, M.mouth, much, `${kept}/m`));
    goals.forEach((g, i) => (snap ? lines[i].set(g) : lines[i].aim(g)));
    if (M.teeth.length) teeth = M.teeth; growTo = M.teeth.length ? much : 0; if (E.hot.length) E.hot.forEach((l, i) => l.forEach((p, j) => hot[i * 4 + j].set(...p))); hotTo = E.hot.length ? much : 0;
    if (snap) (grow = growTo), (hotK = hotTo), (kick = kickV = 0);
    dirty = true;
  }
  function write() {
    const reach = (gx || gy) ? 0.022 : 0;
    lines.forEach((l, k) => {
      const b = [9, 9, -9, -9];
      l.p.forEach(([a, c], i) => {
        if (k < 2) {
          // The brow: only the upper edge gives way, most at the nose.
          const top = max(0, min(1, (c - 0.08) / 0.2)), inner = 1 - min(1, abs(a) / 0.44), bw = brow + kick;
          c += bw * top * (0.055 * inner - 0.014 * (1 - inner)) + ly * reach; a += lx * reach;
        }
        P[START[k] + i].set(a, c); b[0] = min(b[0], a); b[1] = min(b[1], c); b[2] = max(b[2], a); b[3] = max(b[3], c);
      });
      L[k].y = l.p.length; B[k].set(...b);
    });
    // Teeth come down out of the lip.
    for (let i = 0; i < 2; i++) { const t = teeth[i], on = t && grow > 0.02; L[3 + i].y = on ? 4 : 0; if (on) { const top = max(...t.map((p) => p[1])); t.forEach(([a, c], j) => P[START[3 + i] + j].set(a, top - (top - c) * grow)); } }
    dirty = false;
  }
  const face = {
    parts: [{ node, mesh, name: 'face' }], mesh, glow: 0, brow: 0, flash: 0, flinch: 0, fury: true, reduce: false, moods: MOODS, uniforms: u,
    get mood() { return mood; },
    express(next, k = 1, snap = false) {
      next ||= 'idle'; k = max(0, min(1, k)); if (next === mood && abs(k - much) < 0.02 && !snap) return;
      if (next !== mood && !snap && next !== 'blink' && mood !== 'blink') kickV += (ACCENT[next] ?? -0.25) * (face.reduce ? 8 : 26);
      mood = next; much = k; if (next !== 'blink') kept = next; aim(snap || !lines[0].goal);
    },
    blink(hold = 0.05) { shut = hold + 0.03; aim(); },
    look(a = 0, b = 0) { gx = max(-1, min(1, a)); gy = max(-1, min(1, b)); },
    tick(dt = 0) {
      if (!lines[0].goal) face.express('idle'); dt = min(dt, 0.25); time += dt;
      if (shut > 0 && (shut -= dt) <= 0) { shut = 0; aim(); }
      const lids = shut > 0 || mood === 'blink', z = face.reduce ? 0.97 : 0.66, busy = lines.some((l) => !l.still);
      lines.forEach((l, i) => l.tick(dt, i < 2 && lids ? 120 : 52, i < 2 && lids ? 0.9 : z));
      // The accent of the brow swings out in a fifth of a second.
      const e = exp(-14 * dt), a = kick, v = kickV + 14 * a; kick = e * (a + v * dt); kickV = e * (kickV - 14 * v * dt); if (abs(kick) + abs(kickV) * 0.05 < 1e-3) kick = kickV = 0;
      const soft = (r) => 1 - exp(-dt * r); lx += (gx - lx) * soft(22); ly += (gy - ly) * soft(22); const b = max(-1.5, min(1.5, face.brow)); const was = brow; brow += (b - brow) * soft(26);
      grow += (growTo - grow) * soft(38); hotK += (hotTo - hotK) * soft(24); if (hotK < 0.004) hotK = 0; if (abs(growTo - grow) < 0.003) grow = growTo;
      warm += (max(face.glow, face.fury ? (LIT[mood] ?? 0) * much : 0) - warm) * soft(20); if (warm < 0.002) warm = 0;
      u.uGlow.value = warm * (face.reduce ? 1 : 0.93 + 0.05 * sin(time * 31) + 0.04 * sin(time * 47.3 + 1)); u.uHotK.value = hotK; u.uFlashK.value = face.flash; mesh.scale.set(size * (1 - 0.06 * face.flinch), size * (1 + 0.12 * face.flinch), size); u.uLook.value.set(lx, ly);
      if (busy || dirty || kick || abs(brow - was) > 1e-5 || abs(gx - lx) + abs(gy - ly) > 1e-4 || abs(growTo - grow) > 0) write();
    },
    // Jump to the end of every movement, for stills.
    settle() { aim(true); grow = growTo; hotK = hotTo; brow = face.brow; lx = gx; ly = gy; warm = max(face.glow, face.fury ? (LIT[mood] ?? 0) * much : 0); shut = 0; write(); face.tick(0); },
  };
  face.express('idle', 1, true); face.tick(0);
  return face;
}
