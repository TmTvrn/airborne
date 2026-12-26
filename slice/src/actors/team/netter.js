// Two weavers on a flying loom. They ran out of wool after one hat, so they share it:
// whoever turns the head pulls the other one along. Whoever falls asleep gets the same.
import { Vector3 } from 'three';
import { AMBER } from '../../core/config.js';
import { sides, tau, puppet, spring, WOOL, LEAF, HIDE, BARK, CORD, GLASS, WING } from '../big/loom.js';
import { folk, reach, LOOK } from './folk.js';

const { sin, cos, abs, max, min, PI, sqrt } = Math;
const mint = 0x7ff0c0, cream = 0xf7edd2, twig = 0x9a6a44, bark = 0x5f3b2e, moss = 0x2b8a70, honey = 0xdca866;
const SEAT = 1.62, sat = x => min(1,max(0,x));

export function buildNetter(m) {
  const { joint, ball, rod, leaf, patch } = m;
  const body = joint('body');
  // Deck: two bent keels, cross pieces, lashed at every crossing.
  for (const x of sides) rod(body,x<0 ? twig : bark,[[x*.42,-.42,-2.35],[x*.6,-.82,-1.2],[x*.62,-.9,0],[x*.6,-.82,1.2],[x*.42,-.42,2.35]],.13,.13,BARK,18,7);
  for (const z of [-1.9,-1.15,-.4,.4,1.15,1.9]) {
    const y = -.86+.42*(z/2.2)**2;
    rod(body,twig,[[-.7,y,z],[.72,y,z]],.085,.075,BARK,2,6);
    for (const x of sides) ball(body,honey,[x*.6,y,z],[.17,.17,.13],0,7,CORD);
  }
  // The loom itself: uprights, beams, warp, and the piece they never finish.
  for (const s of sides) {
    rod(body,bark,[[-.1,-.8,s*.95],[-.16,.4,s*1],[-.06,1.42,s*.92]],.11,.09,BARK,6,7);
    ball(body,honey,[-.08,1.3,s*.94],[.15,.15,.15],0,8,CORD);
  }
  rod(body,twig,[[-.08,1.32,-1.22],[-.02,1.36,0],[-.08,1.32,1.22]],.1,.1,BARK,8,7);
  rod(body,twig,[[-.14,-.42,-1.12],[-.14,-.42,1.12]],.12,.12,BARK,3,7);
  for (let i=0;i<13;i++) { const z = -.78+i*.13; rod(body,cream,[[-.14,-.4,z],[-.08,1.34,z]],.018,.018,CORD,2,3); }
  const cloth = joint('cloth',body,-.13,-.4);
  for (let row=0;row<6;row++) patch(cloth,[mint,cream,moss,mint,honey,mint][row],WOOL,14,2,(u,v)=>{
    const y = (row+v)*.16;
    return [[-.05-.025*sin(u*44+row*PI),y,(u-.5)*1.68+.02*sin(row*3+v*3)],.75+.3*sin(PI*v)];
  });
  const shuttle = joint('shuttle',body,-.26,.62);
  ball(shuttle,honey,[0,0,0],[.075,.075,.23],0,8,BARK);
  rod(shuttle,mint,[[0,.02,-.1],[-.07,.04,0],[0,.02,.1]],.05,.05,CORD,4,5);
  // Spare wool for ballast.
  [[-1.75,moss,.27],[-.7,cream,.23],[.62,mint,.29],[1.7,honey,.24]].forEach(([z,c,r],i)=>{
    const w = joint('ball'+i,body,0,-.72,z);
    rod(w,cream,[[0,0,0],[0,-.5-.12*(i%2),0]],.022,.022,CORD,2,4);
    const y = -.62-.12*(i%2);
    ball(w,c,[0,y-r*.6,0],[r,r,r],0,10,CORD,q=>.82+.25*sin(17*q.y+6*q.x));
    for (let k=0;k<3;k++) rod(w,c,Array.from({length:9},(_,j)=>{ const a = j*tau/8, q = r*1.03; return [q*cos(a)*cos(k*1.05),y-r*.6+q*sin(a),q*cos(a)*sin(k*1.05)]; }),.03,.03,CORD,9,4);
  });
  for (const s of sides) {
    // Maple keys for rotors, on a mast with a crank.
    const mast = joint('mast'+s,body,.1,-.45,s*2.3);
    rod(mast,bark,[[0,0,0],[0,.8,s*.08],[0,1.95,s*.05]],.1,.075,BARK,6,7);
    ball(mast,honey,[0,1.8,s*.055],[.13,.1,.13],0,8,CORD);
    const rotor = joint('rotor'+s,mast,0,2.02,s*.05);
    ball(rotor,bark,[0,0,0],[.15,.12,.15],0,9,HIDE);
    for (let k=0;k<3;k++) {
      const a = k*tau/3+s*.4, c = cos(a), d = sin(a);
      ball(rotor,moss,[.28*c,.02,.28*d],[.17,.1,.17],0,8,LEAF);
      patch(rotor,k ? cream : mint,WING,5,10,(u,v)=>{
        const w = (u-.42)*.62*sin(PI*min(1,.16+v*.86))**.7, r = .22+1.35*v;
        return [[r*c-w*d,.06+.12*v+w*.34+.05*sin(9*v),r*d+w*c],.72+.4*u];
      });
      rod(rotor,honey,[[.2*c,.04,.2*d],[.9*c,.13,.9*d],[1.5*c,.17,1.5*d]],.045,.015,CORD,6,5);
    }
    const seat = joint('seat'+s,body,.05,-.42,s*SEAT);
    ball(seat,0xd9a05f,[0,-.06,0],[.42,.13,.38],0,10,HIDE);
    folk(m,seat,'w'+s,[.02,.1,0],LOOK.mint);
    const tail = joint('hat'+s,body);
    // One end of the hat. It is stretched to the bobble in the middle every frame.
    for (let k=0;k<6;k++) rod(tail,k%2 ? cream : moss,[[0,k/6,0],[0,(k+1)/6,0]],.32-.043*k,.32-.043*(k+1),WOOL,2,9);
  }
  const pom = joint('pom',body);
  ball(pom,cream,[0,0,0],[.2,.2,.2],0,9);
  for (let i=0;i<16;i++) { const y = 1-(i+.5)/8, r = sqrt(1-y*y), a = i*2.4; leaf(pom,i%2 ? cream : mint,[0,0,0],[.33*r*cos(a),.33*y,.33*r*sin(a)],.07,[y,r,.1]); }

  // The net, bundled over their heads. Amber knots say how soon.
  const net = joint('net',body,0,2.05);
  const pocket = (a,b) => [cos(a)*sin(b),-cos(b),sin(a)*sin(b)];
  for (let i=0;i<8;i++) rod(net,cream,Array.from({length:7},(_,k)=>pocket(i*tau/8+.2*sin(k),.25+k*.39)),.04,.04,CORD,9,4);
  for (let j=1;j<4;j++) rod(net,mint,Array.from({length:17},(_,k)=>pocket(k*tau/16,.25+j*.62)),.035,.035,CORD,18,4);
  const knots = joint('knots',net);
  for (let i=0;i<8;i++) for (let j=1;j<4;j++) ball(knots,AMBER,pocket(i*tau/8,.25+j*.62),[.115,.115,.115],0,7,GLASS);
}

