// Coordinates in metres. Looking from the south-east, tide beyond the headland.
function makeCove(T,scene,sun,mountains={value:null},monument){
  const {sin,cos,PI,abs,max,min,hypot,exp,pow,sqrt,floor}=Math,TAU=2*PI,V=T.Vector3,C=T.Color;
  let seed=708953;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),span=(a,b)=>a+rand()*(b-a),pick=a=>a[floor(rand()*a.length)],clamp=a=>min(1,max(0,a));
  const smooth=a=>clamp(a)**2*(3-2*clamp(a)), sq=a=>a*a;
  const xyz=(x,y,z)=>new V(x,y,z),up=xyz(0,1,0);
  const colors=new Map();
  function col(c){if(c.isColor)return c;if(!colors.has(c))colors.set(c,new C(c));return colors.get(c)}
  const tone=(c,l,h)=>col(c).clone().multiplyScalar(span(l,h));
  const yard=new T.Group();scene.add(yard);
  const time={value:0},dark={value:0},lamps=[],parcels=[],solid=[],air=[];
  const studio={x:-5.3,z:-3.2},boxPos={x:-3.92,z:3.06},outer=outerIsles(T);
  function canvas(n,m=n){const v=document.createElement('canvas');v.width=n;v.height=m;return v.getContext('2d')}
  function image(g){const t=new T.CanvasTexture(g.canvas);t.anisotropy=4;t.colorSpace=T.SRGBColorSpace;return t}
  function boulder(){
    const geo=new T.CylinderGeometry(.38,.54,1,8,3),a=geo.attributes.position;
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i),n=.09*cos(14*x+17*z+4*y);
      // Two fractured shelves below a narrower, slanted crown. Both copies
      // of each cap vertex receive the same offset, keeping the rock closed.
      const r=y>.4?.73:y>0?1.07:y>-.4?1.12:.91;
      const h=y>.4?.49:y>0?.342:y>-.4?.039:-.5;
      a.setXYZ(i,x*(r+n)+.11*y,h+.61*n-.085*z,z*(r-n)+.044*sin(x*13.));
    }
    return geo.toNonIndexed();
  }
  const geometries={box:new T.BoxGeometry(),rock:boulder(),ball:new T.IcosahedronGeometry(.5,1),twig:new T.CylinderGeometry(.36,.54,1,8),pole:new T.CylinderGeometry(.5,.5,1,12),peak:new T.ConeGeometry(.5,1,9)};
  const arch=new T.CylinderGeometry(.5,.5,1,16,1,true,-PI/2,PI);arch.rotateX(-PI/2);geometries.arch=arch;
  geometries.rock.computeVertexNormals();
  const canopyMat=new T.MeshLambertMaterial({side:T.DoubleSide});
  const paint=new T.MeshLambertMaterial(),flat=new T.MeshBasicMaterial(),shine=new T.MeshBasicMaterial(),batches=new Map(),temp=new T.Object3D();
  // 石、木、纸 all share one multiplier: at world scale a neutral tooth keeps
  // instanced boxes from reading as coloured plastic, and it fades out before
  // it can shimmer. Instances are folded in so the grain does not stretch with
  // the box size.
  const tooth=(m,strength,near0,near1)=>{
    m.onBeforeCompile=s=>{
      s.vertexShader=s.vertexShader
        .replace('#include <common>','#include <common>\nvarying vec2 vTooth;varying float vToothNear;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vec4 twp=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          twp=instanceMatrix*twp;
          #endif
          vec3 tw=(modelMatrix*twp).xyz;
          vTooth=tw.xz+tw.y*vec2(.63,-.81);vToothNear=1.-smoothstep(${near0.toFixed(1)},${near1.toFixed(1)},distance(tw,cameraPosition));`);
      s.fragmentShader=s.fragmentShader
        .replace('#include <common>',`#include <common>
          varying vec2 vTooth;varying float vToothNear;
          float th(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
          float tn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
            return mix(mix(th(i),th(i+vec2(1.,0.)),f.x),mix(th(i+vec2(0.,1.)),th(i+vec2(1.,1.)),f.x),f.y);}`)
        .replace('#include <map_fragment>',`#include <map_fragment>
          {
            float g=tn(vTooth*23.)*.5+tn(vTooth*61.)*.32+tn(vTooth*151.)*.18;
            float m=tn(vTooth*2.3);
            diffuseColor.rgb*=1.+(g-.5)*${strength}*vToothNear+(m-.5)*.14*vToothNear;
          }`);
    };
    m.customProgramCacheKey=()=>'tooth'+strength+near0+near1;
    return m;
  };
  tooth(paint,.46,4.6,22);
  // 太湖石 is chosen for its wrinkled, pitted surface; a flat green lump is the
  // one thing a scholar rock must never look like. The map multiplies the
  // per-instance stone colour, so the existing palette holds while veins, pits
  // and lichen give the mass tooth. Values come from an integer hash, not
  // rand(), so the seeded layout stream stays untouched.
  const strata=(()=>{
    const hy=i=>{let n=(i|0)^0x9e3779b9;n=Math.imul(n^(n>>>16),2246822507);n=Math.imul(n^(n>>>13),3266489909);return ((n^(n>>>16))>>>0)/4294967296};
    const g=canvas(256),S=256;
    g.fillStyle='#f2f1ea';g.fillRect(0,0,S,S);
    for(let i=0;i<30;i++){
      const x=hy(i*5)*S,y=hy(i*5+1)*S,r=16+54*hy(i*5+2),v=134+Math.floor(hy(i*5+3)*30);
      const rg=g.createRadialGradient(x,y,0,x,y,r);
      rg.addColorStop(0,`rgba(${v},${v+4},${v-2},${.05+.11*hy(i*5+4)})`);rg.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=rg;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
    // 皴: the dragged wrinkle lines that make the rock read as weathered lime.
    for(let i=0;i<74;i++){
      const x=hy(i*7+211)*S,y=hy(i*7+212)*S,len=12+62*hy(i*7+213),tilt=(hy(i*7+214)-.5)*.9;
      g.strokeStyle=`rgba(${hy(i*7+215)<.68?'82,94,86':'58,70,64'},${.1+.24*hy(i*7+216)})`;
      g.lineWidth=.6+1.9*hy(i*7+217);
      g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+len*.5,y+tilt*10+(hy(i*7+218)-.5)*9,x+len,y+tilt*len*.45);
      g.stroke();
    }
    // Broad hollows and pale planes: the big tonal breaks that survive
    // minification when the fine 皴 lines have already gone to mip level.
    for(let i=0;i<26;i++){
      const x=hy(i*4+1901)*S,y=hy(i*4+1902)*S,r=20+62*hy(i*4+1903),v=52+Math.floor(hy(i*4+1904)*34);
      const rg=g.createRadialGradient(x,y,0,x,y,r);
      rg.addColorStop(0,`rgba(${v},${v+8},${v+2},${.10+.20*hy(i*4+1905)})`);rg.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=rg;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
    for(let i=0;i<14;i++){
      const x=hy(i*4+2001)*S,y=hy(i*4+2002)*S,r=16+44*hy(i*4+2003);
      const rg=g.createRadialGradient(x,y,0,x,y,r);
      rg.addColorStop(0,`rgba(214,220,202,${.10+.16*hy(i*4+2004)})`);rg.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=rg;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
    // Vertical erosion channels: the deep grooves rain cuts down the face.
    for(let i=0;i<30;i++){
      const x=hy(i*6+1501)*S,y=hy(i*6+1502)*S*.35,len=54+150*hy(i*6+1503),drift=(hy(i*6+1504)-.5)*24;
      g.strokeStyle=`rgba(44,56,50,${.1+.2*hy(i*6+1505)})`;
      g.lineWidth=1+2.5*hy(i*6+1506);
      g.beginPath();g.moveTo(x,y);
      g.bezierCurveTo(x+drift*.4,y+len*.3,x+drift,y+len*.7,x+drift*.7,y+len);
      g.stroke();
    }
    // Bedding ledges: short horizontal breaks between limestone courses.
    for(let i=0;i<20;i++){
      const x=hy(i*6+1701)*S,y=hy(i*6+1702)*S,len=38+110*hy(i*6+1703);
      g.strokeStyle=`rgba(56,67,59,${.08+.15*hy(i*6+1704)})`;
      g.lineWidth=.7+1.3*hy(i*6+1705);
      g.beginPath();g.moveTo(x,y);g.lineTo(x+len,y+(hy(i*6+1706)-.5)*4);g.stroke();
    }
    // Pits and throats: the small dark mouths the surface is full of.
    for(let i=0;i<330;i++){
      const x=hy(i*4+71)*S,y=hy(i*4+72)*S,r=.5+2.3*hy(i*4+73);
      g.fillStyle=`rgba(40,50,43,${.05+.22*hy(i*4+74)})`;
      g.beginPath();g.ellipse(x,y,r,r*.7,hy(i*4+75)*3.14,0,Math.PI*2);g.fill();
    }
    // Pale mineral flecks and a little lichen.
    for(let i=0;i<46;i++){
      const x=hy(i*3+901)*S,y=hy(i*3+902)*S,r=2.5+9*hy(i*3+903);
      g.fillStyle=`rgba(${hy(i*3+904)<.55?'158,168,142':'132,146,132'},${.04+.11*hy(i*3+905)})`;
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
    const t=image(g);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(1,1);t.anisotropy=8;return t;
  })();
  const stoneMat=new T.MeshStandardMaterial({map:strata,bumpMap:strata,bumpScale:.044,roughness:.84});
  stoneMat.onBeforeCompile=s=>{
    s.uniforms.mineral={value:mineral};
    s.vertexShader='varying vec3 crag;varying float shelf;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 cragP=transformed;
      #ifdef USE_INSTANCING
        cragP=(instanceMatrix*vec4(cragP,1.)).xyz;
        shelf=(instanceMatrix*vec4(normal,0.)).y;
      #else
        shelf=normal.y;
      #endif
      crag=(modelMatrix*vec4(cragP,1.)).xyz;`);
    s.fragmentShader='uniform sampler2D mineral;varying vec3 crag;varying float shelf;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec2 bed=crag.xz+crag.y*vec2(.72,-.83);
        vec2 silt=texture2D(mineral,bed*.37).rg-.5;
        vec2 quartz=texture2D(mineral,bed*1.73).rg-.5;
        float splash=crag.y+.18*silt.x+.072*quartz.y;
        float wet=1.-smoothstep(-.83,-.47,splash);
        float crack=1.-smoothstep(.01,.042,abs(silt.x+.11*quartz.y+.17*silt.y));
        diffuseColor.rgb*=1.26+silt.x*.77+silt.y*.52+quartz.y*.7+quartz.x*.52-.3*crack;
        #ifdef BANK
          float tuft=smoothstep(-.14,.17,silt.x+.53*silt.y+.72*quartz.x+.43*quartz.y);
          float grown=smoothstep(-.65,-.05,splash+tuft*.28)*smoothstep(.02,.69,shelf+tuft*.25);
          vec3 algae=mix(vec3(.037,.088,.043),vec3(.246,.294,.081),tuft)*(1.+quartz.y*1.38);
          diffuseColor.rgb=mix(diffuseColor.rgb,algae,grown*tuft);
        #endif
        diffuseColor.rgb*=1.-wet*.36;
        diffuseColor.rgb+=vec3(.036,.056,.043)*(1.-smoothstep(.004,.043,abs(splash+.708)));`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(.77-.51*wet+.27*silt.x+.32*quartz.y,.19,.92);`);
  };
  const bankMat=stoneMat.clone();bankMat.defines={...stoneMat.defines,BANK:1};bankMat.onBeforeCompile=stoneMat.onBeforeCompile;
  bankMat.userData.cutaway=true;
  const river=riverMirror(T,col,dark),wake={value:new T.Vector4(0,0,0,0)};
  const put=(shape,x,y,z,w,h,d,c,ry=0,rx=0,rz=0,m=paint)=>{
    if(shape==='rock'&&y<0)m=bankMat;
    if(shape==='rock'&&y<-.55&&y+h*.5>-.81&&w>.48)river.stone(x,y,z,w,h,d);
    const key=shape+m.id;
    if(!batches.has(key))batches.set(key,{geom:geometries[shape],m,instances:[]});
    temp.position.set(x,y,z);temp.scale.set(w,h,d);
    if(ry.isQuaternion)temp.quaternion.copy(ry);else temp.rotation.set(rx,ry,rz,'YXZ');
    temp.updateMatrix();batches.get(key).instances.push([temp.matrix.clone(),col(c)]);
  };
  const box=(...a)=>put('box',...a),pole=(...a)=>put('pole',...a),ball=(...a)=>put('ball',...a),rock=(...a)=>put('rock',...a);
  function beam(a,b,w,c,shape='twig',m=paint,depth=w){
    const v=b.clone().sub(a),h=v.length(),p=a.clone().lerp(b,.5);
    put(shape,p.x,p.y,p.z,w,h,depth,c,new T.Quaternion().setFromUnitVectors(up,v.normalize()),0,0,m);
  }
  // Three r160 keys vertex arrays by geometry and program. Give each
  // instance stream its own layout, sharing the immutable vertex/index data.
  function instanceLayout(source){
    const layout=new T.BufferGeometry();
    layout.setIndex(source.index);
    for(const name in source.attributes)layout.setAttribute(name,source.attributes[name]);
    for(const group of source.groups)layout.addGroup(group.start,group.count,group.materialIndex);
    layout.setDrawRange(source.drawRange.start,source.drawRange.count);
    layout.boundingSphere=source.boundingSphere;layout.boundingBox=source.boundingBox;
    return layout;
  }
  function batch(geom,m,instances){
    const mesh=new T.InstancedMesh(geom,m,instances.length);
    instances.forEach(([mx,c],i)=>{mesh.setMatrixAt(i,mx);mesh.setColorAt(i,c)});
    mesh.receiveShadow=m===paint||m===stoneMat||m===bankMat||m===gallery;mesh.castShadow=m===paint||m===gallery;yard.add(mesh);return mesh;
  }
  const signs=[];
  function sign(x,y,z,w,h,angle,text,bg,ink,emission=.1){
    const g=canvas(640,Math.round(640*h/w)),H=g.canvas.height;
    g.fillStyle=bg;g.fillRect(0,0,640,H);g.strokeStyle=ink;g.lineWidth=4;g.strokeRect(12,12,616,H-24);
    g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font=`bold ${H*.64}px KaiTi, STKaiti, serif`;g.fillText(text,306,H*.53,520);
    g.fillStyle='#b4412b';g.fillRect(583,H*.51,26,32);g.fillStyle='#f9e8c2';g.font='23px KaiTi, serif';g.fillText('鱼',596,H*.51+17);
    const map=image(g),s=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:emission}));
    s.position.set(x,y,z);s.rotation.y=angle;yard.add(s);signs.push(s);
  }
  // The inked ground is baked once. The same distance fields grow the verges,
  // make the paths, and tell the car whether it is on grass, timber, or sand.
  const front=x=>4.05-2.95*smooth((x+1)/9)+1.85*sin(.32*x+.55)*smooth((-x+1)/6);
  const main=x=>12.2+1.2*cos(.39*x)-1.4*sin(.55*x);
  const bank=z=>8.05+.85*sin(z*.6)+.93*sin(z*.32-.5);
  const far=z=>17.05+.8*sin(z*.51+1.7)-.55*cos(z*.78);
  const channel=(x,z)=>max(-25.1-x+.6*sin(z*.72),z-21+.77*sin(x*.67),x-31+.55*sin(z*.96),min(max(x-bank(z),-main(x)-z),max(far(z)-x,-10-z+sin(.47*x),z-14+cos(.47*x))));
  const onBridge=(x,z)=>x>6.5&&x<18.8&&abs(z-1.1)<2.16;
  const shoreHeight=d=>-2.4*smooth((d+.48)/.82)-.2*smooth((d+.95)/.82);
  function groundHeight(x,z){
    if(onBridge(x,z)||outer.deck(x,z)<2.78)return 0;
    // The meshes overlap at landings. Stop at the waterline in the shallow
    // strip where a walker is about to switch to the swimming rig.
    return max(-.81,shoreHeight(channel(x,z)),outer.groundHeight(x,z));
  }
  const lane=z=>1.4+.26*z+1.25*sin(z*.43-1.1);
  function path(x,z){
    const apron=(hypot((x+.65)*.72,z-3)-3.32),yard=hypot((x+4.3)*.7,z+.6)-2.33;
    return min(apron,yard,abs(z-front(x))-1.74-.22*cos(x*.68),abs(x-lane(z))-1.87,abs(z-1.1-3*sin(.32*(x-18))*smooth((x-18)/3))-1.8+max(0,16-x),
      max(abs(x-24)-2.32,3-z),max(abs(x-2.8)-2.3,10-z),max(abs(z-3.4)-2.37,x+16),max(abs(z-5.1)-1.66,abs(x+4)-3));
  }
  function allowed(x,z){return channel(x,z)<-1.12||onBridge(x,z)&&abs(z-1.1)<1.33||outer.deck(x,z)<1.79||outer.land(x,z)}
  // Keep the neutral strip between walkable land and swimming water.
  function surface(x,z){
    const d=channel(x,z),bridge=onBridge(x,z);
    if(d< -1.12||bridge&&abs(z-1.1)<1.33)return 1;
    const gap=outer.deck(x,z);
    if(gap<1.79||outer.land(x,z))return 1;
    return d>.1&&!bridge&&gap>2.78?-1:0;
  }
  const size=2048,L=64,ppm=size/L,ground=canvas(size),raster=ground.createImageData(size,size),data=raster.data;
  // A canvas premultiplies RGB by alpha. Zero-alpha grass used to lose all
  // its colour, and painting a shadow on it would turn the shadow into paving.
  const paving=new Uint8Array(size*size);
  // A separate hash keeps the grain and masonry out of the planting RNG.
  const grid=(i,j)=>{let n=(i|0)*374761393+(j|0)*668265263;n=(n^(n>>>13))*1274126177;return ((n^(n>>>16))>>>0)/4294967296};
  let k=0;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/ppm-28,z=j/ppm-32;
    const patches=sin(x*3.25+cos(2.8*z))*sin(z*2.5+x*1.6)+.5*sin(z*8.3+x*6)+.56*cos(z*4.1-x*8.05);
    const b=path(x,z)+.14*patches+.085*sin(13.1*x+19.1*z)+.1*rand();
    const w=smooth((b+.3)/.88),n=sin(x*.46+cos(z*.29))*cos(z*.61+x*.28)*.45+.55,grain=patches*3.2+span(-5,5);
    const edge=exp(-sq((b-.06)*1.4));
    const pave=1-w;
    data[k++]=164+grain-13*edge+w*(-102+43*n);
    data[k++]=172+grain-11*edge+w*(-74+38*n);
    data[k++]=170+grain-9*edge+w*(-92+12*n);
    data[k++]=255;paving[j*size+i]=255*pave;
  }
  ground.putImageData(raster,0,0);ground.setTransform(ppm,0,0,ppm,28*ppm,32*ppm);
  function shade(x,z,w,h,a=.54){
    ground.save();ground.translate(x,z);ground.scale(w,h);
    const g=ground.createRadialGradient(0,0,.02,0,0,1);g.addColorStop(0,`rgba(20,28,30,${a})`);g.addColorStop(.52,`rgba(40,52,46,${a*.54})`);g.addColorStop(1,'rgba(36,44,40,0)');
    ground.fillStyle=g;ground.fillRect(-1,-1,2,2);ground.restore();
  }
  for(let i=0;i<4900;i++){
    const x=span(-23,32),z=span(-17,21),w=span(.04,.24);
    if(path(x,z)>0)continue;
    ground.save();ground.translate(x,z);ground.rotate(span(-.3,.3));
    ground.fillStyle=pick(['#c8c9bd66','#a7a89c29','#dedfd531','#c5c6ba44']);ground.fillRect(-w,-w*.25,w*1.55,w*.48);ground.restore();
  }
  for(let row=-24;row<24;row++)for(let j=-31;j<29;j++){
    const x=(j+(row%2)*.5)*.84,z=row*.455;
    if(path(x,z)>-.16||rand()>.23+max(0,1-hypot(x+4,z)*.18))continue;
    ground.fillStyle=pick(['#d5d6cc40','#b6b7ab4c','#c6c7bb3f','#8d8e8240']);ground.fillRect(x-.39,z-.206,.78,.399);
  }
  shade(studio.x,studio.z,6.8,5.2,.98);shade(studio.x,studio.z,5.37,4.14,.93);
  for(let i=-4;i<=3;i++)shade(studio.x+i,studio.z+2.33,1.8,1.48,.73);
  // One seamless relief field for the whole archipelago. RG hold long mineral
  // stains and finer stone chips. BA store slopes so mipmaps filter out relief
  // that becomes smaller than a pixel when looking down the road.
  const mineral=(()=>{
    const n=512,data=new Uint8Array(n*n*4),coarse=new Float32Array(n*n),fine=new Float32Array(n*n);
    for(let octave=0;octave<8;octave++){
      const m=4<<octave,out=octave<4?coarse:fine,weight=[.42,.27,.19,.12][octave%4];
      const noise=Float32Array.from({length:m*m},(_,i)=>grid(i+177,octave+314));
      for(let j=0;j<n;j++){
        const y=j*m/n,a=floor(y)*m,b=((floor(y)+1)%m)*m,v=smooth(y%1);
        for(let i=0;i<n;i++){
          const x=i*m/n,l=floor(x),r=(l+1)%m,u=smooth(x%1);
          out[j*n+i]+=weight*((1-v)*((1-u)*noise[a+l]+u*noise[a+r])+v*((1-u)*noise[b+l]+u*noise[b+r]));
        }
      }
    }
    const relief=(i,j)=>fine[(j&511)*n+(i&511)];
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const q=j*n+i;data[q*4]=255*coarse[q];data[q*4+1]=255*fine[q];
      data[q*4+2]=255*clamp(.5+1.22*(relief(i-1,j)-relief(i+1,j)));
      data[q*4+3]=255*clamp(.5+1.22*(relief(i,j-1)-relief(i,j+1)));
    }
    const t=new T.DataTexture(data,n,n);t.generateMipmaps=true;t.wrapS=t.wrapT=T.RepeatWrapping;
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=4;t.needsUpdate=true;return t;
  })();
  const gallery=galleryFinish(T,mineral),pavingTextures=[];
  function flagstones(ctx,mask,site){
    const texture=image(ctx),n=texture.image.width;
    texture.anisotropy=8;
    const courses=new T.DataTexture(mask,n,n,T.RedFormat);
    courses.flipY=true;courses.minFilter=courses.magFilter=T.LinearFilter;courses.needsUpdate=true;
    const material=new T.MeshStandardMaterial({map:texture,roughness:.83});
    const seal=site?.north?courtSeal(T,canvas,site.id):null;
    if(site){pavingTextures.push(texture,courses);if(seal)pavingTextures.push(seal)}
    const hub=seal?new T.Vector2(site.x,site.house+8):new T.Vector2(500,500);
    material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{courses:{value:courses},mineral:{value:mineral},hub:{value:hub},seal:{value:seal},wetMirror:river.texture});
      stoneGrain(s);
    };
    return material;
  }
  // Bend courses through two smooth coordinate fields; the block boundaries
  // remain watertight even as height, width and offsets change from row to row.
  function stoneGrain(s){
    s.vertexShader=s.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec2 vGrain;varying float vGrainNear;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 gp=(modelMatrix*vec4(transformed,1.)).xyz;
        vGrain=gp.xz;vGrainNear=1.-smoothstep(13.,38.,distance(gp,cameraPosition));`);
    s.fragmentShader=s.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec2 vGrain;varying float vGrainNear;uniform sampler2D courses,mineral,seal,wetMirror;uniform vec2 hub;
        uniform mat4 projectionMatrix;
        float quarry(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}`)
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec2 slope=vec2(0.);float polish=0.,film=0.;
        {
          vec4 pores=texture2D(mineral,vGrain*.48);
          vec4 wash=texture2D(mineral,mat2(.091,.072,-.072,.091)*vGrain);
          float dust=pores.g-.5,grain=pores.r-.5,stain=wash.r-.5;
          float footprint=max(length(dFdx(vGrain)),length(dFdy(vGrain)));
          float nearStone=1.-smoothstep(.018,.135,footprint);
          float mp=texture2D(courses,vMapUv).r;
          diffuseColor.rgb*=1.+stain*.52+grain*.44+dust*.68;
          vec2 offset=vGrain-hub;float radius=length(offset);
          vec3 relief=texture2D(seal,.5+offset*vec2(1.,-1.)/7.).rgb;
          float inlay=1.-smoothstep(3.45,3.49+footprint,radius);
          if(mp>.01){
            vec2 p=vGrain+.024*vec2(grain,wash.g-.5);
            float course=p.y/.626+.138*sin(p.y*2.56)+.083*sin(p.y*4.29);
            float row=floor(course),unit=.91+.60*quarry(vec2(row,29.));
            float run=p.x/unit+quarry(vec2(24.,row))+.119*sin(p.x*2.14+row);
            vec2 id=vec2(floor(run),row),uv=fract(vec2(run,course))-.5;
            vec2 edge=(.5-abs(uv))*vec2(unit,.626);
            float hue=quarry(id),worn=quarry(id+8.47);
            float nick=max(0.,.052+.032*worn-edge.x-edge.y)*.52;
            float d=min(edge.x,edge.y)-nick+(.016+.022*worn)*dust+.017*(wash.g-.5);
            float k=mp*(1.-inlay),aa=clamp(footprint*.48,.002,.06);
            float joint=(1.-smoothstep(.004-aa,.012+aa,d))*nearStone;
            float lip=(1.-joint)*(1.-smoothstep(.011,.034+aa,d))*nearStone;
            float damp=smoothstep(.02,.29,stain+.38*grain+.14*dust);
            float moss=smoothstep(.03,.27,grain+.42*stain+.66*dust)*(joint+lip*.63);
            float vein=1.-smoothstep(.003,.025+aa,abs(grain+.32*stain+.14*dust-.12));
            vec3 block=vec3(.80+.32*hue)+vec3(.22,.04,-.15)*(worn-.5);
            block*=1.-.22*damp-.61*joint+.077*vein;
            block=mix(block,vec3(.24,.35,.13),moss*.83);
            diffuseColor.rgb*=mix(vec3(1.),block,k);
            diffuseColor.rgb=mix(diffuseColor.rgb,relief*(.94+.44*grain+.16*stain+.61*dust),inlay);
            vec2 dir=edge.x<edge.y?vec2(sign(uv.x),0.):vec2(0.,sign(uv.y));
            slope=k*dir*lip*.43+mp*vGrainNear*((pores.ba-.5)*.37+(wash.ba-.5)*.22);
            polish=k*clamp(.08+.29*worn+.46*damp-.26*joint,0.,.81)+inlay*(.36+.39*relief.g);
            float lane=1.-smoothstep(11.,17.,length((vGrain-vec2(-32.,3.))*vec2(.63,1.)));
            film=k*lane*(1.-joint)*smoothstep(-.13,.13,stain+.56*grain+.13*dust);
            diffuseColor.rgb*=1.-.46*film;
            polish=mix(polish,.94,film);
          }
        }`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor-=.63*polish;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));`)
      .replace('#include <opaque_fragment>',`
        if(film>.01){
          // Reproject the river's proxy geometry onto the higher paving.
          vec4 hit=projectionMatrix*viewMatrix*vec4(vGrain.x,-1.7,vGrain.y,1.);
          vec2 ref=.5+.5*hit.xy/max(.01,hit.w)+.055*slope;
          vec4 mirror=texture2D(wetMirror,ref);
          vec3 sky=fogColor*vec3(.67,.78,.89);
          outgoingLight=mix(outgoingLight,mirror.rgb+sky*(1.-mirror.a),film*.48);
        }
        #include <opaque_fragment>`);
  }
  const g=new T.PlaneGeometry(L,L,230,230);g.rotateX(-PI/2);g.translate(4,0,0);
  const positions=g.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),z=positions.getZ(i),d=channel(x,z);
    positions.setY(i,shoreHeight(d));
  }
  g.computeVertexNormals();const land=new T.Mesh(g,flagstones(ground,paving));land.receiveShadow=true;yard.add(land);
  const shore=[0x46555c,0x52646a,0x3c4a52,0x5a6a6d,0x445259];
  function edge(x,z){
    const w=span(.76,1.77),top=span(-.25,.27)-(x>6&&x<19&&abs(z-1.1)<3||outer.deck(x,z)<3.5?.53:0),a=rand()*.7;
    const q=grid(x*93,z*43),lean=.19*(q-.5),c=pick(shore);
    rock(x,top-.89,z,w,1.76,w*1.14,c,a,lean,-lean,stoneMat);
    rock(x+.14,top-.65,z-.065,w*1.22,.28+q*.22,w*1.28,0x364850,a,lean,lean,stoneMat);
    rock(x-.045,top-.23,z+.067,w*1.053,.325,w*1.05,c,a+.16,lean*.9,-lean,stoneMat);
    if(top>-.12&&rand()<.64){
      // Preserve the planted layout while replacing the old flat moss cap.
      rand();
    }
    if(rand()<.4)rock(x+span(-1.1,1.1),-1,z-span(0,1.5),w*.76,span(.36,.7),w*.79,pick(shore),rand());
  }
  for(let z=-14;z<21;z+=.53){if(z>-main(bank(z)))edge(bank(z),z);if(z>-10&&z<14)edge(far(z),z)}
  for(let x=-25;x<8.4;x+=.52){edge(x,-main(x));edge(x,21-.77*sin(x*.67))}
  for(let x=17;x<31;x+=.62){edge(x,-10+sin(.47*x));edge(x,14-cos(.47*x))}
  for(let z=-12;z<21;z+=.53){edge(-25.1+.6*sin(z*.72),z);if(z>-10&&z<14)edge(31-.55*sin(z*.96),z)}
  // Ink-green depths and long, broken bands of light beneath the sun or moon.
  const horizon={value:26};
  const sea=new T.Mesh(new T.PlaneGeometry(630,630),new T.ShaderMaterial({uniforms:{time,dark,horizon,sun,haze:{value:scene.fog.color},wake,reflection:river.texture,mountains,swells:{value:mineral}},vertexShader:`varying vec3 p;varying vec4 clipPos;
    void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);clipPos=gl_Position;}`,
    fragmentShader:`varying vec3 p;varying vec4 clipPos;uniform float dark,time,horizon;uniform vec3 haze,sun;uniform sampler2D reflection,mountains,swells;uniform vec4 wake;uniform mat4 projectionMatrix;
    float hash(vec2 n){vec3 q=fract(n.xyx*vec3(.1031,.0973,.1030));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 p){vec2 f=fract(p),u=f*f*(3.-2.*f),v=floor(p);return mix(mix(hash(v),hash(v+vec2(1,0)),u.x),mix(hash(v+vec2(0,1)),hash(v+1.),u.x),u.y);}
    void main(){float x=p.x,z=p.z,t=time*.4;
      float d=min(max(x-(8.05+.85*sin(z*.6)+.93*sin(z*.32-.5)),-12.2-1.2*cos(.39*x)+1.4*sin(.55*x)-z),max(17.05+.8*sin(z*.51+1.7)-.55*cos(z*.78)-x,max(-10.-z+sin(.47*x),z-14.+cos(.47*x))));
      d=max(d,max(max(-25.1-x+.6*sin(z*.72),z-21.+.77*sin(x*.67)),x-31.+.55*sin(z*.96)));
      float rim=1.e3;
      ${outer.islands.map(o=>`rim=min(rim,length((p.xz-vec2(${o.x}.,${o.z}.))/vec2(${o.w}.,${o.h}.)));`).join('\n')}
      d=min(d,(rim-1.)*17.+.58*sin(x*.56+z*.23)+.44*cos(z*.69-x*.14));
      float shore=d+noise(p.xz*2.+t*.24)*.46;
      vec2 q=vec2(x*.92-z*.38,z*.92+x*.38);
      float f=noise(q*vec2(1.4,11.)+vec2(.18*t,t))+noise(q*vec2(.72,5.)-vec2(.14*t,t*.81))*.53;
      float a=noise(p.xz*.57+t*.025)+.09*sin(q.y*2.+t);
      vec3 deep=mix(vec3(.016,.112,.113),vec3(.008,.025,.041),dark),light=mix(vec3(.135,.415,.315),vec3(.038,.083,.110),dark);
      vec3 c=mix(deep,light,.06+.24*a+.10*f+.34*exp(-.42*max(0.,d)));
      vec3 ray=normalize(p-cameraPosition);
      // Two wind directions shear the long reflected streaks. Filtered slopes
      // flatten in the distance, so highlights don't sparkle behind the hills.
      vec4 flow=texture2D(swells,q*vec2(.045,.123)+vec2(.008,-.034)*t);
      vec4 crossFlow=texture2D(swells,p.xz*vec2(.085,.19)-vec2(.016,-.04)*t);
      vec2 chop=(flow.ba-.5)*.73+(crossFlow.ba-.5)*.49;
      vec3 n=normalize(vec3(chop.x*.25,1.,chop.y*.51+.076*(f-.75)));
      vec3 reflected=reflect(ray,n);
      float fresnel=pow(1.-clamp(dot(-ray,n),0.,1.),4.);
      c=mix(c,haze,(.094+.38*fresnel)*(.76+.24*f));
      float u=atan(ray.x,ray.z)/6.2831853+dot(cameraPosition.xz,vec2(ray.z,-ray.x))*.159155/730.;
      vec2 ridgeUV=vec2(u+chop.x*.011,(-ray.y+.033+chop.y*.22)*3.28);
      vec4 peaks=textureLod(mountains,ridgeUV,1.6);
      c=mix(c,peaks.rgb*(1.-.81*dark),.48*peaks.a*step(ridgeUV.y,1.)*fresnel);
      float glint=sin(q.y*24.+q.x*.47+f*2.-t)*.5+.5;
      c+=vec3(.21,.30,.26)*smoothstep(.83,1.,glint)*smoothstep(.94,1.41,f)*(1.-dark*.81);
      c*=1.-.29*exp(-abs(x-10.8)*.78-abs(z+6.2)*.7)*(.6+f*.48);
      float strip=length(normalize(ray.xz)-sun.xz);
      vec3 foil=mix(vec3(1.,.49,.123),vec3(.39,.66,.96),dark);
      float spark=pow(max(0.,dot(reflected,sun)),480.);
      float gleam=exp(-strip*18.)*smoothstep(.53,1.07,f+chop.y)*(.24+3.4*fresnel);
      c+=foil*gleam*(1.-.68*dark)+mix(foil,vec3(1.,.81,.47),.58)*spark*5.6*(1.-.89*dark);
      // Break up the reflected shapes in the same wind field as the highlights.
      vec2 uv=.5+.5*clipPos.xy/clipPos.w;
      vec2 ripple=vec2(.006*(f-.76),.016*(f-.76)+.003*(glint-.5))+chop*vec2(.017,.043);
      ripple.x*=projectionMatrix[0][0]/projectionMatrix[1][1];
      vec2 ref=uv+ripple*(.65+.6*a);
      vec4 image=texture2D(reflection,ref)*.64+.18*(texture2D(reflection,ref+vec2(0.,.004))+texture2D(reflection,ref-vec2(0.,.004)));
      float amount=(.78+.15*fresnel+.26*ray.y)*(1.-.15*glint);
      c=c*(1.-amount*image.a)+image.rgb*amount;
      c+=vec3(.42,.49,.47)*(.27*step(1.28,f)+.051*step(1.09,f))*(.5+.48*a)*(1.-.51*dark);
      float wave=shore-1.12+.13*sin(3.*q.x+t*2.)+.15*(a-.5)+chop.x*.25;
      float lace=(1.-smoothstep(.018,.087,abs(wave)))*smoothstep(.21,1.01,f);
      lace+=.52*(1.-smoothstep(.01,.14,abs(wave-.25-.17*f)))*smoothstep(.6,1.23,f);
      c=mix(c,haze,.57*lace);
      c*=1.-.56*smoothstep(-.8,.35,3.2-abs(z-1.24))*step(6.,x)*step(x,19.);
      c+=vec3(1.,.46,.096)*dark*exp(-.42*abs(z+13.4))*exp(-1.7*abs(x-7.42-(f-.6)*1.52))*smoothstep(.43,1.,f);
      if(wake.w>0.){
        vec2 dir=vec2(sin(wake.z),cos(wake.z)),delta=p.xz-wake.xy;
        float trail=dot(dir,delta)+1.06,across=abs(dot(vec2(dir.y,-dir.x),delta));
        float edge=across-.58-.30*trail-.17*(f-.74);
        float travel=smoothstep(0.,1.24,trail)*(1.-smoothstep(1.7,8.7,trail));
        float crest=exp(-11.*abs(edge))+.34*exp(-8.*abs(edge+.54));
        float foam=crest+.34*max(0.,-edge)*smoothstep(.72,1.38,f);
        c+=vec3(.62,.88,.86)*foam*travel*wake.w*(.42+.64*f)*(1.-.67*dark);
      }
      float remote=smoothstep(horizon+7.,horizon+48.,clipPos.w);
      float shoal=texture2D(swells,p.xz*.019+vec2(t*.002,0.)).r;
      c=mix(c,haze,remote*(.15+.29*shoal));
      // The panorama is composed after opaque geometry through destination
      // alpha. Fade only beyond its depth plane to avoid a clear-colour seam.
      gl_FragColor=vec4(c,1.-smoothstep(horizon+36.,horizon+49.8,clipPos.w));
      #include <colorspace_fragment>
    }`}));sea.rotation.x=-PI/2;sea.position.y=-.85;yard.add(sea);

  const ink=0x22282b,wood=0x6f4b33,honey=0xb6976f,brass=0xd8a34f,ivory=0xf0e8d4,red=0xb03a2c,teal=0x3e7563;
  function lightAt(x,y,z,range,power,c=0xff9247){
    const l=new T.PointLight(c,1,range,1.8);l.position.set(x,y,z);scene.add(l);lamps.push([l,power]);
  }
  function lantern(x,y,z,s=1){
    pole(x,y+.12*s,z,.51*s,.2*s,.51*s,ink);pole(x,y+.2*s,z,.46*s,.095*s,.46*s,brass);
    pole(x,y+.49*s,z,.366*s,.55*s,.366*s,0xd2382a,0,0,0,shine);
    for(let j=0;j<4;j++)box(x+sin(j*PI/2)*.181*s,y+.48*s,z+cos(j*PI/2)*.181*s,.04*s,.59*s,.04*s,wood);
    pole(x,y+.79*s,z,.55*s,.099*s,.55*s,ink);put('peak',x,y+.94*s,z,.6*s,.27*s,.6*s,0x2f3a40);ball(x,y+1.1*s,z,.13*s,.17*s,.13*s,brass);
    pole(x,y+.12*s,z,.05*s,.17*s,.05*s,brass);ball(x,y+.03*s,z,.09*s,.11*s,.09*s,0xc9422f);
  }
  // 听澜桥: three segmental arches under a level causeway. The parapets
  // follow a shallow camber without changing the driving or walking surface.
  const ashlar=[0x8d9690,0x999f95,0xacafa1,0x929e9b,0xb7b6a7],cap=0xd2cbbb;
  river.block(12.4,-.14,1.1,11.6,.38,4.4,0x414e4b);
  for(let j=0;j<=25;j++){
    const x=6.7+j*.455;
    const width=span(4.42,4.47),stone=pick(ashlar),angle=span(-.004,.004);
    for(let k=-2;k<=2;k++)box(x,-.095,1.1+k*.89,.45,.22,width/5-.005,k?ashlar[floor(grid(j,k)*5)]:stone,angle,0,0,stoneMat);
    for(const s of [-1,1])box(x,.017,1.1+s*1.684,.455,.012,.06,0x576e68);
  }
  for(const s of [-1,1]){
    const z=1.1+s*2.095;
    const crown=j=>.77+.25*sin(PI*j/9);
    for(let j=0;j<=9;j++){
      const x=6.8+1.24*j,h=crown(j);
      river.block(x,.17,z,.33,1.91,.32,0x717e73);
      if(j<9)river.block(x+.62,h-.1,z,1.25,.18,.26,0xa6a99a);
      box(x,h*.5,z,.24,h,.24,0xa1a99e);box(x,h-.021,z,.306,.098,.306,cap);
      for(const y of [.12,h-.13])box(x,y,z,.265,.055,.265,0x6b7e77);
      if(j===0||j===9)lantern(x,h,z,.83);
      else {pole(x,h+.086,z,.18,.116,.18,cap);ball(x,h+.19,z,.24,.257,.24,cap)}
      if(j%3===0){box(x,-.66,z,.64,1.18,.52,0x778582);box(x,-.34,z,.82,.15,.62,0xb0afa3)}
      if(j<9){
        const next=crown(j+1),heightAt=t=>h+(next-h)*t;
        box(x+.62,.115,z,1.24,.196,.26,0x87978e);
        for(const [lift,w,c] of [[.173,.092,0x728883],[.086,.12,cap]])beam(xyz(x,h-lift,z),xyz(x+1.24,next-lift,z),w,c,'box',paint,.185);
        for(const dx of [.24,.39,.85,1])box(x+dx,(heightAt(dx/1.24)+.044)/2,z,.059,heightAt(dx/1.24)-.34,.11,0xaeb4a7);
        const diamond=xyz(x+.62,(h+next)/4+.014,z);
        for(let k=0;k<4;k++){
          const point=a=>diamond.clone().add(xyz(.206*cos(a*PI/2),.188*sin(a*PI/2),0));
          beam(point(k),point(k+1),.058,cap,'box',paint,.104);
        }
      }
    }
    for(let k=0;k<3;k++){
      const point=t=>xyz(8.66+3.72*k+1.77*cos(t),-.97+.77*sin(t),z);
      for(let i=0;i<19;i++){
        const a=point(i*PI/19),b=point((i+1)*PI/19);
        beam(a,b,.206,i===9?cap:ashlar[(i+2*k)%5],'box',paint,.382);
        const mid=a.lerp(b,.5);box(mid.x,(mid.y-.13)*.5,z,.305,-mid.y-.061,.264,0x75867e);
      }
    }
  }
  lightAt(7.1,2.2,.28,7,14);lightAt(17.5,2.22,1.1,7,15);
  function fence(pts){
    let last;
    for(const [x,z] of pts){
      const y=span(.93,1.18);pole(x,y/2,z,.156,y,.156,wood);pole(x,y-.04,z,.182,.104,.182,honey);shade(x,z,.43,.4);
      pole(x,.092,z,.243,.197,.243,0x687971);
      for(const h of [.31,.76]){
        for(const dh of [-.066,-.028,.026,.066])pole(x,h+dh,z,.19,.031,.19,dh>0?0xae8553:0x99683b);
        if(last)beam(xyz(last[0],h,last[1]),xyz(x,h,z),.09,h>.4?0x906838:wood,'pole');
      }
      last=[x,z];solid.push([x,z,.16]);
    }
  }
  fence([[2.8,-9.7],[4.64,-8.95],[5.87,-7.56],[6.63,-5.72],[6.38,-3.72],[6.07,-1.77]]);
  fence([[-10,-7.5],[-11.1,-5.81],[-11.6,-3.9],[-11.72,-2.1],[-11.47,-.6]]);
  fence([[7.17,4.23],[6.73,6.32],[6.12,8.08],[5.89,10.14],[5.46,12.07]]);
  // Curved festoon cable strung between the garden trees and brass-topped poles.
  function festoon(start,end,sag){
    const a=xyz(...start),b=xyz(...end),N=Math.ceil(a.distanceTo(b)/.68);
    const at=u=>a.clone().lerp(b,u).add(xyz(0,-sag*4*u*(1-u),0));
    for(let j=0;j<N;j++){
      const p=at(j/N);beam(p,at((j+1)/N),.033,0x5a4436,'pole');
      if(j===0)continue;
      // 小灯笼串: gold cap, red paper body and a tassel. The ink caps of the
      // old garden festoon read as black bunting from a distance.
      pole(p.x,p.y-.081,p.z,.092,.168,.092,0xd8a34f);
      ball(p.x,p.y-.19,p.z,.118,.162,.118,j%4===0?0xd8a34f:0xc23a28,0,0,0,shine);
      pole(p.x,p.y-.282,p.z,.03,.064,.03,0xc23a28);
    }
  }
  function stick(x,z,h){
    pole(x,h/2,z,.126,h,.126,0x543b2a);pole(x,.19,z,.24,.38,.24,0x51645f);
    for(const y of [.34,.43,h-.38])pole(x,y,z,.181,.047,.181,brass);
    pole(x,.066,z,.39,.13,.39,0x84928a);
    for(const y of [h-.25,h+.18]){box(x,y,z,.345,.058,.345,ink);box(x,y+.044,z,.302,.026,.302,brass)}
    box(x,h-.03,z,.268,.39,.268,0xeac38d,0,0,0,shine);
    for(const a of [-1,1])for(const b of [-1,1])box(x+a*.137,h-.03,z+b*.137,.034,.407,.034,wood);
    put('peak',x,h+.32,z,.55,.22,.55,0x213638);ball(x,h+.46,z,.09,.103,.09,brass);
    shade(x,z,.44,.56);solid.push([x,z,.14]);return [x,h,z];
  }
  const a=stick(-10.1,.62,3.06),b=stick(-.18,-1,2.62),c=stick(5.81,-2.86,2.58),d=stick(5.2,-9.27,2.86);
  // 庭灯: the brass-topped poles stand alone now. Both festoon strands are
  // retired — their hairline cables cut across the 梅花 moon window.
  lightAt(-3.6,2.65,.76,7.1,19);lightAt(3.72,2.45,-1.71,6.3,10);
  // A narrow book gate between the lane and the courtyard. The little stacks
  // move to the two sides of the threshold so the reader can step through.
  const {x:mx,z:mz}=boxPos;
  box(mx,.062,mz+.18,2.04,.136,1.31,0xa4a699);box(mx,.143,mz+.04,1.88,.078,1.24,0xbebdb0);
  box(mx,1.22,mz-.442,1.23,2.09,.056,0xe0b978,0,0,0,shine);
  for(let j=-4;j<=4;j++)box(mx+j*.124,1.22,mz-.397,.023,2.15,.044,wood);
  for(let j=0;j<6;j++)box(mx,.24+j*.384,mz-.39,1.28,.043,.046,wood);
  for(const s of [-1,1]){
    const x=mx+s*.738;
    box(x,1.18,mz-.26,.43,2,.34,0x483324);
    for(const v of [-1,1]){
      const u=x+.217*v;box(u,1.23,mz+.07,.068,2.13,.914,0x76402a);
      for(const h of [.32,1.98,2.08])box(u,h,mz+.081,.086,.047,.934,brass);
    }
    for(let j=0;j<5;j++){
      const y=.35+j*.36;box(x,y,mz+.07,.45,.045,.932,honey);
      for(let k=0;k<4;k++){
        const h=.19+.1*grid(k+s,j+7),c=[0x984737,teal,0x394957,0xb89450][(j+k)%4],u=x+(k-1.5)*.084;
        box(u,y+.02+h*.5,mz+.26,.079,h,.41,c);box(u,y+h-.06,mz+.47,.041,.114,.014,ivory);
      }
    }
    for(let j=0;j<6;j++){
      const u=.1+j*.212,h=2.92-.64*u+.235*u*u,a=-s*Math.atan(.64-.47*u);
      box(mx+s*u,h,mz,.265,.14,1.54,0x273d40,0,0,a);
      box(mx+s*u,h-.035,mz+.787,.26,.052,.052,brass,0,0,a);
      for(let k=-6;k<=6;k++)pole(mx+s*u,h+.078,mz+k*.124,.075,.251,.075,0x405153,0,0,a+PI/2);
    }
    lantern(mx+s*1.03,1.73,mz+.57,.61);
    beam(xyz(mx+s*.52,1.91,mz+.484),xyz(mx+s*.23,2.23,mz+.484),.073,wood,'box');
  }
  box(mx,2.34,mz,1.94,.46,1.04,0x543128);box(mx,2.94,mz,.128,.15,1.72,0x344645);
  box(mx,2.309,mz+.546,1.52,.387,.102,brass);sign(mx,2.309,mz+.601,1.47,.336,0,'晴 窗 书 亭','#22312f','#f0d9a0',.53);
  shade(mx,mz,1.84,1.31,.88);solid.push([mx,mz,.49]);lightAt(mx+.65,2.23,mz+.74,5,5);
  // Secondary stop across the water, framed by a small tide gauge and lamps.
  function dock(x,z){
    for(let j=-5;j<=5;j++){
      box(x+j*.49,.22,z-.85,.48,.42,4.63,j%2?0x795b41:0x68503b);
      for(const end of [-1,1])pole(x+j*.49,.433,z-.85+end*2.21,.045,.014,.045,ink);
    }
    for(let i=0;i<2;i++){
      box(x,.075+.135*i,z+1.96-i*.32,3.39-i*.21,.15,.34,0x88928b);
      box(x,.145+.135*i,z+2.109-i*.32,3.39-i*.21,.047,.081,0xc7bb9c);
    }
    for(let s of [-1,1]){
      pole(x+s*1.67,1.62,z,.23,3.24,.23,wood);lantern(x+s*1.67,3.24,z,.65);
      for(let j=0;j<4;j++){
        const xx=x+s*2.55,zz=z+.9-j*1.27;
        pole(xx,1.06,zz,.23,1.41,.23,wood);pole(xx,1.68,zz,.24,.14,.24,brass);
        if(j<3)box(xx,1.42,zz-.635,.15,.135,1.27,wood);
      }
      box(x,1.24,z-2.91,5.2,.145,.15,wood);
    }
    box(x,2.22,z,2.88,.95,.25,0x724028);sign(x,2.22,z+.137,2.78,.86,0,'观 潮 台','#143c3a','#f0d9a0',.35);
    box(x,2.82,z,4.04,.18,.26,0x793620);box(x,2.944,z,4.4,.112,.32,0x365058);
    for(const side of [-1,1]){
      const u=x+side*1.67;
      for(const [h,w,c] of [[.55,.49,0x929b97],[.68,.39,0xb4bbad],[2.61,.285,brass],[2.735,.47,0x8b462d],[2.852,.68,teal]])pole(u,h,z,w,.117,w,c);
      box(x+side*1.42,2.216,z+.134,.057,.96,.057,brass);
      for(const d of [-1,1])beam(xyz(u,2.33,z),xyz(u+d*.47,2.85,z),.082,0x8a442a,'box');
      for(const j of [0,1,2])box(x+side*(1.87+j*.146),3.24+.052*j*j,z,.19,.198,1.46,0x29454c,0,0,side*(.05+.17*j));
      for(let j=0;j<4;j++){
        const px=x+side*2.55,pz=z+.9-j*1.27;
        box(px,.55,pz,.39,.35,.39,0x7b8d81);ball(px,1.83,pz,.18,.236,.18,brass);
        if(j<3){box(px,.72,pz-.635,.125,.08,1.27,wood);
          for(const q of [-1,1])beam(xyz(px,1.35,pz-.64),xyz(px,.746,pz-.64+q*.5),.067,0x894832,'box');}
      }
    }
    for(let s of [-1,1]){
      box(x,3.22,z+s*.31,3.96,.15,.8,0x2f3a40,0,s*.48);box(x,3.04,z+s*.69,4.03,.11,.1,brass);
      for(let j=-8;j<9;j++)box(x+j*.229,3.292,z+s*.31,.033,.056,.78,0x26333a,0,s*.48);
    }
    box(x,3.481,z,4.38,.159,.181,0x334449);
    for(const side of [-1,1]){box(x+side*2.236,3.578,z,.38,.127,.182,ink,0,0,side*.492);ball(x+side*2.43,3.72,z,.132,.158,.132,brass)}
    // 缆桩: a mooring bollard with a coil of hemp rope. The red-and-white
    // lifebuoy of the old pier is retired.
    pole(x-1.77,.33,z+.23,.64,.66,.64,wood);
    pole(x-1.77,.68,z+.23,.5,.1,.5,0x3a2a22);
    for(let j=0;j<10;j++){
      const a=j*TAU/10,b=(j+1)*TAU/10;
      for(let n=0;n<3;n++){
        const r=.37+n*.081;
        beam(xyz(x-1.77+r*cos(a),.479,z+.23+r*sin(a)),xyz(x-1.77+r*cos(b),.479,z+.23+r*sin(b)),.074,0xbe9056,'pole');
      }
    }
    shade(x,z,4.3,3.42);solid.push([x,z-.28,2.06]);lightAt(x,2.73,z+1.45,6,9);
  }
  dock(21.5,-2.52);
  let beaconOn=false;
  const haze=canvas(128),falloff=haze.createRadialGradient(64,64,0,64,64,64);
  for(const [u,alpha] of [[0,1],[.18,.55],[.57,.11],[1,0]])falloff.addColorStop(u,`rgba(255,255,255,${alpha})`);
  haze.fillStyle=falloff;haze.fillRect(0,0,128,128);
  const haloMap=image(haze);
  function glow(size){
    const mist=new T.Sprite(new T.SpriteMaterial({map:haloMap,color:0xffb54e,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    mist.scale.setScalar(size);return mist;
  }
  function beacon(x,z,s){
    river.block(x,0,z,3.45*s,1.94*s,3.45*s,0x575d54);
    for(let j=0;j<16;j++){
      const a=j*TAU/16;rock(x+cos(a)*2.57*s,-.53,z+sin(a)*2.57*s,span(1.43,2.7)*s,span(1.2,2)*s,1.9*s,pick(shore),a);
    }
    // 镇海塔: a square 楼阁式 stone pagoda. Plaster storeys under 黛瓦 eaves
    // with lifted corner beams, a warm lantern niche at the top, 宝顶 above.
    // The banded western lighthouse and its glass lantern room are retired.
    const stone=0x8b9088,wall=0xe6ddca,slate=0x37454c,cedar=0x46382c,gild=0xc9a75d;
    box(x,.3*s,z,3.44*s,.6*s,3.44*s,stone);
    box(x,.74*s,z,3.12*s,.34*s,3.12*s,0xb6b0a1);
    let y=.96*s;
    for(const w of [1.94,1.72,1.5,1.28,1.06]){
      const h=1.08*s,ey=y+h,ew=w+.78*s;
      river.block(x,y+h*.5,z,w,h,w,0x9d9280);
      river.block(x,ey,z,ew,.27*s,ew,slate);
      box(x,y+h/2,z,w,h,w,wall);
      for(const q of [-1,1]){
        for(const r of [-1,1])box(x+q*w*.49,y+h*.52,z+r*w*.49,.138*s,h*.98,.138*s,0x853d28);
        for(const j of [-1,0,1]){
          const offset=j*w*.288;
          box(x+offset,y+h*.51,z+q*w*.5,.28*s,.63*s,.053*s,cedar);
          box(x+q*w*.5,y+h*.51,z+offset,.053*s,.63*s,.28*s,cedar);
          for(const a of [-1,1]){
            box(x+offset+a*.059*s,y+h*.53,z+q*(w*.5+.023),.078*s,.41*s,.033*s,0xe4a05d,0,0,0,shine);
            box(x+q*(w*.5+.023),y+h*.53,z+offset+a*.059*s,.033*s,.41*s,.078*s,0xe4a05d,0,0,0,shine);
          }
        }
      }
      box(x,y+.064*s,z,w+.18*s,.105*s,w+.18*s,0x884326);
      for(let k=0;k<4;k++)box(x,ey+(.036+k*.052)*s,z,ew-k*.16*s,.07*s,ew-k*.16*s,k?slate:0x223239);
      box(x,ey-.094*s,z,ew-.06*s,.04*s,ew-.06*s,gild);
      box(x,ey,z,ew,.11*s,ew,slate);
      box(x,ey-.151*s,z,ew-.225*s,.11*s,ew-.225*s,cedar);
      for(const q of [-1,1])for(const r of [-1,1]){
        // Eyebrow beams sit on this storey's eave (ey): adding y as well doubled
        // their height and left dark strokes floating above the pagoda.
        beam(xyz(x+q*ew*.46,ey-.02*s,z+r*ew*.46),xyz(x+q*ew*.6,ey+.18*s,z+r*ew*.6),.11*s,slate);
        ball(x+q*ew*.6,ey+.2*s,z+r*ew*.6,.11*s,.09*s,.11*s,slate);
      }
      y=ey+.209*s;
    }
    // 灯龛: four cedar posts under one 攒尖 roof; the beacon lantern burns warm.
    box(x,y+.05*s,z,1.15*s,.12*s,1.15*s,cedar);
    for(const q of [-1,1])for(const r of [-1,1])
      box(x+q*.44*s,y+.4*s,z+r*.44*s,.1*s,.62*s,.1*s,cedar);
    const optic=new T.Mesh(geometries.ball,new T.MeshBasicMaterial()),flare=glow(2.8);
    optic.position.set(x,y+.36*s,z);optic.scale.set(.36*s,.4*s,.36*s);flare.position.copy(optic.position);yard.add(optic,flare);
    const beamGeo=new T.CylinderGeometry(.066,1.57,19,32,1,true);beamGeo.translate(0,-9.5,0);beamGeo.rotateX(-PI/2);
    const shaft=new T.Mesh(beamGeo,new T.ShaderMaterial({transparent:true,side:T.BackSide,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{dark},vertexShader:`varying float strength;void main(){strength=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying float strength;uniform float dark;void main(){gl_FragColor=vec4(1.,.74,.35,strength*strength*(.092+.32*dark));}`}));
    shaft.position.copy(optic.position);shaft.name='塔灯光束';yard.add(shaft);
    air.push((t,n)=>{
      shaft.visible=flare.visible=beaconOn;optic.material.color.setHex(beaconOn?0xffdd96:0x59443a).multiplyScalar(beaconOn?3.2:1);
      flare.material.opacity=.55+.42*n;shaft.rotation.set(.19,t*.51,0,'YXZ');
    });
    box(x,y+.74*s,z,1.2*s,.1*s,1.2*s,cedar);
    put('peak',x,y+1.06*s,z,1.78*s,.7*s,1.78*s,slate);
    put('peak',x,y+1.3*s,z,.84*s,.36*s,.84*s,slate);
    pole(x,y+1.55*s,z,.13*s,.33*s,.13*s,gild);
    ball(x,y+1.72*s,z,.15*s,.18*s,.15*s,gild);
  }
  beacon(7.42,-16.3,.71);
  // 乌篷船. The planks, bent ribs, pennants and oars all use one boat frame.
  function sampan(x,z,ry=0){
    river.block(x,-.6,z,1.21,.55,4.54,0x482f22,ry);
    river.block(x,-.26,z,1.3,.97,2.52,0x1a282b,ry);
    const P=(u,y,v)=>xyz(x+u*cos(ry)+v*sin(ry),y,z-u*sin(ry)+v*cos(ry));
    const width=t=>.634-.54*t**4;
    for(let j=-10;j<10;j++){
      const t=(j+.5)/10,y=-.755+.221*t**4,p=P(0,y,t*2.47);
      box(p.x,p.y,p.z,width(t)*2,.106,.252,j%2?0x845339:0x714933,ry,-.31*t**3);
      for(const s of [-1,1]){
        const side=P(s*width(t),y,t*2.47),a=P(s*width(j/10),-.536+.221*(j/10)**4,j*.247),b=P(s*width((j+1)/10),-.536+.221*((j+1)/10)**4,(j+1)*.247);
        box(side.x,y-.017,side.z,.107,.462,.32,0x483427,ry+Math.atan(-s*.83*t**3));
        beam(a,b,.093,0xad693b,'pole');
      }
    }
    put('arch',x,-.57,z,1.365,1.54,2.43,0x293537,ry,0,0,canopyMat);
    for(let i=-4;i<=4;i++){
      const p=P(0,-.57,i*.299);
      put('arch',p.x,p.y,p.z,1.404,1.58,.055,Math.abs(i)===4?0xc48d52:0x815935,ry,0,0,canopyMat);
    }
    for(const s of [-1,1]){
      beam(P(s*.55,-.32,1.38),P(s*.57,-.73,1.41),.058,wood);
      beam(P(s*.49,-.22,1.14),P(s*1.38,-.9,3.18),.056,0xb28649,'pole');
      beam(P(s*1.236,-.79,2.86),P(s*1.51,-.991,3.477),.138,wood,'box',paint,.056);
    }
    const p=P(0,-.7,-1.67);lantern(p.x,p.y,p.z,.65);
    const mast=P(.28,.394,1.57);pole(mast.x,mast.y,mast.z,.053,2.23,.053,wood);
    for(let i=0;i<8;i++){
      const p=P(.31+i*.075,1.335-.035*sin(i*.68),1.57+.064*sin(i*.82));
      box(p.x,p.y,p.z,.084,.31-i*.029,.026,i===1?brass:0xb03922,ry-.54*cos(i*.82));
    }
  }
  sampan(35,15.4,.12);sampan(16.2,-21.4,-.36);
  // 江帆. Creased canvas panels carry a shallow belly between bamboo battens.
  // Leave the shipping lanes clear of the bridges and sunrise reflection.
  const sailcloth=(()=>{
    // Two bolt colours on a single atlas so the main and jib share a draw.
    const g=canvas(512);
    for(const x of [0,256]){
      const grad=g.createLinearGradient(x,0,x+256,0);
      grad.addColorStop(0,x?'#d5c7a9':'#97170a');grad.addColorStop(.53,x?'#fffef5':'#ff3019');grad.addColorStop(1,x?'#f5f0de':'#cb190a');
      g.fillStyle=grad;g.fillRect(x,0,256,512);
      g.fillStyle='#ffe7b824';for(let y=0;y<512;y+=4)g.fillRect(x,y,256,1);
      g.strokeStyle=x?'#80603e':'#fbbb58';g.lineWidth=4;g.strokeRect(x+10,9,236,494);
    }
    g.save();g.translate(128,259);g.scale(.64,.53);g.strokeStyle=g.fillStyle='#ffdb7b';sunOnWaves(g);g.restore();
    const mat=new T.MeshLambertMaterial({map:image(g),vertexColors:true,side:T.DoubleSide});
    mat.onBeforeCompile=shader=>{
      shader.uniforms.dusk=dark;shader.uniforms.wind=time;
      shader.fragmentShader='uniform float dusk,wind;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float fold=sin(43.9823*vMapUv.y),breeze=sin(wind*1.8+14.*vMapUv.x+vMapUv.y*6.);
        diffuseColor.rgb*=.92+fold*(.1+.07*breeze);
        totalEmissiveRadiance+=diffuseColor.rgb*mix(.41,.048,dusk);`);
    };
    return mat;
  })();
  function sail(x,z,s,ry,c){
    const P=(u,h,v=0)=>xyz(x+s*(cos(ry)*u+sin(ry)*v),-.85+s*h,z+s*(cos(ry)*v-sin(ry)*u));
    river.block(x,-.6,z,5.72*s,.61*s,1.42*s,0x4b2919,ry);
    const lamp=P(2.61,.65);lantern(lamp.x,lamp.y,lamp.z,.86*s);
    river.block(lamp.x,lamp.y+.42*s,lamp.z,.37*s,.51*s,.37*s,0xf0441a,ry,true);
    for(let j=-8;j<=8;j++){
      const t=j/8,p=P(t*3.12,.087+.34*t**4);
      box(p.x,p.y,p.z,.415*s,.59*s,(1.62-1.36*t**4)*s,j%2?0x613b28:0x754633,ry,0,.392*t**3);
      box(p.x,p.y+.34*s,p.z,.414*s,.079*s,(1.74-1.36*t**4)*s,0xc78948,ry,0,.392*t**3);
    }
    const canvas=[],tints=[],uv=[];
    for(const [base,H,W,colr] of [[.93,5.6,2.96,c],[-1.68,3.63,1.73,0xefdbae]]){
      const corner=(t,u)=>P(base+(.18*t+(.26-u)*(.99-.51*t*t))*W,.55+H*(t-.15*t*u+.045*u),.29*sin(PI*u)+.13*t);
      const red=base>0&&col(colr).g<.2,tint=col(red?0xffebd7:colr);
      river.panel(corner(0,0),corner(0,1),corner(1,1),corner(1,0),red?0xc92712:colr);
      beam(P(base,.24),P(base,H+.91),.103*s,0x504132,'pole');
      beam(P(base,H+.57),P(base+1,.34),.029*s,wood);
      for(let j=0;j<=7;j++)for(let i=0;i<6;i++){
        const a=corner(j/7,i/6),b=corner(j/7,(i+1)/6);
        beam(a,b,.042*s,0x664330,'pole');
        if(j===7)continue;
        const d=corner((j+1)/7,i/6),e=corner((j+1)/7,(i+1)/6);
        for(const v of [a,d,b,b,d,e]){
          const left=v===a||v===d,bottom=v===a||v===b;
          const shade=(bottom?.84:1.12)*(.89+.16*sin(PI*(i+!left)/6));
          uv.push((red?.01:.51)+.48*(i+!left)/6,.01+.98*(j+!bottom)/7);
          canvas.push(v.x,v.y,v.z);tints.push(tint.r*shade,tint.g*shade,tint.b*shade);
        }
      }
    }
    const sail=new T.BufferGeometry();sail.setAttribute('position',new T.Float32BufferAttribute(canvas,3));sail.setAttribute('color',new T.Float32BufferAttribute(tints,3));sail.computeVertexNormals();
    sail.setAttribute('uv',new T.Float32BufferAttribute(uv,2));yard.add(new T.Mesh(sail,sailcloth));
  }
  sail(21.8,-34.7,1.04,.41,0xb6502c);sail(-18.8,-34.7,.69,-.39,0xddae65);
  sail(37.6,-26.4,1.23,-.26,0xbf6236);sail(-107.2,19.6,1.02,1.21,0xb65438);
  for(let i=0;i<82;i++){
    const x=span(-32,40),z=span(-37,-6);
    if(channel(x,z)<2||hypot(x-6,z+20)<4)continue;
    const w=span(.54,2.25);rock(x,-.81,z,w,span(.4,1.39),w*.87,pick(shore),rand());
  }
  // A low, broken far shore. Broad shelves read as hills in the mist; only
  // one or two slim stacks break the line, so the painted ranges stay visible.
  // Its own generator keeps every surveyed position and collider downstream
  // exactly where the original layout put them.
  let farSeed=9182;const farRand=()=>((farSeed=Math.imul(farSeed,1664525)+1013904223>>>0)/4294967296);
  const farSpan=(a,b)=>a+farRand()*(b-a),farPick=a=>a[floor(farRand()*a.length)];
  for(let i=0;i<34;i++){
    const x=farSpan(-98,119),z=farSpan(-132,-114),w=farSpan(7,15),h=farSpan(.9,2.6);
    rock(x,-.4,z,w,h,w*.72,farPick([0x4d5f5e,0x566c67,0x435455]),farRand());
  }
  for(const [x,z,w,h] of [[-40,-119,4.4,7.2],[-27,-116,3.1,4.7],[33,-117,3.8,5.1]])
    rock(x,-.3,z,w,h,w*.8,farPick([0x4a5b5b,0x546865]),farRand());
  function barrel(x,z){
    const start=span(.72,.98);pole(x,start/2,z,.699,start,.699,0x4e3021);
    for(let i=0;i<18;i++){
      const a=i*TAU/18,c=[0x94613a,0xb68650,0xa57343,0x926139,0xaf7c4d][i%5];
      for(const s of [-1,1])box(x+.367*sin(a),start*(.5+s*.245),z+.367*cos(a),.128,start*.52,.045,c,a,-s*.085);
    }
    for(let i=-4;i<=4;i++)box(x+i*.076,start,z,.073,.025,2*sqrt(.342**2-(i*.076)**2),i%2?0x93633d:0xae7d4a);
    for(const h of [.1,.31,.7,.9]){
      const r=h<.2||h>.8?.782:.81;
      pole(x,start*h,z,r,.051,r,0x38433f);pole(x,start*h+.023,z,r+.003,.011,r+.003,0xb7955a);
    }
    pole(x+.16,start+.026,z+.13,.096,.052,.096,0x503629);
    shade(x,z,.95,.89);solid.push([x,z,.4]);
  }
  barrel(-9.3,.23);barrel(-9.93,.96);barrel(6.28,4.29);barrel(21.85,-1.1);
  // Four cut-paper sprays share one mipmapped atlas and one draw per sector.
  // Keep the denser paint near the stem so the silhouette holds in the mist.
  const leafPos=[],leafCol=[],leafUV=[],grassPos=[],grassCol=[],grassTip=[];
  const leaf=canvas(512),broad=0,needles=1,fan=2,reed=3;
  decorate(()=>{
    for(let kind=0;kind<4;kind++){
      leaf.save();leaf.translate(128+256*(kind%2),128+256*floor(kind/2));
      const pine=kind===needles,gold=kind===fan,slim=kind===reed;
      for(let j=0;j<11;j++){
        const a=2.4*j,r=82*sqrt(j/11),x=r*cos(a),y=.88*r*sin(a)+8;
        leaf.beginPath();leaf.moveTo(x*.34,49);leaf.quadraticCurveTo(x*.82,38,x,y);
        leaf.lineWidth=3;leaf.strokeStyle='#b4b4b4';leaf.stroke();
        const count=pine?21:slim?8:5;
        for(let i=0;i<count;i++){
          const angle=span(-1.25,1.25)+x*.006,len=span(25,46),w=pine?4:slim?8:gold?19:15;
          const grey=floor(span(202,256));leaf.fillStyle=`rgb(${grey},${grey},${grey})`;
          leaf.save();leaf.translate(x+span(-8,8),y+span(-6,12));leaf.rotate(angle);leaf.scale(w,len);
          leaf.beginPath();leaf.moveTo(0,0);
          if(gold){ // Two lobes on a fine petiole.
            leaf.lineTo(-.06,-.25);leaf.lineTo(-1,-.81);leaf.quadraticCurveTo(-.72,-1.06,-.12,-1);
            leaf.lineTo(0,-.83);leaf.lineTo(.1,-1);leaf.quadraticCurveTo(.72,-1.04,1,-.8);leaf.lineTo(.06,-.25);
          }else{
            leaf.quadraticCurveTo(-1.74,-.48,.24,-1);leaf.quadraticCurveTo(1.67,-.36,0,0);
          }
          leaf.fill();leaf.restore();
        }
      }
      leaf.restore();
    }
  },61*4);
  function tuft(x,y,z,s,c,kind=broad){
    const a=rand()*TAU,tilt=span(-1.19,1.19),w=s*span(.85,1.21),h=s*cos(tilt),d=s*sin(tilt);
    const u=cos(a),v=sin(a),k=col(c),tx=.25+.5*(kind%2),ty=.75-.5*floor(kind/2);
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[1,1],[-1,1],[-1,-1]]){
      const f=1.1+j*.34-i*.08;
      leafPos.push(x+i*w*u+j*d*v,y+j*h,z-i*w*v+j*d*u);
      leafCol.push(k.r*f,k.g*f,k.b*f);leafUV.push(tx+i*.248,ty+j*.248);
    }
  }
  const apricot=[0x635f33,0x7b753f,0x938b4b,0xaba25c,0xc2b877],coral=[0x24382f,0x2f4a3c,0x3b5a47,0x4a6b55,0x5c7d64];
  const moss=[0x26382f,0x334c42,0x44615a,0x5b7a6f,0x7a998c],lime=[0x3a4430,0x4e5a3b,0x63704b,0x7c8a61,0x96a47c];
  // The original survey consumed a fixed sequence per tree. Reserve that
  // sequence for placement, independently of how many needles we draw.
  function decorate(draw,steps=0){
    const start=seed;draw();seed=start;
    for(let i=0;i<steps;i++)rand();
  }
  function puff(x,y,z,w,palette){
    decorate(()=>cloud(x,y,z,w,palette,broad),235*7+4);
  }
  function blade(a,b,w,c){
    const k=col(c),stem=w<.02,angle=Math.atan2(b.x-a.x,b.z-a.z)+span(-.8,.8);
    const dx=w*.59*cos(angle),dz=-w*.59*sin(angle),dy=stem?0:w*.36*sin(3*angle);
    const x=a.x*.61+b.x*.39,y=a.y*.61+b.y*.39+(stem?0:w),z=a.z*.61+b.z*.39;
    grassPos.push(a.x,a.y,a.z,x-dx,y-dy,z-dz,x+dx,y+dy,z+dz,x+dx,y+dy,z+dz,x-dx,y-dy,z-dz,b.x,b.y,b.z);
    for(const f of [.67,.88,1.17,1.17,.88,1.32])grassCol.push(k.r*f,k.g*f,k.b*f);
    grassTip.push(.16,.16,.16,.16,.16,stem?.16:.46);
  }
  function cloud(x,y,z,w,palette,kind=needles){
    const pine=kind===needles,shrub=kind===broad,off=rand()*TAU;
    const rise=pine?.32:shrub?.75:.67,count=shrub?13:kind===reed?11:8;
    // Offset lobes share a shadowed heart, with gaps between the outer twigs.
    for(let j=0;j<6;j++){
      const a=off+j*2.4,r=j?span(.38,.67):0,dx=cos(a)*r,dz=sin(a)*r;
      const lift=(j?span(-.39,.53):.45)-.27*r,scale=span(.83,1.14);
      for(let i=0;i<count;i++){
        const b=2.4*i+a,t=span(-1,1),rr=.44*sqrt(1-t*t)*span(.32,1.08)*scale;
        const u=dx+cos(b)*rr,v=dz+sin(b)*rr,h=lift+t*.49;
        const m=3.99*clamp(.48+.43*h-.11*u-.13*v+span(-.11,.11)),k=floor(m);
        const color=col(palette[k]).clone().lerp(col(palette[k+1]),m-k);
        tuft(x+w*u,y+w*rise*h,z+w*v,w*span(.24,.42)*scale,color,kind);
      }
    }
  }
  // The courts call these four growers directly, outside tree's seed guard.
  // Reserve their old survey draws (20 for the core and 63*4 per spray).
  const oldCloud=20+63*4;
  function blackPine(x,z,s,lean=0,palette=coral){
    decorate(()=>pineBoughs(x,z,s,lean,palette),7*(2+oldCloud));
  }
  function pineBoughs(x,z,s,lean,palette){
    const bark=0x46392d,side=sin(x+z)>0?1:-1;
    let base=xyz(x,-.1,z);
    for(let i=0;i<4;i++){
      const y=[.38,.56,.76,.93][i],joint=xyz(x+lean*y+side*s*[.09,.04,.13,.1][i],s*y,z+.09*i);
      beam(base,joint,s*(.076-i*.013),bark);base=joint;
      for(let j=0;j<(i<3?2:1);j++){
        const a=2.74*i+3.32*j+x+span(-.3,.3),d=i===3?.046:s*(j?.21:.295),dx=d*cos(a),dz=d*sin(a);
        const elbow=joint.clone().add(xyz(dx*.59,s*span(-.035,.024),dz*.59));
        const tip=joint.clone().add(xyz(dx,s*(j?.14:.072),dz));
        beam(joint,elbow,.031*s,bark);beam(elbow,tip,.019*s,bark);
        const width=s*span(.153,.223);
        for(const side of [-1,1]){
          const t=span(.47,.88),bud=tip.clone().add(xyz(-sin(a)*side*t,.19+span(-.28,.26),cos(a)*side*t).multiplyScalar(width));
          beam(elbow.clone().lerp(tip,.63),bud,.009*s,bark);
          cloud(bud.x,bud.y,bud.z,width*.55,palette);
        }
        cloud(tip.x,tip.y,tip.z,width,palette);
      }
    }
  }
  function willow(x,z,s){
    decorate(()=>willowBoughs(x,z,s),7*(1+oldCloud+12*19));
  }
  function willowBoughs(x,z,s){
    const bend=xyz(x-.12,s*.26,z-.12),fork=xyz(x-.34,s*.48,z+.08);
    beam(xyz(x,-.05,z),bend,.087*s,wood);beam(bend,fork,.063*s,wood);
    for(let j=0;j<7;j++){
      const a=j*2.41,arm=xyz(x+s*.21*cos(a),s*span(.71,.91),z+s*.21*sin(a));
      const elbow=fork.clone().lerp(arm,.47);elbow.y+=.062*s;
      beam(fork,elbow,s*.036,wood);beam(elbow,arm,s*.021,wood);
      cloud(arm.x,arm.y,arm.z,s*.172,lime,reed);
      for(let k=0;k<14;k++){
        const heading=a+span(-1.8,1.8),r=s*span(.046,.14),dx=cos(heading),dz=sin(heading);
        const head=arm.clone().add(xyz(r*dx,span(-.15,.18),r*dz)),len=s*span(.22,.64);
        if(k%4===0)beam(arm,head,.037,wood);
        let point=head;
        for(let n=1;n<=12;n++){
          const t=n/12,sway=.2*sin(t*PI)+.052*sin(t*7+k),v=heading+(n%2?1:-1)*1.21;
          const next=head.clone().add(xyz(sway*dx+.12*t,-len*t,sway*dz));
          blade(point,next,.014,lime[1]);
          blade(next,next.clone().add(xyz(.17*cos(v),span(-.37,-.19),.17*sin(v))),.055,lime[1+floor(1.8*t+rand()*1.6)]);
          point=next;
        }
      }
    }
  }
  function ginkgo(x,z,s){
    decorate(()=>goldBoughs(x,z,s),32*(2+oldCloud));
  }
  function goldBoughs(x,z,s){
    const gold=[0x775025,0xab7326,0xd09b32,0xe8b846,0xffda75];
    const tilt=span(-.128,.086),phase=rand()*TAU;
    const trunk=y=>xyz(x+tilt*s*y+.026*s*sin(5*y),s*y,z+.028*s*sin(6*y));
    for(let j=0;j<8;j++)beam(trunk(j/8),trunk((j+1)/8),s*(.068-.008*j),0x4a3a2b);
    for(let j=0;j<17;j++){
      const y=.32+j*.037,angle=phase+j*2.4+span(-.32,.32),r=(.116+.196*(1-y))*s*span(.75,1.22);
      const dx=cos(angle),dz=sin(angle),fork=trunk(y),tip=trunk(y+span(.123,.237)).add(xyz(r*dx,0,r*dz));
      const elbow=fork.clone().lerp(tip,.48).add(xyz(-dz,-1,dx).multiplyScalar(.026*s));
      beam(fork,elbow,s*(.034-.022*y),wood);beam(elbow,tip,s*.013,wood);
      for(const side of [-1,1]){
        const bud=elbow.clone().lerp(tip,span(.36,1.09)).add(xyz(dz*side,span(-.24,1.46),-dx*side).multiplyScalar(.071*s));
        beam(elbow,bud,.009*s,wood);cloud(bud.x,bud.y,bud.z,s*span(.104,.168),gold,fan);
      }
      cloud(tip.x,tip.y,tip.z,s*span(.084,.133),gold,fan);
    }
    const top=trunk(1);cloud(top.x,top.y,top.z,.143*s,gold,fan);
  }
  function bamboo(x,z,s){
    decorate(()=>bambooSprays(x,z,s),12*(3+6*12*5));
  }
  function bambooSprays(x,z,s){
    for(let j=0;j<12;j++){
      const a=j*2.4,h=s*span(.56,1.1),step=xyz(.113*sin(a),h/9,.116*cos(a));
      let b=xyz(x+span(-.61,.61),0,z+span(-.51,.51));
      for(let n=0;n<9;n++){
        const tip=b.clone().add(step),width=.083-.005*n;
        beam(b,tip,width,lime[j%3+1],'pole');beam(b,b.clone().addScaledVector(step,.048),width+.012,0x596539,'pole');
        if(n>2){
          const v=a+n*2.41,branch=tip.clone().add(xyz(.61*sin(v),span(.14,.42),.64*cos(v)));
          beam(tip,branch,.021,lime[1]);
          for(const side of [-1,1]){
            const node=tip.clone().lerp(branch,side<0?.54:.89),heading=v+side*.93;
            for(let i=0;i<9;i++){
              const angle=heading+span(-1.23,1.23),len=span(.27,.6);
              blade(node,node.clone().add(xyz(len*sin(angle),span(-.43,.09),len*cos(angle))),span(.038,.069),lime[1+floor(rand()*3.6)]);
            }
          }
        }
        b=tip;
      }
    }
  }
  function tree(x,z,s,palette,lean=0){
    shade(x,z,s*.57,s*.49,.55);shade(x,z,s*.18,s*.16,.92);solid.push([x,z,s*.16]);
    decorate(()=>{
      if(x===6.55){rock(x,.32,z,1.28,1.19,1.18,shore[2]);puff(x,.31,z,.62,lime)}
      else if(x===5.82||x===-3.36||x===-8.52||x===25.85)bamboo(x,z,s*.9);
      else if(x===4.2||x===18.95||x===-6.59)willow(x,z,s*.91);
      else if(palette===apricot)ginkgo(x,z,s);
      else blackPine(x,z,s,lean,coral);
    },9894);
  }
  tree(-10.45,-1.62,6.18,coral,-.44);tree(-8.52,-8.6,6.72,lime);tree(-3.36,-8.73,4.84,lime);
  tree(4.2,-6.55,5.42,moss,.25);tree(5.82,-4.35,3.38,lime);tree(6.55,10.87,4.43,coral,.25);
  tree(-6.59,7.55,4.92,lime,-.52);tree(-11.93,6.63,5.7,apricot);tree(-13.64,-7.18,6.99,lime);
  tree(18.95,-5.81,4.64,coral);tree(25.85,-4.63,5.43,lime);tree(18.95,10.32,4.4,apricot);
  for(let i=0;i<33;i++){
    let x=span(-26,32),z=span(-10,23);
    if(path(x,z)<2.65||channel(x,z)>-2||hypot(x,z)<13.7||hypot(x-21.5,z+2.52)<5.8)continue;
    if(x>16&&z>0&&z<12){x=29.4;z=10.7+i%2}
    tree(x,z,span(3.7,7.8),i%6?pick([lime,moss,coral]):apricot);
  }
  for(let i=0;i<105;i++){
    const x=span(-21,26),z=span(-11,19),s=span(.34,1.28);
    if(path(x,z)<s||channel(x,z)>-1||abs(x+5)<5&&abs(z+4)<4||hypot(x-21.5,z+2.52)<3.2)continue;
    puff(x,.33*s,z,s,pick([lime,moss,moss,coral]));shade(x,z,1.72*s,1.5*s,.82);
  }
  // Foliage is lit from an artist-directed sky gradient; it must read as a
  // single shape even when a leaf is edge-on to the sun.
  const foliageMap=image(leaf);
  const crowns=[];
  function vegetation(pos,colors,uv){
    if(!pos.length)return;
    const leaves=uv===leafUV,g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    if(leaves)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));else g.setAttribute('bend',new T.Float32BufferAttribute(uv,1));
    // Every blade and leaf uses exactly (0,1,0), including in the shadow pass.
    const normals=new Uint8Array(pos.length);for(let i=1;i<normals.length;i+=3)normals[i]=255;
    g.setAttribute('normal',new T.BufferAttribute(normals,3,true));
    if(leaves){
      // Move every fourth tuft to the end; one draw range can then thin all
      // crowns evenly, without allocating another buffer on quality changes.
      const count=pos.length/18,thin=Math.floor(count/4)*3;
      for(const attr of [g.attributes.position,g.attributes.color,g.attributes.uv]){
        const data=attr.array,stride=6*attr.itemSize;
        for(let i=2,j=thin;i<thin;i+=3,j++)for(let k=0;k<stride;k++){
          const a=i*stride+k,b=j*stride+k,tmp=data[a];data[a]=data[b];data[b]=tmp;
        }
      }
      crowns.push({g,thin:thin*6});
    }
    const m=new T.MeshLambertMaterial({vertexColors:true,map:leaves?foliageMap:null,alphaTest:leaves?.31:0,side:T.DoubleSide});
    m.onBeforeCompile=shader=>{
      shader.uniforms.breeze=time;
      shader.vertexShader='uniform float breeze;\n'+(leaves?'':'attribute float bend;\n')+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        ${leaves?`transformed.x+=.023*(sin(breeze*1.43+position.z*1.37+position.x*.93)+.31*sin(2.85*breeze+position.z*3.1));`:`
        float front=position.x*.72+position.z*.41-breeze*1.92;
        float gust=smoothstep(-.72,.97,sin(front+.64*sin(position.z*1.7+breeze*.54)));
        float lean=bend*(.035+.174*gust+.041*sin(front*2.6+position.z));
        transformed+=vec3(lean,-.93*lean*lean,.46*lean);
        vColor.rgb*=1.+bend*(.42*gust-.19);`}`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`vec3 normal=normalize(mat3(viewMatrix)*vec3(-.15,1.,.17)); vec3 nonPerturbedNormal=normal;`);
    };
    m.customProgramCacheKey=()=>leaves?'leaves':'blades';
    const mesh=new T.Mesh(g,m);mesh.castShadow=leaves;mesh.receiveShadow=!leaves;yard.add(mesh);
  }
  // Wind-brushed ribbon grasses follow the path in warm and cool patches.
  const paddy=(x,z)=>x>1.2&&x<7.1&&z<-7.65&&z>-12.7&&path(x,z)>.06&&channel(x,z)<-.86;
  for(let i=0;i<47700;i++){
    const x=span(-21,28),z=span(-12,17),b=path(x,z);
    if(b<span(-.19,.58)||channel(x,z)>-.44||abs(x+5.3)<4.62&&abs(z+3.2)<3.45||onBridge(x,z)||abs(x-21.5)<2.7&&abs(z+3.31)<2.38)continue;
    const d=sin(x*.96+sin(z*.84))+cos(.91*z+sin(2*x))*sin(x*.63),y=span(.17,.53)*(.87+.23*d)*(.53+.5*smooth(b));
    const c=col(d<-.38?0x4a5f4f:d<.06?0x5c7159:d<.89?0x748767:0x8b9376).clone().multiplyScalar(span(.71,1.14));
    for(let j=0;j<3;j++){
      const a=rand()*TAU,w=span(.013,.046),x0=x+span(-.119,.119),z0=z+span(-.119,.119),dx=w*sin(a),dz=w*cos(a),h=y*span(.66,1.17)*(paddy(x,z)?.36:1);
      grassPos.push(x0-dx,-.041,z0-dz,x0+dx,-.041,z0+dz,x0+.041+span(-.38,.38)*h,h,z0+span(-.4,.4)*h);
      grassCol.push(.37*c.r,.28*c.g,.48*c.b,.37*c.r,.28*c.g,.48*c.b,1.08*c.r,1.06*c.g,1.08*c.b);grassTip.push(0,0,h*2);
    }
    if(i%141===0){
      const cc=pick([0xd8d1b6,0xc4b995,0xa5825f,0xbfae82]);
      for(let j=0;j<4;j++){
        const u=x+span(-.15,.15),v=z+span(-.15,.15),h=y*span(.95,1.24)+.07;
        pole(u,h/2,v,.018,h,.018,0x64703f);ball(u,h,v,j<2?.062:.042,j<2?.057:.036,j<2?.073:.05,cc,j,0,0,flat);
      }
    }
  }
  for(let i=0;i<510;i++){
    const x=span(-18,27),z=span(-10,15),w=span(.11,.49);
    if(channel(x,z)>-.7||path(x,z)<-.27||onBridge(x,z))continue;
    rock(x,.026,z,w*1.6,w*.96,w,pick([0x7a8a86,0x667671,0x8b958c]),x);shade(x,z,w*1.45,w*1.04,.45);
  }
  // Fallen leaves mark the outer edges of the clearing.
  for(let j=0;j<300;j++){
    const x=span(-16,24),z=span(-11,12);
    if(channel(x,z)>-.78||abs(path(x,z)+.42)>1.5)continue;
    box(x,.022,z,span(.061,.156),.019,span(.053,.114),pick([0xc0a469,0xd6c184,0x8a6046,0x8ea17a]),span(.1,2.7),.19);
  }
  // The paddies and reed beds use the same vertex wind as the bamboo. Golden
  // grain heads bend toward the ditch, with the stems fixed in the soil.
  decorate(()=>{
    const stroke=(a,b,w,c,bend)=>{
      const color=col(c),dx=cos(bend)*w,dz=sin(bend)*w;
      grassPos.push(a.x-dx,a.y,a.z-dz,a.x+dx,a.y,a.z+dz,b.x,b.y,b.z);
      grassCol.push(color.r*.82,color.g*.85,color.b*.81,color.r,color.g,color.b,color.r*1.2,color.g*1.16,color.b);
      grassTip.push(max(0,a.y),max(0,a.y),max(0,b.y));
    };
    for(let j=0;j<=30;j++){
      const z=-7.68-j*.16;
      for(let i=0;i<42;i++){
        const x=1.2+.142*i+.12*sin(j*.32)+span(-.037,.037),u=z+.16*sin(x*1.3)+span(-.035,.035);
        if(!paddy(x,u)||j%10===0||hypot(x-5.2,u+9.27)<.3)continue;
        const h=.56+.09*sin(3*x+u*1.8)+span(-.07,.14),base=xyz(x,0,u),ear=xyz(x+.048,h,u),a=span(-1.1,1.1);
        for(const side of [-1,1])stroke(base,xyz(x+.13*side,h*.92,u+.21*sin(i*5)),.039,pick([0x859736,0xb7ac42,0x949437,0xddbd55]),a+side);
        stroke(base,ear,.023,0xc2a037,a);
        // Each drooping panicle is a short arc of alternating spikelets.
        let prev=ear;
        for(let k=1;k<=6;k++){
          const t=k/6,grain=xyz(x+.048+.18*sin(t*1.53),h+.052*t-.18*t*t,u+.075*t*cos(x+u));
          stroke(prev,grain,.014,0xe7ad37,a);
          stroke(prev,xyz(grain.x+.035,grain.y-.037,grain.z+(k%2?1:-1)*.029),.023,pick([0xd6a22d,0xffdb6a,0xf0b642]),a+k*.82);
          prev=grain;
        }
      }
    }
    for(let n=0;n<8400;n++){
      const x=span(-25,31),z=span(-14,21);
      if(channel(x,z)>-.61||path(x,z)<.03||onBridge(x,z)||paddy(x,z)||x>-20&&x<27&&z>-11&&z<16)continue;
      const h=span(.08,.33),c=pick([0x719954,0x88a464,0x477660,0x97ac69]);
      for(let k=0;k<5;k++)stroke(xyz(x,0,z),xyz(x+.18*cos(k*2.4),h*span(.75,1.19),z+.17*sin(k*2.4)),.025,c,k*2.4);
      if(n%11===0){
        const tip=xyz(x+.09,h+.25,z);beam(xyz(x,0,z),tip,.014,0x97a360);
        ball(tip.x+.018,tip.y+.042,z,.049,.168,.044,0xc7aa69,0,0,-.23);
      }
    }
  });
  // 龙骨水车 · one rotating draw call for the spokes, rims, scoops and
  // copper straps; the trestle and sluice belong to the fixed timber batch.
  let releaseAt=-100,birdsAt=-100,lightsAt=-100,sendX=14;
  function wheel(x,z){
    const cy=1.15,R=2.13,N=28,slice=TAU/N,parts=[];
    function slat(a,r,depth,w,h,d,c,tilt=0){
      temp.position.set(r*cos(a),r*sin(a),depth);temp.rotation.set(0,0,a+tilt);
      temp.scale.set(w,h,d);temp.updateMatrix();parts.push([temp.matrix.clone(),col(c)]);
    }
    for(let i=0;i<N;i++){
      const a=slice*i;
      for(const side of [-1,1]){
        const v=side*.374;
        if(!(i%2))slat(a,1.06,v,2.04,.066,.084,0x875331);
        for(const [radius,width,c] of [[R,.126,0x905931],[R-.29,.085,0x7b4829],[.42,.1,0x633c28]])
          slat(a+slice*.5,radius,v,width,2.01*radius*Math.tan(slice*.5),.105,c);
        slat(a,R,v+side*.055,.129,.046,.023,brass);
        if(!(i%2))slat(a,.324,v+side*.064,.58,.078,.043,0xbb8547);
      }
      slat(a,R-.115,0,.38,.048,.78,0x996643,.28);
      slat(a+.027,R+.064,0,.049,.141,.79,0xb87d44);
    }
    const rotor=batch(geometries.box,paint,parts);rotor.position.set(x,cy,z);rotor.name='汲水轮';
    const water=new T.InstancedMesh(geometries.ball,new T.MeshBasicMaterial({color:0xd4fff9,transparent:true,opacity:.74,depthWrite:false}),176);
    water.name='水帘';water.frustumCulled=false;yard.add(water);
    let angle=0,last=0;
    air.push(t=>{
      const u=t-releaseAt,flow=smooth(u/.5)*smooth((8-u)/2);
      angle+=min(.1,t-last)*(.19+flow*.87);last=t;rotor.rotation.z=angle;
      water.visible=flow>0;if(!water.visible)return;
      for(let i=0;i<water.count;i++){
        const d=grid(i,2),f=(grid(i,3)+t*(.86+.25*d))%1,r=(.025+.054*grid(i,4))*flow;
        if(i<90)temp.position.set(x-1.25-f*.84+d*.36,cy+1.86-3.68*f*f,z+.8*grid(i,1)-.26);
        else if(i<131)temp.position.set(x-5.24-f*.49,1.76-1.74*f*f,z+.42*d-.2);
        else temp.position.set(x+1.45+f*(1.56*d-.42),-.74+sin(f*PI)*(.54+d*.59),z+.9*grid(i,1));
        temp.rotation.set(0,0,-.31);temp.scale.set(r,r*(i<131?2+f*4:1.4),r);temp.updateMatrix();water.setMatrixAt(i,temp.matrix);
      }
      water.instanceMatrix.needsUpdate=true;
    });
    pole(x,cy,z,.328,2.04,.328,0x482d20,0,PI/2);
    for(const side of [-1,1]){
      const v=z+side*.704;
      for(const s of [-1,1]){
        const px=x+s*.99;
        pole(px,-.75,v,.33,1.83,.33,0x5f3c23);
        beam(xyz(px,-.38,v),xyz(x,cy+.09,v),.178,wood,'box');
        for(let k=0;k<3;k++)pole(px,.036-k*.06,v,.358,.036,.358,honey);
      }
      box(x,.002,v,2.49,.166,.212,0x633c28);box(x,cy-.17,v,.79,.194,.272,0x7e4c2d);
      pole(x,cy,v+side*.18,.443,.104,.443,brass,0,PI/2);
      pole(x,cy,v+side*.238,.292,.079,.292,0x453523,0,PI/2);
    }
    for(const u of [x-2.38,x-4.23]){pole(u,.32,z,.224,2.87,.224,wood);box(u,1.6,z,.51,.185,.992,0x593626)}
    for(const side of [-1,1])box(x-3.68,1.86,z+side*.322,3.07,.305,.072,0x966436,0,0,.056);
    box(x-3.68,1.75,z,3.07,.076,.65,0x69452d,0,0,.056);
    for(let k=0;k<8;k++)box(x-2.42-.35*k,1.866-.019*k,z,.059,.294,.74,0x704325);
    for(let k=0;k<3;k++)beam(xyz(x-5.19,1.67,z+k*.092),xyz(x-5.33,.03,z+.05+k*.097),.064,0x92c9be,'pole');
  }
  wheel(10.93,-6.34);
  // Lacquer travel trunks. Build a single instanced mesh per loose case so
  // the inlay, corner plates and clasps stay attached when a wheel hits it.
  function parcel(x,z,s,angle){
    const paper=pick([0x85452e,0x32544c,0xa45230,0x6b3c2d]),tie=pick([0x663923,0x253c37,0x94291c]);
    const parts=[],gold=0xdeae57;
    function panel(c,x,y,z,w,h,d,rz=0){
      temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(0,0,rz);temp.updateMatrix();parts.push([temp.matrix.clone(),col(c)]);
    }
    panel(paper,0,-.133,0,1.12,.534,.867);panel(paper,0,.245,0,1.134,.197,.89);
    panel(0x3b2a22,0,.133,0,1.149,.058,.91);panel(gold,0,.174,0,1.15,.016,.912);
    for(const side of [-1,1]){
      panel(tie,side*.376,-.021,0,.079,.765,.921);
      for(const q of [-1,1]){
        panel(gold,side*.545,q*.337-.024,0,.063,.088,.91);
        panel(gold,side*.49,q*.337-.024,.45,.139,.088,.02);
        panel(0x492a1c,side*.375,q*.241,.467,.093,.065,.024);
        panel(gold,side*.375,q*.241,.482,.031,.033,.018);
      }
      panel(gold,.19*side,.365,0,.126,.066,.127);panel(ink,.158*side,.416,0,.052,.118,.073);
    }
    panel(0x442f25,0,.476,0,.376,.054,.084);panel(gold,0,.109,.472,.168,.168,.033,PI/4);
    panel(0x56351c,0,.109,.494,.078,.078,.024,PI/4);panel(brass,0,.049,.51,.071,.094,.028);
    const root=new T.Group(),trunk=batch(instanceLayout(geometries.box),paint,parts);root.add(trunk);
    root.position.set(x,.401*s,z);root.rotation.y=angle;root.scale.setScalar(s);yard.add(root);
    parcels.push({root,x,z,angle,s,vx:0,vz:0,vy:0,spin:0});
  }
  for(const p of [[3.84,2.43,.74,.46],[4.61,2.6,.72,-.21],[4.19,3.17,.52,.38],[-2.78,1.3,.83,.3],[-3.42,1.58,.61,.66],[-6.84,1.11,.77,-.33],[-7.56,1.46,.61,.23],[20.4,2.54,.7,.58],[19.89,1.2,.81,-.1]])parcel(...p);
  // 沙鸥: flat swept wing cards on a small body. The old blocky box wings read
  // as floating sticks when a bird was caught edge-on against the sky.
  const wingGeo=(()=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([
      0,0,.052, .35,.115,.119, .31,.103,-.092, 0,0,.052, .31,.103,-.092, 0,0,-.099,
      .35,.115,.119, .71,.042,-.155, .31,.103,-.092],3));
    g.computeVertexNormals();return g;
  })();
  const gullMat=new T.MeshLambertMaterial({color:0x59635f,side:T.DoubleSide});
  for(let j=0;j<6;j++){
    const gull=new T.Group(),wings=[];yard.add(gull);gull.scale.setScalar(.82);
    for(const side of [-1,1]){
      const wing=new T.Group();wing.scale.x=side;gull.add(wing);wings.push(wing);
      wing.add(new T.Mesh(wingGeo,gullMat));
    }
    // 沙鸥 as ink strokes over the mist, not cream chips.
    const body=new T.Mesh(geometries.ball,gullMat);body.scale.set(.125,.115,.49);body.position.set(0,-.023,.03);gull.add(body);
    air.push(t=>{const a=t*.18+j*1.14;gull.position.set(9+12*cos(a),4+1.18*sin(a*4)+j*.38,-13.2+7*sin(a));gull.rotation.y=-a;wings.forEach((o,i)=>o.rotation.z=(i?1:-1)*.42*sin(t*3.8+j))});
  }
  // A short flight starts among the ears of rice and carries over the inlet.
  const flock=new T.Group(),parchment=new T.MeshBasicMaterial({color:0xfff9df,side:T.DoubleSide}),beak=new T.MeshBasicMaterial({color:0xc29242});
  flock.name='白鹭';flock.visible=false;yard.add(flock);
  const neckGeo=new T.TubeGeometry(new T.CatmullRomCurve3([xyz(0,.02,.05),xyz(0,.05,.24),xyz(0,.145,.23),xyz(0,.17,.38)]),12,.034,6,false);
  for(let i=0;i<5;i++){
    const bird=new T.Group();flock.add(bird);
    const body=new T.Mesh(geometries.ball,parchment),head=body.clone(),bill=new T.Mesh(geometries.peak,beak);
    body.scale.set(.16,.145,.53);head.scale.set(.086,.088,.153);head.position.set(0,.17,.396);
    bill.rotation.x=PI/2;bill.scale.set(.046,.21,.046);bill.position.set(0,.17,.55);
    bird.add(body,head,bill,new T.Mesh(neckGeo,parchment));
    const wings=[-1,1].map(sign=>{const w=new T.Mesh(wingGeo,parchment);w.scale.set(sign,1,1.38);bird.add(w);return w});
    bird.userData.wings=wings;
  }
  air.push(t=>{
    flock.visible=t-birdsAt<8;if(!flock.visible)return;
    flock.children.forEach((bird,i)=>{
      const u=t-birdsAt-i*.127;bird.visible=u>0;if(!bird.visible)return;
      bird.position.set(3.94+i*.58+u*(.96+i*.31),.47+1.8*(1-exp(-u*2))+.67*u+sin(i*2.3+u*3)*.18,-9.8+i*.42+u*(1.74+.45*sin(i)));
      bird.rotation.set(-.67*exp(-u*1.75),.48+i*.081,.08*sin(u*3+i),'YXZ');
      bird.userData.wings.forEach((w,k)=>w.rotation.z=(k?1:-1)*(.32+.76*sin(u*10+i)));bird.scale.setScalar(.8*smooth((7.5-u)/2));
    });
  });
  const offerings=new T.Group();offerings.name='河灯';yard.add(offerings);
  const rim=new T.MeshLambertMaterial({color:0x753a23}),flame=new T.MeshBasicMaterial({color:new C(2.95,1.42,.38)});
  for(let i=0;i<4;i++){
    const raft=new T.Group(),g=canvas(256),text='平安喜乐'[i];offerings.add(raft);
    g.fillStyle='#ffb24f';g.fillRect(0,0,256,256);g.strokeStyle='#ab4421';g.lineWidth=9;g.strokeRect(9,9,238,238);
    g.fillStyle='#a13220';g.font='bold 161px KaiTi,serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,128,142);
    const mat=new T.MeshBasicMaterial({map:image(g),color:new C(2.1,1.64,1.3)});
    for(const [h,size,height,m] of [[.04,.55,.078,rim],[.285,.385,.45,mat],[.52,.434,.035,rim],[.542,.355,.02,flame]]){
      const piece=new T.Mesh(geometries.box,m);piece.position.y=h;piece.scale.set(size,height,size);raft.add(piece);
    }
    const glowLight=glow(1.75);glowLight.position.y=.28;raft.add(glowLight);
    const ring=new T.Mesh(new T.RingGeometry(.47,.49,40),new T.MeshBasicMaterial({color:0xffefa4,transparent:true,depthWrite:false}));
    ring.rotation.x=-PI/2;raft.add(ring);raft.userData.ring=ring;
  }
  air.push(t=>{
    offerings.visible=t-lightsAt<13;if(!offerings.visible)return;
    offerings.children.forEach((a,i)=>{
      const u=t-lightsAt-i*.49;a.visible=u>=0;if(!a.visible)return;
      const f=smooth(u/1.22),drift=max(0,u-1.22);
      a.position.set(sendX+(12.84-sendX)*f+.68*i+.24*sin(t+i),1.42-2.22*f+.75*sin(f*PI)+.036*sin(t*3+i),1.1-3.93*f-.48*drift);
      a.rotation.set(.036*sin(2*t+i),.41+.53*sin(u+i*.73),.023*cos(t*2));a.scale.setScalar(smooth(u/.33)*smooth((11-u)/2));
      const ring=a.userData.ring;ring.visible=f>.99;ring.scale.setScalar(.7+u%1.35);ring.material.opacity=.53*(1-(u%1.35)/1.35);
    });
  });
  function act(id,t,x){
    if(id==='orange')updateOuter.fly(t);
    if(id==='rice')birdsAt=t;
    if(id==='wheel')releaseAt=t;
    if(id==='bridge'){lightsAt=t;sendX=x}
  }
  // Give distant crowns and balusters a cheaper silhouette. The artist's full
  // geometry remains intact for close-ups, including the shadow pass.
  const farGeometry=new Map([[geometries.ball,new T.IcosahedronGeometry(.5,0)],
    [geometries.pole,new T.CylinderGeometry(.5,.5,1,6)],[geometries.twig,new T.CylinderGeometry(.36,.54,1,5)]]);
  const sectors=[],frustum=new T.Frustum(),projection=new T.Matrix4();
  function track(part){
    const box=new T.Box3().setFromObject(part).expandByScalar(.64);
    sectors.push({part,box,detail:part.geometry,far:farGeometry.get(part.geometry),casts:part.castShadow});
  }
  track(land);
  // Static instances already have world-space transforms. Keep the original
  // cells for visibility and LOD, but submit compatible visible cells together.
  const pools=[],poolGroups=[];
  function poolCells(){
    const byMaterial=new Map();
    for(const cell of sectors){
      const o=cell.part;
      if(!o.isInstancedMesh||o.matrixAutoUpdate||!o.instanceColor||o.material.transparent)continue;
      const key=o.geometry.id+':'+o.material.id;
      if(!byMaterial.has(key))byMaterial.set(key,[]);
      byMaterial.get(key).push(cell);
    }
    for(const cells of byMaterial.values()){
      if(cells.length<3)continue;
      const {part,detail,far,casts}=cells[0],capacity=cells.reduce((n,c)=>n+c.part.count,0);
      const group={dirty:true};poolGroups.push(group);
      // Once pooled, the source cell is never drawn again. Only its immutable
      // attribute data and culling state are needed by submitCells.
      for(const cell of cells){
        const source=cell.part;
        cell.pooled=group;yard.remove(source);
        cell.part={count:source.count,geometry:source.geometry,visible:source.visible,
          castShadow:source.castShadow,matrices:source.instanceMatrix.array,colors:source.instanceColor.array};
      }
      for(const geometry of far?[detail,far]:[detail])for(const shadow of casts?[true,false]:[false]){
        const mesh=new T.InstancedMesh(instanceLayout(geometry),part.material,capacity);
        mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
        mesh.castShadow=shadow;mesh.receiveShadow=part.receiveShadow;mesh.frustumCulled=false;
        mesh.visible=false;mesh.count=0;yard.add(mesh);
        // The pooled transforms are already in world space; only the instance
        // buffers change as the camera moves, never the identity of the parent.
        mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false;
        // Three renders shadows first. Keep the shadow-only suffix available
        // there, then draw just the camera-visible prefix in the colour pass.
        mesh.onBeforeRender=function(){this.count=this.userData.cameraCount};
        mesh.onAfterRender=function(){this.count=this.userData.fullCount};
        pools.push({mesh,geometry,cells,group,previous:[],offsets:new Int32Array(cells.length)});
      }
    }
  }
  function submitCells(){
    for(const {mesh,geometry,cells,group,previous,offsets} of pools){
      if(!group.dirty)continue;
      let cursor=0,n=0,start=-1,end=0,colorEnd=0;
      let cameraCount=0;
      for(let pass=0;pass<2;pass++)for(let i=0;i<cells.length;i++){
        const {part,inView}=cells[i];
        if(inView!==(pass===0)||!part.visible||part.geometry!==geometry||part.castShadow!==mesh.castShadow)continue;
        // A cell can change size without moving the rest of the batch.
        // Only reuse a resident block when both identity and offset match.
        if(previous[n]!==part||offsets[n]!==cursor){
          if(start<0)start=cursor;
          end=cursor+part.count;
          mesh.instanceMatrix.array.set(part.matrices,cursor*16);
          // Repeated roofs and foliage often share colours across cells.
          const src=part.colors,dst=mesh.instanceColor.array,base=cursor*3;
          let k=src.length;
          while(k&&src[k-1]===dst[base+k-1])k--;
          if(k){dst.set(src,base);colorEnd=base+k}
          previous[n]=part;offsets[n]=cursor;
        }
        cursor+=part.count;n++;
        if(inView)cameraCount=cursor;
      }
      mesh.userData.fullCount=cursor;mesh.userData.cameraCount=cameraCount;
      previous.length=n;mesh.count=cursor;mesh.visible=cursor>0;
      if(start>=0){
        const matrix=mesh.instanceMatrix,color=mesh.instanceColor;
        matrix.addUpdateRange(start*16,(end-start)*16);matrix.needsUpdate=true;
        if(colorEnd){color.addUpdateRange(start*3,colorEnd-start*3);color.needsUpdate=true}
      }
    }
    for(const group of poolGroups)group.dirty=false;
  }
  // Queue each static batch once during the desktop loading frame. Off-screen
  // vertices are still clipped by the camera; restore normal culling immediately.
  function primeSectors(){
    const restore=[];
    // The pier sign sits outside the streamed cells, behind the starting view.
    for(const node of signs)if(node.frustumCulled){
      restore.push([node,node.visible,node.castShadow,true]);node.frustumCulled=false;
    }
    for(const {part} of sectors){
      if(!part.parent)continue;
      const shown=part.visible;
      part.visible=true;
      part.traverseVisible(node=>{
        if(!node.isMesh&&node!==part)return;
        restore.push([node,node===part?shown:node.visible,node.castShadow,node.frustumCulled]);
        node.frustumCulled=false;
        if(!shown&&!node.customDepthMaterial)node.castShadow=false;
      });
    }
    return ()=>{for(const [node,visible,casts,culled] of restore.reverse()){node.visible=visible;node.castShadow=casts;node.frustumCulled=culled}};
  }
  function cull(eye,x,z){
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
    const m=eye.matrixWorldInverse.elements;
    for(const cell of sectors){
      const {part,box,detail,far,casts}=cell;
      const {min:a,max:b}=box;
      const dx=max(0,a.x-x,x-b.x),dz=max(0,a.z-z,z-b.z),dy=max(0,a.y-1,1-b.y);
      const d2=dx*dx+dy*dy+dz*dz;
      // Use the nearest corner in view depth, not radial distance. This keeps
      // wide views intact at the edges. Keep nearby off-screen shadow casters.
      const depth=-m[14]-m[2]*(m[2]<0?a.x:b.x)-m[6]*(m[6]<0?a.y:b.y)-m[10]*(m[10]<0?a.z:b.z);
      const near=d2<26*26;
      const shadow=casts&&d2<36*36,geometry=far&&d2>29*29?far:detail;
      if(cell.pooled){
        const inView=(near||depth<scene.fog.far)&&frustum.intersectsBox(box);
        const visible=near||inView;
        // A change can move a cell between both LOD and shadow batches.
        if(part.visible!==visible||visible&&(inView!==cell.inView||part.castShadow!==shadow||part.geometry!==geometry))cell.pooled.dirty=true;
        cell.inView=inView;part.visible=visible;
      }else part.visible=near||depth<scene.fog.far&&frustum.intersectsBox(box);
      if(casts)part.castShadow=shadow;
      if(far)part.geometry=geometry;
    }
    submitCells();updateOuter(time.value,dark.value,x,z);
  }
  // Partition large instance lists by location. Otherwise one far-away boat
  // or rock causes the whole village to be submitted from the next island.
  function flush(){
    const start=yard.children.length;
    vegetation(leafPos,leafCol,leafUV);vegetation(grassPos,grassCol,grassTip);
    leafPos.length=leafCol.length=leafUV.length=grassPos.length=grassCol.length=grassTip.length=0;
    for(const {geom,m,instances} of batches.values()){
      if(instances.length<1150){batch(geom,m,instances);continue}
      const cells=new Map();
      for(const item of instances){
        const a=item[0].elements,key=Math.round(a[12]/27)+32*Math.round(a[14]/27);
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(item);
      }
      for(const cell of cells.values())batch(geom,m,cell);
    }
    batches.clear();
    // These batches are baked in yard coordinates; wind lives in the shader.
    // Leave the articulated groups created by sector(draw) on normal updates.
    for(let i=start;i<yard.children.length;i++){
      const part=yard.children[i];track(part);
      part.matrixAutoUpdate=part.matrixWorldAutoUpdate=false;
    }
  }
  function sector(draw){
    flush();const start=yard.children.length;draw();
    for(let i=start;i<yard.children.length;i++)track(yard.children[i]);
    flush();
  }
  const standard=riverStandards(T,{yard,canvas,box,pole,ball,beam,xyz,shine,time});
  standard(-10.1,.58,4.8,-1,.14);standard(-.2,-1,4.78,1,.14);
  solid.push([-10.1,.58,.32],[-.2,-1,.32]);
  if(monument)farGeometry.set(monument.near.geometry,monument.far.geometry);
  const updateOuter=outer.build({yard,monument,box,ball,rock,pole,beam,xyz,tree,puff,moss,lime,coral,apricot,lantern,festoon,stick,span,pick,solid,canvas,grassPos,grassCol,grassTip,sign,flagstones,grid,sail,blade,decorate,stoneMat,sector,standard,willow,ginkgo,bamboo,blackPine,river,gallery,mineral,time});
  // 三潭印月 and 迎客松. The bay keeps the famous West Lake mark: three stone
  // lantern pagodas standing in the water, each a plinth, a drum with five lit
  // openings and a small 宝顶. They are placed after the survey, with the
  // random stream restored, so nothing that was already planted moves.
  {
    const keep=seed;
    const stone=0x66716a,stone2=0x7c857e,dark=0x2b322f,gilt=0xb99a63,lampc=0xffb877;
    function tideMoon(x,z,s){
      river.block(x,.2,z,.45,2.1*s,.45,0x484f4e);
      river.block(x,s,z,.7,.48,.7,0xffac49,0,true);
      // 三潭印月: a slim stone stem, a hollow drum with five warm openings, a
      // narrow 攒尖 cap and a 宝顶. Kept slender so it reads as a lake lantern,
      // not as a marquee.
      rock(x,-.9,z,.62*s,.5*s,.62*s,0x5d665f,0);
      pole(x,.02*s,z,.3*s,.92*s,.3*s,stone2);
      pole(x,.63*s,z,.48*s,.14*s,.48*s,stone);
      ball(x,1.0*s,z,.72*s,.74*s,.72*s,stone);
      for(let j=0;j<5;j++){
        const a=j*TAU/5+.32,ex=x+cos(a)*.345*s,ez=z+sin(a)*.345*s;
        ball(ex,1.0*s,ez,.17*s,.2*s,.045*s,lampc,PI/2-a,0,0,shine);
      }
      pole(x,1.36*s,z,.2*s,.09*s,.2*s,stone2);
      put('peak',x,1.52*s,z,.34*s,.24*s,.34*s,0x2b3232);
      ball(x,1.67*s,z,.1*s,.13*s,.1*s,gilt);
      shade(x,z,.9*s,.9*s,.28);
    }
    tideMoon(15.8,-4.8,1.06);tideMoon(13.9,-6.7,1.14);tideMoon(17.2,-7.0,1.0);
    lightAt(15.6,.9,-6.2,7,12,0xffb066);
    // 迎客松: a leaning trunk and one long level arm held out over the water.
    function guestPine(x,z,s,dir){
      const bark=0x46392d,side=xyz(cos(dir),0,sin(dir)),cross=xyz(-sin(dir),0,cos(dir));
      const at=(u,v,w)=>xyz(x+side.x*u+cross.x*v,w,z+side.z*u+cross.z*v);
      shade(x,z,s*.52,s*.44,.58);solid.push([x,z,.32]);
      let base=at(0,0,-.12);
      for(const [u,w,r] of [[.03,.34,.19],[.1,.62,.155],[.18,.9,.125],[.27,1.08,.1]]){
        const n=at(u*s,0,w*s);beam(base,n,r*s,bark);base=n;
      }
      let arm=base;
      for(const [u,w,dy] of [[.42,1.12,.02],[.78,1.08,.01],[1.16,1.04,-.02],[1.62,1.0,-.05]]){
        const n=at(u*s,span(-.07,.07)*s,w*s+dy*s);beam(arm,n,.055*s,bark);arm=n;
      }
      for(const [u,w] of [[.92,1.07],[1.24,1.03],[1.6,1.0]]){
        const p=at(u*s,0,w*s);cloud(p.x,p.y+s*.06,p.z,s*.235,coral);
      }
      const up=at(.3*s,0,1.2*s);cloud(up.x,up.y,up.z,s*.25,coral);
      const hi=at(.26*s,0,1.56*s);beam(base,hi,.045*s,bark);cloud(hi.x,hi.y,hi.z,s*.15,coral);
      // one low branch drooping over the rocks
      const low=at(.12*s,0,.5*s),tip=at(.62*s,.24*s,.34*s);
      beam(low,tip,.045*s,bark);cloud(tip.x,tip.y,tip.z,s*.13,lime);
    }
    guestPine(28.9,-6.3,2.25,0);
    // 太湖石: the pierced limestone scholar rock of Jiangnan courtyards. A
    // carved 石座 lifts it off the paving, then three weathered columns overlap
    // into one eroded mass with a waist and a leaning crown; dark throats and
    // moss caps give it the holes and age a scholar rock is chosen for.
    function taihu(x,z,s,ry){
      const a=cos(ry),b=sin(ry),p=(dx,dz)=>[x+(dx*a+dz*b)*s,z+(-dx*b+dz*a)*s];
      const dk=0x33403a,mid=0x58665e,lite=0x6f7b72;
      const col=(dx,dz,cy,w,h,d,c,rx=0,rz=0)=>{const q=p(dx,dz);put('rock',q[0],cy*s,q[1],w*s,h*s,d*s,c,ry,rx,rz,stoneMat)};
      const lump=(dx,dz,cy,w,h,d,c)=>{const q=p(dx,dz);ball(q[0],cy*s,q[1],w*s,h*s,d*s,c,ry,0,0,stoneMat)};
      put('box',x,.1*s,z,1.06*s,.2*s,1.06*s,0x8a8579,ry,0,0,stoneMat);
      put('box',x,.235*s,z,.88*s,.07*s,.88*s,0x9a9488,ry,0,0,stoneMat);
      col(0,0,.62,1.04,1.06,.94,mid,.05,.03);
      col(-.07,.05,1.28,.74,.66,.68,lite,-.09,-.06);
      col(.04,-.05,1.66,.52,.5,.48,mid,.12,.08);
      col(-.02,.02,1.9,.28,.26,.26,lite,-.15,.12);
      // pierced throats: dark hollows front and side, so the mass reads as rock
      // you can see through rather than as a boulder
      lump(.02,.34,.72,.4,.42,.16,dk);
      lump(.34,-.06,1.06,.16,.36,.3,dk);
      lump(-.3,.1,1.42,.14,.28,.24,dk);
      for(const [dx,dz,cy,w,h,c] of [[-.22,-.16,1.04,.3,.09,0x44543f],[.2,.1,1.5,.24,.08,0x3c4a37],[.02,-.14,.44,.26,.08,0x44543f]]){
        const q=p(dx,dz);ball(q[0],cy*s,q[1],w*s,h*s,w*.8*s,c,0,0,0,stoneMat);
      }
      shade(x,z,1.24*s,1.1*s,.62);solid.push([x,z,.44*s]);
    }
    // Set on the grass verge beside the walkway, clear of the road the van and
    // the auto tour drive out of the courtyard: at the old paving spot it sat
    // dead on that line and stopped both of them.
    taihu(3.2,-.6,1.16,-.62);taihu(-8.15,1.45,.72,.3);
    // 竹筏: a Guilin bamboo raft — seven green poles lashed over two crossbars,
    // a 蓑衣渔翁 punting from the stern and one red lantern at the bow.
    function bambooRaft(x,z,ry,s){
      const a=cos(ry),b=sin(ry),P=(dx,dz)=>[x+(dx*a+dz*b)*s,z+(-dx*b+dz*a)*s],y0=-.62;
      const cane=[0x7d8a52,0x8e9a5e,0xa3ad6b];
      for(let j=0;j<7;j++){
        const q=P((j-3)*.2,0);
        box(q[0],y0,q[1],.19*s,.11*s,3.5*s,cane[j%3],ry);
        box(q[0],y0+.06*s,q[1],.12*s,.012*s,3.44*s,0xb9c07e,ry);
      }
      for(const dz of [-1.18,1.14]){const q=P(0,dz);box(q[0],y0-.05*s,q[1],1.62*s,.075*s,.13*s,0x5f4a33,ry)}
      // bow plank lifted clear of the water, and the stern sweep
      {const q=P(0,1.72);box(q[0],y0+.02*s,q[1],.62*s,.075*s,.54*s,0x7a5c3b,ry,-.16)}
      const fx=P(0,-.86);
      box(fx[0],y0+.13*s,fx[1],.3*s,.26*s,.3*s,0x36424b,ry);
      put('peak',fx[0],y0+.42*s,fx[1],.78*s,.62*s,.78*s,0x9a8558,ry);
      ball(fx[0],y0+.78*s,fx[1],.21*s,.23*s,.21*s,0xa88b63);
      put('peak',fx[0],y0+.94*s,fx[1],.56*s,.2*s,.56*s,0xcdb98b,ry);
      ball(fx[0],y0+1.05*s,fx[1],.07*s,.06*s,.07*s,0x2f3a40);
      const ha=P(.26,1.9),hb=P(-.34,1.34);
      beam(xyz(ha[0],y0+1.9*s,ha[1]),xyz(hb[0],y0+.15*s,hb[1]),.055*s,0x8a6a3e);
      for(const sgn of [-1,1])beam(xyz(fx[0]+sgn*.2*s,y0+.44*s,fx[1]),xyz(ha[0]+sgn*.05*s,y0+.72*s,ha[1]),.04*s,0x9a8558);
      const lq=P(.2,-1.56);
      pole(lq[0],y0+.55*s,lq[1],.05*s,1.1*s,.05*s,0x6d5334);
      lantern(lq[0],y0+.9*s,lq[1],.42*s);
      lightAt(lq[0],y0+1.02*s,lq[1],6.6,11,0xffb066);
      shade(x,z,1.9*s,1.5*s,.42);
    }
    bambooRaft(15,-9.6,-.72,1.16);
    seed=keep;
  }
  flush();
  poolCells();
  // Culling uses world bounds captured at construction. Hidden groups have
  // no colour or shadow pass; refresh their entire subtree on re-entry.
  for(const root of yard.children)if(root.children.length){
    const update=root.updateMatrixWorld;
    let skipped=false;
    root.updateMatrixWorld=function(force){
      if(!this.visible){skipped=true;return}
      update.call(this,force||skipped);skipped=false;
    };
  }
  const particles=new T.BufferGeometry(),mot=[];
  for(const o of outer.islands)for(let j=0;j<382;j++)mot.push(o.x+span(-o.w,o.w),span(.42,3.84),o.z+span(-o.h,o.h));
  for(let i=0;i<440;i++)mot.push(span(-18,26),span(.42,3.84),span(-10,16));
  particles.setAttribute('position',new T.Float32BufferAttribute(mot,3));
  const mites=new T.Points(particles,new T.ShaderMaterial({uniforms:{time,dark},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time,dark;varying float v;void main(){float a=position.x*6.5+position.z*2.71;vec3 p=position+vec3(sin(time*.77+a),sin(time*.55+a)*.41,cos(time*.55+a)*.53);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      float range=length(mv.xyz),nearby=smoothstep(2.,8.,range)*(1.-smoothstep(14.,32.,range));
      gl_PointSize=clamp(128./max(.1,-mv.z),1.,12.);
      v=nearby*(.027+.55*dark)*pow(max(0.,sin(a+time*1.6)),4.);}`,
    fragmentShader:`varying float v;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.45,1.16,.56,v*(1.-smoothstep(.05,.5,d)));}`}));
  yard.add(mites);
  land.material.map.needsUpdate=true;
  return {yard,studio,boxPos,solid,parcels,allowed,surface,outer,horizon,act,cull,reflect:river.finish(),set beaconOn(on){beaconOn=on},water:(x,z)=>channel(x,z)>.1&&!onBridge(x,z)&&outer.deck(x,z)>2.78&&!outer.land(x,z),
    thinCrowns(low){for(const {g,thin} of crowns)g.setDrawRange(0,low?thin:Infinity)},
    groundHeight,primeSectors,warmPaving(renderer){for(const texture of pavingTextures)renderer.initTexture(texture)},
    swim(s){wake.value.set(s.x,s.z,s.yaw+(s.speed<0?PI:0),s.form==='orca'?clamp(abs(s.speed)/9)*clamp(1-s.y*1.7):0)},
    path:(x,z)=>x<-22||z>17||z<-16||x>32||x>15&&z>10?outer.road(x,z)-2.5:path(x,z),time,dark,lightAt,step(t,n,x,z){
    time.value=t;dark.value=n;shine.color.setScalar(1.5+n*4.3);
    for(const [l,p] of lamps)l.intensity=p*(.035+n);
    for(const f of air)f(t,n);
  }};
}

// The river sees a single, low-detail mirrored mesh. Bake it alongside the
// survey so every landing, hull and lamp lines up when the camera turns.
function riverMirror(T,col,dark){
  const points=[],colors=[],indices=[],target=new T.WebGLRenderTarget(1,1);
  function point(x,y,z,c,lamp=false){
    points.push(x,-.85-Math.max(0,y+.85),z);
    const tint=col(c);colors.push(tint.r,tint.g,tint.b,lamp?1:0);
  }
  function block(x,y,z,w,h,d,c,a=0,lamp=false){
    const n=points.length/3,u=Math.cos(a),v=Math.sin(a);
    for(const dy of [-h/2,h/2])for(const [dx,dz] of [[-w,-d],[w,-d],[w,d],[-w,d]])
      point(x+(dx*u+dz*v)*.5,y+dy,z+(dz*u-dx*v)*.5,c,lamp);
    for(let i=0;i<4;i++){
      const p=n+i,q=n+(i+1)%4;indices.push(p,q,p+4,p+4,q,q+4);
    }
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  function stone(x,y,z,w,h,d){
    const n=points.length/3;
    point(x,y+h*.52,z,0x3a4c46);
    for(const [dx,dz] of [[-w,-d],[w,-d],[w,d],[-w,d]])point(x+dx*.48,-.85,z+dz*.48,0x182b30);
    for(let i=0;i<4;i++)indices.push(n,n+1+i,n+1+(i+1)%4);
  }
  function panel(a,b,c,d,tint){
    const n=points.length/3;
    for(const p of [a,b,c,d])point(p.x,p.y,p.z,tint);
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  function finish(){
    const g=new T.BufferGeometry(),mirror=new T.Scene();mirror.name='倒影';
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('pigment',new T.Float32BufferAttribute(colors,4));g.setIndex(indices);
    points.length=colors.length=indices.length=0;
    const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{dark},
      vertexShader:`attribute vec4 pigment;varying vec4 wash;uniform float dark;
        void main(){
          vec4 v=modelViewMatrix*vec4(position,1.);
          float opacity=1.-smoothstep(24.,53.,-v.z);
          vec3 tint=pigment.rgb*mix(.62-.51*dark,1.1+2.9*dark,pigment.a);
          wash=vec4(min(tint,vec3(1.))*opacity,opacity);gl_Position=projectionMatrix*v;
        }`,fragmentShader:`varying vec4 wash;void main(){gl_FragColor=wash;}`});
    mirror.add(new T.Mesh(g,m));
    mirror.updateMatrixWorld(true);mirror.matrixWorldAutoUpdate=false;
    return (renderer,eye,w,h,scale)=>{
      target.setSize(Math.ceil(w*scale),Math.ceil(h*scale));
      renderer.setRenderTarget(target);renderer.render(mirror,eye);
    };
  }
  return {block,stone,panel,finish,texture:{value:target.texture}};
}
