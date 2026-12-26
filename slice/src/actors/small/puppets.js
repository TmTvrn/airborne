import { KIND } from '../../core/config.js';
import { PI, sin, cos, makeRandom } from '../../core/math.js';
import { addShadow } from '../../skin/shadow.js';
import { workshop, GLASS, LEAF, SAIL } from './workshop.js';

const bark='#80502c', thread='#e7b17d', pod='#edbe75', ink='#1b1220';
const sides=[-1,1], FOLD=.26; // how much of a puppet one point of its shadow stands for
const molds = new Map();

export function mold(kind) {
  if (!molds.has(kind)) {
    const joints = new Map();
    const near=cut(kind,false,joints), far=addShadow(cut(kind,true,joints),FOLD);
    addShadow(near,FOLD);
    molds.set(kind,{near,far,joints});
  }
  return molds.get(kind);
}

function cut(kind,far,joints) {
  const captain=kind==='captain', blue=kind==='glider', green=!captain&&!blue;
  // Green, but never the green of goop: cool and deep in the coat, so that a pale face and a pale rim carry the figure.
  const wool=green?'#4c8a3e':KIND[kind].color, dark=captain?'#ad175f':blue?'#183990':'#1b4a2e';
  const trim=captain?'#ff85b5':blue?'#7ba3ff':'#8fb457';
  const rand=makeRandom(72);
  const {part,grid,oval,cord,blade,finish}=workshop(far);
  function hinge(name,parent='body') {
    if (!joints.has(name)) joints.set(name,{index:joints.size,parent});
    part(joints.get(name).index);
  }
  // A band of hand-wound twine over each load-bearing joint.
  function wind(y,r,c) {
    if(!far) grid(7,1,(u,v)=>{
      const a=2*PI*u;
      return [-r*cos(a),y+u*.056+v*.049,r*sin(a),.64+.6*v];
    },c);
  }
  // Keep the sheets' limb lengths and pelvis reference, broadening the
  // coats and faces so the silhouettes hold up at forty pixels high.
  hinge('body',null);
  const waist=captain?.474:.38, collar=blue?.29:.21;
  oval([0,.3,0],[waist*.92,.62,waist],dark,11,7);
  cord([[0,.55,0],[0,.81,0],[-.03,1.08,0]],[collar,.19,.205],wool,8);
  if (!captain) {
    const rows=blue?5:4, cols=far?5:9;
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
      const a=2*PI*(i+.5*(j%2))/cols, x=cos(a), z=sin(a);
      const y=.82-.215*j, r=.246+.115*sin(PI*j/(rows-1));
      const tail=blue&&j===rows-1, end=tail?.13:r+.126;
      blade([x*r,y,z*r],[x*end,y-(tail?rand(.36,.73):rand(.39,.54)),z*end],
        far?.276:.178,[wool,wool,trim,wool,dark][(i+j)%5],[-z,0,x]);
    }
  }
  if (!blue) for (const s of sides) {
    hinge('arm'+s);
    cord([[0,0,0],[0,-.43,0]],[.117,.084],wool,6);
    oval([0,-.43,0],[.102,.105,.1],dark,5,3);
    hinge('elbow'+s,'arm'+s);
    cord([[0,0,0],[0,-.44,0]],[.103,.071],wool);
    wind(-.421,.087,green?'#d8b765':dark);
    hinge('hand'+s,'elbow'+s);
    oval([0,0,0],[.122,.132,.131],wool,6,4);
    if(!far) for(let i=-1;i<=1;i++) {
      cord([[i*.056,-.05,0],[i*.092,-.168,s*.018],[i*.099,-.25,-s*.043]],[.049,.038,.022],trim,4);
    }
    if (!far) cord([[0,0,.045*s],[-.03,-.048,.12*s],[-.05,-.094,.105*s]],[.056,.043,.024],wool,4);
    const length=captain?.453:.616;
    hinge('thigh'+s,null);
    cord([[0,0,0],[0,-.31,0],[0,-length,0]],[captain?.161:.156,.128,.098],wool);
    oval([0,-length,0],[.118,.108,.11],dark,5,3);
    hinge('shin'+s,'thigh'+s);
    cord([[0,0,0],[0,-.15,0],[0,-length,0]],[.105,.125,.085],wool);
    wind(-length+.011,.103,dark);
    if(green){
      wind(-.168,.134,'#ad973d');
      wind(-.227,.131,'#c3ad65');
    }
    hinge('foot'+s,null);
    oval([-.05,0,0],[.215,.087,.147],wool,6,4);
    if(!far) for(let i=-1;i<=1;i++) {
      cord([[0,0,i*.055],[-.209,-.024,i*.089],[-.313,-.045,i*.119]],[.072,.057,.037],wool,4);
    }
  }

  hinge('head');
  const face=blue?'#f1e5d9':green?'#f0ebaa':wool;
  const w=captain?.506:blue?.395:.375, h=captain?.441:.332;
  oval([-.052,0,0],[w*1.15,h,w],face,16,10,undefined,true);
  // Feather forelocks stream back from the crown. Short pink fibres roughen
  // the captain's outline, the glider wears ten distinct curled quills.
  hinge('crest','head');
  const count=blue?10:captain?(far?13:54):(far?13:37);
  for (let i=0;i<count;i++) {
    const a=2*PI*((blue?i/count:i*.618034)), y=cos(a), z=sin(a), k=rand(.63,1);
    const r=blue?k*.96:captain?k*.715:k*.9;
    const end=[blue?.45:captain?rand(.2,.52):rand(.43,.98),y*r+(green?.08:0),z*r];
    const c=[wool,trim,wool,dark,trim][i%5];
    if(blue&&!far) {
      const curl=.079*sin(a*3+.7);
      cord([[.084,y*.135,z*.15],[.215,y*r*.53-z*curl,z*r*.53+y*curl],
        [.326,y*r*.84,z*r*.84],end,[.495,end[1]-.061,z*r*1.05]],[.091,.082,.067,.043,.012],c,5);
    }
    else blade([.052,y*h*.58,z*w*.6],end,far?.173:captain?.071:.11,c,[0,-z,y],green?sin(a*5)*.074:0);
  }
  for (const s of sides) {
    hinge('eye'+s,'head');
    const r=captain?.142:.115;
    oval([0,0,0],[r*.84,r*.98,r*1.09],ink,9,6,GLASS);
    if (!far) oval([-r*.69,r*.31,-r*.25],[.023,.023,.021],'#ffffff',5,3,GLASS);
  }
  hinge('mouth','head');
  // A pursed lip opens downwards in the captain's cry.
  grid(far?4:8,1,(u,v)=>{
    const t=2*u-1;
    return [-.063-1.15*w*Math.sqrt(1-.16*t*t),-.02-.028*t*t-.036*v*(1-.7*t*t),t*w*.4];
  },ink,GLASS);

  if (kind==='floater') {
    // Fanned bouquet with fine veins radiating from each stem socket.
    const pods=[[-.17,1.31,-.86,.983],[-.05,1.535,.35,.735],[.65,1.02,.078,.67],[.82,1.12,-.58,.57],[.56,1.26,.53,.51]];
    pods.forEach(([x,y,z,r],i)=>{
      hinge('seed'+i,'hand1');
      cord([[0,-.29,0],[0,.12,0],[x,y,z]],[.018,.026,.019],bark,4);
      if (!far) oval([x,y,z],[.065,.059,.065],bark,5,3);
      // The ribs and the petals follow the same bell curve, including
      // the tilt of each individual seed. Cut ribbons along every other spoke.
      function bell(u,v) {
        const a=u*2*PI, b=v*r*(1+.012*cos(9*a));
        return [x+cos(a)*b,y+.61*b+.4*sin(a)*b*(i===0?1:-1)+.26*b*cos(a)+.133*sin(PI*v),z+sin(a)*b,.57+.61*v];
      }
      grid(far?12:18,far?2:3,bell,'#ffebcf',SAIL);
      if(!far) for(let k=0;k<9;k++){
        grid(1,3,(u,v)=>{
          const [px,py,pz]=bell(k/9,v), a=k*2*PI/9;
          const edge=(u-.5)*(.038-.024*v);
          return [px+sin(a)*edge,py-.004,pz-cos(a)*edge];
        },bark);
      }
    });
    hinge('hand1');
    if(!far) for(let i=-1;i<=1;i++) cord([[-.054,.071*i,-.104],[-.126,.071*i,0],[-.062,.071*i,.103]],[.037,.046,.032],trim);
  }
  if (green) {
    // Loose fibres collect at the knees. Keep their random sequence
    // separate from the joint layout.
    const pile=makeRandom(83);
    if (!far) for(const s of sides) {
      hinge('shin'+s,'thigh'+s);
      for(let i=0;i<23;i++){
        const a=pile(2*PI), y=pile(-.48,-.04), dx=cos(a), dz=sin(a);
        const len=pile(.05,.123);
        grid(1,2,(u,v)=>{
          const r=.12+.03*v+.038*y, fan=.04*(u-.5)*(1-.95*v);
          return [dx*r-dz*fan,y-v*len,dz*r+dx*fan,.65+.51*v];
        },i%3?wool:trim);
      }
    }
    hinge('pack');
    for(let i=-1;i<=1;i++) {
      const z=.16+i*.162;
      cord([[.353,-.12,-.18+i*.037],[.405,.77,z]],.042,bark,4);
      blade([.404,.38,z-.095],[.51,.94,z+.052],.11,thread);
    }
    for(const y of [.14,.54]) cord([[.11,y,.358],[.51,y,.205],[.49,y,-.225],[.13,y,-.34]],.06,bark);
  }
  if(captain&&!far) {
    // Short clumps of loose magenta pile break the otherwise smooth silhouette.
    for(const [body,count] of [[true,132],[false,165]]) {
      hinge(body?'body':'head');
      for(let i=0;i<count;i++) {
        const a=rand(2*PI), y=rand(-.93,.93), r=Math.sqrt(1-y*y);
        if(!body&&cos(a)<-.37&&y>-.48) continue;
        const x=cos(a)*r, z=sin(a)*r;
        const len=rand(.075,.178), radius=body?.432:.498;
        grid(1,2,(u,v)=>[
          (radius+v*len)*x+(body?0:-.052)+v*.048,
          y*(body?.616:.445)+(body?.3:0)+(v*len)*(body?-1:y)+.013*sin(v*PI),
          z*(radius+v*len)+(u-.5)*(.055-.051*v)+v*.033*sin(a*9),.43+.84*v
        ],i%4?trim:wool);
      }
    }
  }
  if (captain) {
    hinge('body');
    for(let i=0;i<6;i++) {
      const a=i*PI/3;
      blade([-.422,.554,0],[-.489,.554+.245*cos(a),.245*sin(a)],.07,pod,[0,-sin(a),cos(a)]);
    }
    oval([-.507,.554,0],[.055,.068,.068],thread,6,4,GLASS);
    for(const s of sides) {
      hinge('antenna'+s,'head');
      cord([[0,0,0],[.025,.263,s*.144],[.025,.43,s*.344],[.014,.476,s*.487],[0,.48,s*.613]],[.04,.027,.022,.02,.015],wool);
      oval([0,.48,s*.627],[.061,.058,.119],pod,7,4,LEAF);
      cord([[.025,.263,s*.144],[-.052,.595,s*.242],[-.12,.739,s*.483]],[.024,.021,.014],wool);
      oval([-.12,.739,s*.483],[.052,.049,.114],pod,6,4,LEAF);
    }
    hinge('cape');
    const hem=(u,v)=>{
      const a=(u-.5)*PI*1.18;
      return [(.35+.61*v)*cos(a)+.16*v,-v*(1.1+.23*cos(a)),(.37+.66*v)*sin(a)];
    };
    grid(far?8:22,far?2:5,(u,v)=>[...hem(u,v),.52+.76*v],'#d47abc',SAIL);
    for(let i=0;i<5;i++) {
      const u=i/4, [x,y,z]=hem(u,1);
      cord([hem(u,0),hem(u,.56),hem(u,1)],.018,bark,4);
      blade([x,y,z],[x,y-.227,z],.072,pod,[0,0,1]);
    }
  }
  if (blue) for(const s of sides) {
    hinge('head');
    // Quill brows rake inward to the bridge of the nose.
    cord([[-.291,.261,s*.304],[-.39,.197,s*.214],[-.473,.128,s*.076]],[.014,.059,.025],dark);

    hinge('body');
    oval([-.437,.49,s*.058],[.052,.098,.057],pod,6,4,LEAF);
    cord([[-.42,.495,0],[-.33,.594,s*.258],[.01,.69,s*.383],[.29,.65,s*.211]],.031,thread);
    hinge('tail'+s);
    cord([[0,0,0],[.09,-.55,s*.025],[.17,-1.26,s*.062]],.041,wool);
    for(let i=0;i<(far?3:7);i++) {
      const a=2*PI*i/7;
      blade([.16,-1.18,s*.062],[.17+cos(a)*.1,-1.446+rand(-.07,.069),s*.062+sin(a)*.1],.079,wool,[-sin(a),0,cos(a)]);
    }
    hinge('wing'+s);
    function wing(u,v) {
      const rise=.36*sin(3.6*u)-.27*u**5, depth=.116+1.144*sin(PI*u)**.77;
      return [.134*sin(PI*u)*sin(PI*v),rise-v*depth-.049*v*cos(10*PI*u),s*1.84*u];
    }
    grid(far?10:20,far?2:5,(u,v)=>[...wing(u,v),.69+.5*v],'#ebd6bd',SAIL);
    cord(Array.from({length:9},(_,i)=>wing(i/8,0)),.06,bark);
    for(let i=1;i<=4;i++) {
      const u=i*.2, end=wing(u,1);
      cord([wing(u,0),wing(u,.4),wing(u,.8),end],[.029,.023,.017,.011],bark,4);
      if (!far) {
        for (const a of [-.013,.016]) cord([wing(u+a,-.06),[-.056,wing(u,0)[1],s*1.84*(u-a)],wing(u-a,.072)],.014,thread,4);
      }
      if(i===2||i===3) {
        hinge('bell'+s+':'+i,'wing'+s);
        const len=i===3?.417:.207;
        joints.get('bell'+s+':'+i).pivot=end;
        cord([[0,0,0],[0,-len,0]],.012,bark,3);
        oval([0,-len*.67,0],[.066,.162,.093],pod,7,4,LEAF);
        hinge('wing'+s);
      }
    }
    if (!far) {
      cord(Array.from({length:21},(_,i)=>wing(i/20,1)),.014,bark,3);
      cord([wing(0,0),wing(.2,.25),wing(.4,.4),wing(.6,.32),wing(.8,.21),wing(1,.1)],.023,bark,4);
    }
  }
  return finish();
}
