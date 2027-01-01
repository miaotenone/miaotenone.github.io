import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const asset = (file:string) => new URL(`../public/assets/island/${file}`, import.meta.url);
const T = runInNewContext(`${readFileSync(asset('three.min.js'), 'utf8')}\nTHREE`);
// Text rasterisation is the only browser operation; transforms, triangulation,
// bounds and ray tests run on the island's actual version of Three.
const inscriptions:string[]=[];
const document = {createElement: () => ({getContext: () => ({
  fillRect() {}, strokeRect() {}, fillText(text:string) { inscriptions.push(text); }, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
  createLinearGradient: () => ({addColorStop() {}}), createRadialGradient: () => ({addColorStop() {}}),
})})};
const scripts = ['coast','former','dong-banks','north-court','landscapes'].map(file => asset(`${file}.js`));
const portrait = runInNewContext(scripts.map(file => readFileSync(file,'utf8')).join('\n') +
  '\n globalThis.islandPortrait', {document, window:{}});

function create(id:string, load?:()=>Promise<unknown>) {
  assert.equal(typeof portrait, 'function', 'missing standalone islandPortrait entry point');
  const site = portrait(T,id,load);
  assert.ok(site.root.isGroup && site.root.position.length()===0);
  site.update(12, .4);
  site.root.updateMatrixWorld(true);
  return site;
}

function clearance(site:any, x:number, z:number) {
  let nearest=Infinity;
  for (const [u,v,r] of site.solid) nearest=Math.min(nearest,Math.hypot(x-u,z-v)-r);
  return nearest;
}

function checkWater(site:any, water:any) {
  const position = water.geometry.attributes.position;
  for (let j=0;j<position.count;j++) {
    const x=position.getX(j), z=position.getZ(j);
    assert.ok(clearance(site,x,z)<.5,`walkable water at ${x},${z}`);
  }
}

for (const [id, x, z, width, back, front] of [
  ['orange',16,38,62,-62,62], ['former',1,12,40,-40,40],
  ['pagoda',0,65,70,-70,70], ['terraces',0,24,120,-105,30],
] as const) {
  test(`${id}: local scenery fits the plot and the photo stop is accessible from the south`, async () => {
    const site = create(id);
    await site.ready;
    const {min,max} = new T.Box3().setFromObject(site.root);
    assert.ok(min.x>=-width && max.x<=width && min.z>=back && max.z<=front, `${min.toArray()} to ${max.toArray()}`);
    assert.ok(site.solid.length>0);
    for (const [u,v,r] of site.solid) assert.ok(Math.abs(u)+r<=width && v-r>=back && v+r<=front && r>0, `${u},${v},${r}`);
    for (let step=z;step<=front;step++) assert.ok(clearance(site,x,step)>1.5, `blocked approach at ${x},${step}`);
    const headroom = new T.Raycaster(new T.Vector3(x,.16,z),new T.Vector3(0,1,0),0,2.5);
    assert.equal(headroom.intersectObject(site.root,true).length,0);
  });
}

