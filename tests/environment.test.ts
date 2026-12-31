import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function load(globals = {}) {
  const path = 'public/assets/island/environment.js';
  assert.ok(existsSync(path), 'Missing live environment module');
  const source = readFileSync(path, 'utf8');
  return runInNewContext(`${source}\nislandEnvironment`, { AbortController, setTimeout, clearTimeout, ...globals });
}

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, String(value)); },
    removeItem: (key: string) => { map.delete(key); },
  };
}

const hours = Array.from({ length: 24 }, (_, hour) => `2026-12-31T${String(hour).padStart(2, '0')}:00`);
const risingTide = [0.42,0.37,0.35,0.38,0.48,0.62,0.78,0.91,1.0,1.03,0.99,0.9,0.78,0.66,0.57,0.53,0.59,0.72,0.88,1.01,1.08,1.07,0.97,0.81];

function weatherFixture(code = 3, cloud = 96) {
  return {
    current: {
      time: '2026-12-31T17:50', weather_code: code, temperature_2m: 9.5,
      cloud_cover: cloud, wind_speed_10m: 18.4, relative_humidity_2m: 78, is_day: 0,
    },
    daily: { sunrise: ['2026-12-31T07:19'], sunset: ['2026-12-31T17:44'] },
    hourly: {
      time: hours,
      cloud_cover: hours.map((_, i) => (i < 12 ? cloud : Math.max(0, cloud - 4))),
      weather_code: hours.map(() => code),
    },
  };
}

function tideFixture() {
  return {
    hourly: {
      time: hours,
      sea_level_height_msl: risingTide,
    },
  };
}

function jsonResponse(value: unknown, ok = true) {
  return Promise.resolve({ ok, status: ok ? 200 : 503, json: () => Promise.resolve(value) });
}

test('live weather and tide drive an evening afterglow and rising gauge', async () => {
  const islandEnvironment = load();
  const calls: string[] = [];
  const storage = memoryStorage();
  const now = new Date('2026-12-31T17:50:00+08:00');
  const env = islandEnvironment({
    now: () => now, storage,
    fetchImpl: (url: string) => {
      calls.push(url);
      return url.includes('marine-api')
        ? jsonResponse(tideFixture())
        : jsonResponse(weatherFixture());
    },
  });
  const summary = await env.refresh();
  assert.equal(calls.length, 2);
  assert.ok(calls.some((url) => url.includes('latitude=28.23') && url.includes('longitude=112.94')));
  assert.ok(calls.some((url) => url.includes('latitude=18.25') && url.includes('longitude=109.51')));
  assert.equal(summary.source, 'live');
  assert.equal(summary.weather.label, '阴');
  assert.equal(summary.weather.temperature, 9.5);
  assert.equal(summary.weather.humidity, 78);
  assert.equal(summary.cloud, 0.96);
  assert.equal(summary.rain, 0);
  assert.equal(summary.wind, 18.4);
  assert.equal(summary.phase, 'dusk');
  assert.ok(summary.sun.elevation < 0 && summary.sun.elevation > -8, `elevation ${summary.sun.elevation}`);
  assert.ok(summary.sun.azimuth > 230 && summary.sun.azimuth < 262, `azimuth ${summary.sun.azimuth}`);
  assert.ok(summary.dusk > 0.5, `dusk ${summary.dusk}`);
  assert.ok(summary.afterglow > 0.4, `afterglow ${summary.afterglow}`);
  assert.ok(summary.starVisibility < 0.25, `stars under cloud ${summary.starVisibility}`);
  assert.equal(summary.tide.source, 'live');
  assert.equal(summary.tide.trend, 'rising');
  assert.ok(summary.tide.height > 0.8 && summary.tide.height < 0.95, `height ${summary.tide.height}`);
  assert.ok(summary.tide.gauge > -0.73 && summary.tide.gauge < -0.12);
  assert.ok(Number.isFinite(summary.tide.nextHigh) && summary.tide.nextHigh > now.getTime());

  // Ten-minute cache keeps the page from re-requesting the APIs.
  const cached = await env.refresh();
  assert.equal(calls.length, 2);
  assert.equal(cached.source, 'live');
  env.dispose();
});

