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
      time: '2026-12-31T17:45', interval: 900, weather_code: code, temperature_2m: 9.5,
      cloud_cover: cloud, wind_speed_10m: 18.4, wind_direction_10m: 280, relative_humidity_2m: 78,
      rain: code === 95 ? 1.7 : 0, snowfall: 0, showers: 0, visibility: 15000,
    },
    daily: { sunrise: ['2026-12-31T07:19'], sunset: ['2026-12-31T17:44'] },
  };
}

function tide() {
  return { hourly: { time: hours, sea_level_height_msl: risingTide } };
}

test('under the eaves the same timber catches more skylight by a window than deep inside', async ({ page }) => {
  await page.goto('./');
  for (const name of ['three.min', 'coast', 'estate', 'manor']) await page.addScriptTag({ url: `./assets/island/${name}.js` });
  await page.addScriptTag({content:'window.estate = islandEstate'});
  const { windowLight, inside } = await page.evaluate(() => {
    const {THREE:T,makeManor,estate} = window as any;
    const house = makeManor(T,estate);
    const view = new T.Scene(), eye = new T.OrthographicCamera(-.25,.25,.25,-.25,.1,3);
    const renderer = new T.WebGLRenderer();
    renderer.setSize(32,32);
    const gl = renderer.getContext();
    // Move one identical offcut without changing its UVs, albedo or orientation.
    let timber;
    house.root.traverse((m: any) => { if (m.material?.name === '胡桃木') timber = m.material; });
    const block = new T.InstancedMesh(new T.BoxGeometry(), timber, 1);
    view.add(block, new T.HemisphereLight(0xffffff,0xffffff,1));
    function sample(z: number) {
      block.position.set(estate.origin-5,2,z);
      eye.position.copy(block.position); eye.position.z++;
      renderer.render(view,eye);
      const pixels = new Uint8Array(32*32*4);
      gl.readPixels(0,0,32,32,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels[4*(16*32+16)+1];
    }
    const result = {windowLight:sample(-17),inside:sample(-13)};
    renderer.dispose();
    return result;
  });
  expect(inside).toBeGreaterThan(35);
  expect(windowLight).toBeGreaterThan(inside * 1.25);
});

test('mirrored timber relief catches light on opposite sides of the grain', async ({ page }) => {
  await page.goto('./');
  for (const name of ['three.min', 'coast', 'estate', 'manor']) await page.addScriptTag({ url: `./assets/island/${name}.js` });
  await page.addScriptTag({content:'window.estate = islandEstate'});
  const levels = await page.evaluate(() => {
    const {THREE:T,makeManor,estate} = window as any;
    const house = makeManor(T,estate), view = new T.Scene();
    let timber;
    house.root.traverse((m:any) => { if (m.material?.name === '胡桃木') timber = m.material; });
    // A single diagonal slope repeated across both axes should form a ridge
    // at each fold. Illuminate from the upper right, almost along the board.
    const slope = new T.DataTexture(new Uint8Array([218,220,218,255]),1,1);
    slope.wrapS = slope.wrapT = T.MirroredRepeatWrapping;
    slope.needsUpdate = true;
    timber.normalMap = slope;
    const sun = new T.DirectionalLight(0xffffff,2);
    sun.position.set(1,1,.28);
    view.add(new T.InstancedMesh(new T.BoxGeometry(),timber,1),sun);
    const eye = new T.OrthographicCamera(-.5,.5,.5,-.5,.1,3);
    eye.position.z = 1;
    const renderer = new T.WebGLRenderer();
    renderer.setSize(32,32);
    renderer.render(view,eye);
    const gl = renderer.getContext(), pixel = new Uint8Array(4);
    function light(x:number,y:number) {
      gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return pixel[1];
    }
    const samples = [light(24,24),light(8,24),light(24,8),light(8,8)];
    renderer.dispose();
    return samples;
  });
  const [lit,left,below,shaded] = levels;
  expect(lit).toBeGreaterThan(Math.max(left,below)+25);
  expect(Math.min(left,below)).toBeGreaterThan(shaded+25);
});

test('coastal peaks have measurable depth, move in parallax and disappear into fog', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 300 });
  await page.goto('./');
  for (const name of ['three.min', 'print-light']) await page.addScriptTag({ url: `./assets/island/${name}.js` });
  const result = await page.evaluate(() => {
    const {THREE:T,printLight} = window as any;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(54, 1.6, .06, 500);
    const light = printLight(T, scene, camera, document.createElement('canvas'));
    const sea = new T.Mesh(new T.PlaneGeometry(),new T.MeshLambertMaterial());
    sea.position.y = -.73;
    light.reflectCoast(sea);
    const gl = light.renderer.getContext();
    scene.fog.near = 135; scene.fog.far = 430;
    camera.rotation.y = -Math.PI / 2;
    function capture(z: number, fog = 0) {
      camera.position.set(790, 2, z);
      light.set(12, undefined, {fog});
      light.render();
      const data = new Uint8Array(480 * 48 * 4);
      gl.readPixels(0, 151, 480, 48, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return data;
    }
    const peaks = capture(0), range = light.mountains;
    const points = [];
    if (range?.isObject3D) {
      const ray = new T.Raycaster();
      for (let i = -8; i <= 8; i++) {
        ray.setFromCamera({x:i/10, y:.12}, camera);
        const [hit] = ray.intersectObject(range);
        if (hit) points.push(hit.point);
      }
    }
    const shore = new T.Box3().setFromObject(range);
    sea.position.y = -.12;
    const moved = capture(140);
    const high = new T.Box3().setFromObject(range);
    const shifts = points.map(p => p.clone().project(camera).x);
    const fog = capture(140, 1), fogMoved = capture(0, 1);
    const deltas = points.map((p,i) => Math.abs(p.clone().project(camera).x - shifts[i]));
    function changed(a: Uint8Array, b: Uint8Array) {
      let count = 0;
      for (let i=1; i<a.length; i+=4) if (Math.abs(a[i]-b[i])>22) count++;
      return count;
    }
    return {hits:points.length, parallax:Math.max(...deltas)-Math.min(...deltas),
      clear:changed(peaks,moved), fog:changed(fog,fogMoved), far:camera.far, drift:high.max.y-shore.max.y};
  });
  expect(result.hits).toBeGreaterThan(4);
  expect(result.parallax).toBeGreaterThan(.025);
  expect(result.clear).toBeGreaterThan(900);
  expect(result.fog).toBeLessThan(result.clear * .1);
  expect(result.far).toBe(500);
  expect(result.drift, 'tide should move the reflection, not lift the cliffs').toBe(0);
});

