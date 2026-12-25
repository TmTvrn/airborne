import { KIND } from '../../core/config.js';
import { PI, sin, cos, makeRandom } from '../../core/math.js';
import { workshop, GLASS, LEAF, SAIL } from './workshop.js';

const bark='#986038', thread='#e7b17d', pod='#edbe75', ink='#1b1220';
const sides=[-1,1];
const molds = new Map();

export function mold(kind) {
  if (!molds.has(kind)) {
    const joints = new Map();
    const near=cut(kind,false,joints), far=cut(kind,true,joints);
    molds.set(kind,{near,far,joints});
  }
  return molds.get(kind);
}

function cut(kind,far,joints) {
  const captain=kind==='captain', blue=kind==='glider', green=!captain&&!blue;
  const wool=green?'#829939':KIND[kind].color, dark=captain?'#ad175f':blue?'#183990':'#495e1c';
  const trim=captain?'#ff6aa4':blue?'#648cff':'#a8b845';
  const rand=makeRandom(72);
  const {part,grid,oval,cord,blade,finish}=workshop(far);
  function hinge(name,parent='body') {
    if (!joints.has(name)) joints.set(name,{index:joints.size,parent});
    part(joints.get(name).index);
  }
  // Front-view measurements, floater 680 px from soles to crown at 230 px/unit.
  // The captain is shorter with a much bigger head. Chest origin is the pelvis.
  hinge('body',null);
  const waist=captain?.36:.246, collar=blue?.24:.17;
  oval([0,.3,0],[waist,.58,waist],dark,11,7);
  cord([[0,.55,0],[0,.81,0],[-.03,1.08,0]],[collar,.117,.162],wool,8);
  if (!captain) {
    const rows=blue?5:4, cols=far?5:9;
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
      const a=2*PI*(i+.5*(j%2))/cols, x=cos(a), z=sin(a);
      const y=.79-.2*j, r=.136+.084*sin(PI*j/(rows-1));
      const tail=blue&&j===rows-1, end=tail?.13:r+.098;
      blade([x*r,y,z*r],[x*end,y-(tail?rand(.36,.73):rand(.32,.47)),z*end],
        far?.172:.12,[trim,wool,wool,dark][(i+2*j)%4],[-z,0,x]);
    }
  }
  if (!blue) for (const s of sides) {
    hinge('arm'+s);
    cord([[0,0,0],[0,-.43,0]],[.081,.052],wool,6);
    oval([0,-.43,0],[.068,.075,.068],dark,5,3);
    hinge('elbow'+s,'arm'+s);
    cord([[0,0,0],[0,-.44,0]],[.066,.043],wool);
    hinge('hand'+s,'elbow'+s);
    oval([0,0,0],[.082,.108,.088],wool,6,4);
    if(!far) for(let i=-1;i<=1;i++) {
      cord([[i*.04,-.05,0],[i*.068,-.168,s*.018],[i*.069,-.235,-s*.043]],[.035,.026,.014],trim,4);
    }
    if (!far) cord([[0,0,.045*s],[-.03,-.048,.12*s],[-.05,-.094,.105*s]],[.037,.03,.012],wool,4);
    const length=captain?.453:.616;
    hinge('thigh'+s,null);
    cord([[0,0,0],[0,-.31,0],[0,-length,0]],[captain?.122:.119,.089,.064],wool);
    oval([0,-length,0],[.077,.075,.072],dark,5,3);
    hinge('shin'+s,'thigh'+s);
    cord([[0,0,0],[0,-.15,0],[0,-length,0]],[.069,.09,.064],wool);
    hinge('foot'+s,null);
    oval([-.05,0,0],[.162,.087,.116],wool,6,4);
    if(!far) for(let i=-1;i<=1;i++) {
      cord([[0,0,i*.04],[-.185,-.033,i*.065],[-.275,-.045,i*.09]],[.062,.049,.026],wool,4);
    }
  }

  hinge('head');
  const face=blue?'#f1e5d9':green?'#c1c371':wool;
  const w=captain?.423:blue?.274:.258, h=captain?.392:.234;
  oval([-.052,0,0],[w*1.15,h,w],face,16,10);
  // Feather forelocks stream back from the crown. Short pink fibres roughen
  // the captain's outline, the glider wears ten distinct curled quills.
  hinge('crest','head');
  const count=blue?10:captain?(far?13:54):(far?13:37);
  for (let i=0;i<count;i++) {
    const a=2*PI*((blue?i/count:i*.618034)), y=cos(a), z=sin(a), k=rand(.63,1);
    const r=blue?k*.823:captain?k*.55:k*.67;
    const end=[blue?.45:captain?rand(.2,.52):rand(.68,1.18),y*r+(green?.08:0),z*r];
    const c=[wool,trim,wool,dark,trim][i%5];
    if(blue&&!far) cord([[.084,y*.135,z*.15],[.24,y*r*.8,z*r*.8],end,[.47,end[1]-.034,z*r*1.07]],[.068,.058,.039,.006],c,5);
    else blade([.052,y*h*.58,z*w*.6],end,far?.122:captain?.063:.078,c,[0,-z,y]);
  }
  for (const s of sides) {
    hinge('eye'+s,'head');
    const r=captain?.111:.075;
    oval([0,0,0],[r*.78,r*.93,r*1.11],ink,9,6,GLASS);
    if (!far) oval([-r*.65,r*.31,-r*.25],[.014,.016,.015],'#ffffff',5,3,GLASS);
  }
  hinge('mouth','head');
  const nose=-.05-1.15*w;
  cord([[nose+.025,-.021,-.107],[nose-.006,0,0],[nose+.025,-.021,.107]], [.007,.011,.007], ink,4,GLASS);

  if (kind==='floater') {
    // Fanned bouquet with fine veins radiating from each stem socket.
    const pods=[[-.17,1.27,-.86,.87],[-.05,1.48,.35,.65],[.65,1.02,.078,.67],[.82,1.12,-.58,.57],[.56,1.26,.53,.51]];
    pods.forEach(([x,y,z,r],i)=>{
      hinge('seed'+i,'hand1');
      cord([[0,-.29,0],[0,.12,0],[x,y,z]],[.018,.026,.019],bark,4);
      if (!far) oval([x,y,z],[.065,.059,.065],bark,5,3);
      grid(far?9:22,far?1:3,(u,v)=>{
        const a=u*2*PI, b=v*r*(1+.024*sin(9*a));
        return [x+cos(a)*b,y+.42*b+.39*sin(a)*b*(i===0?1:-1)-.38*b*cos(a)+.073*sin(PI*v),z+sin(a)*b,.56+.59*v];
      },'#ffe5d9',SAIL);
      if(!far) for(let k=0;k<11;k++){
        const a=k*2*PI/11, b=r*(1+.024*sin(9*a));
        cord([[x,y,z],[x+cos(a)*b,y+.42*b+.39*sin(a)*b*(i===0?1:-1)-.38*b*cos(a),z+sin(a)*b]], [.012,.005],bark,3);
      }
    });
    hinge('hand1');
    if(!far) for(let i=-1;i<=1;i++) cord([[-.04,.052*i,-.065],[-.088,.052*i,0],[-.032,.052*i,.062]],[.031,.032,.021],trim);
  }
  if (green) {
    hinge('pack');
    for(let i=-1;i<=1;i++) {
      const z=.198+i*.112;
      cord([[.256,-.12,-.18+i*.037],[.255,.77,z]],.028,bark,4);
      blade([.255,.38,z-.095],[.32,.94,z+.052],.08,thread);
    }
    for(const y of [.14,.54]) cord([[.11,y,.22],[.35,y,.15],[.34,y,-.2],[.13,y,-.21]],.048,bark);
  }
  if(captain&&!far) {
    // Short clumps of loose magenta pile break the otherwise smooth silhouette.
    for(const [body,count] of [[true,81],[false,117]]) {
      hinge(body?'body':'head');
      for(let i=0;i<count;i++) {
        const a=rand(2*PI), y=rand(-.93,.93), r=Math.sqrt(1-y*y);
        if(!body&&cos(a)<-.37&&y>-.48) continue;
        const x=cos(a)*r, z=sin(a)*r;
        const len=rand(.05,.147), radius=body?.339:.406;
        grid(1,2,(u,v)=>[
          (radius+v*len)*x+(body?0:-.052)+v*.048,
          y*(body?.594:.389)+(body?.3:0)+(v*len)*(body?-1:y)+.013*sin(v*PI),
          z*(radius+v*len)+(u-.5)*(.037-.032*v),.61+.71*v
        ],i%4?trim:wool);
      }
    }
  }
  if (captain) {
    hinge('body');
    for(let i=0;i<6;i++) {
      const a=i*PI/3;
      blade([-.386,.603,0],[-.418,.603+.206*cos(a),.206*sin(a)],.076,pod,[0,-sin(a),cos(a)]);
    }
    oval([-.435,.603,0],[.055,.068,.068],thread,6,4,GLASS);
    for(const s of sides) {
      hinge('antenna'+s,'head');
      cord([[0,0,0],[.025,.263,s*.144],[.025,.43,s*.344],[0,.48,s*.613]],[.035,.024,.018,.014],wool);
      oval([0,.48,s*.627],[.05,.047,.107],pod,7,4,LEAF);
    }
    hinge('cape');
    const hem=(u,v)=>{
      const a=(u-.5)*PI*1.18;
      return [(.21+.59*v)*cos(a)+.16*v,-v*(1.1+.23*cos(a)),(.246+.625*v)*sin(a)];
    };
    grid(far?8:22,far?2:5,(u,v)=>[...hem(u,v),.52+.76*v],'#d47abc',SAIL);
    for(let i=0;i<5;i++) {
      const u=i/4, [x,y,z]=hem(u,1);
      cord([hem(u,0),hem(u,.56),hem(u,1)],.018,bark,4);
      blade([x,y,z],[x,y-.227,z],.072,pod,[0,0,1]);
    }
  }
  if (blue) for(const s of sides) {
    hinge('body');
    cord([[-.272,.57,0],[-.24,.68,s*.189],[.01,.735,s*.257],[.23,.65,s*.156]],.031,thread);
    hinge('tail'+s);
    cord([[0,0,0],[.09,-.55,s*.025],[.17,-1.26,s*.062]],.028,wool);
    for(let i=0;i<(far?3:7);i++) {
      const a=2*PI*i/7;
      blade([.16,-1.18,s*.062],[.17+cos(a)*.1,-1.446+rand(-.07,.069),s*.062+sin(a)*.1],.079,wool,[-sin(a),0,cos(a)]);
    }
    hinge('wing'+s);
    function wing(u,v) {
      const rise=.223*sin(3.6*u)-.33*u**5, depth=.078+.976*sin(PI*u)**.77;
      return [.134*sin(PI*u)*sin(PI*v),rise-v*depth,s*1.592*u];
    }
    grid(far?9:17,far?2:5,(u,v)=>[...wing(u,v),.86+.14*v],'#f7dbe1',SAIL);
    cord(Array.from({length:9},(_,i)=>wing(i/8,0)),.049,bark);
    for(let i=1;i<=4;i++) {
      const u=i*.2, end=wing(u,1);
      if (!far) {
        cord([wing(u,0),wing(u,.58),end],.013,bark,4);
        for (const a of [-.013,.016]) cord([wing(u+a,-.06),[-.056,wing(u,0)[1],s*1.592*(u-a)],wing(u-a,.072)],.014,thread,4);
      }
      if(i===2||i===3) {
        hinge('bell'+s+':'+i,'wing'+s);
        const len=i===3?.417:.207;
        joints.get('bell'+s+':'+i).pivot=end;
        cord([[0,0,0],[0,-len,0]],.012,bark,3);
        oval([0,-len*.67,0],[.045,.106,.072],pod,7,4,LEAF);
        hinge('wing'+s);
      }
    }
    if (!far) cord([wing(0,0),wing(.2,.25),wing(.4,.4),wing(.6,.32),wing(.8,.21),wing(1,.1)],.023,bark,4);
  }
  return finish();
}
