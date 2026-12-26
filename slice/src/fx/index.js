import { impacts } from './impact.js';
import * as T from 'three';
import { BONE, RED, YOU } from '../core/config.js';
import { about } from '../actors/about.js';
import { V, sin, cos, PI, makeRandom } from '../core/math.js';
import { FALL } from './fall.js';
import { batches, burr, clod, furniture, net, scrap, tuft } from './forms.js';
import { liquid } from './liquid.js';
import { contacts } from './contact.js';
import { overture } from './overture.js';
import { flight } from './flight.js';
import { makeMarks } from './marks.js';
import { makeTreat } from './treat.js';
import { makeNotes } from './notes.js';
import { makeJoys } from './joys.js';
import { makeMoments } from './moments.js';
import { makeDoors } from './doors/index.js';
import { skin } from '../skin/index.js';
import { DARKNESS } from './forms.js';

const DOWN = V(0,-1,0), SOIL = '#64405c';
// Colors that are always the same stuff. Dust and smoke are cotton wool, ground and wood break into crumbs, all the rest is scraps of leaf and cloth.
const WOOL = new Set(['#dfab91','#996680','#ead9cf','#7d6287','#4a3f55']), CRUMBS = new Set([SOIL,'#8a6a86','#8a5a3a','#b07156','#d88a65']);

function cotton() { const { map, normalMap } = skin('wool'), mat = new T.MeshStandardMaterial({ map, normalMap, roughness: 1, color: '#fffafa', emissive: '#6f5f6c', emissiveIntensity: .35 }); mat.normalScale.setScalar(.9); return mat; }

