import { loud } from '../distance.js';
import { shell, cannon } from './ram.js';
import { AMBER } from '../../core/config.js';
import { puppet, spring, sides, tau, GLASS, WING, CORD, HIDE, FELT } from './loom.js';

const { sin, cos, max } = Math;
const ivory = 0xffe6af, flax = 0xdca670, ink = 0x302556, violet = 0x56448e;
const tar = 0x160f24, rust = 0xc15a36, teal = 0x348586, oak = 0x65362f;

// Curved panels share a scalloped hem. The little back fans have their own
// hinges so they can trail the power stroke without closing over the freight.
function sail({joint, patch, rod, ball}, body, s, rear) {
  const b = joint((rear ? 'fan' : 'sail')+s,body,rear ? .69 : -.25,rear ? -.05 : .26,s*.48);
  const at = (u,v) => {
    const f = u*2-1, bulge = sin(v*tau/2)**.58;
    const chord = (.09 + .97*bulge + .21*v)*f;
    const z = v*(1-.105*f*f+.021*cos(5*tau*u));
    return [
      v*(rear ? 1.48 : -.58) + chord*.8,
      v*(rear ? -1.46 : 1.83) - chord*(rear ? .58 : .98) + .21*bulge*(1-f*f),
      s*z*(rear ? 3.28 : 4.63)
    ];
  };
  let start = 0;
  for (const [end,dye,n] of [[.22,violet,4],[.76,ivory,10],[.83,flax,2],[.96,ink,4],[1,ivory,2]]) {
    patch(b,dye,WING,20,n,(u,v) => {
      const d = start+(end-start)*v;
      return [at(u,d),.68+.31*d+.09*cos(5*tau*u)];
    });
    start = end;
  }
  for (const u of [0,.2,.8,1]) {
    rod(b,u===0 ? ink : flax,Array.from({length:15},(_,i)=>at(u,i/14)),.044,.012,CORD,15);
  }
  // Concentric felt eyespots, sewn through both sides of the sail.
  for (const face of sides) {
    for (const [inner,outer,dye] of [[.68,1,ink],[.47,.68,flax],[.01,.47,violet]]) {
      patch(b,dye,FELT,24,3,(u,v) => {
        const r = inner+(outer-inner)*v;
        const pt = at(.5+.19*r*cos(tau*u),.56+.125*r*sin(tau*u));
        pt[0] += face*.029;
        return [pt,.95];
      });
    }
  }
  for (const u of [.1,.3,.5,.7,.9]) ball(b,ivory,at(u,.89),[.085,.079,.086],0,6);
}

function cradle(m, body) {
  const { joint, rod, ball } = m;
  const sling = joint('sling',body,0,-.58);
  const catchPin = joint('warning',sling,-1.26,-.97);
  const bug = joint('ram',sling,0,-2.42);
  shell(m, bug, true);
  cannon(m, bug, true);
  for (const s of sides) {
    const z = s*.69;
    for (const k of sides) {
      rod(sling,flax,[[k*.35,.13,z],[k*.92,-1.11,s*1.49],[k*.96,-2.49,s*1.32]],.051,.049,CORD);
      ball(bug,teal,[k*.96,-.07,s*1.32],[.15,.15,.13],0,8,HIDE);
    }
    rod(sling,oak,[[-.92,-1.11,s*1.49],[-1.25,-1,0]],.074);
    rod(catchPin,oak,[[.03,0,0],[0,.27,s*.57]],.07);
    rod(catchPin,AMBER,[[0,.27,s*.57],[0,-.23,0]],.116,.116,GLASS,2,8);
    ball(bug,tar,[-1.29,.155,z],[.303,.402,.507],0,11,HIDE);
    ball(bug,0xffdf95,[-1.49,.15,z],[.175,.266,.317],0,9,GLASS);
    ball(bug,tar,[-1.62,.15,z],[.097,.192,.13],0,8,GLASS);
    for(let i=-1;i<=1;i++) {
      rod(bug,teal,[[.91*i,-.28,s*.9],[1.25*i,.02,s*1.35],[1.16*i,-.62,s*1.02]],.2,.14,HIDE);
      ball(bug,rust,[1.25*i,.02,s*1.35],[.26,.25,.26],0,8,HIDE);
      ball(bug,tar,[1.16*i,-.57,s*1.03],[.37,.19,.25],0,8,HIDE);
    }
  }
}

