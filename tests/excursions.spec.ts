import {test,expect} from '@playwright/test';
import {stubLiveEnvironment} from './live-environment-stub';

test.use({viewport:{width:640,height:420},launchOptions:{executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']}});

test.beforeEach(async ({page})=>{
  await stubLiveEnvironment(page);
  await page.route('**/island-drive.js',async route=>{
    const response=await route.fetch();
    const source=(await response.text()).replace('function physical(dt)',
      'window.stepTrip = dt=>{physical(dt);restorePose()}; function physical(dt)');
    await route.fulfill({response,body:source+`
      const drive=driveIsland;
      driveIsland=(...args)=>{
        const light=printLight;
        printLight=(...opts)=>{
          window.world=opts[1];window.eye=opts[2];
          return window.lighting=light(...opts);
        };
        return window.trip=drive(...args);
      };
    `});
  });
  await page.goto('./island/?walk&time=dawn');
  await expect(page.locator('body')).not.toHaveClass(/loading|still/,{timeout:90000});
});

test('the real steering and collision model completes the ring road past all four landmarks',async({page})=>{
  const outing=await page.evaluate(()=>{
    const {trip,stepTrip}=window as any;
    trip.travel('tour');
    const s=trip.state,near=new Set<string>();
    for(let i=0;i<60000&&s.tour;i++){
      stepTrip(1/64);
      for(const stop of trip.outer.islands){
        if(Math.hypot(stop.x-s.x,stop.z-s.z)<110)near.add(stop.id);
      }
    }
    return {sights:[...near],done:!s.tour,form:s.form,x:s.x,z:s.z};
  });
  expect(outing.sights).toEqual(['pagoda','orange','terraces','former']);
  expect(outing.done).toBe(true);
  expect(outing.form).toBe('car');
  expect(Math.hypot(outing.x+670,outing.z-48)).toBeLessThan(3);
});

test('visitors can climb the pagoda stairs, resume on a tread and stop at the tower',async({page})=>{
  const result=await page.evaluate(async()=>{
    const {trip,stepTrip}=window as any;
    trip.travel('pagoda');
    trip.setMode('first');
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    trip.key('w',true);
    for(let i=0;i<780;i++)stepTrip(1/64);
    trip.key('w',false);
    const step=trip.snapshot();
    trip.travel('home');
    const resumed=trip.restore(step);
    trip.key('w',true);
    for(let i=0;i<900;i++)stepTrip(1/64);
    const summit=trip.snapshot();
    trip.key('w',false);
    return {resumed,step:step.level,top:summit.level,z:summit.z};
  });
  expect(result.step).toBeGreaterThan(5);
  expect(result.step).toBeLessThan(9);
  expect(result.resumed).toBe(true);
  expect(result.top).toBeCloseTo(13.6,0);
  expect(result.z).toBeGreaterThan(-477);
  expect(result.z).toBeLessThan(-470);
});

test('walking and resuming northwest of the pagoda stay on the neighbouring ridge',async({page})=>{
  const crossing=await page.evaluate(async()=>{
    const {trip,stepTrip,world,THREE}=window as any;
    const tiles:any[]=[];
    world.traverse((mesh:any)=>{if(mesh.name==='Coast tile')tiles.push(mesh)});
    const ray=new THREE.Raycaster(new THREE.Vector3(-588,80,-570),new THREE.Vector3(0,-1,0));
    const surface=()=>ray.intersectObjects(tiles)[0].point.y;
    const west=surface(),yaw=-Math.PI/2;
    if(!trip.restore({...trip.snapshot(),x:-588,z:-570,yaw,trackYaw:yaw,view:1,mode:'first',level:west}))throw Error('west slope');
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    trip.key('w',true);
    for(let i=0;i<60;i++)stepTrip(1/64);
    trip.key('w',false);
    const saved=trip.snapshot();
    ray.ray.origin.set(saved.x,80,saved.z);
    const east=surface();
    return {west,east,x:saved.x,level:saved.level,resumed:trip.restore({...saved,level:east}),buried:trip.restore({...saved,level:0})};
  });
  expect(crossing.west).toBeCloseTo(19.58,1);
  expect(crossing.x).toBeGreaterThan(-586);
  expect(crossing.level).toBeCloseTo(crossing.east,2);
  expect(crossing.resumed).toBe(true);
  expect(crossing.buried).toBe(false);
});

test('a full upward orbit keeps the lens above the road, beach and uphill terrain',async({page})=>{
  const clearance=await page.evaluate(async()=>{
    const {trip,eye,world,THREE}=window as any;
    const tiles:any[]=[];
    world.traverse((mesh:any)=>{if(mesh.name==='Coast tile')tiles.push(mesh)});
    const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    async function orbit(x:number,z:number,dx:number){
      trip.view(0);
      Object.assign(trip.state,{x,z,dx,dy:-.34,zoom:1.59,tour:0});
      await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
      ray.ray.origin.copy(eye.position).setY(120);
      const surface=ray.intersectObjects(tiles)[0]?.point.y??0;
      return {gap:eye.position.y-surface,ground:surface};
    }
    trip.travel('tour');
    const road=await orbit(-485,-393,0);
    trip.travel('beach');
    const beach=await orbit(790,0,-2);
    const ridge=await orbit(-588,-570,-2);
    return {road,beach,ridge};
  });
  expect(clearance.ridge.ground).toBeGreaterThan(20);
  for(const [place,{gap}] of Object.entries(clearance))expect.soft(gap,place).toBeGreaterThan(.22);
});

test('a free photograph cannot descend into the wooded flank of the pagoda',async({page})=>{
  const gap=await page.evaluate(async()=>{
    const {trip,eye,world,THREE}=window as any;
    trip.setMode('photo');
    eye.position.set(-505,1,-482);
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    const ray=new THREE.Raycaster(eye.position.clone().setY(80),new THREE.Vector3(0,-1,0));
    return eye.position.y-ray.intersectObject(world.getObjectByName('宝塔山'))[0].point.y;
  });
  expect(gap).toBeGreaterThan(.06);
});

test('low photography and an orbit from the north trail clear the terraces and their rear ridge',async({page})=>{
  const result=await page.evaluate(async()=>{
    const {trip,eye,world,THREE}=window as any;
    const draw=async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame)};
    const fields=['梯田田埂','梯田水面'].map(name=>world.getObjectByName(name));
    const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    function measure(){
      ray.ray.origin.copy(eye.position).setY(90);
      const {point,object}=ray.intersectObjects(fields)[0];
      return {ground:point.y,gap:eye.position.y-point.y,name:object.name};
    }
    trip.travel('terraces');
    trip.view(0);
    Object.assign(trip.state,{x:501.5,z:-16.5});
    await draw();
    const rear=measure();
    trip.travel('terraces');trip.setMode('first');
    await draw();
    trip.setMode('photo');
    const flight=[];
    // Move the free lens north at its arrival height; let each real frame
    // resolve against the fields without pushing the walker into the bank.
    for(const z of [84,64,41,12]){
      eye.position.z=z;
      await draw();
      flight.push(measure());
    }
    return {rear,flight};
  });
  expect(result.rear.ground).toBeGreaterThan(18);
  expect.soft(result.rear.gap,'rear ridge').toBeGreaterThan(.22);
  expect(result.flight.some(hit=>hit.name==='梯田水面')).toBe(true);
  expect(result.flight.at(-1)!.ground).toBeGreaterThan(22);
  for(const {gap,name,ground} of result.flight)expect.soft(gap,`${name} ${ground} m`).toBeGreaterThan(.06);
});

test('the terrace landing looks down across the water surfaces and keeps the farmer rows in view',async({page})=>{
  const view=await page.evaluate(async()=>{
    const {trip,eye,world}=window as any;
    trip.travel('terraces');
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    const water=world.getObjectByName('梯田水面');
    const vertices=water.geometry.attributes.position;
    const point=eye.position.clone();
    const rows=new Set<number>();
    for(let i=0;i<vertices.count;i++){
      point.fromBufferAttribute(vertices,i).applyMatrix4(water.matrixWorld);
      const level=point.y;
      if(level>=eye.position.y)continue;
      point.project(eye);
      if(Math.abs(point.x)<.9&&Math.abs(point.y)<.85)rows.add(Math.round(level));
    }
    return rows.size;
  });
  expect(view).toBeGreaterThan(19);
});

test('a walker starts swimming with the rising tide and lands on the sand as soon as it recedes',async({page})=>{
  const result=await page.evaluate(()=>{
    const {trip,world,stepTrip}=window as any;
    const sea=world.getObjectByName('Sea');
    trip.travel('beach');
    sea.position.y=-.73;
    trip.state.x=797;
    stepTrip(.016);
    const low=trip.snapshot();
    sea.position.y=-.12;
    stepTrip(.016);
    const high=trip.snapshot();
    sea.position.y=-.73;
    stepTrip(.016);
    return {low,high,ebb:trip.snapshot()};
  });
  expect(result.low.form).toBe('fish');
  expect(result.low.level).toBeLessThan(-.2);
  expect(result.high).toMatchObject({form:'orca',level:0});
  expect(result.high.bank.x).toBeLessThan(796);
  expect(result.ebb).toMatchObject({form:'fish',level:result.low.level,bank:result.low.bank});
});

// The marine fixture has low water at 03:00 and 15:00 and high water at 09:00 Beijing time.
for(const [start,end,form] of [['03','09','fish'],['09','15','orca']]){
  test(`an intertidal ${form} save follows the new tide and keeps the last dry bank`,async({page})=>{
    const today=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
    const at=(hour:string)=>page.clock.setFixedTime(new Date(`${today}T${hour}:00:00+08:00`));
    await at(start);
    const {saved,sand,sameTide}=await page.evaluate(async()=>{
      const {trip,stepTrip}=window as any;
      await trip.environment.refresh();
      trip.travel('beach');
      await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
      trip.key('w',true);
      for(let i=0;i<300&&trip.state.x<797;i++)stepTrip(.016);
      trip.halt();
      const saved=trip.snapshot();
      const sameTide=trip.restore(saved)?trip.snapshot():null;
      return {saved,sand:islandCoast.beach(saved.x,saved.z),sameTide};
    });
    expect(saved.form).toBe(form);
    expect(saved.bank.x).toBeGreaterThan(790);
    expect(saved.bank.x).toBeLessThan(796);
    expect(sand).toBeLessThan(-.2);
    expect(sand).toBeGreaterThan(-.73);
    expect(sameTide).toEqual(saved);

    await at(end);
    const result=await page.evaluate(saved=>{
      const {trip,stepTrip}=window as any;
      const resume=()=>{
        trip.travel('home');
        return trip.restore(saved)?trip.snapshot():null;
      };
      // A history return can precede the next 15-second update of the sea mesh.
      const beforeRefresh=resume();
      stepTrip(.016);
      const next=trip.snapshot();
      trip.day(saved.period);
      const invalid=trip.restore({...saved,level:-.05});
      // The exposed shelf is fine to stand on now, but it will flood again.
      const temporaryBank=trip.restore({...saved,bank:{x:saved.x,z:saved.z,yaw:saved.yaw}});
      const afterRefresh=resume();
      if(afterRefresh?.form==='orca')trip.ride();
      return {beforeRefresh,afterRefresh,invalid,temporaryBank,next,ashore:trip.snapshot()};
    },saved);
    const expected={...saved,...(form==='fish'?{form:'orca',level:0}:{form:'fish',level:sand})};
    expect(result.invalid).toBe(false);
    expect(result.temporaryBank).toBe(false);
    expect(result.afterRefresh).toEqual(expected);
    expect(result.beforeRefresh).toEqual(expected);
    expect(result.next).toEqual(expected);
    if(form==='fish')expect(result.ashore).toMatchObject({...saved.bank,form:'fish'});
  });
}

test('the seated rider reaches the pedals instead of floating above the saddle',async({page})=>{
  const ride=await page.evaluate(async()=>{
    const {world,trip}=window as any;
    trip.travel('bike');trip.ride();
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    const body=world.getObjectByName('dafeiyu_body');
    const bike=world.getObjectByName('bike-ridden');
    const local=(name:string)=>bike.worldToLocal(world.getObjectByName(name).getWorldPosition(bike.position.clone()));
    const pedals=bike.children.filter((part:any)=>part.name==='pedal');
    const samples=[];
    trip.key('w',true);
    const start=trip.state.t;
    for(let i=0;i<9;){
      await new Promise(requestAnimationFrame);
      if(trip.state.t-start<i*.06)continue;
      i++;
      const point=bike.position.clone();
      const soles=[Infinity,Infinity];
      for(let j=0;j<body.geometry.attributes.position.count;j++){
        const bone=body.skeleton.bones[body.geometry.attributes.skinIndex.getX(j)];
        if(!bone.name.startsWith('foot_'))continue;
        body.getVertexPosition(j,point).applyMatrix4(body.matrixWorld);
        bike.worldToLocal(point);
        for(const [k,p] of pedals.entries())if(Math.abs(point.x-p.position.x)<.07&&Math.abs(point.z-p.position.z)<.045)
          soles[k]=Math.min(soles[k],point.y-p.position.y-.016);
      }
      samples.push({soles,hip:local('hips').y,ankle:local('foot_L').y});
    }
    trip.key('w',false);
    return {pedals:pedals.length,samples};
  });
  expect(ride.pedals).toBe(2);
  const heights=ride.samples.map(s=>s.ankle);
  expect(Math.max(...heights)-Math.min(...heights)).toBeGreaterThan(.035);
  for(const sample of ride.samples){
    expect(sample.hip).toBeGreaterThan(.74);
    for(const gap of sample.soles)expect(Math.abs(gap)).toBeLessThan(.045);
  }
});

test('arriving at the beach frames the peaks above the water and the walker',async({page})=>{
  const view=await page.evaluate(async()=>{
    const {trip,eye,lighting,THREE:T}=window as any;
    trip.travel('beach');trip.day(2);trip.weather('clear');
    await new Promise(requestAnimationFrame);
    const p=new T.Vector3(),peaks=[];
    for(const mesh of lighting.mountains.children){
      const vertices=mesh.geometry.attributes.position;
      let top=0;
      for(let i=1;i<vertices.count;i++)if(vertices.getY(i)>vertices.getY(top))top=i;
      p.fromBufferAttribute(vertices,top).applyMatrix4(mesh.matrixWorld).applyMatrix4(eye.matrixWorldInverse);
      if(p.z<0&&Math.abs(p.applyMatrix4(eye.projectionMatrix).x)<.96)peaks.push(p.y);
    }
    const {x,z}=trip.snapshot();
    return {peaks,feet:p.set(x,0,z).project(eye).y,head:p.set(x,2,z).project(eye).y};
  });
  expect(view.peaks.length).toBeGreaterThan(3);
  expect(Math.max(...view.peaks)).toBeLessThan(.9);
  expect(view.feet).toBeGreaterThan(-.8);
  expect(view.head).toBeLessThan(Math.max(...view.peaks));
});

test('photography holds the walker still but the waves keep moving',async({page})=>{
  const result=await page.evaluate(async()=>{
    const {trip,world}=window as any;
    const sea=world.getObjectByName('Sea');
    trip.travel('beach');trip.day(2);trip.weather('clear');trip.setMode('first');
    const frames=async(n:number)=>{while(n--)await new Promise(requestAnimationFrame)};
    await frames(3);
    trip.setMode('photo');
    const sample=()=>{
      const canvas=document.createElement('canvas');canvas.width=320;canvas.height=210;
      const ctx=canvas.getContext('2d')!;
      ctx.drawImage(document.querySelector('#sea') as HTMLCanvasElement,0,0,320,210);
      return ctx.getImageData(40,116,240,40).data;
    };
    const pose=trip.snapshot();
    await frames(2);
    const before=sample();
    await frames(5);
    const after=sample();
    let changed=0;
    for(let i=1;i<before.length;i+=4)if(Math.abs(after[i]-before[i])>3)changed++;
    return {changed,pose,after:trip.snapshot(),sea:sea.visible,level:sea.position.y,tide:trip.environment.sample().tide.gauge};
  });
  expect(result.sea).toBe(true);
  expect(result.level).toBeCloseTo(result.tide,2);
  expect(result.after).toEqual(result.pose);
  expect(result.changed).toBeGreaterThan(180);
});

test('a breeze moves the camphor foliage beside the front gate',async ({page})=>{
  const changed=await page.evaluate(()=>{
    const {trip,eye,lighting,world}=window as any;
    trip.day(2);
    lighting.set(12,undefined,{wind:40,cloud:0});
    eye.position.set(-677.9,5,24);eye.lookAt(-677.9,5,17);
    // Isolate wind from moving sky, character and weather overlays.
    const garden=world.getObjectByName('大鱼之家');
    world.traverse((o:any)=>{if(o.isMesh&&o.parent!==garden)o.visible=false});
    const canvas=lighting.renderer.domElement,gl=lighting.renderer.getContext();
    const frame=(t:number)=>{
      islandCoast.breeze(t,lighting.uniforms);
      lighting.render();
      const data=new Uint8Array(320*200*4);
      gl.readPixels(canvas.width/2-160,canvas.height/2-100,320,200,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return data;
    };
    const a=frame(1),b=frame(1.9);
    let n=0;
    for(let i=1;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>12)n++;
    return n;
  });
  expect(changed).toBeGreaterThan(200);
});

test('the atlas offers only four outings and home; selecting a pin waits for confirmation',async ({page})=>{
  await page.keyboard.press('m');
  await page.locator('button[data-scale=coast]').click();
  const pins=page.locator('.estate-chart button[data-stop]');
  expect((await pins.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-stop')))).sort()).toEqual(['former','home','orange','pagoda','terraces']);
  await page.locator('.estate-chart [data-stop=pagoda]').click();
  await expect(page.locator('#location')).toHaveText('大鱼之家');
  await page.locator('[data-travel]').click();
  await expect(page.locator('#location')).toHaveText('延安宝塔');
  await expect(page.locator('#letter')).toBeHidden();
});

test('each destination has its own decodable search photograph, including the dock, tide staff and beach',async({page})=>{
  await page.locator('#search').dispatchEvent('click');
  await page.locator('#paper input').fill('地点');
  const shots=await page.locator('#results .mail').filter({hasText:'地点 ·'}).locator('img').evaluateAll(async images=>{
    return Promise.all(images.map(async node=>{
      const image=node as HTMLImageElement;
      image.loading='eager';
      await image.decode();
      return image.currentSrc;
    }));
  });
  expect(shots.length).toBeGreaterThanOrEqual(16);
  expect(new Set(shots).size).toBe(shots.length);
});

test('all four landscape searches show a local photograph and a working landing',async({page})=>{
  const failed:string[]=[];
  page.on('response',response=>{if(response.status()>=400)failed.push(response.url())});
  for(const [query,name] of [['元阳','红河哈尼梯田'],['陕西','延安宝塔'],['上屋场','故居'],['湘江','橘子洲头']]){
    await page.locator('#search').dispatchEvent('click');
    await page.locator('#paper input').fill(query);
    const row=page.locator('#results .mail').filter({hasText:name}).filter({hasText:'地点'});
    await expect(row).toBeVisible();
    // A visible row can precede Chromium starting its lazy image request.
    const cover=row.locator('img');
    await expect.poll(()=>cover.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await cover.evaluate(img=>(img as HTMLImageElement).decode());
    await row.click();
    await expect(page.locator('#location')).toHaveText(name);
    await expect(page.locator('#letter')).toBeHidden();
    expect(await page.evaluate(()=>{
      const {trip}=window as any;
      return trip.restore(trip.snapshot());
    })).toBe(true);
  }
  expect(failed).toEqual([]);
});

test('approaching from 185 metres submits the same pagoda geometry as the close-up, without more downloads',async ({page})=>{
  const downloads:string[]=[];
  page.on('request',r=>{if(/\.(?:js|glb)$/.test(r.url()))downloads.push(r.url())});
  const views=await page.evaluate(async()=>{
    const {world,eye,trip}=window as any;
    const site=trip.outer.islands.find((s:any)=>s.id==='pagoda');
    if(!site)return [];
    const seen=new Set();
    const group=world.getObjectByName('pagoda');
    group.traverse((m:any)=>{if(m.isMesh)m.onAfterRender=()=>seen.add(m.uuid)});
    const results=[];
    trip.setMode('photo');
    for(const distance of [185,130,85,65]){
      eye.position.set(site.x,4,site.z+distance);
      seen.clear();
      await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
      results.push([...seen]);
    }
    return results;
  });
  expect(views).toHaveLength(4);
  expect(views[0].length).toBeGreaterThan(0);
  expect(views[0].some(id=>views[3].includes(id))).toBe(true);
  expect(downloads).toEqual([]);
});

test('a wide lens retains the house, sculpture and trees at the oblique fog boundary',async({page})=>{
  await page.setViewportSize({width:980,height:420});
  const views=await page.evaluate(async()=>{
    const {trip,world,eye,THREE}=window as any;
    const draw=async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame)};
    trip.weather('clear');trip.setMode('first');
    await draw();
    eye.rotation.set(0,35*Math.PI/180,0,'YXZ');
    trip.setMode('photo');
    const stone=world.getObjectByName('青年毛泽东艺术雕塑'),garden=world.getObjectByName('大鱼之家');
    let rendered=false;
    const count=(_:any,scene:any,camera:any)=>{if(camera===eye)rendered=true};
    stone.onAfterRender=count;
    const views=[];
    for(const d of [570,545]){
      eye.position.set(145+d,16,-645);rendered=false;
      await draw();
      const point=new THREE.Vector3(145,16,-645);
      const trees:any[]=[];
      world.traverseVisible((o:any)=>{if(o.name==='Grove')trees.push(o)});
      const ray=new THREE.Raycaster(new THREE.Vector3(72.446,20,-657.287),new THREE.Vector3(0,-1,0));
      views.push({rendered,trees:ray.intersectObjects(trees).length,x:point.clone().project(eye).x,
        depth:-point.applyMatrix4(eye.matrixWorldInverse).z});
    }
    stone.onAfterRender=()=>{};
    garden.traverse((m:any)=>{if(m.isMesh)m.onAfterRender=count});
    eye.position.set(-100,6,0);rendered=false;
    await draw();
    return {views,home:rendered};
  });
  for(const view of views.views){
    expect(Math.abs(view.x)).toBeLessThan(1);
    expect(view.depth).toBeLessThan(340);
    expect.soft(view.rendered,'sculpture').toBe(true);
    expect.soft(view.trees,'pine west of the sculpture').toBeGreaterThan(0);
  }
  expect(views.home,'garden').toBe(true);
});

test('the garden roofs reach the clear-weather lens before 350 metres',async ({page})=>{
  const horizon=await page.evaluate(async()=>{
    const {trip,world,eye}=window as any;
    trip.day(2);trip.weather('clear');trip.setMode('photo');
    eye.position.set(-670,32,350);
    const garden=world.getObjectByName('大鱼之家');
    let far=0;
    garden.traverse((mesh:any)=>{
      if(mesh.isInstancedMesh&&mesh.boundingBox.max.y>5&&mesh.boundingBox.min.z<0)
        mesh.onAfterRender=(_:any,scene:any,camera:any)=>{if(camera===eye)far=camera.far};
    });
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    return Math.min(world.fog.far,far);
  });
  expect(horizon).toBeGreaterThan(395);
});

test('fixed light still allows a storm preview and returning to live weather',async ({page})=>{
  await page.locator('#clock').click();
  await expect(page.locator('#weather')).toBeVisible({timeout:5000});
  await page.locator('#weather').selectOption('rain');
  await expect(page.locator('#climate')).toContainText('模拟');
  const sky=()=>page.evaluate(()=>{
    const {lighting,trip}=window as any;
    return {rain:lighting.uniforms.rain.value,period:trip.state.period};
  });
  expect((await sky()).rain).toBeGreaterThan(.6);
  expect((await sky()).period).toBe(1);
  await page.locator('#weather').selectOption('live');
  await expect(page.locator('#climate')).toContainText(/实时|离线/);
  await expect(page.locator('#times')).not.toContainText(/长沙|三亚/);
  expect((await sky()).rain).toBe(0);
});

test('a reader returning from the old Orange Isle resumes on the new landing with the same lens',async ({page})=>{
  const restored=await page.evaluate(()=>{
    const {trip}=window as any;
    const old={...trip.snapshot(),x:130,z:-85,version:3,mode:'first',view:0,period:3,
      van:{x:23.1,z:5.6,yaw:-.42},bank:{x:130,z:-85,yaw:0}};
    if(!trip.restore(old))return null;
    const next=trip.snapshot();
    return {area:trip.outer.region(next.x,next.z),mode:next.mode,period:next.period,valid:trip.restore(next)};
  });
  expect(restored).toEqual({area:'orange',mode:'first',period:3,valid:true});
});

test('legacy garden arrivals face their new activities, preserving a manual pan',async ({page})=>{
  const arrivals=await page.evaluate(()=>{
    const {trip}=window as any;
    const base={...trip.snapshot(),version:3,mode:'first',view:1,dx:.15};
    const oldStops=[['hall',-668,41.5,-.49],['dock',-746,15,-Math.PI/2],['bike',-666,76.6,0],['library',-693,0,-Math.PI/2]] as const;
    return oldStops.map(([id,x,z,yaw])=>{
      trip.travel(id);
      const arrival=trip.snapshot();
      if(!trip.restore({...base,x,z,yaw,trackYaw:yaw}))return null;
      const s=trip.snapshot();
      return [trip.estate.address(s),s.trackYaw===arrival.trackYaw,s.dx];
    });
  });
  expect(arrivals).toEqual([['hall',true,.15],['dock',true,.15],['bike',true,.15],['library',true,.15]]);
});

test('both wheels fit in the portrait first-person view at the south rack',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  const wheels=await page.evaluate(async()=>{
    const {trip,world,eye,THREE}=window as any;
    trip.travel('bike');trip.setMode('first');
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    const bike=world.getObjectByName('bike-supply');
    return bike.children.filter((o:any)=>o.name==='wheel').map((o:any)=>{
      const p=new THREE.Vector3(),vertices=o.geometry.attributes.position;
      let extent=0;
      for(let i=0;i<vertices.count;i++){
        p.fromBufferAttribute(vertices,i).applyMatrix4(o.matrixWorld).project(eye);
        extent=Math.max(extent,Math.abs(p.x),Math.abs(p.y),p.z);
      }
      return extent;
    });
  });
  expect(wheels).toHaveLength(2);
  expect(Math.max(...wheels)).toBeLessThan(1);
});
