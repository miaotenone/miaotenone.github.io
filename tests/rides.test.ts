import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = (name: string) => readFileSync(new URL(`../public/assets/island/${name}.js`, import.meta.url), 'utf8');
const { estate, stations, canRide, build } = Function(`${script('estate')}\n${script('estate-rides')}\nreturn { estate:islandEstate, ...estateRides }`)();

test('the whole mapped bicycle loop and its spurs are rideable and safe to step off', () => {
  assert.ok(estate.paths?.length);
  const [loop] = estate.paths;
  assert.deepEqual(loop.at(-1), loop[0]);
  const route = new Set();
  for (const path of estate.paths) {
    if (path!==loop) assert.ok(route.has(path[0].join(',')), 'detached bicycle spur');
    for (let i = 1; i < path.length; i++) {
      const [x,z] = path[i-1], [u,v] = path[i];
      const count = Math.ceil(Math.hypot(u-x,v-z)*4);
      for (let step = 0; step <= count; step++) {
        const a = x+(u-x)*step/count, b = z+(v-z)*step/count;
        assert.ok(canRide('bike',a,b), `broken route ${a},${b}`);
        assert.equal(estate.floor(a,b,0,false),0, `trapped rider at ${a},${b}`);
        route.add(`${a},${b}`);
      }
    }
  }
  assert.ok(route.size > 600);
  for (const {x,z,kind} of stations) if (kind === 'bike') assert.ok(route.has(`${x},${z}`));
  for (const [x,z] of [[0,0],[0,estate.gateZ],[0,48],[-32,6.5],[70,38]]) assert.ok(!canRide('bike',x,z));
  assert.ok(!canRide('car',4,38));
});

test('row the length of the garden pond and back alongside the landing, clear of the banks and deck', () => {
  const dock = stations.find(s => s.kind === 'boat');
  assert.equal(estate.floor(dock.landX,dock.landZ,0),0);
  assert.equal(estate.floor(dock.x,dock.z,0),null);
  for (let z = -19; z <= 19; z += .25) {
    for (const x of [-38,dock.x]) {
      assert.ok(canRide('boat',x,z), `no passage ${x},${z}`);
      assert.equal(estate.floor(x,z,0),null);
    }
    for (const x of [-41,-27]) assert.ok(!canRide('boat',x,z));
    if (Math.abs(z-dock.z)<3) assert.ok(!canRide('boat',dock.landX,z));
  }
  for (const [x,z] of [[-36,20],[-36,-20],[-30,6.5],[0,0]]) assert.ok(!canRide('boat',x,z));
  for (const s of stations) assert.ok(canRide(s.kind,s.x,s.z));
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
    const route = form === 'boat' ? { x:-36,z:6 } : { x:-55,z:15 };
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
