// A little engineer who trusts his nose more than his glasses. Under ground only the spoon
// shows, like the fin of a very small shark. Above ground the nose does the talking.
import { AMBER } from '../../core/config.js';
import { sides, tau, puppet, spring, WOOL, LEAF, HIDE, BARK, CORD, GLASS } from '../big/loom.js';
import { FLOOR } from './folk.js';

const { sin, cos, abs, max, min, PI, sqrt } = Math;
const fur = 0xc3c7dc, pale = 0xe4e6f2, shade = 0x7d829f, skin = 0xe98fa6, tin = 0xd9dce6, soil = 0x7d5570, clod = 0x9c7078, brass = 0xc79a55;
const sat = x => min(1,max(0,x)), ease = x => x*x*(3-2*x);
const FINGERS = 9, HUMPS = 4;

function spoon({ rod, patch }, b, length) {
  rod(b,brass,[[0,-length*.35,0],[0,length*.3,0],[0,length*.62,0]],.062,.055,BARK,6,6);
  for (const y of [-.2,.1]) rod(b,shade,Array.from({length:7},(_,i)=>[.08*cos(i*tau/6),y*length,.08*sin(i*tau/6)]),.03,.03,CORD,7,4);
  // A shallow tin bowl, beaten by hand.
  patch(b,tin,HIDE,12,8,(u,v)=>{
    const a = u*tau, r = v;
    return [[.2*(1-r*r)+.02*sin(9*a)*r,length*.62+.44+.47*r*cos(a),.33*r*sin(a)],.7+.42*r];
  });
  rod(b,0xffffff,Array.from({length:17},(_,i)=>{ const a = i*tau/16; return [0,length*.62+.44+.47*cos(a),.33*sin(a)]; }),.035,.035,HIDE,18,5);
}

function heap({ ball, leaf, rand }, b, count, size, r, tall) {
  for (let i=0;i<count;i++) {
    const a = i*2.4, k = sqrt((i+.5)/count), h = tall*(1-k*k);
    const s = size*(.65+.6*rand());
    ball(b,i%4 ? (i%3 ? soil : 0x64405f) : clod,[r*k*cos(a),h+.05,r*k*sin(a)],[s,s*.78,s],rand()*2,9,WOOL,q=>{
      q.multiplyScalar(1+.1*sin(5*q.x+4*q.z+i)+.05*sin(11*q.y));
      return .82+.3*q.y;
    });
    if (i%5===2) leaf(b,0x9d8a4a,[r*k*cos(a),h+.2,r*k*sin(a)],[r*k*cos(a)+.22,h+.62,r*k*sin(a)+.1],.07,[1,0,0]);
  }
}

