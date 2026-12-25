import { V, UP, sin, cos } from '../core/math.js';
import { LEAF, PETAL, EAR, COAT, HIDE } from './cloth.js';
import { suede, honey, clay, umber } from './pieces.js';

// The coat spreads down the shoulders from a knot on the spine.
// Each layer can shift as one on its own hinge without updating any vertices.
function mantle(parent,{joint,rnd}) {
  const layers=[];
  const colors=['#d49b6d','#dfad78','#c98655','#b1633c','#dca25d','#d3933f','#925654','#d6ad7a','#326074','#cba078'];
  for(let row=0;row<6;row++) {
    const x=-4-row*1.22;
    const layer=joint(parent,x,9,0);
    const count=11+row*2;
    const section=(dx,a,rise) => {
      const t=(x+dx+8.3)/6.4;
      const r=Math.sqrt(Math.max(.05,1-t*t))*(5.1+rise);
      return V(dx,-4.5+r*cos(a),r*sin(a));
    };
    for(let i=0;i<count;i++) {
      const a=(i-(count-1)*.5)*.21+rnd(-.05,.05);
      const start=section(0,a*.83,1.18-row*.115);
      const end=section(-rnd(2.66,3.36),a*1.1,1.74-row*.115);
      const color=colors[Math.floor(rnd(colors.length))];
      const out=V(-.13*row,cos(a),sin(a));
      layer.petal(start,end,out,rnd(.69,.87),.28,color,LEAF,.1);
    }
    layers.push(layer.finish());
  }
  return layers;
}

function paw(model,sgn,x,z,fore) {
  const y=fore?.85:.8, toe='#ecc88e';
  model.oval(V(x,y,z),[1.64,1,1.49],umber,HIDE);
  for (let i=-1;i<=1;i++) {
    const p=V(x+1.01-.16*i*i,.72,z+i*.86);
    model.oval(p,[.85,.75,.56],suede,HIDE);
    model.oval(p.clone().add(V(.62,-.16,0)),[.32,.66,.33],toe,PETAL,V(.94,-.32,.12*i),10);
  }
  model.oval(V(x-.45,2,z),[1.73,1.52,1.52],'#fff7e1',COAT,V(-.65,1,-.13*sgn),18);
  model.oval(V(x-.29,1.69,z),[1.76,.52,1.61],fore?clay:'#893b46',EAR,V(-.56,1,-.1*sgn));
}

export function costume(root,tools) {
  const {joint}=tools, suit=joint(root), feet=joint(root);
  suit.oval(V(-8.3,4.5,0),[6.34,5.06,5.2],'#fff4dd',COAT,UP,36);
  suit.oval(V(-5.15,4.18,0),[3.4,3.96,4.17],suede,HIDE,UP,24);
  for(const s of [-1,1]) {
    const arm=V(4.2,-2,.8*s);
    suit.oval(V(-4.47,4.75,s*4.34),[2.09,4.25,1.99],'#fff9ed',COAT,arm,24);
    suit.oval(V(-2.38,3.67,s*4.75),[1.91,.57,1.92],honey,EAR,arm,18);
    suit.oval(V(-11.2,3.55,s*3.17),[2.1,2.5,2.1],'#fffbed',COAT);
    paw(feet,s,-.6,4.9*s,true);
    paw(feet,s,-10.86,3.36*s,false);
  }
  // Raised knotwork along the central parting of the plumes.
  const braid=[V(-3.6,9.3,0),V(-6.3,10.92,0),V(-8.7,11.03,0),V(-11.8,10.1,0),V(-14.25,7.98,0),V(-14.57,4.35,0)];
  suit.cord(braid,.21,umber,HIDE,30);
  for(let i=1;i<5;i++) {
    const p=braid[i];
    for(const s of [-1,1]) suit.cord([p.clone().add(V(0,-.38,.52*s)),p.clone().add(V(-.18,.26,.26*s)),p.clone().add(V(.28,.24,-.39*s)),p.clone().add(V(.13,-.36,-.54*s))],.105,honey);
  }
  feet.group.scale.x=1.14;
  const tail=joint(suit.group,-14.57,4.35,0);
  tail.cord([V(),V(-.6,-1.24,0),V(-1.6,-1.91,0)],.12,umber);
  for(const s of [-1,0,1]) tail.petal(V(-1.6,-1.91,0),V(-1.9,-3.18,.65*s),V(1,0,0),.38,.24,honey,PETAL);
  tail.finish();
  feet.finish();
  const layers=mantle(suit.group,tools);
  suit.finish();
  return {body:suit.group,tail:tail.group,layers};
}
