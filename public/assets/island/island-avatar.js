// Loaded only for a local selection, after the island has installed THREE r160.
import {GLTFLoader} from './GLTFLoader.js';
const T=window.THREE;

function rejectFile(message){
  const error=new Error(message);error.avatarMessage=message;throw error;
}

// Reject references before GLTFLoader starts resolving dependencies. The only
// blob URLs allowed through the manager are created by the loader for BIN images.
const external='请把贴图和模型数据一起嵌入 GLB，不能引用外部文件。';
function localResources(parser){
  return {name:'IslandLocalResources',async beforeRoot(){
    const {buffers=[],images=[],extensionsUsed=[],asset}=parser.json;
    if(asset.version!=='2.0')rejectFile('请选择 GLB 2.0 文件。');
    for(const {uri} of [...buffers,...images]){
      if(uri!==undefined&&(typeof uri!=='string'||!uri.startsWith('data:')))rejectFile(external);
    }
    if(extensionsUsed.includes('EXT_meshopt_compression')){
      const {MeshoptDecoder}=await import('./meshopt.module.js');
      parser.options.meshoptDecoder=MeshoptDecoder;
    }
  }};
}

function release(scenes){
  const resources=new Set(),images=new Set();
  for(const scene of scenes)scene.traverse(node=>{
    if(node.geometry)resources.add(node.geometry);
    if(node.skeleton)resources.add(node.skeleton);
    if(node.isInstancedMesh)resources.add(node);
    if(!node.material)return;
    for(const material of [].concat(node.material)){
      resources.add(material);
      for(const value of Object.values(material))if(value?.isTexture){
        resources.add(value);images.add(value.image);
      }
    }
  });
  for(const item of resources)item.dispose();
  for(const image of images)image?.close?.();
}

// The island supplies locomotion. Remove net horizontal travel per loop, not
// the side-to-side sway or vertical bounce. A sampler may serve several clips.
function inPlace(clip,roots){
  for(const track of clip.tracks){
    if(!roots.has(track.name))continue;
    const {times}=track,last=times.length-1,duration=times[last]-times[0];
    if(!(duration>0))continue;
    const stride=track.getValueSize(),cubic=stride===9;
    const values=track.values=track.values.slice();
    for(const axis of [0,2]){
      // CUBICSPLINE keys contain an incoming tangent, value, outgoing tangent.
      const start=axis+(cubic?3:0),velocity=(values[start+last*stride]-values[start])/duration;
      for(let i=0;i<=last;i++){
        const k=start+i*stride;
        values[k]-=velocity*(times[i]-times[0]);
        if(cubic){values[k-3]-=velocity;values[k+3]-=velocity}
      }
    }
  }
}

const walkPattern=/walk|步行|行走/i,runPattern=/run|sprint|jog|跑/i;

function islandPlayer(mixer,animations,roots){
  function find(pattern,moving=false){
    const clip=animations.find(c=>c.duration>0&&c.tracks.length&&pattern.test(c.name));
    if(!clip)return null;
    if(moving)inPlace(clip,roots);
    return mixer.clipAction(clip);
  }
  const idle=find(/idle|stand|待机|站立/i),walk=find(walkPattern,true),run=find(runPattern,true),hop=find(/jump|跳/i,true);
  const sitting=find(/^sit$/i),actions=[...new Set([idle,walk,run,hop].filter(Boolean))];
  let seated=0;
  if(sitting)sitting.setEffectiveWeight(0).play();
  // The clips were authored for roughly these ground speeds; scaling them by
  // the real speed stops the feet from skating.
  const WALK=1.45,RUN=3.4;
  for(const action of actions)action.setEffectiveWeight(action===idle?1:0).play();
  let wasAir=false;

  function update(dt,time,speed,y=0){
    // Airborne: hand the body to the hop clip, restarted on every takeoff.
    const airborne=y>.04;
    if(airborne&&!wasAir&&hop){hop.reset().play();hop.time=0}
    wasAir=airborne;
    const moving=speed>.08&&(walk||run);
    const target=airborne&&hop?hop:moving?walk||run:idle;
    // Both gaits start on the same foot. Advance a common fraction of their
    // different loop lengths so a Shift transition keeps that foot planted.
    const blend=walk&&run&&walk!==run?T.MathUtils.smoothstep(speed,2.85,3.6):0;
    const walkRate=Math.min(2.2,speed/WALK),runRate=Math.min(1.6,speed/RUN);
    if(walk&&run&&walk!==run){
      const w=walk.getClip().duration,r=run.getClip().duration;
      const cycles=T.MathUtils.lerp(walkRate/w,runRate/r,blend);
      walk.timeScale=cycles*w;run.timeScale=cycles*r;
    }else if(walk)walk.timeScale=walkRate;
    else if(run)run.timeScale=runRate;
    if(hop)hop.timeScale=2.1;
    for(const action of actions){
      let weight=action===target?1:0;
      if(target===walk&&blend)weight=action===walk?1-blend:action===run?blend:0;
      action.weight=seated?weight*(1-seated):T.MathUtils.damp(action.weight,weight,airborne?22:28,dt);
    }
    if(sitting)sitting.weight=seated;
    mixer.update(dt);
  }
  return {animated:actions.length>0,update,seat(value){seated=sitting?value:0},seatWeight:()=>seated};
}

