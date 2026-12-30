// Metres from the centre of the moon pond. North is -Z. Both the builder
// and the walking surface use these dimensions, including upper landings.
const islandEstate=(()=>{
  const origin=-670,upper=4.2;
  const trees=[[-11,60,1.21],[12,61,1,1],[8,22,1.29],[-12,18,.8,1],[-17,39,.72],[38,14,1.37],[-45,16,1],[-48,-21,1.37,1],[-12,-23,.95],[15,-15,1.2,1],[21,-43,1.4],[-47,43,1.36],[54,35,1],[60,-11,1.5],[-67,-39,1.23]];
  const flights=[{x:-32.5,base:0,dir:-1},{x:-29,base:upper,dir:1}];
  const buildings=[
    ['gate',0,60,14,8,5],['hall',0,38,22,14,6],
    ['hearth',27,0,18,14,4.5],['library',-27,0,18,18,12.6],
    ['guest',53,-36,16,12,4.5],['music',51,51,16,10,4.5],['atelier',69,14,14,12,5],
    ['cafe',-26,32,14,10,4],['loft',0,-38,18,14,5],
    ['camp',-29,-38,12,12,5],['pier',-66,32,12,10,4],['work',-66,0,14,8,4]
  ].map(([id,x,z,w,d,h])=>({id,x,z,w,d,h}));
  const furniture=[
    ['desk',23,0,2.4,1.1,0],['window',18.6,-2,.4,2,0],['cat',24.96,.37,1.08,.88,0],
    ['books',-21,0,1,4,2*upper],['books',-21,0,1,4,upper],['books',-21,0,1,4,0],['tea',-29,32,1.8,1,0],
    ['paint',-69,0,2.3,1.1,0],['scope',-29,-38,1,1,0],['bed',-5,-38,2.4,2,0],
    ['vinyl',5,-38,1.5,.9,0],['lamp',-3.2,-38.6,.8,.72,0]
  ].map(([id,x,z,w,d,y])=>({id,x,z,w,d,y}));
  // Fixed pieces share the collision survey, but never compete for the E key.
  const fixtures=[
    ['table',-6,38,2.35,1.2],['bench',-6,36.98,1.96,.57],['bench',-6,39.02,1.96,.57],
    ['settle',6,36,3.2,1],['low',6,37.53,1.95,.92],['stool',4.64,37.8,.6,.6],['stool',7.36,37.8,.6,.6],
    ['bench',7.3,18.3,3.4,.67],['low',7.3,17.12,1.94,.76],['bench',-7.9,18.4,3.3,.69],
    ['windowSeat',19,3,1,2.9],['cabinet',22,-6,3.65,.84],['stool',21.43,1.06,.69,.69],
    ['settle',31.55,-5.82,3.55,1.1],['low',31.55,-4.27,2,.88],['bookcase',34,-5.9,1.18,.7],
    ['chest',-7,-38.55,1,1.15],['windowSeat',-8,-41.9,1,3.3],['cabinet',5,-44,3.35,.8],
    ['settle',5,-40,3,1.05],['stool',-30.5,32,.7,.7],['stool',-27.55,32,.7,.7],['teaShelf',-29.75,28,3.4,.82],
    ['settle',-21.9,28.05,3.4,1.1],['low',-21.9,29.65,1.87,.88],['bench',48,21.25,3.8,.6],
    ['bench',-69,2,1.9,.55],['bench',-66,28.3,2.8,.65],['bench',-32.9,-39,2.6,.6],
    ['settle',49,-40,3,1],['low',49,-38.5,1.8,.9],['bookcase',55.8,-41.1,1.3,.65],
    ['settle',55,48,3.1,1],['low',55,49.6,1.9,.9],['table',65.4,12,2.5,1.2],['bench',65.4,13.1,2,.54]
  ];
  for(const k of [-1,1]){
    fixtures.push(['flowers',k*4.62,65.24,1.07,1.07],['bench',k*4.53,57,3,.72],
      ['flowers',k*3.42,46.08,1.02,1.02],['planter',k*3.17,36.9,.91,1.87],['flowers',k*3.45,32.15,.87,.87],
      ['flowers',k*3.32,29.65,1.08,1.08],['planter',k*3.52,54.45,1.12,1.97],['planter',k*4.84,67.31,1.24,1.64]);
    for(const y of [0,upper,2*upper])fixtures.push(['reading',-21.05,k*4.42,2.4,1.08,y],['stool',-21.36,k*3.34,.7,.7,y]);
  }
  const fittings=fixtures.map(([id,x,z,w,d,y=0])=>({id,x,z,w,d,y,h:id==='bookcase'?2.34:undefined}));
  const solids=furniture.concat(fittings);
  const stationary=furniture.filter(f=>f.id!=='cat'&&f.id!=='lamp');
  const stop=(label,x,z,yaw=0,y=0)=>({label,x,z,yaw,y});
  const stops={
    home:stop('大鱼之家',0,74),hall:stop('天井正厅',2,41.5,-.49),hearth:stop('主书房',23,2.2,-.34),
    library:stop('藏书楼 · 二层',-23,0,-Math.PI/2,upper),shelf:stop('藏书楼 · 一层',-23,0,-Math.PI/2),
    cafe:stop('临水茶室',-29,34),work:stop('水上画舫',-67.2,1.25,1.02),camp:stop('观星阁',-29,-36),
    loft:stop('卧室',-5,-35.8),pier:stop('观潮水榭',-66,32,Math.PI/2),
    sunset:stop('落日露台',-74,32,Math.PI/2),dock:stop('小舟埠',-76,15,-Math.PI/2),
    archive:stop('藏书楼 · 三层',-23,0,-Math.PI/2,2*upper),
    bike:stop('南门车棚',4,76.6)
  };
  const contains=(x,z)=>Math.abs(x)<=120&&Math.abs(z)<=90;
  function room(x,z){
    return buildings.find(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2)?.id;
  }
  const terrace=(x,z)=>x>=-75.5&&x< -72&&Math.abs(z-32)<=1.9;
  const gangway=(b,x,z)=>Math.abs(z-b.z)<=1.55&&(b.id==='work'&&x>b.x||b.id==='pier'&&x<b.x);
  function floor(x,z,from,open=true,obstacles=solids){
    const ax=Math.abs(x),az=Math.abs(z);
    if(Math.abs(z-53)<.56&&Math.abs(ax-26)<10.25&&Math.abs(ax-26)>1.72)return null;
    if(Math.abs(z-58)<.56&&ax>6.7&&ax<16.65||Math.abs(ax-16.1)<.55&&z>52.65&&z<58.35)return null;
    for(const [u,v,r] of trees)if((x-u)**2+(z-v)**2<(.6*r+.34)**2)return null;
    if(ax<15.32&&az<13.32&&az>1.6)return null;
    if(Math.abs(x+81.5)<8.82&&Math.abs(z-34.5)<8.82&&!terrace(x,z))return null;
    if(x>-79.32&&x< -52.68&&az<25.32){
      const deck=x>=-72.65&&x<=-59.35;
      const pier=x>=-59.35&&az<1.65;
      const dock=x<=-75.35&&Math.abs(z-15)<2.65;
      if(!deck&&!pier&&!dock)return null;
    }
    for(const b of buildings){
      const dx=Math.abs(x-b.x),dz=Math.abs(z-b.z);
      if(dx>b.w/2+.48||dz>b.d/2+.48)continue;
      if(dx>b.w/2-.48&&!gangway(b,x,z))return null;
      if(dz>b.d/2-.48&&(dx>1.55||from>1||b.id==='gate'&&z>60&&!open))return null;
    }
    // The last grounded height disambiguates the three floors. The stair
    // opening can only be joined at a matching height, never from its side.
    let y=0;
    if(x>-36&&x< -18&&az<9){
      y=upper*Math.round(from/upper);
      for(const flight of flights){
        if(Math.abs(x-flight.x)>1.5||az>6||y<flight.base||y>flight.base+upper)continue;
        y=flight.base+(6+flight.dir*z)*upper/12;
      }
    }
    if(Math.abs(y-from)>.18)return null;
    for(const f of obstacles){
      if(f.y===y&&Math.abs(x-f.x)<f.w/2+.33&&Math.abs(z-f.z)<f.d/2+.33)return null;
    }
    return y;
  }
  // A reader may have left before the room was furnished. Only shift a
  // previously walkable spot, never a wall, a closed door or a different floor.
  function nearby(x,z,y,open){
    if(floor(x,z,y,open,stationary)!==y)return;
    const id=room(x,z);
    for(let r=.25;r<=2.5;r+=.25)for(let i=0;i<16;i++){
      const a=i*Math.PI/8,u=x+r*Math.cos(a),v=z+r*Math.sin(a);
      if(room(u,v)===id&&floor(u,v,y,open)===y)return {x:u,z:v};
    }
  }
  return {origin,trees,flights,buildings,furniture,fittings,stops,contains,room,gangway,terrace,floor,nearby};
})();
