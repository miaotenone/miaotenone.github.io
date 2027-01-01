// Signed distance to a bank, in metres. Turn the earth down through grade
// at the field perimeter, so a neighbouring ground mesh can meet it cleanly.
function bankHeight(distance){return -.035-Math.min(2.8,Math.max(0,distance+.5)**2*2)}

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
  // Match the swept, asymmetric outline of the local scan approximation.
  const vertices=geometry.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i);
    const taper=T.MathUtils.smoothstep(y,2.6,4.1);
    vertices.setX(i,x*(1-taper*(x<0?.19:.45)));
  }
  geometry.computeBoundingBox();geometry.computeVertexNormals();
  const statue=new T.Mesh(geometry,granite);
  statue.name='青年毛泽东艺术雕塑';statue.rotation.y=plinth.yaw;
  statue.position.set(plinth.x,plinth.y,plinth.z);statue.scale.setScalar((32-plinth.y)/height);
  statue.castShadow=statue.receiveShadow=true;k.yard.add(statue);
  return statue;
}

function graniteCourses(T,k,{x,z,y,outline}){
  const shape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,-v)));
  const slab=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});
  slab.rotateX(-Math.PI/2);
  const courses=[[1,-.08,.28,0x847572],[.992,.28,.42,0xb49e8d],[.978,.42,y-.26,0x766967],
    [.987,y-.26,y-.09,0xb49a85],[.956,y-.09,y+.24,0x93847d]];
  const facing=k.stoneMat;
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
      const tablet=k.sign(cx+dx*.489+.09*Math.sin(angle),1.38,cz+dz*.489+.09*Math.cos(angle),9.6,1.78,angle,'橘 子 洲 头','#ddceb7','#8d241c');
      tablet.name='橘子洲头 · 题字';
    }
  }
}

