import { test, expect } from '@playwright/test';
import album from '../src/content/album.json' with { type: 'json' };
import projects from '../src/content/projects.json' with { type: 'json' };
import { publishedPost } from './content';
import { stubLiveEnvironment } from './live-environment-stub';

test.use({
  viewport: { width: 640, height: 420 },
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
  },
});

test.beforeEach(async ({ page, baseURL }) => {
  const errors: string[] = [];
  const weather = /^https:\/\/(?:api|marine-api)\.open-meteo\.com\//;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.url().startsWith('http') && !weather.test(r.url()) && (!r.url().startsWith(baseURL!) || r.status() >= 400))
      errors.push(r.url());
  });
  await stubLiveEnvironment(page);
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(baseURL!)) return route.continue();
    if (weather.test(url)) return route.fallback();
    errors.push(url);
    return route.abort();
  });
  diagnostics.set(page, errors);
});
const diagnostics = new WeakMap<object, string[]>();
test.afterEach(({ page }) => {
  expect(diagnostics.get(page)).toEqual([]);
});

test('island cards and search show editorial markup literally', async ({ page }) => {
  const literal = '<b>海岛</b> " &amp;';
  await page.route('**/island-days.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      const literal = ${JSON.stringify(literal)};
      const original = islandDays;
      islandDays = options => {
        const { projects, prints, entries } = options.islandData;
        Object.assign(projects[0], { title: literal, tag: literal, summary: literal });
        Object.assign(prints[0], { title: literal, place: literal, time: literal, summary: literal });
        entries[0].title = literal;
        return original(options);
      };` });
  });
  await page.goto('./island/?still');
  await expect(page.locator('#plate')).toBeVisible();
  await page.locator('#projects').dispatchEvent('click');
  expect(await page.locator('#paper .mail span').first().textContent()).toBe(`${literal}　${literal}${literal}`);
  await page.locator('#dismiss').dispatchEvent('click');
  await page.locator('#album').dispatchEvent('click');
  const card = page.locator('.prints button').first();
  expect(await card.textContent()).toBe(`${literal}${literal} · ${literal}`);
  await card.click();
  await expect(page.locator('.print')).toHaveAttribute('alt', literal);
  await expect(page.locator('#paper h1')).toHaveText(literal);
  await expect(page.locator('.memory p')).toHaveText(literal);
  await expect(page.locator('#paper .date')).toContainText(`${literal} ${literal}`);
  await page.locator('#dismiss').dispatchEvent('click');
  await page.locator('#search').dispatchEvent('click');
  await page.locator('#paper input').fill(literal);
  const titles = await page.locator('#results span').evaluateAll(rows => rows.map(row => row.firstChild?.textContent));
  expect(titles).toEqual([literal, literal, literal]);
});

test('Enter goes to the activity before incidental mentions in the guide', async ({ page }) => {
  await page.goto('./island/?walk');
  await expect(page.locator('body')).not.toHaveClass(/loading|still/, { timeout: 90_000 });
  const search = page.getByRole('searchbox');
  const places = [['小橘', '主书房'], ['倒茶', '临水茶室'], ['桂林山水', '海边'], ['地点 手冲咖啡', '临水茶室']];
  for (const [query, place] of places) {
    await page.keyboard.press('/');
    await search.fill(query);
    await search.press('Enter');
    await expect(page.locator('#location')).toHaveText(place);
    await expect(page.locator('body')).not.toHaveClass(/crossing/);
  }
});

test('a guide match reads as a short preview and still opens the full article', async ({ page }) => {
  await page.goto('./island/?still');
  await expect(page.locator('#plate')).toBeVisible();
  await page.locator('#search').dispatchEvent('click');
  await page.getByRole('searchbox').fill('倒茶');
  const title = publishedPost('island-guide').title;
  const guide = page.getByRole('button').filter({ hasText: title });
  await expect(guide).toHaveAccessibleName(/倒茶/);
  await expect(guide).toHaveAccessibleName(/^.{1,160}$/u, { timeout: 3000 });
  await guide.click();
  await expect(page.locator('#paper h1')).toHaveText(title);
  await expect(page.locator('#paper')).toContainText('闷蒸');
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

test('portrait previews keep the gate and desk in frame across time and rotation', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('./island/?still&walk&time=dawn');
  const photo = page.locator('#plate');
  const loaded = () => photo.evaluate((img: HTMLImageElement) =>
    img.complete && img.naturalWidth ? [img.currentSrc.split('/').pop(), img.naturalHeight > img.naturalWidth] : []);
  await expect.poll(loaded).toEqual(['cove-1.webp',true]);
  await page.locator('#door').click();
  await expect.poll(loaded).toEqual(['home-1.webp',true]);
  await page.locator('#clock').click();
  await page.locator('[data-time="4"]').click();
  await expect.poll(loaded).toEqual(['home-4.webp',true]);
  await page.setViewportSize({width:844,height:390});
  await expect.poll(loaded).toEqual(['home-4.webp',false]);
});

test('invalid walker falls back with time, rooms, companion and album available', async ({ page }) => {
  const devtools = await page.context().newCDPSession(page);
  const contexts: string[] = [];
  devtools.on('WebAudio.contextCreated', ({ context }) => contexts.push(context.contextId));
  await devtools.send('WebAudio.enable');
  let requested = false;
  await page.route('**/dafeiyu-walker.glb', (route) => {
    requested = true;
    return route.fulfill({ body: 'invalid model' });
  });
  await page.goto('./island/?walk&stop=hearth');
  await expect(page.locator('#plate')).toBeVisible();
  expect(requested).toBe(true);
  await expect(page.locator('body')).toHaveAttribute('data-room', 'hearth');
  await expect(page.locator('#location')).toHaveText('主书房', { timeout: 5000 });
  await page.locator('#floor').click();
  await expect(page.locator('#location')).toHaveText('卧室');
  await expect(page.locator('[data-spot=vinyl]')).toBeVisible();
  await page.locator('[data-spot=vinyl]').click();
  await page.waitForFunction(() => document.querySelector('audio')!.currentTime > 0);
  await page.locator('[data-spot=vinyl]').click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', true);
  expect(contexts).toEqual([]);
  await page.locator('#floor').click();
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
  await expect(page.locator('.prints img')).toHaveCount(album.length);
  await page.locator('#dismiss').click();
  await page.locator('#search').click();
  await page.locator('#paper input').fill('毛选');
  await page.keyboard.press('Enter');
  await expect(page.locator('#riverside-reader')).toBeVisible();
});

test('the live forecast and time stay readable beside the navigation at the terraces', async ({ page }) => {
  await page.route('https://api.open-meteo.com/**', route => route.fulfill({
    json: { current: { weather_code: 1, cloud_cover: 20, temperature_2m: -10 } },
  }));
  await page.goto('./island/?walk&stop=terraces');
  await expect(page.locator('#location')).toHaveText('红河哈尼梯田', { timeout: 90_000 });
  await expect(page.locator('#climate')).toContainText('晴间多云 -10°C · 实时');
  for (const width of [320, 390, 768, 980, 1080, 1280]) {
    await page.setViewportSize({ width, height: width < 500 ? 800 : 620 });
    const covered = await page.evaluate(() => {
      const bounds = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const controls = ['#shelf', '#tools', '#foot'].map(bounds);
      return ['#hour', '#location', '#climate'].filter(selector => {
        const { left, right, top, bottom, width } = bounds(selector);
        return !width || left < 0 || right > innerWidth || controls.some(b =>
          left < b.right && b.left < right && top < b.bottom && b.top < bottom);
      });
    });
    expect.soft(covered, `covered by controls at ${width}px`).toEqual([]);
  }
});

test('the courtyard prepares all four landscapes with the walker and defers the books', async ({ page }) => {
  test.setTimeout(120_000);
  const requests: string[] = [];
  page.on('request', request => requests.push(new URL(request.url()).pathname.split('/').pop()!));
  let release!: () => void;
  const hold = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/dafeiyu-walker.glb', async route => { await hold; await route.continue(); });
  await page.goto('./island/?walk', { waitUntil: 'domcontentloaded' });
  try {
    await expect.poll(() => requests, { timeout: 10000 }).toEqual(expect.arrayContaining([
      'dafeiyu-walker.glb', 'meshopt.module.js', 'manor.js', 'coast.js', 'landscapes.js', 'orange-isle.glb',
    ]));
  } finally { release(); }
  await expect(page.locator('body')).not.toHaveClass(/loading/, { timeout: 90_000 });
  await expect(page.locator('body')).not.toHaveClass(/still/);
  expect(requests.filter(name => name === 'meshopt.module.js')).toHaveLength(1);
  expect(requests.filter(name => ['cove.js', 'ground.js', 'selected-works.js'].includes(name))).toEqual([]);
  // Reserve part of a five-second, 10 Mbit/s transfer for the document and headers.
  const bytes = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => entry.name.startsWith(location.origin + '/'))
    .reduce((sum, entry) => sum + (entry as PerformanceResourceTiming).encodedBodySize, 0));
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThan(6_100_000);
  await page.keyboard.press('m');
  await page.locator('button[data-scale="coast"]').click();
  await page.locator('[data-place="orange"]').click();
  await page.locator('[data-travel]').click();
  await expect(page.locator('#location')).toHaveText('橘子洲头', { timeout: 30_000 });
  await expect.poll(() => requests.filter(name => name === 'orange-isle.glb')).toHaveLength(1);
});

test('Orange Isle stays interactive without workers and when the monument download stalls', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => { Object.defineProperty(window, 'Worker', { value: undefined }); });
  let requested = false;
  await page.route('**/orange-isle.glb', () => { requested = true; });
  await page.goto('./island/?walk&stop=orange', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#location')).toHaveText('橘子洲头', { timeout: 90_000 });
  expect(requested).toBe(true);
  await expect(page.locator('body')).not.toHaveClass(/still|loading|crossing/, { timeout: 25_000 });
  await page.keyboard.press('m');
  await expect(page.locator('.ink-chart')).toBeVisible();
});

test('walking route, map teleport, radio and island search', async ({ page }) => {
  test.setTimeout(180_000);
  const workers: string[] = [];
  page.on('worker', (worker) => workers.push(worker.url()));
  // Inspect the installed scene, not just the HTTP response for the asset.
  await page.route('**/landscapes.js', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      const portrait = islandPortrait;
      islandPortrait = (...args) => {
        const site = portrait(...args);
        if (args[1] === 'orange') window.monument = site.root.getObjectByName('青年毛泽东艺术雕塑');
        return site;
      }` });
  });
  await page.goto('./island/?walk&time=dawn&stop=orange');
  await expect(page.locator('#location')).toHaveText('橘子洲头', { timeout: 90_000 });
  await expect(page.locator('body')).not.toHaveClass(/crossing/, { timeout: 30_000 });
  await page.waitForFunction(() => (window as typeof window & {
    monument: { material: { map?: unknown } };
  }).monument.material.map != null);
  const landmark = await page.evaluate(() => {
    const mesh = (window as typeof window & { monument: {
      visible: boolean; material: { map?: { image: { width: number } } };
      geometry: { boundingBox: { min: { x: number }; max: { x: number } } };
    } }).monument;
    const { min, max } = mesh.geometry.boundingBox;
    return { visible: mesh.visible, texture: mesh.material.map?.image.width ?? 0, span: max.x - min.x };
  });
  expect(landmark.visible).toBe(true);
  expect(landmark.texture).toBeGreaterThanOrEqual(1024);
  expect(landmark.span).toBeGreaterThan(14);
  await page.keyboard.press('m');
  await page.locator('.ink-chart').evaluate((chart) => {
    window.addEventListener('pagehide', () => {
      const released = [chart, document.querySelector('#radar')!].every((target) =>
        target.dispatchEvent(new WheelEvent('wheel', { deltaY: -40, cancelable: true })),
      );
      sessionStorage.setItem('mapReleased', String(released));
    });
  });
  await page.locator('[data-place="former"]').click();
  await expect(page.locator('#location')).toHaveText('橘子洲头');
  await page.locator('[data-travel]').click();
  await expect(page.locator('#location')).toHaveText('故居', { timeout: 30_000 });
  await expect(page.locator('body')).not.toHaveClass(/crossing/, { timeout: 30_000 });
  expect(await page.locator('#sound').count()).toBe(0);
  await expect(page.locator('#play')).toHaveAccessibleName('播放');
  await page.locator('#play').click();
  await page.waitForFunction(() => document.querySelector('audio')!.currentTime > 0);
  await page.locator('#play').click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', true);
  expect(workers.some(url => url.endsWith('/weather-worker.js'))).toBe(false);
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
