import { expect, test, type Page } from '@playwright/test';
import { stubLiveEnvironment } from './live-environment-stub';

test.use({
  viewport: { width: 980, height: 578 },
  launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] },
});

async function open(page: Page, query = 'walk') {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await stubLiveEnvironment(page);
  await page.route('**/cove.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      const originalMakeCove = makeCove;
      makeCove = (...args) => {
        const cove = originalMakeCove(...args);
        window.islandCove = cove;
        return cove;
      };
    ` });
  });
  await page.route('**/island-drive.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      const drive = driveIsland;
      driveIsland = (...args) => {
        const light = printLight;
        let scene;
        printLight = (...opts) => { scene = opts[1]; return light(...opts); };
        const driver = drive(...args);
        window.exploration = driver;
        window.islandScene = scene;
        window.THREE = THREE;
        return driver;
      };
    ` });
  });
  await page.goto('./island/?' + query);
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  await expect(page.getByRole('button', { name: '摄影', exact: true })).toBeVisible();
  return errors;
}

test('Guilin, bamboo sea and wetland isles stay dry, clear and reachable', async ({ page }) => {
  test.setTimeout(360000);
  const errors = await open(page, 'walk&stop=karst');
  const survey = await page.evaluate(() => {
    const ids = ['karst', 'bamboo', 'wetland'];
    const d = (window as any).exploration;
    const scene = (window as any).islandScene, T = (window as any).THREE;
    const base = d.snapshot();
    const solids = (window as any).islandCove?.solid || [];
    const result = ids.map((id) => {
      const stop = d.outer.islands.find((o: any) => o.id === id);
      const group = scene.getObjectByName(stop.label);
      const near = solids.filter(([x, z]: number[]) =>
        Math.abs(x - stop.x) < stop.w + 4 && Math.abs(z - stop.z) < stop.h + 4);
      const badDry: number[][] = [], badRoad: number[][] = [];
      for (const [x, z, r] of near) {
        if (d.outer.road(x, z) - r <= 2.5) badRoad.push([x, z, r]);
        for (let a = 0; a < 12; a++) {
          const ang = a * Math.PI / 6;
          if (!d.outer.land(x + Math.cos(ang) * r, z + Math.sin(ang) * r)) {
            badDry.push([x, z, r]);
            break;
          }
        }
      }
      let travelled = true;
      try { d.travel(id); } catch { travelled = false; }
      const arrived = d.snapshot();
      const restored = d.restore({ ...base, x: stop.park[0], z: stop.park[1], yaw: stop.park[2],
        form: 'fish', mode: 'follow', view: 0, dx: 0, dy: 0, zoom: 1, level: 0 });
      return {
        id, label: ({ karst: '桂林山水', bamboo: '竹海', wetland: '湿地' } as Record<string, string>)[id],
        stopLabel: stop.label, region: d.outer.region(stop.x, stop.house),
        outdoor: stop.outdoor, scenic: stop.scenic, indoor: !stop.outdoor,
        hasGroup: !!group, groupName: group?.name, position: group?.position?.toArray(),
        expectedPosition: [stop.x, 0, stop.house],
        solidCount: near.length, badDry, badRoad,
        travelled, arrived: [arrived.x, arrived.z], park: stop.park, restored,
        insideEstate: d.estate.inside(arrived.x, arrived.z),
        safeAtPark: d.outer.land(stop.park[0], stop.park[1]),
      };
    });
    return result;
  });

  for (const isle of survey) {
    expect(isle.stopLabel, `${isle.id} label`).toBe(isle.label);
    expect(isle.region, `${isle.id} region`).toBe(isle.id);
    expect(isle.outdoor, `${isle.id} must be an outdoor scenic isle`).toBe(true);
    expect(isle.scenic, `${isle.id} must be marked scenic`).toBe(true);
    expect(isle.indoor, `${isle.id} must not be enterable`).toBe(false);
    expect(isle.hasGroup, `${isle.id} landmark group`).toBe(true);
    expect(isle.groupName, `${isle.id} scene name`).toBe(isle.label);
    expect(isle.position, `${isle.id} landmark origin`).toEqual(isle.expectedPosition);
    expect(isle.solidCount, `${isle.id} collision circles`).toBeGreaterThan(5);
    expect(isle.badDry, `${isle.id} collision circles must stay on dry land`).toEqual([]);
    expect(isle.badRoad, `${isle.id} collision circles must clear the roads`).toEqual([]);
    expect(isle.travelled, `${isle.id} must be a travel destination`).toBe(true);
    expect(isle.arrived[0], `${isle.id} arrival x`).toBeCloseTo(isle.park[0], 3);
    expect(isle.arrived[1], `${isle.id} arrival z`).toBeCloseTo(isle.park[1], 3);
    expect(isle.restored, `${isle.id} park pose must restore`).toBe(true);
    expect(isle.safeAtPark, `${isle.id} park pose must be on dry land`).toBe(true);
    expect(isle.insideEstate, `${isle.id} arrival must stay outside enterable interiors`).toBe(false);
  }

  const geometry = await page.evaluate(() => {
    const scene = (window as any).islandScene, T = (window as any).THREE;
    const d = (window as any).exploration;
    const yard = (window as any).islandCove.yard;
    const grass: any[] = [];
    yard.traverse((o: any) => { if (o.isMesh && o.geometry?.attributes?.bend) grass.push(o); });
    const read = (id: string) => {
      const stop = d.outer.islands.find((o: any) => o.id === id);
      const group = scene.getObjectByName(stop.label);
      if (!group) return { missing: true };
      const signs: any[] = [];
      group.traverse((o: any) => {
        if (o.userData?.scenicSign) {
          const box = new T.Box3().setFromObject(o);
          const size = box.getSize(new T.Vector3()).toArray();
          let ancestorVisible = true;
          for (let p = o; p; p = p.parent) if (!p.visible) ancestorVisible = false;
          signs.push({
            name: o.name, text: o.userData.scenicSign, island: o.userData.scenicIsland,
            parent: o.parent?.name || '', mapWidth: o.material?.map?.image?.width || 0,
            materialType: o.material?.type || '', opacity: o.material?.opacity,
            visible: o.visible && ancestorVisible, size,
          });
        }
      });
      const bounds = (name: string) => {
        const node = group.getObjectByName(name);
        if (!node) return null;
        const box = new T.Box3().setFromObject(node);
        const size = box.getSize(new T.Vector3()).toArray();
        return { min: box.min.toArray(), max: box.max.toArray(), size };
      };
      const component = (name: string) => {
        const node = group.getObjectByName(name);
        if (!node) return null;
        const items = node.isGroup ? node.children : [node];
        return items.map((child: any) => {
          const box = new T.Box3().setFromObject(child);
          const size = box.getSize(new T.Vector3()).toArray();
          let meshes = 0, badMaterial = 0;
          child.traverse((o: any) => {
            if (!o.isMesh) return;
            meshes++;
            if (!o.material) badMaterial++;
          });
          return {
            name: child.name, min: box.min.toArray(), max: box.max.toArray(), size,
            finite: [...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite),
            meshes, badMaterial,
            vertices: child.isMesh ? child.geometry.attributes.position.count : 0,
          };
        });
      };
      let blades = 0, tallBlades = 0;
      for (const mesh of grass) {
        const pos = mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (Math.abs(x - stop.x) <= stop.w + 4 && Math.abs(z - stop.z) <= stop.h + 4) {
            blades++;
            if (y > 2.5) tallBlades++;
          }
        }
      }
      return {
        missing: false, signs, blades, tallBlades,
        peaks: component('桂林山峰'), pool: bounds('镜池'), pavilion: bounds('听竹亭'),
        pool1: bounds('浅池一'), pool2: bounds('浅池二'), reeds: component('芦苇'),
      };
    };
    return { karst: read('karst'), bamboo: read('bamboo'), wetland: read('wetland') };
  });

  for (const [id, area] of Object.entries(geometry) as [string, any][]) {
    expect(area.missing, `${id} scene group missing`).toBe(false);
    for (const sign of area.signs) {
      expect(sign.island, `${id} sign owner`).toBe(id);
      expect(sign.mapWidth, `${id} sign texture`).toBeGreaterThanOrEqual(512);
      expect(sign.materialType, `${id} sign material`).toContain('Material');
      expect(sign.opacity, `${id} sign opacity`).toBe(1);
      expect(sign.size[0], `${id} sign width`).toBeGreaterThan(.4);
      expect(sign.size[1], `${id} sign height`).toBeGreaterThan(.3);
      expect(sign.visible, `${id} sign visible`).toBe(true);
    }
  }
  expect(geometry.karst.signs.map((s: any) => s.text)).toContain('桂林山水');
  expect(geometry.karst.peaks, 'Guilin scene needs named limestone peaks').toBeTruthy();
  expect(geometry.karst.peaks.length, 'Guilin needs four peaks').toBe(4);
  for (const peak of geometry.karst.peaks) {
    expect(peak.finite, `${peak.name} bounds must be finite`).toBe(true);
    expect(peak.meshes, `${peak.name} must render actual meshes`).toBeGreaterThanOrEqual(5);
    expect(peak.badMaterial, `${peak.name} meshes need materials`).toBe(0);
    expect(peak.size[1], `${peak.name} must have real height`).toBeGreaterThan(4);
    expect(peak.size[0] * peak.size[2], `${peak.name} must have a real footprint`).toBeGreaterThan(2);
  }
  expect(Math.max(...geometry.karst.peaks.map((p: any) => p.max[1])), 'peaks must rise above the roofs').toBeGreaterThan(7);
  expect(geometry.karst.pool, 'Guilin needs its mirror pool mesh').toBeTruthy();
  const karstArea = geometry.karst.pool.size[0] * geometry.karst.pool.size[2];
  expect(karstArea, 'Guilin pool must cover a real footprint').toBeGreaterThan(35);
  expect(geometry.karst.blades, 'Guilin needs planted bamboo and reeds').toBeGreaterThan(100);
  expect(geometry.karst.tallBlades, 'Guilin needs its tall bamboo clumps').toBeGreaterThan(100);

  expect(geometry.bamboo.signs.map((s: any) => s.text).sort()).toEqual(['听竹亭', '竹海']);
  expect(geometry.bamboo.signs.find((s: any) => s.text === '听竹亭').parent).toBe('听竹亭');
  expect(geometry.bamboo.pavilion, 'bamboo sea needs its listening pavilion').toBeTruthy();
  expect(geometry.bamboo.pavilion.size[1], 'pavilion roof must stand tall').toBeGreaterThan(3.2);
  expect(Math.max(...geometry.bamboo.pavilion.size.slice(0, 3)), 'pavilion needs a real roof span').toBeGreaterThan(3.5);
  expect(geometry.bamboo.tallBlades, 'bamboo sea must be densely planted with tall culms').toBeGreaterThan(1000);

  expect(geometry.wetland.signs.map((s: any) => s.text)).toEqual(['湿地']);
  expect(geometry.wetland.pool1, 'wetland needs its western pool').toBeTruthy();
  expect(geometry.wetland.pool2, 'wetland needs its eastern pool').toBeTruthy();
  for (const key of ['pool1', 'pool2']) {
    const pool = geometry.wetland[key];
    expect(pool.size[0] * pool.size[2], `${key} must be a real pool`).toBeGreaterThan(12);
  }
  expect(geometry.wetland.reeds, 'wetland needs its named reed mesh').toBeTruthy();
  expect(geometry.wetland.reeds.length).toBe(1);
  expect(geometry.wetland.reeds[0].vertices, 'wetland reeds need real blade geometry').toBeGreaterThan(300);
  expect(geometry.wetland.reeds[0].size[1], 'wetland reeds must stand above the water').toBeGreaterThan(.5);
  expect(geometry.wetland.reeds[0].size[0], 'wetland reeds must be spread around both pools, not collapsed at the origin').toBeGreaterThan(10);
  expect(geometry.wetland.reeds[0].size[2], 'wetland reeds must run along the banks in depth').toBeGreaterThan(6);
  const reedCenter = [
    (geometry.wetland.reeds[0].min[0] + geometry.wetland.reeds[0].max[0]) / 2,
    (geometry.wetland.reeds[0].min[2] + geometry.wetland.reeds[0].max[2]) / 2,
  ];
  const wetland = survey.find((isle: any) => isle.id === 'wetland');
  expect(Math.abs(reedCenter[0] - wetland.position[0]), 'reed belt must centre on the wetland').toBeLessThan(1);
  expect(Math.abs(reedCenter[1] - wetland.position[2]), 'reed belt must centre on the wetland').toBeLessThan(1);
  expect(geometry.wetland.reeds[0].min[1], 'reed roots must sit at water level').toBeLessThan(.2);

  // Arriving at each stop through the real driver must not expose an interior door.
  for (const isle of survey) {
    await page.evaluate((id) => (window as any).exploration.travel(id), isle.id);
    await expect(page.locator('#location')).toHaveText(isle.label);
    await expect(page.locator('body')).not.toHaveClass(/crossing/);
    await expect(page.locator('#door')).toBeHidden();
  }
  expect(errors).toEqual([]);
});

