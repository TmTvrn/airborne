// The set, borrowed for a few seconds: everybody of the play waits in the dark, the lamps move, and all of it is put back exactly.
import * as T from 'three';
import { V, clamp, ease, hypot, max } from '../core/math.js';
import { twos } from '../sim/world.js';
import { makeIntruder } from './intruder.js';
import { PROPS, makeProp } from './props.js';

const BOX = 17; // half the side of the field that gets shadows. In play it is 56, close up that would be all steps
const BLANK = { a: 0, d: 20, wind: 0, flash: 0, pull: 0, sail: false, load: null, crew: false, leaving: false, stuck: false, daze: 0, fist: 0, timer: 1, roof: 1, up: 1, since: 9, gold: false, cake: false, away: 0, panic: 0, down: undefined };

/** A puppet and its strings. Whoever is not put somewhere in a picture is not in it. */
function makePlayer(kind, name, body, seed) {
  const e = { id: name, kind, p: V(0, 2, 0), v: V(), seed, s: 'in', t: 9, ...BLANK };
  const me = {
    kind, body, e, parts: body.parts, root: body.root, seen: false, size: 1, turn: [0, 0, 0], after: null,
    /** Stands at x, z looking along `yaw` (0: towards the play camera, PI/2 to the right of that). `more`: any field of a foe, size, y (height of the soles), roll, pitch. */
    at(x, z, yaw = 0, { y = 0, size = 1, roll = 0, pitch = 0, ...more } = {}, after = null) {
      Object.assign(e, BLANK, { s: 'in', yaw }, more); me.seen = true; me.size = size; me.turn = [roll, yaw, pitch]; me.after = after;
      e.p.set(x, y + 2 * size, z); e.v.set(0, 0, 0); return me;
    },
    /** Walks through [[second, x, z], ...] and faces where it goes. After the last point it stands, facing `yaw` if given. */
    walk(t, way, more = {}, after = null) {
      let i = 0, far = 0; while (i < way.length - 2 && t >= way[i + 1][0]) { far += hypot(way[i + 1][1] - way[i][1], way[i + 1][2] - way[i][2]); i++; }
      const [t0, x0, z0] = way[i], [t1, x1, z1] = way[i + 1], u = clamp((t - t0) / (t1 - t0)), dx = x1 - x0, dz = z1 - z0, long = hypot(dx, dz), go = u > 0 && u < 1 && long > 0.01;
      const head = Math.atan2(dz, -dx), { yaw, ...rest } = more;
      me.at(x0 + dx * u, z0 + dz * u, u >= 1 && yaw !== undefined ? yaw : head, rest, after);
      e.d = -(far + long * u) / me.size; if (go) e.v.set(dx, 0, dz).divideScalar((t1 - t0) * me.size); return me;
    },
    show(time, dt) {
      me.root.visible = me.seen; if (!me.seen) return;
      e.t = (e.since ?? 9) + time; me.root.position.copy(e.p); me.root.rotation.set(...me.turn, 'YXZ'); me.root.scale.setScalar(body.full * me.size);
      body.pose(e, time); body.tick(dt, e); me.after?.(me.parts, me.root, time);
    },
  };
  return me;
}

