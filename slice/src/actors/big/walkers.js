import { loud } from '../distance.js';
import { basket, bark, twig } from './wicker.js';
import { SIZE, AMBER, RED } from '../../core/config.js';
import { sides, tau, WOOL, GLASS, HIDE, CORD, puppet, spring } from './loom.js';
import { face, blink, passenger } from './crew.js';
const { cos, sin, max, PI, hypot, atan2 } = Math;
const gold = 0xefab29, sun = 0xffcf54;
const floor = -2 / SIZE;
function bruteBody(m, body) {
  const { joint, ball, leaf, rod, rand } = m;
  ball(body,0xca8828,[.2,0,0],[2.22,1.19,1.53],-.07,22,WOOL,q=>{
    q.z*=1-.14*q.x-.11*q.y*q.y;
    q.y+=.13*q.x*q.x;
    return .66;
  });
  // A sunken hide saddle, welting and the oversewn section by his boot.
  ball(body,0x995737,[0,.988,0],[1.36,.32,1.06],0,20,HIDE,q=>{
    q.y+=.39*q.x*q.x;
    return .85+.13*cos(4*q.z);
  });
  const rim = a=>[1.19*cos(a),1.138+.095*cos(a)**2,.932*sin(a)];
  rod(body,bark,Array.from({length:33},(_,i)=>rim(tau*i/32)),.053,.053,HIDE,40,7);
  for(let j=0;j<26;j++){
    const a=j*tau/26;
    rod(body,0xcb9859,[rim(a),rim(a+.103)].map(([x,y,z])=>[x,y+.048,z]),.016,.016,CORD,1);
  }
  for (const s of sides) for(let i=0;i<8;i++){
    const a=(i-3.5)*.44;
    leaf(body,i%2 ? gold : sun,[.85*sin(a),1.21,s*.75*cos(a)],
      [1.87*sin(a)+.28,.54+.19*cos(a),1.64*s*cos(a)],.397,[sin(a),1,s*cos(a)],.48);
  }
  const neck = joint('neck',body,-1.45,-.09);
  ball(neck,gold,[-.33,.55,0],[.87,1.31,.92],.54,16);
  face(m,neck,sun,0x95521a,[-1.13,1.12,0],[1.048,.955,.96],'smirk');
  // Staggered ranks, with a bald patch under the captain’s soles.
  for (const s of sides) {
    for (let row=0;row<3;row++) for (let j=0;j<9;j++) {
      const a = j*.366-1.42, y = 1.03-row*.475, r = 1.39-.21*(row-1)**2;
      const x = .13+2.08*sin(a)+.21*rand(), z = s*r*cos(a), fall = .91+rand()*.46;
      leaf(body,row === 0 ? sun : row===1 ? gold : 0xcd8124,[x,y,z],[x+.32+.37*rand()+.59*sin(a),y-fall,z+(.39+.23*rand())*s*cos(a)],.49,[sin(a),.55,s*cos(a)],.45);
    }
    for (let j=0;j<6;j++) for (let row=0;row<3;row++) {
      const a = j*.5-1.16, y = 1.38-row*.46, x = -.73+.68*sin(a)+row*.27, z = s*.82*cos(a);
      leaf(neck,row ? gold : sun,[x,y,z],[x+.58+.59*sin(a),y-.93-rand()*.31,z+s*.74*cos(a)],.35,[sin(a),.55,s*cos(a)],.46);
    }
    for (let k=0;k<5;k++) {
      leaf(neck,sun,[-1.15,.98,k*.12*s],[-1.03+.12*k,-.62-rand()*.26,s*k*.18],.16,[-1,0,0]);
    }
  }
  for (const s of sides) for(let k=0;k<6;k++) {
    const y = 1.14-.08*k;
    leaf(neck,gold,[-1.51+.1*k,y,.068*k*s],[-1.32+.08*k,-.32-.097*k,s*.104*k],.15,[-1,0,0]);
  }
  const rider = joint('rider',body,-.18,1.27);
  for (const s of sides) {
    rod(rider,0xc32570,[[-.11*s,.02,.27*s],[-.14,.27,.24*s],[0,.61,.14*s]],.1,.105,WOOL);
    ball(rider,0xea3882,[-.11*s,.05,.27*s],[.22,.09,.12]);
  }
  const captain = passenger(m,rider,'captain','captain',[0,.63,0]);
  warning(m,captain,'captain',1);
}

