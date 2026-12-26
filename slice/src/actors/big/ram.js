import { Vector3 } from 'three';
import { AMBER, SIZE } from '../../core/config.js';
import { sides, tau, puppet, spring, BARK, HIDE, GLASS, CORD } from './loom.js';

const { sin, cos, max, min, PI, exp } = Math;
const rust = 0xd6602e, teal = 0x216064, ink = 0x152129, edge = 0xe39654;
const floor = -2/SIZE, up = new Vector3(0,1,0);

// The same silhouette rides in the sling. Use fewer facets and skip the
// tiny stitches there so a loaded carrier still fits one creature's budget.
export function shell({joint, ball, rod, leaf, rand}, body, carried = false) {
  ball(body,rust,[.09,.08,0],[1.62,1.13,1.34],0,carried ? 14 : 24,BARK,q=>{
    q.z *= 1+.18*q.y;
    return .87+.09*cos(22*Math.atan2(q.z,q.x));
  });
  // Nested cap scales, with a rubbed leather roll under the lowest row.
  ball(body,ink,[.08,.69,0],[1.7,.86,1.46],0,carried ? 12 : 22,HIDE);
  for (let j=0;j<3;j++) {
    const n = 16-4*j, r = [1.52,1.21,.75][j];
    for (let i=0;i<n;i++) {
      const a = (i+.5*j)*tau/n;
      ball(body,j===0 ? teal : i%3 ? 0x307779 : 0x296969,
        [.08+r*cos(a),.79+j*.29,.87*r*sin(a)],[.41,.3,.41],0,carried ? 7 : 10,HIDE,q=>{
          q.y -= (.44+.2*j)*(q.x*cos(a)+q.z*sin(a));
          return .88+.23*q.y;
        });
    }
  }
  const rim = a=>[.08+1.78*cos(a),.57+.04*cos(3*a),1.55*sin(a)];
  rod(body,0x8f3e24,Array.from({length:41},(_,i)=>rim(i*tau/40)),.102,.102,HIDE,carried ? 28 : 48,carried ? 5 : 8);
  if (!carried) for(let i=0;i<29;i++){
    const a=i*tau/29;
    rod(body,edge,[a,a+.05+rand()*.09].map(t=>{
      const [x,y,z]=rim(t);
      return [x+.1*cos(t),y+.013,z+.1*sin(t)];
    }),.019,.009,CORD,2);
  }
  const stem = joint('stem',body,.1,1.46);
  rod(stem,0x763e29,[[0,0,0],[.03,.37,0],[.33,.63,.08]],.2,.125,BARK,7,9);
  ball(stem,edge,[.33,.63,.08],[.04,.13,.13],.66,9,BARK);
  leaf(stem,0xb95529,[.08,.35,0],[.7,.64,-.84],.31,[-1,.75,0]);
}

export function buildRam(m) {
  const { joint, ball, rod } = m;
  const body = joint('body');
  shell(m, body);
  for(const s of sides){
    const eye = joint('eye'+s,body,-1.29,.155,.69*s);
    ball(eye,ink,[0,0,0],[.303,.402,.507],0,16,HIDE);
    const iris = joint('iris'+s,eye,-.19,.015,.065*s);
    ball(iris,0xffdf95,[0,0,0],[.175,.289,.317],0,14,GLASS);
    ball(iris,0x120e17,[-.139,0,-.06*s],[.095,.196,.129],0,12,GLASS);
    ball(iris,0xffffff,[-.213,.091,-.02*s],[.039,.049,.041],0,8,GLASS);
    rod(eye,teal,[[-.29,.14,-.35*s],[-.26,.293,.03*s],[-.08,.42,.45*s]],.093,.14,HIDE,6,8);

    for(let j=-1;j<=1;j++){
      const id = s+'_'+j;
      const thigh = joint('thigh'+id,null,j,-.28,s*1.04);
      const calf = joint('calf'+id,null,j,-1.2,s*1.45);
      const foot = joint('toe'+id,null,j,floor,s*1.45);
      rod(thigh,ink,[[0,0,0],[0,1,0]],.174,.113,HIDE,3,8);
      ball(thigh,rust,[0,.49,0],[.243,.59,.215],0,10,BARK);
      rod(calf,ink,[[0,0,0],[0,1,0]],.135,.19,HIDE,3,8);
      ball(calf,teal,[0,.73,0],[.216,.44,.22],0,10,HIDE);
      ball(calf,rust,[0,1,0],[.265,.246,.26],0,11,HIDE);
      ball(calf,edge,[0,1,.231*s],[.106,.099,.054],0,8,BARK);
      ball(foot,ink,[-.05,.149,0],[.37,.185,.248],0,11,HIDE,q=>{
        q.y=max(-.79,q.y);
      });
      for(const k of sides) ball(foot,edge,[-.29,.099,k*.096],[.155,.091,.092],.23,8,BARK);
    }
  }
  cannon(m, body);
}

