import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = (name: string) => readFileSync(`public/assets/island/${name}.js`, 'utf8');
const makeManor = Function(`${script('xiaoju')}\n${script('manor')}\nreturn makeManor`)();
function survey() {
  const path = 'public/assets/island/estate.js';
  assert.ok(existsSync(path), 'Missing continuous floor survey');
  return Function(`${readFileSync(path, 'utf8')}\nreturn islandEstate`)();
}

test('walk through both sides of the hall but not the gate, walls or pond', () => {
  const { floor } = survey();
  assert.equal(floor(0, 64, 0, false), null);
  for (let z = 74; z >= 15; z -= .1) assert.equal(floor(0, z, 0, true), 0);
  assert.equal(floor(3, 45, 0), null);
  assert.equal(floor(0, 5, 0), null);
  assert.equal(floor(0, 0, 0), 0);
  assert.equal(floor(-66, 8, 0), 0);
  assert.equal(floor(-76, 15, 0), 0);
  assert.equal(floor(-76, 10, 0), null);
});

test('the east gangway has a real opening onto the painting deck', () => {
  const estate = survey();
  for (let i = 0; i <= 170; i++) {
    const x = -50 - i / 10;
    assert.equal(estate.floor(x, 0, 0), 0, `gangway blocked at ${x}`);
  }
  assert.equal(estate.floor(-59, 3, 0), null);
  assert.equal(estate.floor(-73, 0, 0), null);
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const { root } = makeManor(T, estate);
  root.updateMatrixWorld();
  for (const height of [.3, 1.6]) {
    const ray = new T.Raycaster(new T.Vector3(-52, height, 0), new T.Vector3(-1, 0, 0), 0, 14);
    assert.equal(ray.intersectObject(root, true).length, 0, 'a wall crosses the gangway');
  }
});

test('the reading and painting cameras clear the stairs and leave room for the walker', () => {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const world = Function(['coast', 'estate', 'estate-world'].map(script).join('\n') + '\nreturn estateWorld')();
  const estate = world(T, new T.Scene());
  for (const id of ['library', 'work']) {
    const {x,y,z,yaw} = estate.stops[id];
    const center = new T.Vector3(x + estate.origin, y + 1.35, z);
    const boom = new T.Vector3(Math.sin(yaw), .192, Math.cos(yaw)).normalize().multiplyScalar(5.4);
    boom.multiplyScalar(estate.clearance(center, boom));
    assert.ok(boom.length() > 3.4, `${id} frames a close-up instead of a full figure`);
    if (id === 'library') assert.ok(x + boom.x > -27.4, 'the return flight blocks the books');
  }
});

test('a low follow camera sees the walker in front of the study and guest room bookcases', () => {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const world = Function(['coast', 'estate', 'estate-world'].map(script).join('\n') + '\nreturn estateWorld')();
  const estate = world(T, new T.Scene());
  const { root } = makeManor(T, survey());
  root.updateMatrixWorld();
  for (const [x,z] of [[34,-1.25],[55.8,-36.45]]) {
    const aim = new T.Vector3(x + estate.origin,1.35,z);
    const offset = new T.Vector3(0,Math.sin(.06),-Math.cos(.06)).multiplyScalar(5.4);
    offset.multiplyScalar(estate.clearance(aim,offset));
    assert.ok(offset.length() > 3.4, 'the walker should still fit in the frame');
    const ray = new T.Raycaster(new T.Vector3(x,1.35,z),offset.clone().normalize(),0,offset.length());
    assert.equal(ray.intersectObject(root,true).length,0,`bookcase blocks the view at ${x},${z}`);
  }
});

test('the star finder sees through the roof and the west terrace ends at a working tide gauge', () => {
  const estate = survey();
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const house = makeManor(T, estate);
  house.root.updateMatrixWorld();
  const ray = (x:number,y:number,z:number,dx:number,dy:number,dz:number) =>
    new T.Raycaster(new T.Vector3(x,y,z), new T.Vector3(dx,dy,dz).normalize(), 0, 14)
      .intersectObject(house.root, true);
  assert.equal(ray(-29,2.2,-38.4,0,1,-.45).length, 0, 'blocked telescope');
  for (let x=-66;x>=-74;x-=.1) assert.equal(estate.floor(x,32,0),0);
  assert.equal(estate.floor(-79,32,0),null);
  assert.equal(ray(-66,1.6,32,-1,0,0).length,0,'closed west wall');
  const water = () => {
    house.root.updateMatrixWorld();
    return ray(-80,5,32,0,-1,0)[0].point.y;
  };
  house.update(1,0,-74,32,0);
  const low = water();
  house.act('tide');
  house.update(9,0,-74,32,0);
  assert.ok(water() > low + .25 && water() < 0);
});

