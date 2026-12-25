// What every spot of him is made of, as formulas of its place on the toy. Nothing here is a picture:
// ask at any size and it is sharp. `Skin skin()` gives colour, height, roughness, metal, lacquer and
// the direction of brushing. bake.js asks once per texel while the page loads.
import { SOFT } from './soft.js';
import { METAL } from './metal.js';
export const KINDS = ['vinyl', 'white', 'enamel', 'band', 'rubber', 'steel', 'chrome', 'wire', 'socket', 'dark'];
export const NODES = ['body', 'head', 'bootL', 'bootR', 'handL', 'handR', 'coil'];
export const SCARS = 96;
export const NOISE = `
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s/.97;}
float ridge(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*(1.-abs(noise(p)*2.-1.));p=p*2.1+9.7;a*=.5;}return s/.94;}
// Hairlines: thin arcs strewn about, each cell with one of its own direction, length and depth.
float hairs(vec3 p,float size,float thin,float seed){float best=0.;vec3 q=p*size,i=floor(q);
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){vec3 k=i+vec3(a,b,c),r=h3(k+seed),t=normalize(h3(k*1.7+seed+4.)-.5+1e-4);
    vec3 d=q-k-r;float l=dot(d,t);d-=t*l;d+=cross(t,vec3(.6,.8,.1))*l*l*.35*(r.x-.5);float w=thin*(.5+r.y);
    best=max(best,smoothstep(w,w*.25,length(d))*smoothstep(.75*r.z+.15,.1,abs(l))*(.25+.75*r.x*r.x));}
  return best;}
// Pits and nicks: a cell may hold one, with a ragged border.
vec2 pits(vec3 p,float size,float share,float seed){vec3 q=p*size,i=floor(q);float best=0.,id=0.;
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){vec3 k=i+vec3(a,b,c),r=h3(k+seed);if(h1(k*1.3+seed+7.)>share)continue;
    vec3 d=(q-k-r)*(1.+1.4*h3(k+seed+2.));float e=1.-length(d)/(.12+.30*r.x*r.y);e+=.35*(noise(q*5.)-.5);if(e>best){best=e;id=r.z;}}
  return vec2(clamp(best,0.,1.),id);}
`;
export const FIELDS = `
${NOISE}
struct Skin{vec3 col;float high;float rough;float metal;float coat;float coatRough;float brush;float worn;};
uniform vec4 sA[${SCARS}],sB[${SCARS}],sC[${SCARS}],sD[${SCARS}];uniform int sN;
uniform float uWear;
// A stroke from A over M to B: distance to it, and how far along.
vec2 stroke(vec3 p,vec3 n,vec3 a,vec3 m,vec3 b){a-=n*dot(a-p,n);m-=n*dot(m-p,n);b-=n*dot(b-p,n);vec3 u=m-a,v=b-m;float s=clamp(dot(p-a,u)/dot(u,u),0.,1.),t=clamp(dot(p-m,v)/dot(v,v),0.,1.);
  float d=length(p-a-u*s),e=length(p-m-v*t);return d<e?vec2(d,s*.5):vec2(e,.5+t*.5);}
struct Scars{float cut;float lip;float scrape;float dent;float chip;float print;float smear;};
// Every scar was put there on purpose (scars.js). Kinds: 0 cut, 1 scrape, 2 dent, 3 chip, 4 fingerprint, 5 scuff mark.
Scars scars(vec3 p,vec3 n,float node){Scars s=Scars(0.,0.,0.,0.,0.,0.,0.);
  for(int i=0;i<sN;i++){if(abs(sA[i].w-node)>.1)continue;vec3 a=sA[i].xyz,b=sB[i].xyz,m=sC[i].xyz;float w=sB[i].w,power=sC[i].w,kind=sD[i].x,seed=sD[i].y;
    float reach=w*(kind<.5?4.:2.)+.05;if(length(p-m)>length(b-a)*.75+reach+.1)continue;
    vec3 q=p+(vec3(noise(p*8.+seed),noise(p*8.+seed+31.),noise(p*8.+seed+77.))-.5)*w*(kind<.5?.5:.4)+(vec3(noise(p*70.+seed),noise(p*70.+seed+5.),noise(p*70.+seed+9.))-.5)*w*(kind<.5?.10:.3);vec2 d=stroke(q,n,a,m,b);
    if(kind<.5){float taper=sin(3.14159*clamp(d.y*.94+.03,0.,1.));taper=pow(taper,.75)*(.86+.28*noise(vec3(d.y*7.,seed,1.)));float r=d.x/(w*max(taper,.05));
      s.cut=max(s.cut,smoothstep(1.,.1,r)*power*step(.06,taper));s.lip=max(s.lip,smoothstep(.75,1.15,r)*smoothstep(1.9,1.25,r)*power*smoothstep(.1,.5,taper));}
    else if(kind<1.5){vec3 t=normalize(b-a),o=normalize(cross(n,t));float across=dot(p-a,o),run=dot(p-a,t);
      float body=smoothstep(w,w*.35,d.x)*smoothstep(0.,.12,d.y)*smoothstep(1.,.7,d.y);
      float line=0.;for(int k=0;k<3;k++){float f=40.+20.*float(k);float c=noise(vec3(across*f,run*(2.2+float(k)*1.4),seed+float(k)*9.));line=max(line,smoothstep(.62,.80,c)*(.5+.5*noise(vec3(across*f*.4,run*9.,seed))));}
      s.scrape=max(s.scrape,body*line*power);s.smear=max(s.smear,body*power*.5);}
    else if(kind<2.5){vec3 dm=p-m;dm-=n*dot(dm,n);float r=length(dm)/w;s.dent=max(s.dent,power*exp(-r*r*2.6));}
    else if(kind<3.5){float e=1.-d.x/w+(noise(p*34./(w*10.+.4)+seed)-.5)*1.1+(noise(p*95.+seed)-.5)*.35;s.chip=max(s.chip,smoothstep(.12,.30,e)*power);}
    else if(kind<4.5){vec3 t=normalize(b-a),o=normalize(cross(n,t));vec2 v=vec2(dot(p-m,o),dot(p-m,t))/w;float r=length(v*vec2(1.25,1.));
      // Real ridges: loops around a core, bent by noise, broken by pores, pressed unevenly.
      vec2 c=v-vec2(.05,-.18);float loop=length(c*vec2(1.5,1.)+vec2(0.,.35*c.x*c.x))+.16*(noise(vec3(v*2.2,seed))-.5);
      float lines=.5+.5*sin(loop*62.);lines=smoothstep(.35,.75,lines)*(.55+.45*smoothstep(.25,.5,noise(vec3(v*24.,seed))));
      s.print=max(s.print,lines*smoothstep(1.,.72,r+.25*(noise(vec3(v*2.5,seed+5.))-.5))*power);}
    else{float body=smoothstep(w,w*.2,d.x+(noise(p*vec3(40.)+seed)-.5)*w)*smoothstep(0.,.2,d.y)*smoothstep(1.,.75,d.y);s.smear=max(s.smear,body*power*(.4+.6*noise(p*60.)));}
  }return s;}
${SOFT}
${METAL}
Skin skin(vec3 p,vec3 n,float kind,float node,float edge,float open,vec3 axis){
  Skin k;k.coat=0.;k.coatRough=.1;k.brush=0.;k.metal=0.;k.high=0.;k.worn=0.;
  float seed=node*13.;vec3 q=p+seed;
  Scars s=scars(p,n,node);s.cut*=uWear;s.lip*=uWear;s.scrape*=uWear;s.dent*=uWear;s.chip*=uWear;s.print*=uWear;s.smear*=uWear;
  float up=n.y,rim=max(edge,0.),tuck=max(1.-open,0.)*(kind>.5&&kind<1.5?.12:1.);
  float cloud=fbm(q*1.3),fine=fbm(q*9.),grit=noise(q*120.),low=fbm(q*4.);
  // Handling: greasy clouds, and very fine swirls that only show inside a highlight.
  float grease=.6*smoothstep(.50,.76,fbm(q*2.6+3.))*uWear,swirl=(hairs(q,9.,.016,1.)*.7+hairs(q,21.,.02,2.)*.5)*uWear;
  float dirt=smoothstep(.30,.80,tuck+.25*(fine-.5))*uWear,dust=smoothstep(.35,1.,up)*smoothstep(.45,.70,fbm(q*5.+8.))*uWear;
  if(kind>4.5&&kind<7.5)k=metals(k,p,n,q,axis,kind,node,seed,s,rim,tuck,up,cloud,fine,grit,low);
  else if(kind<8.5){k=softs(k,p,n,q,axis,kind,node,seed,s,rim,tuck,up,cloud,fine,grit,low,grease,dust,dirt);}
  else{k.col=vec3(.004,.0035,.005);k.rough=.75;}
  // What settles on everything.
  k.col=mix(k.col,mix(k.col*.45,vec3(.050,.038,.036),.35),dirt*(k.metal>.5?.25:.55));k.rough+=dirt*.20;k.coat*=1.-dirt*.5;
  k.col=mix(k.col,vec3(.27,.245,.24),dust*.055);k.rough+=dust*.10;k.coatRough+=dust*.10;
  k.rough+=grease*.045+s.print*.13+swirl*.10;k.coatRough+=grease*.07+s.print*.26+swirl*.16+s.scrape*.25;
  k.high-=s.dent*.034+swirl*.00035;
  k.rough=clamp(k.rough,.06,1.);k.coatRough=clamp(k.coatRough,.03,1.);k.metal=clamp(k.metal,0.,1.);k.coat=clamp(k.coat,0.,1.);return k;}
`;