export function cannon({joint, patch, ball, rod, rand}, body, carried = false) {
  // Turn the bore inside out at the lip so the barrel stays hollow.
  const barrel = joint('barrel',body,-1.26,-.29);
  const profile = [[0,.44],[-.14,.49],[-.27,.46],[-.69,.36],[-.77,.48],[-.94,.48],[-1,.42],[-1,.313],[-.93,.28],[-.48,.265],[-.47,0]];
  for(let i=1;i<profile.length;i++){
    const [x,r]=profile[i-1], [end,r2]=profile[i];
    patch(barrel,i>8?ink:i===7?edge:i===5?rust:teal,HIDE,carried ? 14 : 28,carried ? 1 : 2,(u,v)=>{
      const a=tau*u, radius=r+(r2-r)*v;
      return [[x+v*(end-x),radius*cos(a),radius*sin(a)],i>8?.15:.88+.15*rand()];
    });
  }
  if (carried) return;
  const shot = joint('shot',barrel,-1);
  ball(shot,AMBER,[0,0,0],[.46,.46,.46],0,15,GLASS);
  for(let j=0;j<10;j++){
    const a=tau*j/10;
    rod(shot,AMBER,[[0,.39*cos(a),.39*sin(a)],[0,.72*cos(a),.72*sin(a)]],.09,.009,GLASS,1);
  }
}

export function ram() {
  const rig = puppet('ram',buildRam), { parts:p, paint } = rig;
  const hinge = spring(), knee = new Vector3(), axis = new Vector3();
  let drag = 0;
  function link(b,x,y,z) {
    b.position.set(x,y,z);
    axis.subVectors(knee,b.position);
    b.scale.y = axis.length();
    b.quaternion.setFromUnitVectors(up,axis.normalize());
  }
  return {
    ...rig,
    pose(e,time) {
      const t=time+(e.seed||0), walk=e.s==='in', drop=e.s==='drop';
      const w=e.s==='tell'?(e.wind||0):0, hit=e.flash||0;
      const age=max(0,e.timer??1);
      const kick=e.fired && e.s==='aim' ? exp(-8*age)*cos(16*age) : 0;
      const elapsed=e.landed==null ? 1 : max(0,e.t-e.landed);
      const land=walk ? exp(-9*elapsed)*cos(17*elapsed) : 0;
      const fold=drop ? min(1,max(0,((e.y??9)-2)/3)) : 0;
      const phase=(e.seed||0)+(e.d==null?4.4*time:-e.d)/(SIZE*1.55);
      const bob=walk ? .073*sin(phase*tau*2):.035*cos(3*t);
      const y=.065+bob-.19*w-.29*land-.13*hit;
      p.stem.rotation.z = 0;
      p.body.position.set(.23*kick+.14*hit,y,0);
      p.body.rotation.set(walk ? .06*sin(phase*tau):0,0,.13*fold-.17*kick+.07*w);
      if(e.daze) p.body.rotation.x+=.25*sin(8*t);
      if(e.fist) p.barrel.rotation.y=.5*sin(26*t); else p.barrel.rotation.y=0;
      p.barrel.position.x=-1.26-.23*w+.32*kick+.048*sin(6*t);
      p.barrel.rotation.z=-.14-.1*w-.13*kick+.06*cos(4*t)+.28*fold;
      p.shot.scale.setScalar(e.s==='tell' ? .4+.78*w+.08*sin(30*t):.0001);
      p.shot.rotation.x=t*3;
      drag=.52*kick+.34*land+.12*sin(6*t)-.29*w;
      paint.emissive.setRGB(hit*.88,hit*.64,hit*.32);
      for(const s of sides){
        const blink=max(0,cos(1.86*t+.052*s))**96;
        p['iris'+s].scale.y=max(.06,1-.95*blink-.58*w-.6*hit+.27*fold);
        p['iris'+s].position.z=.055*s+.047*sin(3*t);
        for(let j=-1;j<=1;j++){
          const id=s+'_'+j, toe=p['toe'+id];
          const cycle=phase+((j===0)===(s>0) ? .5:0), u=cycle-Math.floor(cycle);
          const swing=max(0,(u-.58)/.42);
          const step=walk || (!drop && e.d!=null) ? 1.55*(u-.29-swing*swing*(3-2*swing)):0;
          const x=1.16*j+step, z=s*(1.56-.18*j*j-.51*fold);
          toe.position.set(x,floor+.69*fold+(walk ? .33*sin(PI*swing):0),z);
          knee.set(1.26*j+.53*step,y-.15+.26*fold+.15*sin(PI*swing)*Number(walk),z+s*.29);
          link(p['thigh'+id],.91*j+p.body.position.x,y-.39,s*.84);
          link(p['calf'+id],x,toe.position.y+.14,z);
        }
      }
    },
    tick(dt) { p.stem.rotation.z=hinge(dt,drag); }
  };
}
