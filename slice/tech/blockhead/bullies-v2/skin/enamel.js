// The painted half: thick enamel on cast metal that has been knocked about for years. Red, blue, yellow, and satin black (rubber where a mark says so).
// Everything about chips hangs on one number, `g`: how far a spot lies inside a chip. Below 0 paint, from 0 the pale primer, from `rimOf` the bare iron.
// The sheet keeps `g` (as k.worn), and the live half draws the border of each chip anew from it, sharp at any distance.
const SHARED = `
// Each color deep where the paint is thick (0) and livelier where it is thin (1).
vec3 toneOf(float kind,float c){return kind<.5?mix(vec3(.400,.0040,.0045),vec3(.620,.0120,.0080),c):kind<1.5?mix(vec3(.0058,.0330,.190),vec3(.0120,.0630,.350),c):kind<2.5?mix(vec3(.840,.385,.0030),vec3(.960,.500,.0065),c):mix(vec3(.0085,.0080,.0090),vec3(.021,.020,.021),c);}
const vec3 PRIMER=vec3(.60,.515,.405),IRON=vec3(.125,.082,.054),BRIGHT=vec3(.62,.58,.52);`;
export const ENAMEL = `
// The hero's noise, value for value, said in fewer words: from here on every call means this one.
float vnoise(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 x=fract((i.x+vec2(0.,1.))*.1031),y=fract((i.y+vec2(0.,1.))*.1030),z=fract((i.z+vec2(0.,1.))*.0973);
  vec4 X=x.xyxy,Y=y.xxyy,s=2.*X*Y+33.33*(X+Y);vec2 t=z*(z+33.33);vec4 a=s+t.x,b=s+t.y;a=fract((X+Y+2.*a)*(z.x+a));b=fract((X+Y+2.*b)*(z.y+b));a=mix(a,b,f.z);a.xy=mix(a.xy,a.zw,f.y);return mix(a.x,a.y,f.x);}
float vfbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vnoise(p);p=p*2.03+17.1;a*=.5;}return s/.97;}
#define noise vnoise
#define fbm vfbm
${SHARED}
// All the noise a spot needs, asked in ONE loop: n single values at the points at[], and three clouds (scale, offset). A card's compiler
// copies every call it meets, and copies are what makes a page wait.
struct Strew{float at[16];vec3 f;};
Strew strew(vec3 q,vec3 at[16],int n,vec2 a,vec2 b,vec2 c){Strew o;o.f=vec3(0.);vec3 e;float s=.5;
  for(int i=0;i<n+15;i++){int j=i-n,m=j/5;vec2 t=m==0?a:m==1?b:c;if(j>=0){if(j%5==0){e=q*t.x+t.y;s=.5;}else{e=e*2.03+17.1;s*=.5;}}
    float v=noise(j<0?at[i]:e);if(j<0)o.at[i]=v;else o.f[m]+=s*v/.97;}
  return o;}
struct Put{float knock;float bleed;float crush;float crease;float rubber;float drip;float cut;};
// The marks of marks.js that only painted parts know.
Put placed(vec3 p,vec3 n,float node){Put o=Put(0.,0.,0.,0.,0.,0.,0.);vec3 fp=fwidth(p);float px=max(fp.x,max(fp.y,fp.z));
  for(int i=0;i<sN;i++){bool own=abs(sA[i].w-100.-node)<.1;if(!own&&(sD[i].x>.5||abs(sA[i].w-node)>.1))continue; // cuts are drawn here once more, evenly, never thinner than the sheet can hold
    vec3 a=sA[i].xyz,b=sB[i].xyz,m=sC[i].xyz;float w=sB[i].w,power=sC[i].w,kind=sD[i].x,seed=sD[i].y;
    if(kind<.5||kind>8.5&&kind<9.5){if(length(p-m)>length(b-a)*.75+w*2.+.1)continue;vec2 d=stroke(p,n,a,m,b);
      if(kind<.5){float taper=pow(sin(3.14159*clamp(d.y*.94+.03,0.,1.)),.75),r=max(w*.8,px*1.3);o.cut=max(o.cut,power*(taper*1.15-d.x/r));}
      else{float f=d.x/(w*(d.y>.93?1.:.55+.3*d.y));o.drip=max(o.drip,power*sqrt(max(0.,1.-f*f))*smoothstep(0.,.35,d.y));}}
    else if(kind<6.5){vec3 d=vec3(length(p-a),length(p-b),length(p-m))/w;float e=min(d.x,min(d.y,d.z));o.knock=max(o.knock,power*(1.-smoothstep(.15,1.,e)));}
    else if(kind<8.5){bool tear=kind>7.5;vec3 t=b-a,v=p-a,u,at[4];float l=max(length(t),1e-4),x=0.,y=0.,r=0.;t/=l;
      if(tear){v-=n*dot(v,n)*.6;r=length(v)/w;if(r>3.2)continue;u=v/max(length(v),1e-4);at=vec3[4](p/w*3.1+seed,p/w*11.,u*9.+seed*3.,mix(p/w*1.15,u*2.1+r*.8,.3*smoothstep(.12,.55,r))+seed);}
      else{y=dot(v,t)/l;v-=t*y*l;v-=n*dot(v,n);if(y<-.1||y>1.1||length(v)>w*3.)continue;x=dot(v,normalize(cross(n,t)))/w;at=vec3[4](vec3(x*3.4+y*1.2,seed,7.),vec3(x*2.6,seed,3.),vec3(y*3.,seed,1.),vec3(0.));}
      vec3 z,e=at[3];float fold=0.,f=.5;for(int c=0;c<(tear?7:3);c++){float h=noise(c<3?at[c]:e);if(c<3)z[c]=h;else{fold+=f*(1.-abs(h*2.-1.))/.94;f*=.5;e=e*2.1+9.7;}}
      if(tear){r+=(z.x-.5)*.75+(z.y-.5)*.28;o.crush=max(o.crush,power*smoothstep(1.12,.92,r));o.crease=max(o.crease,smoothstep(1.35,.2,r)*(.35+.65*fold));
        float ray=smoothstep(.80,.90,z.z)*smoothstep(1.7+z.x,.9,r);o.knock=max(o.knock,.92*ray*power*step(.9,r));}
      else{ // several thin runs side by side, each as long as it likes
        x+=(z.z-.5)*.5;float end=.45+.75*z.y;o.bleed=max(o.bleed,power*smoothstep(.12+.35*y,.62,z.x)*smoothstep(1.3,.45,abs(x)*(1.+.5*y))*smoothstep(end,end*.25,y)*smoothstep(-.1,.02,y));}}
    else{vec3 e=step(a-.02,p)*step(p,b+.02);o.rubber=max(o.rubber,e.x*e.y*e.z);}
  }return o;}
// Broken flakes: small crooked polygons, at most one per cell. Above 0 inside, 1 in the middle.
float flakes(vec3 p,float size,float share,float seed){vec3 q=p*size,i=floor(q-.5);float best=-1.;
  for(int k=0;k<8;k++){vec3 c=i+vec3(k&1,(k>>1)&1,k>>2),r=h3(c+seed);if(h1(c*1.3+seed+7.)>share)continue;vec3 d=q-c-.5-(r-.5)*.5,a=normalize(h3(c+seed+11.)-.5),b=normalize(cross(a,r-.31)),t=cross(a,b);
    float x=dot(d,a),y=dot(d,b),z=dot(d,t),R=.11+.34*r.x*r.y;best=max(best,1.-max(max(abs(x),abs(y)*(1.+r.z)),max(abs(z)*.8,abs(x+y+z)*.72))/R);}
  return best;}
// Scratches, three or four side by side from one scrape, bent a little, each its own length. Never thinner than the sheet can hold.
float bundle(vec3 p,vec3 n,float size,float gap,float share,float seed){vec3 q=p*size+seed,i=floor(q-.5),fq=fwidth(q);float px=max(fq.x,max(fq.y,fq.z)),best=0.;
  for(int k=0;k<8;k++){vec3 c=i+vec3(k&1,(k>>1)&1,k>>2);if(h1(c*1.3+seed+2.)>share)continue;vec3 r=h3(c+seed+5.),g=h3(c*1.7+seed+9.),d=q-c-.5-(r-.5)*.4,t=g-.5;t-=n*dot(t,n);float l=length(t);t/=l+1e-4;float v=dot(d,t),off=abs(dot(d,n));if(l<.12||off>.42)continue;
    float x=(dot(d,cross(n,t))+v*v*(r.y-.5)*.7)/gap,L=clamp(floor(x+.5),-1.,2.);vec3 h=h3(vec3(L*7.+3.,r.xy*71.));float w=.10+.16*h.y*h.y,wide=max(w,px*.75/gap),e=abs(x-L-(h.x-.5)*.6),far=.12+.34*r.z*(.5+.5*h.x);
    best=max(best,smoothstep(wide,wide*.25,e)*(w/wide)*smoothstep(far,far*.4,abs(v+(h.z-.5)*.22))*smoothstep(.42,.25,off)*step(.25,h.z)*(.25+.75*fract(h.y*29.)));}
  return best;}
vec3 flakes3(vec3 q,vec3 size,vec3 share,vec3 seed){vec3 o;for(int i=0;i<3;i++)o[i]=flakes(q,size[i],share[i],seed[i]);return o;}
vec4 bundles(vec3 q,vec3 n,vec4 size,vec4 gap,vec4 share){vec4 o;for(int i=0;i<4;i++)o[i]=bundle(q,n,size[i],gap[i],share[i],1.+float(i)*7.);return o;}
// Where somebody took hold of him: x the greasy oval, y its ridges.
vec2 touches(vec3 p,vec3 n,float size,float share,float seed,vec2 w){vec3 q=p*size,i=floor(q-.5);vec2 best=vec2(0.);
  for(int k=0;k<8;k++){vec3 c=i+vec3(k&1,(k>>1)&1,k>>2);if(h1(c*1.3+seed+7.)>share)continue;vec3 r=h3(c+seed),d=q-c-.5-(r-.5)*.5,t=r-.5;t-=n*dot(t,n);t=normalize(t+1e-4);d-=n*dot(d,n)*.5;float l=dot(d,t),e=length(d-t*l*.35);
    float m=smoothstep(.36,.22,e+.08*(w.x-.5))*(.4+.6*r.z)*smoothstep(.25,.5,w.y);if(m>best.x)best=vec2(m,m*smoothstep(-.3,.5,sin(length(d+t*(.42+.3*r.x))*96.+9.*w.y)));}
  return best;}
Skin enamels(Skin k,vec3 p,vec3 n,vec3 q,float kind,float node,float seed,Scars s,float rim,float tuck,float up,float cloud,float fine,float grit,float low){
  Put o=placed(p,n,node);vec3 fp=fwidth(p);float px=max(fp.x,max(fp.y,fp.z));bool black=kind>2.5,yellow=kind>1.5&&!black;float rub=black?o.rubber:0.;
  // ---- how far inside a chip
  Strew S=strew(q,vec3[16](q*1.45+5.,q*52.,q*2.3+21.,q*8.5+31.,q*4.,q*13.+7.,q*31.,q*60.,q*9.+40.,q*7.+70.,q*38.,q*17.,q*11.6,q*7.3,vec3(q.x*17.,q.y*1.3,q.z*17.),q),15,vec2(13.,3.),vec2(2.2,30.),vec2(5.2,60.));
  float where=smoothstep(.44,.66,S.at[0]*.62+low*.42),rag=S.f.x-.5+.16*(S.at[8]-.5),bite=S.at[1]-.5,wearing=black?.60:yellow?.95:1.;
  float crest=smoothstep(.62,1.,rim),edge=rim*(.10+.08*where)*wearing+crest*(.385+.22*where)*wearing+o.knock*(.27+.52*crest)*(black?.6:1.)+rag*.66+bite*.17-.735;
  // Knocks on the faces: crooked flakes, big ones rare, small ones in loose swarms.
  float swarm=smoothstep(.50,.70,S.at[2]*.8+.2*fine);vec3 K=flakes3(q,vec3(3.9,14.7,27.),vec3(0.,black?.02*swarm:(yellow?.003:.006)+(yellow?.03:.07)*swarm,black?.03*swarm:.004+(yellow?.05:.11)*swarm+(.12+.40*where)*smoothstep(.05,.5,rim)),vec3(3.,9.,15.));
  float hit=max(-1.,max(K.y*.50+bite*.22-.02,K.z*.36-.03));
  float g=max(edge,min(hit*.62-.012,.055+.12*rim));if(!black)g=max(g,min((fine*.5+S.at[8]*.22+.16*where+.10*S.at[10]-.50)*1.6,.032)-.5*smoothstep(.95,.70,rim)); // worn to a hairline of primer along the crest
  g=max(g,max(s.chip*.5-.10+bite*.1,o.cut*.27-.06));g=max(g,o.crush*.6-.12);g=mix(-.3,g,step(.01,uWear));if(rub>.5)g=min(g,-.12);
  float aa=clamp(px*9.,.015,.16),rimw=.035+.13*smoothstep(.35,.75,S.at[3])*(1.-.6*o.knock),prim=smoothstep(-aa*.5,aa*.5,g),bare=smoothstep(-aa*.5,aa*.5,g-rimw),lip=smoothstep(-.11,-.01,g)*(1.-prim)*(.35+.65*rim);
  // ---- the paint itself
  float thin=clamp(.50+1.1*(cloud-.5)+.30*(low-.5)+.30*rim-.35*tuck,0.,1.);k.col=toneOf(kind,thin)*(.95+.10*fine);
  k.rough=.40+.08*(low-.5);k.coat=.92;k.coatRough=.06+.08*smoothstep(.35,.75,low);
  // Cast metal under it is never quite even; the enamel on top flows into a fine orange peel.
  k.high=(S.at[4]-.5)*.0036+(S.at[5]-.5)*.0006+(S.at[6]-.5)*.0005+o.drip*.020;
  if(black){k.coat=.30;k.coatRough=.30+.12*fine;k.rough=.50+.12*(fine-.5);k.high+=(grit-.5)*.0004;}
  // Rubbed dull: handled patches where the gloss has gone and the color turned a little milky.
  float dull=smoothstep(.50,.72,S.f.y*.72+.28*fine+.10*where-(yellow?.05:0.))*uWear;
  k.col=mix(k.col,k.col*.80+(yellow?vec3(.150,.075,.001):kind<.5?vec3(.060,.001,.001):vec3(.001,.005,.020)),dull*(black?.55:yellow?.15:.38));k.coat*=1.-.38*dull;k.coatRough+=.16*dull;k.rough+=.12*dull;
  // The bevels are polished by years of hands: thinner, lighter paint.
  float wax=rim*(1.-prim)*(1.-.5*dull);k.col*=1.+.34*wax;k.col+=(black?vec3(.014):yellow?vec3(.03,.03,.02):vec3(.034,.032,.030))*wax*(.4+1.2*fine);
  // Scratches in bundles, and the raked patches of a fall. Most only mark the gloss, the strongest show the primer.
  float many=.35+.9*swarm;vec4 B=bundles(q,n,vec4(1.7,3.3,6.1,5.),vec4(.035,.06,.10,.06),vec4(.55,.45,.20+.45*swarm,.7));
  float line=clamp((B.x+B.y+B.z)*1.25*many,0.,1.)*uWear*(1.-prim),deep=smoothstep(.52,.80,line);
  k.col=mix(k.col,yellow?k.col*vec3(.50,.36,.30):black?vec3(.085,.080,.078):k.col*1.5+vec3(.055,.045,.050),line*.60);k.col=mix(k.col,yellow?vec3(.17,.075,.018):PRIMER*.72,deep*.70);
  k.coat*=1.-line*.6;k.coatRough+=line*.22;k.rough+=line*.12;k.high-=line*.0013+deep*.0012;
  k.col=mix(k.col,yellow?k.col*vec3(.62,.50,.42):k.col*1.25+vec3(.06,.055,.055),clamp(s.scrape*.75+s.smear*.18,0.,1.)*(1.-prim));k.coat*=1.-s.scrape*.7;k.rough+=s.scrape*.15;k.high-=s.scrape*.0016;
  // Oily hands: nothing to see but in the highlight.
  vec2 hand=touches(q,n,2.9,.34,23.,vec2(S.at[12],S.at[13]))*uWear*(1.-prim);k.coatRough+=hand.x*.07+hand.y*.13;k.coat*=1.-.10*hand.y;k.rough+=hand.x*.04;
  if(rub>.5){k.col=mix(vec3(.018,.0165,.016),vec3(.036,.033,.031),fine);float walked=smoothstep(.35,.95,rim+.5*(fine-.5))*uWear;k.col=mix(k.col,vec3(.085,.074,.064),walked*.65+line*.4);k.rough=.80+.10*(fine-.5)-.10*walked;k.coat=.04;k.coatRough=.5;k.high+=(S.at[7]-.5)*.0011-walked*(grit-.3)*.0012;}
  // ---- where it is gone: a raised lip of paint, pale primer, then iron, dark in the pits, bright where it still gets rubbed, with a little rust
  float shine=smoothstep(.40,.60,S.at[8]*.52+.38*rim+.16*fine+.10*(grit-.5)-.05),rust=smoothstep(.55,.70,S.f.z*.85+.15*grit+.10*tuck);
  k.col*=1.-lip*.22;k.high+=lip*.0014;
  vec3 pale=black?vec3(.150,.140,.130):PRIMER;k.col=mix(k.col,pale*(.80+.36*fine)*mix(vec3(1.),vec3(.84,.68,.50),rust*.6),prim);k.rough=mix(k.rough,.66,prim);k.coat*=1.-prim;
  vec3 iron=mix(IRON*(.65+.8*fine),BRIGHT*(.84+.34*fine),shine);float muck=clamp(smoothstep(.0,.10,g-rimw)*smoothstep(.36,.58,S.at[9]*.6+.4*fine)*(1.-.55*o.knock)+.5*tuck,0.,1.);iron=mix(iron,mix(vec3(.100,.045,.020),vec3(.26,.125,.052),fine),muck*.80);if(black)iron*=.62;iron=mix(iron,mix(vec3(.13,.042,.013),vec3(.33,.125,.036),fine),rust*(1.-.55*shine));
  k.col=mix(k.col,iron,bare);k.metal=bare*mix(.55,.92,shine)*(1.-rust*.7);k.rough=mix(k.rough,mix(.56,.36,shine)+.25*rust+.12*(grit-.5),bare);
  float raked=B.w*bare;k.col*=1.+raked*.5;k.rough+=raked*.08;
  k.high-=prim*(.0010+.0014*rim)+bare*(.0018+.0022*(S.at[10]-.5)+.0012*bite)+raked*.0006+max(o.cut,0.)*.004;
  if(o.crush+o.crease>0.){float c=o.crush;vec3 raw=mix(vec3(.26,.17,.105),vec3(.66,.56,.45),clamp(o.crease*1.9-.62+.3*(fine-.5),0.,1.));k.col=mix(k.col,raw,c*.88);k.metal=mix(k.metal,.55,c);k.rough=mix(k.rough,.50,c);k.coat*=1.-c;k.high-=o.crease*.034-c*.004*fine;k.col*=1.-.25*o.crease*(1.-c);}
  // ---- what settled on him since
  float side=1.-abs(up),run=smoothstep(.60,.84,S.at[14])*side*smoothstep(.35,.7,where+.3*(low-.5));
  float bleed=clamp(o.bleed*1.3+run*.22*smoothstep(.45,.6,cloud),0.,1.)*uWear*(1.-prim*.7);
  k.col=mix(k.col,k.col*(yellow?vec3(.42,.17,.03):vec3(.42,.28,.18))+vec3(.066,.020,.002),bleed*(black?.25:.95));k.coat*=1.-bleed*.45;k.coatRough+=bleed*.18;k.rough+=bleed*.15;
  float dirt=smoothstep(yellow?.24:.19,.66,tuck+.34*(fine-.5)+.14*(low-.5))*uWear;
  k.col=mix(k.col,mix(k.col*(yellow?vec3(.42,.27,.12):vec3(.36,.30,.28)),vec3(.030,.022,.016),.45),dirt*.72);k.rough+=dirt*.25;k.coat*=1.-dirt*.75;k.coatRough+=dirt*.25;k.high+=dirt*(grit-.4)*.0009;
  float soot=smoothstep(.52,.70,S.at[11]*.6+fine*.4)*(1.-dull)*uWear;k.col*=1.-soot*(yellow?.03:.08); // specks of old grease
  float top=smoothstep(.55,.95,up)*smoothstep(.36,.62,low*.7+.3*fine)*uWear;k.col=mix(k.col,vec3(.25,.215,.18),top*(black?.075:.018));k.coat*=1.-top*.18;k.coatRough+=top*.07;k.rough+=top*.10;
  k.worn=g;return k;}`;