test('Orange Isle: the 32 m carving stays in place through a late upgrade and an offline visit', async () => {
  const {promise,resolve} = Promise.withResolvers<unknown>();
  const site = create('orange',()=>promise);
  const statue = site.root.getObjectByName('青年毛泽东艺术雕塑');
  const original=statue.geometry;
  const headSpan=()=>{
    const p=statue.geometry.attributes.position;
    const xs=[];
    for(let i=0;i<p.count;i++){
      const height=statue.position.y+p.getY(i)*statue.scale.y;
      if(height>=18&&height<=28)xs.push(p.getX(i)*statue.scale.x);
    }
    return Math.max(...xs)-Math.min(...xs);
  };
  const initialWidth=headSpan();
  const height = () => new T.Box3().setFromObject(statue,true).max.y;
  assert.ok(Math.abs(height()-32)<.01 && Math.abs(statue.rotation.y-.42)<1e-6);
  assert.ok(new T.Box3().setFromObject(site.root.getObjectByName('橘子洲头 · 基座')).getSize(new T.Vector3()).x>=83);
  // Use the real GLB position data without a network request or an image decoder.
  const glb = readFileSync(asset('orange-isle.glb'));
  const end = 20+glb.readUInt32LE(12), data = JSON.parse(glb.toString('utf8',20,end));
  const accessor = data.accessors[data.meshes[0].primitives[0].attributes.POSITION];
  const offset = end+8+(data.bufferViews[accessor.bufferView].byteOffset||0)+(accessor.byteOffset||0);
  const positions = new Float32Array(glb.buffer,glb.byteOffset+offset,accessor.count*3);
  const geo = new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(positions,3));
  const near = new T.Mesh(geo,new T.MeshStandardMaterial());
  site.root.position.set(-120,0,88);
  site.update(13,0,42);
  resolve({near,far:near});
  await site.ready;
  assert.equal(statue.geometry===original,true,'do not change silhouette in front of a visitor');
  site.update(14,0,380);
  assert.equal(statue.geometry===original,true,'still inside the clear weather horizon');
  site.update(14.5,0,570,true);
  assert.equal(statue.geometry===original,true,'still in the periphery of a wide lens');
  site.update(15,0,490);
  site.root.updateMatrixWorld(true);
  assert.equal(statue.geometry,geo);
  assert.ok(Math.abs(initialWidth-headSpan())<1.5,`fallback head spans ${initialWidth} m`);
  assert.ok(Math.abs(height()-32)<.01 && statue.getWorldPosition(new T.Vector3()).x===-120);
  const offline = create('orange',async()=>{throw Error('offline')});
  await offline.ready;
  assert.ok(Math.abs(new T.Box3().setFromObject(offline.root,true).max.y-32)<.01);
});

test('Orange Isle has planted banks along both shoulders with an unobstructed view of the inscription',async()=>{
  const site=create('orange');
  await site.ready;
  const low=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,3);
  for(const [x,z] of [[-16,21.5],[23,7.6]]){
    low.ray.origin.set(x,3,z);
    const h=low.intersectObject(site.root,true)[0]?.point.y;
    assert.ok(h>.5 && h<2.5,`bare paving at ${x},${z}`);
    assert.ok(clearance(site,x,z)<.7);
  }
  const tablet=site.root.getObjectByName('橘子洲头 · 题字');
  const eye=new T.Vector3(16,1.58,38);
  const sight=new T.Raycaster(eye,tablet.position.clone().sub(eye).normalize());
  assert.equal(sight.intersectObject(site.root,true)[0].object.name,tablet.name);
});

test('Shaoshan: the courtyard opens between two inhabited wings and the lotus pools exclude walkers', () => {
  inscriptions.length=0;
  const site = create('former');
  assert.deepEqual(inscriptions,['故居']);
  const house = new T.Box3().setFromObject(site.root.getObjectByName('故居'),true).getSize(new T.Vector3());
  assert.ok(house.x*house.z>=550 && house.x*house.z<700 && house.y>4 && house.y<8);
  assert.ok(clearance(site,0,0)>1.5);
  for (const [x,z] of [[-10,0],[10,0],[0,-8],[-10,16],[13,16]]) assert.ok(clearance(site,x,z)<0);
  checkWater(site,site.root.getObjectByName('荷塘'));
  // Both end walls must close the roof, even at the top of the gable.
  for (const [x,y] of [[-11.1,5.06],[9.825,4.68]]) for (const dx of [-.08,.08]) {
    // Sample on both sides of the central triangle seam, not along its edge.
    const ray = new T.Raycaster(new T.Vector3(x+dx,y,3.4),new T.Vector3(0,0,-1),0,.4);
    assert.ok(ray.intersectObject(site.root.getObjectByName('故居'),true).length, `open gable at ${x+dx},${y}`);
  }
});

