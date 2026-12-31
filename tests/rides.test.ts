import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = (name: string) => readFileSync(new URL(`../public/assets/island/${name}.js`, import.meta.url), 'utf8');
const T = runInNewContext(`${script('three.min')}\nTHREE`);
const { estate, estateWorld, stations, canRide, build } = Function(
  ['coast','estate','estate-rides','estate-world'].map(script).join('\n') +
  '\nreturn { estate:islandEstate, estateWorld, ...estateRides }')();

test('the whole mapped bicycle loop and its spurs are rideable and safe to step off', () => {
  assert.ok(estate.paths?.length);
  const [loop] = estate.paths;
  assert.deepEqual(loop.at(-1), loop[0]);
  const route = new Set();
  for (const path of estate.paths) {
    if (path!==loop) assert.ok(route.has(path[0].join(',')), 'detached bicycle spur');
    for (let i = 1; i < path.length; i++) {
      const [x,z] = path[i-1], [u,v] = path[i];
      const length = Math.hypot(u-x,v-z), count = Math.ceil(length*4);
      for (let step = 0; step <= count; step++) {
        const a = x+(u-x)*step/count, b = z+(v-z)*step/count;
        assert.ok(canRide('bike',a,b), `broken route ${a},${b}`);
        for (const offset of [-2,0,2]) {
          const dx=(v-z)*offset/length, dz=(x-u)*offset/length;
          assert.equal(estate.floor(a+dx,b+dz,0,false),0, `trapped rider at ${a+dx},${b+dz}`);
        }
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

test('the actual rails, mooring posts and parked bicycles are solid to the walker', () => {
  const { root } = build(T);
  root.updateMatrixWorld();
  const rails = root.getObjectByName('racks'), points = rails.geometry.attributes.position;
  const point = new T.Vector3();
  for (let i=0; i<points.count; i++) {
    point.fromBufferAttribute(points,i).applyMatrix4(rails.matrixWorld);
    if (point.y>.1) assert.equal(estate.floor(point.x,point.z,0,false),null,`walk through hardware at ${point.x},${point.z}`);
  }
  for (const bike of root.children.filter(o=>o.name==='bike-supply')) {
    assert.equal(estate.floor(bike.position.x,bike.position.z,0,false),null);
  }
});

test('each station allows immediate dismount and remount without a parked bike inside the walker', () => {
  const world = estateWorld(T,new T.Scene()), { root, update } = build(T);
  for (const station of stations) {
    const state = { x:estate.origin+station.landX, z:station.landZ, form:'fish', yaw:0, speed:0 };
    assert.equal(world.ground(state.x,state.z,0),0);
    assert.equal(world.station(state),station);
    state.form = world.toggleRide(state,assert.fail);
    assert.equal(state.form,station.kind);
    const x=state.x-estate.origin, z=state.z;
    assert.ok(canRide(state.form,x,z));
    assert.ok(canRide(state.form,x-4*Math.sin(state.yaw),z-4*Math.cos(state.yaw)),`facing away from ${station.label} route`);
    update({...state,x},0);
    state.form = world.toggleRide(state,assert.fail);
    update({...state,x:state.x-estate.origin},.1);
    assert.equal(state.form,'fish');
    assert.equal(world.ground(state.x,state.z,0),0);
    assert.equal(world.station(state),station);
    const centre = new T.Vector3(state.x-estate.origin,.65,state.z);
    for (const bike of root.children.filter(o=>o.name==='bike-supply')) {
      assert.ok(bike.visible);
      assert.ok(new T.Box3().setFromObject(bike,true).distanceToPoint(centre)>.84,`walker's space occupied at ${station.label}`);
    }
    assert.equal(world.toggleRide(state,assert.fail),station.kind);
  }
});

test('mounting moves one supply, animates it in local space and restores it on foot', () => {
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
    assert.ok(!supplies.find(c => c.position.x === s.x && c.position.z === (s.parkZ??s.z)).visible);
    update({ ...state, form: 'fish' }, 5.3);
    assert.ok(!active.visible && supplies.every(c => c.visible));
  }
});
