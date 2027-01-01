import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = (name: string) => readFileSync(`public/assets/island/${name}.js`, 'utf8');
const T = runInNewContext(`${script('three.min')}\nTHREE`);
const { estate, estateWorld, estateRides, makeManor, makeXiaoju } = Function(
  ['coast','estate','estate-rides','xiaoju','manor','estate-world'].map(script).join('\n') +
  '\nreturn { estate:islandEstate, estateWorld, estateRides, makeManor, makeXiaoju }')();
const { stops, floor, origin } = estate;
const walker = (x:number,z:number) => ({ x:origin+x,z,form:'fish',level:0,yaw:0,speed:0,night:0,t:0 });
function ray(root:any, start:number[], direction:number[], length:number) {
  // Raycaster alone also intersects the invisible, unmounted fleet at (0,0).
  const meshes:any[]=[];
  root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)});
  return new T.Raycaster(new T.Vector3(...start),new T.Vector3(...direction).normalize(),0,length).intersectObjects(meshes,false);
}

test('three furnished houses enclose a compact court, with a ground-level study, bedroom, studio and tea room', () => {
  assert.equal(estate.buildings.length,3);
  for (const {x,z,w,d} of estate.buildings) {
    assert.ok(Math.hypot(Math.abs(x)+w/2,Math.abs(z)+d/2)<=42);
    assert.ok(Math.hypot(x,z)<21);
    assert.ok(estate.furniture.some(f => Math.abs(f.x-x)<w/2 && Math.abs(f.z-z)<d/2));
  }
  assert.ok(estate.contains(0,48) && !estate.contains(71,0) && !estate.contains(0,-71));
  for (const id of ['hearth','library','cafe','work','loft']) {
    const {x,z,y} = stops[id];
    assert.equal(estate.room(x,z),id);
    assert.equal(y,0);
    assert.equal(floor(x,z,4.2),null,'no phantom upper floor');
  }
});

test('every landing and every interaction can be reached on foot from the south road', () => {
  const world = estateWorld(T,new T.Scene());
  const actions = new Set(['desk','window','cat','lamp','bed','vinyl','books','paint','tea','scope','sunset','guide']);
  const destinations = new Map(Object.entries(stops));
  for(const {label,landX:x,landZ:z} of estateRides.stations)destinations.set(label,{x,z});
  // Flood from the actual road at less than a body radius, never jumping over a wall.
  const key = (x:number,z:number) => (x+65)*4*512+(z+65)*4;
  const seen = new Set<number>(), queue = [[0,48]];
  for (let i=0; i<queue.length && (destinations.size||actions.size); i++) {
    const [x,z] = queue[i], k = key(x,z);
    if (seen.has(k) || Math.abs(x)>60 || Math.abs(z)>50) continue;
    seen.add(k);
    if (floor(x,z,0,true)!==0) continue;
    actions.delete(world.action(walker(x,z)));
    for (const [id,p] of destinations as Map<string,any>) {
      if (Math.hypot(p.x-x,p.z-z)<.2) destinations.delete(id);
    }
    queue.push([x+.25,z],[x-.25,z],[x,z+.25],[x,z-.25]);
  }
  assert.deepEqual([...destinations.keys()],[]);
  assert.deepEqual([...actions],[]);
  const cues = {hearth:'desk',loft:'bed',library:'books',work:'paint',cafe:'tea',camp:'scope',sunset:'sunset',hall:'guide'};
  for (const [id,{x,z,y}] of Object.entries(stops) as [string,any][]) {
    assert.equal(floor(x,z,y,false),y,id);
    assert.equal(world.address(walker(x,z)),id);
    if (id in cues) assert.equal(world.action(walker(x,z)),cues[id],id);
  }
  for (const id of ['bike','dock']) {
    const state = walker(stops[id].x,stops[id].z);
    state.form = world.toggleRide(state,assert.fail);
    assert.equal(state.form,id==='bike'?'bike':'boat');
    assert.ok(estateRides.canRide(state.form,state.x-origin,state.z));
    assert.equal(world.toggleRide(state,assert.fail),'fish');
    assert.equal(floor(state.x-origin,state.z,0),0);
  }
});

