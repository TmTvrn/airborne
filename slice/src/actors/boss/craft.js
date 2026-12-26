// Carpentry for things the size of a village: planks, balloons, huts, and the crew that lives on them.
import { sides, tau, WOOL, LEAF, HIDE, BARK, CORD, GLASS, WING } from '../big/loom.js';
import { passenger } from '../big/crew.js';
import { bark, flax, twig } from '../big/wicker.js';

const { sin, cos, abs, max, min, PI, sign, sqrt, hypot } = Math;
export const cream = 0xf3e4c4, honey = 0xe3a548, ink = 0x1b1226, plum = 0x5a2f55, lamp = 0xffd98a;
export { bark, flax, twig };

const norm = ([x,y,z]) => { const l = hypot(x,y,z)||1; return [x/l,y/l,z/l]; };
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

/** A split plank from a to b, `up` is the side that shows. Rounded edges, crooked ends. */
export function plank(m, b, color, a, z, width, thick, up = [-1,0,0], tile = BARK) {
  const d = [0,1,2].map(i=>z[i]-a[i]), side = norm(cross(d,up)), face = norm(cross(side,d));
  const skew = (m.rand()-.5)*.22*width, steps = 3;
  m.patch(b,color,tile,8,steps+2,(u,v)=>{
    const j = Math.round(v*(steps+2)), cap = j===0||j===steps+2;
    const k = min(1,max(0,(j-1)/steps)), c = cos(u*tau+PI/4), s = sin(u*tau+PI/4), q = 1/max(abs(c),abs(s));
    const w = cap ? 0 : c*min(q,1.27)*width/2*(1+.05*sin(k*9+width)), h = cap ? 0 : s*min(q,1.27)*thick/2;
    const at = k+(cap ? 0 : skew*c*(k-.5)/max(.001,hypot(...d)));
    return [[0,1,2].map(i=>a[i]+d[i]*at+side[i]*w+face[i]*h),.72+.34*max(0,s)+.12*sin(k*5+width*7)];
  });
}

export const loop = (n, at) => Array.from({length:n+1},(_,i)=>at(tau*i/n));

/** A round frame of twisted cord standing in the y-z plane, facing the nose. */
export function hoop(m, b, color, [x,y,z], r, thick, squeeze = 1) {
  m.rod(b,color,loop(16,a=>[x+.02*sin(a*5),y+r*squeeze*cos(a),z+r*sin(a)]),thick,thick,CORD,24,6);
}
/** A dark hole one can look into. */
export function hole(m, b, [x,y,z], r, squeeze = 1, color = ink) {
  m.patch(b,color,HIDE,16,3,(u,v)=>[[x+.25*(1-v*v),y+r*squeeze*v*cos(u*tau),z+r*v*sin(u*tau)],.35+.35*v]);
}