test('climb and descend without snapping between stacked reading rooms', () => {
  const { floor } = survey();
  let y = 0;
  for (let i = 0; i <= 140; i++) {
    y = floor(-32.5, 7 - i / 10, y);
    assert.ok(y != null && Math.abs(y - Math.min(4.2, Math.max(0, (i - 10) * .035))) < .001);
  }
  assert.equal(floor(-27, 0, y), 4.2);
  assert.equal(floor(-27, 0, 0), 0);
  assert.equal(floor(-27, 9, y), null);
  assert.equal(floor(-32.5, 0, 4.2), null);
  for (let i = 0; i <= 140; i++) y = floor(-32.5, -7 + i / 10, y);
  assert.equal(y, 0);
});

test('all mapped landings are clear on the requested floor', () => {
  const { stops, floor } = survey();
  assert.equal(stops.library.y, 4.2);
  for (const { x, z, y, label } of Object.values(stops) as any[]) assert.equal(floor(x, z, y), y, label);
});

test('the hall arrival frames the tea table on a phone and leaves room to walk towards it', () => {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const { stops, floor, fittings, room } = survey();
  const { x, z, yaw } = stops.hall;
  const table = fittings.find((f:any) => f.id === 'low' && room(f.x, f.z) === 'hall');
  const eye = new T.PerspectiveCamera(80, 390/844, .06, 100);
  eye.position.set(x, 1.58, z);
  eye.rotation.y = yaw;
  eye.updateMatrixWorld();
  const pot = new T.Vector3(table.x - .22, .65, table.z).project(eye);
  assert.ok(Math.max(Math.abs(pot.x), Math.abs(pot.y), Math.abs(pot.z)) < 1, 'teapot out of frame');
  for (let i = 0; i <= 30; i++) {
    assert.equal(floor(x - i/10*Math.sin(yaw), z - i/10*Math.cos(yaw), 0), 0, `blocked after ${i/10}m`);
  }
});

test('furniture stops the walker where the room is furnished, without stealing interactions', () => {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const estate = survey();
  const { root } = makeManor(T, estate);
  root.updateMatrixWorld();
  for (const [x, z] of [[-6,38], [6,36], [19,3], [22,-6], [-7,-38], [-3.2,-38.6], [-30.5,32]]) {
    assert.equal(estate.floor(x,z,0), null, `walked through a furnishing at ${x},${z}`);
    const above = new T.Raycaster(new T.Vector3(x,3,z), new T.Vector3(0,-1,0), 0, 2.7);
    assert.ok(above.intersectObject(root,true).length, `invisible obstacle at ${x},${z}`);
  }
  const world = Function(['coast','estate','estate-world'].map(script).join('\n')+'\nreturn estateWorld')()(T, new T.Scene());
  for (const [x,z,action] of [[-6,36,'guide'], [23,2.2,'desk'], [19.5,-1,'window'], [-3.2,-37.6,'lamp'], [-5,-35.8,'bed'], [-29,34,'tea']] as const) {
    assert.equal(estate.floor(x,z,0), 0, `blocked ${action}`);
    assert.equal(world.action({form:'fish',x:estate.origin+x,z,level:0}), action);
  }
  for (const x of [-1.5,1.5]) for (let z=71;z>14;z-=.2) assert.equal(estate.floor(x,z,0), 0);
});

test('the night lights reach both sides of the skywell from the threshold and the desk from behind the walker', () => {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const manor = makeManor(T, survey());
  const lights = manor.root.children.filter((o:any) => o.isPointLight);
  const lit = (x:number,z:number) => lights.some((l:any) => l.intensity > 0 &&
    Math.hypot(l.position.x-x,l.position.z-z) < 3.5 && l.color.r > l.color.b);
  manor.update(0,1,0,52,0);
  assert.ok(lit(0,45), 'the front of the hall goes dark in the approach court');
  // The follow camera can still be outside, looking in through the door.
  manor.update(1,1,0,47.3,0);
  assert.ok(lit(-5,38) && lit(5,38));
  manor.update(2,1,23,6.5,0);
  assert.ok(lit(23,0));
  manor.update(3,1,-5,-32,0);
  assert.ok(lit(-3.2,-38.6));
  manor.act('lamp');
  manor.update(4,1,-5,-32,0);
  assert.ok(!lit(-3.2,-38.6));
});

