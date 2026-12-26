import { KIND } from '../../core/config.js';
import { sides, WOOL, GLASS, HIDE, WING, CORD } from './loom.js';

// A long rounded muzzle pinched at the jaw. Recess two buttons into the felt,
// rub the raised eyelid and trim the nap around the mouth.
export function face(m, neck, color, socket, [x,y,z], [a,b,c], mood) {
  const {ball,rod,leaf,rand} = m;
  ball(neck,color,[x,y,z],[a,b,c],0,22,WOOL,q=>{
    const pit = Math.exp(-18*((q.x+.61)**2+(q.y-.21)**2));
    q.z *= (1-.12*pit)*(.97+.12*q.y);
    const snout = Math.max(0,-q.x);
    q.y -= .14*snout**3;
    q.x -= .14*snout**2;
    return 1-.6*pit-.16*Math.max(0,-q.y);
  });
  eyes(m,neck,[x-a*.632,y+.256*b,.607*c],c*(mood==='nervous' ? .27 : .285),socket,'lids');
  const mouth = m.joint('mouth',neck,x-a*1.126,y-b*.238,0);
  // One wry smile, a pursed whistle and a hawk's disapproving downturn.
  const smile=mood==='smirk', worried=mood==='nervous', width=worried?.174:.362;
  m.patch(mouth,0x361728,HIDE,12,4,(u,v)=>{
    const t=u*2-1, edge=Math.sqrt(Math.max(0,1-t*t));
    const bend=smile ? .09*t*t+.047*t : worried ? .025 : -.064*t*t;
    return [[a*((.58*width*width)*t*t-.025),b*(bend+(v-.5)*edge*(worried?.16:.086)),t*c*width],.45+.55*v];
  });
  for(const s of sides){
    const brow=m.joint('brow'+s,neck,x-.724*a,y+.504*b,.66*s*c);
    const arch=worried?-.065:smile?.021:.083;
    rod(brow,color,[[-.189*a,-arch*b,-s*.215*c],[0,.058*b,0],[.219*a,arch*b,s*.207*c]],
      .068*c,.051*c,WOOL,6,7);
    rod(brow,socket,[[-.189*a,(-arch-.031)*b,-s*.215*c],[-.011*a,.021*b,0],[.219*a,(arch-.031)*b,s*.207*c]],
      .042*c,.024*c,HIDE,6);
  }
  for (const s of sides) {
    for(let j=0;j<3;j++){
      const k=j*.077;
      ball(neck,socket,[x-a*(.903+k),y-b*(.035+j*.075),s*c*(.58-j*.097)],
        [.022,.024,.023],0,5);
    }
    // The tufts rise at the crown and sweep back behind the eye.
    for(let j=0;j<6;j++){
      const h=.19*j;
      leaf(neck,color,[x-.33*a,y+.72*b,s*c*h*.55],
        [x+(.39+.39*rand())*a,y+b*(1.16-h*h*.61),s*c*h],
        .135,[0,1,s*h]);
    }
  }
}

export function eyes({ ball,joint }, parent, [x,y,z], r, rim, name) {
  for (const s of sides) {
    const b=joint(name+s,parent,x,y,s*z);
    const n = name==='lids' ? 14 : 9;
    ball(b,rim,[.145*r,0,-s*r*.105],[1.126*r,1.117*r,1.08*r],0,n-2,HIDE);
    ball(b,0x120919,[0,0,s*.115*r],[r,r,r],0,n,GLASS);
    ball(b,0xfff4db,[-.771*r,.48*r,s*.574*r],[.151*r,.135*r,.15*r],0,5,GLASS);
  }
}

export function blink(p,t,hit,w) {
  for(const s of sides) {
    const squeeze=Math.max(0,Math.cos(t*1.83+.8+s*.017))**176;
    const brow=p['brow'+s];
    p['lids'+s].scale.y=Math.max(.065,1-.94*squeeze-.71*hit-.17*w);
    brow.rotation.x=-s*(.21*Math.sin(t*3.7+s)+.48*w-.76*hit);
    brow.rotation.z=.13*squeeze-.12*hit;
  }
  p.mouth.scale.y=1+.72*w+1.36*hit;
  p.mouth.scale.z=1-.35*hit;
}

export function passenger(m, parent, name, kind, position) {
  const { joint, rod, ball, leaf } = m, captain = kind === 'captain', green = kind === 'floater';
  // Green ones wear the cool coat and the pale face of the runners, so nobody in a basket passes for goop.
  const color = green ? 0x4c8a3e : KIND[kind].color;
  const b = joint(name,parent,...position);
  ball(b,color,[0,.22,0],[.32,.47,.313],.15,9);
  const head = joint(name+'head',b,-.1,.83,0);
  ball(head,green ? 0xf0ebaa : color,[0,0,0],[.466,.424,.453],-.14,12);
  eyes(m,head,[-.287,.071,.281],.134,0x492136,name+'eyes');
  rod(head,0x3a1827,[[-.42,-.136,-.158],[-.472,-.089,0],[-.42,-.136,.158]],.021,.023,HIDE);
  rod(b,0x752c32,[[-.1,.05,-.275],[-.314,.23,0],[-.15,.48,.24]],.052,.055,HIDE);
  for (let j=-4;j<=4;j++) {
    const a = j*.36;
    leaf(head,color,[.02,.15,0],[.64,.12+.47*Math.cos(a),.61*Math.sin(a)],.105,[.2,1,Math.sin(a)]);
  }
  for (const s of sides) {
    rod(head,color,[[.03,.31,s*.13],[.22,.77,s*.25],[.63,.82,s*.55]],.042,.013,WOOL,4);
    rod(head,captain?0xb42264:0x422132,[[-.405,.148,s*.18],[-.35,.227,s*.31],[-.248,.241,s*.406]],.032,.02,WOOL);
    if(captain) leaf(head,0xfcbd67,[.57,.82,s*.49],[.86,.71,s*.64],.081,[0,1,0]);
    const hand = joint(name+'hand'+s,b,0,.39,s*.19);
    rod(hand,color,[[0,0,0],[-.1,.04,.3*s],[-.26,.24,.61*s]],.089,.061,WOOL);
    ball(hand,color,[-.26,.24,.6*s],[.083,.106,.093],0,7);
    for (let i=-1;i<2;i++) rod(hand,color,[[-.26,.24,.6*s],[-.27,.3+i*.12,.76*s]],.035,.016,WOOL,1);
    if (!captain) continue;
    // Stretched petal veil, stitched to bent twigs.
    const cape = joint('cape'+s,b,.02,.39,.1*s);
    const at=(u,v)=>[v*(1.88-u*.57),.28*Math.sin(v*2.5)-v*(.44+.14*u),(.18+u*1.14)*s*v];
    m.patch(cape,0xef79c2,WING,11,8,(u,v)=>[at(u,v),.6+.46*v]);
    for (let k=0;k<4;k++) {
      const path=Array.from({length:6},(_,i)=>at(k/3,i/5)), end=path[5];
      rod(cape,0x93412f,path,.036,.027,CORD,7);
      leaf(cape,0xedbc62,end,[end[0]+.24,end[1]-.15,end[2]],.07,[0,1,0]);
    }
  }
  return b;
}
