// A courtyard / B chase camera / C navigating from a map.
function driveIsland(T,canvas,hud,walker,monument){
  const controller=new AbortController(),signal=controller.signal;
  const {sin,cos,min,max,abs,PI,exp,hypot}=Math,V=T.Vector3;
  const clamp=(v,lo,hi)=>min(hi,max(lo,v)),lerp=(a,b,u)=>a+(b-a)*u,follow=(a,b,k,dt)=>lerp(a,b,1-exp(-dt*k));
  const bearing=(a,b)=>((a-b+PI)%(2*PI)+2*PI)%(2*PI)-PI;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.22,420);
  const light=printLight(T,scene,camera,canvas,signal),isle=makeCove(T,scene,light.sun,light.mountains,monument),van=mailvan(T),house=posthouse(T);
  const {studio,boxPos,parcels,outer}=isle;
  light.setRiver(isle.reflect);
  isle.warmPaving(light.renderer);
  scene.add(house.root,van.root);house.root.position.set(studio.x,0,studio.z);
  // The facade animates emissive materials only. Bake after placement so
  // picking and both shadow and colour passes use the same world matrices.
  house.root.updateMatrixWorld(true);
  house.root.traverse(o=>{o.matrixAutoUpdate=o.matrixWorldAutoUpdate=false});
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
  const state={mode:'follow',view:0,period:0,t:0,dx:0,dy:0,zoom:1,x:0,z:0,y:0,yaw:0,speed:0,night:0,show:true,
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
  for(const o of isle.yard.children)if(!o.isGroup||!parcels.some(p=>p.root===o))o.traverse(cutaway);
  house.root.traverse(cutaway);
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
  for(const p of parcels)p.shadow=contact(1.93*p.s,1.73*p.s,.59);
  // Droplets, wheel dust and contact flecks share one draw. Keep trajectories
  // in world space so the spray follows the curve of a turn.
  const puffs=Array.from({length:44},()=>({pos:new V(),tint:new T.Color(),life:0}));
  const cloud=new T.BufferGeometry(),pixelHeight={value:canvas.height};
  function stream(name,size){
    const attr=new T.BufferAttribute(new Float32Array(puffs.length*size),size).setUsage(T.DynamicDrawUsage);
    cloud.setAttribute(name,attr);return attr;
  }
  const positions=stream('position',3),tones=stream('tint',4),sizes=stream('diameter',1);
  const spray=new T.Points(cloud,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixelHeight,dark:isle.dark},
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
  // Doors use the same reach for a keyboard, a tap on the building and the HUD.
  const posts=[{...boxPos,id:'library',r:5.9,size:[2.15,2.95,1.5]},
    {x:21.5,z:-2.52,r:7.9,id:'pier',size:[6.4,5.3,4.95]},
    {x:7.42,z:-16.3,r:7.65,id:'light',size:[2.86,6.8,2.86]},
    ...outer.islands.filter(o=>!o.outdoor).map(o=>({...o,z:o.house+3.65,r:7.86}))];
  for(const p of posts)if(p.size)p.bounds=new T.Box3().setFromCenterAndSize(new V(p.x,p.size[1]/2,p.z),new V(...p.size));
  const nearby=()=>posts.find(p=>(state.form!=='orca'||p.id==='light')&&hypot(p.x-state.x,p.z-state.z)<p.r);
  const homeReach=()=>state.form!=='orca'&&hypot(state.x+3.65,state.z+.6)<8.82;
  let jumping=0,spring=0,steer=0,total=0,accel=0,roll=0,drift=0,skid=0,refresh=true,drag=null,stick=null,trackYaw=0,jumpBuffer=0;
  const center=new V(),offset=new V(),aim=new V(),origin={x:1,z:2.79,yaw:-1.428};
  // Each postcard leaves the visitor on the existing path with free controls.
  const viewpoints={
    terraces:{x:-124,z:-81,dx:-.89,dy:.18,zoom:1.59},
    village:{x:-29,z:3.4,dx:-1.35,dy:.28,zoom:1.59},
    rice:{x:1.77,z:-9.36,dx:-2.764,dy:-.05,zoom:.92},
    wheel:{x:12.96,z:.12,dx:.062,dy:.103,zoom:1.12},
    bridge:{x:15.53,z:1.16,dx:.622,dy:-.003,zoom:1.06},
    library:{x:-2.66,z:5.38,dx:-.12,dy:.09,zoom:.7},
    light:{x:7,z:-10,dx:-.36,dy:-.128,zoom:1.14}
  };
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
    fishShadow.visible=person.visible=walking;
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
  // Check the preferred side first, then fan out along the road. A van
  // parked diagonally on a bridge may have no room at any of its four sides.
  function clearSpot(center,bearing,distance,sideOnly=false){
    for(const k of sideOnly?[0,1,-1,2,-2]:[0,8,4,-4,2,-2,6,-6,1,-1,3,-3,5,-5,7,-7]){
      const angle=bearing+k*PI/8,x=center.x+sin(angle)*distance,z=center.z+cos(angle)*distance;
      if(isle.allowed(x,z)&&!outer.railing(x,z,1.18)&&!isle.solid.some(([u,v,r])=>hypot(x-u,z-v)<r+1.05)&&
        ![...outer.islands,{x:studio.x,house:studio.z}].some(o=>abs(x-o.x)<6.05&&abs(z-o.house)<4.58))return {x,z};
    }
  }
  function ride(){
    if(photo||state.inside||state.paused)return;
    if(boarding){
      const a=boarding,elapsed=clamp(state.t-a.start,0,doorTime);
      halt();driver=!driver;state.form=driver?'car':'fish';state.x=driver?car.position.x:a.path.x;state.z=driver?car.position.z:a.path.z;
      a.start=state.t-doorTime+elapsed;activeUntil=state.t+doorTime+.45;hud.changed?.(state.form);return;
    }
    halt();state.tour=state.y=jumping=spring=0;
    if(state.form==='fish'){
      if(!isle.allowed(state.x,state.z))return hud.shallows?.();
      // Reuse a nearby parked car. Away from it, call the car to a free spot beside the walker.
      if(hypot(state.x-car.position.x,state.z-car.position.z)>3.2){
        // Put the driver's side toward the current lens, so the roof doesn't hide the step in.
        const away=Math.atan2(state.x-camera.position.x,state.z-camera.position.z);
        const spot=clearSpot(state,away,2.18,true)||clearSpot(state,away,1.65,true)||clearSpot(state,away,2.18);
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
    const exit=landing?lastBank:state.form==='orca'?clearSpot(car.position,left,2.8):
      clearSpot(car.position,left,1.86,true)||clearSpot(car.position,left,2.35,true)||
      clearSpot(car.position,left+PI,1.86,true)||clearSpot(car.position,left+PI,2.35,true);
    if(!exit)return hud.blocked?.();
    Object.assign(state,exit);form('fish');
  }
  let angle=.36,tilt=.59,range=28,field=34,last=0,room;
  const ray=new V(),sight=new V(),roomOrigin=new V(),rooms={};
  let pins={};
  const roomView={},look=new V(),visitPoint=new V(),lateral=new V();
  let pendingRoomView;
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  const builders={hearth:()=>makeHearth(T,hud.effect),loft:()=>makeLoft(T),cafe:()=>makeTeaRoom(T,hud.effect),work:()=>makeInkRoom(T,hud.seal),
    former:()=>makeFormerRoom(T),camp:()=>makeStarRoom(T),pier:()=>makePierRoom(T),light:()=>makeBeaconRoom(T),library:()=>makeLibraryRoom(T,hud.effect),
    sunrise:()=>makeSunriseRoom(T),opera:()=>makeOperaRoom(T),granary:()=>makeGranaryRoom(T),silk:()=>makeSilkRoom(T)};
  function setRoomCamera(){
    room.camera.zoom=1;room.camera.clearViewOffset();
    room.resize(camera.aspect);roomOrigin.copy(room.camera.position);
    if(room.target)sight.copy(room.target);
    else room.camera.getWorldDirection(sight).multiplyScalar(9).add(roomOrigin);
    lateral.subVectors(sight,roomOrigin).cross(room.camera.up).normalize();
    Object.assign(roomView,{pan:0,tilt:0,zoom:1,cropX:0,cropY:0,slide:0,depth:0,focus:null,amount:0,until:0});
  }
  function inside(on,area='hearth'){
    halt();state.tour=0;
    activeUntil=state.t+1;
    if(state.inside)room.leave?.();
    if(on){
      if(typeof area==='boolean')area=area?'loft':'hearth';
      room=rooms[area]??=builders[area]();
      pins={};for(const id in room.spots)pins[id]=new V();
      setRoomCamera();
      if(pendingRoomView){
        Object.assign(roomView,pendingRoomView);pendingRoomView=null;
      }else roomView.arrival=state.t;
    }
    state.inside=on;state.room=on?area:null;refresh=true;
    return on?room:null;
  }
  function interact(id,part){
    if(!state.inside||!pins[id])return;
    if(room.act?.(id,state.t,part)===false)return false;
    activeUntil=state.t+5;
    if(state.room==='light')isle.beaconOn=room.lit!==false;
    // The album and journal come to the reader on their own.
    if(id==='books'||id==='desk'){roomView.until=0;return}
    // The brush and its paper must stay directly beneath the player's fingers.
    if(calm.matches||state.room==='work'||roomView.zoom>1.12)return;
    roomView.focus=id;roomView.until=state.t+2.45;
  }
  const openedRooms=new WeakSet();
  function drawRoom(target){
    const restore=[];
    target.scene.traverseVisible(o=>{if(o.isMesh&&o.frustumCulled){restore.push(o);o.frustumCulled=false}});
    try{light.render(target.scene,target.camera);openedRooms.add(target)}
    finally{for(const o of restore)o.frustumCulled=true}
  }
  function indoors(dt){
    const eye=room.camera,v=roomView;
    room.update(state.t,state.night,state.hour);
    const walk=(Number(keys.has('w'))-Number(keys.has('s'))),side=Number(keys.has('d'))-Number(keys.has('a'));
    if(walk||side){
      v.until=0;v.depth=clamp(v.depth+dt*.26*walk,-.035,.23);v.slide=clamp(v.slide+dt*side*1.7,-1.1,1.1);
    }
    v.amount=follow(v.amount,state.t<v.until?1:0,state.t<v.until?5.2:3.6,dt);
    const close=state.room==='hearth'||state.room==='loft',detail=v.amount*(close?.38:.085);
    look.copy(sight);
    if(v.focus){
      const spot=room.spots[v.focus];
      if(v.amount<.01||!v.aim)v.aim=new V().fromArray(spot);
      v.aim.lerp(visitPoint.fromArray(spot),1-exp(-8*dt));look.lerp(v.aim,detail);
    }
    eye.position.copy(roomOrigin).sub(sight).applyAxisAngle(eye.up,v.pan*.4).add(sight).lerp(sight,v.depth).addScaledVector(lateral,v.slide);
    eye.lookAt(look.addScaledVector(lateral,v.slide*.8));
    eye.rotateY(v.pan*.62);eye.rotateX(v.tilt);eye.zoom=v.zoom*(1+.83*detail);
    // Keep the gentle approach in the projection, avoiding a second scaled
    // full-screen surface as the curtain lifts. Picking shares this camera.
    if(!calm.matches&&v.arrival!=null)eye.zoom*=1+.046*(1-clamp((state.t-v.arrival)/.68,0,1))**3;
    eye.setViewOffset(innerWidth,innerHeight,v.cropX,v.cropY,innerWidth,innerHeight);eye.updateMatrixWorld();
    for(const id in pins)pins[id].fromArray(room.spots[id]).project(eye);
    // A focus change can expose meshes just outside the opening camera.
    if(state.room==='hearth'&&!openedRooms.has(room)){
      drawRoom(room);
    }else light.render(room.scene,eye);
    hud.room(state,pins,room.labels);
  }
  // Let the first room draw finish on the GPU before revealing its controls.
  // Never spin or block the UI on the driver, even on context loss.
  function reveal(done){
    const gl=light.renderer.getContext();
    if(state.room!=='hearth'||!gl.fenceSync||gl.isContextLost())return done();
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),start=performance.now();
    if(!fence)return done();
    gl.flush();
    function check(){
      if(!gl.isContextLost()&&performance.now()-start<1200&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){requestAnimationFrame(check);return}
      gl.deleteSync(fence);done();
    }
    check();
  }
  function surface(x,y){
    if(state.inside)return 'hearth';
    ray.set(x/innerWidth*2-1,1-y/innerHeight*2,.5).unproject(camera).sub(camera.position);
    if(ray.y>=0)return 'sky';
    ray.multiplyScalar(-camera.position.y/ray.y).add(camera.position);
    return isle.water(ray.x,ray.z)?'sea':state.area;
  }
  function day(period){
    state.period=period;
    const d=new Date(),local=d.getHours()+d.getMinutes()/60,h=[local,6.43,12.25,17.84,23][period];
    state.hour=h;state.night=light.set(h);spot.intensity=state.night*42;refresh=true;
    hud.day(period,d);
  }
  function view(i){
    if(photo)return;
    if(i===1&&state.form==='fish')trackYaw=state.yaw;
    state.view=i;state.dx=state.dy=0;state.zoom=1;hud.view(i);refresh=true;
  }
  function halt(){if(drag?.ink)room.stroke('end',hitTest,state.t);keys.clear();presses.clear();stick=null;drag=null;state.speed=0;drift=steer=jumpBuffer=0;hud.joystick(null)}
  const firstPerson=()=>state.mode==='first'&&state.form==='fish'&&state.view!==2&&!boarding&&!change&&!state.inside;
  function syncWalkerVisibility(){
    if(state.form==='fish'&&!boarding&&!change)person.visible=fishShadow.visible=!firstPerson();
  }
  let photo=null,firstPitch=0;
  function setMode(mode){
    if(state.inside||state.paused||mode===state.mode)return;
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
      drag=null;firstPitch=0;refresh=true;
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
    p.y=clamp(p.y+step*axis('e','q'),.18,90);
    presses.clear();
    camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();
    // No subject cutaway in the free lens. Cull and light around the photographer.
    focus.value.set(0,0,1);sightMask.value.z=0;
    light.follow(p.x,p.z);isle.cull(camera,p.x,p.z);light.render();
  }
  function park({x,z,yaw}=berth){
    car.position.set(x,.047,z);car.rotation.set(0,yaw,0);
    shadow.position.set(x,.058,z);shadow.rotation.y=yaw;
  }
  // Keep the walking rig, not transient motion, input, or the free photo lens.
  function snapshot(){
    const {x,z,yaw,form,view,dx,dy,zoom,period}=state;
    const {pan,tilt,zoom:scale,cropX,cropY,slide,depth}=roomView;
    const framing=state.inside?{pan,tilt,scale,cropX,cropY,slide,depth,width:innerWidth,height:innerHeight}:null;
    return {version:1,x,z,yaw,form,view,dx,dy,zoom,period,mode:photo?.mode??state.mode,
      framing,trackYaw,firstPitch,hasWalked,bank:{...lastBank},van:{x:car.position.x,z:car.position.z,yaw:car.rotation.y}};
  }
  function restore(saved){
    const {west,east,north,south}=outer.bounds;
    const within=(n,low,high)=>Number.isFinite(n)&&n>=low&&n<=high;
    const pose=p=>p&&within(p.x,west,east)&&within(p.z,north,south)&&within(p.yaw,-1e6,1e6);
    if(saved?.version!==1||!pose(saved)||!pose(saved.bank)||!pose(saved.van))return false;
    const {x,z,yaw,form:kind,view:lens,dx,dy,zoom,period,mode}=saved;
    if(!['car','fish','orca'].includes(kind)||!['first','follow'].includes(mode)||
       ![0,1,2].includes(lens)||![0,1,2,3,4].includes(period)||typeof saved.hasWalked!=='boolean'||
       !within(dx,-1e6,1e6)||!within(dy,-.34,.68)||!within(zoom,.61,1.59)||
       !within(saved.trackYaw,-1e6,1e6)||!within(saved.firstPitch,-1.4,1.4))return false;
    if(saved.framing){
      const {pan,tilt,scale,cropX,cropY,slide,depth,width,height}=saved.framing;
      // As on resize, reset the indoor crop if the viewport has changed.
      if(width===innerWidth&&height===innerHeight&&within(pan,-.52,.52)&&within(tilt,-.23,.21)&&
         within(scale,1,3)&&within(cropX,-width,width)&&within(cropY,-height,height)&&
         within(slide,-1.1,1.1)&&within(depth,-.035,.23)){
        pendingRoomView={pan,tilt,zoom:scale,cropX,cropY,slide,depth};
      }
    }
    halt();park(saved.van);form(kind,true);view(lens);day(period);setMode(mode);
    Object.assign(state,{x,z,yaw,dx,dy,zoom});
    trackYaw=saved.trackYaw;firstPitch=saved.firstPitch;hasWalked=saved.hasWalked;
    lastBank={x:saved.bank.x,z:saved.bank.z,yaw:saved.bank.yaw};
    if(hasWalked)person.rotation.y=yaw+PI;
    return true;
  }
  function reset(){
    halt();Object.assign(state,origin,{y:0,speed:0,dx:0,dy:0,zoom:1,inside:false,tour:0});
    total=roll=accel=spring=jumping=0;trackYaw=state.yaw;lastBank=coast;form('car',true);park();
    for(const p of parcels){p.resting=false;p.vx=p.vy=p.vz=p.spin=0;p.root.position.set(p.x,.4*p.s,p.z);p.root.rotation.set(0,p.angle,0)}
    for(const p of puffs)p.life=0;
    spray.visible=false;
    refresh=true;
  }
  // Arriving on foot leaves the van at its berth and the keeper at her door.
  function startOnFoot(){reset();form('fish',true)}
  let itinerary=outer.loop;
  function travel(id){
    reset();view(0);
    // reset() leaves the van in the driving form so it snaps to the player
    // origin; the courtyard, the camp and the villages are visited on foot so
    // the keeper is in view and the van stays at its berth. The pier is the one
    // stop you roll up to in the van, which is the framing it was built for.
    if(id==='tour'||id==='north'){
      itinerary=id==='north'?outer.northLoop:outer.loop;
      state.tour=1;hud.used();return;
    }
    if(id!=='pier')form('fish',true);
    if(id==='beach'){
      // W follows the camera on foot. Look out past the bow of the sampan,
      // leaving the parked van at the edge of the frame and open water ahead.
      Object.assign(state,coast,{dx:-3.02,dy:-.053,zoom:.946});trackYaw=state.yaw;
      car.position.set(24.2,.047,5.1);car.rotation.set(0,coast.yaw,0);shadow.position.set(24.2,.058,5.1);shadow.rotation.y=coast.yaw;
      return;
    }
    if(id==='home')return;
    if(Object.hasOwn(viewpoints,id)){
      Object.assign(state,viewpoints[id]);trackYaw=state.yaw=.493+state.dx;hud.used();return;
    }
    const [x,z,yaw]=id==='pier'?[21,1.95,-2.52]:outer.islands.find(o=>o.id===id).park;
    // Keep the pine to the left of the fire and the moon above the observatory.
    if(id==='orange'){Object.assign(state,{x:130,z:-85,yaw:-1.42,dx:-1.65,dy:-.18,zoom:1.52});trackYaw=state.yaw;hud.used();return}
    if(id==='camp'){state.dx=.13;state.dy=-.033}
    Object.assign(state,{x,z,yaw});trackYaw=yaw;hud.used();
  }
  function takeOff(){
    jumping=state.form==='fish'?4.5:6.05;spring=-.086;jumpBuffer=0;
  }
  function jump(){
    if(photo||state.paused||state.inside||boarding)return;
    hud.used();
    // She hops about 0.6 m; the van keeps a taller arcade hop. A press in the
    // air becomes a buffered hop on landing.
    if(state.y<=.005)takeOff();else jumpBuffer=.16;
  }
  function resize(){light.resize();if(state.inside)setRoomCamera();refresh=true}
  function key(k,down){
    if(!down){keys.delete(k);return}
    if(state.paused)return;
    if(photo){presses.add(k);keys.add(k);return}
    if(state.inside){keys.add(k);return}
    // Keep a direction pressed and released between two draws for one short step.
    if(state.form==='fish'&&k!=='shift'&&!keys.has(k))presses.add(k);
    keys.add(k);state.tour=0;hud.used();
  }
  const viewDir=()=>angle;
  const cast=(e,eye)=>hitTest.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},eye);
  function pen(phase,e){cast(e,room.camera);return room.stroke(phase,hitTest,state.t)}
  // Zoom around a point on the actual page. The camera's projection also
  // drives the ink ray and gold markers, so neither drifts after a pinch.
  function magnify(factor,x,y,dx=0,dy=0){
    const v=roomView,next=clamp(v.zoom*factor,1,3),scale=next/v.zoom;
    function crop(offset,anchor,delta,size){
      const limit=size*(next-1)*.5;
      return clamp(offset*scale+(anchor-size*.5)*(scale-1)-delta,-limit,limit);
    }
    v.cropX=crop(v.cropX,x,dx,innerWidth);v.cropY=crop(v.cropY,y,dy,innerHeight);
    v.zoom=next;v.until=0;
  }
  function span(a,b){return max(1,hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
  // Raycast the actual moving pieces, never the whole set. A few large or
  // hollow props (e.g. the armillary rings) use a solid picking volume.
  const targetPoint=new V(),hits=[];
  function closestObject(e){
    let best=clamp(innerHeight*.086*roomView.zoom,30,105),which;
    for(const [id,p] of Object.entries(pins)){
      const x=e.clientX-(p.x+1)*innerWidth/2,y=e.clientY-(1-p.y)*innerHeight/2;
      const distance=hypot(x*.81,y);
      if(p.z<1&&distance<best){which=id;best=distance}
    }
    if(which&&best<13&&!room.reading&&which!=='wash')return {id:which};
    cast(e,room.camera);
    let depth=Infinity,selected;
    for(const id in room.targets){
      const parts=room.targets[id];
      for(let part=0;part<parts.length;part++){
        const obj=parts[part];
        let distance;
        if(obj.isSphere||obj.isBox3){
          const hit=obj.isSphere?hitTest.ray.intersectSphere(obj,targetPoint):hitTest.ray.intersectBox(obj,targetPoint);
          if(!hit)continue;
          distance=targetPoint.distanceTo(hitTest.ray.origin);
        }else{
          if(!obj.visible)continue;
          hits.length=0;hitTest.intersectObject(obj,true,hits);
          const hit=hits.find(h=>!h.object.material.transparent&&h.object.visible);
          if(!hit)continue;
          distance=hit.distance;
        }
        if(distance<depth){depth=distance;selected={id,part}}
      }
    }
    return selected||(!room.reading&&which&&{id:which});
  }
  function begin(e){
    if(state.paused||e.button!==0)return;
    const touch=e.pointerType!=='mouse';
    if(state.inside){
      if(drag){
        if(!touch||drag.second)return;
        if(drag.ink)room.stroke('end',hitTest,state.t);
        drag.ink=drag.waitForInk=false;drag.moved=true;drag.second=e;
      }else{
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,base:roomView.pan,pitch:roomView.tilt,first:e,
          waitForInk:touch&&room.stroke,ink:!touch&&room.stroke&&pen('start',e)};
      }
    }
    else if(touch&&!stick&&(!(photo||firstPerson())||e.clientX<innerWidth/2)){
      stick={id:e.pointerId,x:e.clientX,y:e.clientY,u:0,v:0};hud.joystick(stick);
    }else drag={id:e.pointerId,x:e.clientX,y:e.clientY,base:photo?.yaw??state.dx,pitch:photo?.pitch??(firstPerson()?firstPitch:state.dy)};
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e){
    if(state.paused)return;
    if(state.inside&&!drag&&e.pointerType==='mouse')canvas.style.cursor=closestObject(e)?'pointer':room.stroke?'crosshair':'grab';
    if(drag?.second){
      const a=drag.first,b=drag.second;
      if(e.pointerId===drag.id)drag.first=e;
      else if(e.pointerId===b.pointerId)drag.second=e;
      else return;
      const dx=(drag.first.clientX+drag.second.clientX-a.clientX-b.clientX)/2;
      const dy=(drag.first.clientY+drag.second.clientY-a.clientY-b.clientY)/2;
      magnify(span(drag.first,drag.second)/span(a,b),(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,dx,dy);
    }else if(stick&&stick.id===e.pointerId){
      stick.u=e.clientX-stick.x;stick.v=e.clientY-stick.y;hud.joystick(stick);
      if(!photo&&hypot(stick.u,stick.v)>8){state.tour=0;hud.used()}
    }else if(drag&&drag.id===e.pointerId){
      if(drag.waitForInk){drag.ink=pen('start',drag.first);drag.waitForInk=false}
      const prev=drag.first;drag.first=e;
      if(drag.ink){pen('move',e);return}
      if(state.inside){
        if(!drag.moved&&hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
        drag.moved=true;roomView.until=0;
        if(roomView.zoom>1.01){magnify(1,0,0,e.clientX-prev.clientX,e.clientY-prev.clientY);return}
        roomView.pan=clamp(drag.base+(e.clientX-drag.x)*.0021,-.52,.52);roomView.tilt=clamp(drag.pitch-(e.clientY-drag.y)*.0016,-.23,.21)
      }
      else {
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
    if(drag?.second?.pointerId===e.pointerId)drag=null;
    if(drag?.id===e.pointerId){if(drag.ink)room.stroke('end',hitTest,state.t);drag=null}
  }
  // A tap on the actual facade works, too. End drag gestures without opening the house.
  const hitTest=new T.Raycaster();
  canvas.onpointerup=e=>{
    if(photo)return;
    const start=stick?.id===e.pointerId?stick:drag;
    if(!start||start.id!==e.pointerId||state.paused||start.moved||start.ink||hypot(e.clientX-start.x,e.clientY-start.y)>6)return;
    if(state.inside){
      if(start.waitForInk&&pen('start',e)){start.ink=true;return}
      const target=closestObject(e);if(target)hud.act(target.id,target.part);
      return;
    }
    cast(e,camera);
    const item=nearby();
    if(item&&(item.bounds?hitTest.ray.intersectsBox(item.bounds):hitTest.intersectObject(outer.buildings[item.id],true).length))hud.enter(item.id);
    else if(homeReach()&&hitTest.intersectObject(house.root,true).length)hud.enter('hearth');
  };
  canvas.onpointerdown=begin;canvas.onpointermove=move;canvas.onlostpointercapture=release;
  canvas.onwheel=e=>{e.preventDefault();if(photo||state.paused)return;if(state.inside)magnify(exp(-e.deltaY*.00093),e.clientX,e.clientY);else state.zoom=clamp(state.zoom*exp(e.deltaY*.00093),.61,1.59)};
  canvas.ondblclick=e=>{if(photo||state.paused)return;if(!state.inside)view(state.view);else if(!room.stroke&&!closestObject(e))setRoomCamera()};
  // Static obstacles, expanded by the largest body. Preserve insertion order:
  // a push across a cell edge resumes at the next index in the original list.
  const blocks=new Map(),bin=v=>Math.floor(v/8);
  isle.solid.forEach(([x,z,r],i)=>{
    const h=r+1.025;
    for(let a=bin(x-h);a<=bin(x+h);a++)for(let b=bin(z-h);b<=bin(z+h);b++){
      const key=a*1024+b;
      if(!blocks.has(key))blocks.set(key,[]);
      blocks.get(key).push(i);
    }
  });
  function resolveSolids(s,r,repel){
    const a=bin(s.x),b=bin(s.z),ids=blocks.get(a*1024+b),solid=isle.solid;
    if(!ids)return;
    for(let j=0;j<ids.length;j++){
      const o=solid[ids[j]];repel(o[0],o[1],o[2]+r);
      if(bin(s.x)!==a||bin(s.z)!==b){
        for(let i=ids[j]+1;i<solid.length;i++){
          const next=solid[i];repel(next[0],next[1],next[2]+r);
        }
        return;
      }
    }
  }
  const held=k=>keys.has(k)||presses.has(k);
  const northernStops=outer.islands.filter(o=>o.north),buildings=outer.islands.filter(o=>!o.outdoor);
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
    const grass=isle.path(s.x,s.z)>.11,boost=keys.has('shift');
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
      const demand=throttle>0?top:throttle<0?(v>.3?0:-5.02):0;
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
    const {west,east,north,south}=outer.bounds;
    s.x=clamp(s.x,west,east);s.z=clamp(s.z,north,south);repel(7.42,-16.3,2.79);
    // The parked body is a capsule running between the axles. A walker
    // can slide around its bumper, but cannot step inside the cabin.
    if(s.form==='fish'){
      const ux=sin(car.rotation.y),uz=cos(car.rotation.y),p=car.position;
      const along=clamp((s.x-p.x)*ux+(s.z-p.z)*uz,-1.04,1.04);
      repel(p.x+along*ux,p.z+along*uz,1.44);
    }
    const bodyRadius=s.form==='car'?1.025:.74;
    resolveSolids(s,bodyRadius,repel);
    outer.railing(s.x,s.z,s.form==='car'?1.21:.83,repel);
    for(const o of buildings)if(abs(s.x-o.x)<6&&abs(s.z-o.house)<4.6)repel(clamp(s.x,o.x-4.84,o.x+4.84),clamp(s.z,o.house-3.38,o.house+3.38),1.13);
    repel(clamp(s.x,studio.x-4.33,studio.x+4.33),clamp(s.z,studio.z-3.1,studio.z+3.1),1.19);
    const surface=isle.surface(s.x,s.z),land=surface===1,wet=surface===-1;
    if(land){bankPose.x=s.x;bankPose.z=s.z;bankPose.yaw=s.yaw+PI;lastBank=bankPose}
    if(!land&&(s.tour||s.form==='car'&&outer.deck(s.x,s.z)<2.9)){
      if(isle.allowed(oldX,s.z))s.x=oldX;
      else if(isle.allowed(s.x,oldZ))s.z=oldZ;
      else {s.x=oldX;s.z=oldZ}
    }else if(wet&&s.form!=='orca'){
      if(s.form==='car'){
        // Keep the return path clear, including when reversing into the sea.
        const inland=Math.atan2(lastBank.x-s.x,lastBank.z-s.z);
        const park=clearSpot(lastBank,inland,3.4)||clearSpot(lastBank,inland,2.8)||lastBank;
        car.position.set(park.x,.047,park.z);shadow.position.set(park.x,.058,park.z);
      }
      form('orca');jumping=2.8;
    }else if(!wet&&s.form==='orca'){
      const p=car.position;
      const bank=hypot(s.x-p.x,s.z-p.z)>2.5?s:clearSpot(p,Math.atan2(s.x-p.x,s.z-p.z),2.8);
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
      person.position.set(s.x,.06+s.y,s.z);
      // Keep the camera-facing arrival pose until the first intentional step.
      const face=hasWalked?s.yaw+PI:Math.atan2(camera.position.x-s.x,camera.position.z-s.z);
      const turnBy=bearing(face,person.rotation.y)*(1-exp(-dt*(hasWalked?24:6)));
      person.rotation.y+=clamp(turnBy,-18*dt,18*dt);
      fishShadow.position.set(s.x,.065,s.z);fishShadow.rotation.y=s.yaw;fishShadow.material.opacity=.78/(1+s.y*2.4);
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
  let moment='',until=0;
  function outdoor(id){
    isle.act(id,state.t,state.x);
    if(id==='orange')return;
    moment=id;until=state.t+(id==='bridge'?7:4.8);
  }
  function compose(dt){
    const s=state,portrait=camera.aspect<.94,foot=s.form==='fish';
    const a=refresh?1:1-exp(-4.95*dt),moving=foot?0:min(1,abs(s.speed)/9);
    const c=s.view===1,map=s.view===2;
    const lead=foot?0:c?.27:.19;
    // Let the roofline and the horizon share the frame while standing in the
    // courtyard. Ease back to the travelling view as the visitor leaves it.
    const blend=(d,inner,span)=>{const u=clamp((d-inner)/span,0,1);return 1-u*u*(3-2*u)};
    if(refresh||map||c||drag||stick||s.speed||keys.size)until=0;
    const detail=moment==='rice'?0:1-blend(until-s.t,0,1.25);
    const courtyard=!map&&!c&&s.form!=='orca';
    const home=courtyard?blend(hypot(s.x-origin.x,s.z-origin.z),3.4,8.6):0;
    aim.set(s.x-sin(s.yaw)*s.speed*lead,(s.form==='orca'?-.13:foot?1.0:1.07)+s.y*.34,s.z-cos(s.yaw)*s.speed*lead);
    // Frame the eaves in the opening shot. When orbiting or zooming in, ease
    // the pivot back to the walker; leave room for the controls on short screens.
    const space=portrait?clamp((innerHeight-480)/250,0,1):clamp((innerHeight-280)/175,0,1);
    const framing=foot?(.68+.32*space)*blend(1-s.zoom,0,.51)*blend(abs(s.dy),.03,.55)*blend(1-cos(s.dx),0,.71):1;
    const front=home*framing;
    // On a tall screen, frame the sun between the eaves and the compass. On a
    // shorter phone leave it over the roof in the gap between the two controls.
    const short=portrait?blend(innerHeight,806,36):0;
    aim.x+=front*(portrait?foot?-3.6:-2.16:.28);aim.z-=front*(foot?3.34:.58);
    aim.y+=front*(portrait?3.31-.66*short:1.98);
    const stop=outer.islands.find(o=>hypot(o.x-s.x,o.house-s.z)<17);
    const village=stop&&courtyard?blend(hypot(stop.x-s.x,stop.house-s.z),8,9):0;
    // The approach to the tea house and the return from the observatory run
    // behind their roofs. Rise over the ridge before the eaves fill the view.
    let lift=0;
    if(courtyard&&s.form==='car')for(const o of outer.islands){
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
    if(detail)aim.lerp(moment==='bridge'?offset.set(13.95,.2,-2.55):offset.set(10.93,1.46,-4.7),detail);
    const doorShot=boarding&&!map&&!drag?sin(PI*clamp((s.t-boarding.start)/doorTime,0,1)):0;
    if(doorShot)aim.lerp(offset.copy(car.position).lerp(person.position,.42).setY(.96),doorShot);
    if(map)aim.y=0;
    const deck=outer.deck(s.x,s.z),crossing=s.form==='car'?blend(deck,2.6,4.2):0;
    s.area=s.form==='orca'?'ocean':stop?.id||outer.region(s.x,s.z)||(deck<3?'sea':s.x>14&&s.x<32&&abs(s.z)<16?'pier':abs(s.x)>25||abs(s.z)>21?'sea':'home');
    center.lerp(aim,a);
    // Chase is screen-relative on foot. Feeding the new heading back into the
    // camera would turn a held sidestep into a circle.
    if(!foot)trackYaw+=Math.atan2(sin(s.yaw-trackYaw),cos(s.yaw-trackYaw))*(1-exp(-6.2*dt));
    // Clear the compass vertically before shifting the sun to its right.
    const sunrisePan=portrait?.146+.166*short:0;
    const capePan=portrait&&foot?-.38*blend(hypot(s.x-130,s.z+85),1,8):0;
    const want=c?trackYaw:map?.046:.493-home*sunrisePan-village*.26-capePan;
    let desired=want+s.dx+detail*bearing(moment==='bridge'?.43:.34,want+s.dx);
    if(doorShot)desired+=doorShot*bearing(car.rotation.y+boarding.side*1.22,desired);
    angle+=Math.atan2(sin(desired-angle),cos(desired-angle))*a;
    // Stay in front of the parked car near the launch, then ease back over open water.
    const bankView=s.form==='orca'?blend(hypot(s.x-lastBank.x,s.z-lastBank.z),5,14):0;
    const pitch=lerp(lerp(foot?.24:.19,.19,village),portrait?.067+.077*blend(innerHeight,736,70):.125,home)+.035*crossing+.57*bankView;
    // At the widest walking zoom, frame the fields and the canal roofs together with the path.
    const panorama=foot&&s.zoom>1.15?max(blend(hypot(s.x+124,s.z+81),1,9),blend(hypot(s.x+29,s.z-3.4),1,9))*(1-blend(s.zoom-1.15,0,.44)):0;
    const reach=lerp(lerp(foot?7.6+7.8*panorama:19.5,foot?15.5+4.6*narrow:18,village),portrait?20.1+2*short:15.8,home)+court*.9+palace*2.7;
    tilt=lerp(tilt,lerp(clamp((map?1.218:c?.482+.28*bankView:lerp(pitch,.95,lift))+s.dy,.06,1.43),moment==='bridge'?.92:.56,detail),bankView&&!map?1-exp(-8*dt):a);
    range=lerp(range,lerp((map?61:c?12.38:s.form==='orca'?16.1-7.7*bankView:reach)*s.zoom*(portrait?(c?1.13:1.04):1),portrait?7.5:5.1,doorShot),a);
    field=lerp(field,(map?43:c?47:40.5)+(portrait?13:shore*8.4)+moving*2.1,a);
    const first=firstPerson();
    syncWalkerVisibility();
    camera.fov=first?(portrait?80:68):field;camera.near=first?.06:.22;camera.updateProjectionMatrix();
    if(first){
      // Follow the resolved foot height, including jumps, without animation bob.
      angle=want+s.dx;
      camera.position.copy(person.position);camera.position.y+=1.52+isle.groundHeight(s.x,s.z);
      camera.rotation.set(firstPitch,angle,0,'YXZ');
    }else{
      offset.set(sin(angle)*cos(tilt),sin(tilt),cos(angle)*cos(tilt)).multiplyScalar(range);
      camera.position.copy(center).add(offset);camera.lookAt(center);
    }
    // At a new stop, the physics step still saw the previous stop's camera.
    if(refresh&&foot&&!hasWalked)person.rotation.y=Math.atan2(camera.position.x-s.x,camera.position.z-s.z);
    const swim=s.form==='orca',vehicle=s.form==='car'||boarding;
    camera.updateMatrixWorld();focus.value.set(s.x,s.y+(swim?-.45:vehicle?.91:1.11),s.z);
    if(boarding)focus.value.copy(car.position).lerp(person.position,.48).setY(.92);
    focus.value.applyMatrix4(camera.matrixWorldInverse);
    if(swim)sightMask.value.set(.58,.86,-1.35);
    else if(vehicle)sightMask.value.set(boarding?.51:.61,.89,.16);
    else sightMask.value.set(1,1,.34);
    // Keep the low rail and its lamps continuous in front of the wheels.
    // Occluders closer to the lens still clear, even at maximum zoom.
    clearDepth.value=swim?.22:boarding?.4:vehicle?.45+crossing*min(7.25,range*.49):.92+crossing*min(7.25,range*.49);
    isle.horizon.value=range;scene.fog.near=range+1;scene.fog.far=range+(map?42:50);
    isle.cull(camera,s.x,s.z);
    if(warmSwimmer&&!restoreSectors){
      const restoreYard=innerWidth>850?isle.primeSectors():null;
      // The parked car is outside the walking camera. Compile alone doesn't
      // exercise its colour pass or vertex bindings before the first ride.
      const parked=[];
      car.traverseVisible(o=>{if(o.isMesh&&o.frustumCulled){parked.push(o);o.frustumCulled=false}});
      restoreSectors=()=>{for(const o of parked)o.frustumCulled=true;restoreYard?.()};
    }
  }
  let warmSwimmer=true,restoreSectors;
  function frame(ms){
    if(signal.aborted)return;
    raf=requestAnimationFrame(frame);
    if(document.hidden||state.paused){last=ms;return}
    const idle=state.t>=activeUntil&&!change&&!stick&&!drag&&!keys.size&&!state.y&&abs(state.speed)<.08;
    if(!refresh&&!presses.size&&ms-last<(idle?30:14))return;
    const dt=min(.072,(ms-last)*.001);last=ms;
    if(photo){photograph(dt);return}
    state.t+=dt;
    if(state.inside){indoors(dt);refresh=false;return}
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
    if(orca.visible||warmSwimmer)shoal.update(state.t,state.speed,state.night);
    house.update(state.t,state.night);isle.step(state.t,state.night,state.x,state.z);isle.swim(state);
    // Exercise the morph texture and depth programs under the courtyard on the
    // loading frame. compile() alone misses the shadow pass and texture upload.
    const prime=warmSwimmer&&!orca.visible;
    // Exercise the point shader and all three buffers with a transparent point.
    const primeSpray=warmSwimmer&&!spray.visible;
    if(primeSpray){cloud.setDrawRange(0,1);spray.visible=true}
    if(prime){orca.position.set(state.x,-.35,state.z);orca.scale.setScalar(.001);orca.visible=true}
    if(warmSwimmer){
      // Upload the study before the loading cover lifts. Draw the island last.
      const study=rooms.hearth??=builders.hearth();
      study.resize(camera.aspect);study.update(state.t,state.night,state.hour);drawRoom(study);
    }
    compose(dt);light.render();refresh=false;
    if(restoreSectors){restoreSectors();restoreSectors=null}
    if(prime){orca.visible=false;orca.scale.setScalar(1)}
    if(primeSpray)spray.visible=false;
    warmSwimmer=false;
    hud.frame(state,nearby(),angle,homeReach());
  }
  day(0);reset();view(0);
  const clock=setInterval(()=>{if(!state.period)day(0)},15000);
  window.addEventListener('resize',resize,{signal});window.addEventListener('blur',halt,{signal});
  document.addEventListener('visibilitychange',()=>{halt();if(!state.period)day(0)},{signal});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;halt()},{signal});
  canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;resize()},{signal});
  let raf=requestAnimationFrame(frame);
  function dispose(){
    controller.abort();cancelAnimationFrame(raf);clearInterval(clock);halt();
    canvas.onpointerup=canvas.onpointerdown=canvas.onpointermove=null;
    canvas.onlostpointercapture=canvas.onwheel=canvas.ondblclick=null;
    avatar?.dispose();walker.dispose();
    light.renderer.dispose();light.renderer.forceContextLoss();
  }
  return {dispose,state,snapshot,restore,setMode,day,view,reset,startOnFoot,jump,key,ride,halt,parcels,inside,surface,travel,outer,setAvatar,get avatarName(){return avatar?.name},pet:()=>room?.pet?.(state.t),recenter:setRoomCamera,
    interact,write:text=>rooms.hearth?.write?.(text),outdoor,
    reveal,applyQuality(level){
      light.applyQuality(level);isle.thinCrowns(light.low);
      refresh=true;
    },
    lamp:on=>rooms.loft?.light(on),spin:on=>rooms.loft?.playing(on),rain:on=>rooms.hearth?.rain(on)};
}