test('high views keep ripples off the cliff and a ridge can eclipse the sun shafts', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 300 });
  await page.goto('./');
  for (const name of ['three.min','coast','print-light']) await page.addScriptTag({url:`./assets/island/${name}.js`});
  await page.addScriptTag({content:'window.coast = islandCoast'});
  const result=await page.evaluate(() => {
    const { THREE:T, printLight, coast }=window as any;
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,1.6,.06,500);
    let time=0;
    performance.now=()=>time;
    const light=printLight(T,scene,camera,document.createElement('canvas'));
    light.applyQuality('low');
    const sea=coast.build(T).getObjectByName('Sea');scene.add(sea);light.reflectCoast(sea);
    scene.fog.near=135;scene.fog.far=430;
    const gl=light.renderer.getContext();
    camera.position.set(0,90,-710);
    light.set(12,undefined,{fog:.08});
    function image(){
      light.render();
      const data=new Uint8Array(480*300*4);
      gl.readPixels(0,0,480,300,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return data;
    }
    const before=image();time+=3000;
    const after=image(),ray=new T.Raycaster();
    let rock=0, moving=0, waves=0;
    for(let y=88;y<146;y+=4)for(let x=12;x<470;x+=11){
      ray.setFromCamera({x:(x+.5)/240-1,y:(y+.5)/150-1},camera);
      const [hit]=ray.intersectObject(light.mountains);
      const i=(y*480+x)*4+1, change=Math.abs(before[i]-after[i]);
      if(hit?.point.y>15){rock++;if(change>4)moving++}
      else if(!hit&&change>4)waves++;
    }
    // Hold lighting and cloud drift fixed. Compare actual shaft contribution
    // against the same frame with only the final scattering composite disabled.
    camera.position.set(0,3,-710);
    function shafts(elevation:number){
      light.set(6,{sun:{elevation,azimuth:0},dusk:1,night:0});
      const lit=image();
      ray.set(camera.position,light.sun.value);
      const hidden=ray.intersectObject(light.mountains).length>0;
      const renderer=light.renderer,draw=renderer.render;
      renderer.render=function(world:any,eye:any){
        if(!this.getRenderTarget())world.children[0].material.uniforms.source.value.z=0;
        draw.call(this,world,eye);
      };
      const unlit=image();renderer.render=draw;
      return {hidden,pixels:lit.filter((r,i)=>i%4===0&&r>unlit[i]+4).length};
    }
    return {rock,moving,waves,behind:shafts(2),above:shafts(12)};
  });
  expect(result.rock).toBeGreaterThan(20);
  expect(result.waves).toBeGreaterThan(5);
  expect.soft(result.moving).toBeLessThan(result.rock*.05);
  expect(result.above.hidden).toBe(false);
  expect(result.above.pixels).toBeGreaterThan(100);
  expect(result.behind.hidden).toBe(true);
  expect(result.behind.pixels).toBe(0);
});

