import { expect, test, type Page, type Request } from '@playwright/test';

const endpoint = 'https://api.anthropic.com/v1/messages';
const token = 'fake-browser-test-only';

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === new URL(baseURL!).origin
      ? route.continue()
      : route.abort(),
  );
  await page.goto('./docs/island-guide/');
  await page.locator('#buddy').click();
});

async function enable(page: Page) {
  await page.locator('#connect').click();
  await page.getByLabel('Anthropic API Key').fill(token);
  await page.getByLabel('Claude 模型').fill('test-model');
  await page.getByRole('button', { name: '启用聊天' }).click();
  await expect(page.locator('.pond-top small')).toHaveText('Claude');
}

async function send(page: Page, text: string) {
  const input = page.locator('#chat input');
  await input.fill(text);
  await input.press('Enter');
}

test('local by default; only opted-in questions and recent Claude turns include article context', async ({ page }) => {
  const requests: Request[] = [];
  await page.route(endpoint, (route) => {
    requests.push(route.request());
    return route.fulfill({ json: { content: [{ type: 'text', text: '模拟回答' }] } });
  });
  const log = page.locator('#fishLog');
  await send(page, '摄影');
  await expect(log.locator('a')).toHaveCount(1);
  await page.locator('#explain').click();
  await expect(log).toContainText((await page.locator('meta[name=description]').getAttribute('content'))!);
  await enable(page);
  await page.locator('#suggest').click();
  await expect(log.locator('a')).toHaveCount(2);
  expect(requests).toHaveLength(0);
  await page.locator('#explain').click();
  await expect(log).toContainText('模拟回答');
  const first = requests[0];
  expect(first.method()).toBe('POST');
  expect(first.headers()).toMatchObject({ 'x-api-key': token, 'anthropic-dangerous-direct-browser-access': 'true' });
  const body = first.postDataJSON();
  expect(body.model).toBe('test-model');
  expect(body.system).toContain(await page.locator('h1').innerText());
  expect(body.system).toContain(await page.locator('article p').first().innerText());
  expect(body.messages).toEqual([{ role: 'user', content: expect.stringContaining('这篇文章') }]);
  await send(page, '如何上车？');
  await expect(log.getByText('模拟回答')).toHaveCount(2);
  expect(requests[1].postDataJSON().messages).toEqual([
    ...body.messages, { role: 'assistant', content: '模拟回答' }, { role: 'user', content: '如何上车？' },
  ]);
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(token);
  await expect(page.locator('#secret')).toHaveValue('');
  await page.reload();
  await page.locator('#buddy').click();
  await expect(page.locator('.pond-top small')).toHaveText('本地陪伴');
});

test('clearing credentials aborts a pending request and restores local chat', async ({ page }) => {
  await enable(page);
  let calls = 0;
  await page.route(endpoint, () => { calls++; });
  const failed = page.waitForEvent('requestfailed', (r) => r.url() === endpoint);
  await send(page, '取消这条');
  await expect.poll(() => calls).toBe(1);
  await expect(page.locator('#chat button')).toBeDisabled();
  await page.locator('#connect').click();
  await page.getByRole('button', { name: '清除密钥' }).click();
  await failed;
  await expect(page.locator('#fishLog')).not.toContainText('取消这条');
  await expect(page.locator('.pond-top small')).toHaveText('本地陪伴');
  await send(page, '摄影');
  await expect(page.locator('#fishLog a')).toBeVisible();
  expect(calls).toBe(1);
});

test('provider failures show safe guidance and allow another question', async ({ page }) => {
  await enable(page);
  for (const [status, message] of [[401, '密钥未通过验证'], [429, '稍后再试'], [500, '暂时没连上']] as const) {
    await page.route(endpoint, (route) => route.fulfill({ status, body: token }), { times: 1 });
    await send(page, '你好');
    await expect(page.locator('#fishLog p').last()).toContainText(message);
    await expect(page.locator('#fishLog')).not.toContainText(token);
    await expect(page.locator('#chat button')).toBeEnabled();
  }
});
