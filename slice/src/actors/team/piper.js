// A soloist. All neck, two knees and a morning glory he has been polishing for years.
// The cheeks do the joking: every breath can be followed up the neck and into the horn.
import { sides, tau, puppet, spring, WOOL, LEAF, HIDE, BARK, CORD, GLASS, WING } from '../big/loom.js';
import { FLOOR } from './folk.js';

const { sin, cos, abs, max, min, PI, hypot, atan2, acos } = Math;
const ice = 0xbfe6ff, snow = 0xeef8ff, deep = 0x6f9cc9, night = 0x2c2f63, gold = 0xe0ad62, blush = 0xf3a9bd, ink = 0x120f20;
const sat = x => min(1,max(0,x));
const NECK = 4, STEP = .56, LEG = .82;

export function buildPiper(m) {
  const { joint, ball, rod, leaf, patch } = m;
  const body = joint('body');
  ball(body,deep,[.05,0,0],[.66,.74,.6],.25,15);
  // Snowy shirt front, dark tailcoat, one button short.
  ball(body,snow,[-.2,.05,0],[.52,.62,.44],.2,12);
  for (let row=0;row<4;row++) for (let i=0;i<11;i++) {
    const a = tau*(i+.5*(row%2))/11, r = .5+.12*sin(PI*(row+1)/5), y = .5-.3*row;
    if (cos(a)<-.55) continue;
    leaf(body,[ice,snow,ice,deep][(i+row)%4],[r*cos(a)+.05,y,r*sin(a)],[(r+.2)*cos(a)+.2,y-.5,(r+.17)*sin(a)],.17,[cos(a),.4,sin(a)]);
  }
  for (const s of sides) {
    leaf(body,night,[-.36,.62,s*.16],[-.42,-.52,s*.52],.3,[-.8,.1,s*.6],.5);
    leaf(body,0x3d4180,[-.42,.62,s*.1],[-.58,.02,s*.34],.13,[-1,.2,s*.3],.6);
    const tail = joint('tail'+s,body,.42,.1,s*.22);
    leaf(tail,night,[0,.1,0],[.86,-1.28,s*.2],.3,[1,.6,s*.2],.42);
    leaf(tail,deep,[.03,.04,0],[.76,-.92,s*.17],.1,[1,.6,s*.2],.5);
  }
  for (const y of [.12,-.16]) ball(body,gold,[-.73+.1*abs(y-.1),y,0],[.05,.06,.06],0,7,GLASS);
  // The neck is a chain, so a breath can travel up as a bulge and the tune can bend it.
  let parent = body, y = .56, x = -.12;
  for (let i=0;i<NECK;i++) {
    const n = joint('neck'+i,parent,x,y), r = .25-.022*i;
    rod(n,i%2 ? ice : snow,[[0,-.05,0],[0,STEP*.5,0],[0,STEP+.05,0]],r,r-.02,WOOL,4,11);
    for (let k=0;k<7;k++) {
      const a = tau*(k+.5*(i%2))/7;
      leaf(n,[ice,snow,deep][(k+i)%3],[r*cos(a)*.8,STEP*.95,r*sin(a)*.8],[(r+.15)*cos(a)+.05,STEP*.2,(r+.15)*sin(a)],.12,[cos(a),.3,sin(a)]);
    }
    parent = n; y = STEP; x = 0;
  }
  // Bow tie at the very bottom of a very long neck.
  const tie = joint('tie',body,-.36,.68);
  for (const s of sides) leaf(tie,0xd95f8f,[0,0,0],[-.05,.04,s*.42],.2,[-1,0,0],.3);
  ball(tie,0xf08fb2,[-.05,0,0],[.08,.09,.08],0,7);

  const head = joint('head',parent,0,STEP);
  ball(head,ice,[-.1,.12,0],[.44,.37,.36],.08,15,WOOL);
  ball(head,snow,[-.38,.0,0],[.22,.19,.21],0,10);
  for (const s of sides) {
    const cheek = joint('cheek'+s,head,-.36,-.02,s*.2);
    ball(cheek,blush,[0,0,s*.03],[.17,.17,.16],0,12);
    const eye = joint('eye'+s,head,-.3,.24,s*.24);
    ball(eye,ink,[0,0,0],[.12,.14,.12],0,10,GLASS);
    ball(eye,0xffffff,[-.09,.06,s*.05],[.026,.032,.028],0,5,GLASS);
    // Heavy, extremely artistic eyelids.
    const lid = joint('lid'+s,head,-.29,.24,s*.24);
    ball(lid,deep,[0,.0,0],[.15,.17,.15],0,10,WOOL,q=>{ q.y = max(-.05,q.y); return 1.1; });
    rod(lid,night,[[-.05,-.01,-.14],[-.17,-.02,0],[-.05,-.01,.14]],.022,.022,HIDE,4,4);
    for (let i=0;i<3;i++) leaf(head,i%2 ? deep : ice,[.12,.3,s*.1],[.62+.12*i,.42-.24*i,s*(.2+.12*i)],.1,[0,1,s*.3]);
  }
  // A bluebell worn as a beret.
  const hat = joint('hat',head,.04,.42);
  patch(hat,night,LEAF,20,7,(u,v)=>{
    const a = u*tau, r = .1+.36*v+.04*cos(5*a)*v*v;
    return [[r*cos(a)+.05*v,.16*(1-v*v)-.05*v,r*sin(a)],.7+.6*v];
  });
  rod(hat,gold,[[0,.14,0],[.06,.3,.02],[.2,.36,.04]],.035,.02,CORD,5,5);

  // Down from the lips, once round, and open to the audience.
  const horn = joint('horn',head,-.52,-.02);
  const pipe = [[.05,0,0],[-.35,-.18,.02],[-.72,-.72,.05],[-.62,-1.35,.2],[-.16,-1.5,.36],[.1,-1.12,.34],[-.2,-.78,.1],[-.8,-.86,-.12],[-1.22,-1.02,-.16]];
  rod(horn,gold,pipe,.052,.13,BARK,40,8);
  for (const i of [1,2,4,6]) ball(horn,night,pipe[i],[.105,.105,.105],0,8,HIDE);
  const bell = joint('bell',horn,-1.22,-1.02,-.16);
  for (let i=0;i<7;i++) {
    const a0 = i*tau/7;
    patch(bell,i%2 ? 0xfff2dc : 0xf5e0c6,WING,7,9,(u,v)=>{
      const a = a0+(u-.5)*tau/7*1.08, r = .13+.95*v**2.1*(1-.16*(2*abs(u-.5))**2.4), w = 2*abs(u-.5);
      return [[-.72*v-.16*v**5*(1-w)+.03*w,r*cos(a),r*sin(a)],.34+.75*v+.2*(1-w)];
    });
    rod(bell,0x8d6fc4,[0,.35,.7,.96].map(v=>[-.72*v-.16*v**5-.02,(.13+.95*v**2.1)*cos(a0),(.13+.95*v**2.1)*sin(a0)]),.03,.014,CORD,5,4);
  }
  for (const s of sides) {
    const arm = joint('arm'+s,body,-.16,.42,s*.42);
    rod(arm,night,[[0,0,0],[0,-.5,0]],.13,.1,WOOL,3,7);
    const fore = joint('fore'+s,arm,0,-.5);
    rod(fore,night,[[0,0,0],[0,-.42,0]],.105,.09,WOOL,3,7);
    rod(fore,snow,[[0,-.4,0],[0,-.5,0]],.115,.12,WOOL,1,8);
    ball(fore,ice,[0,-.58,0],[.11,.12,.11],0,8);
    for (let i=-1;i<2;i++) rod(fore,ice,[[i*.05,-.62,0],[i*.09,-.82,0]],.04,.022,WOOL,1,4);
    const leg = joint('leg'+s,body,.08,-.55,s*.24);
    rod(leg,ice,[[0,0,0],[0,-LEG,0]],.11,.06,WOOL,3,7);
    ball(leg,blush,[0,-LEG,0],[.12,.12,.12],0,9);
    const shin = joint('shin'+s,leg,0,-LEG);
    rod(shin,ice,[[0,0,0],[0,-LEG,0]],.065,.055,WOOL,3,6);
    const foot = joint('foot'+s,shin,0,-LEG);
    ball(foot,night,[-.2,0,0],[.36,.1,.15],0,10,HIDE);
    ball(foot,gold,[-.5,.02,0],[.06,.05,.06],0,6,GLASS);
  }
}

