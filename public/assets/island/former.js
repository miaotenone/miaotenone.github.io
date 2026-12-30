// 上屋场乡居意象。建筑以米为单位，前檐朝 +Z。
window.formerHouse=function formerHouse(T){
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
  // The west wing meets the main ridge at right angles. Rows of rounded tile caps.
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
  function shell(p,w,d,h,rise){
    box(p,earth,0,h/2,0,w,h,d);
    box(p,stone,0,.18,0,w+.06,.36,d+.06);
    for(let i=0;i<24;i++)box(p,earth,0,h+rise*(i+.5)/24,0,w,rise/24+.002,d*(1-i/24));
    for(const s of sides){
      box(p,timber,0,h-.13,s*d/2,w,.16,.13);
      for(let i=-1;i<=1;i++)box(p,dark,s*(w/2+.005),h+.29,i*.19,.025,.29,.085);
    }
  }
  const hall=group(0,0,-.98);
  shell(hall,9.32,4.1,2.91,1.16);roof(hall,10,4.9,2.81,1.43);
  const wing=group(-3.30,0,1.32);wing.rotation.y=pi/2;
  shell(wing,3.71,2.59,2.55,.87);roof(wing,4.36,3.26,2.48,1.1);
  box(house,0xb8a58a,1.3,.1,1.28,6.79,.2,.85);
  for(let i=0;i<2;i++)box(house,stone,0,.048+i*.064,2.08-i*.25,2.23-i*.17,.09,.32);
  for(const x of [-1.45,1.41,4.43]){
    pot(house,stone,x,.35,1.33,.135,.17,.3);pot(house,timber,x,1.65,1.33,.088,.1,2.39);
    box(house,cedar,x,2.66,1.33,.34,.12,.17);
  }
  for(const [x,z,w] of [[-3.30,3.18,1.22],[2.18,1.08,1.01],[3.69,1.08,1.01]]){
    box(house,dark,x,1.57,z,w,1.19,.045);lattice(house,x,1.57,z+.055,w,1.19,7);
    box(house,stone,x,.93,z+.052,w+.22,.105,.24);
  }
  box(house,0x211b18,0,1.19,1.085,1.83,2.03,.06);
  for(const s of sides){
    box(house,timber,s*.94,1.19,1.085,.14,2.12,.17);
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
