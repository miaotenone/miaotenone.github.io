// A shared woven sunrise motif appears on the road standards and in stone inlay.
function riverStandards(T,{yard,canvas,box,pole,ball,beam,xyz,shine,time}){
  const {PI,sin,cos}=Math,red=0xab2717,gold=0xd9a644,black=0x243337;
  const g=canvas(384,768);
  const silk=g.createLinearGradient(0,0,384,0);
  for(const [i,c] of [[0,'#98110b'],[.19,'#dc200f'],[.58,'#e3341b'],[.91,'#bb190f'],[1,'#881208']])silk.addColorStop(i,c);
  g.fillStyle=silk;g.fillRect(0,0,384,768);
  for(let i=0;i<768;i+=3){g.fillStyle='#eab14a14';g.fillRect(0,i,384,1)}
  g.strokeStyle=g.fillStyle='#ffd77e';g.lineWidth=5;g.strokeRect(12,12,360,744);
  g.lineWidth=2;g.strokeRect(22,22,340,724);
  for(const x of [36,348])for(const y of [39,729]){
    g.save();g.translate(x,y);g.scale(x>192?-1:1,y>384?-1:1);g.lineWidth=5;
    g.stroke(new Path2D('M0 86V0H86V25H61V12H22V46H36V33H48V59H14V86Z'));g.restore();
  }
  g.save();g.translate(192,325);sunOnWaves(g);
  for(let j=0;j<3;j++)for(let i=-3;i<=3;i++){
    g.beginPath();g.arc(i*43+(j%2)*19,266+j*22,18,PI,PI*2);g.stroke();
  }
  g.restore();
  const map=new T.CanvasTexture(g.canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const silkMat=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.54,metalness:.08,emissiveMap:map,emissive:0x95684a,emissiveIntensity:.5});
  silkMat.userData.cutaway=true;
  silkMat.onBeforeCompile=s=>{
    s.uniforms.clothTime=time;
    s.vertexShader=`uniform float clothTime;\n`+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float drop=1.-uv.y,phase=clothTime*2.25+modelMatrix[3].x+5.*uv.y;
      transformed.x+=drop*(.11+.10*sin(phase));
      transformed.z+=drop*(.1*sin(phase+uv.x*4.)+.16*cos(phase*.65))+.027*cos(uv.x*19.);
      transformed.y+=drop*.044*cos(uv.x*12.+phase);`);
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      diffuseColor.rgb*=.92+.13*sin(vMapUv.x*19.+vMapUv.y*2.);`);
  };
  const cloth=new T.PlaneGeometry(1.06,2.12,16,23);cloth.translate(0,-1.06,0);
  return (x,z,h=4.95,side=1,angle=0)=>{
    const p=(u,y,v=0)=>xyz(x+u*cos(angle)+v*sin(angle),y,z-u*sin(angle)+v*cos(angle));
    for(const [y,w,d,c] of [[.12,.82,.24,0x767871],[.34,.61,.27,0xaaa799],[.5,.68,.09,0xe2cfac],[.69,.44,.32,black]])pole(x,y,z,w,d,w,c);
    pole(x,h/2,z,.156,h,.156,red);
    for(const y of [.87,.97,h-.67,h-.2,h-.06])pole(x,y,z,.203,.065,.203,gold);
    ball(x,h+.12,z,.29,.35,.29,gold);pole(x,h+.32,z,.063,.31,.063,gold);
    beam(p(-.19*side,h-.19),p(1.42*side,h-.19),.088,black,'pole');
    beam(p(.01,h-.67),p(.51*side,h-.21),.051,gold);
    const tip=p(1.46*side,h-.19);ball(tip.x,tip.y,tip.z,.165,.165,.165,gold,0,0,0,shine);
    const sheet=new T.Mesh(cloth,silkMat);sheet.rotation.y=angle;sheet.position.copy(p(.78*side,h-.23,.055));sheet.receiveShadow=true;yard.add(sheet);
  };
}

