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
  expect(await pose()).toMatchObject({x: -670, z: 74, period: 1, view: 0});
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
    const eye = new THREE.Vector3(130,1.58,-85);
    const line = new THREE.Raycaster(eye,tablet.position.clone().sub(eye).normalize());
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
  // These two clearings on the old shore could hold a walker or a parked car.
  // Restoring inside a new tree would shift them on the first physics step.
  for (const saved of [{x:116.25,z:-99,form:'fish'}, {x:139.25,z:-100,form:'car'}]) {
    expect(await page.evaluate(p => {
      const d = (window as any).exploration, previous = d.snapshot();
      const van = p.form==='car' ? {x:p.x,z:p.z,yaw:0} : previous.van;
      return d.restore({...previous,...p,yaw:0,van});
    },saved)).toBe(true);
    await frames(page);
    const {form,position:[x,,z]} = await snapshot(page);
    expect.soft({form,x,z}).toEqual(saved);
  }
  const poses = await page.evaluate(() => {
    const d = (window as any).exploration, original = d.snapshot();
    const inside = {x:114,z:-121,yaw:0};
    const drive = {x:127,z:-81,yaw:1.57};
    return [d.restore({...original,...inside}),d.restore({...original,van:inside}),
      d.restore({...original,x:130,z:-85}),d.restore({...original,...drive,van:drive,form:'car'})];
  });
  expect(poses).toEqual([false,false,true,true]);
  await page.keyboard.press('c');
  await expect.poll(async () => (await snapshot(page)).form).toBe('fish');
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

test('walkers stand on the paving at the west end of the stone and the old grove', async ({ page }) => {
  const errors = await open(page,'walk&stop=orange');
  // Check the complete visible scene: a flat terrain tile can still be buried
  // under scenery from the former waterfront or have a trunk through the lens.
  for (const [x,z] of [[74,-121],[71,-120.25],[113.83,-100.075]]) {
    expect(await page.evaluate(([x,z]) => {
      const d = (window as any).exploration;
      return d.restore({...d.snapshot(),x,z,mode:'first'});
    },[x,z])).toBe(true);
    await frames(page);
    const view = await page.evaluate(() => {
      const {THREE:T, lens, islandScene} = window as any, meshes:any[] = [];
      islandScene.traverseVisible((o:any) => { if (o.isMesh) meshes.push(o); });
      const eye = lens.position.clone();
      const down = new T.Raycaster(eye,new T.Vector3(0,-1,0));
      const across = new T.Raycaster(eye.clone().setX(eye.x-.5),new T.Vector3(1,0,0),0,1);
      return {eye:eye.toArray(), floor:down.intersectObjects(meshes,false)[0]?.point.y,
        clear:across.intersectObjects(meshes,false).length===0};
    });
    expect.soft(view.eye).toEqual([x,1.58,z]);
    expect.soft(view.floor,`floor at ${x},${z}`).toBeCloseTo(0,1);
    expect.soft(view.clear,`eye at ${x},${z}`).toBe(true);
  }
  // The relocated willow trunks must have solid footprints on the new bank.
  for (const [x,z] of [[98,-92],[151,-117]]) {
    expect(await page.evaluate(([x,z]) => {
      const d = (window as any).exploration;
      return d.restore({...d.snapshot(),x:x+.15,z});
    },[x,z])).toBe(true);
    await frames(page);
    const {position:[u,,v]} = await snapshot(page);
    expect.soft(Math.hypot(u-x,v-z)).toBeGreaterThan(.9);
  }
  expect(errors).toEqual([]);
});

test('the follow camera can see the walker when looking out from the granite', async ({ page }) => {
  const errors = await open(page,'walk&stop=orange');
  await page.keyboard.press('h');
  for (const [x,z,yaw] of [[95,-101.6,Math.PI],[119.5,-106.9,Math.PI+.4124],[139,-144.4,0]]) {
    expect(await page.evaluate(([x,z,yaw]) => {
      const {exploration:d, walker} = window as any;
      walker.visible = true;
      return d.restore({...d.snapshot(),x,z,yaw,trackYaw:yaw,period:2,view:1,dx:0,dy:0,zoom:1});
    },[x,z,yaw])).toBe(true);
    await frames(page);
    // The cutaway happens in the shader. Hiding the keeper must change the
    // pixels around her head even if the lens is behind a solid stone course.
    const portrait = () => meanColor(page,268,157,24,28);
    const visible = await portrait();
    await page.evaluate(() => { (window as any).walker.visible = false; });
    await frames(page);
    const hidden = await portrait();
    expect.soft(Math.hypot(...visible.map((v,i) => v-hidden[i])),`at ${x},${z}`).toBeGreaterThan(16);
  }
  expect(errors).toEqual([]);
});