test('stepping past the hall doorposts in follow view keeps the paving steadily lit', () => {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const scene = new T.Scene();
  const world = Function(['coast','estate','estate-rides','xiaoju','manor','estate-world'].map(script).join('\n')+'\nreturn estateWorld')()(T,scene);
  const paving = new T.Vector3(1.5,.05,37.6);
  function lightAt(x:number,z:number,direction:number) {
    const eye = new T.Vector3(world.origin+x,1.35,z);
    const boom = new T.Vector3(0,Math.sin(.19),direction*Math.cos(.19)).multiplyScalar(5.4);
    const state = {x:eye.x,z,level:0,t:0,night:1,mode:'follow',view:1,form:'fish',yaw:0,speed:0};
    eye.addScaledVector(boom,world.clearance(eye,boom));
    world.update(state,eye,0);
    const lights = scene.getObjectByName('大鱼之家').children.filter((o:any) => o.isPointLight);
    const power = lights.reduce((sum:number,l:any) => {
      const d = l.position.distanceTo(paving);
      return sum + l.intensity * Math.max(0,1-(d/l.distance)**4)**2 / d**l.decay;
    },0);
    return {power,eye:eye.z};
  }
  for (const [z,dir] of [[33,-1],[43,1]]) for (const side of [-1,1]) {
    let previous = lightAt(.87*side,z,dir);
    for(let i=1;i<=84;i++) {
      const x = side*(1.752-.021*Math.abs(42-i));
      const {power,eye} = lightAt(x,z,dir);
      assert.ok(power>1 && Math.abs(power-previous.power)<.45, `light at ${x},${z}: ${previous.power} → ${power}`);
      assert.ok(Math.abs(eye-previous.eye)<.25, `camera jumped at ${x},${z}`);
      previous = {power,eye};
    }
  }
});

test('courtyard light changes gradually along the gate walk and across the side paths', () => {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const manor = makeManor(T, survey());
  const lights = manor.root.children.filter((o:any) => o.isPointLight);
  const samples = [[0,65], [0,56], [0,45], [-6,38], [6,37], [0,31], [-8,18], [7,18]];
  // Measure the light reaching fixed spots on the paving. A source can be
  // reassigned freely while dark, but never jump between two lit rooms.
  function illumination([x,z]:number[]) {
    return lights.reduce((sum:number, light:any) => {
      const d = light.position.distanceTo(new T.Vector3(x,.05,z));
      const falloff = Math.max(0, 1-(d/light.distance)**4)**2;
      return sum + light.intensity * falloff / d**light.decay;
    }, 0);
  }
  function walk(x:number, z:number, dx:number, dz:number, steps:number) {
    let previous:number[] | undefined;
    for (let i=0;i<=steps;i++,x+=dx,z+=dz) {
      manor.update(0,1,x,z,0); // Photography moves the eye with the clock stopped.
      const levels = samples.map(illumination);
      if (x===0 && z>=16 && z<=65) assert.ok(Math.max(...levels)>.25, `both room lights faded at ${z}`);
      if (previous) for (const [j,value] of levels.entries()) {
        assert.ok(Math.abs(value-previous[j])<.45, `light jumped at ${samples[j]} from eye ${x},${z}`);
      }
      previous = levels;
    }
  }
  walk(0,74,0,-.04,1550);
  for (const z of [50,20]) walk(-15,z,.04,0,750);
});

test('Xiaoju looks at the walker, leans into a stroke, bats at the lure and settles back on the cushion', () => {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const estate = survey();
  const house = makeManor(T, estate);
  const cat = estate.furniture.find((p:any) => p.id === 'cat');
  const desk = estate.stops.hearth;
  assert.ok(Math.hypot(desk.x-cat.x,desk.z-cat.z) < 3.4, 'out of reach from the desk');
  let time = 0;
  const frames = (n:number,x=0) => {
    for (let i=0;i<n;i++) house.update(time+=1/30,0,23,6,0,cat.x+x,cat.z+1.5);
    house.root.updateMatrixWorld();
  };
  frames(30,-1.5);
  const head = house.root.getObjectByName('小橘 · 头');
  const paw = house.root.getObjectByName('小橘 · 前爪');
  const pos = (part:any) => part.getWorldPosition(new T.Vector3());
  assert.ok(head.rotation.y < -.2);
  frames(30,1.5);
  assert.ok(head.rotation.y > .2, 'followed the camera rather than the visitor');
  frames(30);
  const idle = pos(head),rest = pos(paw);
  house.act('pet');
  frames(13);
  assert.ok(pos(head).distanceTo(idle) > .035 && pos(paw).distanceTo(rest) < .03);
  house.act('play');
  let reach = 0;
  for(let i=0;i<60;i++){frames(1);reach=Math.max(reach,pos(paw).y-rest.y)}
  assert.ok(reach > .12, 'the paw never leaves the cushion');
  house.act('nap');
  frames(45);
  assert.ok(pos(head).y < idle.y - .12);
  // On the right cheek, a curled tail used to poke through the sleeping face.
  for(let i=0;i<20;i++){
    frames(7);
    const cheek = pos(head).add(new T.Vector3(.18,-.022,.32));
    const ray = new T.Raycaster(cheek,new T.Vector3(0,0,-1),0,.4);
    assert.ok(ray.intersectObject(head.parent,true)[0]?.object===head,'cheek is occluded by the tail');
  }
  house.act('wake');
  frames(55);
  assert.ok(pos(head).distanceTo(idle)<.025 && pos(paw).distanceTo(rest)<.025);
});

