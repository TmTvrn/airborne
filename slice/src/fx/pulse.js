import { CAMERA, YOU } from '../core/config.js';
import { V, UP, PI, cos, sin } from '../core/math.js';

// Share the wind vertex buffer. One shot at a time as recovery outlasts the flash.
export function pulse(vertex, color) {
  const from = V(), end = V(), camera = V(...CAMERA.at);
  const axis = V(), side = V(), lift = V(), center = V(), radial = V(), point = V();
  const core = '#fffcc0', life = .22;
  let age = life, hit = false, far = false;
  function on(e) {
    if (e.type === 'start') age = life;
    if (e.type !== 'snipe') return;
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
  function draw(n,t,dt) {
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
    color.set(YOU);
    beam(.68*fade,.28*fade);
    beam(.33*fade,.96*fade);
    arc(from,0,2*PI,1.25+2.5*u,.24*fade,fade,28);
    color.set(core);
    beam(.15*fade,fade);
    if (hit) {
      const r = (far ? 6 : 3.8)*(1-(1-u)**3);
      arc(end,0,2*PI,1+r,.54*fade,fade,32);
      color.set(YOU);
      for (let i = 0; i < 9; i++) {
        arc(end,i*2*PI/9,.08,1.8+r,(i%2 ? 2 : 3.6)*fade,fade,1);
      }
    }
  }
  return { on, draw };
}