test('scenic isles keep earlier islands and firefly streams deterministic', async ({ page }) => {
  test.setTimeout(300000);
  const errors = await open(page, 'walk&stop=karst');
  const snapshot = await page.evaluate(() => {
    const cove = (window as any).islandCove;
    const hash=(h: number,n: number)=>{
      const v = Math.round(n * 1e4) | 0;
      h ^= v & 255; h = Math.imul(h, 16777619) >>> 0;
      h ^= (v >> 8) & 255; h = Math.imul(h, 16777619) >>> 0;
      h ^= (v >> 16) & 255; h = Math.imul(h, 16777619) >>> 0;
      return h;
    };
    const zone = ([x, z]: number[]) => Math.abs(x) > 118 && Math.abs(z) > 18 && Math.abs(z) < 70;
    let count = 0, solid = 0, scenicCount = 0, scenic = 0, all = 0;
    for (const [x, z, r] of cove.solid) {
      let q = 2166136261 >>> 0;
      q = hash(q, x); q = hash(q, z); q = hash(q, r);
      all = (all + q) >>> 0;
      if (zone([x, z])) { scenicCount++; scenic = (scenic + q) >>> 0; }
      else { count++; solid = (solid + q) >>> 0; }
    }
    let mites: any;
    cove.yard.traverse((o: any) => {
      if (o.isPoints && o.geometry?.attributes?.position?.count === 5024) mites = o;
    });
    if (!mites) return { missing: 'firefly points' };
    const array = mites.geometry.attributes.position.array;
    const view = new Uint32Array(array.buffer, array.byteOffset, array.length);
    const fnv = (a: Uint32Array) => {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 16777619) >>> 0; }
      return h;
    };
    return {
      solidCount: count, solidDigest: solid, allSolid: cove.solid.length, allDigest: all,
      scenicCount, scenicDigest: scenic,
      points: array.length, allFireflies: fnv(view),
      oldFireflies: fnv(view.subarray(0, 382 * 9 * 3)),
      scenicFireflies: fnv(view.subarray(382 * 9 * 3, 382 * 12 * 3)),
      homeFireflies: fnv(view.subarray(array.length - 440 * 3)),
    };
  });
  expect(snapshot.missing, snapshot.missing || '').toBeUndefined();
  // Captured from the branch before the scenic isles were appended. Old
  // landmarks and the home fireflies must keep their exact seeded layout.
  expect(snapshot.solidCount).toBe(785);
  expect(snapshot.solidDigest).toBe(1648042505);
  expect(snapshot.allSolid).toBe(825);
  expect(snapshot.allDigest).toBe(2396786268);
  expect(snapshot.scenicCount).toBe(40);
  expect(snapshot.scenicDigest).toBe(748743763);
  expect(snapshot.points).toBe(12 * 382 * 3 + 440 * 3);
  expect(snapshot.allFireflies).toBe(541791668);
  expect(snapshot.oldFireflies).toBe(1975927510);
  expect(snapshot.scenicFireflies).toBe(1373848065);
  expect(snapshot.homeFireflies).toBe(539583755);
  expect(errors).toEqual([]);
});

