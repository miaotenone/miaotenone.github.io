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
  await page.goto('./island/?walk&time=dawn&stop=orange');
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  const quality = page.locator('#quality');
  await page.locator('#clock').click();
  await expect(quality).toContainText('自动');
  const sample = () => page.locator('#sea').evaluate(async canvas => {
    await new Promise(requestAnimationFrame);
    return { pixelRatio: (canvas as HTMLCanvasElement).width / innerWidth, mode: localStorage.getItem('dirj-quality') };
  });
  await quality.click();
  const low = await sample();
  expect(low.mode).toBe('low');
  await page.locator('#clock').click();
  await quality.click();
  const high = await sample();
  expect(high.mode).toBe('high');
  expect(low.pixelRatio).toBeLessThanOrEqual(high.pixelRatio);
  expect(low.pixelRatio).toBeLessThan(high.pixelRatio);
  await page.locator('#clock').click();
  await quality.click();
  expect((await sample()).mode).toBe('auto');
  expect(errors).toEqual([]);
});
