import { basket, bark, twig } from './wicker.js';
import { SIZE, AMBER, RED } from '../../core/config.js';
import { sides, tau, WOOL, GLASS, puppet, spring } from './loom.js';
import { eyes, passenger } from './crew.js';
const { cos, sin, max, PI, hypot, atan2 } = Math;
const gold = 0xffc32c, sun = 0xffdc59;
const floor = -2 / SIZE;
function bruteBody(m, body) {
  const { joint, ball, leaf, rod, rand } = m;
  ball(body,0xca8828,[.2,0,0],[2.1,1.22,1.23],-.1,18);
  ball(body,0xb27948,[0,1,0],[1.2,.27,.78],0,14);
  const neck = joint('neck',body,-1.19,.15);
  ball(neck,gold,[-.33,.55,0],[.87,1.31,.92],.54,16);
  ball(neck,sun,[-1.04,1.45,0],[.88,.76,.76],-.2,20);
  eyes(m,neck,[-1.44,1.66,.54],.178,0x955b18);
  rod(neck,0x8a4b1d,[[-1.84,1.33,-.22],[-1.916,1.31,0],[-1.84,1.33,.22]],.015);
  // Staggered ranks, with a bald patch under the captain’s soles.
  for (const s of sides) {
    for (let row=0;row<3;row++) for (let j=0;j<8;j++) {
      const a = j*.37-1.28, y = .89-row*.52, r = 1.14-.15*(row-1)**2;
      const x = .13+1.86*sin(a)+.21*rand(), z = s*r*cos(a), fall = .95+rand()*.58;
      leaf(body,row === 0 ? sun : gold,[x,y,z],[x+.43+.37*rand()+.29*sin(a),y-fall,z+(.41+.23*rand())*s*cos(a)],.42,[sin(a),.55,s*cos(a)],.45);
    }
    for (let j=0;j<6;j++) for (let row=0;row<3;row++) {
      const a = j*.5-1.16, y = 1.59-row*.43, x = -.76+.76*sin(a)+row*.27, z = s*.66*cos(a);
      leaf(neck,row ? gold : sun,[x,y,z],[x+.48+.65*sin(a),y-1.12-rand()*.3,z+s*.67*cos(a)],.35,[sin(a),.55,s*cos(a)],.46);
    }
    for (let k=0;k<5;k++) {
      leaf(neck,sun,[-1.15,.98,k*.12*s],[-1.03+.12*k,-.62-rand()*.26,s*k*.18],.16,[-1,0,0]);
    }
  }
  for (const s of sides) for(let k=0;k<6;k++) {
    const y = 1.14-.08*k;
    leaf(neck,gold,[-1.51+.1*k,y,.068*k*s],[-1.32+.08*k,-.32-.097*k,s*.104*k],.15,[-1,0,0]);
  }
  const rider = joint('rider',body,-.54,1.13);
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
  const color = pack ? 0xec662b : 0xeeb438, r = pack ? .25 : .31;
  for (const x of sides) for (const s of sides) {
    const id = x+':'+s, foot = joint('foot'+id), leg = joint('leg'+id);
    rod(leg,color,[[0,0,0],[.08*x,.5,0],[0,1,0]],r,r*1.25,WOOL,6,12);
    ball(foot,color,[0,.34,0],[r*1.18,.34,r*1.16],0,12);
    for (let i=-1;i<2;i++) ball(foot,color,[-.19,.225,.211*i],[.27,.225,.155],0,8);
    if (pack) for (let k=0;k<5;k++) for (let j=0;j<3;j++) {
      const a = tau*(k+j*.5)/5, y = .4+j*.26;
      leaf(leg,color,[.26*cos(a),y,.26*sin(a)],[.44*cos(a),y-.36,.44*sin(a)],.17,[cos(a),0,sin(a)]);
    }
  }
}