test('a swimmer displaced by the new headland resumes in nearby water with the same bank and lens', async ({ page }) => {
  const errors = await open(page,'walk&stop=orange');
  const result = await page.evaluate(() => {
    const d = (window as any).exploration, current = d.snapshot();
    // This used to be deep water just north of the grove. The old bank is still dry.
    const prior = {...current,version:2,form:'orca',x:122.639,z:-125.83,bank:{x:121,z:-100,yaw:2.7},
      dx:.72,dy:.13,period:3,zoom:1.22};
    const bad = [d.restore({...prior,version:current.version}),d.restore({...prior,x:129,z:-85}),
      d.restore({...prior,bank:{x:79,z:-154,yaw:0}}),d.restore({...prior,level:4.2})];
    const accepted = d.restore(prior), next = d.snapshot();
    return {bad,accepted,next,wet:!d.outer.land(next.x,next.z),stable:d.restore(next)};
  });
  expect.soft(result.accepted).toBe(true);
  expect(result.bad).toEqual([false,false,false,false]);
  expect(result.next).toMatchObject({form:'orca',dx:.72,dy:.13,period:3,zoom:1.22,bank:{x:121,z:-100,yaw:2.7}});
  expect(Math.hypot(result.next.x-122.639,result.next.z+125.83)).toBeLessThan(38);
  expect(result.wet && result.stable).toBe(true);
  await frames(page);
  expect((await snapshot(page)).form).toBe('orca');
  await page.keyboard.press('c');
  await expect.poll(async () => (await snapshot(page)).form).toBe('fish');
  expect((await snapshot(page)).position).toMatchObject([121,expect.any(Number),-100,expect.any(Number)]);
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
          canvas:at?.id, unobstructed:i<3 || line.intersectObjects(visible,false)[0]?.object===tablet};
      });
    });
    for (const {xy:[x,y],depth,far,canvas,unobstructed} of points) {
      expect(depth).toBeGreaterThan(0);
      expect(depth).toBeLessThan(far-14);
      expect(Math.abs(x)).toBeLessThan(.90);
      expect(y).toBeGreaterThan(-.70);
      expect(y).toBeLessThan(.76);
      expect(canvas).toBe('sea');
      expect(unobstructed).toBe(true);
    }
  };
  await checkFrame();
  await page.keyboard.press('i');
  await checkFrame();
  const first = await snapshot(page);
  expect(first.eye).toEqual([130,1.58,-85]);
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
  await page.waitForFunction(() => (window as any).exploration.state.x>131);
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
    d.travel('north');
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
    const base = d.snapshot();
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
    expect(entry.zoom).not.toBe(1);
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
    const water = {x: 7100, z: 0, yaw: 0};
    const invalid = [
      {...stranded, form: 'car', van: stranded}, {...stranded, form: 'orca'}, water,
      {van: stranded}, {bank: water}, {bank: {x: -670, z: 6, yaw: 0}},
      {x: -670, z: 64, gate: false}, {form: 'boat', x: -670, z: 0}, {form: 'bike', z: 15},
      {form: 'bike', level: 4.2}, {x: -693, z: 0, level: 12.6},
    ];
    const accepted = invalid.filter(p => driver.restore({...start, ...p}));
    return {accepted, unchanged: JSON.stringify(driver.snapshot()) === JSON.stringify(start),
      legacy: driver.restore({...start, version: 1, level: undefined}),
      swim: driver.restore({...start, ...water, form: 'orca'})};
  });
  expect(results).toEqual({accepted: [], unchanged: true, legacy: true, swim: true});
  expect(errors).toEqual([]);
});