test('the gate opens onto a continuous bridge and porch, and cannot shut on the walker', () => {
  const scene = new T.Scene(), world = estateWorld(T,scene), z = estate.gateZ;
  assert.ok(z>0 && z<stops.home.z && stops.home.z<48);
  // Stop at the actual walking limit on either side, including the leaf sweep.
  const approach = (side:number) => {
    const s=walker(0,z+side*4);
    while(world.ground(origin,s.z-side*.01,0)===0 && Math.abs(s.z-z)>.01)s.z-=side*.01;
    assert.ok(world.gate(s),'no prompt where the walker stops');
    return s;
  };
  const state = approach(1);
  assert.equal(world.ground(origin,z+.52,0),null,'idle walker inside the closed gate');
  assert.ok(state.z-z>=.97 && state.z-z<1.1);
  assert.ok(approach(-1).z<z-2);
  assert.equal(world.ground(origin,z,0),null);
  world.toggle(state);
  assert.equal(world.ground(origin,z,0),null,'doors still swinging');
  world.update(state,state,1);
  world.toggle(walker(0,z));
  assert.ok(world.open);
  scene.updateMatrixWorld();
  const court = scene.getObjectByName('大鱼之家').parent;
  // The 27 cm bridge lamps leave 1.535 m on either side of the centre line.
  for (let x=-.65;x<=.65;x+=.65) {
    for (let v=48;v>=-10;v-=.1) assert.equal(world.ground(origin+x,v,0),0,`${x},${v}`);
    for (const h of [.3,1.6]) assert.equal(ray(court,[origin+x,h,48],[0,0,-1],58).length,0,'invisible barrier');
  }
  assert.equal(world.ground(origin+.8,4.3,0),null,'tail crosses the bridge lamp');
  world.toggle(walker(0,z-1.7));
  assert.ok(world.open,'swing would catch the walker');
  world.toggle(state);
  assert.equal(world.ground(origin,z,0),null);
  assert.equal(estate.nearby(0,z,0,false),undefined);
});

test('the turned walker fits between the real bed, desk, screen and gate at the closest legal stops', () => {
  const scene=new T.Scene(),world=estateWorld(T,scene),s=walker(0,16);
  world.update(s,s,.1);scene.updateMatrixWorld();
  const root=scene.getObjectByName('大鱼之家').parent;
  // Maximum horizontal distance of a posed GLB vertex from the root across
  // idle, walk and run is 0.841 m (the tail, when turning sideways).
  for(const [name,x,z,dx,dz,height] of [
    ['bed',4.55,-14.07,0,-1,.7],['desk',-5.3,-12.9,0,-1,.75],
    ['screen',0,-10,1,0,.72],['gate',.27,16,0,-1,.72]
  ] as const){
    const hit=ray(root,[origin+x,height,z],[dx,0,dz],4)[0];
    assert.ok(hit,`missing ${name}`);
    let distance=0;
    while(distance<hit.distance && world.ground(origin+x+dx*distance,z+dz*distance,0)===0)distance+=.01;
    const gap=hit.distance-distance+.01;
    assert.ok(gap>=.84 && gap<1.06,`${name}: ${gap.toFixed(3)} m of room`);
  }
});

test('the boom clears both the swinging and open gate, its tiled hood, the trees and gallery roof', () => {
  const scene=new T.Scene(), world=estateWorld(T,scene);
  const s=walker(0,14);
  world.toggle(s);
  world.update(s,s,.05);scene.updateMatrixWorld();
  const court=scene.getObjectByName('大鱼之家').parent;
  function clear(x:number,z:number,dx:number,dy:number,dz:number) {
    assert.equal(floor(x,z,0,true),0);
    const offset=new T.Vector3(dx,dy,dz);
    const scale=world.clearance(new T.Vector3(origin+x,1.35,z),offset);
    assert.ok(scale>.1 && scale<1,`boom at ${x},${z} extends past obstacle`);
    assert.equal(ray(court,[origin+x,1.35,z],offset.toArray(),offset.length()*scale).length,0);
  }
  clear(.6,14,0,.25,-4);
  world.update(s,s,1);scene.updateMatrixWorld();
  clear(0,12,4,.24,0);
  clear(-3,17,-6,.5,0);
  clear(7.55,0,0,4,1);
  clear(0,-6.5,.1,4,1);
  clear(0,stops.hall.z,0,5,7);
});

test('furniture, garden walls, columns and planted banks are real solids with open doors between them', () => {
  const {root} = makeManor(T,estate);
  root.updateMatrixWorld();
  for (const {id,x,z} of [...estate.furniture,...estate.fittings]) {
    assert.equal(floor(x,z,0),null,`walk through ${id}`);
    assert.ok(ray(root,[x,3.25,z],[0,-1,0],3.13).length,`invisible ${id} at ${x},${z}`);
  }
  for (const [x,z] of [[4,-8],[9,5],[-9,5],[2.16,-16],[3,1.5],[6,estate.gateZ]]) assert.equal(floor(x,z,0),null);
  for (const [x,z] of [[0,-8],[9,1.5],[-9,1.5],[2.16,-13],[.9,-9]]) assert.equal(floor(x,z,0),0);
  for (const [x,z] of estate.trees) assert.equal(floor(x,z,0),null);
  for (const k of [-1,1]) assert.equal(ray(root,[k*7.5,1.5,0],[0,1,0],3).length>0,true,'missing veranda');
});

