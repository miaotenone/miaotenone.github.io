import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = (file: string) => readFileSync(new URL(`../public/assets/island/${file}.js`, import.meta.url), 'utf8');
const coast = () => runInNewContext(`${source('coast')}\nislandCoast`);
const lake = () => runInNewContext(`${source('coast')}\n${source('dong-banks')}\n${source('outer-isles')}\nouterIsles()`);

test('the Orange Isle approach joins the headland without filling the north bridge', () => {
  const outer = lake();
  function dry(x:number,z:number) {
    assert.ok(outer.land(x,z), `water at ${x},${z}`);
    assert.equal(outer.region(x,z), 'orange');
    assert.ok(Math.abs(outer.groundHeight(x,z)) < .001);
  }
  for (const [x,z] of [[114,-121],[74,-121],[154,-121],[114,-140],[114,-102]]) dry(x,z);
  // Walk from the old landing up to the stone apron.
  for (let i=0;i<=80;i++) {
    const x = 130-i*.1, z = -85-i*.2;
    dry(x,z);
    assert.ok(outer.road(x,z)<2.5, `unlevelled approach at ${x},${z}`);
  }
  for (let x=76;x<=101;x+=.25) {
    assert.ok(!outer.land(x,-81) && outer.groundHeight(x,-81)<-1);
    assert.ok(outer.deck(x,-81)<.01);
  }
  for (const x of [64,105,127]) assert.ok(outer.land(x,-81));
});

test('walkers and cars pass around both ends of the Orange Isle pedestal', () => {
  const {atStone,land} = lake();
  for (const radius of [.74,1.025]) {
    for (const side of [-1,1]) {
      const z = side<0 ? -114 : -132;
      const body = {x:114+side*41.5,z};
      assert.ok(land(body.x+side*2,z));
      assert.equal(atStone(body.x+side*2,z,radius),false);
      assert.equal(atStone(body.x,z,radius,body),true);
      assert.ok(Math.abs(body.x-(114+side*(41.5+radius)))<.001);
      assert.equal(body.z,z);
    }
    for (const z of [-140,-130,-121,-112]) assert.ok(atStone(114,z,radius));
    for (let x=64;x<=130;x+=.25) assert.ok(!atStone(x,-81,radius));
    for (const [x,z] of [[130,-85],[126,-97],[120,-102],[130,-103]]) assert.ok(!atStone(x,z,radius));
  }
});

test('a car footprint respects its heading at the pedestal and bridge rails', () => {
  const {atStone,railing,islands,spans} = lake();
  const plinth = islands.find((o: {id: string}) => o.id === 'orange').plinth;
  const [x,z] = plinth.outline[10], [u,v] = plinth.outline[11];
  const dx = u-x, dz = v-z, length = Math.hypot(dx,dz);
  const nx = dz/length, nz = -dx/length;
  const cx = plinth.x+(x+u)/2+nx*1.2, cz = plinth.z+(z+v)/2+nz*1.2;
  const shape = {halfWidth: 1.15, halfLength: 2.19};
  // Centre 1.2 m from the face is clear for the old point radius. Lengthwise
  // the bumper reaches into the granite; parallel the full width just clears.
  assert.equal(atStone(cx,cz,1.015), false);
  const lengthwise = {...shape, yaw: Math.atan2(nx,nz)};
  const alongEdge = {...shape, yaw: Math.atan2(dx,dz)};
  assert.equal(atStone(cx,cz,0,null,lengthwise), true);
  assert.equal(atStone(cx,cz,0,null,alongEdge), false);
  const body = {x: cx, z: cz};
  assert.equal(atStone(cx,cz,0,body,lengthwise), true);
  assert.ok(Math.abs(body.x-cx) > .9 || Math.abs(body.z-cz) > .9, 'the bumper is pushed out, not its centre margin');
  assert.equal(atStone(body.x,body.z,0,null,lengthwise), false);
  // The approach face is 26 m wide, so the pushed van stays on dry land.
  const {land} = lake();
  assert.ok(land(cx,cz) && land(body.x,body.z));

  const span = spans.find((s: number[]) => s[0] === 64 && s[1] === -81);
  assert.ok(span, 'east bridge span exists');
  const rail = {z: span[1]+2.68};
  const rz = rail.z-1.5, rx = 80;
  // 1.5 m from the rail line also clears the old centre circle, but a 45°
  // diagonal puts the corners across the rail while parallel stays clear.
  assert.equal(railing(rx,rz,1.21), false);
  const diagonal = {...shape, yaw: Math.PI/4};
  const parallel = {...shape, yaw: Math.PI/2};
  assert.equal(railing(rx,rz,.05,null,diagonal), true);
  assert.equal(railing(rx,rz,.05,null,parallel), false);
  const moved = {x: rx, z: rz};
  assert.equal(railing(rx,rz,.05,()=>{},diagonal,moved), true);
  assert.equal(railing(moved.x,moved.z,.05,null,diagonal), false);
});