test('the van keeps its actual length when parked, restored and driven beside the granite and rails', async ({ page }) => {
  test.setTimeout(240000 * renderBudget);
  const errors = await open(page,'walk&stop=orange');
  const result = await page.evaluate(() => {
    const d = (window as any).exploration, start = d.snapshot();
    const plinth = d.outer.islands.find((o: {id: string}) => o.id === 'orange').plinth;
    const [x,z] = plinth.outline[10], [u,v] = plinth.outline[11];
    const dx = u-x, dz = v-z, length = Math.hypot(dx,dz), nx = dz/length, nz = -dx/length;
    const cx = plinth.x+(x+u)/2+nx*1.2, cz = plinth.z+(z+v)/2+nz*1.2;
    const lengthwise = {x:cx,z:cz,yaw:Math.atan2(nx,nz)};
    const parallel = {x:cx,z:cz,yaw:Math.atan2(dx,dz)};
    const restoreVan = (pose: any) => {
      d.restore(start);
      const accepted = d.restore({...start,van:pose});
      return {accepted,van:d.snapshot().van,unchanged:JSON.stringify(d.snapshot())===JSON.stringify(start)};
    };
    const stoneLength = restoreVan(lengthwise), stoneParallel = restoreVan(parallel);
    const railZ = -81+2.68, bx = 80, bz = railZ-1.5;
    const diagonal = {x:bx,z:bz,yaw:Math.PI/4};
    const along = {x:bx,z:bz,yaw:Math.PI/2};
    const railDiagonal = restoreVan(diagonal), railAlong = restoreVan(along);
    d.restore(start);
    const bridge = {x:80,z:-81,yaw:Math.PI};
    const placed = d.restore({...start,form:'car',x:bridge.x,z:bridge.z,yaw:bridge.yaw,level:0,van:bridge});
    return {stoneLength,stoneParallel,railDiagonal,railAlong,placed};
  });
  expect(result.stoneLength).toMatchObject({accepted:false,unchanged:true});
  expect(result.stoneParallel.accepted).toBe(true);
  expect(result.stoneParallel.van).toEqual(expect.objectContaining({yaw:expect.any(Number)}));
  expect(result.railDiagonal).toMatchObject({accepted:false,unchanged:true});
  expect(result.railAlong.accepted).toBe(true);
  expect(result.placed).toBe(true);
  await frames(page);
  await page.keyboard.down('w');
  await page.waitForTimeout(1600);
  await page.keyboard.up('w');
  await frames(page);
  const driven = await snapshot(page);
  expect(driven.form).toBe('car');
  expect(driven.position[2]).toBeGreaterThan(-81);
  expect(driven.position[2]).toBeLessThan(-80.45);
  expect(errors).toEqual([]);
});

test('a reading return displaced by new furniture stays in the same room and on the same floor', async ({ page, baseURL }) => {
  const key = 'dirj-exploration:' + new URL(baseURL!).pathname;
  // Both the walker and the last dry landing used to be on open flagstones.
  const saved = {version: 2, x: -676, z: 38, level: 0, yaw: .6, form: 'fish', view: 1,
    dx: .1, dy: 0, zoom: 1.1, period: 4, mode: 'first', gate: true, trackYaw: .5, firstPitch: .2, hasWalked: true,
    bank: {x: -676, z: 38, yaw: .6 + Math.PI}, van: {x: -670, z: 74, yaw: 0}};
  await page.addInitScript(({key,saved}) => sessionStorage.setItem(key,JSON.stringify(saved)), {key,saved});
  const errors = await open(page, '');
  await expect(page.locator('#location')).toHaveText('天井正厅', {timeout: 5000});
  const result = await page.evaluate(saved => {
    const d = (window as any).exploration;
    const here = () => {
      const {x,z,level,mode,gate,period,zoom,yaw,firstPitch,bank} = d.snapshot();
      return {x,z,level,mode,gate,period,zoom,yaw,firstPitch,bank,ground:d.estate.ground(x,z,level)};
    };
    const hall = here();
    const upper = d.restore({...saved,x:-691.05,z:4.42,level:4.2}) && here();
    const desk = d.restore({...saved,x:-647,z:0});
    const wall = d.restore({...saved,x:-678.8,z:-41.9});
    return {hall,upper,desk,wall};
  }, saved);
  const lens = {mode:'first',gate:true,period:4,zoom:1.1,yaw:.6,firstPitch:.2};
  expect(result.hall).toMatchObject({...lens,level:0,ground:0});
  expect(Math.hypot(result.hall.x+676,result.hall.z-38)).toBeLessThan(2.5);
  expect(result.upper).toMatchObject({...lens,level:4.2,ground:4.2,bank:result.hall.bank});
  expect(Math.hypot(result.upper.x+691.05,result.upper.z-4.42)).toBeLessThan(2);
  expect(result.desk).toBe(false);
  expect(result.wall).toBe(false);
  expect(errors).toEqual([]);
});

