import { test, expect } from '@playwright/test';
import { globSync, readFileSync } from 'node:fs';
import projects from '../src/content/projects.json' with { type: 'json' };
import { publishedPost, publishedPosts } from './content';

test('generated site chunks keep Three.js out of the bundle', () => {
  const chunks = globSync('dist/_astro/**/*.{js,mjs}');
  expect(chunks.length).toBeGreaterThan(0);
  for (const path of chunks) {
    const marker = readFileSync(path, 'utf8').match(/__THREE__|THREE\.WebGLRenderer|Three\.js Authors/);
    expect(marker?.[0], path).toBeUndefined();
  }
});

test('search leaves IME Enter to the editor and opens the first result on regular Enter', async ({
  page,
}) => {
  const { title } = publishedPost('star-canvas');
  await page.route('**/search.json', (route) => route.fulfill({
    json: { posts: [{ id: 'star-canvas', title, tags: [], body: '屏幕上的灰尘' }], projects: [] },
  }));
  await page.goto('./');
  await page.keyboard.press('/');
  const input = page.getByRole('searchbox');
  await input.fill('屏幕上的灰尘');
  await expect(page.getByRole('dialog').getByText(title, { exact: true })).toBeVisible();
  const accepted = await input.evaluate((field) =>
    field.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        isComposing: true,
        bubbles: true,
        cancelable: true,
      }),
    ),
  );
  expect(accepted).toBe(true);
  await expect(input).toBeFocused();
  await input.press('Enter');
  await expect(page.locator('h1')).toHaveText(title);
});

test('mobile reading progress ends at the article and responds to reflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./docs/island-guide/');
  const progress = () => page.locator('#progress').evaluate((bar) => parseFloat(bar.style.width));
  const finish = () =>
    page.locator('article').evaluate((article) => {
      window.scrollBy(0, Math.ceil(article.getBoundingClientRect().bottom - innerHeight));
    });
  await expect.poll(progress).toBe(0);
  await finish();
  await expect.poll(progress).toBe(100);
  await expect(page.locator('footer')).not.toBeInViewport();
  await page.setViewportSize({ width: 390, height: 650 });
  await expect.poll(progress).toBeLessThan(100);
  await finish();
  await expect.poll(progress).toBe(100);
  // Change the font without scrolling the toolbar into view.
  await page.getByRole('button', { name: '增大字号' }).dispatchEvent('click');
  await expect.poll(progress).toBeLessThan(100);
  await finish();
  await expect.poll(progress).toBe(100);
});

test('legacy article survives refresh without loading the island', async ({ page }) => {
  const { title } = publishedPost('star-canvas');
  const scene: string[] = [];
  page.on('request', (r) => {
    if (/three.*\.js|\.glb/i.test(r.url())) scene.push(r.url());
  });
  await page.goto('./#post/star-canvas');
  await expect(page.locator('h1')).toContainText(title);
  await page.reload();
  await expect(page.locator('h1')).toContainText(title);
  await page.getByRole('button', { name: '增大字号' }).click();
  await expect(page.locator('article p').last()).toHaveCSS('font-size', '18px');
  await page.locator('.toc a').first().click();
  await expect(page).toHaveURL(/#/);
  expect(scene).toEqual([]);
});

for (const [hash, heading] of [
  ['post/missing', '未找到'],
  ['tech', '技术笔记'],
  ['life', '生活随笔'],
  ['build', '折腾记录'],
  ['docs', '文档'],
  ['archive', '归档'],
]) {
  test(`legacy #${hash}`, async ({ page }) => {
    await page.goto('./#' + hash);
    await expect(page.locator('h1')).toContainText(heading);
  });
}

test('legacy tag links list an article carrying the tag', async ({ page }) => {
  const member = publishedPosts().find((post) => post.tags.length > 0);
  if (!member) return test.skip(true, 'No published tags');
  const tag = member.tags[0];
  await page.goto('./#tag/' + encodeURIComponent(tag));
  await expect(page.locator('h1')).toContainText(tag);
  await expect(page.locator(`a.story[href$="/${member.id}/"] h2`)).toHaveText(member.title);
});

test('walk parameters and album destinations retain the deployment base', async ({ page, baseURL }) => {
  await page.goto('./album/');
  await expect(page.getByRole('link', { name: /橘子洲头/ })).toHaveAttribute(
    'href',
    new URL('island/?walk&stop=orange', baseURL).pathname + '?walk&stop=orange',
  );
  await page.goto('./?walk&stop=orange#island');
  await expect(page).toHaveURL(new URL('island/?walk&stop=orange', baseURL).href);
});

test('documentation deep links and reading preferences persist', async ({ page, baseURL }) => {
  await page.goto('./#post/island-guide');
  await expect(page).toHaveURL(new URL('docs/island-guide/', baseURL).href);
  await page.getByRole('button', { name: '浅色阅读' }).click();
  await page.getByRole('button', { name: '减小字号' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: '深色阅读' })).toBeVisible();
  await expect(page.locator('article p').last()).toHaveCSS('font-size', '16px');
  await page.keyboard.press('/');
  await page.getByRole('searchbox').fill('橘子洲头');
  await expect(page.getByRole('dialog').getByRole('link', { name: /^橘子洲头/ })).toHaveAttribute(
    'href',
    new URL('island/?walk&stop=orange', baseURL).pathname + '?walk&stop=orange',
  );
});

