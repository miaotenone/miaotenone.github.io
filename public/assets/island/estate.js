// Local metres, +Z south. The builder, camera boom and walking rig use the
// same wall openings, including the screen between the study and bedroom.
const islandEstate=(()=>{
  const origin=-670,gateZ=13,opening=1.8,lintel=2.92;
  const buildings=[
    {id:'hearth',x:0,z:-13,w:18,d:10,h:4.38},
    {id:'library',x:-14.5,z:1.5,w:11,d:13,h:4.13},
    {id:'cafe',x:14.5,z:1.5,w:11,d:13,h:3.94}
  ];
  // Include the tile overhang, three covered walks and the gate hood while
  // leaving the skywell open to rain.
  const shelters=[...buildings.map(b=>({...b,d:b.d+2.1})),
    {x:0,z:-6.72,w:18.58,d:3.17,h:3.2},{x:0,z:gateZ,w:6.1,d:2.5,h:4.2},
    ...[-1,1].map(k=>({x:k*7.68,z:1.56,w:3.15,d:14.6,h:3.22}))];
  const walls=[],posts=[];
  for(const {id,x,z,w,d,h} of buildings){
    const main=id==='hearth';
    for(const k of [-1,1]){
      walls.push({x,z:z+k*d/2,w,h,k,side:false,door:main});
      walls.push({x:x+k*w/2,z,w:d,h,k,side:true,door:!main,view:main&&k===-1});
    }
  }
  const screen={x:2.16,z:-13,w:10,h:4.38,side:true,door:true,k:1,screen:true};
  const gate={x:0,z:gateZ,w:22,h:2.35,side:false,door:true,k:1,gate:true};
  walls.push(screen,gate);
  for(const k of [-1,1]){
    for(const z of [-5.68,-1.4,4.4,8.32])posts.push([k*6.68,z]);
    posts.push([k*2.4,-5.68],[k*2.41,gateZ+.4]);
  }
  const trees=[[-7.9,17,.99],[8.2,18,1.02,1],[-4.33,8.25,.55,1],[4.47,-3.96,.59],
    [-14,13,.87],[15,12,.97,1],[24,-11,1.22],[-23,-13,1.02,1],[-12,-24,1],[12,-23,1.28],
    [-47,13,1.26],[-47,-8,1.14,1],[-40,-25,.9],[24,26,1.24],[-18,29,.96],[10,29,.86],[-9,28,.97,1]];

  // The west pond has a fixed waterline for the boat. The smaller, separate
  // pool south of it follows the tide; the court bridge runs north to south.
  const pools=[{x:0,z:1.5,w:11,d:7},{x:-34.5,z:0,w:15,d:42},{x:-36.5,z:28,w:19,d:10}];
  const water=pools.map(({x,z,w,d})=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]]);
  // Extend the deck past the bank: allow for both the walker radius on land
  // and the railing setback over water, including at the bridge ends.
  const decks=[{x:0,z:1.5,w:3.6,d:9},{x:-28.75,z:6.5,w:5.5,d:6},{x:-28.75,z:28,w:5.5,d:4.6}];
  const paths=[
    [[-47,37],[28,37],[36,29],[36,-26],[28,-34],[-47,-34],[-55,-26],[-55,29],[-47,37]],
    [[-55,6.5],[-47,6.5]],[[36,-12],[29,-12]]
  ];
  // Mount on the track, park beyond its north shoulder. Returning the loan
  // then leaves the entire rideable strip available for a dismount.
  const hardware=[];
  function rack(x,z,landX,label,yaw=-Math.PI/2){
    const parkZ=z-4,railX=x+Math.sign(x-landX)*.36;
    // Tyres span -1.145 to +.545 m from parkZ. Allow clearance at both ends.
    hardware.push({x,z:parkZ-.325,w:.6,d:1.93,y:0,h:1.18},
      {x:railX,z:parkZ,w:.13,d:1.37,y:0,h:.86});
    return {kind:'bike',x,z,landX,landZ:z-1.8,parkZ,railX,label,yaw};
  }
  const south=rack(4,37,2.6,'南门车架');
  const dock={kind:'boat',x:-33.5,z:6.5,landX:-30.5,landZ:6.5,label:'西岸小舟',yaw:0};
  const stations=[south,rack(-47,6.5,-46,'莲塘西岸',Math.PI/2),rack(29,-12,28,'东边竹林'),dock];
  for(const k of [-1,1]){
    hardware.push({x:dock.landX,z:dock.z+k*1.95,w:.22,d:.36,y:0,h:.58});
    for(const x of [-31.2,-27.3])hardware.push({x,z:dock.z+k*2.68,w:.29,d:.29,y:0,h:.65});
  }
  const furniture=[
    ['desk',-5.3,-15.1,2.4,1.1],['cat',-3.34,-14.73,1.08,.88],['window',-8.56,-13,.55,2],
    ['bed',4.55,-16.27,2.4,2],['lamp',6.45,-16.87,.8,.72],['vinyl',7.38,-10,1.5,.9],
    ['books',-18.99,5.49,.76,4],['paint',-14.75,-3.66,2.3,1.1],
    ['tea',14.45,-1.25,2.48,1.13],['scope',0,-25,1,1]
  ];
  const fittings=[
    ['stool',-6.57,-14,.6,.6],['cabinet',-5.3,-17.36,3.65,.8],['bookcase',-2.4,-17.34,1.48,.7],
    ['windowSeat',-8.16,-10.33,1,2.86],['low',-5.45,-9.13,1.94,.85],['flowers',-3.51,-9,.8,.8],
    ['chest',7.94,-16.85,1,1],['settle',4,-10.5,2.73,1.06],['low',4,-9,1.87,.88],
    ['bookcase',-18.28,-4.3,1.67,.76],['bookcase',-11.55,-4.3,1.67,.76],['stool',-16.12,-2.8,.62,.62],
    ['cabinet',-18.34,-1.55,2.17,.8],['reading',-14.55,5.69,2.4,1.08],['stool',-14.92,4.64,.66,.66],
    ['flowers',-10.26,5.87,.92,.92],['bench',-14.55,6.81,2,.54],['windowSeat',-10.06,-2.36,1,2.8],
    ['teaShelf',14.64,-4.25,3.45,.86],['stool',12.73,-1.25,.69,.69],['stool',16.15,-1.25,.69,.69],
    ['settle',16.05,4.18,3.3,1.1],['low',16.05,5.79,1.87,.88],['flowers',18.92,4.6,.9,.9],
    ['table',11.69,5.79,2.48,1.16],['bench',11.69,4.75,2,.54],['bench',11.69,6.83,2,.54],
    ['windowSeat',10.11,-2.49,1,2.81],['flowers',18.96,-3.67,.87,.87],
    ['bench',-4.13,-6.94,2.32,.6],['bench',4.13,-6.94,2.32,.6],['bench',-3.3,-24,2.8,.63],
    ['pathLamp',-2.34,-21.62,.6,.6],['planter',3.7,-24,1.94,.77],['pathLamp',3.17,-21.62,.6,.6],
    ['pathLamp',-23.14,4.21,.6,.6],['pathLamp',-23.14,26.51,.6,.6]
  ];
  for(const k of [-1,1]){
    fittings.push(['flowers',k*3.25,gateZ+1,.95,.95],['planter',k*4.46,gateZ-1,3.25,.79],
      ['flowers',k*2.81,6.36,.79,.79],['planter',k*4.52,5.59,1.94,.77],
      ['flowers',k*5.91,-6.94,.81,.81],['flowers',k*8.05,4.21,.8,.8],['planter',k*8.37,-2.3,.72,2.3],
      ['pathLamp',k*3.08,19,.6,.6],['pathLamp',k*3.08,29,.6,.6]);
  }
  // Hanging lights have open space underneath, including over the gallery.
  const lanterns=[];
  for(const k of [-1,1]){
    lanterns.push([k*2.42,3.04,gateZ+1.05,.94],[k*2.42,2.83,gateZ-.78,.71]);
    for(const z of [-1.9,4.97,7.87])lanterns.push([k*6.6,2.5,z,.72]);
    lanterns.push([k*2.99,2.53,-5.68,.76]);
  }
  for(const [x,z] of [[-4.8,-14.3],[4.1,-14.63],[-14.96,-1.84],[-16.3,5.29],[14.48,-.9],[12,5.71],[16.33,5.51]]){
    lanterns.push([x,2.76,z,.73,true]);
  }
  const heights={bed:2.94,books:3.3,bookcase:2.34,paint:2.24,cabinet:2.54,teaShelf:2.54,flowers:2.15,
    lamp:1.45,desk:1.55,window:1.65,reading:1.66,pathLamp:1.86,scope:2.1,table:1.72,
    settle:1.174,windowSeat:1.174,cat:1.24,tea:1.2,vinyl:1,low:1.11,chest:2.29,stool:.54,bench:.54,planter:.85};
  const pieces=list=>list.map(([id,x,z,w,d])=>({id,x,z,w,d,y:0,h:heights[id]}));
  const active=pieces(furniture),fixed=pieces(fittings),solids=active.concat(fixed,hardware);
  const stationary=active.filter(f=>f.id!=='cat'&&f.id!=='lamp');
  const stop=(label,x,z,yaw=0)=>({label,x,z,yaw,y:0});
  const stops={
    home:stop('大鱼之家',0,21),hall:stop('月沼庭院',0,7.9),hearth:stop('主书房',-5.3,-12.9,-.34),
    loft:stop('卧室',4.55,-14.07,-.22),library:stop('藏书斋',-16.9,5.05,1.96),
    work:stop('画案',-14.75,-1.42,.21),cafe:stop('临水茶室',14.45,1.76,.046),
    camp:stop('观星台',0,-22.1,.34),sunset:stop('落日露台',-30,28,Math.PI/2),
    dock:stop('小舟埠',dock.landX,dock.landZ,Math.PI/2),
    bike:stop(south.label,south.landX,south.landZ,Math.atan2(south.landX-south.x,south.landZ-south.parkZ))
  };
  const contains=(x,z)=>Math.abs(x)<=70&&Math.abs(z)<=70;
  const within=(b,x,z,pad=0)=>Math.abs(x-b.x)<b.w/2+pad&&Math.abs(z-b.z)<b.d/2+pad;
  function room(x,z){
    const b=buildings.find(b=>within(b,x,z));
    if(b?.id==='hearth'&&x>screen.x)return 'loft';
    if(b?.id==='library'&&z<0)return 'work';
    return b?.id;
  }
  const terrace=(x,z)=>within(decks[2],x,z);
  // The bundled walker's swinging tail reaches .841 m from its pivot. Allow
  // a full turn at rest; the gate rings project another .123 m from the leaf.
  const radius=.86,gateGap=radius+.13;
  const sweep=(x,z)=>z<gateZ&&Math.abs(x)<opening+gateGap&&Math.hypot(opening-Math.abs(x),z-gateZ)<opening+gateGap;
  function touches(b,x,z,pad){
    const dx=Math.max(0,Math.abs(x-b.x)-b.w/2),dz=Math.max(0,Math.abs(z-b.z)-b.d/2);
    return dx*dx+dz*dz<pad*pad;
  }
  function floor(x,z,from=0,open=true,obstacles=solids){
    if(from!==0)return null;
    for(const wall of walls){
      const dx=Math.abs(x-wall.x),dz=Math.abs(z-wall.z);
      const normal=wall.side?dx:dz;
      if(normal>radius+.28)continue;
      const u=wall.side?dz:dx;
      if(u<wall.w/2+radius+.19&&(!wall.door||u>opening-radius||wall.gate&&!open&&normal<gateGap))return null;
    }
    // Open leaves fold inward alongside the jambs.
    if(open&&Math.abs(Math.abs(x)-opening)<gateGap&&z>gateZ-opening-radius&&z<gateZ)return null;
    if(!open&&sweep(x,z))return null;
    for(const [u,v] of posts)if((x-u)**2+(z-v)**2<(radius+.26)**2)return null;
    for(const [u,v,r] of trees)if((x-u)**2+(z-v)**2<(.83*r+radius)**2)return null;
    for(let i=0;i<pools.length;i++){
      if(!within(pools[i],x,z,.5))continue;
      // The feet need support at a bare edge. Rails and bridge lamps need
      // the full turning circle; leave the landward ends of each deck open.
      const deck=decks[i];
      if(i===0 ? Math.abs(x-deck.x)>1.67-.135-radius :
         x<deck.x-deck.w/2+.5||Math.abs(z-deck.z)>deck.d/2-.19-radius)return null;
    }
    for(const f of obstacles)if(touches(f,x,z,radius+.04))return null;
    return 0;
  }
  // A room may have gained a seat since a history snapshot. Only displace
  // returns from previously open floor, never from a desk, wall or upstairs.
  function nearby(x,z,y,open){
    if(floor(x,z,y,open,stationary)!==y)return;
    const id=room(x,z);
    for(let r=.25;r<=2.5;r+=.25)for(let i=0;i<16;i++){
      const a=i*Math.PI/8,u=x+r*Math.cos(a),v=z+r*Math.sin(a);
      if(room(u,v)===id&&floor(u,v,y,open)===y)return {x:u,z:v};
    }
  }
  return {origin,gateZ,gateGap,opening,lintel,buildings,shelters,walls,posts,trees,pools,water,decks,paths,lanterns,
    furniture:active,fittings:fixed,stations,hardware,stops,contains,room,terrace,sweep,floor,nearby};
})();