test('Ling Shan Temple pagoda: a 44 m octagon stands on a solid wooded hill', () => {
  const site = create('pagoda');
  const tower = site.root.getObjectByName('岭山寺塔');
  const bounds = new T.Box3().setFromObject(tower,true);
  assert.ok(bounds.min.y>8 && Math.abs(bounds.max.y-bounds.min.y-44)<.02);
  // A regular octagon with a 4.6 m side has an apothem of 5.55 m.
  for (let i=0;i<8;i++) {
    const axis = new T.Vector3(Math.sin(i*Math.PI/4),0,Math.cos(i*Math.PI/4));
    const start = axis.clone().multiplyScalar(12); start.y=bounds.min.y+5;
    const face = new T.Raycaster(start,axis.negate()).intersectObject(tower,true)[0];
    assert.ok(Math.abs(12-face.distance-5.55)<.15);
  }
  assert.ok(clearance(site,0,0)<0);
  for (const [x,z] of [[15,18],[-22,-5],[3,38]]) assert.equal(site.floor(x,z),null);
  for(let z=12;z<=52;z+=.5){
    const ray=new T.Raycaster(new T.Vector3(0,20,z),new T.Vector3(0,-1,0));
    const step=ray.intersectObject(site.root,true)[0];
    assert.ok(Math.abs(step.point.y-site.floor(0,z))<.06,`floating tread at ${z}`);
  }
});

test('Honghe: dozens of level flooded fields span the mountainside behind an impassable bank', () => {
  const site = create('terraces');
  const water = site.root.getObjectByName('梯田水面');
  const size = new T.Box3().setFromObject(water).getSize(new T.Vector3());
  assert.ok(size.x>140 && size.z>60 && size.y>22);
  const levels = new Set<number>();
  const {index,attributes:{position}} = water.geometry;
  for (let i=0;i<(index?.count ?? position.count);i+=3) {
    const y = (j:number) => position.getY(index ? index.getX(j) : j);
    assert.equal(y(i),y(i+1)); assert.equal(y(i),y(i+2));
    levels.add(y(i));
  }
  assert.ok(levels.size>=24);
  for (let x=-64;x<=64;x+=4) for (const z of [-48,-25,-10]) assert.ok(clearance(site,x,z)<0,`hole at ${x},${z}`);
  // From eye level the high bunds conceal the uphill mirrors. Keep a visible
  // expanse of water right at the foot of the slope, below the viewer.
  const eye = new T.Vector3(0,1.8,24);
  for (const x of [-4,0,4]) {
    const ray = new T.Raycaster(eye,new T.Vector3(x,-1.75,-11).normalize());
    const hit = ray.intersectObject(water)[0];
    assert.ok(hit && hit.distance<15, 'no foreground paddy at the photo stop');
    assert.ok(clearance(site,hit.point.x,hit.point.z)<0);
  }
  checkWater(site,water);
});

test('Honghe: walkers can reach the inlets but cannot enter the ridge or either flank', () => {
  const site = create('terraces'), radius = .74;
  const bank = site.root.getObjectByName('梯田田埂');
  for (const [x,z] of [[6.5,-102.25],[-112,-102.25],[112,-102.25],[-115,-51],[115,-51],[-110,14],[110,14]]) {
    const ray = new T.Raycaster(new T.Vector3(x,50,z),new T.Vector3(0,-1,0));
    assert.ok(ray.intersectObject(bank)[0]?.point.y>0, `missing hillside at ${x},${z}`);
    assert.ok(clearance(site,x,z)<radius, `walker under hillside at ${x},${z}`);
  }
  assert.ok(clearance(site,50,.8)>4, 'blocked well before the eastern bank');
  for (const [x,z] of [[50,-4.5],[58,4],[-64,6],[-36,6],[-115.7,-6],[115.7,-6],[-117,-60],[117,-60],[6.5,-104.5]]) {
    assert.ok(clearance(site,x,z)>radius, `invisible bank at ${x},${z}`);
  }
});

test('Honghe: grass and rice take root on the rendered banks and flooded fields', () => {
  const site = create('terraces');
  const ground = ['梯田田埂','梯田水面'].map(name => site.root.getObjectByName(name));
  const blades = site.root.getObjectByName('稻穗').geometry.attributes.position;
  assert.ok(blades.count/9>30000, 'sparse planting');
  // Sample across the full slope. Three blades share each root; its centre
  // is the midpoint of the first blade's base, independent of lean.
  const ray = new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for (let i=0;i<blades.count;i+=9*541) {
    const x=(blades.getX(i)+blades.getX(i+1))/2, z=(blades.getZ(i)+blades.getZ(i+1))/2;
    ray.ray.origin.set(x,50,z);
    const hit = ray.intersectObjects(ground)[0];
    assert.ok(hit && Math.abs(hit.point.y-blades.getY(i))<.05, `detached root at ${x},${z}`);
  }
});