test('reversing a stroke lets Xiaoju lean across instead of snapping to the other cheek', () => {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const cat = Function(`${script('xiaoju')}\nreturn makeXiaoju`)()(T);
  const head = cat.kitten.getObjectByName('小橘 · 头');
  let t = 0;
  const pose = () => cat.update(t+=1/60, 1/60, 0, 1.5);
  cat.act('pet', {x:-.12});
  for (let i=0;i<30;i++) pose();
  const left = head.position.x;
  assert.ok(left < -.025);
  cat.act('pet', {x:.12});
  pose();
  assert.ok(Math.abs(head.position.x-left)<.02, 'head jumped in one frame');
  for (let i=0;i<30;i++) pose();
  assert.ok(head.position.x > .025);
  for (let i=0;i<110;i++) pose();
  assert.ok(Math.abs(head.position.x)<.005, 'still leaning after the stroke');
});

function visitXiaoju() {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const world = Function(['coast','estate','estate-rides','xiaoju','manor','estate-world'].map(script).join('\n')+'\nreturn estateWorld')();
  const scene = new T.Scene(), estate = world(T,scene);
  const camera = new T.PerspectiveCamera(47,390/844,.06,60);
  estate.watch(camera,'cat');
  const update = (t:number) => {
    estate.update({x:estate.origin+23,z:2.2,level:0,t,night:0,form:'fish',yaw:0,speed:0},camera.position,.05);
    scene.updateMatrixWorld();
  };
  update(0);
  const centre = scene.getObjectByName('小橘').getWorldPosition(new T.Vector3());
  const pick = (v:any) => {
    const {x,y} = v.project(camera);
    assert.ok(Math.abs(x)<1 && Math.abs(y)<1);
    return estate.pointCat(camera,x,y,false);
  };
  return { T, scene, estate, camera, update, centre, pick };
}

test('tapping a visible paw lifts that paw alone, then it comes back down on the cushion', () => {
  const { T, scene, estate, update, pick } = visitXiaoju();
  const paws = ['小橘 · 前爪','小橘 · 左前爪'].map(name => scene.getObjectByName(name));
  const head = scene.getObjectByName('小橘 · 头');
  let t = 0;
  function frames(n:number) {
    for (let f=0;f<n;f++) update(t+=1/60);
  }
  frames(30);
  assert.ok(!pick(head.getWorldPosition(new T.Vector3())).paw);
  for (const i of [0,1]) {
    const paw = paws[i], other = paws[1-i], rest = paw.position.y;
    estate.act('paw',pick(paw.getWorldPosition(new T.Vector3())));
    frames(19);
    assert.ok(paw.position.y>rest+.095, `${paw.name} stayed on the cushion`);
    assert.ok(Math.abs(other.position.y-rest)<.01, 'both paws lifted');
    if (i===1) estate.act('nap');
    frames(80);
    assert.ok(Math.abs(paw.position.y-rest)<.01, 'paw did not settle');
  }
});

test('Xiaoju settles between visits even when the wide walking view leaves the study', () => {
  const { scene, estate, camera, update } = visitXiaoju();
  const paw = scene.getObjectByName('小橘 · 前爪'), head = scene.getObjectByName('小橘 · 头');
  const rest = paw.position.y;
  let t = 0;
  function revisit() {
    estate.watch(camera,null);
    camera.position.z = 25.31;
    for (let i=0;i<180;i++) update(t+=1/30);
    estate.watch(camera,'cat');
    estate.act('wake');
    update(t+=1/60);
  }
  estate.act('paw',{paw:-1});
  for (let i=0;i<10;i++) update(t+=1/30);
  assert.ok(paw.position.y > rest+.095);
  revisit();
  assert.ok(Math.abs(paw.position.y-rest)<.01, 'paw still raised on the first frame back');
  estate.act('pet',{x:-.12});
  for (let i=0;i<10;i++) update(t+=1/30);
  assert.ok(head.position.x < -.025);
  revisit();
  assert.ok(Math.abs(head.position.x)<.005, 'still leaning into the previous stroke');
});