export function piper({ kind }) {
  const rig = puppet(kind,buildPiper), { parts: p, paint } = rig, swing = [spring(),spring()];
  let tails = 0;
  // Two equal links again. Knees point forward, and out when he feels the music.
  function step(s,x,y,out,toe) {
    const l = min(2*LEG*.999,hypot(x,y)), fold = acos(l/(2*LEG)), a = atan2(x,-y);
    p['leg'+s].rotation.set(-s*out,0,a-fold);
    p['shin'+s].rotation.set(1.9*s*out,0,2*fold);
    p['foot'+s].rotation.set(-s*out,s*.25,-a-fold+toe);
  }
  return {
    ...rig,
    pose(e,time) {
      const t = time+e.seed, hit = e.flash, panic = e.away || e.pull || e.s==='fall' ? 1 : 0;
      const walk = !panic && e.v.lengthSq()>.05, w = e.s==='tell' ? max(0,e.wind) : 0;
      const play = !panic && !hit && (e.playing ?? !walk) ? 1 : 0;
      const tune = t*5.2, sway = sin(tune*.5), pulse = play*abs(sin(tune));
      const cycle = (e.d==null ? time*3 : -e.d/1.45)/1.5+e.seed;
      const crouch = walk ? .06*abs(sin(cycle*tau)) : .11*play*(1-cos(tune))*.5+.16*w;
      const hip = FLOOR+.1+1.5-crouch;
      p.body.position.set(0,hip+.55,0);
      p.body.rotation.set(.1*sway*play+.4*panic*sin(t*19),.14*sin(tune*.25)*play,-.06-.12*pulse+.2*hit-.1*w);
      // Eyes closed in rapture. One of them checks whether you are listening.
      const story = t%7, spy = play && story>4.4 && story<5.7 ? 1 : 0;
      const bend = play ? .2*sway : walk ? .1*sin(cycle*tau*2) : 0;
      for (let i=0;i<NECK;i++) {
        const u = i/(NECK-1), n = p['neck'+i];
        n.rotation.set(.13*sway*play*(1-2*u)*1.2+panic*.35*sin(t*22-i),0,
          .2-.4*u+bend*cos(u*3)+(walk ? .12*sin(cycle*tau*2-i*.8) : 0)-.16*w*(1-u*2)+.28*hit*(u-.3)-.16*panic);
        // The breath travels against the tune, bottom to top.
        const k = (tune/PI+.4-u*.55)%1, puff = play*max(0,sin(PI*k))**6+.45*w*max(0,1-u);
        n.scale.set(1+.42*puff,1,1+.42*puff);
      }
      // Undo the swelling for whatever hangs further up the chain.
      for (let i=NECK-1;i>0;i--) p['neck'+i].scale.divide(p['neck'+(i-1)].scale.clone().setY(1));
      let sx = 1; for (let i=0;i<NECK;i++) sx *= p['neck'+i].scale.x;
      p.head.scale.set(1/sx,1,1/sx);
      p.head.rotation.set(.16*sway*play+.4*panic*sin(t*17),.55*spy+.1*sin(t*1.3),-.05+.16*pulse-.22*w-.3*hit+(walk ? -.12*sin(cycle*tau*2) : 0));
      const blow = max(pulse,w,panic*.4);
      for (const s of sides) {
        p['cheek'+s].scale.setScalar(.75+1.05*blow);
        const shut = play ? (spy && s>0 ? .12 : 1) : max(0,cos(t*1.9))**60;
        p['lid'+s].rotation.z = -1.15+1.1*shut-(panic ? .5 : 0);
        p['lid'+s].scale.setScalar(shut>.5 ? 1.02 : .98);
        p['eye'+s].scale.setScalar(panic || hit ? 1.25 : 1);
        p['tail'+s].rotation.set(s*.08,0,0);
      }
      p.hat.position.y = .42+.3*hit+.05*pulse+.12*panic*abs(sin(t*21));
      p.hat.rotation.z = -.12-.1*sway;
      p.tie.rotation.x = .5*sin(tune)*play+panic*sin(t*23);
      p.horn.rotation.set(.12*sway*play,.1*sin(tune*.25),-.34*pulse*.4-.5*w+(play ? .3 : .42)+panic*.5);
      p.bell.scale.set(1+.06*pulse,1+.24*pulse+.2*w,1+.24*pulse+.2*w).multiplyScalar(play || w ? 1 : .86);
      for (const s of sides) {
        const high = s>0 ? 1.32 : 1.02, flail = panic*sin(t*20+s);
        p['arm'+s].rotation.set(s*(.22+.7*panic),0,-(high+.1*sway*play-.25*w+.9*panic)+flail);
        if (e.fist && s>0) p['arm'+s].rotation.z = -2.7+.5*sin(t*27);
        p['fore'+s].rotation.set(-s*.34,0,s>0 ? -.92-.12*pulse : -1.18+.1*pulse);
        if (panic) step(s,.45*sin(t*21+s*1.6),-1.15-.25*cos(t*21+s),.1,.4);
        else if (walk) {
          // High, dignified steps, like someone crossing a wet floor in new shoes.
          const u = ((cycle+(s>0 ? .5 : 0))%1+1)%1, up = u>.5 ? sin(tau*(u-.5)) : 0;
          step(s,1.5*(u<=.5 ? u-.25 : .25*cos(tau*(u-.5))),-(hip-FLOOR-.1)+.5*up,.05,.9*up);
        } else {
          const tap = s>0 ? play*max(0,sin(tune*2)) : 0; // keeps time with one long toe
          step(s,-.02+s*.12,-(hip-FLOOR-.1),.12+.14*crouch*3,-.55*tap);
        }
      }
      tails = .1+.35*pulse+.3*panic*sin(t*18)+(walk ? .2*sin(cycle*tau*2) : 0)+.4*hit;
      paint.emissive.setRGB(hit*.7,hit*.75,hit*.85);
    },
    tick(dt) { sides.forEach((s,i)=>{ p['tail'+s].rotation.z = swing[i](dt,tails*(1+.2*i)); }); },
  };
}
