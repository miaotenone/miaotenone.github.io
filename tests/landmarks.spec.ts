import { expect, test, type Page } from '@playwright/test';
import { stubLiveEnvironment } from './live-environment-stub';

test.use({
  viewport: { width: 980, height: 578 },
  launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] },
});

// Expose the real scene graph for geometry checks without publishing a browser debug API.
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
        return driver;
      };
    ` });
  });
  await page.goto('./island/?' + query);
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  await expect(page.getByRole('button', { name: '摄影', exact: true })).toBeVisible();
  return errors;
}

test('Hani terraces rise in narrow irrigated banks at human scale', async ({ page }) => {
  test.setTimeout(300000);
  const errors = await open(page, 'walk&stop=terraces');
  const survey = await page.evaluate(() => {
    const scene = (window as any).islandScene;
    const names: Record<string, number> = {};
    let water: any, bank: any;
    scene.traverse((o: any) => {
      if (o.name === '梯田水面') water = o;
      if (o.name === '梯田田埂') bank = o;
      if (o.name === '梯田农人') names[o.name] = (names[o.name] || 0) + 1;
    });
    if (!water || !bank) return { missing: true, names };
    const pos = water.geometry.attributes.position;
    const ys: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > .2) ys.push(y);
    }
    ys.sort((a, b) => a - b);
    const levels: number[] = [];
    for (const y of ys) {
      if (!levels.length || y - levels.at(-1)! > .02) levels.push(y);
      else levels[levels.length - 1] = (levels[levels.length - 1] * 4 + y) / 5;
    }
    const valid = (saved: any) => {
      const d = (window as any).exploration;
      return d.restore({ ...d.snapshot(), ...saved });
    };
    const d = (window as any).exploration;
    const base = d.snapshot();
    const stop = d.outer.islands.find((o: any) => o.id === 'granary');
    const park = valid({ x: stop.park[0], z: stop.park[1], form: 'fish', mode: 'follow', view: 0,
      yaw: stop.park[2], dx: 0, dy: 0, zoom: 1, level: 0 });
    const landing = valid({ ...base, x: -124, z: -81, form: 'fish', level: 0 });
    // Hani terraces must sit on dry land, clear the north loop and rest on
    // full-height ground skirts at the outer rear and both tapered sides.
    const { sin, cos } = Math;
    const coast = (x: number, z: number) => {
      const r = Math.hypot((x - stop.x) / stop.w, (z - stop.z) / stop.h);
      return (r - 1) * 17 + .58 * sin(x * .56 + z * .23) + .44 * cos(z * .69 - x * .14);
    };
    const dry = (x: number, z: number) => coast(x, z) < -1.07;
    const badDry: any[] = [], badRoad: any[] = [], badSolids: any[] = [];
    for (const mesh of [water, bank]) {
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        if (!dry(x, z)) badDry.push([+x.toFixed(2), +z.toFixed(2), +coast(x, z).toFixed(2)]);
        if (d.outer.road(x, z) < 3.2) badRoad.push([+x.toFixed(2), +z.toFixed(2), +d.outer.road(x, z).toFixed(2)]);
      }
    }
    const solid = (window as any).islandCove?.solid || [];
    for (const [x, z, r] of solid) {
      if (Math.abs(x - stop.x) > 34 || z < stop.house - 24 || z > stop.house + 20) continue;
      if (d.outer.road(x, z) - r <= 2.5) badSolids.push(['road', +x.toFixed(2), +z.toFixed(2), +r.toFixed(2)]);
      for (let a = 0; a < 12; a++) {
        const ang = a * Math.PI / 6;
        if (!dry(x + Math.cos(ang) * r, z + Math.sin(ang) * r)) {
          badSolids.push(['coast', +x.toFixed(2), +z.toFixed(2), +r.toFixed(2)]);
          break;
        }
      }
    }
    const bankPos = bank.geometry.attributes.position;
    const ground: number[][] = [];
    for (let i = 0; i < bankPos.count; i++) {
      if (bankPos.getY(i) <= .06) ground.push([bankPos.getX(i), bankPos.getZ(i)]);
    }
    const nearbyGround = (x: number, z: number) => ground.some(([gx, gz]) => (gx - x) ** 2 + (gz - z) ** 2 <= .35 ** 2);
    const topY = levels.at(-1)!;
    const topPts: number[][] = [];
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) - topY) <= .02) topPts.push([pos.getX(i), pos.getZ(i)]);
    }
    let unsupportedTop = 0, checkedTop = 0;
    for (const s of [-1, 1]) {
      const side = topPts.filter(([x]) => Math.sign(x - stop.x) === s);
      if (!side.length) continue;
      const minX = Math.min(...side.map(p => p[0])), maxX = Math.max(...side.map(p => p[0]));
      const minZ = Math.min(...side.map(p => p[1]));
      const exposed = side.filter(([x, z]) =>
        x <= minX + .35 || x >= maxX - .35 || z <= minZ + .35);
      for (const [x, z] of exposed) {
        checkedTop++;
        if (!nearbyGround(x, z)) unsupportedTop++;
      }
    }
    return {
      missing: false, names, levels,
      top: levels.at(-1), bottom: levels[0],
      park, landing,
      bankCount: bank.geometry.attributes.position.count,
      waterCount: pos.count,
      badDry: badDry.slice(0, 6), badDryCount: badDry.length,
      badRoad: badRoad.slice(0, 6), badRoadCount: badRoad.length,
      badSolids: badSolids.slice(0, 8), badSolidsCount: badSolids.length,
      unsupportedTop, checkedTop,
    };
  });
  expect(survey.missing, 'named terrace batches are missing').toBe(false);
  expect(survey.names['梯田农人']).toBeGreaterThanOrEqual(3);
  expect(survey.bankCount).toBeGreaterThan(100);
  expect(survey.waterCount).toBeGreaterThan(100);
  expect(survey.levels.length).toBeGreaterThanOrEqual(14);
  expect(survey.bottom).toBeGreaterThanOrEqual(.35);
  expect(survey.bottom).toBeLessThanOrEqual(.9);
  expect(survey.top).toBeGreaterThanOrEqual(7);
  expect(survey.top).toBeLessThanOrEqual(9.5);
  for (let i = 1; i < survey.levels.length; i++)
    expect(survey.levels[i] - survey.levels[i - 1], `riser at ${survey.levels[i]}`).toBeLessThanOrEqual(1.2);
  expect(survey.park, 'granary park pose must stay valid').toBe(true);
  expect(survey.landing, 'terraces landing must stay valid').toBe(true);
  expect(survey.badDry, 'terrace geometry must stay on dry land').toEqual([]);
  expect(survey.badDryCount).toBe(0);
  expect(survey.badRoad, 'terrace geometry must clear the north loop').toEqual([]);
  expect(survey.badRoadCount).toBe(0);
  expect(survey.badSolids, 'terrace collision circles must stay dry and off the road').toEqual([]);
  expect(survey.badSolidsCount).toBe(0);
  expect(survey.checkedTop, 'top terrace outer/side vertices should be inspected').toBeGreaterThan(20);
  expect(survey.unsupportedTop, 'top terrace outer and side edges need ground skirts').toBe(0);
  expect(errors).toEqual([]);
});
