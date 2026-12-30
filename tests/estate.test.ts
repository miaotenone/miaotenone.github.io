import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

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