test('sunset afterglow fades, night is dark, and clear skies reveal stars', async () => {
  const islandEnvironment = load();
  const now = new Date('2026-12-31T12:00:00+08:00');
  const env = islandEnvironment({
    now: () => now, storage: memoryStorage(),
    fetchImpl: (url: string) => url.includes('marine-api')
      ? jsonResponse(tideFixture()) : jsonResponse(weatherFixture(1, 4)),
  });
  await env.refresh();
  const noon = env.sample(new Date('2026-12-31T12:00:00+08:00'));
  assert.equal(noon.phase, 'day');
  assert.ok(noon.sun.elevation > 30 && noon.sun.elevation < 45, `winter noon elevation ${noon.sun.elevation}`);
  assert.ok(noon.night < 0.01);
  assert.equal(noon.afterglow, 0);
  assert.ok(noon.starVisibility > 0.9, `clear sky ${noon.starVisibility}`);

  const glow = env.sample(new Date('2026-12-31T17:54:00+08:00'));
  assert.equal(glow.phase, 'dusk');
  assert.ok(glow.afterglow > 0.5, `just after sunset ${glow.afterglow}`);
  assert.ok(glow.dusk > 0.6);
  assert.ok(glow.rain === 0 && glow.fog === 0 && glow.snow === 0);

  const night = env.sample(new Date('2026-12-31T22:30:00+08:00'));
  assert.equal(night.phase, 'night');
  assert.ok(night.night > 0.9);
  assert.ok(night.starVisibility > 0.9, `clear stars ${night.starVisibility}`);
  const late = env.sample(new Date('2026-12-31T19:30:00+08:00'));
  assert.equal(late.afterglow, 0);
  env.dispose();
});

test('WMO weather codes supply rain, snow and fog when measurements are missing', async () => {
  const islandEnvironment = load();
  const now = new Date('2026-12-31T12:00:00+08:00');
  const sample = async (code: number) => {
    const env = islandEnvironment({
      now: () => now, storage: memoryStorage(), autoRefresh: false,
      fetchImpl: (url: string) => url.includes('marine-api')
        ? jsonResponse(tideFixture()) : jsonResponse(weatherFixture(code, 90)),
    });
    await env.refresh();
    const result = env.sample(now);
    env.dispose();
    return result;
  };
  const storm = await sample(95);
  assert.ok(storm.rain > 0.7, `storm rain ${storm.rain}`);
  assert.equal(storm.weather.label, '雷雨');
  const snow = await sample(71);
  assert.ok(snow.snow > 0.5 && snow.rain === 0, `snow ${snow.snow}`);
  assert.equal(snow.weather.label, '小雪');
  const fog = await sample(45);
  assert.ok(fog.fog > 0.7, `fog ${fog.fog}`);
  assert.equal(fog.weather.label, '雾');
  const drizzle = await sample(51);
  assert.ok(drizzle.rain > 0 && drizzle.rain < 0.6, `drizzle ${drizzle.rain}`);
});

