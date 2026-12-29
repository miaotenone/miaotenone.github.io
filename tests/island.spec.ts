import { test, expect } from '@playwright/test';
import projects from '../src/content/projects.json' with { type: 'json' };
import { publishedPost } from './content';

test.use({
  viewport: { width: 640, height: 420 },
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
  },
});

test.beforeEach(async ({ page, baseURL }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.url().startsWith('http') && (!r.url().startsWith(baseURL!) || r.status() >= 400))
      errors.push(r.url());
  });
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(baseURL!)) return route.continue();
    errors.push(url);
    return route.abort();
  });
  diagnostics.set(page, errors);
});
const diagnostics = new WeakMap<object, string[]>();
test.afterEach(({ page }) => {
  expect(diagnostics.get(page)).toEqual([]);
});

test('without WebGL2 the island offers static scenes, reading and a way home', async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : get.call(this, type, ...args);
    } as typeof get;
  });
  await page.goto('./island/?walk&time=dawn');
  await expect(page.locator('#plate')).toBeVisible();
  await expect(page.locator('#plate')).toHaveAttribute('src', /cove-1.webp$/);
  for (const [index, project] of projects.entries()) {
    const target = publishedPost(project.postId);
    await page.locator('#projects').click();
    const card = page.locator('#paper .mail').nth(index);
    await expect(card).toContainText(project.title);
    await card.click();
    await expect(page.locator('#paper h1')).toHaveText(target.title);
    await expect(page.locator('#paper a').last()).toHaveAttribute('href', new RegExp(`/${target.id}/$`));
    await page.locator('#dismiss').click();
  }
  await page.locator('#open').click();
  await expect(page).toHaveURL(baseURL!);
  await expect(page.locator('h1')).toContainText('DiRJ');
  await page.goBack();
  await expect(page.locator('#plate')).toBeVisible();
});

test('invalid walker falls back with time, rooms, companion and album available', async ({ page }) => {
  let requested = false;
  await page.route('**/dafeiyu-walker.glb', (route) => {
    requested = true;
    return route.fulfill({ body: 'invalid model' });
  });
  await page.goto('./island/?walk&stop=hearth');
  await expect(page.locator('#plate')).toBeVisible();
  expect(requested).toBe(true);
  await expect(page.locator('body')).toHaveAttribute('data-room', 'hearth');
  await page.locator('#clock').click();
  await page.locator('[data-time="4"]').click();
  await expect(page.locator('#plate')).toHaveAttribute('src', /covers\/home-4.webp$/);
  await expect(page.locator('svg').filter({ hasText: 'undefined' })).toHaveCount(0);
  await page.locator('#leave').click();
  await page.locator('#buddy').click();
  await page.locator('#stroke').click();
  await expect(page.locator('#bond')).toHaveText('亲密度 1');
  await page.locator('#closePond').click();
  await page.locator('#album').click();
  await expect(page.locator('.prints img')).toHaveCount(17);
  await page.locator('#dismiss').click();
  await page.locator('#search').click();
  await page.locator('#paper input').fill('毛选');
  await page.keyboard.press('Enter');
  await expect(page.locator('#riverside-reader')).toBeVisible();
});

test('walking route, map teleport, weather worker and island search', async ({ page }) => {
  test.setTimeout(180_000);
  const worker = page.waitForEvent('worker', (w) => w.url().endsWith('/assets/island/weather-worker.js'));
  await page.goto('./island/?walk&time=dawn&stop=orange');
  await expect(page.locator('#location')).toHaveText('橘子洲头', { timeout: 90_000 });
  await expect(page.locator('body')).not.toHaveClass(/crossing/, { timeout: 30_000 });
  await page.keyboard.press('m');
  await page.locator('.ink-chart').evaluate((chart) => {
    window.addEventListener('pagehide', () => {
      const released = [chart, document.querySelector('#radar')!].every((target) =>
        target.dispatchEvent(new WheelEvent('wheel', { deltaY: -40, cancelable: true })),
      );
      sessionStorage.setItem('mapReleased', String(released));
    });
  });
  await page.locator('[data-stop="village"]').dispatchEvent('click');
  await expect(page.locator('#location')).toHaveText('徽州水巷', { timeout: 30_000 });
  await expect(page.locator('body')).not.toHaveClass(/crossing/, { timeout: 30_000 });
  await page.locator('#sound').dispatchEvent('click');
  await worker;
  await page.locator('#search').dispatchEvent('click');
  const guide = publishedPost('island-guide');
  await page.locator('#paper input').fill(guide.title);
  await page.keyboard.press('Enter');
  await expect(page.locator('#paper h1')).toHaveText(guide.title, { timeout: 20_000 });
  await page.evaluate(() => {
    window.addEventListener('pagehide', () => {
      const canvas = document.querySelector<HTMLCanvasElement>('#sea')!;
      sessionStorage.setItem(
        'released',
        String(canvas.getContext('webgl2')?.isContextLost() && !document.querySelector('audio')),
      );
    });
  });
  await page.locator('#paper a').last().dispatchEvent('click');
  await expect(page).toHaveURL(/docs\/island-guide\/$/, { timeout: 30_000 });
  expect(await page.evaluate(() => sessionStorage.getItem('released'))).toBe('true');
  expect(await page.evaluate(() => sessionStorage.getItem('mapReleased'))).toBe('true');
});
