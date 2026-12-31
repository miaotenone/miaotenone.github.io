import { expect, test, type Page } from '@playwright/test';

test.use({
  viewport: { width: 980, height: 578 },
  launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] },
});

// Expose the real scene graph for geometry checks without publishing a browser debug API.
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
    return {
      missing: false, names, levels,
      top: levels.at(-1), bottom: levels[0],
      park, landing,
      bankCount: bank.geometry.attributes.position.count,
      waterCount: pos.count,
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
  expect(errors).toEqual([]);
});