export function makeFx({ scene }) {
  const pools = batches(scene), { batch } = pools;
  const goo = liquid(batch);
  const pod = batch('thorn pods', 48, burr(), new T.MeshStandardMaterial({
    vertexColors: true, roughness: .52, emissive: RED, emissiveIntensity: .19,
  }), true);
  // Flying things that do not wear thorns: a woven net and a spoonful of ground. The red parts still say what they do.
  const handmade = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, emissive: RED, emissiveIntensity: .1, side: T.DoubleSide });
  const nets = batch('thrown nets', 12, net(), handmade, true), clods = batch('thrown clods', 12, clod(), handmade, true);
  const overboard = ['chair','kettle','clock'].map((what) => batch('thrown '+what,8,furniture(what),handmade,true));
  const seed = batch('chaff', 350, scrap(), new T.MeshStandardMaterial({ roughness: .82, side: T.DoubleSide }));
  const wool = batch('wool', 220, tuft(), cotton()), crumb = batch('crumbs', 160, new T.IcosahedronGeometry(1), new T.MeshStandardMaterial({ roughness: .9, flatShading: true }));
  const shade = contacts(batch);
  const wind = flight(scene,seed);
  const blast = impacts(scene), marks = makeMarks(scene), treat = makeTreat(batch,seed,goo), notes = makeNotes(batch);
  const dir = V();
  const bits = Array.from({length: 300}, () => ({p: V(),v: V()}));
  const pieces = Object.assign(new WeakMap(),{ next: 0 }); // which of them a throw turned out to be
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
  // Everything heavy that hits the ground pushes the dust outwards in a ring.
  function thud(p, reach, count, speed) {
    const first = active;
    pop(p, '#dfab91', count, speed, .66, false, .32);
    for (let i = first; i < active; i++) {
      const b = bits[i], a = (i-first)*2*PI/count;
      b.p.addScaledVector(dir.set(cos(a),0,sin(a)),reach);
      b.v.copy(dir).multiplyScalar(speed*rnd(.7,1.1)).setY(rnd(2,6));
      if (i%3 === 0) b.color = '#996680';
    }
  }
  // A blow beats dust out of the felt and tears off a few leaves. Acid drops land all the time, so it is rationed.
  const dusted = new WeakMap();
  function beaten(foe, t) {
    if (!foe?.p || t-(dusted.get(foe) ?? -1) < .16) return;
    dusted.set(foe,t);
    const { size, color } = about(foe.kind), wide = Math.min(size,3), from = active;
    pop(foe.p,'#ead9cf',2+Math.round(wide),3.5,.2+.07*wide,false,wide*.3);
    for (let i = from; i < active; i++) { bits[i].v.x -= 4; bits[i].life *= .7; } // towards you, where it can be seen
    pop(foe.p,color,1+Math.round(wide*1.4),8,.2+.07*wide,false,wide*.4);
  }
  // Whatever shakes the thicket beside you costs it a few petals. They fly the way the push went.
  const CORNER = [V(14.5,2.6,17),V(17,2.4,20),V(21,2.6,24),V(-2,2,-24)];
  function shaken(nose, amount) {
    for (const at of CORNER) {
      const from = active;
      pop(at,rnd() < .5 ? '#c583ac' : '#8f5a96',Math.round(3+5*amount),4,.3);
      dir.subVectors(at,nose).setY(0).normalize();
      for (let i = from; i < active; i++) { bits[i].v.addScaledVector(dir,9*amount); bits[i].life += .5; }
    }
  }
  function on(e, w) {
    wind.on(e);
    blast.on(e, w);
    treat.on(e, w);
    opening.on(e);
    notes.on(e, w); joys.on(e, w); moments.on(e, w); doors.on(e, w);
    const p = e.p ?? e.foe?.p;
    switch (e.type) {
      case 'start': active = 0; marks.clear(); rnd = makeRandom(66); break;
      case 'land':
        if (e.foe.kind === 'ram') thud(p, 2.15, 32, 10);
        break;
      case 'hit': pop(p, YOU, 3, 6, .22, true); beaten(e.foe, w.t); break;
      case 'lob': pop(p, YOU, 6, 5, .25, true); if (e.riders) shaken(p,1); break;
      case 'snipe': shaken(w.nose.tip,.35); break;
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
      case 'stomp': thud(p, 3, 36, 14); break;
      case 'strip': pop(p, '#efe6c8', 16, 9, .42, false, 4); pop(p, '#8fae4a', 8, 6, .26, false, 3); break;
      case 'shed': pop(p, YOU, 7, 6, .22, true, 4); break;
      case 'ward': pop(p, BONE, e.on ? 5 : 14, e.on ? 3 : 8, .24, false, about(e.foe.kind).size*.5); break;
      case 'digup': case 'digdown': pop(p, SOIL, 18, 9, .46); pop(p, '#8a6a86', 8, 6, .3); break;
      case 'flip': pop(p, SOIL, 26, 14, .5); pop(p, YOU, 6, 9, .24, true); break;
      case 'plug': pop(p, '#7ff0c0', 8, 6, .2); break;
      case 'unplug': pop(p, e.blown ? '#7ff0c0' : '#d8c9a8', e.blown ? 26 : 8, e.blown ? 15 : 5, .24); if (e.blown) { pop(p, YOU, 14, 13, .34, true); shaken(w.nose.tip,1); } break;
      case 'silence': pop(p, BONE, 12, 7, .26, false, 3); break;
      case 'passenger': pop(p, BONE, 9, 8, .26); break;
      case 'spill': pop(p, YOU, 14, 9, .34, true); break;
      case 'swat': pop(p, '#d88a65', 8, 8, .28); break;
      case 'partGone': // cloth, splinters and stuffing: a boss is made of everything they had
        pop(e.part?.p ?? p,'#f3e4c4',16,13,.5); pop(e.part?.p ?? p,about(e.foe?.kind).color,12,10,.42); pop(e.part?.p ?? p,'#8a5a3a',12,12,.4);
        break;
      case 'phase': pop(p,'#f3e4c4',24,15,.5,false,3); pop(p,'#8a5a3a',14,13,.5,false,3); break;
      case 'choke': pop(p, '#e0a02a', 34, 17, .55, true, 1); pop(p, BONE, 12, 10, .3); break;
      case 'misfire': pop(p, '#ff9a4a', 20, 16, .4); pop(p, BONE, 10, 10, .3); break;
      case 'deflate': pop(p, '#ffc7d9', 18, 14, .32); pop(p, '#fff0a8', 18, 12, .32); break;
      case 'stagger': thud(p, 3, 30, 12); break;
      case 'tangle': pop(p, '#f3e4c4', 18, 12, .45); pop(p, about(e.foe?.kind).color, 10, 10, .4); break;
      case 'foot': thud(p, 2, 14, 7); break;
      case 'overboard': pop(p, '#8a5a3a', 14, 10, .45); break;
      case 'lastBreath': thud(p, 5, 44, 12); pop(p,'#8a5a3a',26,18,.5,false,4); pop(p,'#f3e4c4',18,14,.4,false,6); break;
      case 'hiccup': pop(p,'#ffd071',20,15,.42,true); pop(p,BONE,10,12,.3); break;
      case 'checkpoint': // the way back is safe from here on: a wreath of petals goes up around you
        for (let i = 0; i < 5; i++) pop(dir.set(7+3*sin(i*2.5),.4,-7+3.5*i),i%2 ? '#ffb3d1' : BONE,14,15,.42);
        break;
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
        if (b.p.y <= .13) goo.flat(b.p,1.5*r,.5*r,1.4*r,b.color,null,b.angle);
        else goo.fly(b.p,r*.9,r*(.8+b.v.length()*.05),r*.9,b.color,dir.copy(b.v).normalize(),b.angle);
      } else if (WOOL.has(b.color)) {
        // A tuft swells while it slows down and is gone before it lies.
        const u = b.age/b.life, s = b.r*(.7+1.5*Math.sqrt(u))*(1-u**4); b.v.multiplyScalar(1-Math.min(.5,2.6*dt));
        wool(b.p,s,s*.82,s,b.color,null,b.angle+Math.round(b.age*8));
      } else if (CRUMBS.has(b.color)) crumb(b.p,r,r*1.3,r*.8,b.color,dir.set(cos(b.angle),1,sin(b.angle)).normalize(),b.age*12);
      else {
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
        goo.fly(dir,r*gone,r*(.5+slide*.45)*gone,r*gone,i%2 ? '#465c1c' : '#566f26',DOWN,a);
      }
      if (f.ghost.daze > .05) for (let i = 0; i < 4; i++) {
        const a = i*PI/2+t*7;
        dir.set(p.x+cos(a)*size*.62,top+size*.42+.18*sin(a*2),p.z+sin(a)*size*.62);
        seed(dir,.2*f.ghost.daze,.2*f.ghost.daze,.2*f.ghost.daze,'#d8c9a8',null,t*9+i);
      }
      // Shaken off like a wet dog, or still smoking.
      if (f.shake > .3 && (f.spray = (f.spray ?? 0)-dt) < 0) { f.spray = .035; pop(dir.copy(p).setY(p.y+size*.4),YOU,f.small ? 2 : 4,f.small ? 9 : 12,f.small ? .2 : .32,true); }
      if (f.soot && (f.puff = (f.puff ?? 0)-dt) < 0) { f.puff = .11; const from = active; pop(dir.copy(p).setY(p.y+size*.8),'#4a3f55',1,2,.3+.12*size); if (active > from) bits[from].v.set(0,9,0); }
      if (f.ghost.v.x && !f.flies && (f.dust = (f.dust ?? 0)-dt) < 0) {
        f.dust = .06;
        pop(dir.copy(p).setY(.4),'#7d6287',f.small ? 1 : 2,3,f.small ? .34 : .5);
      }
    }
  }
  // Who is under a tune wears slow petals. One hit scatters them.
  function shielded(e, t) {
    const size = about(e.kind).size;
    for (let i = 0; i < 6; i++) {
      const a = i*PI/3+t*1.6, bob = sin(t*3+i*2)*.12*size;
      dir.set(e.p.x+cos(a)*size*.8,e.p.y+size*(e.p.y > 4 ? 0 : .42)+bob,e.p.z+sin(a)*size*.8);
      seed(dir,.1+.04*size,.3+.1*size,.05,BONE,null,a);
    }
  }
  // The other you breathes in. Whatever is loose goes the wrong way. With the last breath everything does.
  function breathing(e, t) {
    const nose = e.parts?.find((x) => x.id === 'nose'), deep = e.final ? 1 : 0;
    if (!nose) return;
    for (let i = 0; i < 26+44*deep; i++) {
      const u = (i*.618+t*1.5)%1, a = i*i*1.7+u*3, r = (7+7*deep)*(1-u)**1.4+.3, s = (.32+.16*deep)*e.inhale*sin(PI*u);
      dir.set(nose.p.x-(7+11*deep)*(1-u)**1.5-.8,nose.p.y+cos(a)*r*.6,nose.p.z+sin(a)*r);
      seed(dir,s*.5,s*1.6,s*.4,i%3 ? BONE : '#ecae91',null,a);
    }
  }
  // What a gust picks up from the floor, always in the direction it blows.
  let swept = 0;
  function sweep(z, dt) {
    if ((swept -= dt) > 0) return;
    swept = .05;
    const from = active;
    pop(dir.set(rnd(10,52),.3,-Math.sign(z)*rnd(4,34)),rnd() < .4 ? '#d9b7e8' : '#8a5f9c',1,3,.3);
    if (active > from) bits[from].v.set(rnd(-3,1),rnd(3,7),z*rnd(2,3.4));
  }
  // Under ground all that shows is what it pushes up.
  function furrow(e, dt) {
    e.crumbs = (e.crumbs ?? 0)-dt;
    if (e.crumbs > 0) return;
    e.crumbs = .09;
    pop(dir.copy(e.p).setY(.3),SOIL,2,4,.34);
  }
  function wreckage(wrecks, dt) {
    for (const { ghost } of wrecks) for (const [at,what] of FALL[ghost.kind] ?? []) {
      if (ghost.down < at || ghost.down-dt >= at) continue;
      dir.copy(ghost.p).setY(.4);
      if (what === 'thud') { thud(dir,5,44,17); pop(dir,'#8a5a3a',26,17,.6,false,2); }
      else if (what === 'dust') thud(dir,3.5,24,10);
      else if (what === 'rip') { pop(ghost.p,'#f3e4c4',22,13,.5,false,6); pop(ghost.p,about(ghost.kind).color,14,12,.45,false,6); }
      else for (const c of ['#ffc7d9','#fff0a8','#bfe6ff','#ffffff']) pop(dir,c,12,16,.3,false,5);
    }
  }
  function draw(w,dt,home = [],wrecks = []) {
    pools.begin(); DARKNESS.value = w.rules?.dark ?? 0;
    shade(w);
    for (const s of w.throws) {
      if (s.net) {
        // Opens on the way and spins flat towards the nose. Fewer knots hold after every hit.
        const open = .45+.55*Math.min(1,s.t*2.5);
        nets(s.p,(s.r ?? 2.4)*open,(s.r ?? 2.4)*open,(s.r ?? 2.4)*open,null,dir.set(1,.35,.12*sin(s.t*4)).normalize(),s.t*6);
        continue;
      }
      if (s.dirt) {
        const r = (s.r ?? 1.9)*.85;
        clods(s.p,r,r,r,null,dir.set(sin(s.t*3),cos(s.t*3),.3).normalize(),s.t*5);
        if (dt && rnd() < .5) pop(s.p,SOIL,1,2,.3);
        continue;
      }
      // The ship shoots pods as long as it has any. After that it is whatever is nearest.
      if (s.kind === 'airship' && !s.bomb && (s.by?.phase ?? 1) >= 3) {
        const r = (s.r ?? 1.6)*.95;
        if (!pieces.has(s)) pieces.set(s,pieces.next++ % 3);
        overboard[pieces.get(s)](s.p,r,r,r,null,dir.set(sin(s.t*3.1),cos(s.t*3.1),.3).normalize(),s.t*4);
        continue;
      }
      if (s.goop) { treat.stolen(s,w.t); continue; }
      if (s.rider) treat.rider(s,w.t);
      const r = s.bomb ? 2.2 : 1.1;
      dir.set(sin(s.t*5),cos(s.t*5),.38).normalize();
      pod(s.p,r,r,r,null,dir,s.t*7);
    }
    for (const e of w.foes) {
      if (e.t < 0 || e.dead) continue;
      if (e.ward) shielded(e,w.t);
      if (e.s === 'under' && !e.pull) furrow(e,dt);
      if (e.inhale > .1) breathing(e,w.t);
    }
    if (w.wind.z) sweep(w.wind.z,dt);
    goo.draw(w);
    parting(home,w.t,dt);
    wreckage(wrecks,dt);
    wind.draw(w,dt);
    blast.draw(dt);
    marks.draw(w,dt);
    treat.draw(w,dt);
    opening.draw(w,dt);
    notes.draw(w,dt); joys.draw(w,dt); moments.draw(w,dt); doors.draw(w,dt);
    debris(dt);
    pools.end();
  }
  const opening = overture(scene,{ thud, pop }), joys = makeJoys({ seed, pop, fire: blast.fire }), moments = makeMoments({ seed, pop, thud, fire: blast.fire }), doors = makeDoors({ scene, batch, seed, wool, fly: goo.fly, pop, thud, fire: blast.fire });
  return { on, draw, get light() { return treat.light * opening.light * moments.light; } };
}