export function buildDigger(m) {
  const { joint, ball, rod, leaf, patch } = m;
  // The ground he moves through.
  const mound = joint('mound',undefined,0,FLOOR);
  heap(m,mound,17,.36,.95,.55);
  for (let i=0;i<HUMPS;i++) heap(m,joint('hump'+i,undefined,1.1+.62*i,FLOOR),5,.24-.03*i,.32-.04*i,.12);
  const ring = joint('ring',undefined,0,FLOOR);
  for (let i=0;i<15;i++) {
    const a = i*tau/15, s = .27+.09*sin(i*5);
    ball(ring,i%3 ? soil : clod,[1.12*cos(a),.1,1.06*sin(a)],[s,s*.8,s],i,9,WOOL,q=>{ q.multiplyScalar(1+.1*sin(5*q.x+4*q.z+i)); return .85+.3*q.y; });
  }
  const fin = joint('fin',undefined,-.2,FLOOR+.3);
  spoon(m,fin,.9);

  const body = joint('body');
  ball(body,shade,[.05,-.35,0],[.86,1.05,.84],0,16);
  ball(body,pale,[-.24,-.4,0],[.66,.85,.64],0,12);
  for (let row=0;row<5;row++) for (let i=0;i<13;i++) {
    const a = tau*(i+.5*(row%2))/13, y = .35-.32*row, r = .74+.13*sin(PI*(row+.7)/5.4);
    if (cos(a)<-.66 && row<4) continue; // the pale bib
    leaf(body,[fur,pale,fur,shade][(i+row*2)%4],[r*cos(a),y,r*sin(a)],[(r+.2)*cos(a)+.12,y-.52,(r+.2)*sin(a)],.17,[cos(a),.3,sin(a)]);
  }
  // Tool belt with one tool too many.
  rod(body,0x6b4030,Array.from({length:21},(_,i)=>[.9*cos(i*tau/20)+.03,-.72,.88*sin(i*tau/20)]),.075,.075,HIDE,24,6);
  ball(body,brass,[-.9,-.72,0],[.07,.13,.14],0,8,HIDE);
  for (const [z,l] of [[.45,.34],[.62,.24],[-.5,.3]]) rod(body,z<0 ? 0x4f6f7a : brass,[[-.72,-.66,z],[-.8,-.66-l,z*1.06]],.06,.035,BARK,2);

  const head = joint('head',body,-.12,.62);
  ball(head,fur,[-.08,.1,0],[.72,.62,.66],0,16,WOOL,q=>{ q.y -= .12*max(0,-q.x)**2; return 1-.14*max(0,-q.y); });
  ball(head,pale,[-.62,-.06,0],[.42,.29,.32],0,12);
  for (let i=0;i<11;i++) {
    const a = (i-5)*.36;
    leaf(head,i%2 ? fur : pale,[.3,.1+.3*cos(a),.5*sin(a)],[.86,-.1+.62*cos(a),.82*sin(a)],.17,[.3,cos(a),sin(a)]);
  }
  for (const s of sides) {
    // Two buck teeth, whiskers and small cheeks.
    ball(head,0xfff6df,[-.93,-.32,s*.06],[.05,.13,.062],0,7,GLASS);
    ball(head,skin,[-.58,-.14,s*.28],[.13,.11,.1],0,7);
    for (let i=0;i<3;i++) rod(head,0x545a78,[[-.8,-.08-.05*i,s*.2],[-.92,-.05-.1*i,s*.52],[-.86,-.02-.17*i,s*.8]],.013,.006,CORD,3,3);
    const eye = joint('eye'+s,head,-.6,.27,s*.25);
    ball(eye,0x150e20,[0,0,0],[.1,.12,.11],0,9,GLASS);
    ball(eye,0xffffff,[-.085,.045,s*.03],[.022,.027,.025],0,5,GLASS);
  }
  rod(head,0x3a1827,[[-.86,-.22,-.16],[-.96,-.25,0],[-.86,-.22,.16]],.02,.02,HIDE);

  const goggles = joint('goggles',head,-.62,.29);
  for (const s of sides) {
    rod(goggles,brass,Array.from({length:15},(_,i)=>[-.04,.2*sin(i*tau/14),s*.25+.2*cos(i*tau/14)]),.055,.055,HIDE,16,6);
    ball(goggles,0x35516b,[-.01,0,s*.25],[.07,.18,.18],0,10,GLASS);
    ball(goggles,0xdff2ff,[-.075,.07,s*.25-.05],[.02,.05,.035],.5,6,GLASS);
    rod(goggles,0x6b4030,[[0,0,s*.45],[.35,.04,s*.68],[.78,.05,s*.5],[.95,.05,0]],.045,.045,HIDE,7,4);
  }
  rod(goggles,brass,[[-.05,0,-.07],[-.07,.02,0],[-.05,0,.07]],.035,.035,HIDE,3,5);

  // Pink star nose. Every finger has its own opinion.
  const nose = joint('nose',head,-1.02,-.03);
  ball(nose,skin,[0,0,0],[.13,.14,.14],0,10);
  for (let i=0;i<FINGERS;i++) {
    const a = tau*(i+.5)/FINGERS, f = joint('ray'+i,nose,-.03,.11*cos(a),.11*sin(a));
    rod(f,skin,[[0,0,0],[-.1,.11*cos(a),.11*sin(a)],[-.13,.22*cos(a),.22*sin(a)]],.062,.04,HIDE,4,6);
    ball(f,0xffb9c6,[-.13,.23*cos(a),.23*sin(a)],[.058,.058,.058],0,6);
  }
  // Half a walnut with a stub of candle. The flame is out whenever he is under ground.
  const hat = joint('hat',head,.06,.56);
  ball(hat,0x8a5a34,[0,.02,0],[.56,.4,.54],0,16,BARK,q=>{ q.y=max(-.12,q.y); return .85+.2*sin(14*Math.atan2(q.z,q.x)+9*q.y); });
  rod(hat,0x5d3823,Array.from({length:17},(_,i)=>[.57*cos(i*tau/16),-.02,.55*sin(i*tau/16)]),.06,.06,BARK,18,5);
  rod(hat,0x5d3823,[[-.5,.0,0],[0,.43,0],[.5,.0,0]],.045,.045,BARK,8,5);
  rod(hat,0xfff0d2,[[-.12,.36,0],[-.13,.66,0]],.1,.09,HIDE,2,8);
  const flame = joint('flame',hat,-.13,.68);
  ball(flame,0xfff3cf,[0,.14,0],[.075,.17,.075],0,8,GLASS,q=>{ q.x*=1-.5*max(0,q.y); q.z*=1-.5*max(0,q.y); return 1.25; });

  for (const s of sides) {
    const arm = joint('arm'+s,body,-.1,.2,s*.66);
    rod(arm,fur,[[0,0,0],[-.04,-.32,s*.1],[-.12,-.58,s*.08]],.2,.17,WOOL,5,8);
    const paw = joint('paw'+s,arm,-.12,-.62,s*.08);
    ball(paw,skin,[-.05,-.05,0],[.13,.24,.24],0,10);
    for (let i=-1;i<=1;i++) rod(paw,0xfff0dc,[[-.1,-.2,i*.13],[-.18,-.36,i*.17],[-.3,-.44,i*.17]],.06,.012,GLASS,3,5);
    const leg = joint('leg'+s,body,.0,-1.32,s*.42);
    rod(leg,fur,[[0,.1,0],[0,-.3,0]],.2,.16,WOOL,2,8);
    // Boots from a much bigger brother.
    ball(leg,0x7d4a33,[-.16,-.46,0],[.44,.2,.27],0,10,HIDE,q=>{ q.y=max(-.6,q.y); return 1; });
    rod(leg,0xd9a45c,Array.from({length:9},(_,i)=>[.2*cos(i*tau/8)+.02,-.27,.2*sin(i*tau/8)]),.055,.055,HIDE,9,5);
  }
  const tool = joint('tool',body);
  spoon(m,tool,1.15);
  const load = joint('load',tool,.0,1.12);
  ball(load,soil,[.0,-.06,0],[.27,.32,.29],0,8,WOOL,q=>{ q.multiplyScalar(1+.18*sin(8*q.y+9*q.z)); return 1; });
  ball(load,AMBER,[-.12,.05,0],[.31,.35,.31],.4,9,GLASS);
}