const up = new Vector3(0,1,0), dir = new Vector3(), end = new Vector3();
export function netter({ kind }) {
  const rig = puppet(kind,buildNetter), { parts: p, paint } = rig, sway = spring(), dangle = spring();
  let bank = 0, hang = 0;
  function hats() {
    const l = p.pom.position;
    for (const s of sides) {
      const head = p['w'+s+'head'], tail = p['hat'+s];
      // Head position inside the craft, without waiting for a matrix update.
      end.set(.06,.25,0).applyQuaternion(head.quaternion).add(head.position)
        .applyQuaternion(p['w'+s].quaternion).add(p['w'+s].position)
        .applyQuaternion(p['seat'+s].quaternion).add(p['seat'+s].position);
      tail.position.copy(end);
      dir.subVectors(l,end);
      tail.scale.set(1,dir.length(),1);
      tail.quaternion.setFromUnitVectors(up,dir.normalize());
    }
  }
  return {
    ...rig,
    pose(e,time) {
      const t = time+e.seed, hit = e.flash, panic = e.away || e.pull || e.s==='fall' ? 1 : 0;
      const w = e.s==='tell' ? max(0,e.wind) : 0, thrown = max(0,-(e.timer ?? 0));
      bank = .1*sin(t*1.6)+.3*hit*sin(t*31)+panic*.35*sin(t*9);
      p.body.position.set(0,.16*sin(t*2.7)-.3*hit*.5,0);
      p.body.rotation.set(bank,.12*sin(t*.9),.05*sin(t*2.1)+.24*w-.2*sat(thrown*3));
      for (const s of sides) {
        p['rotor'+s].rotation.set(.1*sin(t*13),s*(e.away ? t*7 : t*31),0);
        p['mast'+s].rotation.set(s*(.04*sin(t*17)+.12*hit),0,-.1);
      }
      // One of them nods off. The other notices, and there is only one hat.
      const story = t%8, nap = !w && !panic ? sat((story-2.2)/1.6)*sat((5.4-story)*5) : 0;
      const tug = !w && !panic && story>5 && story<6 ? sin(PI*(story-5)) : 0;
      const shy = 1.5*(t*.45%2), throwing = sat(shy>1.5 ? 3-shy : shy);
      p.shuttle.position.z = w||panic ? 0 : -.78+1.56*throwing;
      p.cloth.scale.set(1,max(.08,(1-w)*(.55+.45*sat((e.timer ?? 1)/2))),1);
      for (let i=0;i<4;i++) p['ball'+i].rotation.set(bank*-1.6,0,0);
      hang = .2*sin(t*2.1)+.3*w;
      p.pom.position.set(.06+.1*sin(t*5),1.62-.12*nap+.28*tug+.16*w+.06*sin(t*7)+.1*hit,.5*tug-.24*nap);
      for (const s of sides) {
        const n = 'w'+s, asleep = s>0 ? nap : 0, puller = s<0 ? tug : 0, woken = s>0 ? tug : 0;
        p['seat'+s].position.y = -.42+.05*sin(t*6+s)+.1*woken;
        p[n].rotation.set(-s*(.22*w+.1*asleep)+.3*panic*sin(t*19+s),-s*.16,-.12+.12*sin(t*3+s)*(1-asleep)+.3*w);
        p[n+'head'].rotation.set(s*(.3*asleep-.42*woken-.26*puller)+.35*panic*sin(t*23+s),-s*(.3*w+.25*sin(t*1.1)*(1-asleep)+.3*puller),
          .08+.5*asleep-.35*woken-.2*hit-.12*w);
        const blink = max(0,cos(t*1.9+s))**70;
        p[n+'mouth'].scale.set(1,asleep>.5 ? .5+.8*max(0,sin(t*3)) : .6+1.9*max(w,hit,panic,woken,.3*puller),1);
        for (const k of sides) {
          p[n+'eyes'+k].scale.y = max(.08,1-asleep*.94-blink-.45*hit+.25*woken);
          const inner = k===-s; // the hand next to the loom
          if (w) reach(p,n,k,2.5+.2*sin(t*24+k)*w,inner ? .75 : .3,-.2);
          else if (e.fist && k===s) reach(p,n,k,2.5+.5*sin(t*27+s),.3,-.7);
          else if (panic) reach(p,n,k,2.2+.8*sin(t*21+k+s),.6,-.4);
          else if (puller && inner) reach(p,n,k,2.4,.7,-.4);
          else reach(p,n,k,asleep ? .2 : 1.05+.4*sin(t*(inner ? 5.6 : 8)+k)*(1-asleep),inner ? .55 : .1,asleep ? -.2 : -.55);
          // Sitting legs, dangling and pedalling.
          const pedal = (panic ? 24 : 7)*t+k*PI/2;
          p[n+'leg'+k].rotation.set(-k*.12,0,-1.35+.18*sin(pedal)*(1-asleep));
          p[n+'shin'+k].rotation.set(0,0,1.15+.4*cos(pedal)*(1-asleep));
          p[n+'foot'+k].rotation.set(0,0,.1);
        }
      }
      p.net.scale.setScalar(w ? .28+.62*w : .0001);
      p.net.position.set(.75*w-.1,2.2+.5*w+.04*sin(t*33)*w,0);
      p.net.rotation.set(t*.8,0,.4*w);
      p.knots.scale.setScalar(1+.12*sin(t*26)*w);
      hats();
      paint.emissive.setRGB(hit*.7,hit*.8,hit*.7);
    },
    tick(dt) {
      p.body.rotation.x += .4*sway(dt,bank);
      const l = dangle(dt,hang);
      for (let i=0;i<4;i++) p['ball'+i].rotation.z = l*(1+.15*i);
    },
  };
}
