import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = (name: string) => readFileSync(new URL(`../public/assets/island/${name}.js`, import.meta.url), 'utf8');
const { stations, canRide, build } = runInNewContext(`${script('estate-rides')}\nestateRides`);

test('bike loop is continuous through all four corners, with a clear south gate', () => {
  for (const side of [-1, 1]) {
    for (let x = -94; x <= 94; x += .5) assert.ok(canRide('bike', x, side * 75));
    for (let z = -75; z <= 75; z += .5) assert.ok(canRide('bike', side * 94, z));
    assert.ok(canRide('bike', side * 96.5, 20));
    assert.ok(!canRide('bike', side * 98, 20));
    assert.ok(!canRide('bike', side * 1.9, 64));
  }
  assert.ok(!canRide('bike', 0, 0));
  assert.ok(!canRide('bike', -74, 15));
  assert.ok(!canRide('car', 4, 75));
  assert.ok(stations.some(s => s.kind === 'bike' && s.x === 4 && s.z === 75));
  const stands = stations.filter(s => s.kind === 'bike' && Math.abs(s.x) < 91 && Math.abs(s.z) < 72);
  assert.ok(stands.length >= 2);
  for (const { x, z } of stands) {
    for (let d = Math.abs(x); d <= 94; d += .25) assert.ok(canRide('bike', Math.sign(x) * d, z));
  }
});

test('boat can leave and return along the dock face and reach both ends without entering decking', () => {
  const dock = stations.find(s => s.kind === 'boat');
  assert.deepEqual([dock.x, dock.z, dock.landX, dock.landZ], [-74, 15, -76, 15]);
  for (let z = -23; z <= 23; z += .25) {
    assert.ok(canRide('boat', -74, z));
    assert.ok(!canRide('boat', -73, z));
    assert.ok(!canRide('boat', -79, z));
    if (z >= 12 && z <= 18) assert.ok(!canRide('boat', -76, z));
    else if (z < 10 || z > 20) assert.ok(canRide('boat', -76, z));
  }
  for (const [x,z] of [[-76,24.9],[-76,-24.9],[-62,0],[-55,0],[-75,15]]) assert.ok(!canRide('boat', x, z));
  for (const s of stations) assert.ok(canRide(s.kind, s.x, s.z));
});

test('mounting moves one supply, animates it in local space and restores it on foot', () => {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const { root, update } = build(T);
  root.position.x = -670;
  for (const form of ['bike', 'boat']) {
    const s = stations.find(s => s.kind === form);
    const state = { form, x: s.x, z: s.z, yaw: .3, speed: 2 };
    const supplies = root.children.filter(c => c.name === `${form}-supply`);
    assert.equal(supplies.length, stations.filter(s => s.kind === form).length);
    assert.ok(supplies.every(c => c.visible));
    update(state, 0);
    const active = root.getObjectByName(`${form}-ridden`);
    assert.ok(active.visible);
    assert.equal(active.rotation.y, state.yaw);
    const moving = active.getObjectByName(form === 'bike' ? 'wheel' : 'oar');
    const route = form === 'boat' ? { x: -76, z: 6 } : { x: -94, z: 15 };
    update({ ...state, ...route }, 5);
    const start = moving.quaternion.clone();
    update({ ...state, x: route.x, z: route.z - .5 }, 5.25);
    assert.equal(active.position.x, route.x);
    assert.equal(active.position.z, route.z - .5);
    assert.ok(start.angleTo(moving.quaternion) > .01);
    assert.equal(supplies.filter(c => !c.visible).length, 1);
    assert.ok(!supplies.find(c => c.position.x === s.x && c.position.z === s.z).visible);
    update({ ...state, form: 'fish' }, 5.3);
    assert.ok(!active.visible && supplies.every(c => c.visible));
  }
});
