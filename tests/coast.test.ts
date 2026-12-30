import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = (file: string) => readFileSync(new URL(`../public/assets/island/${file}.js`, import.meta.url), 'utf8');
const coast = () => runInNewContext(`${source('coast')}\nislandCoast`);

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
  for (const [x,z] of [[-670,64],[-670,95],[-764,0],[-576,0],[-670,-75],[-670,75]]) assert.ok(road(x,z));
  assert.ok(!road(-670,0));
  for (let x=-180;x<=-124;x++) assert.ok(road(x,-81) && land(x,-81));
  assert.ok(!land(-123.9,-81) && !road(-123.9,-81));
  for (let x=-180;x<=180;x+=5) for (let z=-170;z<=170;z+=5) {
    if (x > -120 || Math.abs(z+81)>5) assert.ok(!land(x,z) && !road(x,z));
  }
  for (const line of roads) for (const [x,z] of line) assert.ok(land(x,z) && road(x,z));
});

test('rendered ground stops exactly at water edges while bridge and lawn remain level', () => {
  const T = runInNewContext(`${source('three.min')}\nTHREE`);
  const model = coast().build(T);
  assert.ok(model.isGroup && model.children.length < 200);
  model.updateMatrixWorld();
  function height(x:number,z:number) {
    const ray = new T.Raycaster(new T.Vector3(x,300,z),new T.Vector3(0,-1,0));
    return ray.intersectObject(model,true)[0]?.point.y ?? -Infinity;
  }
  for (const [x,z,w,h] of [[-670,0,15,13],[-736,0,13,25],[0,0,180,170]]) {
    assert.ok(height(x,z)<0);
    for (const [dx,dz] of [[w,0],[-w,0],[0,h],[0,-h]]) {
      assert.ok(height(x+dx*.999,z+dz*.999)<0);
      assert.ok(Math.abs(height(x+dx*1.001,z+dz*1.001))<.001);
    }
  }
  assert.ok(Math.abs(height(-150,-81)) < .1);
  assert.ok(Math.abs(height(7200,0)+.83)<.001);
});