test('the radio switches between the built-in recording and a local file on one player', async ({ page }) => {
  await page.goto('./');
  const audio = page.locator('audio');
  const source = () => audio.evaluate((a: HTMLAudioElement) => a.currentSrc);
  const playing = () => page.waitForFunction(() => {
    const a = document.querySelector('audio')!;
    return !a.paused && a.currentTime > 0;
  });
  await page.locator('#unfold').click();
  await page.locator('#localAudio').setInputFiles('public/media/zhao-haiyang-489600554.mp3');
  await expect(page.locator('[data-song=local]')).toHaveAttribute('aria-pressed', 'true');
  await playing();
  const local = await source();
  await page.locator('#mute').click();
  await expect(audio).toHaveJSProperty('muted', true);
  await page.locator('#previousTrack').click();
  await expect(page.locator('[data-song=piano]')).toHaveAttribute('aria-pressed', 'true');
  await playing();
  expect(await source()).not.toBe(local);
  await expect(audio).toHaveJSProperty('muted', true);
  await page.locator('#mute').click();
  await expect(audio).toHaveJSProperty('muted', false);
  await page.locator('#play').click();
  await expect(audio).toHaveJSProperty('paused', true);
  await page.locator('#seek').fill('12.5');
  await expect(audio).toHaveJSProperty('currentTime', 12.5);
  await page.locator('#seek').press('Home');
  await expect(audio).toHaveJSProperty('currentTime', 0);
  await page.locator('#nextTrack').click();
  await playing();
  expect(await source()).toBe(local);
  await expect(audio).toHaveCount(1);
});

for (const width of [390, 1366]) {
  test(`search, back, projects and controls at ${width}`, async ({ page }) => {
    const { title } = publishedPost('star-canvas');
    await page.setViewportSize({ width, height: 844 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await page.goto('./');
    await page.getByRole('button', { name: '搜索', exact: true }).click();
    await page.getByRole('searchbox').fill(title);
    await page.getByRole('dialog').locator('a[href$="/blog/star-canvas/"]').click();
    await expect(page.locator('h1')).toHaveText(title);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
    await page.goBack();
    await expect(page.locator('h1')).toContainText('DiRJ');
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator('#buddy').click();
    await page.getByText('喂白饭', { exact: true }).click();
    await expect(page.locator('#bond')).toHaveText('亲密度 3');
    await page.locator('#closePond').click();
    await page.locator('#unfold').click();
    await expect(page.locator('#queue [data-song]:visible')).toHaveText([/东方红/], { timeout: 3000 });
    await expect(page.locator('#nextTrack')).toBeDisabled();
    await page.locator('[data-song=piano]').click();
    await page.waitForFunction(() => document.querySelector('audio')!.currentTime > 0);
    await expect(page.locator('#play')).toHaveAccessibleName('暂停');
    const [project] = projects;
    const target = publishedPost(project.postId);
    await page.locator(`a[href$="/projects/${project.id}/"]`).click();
    await expect(page.locator('h1')).toHaveText(project.title);
    await page.locator(`a.story[href$="/${target.id}/"]`).click();
    await expect(page.locator('article')).toHaveAttribute('data-id', target.id);
    await expect(page.locator('h1')).toHaveText(target.title);
    expect(errors).toEqual([]);
  });
}
