// Local metres; the coast owns the lawn and the survey owns all walk surfaces.
function makeManor(T,estate,environment){
  const root=new T.Group(),{sin,cos,PI,hypot}=Math,half=PI/2;
  root.name='大鱼之家';
  let seed=72341;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rand()*a.length)];
  const wood=0x663e2d,beam=0x432e27,cedar=0x925839,ink=0x293036,tile=0x42494c,
    lime=0xf3efe2,stone=0x858681,brass=0xd6a358,paper=0xf2deae,jade=0x68928a;
  const both=[-1,1],slabs=[0xa8a79e,0xaaa99e,0x999d98,0xb0ada4],boards=[wood,0x734532,0x794f39,0x724834];

  // Fine aggregate and broad uneven washes, shared across the masonry and timber.
  const grains=new Uint8Array(256*256*4);
  for(let i=0;i<65536;i++){
    const u=i%256,v=i>>8,n=228+rand()*18+5*sin(v*.13+sin(u*.08))+4*cos(u*.26+sin(v*.15));
    grains.set([n,n,n,255],4*i);
  }
  const grain=new T.DataTexture(grains,256,256);
  grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;grain.needsUpdate=true;
  const matte=new T.MeshLambertMaterial({map:grain}),glow=new T.MeshLambertMaterial({emissive:0xff7733});
  // Fixed lanterns still light the wood and plaster when both room lights
  // are elsewhere. Bake their short falloffs once, one byte per cubic metre.
  const width=176,height=20,depth=136,corner=new T.Vector3(-88,-2,-56);
  const warmth=new Uint8Array(width*height*depth),dimmer={value:0};
  function bounce(x,y,z,r){
    x-=corner.x;y-=corner.y;z-=corner.z;
    for(let k=Math.max(0,Math.ceil(z-r));k<=z+r&&k<depth;k++){
      for(let j=Math.max(0,Math.ceil(y-r));j<=y+r&&j<height;j++){
        for(let i=Math.max(0,Math.ceil(x-r));i<=x+r&&i<width;i++){
          const index=(k*height+j)*width+i;
          const weight=Math.max(0,1-((x-i)**2+(y-j)**2+(z-k)**2)/(r*r));
          warmth[index]=Math.max(warmth[index],255*weight*weight);
        }
      }
    }
  }
  const lightField=new T.Data3DTexture(warmth,width,height,depth);
  lightField.format=T.RedFormat;lightField.minFilter=lightField.magFilter=T.LinearFilter;lightField.needsUpdate=true;
  matte.onBeforeCompile=shader=>{
    const offset=corner.clone().addScalar(-.5);offset.x+=estate.origin;
    Object.assign(shader.uniforms,{lightField:{value:lightField},fieldOrigin:{value:offset},dimmer});
    shader.fragmentShader=`uniform highp sampler3D lightField;
      uniform vec3 fieldOrigin;
      uniform float dimmer;
    `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      if(dimmer>0.){
        vec3 world=cameraPosition-vViewPosition*mat3(viewMatrix);
        vec3 uvw=(world-fieldOrigin)/vec3(textureSize(lightField,0));
        // A little reflected light from the plaster softens dark woodwork.
        vec3 bounce=mix(diffuseColor.rgb,vec3(.52),.24)*vec3(1.06,.50,.155);
        totalEmissiveRadiance+=bounce*texture(lightField,uvw).r*dimmer;
      }`);
  };
  const cube=new T.BoxGeometry(),pole=new T.CylinderGeometry(.5,.5,1,8),ball=new T.SphereGeometry(.5,9,6),
    rock=new T.DodecahedronGeometry(.5),leaf=new T.OctahedronGeometry(.5),cone=new T.ConeGeometry(.5,1,8);
  const up=new T.Vector3(0,1,0),obj=new T.Object3D(),tint=new T.Color(),cells=new Map();
  let parent=root;
  // Split static instances by garden cell, so that the shadow camera and the
  // walking camera can reject distant courts independently.
  function put(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,mat=matte){
    const key=[parent.id,Math.round(x/24),Math.round(z/24),g.id,mat.id].join('/');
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
  function lantern(x,y,z,s=1){
    bounce(x,y,z,6.5);
    rod(beam,x,y+.55*s,z,.036,.55*s,.036);
    orb(0xf49246,x,y,z,.63*s,.82*s,.63*s,0,0,0,glow);
    for(const k of both){
      rod(beam,x,y+k*.37*s,z,.34*s,.09*s,.34*s);
      rod(brass,x,y+k*.31*s,z,.44*s,.035*s,.44*s);
    }
    rod(0xad4027,x,y-.55*s,z,.059*s,.31*s,.059*s);
  }
  function post(x,z,h){
    rod(wood,x,h/2,z,.31,h,.31);rod(stone,x,.19,z,.52,.38,.52);
    rod(ink,x,.41,z,.4,.08,.4);rod(brass,x,h-.42,z,.34,.055,.34);
    box(beam,x,h-.18,z,.62,.22,.62);
  }
  // A bent two-pitch section. Each course has a dark fascia, exposed rafter
  // tails and half-round grey cover tiles ending in a teardrop at the eave.
  function roof(x,z,w,d,h,sky=false){
    const reach=d/2+1.05,rise=reach*.39,top=h+rise;
    for(const k of both){
      for(const [a,b,ya,yb] of [[0,.63,top,h+.23*rise],[.63,1,h+.23*rise,h]]){
        const run=(b-a)*reach,len=hypot(run,ya-yb),pitch=k*Math.atan2(ya-yb,run);
        const y=(ya+yb)/2,cz=z+k*(a+b)*reach/2;
        const gap=sky&&!a?3.1:0;
        const panels=gap?[[x-(w/2+gap)/2,w/2-gap],[x+(w/2+gap)/2,w/2-gap]]:[[x,w]];
        for(const [cx,width] of panels){
          box(beam,cx,y-.115,cz,width,.21,len+.03,pitch);
          box(ink,cx,y+.01,cz,width,.11,len+.04,pitch);
          const count=Math.ceil(width/.32);
          for(let i=0;i<count;i++){
            const u=cx+width*((i+.5)/count-.5);
            rod(pick([tile,0x3e4549,0x515657]),u,y+.09,cz,.155,len+.07,.155,half+pitch);
            if(b===1)box(wood,u,h-.23,z+k*(reach-.28),.105,.15,.65,pitch);
          }
          for(let j=1;j<len/.48;j++)box(tile,cx,ya+.068+(yb-ya)*j*.48/len,z+k*(a*reach+run*j*.48/len),width,.04,.053,pitch);
        }
      }
      box(beam,x,h-.33,z+k*(reach-.5),w,.23,.22);
      box(cedar,x,h-.27,z+k*(reach-.61),w,.065,.52);
      if(sky){
        box(wood,x+k*3.1,top-.69,z,.26,.42,reach*1.26);
        box(wood,x,h+.23*rise-.25,z+k*.63*reach,6.4,.44,.24);
      }
    }
    for(const k of both){
      const gap=sky?3.1:0;
      box(tile,x+k*(w/2+gap)/2,top+.14,z,w/2-gap,.35,.36);
      rod(ink,x+k*(w/2+gap)/2,top+.36,z,.28,w/2-gap,.28,0,0,half);
      span(ink,[x+k*(w/2-.58),top+.34,z],[x+k*(w/2+.18),top+.71,z],.23);
    }
  }
  // A local wall frame: u follows the facade, positive offset is outdoors.
  function facade(x,z,width,h,side,k,library,gate,boat,sideDoor=false){
    const wall=(c,u,y,w,b,t=.3,o=0)=>side?box(c,x+k*o,y,z+u,t,b,w):box(c,x+u,y,z+k*o,w,b,t);
    const floors=library?3:1;
    for(let level=0;level<floors;level++){
      const base=level*4.2,H=library?Math.min(4.2,h-base):h;
      const door=(!side||sideDoor)&&!level,view=side&&((library&&k===1)||(k===-1&&(x===18||x===-72)));
      const start=door?2:0,bay=width/2-start,low=boat ? .54 : view ? .62 : 1.03,high=H-.86;
      if(door){
        wall(lime,0,3+(H-3)/2,4,H-3);wall(beam,0,3.16,4.85,.32,.56);
        wall(cedar,0,3.35,5.04,.085,.64);
        for(const j of both){
          wall(wood,j*2.16,1.5,.32,3,.5);wall(stone,j*2.2,.22,.4,.44,.58);
          wall(brass,j*2.16,2.78,.35,.055,.53);
        }
      }
      for(const j of both){
        const mid=j*(start+bay/2),opening=bay*(view ? .91 : boat ? .85 : gate ? .48 : .66);
        wall(lime,mid,base+low/2,bay,low);wall(lime,mid,base+(high+H)/2,bay,H-high);
        if(!level){wall(stone,mid,.25,bay,.5,.36);wall(ink,mid,.52,bay,.07,.39)}
        for(const a of both){
          if(view&&a===-j)continue;
          wall(lime,mid+a*(bay+opening)/4,base+(low+high)/2,(bay-opening)/2,high-low);
          wall(wood,mid+a*opening/2,base+(low+high)/2,.17,high-low,.36);
        }
        const extension=view?(bay-opening)/2:0;
        if(view&&j===1){
          wall(wood,0,base+high-.34,extension*2,.053,.105);
          wall(wood,0,base+high-.65,extension*2,.08,.15);
        }
        for(const y of [low,high])wall(beam,mid-j*extension/2,base+y,opening+extension+.42,.16,.48);
        const n=Math.ceil(opening/(view?3.8:1.34));
        for(let i=0;i<n;i++){
          const u=mid+opening*((i+.5)/n-.5),b=opening/n;
          if(i)wall(wood,u-b/2,base+(low+high)/2,.098,high-low,.2);
          for(const a of both){
            wall(cedar,u+a*b*.32,base+high-.34,.045,.65,.1);
            wall(wood,u+a*b*.21,base+high-.49,.042,.32,.12);
            if(!view&&!boat)wall(wood,u+a*b*.31,base+(low+high-.65)/2,.046,high-low-.65,.092);
          }
          wall(wood,u,base+high-.34,b,.053,.105);wall(wood,u,base+high-.65,b,.08,.15);
          if(!view&&!boat)wall(wood,u,base+low+.36,b,.06,.12);
        }
      }
      wall(beam,0,base+H-.27,width,.31,.44);wall(cedar,0,base+H-.48,width,.08,.39);
    }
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
    // on SwiftShader. Join short panels under the tiles, including upstairs.
    const cols=Math.ceil(w/1.65),rows=Math.ceil(d/1.65);
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      box(plank?beam:stone,x+w*((j+.5)/cols-.5),y-.102,z+d*((i+.5)/rows-.5),w/cols,.18,d/rows);
    }
    const n=Math.ceil(d/(plank?.42:1.12)),m=plank?1:Math.ceil(w/1.7);
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)box(pick(plank?boards:slabs),x+w*((j+.5)/m-.5),y-.017,z+d*((i+.5)/n-.5),w/m-.016,.034,d/n-.014);
  }
  function libraryFloor({x,base,dir}){
    const y=base+4.2;
    for(const [left,right] of [[-36,x-1.5],[x+1.5,-18]])floor((left+right)/2,0,right-left,18,y,true);
    for(const k of both)floor(x,7.5*k,3,3,y,true);
    for(let i=0;i<24;i++)box(pick(boards),x,base+.175*i+.09,dir*(i*.5-5.75),3,.17,.51);
    for(const u of [x-1.58,x+1.58]){
      span(beam,[u,base-.1,-dir*6],[u,y-.1,dir*6],.26,cube);
      for(let i=0;i<=12;i++){
        rod(wood,u,base+i*.35+.46,dir*(i-6),.085,.94,.085);
        if(i<12)rod(wood,u,y+.48,dir*(i-6),.085,.96,.085);
      }
      span(cedar,[u,base+.96,-dir*6],[u,y+.96,dir*6],.13);box(cedar,u,y+.96,0,.13,.12,12);
    }
  }
  for(const building of estate.buildings){
    const {id,x,z,w,d,h}=building;
    const lib=id==='library',boat=id==='work',gate=id==='gate';
    if(!boat)floor(x,z,w,d,.023,!gate&&id!=='hall');
    if(lib)estate.flights.forEach(libraryFloor);
    for(const k of both){
      facade(x,z+k*d/2,w,h,false,k,lib,gate,boat);
      facade(x+k*w/2,z,d,h,true,k,lib,gate,boat,estate.gangway(building,x+k*w/2,z));
      if(!boat)gable(x+k*w/2,z,d,h,k);
      for(const j of both){
        const u=x+j*(w/2-.44);
        post(u,z+k*(d/2+.4),h-.27);
        span(wood,[u,h-1.16,z+k*(d/2+.4)],[u-j*.87,h-.48,z+k*(d/2+.4)],.17,cube);
        lantern(x+j*2.88,gate?3.22:Math.min(3.35,h-1.12),z+k*(d/2+.69),gate?1.28:.83);
      }
      box(wood,x,h-.58,z+k*(d/2-.5),w,.32,.33);
      box(wood,x+k*w*.29,h-.39,z,.34,.46,d);
    }
    roof(x,z,w+(boat?1:.05),d,h,id==='hall'||id==='camp');
  }

  // Brush strokes rather than a web font: the plaque is legible before fonts
  // load and on devices without a CJK typeface. +Z is the front of the gate.
  box(beam,0,4,64.38,4.86,1.4,.22);
  for(const k of both){
    box(brass,0,4+k*.61,64.505,4.69,.035,.04);
    box(brass,k*2.32,4,64.505,.035,1.22,.04);
  }
  const glyphs=[
    [[[12,37],[87,34]],[[50,7],[48,39],[42,57],[31,74],[8,90]],[[50,36],[61,59],[75,77],[93,86]]],
    [[[38,5],[28,22],[10,37]],[[33,16],[67,15],[51,34]],[[24,35],[26,74]],[[24,35],[78,32],[76,73]],[[50,35],[50,70]],[[26,53],[76,51]],[[26,71],[76,69]],[[9,89],[91,86]]],
    [[[42,7],[55,20]],[[22,36],[73,32],[48,57],[24,74]],[[8,86],[25,73],[42,77],[63,85],[94,85]]],
    [[[45,5],[52,15]],[[16,17],[10,33]],[[16,20],[87,17],[81,30]],[[27,34],[74,32]],[[47,34],[33,43],[13,51]],[[40,40],[51,51],[57,67],[56,84],[49,92],[39,85]],[[47,50],[31,61],[13,68]],[[53,62],[34,77],[10,86]],[[78,42],[57,58]],[[57,56],[71,74],[92,84]]]
  ];
  glyphs.forEach((paths,i)=>paths.forEach(path=>{
    const point=([a,b])=>[(i-1.5)*1.06+(a-50)*.0102,4+(50-b)*.0108,64.53];
    for(let j=1;j<path.length;j++)span(0xffcf77,point(path[j-1]),point(path[j]),.067,cube);
  }));
  // Projecting tile hood and paired stepped brackets over the lintel.
  for(let i=-15;i<=15;i++){
    const lift=.43*(i/15)**6;
    box(ink,i*.264,4.99+lift,65.14,.27,.13,1.52,.22);
    rod(tile,i*.264,5.08+lift,65.14,.143,1.57,.143,half+.22);
    box(wood,i*.264,4.87+lift,65.14,.117,.134,1.46,.22);
    if(i%3===0)orb(brass,i*.264,4.91+lift,65.92,.064,.064,.044);
  }
  for(const j of both){
    for(let i=0;i<3;i++){
      box(wood,j*2.89,4.32+.15*i,64.65,.62+i*.28,.155,.91+i*.24);
      box(brass,j*2.89,4.34+.15*i,65.11+i*.12,.4+i*.28,.032,.025);
    }
    box(lime,11.6*j,1.79,58,9.2,3.58,.42);box(stone,11.6*j,.32,58,9.2,.64,.5);
    box(tile,11.6*j,3.61,58,9.36,.19,.88);box(ink,11.6*j,3.77,58,9.36,.14,.54);
    box(lime,16.1*j,1.79,55.5,.4,3.58,5);box(tile,16.1*j,3.61,55.5,.88,.19,5);
    box(stone,j*2.65,.32,65,.89,.64,.85);
    rod(ink,j*2.65,.7,65,.78,.13,.78);orb(stone,j*2.65,1,65,.67,.67,.67);
  }

  // The side garden walls have circular through-openings cut down to grade.
  function moon(x,z){
    const r=3.13,cy=2.18,H=5.78;
    for(const k of both)box(lime,x+k*(r+3.35),H/2,z,6.7,H,.43);
    for(let i=0;i<56;i++){
      const a=(i+.5)/28-1,v=Math.sqrt(1-a*a)*r;
      box(lime,x+a*r,(H+cy+v)/2,z,r/28,H-cy-v,.43);
      if(cy>v)box(lime,x+a*r,(cy-v)/2,z,r/28,cy-v,.43);
    }
    for(let i=0;i<64;i++){
      const a=i*PI/32;
      if(cy+r*sin(a)>.035)box(i%2?tile:0x51585a,x+r*cos(a),cy+r*sin(a),z,.35,.31,.54,0,0,a);
    }
    box(ink,x,H,z,20,.21,.95);box(tile,x,H+.18,z,20,.16,.64);
    for(const k of both)box(stone,x+k*6.55,.22,z,6.56,.44,.5);
  }
  moon(26,53);moon(-26,53);
  function walk(x,z,w,d){floor(x,z,w,d,.014,false)}
  walk(0,69.5,5,11);walk(0,50.5,5,11);walk(0,22,5,18);walk(0,-22,5,18);
  for(const k of both){
    walk(14.25*k,50,23.5,3.6);walk(26*k,58,3.6,12);
    walk(k*29,-20,3.5,24);walk(k*14.875,-22,24.75,3.5);
  }
  walk(27,27.6,3.5,41.2);walk(-26,42.6,3.5,11.2);walk(-26,18,3.5,18);
  walk(-43,0,14,3.9);walk(-17,0,2,4);walk(17,0,2,4);
  // Covered east gallery and the little open-sided listening pavilion.
  for(const k of both){
    for(let i=0;i<=6;i++){
      post(27+2.32*k,13+i*4,3.92);
      if(i%2===1)lantern(27+2.32*k,2.95,13+i*4);
    }
    box(beam,27+2.32*k,3.93,25,.32,.28,25);
    box(tile,27+1.69*k,4.59,25,3.73,.18,26,0,0,-k*.33);
    for(let i=0;i<78;i++)rod(ink,27+1.69*k,4.7,12.2+i*.33,.14,3.74,.14,0,0,half-k*.33);
  }
  box(ink,27,5.31,25,.32,.38,26);
  walk(48,24,10,10);
  for(let i=0;i<8;i++){
    const a=(i+.5)*PI/4,b=a+PI/4;
    const point=(r,y,t=a)=>[48+cos(t)*r,y,24+sin(t)*r];
    post(48+cos(a)*4,24+sin(a)*4,4.55);
    span(wood,point(4,4.43),point(4,4.43,b),.31,cube);
    span(ink,point(5.65,4.94),point(4.4,4.58),.21);
    span(tile,point(4.4,4.58),point(0,7.42),.2);
    if(i%2)lantern(48+cos(a)*3.41,3.52,24+sin(a)*3.41);
  }
  const cap=new T.ConeGeometry(.5,1,8,1,false,PI/8);
  put(cap,ink,48,5.91,24,10.4,3.23,10.4);orb(brass,48,7.66,24,.47,.59,.47);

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
  // Two pairs per half-span, mirrored about both axes. Share their positions
  // with the pond alone: the boat channel and tide gauge have no bridge.
  const lampsX=[3,12],railZ=1.94,lampY=1.21,waterY=-.45,pond=water.clone();
  pond.onBeforeCompile=shader=>{
    const posts=new T.Vector4(...lampsX,railZ,lampY-waterY);
    Object.assign(shader.uniforms,{posts:{value:posts},courtX:{value:estate.origin},dimmer});
    shader.fragmentShader=`uniform vec4 posts;
      uniform float courtX, dimmer;
    `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      if(dimmer>0.){
        // Continue the sightline to the virtual lamps below the water. Blur
        // along the line of sight and break the glint with the moving ripples.
        vec3 eye=vViewPosition*mat3(viewMatrix);
        vec2 surface=cameraPosition.xz-eye.xz-vec2(courtX,0.);
        vec2 image=surface-eye.xz*(posts.w/max(.05,eye.y));
        float x=abs(image.x)<.5*(posts.x+posts.y)?posts.x:posts.y;
        // Only the rail on the camera's side of the crossing can reflect onto
        // water the camera can see across the bridge; the far pool stays dark.
        // The centre line falls between the paired lamps, never on a lamp at 0.
        float side=clamp(cameraPosition.z/.8,-1.,1.);
        vec2 delta=image-vec2((image.x<0.?-1.:1.)*x,side*posts.z);
        float reach=length(eye.xz);
        vec2 axis=eye.xz/max(.01,reach);
        float ripple=clamp(8.*(diffuseColor.g-.15),-1.,1.);
        vec2 blur=vec2(dot(delta,vec2(-axis.y,axis.x))+.16*ripple,dot(delta,axis));
        blur/=vec2(.19,.3)+min(reach,14.)*vec2(.022,.31);
        float glint=exp(-dot(blur,blur))*(.04+.83*smoothstep(-.16,.45,ripple));
        totalEmissiveRadiance+=vec3(1.,.43,.12)*glint*dimmer;
      }`);
  };
  let gauge,tidePreview='live',liveTide=environment?.sample().tide;
  for(const [x,z,w,d] of [[0,0,30,26],[-66,0,26,50],[-81.5,34.5,17,17]]){
    const geo=new T.PlaneGeometry(w,d),uv=geo.attributes.uv;
    for(let i=0;i<4;i++)uv.setXY(i,uv.getX(i)*w/11,uv.getY(i)*d/8);
    const pool=new T.Mesh(geo,x===0?pond:water);pool.rotation.x=-half;pool.position.set(x,waterY,z);pool.receiveShadow=true;root.add(pool);
    if(z){gauge=pool;pool.position.y=-.73}
    for(const k of both){
      for(let i=0;i<w;i++)box(pick(slabs),x-w/2+i+.5,-.4,z+k*d/2,.99,.84,.34);
      for(let i=0;i<d;i++)box(pick(slabs),x+k*w/2,-.4,z+i-d/2+.5,.34,.84,.99);
    }
  }
  floor(-74,32,4,4.6,.025,true);
  for(const k of both){
    box(wood,-74,.45,32+2.2*k,3.9,.83,.14);box(cedar,-74,.94,32+2.2*k,4,.12,.19);
    rod(beam,-75.85,.14,32+2.2*k,.27,2.2,.27);
  }
  // A graduated staff makes the simulated tide readable from the balustrade.
  box(beam,-81,.02,32.35,.22,2.05,.32);
  for(let i=0;i<=17;i++)box(i%5===0?0xc34b32:paper,-80.88,.91-i*.1,32.35,.024,.048,i%5===0?.31:.17);
  floor(0,0,32,4,.032,false);
  for(const k of both){
    const z=k*railZ;
    for(let i=-5;i<=5;i++){
      const x=i*3;
      box(stone,x,.35,z,.29,1.2,.29);box(0xb9b5a7,x,.98,z,.37,.12,.37);
      if(lampsX.includes(Math.abs(x))){
        bounce(x,lampY,z,3.25);
        box(paper,x,lampY,z,.28,.34,.28,0,0,0,glow);
        for(const u of both)for(const v of both)box(beam,x+.14*u,lampY,z+.14*v,.03,.34,.03);
        box(ink,x,1.41,z,.46,.06,.46);box(stone,x,1.46,z,.32,.05,.32);
        orb(stone,x,1.53,z,.1,.1,.1);
      }else orb(stone,x,1.14,z,.27,.26,.27);
      if(i<5)for(let j=1;j<6;j++)box(stone,x+j*.5,.39,z,.1,.55,.135);
    }
    for(const y of [.1,.68])box(0xbab9ac,0,y,z,30,.17,.2);
  }
  for(const [cx,cz,dx,dz] of [[9,8,5,4],[-10,-7,4,4],[-11,10,3,2],[12,-10,2,2],[-55,17,1.8,5]]){
    for(let i=0;i<35;i++){
      const x=cx+(rand()*2-1)*dx,z=cz+(rand()*2-1)*dz,s=.34+rand()*.63;
      rod(pick([0x567242,0x768942,0x43735a]),x,-.425+rand()*.055,z,s,.024,s*.83,.09*rand(),rand()*PI);
      if(i%5)continue;
      const y=.05+rand()*.55;
      rod(0x4e653d,x,(y-.45)/2,z,.022,y+.45,.022);
      for(let j=0;j<7;j++){
        const a=j*2*PI/7;
        orb(j%2?0xf6c5bd:0xe98f98,x+.105*sin(a),y,z+.105*cos(a),.12,.29,.106,.88,a);
      }
      orb(0xedb454,x,y+.055,z,.11,.11,.11);
    }
  }
  floor(-66,0,14,50,.025,true);floor(-54.5,0,9,4,.025,true);floor(-77,15,4,6,.025,true);
  for(const k of both){
    box(beam,-66+6.88*k,-.31,0,.36,.63,49.98);
    for(let i=-6;i<=6;i++){
      if(i===0&&k>0)continue;
      rod(beam,-66+6.82*k,-.12,i*4,.39,1.43,.39);
      rod(brass,-66+6.82*k,.46,i*4,.42,.065,.42);
    }
    for(const x of [-78.6,-75.4])rod(wood,x,-.06,15+k*2.68,.29,1.41,.29);
    for(const x of [-72.3,-59.7]){
      box(wood,x,.55,10*k,.16,.9,11.5);box(cedar,x,1.04,10*k,.27,.12,11.66);
      lantern(x,1.94,k*5.2);rod(beam,x,1.48,k*5.2-.37,.079,2.95,.079);
      box(beam,x,2.82,k*5.2-.16,.09,.12,.64);
    }
  }

  const shutter=new T.Group(),shade=glow.clone();
  const perch=estate.furniture.find(f=>f.id==='cat');
  let cat,lastCat;
  // Reuse the same two lights in every room. Coordinates mark the occupied
  // bays, often several metres from the geometric centre of the building.
  const key=new T.PointLight(0xffd8a4,0,14,1.65),fill=new T.PointLight(0xffbb7d,0,12,1.65);
  root.add(shutter,key,fill);
  // Along the open walk, stagger the two fades so one lamp always covers
  // the other while it is dark and can move to its next fixed position.
  // Each row: lamp x/y/z, strength, then the four edges of its fade in eye Z.
  const west=[
    [0,3.5,66.6,54, 61,66,80,83],
    [0,3.7,48.2,30, 50,53,56,61],
    [-4.3,3.5,37.6,62, 24,29,46,50],
    [-6.3,2.9,17,22, 13,16,20,24]
  ],east=[
    [0,3,57,32, 55,59,80,83],
    [4.3,3.5,37.6,62, 28,33,50,55],
    [6.3,2.9,17,24, 13,16,24,28]
  ];
  const {smoothstep}=T.MathUtils;
  function lightWalk(light,rows,eyeZ,power){
    for(const [x,y,z,strength,start,on,off,end] of rows){
      if(eyeZ<=start||eyeZ>=end)continue;
      light.position.set(x,y,z);
      light.intensity=power*strength*smoothstep(eyeZ,start,on)*(1-smoothstep(eyeZ,off,end));
      return;
    }
    light.intensity=0;
  }
  const lamps={
    hearth:[22,2.66,.16,22, 25.62,2.69,2.48,12],loft:[-6.06,3.35,-36.5,26, -3.2,1.83,-38.6,9],
    library:[-21.75,2.85,-2.96,25, -21.75,2.85,2.96,25],cafe:[-30.29,2.78,31.6,24, -23.5,2.82,30,30]
  };
  function lightRoom(x,z,level,night){
    const brightness=.18+.82*night;
    if(z>=13&&Math.abs(x)<=13){
      const power=brightness*(1-smoothstep(Math.abs(x),10,13));
      lightWalk(key,west,z,power);lightWalk(fill,east,z,power);
      return;
    }
    let room,closest=1;
    for(const b of estate.buildings){
      if(b.id==='gate'||b.id==='hall')continue;
      const dx=Math.abs(x-b.x)/(b.w/2+5),dz=Math.abs(z-b.z)/(b.d/2+6);
      const distance=Math.max(dx,dz);
      if(distance<closest){room=b;closest=distance}
    }
    const bay=room?.id;
    if(!bay){key.intensity=fill.intensity=0;return}
    const y=bay==='library'?4.2*Math.round(level/4.2):0;
    const power=brightness*Math.min(1,(1-closest)*7);
    const p=lamps[bay];
    if(!p){
      key.position.set(room.x,3.4,room.z);key.intensity=power*37;fill.intensity=0;return;
    }
    key.position.set(p[0],p[1]+y,p[2]);key.intensity=power*p[3];
    fill.position.set(p[4],p[5]+y,p[6]);fill.intensity=bay==='loft'&&!lit?0:power*p[7];
  }
  function table(x,y,z,w,d){
    box(beam,x,y+.738,z,w,.1,d);box(cedar,x,y+.79,z,w+.012,.035,d+.012);
    for(const j of both){
      box(wood,x,y+.59,z+j*(d/2-.12),w-.2,.2,.1);
      box(brass,x,y+.595,z+j*(d/2-.065),.18,.038,.02);
      for(const k of both)box(wood,x+k*(w/2-.16),y+.36,z+j*(d/2-.12),.115,.72,.12);
    }
  }
  function tea(x,y,z){
    box(beam,x,y+.03,z,.95,.06,.54);
    orb(jade,x-.22,y+.19,z,.34,.24,.32);rod(brass,x-.22,y+.31,z,.2,.04,.2);
    orb(ink,x-.22,y+.35,z,.072,.067,.072);
    span(jade,[x-.13,y+.16,z],[x+.055,y+.29,z],.07);
    for(const k of both){
      rod(paper,x+.25,y+.13,z+k*.13,.158,.14,.158);
      rod(0x9e5424,x+.25,y+.203,z+k*.13,.134,.008,.134);
      rod(jade,x+.25,y+.09,z+k*.13,.17,.016,.17);
    }
  }
  const bindings=[0x394b58,0x925549,0x657661,0x4b6367,0xb7814e,0x9f866a];
  function shelf(x,y,z,w,d){
    // A borrowed view down the bridge framed between the two book towers.
    for(const k of both){
      for(const u of [1.05,d/2-.06])box(beam,x,y+1.59,z+k*u,w,3.18,.115);
      for(let i=0;i<6;i++){
        const Y=y+.14+i*.52;
        box(wood,x,Y,z+k*1.5,w,.065,1);
        for(let j=0;j<7;j++){
          const h=.26+rand()*.2,Z=z+k*(1.16+j*.118);
          box(pick(bindings),x,Y+.04+h/2,Z,w*.96,h,.103);
          for(const a of both)box(paper,x+a*w*.483,Y+h-.065,Z,.015,.094,.064);
        }
      }
    }
    box(beam,x,y+3.21,z,w,.12,d);box(cedar,x,y+.76,z,w,.08,d);
    box(wood,x,y+.37,z,w-.08,.74,2.05);
    for(const k of both)box(brass,x-w/2+.03,y+.52,z+k*.13,.05,.08,.09);
  }
  function brushes(x,y,z){
    rod(jade,x,y+.15,z,.19,.3,.19);
    for(let i=-2;i<=2;i++){
      const a=[x+.068*i,y+.5+rand()*.1,z+.03*i];
      span(cedar,[x,y+.09,z],a,.022);put(cone,ink,a[0],a[1]+.044,a[2],.043,.108,.043,0,0,-i*.12);
    }
  }
  const flax=0xe8cea0,rust=0xad5137,moss=0x42695e,clay=0xc58954;
  // Flat-woven mats with a double selvedge, lozenges and knotted ends.
  function mat(x,y,z,w,d,c){
    box(c,x,y+.009,z,w,.018,d);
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
  function paperLamp(x,y,z,s=1){
    bounce(x,y+.53*s,z,4.5);
    rod(wood,x,y+.042*s,z,.39*s,.084*s,.39*s);
    rod(brass,x,y+.21*s,z,.052*s,.36*s,.052*s);
    rod(paper,x,y+.53*s,z,.45*s,.56*s,.45*s,0,0,0,glow);
    for(const k of both){
      rod(beam,x,y+(.53+k*.28)*s,z,.48*s,.036*s,.48*s);
      rod(rust,x,y+(.53+k*.22)*s,z,.457*s,.018*s,.457*s);
    }
  }
  function sprig(x,y,z,s){
    // A pinched celadon vase and two sprays of flowering quince.
    orb(jade,x,y+.21*s,z,.39*s,.45*s,.39*s);
    rod(moss,x,y+.41*s,z,.15*s,.21*s,.15*s);
    rod(brass,x,y+.51*s,z,.18*s,.03*s,.18*s);
    for(const k of [-1,0,1]){
      const h=1.05+rand()*.49,lean=k*(.42+.26*rand())-.08;
      const p=u=>[x+s*(lean*u+.063*sin(u*6)),y+s*(.48+u*(h-.48)),z+s*(.09*cos(u*4+k)-k*.11)];
      let last=p(0);
      for(let i=1;i<=5;i++){
        const tip=p(i/5),[a,b,c]=tip;
        span(wood,last,tip,s*(.04-i*.004));last=tip;
        if(i===1)continue;
        const dir=i%2?-1:1;
        put(leaf,i%2?moss:0x70824b,a-dir*.055*s,b,c,.098*s,.21*s,.061*s,.42,i*.49,dir*.88);
        if(i<4&&rand()<.44)continue;
        const u=a+dir*.062*s,v=b+.024*s;
        for(let j=0;j<4;j++)orb(i%2?0xef9977:0xffd2ae,u+.039*s*sin(j*1.57),v+.039*s*cos(j*1.57),c,.081*s,.087*s,.085*s);
        orb(brass,u,v,c+.04*s,.052*s,.057*s,.049*s);
      }
    }
  }
  function books(x,y,z){
    for(let i=0;i<4;i++){
      const a=i*.085;
      box(paper,x,y+.042+i*.084,z,.462,.072,.31,0,a);
      box(pick(bindings),x,y+.082+i*.084,z,.48,.016,.33,0,a);
      box(ink,x-.22,y+.045+i*.084,z+.22*sin(a),.052,.083,.33,0,a);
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
    pad(moss,0,.04,.495,length-.15,.17,depth-.2);
    pad(flax,0,.04,.477,length-.135,.014,depth-.18);
    for(const k of both){
      pad(wood,k*(length/2-.06),0,.64,.12,.54,depth);
      pad(clay,k*(length/2-.06),0,.918,.13,.04,depth+.02);
      pad(k<0?rust:flax,k*length*.28,-.187,.819,.65,.57,.21,-.25);
      pad(k<0?flax:rust,k*length*.28,-.071,.805,.47,.034,.025,-.25);
    }
  }
  function cupboard({id,x,z,y,w,d,h:top=.89}){
    box(beam,x,y+top/2,z,w-.07,top-.14,d-.06);box(cedar,x,y+top-.04,z,w,.08,d);
    const n=Math.round(w/.65);
    for(let i=0;i<n;i++){
      const u=x+w*((i+.5)/n-.5);
      box(wood,u,y+.46,z+d/2,w/n-.022,.7,.068);
      box(cedar,u,y+.46,z+d/2+.04,w/n-.14,.56,.019);
      rod(brass,u,y+.61,z+d/2+.076,.072,.062,.072,half);
    }
    if(id==='bookcase'){
      for(let j=0;j<3;j++)for(let i=-3;i<=3;i++){
        const h=.24+rand()*.18,u=x+i*.14;
        box(pick(bindings),u,y+.86+j*.46+h/2,z+d/2,.13,h,.22);
        box(paper,u,y+.8+j*.46+h,z+d/2+.114,.08,.115,.011);
      }
    }else if(id==='chest'){
      sprig(x,y+top,z,.85);
    }else{
      sprig(x+w*.33,y+top,z,1.06);paperLamp(x-w*.34,y+top,z,1.18);
      if(id==='teaShelf')tea(x,y+top,z);else books(x,y+top,z);
    }
  }
  function garden({id,x,z,w,d}){
    const tall=id==='flowers',h=tall?.62:.28;
    if(tall){
      rod(0x435f5a,x,.29,z,w*.81,.55,d*.81);rod(jade,x,.55,z,w,.14,d);
      rod(beam,x,.62,z,w*.86,.022,d*.86);
      sprig(x,.55,z,1.32);
    }else{
      box(stone,x,.13,z,w,.26,d);box(beam,x,.262,z,w-.09,.02,d-.09);
    }
    for(let i=0;i<26;i++){
      const a=i*2.4,r=.12+.36*rand(),u=x+sin(a)*r*w,v=z+cos(a)*r*d,b=h+.025+rand()*.18;
      put(rock,pick([0x48654a,0x57744a,0x779151]),u,b,v,.38,.31,.43,0,a);
      put(leaf,0x8c9f54,u,b+.17,v,.19,.57,.12,.94,a);
      if(i%3===0)orb(i%2?0xef9f76:flax,u,b+.21,v,.17,.14,.17);
    }
  }
  for(const item of estate.fittings){
    const {id,x,z,y,w,d}=item;
    if(id==='planter'||id==='flowers')garden(item);
    if(id==='stool'||id==='bench'){
      seat(x,y,z,w,d);box(id==='bench'?moss:rust,x,y+.48,z,w-.064,.118,d-.06);
      for(const k of both)box(flax,x+k*(w/2-.13),y+.49,z,.045,.113,d-.048);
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
  for(const [x,z,w,d,c] of [[-6,38,4.55,4.12,rust],[6,37,4.77,4.12,moss],[23,1,5.35,4.29,0x964837],
    [31.55,-4.7,4.51,3.86,rust],[-5,-37,5.69,4.9,0x9a493b],[5,-38.9,4.3,4.15,moss],[-29,32,4.36,3.56,moss],[-21.9,29,4.3,3.4,rust]])mat(x,.026,z,w,d,c);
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
    blind(27+k*5.5,3.62,-6.71,4.74);blind(k*5.5,4.12,-44.71,4.74);
    blind(-26+k*4.5,3.12,27.28,3.39);blind(k*6.5,5.1,31.3,6.06);
    // A pair of pendant lights brings the scale of the six-metre hall down to the table.
    rod(beam,k*5.57,4.89,37.75,.036,2.63,.036);lantern(k*5.57,3.55,37.75,1.14);
    lantern(k*2.68,2.39,31.58,.85);rod(wood,k*2.68,3.96,31.58,.045,2.46,.045);
    for(const y of [0,4.2,8.4])lantern(-20.85,y+2.74,k*2.46,.75);
  }
  for(const [x,z,h] of [[20.8,-2,4.5],[25.62,2.48,4.5],[-7.3,-37.5,5],[4,-38,5],[-30.5,31.8,4],[-23,29,4]]){
    rod(beam,x,(h+3)/2,z,.033,h-3,.033);lantern(x,2.89,z,.84);
  }
  for(const {id,x,z,w,d,y} of estate.furniture){
    if(['desk','paint','tea','vinyl'].includes(id))table(x,y,z,w,d);
    if(id==='books')shelf(x,y,z,w,d);
    if(id==='tea')tea(x,.81,z);
    if(id==='desk'){
      box(paper,x,.82,z,.82,.025,.56);box(beam,x,.835,z,.015,.014,.56);
      for(let i=0;i<10;i++)for(const k of both)box(0x74624c,x+k*.21,.837,z-.19+i*.042,.21+rand()*.115,.004,.009);
      books(x-.79,.81,z+.19);paperLamp(x-.89,.81,z-.28,.88);
      brushes(x+.82,.81,z-.22);rod(ink,x+.55,.842,z+.18,.23,.07,.19);
    }
    if(id==='window'){
      box(wood,x,.8,z,w,.11,d);rod(jade,x,.975,z,.24,.28,.24);
      for(let i=-1;i<=1;i++){
        span(wood,[x,1,z],[x,1.56,z+i*.21],.014);
        orb(0xe49e90,x,1.56,z+i*.21,.12,.13,.12);
      }
      shutter.position.set(x-.35,0,z);parent=shutter;
      for(let i=-4;i<=4;i++)box(wood,0,1.9,i*.24,.073,2.14,.048);
      for(const h of [.86,1.17,2.63,2.97])box(cedar,0,h,0,.087,.065,2.03);
      parent=root;
    }
    if(id==='cat')seat(x,y,z,w,d);
    if(id==='bed'){
      box(beam,x,.26,z,w,.46,d);box(paper,x,.55,z,w-.07,.2,d-.04);
      box(0x687e79,x,.691,z+.23,w-.04,.15,d-.53);box(0xb78751,x,.772,z+.67,w-.03,.023,.15);
      for(const k of both){
        orb(0xf8ecd3,x+k*.54,.73,z-.67,.94,.23,.48);
        for(const j of both)rod(wood,x+k*1.13,1.46,z+j*.92,.098,2.92,.098);
        box(wood,x,2.87,z+k*.92,w,.23,.12);box(wood,x+k*1.13,2.87,z,.12,.23,d);
        // Lined canopy, folded quilt and tied-back linen panels.
        box(rust,x,2.73,z+k*.978,w,.28,.042);box(brass,x,2.63,z+k*1.003,w,.035,.023);
        for(let j=0;j<6;j++){
          const c=j%2?0xf1cfa0:0xd9a474;
          rod(c,x+k*1.09,1.65,z-.84+j*.1,.129,2.22,.15);
          const u=x+k*(1.14-j*.031);
          const front=z+1.006-j*.013;
          span(c,[u,1.42,front],[u-k*j*.077,2.69,front],.15,cube);
          span(c,[u,1.42,front],[u-k*j*.034,.26,front],.14,cube);
        }
        box(rust,x+k*1.045,1.42,z+.99,.35,.107,.21);
        box(flax,x+k*.48,1.06,z-.81,.92,.63,.22,-.26);
        box(clay,x+k*.46,.78,z+.69,.033,.022,.5);
      }
      box(wood,x,1,z-.951,w,1.6,.11);box(clay,x,.79,z+.71,w-.13,.073,.46);
      for(const a of [-.12,.12])box(flax,x,.83,z+.71+a,w-.15,.015,.024);
    }
    if(id==='lamp'){
      box(wood,x,.31,z,w,.62,d);rod(brass,x,.82,z,.06,.48,.06);
      rod(paper,x,1.17,z,.48,.49,.48,0,0,0,shade);
      for(const k of both)rod(beam,x,1.17+k*.24,z,.49,.032,.49);
    }
    if(id==='vinyl'){
      box(ink,x,.875,z,w-.12,.13,d-.09);rod(0x201d20,x-.19,.96,z,.7,.041,.7);
      rod(0xb45e42,x-.19,.988,z,.23,.022,.23);span(brass,[x+.46,1,z-.28],[x+.09,1,z+.11],.034);
      for(let j=0;j<3;j++)rod(brass,x+.35+j*.094,.96,z+.29,.066,.06,.066);
    }
    if(id==='scope'){
      for(let i=0;i<3;i++)span(wood,[x+.48*cos(i*2.094),0,z+.48*sin(i*2.094)],[x,1.3,z],.068);
      const aim=t=>[x,1.42+t*.912,z-t*.41];
      span(ink,aim(-.52),aim(.58),.22);span(brass,aim(.42),aim(.6),.26);
      span(jade,aim(.6),aim(.61),.22);span(brass,aim(-.68),aim(-.52),.114);
    }
    if(id==='paint'){
      box(cedar,x,1.53,z-.18,1.4,1.35,.09);box(paper,x,1.53,z-.12,1.32,1.25,.04);
      orb(0xc46c46,x+.24,1.87,z-.09,.205,.205,.017);
      for(let i=0;i<16;i++){
        const h=.32+.54*rand();
        put(cone,i%2?0x657e77:0x44575a,x-.49+i*.064,.96+h/2,z-.084+i*.001,.31,h,.017);
      }
      brushes(x+.9,.81,z);for(let i=0;i<6;i++)rod(pick(bindings),x-.48+i*.19,.84,z+.27,.15,.057,.15);
    }
  }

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
  for(const [x,z] of [[15,56],[-15,56],[32,43],[20,33],[18,24],[-18,20],[-39,10],[-41,-12],[42,-6],[9,-18],[-22,-26],[8,-51],[-51,33],[-82,-8],[51,10]])bamboo(x,z);
  // Short stepping stones lead off the path to the seats facing the lotus.
  for(const k of both){
    const x=k<0?-7.9:7.3;
    walk(x,17.76,4.4,2.87);
    for(let j=0;j<5;j++){
      const u=k*(2.79+j*(Math.abs(x)-4.82)/5);
      rod(pick(slabs),u,.005,17.76+.16*sin(j*1.8),.71,.03,.95,0,.23*sin(j));
    }
  }
  for(const [x,z] of [[-7,67],[7.3,67],[-6.6,54],[9,47],[-7.4,21],[10.45,17.8],[5.27,23.2],[-6,27]]){
    for(let i=0;i<13;i++){
      const a=i*2.4,r=.34+rand()*1.3,u=x+cos(a)*r,v=z+sin(a)*r*.72;
      put(rock,i%3?pick([0x405935,0x617942,0x6c814a]):stone,u,.2,v,1.1,.47+rand()*.56,1.04,0,a,.19);
      for(let j=0;j<4;j++)put(leaf,pick([0x6d9147,0x8b9142,0x4c7445]),u+.31*sin(j),.57,v+.31*cos(j),.32,.8,.22,.73,a+j);
    }
  }
  // Soft falloff on the paths, even outside the two active room lights.
  const halo=new Uint8Array(64*64*4);
  for(let i=0;i<4096;i++){
    const r=hypot(i%64-31.5,(i>>6)-31.5)/32;
    halo.set([255,255,255,255*Math.max(0,1-r)**2],4*i);
  }
  const wash=new T.DataTexture(halo,64,64);wash.magFilter=T.LinearFilter;wash.needsUpdate=true;
  const spill=new T.MeshBasicMaterial({map:wash,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const patch=new T.PlaneGeometry();
  for(const k of both){
    for(const z of [69,48,27,16,-17,-27]){
      const x=k*3.7;
      // The grass halos stop short of the centre. Let the stone catch
      // light from both rows even when the two room lights are indoors.
      bounce(x,1.07,z,8.3);
      put(patch,0xffac5a,x,.035,z,6.5,6.5,1,-half,0,0,spill);
      box(stone,x,.36,z,.32,.72,.32);box(ink,x,.78,z,.74,.13,.74);
      box(paper,x,1.07,z,.49,.49,.49,0,0,0,glow);
      put(cone,tile,x,1.54,z,1.38,.49,1.38,0,PI/8);
      orb(stone,x,1.81,z,.21,.22,.21);
    }
    // Thin runnels and gravel within the hall's open sky well.
    box(ink,k*2.87,.035,38,.32,.028,9.8);
    for(let j=0;j<80;j++)put(rock,pick(slabs),k*(2.77+rand()*.21),.055,33.26+rand()*9.5,.13,.07,.19,0,j);
    for(const j of both){
      post(k*3.28,38+j*4.87,6.26);lantern(k*3.76,4.69,38+j*4.88);
      box(beam,k*6.82,5.9,38+j*4.87,7.3,.39,.34);
      span(cedar,[k*3.28,4.86,38+j*4.87],[k*4.51,5.88,38+j*4.87],.21,cube);
      rod(jade,k*8,.57,38+j*4.91,.86,1.14,.86);
      for(let i=0;i<14;i++)put(leaf,0x557249,k*8+.29*sin(i),1.52,38+j*4.91+.29*cos(i),.29,1.6,.1,.48+rand(),i);
    }
  }

  for(const {g,mat,parent:group,items} of cells.values()){
    const batch=new T.InstancedMesh(g,mat,items.length);
    items.forEach(([matrix,c],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,tint.setHex(c))});
    // Scaling a unit sphere by the longest axis of a beam or paving slab
    // reaches across several courts. Fit the sphere around the actual batch.
    batch.computeBoundingBox();
    batch.boundingSphere=batch.boundingBox.getBoundingSphere(new T.Sphere());
    batch.castShadow=mat===matte&&g!==leaf;batch.receiveShadow=true;
    group.add(batch);
  }
  cells.clear();
  let open=false,lit=true,last;
  function act(id,point){
    if(id==='tide'){tidePreview=tidePreview==='high'?'low':'high';return tidePreview}
    if(id==='resetTide'){tidePreview='live';return tidePreview}
    if(id==='window')return open=!open;
    if(id==='lamp')return lit=!lit;
    return cat?.act(id,point);
  }
  function update(t,night,x,z,level,walkerX=x,walkerZ=z){
    const dt=last===undefined?0:Math.max(0,t-last);last=t;
    const near=(u,v,r)=>Math.abs(x-u)<r&&Math.abs(z-v)<r;
    waterMap.offset.set(.006*t,.016*t);
    const tide=environment?.sample().tide;if(tide)liveTide=tide;
    const live=liveTide?.gauge??-.73;
    const target=tidePreview==='high'?-.12:tidePreview==='low'?-.73:live;
    gauge.position.y+=(target-gauge.position.y)*(1-Math.exp(-dt*1.1));
    glow.emissiveIntensity=.28+night*1.24;
    dimmer.value=night;
    spill.opacity=night*.37;
    shade.emissiveIntensity=lit?1.36:0;
    lightRoom(x,z,level,night);
    shutter.position.z+=((open?-4.12:-2)-shutter.position.z)*(1-Math.exp(-dt*5));
    // Build the articulated mesh only on the first approach to the study.
    if(near(perch.x,perch.z,24)){
      if(!cat){
        cat=makeXiaoju(T);
        cat.root.position.set(perch.x,.557,perch.z);root.add(cat.root);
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
  return {root,update,act,tide,get kitten(){return cat?.kitten}};
}
