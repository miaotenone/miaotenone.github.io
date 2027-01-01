// Honghe Hani: water from the ridge forest is divided across tiny, individually
// level paddies. Shared contour vertices close the embankments even where the
// two ends turn sharply downhill. Distances and water elevations are in metres.
function riceTerraces(T,k){
  const {sin,cos,PI,abs,max}=Math;
  const {span,pick,solid,surface,puff,tree}=k;
  const soil=surface('梯田田埂'),water=surface('梯田水面',k.water);
  const stems=[],tints=[],crew=[],color=new T.Color();
  // Pick a point along (u) and across (v) two adjacent sections. Match the
  // diagonal used by join() so even the narrowest, twisted crowns support roots.
  function clump(left,right,u,v,h,tint,lean){
    const j=Math.floor(v),t=v-j;
    const a=left[j],b=u>t?right[j]:left[j+1],c=right[j+1];
    const wa=1-max(u,t),wb=abs(u-t),wc=Math.min(u,t);
    const x=wa*a[0]+wb*b[0]+wc*c[0],y=wa*a[1]+wb*b[1]+wc*c[1],z=wa*a[2]+wb*b[2]+wc*c[2];
    color.set(tint);
    for(let i=0;i<3;i++){
      const angle=lean+i*2.1,dx=cos(angle)*.042,dz=sin(angle)*.042;
      stems.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dz*5,y+h*(i===0?1:.74),z-dx*5);
      for(const f of [.42,.69,1.42])tints.push(color.r*f,color.g*f,color.b*f);
    }
  }
  const tiers=33,n=192,heights=[.32];
  for(let i=1;i<tiers;i++)heights.push(heights[i-1]+span(.44,1.33));
  // The folds drift both along and across the slope. The distance between
  // neighbours always stays positive; fields get wider inside the gullies.
  function contour(i,j){
    const t=i/tiers,u=j/n,x=(u-.5)*174;
    const fold=6.1*sin(x*.104+2.6*t)+3.5*sin(x*.213-3.2*t)+1.8*cos(x*.42+4.4*t);
    const bowl=13*(x/87)**2;
    return [x,1+bowl+fold-76*t+.86*sin(i*.91+x*.072)+2.7*cos(t*8+x*.08)];
  }
  const seeded=[0x8caa45,0x70983c,0x5b8b35,0xaaaf42,0xbe9e40],flooded=[0x5b978d,0x89b8b6,0x6ba8b3,0x8db6bd,0xb3bd99,0x78a096];
  const crewSites=[[0,91,'plant'],[1,99,'hoe'],[2,84,'plant'],[4,108,'cut'],[7,96,'plant'],[10,115,'hoe'],[12,72,'cut'],[15,100,'plant']];
  const edge=[[],[]],lines=Array.from({length:tiers+1},(_,i)=>Array.from({length:n+1},(_,j)=>contour(i,j)));
  // Resolve the narrowest tongues first, then shear the entire valley. Never
  // allow neighbouring depths to swap, even at the tightest switchbacks.
  for(let j=0;j<=n;j++)for(let i=0;i<=tiers;i++){
    const p=lines[i][j];
    if(i)p[1]=Math.min(p[1],lines[i-1][j][1]-.87);
    p[0]+=2.3*sin(p[1]*.19)+1.6*cos(p[1]*.097);
  }
  function join(strip,prev,row){
    if(prev)for(let i=1;i<row.length;i++)strip.quad(prev[i-1],row[i-1],row[i],prev[i]);
    return row;
  }
  // The last, widest paddy receives the runoff from the higher fields. A
  // curved strip of rushes at the foot makes its shoreline legible on foot.
  let wet,verge;
  const rims=lines[0].map(([x,z])=>{
    if(abs(x)>=39)return null;
    const basin=1-(x/39)**2,near=z+(17.7+1.11*sin(x*.41)-z)*basin;
    return [[x,.052,near],[x,.17,near+.21],[x,-.08,near+.85]];
  });
  for(const [j,[x,z]] of lines[0].entries()){
    const rim=rims[j];
    if(!rim){wet=verge=null;continue}
    const [,y,near]=rim[0];
    wet=join(water,wet,[water.vertex([x,y,near],0x4b7357),water.vertex([x,y,z+(near-z)*.75],0x69a9a3),
      water.vertex([x,y,z+(near-z)*.28],0x9dcacc),water.vertex([x,y,z],0x446760)]);
    verge=join(soil,verge,[soil.vertex(rim[0],0x584b2b),soil.vertex(rim[1],0x989141),soil.vertex(rim[2],0x658032)]);
    for(let q=0;q<9;q++){
      const u=span(rims[j-1] ? -.5 : 0,rims[j+1] ? .5 : 0),left=u<0?j-1:j;
      clump(rims[left],rims[left+1],u<0?1+u:u,.56+q*.1,span(.06,.33),pick([0x90a347,0xb3ae58,0x61973d]),q);
    }
    if(abs(x)>7&&j%3===0)puff(x,.18,near+.27,1.46,span(.57,1.17),1.5,0x5d7b34);
  }
  for(let i=0;i<tiers;i++){
    const y=heights[i],lo=i?heights[i-1]:-.12;
    const worker=crewSites.find(([level])=>level===i);
    function section(j){
      const [x,z]=lines[i][j],[u,v]=lines[i+1][j],lip=.075+.037*sin(j*.27+i*.71);
      const dx=u-x,dz=v-z,at=(f,h=y)=>[x+f*dx,h,z+f*dz];
      return {at,dx,dz,crown:[at(.08,y+lip),at(.17,y+lip-.01)],pool:[at(.21),at(.54),at(1)]};
    }
    let bank,mirror,crop,field,count=0,next=section(0);
    for(let j=0;j<=n;j++){
      const {at,dx,dz,crown,pool}=next,turf=pick([0x869743,0x8f9541,0x73833a]);
      // A steep earthen riser with a narrow undulating grass crown. The top
      // shrinks to a hairline along deep curves instead of a rigid riser.
      const moss=sin(i*.8+j*.21)+cos(j*.56+i*.47)>.33;
      bank=join(soil,bank,[soil.vertex(at(0,lo),moss?0x4f682e:0x59472a),soil.vertex(at(.047,y-.14),moss?0x829835:0xa38045,span(.74,1.21)),
        soil.vertex(crown[0],turf),soil.vertex(crown[1],0xb0a658),soil.vertex(pool[0],0x777639)]);
      const start=count--<=0;
      if(start){
        count=Math.floor(span(8,26));crop=span()<.35?pick(seeded):null;
        field=crop||pick(flooded);
        // Separate parcels within a contour by a small cross-dike.
        if(j!==0&&j!==n){
          const [X,Y,Z]=at(.59);
          k.box(X,Y+.043,Z,.22,.12,.83*Math.hypot(dx,dz),0x8c8a48,Math.atan2(dx,dz));
        }
      }
      const row=[water.vertex(pool[0],field,.68),water.vertex(pool[1],field,1.08),water.vertex(pool[2],field,.6)];
      mirror=join(water,mirror,row);
      if(j===0||j===n){
        const side=edge[j===0?0:1];
        side.push(at(0,lo),crown[0],at(.21,y+.1),at(1,y+.1));
      }
      if(j===n)continue;
      next=section(j+1);
      const blades=i<12?4:2;
      for(let q=0;q<blades;q++){
        clump(crown,next.crown,span(.03,.97),span(.1,.9),span(.09,.26),turf,span(0,6));
      }
      if(worker&&j===worker[1]){
        const [X,Y,Z]=at(.58);
        crew.push({x:X,y:Y,z:Z,job:worker[2],yaw:span(-1.28,1.28)});
      }else if(crop||span()<.07){
        const rows=crop?(i<12?4:2):1,cols=i<12?3:2;
        for(let l=0;l<rows;l++)for(let col=0;col<cols;col++){
          const v=.12+1.7*(l+span(.14,.82))/rows;
          clump(pool,next.pool,(col+.5)/cols,v,span(.23,.54),crop||0x769837,span(0,6));
        }
      }
    }
  }
  // The wooded divide behind the paddies rolls up to the crest and then all
  // the way back down. Continue its cross-section down both outer flanks.
  function ridge(j,f){
    const [x,z]=lines[tiers][j],top=heights.at(-1);
    const y=top*(1-f*f)+sin(PI*f)*(8+2.9*sin(.13*x)+1.8*cos(.25*x))+f*bankHeight((103+z)*(f-1));
    return [x,y,z+(-103-z)*f];
  }
  let previous;
  for(let j=0;j<=n;j++){
    const row=[];
    for(let l=0;l<=16;l++){
      const p=ridge(j,l/16);
      row.push(soil.vertex(p,l<3?0x77903b:0x4a672c,span(.76,1.22)));
      if(!j||j===n)edge[j?1:0].push(p);
    }
    previous=join(soil,previous,row);
    if(j%2)continue;
    // Tea bushes, then a higher screen of mixed broadleaf forest.
    for(let l=0;l<3;l++){
      const [x,y,z]=ridge(j,.035+l*.053);
      puff(x,y+.46,z,2.86,span(1.36,2.14),1.78,pick([0x58802c,0x617d2e,0x72913b]));
    }
    for(let l=0;l<2;l++){
      const [x,y,z]=ridge(j,span(.21,.83));tree(x,y-.3,z,span(4.7,11.2),l===0);
    }
  }
  for(const [side,points] of edge.entries()){
    let prev;
    for(const [x,y,z] of points){
      const row=[];
      for(let j=0;j<=8;j++){
        const f=j/8,X=x+((side?116:-116)-x)*f,Y=y*(1-f)+sin(PI*f)*sin(z*.22)*1.1+f*bankHeight(abs(X)-116);
        row.push(soil.vertex([X,Y,z],j<2?0x738735:0x5d7632,span(.79,1.19)));
        if(j>1&&j<7&&span()<.096&&z>-97)tree(X,Y-.4,z,span(4,8),true);
      }
      prev=join(soil,prev,row);
    }
  }
  survey([soil.bake(),water.bake()]);
  const rice=new T.BufferGeometry();
  rice.setAttribute('position',new T.Float32BufferAttribute(stems,3));
  rice.setAttribute('color',new T.Float32BufferAttribute(tints,3));rice.computeVertexNormals();
  const shoots=new T.Mesh(rice,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  shoots.name='稻穗';shoots.receiveShadow=true;k.yard.add(shoots);
  farmHands(T,k,crew);

  // Survey once at half-metre spacing. Project only the part of each triangle
  // above grade, including the irregular toe of each flank and the rear slope.
  function survey(meshes){
    const {min,ceil,floor,sqrt}=Math;
    const scale=2,ox=120*scale,oz=105*scale,width=2*ox,origin=oz*width+ox;
    const depth=new Uint8Array(width*135*scale);
    // Keep triangle offsets in four-metre bins, referencing the actual soil
    // and water buffers. Narrow risers can fall between the walking samples.
    const bin=v=>floor(v/(4*scale)),layers=[];
    for(const {geometry} of meshes){
      const p=geometry.attributes.position.array,index=geometry.index.array;
      const bins=new Map();layers.push({p,index,bins});
      for(let i=0;i<index.length;i+=3){
        const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
        const x=scale*p[a],z=scale*p[a+2],u=scale*p[b],v=scale*p[b+2],s=scale*p[c],t=scale*p[c+2];
        const area=(u-x)*(t-z)-(v-z)*(s-x);
        if(!area)continue;
        const startX=min(x,u,s),startZ=min(z,v,t),endX=max(x,u,s),endZ=max(z,v,t);
        for(let j=bin(startX);j<=bin(endX);j++)for(let k=bin(startZ);k<=bin(endZ);k++){
          const id=j+k*width;
          if(!bins.has(id))bins.set(id,[]);
          bins.get(id).push(i);
        }
        for(let j=ceil(startX);j<=endX;j++)for(let k=ceil(startZ);k<=endZ;k++){
          const f=((j-x)*(t-z)-(k-z)*(s-x))/area,g=((k-z)*(u-x)-(j-x)*(v-z))/area;
          if(f>=0&&g>=0&&f+g<=1&&(1-f-g)*p[a+1]+f*p[b+1]+g*p[c+1]>0)depth[origin+j+k*width]=1;
        }
      }
    }
    const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0));
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3();
    k.elevation=(x,z)=>{
      const id=bin(x*scale)+bin(z*scale)*width;
      ray.origin.set(x,90,z);
      let height=0;
      for(const {p,index,bins} of layers){
        const faces=bins.get(id);
        if(!faces)continue;
        for(const i of faces){
          a.fromArray(p,3*index[i]);b.fromArray(p,3*index[i+1]);c.fromArray(p,3*index[i+2]);
          if(ray.intersectTriangle(a,b,c,false,hit))height=max(height,hit.y);
        }
      }
      return height;
    };
    // Two sweeps give the Chebyshev distance to open ground, a conservative
    // radius for each cell. The site's empty outer border pads both sweeps.
    for(let i=0;i<depth.length;i++)if(depth[i]){
      depth[i]=1+min(depth[i-1],depth[i-width],depth[i-width-1],depth[i-width+1]);
    }
    for(let i=depth.length-1;i>=0;i--)if(depth[i]){
      depth[i]=min(depth[i],1+min(depth[i+1],depth[i+width],depth[i+width-1],depth[i+width+1]));
    }
    // Fit the perimeter first, then fill any interior gaps. Search inwards
    // for the largest disc that still reaches the uncovered sample.
    const covered=new Uint8Array(depth.length);
    for(const perimeter of [true,false])for(let i=0;i<depth.length;i++){
      if(!depth[i]||covered[i]||(perimeter&&depth[i]>1))continue;
      let centre=i;
      for(const dir of [1,-1,width,-width])for(let d=1;depth[i+dir*d]>=d;d++){
        if(depth[i+dir*d]>depth[centre])centre=i+dir*d;
      }
      const r=depth[centre];
      solid.push([(centre%width-ox)/scale,(floor(centre/width)-oz)/scale,r/scale]);
      // Allow a quarter metre between samples and discs for a .74 m walker.
      for(let dz=-r;dz<=r;dz++){
        const row=centre+dz*width,dx=floor(sqrt((r+.5)**2-dz*dz));
        covered.fill(1,row-dx,row+dx+1);
      }
    }
  }
}

