// The two materials that wear the baked maps: `shell` with clear lacquer for plastic and paint, `metal` with
// brushed highlights. Both read the same few pictures. Only fresh damage is worked out live.
import * as T from 'three';
import { KINDS } from './fields.js';
import { LIVE as SOFT } from './soft.js';
import { LIVE as METAL } from './metal.js';
// `extra` = { head, glow, uniforms }: GLSL that adds light of its own, like the horn's on the back of his head.
// Where a spot of the glove lies in the fist (its eighth shape in hands.js), and how nearly it is closed: the grain of the leather needs both.
const FIST = `
#ifdef USE_MORPHTARGETS
vFist=vec4(position+getMorph(gl_VertexID,7,0).xyz,clamp(morphTargetInfluences[4]*.3+(morphTargetInfluences[5]+morphTargetInfluences[8])*.8+morphTargetInfluences[6]+morphTargetInfluences[7]+morphTargetInfluences[9],0.,1.));
#else
vFist=vec4(position,0.);
#endif`;
export function makeMaterials(maps, damage, extra = {}) {
  const shared = { tOrm: { value: maps.orm }, tSky: { value: maps.sky }, tBrush: { value: maps.brush }, uDmg: { value: damage?.texture ?? null }, uHurt: { value: 0 }, uTexel: { value: maps.texels / maps.size }, uFlash: { value: 0 }, uShow: { value: 0 }, tRelief: { value: maps.relief }, uFine: { value: 2 } };
  // Nothing about blows is asked until the first one lands.
  if (damage) { const { hit, clear } = damage; damage.hit = (...a) => { shared.uHurt.value = 1; hit.apply(damage, a); }; damage.clear = () => { shared.uHurt.value = 0; clear(); }; }
  const make = (metal, glove) => {
    const live = metal ? METAL : SOFT;
    const m = new T.MeshPhysicalMaterial({ map: maps.color, normalMap: maps.normal, roughness: 1, metalness: 1, vertexColors: !!glove, ...(metal ? { anisotropy: 1 } : { clearcoat: 1, clearcoatRoughness: 0.1 }) });
    Object.assign(m.userData, metal ? {} : extra);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, m.userData.uniforms);
      s.vertexShader = ('uniform sampler2D uDmg;uniform float uHurt;attribute float node;attribute vec3 axisdir;varying vec3 vAxis;varying float vNode;varying vec3 vAt;varying vec3 vOut;\n' + (glove ? '#define GLOVE\nvarying vec4 vFist;\n' : '') + s.vertexShader).replace('#include <begin_vertex>', `#include <begin_vertex>\nvAt=position;vOut=normal;vNode=node;vAxis=normalMatrix*axisdir;
        ${glove ? FIST : ''}`)
        .replace('#include <displacementmap_vertex>', '#include <displacementmap_vertex>\nif(uHurt>0.)transformed-=objectNormal*textureLod(uDmg,uv,2.).r*(abs(node-1.)<.1?.03:.11);');
      s.fragmentShader = `${glove ? '#define GLOVE\nvarying vec4 vFist;\n' : ''}varying vec3 vAxis;uniform mat3 normalMatrix;uniform int uShow;uniform sampler2D tRelief;uniform sampler2D tOrm,tSky,tBrush,uDmg;uniform float uHurt,uTexel,uFlash,uFine;varying float vNode;varying vec3 vAt;varying vec3 vOut;vec4 gOrm,gSky,gHurt=vec4(0.),gNor;float gCoat,gDull,gBrush;vec3 gBent;
        ${m.userData.head ?? ''}
${live.head}\n` + s.fragmentShader
        .replace('#include <map_fragment>', `gOrm=texture2D(tOrm,vMapUv);gSky=texture2D(tSky,vMapUv);vec4 c0=texture2D(map,vMapUv);gCoat=c0.a;gNor=texture2D(normalMap,vMapUv);gDull=gNor.a;if(uHurt>0.)gHurt=texture2D(uDmg,vMapUv);${metal ? 'gBrush=texture2D(tBrush,vMapUv).b;' : ''}
          ${m.userData.cut ?? ''}
          float what=gOrm.r*${KINDS.length - 1}.;bool painted=what>1.5&&what<3.5;
          if(uFine>.5){${live.paint}
          }
          if(uHurt>0.){vec3 raw=painted?vec3(.40,.385,.375):what<.5?vec3(.12,.11,.115):what<1.5?vec3(.42,.35,.33):c0.rgb*.7;float line=painted?gHurt.g*.7:gHurt.g;
            c0.rgb=mix(c0.rgb,mix(raw,vec3(.55,.49,.50),painted?.35:.2),line*.75);c0.rgb=mix(c0.rgb,raw,gHurt.b*(painted?1.:.55));c0.rgb*=1.-.75*gHurt.a;
            gOrm.b=mix(gOrm.b,painted?1.:gOrm.b,gHurt.b);gOrm.g=clamp(gOrm.g+line*.22+gHurt.a*.3+gHurt.b*(painted?.05:.12),0.,1.);gCoat*=1.-max(gHurt.b,line*.8);}
          diffuseColor.rgb*=c0.rgb;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gOrm.g;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gOrm.b;')
        .replace('#include <normal_fragment_maps>', `vec3 mapN=gNor.xyz*2.-1.;
          if(uHurt>0.){vec2 e=vec2(1./1024.,0.);
            #define HIGH(o) dot(texture2D(uDmg,vMapUv+o).rgb,vec3(-.13,-.006,-.007))
            vec2 g=vec2(HIGH(e.xy)-HIGH(-e.xy),HIGH(e.yx)-HIGH(-e.yx))/(2.*e.x)*uTexel;mapN=normalize(mapN-vec3(g*uHurt,0.));}
          normal=normalize(tbn*mapN);
          ${metal ? live.bump : `vec3 baked=normal;if(uFine>.5){${live.bump}
          }`}`)
        // The lacquer lies over the relief and evens it out; the live grain shows through it by half.
        .replace('#include <clearcoat_normal_fragment_maps>', metal ? '' : 'clearcoatNormal=normalize(tbn*vec3(mapN.xy*.7,mapN.z)+(normal-baked)*.5);')
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          ${metal ? `{float k=gBrush*(1.-gHurt.g*.6)*smoothstep(.2,.6,length(vAxis));vec3 along=normalize(vAxis-normal*dot(normal,vAxis)+1e-5);material.anisotropy=k;material.anisotropyB=along;material.anisotropyT=cross(along,normal);material.alphaT=mix(pow2(material.roughness),1.,pow2(k));}`
          : 'material.clearcoat=gCoat;material.clearcoatRoughness=clamp(gDull+gHurt.g*.3+gHurt.a*.4,.03,1.);'}`)
        // Corners get no light of the surroundings, and mirror nothing that is hidden behind another part.
        .replace('#include <aomap_fragment>', `float open=clamp(gSky.a*1.04,0.,1.);open=${metal ? 'mix(open,1.,.35)' : glove ? 'max(open,.80)' : 'pow(open,1.2)'};gBent=normalize(normalMatrix*(gSky.rgb+vOut*1e-3));
          vec3 mirror=reflect(-geometryViewDir,normal);float seen=clamp(smoothstep(-.35-open*.6,.55-open*.55,dot(mirror,gBent))*mix(.25,1.,open)+open*open*.35,0.,1.);
          ${glove ? 'seen=mix(seen,1.,.65)*smoothstep(-.1,.8,vColor.g);' : ''}reflectedLight.indirectDiffuse*=mix(open,1.,.04)+vec3(.10,.03,.05)*open*(1.-open)*diffuseColor.rgb;reflectedLight.indirectSpecular*=mix(seen,1.,${metal ? '.55' : '.05'});reflectedLight.directDiffuse*=mix(open,1.,.72);reflectedLight.directSpecular*=mix(open,1.,.6);
          ${metal ? '' : 'clearcoatSpecularIndirect*=mix(seen,1.,.05);'}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          ${live.light}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          ${m.userData.glow ?? ''}
          totalEmissiveRadiance+=uFlash*vec3(1.,.55,.7);`)
        // The map viewer: each map as it lies on him.
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          if(uShow>0){vec3 v=vec3(0.),b=texture2D(tBrush,vMapUv).rgb;if(uShow==1)v=sRGBTransferOETF(vec4(c0.rgb,1.)).rgb;else if(uShow==2)v=texture2D(normalMap,vMapUv).rgb;else if(uShow==3)v=vec3(.5+texture2D(tRelief,vMapUv).r*42.);
            else if(uShow==4)v=vec3(gOrm.g);else if(uShow==5)v=vec3(gOrm.b);else if(uShow==6)v=vec3(gCoat);else if(uShow==7)v=vec3(gDull);else if(uShow==8)v=${metal ? 'mix(vec3(.12),vec3(b.xy,.6),b.z)' : 'vec3(.12)'};
            else if(uShow==9)v=vec3(gSky.a);else if(uShow==10)v=normalize(gSky.rgb+1e-4)*.5+.5;else if(uShow==11)v=vec3(.12)+gHurt.rgb;else if(uShow==12)v=.55+.45*cos(6.2832*(gOrm.r*2.3+vec3(0.,.33,.67)));gl_FragColor=vec4(v,1.);}`);
    };
    m.customProgramCacheKey = () => `hero2${metal}${!!glove}${m.userData.key ?? ''}`;
    return m;
  };
  return { shell: make(false), metal: make(true), glove: make(false, true), shared, make };
}