function performancePlayer(mixer,animations,roots){
  const available=animations.filter(c=>Number.isFinite(c.duration)&&c.duration>0&&c.tracks.length&&c.validate());
  const clips=available.map(({name,duration})=>({name:String(name),duration}));
  for(const clip of available){
    if(walkPattern.test(clip.name)||runPattern.test(clip.name))inPlace(clip,roots);
  }

  // Bind by clip object, not label: distinct takes may share a name. Only
  // selected and fading actions need to be running, even in a large library.
  const active=new Set();
  let current,remaining=0;
  function play(index){
    if(!Number.isInteger(index)||!available[index])return;
    const action=mixer.clipAction(available[index]);
    if(action===current)return;
    if(!active.has(action)){
      action.reset().setLoop(T.LoopRepeat,Infinity).setEffectiveWeight(0).play();
      active.add(action);
    }
    current=action;remaining=.18;
  }
  function update(dt){
    if(remaining>0){
      // Blend from the current weights so a fast second selection doesn't pop.
      const t=Math.min(1,dt/remaining);
      for(const action of active){
        action.weight=T.MathUtils.lerp(action.weight,action===current?1:0,t);
        if(t===1&&action!==current){action.stop();active.delete(action)}
      }
      remaining-=dt;
    }
    mixer.update(dt);
  }
  play(0);
  return {clips,play,update};
}

function prepare({scene,scenes,animations},name,createPlayer){
  if(!scene)rejectFile('文件中没有可用的场景，请选择其他 GLB。');
  const roots=new Set();
  let hasMesh=false;
  scene.traverse(node=>{
    if(node.parent===scene||node.isBone&&!node.parent.isBone)roots.add(`${node.name||node.uuid}.position`);
    if(node.isLight)node.visible=false;
    if(node.isMesh&&node.geometry.attributes.position?.count){
      hasMesh=true;node.castShadow=true;
    }
  });
  if(!hasMesh)rejectFile('文件中没有可见的模型，请选择其他 GLB。');

  const mixer=new T.AnimationMixer(scene),player=createPlayer(mixer,animations,roots);
  mixer.update(0);

  // Fit the posed meshes, including skinning. Keep the authored scene transform
  // intact so animation tracks cannot overwrite the grounding or island heading.
  scene.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(scene,true),size=box.getSize(new T.Vector3());
  if(!Number.isFinite(size.x+size.y+size.z)||size.y<1e-6)rejectFile('无法确定模型高度，请检查模型尺寸。');
  const root=new T.Group(),scale=1.85/size.y;
  root.scale.setScalar(scale);
  box.getCenter(root.position);root.position.y=box.min.y;root.position.multiplyScalar(-scale);
  root.add(scene);

  function dispose(){
    mixer.stopAllAction();mixer.uncacheRoot(scene);release(scenes);
  }
  return {name,root,...player,dispose};
}

async function loadLocal(file,createPlayer){
  if(!/\.glb$/i.test(file.name)||file.size<20)rejectFile('请选择完整的 .glb 文件。');
  if(file.size>64*1024*1024)rejectFile('请选择不超过 64 MB 的 GLB 文件。');
  const data=await file.arrayBuffer(),header=new DataView(data);
  if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==data.byteLength){
    rejectFile('请选择完整的 GLB 2.0 二进制文件。');
  }
  let failed=false;
  const manager=new T.LoadingManager();
  manager.setURLModifier(url=>{
    if(!url.startsWith('blob:')&&!url.startsWith('data:'))rejectFile(external);
    return url;
  });
  // r160 tolerates missing textures and only revokes successful image URLs.
  manager.onError=url=>{failed=true;if(url.startsWith('blob:'))URL.revokeObjectURL(url)};
  const gltf=await new GLTFLoader(manager).register(localResources).parseAsync(data,'');
  try{
    if(failed)rejectFile('贴图读取失败，请检查嵌入的图片。');
    return prepare(gltf,file.name,createPlayer);
  }catch(error){release(gltf.scenes);throw error}
}

export async function loadAvatar(file){
  return loadLocal(file,islandPlayer);
}

export async function loadPerformance(file){
  return loadLocal(file,performancePlayer);
}
