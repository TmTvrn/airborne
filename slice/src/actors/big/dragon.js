import { KIND, RED, AMBER } from '../../core/config.js';
import { WOOL, LEAF, GLASS, sides, tau, puppet, spring } from './loom.js';
import { eyes, passenger } from './crew.js';
import { basket, bark, twig, flax } from './wicker.js';

const { sin, cos, sqrt, max, min, PI } = Math;
const sea = KIND.dragon.color, deep = 0x128889;
function wing({ joint, patch, rod, ball, leaf }, body, s) {
  const b = joint('wing'+s,body,-.39,.63,s*.44);
  // The leading spar bows forward to the knuckle. The scoops in the trailing
  // edge are pinned by four short finger bones. Keep the tears on one wing.
  function skin(u,v) {
    const length = 1-u**3;
    const edge = .38*sin(PI*u*4)**2;
    return [u*u*2.17-.55*sin(PI*u)+v*length*(2.44-edge),
      1.14*sin(PI*u*1.05)-2.83*u**3-v*length*(2.24-edge)+.14*sin(PI*v),
      s*(3.92*sin(1.52*u)+.11*sin(PI*v))];
  }
  function hole(u,v) {
    if (s > 0) return ((u-.68)/.056)**2+((v-.41)/.12)**2 < 1;
    return ((u-.82)/.088)**2+((v-.72)/.24)**2 < 1 || ((u-.42)/.077)**2+((v-.23)/.19)**2 < 1;
  }
  patch(b,0x61ebd6,LEAF,44,20,(u,v)=>[skin(u,v),.76+.27*sin(v*PI)+.14*cos(32*PI*u)],hole);
  const spar = (u0,v0,u1,v1,n = 9) => Array.from({length:n+1},(_,i)=>skin(u0+(u1-u0)*i/n,v0+(v1-v0)*i/n));
  rod(b,bark,spar(0,0,1,0,24),.126,.03,undefined,27,7);
  rod(b,twig,spar(.35,0,.94,.95),.071,.029,undefined,14);
  for (const u of [.25,.5,.75]) {
    rod(b,twig,spar(.35,0,u,1),.069,.018,undefined,11);
    const q = skin(u,1);
    ball(b,flax,skin(.35+(u-.35)*.5,.5),[.073,.07,.078],0,7);
    rod(b,bark,[q,[q[0]+.16,q[1]-.17,q[2]]],.037,.005);
  }
  for (let i=1;i<8;i++) {
    const a = i/8;
    rod(b,0xb6d3a5,spar(.24*a+.28,0,a,.92),.015,.007,undefined,9,3);
  }
  for (const u of [.12,.32,.35,.38,.62,.84]) {
    ball(b,flax,skin(u,0),[.117,.13,.064],0,7);
  }
  leaf(b,0xf2d6a2,skin(.77,.27),skin(.9,.51),.125,[0,1,0]);
}

function freight(m, body) {
  const { joint, ball, rod } = m;
  const load = joint('load',body,0,-.16,0);
  for (const x of sides) for (const z of sides) {
    rod(load,flax,[[x*.37,0,z*.35],[x*.64,-1.95,z*.59]],.037);
    rod(body,flax,[[x*.37,-.21,z*.35],[x*.6,.29,z*.55],[x*.39,.7,z*.48]],.061);
  }
  const pod = joint('pod',load,0,-2.55,0), bombs = joint('thorns',pod);
  ball(pod,0x77402c,[0,0,0],[1.16,1.16,1.16],0,18);
  const warning = joint('warning',pod);
  for (let j=0;j<22;j++) {
    const y = 1-j*2/21, r = sqrt(1-y*y), a = j*2.4;
    const at = d => [cos(a)*r*d,y*d,sin(a)*r*d];
    ball(pod,0x9a5a39,at(1),[.23,.23,.23],0,7);
    rod(warning,AMBER,[at(.98),at(1.36)],.235,.074,GLASS,1,6);
    rod(bombs,RED,[at(.98),at(1.53)],.186,.008,GLASS,2,7);
  }
  for (let j=0;j<8;j++) {
    const a = tau*j/8;
    const on = (e,d) => [1.2*cos(e)*cos(d),1.2*sin(e),1.2*cos(e)*sin(d)];
    const pole = Array.from({length:7},(_,k) => on((k-3)*PI/6,a));
    rod(pod,flax,pole,.041,.041,undefined,15);
    for (const s of sides) {
      const diagonal = [on(0,a),on(s*.39,a+.37),on(s*.73,a+tau/8)];
      rod(pod,twig,diagonal,.032);
    }
    ball(pod,flax,on(0,a),[.099,.099,.099],0,6);
  }
  const bag = joint('basket',load,0,-2.65);
  basket(m,bag,false);
  for (const s of sides) {
    passenger(m,bag,'seed'+s,'floater',[s*.22,.54,s*.4]);
  }
}