test('a walker can return from reading in the shallows without making them a dry landing', async ({ page }) => {
  const errors = await open(page, 'walk&stop=beach');
  await page.evaluate(() => { (window as any).exploration.state.x = 30; });
  await page.keyboard.press('i');
  await frames(page);
  const before = await snapshot(page);
  expect(before).toMatchObject({form: 'fish', position: [30, 0, 8.6, expect.any(Number)]});
  await page.keyboard.press('c');
  await expect(page.locator('#toast')).toContainText('岸上');
  await page.locator('#docs').dispatchEvent('click');
  await page.locator('a.island').click();
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  expect(await snapshot(page)).toEqual(before);
  expect(await page.evaluate(() => {
    const d = (window as any).exploration, saved = d.snapshot();
    const wet = {x: 30, z: 8.6, yaw: 0};
    return d.restore({...saved, bank: wet}) || d.restore({...saved, van: wet});
  })).toBe(false);
  expect(errors).toEqual([]);
});

test('a mainland return does not depend on nearby lake scenery', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => {
    const d = (window as any).exploration;
    d.restore({...d.snapshot(), x: -284, z: -64});
  });
  await frames(page);
  await page.locator('#docs').dispatchEvent('click');
  const hold = Promise.withResolvers<void>();
  await page.route('**/cove.js', async route => { await hold.promise; await route.abort(); });
  const prefetch = page.waitForRequest('**/cove.js');
  await page.locator('a.island').click({ noWaitAfter: true });
  await prefetch;
  try {
    await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
    await page.keyboard.press('i');
    await expect(page.locator('#first')).toHaveAttribute('aria-pressed', 'true');
    expect((await snapshot(page)).position).toEqual([-284, 0, -64, 0]);
  } finally {
    const failed = page.waitForEvent('requestfailed', req => req.url().endsWith('/cove.js'));
    hold.resolve();
    await failed;
  }
  expect((await snapshot(page)).position).toEqual([-284, 0, -64, 0]);
  expect(errors.filter(error => !error.includes('net::ERR_FAILED'))).toEqual([]);
});

for (const {name, state, arrival} of [
  {
    name: 'an upstairs return with a parked car at the lake',
    state: {version: 2, x: -693, z: 0, level: 4.2, yaw: 0, form: 'fish', view: 1,
      dx: 0, dy: 0, zoom: 1, period: 2, mode: 'first', gate: true, trackYaw: 0, firstPitch: 0, hasWalked: true,
      bank: {x: -152, z: -81, yaw: 0}, van: {x: 24.2, z: 5.1, yaw: -Math.PI/2}},
    arrival: {x: -693, z: 0, level: 4.2, mode: 'first', gate: true,
      bank: {x: -152, z: -81}, van: {x: 24.2, z: 5.1}},
  },
  {
    name: 'a legacy room return to the former residence',
    state: {version: 1, room: 'former', x: -84, z: 2, yaw: 0, form: 'fish', view: 0,
      dx: 0, dy: 0, zoom: 1, period: 0, mode: 'follow', trackYaw: 0, firstPitch: 0, hasWalked: false,
      bank: {x: 28, z: 8.6, yaw: -Math.PI/2}, van: {x: 23.1, z: 5.6, yaw: -.42}},
    arrival: {x: -83, z: 3, form: 'fish', level: 0},
  },
]) {
  test(`${name} can retry after a download failure`, async ({ page, baseURL }) => {
    const key = 'dirj-exploration:' + new URL(baseURL!).pathname;
    await page.goto('./');
    await page.evaluate(({key, state}) => sessionStorage.setItem(key, JSON.stringify(state)), {key, state});
    await page.route('**/cove.js', route => route.abort(), {times: 1});
    const errors = await open(page, '');
    await expect(page.locator('#location')).toHaveText('大鱼之家');
    expect.soft(await page.evaluate(key => sessionStorage.getItem(key), key)).not.toBeNull();
    await page.reload();
    await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
    expect(await page.evaluate(() => (window as any).exploration.snapshot())).toMatchObject(arrival);
    expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBeNull();
    expect(errors.filter(error => !error.includes('net::ERR_FAILED'))).toEqual([]);
  });
}

