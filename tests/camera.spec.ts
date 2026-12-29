import { expect, test, type Page } from '@playwright/test';
import { publishedPost } from './content';

// SwiftShader shares the hosted runner's CPUs with Chromium and the preview server.
const renderBudget = process.env.CI ? 3 : 1;

test.use({
  viewport: { width: 560, height: 360 },
  launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] },
});

// Observe the actual camera and walker without publishing a browser debug API.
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
        let eye;
        printLight = (...opts) => { eye = opts[2]; return light(...opts); };
        const driver = drive(...args);
        window.snapshot = () => {
          const { x,y,z,yaw,form,view } = driver.state;
          return { position: [x,y,z,yaw], form, view, visible: args[3].root.parent.visible,
            eye: eye.position.toArray(), rotation: eye.quaternion.toArray() };
        };
        return driver;
      };
    ` });
  });
  await page.goto('./island/?' + query);
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  await expect(page.getByRole('button', { name: '摄影', exact: true })).toBeVisible();
  return errors;
}

interface Snapshot {
  position: number[];
  eye: number[];
  rotation: number[];
  form: string;
  view: number;
  visible: boolean;
}
const snapshot = (page: Page) => page.evaluate(() => (window as typeof window & { snapshot(): Snapshot }).snapshot());
const frames = (page: Page) => page.evaluate(() => new Promise<void>((resolve) =>
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));

test('reading round trip restores the displaced walker and first-person framing without held input', async ({ page }) => {
  test.setTimeout(300000 * renderBudget);
  const errors = await open(page);
  const start = await snapshot(page);
  await page.keyboard.press('i');
  await page.mouse.move(270, 160);
  await page.mouse.down();
  await page.mouse.move(330, 200);
  await page.mouse.up();
  await page.keyboard.down('a');
  await frames(page);
  await page.keyboard.press('Control+k');
  await frames(page);
  const before = await snapshot(page);
  expect(before.position.slice(0, 3)).not.toEqual(start.position.slice(0, 3));
  expect(before.visible).toBe(false);
  await page.locator('#paper input').fill(publishedPost('island-guide').title);
  await page.keyboard.press('Enter');
  await page.locator('#paper a').last().dispatchEvent('click');
  await page.keyboard.up('a');
  await page.locator('a.island').click();
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  await frames(page);
  expect(await snapshot(page)).toEqual(before);
  await expect(page.locator('#first')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#docs').dispatchEvent('click');
  await expect(page).toHaveURL(/docs\/$/);
  expect(await page.evaluate(() => Object.keys(sessionStorage).some(key => key.startsWith('dirj-exploration:')))).toBe(true);
  await page.goto('./?walk&stop=orange');
  await expect(page.locator('#location')).toHaveText('橘子洲头', { timeout: 90000 });
  expect(errors).toEqual([]);
});

test('a malformed return snapshot and blocked storage leave navigation usable', async ({ page, baseURL }) => {
  const key = 'dirj-exploration:' + new URL(baseURL!).pathname;
  await page.addInitScript(key => sessionStorage.setItem(key, '{'), key);
  const errors = await open(page, '');
  expect(await snapshot(page)).toMatchObject({ form: 'car', view: 1 });
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBeNull();
  await page.evaluate(() => Object.defineProperty(window, 'sessionStorage', {
    get() { throw new DOMException('Blocked', 'SecurityError'); },
  }));
  await page.keyboard.press('b');
  await expect(page).toHaveURL(baseURL!);
  expect(errors).toEqual([]);
});

test('changing walking lenses cancels the active look drag but retains held movement', async ({ page }) => {
  test.setTimeout(120000 * renderBudget);
  const errors = await open(page);
  await page.mouse.move(270, 130);
  await page.mouse.down();
  await page.mouse.move(270, 180);
  await page.keyboard.down('w');
  await page.keyboard.press('i');
  await frames(page);
  const first = await snapshot(page);
  await page.mouse.move(270, 220);
  await frames(page);
  const next = await snapshot(page);
  await page.mouse.up();
  await page.keyboard.up('w');
  expect(first.visible).toBe(false);
  expect(next.rotation).toEqual(first.rotation);
  expect(next.position.slice(0, 3)).not.toEqual(first.position.slice(0, 3));
  expect(errors).toEqual([]);
});

test('keyboard: walking, modal lock, room and vehicle lenses, free camera and restore', async ({ page }) => {
  test.setTimeout(240000 * renderBudget);
  const errors = await open(page);
  const before = await snapshot(page);
  expect(before.view).toBe(1);
  await page.keyboard.press('p');
  await page.keyboard.down('w');
  await page.keyboard.down('e');
  await page.mouse.move(270, 180);
  await page.mouse.down();
  await page.mouse.move(340, 210);
  await page.mouse.up();
  await frames(page);
  await page.keyboard.up('e');
  await page.keyboard.up('w');
  const after = await snapshot(page);
  expect(after.position).toEqual(before.position);
  expect(after.eye[1]).toBeGreaterThan(before.eye[1]);
  expect(after.eye[2]).not.toBe(before.eye[2]);
  expect(after.rotation).not.toEqual(before.rotation);
  await page.keyboard.press('h');
  await expect(page.locator('#return')).toBeVisible();
  await page.keyboard.press('Escape');
  await frames(page);
  expect(await snapshot(page)).toEqual(before);
  await page.keyboard.press('i');
  await frames(page);
  const first = await snapshot(page);
  expect(first.visible).toBe(false);
  expect(first.eye).toEqual([first.position[0], expect.any(Number), first.position[2]]);
  await page.keyboard.press('v');
  await frames(page);
  expect(await snapshot(page)).toMatchObject({ view: 2, visible: true });
  await page.keyboard.press('ArrowLeft');
  await frames(page);
  expect(await snapshot(page)).toEqual(first);
  await page.keyboard.press('Space');
  await frames(page);
  const jumping = await snapshot(page);
  expect(jumping.position[1]).toBeGreaterThan(0);
  expect(jumping.eye[1] - first.eye[1]).toBeCloseTo(jumping.position[1]);
  await expect.poll(async () => (await snapshot(page)).position[1], { timeout: 30000 }).toBe(0);
  await page.keyboard.press('Control+k');
  await page.locator('#paper input').fill('摄影');
  await page.keyboard.press('p');
  await page.keyboard.press('w');
  await page.locator('#dismiss').dispatchEvent('click');
  await frames(page);
  expect(await snapshot(page)).toEqual(first);
  await page.keyboard.press('f');
  await expect(page.locator('body')).toHaveAttribute('data-room', 'hearth', { timeout: 30000 });
  await expect(page.locator('body')).not.toHaveClass(/crossing/, { timeout: 30000 });
  await expect(page.locator('#photo')).toBeHidden();
  await page.keyboard.press('f');
  await expect(page.locator('body')).not.toHaveClass(/inside|crossing/, { timeout: 30000 });
  expect((await snapshot(page)).visible).toBe(false);
  await page.keyboard.press('c');
  await expect(page.locator('body')).toHaveAttribute('data-form', 'car');
  await expect.poll(async () => (await snapshot(page)).visible, { timeout: 45000 }).toBe(true);
  await page.keyboard.press('p');
  await expect(page.locator('#exitPhoto')).toBeVisible();
  const car = await snapshot(page);
  await page.keyboard.down('a');
  await frames(page);
  await page.keyboard.up('a');
  expect((await snapshot(page)).position).toEqual(car.position);
  await page.keyboard.press('p');
  await page.keyboard.press('c');
  await expect(page.locator('body')).toHaveAttribute('data-form', 'fish');
  await expect.poll(async () => (await snapshot(page)).visible, { timeout: 45000 }).toBe(false);
  const walking = await snapshot(page);
  await page.keyboard.down('w');
  await frames(page);
  expect((await snapshot(page)).position.slice(0, 3)).not.toEqual(walking.position.slice(0, 3));
  for (const visible of [true, false]) {
    await page.keyboard.press('i');
    await frames(page);
    const switched = await snapshot(page);
    expect(switched.visible).toBe(visible);
    await frames(page);
    expect((await snapshot(page)).position.slice(0, 3)).not.toEqual(switched.position.slice(0, 3));
  }
  await page.keyboard.up('w');
  expect(errors).toEqual([]);
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 600 } });
  test('touch: explicit courtyard, first person, pan, turn, lift, hide and return', async ({ page }) => {
    test.setTimeout(180000 * renderBudget);
    page.setDefaultTimeout(15000 * renderBudget);
    const errors = await open(page, 'walk&variant=A');
    expect((await snapshot(page)).view).toBe(0);
    await page.getByRole('button', { name: '第一人称' }).tap();
    await frames(page);
    const before = await snapshot(page);
    expect(before.visible).toBe(false);
    await page.locator('#photo').tap();
    const session = await page.context().newCDPSession(page);
    async function swipe(x: number, y: number, dx: number, dy: number, whileHeld?: () => Promise<void>) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{x,y}] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{x:x+dx,y:y+dy}] });
      await frames(page);
      await whileHeld?.();
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await swipe(85, 315, 0, -60);
    await swipe(220, 305, 65, 35);
    await page.getByRole('button', { name: '上升' }).tap();
    await frames(page);
    const after = await snapshot(page);
    expect(after.position).toEqual(before.position);
    expect(after.visible).toBe(true);
    expect(after.eye[2]).not.toBe(before.eye[2]);
    expect(after.eye[1]).toBeGreaterThan(before.eye[1]);
    expect(after.rotation).not.toEqual(before.rotation);
    await page.getByRole('button', { name: '隐藏界面' }).tap();
    await page.getByRole('button', { name: '显示界面' }).tap();
    await page.getByRole('button', { name: '退出摄影' }).tap();
    await frames(page);
    expect(await snapshot(page)).toEqual(before);
    await swipe(220, 305, 65, 35);
    await frames(page);
    const turned = await snapshot(page);
    expect(turned.position).toEqual(before.position);
    expect(turned.rotation).not.toEqual(before.rotation);
    await swipe(85, 315, 0, -60, async () => {
      await page.keyboard.press('i');
      await frames(page);
      await expect(page.locator('#joy')).toBeVisible();
      const switched = await snapshot(page);
      expect(switched.visible).toBe(true);
      await frames(page);
      expect((await snapshot(page)).position.slice(0, 3)).not.toEqual(switched.position.slice(0, 3));
    });
    await frames(page);
    expect((await snapshot(page)).position.slice(0, 3)).not.toEqual(before.position.slice(0, 3));
    expect(errors).toEqual([]);
  });
});
