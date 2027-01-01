import { expect, test, type Page } from '@playwright/test';
import { publishedPost } from './content';
import { stubLiveEnvironment } from './live-environment-stub';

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
  await stubLiveEnvironment(page);
  await page.route('**/island-drive.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      const drive = driveIsland;
      driveIsland = (...args) => {
        const light = printLight;
        let eye, scene;
        printLight = (...opts) => { scene = opts[1]; eye = opts[2]; return light(...opts); };
        const driver = drive(...args);
        window.exploration = driver;
        window.islandScene = scene;
        window.walker = args[3].root;
        window.lens = eye;
        window.screenPosition = name => scene.getObjectByName(name).getWorldPosition(new THREE.Vector3()).project(eye).toArray();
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

test('the bedroom turntable spins with the radio and parks the needle when paused', async ({ page }) => {
  const errors = await open(page, 'walk&stop=loft');
  const mechanism = () => page.evaluate(() => {
    const scene = (window as any).islandScene;
    return [scene.getObjectByName('黑胶唱片')?.rotation.y, scene.getObjectByName('唱臂')?.rotation.y];
  });
  const [still, rest] = await mechanism();
  await page.locator('#play').click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', false);
  await expect.poll(async () => (await mechanism())[0]).not.toEqual(still);
  await expect.poll(async () => Math.abs((await mechanism())[1]-rest)).toBeGreaterThan(.4);
  await page.locator('#play').click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', true);
  await expect.poll(async () => (await mechanism())[1]).toBeCloseTo(rest, 2);
  const [paused] = await mechanism();
  await frames(page);
  expect((await mechanism())[0]).toBeCloseTo(paused, 2);
  expect(errors).toEqual([]);
});

test('the easel shows the sealed print, including after a return to the studio', async ({ page }) => {
  const errors = await open(page, 'walk&stop=work');
  const displayed = () => page.evaluate(() => {
    const studio = (window as any).islandScene.getObjectByName('大鱼之家');
    const print = localStorage.getItem('dirj-posthouse:last-print');
    let found = false;
    studio.traverseVisible((mesh: any) => {
      const image = mesh.material?.map?.image;
      if (print && image?.src === print && image.naturalWidth === 1200) found = true;
    });
    return found;
  });
  await page.keyboard.press('e');
  await page.locator('.life-sheet canvas').click();
  await page.locator('.life-actions .main').click();
  await page.keyboard.press('Escape');
  await expect.poll(displayed, {timeout: 10000}).toBe(true);
  await page.reload();
  await expect(page.locator('#letter')).toContainText('展开画纸', { timeout: 90000 });
  await expect.poll(displayed, {timeout: 10000}).toBe(true);
  expect(errors).toEqual([]);
});

test('courtyard finishes load relief and roughness at the tea table, paths, walls and upholstery', async ({ page }) => {
  const errors = await open(page, 'walk&stop=cafe');
  const surfaces = () => page.evaluate(() => {
    const root = (window as any).islandScene.getObjectByName('大鱼之家');
    const ready = new Set<string>();
    root.traverseVisible((mesh: any) => {
      const m = mesh.material;
      if (mesh.isInstancedMesh && m.isMeshStandardMaterial && m.normalMap?.image?.width >= 512 &&
          m.roughnessMap?.image?.width >= 512 && m.map?.image?.width >= 512) ready.add(m.name);
    });
    return [...ready].sort();
  });
  await expect.poll(surfaces, { timeout: 15000 }).toEqual(expect.arrayContaining(['胡桃木','青石','灰泥','麻布']));
  expect(errors).toEqual([]);
});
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

test('an explicit dawn and lens override a tab save, while Back keeps the last framing', async ({ page }) => {
  test.setTimeout(180000 * renderBudget);
  const errors = await open(page, 'walk&room=library');
  await page.evaluate(() => (window as any).exploration.day(2));
  await page.locator('#docs').dispatchEvent('click');
  await expect(page).toHaveURL(/docs\/$/);
  await page.goto('./island/?walk&time=dawn&variant=A');
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  const pose = () => page.evaluate(() => (window as any).exploration.snapshot());
  expect(await pose()).toMatchObject({x: -670, period: 1, view: 0});
  await page.evaluate(() => {
    const d = (window as any).exploration;
    d.view(2); d.day(4);
  });
  await page.keyboard.press('b');
  await page.locator('a.island').waitFor({state: 'attached'});
  await page.goBack();
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  expect(await pose()).toMatchObject({period: 4, view: 2});
  expect(errors).toEqual([]);
});

test('the static monument stays grounded at human scale with and without its detailed mesh', async ({page}) => {
  test.setTimeout(240000 * renderBudget);
  const measure = () => page.evaluate(() => {
    const {THREE, islandScene:scene} = window as any;
    const stone = scene.getObjectByName('青年毛泽东艺术雕塑');
    const base = scene.getObjectByName('橘子洲头 · 基座');
    const tablet = scene.getObjectByName('橘子洲头 · 题字');
    const eye = new THREE.Vector3(161,1.58,-607);
    const line = new THREE.Raycaster(eye,tablet.getWorldPosition(new THREE.Vector3()).sub(eye).normalize());
    const box = new THREE.Box3().setFromObject(stone,true);
    const bottom = box.min.y;
    if (base) box.expandByObject(base,true);
    return {top:box.max.y, extentX:box.max.x-box.min.x, extentZ:box.max.z-box.min.z,
      grounded:!!base && bottom<=new THREE.Box3().setFromObject(base).max.y && box.min.y<=0,
      readable:line.intersectObjects([tablet,base,stone],false)[0]?.object===tablet,
      pose:stone.matrixWorld.toArray(), scale:stone.scale.toArray(), visible:stone.visible && base?.visible};
  });
  const errors = await open(page,'walk&stop=orange');
  await page.waitForFunction(() => (window as any).islandScene.getObjectByName('青年毛泽东艺术雕塑').material.map != null);
  const detailed = await measure();
  expect(detailed.top).toBeCloseTo(32,0);
  expect(detailed.extentX).toBeCloseTo(83,0);
  expect(detailed.extentZ).toBeCloseTo(41,0);
  expect(detailed.grounded && detailed.visible).toBe(true);
  expect(detailed.readable).toBe(true);
  expect(detailed.scale[0]).toBeCloseTo(detailed.scale[1]);
  expect(detailed.scale[1]).toBeCloseTo(detailed.scale[2]);
  const poses = await page.evaluate(() => {
    const d = (window as any).exploration, original = d.snapshot();
    const inside = {x:145,z:-645,yaw:0};
    const drive = {x:173,z:-565,yaw:1.57};
    return [d.restore({...original,...inside}),d.restore({...original,van:inside}),
      d.restore(original),d.restore({...original,...drive,van:drive,form:'car'})];
  });
  expect(poses).toEqual([false,false,true,true]);
  // A malformed download exercises the real loader's fallback without a network error.
  await page.route('**/orange-isle.glb', route => route.fulfill({body:'{}'}));
  await page.reload();
  await expect(page.locator('#location')).toHaveText('橘子洲头',{timeout:90000});
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/);
  await frames(page);
  const fallback = await measure();
  expect(fallback.pose).toEqual(detailed.pose);
  expect(fallback.top).toBeCloseTo(32,0);
  expect(fallback.visible && fallback.grounded).toBe(true);
  expect(fallback.readable).toBe(true);
  expect(errors).toEqual([]);
});

test('a swimmer resumes in the open sea and can return to a dry bank', async ({page}) => {
  const errors = await open(page, 'walk&stop=beach');
  await page.keyboard.down('w');
  try { await expect(page.locator('body')).toHaveAttribute('data-form','orca',{timeout:100000}); }
  finally { await page.keyboard.up('w'); }
  const result = await page.evaluate(() => {
    const d = (window as any).exploration;
    const saved = d.snapshot();
    d.travel('home');
    const accepted = d.restore(saved);
    const atSea = d.snapshot();
    d.ride();
    return {accepted, atSea, bank:saved.bank, ashore:d.snapshot()};
  });
  expect(result.accepted).toBe(true);
  expect(result.atSea.form).toBe('orca');
  expect(result.ashore).toMatchObject({x:result.bank.x,z:result.bank.z,form:'fish'});
  expect(errors).toEqual([]);
});

test('Orange Isle at eye height frames the crown and tablet until the visitor turns', async ({ page }) => {
  test.setTimeout(240000 * renderBudget);
  await page.setViewportSize({width:980,height:578});
  const errors = await open(page,'walk&time=dawn&stop=orange');
  await page.waitForFunction(() => (window as any).islandScene.getObjectByName('青年毛泽东艺术雕塑').material.map != null);
  const checkFrame = async () => {
    await frames(page);
    const points = await page.evaluate(() => {
      const {THREE:T, islandScene:scene, lens} = window as any;
      const stone = scene.getObjectByName('青年毛泽东艺术雕塑');
      const tablet = scene.getObjectByName('橘子洲头 · 题字');
      // The crown and brows on the real mesh, then the two ends of the sign.
      const samples = [[-.78,8.05,.20],[-.66,6.19,1.52],[.68,6.19,1.50]].map(p => stone.localToWorld(new T.Vector3(...p)));
      const visible: any[] = [];
      scene.traverseVisible((o: any) => { if (o.isMesh) visible.push(o); });
      for (const x of [-4.6,4.6]) samples.push(tablet.localToWorld(new T.Vector3(x,.5,0)));
      return samples.map((v,i) => {
        const xy = v.clone().project(lens).toArray();
        const at = document.elementFromPoint((1+xy[0])*innerWidth/2,(1-xy[1])*innerHeight/2);
        const line = new T.Raycaster(lens.position,v.clone().sub(lens.position).normalize());
        return {xy, depth:-v.applyMatrix4(lens.matrixWorldInverse).z, far:scene.fog.far,
          canvas:at?.id || at?.outerHTML.slice(0,100), unobstructed:i<3 || line.intersectObjects(visible,false)[0]?.object===tablet};
      });
    });
    for (const {xy:[x,y],depth,far,canvas,unobstructed} of points) {
      expect(depth).toBeGreaterThan(0);
      expect(depth).toBeLessThan(far-14);
      expect(Math.abs(x)).toBeLessThan(.90);
      expect(y).toBeGreaterThan(-.70);
      expect(y).toBeLessThan(.76);
      expect(canvas, `projection ${x}, ${y} at ${JSON.stringify(page.viewportSize())}`).toBe('sea');
      expect(unobstructed).toBe(true);
    }
  };
  await checkFrame();
  await page.keyboard.press('i');
  await checkFrame();
  const first = await snapshot(page);
  expect(first.eye).toEqual([161,1.58,-607]);
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(() => (window as any).exploration.day(4));
  await checkFrame();
  await page.keyboard.press('i');
  await checkFrame();
  await page.setViewportSize({width:844,height:390});
  await checkFrame();
  await page.setViewportSize({width:320,height:568});
  await checkFrame();
  await page.keyboard.press('i');
  await checkFrame();
  await page.setViewportSize({width:390,height:844});
  await page.keyboard.press('m');
  const position = (selector: string) => page.locator(selector).evaluate(el => [(el as HTMLElement).style.left,(el as HTMLElement).style.top]);
  expect(await position('[data-stop="orange"]')).toEqual(await position('.estate-chart .you'));
  await page.locator('[data-place="orange"]').click();
  await page.locator('[data-travel]').click();
  await checkFrame();
  expect((await snapshot(page)).rotation).toEqual(first.rotation);
  await page.mouse.move(190,370);
  await page.mouse.down();
  await page.mouse.move(262,411);
  await page.mouse.up();
  await frames(page);
  const turned = await snapshot(page);
  expect(turned.rotation).not.toEqual(first.rotation);
  await page.keyboard.press('p');
  await page.keyboard.press('Escape');
  await frames(page);
  expect(await snapshot(page)).toEqual(turned);
  expect(await page.evaluate(() => {
    const d = (window as any).exploration, saved = d.snapshot();
    d.travel('orange');
    return d.restore(saved);
  })).toBe(true);
  await frames(page);
  expect(await snapshot(page)).toEqual(turned);
  await page.keyboard.down('d');
  await page.waitForFunction(() => (window as any).exploration.state.x>162);
  await page.keyboard.up('d');
  await frames(page);
  expect((await snapshot(page)).rotation).toEqual(turned.rotation);
  expect(errors).toEqual([]);
});

test('Orange Isle keeps its arrival pitch and manual elevation across lens changes and returns', async ({ page }) => {
  test.setTimeout(240000 * renderBudget);
  await page.setViewportSize({width:980,height:578});
  const errors = await open(page,'walk&time=dawn&stop=orange');
  await page.waitForFunction(() => (window as any).islandScene.getObjectByName('青年毛泽东艺术雕塑').material.map != null);
  const pose = () => page.evaluate(() => {
    const d = (window as any).exploration, euler = new (window as any).THREE.Euler()
      .setFromQuaternion((window as any).lens.quaternion,'YXZ');
    return {...d.snapshot(), cameraYaw: euler.y, cameraPitch: euler.x};
  });
  const checkFrame = async () => {
    await frames(page);
    const points = await page.evaluate(() => {
      const {THREE:T, islandScene:scene, lens, screenPosition} = window as any;
      const stone = scene.getObjectByName('青年毛泽东艺术雕塑');
      const tablet = scene.getObjectByName('橘子洲头 · 题字');
      const samples = [[-.78,8.05,.20],[-.66,6.19,1.52],[.68,6.19,1.50]].map(p => stone.localToWorld(new T.Vector3(...p)));
      for (const x of [-4.6,4.6]) samples.push(tablet.localToWorld(new T.Vector3(x,.5,0)));
      return samples.map(v => v.clone().project(lens).toArray());
    });
    for (const [x,y] of points) {
      expect(Math.abs(x)).toBeLessThan(.90);
      expect(y).toBeGreaterThan(-.70);
      expect(y).toBeLessThan(.76);
    }
  };
  const arrived = await pose();
  expect(arrived).toMatchObject({view: 0, mode: 'follow'});
  expect(arrived.firstPitch).toBeCloseTo(.31, 5);
  await page.keyboard.press('i');
  await frames(page);
  expect(await pose()).toMatchObject({view: 0, mode: 'first'});
  expect((await pose()).cameraPitch).toBeCloseTo(.31, 4);
  await checkFrame();
  // Cycle through the other lenses and back before entering first person again.
  await page.keyboard.press('v');
  await page.keyboard.press('i');
  await page.keyboard.press('i');
  await frames(page);
  expect(await pose()).toMatchObject({view: 1, mode: 'first', firstPitch: .31});
  await page.keyboard.press('ArrowLeft');
  await frames(page);
  expect(await pose()).toMatchObject({view: 0, mode: 'first', firstPitch: .31});
  expect((await pose()).cameraPitch).toBeCloseTo(.31, 4);
  await checkFrame();
  // A purely vertical drag changes elevation and must survive repeated lens toggles.
  await page.mouse.move(490,300);
  await page.mouse.down();
  await page.mouse.move(490,200);
  await page.mouse.up();
  await frames(page);
  const dragged = await pose();
  expect(dragged.firstPitch).toBeCloseTo(.71, 4);
  expect(dragged.cameraPitch).toBeCloseTo(.71, 4);
  for (const key of ['i','i','v','ArrowLeft','i','i']) await page.keyboard.press(key);
  await frames(page);
  expect(await pose()).toMatchObject({view: 0, mode: 'first'});
  expect((await pose()).firstPitch).toBeCloseTo(.71, 4);
  expect((await pose()).cameraPitch).toBeCloseTo(.71, 4);
  // Leaving through the full list and returning keeps the exact manual view.
  const before = await pose();
  await page.keyboard.press('b');
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, {timeout: 90000});
  await frames(page);
  const restored = await pose();
  expect(restored).toMatchObject({view: before.view, mode: before.mode, firstPitch: before.firstPitch});
  expect(restored.cameraYaw).toBeCloseTo(before.cameraYaw, 5);
  expect(restored.cameraPitch).toBeCloseTo(before.cameraPitch, 5);
  // Reaching the landing again restores its opening composition, not the old pitch.
  await page.evaluate(() => {
    const d = (window as any).exploration;
    d.travel('home');
    d.travel('orange');
  });
  await frames(page);
  expect(await pose()).toMatchObject({view: 0, firstPitch: .31});
  // A north tour disembark gets a fresh level first-person view, not Orange Isle's pitch.
  await page.evaluate(() => {
    const d = (window as any).exploration;
    d.setMode('follow');
    d.travel('tour');
  });
  expect((await pose()).firstPitch).toBeCloseTo(0, 5);
  await page.keyboard.press('c');
  await expect(page.locator('body')).toHaveAttribute('data-form','fish');
  await page.keyboard.press('i');
  // Let the vehicle-to-walker door transition hand over to the first-person lens.
  await expect.poll(async () => (await snapshot(page)).visible, {timeout: 120000}).toBe(false);
  await frames(page);
  const north = await pose();
  expect(north.mode).toBe('first');
  expect(north.firstPitch).toBeCloseTo(0, 5);
  expect(north.cameraPitch).toBeCloseTo(0, 4);
  expect(errors).toEqual([]);
});