test('a van waits on the west bridge for missing ground and drives on after retry', async ({ page }) => {
  await page.route('**/cove.js', route => route.abort(), {times: 1});
  const errors = await open(page);
  const failed = page.waitForEvent('requestfailed', req => req.url().endsWith('/cove.js'));
  await page.evaluate(() => {
    const d = (window as any).exploration;
    const approach = {x: -124.05, z: -81, yaw: -Math.PI / 2};
    if (!d.restore({...d.snapshot(), ...approach, form: 'car', van: approach})) throw Error('invalid approach');
    // Drive east from the last plank towards the granary.
    d.state.speed = 7;
    d.key('w', true);
  });
  await failed;
  await frames(page);
  const waiting = await snapshot(page);
  expect(waiting.form).toBe('car');
  expect(waiting.position[0]).toBeGreaterThanOrEqual(-124.05);
  expect(waiting.position[0]).toBeLessThanOrEqual(-124);
  // Skip the retry delay in simulation time and let the normal frame request the lake.
  const retry = page.waitForResponse('**/cove.js');
  await page.evaluate(() => { (window as any).exploration.state.t += 16; });
  await retry;
  await page.waitForFunction(() => (window as any).exploration.state.x > -123.5);
  await page.keyboard.up('w');
  expect((await snapshot(page)).form).toBe('car');
  expect(errors.filter(error => !error.includes('net::ERR_FAILED'))).toEqual([]);
});

test('the west bridge supports first-person eye height and stops walkers at its rails', async ({ page }) => {
  const errors = await open(page, 'walk&stop=terraces');
  expect(await page.evaluate(() => {
    const d = (window as any).exploration;
    return d.restore({...d.snapshot(), x: -159, z: -83.1, view: 1, mode: 'first', yaw: 0, trackYaw: 0, dx: 0});
  })).toBe(true);
  await frames(page);
  expect.soft((await snapshot(page)).eye[1]).toBeCloseTo(1.58);
  await page.keyboard.down('w');
  await page.waitForFunction(() => (window as any).exploration.state.z < -83.14);
  await frames(page);
  await page.keyboard.up('w');
  const edge = await snapshot(page);
  expect.soft(edge.position[2]).toBeGreaterThan(-83.2);
  expect.soft(edge.form).toBe('fish');
  expect(await page.evaluate(() => {
    const d = (window as any).exploration, saved = d.snapshot();
    return [-84, -78].map(z => d.restore({...saved, z}));
  })).toEqual([false, false]);
  expect(errors).toEqual([]);
});

test('cancelling boarding near a bridge rail preserves the walker and summoned van after reading', async ({ page }) => {
  const errors = await open(page, 'walk&stop=terraces');
  const walker = {x: -159, z: -81.37, form: 'fish', mode: 'first'};
  expect(await page.evaluate(walker => {
    const d = (window as any).exploration;
    return d.restore({...d.snapshot(), ...walker, view: 1, yaw: 0, trackYaw: 0, dx: 0});
  }, walker)).toBe(true);
  await frames(page);
  const pose = () => page.evaluate(() => (window as any).exploration.snapshot());
  await page.keyboard.press('c');
  const boarding = await pose();
  await page.keyboard.press('c');
  expect(boarding.form).toBe('car');
  expect(await pose()).toMatchObject({...walker, van: boarding.van});
  await page.keyboard.press('b');
  await page.locator('a.island').click();
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  expect(await pose()).toMatchObject({...walker, van: boarding.van});
  expect(errors).toEqual([]);
});