// Woodcut used for both the court standards and the red mainsails.
function sunOnWaves(g){
  for(let i=0;i<19;i++){
    const a=-Math.PI/2+i*Math.PI/18;g.save();g.rotate(a);g.beginPath();g.moveTo(-5,-70);g.lineTo(0,-(i%2?110:139));g.lineTo(5,-70);g.fill();g.restore();
  }
  g.beginPath();g.arc(0,0,58,Math.PI,2*Math.PI);g.fill();
  g.lineWidth=8;g.lineCap='round';
  for(let i=0;i<4;i++){
    g.beginPath();g.moveTo(-139,16+22*i);
    for(let j=0;j<6;j++)g.quadraticCurveTo(-116+j*46,16+22*i+(j%2?-13:13),-93+j*46,16+22*i);
    g.stroke();
  }
  g.lineWidth=4;g.beginPath();g.arc(0,0,150,-.88,Math.PI+.88);g.stroke();
}

// The carved floor has its own texel density. Keeping it independent of the
// island canvas lets the radial stone joints meet without rectangular grout.
function courtSeal(T,canvas,id){
  const g=canvas(768),turn=Math.PI*2;
  const [clay,ink,light]=({sunrise:['#bb2e15','#692114','#f8c666'],opera:['#a3261e','#581d22','#f5af4f'],
    granary:['#bc7930','#733b19','#f1c877'],silk:['#25695c','#114044','#e4ae56']})[id];
  const circle=(r,color,width)=>{g.beginPath();g.arc(0,0,r,0,turn);g.strokeStyle=color;g.lineWidth=width;g.stroke()};
  g.translate(384,384);g.fillStyle='#534335';g.fillRect(-384,-384,768,768);
  circle(326,ink,82);circle(223,clay,164);
  for(let j=0;j<32;j++){
    g.save();g.rotate(j*turn/32);
    const blade=new Path2D('M-14 146 Q1 176 -27 297 L27 297 Q-1 176 14 146 Z');
    g.fillStyle=j%2?light:clay;g.fill(blade);g.strokeStyle='#562b1a';g.lineWidth=1.6;g.stroke(blade);
    g.strokeStyle=j%2?'#fff0b2':'#dc8242';g.lineWidth=2;
    g.stroke(new Path2D('M0 195 L-12 283 L12 283 Z'));
    // Interlocking 回纹 cut from the brass edge, one joint per sector.
    g.strokeStyle=light;g.lineWidth=5;g.stroke(new Path2D('M-34 319 H15 V344 H-11 V333 H4 M-34 357 H30 V319 H34'));
    g.fillStyle='#221f1b';g.fillRect(-1,366,2,16);g.restore();
  }
  circle(73,ink,146);
  for(const r of [376,366,309,301,145,136]){circle(r+2,'#472917',6);circle(r,light,4)}
  g.scale(.78,.78);g.fillStyle=g.strokeStyle='#ffda83';sunOnWaves(g);
  const map=new T.CanvasTexture(g.canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return map;
}

function northernCourt(T,k,o,g,road,coast){
  const {x,house,id}=o,{box,ball,pole,beam,xyz,lantern,standard,solid,willow,ginkgo,blackPine,bamboo}=k;
  const {sin,cos,PI,abs}=Math,ink=0x203532,gold=0xd5a046,red=0xb2301d;
  const sun=id==='sunrise',harvest=id==='granary',theatre=id==='opera';
  function shadow(a,b,w,h){
    g.save();g.translate(a,b);g.scale(w,h);const grad=g.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,'#172b23c9');grad.addColorStop(1,'#18292400');g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
  }
  for(const s of [-1,1]){
    const a=x+s*7.11,b=house+3.36;
    standard(a,b,sun?6.61:5.13,s,-s*.16);solid.push([a,b,.42]);shadow(a,b,1.28,.97);
    const u=x+s*(harvest?7.35:9.8),v=house-3.65;
    if(harvest)blackPine(u,v,5.8,-s*.84);
    else if(sun||theatre)ginkgo(u,v,sun?8.6:6.4);
    else willow(u,v,6.81);
    solid.push([u,v,.69]);shadow(u,v,4.43,3.75);
    const tx=x+s*7,tz=house-7.42;
    bamboo(tx,tz,6.18);solid.push([tx,tz,.51]);shadow(tx,tz,3.21,2.54);
    // A pair of incense-coloured stone lanterns on the upper court.
    for(let j=0;j<3;j++){
      const px=x+s*(6.06+j*2.09),pz=house+12.42+.35*j;
      if(road(px,pz)<3.66)continue;
      pole(px,.12,pz,.67,.24,.67,ink);pole(px,.36,pz,.39,.43,.39,0x887e69);pole(px,.59,pz,.54,.1,.54,gold);
      lantern(px,.63,pz,.93);solid.push([px,pz,.29]);shadow(px,pz,.97,.66);
    }
    if(sun){
      for(let j=0;j<9;j++){
        const u=x+s*(8.84+j*1.56),v=house+1.37;
        if(road(u,v)<3.2)continue;
        pole(u,.58,v,.36,1.16,.36,0xd1c8ab);pole(u,1.13,v,.42,.145,.42,0x807f72);ball(u,1.32,v,.32,.33,.32,gold);
        solid.push([u,v,.23]);shadow(u,v,.93,.62);
        if(j<8&&road(u+1.56*s,v)>3.2){
          for(const y of [.3,.96])box(u+.78*s,y,v,1.56,.15,.21,0xd6cfba);
          for(const t of [.38,.78,1.18])pole(u+t*s,.64,v,.148,.66,.148,0xa59c81);
          if(j%3===0)standard(u,v-.46,4.96,s);
        }
      }
    }
    if(theatre){
      // Two arcs of suspended silk lanterns fan away from the stage.
      const end=x+s*15.55;
      pole(end,2.36,b,.147,4.72,.147,red);solid.push([end,b,.18]);shadow(end,b,.84,.57);
      let prev=xyz(a,4.72,b);
      for(let j=1;j<=11;j++){
        const t=j/11,y=4.72-1.35*sin(t*PI),u=a+(end-a)*t,cur=xyz(u,y,b);
        beam(prev,cur,.024,ink);prev=cur;if(j===11)break;
        pole(u,y-.11,b,.046,.22,.046,gold);ball(u,y-.45,b,.54,.61,.54,0xd42310);
        for(const h of [.17,.74])pole(u,y-h,b,.27,.068,.27,gold);
        pole(u,y-.89,b,.048,.275,.048,red);
      }
    }
  }
  if(harvest)riceTerraces(T,k,o);
}