test('legacy version 2 manual Orange Isle headings keep their saved view on restore', async ({ page }) => {
  const errors = await open(page,'walk&stop=orange');
  const result = await page.evaluate(async () => {
    const d = (window as any).exploration, T = (window as any).THREE;
    const base = {...d.snapshot(), x:130, z:-85};
    const yaw = () => new T.Euler().setFromQuaternion((window as any).lens.quaternion,'YXZ').y;
    const settle = () => new Promise<void>(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const heading = async (saved: any) => {
      d.travel('home');
      const accepted = d.restore({...base, ...saved});
      await settle();
      return {accepted, dx: d.snapshot().dx, cameraYaw: yaw()};
    };
    return {
      legacy: await heading({version: 2, view: 0, mode: 'first', dx: -.882}),
      legacyFollow: await heading({version: 2, view: 1, mode: 'follow', trackYaw: -.649, dx: 0}),
      current: await heading({version: 3, view: 0, mode: 'first', dx: -.882}),
    };
  });
  // Before the new headland the stop's village easing shifted an old save by .26.
  expect(result.legacy.accepted).toBe(true);
  expect(result.legacy.cameraYaw).toBeCloseTo(-.649, 5);
  expect(result.legacy.dx).toBeCloseTo(-1.142, 5);
  expect(result.legacyFollow).toMatchObject({accepted: true, dx: 0});
  expect(result.legacyFollow.cameraYaw).toBeCloseTo(-.649, 5);
  expect(result.current).toMatchObject({accepted: true, dx: -.882});
  expect(result.current.cameraYaw).toBeCloseTo(-.389, 5);
  expect(errors).toEqual([]);
});

for (const id of ['beach', 'orange']) {
  test(`variant A keeps the ${id} postcard composition`, async ({ page }) => {
    const errors = await open(page, `walk&stop=${id}&variant=A`);
    const {entry, postcard} = await page.evaluate(id => {
      const d = (window as any).exploration;
      const framing = () => {
        const {view, dx, dy, zoom} = d.snapshot();
        return {view, dx, dy, zoom};
      };
      const entry = framing();
      d.travel(id);
      return {entry, postcard: framing()};
    }, id);
    expect(entry).toEqual(postcard);
    expect(Math.abs(entry.dx)).toBeGreaterThan(.01);
    expect(errors).toEqual([]);
  });
}

test('a malformed return snapshot and blocked storage leave navigation usable', async ({ page, baseURL }) => {
  const key = 'dirj-exploration:' + new URL(baseURL!).pathname;
  await page.addInitScript(key => sessionStorage.setItem(key, '{'), key);
  const errors = await open(page, '');
  expect(await snapshot(page)).toMatchObject({ form: 'fish', view: 1 });
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBeNull();
  await page.evaluate(() => Object.defineProperty(window, 'sessionStorage', {
    get() { throw new DOMException('Blocked', 'SecurityError'); },
  }));
  await page.keyboard.press('b');
  await expect(page).toHaveURL(baseURL!);
  expect(errors).toEqual([]);
});

test('resume rejects stranded vehicles, impossible terrain and unsafe return points before moving', async ({ page }) => {
  const errors = await open(page);
  const results = await page.evaluate(() => {
    const driver = (window as any).exploration;
    const start = driver.snapshot();
    const stranded = {x: 1000, z: 500, yaw: 0};
    const water = {x: 900, z: 0, yaw: 0};
    const invalid = [
      {...stranded, form: 'car', van: stranded}, {x: 0,z: 0, form: 'orca'}, water,
      {van: stranded}, {bank: water}, {bank: {x:145,z:-645,yaw:0}},
      {form:'boat', x:0, z:0}, {form:'bike',x:0,z:0}, {form:'bike',level:4.2},
      {x:100,z:0,level:1200}, {x:Infinity}, {mode:'photo'}, {version:0},
    ];
    const accepted = invalid.filter(p => driver.restore({...start, ...p}));
    return {accepted, unchanged: JSON.stringify(driver.snapshot()) === JSON.stringify(start),
      legacy: driver.restore({...start, version: 1, level: undefined}),
      swim: driver.restore({...start, ...water, form: 'orca'})};
  });
  expect(results).toEqual({accepted: [], unchanged: true, legacy: true, swim: true});
  expect(errors).toEqual([]);
});

test('a rejected landing leaves the current lens, gate and parked car intact', async ({ page }) => {
  const errors = await open(page, 'walk&stop=orange');
  expect(await page.evaluate(() => {
    const d = (window as any).exploration;
    const old = JSON.stringify(d.snapshot());
    try { d.travel('unknown'); } catch { return JSON.stringify(d.snapshot()) === old; }
    return false;
  })).toBe(true);
  expect(errors).toEqual([]);
});

test('car boarding, cancellation and a parked return work from the south drive', async ({page}) => {
  const errors = await open(page);
  const result = await page.evaluate(() => {
    const d = (window as any).exploration;
    const ok = d.restore({...d.snapshot(),x:-670,z:48,level:0});
    const before = d.snapshot();
    d.ride();
    const inCar = d.snapshot();
    d.ride();
    const back = d.snapshot();
    d.travel('former');
    return {ok,before,inCar,back,returned:d.restore(inCar)};
  });
  expect(result.ok).toBe(true);
  expect(result.inCar.form).toBe('car');
  expect(result.back).toMatchObject({form:'fish',x:result.before.x,z:result.before.z});
  expect(result.returned).toBe(true);
  expect(errors).toEqual([]);
});

test('the hillside supports the walker, the first-person lens and a return to the same height', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => {
    const d = (window as any).exploration;
    Object.assign(d.state, {x: 48, z: -268});
    d.setMode('first');
  });
  await frames(page);
  const top = await snapshot(page);
  expect(top.eye[1]).toBeGreaterThan(50);
  expect(await page.evaluate(() => {
    const d = (window as any).exploration;
    const save = d.snapshot();
    d.travel('home');
    return d.restore(save);
  })).toBe(true);
  await frames(page);
  expect(await snapshot(page)).toEqual(top);
  expect(errors).toEqual([]);
});

