import { expect, test, type Page } from '@playwright/test';

test.use({
  viewport: { width: 980, height: 578 },
  launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] },
});

const hours = Array.from({ length: 24 }, (_, hour) => `2026-12-31T${String(hour).padStart(2, '0')}:00`);
const risingTide = [0.42,0.37,0.35,0.38,0.48,0.62,0.78,0.91,1.0,1.03,0.99,0.9,0.78,0.66,0.57,0.53,0.59,0.72,0.88,1.01,1.08,1.07,0.97,0.81];

function weather(code = 3, cloud = 96) {
  return {
    current: {
      time: '2026-12-31T17:50', weather_code: code, temperature_2m: 9.5,
      cloud_cover: cloud, wind_speed_10m: 18.4, relative_humidity_2m: 78, is_day: 0,
    },
    daily: { sunrise: ['2026-12-31T07:19'], sunset: ['2026-12-31T17:44'] },
    hourly: {
      time: hours,
      cloud_cover: hours.map(() => cloud),
      weather_code: hours.map(() => code),
    },
  };
}

function tide() {
  return { hourly: { time: hours, sea_level_height_mm: risingTide, sea_level_height_msl: risingTide } };
}

async function openEnv(
  page: Page,
  {
    time,
    weatherData,
    tideData,
    offline = false,
    errors = [],
  }: { time: string; weatherData?: object; tideData?: object; offline?: boolean; errors?: string[] },
) {
  await page.clock.setFixedTime(new Date(time));
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) errors.push(message.text());
  });
  if (offline) {
    await page.route('https://api.open-meteo.com/**', (route) => route.abort());
    await page.route('https://marine-api.open-meteo.com/**', (route) => route.abort());
  } else {
    await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({ json: weatherData ?? weather() }));
    await page.route('https://marine-api.open-meteo.com/**', (route) => route.fulfill({ json: tideData ?? tide() }));
  }
  await page.route('**/island-drive.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      const originalDrive = driveIsland;
      driveIsland = (...args) => {
        const originalLight = printLight;
        printLight = (...opts) => {
          const light = originalLight(...opts);
          window.islandLight = light;
          return light;
        };
        const driver = originalDrive(...args);
        window.exploration = driver;
        return driver;
      };
    ` });
  });
  await page.goto('./island/?walk&stop=sunset');
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  await expect(page.getByRole('button', { name: '摄影', exact: true })).toBeVisible();
}

async function topSky(page: Page) {
  const style = await page.addStyleTag({ content: '#hud,#companion,#drift,#curtain,#splash{display:none!important}' });
  let shot: Buffer;
  try {
    await page.waitForTimeout(2500);
    shot = await page.screenshot({ type: 'png' });
  } finally {
    await style.evaluate((el) => el.remove());
  }
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + data;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const context = canvas.getContext('2d')!;
    context.drawImage(img, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, Math.floor(canvas.height * .42)).data;
    let r = 0, g = 0, b = 0, lum = 0;
    const count = pixels.length / 4;
    for (let i = 0; i < pixels.length; i += 4) {
      r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2];
      lum += .2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2];
    }
    return { r: r / count, g: g / count, b: b / count, lum: lum / count };
  }, shot.toString('base64'));
}

test('live evening weather, afterglow and rising Sanya tide drive the island', async ({ page }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  await openEnv(page, { time: '2026-12-31T17:50:00+08:00', errors });
  await page.waitForFunction(() => (window as any).exploration?.environment?.sample?.().source === 'live', null, { timeout: 20000 });
  const climate = page.locator('#climate');
  await expect(climate).toBeVisible();
  await expect(climate).toContainText('长沙');
  await expect(climate).toContainText('阴');
  await expect(climate).toContainText('10°C');
  await expect(climate).toContainText('实时');
  await page.waitForFunction(() => ((window as any).islandLight?.uniforms?.cloudCover?.value ?? 0) > .9, null, { timeout: 20000 });

  const summary = await page.evaluate(() => (window as any).exploration.environment.sample());
  const light = await page.evaluate(() => {
    const u = (window as any).islandLight.uniforms;
    const d = (window as any).exploration;
    return {
      cloud: u.cloudCover.value, rain: u.rain.value, snow: u.snow.value, fog: u.fog.value,
      afterglow: u.afterglow.value, dusk: u.dusk.value, dawn: u.dawn.value, night: u.night.value,
      starVisibility: u.starVisibility.value, sunY: u.sun.value.y,
      tide: d.estate.tide?.(),
    };
  });
  expect(summary.phase).toBe('dusk');
  expect(summary.afterglow).toBeGreaterThan(.4);
  expect(summary.tide.source).toBe('live');
  expect(summary.tide.trend).toBe('rising');
  expect(light.cloud).toBeCloseTo(.96, 2);
  expect(light.afterglow).toBeGreaterThan(.4);
  expect(light.dusk).toBeGreaterThan(.5);
  expect(light.afterglow).toBeCloseTo(summary.afterglow, 3);
  expect(light.sunY).toBeLessThan(0);
  expect(light.tide?.source).toBe('live');
  expect(light.tide?.trend).toBe('rising');
  expect(light.tide?.override).toBe(false);
  expect(Math.abs(light.tide.target - summary.tide.gauge)).toBeLessThan(.02);

  const sky = await topSky(page);
  expect(sky.r, 'red sunset sky should outweigh blue').toBeGreaterThan(sky.b);

  await page.locator('#letter').click();
  await expect(page.getByRole('button', { name: '看涨潮' })).toBeVisible();
  await expect(page.locator('#lookout span')).toContainText('三亚');
  await expect(page.locator('#lookout span')).toContainText('实时');
  await page.getByRole('button', { name: '看涨潮' }).click();
  await expect(page.getByRole('button', { name: '看退潮' })).toBeVisible();
  await page.waitForTimeout(1200);
  const preview = await page.evaluate(() => (window as any).exploration.estate.tide());
  expect(preview.mode).toBe('high');
  expect(preview.override).toBe(true);
  expect(preview.target).toBeCloseTo(-.12, 2);
  await page.getByRole('button', { name: '看退潮' }).click();
  await expect(page.getByRole('button', { name: '看涨潮' })).toBeVisible();
  await page.waitForTimeout(1200);
  const low = await page.evaluate(() => (window as any).exploration.estate.tide());
  expect(low.mode).toBe('low');
  expect(low.override).toBe(true);
  expect(low.target).toBeCloseTo(-.73, 2);
  await page.getByRole('button', { name: '结束观景' }).click();
  await expect(page.locator('#location')).toHaveText('落日露台');
  await page.waitForTimeout(1200);
  const restored = await page.evaluate(() => (window as any).exploration.estate.tide());
  expect(restored.override).toBe(false);
  expect(Math.abs(restored.target - summary.tide.gauge)).toBeLessThan(.02);
  expect(errors).toEqual([]);
});

test('clear night sky reveals stars while storm cloud and rain cover them', async ({ page }) => {
  test.setTimeout(300000);
  const errors: string[] = [];
  const clear = page;
  await openEnv(clear, {
    time: '2026-12-31T22:30:00+08:00',
    weatherData: weather(0, 2),
    errors,
  });
  await clear.waitForFunction(() => (window as any).exploration?.environment?.sample?.().source === 'live', null, { timeout: 20000 });
  await clear.waitForFunction(() => (window as any).islandLight?.uniforms?.starVisibility?.value > .9, null, { timeout: 20000 });
  const clearLight = await clear.evaluate(() => {
    const u = (window as any).islandLight.uniforms;
    const summary = (window as any).exploration.environment.sample();
    return { star: u.starVisibility.value, rain: u.rain.value, night: u.night.value, label: summary.weather.label, phase: summary.phase };
  });
  expect(clearLight.label).toBe('晴');
  expect(clearLight.phase).toBe('night');
  expect(clearLight.night).toBeGreaterThan(.9);
  expect(clearLight.star).toBeGreaterThan(.9);
  expect(clearLight.rain).toBe(0);
  const clearSky = await topSky(clear);
  await clear.close();

  const storm = await page.context().newPage();
  const stormErrors: string[] = [];
  await openEnv(storm, {
    time: '2026-12-31T22:30:00+08:00',
    weatherData: weather(95, 100),
    errors: stormErrors,
  });
  await storm.waitForFunction(() => (window as any).exploration?.environment?.sample?.().source === 'live', null, { timeout: 20000 });
  await storm.waitForFunction(() => (window as any).islandLight?.uniforms?.rain?.value > .7, null, { timeout: 20000 });
  const stormLight = await storm.evaluate(() => {
    const u = (window as any).islandLight.uniforms;
    const summary = (window as any).exploration.environment.sample();
    return { star: u.starVisibility.value, rain: u.rain.value, cloud: u.cloudCover.value, label: summary.weather.label };
  });
  expect(stormLight.label).toBe('雷雨');
  expect(stormLight.rain).toBeGreaterThan(.7);
  expect(stormLight.cloud).toBeGreaterThan(.9);
  expect(stormLight.star).toBeLessThan(.2);
  await expect(storm.locator('#climate')).toContainText('雷雨');
  const stormSky = await topSky(storm);
  expect(stormSky.lum, 'overcast and rain should lighten the night sky').toBeGreaterThan(clearSky.lum + 1.5);

  await storm.close();
  expect(errors).toEqual([]);
  expect(stormErrors).toEqual([]);
});

test('offline weather falls back to solar estimation and manual periods still work', async ({ page }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  await openEnv(page, { time: '2026-12-31T12:00:00+08:00', offline: true, errors });
  await page.waitForFunction(() => (window as any).exploration?.environment?.sample?.().updatedAt > 0, null, { timeout: 20000 });
  const climate = page.locator('#climate');
  await expect(climate).toBeVisible();
  await expect(climate).toContainText('离线');
  const summary = await page.evaluate(() => (window as any).exploration.environment.sample());
  expect(summary.source).toBe('offline');
  expect(summary.phase).toBe('day');
  expect(summary.sun.elevation).toBeGreaterThan(30);
  expect(summary.sun.elevation).toBeLessThan(45);
  expect(summary.weather.label).toBe('晴');
  expect(summary.tide.source).toBe('offline');
  expect(summary.tide.gauge).toBeGreaterThanOrEqual(-.73);
  expect(summary.tide.gauge).toBeLessThanOrEqual(-.12);

  await page.locator('#clock').click();
  await page.locator('#times [data-time="4"]').click();
  await expect.poll(() => page.evaluate(() => (window as any).exploration.state.period)).toBe(4);
  expect(await page.evaluate(() => (window as any).islandLight.uniforms.night.value)).toBeGreaterThan(.9);
  expect(await page.evaluate(() => (window as any).islandLight.uniforms.afterglow.value)).toBe(0);
  await page.locator('#clock').click();
  await page.locator('#times [data-time="1"]').click();
  await expect.poll(() => page.evaluate(() => (window as any).exploration.state.period)).toBe(1);
  expect(await page.evaluate(() => (window as any).islandLight.uniforms.night.value)).toBeLessThan(.35);
  await expect(page.locator('#hour')).toContainText('清晨');
  await page.locator('#clock').click();
  await page.locator('#times [data-time="0"]').click();
  await expect.poll(() => page.evaluate(() => (window as any).exploration.state.period)).toBe(0);
  expect(await page.evaluate(() => (window as any).islandLight.uniforms.night.value)).toBeLessThan(.1);
  expect(errors).toEqual([]);
});
