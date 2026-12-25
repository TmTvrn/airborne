// What every spot of a bully is made of, as formulas of its place on the toy (the hero's method, hero-v2/skin).
// Kinds: painted cast metal (red, blue, yellow), satin black (black), bare metals, and holes.
import { NOISE, FIELDS as HERO } from '../../hero-v2/skin/fields.js';
import { ENAMEL } from './enamel.js';
import { METAL } from './metal.js';
export const KINDS = ['red', 'blue', 'yellow', 'black', 'steel', 'chrome', 'brass', 'ink', 'dark'];
export const METALS = new Set(['steel', 'chrome', 'brass']);
export const SCARS = 96;
export { NOISE };
// The struct, the scars and their strokes are the hero's; only the paint is new.
const SHARED = HERO.slice(HERO.indexOf('struct Skin'), HERO.indexOf('return s;}') + 'return s;}'.length);
export const FIELDS = `
${NOISE}
${SHARED}
${ENAMEL}
${METAL}
// p place in the part's own node, n smooth normal, kind index into KINDS, node index of the joint, edge 0..1 on bevels, open 0..1 how much sky,
// axis the way a turned part was turned (0 if none).
Skin skin(vec3 p,vec3 n,float kind,float node,float edge,float open,vec3 axis){
  Skin k;k.coat=0.;k.coatRough=.1;k.brush=0.;k.metal=0.;k.high=0.;k.worn=0.;k.rough=.5;k.col=vec3(.5);
  float seed=node*13.;vec3 q=p+seed;Scars s=scars(p,n,node);
  s.cut*=uWear;s.lip*=uWear;s.scrape*=uWear;s.dent*=uWear;s.chip*=uWear;s.print*=uWear;s.smear*=uWear;
  float up=n.y,rim=max(edge,0.),tuck=max(1.-open,0.);
  float cloud=fbm(q*1.3),fine=fbm(q*9.),grit=noise(q*120.),low=fbm(q*4.);
  if(kind<3.5)k=enamels(k,p,n,q,kind,node,seed,s,rim,tuck,up,cloud,fine,grit,low);
  else if(kind<6.5)k=metals(k,p,n,q,axis,kind,node,seed,s,rim,tuck,up,cloud,fine,grit,low);
  else if(kind<7.5){k.col=vec3(.010,.009,.010);k.rough=.55;k.coat=.25;k.coatRough=.3;} // the cut-outs of the face
  else{k.col=vec3(.004,.0035,.005);k.rough=.75;}
  float dust=smoothstep(.35,1.,up)*smoothstep(.45,.70,fbm(q*5.+8.))*uWear;
  k.col=mix(k.col,vec3(.27,.245,.24),dust*.05);k.rough+=dust*.10+s.print*.12;k.coatRough+=dust*.10+s.print*.24+s.scrape*.25;k.high-=s.dent*.034;
  k.rough=clamp(k.rough,.06,1.);k.coatRough=clamp(k.coatRough,.03,1.);k.metal=clamp(k.metal,0.,1.);k.coat=clamp(k.coat,0.,1.);return k;}
`;
