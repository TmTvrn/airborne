// The bare half: turned steel and ground blade steel (`steel`), zinc screws (`chrome`), old brass (`brass`).
// Uses touches(), bundle() and flakes() of enamel.js. Parts taken with `axis` are turned: rings around it. Others were ground flat, one way.
export const METAL = `
Skin metals(Skin k,vec3 p,vec3 n,vec3 q,vec3 axis,float kind,float node,float seed,Scars s,float rim,float tuck,float up,float cloud,float fine,float grit,float low){
  k.metal=1.;bool turned=length(axis)>.2;
  // Bevels and rolled lips: how tightly the surface bends here. They were polished, the flats keep their lines.
  float bend=length(fwidth(n))/max(length(fwidth(p)),1e-6),roll=max(smoothstep(10.,40.,bend)*.8,rim*(bend<1.?.35:1.));
  vec3 a,o;if(turned){a=normalize(axis);o=normalize(cross(n,a)+1e-5);}else{a=normalize(vec3(.62,.70,.36)-n*dot(n,vec3(.62,.70,.36)));o=cross(n,a);} // ground on a belt, always the same way
  // Fine lines left by the tool: across counts them, the rest lets each fade in and out.
  float across=dot(p,o)+seed+.002*(low-.5),many=kind>5.5?40.:turned?44.:30.,run=dot(p,a);vec2 way=turned?p.xz*1.3+p.y:vec2(run*1.6,seed);
  float print=kind<4.5?3.4:4.6;
  Strew S=strew(q,vec3[16](vec3(across*many,way),vec3(across*many*2.3,way*1.7+seed),vec3(across*many*4.1+seed,way*2.6),vec3(across*61.,run*2.2,p.y*1.4),vec3(across*8.,p.xz*2.4),q*vec3(3.4,11.,3.4)+31.,
    q*52.,q*4.,q*23.,q*9.,q*34.,q*71.,q*2.4+9.,q*print*4.,q*print*2.5,q),15,vec2(3.1,13.),kind<4.5?vec2(4.4,4.):kind<5.5?vec2(7.,4.):vec2(7.3,50.),vec2(1.));
  float line=S.at[0]*.42+S.at[1]*.36+S.at[2]*.22;vec2 hand=touches(q,n,print,.55,23.,vec2(S.at[13],S.at[14]))*uWear;
  float dull=smoothstep(.46,.68,S.f.x*.8+.2*fine)*uWear;
  // Nicks: more on the edges, each with a bright raised border. Hairlines in bundles, a few with weight.
  vec3 K=flakes3(q,vec3(7.,19.,1.),vec3((.05+.30*rim)*uWear,(.05+.30*rim)*uWear,0.),vec3(5.,12.,1.));float nick=max(K.x,K.y*.7)+(S.at[6]-.5)*.30;float hit=smoothstep(.10,.34,nick),lip=smoothstep(-.22,.06,nick)*(1.-hit);
  vec4 B=bundles(q,n,vec4(1.9,4.1,6.,1.),vec4(.035,.07,.08,.1),vec4(.6,.5,.85,0.));float hair=clamp(B.x+B.y*.8,0.,1.)*uWear;
  if(kind<4.5){
    float deep=smoothstep(.70,.86,S.at[3])*smoothstep(.35,.6,S.at[4]);
    float satin=1.-roll;
    k.col=(turned?mix(vec3(.455,.440,.425),vec3(.545,.530,.515),cloud):mix(vec3(.390,.385,.385),vec3(.500,.490,.480),cloud))*(1.+.26*(line-.5)*satin)*(.86+.22*low);
    k.rough=mix(.24,(turned?.325:.355)+(line-.5)*.17+(fine-.5)*.09,satin);k.brush=mix(.20,.56,satin);k.high=(line-.5)*.0013*satin-deep*.0013*satin+(S.at[7]-.5)*.0016;k.rough+=deep*.10*satin;k.col*=1.-.22*deep*satin;
    // Flat ground faces: coarser lines from the stone, right across the cutting edge.
    float stone=turned?smoothstep(1.,.2,bend)*(1.-.4*rim):0.;k.col*=1.+stone*(S.at[1]-.5)*.5;k.rough+=stone*(.05+(line-.5)*.35);k.col*=1.+stone*(line-.5)*1.1;k.high+=stone*(line-.5)*.0040;k.col=mix(k.col,vec3(.82,.80,.78),rim*.55*step(.5,stone+rim*(turned?1.:0.)));
    if(!turned){ // blades: a dark skin of old oil and heat on the flat, the edge honed bright and chewed
      float skin_=smoothstep(.40,.66,low*.6+.4*fine)*satin*uWear;k.col*=mix(vec3(1.),vec3(.74,.69,.65),skin_*.7);k.rough+=skin_*.07;
      k.col=mix(k.col,vec3(.80,.79,.775),rim*.75*smoothstep(.25,.5,fine));k.rough=mix(k.rough,.22+.12*grit,rim*.7);k.high-=rim*smoothstep(.56,.72,S.at[8])*.006;
    }
    k.high+=lip*.0014-hit*.0046;k.rough+=hit*.14-lip*.05;k.col=mix(k.col*(1.-.58*hit),vec3(.80,.785,.77),lip*.5);
    k.high-=hair*.0022;k.rough+=hair*.11;k.col=mix(k.col,mix(vec3(.13,.115,.10),vec3(.84,.82,.80),smoothstep(.42,.54,S.at[9])),hair*.50);
    float smear=smoothstep(.52,.74,S.at[5]*.7+.3*fine)*uWear;
    k.rough+=dull*.13+smear*.08+hand.x*.07+hand.y*.05;k.col*=1.-.17*dull-.12*smear-.08*hand.x-.035*hand.y;k.brush*=1.-.45*dull-.35*hand.x;
    k.high+=-s.cut*.0065+s.lip*.0030-s.scrape*.0016;k.rough+=s.scrape*.2+s.smear*.1;k.col*=1.-.35*s.cut;k.brush*=1.-clamp(s.scrape+s.cut+hit,0.,1.)*.7;
    k.col=mix(k.col,vec3(.74,.725,.71),roll*(.14+.36*rim)*(turned?1.:.4));
    // A breath of rust where water stood: in corners and in a few blooms.
    float rust=smoothstep(.60,.74,S.f.y*.86+.22*tuck+.08*hit)*uWear;k.col=mix(k.col,mix(vec3(.15,.055,.020),vec3(.31,.135,.050),fine),rust*.60);k.rough+=rust*.30;k.metal-=rust*.6;k.high+=rust*(grit-.3)*.0011;
    float grime=smoothstep(.30,.74,tuck+.32*(fine-.5)+.10*(line-.5))*uWear;k.col=mix(k.col,vec3(.060,.046,.038),grime*.74);k.rough+=grime*.26;k.metal-=grime*.34;k.brush*=1.-grime*.6;
  }else if(kind<5.5){ // screws: pressed heads, bright rims, a slot full of dirt
    k.col=mix(vec3(.50,.488,.475),vec3(.62,.605,.59),cloud);k.rough=mix(.245,.15,roll)+.10*(fine-.45);k.high=(S.at[6]-.5)*.0008;
    float slip=B.z*uWear;k.rough+=slip*.18;k.high-=slip*.0012;k.col=mix(k.col,vec3(.80,.79,.775),slip*.35);
    k.high-=hit*.0016;k.col*=1.-.34*hit;k.rough+=hit*.1;
    float tarnish=smoothstep(.52,.68,S.f.y+.10*tuck)*uWear;k.col=mix(k.col,vec3(.235,.150,.085),tarnish*.55);k.rough+=tarnish*.22;k.metal-=tarnish*.25;
    float grime=smoothstep(.16,.46,tuck+.22*(fine-.45))*uWear;k.col=mix(k.col,vec3(.040,.027,.020),grime*.88);k.rough+=grime*.36;k.metal-=grime*.5;
    k.col=mix(k.col,vec3(.80,.785,.77),max(rim,roll*.5)*.45*(1.-grime));
  }else{ // brass: cast, then handled for years. Brown in the hollows, bright on every edge that gets touched
    float sand=S.at[10]*.5+S.at[11]*.5,satin=1.-roll;if(!turned)line=.5;
    float hold=clamp(rim*1.05+.55*smoothstep(.50,.72,S.at[12]*.7+.3*fine)-.9*tuck+.20*(sand-.5),0.,1.);
    vec3 old=mix(vec3(.250,.148,.050),vec3(.440,.285,.105),cloud*.6+fine*.4),gold=mix(vec3(.64,.42,.155),vec3(.80,.57,.25),fine);
    k.col=mix(old,gold,.16+.84*hold);k.rough=mix(.41+.16*(sand-.5),.225+.05*fine,hold);k.brush=turned?.40*satin*(1.-hold*.3):0.;
    k.high=((sand-.5)*.0034+(S.at[9]-.5)*.0030)*(1.-.75*hold)+(turned?(line-.5)*.0010*satin:0.);k.col*=1.+(line-.5)*.22*satin;
    float pore=smoothstep(.24,.12,sand)*(1.-hold*.6);k.col*=1.-.62*pore;k.high-=pore*.0022;k.rough+=pore*.14;
    k.high+=lip*.0011-hit*.0040;k.col=mix(k.col*(1.-.42*hit),vec3(.86,.64,.30),lip*.35*(.4+rim));k.rough+=hit*.10;
    k.high-=hair*.0016;k.col=mix(k.col,vec3(.80,.58,.26),hair*.34);k.rough+=hair*.08+hand.x*.05+hand.y*.08+dull*.06;k.col*=1.-.08*hand.x-.06*hand.y;
    k.high-=s.cut*.005+s.scrape*.0014;k.col=mix(k.col,gold,clamp(s.cut+s.scrape*.5,0.,1.)*.5);
    float grime=smoothstep(.22,.66,tuck+.30*(fine-.5)+.14*(sand-.5))*uWear;k.col=mix(k.col,vec3(.042,.025,.012),grime*.80);k.rough+=grime*.26;k.metal-=grime*.35;k.brush*=1.-grime;
    float green=smoothstep(.60,.76,S.f.y*.72+.42*tuck)*(1.-hold)*uWear;k.col=mix(k.col,mix(vec3(.060,.150,.105),vec3(.170,.300,.215),sand),green*.55);k.rough+=green*.28;k.metal-=green*.6;k.high+=green*(sand-.3)*.0016;
  }
  float top=smoothstep(.65,.98,up)*smoothstep(.36,.62,low*.7+.3*fine)*uWear;k.col=mix(k.col,vec3(.21,.18,.15),top*.13);k.rough+=top*.10;
  return k;}`;