test('the current 15-minute amounts and visibility refine the same WMO conditions', async () => {
  const islandEnvironment = load();
  const fields = new Set<string>();
  const sample = async (code: number, readings: Record<string, number | null>) => {
    const weather = weatherFixture(code);
    Object.assign(weather.current, { interval: 900, rain: 0, showers: 0, snowfall: 0, visibility: 16000 }, readings);
    const env = islandEnvironment({
      now: () => new Date('2026-12-31T17:50:00+08:00'), autoRefresh: false,
      fetchImpl: (url: string) => {
        if (url.includes('marine-api')) return jsonResponse(tideFixture());
        new URL(url).searchParams.get('current')!.split(',').forEach(field => fields.add(field));
        return jsonResponse(weather);
      },
    });
    const result = await env.refresh();
    env.dispose();
    return result;
  };
  const light = await sample(61, { rain: .05 });
  const heavy = await sample(61, { rain: 1.5, showers: .5, wind_direction_10m: 271 });
  assert.equal(heavy.windDirection, 271);
  assert.ok(light.rain > 0 && heavy.rain > light.rain + .3 && heavy.rain <= 1);
  assert.equal(heavy.snow, 0);
  const snow = await sample(71, { snowfall: .65, visibility: 420 });
  assert.ok(snow.snow > (await sample(71, { snowfall: .02 })).snow);
  assert.equal(snow.rain, 0);
  assert.ok(snow.fog > .5 && light.fog === 0);
  assert.equal((await sample(0, {visibility: null})).fog, 0);
  assert.ok((await sample(80, {showers: 2})).rain > .7);
  for (const field of ['rain', 'showers', 'snowfall', 'visibility', 'wind_direction_10m']) assert.ok(fields.has(field), field);
});

test('a marine-only cache does not prevent a second page recovering live weather', async () => {
  const islandEnvironment = load();
  const storage = memoryStorage();
  const now = () => new Date('2026-12-31T17:50:00+08:00');
  const first = islandEnvironment({
    now, storage, autoRefresh: false,
    fetchImpl: (url: string) => url.includes('marine-api') ? jsonResponse(tideFixture()) : jsonResponse({}, false),
  });
  assert.equal((await first.refresh()).source, 'offline');
  first.dispose();
  const calls: string[] = [];
  const second = islandEnvironment({
    now, storage, autoRefresh: false,
    fetchImpl: (url: string) => { calls.push(url); return jsonResponse(weatherFixture(63)); },
  });
  const recovered = await second.refresh();
  assert.equal(recovered.source, 'live');
  assert.ok(recovered.rain > 0);
  assert.equal(recovered.tide.source, 'live');
  assert.equal(calls.length, 1);
  second.dispose();
});

test('simultaneous refresh callers both receive the completed live observation', async () => {
  const env = load()({
    now: () => new Date('2026-12-31T17:50:00+08:00'), autoRefresh: false,
    fetchImpl: (url: string) => url.includes('marine-api') ? jsonResponse(tideFixture()) : jsonResponse(weatherFixture()),
  });
  const results = await Promise.all([env.refresh(), env.refresh()]);
  assert.deepEqual(results.map(s => s.source), ['live', 'live']);
  env.dispose();
});

test('reopening a nine-minute-old reading schedules the next refresh in one minute', async () => {
  const storage = memoryStorage();
  const at = Date.parse('2026-12-31T17:50:00+08:00');
  storage.setItem('dirj-environment:v1', JSON.stringify({ at, weather: weatherFixture(), marine: tideFixture() }));
  let delay = 0;
  const env = load({ setTimeout: (_: unknown, ms: number) => { delay = ms; return 1; } })({
    storage, now: () => new Date(at + 9 * 60000),
  });
  assert.equal((await env.refresh()).source, 'live');
  assert.equal(delay, 60000);
  env.dispose();
});

test('a blocked sessionStorage getter does not disable live conditions', async () => {
  const source = readFileSync('public/assets/island/environment.js', 'utf8');
  const create = runInNewContext(`Object.defineProperty(globalThis, 'sessionStorage', {get(){throw Error('access denied')}});\n${source}\nislandEnvironment`,
    { AbortController, setTimeout, clearTimeout });
  const instance = create({
    now: () => new Date('2026-12-31T17:50:00+08:00'), autoRefresh: false,
    fetchImpl: (url: string) => url.includes('marine-api') ? jsonResponse(tideFixture()) : jsonResponse(weatherFixture()),
  });
  assert.equal((await instance.refresh()).source, 'live');
  instance.dispose();
});

