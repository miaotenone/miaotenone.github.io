// The walking rig uses world positions. Architecture, furniture and the
// garden fleet all share local coordinates, including after a history return.
function estateWorld(T,scene,environment){
  const {origin,stops,contains,room,floor,furniture,buildings,gateZ,opening,lintel,walls,posts}=islandEstate;
  const {abs,hypot,min,max,PI}=Math;
  const court=new T.Group();court.position.x=origin;
  const courtBounds=new T.Sphere(court.position,85);
  const coast=islandCoast.build(T);
  scene.add(court,coast);
  let house,rides,open=false,angle=0;
  let print;
  function hang(image){
    if(!/^data:image\/(webp|png);base64,/.test(image))return;
    if(house)house.hang(image);else print=image;
  }
  const leaves=[];
  function build(){
    if(house)return;
    const manor=makeManor(T,islandEstate,environment,print);
    print=undefined;
    court.add(manor.root);
    for(const side of [-1,1]){
      const hinge=new T.Group();hinge.position.set(side*opening,0,gateZ);court.add(hinge);
      const slab=new T.Mesh(new T.BoxGeometry(opening-.01,lintel,.10),new T.MeshLambertMaterial({color:0x573125}));
      slab.position.set(-side*opening/2,lintel/2,0);slab.castShadow=slab.receiveShadow=true;hinge.add(slab);
      const brass=new T.MeshStandardMaterial({color:0xbd9659,roughness:.36,metalness:.5});
      for(const h of [.23,lintel-.23]){
        const band=new T.Mesh(new T.BoxGeometry(opening,.065,.17),brass);
        band.position.set(-side*opening/2,h,0);hinge.add(band);
      }
      for(const face of [-1,1]){
        const ring=new T.Mesh(new T.TorusGeometry(.114,.018,6,18),brass);
        ring.position.set(-side*(opening-.27),1.39,face*.105);hinge.add(ring);
      }
      manor.dressGate(hinge,side);
      leaves.push(hinge);
    }
    house=manor;
  }
  function update(s,eye,dt,clock=s.t,frustum){
    const x=s.x-origin,z=s.z;
    coast.populate(eye.x,eye.z,scene.fog?.far,frustum);
    // Cull only after the farthest edge of the garden is lost in fog.
    court.visible=hypot(eye.x-origin,eye.z)<=max(380,scene.fog?.far??0)+courtBounds.radius||frustum.intersectsSphere(courtBounds);
    if(!court.visible)return;
    build();
    if(!rides){rides=estateRides.build(T);court.add(rides.root)}
    rides.update({x,z,yaw:s.yaw,speed:s.speed,form:s.form},s.t);
    // Only the close-up puts us at eye level. When walking, the cat follows
    // the visitor, independently of the angle of the camera boom.
    house.update(clock,s.night,eye.x-origin,eye.z,s.level,visiting?eye.x-origin:x,visiting?eye.z:z,s.spinning);
    const target=open?PI/2:0;
    angle+=(target-angle)*(1-Math.exp(-dt*9));
    leaves[0].rotation.y=angle;leaves[1].rotation.y=-angle;
  }
  function gate(s){
    const x=s.x-origin,d=abs(s.z-gateZ);
    return s.form==='fish'&&abs(x)<opening+.43&&d<3.6&&d>=islandEstate.gateGap&&!islandEstate.sweep(x,s.z);
  }
  function toggle(s){if(gate(s))open=!open}
  // Give the walker the open passage once the tips are within 2 cm of the jambs.
  function ground(x,z,y){return floor(x-origin,z,y,open&&angle>1.56)}
  function inside(x,z){return contains(x-origin,z)}
  function address(s){
    const x=s.x-origin,z=s.z;
    if(!contains(x,z))return null;
    const area=room(x,z);
    if(islandEstate.terrace(x,z))return 'sunset';
    if(area&&stops[area])return area;
    if(s.form==='boat')return 'dock';
    for(const id of ['dock','bike','camp','hall'])if(hypot(x-stops[id].x,z-stops[id].z)<2.5)return id;
    return 'home';
  }
  function action(s){
    if(s.form!=='fish')return;
    const x=s.x-origin,z=s.z,id=room(x,z);
    if(islandEstate.terrace(x,z))return 'sunset';
    if(!id){
      if(hypot(x-scope.x,z-scope.z)<3.4)return 'scope';
      if(hypot(x-stops.hall.x,z-stops.hall.z)<2.5)return 'guide';
      return;
    }
    let best=3.4,hit;
    for(const f of furniture){
      if(abs(f.y-s.level)>.2||room(f.x,f.z)!==id)continue;
      const d=hypot(x-f.x,z-f.z);
      if(d<best){hit=f.id;best=d}
    }
    return hit;
  }
  function station(s){
    const x=s.x-origin,z=s.z;
    return estateRides.stations.find(a=>hypot(x-a.landX,z-a.landZ)<2.5||
      a.kind==='bike'&&hypot(x-a.x,z-a.parkZ)<2.5);
  }
  function toggleRide(s,notify){
    const x=s.x-origin,z=s.z;
    if(s.form==='boat'){
      const dock=estateRides.stations.find(a=>a.kind==='boat');
      if(hypot(x-dock.x,z-dock.z)>2.5){notify('请先划回西岸小舟埠，再靠岸。');return}
      s.x=origin+dock.landX;s.z=dock.landZ;return 'fish';
    }
    if(s.form==='bike')return 'fish';
    const stand=station(s);
    if(!stand)return;
    s.x=origin+stand.x;s.z=stand.z;s.yaw=stand.yaw;
    return stand.kind;
  }
  // A pitched boom can dip below the pivot or rise above a lamp's tassel.
  const fixtures=islandEstate.fittings.concat(furniture,islandEstate.hardware);
  for(const [x,y,z,s,indoor] of islandEstate.lanterns){
    fixtures.push({x,z,y:y-.705*s,w:.63*s,d:.63*s,h:1.115*s},
      {x,z,y:y+.41*s,w:.036,d:.036,h:indoor?4.56-y-.41*s:.415*s});
  }
  function clearance(center,offset){
    const x=center.x-origin,z=center.z,length=offset.length();
    if(!contains(x,z)||!length)return 1;
    const along=Math.cos(angle),inward=Math.sin(angle);
    let reach=length;
    for(let d=.16;d<reach;d+=.12){
      const k=d/length,u=x+offset.x*k,v=z+offset.z*k,h=center.y+offset.y*k;
      for(const f of fixtures){
        if(h>f.y-.16&&h<f.y+f.h+.16&&abs(u-f.x)<f.w/2+.16&&abs(v-f.z)<f.d/2+.16)return max(.05,(d-.13)/length);
      }
      for(const [a,b] of posts)if(h<3.5&&(u-a)**2+(v-b)**2<.32**2)return max(.05,(d-.13)/length);
      // Test the swinging panel in its hinge frame, not just the target pose.
      if(abs(v-gateZ)<opening+.3&&abs(u)<3.5){
        const a=opening-abs(u),b=gateZ-v,t=a*along+b*inward;
        if(h<lintel+.2&&t>-.25&&t<opening+.25&&abs(b*along-a*inward)<.28)return max(.05,(d-.13)/length);
        if(h>3.87&&h<5.19&&abs(b)<1.5)return max(.05,(d-.13)/length);
      }
      if(h>2.9&&h<4.32&&((abs(u)<9.39&&abs(v+6.72)<1.82)||
         (abs(abs(u)-7.68)<1.77&&abs(v-1.56)<7.54)))return max(.05,(d-.13)/length);
      // The camphor trunks lean slightly to the south-east as they rise.
      for(const [a,b,r] of islandEstate.trees){
        const lean=min(.58*r,h*.19);
        if(h<5.4*r&&(u-a-.76*lean)**2+(v-b-.64*lean)**2<(.56*r+.16)**2)return max(.05,(d-.13)/length);
      }
      for(const b of buildings){
        if(h>b.h-.61&&h<b.h+3.8&&abs(u-b.x)<b.w/2+.25&&abs(v-b.z)<b.d/2+1.2)return max(.05,(d-.13)/length);
      }
      for(const wall of walls){
        const dx=abs(u-wall.x),dz=abs(v-wall.z),a=wall.side?dz:dx;
        if((wall.side?dx:dz)>.32||a>wall.w/2+.3||h>(wall.gate?4.8:wall.h))continue;
        if(!wall.door)return max(.05,(d-.13)/length);
        // Ease the boom in as the sightline nears a jamb or lintel.
        const gap=min(opening-.22-a,lintel-.19-h);
        reach=min(reach,T.MathUtils.lerp(d-.13,length,T.MathUtils.smoothstep(gap,0,.8)));
      }
    }
    return max(.05,reach/length);
  }
  // The eyepiece looks north over the garden. Map the seven stars onto
  // its focal plane, with a separate, switchable tracing of the asterism.
  const scope=furniture.find(f=>f.id==='scope'),perch=furniture.find(f=>f.id==='cat');
  let dipper,trace,visiting=false;
  function canPet(s,camera,x,y,person){
    if(s.form!=='fish'||s.area!=='hearth'||!house?.kitten||hypot(s.x-origin-perch.x,s.z-perch.z)>=3.4)return false;
    const picker=new T.Raycaster();picker.setFromCamera({x,y},camera);
    const hit=picker.intersectObject(house.kitten,true).find(h=>h.object.visible);
    if(!hit)return false;
    // Only a real hit needs an occlusion check. The walker (including a
    // custom outfit) can be in front of the cat, as can the desk or seat.
    picker.near=camera.near;picker.far=hit.distance-.0001;
    const blockers=[];
    function check(mesh){
      if(!blockers.length&&mesh.isMesh&&mesh!==hit.object)picker.intersectObject(mesh,false,blockers);
    }
    person.traverseVisible(check);house.root.traverseVisible(check);
    return !blockers.length;
  }
  function pointCat(camera,x,y,playing){
    if(!visiting||!house?.kitten)return;
    const picker=new T.Raycaster();picker.setFromCamera({x,y},camera);
    const {ray}=picker,center=house.kitten.getWorldPosition(new T.Vector3());
    // Compare successive samples on one plane, so moving fur under a
    // stationary finger (or crossing a whisker) doesn't count as travel.
    const hand=ray.at((center.z+.336-ray.origin.z)/ray.direction.z,new T.Vector3()).sub(center);
    if(playing)return hand;
    const hit=picker.intersectObject(house.kitten.parent,true).find(h=>h.object.visible);
    if(!hit)return;
    if(hit.object.userData.lure)return {lure:true,hand};
    let part=hit.object;
    while(part&&part.parent!==house.kitten)part=part.parent;
    if(!part)return; // Exposed silk, not fur.
    const {x:dx,y:dy}=hit.point.clone().sub(center);
    const region=part.userData.face?(part.worldToLocal(hit.point).y>.049?'crown':'cheek'):'back';
    return {x:dx,y:dy,hand,region,paw:part.userData.paw};
  }
  function watch(camera,kind,guide,zoom){
    if(visiting&&!kind)house.act('wake');
    visiting=kind==='cat';
    if(dipper)dipper.visible=kind==='scope';
    if(!kind)return;
    const stars=kind==='scope';
    camera.near=.06;
    const portrait=T.MathUtils.smoothstep(1-camera.aspect,0,.45);
    camera.fov=visiting?2*Math.atan((.355-.04*portrait)/min(1,camera.aspect))*180/PI:
      (stars?26:49)*(zoom?.69:1)/min(1,max(.47,camera.aspect));
    camera.updateProjectionMatrix();
    if(visiting){
      camera.position.set(origin+perch.x,1.197,perch.z+1.475);
      camera.lookAt(origin+perch.x,.829,perch.z+.079);
    }else if(stars){
      camera.position.set(origin+scope.x,2.2,scope.z-.4);
      camera.rotation.set(Math.atan2(1,.45),0,0,'YXZ');
      if(!dipper){
        dipper=new T.Group();court.add(dipper);
        dipper.position.set(scope.x,2.2,scope.z-.4);dipper.quaternion.copy(camera.quaternion);
        const points=[[-3.8,1.45],[-2.2,1.03],[-1.36,.18],[-.14,-.42],[.56,-1.88],[3.18,-1.6],[3.8,.47]];
        const bulb=new T.SphereGeometry(1,10,8),shine=new T.MeshBasicMaterial({fog:false});
        shine.color.setRGB(3,3.5,4);
        const line=points.map(([x,y],i)=>{
          const star=new T.Mesh(bulb,shine);star.position.set(x,y,-28);
          star.scale.setScalar(i===3?.055:.081);dipper.add(star);return star.position;
        });
        trace=new T.Line(new T.BufferGeometry().setFromPoints([...line,line[3]]),new T.LineBasicMaterial({color:0xffdda1,fog:false}));
        dipper.add(trace);
      }
      trace.visible=guide;
    }else{
      camera.position.set(origin+stops.sunset.x-1.2,1.54,stops.sunset.z);
      camera.rotation.set(zoom?-.24:-.09,1.42,0,'YXZ');
    }
    camera.updateMatrixWorld();
  }
  function tide(){
    if(house?.tide)return house.tide();
    const live=environment?.sample().tide;
    return {mode:'live',source:live?.source??'offline',trend:live?.trend??'falling',height:live?.height??null,
      override:false,target:live?.gauge??-.73};
  }
  return {origin,stops,inside,ground,address,action,gate,toggle,station,toggleRide,clearance,update,build,hang,watch,canPet,pointCat,tide,
    get pedals(){return rides?.pedals},
    get open(){return open},restoreGate(value){open=value===true;angle=open?PI/2:0},act(id,point){return house?.act(id,point)}};
}
