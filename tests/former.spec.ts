import { expect, test, type Page } from '@playwright/test';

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
    return { missing: false, hall, west, east, warm, center, label: house.name };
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
