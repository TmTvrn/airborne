import * as T from 'three';
import { BONE, CAMERA, YOU } from '../core/config.js';
import { about } from '../actors/about.js';
import { V, UP, PI, sin, cos, clamp } from '../core/math.js';

// A short white snap, then a pressure front and detached, slowing splinters.
// One dynamic draw for all impacts, with the original lit debris outliving it.
export function impacts(scene) {
  const slots = Array.from({ length: 24 }, () => ({ p: V(), tint: new T.Color(), life: 0, age: 0 }));
  // At most two 48-segment rings and 20 pairs of diamonds per burst.
  const capacity = slots.length * 136;
  const geo = new T.BufferGeometry(), index = [];
  const xyz = new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage);
  const rgba = new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage);
  for (let i = 0; i < capacity*4; i += 4) index.push(i,i+1,i+2,i+2,i+3,i);
  geo.setIndex(index);
  geo.setAttribute('position',xyz);
  geo.setAttribute('color',rgba);
  const mesh = new T.Mesh(geo,new T.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, side:T.DoubleSide,
    forceSinglePass:true, fog:false, toneMapped:false,
  }));
  mesh.name = 'FX impacts';
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);

  const eye = V(...CAMERA.at), spot = V(), normal = V(), right = V(), up = V();
  const hot = new T.Color('#fffed8');
  let next = 0, count = 0;
  function fire(p,r,life,tint,rays,ground = false,offset = 0) {
    const b = slots[next++ % slots.length];
    b.p.copy(p);
    b.p.y += offset;
    b.r = r * clamp(eye.distanceTo(p)/60,1,1.42);
    b.life = life; b.age = 0; b.phase = next*2.4;
    b.tint.set(tint); b.rays = rays; b.ground = ground; b.flat = false;
    return b;
  }
  function on(e, w) {
    const p = e.p ?? e.foe?.p;
    switch (e.type) {
      case 'start':
        next = 0;
        for (const b of slots) b.life = 0;
        break;
      case 'boom': fire(p,9,.51,'#ff893c',20,true,1.1); break;
      case 'return':
        if (!e.burst) { fire(p,4.6,.3,BONE,14); break; }
        fire(p,17,.72,YOU,20,true,.7).flat = true; fire(p,11,.5,'#fff3c4',20,true,1.4);
        break;
      case 'feast': fire(w.nose.tip,7,.5,YOU,16); break;
      case 'checkpoint': fire(spot.set(4,.7,0),13,.95,BONE,0,true).flat = true; break;
      case 'lastBreath': fire(p,15,.7,'#ffd071',20,true,3); break;
      case 'hiccup': fire(p,7,.4,'#ffd071',18); break;
      case 'burp': fire(p,15,.6,YOU,16,true,-3); break;
      case 'unplug': if (e.blown) fire(p,7,.42,'#7ff0c0',18); break;
      case 'partGone': fire(e.part?.p ?? p,6.5,.42,about(e.foe?.kind).color,18); break;
      case 'bossDown': fire(p,19,.9,'#fff3c4',20,true).flat = true; fire(p,10,.5,about(e.foe?.kind).color,20); break;
      case 'phase': fire(p,12,.6,about(e.foe?.kind).color,20); break;
      case 'passenger': if (e.foe) fire(p,4.2,.26,about(e.kind).color,12); break;
      case 'splash': fire(p,e.r ?? 3+4.2*e.big,.39,YOU,16,true,.55); break;
      case 'gone': {
        const k = about(e.foe.kind);
        fire(p,2.4+1.28*k.size,.37,k.color,k.small ? 10 : 16);
        break;
      }
      case 'hit': {
        if (e.by === 'snipe') break; // The beam draws its own contact.
        const size = about(e.foe.kind).size;
        const b = fire(p,1.3+.7*size,.15,e.by === 'bomb' ? '#ffb277' : YOU,6);
        b.p.addScaledVector(normal.subVectors(eye,p).normalize(),size*1.2);
        break;
      }
      case 'snip': fire(p,3.3,.24,BONE,8,false,5); break;
      case 'swat': fire(p,3.5,.28,YOU,9); break;
    }
  }
  function point(b,x,y,color,a) {
    xyz.setXYZ(count,b.p.x+x*right.x+y*up.x,b.p.y+x*right.y+y*up.y,b.p.z+x*right.z+y*up.z);
    rgba.setXYZW(count++,color.r,color.g,color.b,a);
  }
  function wave(b,r,width,alpha) {
    // Torn by hand, and a new one for every picture of the puppets: a perfect circle belongs to a machine.
    const cut = Math.floor(b.age*12)*5+b.phase, turn = PI/24;
    const edge = (i) => r*(1+.022*sin(i*turn*7+cut)+.012*sin(i*turn*17+cut*2)), thick = (i) => width*Math.max(.03,.34+.3*sin(i*turn*5+cut*3)+.12*sin(i*turn*13+cut));
    for (let i = 0; i < 48; i++) {
      const j = (i+1)%48, a = PI*i/24, c = PI*j/24, out = edge(i), next = edge(j), inner = out-thick(i), after = next-thick(j);
      point(b,cos(a)*inner,sin(a)*inner,b.tint,alpha*.12);
      point(b,cos(a)*out,sin(a)*out,hot,alpha);
      point(b,cos(c)*next,sin(c)*next,hot,alpha);
      point(b,cos(c)*after,sin(c)*after,b.tint,alpha*.12);
    }
  }
  function shard(b,x,y,r,len,w,c,a) {
    point(b,x*(r-len),y*(r-len),c,a*.22);
    point(b,x*r-y*w,y*r+x*w,c,a);
    point(b,x*(r+len*.6),y*(r+len*.6),hot,a);
    point(b,x*r+y*w,y*r-x*w,c,a);
  }
  function draw(dt) {
    count = 0;
    for (const b of slots) {
      if (b.age >= b.life) continue;
      const t = b.age/b.life, fade = 1-t, travel = 1-fade**3;
      b.age += dt;
      normal.subVectors(eye,b.p).normalize();
      right.crossVectors(UP,normal).normalize();
      up.crossVectors(normal,right);
      const r = b.r, flash = b.rays > 6 ? Math.max(0,1-3*t) : 0; // a small blow keeps its middle free, there is somebody in it
      if (b.rays > 6 && !b.flat) wave(b,r*(.31+.61*travel),r*.28*fade,.92*fade);
      for (let i = 0; i < b.rays; i++) {
        const a = b.phase+i*2*PI/b.rays+.09*sin(i*7);
        const x = cos(a), y = sin(a);
        const reach = r*(.91+.28*cos(11*i+b.phase));
        if (flash > 0) shard(b,x,y,r*.12*flash,reach*.72*flash,r*.22*flash,hot,flash);
        shard(b,x,y,reach*(.38+.87*travel),reach*.48*fade,r*.081*fade,
          i%3 ? b.tint : hot,1-t*t);
      }
      if (b.ground) {
        right.set(1,0,0); up.set(0,0,1);
        wave(b,r*(.39+.91*travel),r*.36*fade,fade);
      }
    }
    mesh.visible = count > 0;
    geo.setDrawRange(0,count*1.5);
    if (!count) return;
    for (const attr of [xyz,rgba]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,count*attr.itemSize);
      attr.needsUpdate = true;
    }
  }
  return { on, draw, fire };
}