function warning({ joint, ball, rod }, b, name, s) {
  const shot = joint(name+'shot',b,-.26,.64,.6*s);
  ball(shot,AMBER,[0,0,0],[.28,.28,.28],0,12,GLASS);
  for (let j=0;j<8;j++) {
    const a = tau*j/8;
    rod(shot,RED,[[0,.23*cos(a),.23*sin(a)],[0,.44*cos(a),.44*sin(a)]],.103,.005,GLASS,1);
  }
}

function legs(m, pack) {
  const { joint, ball, leaf, rod } = m;
  const color = pack ? 0xec662b : 0xeeb438, r = pack ? .288 : .43;
  for (const x of sides) for (const s of sides) {
    const id = x+':'+s, foot = joint('foot'+id), leg = joint('leg'+id);
    // Flare into the toes, taper at the hock, then swell at the shoulder.
    m.patch(leg,color,WOOL,14,9,(u,v)=>{
      const a=u*tau, radius=r*(.98-.12*sin(v*PI*2)+.39*v*v+.04*cos(a*4));
      return [[radius*cos(a)+.12*x*sin(PI*v),v,s*radius*sin(a)],.94-.53*v*v];
    });
    ball(foot,color,[-.03,r,0],[r*1.32,r,r*1.25],0,14,WOOL,q=>{
      q.z*=1-.12*q.y;
      return .78+.25*q.y;
    });
    for (let i=-1;i<2;i++) ball(foot,color,[-.72*r,.69*r,.71*r*i],[r*1.016,r*.69,.586*r],0,10,WOOL,q=>{
      q.y=max(-1,q.y*1.16);
      return .82+.32*q.y;
    });
    if (pack) for (let k=0;k<5;k++) for (let j=0;j<3;j++) {
      const a = tau*(k+j*.5)/5, y = .4+j*.26;
      leaf(leg,color,[.26*cos(a),y,.26*sin(a)],[.44*cos(a),y-.36,.44*sin(a)],.17,[cos(a),0,sin(a)]);
    }
  }
}

export function buildWalker(kind) {
  const pack = kind === 'packer';
  return m => {
    const body = m.joint('body');
    legs(m,pack);
    if (pack) packBody(m,body); else bruteBody(m,body);
  };
}

