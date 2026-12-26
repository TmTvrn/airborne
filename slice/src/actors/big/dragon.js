import { loud } from '../distance.js';
import { RED, AMBER } from '../../core/config.js';
import { WOOL, WING, GLASS, HIDE, CORD, sides, tau, puppet, spring } from './loom.js';
import { face, blink, passenger } from './crew.js';
import { basket, bark, twig, flax } from './wicker.js';

const { sin, cos, sqrt, max, min, PI } = Math;
const sea = 0x54c7c2, deep = 0x267b82;
function wing({ joint, patch, rod, ball, leaf, blend }, body, s) {
  const b = joint('wing'+s,body,-.39,.5,s*.44);
  // The leading spar bows forward to the knuckle. The scoops in the trailing
  // edge are pinned by four short finger bones. Keep the tears on one wing.
  function skin(u,v) {
    const span = 1-u**3.1;
    const edge = .62*sin(PI*u*4)**2;
    const wind = sin(PI*v)*(.31+.12*sin(8*PI*u));
    return [u*u*2.21-.86*sin(PI*u)+v*span*(2.8-edge)+wind*.38,
      1.06*sin(PI*u*1.08)-.92*u**3-v*span*(2.24-edge)+wind,
      s*(5.45*sin(1.33*u)+.18*sin(PI*v))];
  }
  function hole(u,v) {
    if (s > 0) return ((u-.68)/.056)**2+((v-.41)/.12)**2 < 1;
    return ((u-.82)/.088)**2+((v-.72)/.24)**2 < 1 || ((u-.42)/.077)**2+((v-.23)/.19)**2 < 1;
  }
  patch(b,0x8cd8ce,WING,42,17,(u,v)=>[
    skin(u,v),.43+.61*sin(v*PI)+.42*v**4-.14*cos(8*PI*u)],hole);
  const spar = (u0,v0,u1,v1,n = 9) => Array.from({length:n+1},(_,i)=>skin(u0+(u1-u0)*i/n,v0+(v1-v0)*i/n));
  rod(b,0x57382d,spar(0,0,1,0,24),.12,.036,undefined,26,7);
  rod(b,0xb68556,spar(.08,.046,.98,.056,24),.04,.017,CORD,24,4);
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
  leaf(b,0xc9cba4,skin(.77,.27),skin(.9,.51),.145,[0,1,0]);
  const tip=joint('wrist'+s,b);
  blend(b,tip,z=>{
    const f=min(1,max(0,(s*z-1.8)*.71));
    return f*f*(3-2*f);
  });
}

