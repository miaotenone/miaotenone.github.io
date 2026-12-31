import { expect, test, type Page } from '@playwright/test';
import { stubLiveEnvironment } from './live-environment-stub';

// SwiftShader shares the hosted runner's CPUs with Chromium and the preview server.
const renderBudget = process.env.CI ? 3 : 1;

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

test('the former residence keeps a U plan with tile east, thatch west and a warm hall', async ({ page }) => {
  test.setTimeout(300000 * renderBudget);
  const errors = await open(page, 'walk&stop=former');
  await expect(page.locator('#location')).toHaveText('故居');
  const survey = await page.evaluate(() => {
    const scene = (window as any).islandScene, T = (window as any).THREE;
    const house = scene.getObjectByName('故居');
    if (!house) return { missing: 'house' };
    const parts: Record<string, any> = {};
    house.traverse((o: any) => {
      if (o.name) parts[o.name] = o;
    });
    const wing = (name: string) => {
      const g = parts[name];
      if (!g) return null;
      const box = new T.Box3().setFromObject(g);
      return { roof: g.userData.roof || null,
        center: box.getCenter(new T.Vector3()).toArray(),
        min: box.min.toArray(), max: box.max.toArray() };
    };
    const hall = wing('正堂');
    const west = wing('西厢'), east = wing('东厢');
    const frames = (name: string) => {
      const g = parts[name];
      if (!g) return null;
      const timber = new T.Color(0x603621);
      let court = 0, outside = 0;
      g.children.forEach((child: any) => {
        if (!child.isMesh || !child.geometry?.attributes?.color) return;
        const pos = child.geometry.attributes.position, col = child.geometry.attributes.color;
        for (let i = 0; i < pos.count; i++) {
          if (Math.abs(col.getX(i) - timber.r) > .02 || Math.abs(col.getY(i) - timber.g) > .02 ||
              Math.abs(col.getZ(i) - timber.b) > .02) continue;
          const y = pos.getY(i), z = pos.getZ(i);
          if (y < .9 || y > 1.95 || Math.abs(z) < 1.1 || Math.abs(z) > 1.4) continue;
          if (z > 0) court++; else outside++;
        }
      });
      return { court, outside };
    };
    const framesEast = frames('东厢'), framesWest = frames('西厢');
    let warm: any = null;
    const glow = parts['堂屋暖光'];
    if (glow) {
      if (glow.material?.map?.image?.width) {
        const img = glow.material.map.image;
        const c = document.createElement('canvas');
        c.width = 64; c.height = 64;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0, 64, 64);
        const d = ctx.getImageData(0, 0, 64, 64).data;
        let total = 0;
        for (let i = 0; i < d.length; i += 4) total += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
        warm = { luminance: total / (64 * 64) };
      } else if (glow.material?.color) {
        const c = glow.material.color;
        warm = { luminance: (.2126 * c.r + .7152 * c.g + .0722 * c.b) * 255 };
      }
    }
    const center = new T.Box3().setFromObject(house).getCenter(new T.Vector3()).toArray();
    return { missing: false, hall, west, east, framesEast, framesWest, warm, center, label: house.name };
  });
  expect(survey.missing).toBe(false);
  expect(survey.label).toBe('故居');
  expect(survey.hall?.roof).toBe('tile');
  expect(survey.west?.roof).toBe('thatch');
  expect(survey.east?.roof).toBe('tile');
  // Both wings flank the shared hall and reach toward the arrival (+Z), making a U.
  expect(survey.west!.center[0]).toBeLessThan(survey.hall!.center[0] - 2);
  expect(survey.east!.center[0]).toBeGreaterThan(survey.hall!.center[0] + 2);
  expect(survey.west!.max[2]).toBeGreaterThan(survey.hall!.max[2] + .5);
  expect(survey.east!.max[2]).toBeGreaterThan(survey.hall!.max[2] + .5);
  for (const [name, frame] of [['east', survey.framesEast], ['west', survey.framesWest]] as const) {
    expect(frame, `${name} wing lattice`).toBeTruthy();
    expect(frame!.court, `${name} wing windows must face the courtyard`).toBeGreaterThan(30);
    expect(frame!.outside, `${name} wing must have no window on its outer face`).toBe(0);
  }
  expect(survey.warm, 'the hall recess must not be missing or black').toBeTruthy();
  expect(survey.warm.luminance).toBeGreaterThan(45);
  expect(errors).toEqual([]);
});

