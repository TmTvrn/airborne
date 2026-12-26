import { makeOmens } from './omens.js';
import { pulse } from './pulse.js';
import * as T from 'three';
import { AMBER, RED, FAR, MOST, BONE } from '../core/config.js';
import { V, UP, PI, sin, cos, clamp } from '../core/math.js';

// A single translucent batch for the lane rails, countdown and the curved threads of air.
// All vertices are in world space. No sorting of individual transparent sprites.
export function flight(scene, seed) {
  const capacity = MOST * 90 + 576;
  const geo = new T.BufferGeometry(), indices = [];
  const pos = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(T.DynamicDrawUsage);
  const rgba = new T.BufferAttribute(new Float32Array(capacity * 16), 4).setUsage(T.DynamicDrawUsage);
  for (let i = 0; i < capacity*4; i += 4) indices.push(i,i+1,i+2, i+2,i+3,i);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', rgba);
  geo.setIndex(indices);
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
  }));
  mesh.name = 'FX wind and warnings';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  let count = 0;
  const color = new T.Color();
  function vertex(x,y,z,a) {
    if (count >= capacity*4) return;
    pos.setXYZ(count,x,y,z);
    rgba.setXYZW(count++,color.r,color.g,color.b,a);
  }
  const laneY = .57;
  /** `half` is how wide it is to either side: a glider needs little, the whole kite needs a road. */
  function lane(e, t, half = 1.24) {
    const dx = cos(e.a), dz = sin(e.a), warn = e.s === 'warn';
    const end = warn ? FAR : Math.min(FAR,e.d);
    if (end <= 4 || e.t < 0) return;
    function point(d,z,a) { vertex(dx*d-dz*z,laneY,dz*d+dx*z,a); }
    color.set(warn ? AMBER : RED);
    // Fixed edges until release, then erase the part the glider has passed.
    for (const side of [-1,1]) {
      point(4,side*half,.78); point(end,side*half,.78);
      point(end,side*(half-.18),.62); point(4,side*(half-.18),.62);
    }
    const start = warn ? end - (end-4)*clamp(e.wind) : 4;
    const inner = half-.18, tip = half-.33, long = tip*.96;
    point(start,-inner,.22); point(start,inner,.22);
    point(end,inner,.3); point(end,-inner,.3);
    for (let d = 4 + 6*(1-(t*1.55)%1); d < end-long-.58; d += 6) {
      for (const side of [-1,1]) {
        color.set(warn ? 0xffdc86 : 0xffa291);
        point(d,0,1); point(d+long,side*tip,.92);
        color.set(warn ? AMBER : RED);
        point(d+long+.58,side*tip,.92); point(d+.58,0,1);
      }
    }
  }
  const axis = V(), side = V(), lift = V(), p = V(), tangent = V();
  function vacuum(n,t) {
    axis.copy(n.aim).normalize();
    side.crossVectors(axis,UP).normalize();
    lift.crossVectors(side,axis);
    // Accelerating spiral follows the moving nose even when the player flicks the aim.
    function path(i, u, out) {
      const a = i*2.4 + u*2.1 - t*1.3, r = (1.48+u*(4+i%6))*n.suck;
      return out.copy(n.tip).addScaledVector(axis, .42+u*15)
        .addScaledVector(side, cos(a)*r).addScaledVector(lift,sin(a)*r);
    }
    color.set(BONE);
    for (let i = 0; i < 22; i++) {
      const phase = (i*.618 + t*(1.27+.17*(i%4)))%1, u = 1-phase*phase;
      const fade = sin(PI*phase)*n.suck;
      path(i,u,p);
      path(i,u-.01,tangent).sub(p).normalize();
      const b = (.17+.12*(i%3))*fade;
      seed(p,b,b*2.9,b*.67,i%3 ? BONE : '#ecae91',tangent,i+t*5);
      if (i >= 10) continue;
      for (let k = 0; k < 12; k++) {
        for (const j of [k,k+1]) {
          const s = j/12, a = sin(PI*s)*fade;
          path(i,u + (1-u)*s*.9,p);
          const h = .16*a*(j === k ? 1 : -1);
          vertex(p.x,p.y-h,p.z,a*.57);
          vertex(p.x,p.y+h,p.z,a*.57);
        }
      }
    }
  }
  const shot = pulse(vertex,color), omens = makeOmens(vertex,color);
  function draw(w,dt) {
    count = 0;
    for (const e of w.foes) if (e.kind === 'glider') lane(e,w.t);
    // The whole dragon comes down this one. Same signs, a road instead of a path.
    for (const l of w.lanes ?? []) lane(l,w.t,3);
    omens.draw(w);
    if (w.nose.suck) vacuum(w.nose,w.t);
    shot.draw(w.nose,w.t,dt);
    mesh.visible = count > 0;
    geo.setDrawRange(0, count/4*6);
    if (!count) return;
    for (const attr of [pos,rgba]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,count*attr.itemSize);
      attr.needsUpdate = true;
    }
  }
  return { draw, on: shot.on };
}
