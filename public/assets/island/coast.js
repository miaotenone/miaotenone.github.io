// One survey for the map, vehicle grip, planting setbacks and shoreline mesh.
const islandCoast=(()=>{
  const {sin,cos,PI,abs,min,max,hypot,floor}=Math;
  const clamp=t=>max(0,min(1,t));
  const lake=(x,z)=>abs(x)<=180 && abs(z)<=170;
  const outline=[];
  for(let i=0;i<=256;i++){
    const a=PI*(i/256-.5),z=820*sin(a),c=cos(a);
    const surf=17*sin(13*a)+10*cos(27*a)+5*sin(63*a)+3*cos(119*a);
    outline.push([-716+1060*c+surf,z+surf*sin(a)*.38]);
  }
  for(let i=1;i<192;i++){
    const a=PI*i/192,z=820*cos(a);
    outline.push([-699-151*sin(a)**.34+14*sin(z*.031)+7*cos(z*.068)+3*sin(z*.157),z]);
  }
  // The island outline and the long-distance ring are surveyed on a shared
  // grid. Keep the western junction fixed and the local lanes in real metres.
  const project=([x,z])=>[-764+(x+764)*6.6,z*6.6];
  outline.forEach((p,i)=>outline[i]=project(p));
  const bounds={west:-1800,east:7200,north:-5900,south:5900};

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
  const westBridge={west:-180,east:-124,z:-81,half:3.25,railStart:-179,railEnd:-139,railOffset:3};
  const roads=[
    curve([[-764,-75],[-756,-284],[-701,-549],[-541,-680],[-292,-621],[-76,-511],
      [117,-363],[231,-194],[259,10],[219,204],[88,385],[-139,537],[-338,639],
      [-566,663],[-711,537],[-756,303],[-764,75]],true),
    [[-764,-75],[-576,-75],[-576,75],[-764,75]],
    [[-670,71],[-670,75],...curve([[-670,102],[-620,126],[-533,106],[-454,37],
      [-385,15],[-284,-64],[-219,westBridge.z]]),
      ...[westBridge.west,westBridge.railEnd,westBridge.east].map(x=>[x,westBridge.z])],
    curve([[-576,-75],[-537,-184],[-395,-244],[-202,-220],[-76,-253],[117,-363]]),
    curve([[-620,126],[-529,275],[-349,319],[-202,257],[-53,236],[88,385]])
  ];
  roads.unshift(roads[0].map(project));
  // Both loops meet the western lane, with two links over the eastern plains.
  roads.push(curve([[259,10],[806,-131],[1740,105],[2600,215],[4300,-170],project([259,10])]),
    curve([[-292,-621],[-65,-1960],[834,-3000],project([-292,-621])]));
  const widths=[4.3,3.6,2.6,westBridge.half,1.9,1.9,3.5,3.5];
  const cell=(i,j)=>i*1024+j;
  roads.forEach((path,k)=>path.slice(1).forEach(([u,v],i)=>{
    const [x,z]=path[i],dx=u-x,dz=v-z,len=dx*dx+dz*dz;
    const segment={x,z,dx,dz,len,w:widths[k]};
    for(let a=floor((min(x,u)-16)/32);a<=floor((max(x,u)+16)/32);a++)
      for(let b=floor((min(z,v)-16)/32);b<=floor((max(z,v)+16)/32);b++)index(lanes,cell(a,b),segment);
  }));
  function road(x,z,pad=0){
    if(lake(x,z))return x<=westBridge.east+pad&&abs(z-westBridge.z)<=westBridge.half+pad;
    for(const s of lanes.get(cell(floor(x/32),floor(z/32)))||[]){
      const a=x-s.x,b=z-s.z,t=clamp((a*s.dx+b*s.dz)/s.len);
      if((a-t*s.dx)**2+(b-t*s.dz)**2<=(s.w+pad)**2)return true;
    }
    return false;
  }
  const land=(x,z)=>lake(x,z)?road(x,z):inside(x,z);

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
    const sea=mesh(new T.PlaneGeometry(18000,18000,18,18),new T.MeshBasicMaterial({color:0x599ca6}),'Sea');
    sea.rotation.x=-PI/2;
    // The inner lake supplies its own reflections, foam and wakes at -0.85 m.
    sea.position.y=-.96;

    // Cut the water footprints before triangulation. World-space UVs keep grass
    // grain continuous even across the long triangles beside the canal.
    const rect=(x,z,w,h)=>[[x-w,z-h],[x+w,z-h],[x+w,z+h],[x-w,z+h]];
    const rings=[outline,rect(0,0,180,170),rect(-670,0,15,13),rect(-736,0,13,25),rect(-751.5,34.5,8.5,8.5)];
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
    const streams=[
      curve([[-507,-477],[-543,-413],[-510,-361],[-536,-289],[-461,-243],[-412,-186],[-326,-154],[-287,-110],[-180,-123]]),
      curve([[-357,508],[-279,464],[-247,393],[-166,367],[-129,305],[-53,283],[11,215],[76,170]])
    ];
    streams.forEach(path=>{
      ribbon(path,5.2,.007,0xaeb77b);
      ribbon(path,3.6,.012,0x63aba6);
      ribbon(path,2.2,.016,0x529b9e);
    });
    roads.forEach((path,i)=>{
      const y=.028+.006*i;
      ribbon(path,widths[i],y,0xb29972);
      ribbon(path,widths[i]-.46,y+.003,i<3?0xdac49d:0xc9b287);
    });
    const {west,east,z:mid,half,railStart,railEnd,railOffset}=westBridge;
    const bridge=tile((west+east)/2,mid),railSides=[mid-railOffset,mid+railOffset];
    for(let x=west;x<east;x++){
      quad(bridge,[x,.052,mid-half],[x,.052,mid+half],[x+.96,.052,mid+half],[x+.96,.052,mid-half],
        rand()<.5?0xb68b62:0xc09870);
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
    for(let x=railStart;x<=railEnd;x+=5)for(const z of railSides){
      stem(bridge,x,z,-1,.19,1.96,0x79553e);
      stem(bridge,x,z,.96,.24,.1,0xd8ae77);
    }
    for(const z of railSides){
      const rail=mesh(new T.BoxGeometry(railEnd-railStart,.14,.15),new T.MeshLambertMaterial({color:0x906345}),'Bridge rail');
      rail.position.set((railStart+railEnd)/2,.79,z);
    }
    // A narrow sand shelf, a dark undercut and a pale tide line.
    const edge=outline.map(([x,z])=>[x,.018,z]);
    const inset=outline.map(([x,z])=>{
      const s=.982+.009*rand();
      return [2000+(x-2000)*s,.018,z*s];
    });
    edge.forEach((p,i)=>{
      const j=(i+1)%edge.length,q=edge[j],batch=tile(p[0],p[2]);
      quad(batch,p,q,inset[j],inset[i],rand()<.5?0xdac898:0xd4c393);
      quad(batch,p,q,[q[0],-1,q[2]],[p[0],-1,p[2]],0x988366);
    });
    ribbon([...outline,outline[0]],2.6,-.78,0xa4d4c3);

    const ridges=[[-595,-442,96,79,83],[-469,-518,125,81,136],[-345,-473,112,91,110],
      [-240,-414,107,68,92],[-114,-365,77,62,61],[-681,405,55,86,62],
      [-546,483,104,113,115],[-425,524,99,75,89],[-309,550,75,53,54],
      [24,-339,48,52,57],[104,292,57,48,49]];
    for(const [x,z,rx,rz,h] of ridges.slice()){
      const [u,v]=project([x,z]);
      if(!road(u,v,10))ridges.push([u,v,rx*4,rz*4,h*3]);
    }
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
        if((abs(x+670)<102&&abs(z)<82)||(abs(x)<191&&abs(z)<181)||!inside(x,z)||road(x,z,6)||elevation(x,z)>0)continue;
        const density=sin(x*.026+sin(z*.043))+cos(z*.032+x*.013)+.54*sin(x*.081-z*.058);
        if(density<rand()*1.5-.64&&!road(x,z,15))continue;
        if(abs(x)<560&&abs(z)<530&&streams.some(p=>p.some(([u,v])=>(u-x)**2+(v-z)**2<144)))continue;
        const h=5+rand()*9;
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
      }
      if(!grove.xyz.length)return null;
      const tree=bake(grove,'Grove');tree.castShadow=tree.receiveShadow=true;
      return tree;
    }
    group.populate=(x,z,far=70)=>{
      const radius=far+12;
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
  return {outline,roads,bounds,westBridge,land,road,elevation,build};
})();
