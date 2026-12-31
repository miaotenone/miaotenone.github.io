// A courtyard / B chase camera / C navigating from a map.
function driveIsland(T,canvas,hud,walker,loadMonument,prepareLake){
  const controller=new AbortController(),signal=controller.signal;
  const {sin,cos,min,max,abs,PI,exp,hypot}=Math,V=T.Vector3;
  const clamp=(v,lo,hi)=>min(hi,max(lo,v)),lerp=(a,b,u)=>a+(b-a)*u,follow=(a,b,k,dt)=>lerp(a,b,1-exp(-dt*k));
  const blend=(d,inner,span)=>{const u=clamp((d-inner)/span,0,1);return 1-u*u*(3-2*u)};
  const bearing=(a,b)=>((a-b+PI)%(2*PI)+2*PI)%(2*PI)-PI;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.22,420);
  const environment=islandEnvironment({signal});
  const light=printLight(T,scene,camera,canvas,signal),van=mailvan(T);
  const estate=estateWorld(T,scene,environment),outer=outerIsles(T),parcels=[],dark={value:0};
  const {bounds}=islandCoast;
  const nearLake=(x,z,pad=0)=>abs(x)<=180+pad&&abs(z)<=170+pad;
  // The west bridge belongs to the mainland, even above the lake bed.
  const lakeFloor=(x,z)=>nearLake(x,z)&&!islandCoast.land(x,z);
  // Missing lake geometry is unknown, distinct from open water (-1).
  const terrain=(x,z)=>islandCoast.land(x,z)?1:nearLake(x,z)?isle?.surface(x,z):-1;
  const allowed=(x,z)=>terrain(x,z)===1;
  let isle,house,loadingLake,retryAt=0,lakeHintAt=0;
  scene.add(van.root);
  function lake(){
    if(isle)return Promise.resolve();
    return loadingLake??=prepareLake().then(terrain=>{
      if(signal.aborted)return;
      const cove=makeCove(T,scene,light.sun,light.mountains,{load:loadMonument,onReady:cutaway},terrain);
      house=posthouse(T);scene.add(house.root);house.root.position.set(cove.studio.x,0,cove.studio.z);
      house.root.traverse(cutaway);
      for(const o of cove.yard.children)if(!o.isGroup||!cove.parcels.some(p=>p.root===o))o.traverse(cutaway);
      for(const p of cove.parcels){p.shadow=contact(1.93*p.s,1.73*p.s,.59);parcels.push(p)}
      cove.thinCrowns(light.low);indexSolids(cove.solid);isle=cove;
      refresh=true;
    }).finally(()=>{loadingLake=null});
  }
  function surroundings(eye,dt){
    const {x,z}=eye.position,close=nearLake(x,z,135);
    if(close&&!isle&&!loadingLake&&state.t>=retryAt){
      lake().catch(()=>{retryAt=state.t+15;hud.notify('内湖载入失败，稍后重试。')});
    }
    estate.update(state,eye.position,dt);dark.value=state.night;
    if(isle){
      isle.yard.visible=house.root.visible=close;
      light.setRiver(close?isle.reflect:null);
      if(close){
        house.update(state.t,state.night);isle.step(state.t,state.night,x,z);isle.swim(state);
        isle.cull(eye,x,z);
      }
    }
  }
  const car=van.root,keys=new Set(),shoal=makeShoal(T),{orca}=shoal;
  // Movement and visibility belong to the walker, independent of its outfit.
  const person=new T.Group();
  let avatar=null;
  person.add(walker.root);
  scene.add(orca,person);
  // Both rigs are direct children of the scene. Resume a full hierarchy update
  // on the first visible frame, including the warm-up and both sides of a morph.
  for(const rig of [orca,person]){
    const update=rig.updateMatrixWorld;
    rig.updateMatrixWorld=function(force){if(this.visible)update.call(this,force)};
  }
  function setAvatar(next){
    if(avatar){person.remove(avatar.root);avatar.dispose()}
    avatar=next;walker.root.visible=!avatar;
    if(avatar)person.add(avatar.root);
  }
  let contextLost=false;
  const state={mode:'follow',view:0,period:0,t:0,dx:0,dy:0,zoom:1,x:0,z:0,y:0,level:0,yaw:0,speed:0,night:0,show:true,
    // The dialog's close event can arrive after the next pointer press.
    get paused(){return contextLost||!!hud.reading}
  };
  const spot=new T.SpotLight(0xffcc78,22,10,.55,.62,1.54);
  spot.position.set(0,.84,-1.71);spot.target.position.set(0,-.18,-5.24);car.add(spot,spot.target);
  // Keep the van visible through nearby canopies and the back of the posthouse.
  // Feather the cutaway in view space, so there is no second render of the scene.
  const focus={value:new V()},onFoot={value:false},clearDepth={value:.92},seen=new Set();
  const sightMask={value:new T.Vector3(1,1,.34)};
  // In r160 the first direct-light loop is for point lights. Three computes
  // visibility after attenuation, so fragments beyond each lantern's range
  // can skip the BRDF without changing the light count or its falloff.
  const lighting=T.ShaderChunk.lights_fragment_begin;
  const pointStart=lighting.indexOf('getPointLightInfo( pointLight');
  const direct=lighting.indexOf('RE_Direct(');
  const localLighting=pointStart>=0&&direct>pointStart&&direct<lighting.indexOf('#pragma unroll_loop_end',pointStart)
    ?lighting.replace('RE_Direct(', 'if ( directLight.visible ) RE_Direct('):lighting;
  function cutaway(o,parked=false){
    const m=o.material;
    if(!m||seen.has(m)||m.isShaderMaterial||m.transparent)return;
    seen.add(m);
    const previous=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey(),mapped=m.map&&!m.vertexColors&&!m.userData.cutaway;
    m.onBeforeCompile=(shader,renderer)=>{
      previous(shader,renderer);
      if(m.isMeshStandardMaterial)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',localLighting);
      // The fog behind a bank is also the reflected sky. A fully opaque,
      // paper-coloured silhouette here would be brighter than that reflection.
      shader.uniforms.mistStart=light.mistStart;
      shader.fragmentShader='uniform float mistStart;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
        #if defined(USE_FOG) && !defined(FOG_EXP2)
          float haze=smoothstep(fogNear,fogFar,vFogDepth);
          vec3 mist=fogColor*vec3(.51,.58,.66);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,mist,.69*haze);
          gl_FragColor.a=1.-smoothstep(mistStart,fogFar,vFogDepth);
        #endif`);
      if(mapped)return;
      Object.assign(shader.uniforms,{focus,onFoot,clearDepth,sightMask});
      shader.vertexShader='varying vec3 rel;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        rel=mvPosition.xyz;`);
      const foreground=parked?'onFoot && rel.z>focus.z+.24':'rel.z>focus.z+clearDepth && cameraPosition.y+(vec4(rel,0.)*viewMatrix).y>sightMask.z';
      shader.fragmentShader='uniform float clearDepth;uniform vec3 focus,sightMask;uniform bool onFoot;varying vec3 rel;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        #ifdef BANK
          // The swimmer's tail can trail three metres behind its centre, on either side of the focal plane.
          if(sightMask.z<0. && rel.z>focus.z-2.1){
            float radius=length(rel.xy*focus.z/rel.z-focus.xy);
            float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(radius<3.25 || grain>smoothstep(3.25,3.72,radius))discard;
          }
        #endif
        if(${foreground}){
          // Only clear the walker's silhouette. A circular opening sized for
          // the van also erased lamps and bridge posts beside her shoulders.
          vec2 gap=rel.xy*focus.z/rel.z-focus.xy;
          // Nearby props need a tight edge. A pole a whole street in front
          // of her can span the screen and needs the wider foreground mask.
          float narrow=${parked?'0.':'onFoot?smoothstep(.20,.48,rel.z/focus.z)*(1.-smoothstep(4.,10.,rel.z-focus.z)):0.'};
          float rad=length(gap*vec2(1.+narrow,1.)*sightMask.xy);
          // Guarantee an open sightline even when the camera is inside a wall.
          // Widen it as the near plane approaches, feather only the outer rim.
          float width=${parked?'1.0':'1.08+.034*min(14.,-focus.z)'};
          width+=max(0.,-focus.z)*.87*(1.-smoothstep(.06,${parked?'.21':'.35'},rel.z/focus.z));
          if(rad<width)discard;
          float stipple=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(stipple>smoothstep(width,width+${parked?'.28':'.49-.24*narrow'},rad))discard;
        }`);
    };
    m.customProgramCacheKey=()=>key+(mapped?'shore':parked?'parked':'portal');
  }
  car.traverse(o=>cutaway(o,true));
  // Soft point of contact below the chassis and the scattered packets.
  const paper=document.createElement('canvas');paper.width=paper.height=96;
  const ctx=paper.getContext('2d');ctx.filter='blur(8px)';ctx.fillStyle='#fff';ctx.fillRect(14,13,68,70);
  const smudge=new T.CanvasTexture(paper),plane=new T.PlaneGeometry(1,1);
  function contact(w,d,a){
    const m=new T.Mesh(plane,new T.MeshBasicMaterial({color:0x230d38,transparent:true,opacity:a,depthWrite:false,map:smudge}));
    m.scale.set(w,d,1);m.rotation.x=-PI*.5;m.rotation.order='YXZ';scene.add(m);return m;
  }
  const shadow=contact(3.15,4.91,.75),fishShadow=contact(2.7,3.16,.58);
  const foot=document.createElement('canvas');foot.width=foot.height=96;
  const brush=foot.getContext('2d'),falloff=brush.createRadialGradient(48,48,0,48,48,48);
  falloff.addColorStop(0,'white');falloff.addColorStop(.32,'rgba(255,255,255,.66)');falloff.addColorStop(1,'rgba(255,255,255,0)');
  brush.fillStyle=falloff;brush.fillRect(0,0,96,96);
  fishShadow.material.map=new T.CanvasTexture(foot);fishShadow.material.color.set(0x1b1510);
  // Droplets, wheel dust and contact flecks share one draw. Keep trajectories
  // in world space so the spray follows the curve of a turn.
  const puffs=Array.from({length:44},()=>({pos:new V(),tint:new T.Color(),life:0}));
  const cloud=new T.BufferGeometry(),pixelHeight={value:canvas.height};
  function stream(name,size){
    const attr=new T.BufferAttribute(new Float32Array(puffs.length*size),size).setUsage(T.DynamicDrawUsage);
    cloud.setAttribute(name,attr);return attr;
  }
  const positions=stream('position',3),tones=stream('tint',4),sizes=stream('diameter',1);
  const spray=new T.Points(cloud,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixelHeight,dark},
    vertexShader:`attribute vec4 tint;attribute float diameter;uniform float pixelHeight,dark;varying vec4 pigment;
      void main(){vec4 eye=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(.5*diameter*pixelHeight*projectionMatrix[1][1]/max(.1,-eye.z),1.,58.);
        pigment=vec4(tint.rgb*(1.-.66*dark),tint.a);}`,
    fragmentShader:`varying vec4 pigment;void main(){vec2 uv=gl_PointCoord-.5;float d=length(uv);
      float halo=1.-smoothstep(.02,.5,d),spark=1.-smoothstep(.02,.14,length(uv+vec2(.09,.11)));
      gl_FragColor=vec4(pigment.rgb+spark*.42,pigment.a*(halo+.35*spark));}`
  }));
  spray.frustumCulled=false;spray.visible=false;scene.add(spray);
  let ip=0;
  function puff(x,y,z,color,size,lift){
    const p=puffs[ip++%puffs.length];p.life=1;p.size=size;p.tint.setHex(color);p.pos.set(x,y,z);p.wet=y<0;
    p.vx=Math.random()*2-1;p.vz=Math.random()*2-1;p.vy=lift;
  }
  function drawSpray(){
    let i=0;
    for(let j=0;j<puffs.length;j++){
      const p=puffs[j];if(p.life<=0)continue;
      positions.setXYZ(i,p.pos.x,p.pos.y,p.pos.z);
      tones.setXYZW(i,p.tint.r,p.tint.g,p.tint.b,p.life*(p.wet?.86:.52));
      sizes.setX(i,p.size*(1-p.life*.74));i++;
    }
    spray.visible=i>0;
    if(i){cloud.setDrawRange(0,i);pixelHeight.value=canvas.height;positions.needsUpdate=tones.needsUpdate=sizes.needsUpdate=true}
  }
  let jumping=0,spring=0,steer=0,total=0,accel=0,roll=0,drift=0,skid=0,refresh=true,drag=null,stick=null,trackYaw=0,jumpBuffer=0;
  const center=new V(),offset=new V(),aim=new V(),origin={x:1,z:2.79,yaw:-1.428};
  // Each postcard leaves the visitor on the existing path with free controls.
  const viewpoints={
    terraces:{x:-124,z:-81,dx:-.89,dy:.18,zoom:1.59},
    village:{x:-29,z:3.4,dx:-1.35,dy:.28,zoom:1.59},
    rice:{x:1.77,z:-9.36,dx:-2.764,dy:-.05,zoom:.92},
    wheel:{x:12.96,z:.12,dx:.062,dy:.103,zoom:1.12},
    bridge:{x:15.53,z:1.16,dx:.622,dy:-.003,zoom:1.06},
    orange:{x:130,z:-85,dx:-.143,dy:0,zoom:1.52},
    light:{x:7,z:-10,dx:-.36,dy:-.128,zoom:1.14}
  };
  const approach=viewpoints.orange,stone=outer.islands.find(o=>o.id==='orange').plinth;
  // Halfway in elevation between the inscription and the crown, at eye level.
  const approachPitch=.31;
  const coast={x:28,z:8.6,yaw:-PI/2};
  // The van sleeps by the landing while its keeper is at home. It joins her
  // wherever she calls it, so the parked view keeps the house and water clear.
  const berth={x:23.1,z:5.6,yaw:-.42};
  const presses=new Set();
  const bankPose={x:0,z:0,yaw:0};
  let lastBank=coast,hasWalked=false,change=null,activeUntil=0;
  // Keep collisions authoritative. Only the rendered bodies overlap during a handoff.
  let boarding=null,driver=false;
  const doorTime=1.58,seatPoint=new V(),stepPoint=new V(),handle=new V();
  // E3 has short arms. Reach the moving latch with a two-link arm, keeping the elbow down.
  const bone=name=>walker.root.getObjectByName(name);
  const limbs=['L','R'].map(k=>['upper_arm','forearm','hand','thigh','shin','foot'].map(n=>bone(n+'_'+k)));
  const spine=bone('spine'),e3=spine&&limbs.every(chain=>chain.every(Boolean));
  const savedPose=e3?[spine,...limbs.flat()].map(j=>[j,j.quaternion.clone()]):[];
  const hem=e3?['F','B','L','R'].map(k=>bone(`skirt_${k}_1`)).filter(Boolean).map(j=>[j,j.position.clone()]):[];
  let posed=false;
  function restorePose(){if(posed){for(const [joint,q] of savedPose)joint.quaternion.copy(q);for(const [joint,p] of hem)joint.position.copy(p);posed=false}}
  const shoulder=new V(),elbow=new V(),wrist=new V(),axis=new V(),pole=new V(),goal=new V();
  const qa=new T.Quaternion(),qb=new T.Quaternion(),rayA=new V(),rayB=new V();
  // Neutral E3 palm orientations measured in the straight wheel's local frame.
  const palms=[new T.Quaternion(-.171033,-.760399,.135892,.611609).normalize(),
               new T.Quaternion(-.127711,.817113,-.124516,.548185).normalize()];
  function bend(joint,from,end,to,weight){
    joint.parent.getWorldQuaternion(qa).invert();
    rayA.subVectors(end,from).normalize().applyQuaternion(qa);
    rayB.subVectors(to,from).normalize().applyQuaternion(qa);
    qb.setFromUnitVectors(rayA,rayB).multiply(joint.quaternion);
    joint.quaternion.slerp(qb,weight);
  }
  function grip(chain,weight){
    const [arm,fore,hand]=chain;
    arm.getWorldPosition(shoulder);fore.getWorldPosition(elbow);hand.getWorldPosition(wrist);
    const upper=elbow.distanceTo(shoulder),lower=wrist.distanceTo(elbow);
    const d=clamp(axis.subVectors(handle,shoulder).length(),abs(upper-lower)+.001,upper+lower-.001);
    axis.normalize();pole.set(0,-1,0).addScaledVector(axis,axis.y).normalize();
    const along=(upper*upper-lower*lower+d*d)/(2*d);
    goal.copy(shoulder).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(max(0,upper*upper-along*along)));
    bend(arm,shoulder,elbow,goal,weight);
    fore.getWorldPosition(elbow);hand.getWorldPosition(wrist);bend(fore,elbow,wrist,handle,weight);
  }
  function closeDoors(){for(const d of van.doors)d.rotation.y=0;van.controls(0)}
  function cabinPose(dt){
    const a=boarding,rig=avatar||walker;
    const progress=a?clamp((state.t-a.start)/doorTime,0,1):1;
    const t=driver?progress:1-progress;
    const smooth=(lo,hi)=>T.MathUtils.smoothstep(t,lo,hi);
    const open=smooth(.21,.4)*(1-smooth(.795,.925));
    const step=smooth(0,.2),inward=smooth(.42,.775),sit=smooth(.48,.775),turn=smooth(.45,.77);
    const side=a?.side??-1;
    const door=van.doors[side<0?0:1];door.rotation.y=side*1.22*open;
    van.controls(steer*.5);
    // Positions are car-local. The walker approaches from behind the free edge of the door.
    const fitted=e3&&!avatar;
    const transfer=side>0?1-smooth(.925,1):0;
    seatPoint.set(-.22+.49*transfer,fitted ? .155 : .327,.14).applyQuaternion(car.quaternion).add(car.position);
    handle.set(side*.13,.842,1.176).applyQuaternion(door.quaternion).add(door.position);
    stepPoint.copy(handle);stepPoint.x+=side*.44;stepPoint.z+=.35;
    // Clear the swinging door tip before turning through the opening.
    stepPoint.lerp(goal.set(side*1.39,.015,.05),smooth(.4,.55));stepPoint.y=.015;
    stepPoint.z+=.48*smooth(.399,.45)*(1-smooth(.45,.545));
    stepPoint.applyQuaternion(car.quaternion).add(car.position);
    handle.applyQuaternion(car.quaternion).add(car.position);
    person.visible=true;
    person.position.copy(a?a.path:stepPoint).lerp(stepPoint,step).lerp(seatPoint,inward);
    person.position.y+=.105*sin(PI*inward);
    const facing=car.rotation.y-side*PI/2;
    const outside=a?a.face:facing;
    person.rotation.set(car.rotation.x*sit,outside+bearing(facing,outside)*step-side*PI*.5*turn,car.rotation.z*sit,'YXZ');
    person.scale.setScalar(fitted?1:1-.32*sit);
    rig.seat?.(sit);rig.update(dt,state.t,a&&step>0&&step<1?1.48:0,0,state.night);
    if(fitted){
      for(const [joint,q] of savedPose)q.copy(joint.quaternion);posed=true;
      // Gather the hem away from the free edge as the door swings outward.
      const gather=smooth(.22,.34)*(1-smooth(.41,.46));
      for(const [joint,p] of hem){
        p.copy(joint.position);
        if(gather){
          joint.getWorldPosition(goal);
          goal.add(rayA.set(side*.08,.018,.105).multiplyScalar(gather).applyQuaternion(car.quaternion));
          joint.position.copy(joint.parent.worldToLocal(goal));
        }
      }
      const reach=smooth(.11,.21)*(1-smooth(.4,.46));
      const duck=sin(PI*inward);
      spine.rotateX(.38*duck+.045*sit);
      for(let i=0;i<2;i++){
        const [arm,fore,,thigh,shin,foot]=limbs[i];
        const first=i===(side<0?0:1);
        const lift=sin(PI*(first?smooth(.375,.62):smooth(.54,.8)));
        thigh.rotateX(-1.49*lift-.79*sit);shin.rotateX(1.1*lift+1.03*sit);foot.rotateX(.34*lift-.21*sit);
        arm.rotateX(-.88*sit);fore.rotateX(-.31*sit);
      }
      const near=side<0?0:1;
      if(reach)grip(limbs[near],reach);
      const pull=smooth(.715,.795)*(1-smooth(.925,1));
      if(pull){
        const lever=van.pulls[near];
        handle.set(0,.05,.29).applyQuaternion(lever.quaternion).add(lever.position).applyQuaternion(car.quaternion).add(car.position);
        grip(limbs[near],pull);
      }
      const wheel=van.steering;
      for(let i=0;i<2;i++){
        const weight=i===near||side>0?smooth(.925,1):smooth(.72,.805);
        if(!weight)continue;
        handle.set(i?.19:-.19,0,0).applyQuaternion(wheel.quaternion).add(wheel.position).applyQuaternion(car.quaternion).add(car.position);
        grip(limbs[i],weight);
        const hand=limbs[i][2];
        hand.parent.getWorldQuaternion(qa).invert().multiply(car.quaternion).multiply(wheel.quaternion).multiply(palms[i]);
        hand.quaternion.slerp(qa,weight);
      }
    }
    fishShadow.visible=sit<1;fishShadow.position.set(person.position.x,.065,person.position.z);fishShadow.material.opacity=.56*(1-sit);
    if(a){shadow.position.set(car.position.x,.058,car.position.z);shadow.rotation.y=car.rotation.y;shadow.material.opacity=.78}
    if(a&&progress===1){boarding=null;closeDoors();onFoot.value=!driver}
  }
  function transitionPose(){
    if(!change)return;
    const {from,to,start,origin}=change;
    const t=clamp((state.t-start)/.46,0,1),u=t*t*(3-2*t),arc=sin(PI*t);
    if(from==='fish'){
      person.visible=t<1;
      person.position.copy(origin).lerp(orca.position,u);
      person.position.y+=arc*.52;
      person.scale.setScalar(1-u);
    }
    if(to==='fish'){
      person.position.lerp(origin,1-u);person.position.y+=arc*.65;
      person.scale.setScalar(u);fishShadow.material.opacity*=u;
    }
    if(from==='orca'){
      orca.visible=t<1;orca.position.copy(origin).lerp(person.position,u);orca.position.y+=arc*.48;
      orca.scale.setScalar(1-u);
    }else if(to==='orca')orca.scale.setScalar(u);
    if(t>=1){change=null;person.scale.setScalar(1);orca.scale.setScalar(1)}
  }
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  const gardenRide=()=>state.form==='bike'||state.form==='boat';
  function form(next,quiet=false){
    const swimming=next==='orca',walking=next==='fish';
    const from=state.form,source=from==='fish'?person:from==='orca'?orca:car;
    const carTrip=!quiet&&((from==='fish'&&next==='car')||(from==='car'&&walking));
    driver=carTrip&&next==='car';boarding=null;closeDoors();(avatar||walker).seat?.(0);
    change=quiet||calm.matches||from===next||carTrip?null:{from,to:next,start:state.t,origin:source.position.clone()};
    for(const model of [car,person,orca])model.scale.setScalar(1);
    if(!quiet)activeUntil=state.t+1.1;
    presses.clear();jumpBuffer=0;hasWalked=false;
    if(swimming)orca.rotation.x=0;
    state.form=next;orca.visible=swimming;onFoot.value=walking;
    fishShadow.visible=walking;person.visible=walking||gardenRide();
    if(gardenRide())(avatar||walker).seat?.(1);
    if(carTrip&&!calm.matches){
      const path=driver?person.position.clone():new V(state.x,.06,state.z);
      const side=(path.x-car.position.x)*cos(car.rotation.y)-(path.z-car.position.z)*sin(car.rotation.y)>0?1:-1;
      boarding={start:state.t,path,side,face:driver?person.rotation.y:Math.atan2(camera.position.x-path.x,camera.position.z-path.z)};
      onFoot.value=false;activeUntil=state.t+doorTime+.45;
    }
    if(walking)fishShadow.scale.set(1.28,1.02,1);
    if(!quiet){
      if(!carTrip)for(let i=0;i<24;i++)puff(state.x+sin(i*2.4)*1.3,swimming?-.36:.42,state.z+cos(i*2.4)*1.3,i%2?0xfffff4:swimming?0x66edff:0xffbb52,.46,1.1+Math.random()*2.3);
      hud.changed?.(next);
    }
  }
  const railRadius=kind=>kind==='car'?1.21:.83;
  const CAR={halfWidth:1.15,halfLength:2.19},CAR_RAIL_PAD=.06;
  const carShape=yaw=>({...CAR,yaw});
  function carReach(shape){
    const r=shape.halfWidth;return {r,reach:max(0,shape.halfLength-r)};
  }
  function carExtent(shape){
    const s=abs(sin(shape.yaw)),c=abs(cos(shape.yaw));
    return {x:shape.halfLength*s+shape.halfWidth*c,z:shape.halfLength*c+shape.halfWidth*s};
  }
  function spineDistance(x,z,shape,u,v){
    const {r,reach}=carReach(shape),ax=sin(shape.yaw)*reach,az=cos(shape.yaw)*reach;
    const ex=ax*2,ez=az*2,x0=x-ax,z0=z-az,n=ex*ex+ez*ez;
    const t=n?clamp(((u-x0)*ex+(v-z0)*ez)/n,0,1):0;
    return hypot(u-(x0+ex*t),v-(z0+ez*t))-r;
  }
  function repelCarSolid(u,v,r,shape){
    const s=state,{reach}=carReach(shape),ax=sin(shape.yaw)*reach,az=cos(shape.yaw)*reach;
    const ex=ax*2,ez=az*2,x0=s.x-ax,z0=s.z-az,n=ex*ex+ez*ez;
    const t=n?clamp(((u-x0)*ex+(v-z0)*ez)/n,0,1):0;
    const px=x0+ex*t,pz=z0+ez*t,d=hypot(px-u,pz-v)||.001,need=r+shape.halfWidth;
    if(d>=need)return;
    s.x+=(px-u)*(need-d)/d;s.z+=(pz-v)*(need-d)/d;
  }
  function repelCarBoxes(s,shape){
    const {r,reach}=carReach(shape),ax=sin(shape.yaw),az=cos(shape.yaw);
    const box=(cx,cz,hx,hz,pad)=>{
      for(let pass=0;pass<4;pass++){
        let moved=false;
        for(let i=0;i<7;i++){
          const t=(i/3-1)*reach,px=s.x+ax*t,pz=s.z+az*t;
          const qx=clamp(px,cx-hx,cx+hx),qz=clamp(pz,cz-hz,cz+hz);
          let dx=px-qx,dz=pz-qz,d=hypot(dx,dz);
          if(d>=pad)continue;
          if(d<1e-6){
            const sides=[[px-(cx-hx),-1,0],[cx+hx-px,1,0],[pz-(cz-hz),0,-1],[cz+hz-pz,0,1]];
            sides.sort((a,b)=>a[0]-b[0]);
            s.x+=sides[0][1]*(pad+sides[0][0]);s.z+=sides[0][2]*(pad+sides[0][0]);
          }else{
            const push=(pad-d)/d;s.x+=dx*push;s.z+=dz*push;
          }
          moved=true;
        }
        if(!moved)break;
      }
    };
    const extent=carExtent(shape);
    for(const b of buildingHulls)if(abs(s.x-b.x)<b.hx+extent.x&&abs(s.z-b.z)<b.hz+extent.z)
      box(b.x,b.z,b.hx,b.hz,r);
    if(isle&&nearLake(s.x,s.z)){
      const {studio}=isle;
      if(abs(s.x-studio.x)<4.33+extent.x&&abs(s.z-studio.z)<3.1+extent.z)box(studio.x,studio.z,4.33,3.1,r);
    }
  }
  // Check the preferred side first, then fan out along the road. A van
  // parked diagonally on a bridge may have no room at any of its four sides.
  function clearSpot(kind,center,bearing,distance,sideOnly=false,yaw=null){
    for(const k of sideOnly?[0,1,-1,2,-2]:[0,8,4,-4,2,-2,6,-6,1,-1,3,-3,5,-5,7,-7]){
      const angle=bearing+k*PI/8,x=center.x+sin(angle)*distance,z=center.z+cos(angle)*distance;
      const shape=kind==='car'?carShape(yaw??angle-PI/2):null;
      const extent=shape&&carExtent(shape);
      const blocked=shape
        ? outer.railing(x,z,CAR_RAIL_PAD,null,shape)||outer.atStone(x,z,0,null,shape)||
          isle?.solid.some(([u,v,r])=>spineDistance(x,z,shape,u,v)<r)||
          buildingHulls.some(b=>abs(x-b.x)<b.hx+extent.x&&abs(z-b.z)<b.hz+extent.z)
        : outer.railing(x,z,railRadius(kind))||outer.atStone(x,z,1.05)||
          isle?.solid.some(([u,v,r])=>hypot(x-u,z-v)<r+1.05)||
          buildingHulls.some(b=>abs(x-b.x)<b.hx+1.21&&abs(z-b.z)<b.hz+1.2);
      if(allowed(x,z)&&!blocked&&(nearLake(x,z)||islandCoast.road(x,z)))return {x,z};
    }
  }
  function ride(){
    if(photo||state.paused)return;
    if(!boarding&&(gardenRide()||state.form==='fish'&&estate.station(state))){
      halt();const next=estate.toggleRide(state,hud.notify);
      if(next){
        state.y=jumping=0;form(next,true);view(1);trackYaw=state.yaw;refresh=true;
        hud.notify(next==='bike'?'沿园路骑行 · C 下车':next==='boat'?'沿水道泛舟 · 回码头按 C 靠岸':'已回到步道');
      }
      return;
    }
    if(boarding){
      const a=boarding,elapsed=clamp(state.t-a.start,0,doorTime);
      halt();driver=!driver;state.form=driver?'car':'fish';state.x=driver?car.position.x:a.path.x;state.z=driver?car.position.z:a.path.z;
      a.start=state.t-doorTime+elapsed;activeUntil=state.t+doorTime+.45;hud.changed?.(state.form);return;
    }
    halt();state.tour=state.y=jumping=spring=0;
    if(state.form==='fish'){
      if(!nearLake(state.x,state.z)&&!islandCoast.road(state.x,state.z))return hud.notify('请到南门外的车道上车。');
      if(!allowed(state.x,state.z))return hud.shallows?.();
      // Reuse a nearby parked car. Away from it, call the car to a free spot beside the walker.
      if(hypot(state.x-car.position.x,state.z-car.position.z)>3.2){
        // Put the driver's side toward the current lens, so the roof doesn't hide the step in.
        const away=Math.atan2(state.x-camera.position.x,state.z-camera.position.z);
        const spot=clearSpot('car',state,away,2.18,true)||clearSpot('car',state,away,1.65,true)||clearSpot('car',state,away,2.18);
        if(!spot)return hud.blocked?.();
        const yaw=Math.atan2(spot.x-state.x,spot.z-state.z)-PI/2;
        car.position.set(spot.x,.047,spot.z);car.rotation.set(0,yaw,0);
        shadow.position.set(spot.x,.058,spot.z);shadow.rotation.y=yaw;
      }
      state.x=car.position.x;state.z=car.position.z;state.yaw=car.rotation.y;
      form('car');return;
    }
    const landing=state.form==='orca'&&hypot(lastBank.x-car.position.x,lastBank.z-car.position.z)>2.5;
    const left=car.rotation.y-PI/2;
    const exit=landing?lastBank:state.form==='orca'?clearSpot('fish',car.position,left,2.8):
      clearSpot('fish',car.position,left,1.86,true)||clearSpot('fish',car.position,left,2.35,true)||
      clearSpot('fish',car.position,left+PI,1.86,true)||clearSpot('fish',car.position,left+PI,2.35,true);
    if(!exit)return hud.blocked?.();
    Object.assign(state,exit);form('fish');
  }
  let angle=.36,tilt=.59,range=28,field=34,last=0;
  const ray=new V();
  function surface(x,y){

    ray.set(x/innerWidth*2-1,1-y/innerHeight*2,.5).unproject(camera).sub(camera.position);
    if(ray.y>=0)return 'sky';
    ray.multiplyScalar(-camera.position.y/ray.y).add(camera.position);
    return !allowed(ray.x,ray.z)?'sea':state.area;
  }
  function day(period){
    state.period=period;
    const d=new Date();
    if(period===0){
      const sample=environment.sample(d);
      state.hour=sample.sun.hour;state.night=light.set(sample.sun.hour,sample);
    }else{
      const local=d.getHours()+d.getMinutes()/60,h=[local,6.43,12.25,17.84,23][period];
      state.hour=h;state.night=light.set(h);
    }
    spot.intensity=state.night*42;refresh=true;
    hud.day(period,d);
  }
  function view(i){
    if(photo)return;
    if(i===1&&state.form==='fish')trackYaw=state.yaw;
    state.view=i;state.dx=state.dy=0;state.zoom=1;hud.view(i);refresh=true;
  }
  function halt(){keys.clear();presses.clear();stick=null;drag=null;catTap=null;state.speed=0;drift=steer=jumpBuffer=0;hud.joystick(null)}
  const firstPerson=()=>state.mode==='first'&&state.form==='fish'&&state.view!==2&&!boarding&&!change;
  function syncWalkerVisibility(){
    if(state.form==='fish'&&!boarding&&!change)person.visible=fishShadow.visible=!firstPerson();
  }
  let photo=null,firstPitch=0,observing;
  function observe(kind,guide,zoom){
    halt();
    if(!observing&&kind){
      observing={kind,period:state.period};
      if(kind!=='cat')day(kind==='scope'?4:3);
      person.visible=fishShadow.visible=false;
    }
    estate.watch(camera,kind,guide,zoom);
    if(!kind&&observing){
      if(observing.kind!=='cat')day(observing.period);
      observing=null;syncWalkerVisibility();
    }
    refresh=true;
  }
  function setMode(mode){
    if(state.paused||mode===state.mode)return;
    if(photo||mode==='photo')halt();
    if(mode==='photo'){
      // Keep the walking lens (including its eased pivot) completely stationary.
      const rotation=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ');
      photo={mode:state.mode,position:camera.position.clone(),rotation:camera.quaternion.clone(),yaw:rotation.y,pitch:rotation.x};
    }else if(photo){
      camera.position.copy(photo.position);camera.quaternion.copy(photo.rotation);
      photo=null;
    }else{
      // Walking lenses use different pitch origins and opposite drag signs.
      // Arrival pitch and manual elevation persist across lens switches.
      drag=null;refresh=true;
    }
    state.mode=mode;
    // Photography renders without running compose or advancing the walking rig.
    syncWalkerVisibility();
  }
  function photograph(dt){
    const axis=(a,b)=>Number(held(a))-Number(held(b));
    const scale=stick?max(45,hypot(stick.u,stick.v)):1;
    const right=axis('d','a')+(stick?.u||0)/scale,forward=axis('w','s')-(stick?.v||0)/scale;
    const {yaw,pitch}=photo,p=camera.position,step=dt*8;
    p.x+=step*(cos(yaw)*right-sin(yaw)*forward);
    p.z-=step*(sin(yaw)*right+cos(yaw)*forward);
    const ground=islandCoast.elevation(p.x,p.z);
    p.y=clamp(p.y+step*axis('e','q'),ground+.18,ground+90);
    presses.clear();
    camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();
    // No subject cutaway in the free lens. Cull and light around the photographer.
    focus.value.set(0,0,1);sightMask.value.z=0;
    light.follow(p.x,p.z);surroundings(camera,dt);light.render();
  }
  function park({x,z,yaw}=berth){
    car.position.set(x,.047,z);car.rotation.set(0,yaw,0);
    shadow.position.set(x,.058,z);shadow.rotation.y=yaw;
  }
  // Keep the walking rig, not transient motion, input, or the free photo lens.
  function snapshot(){
    const {x,z,yaw,form,view,dx,dy,zoom,period}=state;
    return {version:3,x,z,yaw,form,view,dx,dy,zoom,period,mode:photo?.mode??state.mode,
      level:state.level,gate:estate.open,trackYaw,firstPitch,hasWalked,bank:{...lastBank},van:{x:car.position.x,z:car.position.z,yaw:car.rotation.y}};
  }
  // The two default moorings are known even before the lake has loaded.
  // All other saved positions must be usable by the corresponding body.
  const at=(p,q)=>p.x===q.x&&p.z===q.z;
  async function resume(saved){
    const needsLake=(p,home)=>p&&!at(p,home)&&lakeFloor(p.x,p.z);
    if(lakeFloor(saved.x,saved.z)||needsLake(saved.bank,coast)||needsLake(saved.van,berth))await lake();
    return !signal.aborted&&restore(saved);
  }
  function safePose({x,z,yaw},kind,level,gate,wading=false){
    if(kind==='boat'||kind==='bike')return level===0&&estateRides.canRide(kind,x-estate.origin,z);
    const shape=kind==='car'?carShape(Number.isFinite(yaw)?yaw:0):null;
    const extent=shape&&carExtent(shape);
    const blockedByBuilding=buildingHulls.some(b=>shape
      ?abs(x-b.x)<b.hx+extent.x&&abs(z-b.z)<b.hz+extent.z
      :abs(x-b.x)<b.hx&&abs(z-b.z)<b.hz);
    if(estate.inside(x,z)){
      if(kind==='orca'||level>8.4||islandEstate.floor(x-estate.origin,z,level,gate)!==level)return false;
      return kind==='fish'||level===0&&islandCoast.road(x,z)&&!blockedByBuilding&&
        !outer.railing(x,z,CAR_RAIL_PAD,null,shape)&&!outer.atStone(x,z,0,null,shape);
    }
    // Allow a centimetre of tolerance for saved poses resting against a rail.
    if(shape?outer.railing(x,z,CAR_RAIL_PAD,null,shape):outer.railing(x,z,railRadius(kind)-.01))return false;
    if(shape&&outer.atStone(x,z,0,null,shape))return false;
    if(lakeFloor(x,z)){
      if(!isle||level!==0)return false;
      const surface=terrain(x,z);
      if(kind==='orca')return surface===-1;
      // Walkers can stop in the shallows, but landings and return banks must be dry.
      if(surface!==1&&!(wading&&surface===0))return false;
      if(outer.atStone(x,z,bodyRadius(kind)-.01)||blockedByBuilding)return false;
      return abs(x-isle.studio.x)>=4.33||abs(z-isle.studio.z)>=3.1;
    }
    if(kind==='orca')return level===0&&!allowed(x,z);
    if(kind==='car')return level===0&&islandCoast.road(x,z)&&!blockedByBuilding;
    return allowed(x,z)&&abs(level-islandCoast.elevation(x,z))<.001;
  }
  function returnPoint(p,level,gate){
    const x=p.x-estate.origin;
    if(!estate.inside(p.x,p.z)||islandEstate.floor(x,p.z,level,gate)===level)return p;
    const spot=islandEstate.nearby(x,p.z,level,gate);
    return spot?{x:spot.x+estate.origin,z:spot.z,yaw:p.yaw}:p;
  }
  // A swimmer saved before the headland grew may now be under the stone.
  // Find nearby open water without changing the saved return bank or lens.
  function swimPoint(saved){
    const {x,z}=saved;
    if(saved.version>=3||!lakeFloor(x,z)||terrain(x,z)!==1||isle.surface(x,z,true)!==-1)return saved;
    for(let r=1;r<=50;r++)for(let i=0;i<16;i++){
      const u=x+r*sin(i*PI/8),v=z+r*cos(i*PI/8);
      if(terrain(u,v)===-1&&!outer.railing(u,v,.83))return {x:u,z:v};
    }
    return saved;
  }
  function restore(saved){
    const {west,east,north,south}=bounds;
    const within=(n,low,high)=>Number.isFinite(n)&&n>=low&&n<=high;
    const pose=p=>p&&within(p.x,west,east)&&within(p.z,north,south)&&within(p.yaw,-1e6,1e6);
    if(![1,2,3].includes(saved?.version)||!pose(saved)||!pose(saved.bank)||!pose(saved.van))return false;
    const {yaw,form:kind,view:lens,dx,dy,zoom,period,mode}=saved;
    if(!['car','fish','orca','boat','bike'].includes(kind)||!['first','follow'].includes(mode)||
       ![0,1,2].includes(lens)||![0,1,2,3,4].includes(period)||typeof saved.hasWalked!=='boolean'||
       !within(dx,-1e6,1e6)||!within(dy,-.34,.68)||!within(zoom,.61,1.59)||
       !within(saved.trackYaw,-1e6,1e6)||!within(saved.firstPitch,-1.4,1.4))return false;
    const level=saved.version===1?0:saved.level;
    const gate=saved.gate===true;
    if(!Number.isFinite(level)||level<0)return false;
    const position=kind==='fish'?returnPoint(saved,level,gate):kind==='orca'?swimPoint(saved):saved;
    const bank=returnPoint(saved.bank,0,gate);
    if(!safePose(position,kind,level,gate,kind==='fish')||
       !at(bank,coast)&&!safePose(bank,'fish',islandCoast.elevation(bank.x,bank.z),gate)||
       !at(saved.van,berth)&&!safePose(saved.van,'car',0,gate))return false;
    estate.restoreGate(gate);
    // Before v3 the village easing also applied to the open Orange Isle stop.
    // Shift its legacy horizontal offset so a saved manual heading stays put.
    const oldStop=kind!=='orca'&&lens===0&&saved.version<3
      ? outer.islands.find(o=>o.id==='orange'&&hypot(o.x-position.x,o.house-position.z)<17) : null;
    const legacyDx=oldStop?dx-.26*blend(hypot(oldStop.x-position.x,oldStop.house-position.z),8,9):dx;
    halt();park(saved.van);form(kind,true);view(lens);day(period);setMode(mode);
    Object.assign(state,{x:position.x,z:position.z,yaw,dx:legacyDx,dy,zoom,level});
    trackYaw=saved.trackYaw;firstPitch=saved.firstPitch;hasWalked=saved.hasWalked;
    lastBank={x:bank.x,z:bank.z,yaw:bank.yaw};
    if(hasWalked)person.rotation.y=yaw+PI;
    return true;
  }
  function reset(){
    halt();Object.assign(state,origin,{y:0,level:0,speed:0,dx:0,dy:0,zoom:1,tour:0});
    total=roll=accel=spring=jumping=0;trackYaw=state.yaw;firstPitch=0;lastBank=coast;form('car',true);park();
    for(const p of parcels){p.resting=false;p.vx=p.vy=p.vz=p.spin=0;p.root.position.set(p.x,.4*p.s,p.z);p.root.rotation.set(0,p.angle,0)}
    for(const p of puffs)p.life=0;
    spray.visible=false;
    refresh=true;
  }
  // Arriving on foot leaves the van at its berth and the keeper at her door.
  function startOnFoot(){travel('home')}
  let itinerary=outer.loop;
  function travel(id){
    const landing=Object.hasOwn(estate.stops,id)&&estate.stops[id];
    if(landing){
      if(islandEstate.floor(landing.x,landing.z,landing.y,estate.open)!==landing.y)throw Error('目的地暂时无法落脚');
      estate.build();reset();form('fish',true);view(1);
      const {x,z,yaw,y}=landing;
      Object.assign(state,{x:x+estate.origin,z,yaw,level:y});
      firstPitch=0;trackYaw=yaw;return;
    }
    // Resolve and validate the whole arrival before clearing the current trip.
    const tour=id==='tour'||id==='north';
    const shot=Object.hasOwn(viewpoints,id)&&viewpoints[id];
    const parkAt=outer.islands.find(o=>o.id===id)?.park;
    const target=tour?origin:id==='beach'?{...coast,dx:-3.02,dy:-.053,zoom:.946}:shot||
      (parkAt&&{x:parkAt[0],z:parkAt[1],yaw:parkAt[2]});
    if(!target)throw Error('未知地点');
    if(!safePose(target,tour?'car':'fish',0,estate.open))throw Error('目的地暂时无法落脚');
    reset();view(0);firstPitch=target===approach?approachPitch:0;
    // Only the two self-driving tours start behind the wheel.
    if(tour){
      itinerary=id==='north'?outer.northLoop:outer.loop;
      state.tour=1;hud.used();return;
    }
    form('fish',true);Object.assign(state,target);
    trackYaw=state.yaw=target.yaw??.493+state.dx;
    if(id==='beach'){
      // Leave the van at the edge of the frame and open water ahead.
      park({x:24.2,z:5.1,yaw:coast.yaw});
    }else hud.used();
  }
  function takeOff(){
    jumping=state.form==='fish'?4.5:6.05;spring=-.086;jumpBuffer=0;
  }
  function jump(){
    if(photo||state.paused||boarding||gardenRide())return;
    hud.used();
    // She hops about 0.6 m; the van keeps a taller arcade hop. A press in the
    // air becomes a buffered hop on landing.
    if(state.y<=.005)takeOff();else jumpBuffer=.16;
  }
  function resize(){
    light.resize();refresh=true;
    if(observing?.kind==='cat')estate.watch(camera,'cat');
  }
  function pointCat(x,y,playing){
    return estate.pointCat(camera,2*x/innerWidth-1,1-2*y/innerHeight,playing);
  }
  function key(k,down){
    if(!down){keys.delete(k);return}
    if(state.paused)return;
    if(photo){presses.add(k);keys.add(k);return}
    // Keep a direction pressed and released between two draws for one short step.
    if(state.form==='fish'&&k!=='shift'&&!keys.has(k))presses.add(k);
    keys.add(k);state.tour=0;hud.used();
  }
  const viewDir=()=>angle;
  // A tap is provisional: let the same finger walk or orbit if it moves.
  let catTap=null;
  function cancelTap(){catTap=null}
  function onCat(e){
    return !photo&&!observing&&!state.paused&&state.view!==2&&hud.canVisit&&
      estate.canPet(state,camera,2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight,person);
  }
  const withinTap=e=>hypot(e.clientX-catTap.x,e.clientY-catTap.y)<=8;
  // A second finger may land on another control, outside the canvas.
  window.addEventListener('pointerdown',cancelTap,{capture:true,signal});
  window.addEventListener('keydown',cancelTap,{signal});
  function begin(e){
    if(state.paused||observing||e.button!==0)return;
    if(e.isPrimary&&!stick&&!drag&&onCat(e))catTap={id:e.pointerId,x:e.clientX,y:e.clientY};
    const touch=e.pointerType!=='mouse';
    if(touch&&!stick&&(!(photo||firstPerson())||e.clientX<innerWidth/2)){
      stick={id:e.pointerId,x:e.clientX,y:e.clientY,u:0,v:0};if(!catTap)hud.joystick(stick);
    }else drag={id:e.pointerId,x:e.clientX,y:e.clientY,base:photo?.yaw??state.dx,pitch:photo?.pitch??(firstPerson()?firstPitch:state.dy)};
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e){
    if(catTap?.id===e.pointerId){
      // One frame can contain both the outward drag and the return.
      if(withinTap(e)&&(e.getCoalescedEvents?.()??[]).every(withinTap))return;
      cancelTap();
    }
    if(state.paused)return;
    if(stick&&stick.id===e.pointerId){
      stick.u=e.clientX-stick.x;stick.v=e.clientY-stick.y;hud.joystick(stick);
      if(!photo&&hypot(stick.u,stick.v)>8){state.tour=0;hud.used()}
    }else if(drag&&drag.id===e.pointerId){
      {
        const yaw=drag.base-(e.clientX-drag.x)*.0064,dy=(e.clientY-drag.y)*.004;
        if(photo){photo.yaw=yaw;photo.pitch=clamp(drag.pitch-dy,-1.54,1.54)}
        else {
          state.dx=yaw;
          if(firstPerson())firstPitch=clamp(drag.pitch-dy,-1.4,1.4);
          else state.dy=clamp(drag.pitch+dy,-.34,.68);
        }
      }
    }
  }
  function release(e){
    if(stick?.id===e.pointerId){stick=null;hud.joystick(null)}
    if(drag?.id===e.pointerId)drag=null;
    if(catTap?.id===e.pointerId){
      const visit=e.type==='pointerup'&&e.button===0&&withinTap(e)&&onCat(e);
      cancelTap();
      if(visit)hud.visitCat();
    }
  }
  canvas.onpointerdown=begin;canvas.onpointermove=move;
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release;
  canvas.onwheel=e=>{
    e.preventDefault();if(photo||observing||state.paused)return;
    cancelTap();state.zoom=clamp(state.zoom*exp(e.deltaY*.00093),.61,1.59);
  };
  canvas.ondblclick=e=>{if(photo||observing||state.paused)return;view(state.view)};
  // Static obstacles, expanded by the largest body. Preserve insertion order:
  // a push across a cell edge resumes at the next index in the original list.
  const blocks=new Map(),bin=v=>Math.floor(v/8);
  function indexSolids(solid){solid.forEach(([x,z,r],i)=>{
    const h=r+CAR.halfLength;
    for(let a=bin(x-h);a<=bin(x+h);a++)for(let b=bin(z-h);b<=bin(z+h);b++){
      const key=a*1024+b;
      if(!blocks.has(key))blocks.set(key,[]);
      blocks.get(key).push(i);
    }
  })}
  function resolveSolids(s,r,repel){
    if(!isle||!nearLake(s.x,s.z))return;
    const a=bin(s.x),b=bin(s.z),ids=blocks.get(a*1024+b),solid=isle.solid;
    if(!ids)return;
    const shape=s.form==='car'?carShape(s.yaw):null;
    const push=o=>shape?repelCarSolid(o[0],o[1],o[2],shape):repel(o[0],o[1],o[2]+r);
    for(let j=0;j<ids.length;j++){
      const o=solid[ids[j]];push(o);
      if(bin(s.x)!==a||bin(s.z)!==b){
        for(let i=ids[j]+1;i<solid.length;i++)push(solid[i]);
        return;
      }
    }
  }
  const held=k=>keys.has(k)||presses.has(k);
  const bodyRadius=kind=>kind==='car'?1.025:.74;
  const northernStops=outer.islands.filter(o=>o.north),buildings=outer.islands.filter(o=>!o.outdoor);
  // The former residence is a U, not a solid block: its hall closes the rear
  // and the two wings reach forward, leaving the courtyard and its approach
  // walkable. Other buildings keep the original single collision box.
  const buildingBoxes=o=>o.id==='former'?[
    {x:o.x,z:o.house-.98,hx:5,hz:2.45},
    {x:o.x-3.485,z:o.house+1.85,hx:1.49,hz:2.43},
    {x:o.x+3.485,z:o.house+1.85,hx:1.49,hz:2.43},
  ]:[{x:o.x,z:o.house,hx:4.84,hz:3.38}];
  const buildingHulls=buildings.flatMap(buildingBoxes);
  function repel(x,z,r){
    const s=state;
    if(abs(s.x-x)>=r||abs(s.z-z)>=r)return;
    const d=hypot(s.x-x,s.z-z)||.001;
    if(d>=r)return;
    s.x+=(s.x-x)*(r-d)/d;s.z+=(s.z-z)*(r-d)/d;
  }
  function physical(dt){
    if(boarding)return;
    const s=state,foot=s.form==='fish';
    let turn=Number(held('a'))-Number(held('d')),throttle=Number(held('w'))-Number(held('s'));
    // The optional outing uses steering and throttle, including ordinary collisions.
    if(s.tour){
      const points=itinerary;
      let [x,z]=points[s.tour];
      if(hypot(x-s.x,z-s.z)<2.16){
        if(++s.tour===points.length){s.tour=0;halt();hud.arrive();return}
        [x,z]=points[s.tour];
      }
      const a=Math.atan2(s.x-x,s.z-z)-s.yaw;
      turn=clamp(Math.atan2(sin(a),cos(a))*1.73,-1,1);
      // Keep enough grip to catch the next waypoint on tight bends.
      throttle=1-.65*abs(turn);
    }
    const dist=stick?hypot(stick.u,stick.v):0;
    if(dist>8&&(!foot||s.tour)){
      const a=Math.atan2(-stick.u,-stick.v)+viewDir()-s.yaw;
      turn=clamp(Math.atan2(sin(a),cos(a))*2,-1,1);throttle=clamp((dist-8)/42,0,1)*(.14+.86*max(0,cos(a)));
    }
    const grass=isle&&lakeFloor(s.x,s.z)?isle.path(s.x,s.z)>.11:!islandCoast.road(s.x,s.z),boost=keys.has('shift');
    const before=s.speed;
    let dx,dz;
    if(foot){
      // The heading used by collisions and the map follows the screen input
      // immediately. Only the visible body eases through the shortest arc.
      let power=1;
      if(dist>8){turn=-stick.u;throttle=-stick.v;power=min(1,(dist-8)/42)}
      if(turn||throttle){
        hasWalked=true;
        s.yaw=angle+Math.atan2(turn,throttle);
        const target=(boost?5:2.75)*power;
        // Keep a small first stride even on a U-turn, without carrying full
        // running speed sideways while the body pivots.
        const alignment=max(0,cos(s.yaw+PI-person.rotation.y));
        s.speed=min(follow(max(0,s.speed),target,32,dt),target*(.4+.6*alignment));
      }else{
        s.speed=follow(s.speed,0,60,dt);
        if(abs(s.speed)<.06)s.speed=0;
      }
      drift=steer=0;
      dx=-sin(s.yaw);dz=-cos(s.yaw);
    }else{
      let top=s.form==='orca'?(boost?16:10.6):(boost?12.6:8.8)*(grass?.69:1);
      if(gardenRide())top=s.form==='bike'?5:2.2;
      if(s.tour)top=min(top,8.8*throttle);
      // Roll slowly past the four doorways even on straight approaches.
      if(s.tour&&itinerary===outer.northLoop){
        for(const o of northernStops){
          if(abs(s.x-o.park[0])>18||abs(s.z-o.park[1])>18)continue; // speed cap already below 9.35
          const d=hypot(s.x-o.park[0],s.z-o.park[1]);
          top=min(top,3.75+.56*max(0,d-8));
        }
      }
      steer=follow(steer,turn,s.form==='car'?8:11,dt);
      const v=s.speed,car=s.form==='car';
      // The van coasts when the throttle is released, and the same key brakes
      // before it reverses, so stop-start taps no longer hit a wall. The
      // reverse demand has to be negative: the body follows s.speed along its
      // heading, so a positive value drove forward while the key was held.
      const demand=throttle>0?top:throttle<0?(v>.3?0:-min(top,5.02)):0;
      const rate=throttle>0?3.4:throttle<0?(v>.3?7.4:4.4):(abs(v)<.55?4.6:1.05);
      s.speed=follow(v,demand,rate,dt);
      if(abs(s.speed)<.022)s.speed=0;
      const grip=s.y>.04?.28:1;
      // Steering authority grows with speed: the parked van no longer pivots.
      const bite=car?.44+1.16*min(1,abs(s.speed)/6.2):2.68;
      s.yaw+=steer*dt*(s.speed<-.25?-1:1)*bite*grip;
      drift=follow(drift,steer*Math.min(1,abs(s.speed)*.145)*.3,5.3,dt);
      dx=-sin(s.yaw-drift);dz=-cos(s.yaw-drift);
    }
    const step=s.speed*dt;
    const oldX=s.x,oldZ=s.z;
    s.x+=dx*step;s.z+=dz*step;
    const {west,east,north,south}=bounds;
    s.x=clamp(s.x,west,east);s.z=clamp(s.z,north,south);repel(7.42,-16.3,2.79);
    // The parked body is a capsule running between the axles. A walker
    // can slide around its bumper, but cannot step inside the cabin.
    if(s.form==='fish'){
      const ux=sin(car.rotation.y),uz=cos(car.rotation.y),p=car.position;
      const along=clamp((s.x-p.x)*ux+(s.z-p.z)*uz,-1.04,1.04);
      repel(p.x+along*ux,p.z+along*uz,1.44);
    }
    const radius=bodyRadius(s.form),shape=s.form==='car'?carShape(s.yaw):null;
    resolveSolids(s,radius,repel);
    if(shape){
      outer.atStone(s.x,s.z,0,s,shape);
      outer.railing(s.x,s.z,CAR_RAIL_PAD,null,shape,s);
      repelCarBoxes(s,shape);
    }else{
      outer.atStone(s.x,s.z,radius,s);
      outer.railing(s.x,s.z,railRadius(s.form),repel);
      for(const b of buildingHulls)if(abs(s.x-b.x)<b.hx+1.13&&abs(s.z-b.z)<b.hz+1.13)
        repel(clamp(s.x,b.x-b.hx,b.x+b.hx),clamp(s.z,b.z-b.hz,b.z+b.hz),1.13);
      if(isle&&nearLake(s.x,s.z)){
        const {studio}=isle;
        repel(clamp(s.x,studio.x-4.33,studio.x+4.33),clamp(s.z,studio.z-3.1,studio.z+3.1),1.19);
      }
    }
    if(gardenRide()||estate.inside(s.x,s.z)||s.form==='car'&&!nearLake(s.x,s.z)){
      const height=(x,z)=>{
        if(gardenRide())return estateRides.canRide(s.form,x-estate.origin,z)?0:null;
        if(s.form==='car')return islandCoast.road(x,z)?0:null;
        return estate.ground(x,z,s.level);
      };
      let level=height(s.x,s.z);
      if(level===null){
        if((level=height(oldX,s.z))!==null)s.x=oldX;
        else if((level=height(s.x,oldZ))!==null)s.z=oldZ;
        else {s.x=oldX;s.z=oldZ;level=s.level}
      }
      s.level=level;
    }
    let surface=terrain(s.x,s.z);
    if(surface===undefined){
      // Keep the last supported pose while surroundings() loads or retries.
      s.x=oldX;s.z=oldZ;s.speed=0;surface=terrain(oldX,oldZ);
      if(s.t>=lakeHintAt){
        hud.notify(s.t<retryAt?'内湖载入失败，稍后重试。':'正在载入内湖，请稍候。');
        lakeHintAt=s.t+4;
      }
    }
    const land=surface===1,wet=surface===-1;
    if(!estate.inside(s.x,s.z))s.level=land?islandCoast.elevation(s.x,s.z):0;
    if(land&&!gardenRide()&&(!estate.inside(s.x,s.z)||s.level===0)){
      bankPose.x=s.x;bankPose.z=s.z;bankPose.yaw=s.yaw+PI;lastBank=bankPose;
    }
    if(!land&&(s.tour||s.form==='car'&&outer.deck(s.x,s.z)<2.9)){
      if(allowed(oldX,s.z))s.x=oldX;
      else if(allowed(s.x,oldZ))s.z=oldZ;
      else {s.x=oldX;s.z=oldZ}
    }else if(wet&&s.form!=='orca'){
      if(s.form==='car'){
        // Keep the return path clear, including when reversing into the sea.
        const inland=Math.atan2(lastBank.x-s.x,lastBank.z-s.z);
        const park=clearSpot('car',lastBank,inland,3.4,false,car.rotation.y)||clearSpot('car',lastBank,inland,2.8,false,car.rotation.y)||lastBank;
        car.position.set(park.x,.047,park.z);shadow.position.set(park.x,.058,park.z);
      }
      form('orca');jumping=2.8;
    }else if(!wet&&s.form==='orca'){
      const p=car.position;
      const bank=hypot(s.x-p.x,s.z-p.z)>2.5?s:clearSpot('fish',p,Math.atan2(s.x-p.x,s.z-p.z),2.8);
      if(bank){s.x=bank.x;s.z=bank.z;form('fish');jumping=3.1}
    }
    // A head-on hit is absorbed instead of bounced. Reversing the speed here
    // made the van vibrate against the obstacle forever: every frame the
    // throttle wound it back up, the hit flipped it again, and the position
    // never changed. The van and the keeper stop; backing off is the key's job.
    if((foot||abs(step)>.011)&&hypot(s.x-oldX,s.z-oldZ)<abs(step)*.18)
      s.speed=foot?0:s.form==='car'?follow(s.speed,0,26,dt):s.speed*-.26;
    total+=step;
    jumpBuffer=max(0,jumpBuffer-dt);
    jumping-=17.2*dt;s.y+=jumping*dt;
    if(s.y<=0){
      if(jumping<-2.6){spring=-.16;for(let i=0;i<8;i++)puff(s.x+sin(i*2.4),wet?-.38:.19,s.z+cos(i*2.4),wet?0xe0ffff:0xffc681,.42,.96)}
      s.y=0;
      if(jumpBuffer>0)takeOff();else jumping=0;
    }
    spring=follow(spring,0,12,dt);accel=follow(accel,clamp((s.speed-before)/dt*.0046,-.135,.094),9,dt);
    roll=follow(roll,-steer*s.speed*.015,8,dt);
    if(s.form==='car'){
      car.position.set(s.x,.047+spring+s.y+(grass?.023*sin(total*6):0)+.009*sin(s.t*4.7),s.z);
      car.rotation.set(accel+jumping*.023,s.yaw,roll,'YXZ');
      shadow.position.set(s.x,.058,s.z);shadow.rotation.y=s.yaw;shadow.material.opacity=.78/(1+s.y*1.27);
    }else if(s.form==='fish'){
      person.position.set(s.x,s.level+.06+s.y,s.z);
      // Keep the camera-facing arrival pose until the first intentional step.
      const face=hasWalked?s.yaw+PI:Math.atan2(camera.position.x-s.x,camera.position.z-s.z);
      const turnBy=bearing(face,person.rotation.y)*(1-exp(-dt*(hasWalked?24:6)));
      person.rotation.y+=clamp(turnBy,-18*dt,18*dt);
      fishShadow.position.set(s.x,s.level+.065,s.z);fishShadow.rotation.y=s.yaw;fishShadow.material.opacity=.78/(1+s.y*2.4);
    }else if(gardenRide()){
      person.position.set(s.x,s.form==='bike'?.8:-.31,s.z);person.rotation.y=s.yaw+PI;
    }else{
      // The vertical velocity resets on contact. Let the body settle through that change.
      const pitch=orca.rotation.x,targetPitch=jumping*.081;
      const nextPitch=pitch+clamp((targetPitch-pitch)*(1-exp(-dt*19)),-5.5*dt,5.5*dt);
      orca.position.set(s.x,-.81+s.y,s.z);orca.rotation.set(nextPitch,s.yaw,roll,'YXZ');
    }
    if(s.form!=='fish')skid-=abs(step);
    if(s.form!=='fish'&&s.speed>2&&s.y<.05&&skid<0){
      skid=.32;
      for(const k of [-1,1])puff(s.x-dx*1.18+dz*k*.8,wet?-.71:.13,s.z-dz*1.18-dx*k*.8,wet?0xcffbff:grass?0xe5be52:0xffc094,wet?.19+.22*Math.random():grass?.25:.33,wet?.47+Math.random():.65);
    }
    for(let j=0;j<parcels.length;j++){
      const p=parcels[j],o=p.root.position,vx=o.x-s.x,vz=o.z-s.z;
      // The direction vector has unit length, so the heading adds at most .32.
      if(p.resting&&max(abs(vx),abs(vz))>1.54+p.s*.57)continue;
      const d=hypot(vx,vz)||.001,r=1.21+p.s*.57+.32*abs(vx*dx+vz*dz)/d;
      if(d<r&&s.y<.78&&o.y<1.9){
        const f=2.66+abs(s.speed)*.86;
        p.vx=f*vx/d;p.vz=f*vz/d;p.vy=f*.55;p.spin=(p.vx-p.vz)*1.56;
        o.x=s.x+vx*r/d;o.z=s.z+vz*r/d;
        for(let i=0;i<5;i++)puff(o.x,o.y,o.z,i%2?0xffde89:0xfb6243,.19,1+Math.random()*1.14);
      }else if(p.resting)continue;
      p.vy-=15*dt;o.x+=p.vx*dt;o.z+=p.vz*dt;o.y+=p.vy*dt;
      const bottom=.4*p.s;
      if(o.y<bottom){o.y=bottom;p.vy=p.vy<-.82?-p.vy*.43:0}
      if(!isle.allowed(o.x,o.z)){o.x-=p.vx*dt;o.z-=p.vz*dt;p.vx*=-.63;p.vz*=-.63}
      const friction=exp(-(o.y>bottom+.025?.7:6.1)*dt);
      p.vx*=friction;p.vz*=friction;p.spin*=friction;
      p.root.rotation.y+=p.spin*dt;p.root.rotation.z=.41*sin((o.y-bottom)*3);
      p.shadow.position.set(o.x,.073,o.z);p.shadow.rotation.y=p.root.rotation.y;p.shadow.material.opacity=.66/(1+o.y-bottom);
      // Exponential drag leaves nonzero tails. Stop only when even a full
      // substep cannot change any of the three stored coordinates.
      p.resting=o.y===bottom&&!p.vy&&o.x+p.vx*.016===o.x&&o.z+p.vz*.016===o.z&&
        p.root.rotation.y+p.spin*.016===p.root.rotation.y;
      if(p.resting)p.vx=p.vz=p.spin=0;
    }
    for(let j=0;j<puffs.length;j++){
      const p=puffs[j];if(p.life<=0)continue;
      if(p.wet)p.vy-=dt*4.6;
      p.life=max(0,p.life-dt*1.65);p.pos.x+=p.vx*dt;p.pos.z+=p.vz*dt;p.pos.y+=p.vy*dt;
    }
  }
  function compose(dt){
    const s=state,portrait=camera.aspect<.94,foot=s.form==='fish';
    // Direct manipulation in tight rooms must settle on the requested pose
    // before another input, including a reading-page navigation, can arrive.
    const manor=estate.inside(s.x,s.z);
    const a=refresh||manor&&foot?1:1-exp(-4.95*dt),moving=foot?0:min(1,abs(s.speed)/9);
    const c=s.view===1,map=s.view===2;
    const lead=foot?0:c?.27:.19;
    // Let the roofline and the horizon share the frame while standing in the
    // courtyard. Ease back to the travelling view as the visitor leaves it.
    const courtyard=!map&&!c&&s.form!=='orca';
    const home=courtyard?blend(hypot(s.x-origin.x,s.z-origin.z),3.4,8.6):0;
    aim.set(s.x-sin(s.yaw)*s.speed*lead,(s.form==='orca'?-.13:foot?1.0:1.07)+s.y*.34,s.z-cos(s.yaw)*s.speed*lead);
    // Frame the eaves in the opening shot. When orbiting or zooming in, ease
    // the pivot back to the walker; leave room for the controls on short screens.
    const space=portrait?clamp((innerHeight-480)/250,0,1):clamp((innerHeight-280)/175,0,1);
    const orbit=foot?blend(1-s.zoom,0,.51)*blend(abs(s.dy),.03,.55)*blend(1-cos(s.dx),0,.71):1;
    const framing=foot?(.68+.32*space)*orbit:1;
    const front=home*framing;
    // On a tall screen, frame the sun between the eaves and the compass. On a
    // shorter phone leave it over the roof in the gap between the two controls.
    const short=portrait?blend(innerHeight,806,36):0;
    aim.x+=front*(portrait?foot?-3.6:-2.16:.28);aim.z-=front*(foot?3.34:.58);
    aim.y+=front*(portrait?3.31-.66*short:1.98);
    const stop=outer.islands.find(o=>hypot(o.x-s.x,o.house-s.z)<17);
    const village=stop&&!stop.outdoor&&courtyard?blend(hypot(stop.x-s.x,stop.house-s.z),8,9):0;
    // The approach to the tea house and the return from the observatory run
    // behind their roofs. Rise over the ridge before the eaves fill the view.
    let lift=0;
    if(courtyard&&s.form==='car')for(const o of buildings){
      const back=o.house-s.z;
      if(back<=0||back>=27)continue;
      const across=o.x-s.x-.32*back;
      lift=max(lift,blend(abs(across),5,11)*blend(abs(back-9),5,13)*(1-blend(back,0,5)));
    }
    // Keep both wings of the shopfront in the portrait frame, including the
    // painting studio's plaque over the right-hand door.
    const shop=village*framing*(1-lift),narrow=clamp((.70-camera.aspect)/.21,0,1);
    aim.x-=shop*(.92-narrow*(stop?.id==='work'?1.34:.96));
    aim.z-=shop*3.1;aim.y+=shop*(1.34+narrow);
    const court=stop?.north?shop:0,palace=stop?.id==='sunrise'?court:0;
    aim.z-=court*.35;aim.y+=court*.44+palace*.73;
    // Approach the lantern over the reeds, above the bamboo on the near bank.
    const shore=courtyard&&foot?blend(hypot(s.x-7,s.z+10),.65,2.9)*framing:0;
    aim.x+=shore*.72;aim.y+=shore*1.63;aim.z-=shore*1.1;
    // Raise the third-person pivot above the path so the keeper stands below
    // the inscription. The bearing stays under manual control as she walks.
    const grove=courtyard&&foot?blend(hypot(s.x-approach.x,s.z-approach.z),.5,9)*orbit:0;
    aim.y+=grove*5;
    if(manor)aim.set(s.x,s.level+1.35+s.y*.5,s.z);
    const doorShot=boarding&&!map&&!drag?sin(PI*clamp((s.t-boarding.start)/doorTime,0,1)):0;
    if(doorShot)aim.lerp(offset.copy(car.position).lerp(person.position,.42).setY(.96),doorShot);
    if(!manor)aim.y+=s.level;
    if(map)aim.y=s.level;
    const deck=outer.deck(s.x,s.z),crossing=s.form==='car'?blend(deck,2.6,4.2):0;
    s.area=s.form==='orca'?'ocean':stop?.id||outer.region(s.x,s.z)||(deck<3?'sea':s.x>14&&s.x<32&&abs(s.z)<16?'pier':abs(s.x)>25||abs(s.z)>21?'sea':'posthouse');
    if(manor)s.area=estate.address(s);
    else if(!nearLake(s.x,s.z)&&s.form!=='orca')s.area='coast';
    center.lerp(aim,manor?1:a);
    // Chase is screen-relative on foot. Feeding the new heading back into the
    // camera would turn a held sidestep into a circle.
    if(!foot)trackYaw+=Math.atan2(sin(s.yaw-trackYaw),cos(s.yaw-trackYaw))*(1-exp(-6.2*dt));
    // Clear the compass vertically before shifting the sun to its right.
    const sunrisePan=portrait?.146+.166*short:0;
    const want=c?trackYaw:map?.046:.493-home*sunrisePan-village*.26;
    let desired=want+s.dx;
    if(doorShot)desired+=doorShot*bearing(car.rotation.y+boarding.side*1.22,desired);
    angle=a===1?desired:angle+Math.atan2(sin(desired-angle),cos(desired-angle))*a;
    // Stay in front of the parked car near the launch, then ease back over open water.
    const bankView=s.form==='orca'?blend(hypot(s.x-lastBank.x,s.z-lastBank.z),5,14):0;
    const pitch=lerp(lerp(foot?.24:.19,.19,village),portrait?.067+.077*blend(innerHeight,736,70):.125,home)+.035*crossing+.57*bankView;
    // At the widest walking zoom, frame the fields and the canal roofs together with the path.
    const panorama=foot&&s.zoom>1.15?max(blend(hypot(s.x+124,s.z+81),1,9),blend(hypot(s.x+29,s.z-3.4),1,9))*(1-blend(s.zoom-1.15,0,.44)):0;
    const reach=lerp(lerp(foot?7.6+7.8*panorama:19.5,foot?15.5+4.6*narrow:18,village),portrait?20.1+2*short:15.8,home)+court*.9+palace*2.7;
    const slope=map?1.218:manor?.19:c?.482+.28*bankView:lerp(lerp(pitch,.95,lift),-.165,grove);
    tilt=lerp(tilt,clamp(slope+s.dy,.06-.36*grove,1.43),bankView&&!map?1-exp(-8*dt):a);
    range=lerp(range,lerp((map?61:manor?5.4:c?12.38:s.form==='orca'?16.1-7.7*bankView:reach+1.9*grove)*s.zoom*(portrait?(c?1.13:1.04):1),portrait?7.5:5.1,doorShot),a);
    // On short displays widen the arrival lens instead of lowering the pivot
    // into the path: both the crest and the tablet need room below the HUD.
    const vista=grove*(portrait?12+23*(1-space):14.5+14*(1-space));
    field=lerp(field,(map?43:c?47:40.5)+(portrait?13:shore*8.4)+moving*2.1+vista,a);
    const first=firstPerson();
    syncWalkerVisibility();
    camera.fov=first?(portrait?80:68):field;camera.near=first?.06:.22;camera.updateProjectionMatrix();
    if(first){
      // Follow the resolved foot height, including jumps, without animation bob.
      angle=want+s.dx;
      camera.position.copy(person.position);camera.position.y+=1.52+(isle&&lakeFloor(s.x,s.z)?isle.groundHeight(s.x,s.z):0);
      camera.rotation.set(firstPitch,angle,0,'YXZ');
    }else{
      offset.set(sin(angle)*cos(tilt),sin(tilt),cos(angle)*cos(tilt)).multiplyScalar(range);
      if(manor&&!map){
        offset.multiplyScalar(estate.clearance(center,offset));
        if(offset.length()<1.1)person.visible=false;
      }
      camera.position.copy(center).add(offset);camera.lookAt(center);
    }
    // At a new stop, the physics step still saw the previous stop's camera.
    if(refresh&&foot&&!hasWalked)person.rotation.y=Math.atan2(camera.position.x-s.x,camera.position.z-s.z);
    const swim=s.form==='orca',vehicle=s.form==='car'||boarding;
    camera.updateMatrixWorld();focus.value.set(s.x,s.level+s.y+(swim?-.45:vehicle?.91:1.11),s.z);
    if(boarding)focus.value.copy(car.position).lerp(person.position,.48).setY(.92);
    focus.value.applyMatrix4(camera.matrixWorldInverse);
    if(swim)sightMask.value.set(.58,.86,-1.35);
    else if(vehicle)sightMask.value.set(boarding?.51:.61,.89,.16);
    else sightMask.value.set(1,1,.34);
    // Keep the low rail and its lamps continuous in front of the wheels.
    // Occluders closer to the lens still clear, even at maximum zoom.
    clearDepth.value=swim?.22:boarding?.4:vehicle?.45+crossing*min(7.25,range*.49):.92+crossing*min(7.25,range*.49);
    // The crown is nearly fifty metres from the landing at walking height.
    // Ease the water and land haze out together on the north approach.
    const horizon=range+(map?0:34*blend(hypot(s.x-stone.x,s.z-stone.z),44,26));
    if(isle)isle.horizon.value=horizon;
    scene.fog.near=horizon+1;scene.fog.far=horizon+(map?42:50);

  }
  function frame(ms){
    if(signal.aborted)return;
    if(document.hidden){raf=0;last=ms;return}
    raf=requestAnimationFrame(frame);
    if(state.paused){last=ms;return}
    const idle=state.t>=activeUntil&&!change&&!stick&&!drag&&!keys.size&&!state.y&&abs(state.speed)<.08;
    if(!refresh&&!presses.size&&ms-last<(idle?30:14))return;
    const dt=min(.072,(ms-last)*.001);last=ms;
    if(photo){photograph(dt);return}
    state.t+=dt;
    if(observing){
      surroundings(camera,dt);light.render();refresh=false;return;
    }
    const steps=Math.ceil(dt/.016),{x,z}=state;
    for(let j=0;j<steps;j++){
      physical(dt/steps);
      if(presses.size&&((j+1)*dt/steps>=.016||j===steps-1))presses.clear();
    }
    // Use ground covered after collision resolution, including partial steps.
    restorePose();
    if(boarding||driver)cabinPose(dt);
    else if(person.visible)(avatar||walker).update(dt,state.t,dt?hypot(state.x-x,state.z-z)/dt:0,state.y,state.night);
    transitionPose();drawSpray();light.follow(state.x,state.z);
    van.update(state.t,state.night,state.form==='car'?total:0,state.form==='car'?steer*.5:0);
    if(orca.visible)shoal.update(state.t,state.speed,state.night);

    compose(dt);surroundings(camera,dt);light.render();refresh=false;
    hud.frame(state,estate.action(state),angle,estate.gate(state));
  }
  day(0);reset();view(0);
  const unsubscribeEnvironment=environment.subscribe(()=>{if(!state.period)day(0)});
  environment.refresh();
  const clock=setInterval(()=>{if(!state.period)day(0)},15000);
  window.addEventListener('resize',resize,{signal});window.addEventListener('blur',halt,{signal});
  let raf;
  function start(){if(!raf&&!signal.aborted)raf=requestAnimationFrame(frame)}
  document.addEventListener('visibilitychange',()=>{
    halt();
    if(document.hidden){cancelAnimationFrame(raf);raf=0}
    else{last=performance.now();start()}
    if(!state.period)day(0);
  },{signal});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;halt()},{signal});
  canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;resize()},{signal});
  function dispose(){
    controller.abort();unsubscribeEnvironment();environment.dispose();cancelAnimationFrame(raf);clearInterval(clock);halt();
    canvas.onpointerup=canvas.onpointercancel=canvas.onpointerdown=canvas.onpointermove=null;
    canvas.onlostpointercapture=canvas.onwheel=canvas.ondblclick=null;
    avatar?.dispose();walker.dispose();
    light.renderer.dispose();light.renderer.forceContextLoss();
  }
  return {dispose,start,lake,estate,environment,state,snapshot,resume,restore,setMode,observe,pointCat,day,view,startOnFoot,jump,key,ride,halt,parcels,surface,travel,outer,setAvatar,
    get avatarName(){return avatar?.name},
    applyQuality(level){light.applyQuality(level);isle?.thinCrowns(light.low);refresh=true}};
}