function riceTerraces(T,k,o){
  const {yard,solid,grid,grassPos,grassCol,grassTip}=k,{sin,cos,PI,min,max,abs}=Math;
  const workers=[],soil={p:[],c:[]},water={p:[],c:[]},colors=new Map();
  function color(hex){
    if(!colors.has(hex))colors.set(hex,new T.Color(hex));
    return colors.get(hex);
  }
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  function quad(batch,a,b,c,d,y,h,hex){
    const col=color(hex);
    for(const [v,height] of [[a,y],[b,y],[c,h],[a,y],[c,h],[d,h]]){
      batch.p.push(v[0],height,v[1]);batch.c.push(col.r,col.g,col.b);
    }
  }
  // A Hani hillside section: ten narrow mirror paddies climb ~7.6 m behind the
  // granary and four low paddies step down toward the water. Retaining faces
  // are waist-to-chest height earth banks, not tall dark slabs.
  const northStarts=[9,9.3,9.6,9.85,10.1,10.35,10.6,10.85,11.1,11.35,11.6];
  const northEnds=[26,29,30,30.2,30,29.8,29,26.7,24.3,21.8,19];
  const northWidths=[1.4,1.5,1.6,1.65,1.65,1.6,1.55,1.45,1.35,1.25];
  const northHeights=[.62,1.42,2.26,3.12,3.96,4.78,5.58,6.34,7.02,7.64];
  // The south paddies follow the dry pockets between the north-loop detour
  // and the shore. Their ends taper with the coast, and the east arm shears
  // inward as it descends toward the water.
  const southStarts={'-1':[12,11.8,11,10,8.6],'1':[25.7,21.4,16.6,11.3,6.3]};
  const southEnds={'-1':[25.4,23.9,21.6,15.4,14.1],'1':[26.5,24.4,21.6,19,13.7]};
  const southWidths=[1.5,1.55,1.55,1.5];
  const southHeights=[.48,.94,1.38,1.78];
  function blade(x,y,z,u,h,v,w,c,bend=0,tip=1){
    const {r,g,b}=color(c);
    grassPos.push(x-w,y,z-w*.42,x+w,y,z+w*.42,u,h,v);
    grassCol.push(r*.57,g*.56,b*.44,r*.85,g*.82,b*.69,r*1.19,r*1.17,b*1.08);
    grassTip.push(bend,bend,tip);
  }
  for(const s of [-1,1])for(const south of [false,true]){
    const widths=south?southWidths:northWidths,heights=south?southHeights:northHeights,
      starts=south?southStarts[s]:northStarts,endsArr=south?southEnds[s]:northEnds;
    const depth=[0];for(let i=0;i<widths.length;i++)depth.push(depth[i]+widths[i]);
    const baseZ=south?o.house+13.2:o.house+3.3,dirZ=south?1:-1;
    function contour(i,t){
      const start=starts[i],u=start+(endsArr[i]-start)*t;
      const wave=(south?.35:1.12)*(.66*sin(.37*u+s*.9+i*.24)+.34*cos(.62*u-i*.17+s*.5));
      return [o.x+s*u,baseZ+dirZ*depth[i]+wave];
    }
    function bank(a,b,y,base,i){
      const strip=(lo,hi,c)=>quad(soil,a,b,b,a,lo,hi,c);
      strip(base,y-.18,i%3?0x6d5741:0x77624b);
      strip(y-.18,y-.05,0x836e49);
      strip(y-.05,y+.055,i%2?0x5b6a3e:0x65763f);
      strip(y+.055,y+.11,0x8b964b);
      for(let j=0;j<9;j++){
        const [x,z]=mix(a,b,j/9),q=grid(i,j);
        blade(x,y+.08,z,x+.14*q-.07,y+.13+.19*q,z+.11,.035,q>.48?0x859138:0x596729);
      }
    }
    for(let i=0;i<widths.length;i++){
      const y=heights[i],prev=i?heights[i-1]:-.04,green=south||i===1||i===4||i===7;
      const point=(t,f)=>mix(contour(i,t),contour(i+1,t),f);
      const length=abs(endsArr[i]-starts[i]),segments=max(1,Math.ceil(length/.52));
      const job=south?(i===0?'plant':i===2?'cut':null)
        :i===0?'cut':i===2?'hoe':i===4?'cut':i===6?'plant':i===8?'hoe':null;
      let farmer;
      if(job){
        const ft=south?.48:i===0?.38:i===2?.62:i===4?.43:i===6?.58:i===8?.4:.5;
        farmer=point(ft,.42);
        workers.push({x:farmer[0],z:farmer[1],y,job,yaw:(south?PI:0)-s*.68});
        const ring=(a,r)=>[farmer[0]+cos(a)*r,farmer[1]+sin(a)*r*.61];
        for(let j=0;j<24;j++){
          const a=j*PI/12,b=a+PI/12;
          quad(water,ring(a,.01),ring(a,.5),ring(b,.5),ring(b,.01),y+.011,y+.011,0x3f7a75);
          if(j%8<6)quad(water,ring(a,.63),ring(a,.66),ring(b,.66),ring(b,.63),y+.012,y+.012,0xd6edcc);
        }
      }
      for(let j=0;j<segments;j++){
        const t=j/segments,u=(j+1)/segments,a=point(t,0),b=point(u,0),c=point(u,1),d=point(t,1);
        bank(a,b,y,prev,i);
        if(i===widths.length-1)bank(c,d,y,0,i);
        for(const edge of [0,1])if(j===(edge?segments-1:0)){
          const f=edge?b:a,l=edge?c:d;
          bank(f,l,y,0,j);
          quad(soil,f,l,point(edge?u-.015:t+.015,1),point(edge?u-.015:t+.015,0),y+.06,y+.06,0x8a7a50);
        }
        // Earth bund, then an irrigated mirror paddy with occasional floating
        // green patches; all share the existing mineral/wind water shader.
        quad(soil,mix(a,d,0),mix(b,c,0),mix(b,c,.06),mix(a,d,.06),y+.065,y+.065,0x97845a);
        quad(soil,mix(a,d,.94),mix(b,c,.94),mix(b,c,1),mix(a,d,1),y+.065,y+.065,0x7f6f4c);
        const tone=grid(j+13*i,i+7*s)>.55?(green?0x69968c:0x7ea69a):(green?0x7aa197:0x93b2a4);
        quad(water,mix(a,d,.06),mix(b,c,.06),mix(b,c,.94),mix(a,d,.94),y,y,tone);
        if(grid(j,i+3)>.84){
          const f=.18+.55*grid(i,j+6);
          quad(water,point(t,f),point(u,f),point(u,f+.012),point(t,f+.012),y+.008,y+.008,0xa9c489);
        }
      }
      // Collision circles sit slightly inland inside each paddy, stay clear of
      // the road lane and the shore buffer, and overlap tighter than a walker.
      const radius=min(.96,max(.38,widths[i]*.32));
      let centre=point(0,.18),run=0;
      for(let k=1;k<=48;k++){
        const next=point(k/48,.18);run+=Math.hypot(next[0]-centre[0],next[1]-centre[1]);centre=next;
      }
      const discs=max(1,Math.ceil(run/(radius*2)));
      for(let j=0;j<discs;j++)solid.push([...point((j+.5)/discs,.18),radius]);
      const rows=green?Math.max(4,Math.round(widths[i]/.28)):Math.max(5,Math.round(widths[i]/.24)),
        cols=Math.ceil(length/(green?.3:.27));
      for(let r=0;r<rows;r++)for(let j=1;j<cols;j++){
        const q=grid(j+13*i,r+12*s),f=.13+.77*r/(rows-1)+.045*(q-.5),[x,z]=point((j+.64*q)/cols,f);
        if(farmer&&Math.hypot(x-farmer[0],z-farmer[1])<.86)continue;
        const vigor=.5+.26*sin(x*1.83+z)+.24*cos(z*3.6-x*.7);
        if(q<(green?.3:.2)-.15*vigor)continue;
        const h=(green?.3:.5)*(.62+.25*q+.38*vigor),lean=.03+.08*q;
        const c=green?(vigor>.52?0x6d8d3c:0x8ea14c):(vigor>.6?0x9f9340:0xb5924b);
        for(let l=0;l<5;l++){
          const a=2.4*l+q*6,reach=.08+.11*grid(j+l,r);
          blade(x,y,z,x+cos(a)*reach,y+h*(.6+.26*sin(a)),z+sin(a)*reach,.026,l%2?c:green?0x50733a:0x837739);
        }
        blade(x,y,z,x+lean,y+h,z+.03,.021,green?0xa8b955:0xcfa84f);
        if(!green){
          for(let l=0;l<5;l++){
            const t=l*.16,u=t+.16,X=x+lean+.12*t,Y=y+h-.11*t*t,Z=z+.03+.07*t;
            blade(X,Y,Z,x+lean+.12*u,y+h-.11*u*u,z+.03+.07*u,.022,l%2?0xcf9b45:0xefca6d,1,1);
            if(l%2)blade(X,Y,Z,X+.056,Y-.062,Z-.037,.018,0xe2b45b,1,1);
          }
        }
      }
    }
  }
  const [soilMesh,waterMesh]=[soil,water].map((batch,index)=>{
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(batch.p,3));
    geom.setAttribute('color',new T.Float32BufferAttribute(batch.c,3));geom.computeVertexNormals();
    const mesh=new T.Mesh(geom,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:batch===water?.19:.95}));
    mesh.name=batch===water?'梯田水面':'梯田田埂';
    mesh.material.customProgramCacheKey=()=>batch===water?'paddy':'bank';
    mesh.material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{silt:{value:k.mineral},wind:k.time});
      s.vertexShader='varying vec3 terrace;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        terrace=position;`);
      s.fragmentShader='uniform sampler2D silt;uniform float wind;varying vec3 terrace;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        ${batch===water?`
          vec4 wave=texture2D(silt,terrace.xz*vec2(.12,.44)-wind*.017);
          diffuseColor.rgb=mix(diffuseColor.rgb,fogColor,.11+.19*wave.r+.12*(wave.g-.5));`:`
          vec4 earth=texture2D(silt,terrace.xz*.32+terrace.y*vec2(.23,.76));
          diffuseColor.rgb*=.28+earth.r+.56*earth.g;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.082,.094,.035),.42*smoothstep(.47,.71,earth.r));`}`);
    };
    mesh.receiveShadow=true;yard.add(mesh);return mesh;
  });
  farmHands(T,k,o,workers);
}