test('a reading return can move off a new seat but cannot start inside a desk, a wall or a missing floor', () => {
  // At the study stool the larger turning circle also overlaps the desk.
  const chair = estate.fittings.find(f=>f.id==='stool' && estate.room(f.x,f.z)==='library');
  const spare = estate.nearby(chair.x,chair.z,0,true);
  assert.equal(estate.room(spare.x,spare.z),estate.room(chair.x,chair.z));
  assert.equal(floor(spare.x,spare.z,0),0);
  const desk = estate.furniture.find(f=>f.id==='desk');
  assert.equal(estate.nearby(desk.x,desk.z,0,true),undefined);
  assert.equal(estate.nearby(4,-8,0,true),undefined);
  assert.equal(estate.nearby(stops.library.x,stops.library.z,4.2,true),undefined);
});

test('the follow lens frames a full figure at each house stop, without clipping a wall, partition, or bookshelf', () => {
  const world = estateWorld(T,new T.Scene()), {root} = makeManor(T,estate);
  root.updateMatrixWorld();
  for (const id of ['home','hall','hearth','loft','library','work','cafe','camp']) {
    const {x,z,yaw} = stops[id];
    const pivot = new T.Vector3(origin+x,1.35,z);
    for (const angle of [yaw,yaw+Math.PI/2,yaw+Math.PI,yaw-Math.PI/2]) {
      const boom = new T.Vector3(Math.sin(angle),.192,Math.cos(angle)).normalize().multiplyScalar(5.4);
      boom.multiplyScalar(world.clearance(pivot,boom));
      if (angle===yaw) assert.ok(boom.length()>3.4,`${id} only ${boom.length()}m`);
      assert.equal(ray(root,[x,1.35,z],boom.toArray(),boom.length()).length,0,`${id} angle ${angle}`);
    }
  }
  let previous = 5.4;
  for (let x=.75;x<=2.2;x+=.02) {
    const k = world.clearance(new T.Vector3(origin-x,1.35,-10),new T.Vector3(0,1,5.3));
    assert.ok(Math.abs(k*5.4-previous)<.25,'jump at jamb');
    previous=k*5.4;
  }
});

test('pitching the boom clears the sofa, Xiaoju and the hanging tea lamp without blocking the view above or below', () => {
  const scene=new T.Scene(),world=estateWorld(T,scene),s=walker(-3.34,-12);
  world.update(s,s,.1);scene.updateMatrixWorld();
  const root=scene.getObjectByName('大鱼之家');
  const clipped:string[]=[];
  for(const [name,{x,z,yaw},pitch] of [
    ['sofa',stops.loft,-.08],['cat',{x:-3.34,z:-12,yaw:Math.PI},-.13],
    ['tea lamp',{...stops.cafe,yaw:Math.PI},.49]
  ] as const){
    assert.equal(floor(x,z,0),0);
    const start=new T.Vector3(origin+x,1.35,z);
    const boom=(p:number)=>new T.Vector3(Math.sin(yaw)*Math.cos(p),Math.sin(p),Math.cos(yaw)*Math.cos(p)).multiplyScalar(5.4);
    const offset=boom(pitch),hit=ray(root,start.toArray(),offset.toArray(),5.4)[0];
    assert.ok(hit && hit.distance<3.4,`missing ${name}`);
    if(world.clearance(start,offset)*5.4>=hit.distance)clipped.push(name);
    assert.ok(world.clearance(start,boom(.19))*5.4>3.4,`unnecessary pull-in past ${name}`);
  }
  assert.deepEqual(clipped,[]);
});