const button = (m, b, x, y, z, r) => {
  m.ball(b,cream,[x,y,z],[r*.35,r,r],0,8,HIDE);
  m.ball(b,ink,[x-r*.3,y-r*.05,z],[r*.24,r*.55,r*.55],0,6,GLASS);
};
/** A seed-balloon of radius 1 with its knot at y = -1.25. Patchwork gores, a net, and the face somebody painted on it. */
export function balloon(m, b, color, mood) {
  const gores = 9;
  const skin = (a,v,out = 1) => {
    const f = PI*(.03+.95*v), r = sin(f)**.86*(1+.05*cos(gores*a))*out;
    return [r*cos(a),-cos(f)*(1.02-.13*(1-v))-(1-v)**6*.22,r*sin(a)];
  };
  for (let i=0;i<gores;i++) {
    const patchy = m.rand()>.8;
    m.patch(b,i%2 ? cream : patchy ? 0xd7b98a : color,WING,4,9,(u,v)=>{
      const a = PI+tau*(i+u-.5)/gores;
      return [skin(a,v),.62+.4*sin(PI*v)-.2*abs(2*u-1)**6];
    });
    m.rod(b,flax,Array.from({length:8},(_,k)=>skin(PI+tau*(i+.5)/gores,.06+k*.12,1.015)),.028,.028,CORD,9,3);
  }
  for (const v of [.3,.72]) m.rod(b,twig,loop(18,a=>skin(a,v+.02*sin(3*a),1.03)),.03,.03,CORD,18,3);
  // One patch nobody got the color right for.
  m.ball(b,honey,[-.62,-.48,.5],[.1,.2,.24],.2,8,HIDE);
  for (const s of sides) button(m,b,-.95,.3,s*.31,.185);
  for (const s of sides) m.rod(b,plum,[[-.99,.5+.09*mood*s,s*.2],[-1.03,.6,s*.34],[-.94,.56-.12*mood,s*.52]],.045,.03,HIDE,5,5);
  m.rod(b,plum,[-2,-1,0,1,2].map(k=>[-1.03+.025*k*k,-.14-.055*k*k*(mood>0 ? 1 : -1)+.05*k*(1-abs(mood)),k*.1]),.05,.05,HIDE,8,5);
  // Dandelion down on top, the reason why it flies.
  for (let i=0;i<10;i++) {
    const a = i*2.4, r = .12+.3*sqrt(i/10);
    m.leaf(b,i%3 ? 0xfff6df : flax,[0,.98,0],[r*cos(a)*1.7,1.62-.5*r,r*sin(a)*1.7],.07,[cos(a+1),.2,sin(a+1)]);
  }
  m.rod(b,bark,loop(8,a=>[.13*cos(a),-1.17,.13*sin(a)]),.06,.06,CORD,12,5);
  m.leaf(b,color,[0,-1.17,0],[-.2,-1.5,.2],.13,[1,0,0]);
  m.leaf(b,cream,[0,-1.17,0],[.16,-1.52,-.18],.13,[1,0,0]);
}
/** What is left of one: a wet sock with crosses for eyes, hanging down from the end of its rope. */
export function rag(m, b, color) {
  for (let i=0;i<4;i++) m.patch(b,i%2 ? cream : color,WING,3,7,(u,v)=>{
    const a = tau*(i+u)/4, r = .1+.42*sin(PI*min(1,v*.78+.05))*(1+.3*sin(a*3+v*6));
    return [[r*cos(a)*.62+.12*sin(v*7),-1.75*v,r*sin(a)],.4+.5*v];
  });
  for (const s of sides) for (const k of sides) m.rod(b,ink,[[-.36,-.9-.1*k,s*.17-.1],[-.38,-.9+.1*k,s*.17+.1]],.035,.035,HIDE,1,4);
}

/** A hut with a leaf-shingle roof, a crooked chimney, a round window with the light still on. */
export function hut(m, b, wall, roof, r = 1, tall = 1.25) {
  const { rod, leaf, patch, ball } = m;
  patch(b,wall,WOOL,18,5,(u,v)=>{
    const a = u*tau, q = r*(.88+.16*sin(PI*v)+.03*cos(5*a));
    return [[q*cos(a),v*tall,q*sin(a)],.55+.5*v];
  });
  for (let i=0;i<7;i++) { const a = tau*(i+.5)/7; rod(b,bark,[[r*.92*cos(a),0,r*.92*sin(a)],[r*1.03*cos(a),tall*.5,r*1.03*sin(a)],[r*.92*cos(a),tall,r*.92*sin(a)]],.07,.06,BARK,4,5); }
  for (let row=0;row<4;row++) for (let i=0;i<11-row*2;i++) {
    const n = 11-row*2, a = tau*(i+.5*(row%2))/n, q = r*(1.36-.32*row), y = tall+.02+.34*row;
    leaf(b,row%2 ? roof[0] : roof[(i+row)%2],[q*.42*cos(a),y+.58,q*.42*sin(a)],[q*1.06*cos(a),y-.22,q*1.06*sin(a)],.33*r,[cos(a)*.6,1,sin(a)*.6],.42);
  }
  ball(b,roof[1],[0,tall+1.42,0],[.16,.24,.16],0,8,LEAF);
  hoop(m,b,twig,[-r*1.02,tall*.52,.02],.34*r,.065);
  ball(b,lamp,[-r*.99,tall*.52,.02],[.07,.31*r,.31*r],0,12,GLASS);
  rod(b,bark,[[-r*1.09,tall*.52-.32*r,.02],[-r*1.1,tall*.52+.32*r,.02]],.03,.03,BARK,1,4);
  rod(b,bark,[[-r*1.09,tall*.52,-.32*r],[-r*1.1,tall*.52,.34*r]],.03,.03,BARK,1,4);
  rod(b,0x7c4a3a,[[.2,tall+.6,r*.5],[.26,tall+1.2,r*.62],[.2,tall+1.5,r*.55]],.13,.15,HIDE,4,7);
}

