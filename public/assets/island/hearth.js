// Northstar Letter Office • the lamplighter's rooms
window.makeHearth = function (T,effect) {
  'use strict';
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(41, 1, .035, 45);
  scene.background = new T.Color(0x422638);
  scene.fog = new T.FogExp2(0x6b526a, .011);
  const pi = Math.PI, tau = 2*pi, {sin,cos,abs,pow,sqrt} = Math, V = T.Vector3;
  const signs = [-1,1], clamp = s=>Math.max(0, Math.min(1,s));
  const ease=x=>clamp(x)**2*(3-2*clamp(x));
  let seed = 57043;
  const rnd = ()=>(seed=seed*16807%2147483647)/2147483647;
  const pick = a=>a[Math.floor(rnd()*a.length)];
  const ink=0x202933, dark=0x302422, bark=0x502f23, walnut=0x70442c, maple=0x98603c,
    honey=0xbe8950, brass=0xd6ab62, lemon=0xffdf86, cream=0xffedcb, bone=0xfffae6,
    sky=0x93c9b6, teal=0x36776b, pine=0x1c4542, navy=0x24394b, scarlet=0xab382b,
    rose=0xe76537, green=0x57803c;
  const spines=[navy,pine,navy,0x60877e,0x793d30,0x586749,0x996732,0x345452,0x453433,0xe1c598];

  // Indexed batches: nearly everything in the room is stationary. Keep animated
  // parts in their own local frames so they can share the same palette.
  const batches = new Map();
  const matte = (options={})=>new T.MeshStandardMaterial({roughness:.87,vertexColors:true,...options});
  const flat = (intensity=1)=>new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(intensity,intensity,intensity)});
  const clay=matte(), metal=matte({roughness:.35,metalness:.36,emissive:0x351504}),
    leaves=matte({side:T.DoubleSide}), satin=matte({side:T.DoubleSide,roughness:1}),
    glow=flat(3.3), coals=flat(2.18);
  let root=scene, frame=new T.Matrix4();
  function at(x,y,z,yaw,draw,roll=0,pitch=0,scale=1){
    const prev=frame;
    const local=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    frame=prev.clone().multiply(local.scale(new V(scale,scale,scale)).setPosition(x,y,z));
    draw(); frame=prev;
  }
  function moving(x,y,z,draw){
    const oldRoot=root, oldFrame=frame, mount=new T.Group(),obj=new T.Group();
    oldRoot.add(mount);mount.applyMatrix4(frame);mount.add(obj);obj.position.set(x,y,z);
    frame=new T.Matrix4(); root=obj; draw(); root=oldRoot; frame=oldFrame; return obj;
  }
  const p=new V(), n=new V(), col=new T.Color();
  function put(mat,c,g,x=0,y=0,z=0,tone){
    const key=mat.id+':'+root.id;
    if(!batches.has(key))batches.set(key,{mat,root,P:[],N:[],C:[],U:[],I:[]});
    const {P,N,C,U,I}=batches.get(key), {position,normal,uv}=g.attributes, start=P.length/3;
    col.set(c);
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i); n.fromBufferAttribute(normal,i);
      const k=tone?tone(p,n,i):1;
      p.x+=x;p.y+=y;p.z+=z;p.applyMatrix4(frame);n.transformDirection(frame);
      P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);C.push(k*col.r,k*col.g,k*col.b);
      if(mat.map)U.push(uv.getX(i),uv.getY(i));
    }
    if(g.index)for(const id of g.index.array)I.push(start+id);
    else for(let i=0;i<position.count;i++)I.push(start+i);
  }
  function bake(){
    for(const {mat,root,P,N,C,U,I} of batches.values()){
      const g=new T.BufferGeometry();
      for(const [name,a,d] of [['position',P,3],['normal',N,3],['color',C,3],['uv',U,2]])
        if(a.length)g.setAttribute(name,new T.Float32BufferAttribute(a,d));
      g.setIndex(I);
      const obj=new T.Mesh(g,mat);
      obj.receiveShadow=!mat.isMeshBasicMaterial;
      obj.castShadow=obj.receiveShadow && mat!==leaves && mat!==metal;
      root.add(obj);
    }
    batches.clear();
  }
  function box(c,x,y,z,w,h,d,r=0,m=clay){
    r=Math.min(r,.49*Math.min(w,h,d));
    const seg=r>.074?5:r?3:1, g=new T.BoxGeometry(w,h,d,seg,seg,seg);
    const {position:a,normal:b,uv}=g.attributes;
    if(r||m===wood){
      const k=new V(w/2,h/2,d/2), axis=['x','y','z'].sort((a,b)=>k[b]-k[a]);
      const offset=rnd();
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i);n.fromBufferAttribute(b,i);
        if(m===wood){
          const [s,t,u]=axis;
          uv.setXY(i,p[s]/2+offset+abs(n[s])*p[t],p[t]+p[u]+offset);
        }
        if(!r)continue;
        n.copy(p).divide(k);
        for(const ax of axis)n[ax]=Math.sign(n[ax])*Math.max(0,abs(n[ax])*seg-1);
        n.normalize();b.setXYZ(i,n.x,n.y,n.z);
        for(const ax of axis)p[ax]=Math.sign(p[ax])*(k[ax]-r)+r*n[ax];
        a.setXYZ(i,p.x,p.y,p.z);
      }
    }
    put(m,c,g,x,y,z,(p,n)=>.9+.1*p.y/(h*.5)+.035*n.y);
  }
  const plank=(c,x,y,z,w,h,d,r=.024)=>box(c,x,y,z,w,h,d,r,wood);
  function ball(c,x,y,z,rx,ry=rx,rz=rx,m=clay,res=12){
    put(m,c,new T.SphereGeometry(1,res,Math.max(6,res*.625|0)).scale(rx,ry,rz),x,y,z,p=>.88+.14*p.y/ry);
  }
  function cyl(c,x,y,z,r,h,top=r,m=clay,res=20){
    put(m,c,new T.CylinderGeometry(top,r,h,res),x,y,z);
  }
  function disc(c,x,y,z,r,d,m=clay,res=32){
    put(m,c,new T.CylinderGeometry(r,r,d,res).rotateX(pi/2),x,y,z);
  }
  function ring(c,x,y,z,r,wire,up=false,m=metal,res=32){
    const g=new T.TorusGeometry(r,wire,7,res);if(up)g.rotateX(pi/2);
    put(m,c,g,x,y,z);
  }
  function rod(c,a,b,r,t=r,m=clay,res=8){
    const v=new V(...a), delta=new V(...b).sub(v);
    v.addScaledVector(delta,.5);
    const g=new T.CylinderGeometry(t,r,delta.length(),res);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),delta.normalize()));
    put(m,c,g,v.x,v.y,v.z);
  }
  function line(c,points,r,m=clay,steps=12,res=6){
    const curve=new T.CatmullRomCurve3(points.map(a=>new V(...a)));
    put(m,c,new T.TubeGeometry(curve,steps,r,res,false));
  }
  function poly(c,pts,z,d=0,m=clay,b=0){
    const s=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)));
    const g=d?new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:!!b,bevelSize:b,bevelThickness:b,bevelSegments:2}):new T.ShapeGeometry(s);
    put(m,c,g,0,0,z);
  }
  function star(x,y,z,r,m=glow,c=lemon,k=4){
    const pts=[];
    for(let i=0;i<k*2;i++){
      const a=i*pi/k,s=r*(i%2?(k===4?.3:.48):1);
      pts.push([x+sin(a)*s*(k===4?.77:1),y+cos(a)*s]);
    }
    poly(c,pts,z,.019,m,.004);
  }
  function cloth(c,m,w,h,fn,tone){
    const P=[],U=[],I=[],g=new T.BufferGeometry();
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      P.push(...fn(i/w,j/h));U.push(i/w,1-j/h);
      const a=j*(w+1)+i,b=a-w-1;
      if(i*j)I.push(b-1,a-1,b,b,a-1,a);
    }
    g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));
    g.setIndex(I);g.computeVertexNormals();
    put(m,c,g,0,0,0,tone?(_,__,i)=>tone(i%(w+1)/w,Math.floor(i/(w+1))/h):null);
  }

  function texture(w,h,draw){
    const cn=document.createElement('canvas');cn.width=w;cn.height=h;
    draw(cn.getContext('2d'),w,h);
    const t=new T.CanvasTexture(cn); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4;return t;
  }
  const fill=(ctx,c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  function path(ctx,points,c,weight=0){
    ctx.beginPath();points.forEach(([x,y])=>ctx.lineTo(x,y));
    if(weight){ctx.lineWidth=weight;ctx.strokeStyle=c;ctx.stroke()}
    else{ctx.fillStyle=c;ctx.fill()}
  }
  function dot(ctx,c,x,y,r,h=r){
    ctx.beginPath();ctx.ellipse(x,y,r,h,0,0,tau);ctx.fillStyle=c;ctx.fill();
  }
  function grain(ctx,w,h,count,alpha=.07){
    ctx.globalAlpha=alpha;
    for(let i=0;i<count;i++)fill(ctx,rnd()<.5?'#fff':'#280f19',rnd()*w,rnd()*h,rnd()*3+1,1+rnd());
    ctx.globalAlpha=1;
  }
  function gradient(ctx,y,y1,colors){
    const grad=ctx.createLinearGradient(0,y,0,y1);
    colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));return grad;
  }
  function halo(ctx,x,y,r,c){
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,c);grad.addColorStop(1,'transparent');dot(ctx,grad,x,y,r);
  }
  const timber=texture(512,256,(ctx,w,h)=>{
    // Cut through warped growth rings. Periodic coordinates keep knots and
    // latewood continuous across the repeating board UVs.
    const pixels=ctx.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const u=tau*i/w,v=tau*j/h;
      const knot=1/(1+32*(1-cos(u-2))+13*(1-cos(v-3)));
      const rings=23*v+4*sin(v*2+sin(u))+.68*cos(3*u+v)+14*knot;
      const seam=pow(.5+.5*cos(rings),5),fibre=sin(4*rings+.37*sin(7*u));
      const tone=233-54*seam+12*fibre-46*knot+17*cos(3*v+sin(u));
      pixels.data.set([tone,tone-7-16*seam,tone-14-21*seam,255],4*(j*w+i));
    }
    ctx.putImageData(pixels,0,0);
    for(let i=0;i<280;i++){
      const y=rnd()*h, points=[];
      for(let x=0;x<=w;x+=4)points.push([x,y+2*sin(tau*x/w+y/14)+1.4*sin(2*tau*x/w)+2.8*sin(tau*x*3/w)*cos(y/28)]);
      path(ctx,points,pick(['#fff5e55e','#77242b12','#7c403322','#ac452012']),.4+rnd()*1.8);
    }
    grain(ctx,w,h,11000,.05);
  });
  timber.wrapT=timber.wrapS=T.RepeatWrapping;
  const wood=matte({map:timber,bumpMap:timber,bumpScale:.008,roughness:.44}),glaze=matte({roughness:.23});
  function print(map,options={}){return matte({map,...options})}
  function card(m,x,y,z,w,h,up=false,c=0xffffff){
    const g=new T.PlaneGeometry(w,h);if(up)g.rotateX(-pi/2);put(m,c,g,x,y,z);
  }
  const fade=texture(128,128,ctx=>{
    const grad=ctx.createRadialGradient(64,64,0,64,64,64);
    for(const [i,v] of [[0,1],[.24,.84],[.58,.3],[1,0]])grad.addColorStop(i,`rgba(255,255,255,${v})`);
    fill(ctx,grad,0,0,128,128);
  });
  const ao=new T.MeshBasicMaterial({map:fade,transparent:true,opacity:.9,depthWrite:false,vertexColors:true});
  const aura=new T.MeshBasicMaterial({map:fade,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true});
  function shadow(x,y,z,w,d,up=true){card(ao,x,y,z,w,d,up,0x211514)}
  function auraAt(x,y,z,r,c=0x803105){card(aura,x,y,z,r,r,false,c)}

  // A gouache seascape lives just behind the arch. Keep the clouds, islands and
  // individual brushstrokes registered when the clock moves forward or backward.
  const viewMap=texture(1200,960,()=>{});
  const view=flat();view.map=viewMap;view.fog=false;
  // Beads distort only the view through the arched window, behind the brass bars.
  const weather={time:{value:0},wet:{value:0}};
  let raining=false;
  view.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,weather);
    shader.fragmentShader=`uniform float time,wet;
      float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      vec3 bead(vec2 p,float speed){
        float col=hash21(vec2(floor(p.x),speed));
        p.y+=time*speed*(.75+.45*col)+col*11.;
        vec2 cell=floor(p);float s=hash21(cell),k=hash21(cell+7.21);
        vec2 d=fract(p)-.5;d.x+=.32*sin(24.*s);d.y+=.32*cos(18.*k);
        float r=.045+.126*k;float edge=1.-smoothstep(.74*r,r,length(d));
        float glint=1.-smoothstep(.03,.075,length(d-vec2(-.025,.045)));
        return vec3(d*edge,(glint*.62+edge*d.y*2.)*step(.3,k))*smoothstep(.33,.79,s);
      }\n`+shader.fragmentShader.replace('#include <map_fragment>',`
        vec3 c=texture2D(map,vMapUv).rgb;
        if(wet>.001){
          vec2 uv=vMapUv;vec3 drop=bead(uv*vec2(34.,22.),.058)+bead(uv*vec2(63.,42.),.022);
          vec2 wind=vec2(uv.x+.146*uv.y,uv.y);
          float streak=bead(wind*vec2(142.,4.),1.95).z+bead(wind*vec2(91.,3.),2.51).z;
          vec3 behind=texture2D(map,uv+drop.xy*.42,1.22).rgb;
          behind=mix(behind,vec3(dot(behind,vec3(.23,.64,.13))),.4)*vec3(.46,.59,.67);
          c=mix(c,behind+vec3(.037,.066,.11)+.42*drop.z+.36*streak,wet);
        }
        diffuseColor.rgb*=c;
      `);
  };
  let lastSky='';
  function seascape(h,n,dusk){
    const key=Math.round(h*24)+':'+Math.round(n*80);
    if(lastSky===key)return;
    lastSky=key;seed=19064;
    const ctx=viewMap.image.getContext('2d'),w=1200,H=960;
    const mix=(a,b,c)=>{
      const channel=s=>Math.round(((a>>s&255)*(1-dusk)+(b>>s&255)*dusk)*(1-n)+(c>>s&255)*n);
      return `rgb(${channel(16)},${channel(8)},${channel(0)})`;
    };
    fill(ctx,gradient(ctx,0,548,[mix(0x51999c,0x746e79,0x0c2436),mix(0x8cc8c3,0xe28e70,0x164763),
      mix(0xd3e4cf,0xffbf79,0x497789),mix(0xffeed0,0xffed9d,0xb1a499)]),0,0,w,H);
    const sx=468+73*sin((h-10)*pi/12), sy=222+202*dusk*(1-n)+13*n;
    ctx.globalAlpha=n;
    for(let i=0;i<230;i++){
      const x=rnd()*w,y=rnd()*460,r=rnd()*2+.4;
      dot(ctx,'#fff6c4',x,y,r);
      if(r>2.15){halo(ctx,x,y,15,'#ffd28888');path(ctx,[[x-5,y],[x-1,y-1],[x,y-8],[x+1,y-1],[x+5,y],[x+1,y+1],[x,y+8],[x-1,y+1]],'#fff3bd')}
    }
    ctx.globalAlpha=1;
    halo(ctx,sx,sy,240,'#ffcc7582');halo(ctx,sx,sy,114,'#fffda990');
    dot(ctx,'#fff8be',sx,sy,56-12*n);
    if(n>.5)halo(ctx,sx,sy,108,'#ffffdf88');
    for(let i=0;i<22;i++){
      const x=rnd()*1450-220,y=130+365*rnd(),scale=.35+.85*rnd();
      const clearance=Math.hypot((x+85-sx)/1.8,y-sy);
      ctx.globalAlpha=(.27+.38*rnd())*clamp((clearance-62)/47);
      const c=mix(0xfffff6,0xffdab2,0x969ed3);
      for(let j=0;j<16;j++){
        const a=j/15, k=sin(pi*a);
        dot(ctx,c,x+a*194*scale,y-k*11*scale,(rnd()*24+24)*scale,(4+k*rnd()*30)*scale);
      }
      dot(ctx,c,x+110*scale,y+16*scale,133*scale,3*scale);
    }
    ctx.globalAlpha=1;
    for(let i=0;i<3;i++)for(const s of signs){
      const pts=[[600+s*600,564]],depth=400+120*rnd()-i*78;
      for(let j=0;j<=100;j++){
        const a=j/100;
        const h=150+53*cos(j*.184+i)+49*sin(j*.31+s)+27*cos(j*.48)+10*rnd();
        pts.push([600+s*(600-depth*a),522+i*14-pow(1-a,.5)*h]);
      }
      pts.push([600+s*(600-depth),570]);
      path(ctx,pts,[mix(0x90bab2,0xda8d80,0x497287),mix(0x568f8b,0xa56872,0x315268),mix(0x2c665e,0x745573,0x1e354b)][i]);
    }
    const horizon=533;
    fill(ctx,gradient(ctx,horizon,H,[mix(0xabdbcd,0xffc68b,0x88acb3),mix(0x5da99e,0xbe7688,0x3c7989),
      mix(0x3b8c7e,0x7b6090,0x21485d),mix(0x1b5959,0x434679,0x102836)]),0,horizon,w,H-horizon);
    for(let i=0;i<3200;i++){
      const u=rnd(),x=w*rnd(),y=horizon+u*440;
      ctx.globalAlpha=.1+.27*rnd();
      dot(ctx,rnd()<.5?'#ffeace':'#193264',x,y,(4+rnd()*36)*(.28+u),1.1+u*rnd()*1.7);
    }
    for(let i=0;i<520;i++){
      const u=rnd(),x=sx+(rnd()+rnd()-1)*(71+u*200),y=horizon+u*420;
      ctx.globalAlpha=.18+.63*rnd();dot(ctx,n>.5?'#ffe8ad':'#fff9ce',x,y,3+rnd()*17,rnd()*2+1);
    }
    ctx.globalAlpha=1;
    // Whitewashed cottages below the five swept eaves of the hill pagoda.
    ctx.save();ctx.translate(760,666);
    dot(ctx,'#fff8ccaa',15,10,205,10);
    path(ctx,[[-170,9],[-124,-21],[-97,-21],[-71,-52],[-20,-61],[16,-55],[26,-38],[91,-33],[108,-16],[140,-15],[183,10]],mix(0x39526b,0x683e53,0x212143));
    for(let i=0;i<55;i++){
      const x=rnd()*292-142,y=-39+abs(x)*.33;
      dot(ctx,pick([mix(0x417159,0x8e4847,0x2b304f),mix(0x779355,0xcd5d40,0x4d3860)]),x,y,rnd()*14+8,12+rnd()*9);
    }
    const red=mix(0xe04432,0xcb3224,0x96364c), white=mix(0xffedcd,0xffce98,0xb9aed1), blue=mix(0x283457,0x472647,0x201d3e), slate=mix(0x35424a,0x453a4b,0x181e30);
    function eaves(x,y,w,h){
      ctx.beginPath();ctx.moveTo(x-w,y-9);ctx.quadraticCurveTo(x-w*.69,y+2,x-w*.27,y-h);
      ctx.lineTo(x+w*.27,y-h);ctx.quadraticCurveTo(x+w*.69,y+2,x+w,y-9);
      ctx.quadraticCurveTo(x+w*.85,y+8,x,y+7);ctx.quadraticCurveTo(x-w*.85,y+8,x-w,y-9);
      ctx.fillStyle=slate;ctx.fill();path(ctx,[[x-w,y-9],[x-w*.55,y],[x+w*.55,y],[x+w,y-9]],'#b5b3a3',1.6);
    }
    for(const [x,y] of [[51,-73],[113,-43],[-91,-51]]){
      fill(ctx,white,x-30,y,60,39);eaves(x,y,43,21);
      for(let i=-1;i<=1;i++)fill(ctx,n>.5?'#ffd078':blue,x-5+i*17,y+10,10,17);
    }
    for(let i=0;i<5;i++){
      const w=78-i*8,y=-93-i*40;
      fill(ctx,red,-w/2,y,w,43);
      for(let j=-1;j<=1;j++)fill(ctx,n>.5?'#ffce6d':white,j*w*.3-w*.1,y+7,w*.2,17);
      fill(ctx,slate,-w*.58,y+25,w*1.16,5);eaves(0,y,w*.93,22+i*2);
    }
    path(ctx,[[-14,-280],[0,-316],[14,-280]],slate);dot(ctx,'#e8b75b',0,-316,5);
    halo(ctx,0,-241,18+n*34,'#ffe0719a');
    for(let i=0;i<44;i++)dot(ctx,'#ffe6a077',(rnd()-.5)*80,21+rnd()*170,rnd()*16+2,1.5);
    ctx.restore();
    for(let j=0;j<9;j++){
      const x=110+rnd()*481,y=320+rnd()*172,s=6+rnd()*15;
      path(ctx,[[x-s,y-7],[x-6,y-4],[x,y+2],[x+6,y-4],[x+s,y-7]],blue,2.6);
    }
    grain(ctx,w,H,38000,.05);
    viewMap.needsUpdate=true;view.color.setScalar(1.24-.1*n+.12*dusk);
  }

  const paperTile=texture(160,208,(g,w,h)=>{
    fill(g,'#efe6d4',0,0,w,h);
    for(let i=0;i<350;i++){
      const x=rnd()*w,y=rnd()*h;path(g,[[x,y],[x+12*rnd(),y+3*rnd()]],'#977e5c29',.75);
    }
    grain(g,w,h,4300);
  });
  paperTile.wrapS=paperTile.wrapT=T.RepeatWrapping;
  const paper=print(paperTile);
  function wall(x1,x2,base,top,z){
    const g=new T.PlaneGeometry(x2-x1,top-base);
    const {position,uv}=g.attributes;
    for(let i=0;i<4;i++)uv.setXY(i,(position.getX(i)+(x1+x2)/2)/.51,(position.getY(i)+(base+top)/2)/.68);
    put(paper,0xffffff,g,(x1+x2)/2,(base+top)/2,z);
  }
  // A circular opening cut through the rice-paper lattice. Stop every muntin
  // at the rim, so the lake and distant eaves remain visible from oblique angles.
  const wc=.25, wr=1.855, wy=2.785, wz=-3.6,screen=flat();
  // The two sliding fretwork screens and the moving scenery sit *behind* the
  // pierced wall. Its round cutout masks them even when looking in from the side.
  const shutters=[];
  const wingPose=new T.Object3D();
  let swallows;
  let junk,open=false,sash=0,fromSash=0,windowAt=-50;
  const sail=flat();sail.transparent=true;sail.depthWrite=false;
  sail.map=texture(384,288,g=>{
    const hull='#252842',gold='#ffda82';
    for(let i=0;i<24;i++)dot(g,i%3?'#ffe1a080':'#66415070',180+84*sin(i*4),223+2.5*i,74-2*i,1.7);
    path(g,[[42,185],[105,202],[265,201],[340,179],[291,219],[88,218]],hull);
    for(const [x,r] of [[121,45],[184,33]]){
      g.beginPath();g.arc(x,201,r,pi,tau);g.fillStyle=hull;g.fill();
      path(g,[[x-r*.72,198],[x,174],[x+r*.7,198]],'#754635');dot(g,gold,x,190,8);
    }
    path(g,[[224,202],[224,25]],hull,5);path(g,[[224,25],[149,42],[224,47]],'#9a2b29');
    path(g,[[229,52],[285,28],[306,80],[315,133],[307,180],[229,183]],'#cc3f29');
    for(let j=0;j<6;j++)path(g,[[226,52+25*j],[286+26*sin(.47*j),31+29*j]],'#7e2d2c',3);
    path(g,[[60,193],[111,207],[258,207],[315,191]],gold,3);
    halo(g,114,184,46,'#ffac4aae');dot(g,'#fff3af',114,184,7,9);
  });
  function lake(){
    for(const s of signs){
      const leaf=moving(1.19*s,wy,-.031,()=>{
        for(const x of [0,.075,.65,.78])box(x===.075?brass:bark,x*s,0,0,x===.075?.013:.043,3.76,.041);
        for(let i=-3;i<=3;i++){
          const y=.52*i;
          for(const d of [-.26,.26])box(bark,.37*s,y+d,0,.74,.035,.044);
          for(const a of signs){
            box(bark,(.36+a*.129)*s,y,0,.029,.286,.032);
            box(bark,.36*s,y+.129*a,0,.255,.029,.033);
            box(bark,(.36+.205*a)*s,y,0,.16,.021,.036);
          }
          if(i===0){ring(brass,.362*s,y,.017,.09,.014);disc(pine,.362*s,y,.004,.075,.01)}
        }
      });shutters.push({leaf,s});
    }
    junk=moving(-.66,2.166,-.072,()=>card(sail,0,0,0,.813,.61));
    // One draw for the entire flock, with each pair of wings on its own beat.
    const shape=new T.Shape([[0,-.012],[.045,.034],[.091,.037],[.153,.019],[.069,.014],[0,-.03]].map(([x,y])=>new T.Vector2(x,y)));
    swallows=new T.InstancedMesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({side:T.DoubleSide,color:ink}),12);
    swallows.applyMatrix4(frame);swallows.frustumCulled=false;root.add(swallows);
  }
  let firstBreeze=true;
  function breeze(t,n){
    const elapsed=t-windowAt;
    sash=fromSash+((open?1:0)-fromSash)*ease(elapsed/1.12);
    for(const {leaf,s} of shutters)leaf.position.x=s*(1.19+.682*sash);
    junk.position.x=-.66+sash*(.76+.54*sin(.65*elapsed));
    junk.position.y=2.166+.021*sin(t*2.65);junk.rotation.z=.031*sin(2.16*t);
    sail.color.setScalar((1.15-.42*n)*(1-.34*weather.wet.value));
    // Compile the flock's instancing shader while the room is opening.
    if(firstBreeze&&t>0&&sash<=.01){
      firstBreeze=false;swallows.visible=true;
      wingPose.position.set(0,-100,0);wingPose.updateMatrix();
      for(let i=0;i<12;i++)swallows.setMatrixAt(i,wingPose.matrix);
      swallows.instanceMatrix.needsUpdate=true;return;
    }
    swallows.visible=sash>.01;
    if(!swallows.visible)return;
    for(let i=0;i<6;i++){
      const u=(elapsed*.195+1.08-.034*i)%1;
      wingPose.position.set(3.95*u-1.981,2.86+.724*sin(pi*u)+.12*sin(6*u+i*1.27)+.091*(i%3),-.076);
      wingPose.scale.setScalar(.52+.19*(i%3));
      for(let j=0;j<2;j++){
        wingPose.rotation.set(0,j*pi,.19+.39*sin(t*8.4+i),'YXZ');
        wingPose.updateMatrix();swallows.setMatrixAt(i*2+j,wingPose.matrix);
      }
    }
    swallows.instanceMatrix.needsUpdate=true;
  }
  wall(-5.7,wc-2.37,0,5.1,wz);wall(wc+2.37,5.7,0,5.1,wz);wall(wc-2.37,wc+2.37,0,1.31,wz);
  at(wc,0,wz,0,()=>{
    const panel=new T.Shape();panel.moveTo(-2.4,.65);panel.lineTo(-2.4,5.1);panel.lineTo(2.4,5.1);panel.lineTo(2.4,.65);panel.closePath();
    const eye=new T.Path();eye.absarc(0,wy,wr,0,tau,false);panel.holes.push(eye);
    put(screen,0xf9e5bc,new T.ShapeGeometry(panel,56));
    card(view,0,2.939,-.09,4.39,3.512);
    lake();
    const edge=t=>sqrt(Math.max(0,wr*wr-t*t));
    for(const s of signs){
      for(let i=0;i<12;i++){
        const y=1.37+i*.31,start=edge(y-wy),w=2.39-start;
        plank(bark,s*(start+w/2),y,.056,w,.042,.095,0);
        if(i%3===1)plank(walnut,s*(start+w/2),y-.083,.06,w,.027,.09,0);
      }
      for(let i=1;i<=8;i++){
        const x=i*.286,y=edge(x);
        for(const [a,b] of [[1.29,wy-y],[wy+y,4.95]])if(b>a)plank(bark,x*s,(b+a)/2,.07,.044,b-a,.104,0);
      }
      plank(walnut,s*2.366,2.92,.2,.188,4.08,.37);
      plank(pine,s*2.323,2.98,.395,.044,3.8,.042,.008);
      plank(walnut,1.95*s,.69,.25,.18,1.36,.33);
    }
    for(const [r,z,d,c,m] of [[1.899,.127,.152,dark,clay],[1.923,.219,.083,walnut,clay],[1.98,.279,.016,brass,metal],[1.827,.245,.044,pine,clay],[1.788,.251,.014,brass,metal]])ring(c,0,wy,z,r,d,false,m,104);
    plank(honey,0,1.31,.285,4.74,.154,.64,.045);
    plank(walnut,0,1.18,.25,4.56,.145,.5);
    box(brass,0,1.284,.607,4.58,.012,.01,0,metal);
  });
  box(dark,0,-.1,1,11.5,.15,10);
  for(let j=0;j<19;j++){
    const z=-3.35+j*.53;
    for(let i=-2;i<=2;i++){
      const x=i*3.22+(j%3-1)*1.073;
      plank(pick([0x976846,0x93684b,0xa17959,0x987052,0x8b5c3e]),x,-.053,z,3.217,.104,.528,.014);
      for(const s of signs)for(const t of signs)cyl(bark,x+1.51*s,-.001,z+t*.148,.015,.005,.015,clay,6);
    }
  }
  for(const s of signs)at(s*5.7,0,1,-s*pi/2,()=>wall(-5.6,5.6,0,5.1,0));
  function wainscot(w){
    for(let i=0;i<w/.36;i++)plank(i%2?0x864128:0x8f442b,-w/2+.18+.36*i,.632,.04,.36,1.255,.12,.015);
    for(const [y,h,d,c] of [[.138,.276,.22,bark],[.278,.052,.235,maple],[1.18,.184,.21,walnut],[1.268,.078,.255,honey],[4.95,.35,.3,walnut],[4.746,.076,.31,honey]])
      plank(c,0,y,d/2,w,h,d);
    for(let i=-2;i<=2;i++)if(i||w<10)plank(walnut,2.685*i,2.56,.139,.255,5.12,.26,.032);
  }
  at(0,0,-3.6,0,()=>wainscot(11.4));
  for(const s of signs)at(5.7*s,0,1,-s*pi/2,()=>wainscot(9.2));
  plank(0x854021,0,5.18,1,11.5,.18,10);
  for(let j=0;j<4;j++){
    const z=-3.35+2.58*j;
    plank(bark,0,4.966,z,11.4,.323,.385);
    for(const s of signs)at(4.99*s,4.35,z,0,()=>plank(maple,0,0,0,.25,1.63,.31),-s*.78);
  }
  for(const s of signs)plank(walnut,s*2.67,4.98,.9,.22,.29,10);
  shadow(0,.005,-3.25,18,2.1);

  // Stepped corbels and a pierced lintel, pegged into the column heads.
  function bracket(x,y,z,s,k){
    at(x,y,z,0,()=>{
      const pts=[[0,0],[.89,0],[.89,-.081],[.68,-.081],[.68,-.172],[.5,-.172],[.5,-.31],[.36,-.31],[.36,-.47],[.21,-.47],[.21,-.645],[.08,-.645],[.08,-.782],[0,-.782]];
      poly(walnut,pts.map(([u,v])=>[u*s,v]),0,.126,clay,.012);
      line(honey,[[.08*s,-.61,.145],[.16*s,-.31,.145],[.32*s,-.18,.145],[.64*s,-.055,.145]],.018,metal);
      ring(brass,.144*s,-.131,.142,.066,.012);disc(pine,.144*s,-.131,.134,.061,.013);
    },0,0,k);
  }
  plank(bark,0,4.659,-3.2,11.3,.22,.324);plank(pine,0,4.522,-3.19,11.3,.065,.34);
  for(const x of [-5.32,-2.685,2.685,5.32]){
    for(const s of signs)if(abs(x+s)<5.7)bracket(x+.08*s,4.49,-3.14,s,1.06);
    for(const [i,c] of [walnut,pine,walnut].entries())plank(c,x,4.15+.128*i,-3.176,.33+.135*i,.126,.374+.079*i);
  }

  // 双鲤纹织毯：回纹边、叠水纹和一对衔花锦鲤。
  const rug=print(texture(1536,896,(g,w,h)=>{
    const red='#54837b',wine='#274c49',gold='#c3a374',pale='#e5d6ae',sea='#49756f',deep='#1c4542';
    for(const [i,c] of [[0,wine],[8,gold],[14,deep],[30,pale],[37,red],[46,wine],[52,sea],[136,wine],[143,gold],[151,deep],[172,pale],[177,wine],[185,red]])fill(g,c,i,i,w-2*i,h-2*i);
    for(let j=0;j<4;j++){
      g.save();g.translate(j===1||j===2?w:0,j>=2?h:0);g.rotate(j*pi/2);
      for(let x=64;x<(j%2?h:w)-64;x+=64)
        path(g,[[x,124],[x,64],[x+48,64],[x+48,104],[x+20,104],[x+20,83],[x+30,83]],pale,8);
      g.restore();
    }
    g.save();g.beginPath();g.rect(185,185,w-370,h-370);g.clip();
    for(let j=0;j<10;j++)for(let i=0;i<11;i++){
      const x=176+128*i+64*(j%2),y=233+j*59;
      dot(g,sea,x,y,79);g.lineWidth=4;g.strokeStyle='#9bb49a';
      for(let r=20;r<80;r+=14){g.beginPath();g.arc(x,y,r,pi,tau);g.stroke()}
    }
    for(const s of signs){
      g.save();g.translate(w/2+365*s,h/2);g.rotate(s*.55+(s<0?pi:0));
      const cinnabar='#b74b32';
      for(const d of signs){
        g.save();g.scale(1,d);path(g,[[95,1],[168,-61],[221,-78],[193,-21],[139,4]],gold);
        path(g,[[-76,-47],[-22,-113],[39,-122],[6,-58]],cinnabar);g.restore();
      }
      g.beginPath();g.moveTo(144,0);g.bezierCurveTo(-212,-228,-212,228,144,0);g.fillStyle=pale;g.fill();g.clip();
      dot(g,cinnabar,-110,0,51,71);dot(g,deep,-97,-22,10);dot(g,pale,-100,-25,3);
      for(let j=-3;j<4;j++)for(let i=0;i<7;i++){
        g.beginPath();g.arc(-45+i*27+13*(j%2),j*25,16,-1.05,1.05);g.strokeStyle=cinnabar;g.stroke();
      }
      g.restore();
    }
    g.restore();
    for(let i=0;i<w;i+=4)fill(g,'#56182725',i,0,2,h);
    for(let j=0;j<h;j+=4)fill(g,'#ffe2b422',0,j,w,2);grain(g,w,h,78000,.114);
  }));
  at(-.145,0,-.218,-.069,()=>{
    shadow(0,.007,0,9.8,5.85);
    box(pine,0,.026,0,6.83,.057,3.99,.021);card(rug,0,.056,0,6.82,3.98,true);
    for(const s of signs)for(let i=0;i<79;i++){
      const z=-1.947+i*.05;
      rod(i%4===0?maple:0xfbd39b,[3.39*s,.032,z],[(3.525+rnd()*.073)*s,.016,z+.02*rnd()],.022,.013,clay,5);
    }
  });

  function book(x,y,z,w,h,d,c,roll=0){
    at(x,y,z,0,()=>{
      box(0xffdda1,0,h/2,-.02,w*.87,h-.02,d-.023);
      for(const s of signs)box(c,s*w*.453,h/2,0,.022,h,d);
      box(c,0,h/2,d/2-.012,w,h,.064,.022);
      for(const t of [.116,.82,.892])box(brass,0,h*t,d/2+.02,w*.87,.014,.009,0,metal);
      if(w>.135){box(cream,0,.58*h,d/2+.021,w*.69,h*.23,.008);box(c,0,.58*h,d/2+.028,w*.4,.013,.01)}
      else disc(brass,0,.47*h,d/2+.022,w*.24,.013,metal,7);
    },roll);
  }
  let shelfBook,seatBook;
  function stack(x,y,z,n,w,readable=false){
    let top;
    for(let j=0;j<n;j++){
      const d=(1-.06*j)*w;
      at(x,y+j*.121+.06,z,rnd()*.36-.18,()=>{
        const draw=()=>book(d/2,0,0,.116,d,d*.7,pick(spines),pi/2);
        if(readable&&j===n-1)top={obj:moving(0,0,0,draw),width:d};else draw();
      });
    }
    return top;
  }
  function parcel(x,y,z,w,h,d,c,cord=cream,yaw=0){
    at(x,y+h/2,z,yaw,()=>{
      box(c,0,0,0,w,h,d,.028);
      box(c,0,h*.367,0,w+.021,h*.266,d+.021,.016);
      box(cord,-w*.16,0,0,.032,h+.014,d+.025,.005);
      box(cord,0,0,0,w+.024,h+.019,.036,.005);
      box(cream,w*.203,.02,d/2+.009,w*.29,h*.43,.012);
      for(let i=0;i<2;i++)box(bark,w*.194,.047-i*.036,d/2+.017,w*.176,.009,.006);
      disc(scarlet,-w*.16,.03,d/2+.022,.054,.024,clay,10);
      for(const s of signs)line(cord,[[-.16*w,h/2,0],[-.16*w+s*.084,h/2+.083,.018],[-.16*w+s*.104,h/2+.036,.008],[-.16*w,h/2+.018,0]],.012,clay,9,4);
    });
  }
  function letter(x,y,z,w,yaw,up=true){
    at(x,y,z,yaw,()=>{
      box(cream,0,0,0,w,w*.656,.025,.009);
      for(const s of signs){
        rod(honey,[s*w*.48,w*.302,.015],[0,-.066*w,.015],.009);
        rod(0xdfae78,[s*w*.47,-w*.293,.013],[0,.03*w,.013],.006);
      }
      disc(scarlet,0,-w*.04,.021,w*.094,.018,clay,10);
    },0,up?-pi/2:0);
  }
  function leaf(base,tip,w,c,angle){
    const a=new V(...base),v=new V(...tip).sub(a),side=new V(cos(angle),0,sin(angle));
    const k=v.length();
    cloth(c,leaves,2,5,(u,t)=>{
      const q=a.clone().addScaledVector(v,t).addScaledVector(side,(u-.5)*w*sin(t*pi)**.78);
      q.y+=(.27-abs(u-.5)*.2)*k*sin(t*pi);return q.toArray();
    },(u,v)=>.7+.29*v+.15*u);
  }
  function plant(x,y,z,s,c=teal,trailing=0,flowers=false){
    at(x,y,z,0,()=>{
      shadow(0,.005,0,.87,.8);
      cyl(c,0,.202,0,.214,.374,.282);cyl(c,0,.379,0,.306,.096,.306);
      ring(brass,0,.315,0,.275,.012,true);ring(honey,0,.093,0,.23,.016,true);
      cyl(dark,0,.429,0,.277,.01);
      const greens=[0x87b244,0xb1c94e,0x41966b,0x3d804d,0x1d7659,0x6fae41];
      for(let j=0;j<28;j++){
        const a=j*2.4,dist=.26+.37*rnd(),k=1.35-dist*1.43+rnd()*.35;
        leaf([0,.412,0],[dist*cos(a),k,dist*sin(a)],.182+rnd()*.19,pick(greens),a+pi/2);
      }
      for(let i=0;i<trailing;i++){
        const a=pi/2+.75*sin(i*2.4),b=.62*cos(a),f=.62*sin(a), pts=[[0,.42,0],[b*.69,.661,f*.69]],count=8+Math.floor(12*rnd());
        for(let j=0;j<count;j++){
          const p=[b+.127*sin(j*.72),.47-j*.17,f+.06*cos(j*.72)];
          pts.push(p);leaf(p,[p[0]+(j%2?.17:-.17),p[1]-.27,p[2]+.116],.18,pick(greens),j*.44);
        }
        line(green,pts,.012,leaves,count*2,4);
      }
      if(flowers)for(let i=0;i<9;i++){
        const a=i*2.4,x=.414*cos(a),z=.33*sin(a),h=1+rnd()*.578,c=pick([lemon,cream,rose,cream]);
        rod(green,[0,.421,0],[x,h,z],.014,.009,leaves,5);
        for(let j=0;j<6;j++)ball(c,x+.075*cos(j*pi/3),h+.075*sin(j*pi/3),z,.061,.063,.045,leaves,7);
        ball(brass,x,h,z+.04,.057,.057,.046,clay,8);
      }
    },0,0,s);
  }
  function vase(x,y,z,s,c){
    at(x,y,z,0,()=>{
      ball(c,0,.233,0,.21,.246,.21,clay,18);cyl(c,0,.47,0,.1,.22,.091);
      ring(brass,0,.57,0,.087,.018,true);
      for(let i=0;i<7;i++){
        const a=2.4*i,h=.82+rnd()*.44,X=.3*cos(a),Z=.3*sin(a);
        rod(green,[0,.539,0],[X,h,Z],.012,.006,leaves,5);
        ball(pick([rose,lemon,cream]),X,h,Z,.072,.084,.072,leaves,8);
      }
    },0,0,s);
  }
  // A plum cutting in a celadon meiping, with buds spaced along the older wood.
  function plum(x,y,z,size){
    at(x,y,z,.16,()=>{
      shadow(0,.004,0,.73,.62);
      const profile=[[0,0],[.136,0],[.136,.045],[.115,.071],[.156,.253],[.21,.38],[.198,.447],[.084,.522],[.069,.607],[.089,.63],[.058,.631],[.048,.586]];
      put(glaze,sky,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),32));
      for(const [r,h] of [[.133,.045],[.201,.431],[.084,.627]])ring(brass,0,h,0,r,.009,true);
      const branches=[[[0,.55,0],[-.13,.89,0],[.011,1.18,.035],[-.096,1.57,0],[.02,1.92,0]],
        [[-.086,.804,0],[-.34,1.14,.008],[-.624,1.23,.1],[-.784,1.48,.15]],[[.006,1.14,0],[.259,1.28,.07],[.439,1.653,.117]],
        [[-.05,1.39,.017],[-.326,1.54,0],[-.46,1.76,.06]],[[.234,1.282,.08],[.571,1.29,.093],[.749,1.442,.12]]];
      branches.forEach((pts,j)=>{
        line(dark,pts,j?.012:.021,clay,9,5);
        for(let i=1;i<pts.length;i++){
          const [x,y,z]=pts[i],s=i%2?1:-1,r=.04+.026*rnd();
          rod(bark,[x,y,z],[x+s*.101,y+.139,z],.008,.004);
          ball(scarlet,x+s*.101,y+.139,z,.032,.037,.032,leaves,6);
          for(let k=0;k<5;k++)ball((j+i)%3?0xffefc6:bone,x+r*cos(tau*k/5),y+r*sin(tau*k/5),z+.021,r*.72,r*.72,r*.39,leaves,6);
          ball(lemon,x,y,z+.045,r*.34,r*.34,r*.29,clay,6);
        }
      });
    },0,0,size);
  }
  // Thread-bound folios in the upper cubbies; leave one bay for porcelain.
  function casework(){
    shadow(0,.007,0,3.7,2.33);shadow(0,2,-.312,3.65,5.87,false);
    plank(dark,0,1.82,-.289,2.07,3.55,.108);
    for(const s of signs){
      plank(walnut,s*1.024,1.82,0,.148,3.56,.753);
      plank(honey,s*1.024,1.82,.378,.072,3.51,.042,.012);
    }
    for(const j of [0,1,2,3,4,5]){
      const y=.216+j*.667;
      plank(maple,0,y-.052,.018,2.119,.1,.808,.017);
      if(j===5||j===1)continue;
      shadow(0,y+.003,.12,2.83,.857);
      if(j===4||j===3){
        const split=j===4?-.166:.219;
        plank(walnut,split,y+.28,.078,.071,.57,.639);
        const volume=stack((split-.96)/2,y,.095,j===3?3:4,j===4?.65:.826,j===3&&!shelfBook);
        if(volume)shelfBook=volume;
        if(j===3)vase(.575,y,.142,.456,sky);
        else {stack(.396,y,.072,3,.774);letter(.385,y+.406,.091,.407,.21)}
        continue;
      }
      let x=-.941;
      while(x<(j===2?-.1:.74)){
        const w=.099+rnd()*.109;
        book(x+w/2,y, .11+.058*rnd(),w,.364+.193*rnd(),.413,pick(spines));x+=w+.014;
      }
      if(j===2){
        parcel(.495,y,.076,.769,.403,.562,honey,scarlet);
        letter(.438,y+.413,.317,.376,.094,false);
      }
    }
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.47;
      plank(i%2?walnut:maple,x,1.155,.071,.446,.512,.617);
      box(brass,x,1.193,.392,.244,.145,.018,.009,metal);box(cream,x,1.193,.406,.179,.085,.015);
      ball(brass,x,1.027,.42,.052,.044,.064,metal);
    }
    plank(walnut,0,3.616,0,2.29,.151,.862,.045);plank(honey,0,3.707,0,2.359,.067,.91);
    plank(bark,0,.082,0,2.272,.157,.824);
    plant(-.61,3.748,.088,.789,pine,2);stack(.36,3.75,.01,2,.776);
    parcel(.442,3.995,.031,.581,.316,.46,teal);
  }
  at(-4.459,0,-2.914,.142,casework);
  at(5.126,0,-.08,-pi/2,casework);
  at(-5.103,0,.157,pi/2,casework);

  // Tiled tea hearth, copper hood and a dark iron flue.
  let fire;
  at(-2.294,0,-2.382,.149,()=>{
    shadow(0,.012,.15,3.4,2.21);
    box(0x543741,0,.096,0,1.795,.166,1.4,.067);
    box(0x874535,0,.183,0,1.722,.074,1.342,.036);
    for(const s of signs)for(const t of signs){
      rod(pine,[s*.616,.22,t*.418],[s*.5,.501,t*.34],.086,.137);
      ball(brass,s*.616,.234,t*.418,.093,.043,.093,metal);
    }
    const iron=0x20343d;
    cyl(iron,-.222,3.16,-.254,.126,3.69,.126,clay,20);
    for(const y of [1.81,2.01,3.128,4.55]){
      cyl(pine,-.222,y,-.254,.149,.116);ring(brass,-.222,y+.056,-.254,.15,.013,true);
    }
    box(iron,0,1.036,0,1.339,1.166,.99,.136);
    for(const y of [.483,1.57]){
      box(pine,0,y,0,1.446,.164,1.098,.059);
      box(brass,0,y+.029,0,1.451,.047,1.11,.021,metal);
    }
    box(iron,0,1.661,0,1.484,.117,1.115,.055);
    for(const [c,w,h,z] of [[honey,1.168,.924,.501],[ink,1.108,.862,.536],[0xff5b0e,1.014,.733,.556],[0xab1d06,.967,.682,.57]])
      box(c,0,1.025,z,w,h,.074,.036,z>.54?coals:clay);
    for(const s of signs){
      rod(brass,[s*.608,1.388,.492],[s*.608,.82,.522],.03,.025,metal);
      for(let j=0;j<2;j++)disc(brass,s*.612,.79+.46*j,.575,.046,.087,metal,10);
      if(s>0)rod(bark,[s*.61,1.249,.64],[s*.78,1.306,.674],.046,.063);
    }
    fire=moving(0,.733,.617,()=>{
      for(let j=0;j<5;j++){
        const x=(j-2)*.169,h=[.317,.461,.571,.328,.437][j];
        ball(0xff7809,x,.101,0,.122,.139,.031,glow);
        const a=j%2?-.063:.081;
        poly(0xff8405,[[x-.12,.05],[x-.103,h*.66],[x-.057,h*.508],[x-.025,h*.777],[x+a,h],
          [x+a*.5,h*.77],[x+.117,h*.476],[x+.117,.06]],.011,0,coals);
        poly(0xffdb4a,[[x-.09,.044],[x-.058,h*.326],[x+a*.433,h*.731],[x+.075,.089]],.018,0,glow);
      }
    });
    for(let i=-3;i<=3;i++){
      rod(iron,[i*.136,.696,.652],[i*.136,.888,.652],.018);
      disc(brass,i*.136,.892,.652,.024,.037,metal,8);
    }
    for(let i=0;i<3;i++)rod(i===2?bark:ink,[-.465,.705+.052*i,.643],[.463,.733+.052*i,.643],.043);
    for(const s of signs){
      bracket(.535*s,1.416,.633,-s,.326);
      for(let i=0;i<3;i++)box(iron,s*(.445-.083*i),.984,.669,.022,.593,.025);
    }
    ring(brass,0,1.042,.661,.323,.017);ring(iron,0,1.042,.655,.349,.016,false,clay);
    auraAt(0,1.071,.69,2.56,0xb34105);
    // Copper kettle
    at(.394,1.72,.141,0,()=>{
      cyl(walnut,0,.031,0,.161,.068,.161,metal);
      ball(maple,0,.176,0,.21,.185,.201,metal,22);cyl(brass,0,.322,0,.148,.044,.113,metal);
      ball(ink,0,.371,0,.044,.038,.044);
      rod(honey,[.084,.141,0],[.312,.324,0],.087,.05,metal);
      line(ink,[[-.169,.254,0],[-.177,.479,0],[0,.555,0],[.177,.479,0],[.169,.254,0]],.026);
    });
  });
  at(-3.844,0,-1.573,.42,()=>{
    shadow(0,.01,0,1.57,1.15);
    for(let i=0;i<6;i++){
      const x=i<3?-.28+.28*i:i<5?-.14+(i-3)*.28:0,y=i<3?.164:i<5?.39:.616,z=rnd()*.12;
      disc(bark,x,y,z,.148,.616,clay,10);disc(honey,x,y,z+.315,.116,.017,clay,10);
      ring(maple,x,y,z+.326,.073,.008,false,clay,9);
    }
  });

  // Deep window seat with drawers under the upholstery.
  at(.281,0,-2.758,0,()=>{
    shadow(0,.011,0,5,2.13);plank(bark,0,.429,0,3.541,.836,1.12,.044);
    for(let i=-1;i<=1;i++){
      const x=1.113*i;
      plank(maple,x,.437,.575,1.054,.648,.089);
      plank(walnut,x,.437,.622,.919,.478,.028,.011);
      box(brass,x,.47,.645,.286,.126,.045,.02,metal);box(cream,x,.47,.673,.191,.068,.019);
      ring(brass,x,.335,.69,.081,.017);
    }
    plank(honey,0,.808,0,3.657,.129,1.2);
    box(teal,0,.962,0,3.575,.239,1.138,.112);
    box(0x80b498,0,.936,.547,3.351,.029,.051,.012);
    plum(-1.318,1.088,.022,.93);
    seatBook=stack(-.746,1.085,.202,2,.588,true);
    letter(-.224,1.113,.258,.364,.18);
    plant(1.565,1.09,-.04,.624,sky);
  });

  const originalNotes=texture(720,444,(g,w,h)=>{
    fill(g,'#ffe7b1',0,0,w,h);
    g.font='32px KaiTi, SimSun, serif';g.textAlign='center';
    ['江南小記','晨起推窗見山青','一葉漁舟出遠汀','煮茶聽雨讀閒書','花落案頭香滿袖','夜深與貓同看星'].forEach((line,i)=>{
      g.fillStyle=i?'#304544':'#943626';
      Array.from(line).forEach((v,k)=>g.fillText(v,658-52*i,76+43*k));
      fill(g,'#b691575e',686-52*i,23,2,394);
    });
    for(let j=0;j<3;j++)path(g,[[26,309],...Array.from({length:84},(_,i)=>[26+i*3.52,206+32*j-66*sin(i*.08+j)-27*cos(i*.24)+rnd()*11]),[318,333]],['#acb395','#718b77','#395957'][j]);
    dot(g,'#c8683f',91,106,32);fill(g,'#b6482a',277,353,34,34);
    fill(g,gradient(g,0,444,['#be9454','#754022']),356,0,4,444);
    grain(g,w,h,7800);
  });
  const noteMap=texture(1024,640,g=>g.drawImage(originalNotes.image,0,0,1024,640));
  const notes=print(noteMap,{emissiveMap:noteMap,emissive:0x84684f});
  let journal,brush,lastT=0,penAt=-40,hand=[],entry='',inked=-1;
  // Flatten the text once per edit. Glyph extents drive both the ink reveal
  // and the brush tip, including mixed Latin, CJK and explicit line breaks.
  function write(text){
    const next=String(text??'').replace(/\r\n?/g,'\n');
    if(next===entry)return;
    const isTyping=next.startsWith(entry)&&entry.length>0&&lastT<deskDown;
    entry=next;inked=-1;hand=[];
    const g=noteMap.image.getContext('2d');
    for(let size=66;size>=30;size-=4){
      g.font=`${size}px KaiTi,STKaiti,SimSun,serif`;
      const rows=Math.floor(526/(size*1.25)),glyphs=[];
      let x=0,line=0;
      const chars=Array.from(entry);
      for(const [j,ch] of chars.entries()){
        const width=g.measureText(ch).width;
        const tail=/[，。；！？、：,.!?]/.test(chars[j+1])?g.measureText(chars[j+1]).width:0;
        if(x+width+tail>407||ch==='\n'){line++;x=0}
        if(line>=2*rows)break;
        if(ch==='\n')continue;
        glyphs.push({ch,x:53+x+(line>=rows?512:0),y:66+(line%rows+.76)*size*1.25,width,size});x+=width;
      }
      hand=glyphs;
      if(line<rows*2)break;
      if(size===30&&hand.length)hand[hand.length-1].ch='…';
    }
    penAt=lastT-(isTyping?1.68*(1-1/Math.max(1,hand.length)):0);
    paintNote(1);
  }
  function paintNote(fraction){
    const count=Math.ceil((hand.length||39)*fraction);
    if(count===inked)return;
    inked=count;
    const g=noteMap.image.getContext('2d');
    if(!hand.length){
      g.drawImage(originalNotes.image,0,0,1024,640);
      for(let j=count;j<39;j++){
        const col=j<4?0:1+Math.floor((j-4)/7),row=j<4?j:(j-4)%7;
        fill(g,'#ffe7b1',911-col*74,67+row*62,51,51);
      }
    }
    else{
      for(const x of [0,512]){
        const wash=g.createLinearGradient(x,0,x+512,0);
        ['#d6b67f','#fff3cd','#f8e8bf','#ebd49e','#c6a36c'].forEach((c,i)=>wash.addColorStop(i/4,c));
        fill(g,wash,x,0,512,640);
        g.strokeStyle='#ae763f8a';g.lineWidth=2;g.strokeRect(x+32,35,448,565);
        for(let y=66+hand[0].size;y<600;y+=hand[0].size*1.25)fill(g,'#ab6b412b',x+44,y,424,2);
      }
      g.fillStyle='#1f3133';g.font=`${hand[0].size}px KaiTi,STKaiti,SimSun,serif`;
      for(let j=0;j<count;j++){const {ch,x,y}=hand[j];g.fillText(ch,x,y)}
      fill(g,'#ab412b',938,552,38,38);g.fillStyle='#ffe3ad';g.font='30px KaiTi,SimSun,serif';g.fillText('記',942,582);
    }
    noteMap.needsUpdate=true;
  }
  const steam=[];
  let firstStudyDraw=true;
  function mug(x,y,z){
    at(x,y,z,0,()=>{
      shadow(0,.006,0,.661,.587);
      cyl(sky,0,.033,0,.164,.061,.233,glaze);ring(brass,0,.067,0,.223,.008,true);
      cyl(bone,0,.171,0,.082,.214,.189,glaze,32);ring(teal,0,.257,0,.177,.012,true);
      cyl(0x75422a,0,.271,0,.18,.007);ball(sky,0,.284,0,.158,.051,.158,glaze,24);
      cyl(sky,0,.353,0,.032,.05,.067,glaze);ring(brass,0,.381,0,.061,.007,true);
      for(let i=0;i<3;i++){
        const mat=new T.MeshBasicMaterial({color:0xffeccf,transparent:true,vertexColors:true,depthWrite:false,opacity:.34});
        const obj=moving((i-1)*.075,.356,.014,()=>{
          line(cream,[[0,0,0],[.043,.132,0],[-.031,.257,0],[.012,.358,0]],.012,mat,12,5);
        });
        steam.push({obj,mat});
      }
    });
  }
  const lanternPaper=flat(1.42);
  lanternPaper.map=texture(256,384,(g,w,h)=>{
    fill(g,gradient(g,0,h,['#ac622f','#ffbf62','#ffe4a5','#ffc369','#a65c26']),0,0,w,h);
    for(let i=0;i<h;i+=5)fill(g,'#7a321112',0,i,w,1);
    for(const s of signs){
      const x=s<0?20:204;path(g,[[x,384],[x+s*17,252],[x-s*22,169],[x-s*37,48]],'#6f492a92',5);
      for(let j=0;j<9;j++){
        const a=j*2.4,y=140+17*j;
        path(g,[[x,y],[x+36*cos(a),y-13],[x+87*cos(a),y+68*sin(a)]],'#5541248a');
      }
    }
    grain(g,w,h,6800,.085);
  });
  function lantern(x,y,z,k){
    at(x,y,z,.09,()=>{
      for(let i=0;i<6;i++)at(0,0,0,i*pi/3,()=>{
        card(lanternPaper,0,0,.286,.333,.712);
        plank(bark,.164,0,.287,.036,.785,.038,.006);
        for(const s of signs){
          plank(walnut,0,s*.35,.295,.36,.043,.034,.005);
          box(brass,0,s*.306,.29,.324,.009,.009,0,metal);
        }
      });
      for(const s of signs){
        cyl(bark,0,s*.396,0,.392,.065,.392,clay,6);cyl(pine,0,s*.443,0,.285,.056,.243,clay,6);
        cyl(brass,0,s*.424,0,.369,.013,.369,metal,6);
      }
      auraAt(0,0,.361,1.72,0x743906);
    },0,0,k);
  }
  function lamp(x,y,z){
    at(x,y,z,0,()=>{
      shadow(0,.006,0,.96,.893);
      cyl(pine,0,.058,0,.301,.092,.265);cyl(brass,0,.111,0,.237,.058,.152,metal);
      cyl(bark,0,.433,0,.085,.596,.064);
      for(const y of [.218,.582,.636])cyl(brass,0,y,0,.092,.03,.092,metal);
      lantern(0,1.094,0,1);ball(brass,0,1.609,0,.056,.071,.056,metal);
    });
  }
  at(2.844,0,-1.427,-.4,()=>{
    shadow(0,.062,0,5.2,2.764);
    for(const s of signs)for(const t of signs){
      const x=s*1.474,z=t*.539;
      plank(walnut,x,.644,z,.169,1.179,.18);
      box(brass,x,.127,z,.179,.138,.19,.023,metal);shadow(x,.064,z,.61,.5);
    }
    for(const s of signs){
      bracket(1.48*s,.953,.551,-s,.645);
      plank(walnut,1.47*s,.307,0,.107,.116,1.069);
      plank(walnut,1.47*s,.456,0,.081,.063,1.069);
      shadow(1.47*s,.067,0,.69,2.25);
    }
    plank(bark,0,1.044,0,3.239,.308,1.285);
    for(let i=-1;i<=1;i++){
      const x=i*1.074;
      plank(walnut,x,1.046,.679,1.021,.254,.083);
      plank(bark,x,1.046,.722,.887,.186,.024,.01);
      disc(brass,x,1.046,.742,.079,.023,metal);disc(pine,x,1.046,.76,.047,.023);
      ring(brass,x,1.009,.779,.062,.013);
    }
    plank(walnut,0,1.202,0,3.472,.135,1.561,.042);
    plank(honey,0,1.278,0,3.514,.108,1.614,.034);
    box(brass,0,1.231,.79,3.384,.024,.033,.009,metal);
    at(0,1.333,0,0,()=>{
      box(pine,-.291,.022,.139,2.272,.04,1.128,.019);
      box(honey,-.291,.045,.139,2.23,.011,1.093);
      box(0x26534c,-.291,.053,.139,2.196,.012,1.057);
      at(-.272,.06,.184,.129,()=>{
        shadow(0,.003,0,1.966,1.301);
        journal=moving(0,0,0,()=>{
          box(bark,0,.034,0,1.23,.058,.811,.021);
          for(const s of signs)box(cream,.29*s,.084,0,.581,.059,.75,.02);
          cloth(0xffffff,notes,32,1,(u,v)=>[(u-.5)*1.16,.126+.048*abs(sin(u*2*pi)),(v-.5)*.743]);
          box(scarlet,.008,.125,.363,.029,.014,.215,.005);
          brush=moving(.232,.211,.415,()=>{
            cyl(ink,0,.068,0,.002,.136,.025);
            cyl(brass,0,.153,0,.026,.049,.026,metal);
            cyl(maple,0,.392,0,.021,.464,.017);
            for(const y of [.19,.57,.611])cyl(pine,0,y,0,.023,.025);
            ball(brass,0,.643,0,.023,.025,.023,metal);
          });
        });
      });
      mug(-1.074,.062,.229);
      lamp(1.096,0,-.182);
      stack(-1.187,.004,-.475,2,.627);
      letter(-1.17,.273,-.49,.411,.079);
      // A miniature brush rack, Duan inkstone, seal and a pot of cinnabar.
      at(.025,.009,-.555,0,()=>{
        shadow(0,.002,0,1.62,.405);
        for(const s of signs){plank(bark,s*.387,.383,0,.053,.76,.065);plank(walnut,s*.387,.057,0,.142,.113,.292)}
        line(bark,[[-.548,.811,0],[-.403,.761,0],[0,.759,0],[.403,.761,0],[.548,.811,0]],.035);
        for(let i=-2;i<=2;i++){
          const x=.129*i,h=.249-.035*cos(i*2.7);
          rod(brass,[x,.76,.03],[x,.649,.03],.007,.007,metal);
          rod(i%2?maple:pine,[x,.65,.032],[x,h,.032],.017,.023);
          cyl(brass,x,h,.032,.026,.053,.026,metal,10);cyl(i%2?ink:cream,x,h-.093,.032,.002,.151,.028);
        }
      });
      shadow(.575,.064,.117,.634,.727);box(ink,.583,.106,.121,.305,.087,.405,.037);
      cyl(0x101d20,.579,.151,.104,.119,.009,.119,glaze);ring(pine,.579,.161,.104,.12,.012,true,glaze);
      box(scarlet,.584,.132,.488,.126,.139,.123,.012);ball(sky,.584,.227,.488,.062,.045,.05,glaze);
      cyl(sky,.832,.033,.396,.092,.06,.095,glaze);cyl(scarlet,.832,.067,.396,.08,.01);
      letter(1.176,.03,.461,.539,-.12);
      letter(1.297,.072,.395,.453,.221);
    });
  });
  at(2.198,0,.082,.241,()=>{
    shadow(0,.064,0,1.722,1.24);
    for(let i=0;i<4;i++){
      const a=i*pi/2+.76;
      rod(walnut,[.51*cos(a),.06,.51*sin(a)],[.316*cos(a),.683,.316*sin(a)],.068,.091);
    }
    ring(honey,0,.297,0,.41,.046,true,clay);
    cyl(walnut,0,.674,0,.463,.106,.505);cyl(pine,0,.786,0,.5,.156,.482,clay,36);
    ball(teal,0,.843,0,.487,.116,.487,clay,32);ring(brass,0,.817,0,.493,.013,true);
  });

  // Horseshoe-back reading chair. A single bent rail ties into the front stiles.
  const wool=print(texture(256,512,(g,w,h)=>{
    fill(g,'#226467',0,0,w,h);
    for(let j=0;j<h;j+=128)for(const [y,k,c] of [[0,6,'#ffc374'],[12,22,'#ffdda0'],[40,5,'#ffc374'],[77,14,'#529586']])fill(g,c,0,j+y,w,k);
    for(let i=0;i<w;i+=4)fill(g,'#12233a44',i,0,1,h);grain(g,w,h,16000);
  }),{side:T.DoubleSide});
  at(-3.055,.06,.156,.73,()=>{
    shadow(0,.004,0,4.66,3.527);shadow(0,-.055,0,4.79,3.613);
    for(const s of signs)for(const t of signs){
      shadow(s*.851,.009,t*.684,.69,.65);
      rod(walnut,[s*.851,.012,t*.684],[s*.76,.369,t*.601],.101,.134);
      cyl(brass,s*.836,.075,t*.668,.102,.113,.102,metal);
    }
    plank(bark,0,.428,0,2.05,.217,1.802,.047);plank(maple,0,.576,0,2.107,.102,1.85);
    box(0xe0bb88,0,.733,.09,1.754,.268,1.594,.127);box(cream,0,.74,.883,1.547,.019,.028,.008);
    const rail=[[-1.064,1.34,.902],[-.938,1.361,.654],[-.936,1.533,-.117],[-.777,1.89,-.646],[-.47,2.023,-.834],[0,2.06,-.905]];
    line(walnut,[...rail,...rail.slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z])],.095,clay,42,12);
    at(0,1.304,-.752,0,()=>{
      plank(walnut,0,0,0,.57,1.446,.118,.034);plank(bark,0,0,.062,.49,1.381,.038);
      ring(brass,0,.464,.091,.17,.014);disc(pine,0,.464,.093,.147,.021);
      for(let i=0;i<5;i++)disc(cream,.076*sin(i*tau/5),.464+.076*cos(i*tau/5),.106,.051,.013,glaze,9);
      disc(brass,0,.464,.116,.034,.017,metal);
    },0,-.194);
    for(const s of signs){
      bracket(.874*s,.445,.714,-s,.443);
      for(const [x,y,z] of rail.slice(1,5)){
        rod(bark,[x*s,.569,z],[x*s,y,z],.056,.044);cyl(brass,x*s,y-.115,z,.052,.04,.052,metal,12);
      }
      ball(walnut,1.064*s,1.34,.902,.095);disc(brass,1.064*s,1.34,.988,.045,.014,metal);
    }
    shadow(.134,.869,-.166,1.251,.884);
    at(.122,1.239,-.186,.06,()=>{
      box(0xaa4129,0,0,0,.816,.808,.334,.16);
      for(let i=0;i<4;i++){
        at(0,0,.173,0,()=>{
          for(const s of signs){
            rod(0xb34526,[s*.14,.161,0],[0,.318,0],.012);
            rod(cream,[s*.21,.142,0],[s*.247,.229,0],.013);
          }
          disc(scarlet,0,.225,0,.024,.012,clay,9);
        },pi*i/2);
      }
      star(0,0,.172,.165,clay,cream);disc(rose,0,0,.204,.043,.024);
    },.257,-.264);
    const cover=(u,v)=>{
      const k=clamp((v-.38)*3.6),a=pi*.5*k;
      return [-1.169+u*.618+sin(6*v)*.059-.132*v*v,
        1.413-.216*(1-cos(a))-.808*Math.max(0,(v-.66)/.34)-.185*u**4+.035*sin(6*pi*u)*cos(a),
        -.367+Math.min(v,.38)*2.866+.386*sin(a)+.031*sin(7*pi*u+v)+.092*v];
    };
    cloth(0xffffff,wool,27,32,cover);
    for(let j=0;j<=19;j++){
      const [x,y,z]=cover(j/19,1);rod(cream,[x,y,z],[x+.022,y-.114-rnd()*.04,z+.018],.012,.009);
    }
  },0,0,.967);

  // The resident postmaster. A tucked tail, cream socks and a very slow breath.
  let cat,head,ear,tailPivot,lastPet=-10;
  const eyes=[];
  at(-.57,.059,-.084,.127,()=>{
    const ginger=0xf18b2f, toast=0xb94618, milk=0xffe3ad;
    shadow(0,.006,0,3.184,2.772);shadow(0,.009,0,2.374,2.061);
    cyl(walnut,0,.249,0,.724,.304,.762,clay,44);
    for(let j=0;j<32;j++){
      const a=j*tau/32;
      rod(maple,[.7*cos(a),.098,.7*sin(a)],[.761*cos(a),.415,.761*sin(a)],.027,.03);
    }
    for(let i=0;i<8;i++)ring(i%2?honey:maple,0,.104+.043*i,0,.732+i*.007,.023,true,clay,40);
    ball(0x409b89,0,.468,0,.802,.174,.802,clay,40);
    ring(cream,0,.477,0,.794,.016,true,clay,48);
    shadow(0,.641,.028,1.879,1.76);
    cat=moving(0,.608,0,()=>{
      ball(ginger,.096,.235,-.085,.554,.361,.448,clay,32);
      ball(milk,-.115,.208,.121,.31,.249,.281,clay,22);
      for(let i=0;i<4;i++){
        cloth(toast,leaves,2,14,(u,v)=>{
          const a=-.97+.412*i+.153*(u-.5)*sin(v*pi)**.69,b=-1.19+2.133*v,r=cos(a);
          return [.096+.561*sin(a),.235+.367*cos(b)*r,-.085+.455*sin(b)*r];
        });
      }
      ball(milk,-.484,.057,.33,.134,.085,.141,clay,16);
      ball(milk,-.317,.066,.431,.149,.084,.143,clay,16);
      head=moving(-.361,.304,.215,()=>{
        line(scarlet,[[-.245,-.131,-.084],[-.18,-.194,.173],[.03,-.212,.223],[.226,-.155,.121],[.287,-.121,-.053]],.029);
        ball(brass,.063,-.233,.238,.059,.057,.059,metal);
        disc(bark,.063,-.251,.293,.012,.007);
        ball(ginger,0,0,0,.339,.29,.302,clay,30);
        for(const s of signs){
          const drawEar=()=>{
            poly(ginger,[[-.121,0],[.116,0],[.082*s,.223]],-.084,.174,clay,.022);
            poly(0xdb593f,[[-.074,.023],[.068,.023],[.061*s,.178]],.092,.014,clay,.009);
          };
          if(s>0)ear=moving(.201,.163,0,drawEar);
          else at(-.201,.163,0,0,drawEar);
          ball(milk,s*.082,-.106,.239,.132,.098,.066,clay,16);
          const eyelid=moving(0,0,0,()=>line(ink,[[s*.071,.011,.301],[s*.126,-.023,.28],[s*.184,-.011,.245],[s*.202,.01,.232]],.014,clay,8));
          const eye=moving(s*.137,.006,.271,()=>at(0,0,0,s*.38,()=>{
            ball(ink,0,0,0,.065,.082,.038);ball(0x86ac79,0,-.004,.013,.059,.072,.031,glaze);
            ball(ink,-.005,.008,.025,.04,.062,.025);ball(bone,-.022,.04,.048,.016,.016,.008,coals);
          }));
          eyes.push({eye,eyelid});
          for(let i=0;i<3;i++)rod(milk,[s*.139,-.095,.286],[s*(.382-i*.022),-.094+.065*(1-i),.289],.006,.002);
          for(let j=0;j<2;j++)line(toast,[[s*.318,.021-j*.072,.032],[s*.291,.013-j*.069,.12],[s*.241,-.026-j*.057,.185]],.019);
        }
        for(let i=-1;i<=1;i++){
          const x=.086*i;
          cloth(toast,leaves,2,9,(u,v)=>{
            const a=v*(1.05+(1-abs(i))*.147),b=x*(1-.33*v)+.068*(u-.5)*(1-v*v),scale=sqrt(1-(b/.339)**2);
            return [b,.294*cos(a)*scale,.307*sin(a)*scale];
          });
        }
        ball(0x923d34,0,-.073,.314,.039,.026,.026);
        for(const s of signs)line(bark,[[0,-.085,.313],[s*.029,-.12,.311],[s*.059,-.113,.309]],.006,clay,5);
      });
    });
    tailPivot=moving(.452,.839,-.264,()=>{
      const tail=[[0,0,0],[.119,-.047,.381],[-.064,-.081,.638],[-.388,-.095,.741],[-.598,-.099,.698]];
      line(ginger,tail,.12,clay,27,12);
      ball(milk,-.583,-.102,.701,.127,.108,.116,clay,20);
      const curve=new T.CatmullRomCurve3(tail.map(a=>new V(...a)));
      for(const i of [.15,.33,.52,.69])rod(toast,curve.getPoint(i).toArray(),curve.getPoint(i+.048).toArray(),.123,.122,clay,14);
    });
  },0,0,.866);
  at(-1.4,.059,.885,.158,()=>{
    shadow(0,.007,0,1.31,1.044);stack(0,0,0,3,.691);letter(.039,.391,0,.449,-.28);
  });
  // Fluted walnut tea table; ceramic pot, two tea bowls and a trio of beeswax candles.
  const candles=[];
  let brewAt=-10,teaLid;
  function candle(x,y,z,r,h){
    cyl(honey,x,y+.015,z,r+.033,.029,r+.033,metal,24);
    cyl(0xffdc92,x,y+h/2,z,r,h,r,clay,24);
    ring(cream,x,y+h,z,r-.011,.012,true,clay);cyl(ink,x,y+h+.012,z,.007,.052);
    candles.push(moving(x,y+h+.03,z,()=>{
      ball(0xffc65c,0,.04,0,.027,.067,.026,glow);auraAt(0,.042,.034,.48,0xae4206);
    }));
  }
  at(1.04,.062,1.19,-.12,()=>{
    shadow(0,.006,0,2.92,2.83);shadow(0,.011,0,1.65,1.76);
    for(let i=0;i<6;i++)at(0,0,0,i*pi/3,()=>{
      line(walnut,[[0,.051,.435],[0,.128,.517],[0,.377,.576],[0,.511,.509],[0,.61,.414]],.046,clay,10,8);
      shadow(0,.005,.435,.326,.316);
    });
    for(const h of [.058,.534])ring(bark,0,h,0,.45,.041,true,clay);
    cyl(walnut,0,.62,0,.678,.114,.749,clay,56);cyl(honey,0,.688,0,.748,.034,.742,clay,56);
    ring(brass,0,.682,0,.744,.012,true);ring(bark,0,.705,0,.711,.012,true);
    cyl(0x754d34,0,.709,0,.693,.011,.693,wood,48);ring(brass,0,.717,0,.63,.007,true);
    at(-.238,.721,-.078,.46,()=>{
      shadow(0,0,0,.819,.804);cyl(pine,0,.041,0,.161,.07,.194);
      ball(teal,0,.198,0,.245,.195,.207,glaze,32);cyl(brass,0,.353,0,.154,.037,.153,metal);
      cyl(dark,0,.373,0,.134,.006);
      teaLid=moving(0,.376,0,()=>{
        ball(0x74bfae,0,0,0,.154,.049,.141);ball(brass,0,.075,0,.042,.041,.042,metal);
      });
      for(let i=0;i<3;i++){
        const mat=ao.clone();mat.map=fade;
        const obj=moving(0,.38,0,()=>card(mat,0,0,0,.19,.34,false,cream));
        steam.push({obj,mat,tea:true});
      }
      rod(teal,[-.15,.14,0],[-.366,.306,0],.098,.05);ring(honey,-.365,.307,0,.052,.01,true);
      ring(teal,.239,.218,0,.124,.028,false,clay);ring(brass,0,.138,0,.219,.01,true);
      for(let i=0;i<5;i++)disc(cream,.052*sin(i*tau/5),.216+.052*cos(i*tau/5),.207,.029,.012,glaze,9);
      disc(brass,0,.216,.218,.017,.011,metal);
    });
    for(const [x,z] of [[.23,.307],[-.137,.423]]){
      shadow(x,.72,z,.471,.48);shadow(x,.722,z,.218,.215);cyl(cream,x,.804,z,.061,.174,.106,glaze);cyl(0x783015,x,.891,z,.093,.006,.093,glaze);
      ring(brass,x,.891,z,.103,.008,true);ring(teal,x,.79,z,.086,.011,true);
    }
    shadow(.34,.717,-.204,.65,.58);candle(.313,.719,-.235,.095,.309);candle(.484,.719,-.079,.079,.18);candle(.172,.719,-.061,.062,.122);
  });

  // Silk-mounted ink landscape with the keeper's red seal.
  const observatory=print(texture(448,530,(g,w,h)=>{
    fill(g,'#f9efd6',0,0,w,h);dot(g,'#bf4932',148,134,49);
    for(const [i,c] of ['#acc1af','#699387','#386659','#1d413c'].entries()){
      const pts=Array.from({length:171},(_,k)=>[k*w/170,220+65*i+55*sin(k*.06+2*i)+19*cos(k*.16)-rnd()*13]);
      path(g,[[0,h],...pts,[w,h]],gradient(g,137+i*65,319+i*65,[c,'#e1dec6']));
    }
    g.fillStyle='#223730';g.font='56px KaiTi,SimSun,serif';Array.from('山居記').forEach((v,i)=>g.fillText(v,353,73+i*59));
    fill(g,'#b33924',368,211,23,24);grain(g,w,h,23000,.14);
  }));
  const seaStamp=print(texture(240,196,(g,w,h)=>{
    fill(g,'#65aac0',0,0,w,h);dot(g,'#ffd567',163,56,34);
    path(g,[[0,161],[79,48],[184,171]],'#566791');path(g,[[58,79],[79,48],[116,93],[98,86],[79,94]],'#fff2d0');
    path(g,[[70,180],[149,103],[218,171]],'#674568');fill(g,'#23748e',0,151,w,45);
    for(let i=0;i<65;i++)dot(g,'#c7e5c5',w*rnd(),154+42*rnd(),9*rnd(),1);
    grain(g,w,h,2700,.14);
  }));
  function framePrint(x,y,w,h,m){
    shadow(x,y-.055,-3.59,w*1.94,h*1.89,false);
    plank(bark,x,y,-3.518,w+.252,h+.252,.134,.021);
    box(brass,x,y,-3.439,w+.179,h+.179,.039,.019,metal);
    box(0xffe7b8,x,y,-3.412,w+.136,h+.136,.032,.011);
    card(m,x,y,-3.392,w,h);
  }
  at(3.478,3.007,-3.412,0,()=>{
    shadow(0,-.06,-.176,1.84,3.07,false);box(pine,0,0,0,1.068,2.149,.059);
    card(observatory,0,.048,.037,.908,1.537);
    for(const s of signs){rod(walnut,[-.648,s*1.071,0],[.648,s*1.071,0],.045);box(brass,0,.048+s*.792,.041,.945,.012,.013,0,metal)}
  });
  framePrint(4.673,2.314,.686,.549,seaStamp);
  let minuteHand,hourHand;
  at(4.65,3.411,-3.405,0,()=>{
    shadow(0,-.074,-.178,1.624,1.548,false);
    disc(bark,0,0,0,.508,.21);disc(pine,0,0,.102,.48,.14);
    ring(brass,0,0,.158,.462,.028);ring(honey,0,0,.173,.412,.018);
    disc(cream,0,0,.176,.396,.034,clay,48);
    for(let i=0;i<12;i++)at(0,0,.201,0,()=>box(i%3?bark:scarlet,0,.332,0,i%3?.022:.042,.063,.013),tau*i/12);
    hourHand=moving(0,0,.22,()=>rod(pine,[0,-.03,0],[0,.221,0],.033,.012));
    minuteHand=moving(0,0,.23,()=>rod(ink,[0,-.057,0],[0,.326,0],.022,.01));
    disc(scarlet,0,0,.25,.042,.05);
  });
  plank(walnut,3.888,1.68,-3.317,2.139,.093,.512);
  stack(3.706,1.729,-3.31,2,.62);plant(4.581,1.729,-3.181,.514,teal,3);
  vase(3.12,1.729,-3.287,.479,pine);
  // A brass orrery on one of the shelves, and a hanging fern in the window light.
  at(4.994,3.738,-.337,-.53,()=>{
    cyl(walnut,0,.058,0,.238,.097,.178);cyl(brass,0,.196,0,.047,.284,.038,metal);
    for(let i=0;i<3;i++)at(0,.49,0,.56*i,()=>ring(honey,0,0,0,.375-.03*i,.019),.52,-.441*i);
    ball(brass,0,.49,0,.12,.12,.12,metal);ball(sky,.271,.741,0,.087,.087,.087);
  });
  at(-4.422,3.167,-.822,0,()=>{
    for(const s of signs)rod(honey,[s*.217,.217,0],[0,1.699,0],.013);
    plant(0,0,0,.863,teal,3);
  });
  plant(3.904,.018,1.088,.918,teal);
  plant(-3.981,.018,1.039,1.089,teal);


  // Plump cushions in the bay. The piping follows a gently bulging superellipse.
  function cushion(x,y,z,s,roll,base,yarn){
    at(x,y,z,.1,()=>{
      const edge=a=>Math.sign(a)*pow(abs(a),.52),curve=a=>[.488*edge(cos(a)),.465*edge(sin(a)),.015];
      cloth(base,satin,64,22,(u,v)=>{
        const a=tau*u,k=sin(pi*v),r=k**.58*(1+.023*cos(4*a));
        return [.474*edge(cos(a))*r,.455*edge(sin(a))*r,.248*cos(pi*v)+.017*sin(a*18)*k**7];
      },(u,v)=>.99-.08*cos(u*tau*18)*sin(pi*v)**6);
      line(yarn,Array.from({length:65},(_,i)=>curve(i*tau/64)),.017,clay,64);
      for(let i=-2;i<=2;i++){
        const a=i*.18;
        line(yarn,Array.from({length:21},(_,j)=>{
          const b=j/20-.5;return [b*.72,a+.038*cos(22*b),.26-.14*(a*a+b*b*.53)];
        }),.012,clay,26,5);
      }
    },roll,-.18,s);
  }
  cushion(.984,1.526,-2.97,.932,-.16,0xe6a345,cream);
  cushion(.505,1.408,-2.711,.694,.27,0xffeacc,0x257675);
  // Suspended palace lantern with a knotted red silk tassel.
  at(-3.41,3.36,.127,0,()=>{
    rod(dark,[0,.358,0],[0,1.95,0],.015);cyl(brass,0,.388,0,.117,.187,.079,metal);
    lantern(0,0,0,1.089);ball(brass,0,-.532,0,.061,.064,.061,metal);
    cyl(scarlet,0,-.721,0,.074,.311,.028);ring(brass,0,-.596,0,.037,.011,true);
  });
  at(3.961,.02,2.434,-.513,()=>{
    shadow(0,0,0,2,.99);stack(0,0,0,3,1.252);plant(.121,.424,0,1.226,pine,1);
  });
  // A few bamboo stems, close enough for the tips to frame the reading corner.
  at(-3.492,.02,2.507,0,()=>{
    shadow(0,.004,0,1.85,1.68);cyl(pine,0,.273,0,.314,.509,.424,glaze);
    ring(sky,0,.517,0,.413,.035,true,glaze);cyl(dark,0,.523,0,.399,.011);
    for(let j=-1;j<=1;j++)for(let i=0;i<5;i++){
      const x=j*(.112+i*.073),y=.53+i*(.376-.076*abs(j));
      rod(0x778152,[x,y,0],[x+j*.073,y+.386-.076*abs(j),0],.03,.024);
      ring(0xa1a462,x,y,0,.029,.007,true,clay,9);
      if(!i)continue;
      const s=(i+j)%2?1:-1;
      rod(green,[x,y,0],[x+s*.306,y+.269,.021],.012,.005);
      for(let k=0;k<6;k++)leaf([x+s*(.27-.024*k),y+.241-.022*k,.021],[x+s*(.36+.24*cos(k*1.49)),y+.082+.319*sin(k),.223*cos(k*2)],.106,pick([0x51845d,0x779958,0x376b55]),.5*k);
    }
  });

  // An album of paired woodcuts and verses. Distinct paper faces allow a
  // turning leaf to show the old verse and the new print at the same time.
  const stories=[['渡口','潮推一葉去','帆背半山青'],['燈下','雨落窗前竹','貓眠案上書'],['星河','一篙撐碎月','滿袖帶星歸']];
  function impression(i,left){
    return texture(448,640,(g,w,h)=>{
      const navy='#203f48',verm='#b04432',gold='#eec573',cream='#ffedc5',night=i===2;
      fill(g,'#faebc8',0,0,w,h);
      g.strokeStyle='#b78555';g.lineWidth=2;g.strokeRect(26,28,396,584);
      g.save();g.beginPath();g.rect(34,36,380,568);g.clip();
      if(left){
        fill(g,gradient(g,36,460,night?['#122944','#396585','#e4b384']:i?['#75a5a0','#f1d99e','#feeec8']:['#81c4be','#fad7a4','#ffd291']),0,0,w,h);
        const sx=i===1?279:142;
        if(night)for(let j=0;j<92;j++)dot(g,cream,w*rnd(),rnd()*314,1+rnd()*2);
        dot(g,night?cream:verm,sx,182,64);
        if(night)dot(g,'#244461',sx+25,156,56);
        for(let k=0;k<4;k++){
          const points=Array.from({length:94},(_,j)=>[j*5,296+k*46+41*sin(j*.09+i+k)+15*cos(j*.25+k)-rnd()*9]);
          path(g,[[0,460],...points,[w,460]],['#8daca2','#56898a','#36656b',navy][k]);
        }
        fill(g,gradient(g,437,604,night?['#7d94a6','#163955']:['#93c8b3','#326464']),0,437,w,186);
        for(let j=0;j<148;j++)dot(g,'#ffedbfa6',j%2?w*rnd():sx+130*(rnd()-.5),439+165*rnd(),4+18*rnd(),1.35);
        if(i===1){
          path(g,[[30,370],[125,307],[262,390],[229,388],[229,494],[30,494]],navy);
          fill(g,gold,91,388,95,71);fill(g,navy,133,388,8,71);fill(g,navy,91,415,95,7);
          for(let j=0;j<4;j++){
            const x=320+47*j;path(g,[[x,584],[x-27,288],[x-112,23]],navy,7);
            for(let k=0;k<7;k++){const y=154+49*k,a=x-63+8*k;path(g,[[a,y],[a-71,y+49],[a-47,y+11]],navy)}
          }
          for(let j=0;j<90;j++){const x=w*rnd(),y=h*rnd();path(g,[[x,y],[x-8,y+30]],'#fff7de77',2)}
        }else{
          path(g,[[127,493],[331,493],[301,520],[167,520]],navy);
          path(g,[[232,477],[232,300],[143,477]],cream);path(g,[[243,346],[243,477],[318,477]],verm);
          fill(g,navy,234,291,6,204);
          for(let j=0;j<4;j++)path(g,[[255+j*24,208-j*14],[269+j*24,217-j*14],[281+j*24,201-j*14]],night?cream:navy,4);
        }
      }else{
        g.textAlign='center';
        stories[i].forEach((v,j)=>{
          g.fillStyle=j?navy:verm;g.font=`${j?72:44}px KaiTi,STKaiti,SimSun,serif`;
          Array.from(v).forEach((char,k)=>g.fillText(char,[359,250,132][j],(j?153:109)+k*(j?92:57)));
        });
        fill(g,verm,329,479,51,54);g.font='38px KaiTi,SimSun,serif';g.fillStyle=cream;g.fillText('印',354,521);
        g.fillStyle='#97633f';g.font='italic 25px Georgia';g.fillText(['I','II','III'][i],224,585);
      }
      g.restore();grain(g,w,h,12500,.11);
      const shade=g.createLinearGradient(left?w:0,0,left?w-76:76,0);shade.addColorStop(0,'#63321e75');shade.addColorStop(1,'#cda37600');fill(g,shade,0,0,w,h);
    });
  }
  const leavesByPage=stories.map((_,i)=>[impression(i,true),impression(i,false)]);
  const paperFace=map=>new T.MeshBasicMaterial({map,fog:false});
  const faces=leavesByPage[0].map(paperFace);
  let hinge,page=0,turnAt=-30,source,bookAt=-40,putBack=-40,deskAt=-40,deskDown=-40;
  const folio=moving(0,0,0,()=>{
    function half(s){
      box(pine,s*.254,0,-.046,.508,.724,.023,.01);
      box(cream,s*.249,0,-.022,.489,.692,.036,.01);
      for(let i=0;i<3;i++)box(honey,s*.495,0,-.012-i*.009,.003,.679,.002);
      const leaf=new T.PlaneGeometry(.49,.693,24,1).translate(s*.247,0,0);
      const a=leaf.attributes.position;
      for(let j=0;j<a.count;j++)a.setZ(j,.008+.023*sin(pi*abs(a.getX(j))/.494));
      root.add(new T.Mesh(leaf,faces[(s+1)/2]));
    }
    half(1);
    hinge=moving(0,0,0,()=>{
      half(-1);
      for(const s of signs){
        box(brass,-.249,s*.321,-.059,.429,.005,.004,0,metal);
        box(brass,-.249+.212*s,0,-.059,.005,.642,.004,0,metal);
      }
      ring(brass,-.249,0,-.063,.123,.006);disc(scarlet,-.249,0,-.063,.079,.01);
      for(let j=0;j<5;j++)disc(cream,-.249+.054*sin(j*tau/5),.054*cos(j*tau/5),-.072,.024,.012);
    });
    cyl(pine,0,0,-.034,.032,.714);
    for(const y of [-.302,-.248,.248,.302])cyl(brass,0,y,-.034,.034,.012,.034,metal);
    box(scarlet,.064,-.332,.002,.032,.221,.006);
    disc(brass,.064,-.441,.005,.026,.011,metal);
  });
  const turnMesh=new T.PlaneGeometry(.49,.693,32,4).translate(.245,0,0);
  const front=paperFace(leavesByPage[0][1]),reverse=paperFace(leavesByPage[1][0]);
  reverse.side=T.BackSide;
  const backMesh=turnMesh.clone(),uv=backMesh.attributes.uv;
  for(let j=0;j<uv.count;j++)uv.setX(j,1-uv.getX(j));
  backMesh.setAttribute('position',turnMesh.attributes.position);
  const turning=new T.Group();turning.add(new T.Mesh(turnMesh,front),new T.Mesh(backMesh,reverse));folio.add(turning);
  folio.visible=false;
  // Bind the latest seal impression across two curved pages, preserving the
  // whole sheet and its margins. Reuse the same two textures on later visits.
  function collect(image){
    const album=leavesByPage[stories.length]??=signs.map(()=>texture(640,900,()=>{}));
    album.forEach((leaf,i)=>{
      const g=leaf.image.getContext('2d');
      fill(g,'#f5e6c4',0,0,640,900);
      fill(g,'#2e5950',0,132,640,634);fill(g,'#c5a469',0,146,640,606);
      g.drawImage(image,640*i,0,640,640,i?0:38,149,602,600);
      g.textAlign='center';g.font='52px KaiTi,SimSun,serif';g.fillStyle='#643623';
      g.fillText(i?'潮 汐 畫 坊':'山 水 手 記',320,97);
      g.fillStyle='#4a4936';g.font='42px KaiTi,SimSun,serif';
      g.fillText(i?'帶一片江南回家':'把今天留在紙上',320,845);
      const fold=g.createLinearGradient(i?0:640,0,i?54:586,0);
      fold.addColorStop(0,'#5537176b');fold.addColorStop(1,'#55371700');fill(g,fold,0,0,640,900);
      leaf.needsUpdate=true;
    });
    page=stories.length;turnAt=-30;
  }
  function leave(){
    if(folio.visible){folio.visible=false;source.obj.visible=true}
    if(leavesByPage.length>stories.length)page=stories.length;
    turnAt=deskDown=penAt=-30;
  }
  bake();
  // Aim at a point in the room when picked up. The reader can still pan and
  // zoom around these objects, and the projected controls stay at the shelf.
  const bookPose=new T.Object3D(),deskPose=new T.Object3D(),rest=new T.Object3D();
  function pose(out,isDesk){
    const wide=clamp((camera.aspect-.67)/.79),fov=Math.tan(camera.fov*pi/360);
    const width=Math.min(.51,.77*camera.aspect),depth=(isDesk?1.23:1.025)/(2*fov*width);
    out.position.set((isDesk?.605:-.786)*wide*depth*fov,depth*fov*(isDesk?-.134:-.084),-depth);
    camera.localToWorld(out.position);
    out.quaternion.copy(camera.quaternion);out.rotateY(isDesk?-.155:.18);out.rotateX(isDesk?1.31:-.214);out.rotateZ(isDesk?-.012:.054);
    if(isDesk){
      journal.parent.worldToLocal(out.position);
      out.quaternion.premultiply(journal.parent.getWorldQuaternion(new T.Quaternion()).invert());
    }
  }
  function act(id,t=lastT,part){
    if(id!=='books')putBack=Math.min(putBack,t);
    if(id!=='desk')deskDown=Math.min(deskDown,t);
    if(id==='tea')brewAt=t;
    if(id==='cat')lastPet=t;
    if(id==='window'){
      open=!open;fromSash=sash;windowAt=t;
    }else if(id==='books'){
      if(!folio.visible){
        source=part===1?seatBook:part===2?shelfBook:camera.aspect<.97?seatBook:shelfBook;
        rest.position.set(0,0,source.width*.35);source.obj.localToWorld(rest.position);
        source.obj.getWorldQuaternion(rest.quaternion);rest.rotateY(pi/2);rest.rotateX(-pi/2);
        pose(bookPose,false);bookAt=t;folio.visible=true;source.obj.visible=false;
      }else if(t-turnAt>.72){
        front.map=leavesByPage[page][1];page=(page+1)%leavesByPage.length;
        reverse.map=leavesByPage[page][0];turnAt=Math.max(t,bookAt+1.29);
      }
      putBack=Infinity;
    }else if(id==='desk'){
      if(t>deskDown+.75){deskAt=t;pose(deskPose,true)}
      deskDown=Infinity;penAt=t+.65;
    }
  }
  const penRest=new V(.232,.211,.415),penTip=new V();
  function readAndWrite(t){
    if(folio.visible){
      if(camera.aspect<1.18)pose(bookPose,false);
      const age=t-bookAt,close=t-putBack,flight=ease(age/1.12)*(1-ease((close-.19)/.9));
      const unfold=ease((age-.55)/.85)*(1-ease(close/.54));
      folio.position.lerpVectors(rest.position,bookPose.position,flight);
      folio.position.z+=.574*sin(pi*flight);folio.position.y+=.18*sin(pi*flight)+.012*flight*sin(t*1.5);
      folio.quaternion.slerpQuaternions(rest.quaternion,bookPose.quaternion,ease((flight-.12)/.88));
      folio.scale.setScalar(1+(source.width/.724-1)*(1-flight));
      hinge.rotation.y=pi-(pi-.097)*unfold;
      const f=ease((t-turnAt)/.71);
      folio.name=page===stories.length?'画坊藏画':'江南图册';
      faces[0].map=f===1?leavesByPage[page][0]:leavesByPage[(page+leavesByPage.length-1)%leavesByPage.length][0];
      faces[1].map=f===0?front.map:leavesByPage[page][1];
      if(f>0&&f<1&&!turning.visible)effect?.('paper');
      turning.visible=f>0&&f<1;
      if(turning.visible){
        const p=turnMesh.attributes.position;
        for(let j=0;j<p.count;j++){
          const u=(j%33)/32,y=p.getY(j),a=f*(pi-.097)+sin(pi*f)*(.54*(1-u)+.56*y);
          p.setXYZ(j,.493*u*cos(a),y,.016+.493*u*sin(a)+.025*sin(u*pi));
        }
        p.needsUpdate=true;
      }
      if(close>1.1){folio.visible=false;source.obj.visible=true}
    }
    const up=ease((t-deskAt)/.82)*(1-ease((t-deskDown)/.75));
    if(up&&camera.aspect<1.18)pose(deskPose,true);
    journal.position.copy(deskPose.position).multiplyScalar(up);journal.position.y+=.38*sin(pi*up);
    journal.quaternion.identity().slerp(deskPose.quaternion,up);
    const time=t-penAt,f=clamp(time/1.68),lift=ease((time+.46)/.46)*(1-ease((time-1.72)/.48))*up;
    paintNote(up?f:1);
    const index=Math.floor(f*(hand.length||39)),glyph=hand[Math.min(hand.length-1,index)];
    const col=index<4?0:1+Math.floor((index-4)/7),row=index<4?index:(index-4)%7;
    const u=glyph?(glyph.x+glyph.width*.54)/1024:(658-52*col)/720;
    const v=glyph?(glyph.y-glyph.size*.38)/640:(65+43*row)/444;
    penTip.set((u-.5)*1.16+.018*sin(time*42),.13+.048*abs(sin(tau*u)),(v-.5)*.743+.022*cos(time*34));
    penRest.set(.232+.34*up,.211-.051*up,.415-.064*up);
    brush.position.lerpVectors(penRest,penTip,lift);brush.position.y+=.22*sin(pi*lift);
    brush.rotation.set(-pi/2+lift*(1.14+.12*cos(time*17)),-.395*(1-up),-lift*(.639+.1*sin(time*21)),'YXZ');
  }
  // Only the sun moves far enough to justify reprinting the shadow sheet.
  let shadowHour=-1;
  const hemi=new T.HemisphereLight(0xffeedf,0xef9b88,1.45);
  const sun=new T.DirectionalLight(0xffefc0,3.1),fillLight=new T.DirectionalLight(0xffd89f,1);
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.autoUpdate=false;
  sun.shadow.normalBias=.013;sun.shadow.bias=-.00018;
  Object.assign(sun.shadow.camera,{left:-5.38,right:5.38,top:4.41,bottom:-4.41,near:.06,far:16});
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.set(-1.071,0,1.04);fillLight.position.set(-2.7,4.21,4.41);
  scene.add(hemi,sun,sun.target,fillLight);
  // Sample the round aperture along the sun direction in one instanced draw.
  // Opaque furniture clips the slices; the two shutters slide with the sash.
  const shaft={value:new V()},scatter={value:0},opening={value:0};
  const layers=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2*wr,2*wr));
  layers.instanceCount=12;
  const dust=new T.Mesh(layers,new T.ShaderMaterial({
    uniforms:{shaft,scatter,opening},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform vec3 shaft;varying vec2 aperture;varying float travel;
      void main(){
        travel=(float(gl_InstanceID)+.5)/12.;aperture=position.xy;
        vec3 p=position+shaft*travel;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float scatter,opening;varying vec2 aperture;varying float travel;
      void main(){
        float edge=.05+travel*.55;
        float iris=1.-smoothstep(1.855-edge,1.855,length(aperture));
        float panel=smoothstep(1.14,1.25,abs(aperture.x)-opening*.682);
        vec2 bar=abs(fract(aperture/vec2(.37,.52)+.5)-.5);
        float lattice=mix(.18,.81,smoothstep(.04,.19,min(bar.x,bar.y)));
        float beam=iris*mix(1.,lattice,panel)*(1.-travel);
        gl_FragColor=vec4(1.,.68,.32,scatter*beam);
      }`
  }));
  dust.position.set(wc,wy,wz+.04);dust.frustumCulled=false;scene.add(dust);
  function point(x,y,z,c,power,dist){
    const l=new T.PointLight(c,power,dist,2);l.position.set(x,y,z);scene.add(l);return l;
  }
  const flameLight=point(-2.112,1.061,-1.485,0xff740f,4.121,4.85);
  const deskLight=point(3.772,2.236,-1.217,0xffb64f,3.74,5.65);
  const reading=point(-3.2,2.99,.651,0xffc473,3.7,5.25);
  const pool=point(1.309,1.408,1.157,0xffb855,2,3.91);
  const bounce=point(.24,2.98,-2.464,0xffdaa3,4.767,6);
  const target=new V();
  const spots={books:[],desk:[],window:[-.371,2.72,-3.37],cat:[-.615,.856,.169],tea:[1.094,.943,1.1]};
  function stow(){
    deskDown=Math.min(deskDown,lastT);putBack=Math.min(putBack,lastT);
  }
  function resize(aspect){
    camera.aspect=aspect;
    const side=clamp((aspect-.58)/.87);
    camera.fov=Math.max(43,Math.min(62,2*Math.atan(.714/aspect)*180/pi));
    camera.position.set(.072+side*2.67,3.53+side*.66,6.84-side*.31);
    target.set(-.192*side,1.781,-1.027+side*.569);
    camera.lookAt(target);camera.updateProjectionMatrix();
    if(putBack===Infinity)pose(bookPose,false);
    if(deskDown===Infinity)pose(deskPose,true);
    // The window-seat stack and the mug are still visible in portrait framing.
    spots.books.splice(0,3,...(aspect<.97?[-.46,1.367,-2.37]:[-4.388,2.79,-2.44]));
    spots.desk.splice(0,3,...(aspect<.75?[1.73,1.845,-1.58]:[2.692,1.642,-1.18]));
  }
  // Store the endpoints once; interpolate into the material or light itself.
  function blend(a,b){
    const day=new T.Color(a),night=new T.Color(b);
    return (out,f)=>out.copy(day).lerp(night,f);
  }
  const screenTint=blend(0xfff7e5,0x839eac),skyTint=blend(0xfff8f0,0xa0cddd),groundTint=blend(0xffcb9d,0xb68177);
  const sunTint=blend(0xfff2cb,0xffb264),moonTint=new T.Color(0x849dff),bounceTint=blend(0xfff5d8,0x77c8e4);
  function update(t,night,hour){
    const n=night, dusk=clamp(1-abs(abs(hour-12.01)-5.82)/2.25);
    const dt=Math.min(.072,Math.max(0,t-lastT));
    lastT=t;readAndWrite(t);breeze(t,n);
    weather.time.value=t;weather.wet.value+=((raining?1:0)-weather.wet.value)*(1-Math.exp(-3.73*dt));
    seascape(hour,n,dusk);
    screenTint(screen.color,n).multiplyScalar((.84-.19*n)*(1-.26*weather.wet.value));
    skyTint(hemi.color,n);hemi.intensity=.99-.35*n;
    groundTint(hemi.groundColor,n);
    if(Math.abs(shadowHour-hour)>.016){
      sun.position.set(.52+.964*sin(hour*pi/12),4.42-dusk*1.25,-3.67);
      shaft.value.subVectors(sun.target.position,sun.position).setLength(6.1);
      shadowHour=hour;sun.shadow.needsUpdate=true;
    }
    sun.intensity=(4.96-3.38*n)*(1-.76*weather.wet.value);
    opening.value=sash;
    scatter.value=(.018+.024*dusk)*(1-n)*(1-.89*weather.wet.value);
    dust.visible=scatter.value>.001;
    sunTint(sun.color,dusk).lerp(moonTint,n);
    fillLight.intensity=.68-.29*n;
    bounceTint(bounce.color,n);bounce.intensity=7.8-2.72*n;
    const f=sin(6.12*t)+.38*cos(12.94*t)+.28*sin(18.4*t);
    flameLight.intensity=(3.014+.747*n)*(1+.068*f);
    reading.intensity=3.39+2.18*n;deskLight.intensity=3.41+2.51*n;pool.intensity=(.41+1.48*n)*(1+.076*f);
    hemi.intensity*=1-.45*weather.wet.value;bounce.intensity*=1-.52*weather.wet.value;
    candles.forEach((c,i)=>{c.scale.y=1+.096*sin(9*t+i*2);c.rotation.z=.12*cos(t*7+i)});
    fire.scale.y=1+.085*f;fire.position.x=.008*sin(4*t);
    const elapsed=t-lastPet,snuggle=sin(pi*clamp(elapsed/1.7))**2;
    cat.scale.y=1+.028*sin(2.04*t)+snuggle*.107;
    cat.rotation.z=snuggle*(-.121+.05*sin(elapsed*7));
    ear.rotation.z=.134*pow(Math.max(0,sin(.821*t)),40)*sin(13*t)+snuggle*.29*sin(14*elapsed);
    minuteHand.rotation.z=-tau*(hour%1);hourHand.rotation.z=-tau*hour/12;
    const awake=ease(elapsed/.37)*(1-ease((elapsed-2.04)/.81));
    head.position.y=.304+.171*awake;
    head.rotation.set(-.16-.32*awake,.11+.36*awake,-.127+.22*snuggle,'YXZ');
    const blink=awake*(1-Math.exp(-((elapsed-1.36)**2)*116));
    // The constructor also calls update(0). Use the first live, unculled
    // study draw for the closed eyes and transparent steam, before input.
    const prime=firstStudyDraw&&t>0;
    if(prime)firstStudyDraw=false;
    for(const {eye,eyelid} of eyes){eye.visible=prime||blink>.14;eyelid.visible=blink<=.14;eye.scale.y=blink}
    tailPivot.rotation.x=-.019-.016*sin(t*2)-awake*(.097+.087*sin(6*elapsed));
    const brewing=sin(pi*clamp((t-brewAt)/2.64))**2;
    teaLid.position.y=.376+.195*brewing;teaLid.position.x=.217*brewing;teaLid.rotation.z=-.6*brewing;
    steam.forEach(({obj,mat,tea},i)=>{
      const u=(.404*t+i/3)%1;
      obj.position.y=.354+u*(tea?.87:.3);obj.position.x=.061*(i%3-1)+.036*sin(4*u+i);
      obj.scale.y=.467+u*.766;mat.opacity=(tea?.68*brewing:.277)*sin(pi*u);
      if(tea)obj.visible=prime||brewing>.001;
    });
  }
  resize(innerWidth/innerHeight);update(0,0,12);
  const labels={get window(){return open?'掩窗':'推窗'}};
  // A stack's lower volumes are part of the static shelves. They should be
  // just as easy to pick up as the top book that actually unfolds.
  function stackBounds(obj,count){
    obj.updateWorldMatrix(true,true);
    const box=new T.Box3().setFromObject(obj);
    box.min.y-=.121*(count-1);return box.expandByScalar(.04);
  }
  const targets={books:[folio,stackBounds(seatBook.obj,2),stackBounds(shelfBook.obj,3)],desk:[journal],cat:[cat],
    window:[new T.Box3().setFromCenterAndSize(new V(wc,wy,wz),new V(3.15,3.13,.12))],tea:[new T.Sphere(new V(...spots.tea),.42)]};
  return {scene,camera,resize,update,spots,targets,target,act,write,collect,stow,leave,labels,get reading(){return folio.visible},pet(t){lastPet=t},rain(on){raining=on}};
};