export function buildHauler(m) {
  const {joint,ball,rod,leaf} = m;
  const body = joint('body');
  ball(body,ink,[0,0,0],[1.43,.87,.87],0,14);
  for(let i=0;i<4;i++) {
    const r = .76-.12*i;
    ball(body,i%2 ? ink : flax,[1+.45*i,-.17*i,0],[.68,r,r],0,12);
  }
  const head = joint('head',body,-.89,.28);
  ball(head,ivory,[0,0,0],[.88,.89,1.08],0,18);
  for(let i=0;i<18;i++) {
    const a = tau*i/18;
    leaf(head,i%3 ? ivory : flax,[.16,.57*cos(a),.73*sin(a)],
      [.81,1.08*cos(a),1.31*sin(a)],.27,[0,cos(a),sin(a)]);
  }
  for(const s of sides) {
    sail(m,body,s,false);
    sail(m,body,s,true);
    const eye = joint('eye'+s,head,-.68,.05,s*.52);
    ball(eye,ink,[0,0,0],[.24,.4,.36],0,12,FELT);
    ball(eye,tar,[-.09,.01,0],[.21,.33,.315],0,14,GLASS);
    ball(eye,0xffffff,[-.28,.14,.07],[.054,.069,.063],0,7,GLASS);
    const comb = joint('comb'+s,head,-.04,.65,s*.43);
    const stem = v=>[-.36*v,1.63*v-.7*v*v,s*1.37*v];
    rod(comb,ink,[stem(0),stem(.5),stem(1)],.079,.025,CORD);
    for(let i=0;i<10;i++) {
      const v = .08+i*.09, [x,y,z] = stem(v);
      const h = .14+.29*sin(v*3.14);
      leaf(comb,i%3 ? violet : ink,stem(v),[x,y+h,z+s*.26],.094,[-1,0,0]);
      leaf(comb,flax,stem(v),[x,y-h*.69,z+s*.29],.071,[-1,0,0]);
    }
    rod(body,ink,[[-.54,0,s*.68],[-.82,-.63,s*.93],[-.4,-.57,s*.52]],.11,.079,FELT);
  }
  rod(head,oak,[[-.84,-.2,0],[-.97,-.51,0],[-1.15,-.5,0],[-1.14,-.36,0]],.084,.035,CORD,10,7);
  cradle(m,body);
}

export function hauler() {
  const actor = puppet('hauler',buildHauler), {parts:p,paint} = actor;
  const swing = spring();
  let target = 0, slack = 1;
  return {
    ...actor,
    pose(e,time) {
      const t = time+(e.seed ?? 0), a = 6.4*t, hit = e.flash ?? 0;
      const loaded = e.load==='ram', tell = loaded && e.s==='tell';
      const wind = tell ? e.wind : 0, climb = e.leaving ? 1 : 0;
      slack = 1-wind;
      const peek = max(0,cos(t*1.52))**14;
      const blink = max(0,sin(2.7*t))**90;
      p.body.position.y = slack*(-(.18+.3*loud(e))*cos(a)+.13*hit);
      p.body.rotation.set(.11*sin(2*t)*slack,.14*sin(1.7*t),-.28*climb+.068*sin(a)*slack);
      p.head.rotation.set(.18*peek,.27*peek,.17+.49*wind-.36*hit+.084*sin(a-.5));
      if (e.daze) p.head.rotation.x += .4*sin(t*8);
      if (e.fist) p.head.rotation.y += .6*sin(t*24);
      for(const s of sides) {
        p['eye'+s].scale.y = max(.06,1-blink-.36*wind-.45*hit);
        p['comb'+s].rotation.set(s*(.18*sin(a-.9+s*.1)+.48*wind-.4*hit),0,-.35*peek);
        p['sail'+s].rotation.set(-s*((.49+.2*loud(e))*sin(a)+.13*climb),s*.09*cos(a),.13*cos(a));
        p['fan'+s].rotation.set(-s*.32*sin(a-.68),-s*.09*cos(a),.09*cos(a-.68));
      }
      p.sling.scale.setScalar(loaded ? 1 : .0001);
      p.warning.scale.setScalar(tell ? 1+.39*wind+.09*sin(t*24) : .0001);
      p.ram.rotation.z = .13;
      p.barrel.rotation.z = .14;
      p.sling.rotation.z = -p.body.rotation.z;
      p.sling.rotation.x = -.83*p.body.rotation.x;
      target = .19*sin(t*3.2)+.1*cos(a)-.24*hit;
      paint.emissive.setRGB(hit*.89,hit*.72,hit*.57);
    },
    tick(dt) {
      p.sling.rotation.z = slack*swing(dt,target)-p.body.rotation.z;
    }
  };
}
