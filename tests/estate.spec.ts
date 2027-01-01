import { expect, test } from '@playwright/test';
import { stubLiveEnvironment } from './live-environment-stub';

test.use({ viewport: { width: 640, height: 400 }, launchOptions: {
  executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'],
} });

test.beforeEach(async ({ page }) => {
  await stubLiveEnvironment(page);
});

test('walk from home through the south gate and courtyard into the study', async ({ page }) => {
  // A full walk needs at least 81 rendered frames: 29 m at 5 m/s, with
  // simulation steps capped at 72 ms. Share the slow test's wall-clock budget.
  test.slow();
  const alongRoute = expect.configure({ timeout: test.info().timeout });
  await page.goto('./island/?walk');
  await expect(page.locator('body')).not.toHaveClass(/loading|still/, { timeout: 90000 });
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  try {
    await alongRoute(page.locator('#door')).toBeVisible();
    await expect(page.locator('#door')).toContainText('开门');
    await page.keyboard.press('f');
    await expect(page.locator('#door')).toContainText('关门');
    await alongRoute(page.locator('#location')).toHaveText('月沼庭院');
    await alongRoute(page.locator('#location')).toHaveText('主书房');
  } finally {
    await page.keyboard.up('w');
    await page.keyboard.up('Shift');
  }
});

test('library arrival faces the books on the first frame and returns to the same shelf', async ({ page }) => {
  const locations: string[] = [];
  await page.exposeFunction('firstPlace', (label: string) => locations.push(label));
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (document.body && !document.body.classList.contains('loading') && document.querySelector('#location')) {
        observer.disconnect();
        requestAnimationFrame(() => (window as any).firstPlace(document.querySelector('#location')!.textContent));
      }
    });
    observer.observe(document, { attributes: true, attributeFilter: ['class'], subtree: true });
  });
  await page.goto('./island/?walk&room=library');
  await expect(page.locator('body')).not.toHaveClass(/loading/, { timeout: 90000 });
  await expect.poll(() => locations, { timeout: 15000 }).toEqual(['藏书斋']);
  await expect(page.locator('#letter')).toContainText('翻书');
  await page.keyboard.press('e');
  await expect(page.locator('#riverside-reader')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#location')).toHaveText('藏书斋');
  await page.keyboard.press('i');
  await expect(page.locator('#first')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('p');
  await expect(page.locator('#exitPhoto')).toBeVisible();
});

test('an unavailable detailed sculpture leaves the house and Orange Isle accessible', async ({ page }) => {
  let attempts=0;
  await page.route('**/orange-isle.glb', route => {attempts++;return route.abort()});
  await page.goto('./island/?walk');
  await expect(page.locator('body')).not.toHaveClass(/loading|still/, { timeout: 90000 });
  expect(attempts).toBe(1);
  await page.keyboard.press('m');
  await page.locator('button[data-scale=coast]').click();
  await page.locator('[data-stop="orange"]').first().click();
  await expect(page.locator('#location')).toHaveText('大鱼之家');
  await page.locator('[data-travel]').click();
  await expect(page.locator('#location')).toHaveText('橘子洲头', { timeout: 60000 });
  expect(attempts).toBe(1);
});

test('the old tour link starts a coastal drive and R returns on foot to the court', async ({ page }) => {
  await page.goto('./island/?walk&stop=north');
  await expect(page.locator('#tour')).toBeVisible({ timeout: 90000 });
  await expect(page.locator('body')).toHaveAttribute('data-form', 'car');
  await page.locator('#tour').click();
  await expect(page.locator('#tour')).toBeHidden();
  await expect(page.locator('body')).toHaveAttribute('data-form', 'car');
  await expect(page.locator('#door')).toBeHidden();
  await page.keyboard.press('r');
  await expect(page.locator('#location')).toHaveText('大鱼之家');
  await expect(page.locator('body')).toHaveAttribute('data-form', 'fish');
});

