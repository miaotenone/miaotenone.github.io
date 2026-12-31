// The shoreline samples the same signed distance as the walker and swimmer.
function bankHeight(distance){return -.035-Math.min(2.8,Math.max(0,distance+.5)**2*2)}
function paintBanks(T,k,{bank,coast,islands,road,deck,strokes}){
  const {yard,sector,box,beam,xyz,rock,solid,grid,span,pick,river}=k;
  const {abs,min,max,sin,cos}=Math;
  const size=1536,g=k.canvas(size),img=g.createImageData(size,size),mask=new Uint8Array(size*size);
  // Distance is evaluated on a grid shared at tile edges. Only occupied tiles
  // contribute triangles. Reuse the courtyard mineral shader for all lanes.
  const n=640,d=new Float32Array((n+1)**2),r=new Float32Array(d.length);
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=i/2-160,z=j/2-160,a=j*(n+1)+i;
    d[a]=bank(x,z);if(d[a]>2)continue;
    r[a]=road(x,z);
    if(abs(d[a])<.44&&grid(i,j)<.36&&deck(x,z)>3.6&&!(abs(x)<32&&abs(z)<21)&&!islands.some(o=>coast(o,x,z)<1)){
      rock(x,-.91,z,span(.9,1.9),span(1.45,2.14),span(.8,1.9),pick([0x536060,0x687370,0x72746b]),span(0,6));
    }
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const a=j*size+i,u=i*n/size,v=j*n/size,b=(v|0)*(n+1)+(u|0);
    if(d[b]>2)continue;
    const x=u%1,z=v%1,w=(1-z)*(r[b]*(1-x)+r[b+1]*x)+z*(r[b+n+1]*(1-x)+r[b+n+2]*x);
    const lane=w<2.56,t=grid(i,j)*15+sin(u*.24+cos(v*.15))*6+cos(v*.19)*6;
    mask[a]=lane?255:0;
    img.data.set(lane?[156+t,156+t,141+t,255]:[96+t,124+t,67+t,255],a*4);
  }
  g.putImageData(img,0,0);const mat=k.flagstones(g,mask);
  sector(()=>{
    for(let j=0;j<n;j+=64)for(let i=0;i<n;i+=64){
      const pos=[],uv=[],indices=[];
      for(let b=0;b<=64;b++)for(let a=0;a<=64;a++){
        const h=(j+b)*(n+1)+i+a,q=pos.length/3;
        pos.push((i+a)/2-160,bankHeight(d[h]),(j+b)/2-160);
        uv.push((i+a)/n,1-(j+b)/n);
        if(a*b&&min(d[h],d[h-1],d[h-n-1],d[h-n-2])<1.4)indices.push(q-66,q-1,q,q,q-65,q-66);
      }
      if(!indices.length)continue;
      const geo=new T.BufferGeometry();geo.setIndex(indices);
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
      const tile=new T.Mesh(geo,mat);tile.receiveShadow=true;yard.add(tile);
    }
  });
  // An open gallery at each end of the lane; horsehead firewalls rise above
  // the tile rows. The bays are open to the footpath on both sides.
  function gallery(x,z,h,side){
    const stone=0x68706d,ink=0x263339,white=0xeee7d4,oak=0x733928;
    const part=(u,y,v,w,H,D,c,angle=0)=>box(x+u,y,z+side*v,w,H,D,c,0,angle*side,0,c===oak||c===0xb28a57?undefined:k.gallery);
    part(0,-.68,0,6.23,1.4,3.96,stone);
    for(let j=-2;j<=2;j++)solid.push([x+j*1.09,z-1.67*side,.28]);
    for(const s of [-1,1]){
      for(const v of [-1.65,1.65]){
        part(s*2.85,h/2,v,.23,h,.23,oak);part(s*2.85,.21,v,.4,.42,.4,stone);
        solid.push([x+s*2.85,z+side*v,.2]);
      }
      for(let i=0;i<3;i++){
        const y=h+.37+i*.39,w=4.6-i*1.44;
        part(s*2.96,y-.23,0,.26,.52,w,white);part(s*2.96,y+.05,0,.44,.14,w+.22,ink);
      }
      part(0,h+.48,s*1.21,6.48,.16,2.69,ink,s*.37);
      // Round covers over the pan joints, with exposed ceramic ends.
      for(let i=-19;i<=19;i++){
        const u=x+i*.166,finish=grid(i+19,x*10+s)>.52?0x465659:0x344549;
        beam(xyz(u,h+1.064,z-side*s*.05),xyz(u,h+.065,z+side*s*2.55),.093,finish,'pole',k.gallery);
      }
      for(let j=1;j<=9;j++)part(0,h+1.047-j*.098,s*j*.252,6.46,.031,.045,0x546061,s*.37);
      part(0,h-.19,s*1.65,6.15,.3,.22,oak);part(0,h-.47,s*1.65,6.15,.074,.24,0xb28a57);
      for(let i=-16;i<=16;i++)part(i*.17,h-.35,s*1.65,.04,.27,.11,oak);
    }
    part(0,h+.99,0,6.52,.22,.3,ink);
    for(let i=-2;i<=2;i++){
      part(i*1.09,.33,-1.67,1.08,.68,.1,white);
      for(let t=-3;t<=3;t++)part(i*1.09+t*.15,h/2+.18,-1.67,.04,h-.9,.075,oak);
    }
    k.lantern(x+2.5,h-1.42,z+side*1.98,.84);
    river.block(x,h/2,z,6,h,4,white);river.block(x,h+.2,z,6.45,.6,4.9,ink);
    river.block(x+2.5,h-1.42,z+side*1.98,.58,.76,.58,0xff4721,0,true);
  }
  sector(()=>{
    for(const [x,z,h] of [[-16,-3.4,4.4],[-22.7,-4.3,5.2],[-5,-16.3,5.5],[2,-17,4.3],[-4,-23,6.3]])gallery(x,z,h,1);
    for(const [x,z,h,s] of [[-31,-4,3.6,1],[-38,-5,4.6,1],[-45,-4,3.9,1],[-52,-5,5,1],[-38,10,3.5,-1],[-46,10,4.31,-1],[-53,10,3.72,-1]])gallery(x,z,h,s);
    for(const [x,z,s] of [[-28,10,3.8],[-34,9,4.9],[-50,-9,4.7],[-56,9,4.1],[-26,-7,5.6]])k.willow(x,z,s);
  });
  for(const [i,stroke] of strokes.entries())sector(()=>{
    for(let j=1;j<stroke.length;j++){
      const [x,z]=stroke[j-1],[u,v]=stroke[j],len=Math.hypot(x-u,z-v);
      for(let a=1;a<len;a+=1.38){
        const w=span(5,11)*(grid(a|0,j*7+i)>.52?1:-1),X=x+((u-x)*a+(v-z)*w)/len,Z=z+((v-z)*a-(u-x)*w)/len;
        if(abs(X)<60&&abs(Z)<23||road(X,Z)<4.9||bank(X,Z)>-1.2||islands.some(o=>coast(o,X,Z)<2))continue;
        if(a%9<1.38){(i%2?k.blackPine:k.willow)(X,Z,span(3.4,5.7));solid.push([X,Z,.28])}
        else k.puff(X,.25,Z,span(.32,.91),k.moss);
        for(let b=0;b<25;b++){
          const p=X+span(-1.24,1.24),q=Z+span(-1.24,1.24);
          k.blade(xyz(p,-.06,q),xyz(p+.12,span(.18,.51),q+.05),.066,pick([0x889554,0x697d36,0xa3a960]));
        }
      }
    }
  });
}