test('only the sleeping cat can be stroked, not the empty cushion or the put-away feather', () => {
  const { T, scene, estate, update, centre, pick } = visitXiaoju();
  const lure = new T.Vector3(-.32,.46,.336);
  estate.act('play');
  estate.act('lure',lure);
  update(.5);
  estate.act('nap');
  update(2);
  assert.ok(pick(scene.getObjectByName('小橘 · 头').getWorldPosition(new T.Vector3())));
  assert.ok(!pick(centre.clone().add(lure)), 'the hidden feather wakes Xiaoju');
  assert.ok(!pick(centre.clone().add(new T.Vector3(-.34,0,.24))), 'empty silk wakes Xiaoju');
});

test('the opening frustum excludes library furniture behind the fog but still sees the gate', () => {
  const T = runInNewContext(`${script('three.min')}\nTHREE`);
  const estate = survey();
  const house = makeManor(T, estate);
  const camera = new T.PerspectiveCamera(47, 1100 / 620, .22, 55.4);
  camera.position.set(0, 2.37, 79.3);
  camera.lookAt(0, 1.35, 74);
  camera.updateMatrixWorld();
  const frustum = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  house.update(1, 0, 0, 79.3, 0);
  house.root.updateMatrixWorld();
  const point = new T.Matrix4();
  let gate = 0, library = 0;
  house.root.traverseVisible((mesh: any) => {
    if (!mesh.isInstancedMesh || !frustum.intersectsObject(mesh)) return;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, point);
      const x = point.elements[12], z = point.elements[14];
      if (Math.abs(x) < 7 && Math.abs(z - 60) < 5) gate++;
      if (Math.abs(x + 27) < 9 && Math.abs(z) < 9) library++;
    }
  });
  assert.ok(gate > 0);
  assert.equal(library, 0);
});

test('the return flight rises south to the archive, leaving ground level clear', () => {
  const { floor } = survey();
  let y = 4.2;
  for (let i = 0; i <= 140; i++) {
    const z = i / 10 - 7;
    assert.equal(floor(-29, z, 0), 0);
    y = floor(-29, z, y);
    assert.ok(y != null);
  }
  assert.equal(y, 8.4);
  assert.equal(floor(-27, 9, y), null);
  assert.equal(floor(-29, 0, y), null);
  for (let i = 0; i <= 140; i++) y = floor(-29, 7 - i / 10, y);
  assert.equal(y, 4.2);
});

test('moon gates, courtyard walls and trunks leave only real gaps open', () => {
  const { floor } = survey();
  for (const side of [-1, 1]) {
    assert.equal(floor(side * 26, 53, 0), 0);
    assert.equal(floor(side * 22, 53, 0), null);
    assert.equal(floor(side * 12, 58, 0), null);
  }
  assert.equal(floor(8, 22, 0), null);
});

test('the gate, skywell, bridge, reading room and study form one walkable route', () => {
  const { floor } = survey();
  let x = 0, z = 74, y = 0;
  for (const [u, v, height] of [
    [0, 15, 0], [16, 15, 0], [16, 0, 0], [-16, 0, 0], [-16, 11, 0],
    [-27, 11, 0], [-27, 7, 0], [-32.5, 7, 0], [-32.5, -7, 4.2],
    [-23, -7, 4.2], [-23, 0, 4.2], [-23, -7, 4.2], [-32.5, -7, 4.2],
    [-32.5, 7, 0], [-27, 7, 0], [-27, 11, 0], [-16, 11, 0], [-16, 0, 0],
    [16, 0, 0], [16, 9, 0], [27, 9, 0], [27, 2, 0], [23, 2, 0],
  ]) {
    const count = Math.ceil(Math.hypot(u - x, v - z) * 10);
    for (let i = 1; i <= count; i++) {
      const a = x + (u - x) * i / count, b = z + (v - z) * i / count;
      y = floor(a, b, y, true);
      assert.notEqual(y, null, `blocked at ${a},${b}`);
    }
    assert.equal(y, height);
    x = u; z = v;
  }
});