test('borrow a bicycle, land at the dock on foot and board the garden boat', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('./island/?walk&stop=bike');
  const body = page.locator('body');
  await expect(page.locator('#ride')).toContainText('骑车', { timeout: 90000 });
  await page.keyboard.press('c');
  await expect(body).toHaveAttribute('data-form', 'bike');
  await page.keyboard.press('m');
  await page.locator('[data-place="dock"]').click();
  await page.locator('[data-travel]').click();
  await expect(body).toHaveAttribute('data-form', 'fish');
  await expect(page.locator('#ride')).toContainText('乘舟');
  await page.locator('#ride').click();
  await expect(body).toHaveAttribute('data-form', 'boat');
  await page.keyboard.press('c');
  await expect(body).toHaveAttribute('data-form', 'fish');
  await expect(page.locator('#location')).toHaveText('小舟埠');
  expect(errors).toEqual([]);
});

test('search finds the coffee table; keyboard pours need aim, a hold and a fresh grip after each dose', async ({ page }) => {
  await page.goto('./island/?walk');
  await expect(page.locator('body')).not.toHaveClass(/loading/, { timeout: 90000 });
  await page.keyboard.press('/');
  await page.getByRole('searchbox').fill('地点 手冲咖啡');
  await page.getByRole('button', { name: /^临水茶室\s+地点/ }).click({ timeout: 10000 });
  await expect(page.locator('#location')).toHaveText('临水茶室');
  await expect(page.locator('#letter')).toContainText('咖啡');
  await page.keyboard.press('e');
  const coffee = page.getByRole('button', { name: '手冲咖啡' });
  await coffee.click();
  const tray = page.locator('.life-tea canvas'), water = page.locator('.life-tea output');
  await expect(tray).toBeFocused({ timeout: 3000 });
  await coffee.click(); // Reselecting must also route Enter to the tray.
  await page.keyboard.press('Enter');
  await expect(water).toHaveText('0 / 30 克');
  await tray.press('End');
  await tray.press('Space');
  await expect(water).toHaveText('0 / 30 克');
  for (let i = 0; i < 6; i++) await tray.press('ArrowLeft');
  await page.keyboard.down('Space');
  await expect(page.locator('.life-tea')).toContainText('向右');
  await expect(water).toHaveText('0 / 30 克');
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
  await expect(water).toHaveText(/^[1-9]\d* \/ 30 克/);
  await page.keyboard.up('Space');
  const paused = await water.innerText();
  expect(paused).not.toBe('30 / 30 克');
  await page.waitForTimeout(550);
  await expect(water).toHaveText(paused);
  await coffee.click();
  expect(await water.innerText()).toBe(paused);
  for (const [dose, rest, next] of [[30, '闷蒸', 150], [150, '滴滤', 240], [240, '滴滤', 0]] as const) {
    await page.keyboard.down('Space');
    if (dose === 150) {
      // Keep the handle in hand, but right the kettle until the stream stops.
      await expect(water).not.toHaveText('30 / 150 克');
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
      await expect(page.locator('#tea-guide')).toContainText('倾角');
      const level = await water.innerText();
      await page.waitForTimeout(550);
      expect(await water.innerText()).toBe(level);
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp');
      await expect(water).not.toHaveText(level);
    }
    await expect(water).toHaveText(`${dose} / ${dose} 克`);
    await expect(page.locator('.life-tea strong')).toContainText(rest);
    await expect(page.locator('.life-tea')).not.toContainText('品咖啡');
    if (next) {
      await expect(water).toHaveText(`${dose} / ${next} 克`);
      await page.waitForTimeout(900); // Still holding through the bloom must not start another pour.
      await expect(water).toHaveText(`${dose} / ${next} 克`);
    } else await expect(page.locator('.life-tea')).toContainText('品咖啡');
    await page.keyboard.up('Space');
  }
  await page.keyboard.down('Space');
  await expect(page.getByRole('button', { name: '再来一杯' })).toBeVisible();
  await page.keyboard.up('Space');
  await page.getByRole('button', { name: '再来一杯' }).click();
  await expect(page.getByRole('button', { name: /落粉/ })).toBeVisible();
});