export function walker({kind}) {
  const pack = kind === 'packer';
  const rig = puppet(kind,buildWalker(kind));
  const { parts:p, paint } = rig, sway = spring();
  let drag = 0;
  const height = pack ? 2 : 2.06, stride = pack ? 1.87 : 2.56, riders = pack ? ['blue','green'] : ['captain'];
  return {
    ...rig,
    pose(e,time) {
      const t = time+e.seed, w = max(0,e.wind), hit = e.flash, big = 1+1.6*loud(e); // the waddle is larger far away
      const recoil = max(0,-(e.timer || 0)/(pack ? .4 : .6))**2;
      // Use distance, not the animation clock, for stance. Simulation paths
      // are radial and yaw follows the radius. Hold even on a mid-step stop.
      const walk = e.s === 'in' && e.v.lengthSq() > .001, phase = e.seed + (e.d == null ? (walk ? e.v.length()*time : 0) : -e.d)/(SIZE*stride);
      // The shoulders drop sharply just after contact, then rise as
      // the planted pair passes beneath the body. Keep feet in root space.
      const beat = phase*2*tau, roll = walk ? sin(phase*tau-.44) : 0;
      const bob = walk ? .065-.21*((1+cos(beat-.83))*.5)**3 : sin(t*3)*.035;
      const brace = w*w, flinch = hit*(2-hit);
      const lean = brace*.22-recoil*.31+flinch*.16, y = height+bob-.26*brace-.18*flinch;
      p.body.position.set(.32*brace-.27*recoil+.15*flinch,y+floor,.09*roll*big);
      // Up close there is nothing to throw. It rears up and the front feet carry the warning.
      const stomp = !pack && e.s==='tell' && e.d<14 ? w : 0, rear = stomp ? .5*Math.min(1,stomp*2.2)*(1+.08*sin(t*30)) : 0;
      p.body.rotation.set(.09*roll*big,.048*roll*big,-lean-rear-.26*brace*(stomp ? -1 : 0));
      p.body.position.y += .75*rear;
      for (const x of sides) for (const s of sides) {
        const id = x+':'+s, foot = p['foot'+id], leg = p['leg'+id];
        const cycle = phase+(x*s>0?.5:0)+(x>0 ? .04 : 0), u = cycle-Math.floor(cycle);
        const h = .59, swing = max(0,(u-h)/(1-h));
        const step = !walk && e.d == null ? 0 : stride*(u-h/2 - swing*swing*(3-2*swing));
        const ax = x*(pack ? .93 : 1.23)+.15, z = s*(pack ? .79 : 1.03);
        const settling = e.timer >= 0 ? max(0,1-e.timer*5) : 0;
        const lift = (.52+.11*cos(PI*swing))*sin(PI*swing)*(walk ? 1 : settling)+(x<0 ? 2.1*rear : 0);
        foot.position.set(ax+step, floor+lift,z);
        const dx = ax*.9+p.body.position.x-foot.position.x, dy = y-.29-lift-ax*lean;
        leg.position.set(foot.position.x,floor+.29+lift,z);
        leg.rotation.z = -atan2(dx,dy); leg.scale.y = hypot(dx,dy);
      }
      const peek = max(0,sin(.81*t))**9, snort = max(0,cos(.81*t))**12;
      blink(p,t,hit,w);
      p.neck.rotation.set(flinch*.28+.09*sin(t*2)-.12*roll,.23*sin(2.2*t)+.34*peek*sin(3*t),.071*sin(2*t)+.26*brace+.25*snort*sin(t*13)-.36*flinch+.18*recoil+(walk?.09*sin(beat-.92):0));
      const daze = Math.min(1,(e.daze || 0)*3), fist = e.fist || 0;
      p.neck.rotation.x += daze*.42*sin(t*8);
      p.neck.rotation.z += daze*.2*cos(t*8)+fist*.16*sin(t*29);
      p.neck.rotation.y += fist*.5*sin(t*24);
      p.neck.scale.y = 1-.07*hit;
      paint.emissive.setRGB(hit*.88+stomp*.3,hit*.64+stomp*.13,hit*.32);
      if (!pack) {
        p.rider.scale.setScalar(e.crew ? 1.23 : .0001);
        for (const s of sides) p['cape'+s].rotation.z = .24*sin(t*6+s*.4)+.57*w-.39*recoil+.32*flinch;
      }
      for (let i=0;i<riders.length;i++) {
        const name = riders[i], c = p[name], sign = i ? -1 : 1;
        p[name+'head'].rotation.set(.11*sin(3*t+i),-.18*sign+.17*sin(2.5*t+i),.24*w-.37*hit);
        if (pack) {
          c.position.y = .71+.15*sin(t*4+3*i)+w*.33-.27*hit;
          c.scale.setScalar(1.07);
        }
        c.rotation.set(.11*sin(t*4+i)-.17*roll,sign*(peek*.36+.25*brace),-.52*brace+.8*recoil-.32*flinch);
        for (const s of sides) {
          const arm = p[name+'hand'+s];
          // Cock the throwing arm, then sweep the hand through on release.
          const throwing = sign === s;
          const reach = throwing ? w*(pack ? .21 : .63) : -.27*w;
          const shake = fist*(pack ? 1 : 0);
          arm.rotation.set(-s*((pack ? .48 : .16)+.16*sin(t*5+i)+reach),0,
            (throwing ? -.38*w+.98*recoil : .22*w)+shake*.7*sin(t*27+s));
        }
        const shot = p[name+'shot'], arm = p[name+'hand'+sign];
        shot.position.set(-.26,.25,.6*sign).applyQuaternion(arm.quaternion).add(arm.position);
        shot.scale.setScalar(w && !stomp ? .42+w*1.12+.07*sin(t*30) : .0001);
      }
      drag = lean+hit*.36-bob;
      (pack ? p.bag : p.rider).rotation.z = drag*.74;
    },
    tick(dt) {
      const hang = sway(dt,drag);
      (pack ? p.bag : p.rider).rotation.z = hang*.74;
    }
  };
}

