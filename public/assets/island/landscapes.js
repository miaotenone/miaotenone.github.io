// Classic script. All geometry, including the collision survey, is site-local.
function islandPortrait(T,id,loadMonument){
  'use strict';
  const root=new T.Group(),solid=[],time={value:0},night={value:0};
  const {sin,cos}=Math;
  root.name=id;
  let seed=57913;
  function span(lo=0,hi=1){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return lo+(hi-lo)*seed/4294967296;
  }
  const pick=palette=>palette[Math.floor(span(0,palette.length))];
  // Tiled noise in object metres: fine speckle, larger mottling and the
  // cooler shadows from weathering. No network textures or new render pass.
  const pixels=new Uint8Array(128*128*4);
  for(let i=0;i<pixels.length;i++)pixels[i]=span(0,256);
  const grain=new T.DataTexture(pixels,128,128);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=grain.needsUpdate=true;
  function finish(kind,paint,options={}){
    const material=new T.MeshLambertMaterial(options);
    material.customProgramCacheKey=()=>kind;
    material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{grain:{value:grain},clock:time,darkness:night});
      s.vertexShader='varying vec3 siteP,siteEye;\n'+s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        siteP=transformed;
        #ifdef USE_INSTANCING
          siteP=(instanceMatrix*vec4(siteP,1.)).xyz;
        #endif
        siteEye=cameraPosition-(modelMatrix*vec4(siteP,1.)).xyz;`);
      s.fragmentShader='uniform sampler2D grain;uniform float clock,darkness;varying vec3 siteP,siteEye;\n'+
        s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+paint);
    };
    return material;
  }
  const stone=`
    vec2 p=siteP.xz+siteP.y*vec2(.7,-1.1);
    diffuseColor.rgb*=.61+.32*texture2D(grain,p*.44).r+.3*texture2D(grain,p*.037).g+.16*texture2D(grain,p*.004).b;`;
  const stoneMat=finish('stone',stone);
  // Four crossing sprays per bough. Grow the leaf mask once, from dense
  // clusters near the stem to a broken, translucent-looking outer silhouette.
  const mask=new Uint8Array(128*128*4);
  for(let i=0;i<240;i++){
    const angle=i*2.4,d=span(0,51),x=64+d*cos(angle),y=64+d*sin(angle);
    const light=span(.46,.87)+.25*(y/64-.5);
    for(let j=0;j<30;j++){
      const u=Math.floor(x+span(-10,10)),v=Math.floor(y+span(-9,9));
      const c=Math.min(255,light*span(187,305));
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
  const foliage=finish('leaves',`
    vec2 p=siteP.xz+siteP.y*vec2(.5,-1.3);
    vec2 leaf=texture2D(grain,p*.09).rg;
    diffuseColor.rgb*=.82+.73*leaf.x+.48*texture2D(grain,p*.03).b;
    diffuseColor.rgb+=vec3(.11,.13,.018)*smoothstep(.62,.9,leaf.y);`,
    {map:spray,alphaTest:.43,side:T.DoubleSide,vertexColors:true});
  // A spray represents a volume of little leaves facing many directions.
  // Light by the crown, not the individual cutout planes, at their seams.
  const onLeaves=foliage.onBeforeCompile;
  foliage.onBeforeCompile=s=>{
    onLeaves(s);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
      normal=mat3(viewMatrix)*normalize(vec3(.12,1.,.15));`);
  };
  const water=finish('pools',`
    vec2 p=siteP.xz;
    vec2 ripples=texture2D(grain,p*vec2(.023,.18)+clock*.014).rg-.5;
    float gleam=texture2D(grain,p*vec2(.005,.021)+ripples*.009).r;
    vec3 eye=normalize(siteEye);
    float bank=smoothstep(.08,.84,vColor.b);
    float sky=clamp(1.05-abs(eye.y)*.42+.24*ripples.r+.23*gleam,.0,1.);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.81,.94),bank*sky*.48);
    diffuseColor.rgb*=.61+.44*gleam+.29*ripples.g;
    diffuseColor.rgb+=vec3(1.3,1.1,.75)*smoothstep(.27,.44,ripples.r)*gleam*(1.-darkness);`,
    {vertexColors:true,side:T.DoubleSide});
  // Reserve half alpha in the opaque scene buffer for open water. Rice fields
  // and lotus pools can be at any elevation above the sea.
  const poolShader=water.onBeforeCompile;
  water.onBeforeCompile=s=>{
    poolShader(s);
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`#include <opaque_fragment>
      gl_FragColor.a=.5;`);
  };

  // One draw per primitive/material pair, irrespective of planting density.
  const cube=new T.BoxGeometry(),post=new T.CylinderGeometry(.39,.5,1,7);
  const ball=new T.IcosahedronGeometry(.5,0),bough=new T.BufferGeometry();
  const tint=[],coords=[],uv=[],faces=[];
  for(let j=0;j<4;j++){
    const angle=j*Math.PI/3,n=j*4;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const x=(u-.5)*1.28,y=(v-.5)*1.25,f=.51+.96*v;
      if(j===3)coords.push(x,.01,y);
      else coords.push(x*cos(angle)+.26*y*sin(angle),y,-x*sin(angle)+.26*y*cos(angle));
      uv.push(u,v);tint.push(f,f,f*.94);
    }
    faces.push(n,n+1,n+2,n,n+2,n+3);
  }
  bough.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  bough.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  bough.setAttribute('color',new T.Float32BufferAttribute(tint,3));bough.setIndex(faces);bough.computeVertexNormals();
  const batches=new Map(),pose=new T.Object3D(),up=new T.Vector3(0,1,0),direction=new T.Vector3();
  function place(geo,x,y,z,w,h,d,color,yaw=0,rx=0,rz=0,mat=stoneMat){
    pose.position.set(x,y,z);pose.scale.set(w,h,d);
    if(yaw?.isQuaternion)pose.quaternion.copy(yaw);else pose.rotation.set(rx,yaw,rz,'YXZ');
    pose.updateMatrix();
    if(!batches.has(geo))batches.set(geo,[]);
    const byMat=batches.get(geo);
    let batch=byMat.find(b=>b.mat===mat);
    if(!batch){batch={mat,parts:[]};byMat.push(batch)}
    batch.parts.push([pose.matrix.clone(),new T.Color(color)]);
  }
  const box=(...a)=>place(cube,...a),rock=(...a)=>place(ball,...a);
  function beam([x,y,z],[u,v,w],d,color){
    direction.set(u-x,v-y,w-z);
    place(post,(u+x)/2,(v+y)/2,(w+z)/2,d,direction.length(),d,color,pose.quaternion.setFromUnitVectors(up,direction.normalize()));
  }
  function puff(x,y,z,w,h,d,color){
    place(bough,x,y,z,w,h,d,color,span(0,6.28),span(-.27,.27),span(-.28,.28),foliage);
  }
  function tree(x,y,z,h,pine=false){
    const bark=pick([0x533825,0x5b4535,0x43372d]),bend=span(-.08,.08)*h;
    beam([x,y-.28,z],[x+bend,y+.88*h,z],.051*h,bark);
    const leaves=pine?[0x234b35,0x305833,0x335336,0x436844]:[0x537736,0x6b893e,0x355e35,0x517a42];
    for(let j=0;j<7;j++){
      const a=j*2.4+h,r=h*(pine?.14:.19)*(1-j/8),u=x+bend+r*cos(a),v=z+r*sin(a),t=y+h*(.39+j*.084);
      beam([x+.65*bend,t-.17*h,z],[u,t,v],h*.022,bark);
      const w=h*(pine?.46:.55)*(1-j*.066);
      puff(u,t,v,w,h*(pine?.28:.38),w*.91,pick(leaves));
    }
  }
  function sign(x,y,z,w,h,angle,text,bg,ink){
    const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);
    const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
    g.strokeStyle=ink;g.lineWidth=3;g.strokeRect(8,8,c.width-16,c.height-16);
    g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';
    g.font=`bold ${Math.min(c.height*.78,925/text.length)}px KaiTi,serif`;g.fillText(text,512,c.height*.51);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map}));
    mesh.rotation.y=angle;mesh.position.set(x,y,z);root.add(mesh);return mesh;
  }
  // Coloured indexed strips for terrain, paving, masonry and water.
  function surface(name,material=finish('soil',stone,{vertexColors:true,side:T.DoubleSide}),parent=root){
    const points=[],colors=[],indices=[],c=new T.Color();
    function vertex(p,color,gain=1){
      const i=points.length/3;points.push(...p);c.set(color);
      colors.push(c.r*gain,c.g*gain,c.b*gain);return i;
    }
    function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
    function bake(){
      const geo=new T.BufferGeometry();geo.setIndex(indices);
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,material);mesh.receiveShadow=true;mesh.name=name;parent.add(mesh);return mesh;
    }
    return {vertex,quad,bake};
  }
  const k={yard:root,solid,span,pick,finish,stoneMat,water,box,rock,beam,puff,tree,sign,surface};
  let ready=Promise.resolve();
  switch(id){
    case 'orange':ready=orangeGrove(T,k,loadMonument);break;
    case 'former':formerGrounds(T,k);break;
    case 'terraces':riceTerraces(T,k);break;
    case 'pagoda':pagodaHill(T,k);break;
    default:throw new RangeError(`Unknown island portrait: ${id}`);
  }
  for(const [geo,byMat] of batches)for(const {mat,parts} of byMat){
    const mesh=new T.InstancedMesh(geo,mat,parts.length);
    parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
    mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  }
  batches.clear();
  const animate=k.farmUpdate;
  function update(t,n=0,distance){time.value=t;night.value=n;animate?.(t);k.focus?.(distance)}
  return {root,solid,update,ready,floor:k.floor};
}

