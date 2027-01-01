import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = (file: string) => readFileSync(new URL(`../public/assets/island/${file}.js`, import.meta.url), 'utf8');
const {coast, places} = runInNewContext(`${source('coast')}\n${source('outer-isles')}\n({coast:islandCoast,places:outerIsles()})`);

test('the broad D coast tapers in the east and has a continuous walkable heart', () => {
  for (let z=-600;z<=600;z+=20) assert.ok(coast.land(-630,z));
  for (const z of [-620,620]) assert.ok(!coast.land(575,z));
  assert.ok(coast.land(700,0) && !coast.land(950,0));
  for (let z=-170;z<=170;z+=5) for (let x=-180;x<=180;x+=5) assert.ok(coast.land(x,z));
});

test('the four excursions occupy separate reaches of the island with room for a clear approach', () => {
  const points = [[-670,0]];
  assert.deepEqual(Array.from(places.islands, (o:any)=>o.id).sort(), ['former','orange','pagoda','terraces']);
  for (const site of places.islands) {
    const {x,z,shot} = site;
    for (const [u,v] of points) assert.ok(Math.hypot(x-u,z-v)>440, `crowded stop: ${site.id}`);
    points.push([x,z]);
    assert.ok(coast.land(x,z) && coast.land(shot.x,shot.z));
    assert.equal(places.region(shot.x,shot.z),site.id);
    assert.ok(!coast.road(x,z,8),`road through ${site.id}`);
    assert.ok(coast.roads[0].some(([a,b]:number[])=>Math.hypot(a-shot.x,b-shot.z)<70));
  }
});

test('the driving circuit returns to the south drive without gaps, water crossings or traffic inside the home', () => {
  const ring=coast.roads[0];
  assert.deepEqual(ring.at(-1),ring[0]);
  assert.ok(coast.road(-670,48));
  for (let z=-30;z<=35;z++) for (let x=-700;x<=-640;x+=2) assert.ok(!coast.road(x,z));
  for (const road of coast.roads) for (let i=1;i<road.length;i++) {
    const [a,b]=road[i-1], [u,v]=road[i];
    for (let j=0;j<10;j++) {
      const x=a+(u-a)*j/10,z=b+(v-b)*j/10;
      assert.ok(coast.road(x,z) && coast.land(x,z), `gap at ${x}, ${z}`);
      assert.ok(!places.atStone(x,z,4));
    }
  }
});

test('the headland supports the whole stone and walkers slide around both ends', () => {
  const {x,z}=places.islands.find((o:any)=>o.id==='orange');
  for (let u=-42;u<=42;u++) for (let v=-21;v<=21;v+=3) assert.ok(coast.land(x+u,z+v));
  for (const side of [-1,1]) {
    const body={x:x+side*41.5,z:z-side*9};
    assert.ok(places.atStone(body.x,body.z,.74,body));
    assert.ok(Math.abs(body.x-x-side*42.24)<.001);
    assert.ok(!places.atStone(body.x,body.z,.73));
  }
  assert.ok(!places.atStone(x+16,z+38,1));
});

test('panning past Orange Isle and back reuses the distant pines but a long drive releases them',()=>{
  const T=runInNewContext(`${source('three.min')}\nTHREE`),world=coast.build(T);
  const eye=new T.PerspectiveCamera(68,980/420,.06,500);
  eye.position.set(715,16,-645);
  function turn(degrees:number){
    eye.rotation.y=degrees*Math.PI/180;
    eye.updateMatrixWorld();
    const lens=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
    world.populate(eye.position.x,eye.position.z,430,lens);
    return world.children.filter((o:any)=>o.name==='Grove');
  }
  const ray=new T.Raycaster(new T.Vector3(72.446,20,-657.287),new T.Vector3(0,-1,0));
  const pine=ray.intersectObjects(turn(35))[0].object;
  let disposed=0;
  pine.geometry.addEventListener('dispose',()=>disposed++);
  turn(0);
  assert.ok(ray.intersectObjects(turn(35))[0].object.geometry===pine.geometry,'rebuilt a grove on the return pan');
  assert.equal(disposed,0);
  world.populate(-670,48,315);
  world.populate(-350,575,315);
  assert.equal(disposed,1);
});

test('the public beach is clear of trunks and the pine line has passable gaps between the trees', () => {
  const T=runInNewContext(`${source('three.min')}\nTHREE`);
  const world=coast.build(T);
  world.populate(790,0,160);
  const trees=world.children.filter((o:any)=>o.name==='Grove');
  const ray=new T.Raycaster(new T.Vector3(0,18,0),new T.Vector3(0,-1,0),0,18);
  for(let x=787;x<=794;x+=.5)for(let z=-6;z<=6;z+=.5){
    ray.ray.origin.set(x,18,z);
    assert.ok(!ray.intersectObjects(trees).length,`canopy on the wet beach: ${x},${z}`);
  }
  const trunks=coast.trunks.filter(([x,z]:number[])=>x>690 && Math.abs(z)<80);
  assert.ok(trunks.length>10);
  for(const [x,z,r] of trunks){
    assert.ok(r>0 && r<.6 && !coast.road(x,z,r+1));
    ray.ray.origin.set(x,18,z);
    assert.ok(ray.intersectObjects(trees).length,`invisible collision at ${x},${z}`);
  }
});