test('missing measurements stay null instead of becoming zero degrees', async () => {
  const islandEnvironment = load();
  const now = new Date('2026-12-31T12:00:00+08:00');
  const weather = weatherFixture();
  (weather.current as Record<string, unknown>).temperature_2m = null;
  (weather.current as Record<string, unknown>).relative_humidity_2m = '';
  const env = islandEnvironment({
    now: () => now, storage: memoryStorage(), autoRefresh: false,
    fetchImpl: (url: string) => url.includes('marine-api')
      ? jsonResponse(tideFixture()) : jsonResponse(weather),
  });
  const summary = await env.refresh();
  assert.equal(summary.source, 'live');
  assert.equal(summary.weather.temperature, null);
  assert.equal(summary.weather.humidity, null);
  env.dispose();
});

test('a failed refresh drops stale live data and falls back offline', async () => {
  const islandEnvironment = load();
  const storage = memoryStorage();
  let now = new Date('2026-12-31T17:50:00+08:00'), offline = false;
  const env = islandEnvironment({
    now: () => now, storage, autoRefresh: false,
    fetchImpl: (url: string) => offline
      ? Promise.reject(new Error('offline'))
      : url.includes('marine-api') ? jsonResponse(tideFixture()) : jsonResponse(weatherFixture()),
  });
  assert.equal((await env.refresh()).source, 'live');
  now = new Date('2026-12-31T18:05:00+08:00');
  offline = true;
  const failed = await env.refresh();
  assert.equal(failed.source, 'offline');
  assert.equal(failed.weather.temperature, null);
  assert.equal(failed.tide.source, 'offline');
  assert.equal(storage.getItem('dirj-environment:v1'), null);
  env.dispose();
});

test('marine data outside the requested window cannot claim to be live', async () => {
  const islandEnvironment = load();
  const now = new Date('2027-01-01T12:00:00+08:00');
  const env = islandEnvironment({
    now: () => now, storage: memoryStorage(), autoRefresh: false,
    fetchImpl: (url: string) => url.includes('marine-api')
      ? jsonResponse(tideFixture()) : jsonResponse(weatherFixture()),
  });
  const summary = await env.refresh();
  assert.equal(summary.source, 'live');
  assert.equal(summary.tide.source, 'offline');
  assert.ok(summary.tide.gauge >= -0.73 && summary.tide.gauge <= -0.12);
  env.dispose();
});

test('a fresh session cache hydrates weather and tide without another request', async () => {
  const islandEnvironment = load();
  const storage = memoryStorage();
  const now = new Date('2026-12-31T17:50:00+08:00');
  const first = islandEnvironment({
    now: () => now, storage, autoRefresh: false,
    fetchImpl: (url: string) => url.includes('marine-api')
      ? jsonResponse(tideFixture()) : jsonResponse(weatherFixture()),
  });
  await first.refresh();
  first.dispose();
  let calls = 0;
  const second = islandEnvironment({
    now: () => now, storage, autoRefresh: false,
    fetchImpl: () => { calls++; return Promise.reject(new Error('cache should win')); },
  });
  const cached = await second.refresh();
  assert.equal(calls, 0);
  assert.equal(cached.source, 'live');
  assert.equal(cached.weather.label, '阴');
  assert.equal(cached.tide.source, 'live');
  second.dispose();
});

