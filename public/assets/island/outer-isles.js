// Landmarks, photo approaches and the granite footprint share one survey.
function outerIsles(){
  const {abs,hypot}=Math;
  const islands=islandCoast.sites.map(o=>({...o,shot:{x:o.x+o.dx,z:o.z+o.dz,yaw:Math.atan2(o.dx,o.dz)}}));
  const {x:cx,z:cz}=islands.find(o=>o.id==='orange');
  const outline=[[-41.5,7],[-34,1],[-17,-10],[4,-19],[12,-20.5],[26,-20.5],
    [34,-18],[41.5,-11],[41.5,-7],[34,0],[17,10],[-7,20.5],[-27,20.5],[-36,17],[-41.5,11]];
  const edges=outline.map(([x,z],i)=>{
    const [u,v]=outline[(i+1)%outline.length],length=hypot(u-x,v-z);
    return {x:cx+x,z:cz+z,nx:(v-z)/length,nz:(x-u)/length};
  });
  // The driving lane never meets the pedestal. Resolve the nearest separating
  // plane for a walking body, including the narrow ends of the foundation.
  function atStone(x,z,r,body){
    if(abs(x-cx)>41.5+r||abs(z-cz)>20.5+r)return false;
    let edge,depth=Infinity;
    for(const e of edges){
      const overlap=r-(x-e.x)*e.nx-(z-e.z)*e.nz;
      if(overlap<=0)return false;
      if(overlap<depth){edge=e;depth=overlap}
    }
    if(body){body.x+=edge.nx*depth;body.z+=edge.nz*depth}
    return true;
  }
  function region(x,z){
    return islands.find(o=>abs(x-o.x)<o.rx+7&&abs(z-o.z)<o.rz+7)?.id;
  }
  return {islands,atStone,region};
}
