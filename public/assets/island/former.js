// 上屋场乡居意象。建筑以米为单位，前檐朝 +Z。
function formerHouse(T,k){
  'use strict';
  const pi=Math.PI, sides=[-1,1], timber=0x603621, dark=0x38231e, cedar=0x955332,
    earth=0xdfb782, stone=0x89847a, tile=0x384049;
  const house=new T.Group();house.name='故居';
  function group(x=0,y=0,z=0,parent=house){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  // Batch the joinery in the local frames of the hall, wings and roof planes.
  const cube=new T.BoxGeometry(),batches=new Map();
  const surface=k.finish('rammedEarth',`
    vec2 p=vec2(siteP.x+.86*siteP.z,siteP.y+.06*siteP.x);
    float age=texture2D(grain,p*.018).r*.19+texture2D(grain,p*.14).g*.26;
    diffuseColor.rgb*=.78+age;
    diffuseColor.rgb*=.58+.42*smoothstep(.0,.93,siteP.y+age);
    diffuseColor.rgb*=1.-.22*smoothstep(2.1,2.76,siteP.y);`,{vertexColors:true});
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
    box(p,0x271f19,x,y,z-.043,w,h,.08);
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
    for(const s of sides)for(let j=0;j<2;j++){
      const n=Math.floor(w/.53);
      for(let i=0;i<n;i++)box(p,k.pick([0x767267,0x898679,0x888275,0x68635b]),(i+.5)*w/n-w/2,.093+.18*j,s*(d/2+.03),w/n-.018,.165,.06);
    }
    // A single, flush triangular gable rather than a stack of stepped slabs.
    const gable=new T.CylinderGeometry(1,1,1,3,1,false,pi/2);
    gable.scale(2/3,1,1/Math.sqrt(3));gable.translate(-1/6,0,0);gable.rotateZ(pi/2);
    solid(p,gable,earth,0,h+rise/2,0,w,rise,d);
    for(const s of sides){
      box(p,timber,0,h-.13,s*d/2,w,.16,.13);
      for(let i=-1;i<=1;i++)box(p,dark,s*(w/2+.005),h+.29,i*.19,.025,.29,.085);
    }
  }

  // 30 × 19 m envelope, ~473 m² built. The house faces north: from the
  // courtyard the eastern (tile) side is on the viewer's LEFT.
  const hall=group(-1,0,-10.4);hall.name='正堂';hall.userData.roof='tile';
  shell(hall,30,10.8,3.42,2.52);roof(hall,31.1,12.55,3.04,2.92);
  const porch=group(0,0,-6.07);
  box(porch,0xb8a58a,-.25,.1,1.54,11.8,.2,1.15);
  for(let i=0;i<2;i++)box(porch,stone,0,.048+i*.064,2.54-i*.29,2.42-i*.17,.09,.32);
  for(const x of [-5.87,-3.6,-1.44,1.44,3.6,5.29]){
    pot(porch,stone,x,.35,1.79,.145,.18,.3);pot(porch,timber,x,1.78,1.79,.095,.11,2.73);
    box(porch,cedar,x,2.87,1.79,.38,.13,.19);
  }
  box(porch,timber,-.25,2.99,1.79,11.8,.15,.17);

  // Two flanking wings turn forward from the hall to form the courtyard U.
  // East wing keeps grey tile; west wing is thatched.
  const wingZ=-.9,wingW=8.2;
  for(const s of [-1,1]){
    const east=s<0,wingD=east?9.8:8.35,wing=group(east?-11.1:9.825,0,wingZ);
    wing.rotation.y=-s*pi/2;
    wing.name=east?'东厢':'西厢';
    wing.userData.roof=east?'tile':'thatch';
    const ridge=east?2.52:2.14;
    // Meet the underside of the overhanging roof at the wall line.
    const rise=ridge*wingD/(wingD+1.2);
    shell(wing,wingW,wingD,2.68+ridge-rise,rise);
    // Extend ridge into the hall's front roof to meet the higher main ridge.
    const cap=group(-s*2.22,0,0,wing);
    if(east)roof(cap,13.74,wingD+1.2,2.71,ridge);
    else thatchRoof(cap,13.74,wingD+1.2,2.71,ridge);
    for(const side of sides){
      const windows=group(0,0,side*(wingD/2+.057),wing);
      if(side<0)windows.rotation.y=pi;
      for(const lx of [-2.62,2.62]){
        lattice(windows,lx,1.54,0,.96,1.12,6);
        box(windows,stone,lx,.91,.03,1.14,.1,.16);
      }
      if(side>0){
        box(windows,dark,0,1.1,0,1.51,2.2,.09);
        for(let j=-3;j<=3;j++)box(windows,j%2?timber:cedar,j*.19,1.05,.063,.182,2.1,.058);
        for(const y of [.28,1.7,2.23])box(windows,dark,0,y,.12,1.53,.12,.1);
      }
    }
    const gable=group(0,0,3.26);gable.position.x=wing.position.x;
    for(const lx of [-1.94,1.94])lattice(gable,lx,1.49,0,1,1.14,7);
    for(const sign of sides){
      const slope=Math.atan2(2*ridge,wingD+1.2);
      box(gable,dark,sign*(wingD+1.2)/4,2.63+ridge/2,.29,Math.hypot(wingD/2+.6,ridge),.16,.19,0,0,-sign*slope);
      box(gable,timber,sign*(wingD/2-.12),1.54,.001,.135,2.72,.147);
      box(gable,stone,sign*(wingD/2-.12),.18,.01,.28,.36,.24);
    }
  }
  const rear=group(0,0,-15.86);rear.rotation.y=pi;
  for(const sx of sides)for(let i=0;i<4;i++)lattice(rear,sx*(i*3.4+1.86),1.61,0,.95,1.19,6);
  for(const x of [-4.73,-2.52,2.52,4.52])lattice(porch,x,1.54,1.135,1,1.22,6);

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
  warm.name='堂屋暖光';warm.position.set(0,1.19,1.112);porch.add(warm);
  for(const s of sides){
    box(porch,0x7a4d2e,s*.965,1.19,1.11,.12,2.1,.16);
    box(porch,stone,s*.84,.075,1.36,.42,.13,.56);
  }
  for(const s of sides){
    const leaf=group(s*.88,.2,1.1,porch);leaf.rotation.y=s*1.48;
    for(let i=0;i<5;i++)box(leaf,i%2?timber:0x71402a,-s*(i+.5)*.166,.98,0,.164,1.96,.07);
    for(const y of [.21,1.06,1.76])box(leaf,dark,-s*.42,y,.048,.82,.084,.042);
    box(leaf,0xc69349,-s*.71,.94,.075,.08,.145,.04);
  }
  box(porch,dark,0,2.21,1.105,2.18,.14,.23);
  box(porch,timber,0,2.57,1.15,2.38,.59,.12);
  k.sign(0,2.57,-4.848,2.31,.54,0,'毛泽东同志故居','#221817','#ffda83');
  for(const [p,b] of batches){
    const geo=new T.BufferGeometry();
    for(const key of ['position','normal','color'])geo.setAttribute(key,new T.Float32BufferAttribute(b[key],3));
    geo.setIndex(b.index);const mesh=new T.Mesh(geo,surface);
    mesh.castShadow=mesh.receiveShadow=true;p.add(mesh);
  }
  return house;
}

