// 上屋场乡居意象。建筑以米为单位，前檐朝 +Z。
window.formerHouse=function formerHouse(T,k){
  'use strict';
  const pi=Math.PI, sides=[-1,1], timber=0x603621, dark=0x38231e, cedar=0x955332,
    earth=0xdfb782, stone=0x89847a, tile=0x384049;
  const house=new T.Group();house.name='故居';
  function group(x=0,y=0,z=0,parent=house){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  // Batch the joinery in the local frames of the hall, wings and roof planes.
  const cube=new T.BoxGeometry(),batches=new Map();
  const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.91});
  const point=new T.Vector3(),normal=new T.Vector3(),matrix=new T.Matrix4(),nm=new T.Matrix3();
  function solid(parent,geo,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    if(!batches.has(parent))batches.set(parent,{position:[],normal:[],color:[],index:[]});
    const b=batches.get(parent),base=b.position.length/3,c=new T.Color(color);
    matrix.makeRotationFromEuler(new T.Euler(rx,ry,rz)).scale(point.set(w,h,d)).setPosition(x,y,z);
    nm.getNormalMatrix(matrix);
    const a=geo.attributes;
    for(let i=0;i<a.position.count;i++){
      point.fromBufferAttribute(a.position,i).applyMatrix4(matrix);
      normal.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);
      b.position.push(point.x,point.y,point.z);b.normal.push(normal.x,normal.y,normal.z);b.color.push(c.r,c.g,c.b);
    }
    for(const i of geo.index.array)b.index.push(base+i);
  }
  const box=(p,...a)=>solid(p,cube,...a);
  function pot(p,c,x,y,z,top,bottom,h){
    solid(p,new T.CylinderGeometry(top,bottom,h,24),c,x,y,z,1,1,1);
  }
  function lattice(p,x,y,z,w,h,n){
    for(const s of sides){
      box(p,timber,x+s*w/2,y,z,.075,h+.09,.095);
      box(p,timber,x,y+s*h/2,z,w+.1,.09,.12);
      box(p,cedar,x,y+s*h*.31,z,w,.04,.055);
    }
    for(let i=1;i<n;i++)box(p,timber,x+w*(i/n-.5),y,z,.032,h,.047);
  }
  // Tiled roof: rows of rounded tile caps, ridge and eave boards.
  function roof(p,w,d,eave,rise){
    const slope=Math.atan2(rise,d/2),len=Math.hypot(rise,d/2),n=Math.floor(w/.19);
    for(const s of sides){
      const plane=group(0,eave+rise/2,s*d/4,p);plane.rotation.x=s*slope;
      box(plane,tile,0,0,0,w,.115,len);
      box(plane,dark,0,-.09,s*(len/2-.11),w-.04,.13,.15);
      for(let i=0;i<n;i++){
        const x=w*((i+.5)/n-.5);
        box(plane,[0x51585b,0x485059,0x596062,0x424951][i%4],x,.061,0,.094,.078,len,0,0,pi/4);
        box(plane,cedar,x,-.13,s*(len/2-.12),.085,.09,.18);
      }
      for(let i=1;i<len/.31;i++)box(plane,0x29333a,0,.058,s*(len/2-i*.31),w,.008,.022);
      box(p,0x616467,s*(w/2-.07),eave+rise+.15,0,.14,.18,.26);
    }
    box(p,0x30383e,0,eave+rise+.065,0,w,.19,.23);
    box(p,0x696d69,0,eave+rise+.17,0,w,.055,.255);
  }
  // Thatched roof: overlapping straw courses, a soft bundled ridge and
  // exposed timber eave poles, slightly lower than the tiled east wing.
  function thatchRoof(p,w,d,eave,rise){
    const slope=Math.atan2(rise,d/2),len=Math.hypot(rise,d/2),n=Math.max(5,Math.round(len/.3));
    const straw=[0xa88d52,0xb6995c,0x92784a,0xbfa268];
    for(const s of sides){
      const plane=group(0,eave+rise/2,s*d/4,p);plane.rotation.x=s*slope;
      box(plane,0x8b7447,0,0,0,w,.13,len+.04);
      for(let i=0;i<n;i++){
        const t=(i+.5)/n,z=-len/2+t*len;
        box(plane,straw[i%4],0,.08+(i%2?.008:0),z,w+.05,.062,len/n+.035);
        box(plane,straw[(i+2)%4],0,.114,z+.012,w+.02,.025,.06);
      }
      // ragged straw fringe along the eave
      for(let i=0;i<Math.max(6,Math.round(w/.34));i++){
        const x=w*((i+.5)/Math.round(w/.34)-.5);
        box(plane,straw[i%4],x,.022,s*(len/2-.015),.085,.09,.16,0,0,(i%2?.16:-.13));
      }
      box(plane,0x5f4428,0,-.1,0,w-.03,.095,.11);
      box(p,0x6a4a2d,s*(w/2+.015),eave-.035,0,.1,.1,d*.92);
    }
    // Soft ridge bundle built from several rounded straw rolls and ties.
    box(p,0x8a6f3d,0,eave+rise+.055,0,w,.15,.31);
    box(p,0xb19557,0,eave+rise+.125,0,w-.04,.075,.25);
    box(p,0x9d814a,0,eave+rise+.168,0,w-.3,.045,.17);
    for(let i=0;i<6;i++){
      const x=w*(i/5-.5)*.84;
      box(p,0x6d5230,x,eave+rise+.135,0,.07,.19,.32);
    }
    box(p,0x615a3c,0,eave+rise-.095,0,w,.07,.24);
  }
  function shell(p,w,d,h,rise){
    box(p,earth,0,h/2,0,w,h,d);
    box(p,stone,0,.18,0,w+.06,.36,d+.06);
    for(let i=0;i<24;i++)box(p,earth,0,h+rise*(i+.5)/24,0,w,rise/24+.002,d*(1-i/24));
    for(const s of sides){
      box(p,timber,0,h-.13,s*d/2,w,.16,.13);
      for(let i=-1;i<=1;i++)box(p,dark,s*(w/2+.005),h+.29,i*.19,.025,.29,.085);
    }
  }

  // Shared hall across the rear of the U plan.
  const hall=group(0,0,-.98);hall.name='正堂';hall.userData.roof='tile';
  shell(hall,9.32,4.1,2.91,1.16);roof(hall,10,4.9,2.81,1.43);
  box(house,0xb8a58a,1.3,.1,1.28,6.79,.2,.85);
  for(let i=0;i<2;i++)box(house,stone,0,.048+i*.064,2.08-i*.25,2.23-i*.17,.09,.32);
  for(const x of [-1.45,1.41,4.43]){
    pot(house,stone,x,.35,1.33,.135,.17,.3);pot(house,timber,x,1.65,1.33,.088,.1,2.39);
    box(house,cedar,x,2.66,1.33,.34,.12,.17);
  }

  // Two flanking wings turn forward from the hall to form the courtyard U.
  // East wing keeps grey tile; west wing is thatched.
  const wingZ=1.85, wingX=3.485, wingW=4.3, wingD=2.35;
  for(const s of [-1,1]){
    const east=s>0, wing=group(s*wingX,0,wingZ);
    wing.rotation.y=-s*pi/2;
    wing.name=east?'东厢':'西厢';
    wing.userData.roof=east?'tile':'thatch';
    shell(wing,wingW,wingD,2.44,.82);
    if(east)roof(wing,4.86,2.98,2.52,1.12);
    else thatchRoof(wing,4.86,2.98,2.34,1.0);
    const outerZ=s*(wingD/2+.012);
    for(const lx of [-.92,.88]){
      lattice(wing,lx,1.42,outerZ,.78,.92,5);
      box(wing,stone,lx,.86,outerZ+Math.sign(outerZ)*.03,.98,.1,.16);
    }
  }

  // Lattice windows on the visible hall front, clear of the doorway and wings.
  for(const x of [-1.62,1.62]){
    box(house,dark,x,1.57,1.083,.92,1.19,.045);lattice(house,x,1.57,1.138,.92,1.19,6);
    box(house,stone,x,.93,1.136,1.14,.105,.24);
  }

  // Warm, readable hall recess. A painted gradient panel and timber reveals
  // replace the old black void; no invented interior or extra text.
  const glowCanvas=document.createElement('canvas');glowCanvas.width=256;glowCanvas.height=256;
  const gc=glowCanvas.getContext('2d');
  const base=gc.createLinearGradient(0,0,0,256);
  base.addColorStop(0,'#7d4a2b');base.addColorStop(.42,'#b07440');
  base.addColorStop(.72,'#d79a58');base.addColorStop(1,'#8a5531');
  gc.fillStyle=base;gc.fillRect(0,0,256,256);
  const halo=gc.createRadialGradient(128,186,8,128,186,150);
  halo.addColorStop(0,'#f6cb84');halo.addColorStop(.48,'#cc8847');
  halo.addColorStop(1,'rgba(125,74,43,0)');
  gc.fillStyle=halo;gc.fillRect(0,0,256,256);
  gc.strokeStyle='rgba(72,40,22,.32)';gc.lineWidth=4;
  for(const x of [34,105,150,220]){gc.beginPath();gc.moveTo(x,0);gc.lineTo(x,256);gc.stroke();}
  gc.fillStyle='rgba(84,47,25,.44)';gc.fillRect(0,0,256,26);
  const glowMap=new T.CanvasTexture(glowCanvas);glowMap.colorSpace=T.SRGBColorSpace;
  const warm=new T.Mesh(new T.PlaneGeometry(1.8,2.01),new T.MeshBasicMaterial({map:glowMap}));
  warm.name='堂屋暖光';warm.position.set(0,1.19,1.112);house.add(warm);
  for(const s of sides){
    box(house,0x7a4d2e,s*.965,1.19,1.11,.12,2.1,.16);
    box(house,stone,s*.84,.075,1.36,.42,.13,.56);
  }
  for(const s of sides){
    const leaf=group(s*.88,.2,1.1);leaf.rotation.y=s*1.12;
    for(let i=0;i<5;i++)box(leaf,i%2?timber:0x71402a,-s*(i+.5)*.166,.98,0,.164,1.96,.07);
    for(const y of [.21,1.06,1.76])box(leaf,dark,-s*.42,y,.048,.82,.084,.042);
    box(leaf,0xc69349,-s*.71,.94,.075,.08,.145,.04);
  }
  box(house,dark,0,2.21,1.105,2.18,.14,.23);
  box(house,timber,0,2.48,1.15,1.39,.5,.12);
  const canvas=document.createElement('canvas');canvas.width=600;canvas.height=200;
  const c=canvas.getContext('2d');
  c.fillStyle='#39251c';c.fillRect(0,0,600,200);c.strokeStyle='#bd8c51';c.lineWidth=5;c.strokeRect(8,8,584,184);
  c.fillStyle='#ffdf95';c.textAlign='center';c.font='bold 153px KaiTi,serif';c.fillText('故 居',300,149);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const sign=new T.Mesh(new T.PlaneGeometry(1.31,.437),new T.MeshBasicMaterial({map}));
  sign.position.set(0,2.48,1.215);house.add(sign);
  for(const [p,b] of batches){
    const geo=new T.BufferGeometry();
    for(const key of ['position','normal','color'])geo.setAttribute(key,new T.Float32BufferAttribute(b[key],3));
    geo.setIndex(b.index);const mesh=new T.Mesh(geo,surface);
    mesh.castShadow=mesh.receiveShadow=true;p.add(mesh);
  }
  return house;
};

