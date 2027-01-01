// Local metres, facing +Z. The origin is the top of the cushion.
function makeXiaoju(T){
  const {sin,cos,PI,abs,min,max,exp}=Math,{clamp,lerp,smoothstep}=T.MathUtils;
  const root=new T.Group();
  // Raycast just the animal. Three also intersects hidden props like the lure.
  const kitten=new T.Group();kitten.name='小橘';root.add(kitten);
  const sides=[-1,1],ginger=0xee9948,honey=0xffc273,mark=0xaa5023,cream=0xfff1d6,
    peach=0xf09282,brown=0x582e29,ink=0x211921;

  // Comb short overlapping locks into a tile once. Mipmaps let the fine
  // hairs merge into a soft undercoat at walking distance.
  let seed=132;
  const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  const hair=new Uint8ClampedArray(256*256).fill(183);
  for(let i=0;i<16500;i++){
    const x=random()*256,y=random()*256,length=4+random()*17;
    const slant=(random()-.5)*.47,shade=(random()-.5)*71;
    for(let j=0;j<length;j++){
      const col=(x+j*slant)|0,row=(y+j)|0;
      hair[(row&255)*256+(col&255)]+=shade*sin(PI*j/length);
    }
  }
  const bytes=new Uint8Array(hair.length*4);
  for(let i=0;i<hair.length;i++)bytes.set([hair[i],hair[i],hair[i],255],i*4);
  // Untextured details on the same mesh sample a white texel.
  bytes.fill(255,0,4);
  const fibre=new T.DataTexture(bytes,256,256);
  fibre.wrapS=fibre.wrapT=T.RepeatWrapping;fibre.generateMipmaps=true;
  fibre.minFilter=T.LinearMipmapLinearFilter;fibre.magFilter=T.LinearFilter;fibre.needsUpdate=true;
  const coat=new T.MeshLambertMaterial({vertexColors:true,map:fibre});
  const plain=new T.MeshLambertMaterial({vertexColors:true});
  const glass=new T.MeshBasicMaterial({vertexColors:true});

  // Bake colour into each joint's skin. Rings share the seam so the light
  // runs continuously round the head, paws, whiskers and tapered tail.
  const tint=new T.Color(),tone=new T.Color(),accent=new T.Color();
  let positions,colors,indices,uv,tufts;
  function piece(parent,draw,name='',material=plain){
    positions=[];colors=[];indices=[];uv=[];tufts=[];draw();
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    if(material===coat)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();
    // Use the skin's normals for the tiny tapered guard hairs too. Their
    // tips break up the silhouette without a dark fringe of flat triangles.
    const normals=g.attributes.normal;
    for(const [i,j] of tufts){
      for(let k=i;k<i+3;k++)normals.setXYZ(k,normals.getX(j),normals.getY(j),normals.getZ(j));
    }
    const mesh=new T.Mesh(g,material);
    mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
    return mesh;
  }
  function skin(rows,n,point,groom){
    const start=positions.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<n;i++){
      const a=2*PI*i/n,[x,y,z,c,light=1]=point(j/rows,sin(a),cos(a));
      positions.push(x,y,z);tint.set(c).multiplyScalar(light*(groom?1.45:1));colors.push(tint.r,tint.g,tint.b);
      uv.push(...(groom?groom(x,y,z,j/rows):[.5/256,.5/256]));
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
  // Root in one of the skin's triangles; groom the free end away from the
  // nose or spine. Keep this in the joint mesh, with no per-frame buffers.
  function fluff(count,flow){
    const triangles=indices.length/3;
    for(let i=0;i<count;i++){
      const offset=Math.floor(random()*triangles)*3,j=indices[offset],m=indices[offset+1];
      const s=random(),p=3*j,q=3*m;
      const x=lerp(positions[p],positions[q],s),y=lerp(positions[p+1],positions[q+1],s),z=lerp(positions[p+2],positions[q+2],s);
      const [dx,dy,dz]=flow(x,y,z),index=positions.length/3;
      const length=.16+.49*random(),width=.00075+.001*random(),light=.89+.21*random();
      const angle=2*PI*random(),a=width*sin(angle),b=width*cos(angle);
      positions.push(x-a,y-b,z-width,x+a,y+b,z+width,x+dx*length,y+dy*length,z+dz*length);
      for(let k=0;k<3;k++){
        const gain=light*(k===2?1.21:1);
        colors.push(colors[p]*gain,colors[p+1]*gain,colors[p+2]*gain);uv.push(uv[j*2],uv[j*2+1]);
      }
      indices.push(index,index+1,index+2);tufts.push([index,j]);
    }
  }
  const down=(x,y,z)=>[x*3+z*.45+.01*sin(57*y),y*3.7+z*1.5];
  function oval(c,x,y,z,w,h,d,n=16,groom){
    skin(n/2,n,(t,u,v)=>{
      const a=PI*(t-.5),s=sin(a),r=cos(a);
      return [x+w*r*u,y+h*s,z+d*v*r,typeof c==='function'?c(s,u*r,v*r):c];
    },groom);
  }
  function sweep(c,r,points,steps=12,n=6,groom){
    const arc=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const axis=arc.computeFrenetFrames(steps,false),path=arc.getSpacedPoints(steps);
    skin(steps,n,(t,u,v)=>{
      const i=Math.round(t*steps),w=typeof r==='function'?r(t):r;
      const p=path[i].clone().addScaledVector(axis.normals[i],w*v).addScaledVector(axis.binormals[i],w*u);
      return [p.x,p.y,p.z,typeof c==='function'?c(t):c];
    },groom);
  }

  // Wadded silk, contrast piping and a depression beneath the cat.
  piece(root,()=>{
    skin(56,112,(t,u,v)=>{
      const a=PI*(t-.5),r=cos(a)**.53,s=sin(a),edge=smoothstep(r,.36,.87);
      const rounded=q=>Math.sign(q)*abs(q)**.72*r;
      const x=.509*rounded(u),z=.413*rounded(v);
      const shadow=exp(-((x/.289)**2+((z-.05)/.24)**2));
      const feet=exp(-(((abs(x)-.083)/.078)**2+((z-.193)/.087)**2));
      return [x,-.065+.068*s+.024*edge,z,
        abs(s)<.09?0xe8b778:s<0?0x245251:0x477d73,(1-.89*shadow)*(1-.83*feet)];
    },(x,y,z)=>[x*5,z*7]);
  },'',coat);
  const body=piece(kitten,()=>{
    skin(40,64,(t,u,v)=>{
      const a=PI*(t-.5),h=sin(a),r=cos(a)*(1-.19*h);
      const bib=v>.54-.12*h+.065*cos(25*h),stripe=cos(16*h+v*2.3)>.45&&v<.18-.28*h;
      return [.17*u*r,.207+.225*h,.187*v*r-.038+.072*h,bib?cream:stripe?mark:ginger,.88-.28*h*h];
    },down);
    fluff(2200,(x,y,z)=>[x*.08,-.019*smoothstep(y,0,.1),z*.066]);
    for(const k of sides){
      oval((h,u,v)=>cos(h*12+v*2)>.52&&u*k>.33?mark:ginger,k*.138,.12,-.067,.093,.133,.169,32,down);
      oval(cream,k*.155,.037,.07,.052,.036,.077,24,down);
    }
  },'小橘 · 背',coat);
  const tail=piece(kitten,()=>{
    sweep(t=>t>.87?cream:sin(31*t)>.2?mark:ginger,
      t=>.048*(1-.12*t)*Math.sqrt(min(1,(1-t)*19)),
      [[0,0,0],[.126,.009,.05],[.21,.035,.188],[.239,.074,.321],[.196,.098,.405],[.122,.076,.428]],72,20,
      (x,y,z,t)=>[(x+y+z*.3)*4,t*1.6]);
    fluff(1800,(x,y,z)=>[(.24-z)*.063,.01,.011]);
  },'小橘 · 尾巴',coat);
  tail.position.set(.092,.046,-.184);

  const legs=sides.map(()=>piece(kitten,()=>{
    skin(42,32,(t,u,v)=>{
      const r=(.044+.009*t+.011*sin(PI*t))*Math.sqrt(min(1,(1-t)*5));
      const band=cos(29*t+2*u-.6*v)>.46&&t>.31&&t<.83;
      return [u*r,t,v*r+.012*sin(PI*t),t<.26+.05*u?cream:band?mark:ginger,1-.3*t*t];
    },(x,y,z)=>[x*3+z*.6+.02*sin(7*y),y*.86]);
  },'',coat));
  const paws=sides.map(k=>piece(kitten,()=>{
    // The ankle is the pivot. When the paw turns up, the pads face forward.
    oval(cream,0,0,.012,.054,.044,.065,24,down);
    oval(peach,0,-.041,.011,.025,.007,.021,16,down);
    for(let j=-1;j<=1;j++){
      oval(cream,j*.029,-.01,.051-.006*abs(j),.024,.031,.03,18,down);
      oval(peach,j*.025,-.036,.054-.005*abs(j),.009,.005,.01,10,down);
    }
  },k<0?'小橘 · 前爪':'小橘 · 左前爪',coat));
  paws.forEach((paw,i)=>paw.userData.paw=sides[i]);

  const head=piece(kitten,()=>{
    // Broad cheekbones, tapered chin and a white blaze between the eyes.
    skin(80,128,(t,u,v)=>{
      const a=PI*(t-.5),r=cos(a),h=sin(a),x=abs(u)*r;
      const cheek=exp(-((h+.29)**2)*12),front=v>.14;
      const bib=front?max(-.46,.28-1.04*Math.sqrt(x)+.036*sin(22*x)):-.58;
      const w=x+.024*sin(8*h+x*11)+.014*sin(83*x+h*16)+.01*sin(101*x-29*h);
      const brow=abs(w-.142-.25*(h-.23))-.084*clamp((h-.23)*3,0,1);
      const crown=min(w-.112*(h-.36),abs(w-.37-.32*h)-.07);
      const top=1-smoothstep(min(max(brow,.22-h),max(crown,.35-h)),-.03,.044);
      const stripes=smoothstep(cos((h-.39*w)*22),.22,.94)*smoothstep(w,.51,.83)*(1-smoothstep(abs(h+.086),.28,.43));
      const socket=front?exp(-((x-.408)**2*24+(h-.006)**2*16)):0;
      tone.setHex(honey).lerp(accent.setHex(ginger),smoothstep(h,-.08,.65))
        .lerp(accent.setHex(cream),socket*.96)
        .lerp(accent.setHex(mark),max(top,stripes)).lerp(accent.setHex(cream),smoothstep(bib-h,-.077,.054));
      return [.192*u*r*(1+.104*cheek),.157*h,.159*v*r+.012*cheek,tone,.94+.09*h-.25*socket];
    },(x,y,z)=>[3.76*x/(1+2*y)+.01*sin(70*x-44*y),y*3.8+1.1*z]);
    fluff(7600,(x,y,z)=>{
      const brow=smoothstep(y,-.018,.058),fuzz=.85+random()*.47;
      return [x*.065*fuzz,(.025*brow-.013)*fuzz,z*.036];
    });
    oval(cream,0,-.102,.116,.068,.045,.045,28,down);
    for(const k of sides){
      oval(cream,k*.031,-.067,.146,.055,.04,.044,28,down);
      for(const [x,y] of [[.045,-.059],[.063,-.064],[.047,-.073],[.063,-.078]])oval(0xa76b45,k*x,y,.195-x*.18,.0023,.0023,.0023,8);
      for(let j=-2;j<=2;j++){
        sweep(0xffe6b1,t=>.00121*(1-t*.9),[[k*.057,-.066+j*.006,.182],
          [k*.154,-.051+j*.015,.193],[k*(.254+j*.012),-.076+j*.031,.179]],10,5);
      }
      sweep(brown,t=>.0027*(1-.77*t),[[0,-.081,.182],[k*.016,-.09,.182],[k*.032,-.092,.181],[k*.041,-.09,.182]]);
      sweep(cream,t=>.0009*(1-t*.87),[[k*.118,.052,.114],[k*.153,.088,.161],[k*.179,.11,.177]]);
    }
    sweep(brown,.0021,[[0,-.049,.191],[0,-.068,.185],[0,-.082,.182]],5);
    skin(16,24,(t,u,v)=>{
      const r=Math.sqrt(1-(t*2-1)**2)*(.38+t*1.08);
      return [.021*r*u,-.066+.026*t,.19+.012*r*v,tone.setHex(0x95403a).lerp(accent.setHex(peach),t)];
    });
    for(const k of sides)oval(0x713936,k*.012,-.055,.199,.005,.003,.002,10);
    oval(0xffceab,-.006,-.047,.2,.004,.002,.001,10);
  },'小橘 · 头',coat);
  head.userData.face=true;
  const ears=[],eyes=[],pupils=[],lids=[];
  for(const k of sides){
    const ear=piece(head,()=>{
      skin(42,56,(t,u,v)=>{
        const r=(1-t)**.7*Math.sqrt(min(1,t*5)),rim=abs(t-.56)*2.65;
        const cup=smoothstep(v-.22*rim**3,.48,.88)*(1-smoothstep(rim,.73,1));
        const inside=tone.setHex(0x963f32).lerp(accent.setHex(peach),smoothstep(t,.33,.84));
        const color=tint.setHex(ginger).lerp(accent.setHex(cream),smoothstep(v,.27,.63)*.84).lerp(inside,cup);
        return [k*.046*t+.096*r*u,.216*t,.068*r*v-.021*cup-.015*t,color,.66+.37*t];
      },down);
      fluff(820,(x,y,z)=>[k*.004,.012,.003]);
      for(let i=0;i<24;i++){
        const y=.077+.072*random(),x=k*(.082-.18*y);
        sweep(cream,t=>.0016*(1-t),[[x,y,.018],[x-k*.01,y+.008,.026],[x-k*random()*.041,y+.022,.028]],5,4);
      }
    },k<0?'小橘 · 耳':'小橘 · 左耳',coat);
    ear.position.set(k*.097,.027,.002);ears.push(ear);
    const eye=piece(head,()=>{
      // A dark limbus and a ring of golden fibres lit from below the pupil.
      skin(24,88,(t,u,v)=>{
        const r=cos(PI*t*.5),x=-r*u,y=r*v;
        const light=.36+.52*(1-y)+.126*sin(67*x+31*y)+.085*cos(81*y-23*x);
        tone.setHex(0x8daf83).lerp(accent.setHex(0xffcc71),1-smoothstep(r,.46,.87))
          .multiplyScalar(light*.84).lerp(accent.setHex(ink),smoothstep(r+.058*y,.78,.97));
        return [.042*x,.037*y*(1-.29*x*x)+k*x*.005,.02*sin(PI*t*.5),tone];
      });
    },k<0?'小橘 · 眼':'小橘 · 左眼',glass);
    eye.position.set(k*.078,-.006,.152);eye.rotation.y=k*.37;eyes.push(eye);
    const pupil=piece(eye,()=>{
      oval(h=>tone.setHex(0x0c0d14).lerp(accent.setHex(0x474958),smoothstep(h,.24,.91)*.82),0,0,.015,.029,.03,.011,32);
      oval(0xfffdf2,-.011,.012,.025,.0066,.0066,.002,16);
      oval(0xffffff,-.002,.017,.025,.0027,.0027,.001,10);
      oval(0xb7dece,.013,-.016,.023,.003,.002,.001,10);
    },k<0?'小橘 · 瞳孔':'小橘 · 左瞳孔',glass);
    pupil.position.x=-k*.003;pupils.push(pupil);
    const lid=piece(head,()=>{
      sweep(brown,t=>.0042*sin(PI*t)**.5,[[-.042,-.004,-.001],[0,.005,.008],[.042,-.004,-.001]]);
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
  let target,swat=0,strike=0,caught=0,cooldown=0,crouch=0;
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
    cooldown=max(0,cooldown-dt);
    if(!target)caught=max(0,caught-dt);
    if(caught&&prey.distanceTo(axis)>.083){caught=strike=0;cooldown=.29}
    // Gather, bat once with the near paw, then rest. A catch requires
    // real proximity to the moving lure, not merely being in play mode.
    if(!caught&&!cooldown&&abs(x)<.246&&y<.316&&(!target||toy.position.distanceTo(axis)<.055)){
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
    wand.position.set(0,.036,0).applyQuaternion(toy.quaternion).add(toy.position);
    wand.position.y-=.036;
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
    if(id==='steer'&&mode==='play'){
      // Start at the visible feather, then accumulate key presses between frames.
      const {x,y}=target||toy.position;
      target={x:clamp(x+.06*point.x,-.29,.29),y:clamp(y+.055*point.y,.105,.56)};
      return;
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
    alarm=max(0,alarm-dt);flinch=lerp(flinch,alarm?1:0,ease(alarm?18:6));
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
    chase(dt);
    crouch=lerp(crouch,play&&strike&&swat<.14?1:0,ease(17));
    body.scale.set(1+.012*breath+.12*sleep+.05*relax,1+.018*breath-.37*sleep+.13*arch-.11*relax-.09*flinch-.1*crouch,1+.16*sleep);
    // Lay the tip out on the silk as the head comes down onto the paws.
    tail.rotation.x=lerp(-.22+.12*sin(t*1.9)-.19*rub-.15*arch+.15*relax,.093+.018*sin(t*1.9),sleep);
    tail.rotation.y=lerp(.1*sin(t*1.36)+.08*sin(t*4)*rub+.27*sin(14*t)*flinch,.081,sleep);
    const glance=play||nap||rub>.02||abs(offer)>.02?0:.21*sin(t*1.25)*smoothstep(sin(.92*t-1.6),.42,.93);
    const aim=play?toy.position.x*2.4:Math.atan2(x,max(.1,z))+glance;
    const tilt=play?(toy.position.y-.4)*-1.27:visitor?-.14:0;
    head.rotation.y=lerp(head.rotation.y,clamp(aim,-.86,.86)*awake*(1-rub),ease(8));
    head.rotation.x=lerp(head.rotation.x,tilt*awake+.115*sleep-(.23+.15*along)*rub+.42*bow+.16*arch+.12*relax,ease(10));
    head.rotation.z=.04*sin(t*1.74)*awake+.27*lean-.155*sleep-.16*offer+.34*glance;
    head.position.set(lean*.05+.043*sleep,.407+.004*breath+.032*rub-.064*bow-.04*relax-.187*sleep-.022*flinch-.04*crouch,
      .094+.033*rub+.064*sleep-.047*flinch+.016*arch);
    // Short downstroke, slower opening, occasionally a second slow blink.
    const phase=t%12.8;
    const blink=(start,length)=>smoothstep(phase,start,start+.073)*(1-smoothstep(phase,start+.118,start+length));
    const shut=max(blink(2.2,.26),blink(5.5,.42),blink(6.15,.27),blink(11,.32),sleep,rub,.52*relax);
    for(let i=0;i<2;i++){
      const k=sides[i],paw=paws[i],leg=legs[i];
      eyes[i].scale.y=max(.01,1-shut);eyes[i].visible=shut<.82;lids[i].visible=!eyes[i].visible;
      pupils[i].visible=eyes[i].visible;
      pupils[i].scale.x=lerp(pupils[i].scale.x,play?1.13:.94+.05*sin(t*1.37)+.19*flinch,ease(11));
      const look=play&&target?target.x*2.4:aim;
      eyes[i].rotation.y=k*.37+clamp((look-head.rotation.y)*.29,-.14,.14)*awake;
      pupils[i].position.x=-k*.003+.005*clamp(look-head.rotation.y,-1,1);
      pupils[i].position.y=play?clamp((toy.position.y-.4)*.02,-.004,.003):0;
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
