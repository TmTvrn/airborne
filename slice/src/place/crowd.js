// The neighbours. They lean in, jeer when the intruder is hit, gasp when the parcel drops, duck when a Return comes over,
// hold up tiny signs, and at the very end nobody is left in the seats: they are all inside the other you.
import * as T from 'three';
import { V, sin, cos, max, PI, clamp, makeRandom } from '../core/math.js';
import { CAMERA } from '../core/config.js';
import { skin } from '../skin/index.js';
import { hat } from './hats.js';
import { makeSigns } from './signs.js';

// What they write, and for how many seconds it stays up.
const SAY = {
  act: [['nose', 'SHOO', 'GO HOME', 'OUT', 'NO', 'nose'], 4.5],
  ouch: [['10', 'HA!', '9½', 'YES!', '10', 'ENCORE'], 2.6],
  drop: [['POST!', 'OOOH', 'POST!', 'OOOH'], 2.4],
  gulp: [['DAVE?!', 'GIVE HIM/BACK', 'RUDE', 'MUM?', 'PUT IT/BACK'], 3],
  return: [['0', 'RUDE', '1', 'BOO', '0', '2'], 3.4],
  bossIn: [['WOW', 'OOOH', 'BIG!', 'MUM?', '10', 'WOW'], 3.4],
  gust: [['HOLD ON', 'WIND!'], 2.4],
  breath: [['SIGH', 'AGAIN?', 'BOO', 'MUM?'], 3],
  sitdown: [['OUCH', 'OOOH', 'BIG!', 'WOW'], 2.6],
  leafstorm: [['MY LEAF!', 'WIND!', 'HOLD ON', 'MY LEAF!'], 3],
  cavein: [['OOOH', 'MUM?', 'BIG!', 'OUCH'], 3],
  insulted: [['HOW DARE/YOU', 'RUDE', 'BOO', 'HOW DARE/YOU'], 3.2],
  gold: [['GOLD!', 'WOW', 'RUN!', 'GOLD!'], 2.6],
  hello: [['HELLO!', 'HELLO!', 'CAKE?', 'OOOH'], 2.6],
  lights: [['LIGHTS?', 'BOO', 'LIGHTS?', 'SHHH'], 4],
  sneeze: [['BLESS/YOU', 'BLESS/YOU', 'RUDE', 'BLESS/YOU'], 2.2],
  beat: [['BOING', 'AGAIN?', 'BOING', 'BOING'], 1.8],
  won: [['FINE.', 'SIGH', 'CAKE?', 'nose'], 6],
  lost: [['BYE!', 'TA-TA', 'YES!', '10', 'ENCORE'], 6],
};
const SIGNS = 30;