// Joint transforms stay off-scene. Only three instance buffers are submitted for the crew.
function farmHands(T,k,o,workers){
  const {sin,cos,PI}=Math,skin=0xc37b4b,ink=0x312521,linen=0xffe6b1,straw=0xeab854;
  const shapes=[new T.SphereGeometry(.5,10,7),new T.CylinderGeometry(.5,.5,1,10),new T.ConeGeometry(.5,1,24)];
  const batches=shapes.map(()=>[]),poses=[];
  function joint(parent,x,y,z){
    const part=new T.Object3D();part.position.set(x,y,z);if(parent)parent.add(part);return part;
  }
  function piece(parent,type,c,x,y,z,w,h,d,rx=0,rz=0){
    const p=joint(parent,x,y,z);p.scale.set(w,h,d);p.rotation.set(rx,0,rz);
    p.updateMatrix();p.matrixAutoUpdate=false;batches[type].push({p,c});
  }
  workers.forEach(({x,y,z,job,yaw},index)=>{
    const shirt=[0x28726e,0xb04424,0x345785,0x9a5536,0x485574,0x8e3824,0x427f74,0x356292][index];
    const root=joint(null,x,y,z),torso=joint(root,0,.69,0),head=joint(torso,0,.72,.03);
    head.scale.setScalar(.8);
    root.rotation.y=yaw;
    const arms=[];
    piece(torso,0,shirt,0,.29,0,.52,.74,.37);
    piece(torso,1,0x392f38,0,.105,0,.448,.09,.335);
    piece(torso,1,0xb04422,0,.14,0,.46,.025,.35);
    piece(torso,1,skin,0,.58,0,.18,.17,.18);
    piece(head,0,skin,0,0,0,.39,.435,.38);
    piece(head,0,ink,0,.048,-.048,.402,.38,.34);
    piece(head,0,0xd68c50,0,-.023,.187,.079,.084,.073);
    piece(head,0,ink,0,-.098,.161,.095,.019,.022);
    for(const side of [-1,1]){
      const u=side*.15;
      piece(root,0,0x283749,u,.53,side*.065,.236,.5,.25,-.28);
      piece(root,1,0x425268,u,.354,side*.065+.04,.218,.105,.226);
      piece(root,1,skin,u,.18,side*.065,.136,.34,.14,-.26);
      piece(root,0,0x483327,u,.035,side*.065,.167,.105,.289);
      piece(torso,1,linen,side*.069,.48,.137,.064,.27,.054,0,-side*.55);
      piece(head,0,skin,side*.185,-.025,0,.072,.125,.081);
      piece(head,0,ink,side*.083,.005,.174,.036,.043,.023);
      piece(head,0,ink,side*.086,.05,.174,.081,.021,.022,0,side*.11);
      piece(head,0,index%2?0x69554a:ink,side*.044,-.065,.178,.11,.041,.033,0,-side*.27);
      piece(head,1,0x684528,side*.15,-.061,.083,.014,.34,.014,-.32,-side*.38);
      const arm=joint(torso,side*.239,.495,0);arms.push(arm);
      piece(arm,0,shirt,0,-.137,0,.194,.42,.193);
      piece(arm,1,linen,0,-.28,0,.179,.077,.18);
      piece(arm,1,skin,0,-.442,.053,.122,.326,.12,-.31);
      piece(arm,0,skin,0,-.61,.106,.144,.169,.157);
    }
    const hat=joint(head,0,.15,-.015);hat.rotation.z=.08*sin(index*3.5);hat.scale.setScalar(.84);
    piece(hat,2,straw,0,.114,0,.955,.246,.955);
    piece(hat,1,0x965625,0,-.012,0,.965,.029,.965);
    for(let j=1;j<=4;j++)piece(hat,1,j===4?0x85401e:0xcc8e38,0,j*.05-.009,0,.978-j*.19,.014,.978-j*.19);
    for(let j=0;j<12;j++){
      const rib=joint(hat,0,0,0);rib.rotation.y=j*PI/6;
      piece(rib,1,0xffd574,0,.109,.242,.012,.52,.012,-1.096);
    }
    const tool=joint(arms[1],0,-.61,.106);
    if(job==='hoe'){
      piece(tool,1,0x93532a,0,.21,0,.052,1.42,.052);
      piece(tool,1,0x455762,0,-.47,.087,.23,.047,.29,.38);
    }else if(job==='cut'){
      piece(tool,1,0x824425,0,0,0,.054,.35,.054);
      for(let j=0;j<7;j++){
        const a=j*.39;
        piece(tool,1,0xb4c6c4,-.155*(1-cos(a)),-.159-.155*sin(a),0,.049-j*.004,.073,.024,0,-a);
      }
    }
    const bunch=joint(arms[job==='plant'?1:0],0,-.61,.106);
    for(let j=-3;j<=3;j++){
      piece(bunch,1,job==='plant'?0x83c637:straw,j*.017,.11,0,.025,.51,.026,j*.09,-j*.12);
      if(job!=='plant')piece(bunch,0,0xf8b63a,j*.05,.385,j*.04,.045,.16,.052,j*.12,-j*.17);
    }
    poses.push(t=>{
      const phase=t*(1.86+.13*index)+index*2.4,reach=.5+.5*sin(phase);
      torso.rotation.x=.28+(job==='plant'?1.04:.78)*reach;
      torso.rotation.y=.19*cos(phase);head.rotation.x=-torso.rotation.x*.59;
      arms[0].rotation.x=-.82-.26*cos(phase);arms[1].rotation.x=-1.29+.39*reach;
      arms[1].rotation.z=job==='cut'?.46*cos(phase):-.09;
      tool.rotation.x=job==='hoe'?-.94+.42*reach:-.34;
      bunch.rotation.x=-torso.rotation.x-(job==='plant'?arms[1]:arms[0]).rotation.x;
      root.updateMatrixWorld(true);
    });
  });
  const mat=new T.MeshLambertMaterial();
  const meshes=batches.map((parts,i)=>{
    const mesh=new T.InstancedMesh(shapes[i],mat,parts.length);
    mesh.name='梯田农人';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.castShadow=true;
    parts.forEach(({c},j)=>mesh.setColorAt(j,new T.Color(c)));
    k.yard.add(mesh);return mesh;
  });
  let last=-Infinity;
  k.farmUpdate=(t,n,x,z)=>{
    const distance=Math.hypot(x-o.x,z-o.z);
    if(distance>52||Math.abs(t-last)<(distance>32?.1:1/36))return;
    last=t;for(const pose of poses)pose(t);
    meshes.forEach((mesh,i)=>{
      batches[i].forEach(({p},j)=>mesh.setMatrixAt(j,p.matrixWorld));
      mesh.instanceMatrix.needsUpdate=true;
    });
  };
  k.farmUpdate(0,0,o.x,o.z);
  for(const mesh of meshes){mesh.computeBoundingSphere();mesh.boundingSphere.radius+=1.5}
}