test('a lake stop without a dry landing cannot displace the walker or the parked car', async ({ page }) => {
  const errors = await open(page, 'walk&room=library');
  const result = await page.evaluate(async () => {
    const d = (window as any).exploration;
    await d.lake();
    const stop = d.outer.islands.find((o: { id: string }) => o.id === 'former');
    const park = stop.park;
    const before = d.snapshot();
    stop.park = [160, 145, 0]; // Open water beyond the last causeway.
    let refused = false;
    try { d.travel('former'); } catch { refused = true; }
    const after = d.snapshot();
    stop.park = park;
    d.travel('former');
    return { refused, before, after, landing: d.snapshot() };
  });
  expect(result.refused).toBe(true);
  expect(result.after).toEqual(result.before);
  expect(result.landing).toMatchObject({ form: 'fish', level: 0, x: -83, z: 3 });
  expect(errors).toEqual([]);
});

test('the hillside supports the walker, the first-person lens and a return to the same height', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => {
    const d = (window as any).exploration;
    Object.assign(d.state, {x: -469, z: -518});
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

async function nightView(page: Page, x: number, z: number, yaw: number) {
  expect(await page.evaluate(([x,z,yaw]) => {
    const d = (window as any).exploration;
    return d.restore({...d.snapshot(), x, z, yaw, mode:'first', period:4, trackYaw:yaw, dx:0});
  }, [x,z,yaw])).toBe(true);
  await frames(page);
  const { eye } = await snapshot(page);
  expect(eye[0]).toBeCloseTo(x, 5);
  expect(eye[2]).toBeCloseTo(z, 5);
}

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

test('the first-person floor stays visible on the hall, study and gate thresholds', async ({ page }) => {
  const errors = await open(page, 'walk&stop=home');
  // The underlying slab can fill the foreground even though raycasts hit the
  // paving. Compare the same patch of the rendered floor a centimetre apart.
  const floor = async (x: number, z: number, yaw: number) => {
    await nightView(page, x, z, yaw);
    const [r, g, b] = await meanColor(page, 240, 235, 80, 40);
    return (r + g + b) / 3;
  };
  for (const [x,z,yaw] of [[-670,45,0], [-643,7,0], [-670,56,Math.PI]]) {
    const beside = await floor(x, z + .01, yaw), onEdge = await floor(x, z, yaw);
    expect(Math.abs(onEdge - beside), `floor at ${x},${z}`).toBeLessThan(10);
  }
  expect(errors).toEqual([]);
});

test('the front court and pond paths stay warmly lit on the walk out and back', async ({ page }) => {
  const errors = await open(page, 'walk&stop=home');
  for (const [z,yaw] of [[48.02,Math.PI], [50,0], [24.8,Math.PI], [27,0]]) {
    await nightView(page, -670, z, yaw);
    // The paving three metres ahead, not a bright doorway in the distance.
    const [red, , blue] = await meanColor(page, 245, 305, 70, 24);
    expect.soft(red, `walk from ${z} towards ${yaw ? 'south' : 'north'}`).toBeGreaterThan(blue);
  }
  expect(errors).toEqual([]);
});

test('the moon pond darkens at night instead of showing the ocean below it', async ({ page }) => {
  await page.setViewportSize({ width: 680, height: 400 });
  const errors = await open(page, 'walk&stop=home');
  await nightView(page, -670, 14.18, 0);
  // Look down the path at the water between the south bank and the bridge.
  const water = () => meanColor(page, 290, 257, 100, 63);
  const night = await water();
  await page.evaluate(() => (window as any).exploration.day(2));
  await frames(page);
  const noon = await water();
  expect(noon[1] - night[1], 'pond light from midnight to noon').toBeGreaterThan(25);
  expect(errors).toEqual([]);
});

test('the stone crossing and its rippled reflection catch warm light after dark', async ({ page }) => {
  await page.setViewportSize({width:680,height:400});
  const errors = await open(page, 'walk&stop=home');
  await nightView(page, -676, 0, -Math.PI/2);
  // Paving beside the first pair ahead, below the railing.
  const [red, , blue] = await meanColor(page, 393, 333, 48, 32);
  expect.soft(red, 'light on the stone').toBeGreaterThan(blue);
  // At eye height the reflected lantern falls about 90px below the horizon.
  const reflection = () => meanColor(page, 403, 276, 20, 28);
  for (const [z,yaw] of [[14.18,0],[-14.18,Math.PI]]) {
    await nightView(page, -670, z, yaw);
    const night = await reflection();
    expect.soft(night[0], `lamp reflected from bank ${z}`).toBeGreaterThan(night[2]);
  }
  await page.evaluate(() => (window as any).exploration.day(2));
  await frames(page);
  const noon = await reflection();
  expect(noon[0]).toBeLessThan(noon[2]);
  expect(errors).toEqual([]);
});

test('the moon pond stays dark behind the bridge and between the reflected lamps', async ({ page }) => {
  await page.setViewportSize({width:680,height:400});
  const errors = await open(page,'walk&stop=home');
  await page.keyboard.press('h');
  await nightView(page,-670,14.18,0);
  await page.evaluate(() => (window as any).exploration.view(2));
  await frames(page);
  // From above the south bank, the exposed water beyond the north rail
  // must stay blue, even in line with a lantern on the other side.
  const far = await meanColor(page,367,72,5,5);
  expect.soft(far[0], 'far water').toBeLessThan(far[2] - 15);
  // An odd width puts the camera, the plain middle post and the patch of
  // water directly below them on the same pixel centre.
  await page.setViewportSize({width:825,height:600});
  await page.evaluate(() => (window as any).exploration.view(0));
  await frames(page);
  const centre = await meanColor(page,412,401,1,64);
  expect.soft(centre[0], 'water below the middle post').toBeLessThan(centre[2] - 15);
  expect(errors).toEqual([]);
});

test('the bridge windows look warm in both directions while the stone stays moonlit', async ({ page }) => {
  const errors = await open(page, 'walk&stop=home');
  for (const yaw of [-Math.PI/2, Math.PI/2]) {
    await nightView(page, -670, 0, yaw);
    // Cover the window surrounds, not just the glowing bulbs themselves.
    const [red, , blue] = await meanColor(page, 180, 146, 200, 50);
    const [stoneRed, , stoneBlue] = await meanColor(page, 240, 235, 80, 40);
    expect.soft(red, yaw < 0 ? 'study' : 'library').toBeGreaterThan(blue);
    expect(stoneRed).toBeLessThan(stoneBlue);
  }
  expect(errors).toEqual([]);
});

test('walk through the opened gate and climb, resume and descend the library stairs', async ({ page }) => {
  test.setTimeout(200000 * renderBudget);
  const errors = await open(page);
  const approach = async (x: number, z: number) => {
    expect(await page.evaluate(([x,z]) => {
      const d = (window as any).exploration;
      return d.restore({...d.snapshot(), x, z});
    }, [x,z])).toBe(true);
    await frames(page);
  };
  await approach(-670, 64.55);
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await frames(page);
  expect((await snapshot(page)).position[2]).toBeGreaterThan(64);
  await page.keyboard.press('f');
  await page.waitForFunction(() => (window as any).exploration.state.z < 63);
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  await approach(-702.5, 6.15);
  await page.keyboard.press('i');
  const walk = async (key: string, level: number) => {
    await page.keyboard.down('Shift');
    await page.keyboard.down(key);
    await page.waitForFunction(level => (window as any).exploration.state.level === level, level, {timeout: 100000 * renderBudget});
    await page.keyboard.up(key);
    await page.keyboard.up('Shift');
    await frames(page);
  };
  await walk('w', 4.2);
  const upstairs = await snapshot(page);
  expect(upstairs.eye[1]).toBeCloseTo(5.78);
  await page.locator('#docs').dispatchEvent('click');
  await page.locator('a.island').click();
  await expect(page.locator('#location')).toHaveText('藏书楼 · 二层', { timeout: 90000 });
  await frames(page);
  expect(await snapshot(page)).toEqual(upstairs);
  await walk('s', 0);
  expect((await snapshot(page)).eye[1]).toBeCloseTo(1.58);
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