/** One of the crew from the hips up. Hands, head and eyes move, see `play`. */
export const mate = (m, parent, name, kind, at) => passenger(m,parent,name,kind,at);

/** What somebody on deck is doing. Every mood is loud enough to be read from across the clearing. */
export function play(p, name, t, mood, k = 0, scale = 1) {
  const b = p[name], head = p[name+'head'], hand = s => p[name+'hand'+s].rotation;
  const q = t+k*1.7, set = (y, tilt, l, r, z = 0) => { b.rotation.set(tilt,0,z); hand(-1).set(l,0,0); hand(1).set(-r,0,0); b.scale.set(scale,scale*y,scale); };
  let wide = 1;
  if (mood==='panic') { set(1+.12*abs(sin(q*13)),.18*sin(q*9),1.5+.5*sin(q*21),1.5+.5*sin(q*19)); head.rotation.set(.3*sin(q*17),.7*sin(q*8),-.2); wide = 1.45; }
  else if (mood==='cheer') { set(1+.16*max(0,sin(q*8)),.08*sin(q*4),1.35,1.35+.3*sin(q*8),-.1); head.rotation.set(0,.2*sin(q*4),-.25); }
  else if (mood==='pull') { const h = sin(q*5); set(1-.08*h,.1*h,.7+.5*h,.7-.5*h,.25*h); head.rotation.set(.1*h,0,.15*h); }
  else if (mood==='duck') { set(.72+.04*sin(q*23),0,1.25,1.25,-.15); head.rotation.set(0,.1*sin(q*20),.35); wide = 1.3; }
  else if (mood==='point') { set(1.02,-.1,-.2,1.02+.12*sin(q*9),-.16); head.rotation.set(0,.12*sin(q*3),-.12); }
  else if (mood==='sulk') { set(.86,.05*sin(q),-.5,-.5,-.2); head.rotation.set(.05*sin(q),0,.38); wide = .5; }
  else if (mood==='argue') { const a = max(0,sin(q*1.3)); set(1+.1*a*abs(sin(q*11)),.12*sin(q*2),.3+a*(.9+.4*sin(q*15)),.2+a*(1.1+.4*sin(q*17)),-.12*a); head.rotation.set(.15*sin(q*6)*a,.5*sin(q*1.3+.6),-.1); wide = 1+.3*a; }
  else { set(1+.03*sin(q*3),.09*sin(q*2),.2+.3*sin(q*2),.5+.5*max(0,sin(q*.9))*sin(q*9)); head.rotation.set(.12*sin(q*1.6),.45*sin(q*.8),.05*sin(q*3)); }
  const blink = max(0,cos(q*1.83))**90;
  for (const s of sides) p[name+'eyes'+s].scale.set(1,wide*max(.08,1-blink),wide>1.2 ? 1.15 : 1);
}
export { sides, tau, WOOL, LEAF, HIDE, BARK, CORD, GLASS, WING, sign };

/** A sculptor whose joints all end in `tag`, so the same face can be built five times over. `:` is reserved by the sky of patina.js. */
export const tagged = (m, tag) => ({ ...m, joint: (name, ...rest) => m.joint(name+tag, ...rest) });
/** The joints of one of them, under their plain names. */
export const untagged = (p, tag) => Object.fromEntries(Object.entries(p).filter(([k]) => k.endsWith(tag)).map(([k,v]) => [k.slice(0,-tag.length),v]));
