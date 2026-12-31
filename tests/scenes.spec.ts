import { expect, test } from '@playwright/test';
import { stubLiveEnvironment } from './live-environment-stub';

// Allow for software rendering on shared CI runners, including high-quality frames.
const renderBudget = process.env.CI ? 3 : 1;

test.use({
  viewport: { width: 560, height: 360 },
  launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] },
});

test.beforeEach(async ({ page }) => {
  await stubLiveEnvironment(page);
});

test.describe('capable device', () => {
  test.use({ deviceScaleFactor: 1.25 });

  test('room framing survives reading and quality changes and saved low overrides automatic normal', async ({ page }) => {
    test.setTimeout(270000 * renderBudget);
    await page.addInitScript(() => {
      Object.defineProperties(navigator, {
        hardwareConcurrency: { value: 8 }, deviceMemory: { value: 8 },
      });
    });
    await page.route('**/island-drive.js', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: await response.text() + `
        const build = driveIsland;
        driveIsland = (...args) => {
          let eye;
          const light = printLight;
          printLight = (...opts) => { eye = opts[2]; return light(...opts); };
          const rig = build(...args);
          window.framing = () => ({ zoom: 1 / rig.state.zoom, rotation: eye.quaternion.toArray(),
            position: eye.position.toArray(), aspect: eye.aspect });
          return rig;
        };
      ` });
    });
    const ready = async () => {
      await expect(page.locator('#location')).toHaveText('主书房', { timeout: 90000 });
      await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 30000 });
    };
    const framing = () => page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      return (window as typeof window & { framing(): { zoom: number; rotation: number[]; position: number[]; aspect: number } }).framing();
    });
    const sea = page.locator('#sea');
    const quality = page.locator('#quality');
    await page.goto('./island/?walk&stop=hearth');
    await ready();
    await expect(sea).toHaveAttribute('width', '700'); // normal DPR 1.25, between low and high
    await expect.poll(async () => (await framing()).zoom).toBe(1);
    const initial = await framing();
    await page.mouse.move(270, 180);
    await page.mouse.down();
    await page.mouse.move(330, 210);
    await page.mouse.up();
    await page.mouse.wheel(0, -300);
    await expect.poll(async () => (await framing()).zoom).toBeGreaterThan(1.2);
    const framed = await framing();
    expect(framed.rotation).not.toEqual(initial.rotation);
    expect(framed.position).not.toEqual(initial.position);
    await page.keyboard.press('b');
    await page.locator('a.island').waitFor({ state: 'attached' });
    await page.goBack();
    await ready();
    await expect.poll(framing).toEqual(framed);
    await page.locator('#clock').click();
    await quality.click();
    await expect(sea).toHaveAttribute('width', '560');
    expect.soft(await framing()).toEqual(framed);

    await page.setViewportSize({ width: 600, height: 360 });
    await expect.poll(framing).toMatchObject({ aspect: 600 / 360, zoom: framed.zoom });
    await page.reload();
    await ready();
    await page.locator('#clock').click();
    await expect(quality).toContainText('节能');
    await expect(sea).toHaveAttribute('width', '600');
    const restored = await framing();
    await quality.click();
    await expect(sea).toHaveAttribute('width', '938'); // High renders at 1.25 × device DPR.
    expect(await framing()).toEqual(restored);
  });
});

test('dawn at Orange Isle: cycle live rendering tiers and save the selection', async ({ page }) => {
  test.setTimeout(150000 * renderBudget);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // Observe the buffers and submitted foliage in the WebGL scene itself.
  await page.route('**/print-light.js', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      const createLight = printLight;
      printLight = (T, scene, ...args) => {
        window.budget = () => {
          let shadow = 0, reflection = 0, leaves = 0;
          scene.traverse(node => {
            if (node.isDirectionalLight) shadow = node.shadow.map?.width || 0;
            const mirror = node.material?.uniforms?.reflection;
            if (mirror) reflection = mirror.value.image.width;
            if (node.material?.isMeshLambertMaterial && node.material.alphaTest > 0)
              leaves += Math.min(node.geometry.drawRange.count, node.geometry.attributes.position.count);
          });
          return { shadow, reflection, leaves };
        };
        return createLight(T, scene, ...args);
      };
    ` });
  });
  await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 }));
  await page.goto('./island/?walk&time=dawn&stop=orange');
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  const quality = page.locator('#quality');
  await page.locator('#clock').click();
  await expect(quality).toContainText('自动');
  const sample = () => page.locator('#sea').evaluate(async canvas => {
    await new Promise(requestAnimationFrame);
    const { budget } = window as typeof window & { budget(): { shadow: number; reflection: number; leaves: number } };
    return { ...budget(), pixelRatio: (canvas as HTMLCanvasElement).width / innerWidth, mode: localStorage.getItem('dirj-quality') };
  });
  await quality.click();
  const low = await sample();
  expect(low.mode).toBe('low');
  await page.locator('#clock').click();
  await quality.click();
  const high = await sample();
  expect(high.mode).toBe('high');
  expect(low.pixelRatio).toBeLessThanOrEqual(high.pixelRatio);
  for (const key of ['pixelRatio', 'shadow', 'reflection', 'leaves'] as const) {
    expect(low[key], key).toBeGreaterThan(0);
    expect(low[key], key).toBeLessThan(high[key]);
  }
  await page.locator('#clock').click();
  await quality.click();
  expect(await sample()).toEqual({ ...low, mode: 'auto' });
  expect(errors).toEqual([]);
});
