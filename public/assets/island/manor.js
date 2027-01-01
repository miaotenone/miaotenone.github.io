// Resolve alongside the dynamically loaded script, also on a subpath deployment.
const manorSource=typeof document!=='undefined'&&document.currentScript?.src;

// Local metres; the coast owns the lawn and the survey owns all walk surfaces.
function makeManor(T,estate,environment,print){
  const root=new T.Group(),{sin,cos,PI,hypot}=Math,half=PI/2;
  root.name='大鱼之家';
  let seed=72341;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rand()*a.length)];
  const {opening,lintel,gateZ}=estate;
  const wood=0x774231,beam=0x482c23,cedar=0xaa6840,ink=0x293036,tile=0x42494c,
    lime=0xf3efe2,stone=0x858681,brass=0xd6a358,paper=0xf2deae,jade=0x68928a;
  const both=[-1,1],slabs=[0xa8a79e,0xaaa99e,0x999d98,0xb0ada4],boards=[wood,0x734532,0x794f39,0x724834];

  // The paper shades and small painted details share a fine grain.
  const grains=new Uint8Array(256*256*4);
  for(let i=0;i<65536;i++){
    const u=i%256,v=i>>8,n=Math.min(255,222+rand()*24+9*sin(v*.13+sin(u*.08))+6*cos(u*.26+sin(v*.15))-(rand()<.022?44:0));
    grains.set([n,n,n,255],4*i);
  }
  function texture(bytes){
    const map=new T.DataTexture(bytes,256,256);
    map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
    return map;
  }
  const matte=new T.MeshLambertMaterial({map:texture(grains)});
  const glow=new T.MeshLambertMaterial({emissive:0xff7733}),silk=new T.MeshLambertMaterial({map:matte.map,emissive:0xffae59});
  const woods=new Set([beam,cedar,...boards]);
  // Two bytes per m³: warm lamplight and the visible share of the sky.
  const width=128,height=14,depth=88,corner=new T.Vector3(-64,-2,-40);
  const lightBytes=new Uint8Array(2*width*height*depth),dimmer={value:0};
  const openings=[];
  function bakeSkylight(){
    for(let i=1;i<lightBytes.length;i+=2)lightBytes[i]=255;
    for(const room of estate.buildings){
      const windows=openings.filter(p=>Math.abs(p.x-room.x)<=room.w/2&&Math.abs(p.z-room.z)<=room.d/2);
      for(let x=room.x-room.w/2;x<=room.x+room.w/2;x++){
        for(let z=room.z-room.d/2;z<=room.z+room.d/2;z++){
          for(let y=0;y<=room.h;y++){
            let light=.18;
            for(const p of windows){
              const dx=Math.max(0,Math.abs(x-p.x)-p.w),dz=Math.max(0,Math.abs(z-p.z)-p.d);
              const dy=Math.max(0,Math.abs(y-p.y)-p.h);
              light+=p.transmission/(1+.39*(dx*dx+dz*dz+dy*dy))**1.55;
            }
            const index=((z-corner.z)*height+y-corner.y)*width+x-corner.x;
            lightBytes[2*index+1]=255*Math.min(1.12,light)/1.12;
          }
        }
      }
    }
  }
  function bounce(x,y,z,r){
    x-=corner.x;y-=corner.y;z-=corner.z;
    for(let k=Math.max(0,Math.ceil(z-r));k<=z+r&&k<depth;k++){
      for(let j=Math.max(0,Math.ceil(y-r));j<=y+r&&j<height;j++){
        for(let i=Math.max(0,Math.ceil(x-r));i<=x+r&&i<width;i++){
          const index=2*((k*height+j)*width+i);
          const weight=Math.max(0,1-((x-i)**2+(y-j)**2+(z-k)**2)/(r*r));
          lightBytes[index]=Math.max(lightBytes[index],255*weight*weight);
        }
      }
    }
  }
  const lightField=new T.Data3DTexture(lightBytes,width,height,depth);
  lightField.format=T.RGFormat;lightField.minFilter=lightField.magFilter=T.LinearFilter;lightField.needsUpdate=true;
  matte.onBeforeCompile=shader=>{
    const offset=corner.clone().addScalar(-.5);offset.x+=estate.origin;
    Object.assign(shader.uniforms,{lightField:{value:lightField},fieldOrigin:{value:offset},dimmer});
    shader.fragmentShader=`uniform highp sampler3D lightField;
      uniform vec3 fieldOrigin;
      uniform float dimmer;
    `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      vec3 world=cameraPosition-vViewPosition*mat3(viewMatrix);
      vec3 uvw=(world-fieldOrigin)/vec3(textureSize(lightField,0));
      vec2 light=texture(lightField,uvw).rg;
      // A little reflected light from the plaster softens dark woodwork.
      vec3 bounce=mix(diffuseColor.rgb,vec3(.52),.24)*vec3(1.06,.50,.155);
      totalEmissiveRadiance+=bounce*light.r*dimmer;`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        reflectedLight.indirectDiffuse*=light.g;`);
  };
  // R and B store the two tangent slopes, G is roughness. Start with neutral
  // samples so a slow image cannot delay entry or black out a whole room.
  function finish(name,file,metres,roughness,relief){
    const neutral=g=>{
      const map=new T.DataTexture(new Uint8Array([128,g,128,255]),1,1);
      map.needsUpdate=true;return map;
    };
    const flat=neutral(190);
    const m=new T.MeshStandardMaterial({name,roughness,map:neutral(128),normalMap:flat,roughnessMap:flat});
    m.normalScale.setScalar(relief);
    if(manorSource){
      const loader=new T.TextureLoader();
      for(const suffix of ['','-surface'])loader.load(new URL(file+suffix+'.webp',manorSource).href,map=>{
        map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.anisotropy=4;
        if(suffix){flat.dispose();m.normalMap=m.roughnessMap=map}
        else{m.map.dispose();m.map=map}
      });
    }
    m.onBeforeCompile=shader=>{
      matte.onBeforeCompile(shader);
      shader.uniforms.metres={value:metres};
      // Measure each face in local metres before rotation. The grain follows
      // the long edge of a board, including uprights and the ends of rafters.
      shader.vertexShader='uniform vec2 metres;varying float age;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
        vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 extent=abs(normal.x)>.7?size.zy:abs(normal.y)>.7?size.xz:size.xy;
        vec2 faceUv=(uv-.5)*extent;
        if(extent.y>extent.x)faceUv=vec2(faceUv.y,-faceUv.x);
        vec3 centre=instanceMatrix[3].xyz;
        vMapUv=faceUv/metres+fract(centre.xz*.437+centre.y*.361);
        vNormalMapUv=vRoughnessMapUv=vMapUv;
        age=1.-smoothstep(.02,.89,(instanceMatrix*vec4(position,1.)).y);`);
      shader.fragmentShader='varying float age;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`float grain=texture2D(map,vMapUv).g;
          diffuseColor.rgb*=max(.19,1.95*grain)*(1.-age*(.22+.29*(1.-grain)));`)
        .replace('#include <normal_fragment_maps>',`vec2 slope=texture2D(normalMap,vNormalMapUv).rb*2.-1.;
          // Mirroring flips the sample position, but not its tangent slopes.
          slope*=1.-2.*mod(floor(vNormalMapUv),2.);
          normal=normalize(tbn*vec3(slope*normalScale,1.));`);
    };
    return m;
  }
  const timber=finish('胡桃木','walnut',new T.Vector2(1,1),.68,.66);
  const plaster=finish('灰泥','plaster',new T.Vector2(1,1),1,.65);
  const paving=finish('青石','granite',new T.Vector2(.56,.85),.98,.98);
  const linen=finish('麻布','linen',new T.Vector2(.271,.271),1,.68);
  linen.side=T.DoubleSide;
  const glaze=new T.MeshStandardMaterial({roughness:.21});
  const metal=new T.MeshStandardMaterial({roughness:.32,metalness:.53});
  glaze.onBeforeCompile=metal.onBeforeCompile=matte.onBeforeCompile;
  const stones=new Set([stone,...slabs,0x78786e,0x76776f,0x888981]);
  function finishFor(c){
    if(woods.has(c))return timber;
    if(stones.has(c))return paving;
    if(c===lime)return plaster;
    if(c===brass)return metal;
    if(c===jade)return glaze;
    return matte;
  }
  const cube=new T.BoxGeometry(),pole=new T.CylinderGeometry(.5,.5,1,8),ball=new T.SphereGeometry(.5,9,6),
    rock=new T.DodecahedronGeometry(.5),leaf=new T.OctahedronGeometry(.5),cone=new T.ConeGeometry(.5,1,8);
  const leaves=matte.clone();
  leaves.map=islandCoast.canopy(T,(a,b)=>a+rand()*(b-a));
  leaves.alphaTest=.36;leaves.side=T.DoubleSide;
  const sprays=new T.BufferGeometry(),coords=[],uv=[];
  for(let i=0;i<3;i++){
    const a=i*PI/3;
    for(const [u,v] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
      const x=(u-.5)*1.33,y=(v-.5)*1.36;
      coords.push(x*cos(a)+.3*y*sin(a),y,x*sin(a)-.3*y*cos(a));uv.push(u,v);
    }
  }
  sprays.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  sprays.setAttribute('uv',new T.Float32BufferAttribute(uv,2));sprays.computeVertexNormals();
  leaves.onBeforeCompile=shader=>{
    matte.onBeforeCompile(shader);
    Object.assign(shader.uniforms,{wind:islandCoast.wind,time:islandCoast.time});
    // Displace in metres after the instance transform. Adjacent sprays move
    // together while the small branches flex more than the trunk.
    shader.vertexShader='uniform float wind,time; varying vec3 blade;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      blade=(instanceMatrix*vec4(transformed,1.)).xyz;
      float sway=smoothstep(0.,6.,blade.y)*wind;
      float bend=sin(time*1.7+blade.z*.19)+.43*sin(time*3.1+blade.x*.78);
      blade.xz+=sway*vec2(.084*bend,.054*sin(time*2.7+blade.x*.67));
      vec4 mvPosition=modelViewMatrix*vec4(blade,1.);
      gl_Position=projectionMatrix*mvPosition;`);
    shader.fragmentShader='varying vec3 blade;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb*=1.07+.74*vMapUv.y;`)
      .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        normal=mat3(viewMatrix)*normalize(vec3(.21,1.,.18));`);
  };
  const up=new T.Vector3(0,1,0),obj=new T.Object3D(),tint=new T.Color(),cells=new Map();
  const interior=new T.Group();root.add(interior);
  let parent=root,planting=false;
  // Split static instances by garden cell, so that the shadow camera and the
  // walking camera can reject distant courts independently.
  function put(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,mat=finishFor(c)){
    if(planting&&(g===leaf||g===rock&&y>1)){g=sprays;mat=leaves}
    const key=[parent.id,Math.round(x/28),Math.round(z/28),g.id,mat.id].join('/');
    if(!cells.has(key))cells.set(key,{g,mat,parent,items:[]});
    obj.position.set(x,y,z);obj.scale.set(w,h,d);
    if(rx.isQuaternion)obj.quaternion.copy(rx);else obj.rotation.set(rx,ry,rz,'YXZ');
    obj.updateMatrix();cells.get(key).items.push([obj.matrix.clone(),c]);
  }
  const box=(...a)=>put(cube,...a),orb=(...a)=>put(ball,...a),rod=(...a)=>put(pole,...a);
  function span(c,a,b,r,g=pole){
    const axis=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    put(g,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,axis.length(),r,new T.Quaternion().setFromUnitVectors(up,axis.normalize()));
  }
  function post(x,z,h){
    rod(wood,x,h/2,z,.31,h,.31);rod(stone,x,.19,z,.52,.38,.52);
    rod(ink,x,.41,z,.4,.08,.4);rod(brass,x,h-.42,z,.34,.055,.34);
    box(beam,x,h-.18,z,.62,.22,.62);
  }
  // A bent two-pitch section. Each course has a dark fascia, exposed rafter
  // tails and half-round grey cover tiles ending in a teardrop at the eave.
  function roof(x,z,w,d,h){
    const reach=d/2+1.05,rise=reach*.39,top=h+rise;
    for(const k of both){
      for(const [a,b,ya,yb] of [[0,.63,top,h+.23*rise],[.63,1,h+.23*rise,h]]){
        const run=(b-a)*reach,len=hypot(run,ya-yb),pitch=k*Math.atan2(ya-yb,run);
        const y=(ya+yb)/2,cz=z+k*(a+b)*reach/2;
        box(beam,x,y-.115,cz,w,.21,len+.03,pitch);
        box(ink,x,y+.01,cz,w,.11,len+.04,pitch);
        const count=Math.ceil(w/.32);
        for(let i=0;i<count;i++){
          const u=x+w*((i+.5)/count-.5);
          rod(pick([tile,0x3e4549,0x515657]),u,y+.09,cz,.155,len+.07,.155,half+pitch);
          if(b===1)box(wood,u,h-.23,z+k*(reach-.28),.105,.15,.65,pitch);
        }
        for(let j=1;j<len/.48;j++)box(tile,x,ya+.068+(yb-ya)*j*.48/len,z+k*(a*reach+run*j*.48/len),w,.04,.053,pitch);
      }
      box(beam,x,h-.33,z+k*(reach-.5),w,.23,.22);
      box(cedar,x,h-.27,z+k*(reach-.61),w,.065,.52);
    }
    for(const k of both){
      box(tile,x+k*w/4,top+.14,z,w/2,.35,.36);
      rod(ink,x+k*w/4,top+.36,z,.28,w/2,.28,0,0,half);
      span(ink,[x+k*(w/2-.58),top+.34,z],[x+k*(w/2+.18),top+.71,z],.23);
    }
  }
  // A local wall frame: u follows the facade, positive offset is outdoors.
  function facade({x,z,w,h,side,k,door,screen,view}){
    const wall=(c,u,y,a,b,t=.3,o=0,m)=>side?box(c,x+k*o,y,z+u,t,b,a,0,0,0,m):box(c,x+u,y,z+k*o,a,b,t,0,0,0,m);
    const start=door?opening:0,bay=w/2-start,low=.9,high=h-.94;
    function aperture(mid,y,span,rise,transmission){
      if(screen)return;
      openings.push({x:side?x:x+mid,z:side?z+mid:z,y,h:rise/2,w:side?0:span/2,d:side?span/2:0,transmission});
    }
    if(door){
      aperture(0,lintel/2,opening*2,lintel,1.15);
      wall(lime,0,(lintel+h)/2,2*opening,h-lintel);
      wall(beam,0,lintel+.16,4.42,.32,.56);wall(cedar,0,lintel+.36,4.66,.085,.64);
      for(const j of both){
        wall(wood,j*(opening+.16),lintel/2,.32,lintel,.5);
        wall(stone,j*(opening+.16),.19,.37,.38,.56);
        wall(brass,j*(opening+.16),lintel-.19,.34,.038,.53);
      }
    }
    for(const j of both){
      const mid=j*(start+bay/2),span=bay*(view?.94:screen?.79:.69),cy=(low+high)/2;
      aperture(mid,cy,span,high-low,view?1.1:.93);
      wall(screen?wood:lime,mid,low/2,bay,low);wall(screen?wood:lime,mid,(high+h)/2,bay,h-high);
      wall(screen?beam:stone,mid,.21,bay,.42,.36);wall(ink,mid,.44,bay,.06,.39);
      if(!screen)for(let i=0;i<Math.floor(bay/.56);i++){
        const u=j*(start+.28+i*.56);
        wall(pick([stone,0x78786e,0x76776f,0x888981]),u,.29,.546,.19,.37);
        if(i%3===1)wall(0x657247,u,.064,.43,.072,.38);
      }
      for(const a of both){
        if(view&&a===-j)continue;
        wall(screen?beam:lime,mid+a*(bay+span)/4,cy,(bay-span)/2,high-low);
        wall(wood,mid+a*span/2,cy,.16,high-low,.36);
      }
      for(const y of [low,high])wall(beam,mid,y,span+.37,.14,.43);
      const n=Math.ceil(span/1.12),b=span/n;
      for(let i=0;i<n;i++){
        const u=mid+span*((i+.5)/n-.5);
        // Warm paper at the sides, an open central light for borrowed views.
        if(screen||!view&&(i===0||i===n-1))wall(paper,u,cy,b,high-low,.025,0,silk);
        if(view&&Math.abs(u)<1.24)continue;
        if(i)wall(wood,u-b/2,cy,.089,high-low,.19);
        for(const a of both){
          wall(cedar,u+a*b*.33,high-.33,.041,.65,.11);
          wall(wood,u+a*b*.19,high-.48,.04,.31,.12);
          wall(wood,u+a*b*.33,cy-.32,.039,high-low-.65,.091);
        }
        for(const y of [high-.33,high-.65,low+.34])wall(wood,u,y,b,.053,.115);
      }
    }
    wall(beam,0,h-.27,w,.31,.44);wall(cedar,0,h-.48,w,.08,.39);
  }
  function gable(x,z,d,h,k){
    const r=d/2+.42;
    for(let i=-2;i<=2;i++){
      const l=Math.abs(i),cz=z+i*r*.4,H=(d/2+1.05)*(.45-.115*l)+.62,len=r*.4;
      box(lime,x,h+H/2,cz,.4,H,len);
      box(stone,x,h+H-.21,cz,.49,.095,len+.02);
      box(ink,x,h+H,cz,.73,.16,len+.23);
      for(const a of both)box(tile,x+a*.2,h+H+.14,cz,.48,.12,len+.26,0,0,-a*.32);
      if(i){
        const dir=Math.sign(i),end=cz+dir*len/2;
        box(ink,x,h+H+.18,end,.69,.44,.23);
        box(tile,x,h+H+.41,end,.78,.14,.45,-dir*.34);
        box(stone,x+k*.21,h+H-.48,end-dir*.24,.075,.43,.32);
      }
    }
  }
  function floor(x,z,w,d,y,plank){
    // A room-wide triangle clipped at the eye can bleed through the paving
    // on SwiftShader. Join short panels under the tiles.
    const cols=Math.ceil(w/1.65),rows=Math.ceil(d/1.65);
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      box(plank?beam:stone,x+w*((j+.5)/cols-.5),y-.102,z+d*((i+.5)/rows-.5),w/cols,.18,d/rows);
    }
    const n=Math.ceil(d/(plank?.29:.73)),m=Math.ceil(w/(plank?3.6:1.19));
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)box(pick(plank?boards:slabs),x+w*((j+.5)/m-.5),y-.017,z+d*((i+.5)/n-.5),w/m-.016,.034,d/n-.014);
  }
  for(const wall of estate.walls)if(!wall.gate)facade(wall);
  bakeSkylight();
  for(const {x,z,w,d,h} of estate.buildings){
    floor(x,z,w,d,.023,true);
    for(const k of both){
      gable(x+k*w/2,z,d,h,k);
      box(wood,x,h-.58,z+k*(d/2-.5),w,.32,.33);
      box(wood,x+k*w*.29,h-.39,z,.34,.46,d);
    }
    for(let i=1;i<9;i++)box(wood,x+w*(i/9-.5),h-.15,z,.13,.15,d);
    roof(x,z,w+.05,d,h);
  }
  // Brush strokes rather than a web font: the plaque is legible before fonts
  // load and on devices without a CJK typeface. +Z is the front of the gate.
  box(beam,0,3.55,gateZ+.33,3.66,1.03,.22);
  for(const k of both){
    box(brass,0,3.55+k*.46,gateZ+.45,3.51,.025,.04);
    box(brass,k*1.75,3.55,gateZ+.45,.025,.92,.04);
  }
  const glyphs=[
    [[[12,37],[87,34]],[[50,7],[48,39],[42,57],[31,74],[8,90]],[[50,36],[61,59],[75,77],[93,86]]],
    [[[38,5],[28,22],[10,37]],[[33,16],[67,15],[51,34]],[[24,35],[26,74]],[[24,35],[78,32],[76,73]],[[50,35],[50,70]],[[26,53],[76,51]],[[26,71],[76,69]],[[9,89],[91,86]]],
    [[[42,7],[55,20]],[[22,36],[73,32],[48,57],[24,74]],[[8,86],[25,73],[42,77],[63,85],[94,85]]],
    [[[45,5],[52,15]],[[16,17],[10,33]],[[16,20],[87,17],[81,30]],[[27,34],[74,32]],[[47,34],[33,43],[13,51]],[[40,40],[51,51],[57,67],[56,84],[49,92],[39,85]],[[47,50],[31,61],[13,68]],[[53,62],[34,77],[10,86]],[[78,42],[57,58]],[[57,56],[71,74],[92,84]]]
  ];
  glyphs.forEach((paths,i)=>paths.forEach(path=>{
    const point=([a,b])=>[(i-1.5)*.81+(a-50)*.0076,3.55+(50-b)*.008,gateZ+.476];
    for(let j=1;j<path.length;j++)span(0xffd383,point(path[j-1]),point(path[j]),.054,cube);
  }));
  // Tile hood with upturned corners and stepped brackets over the lintel.
  for(let i=-13;i<=13;i++){
    const lift=.32*(i/13)**6;
    for(const k of both){
      box(ink,i*.24,4.44+lift,gateZ+.61*k,.245,.13,1.38,k*.32);
      rod(tile,i*.24,4.53+lift,gateZ+.61*k,.14,1.4,.14,half+k*.32);
      box(wood,i*.24,4.32+lift,gateZ+.61*k,.113,.12,1.35,k*.32);
    }
    rod(ink,i*.24,4.73+lift,gateZ,.28,.25,.28,0,0,half);
  }
  for(const j of both){
    for(let i=0;i<3;i++){
      box(wood,j*2.41,3.87+.15*i,gateZ+.4,.53+i*.24,.155,.91+i*.24);
      box(brass,j*2.41,3.88+.15*i,gateZ+.86+i*.12,.34+i*.24,.032,.025);
    }
    box(wood,j*(opening+.17),1.93,gateZ,.34,3.86,.49);
    box(lime,j*2.53,2.08,gateZ,.78,4.16,.38);
    box(lime,6.96*j,1.135,gateZ,8.08,2.27,.35);box(stone,6.96*j,.23,gateZ,8.08,.46,.46);
    box(ink,6.96*j,2.29,gateZ,8.24,.15,.73);
    for(let i=0;i<33;i++)rod(tile,j*(3+i*.25),2.4,gateZ,.139,.76,.139,half);
  }
  box(wood,0,(lintel+4.27)/2,gateZ,4.38,4.27-lintel,.45);
  function walk(x,z,w,d){floor(x,z,w,d,.014,false)}
  walk(0,19.9,4.64,29.8);walk(0,41.65,4.64,4.7);walk(0,-5,4.68,6);
  walk(0,-19.75,3.53,3.5);floor(0,-23.9,10,4.8,.025,true);
  walk(-23,1.5,6,3.2);walk(-24.9,16.35,2.25,26.5);
  for(const k of both){
    floor(k*5.67,-5.01,6.64,5.98,.019,true);floor(k*7.3,3.2,3.4,10.4,.019,true);
    walk(k*4.96,9.53,5.28,2.24);
  }
  // Continuous lean-to verandas: each post carries a knee brace and each
  // eave ends in a row of exposed rafters and glazed round tiles.
  for(const [x,z] of estate.posts){
    if(z>gateZ){post(x,z,3.88);continue}
    post(x,z,3.27);
    for(const k of both)span(cedar,[x,2.63,z],[x+(z< -5?k*.69:0),3.19,z+(z< -5?0:k*.69)],.115,cube);
  }
  box(beam,0,3.19,-5.68,18.4,.23,.21);
  box(ink,0,3.62,-6.72,18.58,.16,3.28,.26);
  for(let i=-36;i<=36;i++){
    rod(tile,i*.253,3.74,-6.72,.125,3.32,.125,half+.26);
    box(cedar,i*.253,3.47,-6.72,.094,.116,3.25,.26);
  }
  for(const k of both){
    box(beam,k*6.68,3.19,1.56,.21,.23,14.6);
    box(ink,k*7.68,3.58,1.56,3.17,.16,14.74,0,0,k*.22);
    for(let i=-28;i<=28;i++){
      rod(tile,k*7.68,3.7,1.56+i*.26,.125,3.23,.125,0,0,half+k*.22);
      box(cedar,k*7.68,3.45,1.56+i*.26,3.14,.11,.092,0,0,k*.22);
    }
  }
  for(const path of estate.paths)for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],dx=u-x,dz=v-z,len=hypot(dx,dz),a=Math.atan2(dx,dz);
    // Short panels keep the gravel grain consistent on long, straight runs.
    const panels=Math.ceil(len/4);
    for(let j=0;j<panels;j++){
      const t=(j+.5)/panels;
      box(0xb89a72,x+dx*t,.006,z+dz*t,4.54,.012,len/panels,0,a);
    }
    rod(0xb89a72,u,.006,v,4.54,.012,4.54);
    for(const k of both)for(let j=0;j<Math.floor(len);j++){
      const t=(j+.5)/Math.floor(len);
      box(pick(slabs),x+dx*t+k*2.19*cos(a),.015,z+dz*t-k*2.19*sin(a),.17,.03,len/Math.floor(len)-.02,0,a);
    }
  }

  // Wet stone revetment, a level granite bridge and a plank landing. Water
  // stays at the survey height; only the reflected light pattern drifts.
  const ripples=new Uint8Array(256*256*4);
  for(let i=0;i<65536;i++){
    const u=(i%256)*PI/128,v=(i>>8)*PI/128;
    const q=sin(v*9+sin(u*4+v*2))+cos(v*17+sin(u*7)+cos(v*5))+sin(u*3+v*3);
    const n=7*q+rand()*4+(q>2.42?42:0);
    ripples.set([55+n,108+n,105+n,255],4*i);
  }
  const waterMap=new T.DataTexture(ripples,256,256);
  waterMap.wrapS=waterMap.wrapT=T.RepeatWrapping;waterMap.colorSpace=T.SRGBColorSpace;
  waterMap.generateMipmaps=true;waterMap.minFilter=T.LinearMipmapLinearFilter;waterMap.magFilter=T.LinearFilter;waterMap.needsUpdate=true;
  const water=new T.MeshPhongMaterial({map:waterMap,specular:0x8da6a3,shininess:48});
  const pond=water.clone();
  // Mirror only the lanterns on the visible side of the bridge. The viewer's
  // ray meets their virtual images below the water, broken up by the ripples.
  pond.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{courtX:{value:estate.origin},dimmer});
    shader.fragmentShader=`uniform float courtX,dimmer;\n`+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      vec3 eye=vViewPosition*mat3(viewMatrix);
      vec2 surface=cameraPosition.xz-eye.xz-vec2(courtX,1.5);
      vec2 image=surface-eye.xz*(1.45/max(.05,eye.y));
      vec2 delta=image-sign(image)*vec2(1.67,2.8);
      float ripple=clamp(9.*(diffuseColor.g-.15),-1.,1.);
      vec2 axis=eye.xz/max(.01,length(eye.xz));
      vec2 blur=vec2(dot(delta,vec2(-axis.y,axis.x))+.13*ripple,dot(delta,axis));
      blur/=vec2(.14,.32)+min(10.,length(eye.xz))*vec2(.025,.26);
      float glint=exp(-dot(blur,blur))*(.06+.89*smoothstep(-.16,.45,ripple));
      totalEmissiveRadiance+=vec3(1.,.43,.12)*glint*dimmer;`);
  };
  let gauge,tidePreview='live',liveTide=environment?.sample().tide;
  estate.pools.forEach(({x,z,w,d},index)=>{
    const geo=new T.PlaneGeometry(w,d),uv=geo.attributes.uv;
    for(let i=0;i<4;i++)uv.setXY(i,uv.getX(i)*w/9,uv.getY(i)*d/7);
    const pool=new T.Mesh(geo,index?water:pond);
    pool.rotation.x=-half;pool.position.set(x,-.45,z);pool.receiveShadow=true;root.add(pool);
    if(index===2){gauge=pool;pool.position.y=-.73}
    for(const k of both){
      for(let i=0;i<w;i++)box(pick(slabs),x-w/2+i+.5,-.41,z+k*d/2,.99,.84,.34);
      for(let i=0;i<d;i++)box(pick(slabs),x+k*w/2,-.41,z+i-d/2+.5,.34,.84,.99);
    }
    const deck=estate.decks[index];
    floor(deck.x,deck.z,deck.w,deck.d,.032,index>0);
  });
  for(const k of both){
    const x=k*1.67;
    for(const z of [-1.3,4.3]){
      box(stone,x,.31,z,.27,1.04,.27);box(paper,x,1,z,.27,.37,.27,0,0,0,glow);
      for(const a of both)for(const b of both)box(beam,x+.135*a,1,z+.135*b,.024,.37,.024);
      box(ink,x,1.2,z,.45,.06,.45);box(stone,x,1.25,z,.28,.04,.28);
      bounce(x,1,z,3.2);
    }
    for(const y of [.12,.68])box(0xbab9ac,x,y,1.5,.16,.12,5.6);
    for(let j=1;j<14;j++)box(stone,x,.39,-1.3+j*.4,.12,.54,.085);
    box(wood,-29,.45,28+2.2*k,4.91,.83,.14);box(cedar,-29,.94,28+2.2*k,5,.12,.19);
    rod(beam,-31.29,.14,28+2.2*k,.27,2.2,.27);
    for(const u of [-31.2,-27.3])rod(wood,u,-.06,6.5+k*2.68,.29,1.41,.29);
  }
  // Graduated staff on the sightline from the sunset deck.
  box(beam,-36,.02,27.18,.22,2.05,.32);
  for(let i=0;i<=17;i++)box(i%5===0?0xc34b32:paper,-35.88,.91-i*.1,27.18,.024,.048,i%5===0?.31:.17);
  for(const [cx,cz,dx,dz] of [[4.2,3.4,.72,.91],[-4.16,-.58,.8,.89],[-3.73,3.52,1,.73],[-28.2,15,.59,4],[-40.9,-8,.6,8]]){
    for(let i=0;i<24;i++){
      const x=cx+(rand()*2-1)*dx,z=cz+(rand()*2-1)*dz,s=.25+rand()*.47;
      rod(pick([0x567242,0x768942,0x43735a]),x,-.425+rand()*.055,z,s,.024,s*.83,.09*rand(),rand()*PI);
      if(i%5)continue;
      const y=-.13+rand()*.47;
      rod(0x4e653d,x,(y-.45)/2,z,.022,y+.45,.022);
      for(let j=0;j<7;j++){
        const a=j*2*PI/7;
        orb(j%2?0xf6c5bd:0xe98f98,x+.079*sin(a),y,z+.079*cos(a),.091,.23,.089,.88,a);
      }
      orb(0xedb454,x,y+.055,z,.095,.095,.095);
    }
  }

  const shutter=new T.Group();
  const perch=estate.furniture.find(f=>f.id==='cat'),sill=estate.furniture.find(f=>f.id==='window');
  let cat,lastCat;
  // Fixed sources fade in by distance. The side houses share one light,
  // with a dark interval over the court before reassignment.
  const lights=[new T.PointLight(0xffd8a4,0,10,1.8),new T.PointLight(0xffbd84,0,9,1.8),
    new T.PointLight(0xffcc91,0,11,1.8),new T.PointLight(0xffc781,0,7,1.8)];
  root.add(shutter,...lights);
  function lightRoom(x,z,night){
    const power=.49+.51*night;
    function light(i,u,y,v,watts,reach=13){
      const l=lights[i];l.position.set(u,y,v);
      l.intensity=watts*power*(1-T.MathUtils.smoothstep(hypot(x-u,z-v),reach-5,reach));
    }
    light(0,-4.8,2.56,-14.3,17);
    light(1,6.45,1.46,-16.87,lit?6:0);
    if(x<0)light(2,-14.96,2.58,-1.84,18,12);
    else light(2,14.48,2.62,-.9,18,12);
    light(3,0,3.13,gateZ+.96,19,14);
  }

  parent=interior;
  const shadows=[];
  function rest(x,y,z,w,d=w){shadows.push([x,y+.0015,z,w,d])}
  function table(x,y,z,w,d){
    box(beam,x,y+.738,z,w,.1,d);
    for(let i=-1;i<=1;i++)box(cedar,x,y+.79,z+i*d/3,w+.012,.035,d/3-.002);
    for(const j of both){
      box(wood,x,y+.59,z+j*(d/2-.12),w-.2,.2,.1);
      box(beam,x,y+.76,z+j*d/2,w,.028,.024);
      box(cedar,x,y+.59,z+j*(d/2-.064),w-.54,.153,.019);
      box(beam,x,y+.59,z+j*(d/2-.052),w-.59,.107,.012);
      box(brass,x,y+.605,z+j*(d/2-.031),.133,.079,.023);
      put(handle,brass,x,y+.564,z+j*(d/2-.009),.11,.105,.085);
      for(const k of both){
        const u=x+k*(w/2-.16),v=z+j*(d/2-.12);
        box(wood,u,y+.36,v,.115,.72,.12);
        box(beam,u,y+.104,v,.134,.12,.14);box(brass,u,y+.159,v,.135,.012,.14);
        if(j===1)box(beam,u,y+.29,z,.071,.055,d-.25);
        span(wood,[u,y+.36,v],[u-k*.19,y+.53,v],.066,cube);
        rest(u,y+.045,v,.45);
      }
    }
  }
  // Throw the vessels from full sections, returning down the inner wall so
  // a camera above the table sees a real lip, glaze and a separate liquid.
  const turned=profile=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),36);
  const handle=new T.TorusGeometry(.38,.057,9,28),bowl=new T.CylinderGeometry(.5,.3,1,32);
  const pot=turned([[0,0],[.074,0],[.074,.015],[.103,.026],[.128,.058],[.132,.092],[.117,.126],[.09,.146],[.078,.154],[.079,.166],[0,.166]]);
  const cup=turned([[0,0],[.031,0],[.032,.009],[.043,.016],[.051,.035],[.057,.074],[.06,.081],[.059,.086],[.055,.086],[.05,.067],[.042,.031],[.028,.016],[0,.016]]);
  const lid=turned([[0,0],[.084,0],[.085,.006],[.057,.018],[.013,.024],[.021,.038],[.016,.046],[0,.048]]);
  const spout=turned([[.039,0],[.038,.031],[.028,.061],[.017,.13],[.022,.16],[.014,.16],[.009,.12],[.02,0]]);
  const dripper=turned([[.02,0],[.038,.008],[.101,.126],[.105,.129],[.098,.134],[.09,.124],[.024,.017],[.02,.014]]);
  const swan=new T.TubeGeometry(new T.CatmullRomCurve3([[0,0],[.084,.018],[.107,.09],[.156,.183],[.197,.185],[.213,.165]].map(([x,y])=>new T.Vector3(x,y,0))),28,.011,9,false);
  const band=new T.TorusGeometry(1,.021,6,32);
  const ring=(color,x,y,z,r)=>put(band,color,x,y,z,r,r,r,half,0,0,glaze);
  function tea(x,y,z){
    box(beam,x,y+.023,z,.81,.046,.49);
    for(let i=0;i<10;i++)box(cedar,x,y+.051,z-.203+.045*i,.77,.012,.039);
    for(const k of both)box(wood,x+.393*k,y+.061,z,.025,.025,.49);
    put(pot,jade,x-.18,y+.057,z,1,1,1);put(lid,jade,x-.18,y+.223,z,1,1,1);
    ring(brass,x-.18,y+.225,z,.084);ring(moss,x-.18,y+.079,z,.097);
    put(spout,jade,x-.09,y+.143,z,1,1,1,0,0,-.97);
    put(handle,jade,x-.301,y+.155,z,.193,.195,.21);
    rest(x-.18,y+.058,z,.39,.34);
    for(const k of both){
      const u=x+.207,v=z+k*.117;
      put(cup,0xfff4e0,u,y+.069,v,1,1,1,0,0,0,glaze);
      ring(moss,u,y+.144,v,.057);ring(jade,u,y+.15,v,.06);
      put(bowl,0xb46b1e,u,y+.13,v,.104,.014,.104,0,0,0,glaze);
      put(bowl,jade,u,y+.063,v,.154,.012,.154);
      rest(u,y+.058,v,.226);
    }
  }
  function coffee(x,y,z){
    box(moss,x,y+.016,z,.77,.031,.61,0,0,0,linen);
    put(pot,0x895333,x,y+.032,z,.91,1.09,.91,0,0,0,glaze);
    put(handle,wood,x+.11,y+.149,z,.183,.17,.16);
    put(bowl,paper,x,y+.22,z,.202,.019,.202,0,0,0,glaze);
    put(dripper,0xfff4d9,x,y+.229,z,1,1,1,0,0,0,glaze);
    for(let i=0;i<24;i++){
      const a=i*PI/12;
      span(paper,[x+cos(a)*.035,y+.235,z+sin(a)*.035],[x+.1*cos(a+.22),y+.353,z+.1*sin(a+.22)],.008);
    }
    put(bowl,0x4b2d21,x,y+.309,z,.145,.031,.145);
    rest(x,y+.032,z,.34);
    // Blackened gooseneck kettle with a turned handle and lidded bean tin.
    put(pot,ink,x-.226,y+.032,z+.16,.92,1.3,.92,0,0,0,metal);
    put(lid,brass,x-.226,y+.247,z+.16,.92,1,.92);
    put(handle,wood,x-.35,y+.177,z+.16,.17,.238,.17);
    put(swan,ink,x-.148,y+.11,z+.16,1,1,1,0,0,0,metal);
    rest(x-.226,y+.032,z+.16,.33);
    rod(jade,x+.245,y+.147,z-.136,.138,.235,.138);rod(cedar,x+.245,y+.28,z-.136,.143,.035,.143);
    ring(brass,x+.245,y+.25,z-.136,.07);
    rest(x+.245,y+.032,z-.136,.23);
    for(let i=0;i<7;i++){
      const a=i*2.4,u=x+.23+.063*cos(a),v=z+.125+.068*sin(a);
      orb(0x60351e,u,y+.044,v,.035,.02,.022,0,a);
      box(0x362017,u,y+.053,v,.028,.003,.003,0,a);
    }
  }
  function pastries(x,y,z){
    put(bowl,0xf3e0c7,x,y+.018,z,.39,.036,.39);
    ring(0x577581,x,y+.035,z,.188);rest(x,y,z,.54);
    for(let i=0;i<3;i++){
      const u=x+.097*cos(i*2.094),v=z+.097*sin(i*2.094);
      rod(0xb37841,u,y+.071,v,.14,.069,.14);orb(0xefbd6d,u,y+.107,v,.141,.039,.141);
      for(let j=0;j<5;j++)orb(0xd9954e,u+.038*cos(j*1.257),y+.124,v+.038*sin(j*1.257),.024,.012,.024);
    }
  }
  const bindings=[0x394b58,0x925549,0x657661,0x4b6367,0xb7814e,0x9f866a];
  // Each title occupies one column in a single sheet of cloth bindings.
  // Sweep the lettering around the spine, facing either the door or the aisle.
  const backcloth=[0x862925,0x862925,0x862925,0x862925,0x335469,0x22403e,0xb68249,0x8d534b,
    0x4a5965,0x394532,0x4e3544,0xce9f65,0x355464,0x6e803f,0x825148,0x34473c];
  const spines=[],titles=[],seams=[];
  function volume(title,x,y,z,w,h,side){
    const d=h*.72,c=backcloth[title],yaw=side?half:0;
    const pos=(u,v)=>side?[x-v,y+h/2,z-u]:[x+u,y+h/2,z-v];
    box(paper,...pos(0,d/2+.003),w-.007,h-.01,d-.006,0,yaw);
    for(const k of both)box(c,...pos(k*(w/2-.002),d/2),.004,h,d,0,yaw);
    for(let i=0;i<=6;i++){
      const u=i/6,start=spines.length/3;
      const [a,,b]=pos(w*(u-.5),-.009*sin(u*PI));
      spines.push(a,y,b,a,y+h,b);titles.push((title+.02+.96*u)/16,0,(title+.02+.96*u)/16,1);
      if(i>0)seams.push(start-2,start,start+1,start-2,start+1,start-1);
    }
  }
  function bindBooks(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(spines,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(titles,2));g.setIndex(seams);g.computeVertexNormals();
    const cloth=new T.MeshLambertMaterial({name:'书脊',color:0x69453a});
    cloth.onBeforeCompile=matte.onBeforeCompile;
    if(manorSource)new T.TextureLoader().load(new URL('bindings.webp',manorSource).href,map=>{
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
      cloth.color.setHex(0xffffff);cloth.map=map;cloth.needsUpdate=true;
    });
    put(g,0xffffff,0,0,0,1,1,1,0,0,0,cloth);
  }
  function shelf(x,y,z,w,d){
    // Paired book towers framing a reading lamp and a stack of loose volumes.
    for(const k of both){
      box(beam,x-w/2+.04,y+1.59,z+k*1.5,.06,3.18,.952);
      for(const u of [1.05,d/2-.06])box(beam,x,y+1.59,z+k*u,w,3.18,.115);
      for(let i=0;i<6;i++){
        const Y=y+.14+i*.52;
        box(wood,x,Y,z+k*1.5,w,.065,1);
        box(cedar,x+w/2-.01,Y+.013,z+k*1.5,.027,.025,.786);
        let next=1.121;
        for(let j=0;j<14;j++){
          const works=k<0&&i===2&&j<4;
          const width=works?.076:.042+.039*rand(),h=works?.364:.235+rand()*.148;
          if(next+width>1.882)break;
          const title=works?j:4+(i*7+j*5+(k+1)*2)%12;
          volume(title,x+w/2-.032-(works?0:.072*rand()),Y+.033,z+k*(next+width/2),width,h,true);
          next+=width+.002;
        }
      }
    }
    box(beam,x,y+3.21,z,w,.12,d);box(cedar,x,y+.76,z,w,.08,d);
    box(wood,x,y+.37,z,w-.08,.74,2.05);
    for(const k of both){
      box(cedar,x+w/2-.037,y+.404,z+k*.47,.059,.61,.92);
      box(wood,x+w/2-.003,y+.404,z+k*.47,.017,.544,.856);
      rod(brass,x+w/2+.022,y+.52,z+k*.089,.065,.053,.065,0,0,half);
      put(handle,brass,x+w/2+.046,y+.48,z+k*.089,.125,.12,.116,0,half);
    }
    paperLamp(x,y+.8,z-.44,.91);books(x,y+.8,z+.51);
  }
  function brushes(x,y,z){
    rod(jade,x,y+.15,z,.19,.3,.19);
    ring(moss,x,y+.297,z,.094);ring(brass,x,y+.03,z,.094);
    rod(ink,x,y+.30,z,.17,.004,.17);
    rest(x,y,z,.33);
    for(let i=-2;i<=2;i++){
      const a=[x+.068*i,y+.5+rand()*.1,z+.03*i];
      span(cedar,[x,y+.09,z],a,.022);put(cone,ink,a[0],a[1]+.044,a[2],.043,.108,.043,0,0,-i*.12);
    }
  }
  const flax=0xe8cea0,rust=0xad5137,moss=0x42695e,clay=0xc58954;
  // Flat-woven mats with a double selvedge, lozenges and knotted ends.
  function mat(x,y,z,w,d,c){
    box(c,x,y+.009,z,w,.018,d,0,0,0,linen);
    for(const k of both){
      for(const e of [.09,.19]){
        box(flax,x,y+.02,z+k*(d/2-e),w-2*e,.008,.028);
        box(flax,x+k*(w/2-e),y+.02,z,.028,.008,d-2*e);
      }
      for(let i=-3;i<=3;i++){
        box(clay,x+i*w*.104,y+.021,z+k*(d/2-.36),.17,.01,.17,0,PI/4);
        box(flax,x+i*w*.104,y+.028,z+k*(d/2-.36),.087,.007,.087,0,PI/4);
      }
      for(let i=0;i<28;i++)box(flax,x+w*((i+.5)/28-.5),y+.006,z+k*(d/2+.05),.035,.01,.11);
    }
  }
  const lampshade=turned([[.193,0],[.218,.045],[.23,.18],[.231,.38],[.218,.515],[.193,.56]]);
  const ricePaper=new T.MeshLambertMaterial({map:matte.map,emissive:0xff8f47,side:T.DoubleSide});
  ricePaper.onBeforeCompile=shader=>{
    shader.vertexShader='varying float drop;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n drop=position.y/.56;');
    shader.fragmentShader='varying float drop;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float ribs=1.-.16*pow(abs(cos(drop*52.)),14.);
      totalEmissiveRadiance*=ribs*(.25+1.4*sin(drop*3.14159))*diffuseColor.r;
      diffuseColor.rgb*=ribs;`);
  };
  const shade=ricePaper.clone();shade.onBeforeCompile=ricePaper.onBeforeCompile;
  function paperLamp(x,y,z,s=1,material=ricePaper){
    // The bedside lamp has a switched point light instead of a baked pool.
    if(material===ricePaper)bounce(x,y+.53*s,z,4.5);
    rest(x,y,z,.72*s);
    put(bowl,wood,x,y+.042*s,z,.39*s,.084*s,.39*s);
    ring(brass,x,y+.082*s,z,.194*s);
    rod(brass,x,y+.21*s,z,.052*s,.36*s,.052*s);
    put(lampshade,paper,x,y+.25*s,z,s,s,s,0,0,0,material);
    for(const k of both){
      put(bowl,beam,x,y+(.53+k*.28)*s,z,.42*s,.036*s,.42*s);
      ring(rust,x,y+(.53+k*.22)*s,z,.222*s);
    }
  }
  const silkLantern=turned([[.15,0],[.215,.028],[.278,.092],[.31,.19],[.315,.28],
    [.31,.37],[.278,.468],[.215,.532],[.15,.56]]);
  function lantern(x,y,z,s){
    bounce(x,y,z,5.7*s);
    rod(beam,x,y+.55*s,z,.036,.55*s,.036);
    put(silkLantern,0xea7836,x,y-.35*s,z,s,1.25*s,s,0,0,0,ricePaper);
    for(const k of both){
      put(bowl,beam,x,y+k*.37*s,z,.35*s,.09*s,.35*s,k<0?PI:0);
      ring(brass,x,y+k*.333*s,z,.19*s);
      ring(rust,x,y+k*.303*s,z,.228*s);
    }
    put(bowl,brass,x,y-.426*s,z,.177*s,.038*s,.177*s);
    orb(rust,x,y-.47*s,z,.095*s,.097*s,.095*s);
    for(let i=-3;i<=3;i++)span(i%2?0xb44221:0xce6134,[x+.006*i*s,y-.51*s,z],
      [x+.014*i*s,y-(.69-.01*cos(i*3))*s,z+.019*sin(i)*s],.015*s);
    ring(brass,x,y-.523*s,z,.032*s);
  }
  const vase=turned([[0,0],[.113,0],[.115,.021],[.159,.057],[.189,.118],[.198,.2],
    [.19,.256],[.171,.303],[.105,.362],[.073,.398],[.065,.46],[.078,.506],
    [.083,.513],[.081,.52],[.069,.52],[.065,.511],[.055,.46],[.063,.39],[.1,.34]]);
  const planter=turned([[0,0],[.29,0],[.29,.04],[.334,.08],[.374,.21],[.416,.51],
    [.457,.53],[.46,.565],[.442,.59],[.409,.59],[.399,.564],[.387,.47]]);
  // Curl the tip back and fold along the midrib, keeping the root at (0,0,0).
  const blade=new T.PlaneGeometry(1,1,2,6),bladePoints=blade.attributes.position;
  for(let i=0;i<bladePoints.count;i++){
    const v=bladePoints.getY(i)+.5,u=bladePoints.getX(i);
    const breadth=sin(PI*v)**.68;
    bladePoints.setXYZ(i,u*breadth+.08*sin(v*5),v,.69*v*v+.24*Math.abs(u)*breadth);
  }
  blade.computeVertexNormals();
  const petal=new T.MeshLambertMaterial({side:T.DoubleSide,map:matte.map});
  petal.onBeforeCompile=matte.onBeforeCompile;
  function blossom(x,y,z,s,color){
    const direction=rand()*2-1;
    for(let i=0;i<5;i++)put(blade,color,x,y,z,.071*s,.083*s,.047*s,-.31,direction,i*2*PI/5+.15,petal);
    orb(0xf2b348,x,y,z,.048*s,.048*s,.048*s);
  }
  function sprig(x,y,z,s,rooted=false){
    if(!rooted){
      put(vase,jade,x,y,z,s,s,s);
      ring(brass,x,y+.513*s,z,.083*s);ring(moss,x,y+.062*s,z,.164*s);
      put(bowl,0x356861,x,y+.396*s,z,.144*s,.014*s,.144*s,0,0,0,glaze);
      rest(x,y,z,.66*s);
    }
    for(const k of [-1,0,1]){
      const h=1.04+rand()*.41,lean=k*(.34+.24*rand())-.06;
      const p=u=>[x+s*(lean*u+.061*sin(u*7+k)*u),y+s*(.525+u*(h-.525)),z+s*u*(.09*cos(u*5+k)-k*.15)];
      let last=[x,y+.37*s,z];
      for(let i=0;i<=7;i++){
        const tip=p(i/7),[a,b,c]=tip;
        span(beam,last,tip,s*(.031-i*.003));last=tip;
        if(i<2)continue;
        const dir=i%2?-1:1;
        put(blade,i%2?moss:0x70824b,a,b,c,.082*s,.15*s,.061*s,.14,rand()*2-1,dir*1.08,petal);
        const tipBud=[a+dir*.061*s,b+.048*s,c+.042*s];
        span(beam,tip,tipBud,.009*s);
        if(rand()<.4)orb(0xc8604a,...tipBud,.045*s,.065*s,.046*s);
        else blossom(...tipBud,(.55+rand()*.4)*s,i%2?0xec806e:0xffd0b4);
      }
    }
  }
  function books(x,y,z){
    rest(x,y,z,.76,.53);
    for(let i=0;i<4;i++){
      const a=i*.085;
      box(paper,x,y+.042+i*.084,z,.462,.072,.31,0,a);
      for(const h of [.022,.058])box(0xc4a778,x,y+h+i*.084,z,.464,.002,.313,0,a);
      box(pick(bindings),x,y+.082+i*.084,z,.48,.016,.33,0,a);
      box(ink,x-.22,y+.045+i*.084,z+.22*sin(a),.052,.083,.33,0,a);
    }
  }
  function notebook(x,z){
    const sheet=new T.PlaneGeometry(.82,.56,40,3).rotateX(-half);
    const points=sheet.attributes.position;
    for(let i=0;i<points.count;i++){
      const u=Math.abs(points.getX(i))/.41;
      points.setY(i,.831+.065*(1-Math.exp(-u*8))*(1-u)+.003*sin(u*9+points.getZ(i)*5));
    }
    sheet.computeVertexNormals();
    const paperStock=new T.MeshLambertMaterial({color:0xfff6e0});
    if(manorSource)new T.TextureLoader().load(new URL('lakeside-pages.webp',manorSource).href,map=>{
      map.anisotropy=8;map.colorSpace=T.SRGBColorSpace;paperStock.map=map;paperStock.needsUpdate=true;
    });
    put(sheet,0xffffff,x,0,z,1,1,1,0,0,0,paperStock);
    box(0x454f54,x,.814,z,.85,.012,.59);
    box(paper,x,.823,z,.817,.009,.554);
    // The cut edge follows the two arches all the way into the binding.
    for(const k of both){
      const edge=new T.BufferGeometry(),vertices=[],faces=[];
      for(let i=0;i<=40;i++){
        const j=i+(k===1?123:0),a=points.getX(j),b=points.getZ(j);
        vertices.push(a,.826,b,a,points.getY(j),b);
        if(i){const q=2*i;faces.push(q-2,q,q+1,q-2,q+1,q-1)}
      }
      edge.setAttribute('position',new T.Float32BufferAttribute(vertices,3));edge.setIndex(faces);edge.computeVertexNormals();
      const cut=new T.MeshLambertMaterial({side:T.DoubleSide});
      put(edge,0xe6c994,x,0,z,1,1,1,0,0,0,cut);
    }
    box(0x973828,x+.033,.823,z+.345,.022,.004,.134,0,-.12);
    rest(x,.808,z,1.26,.88);
  }
  // Round off the seams and gather the fabric towards the four corners.
  const cushion=new T.SphereGeometry(.5,32,20);
  const puff=t=>Math.sign(t)*Math.pow(Math.abs(t*2),.52)*.5;
  const stuffing=cushion.attributes.position;
  for(let i=0;i<stuffing.count;i++){
    const u=puff(stuffing.getX(i)),v=puff(stuffing.getY(i)),h=puff(stuffing.getZ(i));
    const pinch=.84+.16*Math.abs(2*v)+.11*sin(u*49+h*13)*Math.abs(2*u*h);
    stuffing.setXYZ(i,u,v*pinch,h);
  }
  cushion.computeVertexNormals();
  const pillow=(c,x,y,z,w,h,d,tilt=0,yaw=0)=>put(cushion,c,x,y,z,w,h,d,tilt,yaw,0,linen);
  function bedLinen(x,z){
    // The top, folded border and throw share the same sag and quilting.
    // Drop down past the edges of the mattress, rather than cutting it off.
    const fall=t=>Math.max(0,t)**2;
    function cover(c,start,end,lift,rows){
      const g=new T.PlaneGeometry(2.44,end-start,88,rows),p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const u=p.getX(i),v=(start+end)/2-p.getY(i),a=Math.abs(u);
        const hem=Math.max(fall((a-1.01)/.21),fall((v-.84)/.21));
        const tuck=sin(11*u+1.3*sin(7*v))*sin(7*v-2*u);
        const seam=(cos(u*23)**12+cos(v*22)**12)*.009;
        const height=.774+lift+.019*tuck+.012*cos(7*u+v*2)-seam-.27*hem;
        p.setXYZ(i,u,height,v+.012*sin(u*6));g.attributes.uv.setXY(i,u,-v);
      }
      g.computeVertexNormals();put(g,c,x,0,z,1,1,1,0,0,0,linen);
    }
    cover(0x597e79,-.52,1.05,0,66);
    cover(0x9db4a1,-.47,-.218,.041,14);
    cover(clay,.462,.904,.03,20);
    for(const v of [.51,.553,.806,.849])cover(flax,v,v+.016,.036,1);
    pillow(0xa7bdad,x,.801,z-.34,2.34,.16,.27);
    for(const k of both){
      pillow(flax,x+k*.48,1.036,z-.811,.988,.68,.31,-.27,k*.045);
      pillow(0xfff3de,x+k*.54,.738,z-.619,1.02,.27,.49,.1,k*.073);
    }
    // Pleats converge on a narrow sash, then fan out into loose hems.
    const curtain=new T.PlaneGeometry(1,1,52,26),p=curtain.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=.5+p.getX(i),h=p.getY(i)*2.47,spread=h>0?.41:.19;
      const a=.28+spread*Math.pow(Math.abs(h/1.235),.71),fold=sin(u*PI*12+.35*cos(h*3+u));
      p.setXYZ(i,.145-a*u,h+.012*fold,.064*fold*(.47+.46*Math.abs(h))-.07*u);
      curtain.attributes.uv.setXY(i,u*.7,h);
    }
    curtain.computeVertexNormals();
    for(const k of both){
      put(curtain,0xf7d9af,x+k*1.061,1.45,z+.98,1,1,1,0,k<0?PI:0,0,linen);
      pillow(rust,x+k*1.045,1.45,z+.975,.394,.127,.211);
      rod(brass,x+k*.93,1.36,z+1.061,.043,.096,.043);
      put(cone,rust,x+k*.93,1.229,z+1.061,.08,.21,.08);
    }
  }
  function seat(x,y,z,w,d){
    box(wood,x,y+.37,z,w,.11,d);
    for(const k of both){
      box(cedar,x,y+.285,z+k*(d/2-.09),w-.13,.086,.06);
      for(const j of both)box(beam,x+j*(w/2-.105),y+.19,z+k*(d/2-.1),.098,.38,.098);
    }
  }
  function settle(x,y,z,w,d,side){
    const p=(u,v,h)=>side?[x+v,y+h,z+u]:[x+u,y+h,z+v];
    const pad=(c,u,v,h,a,b,t,tilt=0)=>box(c,...p(u,v,h),a,b,t,tilt,side?half:0);
    const length=side?d:w,depth=side?w:d;
    seat(x,y,z,w,d);
    pad(beam,0,-depth*.42,.75,length,.79,.11);
    pad(cedar,0,-depth*.42,1.14,length+.06,.068,.14);
    pillow(moss,...p(0,.04,.495),length-.13,.185,depth-.18,0,side?half:0);
    for(const k of both){
      pad(wood,k*(length/2-.06),0,.64,.12,.54,depth);
      pad(clay,k*(length/2-.06),0,.918,.13,.04,depth+.02);
      pillow(k<0?rust:flax,...p(k*length*.28,-.187,.819),.65,.57,.28,-.25,(side?half:0)+k*.08);
    }
  }
  function cupboard({id,x,z,y,w,d}){
    // The survey gives clearance to the tip of a flowering branch, not the
    // cabinet height. Only the open bookcase runs above the window sill.
    const top=id==='bookcase'?2.34:.89;
    const cabinet=id==='bookcase'?.88:top;
    box(beam,x,y+cabinet/2,z,w-.07,cabinet-.14,d-.06);box(cedar,x,y+top-.04,z,w,.08,d);
    const n=Math.round(w/.65);
    for(let i=0;i<n;i++){
      const u=x+w*((i+.5)/n-.5);
      box(wood,u,y+.46,z+d/2,w/n-.022,.7,.068);
      box(cedar,u,y+.46,z+d/2+.04,w/n-.14,.56,.019);
      rod(brass,u,y+.61,z+d/2+.076,.072,.062,.072,half);
    }
    if(id==='bookcase'){
      box(beam,x,y+1.56,z-d/2+.05,w-.08,1.42,.07);
      for(const k of both)box(wood,x+k*(w/2-.055),y+1.56,z,.069,1.42,d-.02);
      for(let j=0;j<3;j++){
        box(cedar,x,y+.86+j*.46,z,w-.08,.053,d);
        let next=.104-w/2;
        for(let i=0;i<23;i++){
          const width=.048+rand()*.045;
          if(next+width>w/2-.1)break;
          volume(4+(i+j*7)%12,x+next+width/2,y+.887+j*.46,z+d/2-.04-.09*rand(),width,.24+rand()*.15,false);
          next+=width+.006;
        }
      }
    }else if(id==='chest'){
      sprig(x,y+top,z,.85);
    }else{
      sprig(x+w*.33,y+top,z,1.06);paperLamp(x-w*.34,y+top,z,1.18);
      if(id==='teaShelf')tea(x,y+top,z);else books(x,y+top,z);
    }
  }
  function garden({id,x,z,w,d}){
    const tall=id==='flowers',h=tall?.53:.27;
    if(tall){
      put(planter,0x435f5a,x,0,z,w,1,d,0,0,0,glaze);
      ring(jade,x,.53,z,.45*w);ring(jade,x,.097,z,.343*w);
      put(bowl,0x39261c,x,.51,z,.797*w,.046,.797*d);
      sprig(x,.03,z,1.38,true);
    }else{
      box(stone,x,.13,z,w,.26,d);box(0x39261c,x,.262,z,w-.09,.02,d-.09);
    }
    const tufts=tall?9:Math.ceil(w*d*9);
    for(let i=0;i<tufts;i++){
      const a=i*2.4,u=x+(tall?.21*sin(a):(rand()-.5)*.82)*w,v=z+(tall?.21*cos(a):(rand()-.5)*.82)*d;
      for(let j=0;j<9;j++){
        const len=.18+rand()*.27;
        put(blade,pick([0x385336,0x56814c,0x849843,0x50714b]),u,h-.018,v,.032+.096*rand(),len,len,.11+j*.097,a+j*2.4,0,petal);
      }
      if(!tall&&i%2){
        span(moss,[u,h-.02,v],[u,h+.38,v],.012);
        blossom(u,h+.38,v,.84,i%3?0xef9f76:flax);
      }
    }
  }
  for(const item of estate.fittings){
    const {id,x,z,y,w,d}=item;
    if(id==='pathLamp')continue;
    parent=estate.room(x,z)?interior:root;
    if(id==='planter'||id==='flowers')garden(item);
    if(id==='stool'||id==='bench'){
      seat(x,y,z,w,d);pillow(id==='bench'?moss:rust,x,y+.48,z,w-.03,.137,d-.02);
    }
    if(id==='table'||id==='reading'){
      table(x,y,z,w,d);
      if(id==='table'){
        tea(x,y+.81,z);sprig(x-.84,y+.81,z,.69);
        rod(paper,x+.79,y+.85,z,.43,.082,.43);
        for(let i=0;i<4;i++)orb(0xd87934,x+.79+.09*cos(i*2),y+.95+(i===3?.12:0),z+.09*sin(i*2),.17,.17,.17);
      }else{
        books(x+.67,y+.81,z);paperLamp(x-.8,y+.81,z);box(paper,x,y+.82,z,.67,.02,.49);
      }
    }
    if(id==='settle'||id==='windowSeat')settle(x,y,z,w,d,id==='windowSeat');
    if(id==='low'){
      seat(x,y,z,w,d);box(cedar,x,y+.44,z,w,.04,d);
      tea(x,y+.46,z);paperLamp(x+.69,y+.46,z,.78);
    }
    if(['bookcase','cabinet','teaShelf','chest'].includes(id))cupboard(item);
  }
  parent=interior;
  for(const [x,z,w,d,c] of [[-5.13,-14.32,5.48,4.16,rust],[4.55,-15.1,4.43,4.5,0x9a493b],
    [4,-9.81,4.11,2.94,moss],[-14.77,-2.6,4.72,3.63,moss],[-14.55,5.62,4.15,3.52,rust],
    [14.45,-1.03,4.71,3.99,moss],[16.05,5,4.31,3.62,rust],[11.69,5.8,3.57,3.45,moss]])mat(x,.026,z,w,d,c);
  // Roll up the split-bamboo blinds. The lower window and pond stay open.
  function blind(x,y,z,w){
    for(let i=0;i<12;i++)box(i%2?0xc89355:0xdbab6b,x,y-i*.036,z,w,.034,.056);
    rod(wood,x,y-.46,z,.122,w+.17,.122,0,0,half);
    for(const k of both){
      box(rust,x+k*w*.34,y-.22,z+.036,.064,.56,.043);
      rod(brass,x+k*w*.34,y-.56,z+.046,.054,.19,.054);
    }
  }
  for(const k of both){
    blind(k*5.38,3.38,-17.72,5.65);
    for(const x of [-14.5,14.5])blind(x+k*2.75,2.91,-4.72,3.72);
  }
  for(const [x,y,z,s,indoor] of estate.lanterns){
    parent=indoor?interior:root;
    if(indoor)rod(beam,x,3.6,z,.026,1.92,.026);
    lantern(x,y,z,s);
  }
  const easel=new T.MeshLambertMaterial();
  const vinyl=new T.Group(),arm=new T.Group();
  const groove=new T.TorusGeometry(1,.005,3,64);
  vinyl.name='黑胶唱片';arm.name='唱臂';
  function turntable(x,z){
    // The platter and tonearm have independent pivots. The motor follows the
    // actual player, including pauses made from the radio rather than here.
    const disc=new T.CylinderGeometry(.5,.5,1,64);
    box(beam,x,.867,z,1.37,.114,.8);
    box(ink,x,.93,z,1.341,.024,.773);
    for(const k of both){
      box(cedar,x,.868,z+k*.398,1.365,.071,.014);
      box(brass,x,.903,z+k*.404,1.36,.006,.009);
      for(let i=0;i<11;i++)box(beam,x-.4+i*.05,.871,z+k*.406,.032,.041,.005);
    }
    for(const i of [0,1,2]){
      const u=x+.584;
      put(disc,brass,u,.958,z+.15*i,.074,.044,.074);
      box(ink,u,.982,z+.15*i,.006,.003,.028,0,i*.54);
    }
    put(disc,brass,x-.19,.958,z,.716,.034,.716);
    put(disc,ink,x-.19,.982,z,.713,.022,.713);
    vinyl.position.set(x-.19,.998,z);arm.position.set(x+.391,1.068,z-.207);
    arm.rotation.set(-.112,0,0,'YXZ');
    interior.add(vinyl,arm);
    parent=vinyl;
    put(disc,0x19181c,0,0,0,.687,.01,.687,0,0,0,glaze);
    for(let i=0;i<29;i++){
      const r=.115+i*.0077;
      put(groove,i%5?0x35353b:0x101012,0,.005,0,r,r,r,half,0,0,glaze);
    }
    put(disc,0xb3432e,0,.006,0,.215,.002,.215);
    ring(brass,0,.007,0,.094);
    put(disc,brass,0,.024,0,.021,.039,.021);
    put(disc,0xf7d493,0,.008,.053,.047,.002,.047);
    for(let i=0;i<3;i++)box(paper,0,.008,-.036-.012*i,.089-.012*i,.002,.005);
    parent=arm;
    span(brass,[0,0,-.084],[0,0,.411],.023);
    span(brass,[0,0,.411],[-.048,-.015,.501],.023);
    put(disc,ink,0,0,-.059,.071,.069,.071,half);
    put(disc,brass,0,0,-.09,.073,.014,.073,half);
    box(beam,-.048,-.023,.499,.051,.029,.077,0,-.47);
    box(brass,-.048,-.037,.499,.052,.007,.078,0,-.47);
    rod(ink,-.055,-.052,.504,.008,.026,.008);
    parent=interior;
    put(disc,ink,arm.position.x,.99,arm.position.z,.16,.094,.16);
    put(disc,brass,arm.position.x,1.047,arm.position.z,.129,.041,.129);
    put(disc,brass,x+.39,1.015,z+.129,.038,.146,.038);
  }
  let edition=0;
  function hang(image){
    if(!manorSource)return;
    const current=++edition;
    const url=image||new URL('dawn-wash.webp',manorSource).href;
    new T.TextureLoader().load(url,map=>{
      // An older download can finish after a fresh seal.
      if(current!==edition){map.dispose();return}
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      easel.map?.dispose();easel.map=map;easel.needsUpdate=true;
    },undefined,()=>{if(image&&current===edition&&!easel.map)hang()});
  }
  for(const {id,x,z,w,d,y} of estate.furniture){
    parent=estate.room(x,z)?interior:root;
    if(['desk','paint','tea','vinyl'].includes(id))table(x,y,z,w,d);
    if(id==='books')shelf(x,y,z,w,d);
    if(id==='tea'){
      tea(x-.63,.81,z);coffee(x+.59,.81,z-.1);pastries(x-.01,.81,z+.29);
      box(0x89452c,x,.826,z-.37,.24,.036,.22);
      for(let i=0;i<4;i++)box(i%2?paper:0x4a6861,x,.853+i*.012,z-.37,.19,.012,.17,0,i*.08);
    }
    if(id==='desk'){
      notebook(x,z);
      books(x-.79,.81,z+.19);paperLamp(x-.89,.81,z-.28,.88);
      brushes(x+.82,.81,z-.22);
      put(bowl,ink,x+.59,.835,z+.18,.268,.058,.206);
      put(bowl,0x141a20,x+.59,.865,z+.18,.206,.003,.152,0,0,0,glaze);
      rest(x+.59,.809,z+.18,.42,.33);
      for(const k of both)orb(jade,x+.904,.843,z+.147+k*.05,.078,.081,.076);
      span(cedar,[x+.878,.871,z+.389],[x+.989,.866,z-.095],.023);
      put(cone,ink,x+.869,.867,z+.413,.029,.073,.029,half,0,-.18);
    }
    if(id==='window'){
      box(wood,x,.8,z,w,.11,d);sprig(x,.856,z,.5);
      shutter.position.set(x-.42,0,z);parent=shutter;
      for(let i=-4;i<=4;i++)box(wood,0,1.9,i*.24,.073,2.14,.048);
      for(const h of [.86,1.17,2.63,2.97])box(cedar,0,h,0,.087,.065,2.03);
      parent=interior;
    }
    if(id==='cat')seat(x,y,z,w,d);
    if(id==='bed'){
      box(beam,x,.26,z,w,.46,d);pillow(paper,x,.55,z,w-.14,.23,d-.04);
      bedLinen(x,z);
      for(const k of both){
        for(const j of both)rod(wood,x+k*1.13,1.46,z+j*.92,.098,2.92,.098);
        box(wood,x,2.87,z+k*.92,w,.23,.12);box(wood,x+k*1.13,2.87,z,.12,.23,d);
        box(rust,x,2.73,z+k*.978,w,.28,.042,0,0,0,linen);box(brass,x,2.63,z+k*1.003,w,.035,.023);
        for(let j=0;j<6;j++){
          const c=j%2?0xf1cfa0:0xd9a474;
          rod(c,x+k*1.09,1.65,z-.84+j*.1,.129,2.22,.15,0,0,0,linen);
        }
      }
      box(wood,x,1,z-.951,w,1.6,.11);
    }
    if(id==='lamp'){
      box(wood,x,.34,z,w-.07,.46,d-.08);box(cedar,x,.595,z,w,.05,d);
      for(const k of both){
        for(const j of both)box(beam,x+k*(w/2-.091),.075,z+j*(d/2-.096),.089,.15,.092);
        const h=.34+k*.112;
        box(beam,x,h,z+d/2-.037,w-.114,.208,.021);
        box(wood,x,h,z+d/2-.026,w-.158,.166,.023);
        put(handle,brass,x,h-.018,z+d/2+.008,.087,.088,.084);
        rod(brass,x,h+.014,z+d/2-.002,.04,.039,.04,half);
      }
      paperLamp(x,.62,z,1.02,shade);
    }
    if(id==='vinyl')turntable(x,z);
    if(id==='scope'){
      for(let i=0;i<3;i++)span(wood,[x+.48*cos(i*2.094),0,z+.48*sin(i*2.094)],[x,1.3,z],.068);
      const aim=t=>[x,1.42+t*.912,z-t*.41];
      span(ink,aim(-.52),aim(.58),.22);span(brass,aim(.42),aim(.6),.26);
      span(jade,aim(.6),aim(.61),.22);span(brass,aim(-.68),aim(-.52),.114);
    }
    if(id==='paint'){
      hang(print);
      for(const k of both){
        box(wood,x+k*.51,1.473,z-.23,.048,1.33,.067);
        span(cedar,[x+k*.51,.81,z-.48],[x+k*.51,1.64,z-.24],.05,cube);
        rod(brass,x+k*.51,2.099,z-.196,.031,.028,.031,half);
        rest(x+k*.51,.809,z-.23,.22);
      }
      box(cedar,x,.973,z-.12,1.67,.062,.23);
      box(beam,x,1.524,z-.152,1.61,1.04,.084);
      box(flax,x,1.524,z-.108,1.565,.991,.014,0,0,0,linen);
      put(new T.PlaneGeometry(1.48,.888),0xfff8ec,x,1.524,z-.098,1,1,1,0,0,0,easel);
      brushes(x+.962,.81,z-.05);
      for(const [i,c] of [ink,0x385975,0x557451,0x985735,0xb23729].entries()){
        const u=x-.45+i*.22;
        put(cup,paper,u,.81,z+.27,1.55,.63,1.55,0,0,0,glaze);
        put(bowl,c,u,.847,z+.27,.143,.005,.143,0,0,0,glaze);
        rest(u,.809,z+.27,.28);
      }
      for(const k of both){
        const u=x-.953+.054*k;
        rod(paper,u,.86,z,.097,.67,.097,half);
        rod(rust,u,.86,z,.101,.041,.101,half);
      }
      box(0x952c1d,x+.722,.854,z+.265,.097,.094,.097);
      orb(jade,x+.722,.925,z+.265,.083,.08,.083);
    }
  }

  parent=interior;bindBooks();
  parent=root;
  // Keep the original canopy and sight lines independent of the furnishings.
  seed=627124831;
  // Gnarled camphors: forked trunks, low spreading limbs and overlapping
  // sprays of leaves. The amber trees punctuate the two approach courts.
  function oldTree(x,z,s,amber){
    const bark=0x514337,greens=amber?[0x9f542e,0xc57737,0xd59644]:[0x41593d,0x557049,0x738449];
    const p=(a,h,r)=>[x+cos(a)*r*s,h*s,z+sin(a)*r*s];
    const fork=p(.7,3,.58),crown=p(2,5.4,.69);
    span(bark,[x,-.1,z],fork,1.16*s);span(bark,fork,crown,.86*s);
    for(let i=0;i<9;i++){
      const a=i*2.4,n=i<4?3:5.4;
      span(bark,p(a,.03,1.74),p(.7,.79,.2),.41*s);
      const elbow=p(a,n+.4+rand(),2.3),end=p(a+.28,n+1.78,3.92);
      span(bark,i<4?fork:crown,elbow,.45*s);span(bark,elbow,end,.285*s);
      for(let j=0;j<5;j++){
        const b=a+rand()*.81-.17,h=n+1.78+rand()*1.61,r=2+rand()*3.38,tip=p(b,h,r);
        if(j<2)span(bark,end,tip,.14*s);
        put(rock,greens[j%3],...tip,(2.8+rand())*s,(1.3+rand())*s,3*s,.13,b,.16);
        for(let t=0;t<4;t++)put(leaf,pick(greens),...p(b+rand()*.48-.24,h-.61+rand()*1.3,r+1.39),1.15*s,.44*s,1.42*s,.26,rand()*PI,.38);
      }
    }
    for(let i=0;i<16;i++)put(rock,pick([stone,0x636756,0x707c4a]),...p(i*2.4,.13,1.2+rand()),1.4*s,rand()*1.12*s+.23,1.1*s,0,i,.3);
  }
  planting=true;
  for(const [x,z,s,a] of estate.trees)oldTree(x,z,s,a);
  function bamboo(x,z){
    for(let i=0;i<13;i++){
      const u=x+rand()*4-2,v=z+rand()*4-2,h=4+rand()*5,lean=rand()-.5;
      const p=t=>[u+lean*t,h*t,v+lean*t*.59];
      span(pick([0x63743b,0x556e45,0x82904d]),p(0),p(1),.094);
      for(let j=1;j<=8;j++){
        const f=j/9;
        rod(0x92985c,...p(f),.115,.044,.115);
        if(j<4)continue;
        const a=i+j*2.4,[X,Y,Z]=p(f),tip=[X+cos(a)*.8,Y+.52,Z+sin(a)*.8];
        span(0x566139,p(f),tip,.029);
        for(let m=-2;m<=2;m++)put(leaf,pick([0x677f3c,0x4d703b,0x859548]),tip[0]+.22*cos(a+m*.44),tip[1]+m*.066,tip[2]+.22*sin(a+m*.44),.22,.071,.97,.47+m*.23,half-a-m*.44);
      }
    }
  }
  for(const [x,z] of [[-11.5,16],[11.5,16],[-17,-9],[18,-9],[-21.4,10],[23,3],[24,-22],[-16,-20],[31,13]])bamboo(x,z);
  for(const [x,z] of [[-5.8,15.7],[5.8,15.7],[-4,8.4],[4.7,-3.94],[-3.9,-3.52],[5.06,8],[7.5,11.7],[-7.5,11.7]]){
    for(let i=0;i<12;i++){
      const a=i*2.4,r=.34+rand()*.88,u=x+cos(a)*r,v=z+sin(a)*r*.72;
      put(rock,i%3?pick([0x405935,0x617942,0x6c814a]):stone,u,.19,v,.81,.36+rand()*.41,.85,0,a,.19);
      for(let j=0;j<4;j++)put(leaf,pick([0x6d9147,0x8b9142,0x4c7445]),u+.31*sin(j),.45,v+.31*cos(j),.25,.58,.16,.73,a+j);
    }
  }
  planting=false;
  // Pools of light around the granite lamps and contact shadows under furniture.
  const halo=new Uint8Array(64*64*4);
  for(let i=0;i<4096;i++){
    const r=hypot(i%64-31.5,(i>>6)-31.5)/32;
    halo.set([255,255,255,255*Math.max(0,1-r)**2],4*i);
  }
  const wash=new T.DataTexture(halo,64,64);wash.magFilter=T.LinearFilter;wash.needsUpdate=true;
  const spill=new T.MeshBasicMaterial({map:wash,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const patch=new T.PlaneGeometry();
  for(const {id,x,z} of estate.fittings)if(id==='pathLamp'){
    bounce(x,1.07,z,6);
    put(patch,0xffac5a,x,.035,z,6.5,6.5,1,-half,0,0,spill);
    box(stone,x,.36,z,.32,.72,.32);box(ink,x,.78,z,.66,.13,.66);
    box(paper,x,1.07,z,.45,.49,.45,0,0,0,glow);
    put(cone,tile,x,1.49,z,1.18,.42,1.18,0,PI/8);
    orb(stone,x,1.76,z,.2,.2,.2);
  }
  const contact=new T.MeshBasicMaterial({map:wash,transparent:true,depthWrite:false,opacity:.7});
  parent=interior;
  for(const [x,y,z,w,d] of shadows)put(patch,0x1a0b04,x,y,z,w,d,1,-half,0,0,contact);
  parent=root;
  for(const {x,z,w,d} of [...estate.fittings,...estate.furniture]){
    put(patch,0x301d11,x,.068,z,w*1.85+.7,d*1.85+.7,1,-half,0,0,contact);
  }
  const panels=[];
  for(const side of both){
    parent=new T.Group();panels.push(parent);
    for(let i=0;i<7;i++){
      const u=-side*opening*(i+.5)/7;
      box(pick(boards),u,lintel/2,0,opening/7-.011,lintel-.07,.142);
      for(const h of [.43,2.49])for(const k of both)orb(brass,u,h,k*.085,.056,.056,.04);
    }
    for(const k of both){
      rod(brass,-side*(opening-.27),1.49,k*.079,.108,.049,.108,half);
      box(cedar,-side*.082,lintel/2,k*.077,.118,lintel-.1,.04);
    }
  }
  function dressGate(hinge,side){hinge.add(panels[side<0?0:1])}
  // Keep every exterior instance and its transform into the haze. At that
  // scale simplify the cross-sections of branches, blossoms and round tiles.
  const coarse=new Map([[pole,new T.CylinderGeometry(.5,.5,1,4)],
    [ball,leaf],[rock,new T.IcosahedronGeometry(.5)]]),detail=[];
  for(const {g,mat,parent:group,items} of cells.values()){
    const batch=new T.InstancedMesh(g,mat,items.length);
    items.forEach(([matrix,c],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,tint.setHex(c))});
    // Scaling a unit sphere by the longest axis of a beam or paving slab
    // reaches across several courts. Fit the sphere around the actual batch.
    batch.computeBoundingBox();
    batch.boundingSphere=batch.boundingBox.getBoundingSphere(new T.Sphere());
    // The disc already casts the silhouette of its fine groove rings.
    batch.castShadow=(mat===matte||mat.isMeshStandardMaterial||mat===leaves)&&g!==leaf&&g!==groove;
    batch.receiveShadow=true;
    group.add(batch);
    if(group===root&&coarse.has(g))detail.push([batch,g,coarse.get(g)]);
  }
  cells.clear();
  let open=false,lit=true,last,motor=0;
  function act(id,point){
    if(id==='tide'){tidePreview=tidePreview==='high'?'low':'high';return tidePreview}
    if(id==='resetTide'){tidePreview='live';return tidePreview}
    if(id==='window')return open=!open;
    if(id==='lamp')return lit=!lit;
    return cat?.act(id,point);
  }
  function update(t,night,x,z,level,walkerX=x,walkerZ=z,spinning=false){
    const dt=last===undefined?0:Math.max(0,t-last);last=t;
    if(spinning||motor>0){
      motor=T.MathUtils.clamp(motor+dt*(spinning?1.42:-2.2),0,1);
      vinyl.rotation.y=(vinyl.rotation.y-dt*motor*(2*PI/1.8))%(2*PI);
      arm.rotation.y=-1.01*T.MathUtils.smoothstep(motor,0,.81);
      arm.rotation.x=-.112*(1-T.MathUtils.smoothstep(motor,.81,1));
    }
    const near=(u,v,r)=>Math.abs(x-u)<r&&Math.abs(z-v)<r;
    waterMap.offset.set(.006*t,.016*t);
    const tide=environment?.sample().tide;if(tide)liveTide=tide;
    const live=liveTide?.gauge??-.73;
    const target=tidePreview==='high'?-.12:tidePreview==='low'?-.73:live;
    gauge.position.y+=(target-gauge.position.y)*(1-Math.exp(-dt*1.1));
    glow.emissiveIntensity=.28+night*1.24;
    ricePaper.emissiveIntensity=.31+night*1.15;
    silk.emissiveIntensity=.085+.71*night;
    dimmer.value=.09+.91*night;
    spill.opacity=night*.37;
    shade.emissiveIntensity=lit?1.36:0;
    lightRoom(x,z,night);
    shutter.position.z+=(sill.z-(open?2.12:0)-shutter.position.z)*(1-Math.exp(-dt*5));
    const close=near(0,0,98);
    if(interior.visible!==close){
      interior.visible=close;
      for(const [mesh,fine,rough] of detail)mesh.geometry=close?fine:rough;
    }
    // Build the articulated mesh only on the first approach to the study.
    if(near(perch.x,perch.z,24)){
      if(!cat){
        cat=makeXiaoju(T);
        cat.root.position.set(perch.x,.557,perch.z);interior.add(cat.root);
      }
      // A wide walking view can skip the study for several seconds between visits.
      cat.update(t,lastCat===undefined?dt:Math.max(0,t-lastCat),walkerX-perch.x,walkerZ-perch.z);
      lastCat=t;
    }
  }
  function tide(){
    const live=liveTide?.gauge??-.73;
    return {mode:tidePreview,source:liveTide?.source??'offline',trend:liveTide?.trend??'falling',
      height:liveTide?.height??null,override:tidePreview!=='live',
      target:tidePreview==='high'?-.12:tidePreview==='low'?-.73:live};
  }
  return {root,update,act,tide,dressGate,hang,get kitten(){return cat?.kitten}};
}
