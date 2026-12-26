// Four runners under one leaf. They cannot see where they are going, so one of them
// looks out of the hole a caterpillar left. The knees do the joking.
import { AMBER, RED, SIZE } from '../../core/config.js';
import { sides, tau, puppet, spring, LEAF, CORD, BARK, GLASS } from '../big/loom.js';
import { folk, stand, reach, FLOOR, SOLE, LOOK } from './folk.js';

const { sin, cos, abs, max, min, PI, pow } = Math;
const pale = 0xf1eacb, sage = 0xc9cf9a, rib = 0x8d8a4e, dry = 0xb98a4c;
// Lookout, whiner, sleeper, sergeant.
const crew = [[-.95,-.62],[-.95,.62],[.75,-.62],[.75,.62]];
const HOLE = [.63,.34,.088,.2];
const STRIDE = 1.15;
const HIP = FLOOR+.98;
const ease = x => x*x*(3-2*x), sat = x => min(1,max(0,x));

// u runs from the stalk to the tip, v across. The rim hangs just below the noses.
function at(u,v,lift = 0) {
  const w = 2*v-1, x = 2.35-5.2*u;
  const wide = 2.05*pow(sin(PI*pow(u,.78)),.62)*(1+.05*cos(u*41)+.035*sin(u*23+w*2));
  const drop = .92*pow(abs(w),2.1)*sin(PI*u)**.4;
  const curl = 1.05*max(0,u-.8)*5*max(0,u-.8)*5*.35-.55*sat((u-.62)*2.4)*(1-abs(w)*.4);
  const quilt = .07*cos((v-.5)*2*9-abs(w)*2)*(1-abs(w))+.055*sin(u*44-abs(w)*7)*(1-.5*abs(w));
  return [x-.12*abs(w),.74+.42*sin(PI*min(1,u*1.12))-drop+curl+quilt+lift,wide*w];
}
const holed = (u,v) => ((u-HOLE[0])/HOLE[2])**2+((v-.5-HOLE[1]/2)/HOLE[3]*1.35)**2 < 1;
const bitten = (u,v) => ((u-.70)/.05)**2+((v-.03)/.09)**2 < 1 || ((u-.36)/.045)**2+((v-.985)/.07)**2 < 1;