test('portrait tea tray responds to tilt and aim, stops on release or cancellation, then steeps the full cup', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('./island/?walk&room=cafe');
  await expect(page.locator('#letter')).toContainText('沏茶', { timeout: 90000 });
  await page.keyboard.press('e');
  const tray = page.locator('.life-tea canvas'), water = page.locator('.life-tea output');
  await expect(tray).toBeInViewport({ ratio: 1, timeout: 3000 });
  const box = (await tray.boundingBox())!;
  const move = (u: number, v: number) => page.mouse.move(box.x + box.width * u, box.y + box.height * v);
  const grip = async () => { await move(.28, .5); await page.mouse.down(); };
  const releasePrimaryFirst = async () => {
    // With two buttons down, the first release is a pointermove, not pointerup.
    await page.mouse.down({ button: 'right' });
    expect(await tray.evaluate(el => el.hasPointerCapture(1))).toBe(true);
    await page.mouse.up();
    expect.soft(await tray.evaluate(el => el.hasPointerCapture(1))).toBe(false);
  };
  const stopped = async () => {
    const amount = await water.innerText();
    await page.waitForTimeout(600);
    expect(await water.innerText()).toBe(amount);
  };
  // Bamboo scoop.
  await page.mouse.click(box.x + box.width * .34, box.y + box.height * .81);
  await expect(water).toHaveText('0 / 40 毫升');
  await move(.5, .22); // Pressing bare wood above the spout must not lift the kettle.
  await page.mouse.down();
  await stopped();
  await page.mouse.up();
  await grip();
  await move(.11, .45);
  await expect(page.locator('.life-tea')).toContainText('向右');
  await expect(water).toHaveText('0 / 40 毫升');
  await move(.28, .52);
  await expect(water).toHaveText(/^[1-9]\d* \/ 40 毫升/);
  await move(.28, .8); // Right the kettle without letting go.
  await stopped();
  await move(.28, .4);
  await expect(water).toHaveText('40 / 40 毫升');
  await page.mouse.up();
  await expect(water).toHaveText('40 / 150 毫升');
  await grip();
  await expect(water).not.toHaveText('40 / 150 毫升');
  await page.mouse.up();
  await stopped();
  const beforeChord = await water.innerText();
  await grip();
  await expect(water).not.toHaveText(beforeChord);
  await releasePrimaryFirst();
  await stopped();
  await page.mouse.up({ button: 'right' });
  const beforeCancel = await water.innerText();
  await grip();
  await expect(water).not.toHaveText(beforeCancel);
  await tray.dispatchEvent('pointercancel', { pointerId: 1 });
  await stopped();
  await page.mouse.up();
  await grip();
  await expect(water).toHaveText('150 / 150 毫升');
  await page.mouse.up();
  await expect(page.locator('.life-tea strong')).toContainText('静候');
  await expect(page.locator('.life-tea strong')).toContainText('品茶');
  await move(.68, .66);
  await page.mouse.down();
  await releasePrimaryFirst();
  await page.mouse.up({ button: 'right' });
  await page.mouse.down();
  await expect(page.getByRole('button', { name: '再来一杯' })).toBeVisible();
  await page.mouse.up();
});

test('near-left misses land outside the glass and a shallow coffee pour stays inside the filter', async ({ page }) => {
  await page.goto('./island/?walk&room=cafe');
  await expect(page.locator('#letter')).toContainText('沏茶', { timeout: 90000 });
  await page.keyboard.press('e');
  const tray = page.locator('.life-tea canvas'), water = page.locator('.life-tea output');
  for (const [drink, empty] of [['龙井绿茶', '0 / 40 毫升'], ['手冲咖啡', '0 / 30 克']]) {
    await page.getByRole('button', { name: drink }).click();
    await tray.press('Enter');
    await expect(water).toHaveText(empty);
    const box = (await tray.boundingBox())!;
    // Compare a dry band below the filter and above the leaves: the falling
    // stream must change the bare board, never the middle of the empty glass.
    const dry = await tray.evaluateHandle((canvas: HTMLCanvasElement) =>
      canvas.getContext('2d')!.getImageData(0, canvas.height * .62, canvas.width, 40));
    await page.mouse.move(box.x + box.width * .3, box.y + box.height * .5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .19, box.y + box.height * .32); // −88, full tilt
    await expect(page.locator('#tea-guide')).toContainText('向右');
    const changes = await tray.evaluate((canvas: HTMLCanvasElement, before) => {
      const { data, width } = canvas.getContext('2d')!.getImageData(0, canvas.height * .62, canvas.width, before.height);
      let board = 0, glass = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (Math.abs(data[i + 2] - before.data[i + 2]) < 45) continue;
        const x = (i / 4) % width / width;
        if (x > .46 && x < .60) board++;
        if (x > .62 && x < .81) glass++;
      }
      return { board, glass };
    }, dry);
    await dry.dispose();
    expect.soft(changes.glass, drink).toBe(0);
    expect.soft(changes.board, drink).toBeGreaterThan(40);
    await expect(water).toHaveText(empty);
    if (drink === '手冲咖啡') {
      // At full lift, move to −62, +81 from the grip. The stream should be
      // visible above the grounds, leaving the porcelain below the lip dry.
      const patch = (x: number, y: number) => tray.evaluate((canvas: HTMLCanvasElement, [x, y]) =>
        Array.from(canvas.getContext('2d')!.getImageData(x * 2, y * 2, 40, 12).data), [x, y]);
      const changed = (before: number[], after: number[]) => after.filter((v, i) => Math.abs(v - before[i]) > 45).length;
      const above = await patch(479, 114), front = await patch(484, 192);
      await page.mouse.move(box.x + box.width * (240 - 62) / 800, box.y + box.height * (250 + 81) / 500);
      await expect(water).toHaveText(/^[1-9]\d* \/ 30 克/);
      expect(changed(above, await patch(479, 114))).toBeGreaterThan(40);
      expect(changed(front, await patch(484, 192))).toBe(0);
    }
    await page.mouse.up();
  }
});

