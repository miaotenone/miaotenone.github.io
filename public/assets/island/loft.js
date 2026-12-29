// The sound room • upstairs at Northstar. Units are local to the attic.
window.makeLoft = function (T) {
  'use strict';
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(39,1,.04,48), V = T.Vector3;
  const {sin,cos,abs,max,min,pow,sqrt,PI:pi}=Math, tau=2*pi, sides=[-1,1];
  const sat=x=>max(0,min(1,x)), smooth=x=>sat(x)**2*(3-2*sat(x));
  let seed=59731;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647, pick=a=>a[Math.floor(rnd()*a.length)];
  const ink=0x182234, bronze=0x564131, dark=0x392421, oak=0x905739, ash=0xbb8452, walnut=0x69412f,
        brass=0xd6ab62, gold=0xffda89, milk=0xfff7dd, oat=0xe8c9a0, moss=0x7c9982, jade=0x376b65,
        pine=0x1c4542, lake=0x34617a, clay=0xac4131, paper=0xffe2a6;
  const spines=[0x7a3934,0x366773,0x20394c,0xd69455,0xc5704d,0xc3c1a3,0x5c837a,0xc89c78,0xf6e5b9];
  scene.background=new T.Color(ink);

  // A tiny print shop for oak, jacquard, record jackets and the changing sky.
  function texture(w,h,paint,repeat=false){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    if(paint)paint(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
    return t;
  }
  function fill(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function dot(g,c,x,y,r,h=r){g.beginPath();g.ellipse(x,y,r,h,0,0,tau);g.fillStyle=c;g.fill()}
  function path(g,c,pts,w=0){
    g.beginPath();for(const p of pts)g.lineTo(...p);
    if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke()}else{g.fillStyle=c;g.fill()}
  }
  function gradient(g,y,b,colors){
    const m=g.createLinearGradient(0,y,0,b);colors.forEach((v,i)=>m.addColorStop(i/(colors.length-1),v));return m;
  }
  function halo(g,x,y,r,c){
    const m=g.createRadialGradient(x,y,0,x,y,r);m.addColorStop(0,c);m.addColorStop(1,'transparent');dot(g,m,x,y,r);
  }
  function fleck(g,w,h,n,a=.08){
    g.globalAlpha=a;for(let i=0;i<n;i++)fill(g,rnd()<.5?'#452630':'#fffbea',w*rnd(),h*rnd(),rnd()*3+.5,1+rnd());g.globalAlpha=1;
  }
  const grain=texture(512,256,(g,w,h)=>{
    fill(g,'#fff6e9',0,0,w,h);
    for(let j=0;j<272;j++){
      const y=rnd()*h,f=y*.11;
      path(g,pick(['#8d45241a','#50212725','#fffafa52','#c8753423']),Array.from({length:65},(_,i)=>{
        const a=i*tau/64;return [i*8,y+3*sin(a+f)+1.6*cos(2*a-f*.32)+2.7*sin(3*a)*sin(f)];
      }),rnd()*2+.4);
    }
    fleck(g,w,h,12000);
  },true);
  const linen=texture(192,192,(g,w,h)=>{
    fill(g,'#fffdf7',0,0,w,h);
    for(let i=0;i<w;i+=4){fill(g,'#4a38401f',i,0,1,h);fill(g,'#48243421',0,i,w,1)}
    fleck(g,w,h,7400,.12);
  },true);
  const soft=texture(128,128,g=>{
    const t=g.createRadialGradient(64,64,0,64,64,64);
    for(const [u,a] of [[0,1],[.21,.83],[.49,.42],[.73,.11],[1,0]])t.addColorStop(u,`rgba(255,255,255,${a})`);
    fill(g,t,0,0,128,128);
  });
  const matte=(map=null,o={})=>new T.MeshStandardMaterial({map,vertexColors:true,roughness:.85,...o});
  const basic=(s=1,o={})=>new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(s,s,s),...o});
  const solid=matte(),wood=matte(grain,{roughness:.56}),metal=matte(null,{roughness:.32,metalness:.32,emissive:0x291500}),
        fabric=matte(linen,{side:T.DoubleSide}),leaf=matte(null,{side:T.DoubleSide}),
        lit=basic(2.4),lampSilk=basic(2),indicator=basic(1),shade=basic(1,{map:soft,transparent:true,opacity:.84,depthWrite:false}),
        bloom=basic(1,{map:soft,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),lampBloom=bloom.clone();

  // Flatten each material into one indexed mesh. The record, tonearm and
  // clock hands have local axes; the joinery shares a single draw.
  let frame=new T.Matrix4(),parent=scene,rise=0;
  const batches=new Map(), p=new V(),n=new V(),rgb=new T.Color();
  function at(x,y,z,yaw,fn,roll=0,pitch=0,s=1){
    const before=frame, local=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    frame=frame.clone().multiply(local.scale(new V(s,s,s)).setPosition(x,y,z));fn();frame=before;
  }
  function pivot(x,y,z,fn){
    const before=frame,group=parent,anchor=new T.Group(),obj=new T.Group();
    anchor.applyMatrix4(frame);group.add(anchor);anchor.add(obj);obj.position.set(x,y,z);
    parent=obj;frame=new T.Matrix4();fn();frame=before;parent=group;return obj;
  }
  function put(c,g,x=0,y=0,z=0,m=solid,tint){
    const key=parent.id+':'+m.id;
    if(!batches.has(key))batches.set(key,{parent,m,P:[],N:[],C:[],U:[],I:[]});
    const {P,N,C,U,I}=batches.get(key),{position,normal,uv}=g.attributes,start=P.length/3;
    rgb.set(c);
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);
      const k=tint?tint(p,n,i):1;
      p.x+=x;p.y+=y;p.z+=z;p.applyMatrix4(frame);n.transformDirection(frame);
      if(rise){p.y+=rise*(p.z-1.42);n.z-=rise*n.y;n.normalize()}
      P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);C.push(rgb.r*k,rgb.g*k,rgb.b*k);
      if(m.map)U.push(uv.getX(i),uv.getY(i));
    }
    if(g.index)for(const i of g.index.array)I.push(i+start);
    else for(let i=0;i<position.count;i++)I.push(start+i);
  }
  function bake(){
    for(const {parent,m,P,N,C,U,I} of batches.values()){
      const g=new T.BufferGeometry();g.setIndex(I);
      for(const [name,a,size] of [['position',P,3],['normal',N,3],['color',C,3],['uv',U,2]])
        if(a.length)g.setAttribute(name,new T.Float32BufferAttribute(a,size));
      const obj=new T.Mesh(g,m);obj.receiveShadow=!m.isMeshBasicMaterial;
      obj.castShadow=obj.receiveShadow&&m!==metal&&m!==leaf;
      if(m===shade)obj.renderOrder=-1;
      parent.add(obj);
    }
    batches.clear();
  }
  function box(c,x,y,z,w,h,d,r=0,m=solid){
    r=min(r,w*.495,h*.495,d*.495);
    const seg=r>.06?5:r?3:1,g=new T.BoxGeometry(w,h,d,seg,seg,seg);
    if(r||m.map){
      const {position,normal,uv}=g.attributes,k=[w/2,h/2,d/2],axis=[0,1,2].sort((a,b)=>k[b]-k[a]),a=rnd();
      for(let i=0;i<position.count;i++){
        p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);
        if(m.map){
          const [u,v,t]=axis,scale=m===wood?.42:1.37;
          uv.setXY(i,a+scale*(p.getComponent(u)+abs(n.getComponent(u))*p.getComponent(v)),a+scale*1.75*(p.getComponent(v)+p.getComponent(t)));
        }
        if(!r)continue;
        for(const j of axis){const f=p.getComponent(j)/k[j];n.setComponent(j,Math.sign(f)*max(0,abs(f)*seg-1))}
        n.normalize();normal.setXYZ(i,n.x,n.y,n.z);
        for(const j of axis)p.setComponent(j,Math.sign(p.getComponent(j))*(k[j]-r)+r*n.getComponent(j));
        position.setXYZ(i,p.x,p.y,p.z);
      }
    }
    put(c,g,x,y,z,m,(p,n)=>.91+.18*p.y/h+.025*n.y);
  }
  const plank=(c,x,y,z,w,h,d,r=.015)=>box(c,x,y,z,w,h,d,r,wood);
  function oval(c,x,y,z,a,b=a,d=a,m=solid,res=16){
    put(c,new T.SphereGeometry(1,res,max(5,res*.66|0)).scale(a,b,d),x,y,z,m,p=>.87+.13*p.y/b);
  }
  function cyl(c,x,y,z,r,h,t=r,m=solid,q=24){put(c,new T.CylinderGeometry(t,r,h,q),x,y,z,m)}
  function disc(c,x,y,z,r,h,m=solid,q=32){put(c,new T.CylinderGeometry(r,r,h,q).rotateX(pi/2),x,y,z,m)}
  function ring(c,x,y,z,r,w,up=false,m=metal,q=36){
    const g=new T.TorusGeometry(r,w,6,q);if(up)g.rotateX(pi/2);put(c,g,x,y,z,m);
  }
  function rod(c,a,b,r,t=r,m=solid,q=8){
    const mid=new V(...a),axis=new V(...b).sub(mid),g=new T.CylinderGeometry(t,r,axis.length(),q);
    mid.addScaledVector(axis,.5);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize()));
    put(c,g,mid.x,mid.y,mid.z,m);
  }
  const samples=(length,fn)=>Array.from({length:length+1},(_,i)=>fn(i/length));
  function line(c,pts,r,m=solid,q=16,s=6){
    put(c,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new V(...p))),q,r,s),0,0,0,m);
  }
  function sheet(c,m,w,h,fn,light,uScale=1,vScale=1){
    const P=[],I=[],U=[],g=new T.BufferGeometry();
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const u=i/w,v=j/h,a=j*(w+1)+i,b=a-w-1;
      P.push(...fn(u,v));U.push(u*uScale,(1-v)*vScale);if(i*j)I.push(b-1,a-1,b,b,a-1,a);
    }
    g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));
    g.setIndex(I);g.computeVertexNormals();put(c,g,0,0,0,m,light?(_,__,i)=>light((i%(w+1))/w,Math.floor(i/(w+1))/h):null);
  }
  function card(m,x,y,z,w,h,up=false,c=0xffffff){
    const g=new T.PlaneGeometry(w,h);if(up)g.rotateX(-pi/2);put(c,g,x,y,z,m);
  }
  function shadow(x,y,z,w,d,up=true){card(shade,x,y,z,w,d,up,0x1c1022)}
  function aura(x,y,z,r,c=0x884308,m=bloom){card(m,x,y,z,r,r,false,c)}
  function star(x,y,z,r,c=gold,m=metal){
    const pts=Array.from({length:16},(_,i)=>{const a=i*tau/16,k=i%2?.18:i%4?.52:1;return new T.Vector2(sin(a)*r*k,cos(a)*r*k*1.35)});
    put(c,new T.ExtrudeGeometry(new T.Shape(pts),{bevelEnabled:false,depth:.01}),x,y,z,m);
  }

  // A panoramic matte beyond the glass. Reuse the same cloud and coast seeds
  // at every time of day, including during the clock's dawn/dusk transitions.
  const skyMap=texture(1920,1024),sky=basic(1,{map:skyMap}),skyCtx=skyMap.image.getContext('2d');
  // Two banks of very thin reflected highlights twinkle out of phase. Keep
  // the painted water cached even while the room is animating.
  const glints=[bloom.clone(),bloom.clone()],sparkle=bloom.clone();
  const trail=pivot(0,0,0,()=>{
    for(let j=0;j<44;j++){
      const x=(rnd()+rnd()-1)*.683,y=1.099+rnd()*.94,r=.084+.217*rnd(),m=glints[j%2];
      card(m,x,y,-4.133,r,.028,false,0xdbe6ed);
      if(j%5===0)card(m,x,y,-4.131,.026,.109,false,0xfff0c1);
    }
  });
  for(const [x,y] of [[-2.319,2.958],[-1.621,3.671],[-.43,3.05],[.55,3.465],[1.45,3.846],[2.661,2.712]]){
    card(sparkle,x,y,-4.134,.05,.164,false,0xffeccd);card(sparkle,x,y,-4.135,.114,.049,false,0xfdeace);
  }
  let lastSky=-1;
  function sea(hour,night,dusk){
    const key=Math.round(hour*24)*128+Math.round(100*night);if(key===lastSky)return;lastSky=key;
    const g=skyCtx,W=1920,H=1024,seaY=687,N=night**1.5;
    const mix=(a,b,c)=>{
      const f=i=>Math.round(((a>>i&255)*(1-dusk)+(b>>i&255)*dusk)*(1-N)+(c>>i&255)*N);
      return `rgb(${f(16)},${f(8)},${f(0)})`;
    };
    fill(g,gradient(g,116,seaY,[mix(0x236e82,0x3e5682,0x071a2c),mix(0x569ea9,0x778fbc,0x102e49),
      mix(0x89c6c2,0xf19d91,0x164664),mix(0xc6e1d4,0xffc78d,0x476e84),mix(0xffefd1,0xffeda7,0xb6a1be)]),0,0,W,H);
    seed=27635;
    const sx=787+60*sin((hour-12)*pi/12),sy=413+192*dusk*(1-N)+16*N;
    trail.position.x=(sx-W*.5)*11.25/W;
    if(night>0){
      g.globalAlpha=N*.28;
      for(let i=0;i<130;i++){
        const x=rnd()*W,y=650-.3*x+sin(x*.006)*38+(rnd()+rnd()-1)*100;
        halo(g,x,y,35+136*rnd(),i%2?'#9483d434':'#66cefe43');
      }
      for(let i=0;i<2300;i++){
        const x=rnd()*W,y=i%2?rnd()*678:650-.3*x+sin(x*.006)*38+(rnd()+rnd()-1)*159,r=.42+rnd()**4*2.03;
        g.globalAlpha=N*(.34+.66*rnd())*sat((661-y)/170);
        dot(g,i%5?'#fff8d7':'#8bd7ff',x,y,r);
        if(r>2.25){halo(g,x,y,14,'#d0eaff99');path(g,'#fff6cb',[[x,y-8],[x+1,y-1],[x+6,y],[x+1,y+1],[x,y+8],[x-1,y+1],[x-6,y],[x-1,y-1]])}
      }
      g.globalAlpha=1;
    }
    g.globalCompositeOperation='screen';
    halo(g,sx,sy,335,N>.6?'#7cd0ff62':'#ffeb9d9c');halo(g,sx,sy,150,N>.6?'#cdedff8c':'#fff9c091');
    g.globalCompositeOperation='source-over';
    const radius=62-8*N;
    dot(g,mix(0xfffeda,0xfff2b4,0xfff9d9),sx,sy,radius);
    if(night>0){
      g.save();g.clip();g.globalAlpha=smooth((N-.21)/.79);
      for(let k=0;k<68;k++){
        const a=k*2.4,l=rnd()*radius;
        dot(g,'#929cbc21',sx+cos(a)*l,sy+sin(a)*l,2+rnd()**3*11);
      }
      g.restore();
    }
    seed=88112;
    // Stacked, sun-rimmed banks of maritime cumulus.
    for(let j=0;j<29;j++){
      const x=rnd()*2050-170,y=274+rnd()*380,k=(.43+1.13*rnd())*(.5+.5*abs(x-728)/680);
      const alpha=(.52+.44*rnd())*sat((Math.hypot((x+96*k-sx)*.48,y-sy)-64)/70);
      const masses=[];
      for(let i=0;i<20;i++){
        const u=i/19,l=sin(pi*u),r=k*(6+(17+24*rnd())*l);
        masses.push([x+315*k*u,y-k*(l*15+rnd()*13+9*sin(10*u+j)),r*1.32,r*(.44+.45*rnd())]);
      }
      g.globalAlpha=alpha;
      for(const [px,py,a,b] of masses)dot(g,mix(0xfff9e8,0xffe8ac,0x6c97c1),px,py-2*k,a,b);
      const wash=gradient(g,y-55*k,y+24*k,[mix(0xfffdf3,0xffd592,0x567cad),mix(0xfff6e6,0xf59d7c,0x364f87),mix(0xbee5fe,0xc47b85,0x263e70)]);
      for(const [px,py,a,b] of masses)dot(g,wash,px,py,a,b);
      g.globalAlpha=alpha*.65;
      for(let i=0;i<10;i++)dot(g,wash,x+k*rnd()*310,y+(.5-rnd())*31*k,k*rnd()*113,1+rnd()*2.9);
    }
    g.globalAlpha=1;
    if(N>0){
      const dipper=[[997,349],[1045,365],[1083,400],[1131,411],[1189,397],[1177,456],[1127,455],[1131,411]];
      g.globalAlpha=N;path(g,'#ffdfa48c',dipper,2);
      for(const [x,y] of dipper.slice(0,7)){halo(g,x,y,21,'#ffc982bf');dot(g,'#ffefb3',x,y,4.6)}
      g.globalAlpha=1;
    }
    fill(g,gradient(g,seaY,H,[mix(0x9dd4c2,0xffcb94,0x7093bc),mix(0x459e92,0xb27e85,0x2a5e96),mix(0x185e62,0x655574,0x153661)]),0,seaY,W,H-seaY);
    for(let i=0;i<4500;i++){
      const y=rnd(),x=rnd()*W;g.globalAlpha=.08+.36*rnd();
      dot(g,i%3?'#142953':'#eafcfa',x,seaY+y*343,2+rnd()*33*(.23+y),.48+rnd()*1.31);
    }
    for(let i=0;i<900;i++){
      const y=rnd(),x=sx+(rnd()+rnd()-1)*(80+y*180);g.globalAlpha=.25+.7*rnd();
      dot(g,N>.5?'#dbfaff':'#fffac3',x,seaY+2+y*335,rnd()*19+2,.84+rnd()*1.49);
    }
    const cliffs=[mix(0x85afc9,0xe18a7b,0x516392),mix(0x5d91ac,0x9e6976,0x324f7b),mix(0x367481,0x664e64,0x1c3155),mix(0x234c59,0x423549,0x101f40)];
    g.globalAlpha=1;
    for(const s of sides)for(let j=0;j<4;j++){
      const x=s<0?0:W,w=(s<0?724:1011)-j*124,y=691+11*j*j;
      const h=u=>(1-u)**.61*(139+42*sin(u*17+j*8)+31*sin(26*u+s+j*2)+16*sin(u*48+j));
      const pts=samples(191,u=>[x-s*w*u,y-h(u)-rnd()*7]);
      dot(g,'#d7edfff0',x-s*w/2,y,w*.51,1.8);path(g,cliffs[j],[[x,y],...pts,[x-s*w,y]]);
      if(j>=2){
        for(let i=0;i<168;i++){
          const u=rnd()*.83,X=x-s*w*u,Y=y-h(u),b=7+rnd()*21;
          path(g,cliffs[j],[[X-6,Y+4],[X,Y-b],[X+7,Y+5]]);
        }
        for(let i=0;i<65;i++){
          const u=rnd()*.88,X=x-s*w*u,Y=y-3-rnd()*h(u)*.57;
          fill(g,mix(0xf0d6ae,0xffb678,0xffcf75),X,Y,3+rnd()*6,2+rnd()*5);
          if(night>.4){halo(g,X,Y,12,'#ffaf4f99');dot(g,'#ffcc7a83',X,y+3+rnd()*28,rnd()*10+1,1)}
        }
      }
    }
    seed=5619;
    // White gables and black tile roofs reflected across the eastern bank.
    const tile=mix(0x284744,0x433640,0x122739),plaster=mix(0xf8edcf,0xe7b178,0x80a2ac);
    path(g,tile,[[1034,697],[1158,657],[1282,619],[1422,637],[1489,743],[1124,726]]);
    for(let i=0;i<8;i++){
      const x=1037+i*54,y=699+i*5,h=24+42*rnd();
      fill(g,plaster,x,y-h,61,h);fill(g,tile,x,y-3,61,5);
      path(g,tile,[[x-9,y-h+3],[x+7,y-h-22],[x+45,y-h-22],[x+67,y-h+3]]);
      path(g,tile,[[x-13,y-h-4],[x+12,y-h+2],[x+45,y-h+2],[x+71,y-h-5]],5);
      for(let j=0;j<3;j++)fill(g,N>.5?'#ffd07b':tile,x+7+j*16,y-h+9,9,14);
      fill(g,tile,x+29,y-18,12,18);
      for(let j=0;j<7;j++)dot(g,N>.5?'#173841':'#376856',x+6*rnd(),y-17*rnd(),4+8*rnd());
      for(let j=0;j<15;j++)dot(g,N>.5?'#ffcd7d8a':'#ffefd893',x+rnd()*54,y+5+rnd()*41,4+rnd()*9,1);
    }
    for(let i=0;i<4;i++){
      const w=104-i*12,y=610-42*i;
      fill(g,mix(0xcc7650,0xae4a31,0x743e38),1288-w*.31,y,w*.62,43);
      fill(g,tile,1288-w*.39,y+28,w*.78,5);
      for(let j=-1;j<=1;j++)fill(g,N>.5?'#ffc765':plaster,1284+j*w*.18,y+11,9,14);
      g.beginPath();g.moveTo(1288-w*.63,y-6);g.quadraticCurveTo(1266,y+3,1288,y-39);g.quadraticCurveTo(1310,y+3,1288+w*.63,y-6);g.lineTo(1288+w*.35,y+7);g.lineTo(1288-w*.35,y+7);g.fillStyle=tile;g.fill();
    }
    fill(g,tile,1286,429,4,29);
    for(const [x,y,k] of [[603,775,.91],[1070,720,.54],[1162,800,1.16]]){
      g.save();g.translate(x,y);g.scale(k,k);
      const sail=mix(0xfffce9,0xffdfa2,0xa6cbed);
      dot(g,tile,-7,-6,19,16);fill(g,tile,13,-45,2,42);path(g,'#b5412c',[[15,-44],[35,-40],[15,-32]]);dot(g,sail,13,-16,4,6);
      path(g,'#2a3650',[[-38,-4],[36,-4],[24,5],[-26,5]]);
      for(let j=0;j<11;j++)dot(g,'#f5edc584',rnd()*40-20,8+rnd()*18,rnd()*21,.95);
      g.restore();
    }
    for(let k=0;k<9;k++){
      const x=430+rnd()*290,y=482+rnd()*125,r=4+10*rnd();
      path(g,'#304464',[[x-r,y-r*.4],[x-r*.4,y-r*.32],[x,y],[x+r*.47,y-r*.45],[x+r,y-r*.58]],2.6);
    }
    fleck(g,W,H,26000,.055);skyMap.needsUpdate=true;sky.color.setScalar(1.29+.12*dusk-.07*night);
  }
  card(sky,0,3.1,-4.17,11.25,6);

  // Frames share a continuous fret of inset squares. The small slats are
  // un-bevelled and baked with the existing wood mesh.
  const rice=basic();
  function fret(x,y,z,w,h,count,c=walnut){
    const dx=w/count;
    for(const s of sides)plank(c,x,y+s*h/2,z,w,.041,.057,0);
    for(let i=0;i<=count;i++){
      const a=x-w/2+i*dx;plank(c,a,y,z,.036,h,.059,0);
      if(i===count)break;
      const b=a+dx/2,r=min(dx,h)*.26;
      for(const s of sides){
        plank(c,b+s*r,y,z,.022,2*r,.048,0);plank(c,b,y+s*r,z,2*r+.022,.023,.051,0);
        plank(c,b+s*(dx*.25+r*.5),y,z,dx*.5-r,.024,.043,0);
      }
    }
  }
  function corbel(x,y,z,s,k){
    at(x,y,z,0,()=>{
      for(let i=0;i<3;i++){
        const d=.217+i*.176;
        plank(i===1?pine:walnut,s*d/2,-.313+.123*i,0,d,.124,.148,.009);
        box(brass,s*(d-.054),-.313+.123*i,.077,.03,.067,.009,0,metal);
      }
      line(oak,[[s*.09,-.485,.012],[s*.203,-.318,.012],[s*.46,-.168,.012],[s*.681,-.046,.012]],.039,solid,9);
    },0,0,k);
  }
  // Oak vault with an inset brass astrolabe spanning the glazed end wall.
  const wall=4.55,back=-3.86,peak=5.27,slope=.535,angle=Math.atan(slope),span=wall/cos(angle),eave=peak-wall*slope;
  box(dark,0,-.114,3.2,9.36,.15,14.4);
  for(let i=0;i<31;i++)for(let j=-2;j<=2;j++){
    const z=-3.67+.46*i,x=2.98*j+.982*((i%3)-1);
    if(abs(x)<6.1)plank(pick([0xae6c41,0xae6840,0xb87342,0xc08050,0xbc784c]),x,-.051,z,2.978,.1,.459,.009);
  }
  for(const s of sides){
    at(s*wall,0,3.2,-s*pi/2,()=>{
      box(dark,0,3.01,-.115,14.6,6.04,.12);
      for(let i=0;i<23;i++)plank(pick([0x986042,0x8f5739,0xa06744]),0,.139+i*.272,-.037,14.6,.272,.079,.008);
      for(let j=-2;j<=3;j++)plank(walnut,s*(j*2.66-1.78),3,.055,.189,6,.184);
      for(const [y,h,d,c] of [[.101,.202,.22,walnut],[.222,.044,.226,ash],[eave-.107,.263,.256,walnut],[eave-.262,.067,.262,ash]])plank(c,0,y,d*.47,14.6,h,d);
      shadow(0,.006,.115,20,2);
    });
  }
  // The ridge rises over the stair landing, leaving clearance for the orbit.
  for(const front of [false,true]){
    rise=front?.319:0;
    const len=front?9.3:5.6,mid=1.42+(front?1:-1)*len*.5;
    for(const s of sides)at(0,peak,0,0,()=>{
      const x=s*span/2;
      box(dark,x,.143,mid,span+.43,.16,len);
      for(let i=0;i<16;i++)plank(pick([0x8a5536,0x926343,0x845032,0x986642]),s*(i+.5)*span/16,.04,mid,span/16,.109,len,.01);
      for(const z of front?[4.08,6.74,9.4]:[-3.79,-1.24,1.42]){
        plank(dark,x,-.057,z,span+.25,.165,.36,.024);
        plank(walnut,x,-.135,z,span+.23,.224,.292,.024);
        plank(ash,x,-.25,z,span+.22,.031,.183,.008);
        box(brass,x,-.267,z,span+.21,.012,.028,0,metal);
      }
      for(let i=1;i<=3;i++)plank(walnut,s*span*i/4,-.052,mid,.109,.124,len);
    },-s*angle);
    plank(walnut,0,peak-.145,mid,.42,.375,len,.042);plank(ash,0,peak-.337,mid,.237,.04,len);
  }
  rise=0;
  at(0,0,back,0,()=>{
    box(dark,0,.451,0,9.2,.92,.19);
    for(let i=-13;i<=13;i++)plank(walnut,i*.343,.483,.113,.343,.953,.15);
    plank(ash,0,.944,.186,9.13,.137,.457,.03);plank(walnut,0,.826,.116,9.1,.128,.332);
    for(const s of sides){
      plank(walnut,s*4.398,1.471,.081,.26,2.921,.34);
      for(const x of [2.427,3.52,4.055]){
        const y=peak-slope*x;
        plank(x>3.49?walnut:pine,s*x,(y+.88)/2,.025,x===3.52?.165:.075,y-.9,.147,.013);
        box(brass,s*x,(y+.9)/2,.104,.015,y-.91,.016,0,metal);
      }
      // Sloping paper sidelights beneath the gable, framing the open view.
      const cap=x=>peak-slope*x-.08;
      sheet(paper,rice,6,10,(u,v)=>{const x=2.43+1.97*(s>0?u:1-u);return [s*x,1+(cap(x)-1)*(1-v),-.067]},(u,v)=>.55+.35*sin(pi*v)+.1*sin(pi*u));
      for(let i=0;i<=7;i++){
        const x=2.43+i*.265,t=cap(x);plank(walnut,x*s,(t+1)/2,.023,.037,t-1,.087,0);
      }
      for(let i=0;i<5;i++)plank(walnut,s*3.4,1.22+.32*i,.047,1.97,.042,.081,0);
      fret(3.4*s,2.64,.114,1.97,.34,6);fret(3.4*s,1.205,.115,1.97,.34,6);
      corbel(2.428*s,3.622,.153,s,1.18);
      plank(walnut,s*2.429,2.308,.099,.133,2.731,.169);
    }
    plank(pine,0,4.643,.018,.116,.664,.142,.01);
    const arc=(a,r,z)=>[r*cos(a),.941+r*sin(a),z];
    for(const [r,d,z,c,m] of [[3.48,.072,.063,pine,solid],[3.47,.018,.141,brass,metal],[3.289,.021,.089,brass,metal]])
      line(c,samples(80,u=>arc(pi*u,r,z)),d,m,96,8);
    for(let i=1;i<48;i++){
      const a=pi*i/48;
      rod(brass,arc(a,i%3?3.36:3.28,.088),arc(a,3.46,.088),i%3?.008:.016,undefined,metal);
      if(i%6===0)oval(gold,...arc(a,3.385,.122),.034,.034,.034,lit,10);
    }
    ring(brass,0,4.389,.174,.181,.021);star(0,4.389,.207,.197,gold,lit);
    line(walnut,samples(80,u=>arc(pi*u,3.553,.084)),.061,solid,96,8);
    shadow(0,.006,.382,17,2.58);
  });

  // Hand-knotted tide rug, with an interrupted border and short cotton fringe.
  const rug=matte(texture(1440,1000,(g,w,h)=>{
    const sand='#dbceab',deep='#365853',salt='#f9efd2',amber='#bd8f52',sage='#779487';
    for(const [b,c] of [[0,deep],[10,sand],[17,amber],[21,salt],[29,deep],[36,sage],[89,salt],[95,deep],[106,sand],[112,amber],[117,sand]])fill(g,c,b,b,w-b*2,h-b*2);
    const diamond=(x,y,r,c,d=0)=>path(g,c,[[x-r,y],[x,y-r],[x+r,y],[x,y+r],[x-r,y]],d);
    for(const s of sides){
      for(let i=0;i<21;i++){
        const x=61+65.9*i,y=h/2+s*438;
        diamond(x,y,24,salt);diamond(x,y,16,deep);diamond(x,y,8,amber);if(i<20)diamond(x+33,y,5,salt);
      }
      for(let i=1;i<14;i++){
        const x=w/2+s*659,y=62+i*62.57;
        diamond(x,y,23,salt);diamond(x,y,16,deep);diamond(x,y,8,amber);
      }
    }
    g.save();g.beginPath();g.rect(120,120,w-240,h-240);g.clip();
    for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++){
      const x=w/2+i*156,y=h/2+j*156,c=(i+j)%2?deep:amber;
      if((i+j)%2){
        diamond(x,y,146,salt,16);diamond(x,y,126,deep,5);diamond(x,y,103,salt,6);diamond(x,y,57,sage,12);
        for(const s of sides)for(const t of sides)path(g,deep,[[x+s*23,y+t*54],[x+s*23,y+t*23],[x+s*54,y+t*23]],8);
      }
      diamond(x,y,28,c);diamond(x,y,13,salt);
    }
    g.restore();
    for(let i=0;i<h;i+=4)fill(g,i%8?'#26162930':'#fff9eb5a',0,i,w,2);
    for(let i=0;i<w;i+=3)fill(g,'#53392e26',i,0,1,h);fleck(g,w,h,100000,.19);
  }));
  at(-.65,0,.45,-.042,()=>{
    shadow(0,.004,0,10.2,7.6);box(0xb38c62,0,.03,0,6.54,.061,4.55,.028);card(rug,0,.062,0,6.53,4.535,true);
    for(const s of sides)for(let i=0;i<112;i++){
      const z=(i-55.5)*.04;rod(i%4?oat:milk,[s*3.251,.045,z],[s*(3.36+.095*rnd()),.019,z+.037*rnd()],.018,.013,solid,5);
    }
  });

  // 折枝梅：同一套刺绣针脚沿床尾锦与两扇帐子展开，纹样随布面变形。
  function plumSilk(curtain){
    return matte(texture(curtain?640:1536,curtain?960:384,(g,w,h)=>{
      fill(g,curtain?'#ffe9bc':'#23605b',0,0,w,h);g.lineCap='round';g.lineJoin='round';
      const twig=curtain?'#795438':'#c69253',petal=curtain?'#bd4338':'#ffeac2';
      for(const s of sides){
        g.save();g.translate(s<0?w:0,s<0?h:0);g.scale(s,s);
        for(const [d,r] of [[14,4],[26,8],[38,2]]){
          if(curtain)fill(g,twig,d,0,r,h);else fill(g,twig,0,d,w,r);
        }
        g.translate(curtain?46:0,curtain?h*.74:322);g.scale(curtain?.78:1,curtain?1.38:1);
        for(const [j,branch] of [ [[0,0],[128,-46],[206,-39],[268,-99],[351,-97],[420,-141],[513,-158],[590,-209]],
          [[136,-45],[181,-128],[232,-153],[281,-215]],[[336,-98],[434,-61],[509,-73],[552,-43]],
          [[452,-148],[476,-215],[561,-254]],[[528,-166],[626,-143],[714,-183]] ].entries()){
          path(g,twig,branch,j?5:10);
          for(let i=1;i<branch.length;i++){
            const [x,y]=branch[i],dx=i%2?22:-12,dy=i%3?27:-31;
            path(g,twig,[[x,y],[x+dx,y+dy]],3);dot(g,'#d85f42',x+dx,y+dy,8);
            const r=i%2?16:11;
            for(let k=0;k<5;k++)dot(g,petal,x+r*cos(k*tau/5),y+r*sin(k*tau/5),r*.79);
            dot(g,'#e29642',x,y,r*.53);
          }
        }
        g.restore();
      }
      for(let y=0;y<h;y+=3)fill(g,'#fff4bc24',0,y,w,1);
      fleck(g,w,h,24000,.1);
    }),{side:T.DoubleSide,roughness:.58});
  }
  const brocade=plumSilk(false),gauze=plumSilk(true);
  const bolster=matte(texture(480,288,(g,w,h)=>{
    fill(g,'#e5ad60',0,0,w,h);
    for(let i=0;i<5;i++){
      const x=24+i*108;
      for(const y of [44,144,244]){
        path(g,'#ffebba',[[x-41,y],[x,y-39],[x+41,y],[x,y+39],[x-41,y]],4);
        for(let j=0;j<8;j++){
          const a=j*pi/4;path(g,'#fff3ce',[[x,y],[x+sin(a)*19,y+cos(a)*19]],6);
        }
      }
    }
    fleck(g,w,h,26000,.14);
  }),{side:T.DoubleSide});
  // Inflated rectangular cushions. Pinch both faces to the same piped seam.
  function pillow(x,y,z,w,h,d,c,rot,roll,pitch,m=fabric){
    at(x,y,z,rot,()=>{
      const face=(u,v,side)=>{
        const a=2*u-1,b=1-2*v,k=max(0,(1-a*a)*(1-b*b));
        const pleat=(sin(29*u+3*v)+.52*sin(63*u-2*v)+.61*cos(35*v+4*u));
        return [a*w*.5*(.986-.064*(1-b*b))+.016*cos(7*v),b*h*.5*(.99-.064*(1-a*a))+.019*sin(8*u+v),
          side*d*.5*pow(k,.379)*(1+.14*pleat*(1-k))+.022*cos(7*v+2*u)+.021*sin(7*u)];
      };
      for(const s of sides)sheet(c,m,32,24,(u,v)=>face(u,v,s),(u,v)=>.78+.22*(sin(u*pi)*sin(v*pi))**.3);
      for(const a of [0,1])for(const b of [0,1])line(c===jade?moss:c,samples(18,u=>b?face(a,u,1):face(u,a,1)),.014,solid,18,5);
    },roll,pitch);
  }
  const drapes=[],ties=[],duvet=[];
  at(-4.232,0,-.626,pi/2,()=>{
    shadow(0,.065,1.972,5.62,6.36);shadow(0,.067,2.42,4.89,4.57);
    for(const s of sides){
      shadow(1.54*s,.066,1.974,1.83,6.04);shadow(.72*s,.066,3.684,3.21,1.54);
      shadow(1.467*s,.067,3.657,1.544,1.366);
    }
    shadow(0,.007,1.4,5.9,6.38);shadow(0,1,-.292,6.3,3.9,false);
    for(const s of sides)for(const z of [.38,3.47]){
      cyl(walnut,1.37*s,.195,z,.082,.312,.113);cyl(brass,1.37*s,.09,z,.088,.095,.09,metal);
      shadow(1.37*s,.068,z,.64,.65);
    }
    plank(dark,0,.303,1.949,3.22,.285,3.67,.065);
    plank(oak,0,.391,1.965,3.365,.213,3.816,.073);
    plank(ash,0,.492,1.965,3.34,.046,3.805);
    box(oat,0,.666,1.932,3.135,.393,3.61,.159,fabric);
    box(milk,0,.827,1.937,3.179,.254,3.627,.121,fabric);
    // A shallow alcove bed with floating panels, fretted transom and silk
    // curtains pulled back to leave the sight line to the instrument clear.
    plank(walnut,0,1.346,.049,3.53,1.91,.135);
    box(pine,0,1.423,.135,3.395,1.676,.094,.029);
    for(let i=-6;i<=6;i++)plank(jade,i*.251,1.486,.197,.225,1.44,.05,.014);
    fret(0,2.139,.246,3.342,.335,10,oak);
    for(const y of [1.933,2.354])plank(walnut,0,y,.212,3.513,.084,.158);
    disc(walnut,0,1.99,.289,.332,.049);disc(pine,0,1.99,.318,.295,.033);
    ring(brass,0,1.99,.342,.283,.014);star(0,1.991,.349,.136);
    plank(dark,0,2.565,.582,3.709,.115,1.173);
    plank(walnut,0,2.557,1.153,3.801,.142,.163);plank(ash,0,2.459,1.153,3.839,.041,.177);
    fret(0,2.338,1.123,3.43,.222,14);
    // Scalloped valance with a double gold cord and knotted pendants.
    const valance=(u,v)=>[(u-.5)*3.67,2.47-v*(.18+.137*sin(3*pi*u)**2),1.279+.014*cos(u*54*pi)];
    sheet(0x88382c,fabric,108,6,valance,(u,v)=>.85+.14*cos(u*54*pi));
    for(const v of [.82,1])line(brass,samples(96,u=>valance(u,v)),.011,metal,96);
    for(let j=0;j<=6;j++){
      const [x,y,z]=valance(j/6,1);
      oval(brass,x,y-.037,z,.032,.055,.032,metal,10);cyl(clay,x,y-.139,z,.045,.137,.017);
    }
    for(const s of sides){
      for(const z of [.081,1.015]){
        const x=s*(z>1?1.612:1.735);
        plank(walnut,x,1.341,z,.136,2.469,.166);
        for(const y of [.512,2.165,2.41])plank(brass,x,y,z,.162,.033,.189,.005);
      }
      corbel(s*1.723,2.228,1.102,-s,.855);
      const curtain=(u,v)=>{
        const f=abs(v-.701),a=u*9*pi;
        return [s*(1.621+(u-.5)*(.143+f*.664)-.277*f),2.43-1.755*v+.043*v*cos(a),1.252+.058*cos(a)+.046*sin(7*v)];
      };
      const silk=pivot(0,0,0,()=>{
        sheet(0xffffff,gauze,44,26,curtain,(u,v)=>.84+.15*cos(9*pi*u)-.13*v);
        for(const u of [.021,.943])line(ash,samples(32,v=>curtain(u,v)),.011,metal,32);
      });
      drapes.push({silk,s});
      const tie=pivot(s*1.62,1.205,1.205,()=>{
        for(const y of [-.025,.019])ring(brass,0,y,0,.116,.015,true);
        cyl(clay,-s*.055,-.144,.123,.042,.207,.017);oval(brass,-s*.055,-.019,.123,.036,.043,.037,metal);
      });
      ties.push({tie,s});
    }
    shadow(0,.963,.74,4.23,2.17);
    for(const s of sides){
      pillow(.778*s,1.408,.493,1.659,1.124,.564,milk,-s*.085,s*.036,-.304);
      pillow(.757*s,1.331,.879,1.458,.926,.528,s<0?0x98b1a1:0x789c90,-s*.141,-s*.074,-.398);
    }
    pillow(.07,1.239,1.204,1.05,.623,.427,0xffffff,.097,-.07,-.36,bolster);
    // Turn the surface over the edge, continuing the textile coordinates down
    // the sides. Let the two overhangs share their weight at the corners.
    const fold=(u,v,kind)=>{
      const a=(u-.5)*2,X=a*(kind===2?2.46:2.184),lip=1.187+.108*sin(a*3.27)+.039*cos(a*7);
      let Z=kind===2?2.42+.202*a+v*1.06+.043*sin(4*a+v*3):lip+v*(kind===1?.67:4.403-lip);
      const ex=max(0,abs(X)-1.469),ez=max(0,Z-3.619),r=.227;
      const bend=e=>r*sin(min(pi/2,e/r)),drop=e=>r*(1-cos(min(pi/2,e/r)))+max(0,e-r*pi/2);
      const dx=drop(ex),dz=drop(ez),wrinkle=.021*sin(15*X+3*Z)+.021*cos(8*X+7*Z)+.014*sin(23*X-2*Z);
      const ripple=sin(22*Z+4*X)*.023+sin(9*Z+3*X)*.041;
      const X1=X+Math.sign(X)*(bend(ex)-ex+smooth(ex*3)*(ripple+kind*.049));
      const Z1=Z+bend(ez)-ez+smooth(ez*3)*wrinkle+.026*sin(5*X+2*Z);
      const quilt=.011*(cos(12*X+sin(3*Z))+cos(10.1*Z+sin(4*X)));
      let y=1.116-.054*(a*a)+.032*sin(4*X+2*Z)+.013*cos(9*Z+X)+wrinkle*.53+quilt;
      y-=Math.hypot(dx,dz)*.88;
      if(kind===1)y+=.071+.064*sin(pi*v)**.55+.027*cos(11*X+2*v);
      if(kind===2)y+=.069+.017*cos(11*X-2*Z)+.019*sin(20*Z+1.25*X)+.022*sin(14*v+5*a);
      return [X1,y,Z1];
    };
    for(const kind of [0,1,2]){
      const fn=(u,v)=>fold(u,v,kind),c=kind===2?0x39726b:kind===1?0xffefd0:milk;
      const cover=()=>{
        sheet(kind===2?0xffffff:c,kind===2?brocade:fabric,92,kind?32:66,fn,(u,v)=>{
          const a=abs(u*2-1);let k=.99-.32*smooth((a-.72)*4);
          if(kind===0)k*=.67+.33*smooth(abs(v-.223)*19);
          if(kind===2)k*=1.29;if(kind===1)k*=.94+.06*sin(pi*v);return k;
        },kind===2?1:5,kind?1:4);
        for(const v of [0,1])line(c,samples(84,u=>fn(u,v)),kind===1?.038:kind===2?.026:.019,solid,84);
        for(const u of [0,1])line(c,samples(44,v=>fn(u,v)),.017,solid,44);
      };
      if(kind===2)cover();else duvet.push(pivot(0,0,0,cover));
      if(kind===2){
        for(const v of [.04,.075,.924,.963])line(0xc4c7a6,samples(84,u=>{const p=fn(u,v);p[1]+=.011;return p}),.012,solid,86);
        for(const u of [0,1])for(let i=0;i<=36;i++){
          const a=fn(u,i/36),[x,y,z]=a;rod(i%5?0x54818a:oat,a,[x-.037*(1-2*u),y-.098-rnd()*.074,z+.046*rnd()],.015,.01,solid,5);
        }
      }
    }
  });

  // Little printed landscapes: two twelve-inch sleeves and a framed snapshot.
  function print(which){
    return matte(texture(384,384,(g,w,h)=>{
      const blue=which===0,photo=which===2;
      fill(g,gradient(g,0,h,[blue?'#112e4e':photo?'#62a4c3':'#d35a38',blue?'#2a758a':'#ffc16e',blue?'#7eb2a7':'#ffefb9']),0,0,w,h);
      if(blue)for(let i=0;i<120;i++)dot(g,'#fff4c8',w*rnd(),211*rnd(),.9+1.7*rnd());
      const sx=blue?224:148;
      dot(g,blue?'#f9ca71':'#fff3bc',sx,157,photo?46:81);
      if(blue)dot(g,'#235f75',sx+26,133,71);
      for(let i=0;i<4;i++){
        const pts=samples(50,u=>[w*u,184+26*i-39*cos(u*5+i)-44*sin(13*u+1.3*i)-8*rnd()]);
        path(g,(blue?['#90b5ad','#3d8591','#23506c','#102f4d']:['#da824a','#ad5350','#65405b','#253b56'])[i],[[0,h],...pts,[w,h]]);
      }
      fill(g,blue?'#1b5364':'#316578',0,271,w,113);
      for(let i=0;i<240;i++)dot(g,'#fff6bc6b',rnd()*w,272+rnd()*111,rnd()*16+1,1.2);
      for(let i=0;i<119;i++)dot(g,'#fcd497aa',sx+(rnd()+rnd()-1)*83,272+rnd()*111,3+rnd()*15,1.5);
      if(photo){
        path(g,'#fdf2cb',[[182,179],[123,311],[182,311]]);path(g,'#c95b36',[[190,214],[190,311],[243,311]]);
        path(g,'#18314a',[[110,319],[263,319],[239,339],[125,339]]);
      }else{
        g.textAlign='center';g.fillStyle='#fff4d5';g.font='48px KaiTi,SimSun,serif';
        Array.from(blue?'月下行舟':'江上晨曲').forEach((v,i)=>g.fillText(v,57,61+53*i));
        fill(g,'#ba3829',41,237,34,34);g.font='23px SimSun,serif';g.fillText('印',58,263);
        g.font='16px Georgia';g.fillText('33  ⅓',312,353);
      }
      fleck(g,w,h,14000,.18);
    }));
  }
  const sleeves=[print(0),print(1)],photo=print(2);
  function framePhoto(x,y,z,a,size){
    at(x,y,z,a,()=>{
      shadow(0,.004,0,size*1.55,size*.89);
      at(0,size*.55,.012,0,()=>{
        plank(walnut,0,0,0,size*1.07,size*1.12,.074);box(brass,0,0,.043,size,size*1.05,.025,.008,metal);
        box(milk,0,0,.058,size*.912,size*.958,.015);card(photo,0,.03*size,.069,size*.79,size*.79);
      },0,-.185);
    });
  }
  function books(x,y,z,count,w){
    shadow(x,y+.004,z,1.74*w,1.28*w);
    for(let i=0;i<count;i++)at(x,y+.048+i*.097,z,rnd()*.46-.23,()=>{
      const c=pick(spines),k=w*(1-.06*i);
      box(oat,0,0,0,k-.035,.077,k*.69);box(c,0,0,k*.345,k,.094,.045,.018);
      for(const s of sides){
        box(c,0,s*.04,0,k,.013,k*.72);box(brass,k*.382*s,0,k*.345+.023,.014,.083,.008,0,metal);
      }
      box(paper,0,0,k*.345+.024,k*.36,.014,.007);
    });
  }
  function plant(x,y,z,scale,c,trails=0){
    at(x,y,z,0,()=>{
      shadow(0,.004,0,.97,.92);
      cyl(c,0,.212,0,.225,.39,.306);cyl(c,0,.415,0,.322,.074);
      ring(brass,0,.352,0,.299,.014,true);ring(c,0,.044,0,.218,.023,true,solid);
      cyl(dark,0,.455,0,.282,.016);
      function blade(base,tip,a,w,curve){
        const p=new V(...base),q=new V(...tip),right=new V(-sin(a),0,cos(a));
        sheet(pick([0x7aa56c,0x9cbf71,0x31785f,0x658c53,0x206253,0x89aa53]),leaf,4,7,(u,v)=>{
          const k=sin(pi*v)**.72,t=p.clone().lerp(q,v).addScaledVector(right,w*(u-.5)*k);
          t.y+=sin(pi*v)*(curve-abs(u-.5)*.36*w);return t.toArray();
        },(u,v)=>.62+v*.25+u*.28);
      }
      for(let i=0;i<25;i++){
        const a=i*2.4,r=.22+.5*rnd(),h=1.78-1.65*r+rnd()*.29;
        blade([0,.437,0],[r*cos(a),h,r*sin(a)],a,.21+.19*rnd(),.27);
      }
      for(let i=0;i<trails;i++){
        const count=9+Math.floor(rnd()*7),a=pi/2+sin(i*2.4)*1.11,X=.526*cos(a),Z=.56*sin(a);
        const pts=[[0,.45,0],[X*.69,.723,Z*.72]];
        for(let j=0;j<count;j++){
          const x=X+.096*sin(.9*j+i),y=.6-j*.154,z=Z+.072*cos(.74*j+i),s=j%2?1:-1;
          pts.push([x,y,z]);blade([x,y,z],[x+s*.173,y-.277,z+.114],j*.71,.217,.066);
        }
        line(jade,pts,.013,leaf,2*count,4);
      }
    },0,0,scale);
  }
  // 双鱼风铃。The two porcelain pendants share the beam but turn independently.
  const chimes=[];
  at(-2.072,3.214,1.422,.668,()=>{
    rod(brass,[0,.982,0],[0,.252,0],.009,.009,metal);
    const rodY=x=>.267-.304*x*x;
    line(brass,samples(28,t=>{const x=(t-.5)*1.17;return [x,rodY(x),0]}),.012,metal,28);
    for(const [x,y,k] of [[-.586,-.056,0],[-.332,-.293,1],[0,-.048,2],[.344,-.233,1],[.585,-.068,0]]){
      rod(brass,[x,rodY(x),0],[x,y,0],.006,.006,metal,6);
      if(k===2){
        ring(brass,x,y,0,.197,.014);at(x,y,0,1.014,()=>ring(brass,0,0,0,.19,.009),0,.572);
        oval(0xffc65b,x,y,0,.091,.091,.091,lit);aura(x,y,.092,.66,0x94410a);
      }else if(k===1){star(x,y,0,.079,gold,lit);aura(x,y,.01,.395,0xa0550f)}
      else chimes.push(pivot(x,y,0,()=>{
        const c=x>0?jade:clay;
        ring(brass,0,-.034,0,.035,.009);
        oval(c,0,-.151,0,.17,.106,.059);oval(oat,0,-.194,0,.138,.056,.052);
        for(const s of sides){
          at(.192,-.149+s*.048,0,0,()=>oval(c,0,0,0,.089,.039,.026),s*.568);
          disc(gold,-.091,-.132,s*.051,.028,.012,metal);disc(ink,-.091,-.132,s*.061,.015,.011);
          for(let i=0;i<3;i++)line(brass,samples(8,u=>[-.035+.049*i+.021*sin(pi*u),-.202+.106*u,.057*s]),.006,metal,8);
        }
        rod(brass,[0,-.237,0],[0,-.332,0],.008);oval(gold,0,-.344,0,.034,.044,.034,metal);
        cyl(clay,0,-.441,0,.044,.14,.018);
      }));
    }
  });
  // A silk cocoon hung above a round bedside drum.
  const lampPos=[-3.145,2.073,1.487];
  at(...lampPos,0,()=>{
    rod(ink,[0,.421,0],[0,1.562,0],.016);cyl(brass,0,1.193,0,.092,.119,.092,metal);
    const rib=u=>.151+.285*pow(max(0,sin(pi*u)),.665);
    sheet(0xffc062,lampSilk,48,40,(u,v)=>{
      const r=rib(v)-.009*cos(v*40*pi);return [r*cos(tau*u),.414-.828*v,-r*sin(tau*u)];
    },(u,v)=>.63+.48*sin(pi*v)**.6);
    for(let i=1;i<20;i++)ring(0xffdb89,0,.414-i*.0414,0,rib(i/20)-.002,.008,true,lampSilk,40);
    for(const s of sides){cyl(walnut,0,.415*s,0,.162,.04);ring(brass,0,.422*s,0,.158,.011,true)}
    cyl(brass,0,.473,0,.078,.091,.056,metal);oval(milk,0,-.401,0,.129,.066,.129,lampSilk);
    for(let j=0;j<10;j++)at(0,0,0,j*tau/10,()=>{
      line(walnut,samples(16,u=>[rib(u)+.009,.414-.828*u,0]),.009,solid,16,4);
    });
    rod(brass,[0,-.404,0],[0,-.557,0],.007,.007,metal);
    ring(brass,0,-.596,0,.046,.012);cyl(clay,0,-.718,0,.047,.168,.022);
    aura(.116,0,.41,2.51,0x713506,lampBloom);
  });
  at(-3.389,0,1.651,.476,()=>{
    shadow(0,.005,0,2.27,1.934);shadow(0,.065,0,1.998,1.917);shadow(0,.067,0,1.52,1.44);
    cyl(walnut,0,.159,0,.433,.192,.434);cyl(brass,0,.202,0,.448,.05,.448,metal);
    cyl(oak,0,.503,0,.495,.536,.495,solid,44);
    for(let i=0;i<42;i++){
      const a=tau*i/42;cyl(i%3?ash:oak,.493*cos(a),.488,.493*sin(a),.031,.495,.031,solid,7);
    }
    cyl(walnut,0,.771,0,.546,.116,.556,solid,44);ring(brass,0,.797,0,.554,.012,true,metal,48);
    cyl(ash,0,.851,0,.57,.074,.565,solid,48);
    books(-.144,.888,.062,2,.595);framePhoto(-.172,1.083,.005,.296,.381);
    at(.299,.89,.077,.14,()=>{
      shadow(0,.005,0,.496,.493);cyl(jade,0,.133,0,.121,.247,.143);cyl(dark,0,.256,0,.128,.01);
      ring(oat,0,.256,0,.137,.011,true,solid);ring(jade,.14,.13,0,.078,.019,false,solid);
    });
  });
  plant(-4.012,.009,2.721,1.24,jade);
  // Sheltered end of the window: a small globe light and trailing vines.
  at(-3.583,0,-2.881,.381,()=>{
    shadow(0,.007,0,2.246,1.82);plank(walnut,0,.476,0,1.171,.932,.712,.042);
    plank(ash,0,.916,0,1.215,.092,.821,.032);
    for(const s of sides){plank(oak,0,.505+s*.187,.38,1.069,.362,.073);oval(brass,0,.501+s*.187,.44,.052,.052,.064,metal)}
    books(-.133,.966,.034,2,.732);cyl(brass,-.142,1.199,.06,.192,.087,.157,metal);
    oval(0xffda88,-.142,1.472,.06,.275,.275,.275,lit,32);aura(-.142,1.467,.31,1.63,0xac570c);
  });
  at(-3.51,2.084,-2.537,.218,()=>{
    for(let i=0;i<3;i++){
      const a=i*tau/3;rod(oat,[.227*cos(a),.197,.227*sin(a)],[0,1.256,0],.009);
    }
    plant(0,0,0,.706,0xc07745,4);
  });
  plant(-2.975,1.016,-3.563,.638,jade,3);books(-1.775,1.014,-3.59,3,.702);
  let hours,minutes;
  at(-1.248,1.014,-3.565,.261,()=>{
    shadow(0,.004,0,.864,.472);
    for(const s of sides){
      rod(brass,[s*.16,.017,0],[s*.094,.147,0],.017,.021,metal);
      at(s*.163,.515,0,0,()=>{oval(brass,0,0,0,.117,.063,.081,metal);cyl(walnut,0,.057,0,.017,.041)},-s*.681);
    }
    disc(jade,0,.286,0,.243,.178);disc(milk,0,.286,.088,.214,.013);ring(brass,0,.286,.096,.219,.021);
    for(let i=0;i<12;i++)at(0,.286,.099,0,()=>box(ink,0,.172,0,.016,i%3?.024:.043,.008),i*pi/6);
    hours=pivot(0,.286,.116,()=>rod(ink,[0,0,0],[0,.114,0],.016,.012));
    minutes=pivot(0,.286,.129,()=>rod(ink,[0,0,0],[0,.148,0],.012,.007));
    disc(clay,0,.286,.14,.021,.012);
  });
  plant(3.527,1.014,-3.64,.964,jade,2);plant(2.809,1.014,-3.538,.549,milk);
  // A tabletop armillary sphere: meridian, ecliptic and a tilted polar axis.
  at(-.621,1.014,-3.477,-.243,()=>{
    shadow(0,.005,0,.915,.535);cyl(walnut,0,.046,0,.257,.09,.234);cyl(brass,0,.144,0,.091,.139,.048,metal);
    ring(brass,0,.537,0,.373,.021);ring(ash,0,.537,0,.388,.014,true);
    at(0,.537,0,.45,()=>{
      ring(brass,0,0,0,.338,.014,true);ring(brass,0,0,0,.335,.011);
      rod(brass,[0,-.383,0],[0,.423,0],.011,.011,metal);oval(jade,0,0,0,.102,.102,.102,metal);
      oval(gold,0,.408,0,.035,.035,.035,lit);
    },-.54);
  });

  // Brass and enamel refractor with a finder, two-axis head and splayed ash legs.
  let azimuth,barrel;
  const scopePos=[.174,2.104,-2.192];
  at(scopePos[0],0,scopePos[2],-.08,()=>{
    shadow(0,.007,0,2.575,2.19);
    for(let i=0;i<3;i++)at(0,0,0,i*tau/3+.587,()=>{
      shadow(0,.007,.703,.58,.56);shadow(0,.067,.703,.483,.51);
      const leg=(u,x=0)=>[x,.049+1.586*u,.738-.591*u];
      rod(ink,leg(0),leg(.105),.044,.058);rod(brass,leg(.074),leg(.146),.051,.056,metal);
      rod(oak,leg(.147),leg(.836),.052,.063);
      for(const s of sides)rod(ash,leg(.382,.051*s),leg(.99,.053*s),.032,.042);
      for(const u of [.377,.803,.968])rod(brass,leg(u),leg(u+.031),.099,.099,metal,12);
      rod(brass,leg(.339),[0,.652,0],.016,.016,metal);
    });
    cyl(pine,0,.632,0,.237,.039);ring(brass,0,.662,0,.224,.016,true);
    for(const [y,r,h,c] of [[1.596,.21,.08,brass],[1.677,.152,.103,ink],[1.747,.17,.056,brass],[1.836,.103,.149,bronze]])cyl(c,0,y,0,r,h,r,c===brass?metal:solid);
    azimuth=pivot(0,2.104,0,()=>{
      for(const s of sides){
        rod(pine,[s*.057,-.239,0],[s*.19,0,0],.075,.049);
        rod(brass,[s*.218,0,0],[s*.151,0,0],.082,.091,metal,20);
        rod(ink,[s*.245,0,0],[s*.21,0,0],.047,.047,solid,16);
      }
      barrel=pivot(0,0,0,()=>{
        disc(0xe4c188,0,0,-.182,.151,1.289,solid,40);
        disc(jade,0,0,-.303,.154,.357,metal,40);
        for(const z of [-.478,-.441,-.159,-.124])ring(brass,0,0,z,.156,.007);
        for(let i=0;i<12;i++)at(0,0,-.306,0,()=>box(gold,0,.155,0,.013,.009,i%3?.081:.165,0,metal),i*pi/6);
        disc(pine,0,0,-.776,.182,.391);disc(ink,0,0,-.98,.197,.055);
        disc(lake,0,0,-1.013,.153,.018);ring(brass,0,0,-1.017,.173,.016);
        disc(pine,0,0,.446,.139,.217);disc(brass,0,0,.57,.099,.216,metal);
        disc(ink,0,0,.683,.066,.101);disc(brass,0,0,.654,.082,.043,metal);
        for(const z of [-.937,-.61,-.524,-.063,.064,.362,.52])disc(brass,0,0,z,z<-.58?.191:.164,.045,metal);
        for(const z of [-.126,.226])cyl(brass,0,.22,z,.021,.166,.021,metal);
        disc(pine,0,.294,.04,.047,.53);for(const z of [-.199,.267])disc(brass,0,.294,z,.059,.064,metal);
        rod(brass,[-.243,0,.036],[-.243,-.19,.542],.018,.018,metal);oval(oak,-.243,-.201,.573,.041,.049,.092);
      });
    });
  });

  let record,arm;
  const needles=[],cones=[];
  // Low listening console. The cutting stylus sits in a separate pivot from
  // the platter, so a paused side keeps its exact position under the needle.
  const vinylPos=[2.294,1.409,-.969];
  const label=basic(.93,{map:texture(256,256,(g,w,h)=>{
    fill(g,'#c45b32',0,0,w,h);fill(g,'#f8b85f',0,93,w,97);dot(g,'#fff6c2',125,81,42);
    for(let j=0;j<5;j++)path(g,'#84432e',samples(36,t=>[t*w,121+13*j+4*sin(3*tau*t+j)]),3);
    g.textAlign='center';g.font='bold 24px SimSun,serif';g.fillStyle='#fff8e3';g.fillText('山 海 唱 片',128,211);
    g.font='bold 29px Georgia';g.fillStyle='#843328';g.fillText('A',128,89);
  })});
  const meters=basic(1.43,{map:texture(240,117,(g,w,h)=>{
    fill(g,gradient(g,0,h,['#ffcb5c','#ffedb0','#e38a2d']),0,0,w,h);
    for(let i=-9;i<=9;i++){
      const a=i*.083,r=i%3?119:110;
      path(g,i>5?'#bd4031':'#402d2a',[[120+sin(a)*r,147-cos(a)*r],[120+sin(a)*132,147-cos(a)*132]],3);
    }
    dot(g,'#503521',120,123,35,26);
  })});
  at(2.419,0,-.891,-.548,()=>{
    shadow(0,.007,0,5.79,2.834);shadow(0,.066,0,5.44,2.8);
    for(const s of sides)for(const h of [.008,.069])shadow(1.12*s,h,.11,2.756,2.217);
    for(const s of sides)for(const t of sides){
      const x=s*1.397,z=t*.448;shadow(x,.008,z,.65,.617);shadow(x,.067,z,.613,.542);
      rod(walnut,[x,.036,z],[x*.936,.373,z*.88],.063,.098);cyl(brass,x,.084,z,.073,.084,.081,metal);
    }
    plank(walnut,0,.317,0,3.148,.154,1.203,.054);box(0x2b2228,0,.694,-.495,3.078,.697,.145);
    for(const s of sides){
      plank(oak,1.498*s,.671,0,.122,.734,1.177,.031);plank(oak,.691*s,.661,0,.067,.703,1.143);
      for(let i=0;i<20;i++){
        const x=s*(.757+.0341*i),h=.511+.074*rnd(),z=.496-.083*rnd();
        const c=pick(spines);box(c,x,.389+h*.5,z-.242,.031,h,.551);
        box(i%3?oat:ink,x,.454+.261*rnd(),z+.035,.021,.142*rnd()+.047,.01);
      }
    }
    plank(oak,0,1.034,0,3.235,.117,1.253,.039);box(brass,0,.987,.611,3.128,.02,.018,0,metal);
    for(const s of sides){
      corbel(1.406*s,.336,.481,-s,.556);
      fret(1.067*s,.686,.584,.74,.565,3,dark);
      for(const y of [.381,.973])plank(walnut,1.073*s,y,.588,.825,.047,.071);
    }
    // A brushed champagne receiver and its two backlit VU meters.
    plank(oak,0,.673,.034,1.356,.097,1.125);
    box(ink,0,.509,.094,1.249,.219,.967,.028);box(pine,0,.513,.591,1.194,.172,.055,.017);
    box(bronze,-.183,.514,.625,.598,.037,.043);
    for(let i=0;i<4;i++)disc(brass,.24+.084*i,.511,.642,.026,.037,metal,12);
    box(walnut,0,.861,.123,1.296,.261,.964,.019);box(0xe1bd83,0,.856,.615,1.222,.236,.078,.023,metal);
    for(const s of sides){
      disc(bronze,s*.489,.86,.674,.089,.078);disc(gold,s*.489,.86,.712,.072,.027,metal);
      box(ink,s*.184,.863,.664,.324,.169,.041,.018);card(meters,s*.184,.864,.688,.279,.131);
      needles.push(pivot(s*.184,.807,.692,()=>rod(ink,[0,0,0],[0,.106,0],.005,.003)));
    }
    // Walnut monitor pair with recessed cones and gilt trim rings.
    for(const s of sides)at(s*1.201,1.093,-.084,-s*.138,()=>{
      shadow(0,.006,0,1.237,1.342);
      plank(walnut,0,.508,0,.697,1.008,.719,.045);box(pine,0,.508,.36,.643,.954,.069,.032);
      for(const u of sides)for(const v of sides){
        box(brass,u*.265,.511+v*.418,.401,.069,.013,.013,0,metal);
        box(brass,u*.292,.511+v*.394,.401,.013,.058,.013,0,metal);
      }
      for(const [y,r] of [[.365,.259],[.791,.129]]){
        disc(ink,0,y,.403,r,.061,solid,44);ring(brass,0,y,.436,r*.934,.012);
        ring(0x3b3c41,0,y,.438,r*.751,.11*r,false,solid,40);
        cones.push(pivot(0,y,.437,()=>{
          disc(0x171e2b,0,0,0,r*.625,.014);
          oval(y>.6?brass:0x4f4b4c,0,0,.013,r*.383,r*.383,.072,metal,24);
        }));
      }
      box(brass,0,.081,.407,.119,.036,.012,0,metal);
    });
    // Record deck, spindle, eccentric printed label, cue lever and pickup.
    for(const s of sides)for(const t of sides)cyl(ink,.627*s,1.126,.439*t,.071,.079);
    plank(walnut,0,1.209,.012,1.597,.157,1.148,.045);
    box(pine,0,1.281,.012,1.535,.047,1.094,.021);
    box(0xceb58a,0,1.308,.017,1.503,.019,1.062,.009,metal);
    for(let i=0;i<3;i++)disc(i?gold:ink,.411+i*.109,1.211,.608,.032,.044,metal,16);
    disc(0x94f8c1,-.633,1.214,.598,.026,.032,indicator,12);
    cyl(ink,-.14,1.342,.008,.522,.059,.522,solid,64);ring(oat,-.14,1.358,.008,.513,.012,true,metal,64);
    record=pivot(-.14,1.386,.008,()=>{
      cyl(0x121626,0,0,0,.486,.028,.486,solid,72);
      for(const r of [.238,.317,.329,.421,.469])ring(0x343a47,0,.014,0,r,.004,true,solid,64);
      put(0xffffff,new T.CircleGeometry(.163,56).rotateX(-pi/2),0,.017,0,label);
      cyl(gold,0,.034,0,.023,.063,.023,metal);
      for(const a of [1.7,4.86])for(let i=0;i<7;i++){
        const r=.234+.034*i;
        line(i%3?0x536c86:0x95b1bb,samples(6,u=>[r*cos(a+.35*u),.018,r*sin(a+.35*u)]),.006,solid,6,4);
      }
      for(let i=0;i<48;i++){
        const a=i*tau/48;
        rod(i%4?bronze:brass,[.487*cos(a),-.007,.487*sin(a)],[.487*cos(a),.007,.487*sin(a)],.005,.005,metal,5);
      }
    });
    cyl(ink,.558,1.363,-.346,.126,.091);cyl(brass,.558,1.431,-.346,.077,.082,.077,metal);
    arm=pivot(.558,1.478,-.346,()=>{
      rod(ink,[0,0,-.162],[0,0,.056],.051,.049);
      line(gold,[[0,0,0],[0,0,.296],[-.01,0,.545],[-.093,-.012,.662]],.022,metal);
      box(ink,-.09,-.016,.665,.082,.052,.148,.018);box(clay,-.091,-.053,.691,.065,.032,.07);
      rod(gold,[-.091,-.069,.691],[-.091,-.078,.691],.012,.003,metal);
      rod(brass,[-.06,0,.657],[.031,.039,.73],.009,.012,metal);
    });
    cyl(pine,.661,1.351,.39,.058,.074);cyl(brass,.661,1.389,.39,.049,.018,.049,metal);
    // The tucked-away light on top of the right monitor is on a second circuit.
    at(1.213,2.109,-.08,0,()=>{
      shadow(0,.008,0,.789,.71);cyl(pine,0,.054,0,.193,.087,.169);
      cyl(brass,0,.166,0,.108,.212,.061,metal);oval(0xffdf9d,0,.305,0,.161,.173,.161,lit);
      put(0xffb45e,new T.SphereGeometry(1,40,16,0,tau,0,pi*.49).scale(.364,.254,.364),0,.298,0,lit,p=>1-.57*p.y/.254);
      ring(brass,0,.309,0,.365,.016,true);oval(brass,0,.562,0,.049,.047,.049,metal);
      aura(0,.29,.314,1.854,0x9e4208);
    });
    plant(-1.176,2.103,-.068,.403,0xc27746);
    // Two sleeves pulled from the library. One LP is still half out of its jacket.
    at(-.923,.065,.898,.497,()=>{
      shadow(0,.004,.223,2.19,1.55);shadow(-.091,.005,.304,1.622,.424);
      for(let i=0;i<2;i++)at(i?-.118:.184,i?.446:.463,i?.162:-.017,.08,()=>{
        box(i?lake:clay,0,0,0,.875,.877,.047,.01);card(sleeves[1-i],0,0,.026,.855,.857);
        if(i){disc(ink,.277,.05,0,.41,.019,solid,56);ring(0x515064,.277,.05,.013,.373,.007,false,solid);disc(clay,.277,.05,.013,.126,.012)}
      },i?.073:-.13,-.314);
    });
  });

  // A low stool at the top of the stairs enters the frame in portrait.
  at(.472,0,4.591,.312,()=>{
    shadow(0,.006,0,2.97,2.72);shadow(0,.008,0,1.89,1.85);
    cyl(walnut,0,.277,0,.592,.427,.629,solid,40);
    for(let i=0;i<48;i++){
      const a=i*tau/48;rod(i%3?ash:oak,[.578*cos(a),.078,.578*sin(a)],[.619*cos(a),.468,.619*sin(a)],.038,.041,solid,6);
    }
    for(const y of [.086,.125,.441])ring(oak,0,y,0,.604+.102*y,.034,true,solid,52);
    cyl(jade,0,.547,0,.681,.147,.686,solid,48);oval(0x517d7b,0,.609,0,.686,.125,.686,solid,40);
    ring(oat,0,.596,0,.687,.015,true,solid,48);
    at(-.126,.745,.018,.31,()=>{
      box(lake,0,.024,0,.798,.049,.775,.018);card(sleeves[1],0,.051,0,.756,.756,true);
    });
    at(.226,.892,.029,-.294,()=>{
      const arc=t=>[(.344+.035*sin(t*pi))*cos(t*pi),.039,-.406*sin(t*pi)];
      line(ink,samples(32,arc),.048,solid,32,10);
      line(brass,samples(24,t=>{const p=arc(t);p[1]+=.046;return p}),.012,metal,28);
      for(const s of sides){
        rod(brass,[s*.343,.04,-.082],[s*.343,.04,.153],.026,.026,metal);
        at(s*.293,0,.147,s*.239,()=>{
          oval(ink,0,0,0,.117,.153,.189);oval(0x6b4936,s*.062,.008,0,.072,.128,.154);
          rod(brass,[s*.116,0,0],[s*.14,0,0],.069,.069,metal,20);
        });
      }
    });
  });

  // A whale chart above the bay, revealed from its nose to the flukes.
  // Keep the moving glints separate from the time-of-day sky cache.
  const cetus=[[92,264],[124,209],[240,163],[341,165],[438,196],[533,238],[630,240],[710,207],[742,149],
    [696,130],[640,68],[741,85],[778,120],[827,73],[915,57],[870,120],[798,154],[768,232],[693,301],
    [579,344],[455,357],[314,352],[205,335],[131,302],[92,264]];
  const starsMap=texture(1024,512,(g,w,h)=>{
    g.lineJoin='round';g.lineCap='round';
    for(let i=0;i<320;i++){
      const x=w*rnd(),y=332-x*.2+213*(rnd()+rnd()-1);
      dot(g,i%5?'#fff3c4be':'#99ffffbc',x,y,.44+2.1*rnd());
    }
    path(g,gradient(g,82,356,['#568ac4a0','#4fb7d29a','#fff4cd77']),cetus);
    const fin=[[314,352],[397,411],[495,424],[437,369],[408,313]];
    const routes=[cetus,fin,[[92,264],[179,288],[283,291],[341,165]],[[283,291],[438,196],[579,344],[630,240],[693,301]],[[455,357],[533,238]],[[778,120],[798,154]]];
    for(const [j,points] of routes.entries()){
      if(j===1)path(g,'#89d3e888',points);
      path(g,'#8defff61',points,j<2?10:6);
      path(g,j<2?'#fff3c5':'#d8f5ff97',points,j<2?4:2);
    }
    for(const [i,[x,y]] of [...cetus.slice(0,-1),...fin.slice(1),[179,288],[283,291],[211,244]].entries()){
      const r=i%4?6:10;
      halo(g,x,y,4*r,'#73ebffea');dot(g,'#fffad7',x,y,r);
      if(i%3===0)path(g,'#fff8cd',[[x-2*r,y],[x-3,y-3],[x,y-3*r],[x+3,y-3],[x+2*r,y],[x+3,y+3],[x,y+3*r],[x-3,y+3]]);
    }
  });
  const trace={progress:{value:0},phase:{value:0}};
  const chart=basic(1.92,{map:starsMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  chart.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,trace);
    shader.fragmentShader='uniform float progress,phase;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float d=progress-vMapUv.x;
      diffuseColor.a*=smoothstep(-.07,.07,d);
      diffuseColor.rgb*=1.+1.2*exp(-abs(d)*25.)+.36*sin(phase+vMapUv.x*26.+vMapUv.y*19.);
    `);
  };
  const mist=basic(1,{transparent:true,depthWrite:false,map:texture(384,256,g=>{
    fill(g,gradient(g,0,256,['#092344','#123662','#206689','#21708200']),0,0,384,256);
  })});
  const veil=pivot(0,0,0,()=>card(mist,0,3.49,-4.154,6.01,4.6));
  const whale=pivot(0,3.166,-4.118,()=>card(chart,0,0,0,3.94,1.97));
  const cometMaterial=basic(2.3,{transparent:true,depthWrite:false,blending:T.AdditiveBlending,map:texture(400,48,g=>{
    const beam=g.createLinearGradient(0,0,400,0);beam.addColorStop(0,'#7ad9ff00');beam.addColorStop(1,'#ffefae');
    path(g,beam,[[0,24],[372,20],[385,24],[372,28]]);halo(g,375,24,24,'#ffc45d');dot(g,'#fff9ce',375,24,6);
  })});
  const comet=pivot(0,0,-4.105,()=>card(cometMaterial,-.533,0,0,1.2,.144));
  bake();
  // Precompute folds in bed-local coordinates. Morph the piping and fabric
  // together, so the hems stay attached as the blanket turns back.
  function foldTargets(group,shape){
    for(const obj of group.children){
      const g=obj.geometry,base=g.attributes.position;
      g.morphAttributes.position=[];g.morphAttributes.normal=[];
      for(let j=0;j<2;j++){
        const geom=new T.BufferGeometry(),end=base.clone();
        for(let i=0;i<base.count;i++)end.setXYZ(i,...shape(base.getX(i),base.getY(i),base.getZ(i),j));
        geom.setAttribute('position',end);geom.setIndex(g.index);geom.computeVertexNormals();
        g.morphAttributes.position.push(end);g.morphAttributes.normal.push(geom.attributes.normal);
      }
      obj.updateMorphTargets();
    }
  }
  for(const {silk,s} of drapes)foldTargets(silk,(x,y,z,mid)=>{
    const v=sat((2.43-y)/1.755),f=abs(v-.701),u=sat(.5+(s*x-1.621+.277*f)/(.143+f*.664));
    const sweep=mid?.51:1,hem=v*v*smooth((1.69-1.6*u)*2.3);
    const p=1.686-(1-u)*(1.615-.057*v);
    return [x+(p*s-x)*sweep,y+sweep*(hem*.56-.049*sin(pi*u)*v),z+sweep*(.077+.114*(1-u)*v+mid*.17*sin(v*pi))];
  });
  for(const cloth of duvet)foldTargets(cloth,(x,y,z,mid)=>{
    const roll=smooth((2.57-z)/1.47),side=smooth((1.74+x)*.42),edge=smooth((y-.53)*1.96);
    const k=roll*(.84-.36*side),crest=sin(pi*roll);
    return [x-.066*k*edge,y+edge*(.115*crest+.051*roll+mid*.305*k)+.11*k*(1-edge),z+k*(mid?.57:1)];
  });
  function foldTo(group,f){
    const mid=2*f*(1-f);
    for(const obj of group.children){obj.morphTargetInfluences[0]=f*f;obj.morphTargetInfluences[1]=mid}
  }
  const hemi=new T.HemisphereLight(0xfff5ea,0xffbc94,1.1),sun=new T.DirectionalLight(),
        bounce=new T.DirectionalLight(0xffe4c5,.74);
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.autoUpdate=false;
  sun.shadow.normalBias=.013;sun.shadow.bias=-.00016;
  Object.assign(sun.shadow.camera,{left:-9.4,right:5.85,top:4.46,bottom:-4.46,near:.04,far:17});
  sun.shadow.camera.updateProjectionMatrix();sun.target.position.set(-1.52,0,1.04);bounce.position.set(2.76,3.5,4.15);
  scene.add(hemi,sun,sun.target,bounce);
  function point(x,y,z,c,power,reach){
    const l=new T.PointLight(c,power,reach,2);l.position.set(x,y,z);scene.add(l);return l;
  }
  const reading=point(-3.066,1.745,1.466,0xffbc61,4.9,5.3),pendant=point(-3.32,1.563,-2.57,0xffbc65,5.5,5.4),
        stereo=point(3.299,2.271,.019,0xffbd69,4.1,4.77),windowLight=point(.074,3.74,-2.844,0xffefdc,6.3,7.1),
        low=point(-.972,2.873,2.191,0xffc88b,2.45,5.1);
  const target=new V(),spots={vinyl:vinylPos,bed:[-1.995,1.221,-.29],scope:scopePos,lamp:lampPos};
  let spinning=false,isOn=true,lastT=0,lastHour=-1,shadowHour=-1,nightLevel=0;
  function resize(aspect){
    camera.aspect=aspect;camera.zoom=1;
    const narrow=smooth((.902-aspect)/.47);
    const halfWidth=min(.631,.412+.47*(aspect-.43));
    camera.fov=max(40.5,min(87,2*Math.atan(halfWidth/aspect)*180/pi));
    camera.position.set(2.962+.082*narrow,3.231+.31*narrow,6.7+2.279*narrow);
    target.set(-.296-.454*narrow,1.731-.136*narrow,-.762+.381*narrow);
    camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  function light(on){
    isOn=!!on;lampSilk.color.setScalar(isOn?1.22:.31-.17*nightLevel);lampBloom.opacity=isOn?.61:0;
    reading.intensity=isOn?3.29+1.25*nightLevel:0;
  }
  let watching=false,scopeAt=-20,aim=0,aimFrom=0,stars=0,starsFrom=0;
  let tucked=false,bedAt=-20,drawn=0,turned=0,drawnFrom=0,turnedFrom=0,shadowStep=-1;
  let cue=0,cueAt=-20,cueFrom=0,rpm=0,track=0;
  function playing(on){
    if(spinning!==!!on){cueFrom=cue;cueAt=lastT;spinning=!!on}
    indicator.color.setScalar(spinning?3.7:.23);
  }
  function act(id,t=lastT){
    if(id==='scope'){
      watching=!watching;aimFrom=aim;starsFrom=stars;scopeAt=t;
    }else if(id==='bed'){
      tucked=!tucked;drawnFrom=drawn;turnedFrom=turned;bedAt=t;
    }else if(id==='vinyl'&&cueAt!==t){
      playing(!spinning);cueAt=t;
    }
  }
  function observe(t,night){
    const age=t-scopeAt;
    aim=aimFrom+((watching?1:0)-aimFrom)*smooth(age/1.36);
    azimuth.rotation.y=1.414-1.633*aim;
    barrel.rotation.x=.478+.21*aim+.13*sin(pi*aim);
    stars=starsFrom+((watching?1:0)-starsFrom)*smooth(watching?(age-.46)/2.17:age/.76);
    trace.progress.value=1.18*stars-.09;trace.phase.value=t*2.3;
    whale.visible=stars>0;whale.position.y=3.136+.067*sin(.83*t);whale.rotation.z=.053*sin(.93*t);
    mist.opacity=aim*(.91-.54*night);veil.visible=aim>0;
    const flight=((age-1.21)%5.66)/1.22;
    comet.visible=watching&&flight>0&&flight<1;
    if(comet.visible){
      comet.position.x=-1.87+4.29*flight;comet.position.y=4.05-.946*flight;
      comet.rotation.z=-.216;cometMaterial.opacity=sin(pi*flight);
    }
    const step=Math.round(aim*4)+Math.round(drawn*4)*5;
    if(step!==shadowStep){sun.shadow.needsUpdate=true;shadowStep=step}
  }
  function settle(t){
    const age=t-bedAt,dest=tucked?1:0;
    if(drawn===dest&&turned===dest)return;
    drawn=drawnFrom+(dest-drawnFrom)*smooth((age-(tucked?.37:0))/1.18);
    turned=turnedFrom+(dest-turnedFrom)*smooth((age-(tucked?0:.29))/1.22);
    for(const {silk} of drapes)foldTo(silk,drawn);
    for(const obj of duvet)foldTo(obj,turned);
    for(const {tie,s} of ties){
      tie.position.x=s*(1.62+.018*drawn);tie.position.y=1.205-.098*drawn;
      tie.position.z=1.205+.074*drawn;
      tie.rotation.z=.57*s*sin(pi*drawn)*cos(13*age);
    }
  }
  function spin(t,dt){
    cue=cueFrom+((spinning?1:0)-cueFrom)*sat((t-cueAt)/.89);
    rpm+=((spinning?1:0)-rpm)*(1-Math.exp(-dt*(spinning?5:3.44)));
    if(rpm<.001)rpm=0;
    record.rotation.y-=dt*3.49*rpm;
    track=min(1,track+dt*rpm/155);
    arm.rotation.y=-(.407+.208*track)*smooth((cue-.12)/.68);
    arm.rotation.x=-.112*sin(pi*cue)-.026*(1-cue);
    const pulse=rpm*smooth((cue-.61)/.33);
    needles.forEach((needle,i)=>needle.rotation.z=.593-pulse*(.737+.327*sin(14*t+i)+.16*sin(28*t+i)));
    cones.forEach((cone,i)=>cone.position.z=.437+pulse*(i%2?.008:.023)*(.51+.49*cos(t*17+i*.35)));
  }
  function update(t,night,hour){
    const dusk=sat(1-abs(abs(hour-12.01)-5.82)/2.25),n=night,dt=max(0,min(t-lastT,.25));lastT=t;
    glints[0].opacity=.302+.243*sin(2.36*t);glints[1].opacity=.286+.235*cos(2.61*t);
    sparkle.opacity=n*(.51+.413*sin(1.38*t));
    settle(t);observe(t,night);spin(t,dt);
    const sway=.065+rpm*.12+.32*sin(pi*drawn);
    chimes.forEach((fish,i)=>{
      fish.rotation.y=i*pi+.48*sin(1.43*t+i*2);
      fish.rotation.z=sway*sin(3.61*t+i*1.3);
    });
    if(lastHour===hour&&nightLevel===night)return;
    hours.rotation.z=-hour*tau/12;minutes.rotation.z=-(hour%1)*tau;
    sea(hour,n,dusk);nightLevel=n;lastHour=hour;
    const mix=(out,a,b,c)=>out.setHex(a).lerp(new T.Color(b),dusk).lerp(new T.Color(c),n);
    mix(rice.color,0xfff5dd,0xffb968,0x829db1);rice.color.multiplyScalar(.86-.24*n);
    mix(hemi.color,0xfff6ef,0xffdbc2,0xa4c8dc);mix(hemi.groundColor,0xffcaa1,0xf09673,0x9c7f95);
    hemi.intensity=1.07-.52*n;
    if(abs(shadowHour-hour)>.015){
      sun.position.set(1.871+1.49*sin(hour*pi/12),4.477-1.54*dusk,-3.914);
      shadowHour=hour;sun.shadow.needsUpdate=true;
    }
    mix(sun.color,0xffefc6,0xffb364,0x83bfff);sun.intensity=3.52-1.38*n;
    mix(windowLight.color,0xfff1cf,0xffc282,0x65bae5);windowLight.intensity=6.91+3.44*n;
    bounce.intensity=.71-.42*n;pendant.intensity=4.73+2.41*n;stereo.intensity=3.38+1.47*n;low.intensity=2.04+.98*n;
    light(isOn);
  }
  resize(innerWidth/innerHeight);playing(false);update(0,0,12);
  const labels={get scope(){return watching?'收镜':'观星'}};
  const targets={vinyl:[record,arm],scope:[azimuth],bed:duvet,lamp:[new T.Sphere(new V(...lampPos),.412)]};
  return {scene,camera,target,spots,targets,resize,update,light,playing,act,labels};
};