// Yan'an, Ling Shan Temple pagoda. The high first stage has two portals;
// above them the vaulted windows change compass points from floor to floor.
function pagodaHill(T,k){
  const {PI,sin,cos,tan,hypot,min,max,abs}=Math;
  const {surface,finish,solid,pick,span,tree,puff,rock,box,beam}=k;
  const summit=13.6,foot=52,landing=12;
  function hillside(x,z){
    const r=hypot(x,z),f=min(1,max(0,(r-landing)/(foot-landing)));
    const fold=sin(.12*x+.2*z)+.54*cos(.26*x-.11*z)+.34*sin(.44*x+.29*z);
    // Keep the axis below the stone flights and break up the flanks with
    // small spurs along the loess ridge. All edges sink through y=0.
    const clearance=z>10&&abs(x)<=4?.29:0;
    return summit*(1-f)-.1*f+sin(PI*f)*min(1,max(0,(abs(x)-3)/8))*(1.1+fold*1.44)-clearance;
  }
  const hill=surface('宝塔山');
  for(let j=0;j<=52;j++)for(let i=0;i<=52;i++){
    const x=i*2-52,z=j*2-52,y=hillside(x,z);
    const col=y<2?0x8f924f:sin(.25*x+.16*z)>.6?0xa18c53:0x698042;
    const a=hill.vertex([x,y,z],col,span(.76,1.15));
    if(i&&j)hill.quad(a-54,a-1,a,a-53);
  }
  hill.bake();solid.push([0,0,6.2]);
  // Summit pavement, central stone stairs and squat capped balusters.
  for(let i=-9;i<=9;i++)box(0,summit-.034,i,2*Math.round(Math.sqrt(111-i*i)),.1,.99,0xb7ae92);
  const steps=80,tread=(foot-landing)/steps;
  // Share the surveyed flight with the walker. Only the approach between
  // the balusters and the summit pavement are passable on the wooded hill.
  k.floor=(x,z)=>{
    const r=hypot(x,z);
    if(r>foot+.74)return 0;
    if(r<9.6)return summit;
    if(abs(x)>1.7||z<0)return null;
    const i=max(0,min(steps,Math.round((z-landing)/tread)));
    return summit*(1-i/steps);
  };
  for(let i=0;i<=steps;i++){
    const h=summit*(1-i/steps),z=landing+i*tread;
    box(0,h-.11,z,5.4,.33,tread,i%3?0xbbae91:0xaca390);
    box(0,h+.033,z+.248,5.43,.044,.054,0xd4c9b2);
    if(i%8)continue;
    for(const s of [-1,1]){
      const x=s*2.57;
      box(x,h+.42,z,.31,1.07,.31,0xac9c7d);
      box(x,h+.96,z,.39,.11,.39,0xcdc2a2);
      if(i)for(const y of [.28,.77])beam([x,h+y,z],[x,h+y+1.36,z-4],.14,0xd4caa8);
    }
  }
  box(0,summit-.052,10.85,6,.1,2.5,0xc2b494);
  box(0,-.049,59,6,.16,14,0xbba889);
  for(let i=0;i<490;i++){
    const a=i*2.4,r=span(13,51),x=r*sin(a),z=r*cos(a),y=hillside(x,z);
    if(z>0 && abs(x)<5)continue;
    if(i%2===0){
      const h=span(3.1,8.2);
      tree(x,y-.12,z,h,i%3!==0);
    }else puff(x,y+.32,z,span(3.1,6),span(2.1,3.9),span(2.8,5.8),pick([0x425821,0x6b7427,0x5c7c32]));
  }
  for(let j=0;j<780;j++){
    const a=span(0,6.28),r=span(13,51),x=r*sin(a),z=r*cos(a);
    if(z>0&&abs(x)<4.6)continue;
    const y=hillside(x,z);
    puff(x,y+.22,z,span(1.23,3),span(.62,1.59),span(1.7,3),pick([0x517032,0x718745,0x456127]));
  }
  for(const s of [-1,1])for(let j=0;j<100;j++){
    const x=s*span(3.24,5.6),z=span(12,51),y=hillside(x,z);
    puff(x,y+.2,z,1.62,1.21,1.8,pick([0x658329,0x788639,0x8b8937]));
    for(let i=0;i<7;i++)rock(x+span(-.5,.5),y+span(.6,.82),z+span(-.35,.35),.18,.23,.2,pick([0xcf8144,0xe7b249,0xe2b755]));
  }

  const tower=new T.Group();tower.name='岭山寺塔';tower.position.y=summit;k.yard.add(tower);
  // Running bond on each of the eight faces. Retain mortar in closeups but
  // filter it out at distance so the courses don't shimmer when walking.
  const brick=finish('lingShan',`
    float face=floor(atan(siteP.x,siteP.z)*1.27323954+.5)*.78539816;
    float x=dot(siteP.xz,vec2(cos(face),-sin(face)));
    vec2 p=vec2(x,siteP.y)*vec2(2.78,8.6);
    p.x+=.5*mod(floor(p.y),2.);
    vec3 fired=texture2D(grain,(floor(p)+.5)/128.).rgb;
    vec2 aa=max(vec2(.005),fwidth(p));
    vec2 edge=min(fract(p),1.-fract(p));
    vec2 m=1.-smoothstep(vec2(.01,.025),vec2(.023,.05)+aa*.5,edge);
    float mortar=max(m.x,m.y)*(1.-smoothstep(.21,1.2,aa.y));
    vec2 age=texture2D(grain,vec2(x*.019,siteP.y*.005)).gb;
    diffuseColor.rgb*=.51+.37*fired.g+.28*age.x+.19*age.y+.17*texture2D(grain,siteP.xy*.23).g;
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.15,.93,.81),fired.b);
    diffuseColor.rgb*=(1.-.34*mortar)*(.99-.27*sin(face));
    diffuseColor.rgb*=vec3(1.,1.,1.)+darkness*vec3(1.35,.63,.18);`,{vertexColors:true,side:T.DoubleSide});
  const masonry=surface('塔身与叠涩出檐',brick,tower);
  const half=tan(PI/8),apothem=4.6/(2*half);
  const levels=[0,8.45,13.15,17.61,21.88,25.96,29.87,33.6,37.16,40.62];
  const openings=[[0,4],[2,6],[6],[0,4],[4],[6],[0],[4],[0,2,4,6]];
  const wall=0xb19a82,trim=0x967d64,shade=0x514336;
  for(let side=0;side<8;side++){
    const a=side*PI/4,dx=sin(a),dz=cos(a);
    const point=(x,y,r)=>[x*dz+r*dx,y,r*dz-x*dx];
    function panel(A,B,C,D,color,gain=1){
      const add=p=>masonry.vertex(point(...p),color,gain);
      masonry.quad(add(A),add(B),add(C),add(D));
    }
    function band(y,r,h,s,color){
      panel([-r*half,y,r],[r*half,y,r],[s*half,h,s],[-s*half,h,s],color);
    }
    for(let i=0;i<9;i++){
      const bottom=levels[i],floor=levels[i+1],r=apothem-i*.365;
      const eave=floor-(i===0?1.38:1.04),w=r*half,door=i===0;
      const aperture=openings[i].includes(side);
      if(!aperture)band(bottom,r,eave,r,wall);
      else{
        const sill=bottom+(door?0:.32),radius=door?.8:.45;
        const spring=sill+(door?2.55:1.14),depth=i===1&&side===6?.12:.86;
        if(!door)band(bottom,r,sill,r,wall);
        // Genuine reveals, innermost wall in shade and a segmented brick arch.
        for(const s of [-1,1]){
          const u=s*radius;
          panel([u,sill,r],[s*w,sill,r],[s*w,eave,r],[u,eave,r],wall);
          panel([u,sill,r],[u,sill,r-depth],[u,spring,r-depth],[u,spring,r],trim);
          panel([u,sill,r+.032],[u+s*.16,sill,r+.032],[u+s*.16,spring,r+.032],[u,spring,r+.032],trim);
        }
        panel([-radius,sill,r],[radius,sill,r],[radius,sill,r-depth],[-radius,sill,r-depth],trim);
        const inner=depth<.2?0x847568:0x211915;
        panel([-radius,sill,r-depth],[radius,sill,r-depth],[radius,spring,r-depth],[-radius,spring,r-depth],inner);
        for(let j=0;j<15;j++){
          const arc=(n,d=0,q=0)=>[(radius+d)*cos(PI*n/15),spring+(radius+d)*sin(PI*n/15),r+q];
          const p=arc(j),q=arc(j+1);
          panel(p,q,[q[0],eave,r],[p[0],eave,r],wall);
          panel(p,q,arc(j+1,0,-depth),arc(j,0,-depth),shade);
          panel(arc(j,0,-depth),arc(j+1,0,-depth),[q[0],spring,r-depth],[p[0],spring,r-depth],inner);
          panel(arc(j,0,.032),arc(j+1,0,.032),arc(j+1,.16,.032),arc(j,.16,.032),j%2?trim:0xac8c71);
        }
        if(door)k.sign(dx*(r+.05),summit+4.03,dz*(r+.05),2.33,.66,a,side?'俯視紅塵':'高超碧落','#b5a489','#38291e');
      }
      // Layered brick corbels, diamond teeth and a single course of square
      // rafter ends; no timber roofs or bells on this tower.
      const lip=i===0?1.01:.78;
      let y=eave,u=r;
      for(const [f,g,color] of [[.09,.13,shade],[.21,.27,trim],[.32,.42,wall],[.42,.46,shade],[.54,.61,wall],
        [.64,.75,trim],[.76,.77,shade],[.83,1,trim],[.92,1,wall],[1,.78,0x706455]]){
        const h=eave+f*(floor-eave),v=r+g*lip;
        band(y,u,h,v,color);y=h;u=v;
      }
      band(floor,u,floor,i===8?r-.02:r-.365,0x907c60);
      const n=Math.floor((r+lip)*half*7);
      for(let j=0;j<n;j++){
        const x=(r+.8*lip)*half*((j+.5)*2/n-1);
        box(...point(x,summit+eave+.395*(floor-eave),r+lip*.45),.16,.15,.17,0xa08a76,a+PI/4);
        box(...point(x,summit+eave+.716*(floor-eave),r+lip*.78),.14,.13,.28,0xb59e83,a);
      }
    }
    band(40.62,apothem-2.94,42.47,.31,0x786757);
    band(42.47,.31,42.79,.28,0x706052);
    band(42.79,.28,42.83,.025,0x665445);
  }
  masonry.bake().castShadow=true;
  // The historic finial is lost: only its slim shaft remains above the cap.
  const shaft=new T.Mesh(new T.CylinderGeometry(.045,.086,1.2,8),new T.MeshLambertMaterial({color:0x393632}));
  shaft.position.y=43.4;tower.add(shaft);
}
