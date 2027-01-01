// Local metres, facing +Z. The origin is the top of the cushion.
function makeXiaoju(T){
  const {sin,cos,PI,abs,min,max,exp}=Math,{clamp,lerp,smoothstep}=T.MathUtils;
  const root=new T.Group(),coat=new T.MeshLambertMaterial({vertexColors:true});
  // Raycast just the animal. Three also intersects hidden props like the lure.
  const kitten=new T.Group();kitten.name='小橘';root.add(kitten);
  const sides=[-1,1],ginger=0xf29a42,honey=0xffb755,mark=0xb95725,cream=0xffefcf,
    peach=0xf09282,brown=0x582e29,ink=0x211921;

  // Bake colour into each joint's skin. Rings share the seam so the light
  // runs continuously round the head, paws, whiskers and tapered tail.
  const tint=new T.Color(),tone=new T.Color(),accent=new T.Color();
  let positions,colors,indices;
  function piece(parent,draw,name=''){
    positions=[];colors=[];indices=[];draw();
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeVertexNormals();
    const mesh=new T.Mesh(g,coat);
    mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
    return mesh;
  }
  function skin(rows,n,point){
    const start=positions.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<n;i++){
      const a=2*PI*i/n,[x,y,z,c,light=1]=point(j/rows,sin(a),cos(a));
      positions.push(x,y,z);tint.set(c).multiplyScalar(light);colors.push(tint.r,tint.g,tint.b);
    }
    // At a pole cos(π/2) leaves a microscopic ring. Its sliver triangles
    // can hit a picking ray but have no interpolable normal. Use a fan there.
    const pole=row=>{
      const p=3*(start+row*n);
      return Math.hypot(positions[p]-positions[p+3],positions[p+1]-positions[p+4],positions[p+2]-positions[p+5])<1e-8;
    };
    const bottom=pole(0),top=pole(rows);
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const u=start+j*n+i,v=start+j*n+(i+1)%n;
      if(j||!bottom)indices.push(u,v,u+n);
      if(j<rows-1||!top)indices.push(v,v+n,u+n);
    }
  }
  function oval(c,x,y,z,w,h,d,n=16){
    skin(n/2,n,(t,u,v)=>{
      const a=PI*(t-.5),s=sin(a),r=cos(a);
      return [x+w*r*u,y+h*s,z+d*v*r,typeof c==='function'?c(s,u*r,v*r):c];
    });
  }
  function sweep(c,r,points,steps=12,n=6){
    const arc=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const axis=arc.computeFrenetFrames(steps,false),path=arc.getSpacedPoints(steps);
    skin(steps,n,(t,u,v)=>{
      const i=Math.round(t*steps),w=typeof r==='function'?r(t):r;
      const p=path[i].clone().addScaledVector(axis.normals[i],w*v).addScaledVector(axis.binormals[i],w*u);
      return [p.x,p.y,p.z,typeof c==='function'?c(t):c];
    });
  }

  // Wadded silk, contrast piping and a depression beneath the cat.
  piece(root,()=>{
    skin(24,56,(t,u,v)=>{
      const a=PI*(t-.5),r=cos(a)**.53,s=sin(a),edge=smoothstep(r,.36,.87);
      const rounded=q=>Math.sign(q)*abs(q)**.72*r;
      return [.509*rounded(u),-.065+.068*s+.024*edge,.413*rounded(v),
        abs(s)<.09?0xe8b778:s<0?0x245251:0x477d73,.46+.54*edge];
    });
  });
  const body=piece(kitten,()=>{
    skin(32,48,(t,u,v)=>{
      const a=PI*(t-.5),h=sin(a),r=cos(a)*(1-.19*h);
      const bib=v>.54-.12*h+.065*cos(25*h),stripe=cos(16*h+v*2.3)>.45&&v<.18-.28*h;
      return [.164*u*r,.207+.225*h,.187*v*r-.038+.072*h,bib?cream:stripe?mark:ginger,.89+.11*h];
    });
    for(const k of sides){
      oval((h,u,v)=>cos(h*12+v*2)>.52&&u*k>.33?mark:ginger,k*.126,.11,-.05,.084,.119,.151,24);
      oval(cream,k*.14,.037,.074,.055,.036,.075);
    }
  },'小橘 · 背');
  const tail=piece(kitten,()=>{
    sweep(t=>t>.87?cream:sin(31*t)>.2?mark:ginger,
      t=>.048*(1-.12*t)*Math.sqrt(min(1,(1-t)*19)),
      [[0,0,0],[.126,.009,.05],[.21,.035,.188],[.239,.074,.321],[.196,.098,.405],[.122,.076,.428]],72,16);
  },'小橘 · 尾巴');
  tail.position.set(.092,.046,-.184);

  const legs=sides.map(()=>piece(kitten,()=>{
    skin(24,20,(t,u,v)=>{
      const r=(.048+.019*sin(PI*t))*Math.sqrt(min(1,(1-t)*5));
      return [u*r,t,v*r+.019*sin(PI*t),t<.22?cream:t>.47&&t<.62?mark:ginger];
    });
  }));
  const paws=sides.map(k=>piece(kitten,()=>{
    // The ankle is the pivot. When the paw turns up, the pads face forward.
    oval(cream,0,0,.012,.056,.044,.066);
    oval(peach,0,-.041,.011,.025,.007,.021);
    for(let j=-1;j<=1;j++){
      oval(cream,j*.029,-.006,.053-.006*abs(j),.024,.03,.033,12);
      oval(peach,j*.025,-.033,.054-.005*abs(j),.009,.005,.01,10);
    }
  },k<0?'小橘 · 前爪':'小橘 · 左前爪'));
  paws.forEach((paw,i)=>paw.userData.paw=sides[i]);

  const head=piece(kitten,()=>{
    // Broad cheekbones, tapered chin and a white blaze between the eyes.
    skin(80,128,(t,u,v)=>{
      const a=PI*(t-.5),r=cos(a),h=sin(a),x=abs(u)*r;
      const cheek=exp(-((h+.27)**2)*11),front=v>.14;
      const bib=front?max(-.58,.19-1.15*Math.sqrt(x)+.031*sin(24*x)):-.58;
      const brow=abs(x-.126-.28*(h-.23))-.093*clamp((h-.23)*3,0,1);
      const crown=min(x-.135*(h-.36),abs(x-.39-.26*h)-.077);
      const top=1-smoothstep(min(max(brow,.22-h),max(crown,.35-h)),-.026,.038);
      const stripes=smoothstep(cos((h-.35*x)*22),.18,.94)*smoothstep(x,.55,.82)*(1-smoothstep(abs(h+.086),.28,.43));
      tone.setHex(honey).lerp(accent.setHex(ginger),smoothstep(h,.09,.62))
        .lerp(accent.setHex(mark),max(top,stripes)).lerp(accent.setHex(cream),smoothstep(bib-h,-.077,.054));
      return [.204*u*r*(1+.075*cheek),.167*h,.166*v*r+.015*cheek,tone,.91+.09*h];
    });
    oval(cream,0,-.097,.122,.079,.047,.049);
    for(const k of sides){
      oval(cream,k*.038,-.064,.151,.059,.043,.039,24);
      for(const [x,y] of [[.05,-.053],[.067,-.061],[.049,-.072]])oval(0xa76b45,k*x,y,.189-x*.055,.003,.003,.003,8);
      for(let j=-1;j<=1;j++){
        sweep(0xffe6b1,t=>.00165*(1-t*.88),[[k*.067,-.062+j*.011,.178],
          [k*.156,-.059+j*.024,.185],[k*(.256+j*.015),-.074+j*.048,.171]],9,5);
      }
      sweep(brown,t=>.0035*(1-.76*t),[[0,-.077,.182],[k*.019,-.09,.183],[k*.037,-.09,.181],[k*.049,-.082,.182]]);
    }
    sweep(brown,.0028,[[0,-.049,.191],[0,-.068,.185],[0,-.078,.182]],5);
    skin(10,16,(t,u,v)=>{
      const r=Math.sqrt(1-(t*2-1)**2)*(.55+t*.72);
      return [.024*r*u,-.06+.031*t,.193+.012*r*v,t<.5?0xb2554d:peach];
    });
  },'小橘 · 头');
  head.userData.face=true;
  const ears=[],eyes=[],lids=[];
  for(const k of sides){
    const ear=piece(head,()=>{
      skin(32,36,(t,u,v)=>{
        const r=(1-t)**.65*Math.sqrt(min(1,t*5)),rim=abs(t-.56)*2.68;
        const inside=v>.59+.29*rim**3&&rim<.94;
        return [k*.051*t+.092*r*u,.202*t,.067*r*v-.026*t+.033*t*t,
          inside?(t<.47?0xd47566:peach):v>.42&&t<.9?cream:ginger];
      });
    },k<0?'小橘 · 耳':'小橘 · 左耳');
    ear.position.set(k*.109,.039,.004);ears.push(ear);
    const eye=piece(head,()=>{
      oval(ink,0,0,0,.045,.05,.016,28);
      oval(h=>h<-.44?0xd7c471:h<.14?0x85b380:0x3f6954,0,-.002,.004,.041,.045,.016,28);
      oval(0x15131a,-k*.003,.003,.011,.029,.04,.013,24);
      oval(0xffffff,-.014,.02,.023,.009,.009,.004,12);
      oval(cream,.012,-.018,.023,.004,.004,.002,10);
    },k<0?'小橘 · 眼':'小橘 · 左眼');
    eye.position.set(k*.081,-.003,.157);eye.rotation.y=k*.36;eyes.push(eye);
    const lid=piece(head,()=>{
      sweep(brown,t=>.005*sin(PI*t)**.5,[[-.045,-.007,-.003],[0,.006,.008],[.045,-.007,-.003]]);
    });
    lid.position.copy(eye.position);lid.rotation.copy(eye.rotation);lids.push(lid);
  }
  const wand=piece(root,()=>{
    sweep(0xbd8c53,.005,[[.55,.72,.09],[.19,.49,0],[.04,.41,0]],8);
    sweep(cream,.0016,[[.04,.41,0],[-.009,.23,0],[0,.036,0]],10);
  });
  const toy=piece(root,()=>{
    for(const k of [-1,0,1]){
      const vane=t=>[k*(.012+.046*t*t)+.012*sin(4*t),.014-(k===0?.147:.111)*t,.013*k+.021*t];
      const dye=k<0?0x188d87:k?0xf3953e:0x4fcbb8;
      sweep(t=>t<.7?dye:cream,t=>.015*sin(PI*t)**.73,[vane(0),vane(.5),vane(1)],20,10);
      for(let j=1;j<16;j++){
        const t=j/17,[x,y,z]=vane(t);
        for(const s of sides)sweep(j%4?dye:cream,u=>.004*(1-u),[[x,y,z],[x+s*.013*sin(PI*t),y-.007,z+.005],
          [x+s*.024*sin(PI*t),y-.021,z+.004]],4,4);
      }
    }
    oval(0xb82e25,0,.013,0,.029,.03,.029,24);
    oval(0xffbc5b,0,.035,0,.021,.012,.022);
    oval(cream,-.01,.022,.026,.006,.006,.003);
  },'小橘 · 羽毛');
  toy.userData.lure=true;

  const up=new T.Vector3(0,1,0),axis=new T.Vector3();
  let mode='wake',elapsed=0,sleep=0,rub=0,lean=0,side=1,offer=0,pawSide=0;
  let previous,region,travel=0,across=0,along=0,alarm=0,flinch=0,trust=0,relax=0,bow=0,arch=0;
  function stroke(point){
    region=point?.region||'cheek';
    side=point?clamp(point.x/.1,-1,1):side>0?-1:1;
    if(previous&&point){
      const a=previous.hand||previous,b=point.hand||point;
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),dt=point.time-previous.time;
      // Collect sub-millimetre movements rather than giving high-frequency
      // touch screens a different threshold. A pause starts a new pass.
      if(d<.002&&dt<.12)return;
      if(dt>.36)travel=0;
      else if(d){
        if(dx*across+dy*along<0)travel=0;
        const weight=1-exp(-d/.013);
        across=lerp(across,dx/d,weight);along=lerp(along,dy/d,weight);
        travel+=d;
        if(travel>.031&&d/max(dt,.004)>.95){
          alarm=.42;trust*=exp(-d*8);
        }else if(!alarm&&travel>.03){
          // Long, uninterrupted passes earn more than rapid reversals.
          trust=min(1,trust+min(d,travel-.03)*3.5);
        }
      }
    }
    previous=Number.isFinite(point?.time)?point:undefined;
  }
  let target,swat=0,strike=0,caught=0,cooldown=0;
  const prey=new T.Vector3();
  function chase(dt){
    const play=mode==='play';
    wand.visible=play;toy.visible=mode!=='nap';
    if(!play){
      toy.position.set(-.29,.076,.19);toy.rotation.set(-.82,0,.27);
      return;
    }
    const pull=target?clamp(target.x,-.29,.29):.22*sin(elapsed*3.6-1.26);
    const lift=target?clamp(target.y,.105,.56):.27+.098*sin(elapsed*6.1-.85);
    toy.position.lerp(axis.set(pull,lift,.336),1-exp(-dt*25));
    const {x,y}=toy.position;
    cooldown=max(0,cooldown-dt);caught=max(0,caught-dt);
    if(caught&&prey.distanceTo(toy.position)>.08)caught=0;
    // Gather, bat once with the near paw, then rest. A catch requires
    // real proximity to the moving lure, not merely being in play mode.
    if(!cooldown&&abs(x)<.246&&y<.316){
      strike=x<0?-1:1;swat=0;cooldown=1.06;
    }
    swat+=dt;
    if(strike&&!caught&&swat>.16&&swat<.48){
      const paw=paws[strike<0?0:1];
      if(paw.position.distanceTo(toy.position)<.079){
        prey.copy(toy.position);caught=.54;swat=.49;
      }
    }
    if(caught)toy.position.lerp(prey,.7);
    toy.rotation.set(caught?-.61:0,0,caught?strike*.96:clamp((pull-x)*3,-.7,.7)+.13*sin(9*elapsed));
    wand.position.copy(toy.position);
  }
  function mood(){
    if(mode==='play')return caught?'catch':'play';
    if(mode==='nap')return 'nap';
    if(mode==='paw'&&elapsed<1.1)return 'paw';
    if(flinch>.27)return 'slow';
    if(relax>.55)return 'purr';
    if((mode==='pet'||mode==='stroke')&&(previous||elapsed<1.2))return region;
    return 'wake';
  }
  function act(id,point){
    if(id==='mood')return mood();
    if(id==='release'){
      previous=target=undefined;travel=0;return;
    }
    if(id==='lure'&&mode==='play'){
      target=point;return;
    }
    mode=id;elapsed=strike=swat=caught=cooldown=0;target=undefined;
    if(id==='pet')stroke(point);
    else {previous=undefined;alarm=travel=across=along=0}
    if(id==='stroke')region=point.region;
    if(id==='paw')pawSide=point.paw;
  }
  function update(t,dt,x,z){
    // A slow frame can span an entire greeting. Give the short gestures
    // several visible poses; waking up after a visit still uses wall time.
    if(mode!=='nap'&&mode!=='wake')dt=min(dt,.1);
    elapsed+=dt;
    const ease=rate=>1-exp(-rate*dt),visitor=Math.hypot(x,z)<4.9;
    const play=mode==='play',nap=mode==='nap'||!visitor;
    sleep=lerp(sleep,+nap,ease(4.5));
    alarm=max(0,alarm-dt);flinch=lerp(flinch,+!!alarm,ease(alarm?18:6));
    trust*=exp(-dt*.14);
    relax=lerp(relax,play||nap?0:trust,ease(3));
    // A key press traces one pass through the same touch response. It takes
    // time to travel; hammering the key just restarts the pass.
    if(mode==='stroke'){
      if(elapsed<.78)stroke({region,x:-.075*cos(elapsed*4),y:0,time:elapsed});
      else previous=undefined;
    }
    const contact=(mode==='pet'||mode==='stroke')&&(previous||elapsed<.85);
    rub=lerp(rub,contact?1-flinch:0,ease(10));
    bow=lerp(bow,region==='crown'?rub:0,ease(12));
    arch=lerp(arch,region==='back'?rub:0,ease(12));
    across*=exp(-dt*3);along*=exp(-dt*3);
    lean=lerp(lean,(side+.14*across)*rub*(region==='back'?.2:1),ease(12));
    offer=lerp(offer,mode==='paw'&&elapsed<.64?pawSide:0,ease(11));
    const breath=sin(t*2.9),awake=1-sleep;
    body.scale.set(1+.012*breath+.12*sleep+.05*relax,1+.018*breath-.37*sleep+.13*arch-.11*relax-.09*flinch,1+.16*sleep);
    // Lay the tip out on the silk as the head comes down onto the paws.
    tail.rotation.x=lerp(-.22+.12*sin(t*1.9)-.19*rub-.15*arch+.15*relax,.093+.018*sin(t*1.9),sleep);
    tail.rotation.y=lerp(.1*sin(t*1.36)+.08*sin(t*4)*rub+.27*sin(14*t)*flinch,.081,sleep);
    chase(dt);
    const glance=play||nap||rub||offer?0:.21*sin(t*1.25)*smoothstep(sin(.92*t-1.6),.42,.93);
    const aim=play?toy.position.x*2.4:Math.atan2(x,max(.1,z))+glance;
    const tilt=play?(toy.position.y-.4)*-1.27:visitor?-.14:0;
    head.rotation.y=lerp(head.rotation.y,clamp(aim,-.86,.86)*awake*(1-rub),ease(8));
    head.rotation.x=lerp(head.rotation.x,tilt*awake+.19*sleep-(.23+.15*along)*rub+.42*bow+.16*arch+.12*relax,ease(10));
    head.rotation.z=.04*sin(t*1.74)+.27*lean-.28*sleep-.16*offer;
    head.position.set(lean*.05+.043*sleep,.407+.004*breath+.032*rub-.064*bow-.04*relax-.187*sleep-.022*flinch,
      .094+.033*rub+.064*sleep-.047*flinch+.016*arch);
    // Short downstroke, slower opening, occasionally a second slow blink.
    const phase=t%12.8;
    const blink=(start,length)=>smoothstep(phase,start,start+.073)*(1-smoothstep(phase,start+.118,start+length));
    const shut=max(blink(2.2,.26),blink(5.5,.42),blink(6.15,.27),blink(11,.32),sleep,rub,.52*relax);
    for(let i=0;i<2;i++){
      const k=sides[i],paw=paws[i],leg=legs[i];
      eyes[i].scale.y=max(.01,1-shut);eyes[i].visible=shut<.82;lids[i].visible=!eyes[i].visible;
      ears[i].rotation.z=-k*(.08+.21*rub+.13*k*lean+.22*sleep+.78*flinch+.235*max(0,sin(3*t+i*2.7))**19);
      const bat=caught?1:smoothstep(swat,.075,.21)*(1-smoothstep(swat,.34,.51));
      const reach=awake*(play?(strike===k?bat:0):max(0,k*offer));
      const knead=smoothstep(relax,.35,.78)*max(0,k*sin(t*5.6))*(1-reach)*awake;
      const lift=.047+.022*knead+reach*(play?clamp(toy.position.y-.064,.045,.272):.166);
      const out=play?clamp(k*toy.position.x,.04,.224):.167;
      paw.position.lerp(axis.set(k*lerp(.077,out,reach),lift,.166+.128*reach+.063*sleep+.021*knead),paw.position.y?ease(play?26:16):1);
      paw.rotation.x=lerp(paw.rotation.x,-.33*sleep-1.77*reach,ease(14));
      // Keep the shoulder planted as the toes reach for the feather.
      leg.position.copy(paw.position);
      axis.set(k*.098,.274-.116*sleep,.048).sub(leg.position);
      leg.scale.y=axis.length();leg.quaternion.setFromUnitVectors(up,axis.normalize());
    }
  }
  return {root,kitten,act,update};
}
