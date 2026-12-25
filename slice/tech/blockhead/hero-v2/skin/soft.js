// The soft half of him: used black rubber, white leather gloves, enamel, soles, the horn's bracket.
// How the glove is sewn, from the open hand in hands.js. Front and back panel meet in one seam: down the outer edge of the hand, around the
// sides and tip of every finger, neighbours joined in the gap between them. The thumb is a piece of its own, set in with a seam around its foot.
// off: how far beside the seam (up: that way), at: how far along it, on: is there one, sew: is there room for stitches, roll: does it turn inwards when the hand closes.
const SEAMS = `
struct Seam{float off,at,on,sew,roll;vec3 up;};
Seam seams(vec3 g){
  vec3 d=g-vec3(-.2287,.0594,0.);const vec3 A=vec3(-.8157,-.5771,-.0401);float a=dot(d,A);vec3 o=d-A*a;float r=length(o),v=min(0.,dot(o,vec3(-.5771,.8157,0.))),h=dot(g-vec3(-.115,.27,-.005),vec3(-.3894,.9211,0.)),low=max(smoothstep(-.10,-.125,h),smoothstep(-.335,-.345,dot(g.xy+vec2(.115,-.27),vec2(.9211,.3894))));
  Seam t=Seam((a-.185+.075*min(1.,o.z*o.z*51.)-4.6*v*v)*.85,atan(o.z,dot(o,vec3(-.5771,.8157,0.)))*.15,smoothstep(.025,0.,r-(v<0.?.25:.215))*low,1.,0.,A);
  float best=9.,L=.418;vec3 R=vec3(0.),D=R;
  for(int i=0;i<3;i++){vec3 q=i==0?vec3(-.1982,-.2245,.02):i==1?vec3(.0693,-.1989,.025):vec3(.3301,-.1338,.02),k=i==0?vec3(.0407,-.9992,0.):i==1?vec3(.1692,-.9856,0.):vec3(.2948,-.9556,0.);
    vec2 e=g.xy-q.xy;float l=i==1?.482:.418,m=length(e-k.xy*clamp(dot(e,k.xy),0.,l));if(m<best){best=m;R=q;D=k;L=l;}}
  vec3 e=g-R;float s=dot(e,D),c=L>.45?.62:.83,w=dot(e.xy,vec2(-D.y,D.x)),m=max(s,0.),lean=min(m,L);
  // It lies a little towards the back, where one can see it, and follows the finger's bend; towards the wrist it finds the middle of the arm.
  float mid=-c*lean*lean*lean-.36*max(s-L,0.)-(R.z+.005)*smoothstep(0.,-.4,s)+.066*smoothstep(-.36,-.02,s)*smoothstep(L+.13,L-.06,s),slope=3.*c*lean*lean,edge=step(.3,R.x)*step(0.,w);
  Seam f=Seam((e.z-mid)/sqrt(1.+slope*slope),s<L?s:L+.14*atan(s-L,abs(w)),low,0.,max(step(R.x,0.)*step(w,0.)*smoothstep(.12,.26,s),(1.-edge)*smoothstep(.20,.10,s)),normalize(vec3(D.xy*slope,1.)));
  f.sew=max(edge,smoothstep(.045,.06,s));f.on*=max(edge,max(smoothstep(-.02,.02,s),step(R.x,0.)*step(w,0.)*smoothstep(-.17,-.13,s)))*smoothstep(.02,-.01,t.off*step(r,.27));
  if(abs(t.off)<abs(f.off)&&t.on>.01||f.on<.01)return t;return f;}
`;
export const SOFT = `${SEAMS}
// A field of small strokes. A cell may hold one bundle of nearly parallel lines on the skin, each line with its own start, length and depth.
// Most run up and back, the way he meets things; "turn" lets them stray. x how deep, y the burr along it, z the rubbed patch the bundle lies in.
float texel=.005; // the size of one spot of the sheet: nothing is drawn thinner, only fainter
vec3 rakes(vec3 p,vec3 n,float size,float lanes,float thin,float turn,float share,float seed){
  vec3 q=p*size,i=floor(q-.5),best=vec3(0.),way=abs(dot(n,vec3(0.,.573,-.819)))>.8?vec3(.9,1.,.2):vec3(0.,.7,-1.);float least=texel*size*lanes*.85;
  for(int c=0;c<8;c++){vec3 k=i+vec3(float(c&1),float((c>>1)&1),float(c>>2)),r=h3(k+seed);float luck=h1(k*1.37+seed+5.);if(luck>share)continue;
    vec3 d=q-k-r;if(abs(dot(d,n))>.42)continue;
    vec3 t=way+(h3(k*1.1+seed+8.)-.5)*turn;t-=n*dot(t,n);float flat_=length(t);if(flat_<.5)continue;t/=flat_;vec3 o=cross(n,t);
    float v=dot(d,t),u=dot(d,o)+v*v*(r.y-.5)*.8+.004*sin(v*9.+r.x*40.),L=floor(u*lanes);
    vec3 g=h3(vec3(L,luck*91.,r.z*57.)+seed);float wide=.05+.30*r.z*r.z,len=.03+.45*g.y*g.y,w=thin*(.5+1.1*pow(fract(g.x*7.),6.)),thick=max(w,least),e=abs(u*lanes-L-.5-(g.x-.5)*.5);
    float line=smoothstep(len,len*.1,abs(v-(g.x-.5)*2.*(.48-len)))*step(abs(L+.5),wide*lanes)*(.12+.88*g.z*g.z*g.z)*pow(w/thick,.6);
    best=max(best,vec3(smoothstep(thick,thick*.1,e)*line,smoothstep(thick*.7,thick*1.3,e)*smoothstep(thick*2.4,thick*1.4,e)*line,smoothstep(wide*1.25,wide*.3,abs(u))*smoothstep(.48,.1,abs(v))*(.35+.65*r.y)));}
  return best;}
// Where a spot lies on the glove, from the open hand in hands.js (roots and directions of its fingers, its wrist).
struct Hide{float along,across,id,bend,tip,knuckle,wrist,h,r;vec2 turn;};
Hide hide(vec3 p,float node){Hide g=Hide(0.,0.,0.,0.,0.,0.,0.,0.,0.,vec2(0.));if(node>4.5)p.x=-p.x;
  vec4 R[4]=vec4[4](vec4(-.198,-.225,.02,.425),vec4(.069,-.199,.025,.49),vec4(.330,-.134,.02,.425),vec4(-.229,.059,0.,.44));vec3 D[4]=vec3[4](vec3(.041,-.989,-.14),vec3(.168,-.976,-.14),vec3(.292,-.946,-.14),vec3(-.816,-.577,-.05));float best=9.;
  for(int i=0;i<4;i++){vec3 d=p-R[i].xyz,t=normalize(D[i]);float a=dot(d,t),e=length(d-t*clamp(a,0.,R[i].w)),s=a/R[i].w,on=smoothstep(.21,.165,e)*smoothstep(.02,.12,a);vec2 z=vec2(s-.33,s-.70)/.13;
    if(e<best){best=e;g.along=a;g.across=dot(d,cross(t,vec3(0.,0.,1.)));g.id=float(i)*7.;}
    g.bend=max(g.bend,on*max(exp(-z.x*z.x),exp(-z.y*z.y)));g.tip=max(g.tip,on*smoothstep(.85,1.32,s));g.knuckle=max(g.knuckle,on*smoothstep(.05,.40,s)*smoothstep(.75,.45,s));}
  vec3 w=p-vec3(-.115,.27,-.005);g.h=dot(w,vec3(-.3894,.9211,0.));vec3 o=w-vec3(-.3894,.9211,0.)*g.h;g.r=length(o);g.turn=vec2(dot(o,vec3(.9211,.3894,0.)),o.z)/max(g.r,1e-3);g.wrist=smoothstep(-.27,-.17,g.h)*smoothstep(-.10,-.13,g.h);
  return g;}
Skin softs(Skin k,vec3 p,vec3 n,vec3 q,vec3 axis,float kind,float node,float seed,Scars s,float rim,float tuck,float up,float cloud,float fine,float grit,float low,inout float grease,inout float dust,float dirt){
  bool black=kind<.5,cloth=kind>.5&&kind<1.5,paint=kind>1.5&&kind<3.5,sole=kind>3.5&&kind<4.5,head=node>.5&&node<1.5,boot=node>1.5&&node<3.5;
  // How often a spot gets hit: brow, crown and sides of the head; toes, heels and flanks of the boots; every edge. Clumped, never bare.
  float busy=.45;
  if(head)busy=.34+.36*smoothstep(.15,.75,p.y)+.26*smoothstep(.62,.95,abs(p.x))+.22*smoothstep(.2,-.8,p.z)*smoothstep(-.5,.1,p.y);
  if(boot)busy=.30+.50*smoothstep(.25,.52,p.z)+.38*smoothstep(-.18,-.36,p.z)+.25*smoothstep(.26,.40,abs(p.x));
  busy=clamp((busy+rim*.25-tuck*.45)*(.55+.9*smoothstep(.30,.70,fbm(q*2.3+40.))),.10,1.)*uWear;
  vec3 wide=fwidth(p);texel=clamp(length(wide)*.62,.002,.012);
  vec3 big=rakes(q,n,sole?5.:1.45,sole?10.:38.,.25,sole?4.:1.3,busy+.40,13.),mid=rakes(q,n,3.6,16.,.25,cloth?9.:3.2,busy+.30,23.),wild=rakes(q,n,7.3,8.,.25,9.,busy*.7,37.);
  vec2 nick=pits(q,paint?8.:12.,(paint?.18:.42)*busy,3.);
  // Smears: broad wiped streaks that run along him, and dried drops with a rim.
  float wipe=smoothstep(.50,.74,noise(q*vec3(15.,2.6,2.6)+cloud*2.)*.65+noise(q*vec3(43.,5.,5.))*.35)*smoothstep(.42,.62,fbm(q*2.1+20.))*uWear;
  float drop=fbm(q*5.7+60.),tide=(smoothstep(.60,.625,drop)*smoothstep(.70,.63,drop))*uWear,lines=clamp(big.x+mid.x*.9+wild.x*.8,0.,1.),burr=clamp(big.y+mid.y+wild.y*.7,0.,1.),haze=clamp(big.z*.6+mid.z*.55,0.,1.);
  if(black){ // cast rubber: matte, pebbled, burnished gray where it was hurt, a little polished where it is handled
    vec3 turned=vec3(q.x*.8+q.y*.6,q.y*.8-q.x*.6,q.z)*mat3(1.,0.,0.,0.,.7,.714,0.,-.714,.7);float pebble=abs(noise(turned.yzx*47.)+noise(turned*61.)-1.)*1.8,grainy=noise(turned*29.);
    k.col=mix(vec3(.0036,.0034,.0043),vec3(.0072,.0066,.0080),cloud);k.col*=.80+.35*fine;
    k.rough=.48+.22*(low-.5)+.15*(fine-.5);k.coat=.18;k.coatRough=.29+.16*(low-.5);
    k.high=(pebble-.5)*.00045+(grainy-.5)*.00035+(fine-.5)*.0016;k.rough+=(.4-pebble)*.05;
    float polish=smoothstep(.40,.80,.55*busy+.55*fbm(q*3.1+9.)-.10*tuck)*uWear;k.rough-=polish*.12;k.coat+=polish*.14;k.coatRough-=polish*.07;k.high*=1.-polish*.35;
    float rub=smoothstep(.45,.95,rim*.75+.5*(low-.4)+.25*(fine-.5))*uWear;
    k.col=mix(k.col,vec3(.040,.037,.039),rub*.50);k.rough+=rub*.08;
    k.col+=vec3(.0030,.0027,.0028)*haze*(.4+.6*fine)+vec3(.0020,.0018,.0017)*wipe;k.rough+=haze*.11-wipe*.17-tide*.10;k.coatRough+=haze*.16+lines*.25-wipe*.08+tide*.12;k.col+=vec3(.003,.0026,.0024)*tide;
    float deep=smoothstep(.34,.85,lines);k.col+=vec3(.040,.037,.038)*lines;k.col=mix(k.col,vec3(.165,.153,.156),deep*.8);k.rough+=lines*.17-burr*.09;k.high+=-lines*.0050+burr*.0018;
    float gouge=smoothstep(.05,.45,nick.x);k.high-=gouge*.0050;k.col=mix(k.col,nick.y>.8?vec3(.060,.055,.056):vec3(.003),gouge*.7);k.rough+=gouge*.1;
    float hurt=clamp(s.lip*.45+s.scrape*.62,0.,1.);k.col=mix(k.col,vec3(.092,.085,.088),hurt*.62);
    k.col=mix(k.col,vec3(.022,.020,.022),s.cut*.7);k.rough+=s.cut*.15+s.scrape*.12+s.smear*.08;k.col+=vec3(.012,.011,.011)*s.smear*(.4+fine);k.coat*=1.-clamp(s.cut+s.scrape*.8+s.smear*.3+lines*.8+haze*.4,0.,1.);
    k.high+=-s.cut*.0085+s.lip*.0026-s.scrape*.0016;k.worn=rub;k.col=mix(k.col,vec3(.030,.026,.024),dirt*.35);dust*=1.15;
  }else if(cloth){ // white boxing-glove leather. Pebbles and stitches are live; here lie its folds, wear and dirt
    Hide g=hide(p,node);vec3 m=node>4.5?vec3(-p.x,p.yz):p,ft=m-vec3(-.2287,.0594,0.);Seam sew=seams(m);
    // The thumb's foot is stretched most in the fist: only broad, soft marks there, no fine ones that would be drawn into streaks.
    float ta=dot(ft,vec3(-.8157,-.5771,-.0401)),calm=smoothstep(-.12,.02,ta)*smoothstep(.42,.24,ta)*smoothstep(.32,.24,length(ft-vec3(-.8157,-.5771,-.0401)*ta))*.85,keep=1.-calm;
    fine=mix(fine,.5,calm);low=mix(low,.45,calm);lines*=keep;haze*=keep;wipe*=keep;tide*=keep;nick*=keep;s.scrape*=keep;s.cut*=keep;s.lip*=keep;g.bend*=keep;g.wrist*=keep;rim*=keep;cloud=mix(cloud,.5,calm);
    // A seam is a pressed-in line; the leather swells beside it and draws together at every stitch.
    float beside=abs(sew.off),fold=max(.0060,texel*1.1),line=exp(-beside*beside/(fold*fold))*sew.on*(1.-.45*sew.roll),puff=(beside-.026)/.015,swell=exp(-puff*puff)*sew.on,pucker=swell*sew.sew*(.5-.5*cos(sew.at*184.8));
    float back=smoothstep(-.35,.45,n.z),lump=noise(q*46.),pit=smoothstep(.05,.5,nick.x);
    // Wrinkles run across where it bends: fine on the stretched back, deeper inside. Around the wrist they circle the arm.
    float w1=1.-abs(noise(vec3(g.along*34.+low*2.2,g.across*7.,g.id))*2.-1.),w2=1.-abs(noise(vec3(g.along*78.+fine*1.2,g.across*13.,g.id+9.))*2.-1.),w3=1.-abs(noise(vec3(g.h*30.+low*1.8,g.turn*2.6))*2.-1.);
    float folds=max(pow(w1,5.)*g.bend*mix(.9,.30,back),pow(w3,6.)*g.wrist*.45),thin=pow(w2,4.)*max(g.bend,g.wrist*.6)*mix(.8,.5,back);
    float crack=smoothstep(.90,.98,1.-abs(noise(q*vec3(38.,62.,38.)+fine*2.)*2.-1.))*smoothstep(.45,.85,g.bend*(.45+low))*uWear;
    k.col=mix(vec3(.515,.497,.467),vec3(.565,.547,.517),cloud);k.col*=1.+.06*(fine-.5);
    // Struck places are rubbed dull and gray, and in their middle the raw hide shows.
    float worn=clamp(max(g.tip*.8,g.knuckle*back)*(.45+2.2*(low-.30))+.25*rim*fine,0.,1.)*uWear,bare=clamp(smoothstep(.42,.80,worn*.70+.55*(fine-.5)+.22*(lump-.5)+.30*s.scrape),0.,1.),polish=smoothstep(.40,.70,fbm(q*1.9+21.))*(1.-worn);
    k.rough=.31-.05*polish+.04*(fine-.5);k.coat=.85+.15*polish;k.coatRough=.20-.04*polish;
    k.high=-folds*.0062-thin*.0013-crack*.0007+swell*.0034-line*.0062-pucker*.0016-pit*.0020-s.cut*.0040+s.lip*.0010-s.scrape*.0006-lines*.0008;
    k.col*=mix(vec3(1.),vec3(.86,.76,.60),clamp(folds*.9+thin*.45,0.,1.));k.col=mix(k.col,vec3(.30,.235,.175),crack*.40);k.col*=mix(vec3(1.),vec3(.52,.43,.35),clamp(line*(.55+.45*fine)+swell*.10*low,0.,1.));
    k.col*=mix(vec3(1.),vec3(.72,.655,.60),worn*.62);k.col=mix(k.col,vec3(.43,.325,.235),bare*.50);
    // Pink from the ring, and the gray that gathers under the hem.
    float ringed=smoothstep(-.19,-.07,g.h)*smoothstep(.42,.66,noise(vec3(g.h*7.,g.turn*5.))*.6+fine*.4),under=smoothstep(.045,.0,abs(g.h+.122))*smoothstep(.36,.27,g.r);
    k.col*=mix(vec3(1.),vec3(1.,.60,.72),ringed*.45*uWear);k.col*=mix(vec3(1.),vec3(.66,.58,.50),clamp(under*(.45+.6*fine)+tide*.12+wipe*.12+g.wrist*.25*low,0.,1.));
    float mark=clamp(s.scrape*1.1+s.smear*.55+lines*.35,0.,1.);k.col*=mix(vec3(1.),vec3(.46,.41,.385),mark*.70);k.col=mix(k.col,vec3(.28,.215,.17),s.cut*.55);k.col*=1.-pit*.18;
    k.rough+=bare*.22+worn*.10+folds*.06+mark*.12+s.cut*.12+wipe*.03;k.coat*=1.-clamp(bare+worn*.35+mark*.7+folds*.4+s.cut+haze*.2,0.,1.);k.col*=mix(vec3(1.),vec3(.78,.69,.60),dirt*.6);k.worn=worn;dust*=.10;
  }else if(paint){ // enamel on metal: pink, or the white band. Chips show primer, then steel
    bool pink=kind<2.5;k.col=pink?mix(vec3(.46,.005,.100),vec3(.58,.010,.145),cloud):mix(vec3(.62,.585,.58),vec3(.70,.67,.665),cloud);k.col*=.92+.16*fine;
    k.rough=.42+.10*(low-.5)+.06*(fine-.5);k.coat=.72;k.coatRough=.075+.12*wipe+.07*low;k.high=(noise(q*24.)-.5)*.0016+(noise(q*9.)-.5)*.0016;
    float ragged=rim*.95+.62*(fbm(q*13.)-.5)+.30*(noise(q*60.)-.5),hit=nick.x*(.6+rim);
    float bare=max(max(smoothstep(.80,.88,ragged)*uWear,s.chip),smoothstep(.30,.42,hit)),prim=max(max(smoothstep(.69,.75,ragged)*uWear,smoothstep(.01,.25,s.chip)),smoothstep(.10,.18,hit)),lift=max(smoothstep(.60,.69,ragged)*uWear,smoothstep(.02,.10,hit))*(1.-prim);
    // The rings under the cuffs rub on leather and take every knock: dull, raked round and across, worn to the primer on the bulge.
    float hoop=pink&&node>1.5?uWear:0.,rake=0.,worn=0.;
    if(hoop>0.){rake=clamp(2.1*max(hairs(q,9.,.040,41.),max(hairs(q,18.,.065,43.),hairs(q,13.,.050,47.))),0.,1.);float rub=smoothstep(.62,.80,noise(vec3(q.x*6.,q.y*95.,q.z*6.)))*smoothstep(.40,.62,fbm(q*6.+21.));rake=max(rake,rub*.75);worn=smoothstep(.47,.66,fbm(q*5.5+9.)*.75+.25*noise(q*38.));
      float flake=smoothstep(.60,.66,fbm(q*9.+3.)*.72+.28*noise(q*44.)+.10*rim);prim=max(prim,flake);bare=max(bare,smoothstep(.665,.71,fbm(q*9.+3.)*.72+.28*noise(q*44.)+.10*rim));}
    bare=max(bare,smoothstep(.55,.9,s.cut));prim=max(prim,smoothstep(.15,.5,s.cut));
    k.col*=1.-lift*.35;k.high+=lift*.0008;
    k.col=mix(k.col,pink?mix(vec3(.60,.50,.52),vec3(.52,.30,.36),fine):vec3(.33,.285,.29),prim);k.rough=mix(k.rough,.70,prim);k.coat*=1.-prim;
    float oxide=smoothstep(.46,.72,fbm(q*21.));vec3 iron=mix(vec3(.46,.44,.425),vec3(.20,.075,.035),oxide*.7);
    k.col=mix(k.col,iron,bare);k.metal=bare*(1.-oxide*.6)*.55;k.rough=mix(k.rough,mix(.40,.78,oxide),bare);
    float fade=clamp(lines*.8+haze*.12+s.scrape*.6,0.,1.)*(1.-prim);k.col=mix(k.col,pink?vec3(.62,.16,.27):vec3(.40,.36,.36),fade*.50);k.coat*=1.-clamp(fade*.8+haze*.2,0.,1.);k.coatRough+=fade*.3+haze*.14;k.rough+=fade*.2;
    k.col*=mix(vec3(1.),vec3(.72,.62,.58),clamp(tide*.35+wipe*.2+haze*.15,0.,1.));
    if(hoop>0.){float on=1.-prim;k.col=mix(mix(k.col,vec3(.50,.10,.20),worn*.55*on),vec3(.74,.36,.45),rake*.85*on);k.col*=1.-.30*smoothstep(.35,.8,tuck+.4*(fine-.4));k.rough+=(worn*.20+rake*.16+(grit-.5)*.10)*on;k.coat*=1.-clamp(.35+worn*.5+rake,0.,1.);k.coatRough+=.12+worn*.15;k.high+=-rake*.0034+((noise(q*58.)-.5)*.0016+(fine-.5)*.0022)*on;}
    k.high+=-prim*.0024-bare*.0026-s.cut*.004-s.scrape*.0010-lines*.0011;k.worn=bare;
  }else if(sole){ // soles: chalky rubber, dirt trodden into every pore, edges walked off
    float pore=noise(q*64.),grain=fbm(q*22.);k.col=mix(vec3(.47,.43,.415),vec3(.58,.545,.525),cloud);k.rough=.80+.12*(fine-.5)-.06;k.high=(pore-.5)*.0009+(grain-.5)*.0011;
    float walk=smoothstep(.10,.0,p.y+.06*(low-.5))*uWear,rub=smoothstep(.50,1.,rim*.8+.6*(fine-.4))*uWear,grime=smoothstep(.50,.28,grain+.25*(pore-.5))*(.25+.7*busy);
    float dark=clamp(walk*(.25+.6*fine)+rub*.28+grime*.34+s.smear*.55*fine*1.6+s.scrape*.5+s.cut*.8+lines*.50+haze*.16+wipe*.14,0.,.88);
    k.col=mix(k.col,vec3(.21,.170,.148),dark);k.rough+=dark*.08-wipe*.08;float gone=smoothstep(.05,.4,nick.x);k.high-=gone*.0060+s.cut*.008+s.scrape*.002+rub*.0025*fine+lines*.0022;k.col*=1.-gone*.45;k.worn=dark;
  }else{ // horn bracket: dark pink, once clear, now dull from handling
    k.col=mix(vec3(.090,.0030,.031),vec3(.150,.006,.053),cloud);k.rough=.48+.14*(low-.5);k.coat=.45;k.coatRough=.20+.12*wipe;k.high=(low-.5)*.0014+(abs(noise(q*48.)-.5)-.25)*.0009;
    float rub=smoothstep(.55,1.,rim*.85+.5*(low-.4))*uWear;k.col=mix(k.col,vec3(.30,.09,.16),rub*.45);k.rough+=rub*.12;k.coat*=1.-rub*.6;
    float hurt=clamp(s.lip+s.scrape*.7+lines*.7+haze*.12,0.,1.);k.col=mix(k.col,vec3(.27,.11,.165),hurt*.55);k.high+=-s.cut*.009+s.lip*.003-lines*.0022;k.rough+=s.cut*.2+s.scrape*.2+haze*.08;k.coat*=1.-hurt*.8;
    float gouge=smoothstep(.05,.45,nick.x);k.high-=gouge*.004;k.col*=1.-gouge*.5;
  }return k;}
`;
// Worked out live, per pixel, on top of the baked sheet: finer than the sheet can hold. Rest-pose place `vAt`, smooth normal `vOut`,
// `what` = kind number. `paint` finds the slope of the fine relief in rest space; `bump` turns it into the view through the
// screen's own steps, so it sticks to a glove that closes. All of it fades before it gets smaller than a pixel.
export const LIVE = {
  head: `${SEAMS}
const mat3 sTurn=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);
vec3 sSlope=vec3(0.),sFist=vec3(0.);
float s1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
// Noise with its slope.
vec4 sNoise(vec3 p){vec3 i=floor(p),f=p-i,u=f*f*(3.-2.*f),d=6.*f*(1.-f);
  float a=s1(i),b=s1(i+vec3(1,0,0)),c=s1(i+vec3(0,1,0)),e=s1(i+vec3(1,1,0)),g=s1(i+vec3(0,0,1)),h=s1(i+vec3(1,0,1)),j=s1(i+vec3(0,1,1)),l=s1(i+vec3(1,1,1));
  vec4 lo=vec4(a,b,c,e),hi=vec4(g,h,j,l),m=mix(lo,hi,u.z);vec2 y=mix(m.xy,m.zw,u.y),x=mix(m.xz,m.yw,u.x),z=mix((hi-lo).xy,(hi-lo).zw,u.y);
  return vec4(mix(y.x,y.y,u.x),vec3(y.y-y.x,x.y-x.x,mix(z.x,z.y,u.x))*d);}
// One bundle of hairlines per cell; they thin out before the border of the cell. xyz slope, w line.
vec4 sHairs(vec3 p,vec3 n,float lanes,float turn,float px){vec3 k=floor(p),f=p-k-.5;float a=s1(k+3.),b=s1(k+9.),r0=s1(k+17.);vec3 dir=(abs(dot(n,vec3(0.,.573,-.819)))>.8?vec3(.9,1.,.2):vec3(0.,.7,-1.))+(vec3(a,b,r0)-.5)*turn;dir-=n*dot(dir,n);float flat_=length(dir);dir/=flat_+1e-4;vec3 o=cross(n,dir);
  float v=dot(f,dir),u=dot(f,o)+v*v*(b-.5)*.2,x=u*lanes,L=floor(x),r=s1(vec3(L,a*83.,b*71.)),e=x-L-.5-(r-.5)*.5,w=max(.07+.10*fract(r*7.),px*lanes*.6),g=exp(-e*e/(w*w));
  vec3 c=abs(f);g*=smoothstep(.4,.6,flat_)*smoothstep(.5,.28,max(c.x,max(c.y,c.z)))*step(.55,fract(r*13.))*fract(r*29.)*min(1.,.12/w);return vec4(o*(e/w)*g,g);}
// Leather: small pebbles of all sizes, nearly flat on top, with narrow creases between them. xyz slope, w how deep in a crease.
vec4 sHide(vec3 p){vec3 i=floor(p-.5),u1=vec3(0.),u2=u1;float a=9.,b=9.;
  for(int k=0;k<8;k++){vec3 c=i+vec3(k&1,(k>>1)&1,k>>2),r=fract(vec3(1.,7.31,13.7)*s1(c)+vec3(0.,s1(c+19.),0.)),d=p-c-.5-(r-.5)*.74;float l=dot(d,d);if(l<a){b=a;u2=u1;a=l;u1=d;}else if(l<b){b=l;u2=d;}}
  a=sqrt(a);b=sqrt(b);float e=clamp((b-a)/.42,0.,1.);return vec4((u2/max(b,1e-3)-u1/max(a,1e-3))*4.6*e*(1.-e)-u1*.8,1.-e*e*(3.-2.*e));}
// A row of stitches: x along, y beside it. xy slope, z thread, w the needle's holes and the groove.
vec4 sSew(vec2 p){float f=(fract(p.x/.034)-.5)*.034;vec2 d=vec2(f-clamp(f,-.0082,.0082),p.y);float l=length(d)/.0062,on=smoothstep(1.,.80,l);
  return vec4(-d/.0062*on*smoothstep(1.02,.5,l*.6)*.75,on,(1.-on)*max(smoothstep(1.9,1.,l)*.45,smoothstep(.0045,.0020,length(vec2(abs(f)-.017,p.y)))));}`,
  paint: `
  {vec3 sn=normalize(vOut),step_=fwidth(vAt);float px=max(step_.x,max(step_.y,step_.z));vec3 sq=vAt+vNode*13.;
  #define SEEN(f) (1.-smoothstep(.22,.60,px*(f)))
  if(what<.5){ // rubber: pebbled skin, sanded grain, and hairlines everywhere
    vec3 st=sTurn*sq;vec4 b=sNoise(st.yzx*171.),a=sNoise(st*83.+b.yzw*.16);float sa=SEEN(83.),sb=SEEN(171.);
    sSlope=(a.yzw*.068*sa+b.wyz*.060*sb)*sTurn;gOrm.g+=(.5-a.x)*.16*sa+(b.x-.5)*.12*sb;c0.rgb*=1.+(a.x-.5)*.7*sa;
    vec4 h=sHairs(sq*7.3,sn,34.,1.8,px*7.3),l=sHairs(sq*12.1+5.,sn,20.,9.,px*12.1);float many=.15+.95*smoothstep(.34,.72,sNoise(sq*3.3).x),line=(h.w+l.w*.55)*many;
    sSlope+=(h.xyz+l.xyz*.6)*.34*many*SEEN(150.);c0.rgb+=vec3(.075,.069,.071)*line;gOrm.g+=line*.06;gCoat*=1.-min(line,1.)*.7;
  }else if(what<1.5){ // leather
    vec3 g=vec3(vNode>4.5?-vAt.x:vAt.x,vAt.yz);
    vec4 a=sNoise(sq*6.);float big=1.-smoothstep(.12,.68,px*104.),tiny=SEEN(230.);vec4 b=sNoise(sq*230.),h=vec4(0.);float shut=0.;
    #ifdef GLOVE
    shut=vFist.w;
    #endif
    // The leather of a closed hand is stretched and pressed: there the pebbles are laid out on the fist instead.
    // One or the other; both only for the moment in between.
    shut=smoothstep(.35,.65,shut);
    if(shut<1.)h=sHide(sTurn*(sq*104.)+a.yzw*1.3+b.yzw*.13*tiny);
    #ifdef GLOVE
    if(shut>0.){vec3 fq=vFist.xyz+vNode*13.;vec4 fa=sNoise(fq*6.),fh=sHide(sTurn*(fq*104.)+fa.yzw*1.3);sFist=fh.xyz*sTurn*.105*shut;h*=1.-shut;h.w+=fh.w*shut;}
    #endif
    // Stretched over the knuckles and tips the pebbles lie flatter.
    float full=(.78+.5*(a.x-.5))*(1.-.45*smoothstep(-.48,-.66,g.y)-.45*smoothstep(.45,.62,abs(g.x))-.15*smoothstep(.1,.22,g.z)*smoothstep(-.10,-.30,g.y));
    // Where it is too small to be seen it leaves its mean shade and dullness behind, so that no patch looks bald.
    float deep=mix(.42,h.w,big);sSlope=(h.xyz*sTurn)*.105*full*big+b.yzw*.030*tiny;sFist*=full*big;
    #ifdef GLOVE
    // Where the thumb folds over, the leather bunches: a few fine lines that run out from the crook.
    if(shut>0.){vec3 c=vec3(vNode>4.5?-vFist.x:vFist.x,vFist.yz)-vec3(-.40,-.17,-.06);float r=length(c.yz),t=atan(c.y,c.z),on=shut*smoothstep(.06,-.04,c.x)*smoothstep(.02,.05,r);
      for(int i=0;i<4;i++){float o=(t-(.35+.42*float(i)+.05*sin(r*30.+float(i)*2.)))*r,w=.0035+.012*r,l=exp(-o*o/(w*w))*on*smoothstep(.15+.05*fract(float(i)*.62),.05,r);sFist+=vec3(0.,c.z,-c.y)/max(r,.01)*o/w*l*.75;c0.rgb*=1.-l*vec3(.20,.24,.28);}}
    #endif
    c0.rgb*=1.-deep*vec3(.10,.115,.14)*full+(b.x-.5)*.05*tiny;
    gOrm.g+=deep*.08+.03*(1.-big);gDull+=.03*(1.-big);gCoat*=1.-deep*.5;
    // Stitches: one row beside every seam, and once around the hem.
    vec4 w=vec4(0.);vec3 ax=vec3(1,0,0),ay=vec3(0,1,0);float seen=SEEN(60.);
    if(px<.012){vec3 r=g-vec3(-.115,.27,-.005);const vec3 up=vec3(-.3894,.9211,0.),sd=vec3(.9211,.3894,0.);float y=dot(r,up)+.078;vec2 e=vec2(dot(r,sd),r.z);
      if(abs(y)<.012&&abs(length(e)-.321)<.017&&dot(vNode>4.5?vec3(-sn.x,sn.yz):sn,up)<-.2){w=sSew(vec2(atan(e.y,e.x)*.2868,y));e=normalize(e);ax=vec3(-e.y*sd.xy,e.x);ay=up;}
      else{Seam m=seams(g);
        #ifdef GLOVE
        m.on*=1.-m.roll*shut;
        #endif
        if(m.on>.5){float o=m.off-.0165,l=exp(-m.off*m.off/1.2e-5);vec3 n1=vNode>4.5?vec3(-sn.x,sn.yz):sn;ay=normalize(m.up-n1*dot(m.up,n1));ax=cross(n1,ay);
        if(abs(o)<.012&&m.sew>.5)w=sSew(vec2(m.at,o));w.w=max(w.w,l*.9);w.y+=m.off*l*170.*(1.-w.z);}}}
    w.zw*=seen;if(w.z+w.w>0.){vec3 s=ax*w.x+ay*w.y;if(vNode>4.5)s.x=-s.x;sSlope=mix(sSlope*(1.-w.z),s,step(.001,w.z));sFist*=1.-w.z;c0.rgb*=mix(vec3(1.),vec3(1.18,1.13,1.02),w.z)*(1.-w.w*.62);gOrm.g+=w.z*.18;gCoat*=1.-max(w.z,w.w);}
  }else if(what<4.5&&what>3.5||what>7.5&&what<8.5){ // soles and bracket
    vec4 a=sNoise(sq*105.),b=sNoise(sq*230.);float sa=SEEN(105.),k=what<5.?1.:.45;sSlope=(a.yzw*.13*sa+b.yzw*.10*SEEN(230.))*k;gOrm.g+=(a.x-.5)*.14*sa;c0.rgb*=1.+(a.x-.5)*.30*sa*k;
    vec4 h=sHairs(sq*8.,sn,26.,9.,px*8.);sSlope+=h.xyz*.3*SEEN(150.);c0.rgb*=1.+h.w*(what<5.?-.3:.8);gCoat*=1.-h.w*.6;
  }else if(painted){ // enamel: orange peel, and swirls from many wipings
    vec4 a=sNoise(sq*38.);sSlope=a.yzw*.022*SEEN(38.);vec4 h=sHairs(sq*6.1,sn,36.,3.,px*6.1),l=sHairs(sq*10.3+5.,sn,24.,9.,px*10.3);float line=(h.w+l.w)*(1.-gOrm.b);
    sSlope+=(h.xyz+l.xyz)*.20*SEEN(150.);gDull+=line*.25+(a.x-.5)*.03;gCoat*=1.-min(line,1.)*.5;c0.rgb*=1.+line*.22;gOrm.g+=line*.1;
  }}`,
  bump: `
  {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);
  vec2 dh=vec2(dot(sSlope,dFdx(vAt)),dot(sSlope,dFdy(vAt)));
  #ifdef GLOVE
  dh+=vec2(dot(sFist,dFdx(vFist.xyz)),dot(sFist,dFdy(vFist.xyz)));
  #endif
  vec3 g=sign(det)*(dh.x*r1+dh.y*r2)/max(abs(det),1e-9);normal=normalize(normal-g/max(1.,length(g)*1.3));}`,
  light: `
  if(what>.5&&what<1.5){reflectedLight.directSpecular*=5.;reflectedLight.indirectSpecular*=4.;}`, // wax: leather mirrors more than plastic
};
