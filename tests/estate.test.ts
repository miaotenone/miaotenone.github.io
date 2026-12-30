import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function survey() {
  const path = 'public/assets/island/estate.js';
  assert.ok(existsSync(path), 'Missing continuous floor survey');
  return Function(`${readFileSync(path, 'utf8')}\nreturn islandEstate`)();
}

test('walk through both sides of the hall but not the gate, walls or pond', () => {
  const { floor } = survey();
  assert.equal(floor(0, 64, 0, false), null);
  for (let z = 74; z >= 15; z -= .1) assert.equal(floor(0, z, 0, true), 0);
  assert.equal(floor(3, 45, 0), null);
  assert.equal(floor(0, 5, 0), null);
  assert.equal(floor(0, 0, 0), 0);
  assert.equal(floor(-66, 8, 0), 0);
  assert.equal(floor(-76, 15, 0), 0);
  assert.equal(floor(-76, 10, 0), null);
});

test('the east gangway has a real opening onto the painting deck', () => {
  const estate = survey();
  for (let i = 0; i <= 170; i++) {
    const x = -50 - i / 10;
    assert.equal(estate.floor(x, 0, 0), 0, `gangway blocked at ${x}`);
  }
  assert.equal(estate.floor(-59, 3, 0), null);
  assert.equal(estate.floor(-73, 0, 0), null);
  const script = (name: string) => readFileSync(`public/assets/island/${name}.js`, 'utf8');
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const make = Function(`${script('manor')}\nreturn makeManor`)();
  const { root } = make(T, estate);
  root.updateMatrixWorld();
  for (const height of [.3, 1.6]) {
    const ray = new T.Raycaster(new T.Vector3(-52, height, 0), new T.Vector3(-1, 0, 0), 0, 14);
    assert.equal(ray.intersectObject(root, true).length, 0, 'a wall crosses the gangway');
  }
});

test('climb and descend without snapping between stacked reading rooms', () => {
  const { floor } = survey();
  let y = 0;
  for (let i = 0; i <= 140; i++) {
    y = floor(-32.5, 7 - i / 10, y);
    assert.ok(y != null && Math.abs(y - Math.min(4.2, Math.max(0, (i - 10) * .035))) < .001);
  }
  assert.equal(floor(-27, 0, y), 4.2);
  assert.equal(floor(-27, 0, 0), 0);
  assert.equal(floor(-27, 9, y), null);
  assert.equal(floor(-32.5, 0, 4.2), null);
  for (let i = 0; i <= 140; i++) y = floor(-32.5, -7 + i / 10, y);
  assert.equal(y, 0);
});

test('all mapped landings are clear on the requested floor', () => {
  const { stops, floor } = survey();
  assert.equal(stops.library.y, 4.2);
  for (const { x, z, y, label } of Object.values(stops) as any[]) assert.equal(floor(x, z, y), y, label);
});

test('the return flight rises south to the archive, leaving ground level clear', () => {
  const { floor } = survey();
  let y = 4.2;
  for (let i = 0; i <= 140; i++) {
    const z = i / 10 - 7;
    assert.equal(floor(-29, z, 0), 0);
    y = floor(-29, z, y);
    assert.ok(y != null);
  }
  assert.equal(y, 8.4);
  assert.equal(floor(-27, 9, y), null);
  assert.equal(floor(-29, 0, y), null);
  for (let i = 0; i <= 140; i++) y = floor(-29, 7 - i / 10, y);
  assert.equal(y, 4.2);
});

test('moon gates, courtyard walls and trunks leave only real gaps open', () => {
  const { floor } = survey();
  for (const side of [-1, 1]) {
    assert.equal(floor(side * 26, 53, 0), 0);
    assert.equal(floor(side * 22, 53, 0), null);
    assert.equal(floor(side * 12, 58, 0), null);
  }
  assert.equal(floor(8, 22, 0), null);
});

test('the gate, skywell, bridge, reading room and study form one walkable route', () => {
  const { floor } = survey();
  let x = 0, z = 74, y = 0;
  for (const [u, v, height] of [
    [0, 15, 0], [16, 15, 0], [16, 0, 0], [-16, 0, 0], [-16, 11, 0],
    [-27, 11, 0], [-27, 7, 0], [-32.5, 7, 0], [-32.5, -7, 4.2],
    [-23, -7, 4.2], [-23, 0, 4.2], [-23, -7, 4.2], [-32.5, -7, 4.2],
    [-32.5, 7, 0], [-27, 7, 0], [-27, 11, 0], [-16, 11, 0], [-16, 0, 0],
    [16, 0, 0], [16, 9, 0], [27, 9, 0], [27, 2, 0], [23, 2, 0],
  ]) {
    const count = Math.ceil(Math.hypot(u - x, v - z) * 10);
    for (let i = 1; i <= count; i++) {
      const a = x + (u - x) * i / count, b = z + (v - z) * i / count;
      y = floor(a, b, y, true);
      assert.notEqual(y, null, `blocked at ${a},${b}`);
    }
    assert.equal(y, height);
    x = u; z = v;
  }
});