export function buildRoof(m) {
  const { joint, rod, patch, ball, leaf, blend, rand } = m;
  const body = joint('body');
  const top = joint('leaf',body,0,1.02);
  const gone = (u,v) => holed(u,v) || bitten(u,v);
  patch(top,pale,LEAF,30,40,(u,v)=>[at(v,u),.62+.36*sin(PI*u)**.6+.13*sin(v*57+u*9)-.2*max(0,.12-v)*8],(u,v)=>gone(v,u));
  patch(top,sage,LEAF,14,18,(u,v)=>[at(v,u,-.045),.34],(u,v)=>gone(v,u));
  const vein = (list,r,end,color = rib) => rod(top,color,list.map(([u,v])=>at(u,v,.03)),r,end,CORD,list.length*2,5);
  vein([[.0,.5],[.15,.5],[.35,.5],[.55,.5],[.75,.5],[.97,.5]],.1,.025);
  for (const s of sides) for (let i=0;i<6;i++) {
    const u = .1+i*.125, k = .5*s;
    if (s>0 && (i===4 || i===3)) { vein([[u,.5],[u+.03,.5+k*.3]],.045,.03); continue; } // eaten through
    vein([[u,.5],[u+.045,.5+k*.36],[u+.075,.5+k*.68],[u+.085,.5+k*.95]],.05,.014);
  }
  // Brown nibble marks round the hole and two honest repairs.
  rod(top,dry,Array.from({length:19},(_,i)=>{
    const a = i*tau/18, k = 1.05+.05*cos(5*a);
    return at(HOLE[0]+HOLE[2]*k*cos(a),.5+HOLE[1]/2+HOLE[3]/1.35*k*sin(a),.015);
  }),.045,.045,BARK,22,4);
  for (const [u,v] of [[.5,.24],[.25,.7]]) {
    patch(top,0xd79a5a,LEAF,4,4,(a,b)=>[at(u+(a-.5)*.13,v+(b-.5)*.2,.05),.72+.3*rand()]);
    for (let i=0;i<6;i++) for (const s of sides) {
      const q = u+(i-2.5)*.022, r = v+s*.1;
      rod(top,0x6b3f2a,[at(q,r-.022,.07),at(q,r+.022,.07)],.02,.02,CORD,1,4);
    }
  }
  const left = joint('flap-1',top), right = joint('flap1',top), tip = joint('tip',top);
  blend(top,left,z=>ease(sat((-z-.55)/1.3)));
  blend(top,right,z=>ease(sat((z-.55)/1.3)));
  blend(top,tip,(z,x)=>abs(z)<.6 ? ease(sat((-x-1.5)/1.3))*sat((.6-abs(z))/.35) : 0);
  // The stalk wags like a tail and tells the truth about the mood.
  const stalk = joint('stalk',top,2.3,.72);
  rod(stalk,rib,[[-.2,.0,0],[.42,.2,0],[.86,.7,.05],[.95,1.22,.02],[.72,1.42,0]],.13,.06,CORD,14,7);
  ball(stalk,dry,[.7,1.42,0],[.12,.1,.1],0,7,BARK);
  leaf(stalk,0x93a24a,[.9,.95,.02],[1.5,1.32,.3],.2,[0,1,0]);
  crew.forEach(([x,z],i)=>folk(m,body,'m'+i,[x,0,z],LOOK.green));
  // The tip of the leaf is also a catapult. One thorny pod, rolled up from below.
  const pod = joint('pod',tip,-2.05,.98);
  ball(pod,AMBER,[0,0,0],[.36,.36,.36],0,12,GLASS);
  for (let i=0;i<14;i++) {
    const y = 1-(i+.5)/7, r = Math.sqrt(1-y*y), a = i*2.4, on = d => [r*d*cos(a),y*d,r*d*sin(a)];
    rod(pod,RED,[on(.3),on(.62)],.1,.006,GLASS,1,6);
  }
}