test('the outdoor telescope sees north and the sunset eyeline reaches the tidal pool', () => {
  const house = makeManor(T,estate), {root} = house;
  root.updateMatrixWorld();
  const scope = estate.furniture.find(f=>f.id==='scope');
  assert.equal(estate.room(scope.x,scope.z),undefined);
  const camp=stops.camp;
  const across=(scope.x-camp.x)*Math.cos(camp.yaw)-(scope.z-camp.z)*Math.sin(camp.yaw);
  assert.ok(Math.abs(across)>.75,'the walker hides the tripod on arrival');
  for (const dz of [0,-.45]) assert.equal(ray(root,[scope.x,2.2,scope.z-.4],[0,1,dz],28).length,0);
  const {x,z} = stops.sunset;
  assert.equal(ray(root,[x,1.6,z],[-1,0,0],12).length,0);
  assert.equal(floor(x-5,z,0),null);
  const water = () => {
    root.updateMatrixWorld();
    return ray(root,[x-5,5,z],[0,-1,0],6)[0].point.y;
  };
  house.update(1,0,x,z,0);
  const low=water();
  house.act('tide'); house.update(9,0,x,z,0);
  assert.ok(water()>low+.25 && water()<0);
  house.act('resetTide'); house.update(19,0,x,z,0);
  assert.ok(Math.abs(water()-low)<.01);
  assert.ok(estate.water.length>=3);
  for (const ring of estate.water) for (const [u,v] of ring) assert.ok(Math.max(Math.abs(u),Math.abs(v))<70);
});

test('the study and tea counter leave space between the countertop and the hanging blinds', () => {
  const {root}=makeManor(T,estate);
  root.updateMatrixWorld();
  for(const [x,z] of [[-5.3,-17.36],[14.64,-4.25]]) {
    const hits=ray(root,[x,2.6,z],[0,-1,0],2.5);
    assert.ok(hits.length && hits[0].point.y<1.45, 'cupboard blocks the window');
  }
});

test('a flowering branch stands inside a hollow celadon neck, with room for water', () => {
  const {root}=makeManor(T,estate);
  root.updateMatrixWorld();
  const shelf=estate.fittings.find(f=>f.id==='teaShelf');
  const x=shelf.x+shelf.w*.33,z=shelf.z;
  const top=(dx:number,dz:number)=>ray(root,[x+dx,1.465,z+dz],[0,-1,0],.55)[0].point.y;
  for(const k of [-1,1]){
    const water=top(0,k*.047),rim=top(0,k*.079);
    assert.ok(rim>water+.038 && water>1.21,'solid vase neck');
    assert.ok(top(0,k*.13)<rim-.08,'missing shoulder');
  }
});

test('all four bound volumes face the reader and leave room for the wooden back of the shelf', () => {
  const {root}=makeManor(T,estate);
  root.updateMatrixWorld();
  const {x,z}=estate.furniture.find(f=>f.id==='books');
  const volumes=new Set<number>();
  for(let i=0;i<4;i++){
    const hits=ray(root,[x+1,1.4,z-1.16-.078*i],[-1,0,0],1.5);
    const spine=hits[0];
    assert.equal(spine.object.material.name,'书脊');
    volumes.add(Math.floor(spine.uv.x*16));
    const back=hits.find(hit=>hit.point.x<x-.2);
    assert.ok(back,'no backing board behind the books');
  }
  assert.equal(volumes.size,4);
});

test('the bed has a raised roll at the top and a quilt that falls over the sides', () => {
  const {root}=makeManor(T,estate);
  root.updateMatrixWorld();
  const {x,z}=estate.furniture.find(f=>f.id==='bed');
  const cover=(u:number,v:number)=>ray(root,[x+u,1.3,z+v],[0,-1,0],1)[0].point.y;
  assert.ok(cover(0,-.34)>cover(0,.1)+.04,'missing turn-down');
  for(const k of [-1,1]){
    assert.ok(cover(k*1.16,0)<cover(0,0)-.06,'rigid cover');
    assert.ok(cover(k*1.16,0)>.49,'exposed wood');
    for(const side of [-1,1]){
      const curtain=ray(root,[x+k*.94,1.91,z+1+side*.4],[0,0,-side],.65);
      assert.ok(curtain.length,`gaps viewed from ${side} in curtain ${k}`);
    }
  }
});

test('tea sits below a hollow porcelain lip and the open book dips at its binding', () => {
  const {root}=makeManor(T,estate);
  root.updateMatrixWorld();
  const top=(id:string,u:number,v:number)=>{
    const {x,z}=estate.furniture.find(item=>item.id===id);
    return ray(root,[x+u,1.42,z+v],[0,-1,0],.68)[0].point.y;
  };
  const tea=top('tea',-.423,.117);
  assert.ok(tea>.935 && tea<.97,'missing tea');
  assert.ok(top('tea',-.367,.117)>tea+.007,'cup has no rim');
  for(const side of [-1,1]){
    const page=top('desk',side*.12,0);
    assert.ok(page>top('desk',0,0)+.012,'flat book spine');
    assert.ok(page>top('desk',side*.39,0)+.008,'flat page');
  }
});

