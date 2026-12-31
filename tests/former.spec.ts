import { expect, test, type Page } from '@playwright/test';
import { stubLiveEnvironment } from './live-environment-stub';

// SwiftShader shares the hosted runner's CPUs with Chromium and the preview server.
const renderBudget = process.env.CI ? 3 : 1;

test.use({
  viewport: { width: 980, height: 578 },
  launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] },
});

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
        let scene;
        printLight = (...opts) => { scene = opts[1]; return light(...opts); };
        const driver = drive(...args);
        window.exploration = driver;
        window.islandScene = scene;
        window.THREE = THREE;
        return driver;
      };
    ` });
  });
  await page.goto('./island/?' + query);
  await expect(page.locator('body')).not.toHaveClass(/loading|crossing/, { timeout: 90000 });
  await expect(page.getByRole('button', { name: '摄影', exact: true })).toBeVisible();
  return errors;
}

test('the former residence keeps a U plan with tile east, thatch west and a warm hall', async ({ page }) => {
  test.setTimeout(300000 * renderBudget);
  const errors = await open(page, 'walk&stop=former');
  await expect(page.locator('#location')).toHaveText('故居');
  const survey = await page.evaluate(() => {
    const scene = (window as any).islandScene, T = (window as any).THREE;
    const house = scene.getObjectByName('故居');
    if (!house) return { missing: 'house' };
    const parts: Record<string, any> = {};
    house.traverse((o: any) => {
      if (o.name) parts[o.name] = o;
    });
    const wing = (name: string) => {
      const g = parts[name];
      if (!g) return null;
      const box = new T.Box3().setFromObject(g);
      return { roof: g.userData.roof || null,
        center: box.getCenter(new T.Vector3()).toArray(),
        min: box.min.toArray(), max: box.max.toArray() };
    };
    const hall = wing('正堂');
    const west = wing('西厢'), east = wing('东厢');
    const frames = (name: string) => {
      const g = parts[name];
      if (!g) return null;
      const timber = new T.Color(0x603621);
      let court = 0;
      g.children.forEach((child: any) => {
        if (!child.isGroup || child.position.z<4) return;
        child.traverse((mesh:any)=>{
        if(!mesh.geometry?.attributes?.color)return;
        const pos = mesh.geometry.attributes.position, col = mesh.geometry.attributes.color;
        for (let i = 0; i < pos.count; i++) {
          if (Math.abs(col.getX(i) - timber.r) > .02 || Math.abs(col.getY(i) - timber.g) > .02 ||
              Math.abs(col.getZ(i) - timber.b) > .02) continue;
          if (pos.getY(i)>.8 && pos.getY(i)<2.2 && Math.abs(pos.getX(i))>1.7) court++;
        }
        });
      });
      return { court };
    };
    const framesEast = frames('东厢'), framesWest = frames('西厢');
    let warm: any = null;
    const glow = parts['堂屋暖光'];
    if (glow) {
      if (glow.material?.map?.image?.width) {
        const img = glow.material.map.image;
        const c = document.createElement('canvas');
        c.width = 64; c.height = 64;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0, 64, 64);
        const d = ctx.getImageData(0, 0, 64, 64).data;
        let total = 0;
        for (let i = 0; i < d.length; i += 4) total += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
        warm = { luminance: total / (64 * 64) };
      } else if (glow.material?.color) {
        const c = glow.material.color;
        warm = { luminance: (.2126 * c.r + .7152 * c.g + .0722 * c.b) * 255 };
      }
    }
    const center = new T.Box3().setFromObject(house).getCenter(new T.Vector3()).toArray();
    return { missing: false, hall, west, east, framesEast, framesWest, warm, center, label: house.name };
  });
  expect(survey.missing).toBe(false);
  expect(survey.label).toBe('故居');
  expect(survey.hall?.roof).toBe('tile');
  expect(survey.west?.roof).toBe('thatch');
  expect(survey.east?.roof).toBe('tile');
  // Both wings flank the shared hall and reach toward the arrival (+Z), making a U.
  // Facing the north-facing house, the tiled east wing is on the visitor's left.
  expect(survey.east!.center[0]).toBeLessThan(survey.hall!.center[0] - 2);
  expect(survey.west!.center[0]).toBeGreaterThan(survey.hall!.center[0] + 2);
  expect(survey.west!.max[2]).toBeGreaterThan(survey.hall!.max[2] + .5);
  expect(survey.east!.max[2]).toBeGreaterThan(survey.hall!.max[2] + .5);
  for (const [name, frame] of [['east', survey.framesEast], ['west', survey.framesWest]] as const) {
    expect(frame, `${name} wing lattice`).toBeTruthy();
    expect(frame!.court, `${name} wing windows must face the courtyard`).toBeGreaterThan(30);
  }
  expect(survey.warm, 'the hall recess must not be missing or black').toBeTruthy();
  expect(survey.warm.luminance).toBeGreaterThan(45);
  expect(errors).toEqual([]);
});

test('the former residence front keeps two adjacent lotus ponds and a planted backdrop', async ({ page }) => {
  test.setTimeout(300000 * renderBudget);
  const errors = await open(page, 'walk&stop=former');
  const survey = await page.evaluate(() => {
    const scene = (window as any).islandScene, T = (window as any).THREE;
    const d = (window as any).exploration;
    const house = scene.getObjectByName('故居');
    if (!house) return { missing: 'house' };
    const base = d.snapshot();
    const stop = d.outer.islands.find((o: any) => o.id === 'former');
    const arrival = d.restore({ ...base });
    // Walk a transect across the batched water mesh. The path between the
    // ponds must be dry and passable, even at the widest part of each pond.
    const water=scene.getObjectByName('荷塘');
    const z=stop.z+16;
    const ponds:number[]=[];
    let wet=false;
    const down=new T.Vector3(0,-1,0);
    for(let x=stop.x-30;x<=stop.x+30;x+=.5){
      const ray=new T.Raycaster(new T.Vector3(x,3,z),down);
      const hit=ray.intersectObject(water).length>0;
      if(hit&&!wet)ponds.push(0);
      if(hit)ponds[ponds.length-1]+=.5;
      wet=hit;
    }
    const crossings=[-12,1,15].map(dx=>d.restore({...base,x:stop.x+dx,z}));
    const canopy=new T.Box3().setFromObject(house.parent,true);
    return {missing:false,ponds,arrival,crossings,trees:canopy.max.y};
  });
  expect(survey.missing).toBe(false);
  expect(survey.ponds).toHaveLength(2);
  expect(survey.ponds![0]).toBeGreaterThan(15);
  expect(survey.ponds![1]).toBeGreaterThan(survey.ponds![0]);
  expect(survey.trees).toBeGreaterThan(10);
  expect(survey.arrival, 'arrival pose must stay valid').toBe(true);
  expect(survey.crossings).toEqual([false,true,false]);
  expect(errors).toEqual([]);
});