// Render controlled sight lines through the production WebGL pipeline. A
// nonzero survey origin catches accidental use of local roof coordinates.
test('weather reaches exposed ground and the view through a window, but stops at a roof and walls', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewportSize({ width: 480, height: 300 });
  await page.route('**/weather-test.html', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<canvas></canvas>' }));
  await page.goto('./weather-test.html');
  for (const name of ['three.min', 'print-light', 'coast', 'dong-banks', 'north-court', 'landscapes']) await page.addScriptTag({ url: `./assets/island/${name}.js` });
  const result = await page.evaluate(() => {
    const T = (window as any).THREE;
    const building = { x: 16, z: 25, w: 12, d: 8, h: 5 };
    const origin = 484, x = origin + building.x, z = building.z;
    (window as any).islandEstate = { origin, buildings: [building] };
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(60, 1, .2, 420);
    let ms = 0;
    performance.now = () => ms;
    const light = (window as any).printLight(T, scene, camera, document.querySelector('canvas'));
    light.applyQuality('low');
    scene.fog.near = 100; scene.fog.far = 315;
    const canvas = light.renderer.domElement, gl = light.renderer.getContext();
    const slab = (width: number, height: number, depth: number, dx: number, y: number, dz: number) => {
      const mesh = new T.Mesh(new T.BoxGeometry(width, height, depth), new T.MeshBasicMaterial({ color: 0x504c42 }));
      mesh.position.set(x + dx, y, z + dz); scene.add(mesh);
      return mesh;
    };
    const wall = slab(6, 5, .2, -3, 2.5, -3.9);
    const background = slab(100, 50, .2, 0, 25, -24);
    const ground = slab(100, .2, 100, 0, -.1, 0);
    camera.position.set(x, 2, z);
    const u = light.uniforms;
    function render(weather: object, step = 0) {
      ms += step;
      light.set(12, undefined, weather);
      light.render();
      const data = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return data;
    }
    // readPixels starts at the bottom left. Compare the opaque wall with
    // the open right half where a second wall stands beyond the eaves.
    function difference(a: Uint8Array, b: Uint8Array, left: number, bottom: number, w: number, h: number, threshold = 10) {
      let changed = 0;
      for (let j = bottom; j < bottom + h; j++) for (let i = left; i < left + w; i++) {
        const k = (j * canvas.width + i) * 4 + 1;
        if (Math.abs(a[k] - b[k]) > threshold) changed++;
      }
      return changed / (w * h);
    }
    const rain = { cloud: 1, rain: 1, wind: 45 }, snow = { cloud: 1, snow: 1, wind: 4 };
    const weather = [rain, snow].map(sample => {
      const a = render(sample), b = render(sample, 260);
      return { wall: difference(a, b, 30, 145, 160, 130), window: difference(a, b, 275, 145, 160, 130), wind: u.windScale?.value };
    });
    const dry = render({}), foggy = render({ fog: 1 });
    const near = difference(dry, foggy, 30, 145, 160, 130), far = difference(dry, foggy, 275, 145, 160, 130);
    // Distant terrain may disappear in low visibility while nearby flakes
    // in front of it must still be visible from the room.
    background.position.z -= 24;
    const whiteout = { ...snow, fog: .94 };
    const foreground = difference(render(whiteout), render(whiteout, 260), 275, 160, 160, 110, 5);
    background.position.z += 24;
    wall.visible = false;
    // Look straight down across the eave, isolating the opaque surface
    // from airborne particles so streaks cannot stand in for rain impacts.
    const draw = light.renderer.render.bind(light.renderer);
    light.renderer.render = (world: any, eye: any) => {
      world.traverse((o: any) => { if (o.material?.transparent) o.material.visible = false; });
      draw(world, eye);
    };
    camera.position.set(x, 4, z - building.d / 2); camera.rotation.x = -Math.PI / 2;
    const bare = render({}), wet = render(rain), later = render(rain, 190), frozen = render(snow);
    const dryFloor = difference(wet, later, 20, 20, 440, 100);
    const impacts = difference(wet, later, 20, 180, 440, 100, 24);
    const sheen = difference(bare, wet, 20, 180, 440, 100);
    const powder = difference(frozen, wet, 20, 180, 440, 100, 30);
    // Allow millimetre-scale differences between the surveyed height and
    // the roof surface, e.g. from reconstruction at long view distances.
    const roof = slab(building.w, .2, building.d, 0, building.h - .101, 0);
    camera.position.set(x, 4 + building.h, z); camera.rotation.x += .32;
    const rooftop = difference(render({}), render(snow), 20, 20, 440, 100, 30);
    roof.visible = false;
    camera.position.set(x, 4, z - building.d / 2); camera.rotation.x = -Math.PI / 2;
    const broken = {cloud: .65, wind: 55};
    const shaded = render(broken), sunlit = render(broken, 3000);
    const sheltered = difference(shaded, sunlit, 20, 20, 440, 100, 4);
    camera.position.x += 16;
    const shadows = difference(render(broken), render(broken, 3000), 0, 0, 480, 300, 4);
    // A coloured facade should actually be reflected in wet pavement.
    camera.position.y = 1.6; camera.rotation.x = 0;
    const facade = slab(9, 6, .3, 16, 3, -14);
    const unlit = render(rain);
    facade.material.color.set(0x00ff00);
    const reflected = difference(unlit, render(rain), 145, 0, 190, 90, 15);
    ground.material.color.set(0x729452);
    const meadow = render(rain);
    facade.material.color.set(0x504c42);
    const grassReflection = difference(meadow,render(rain),145,0,190,90,15);
    ground.material.color.set(0x504c42);
    // Tide and river planes sit below grade: snow must not fill them in.
    ground.position.y -= .8;
    const thawed = difference(render({cloud: 1}), render({cloud: 1, snow: 1}), 145, 0, 190, 70, 35);
    const terraces = (window as any).islandPortrait(T,'terraces');
    const pool = terraces.root.getObjectByName('梯田水面');
    camera.position.y = 16; camera.rotation.x = -Math.PI/2;
    ground.position.y = 12;
    const soil = ground.material;
    ground.material = pool.material;
    const colors = new Float32Array(ground.geometry.attributes.position.count*3).fill(.12);
    ground.geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    const flooded = difference(render({cloud:1}), render(snow), 80, 40, 320, 220, 35);
    ground.material = soil;
    const bankSnow = difference(render({cloud:1}), render(snow), 80, 40, 320, 220, 35);
    light.set(23, undefined, { rain: .8, wind: 60, sun: {elevation: 75}, night: 0 });
    const preview = { night: u.night.value, rain: u.rain.value, wind: u.windScale?.value };
    light.set(12.5, {sun:{elevation:38,azimuth:180}});
    const winterNoon = u.sun.value.toArray();
    light.set(12);
    return { weather, near, far, foreground, dryFloor, impacts, sheen, powder, rooftop, shadows, reflected, grassReflection, thawed, flooded, bankSnow, sheltered, preview, winterNoon, reset: u.rain.value,
      visibility: [scene.fog.near, scene.fog.far, camera.far] };
  });
  expect(errors).toEqual([]);
  for (const [index, sample] of result.weather.entries()) {
    expect(sample.window, `${index ? 'snow' : 'rain'} beyond the window`).toBeGreaterThan(.005);
    expect(sample.wall, 'no drops between the eye and the interior wall').toBeLessThan(.001);
  }
  expect(result.weather[0].wind).toBeGreaterThan(1);
  expect(result.weather[1].wind).toBeLessThan(1);
  expect(result.near).toBeLessThan(.01);
  expect(result.far).toBeGreaterThan(.9);
  expect(result.foreground, 'snow just outside stays visible against distant fog').toBeGreaterThan(.003);
  expect(result.dryFloor).toBeLessThan(.001);
  expect(result.impacts).toBeGreaterThan(.003);
  expect(result.sheen).toBeGreaterThan(.25);
  expect(result.powder).toBeGreaterThan(.4);
  expect(result.rooftop, 'snow settles on top of the roof').toBeGreaterThan(.65);
  expect(result.shadows).toBeGreaterThan(.05);
  expect(result.sheltered, 'a roof blocks passing cloud shadows').toBeLessThan(.001);
  expect(result.reflected, 'the wet ground reflects the illuminated wall').toBeGreaterThan(.15);
  expect(result.grassReflection, 'wet grass scatters the image of the wall').toBeLessThan(.03);
  expect(result.thawed, 'water remains visible through snowfall').toBeLessThan(.01);
  expect(result.bankSnow,'the high embankment collects snow').toBeGreaterThan(.6);
  expect(result.flooded,'the water in the same high field stays open').toBeLessThan(.01);
  expect(result.preview.night).toBeGreaterThan(.9);
  expect(result.preview.rain).toBeCloseTo(.8);
  expect(result.preview.wind).toBeGreaterThan(1);
  expect(result.winterNoon[2],'the winter sun is south of Changsha').toBeCloseTo(.788,2);
  expect(result.reset).toBe(0);
  expect(result.visibility).toEqual([100, 315, 420]);
});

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

