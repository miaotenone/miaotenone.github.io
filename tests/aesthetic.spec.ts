import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { stubLiveEnvironment } from './live-environment-stub';

test.use({
  viewport: { width: 980, height: 578 },
  launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] },
});

const palettes = {
  dark: { page: '#101817', card: '#172321', text: '#ece4d4', dim: '#a7b0a2', accent: '#c9a878' },
  light: { page: '#f4efe4', card: '#fbf8f0', text: '#232a27', dim: '#5f6a62', accent: '#8f4a33' },
};

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(foreground: string, background: string) {
  const [hi, lo] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

async function tokens(page: Page) {
  return page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const read = (name: string) => style.getPropertyValue(name).trim().toLowerCase();
    return {
      page: read('--page'), card: read('--card'), text: read('--text'), dim: read('--dim'), accent: read('--accent'),
    };
  });
}

test('reading themes use a restrained ink, jade and rice-paper palette with readable contrast', async ({ page }) => {
  await page.goto('./');
  expect(await tokens(page)).toEqual(palettes.dark);
  for (const [role, minimum] of [['text', 7], ['dim', 4.5], ['accent', 4.5]] as const) {
    expect(contrast(palettes.dark[role], palettes.dark.page), `dark ${role}`).toBeGreaterThanOrEqual(minimum);
    expect(contrast(palettes.dark[role], palettes.dark.card), `dark ${role} on card`).toBeGreaterThanOrEqual(minimum);
  }
  await page.getByRole('button', { name: '浅色阅读' }).click();
  expect(await tokens(page)).toEqual(palettes.light);
  for (const [role, minimum] of [['text', 7], ['dim', 4.5], ['accent', 4.5]] as const) {
    expect(contrast(palettes.light[role], palettes.light.page), `light ${role}`).toBeGreaterThanOrEqual(minimum);
    expect(contrast(palettes.light[role], palettes.light.card), `light ${role} on card`).toBeGreaterThanOrEqual(minimum);
  }
});

test('stylesheets no longer carry the old purple and neon palette', () => {
  const files = [
    'src/styles/site.css', 'src/styles/companion.css',
    'public/assets/island/fish-friend.css', 'public/assets/island/airmail.css',
  ];
  const banned = ['#161521', '#211f30', '#ffb683', '#bcb4cb', '#191220', '#2a2032', '#83e6d3', '#54466e', '#16193e'];
  for (const file of files) {
    const css = readFileSync(file, 'utf8').toLowerCase();
    for (const color of banned) expect(css, `${file} still uses ${color}`).not.toContain(color);
  }
  const companion = readFileSync('public/assets/island/fish-friend.css', 'utf8');
  expect(companion).toContain('--page:#101817');
  expect(companion).toContain('--accent:#c9a878');
});

test('the island pointer trail is a muted ink-wash ripple and respects reduced motion', async ({ page, browser }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await stubLiveEnvironment(page);
  await page.goto('./island/?walk');
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  await expect(page.getByRole('button', { name: '摄影', exact: true })).toBeVisible();
  await page.mouse.move(260, 240);
  await page.mouse.move(360, 300, { steps: 8 });
  const painted = await page.evaluate(() => new Promise<{ alpha: number; pixels: number; spread: number }>((resolve) => {
    const canvas = document.getElementById('drift') as HTMLCanvasElement;
    const scan = () => {
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      let alpha = 0, pixels = 0, spread = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 10) continue;
        alpha += data[i + 3];
        pixels++;
        spread = Math.max(spread, Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]));
      }
      resolve({ alpha, pixels, spread });
    };
    window.dispatchEvent(new PointerEvent('pointerdown', { clientX: 360, clientY: 300, button: 0, pointerType: 'mouse' }));
    requestAnimationFrame(scan);
  }));
  expect(painted.pixels).toBeGreaterThan(20);
  expect(painted.spread).toBeLessThanOrEqual(130);
  expect(errors).toEqual([]);

  const calm = await browser.newPage({
    viewport: { width: 980, height: 578 },
    reducedMotion: 'reduce',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] },
  });
  try {
    await stubLiveEnvironment(calm);
    await calm.goto('./island/?walk');
    await expect(calm.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
    await calm.mouse.move(260, 240);
    await calm.mouse.move(360, 300, { steps: 8 });
    await calm.mouse.down();
    await calm.mouse.up();
    await calm.waitForTimeout(220);
    const alpha = await calm.locator('#drift').evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      let total = 0;
      for (let i = 3; i < data.length; i += 4) total += data[i];
      return total;
    });
    expect(alpha).toBe(0);
  } finally {
    await calm.close();
  }
});

test('the radio keeps one player and leads with the existing Dongfanghong recording', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('audio')).toHaveCount(1);
  await expect(page.locator('#unfold strong')).toHaveText('东方红');
  await page.locator('#unfold').click();
  const recording = page.locator('[data-song=piano]');
  await expect(recording).toBeVisible();
  await expect(recording).toContainText('东方红');
  await expect(recording).toContainText('赵海洋');
  await expect(page.locator('#queue .deck-cue')).toContainText('原声');
  await expect(page.locator('#queue .deck-cue')).toContainText('东方红');
  await expect(recording).toHaveAttribute('aria-pressed', 'true');
  expect(await recording.evaluate((row) => parseFloat(getComputedStyle(row).borderLeftWidth))).toBeGreaterThan(1);
  await expect(page.locator('#queue [data-song]:visible')).toHaveCount(1);
  await page.locator('#unfold').click();
  await expect(page.locator('#queue')).toBeHidden();
});