test('tea pouring stops on blur, switching recipes and dismissing a live table', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('./island/?walk&room=cafe');
  await expect(page.locator('#letter')).toContainText('沏茶', { timeout: 90000 });
  await page.keyboard.press('e');
  const tray = page.locator('.life-tea canvas'), water = page.locator('.life-tea output');
  await expect(tray).toBeFocused({ timeout: 3000 });
  const green = page.getByRole('button', { name: '龙井绿茶' });
  await green.click();
  await page.keyboard.press('Enter');
  await expect(water).toHaveText('0 / 40 毫升');
  await page.keyboard.down('Space');
  await expect(water).not.toHaveText('0 / 40 毫升');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const paused = await water.innerText();
  await page.waitForTimeout(600);
  await expect(water).toHaveText(paused);
  await page.keyboard.up('Space');
  await green.click();
  expect(await water.innerText()).toBe(paused);
  await page.keyboard.down('Space');
  await expect(water).not.toHaveText(paused);
  await page.getByRole('button', { name: '手冲咖啡' }).click();
  await page.keyboard.up('Space');
  await tray.press('Enter');
  await expect(water).toHaveText('0 / 30 克');
  await page.keyboard.down('Space');
  await expect(water).not.toHaveText('0 / 30 克');
  await page.keyboard.press('Escape');
  await page.keyboard.up('Space');
  await expect(tray).toBeHidden();
  await page.keyboard.press('e');
  await expect(page.getByRole('button', { name: /投茶/ })).toBeVisible();
  await page.getByRole('button', { name: '离席' }).click();
  await expect(page.locator('#location')).toContainText('临水茶室');
  expect(errors).toEqual([]);
});

test('the study can edit a saved note and display the painting from the reading house', async ({ page }) => {
  await page.goto('./island/?walk&stop=work');
  await expect(page.locator('#letter')).toContainText('展开画纸', { timeout: 90000 });
  await page.keyboard.press('e');
  await expect(page.locator('#life-title')).toHaveText('画案');
  await page.locator('.life-sheet canvas').click();
  await page.locator('.life-actions .main').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('dirj-posthouse:last-print'))).toMatch(/^data:image/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('m');
  await page.locator('[data-place="hearth"]').click();
  await page.locator('[data-travel]').click();
  await expect(page.locator('#letter')).toContainText('书桌');
  await page.keyboard.press('e');
  await page.locator('[data-study="note"]').click();
  await page.locator('#lineNote').fill('书斋作画，窗外月沼。');
  await page.locator('#putAway').click();
  expect(await page.evaluate(() => localStorage.getItem('dirj-posthouse:window-note'))).toBe('书斋作画，窗外月沼。');
  await page.keyboard.press('e');
  await page.locator('[data-study="album"]').click();
  await expect(page.locator('.estate-life img')).toHaveAttribute('src', /^data:image/);
});
