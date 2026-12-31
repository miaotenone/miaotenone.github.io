// Three small scenic isles share the outer lake: a Guilin karst garden,
// a listening bamboo grove and a shallow wetland. They are reached by quick
// travel from the map or search, and like Orange Isle carry no enterable
// building. Landmark towers, pavilion, pools and signs are named scene
// children; the remaining planting and rocks stay in the shared instance
// batches for the same culling and LOD as the older isles.
function scenicGarden(T,k,o){
  const {house,id}=o,{x,z}=o,{box,ball,rock,pole,beam,xyz,span,pick,grid,solid,sign,stoneMat,willow,bamboo,
    boxGeometry,poleGeometry,ballGeometry,rockGeometry}=k;
  const {sin,cos,PI}=Math;
  const group=new T.Group();group.name=o.label;group.position.set(x,0,house);
  const materials=new Map();
  function material(color,stone=false){
    const key=(stone?'s':'p')+color;
    if(!materials.has(key)){
      if(stone){const m=stoneMat.clone();m.color.setHex(color);materials.set(key,m);}
      else materials.set(key,new T.MeshLambertMaterial({color}));
    }
    return materials.get(key);
  }
  // Direct named parts stay in the island's local group; `wx/wz` are world
  // coordinates so the placement reads the same as the batched helpers.
  function direct(parent,geometry,color,wx,wy,wz,w,h,d,ry=0,rx=0,rz=0,stone=false,cast=true){
    const mesh=new T.Mesh(geometry,material(color,stone));
    mesh.position.set(wx-x,wy,wz-house);
    mesh.rotation.set(rx,ry,rz,'YXZ');
    mesh.scale.set(w,h,d);
    mesh.castShadow=cast;mesh.receiveShadow=true;
    parent.add(mesh);return mesh;
  }
  const dbox=(parent,...a)=>direct(parent,boxGeometry,...a);
  const dpole=(parent,...a)=>direct(parent,poleGeometry,...a);
  const dball=(parent,...a)=>direct(parent,ballGeometry,...a);
  const drock=(parent,wx,wy,wz,w,h,d,color,ry=0,rx=0,rz=0)=>
    direct(parent,rockGeometry,color,wx,wy,wz,w,h,d,ry,rx,rz,true,false);
  function attachSign(mesh,text,parent=group){
    const lx=mesh.position.x-x,lz=mesh.position.z-house,clean=text.replace(/\s+/g,'');
    mesh.parent?.remove(mesh);
    mesh.position.set(lx,mesh.position.y,lz);
    mesh.name='题字·'+clean;
    mesh.userData={scenicIsland:id,scenicSign:clean};
    parent.add(mesh);return mesh;
  }
  const palette={
    limestone:[0x61786e,0x70877b,0x7e9384,0x566e65],
    moss:[0x5c7b58,0x6c8a63,0x4f7054],
    reed:[0x6d8857,0x829862,0x9e9c63,0xb3a46a],
    timber:0x6b4a36, timberLight:0xa57952, timberDark:0x49372c,
    tile:0x3d4b45, stone:0x8b968d, brass:0xc6a15e
  };
  // Local placement helper: screen +z is the landing side.
  const at=(dx,dz)=>[x+dx,z+dz];
  function rockRing(cx,cz,rx,rz,count,size=1){
    for(let i=0;i<count;i++){
      const a=i*PI*2/count+.17*sin(i*2.7),r=.96+.08*grid(i,o.x);
      const dx=Math.cos(a)*rx*r,dz=Math.sin(a)*rz*r;
      const w=size*(.52+.42*grid(i,7)),h=.22+.36*grid(i,11),d=size*(.48+.38*grid(i,13));
      rock(cx+dx,.06,cz+dz,w,h,d,pick(palette.limestone),a,.06*sin(i),.05*cos(i),stoneMat);
    }
  }
  function water(cx,cz,rx,rz,name){
    // A shallow mirror in the limestone garden / wetland. A pair of flattened
    // cylinders gives the pale edge and deeper teal centre in the same stone
    // palette as the estate pond.
    const pool=new T.Group();pool.name=name;group.add(pool);
    dpole(pool,cx,.018,cz,rx*2,.036,rz*2,0x63867f);
    dpole(pool,cx,.042,cz,rx*2-.5,.022,rz*2-.42,0x84a9a0);
    return pool;
  }
  const reedPos=[],reedCol=[];
  function reedClump(cx,cz,count,scale=1){
    const ox=cx-x,oz=cz-house;
    for(let i=0;i<count;i++){
      const a=i*2.41+grid(i,o.z)*2,dx=Math.cos(a)*span(.12,.42)*scale,dz=Math.sin(a)*span(.12,.42)*scale;
      const h=span(.62,1.18)*scale;
      const tx=span(-.16,.16),tz=span(-.16,.16),w=.035+.022*grid(i,3),
        lx=ox+dx,ly=0,lz=oz+dz,rx=lx+tx,ry=h,rz=lz+tz;
      const ang=Math.atan2(rx-lx,rz-lz),px=Math.cos(ang)*w*.59,pz=-Math.sin(ang)*w*.59;
      const mx=lx*.61+rx*.39,my=ly*.61+ry*.39+w,mz=lz*.61+rz*.39;
      reedPos.push(lx,ly,lz,mx-px,my,mz-pz,mx+px,my,mz+pz,mx+px,my,mz+pz,mx-px,my,mz-pz,rx,ry,rz);
      const c=new T.Color(palette.reed[i%palette.reed.length]);
      for(const f of [.67,.88,1.17,1.17,.88,1.32])reedCol.push(c.r*f,c.g*f,c.b*f);
    }
  }
  function postSign(cx,cz,text,w=2.35){
    for(const s of [-1,1]){
      const [px,pz]=at(cx+s*w*.37,cz);
      pole(px,1.02,pz,.14,2.04,.14,palette.timber)
      pole(px,2.08,pz,.19,.09,.19,palette.timberDark);
      solid.push([px,pz,.19]);
    }
    const [mx,mz]=at(cx,cz);
    box(mx,1.72,mz,.14,2.0,.13,palette.timber);
    box(mx,1.76,mz+.075,w+.22,.78,.1,palette.timberDark);
    box(mx,1.76,mz+.145,w,.62,.05,0x2c403c);
    attachSign(sign(mx,1.76,mz+.18,w-.08,.5,0,text,'#1f3836','#efd9a6',.26),text);
  }
  function pavilion(cx,cz,label){
    const w=1.56,h=2.86;
    const pav=new T.Group();pav.name='听竹亭';group.add(pav);
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const px=cx+sx*w,pz=cz+sz*w;
      dpole(pav,px,h/2,pz,.19,h,.19,palette.timber);
      dpole(pav,px,.17,pz,.31,.18,.31,palette.stone);
      dpole(pav,px,h-.11,pz,.24,.12,.24,palette.timberDark);
      solid.push([px,pz,.24]);
    }
    for(const y of [2.25,2.72]){
      for(const s of [-1,1]){
        dbox(pav,cx+s*w,y,cz,.14,.15,w*2+.3,palette.timber);
        dbox(pav,cx,y,cz+s*w,w*2+.3,.15,.14,palette.timber);
      }
    }
    // A four-sided pitched tile roof: each panel rises from the eave beam to
    // the central ridge, then a small cap and gilt finial crown the pyramidal
    // 攒尖 roof. Sloped faces read as a pavilion from every approach side.
    const run=w+.57,rise=1.05,length=Math.hypot(run,rise),angle=Math.atan2(rise,run),mid=rise/2;
    const y=2.73+mid;
    dbox(pav,cx,y,cz+run/2,w*2+run,.15,length,palette.tile,0,angle,0,true);
    dbox(pav,cx,y,cz-run/2,w*2+run,.15,length,palette.tile,0,-angle,0,true);
    dbox(pav,cx+run/2,y,cz,length,.15,w*2+run,palette.tile,0,0,-angle,true);
    dbox(pav,cx-run/2,y,cz,length,.15,w*2+run,palette.tile,0,0,angle,true);
    dbox(pav,cx,2.73+rise+.03,cz,.72,.14,.72,0x475750);
    dbox(pav,cx,3.21,cz,.26,.36,.26,palette.brass);
    dball(pav,cx,3.48,cz,.22,.26,.22,palette.brass);
    dbox(pav,cx,2.13,cz+w+.07,1.7,.55,.08,0x2b403b);
    attachSign(sign(cx,2.13,cz+w+.125,1.6,.44,0,label,'#1f3836','#efd9a6',.2),label,pav);
  }
  function karstPeak(cx,cz,h,w,seed,parent){
    const peak=new T.Group();peak.name='峰'+seed;parent.add(peak);
    const tiers=4;
    let y=0;
    for(let i=0;i<tiers;i++){
      const f=i/(tiers-1),tw=w*(1-.55*f),th=h*[.40,.29,.20,.13][i];
      const yy=y+th*.5;
      drock(peak,cx+Math.sin(seed*2+i*1.7)*w*.16,yy,cz+Math.cos(seed+i*2.1)*w*.09,tw,th,tw*.86,
        palette.limestone[(seed+i)%palette.limestone.length],seed+i*.9,.06*Math.sin(seed+i),.08*Math.cos(seed*1.3+i));
      y+=th*.92;
    }
    // Mossy crown and a small shoulder so the tower reads as limestone rather
    // than a grey cone.
    dball(peak,cx,y+.15,cz,w*.24,.34,w*.24,palette.moss[seed%palette.moss.length]);
    drock(peak,cx+w*.38,y*.42,cz+w*.1,w*.42,h*.28,w*.38,palette.limestone[(seed+2)%4],seed,.02,0);
  }
  if(id==='karst'){
    // 桂林山水: four narrow limestone towers behind a mirror pool, a bamboo
    // raft and a small waterfall. Park is at local (+1,+7).
    const [px,pz]=at(-1.1,-1.6);
    water(px,pz,4.55,2.95,'镜池');
    rockRing(px,pz,4.8,3.15,18,.92);
    const peaks=new T.Group();peaks.name='桂林山峰';group.add(peaks);
    const towers=[[-5.5,-5.2,6.4,2.35],[-2.4,-5.6,8.4,2.65],[1.5,-5.5,7.3,2.5],[4.8,-5.0,5.5,2.1]];
    for(let i=0;i<towers.length;i++){
      const [dx,dz,h,w]=towers[i],p=at(dx,dz);
      karstPeak(p[0],p[1],h,w,i+1,peaks);
      solid.push([p[0],p[1],1.18]);
    }
    // The pale fall drops from the second tower into the pool.
    const [wx,wz]=at(-2.35,-4.35);
    box(wx,.95,wz,.22,3.9,.07,0xc7ddd9,0,.05,0,stoneMat);
    box(wx,2.96,wz,.36,.16,.16,0xdde8df);
    const [fx,fz]=at(-2.35,-3.7);
    ball(fx,.09,fz,.68,.12,.55,0xc9dedb);
    // Fisher raft and a small thatched canopy on the pool's east side.
    const [rx,rz]=at(1.55,.75);
    box(rx,.1,rz,1.9,.09,.58,0xb1935b,0,-.22,0);
    box(rx,.165,rz,.14,.07,.65,0x614936,0,-.22,0);
    for(const s of [-1,1])box(rx+s*.43,.13,rz,.08,.13,.61,0x6c5039,0,-.22,0);
    const [fx2,fz2]=at(1.9,.55);
    pole(fx2,.38,fz2,.09,.7,.09,0x3f4a4a);
    ball(fx2,.76,fz2,.18,.2,.18,0x2f3b3c);
    pole(fx2,.92,fz2,.62,.08,.62,0xc8b487,0,0,0);
    ball(fx2,.97,fz2,.14,.08,.14,0xab8f5c);
    for(const s of [-1,1]){solid.push([px+s*1.85,pz,1.05])}
    solid.push([px,pz,1.15]);
    for(const [dx,dz,s] of [[-7.6,-.7,5.6],[6.6,-2.4,5.0]]){
      const p=at(dx,dz);bamboo(p[0],p[1],s);solid.push([p[0],p[1],.56]);
    }
    for(const [dx,dz] of [[-6.4,1.2],[6.2,2.1],[-3.4,3.4],[3.3,3.2]]){
      const p=at(dx,dz);ball(p[0],.3,p[1],.86,.62,.78,palette.moss[Math.abs(dx|0)%3]);
    }
    postSign(5.3,3.1,'桂 林 山 水');
  }
  if(id==='bamboo'){
    // 竹海: a listening pavilion enclosed on three sides by tall bamboo, with
    // the approach left open from the south.
    const [cx,cz]=at(0,-2.8);
    pavilion(cx,cz,'听 竹 亭');
    const clumps=[
      [-6.8,-4.6,6.6],[-5.1,-.8,7.2],[-6.6,2.1,6.1],[-4.1,-6.1,6.8],
      [6.9,-4.3,6.3],[5.2,-1.1,7.4],[6.5,2.3,5.9],[4.3,-6.2,7.0],
      [-2.4,-6.4,6.2],[.1,-7.1,6.8],[2.7,-6.3,6.0],
      [-7.0,4.8,5.2],[7.1,4.6,5.0]
    ];
    for(const [dx,dz,s] of clumps){
      const p=at(dx,dz);bamboo(p[0],p[1],s);
      solid.push([p[0],p[1],.58]);
    }
    for(const [dx,dz,s] of [[-3.8,3.5,.7],[3.9,3.8,.8],[-2.3,-4.2,.6],[2.5,-4.5,.64]]){
      const p=at(dx,dz);ball(p[0],.36,p[1],s*1.5,.7,s*1.25,palette.moss[Math.abs(dx|0)%3]);
    }
    for(const [dx,dz] of [[-5.9,-2.8],[5.9,-2.6],[-3.3,1.7],[3.5,1.9]]){
      const p=at(dx,dz);rock(p[0],.22,p[1],.74,.58,.66,palette.limestone[Math.abs(dz|0)%4],dx,0,0,stoneMat);
    }
    postSign(4.7,3.4,'竹 海');
  }
  if(id==='wetland'){
    // 湿地: two shallow pools flank a low boardwalk and a viewing deck, with
    // reeds, willows and two resident egrets.
    const [ax,az]=at(-4.5,-1.9),[bx,bz]=at(4.4,-3.1);
    water(ax,az,2.85,1.95,'浅池一');water(bx,bz,2.35,1.7,'浅池二');
    rockRing(ax,az,3.02,2.13,12,.72);rockRing(bx,bz,2.52,1.88,10,.66);
    for(const dx of [-5.65,-3.35])solid.push([x+dx,az,1.02]);
    for(const dx of [3.55,5.25])solid.push([x+dx,bz,1.0]);
    // Boardwalk from the flagstone apron to the deck between the pools.
    for(let i=0;i<8;i++){
      const dz=3.15-i*.69;
      box(x,.0,z+dz,1.58,.17,.64,i%2?0x9a7a54:0x8a6a48);
      for(const s of [-1,1])pole(x+s*.89,.3,z+dz,.11,.66,.11,palette.timber);
    }
    const [dx0,dz0]=at(0,-2.45);
    box(dx0,.01,dz0,2.75,.19,2.05,0x8d968c,0,0,0,stoneMat);
    box(dx0,.115,dz0,2.42,.055,1.74,0xa9ada0,0,0,0,stoneMat);
    for(const s of [-1,1]){
      pole(dx0+s*1.28,1.72,dz0,.17,3.44,.17,palette.timber);
      pole(dx0+s*1.28,2.43,dz0,.22,.12,.22,palette.timberDark);
      solid.push([dx0+s*1.28,dz0,.17]);
      for(const y of [.76,1.35])box(dx0+s*1.28,y,dz0,.085,.09,2.05,palette.timber);
      for(let j=0;j<4;j++)pole(dx0+s*1.28,.83,dz0-.82+j*.55,.07,.64,.07,palette.timberLight);
    }
    for(const y of [.76,1.35])box(dx0,y,dz0-1.02,2.65,.09,.085,palette.timber);
    for(const dx of [-.82,0,.82])pole(dx0+dx,.83,dz0-1.02,.07,.64,.07,palette.timberLight);
    // A reed belt and clipped marsh grasses. Each clump is kept clear of the
    // boardwalk's landing strip.
    const reedSpots=[
      [-6.2,-1.9],[-4.8,-3.7],[-2.7,-2.6],[-5.8,-.4],[-3.2,-.4],
      [3.2,-4.2],[5.5,-3.8],[5.7,-1.8],[3.5,-1.7],[2.8,-3.1],
      [-7.2,1.4],[7.3,1.1],[-1.8,3.8],[2.0,4.1]
    ];
    for(const [dx,dz] of reedSpots){const p=at(dx,dz);reedClump(p[0],p[1],5,.88);}
    if(reedPos.length){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(reedPos,3));
      g.setAttribute('color',new T.Float32BufferAttribute(reedCol,3));
      g.computeVertexNormals();
      const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
      mesh.name='芦苇';mesh.receiveShadow=true;group.add(mesh);
    }
    for(const [dx,dz,s] of [[-7.0,.9,5.6],[6.9,.8,5.1]]){
      const p=at(dx,dz);willow(p[0],p[1],s);solid.push([p[0],p[1],.6]);
    }
    // Two egrets stand at the quiet edge of the western pool.
    for(const [dx,dz,s] of [[-6.0,-3.35,.8],[-2.4,-1.05,.68]]){
      const p=at(dx,dz),y=s*1.45;
      for(const side of [-.22,.22])pole(p[0]+side*s,y*.25,p[1],.035,y*.5,.035,0x3f4640);
      ball(p[0],y*.56,p[1],.24*s,.2*s,.42*s,0xece9dc,dx);
      pole(p[0],y*.72,p[1]+.04*s,.085*s,y*.32,.085*s,0xe4e1d4);
      ball(p[0]+.02*s,y*.9,p[1]+.08*s,.13*s,.13*s,.15*s,0xf1eee1);
      beam(xyz(p[0]+.02*s,y*.9,p[1]+.13*s),xyz(p[0]+.04*s,y*.89,p[1]+.34*s),.028*s,0xc1933f);
    }
    postSign(4.9,3.5,'湿 地');
  }
  group.userData={id};
  return group;
}