// A static riverside monument. Local +Z is the face; the locks sweep back
// into the granite hillside. Bake the carved surfaces into one indexed mesh.
function youthMonument(T,k,plinth){
  // Use the same footprint while the detailed model loads or is offline.
  const {sin,cos,PI,abs,exp,pow}=Math,points=[],colors=[],indices=[];
  const stone=new T.Color(0xb8b4ac),V=T.Vector3;
  function surface(n,m,point){
    const base=points.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const [x,y,z,t]=point(i/n,j/m);
      const grain=1+.034*sin(x*83+y*51)*sin(z*79-y*31)+.018*cos(y*17+z*8);
      points.push(x,y,z);colors.push(stone.r*t*grain,stone.g*t*grain,stone.b*t*grain);
      if(i&&j){const a=base+j*(n+1)+i;indices.push(a-n-2,a-n-1,a,a-n-2,a,a-1)}
    }
  }
  // Horizontal chisel sections: elevation, half width, front, rear.
  function loft(rows,n,tone,carve){
    surface(n,rows.length-1,(u,v)=>{
      const [y,w,f,b]=rows[Math.round(v*(rows.length-1))],a=u*PI*2,c=cos(a),s=sin(a);
      let x=w*Math.sign(s)*pow(abs(s),.84),z=(f+b+(f-b)*Math.sign(c)*pow(abs(c),.84))/2;
      return carve&&c>0?carve(x,y,z,c):[x,y,z,tone];
    });
  }
  loft([[.04,8.8,2.35,-2.8],[.56,8.6,2.32,-2.7],[1.13,8.3,2.18,-2.6],[1.75,7.2,1.78,-2.5],[2.3,4.1,1.18,-2.2],[2.95,1.54,.87,-2],[4,1.25,.7,-1.6]],32,.68);
  const profile=[[2.38,.12,1.68,1.35],[2.48,.66,1.96,.35],[2.72,1.04,2.03,-.5],[3.08,1.38,1.97,-1.12],[3.55,1.61,1.96,-1.54],[4.18,1.79,1.91,-1.87],[4.65,1.82,1.8,-1.95],[5.14,1.77,1.94,-1.99],[5.85,1.74,1.86,-1.88],[6.34,1.57,1.59,-1.69],[6.87,1.04,.91,-1.1],[7.12,.02,0,-.02]];
  const rows=[];
  for(let j=1;j<profile.length;j++){
    const a=profile[j-1],b=profile[j],steps=Math.ceil((b[0]-a[0])*22);
    for(let i=0;i<steps;i++)rows.push(a.map((q,h)=>q+(b[h]-q)*i/steps));
  }
  rows.push(profile.at(-1));
  loft(rows,144,1,(x,y,z,c)=>{
    const X=abs(x),g=(a,b,w,h)=>exp(-(((X-a)/w)**2+((y-b)/h)**2));
    const eye=4.61+.085*(X-.74),brow=4.97+.10*sin((X-.42)*3.8),mouth=3.26+.038*cos(X*6)+.05*X;
    const socket=g(.75,eye,.58,.29),lid=g(.76,eye,.39,.082),nostril=g(.26,3.79,.11,.054),line=g(0,mouth,.63,.035);
    z+=c*(.22*g(.98,4.13,.61,.43)-.27*socket+.22*g(.76,brow,.61,.16)+.11*g(.75,eye,.46,.13)
      +.46*g(0,4.32,.24,.67)+.49*g(0,3.96,.32,.205)+.28*g(.32,3.87,.16,.14)-.1*nostril
      +.1*g(.12,3.56,.09,.19)+.145*g(0,mouth+.075,.65,.085)+.165*g(0,mouth-.105,.53,.10)-.082*line
      -.095*g(0,3.02,.49,.076)+.15*g(0,2.77,.53,.23)-.085*g(.76,3.42,.13,.26));
    return [x,y,z,1.06-.24*socket-.87*lid-.61*g(.76,brow-.055,.55,.075)-.84*nostril-.79*line-.19*g(0,3.73,.35,.067)-.37*g(.35,2.91,.057,.056)];
  });
  // Tapered ridges follow the tangents of the swept hair and folded collar.
  function ridge(path,r,tone){
    const curve=new T.CatmullRomCurve3(path.map(p=>new V(...p))),n=20,axes=curve.computeFrenetFrames(n,false);
    surface(10,n,(u,v)=>{
      const i=Math.round(v*n),a=2*PI*u,w=r*(.06+.94*pow(sin(PI*v),.48)),p=curve.getPointAt(v);
      p.addScaledVector(axes.normals[i],cos(a)*w).addScaledVector(axes.binormals[i],sin(a)*w);
      return [p.x,p.y,p.z,tone*(.96+.065*cos(3*a))];
    });
  }
  for(const s of [-1,1]){
    ridge([[s*1.59,3.72,.06],[s*1.92,4.14,.18],[s*1.94,4.55,.1],[s*1.62,4.76,0]],.21,.89);
    ridge([[s*.22,.49,2.18],[s*1.48,1.68,1.65],[s*2.24,2.17,.45],[s*1.74,3.03,-1.6]],.51,.82);
    for(let i=0;i<7;i++){
      const h=i*.31+.08*sin(i*3.6);
      ridge([[s*1.55,4.35+h*.86,.85],[s*(1.67+.06*i),4.55+h,.13],[s*(1.86+.09*i),4.09+h,-1.42],[s*(2.34+.07*i),3.25+h*.88,-2.55],[s*(3.55-.11*i),1.1+h*.92,-4.46],[s*(3.8-.21*i),.1,-5.14]],.38+.026*i,.64+.025*i);
    }
    for(let i=0;i<7;i++){
      const q=i/6;
      ridge([[-.37,6.13+.27*q,1.62-.8*q],[s*.68,6.45+.55*q,1.53-1.04*q],[s*1.6,6.12+.59*q,.99-1.4*q],[s*1.96,5.75+.62*q,-.75-1.32*q],[s*2.12,4.67+.53*q,-2.7],[s*1.58,2.14,-4.1]],.32+.24*q,.77+.035*i);
    }
  }
  loft([[.1,3.12,.1,-4.25],[2.4,2.35,-.1,-4.25],[4.6,1.94,-.36,-3.17],[6.4,1.75,.25,-2.3],[7.12,1.09,.59,-1.49],[7.36,.07,.05,-.64]],28,.71);
  // Keep the trailing locks inside the detailed model's rear collision line.
  for(let i=2;i<points.length;i+=3)if(points[i]<-1.9)points[i]=-1.9+(points[i]+1.9)*.24;
  const geometry=new T.BufferGeometry();geometry.setIndex(indices);
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  const granite=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  granite.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 cutStone;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncutStone=position;');
    shader.fragmentShader='varying vec3 cutStone;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 block=vec2((cutStone.x-.58*cutStone.z)*1.04,cutStone.y*1.47);
      block.x+=.46*mod(floor(block.y),2.);
      vec2 edge=abs(fract(block+.5)-.5)/max(fwidth(block),vec2(.001));
      float fleck=fract(dot(fract(floor(cutStone*92.)*.1031),vec3(31.73,17.17,29.03)));
      diffuseColor.rgb*=.92+.16*fleck-.18*(1.-smoothstep(.0,.72,min(edge.x,edge.y)));`);
  };
  // Both meshes share one transform. The GLB extends below its local ground;
  // use its above-ground height rather than stretching the carved face to fit.
  const height=8.0494;
  geometry.computeBoundingBox();
  const ratio=height/geometry.boundingBox.max.y;
  geometry.scale(ratio,ratio,ratio);
  const statue=new T.Mesh(geometry,granite);
  statue.name='青年毛泽东艺术雕塑';statue.rotation.y=plinth.yaw;
  statue.position.set(plinth.x,plinth.y,plinth.z);statue.scale.setScalar((32-plinth.y)/height);
  statue.castShadow=statue.receiveShadow=true;k.yard.add(statue);
  if(k.monument)k.monument.mesh=statue;
}

function graniteCourses(T,k,{x,z,y,outline}){
  const shape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,-v)));
  const slab=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});
  slab.rotateX(-Math.PI/2);
  const courses=[[1,-.08,.28,0x847572],[.992,.28,.42,0xb49e8d],[.978,.42,y-.26,0x766967],
    [.987,y-.26,y-.09,0xb49a85],[.956,y-.09,y+.24,0x93847d]];
  // Let the follow lens clear the courses and facing together, without
  // cutting holes in distant outcrops that use the same rock texture.
  const facing=k.stoneMat.clone();
  facing.onBeforeCompile=k.stoneMat.onBeforeCompile;facing.userData.cutaway=true;
  const base=new T.InstancedMesh(slab,facing,courses.length);
  base.name='橘子洲头 · 基座';base.receiveShadow=base.castShadow=true;
  courses.forEach(([scale,bottom,top,color],i)=>{
    base.setMatrixAt(i,new T.Matrix4().makeScale(scale,top-bottom,scale).setPosition(x,bottom,z));
    base.setColorAt(i,new T.Color(color));
  });
  k.yard.add(base);
  // Stagger the joints around the shoulder of the stone. The tablet sits on
  // the south-east face, clear of the path and the space below the carving.
  for(const [i,[u,v]] of outline.entries()){
    const [a,b]=outline[(i+1)%outline.length],dx=a-u,dz=b-v;
    // Clockwise plan: point the front (+Z) of each panel out of the base.
    const length=Math.hypot(dx,dz),angle=Math.atan2(dz,-dx);
    const cx=x+.978*u,cz=z+.978*v;
    for(let row=0;row<2;row++){
      const n=Math.ceil(length/3.6)+row,width=.978*length/n;
      for(let j=0;j<n;j++){
        const t=.978*(j+.5)/n;
        k.box(cx+dx*t,.9+row*.96,cz+dz*t,width-.024,.94,.12,[0xa89285,0x9e8e86,0xb49e90][(i+j+row)%3],angle,0,0,facing);
      }
    }
    if(v===10&&b===20.5){
      const tablet=k.sign(cx+dx*.489+.09*Math.sin(angle),1.38,cz+dz*.489+.09*Math.cos(angle),9.6,1.78,angle,'橘 子 洲 头','#ddceb7','#8d241c',.25);
      tablet.name='橘子洲头 · 题字';
    }
  }
}

function orangeGrove(T,k,{plinth}){
  const {ball,beam,xyz,span,pick,solid}=k;
  const {sin,cos}=Math;
  // Transplant trees that obscured the approach onto the new bank, clear of old parking spots.
  for(const [x,z] of [[112,-93],[112,-89],[99,-96],[116,-95],[138,-104],[142,-104],[134,-98],[141,-94],[143,-79],[136,-77],[123,-76],[110,-86],[103,-96]]){
    const h=span(1.4,2);solid.push([x,z,.29]);
    beam(xyz(x,0,z),xyz(x+.18,h,z),.24,0x54432c);
    for(let i=0;i<8;i++){
      const a=i*2.4,u=x+cos(a)*1.26,v=z+sin(a)*1.26,y=h+span(.26,1.32);
      beam(xyz(x+.11,h*.63,z),xyz(u,y,v),.11,0x675132);
      k.puff(u,y,v,.89,k.moss);
      for(let j=0;j<14;j++){
        const b=j*2.4,p=u+.81*cos(b),q=v+.81*sin(b),t=y+span(-.51,.5);
        k.blade(xyz(p,t,q),xyz(p+.36*cos(b),t+.15,q+.36*sin(b)),.16,pick([0x537634,0x346138,0x799232]));
        if(j%3===0)ball(p,t-.12,q,.19,.17,.19,pick([0xff9d0d,0xe96911,0xfcb125]));
      }
    }
  }
  // Keep the two transplanted trunks and their contacts on the new shore.
  for(const [x,z,moved] of [[98,-92,true],[137,-94],[151,-117,true],[116,-89]]){
    k.willow(x,z,5.1);
    if(moved)solid.push([x,z,.37]);
  }
  graniteCourses(T,k,plinth);
  youthMonument(T,k,plinth);
  for(const [x,z,a] of [[162,-82,.4],[167,-103,-.4],[176,-89,.28],[155,-69,.3]])k.sail(x,z,.96,a,0xae3921);
  // Painted swallow kite, two trailing silk ribbons and the taut line.
  const g=k.canvas(512);g.translate(256,256);
  for(const side of [-1,1]){
    g.save();g.scale(side,1);
    const p=new Path2D('M0 -160Q41 -159 37 -96Q106 -168 246 -206Q207 -32 65 22L176 210L0 112Z');
    g.fillStyle='#9b2417';g.fill(p);g.strokeStyle='#ffc85c';g.lineWidth=9;g.stroke(p);
    for(let i=0;i<6;i++){g.beginPath();g.moveTo(24,-32);g.quadraticCurveTo(138,-38-i*12,210-i*13,-163+i*8);g.stroke()}
    g.fillStyle='#fff4c9';g.beginPath();g.arc(15,-127,10,0,7);g.fill();g.restore();
  }
  const tex=new T.CanvasTexture(g.canvas);tex.colorSpace=T.SRGBColorSpace;
  const kite=new T.Mesh(new T.PlaneGeometry(2.9,2.9),new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide,depthWrite:false}));
  kite.name='燕子纸鸢';kite.rotation.order='YXZ';kite.rotation.y=-1.37;
  const cord=new T.Line(new T.BufferGeometry().setFromPoints([xyz(130,1,-85),xyz(130,1,-85)]),new T.LineBasicMaterial({color:0xffefbd,transparent:true,opacity:.65}));
  const rig=new T.Group();rig.add(kite,cord);k.yard.add(rig);cord.frustumCulled=false;
  const tails=[-1,1].map(s=>{const m=new T.Mesh(new T.PlaneGeometry(.085,3,1,20),new T.MeshBasicMaterial({side:T.DoubleSide,color:s<0?0xbf2515:0xfabe3c}));m.position.set(s*.81,-2.45,0);kite.add(m);return m.geometry.attributes.position});
  let start=-100;k.fly=t=>{start=t};
  k.kiteUpdate=t=>{
    const life=t-start;kite.visible=cord.visible=life<24;if(!kite.visible)return;
    const u=(1-Math.exp(-life*.54))*Math.min(1,(24-life)/4);kite.position.set(130+22*u,1+6.75*u+sin(2*t)*u*.7,-85+5*u+sin(t)*2*u);
    kite.rotation.z=sin(t*2.2)*.33;kite.rotation.x=cos(t)*.23;
    for(const p of tails){for(let j=0;j<p.count;j++)p.setZ(j,sin(j*.26+t*6)*j*.012);p.needsUpdate=true}
    const a=cord.geometry.attributes.position;a.setXYZ(1,...kite.position.toArray());a.needsUpdate=true;
  };
}