export function audience(scene, seats, breeze) {
  const rnd = makeRandom(121), body = new T.Object3D(), part = new T.Object3D(), eye = V(...CAMERA.at), spot = V();
  const dark = new T.MeshStandardMaterial({ color:'#291333' });
  const coat = skin('wool').clone();
  function group(n, geo, material) {
    const mesh = new T.InstancedMesh(geo,material,n*seats.length);
    mesh.name = 'Balcony';
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }
  const round = new T.SphereGeometry(1,7,4), finger = new T.SphereGeometry(1,4,4), ear = new T.ConeGeometry(1,1,4);
  const heads = group(1,round,coat), fists = group(2,finger,coat), hair = group(2,ear,coat);
  const eyes = group(2,new T.SphereGeometry(1,5,2),dark), mouths = group(1,new T.SphereGeometry(1,6,3),dark);
  const cloth = new T.MeshStandardMaterial({ vertexColors:true, roughness:.85, side:T.DoubleSide }), hats = group(1,ear,cloth);
  hats.name = 'Hats';
  const cast = seats.map(p => ({
    p, size:rnd(.72,1.28), side:rnd(-.32,.32), speed:rnd(3.1,6.3), phase:rnd(2*PI),
    yaw:Math.atan2(-p.x,-p.z), dye:Math.floor(rnd(6)), sign:-1,
  }));
  // Signs go to the near seats first, the rest is spread along the galleries and painted larger.
  const signs = makeSigns(scene,SIGNS), near = cast.map((c,i) => [i,c.p.distanceTo(eye)]).filter(([i]) => !seats[i].shy).sort((a,b) => a[1]-b[1]);
  const pick = [...near.filter((x,i) => i%5===1).slice(0,14), ...near.slice(90).filter((x,i,all) => i%Math.floor(all.length/16)===4)].slice(0,SIGNS);
  const holders = pick.map(([i,d],k) => { cast[i].sign = k; return { up:0, till:0, wait:0, next:'', scale:clamp(d/36,1,2.5) }; });
  const now = { gasp:0, duck:0, shy:0, wave:-1, sulk:0, empty:0 };
  // Nobody can hold an umbrella and a sign. And some forgot their hat.
  const has = (i, what = wear) => (what === 'umbrella' ? i%2 === 0 && cast[i].sign < 0 : i%5 !== 2);
  let wear = null, dealt = 0, hush = 0, meals = 0;

  function say(what, share = .6) {
    const [words,time] = SAY[what];
    if(now.empty > .5) return;
    holders.forEach((h,k) => {
      if((k*7+dealt*3)%10 >= share*10) return;
      h.next = words[(k+dealt)%words.length]; h.wait = .12*((k*5)%7); h.till = time + h.wait;
    });
    dealt++;
  }

  function put(batch,i,x,y,z,sx,sy,sz,roll=0,pitch=0) {
    part.position.set(x,y,z);
    part.scale.set(sx,sy,sz);
    part.rotation.set(pitch,0,roll);
    part.updateMatrix();
    part.matrix.premultiply(body.matrix);
    batch.setMatrixAt(i,part.matrix);
  }
  function board(k, c) {
    const h = holders[k], up = h.up*(2-h.up);
    if(up < .01) { part.scale.setScalar(0); part.updateMatrix(); signs.mesh.setMatrixAt(k,part.matrix); return; }
    spot.copy(body.position);
    part.position.set(spot.x, spot.y + c.size*(.15 + .55*up) - (1-up)*1.6, spot.z);
    part.rotation.set(0, Math.atan2(eye.x-spot.x, eye.z-spot.z), .1*sin(c.phase + body.rotation.z*7) + breeze.u.uLean.value*.35, 'YXZ');
    part.scale.setScalar(h.scale*c.size*.92);
    part.updateMatrix();
    signs.mesh.setMatrixAt(k,part.matrix);
    part.rotation.order = 'XYZ';
  }

  const rest = (empty = 0) => Object.assign(now,{ gasp:0, duck:0, shy:0, wave:-1, sulk:0, empty });
  let last = -1, stage = 0, stand = 0; // seconds until the wave for a boss
  function react(w, dt) {
    if(stand > 0 && (stand -= dt) <= 0) now.wave = 0;
    now.gasp = max(0, now.gasp - dt); now.shy = max(0, now.shy - dt); hush = max(0, hush - dt);
    // Down while anybody is still bouncing about, and a careful moment longer.
    const danger = w.passengers?.length > 0 ? 1 : w.belly?.ready && w.nose?.charge > .45 ? .45 : 0;
    now.duck += (danger-now.duck)*Math.min(1, dt*(danger > now.duck ? 14 : 2.4));
    if(now.wave >= 0 && (now.wave += dt*.75) > 1.6) now.wave = -1;
    now.sulk += ((w.state === 'won' ? 1 : 0)-now.sulk)*Math.min(1,dt*3);
    // They are all needed elsewhere. When it is over they come back to their seats.
    const gone = w.level?.boss === 'double' && !w.level.door && w.state !== 'won' && w.state !== 'title' ? 1 : 0;
    now.empty = gone ? 1 : max(0, now.empty - dt*1.1);
    holders.forEach((h,k) => {
      if(now.empty === 1 && k%2 === 0) { if(h.next !== 'BACK/SOON' && h.next !== 'DO NOT/SIT') { h.next = k%8 ? 'BACK/SOON' : 'DO NOT/SIT'; h.wait = 0; } h.till = 1; }
      h.till -= dt;
      if(h.next && (h.wait -= dt) <= 0 && h.up < .02) { signs.write(k,h.next); if(now.empty < 1) h.next = ''; }
      const show = h.till > 0 && h.wait <= 0 && !(h.next && now.empty < 1);
      h.up = clamp(h.up + (show ? 5 : -5)*dt);
    });
  }

  const own = [...new Set([coat,dark,cloth,signs.mesh.material])].map(m => [m,m.color.clone()]);
  return {
    /** How much light falls on them, 1 is all of it. */
    dim(k) { for(const [m,c] of own) m.color.copy(c).multiplyScalar(k); },
    /** New coats and hats for the place. */
    dress({ coats, wear:hatName }) {
      const tones = coats.map(c => new T.Color(c)); let worn = 0;
      cast.forEach(({ dye },i) => {
        heads.setColorAt(i,tones[dye]); if(hatName && has(i,hatName)) hats.setColorAt(worn++,tones[(dye+3)%tones.length]);
        for(const j of [2*i,2*i+1]) { fists.setColorAt(j,tones[dye]); hair.setColorAt(j,tones[dye]); }
      });
      for(const batch of [heads,fists,hair,hats]) if(batch.instanceColor) batch.instanceColor.needsUpdate = true;
      wear = hatName; hats.visible = !!wear;
      if(wear) { hats.geometry = hat(wear); hats.count = worn; }
      last = -1;
    },
    on(e, w) {
      if(e.type === 'start') { rest(w.level?.boss === 'double' && !w.level.door ? 1 : 0); for(const h of holders) h.up = h.till = 0; meals = dealt = 0; }
      if(e.type === 'act') { now.wave = -.3; say('act'); }
      // Breath held in the dark, then the whole gallery is on its feet.
      if(e.type === 'bossIn') { now.gasp = 1.95; now.wave = -1; say('bossIn',2); stand = 2.04; }
      // The ones in the bushes duck at every loud noise beside them, and need a while to dare again.
      if(e.type === 'snipe' || e.type === 'unplug' || e.type === 'ouch' || e.type === 'boom' || (e.type === 'lob' && e.big > .8)) now.shy = 2.2;
      if(e.type === 'lastBreath') { now.gasp = 2.4; }
      if(e.type === 'gasp') now.gasp = e.seconds + .4;
      if(e.type === 'sitdown' || e.type === 'cavein' || e.type === 'leafstorm' || e.type === 'insulted') { now.gasp = 1.1; say(e.type,.7); hush = 4; }
      if(e.type === 'gold' && e.state === 'in') { say('gold',.5); hush = 4; }
      // At the top of a chain even they get up. They would never admit it.
      if(e.type === 'chain' && e.stage >= 4 && e.stage > stage) now.wave = 0;
      if(e.type === 'chain' || e.type === 'chainDrop') stage = e.stage ?? 0;
      if(e.type === 'ouch') say('ouch',.8);
      if(e.type === 'drop' && e.what === 'ram') { now.gasp = 1.5; if(!hush) { say('drop',.5); hush = 4; } }
      if(e.type === 'gulp' && ++meals%4 === 0 && !hush) { say('gulp',.4); hush = 6; }
      if(e.type === 'return' && e.burst) say('return',.7);
      if(e.type === 'cake') { if(e.state === 'hit') { now.gasp = 1.6; say('insulted',.7); } else { say('hello',e.state === 'in' ? .5 : .8); if(e.state !== 'in') now.wave = 0; } }
      if(e.type === 'act' && w.rules?.dark) say('lights');
      if(e.type === 'lights') now.gasp = 1.5;
      if(e.type === 'sneeze' && e.power > .6 && !hush) { say('sneeze',.6); hush = 3; }
      if(e.type === 'beat' && e.n && e.n%5 === 0) { say('beat',.5); now.wave = 0; }
      if(e.type === 'point') { if(e.you) now.wave = 0; say(e.you ? 'drop' : 'ouch',.5); }
      if(e.type === 'gust' && !hush) say('gust',.4);
      if(e.type === 'breath' || e.type === 'won' || e.type === 'lost') say(e.type);
    },
    tick(w,t,dt) {
      if(t === last) return react(w,dt);
      if(t < last) rest(now.empty); // the clock was turned back: a new round
      last = t; react(w,dt);
      const { gasp, duck, shy, wave, sulk, empty } = now, calm = 1-sulk, lean = breeze.u.uLean.value;
      const cheer = w.state === 'lost' ? 1 : w.hurt, oh = Math.min(1,gasp*4), low = Math.min(1,duck);
      let worn = 0;
      // Left. Right. Left.
      const ball = w.rules?.tennis ? w.throws.find(x => x.tennis && !x.dead) ?? w.shots.find(x => x.borrowed) ?? { p:w.nose.tip } : null;
      const look = (p,yaw) => { if(!ball) return yaw; const d = Math.atan2(ball.p.x-p.x,ball.p.z-p.z)-yaw; return yaw + clamp(Math.atan2(sin(d),cos(d)),-1.1,1.1); };
      cast.forEach(({p,size,side,speed,phase,yaw,sign},i) => {
        const a = t*speed + phase, rise = Math.max(0,sin(a)) ** 3;
        // A wave runs along the galleries when the next round begins, as waves do.
        const at = wave < 0 ? 0 : Math.max(0,1-Math.abs((Math.atan2(p.z,p.x)+1.2)/2.4-wave)*7);
        const leap = (rise * (i%4 === 0 ? .42 : .09) + cheer*rise)*(1-oh)*(1-low)*calm + at*.7;
        body.position.copy(p);
        breeze.ride(p,body.position);
        // One of them has slept through the whole evacuation.
        const left = empty > 0 && i%37 !== 11 ? clamp((1-empty)*1.6 - (i%9)*.07) : 1, away = left < 1 ? left : 1;
        body.position.y += size*(.52 + leap - low*(.5+.16*(i%3)) - .1*sulk) + (away < 1 && away > 0 ? 2*sin(away*PI) : 0);
        if(p.shy) body.position.y -= 2.6*Math.max(Math.min(1,shy*3)*(shy > .5 ? 1 : shy*2), clamp(3*sin(t*.55+i*2.1)-.9)); // peeps out, thinks better of it
        body.rotation.set(.16 + side*.4 + .3*sulk + .3*low,look(p,yaw) + .18*sin(a*.45)*(1-oh),side*.4 + .08*cos(a)*calm + lean*.4,'YXZ');
        body.scale.setScalar(size*away);
        body.updateMatrix();
        put(heads,i,0,0,0,.48,.63,.43);
        const mouth = .035 + .105*rise*calm;
        put(mouths,i,0,.025-.05*oh,.433,.145,mouth + (.16-mouth)*Math.max(oh,at*.7),.05);
        for(let k=0; k<2; ++k) {
          const s = k*2-1, j=i*2+k, wide = 1 + .5*oh;
          put(eyes,j,.19*s,.23,.37,.073*wide,.085*wide*(1-.6*sulk),.064);
          put(hair,j,.24*s,.7-.1*low,0,.11,.54,.102,-s*(.52 + .6*low + .5*sulk - .2*oh) - lean*.5);
          const busy = sign >= 0 && holders[sign].up > .1;
          let lift = busy && k ? 1.45 : (.4+.52*sin(a+k*1.3))*calm - .5*sulk + .4*cheer + 1.1*at, x = s*(.41+.22*cos(lift)), y = .04+.25*sin(lift), z = .06;
          // Hands on the cheeks for a gasp, over the head for a duck.
          const hold = Math.max(oh*(1-low),low);
          if(hold > 0 && !busy) { x += (s*(low > oh ? .22 : .36)-x)*hold; y += ((low > oh ? .62 : .02)-y)*hold; z += ((low > oh ? .12 : .36)-z)*hold; lift += (1.3-lift)*hold; }
          put(fists,j,x,y,z,.11,.24,.11,s*(lift-PI/2));
        }
        if(wear && has(i)) {
          const j = worn++;
          // A gust turns umbrellas inside out. They pop back when it is over.
          if(wear === 'umbrella') { const flip = Math.abs(lean) > .55 ? -1 : 1; put(hats,j,.3,flip < 0 ? 2.75 : -.05,.08,1,flip*(flip < 0 ? 1.15 : 1),1,-.12 - lean*.55); }
          else put(hats,j,wear === 'party' ? .1*side : 0,.12-.06*low,0,.95,1,.95,side*.7 - lean*.3 + .06*sin(a*.5));
        }
        if(sign >= 0) board(sign,cast[i]);
      });
      for(const batch of [heads,fists,hair,eyes,mouths,hats,signs.mesh]) batch.instanceMatrix.needsUpdate = true;
    }
  };
}