test('the former residence front keeps two adjacent lotus ponds and a planted backdrop', async ({ page }) => {
  test.setTimeout(300000 * renderBudget);
  const errors = await open(page, 'walk&stop=former');
  const survey = await page.evaluate(() => {
    const scene = (window as any).islandScene, T = (window as any).THREE;
    const d = (window as any).exploration;
    const house = scene.getObjectByName('故居');
    if (!house) return { missing: 'house' };
    const ponds: any[] = [], leaves: string[] = [];
    house.traverse((o: any) => {
      if (o.name === '荷塘一' || o.name === '荷塘二') {
        const box = new T.Box3().setFromObject(o);
        const min = box.min.toArray(), max = box.max.toArray();
        ponds.push({ name: o.name, min, max,
          area: Math.PI / 4 * (max[0] - min[0]) * (max[2] - min[2]) });
      }
      if (o.name === '荷叶' || o.name === '荷花') leaves.push(o.name);
    });
    const center = new T.Box3().setFromObject(house).getCenter(new T.Vector3()).toArray();
    const backdrop = house.userData.backdrop || null;
    const base = d.snapshot();
    const stop = d.outer.islands.find((o: any) => o.id === 'former');
    const arrival = d.restore({ ...base });
    const park = d.restore({ ...base, x: stop.park[0], z: stop.park[1], form: 'fish', mode: 'follow', view: 0,
      yaw: stop.park[2], dx: 0, dy: 0, zoom: 1, level: 0 });
    const dry = backdrop ? [...backdrop.bamboo, ...backdrop.pines].every(([x, z]: number[]) => d.outer.land(x, z)) : false;
    return { missing: false, ponds, leaves, center, backdrop, dry, arrival, park };
  });
  expect(survey.missing).toBe(false);
  expect(survey.ponds.map((p: any) => p.name).sort()).toEqual(['荷塘一', '荷塘二']);
  expect(survey.leaves).toEqual(expect.arrayContaining(['荷叶', '荷花']));
  for (const p of survey.ponds) {
    expect(p.area).toBeGreaterThanOrEqual(8);
    // In front of the hall, on the approach side and west of the centre line.
    expect(p.min[2]).toBeGreaterThan(survey.center[2] + 3);
    expect(p.max[2]).toBeLessThan(3);
    expect((p.min[0] + p.max[0]) / 2).toBeLessThan(survey.center[0]);
  }
  // Adjacent pair: bounding boxes sit side by side with only a narrow bund gap.
  const [a, b] = [...survey.ponds].sort((p: any, q: any) => p.min[0] - q.min[0]);
  const gap = Math.max(a.min[0] - b.max[0], b.min[0] - a.max[0]);
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThanOrEqual(1);
  expect(Math.abs((a.min[2] + a.max[2]) / 2 - (b.min[2] + b.max[2]) / 2)).toBeLessThan(1.2);
  expect(survey.backdrop, 'backdrop metadata missing').toBeTruthy();
  expect(survey.backdrop.bamboo.length).toBeGreaterThanOrEqual(4);
  expect(survey.backdrop.pines.length).toBeGreaterThanOrEqual(3);
  for (const [x, z] of [...survey.backdrop.bamboo, ...survey.backdrop.pines])
    expect(z, `plant at ${x},${z} should stand behind the hall`).toBeLessThan(survey.center[2] - 3);
  expect(survey.dry, 'backdrop plants must stand on dry land').toBe(true);
  expect(survey.arrival, 'arrival pose must stay valid').toBe(true);
  expect(survey.park, 'park pose must stay valid').toBe(true);
  expect(errors).toEqual([]);
});


test('the former residence preserves the later islands random sequence', async ({ page }) => {
  test.setTimeout(300000 * renderBudget);
  const errors = await open(page, 'walk&stop=former');
  const sunrise = await page.evaluate(() => {
    const solid = (window as any).islandCove.solid;
    return solid.filter(([x, z]: number[]) => x > -70 && x < -15 && z > -115 && z < -60)
      .slice(30, 34).map(([x, z, r]: number[]) => [+x.toFixed(3), +z.toFixed(3), +r.toFixed(3)]);
  });
  // Coordinates captured from the branch before the residence garden was
  // isolated. The garden must not shift trees or collision on later islands.
  expect(sunrise).toEqual([
    [-54.319, -98.493, .521], [-62.374, -94.506, .46],
    [-24.179, -96.004, .481], [-44.231, -96.713, .592],
  ]);
  expect(errors).toEqual([]);
});