test('the four walks have planted shoulders but keep clear sightlines and a walkable centre from the lane',()=>{
  const T=runInNewContext(`${source('three.min')}\nTHREE`);
  const world=coast.build(T);
  // Surveyed road junctions and photo landings, in metres.
  for(const [x,z,u,v] of [[152.424,-567.152,161,-607],[495,170,495,112],[-350,619,-349,575],[-485,-393,-485,-417]]){
    world.populate(x,z,120);
    const trees=world.children.filter((m:any)=>m.name==='Grove');
    const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len;
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(dx,0,dz),0,len);
    for(const offset of [-.85,0,.85])for(const h of [.24,1.45,2.1]){
      ray.ray.origin.set(x-dz*offset,h,z+dx*offset);
      assert.equal(ray.intersectObjects(trees).length,0,`blocked approach from ${x},${z}`);
    }
    const down=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,18);
    for(const side of [-1,1]){
      const trunks=coast.trunks.filter(([a,b]:number[])=>{
        const along=(a-x)*dx+(b-z)*dz,across=side*((b-z)*dx-(a-x)*dz);
        return along>0 && along<len && across>0 && across<30;
      });
      assert.ok(trunks.length,`bare verge on side ${side} of ${x},${z}`);
      for(const [a,b,r] of trunks){
        assert.ok(!coast.road(a,b,r+1) && Math.abs((b-z)*dx-(a-x)*dz)>r+1.5);
        down.ray.origin.set(a,18,b);
        assert.ok(down.intersectObjects(trees).length,`invisible trunk at ${a},${b}`);
      }
      const low=new T.Raycaster(new T.Vector3(),new T.Vector3(-side*dz,0,side*dx),1.4,8);
      let growth=0;
      for(let i=6;i<len-4;i++){
        low.ray.origin.set(x+i*dx,.17,z+i*dz);
        if(low.intersectObjects(trees).length)growth++;
      }
      assert.ok(growth>=4,`bare path edge on side ${side} of ${x},${z}`);
    }
  }
});

test('the road bend facing Orange Isle has a clear view of the inscription and face',()=>{
  const T=runInNewContext(`${source('three.min')}\nTHREE`);
  const world=coast.build(T);
  world.populate(173,-565,120);
  const trees=world.children.filter((m:any)=>m.name==='Grove');
  const eye=new T.Vector3(173,1.45,-565);
  for(const [x,y,z] of [[150,1.38,-630],[139,22,-645],[145,22,-645],[151,22,-645]]){
    const delta=new T.Vector3(x,y,z).sub(eye),length=delta.length();
    const hits=new T.Raycaster(eye,delta.normalize(),0,length).intersectObjects(trees);
    assert.ok(!hits.length,`obscured at ${hits[0]?.point.toArray()}`);
  }
});

test('the open sea reaches the beach but never floods the courtyard, boat pond or tide staff',()=>{
  const T=runInNewContext(`${source('three.min')}\nTHREE`);
  const world=coast.build(T),sea=world.getObjectByName('Sea');
  sea.position.y=-.12;
  world.updateMatrixWorld();
  const wet=(x:number,z:number)=>new T.Raycaster(new T.Vector3(x,3,z),new T.Vector3(0,-1,0)).intersectObject(sea).length>0;
  for(const [x,z] of [[-670,2],[-704,6.5],[-706,28],[0,0]])assert.ok(!wet(x,z),`flooded ${x},${z}`);
  for(const [x,z] of [[796,0],[-908,30],[0,1050],[0,-1030]])assert.ok(wet(x,z),`dry sea: ${x},${z}`);
});

test('hills support the camera on the rendered surface and keep the roads and landings level', () => {
  const T=runInNewContext(`${source('three.min')}\nTHREE`);
  const world=coast.build(T);
  world.updateMatrixWorld();
  function height(x:number,z:number) {
    const ray = new T.Raycaster(new T.Vector3(x,300,z),new T.Vector3(0,-1,0));
    return ray.intersectObject(world,true)[0]?.point.y ?? -Infinity;
  }
  assert.ok(height(960,0)<0);
  // The tide reaches a sloping strip of sand instead of meeting a vertical
  // wall. Check the actual triangles at the east beach, below the high mark.
  const shelf = [795,796,797,798,799].map(x=>height(x,0));
  assert.ok(shelf[0]>-.12 && shelf[4]<-.73 && shelf[2]<-.2 && shelf[2]>-.66, `shore: ${shelf}`);
  const hill=height(-110,-170);
  assert.ok(hill>30 && Math.abs(coast.elevation(-110,-170)-hill)<.01);
  for (const path of coast.roads) for (const [x,z] of path) assert.equal(coast.elevation(x,z),0);
  for (const {shot} of places.islands) assert.equal(coast.elevation(shot.x,shot.z),0);
  // A long drive must release distant trees, but never regrow trees differently on return.
  function grove(x:number,z:number) {
    world.populate(x,z,315);
    return world.children.filter((m:any)=>m.name==='Grove').map((m:any)=>m.geometry.attributes.position.getX(0)).sort();
  }
  const west=grove(-620,30);
  assert.ok(west.length>3);
  let released=0;
  world.traverse((node:any)=>node.geometry?.addEventListener('dispose',()=>released++));
  grove(680,80);
  assert.ok(released>0);
  assert.deepEqual(grove(-620,30),west);
});