// Joint transforms stay off-scene. Only three instance buffers are submitted for the crew.
function farmHands(T,k,workers){
  const {sin,cos,PI}=Math,skin=0xc37b4b,ink=0x312521,linen=0xffe6b1,straw=0xeab854;
  const shapes=[new T.SphereGeometry(.5,10,7),new T.CylinderGeometry(.5,.5,1,10),new T.ConeGeometry(.5,1,24)];
  const batches=shapes.map(()=>[]),poses=[];
  function joint(parent,x,y,z){
    const part=new T.Object3D();part.position.set(x,y,z);if(parent)parent.add(part);return part;
  }
  function piece(parent,type,c,x,y,z,w,h,d,rx=0,rz=0){
    const p=joint(parent,x,y,z);p.scale.set(w,h,d);p.rotation.set(rx,0,rz);
    p.updateMatrix();p.matrixAutoUpdate=false;batches[type].push({p,c});
  }
  workers.forEach(({x,y,z,job,yaw},index)=>{
    const shirt=[0x28726e,0xb04424,0x345785,0x9a5536,0x485574,0x8e3824,0x427f74,0x356292][index];
    const root=joint(null,x,y,z),torso=joint(root,0,.69,0),head=joint(torso,0,.72,.03);
    head.scale.setScalar(.8);
    root.rotation.y=yaw;
    const arms=[];
    piece(torso,0,shirt,0,.29,0,.52,.74,.37);
    piece(torso,1,0x392f38,0,.105,0,.448,.09,.335);
    piece(torso,1,0xb04422,0,.14,0,.46,.025,.35);
    piece(torso,1,skin,0,.58,0,.18,.17,.18);
    piece(head,0,skin,0,0,0,.39,.435,.38);
    piece(head,0,ink,0,.048,-.048,.402,.38,.34);
    piece(head,0,0xd68c50,0,-.023,.187,.079,.084,.073);
    piece(head,0,ink,0,-.098,.161,.095,.019,.022);
    for(const side of [-1,1]){
      const u=side*.15;
      piece(root,0,0x283749,u,.53,side*.065,.236,.5,.25,-.28);
      piece(root,1,0x425268,u,.354,side*.065+.04,.218,.105,.226);
      piece(root,1,skin,u,.18,side*.065,.136,.34,.14,-.26);
      piece(root,0,0x483327,u,.035,side*.065,.167,.105,.289);
      piece(torso,1,linen,side*.069,.48,.137,.064,.27,.054,0,-side*.55);
      piece(head,0,skin,side*.185,-.025,0,.072,.125,.081);
      piece(head,0,ink,side*.083,.005,.174,.036,.043,.023);
      piece(head,0,ink,side*.086,.05,.174,.081,.021,.022,0,side*.11);
      piece(head,0,index%2?0x69554a:ink,side*.044,-.065,.178,.11,.041,.033,0,-side*.27);
      piece(head,1,0x684528,side*.15,-.061,.083,.014,.34,.014,-.32,-side*.38);
      const arm=joint(torso,side*.239,.495,0);arms.push(arm);
      piece(arm,0,shirt,0,-.137,0,.194,.42,.193);
      piece(arm,1,linen,0,-.28,0,.179,.077,.18);
      piece(arm,1,skin,0,-.442,.053,.122,.326,.12,-.31);
      piece(arm,0,skin,0,-.61,.106,.144,.169,.157);
    }
    const hat=joint(head,0,.15,-.015);hat.rotation.z=.08*sin(index*3.5);hat.scale.setScalar(.84);
    piece(hat,2,straw,0,.114,0,.955,.246,.955);
    piece(hat,1,0x965625,0,-.012,0,.965,.029,.965);
    for(let j=1;j<=4;j++)piece(hat,1,j===4?0x85401e:0xcc8e38,0,j*.05-.009,0,.978-j*.19,.014,.978-j*.19);
    for(let j=0;j<12;j++){
      const rib=joint(hat,0,0,0);rib.rotation.y=j*PI/6;
      piece(rib,1,0xffd574,0,.109,.242,.012,.52,.012,-1.096);
    }
    const tool=joint(arms[1],0,-.61,.106);
    if(job==='hoe'){
      piece(tool,1,0x93532a,0,.21,0,.052,1.42,.052);
      piece(tool,1,0x455762,0,-.47,.087,.23,.047,.29,.38);
    }else if(job==='cut'){
      piece(tool,1,0x824425,0,0,0,.054,.35,.054);
      for(let j=0;j<7;j++){
        const a=j*.39;
        piece(tool,1,0xb4c6c4,-.155*(1-cos(a)),-.159-.155*sin(a),0,.049-j*.004,.073,.024,0,-a);
      }
    }
    const bunch=joint(arms[job==='plant'?1:0],0,-.61,.106);
    for(let j=-3;j<=3;j++){
      piece(bunch,1,job==='plant'?0x83c637:straw,j*.017,.11,0,.025,.51,.026,j*.09,-j*.12);
      if(job!=='plant')piece(bunch,0,0xf8b63a,j*.05,.385,j*.04,.045,.16,.052,j*.12,-j*.17);
    }
    poses.push(t=>{
      const phase=t*(1.86+.13*index)+index*2.4,reach=.5+.5*sin(phase);
      torso.rotation.x=.28+(job==='plant'?1.04:.78)*reach;
      torso.rotation.y=.19*cos(phase);head.rotation.x=-torso.rotation.x*.59;
      arms[0].rotation.x=-.82-.26*cos(phase);arms[1].rotation.x=-1.29+.39*reach;
      arms[1].rotation.z=job==='cut'?.46*cos(phase):-.09;
      tool.rotation.x=job==='hoe'?-.94+.42*reach:-.34;
      bunch.rotation.x=-torso.rotation.x-(job==='plant'?arms[1]:arms[0]).rotation.x;
      root.updateMatrixWorld(true);
    });
  });
  const mat=new T.MeshLambertMaterial();
  const meshes=batches.map((parts,i)=>{
    const mesh=new T.InstancedMesh(shapes[i],mat,parts.length);
    mesh.name='梯田农人';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.castShadow=true;
    parts.forEach(({c},j)=>mesh.setColorAt(j,new T.Color(c)));
    k.yard.add(mesh);return mesh;
  });
  let last=-Infinity;
  k.farmUpdate=t=>{
    if(Math.abs(t-last)<1/24)return;
    last=t;for(const pose of poses)pose(t);
    meshes.forEach((mesh,i)=>{
      batches[i].forEach(({p},j)=>mesh.setMatrixAt(j,p.matrixWorld));
      mesh.instanceMatrix.needsUpdate=true;
    });
  };
  k.farmUpdate(0);
  for(const mesh of meshes){mesh.computeBoundingSphere();mesh.boundingSphere.radius+=1.5}
}
