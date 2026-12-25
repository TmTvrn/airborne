import { KIND } from '../../core/config.js';
import { sides, WOOL, GLASS } from './loom.js';

// Polished black buttons in wax rims. Tiny milk-glass inlays keep the gaze
// legible even on stage, where there may be no studio reflection.
export function eyes({ ball }, joint, p, r, rim) {
  const [x,y,z] = p;
  for (const s of sides) {
    ball(joint,rim,[x+r*.12,y,s*z],[1.18*r,1.19*r,r],0,10);
    ball(joint,0x160e19,[x,y,s*(z+r*.17)],[r,r,.98*r],0,12,GLASS);
    ball(joint,0xf5e4ec,[x-.67*r,y+.51*r,s*(z+.72*r)],[.16*r,.16*r,.16*r],0,6,GLASS);
  }
}

export function passenger(m, parent, name, kind, position) {
  const { joint, rod, ball, leaf } = m, captain = kind === 'captain', color = KIND[kind].color;
  const b = joint(name,parent,...position);
  ball(b,color,[0,.22,0],[.26,.47,.25],.15);
  ball(b,color,[-.1,.78,0],[.38,.345,.34],-.22,14);
  eyes(m,b,[-.295,.855,.248],.088,0x432238);
  rod(b,0x3e1b18,[[-.45,.737,-.12],[-.48,.762,0],[-.45,.737,.12]],.012);
  for (let j=-4;j<=4;j++) {
    const a = j*.34;
    leaf(b,color,[.04,.89,0],[.59,.88+.37*Math.cos(a),.48*Math.sin(a)],.09,[.2,1,Math.sin(a)]);
  }
  for (const s of sides) {
    const hand = joint(name+'hand'+s,b,0,.39,s*.19);
    rod(hand,color,[[0,0,0],[-.1,.04,.3*s],[-.26,.24,.61*s]],.089,.061,WOOL);
    ball(hand,color,[-.26,.24,.6*s],[.083,.106,.093],0,7);
    for (let i=-1;i<2;i++) rod(hand,color,[[-.26,.24,.6*s],[-.27,.3+i*.12,.76*s]],.035,.016,WOOL,1);
    if (!captain) continue;
    rod(b,color,[[.04,1,s*.12],[.3,1.38,s*.19],[.89,1.39,s*.42]],.034,.018,WOOL);
    leaf(b,0xffdb77,[.85,1.4,s*.4],[1.1,1.32,s*.46],.07,[0,1,0]);
    leaf(b,0xffdb77,[-.25,.28,0],[-.29,.28+.19*s,.1*s],.07,[-1,0,0]);
    const cape = joint('cape'+s,b,.02,.39,.1*s);
    for (let k=0;k<4;k++) {
      const end = [1.7-k*.18,-.28-k*.09,(.3+k*.24)*s];
      leaf(cape,0xc74ca5,[0,0,0],end,.24,[0,1,0],.47);
      rod(cape,0x724031,[[0,0,0],end],.029,.022);
      leaf(cape,0xedbc62,end,[end[0]+.22,end[1]-.15,end[2]],.07,[0,1,0]);
    }
  }
  return b;
}