async function orangeGrove(T,k,loadMonument){
  const {sin,cos}=Math,{span,pick,box,beam,puff,rock,tree,solid}=k;
  const plinth={x:0,z:0,y:2.6,yaw:.42,outline:[[-41.5,7],[-34,1],[-17,-10],[4,-19],[12,-20.5],[26,-20.5],
    [34,-18],[41.5,-11],[41.5,-7],[34,0],[17,10],[-7,20.5],[-27,20.5],[-36,17],[-41.5,11]]};
  graniteCourses(T,k,plinth);
  const statue=youthMonument(T,k,plinth);
  // Sweeping paved apron with a darker double border around the forecourt.
  const paving=k.finish('apron',`
    vec2 p=siteP.xz*vec2(.5,1.);
    p.x+=.5*mod(floor(p.y),2.);
    vec2 e=abs(fract(p+.5)-.5)/max(vec2(.002),fwidth(p));
    float joint=smoothstep(.1,.8,min(e.x,e.y));
    diffuseColor.rgb*=(.74+.22*texture2D(grain,(floor(p)+.5)/128.).g+.24*texture2D(grain,p*.077).b)*(.59+.41*joint);`);
  for(let i=-12;i<=12;i++){
    const z=i*4,w=2*Math.round(51*Math.sqrt(1-(z/51)**2));
    box(0,-.045,z,w,.16,4,0xc2b9aa,0,0,0,paving);
    for(const s of [-1,1]){
      box(s*(w/2-.22),.04,z,.44,.035,4,0x827b72);
      box(s*(w/2-1.03),.04,z,.16,.03,4,0x908576);
    }
  }
  box(15,-.047,55,12,.15,13,0xc2b9aa,0,0,0,paving);
  // Fruiting citrus along both sides of the approach; high trees frame the
  // stone from the back, well outside the Southern viewing cone.
  function citrus(x,z){
    const h=span(1.28,1.8);solid.push([x,z,.36]);
    beam([x,0,z],[x+.18,h,z],.26,0x54432c);
    for(let i=0;i<9;i++){
      const a=i*2.4,r=span(.56,1.38),u=x+cos(a)*r,v=z+sin(a)*r,y=h+span(.23,1.45);
      beam([x+.11,h*.6,z],[u,y,v],.1,0x675132);
      puff(u,y,v,1.81,1.76,1.91,pick([0x3c692f,0x446d22,0x63822f]));
      for(let j=0;j<10;j++){
        const b=j*2.4,p=u+.8*cos(b),q=v+.8*sin(b),t=y+span(-.52,.5);
        rock(p,t,q,.33,.09,.19,pick([0x497133,0x396935,0x799232]),-b,0,.44);
        if(j%3===0)rock(p,t-.12,q,.17,.17,.17,pick([0xff9d0d,0xe96911,0xfcb125]));
      }
    }
    for(let i=0;i<6;i++)puff(x+.84*cos(i),.26,z+.84*sin(i),1.17,span(.47,.9),1,0x63752e);
  }
  for(const s of [-1,1]){
    for(let j=0;j<=9;j++){
      const a=.1+j*.15;
      if(s===1&&Math.abs(54*cos(a)-15)<7)continue;
      citrus(s*54*cos(a),54*sin(a));
    }
    for(let j=0;j<19;j++){
      const a=j*.084,r=span(53,57),x=s*r*cos(a),z=-r*sin(a);
      tree(x,0,z,span(6.5,11.5));solid.push([x,z,.42]);
    }
    for(let j=0;j<=5;j++){
      const a=.28+j*.18,x=s*38*cos(a),z=39*sin(a);
      if(Math.abs(x-16)<8 || (s<0&&z<25))continue;
      // Low paired granite benches just inside the planted fringe.
      const yaw=-s*a;
      box(x,.43,z,.68,.13,3,0xb8a598,yaw);
      for(const end of [-1,1])box(x+end*sin(yaw),.21,z+end*cos(yaw),.6,.36,.48,0x937f70,yaw);
      for(const d of [-1,0,1])solid.push([x+d*sin(yaw),z+d*cos(yaw),.56]);
    }
  }
  // The low evergreen border follows the two shoulders. Pull it back on
  // either side of the tablet so the whole inscription is visible at eye level.
  for(let i=8;i<=13;i++){
    const [x,z]=plinth.outline[i],[a,b]=plinth.outline[i+1];
    const length=Math.hypot(a-x,b-z),yaw=Math.atan2(b-z,x-a);
    for(let j=.5;j<length;j++){
      if(i===10&&Math.abs(j-length/2)<7.3)continue;
      const u=x-j*cos(yaw)+sin(yaw),v=z+j*sin(yaw)+cos(yaw);
      const h=.98+.23*cos(.48*u)+span(-.16,.16);
      solid.push([u,v,.96]);
      box(u,.12,v,1.03,.23,1.95,0x817766,yaw);
      box(u+.96*sin(yaw),.23,v+.96*cos(yaw),.992,.36,.18,0xbeb4a3,yaw);
      puff(u,h*.54,v,2.2,h*1.34,2,pick([0x416c33,0x355328,0x567338]));
      for(let n=0;n<3;n++)puff(u+span(-.38,.38),h*.93,v+span(-.4,.4),1.26,.73,1.4,pick([0x527931,0x60873e,0x456832]));
    }
  }
  if(!loadMonument)return;
  let watching=false,upgrade;
  k.focus=(distance,inFrame)=>{
    // A 43 m shoulder can still be in front of the 430 m fog limit.
    watching=distance<480||inFrame;
    if(!watching&&upgrade)upgrade();
  };
  let model;
  try{model=await loadMonument()}catch{return}
  if(!model?.near)return;
  // A slow transfer must not replace a face in the middle of a photograph.
  // Commit the upgrade before first sight or when well behind the fog line.
  upgrade=()=>{
    statue.geometry.dispose();statue.material.dispose();
    statue.geometry=model.near.geometry;statue.material=model.near.material;
    upgrade=null;
  };
  if(!watching)upgrade();
}
