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
  const shore=new Map(),lanes=new Map(),slopes=new Map(),beaches=new Map();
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
  function slope(a,b,c,grid=slopes){
    const u=b[0]-a[0],v=b[2]-a[2],p=c[0]-a[0],q=c[2]-a[2],det=u*q-v*p;
    if(abs(det)<1e-6)return;
    const face={a,u,v,p,q,det,dy:b[1]-a[1],dh:c[1]-a[1]};
    for(let i=floor(min(a[0],b[0],c[0])/32);i<=floor(max(a[0],b[0],c[0])/32);i++)
      for(let j=floor(min(a[2],b[2],c[2])/32);j<=floor(max(a[2],b[2],c[2])/32);j++)index(grid,cell(i,j),face);
  }
  function height(grid,x,z,h){
    const faces=grid.get(cell(floor(x/32),floor(z/32)));
    if(!faces)return h;
    for(const {a,u,v,p,q,det,dy,dh} of faces){
      const X=x-a[0],Z=z-a[2],s=(X*q-Z*p)/det,t=(Z*u-X*v)/det;
      if(s>=0&&t>=0&&s+t<=1)h=max(h,a[1]+s*dy+t*dh);
    }
    return h;
  }
  const beach=(x,z)=>height(beaches,x,z,-Infinity);
  const elevation=(x,z)=>height(slopes,x,z,0);

  const wind={value:0},storm={value:0},time={value:0},phase={value:0},ridges=[],trunks=[];
  function breeze(t,uniforms){
    phase.value+=max(0,t-time.value)*(.48+.53*uniforms.windScale.value);
    time.value=t;
    wind.value=uniforms.windScale.value;
    storm.value=uniforms.rain.value;
  }
  // Break up the silhouette with sprays of several hundred leaves. The same
  // cutout works on the camphors, the roadside groves and the hillside woods.
  function canopy(T,span){
    const mask=new Uint8Array(128*128*4);
    for(let i=0;i<240;i++){
      const angle=i*2.4,d=span(0,51),x=64+d*cos(angle),y=64+d*sin(angle);
      const light=span(.46,.87)+.25*(y/64-.5);
      for(let j=0;j<30;j++){
        const u=floor(x+span(-10,10)),v=floor(y+span(-9,9));
        const c=min(255,light*span(187,305));
        for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
          if(a*a+b*b>5||u+a<0||u+a>127||v+b<0||v+b>127)continue;
          const n=4*(u+a+(v+b)*128);
          mask[n]=mask[n+1]=mask[n+2]=c;mask[n+3]=255;
        }
      }
    }
    const spray=new T.DataTexture(mask,128,128);
    spray.magFilter=T.LinearFilter;spray.minFilter=T.LinearMipmapLinearFilter;
    spray.generateMipmaps=spray.needsUpdate=true;
    return spray;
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
    // A tile of crossing capillary ripples, sampled at several scales. Keep
    // the broad swells independent of the moving texture and its repeats.
    const pixels=new Uint8Array(256*256*4);
    for(let i=0;i<65536;i++){
      const x=(i%256)*PI/128,z=floor(i/256)*PI/128;
      const wave=sin(x*5+z*2+1.8*sin(z*3-x*2))+.58*cos(x*8-z*4+sin(z*7));
      const chop=sin(z*27+x*4+2*wave)+.61*cos(x*12-z*13+wave)+.41*sin(z*53+x*20);
      pixels.set([128+75*wave,128+58*chop,rand()*255,255],i*4);
    }
    const grain=new T.DataTexture(pixels,256,256);
    grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=grain.needsUpdate=true;
    grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;
    // Leave a hole under the mainland. Even at spring tide the court pools
    // have their own levels and cannot share a depth sample with the ocean.
    const ocean=new T.Shape([[-1800,-1800],[-1800,1800],[1800,1800],[1800,-1800]].map(([x,y])=>new T.Vector2(x,y)));
    ocean.holes.push(new T.Path(outline.map(([x,z])=>new T.Vector2(x,-z))));
    const sea=mesh(new T.ShapeGeometry(ocean),new T.MeshLambertMaterial({color:0x619c9d}),'Sea');
    sea.rotation.x=-PI/2;
    sea.position.y=-.96;
    sea.material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{wind,storm,phase,grain:{value:grain}});
      s.vertexShader='varying vec2 swell;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        swell=position.xy;`);
      s.fragmentShader='varying vec2 swell;uniform sampler2D grain;uniform float phase,wind,storm;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 p=mat2(.92,.39,-.39,.92)*swell;
        vec2 swellA=texture2D(grain,p*.029+phase*vec2(.016,-.011)).rg-.5;
        vec2 swellB=texture2D(grain,p.yx*vec2(.057,.098)+phase*vec2(-.027,.018)+.025*swellA).rg-.5;
        vec2 chop=texture2D(grain,p*vec2(.13,.18)-phase*vec2(.014,.035)+.022*swellB).rg-.5;
        float facet=dot(swellA,vec2(.34,.53))+dot(swellB,vec2(.56,.71))+.45*chop.y;
        float grazing=1.-abs(normalize(vViewPosition)*mat3(viewMatrix)).y;
        float silver=smoothstep(.26,.63,facet+.13*chop.x+.11*swellB.y);
        vec3 jade=mix(vec3(.042,.198,.216),vec3(.15,.443,.433),.47+swellA.x);
        vec3 sky=vec3(.44,.64,.68);
        diffuseColor.rgb=mix(jade,sky,clamp(pow(grazing,4.)*.78+facet*(.52+wind*.18),0.,1.));
        diffuseColor.rgb+=silver*vec3(.81,.93,.82)*(1.-storm*.64);
        diffuseColor.rgb*=1.-storm*.42;`);
      const horizon=sea.material.userData.horizon;
      if(horizon){
        Object.assign(s.uniforms,horizon);
        s.fragmentShader='uniform sampler2D slopes;uniform vec2 texel;\n'+s.fragmentShader.replace('#include <fog_fragment>',`#include <fog_fragment>
          vec2 ripple=vec2(.009*swellB.x,.052*facet+.013*chop.y);
          vec4 rock=texture2D(slopes,gl_FragCoord.xy*texel+ripple*(1.+wind*.38));
          float mirror=smoothstep(.57,1.,grazing)*(.74-.41*storm-.44*silver);
          gl_FragColor.rgb=gl_FragColor.rgb*(1.-min(1.,rock.a*2.)*mirror)+rock.rgb*mirror;`);
      }
    };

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
    const grassPixels=new Uint8Array(256*256*4);
    for(let i=0;i<65536;i++){
      const x=(i%256)*PI/128,z=floor(i/256)*PI/128;
      const n=9*cos(x+sin(z*2))*sin(3*z+x)+5*sin(9*x+2*z)*cos(7*z)+17*(rand()-.5);
      grassPixels.set([139+n,169+n,102+n*.7,255],i*4);
    }
    const grass=new T.DataTexture(grassPixels,256,256);
    grass.wrapS=grass.wrapT=T.RepeatWrapping;
    grass.colorSpace=T.SRGBColorSpace;
    grass.generateMipmaps=true;
    grass.magFilter=T.LinearFilter;
    grass.minFilter=T.LinearMipmapLinearFilter;
    grass.needsUpdate=true;
    const meadow=new T.MeshLambertMaterial({map:grass});
    meadow.onBeforeCompile=s=>{
      s.uniforms.grain={value:grain};
      s.fragmentShader='uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 ground=vMapUv*64.;
        vec3 patchy=texture2D(grain,ground*.009).rgb-.5;
        vec3 tuft=texture2D(grain,ground*vec2(.37,.22)).rgb-.5;
        float dry=smoothstep(.08,.53,patchy.x+.23*patchy.y+.24*tuft.z);
        diffuseColor.rgb*=mix(vec3(.82,.96,.82),vec3(1.36,1.02,.72),dry);
        diffuseColor.rgb*=.96+.19*patchy.y+.34*patchy.z+.14*tuft.y+.55*tuft.z;`);
    };
    mesh(lawn,meadow,'Meadow').receiveShadow=true;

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
      let left,right,along=0;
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
        if(i){
          const batch=tile(x,z),next=along+hypot(x-path[i-1][0],z-path[i-1][1]);
          const uv=batch.uv??=[];
          uv.push(w,along,-w,along,-w,next,-w,next,w,next,w,along);
          quad(batch,left,right,r,l,tint);
          along=next;
        }
        left=l;right=r;
      });
    }
    roads.forEach((path,i)=>{
      const y=.028+.006*i;
      ribbon(path,widths[i],y,0xa59a7b);
      ribbon(path,widths[i]-.46,y+.003,i?0x928e7e:0x797a73);
    });
    // Continue the material and width of each forecourt down to the road.
    // Survey plants in the same frame: metres along the walk and to its side.
    const walks=sites.map(o=>{
      const x=o.x+o.dx,z=o.z+o.dz;
      const [u,v]=ring.reduce((best,p)=>hypot(p[0]-x,p[1]-z)<hypot(best[0]-x,best[1]-z)?p:best);
      const length=hypot(x-u,z-v),dx=(x-u)/length,dz=(z-v)/length;
      const [width,tint,bend,margin]={orange:[2.35,0xbeb6a8,0,62],terraces:[1.1,0xb69a69,1.8,22],
        former:[1.86,0xb6a488,-.57,29],pagoda:[2.1,0xbbae96,0,54]}[o.id];
      function point(d,r=0){
        const t=clamp(d/length);
        const offset=r+bend*sin(PI*t)*sin(2*PI*t);
        return [u+d*dx-offset*dz,v+d*dz+offset*dx];
      }
      const path=Array.from({length:25},(_,i)=>point(length*i/24));
      ribbon(path,width,o.id==='terraces'?.021:.017,tint);
      return {id:o.id,point,width,depth:v-o.z-margin};
    });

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
    // A gently shelving intertidal strip. Its intersection with the moving
    // sea leaves a dark wet margin that widens on the ebb.
    const strands=[];
    outline.forEach(([x,z],i)=>{
      const [u,v]=outline[(i+1)%outline.length],steps=Math.ceil(hypot(u-x,v-z)/1.8);
      for(let j=0;j<steps;j++)strands.push([x+(u-x)*j/steps,z+(v-z)*j/steps]);
    });
    const edge=strands.map(([x,z])=>[x,.018,z]);
    const shallows=strands.map(([x,z])=>{
      const k=1.0065+.0014*sin(x*.58+z*.41)*sin(z*.24-x*.21)+.00064*sin(z*1.9+x*1.5);
      return [x*k,-1.12,z*k];
    });
    const inset=outline.map(([x,z])=>{
      const s=.982+.009*rand();
      return [x*s,.018,z*s];
    });
    outline.forEach(([x,z],i)=>{
      const j=(i+1)%outline.length,[u,v]=outline[j];
      quad(tile(x,z),[x,.018,z],[u,.018,v],inset[j],inset[i],rand()<.5?0xdac898:0xd4c393);
    });
    beaches.clear();
    edge.forEach((p,i)=>{
      const j=(i+1)%edge.length,q=edge[j],batch=tile(p[0],p[2]);
      quad(batch,p,q,shallows[j],shallows[i],0xb39f79);
      slope(p,q,shallows[j],beaches);slope(shallows[j],shallows[i],p,beaches);
    });

    const hills=[[-640,-592,90,129,59],[-499,-661,98,82,63],[-382,-684,142,102,77],
      [-336,-265,189,117,62],[-192,-310,186,132,84],[-110,-170,237,201,103],
      [48,-268,193,199,108],[193,-182,159,151,75],[327,-97,144,132,57],[475,-119,133,76,49],
      [-555,262,128,162,62],[-401,333,182,131,71],[-286,299,145,199,75],[-123,387,202,168,94],
      [67,413,190,175,63],[145,372,135,128,43],[476,339,108,101,48]];
    slopes.clear();ridges.length=0;
    for(const ridge of hills){
      const scale=setback(...ridge);
      if(scale<.12)continue;
      for(let i=2;i<5;i++)ridge[i]*=scale;
      ridges.push(ridge);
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
    // Shallow grass-topped bunds fan out from the farm track. Each fades
    // into grade at the ends and supports feet on the actual triangles.
    const field=walks.find(w=>w.id==='terraces');
    const bankLine=(i,r)=>12+10*i+2.5*sin(r*.17+i*.73)+1.6*cos(.39*r+i);
    for(const side of [-1,1])for(let i=0;i<5;i++){
      let last;
      for(let j=0;j<=70;j++){
        const r=side*(3.3+j),d=bankLine(i,r),h=.18*clamp(min(j,70-j)/4);
        const row=[[-.69,-.03],[-.21,h],[.18,h],[.62,-.03]].map(([q,y])=>{
          const [x,z]=field.point(d+q,r);return [x,y,z];
        });
        if(last)for(let k=0;k<3;k++){
          const a=last[k],b=row[k],c=row[k+1],e=last[k+1];
          quad(tile(a[0],a[2]),a,b,c,e,[0x817241,0x939843,0x657b34][k]);
          slope(a,b,c);slope(c,e,a);
        }
        last=row;
      }
    }
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true});
    material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{grain:{value:grain},phase,tide:{get value(){return sea.position.y}}});
      s.vertexShader='varying vec2 lane;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        lane=uv;`);
      s.fragmentShader='varying vec2 lane;uniform sampler2D grain;uniform float phase,tide;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 world=cameraPosition-vViewPosition*mat3(viewMatrix);
        vec3 grit=texture2D(grain,world.xz*.18).rgb-.5;
        diffuseColor.rgb*=1.+dot(grit,vec3(.16,.13,.38))+.19*(texture2D(grain,world.xz*.019).r-.5);
        if(lane.y>0.){
          float fade=1.-smoothstep(26.,95.,length(vViewPosition));
          if(world.y>.024){
            float track=abs(lane.x);
            float line=1.-smoothstep(.042,.082,abs(track-(world.y<.033?3.58:2.61)));
            line+=step(world.y,.033)*(1.-smoothstep(.045,.078,track))*(1.-smoothstep(2.8,3.,mod(lane.y,8.)));
            diffuseColor.rgb*=.92+.38*grit.b+.14*smoothstep(0.,.56,abs(abs(track-1.85)-.82));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.73,.56),fade*line*(.78+.4*grit.b));
          }else if(world.y>.019){
            diffuseColor.rgb*=.83+.37*grit.r+.15*smoothstep(.84,.95,abs(lane.x));
          }else{
            vec2 joint=abs(fract(vec2(lane.x/.715+.5*mod(floor(lane.y/.48),2.),lane.y/.48))-.5);
            diffuseColor.rgb*=1.-.29*fade*smoothstep(.47,.5,max(joint.x,joint.y));
          }
        }
        if(world.y<.015){
          float run=world.y-tide-.085+.095*grit.g+.108*sin(phase*2.5+world.x*.38+world.z*.21+grit.x);
          diffuseColor.rgb*=.58+.32*smoothstep(.04,.52,run);
          diffuseColor.rgb+=vec3(.65,.75,.71)*(1.-smoothstep(.01,.081,abs(run-.052)))*(.7+.5*grit.b);
        }`);
    };
    const spray=canopy(T,(a,b)=>a+rand()*(b-a));
    const foliage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:spray,alphaTest:.39});
    foliage.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{wind,time});
      s.vertexShader='uniform float wind,time;varying float leaf;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        leaf=step(.01,abs(uv.x-.5));
        float gust=sin(position.z*.19+time*1.7)+.43*sin(position.x*.78+time*3.1);
        transformed.x+=max(leaf,step(.99,uv.y))*gust*.056*wind;
        transformed.z+=leaf*.036*wind*sin(time*2.7+position.x*.67);`);
      s.fragmentShader='varying float leaf;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        vec4 spray=texture2D(map,vMapUv);
        diffuseColor*=mix(vec4(1.),vec4(spray.rgb*(1.05+.53*vMapUv.y),spray.a),leaf);`)
        .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
          normal=mix(normal,mat3(viewMatrix)*normalize(vec3(.12,1.,.15)),leaf);`);
    };
    function bake({xyz,rgb,uv=[]},name,mat=material){
      const geo=new T.BufferGeometry();
      const texels=new Float32Array(xyz.length/3*2);
      texels.set(uv);
      geo.setAttribute('uv',new T.BufferAttribute(texels,2));
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      return mesh(geo,mat,name);
    }
    for(const batch of tiles.values())bake(batch,'Coast tile');
    tiles.clear();

    // Each square has its own seed. Trading a row of squares at the fog edge
    // keeps the memory budget independent of the length of the drive.
    const size=96,groves=[],seeds=new Map();
    const broad=[0x506c47,0x70834b,0x375e49,0x819057,0x597b51,0xab8146];
    function crown(batch,x,z,y,r,h,tint){
      const angle=rand()*PI;
      for(let i=0;i<3;i++){
        const a=angle+i*PI/3,u=r*cos(a),v=r*sin(a),d=.23*sin(a*3);
        quad(batch,[x-u,y-.5*h,z-v],[x+u,y-.5*h,z+v],
          [x+u-d*v,y+.86*h,z+v+d*u],[x-u-d*v,y+.86*h,z-v+d*u],tint);
        batch.uv.push(0,0,1,0,1,1,1,1,0,1,0,0);
      }
    }
    // Survey trunks once so an off-camera walker or a restored save sees
    // exactly the same obstacles as a visitor standing among the trees.
    trunks.length=0;
    for(let a=-9;a<=8;a++)for(let b=-10;b<=9;b++){
      seed=Math.imul(a,73856093)^Math.imul(b,19349663)^74351;
      for(let i=0;i<72;i++){
        const x=(a+rand())*size,z=(b+rand())*size;
        if((abs(x+670)<64&&abs(z)<45)||!inside(x,z)||!inside(x*1.023,z*1.023)||road(x,z,4))continue;
        // Leave the west-facing viewing corridor from the tide staff open.
        if(x< -725&&abs(z-28)<10+(-725-x)*.32)continue;
        if(sites.some(o=>abs(x-o.x)<o.rx&&abs(z-o.z)<o.rz||
          abs(x-o.x-o.dx)<12&&z>o.z&&z<o.z+100))continue;
        const density=sin(x*.026+sin(z*.043))+cos(z*.032+x*.013)+.54*sin(x*.081-z*.058);
        if(density<rand()*1.5-.64&&!road(x,z,15))continue;
        const h=4.5+rand()*7,bamboo=x<-320&&abs(z)<265&&density>1;
        const pine=z< -350||density>1.1,r=bamboo?.078:pine?.21:.28;
        for(let j=0;j<(bamboo?4:1);j++){
          const u=j?x+rand()*3-1.5:x,v=j?z+rand()*3-1.5:z;
          trunks.push([u,v,r]);
          index(seeds,cell(a,b),[u,v,r,h*(.85+.3*rand()),bamboo,pine]);
        }
      }
    }
    // Leave windows through the woodland, especially across the lower
    // paddies. Keep taller growth off the road, paths and existing plantings.
    const grasses=new Map();
    seed=37592;
    for(const {id,point,width,depth} of walks)for(const side of [-1,1]){
      const bamboo=id==='former',pine=id==='pagoda',farm=id==='terraces';
      const limit=farm?92:pine?49:36;
      // From the bend east of the entrance the face lies across this verge.
      const setback=farm||id==='orange'&&side>0?24:9;
      for(let r=setback;r<limit;r+=4+rand()*7){
        const d=9+rand()*(depth-11);
        for(let i=0;i<(bamboo?9:4);i++){
          const [x,z]=point(d+(rand()-.5)*6,side*(r+rand()*5));
          if(road(x,z,4))continue;
          const radius=bamboo?.074:pine?.21:.16,h=(pine?5:bamboo?4:2.9)+rand()*(pine?5:3);
          trunks.push([x,z,radius]);
          index(seeds,cell(floor(x/size),floor(z/size)),[x,z,radius,h,bamboo,pine]);
        }
      }
      for(let i=0;i<depth*7;i++){
        const r=side*(width+.48+rand()**2*limit);
        const d=farm&&abs(r)>3.3&&abs(r)<73?bankLine(i%5,r)+rand()-.5:5.8+rand()*(depth-6);
        const [x,z]=point(d,r);
        // Keep a shortcut straight across the bends in the earthen track.
        if(road(x,z,1.2)||farm&&abs(x-field.point(0)[0])<1.55)continue;
        const h=(farm?.25:.16)+rand()*.38;
        index(grasses,cell(floor(x/size),floor(z/size)),[x,z,h,farm]);
      }
    }
    function plant(a,b){
      const planting=seeds.get(cell(a,b));
      const verge=grasses.get(cell(a,b));
      if(!planting&&!verge)return null;
      seed=Math.imul(a,73856093)^Math.imul(b,19349663)^4133;
      const grove={xyz:[],rgb:[],uv:[]};
      for(const [x,z,r,h,bamboo,pine] of planting||[]){
        const y=elevation(x,z);
        const lean=bamboo?.035:.102,dx=(rand()-.5)*lean*h,dz=(rand()-.5)*lean*h;
        const bark=bamboo?0x738248:0x614837;
        join(grove,section(x,z,y-.35,r,r,5,0),section(x+dx,z+dz,y+h*.84,r*.46,r*.46,5,0),bark);
        const tint=broad[floor(rand()*broad.length)],count=bamboo?3:5;
        const breadth=.8+rand()*.52,base=.31+.18*rand();
        if(!bamboo&&!pine)for(let j=0;j<3;j++){
          const a=j*2.4+h;
          join(grove,section(x+dx*.37,z+dz*.37,y+h*.32,r*.51,r*.51,3,a),
            section(x+dx+cos(a)*h*.19,z+dz+sin(a)*h*.19,y+h*(.57+.09*j),r*.24,r*.24,3,a),bark);
        }
        while(grove.uv.length<grove.xyz.length/3*2)grove.uv.push(.5,.5);
        for(let j=0;j<count;j++){
          const t=j*2.4+h,f=j/(count-1),spread=(1-f)*(pine?.105:.26)*h*breadth;
          const w=bamboo?1.36:h*breadth*(pine?.34-.21*f:.26-.02*f);
          const tone=bamboo?0x78954b:pine?[0x295644,0x396348,0x456c45,0x517756,0x557e56][j]:tint;
          const level=pine?base+(.91-base)*f:.13+base+(.72-base)*f;
          crown(grove,x+dx+cos(t)*spread,z+dz+sin(t)*spread,y+h*level,w,h*(bamboo?.26:pine?.23:.33),tone);
        }
        const thicket=rand()<.48?3:1;
        for(let j=0;j<thicket;j++){
          const a=h+j*2.3,d=rand()*2.6,u=x+d*cos(a),v=z+d*sin(a);
          const height=.46+rand()*.94;
          crown(grove,u,v,elevation(u,v)+height*.31,.72+rand()*.99,height,j?0x6d8542:0x4e693c);
        }
      }
      for(const [x,z,h,farm] of verge||[]){
        const y=elevation(x,z),tone=farm?0x98a444:0x597635;
        if(rand()<.35)crown(grove,x,z,y+.18*h,.43,h*.85,tone);
        for(let i=0;i<16;i++){
          const t=i*2.4+x,u=.23*sin(t),v=.23*cos(t),k=rand(),w=.08+.13*rand();
          const X=x+k*u,Z=z+k*v;
          tri(grove,[X-w*v,y-.08,Z+w*u],[X+w*v,y-.08,Z-w*u],
            [X+u,y+h*(1.2-k*.68),Z+v],i%3?tone:farm?0xc4b958:0x94a74f);
          grove.uv.push(.5,.5,.5,.5,.5,1);
        }
      }
      const tree=bake(grove,'Grove',foliage);tree.castShadow=tree.receiveShadow=true;
      return tree;
    }
    // Only occupied cells need a visibility check. Allow for crowns crossing
    // cell edges, from the beach up to the tallest wooded crest.
    for(let a=-9;a<=8;a++)for(let b=-10;b<=9;b++){
      if(!seeds.has(cell(a,b))&&!grasses.has(cell(a,b)))continue;
      const bounds=new T.Box3(new T.Vector3(a*size-32,-1,b*size-32),
        new T.Vector3((a+1)*size+32,135,(b+1)*size+32));
      groves.push({a,b,bounds,tree:null});
    }
    // Detach out-of-frame cells but keep the most recent buffers for a return
    // pan. Budget by actual vertex count (44 bytes each), not the size of a plot.
    const fringe=new Set();
    let retained=0;
    group.populate=(x,z,far=70,frustum)=>{
      const radius=far+32;
      const left=floor((x-radius)/size),right=floor((x+radius)/size);
      const top=floor((z-radius)/size),bottom=floor((z+radius)/size);
      for(const plot of groves){
        const {a,b,bounds,tree}=plot;
        if(a>=left&&a<=right&&b>=top&&b<=bottom||frustum?.intersectsBox(bounds)){
          if(!tree)plot.tree=plant(a,b);
          else if(fringe.delete(plot)){
            retained-=tree.geometry.attributes.position.count;
            group.add(tree);
          }
        }else if(tree&&tree.parent){
          group.remove(tree);fringe.add(plot);
          retained+=tree.geometry.attributes.position.count;
        }
      }
      for(const plot of fringe){
        if(retained<=150000)break;
        retained-=plot.tree.geometry.attributes.position.count;
        plot.tree.geometry.dispose();plot.tree=null;fringe.delete(plot);
      }
    };
    return group;
  }
  return {outline,roads,sites,ridges,trunks,bounds,land,road,elevation,beach,build,breeze,wind,time,canopy};
})();