test('live evening weather, afterglow and rising tide drive the island without station labels', async ({ page }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  await openEnv(page, { time: '2026-12-31T17:50:00+08:00', errors });
  await page.waitForFunction(() => (window as any).exploration?.environment?.sample?.().source === 'live', null, { timeout: 20000 });
  const climate = page.locator('#climate');
  await expect(climate).toBeVisible();
  const station = /长沙|三亚/;
  await expect(page.locator('#corner')).not.toContainText(station);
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
  const gauge = page.locator('#lookout span');
  await expect(gauge).toContainText(/潮位 [+-]\d+\.\d{2} m 涨潮 · 实时/);
  await expect(gauge).not.toContainText(station);
  await page.getByRole('button', { name: '看涨潮' }).click();
  await expect(page.getByRole('button', { name: '看退潮' })).toBeVisible();
  await expect(gauge).toContainText('模拟高潮');
  await expect(gauge).not.toContainText(station);
  await page.waitForTimeout(1200);
  const preview = await page.evaluate(() => (window as any).exploration.estate.tide());
  expect(preview.mode).toBe('high');
  expect(preview.override).toBe(true);
  expect(preview.target).toBeCloseTo(-.12, 2);
  await page.getByRole('button', { name: '看退潮' }).click();
  await expect(gauge).toContainText('模拟低潮');
  await expect(gauge).not.toContainText(station);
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
