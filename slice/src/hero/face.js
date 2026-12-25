import * as T from 'three';
import { V, UP, PI, sin, cos } from '../core/math.js';
import { LEAF, EAR, HIDE, PETAL, PLAIN } from './cloth.js';
import { suede, honey, clay, umber, bone } from './pieces.js';

export function face(root,{joint}) {
  const face=joint(root), head=face.group;
  const ears=[], lids=[], crests=[], pupils=[];
  face.oval(V(-.48,-.1,0),[3.15,2.98,3.21],suede,HIDE,UP,30);
  face.oval(V(1,-.26,0),[2.05,2.4,2.75],suede,HIDE,UP,24);
  face.oval(V(2.26,-1.5,0),[.7,.95,2.01],'#3b1922',PLAIN,UP,20);
  const jaw=joint(head,1.4,-1.35,0);
  jaw.oval(V(.44,-.98,0),[1.27,.61,1.93],suede,HIDE);
  jaw.oval(V(1.14,-.56,0),[.6,.27,1.33],'#d67b78',HIDE);
  for(const s of [-1,1]) {
    jaw.oval(V(1.09,-.52,1.18*s),[.21,.27,.22],bone,PLAIN);
    face.oval(V(1.78,-.28,1.64*s),[.98,1.29,1.01],suede,HIDE);
    face.oval(V(1.28,1.14,1.48*s),[1.23,1.47,1.36],suede,HIDE);
    const eye=V(1.99,1.22,1.61*s);
    face.oval(eye,[.92,.92,.92],'#fff1cb',PLAIN,UP,20);
    const pupil=joint(head,...eye);
    pupil.oval(V(.75,0,.21*s),[.44,.51,.48],'#794028',PLAIN);
    pupil.oval(V(.99,.025,.31*s),[.28,.37,.35],'#281825',PLAIN);
    pupil.oval(V(1.24,.18,.31*s),[.075,.085,.09],'#ffffff',PLAIN,UP,8);
    pupils.push(pupil.finish());
    const lid=joint(head,...eye);
    lid.oval(V(0,.57,0),[1.11,.79,1.07],suede,HIDE,UP,18);
    lid.cord([V(.29,.33,-1.02),V(.98,.28,-.5),V(1.11,.29,0),V(.98,.31,.48),V(.26,.35,1)],.074,umber);
    lid.cord([V(.68,1.06,-.79*s),V(.83,1.23,-.46*s),V(.87,1.18,.33*s),V(.48,.99,.82*s)],.2,'#4a2a23',HIDE);
    lids.push(lid.finish());
    const ear=joint(head,-.22,1.52,2.71*s);
    ear.petal(V(-.42,.12,0),V(-1.09,-5.19,1.01*s),V(0,0,s),1.14,.32,clay,EAR);
    ear.petal(V(),V(.52,-4.08,1.36*s),V(.18,0,s),1.34,.33,honey,EAR);
    ears.push(ear.finish());
  }
  for (const s of [-1,0,1]) {
    const crown=joint(head,-.55-.26*(1-s*s),2.52,s*.43);
    const end=V(-.52,1.72+.51*(1-s*s),1.48*s);
    crown.cord([V(),V(-.15,1,.35*s),end],.105,umber,HIDE);
    for(let i=-3;i<=3;i++) {
      const angle = .82*s + i*.222;
      crown.petal(end,end.clone().add(V(-.34,1.52*cos(angle),1.52*sin(angle))),V(1,0,0),.232,.13,i%2?'#e89531':'#f7bd59',PETAL);
    }
    crests.push(crown.finish());
  }
  face.finish(); jaw.finish();
  return {head,jaw:jaw.group,lids,ears,crests,pupils};
}
