import { test, expect } from '@playwright/test';
import { stubLiveEnvironment } from './live-environment-stub';

test.use({
  viewport: { width: 640, height: 420 },
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
  },
});

test('the island stops its animation loop in a hidden tab and resumes when visible', async ({ page, baseURL }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const weather = /^https:\/\/(?:api|marine-api)\.open-meteo\.com\//;
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.url().startsWith('http') && !weather.test(response.url()) &&
        (!response.url().startsWith(baseURL!) || response.status() >= 400))
      errors.push(response.url());
  });
  await stubLiveEnvironment(page);
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(baseURL!) || weather.test(url)) return route.fallback();
    errors.push(url);
    return route.abort();
  });
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let frames = 0;
    Object.defineProperty(window, '__frames', { get: () => frames });
    window.requestAnimationFrame = callback => raf((time) => {
      frames++;
      callback(time);
    });
  });
  await page.goto('./island/?walk&time=dawn&stop=orange');
  await expect(page.locator('#location')).toHaveText('橘子洲头', { timeout: 90_000 });
  await expect(page.locator('body')).not.toHaveClass(/crossing/, { timeout: 30_000 });
  await page.waitForFunction(() => (window as typeof window & { __frames: number }).__frames >= 4, null, {
    timeout: 30_000,
  });

  const hiddenFrames = await page.evaluate(async () => {
    const frames = () => (window as typeof window & { __frames: number }).__frames;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    const start = frames();
    await new Promise(resolve => setTimeout(resolve, 600));
    return frames() - start;
  });
  expect(hiddenFrames).toBe(0);

  const visibleFrom = await page.evaluate(() => {
    delete (document as typeof document & { hidden?: boolean }).hidden;
    document.dispatchEvent(new Event('visibilitychange'));
    return (window as typeof window & { __frames: number }).__frames;
  });
  await page.waitForFunction(
    (from) => (window as typeof window & { __frames: number }).__frames > from,
    visibleFrom,
    { timeout: 20_000 },
  );
  expect(errors).toEqual([]);
});