async function meanColor(page: Page, x: number, y: number, width: number, height: number) {
  const patch = await page.screenshot({ clip: { x, y, width, height } });
  return page.evaluate(async data => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    const { width, height } = image;
    const ctx = new OffscreenCanvas(width, height).getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    const rgb = [0, 0, 0];
    for (let i = 0; i < pixels.length; i += 4) {
      rgb[0] += pixels[i]; rgb[1] += pixels[i+1]; rgb[2] += pixels[i+2];
    }
    return rgb.map(total => total / (width * height));
  }, patch.toString('base64'));
}

test('the window-lit study and the gate remain legible in first person at night', async ({page}) => {
  const errors = await open(page);
  for (const place of ['home','hearth','cafe','library']) {
    await page.evaluate(place => {
      const d = (window as any).exploration;
      d.travel(place); d.day(4); d.setMode('first');
    },place);
    await frames(page);
    const [red,green,blue] = await meanColor(page,140,115,280,160);
    expect(green,place).toBeGreaterThan(26);
    expect(red,place).toBeGreaterThan(blue);
  }
  expect(errors).toEqual([]);
});

test('leaving an unfinished note to visit Xiaoju saves it and lets the close-up animate', async ({ page }) => {
  const errors = await open(page, 'walk&stop=hearth');
  await page.keyboard.press('e');
  await page.locator('[data-study=note]').click();
  await page.locator('#lineNote').fill('窗边的小橘睡着了。');
  // The desk is still reachable with the note open and focus on 收笔.
  await page.keyboard.press('Tab');
  await page.keyboard.press('e');
  await page.getByRole('button', { name: '陪小橘' }).click();
  const clock = () => page.evaluate(() => (window as any).exploration.state.t);
  const start = await clock();
  await page.getByRole('button', { name: '摸摸头' }).click();
  await frames(page);
  expect(await clock()).toBeGreaterThan(start);
  await page.keyboard.press('Escape');
  await expect(page.locator('#writing')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('dirj-posthouse:window-note'))).toBe('窗边的小橘睡着了。');
  expect(errors).toEqual([]);
});

