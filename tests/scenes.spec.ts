import { expect, test } from '@playwright/test';

test.use({
  viewport: { width: 560, height: 360 },
  launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] },
});

test('dawn at Orange Isle: cycle live rendering tiers and save the selection', async ({ page }) => {
  test.setTimeout(150000);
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