// Worked out live, per pixel, on top of the sheet: finer than the sheet can hold. Rest-pose place `vAt`, smooth normal `vOut`,
// `what` = kind number. `paint` may change c0.rgb, gOrm.g (roughness), gOrm.b (metal), gCoat, gDull. `bump` may change the view-space `normal`.
// Everything fades out with distance, before it could shimmer.
export const LIVE = {
  head: `${SHARED}
const mat3 sTurn=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);
vec3 sSlope=vec3(0.);float sStep=0.;
float s1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
// Noise with its slope.
vec4 sNoise(vec3 p){vec3 i=floor(p),f=p-i,u=f*f*(3.-2.*f),d=6.*f*(1.-f);
  float a=s1(i),b=s1(i+vec3(1,0,0)),c=s1(i+vec3(0,1,0)),e=s1(i+vec3(1,1,0)),g=s1(i+vec3(0,0,1)),h=s1(i+vec3(1,0,1)),j=s1(i+vec3(0,1,1)),l=s1(i+vec3(1,1,1));
  vec4 lo=vec4(a,b,c,e),hi=vec4(g,h,j,l),m=mix(lo,hi,u.z);vec2 y=mix(m.xy,m.zw,u.y),x=mix(m.xz,m.yw,u.x),z=mix((hi-lo).xy,(hi-lo).zw,u.y);
  return vec4(mix(y.x,y.y,u.x),vec3(y.y-y.x,x.y-x.x,mix(z.x,z.y,u.x))*d);}
// One bundle of hairlines per cell; they thin out before the border of the cell. xyz slope, w line.
vec4 sHairs(vec3 p,vec3 n,float lanes,float px){vec3 k=floor(p),f=p-k-.5;float a=s1(k+3.),b=s1(k+9.),r0=s1(k+17.);vec3 dir=vec3(a,b,r0)-.5;dir-=n*dot(dir,n);float flat_=length(dir);dir/=flat_+1e-4;vec3 o=cross(n,dir);
  float v=dot(f,dir),u=dot(f,o)+v*v*(b-.5)*.3,x=u*lanes,L=floor(x),r=s1(vec3(L,a*83.,b*71.)),e=x-L-.5-(r-.5)*.5,w=max(.07+.10*fract(r*7.),px*lanes*.6),g=exp(-e*e/(w*w));
  vec3 c=abs(f);g*=smoothstep(.12,.3,flat_)*smoothstep(.5,.28,max(c.x,max(c.y,c.z)))*step(.6,fract(r*13.))*fract(r*29.)*min(1.,.12/w);return vec4(o*(e/w)*g,g);}`,
  paint: `
  if(what<3.5){vec3 sn=normalize(vOut),step_=fwidth(vAt);float px=max(step_.x,max(step_.y,step_.z));vec3 sq=vAt+vNode*13.;
  #define SEEN(f) (1.-smoothstep(.22,.60,px*(f)))
  sSlope=vec3(0.);sStep=0.;float kindOf=floor(what+.5),texel=1./(uTexel*float(textureSize(map,0).x)),near=1.-smoothstep(.8,1.8,px/texel),on=1.;
  vec4 a=sNoise(sTurn*sq*58.),b=sNoise(sq.zxy*118.);float sa=SEEN(58.),sb=SEEN(118.);
  // The border of every chip, drawn anew: ragged, one pixel sharp, with the thickness of the paint.
  if(near>0.){float g=texture2D(tRelief,vMapUv).b;if(g>-.30){
      float j=(a.x-.5)*.055*sa+(b.x-.5)*.050*sb,h=g+j,w=max(fwidth(h)*.75,.002),rimw=.035+.13*smoothstep(.35,.75,sNoise(sq*8.5+31.).x)+(b.x-.5)*.05*sb,inside=smoothstep(-w,w,h),deep=smoothstep(-w,w,h-rimw);
      float mixed=near*smoothstep(-.13,-.02,g)*(1.-smoothstep(.0,.05,g-rimw)); // only here has the sheet blurred two things into one
      vec3 pale=(kindOf>2.5?vec3(.150,.140,.130):PRIMER)*(.72+.30*a.x+.25*(b.x-.5)*sb),iron=mix(IRON,BRIGHT*.85,smoothstep(.35,.75,a.x*.6+b.x*.4))*(kindOf>2.5?.62:1.);vec3 paint_=toneOf(kindOf,.45)*(1.-.35*smoothstep(-.06,0.,h)*(1.-inside));
      c0.rgb=mix(c0.rgb,mix(mix(paint_,pale,inside),iron,deep),mixed);gOrm.g=mix(gOrm.g,mix(mix(.42,.66,inside),.46,deep),mixed);gOrm.b=mix(gOrm.b,deep*.75,mixed);gCoat=mix(gCoat,(kindOf>2.5?.3:.75)*(1.-inside),mixed);
      float w2=w*1.6+.012;sStep=near*(smoothstep(-w2,w2,-h)*.0026+smoothstep(-w2,w2,rimw-h)*.0016);on=1.-inside*near;}}
  on*=1.-smoothstep(.15,.5,gOrm.b);float bare=1.-on;
  // Orange peel of thick enamel on paint; the grain of cast iron where it is bare. Rubber is grainier still.
  bool dead=kindOf>2.5&&gOrm.g>.70&&gCoat<.1;
  sSlope=(a.yzw*sTurn)*(dead?.090:.0135+.052*bare)*sa+b.wyz*(dead?.075:.007+.050*bare)*sb;
  gOrm.g+=(a.x-.5)*.10*sa*(bare+.35)+(b.x-.5)*.10*sb*bare;gDull+=(a.x-.5)*.035*sa*on;
  // Swirls of many wipings, seen from close by and mostly in the highlight.
  vec4 h=sHairs(sq*4.7,sn,40.,px*4.7),l=sHairs(sq.yzx*9.1+5.,sn.yzx,26.,px*9.1);float many=.25+1.1*smoothstep(.40,.72,sNoise(sq*2.7).x),line=(h.w+l.w*.8)*many*(1.-smoothstep(.0035,.012,px));
  sSlope+=(h.xyz+l.zxy)*.17*many*SEEN(150.);gDull+=line*.22*on;gCoat*=1.-min(line,1.)*.40;gOrm.g+=line*.08;c0.rgb+=(kindOf>1.5&&kindOf<2.5?vec3(-.10,-.07,-.002):vec3(.050,.045,.047))*line*on;
  // Dust in the pores and dark specks: gives a flat face something to look at from a hand's width.
  float mote=smoothstep(.80,.92,b.x)*smoothstep(.45,.65,a.x)*sb*smoothstep(.50,.78,sNoise(sq*1.9+3.).x);c0.rgb*=1.-.26*mote;gCoat*=1.-.5*mote;c0.rgb*=1.+(a.x-.5)*.055*sa*on;}`,
  bump: `
  {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);
  vec2 dh=vec2(dot(sSlope,dFdx(vAt)),dot(sSlope,dFdy(vAt)))+vec2(dFdx(sStep),dFdy(sStep))*length(dFdx(-vViewPosition))/max(length(dFdx(vAt)),1e-7);
  vec3 g=sign(det)*(dh.x*r1+dh.y*r2)/max(abs(det),1e-9);normal=normalize(normal-g/max(1.,length(g)*1.1));}
  // Relief finer than the picture turns into dullness, so that nothing sparkles.
  {vec3 dx=dFdx(normal),dy=dFdy(normal);float a=roughnessFactor*roughnessFactor;roughnessFactor=sqrt(sqrt(min(1.,a*a+min(.10,.25*(dot(dx,dx)+dot(dy,dy))))));}`,
  light: '',
};
