// The metal half: turned steel cuffs, screws, spring wire.
// Wire lies in the coil's space: its closed turns sit on these two heights.
const LOW = 1.414, HIGH = 2.048;
export const METAL = `
// Fine lines left by a tool: \`across\` counts them, \`along\` lets each fade in and out.
float drawn(float across,vec2 along,float seed){return noise(vec3(across,along))*.42+noise(vec3(across*2.3,along*1.7+seed))*.36+noise(vec3(across*4.1+seed,along*2.6))*.22;}
// Fingerprints: ovals of fine ridges where he was picked up. x the greasy patch, y its ridges.
vec2 prints(vec3 p,float size,float share,float seed){vec3 q=p*size,i=floor(q);vec2 best=vec2(0.);
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){vec3 k=i+vec3(a,b,c),r=h3(k+seed);if(h1(k*1.3+seed+7.)>share)continue;
    vec3 t=normalize(h3(k*1.7+seed+4.)-.5+1e-4),d=q-k-.2-.6*r;float l=dot(d,t),e=length(d-t*l*.38);e+=.10*(noise(q*3.)-.5);
    float m=smoothstep(.46,.30,e)*(.45+.55*r.z)*smoothstep(.22,.50,noise(q*2.3+r*9.));if(m>best.x)best=vec2(m,m*smoothstep(-.25,.45,sin(length(d+t*(.34+.2*r.x))*92.+5.*noise(q*2.2))));}
  return best;}
Skin metals(Skin k,vec3 p,vec3 n,vec3 q,vec3 axis,float kind,float node,float seed,Scars s,float rim,float tuck,float up,float cloud,float fine,float grit,float low){
  k.metal=1.;vec3 a=normalize(axis+1e-5);
  // Bevels and rolled lips: how tightly the surface bends here. They were polished, the flats keep their lines.
  float bend=length(fwidth(n))/max(length(fwidth(p)),1e-6),roll=max(smoothstep(12.,45.,bend),rim*.8);
  if(kind<5.5){ // turned steel: fine rings around the axis
    vec3 o=normalize(cross(n,a)+1e-5);float across=dot(p,o)+seed+.0012*(noise(p*5.)-.5);
    float line=drawn(across*52.,p.xz*1.3+p.y,seed),deep=smoothstep(.70,.86,noise(vec3(across*74.,p.xz*2.2)))*smoothstep(.35,.6,noise(vec3(across*9.,p.xz*3.)));
    float satin=1.-roll;k.col=mix(vec3(.47,.455,.44),vec3(.56,.545,.53),cloud)*(1.+.24*(line-.5)*satin)*(.86+.22*cloud);
    k.rough=mix(.23,.325+(line-.5)*.17+(fine-.5)*.09,satin);k.brush=mix(.22,.58,satin);k.high=(line-.5)*.0010*satin-deep*.0011*satin;k.rough+=deep*.10*satin;k.col*=1.-.22*deep*satin;
    // Knocks: rare on the flats, more on the edges, each with a bright raised border.
    vec2 nick=pits(q,15.,(.10+.45*rim)*uWear,5.),tick=pits(q,30.,(.17+.40*rim)*uWear,12.);nick.x=max(nick.x,tick.x*.8);float hit=smoothstep(.15,.55,nick.x),lip=smoothstep(0.,.14,nick.x)*(1.-hit);
    k.high+=lip*.0012-hit*.0042;k.rough+=hit*.14-lip*.05;k.col=mix(k.col*(1.-.55*hit),vec3(.80,.785,.77),lip*.6);
    // Hairlines from handling, a few of them deep enough to shine.
    float hair=min(1.,1.6*max(hairs(q,7.,.020,6.),max(hairs(q,12.,.034,16.),hairs(q,9.,.026,36.))))*uWear,thin=hairs(q,19.,.034,7.)*uWear;k.high-=hair*.0030+thin*.0011;k.rough+=hair*.12+thin*.10;k.col=mix(k.col,mix(vec3(.10,.09,.08),vec3(.86,.84,.82),smoothstep(.40,.52,noise(q*11.))),hair*.60+thin*.30);
    // Rubbed dull in patches, and handled: greasy prints and wiped smears.
    float dull=smoothstep(.44,.66,fbm(q*4.6+13.)*.8+.2*noise(q*30.))*uWear,smear=smoothstep(.50,.72,noise(q*vec3(5.,17.,5.)+31.)*.7+.3*fine)*uWear;vec2 print=prints(q,6.2,.55,23.)*uWear;
    k.rough+=dull*.15+smear*.10+print.x*.08+print.y*.20;k.col*=1.-.17*dull-.13*smear-.12*print.x-.17*print.y;k.brush*=1.-.45*dull-.35*print.x;
    k.high+=-s.cut*.0065+s.lip*.0030-s.scrape*.0016;k.rough+=s.scrape*.2+s.smear*.1;k.col*=1.-.35*s.cut;k.brush*=1.-clamp(s.scrape+s.cut+hit,0.,1.)*.7;
    // Oil and dust stay in the grooves and under the screws, sharply bordered.
    float grime=smoothstep(.44,.80,tuck+.30*(fine-.5)+.10*(line-.5))*uWear;k.col=mix(k.col,vec3(.085,.066,.055),grime*.72);k.rough+=grime*.24;k.metal-=grime*.30;k.brush*=1.-grime*.6;
    k.col=mix(k.col,vec3(.74,.725,.71),roll*(.16+.42*rim)*(1.-grime));k.rough+=smoothstep(.52,.72,low)*.055*satin;
  }else if(kind<6.5){ // screws: pressed heads, bright rims, a slot full of dirt
    k.col=mix(vec3(.53,.515,.50),vec3(.63,.615,.60),cloud);k.rough=mix(.20,.12,roll)+.07*(fine-.45);k.high=(noise(q*70.)-.5)*.0004;
    float slip=hairs(q,24.,.030,8.)*uWear,thin=hairs(q,52.,.03,3.)*uWear;k.rough+=slip*.20+thin*.10;k.high-=slip*.0013+thin*.0004;k.col=mix(k.col,vec3(.80,.79,.775),slip*.35);
    vec2 nick=pits(q,34.,.16*uWear,4.);float hit=smoothstep(.2,.6,nick.x);k.high-=hit*.0012;k.col*=1.-.3*hit;
    float grime=smoothstep(.14,.42,tuck+.20*(fine-.45))*uWear;k.col=mix(k.col,vec3(.045,.030,.024),grime*.85);k.rough+=grime*.36;k.metal-=grime*.5;
    k.col=mix(k.col,vec3(.80,.785,.77),max(rim,roll*.5)*.5*(1.-grime));
  }else{ // spring wire, drawn lengthwise and tempered in oil
    vec3 o=normalize(cross(a,vec3(0.,1.,0.))+1e-5);o*=dot(o,p)<0.?-1.:1.;float ang=atan(n.y,dot(n,o)),end=min(p.y-${LOW.toFixed(3)},${HIGH.toFixed(3)}-p.y);
    vec2 way=vec2(p.x*1.1+p.y*2.,p.z*1.1);float line=drawn(ang*5.2+seed,way,3.),deep=smoothstep(.72,.86,noise(vec3(ang*9.,way*1.6)))*smoothstep(.4,.6,noise(vec3(ang*2.,way*2.3+7.)));
    k.col=mix(vec3(.335,.305,.280),vec3(.415,.385,.355),cloud)*(1.+.30*(line-.5)-.18*deep);k.rough=.22+(line-.5)*.19+deep*.11;k.high=(line-.5)*.0009-deep*.0010;k.brush=.34;
    // Heat of the winding: straw, then violet, then blue towards both ground ends.
    float heat=1.-clamp(end/.21+.35*(low-.5),0.,1.);vec3 tint=mix(vec3(1.),vec3(1.10,.98,.76),smoothstep(0.,.35,heat));tint=mix(tint,vec3(.92,.76,.76),smoothstep(.35,.62,heat));tint=mix(tint,vec3(.62,.72,.92),smoothstep(.62,.95,heat));k.col*=mix(vec3(1.),tint,.62);
    // Where turn beats on turn the top and the bottom are rubbed bright.
    float rub=smoothstep(.955,.992,abs(n.y)+.012*(line-.5))*smoothstep(.38,.62,noise(vec3(way*3.4,5.))+.35*heat)*uWear;k.col=mix(k.col,vec3(.66,.64,.62),rub*.75);k.rough+=rub*(.02+.12*grit);k.high-=rub*.0006;
    vec2 nick=pits(q*vec3(1.,2.2,1.),13.,.26*uWear,9.);float hit=smoothstep(.2,.6,nick.x),lip=smoothstep(0.,.16,nick.x)*(1.-hit);k.high+=lip*.0009-hit*.0040;k.col=mix(k.col*(1.-.45*hit),vec3(.64,.62,.60),lip*.4);k.rough+=hit*.15;
    float hair=max(hairs(q,9.,.014,9.),.7*hairs(q,21.,.022,4.))*uWear;k.rough+=hair*.14;k.high-=hair*.0010;k.col=mix(k.col,vec3(.66,.64,.62),hair*.38);
    // The outside takes the knocks: scuffed patches, dull across the wire, with raked scratches and bright bare steel in the middle.
    float face=smoothstep(-.1,.65,dot(n,o)),patch_=smoothstep(.42,.56,noise(vec3(p.x*4.6+p.y*9.,p.z*4.6,seed+2.))*.62+fine*.42)*face*uWear;
    float r1=hairs(q,5.,.017,21.),r2=hairs(q,11.,.036,27.),r3=hairs(q,8.,.026,33.);float cut_=clamp(max(max(r1,r2*.8),r3)*1.9*(.30+.70*face)*(.45+.9*patch_),0.,1.)*uWear;
    k.rough+=patch_*(.05+.16*grit)+cut_*.12;k.brush*=1.-patch_*.6;k.high-=cut_*.0042+patch_*(grit-.5)*.0004;
    k.col=mix(k.col,vec3(.60,.585,.57),patch_*.10);k.col=mix(k.col,mix(vec3(.045,.036,.030),vec3(.86,.84,.82),smoothstep(.50,.60,noise(q*9.))),cut_*.85);
    // A little rust started where the bluing was scratched through.
    float rust=smoothstep(.56,.68,fbm(q*6.+4.)*.9+.16*cut_+.14*tuck)*uWear;k.col=mix(k.col,mix(vec3(.17,.060,.022),vec3(.30,.125,.045),fine),rust*.62);k.rough+=rust*.34;k.metal-=rust*.62;k.high+=rust*(grit-.3)*.0012;
    // Old oil on the inside of the coil and between the closed turns.
    float oil=smoothstep(.42,.85,tuck+.22*(fine-.5)+.10*max(-dot(n,o),0.))*uWear;k.col=mix(k.col,vec3(.050,.036,.028),oil*.70);k.rough+=oil*.10;k.metal-=oil*.35;
  }return k;}
`;
// Worked out live, per pixel, on top of the baked sheet: finer than the sheet can hold. Rest-pose place `vAt`, smooth normal `vOut`,
// `what` = kind number. `paint` may change c0.rgb, gOrm.g (roughness), gOrm.b (metal), gCoat, gDull. `bump` may change the view-space `normal`.
// Fade everything out with distance (fwidth) so it never shimmers.
export const LIVE = {
  head: `vec3 getIBLRadiance(const in vec3 viewDir,const in vec3 normal,const in float roughness);
    float mLine=0.;
    float mHash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float mNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mHash(i),mHash(i+vec2(1,0)),f.x),mix(mHash(i+vec2(0,1)),mHash(i+1.),f.x),f.y);}
    // Straight hairlines, one per cell, seen only from close by.
    float mHair(vec2 p){vec2 i=floor(p),best=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 k=i+vec2(x,y);float r=mHash(k),t=mHash(k+17.)*6.28;vec2 u=vec2(cos(t),sin(t)),d=p-k-vec2(r,mHash(k+5.));
      best.x=max(best.x,smoothstep(.035,.008,abs(dot(d,vec2(-u.y,u.x))))*smoothstep(.7*r+.1,.05,abs(dot(d,u)))*(.3+.7*r));}return best.x;}
    // Brushed metal smears what it mirrors across its lines: five looks into the room, fanned out that way.
    vec3 brushed(vec3 v,vec3 n,float r,vec3 along,float k){vec3 t=normalize(cross(along,n));float w=k*.42;
      // One look with a wider blur on weak machines, three in the middle.
      if(w<.02||uFine<.5)return getIBLRadiance(v,n,min(r+w*.30,1.));
      if(uFine<1.5)return getIBLRadiance(v,n,r+.02)*.40+(getIBLRadiance(v,normalize(n+t*w*.68),r+.04)+getIBLRadiance(v,normalize(n-t*w*.68),r+.04))*.30;
      vec3 s=getIBLRadiance(v,n,r)*.30;s+=(getIBLRadiance(v,normalize(n+t*w*.42),r)+getIBLRadiance(v,normalize(n-t*w*.42),r))*.23;
      return s+(getIBLRadiance(v,normalize(n+t*w),r+.04)+getIBLRadiance(v,normalize(n-t*w),r+.04))*.12;}`,
  paint: `mLine=0.;{float far=fwidth(vAt.x)+fwidth(vAt.y)+fwidth(vAt.z);
      if(length(vAxis)>.2&&far<.012){vec3 ax=normalize(vAxis*normalMatrix),n0=normalize(vOut);float turn=atan(vAt.x,vAt.z)*.33,across;
        if(what>6.5){vec3 o=normalize(cross(ax,vec3(0.,1.,0.)));o*=dot(o,vAt)<0.?-1.:1.;across=atan(n0.y,dot(n0,o))*.045;}else across=dot(vAt,normalize(cross(n0,ax)));
        float w=min(fwidth(across),.1),a=smoothstep(.55,.2,w*260.),b=smoothstep(.55,.2,w*640.);
        mLine=(mNoise(vec2(across*260.,turn*9.))-.5)*a+(mNoise(vec2(across*640.,turn*22.+3.))-.5)*.8*b;
        float h=smoothstep(.006,.002,far);if(h>0.)mLine-=mHair(vec2(turn,across)*16.)*h*1.1;
        if(what>6.5)mLine*=.8;mLine*=smoothstep(.10,.5,gOrm.b)*smoothstep(.0,.45,gBrush);
        gOrm.g=clamp(gOrm.g-mLine*.20,.08,1.);c0.rgb*=1.+mLine*.16;}}`,
  bump: `if(mLine!=0.)normal=normalize(normal+normalize(cross(vAxis,normal))*mLine*.15);
    // Where the relief is finer than the picture, roughness takes over, so that nothing sparkles.
    {vec3 dx=dFdx(normal),dy=dFdy(normal);float a=roughnessFactor*roughnessFactor;roughnessFactor=sqrt(sqrt(min(1.,a*a+min(.12,.30*(dot(dx,dx)+dot(dy,dy))))));}
    #define getIBLAnisotropyRadiance brushed
`,
  // Metal in a corner mirrors the dark corner.
  light: 'reflectedLight.indirectSpecular*=what>5.5&&what<6.5?mix(.12,1.,smoothstep(.45,.92,gSky.a)):mix(.30,1.,smoothstep(.10,.75,gSky.a));',
};
