// Draw the coast, roads and sea crossings from the same survey used by the car.
function outerIsles(T){
  const {sin,cos,PI,min,max,abs,sqrt,hypot}=Math;
  const bounds={west:-171,east:171,north:-166,south:166};
  // Convex plan of the lowest granite course, clockwise on the north-up map.
  const plinth={x:114,z:-123,y:2.6,yaw:.42,outline:[[-41.5,7],[-34,1],[-17,-10],[4,-19],[12,-20.5],[26,-20.5],
    [34,-18],[41.5,-11],[41.5,-7],[34,0],[17,10],[-7,20.5],[-27,20.5],[-36,17],[-41.5,11]]};
  const islands=[
    {id:'cafe',x:-89,z:88,w:20,h:19,house:87,label:'渔村茶寮'},
    {id:'work',x:0,z:109,w:19,h:21,house:108,label:'潮汐画坊'},
    {id:'camp',x:89,z:88,w:20,h:19,house:87,label:'松林观星台'},
    {id:'former',x:-84,z:-4,w:20,h:18,house:-5,label:'故居'},
    {id:'orange',x:126,z:-88,w:25,h:16,house:-89,label:'橘子洲头',outdoor:true,headland:{x:114,z:-122,w:55,h:38},plinth},
    {id:'granary',x:-107,z:-88,w:36,h:23,house:-89,label:'丰收粮仓',north:true},
    {id:'sunrise',x:-43,z:-88,w:26,h:22,house:-89,label:'旭日金楼',north:true},
    {id:'opera',x:42,z:-88,w:26,h:22,house:-89,label:'红绸戏台',north:true},
    {id:'silk',x:76,z:-4,w:24,h:20,house:-5,label:'锦绣织坊',north:true},
    // Scenic isles are appended after the surveyed landmarks so their random
    // sequence and saved-world coordinates stay untouched.
    {id:'karst',x:-143,z:41,w:22,h:19,house:40,label:'桂林山水',outdoor:true,scenic:true},
    {id:'bamboo',x:143,z:42,w:21,h:20,house:41,label:'竹海',outdoor:true,scenic:true},
    {id:'wetland',x:-143,z:-42,w:22,h:18,house:-43,label:'湿地',outdoor:true,scenic:true}
  ];
  for(const o of islands){o.park=[o.x+1,o.house+8,1.57];o.lamp=[0,3.2,4]}
  // North-up brush centrelines. Narrow footbridges join the detached dots.
  const strokes=[ [[-129,-81],[136,-81]], [[19,-133],[-17,-81],[-79,3.4],[86,3.4]],
    [[0,-42],[2.8,53],[0,134],[-24,117]], [[-41,46],[-73,76],[-116,106]], [[41,46],[77,78],[113,111]] ];
  const spans=[[-44,49,-6,49],[10,49,44,49],[-22,3.4,-34,3.4],[2.8,17,2.8,28],[28,4,40,4],
    [-12,-81,15,-81],[64,-81,105,-81],[-62,-20,-37,-54],[-55,3.4,-40,3.4],[2.8,70,2.8,94]];
  const west=[[1,2.79],[7,1.68],[12,1.09],[18,1.04],[21,1.4],[24,4],[29,4],[41,4],[54,3.4],[77,3.4],[83,4],[87,7],[86,11],[82,13],[75,12],[63,6],[54,3.4],[41,4],[30,4],[24,4],[19,1.1],[12,1.1],[7,1.7],[2,4],[-3,5.51],[-6,5.04],[-9,3.46],[-12,3.3],[-17,4.6],[-22,3.4],[-40,3.4],[-55,3.4]];
  const branch=[[-60,2],[-64,-2],[-66,-8],[-62,-20],[-37,-54],[-22,-75],[-21,-79]];
  const northLoop=[...west,...branch,[-26,-81],[-42,-81],[-76,-81],[-106,-81],[-112,-80],[-115,-76],[-113,-73],[-107,-72],[-90,-77],[-78,-81],[-42,-81],[-12,-81],[15,-81],[43,-81],[64,-81],[105,-81],[127,-81]];
  const loop=[...west.slice(0,24),[3,8],[2.8,15],[2.8,28],[2.8,42],[1,47],[-4,49],[-44,49],[-55,59],[-71,79],[-77,90],[-82,95],[-89,95]];
  const routes=[northLoop,[[2.8,49],[44,49],[71,79],[77,90],[82,95],[89,95]],[[2.8,49],[2.8,94],[8,99],[9,110],[6,116],[0,116]],
    [[130,-81],[130,-85],[122,-105]],...strokes];
  function line(x,z,u,v){
    const dx=u-x,dz=v-z,n=dx*dx+dz*dz;
    return (a,b)=>{const t=max(0,min(1,((a-x)*dx+(b-z)*dz)/n)),l=a-x-dx*t,r=b-z-dz*t;return l*l+r*r};
  }
  const bridges=spans.map(s=>line(...s)),roads=loop.slice(1).map(([x,z],i)=>line(...loop[i],x,z));
  const railOffset=2.68;
  // A finite capsule on each side leaves the bridge mouths open. The same
  // segments keep the dismount search and the physics step off the railings.
  const rails=[],link=islandCoast.westBridge;
  const approach=[link.railStart,link.z,link.railEnd,link.z,link.railOffset];
  for(const [x,z,u,v,offset=railOffset] of [...spans,approach]){
    const dx=u-x,dz=v-z,n=dx*dx+dz*dz;
    for(const s of [-1,1]){
      const d=s*offset/sqrt(n);
      rails.push({x:x+d*dz,z:z-d*dx,dx,dz,n});
    }
  }
  // A long vehicle is a capsule along its heading: a half-width radius swept
  // between the two axles. The old centre circle let bumpers and corners
  // cross the pedestal and diagonal vans pass through bridge rails.
  function footprint(shape){
    const r=shape.halfWidth,reach=max(0,shape.halfLength-r);
    return {r,ax:sin(shape.yaw)*reach,az:cos(shape.yaw)*reach};
  }
  function closest(ax,az,bx,bz,cx,cz,dx,dz){
    const cross=(x,z,u,v)=>x*v-z*u;
    const e1x=bx-ax,e1z=bz-az,e2x=dx-cx,e2z=dz-cz;
    if(cross(e1x,e1z,e2x,e2z)!==0){
      const rx=cx-ax,rz=cz-az,t=cross(rx,rz,e2x,e2z)/cross(e1x,e1z,e2x,e2z),u=cross(rx,rz,e1x,e1z)/cross(e1x,e1z,e2x,e2z);
      if(t>=0&&t<=1&&u>=0&&u<=1)return {px:ax+e1x*t,pz:az+e1z*t,qx:ax+e1x*t,qz:az+e1z*t,d2:0};
    }
    const point=(px,pz,x,z,u,v)=>{
      const ex=u-x,ez=v-z,n=ex*ex+ez*ez;
      const t=n?min(1,max(0,((px-x)*ex+(pz-z)*ez)/n)):0;
      const qx=x+ex*t,qz=z+ez*t;
      return {px,pz,qx,qz,d2:(px-qx)**2+(pz-qz)**2};
    };
    let best=point(ax,az,cx,cz,dx,dz);
    for(const c of [point(bx,bz,cx,cz,dx,dz),point(cx,cz,ax,az,bx,bz),point(dx,dz,ax,az,bx,bz)])
      if(c.d2<best.d2)best=c;
    return best;
  }
  function railing(x,z,r,repel,shape,body){
    if(shape){
      const {r:hr,ax,az}=footprint(shape),total=hr+r;
      let ox=0,oz=0,hit=false;
      for(let pass=0;pass<4;pass++){
        let ox2=0,oz2=0,pushed=false;
        const bx=x+ox,bz=z+oz;
        for(const a of rails){
          const u=a.x+a.dx,v=a.z+a.dz;
          const p=closest(bx-ax,bz-az,bx+ax,bz+az,a.x,a.z,u,v);
          if(p.d2>=total*total)continue;
          const d=sqrt(p.d2);
          let nx=p.px-p.qx,nz=p.pz-p.qz;
          if(d<1e-6){
            // Intersecting/crossing lines: separate along the rail normal
            // toward the vehicle centre.
            const len=sqrt(a.n);
            nx=a.dz/len;nz=-a.dx/len;
            if(nx*(bx-p.qx)+nz*(bz-p.qz)<0){nx=-nx;nz=-nz}
          }else{nx/=d;nz/=d}
          const push=total-d+1e-4;
          ox2+=nx*push;oz2+=nz*push;pushed=true;
        }
        if(!pushed)break;
        ox+=ox2;oz+=oz2;hit=true;
      }
      if(hit&&body){body.x=x+ox;body.z=z+oz}
      return hit;
    }
    for(const a of rails){
      const t=min(1,max(0,((x-a.x)*a.dx+(z-a.z)*a.dz)/a.n));
      const u=a.x+t*a.dx,v=a.z+t*a.dz;
      if((u-x)**2+(v-z)**2>=r*r)continue;
      if(!repel)return true;
      repel(u,v,r);
    }
    return false;
  }
  // Use the same padded edges for motion, parking, dismounts and saved poses.
  const edges=plinth.outline.map(([x,z],i,points)=>{
    const [u,v]=points[(i+1)%points.length],length=hypot(u-x,v-z);
    return {x:plinth.x+x,z:plinth.z+z,nx:(v-z)/length,nz:(x-u)/length};
  });
  function atStone(x,z,r,body,shape){
    if(shape){
      const {r:hr,ax,az}=footprint(shape);
      if(abs(x-plinth.x)>41.5+hr+abs(ax)||abs(z-plinth.z)>20.5+hr+abs(az))return false;
      let ox=0,oz=0,hit=false;
      for(let pass=0;pass<8;pass++){
        const bx=x+ox,bz=z+oz;
        let nx=0,nz=0,deepest=0;
        for(let i=0;i<9;i++){
          const t=i/4-1,cx=bx+ax*t,cz=bz+az*t;
          let edge,depth=Infinity;
          for(const e of edges){
            const overlap=hr-(cx-e.x)*e.nx-(cz-e.z)*e.nz;
            if(overlap<=0){depth=0;break}
            if(overlap<depth){edge=e;depth=overlap}
          }
          if(edge&&depth>deepest){deepest=depth;nx=edge.nx;nz=edge.nz}
        }
        if(deepest<=0)break;
        ox+=nx*deepest;oz+=nz*deepest;hit=true;
      }
      if(hit&&body){body.x=x+ox;body.z=z+oz}
      return hit;
    }
    if(abs(x-plinth.x)>41.5+r||abs(z-plinth.z)>20.5+r)return false;
    let edge,depth=Infinity;
    for(const e of edges){
      const overlap=r-(x-e.x)*e.nx-(z-e.z)*e.nz;
      if(overlap<=0)return false;
      if(overlap<depth){edge=e;depth=overlap}
    }
    if(body){body.x+=edge.nx*depth;body.z+=edge.nz*depth}
    return true;
  }
  roads.push(line(2.8,14,2.8,66));
  for(const path of routes)for(let i=1;i<path.length;i++)roads.push(line(...path[i-1],...path[i]));
  function distance(lines,x,z){let d=1e6;for(const l of lines)d=min(d,l(x,z));return sqrt(d)}
  const deck=(x,z)=>distance(bridges,x,z),road=(x,z)=>distance(roads,x,z);
  // Join the two shores before applying the same ripple as the water shader.
  // Widening the original landing instead would close the channel under the bridge.
  const rim=(o,x,z)=>hypot((x-o.x)/o.w,(z-o.z)/o.h);
  function coast(o,x,z,original=false){
    let r=rim(o,x,z);
    if(o.headland&&!original)r=min(r,rim(o.headland,x,z));
    return (r-1)*17+.58*sin(x*.56+z*.23)+.44*cos(z*.69-x*.14);
  }
  const ink=strokes.flatMap((s,i)=>s.slice(1).map((p,j)=>[line(...s[j],...p),[13,12,11,12,12][i]]));
  const cuts=spans.map(([x,z,u,v])=>{
    const n=hypot(u-x,v-z),a=(u-x)/n,b=(v-z)/n;
    const width=z===3.4?3.6:16;
    return (X,Z)=>min(n/2-1.6-abs((X-x)*a+(Z-z)*b-n/2),width-abs((X-x)*b-(Z-z)*a));
  });
  function bank(x,z){
    let d=999;
    for(const [dist,r] of ink)d=min(d,sqrt(dist(x,z))-r);
    if(d>2)return d;
    d=max(d+sin(x*.36+z*.28)*.65+.53*cos(z*.58-x*.1),min(7-abs(x-12),22-abs(z)));
    for(const cut of cuts)d=max(d,cut(x,z));
    return d;
  }
  const land=(x,z,original=false)=>islands.some(o=>coast(o,x,z,original)<-1.07)||bank(x,z)<-.85;
  const meadowHeight=d=>-min(2.5,max(0,d+.69)**2*3.2);
  function groundHeight(x,z){
    let height=bankHeight(bank(x,z));
    for(const o of islands)height=max(height,meadowHeight(coast(o,x,z)));
    return height;
  }
  const region=(x,z)=>islands.find(o=>coast(o,x,z)<0)?.id;
  const buildings={};
  function build(k){
    const {yard,box,ball,rock,pole,beam,xyz,tree,puff,moss,lime,coral,apricot,lantern,festoon,stick,span,pick,solid,canvas,grassPos,grassCol,grassTip,sign,flagstones,grid,sail,blade,decorate,preserve,stoneMat}=k;
    const wood=0x825033,brass=0xd6ab62,cream=0xf0e8d4,ink=0x26393a,sea=0x1c4542;
    const models=villageModels(T),halls=dawnHalls(T);
    // Only the nearest shop needs an extra light. Warm sign paint stays visible from the next island.
    const welcome=new T.PointLight(0xff994e,0,9,1.72);yard.add(welcome);
    function walkway([x,z,u,v],i){
      const n=hypot(x-u,z-v),a=Math.atan2(u-x,v-z),dx=cos(a),dz=-sin(a),N=Math.round(n/.48);
      const at=(s,t,y)=>xyz(x+(u-x)*t+s*dx,y,z+(v-z)*t+s*dz);
      const lacquer=i>=5,hues=lacquer?[0xbeb3a0,0xada595,0xcabfa9,0xb5ad9f]:i===3?[0xb1b4a7,0xa0a99f,0xc0beaa]:[0x896348,0x966f51,0x926849,0x785640];
      const mid=at(0,.5,0),tint=lacquer?0xab2417:0x694534;
      const masonry=[0x959d93,0xafae9d,0x869491,0x9ba69e,0xb7b5a6];
      const inlay=[0x287265,0xac2616,0xe3a337,0x39776f,0x206056][i-5];
      k.river.block(mid.x,lacquer?-.109:-.24,mid.z,5.6,lacquer?.27:.53,n,lacquer?0x5c615d:0x36251f,a);
      for(let j=0;j<N;j++){
        const row=(j+.5)/N,p=at(0,row,0),width=span(5.43,5.6),c=pick(hues);
        if(lacquer||i===3){
          // Stagger transverse joints. The paired bronze strips and the pale
          // outside kerbs keep the width of the driving lane readable at dusk.
          const count=j%2?4:5,step=4.28/count;
          for(let k=0;k<count;k++){
            const b=at((k+.5-count*.5)*step,row,0);
            box(b.x,-.084,b.z,step-.011,.226,n/N-.011,k===1?c:hues[Math.floor(grid(j,k+i)*hues.length)],a,0,0,stoneMat);
          }
          for(const s of [-1,1]){
            const b=at(s*2.47,row,0);
            box(b.x,-.084,b.z,.62,.226,n/N-.01,masonry[(j+i)%5],a,0,0,stoneMat);
          }
        }else{
          box(p.x,-.084,p.z,width,.226,n/N-.017,c,a);
          for(const s of [-1,1]){const b=at(s*2.27,row,.033);pole(b.x,b.y,b.z,.081,.022,.081,ink)}
        }
      }
      for(const s of [-1,1]){
        const side=s*railOffset,M=Math.round(n/2.46);
        const rail=at(side,.5,0);
        for(const y of [.26,.82])k.river.block(rail.x,y,rail.z,.16,.17,n,tint,a);
        if(lacquer||i===3){
          const band=at(s*2.155,.5,0);box(band.x,.016,band.z,.058,.03,n,brass,a);
        }
        if(lacquer){
          // A stone parapet plinth and a bronze bed joint. Their faces stay
          // inside the surveyed rail envelope, so the walker still collides
          // with the same line as before.
          box(rail.x,-.085,rail.z,.46,.191,n,0x858f88,a,0,0,stoneMat);
          box(rail.x,-.139,rail.z,.472,.033,n,0xd5c19a,a);
          box(rail.x,-.286,rail.z,.42,.222,n,0xa1a393,a,0,0,stoneMat);
        }else beam(at(side,0,-.27),at(side,1,-.27),.38,wood,'box');
        for(let j=0;j<=M;j++){
          const p=at(side,j/M,0);
          if(lacquer){
            // Cutwater footing, plinth, red pier below the deck and the open
            // baluster above it. Stone shafts carry a wet joint at the tide.
            k.river.block(p.x,-.62,p.z,.64,.6,.6,0x4d5b57,a);
            box(p.x,-.75,p.z,.7,.47,.7,a===0?0x77817a:0x6f7b74,a,0,0,stoneMat);
            box(p.x,-.75,p.z,.62,.47,.62,[0x616d68,0x737e76,0x596560,0x6a756e][(i+j)%4],a+PI*.25,0,0,stoneMat);
            box(p.x,-.44,p.z,.755,.148,.756,0xb3b3a0,a,0,0,stoneMat);
            box(p.x,-.178,p.z,.472,.379,.472,0xa22c1b,a);
            box(p.x,-.39,p.z,.49,.062,.49,0x80431f,a);
          }else k.river.block(p.x,.12,p.z,.4,2,.4,tint,a);
          if(j%4===0||j===M)k.river.block(p.x,1.51,p.z,.41,.65,.41,0xe73516,a,true);
          pole(p.x,lacquer?.55:-.36,p.z,.37,lacquer?1.07:2.95,.37,lacquer?0xa02617:i===2?sea:wood);pole(p.x,1.05,p.z,.44,.15,.44,brass);
          if(j%4===0||j===M)lantern(p.x,1.1,p.z,.82);
          if(j===M)continue;
          // Open 欄杆 with a pierced lozenge between two balusters. The whole
          // span uses the island's instanced timber and stays outside the lane.
          const rail=lacquer?0xc23220:i===3?0x898f83:i===2?sea:wood;
          const edge=(f,h)=>at(side,(j+f)/M,h);
          if(lacquer){
            // A carved 宝相花 boss on each bay's outer face, framed by bronze
            // leaves. This is the element that makes the sweep read as a
            // lacquered Chinese bridge rather than a generic railing.
            const boss=at(side+s*.21,.5,-.3);
            box(boss.x,boss.y,boss.z,.054,.2,.2,inlay,a,PI*.25);
            box(boss.x,boss.y,boss.z,.063,.135,.135,brass,a,PI*.25);
            box(boss.x,boss.y,boss.z,.07,.064,.064,0xa92a15,a);
            for(const t of [-1,1]){
              const h=at(side+s*.21,.5+t*.3,0);
              box(h.x,-.3,h.z,.06,.37,.038,brass,a);
              box(h.x,-.303,h.z,.055,.05,.31,0xda9c53,a);
            }
          }
          for(const h of [.24,.82])beam(edge(0,h),edge(1,h),h>.5?.128:.088,rail,'box');
          beam(edge(0,.909),edge(1,.909),.052,i===3?cream:brass,'box');
          for(const t of [-1,1]){
            beam(edge(.5+t*.23,.24),edge(.5+t*.23,.82),.075,rail,'box');
            for(const h of [.24,.82])beam(edge(.5,h),edge(.5+t*.152,.53),.058,rail,'box');
          }
          if(j%4)ball(p.x,1.212,p.z,.246,.274,.246,i===3?cream:sea);
          if(i===2||i===4){
            const h=t=>4.9-.91*sin(PI*t/M);
            pole(p.x,h(j)/2,p.z,.139,h(j),.139,sea);
            festoon(at(side,j/M,h(j)).toArray(),at(side,(j+1)/M,h(j+1)).toArray(),.32);
            if(j===M-1){const q=at(side,1,0);pole(q.x,2.45,q.z,.139,4.9,.139,sea)}
          }
        }
      }
    }
    spans.slice(0,5).forEach((span,i)=>k.sector(()=>walkway(span,i)));
    // 松: a leaning trunk with flat, layered needle crowns. The old tiered cones
    // read as a Nordic fir; this keeps the same footprint but draws the umbrella
    // silhouettes of a Chinese mountain pine.
    const needles=[[0x1c3a30,0x274d3e,0x345f4d,0x46745c,0x5c8a6e],
      [0x203b34,0x2c5146,0x396557,0x4b7965,0x628f78],
      [0x243c3d,0x335950,0x447067,0x578476,0x6d9a8a]];
    function crown(x,y,z,w,cols){
      const off=span(0,PI*2);
      for(let i=0;i<7;i++){
        const a=i*2.4+off,d=i?w*span(.36,.56):0;
        ball(x+cos(a)*d,y+(i?span(-.055,.06):.12)*w,z+sin(a)*d*.8,
          w*span(.86,1.2),w*span(.32,.42),w*span(.9,1.2),cols[i<2?3:i<5?2:1],a);
      }
    }
    function pine(x,z,s){
      const cols=pick(needles),lean=sin(x*1.7+z)*.15,side=sin(x+z)>0?1:-1;
      let base=xyz(x,-.07,z);
      for(let i=0;i<3;i++){
        const y=[.42,.64,.84][i],joint=xyz(x+lean*y*s+side*s*.045*i,s*y,z+.055*i);
        beam(base,joint,s*(.082-i*.017),0x46392d,'twig');
        base=joint;
        const a=2.3+i*2.5+x,d=s*(i===2?.13:.25),tip=joint.clone().add(xyz(d*cos(a),s*.055,d*sin(a)));
        beam(joint,tip,s*.032,0x46392d);
        crown(tip.x,tip.y,tip.z,s*span(.15,.215),cols);
      }
      crown(x+lean*s,s*.9,z,s*span(.17,.23),cols);
      solid.push([x,z,s*.095]);
    }
    function meadow(o){
      const {house,id,headland}=o;
      // One sheet and paving mask for the entire site, including its landing.
      const {x,z}=headland||o,w=max(headland?.w||0,abs(x-o.x)+o.w),h=max(headland?.h||0,abs(z-o.z)+o.h);
      const side=2*max(w,h)+8,scale=1024/side;
      // Two adjacent lotus ponds sit west of the front approach.
      const ponds=id==='former'?[[x-5.5,house+6.65],[x-10.6,house+6.65]]:null;
      const formerShadows=[];
      const inPond=(u,v,pad=1)=>!!ponds&&ponds.some(([px,pz])=>((u-px)/(2.25*pad))**2+((v-pz)/(1.15*pad))**2<1);
      const g=canvas(1024);g.setTransform(scale,0,0,scale,512-x*scale,512-z*scale);
      const turf=({granary:['#ab9142','#d4af4a','#77893e'],sunrise:['#65834d','#839e58','#486c45'],opera:['#6d8449','#a1ab5d','#5a763d'],silk:['#53836a','#84a664','#356951'],
        karst:['#6b8c70','#94aa7c','#4f6f58'],bamboo:['#52795a','#7d9b66','#3f624d'],wetland:['#6a8a72','#8fa578','#557263']})[id]||
        (id==='camp'?['#53795c','#879f69','#356b53']:id==='work'?['#788d59','#96a56b','#63815b']:['#648958','#8ca963','#9bad76']);
      function wash(a,b,r,c){
        const grad=g.createRadialGradient(a,b,0,a,b,r);grad.addColorStop(0,c);grad.addColorStop(1,'transparent');g.fillStyle=grad;g.fillRect(a-r,b-r,2*r,2*r);
      }
      g.fillStyle=turf[0];g.fillRect(x-side/2,z-side/2,side,side);
      for(let i=0;i<230;i++)wash(span(x-w,x+w),span(z-h,z+h),span(2,6),pick(turf)+'b0');
      // One continuous stone lane from the landing to each doorstep. The
      // offscreen brush only paints within the survey, including inside bends.
      const lane=new Path2D(),slabs=canvas(1024);
      for(const [a,b] of loop)lane.lineTo(a,b);lane.moveTo(2.8,14);lane.lineTo(2.8,66);
      for(const path of routes){lane.moveTo(...path[0]);for(const [a,b] of path.slice(1))lane.lineTo(a,b)}
      slabs.setTransform(g.getTransform());g.lineJoin=g.lineCap=slabs.lineJoin=slabs.lineCap='round';
      for(const [r,c] of [[6.15,'#9a999044'],[5.54,'#69756588'],[5.14,'#90947d']]){g.strokeStyle=c;g.lineWidth=r;g.stroke(lane)}
      slabs.strokeStyle=slabs.fillStyle='#70796e';slabs.lineWidth=4.94;slabs.stroke(lane);
      if(headland){slabs.beginPath();slabs.ellipse(x,z,46,28,0,0,PI*2);slabs.fill()}
      else{slabs.fillRect(x-5.2,house-3.35,10.4,7.31);slabs.fillRect(x-3.06,house+3.7,6.12,3.25)}
      if(o.north){slabs.fillRect(x-7.8,house+2.9,15.6,6);slabs.beginPath();slabs.arc(x,house+8,5.94,0,PI*2);slabs.fill()}
      const rgba=slabs.getImageData(0,0,1024,1024).data,mask=new Uint8Array(1024*1024);
      for(let i=0;i<mask.length;i++)mask[i]=rgba[4*i+3];
      slabs.globalCompositeOperation='source-atop';
      // The shader lays individual blocks. Only tint, shade and worn edges
      // belong on the large ground map so joints don't cross the inlay.
      slabs.fillStyle=({camp:'#96a39d',sunrise:'#bbb8ab',silk:'#9eada5',opera:'#b6a99b',granary:'#bfaf92',karst:'#aeb0a4',bamboo:'#a2ada2',wetland:'#9ea99d'})[id]||'#aaafa3';
      slabs.fillRect(x-side/2,z-side/2,side,side);
      g.save();g.resetTransform();g.drawImage(slabs.canvas,0,0);g.restore();
      if(o.north)northernCourt(T,k,o,g,road,coast);
      function shadow(u,v,w,d,opacity){
        if(o.outdoor)return;
        g.save();g.translate(x+u,house+v);g.scale(w,d);wash(0,0,1,'#1b2926'+opacity);g.restore();
      }
      shadow(0,0,8.4,5.1,'ba');shadow(0,.81,6.1,1.94,'aa');
      const contacts={cafe:[[-3.4,2.48,1,.68],[-2,1.48,2.8,.74],[1.17,1.65,1.78,.91],[3,2.23,1.86,1.48]],
        work:[[-2.71,2.48,1.69,.91],[-.81,2.24,1.65,.85],[1.91,1.65,1.73,.98]],
        camp:[[-1.53,-.7,4.55,4.14],[3.2,-1.33,2.23,2.09],[-1.33,2.55,2.89,1.68],[1.72,1.89,1.71,1.58],[3.89,2.32,1.44,1.17]]};
      for(const [u,v,w,d] of contacts[id]||[[-4,3,1.6,.9],[4,3,1.6,.9],[0,3,4.9,.95]])shadow(u,v,w,d,'ee');
      for(const s of [-1,1]){shadow(s*5.86,3.59,1.16,.87,'bd');shadow(s*4.14,1.5,1,.74,'cd')}
      for(let i=0;i<9200;i++){
        const a=span(x-w,x+w),b=span(z-h,z+h);g.fillStyle=pick(['#e6e3d440','#2c3a351c','#b6ab8a28']);g.fillRect(a,b,span(.033,.115),span(.014,.055));
      }
      for(const shore of headland?[o,headland]:[o])for(let j=0;j<235;j++){
        const a=j*PI*2/235,dx=cos(a)*shore.w,dz=sin(a)*shore.h;
        const f=1-coast(shore,shore.x+dx,shore.z+dz)/17,u=shore.x+dx*f,v=shore.z+dz*f;
        if(headland&&abs(coast(o,u,v))>.59)continue;
        if(deck(u,v)<3.55||road(u,v)<3.4||bank(u,v)<0)continue;
        const s=span(1.1,2.23),height=span(1.77,2.43),lean=.15*sin(a*21);
        rock(u,-1.02,v,s,height,s,pick([0x46555c,0x52646a,0x5a6a6d,0x445259]),a,lean,-lean,stoneMat);
        if(j%3===0){
          const b=a+.42*grid(j,97),q=grid(j,67),r=.79+.68*q;
          rock(u+r*cos(a),-.82,v+r*sin(a),s*(.43+.46*q),span(.41,1.44),s*.65,0x465960,b,lean,.21-q*.46);
          if(q>.48)rock(u+1.51*cos(a),-.94,v+1.51*sin(a),.74,.42+.23*q,.81,0x546663,b+.47);
        }
      }
      for(let j=0;j<127;j++){
        const u=span(x-w,x+w),v=span(z-h,z+h),s=span(2.6,4.6),b=road(u,v);
        if(o.outdoor||b<4.85||coast(o,u,v)>-1.4||abs(u-x)<7.1&&abs(v-house)<5.3||
          solid.some(([a,b])=>(a-u)**2+(b-v)**2<9)||formerShadows.some(([a,b])=>(a-u)**2+(b-v)**2<9))continue;
        if(o.north&&(abs(u-x)<10&&v>house-5||v>house+6&&abs(u-x)<16||id==='granary'&&v<house+5&&abs(u-x)<21))continue;
        // Keep the berth clear: the camera sits on the park spot at every stop.
        if(hypot(u-o.park[0],v-o.park[1])<5.4)continue;
        if(id==='work'&&v>z+8&&abs(u-x-4)<5.5){wash(u,v,1.75,'#9f793e80');continue}
        // Keep the ponds and explicit bamboo/pine backdrop clear while
        // reserving the same stream draws so later islands do not shift.
        if(id==='former'&&(inPond(u,v,1.24)||v<house-4.6&&abs(u-x)<10.5||abs(u-x-1)<5.2&&v>house-1&&v<house+20)){
          const woody=j%4===0||v<house-5&&j%3===0;
          // A skipped tree still occupied the original survey stream's solid
          // list, so later candidates near it are rejected the same way.
          if(woody)formerShadows.push([u,v,s*.16]);
          decorate(()=>{},woody?9895:1651);
          continue;
        }
        if(id==='camp'&&j%4!==0)pine(u,v,s*1.05);
        else if(j%4===0||v<house-5&&j%3===0)tree(u,v,s,pick(id==='work'?[coral,apricot]:[moss,lime,apricot]));
        else puff(u,.38,v,span(.34,.78),pick([lime,moss,coral]));
        wash(u,v,s*.51,'#1c2a2ad0');wash(u,v,1.19,'#233734a0');
      }
      // Fine sedges at the water, cropped grass where it meets the paving.
      const colors=(id==='camp'?[0x688364,0x9aa465,0x4b765e]:[0x84a362,0xb4a45f,0x628859]).map(c=>new T.Color(c));
      for(let j=0;j<(o.north?16200:23700);j++){
        const u=span(x-w,x+w),v=span(z-h,z+h);
        if(coast(o,u,v)>-.58||!o.outdoor&&abs(u-x)<5.46&&abs(v-house)<3.89||road(u,v)<span(2.32,3.06))continue;
        const c=colors[sin(u)+cos(v)>1?1:sin(v-u)>.2?0:2],r=span(.14,.5);
        const paved=mask[Math.floor(512+(v-z)*scale)*1024+Math.floor(512+(u-x)*scale)]>0||inPond(u,v,1.12);
        const len=r*min(1,.38+max(0,road(u,v)-2.5)*.7);
        for(let m=0;!paved&&m<3;m++){
          const a=j+m*2.4,b=.02+.014*sin(j*3.7+m),dx=sin(a),dz=cos(a),h=len*(.88+.27*sin(a*3));
          const px=u+.064*dz,pz=v-.064*dx;
          grassPos.push(px-dx*b,-.021,pz-dz*b,px+dx*b,-.021,pz+dz*b,px+dz*h*.44,h,pz-dx*h*.48);
          grassCol.push(c.r*.34,c.g*.32,c.b*.47,c.r*.47,c.g*.42,c.b*.52,c.r,c.g,c.b);grassTip.push(0,0,h*2);
        }
        if(j%67===0){
          const husk=pick([0xc6a86b,0xd6c79e,0xb19457]);
          for(let k=0;k<4;k++){
            const a=u+span(-.26,.26),b=v+span(-.23,.23),h=len+.15+.065*sin(j+k*1.75);
            if(!paved&&k<2){
              const tip=xyz(a+.086,h,b+.05);
              beam(xyz(a,0,b),tip,.014,0x888947);
              ball(tip.x+.019,h+.053,tip.z,.046,.185,.044,husk,k,0,-.264);
            }
          }
        }
      }
      const geom=new T.PlaneGeometry(side,side,165,165);geom.rotateX(-PI/2);geom.translate(x,0,z);
      const pos=geom.attributes.position;
      for(let j=0;j<pos.count;j++){
        const d=coast(o,pos.getX(j),pos.getZ(j));pos.setY(j,meadowHeight(d));
      }
      geom.computeVertexNormals();const floor=new T.Mesh(geom,flagstones(g,mask,o));floor.receiveShadow=true;yard.add(floor);
      if(o.outdoor){
        if(o.scenic){
          const group=buildings[id]=scenicGarden(T,k,o);
          group.position.set(x,0,house);yard.add(group);return;
        }
        orangeGrove(T,k,o);return;
      }
      const group=buildings[id]=id==='former'?formerHouse(T):o.north?halls[id]:models[id];group.position.set(x,0,house);yard.add(group);
      if(id==='former')formerGrounds(T,k,o,group);
      if(o.north||id==='former')return;
      for(const s of [-1,1]){
        const start=stick(x+s*5.95,house+3.45,4.12),end=stick(x+s*8.2,house-3.65,4.76);
        festoon(start,end,.87);lantern(x+5.62*s,0,house+3.88,.85);
      }
      const q=x-6.14;box(q,1.2,house+3.67,.14,2.4,.14,wood);box(q,1.95,house+3.68,2.36,.68,.16,wood);
      box(q,2.341,house+3.67,2.61,.111,.36,ink);box(q,2.415,house+3.67,2.45,.061,.24,sea);
      sign(q,1.95,house+3.78,2.29,.61,0,({cafe:'龙井 · 碧螺春',work:'笔 墨 纸 砚',camp:'松 林 营 地'})[o.id],'#1c4542','#f0d9a0',.49);
      // Low planting beside the posts leaves the path, the car berth and the
      // previously surveyed collision circles clear.
      for(const s of [-1,1])for(let j=0;j<13;j++){
        const u=x+s*(5.26+.53*sin(j*4)),v=house+2.79-.294*j,h=.44+.21*cos(j*1.8);
        ball(u,h*.46,v,.84,h*.91,.74,j%2?0x335f46:0x647d48,j);
        decorate(()=>{
          for(let k=0;k<32;k++){
            const a=k*2.4+j,r=.36*Math.sqrt(k/32),dx=r*cos(a),dz=r*sin(a),y=h*(.89-.94*r);
            blade(xyz(u+dx*.61,y*.6,v+dz*.61),xyz(u+dx*1.53,y+.15*sin(k)+.13,v+dz*1.53),.105,k%3?0x416949:0x7e955a);
          }
        });
      }
    }
    // Reserve the original grove's random sequence so the next islands' trees
    // and their collision circles remain at saved-world coordinates.
    for(const o of islands)if(!o.north&&!o.scenic)k.sector(()=>o.headland?decorate(()=>meadow(o),316682):meadow(o));
    for(let i=5;i<spans.length;i++)k.sector(()=>walkway(spans[i],i));
    for(const o of islands)if(o.north)k.sector(()=>meadow(o));
    // Scenic planting uses isolated fixed streams so the shared survey stream
    // and every older island keep their exact saved-world placement.
    const scenic=islands.filter(o=>o.scenic);
    scenic.forEach((o,i)=>k.sector(()=>preserve(()=>{
      for(let j=0;j<i*5003;j++)span(0,1);
      meadow(o);
    })));
    paintBanks(T,k,{bank,coast,islands,road,deck,strokes});
    // Shallow junks in the strait, with the same battens as the boats at home.
    for(const [x,z,a] of [[-16,29,.37],[-22,40,-.83],[-10,36,-.52],[21,27,.83],[56,12,1.3],[-72,27,.23],
      [39,-41,1.23],[22,-40,.57],[-23,-79,1.87],[-68,-19,.76],[102,-27,1.18]]){
      if(!land(x,z)&&deck(x,z)>5)sail(x,z,.76+.082*cos(x),a-PI/2,x%3?0xad442b:0xd8b573);
    }
    function update(t,n,x,z){
      k.farmUpdate?.(t,n,x,z);k.kiteUpdate?.(t,n,x,z);models.update(t,n);halls.update(t,n);
      let best=1e6;
      for(const o of islands){
        const d=hypot(o.x-x,o.house-z);if(d>=best)continue;
        best=d;const [dx,dy,dz]=o.lamp;
        welcome.position.set(o.x+dx,dy,o.house+dz);
        welcome.intensity=o.id==='camp'?(13+9*n)*(1+.08*sin(10*t)+.05*sin(17*t)):(.07+n)*26;
      }
    }
    update.fly=t=>k.fly?.(t);return update;
  }
  // The survey is serializable; the live facade meshes belong to the scene.
  return Object.defineProperty({strokes,bank,islands,loop,northLoop,routes,spans,bounds,road,deck,land,groundHeight,region,railing,atStone,build},'buildings',{value:buildings});
}