test('offline fallback still gives deterministic solar time and tide without throwing', async () => {
  const islandEnvironment = load();
  let changed = 0;
  const now = new Date('2026-06-21T12:00:00+08:00');
  const env = islandEnvironment({
    now: () => now, storage: memoryStorage(), autoRefresh: false,
    fetchImpl: () => Promise.reject(new Error('offline')),
  });
  env.subscribe(() => { changed++; });
  const summary = await env.refresh();
  assert.equal(summary.source, 'offline');
  assert.equal(summary.weather.label, '晴');
  assert.equal(summary.weather.temperature, null);
  assert.equal(summary.phase, 'day');
  assert.ok(summary.sun.elevation > 80, `summer solstice noon ${summary.sun.elevation}`);
  assert.ok(summary.sun.sunrise && summary.sun.sunset);
  assert.ok(summary.tide.source === 'offline');
  assert.ok(summary.tide.gauge >= -0.73 && summary.tide.gauge <= -0.12);
  assert.ok(Number.isFinite(summary.tide.height));
  assert.ok(['rising', 'falling'].includes(summary.tide.trend));
  assert.ok(changed >= 1);

  const again = env.sample(now);
  assert.deepEqual(again.tide, summary.tide);
  assert.equal(again.sun.elevation, summary.sun.elevation);

  // A stale or corrupt cache must not break the fallback.
  const bad = memoryStorage();
  bad.setItem('dirj-environment:v1', '{not json');
  const broken = islandEnvironment({
    now: () => now, storage: bad, autoRefresh: false,
    fetchImpl: () => jsonResponse({}, false),
  });
  const fallback = await broken.refresh();
  assert.equal(fallback.source, 'offline');
  assert.ok(fallback.sun.sunrise && fallback.sun.sunset);
  env.dispose();
  broken.dispose();
});

test('dawn and sunrise fall on the eastern horizon', async () => {
  const islandEnvironment = load();
  const now = new Date('2026-12-31T07:00:00+08:00');
  const env = islandEnvironment({
    now: () => now, storage: memoryStorage(), autoRefresh: false,
    fetchImpl: () => Promise.reject(new Error('offline')),
  });
  await env.refresh();
  const dawn = env.sample(now);
  assert.equal(dawn.phase, 'dawn');
  assert.ok(dawn.dawn > 0.4, `dawn ${dawn.dawn}`);
  assert.ok(dawn.sun.azimuth > 95 && dawn.sun.azimuth < 140, `azimuth ${dawn.sun.azimuth}`);
  assert.ok(dawn.sun.azimuth !== dawn.sun.azimuth + 1);
  env.dispose();
});


test('disposing the environment aborts requests in flight and stops notifying', async () => {
  const islandEnvironment = load();
  let aborted = false, signals = 0, changed = 0;
  const env = islandEnvironment({
    now: () => new Date('2026-12-31T17:50:00+08:00'), storage: memoryStorage(), autoRefresh: false,
    fetchImpl: (_url: string, options: { signal: AbortSignal }) => {
      signals++;
      return new Promise((_resolve, reject) => {
        options.signal.addEventListener('abort', () => {
          aborted = true;
          reject(new Error('aborted'));
        }, { once: true });
      });
    },
  });
  env.subscribe(() => { changed++; });
  const pending = env.refresh();
  await Promise.resolve();
  env.dispose();
  assert.equal(signals, 2);
  await pending;
  assert.equal(aborted, true);
  assert.equal(changed, 0);
  const offline = await env.refresh();
  assert.equal(offline.source, 'offline');
});

test('disposing during a scheduled refresh keeps the last live reading cached', async () => {
  const islandEnvironment = load();
  const storage = memoryStorage();
  let now = new Date('2026-12-31T17:50:00+08:00');
  let pending = false;
  const env = islandEnvironment({
    now: () => now, storage, autoRefresh: false,
    fetchImpl: (url: string, options: { signal: AbortSignal }) => {
      if (!pending) return url.includes('marine-api') ? jsonResponse(tideFixture()) : jsonResponse(weatherFixture());
      return new Promise((_resolve, reject) => options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }));
    },
  });
  await env.refresh();
  assert.equal(env.source, 'live');
  now = new Date('2026-12-31T18:05:00+08:00');
  pending = true;
  const refresh = env.refresh();
  env.dispose();
  await refresh;
  assert.equal(env.source, 'live');
  assert.ok(storage.getItem('dirj-environment:v1'));
});