function freight(m, body) {
  const { joint, ball, rod } = m;
  const load = joint('load',body,0,-.16,0);
  for (const x of sides) for (const z of sides) {
    rod(load,flax,[[x*.37,0,z*.35],[x*.72,-1.95,z*.67]],.053,.051,CORD,4);
    rod(body,flax,[[-1.12,-.09,z*.085],[x*.59,.25,z*.81],[x*.39,.74,z*.47]],.077,.064,CORD);
  }
  ball(body,bark,[-1.12,-.09,0],[.135,.14,.17],0,8,HIDE);
  const pod = joint('pod',load,0,-2.55,0), bombs = joint('thorns',pod);
  ball(pod,0x883736,[0,0,0],[1.16,1.16,1.16],0,17,HIDE);
  const warning = joint('warning',pod);
  for (let j=0;j<22;j++) {
    const y = 1-j*2/21, r = sqrt(1-y*y), a = j*2.4;
    const at = d => [cos(a)*r*d,y*d,sin(a)*r*d];
    ball(pod,0xae5036,at(1),[.24,.24,.24],0,5,HIDE);
    rod(warning,AMBER,[at(.98),at(1.36)],.235,.074,GLASS,1,6);
    rod(bombs,RED,[at(.98),at(1.51)],.206,.008,GLASS,1,7);
  }
  for (let j=0;j<8;j++) {
    const a = tau*j/8;
    const on = (e,d) => [1.2*cos(e)*cos(d),1.2*sin(e),1.2*cos(e)*sin(d)];
    const pole = Array.from({length:7},(_,k) => on((k-3)*PI/6,a));
    rod(pod,flax,pole,.042,.043,CORD,12);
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

export function buildDragon(m) {
  const { joint, ball, leaf, rod } = m;
  const body = joint('body');
  ball(body,deep,[.02,0,0],[.81,1.59,.78],.83,16,WOOL,q=>{
    q.z*=1+.22*q.y;
    return .8;
  });
  const head = joint('neck',body,-.62,.49);
  rod(head,deep,[[0,0,0],[-.29,.54,0],[-.91,.89,0]],.48,.39,WOOL,9,11);
  face(m,head,sea,0x235360,[-1.075,.96,0],[.708,.641,.621],'stern');
  for (let j=0;j<9;j++) {
    const a = tau*j/9;
    for(let i=0;i<2;i++) {
      const x = -.85+.42*i, y = 1.08-.44*i;
      leaf(head,sea,[x+.33*cos(a),y,.31*sin(a)],[x+.52+.71*cos(a),y-.76,.68*sin(a)],.195,[cos(a),.51,sin(a)]);
    }
    for(let k=0;k<3;k++) {
      const x = -.56+.46*k, y = .94-.54*k;
      leaf(body,k===2 ? deep : sea,[x+.58*cos(a),y,.49*sin(a)],[x+.57+.99*cos(a),y-.93,.97*sin(a)],.27,[cos(a),.41,sin(a)]);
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
  const actor = puppet(kind,buildDragon), {parts:p, paint} = actor;
  const pendulum = spring(), rudder = spring();
  let drag, tilt;
  return {
    ...actor,
    pose(e,time) {
      const t = time+e.seed, w = max(0,e.wind), hit = e.flash;
      const leave = e.leaving ? 1 : 0, a = t*4.75;
      // Pause at full extension, then drive down quickly. The wrist trails
      // the spar and folds against the air on the return stroke.
      const stroke = a+.31*sin(a), drive = sin(stroke);
      const lift = drive*(.64+.1*leave-.12*w+.2*loud(e));
      const brace = w*w, flinch = hit*(2-hit);
      const glance = max(0,sin(t*.83))**10, yawn = max(0,cos(t*.83))**10;
      p.body.position.y = -(.23+.3*loud(e))*cos(a-.38)+.22*flinch-.16*brace;
      const bank=(.21*sin(t*2.15)+.071*cos(a))*(1-.65*w)+.23*flinch;
      p.body.rotation.set(bank,.26*sin(t*1.65+.7)+.16,.12+.14*sin(a-.61)-.39*leave+.23*brace-.12*flinch);
      p.load.rotation.x=-bank*.91;
      blink(p,t,hit,w);
      p.neck.rotation.set(-bank*.7,.31*glance-.15*sin(t*1.65),.18*sin(a-1.12)+.31*glance-.23*yawn-.41*flinch+.14*w);
      p.neck.rotation.x += (e.daze ? .4*sin(t*8) : 0);
      p.neck.rotation.y += (e.fist || 0)*.6*sin(t*24);
      for (const s of sides) {
        p['wing'+s].rotation.set(s*(-.16+lift+.31*flinch-.15*leave-.15*brace),s*(.21*cos(stroke-.6)+.09*w),.19*drive);
        const tip=p['wrist'+s], flex=s*(.53*sin(stroke-1.32)-.08+.24*flinch);
        tip.rotation.x=flex;
        // Rotation around the spar knot, in the same local frame as the upper wing.
        tip.position.set(0,.64,2.48*s).applyQuaternion(tip.quaternion).negate();
        tip.position.y+=.64; tip.position.z+=2.48*s;
        p['leg'+s].rotation.z = -.28+.26*sin(a-1.22+s*.26)+brace*.47-.32*flinch;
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
      drag = -.18*sin(a)-brace*.49-hit*.52;
      tilt = .36*sin(t*2.15-.86)+.26*flinch;
      p.tail.rotation.z = .13*sin(a-2.05)-.19*brace+.22*flinch;
      p.tail.rotation.y = tilt;
      p.load.rotation.z = drag-p.body.rotation.z*.77;
    },
    tick(dt) {
      p.tail.rotation.y = rudder(dt,tilt);
      p.load.rotation.z = pendulum(dt,drag)-p.body.rotation.z*.77;
    }
  };
}
