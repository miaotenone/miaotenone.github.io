import { expect, test, type Page } from '@playwright/test';

test.use({
  viewport: { width: 980, height: 578 },
  launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] },
});

async function open(page: Page, query = 'walk') {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/cove.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      const originalMakeCove = makeCove;
      makeCove = (...args) => {
        const cove = originalMakeCove(...args);
        window.islandCove = cove;
        return cove;
      };
    ` });
  });
  await page.route('**/island-drive.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      const drive = driveIsland;
      driveIsland = (...args) => {
        const driver = drive(...args);
        window.exploration = driver;
        return driver;
      };
    ` });
  });
  await page.goto('./island/?' + query);
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  await expect(page.getByRole('button', { name: '摄影', exact: true })).toBeVisible();
  return errors;
}

test('Guilin, bamboo sea and wetland isles stay dry, clear and reachable', async ({ page }) => {
  test.setTimeout(300000);
  const errors = await open(page, 'walk&stop=karst');
  const survey = await page.evaluate(() => {
    const ids = ['karst', 'bamboo', 'wetland'];
    const d = (window as any).exploration;
    const { sin, cos } = Math;
    const coast = (stop: any, x: number, z: number) => {
      const r = Math.hypot((x - stop.x) / stop.w, (z - stop.z) / stop.h);
      return (r - 1) * 17 + .58 * sin(x * .56 + z * .23) + .44 * cos(z * .69 - x * .14);
    };
    const base = d.snapshot();
    const solids = (window as any).islandCove?.solid || [];
    const result = ids.map((id) => {
      const stop = d.outer.islands.find((o: any) => o.id === id);
      const group = (window as any).islandCove?.yard.children.find((c: any) => c.name === stop.label);
      const parts = group?.userData?.parts || {};
      const near = solids.filter(([x, z]: number[]) =>
        Math.abs(x - stop.x) < stop.w + 4 && Math.abs(z - stop.z) < stop.h + 4);
      const badDry: number[][] = [], badRoad: number[][] = [];
      for (const [x, z, r] of near) {
        if (d.outer.road(x, z) - r <= 2.5) badRoad.push([x, z, r]);
        for (let a = 0; a < 12; a++) {
          const ang = a * Math.PI / 6;
          if (coast(stop, x + Math.cos(ang) * r, z + Math.sin(ang) * r) >= -1.07) {
            badDry.push([x, z, r]);
            break;
          }
        }
      }
      let travelled = true;
      try { d.travel(id); } catch { travelled = false; }
      const arrived = d.snapshot();
      const restored = d.restore({ ...base, x: stop.park[0], z: stop.park[1], yaw: stop.park[2],
        form: 'fish', mode: 'follow', view: 0, dx: 0, dy: 0, zoom: 1, level: 0 });
      return {
        id, label: ({ karst: '桂林山水', bamboo: '竹海', wetland: '湿地' } as Record<string, string>)[id],
        stopLabel: stop.label, region: d.outer.region(stop.x, stop.house), indoor: !stop.outdoor,
        hasGroup: !!group, groupName: group?.name, position: group?.position?.toArray(),
        expectedPosition: [stop.x, 0, stop.house], parts,
        solidCount: near.length, badDry, badRoad,
        travelled, arrived: [arrived.x, arrived.z], park: stop.park, restored,
        safeAtPark: coast(stop, stop.park[0], stop.park[1]) < -1.07,
      };
    });
    return result;
  });

  for (const isle of survey) {
    expect(isle.stopLabel, `${isle.id} label`).toBe(isle.label);
    expect(isle.region, `${isle.id} region`).toBe(isle.id);
    expect(isle.hasGroup, `${isle.id} landmark group`).toBe(true);
    expect(isle.groupName, `${isle.id} scene name`).toBe(isle.label);
    expect(isle.position, `${isle.id} landmark origin`).toEqual(isle.expectedPosition);
    expect(isle.solidCount, `${isle.id} collision circles`).toBeGreaterThan(5);
    expect(isle.badDry, `${isle.id} collision circles must stay on dry land`).toEqual([]);
    expect(isle.badRoad, `${isle.id} collision circles must clear the roads`).toEqual([]);
    expect(isle.travelled, `${isle.id} must be a travel destination`).toBe(true);
    expect(isle.arrived[0], `${isle.id} arrival x`).toBeCloseTo(isle.park[0], 3);
    expect(isle.arrived[1], `${isle.id} arrival z`).toBeCloseTo(isle.park[1], 3);
    expect(isle.safeAtPark, `${isle.id} park pose must be on dry land`).toBe(true);
    expect(isle.restored, `${isle.id} park pose must restore`).toBe(true);
  }
  const byId = Object.fromEntries(survey.map((s) => [s.id, s]));
  expect(byId.karst.parts.tallest, 'Guilin karst towers must rise above the roofs').toBeGreaterThan(7);
  expect(byId.karst.parts.rocks, 'Guilin garden needs limestone banks').toBeGreaterThanOrEqual(20);
  expect(byId.karst.parts.water, 'Guilin garden needs its mirror pool').toBeGreaterThanOrEqual(1);
  expect(byId.bamboo.parts.bamboo, 'bamboo sea must be densely planted').toBeGreaterThanOrEqual(24);
  expect(byId.bamboo.parts.structures, 'bamboo sea needs its listening pavilion').toBe(1);
  expect(byId.wetland.parts.reeds, 'wetland needs reed beds').toBeGreaterThanOrEqual(50);
  expect(byId.wetland.parts.water, 'wetland needs both shallow pools').toBe(2);
  expect(errors).toEqual([]);
});
