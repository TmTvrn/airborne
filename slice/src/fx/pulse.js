import { CAMERA, RED, YOU } from '../core/config.js';
import { V, UP, PI, cos, sin } from '../core/math.js';

// Share the wind vertex buffer. One shot at a time as recovery outlasts the flash.
export function pulse(vertex, color) {
  const from = V(), end = V(), camera = V(...CAMERA.at);
  const axis = V(), side = V(), lift = V(), center = V(), radial = V(), point = V();
  const core = '#fffcc0', life = .22;
  let tint = YOU, puff = 1, power = 0, age = life, hit = false, far = false;
  function on(e) {
    if (e.type === 'start') { age = life; puff = 1; }
    if (e.type === 'lob' || e.type === 'spray' || e.type === 'snipe') {
      puff = 0;
      power = e.type === 'spray' ? .26 : e.type === 'lob' ? .5+.5*e.big : 1;
    }
    if (e.type !== 'snipe' && e.type !== 'glare') return;
    tint = e.type === 'snipe' ? YOU : RED;
    from.copy(e.from);
    end.copy(e.p);
    hit = !!e.foe;
    far = e.far;
    age = 0;
  }
  function frame(direction, origin) {
    axis.copy(direction).normalize();
    side.subVectors(camera,origin).cross(axis);
    if (side.lengthSq() < .0001) side.crossVectors(UP,axis);
    side.normalize();
    lift.crossVectors(axis,side);
  }
  function emit(origin, r, alpha) {
    point.copy(origin).addScaledVector(radial,r);
    vertex(point.x,point.y,point.z,alpha);
  }
  function arc(origin, start, span, radius, width, alpha, steps) {
    for (let i = 0; i < steps; i++) {
      for (let j = 0; j < 2; j++) {
        const angle = start + span*(i+j)/steps;
        radial.copy(side).multiplyScalar(cos(angle)).addScaledVector(lift,sin(angle));
        emit(origin,radius+(j ? width : 0),alpha);
        emit(origin,radius+(j ? 0 : width),alpha);
      }
    }
  }
  function beam(width, alpha) {
    radial.copy(side);
    emit(from,-width,alpha);
    emit(from,width,alpha);
    emit(end,width*2,alpha);
    emit(end,-width*2,alpha);
  }
  // Short pressure jets flare out from the moving lip, even when the
  // bellows recoils away from the released projectile.
  function muzzle(n,t,dt) {
    if (puff >= 1) return;
    frame(n.aim,n.tip);
    const fade = 1-puff;
    const r = 1.05 + power*puff;
    center.copy(n.tip).addScaledVector(axis,.36+power*puff*2);
    color.set(YOU);
    arc(center,0,2*PI,r,.32*fade,fade*.9,24);
    for (let i=0;i<8;i++) {
      const a = i*PI/4 + t*4;
      radial.copy(side).multiplyScalar(cos(a)).addScaledVector(lift,sin(a));
      const tip = r + (.9+.36*cos(i*13))*power;
      color.set(core);
      emit(center,r-.32,fade);
      emit(center,r+.2,fade);
      center.addScaledVector(axis,power*(2.6+sin(i*9))*fade);
      color.set(YOU);
      emit(center,tip,.05);
      emit(center,tip-.09,fade*.5);
      center.copy(n.tip).addScaledVector(axis,.36+power*puff*2);
    }
    puff += dt/(.06+.11*power);
  }
  function draw(n,t,dt) {
    muzzle(n,t,dt);
    const f = n.focus;
    if (f > 0) {
      frame(n.aim,n.tip);
      center.copy(n.tip).addScaledVector(axis,1.15);
      const r = 2.45-f+.08*sin(t*17);
      for (let i = 0; i < 3; i++) {
        const a = i*2*PI/3 + t*5;
        color.set(YOU);
        arc(center,a,1.56,r,.12+.14*f,f,10);
        color.set(core);
        arc(center,a+1.38,.18,r-.12,.42,f,2);
      }
      if (f >= 1) arc(center,0,2*PI,r-.32,.1,.9,32);
    }
    if (age >= life) return;
    const u = age/life, fade = 1-u*u;
    age += dt;
    frame(point.subVectors(end,from),from);
    color.set(tint);
    // A short train of broken pressure rings races along the bolt.
    for (let i=0;i<3;i++) {
      const progress = u*1.48 + i*.22;
      if (progress >= 1) continue;
      center.lerpVectors(from,end,progress);
      for (let j=0;j<3;j++) {
        arc(center,2.1*j+u*5+i,1.38,1.4+progress*1.6,.18*fade,.8*fade,7);
      }
    }
    beam(1.06*fade,.16*fade);
    beam(.68*fade,.28*fade);
    beam(.33*fade,.96*fade);
    arc(from,0,2*PI,1.25+2.5*u,.24*fade,fade,28);
    color.set(core);
    beam(.15*fade,fade);
    if (hit) {
      const r = (far ? 6 : 3.8)*(1-(1-u)**3);
      arc(end,0,2*PI,1+r,.54*fade,fade,32);
      color.set(tint);
      for (let i = 0; i < 9; i++) {
        arc(end,i*2*PI/9,.08,1.8+r,(i%2 ? 2 : 3.6)*fade,fade,1);
      }
    }
  }
  return { on, draw };
}