test('a phone at the tea stop frames both the teapot and the coffee dripper in first person', () => {
  const {x,z,yaw}=stops.cafe;
  const eye=new T.PerspectiveCamera(80,390/844,.06,100);
  eye.position.set(x,1.58,z);eye.rotation.y=yaw;eye.updateMatrixWorld();
  const tea=estate.furniture.find(f=>f.id==='tea');
  for(const [u,y,v] of [[-.81,.96,0],[.59,1.15,-.1]]) {
    const p=new T.Vector3(tea.x+u,y,tea.z+v).project(eye);
    assert.ok(Math.abs(p.x)<.9 && Math.abs(p.y)<.8 && Math.abs(p.z)<1,'drink out of frame');
  }
});

test('the roofs stay in place at the far fog edge, including when approached from the lake', () => {
  const scene = new T.Scene(), world = estateWorld(T,scene);
  scene.fog = new T.Fog(0,60,425);
  const heights = (x:number,z:number) => {
    const s = walker(x,z);
    world.update(s,s,.1); scene.updateMatrixWorld();
    const root = scene.getObjectByName('大鱼之家');
    assert.ok(root?.visible && root.parent.visible,`missing home from ${x},${z}`);
    const scope = estate.furniture.find(f=>f.id==='scope');
    assert.ok(ray(root,[origin+scope.x,4,scope.z],[0,-1,0],3).length,'outdoor telescope disappeared');
    // Compare the surveyed height to a millimetre; ridge tessellation changes with distance.
    return estate.buildings.map(b=>Math.round(ray(root,[origin+b.x,16,b.z],[0,-1,0],13)[0]?.point.y*1000));
  };
  const near = heights(0,10);
  assert.ok(near.every(h=>h>4000));
  function triangles() {
    let total=0;
    scene.getObjectByName('大鱼之家').traverseVisible(mesh=>{
      if(mesh.isInstancedMesh) total+=mesh.count*(mesh.geometry.index??mesh.geometry.attributes.position).count/3;
    });
    return total;
  }
  const detail=triangles();
  assert.deepEqual(heights(380,0),near);
  assert.ok(triangles()<detail*.7,'full close-up tessellation at the horizon');
  assert.deepEqual(heights(0,-420),near);
  assert.deepEqual(heights(0,10),near);
  assert.equal(triangles(),detail);
});

test('paper wraps continuously around the hanging hoops and the bedside switch only darkens its own shade', () => {
  const house = makeManor(T,estate);
  const {x,z}=estate.furniture.find(f=>f.id==='lamp');
  house.update(0,1,x,z+2,0);
  house.root.updateMatrixWorld(true);
  const [u,y,v,s]=estate.lanterns.find(([a,b,c,d,indoor])=>indoor&&a>9);
  const hanging=ray(house.root,[u,y,v+.5],[0,0,-1],.5)[0].object.material;
  const bedside=ray(house.root,[x,1.17,z+.5],[0,0,-1],.5)[0].object.material;
  assert.ok(bedside.emissiveIntensity>0 && hanging.emissiveIntensity>0);
  house.act('lamp');house.update(.1,1,x,z+2,0);
  assert.ok(bedside.emissiveIntensity===0 && hanging.emissiveIntensity>0);
  // The paper between the rims and the two trims at each end must all be
  // continuous. A partially buried hoop makes a broken band of dark wedges.
  for (const band of [-.333,-.303,-.21,.21,.303,.333]) {
    const materials = new Set();
    for (let i=0;i<16;i++) {
      const a=i*Math.PI/24,dx=Math.sin(a),dz=Math.cos(a);
      const hit=ray(house.root,[u+.5*dx,y+band*s,v+.5*dz],[-dx,0,-dz],.5)[0];
      materials.add(hit.object.material);
    }
    assert.equal(materials.size,1,`broken band at ${band}`);
    assert.equal(materials.has(hanging),Math.abs(band)<.3,`missing trim or exposed hoop at ${band}`);
  }
});

test('warm practical lights cover the approach and rooms without jumping when the camera crosses a doorway', () => {
  const house = makeManor(T,estate);
  const lights = house.root.children.filter(l=>l.isPointLight);
  const points = ['desk','lamp','paint','tea'].map(id=>estate.furniture.find(f=>f.id===id));
  const power = ({x,z})=>lights.reduce((sum,l)=>{
    const d=l.position.distanceTo(new T.Vector3(x,.7,z));
    return sum+l.intensity*Math.max(0,1-(d/l.distance)**4)**2/d**l.decay;
  },0);
  for (const f of points) {
    house.update(0,1,f.x,f.z+3,0);
    assert.ok(power(f)>.45,`unlit ${f.id}`);
    if (f.id==='lamp') {
      const on=power(f);
      house.act('lamp');house.update(1,1,f.x,f.z+3,0);
      assert.ok(power(f)<on*.6); house.act('lamp');
    }
  }
  const samples = [...points,{x:0,z:estate.gateZ},{x:0,z:-6}];
  for (const [x,z,dx,dz] of [[0,24,0,-.04],[-20,1.5,.04,0]]) {
    let previous:number[]|undefined;
    for (let i=0;i<=1000;i++) {
      house.update(1,1,x+i*dx,z+i*dz,0);
      const values=samples.map(power);
      if (previous) values.forEach((v,j)=>assert.ok(Math.abs(v-previous![j])<.45,'light jump'));
      previous=values;
    }
  }
});