function formerGrounds(T,k){
  const {yard,solid,span,pick,beam,rock,puff,tree,box}=k,{sin,cos,PI}=Math;
  yard.add(formerHouse(T,k));
  // Overlapping smaller perimeter circles keep the inside corners of the
  // courtyard usable, without a single bounding disc across the doorway.
  function walls(left,right,back,front){
    for(let x=left+1;x<right;x+=2)for(let z=back+1;z<front;z+=2)solid.push([x,z,1.46]);
  }
  walls(-16,14,-15.8,-4.4);walls(-16,-6.2,-5,3.2);walls(5.65,14,-5,3.2);
  const earth=k.finish('courtyard',`
    vec2 p=siteP.xz;
    vec2 grainy=texture2D(grain,p*.2).rg;
    float wear=texture2D(grain,p*.006).b;
    float hall=smoothstep(-5.,-2.9,p.y);
    float wall=smoothstep(-.2,1.81,max(p.y-3.26,5.96-abs(p.x+.27)));
    diffuseColor.rgb*=.51+.29*grainy.r+.27*wear+.37*texture2D(grain,p*.026).r;
    diffuseColor.rgb*=.56+.44*min(hall,wall);`);
  box(-1,-.07,-3,32.5,.2,22,0xb9a17c,0,0,0,earth);
  box(1,-.065,23,4.5,.19,31,0xa48c67);
  for(let i=0;i<15;i++){
    box(1,.033,9+i*2,3.75,.034,1.97,pick([0xb6aa90,0xc3b69c,0xc1ab8d]));
  }
  // Flat drainage stones under the front eaves, with dark joints against
  // the light compacted clay, and a narrow vegetable garden to the east.
  for(let i=0;i<29;i++){
    const x=-15.6+i*1.03;
    if(x< -6.03||x>5.54)box(x,.046,3.51,1.01,.061,.44,pick([0x797463,0x8c8270,0x878574]));
  }
  for(let j=0;j<6;j++){
    const x=-18.2-j*.57;
    box(x,.082,.72,.54,.19,9.2,0x685139);
    for(let i=0;i<23;i++)puff(x,.32,i*.39-3.65,.61,span(.34,.62),.61,pick([0x758833,0x598d43,0x558137]));
  }
  for(let j=0;j<4;j++)solid.push([-19.54,-2.84+2.31*j,1.96]);
  // Two adjoining ponds beyond the threshing yard. The small lotus pond is
  // crowded with leaves; leave the larger pool mostly open to the sky.
  const water=k.surface('荷塘',k.water),rim=k.surface('塘岸');
  for(const [cx,cz,a,b,plants] of [[-12,16,9,7,329],[15,17,10.5,8,105]]){
    const mid=water.vertex([cx,.065,cz],0x4a8179);
    let prev,inside,outside;
    for(let j=0;j<=96;j++){
      const t=PI*j/48,r=1+.024*sin(t*5)+.033*cos(3*t);
      const x=cx+r*a*cos(t),z=cz+r*b*sin(t);
      const v=water.vertex([x,.065,z],0x284d38),i=rim.vertex([x,.063,z],0x64523b);
      const o=rim.vertex([x+.61*cos(t),.045,z+.61*sin(t)],0x96855b);
      if(j){water.quad(mid,mid,v,prev);rim.quad(inside,i,o,outside)}
      prev=v;inside=i;outside=o;
      rock(x+.23*cos(t),.072,z+.23*sin(t),span(.62,1.04),span(.19,.42),.65,pick([0x746953,0x877861,0x908475]),-t+PI/2);
      for(let q=0;q<5;q++){
        const f=span(.51,.95),u=x+f*cos(t)+span(-.27,.27),v=z+f*sin(t)+span(-.27,.27);
        puff(u,.11,v,.64,span(.31,.68),.57,pick([0x618329,0x7d9532,0x658641]));
        if(q%2===0)rock(u,.3,v,.13,.14,.14,pick([0xffdeb2,0xeeb33f,0xe9aa64]));
      }
      if(j%4===0)solid.push([x-1.2*cos(t),z-1.2*sin(t),1.72]);
    }
    for(const d of [-1,1])solid.push([cx+(a-b)*d,cz,b*.99]);
    for(let j=0;j<plants;j++){
      const t=span(0,2*PI),r=span(cx<0?.1:.59,.95),x=cx+r*a*cos(t),z=cz+r*b*sin(t),h=span(.11,.41);
      beam([x,.06,z],[x+.07,h,z],.02,0x6f8944);
      rock(x+.07,h,z,.56,.08,.54,pick([0x498352,0x648f3e,0x729b51,0x37683c]),t,span(-.3,.3));
      if(j%9)continue;
      beam([x,.06,z],[x,h+.21,z],.018,0x6c8033);
      for(let l=0;l<8;l++){
        const q=l*PI/4;
        rock(x+.069*sin(q),h+.24,z+.069*cos(q),.12,.145,.081,l%2?0xe696a2:0xf8cbd2,q,.72);
      }
      rock(x,h+.27,z,.106,.09,.105,0xffc050);
    }
  }
  water.bake();rim.bake();
  for(let j=0;j<61;j++){
    const a=-1.87+j*.062,r=span(23,31),x=r*sin(a),z=-r*cos(a);
    if(Math.abs(x)<19&&z>-18)continue;
    tree(x,0,z,span(8,15),j%3!==0);solid.push([x,z,.53]);
  }
  for(const s of [-1,1])for(let j=0;j<=9;j++){
    const x=s*span(21,25),z=j*2.4-16;solid.push([x,z,.76]);
    for(let cane=0;cane<7;cane++){
      const u=x+span(-.7,.7),v=z+span(-1,1),h=span(5,9),tilt=span(-.8,.8);
      beam([u,0,v],[u+tilt,h,v],.08,pick([0x657e3c,0x929c46,0x527427]));
      for(let i=0;i<9;i++){
        const f=span(.44,1),a=span(0,6.28),X=u+f*tilt,Y=f*h;
        beam([X,Y,v],[X+sin(a),Y+.49,v+cos(a)],.026,0x56652b);
        rock(X+sin(a),Y+.49,v+cos(a),.54,.19,1.25,pick([0x53772b,0x89a140,0x628c41]),a,-.21);
      }
    }
    puff(x,.38,z,3.5,1.5,2.9,0x527838);
  }
  for(const s of [-1,1])for(let j=0;j<16;j++){
    const x=s*span(27,33),z=span(6,32);tree(x,0,z,span(5,10));solid.push([x,z,.39]);
  }
}