function packBody(m, body) {
  const { joint, ball, rod, leaf, rand } = m;
  const rust = 0xb8441e, flame = 0xf67332;
  ball(body,rust,[0,0,0],[1.72,.95,.9],0,18);
  const neck = joint('neck',body,-1.06,.11);
  rod(neck,rust,[[0,0,0],[-.54,.55,0],[-.98,1.37,0],[-1.32,1.83,0]],.61,.36,WOOL,11,12);
  face(m,neck,flame,0x883612,[-1.48,1.72,0],[.67,.567,.586],'nervous');
  for (let j=0;j<11;j++) {
    const a = tau*j/11;
    for (let k=0;k<4;k++) {
      const x = -1.29+k*.31, y = 1.94-k*.45;
      leaf(neck,k%2 ? rust : flame,[x+.34*cos(a),y,.34*sin(a)],
        [x+.42+.7*cos(a),y-.73+cos(a)*.33,.64*sin(a)],.175,[cos(a),.4,sin(a)]);
    }
  }
  for (let j=0;j<20;j++) for (let k=0;k<3;k++) {
    const a = tau*(j+.45*k)/20, r = .73+.14*k;
    leaf(body,k%2 ? 0xf56323 : flame,[1.58*r*cos(a),.72-.41*k,r*.89*sin(a)],
      [2.02*cos(a)+.16,-.14-.41*k+.21*rand(),1.14*sin(a)],.24,[cos(a),.42,sin(a)]);
  }
  for (const x of sides) {
    const strap = Array.from({length:25},(_,j) => {
      const a = j*tau/24;
      return [x*(1.04-.35*cos(a)),.94*cos(a),1.18*sin(a)];
    });
    rod(body,bark,strap,.117,.117,HIDE,28,7);
    rod(body,twig,strap.map(([a,b,c])=>[a+.086,b,c]),.036,.036,CORD,28);
  }
  for (const s of sides) {
    const breast=[[-.68,.9,s*.6],[-1.36,.64,s*.99],[-1.83,.21,s*.896],[-2.03,-.23,s*.51],[-2.02,-.64,0]];
    rod(body,bark,breast,.146,.129,HIDE,12,8);
    rod(body,twig,breast.map(([x,y,z])=>[x-.126,y-.05,z]),.03,.022,CORD,12);
    for(let j=0;j<3;j++) {
      const y=-.14-j*.138;
      rod(body,0xd59a62,[[-2.15,y,s*(.61-j*.133)],[-2.166,y-.045,s*(.58-j*.133)]],.025,.021,CORD,1);
    }
  }
  ball(body,bark,[-2.025,-.606,0],[.157,.25,.253],0,11,HIDE);
  ball(body,0xb88953,[-2.168,-.612,0],[.081,.116,.126],0,8,HIDE);
  const bag = joint('bag',body,.42,.84);
  basket(m,bag,true);
  for (const s of sides) {
    const name = s===1 ? 'blue' : 'green';
    const c = passenger(m,bag,name,s===1 ? 'glider' : 'floater',[-.35,.62,s*.55]);
    warning(m,c,name,s);
  }
}