test('play with Xiaoju from the desk and the cushion without losing the walking lens or time', async ({ page }) => {
  const errors = await open(page, 'walk&stop=hearth&time=dawn');
  await page.keyboard.press('i');
  await frames(page);
  const before = await snapshot(page);
  await page.keyboard.press('e');
  const visit = page.getByRole('button', { name: '陪小橘' });
  await expect(visit).toBeVisible();
  await visit.click();
  const stroke = page.getByRole('button', { name: '摸摸头' });
  await expect(stroke).toBeVisible();
  await expect(page.locator('#hour')).toContainText('清晨');
  expect((await snapshot(page)).eye).not.toEqual(before.eye);
  await stroke.click();
  await page.getByRole('button', {name:'逗猫棒'}).click();
  await expect(page.getByRole('button', {name:'逗猫棒'})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button', {name:'打个盹'}).click();
  await expect(page.getByRole('button', {name:'叫醒它'})).toBeVisible();
  await page.keyboard.press('w');
  await page.keyboard.press('Escape');
  await frames(page);
  expect(await snapshot(page)).toEqual(before);
  await expect(page.locator('#letter')).toContainText('书桌');
  await page.keyboard.down('d');
  try { await expect(page.locator('#letter')).toContainText('陪小橘'); }
  finally { await page.keyboard.up('d'); }
  await page.locator('#letter').click();
  await expect(stroke).toBeVisible();
  await page.keyboard.press('e');
  await expect(stroke).toBeHidden();
  await expect(page.locator('audio')).toHaveJSProperty('paused',true);
  expect(errors).toEqual([]);
});

async function catHead(page: Page) {
  return page.evaluate(() => {
    const [u,v] = (window as any).screenPosition('小橘 · 头');
    const x = Math.round((1+u)*innerWidth/2), y = Math.round((1-v)*innerHeight/2);
    if (document.elementFromPoint(x,y)?.id !== 'sea') throw Error(`Cat off canvas at ${x},${y}`);
    return { x, y };
  });
}

test('tap the visible cat with the mouse in first person, but not on a drag or in photography', async ({ page }) => {
  await page.setViewportSize({width:980,height:578});
  const errors = await open(page, 'walk&stop=hearth');
  await page.keyboard.press('i');
  await frames(page);
  const before = await snapshot(page), {x,y} = await catHead(page);
  const pet = page.locator('#petCat');
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x-70,y);
  await frames(page);
  expect((await snapshot(page)).rotation).not.toEqual(before.rotation);
  await page.mouse.move(x,y);
  await frames(page);
  await page.mouse.up();
  await expect(pet).toBeHidden();
  await page.locator('#photo').click();
  await page.mouse.click(x,y);
  await expect(pet).toBeHidden();
  await page.getByRole('button', {name:'退出摄影'}).click();
  await frames(page);
  await expect(page.locator('#letter')).toContainText('书桌');
  await page.mouse.click(x,y);
  await expect(pet).toBeVisible();
  await page.keyboard.press('Escape');
  await frames(page);
  expect(await snapshot(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test('a drag sampled between frames or a wheel zoom interrupts a tap on Xiaoju', async ({ page }) => {
  const errors = await open(page,'walk&stop=hearth');
  const pet = page.locator('#petCat');
  const {x,y} = await catHead(page);
  await page.mouse.move(x,y);
  await page.mouse.down();
  // A browser can report the outward stroke and the return in one pointermove.
  await page.locator('#sea').evaluate(canvas => {
    canvas.addEventListener('pointermove', event => {
      const e = event as PointerEvent;
      const out = new PointerEvent('pointermove',{clientX:e.clientX+24,clientY:e.clientY});
      Object.defineProperty(e,'getCoalescedEvents',{value:() => [out,e]});
    },{once:true,capture:true});
  });
  await page.mouse.move(x,y);
  await page.mouse.up();
  expect(await pet.isVisible(),'out and back').toBe(false);
  const before = await snapshot(page);
  await page.mouse.down();
  await page.mouse.wheel(0,-240);
  await expect.poll(async () => (await snapshot(page)).eye).not.toEqual(before.eye);
  await page.mouse.up();
  expect(await pet.isVisible(),'wheel zoom').toBe(false);
  expect(errors).toEqual([]);
});

test('Xiaoju keeps leaning into a resting hand until contact breaks; keys offer a paw and a cheek nuzzle', async ({page}) => {
  await page.setViewportSize({width:860,height:530});
  const errors = await open(page,'walk&stop=hearth');
  await page.keyboard.press('e');
  await page.getByRole('button', {name:'陪小橘'}).click();
  const {x,y} = await catHead(page);
  const tools = await page.locator('#teaseCat').boundingBox();
  const hint = page.locator('#lookout span').first();
  expect.soft(await hint.innerText()).toMatch(/C.*脸|脸.*C/);
  const head = () => page.evaluate(() => (window as any).screenPosition('小橘 · 头')[0]);
  await page.mouse.move(x-44,y+8);
  await page.mouse.down();
  await expect.poll(head).toBeLessThan(-.03);
  // Long enough for the old one-shot pet animation to have finished even at 10 fps.
  await page.evaluate(() => new Promise<void>(resolve => {
    let count=0;const start=performance.now();
    function frame(){if(++count>22 && performance.now()-start>1900)resolve();else requestAnimationFrame(frame)}
    frame();
  }));
  expect(await head()).toBeLessThan(-.03);
  await page.mouse.move(10,10);
  await expect.poll(async () => Math.abs(await head())).toBeLessThan(.009);
  await page.mouse.move(x+44,y+8);
  await expect.poll(head).toBeGreaterThan(.03);
  // Pointer capture still delivers canvas events when the hand is over the UI.
  // Crossing the controls must release it, not start rubbing on the way out.
  const tool = await page.locator('#teaseCat').boundingBox();
  expect(tool).toEqual(tools);
  await page.mouse.move(tool!.x+10,tool!.y+10);
  await page.mouse.move(x-44,y+8);
  await expect.poll(async () => Math.abs(await head())).toBeLessThan(.009);
  await page.mouse.up();
  await page.mouse.down();
  await expect.poll(head).toBeLessThan(-.03);
  // The pointer can cross a control and return to the cheek in a single move.
  await page.locator('#sea').evaluate((canvas, tool) => {
    canvas.addEventListener('pointermove', event => {
      const over = new PointerEvent('pointermove',{clientX:tool.x+10,clientY:tool.y+10});
      Object.defineProperty(event,'getCoalescedEvents',{value:() => [over,event]});
    },{once:true,capture:true});
  },tool!);
  await page.mouse.move(x-42,y+8);
  await page.mouse.move(x-44,y+8);
  await expect.poll(async () => Math.abs(await head())).toBeLessThan(.009);
  await page.mouse.up();
  await page.mouse.down();
  await expect.poll(head).toBeLessThan(-.03);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.mouse.move(x+44,y+8);
  await page.mouse.up();
  await expect.poll(async () => Math.abs(await head())).toBeLessThan(.009);
  const paw = () => page.evaluate(() => (window as any).screenPosition('小橘 · 左前爪')[1]);
  const rest = await paw();
  await page.keyboard.press('ArrowRight');
  await expect.poll(paw).toBeGreaterThan(rest+.08);
  await page.keyboard.press('c');
  expect(await hint.innerText()).toContain('蹭');
  await expect.poll(head,{intervals:[100]}).toBeGreaterThan(.02);
  expect(await page.locator('#teaseCat').boundingBox()).toEqual(tools);
  expect(errors).toEqual([]);
});

test.describe('touch in the study', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('tap the visible cat beside the desk and return to the same morning walk', async ({ page }) => {
    const errors = await open(page, 'walk&stop=hearth&time=dawn');
    const before = await snapshot(page), {x,y} = await catHead(page);
    const pet = page.locator('#petCat');
    await page.touchscreen.tap(x,y-80);
    await expect(pet).toBeHidden();
    await page.touchscreen.tap(x+23,y+44); // Exposed edge of the cushion.
    await expect(pet).toBeHidden();
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x,y}]});
    await session.send('Input.dispatchTouchEvent', {type:'touchCancel', touchPoints:[]});
    await expect(pet).toBeHidden();
    await page.touchscreen.tap(x,y);
    await expect(pet).toBeVisible();
    await expect(page.locator('#hour')).toContainText('清晨');
    await expect(page.locator('audio')).toHaveJSProperty('paused',true);
    await page.locator('#endWatch').tap();
    await frames(page);
    expect(await snapshot(page)).toEqual(before);
    await expect(page.locator('#hour')).toContainText('清晨');
    await expect(page.locator('#letter')).toContainText('书桌');
    // Orbit until the keeper stands between the lens and the cat.
    await page.mouse.move(135,320);
    await page.mouse.down();
    await page.mouse.move(219,320);
    await page.mouse.up();
    await frames(page);
    const covered = await catHead(page);
    await page.touchscreen.tap(covered.x,covered.y);
    await expect(pet).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('Xiaoju follows one stroke across both cheeks only when it starts on the cat', async ({ page }) => {
    const errors = await open(page, 'walk&room=hearth');
    await page.locator('#letter').tap();
    await page.getByRole('button', {name:'陪小橘'}).tap();
    const head = () => page.evaluate(() => (window as any).screenPosition('小橘 · 头')[0]);
    const hint = page.locator('#lookout span').first();
    const greeting = await hint.innerText();
    await page.mouse.move(18,80);
    await page.mouse.down();
    await page.mouse.move(224,370);
    await page.mouse.up();
    await page.mouse.move(166,370);
    await frames(page);
    expect(await hint.innerText()).toBe(greeting);
    await page.mouse.down();
    await expect.poll(head).toBeLessThan(-.03);
    await page.mouse.move(224,370, {steps:4});
    await expect.poll(head).toBeGreaterThan(.03);
    await page.mouse.up();
    await page.mouse.move(166,370);
    await frames(page);
    expect(await head()).toBeGreaterThanOrEqual(-.005);
    expect(errors).toEqual([]);
  });

  test('drag the resting feather directly, hold it for a catch, then steer with keys and put it away', async ({page}) => {
    const errors = await open(page,'walk&stop=hearth');
    await page.locator('#letter').tap();
    await page.getByRole('button', {name:'陪小橘'}).tap();
    const tease = page.locator('#teaseCat');
    const tools = await tease.boundingBox();
    const hint = page.locator('#lookout span').first();
    expect(await hint.innerText()).toContain('羽毛');
    const feather = () => page.evaluate(() => {
      const [u,v] = (window as any).screenPosition('小橘 · 羽毛');
      return {x:(u+1)*innerWidth/2,y:(1-v)*innerHeight/2};
    });
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[await feather()]});
    await expect(tease).toHaveAttribute('aria-pressed','true');
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:272,y:464}]});
    await expect.poll(async () => (await feather()).x).toBeGreaterThan(254);
    await expect(hint).toContainText('抓住');
    expect(await tease.boundingBox()).toEqual(tools);
    await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    // The catch must release and the feather resume moving before any key can intervene.
    await expect(hint).toContainText('方向键');
    await expect.poll(async () => (await feather()).x).toBeLessThan(195);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:284,y:318}]});
    await expect.poll(async () => (await feather()).x).toBeGreaterThan(276);
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await feather()).x).toBeGreaterThan(300);
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    for(let i=0;i<8;i++)await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => (await feather()).x).toBeLessThan(142);
    await tease.tap();
    await expect(tease).toHaveAttribute('aria-pressed','false');
    await page.keyboard.press('Escape');
    await expect(page.locator('#letter')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('both paws are within reach above or beside the controls on short screens', async ({ page }) => {
    const errors = await open(page, 'walk&room=hearth');
    await page.locator('#letter').tap();
    await page.getByRole('button', {name:'陪小橘'}).tap();
    for (const [width,height] of [[640,260],[480,320]]) {
      await page.setViewportSize({width,height});
      await frames(page);
      const paws = await page.evaluate(() => ['小橘 · 前爪','小橘 · 左前爪'].map(name => {
        const [u,v] = (window as any).screenPosition(name);
        const x = Math.round((u+1)*innerWidth/2), y = Math.round((1-v)*innerHeight/2);
        return {x,y,v,hit:document.elementFromPoint(x,y)?.id};
      }));
      expect(paws.map(p => p.hit), `${width}×${height}`).toEqual(['sea','sea']);
      await page.touchscreen.tap(paws[1].x,paws[1].y);
      await expect.poll(() => page.evaluate(() => (window as any).screenPosition('小橘 · 左前爪')[1])).toBeGreaterThan(paws[1].v+.08);
      await page.getByRole('button', {name:'打个盹'}).tap();
      await page.getByRole('button', {name:'叫醒它'}).tap();
      await expect.poll(() => page.evaluate(() => (window as any).screenPosition('小橘 · 左前爪')[1])).toBeLessThan(paws[1].v+.01);
    }
    await page.getByRole('button', {name:'回书房'}).tap();
    await expect(page.locator('#letter')).toContainText('书桌');
    expect(errors).toEqual([]);
  });

  test('tap a paw, put Xiaoju to sleep and wake it by tapping the cat, not the empty cushion', async ({ page }) => {
    const errors = await open(page, 'walk&room=hearth');
    // At the desk the head should be in frame and clear of the walker in the centre.
    const [x,y] = await page.evaluate(() => (window as any).screenPosition('小橘 · 头'));
    expect(x).toBeGreaterThan(.43);
    expect(x).toBeLessThan(.87);
    expect(Math.abs(y)).toBeLessThan(.55);
    await page.locator('#letter').tap();
    await page.getByRole('button', {name:'陪小橘'}).tap();
    const paw = () => page.evaluate(() => (window as any).screenPosition('小橘 · 前爪')[1]);
    const resting = await paw();
    await page.touchscreen.tap(165,520);
    await expect.poll(paw).toBeGreaterThan(resting+.08);
    const rest = page.getByRole('button', {name:'打个盹'});
    await rest.tap();
    await expect.poll(paw).toBeLessThan(resting+.02);
    await page.touchscreen.tap(18,80);
    await expect(page.getByRole('button', {name:'叫醒它'})).toBeVisible();
    await page.touchscreen.tap(195,422);
    await expect(rest).toBeVisible();
    await page.getByRole('button', {name:'回书房'}).tap();
    await expect(page.locator('#letter')).toContainText('书桌');
    expect(errors).toEqual([]);
  });
});

