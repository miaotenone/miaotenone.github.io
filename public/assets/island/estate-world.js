// The walking rig uses world positions. Architecture, furniture and the
// garden fleet all share local coordinates, including after a history return.
function estateWorld(T,scene,environment){
  const {origin,stops,contains,room,floor,furniture,buildings}=islandEstate;
  const {abs,hypot,min,max,PI}=Math;
  const court=new T.Group();court.position.x=origin;
  const coast=islandCoast.build(T);
  scene.add(court,coast);
  let house,rides,open=false,angle=0;
  const leaves=[];
  function build(){
    if(house)return;
    const manor=makeManor(T,islandEstate,environment);
    court.add(manor.root);
    for(const side of [-1,1]){
      const hinge=new T.Group();hinge.position.set(side*2,0,64);court.add(hinge);
      const slab=new T.Mesh(new T.BoxGeometry(1.99,3,.13),new T.MeshStandardMaterial({color:0x532f21}));
      slab.position.set(-side,1.5,0);slab.castShadow=true;hinge.add(slab);
      const brass=new T.MeshStandardMaterial({color:0xbd9659,roughness:.36,metalness:.5});
      for(const h of [.23,2.76]){
        const band=new T.Mesh(new T.BoxGeometry(2,.065,.15),brass);
        band.position.set(-side,h,0);hinge.add(band);
      }
      for(const face of [-1,1]){
        const ring=new T.Mesh(new T.TorusGeometry(.114,.018,6,18),brass);
        ring.position.set(-side*1.74,1.39,face*.105);hinge.add(ring);
      }
      leaves.push(hinge);
    }
    house=manor;
  }
  function update(s,eye,dt){
    const x=s.x-origin,z=s.z;
    coast.populate(eye.x,eye.z,scene.fog?.far);
    court.visible=abs(eye.x-origin)<245&&abs(eye.z)<220;
    if(!court.visible)return;
    build();
    if(!rides){rides=estateRides.build(T);court.add(rides.root)}
    rides.update({x,z,yaw:s.yaw,speed:s.speed,form:s.form},s.t);
    // Only the close-up puts us at eye level. When walking, the cat follows
    // the visitor, independently of the angle of the camera boom.
    house.update(s.t,s.night,eye.x-origin,eye.z,s.level,visiting?eye.x-origin:x,visiting?eye.z:z);
    const target=open?PI/2:0;
    angle+=(target-angle)*(1-Math.exp(-dt*9));
    leaves[0].rotation.y=angle;leaves[1].rotation.y=-angle;
  }
  function gate(s){return s.form==='fish'&&abs(s.x-origin)<4&&abs(s.z-64)<3.6}
  function toggle(s){
    if(!gate(s)||open&&abs(s.z-64)<.7)return;
    open=!open;
  }
  function ground(x,z,y){return floor(x-origin,z,y,open&&angle>1.24)}
  function inside(x,z){return contains(x-origin,z)}
  function address(s){
    const x=s.x-origin,z=s.z;
    if(!contains(x,z))return null;
    const area=room(x,z);
    if(area==='library'&&s.level>6.3)return 'archive';
    if(area==='library'&&s.level<2.1)return 'shelf';
    if(islandEstate.terrace(x,z))return 'sunset';
    if(area&&stops[area])return area;
    if(s.form==='boat'||hypot(x+76,z-15)<2)return 'dock';
    if(hypot(x-4,z-76.6)<2.4)return 'bike';
    return 'home';
  }
  function action(s){
    if(s.form!=='fish')return;
    const x=s.x-origin,z=s.z,id=room(x,z);
    if(islandEstate.terrace(x,z))return 'sunset';
    if(!id)return;
    let best=3.4,hit;
    for(const f of furniture){
      if(abs(f.y-s.level)>.2||room(f.x,f.z)!==id)continue;
      const d=hypot(x-f.x,z-f.z);
      if(d<best){hit=f.id;best=d}
    }
    return hit||({pier:'sunset',hall:'guide'})[id];
  }
  function station(s){
    return estateRides.stations.find(a=>hypot(s.x-origin-a.landX,s.z-a.landZ)<2.5);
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
    s.x=origin+stand.x;s.z=stand.z;s.yaw=stand.kind==='boat'?0:-PI/2;
    return stand.kind;
  }
  // The boom can pass over low seats, but not through a full-height case.
  const tall=islandEstate.fittings.filter(f=>f.h>1.35);
  function clearance(center,offset){
    const x=center.x-origin,z=center.z,length=offset.length();
    if(!contains(x,z)||!length)return 1;
    let reach=length;
    for(let d=.16;d<reach;d+=.12){
      const k=d/length,u=x+offset.x*k,v=z+offset.z*k,h=center.y+offset.y*k;
      for(const f of tall){
        if(h>=f.y&&h<f.y+f.h+.16&&abs(u-f.x)<f.w/2+.16&&abs(v-f.z)<f.d/2+.16)return max(.05,(d-.13)/length);
      }
      for(const b of buildings){
        const a=abs(u-b.x),c=abs(v-b.z);
        if(a>b.w/2+.28||c>b.d/2+.28||h>b.h+3)continue;
        const side=a>b.w/2-.28&&(h>2.76||!islandEstate.gangway(b,u,v));
        const wall=side||c>b.d/2-.28&&(a>1.72||h>2.76||!open&&b.id==='gate'&&v>60);
        if(wall||h>b.h-.3)return max(.05,(d-.13)/length);
        // Ease the boom in as the sightline nears a jamb or lintel. A hard
        // cut here also moves the room lighting several metres in one step.
        if(c>b.d/2-.28){
          const gap=min(1.72-a,2.76-h);
          reach=min(reach,T.MathUtils.lerp(d-.13,length,T.MathUtils.smoothstep(gap,0,.8)));
        }
        if(b.id==='library')for(const f of islandEstate.flights){
          const across=abs(u-f.x),opening=across<1.5&&abs(v)<6;
          const step=f.base+(6+f.dir*v)*.35;
          if(!opening&&abs(h-f.base-4.2)<.32||
             across<1.8&&abs(v)<6.2&&h>step-.4&&h<step+1.1)return max(.05,(d-.13)/length);
        }
      }
    }
    return max(.05,reach/length);
  }
  // The eyepiece looks through the roof opening. Map the seven stars onto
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
    if(!playing){
      const hit=picker.intersectObject(house.kitten,true).find(h=>h.object.visible);
      if(hit)return {x:hit.point.x-center.x,paw:hit.object.userData.paw};
      return;
    }
    // The toy moves on a plane just in front of the paws, including on touch.
    return ray.at((center.z+.336-ray.origin.z)/ray.direction.z,new T.Vector3()).sub(center);
  }
  function watch(camera,kind,guide,zoom){
    if(visiting&&!kind)house.act('wake');
    visiting=kind==='cat';
    if(dipper)dipper.visible=kind==='scope';
    if(!kind)return;
    const stars=kind==='scope';
    camera.near=.06;
    camera.fov=visiting?2*Math.atan(.355/min(1,camera.aspect))*180/PI:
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
  return {origin,stops,inside,ground,address,action,gate,toggle,station,toggleRide,clearance,update,build,watch,canPet,pointCat,tide,
    get open(){return open},restoreGate(value){open=value===true;angle=open?PI/2:0},act(id,point){return house?.act(id,point)}};
}