test('scenic stops resolve real search covers without 404s', async ({ page }) => {
  test.setTimeout(300000);
  const errors = await open(page, 'walk&stop=karst');
  const failed: string[] = [];
  page.on('response', (response) => { if (response.status() >= 400) failed.push(response.url()); });
  await page.locator('#search').dispatchEvent('click');
  for (const [query, title, file] of [
    ['桂林', '桂林山水', 'visit-karst.webp'],
    ['竹海', '竹海', 'visit-bamboo.webp'],
    ['湿地', '湿地', 'visit-wetland.webp'],
  ]) {
    await page.locator('#paper input').fill(query);
    const row = page.locator('#results .mail', { hasText: title }).first();
    await expect(row).toBeVisible();
    const image = row.locator('img');
    await expect(image).toHaveAttribute('src', new RegExp(file.replace('.', '\\.') + '$'));
    await image.evaluate(async (img) => {
      const el = img as HTMLImageElement;
      if (!el.complete) await new Promise((resolve) => { el.onload = resolve; el.onerror = resolve; });
    });
    expect(await image.evaluate((img) => (img as HTMLImageElement).naturalWidth), `${file} must load`).toBeGreaterThan(0);
  }
  expect(failed).toEqual([]);
  expect(errors).toEqual([]);
});
