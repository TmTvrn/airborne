// The little people inside the bigger machines. Same proportions as the small
// puppets, built on the loom so a whole team still is one skinned draw.
import { SIZE } from '../../core/config.js';
import { sides, tau, WOOL, HIDE, CORD } from '../big/loom.js';
import { eyes } from '../big/crew.js';
const { sin, cos, max, acos, atan2, hypot, min } = Math;

export const FLOOR = -2/SIZE;
export const SOLE = .1; // ankle height above the ground
export const LIMB = .5; // thigh and shin are equally long

/** look: { wool, face, trim, dark } */
export function folk(m, parent, name, at, look) {
  const { joint, ball, rod, leaf, patch } = m;
  const b = joint(name,parent,...at);
  ball(b,look.dark,[0,.36,0],[.31,.45,.31],0,9);
  for (let row=0;row<3;row++) for (let i=0;i<7;i++) {
    const a = tau*(i+.5*(row%2))/7, r = .2+.07*row, y = .82-.24*row;
    leaf(b,[look.wool,look.trim,look.wool][(i+row)%3],[r*cos(a),y,r*sin(a)],
      [(r+.15)*cos(a),y-.46,(r+.15)*sin(a)],.17,[cos(a),.2,sin(a)]);
  }
  const head = joint(name+'head',b,-.05,1.1,0);
  ball(head,look.face,[0,0,0],[.43,.36,.4],0,12);
  eyes(m,head,[-.27,.07,.235],.135,look.dark,name+'eyes');
  // An open mouth is a scaled patch, so it can shout, chatter or pout.
  const mouth = joint(name+'mouth',head,-.41,-.12,0);
  patch(mouth,0x2a1526,HIDE,6,2,(u,v)=>{
    const t = 2*u-1, h = Math.sqrt(max(0,1-t*t));
    return [[.08*t*t-.02,(.5-v)*.11*h,.15*t],.55];
  });
  for (let i=0;i<10;i++) {
    const a = tau*i*.618, y = cos(a), z = sin(a), k = .62+.3*((i*7)%5)/5;
    leaf(head,[look.wool,look.trim,look.wool,look.dark][i%4],[.08,.2*y+.03,.22*z],
      [.42+.42*k,.12+.78*k*y,.78*k*z],.12,[0,-z,y]);
  }
  for (const s of sides) {
    const arm = joint(name+'arm'+s,b,0,.76,s*.24);
    rod(arm,look.wool,[[0,0,0],[0,-.38,0]],.1,.075,WOOL,2);
    const fore = joint(name+'fore'+s,arm,0,-.38);
    rod(fore,look.wool,[[0,0,0],[0,-.34,0]],.08,.06,WOOL,2);
    ball(fore,look.face,[0,-.38,0],[.1,.11,.11],0,6);
    for (let i=-1;i<2;i++) rod(fore,look.face,[[i*.05,-.42,0],[i*.08,-.56,s*.02]],.035,.02,WOOL,1,4);
    const leg = joint(name+'leg'+s,b,0,.02,s*.17);
    rod(leg,look.wool,[[0,0,0],[.01,-LIMB,0]],.13,.09,WOOL,3);
    ball(leg,look.dark,[0,-LIMB,0],[.115,.1,.115],0,6);
    const shin = joint(name+'shin'+s,leg,0,-LIMB);
    rod(shin,look.wool,[[0,0,0],[0,-LIMB,0]],.095,.075,WOOL,3);
    rod(shin,look.trim,[[-.1,-.3,0],[0,-.31,.1],[.1,-.32,0],[0,-.33,-.1],[-.1,-.34,0]],.03,.03,CORD,8,4);
    const foot = joint(name+'foot'+s,shin,0,-LIMB);
    ball(foot,look.wool,[-.06,-.02,0],[.2,.085,.13],0,8);
    for (let i=-1;i<2;i++) ball(foot,look.face,[-.24,-.035,i*.08],[.09,.05,.045],0,5);
  }
  return b;
}

/** Puts a foot at x, y below the hip, in the hip's own turned frame. `knock` presses the knees together. */
export function stand(p, name, s, x, y, knock = 0, tilt = 0) {
  const dy = max(.12,-y), l = min(2*LIMB*.999,hypot(x,dy)), fold = acos(l/(2*LIMB)), a = atan2(x,dy);
  const leg = p[name+'leg'+s], shin = p[name+'shin'+s], foot = p[name+'foot'+s];
  leg.rotation.set(s*knock,0,a-fold);
  shin.rotation.set(-1.9*s*knock,0,2*fold);
  foot.rotation.set(s*knock,0,-a-fold+tilt);
}

export function reach(p, name, s, up, out = 0, bend = -.5) {
  // Outwards is the other way round once the arm points at the sky.
  p[name+'arm'+s].rotation.set((cos(up)<0 ? s : -s)*out,0,-up);
  p[name+'fore'+s].rotation.z = bend;
}
export const LOOK = {
  green: { wool: 0x4c8a3e, face: 0xf0ebaa, trim: 0x8fb457, dark: 0x1b4a2e },
  mint: { wool: 0x74ecb9, face: 0xd8fdec, trim: 0xb4ffe0, dark: 0x2a8069 },
};