export function digger({ kind }) {
  const rig = puppet(kind,buildDigger), { parts: p, paint } = rig, sag = spring();
  let lag = 0;
  return {
    ...rig,
    pose(e,time) {
      const t = time+e.seed, up = sat(e.up ?? 0), out = !!(e.pull || e.away || e.s==='fall' || e.s==='flip');
      // Thrown out, then flat on his back until he remembers which way is down.
      const back = e.s==='flip' && !e.away && !e.pull ? ((e.p?.y ?? 2)>2.05 ? 2 : 1) : 0;
      const hit = e.flash, w = up>.5 && e.s==='tell' ? max(0,e.wind) : 0;
      const show = out ? 1 : ease(up), dig = out ? 0 : 1-ease(sat(up*2.2));
      const travel = dig && e.v.lengthSq()>.05 ? 1 : 0, dirt = out ? 0 : 1;
      p.mound.scale.set(1,1+.08*sin(t*17),1).multiplyScalar(max(.0001,dig*dirt));
      p.mound.rotation.y = .35*sin(t*6);
      for (let i=0;i<HUMPS;i++) {
        const h = p['hump'+i];
        h.scale.setScalar(max(.0001,dig*(travel ? .75+.3*sin(t*13-i*1.5) : .35)));
        h.position.z = .16*sin(t*6-i*.9);
      }
      p.fin.scale.setScalar(max(.0001,1.25*dig));
      p.fin.position.y = FLOOR+.25+.13*sin(t*7);
      p.fin.rotation.set(.32*sin(t*6),PI/2+.3*sin(t*3),.35+.12*sin(t*9));
      p.ring.scale.setScalar(max(.0001,out ? 0 : sat(up*2)));
      p.ring.scale.y *= 1+.5*sin(PI*sat(up*1.2));

      // Comes up like a cork, overshoots, settles with the belt at the rim.
      const pop = out ? 1 : show+.32*sin(PI*sat(up*1.35-.35))*(up<1 ? 1 : 0);
      const look = !w && !out ? 1 : 0, story = t%5.2;
      p.body.scale.setScalar(show>.02 ? 1 : .0001);
      p.body.position.set(back===1 ? .6 : 0,back===1 ? FLOOR+.72+.05*sin(t*12) : out ? .1 : FLOOR-1.75+2.05*pop+.05*sin(t*4)-.14*w,0);
      p.body.rotation.set(out ? .3*sin(t*21) : .05*sin(t*3.1),0,back===2 ? -t*11 : back===1 ? -PI/2+.12*sin(t*9) : out ? .18*sin(t*17) : -.34*w+.14*hit);
      const scan = look*sin(t*3.4)*(story<3.2 ? 1 : .15), sniff = look*max(0,sin(t*1.7))**2;
      p.head.rotation.set(.12*sin(t*5)*look,.85*scan+.3*(out ? sin(t*15) : 0),.05-.2*sniff-.25*hit+.16*w);
      // Pushes the glasses up, has a proper look, does not like it, puts them back.
      const wipe = look*sat(1-abs(story-4.1)/.7)**.4 || 0;
      p.goggles.position.set(-.62+.3*wipe,.29+.42*wipe+.03*hit,0);
      p.goggles.rotation.z = -.5*wipe+.05*sin(t*11)*Number(out);
      p.hat.position.y = .56+.34*hit+(out ? .16*abs(sin(t*13)) : 0)+.1*wipe;
      p.hat.rotation.z = .15*hit-.08*sin(t*3)-.2*wipe;
      p.flame.scale.set(1,1+.3*sin(t*19),1).multiplyScalar(out || up<.9 ? .0001 : 1);
      p.flame.rotation.z = .3*sin(t*7)+.6*scan;
      const alarm = max(out ? 1 : 0,w,hit);
      p.nose.scale.setScalar(1+.35*sniff+.4*alarm);
      p.nose.rotation.set(t*.6*Number(out),.4*sin(t*4.3)*look,.3*sin(t*3.7)*look);
      for (let i=0;i<FINGERS;i++) {
        const a = tau*(i+.5)/FINGERS, k = .5*sin(t*11+i*1.9)*(look*.6+.4)-.5*alarm;
        p['ray'+i].rotation.set(.1*sin(t*9+i),k*sin(a),-k*cos(a));
      }
      const blink = max(0,cos(t*2.1))**80;
      for (const s of sides) {
        p['eye'+s].scale.y = max(.1,(wipe ? 1.35 : .8)-blink-.6*hit);
        const right = s>0, wave = out ? sin(t*(back===1 ? 15 : 23)+s) : 0;
        const arm = p['arm'+s];
        if (right && !out) arm.rotation.set(-.3-.2*w,0,-1.1-1.15*w+.2*sin(t*4));
        else if (wipe && !out) arm.rotation.set(.35,0,-2.25*wipe);
        else arm.rotation.set(-s*(.5+(out ? .9 : .08*sin(t*4))),0,out ? -2.2+.9*wave : -.45-.5*w);
        p['paw'+s].rotation.z = -.3+.4*wave;
        p['leg'+s].rotation.set(0,0,out ? .9*sin(t*22+s*1.6) : 0);
      }
      // The spoon hangs over the shoulder with a load of floor in it, then comes round.
      p.tool.scale.setScalar(out ? .0001 : 1);
      p.tool.position.set(-.44+.2*w,.12+.42*w,.92);
      lag = -.22+1.35*w+.09*sin(t*4);
      p.tool.rotation.set(.12,0,-lag);
      p.load.scale.setScalar(w ? .55+.75*w+.05*sin(t*34) : .0001);
      paint.emissive.setRGB(hit*.75,hit*.7,hit*.8);
    },
    tick(dt) { p.tool.rotation.z = -sag(dt,lag); },
  };
}