export function walker({kind}) {
  const pack = kind === 'packer';
  const rig = puppet(kind,m => {
    const body = m.joint('body');
    legs(m,pack);
    if (pack) packBody(m,body); else bruteBody(m,body);
  });
  const { parts:p, paint } = rig, sway = spring();
  let drag = 0;
  const height = pack ? 2 : 2.38, stride = pack ? 1.87 : 2.56, riders = pack ? ['blue','green'] : ['captain'];
  return {
    ...rig,
    pose(e,time) {
      const t = time+e.seed, w = max(0,e.wind), hit = e.flash;
      const recoil = max(0,-(e.timer || 0)/(pack ? .4 : .6))**2;
      // Use distance, not the animation clock, for stance. Simulation paths
      // are radial and yaw follows the radius. Hold even on a mid-step stop.
      const walk = e.s === 'in' && e.v.lengthSq() > .001, phase = e.seed + (e.d == null ? (walk ? e.v.length()*time : 0) : -e.d)/(SIZE*stride);
      const bob = walk ? sin(phase*2*tau)*.09 : sin(t*3)*.035;
      const lean = w*w*.17-recoil*.25+hit*.12, y = height+bob-.19*w-.14*hit;
      p.body.position.set(.25*w-.19*recoil,y+floor,0);
      p.body.rotation.set(walk ? sin(phase*tau)*.055 : 0,0,-lean);
      for (const x of sides) for (const s of sides) {
        const id = x+':'+s, foot = p['foot'+id], leg = p['leg'+id];
        const cycle = phase+(x*s>0?.5:0)+(x>0 ? .04 : 0), u = cycle-Math.floor(cycle);
        const h = .59, swing = max(0,(u-h)/(1-h));
        const step = !walk && e.d == null ? 0 : stride*(u-h/2 - swing*swing*(3-2*swing));
        const ax = x*(pack ? .93 : 1.23)+.15, z = s*(pack ? .69 : .86);
        const settling = e.timer >= 0 ? max(0,1-e.timer*5) : 0;
        const lift = .45*sin(PI*swing)*(walk ? 1 : settling);
        foot.position.set(ax+step, floor+lift,z);
        const dx = ax*.9+p.body.position.x-foot.position.x, dy = y-.29-lift-ax*lean;
        leg.position.set(foot.position.x,floor+.29+lift,z);
        leg.rotation.z = -atan2(dx,dy); leg.scale.y = hypot(dx,dy);
      }
      const peek = max(0,sin(.81*t))**9, snort = max(0,cos(.81*t))**12;
      p.neck.rotation.set(hit*.2,.34*peek*sin(3*t),.05*sin(2*t)+.16*w+.25*snort*sin(t*13)-.3*hit);
      p.neck.scale.y = 1-.07*hit;
      paint.emissive.setRGB(hit*.88,hit*.64,hit*.32);
      if (!pack) {
        p.rider.scale.setScalar(e.crew ? 1.07 : .0001);
        for (const s of sides) p['cape'+s].rotation.z = .18*sin(t*6+s*.4)+.47*w;
      }
      for (let i=0;i<riders.length;i++) {
        const name = riders[i], c = p[name], sign = i ? -1 : 1;
        if (pack) c.position.y = .64+.23*sin(t*4+3*i)+w*.33-.27*hit;
        c.rotation.set(.11*sin(t*4+i),sign*peek*.36,-.41*w+.7*recoil-.24*hit);
        for (const s of sides) {
          const arm = p[name+'hand'+s];
          // Cock the throwing arm, then sweep the hand through on release.
          const throwing = sign === s;
          const reach = throwing ? w*(pack ? .46 : .94) : -.27*w;
          arm.rotation.set(-s*((pack ? .48 : .16)+.16*sin(t*5+i)+reach),0,
            throwing ? -.38*w+.98*recoil : .22*w);
        }
        const shot = p[name+'shot'], arm = p[name+'hand'+sign];
        shot.position.set(-.26,.25,.6*sign).applyQuaternion(arm.quaternion).add(arm.position);
        shot.scale.setScalar(w ? .42+w*1.12+.07*sin(t*30) : .0001);
      }
      drag = lean+hit*.36-bob;
    },
    tick(dt) {
      const hang = sway(dt,drag);
      (pack ? p.bag : p.rider).rotation.z = hang*.74;
    }
  };
}

function packBody(m, body) {
  const { joint, ball, rod, leaf, rand } = m;
  const rust = 0xd4491d, flame = 0xff7431;
  ball(body,rust,[0,0,0],[1.72,.95,.9],0,18);
  const neck = joint('neck',body,-1.06,.11);
  rod(neck,rust,[[0,0,0],[-.54,.55,0],[-.98,1.37,0],[-1.32,1.83,0]],.61,.36,WOOL,11,12);
  ball(neck,flame,[-1.49,1.82,0],[.6,.46,.48],0,18);
  eyes(m,neck,[-1.72,1.96,.348],.139,0x913d19);
  rod(neck,0x622211,[[-2.03,1.76,-.19],[-2.085,1.8,0],[-2.03,1.76,.19]],.016);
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
      return [x*(1.09-.35*cos(a)),.94*cos(a),1.02*sin(a)];
    });
    rod(body,bark,strap,.107,.107,undefined,28,7);
    rod(body,twig,strap.map(([a,b,c])=>[a+.086,b,c]),.047,.047,undefined,28);
  }
  for (const s of sides) {
    rod(body,twig,[[-.94,.92,s*.5],[-1.61,.51,s*.67],[-1.82,-.16,s*.41],[-1.79,-.61,0]],.103);
  }
  ball(body,bark,[-1.77,-.6,0],[.125,.15,.185]);
  const bag = joint('bag',body,.42,.84);
  basket(m,bag,true);
  for (const s of sides) {
    const name = s===1 ? 'blue' : 'green';
    const c = passenger(m,bag,name,s===1 ? 'glider' : 'floater',[-.52,.62,s*.46]);
    warning(m,c,name,s);
  }
}
