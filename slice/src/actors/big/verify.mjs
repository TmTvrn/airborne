// Run from slice with node --test src/actors/big/verify.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeActor } from '../index.js';
import { makeWorld, twos } from '../../sim/world.js';
import { SIZE } from '../../core/config.js';

for (const kind of ['brute','packer','dragon','hauler','ram']) {
  test(kind + ' shares geometry and paint but owns its joints', () => {
    const a = makeActor({kind}), b = makeActor({kind});
    const mesh = a.root.children[0], clone = b.root.children[0];
    assert.equal(mesh.geometry, clone.geometry);
    assert.equal(mesh.material.map, clone.material.map);
    assert.notEqual(mesh.skeleton, clone.skeleton);
    const count = mesh.geometry.index.count/3;
    assert.ok(count < 25000);
    console.log(kind, count, 'triangles');
    for (const data of Object.values(mesh.geometry.attributes)) assert.ok(data.array.every(Number.isFinite));
    a.dispose(); b.dispose();
  });
}

for (const kind of ['brute','packer']) {
  test(kind + ' planted soles hold while approaching, stopping and throwing', () => {
    const a = makeActor({kind}), e = makeWorld().spawn(kind);
    const speed = kind==='brute' ? 5 : 6.5;
    const feet = Object.values(a.parts).filter(b=>b.name.startsWith('foot'));
    assert.equal(feet.length,4);
    const previous = new Map();
    for (let step=0;step<560;step++) {
      const t = step/60;
      if (step<420) { e.v.x = -speed; e.d -= speed/60; }
      else { e.v.x=0; e.timer=t-7; e.s='aim'; }
      if (step>=480) { e.s='tell'; e.wind=(step-480)/80; }
      a.pose(e,twos(t)); a.tick(1/60,e);
      let planted = 0;
      for (const foot of feet) {
        const x = e.d + SIZE*foot.position.x, y = 2 + SIZE*foot.position.y;
        assert.ok(y>=-1e-6);
        if (y<1e-6) {
          if (previous.has(foot)) assert.ok(Math.abs(previous.get(foot)-x)<1e-5);
          planted++; previous.set(foot,x);
        } else previous.delete(foot);
      }
      assert.ok(planted>=2);
    }
    a.dispose();
  });
}

test('brute removal hands control to exactly one falling captain', () => {
  const w = makeWorld(), brute = w.spawn('brute');
  w.harm(brute,100,'goop');
  const crew = w.foes.filter(f=>f.kind==='captain');
  assert.equal(crew.length,1);
  assert.equal(crew[0].s,'fall');
});

test('dragon shows only the current cargo, including release', () => {
  const a = makeActor({kind:'dragon'}), e = makeWorld().spawn('dragon');
  for (const load of ['basket','bomb',null]) {
    e.load=load; a.pose(e,1); a.tick(1/60,e);
    assert.equal(a.parts.pod.scale.x>.01,load==='bomb');
    assert.equal(a.parts.basket.scale.x>.01,load==='basket');
    assert.equal(a.parts.load.scale.x>.01,!!load);
  }
  a.dispose();
});

test('a fresh pose clears spring history on all five heavy rigs', () => {
  for (const kind of ['packer','brute','dragon','hauler','ram']) {
    const a=makeActor({kind}), e=makeWorld().spawn(kind);
    const rotations=()=>Object.values(a.parts).map(b=>b.quaternion.toArray());
    a.pose(e,1);
    const first=rotations();
    a.pose({...e,flash:1,wind:.8},2);
    a.tick(1/30,e);
    a.pose(e,1);
    assert.deepEqual(rotations(),first);
    a.dispose();
  }
});

test('the Ram drops from the center of the sling, then the empty Hauler climbs', () => {
  const carrier = makeActor({kind:'hauler'}), tank = makeActor({kind:'ram'});
  const w = makeWorld(), moth = w.spawn('hauler', {d:34});
  moth.s = 'tell'; moth.wind = 1;
  carrier.root.position.copy(moth.p);
  carrier.pose(moth, 2);
  carrier.tick(1/60, moth);
  const center = carrier.parts.ram.getWorldPosition(moth.p.clone());
  const ram = w.spawn('ram', {a:moth.a, d:moth.d, y:moth.y-4.35, s:'drop'});
  tank.root.position.copy(ram.p);
  tank.pose(ram, 2);
  assert.ok(center.distanceTo(tank.parts.body.getWorldPosition(ram.p.clone())) < .2);
  assert.ok(carrier.parts.warning.scale.x > 1);
  moth.s='in'; moth.wind=0; moth.load=null; moth.leaving=true;
  carrier.pose(moth, 2.1);
  assert.ok(carrier.parts.sling.scale.x < .01);
  assert.ok(carrier.parts.warning.scale.x < .01);
  carrier.dispose(); tank.dispose();
});