// The front garden of the former residence: two adjacent lotus ponds and a
// deliberate bamboo/pine backdrop. All coordinates here are world space.
window.formerGrounds=function formerGrounds(T,k,o,house){
  'use strict';
  const pi=Math.PI, ponds=[[-5.5,6.65],[-10.6,6.65]],a=2.25,b=1.15,rim=1.04;
  function hash(i,j){let n=(i|0)*374761393+(j|0)*668265263;n=(n^(n>>>13))*1274126177;return ((n^(n>>>16))>>>0)/4294967296}
  const waterMat=new T.MeshStandardMaterial({color:0x35645f,roughness:.12,metalness:.12});
  waterMat.customProgramCacheKey=()=>'former-pond';
  waterMat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{silt:{value:k.mineral},wind:k.time});
    s.vertexShader='varying vec3 pondP;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      pondP=(modelMatrix*vec4(transformed,1.)).xyz;`);
    s.fragmentShader='uniform sampler2D silt;uniform float wind;varying vec3 pondP;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec4 ripple=texture2D(silt,pondP.xz*vec2(.11,.29)+wind*.012);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.73,.69),(ripple.r-.4)*.34+.22);
      diffuseColor.rgb+=vec3(.07,.08,.07)*smoothstep(.62,.82,ripple.g);`);
  };
  const rimMat=new T.MeshStandardMaterial({color:0x7d745c,roughness:.94});
  const pondGroups=ponds.map(([lx,lz],i)=>{
    const g=new T.Group();g.name=i?'荷塘二':'荷塘一';g.position.set(lx,0,lz);house.add(g);
    const bankGeo=new T.CircleGeometry(1,48);bankGeo.rotateX(-pi/2);
    const bank=new T.Mesh(bankGeo,rimMat);
    bank.scale.set(a*rim,1,b*rim);bank.position.y=.03;bank.receiveShadow=true;g.add(bank);
    const waterGeo=new T.CircleGeometry(1,48);waterGeo.rotateX(-pi/2);
    const water=new T.Mesh(waterGeo,waterMat);
    water.scale.set(a,1,b);water.position.y=.058;water.receiveShadow=true;g.add(water);
    // Walkers stay out of the ponds; the approach and park poses remain clear.
    for(const dx of [-.56,.56])k.solid.push([o.x+lx+dx,o.house+lz,1.38]);
    return g;
  });
  // One instanced mesh for leaves and one for the pale lotus flowers.
  const leafGeo=new T.CircleGeometry(.17,9);leafGeo.rotateX(-pi/2);
  const leafMat=new T.MeshStandardMaterial({roughness:.72,side:T.DoubleSide});
  const leaves=[];
  const flowerGeo=new T.IcosahedronGeometry(.5,1);
  const flowerMat=new T.MeshStandardMaterial({color:0xf4cdd0,roughness:.55,emissive:0x3a2426,emissiveIntensity:.12});
  const flowers=[];
  for(let p=0;p<ponds.length;p++){
    const [lx,lz]=ponds[p];
    for(let j=0;j<16;j++){
      const h1=hash(j+17*p,41),h2=hash(j+29*p,83);
      const u=(h1*2-1)*.74,v=(h2*2-1)*.68;
      if(u*u+v*v>1.02)continue;
      const x=lx+u*a,z=lz+v*b,r=.7+.55*hash(j,7+p);
      leaves.push({x,z,y:.078,rot:hash(j,3)*6.28,s:r,p});
      if(j%5===0)flowers.push({x:x+.09,z:z+.04,y:.19,s:.17+.05*hash(j,11),p});
    }
  }
  const leafMesh=new T.InstancedMesh(leafGeo,leafMat,leaves.length);leafMesh.name='荷叶';
  const m=new T.Matrix4(),q=new T.Quaternion(),pos=new T.Vector3(),sc=new T.Vector3(),col=new T.Color();
  leaves.forEach((l,i)=>{
    q.setFromAxisAngle(new T.Vector3(0,1,0),l.rot);
    m.compose(pos.set(l.x,l.y,l.z),q,sc.set(l.s,1,l.s));
    leafMesh.setMatrixAt(i,m);
    leafMesh.setColorAt(i,col.set(l.p?0x4d7c52:0x568760).multiplyScalar(.82+.28*hash(i,19)));
  });
  leafMesh.receiveShadow=true;house.add(leafMesh);
  const flowerMesh=new T.InstancedMesh(flowerGeo,flowerMat,flowers.length);flowerMesh.name='荷花';
  flowers.forEach((f,i)=>{
    m.compose(pos.set(f.x,f.y,f.z),q.identity(),sc.set(f.s,f.s*.72,f.s));
    flowerMesh.setMatrixAt(i,m);
    flowerMesh.setColorAt(i,col.set(i%3?0xf3c6cb:0xf7dcd8));
  });
  flowerMesh.castShadow=true;house.add(flowerMesh);

  // Planted backdrop stays behind the hall; seeding is isolated so other
  // islands keep their original deterministic planting sequence.
  const bambooLocal=[[-6.8,-6.2],[-3.4,-7.2],[.1,-6.3],[3.6,-7.3],[6.9,-6.1]];
  const pineLocal=[[-8.2,-8.4],[-3,-9],[1.8,-8.8],[7.2,-8.3]];
  const world=([lx,lz])=>[o.x+lx,o.house+lz];
  house.userData.backdrop={
    bamboo:bambooLocal.map(world),
    pines:pineLocal.map(world),
  };
  k.preserve(()=>{
    bambooLocal.forEach(([lx,lz],i)=>{
      const x=o.x+lx,z=o.house+lz;
      k.bamboo(x,z,3.6+.22*i+(i%2?.18:0));
      k.solid.push([x,z,.52]);
    });
    pineLocal.forEach(([lx,lz],i)=>{
      const x=o.x+lx,z=o.house+lz;
      k.blackPine(x,z,4.5+.22*i,.12*(i%2?1:-1));
      k.solid.push([x,z,.46]);
    });
  });
};