export function makeStage({ renderer, set, hero, place, troupe }) {
  const camera = new T.PerspectiveCamera(30, 1, 0.12, 260), group = new T.Group(), size = new T.Vector2(), eye = new T.Vector2();
  const at = V(), to = V(), from = V(), shot = { focus: 10, open: 1, dip: 1 }, intruder = makeIntruder(hero, group), { sun, fill, sky } = place.lamps;
  group.name = 'Scene'; group.visible = false; set.add(group);
  const rack = []; let film = null, players = new Map(), props = new Map(), hidden = [], box = null, last = -1, world = null;

  const stage = {
    /** Somebody of the cast by name. */
    who: (name) => players.get(name), prop: (name) => props.get(name), hero: intruder, V,
    /** One lamp more or less: { sun: [color, strength], from: [x, y, z], fill: [color, strength], sky: strength, dip }. From the shot, or from a script that dims the light. */
    light({ sun: a, from: way, fill: b, sky: c, dip } = {}) {
      if (a) { sun.color.set(a[0]); sun.intensity = a[1]; } if (b) { fill.color.set(b[0]); fill.intensity = b[1]; } if (c !== undefined) sky.intensity = c; if (dip !== undefined) shot.dip = dip;
      if (way) from.set(...way);
    },
  };
  const members = (f) => Object.entries(f.cast ?? {});
  /** Sewing for this film, one costume or prop per bite. All of them at once on the rack, or the second runner would wear the first one's coat. */
  const chores = (f) => members(f).map(([, kind]) => () => rack.push(troupe.lend([].concat(kind)[0]))).concat(() => { for (const body of rack.splice(0)) troupe.back(body); }, (f.props ?? []).map((name) => () => makeProp(name.split(':')[0]).dispose()));

  function enter(next) {
    film = next; last = -1;
    // Everybody who is not part of the set: foes, effects, whoever is on the way home.
    hidden = set.children.filter((o) => o.visible && !o.userData.solid && o !== group && o !== hero.root && !o.isLight); for (const o of hidden) o.visible = false;
    world = { level: { place: film.place, door: true }, state: 'play', staged: true, t: 0, act: 0, foes: [], shots: [], throws: [], splats: [], passengers: [], lanes: [], nose: { tip: V(-99), charge: 0 }, wind: { x: 0, z: 0 }, gust: 0, hurt: 0, rest: 0, rules: {} };
    place.enter(film.place);
    members(film).forEach(([name, what], i) => {
      const [kind, seed = i * 0.37] = [].concat(what), body = troupe.lend(kind); group.add(body.root); players.set(name, makePlayer(kind, name, body, seed));
    });
    for (const name of film.props ?? []) { const p = makeProp(name.split(':')[0]); group.add(p.root); props.set(name, p); }
    group.visible = true; intruder.enter();
    const c = sun.shadow.camera; box = { left: c.left, right: c.right, top: c.top, bottom: c.bottom, near: c.near, far: c.far, bias: sun.shadow.normalBias, target: sun.target.position.clone() };
  }
  function leave() {
    if (!film) return;
    for (const p of players.values()) { group.remove(p.root); p.root.visible = true; troupe.back(p.body); }
    for (const p of props.values()) { group.remove(p.root); p.dispose(); }
    players.clear(); props.clear(); intruder.leave(); group.visible = false;
    for (const o of hidden) o.visible = true; hidden = [];
    const { bias, target, ...edges } = box; Object.assign(sun.shadow.camera, edges); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = bias; sun.target.position.copy(target);
    place.relight(); renderer.shadowMap.needsUpdate = true; film = null;
  }

  function aim(t) {
    let i = 0; while (i < film.shots.length - 1 && t >= film.shots[i + 1].at) i++;
    const s = film.shots[i], end = film.shots[i + 1]?.at ?? film.seconds, u = clamp((t - s.at) / (end - s.at)), k = s.ease === false ? u : ease(u);
    at.set(...s.eye); if (s.eyeTo) at.lerp(from.set(...s.eyeTo), k);
    to.set(...s.to); if (s.toTo) to.lerp(from.set(...s.toTo), k);
    renderer.getDrawingBufferSize(size); camera.aspect = size.x / size.y;
    // Cut for 16:9. A narrower window keeps the width.
    const fov = s.fovTo ? s.fov + (s.fovTo - s.fov) * k : s.fov, tall = Math.tan(fov * Math.PI / 360) * max(1, 16 / 9 / camera.aspect);
    camera.fov = Math.atan(tall) * 360 / Math.PI; camera.position.copy(at); camera.up.set(Math.sin(s.tilt ?? 0), Math.cos(s.tilt ?? 0), 0); camera.lookAt(to); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    shot.focus = s.focus ? at.distanceTo(from.set(...s.focus)) : at.distanceTo(to); shot.open = s.open ?? 2.2; shot.dip = 1;
    from.set(...(s.from ?? film.from ?? [60, 52, 34])); stage.light(film.light); stage.light(s.light);
    return s;
  }
  function lamps(s) {
    const half = s.box ?? film.box ?? BOX, c = sun.shadow.camera;
    sun.target.position.copy(to); sun.position.copy(to).addScaledVector(from.normalize(), 70);
    Object.assign(c, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 140 }); c.updateProjectionMatrix(); sun.shadow.normalBias = 0.012 + half * 0.0006;
  }
  return {
    camera, shot, eye, chores, enter, leave,
    /** Everybody and everything as it is at second `t`. */
    pose(t, dt) {
      const time = twos(t), fresh = time !== last; last = time;
      world.t = time; place.tick(world, time, dt); place.relight();
      const s = aim(t);
      for (const p of players.values()) p.seen = false; for (const p of props.values()) p.root.visible = false; intruder.seen = false;
      film.act(stage, time, t);
      lamps(s);
      for (const p of players.values()) p.show(time, dt);
      intruder.show(time, dt);
      eye.set(...(film.eye ?? [0, 0]));
      if (fresh || dt === 0) renderer.shadowMap.needsUpdate = true;
    },
  };
}
