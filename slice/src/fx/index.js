import { impacts } from './impact.js';
import * as T from 'three';
import { BONE, RED, YOU } from '../core/config.js';
import { about } from '../actors/about.js';
import { V, sin, cos, PI, makeRandom } from '../core/math.js';
import { batches, burr } from './forms.js';
import { liquid } from './liquid.js';
import { contacts } from './contact.js';
import { flight } from './flight.js';

export function makeFx({ scene }) {
  const pools = batches(scene), { batch } = pools;
  const goo = liquid(batch);
  const pod = batch('thorn pods', 48, burr(), new T.MeshStandardMaterial({
    vertexColors: true, roughness: .52, emissive: RED, emissiveIntensity: .19,
  }));
  const seed = batch('chaff', 350, new T.IcosahedronGeometry(1), new T.MeshStandardMaterial({ roughness: .82 }));
  const shade = contacts(batch);
  const wind = flight(scene,seed);
  const blast = impacts(scene);
  const dir = V();
  const bits = Array.from({length: 300}, () => ({p: V(),v: V()}));
  let active = 0, rnd = makeRandom(66);

  function pop(origin, color, count, speed, size, wet = false, dy = 0) {
    const phase = rnd(2*PI);
    for (let i = 0; i < count && active < bits.length; i++) {
      const b = bits[active++], a = phase+i*2.4, v = speed*rnd(.32,1);
      b.p.copy(origin); b.p.y += dy;
      b.v.set(cos(a)*v,rnd(.26,1.12)*speed,sin(a)*v);
      b.age = 0; b.life = rnd(.46,.91); b.wet = wet;
      b.color = color; b.r = size*rnd(.44,1.2); b.angle = a;
    }
  }
  function on(e) {
    wind.on(e);
    blast.on(e);
    const p = e.p ?? e.foe?.p;
    switch (e.type) {
      case 'start': active = 0; rnd = makeRandom(66); break;
      case 'land':
        if (e.foe.kind === 'ram') {
          const first = active;
          pop(p, '#dfab91', 32, 10, .66, false, .32);
          for (let i = first; i < active; i++) {
            const b = bits[i], a = (i-first)*2*PI/32, speed = rnd(7,11);
            b.p.addScaledVector(dir.set(cos(a),0,sin(a)),2.15);
            b.v.copy(dir).multiplyScalar(speed).setY(rnd(2,6));
            if (i%3 === 0) b.color = '#996680';
          }
        }
        break;
      case 'hit': pop(p, YOU, 3, 6, .22, true); break;
      case 'lob': pop(p, YOU, 6, 5, .25, true); break;
      case 'drip': pop(p, YOU, 2, 4, .16, true); break;
      case 'splash':
        pop(p, YOU, Math.round(17+e.big*22), 7+e.big*7, .36+e.big*.23, true);
        break;
      case 'gone': {
        const k = about(e.foe.kind), big = k.size > 2;
        pop(p, k.color, big ? 22 : 9, big ? 11 : 7, big ? .48 : .32);
        if (e.by === 'acid' || e.by === 'goop') pop(p,YOU,5,7,.23,true);
        break;
      }
      case 'snip': pop(p, BONE, 14, 7, .28, false, 5); break;
      case 'boom':
        pop(p,'#b07156',21,16,.61);
        pop(p,BONE,22,12,.32);
        break;
      case 'swat': pop(p, '#d88a65', 8, 8, .28); break;
      case 'ouch': pop(p, '#cc8553', 14, 9, .38); break;
    }
  }
  function debris(dt) {
    for (let i = active-1; i >= 0; i--) {
      const b = bits[i];
      b.age += dt;
      if (b.age >= b.life) {
        bits[i] = bits[--active]; bits[active] = b;
        continue;
      }
      b.v.y -= (b.wet ? 30 : 21)*dt;
      b.p.addScaledVector(b.v,dt);
      const r = b.r * (1-(b.age/b.life)**3);
      if (b.p.y < .13) {
        b.p.y = .13;
        b.v.multiplyScalar(b.wet ? .42 : .6);
        b.v.y = b.wet ? 0 : Math.abs(b.v.y);
      }
      if (b.wet) {
        if (b.p.y <= .13) goo.drop(b.p,1.4*r,.4*r,1.4*r,b.color);
        else goo.drop(b.p,r,r*(1+b.v.length()*.065),r,b.color,dir.copy(b.v).normalize());
      } else {
        const a = b.age*10+b.angle;
        dir.set(cos(a),sin(a),cos(a*.7)).normalize();
        seed(b.p,r,r*1.64,r*.55,b.color,dir,a);
      }
    }
  }
  // Goop that has not come off yet, stars round the head, dust from the heels.
  function parting(home, t, dt) {
    for (const f of home) {
      const { p } = f.ghost, size = about(f.ghost.kind).size, wet = f.by === 'acid' || f.by === 'goop' || f.by === 'fall' || f.by === 'return';
      const top = p.y+(f.small ? 1.75-.75*f.ghost.daze : size*.62), gone = f.body.root.scale.x/f.body.full;
      if (wet) for (let i = 0; i < 5; i++) {
        const a = i*2.4+f.a, r = size*(.16+.1*sin(i*5)), slide = Math.min(1.6,f.age*(1.1+.5*sin(i*3)));
        dir.set(p.x+cos(a)*size*.3,top-slide*size*.55*(i ? 1 : .2),p.z+sin(a)*size*.3);
        goo.drop(dir,r*1.25*gone,r*(.55+slide*.5)*gone,r*1.25*gone,i%2 ? '#465c1c' : '#566f26');
      }
      if (f.ghost.daze > .05) for (let i = 0; i < 4; i++) {
        const a = i*PI/2+t*7;
        dir.set(p.x+cos(a)*size*.62,top+size*.42+.18*sin(a*2),p.z+sin(a)*size*.62);
        seed(dir,.2*f.ghost.daze,.2*f.ghost.daze,.2*f.ghost.daze,'#d8c9a8',null,t*9+i);
      }
      if (f.ghost.v.x && !f.flies && (f.dust = (f.dust ?? 0)-dt) < 0) {
        f.dust = .06;
        pop(dir.copy(p).setY(.4),'#7d6287',f.small ? 1 : 2,3,f.small ? .34 : .5);
      }
    }
  }
  function draw(w,dt,home = []) {
    pools.begin();
    shade(w);
    for (const s of w.throws) {
      const r = s.bomb ? 2.2 : 1.1;
      dir.set(sin(s.t*5),cos(s.t*5),.38).normalize();
      pod(s.p,r,r,r,null,dir,s.t*7);
    }
    goo.draw(w);
    parting(home,w.t,dt);
    wind.draw(w,dt);
    blast.draw(dt);
    debris(dt);
    pools.end();
  }
  return { on, draw };
}
