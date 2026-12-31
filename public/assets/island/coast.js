// One survey for the map, vehicle grip, planting setbacks and shoreline mesh.
const islandCoast=(()=>{
  const {sin,cos,PI,abs,min,max,hypot,floor}=Math;
  const clamp=t=>max(0,min(1,t));
  // The steep west coast breaks into coves; the longer eastern shore wraps
  // back around the northern promontory and the south-facing farmland.
  const outline=curve([[-799,-110],[-824,-259],[-782,-410],[-805,-582],[-731,-758],[-627,-857],
    [-458,-908],[-273,-874],[-192,-834],[-46,-814],[31,-733],[106,-762],[184,-746],[232,-655],
    [349,-656],[485,-559],[565,-433],[679,-370],[717,-228],[798,-110],[792,0],[809,128],
    [730,210],[706,319],[586,446],[470,491],[399,614],[272,719],[105,744],[-28,842],
    [-197,853],[-361,921],[-514,904],[-712,830],[-775,675],[-809,491],[-787,360],[-818,247],[-786,99]],true);
  outline.pop();
  outline.forEach((p,i)=>{p[0]+=4*sin(i*1.2)+1.7*cos(i*2.4);p[1]+=3.7*cos(i*.9)+1.9*sin(i*2.1)});
  const bounds={west:-1110,east:1110,north:-1160,south:1160};
  // Local photo landings lie between each landmark and the passing lane.
  const sites=[
    {id:'orange',x:145,z:-645,dx:16,dz:38,rx:65,rz:65},
    {id:'terraces',x:495,z:88,dx:0,dz:24,rx:124,rz:109},
    {id:'former',x:-350,z:563,dx:1,dz:12,rx:42,rz:43},
    {id:'pagoda',x:-485,z:-482,dx:0,dz:65,rx:72,rz:73}
  ];

  // Pre-bin coastline edges and lane capsules so movement only visits local segments.
  const shore=new Map(),lanes=new Map(),slopes=new Map();
  function index(map,key,item){
    if(!map.has(key))map.set(key,[]);
    map.get(key).push(item);
  }
  outline.forEach(([x,z],i)=>{
    const [u,v]=outline[(i+1)%outline.length];
    for(let j=floor(min(z,v)/32);j<=floor(max(z,v)/32);j++)index(shore,j,[x,z,u,v]);
  });
  function inside(x,z){
    let hit=false;
    for(const [a,b,u,v] of shore.get(floor(z/32))||[]){
      if((b>z)!==(v>z) && x<a+(u-a)*(z-b)/(v-b))hit=!hit;
    }
    return hit;
  }
  // Round bends while retaining the surveyed junctions.
  function curve(points,loop=false){
    const out=[],n=points.length;
    const at=i=>points[loop?(i+n)%n:max(0,min(n-1,i))];
    for(let i=0;i<n-1+Number(loop);i++){
      const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
      for(let j=0;j<10;j++){
        const t=j/10,s=1-t;
        out.push(b.map((v,k)=>v*s*s*(1+2*t)+c[k]*t*t*(1+2*s)+
          .5*t*s*(s*(c[k]-a[k])-t*(d[k]-v))));
      }
    }
    return [...out,loop?points[0]:points[n-1]];
  }
  const ring=curve([[-670,48],[-632,48],[-577,36],[-538,-49],[-592,-181],[-625,-303],
    [-569,-381],[-485,-393],[-379,-412],[-299,-529],[-191,-626],[-41,-650],[77,-584],
    [173,-565],[296,-560],[442,-458],[517,-331],[631,-212],[669,-49],[654,94],
    [592,166],[495,170],[369,181],[325,296],[355,421],[271,537],[163,594],
    [62,674],[-127,704],[-257,634],[-350,619],[-484,622],[-643,527],[-678,361],
    [-739,245],[-749,111],[-725,59],[-702,48]],true);
  const roads=[ring,curve([[-577,36],[-448,45],[-322,109],[-213,69],[-131,84],[39,196],[184,211],[369,181]])];
  const widths=[4.3,3.3];
  const cell=(i,j)=>i*1024+j;
  roads.forEach((path,k)=>path.slice(1).forEach(([u,v],i)=>{
    const [x,z]=path[i],dx=u-x,dz=v-z,len=dx*dx+dz*dz;
    const segment={x,z,dx,dz,len,w:widths[k]};
    for(let a=floor((min(x,u)-16)/32);a<=floor((max(x,u)+16)/32);a++)
      for(let b=floor((min(z,v)-16)/32);b<=floor((max(z,v)+16)/32);b++)index(lanes,cell(a,b),segment);
  }));
  function road(x,z,pad=0){
    for(const s of lanes.get(cell(floor(x/32),floor(z/32)))||[]){
      const a=x-s.x,b=z-s.z,t=clamp((a*s.dx+b*s.dz)/s.len);
      if((a-t*s.dx)**2+(b-t*s.dz)**2<=(s.w+pad)**2)return true;
    }
    return false;
  }
  const land=inside;

  // Shrink each footprint to the nearest road edge, including the spans
  // between waypoints. Use ellipse space so even long narrow ridges fit.
  function setback(x,z,rx,rz){
    let scale=1;
    roads.forEach((path,k)=>{
      const margin=(widths[k]+6)/min(rx,rz);
      for(let i=1;i<path.length;i++){
        const [u,v]=path[i-1],a=(x-u)/rx,b=(z-v)/rz;
        const dx=(path[i][0]-u)/rx,dz=(path[i][1]-v)/rz;
        const t=clamp((a*dx+b*dz)/(dx*dx+dz*dz));
        scale=min(scale,hypot(a-t*dx,b-t*dz)-margin);
      }
    });
    return scale;
  }
  // Index the actual rock faces. A vertical ray only needs to check the
  // triangles in one cell; overlapping mountain skirts use the higher face.
  function slope(a,b,c){
    const u=b[0]-a[0],v=b[2]-a[2],p=c[0]-a[0],q=c[2]-a[2],det=u*q-v*p;
    if(abs(det)<1e-6)return;
    const face={a,u,v,p,q,det,dy:b[1]-a[1],dh:c[1]-a[1]};
    for(let i=floor(min(a[0],b[0],c[0])/32);i<=floor(max(a[0],b[0],c[0])/32);i++)
      for(let j=floor(min(a[2],b[2],c[2])/32);j<=floor(max(a[2],b[2],c[2])/32);j++)index(slopes,cell(i,j),face);
  }
  function elevation(x,z){
    const faces=slopes.get(cell(floor(x/32),floor(z/32)));
    if(!faces)return 0;
    let h=0;
    for(const {a,u,v,p,q,det,dy,dh} of faces){
      const X=x-a[0],Z=z-a[2],s=(X*q-Z*p)/det,t=(Z*u-X*v)/det;
      if(s>=0&&t>=0&&s+t<=1)h=max(h,a[1]+s*dy+t*dh);
    }
    return h;
  }

  function build(T){
    const group=new T.Group(),tiles=new Map(),palette=new Map();
    let seed=74351;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const color=hex=>{
      if(!palette.has(hex))palette.set(hex,new T.Color(hex));
      return palette.get(hex);
    };
    function mesh(geo,mat,name){
      const obj=new T.Mesh(geo,mat);
      obj.name=name;
      group.add(obj);
      return obj;
    }
    // Clipping two island-wide triangles can put the sea in front of the
    // moon pond at eye level. Keep depth interpolation local to 1 km cells.
    const sea=mesh(new T.PlaneGeometry(3600,3600,72,72),new T.MeshLambertMaterial({color:0x619c9d}),'Sea');
    sea.rotation.x=-PI/2;
    sea.position.y=-.96;

    // Cut the water footprints before triangulation. World-space UVs keep grass
    // grain continuous even across the long triangles beside the canal.
    const water=typeof islandEstate==='undefined'?[]:islandEstate.water??[];
    const rings=[outline,...water.map(r=>r.map(([x,z])=>[islandEstate.origin+x,z]))];
    const vectors=rings.map(r=>r.map(([x,z])=>new T.Vector2(x,z)));
    const faces=T.ShapeUtils.triangulateShape(vectors[0],vectors.slice(1));
    const lawn=new T.BufferGeometry(),points=rings.flat();
    lawn.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([x,z])=>[x,0,z]),3));
    lawn.setAttribute('uv',new T.Float32BufferAttribute(points.flatMap(([x,z])=>[x/64,z/64]),2));
    lawn.setIndex(faces.flatMap(([a,b,c])=>[a,c,b]));
    lawn.computeVertexNormals();
    const pixels=new Uint8Array(256*256*4);
    for(let i=0;i<65536;i++){
      const x=(i%256)*PI/128,z=floor(i/256)*PI/128;
      const n=9*cos(x+sin(z*2))*sin(3*z+x)+5*sin(9*x+2*z)*cos(7*z)+17*(rand()-.5);
      pixels.set([139+n,169+n,102+n*.7,255],i*4);
    }
    const grass=new T.DataTexture(pixels,256,256);
    grass.wrapS=grass.wrapT=T.RepeatWrapping;
    grass.colorSpace=T.SRGBColorSpace;
    grass.generateMipmaps=true;
    grass.magFilter=T.LinearFilter;
    grass.minFilter=T.LinearMipmapLinearFilter;
    grass.needsUpdate=true;
    mesh(lawn,new T.MeshLambertMaterial({map:grass}),'Meadow').receiveShadow=true;

    // Static, spatial batches: a grove or an entire headland costs one draw.
    function tile(x,z){
      const size=abs(z)>870||x>430||x< -900?1000:192;
      const key=cell(floor(x/size),floor(z/size))+size*100;
      if(!tiles.has(key))tiles.set(key,{xyz:[],rgb:[]});
      return tiles.get(key);
    }
    function tri(batch,a,b,c,tint){
      batch.xyz.push(...a,...b,...c);
      const {r,g,b:blue}=color(tint);
      batch.rgb.push(r,g,blue,r,g,blue,r,g,blue);
    }
    function quad(batch,a,b,c,d,tint){
      tri(batch,a,b,c,tint);
      tri(batch,c,d,a,tint);
    }
    function ribbon(path,w,y,tint){
      let left,right;
      const normals=path.slice(1).map(([x,z],i)=>{
        const [a,b]=path[i],length=hypot(x-a,z-b);
        return [(z-b)/length,(a-x)/length];
      });
      const closed=path[0]===path[path.length-1];
      path.forEach(([x,z],i)=>{
        const [a,b]=normals[i-1]||(closed?normals.at(-1):normals[0]);
        const [u,v]=normals[i]||(closed?normals[0]:normals.at(-1));
        const scale=w/max(.5,1+a*u+b*v),dx=(a+u)*scale,dz=(b+v)*scale;
        const l=[x+dx,y,z+dz],r=[x-dx,y,z-dz];
        if(i)quad(tile(x,z),left,right,r,l,tint);
        left=l;right=r;
      });
    }
    roads.forEach((path,i)=>{
      const y=.028+.006*i;
      ribbon(path,widths[i],y,0xb29972);
      ribbon(path,widths[i]-.46,y+.003,i<3?0xdac49d:0xc9b287);
    });
    for(const o of sites){
      const end=ring.reduce((best,p)=>hypot(p[0]-o.x-o.dx,p[1]-o.z-o.dz)<hypot(best[0]-o.x-o.dx,best[1]-o.z-o.dz)?p:best);
      ribbon([[o.x+o.dx,o.z+o.dz],end],1.43,.017,0xc8b99d);
    }

    // Stacked irregular sections give each ridge, crown and stem a continuous silhouette.
    function section(x,z,y,rx,rz,n,phase,rough=0){
      return Array.from({length:n},(_,i)=>{
        const a=phase+i*2*PI/n,k=1-rough*rand();
        return [x+rx*k*cos(a),y,z+rz*k*sin(a)];
      });
    }
    function join(batch,lower,upper,tint,walkable=false){
      lower.forEach((p,i)=>{
        const j=(i+1)%lower.length;
        quad(batch,p,upper[i],upper[j],lower[j],tint);
        if(walkable){slope(p,upper[i],upper[j]);slope(upper[j],lower[j],p)}
      });
    }
    function stem(batch,x,z,y,r,h,tint,n=5){
      join(batch,section(x,z,y,r,r,n,0),section(x,z,y+h,r*.78,r*.78,n,0),tint);
    }
    // A narrow sand shelf, a dark undercut and a pale tide line.
    const edge=outline.map(([x,z])=>[x,.018,z]);
    const inset=outline.map(([x,z])=>{
      const s=.982+.009*rand();
      return [x*s,.018,z*s];
    });
    edge.forEach((p,i)=>{
      const j=(i+1)%edge.length,q=edge[j],batch=tile(p[0],p[2]);
      quad(batch,p,q,inset[j],inset[i],rand()<.5?0xdac898:0xd4c393);
      quad(batch,p,q,[q[0],-1,q[2]],[p[0],-1,p[2]],0x988366);
    });
    ribbon([...outline,outline[0]],2.6,-.78,0xa4d4c3);

    const ridges=[[-640,-592,90,129,59],[-499,-661,98,82,63],[-382,-684,142,102,77],
      [-336,-265,189,117,62],[-192,-310,186,132,84],[-110,-170,237,201,103],
      [48,-268,193,199,108],[193,-182,159,151,75],[327,-97,144,132,57],[475,-119,133,76,49],
      [-555,262,128,162,62],[-401,333,182,131,71],[-286,299,145,199,75],[-123,387,202,168,94],
      [67,413,190,175,63],[145,372,135,128,43],[476,339,108,101,48]];
    slopes.clear();
    for(const ridge of ridges){
      const scale=setback(...ridge);
      if(scale<.12)continue;
      for(let i=2;i<5;i++)ridge[i]*=scale;
      const [x,z,rx,rz,h]=ridge;
      const batch=tile(x,z),phase=rand()*PI;
      let base=section(x,z,-.3,rx,rz,17,phase,.22);
      for(const [t,r,tint] of [[.19,.78,0x678960],[.43,.59,0x577964],[.65,.41,0x58716b],
        [.83,.24,0x76847b],[.94,.12,0x93998b],[1,0,0xb6b7a1]]){
        const top=section(x+rx*t*.22,z-rz*t*.16,h*t,rx*r,rz*r,17,phase+t*.24,.37);
        for(const v of top)v[1]+=h*r*.16*rand();
        join(batch,base,top,tint,true);
        base=top;
      }
    }
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true});
    function bake({xyz,rgb},name){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      return mesh(geo,material,name);
    }
    for(const batch of tiles.values())bake(batch,'Coast tile');
    tiles.clear();

    // Each square has its own seed. Trading a row of squares at the fog edge
    // keeps the memory budget independent of the length of the drive.
    const size=96,groves=new Map();
    const broad=[0x506c47,0x70834b,0x375e49,0x819057,0x597b51,0xab8146];
    function crown(batch,x,z,y,r,h,tint){
      const rim=section(x,z,y,r,r*.87,7,rand()*PI,.28);
      const peak=[x+.12*r,y+h,z];
      rim.forEach((p,i)=>{
        const q=rim[(i+1)%rim.length];
        tri(batch,p,peak,q,tint);
        tri(batch,p,q,[x,y-.32*r,z],tint);
      });
    }
    function plant(a,b){
      seed=Math.imul(a,73856093)^Math.imul(b,19349663)^74351;
      const grove={xyz:[],rgb:[]};
      for(let i=0;i<72;i++){
        const x=(a+rand())*size,z=(b+rand())*size;
        if((abs(x+670)<64&&abs(z)<45)||!inside(x,z)||road(x,z,4))continue;
        if(sites.some(o=>abs(x-o.x)<o.rx&&abs(z-o.z)<o.rz||
          abs(x-o.x-o.dx)<12&&z>o.z&&z<o.z+100))continue;
        const density=sin(x*.026+sin(z*.043))+cos(z*.032+x*.013)+.54*sin(x*.081-z*.058);
        if(density<rand()*1.5-.64&&!road(x,z,15))continue;
        const h=4.5+rand()*7,base=grove.xyz.length;
        if(x<-320&&abs(z)<265&&density>1){
          for(let j=0;j<4;j++){
            const u=x+rand()*4-2,v=z+rand()*4-2,k=h*(.65+.5*rand());
            stem(grove,u,v,0,.11,k,0x829349,4);
            crown(grove,u,v,k*.7,1.32,1.6,0x607745);
            crown(grove,u,v,k*.94,1,1.45,0x86984c);
          }
        }else if(z< -350||density>1.1){
          stem(grove,x,z,0,.26,h*.72,0x73563d);
          for(let j=0;j<3;j++)crown(grove,x,z,h*(.31+.2*j),h*(.26-.05*j),h*.4,[0x294e42,0x34624e,0x557b59][j]);
        }else{
          stem(grove,x,z,0,.36,h*.69,0x674736);
          const tint=broad[floor(rand()*broad.length)];
          for(let j=0;j<5;j++){
            const t=j*2.4,spread=j?1.2+rand()*1.8:0;
            crown(grove,x+cos(t)*spread,z+sin(t)*spread,h*(j?.44+rand()*.23:.73),h*.25,h*.28,tint);
          }
        }
        if(rand()<.54)crown(grove,x+1,z+1,.54,1.55,1.1,0x697e4d);
        const y=elevation(x,z);
        if(y)for(let j=base+1;j<grove.xyz.length;j+=3)grove.xyz[j]+=y;
      }
      if(!grove.xyz.length)return null;
      const tree=bake(grove,'Grove');tree.castShadow=tree.receiveShadow=true;
      return tree;
    }
    group.populate=(x,z,far=70)=>{
      const radius=far+32;
      const left=floor((x-radius)/size),right=floor((x+radius)/size);
      const top=floor((z-radius)/size),bottom=floor((z+radius)/size);
      for(const [id,{a,b,tree}] of groves){
        if(a>=left&&a<=right&&b>=top&&b<=bottom)continue;
        if(tree){group.remove(tree);tree.geometry.dispose()}
        groves.delete(id);
      }
      for(let a=left;a<=right;a++)for(let b=top;b<=bottom;b++){
        const id=cell(a,b);
        if(!groves.has(id))groves.set(id,{a,b,tree:plant(a,b)});
      }
    };
    return group;
  }
  return {outline,roads,sites,bounds,land,road,elevation,build};
})();