test('Xiaoju looks at the walker, leans into a stroke, bats at the lure and settles back on the cushion', () => {
  const house = makeManor(T, estate);
  const cat = estate.furniture.find((p:any) => p.id === 'cat');
  const desk = estate.stops.hearth;
  assert.ok(Math.hypot(desk.x-cat.x,desk.z-cat.z) < 3.4, 'out of reach from the desk');
  let time = 0;
  const frames = (n:number,x=0) => {
    for (let i=0;i<n;i++) house.update(time+=1/30,0,desk.x,desk.z,0,cat.x+x,cat.z+1.5);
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
  const cat = makeXiaoju(T);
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
  assert.ok(head.position.x < .025);
  for (let i=0;i<30;i++) pose();
  assert.ok(head.position.x > .025);
  for (let i=0;i<110;i++) pose();
  assert.ok(Math.abs(head.position.x)<.005, 'still leaning after the stroke');
});

function visitXiaoju() {
  const scene = new T.Scene(), world = estateWorld(T,scene);
  const camera = new T.PerspectiveCamera(47,390/844,.06,60);
  world.watch(camera,'cat');
  const update = (t:number) => {
    world.update({...walker(stops.hearth.x,stops.hearth.z),t},camera.position,.05);
    scene.updateMatrixWorld();
  };
  update(0);
  const centre = scene.getObjectByName('小橘').getWorldPosition(new T.Vector3());
  const pick = (v:any) => {
    const {x,y} = v.project(camera);
    assert.ok(Math.abs(x)<1 && Math.abs(y)<1);
    return world.pointCat(camera,x,y,false);
  };
  return { scene, estate:world, camera, update, centre, pick };
}

test('a hand lands on the visible crown, cheek and flank, even as Xiaoju tilts his head', () => {
  const { scene, estate, update, centre, pick } = visitXiaoju();
  const head = scene.getObjectByName('小橘 · 头');
  const face = (x:number,y:number) => pick(head.localToWorld(new T.Vector3(x,y,.11)));
  for (let i=0;i<2;i++) {
    assert.equal(face(.02,.112).region,'crown');
    const cheek = face(-.113,-.05);
    assert.equal(cheek.region,'cheek');
    assert.ok(cheek.x<0 && cheek.y>.31);
    assert.equal(pick(centre.clone().add(new T.Vector3(-.16,.14,.04))).region,'back');
    estate.act('pet',cheek);
    for(let f=0;f<20;f++) update((i*20+f+1)/60);
  }
});

function strokeRig() {
  const cat = makeXiaoju(T);
  let time = 0;
  function advance(frames:number) {
    for(let i=0;i<frames;i++) cat.update(time+=1/60,1/60,0,1.5);
  }
  function touch(x:number,y=.39,region='cheek') { cat.act('pet',{x,y,region,time}); }
  advance(30);
  const part = (name:string) => cat.root.getObjectByName('小橘 · '+name);
  return { cat, advance, touch, head:part('头'), part };
}

test('slow contact invites a nuzzle, a quick swipe flattens the ears and draws the head back, then recovers', () => {
  const slow = strokeRig(), fast = strokeRig();
  const resting = fast.head.position.z;
  for(const [rig,step] of [[slow,6],[fast,1]] as const){
    for(let i=0;i<=6;i++) { rig.advance(step); rig.touch(-.12+i*.027); }
    rig.advance(11);
  }
  assert.ok(slow.head.position.z > resting+.018);
  assert.ok(fast.head.position.z < resting-.015, 'leaned into a startling swipe');
  assert.ok(fast.part('耳').rotation.z > slow.part('耳').rotation.z+.25);
  assert.ok(fast.part('眼').scale.y > slow.part('眼').scale.y+.25);
  fast.cat.act('release');fast.advance(106);
  assert.ok(Math.abs(fast.head.position.z-resting)<.012);
});

test('the same contact height responds to stroke direction and the back arches under a hand', () => {
  const up = strokeRig(), down = strokeRig(), crown = strokeRig(), back = strokeRig();
  for(let i=0;i<=4;i++) {
    up.touch(.095,.31+i*.02);down.touch(.095,.47-i*.02);
    crown.touch(.025,.5+i*.012,'crown');back.touch(.14,.12+i*.014,'back');
    for(const rig of [up,down,crown,back]) rig.advance(6);
  }
  assert.ok(up.head.rotation.x < down.head.rotation.x-.085, 'ignored the direction of the hand');
  assert.ok(crown.head.position.y < up.head.position.y-.03, 'no bow under the palm');
  assert.ok(back.part('背').scale.y > up.part('背').scale.y+.04);
  assert.ok(Math.abs(back.head.position.x)<.025, 'rubbed the cheek for a stroke on the back');
});

test('rhythmic strokes earn a lingering relaxed posture; a stationary hand or jitter does not', () => {
  const gentle = strokeRig(), still = strokeRig(), jitter = strokeRig();
  for(let i=0;i<28;i++) {
    gentle.touch(-.08+.06*Math.cos(i*Math.PI/6));still.touch(-.08);jitter.touch(-.08+.001*(i%2));
    for(const rig of [gentle,still,jitter]) rig.advance(6);
  }
  for(const rig of [gentle,still,jitter]) {rig.cat.act('release');rig.advance(82)}
  assert.ok(gentle.head.position.y < still.head.position.y-.018, 'forgot repeated strokes on release');
  assert.ok(Math.abs(jitter.head.position.y-still.head.position.y)<.006);
  assert.ok(gentle.part('背').scale.y < still.part('背').scale.y-.04);
  gentle.advance(1500);
  assert.ok(Math.abs(gentle.head.position.y-still.head.position.y)<.014, 'never sat up again');
});

test('short reversals do not earn the same trust as smooth passes of equal total length', () => {
  const smooth = strokeRig(), scrub = strokeRig();
  for(let i=0;i<=30;i++){
    smooth.touch(-.13+.02*Math.abs(i%12-6));scrub.touch(-.07+.02*(i%2));
    for(const rig of [smooth,scrub]) rig.advance(6);
  }
  for(const rig of [smooth,scrub]) {rig.cat.act('release');rig.advance(80)}
  assert.ok(smooth.head.position.y < scrub.head.position.y-.016);
});

test('spaced keyboard strokes also relax Xiaoju into kneading with alternate paws', () => {
  const {cat,part,advance} = strokeRig();
  for(let i=0;i<4;i++) {
    cat.act('stroke',{region:i%2?'back':'crown'});
    advance(52);
  }
  let left=0,right=0;
  for(let f=0;f<96;f++){
    const d=part('前爪').position.y-part('左前爪').position.y;
    left=Math.max(left,d);right=Math.max(right,-d);advance(1);
  }
  assert.ok(left>.008 && right>.008, 'the two paws never alternated');
});

test('a feather beyond reach draws a gaze, a low feather meets the near paw and can be pulled free', () => {
  const {cat,head,part,advance} = strokeRig();
  const near = part('左前爪'), far = part('前爪');
  cat.act('play');
  cat.act('lure',{x:.27,y:.52});
  advance(90);
  assert.ok(head.rotation.y>.3, 'ignored a stationary finger');
  assert.ok(near.position.y<.1 && far.position.y<.1, 'paw hanging in midair outside reach');
  cat.act('lure',{x:.14,y:.205});
  let distance = Infinity;
  for(let f=0;f<45;f++) {
    advance(1);
    if(cat.act('mood')==='catch') distance=Math.min(distance,near.position.distanceTo(part('羽毛').position));
  }
  assert.ok(distance<.078, 'claimed a catch without touching the feather, or missed it');
  assert.ok(far.position.y<.065);
  advance(24);
  assert.equal(cat.act('mood'),'catch', 'dropped the feather before the visitor could tug');
  assert.ok(near.position.distanceTo(part('羽毛').position)<.078);
  cat.act('lure',{x:-.25,y:.45});
  advance(24);
  assert.notEqual(cat.act('mood'),'catch');
  assert.ok(head.rotation.y<-.25 && near.position.y<.09);
});

test('a descending lure prompts a crouch before the paw leaves the cushion', () => {
  const {cat,part,head,advance} = strokeRig();
  cat.act('play');cat.act('lure',{x:-.16,y:.48});advance(35);
  const high = head.position.y;
  cat.act('lure',{x:-.16,y:.19});advance(7);
  assert.ok(head.position.y<high-.016 && part('前爪').position.y<.07);
  advance(14);
  assert.ok(part('前爪').position.y>.115 && head.position.y>high-.016);
});

test('the feather can be picked up on the silk, but does not stand in for sleeping fur', () => {
  const {scene,estate,update,pick} = visitXiaoju();
  const feather = scene.getObjectByName('小橘 · 羽毛');
  assert.ok(feather?.visible, 'no resting lure within reach');
  const point = feather.getWorldPosition(new T.Vector3());
  assert.ok(pick(point.clone())?.lure);
  estate.act('nap');update(1);
  assert.ok(!pick(point.clone()));
});

test('an idle kitten looks around and blinks without moving the paws; the eyes stay closed in a nap', () => {
  const {cat,part,head,advance} = strokeRig();
  cat.act('paw',{paw:-1});advance(150);
  let minYaw=0,maxYaw=0,shut=0,partial=0;
  const rest = part('前爪').position.clone();
  for(let i=0;i<720;i++) {
    advance(1);
    minYaw=Math.min(minYaw,head.rotation.y);maxYaw=Math.max(maxYaw,head.rotation.y);
    const opening=part('眼').scale.y;
    if(opening<.1)shut++;
    if(opening>.1&&opening<.9)partial++;
  }
  assert.ok(maxYaw-minYaw>.18, 'gaze stayed fixed');
  assert.ok(shut>1 && shut<54 && partial>6, 'no brief, eased blink');
  assert.ok(part('前爪').position.distanceTo(rest)<.005);
  cat.act('nap');advance(90);
  assert.ok(!part('眼').visible);
  assert.ok(head.position.y<.242 && part('前爪').position.z>rest.z+.04);
});

test('Xiaoju swivels the eyes before the head catches up, and dilates the pupils to hunt', () => {
  const {cat,part,head,advance} = strokeRig();
  const eye = part('眼');
  const idle = eye.rotation.y;
  cat.act('play');cat.act('lure',{x:.27,y:.47});
  advance(4);
  assert.ok(eye.rotation.y > idle+.045, 'eyes locked to the head');
  assert.ok(head.rotation.y < .38);
  const pupil = part('瞳孔');
  const wide = pupil.scale.x;
  cat.act('wake');advance(70);
  assert.ok(wide > pupil.scale.x+.06);
});

test('the cheek, front paws and belly meet the silk in a nap without burying the chin', () => {
  const {cat,part,head,advance} = strokeRig();
  cat.act('nap');advance(120);
  const below = (mesh:any) => new T.Box3().setFromObject(mesh,true).min.y;
  for(let i=0;i<10;i++) {
    cat.root.updateMatrixWorld();
    const chin = below(head);
    assert.ok(chin>.023 && chin<.074, 'floating head or chin in the cushion');
    for(const paw of [part('前爪'),part('左前爪')]) assert.ok(Math.abs(below(paw))<.02);
    assert.ok(Math.abs(below(part('背')))<.025);
    advance(14);
  }
});

test('tapping a visible paw lifts that paw alone, then it comes back down on the cushion', () => {
  const { scene, estate, update, pick } = visitXiaoju();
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

test('a tap at the centre of the sleeping cat keeps hitting fur throughout the breathing cycle', () => {
  const { estate, camera, update } = visitXiaoju();
  estate.act('nap');
  for(let frame=0;frame<120;frame++){
    update(frame/30);
    assert.ok(estate.pointCat(camera,0,0,false),`lost touch at frame ${frame}`);
  }
});

test('a delayed render cannot swallow a tap or a stroke on Xiaoju', () => {
  const { scene, estate, update } = visitXiaoju();
  const paw = scene.getObjectByName('小橘 · 前爪'), head = scene.getObjectByName('小橘 · 头');
  const rest = paw.position.y;
  estate.act('paw',{paw:-1});
  update(.82);
  update(1.64);
  assert.ok(paw.position.y > rest+.095,'missed paw tap on slow frames');
  estate.act('pet',{x:-.12});
  update(3);
  update(4.36);
  assert.ok(head.position.x < -.025,'missed stroke on slow frames');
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
  const { scene, estate, update, centre, pick } = visitXiaoju();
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
test('rain stops under veranda tiles and the gate hood but reaches the moon pond', () => {
  const roofs=estate.shelters||estate.buildings;
  const dry=(x:number,z:number)=>roofs.some((r:any)=>Math.abs(x-r.x)<r.w/2 && Math.abs(z-r.z)<r.d/2 && r.h>2);
  for(const [x,z] of [[0,13],[-7.7,4],[7.7,-1],[0,-6],[-5,-13]])assert.ok(dry(x,z),`rain at ${x},${z}`);
  for(const [x,z] of [[0,3],[3,1],[1,8],[0,17]])assert.ok(!dry(x,z),`missing rain at ${x},${z}`);
});
