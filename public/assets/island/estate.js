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
    ['desk',23,0,2.4,1.1,0],['window',18.6,-2,.4,2,0],['cat',31,2,1,.8,0],
    ['books',-21,0,1,4,2*upper],['books',-21,0,1,4,upper],['books',-21,0,1,4,0],['tea',-29,32,1.8,1,0],
    ['paint',-69,0,2.3,1.1,0],['scope',-29,-38,1,1,0],['bed',-5,-38,2.4,2,0],
    ['vinyl',5,-38,1.5,.9,0],['lamp',-5,-40,.6,.6,0]
  ].map(([id,x,z,w,d,y])=>({id,x,z,w,d,y}));
  const stop=(label,x,z,yaw=0,y=0)=>({label,x,z,yaw,y});
  const stops={
    home:stop('大鱼之家',0,74),hall:stop('天井正厅',0,42),hearth:stop('主书房',23,2.2),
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
  function floor(x,z,from,open=true){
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
    for(const f of furniture){
      if(f.y===y&&Math.abs(x-f.x)<f.w/2+.33&&Math.abs(z-f.z)<f.d/2+.33)return null;
    }
    return y;
  }
  return {origin,trees,flights,buildings,furniture,stops,contains,room,gangway,terrace,floor};
})();
