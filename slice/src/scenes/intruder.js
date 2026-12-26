// The one who is not invited, as an actor. In play the rules move its nose, here a script does. Everything else is the same puppet.
import { V } from '../core/math.js';

const REST = { base: V(0, 6.4), bend: V(4, 4), tip: V(8, 6) };
const CALM = { guilt: 0, pride: 0, wince: 0, doze: 0, nod: 0, heave: 0, strain: 0, stuff: 0, sneeze: 0, bubble: 0, strut: 0 };

export function makeIntruder(hero, group) {
  const { root } = hero, home = root.parent, nose = { base: V(), bend: V(), tip: V(), aim: V(1, 0, 0), charge: 0, over: 0, fired: 1, last: 0, kick: 0, suck: 0, wet: 1, spray: false, gulps: [] };
  const w = { t: 0, state: 'play', rest: 0, hurt: 0, plug: 0, nose, belly: { list: [], max: 6, ready: false }, foes: [], throws: [], shots: [], rules: {} };
  let feel = CALM, after = null, turn = 0, on = false;
  const me = {
    seen: false, root, parts: hero.parts, nose,
    /** Stands at x, z. `yaw` 0 looks towards the play camera, like everybody else. */
    at(x, z, yaw = 0, { y = 0, size = 1, roll = 0, pitch = 0 } = {}) { me.seen = true; root.position.set(x, y, z); root.scale.setScalar(size); root.rotation.set(roll, yaw + Math.PI, pitch, 'YXZ'); return me; },
    /**
     * How it looks and feels. `look` [to the side, up] where the head points, `tip` and `bend` where the nose is (its own space, +x is ahead),
     * `laugh` 0..1 the jaw, `lids` how far they are closed (one number or left and right), `eyes` [to the side, up] on top of the look,
     * `belly` who is inside, `t` the time of its breath, any mood of hero/moods.js, any field of the rules' nose, and `also(parts, t)` on top of it all.
     */
    act({ look = [0, 0], tip, bend, base, belly = [], hurt = 0, plug = 0, rest = 0, laugh = 0.3, lids = null, eyes = [0, 0], also = null, ...more } = {}) {
      nose.base.copy(base ? V(...base) : REST.base); nose.bend.copy(bend ? V(...bend) : REST.bend); nose.tip.copy(tip ? V(...tip) : REST.tip);
      Object.assign(nose, { charge: 0, fired: 1, last: 0, kick: 0, suck: 0, wet: 1, spray: false, gulps: [] });
      nose.aim.set(Math.cos(look[0]), look[1], Math.sin(look[0]));
      feel = { ...CALM }; for (const [k, v] of Object.entries(more)) if (k in CALM) feel[k] = v; else if (k in nose) nose[k] = v;
      Object.assign(w, { hurt, plug, rest }); w.belly.list = belly; w.belly.ready = belly.length >= 3; after = (p, t) => {
        p.jaw.rotation.z += 0.12 - 0.5 * laugh; p.pupils.forEach((x, i) => { x.rotation.y -= eyes[0]; x.rotation.z = Math.min(x.rotation.z + eyes[1], 0.36 - 0.8 * (lids === null ? 0 : [].concat(lids)[i] ?? lids)); }); // not through the lid
        if (lids !== null) p.lids.forEach((x, i) => { const shut = [].concat(lids)[i] ?? lids; x.rotation.z = 0.35 - 1.6 * shut; p.pupils[i].scale.x = shut > 0.8 ? 0.4 : 1; });
        also?.(p, t);
      }; return me;
    },
    /** Puts a prop round the nose, `u` of the way to its tip. */
    tie(prop, u) {
      const a = (1 - u) ** 2, b = 2 * u * (1 - u), c = u * u, at = V().addScaledVector(nose.base, a).addScaledVector(nose.bend, b).addScaledVector(nose.tip, c), way = V().subVectors(nose.bend, nose.base).multiplyScalar(1 - u).addScaledVector(V().subVectors(nose.tip, nose.bend), u).normalize();
      root.updateMatrixWorld(); prop.at(0, 0, 0, { size: root.scale.x }); prop.root.position.copy(root.localToWorld(at)); way.transformDirection(root.matrixWorld); prop.root.quaternion.setFromUnitVectors(V(0, 1, 0), way); return prop;
    },
    enter() { on = true; group.add(root); },
    leave() { if (!on) return; on = false; home.add(root); root.visible = true; root.position.set(0, 0, 0); root.scale.setScalar(1); root.rotation.set(0, 0, 0, 'XYZ'); hero.parts.body.position.set(0, 0, 0); hero.rest(); },
    show(time, dt) {
      root.visible = me.seen; if (!me.seen) return;
      w.t = time + 4.6; turn = time; hero.parts.body.position.set(0, 0, 0); hero.stage(w, w.t, dt, feel); after?.(hero.parts, turn);
    },
  };
  return me;
}