export function roof({ kind }) {
  const rig = puppet(kind,buildRoof), { parts: p, paint } = rig, wag = spring(), flutter = spring();
  let tail = 0, air = 0;
  return {
    ...rig,
    pose(e,time) {
      const t = time+e.seed, on = sat(e.roof ?? 1), bare = on<=0;
      // Pulled at right now, or only a little loose from the last time.
      const rip = bare ? 0 : e.torn==null || e.torn>0 ? 1-on : .25*(1-on);
      const hit = e.flash, w = e.s==='tell' ? max(0,e.wind) : 0, panic = e.away || e.pull ? 1 : 0, fist = e.fist || 0;
      const walk = e.s==='in' && e.v.lengthSq()>.05 && !rip;
      const cycle = (e.d==null ? time*2.2 : -e.d/SIZE)/STRIDE+e.seed;
      // All left feet, then all right feet, a little too proud of it.
      const beat = cycle*tau*2, bob = walk ? .07*abs(sin(cycle*tau)) : .02*sin(t*5);
      const story = t%9, peek = walk || !w ? sat(1-abs(story-4.2)/1.1)**.5*(rip ? 0 : 1) : 0;
      const nod = story>6.4 && story<8.2 ? 1 : 0;
      p.body.position.set(-.18*w,bob-.1*hit-.12*w,0);
      p.body.rotation.set(walk ? .05*sin(cycle*tau) : .3*panic*sin(t*19),0,.05*hit);
      p.leaf.scale.setScalar(bare ? .0001 : 1);
      p.leaf.position.set(-1.15*rip-.1*hit,1.02+.9*rip+.2*w+.08*sin(beat-.8)*Number(walk),0);
      p.leaf.rotation.set(.045*sin(cycle*tau-.7)+.3*rip*sin(t*31),.12*rip*sin(t*17),-.52*rip-.2*w+.12*hit+.02*sin(t*2.3));
      for (const s of sides) {
        p['flap'+s].rotation.x = -s*(.05*sin(t*3+s)+.7*rip*sin(t*37+s)-.3*w-.35*hit);
        p['flap'+s].position.set(0,0,0);
      }
      // Bends back with the load, then snaps over. The four of them duck at the same moment.
      const flung = e.s==='aim' ? max(0,-(e.timer ?? 0))/.6 : 0;
      p.tip.rotation.z = -.1*sin(beat)*Number(walk)-.75*w*w+.05*sin(t*33)*w+.8*flung*flung;
      p.pod.scale.setScalar(w ? .5+.75*w+.05*sin(t*30) : .0001);
      p.pod.rotation.x = t*5;
      p.tip.position.set(1.5*(cos(p.tip.rotation.z)-1),1.5*sin(p.tip.rotation.z),0);
      tail = .25*sin(t*3)+(walk ? .22*sin(beat) : 0)-.9*rip-.5*hit+.4*w;
      p.stalk.rotation.z = tail;
      air = rip;
      crew.forEach((_,i)=>{
        const n = 'm'+i, b = p[n], front = i<2, looks = i===1 ? peek : 0, rude = nod && i===2;
        const lift = i===1 ? 1.32*looks : 0, dangle = rip*(front ? .75 : .45);
        const y = HIP+.045*sin(t*3+i)*Number(!walk)+lift+dangle-.12*w-(rude ? .08*abs(sin(t*6)) : 0);
        b.scale.setScalar(e.leafOnly ? .0001 : 1);
        b.position.set(crew[i][0],y,crew[i][1]);
        b.rotation.set(.35*rip*sin(t*21+i),(front ? .08 : 0)*sin(t*1.7+i),-.1-.22*w+.5*rip);
        const head = p[n+'head'];
        head.rotation.set(panic*.3*sin(t*25+i),looks*(1.1*sin(t*2.6))+(rude ? .9 : 0)*(crew[i][1]>0 ? 1 : -1),
          .1+.06*sin(beat+i)-.35*rip+(rude ? .5+.16*sin(t*9) : 0)+.25*w);
        p[n+'mouth'].scale.set(1,.5+1.9*max(w,rip,panic,hit)+(rude ? 0 : .7*max(0,sin(t*7+i*2))**4),1);
        const blink = max(0,cos(t*1.7+i*1.9))**70;
        for (const s of sides) {
          p[n+'eyes'+s].scale.y = max(.08,(rude ? .1 : 1)-blink-.5*hit);
          reach(p,n,s,fist && front ? 2.4+.5*sin(t*27+i) : bare ? .7+.9*sin(t*17+i+s)*panic : lift>.3 ? 1.1+.5*sin(t*9+s) : 2.6+.25*rip*sin(t*30+s),.5,bare ? -.6 : -.25);
          const u = ((cycle+(s>0 ? .5 : 0))%1+1)%1, up = u>.5 ? sin(tau*(u-.5)) : 0;
          const x = walk ? STRIDE*(u<=.5 ? u-.25 : .25*cos(tau*(u-.5))) : 0;
          // Knees meet at every step, and keep chattering when the leaf stands still.
          const knock = walk ? .1+.2*max(0,sin(beat+s)) : .2+.09*sin(t*26+i)*(1+w);
          if (lift || dangle) stand(p,n,s,.22*sin(t*(13+i)+s*2)*(dangle ? 1 : .5),-.8+.12*cos(t*14+s),.12);
          else stand(p,n,s,x,FLOOR+SOLE-y+.2*up,knock,.5*up);
        }
      });
      paint.emissive.setRGB(hit*.8,hit*.7,hit*.45);
    },
    tick(dt,e) {
      p.stalk.rotation.z = wag(dt,tail);
      p.leaf.rotation.x += .5*flutter(dt,air*sin(e.t*40));
    },
  };
}