// Live half: see enamel.js. Shares nothing with it but the names of the hooks.
export const LIVE = {
  head: `vec3 getIBLRadiance(const in vec3 viewDir,const in vec3 normal,const in float roughness);
    float mLine=0.;vec2 mGrain=vec2(0.);
    float mHash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float mNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mHash(i),mHash(i+vec2(1,0)),f.x),mix(mHash(i+vec2(0,1)),mHash(i+1.),f.x),f.y);}
    // Straight hairlines, one per cell, seen only from close by.
    float mHair(vec2 p){vec2 i=floor(p),best=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 k=i+vec2(x,y);float r=mHash(k),t=mHash(k+17.)*6.28;vec2 u=vec2(cos(t),sin(t)),d=p-k-vec2(r,mHash(k+5.));
      best.x=max(best.x,smoothstep(.035,.008,abs(dot(d,vec2(-u.y,u.x))))*smoothstep(.7*r+.1,.05,abs(dot(d,u)))*(.3+.7*r));}return best.x;}
    // Brushed metal smears what it mirrors across its lines: five looks into the room, fanned out that way.
    vec3 brushed(vec3 v,vec3 n,float r,vec3 along,float k){vec3 t=normalize(cross(along,n));float w=k*.42;
      if(w<.02||uFine<.5)return getIBLRadiance(v,n,min(r+w*.30,1.));
      if(uFine<1.5)return getIBLRadiance(v,n,r+.02)*.40+(getIBLRadiance(v,normalize(n+t*w*.68),r+.04)+getIBLRadiance(v,normalize(n-t*w*.68),r+.04))*.30;
      vec3 s=getIBLRadiance(v,n,r)*.30;s+=(getIBLRadiance(v,normalize(n+t*w*.42),r)+getIBLRadiance(v,normalize(n-t*w*.42),r))*.23;
      return s+(getIBLRadiance(v,normalize(n+t*w),r+.04)+getIBLRadiance(v,normalize(n-t*w),r+.04))*.12;}`,
  paint: `mLine=0.;mGrain=vec2(0.);{float far=max(fwidth(vAt.x),max(fwidth(vAt.y),fwidth(vAt.z)));bool brassy=what>5.5,screw=what>4.5&&!brassy;vec3 n0=normalize(vOut);
      if(far<.02){
        // A flat map of the spot: along the tool, and across it.
        vec3 ax;float turn;if(length(vAxis)>.2){ax=normalize(vAxis*normalMatrix);vec3 c=cross(n0,ax);turn=dot(vAt,ax)*.8;}else{ax=normalize(vec3(.62,.70,.36)-n0*dot(n0,vec3(.62,.70,.36)));turn=dot(vAt,ax);}
        float across=dot(vAt,normalize(cross(n0,ax)));vec2 at=vec2(across,turn);
        float w=max(fwidth(across),1e-6),a=smoothstep(.55,.2,w*190.),b=smoothstep(.55,.2,w*470.),h=smoothstep(.010,.003,far);
        if(!brassy&&!screw)mLine=((mNoise(vec2(across*190.,turn*7.))-.5)*a+(mNoise(vec2(across*470.,turn*17.+3.))-.5)*.8*b)*smoothstep(.10,.5,gOrm.b);
        if(h>0.)mLine-=mHair(at*(screw?30.:11.))*h*(brassy?.7:1.);
        gOrm.g=clamp(gOrm.g-mLine*.18,.08,1.);c0.rgb*=1.+mLine*.18;
        // Cast grain of brass and of whatever has gone dull.
        float s1=smoothstep(.55,.2,far*120.),dullness=smoothstep(.30,.55,gOrm.g)*(brassy?1.:.45);vec3 q=vAt+vNode*13.;vec2 m=abs(n0.y)>.6?q.xz:abs(n0.x)>.6?q.yz:q.xy;float g1=mNoise(m*120.)-.5,g2=mNoise(m*57.+9.)-.5;
        c0.rgb*=1.+(g1*.35*s1+g2*.22)*dullness;gOrm.g=clamp(gOrm.g+(g1*.16*s1+g2*.10)*dullness,.08,1.);mGrain=vec2(g1*s1,g2)*dullness;}}`,
  bump: `if(mLine!=0.)normal=normalize(normal+normalize(cross(length(vAxis)>.2?vAxis:normalMatrix*vec3(.62,.70,.36),normal))*mLine*.13);
    if(mGrain.x!=0.)normal=normalize(normal+vec3(mGrain,0.)*.22);
    // Where the relief is finer than the picture, roughness takes over, so that nothing sparkles.
    {vec3 dx=dFdx(normal),dy=dFdy(normal);float a=roughnessFactor*roughnessFactor;roughnessFactor=sqrt(sqrt(min(1.,a*a+min(.12,.30*(dot(dx,dx)+dot(dy,dy))))));}
    #define getIBLAnisotropyRadiance brushed
`,
  // Metal in a corner mirrors the dark corner.
  light: 'reflectedLight.indirectSpecular*=what>4.5&&what<5.5?mix(.12,1.,smoothstep(.45,.92,gSky.a)):mix(.30,1.,smoothstep(.10,.75,gSky.a));',
};
