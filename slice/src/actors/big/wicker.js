import { sides, tau, CORD } from './loom.js';
const { sin, cos, PI } = Math;
export const twig = 0x985c35, bark = 0x633723, flax = 0xe5b675;

// Split willow. Alternate the weave at each upright. The handle curves
// toward the nose and to the animal's left (the studies disagree on this).
export function basket({ ball, rod }, b, tall) {
  function loop(y, r, row) {
    return Array.from({length:25},(_,i) => {
      const a = i*tau/24, d = r+.037*cos(6*a+PI*row);
      return [cos(a)*d,y+.034*sin(3*a+.53*row),sin(a)*d];
    });
  }
  ball(b,bark,[0,.01,0],[.99,.11,.92],0,14);
  for (let k=0;k<7;k++) rod(b,k%2 ? bark : twig,loop(.115*k,.92+.046*k,k),k===6?.093:.069,undefined,undefined,30,6);
  for (let k=0;k<12;k++) {
    const a = tau*k/12, x = cos(a), z = sin(a);
    rod(b,twig,[[.85*x,-.04,.85*z],[1.1*x,.36,1.1*z],[1.28*x,.77,1.28*z]],.056);
    ball(b,flax,[1.255*x,.7,1.255*z],[.068,.088,.067],0,6);
  }
  if (!tall) return;
  for(let j=0;j<8;j++){
    const a=tau*j/8;
    for(let k=0;k<2;k++){
      const at=(u,r,y)=>[r*cos(a+u),y,r*sin(a+u)];
      const twist=.046*k;
      rod(b,flax,[at(twist-.037,1.13,.654),at(twist-.03,1.22,.781),
        at(twist,1.327,.704),at(twist-.05,1.306,.595),at(twist-.07,1.15,.59)],.03,.03,CORD,7);
    }
  }
  for (const s of sides) {
    const top = [0,2.33,0];
    rod(b,twig,[[0,.68,s*1.22],[.05,1.57,s*1.15],[.03,2.05,s*.74],top],.097,.072,undefined,14,7);
    rod(b,twig,[[.92,.67,s*.81],[.97,1.32,s*.76],[.03,2.05,s*.74]],.068);
    rod(b,bark,[[-.99,.7,s*.7],[.05,1.57,s*1.15],[.97,1.32,s*.76],[1.3,1.12,0]],.052);
    for (let i=0;i<3;i++) {
      const y = 1.53+i*.055;
      rod(b,flax,[[.17,y,s*1.16],[.02,y+.07,s*1.28],[-.07,y+.04,s*1.1],[.07,y,s*1.04],[.17,y,s*1.16]],.028);
    }
  }
  rod(b,twig,[[.71,2.08,-.43],[.02,2.34,0],[-.79,2.56,.45],[-1.22,2.94,.77],[-1.16,3.17,.81],[-.93,3.17,.61]],.104,.069,undefined,20,7);
  ball(b,flax,[0,2.34,0],[.16,.135,.15],0,9);
}
