import * as T from 'three';
import { distanceLight, loud } from '../distance.js';
import { habit } from './habits.js';
import { SIZE, RED, AMBER, FAR } from '../../core/config.js';
import { V, PI, sin, cos, abs, clamp, hypot } from '../../core/math.js';
import { mold } from './puppets.js';
import { paint } from './workshop.js';
import { throwCoarse } from '../../skin/shadow.js';
import { struckLight } from '../struck.js';

const sides=[-1,1], tau=2*PI;
const beat=(t,start,len) => sin(PI*clamp((t-start)/len))**2;
const sole=-2/SIZE, NONE=habit({},0);

export function makeSmall({kind}) {
  const {near,far,joints}=mold(kind);
  const boss=kind==='captain', blue=kind==='glider', green=!boss&&!blue;
  const material=paint().clone(); material.userData={};
  const root=new T.SkinnedMesh(near,material);
  // A veil of transmitted light through the thin seed and wing membranes.
  // Blending the base colour here keeps the tiny bead eyes dark against moss.
  const gold={value:0};
  material.fog=false;
  material.customProgramCacheKey=()=>green?'moss':'petal';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float exposure; varying float vOpen;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vOpen=exposure;');
    shader.uniforms.uGold=gold;
    shader.fragmentShader='varying float vOpen; uniform float uGold;\n'+shader.fragmentShader
    .replace('#include <aomap_fragment>', `
      reflectedLight.indirectDiffuse *= vOpen;
      reflectedLight.indirectSpecular *= vOpen*vOpen;
      reflectedLight.directDiffuse *= mix(.35,1.,vOpen);
      reflectedLight.directSpecular *= vOpen;
    `)
    .replace('#include <opaque_fragment>', `
      bool membrane = vMapUv.y > 0.5 && vMapUv.x < 0.5;
      // Fibres catch a broad, soft grazing highlight. A thin membrane
      // transmits through its clear cells while dark veins block light.
      bool wool = vMapUv.y < 0.5;
      float rim = pow(1.-saturate(dot(normal,geometryViewDir)), 3.);
      if (wool) outgoingLight += vOpen*(diffuseColor.rgb*.13 + ${green?'vec3(.80,.95,1.)*rim*.62':'sqrt(diffuseColor.rgb)*rim*.44'});
      if (membrane) outgoingLight += diffuseColor.rgb * (.57+.28*rim);
      if (uGold > 0.) { // the same felt, dipped in gold: folds stay dark, the eyes stay eyes
        // Light divided by dye leaves the light alone, so green and white parts turn into the same metal.
        float dye = dot(diffuseColor.rgb, vec3(.35,.5,.15)), shine = clamp(dot(outgoingLight, vec3(.35,.5,.15)) / max(dye,.05), 0., 1.6);
        vec3 gilt = vec3(1.,.47,.035)*(.1+.5*shine)*(.4+.6*vOpen) + vec3(1.,.8,.36)*(.1*shine*shine*shine+.8*rim);
        outgoingLight = mix(outgoingLight, gilt*smoothstep(.004,.03,dye), uGold);
      }
      #include <opaque_fragment>
    `);
    struckLight(shader, material);
    distanceLight(shader, green?{glow:.34,rim:1,from:26}:{rim:1.1,from:26});
  };
  root.name=kind; throwCoarse(root);
  root.boundingSphere=new T.Sphere(V(),kind==='floater'?5:3.2);
  const b={}, inverse=new T.Quaternion();
  for (const [name,{parent}] of joints) {
    const bone=new T.Bone(); bone.name=name;
    (parent?b[parent]:root).add(bone); b[name]=bone;
  }
  const skeleton=new T.Skeleton(Object.values(b));
  root.bind(skeleton); root.scale.setScalar(SIZE);

  let spring=0, velocity=0, target=0;

  function pose(e,time) {
    root.geometry=e.d>36?far:near; gold.value=e.gold?1:0;
    const q=time+e.seed, rhythm=q%8;
    const drop=e.s==='fall', panic=drop||e.pull>0, fist=e.fist||0, sail=e.sail&&!panic, angry=e.s==='tell'||e.s==='whistle';
    // Seeing stars: hips on the ground, legs out in front, head on a slow circle.
    const daze=panic?0:Math.min(1,(e.daze||0)*3), seat=e.fist==null?0:daze;
    const wind=angry?clamp(e.s==='whistle'?e.whistle:e.wind)**2:0, jab=angry&&e.wind<0?clamp(-e.wind/.42)**3:0;
    const moving=!sail&&!blue&&!panic&&!angry&&hypot(e.v.x,e.v.z)>.1;
    const far01=loud(e), squad=e.squad&&e.squad.state!=='lost'?e.squad:null;
    const h=green&&!panic&&!angry&&!daze&&!fist?habit(e,rhythm):NONE;
    const running=moving?1:0, rush=e.rush&&moving?1:0;
    // Distance along the approach determines foot travel, even in a sticky puddle.
    // A squad counts from its own line, so all of them put down the same foot at the same time.
    const stride=1.72, cycle=moving?(e.d==null?time*hypot(e.v.x,e.v.z): squad?(e.hold??0)-e.d:-e.d)/SIZE/stride+(squad?0:e.seed):0;
    // At the line they bounce on their toes together, and get lower the longer the whistle blows.
    const ready=squad?.state==='march'&&!moving&&!angry&&!panic?1:0, crouch=ready*(squad?.captain?.whistle??0);
    const dive=blue&&e.s==='dive';
    const glance=(!moving||sail||blue)&&!dive&&!panic&&!angry?beat(rhythm,.65,1.53):0;
    const nod=(!panic&&!angry)?beat(rhythm,4.7,.62)+beat(rhythm,5.37,.46):0;
    // Bank through the approach, then tuck the wings for the last lunge.
    const approach=dive?clamp(1-(e.d??FAR)/FAR):0;
    const tuck=clamp((approach-.63)/.31);
    const flap=q*9.4, stroke=flap+.27*sin(flap);
    const flinch=e.flash*(2-e.flash);
    const yelp=panic?1:Math.max(flinch,fist*abs(sin(q*21)),.3*daze,e.s==='whistle'?.8:0,boss?abs(sin(8*q))**5:0);
    const swing=sin(q*3.1), kick=sin(q*22), legs=sin(tau*cycle);
    const tilt=(blue?(dive?1.12+.34*tuck+.09*sin(stroke):.035):
      panic?.32*kick:sail?-.08+(.16+.2*far01)*swing:.21*running+.19*rush-.38*wind+.65*jab)-.24*flinch+h.lean+.3*crouch;
    const hip=blue?-.034:boss?-.531:-.183;
    const bounce=running*((.072*sin(2*tau*cycle+.42)-.061)*(1+1.4*far01)+h.skip*abs(legs))+ready*(1-crouch)*.17*abs(sin(time*7.5))-.24*crouch-h.low;
    const height=hip-.62*seat*Number(!blue)+bounce-.21*wind-.09*flinch+.014*sin(q*4)+(sail?.13*swing:blue?-(.11+.14*far01)*cos(flap-.52)*(1-tuck):0);
    b.body.position.set(0,height,0);
    b.body.rotation.set(blue?.36*swing*(1-tuck):panic?.47*kick:sail?(.24+.2*far01)*swing:(.1+.16*far01)*legs,h.turn,tilt);
    b.head.position.set(-.045,boss?1.198:1.136,0);
    b.head.rotation.set(.24*glance+.067*swing+.29*flinch,glance*(blue?.98:.66)-.1*legs,
      -.239-.84*tilt+.28*nod-(panic?.47:0)+.17*wind-.25*flinch+(blue?.31*glance:0));
    b.head.rotation.y+=h.look; b.head.rotation.x+=daze*.34*sin(q*7)-fist*.1*sin(q*31);
    b.head.rotation.z+=daze*.26*cos(q*7);
    b.crest.rotation.set(0,.1*swing,.09*swing-.18*wind+running*(.06+.2*far01)*sin(2*tau*cycle-.7));
    b.mouth.position.x=.006*yelp;
    b.mouth.scale.set(1,1+2.4*yelp+1.1*wind,1);
    const blink=panic?1:Math.max(.065,1-.62*daze-1.25*beat(q%3.4,2.48,.21));
    material.emissive.set(jab?RED:AMBER);
    material.emissiveIntensity=jab*.65+wind*.24;
    target=.4*tilt-.11*legs+e.flash*.6+.13*kick*Number(panic);
    if(b.pack) b.pack.scale.setScalar(e.kind==='runner'&&!drop?1:.0001);
    if(boss) b.cape.rotation.z=.105+.38*running+.176*swing+.79*e.pull;
    for (const s of sides) {
      const eye=b['eye'+s];
      eye.position.set(boss?-.493:blue?-.404:-.381,boss?.109:.084,s*(boss?.301:blue?.223:.216));
      eye.rotation.y=s*.55; eye.scale.set(1,blink*(1+.33*yelp),1);
      if(blue) {
        const wing=b['wing'+s];
        wing.position.set(0,.682,s*.304);
        wing.rotation.set(-s*(.079+(.41+.2*far01)*sin(stroke)*(1-.83*tuck)+.29*flinch+.53*e.pull-(e.fist!=null&&s===1?.75:0)),
          s*(.15+.44*tuck+.67*e.pull+.11*cos(stroke)),dive?-.94-.22*tuck:0);
        for(const i of [2,3]) {
          const key='bell'+s+':'+i;
          b[key].position.set(...joints.get(key).pivot);
          b[key].rotation.set(.34*sin(flap-.45*i),0,.24*swing);
        }
        b['tail'+s].position.set(0,-.221,s*.086);
        b['tail'+s].rotation.set(.091*sin(q*4+s),0,.15+.19*sin(flap-1.2+s*.4)+e.pull*kick);
        continue;
      }
      if (boss) {
        b['antenna'+s].position.set(0,.322,s*.121);
        b['antenna'+s].rotation.set(s*(.23*sin(q*5+s)+.65*yelp),0,.1*swing);
        b.cape.position.y=.77;
      }
      const arm=b['arm'+s], elbow=b['elbow'+s], hand=b['hand'+s];
      const hold=s===1&&sail, point=boss&&s===1&&!panic;
      arm.position.set(0,.625,s*(boss?.344:.279));
      arm.rotation.set(-s*(hold?1.18:panic?(boss?2.71:green&&e.kind==='floater'?2.28:1.51)+.59*s*kick:
        point?1.24+.49*nod:boss?1.03:.51),0,
        hold?-.11:panic?.74*sin(q*22+s*1.2):point?-.31-.47*yelp:(.84+.55*far01+h.swagger)*s*legs+.68*wind-1.35*jab+.44*flinch);
      if(boss&&s===1&&squad?.state==='march'&&moving) arm.rotation.z=-2.1+.55*sin(2*tau*cycle); // beats time for the squad
      if(h.arms[s]!==undefined&&!hold) arm.rotation.set(-s*.5,0,h.arms[s]);
      if(fist&&s===1) arm.rotation.set(s*.42*fist,0,-2.5*fist+.5*sin(q*27));
      if(seat) arm.rotation.z+=.9*seat;
      if(e.cake&&!seat) arm.rotation.set(s*.22,0,-2.85+.05*sin(q*7)); // both hands under the cake
      elbow.position.y=-.43;
      elbow.rotation.set(hold?-1.76:0,0,hold?.08:panic?-.41:-.12-.64*running-.91*wind);
      hand.position.y=-.44;
      hand.quaternion.identity();
      if(hold) hand.quaternion.copy(elbow.quaternion).invert().multiply(inverse.copy(arm.quaternion).invert()).multiply(inverse.copy(b.body.quaternion).invert());
      // Two-link legs, equal links. Stance occupies half of each foot cycle.
      const thigh=b['thigh'+s], shin=b['shin'+s], foot=b['foot'+s];
      const phase=((cycle+(s>0?.5:0))%1+1)%1, lift=phase>.5?-sin(tau*phase):0;
      let x=running*stride*(phase<=.5?phase-.25:.25*cos(tau*(phase-.5)));
      let y=sole+.087+running*lift*((e.stuck?.39:.24)*(1+.9*far01)+h.knees);
      if(sail||panic) {
        x=(.25+h.pedal)*sin(q*(4+7*h.pedal)+s*(1+h.pedal))+(panic?.39*s*kick:.04);
        y=height-.97+(panic?.29*s*cos(q*22):.097*sin(q*3+s));
      }
      if(seat&&!running) { x-=.62*seat; y+=.06*seat; }
      const length=boss?.453:.616;
      if(panic||sail) y=Math.max(y,height-Math.sqrt(4*length*length-x*x));
      const dy=height-y;
      const fold=Math.acos(clamp(hypot(x,dy)/(2*length)));
      thigh.position.set(0,height,s*(boss?.227:.199));
      thigh.rotation.z=Math.atan2(x,dy)-fold;
      shin.position.y=-length; shin.rotation.z=2*fold;
      foot.position.set(x,y,thigh.position.z);
      foot.rotation.set(0,s*.25,sail||panic?.51+.33*swing:lift*.51);
    }
    if(kind==='floater') for(let i=0;i<5;i++) {
      const seed=b['seed'+i];
      // Airborne acid cuts set vy to -8. Stagger the five broken stems from
      // that instant without remembering any simulation time on the actor.
      const snap=drop&&e.kind==='floater'?clamp(((-8-(e.vy??-16))/26-i*.032)/.12):1;
      const open=sail?1:1-snap;
      seed.scale.setScalar(Math.max(.0001,open));
      seed.rotation.x=.106*sin(q*3.1-.35-i*.12)+.14*glance+(1-open)*(i-2);
      seed.rotation.z=.084*sin(q*3.1-.86)+.041*sin(q*7+i);
      seed.position.y=drop?snap*.6:0;
    }
  }

  function tick(dt) {
    const h=clamp(dt,0,.04);
    velocity+=h*(125*(target-spring)-15*velocity);
    spring+=velocity*h;
    if(blue) for(const s of sides) {
      b['tail'+s].rotation.z+=spring;
      for(const i of [2,3]) b['bell'+s+':'+i].rotation.z+=spring;
    }
    else if(boss) b.cape.rotation.z+=spring;
    else b.crest.rotation.z-=spring;
  }
  return {root,parts:b,pose,tick,dispose(){skeleton.dispose();material.dispose();}};
}
