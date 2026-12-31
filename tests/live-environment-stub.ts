import type { Page } from '@playwright/test';

// Keep existing specs deterministic and hermetic while the island still
// requests the real Open-Meteo endpoints in production.
export async function stubLiveEnvironment(page: Page) {
  const now = new Date();
  const beijing = new Date(now.getTime() + 8 * 3600000);
  const base = Date.UTC(beijing.getUTCFullYear(), beijing.getUTCMonth(), beijing.getUTCDate()) - 8 * 3600000;
  const times = Array.from({ length: 72 }, (_, index) => {
    const offset = index - 24;
    return new Date(base + offset * 3600000 + 8 * 3600000).toISOString().slice(0, 16);
  });
  const levels = times.map((_, index) => 0.55 + 0.4 * Math.sin(((index - 5) / 12.42) * 2 * Math.PI));
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({
    json: {
      current: {
        weather_code: 0, cloud_cover: 0, temperature_2m: 18,
        wind_speed_10m: 3.6, relative_humidity_2m: 58,
      },
    },
  }));
  await page.route('https://marine-api.open-meteo.com/**', (route) => route.fulfill({
    json: { hourly: { time: times, sea_level_height_msl: levels } },
  }));
}
