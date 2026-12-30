// Metres from the centre of the moon pond. North is -Z. Both the builder
// and the walking surface use these dimensions, including upper landings.
const islandEstate=(()=>{
  const origin=-670,upper=4.2;
  const buildings=[
    ['gate',0,60,14,8,5],['hall',0,38,22,14,6],
    ['hearth',27,0,18,14,4.5],['library',-27,0,18,18,8.6],
    ['cafe',-26,32,14,10,4],['loft',0,-38,18,14,5],
    ['camp',-29,-38,12,12,5],['pier',-66,32,12,10,4],['work',-66,0,14,8,4]
  ].map(([id,x,z,w,d,h])=>({id,x,z,w,d,h}));
  const furniture=[
    ['desk',23,0,2.4,1.1,0],['window',18.6,-2,.4,2,0],['cat',31,2,1,.8,0],
    ['books',-21,0,1,4,upper],['books',-21,0,1,4,0],['tea',-29,32,1.8,1,0],
    ['paint',-69,0,2.3,1.1,0],['scope',-32,-38,1,1,0],['bed',-5,-38,2.4,2,0],
    ['vinyl',5,-38,1.5,.9,0],['lamp',-5,-40,.6,.6,0]
  ].map(([id,x,z,w,d,y])=>({id,x,z,w,d,y}));
  const stop=(label,x,z,yaw=0,y=0)=>({label,x,z,yaw,y});
  const stops={
    home:stop('大鱼之家',0,74),hall:stop('天井正厅',0,42),hearth:stop('主书房',23,2.2),
    library:stop('藏书楼 · 二层',-23,0,-Math.PI/2,upper),shelf:stop('藏书楼 · 一层',-23,0,-Math.PI/2),
    cafe:stop('临水茶室',-29,34),work:stop('水上画舫',-69,2),camp:stop('观星阁',-32,-36),
    loft:stop('卧室',-5,-35.8),pier:stop('观潮水榭',-66,32,Math.PI/2),
    sunset:stop('落日露台',-71,32,Math.PI/2),dock:stop('小舟埠',-76,15,-Math.PI/2),
    bike:stop('南门车棚',4,76.6)
  };
  const contains=(x,z)=>Math.abs(x)<=120&&Math.abs(z)<=90;
  function room(x,z){
    return buildings.find(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2)?.id;
  }
  function floor(x,z,from,open=true){
    const ax=Math.abs(x),az=Math.abs(z);
    if(ax<15.32&&az<13.32&&az>1.6)return null;
    if(x>-79.32&&x< -52.68&&az<25.32){
      const deck=x>=-72.65&&x<=-59.35;
      const pier=x>=-59.35&&az<1.65;
      const dock=x<=-75.35&&Math.abs(z-15)<2.65;
      if(!deck&&!pier&&!dock)return null;
    }
    for(const b of buildings){
      const dx=Math.abs(x-b.x),dz=Math.abs(z-b.z);
      if(dx>b.w/2+.48||dz>b.d/2+.48)continue;
      if(dx>b.w/2-.48)return null;
      if(dz>b.d/2-.48&&(dx>1.55||from>1||b.id==='gate'&&z>60&&!open))return null;
    }
    // The last grounded height disambiguates the two floors. The stair
    // opening can only be joined at a matching height, never from its side.
    let y=0;
    if(x>-36&&x< -18&&az<9){
      if(x>=-34&&x<=-31&&az<=6)y=(6-z)*upper/12;
      else if(from>upper/2)y=upper;
    }
    if(Math.abs(y-from)>.18)return null;
    for(const f of furniture){
      if(f.y===y&&Math.abs(x-f.x)<f.w/2+.33&&Math.abs(z-f.z)<f.d/2+.33)return null;
    }
    return y;
  }
  return {origin,buildings,furniture,stops,contains,room,floor};
})();