test('observe the Dipper and tide without moving the walker or losing the walking lens', async ({ page }) => {
  const errors = await open(page, 'walk&stop=camp');
  await page.keyboard.press('i');
  await frames(page);
  const before = await snapshot(page);
  await page.keyboard.press('e');
  const find = page.getByRole('button', {name: '寻北斗'});
  await expect(find).toBeVisible({timeout: 6000});
  await find.click();
  await expect(page.getByRole('button', {name: '隐北斗'})).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('w');
  await frames(page);
  const stars = await snapshot(page);
  expect(stars.rotation).not.toEqual(before.rotation);
  expect(stars.position).toEqual(before.position);
  await page.keyboard.press('Escape');
  await frames(page);
  expect(await snapshot(page)).toEqual(before);
  await page.keyboard.press('m');
  await page.locator('[data-place="sunset"]').click();
  await page.locator('[data-travel]').click();
  await expect(page.locator('#location')).toHaveText('落日露台');
  await page.locator('#letter').click();
  await page.getByRole('button', {name: '看涨潮'}).click();
  await expect(page.getByRole('button', {name: '看退潮'})).toBeVisible();
  await page.getByRole('button', {name: '结束观景'}).click();
  await expect(page.locator('#location')).toHaveText('落日露台');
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
  await page.keyboard.press('m');
  await page.locator('[data-place="hearth"]').click();
  await page.locator('[data-travel]').click();
  await expect(page.locator('#location')).toHaveText('主书房');
  await expect(page.locator('#photo')).toBeVisible();
  await page.keyboard.press('r');
  await expect(page.locator('#location')).toHaveText('大鱼之家');
  expect((await snapshot(page)).visible).toBe(false);
  await page.evaluate(() => {
    const d = (window as any).exploration;
    if(!d.restore({...d.snapshot(),x:-670,z:48}))throw Error('south drive is blocked');
  });
  await frames(page);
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
