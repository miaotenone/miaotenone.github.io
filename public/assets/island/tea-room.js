// 听水茶寮 · a table by the river
window.makeTeaRoom = function (T,effect) {
  'use strict';
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(42,1,.035,38), V=T.Vector3, target=new V();
  const {PI:pi,sin,cos,abs,min,max,sqrt,pow}=Math, tau=pi*2, sides=[-1,1];
  const clamp=x=>max(0,min(1,x)), ease=x=>clamp(x)**2*(3-2*clamp(x)), mix=(a,b,k)=>a+(b-a)*k;
  const steps=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
  let seed=354897;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647, pick=a=>a[Math.floor(rand()*a.length)];
  const soot=0x221c23,ink=0x162939,rosewood=0x54241f,elm=0x92452a,chestnut=0x733526,pear=0xc0783c,
    gold=0xedb850,bronze=0xb77e41,cream=0xfff2cd,porcelain=0xfefbf0,cobalt=0x275882,
    celadon=0x90d5bf,jade=0x23796e,peacock=0x124645,vermillion=0xd33a23;
  scene.background=new T.Color(soot);

  // Textile, porcelain and lacquer patterns are drawn once, in the object's UVs.
  function texture(w,h,draw,repeat=false){
    const c=new OffscreenCanvas(w,h);draw(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
    return t;
  }
  function fill(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function dot(g,c,x,y,r,b=r,a=0){g.beginPath();g.ellipse(x,y,r,b,a,0,tau);g.fillStyle=c;g.fill()}
  function path(g,c,pts,w=0){
    g.beginPath();for(const p of pts)g.lineTo(...p);
    if(w){g.lineWidth=w;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}
  }
  function grad(g,a,b,colors){
    const p=g.createLinearGradient(0,a,0,b);colors.forEach((c,i)=>p.addColorStop(i/(colors.length-1),c));return p;
  }
  function haze(g,x,y,r,c){const p=g.createRadialGradient(x,y,0,x,y,r);p.addColorStop(0,c);p.addColorStop(1,'transparent');dot(g,p,x,y,r)}
  function dust(g,w,h,n,alpha=.09){
    g.globalAlpha=alpha;for(let i=0;i<n;i++)fill(g,i%2?'#3b191c':'#fffbdf',rand()*w,rand()*h,1+rand()*2,1+rand());g.globalAlpha=1;
  }
  function blossom(g,x,y,r,c,heart){
    for(let j=0;j<5;j++){
      const a=j*tau/5+.5;dot(g,c,x+cos(a)*r*.56,y+sin(a)*r*.56,r*.52,r*.39,a);
    }
    dot(g,heart,x,y,r*.24);
  }
  const timber=texture(768,384,(g,w,h)=>{
    fill(g,'#fff6e9',0,0,w,h);
    for(let i=0;i<420;i++){
      const y=rand()*h;
      path(g,pick(['#73262119','#5a202126','#e8944629','#fff6dc99']),steps(78,u=>{
        const a=u*tau;return [u*w,y+sin(a*3+y*.1)*2+cos(2*a+y*.05)*5+sin(5*a)*3*sin(y*.038)+rand()];
      }),rand()**2*3+.5);
    }
    dust(g,w,h,23500,.065);
  },true);
  const soft=texture(128,128,g=>{
    const p=g.createRadialGradient(64,64,0,64,64,64);
    for(const [t,a] of [[0,1],[.23,.83],[.56,.26],[1,0]])p.addColorStop(t,`rgba(255,255,255,${a})`);
    fill(g,p,0,0,128,128);
  });
  const ceramic=(dark)=>texture(1024,256,(g,w,h)=>{
    const branch=dark?'#d99b47':'#154677',flower=dark?'#fff3cf':'#3d78a3',bud=dark?'#ff9269':'#dd5536';
    fill(g,dark?grad(g,0,h,['#0e4948','#299088','#12615e','#0c3a3b']):grad(g,0,h,['#ffffff','#fffdf1','#c8ded6']),0,0,w,h);
    for(let i=0;i<4;i++){
      const x=256*i+10;
      path(g,branch,[[x-20,164],[x+60,159],[x+111,109],[x+169,98],[x+223,43]],4);
      path(g,branch,[[x+44,160],[x+117,164],[x+158,148],[x+220,152]],3);
      path(g,branch,[[x+113,109],[x+84,79],[x+42,72]],3);
      for(const [u,v] of [[30,165],[68,150],[92,83],[118,110],[139,105],[162,146],[197,69],[217,148]]){
        const k=rand()*12+12;
        dot(g,branch,x+u+15,v+10,17,4,.64);dot(g,branch,x+u+18,v-2,13,4,-.4);
        blossom(g,x+u,v,k,rand()>.21?flower:bud,dark?'#c06c29':'#fff8da');
        dot(g,bud,x+u-16,v-k,4.5);
      }
    }
    for(const a of [8,15,212,241,247])fill(g,branch,0,a,w,3);
    for(let i=0;i<48;i++){
      const x=w*i/48;path(g,branch,[[x,237],[x+10,217],[x+21,237]],3);dot(g,branch,x+10,232,3);
    }
    dust(g,w,h,8500,.075);
  });
  const matte=(o={})=>new T.MeshStandardMaterial({vertexColors:true,roughness:.8,...o});
  const basic=(power=1,o={})=>new T.MeshBasicMaterial({vertexColors:true,color:new T.Color().setScalar(power),...o});
  const plain=matte(),wood=matte({map:timber,roughness:.43}),brass=matte({metalness:.4,roughness:.32,emissive:0x301300}),
    enamel=matte({roughness:.21}),china=matte({map:ceramic(false),roughness:.24}),kiln=matte({map:ceramic(true),roughness:.24}),
    leaf=matte({side:T.DoubleSide}),silk=basic(),light=basic(2),fire=basic(3),
    shade=basic(1,{map:soft,transparent:true,opacity:.81,depthWrite:false}),
    glow=basic(1,{map:soft,transparent:true,depthWrite:false,blending:T.AdditiveBlending});

  // Bake stationary pieces by material, retaining independent axes for the service.
  let frame=new T.Matrix4(),parent=scene;
  const batches=new Map(),pos=new V(),nor=new V(),rgb=new T.Color();
  function at(x,y,z,yaw,fn,roll=0,pitch=0,k=1){
    const old=frame,local=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    frame=frame.clone().multiply(local.scale(new V(k,k,k)).setPosition(x,y,z));fn();frame=old;
  }
  function pivot(x,y,z,draw){
    const old=parent,before=frame,obj=new T.Group();old.add(obj);
    obj.position.set(x,y,z);obj.applyMatrix4(before);parent=obj;frame=new T.Matrix4();draw();
    parent=old;frame=before;return obj;
  }
  function add(c,g,x=0,y=0,z=0,m=plain,tint){
    const key=parent.id+':'+m.id;
    if(!batches.has(key))batches.set(key,{m,parent,P:[],N:[],C:[],U:[],I:[]});
    const {P,N,C,U,I}=batches.get(key),start=P.length/3,{position,normal,uv}=g.attributes;rgb.set(c);
    for(let i=0;i<position.count;i++){
      pos.fromBufferAttribute(position,i);nor.fromBufferAttribute(normal,i);
      const v=tint?tint(pos,nor,i):1;
      pos.x+=x;pos.y+=y;pos.z+=z;pos.applyMatrix4(frame);nor.transformDirection(frame);
      P.push(pos.x,pos.y,pos.z);N.push(nor.x,nor.y,nor.z);C.push(rgb.r*v,rgb.g*v,rgb.b*v);
      if(m.map)U.push(uv.getX(i),uv.getY(i));
    }
    if(g.index)for(const i of g.index.array)I.push(start+i);else for(let i=0;i<position.count;i++)I.push(start+i);
  }
  function bake(){
    for(const {parent,m,P,N,C,U,I} of batches.values()){
      const g=new T.BufferGeometry();g.setIndex(I);
      for(const [key,values,size] of [['position',P,3],['normal',N,3],['color',C,3],['uv',U,2]])
        if(values.length)g.setAttribute(key,new T.Float32BufferAttribute(values,size));
      const mesh=new T.Mesh(g,m);mesh.receiveShadow=!m.isMeshBasicMaterial;
      mesh.castShadow=mesh.receiveShadow&&m!==brass&&m!==leaf;parent.add(mesh);
      if(m===shade)mesh.renderOrder=-2;
    }
    batches.clear();
  }
  function box(c,x,y,z,w,h,d,r=0,m=plain){
    r=min(r,.49*min(w,h,d));const n=r?3:1,g=new T.BoxGeometry(w,h,d,n,n,n);
    const {position,normal,uv}=g.attributes,k=new V(w/2,h/2,d/2),axis=['x','y','z'].sort((a,b)=>k[b]-k[a]);
    const off=rand();
    if(r||m===wood)for(let i=0;i<position.count;i++){
      pos.fromBufferAttribute(position,i);nor.fromBufferAttribute(normal,i);
      const [a,b,s]=axis;
      if(m===wood)uv.setXY(i,.42*(pos[a]+abs(nor[a])*pos[b])+off,(pos[b]+pos[s])*.87+off);
      if(!r)continue;
      for(const j of axis)nor[j]=Math.sign(pos[j])*max(0,abs(pos[j]/k[j])*n-1);
      nor.normalize();normal.setXYZ(i,nor.x,nor.y,nor.z);
      for(const j of axis)pos[j]=Math.sign(pos[j])*(k[j]-r)+r*nor[j];
      position.setXYZ(i,pos.x,pos.y,pos.z);
    }
    add(c,g,x,y,z,m,p=>.9+.21*p.y/h);
  }
  const plank=(c,x,y,z,w,h,d,r=.012)=>box(c,x,y,z,w,h,d,r,wood);
  const ball=(c,x,y,z,a,b=a,d=a,m=plain,n=12)=>add(c,new T.SphereGeometry(1,n,max(5,n*.62|0)).scale(a,b,d),x,y,z,m,p=>.89+.16*p.y/b);
  const cyl=(c,x,y,z,r,h,t=r,m=plain,n=28)=>add(c,new T.CylinderGeometry(t,r,h,n),x,y,z,m);
  const ring=(c,x,y,z,r,w,m=brass,n=40,flat=true)=>add(c,new T.TorusGeometry(r,w,6,n).rotateX(flat?pi/2:0),x,y,z,m);
  function rod(c,a,b,r,bottom=r,m=plain,n=7){
    const p=new V(...a),v=new V(...b).sub(p),g=new T.CylinderGeometry(bottom,r,v.length(),n);
    p.addScaledVector(v,.5);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.normalize()));add(c,g,p.x,p.y,p.z,m);
  }
  function line(c,pts,r,m=plain,n=14,q=6){add(c,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new V(...p))),n,r,q),0,0,0,m)}
  function turn(c,pts,m=enamel,n=48){
    // Put the join at the back and map only the outside of the vessel to the painted band.
    const g=new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),n,pi),{position,uv}=g.attributes;
    const low=pts[0][1],top=max(...pts.map(p=>p[1]));
    if(m.map)for(let i=0;i<uv.count;i++)uv.setY(i,clamp((position.getY(i)-low)/(top-low)));
    add(c,g,0,0,0,m,p=>.81+.22*clamp((p.y-low)/(top-low)));
  }
  function card(m,x,y,z,w,h,c=0xffffff,flat=false){add(c,new T.PlaneGeometry(w,h).rotateX(flat?-pi/2:0),x,y,z,m)}
  const shadow=(x,y,z,w,d=w)=>card(shade,x,y,z,w,d,0x251119,true);
  const halo=(x,y,z,r,c=0xac4c12)=>card(glow,x,y,z,r,r,c);

  // The landscape is a pair of registered silk paintings. Crossfade in linear
  // light; glints, fishing boats and the near bamboo are separate moving layers.
  const W=1792,H=960,waterY=527;
  function landscape(night){return texture(W,H,(g,w,h)=>{
    seed=230155;const color=(d,n)=>night?n:d;
    const sunX=766,sunY=365,shore=color('#244e50','#132d42'),tile=color('#2c4949','#19253a');
    fill(g,grad(g,0,waterY,[color('#3a9aaa','#06152b'),color('#83cecc','#103453'),color('#ffe5ac','#38728b'),color('#fff5cf','#acb9be')]),0,0,w,h);
    for(let i=0;i<500;i++){
      const x=rand()*w,y=rand()*463,r=rand()**3*1.93+.4;
      if(night){dot(g,'#ffffdfa4',x,y,r);if(r>2.23)haze(g,x,y,12,'#96f8ff99')}
    }
    haze(g,sunX,sunY,263,color('#ffde7cec','#8ddfff6c'));haze(g,sunX,sunY,106,color('#fff8bbfa','#d1faff99'));
    dot(g,color('#fffde1','#ffffef'),sunX,sunY,47);
    for(let i=0;i<74;i++){
      const x=rand()*w,y=rand()*290+135;
      for(let j=0;j<10;j++)dot(g,color('#fffde41f','#8ec3e110'),x+rand()*176,y+rand()*12,22+rand()*95,rand()*9+1);
    }
    for(let i=0;i<3;i++){
      const c=night?['#335e78','#24536a','#193c53'][i]:['#84aaa2','#4b948b','#246d68'][i];
      const hill=x=>{
        const k=x/100+i*4,dist=min(1,abs(x-782)/(208+i*85));
        return 540-(194-i*35+67*sin(k*1.56)+29*sin(k*4.2)+18*cos(k*7.8)+6*sin(k*13.4))*pow(dist,.69);
      };
      const pts=steps(520,u=>[u*w,hill(u*w)-9*rand()]);
      path(g,grad(g,302,545,[c,c,color('#ecedcc','#7093a0')]),[[0,555],...pts,[w,555]]);
      for(let j=0;j<850;j++){
        const x=w*rand(),y=hill(x)+rand()**2*38;
        path(g,rand()<.5?'#f3ffed14':'#063a4717',[[x,y],[x+rand()*19,y+11],[x+51*rand()-40,y+rand()*79]]);
      }
      for(let j=0;j<87;j++)dot(g,color('#fff1c429','#99c3de21'),rand()*w,438+i*26+rand()*45,rand()*145+8,rand()*6+.4);
    }
    fill(g,grad(g,waterY,h,[color('#c4e2c9','#6993a2'),color('#7bc4b4','#245d73'),color('#338d87','#0c3955'),color('#17615f','#0e273d')]),0,waterY,w,h-waterY);
    for(let i=0;i<3800;i++)dot(g,pick(['#ffffff33','#feffdf55','#07365420']),rand()*w,waterY+rand()*442,rand()*29+1,.3+rand()*1.28);
    for(let i=0;i<690;i++){
      const k=rand();dot(g,color('#fff6b886','#bbf4ff67'),sunX+(rand()+rand()-1)*(72+152*k),waterY+k*375,rand()*21+1,1.7);
    }
    // The stone arch and its broken mirror beneath a row of white houses.
    function bridge(){
      for(const s of sides){
        const x=s<0?0:w,y=s<0?597:630;
        path(g,shore,[[x,y],[x-s*580,y-31],[x-s*641,y-5],[x-s*468,y+7]]);
        for(let i=0;i<230;i++){
          const X=rand()*595,Y=y-29-rand()*(1-X/620)*134;
          dot(g,pick(night?['#153043','#174153','#1f5162']:['#337758','#225959','#67965b','#96ae4c']),x-s*X,Y,rand()*20+4,rand()*22+5);
        }
      }
      const plaster=color('#fff2d2','#8ab2b5');
      function eaves(x,y,r){
        g.beginPath();g.moveTo(x-r,y-6);g.quadraticCurveTo(x-r*.67,y+1,x-r*.46,y-22);g.lineTo(x+r*.46,y-22);
        g.quadraticCurveTo(x+r*.67,y+1,x+r,y-6);g.quadraticCurveTo(x,y+14,x-r,y-6);g.fillStyle=tile;g.fill();
        path(g,'#a3aca0',[[x-r,y-5],[x-r*.5,y],[x+r*.5,y],[x+r,y-5]],2);
      }
      for(const [x,y,k] of [[1106,545,.76],[1210,508,1.3],[1284,540,1.13],[1138,562,1],[1196,554,1.1],[1260,589,.87],[461,533,.84],[543,548,.69]]){
        g.save();g.translate(x,y);g.scale(k,k);fill(g,plaster,-39,-42,78,69);eaves(0,-42,53);
        for(let j=-1;j<2;j++){
          fill(g,tile,j*22-9,-33,18,34);fill(g,color('#9e6347','#ffd673'),j*22-7,-31,13,29);fill(g,tile,j*22-1,-32,2,33);
          if(night)haze(g,j*22,-20,23,'#ffb96a50');
        }
        fill(g,tile,-41,9,82,5);g.restore();
      }
      g.beginPath();g.moveTo(906,585);g.quadraticCurveTo(1030,434,1182,587);g.lineTo(1125,590);
      g.bezierCurveTo(1101,500,1001,493,971,585);g.closePath();g.fillStyle=shore;g.fill();
      const arc=u=>[924+247*u,558-58*sin(pi*u)+9*u];
      path(g,color('#9f8261','#445368'),steps(42,arc),11);
      path(g,tile,steps(42,u=>{const [x,y]=arc(u);return [x,y-15]}),3);
      for(let j=0;j<=15;j++){const [x,y]=arc(j/15);fill(g,tile,x-2,y-19,5,22);dot(g,plaster,x,y-20,3)}
      for(const [x,y] of [[934,535],[1149,541],[1092,508],[1221,441],[514,498]]){
        fill(g,tile,x,y-36,3,68);dot(g,color('#ec5a23','#ff9838'),x,y-33,7,10);haze(g,x,y-33,26,'#ff9f5288');
      }
    }
    g.save();g.translate(0,1175);g.scale(1,-.75);g.translate(0,195);g.globalAlpha=.31;bridge();g.restore();bridge();
    for(let i=0;i<700;i++){
      const x=926+rand()*480,y=590+rand()*161;
      dot(g,pick(['#ffffcc59','#1a707843',night?'#ffc66997':'#e6f6da36']),x,y,2+rand()*17,.44+rand());
    }
    for(let i=0;i<8;i++){
      const x=800+142*rand(),y=315+rand()*91,r=4+rand()*9;
      path(g,tile,[[x-r,y-7],[x-4,y-5],[x,y],[x+4,y-4],[x+r,y-5],[x+4,y-2],[x,y+3],[x-5,y-3]]);
    }
    dust(g,w,h,27000,.065);
  })}
  const day=landscape(false),moon=landscape(true),sky=basic(1,{map:day});
  const nightMix={value:0};
  sky.onBeforeCompile=s=>{
    s.uniforms.afterDark={value:moon};s.uniforms.twilight=nightMix;
    s.fragmentShader='uniform sampler2D afterDark;uniform float twilight;\n'+s.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.rgb*=mix(texture2D(map,vMapUv).rgb,texture2D(afterDark,vMapUv).rgb,twilight);');
  };
  card(sky,0,2.25,-3.29,7.84,4.2);
  const glints=[glow.clone(),glow.clone()];
  for(let i=0;i<71;i++){
    const x=-.57+(rand()+rand()-1)*.66,y=1.15+.88*rand();
    card(glints[i%2],x,y,-3.27,.047+rand()*.154,.017,cream);
    if(i%7===0)card(glints[i%2],x,y,-3.265,.018,.108,cream);
  }
  const hull=basic(),boats=[];
  for(let i=0;i<2;i++){
    const boat=pivot(0,0,-3.23+.04*i,()=>{
      const poly=(c,pts,z)=>add(c,new T.ShapeGeometry(new T.Shape(pts.map(p=>new T.Vector2(...p)))),0,0,z,hull);
      poly(0x213b41,[[-.42,.089],[-.29,.055],[.19,.055],[.4,.094],[.297,0],[-.318,0]],0);
      for(const x of [-.149,.049])ball(0x285054,x,.061,-.021,.134,.124,.016,hull,18);
      for(let j=0;j<8;j++)box(0xbd8a60,-.233+.047*j,.101,.004,.008,.095,.005,0,hull);
      rod(0x2e3b3e,[.206,.08,0],[.206,.495,0],.008,.006,hull);
      poly(i?cream:0xc74323,[[.221,.456],[.345,.405],[.371,.274],[.344,.145],[.22,.144]],.004);
      for(let j=0;j<3;j++)rod(0x845235,[.22,.19+.082*j,.011],[.354,.181+.079*j,.011],.004,.004,hull);
      ball(0xffac46,-.249,.162,.022,.028,.046,.021,light);halo(-.25,.16,.052,.21);
      for(let j=0;j<13;j++)card(glow,rand()*.76-.38,-rand()*.105,.014,.04+rand()*.18,.014,0xb1b291);
    });boat.scale.setScalar(i?.51:.93);boats.push(boat);
  }

  function blade(a,b,r,c,roll=0){
    const pts=[],ids=[];
    for(let j=0;j<=5;j++){
      const u=j/5,k=sin(u*pi),x=mix(a[0],b[0],u),y=mix(a[1],b[1],u)+k*r,z=mix(a[2],b[2],u);
      for(let i=-1;i<=1;i++){
        pts.push(x+i*k*r*sin(roll),y+i*k*r*cos(roll),z+k*r*(i?.28:.85));
        const p=3*j+i+1;if(j&&i>-1)ids.push(p-4,p-1,p,p-4,p,p-3);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(ids);g.computeVertexNormals();add(c,g,0,0,0,leaf);
  }
  const grove=pivot(0,.84,-2.95,()=>{
    for(const s of sides)for(let j=0;j<5;j++){
      const x=s*(1.93+j*.205),a=.62*rand()-.38,z=rand()*.29,c=pick([0x456936,0x638331,0x3a6545]);
      for(let i=0;i<7;i++){
        const y=i*.541+.18*rand(),u=x+a*y;
        rod(c,[u,y,z],[u+a*.72,y+.72,z],.042,.034);rod(0x9fb052,[u,y,z],[u+.022*a,y+.022,z],.046);
        const k=i%2?s:-s;
        rod(c,[u,y,z],[u+k*.46,y+.29,z],.014,.005);
        for(let q=0;q<7;q++){
          const d=rand(),p=u+d*k*.46,v=y+d*.29;
          blade([p,v,z],[p+k*(.22+.36*rand()),v+.51*rand()-.33,z+.16*rand()],.028+.036*rand(),pick([0x588539,0x22573e,0x86a639,0x40764a]),rand()*1.1-.56);
        }
      }
    }
  });

  // The ogee ends of the opening follow the same continuous curve as the
  // three inset rails. The remaining paper is pierced by the actual hole.
  const edge=steps(152,t=>{
    const x=cos(t*tau),y=sin(t*tau),k=1-.112*sin(2*t*tau)**8;
    return [2.91*Math.sign(x)*pow(abs(x),.64)*k,2.36+1.335*Math.sign(y)*pow(abs(y),.73)*k];
  });
  const panel=new T.Shape([[-5,0],[5,0],[5,5],[-5,5]].map(p=>new T.Vector2(...p)));
  panel.holes.push(new T.Path(edge.map(p=>new T.Vector2(...p))));
  add(0xffdc9f,new T.ShapeGeometry(panel),0,0,-2.55,silk);
  for(const [scale,r,z,c,m] of [[1.031,.137,-2.494,rosewood,plain],[1.021,.074,-2.389,elm,plain],[1.052,.015,-2.315,gold,brass],[.994,.045,-2.394,peacock,plain],[.982,.014,-2.34,gold,brass]])
    line(c,edge.map(([x,y])=>[scale*x,2.36+(y-2.36)*scale,z]),r,m,172,9);
  // Narrow lattice beyond the opening, cased beam and lacquered sill.
  plank(chestnut,0,.47,-2.42,9.6,.94,.23);plank(elm,0,.965,-2.295,8.4,.125,.51,.032);
  plank(rosewood,0,3.88,-2.42,10,.35,.36);plank(peacock,0,3.692,-2.394,10,.071,.376);
  for(const s of sides){
    for(let i=0;i<6;i++){
      const x=(1.48+i*.25)*s,cut=max(...edge.filter(p=>abs(p[0])>=abs(x)).map(p=>p[1]));
      for(const y of [1,-1])plank(chestnut,x,2.36+y*(cut-2.36+1.4)/2,-2.5,.041,3.79-cut,.1,0);
    }
    for(let j=0;j<3;j++)for(const y of [1,-1])plank(chestnut,s*(2.49+j*.106),2.36+y*(1.24-j*.226),-2.461,1.23-j*.29,.036,.073,0);
    for(const x of [3.095,4.65]){
      plank(rosewood,x*s,2.16,-2.338,.193,4.32,.302);plank(elm,x*s,2.16,-2.172,.092,4.32,.049);
      for(const y of [1.147,3.372])box(bronze,x*s,y,-2.33,.212,.077,.37,.009,brass);
    }
    for(let j=0;j<14;j++)plank(chestnut,s*(3.23+j*.1),2.34,-2.493,.031,2.65,.063,0);
    for(let i=0;i<11;i++)plank(chestnut,s*3.83,1.14+i*.241,-2.5,1.44,.039,.11,0);
    plank(elm,s*4.86,2.3,1.71,.19,4.6,8.73);
    for(let i=0;i<8;i++)plank(rosewood,s*4.69,2.32,-2.32+i*1.1,.236,4.64,.159);
  }
  for(let i=0;i<18;i++)plank(i%2?elm:chestnut,0,-.066,-2.27+.48*i,10,.12,.478);
  plank(chestnut,0,4.7,1.61,10,.16,8.79);
  for(let i=0;i<9;i++){
    plank(rosewood,0,4.467,-2.33+i*.949,10,.32,.152);plank(pear,0,4.303,-2.33+i*.949,10,.038,.142);
  }
  // A silk-bound bamboo shade. Its texture scrolls by slat pitch as it winds.
  const weave=texture(1024,512,(g,w,h)=>{
    fill(g,'#dda559',0,0,w,h);
    for(let j=0;j<64;j++){
      fill(g,pick(['#73422466','#82462a40','#fff8b847']),0,j*8,w,7);fill(g,'#60351c',0,j*8,w,1.5);
    }
    for(let i=0;i<=16;i++)fill(g,i%4?'#6f381ea1':'#354c3f',i*64-2,0,i%4?2:6,h);
    for(let j=0;j<5;j++){
      const c=['#39575740','#39575753','#39575763','#22404154','#2240416e'][j];
      path(g,c,[[0,h],...steps(255,u=>[u*w,287+j*47+57*sin(u*10+j)+32*cos(u*26+j)+rand()*8]),[w,h]]);
    }
    dot(g,'#ba3b24bc',410,236,45);dust(g,w,h,24000,.07);
  });
  const blindMat=matte({map:weave,side:T.DoubleSide});
  const shadeTop=3.72,shadeZ=-2.278;
  const curtain=pivot(0,shadeTop,shadeZ,()=>card(blindMat,0,-.5,0,5.72,1));
  const roller=pivot(0,0,shadeZ+.067,()=>{
    rod(pear,[-2.91,0,0],[2.91,0,0],.1,.1,plain,32);
    for(let i=-4;i<=4;i++){
      const x=i*.695;rod(peacock,[x-.033,0,0],[x+.033,0,0],.107,.107,plain,24);
      for(const s of sides)rod(gold,[x+s*.029,0,0],[x+s*.036,0,0],.11,.11,brass,24);
    }
    for(let i=0;i<16;i++){
      const y=sin(i*pi/8)*.099,z=cos(i*pi/8)*.099;rod(0xad6932,[-2.9,y,z],[2.9,y,z],.005);
    }
  });
  function tassel(){
    ring(gold,0,0,0,.064,.011,brass,24,false);ball(jade,0,-.082,0,.048,.052,.048,enamel);
    cyl(gold,0,-.137,0,.044,.045,.039,brass);
    for(let j=0;j<13;j++)rod(j%3?vermillion:0xff7141,[.025*sin(j*2.4),-.15,.025*cos(j*2.4)],[.051*sin(j*2.4),-.387+rand()*.029,.051*cos(j*2.4)],.009,.014,plain,5);
  }
  rod(gold,[1.34,3.7,-2.04],[1.34,2.707,-2.04],.008);
  const pull=pivot(1.34,2.669,-2.04,tassel);
  const paper=basic(1.48,{map:texture(512,256,(g,w,h)=>{
    fill(g,grad(g,0,h,['#7e1718','#ef4920','#ffae45','#ffdc77','#ff8d27','#d62b17','#7f1615']),0,0,w,h);
    for(let i=0;i<36;i++)fill(g,'#8f190c55',0,i*7.2,w,1.5);
    for(let i=0;i<16;i++){
      const x=32*i;path(g,'#ffe380aa',[[x,49],[x+16,75],[x+32,49]],3);
      path(g,'#ffe380aa',[[x,205],[x+16,178],[x+32,205]],3);
    }dust(g,w,h,4800,.1);
  })});
  function lantern(x,y,z,k){
    at(x,y,z,0,()=>{
      rod(rosewood,[0,.4,0],[0,3.12,0],.016);
      const arc=u=>[.148+.223*pow(sin(u*pi),.61),-.39+.78*u];
      turn(0xffffff,steps(32,arc),paper);
      for(let i=0;i<12;i++){
        const a=tau*i/12;line(0x963819,steps(18,u=>{const [r,y]=arc(u);return [r*sin(a),y,r*cos(a)]}),.007,plain,19,4);
      }
      for(const s of sides){
        cyl(rosewood,0,s*.4,0,.16,.077);ring(gold,0,s*.381,0,.175,.014);ring(gold,0,s*.433,0,.156,.009);
        cyl(peacock,0,s*.465,0,.096,.062,.091);ball(gold,0,s*.51,0,.044,.046,.044,brass);
      }
      at(0,-.6,0,0,tassel);halo(0,0,.38,1.85,0xa84108);
    },0,0,k);
  }
  lantern(-2.53,2.624,-1.29,1.035);lantern(2.86,2.816,-1.77,.78);
  // Overhead lanterns appear above the window as the portrait camera pulls back.
  lantern(-1.32,3.946,.312,.812);lantern(1.31,4.023,.311,.715);
  for(const s of sides){
    plank(peacock,s*1.338,4.269,1.002,.218,.161,6.771);
    plank(pear,s*1.338,4.186,1.002,.058,.016,6.761);
  }
  function caddy(c){
    turn(c,[[0,0],[.144,0],[.162,.022],[.179,.085],[.179,.348],[.166,.391],[.126,.411],[.125,.456],[0,.457]],enamel,28);
    for(const y of [.083,.354])ring(gold,0,y,0,.18,.006,brass,28);
    cyl(rosewood,0,.453,0,.153,.068);ring(gold,0,.477,0,.154,.007,brass,28);ball(gold,0,.503,0,.041,.023,.041,brass);
    at(0,.219,.18,0,()=>{
      box(cream,0,0,0,.118,.118,.012,.005);box(vermillion,0,0,.008,.1,.1,.01);
      for(let j=0;j<5;j++)ball(cream,.024*sin(j*tau/5),.024*cos(j*tau/5),.016,.014,.014,.006,plain,7);
    },pi/4);
  }
  for(const s of sides)at(s*3.736,0,-1.807,-s*.23,()=>{
    plank(rosewood,0,1.624,-.351,1.814,3.3,.08);
    for(const k of sides)plank(chestnut,k*.884,1.634,0,.099,3.29,.709);
    for(let j=0;j<5;j++){
      const y=1.072+j*.613;plank(elm,0,y-.058,0,1.934,.108,.749);plank(pear,0,y-.038,.37,1.926,.021,.032);
      if(j===4)break;
      shadow(0,y+.001,.045,2.49,.927);
      for(let i=0;i<4;i++)at((i-1.5)*.407,y,.045,0,()=>{
        if((j+i*2)%3===1){
          for(let k=0;k<4;k++){
            cyl(k%2?celadon:cream,0,.088+.075*k,0,.084,.163,.186,enamel);ring(cobalt,0,.166+.075*k,0,.18,.012,plain,20);
          }
        }else caddy(pick([jade,vermillion,celadon,0xb56435,peacock,0xffd994]));
      },0,0,.94);
    }
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      plank(chestnut,(i-1)*.567,.237+j*.286,.152,.554,.28,.405);ring(gold,(i-1)*.567,.23+j*.286,.383,.059,.01,brass,16,false);
    }
  });

  // A long lacquer table with a jacquard runner, slotted draining tray and
  // pierced cloud handles. Keep the slats slightly proud of the inner rim.
  const top=.92,deck=1.096;
  const brocade=matte({map:texture(1024,768,(g,w,h)=>{
    fill(g,'#175555',0,0,w,h);
    for(let i=0;i<18;i++)for(let j=-1;j<24;j++){
      const x=i*64+32*(j%2),y=j*34;
      for(let r=6;r<33;r+=7){g.beginPath();g.arc(x,y,r,pi,2*pi);g.strokeStyle='#75b39977';g.lineWidth=2;g.stroke()}
    }
    for(const x of [0,909]){
      fill(g,'#163b40',x,0,115,h);
      for(const i of [4,12,24,90,102,110])fill(g,'#eeba63',x+i,0,2,h);
      for(let j=0;j<13;j++){
        const u=x+57,v=32+j*64;path(g,'#c8914a',[[u,v-32],[u+31,v],[u,v+32],[u-31,v],[u,v-32]],2.2);
        blossom(g,u,v,20,j%2?'#f3b34c':'#fff0bc','#d0663a');
      }
    }
    for(let i=0;i<w;i+=3)fill(g,'#ffe6b921',i,0,1,h);dust(g,w,h,44000,.145);
  }),side:T.DoubleSide});
  for(const s of sides)for(const k of sides){
    plank(rosewood,s*2.397,.401,.27+k*1.29,.179,.857,.17);
    plank(pear,s*2.397,.145,.27+k*1.29,.191,.065,.182);
  }
  plank(rosewood,0,.668,.278,5.18,.306,2.946,.053);plank(pear,0,.807,.278,5.49,.043,3.143);
  for(let i=0;i<6;i++)plank(i%2?0xb16337:0xb8673a,0,.865,-1.036+.525*i,5.5,.11,.525,.009);
  card(brocade,0,.925,.28,2.769,3.143,0xffffff,true);card(brocade,0,.569,1.855,2.769,.712);
  at(.013,.008,2.823,.128,()=>{
    shadow(0,0,0,2.922,2.451);cyl(chestnut,0,.231,0,.69,.406,.704,plain,48);
    for(let i=0;i<52;i++){
      const a=i*tau/52;rod(i%2?pear:elm,[.677*cos(a),.061,.677*sin(a)],[.696*cos(a),.419,.696*sin(a)],.034);
    }
    ring(bronze,0,.091,0,.711,.024);ring(gold,0,.387,0,.728,.017);
    ball(jade,0,.479,0,.768,.191,.768,plain,48);ring(cream,0,.503,0,.759,.009,plain,52);
    for(let i=0;i<12;i++){
      const a=i*pi/6;ball(gold,.494*sin(a),.628,.494*cos(a),.027,.014,.027,brass);
    }
  });
  for(let j=0;j<76;j++){
    const x=(j-37.5)*.036;rod(j%3?bronze:cream,[x,.216,1.855],[x,.134+rand()*.049,1.858],.012,.013,plain,5);
  }
  shadow(0,.929,.563,3.69,2.038);
  plank(rosewood,0,.998,.615,2.224,.104,1.351,.043);plank(peacock,0,1.058,.615,2.286,.048,1.419,.018);
  for(let i=-13;i<=13;i++)plank(i%3?0xa75530:elm,i*.079,1.084,.615,.073,.024,1.244,.005);
  for(const s of sides){
    plank(chestnut,0,1.09,.615+s*.667,2.279,.083,.09,.024);box(gold,0,1.133,.615+s*.66,2.234,.007,.008,0,brass);
    plank(elm,s*1.091,1.09,.615,.086,.084,1.346,.016);
    line(bronze,steps(35,u=>[s*(1.103+.124*sin(pi*u)),1.102+.082*sin(pi*u)+.023*sin(5*pi*u),.285+.66*u]),.022,brass,35,8);
    for(const z of [.283,.948])ball(gold,s*1.099,1.127,z,.04,.033,.049,brass);
  }
  for(let i=-8;i<=8;i++){
    const x=.12*i;for(const s of sides)rod(gold,[x,1.108,1.33],[x+s*.053,1.073,1.33],.005,.005,brass,4);
  }

  // Plum in a white and blue meiping. The buds grow on tapered woody forks.
  at(2.076,top,-.624,0,()=>{
    shadow(0,.006,0,.935);turn(0xffffff,[[0,0],[.157,0],[.166,.045],[.139,.106],[.164,.27],[.234,.49],[.237,.547],[.215,.601],[.112,.686],[.077,.831],[.101,.879]],china);
    ring(cobalt,0,.878,0,.098,.012,plain);ring(gold,0,.055,0,.161,.008);
    const flower=(x,y,z,r)=>{
      for(let j=0;j<5;j++){
        const a=j*tau/5;ball(pick([0xf8f4da,0xfff9e1,cream,0xffedb8]),x+r*.58*cos(a),y+r*.58*sin(a),z,.5*r,.49*r,.34*r,leaf,7);
      }
      ball(0xffbe4a,x,y,z+r*.34,r*.23,r*.23,r*.17,light,7);
    };
    function twig(pts,r){
      for(let i=1;i<pts.length;i++){
        const [x,y]=pts[i],prev=pts[i-1],k=1-i/pts.length;
        rod(rosewood,prev,pts[i],r*(k+.4),r*(k+.21));
        if(y<1)continue;
        const s=i%2?-1:1;
        for(let j=0;j<2;j++){
          const a=x+s*(j?-.21:.19),b=y+rand()*.19,z=.07+rand()*.13;
          rod(chestnut,pts[i],[a,b,z],.011,.003);flower(a,b,z,.047+rand()*.036);
          flower(.65*a+.35*x,.65*b+.35*y,z*.62,.036+rand()*.02);
          ball(0xf1464e,a+.04,b+.046,z,.025,.033,.025,enamel,7);
          blade([x,y,0],[x+.147*s,y-.076,.111],.039,jade);
        }
      }
    }
    twig([[0,.81,0],[-.15,1.093,0],[-.12,1.37,0],[-.334,1.702,0],[-.376,1.994,.058]],.032);
    twig([[-.131,1.389,0],[-.58,1.499,0],[-.83,1.691,.04],[-1.138,1.788,0]],.019);
    twig([[0,.82,0],[.296,1.279,0],[.252,1.601,0],[.394,1.91,0]],.023);
    twig([[.261,1.244,0],[.537,1.28,0],[.829,1.58,0]],.017);
  });

  // Open charcoal brazier. A low iron trivet leaves the embers exposed.
  at(-1.655,top,-.298,.18,()=>{
    shadow(0,.006,0,1.47);cyl(rosewood,0,.048,0,.478,.09,.464,plain,48);
    for(let i=0;i<3;i++){
      const a=tau*i/3+pi;ball(bronze,.259*sin(a),.119,.259*cos(a),.068,.053,.068,brass);
      rod(ink,[.326*sin(a),.359,.326*cos(a)],[.22*sin(a),.533,.22*cos(a)],.047,.038);
    }
    turn(peacock,[[.234,.119],[.305,.141],[.365,.236],[.388,.364],[.349,.364],[.281,.193],[0,.19]],plain);
    for(const [r,y] of [[.297,.145],[.359,.235],[.389,.366],[.22,.531]])ring(bronze,0,y,0,r,.019);
    for(let j=0;j<32;j++)at(0,0,0,tau*j/32,()=>{
      box(j%4?0xff620b:gold,0,.293,.381,.021,.073,.017,.005,j%4?fire:brass);
    });
    cyl(0xff460a,0,.33,0,.353,.073,.345,fire);
    for(let j=0;j<48;j++){
      const r=rand()*.29,a=j*2.4;ball(j%3?0xff8818:0x622922,r*cos(a),.397+rand()*.053,r*sin(a),.062,.043,.049,j%3?fire:plain,7);
    }
    halo(0,.424,.371,1.1,0xbc3208);
    at(0,.527,0,0,()=>{
      turn(ink,[[0,0],[.209,0],[.299,.072],[.356,.208],[.348,.284],[.279,.379],[.174,.397],[0,.401]],plain);
      for(const y of [.224,.241,.271])ring(bronze,0,y,0,.354,.006);
      for(let i=0;i<3;i++)for(let j=0;j<28;j++){
        const a=(j+i*.5)*tau/28,r=.35-.016*i;ball(0x435353,sin(a)*r,.188-i*.032,cos(a)*r,.018,.018,.018,plain,6);
      }
      turn(bronze,[[0,.397],[.219,.397],[.186,.427],[.048,.459],[0,.459]],brass);
      ball(soot,0,.479,0,.053,.045,.053);ring(gold,0,.468,0,.048,.006);
      rod(ink,[.27,.183,0],[.454,.368,0],.124,.065);rod(ink,[.43,.322,0],[.516,.405,0],.072,.057);
      ring(bronze,.513,.407,0,.057,.011);cyl(soot,.513,.408,0,.05,.006);
      line(ink,steps(40,u=>[.301*cos(pi*u),.322+.551*sin(pi*u),0]),.03,plain,40,10);
      for(let i=0;i<18;i++){
        const a=(.322+i*.019)*pi,b=a+.058;
        rod(i%3?pear:bronze,[.304*cos(a),.322+.551*sin(a),0],[.304*cos(b),.322+.551*sin(b),0],.043,.043,plain,9);
      }
    });
  });
  function saucer(){
    turn(porcelain,[[0,0],[.13,0],[.147,.022],[.236,.034],[.284,.066],[.284,.078],[.24,.059],[.136,.037],[0,.037]]);
    ring(cobalt,0,.073,0,.279,.009,plain);ring(gold,0,.056,0,.237,.005);ring(jade,0,.04,0,.155,.007,enamel);
  }
  function bowl(){
    turn(0xffffff,[[.086,0],[.104,0],[.105,.038],[.145,.059],[.177,.107],[.211,.217],[.233,.248],[.235,.258]],china,60);
    turn(porcelain,[[.235,.258],[.219,.257],[.196,.224],[.163,.114],[.136,.079],[.093,.05],[0,.046]],enamel,60);
    ring(gold,0,.259,0,.23,.006,brass,60);ring(cobalt,0,.039,0,.105,.007,plain);
    ring(cobalt,0,.234,0,.202,.003,plain,60);
  }
  at(.719,deck,.303,-.24,()=>{
    shadow(0,.002,0,.853);saucer();at(0,.037,0,0,bowl);
    at(.022,.286,.003,0,()=>{
      turn(celadon,[[0,0],[.207,0],[.207,.012],[.168,.043],[.088,.072],[.046,.074],[.045,.093],[.073,.142],[.052,.141],[.034,.094],[0,.091]]);
      ring(gold,0,.141,0,.069,.006);ring(cobalt,0,.02,0,.195,.006,plain);
    },-.081);
  });
  // The covered pot and its lipped gooseneck share an axis. The final point
  // of the spout is also the emission point of the stream.
  const px=-.465,pz=.554,cx=.406,cz=.954,cy=deck+.037;
  const mouth=new V(.602,.452,0),body=kiln.clone(),trim=enamel.clone();
  const foot=pivot(px,deck+.003,pz,()=>shadow(0,0,0,.98));
  const pot=pivot(px,deck,pz,()=>{
    turn(0xffffff,[[0,0],[.207,0],[.224,.028],[.224,.052],[.296,.09],[.351,.163],[.367,.239],[.357,.293],[.332,.351],[.29,.394],[.225,.426],[.205,.455],[0,.455]],body,72);
    for(const [r,y] of [[.222,.034],[.295,.088],[.221,.433],[.207,.456]])ring(gold,0,y,0,r,.009,brass,60);
    turn(0x319182,[[0,.46],[.229,.46],[.222,.479],[.154,.512],[.074,.537],[0,.538]],trim);
    ring(gold,0,.47,0,.225,.009);cyl(gold,0,.55,0,.055,.045,.036,brass);
    ball(0x49afa1,0,.594,0,.078,.059,.078,trim,28);ring(gold,0,.576,0,.074,.005);
    const handle=[[-.264,.367,0],[-.411,.457,0],[-.562,.449,0],[-.638,.348,0],[-.611,.22,0],[-.477,.125,0],[-.29,.136,0]];
    line(0x267668,handle,.041,trim,42,12);
    for(const [x,y] of [[-.293,.389],[-.321,.135]])ball(gold,x,y,0,.065,.06,.054,brass);
    const loop=new T.CatmullRomCurve3(handle.map(p=>new V(...p)));
    for(let j=0;j<13;j++){
      const k=.319+j*.03;rod(j%3?pear:gold,loop.getPoint(k).toArray(),loop.getPoint(k+.028).toArray(),.046,.046,plain,12);
    }
    const spout=new T.CatmullRomCurve3([new V(.25,.201,0),new V(.416,.238,0),new V(.511,.377,0),mouth]);
    const pipe=new T.TubeGeometry(spout,30,1,24,false),p=pipe.attributes.position;
    for(let i=0;i<=30;i++){
      const u=i/30,a=spout.getPointAt(u),r=.047+.091*(1-u)**2+.014*u**14;
      for(let j=0;j<=24;j++){
        const id=i*25+j,v=new V().fromBufferAttribute(p,id).sub(a).multiplyScalar(r).add(a);p.setXYZ(id,v.x,v.y,v.z);
      }
    }
    pipe.computeVertexNormals();add(0x319182,pipe,0,0,0,trim);
    const axis=spout.getTangent(1);
    rod(gold,mouth.clone().addScaledVector(axis,-.014).toArray(),mouth.toArray(),.059,.064,brass,28);
    rod(soot,mouth.toArray(),mouth.clone().addScaledVector(axis,.002).toArray(),.048,.049,plain,28);
  });
  shadow(cx,deck+.003,cz,.819);at(cx,deck,cz,0,saucer);
  let water,foam,ripple;
  const liquid=matte({roughness:.13,emissive:0x6e2702}),foamMat=basic(1.03);
  const cup=pivot(cx,cy,cz,()=>{
    bowl();
    water=pivot(0,0,0,()=>{
      cyl(0xffffff,0,-.004,0,1,.008,1,liquid,60);
      ring(0xe5a339,0,.001,0,.964,.014,brass,60);
      for(let i=0;i<3;i++)line(cream,steps(8,u=>{const a=3.77+.34*i+.21*u;return [.897*cos(a),.003,.897*sin(a)]}),.007,light,8,4);
      foam=pivot(0,.005,0,()=>{
        for(let j=0;j<6;j++)for(const s of sides){
          const v=.75-j*.086;
          line(cream,steps(12,u=>[s*v*sin(pi*u)*.78,.002,.65-v*1.6+.29*u+.19*sin(pi*u)]),.027,foamMat,12);
        }
        line(cream,[[0,0,-.733],[0,.004,.575]],.028,foamMat,5);
      });
      ripple=pivot(0,.004,0,()=>ring(cream,0,0,0,1,.026,light,36));
    });
  });
  // Twin caddies on a rotating stand. A hand mill comes to the front when
  // switching to coffee, and back to the tea tin when switching back.
  const sx=1.586,sz=.073;
  shadow(sx,top+.006,sz,1.586);cyl(rosewood,sx,.976,sz,.486,.106,.484,plain,52);ring(gold,sx,1.015,sz,.482,.008);
  let crank;
  const stand=pivot(sx,1.037,sz,()=>{
    cyl(elm,0,0,0,.472,.036,.462,plain,56);ring(gold,0,.022,0,.423,.006);
    at(-.133,.024,.188,.12,()=>caddy(vermillion),0,0,1.21);
    at(.165,.024,-.173,0,()=>{
      plank(elm,0,.173,0,.332,.346,.329,.027);
      for(const y of [.036,.337]){plank(rosewood,0,y,0,.364,.051,.362,.009);box(gold,0,y+.006,0,.366,.011,.364,0,brass)}
      for(const s of sides){plank(chestnut,0,.184,.173*s,.273,.186,.023);ball(gold,0,.184,s*.202,.037,.031,.034,brass)}
      turn(bronze,[[0,.36],[.114,.36],[.168,.435],[.187,.52],[.178,.528],[.161,.489],[0,.417]],brass,32);
      for(let j=0;j<35;j++){
        const a=j*2.4,r=.142*rand();ball(j%3?rosewood:chestnut,r*cos(a),.496+.044*rand(),r*sin(a),.028,.019,.023,plain,7);
      }
      cyl(gold,0,.557,0,.021,.221,.021,brass);
      crank=pivot(0,.661,0,()=>{
        line(gold,[[0,0,0],[.134,.031,0],[.233,.026,0]],.017,brass);ball(chestnut,.227,.071,0,.039,.071,.039,enamel);
      });
    });
  });
  // Mooncakes, early tangerines, a bamboo scoop and a tiny
  // resting rabbit cast in unglazed clay beside the draining slots.
  at(-1.642,top,.796,0,()=>{
    shadow(0,.004,0,1.344);turn(jade,[[0,0],[.285,0],[.413,.039],[.476,.098],[.458,.115],[.319,.059],[0,.052]]);
    ring(gold,0,.112,0,.459,.009);
    for(const [x,z,col] of [[.153,.118,0xf2a848],[-.183,.09,0xf5c66a],[.03,-.168,0xb6c57a]])at(x,.056,z,0,()=>{
      cyl(col,0,.073,0,.125,.147,.133);cyl(col,0,.149,0,.129,.021,.121);
      for(let i=0;i<14;i++){
        const a=i*tau/14;cyl(col,.119*sin(a),.073,.119*cos(a),.034,.145,.031,plain,8);
      }
      ring(0xb36023,0,.162,0,.106,.006,plain,28);
      for(let i=0;i<6;i++)at(0,0,0,tau*i/6,()=>ball(0xffd888,0,.161,.051,.018,.012,.039,plain,9));
      ball(vermillion,0,.166,0,.016,.013,.016);
    });
    for(let i=0;i<2;i++){
      const x=-.304+i*.215;ball(0xff7c17,x,.186,-.194,.117,.111,.119,enamel,20);blade([x,.286,-.193],[x-.154,.294,-.075],.044,0x559237);
    }
  });
  at(1.536,top+.018,.832,-.524,()=>{
    shadow(0,0,0,.916,.301);plank(pear,-.102,.02,0,.445,.034,.193,.015);
    for(const s of sides)plank(pear,-.102,.041,s*.094,.446,.087,.027,.011);
    plank(pear,.277,.041,0,.396,.052,.095,.024);
    for(let i=0;i<66;i++)ball(pick([0x3d5222,0x596630,0x88883b]),-.209+rand()*.269,.047+rand()*.043,rand()*.128-.064,.038,.009,.01,plain,6);
  });
  at(-.749,deck,1.017,.36,()=>{
    shadow(0,.002,0,.501);ball(0xdc793f,0,.078,0,.137,.089,.119,enamel,20);
    ball(0xffb463,.076,.148,.038,.109,.098,.094,enamel,20);ball(cream,-.125,.116,-.042,.048);
    for(const s of sides){
      at(.056+s*.044,.203,.04,0,()=>{
        ball(0xf0904b,0,.057,0,.036,.091,.03,enamel);ball(0xffc29c,0,.064,.014,.022,.066,.022,enamel);
      },.371-.244*s,-.641);
      ball(soot,.083+.05*s,.148,.118,.011);ball(cream,.084+s*.019,.124,.126,.025,.023,.015);
      ball(cream,.074*s,.029,.09,.047,.029,.039);
    }
    ball(0x8d3a23,.082,.135,.146,.008);
  });
  bake();

  // Animate a tube in place. Each ring follows the accelerating stream and
  // the last one sits just below the surface, even as the bowl fills up.
  const jetMesh=new T.CylinderGeometry(1,1,1,10,24,true),jetPoints=jetMesh.attributes.position;
  const jet=new T.Mesh(jetMesh,new T.MeshStandardMaterial({roughness:.17}));
  jet.frustumCulled=false;scene.add(jet);
  const nozzle=new V();
  function stream(t,flow){
    jet.visible=flow>.001;if(!jet.visible)return;
    pot.updateMatrix();nozzle.copy(mouth).applyMatrix4(pot.matrix);
    const depth=nozzle.y-cy-water.position.y+.004;
    for(let i=0;i<=24;i++){
      const u=i/24,r=.023*flow*(1-.36*u+.048*sin(24*u-18*t));
      for(let j=0;j<=10;j++){
        const a=tau*j/10;
        jetPoints.setXYZ(i*11+j,mix(nozzle.x,cx,u)+r*sin(a),nozzle.y-depth*u*(.18+.82*u),mix(nozzle.z,cz,u)+r*cos(a));
      }
    }
    jetPoints.needsUpdate=true;jetMesh.computeVertexNormals();
    ripple.scale.setScalar(.16+.563*(t*3.15%1));
  }

  // Vapour ribbons taper to nothing at both ends. Two banks of soft sunbeams
  // move slowly past the back of the kettle and the front face of the tray.
  const steamMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{time:{value:0},warmth:{value:1}},
    vertexShader:`varying vec2 v;uniform float time;
      void main(){v=uv;vec3 p=position;float a=time*1.74+modelMatrix[3].x*37.;
      p.x+=v.y*(.115+.119*sin(a-v.y*9.)+.043*sin(v.y*16.-a*.73));
      p.x*=.32+v.y;p.z+=.08*sin(a*.67+v.y*6.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 v;uniform float time,warmth;
      void main(){float d=(v.x-.5)*2.;float k=exp(-4.*d*d)*(.8+.2*sin(v.y*12.-time*2.));
      gl_FragColor=vec4(1.,.91,.76,k*pow(max(0.,sin(3.14159*v.y)),.8)*warmth);}`});
  const vapor=(parent,x,y,z,k)=>{
    const m=new T.Mesh(new T.PlaneGeometry(.15,.86,1,32).translate(0,.43,0),steamMat);
    m.position.set(x,y,z);m.scale.setScalar(k);parent.add(m);return m;
  };
  vapor(scene,-1.144,1.863,-.386,1.12);vapor(scene,-1.181,1.861,-.361,.79);
  vapor(pot,-.022,.514,0,.91);vapor(pot,.063,.5,.024,.72);
  const wisps=[vapor(cup,.037,.197,0,.81),vapor(cup,-.073,.199,.03,.67)];
  const rays=new T.Mesh(new T.PlaneGeometry(4.42,4.01),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:{value:0},amount:{value:1}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float time,amount;void main(){
      float x=v.x+v.y*.63-.8+.023*sin(time*.29);
      float f=exp(-x*x*20.)*(.44+.23*sin(27.*x)+.19*sin(61.*x)+.119*cos(132.*x));
      gl_FragColor=vec4(vec3(1.,.732,.34)*amount,f*sin(v.y*3.14159)*smoothstep(0.,.16,min(v.x,1.-v.x)));}`
  }));
  rays.rotation.x=-.72;rays.position.set(-.264,2.002,-.74);scene.add(rays);
  const flecks=Float32Array.from({length:249},(_,i)=>(rand()-.5)*[4.84,2.36,2.57][i%3]);
  const moteGeometry=new T.BufferGeometry();moteGeometry.setAttribute('position',new T.BufferAttribute(flecks,3));
  const motes=new T.Points(moteGeometry,new T.PointsMaterial({map:soft,color:0xffda83,size:.032,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));scene.add(motes);

  const hemi=new T.HemisphereLight(0xfff3e8,0xffc8a5,1.3),sun=new T.DirectionalLight(0xffedc9,3.36),fillLight=new T.DirectionalLight(0xffeed6,.85);
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.autoUpdate=false;
  sun.shadow.normalBias=.006;sun.shadow.bias=-.00018;
  Object.assign(sun.shadow.camera,{left:-4.51,right:4.51,bottom:-3.67,top:3.67,near:.1,far:14});sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.set(.51,.64,.56);fillLight.position.set(2,3,4);scene.add(sun,sun.target,hemi,fillLight);
  function point(x,y,z,color,power,reach){const p=new T.PointLight(color,power,reach,2);p.position.set(x,y,z);scene.add(p);return p}
  const left=point(-2.56,2.403,-1.18,0xff9440,3.12,4.1),right=point(2.716,2.51,-1.426,0xffb64e,3.64,4.8),
    coals=point(-1.664,1.384,.014,0xff500b,.356,1.6),bounce=point(-.511,2.53,-1.846,0xffefcd,4.1,5.7),
    near=point(.81,2.474,2.05,0xffbd76,.71,4.2);
  const spots={pour:[px,1.554,pz],drink:[cx,1.341,cz],blend:[1.512,1.529,.165],blind:[1.34,2.565,-2.04]};
  const labels={pour:'斟茶',drink:'品茶',blend:'换咖啡',blind:'放帘'};
  function resize(aspect){
    camera.aspect=aspect;camera.zoom=1;
    const narrow=ease((1.28-aspect)/.86);
    camera.fov=max(42,min(81,Math.atan((.585-.19*narrow)/aspect)*360/pi));
    camera.position.set(.175*(1-narrow),2.49+1.12*narrow,4.06+1.004*narrow);
    target.set(0,1.595-.05*narrow,-.144);camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  let closed=false,blindTime=-5,fromBlind=0,coffee=false,turnTime=-6,initialTurn=0;
  let start=-9,mode='',startFill=.64,level=.64,pending='',lastT=0,lastHour=-5,wasMoving=true;
  function act(id,t=lastT){
    if(id==='blind'){
      fromBlind=clamp((3.419-roller.position.y)/2.04);closed=!closed;blindTime=t;
      labels.blind=closed?'卷帘':'放帘';return;
    }
    if(!['drink','blend','pour'].includes(id))return;
    if(mode){pending=id;return}
    if(id==='blend'){
      initialTurn=stand.rotation.y;coffee=!coffee;turnTime=t;
      labels.blend=coffee?'换茶':'换咖啡';labels.pour=coffee?'倒咖啡':'斟茶';labels.drink=coffee?'喝咖啡':'品茶';
    }
    start=t;startFill=level;mode=id;
    if(mode==='drink'&&level<.02){mode='pour';pending='drink'}
    if(mode==='pour'&&level>.96){mode='drink';pending='pour'}
  }
  const raised=new V(),tip=new V();
  function serve(t){
    const dt=t-start,drinking=mode==='drink',switching=mode==='blend';
    const u=dt-(switching?.75:0),pouring=mode&&!drinking;
    const lift=pouring?ease(u/.77)*(1-ease((u-2.11)/.79)):0;
    const tilt=pouring?ease((u-.41)/.52)*(1-ease((u-1.986)/.55)):0;
    const flow=pouring?ease((u-.8)/.21)*(1-ease((u-1.921)/.231)):0;
    const sip=drinking?ease(dt/.75)*(1-ease((dt-1.382)/.83)):0;
    const tipped=drinking?ease((dt-.61)/.49)*(1-ease((dt-1.2)/.38)):0;
    const swap=ease((t-turnTime)/1.42),dark=coffee?swap:1-swap;
    stand.rotation.y=initialTurn+pi*swap;crank.rotation.y=swap*tau*4;
    if(turnTime<0)stand.rotation.y=0;
    body.color.setRGB(1+.52*dark,1-.67*dark,1-.83*dark);trim.color.copy(body.color);
    jet.material.color.setRGB(.938-.804*dark,.336-.302*dark,.036-.022*dark);
    jet.material.emissive.setRGB(.438-.393*dark,.114-.095*dark,.008);
    liquid.color.setRGB(.864-.795*dark,.291-.272*dark,.021-.014*dark);
    liquid.emissive.setRGB(.276-.24*dark,.074-.065*dark,.002);
    pot.rotation.z=-.861*tilt;tip.copy(mouth).applyQuaternion(pot.quaternion);
    raised.set(cx-.057-tip.x,2.061+.045*sin(pi*lift),cz);
    pot.position.set(px,deck,pz).lerp(raised,lift);foot.visible=lift<.19;
    // Bring the lip to the viewer, keeping the tea below the near edge as
    // the bowl tips. The saucer stays on the wood throughout the sip.
    cup.position.set(cx-.371*sip,cy+.807*sip,cz+1.786*sip);
    cup.rotation.x=.483*tipped;cup.rotation.y=-.397*sip;
    if(drinking)level=startFill*(1-ease((dt-.643)/.51));
    else if(pouring)level=mix(startFill*(switching?1-ease(dt/.71):1),1,ease((u-.856)/1.31));
    water.visible=level>.003;water.position.y=.054+.167*level;
    const radius=level<.36?.102+.166*level:.161+.053*(level-.36);
    water.scale.set(radius,1,radius);foam.visible=dark>.68&&level>.16;foam.scale.y=.128;
    if(!ripple.visible&&flow>.06)effect?.('pour');
    ripple.visible=flow>.06;stream(t,flow);
    wisps.forEach((w,i)=>{w.visible=level>.02;w.scale.setScalar((i?.61:.83)*(.47+.54*level+.325*flow))});
    const duration=drinking?2.22:switching?3.66:2.91;
    if(mode&&dt>=duration){
      mode='';if(pending){const next=pending;pending='';act(next,start+duration);serve(t)}
    }
  }
  function update(t,night=0,hour=12){
    lastT=t;const n=night,dusk=clamp(1-abs(abs(hour-12)-5.84)/2.35);
    const delta=t-blindTime,q=mix(fromBlind,closed?1:0,ease(delta/1.62));
    const length=.301+2.04*q;
    curtain.scale.y=length;roller.position.y=shadeTop-length;roller.rotation.x=-length*9;
    weave.repeat.y=length/2.42;weave.offset.y=1-weave.repeat.y;
    pull.rotation.z=.041*sin(1.73*t)+.338*sin(6.24*delta)*sin(pi*clamp(delta/1.75));
    pull.position.y=2.669-.188*sin(pi*clamp(delta/.98));
    grove.rotation.z=.024*sin(.812*t)+.009*sin(2.02*t);
    boats.forEach((boat,i)=>{
      boat.position.x=i?1.3+2.14*sin(t*.065+.2):1.913*sin(t*.05-.345)-.249;
      boat.position.y=(i?1.931:1.597)+.011*sin(t*2+i);boat.rotation.z=.019*sin(t*1.76+i);
    });
    glints.forEach((m,i)=>m.opacity=.503+.36*sin(t*(i?2.81:1.99)+3*i));
    nightMix.value=n;sky.color.setRGB(1.38+.56*dusk-.22*n,1.32-.34*dusk-.16*n,1.21-.65*dusk+.19*n);
    hull.color.setScalar(1.02-.38*n);silk.color.setRGB(.878+.14*dusk-.69*n,.79-.24*dusk-.588*n,.691-.35*dusk-.347*n);
    steamMat.uniforms.time.value=t;steamMat.uniforms.warmth.value=.263-.13*n;
    rays.material.uniforms.time.value=t;rays.material.uniforms.amount.value=(.303+.16*dusk)*(1-.92*n)*(1-q);
    motes.position.set(.164*sin(.35*t),2.2+.236*sin(.57*t),-.26+.216*cos(.44*t));
    motes.material.opacity=.76-.33*n+.154*sin(t*1.69);
    serve(t);
    const moving=!!mode||delta<1.78;
    if(abs(hour-lastHour)>.025||moving||wasMoving){
      sun.position.set(-2.019+.935*sin(hour*pi/12),4.274-1.126*dusk,-4.26);
      sun.shadow.needsUpdate=true;lastHour=hour;
    }
    wasMoving=moving;
    const tint=(out,base,dawn,moon)=>out.setHex(base).lerp(rgb.setHex(dawn),dusk).lerp(rgb.setHex(moon),n);
    tint(hemi.color,0xfff6ec,0xffe0c0,0xa6c9ed);tint(hemi.groundColor,0xffc5a2,0xffad83,0x987181);
    tint(sun.color,0xffefc5,0xffad5d,0x7dc3ff);tint(bounce.color,0xfff3d4,0xffbd6f,0x65b8ea);
    hemi.intensity=1.22-.63*n-.15*q;sun.intensity=(3.69-2.47*n)*(1-.86*q);
    bounce.intensity=(5.12-.69*n)*(1-.77*q);fillLight.intensity=.948-.54*n;
    left.intensity=3.037+2.29*n;right.intensity=2.863+2.45*n;near.intensity=.916+1.56*n+.47*q;
    const flicker=1+.074*sin(t*8)+.042*sin(t*15.93);
    coals.intensity=.432*flicker;fire.color.setScalar(3.1*flicker);paper.color.setScalar(1.57+.24*n);
  }
  resize(innerWidth/innerHeight);update(0,0,12);
  const targets={pour:[pot],drink:[cup],blend:[stand],blind:[curtain,roller,pull]};
  return {scene,camera,target,spots,targets,labels,resize,update,act};
};