function build(m) {
  const { joint, ball, leaf, rod } = m;
  const body = joint('body');
  ball(body,deep,[.02,0,0],[.75,1.48,.66],.61,16);
  const head = joint('neck',body,-.53,.61);
  rod(head,deep,[[0,0,0],[-.22,.68,0],[-.69,1.18,0]],.44,.31,WOOL,9,11);
  ball(head,sea,[-.84,1.23,0],[.59,.47,.44],-.2,16);
  eyes(m,head,[-1.03,1.34,.35],.136,0x245664);
  rod(head,0x28515a,[[-1.36,1.13,.18],[-1.406,1.11,0],[-1.36,1.13,-.18]],.014);
  for (let j=0;j<9;j++) {
    const a = tau*j/9;
    for(let i=0;i<2;i++) {
      const x = -.67+.29*i, y = 1.22-.59*i;
      leaf(head,sea,[x+.33*cos(a),y,.31*sin(a)],[x+.47+.58*cos(a),y-.86,.57*sin(a)],.18,[cos(a),.51,sin(a)]);
    }
    for(let k=0;k<3;k++) {
      const x = -.56+.46*k, y = .94-.54*k;
      leaf(body,sea,[x+.58*cos(a),y,.49*sin(a)],[x+.57+.99*cos(a),y-.93,.86*sin(a)],.27,[cos(a),.41,sin(a)]);
    }
  }
  const tail = joint('tail',body,.62,-.74);
  rod(tail,deep,[[0,0,0],[1.14,-1.03,0],[2.75,-2,0],[3.96,-2.1,0]],.35,.054,WOOL,14,10);
  for (let j=0;j<5;j++) leaf(tail,sea,[3.17,-2,0],[4.62,-2.56+j*.21,(j-2)*.2],.15,[0,0,1]);
  for (const s of sides) {
    wing(m,body,s);
    const leg = joint('leg'+s,body,.09,.31,s*.44);
    rod(leg,deep,[[0,0,0],[.36,-.88,.48*s],[-.13,-1.87,.81*s]],.18,.088,WOOL,10,8);
    ball(leg,deep,[-.13,-1.88,.81*s],[.13,.16,.106]);
    for (let i=-1;i<=1;i++) {
      const z = (.81+i*.13)*s;
      rod(leg,bark,[[-.13,-1.87,.81*s],[-.49,-2.14,z],[-.51,-2.48,z],[-.36,-2.59,z]],.067,.005);
    }
  }
  freight(m,body);
}

export function dragon({kind}) {
  const actor = puppet(kind,build), {parts:p, paint} = actor;
  const pendulum = spring(), rudder = spring();
  let drag, tilt;
  return {
    ...actor,
    pose(e,time) {
      const t = time+e.seed, w = max(0,e.wind), hit = e.flash;
      const leave = e.leaving ? 1 : 0, a = t*4.75;
      const lift = sin(a-.27)*.54+.11*sin(2*a);
      const glance = max(0,sin(t*.83))**10, yawn = max(0,cos(t*.83))**10;
      p.body.position.y = -.14*cos(a)+.16*hit;
      p.body.rotation.z = .075*sin(a-.61)-.19*leave+.18*w;
      p.neck.rotation.set(0,.45*glance,.18*lift+.37*glance-.3*yawn-.45*hit);
      for (const s of sides) {
        p['wing'+s].rotation.x = s*(-.04+lift+.27*hit-.15*leave);
        p['leg'+s].rotation.z = -.28+.2*sin(a-.64)+w*.37-.28*hit;
        const f = p['seed'+s];
        f.position.y = .58+.16*sin(t*4+s*1.57)-.23*hit;
        f.rotation.y = .41*sin(t*3.7+s);
        f.scale.setScalar((e.drops ?? 2) < (s>0 ? 2 : 1) ? .0001 : 1);
        for (const k of sides) p['seed'+s+'hand'+k].rotation.set(k*.95,-k*.78,0);
      }
      p.load.scale.setScalar(e.load ? 1 : .0001);
      p.pod.scale.setScalar(e.load === 'bomb' ? 1+.09*w : .0001);
      p.basket.scale.setScalar(e.load === 'basket' ? 1 : .0001);
      p.warning.scale.setScalar(w > 0 ? 1+w*.057+.036*sin(25*t) : .0001);
      p.thorns.scale.setScalar(1+w*.071+.035*w*sin(25*t));
      p.load.scale.y *= 1-.21*w;
      p.pod.scale.y /= 1-.21*w;
      paint.emissive.setRGB(hit*.89,hit*.72,hit*.57);
      drag = -.15*sin(a)-w*.49-hit*.52;
      tilt = .27*sin(t*2.3)+.12*hit;
    },
    tick(dt) {
      p.tail.rotation.y = rudder(dt,tilt);
      p.load.rotation.z = pendulum(dt,drag);
    }
  };
}