test('the former residence U blocks the wings at the eave while the courtyard and approach stay open', async ({ page }) => {
  test.setTimeout(300000 * renderBudget);
  const errors = await open(page, 'walk&stop=former');
  const poses = await page.evaluate(() => {
    const d = (window as any).exploration;
    const stop = d.outer.islands.find((o: any) => o.id === 'former');
    const base = d.snapshot();
    const restore = (x: number, z: number) => d.restore({ ...base, x, z, yaw: 0, form: 'fish',
      mode: 'follow', view: 0, dx: 0, dy: 0, zoom: 1, level: 0 });
    const at = (x: number, z: number) => restore(stop.x + x, stop.house + z);
    const result = {
      approach: at(0, 5.5),
      court: at(0, 3),
      hall: at(0, -.98),
      east: at(3.485, 1.85),
      west: at(-3.485, 1.85),
      eastEave: at(3.485, 4.15),
      westEave: at(-3.485, 4.15),
    };
    d.restore(base);
    return result;
  });
  expect(poses.approach, 'front approach must be reachable').toBe(true);
  expect(poses.court, 'the courtyard between the wings must be reachable').toBe(true);
  expect(poses.hall, 'the hall must be solid').toBe(false);
  expect(poses.east, 'the east wing must be solid').toBe(false);
  expect(poses.west, 'the west wing must be solid').toBe(false);
  expect(poses.eastEave, 'the east wing collision must cover its eave').toBe(false);
  expect(poses.westEave, 'the west wing collision must cover its eave').toBe(false);

  const accepted = await page.evaluate(() => {
    const d = (window as any).exploration;
    const stop = d.outer.islands.find((o: any) => o.id === 'former');
    const base = d.snapshot();
    const ok = d.restore({ ...base, x: stop.x, z: stop.house + 5.5, yaw: 0, form: 'fish',
      mode: 'follow', view: 0, dx: 0, dy: 0, zoom: 1, level: 0 });
    return { ok, z: d.snapshot().z };
  });
  expect(accepted.ok).toBe(true);
  await page.keyboard.down('w');
  await page.waitForFunction(() => {
    const d = (window as any).exploration;
    const stop = d.outer.islands.find((o: any) => o.id === 'former');
    return d.state.z < stop.house + 2.85;
  }, null, { timeout: 120000 });
  await page.keyboard.up('w');
  const walked = await page.evaluate(() => {
    const d = (window as any).exploration;
    const stop = d.outer.islands.find((o: any) => o.id === 'former');
    const s = d.snapshot();
    return { x: s.x, z: s.z, house: stop.house, stopX: stop.x };
  });
  expect(Math.abs(walked.x - walked.stopX), 'the walker must stay between the wings').toBeLessThan(1.8);
  expect(walked.z, 'walking from the arrival path must enter the courtyard').toBeLessThan(walked.house + 3.0);
  expect(walked.z, 'the hall front must stop the walker').toBeGreaterThan(walked.house + 2.45);

  // The two lotus ponds keep their solid circles and stop a walker on foot.
  const pondSolids = await page.evaluate(() => {
    const d = (window as any).exploration;
    const stop = d.outer.islands.find((o: any) => o.id === 'former');
    const solid = (window as any).islandCove.solid;
    return [[-5.5, 6.65], [-10.6, 6.65]].map(([lx, lz]) => {
      const cx = stop.x + lx, cz = stop.house + lz;
      return solid.filter(([x, z, r]: number[]) => Math.hypot(x - cx, z - cz) < 1.6 && r >= 1.3).length;
    });
  });
  expect(pondSolids).toEqual([2, 2]);

  const ponds = await page.evaluate(async () => {
    const d = (window as any).exploration;
    const stop = d.outer.islands.find((o: any) => o.id === 'former');
    const base = d.snapshot();
    const wait = () => new Promise<void>(resolve => {
      let n = 0;
      const step = () => (++n >= 5 ? resolve() : requestAnimationFrame(step));
      requestAnimationFrame(step);
    });
    const result: { ok: boolean; moved: number }[] = [];
    for (const [lx, lz] of [[-5.5, 6.65], [-10.6, 6.65]]) {
      const x = stop.x + lx, z = stop.house + lz + .55;
      const ok = d.restore({ ...base, x, z, yaw: 0, form: 'fish', mode: 'follow',
        view: 0, dx: 0, dy: 0, zoom: 1, level: 0 });
      if (ok) await wait();
      const s = d.snapshot();
      result.push({ ok, moved: Math.hypot(s.x - x, s.z - z) });
    }
    d.restore(base);
    return result;
  });
  for (const pond of ponds) {
    expect(pond.ok, 'the lotus pond test pose must be restorable').toBe(true);
    expect(pond.moved, 'the pond collision must push a walker out of the water').toBeGreaterThan(.8);
  }
  expect(errors).toEqual([]);
});