test('D coastline encloses the manor and tapers towards both ends', () => {
  const {outline, land} = coast();
  const xs = outline.map(([x]:number[]) => x), zs = outline.map(([,z]:number[]) => z);
  const width = Math.max(...xs) - Math.min(...xs), length = Math.max(...zs) - Math.min(...zs);
  assert.ok(width >= 6000 && width <= 9000);
  assert.ok(length >= 8000 && length <= 12000);
  for (const z of [-4000, 4000]) {
    assert.ok(land(-480,z) && !land(6000,z));
  }
  assert.ok(land(6200,0));
  for (let x=-790;x<=-550;x+=5) for (let z=-90;z<=90;z+=5) assert.ok(land(x,z));
});

test('roads stay on the island, crossing the lake only on the granary bridge', () => {
  const {roads, road, land} = coast();
  const ring = roads[0];
  const perimeter = ring.slice(1).reduce((n:number, [x,z]:number[], i:number) =>
    n + Math.hypot(x - ring[i][0], z - ring[i][1]), 0);
  assert.ok(perimeter >= 25000 && perimeter <= 35000);
  assert.deepEqual(ring.at(-1), ring[0]);
  for (const [x,z] of [[-670,74],[-670,95],[-764,0],[-576,0],[-670,-75],[-670,75]]) assert.ok(road(x,z));
  assert.ok(!road(-670,0));
  for (let x=-180;x<=-124;x++) assert.ok(road(x,-81) && land(x,-81));
  assert.ok(!land(-123.9,-81) && !road(-123.9,-81));
  for (let x=-180;x<=180;x+=5) for (let z=-170;z<=170;z+=5) {
    if (x > -120 || Math.abs(z+81)>5) assert.ok(!land(x,z) && !road(x,z));
  }
  for (const line of roads) for (const [x,z] of line) assert.ok(land(x,z) && road(x,z));
});

test('the access road leaves the gate and its pedestrian approach clear of vehicles', () => {
  const {road} = coast();
  for (let z=60;z<=67;z++) for (let x=-674;x<=-666;x++) assert.ok(!road(x,z));
});

test('parking and stepping out on either side of the south drive leaves a walkable return', () => {
  const { road } = coast();
  const estate = runInNewContext(`${source('estate')}\nislandEstate`);
  // A van at x=-1.14 facing north lets the driver out at (-3,71).
  for (let z=68;z<73;z+=.25) for (let x=-6;x<=6;x+=.25) {
    if (road(estate.origin+x,z)) assert.equal(estate.floor(x,z,0,false),0,`stranded at ${x},${z}`);
  }
});

test('the outer road passes through groves that unload and grow back in the same places', () => {
  const T = runInNewContext(`${source('three.min')}\nTHREE`);
  const terrain = coast(), model = terrain.build(T);
  const road = terrain.roads[0];
  function visit([x,z]: number[]) {
    model.populate?.(x,z);
    model.updateMatrixWorld();
    const samples: number[] = [];
    const ray = new T.Raycaster(new T.Vector3(x,2,z),new T.Vector3(0,-1,0));
    assert.ok(ray.intersectObject(model,true)[0].point.y < .1, 'tree trunk in the lane');
    for (let i=0;i<48;i++) {
      const heading = Math.PI*i/24;
      const look = new T.Raycaster(new T.Vector3(x,4,z), new T.Vector3(Math.sin(heading),0,Math.cos(heading)),0,52);
      const hit = look.intersectObject(model,true)[0];
      if (hit) samples.push(hit.distance);
    }
    assert.ok(samples.length > 3, `bare verge at ${x},${z}`);
    return samples;
  }
  const east = visit(road[80]);
  let released = 0;
  model.traverse((node: any) => node.geometry?.addEventListener('dispose',()=>released++));
  visit(road[30]);
  assert.ok(released>0, 'the eastern groves were retained on the northern headland');
  visit(road[130]);
  assert.deepEqual(visit(road[80]),east);
});

test('rendered ground stops exactly at water edges while bridge and lawn remain level', () => {
  const T = runInNewContext(`${source('three.min')}\nTHREE`);
  const terrain = coast(), model = terrain.build(T);
  assert.ok(model.isGroup && model.children.length < 200);
  model.updateMatrixWorld();
  function height(x:number,z:number) {
    const ray = new T.Raycaster(new T.Vector3(x,300,z),new T.Vector3(0,-1,0));
    return ray.intersectObject(model,true)[0]?.point.y ?? -Infinity;
  }
  for (const [x,z,w,h] of [[-670,0,15,13],[-736,0,13,25],[-751.5,34.5,8.5,8.5],[0,0,180,170]]) {
    assert.ok(height(x,z)<0);
    for (const [dx,dz] of [[w,0],[-w,0],[0,h],[0,-h]]) {
      assert.ok(height(x+dx*.999,z+dz*.999)<0);
      assert.ok(Math.abs(height(x+dx*1.001,z+dz*1.001))<.001);
    }
  }
  assert.ok(Math.abs(height(-150,-81)) < .1);
  assert.ok(height(7200,0)<0);
  assert.ok(height(65,60)<-.85, 'the lake shader and its wakes must be above the ocean');
  assert.ok(height(1291.51,-3359.88)<.1, 'the north road runs through a ridge');
  const hill = height(-469,-518);
  assert.ok(hill>50 && Math.abs(terrain.elevation(-469,-518)-hill)<.01, 'walkers stand on the rendered hillside');
  for (const path of terrain.roads) {
    for (const [x,z] of path) assert.equal(terrain.elevation(x,z), 0, `ridge on road at ${x},${z}`);
  }
});
