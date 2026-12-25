// The muzzle and its contents follow simulation time, the rest acts on twos.
import * as T from 'three';
import { atan2, clamp, exp, sin } from '../core/math.js';
import { makeCloth } from './cloth.js';
import { workshop } from './pieces.js';
import { makeBellows } from './bellows.js';
import { costume } from './costume.js';
import { face } from './face.js';

export function makeHero() {
  const root = new T.Group(), tools = workshop(makeCloth());
  root.name = 'Intruder';
  const {body,tail,layers} = costume(root,tools);
  const {head,lids,ears,crests,pupils,jaw} = face(root,tools);
  const nose = makeBellows(root);
  let wag = 0, speed = 0, lastTime = -1, burp = 0;
  return {
    root,
    pose(w,t) {
      const n = w.nose, sting = w.hurt, sleepy = w.rest>0 || w.state==='won';
      const breathing = sin(t*2.2), lean = atan2(n.aim.z,n.aim.x);
      const gulp = n.gulps.reduce((v,g)=>Math.max(v,clamp(1-g.u)),0);
      const effort = n.charge + n.suck*.65;
      const blink = Math.max(0,1-Math.abs(t%4.33-3.8)*7);
      body.scale.set(1.14,1+.012*breathing+.025*gulp,.995+.015*gulp);
      body.position.x=-.23*n.kick;
      head.position.set(n.base.x-2.54,6.51+.12*breathing+.22*n.aim.y-.31*sting,0);
      head.rotation.set(-.16*sting,-lean*.52,n.aim.y*.34 + .09*n.kick + .12*burp - (sleepy?.15:0));
      jaw.rotation.z = -.11-.22*gulp-.21*burp+.17*effort;
      for(let i=0;i<2;i++) {
        const s = i*2-1;
        lids[i].rotation.z = -.05-1.17*Math.max(blink,sting,sleepy?.81:.3*effort);
        pupils[i].rotation.set(0,-lean*.36,n.aim.y*.4);
        ears[i].rotation.set(-s*(.17+.09*sin(t*3+i)+.53*sting+.22*effort),-.13*s, -.18-.15*effort+.22*gulp);
      }
      for(let i=0;i<3;i++) crests[i].rotation.z = -.13+.14*sin(t*2+i)+.41*sting+.18*effort;
      for(let i=0;i<layers.length;i++) layers[i].rotation.z = -.028*sin(t*2.2-i*.54)-.056*gulp;
      tail.rotation.x=.39*sin(t*2.22);
      nose(n,w.t);
    },
    tick(dt,w) {
      if(lastTime>w.t) { wag=0; speed=0; burp=0; }
      lastTime=w.t;
      const swallow = w.nose.gulps.some(g=>g.u<.11);
      burp = swallow ? 1 : burp*exp(-dt*7);
      const h = Math.min(dt,.04);
      speed += h*(115*(.51*w.nose.kick+.69*burp-wag)-12*speed);
      wag+=h*speed;
      for(const ear of ears) ear.rotation.z-=.4*wag;
      for(const crest of crests) crest.rotation.z+=.65*wag;
    },
  };
}
