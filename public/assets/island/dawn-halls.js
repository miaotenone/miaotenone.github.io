// Four stops on the dawn shore. Metres, Y up, entrance on +Z.
window.dawnHalls = function(T) {
  'use strict';
  const {PI,sin,cos,abs,pow,sqrt,round,min,max}=Math, tau=2*PI, both=[-1,1];
  const row=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const wine=0x731c1b, red=0xc92a1b, scarlet=0xeb3620, gold=0xf3b643, honey=0xffdc7a,
    blue=0x18414b, jade=0x16726b, jadeite=0x75bd9c, ink=0x23303a, coal=0x342424,
    oak=0x97532a, elm=0x623523, wheat=0xe8a73c, flax=0xd19d5a, ivory=0xfff2d4,
    stone=0x9f9989, marble=0xe8dcc1, lime=0xfff7e8;
  let seed=2718;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

  // One sheet shared by the four buildings. Keep a margin around each print for mipmaps.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  const g=canvas.getContext('2d');
  function print(x,y,w,h,paint){
    g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();paint(w,h);g.restore();
    return [(x+3)/1024,1-(y+3)/1024,(w-6)/1024,(h-6)/1024];
  }
  function ellipse(x,y,a,b,c,rot=0){
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,rot,0,tau);g.fill();
  }
  function line(c,w,...pts){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();
    for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);g.stroke();
  }
  function petal(x,y,r,c){
    for(let i=0;i<6;i++){
      const a=i*PI/3;ellipse(x+cos(a)*r*.61,y+sin(a)*r*.61,r*.51,r*.28,c,a);
    }
    ellipse(x,y,.27*r,.27*r,'#ffe198');
  }
  function curls(x,y,s,c){
    g.save();g.translate(x,y);g.scale(s,s);g.lineWidth=2.2;g.strokeStyle=c;
    g.beginPath();g.moveTo(-36,6);g.lineTo(-12,6);g.bezierCurveTo(-24,1,-16,-10,-7,-6);
    g.bezierCurveTo(-3,-23,18,-15,12,-3);g.bezierCurveTo(25,-9,28,7,17,7);
    g.lineTo(-1,7);g.bezierCurveTo(-12,6,-4,-7,3,-2);g.lineTo(7,2);g.stroke();
    line(c,2,-20,11,35,11);g.restore();
  }
  const titles=['丰收粮仓','旭日金楼','红绸戏台','锦绣织坊'];
  const plaques=titles.map((title,i)=>print(0,128*i,512,128,(w,h)=>{
    const bg=g.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,'#100e14');bg.addColorStop(.65,['#512217','#751317','#251329','#104443'][i]);bg.addColorStop(1,'#100e14');
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    g.strokeStyle='#efbf67';g.lineWidth=3;g.strokeRect(8,8,496,112);g.lineWidth=1.4;g.strokeRect(14,14,484,100);
    for(const x of [0,512])for(const y of [0,128]){
      g.save();g.translate(x,y);g.scale(x?-1:1,y?-1:1);
      line('#ffd780',3,14,48,24,48,24,26,45,26,45,35,34,35,34,14);g.restore();
    }
    const gild=g.createLinearGradient(0,19,0,111);gild.addColorStop(0,'#fff9be');gild.addColorStop(.68,'#ffda6f');gild.addColorStop(1,'#df8f33');
    g.textAlign='center';g.textBaseline='middle';g.font='bold 89px STXingkai, KaiTi, STKaiti, serif';
    [...title].forEach((v,j)=>{
      g.fillStyle='#1c0703';g.fillText(v,109+94*j,69);g.fillStyle=gild;g.fillText(v,108+94*j,66);
    });
    g.fillStyle='#de3b24';g.fillRect(447,69,19,25);g.strokeStyle='#ffdc99';g.strokeRect(449,71,15,21);
    line('#ffdc99',1.5,453,73,453,88,460,88,460,78,451,78);
  }));
  // Silk stage screen: layered ink washes, cloud bands and a flight of cranes.
  const landscape=print(512,0,512,320,(w,h)=>{
    const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#e17546');sky.addColorStop(.5,'#ffdc95');sky.addColorStop(1,'#81aca0');
    g.fillStyle=sky;g.fillRect(0,0,w,h);ellipse(258,154,54,54,'#fff2ae');
    for(let i=0;i<30;i++){
      const a=tau*i/30;line('#fff1a84d',5,258+55*cos(a),154+55*sin(a),258+295*cos(a),154+295*sin(a));
    }
    for(let j=0;j<5;j++){
      const col=['#d58353','#b56441','#4d8982','#286064','#153746'][j];g.beginPath();
      for(let x=0;x<=w;x++){
        const p=x*.028+j*3.1, y=170+j*30-abs(x-267)*.26-26*sin(p)-6*cos(p*3.7)-2*sin(x*.53);
        g.lineTo(x,y);
      }
      g.lineTo(w,h);g.lineTo(0,h);g.fillStyle=col;g.fill();g.strokeStyle='#fada88';g.lineWidth=2;g.stroke();
      curls(64+j*99,77+(j%2)*96,1.53,'#ffe7a8');
    }
    for(const [x,y,s] of [[172,121,1],[314,141,.75],[346,113,.56]]){
      g.save();g.translate(x,y);g.scale(s,s);g.fillStyle='#fff8da';g.beginPath();g.moveTo(0,0);
      g.quadraticCurveTo(-22,-35,-51,-25);g.lineTo(-16,-4);g.lineTo(-46,5);g.lineTo(-3,6);g.quadraticCurveTo(14,-18,32,-19);g.fill();
      line('#39271f',2,-2,1,19,1,27,-3,47,-2);ellipse(28,-5,4,2,'#a41510');g.restore();
    }
    for(let j=0;j<4;j++)for(let i=-1;i<10;i++)for(let k=4;k>0;k--){
      const x=60*i+30*(j%2),y=275+j*16;ellipse(x,y,8*k,6*k,'#dcb776');ellipse(x,y+2,8*k-1,6*k-1,'#1e515c');
    }
  });
  const brocade=[0,1].map(j=>print(512,320+96*j,512,96,(w,h)=>{
    g.fillStyle=j?'#a71819':'#123944';g.fillRect(0,0,w,h);
    for(const y of [9,87])line('#e4ad55',4,0,y,512,y);
    for(let i=0;i<6;i++){
      const x=i*86+42;curls(x,49,1.08,j?'#ffb856':'#66bca5');
      line('#e9b654',2,x-34,48,x,15,x+34,48,x,81,x-34,48);petal(x,48,12,'#ffda74');
    }
  }));
  const curtain=print(0,512,512,512,(w,h)=>{
    g.fillStyle='#c9151a';g.fillRect(0,0,w,h);
    for(let i=-1;i<8;i++)for(let j=0;j<7;j++){
      const x=i*86+43*(j%2),y=j*67+21;curls(x,y,.98,'#fc923d99');petal(x+20,y+18,7,'#f9b457ab');
    }
    for(const x of [9,21,491,503])line('#ffd473',5,x,0,x,h);
    g.fillStyle='#811221';g.fillRect(0,437,w,85);
    for(let x=0;x<=512;x+=64){
      ellipse(x,441,34,31,'#ffc452');ellipse(x,437,32,30,'#c9151a');petal(x,438,15,'#ffdc81');
      line('#ffe592',4,x,470,x,490);ellipse(x,483,6,6,'#ffb236');
    }
    line('#ffce6a',6,0,497,512,497);
  });
  const brick=print(512,512,256,256,(w,h)=>{
    g.fillStyle='#857569';g.fillRect(0,0,w,h);
    for(let i=-1;i<5;i++)for(let j=0;j<10;j++){
      const x=i*64+j%2*32,y=j*25.6,l=44+10*rand();g.fillStyle=`hsl(${17+rand()*12},29%,${l}%)`;g.fillRect(x,y,62,23.5);
      line('#ffebba6b',1,x,y+1,x+62,y+1);
    }
    for(let i=0;i<3600;i++){g.fillStyle=rand()>.5?'#ffeebd23':'#250d0f2b';g.fillRect(rand()*w,rand()*h,rand()*5,1.5)}
  });
  const timber=print(768,512,256,256,(w,h)=>{
    g.fillStyle='#a95525';g.fillRect(0,0,w,h);
    for(let i=0;i<310;i++){
      const x=rand()*260,y=rand()*256-100;
      g.strokeStyle=rand()>.5?'#4c170a5b':'#fac2763f';g.lineWidth=rand()*2.2;
      g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x-5,y+79,x+4,y+85,x,y+203);g.stroke();
    }
    for(let x=0;x<256;x+=64){line('#591f11',3,x,0,x,256);line('#ec9351',2,x+3,0,x+3,256)}
  });
  const bolts=[0xbc1a32,0xf27454,0xffbf3b,0x6fceb3,0x198e90,0x4a5096];
  const flowers=bolts.map((color,i)=>print(512+85*(i%3),768+128*Math.floor(i/3),85,128,(w,h)=>{
    g.fillStyle='#'+color.toString(16);g.fillRect(0,0,w,h);
    for(let j=0;j<6;j++){
      const x=24+36*(j%2),y=12+j*17;
      g.globalAlpha=.43;line('#ffe19d',1.3,x-17,y,x,y-15,x+17,y,x,y+15,x-17,y);
      petal(x,y,7,'#fff6d5');ellipse(x+9,y-6,4,2,'#663b25',-.85);g.globalAlpha=1;
    }
    for(const x of [6,79])line('#ffdf8e',2,x,0,x,h);
    g.fillStyle='#43101e91';g.fillRect(0,105,w,14);
    for(let j=0;j<5;j++)petal(j*16+11,112,4,'#ffdd8d');
    for(const y of [105,119,123])line('#ffecad',1.4,0,y,w,y);
  }));
  const glaze=print(768,768,128,128,(w,h)=>{
    g.fillStyle='#153e45';g.fillRect(0,0,w,h);
    for(let x=32;x<w;x+=64)for(let y=32;y<h;y+=64){
      line('#5eaa94',3,x-32,y,x,y-32,x+32,y,x,y+32,x-32,y);petal(x,y,19,'#d99a45');
    }
  });
  const fortune=print(896,768,128,128,(w,h)=>{
    g.fillStyle='#af130e';g.fillRect(0,0,w,h);g.translate(w/2,h/2);g.rotate(PI/4);
    g.font='bold 87px KaiTi, STKaiti, serif';g.fillStyle='#ffdb74';g.textAlign='center';g.textBaseline='middle';g.fillText('福',0,3);
  });
  const atlas=new T.CanvasTexture(canvas);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
  function finish(name,roughness,metalness=0,emissive=0,map=null){
    return new T.MeshStandardMaterial({name,vertexColors:true,roughness,metalness,emissive,map});
  }
  // A seamless strip of growth rings, cut lengthwise. Sample the same fibres in
  // the roughness channel so worn patches catch light as the camera turns.
  const fibres=new Uint8Array(256*128*4);
  for(let j=0;j<128;j++)for(let i=0;i<256;i++){
    const u=tau*i/256,v=tau*j/128,k=(j*256+i)*4;
    const a=19*u+2.7*sin(4*u+.9*sin(v))+1.4*sin(v+u)+.51*sin(3*v-2*u);
    const t=round(214+15*cos(5*u+sin(v))+11*sin(a)-43*pow(.5+.5*cos(a*2),7)+12*sin(103*u+sin(2*a)+v));
    fibres[k]=fibres[k+1]=fibres[k+2]=t;fibres[k+3]=255;
  }
  const grain=new T.DataTexture(fibres,256,128);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true;grain.magFilter=T.LinearFilter;
  grain.minFilter=T.LinearMipmapLinearFilter;grain.anisotropy=4;grain.needsUpdate=true;
  const woodwork=finish('Oiled cedar',.64,0,0,grain),lacquer=finish('Cinnabar lacquer',.36,0,0,grain);
  woodwork.roughnessMap=lacquer.roughnessMap=grain;
  const solid=finish('Painted timbers and stone',.85),tile=finish('Glazed tiles',.29,.11),
    gilt=finish('Chased gold',.245,.57,0x98470b),pane=finish('Rice paper',.77,0,0xffb356),
    lamp=finish('Silk lantern',.54,0,0xff3910),sun=finish('Solar enamel',.29,.12,0xff9e17),
    art=finish('Brushwork and carving',.68,0,0xffffff,atlas),cloth=finish('Brocade',.57,.04,0xffd198,atlas),
    satin=finish('Dyed silk',.38,.08,0xe4cbab,atlas);
  art.emissiveMap=cloth.emissiveMap=satin.emissiveMap=atlas;
  tile.side=cloth.side=art.side=satin.side=T.DoubleSide;
  const windTime={value:0},silkDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  for(const mat of [cloth,satin,silkDepth])mat.onBeforeCompile=shader=>{
    shader.uniforms.silkTime=windTime;
    shader.vertexShader=`uniform float silkTime;
      attribute vec3 silkOffset;
      attribute vec2 silkPhase;
    `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float phaseSilk=silkPhase.x+silkTime*silkPhase.y;
      transformed+=silkOffset*(sin(phaseSilk)+.24*sin(2.13*phaseSilk));`);
  };
  // The courtyard has a procedural sky. Feed its live hemisphere into the
  // standard indirect specular BRDF without rendering another environment map.
  for(const mat of [woodwork,lacquer,gilt,tile]){
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
        #if NUM_HEMI_LIGHTS > 0 && !defined(USE_ENVMAP)
          vec3 bounce=reflect(-geometryViewDir,geometryNormal);
          float elevation=dot(bounce,hemisphereLights[0].direction);
          float sky=smoothstep(-.23,.32,elevation);
          float gleam=1.-smoothstep(.0,.22+material.roughness,abs(elevation-.24));
          radiance+=mix(.075*hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,
            .32*sky+.47*gleam*(1.-material.roughness));
        #endif`);
    };
  }

  // Merge indexed geometry by finish; compact normals and colours keep the detailed
  // eaves small. Only the cloth vertices and a few pivoted components move.
  const V=T.Vector3, M=T.Matrix4, p=new V(),n=new V(),tint=new T.Color(),normal=new T.Matrix3();
  const up=new V(0,1,0),cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,9,6),
    small=new T.SphereGeometry(1,7,4),bead=new T.OctahedronGeometry(1),endTile=new T.CircleGeometry(1,9),
    cylinders=new Map(),animated=[];
  let frame=new M(),batches=new Map(),root,motions;
  function at(x,y,z,yaw,draw,s=1,roll=0,pitch=0){
    const old=frame,local=new M().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    if(s!==1)local.scale(new V(s,s,s));frame=old.clone().multiply(local.setPosition(x,y,z));draw();frame=old;
  }
  function batch(mat){
    if(!batches.has(mat))batches.set(mat,{pos:[],norm:[],color:[],uv:[],idx:[],wind:[]});
    return batches.get(mat);
  }
  function put(mat,col,geo,local,uv,shade,wind){
    const b=batch(mat),start=b.pos.length/3,{position,normal:ns,uv:st}=geo.attributes;
    const world=local?new M().multiplyMatrices(frame,local):frame;
    normal.getNormalMatrix(world);tint.set(col);
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i);
      const k=shade?shade(i,p):1;
      p.applyMatrix4(world);n.fromBufferAttribute(ns,i).applyNormalMatrix(normal);
      b.pos.push(p.x,abs(p.y)<1e-7?0:p.y,p.z);b.norm.push(round(n.x*127),round(n.y*127),round(n.z*127));
      b.color.push(round(min(1,k*tint.r)*65535),round(min(1,k*tint.g)*65535),round(min(1,k*tint.b)*65535));
      if(uv){
        const u=st.getX(i),v=st.getY(i);b.uv.push(uv[0]+u*uv[2],uv[1]-v*uv[3]);
        if(wind)b.wind.push(...wind(u,v));
      }
    }
    if(geo.index)for(const i of geo.index.array)b.idx.push(start+i);
    else for(let i=0;i<position.count;i++)b.idx.push(start+i);
  }
  function flush(target){
    for(const [mat,b] of batches){
      const geo=new T.BufferGeometry(),a=new T.Float32BufferAttribute(b.pos,3);
      geo.setAttribute('position',a);geo.setAttribute('normal',new T.Int8BufferAttribute(b.norm,3,true));
      geo.setAttribute('color',new T.Uint16BufferAttribute(b.color,3,true));
      if(b.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));geo.setIndex(b.idx);
      geo.computeBoundingSphere();
      if(b.wind.length){
        const wave=new T.InterleavedBuffer(new Float32Array(b.wind),5);
        geo.setAttribute('silkOffset',new T.InterleavedBufferAttribute(wave,3,0));
        geo.setAttribute('silkPhase',new T.InterleavedBufferAttribute(wave,2,3));
        geo.boundingSphere.radius+=.32;
      }
      const mesh=new T.Mesh(geo,mat);mesh.name=mat.name;mesh.castShadow=mat!==pane&&mat!==lamp&&mat!==art;
      if(b.wind.length)mesh.customDepthMaterial=silkDepth;
      mesh.receiveShadow=true;target.add(mesh);
    }
    batches.clear();
  }
  function hall(i,draw){
    root=new T.Group();root.name=titles[i];motions=[];draw();flush(root);
    animated.push({root,motions});return root;
  }
  function pivot(x,y,z,draw,turn){
    const old=batches;batches=new Map();const group=new T.Group();draw();flush(group);batches=old;
    group.position.set(x,y,z);root.add(group);motions.push(t=>{group.rotation.z=turn(t)});
  }
  const place=(x,y,z,w,h,d)=>new M().makeScale(w,h,d).setPosition(x,y,z);
  const grade=(_,q)=>q.y<0?.76:1.05;
  const joinery=c=>c===wine||c===red||c===scarlet?lacquer:c===oak||c===elm||c===coal?woodwork:solid;
  function box(c,x,y,z,w,h,d,m=joinery(c)){
    if(m.map!==grain){put(m,c,cube,place(x,y,z,w,h,d),null,grade);return}
    // Project grain along the longest axis of each board, including its returns.
    const along=w>h&&w>d?'x':d>h?'z':'y',dims={x:w,y:h,z:d},uv=batch(m).uv;
    put(m,c,cube,place(x,y,z,w,h,d),null,(i,q)=>{
      const side=i<8?'x':i<16?'y':'z',cross=along!=='x'&&side!=='x'?'x':along!=='z'&&side!=='z'?'z':'y';
      uv.push(q[cross]*dims[cross]+x*.73+z*.44,q[along]*dims[along]*.34+y);
      return q.y<0?.92:1.29;
    });
  }
  function ball(c,x,y,z,w,h=w,d=w,m=solid){put(m,c,w<.135?small:sphere,place(x,y,z,w,h,d),null,grade)}
  function gem(c,x,y,z,w,h=w,d=w,m=gilt){put(m,c,bead,place(x,y,z,w,h,d))}
  function cylinder(r,R,k){
    const key=`${r}:${R}:${k}`;
    if(!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(R,r,1,k));return cylinders.get(key);
  }
  function post(c,x,y,z,r,h,R=r,m=solid,k=12){put(m,c,cylinder(r,R,k),place(x,y,z,1,h,1),null,grade)}
  function disc(c,x,y,z,r,d,m=solid,k=24){
    put(m,c,cylinder(r,r,k),new M().makeRotationX(PI/2).scale(new V(1,d,1)).setPosition(x,y,z));
  }
  function ring(c,x,y,z,r,w,m=gilt,flat=false,k=24){
    const mat=new M();if(flat)mat.makeRotationX(PI/2);put(m,c,new T.TorusGeometry(r,w,5,k),mat.setPosition(x,y,z));
  }
  function rod(c,a,b,r,R=r,m=solid,k=6){
    const v=new V(...a),dir=new V(...b).sub(v),h=dir.length();v.addScaledVector(dir,.5);
    const q=new T.Quaternion().setFromUnitVectors(up,dir.normalize());
    put(m,c,cylinder(r,R,k),new M().compose(v,q,new V(1,h,1)));
  }
  function curve(c,pts,r,m=solid,segments=14){
    put(m,c,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new V(...v))),segments,r,r<.045?4:5));
  }
  function grid(m,c,nx,ny,point,uv=null,shade=null,wind=null){
    const geo=new T.BufferGeometry(),pos=[],idx=[],st=[];
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny;pos.push(...point(u,v));if(uv)st.push(u,v);
      if(!i||!j)continue;
      const b=j*(nx+1)+i,a=b-nx-2;idx.push(a,b-1,a+1,b-1,b,a+1);
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
    if(uv)geo.setAttribute('uv',new T.Float32BufferAttribute(st,2));put(m,c,geo,null,uv,shade,wind);
  }
  function panel(uv,x,y,z,w,h,c=0xffffff){grid(art,c,1,1,(u,v)=>[x+w*(u-.5),y+h*(.5-v),z],uv)}
  function plaque(i,x,y,z,w){
    const h=w*.25;
    box(coal,x,y,z,w+.19,h+.19,.21);box(gold,x,y,z+.112,w+.084,h+.085,.054,gilt);
    panel(plaques[i],x,y,z+.145,w,h);
    for(const s of both){
      box(gold,x+s*(w*.5+.095),y,z,.087,h*.55,.24,gilt);
      gem(honey,x+s*(w*.5+.103),y,z+.14,.064);
    }
  }

  // Hipped roof panels share their edge curves with the fascia, ribs, and hip rolls.
  // A flat top leaves room for the gallery under the next roof.
  const slate=[0x253440,0x344650,0x43545b], ochre=[0xba550e,0xe58416,0xf8af25],
    peacock=[0x10363c,0x17635d,0x2c8074], earthen=[0x533128,0x774233,0x99543a];
  function roof(w,d,y,h,ridge,flat,palette,lift){
    const royal=palette===ochre,edge=royal?gold:palette[1],accent=royal?honey:gold;
    const profile=v=>h*(.34*v+.66*v*v),top=y+h;
    for(let face=0;face<4;face++)at(0,0,0,face*PI/2,()=>{
      const side=face%2,a=side?d:w,b=side?w:d,A=side?flat:ridge,B=side?ridge:flat;
      const border=(u,v,dy=0)=>[(2*u-1)*(a+(A-a)*v),
        y+profile(v)+lift*pow(abs(2*u-1),5)*(1-v)+dy,b+(B-b)*v];
      const cols=round(2*a/.247),rows=max(4,round((b-B)/.355));
      grid(tile,palette[1],cols*4,rows*2,(u,t)=>{
        const j=round(t*rows*2),v=1-(Math.floor(j/2)+.927*(j%2))/rows;
        const r=.078*pow(abs(sin(u*PI*cols)),2)*(.4+.6*(a+(A-a)*v)/a);
        return border(u,v,r+(j%2?.048:.005));
      },null,(i)=>{
        const row=Math.floor(i/(cols*4+1)),col=i%(cols*4+1);
        return [.48,.97,1.51,1.06][col%4]*(row%2?1.22:.66)*(.98+.14*cos(Math.floor(col/4)*3.7+row*.37));
      });
      grid(tile,elm,24,1,(u,v)=>border(u,0,.035-.228*v));
      grid(tile,coal,24,1,(u,v)=>border(u,.34*v,-.21-.015*v),null,i=>i<25?.92:.41);
      for(let j=0;j<cols;j++){
        const [x,Y,z]=border((j+.5)/cols,0,.027);
        put(tile,palette[0],endTile,place(x,Y,z+.021,.098,.098,1));
        put(royal?gilt:tile,royal?gold:palette[2],endTile,place(x,Y,z+.032,.069,.069,1));
        if(royal||j%3===1)gem(accent,x,Y,z+.048,.031,.031,.014);
        box(j%2?elm:oak,x,Y-.219,z-.212,.088,.103,.414);
      }
      for(const [dy,r,c] of [[-.085,.076,edge],[-.176,.024,accent]])
        curve(c,row(21,i=>border(i/20,0,dy)),r,c===accent?gilt:tile,24);
      const corner=[[a+.135,y+lift+.55,b+.128],[a+.079,y+lift+.29,b+.078],...row(9,i=>border(1,i/8,.092))];
      curve(palette[0],corner,.119,tile,17);
      curve(edge,corner.map(([x,Y,z])=>[x,Y+.087,z]),.063,royal?gilt:tile,17);
      ball(accent,a+.135,y+lift+.58,b+.128,.071,.111,.071,gilt);
      if(lift>.4){
        for(let j=0;j<3;j++){
          const [x,Y,z]=border(1,.135+j*.094,.241);
          ball(edge,x,Y,z,.085,.126,.084,gilt);gem(honey,x+.022,Y+.111,z+.036,.054);
        }
      }
    });
    if(flat>0){box(palette[0],0,top,0,ridge*2,.16,flat*2);return}
    const spine=row(19,i=>[(i/9-1)*ridge,top+.105+.079*pow(abs(i/9-1),6),0]);
    curve(palette[0],spine,.17,tile,20);curve(edge,spine.map(([x,Y,z])=>[x,Y+.112,z]),.103,royal?gilt:tile,20);
    for(const s of both){
      const a=ridge*s;
      curve(edge,[[a-s*.53,top+.23,0],[a,top+.29,0],[a+s*.226,top+.49,0],[a+s*.175,top+.682,0]],.106,royal?gilt:tile);
      disc(accent,a,top+.295,.114,.121,.089,gilt,12);disc(palette[0],a,top+.295,.173,.063,.04,tile,10);
      gem(accent,a+s*.163,top+.715,0,.067,.097,.067);
    }
  }
  function bracket(x,y,z,c=red){
    // Interlocking dou and gong step up from each post to carry the purlin.
    for(const [dy,w,d,t] of [[-.48,.29,.42,c],[-.38,.59,.36,jade],[-.286,.32,.68,c],[-.18,.94,.45,blue],[-.067,.44,.84,elm]]){
      box(t,x,y+dy,z+d*.17,w,.107,d);
      box(gold,x,y+dy,z+d*.675,w*.84,.029,.021,gilt);
    }
    for(const s of both){
      box(c,x+s*.236,y-.276,z+.163,.105,.11,.292);
      box(jade,x+s*.385,y-.077,z+.092,.167,.133,.37);
      gem(honey,x+s*.385,y-.078,z+.287,.057,.048,.019);
    }
    disc(gold,x,y-.28,z+.466,.069,.062,gilt,8);
  }
  function column(x,z,b,h,c=red,r=.14){
    put(joinery(c),c,cylinder(r,r*.88,16),place(x,b+h*.5,z,1,h,1),[x,0,tau*r,h*.34],(_,q)=>1.18-.25*abs(q.y));
    box(stone,x,b+.078,z,.45,.156,.45);
    post(marble,x,b+.204,z,.235,.113,.194);post(stone,x,b+.308,z,.159,.13,.203);
    for(const y of [b+.393,b+.502,b+h-.43,b+h-.326])post(gold,x,y,z,r*1.1,.045,r*1.105,gilt);
    post(jade,x,b+.448,z,r*1.073,.072,r*1.073);
    post(coal,x,b+h-.18,z,.188,.214,.221);
  }
  function windowPane(x,y,z,w,h,count,c=elm){
    box(coal,x,y,z,w+.142,h+.12,.13);box(ivory,x,y,z+.08,w,h,.043,pane);
    const step=w/count;
    if(h>1.14){
      const span=min(.235,step*.68);
      for(const s of both){
        box(c,x,y+s*span*.5,z+.141,w,.033,.052);
        box(gold,x,y+s*(h*.5+.044),z+.195,w+.16,.022,.022,gilt);
      }
      for(let j=0;j<count;j++){
        const X=x+(j+.5-count*.5)*step;
        at(X,y,z+.143,0,()=>{
          box(c,0,0,0,span*.72,span*.72,.052);
          box(j%2?jade:blue,0,0,.031,span*.51,span*.51,.021);
        },1,PI/4);
        gem(honey,X,y,z+.193,span*.19,span*.19,.021);
      }
    }
    for(let i=0;i<=count;i++)box(c,x-w*.5+step*i,y,z+.137,.052,h,.064);
    for(const s of both){
      box(c,x,y+s*(h*.5-.244),z+.137,w,.049,.06);box(c,x,y+s*(h*.5+.061),z+.037,w+.26,.124,.309);
      for(let i=0;i<count;i++){
        const X=x-w*.5+(i+.5)*step,Y=y+s*(h*.5-.119);
        at(X,Y,z+.14,0,()=>box(c,0,0,0,.157,.157,.052),1,PI/4);
        gem(gold,X,Y,z+.179,.042,.042,.022);
      }
    }
  }
  function lantern(x,y,z,s=1,pale=false){
    at(x,y,z,0,()=>{
      post(coal,0,.454,0,.016,.39);ball(pale?ivory:scarlet,0,0,0,.28,.351,.28,pale?pane:lamp);
      for(const side of both){
        post(gold,0,.262*side,0,.19,.043,.19,gilt);post(blue,0,.314*side,0,.143,.063);
        ring(honey,0,.159*side,0,.246,.011,gilt,true,14);
      }
      for(let i=0;i<8;i++){
        const a=i*PI/4;curve(pale?oak:wine,[.255,.14,0,-.14,-.255].map(Y=>{
          const r=.28*sqrt(1-Y*Y/.1235);return [r*cos(a),Y,r*sin(a)];
        }),.009,solid,5);
      }
      ball(gold,0,-.404,0,.06,.059,.06,gilt);post(red,0,-.569,0,.063,.267,.026);
    },s);
  }
  function steps(z,w,h,N,tread){
    for(let i=0;i<N;i++){
      const H=h*(1-i/N),Z=z+(i+.5)*tread;
      box(stone,0,(H-.063)*.5,Z,w+.08*i,H-.063,tread);box(marble,0,H-.033,Z,w+.08*i+.06,.066,tread+.031);
    }
  }
  function base(w,back,front,h){
    const d=front-back,z=(back+front)/2;
    box(stone,0,h*.5,z,2*w,h,d);box(marble,0,h-.047,z,w*2+.08,.094,d+.079);
    box(0x746e66,0,.066,z,w*2+.07,.132,d+.065);
    for(let j=-5;j<=5;j++)box(j%2?0xaca38e:0xc4b89f,j*w*.18,h*.5,front,w*.18-.018,h-.19,.046);
  }
  function rail(x,y,z,w,count,c=marble){
    const l=w/count;
    for(let j=0;j<=count;j++){
      const X=x-w*.5+l*j;box(c,X,y+.391,z,.118,.81,.136);
      box(c,X,y+.783,z,.165,.085,.174);gem(c,X,y+.9,z,.084,.126,.084,solid);
      if(j===count)continue;
      box(c,X+l*.5,y+.31,z,l-.09,.266,.078);box(c,X+l*.5,y+.648,z,l,.097,.128);
      box(stone,X+l*.5,y+.305,z+.046,l*.69,.109,.029);
    }
  }
  function room(w,back,front,b,h,c,wood,masonry=false,partyWall=0){
    const z=(back+front)*.5,d=front-back;
    // Recessed apron, gilt bead and painted transom between the structural posts.
    function bay(x,width,y,height,count){
      windowPane(x,y,.015,width,height,count,wood);
      const low=y-height*.5-.13,high=y+height*.5+.13;
      const rail=wood===red?blue:wood===coal?ink:elm;
      for(const [Y,H] of [[(.26+low)/2,low-.26],[(h-.27+high)/2,h-.27-high]]){
        if(H<.16)continue;
        box(wood,x,Y,.046,width+.105,H,.111);
        box(rail,x,Y,.106,width-.024,H-.084,.039);
        for(const s of both){
          box(gold,x,Y+s*(H*.5-.048),.134,width-.052,.021,.028,gilt);
          box(wood,x+s*(width*.5-.046),Y,.113,.075,H,.094);
        }
        if(Y>y)panel(brocade[wood===red&&front<0?1:0],x,Y,.13,width-.16,H-.108);
        else{
          const r=min(.33,H*.68,width*.32);
          for(const s of both){
            box(wood,x+s*width*.275,Y,.135,width*.25,H*.52,.061);
            box(wood===coal?jadeite:flax,x+s*width*.275,Y,.17,width*.19,.026,.016);
          }
          at(x,Y,.15,0,()=>{
            box(gold,0,0,0,r,r,.049,gilt);box(wood,0,0,.033,r*.86,r*.86,.048);
            panel(glaze,0,0,.062,r*.72,r*.72);
          },1,PI/4);
        }
      }
    }
    box(c,0,b+h*.5,z,w*2,h,d);box(wood,0,b+h-.137,z,w*2+.15,.277,d+.156);
    box(wood,0,b+.176,z,w*2+.1,.162,d+.101);
    for(const s of both){
      at(s*w,b,z,s*PI/2,()=>{
        if(masonry)for(const j of both)panel(brick,d*.25*j,h*.5,.007,d*.5,h,0xcaab95);
        for(const f of [-.47,0,.47])box(wood,d*f,h*.49,.018,.141,h*.977,.151);
        if(s!==partyWall)for(const f of both)bay(f*d*.233,d*.348,h*.523,min(1.59,h*.5),4);
      });
      box(wood,s*w,b+h*.5,front,.204,h,.214);
    }
    at(0,b,back,PI,()=>{
      if(masonry)for(let j=-1;j<=1;j++)panel(brick,2*w*j/3,h*.5,.007,2*w/3,h,0xcaab95);
      for(let i=-1;i<=1;i++)bay(i*w*.614,w*.46,h*.52,min(1.65,h*.52),5);
      for(const f of [-.91,-.317,.317,.91])box(wood,w*f,h*.5,.025,.164,h,.169);
    });
  }

  // Scalloped lengths of silk, gathered into rosettes with two loose tails.
  function drape(x,y,z,w,drop,depth,phase=0){
    grid(cloth,0xffffff,36,6,(u,v)=>{
      const r=sin(u*PI),k=.2+.8*r;
      return [x+w*(u-.5),y-drop*r-v*depth*k,z+.112*r+.062*k*sin(v*PI*4+.4*sin(PI*u))];
    },curtain,i=>.64+.32*cos(i/37*2.31),(u,v)=>[0,.031*sin(u*PI),.11*sin(u*PI),phase-u*5+v*.5,2.65]);
  }
  function knot(x,y,z,s=1){
    for(let j=0;j<10;j++){
      const a=j*PI*.2;
      at(x,y,z,0,()=>ball(j%2?scarlet:red,0,.14*s,0,.093*s,.145*s,.101*s),1,a);
    }
    ball(wine,x,y,z+.056*s,.166*s,.157*s,.132*s);ball(scarlet,x,y,z+.127*s,.123*s,.127*s,.107*s);
    for(const a of both)grid(cloth,0xffffff,4,13,(u,v)=>[
      x+s*(a*v*(.24+.062*sin(6*v))+(u-.5)*.129),y-s*(v*(.99+.13*a)-.089*v*abs(2*u-1)),z+s*(.042*sin(8*v)+.02*cos(u*PI))
    ],curtain,null,(u,v)=>[.16*v*v,.044*v,.11*v,x-6*v+a*.63,3.5]);
  }
  function handles(z,y,d){
    for(const s of both){
      const x=d*s;disc(coal,x,y,z,.138,.085);disc(gold,x,y,z+.047,.112,.046,gilt,10);
      ball(honey,x,y,z+.105,.057,.055,.075,gilt);ring(gold,x,y-.09,z+.142,.102,.022,gilt,false,16);
    }
  }
  function wheel(r,spokes,hub){
    ring(elm,0,0,0,r,.048,solid,false,36);ring(flax,0,0,.04,r-.021,.018,solid,false,36);
    for(let j=0;j<spokes;j++){
      const a=j*tau/spokes;
      rod(oak,[0,0,0],[cos(a)*r,sin(a)*r,0],.034,.017);
      gem(gold,cos(a)*r,sin(a)*r,.053,.027);
    }
    disc(oak,0,0,0,.126,.19);disc(gold,0,0,.105,.082,.061,gilt);
    rod(elm,[0,0,.147],[hub,0,.147],.039,.043);disc(flax,hub,0,.232,.039,.213);
  }
  function bin(x,z){
    at(x,0,z,0,()=>{
      post(stone,0,.148,0,1.088,.296,1.016,solid,24);post(elm,0,.355,0,1.028,.145,1.106,solid,24);
      post(oak,0,1.56,0,1.009,2.28,1.033,solid,28);
      for(let j=0;j<28;j++)at(0,0,0,j*tau/28,()=>{
        box([0xaf602b,0xb97438,0xc47a3a,0xad622c][j%4],0,1.553,1.015,.216,2.247,.042);
        if(j%4===0)box(elm,0,1.505,1.048,.066,2.194,.06);
      });
      for(const y of [.55,.69,1.89,2.358,2.53])post(elm,0,y,0,1.076,.069,1.076,solid,28);
      for(const y of [.628,2.443])post(flax,0,y,0,1.077,.033,1.077,solid,28);
      post(wine,0,1.306,0,1.092,.227,1.092,solid,32);
      post(red,0,1.349,0,1.1,.088,1.1,solid,32);
      for(let i=0;i<4;i++){
        const r=1.318-i*.324,y=2.553+i*.297;
        post(0x96521f,0,y,0,r,.103,r,solid,32);
        grid(tile,[0xde9024,0xeaaa35,0xeab444,0xffc964][i],96,2,(u,v)=>{
          const a=u*tau,R=r-.408*v+.023*sin(48*a);
          return [R*sin(a),y+.36*v+.025*sin(21*a)*(1-v),R*cos(a)];
        },null,k=>k%2?.74:1.13);
      }
      post(elm,0,3.747,0,.146,.253,.072);ball(gold,0,3.921,0,.109,.142,.108,gilt);
      disc(coal,0,2.103,1.069,.302,.11,solid,20);disc(ivory,0,2.103,1.137,.247,.051,pane);
      for(let j=-2;j<=2;j++)box(elm,j*.088,2.103,1.178,.037,.501-.035*j*j,.044);
      ring(gold,0,2.103,1.179,.265,.032,gilt);knot(0,1.34,1.133,.69);
    });
  }
  function sheaf(x,z,s){
    at(x,0,z,0,()=>{
      post(wheat,0,.263,0,.219,.514,.113);post(flax,0,.735,0,.113,.45,.236);
      for(let j=0;j<19;j++){
        const a=j*2.4,r=.128+.289*rand(),Y=1.11+.41*rand();
        rod(j%2?flax:wheat,[.21*cos(a),.008,.21*sin(a)],[.09*cos(a),.64,.09*sin(a)],.021,.013);
        const tip=t=>[(.08+r*t)*cos(a),.53+(Y-.53)*t+.236*sin(t*PI),(.08+r*t)*sin(a)];
        curve(j%2?0xd89521:0xffc23b,[tip(0),tip(.52),tip(.78),tip(1)],.012,solid,5);
        for(let k=0;k<6;k++){
          const [X,y,Z]=tip(.748+k*.057);
          gem(k%2?0xffbd2e:0xffdc65,X+.019*(k%2),y,Z,.026,.052,.032,solid);
        }
      }
      post(red,0,.509,0,.154,.128);post(wine,0,.523,0,.161,.028);
    },s);
  }
  function sieve(x,y,z,r){
    for(const s of both)rod(oak,[x+s*r*.61,.037,z],[x-s*r*.54,y,z],.044);
    at(x,y,z,0,()=>{
      post(oak,0,0,0,r*.87,.105,r,solid,24);post(wheat,0,.064,0,r*.947,.027,r*.95,solid,24);
      ring(flax,0,.094,0,r,.036,solid,true,26);
      for(let j=0;j<104;j++){
        const a=j*2.4,d=.87*r*sqrt(j/104);
        gem([honey,0xd68912,0xffcd32][j%3],cos(a)*d,.098+rand()*.019,sin(a)*d,.039,.029,.023,solid);
      }
    },1,0,.33);
  }
  const granary=hall(0,()=>{
    base(4.67,-3.22,1.199,.34);steps(1.22,2.45,.34,2,.35);
    room(4.55,-3.13,1.09,.32,3.766,0x9e6046,elm,true);
    for(const s of both){
      for(let j=0;j<3;j++)panel(brick,s*(.758+j*1.515),2.186,1.097,1.515,3.74);
      windowPane(s*2.634,2.348,1.14,1.68,1.76,5);
      column(1.491*s,1.39,.34,3.608,elm,.152);bracket(1.491*s,4.06,1.455,oak);
      box(elm,4.38*s,2.228,1.172,.18,3.704,.194);
    }
    box(coal,0,1.783,1.235,2.868,2.926,.284);
    for(const s of both){
      panel(timber,s*.653,1.684,1.394,1.268,2.644);
      for(const y of [.56,1.09,2.744]){
        box(elm,s*.667,y,1.428,1.31,.114,.076);
        for(const d of [.216,1.085])gem(gold,s*d,y,1.48,.042,.04,.027);
      }
      for(const X of [.093,1.247])box(elm,s*X,1.698,1.431,.097,2.67,.094);
      for(let j=0;j<7;j++){
        const X=s*(1.847+.244*j),Y=3.052+abs(j-3)*.062;
        rod(flax,[X,3.67,1.53],[X,Y,1.53],.013);ball(j%2?wheat:0xffcb47,X,Y,1.53,.078,.201,.079);
        post(oak,X,Y+.168,1.53,.046,.126,.009);
      }
    }
    handles(1.51,1.538,.198);
    at(0,2.229,1.478,0,()=>{
      box(red,0,0,0,.588,.588,.058,solid);box(gold,0,0,.033,.534,.534,.021,gilt);panel(fortune,0,0,.049,.494,.494);
    },1,PI/4);
    box(oak,0,3.779,1.392,9.48,.408,.378);box(elm,0,3.978,1.477,9.51,.113,.632);
    for(const s of both)panel(brocade[1],s*3.135,3.774,1.586,2.931,.302);
    at(0,0,-.773,0,()=>roof(5.045,2.984,4.205,1.63,4.507,0,earthen,.224));
    at(0,0,.51,0,()=>roof(2.062,1.792,4.134,1.188,1.337,0,earthen,.253));
    plaque(0,0,3.502,2.084,3.218);
    for(const s of both){
      lantern(s*1.979,3.091,2.067,.907);
      bin(3.493*s,1.293);sheaf(4.183*s,2.55,.82);sheaf(s*2.29,2.117,1.048);
      drape(s*3.126,3.987,1.928,2.518,.282,.122,s*3);
    }
    sieve(-2.983,.553,2.812,.519);sieve(-1.86,.401,2.827,.467);sieve(3.722,.361,2.887,.408);
    for(const s of both)rod(elm,[2.334+s*.459,.031,2.803],[2.334,.988,2.748],.059);
    box(oak,2.334,.158,2.815,1.252,.107,.353);
    pivot(2.334,.822,2.909,()=>{
      wheel(.569,8,.21);
      for(let j=0;j<8;j++)at(0,0,0,0,()=>box(j%2?flax:wheat,0,.422,-.079,.232,.239,.095),1,j*PI/4);
    },t=>-.76*t+.05*sin(2*t));
  });

  function lion(x,z,s){
    const granite=0xc8bfa9,shadow=0x887f71;
    at(x,0,z,-s*.255,()=>{
      for(const [y,w,h,c] of [[.076,.854,.152,stone],[.19,.744,.076,marble],[.323,.652,.201,granite],[.486,.816,.124,marble]])
        box(c,0,y,0,w,h,w);
      for(const j of both){
        ball(stone,j*.144,.713,-.088,.182,.211,.24);
        rod(granite,[j*.145,.64,.156],[j*.119,1.058,.03],.082,.132);
        for(let k=-1;k<=1;k++)ball(marble,j*.145+.052*k,.609,.229,.043,.062,.074);
      }
      ball(granite,0,.952,-.042,.273,.363,.235);ring(wine,0,1.046,-.025,.233,.031,solid,true,16);
      ball(gold,0,.979,.216,.077,.087,.038,gilt);
      for(let i=0;i<13;i++){
        const a=i*tau/13;ball(i%2?granite:stone,.283*sin(a),1.337+.253*cos(a),-.042,.108,.116,.137);
        gem(marble,.291*sin(a),1.344+.258*cos(a),.073,.055,.049,.046,solid);
      }
      ball(granite,0,1.313,.059,.276,.239,.211);
      ball(shadow,0,1.179,.236,.171,.096,.092);ball(marble,0,1.135,.229,.146,.054,.097);
      for(const j of both){
        ball(marble,j*.104,1.259,.236,.113,.067,.094);
        ball(coal,j*.115,1.361,.241,.041,.039,.031);
        rod(marble,[j*.044,1.407,.262],[j*.221,1.467,.185],.044,.024);
        gem(granite,j*.209,1.531,.083,.104,.118,.082,solid);
      }
      ball(shadow,0,1.305,.297,.082,.047,.065);
      curve(granite,[[0,.665,-.193],[.263,.866,-.26],[.291,1.028,-.22],[.245,.988,-.232]],.046);
    });
  }
  function cloudPillar(x,z){
    at(x,0,z,0,()=>{
      box(stone,0,.084,0,.641,.168,.638);post(marble,0,.236,0,.316,.151,.226);
      post(stone,0,.398,0,.217,.207,.216);post(marble,0,1.596,0,.162,2.313,.123);
      for(const y of [.48,.58,2.205,2.593,2.74])post(marble,0,y,0,.208,.079,.198);
      for(const c of [stone,ivory])curve(c,row(37,i=>{
        const a=i*.55,r=.167-.038*i/36;return [r*cos(a),.63+.043*i+(c===stone?0:.037),r*sin(a)];
      }),.024,solid,42);
      for(const s of both){
        curve(marble,[[s*.07,2.351,0],[s*.302,2.361,0],[s*.422,2.481,0],[s*.289,2.511,0],[s*.233,2.436,0]],.061);
        ball(marble,.161*s,2.44,0,.117,.139,.072);
      }
      post(marble,0,2.833,0,.19,.119,.261);post(stone,0,2.927,0,.259,.069,.236);
      ball(marble,0,3.083,0,.164,.174,.164);gem(gold,0,3.284,0,.082,.128,.082);
    });
  }
  function flag(s){
    const x=s*3.926,z=1.087;
    post(wine,x,5.538,z,.051,3.226,.039);post(gold,x,7.159,z,.089,.173,.018,gilt);
    gem(honey,x,7.295,z,.069,.105,.069);
    grid(cloth,0xffdddd,24,9,(u,v)=>[x+s*u*1.537,7.01-.891*v-.159*u+.041*sin(u*9)*u,
      z+u*(.225*sin(8*u)+.068*sin(8*u+3*v))],curtain,null,
      (u,v)=>[.053*u,.127*u,.249*u,3.7*s-8*u+1.51*v,4.1]);
  }
  function sunwheel(){
    const y=6.245,z=2.178;
    disc(wine,0,y,z-.119,.762,.153);disc(gold,0,y,z,.659,.117,gilt,48);
    disc(red,0,y,z+.062,.576,.071,solid,48);disc(honey,0,y,z+.112,.461,.086,sun,48);
    ring(honey,0,y,z+.162,.492,.028,gilt,false,48);ring(gold,0,y,z+.041,.669,.046,gilt,false,48);
    pivot(0,y,z+.051,()=>{
      for(let j=0;j<36;j++)at(0,0,0,0,()=>{
        const l=j%2?.121:.239;
        rod(j%2?gold:honey,[0,.686,0],[0,.687+l,0],.049,.006,gilt,5);
        gem(honey,0,.604,.048,.027);
      },1,j*PI/18);
    },t=>t*.078);
    for(const s of both)for(let j=0;j<3;j++){
      const x=s*(.986+j*.563),Y=y-.249+.217*j;
      curve(gold,[[x-s*.363,Y-.068,z],[x+s*.115,Y-.068,z],[x+s*.17,Y+.036,z],
        [x+s*.093,Y+.099,z],[x,Y+.187,z],[x-s*.145,Y+.15,z],[x-s*.145,Y+.038,z],[x,Y+.031,z]],.025,gilt);
      box(honey,x,Y-.137,z,.618,.021,.028,gilt);
    }
  }
  const sunrise=hall(1,()=>{
    base(4.762,-3.307,2.267,.596);steps(2.286,2.913,.596,4,.262);
    room(4.473,-3.087,1.574,.591,3.892,wine,red);
    box(coal,0,2.028,1.661,3.271,2.984,.264);
    for(const s of both){
      box(red,s*.703,2.005,1.854,1.357,2.743,.181);
      box(gold,s*1.522,2.014,1.816,.055,2.924,.14,gilt);
      for(const f of [.074,1.334])box(wine,s*f,2.008,1.961,.077,2.729,.043);
      for(const y of [.688,3.318])box(wine,s*.701,y,1.964,1.274,.096,.049);
      for(let j=0;j<5;j++)for(let i=0;i<8;i++){
        if(!j&&(i===3||i===4))continue;
        gem(gold,s*(.181+.256*j),.862+i*.327,1.966,.049,.049,.036);
      }
      windowPane(s*2.915,2.193,1.652,2.105,1.758,6,wine);
      for(let i=0;i<3;i++){
        const x=s*(2.221+.694*i);box(red,x,.998,1.695,.648,.516,.123);
        panel(glaze,x,.998,1.769,.552,.404);
      }
      for(const x of [1.66,4.248])column(x*s,2.093,.595,3.802,red,.159);
      for(const x of [1.66,2.965,4.248])bracket(s*x,4.476,2.192);
      rail(s*3.122,.594,2.213,2.113,3);
      at(s*4.62,.594,-.44,s*PI/2,()=>rail(0,0,0,4.97,6));
      lion(s*2.005,2.814,s);cloudPillar(s*4.279,2.841);
      lantern(2.318*s,3.031,2.659,1.076);lantern(4.734*s,3.789,2.575,.766);
      drape(s*3.082,4.09,2.684,2.61,.426,.278,s);knot(s*4.324,4.009,2.783,.951);
    }
    handles(1.991,2.058,.207);
    box(red,0,3.626,2.021,9.371,.388,.461);box(blue,0,4.223,2.107,9.587,.197,.531);
    for(const s of both)panel(brocade[0],s*3.118,3.635,2.264,2.636,.327);
    plaque(1,0,3.821,2.689,3.557);
    at(0,0,-.277,0,()=>roof(5.278,3.496,4.602,1.013,3.121,1.905,ochre,.602));
    box(wine,0,5.987,-.263,6.476,1.833,3.968);
    box(red,0,5.713,-.263,6.703,.186,4.166);box(gold,0,5.81,-.263,6.729,.049,4.188,gilt);
    for(const s of both){
      flag(s);
      at(3.246*s,6.238,-.315,s*PI/2,()=>windowPane(0,0,0,3.077,.762,9,red));
      for(const x of [.87,2.037,3.067]){
        post(scarlet,x*s,6.258,1.836,.095,1.182);bracket(x*s,6.952,1.922);
      }
      windowPane(s*2.556,6.171,1.754,.785,.669,3,red);lantern(s*3.496,6.37,1.994,.635);
      at(s*1.455,6.193,-2.274,PI,()=>windowPane(0,0,0,2.453,.692,7,red));
    }
    sunwheel();
    at(0,0,-.277,0,()=>roof(4.147,2.64,7.047,1.557,2.267,0,ochre,.561));
    post(gold,0,8.989,-.277,.221,.172,.153,gilt);ball(honey,0,9.179,-.277,.157,.181,.157,gilt);
    gem(gold,0,9.354,-.277,.068,.124,.068);
  });

  function drum(x,z,s){
    at(x,.749,z,-s*.192,()=>{
      for(const a of both){
        rod(elm,[a*.356,.014,.178],[-a*.215,.602,.172],.044);
        rod(elm,[a*.356,.014,-.178],[-a*.215,.602,-.172],.044);
        box(oak,0,.083,.179*a,.931,.083,.093);
      }
      at(0,.841,0,0,()=>{
        for(const a of both){
          const r1=a>0?.516:.443,r2=a>0?.443:.516;
          post(red,0,a*.174,0,r1,.348,r2,solid,24);
          post(wine,0,a*.321,0,.46,.094,.46,solid,24);
          post(marble,0,a*.371,0,.447,.063,.447,solid,24);
          for(let j=0;j<20;j++)gem(gold,.463*cos(j*PI*.1),a*.316,.463*sin(j*PI*.1),.026);
          ring(gold,0,a*.249,0,.476,.017,gilt,true);
        }
        ring(gold,0,0,0,.519,.024,gilt,true);ring(gold,0,.41,0,.389,.014,gilt,true);
        post(0xc44a26,0,.407,0,.069,.015);
      },1,0,.938);
      for(const a of both){
        rod(flax,[a*.13,1.119,.32],[a*.233,1.486,.048],.021,.031);
        ball(scarlet,a*.233,1.493,.048,.066,.071,.067);
      }
    });
  }
  function wing(s){
    // The tie compresses the pleats; the embroidered hem can still catch the wind.
    grid(cloth,0xffffff,44,19,(u,v)=>{
      const tie=pow(abs(v-.617),1.32),w=.319+4.396*tie;
      return [s*(3.489-w*(1-u)),4.246-v*(3.342+.071*cos(10*PI*u)),
        1.651+(.068+tie*.166)*sin(10*PI*u+.772*v)+.12*sin(2*PI*v)];
    },curtain,i=>.78+.218*cos((i%45)/44*10*PI),(u,v)=>[
      s*(.067+.201*(1-u))*v*abs(v-.62)*1.431,.056*v,.129*v,2.6*s+u*3-v*4,2.23
    ]);
    for(let i=0;i<3;i++)rod(gold,[2.984*s,2.181+i*.038,1.674],[3.543*s,2.112+i*.035,1.725],.021,.021,gilt);
    curve(gold,[[s*3.147,2.157,1.687],[s*2.779,2.092,1.906],[s*2.713,1.859,1.928]],.023,gilt);
    ball(honey,s*2.716,1.824,1.925,.054,.068,.054,gilt);post(gold,s*2.716,1.63,1.925,.088,.304,.032,gilt);
  }
  const opera=hall(2,()=>{
    base(4.763,-3.298,2.475,.751);steps(2.514,2.241,.751,4,.208);
    room(4.495,-3.134,-.741,.747,3.788,wine,red);
    box(blue,0,2.558,-.566,8.326,3.529,.244);
    panel(landscape,0,2.522,-.422,5.626,3.433);
    for(const s of both){
      windowPane(s*3.46,2.465,-.404,1.027,2.53,4,red);
      box(gold,s*2.819,2.481,-.381,.061,3.375,.064,gilt);
      box(red,s*4.402,2.18,-.714,.212,3.266,.241);
    }
    for(let j=0;j<13;j++)box(j%2?0xa9532e:0x984326,0,.761,-.612+j*.247,9.271,.056,.24,woodwork);
    box(red,0,.442,2.516,9.449,.418,.075);box(gold,0,.689,2.513,9.516,.058,.102,gilt);
    for(const s of both){
      for(const x of [2.06,3.81])panel(brocade[0],s*x,.439,2.563,1.656,.339);
      at(s*4.51,.765,.806,s*PI/2,()=>rail(0,0,0,2.733,4,red));
      column(s*4.133,2.084,.753,3.719,red,.179);
      column(s*4.13,.225,.749,3.73,red,.142);
      for(const x of [1.446,2.777,4.133])bracket(s*x,4.554,2.26,red);
      box(gold,s*4.116,2.504,2.273,.052,2.07,.064,gilt);
      for(let i=0;i<6;i++)gem(gold,s*4.11,1.587+i*.372,2.341,.113,.108,.034);
      wing(s);drum(3.297*s,2.057,s);
      lantern(s*4.707,3.869,2.613,.983);lantern(2.316*s,3.243,1.095,.843,true);
      lantern(s*3.718,3.243,2.593,.823);
      drape(s*1.986,4.078,2.206,3.775,.529,.341,PI*s);
      drape(s*3.012,4.124,2.446,2.202,.326,.255,.791*s);
      knot(s*3.858,3.942,2.58,.918);
    }
    box(blue,0,4.314,2.087,9.59,.408,.303);
    for(const x of [-3,0,3])panel(brocade[1],x,4.314,2.25,2.981,.327);
    box(gold,0,4.097,2.161,9.537,.066,.298,gilt);
    plaque(2,0,4.076,2.692,3.24);
    at(0,0,-.329,0,()=>roof(5.216,3.506,4.724,1.379,2.905,0,peacock,.724));
    for(const s of both){
      const a=s*5.149;
      pivot(a,5.384,3.056,()=>{
        post(gold,0,-.331,0,.021,.662,.021,gilt);
        post(gold,0,-.693,0,.124,.149,.069,gilt);ball(red,0,-.796,0,.045);
        post(wine,0,-.921,0,.034,.174,.014);
      },t=>.138*sin(3.4*t+s)+.072*sin(4.51*t+s));
      for(let j=0;j<3;j++){
        const x=s*(.547+j*.51);
        curve(gold,[[x-s*.3,6.314,-.357],[x,6.479,-.357],[x+s*.203,6.563,-.357],[x+s*.276,6.446,-.357]],.039,gilt);
      }
    }
    disc(red,0,6.492,-.328,.352,.184);ring(gold,0,6.492,-.211,.347,.04);
    for(let j=0;j<8;j++)at(0,6.492,-.196,0,()=>gem(honey,0,.16,0,.064,.125,.048),1,j*PI/4);
    gem(honey,0,6.492,-.136,.089);
  });

  function roundWindow(x,y,z,r){
    disc(ink,x,y,z,r+.098,.167);disc(ivory,x,y,z+.103,r,.085,pane,40);
    ring(elm,x,y,z+.134,r,.085,solid,false,40);ring(gold,x,y,z+.217,r-.012,.019,gilt,false,40);
    ring(elm,x,y,z+.181,r*.683,.039,solid,false,32);
    for(let j=0;j<8;j++)at(x,y,z+.185,0,()=>{
      box(elm,0,r*.712,0,.046,r*.551,.056);
      ring(elm,0,r*.333,0,r*.309,.024,solid,false,14);
      gem(gold,0,r*.824,0,.069,.069,.031);
    },1,j*PI/4);
    disc(gold,x,y,z+.204,r*.157,.048,gilt,10);
  }
  function fireWall(x,z,w,h){
    at(x,0,z,PI/2,()=>{
      for(let j=-2;j<=2;j++){
        const y=h-.616*abs(j),X=w*.4*j,L=w*.402;
        box(lime,X,y*.5,0,L,y,.214);box(ink,X,y,0,L+.063,.101,.294);
        box(slate[1],X,y+.104,0,L+.159,.124,.403);
        for(let i=-3;i<=3;i++)rod(slate[2],[X+L*i/7,y+.164,-.217],[X+L*i/7,y+.164,.217],.041);
        for(const s of both)box(ink,X+s*L*.477,y+.242,0,.076,.214,.313);
      }
    });
  }
  function flowerPot(x,z,s){
    at(x,0,z,0,()=>{
      post(blue,0,.087,0,.26,.174,.281);post(jadeite,0,.352,0,.261,.434,.41,tile);
      post(jade,0,.571,0,.414,.076,.438,tile);post(coal,0,.607,0,.381,.032);
      for(let j=0;j<12;j++){
        const a=j*2.4,h=.28+.774*rand(),X=cos(a)*.367,Z=sin(a)*.367;
        rod(0x51632e,[0,.603,0],[X,.594+h,Z],.017,.007);
        for(let i=0;i<5;i++){
          const t=.29+.142*i;
          at(X*t,.604+h*t,Z*t,a+i*2.34,()=>{
            grid(tile,[0x45744a,0x7b923d,0x26644e][i%3],2,3,(u,v)=>[(u-.5)*.154*sin(PI*v),.151*v+.087*sin(PI*v)-.047*abs(u-.5),.346*v]);
          });
        }
        for(let i=0;i<5;i++)gem(j%3?0xe27b83:lime,X+.063*cos(i*tau/5),.627+h+.063*sin(i*tau/5),Z,.056,.059,.043,solid);
        gem(gold,X,.621+h,Z+.054,.036);
      }
    },s);
  }
  function loom(x,z){
    for(const s of both){
      rod(oak,[x+s*.366,.02,z-.063],[x,.983,z-.136],.051);
      box(elm,x,.11,z+.123*s,1.436,.103,.122);
    }
    pivot(x,.911,z,()=>wheel(.655,14,.243),t=>.492*t-.23*sin(1.56*t));
    box(elm,x+.876,.407,z,.093,.778,.114);
    rod(flax,[x+.693,.783,z],[x+1.141,.783,z],.047);
    disc(jadeite,x+.879,.781,z,.123,.127);
    for(const s of both)rod(ivory,[x+.207,.917+s*.594,z],[x+.908,.774,z],.009,.009);
  }
  const silk=hall(3,()=>{
    base(4.702,-3.216,1.428,.352);steps(1.455,1.929,.35,2,.342);
    at(-3.097,0,-.337,0,()=>{
      room(1.457,-2.766,1.677,.344,3.133,lime,coal,false,1);
      roof(1.798,2.918,3.681,1.121,1.397,0,slate,.287);
      roundWindow(.033,1.986,1.741,1.032);
    });
    at(1.451,0,-.673,0,()=>{
      room(2.968,-2.391,1.748,.337,3.923,lime,coal,false,-1);
      roof(3.223,3.019,4.298,1.656,2.857,0,slate,.271);
      for(const s of both)fireWall(2.891*s,.071,2.756,6.296);
    });
    for(const s of both){
      box(coal,s*.482,1.709,1.17,.952,2.71,.245);
      windowPane(s*.486,2.018,1.298,.761,1.731,3);
      panel(timber,s*.481,.788,1.296,.818,.596);
      box(elm,s*.484,.813,1.315,.659,.053,.031);
      column(1.252*s,1.724,.362,3.759,elm,.113);
      lantern(1.317*s,2.649,2.133,.763,true);
    }
    handles(1.444,1.269,.146);
    windowPane(2.896,1.866,1.156,2.277,1.977,7,coal);
    box(elm,1.373,3.811,1.675,5.786,.249,.287);
    box(coal,3.063,3.357,1.133,2.553,.389,.153);panel(brocade[0],3.063,3.357,1.216,2.425,.308);
    for(const x of [-1.163,.06,1.324,2.755,3.951])bracket(x,4.139,1.773,oak);
    plaque(3,.277,3.501,2.112,3.141);
    for(const x of [1.571,4.464]){
      post(oak,x,1.562,2.158,.049,3.124);box(elm,x,.081,2.14,.164,.157,.781);
      ball(gold,x,3.16,2.158,.078,.082,.078,gilt);
    }
    rod(flax,[1.39,3.05,2.157],[4.628,3.05,2.157],.05);
    bolts.forEach((c,j)=>{
      const x=1.831+.472*j,l=2.078+.246*sin(j*2.605);
      grid(satin,0xffffff,10,16,(u,v)=>[x+.449*(u-.5)+.039*v*cos(5*v+j),3.088-v*l+.039*v*sin(6*u+j),
        2.238+.047*sin(PI*3*u+j*.568)+v*.064*sin(7*v+j)],flowers[j],i=>.78+.222*sin((i%11)*.962),
      (u,v)=>[.088*v*v,.05*v,.196*v*v,-6*v+.82*j+u*.51,2.39]);
      at(x,.374,2.486,0,()=>{
        rod(oak,[-.219,0,0],[.217,0,0],.04);rod(c,[-.168,0,0],[.168,0,0],.128,.128,solid,14);
        for(const a of both)rod(gold,[a*.126,0,0],[a*.15,0,0],.131,.131,gilt,12);
      });
    });
    box(oak,3.043,.18,2.451,2.955,.153,.494);box(elm,3.039,.073,2.461,2.887,.144,.376);
    loom(-3.322,2.43);flowerPot(-4.35,2.382,.804);flowerPot(-1.437,2.027,.729);flowerPot(4.221,2.957,.581);
    for(let j=0;j<18;j++){
      const X=-4.617+j*.176,Z=2.207+.113*cos(j*.68),Y=3.425-.109*sin(j*.576);
      rod(0x34552f,[X,Y+.177,Z],[X+.189,Y+.131,Z+.035],.034);
      gem(j%2?0x538245:0x395d3d,X,Y+.127,Z+.063,.232,.107,.14,solid);
      for(let i=0;i<4+3*sin(j*1.65);i++){
        const r=.124-i*.012;
        gem(i>3?0xdaa6da:0x9463a8,X+.034*sin(i*3),Y-.085*i,Z,r,.113,r,solid);
      }
    }
  });
  function update(t,night=0){
    windTime.value=t;
    pane.emissiveIntensity=.156+night*1.234;lamp.emissiveIntensity=.344+night*(1.58+.068*sin(t*3.136));
    gilt.emissiveIntensity=.198+night*.48;sun.emissiveIntensity=.721+night*1.696+.114*sin(t*2.37);
    art.emissiveIntensity=.313+.222*night;cloth.emissiveIntensity=.224+.122*night;satin.emissiveIntensity=.123+.239*night;
    for(const hall of animated)if(hall.root.visible)for(const move of hall.motions)move(t);
  }
  update(0,0);
  return {granary,sunrise,opera,silk,update};
};
