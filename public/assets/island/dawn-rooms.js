// 旭日金楼 · 红绸戏台
(() => {
  'use strict';
  window.makeSunriseRoom = T => pavilion(T, false);
  window.makeOperaRoom = T => pavilion(T, true);

  const {sin,cos,abs,min,max,exp,PI:pi}=Math, tau=pi*2, sides=[-1,1];
  const mix=(a,b,t)=>a+(b-a)*t, sat=t=>max(0,min(1,t)), ease=t=>.5-.5*cos(pi*sat(t));
  const series=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n,j));
  const black=0x1b111a, ink=0x22141d, ebony=0x41181b, rose=0x761521, ruby=0xaa0b1c,
    red=0xe21522, flame=0xff4123, copper=0xa04b21, brass=0xd68129, gold=0xffb939,
    lemon=0xffe58e, ivory=0xffefd0, white=0xfff8e2, green=0x124440, jade=0x239985, mint=0x7be8c1;

  function pavilion(T,opera){
    const V=T.Vector3, v=a=>new V(...a), scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.035,96),target=new V();
    const spots={},targets={},labels={},started=Object.create(null),states=Object.create(null);
    const clothID=opera?'proscenium':'brocade';
    const sphere=(x,y,z,r)=>new T.Sphere(new V(x,y,z),r);
    function spot(id,title,xyz,...hits){
      labels[id]=title;spots[id]=xyz;targets[id]=hits;started[id]=-100;states[id]={at:0,to:0};
    }
    function position(id,t){const q=states[id];return mix(q.at,q.to,ease((t-started[id])/1.56))}
    function act(id,t,part){
      if(!states[id])return;
      states[id].at=position(id,t);states[id].to=1-states[id].to;started[id]=t;
      if(id===clothID)labels[id]=opera?(states[id].to?'拢起大幕':'拉开大幕'):(states[id].to?'放下锦帘':'拉开锦帘');
      if(id==='redBanner')labels[id]=states[id].to?'降下红旗':'升起红旗';
      if(id==='warDrum')firstStick=part===1?1:0;
    }
    let seed=opera?60773:29593,firstStick=0;
    const rnd=()=>(seed=seed*16807%2147483647)/2147483647, pick=a=>a[Math.floor(a.length*rnd())];
    // The same thread motifs run through the banners, carpets and painted beams.
    function map(w,h,draw,wrap=false){
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const g=c.getContext('2d');g.lineJoin=g.lineCap='round';draw(g,w,h);
      const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;
      if(wrap)m.wrapS=m.wrapT=T.RepeatWrapping;return m;
    }
    function rect(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
    function oval(g,c,x,y,w,h=w,r=0,line=0){
      g.beginPath();g.ellipse(x,y,w,h,r,0,tau);finish(g,c,line);
    }
    function finish(g,c,line){if(line){g.lineWidth=line;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}}
    function path(g,c,a,line=0){g.beginPath();for(const p of a)g.lineTo(...p);finish(g,c,line)}
    function grad(g,y,b,...cs){const d=g.createLinearGradient(0,y,0,b);cs.forEach((c,i)=>d.addColorStop(i/(cs.length-1),c));return d}
    function haze(g,c,x,y,w,h=w){
      g.save();g.translate(x,y);g.scale(w,h);const d=g.createRadialGradient(0,0,0,0,0,1);
      d.addColorStop(0,c);d.addColorStop(.55,c.slice(0,7)+'29');d.addColorStop(1,c.slice(0,7)+'00');rect(g,d,-1,-1,2,2);g.restore();
    }
    function grain(g,w,h,n){for(let i=0;i<n;i++)rect(g,i%2?'#ffefbd26':'#3914251e',w*rnd(),h*rnd(),.6+3*rnd(),.4+1.5*rnd())}
    function flower(g,x,y,r,c,d){
      g.save();g.translate(x,y);g.scale(r/60,r/60);
      for(let k=0;k<3;k++){
        const n=12-3*k,a=60-16*k;
        for(let j=0;j<n;j++){
          g.rotate(tau/n);g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-4,-a*.28,-28,-a*.42,-12,-a*.84);
          g.quadraticCurveTo(-4,-a*.82,0,-a);g.quadraticCurveTo(4,-a*.82,12,-a*.84);
          g.bezierCurveTo(28,-a*.42,4,-a*.28,0,0);finish(g,d);finish(g,c,2);
          path(g,c,[[0,0],[0,-a*.7]],1.3);
        }g.rotate(.32);
      }
      oval(g,c,0,0,10);oval(g,d,0,0,5);g.restore();
    }
    function cloud(g,x,y,r,c,w=2){
      g.save();g.translate(x,y);g.scale(r/100,abs(r)/100);
      for(const a of [1,.72]){
        g.save();g.scale(a,a);g.beginPath();g.moveTo(-109,23);g.bezierCurveTo(-76,26,-47,26,-56,2);
        g.bezierCurveTo(-64,-24,-38,-33,-27,-23);g.bezierCurveTo(-29,-63,31,-65,33,-26);
        g.bezierCurveTo(67,-42,87,4,54,12);g.bezierCurveTo(35,18,31,3,40,0);
        g.bezierCurveTo(7,1,14,25,-7,27);g.lineTo(-95,27);finish(g,c,w);g.restore();
      }
      path(g,c,series(46,u=>[cos(u*9)*21*u,sin(u*9)*20*u-16]),w);g.restore();
    }
    function keyPattern(g,y,w,d,c){
      for(let x=0;x<w;x+=d){g.save();g.translate(x,y);g.scale(d,d);
        path(g,c,[[0,0],[0,.66],[.74,.66],[.74,.21],[.27,.21],[.27,.42],[.5,.42]],.075);
        path(g,c,[[0,0],[1,0]],.075);g.restore()}
    }
    const silk=map(768,1024,(g,w,h)=>{
      rect(g,grad(g,0,h,'#771023','#d51022','#f02b25','#b30a1a','#720819'),0,0,w,h);
      for(let j=0;j<10;j++)for(let i=-1;i<8;i++){
        const x=(i+(j%2)*.5)*120,y=j*102;
        cloud(g,x,y,60,'#ff91493c',3);oval(g,'#ffa23244',x+30,y+44,3);
      }
      for(const x of [12,33,54,719,747])rect(g,'#ffbc51',x,0,x===33?8:3,h);
      for(let i=0;i<6;i++){
        const y=80+i*172;
        path(g,'#ffc068',series(64,u=>[108+35*sin(tau*u),y-83+172*u]),3.5);
        flower(g,110,y,48,'#ffdf86','#b54e1b');cloud(g,175,y+61,56,'#ffc76b',3.8);
      }
      keyPattern(g,h-56,w,48,'#f9c064');rect(g,'#ffce67',0,h-78,w,6);rect(g,'#e7a346',0,h-15,w,10);grain(g,w,h,28000);
    });
    const soft=map(128,128,g=>haze(g,'#ffffff',64,64,64));
    const plank=map(768,256,(g,w,h)=>{
      rect(g,grad(g,0,h,'#e7be92','#f8daaf','#edc698','#f9d3a4','#ddad83'),0,0,w,h);
      for(let i=0;i<360;i++){
        const y=rnd()*h;
        path(g,pick(['#40172b19','#7f180919','#fffae33d']),series(58,u=>[u*w,y+sin(tau*u*2+y*.03)*4+6*sin(tau*u)*sin(.2*y)+sin(tau*u*7)*cos(y*.1)]),.4+rnd()*2);
      }grain(g,w,h,9600);
    },true);
    const trim=map(1024,128,(g,w,h)=>{
      rect(g,grad(g,0,h,'#102c39','#14605d','#12333b'),0,0,w,h);
      for(const y of [5,13,112,120])rect(g,'#f6ba56',0,y,w,3);
      for(let i=0;i<4;i++){
        const x=i*256+128;
        for(const s of sides){cloud(g,x+s*74,69,-s*51,'#f6af4e',4);oval(g,'#71ccc1',x+s*120,64,5)}
        flower(g,x,64,44,'#ffdf82','#b8321e');
      }grain(g,w,h,5200);
    },true);
    const std=(opts={})=>new T.MeshStandardMaterial({vertexColors:true,roughness:.63,...opts});
    const flat=(k=1,opts={})=>new T.MeshBasicMaterial({vertexColors:true,color:new T.Color().setScalar(k),...opts});
    const alpha={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true},add={...alpha,blending:T.AdditiveBlending};
    const clay=std(), glossy=std({roughness:.265}), metal=std({roughness:.29,metalness:.39,emissive:0x361200}),
      wood=std({map:plank,roughness:.4}),enamel=std({map:trim,roughness:.48}),velvet=std({map:silk,side:T.DoubleSide,roughness:.48}),
      shine=flat(2.45),shadow=flat(1,{map:soft,...alpha}),halo=flat(1,{map:soft,...add});
    // Compact static mouldings by material, and instance repeated shapes in each
    // moving frame. The scene has no dependency on external geometry utilities.
    const batches=new Map(),instances=new Map(),basis=new T.Matrix4(),pt=new V(),n=new V(),rgb=new T.Color();
    const smallFinish=std({roughness:.39,metalness:.12});
    let parent=scene,frame=basis;
    function at(x,y,z,fn,yaw=0,roll=0,pitch=0,k=1){
      const prev=frame;
      frame=frame.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')).scale(new V(k,k,k)).setPosition(x,y,z));
      fn();frame=prev;
    }
    function joint(x,y,z,fn,simple=false){
      const old=frame,root=parent,obj=new T.Group();
      obj.userData.simple=simple;
      obj.applyMatrix4(frame.clone().multiply(new T.Matrix4().makeTranslation(x,y,z)));root.add(obj);
      parent=obj;frame=basis;fn();parent=root;frame=old;return obj;
    }
    function put(c,g,x=0,y=0,z=0,m=clay){
      if(parent.userData.simple&&(m===glossy||m===clay||m===metal))m=smallFinish;
      const key=parent.id+':'+m.id;
      if(!batches.has(key))batches.set(key,{parent,m,P:[],N:[],U:[],C:[],I:[]});
      const {P,N,U,C,I}=batches.get(key),start=P.length/3,{position,normal,uv}=g.attributes;
      rgb.set(c);
      for(let i=0;i<position.count;i++){
        pt.fromBufferAttribute(position,i);pt.x+=x;pt.y+=y;pt.z+=z;pt.applyMatrix4(frame);
        n.fromBufferAttribute(normal,i).transformDirection(frame);P.push(pt.x,pt.y,pt.z);N.push(n.x,n.y,n.z);C.push(rgb.r,rgb.g,rgb.b);
        if(m.map)U.push(uv.getX(i),uv.getY(i));
      }
      if(g.index)for(const i of g.index.array)I.push(start+i);else for(let i=0;i<position.count;i++)I.push(start+i);
    }
    function mount(obj,root,m){
      obj.receiveShadow=!m.isMeshBasicMaterial;obj.castShadow=obj.receiveShadow&&root===scene&&m!==wood;
      if(m.blending===T.AdditiveBlending)obj.renderOrder=3;root.add(obj);
    }
    function bake(){
      for(const {parent:root,g,m,items} of instances.values()){
        const mesh=new T.InstancedMesh(g,m,items.length);
        items.forEach(([mat,c],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,rgb.set(c))});mount(mesh,root,m);
      }
      for(const {parent:root,m,P,N,U,C,I} of batches.values()){
        const g=new T.BufferGeometry();g.setIndex(I);
        for(const [key,data,size] of [['position',P,3],['normal',N,3],['uv',U,2],['color',C,3]])if(data.length)g.setAttribute(key,new T.Float32BufferAttribute(data,size));
        mount(new T.Mesh(g,m),root,m);
      }
      batches.clear();instances.clear();
    }
    function whiteVertices(g){
      g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));return g;
    }
    const unitBall=whiteVertices(new T.SphereGeometry(1,9,6)),unitBox=whiteVertices(new T.BoxGeometry());
    function instance(c,g,x,y,z,w,h,d,m){
      const key=parent.id+':'+m.id+':'+g.id;
      if(!instances.has(key))instances.set(key,{parent,g,m,items:[]});
      instances.get(key).items.push([frame.clone().multiply(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z)),c]);
    }
    function ball(c,x,y,z,r,h=r,d=r,m=clay){
      if(max(r,h,d)<.13&&parent===scene)instance(c,unitBall,x,y,z,r,h,d,m);
      else {
        const w=r>.28?32:r>.13?20:r>.061?14:10;
        put(c,new T.SphereGeometry(1,w,w*.625|0).scale(r,h,d),x,y,z,m);
      }
    }
    function beam(c,x,y,z,w,h,d,m=clay){
      if(parent===scene&&m!==wood)instance(c,unitBox,x,y,z,w,h,d,m);
      else put(c,new T.BoxGeometry(w,h,d),x,y,z,m);
    }
    function cyl(c,x,y,z,r,h,b=r,m=metal,k=32){put(c,new T.CylinderGeometry(r,b,h,k),x,y,z,m)}
    function lathe(c,x,y,z,profile,m=metal,k=56){
      const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),k);
      const {position:p,uv}=g.attributes,y0=profile[0][1],dy=profile[profile.length-1][1]-y0;
      if(m.map&&dy)for(let i=0;i<p.count;i++)uv.setY(i,(p.getY(i)-y0)/dy);
      put(c,g,x,y,z,m);
    }
    function ring(c,x,y,z,r,t,m=metal,face=false){
      const g=new T.TorusGeometry(r,t,t>.04?8:5,r>1?80:r>.5?52:r>.23?32:r>.1?24:16);if(!face)g.rotateX(pi/2);put(c,g,x,y,z,m);
    }
    function line(c,a,b,r,m=metal,end=r,k=10){
      const d=v(b).sub(v(a)),g=new T.CylinderGeometry(end,r,d.length(),k),mid=v(a).add(v(b)).multiplyScalar(.5);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize()));put(c,g,mid.x,mid.y,mid.z,m);
    }
    function cord(c,points,r,m=metal,k=6){
      put(c,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v)),max(10,points.length*2),r,k),0,0,0,m);
    }
    function card(m,x,y,z,w,h,c=0xffffff,floor=false){
      const g=new T.PlaneGeometry(w,h);if(floor)g.rotateX(-pi/2);put(c,g,x,y,z,m);
    }
    function shade(x,z,w,d,y=.015){card(shadow,x,y,z,w,d,0x200914,true)}
    function light(c,x,y,z,intensity,range){const l=new T.PointLight(c,intensity,range);l.position.set(x,y,z);scene.add(l);return l}
    // Custom cloth grids are bent in place. Only moving sheets update normals.
    function sheet(m,nx,ny,shape,dynamic=false,c=0xffffff){
      const geo=new T.PlaneGeometry(1,1,nx,ny),{position:p}=geo.attributes;
      function deform(t=0,k=0){
        let i=0;for(let j=0;j<=ny;j++)for(let a=0;a<=nx;a++)p.setXYZ(i++,...shape(a/nx,j/ny,t,k));
        p.needsUpdate=true;geo.computeVertexNormals();
      }
      deform();if(!dynamic){put(c,geo,0,0,0,m);return}
      p.setUsage(T.DynamicDrawUsage);const obj=new T.Mesh(whiteVertices(geo),m);obj.applyMatrix4(frame);obj.frustumCulled=false;obj.receiveShadow=true;
      parent.add(obj);return {deform,obj};
    }

    // Painted scenery, in several depths. The valley breaks at the river so
    // that its glints lead the eye all the way back to the disk of the sun.
    const river=y=>sin((y+72)*.031+.07)*(.393*y+32)+sin(y*.008)*16;
    function landscape(g,w,h,stage){
      g.save();g.translate(w/2,h/2);g.scale(w/3200,h/1400);
      rect(g,stage?grad(g,-620,540,'#c6532d','#ffb44d','#ffde89','#ffe4a6','#ed983e'):
        grad(g,-600,160,'#511f4a','#bc3041','#f9693a','#ffb645','#ffe193','#ffbe61'),-1600,-700,3200,1400);
      const sy=stage?-258:-194,sx=stage?-259:0;
      haze(g,'#ffed8d',sx,sy,560,385);
      for(let i=0;i<72;i++){
        const a=i*tau/72+.024*rnd(),d=.01+.058*rnd();
        path(g,'#fffaa826',[[sx,sy],[sx+1400*cos(a),sy+1400*sin(a)],[sx+1400*cos(a+d),sy+1400*sin(a+d)]]);
      }
      for(let j=0;j<64;j++){
        const x=rnd()*2860-1430,y=-540+470*rnd(),s=40+170*rnd();
        for(let i=0;i<14;i++){
          const u=rnd()-.5;oval(g,i%3?'#ffdf923a':'#d831292a',x+u*s*1.6,y+13*rnd()+u*9,10+s*rnd()*.56,1+rnd()*5);
        }
      }
      haze(g,'#fffbb1',sx,sy,213);oval(g,stage?'#e84924':'#fff8bc',sx,sy,stage?120:79);
      if(!stage)oval(g,'#ffffdc',sx,sy,76);
      for(const k of [1.11,1.23,1.8])oval(g,'#fffac078',sx,sy,k*(stage?120:79),k*(stage?120:79),0,1.25);
      for(let j=0;j<19;j++){
        const s=j%2?1:-1,x=s*(58+360*rnd()),y=sy+14+rnd()*107;
        oval(g,'#ffec99bc',x,y,22+66*rnd(),1.3+2*rnd());
      }
      rect(g,grad(g,-68,294,'#ffd68b','#eda150','#ffcc6d','#a24f3e'),-1600,-68,3200,900);
      for(let j=0;j<1690;j++){
        const y=-66+376*rnd(),x=340*(rnd()+rnd()-1);
        oval(g,abs(x)<18+rnd()*34?'#ffffbb':'#fff1987c',river(y)+x,y,2+rnd()*22,.52+rnd());
      }
      const palettes=stage?['#de7b3e','#b45132','#916044','#585447','#284446','#132f36']:['#e07639','#c9513e','#994041','#793441','#4c2d43','#25203a'];
      for(let k=0;k<6;k++){
        const base=-72+42*k+5*k*k;
        for(const side of sides){
          const ridge=[],points=[],start=side*(10+8*k)+river(base),phase=5*rnd();
          for(let i=0;i<=810;i++){
            const x=i*2,angle=x*.015+phase,steep=sat(x/(280+16*k));
            const peak=55+61*(sin(angle*.64)+1)+30*sin(angle*2)+9*cos(angle*3.8)+23*sin(angle*1.7)+32*abs(cos(.56*angle));
            let noise=0;for(let a=1;a<=16;a*=2)noise+=sin(a*angle*4+phase*2)*11/a**.72;
            const y=base-steep*(peak+12*k)+noise*min(1,steep*3)-10*sin(angle)*steep;
            ridge.push(y);points.push([start+side*x,y]);
          }
          const shape=new Path2D();shape.moveTo(start,base+2);for(const p of points)shape.lineTo(...p);
          shape.lineTo(1700*side,730);
          for(let y=730;y>base;y-=2){
            const edge=river(y)+side*(10+.133*(y+72)+.38*(y-base)+2*sin(y*.16)+sin(1.31*y));
            shape.lineTo(edge,y);
          }shape.closePath();
          const c=palettes[k];g.fillStyle=grad(g,base-235,base+12,c,c,c+'ef',k===5?c:'#fbb169');g.fill(shape);
          g.save();g.clip(shape);
          for(let j=0;j<1330;j++){
            const i=1+Math.floor(rnd()*730),[x,y]=points[i],b=y+rnd()**2*105,d=(.28+rnd())*49,lit=ridge[i-1]>y;
            path(g,lit?'#ffda7636':'#21133521',[[x,b-5],[x+d*.29*side,b+19],[x+d*.5*side,b+58],[x-side*3,b+14]]);
          }
          g.restore();path(g,'#ffce6cce',points,1.35);
          if(k>=3)for(let j=0;j<470;j++){
            const i=Math.floor(30+rnd()*510),[x,y]=points[i],b=(k-2)*rnd()*3+2;
            oval(g,c,x,y+1,b*.78,b);oval(g,'#ffc074a8',x-side*b/2,y-b*.46,b*.38,b*.18);
          }
          for(let j=0;j<32;j++){
            const x=start+side*(36+rnd()*1240),y=base-13-rnd()*63;
            haze(g,'#ffcd8680',x,y,45+163*rnd(),5+24*rnd());
          }
        }
      }
      if(stage){
        for(const s of sides)for(let j=0;j<4;j++)cloud(g,s*(198+201*j),-140+sin(j*2+s)*104,s*(90+j*19),'#ffef9f',2.4);
      }
      g.restore();grain(g,w,h,stage?33000:72000);
    }

    function tassel(x,y,z,s){
      at(x,y,z,()=>{
        cyl(gold,0,-.127,0,.018,.255);ball(jade,0,-.176,0,.054,.066,.054,glossy);
        ball(gold,0,-.284,0,.086,.076,.086,metal);cyl(ruby,0,-.519,0,.064,.41,.114,glossy,20);
        for(let i=0;i<11;i++){
          const a=tau*i/11;line(i%3?red:flame,[.049*sin(a),-.336,.049*cos(a)],[.111*sin(a),-.743-rnd()*.044,.111*cos(a)],.013,clay,.012,5);
        }
        ring(lemon,0,-.362,0,.071,.012);
      },0,0,0,s);
    }
    function lantern(x,y,z,s){
      at(x,y,z,()=>{
        cyl(brass,0,.89,0,.015,1.35);ball(gold,0,.481,0,.088,.103,.088,metal);
        ball(0xff3614,0,0,0,.416,.396,.416,shine);
        for(let j=0;j<18;j++)at(0,0,0,()=>{
          const rib=series(12,u=>[0,.39*cos(pi*u),.417*sin(pi*u)]);
          put(j%3?0xc3491f:gold,new T.TubeGeometry(new T.CatmullRomCurve3(rib.map(v)),12,.009,4),0,0,0,metal);
        },j*tau/18);
        for(const q of sides){
          cyl(gold,0,q*.389,0,.172,.088,.172);ring(brass,0,q*.342,0,.214,.016);ring(lemon,0,q*.294,0,.28,.008);
          cyl(ebony,0,q*.438,0,.178,.029,.178,glossy);
        }
        tassel(0,-.444,0,1.09);card(halo,0,0,.173,2.15,2.15,0xff5913);
      },0,0,0,s);
    }
    function pillar(x,z,r){
      at(x,0,z,()=>{
        shade(0,0,r*7,r*7);
        cyl(0x990e1a,0,2.88,0,r*.939,5.76,r,glossy,44);
        lathe(ebony,0,0,0,[[r*1.63,0],[r*1.63,.1],[r*1.37,.137],[r*1.52,.25],[r*1.29,.31],[r*1.13,.37],[r,.54]],glossy);
        for(const h of [.08,.146,.296,.453,.598,.65,3.62,3.68,4.08,4.22,4.35,4.41]){
          const k=h<.16?1.62:h<.32?1.39:h<.5?1.13:1;
          ring(h===4.08?brass:gold,0,h,0,r*k,h===.598||h===4.22?.045:.021);
        }
        for(let i=0;i<12;i++){
          const a=tau*i/12;
          line(copper,[r*sin(a)*1.01,.65,r*cos(a)*1.01],[r*sin(a)*.969,3.62,r*cos(a)*.969],.009,metal);
          for(const y of [.73,3.56])ball(gold,r*sin(a),y,r*cos(a),.03,.06,.03,metal);
        }
        cyl(0xffffff,0,3.889,0,r, .39,r,enamel);cyl(0xffffff,0,.524,0,r*1.08,.138,r*1.08,enamel);
        for(let j=0;j<3;j++){
          const w=.76+j*.32;beam(j===1?green:ruby,0,4.49+j*.164,0,w,.15,w*.84,glossy);
          beam(gold,0,4.41+j*.164,0,w+.04,.035,w*.84+.04,metal);
        }
      });
    }
    function building(){
      // Long floorboards with a separate inset, embroidered roundel.
      for(let j=-11;j<28;j++){
        const z=j*.405;
        beam(pick([0x883225,0x8b3523,0x84312a,0x953e2a]),0,-.068,z,18,.134,.401,wood);
        for(const x of sides)for(const u of [2.12,6.19])beam(ebony,x*u+sin(j)*1.6,-.002,z,.016,.012,.4,glossy);
      }
      for(const s of sides){
        for(let j=0;j<3;j++)pillar(s*(j===0?5.36:4.08),-3.71+j*3.56,.256);
        beam(ebony,7.86*s,2.4,3,.33,6.2,18);beam(rose,5.52*s,5.346,3,4,.31,18);
        for(let j=0;j<7;j++){
          const z=j*1.76-3.11;
          at(s*5.51,2.21,z,()=>{
            beam(0x58131a,0,0,0,1.75,4.66,.099,glossy);beam(green,0,.29,.06,1.55,3.41,.072);
            for(let i=-3;i<=3;i++)beam(copper,i*.236,.29,.14,.037,3.37,.043,metal);
            for(let i=-5;i<=5;i++)beam(copper,0,.29+i*.312,.14,1.49,.034,.043,metal);
            card(enamel,0,-1.62,.067,1.66,.24);
          },-s*pi/2);
        }
        for(let j=0;j<2;j++)lantern(s*4.76,3.21,-2.78+3.05*j,.99);
      }
      beam(ebony,0,5.96,3,18,.26,18);
      for(let i=-5;i<=5;i++){
        beam(rose,i*1.43,5.663,3,.173,.368,17,glossy);beam(gold,i*1.43,5.472,3,.076,.023,17,metal);
        beam(ruby,0,5.49,i*1.55+3,16,.215,.182,glossy);beam(brass,0,5.372,i*1.55+3,16,.022,.103,metal);
      }
      const coffer=map(1024,256,(g,w,h)=>{
        rect(g,grad(g,0,h,'#41131c','#720420','#941320','#71111f','#360e14'),0,0,w,h);
        for(const y of [10,42,51,201,211,244])rect(g,'#f1ac4f',0,y,w,3);
        for(const y of [15,216])keyPattern(g,y,w,32,'#eb9b42');
        for(let j=0;j<4;j++){
          const x=j*256+128;
          for(const s of sides){cloud(g,x+s*93,127,s*41,'#eaa43e',4);oval(g,'#f9bd65',x+68*s,173,14,5,s*.56)}
          oval(g,'#0f5056',x,128,66);oval(g,'#ffc862',x,128,66,66,0,4);flower(g,x,128,60,'#ffd584','#b12c14');
        }grain(g,w,h,9800);
      });
      const panel=std({map:coffer,roughness:.58});
      for(const z of [-3.58,-.29,3.38,6.94]){
        beam(ebony,0,4.998,z,16,1.037,.462,glossy);
        for(let i=-5;i<5;i++)card(z>1?panel:enamel,i*1.6+.8,4.86,z+.236,1.601,z>1?.383:.229);
        for(const y of [4.387,4.47,4.658,5.015,5.139]){
          beam(y===4.47?ruby:gold,0,y,z+.081,16,y===4.47?.13:.038,.407,y===4.47?glossy:metal);
        }
        for(let j=-24;j<=24;j++){
          beam(j%2?red:green,j*.32,5.27,z+.239,.23,.228,.24);
          ball(gold,j*.32,5.27,z+.372,.061,.061,.028,metal);
        }
      }
      for(const s of sides)for(let j=0;j<3;j++){
        const x=s*(3.63-.22*j),y=3.74+j*.224;
        beam(rose,x,y,-.047,.95+.45*j,.152,.52,glossy);beam(gold,x,y-.081,-.047,.943+.45*j,.036,.547,metal);
        beam(green,x,y+.107,-.047,.813+.43*j,.087,.43,glossy);
        for(let i=0;i<3+j;i++)ball(gold,x+(.282*i-.276-j*.15)*s,y,.23,.048,.046,.037,metal);
      }
      const rug=map(1024,1024,(g,w,h)=>{
        g.translate(512,512);oval(g,'#500913',0,0,510);oval(g,'#b3131d',0,0,472);
        for(const r of [501,494,477,468,421,413,393,288,281,179])oval(g,'#f6ab39',0,0,r,r,0,r===413?6:2.7);
        for(let j=0;j<48;j++){
          g.rotate(tau/48);oval(g,'#ffcd62',0,488,6);flower(g,0,446,21,'#ffc85d','#7b1720');
          if(j%3===0){cloud(g,0,342,74,'#fba241',3.1);flower(g,0,229,46,'#fea93d','#8e1223')}
        }
        flower(g,0,0,173,'#fbb545','#8d2515');grain(g,1024,1024,32000);
      });
      card(std({map:rug,alphaTest:.44,roughness:.89}),0,.006,opera?.16:4.33,opera?6.1:5.57,opera?6.1:5.57,0xffffff,true);
      shade(0,-3.44,16,2.8);shade(0,-1.98,13,1.45);
    }

    function curtains(){
      const sheets=[],ties=[],hits=[],z=opera?-1.68:-1.21;
      let lastTime=-1,lastPull=-1;
      for(const s of sides){
        // Fold depths diminish at the tiebacks. A travelling ripple trails the pull.
        const edge=(v,k)=>mix((opera?1.08:1.68)+1.45*sin(v*pi*.77)-.72*v**6,3.58+.35*sin(pi*v)-.35*v**5,k);
        const cloth=sheet(velvet,62,24,(u,v,t,k)=>{
          const x=mix(edge(v,k),5.92,u),flutter=sin(2.1*t+16*u+v*6),a=tau*(7*u+.073*v+.035*flutter);
          const r=.183-.089*exp(-((v-.62)**2)*61);
          return [s*x,4.76-v*(4.61+.058*cos(a)+.058*flutter*v),z+r*(sin(a)+.26*sin(2*a))+.27*sin(pi*v)+.048*flutter*v];
        },true);
        sheets.push(cloth);hits.push(cloth.obj);
        const tie=joint(s*edge(.62,0),1.86,z+.385,()=>{
          for(let j=0;j<3;j++)cord(j===1?lemon:gold,[[0,.07*j,-.08],[s*.23,.07*j-.07,.17],[s*1.18,.07*j-.22,.145],[s*2.42,.07*j+.21,-.21]],.032);
          ball(gold,0,.046,.128,.14,.14,.072,metal);ball(jade,0,.046,.18,.082,.082,.052,glossy);
          tassel(0,-.053,.155,1.35);tassel(s*.188,-.052,.155,.93);
        },true);ties.push(tie);
      }
      const hit=sphere(0,3.67,z,.52);hits.push(hit);
      spot(clothID,opera?'拉开大幕':'拉开锦帘',[0,3.67,z],...hits);
      // Scalloped silk swags; each pair of gold hems follows the actual pleats.
      for(const s of sides)for(let j=0;j<(opera?2:1);j++){
        const x0=j*2.19,x1=opera?x0+2.19:4.02;
        const arc=(u,v)=>[s*mix(x0,x1,u),4.88-v*((opera?.63:.49)+(opera?.54:.41)*sin(pi*u)),z+.26+j*.12+.11*sin(19*v+2*cos(tau*u))+.07*cos(u*13)];
        sheet(velvet,42,18,arc);
        for(const f of [.956,1])cord(gold,series(32,u=>arc(u,f)),.024);
        for(let i=1;i<24;i++){
          const [x,y,b]=arc(i/24,1);line(gold,[x,y,b],[x,y-.08,b],.009,metal);
          ball(lemon,x,y-.095,b,.016,.024,.016,metal);
        }
        if(opera)tassel(s*x1,4.28,z+.37,.84);
      }
      const jewel=joint(0,4.235,z+.44,()=>{
        for(let i=0;i<12;i++)at(0,0,0,()=>ball(i%2?gold:brass,0,.168,0,.07,.158,.073,metal),0,tau*i/12);
        ball(red,0,0,.037,.164,.164,.096,glossy);ring(lemon,0,0,.109,.119,.018,metal,true);tassel(0,-.172,0,opera?.61:.317);
      },true);
      return (t,k)=>{
        const refresh=k!==lastPull||abs(t-lastTime)>=1/30;
        for(let i=0;i<2;i++){
          const sheet=sheets[i];
          if(refresh){sheet.deform(t,k);sheet.obj.geometry.boundingSphere=null}
          ties[i].position.x=sides[i]*mix(opera?2.48:3.08,3.83,k);
          ties[i].rotation.z=sides[i]*(sin(k*pi)*.24+.026*sin(t*1.8));
        }
        if(refresh){lastTime=t;lastPull=k}
        jewel.rotation.z=.034*sin(1.9*t)+.16*sin(k*2*pi);
        const p=spots[clothID];p[0]=-mix(opera?1.96:2.59,3.76,k);p[1]=3.811+.127*k;p[2]=z+.2;
        hit.center.set(...p);
      };
    }

    // Weightless flakes of gold leaf. A single dynamic points buffer covers
    // the drifting dust and a second one carries each short spray of sparks.
    function motes(n,c,size,place){
      const geo=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
      geo.setAttribute('position',p);
      const obj=new T.Points(geo,new T.PointsMaterial({color:new T.Color(c).multiplyScalar(2.5),size,map:soft,...add}));
      obj.frustumCulled=false;obj.renderOrder=4;scene.add(obj);
      const seeds=Array.from({length:n},()=>[rnd(),rnd(),rnd(),rnd()]);
      return (t,opacity=1)=>{
        obj.visible=opacity>.005;if(!obj.visible)return;obj.material.opacity=opacity;
        for(let i=0;i<n;i++)p.setXYZ(i,...place(t,...seeds[i]));p.needsUpdate=true;
      };
    }
    const dust=motes(132,0xffc754,.068,(t,a,b,c,d)=>[(a-.5)*10+.17*sin(t+d*9),(b*5+t*.156)%5,c*6-3]);
    function resonator(x,y,z,r){
      const waves=[];
      for(let i=0;i<3;i++){
        const m=flat(1.72,add),obj=joint(x,y,z,()=>ring(gold,0,0,0,r,.012,m,true));waves.push({m,obj});
      }
      const sparks=motes(46,0xffdc70,.093,(u,a,b,c,d)=>{
        const q=tau*a,l=r*(1+u*(.46+1.2*b));return [x+cos(q)*l,y+sin(q)*l+u*(1.8*d-u),z+c*u];
      });
      return age=>{
        waves.forEach(({m,obj},i)=>{
          const u=(age-.19*i)/1.38;obj.visible=u>0&&u<1;
          if(obj.visible){m.opacity=.82*(1-u)**2;obj.scale.setScalar(1+2.37*u)}
        });sparks(sat(age),1-ease(age));
      };
    }

    // One strip of warm highlights follows the painted river. Slide a soft
    // mask along it, leaving the banks and their reflections stationary.
    function riverLight(){
      const glints=map(384,368,(g,w,h)=>{
        for(let i=0;i<h;i++){
          const x=w/2+river(i-68),r=9+i*.089;
          if(i%6===0)haze(g,'#ffbd42c9',x,i,2.8*r,18);
          oval(g,i%3?'#ffde739e':'#fff9d1',x+sin(i*77)*r*.47,i,r*(.51+.35*cos(16*i)),.48+.25*sin(i*41));
        }
      });
      const band=map(2,128,(g,w,h)=>rect(g,grad(g,0,h,'#000','#000','#333','#fff','#333','#000','#000'),0,0,w,h));
      const m=flat(1.6,{...add,map:glints,alphaMap:band});
      // Match the backdrop's 50 painted pixels per world unit.
      const overlay=joint(0,.36-116/50,-24.97,()=>card(m,0,0,0,384/50,368/50));
      return age=>{
        const t=(age-.16)/1.38;
        overlay.visible=t>-.33&&t<1.33&&age>0;
        m.opacity=ease(age/.35);band.offset.y=t-.5;
      };
    }

    function sunrise(){
      seed=38881;
      const sky=flat(1.29,{map:map(3200,1400,(g,w,h)=>landscape(g,w,h,false))});
      card(sky,0,.36,-25,64,28);card(halo,0,4.24,-24.9,9.2,9.2,0xffb236);
      // Keep the golden halo behind a vermilion core, like the outdoor dawn.
      const disk=flat(1.4,{map:map(256,256,(g,w,h)=>{
        rect(g,grad(g,0,h,'#d20816','#ed200b','#ff6419'),0,0,w,h);
        for(const [x,y,r] of [[59,162,92],[159,178,61],[188,184,81],[77,211,98],[127,218,67]])
          oval(g,'#ffda7354',x,y,r,1.6);
      })});
      put(white,new T.CircleGeometry(1.49,96),0,4.243,-24.82,disk);
      const glimmer=riverLight();
      const cloudMap=map(1024,128,(g,w,h)=>{
        for(let j=0;j<87;j++){
          const x=130+rnd()*764,y=76-42*sin(pi*x/w)*rnd();
          haze(g,'#ffdd9d80',x,y,45+rnd()*108,6+rnd()*18);
        }
      });
      const mist=flat(1.25,{map:cloudMap,...alpha,opacity:.48}),banks=[];
      for(const s of sides)for(let i=0;i<3;i++)banks.push(joint(s*(5.2+1.6*i),1.69-i*1.07,-19+i*3,()=>card(mist,0,0,0,10+i*.92,1.23)));
      // Looking down past a pair of glazed double roofs on the next terrace.
      // Tile courses fan out towards each upturned corner. Only the two
      // courtyard faces of each roof can be seen from the gallery.
      const glaze=std({side:T.DoubleSide,roughness:.37,emissive:0x391207});
      for(const s of sides)at(s*5.99,-.934,-8.01,()=>{
        for(let j=0;j<2;j++){
          const height=j*.937,r=3.762-j*.471;
          for(const side of [0,-s])at(0,height,0,()=>{
            const roof=(u,w)=>{
              const a=u*2-1,d=mix(.91,r,w);
              return [a*d,.805*(1-w)**2+.815*a**8*w**2,d];
            };
            sheet(glaze,24,6,roof,false,0xb24c12);
            for(let i=0;i<=24;i++){
              const a=i/24,tip=roof(a,1);
              put(i%4?brass:gold,new T.TubeGeometry(new T.CatmullRomCurve3(series(5,w=>v(roof(a,w)))),6,i%24?.027:.062,4),0,0,0,glaze);
              ball(gold,...tip,.067,.063,.067,metal);
            }
            for(const y of [-.064,-.178])cord(y<-.1?red:gold,series(23,u=>{
              const p=roof(u,1);p[1]+=y;return p;
            }),.052,glaze);
            const tip=roof(1,1);line(gold,tip,[r+.169,tip[1]+.29,r+.169],.069,glaze,.012);
            tassel(r,tip[1]-.16,r,.761);
          },side*pi/2);
          beam(rose,0,height-.42,0,4,.928,4,glossy);
        }
        cyl(gold,0,1.768,0,.055,.35,.097);ball(lemon,0,2.014,0,.174,.197,.174,metal);
      },s*.06);
      const shaftMap=map(256,512,(g,w,h)=>{
        for(let j=0;j<240;j++){
          const x=w*(.5+(rnd()+rnd()-1)*.47),b=.01+.021*rnd();g.globalAlpha=b;
          path(g,'#ffce6a',[[128,0],[x,h],[x+2+rnd()*32,h]]);
        }
        g.globalCompositeOperation='destination-in';g.globalAlpha=1;
        rect(g,grad(g,0,h,'#ffffff14','#ffffffc8','#ffffffc1','#ffffff00'),0,0,w,h);
      });
      const shafts=flat(1.34,{map:shaftMap,...add});
      for(const s of sides)for(const [a,l,w] of [[.28,4.69,1.91],[.74,6.04,2.86],[1.15,5.64,1.31]]){
        at(0,3.37,-1.07,()=>card(shafts,0,-l/2,0,w,l),0,s*a);
      }
      const pool=flat(1.1,{map:soft,...add});
      card(pool,0,.024,1.91,2.26,10.93,0xff9a2c,true);card(pool,0,.025,2.31,6.33,8.84,0xdf6518,true);
      for(let j=0;j<67;j++)card(pool,(rnd()+rnd()-1)*1.77,.026,rnd()*7.7-1.87,.42+rnd()*1.63,.015+rnd()*.076,0xffb943,true);
      for(let j=-5;j<=5;j++){
        const x=j*1.03,z=-3.56;
        cyl(rose,x,.416,z,.074,.818,.091,glossy,12);
        for(const y of [.14,.62,.792])cyl(brass,x,y,z,.105,.044,.105,metal,12);
        ball(gold,x,.893,z,.096,.125,.096,metal);
        if(j===5)continue;
        for(const y of [.135,.695])beam(ruby,x+.515,y,z,1.04,.102,.135,glossy);
        for(const q of sides)for(let i=0;i<2;i++){
          const u=x+.515+q*(.173+i*.168);beam(rose,u,.427,z,.038,.484,.056);
          beam(rose,u+.064*q,i===0?.536:.288,z,.169,.04,.056);
        }
        at(x+.515,.418,z+.03,()=>beam(gold,0,0,0,.156,.156,.052,metal),0,pi/4);
      }
      beam(brass,0,.756,-3.56,14,.044,.19,metal);beam(ebony,0,.033,-3.56,14,.16,.22);

      // A cast-bronze temple bell. The shoulder, studs, sound bow and
      // suspension loop all move together about the upper shackle.
      const bx=-2.405,bz=.39;
      const bronze=std({metalness:.36,roughness:.35,emissive:0x2d1304,map:map(1024,512,(g,w,h)=>{
        rect(g,grad(g,0,h,'#944414','#48241d','#ac6e28','#997330','#654327','#442218','#9c5a1c'),0,0,w,h);
        for(let i=0;i<8;i++){
          const x=64+128*i;
          cloud(g,x+15,93,61,'#ffcd68',3.5);cloud(g,x+15,409,66,'#ffce68',3.5);
          for(let j=1;j<5;j++)oval(g,'#ffcb68',x,268,56-j*5,69-j*5,0,2.5);
          flower(g,x,268,45,'#ffe594','#b67f30');
        }
        for(const y of [40,130,176,193,344,365,446,491])rect(g,'#ffcb67',0,y,w,4);
        for(const y of [139,455])keyPattern(g,y,w,32,'#fadb79');grain(g,w,h,41000);
      })});
      shade(bx,bz,3.38,2.06);
      for(const s of sides){
        const x=bx+s*.862;
        shade(x,bz,.58,1.76);beam(ebony,x,.123,bz,.279,.221,1.12,glossy);
        for(const p of sides)beam(brass,x,.13,bz+p*.472,.294,.235,.07,metal);
        cyl(rose,x,1.78,bz,.089,3.38,.122,glossy);cyl(gold,x,3.492,bz,.112,.242,.119);
        for(const y of [.321,.465,2.914,3.174,3.31])ring(gold,x,y,bz,y>2?.097:.117,.025);
        ball(gold,x,3.648,bz,.102,.14,.102,metal);
        for(const u of sides)line(rose,[x,.181,bz+.449*u],[x,.768,bz],.048,glossy);
        cord(brass,[[x,2.92,bz],[x-.087*s,3.106,bz],[x-.381*s,3.324,bz]],.046);
      }
      for(const [h,r,c] of [[3.344,.106,rose],[3.454,.034,gold],[3.23,.022,brass]]){
        cord(c,series(24,u=>[bx+(u-.5)*2.43,h+.194*(2*u-1)**6,bz]),r,c===rose?glossy:metal,10);
      }
      for(const q of sides){ball(gold,bx+q*1.215,3.552,bz,.079,.085,.078,metal);tassel(bx+q*1.102,3.323,bz,.87)}
      const bell=joint(bx,3.252,bz,()=>{
        ring(gold,0,-.163,0,.144,.053,metal,true);
        for(const s of sides)cord(brass,[[0,-.152,0],[.128*s,-.16,0],[.226*s,-.278,0],[.199*s,-.42,0]],.064);
        lathe(0xffffff,0,0,0,[[.693,-2.014],[.679,-1.93],[.573,-1.786],[.513,-1.32],[.465,-.771],[.44,-.579],[.36,-.469],[.245,-.41],[0,-.378]],bronze,64);
        cyl(ink,0,-2.011,0,.68,.052,.67,clay,56);
        for(const [y,r,t] of [[-.418,.212,.039],[-.486,.36,.03],[-.633,.454,.024],[-.798,.477,.027],[-.944,.5,.019],[-1.49,.543,.021],[-1.541,.558,.022],[-1.809,.584,.035],[-1.951,.694,.041],[-2.043,.703,.037]])ring(gold,0,y,0,r,t);
        for(let j=0;j<24;j++){
          const a=j*tau/24;
          for(const [h,r] of [[-.856,.489],[-1.615,.564]])ball(gold,r*sin(a),h,r*cos(a),.034,.034,.034,metal);
        }
        ball(brass,0,-2.1,0,.122,.167,.122,metal);tassel(0,-2.209,0,.808);
      });
      const mallet=joint(bx+.901,2.246,bz+.317,()=>{
        line(copper,[0,0,0],[-.018,-.811,0],.041,glossy,.049);
        line(rose,[-.23,-.82,0],[.184,-.82,0],.094,glossy,.096,24);
        for(const q of sides)line(gold,[q*.121,-.82,0],[q*.167,-.82,0],.103,metal,.103,24);
        tassel(.151,-.88,0,.75);
      },true);
      spot('morningBell','敲响晨钟',[bx,1.948,bz+.426],bell,mallet,sphere(bx,1.938,bz,.718));
      const ripple=resonator(bx,1.74,bz+.67,.635);
      const birds=[];
      for(let j=0;j<6;j++){
        const wings=[];
        const bird=joint(0,0,0,()=>{
          ball(ebony,0,0,0,.14,.041,.042);
          for(const s of sides)wings.push(joint(0,0,0,()=>{
            cord(ebony,[[0,0,0],[.18*s,.12,0],[.38*s,.142,0],[.54*s,.076,0]],.026,clay,5);
          }));
        });birds.push({bird,wings});
      }

      // Wind travels down the free edge of the banner, even while hoisting.
      const fx=1.67,fz=.19;
      shade(fx,fz,1.949,1.06);
      lathe(rose,fx,0,fz,[[.51,.012],[.51,.084],[.417,.118],[.37,.199],[.246,.251],[.21,.388],[.14,.47],[.093,.532]],glossy);
      for(const [h,r] of [[.06,.504],[.146,.416],[.274,.241],[.451,.166],[.53,.094]])ring(gold,fx,h,fz,r,.024);
      cyl(brass,fx,2.139,fz,.042,3.378,.059);cyl(gold,fx,3.792,fz,.075,.15,.075);
      ball(gold,fx,3.954,fz,.119,.148,.119,metal);ball(lemon,fx,4.109,fz,.042,.065,.042,metal);
      line(0xf8c473,[fx-.03,.545,fz],[fx-.03,3.767,fz],.008);
      const bannerMat=std({side:T.DoubleSide,emissive:0x4d0103,roughness:.32,map:map(512,384,(g,w,h)=>{
        rect(g,grad(g,0,h,'#ff351a','#ee0a0e','#dc0214','#fa1e11'),0,0,w,h);
        rect(g,'#ffb840',0,0,11,h);for(const y of [5,h-7])rect(g,'#ff8a57',0,y,w,2);
        for(let i=0;i<260;i++)rect(g,'#ffe2ab11',rnd()*w,0,.55,h);grain(g,w,h,5400);
      })});
      let fabric;
      const flag=joint(fx,2.334,fz,()=>{
        fabric=sheet(bannerMat,44,20,(u,v,t)=>{
          const wave=sin(12*u-4.09*t+v*1.84),wave2=sin(7.8*u-3.36*t+v*.48);
          return [.036+u*(1.735+.066*wave),-v*1.153+u*(.075*wave2+.057*wave-.14)+.058*sin(6*u),u*(.207*wave+.134*wave2)+.097*sin(u*8)];
        },true);
        for(const y of [0,-1.105])ring(lemon,0,y,0,.066,.014);
        tassel(0,-1.18,0,.71);
      });
      const flagBox=new T.Box3();spot('redBanner','升起红旗',[2.55,1.62,.2],flagBox,new T.Box3(new V(1.52,.03,.04),new V(1.814,4.17,.32)));
      return (t,night,k)=>{
        const age=t-started.morningBell,hit=max(0,age-.299),wind=position('redBanner',t);
        mallet.rotation.z=.31+.037*sin(2*t)+.54*sin(pi*sat(age/.225))-.517*sin(pi*sat((age-.218)/.19))+.14*exp(-hit*2.7)*sin(hit*14);
        bell.rotation.z=-.147*exp(-hit*1.58)*sin(hit*7.8);ripple(age-.301);
        flag.position.y=2.344+1.357*wind;fabric.deform(t+wind*.63);
        spots.redBanner[1]=flag.position.y-.638;flagBox.setFromCenterAndSize(pt.set(...spots.redBanner),n.set(1.81,1.45,.614));
        banks.forEach((b,i)=>b.position.x=(i<3?-1:1)*(5.08+i%3*1.61)+1.12*sin(.112*t+i));
        birds.forEach(({bird,wings},i)=>{
          const u=age<6?age-.135*i:(t*.3+i*.23)%14;
          bird.position.set(-5.28+2.43*u-.75*i,2.63+.56*u+.38*sin(i*1.7)+.16*cos(i+u*4),-12-.83*i);
          bird.visible=abs(bird.position.x)<10;bird.scale.setScalar(.473+.106*sin(i));
          wings.forEach((w,j)=>w.rotation.z=sides[j]*.513*sin(i+u*7));
        });
        glimmer(hit);
        const glow=ease((hit-1.04)/.77)*(1-ease((hit-1.81)/2.64))*(1-.43*night);
        sky.color.setRGB(1.32-.49*night,1.23-.74*night,1.15-.311*night);disk.color.setScalar(1.42-.24*night);
        shafts.opacity=(.34+.44*k+.043*sin(t*1.3))*(1-.51*night)+.21*glow;
        pool.opacity=.36+.22*k-.14*night+.47*glow;
        mist.opacity=.42-.21*night+.065*sin(.68*t);
      };
    }

    // A southern festival lion built like a puppet: a paper head, painted
    // hinged jaw, blinking eyes, and a cloth back connecting the two dancers.
    function lion(){
      const eyes=[],ears=[],shoes=[];
      const faceX=-.206,faceY=1.835,faceZ=.174;
      const throwShade=joint(0,0,0,()=>{shade(.26,.06,3.26,2.26,.018);shade(-.22,.39,2.65,1.88,.019)});
      const back=joint(.47,.46,-.631,()=>{
        const fur=std({map:silk,side:T.DoubleSide,roughness:.55});
        const arch=(u,w)=>{
          const a=(u-.5)*pi*.99,r=.623+.059*sin(w*7*pi)+.074*cos(w*4*pi);
          return [w*.94-.528+r*sin(a),.231+.225*cos(w*tau)+r*cos(a),.951-1.933*w+.09*cos(7*a)];
        };
        sheet(fur,32,32,arch);
        for(let j=0;j<7;j++){
          const a=j/7;cord(j%2?white:gold,series(21,u=>arch(u,a)),.048,j%2?clay:metal);
          for(const s of sides){
            const [x,y,z]=arch(s<0?0:1,a);ball(ivory,x,y,z,.11,.137,.15,clay);
          }
        }
        ball(red,.401,.48,-.871,.671,.545,.508,glossy);
        for(const s of sides)cord(gold,[[.405,.606,-1.07],[.48+s*.45,.66,-1.1],[.404+s*.544,.53,-.949]],.034);
      });
      const tail=joint(.899,1.221,-1.552,()=>{
        cord(flame,[[0,0,0],[.38,.103,-.027],[.526,.411,.077],[.384,.6,.106]],.111,clay,10);
        ball(ivory,.384,.603,.106,.182,.169,.18);ball(gold,.384,.598,.234,.084,.09,.082,metal);
      },true);
      for(let i=0;i<4;i++){
        const s=i%2?1:-1,rear=i>1,x=(rear?.928:faceX)+.386*s,z=rear?-1.51:.24;
        shade(x,z+.09,.838,.934,.025);
        const foot=joint(x,0,z,()=>{
          cyl(red,0,.554,0,.187,.651,.139,clay,16);
          for(const y of [.255,.423,.573])ring(y===.423?gold:white,0,y,0,.166,.038,y===.423?metal:clay);
          ball(0x260f1a,0,.076,.127,.218,.079,.277);
          ball(ruby,0,.156,.113,.213,.144,.278,glossy);
          for(let j=-1;j<=1;j++)ball(lemon,j*.114,.141,.318-j*j*.029,.057,.073,.083,metal);
        },true);shoes.push(foot);
      }
      let jaw;
      const head=joint(faceX,faceY,faceZ,()=>{
        ball(ruby,0,0,-.11,.949,.84,.715,glossy);ball(flame,0,.257,.071,.866,.712,.585,glossy);
        for(let i=0;i<33;i++){
          const a=tau*i/33,k=.125+.036*cos(i*7.34);
          ball(i%4?ivory:0xffd97f,.901*sin(a),.756*cos(a)-.024,.066,k,k*1.17,k);
        }
        for(const s of sides){
          const ear=joint(s*.744,.433,-.067,()=>{
            at(0,0,0,()=>{
              ball(ivory,0,.17,0,.269,.352,.133);ball(gold,0,.204,.077,.233,.287,.113,metal);
              ball(red,0,.195,.149,.172,.223,.085,glossy);
              cord(lemon,[[0,.134,.236],[.079,.22,.234],[.016,.318,.215],[-.077,.26,.239],[-.031,.148,.228]],.019);
              ball(jade,0,.15,.247,.055,.064,.046,glossy);
            },0,-.88*s);
          },true);ears.push(ear);
          at(s*.422,.148,.475,()=>{
            // Concentric rims, painted lashes, glass pupils and two catchlights.
            ball(rose,0,0,0,.436,.442,.184,glossy);
            for(const [r,z,w,c] of [[.408,.061,.038,gold],[.367,.12,.047,green],[.315,.15,.025,lemon]])ring(c,0,0,z,r,w,c===green?glossy:metal,true);
            for(let i=0;i<16;i++){
              const a=tau*i/16;ball(i%2?ivory:mint,.368*sin(a),.368*cos(a),.163,.023,.039,.018,clay);
            }
            const eye=joint(0,0,.153,()=>{
              ball(white,0,0,0,.304,.307,.147);ball(0x11111c,-.016*s,-.012,.08,.224,.254,.138,glossy);
              ring(brass,-.016*s,-.012,.175,.14,.011,metal,true);
              ball(0x080712,-.015*s,-.015,.177,.147,.166,.055,glossy);
              ball(white,-.072,.079,.221,.07,.07,.032,shine);ball(ivory,.059,-.06,.232,.032,.032,.017,shine);
            },true);eyes.push(eye);
            for(let i=0;i<10;i++){
              const a=i/9;ball(white,(a-.47)*.774*s,.323+.164*sin(pi*a)+a*.041,.162,.096,.096+.044*sin(pi*a),.119);
            }
            cord(gold,[[-s*.296,.438,.15],[-s*.057,.575,.148],[s*.219,.548,.13],[s*.406,.422,.149]],.029);
          },s*.157);
          ball(red,s*.643,-.274,.406,.307,.254,.184,glossy);
          cord(gold,series(19,u=>[s*(.676+.248*u*cos(9*u)),-.293+.172*u*sin(9*u),.598-.104*u*u]),.027);
          ball(jade,s*.668,-.28,.61,.057,.058,.059,glossy);
          tassel(s*.868,-.345,.195,.879);
        }
        // Forehead mirror, horn, and a pompon of silk loops.
        cord(gold,[[0,.683,.126],[0,1.011,.152],[0,1.138,.034],[0,1.235,-.108]],.081,metal,12);
        for(let i=0;i<10;i++){
          const a=tau*i/10;ball(i%2?red:flame,.124*cos(a),1.18+.123*sin(a),-.019,.086,.1,.118);
        }
        ball(red,0,1.18,.092,.137,.14,.108,glossy);
        for(const [r,z,c] of [[.258,.438,red],[.219,.51,gold],[.166,.57,green],[.126,.595,mint]])ball(c,0,.705,z,r,r,.088,c===gold?metal:glossy);
        for(let i=0;i<12;i++)ball(lemon,.187*sin(i*pi/6),.705+.187*cos(i*pi/6),.584,.023,.023,.023,metal);
        ball(white,-.037,.753,.676,.044,.044,.024,shine);
        // Open smile, moustache, and a bobbing red lower lip with a silk beard.
        ball(ink,0,-.487,.317,.667,.289,.354);
        jaw=joint(0,-.472,.268,()=>{
          ball(ruby,0,-.147,.188,.687,.153,.409,glossy);
          ball(0xf05548,0,-.066,.36,.342,.09,.283);
          cord(gold,series(22,u=>[.66*cos(pi*u),-.193,.135+.459*sin(pi*u)]),.031);
          for(let i=-4;i<=4;i++){
            const x=i*.117;ball(white,x,-.059,.512-.24*x*x,.062,.054,.05);
          }
          for(let j=-11;j<=11;j++){
            const x=.046*j,h=.373+.185*cos(j*.132)+rnd()*.093;
            cord(j%4?ivory:0xffc55c,[[x,-.207,.492-.42*x*x],[x*1.028,-.309,.506-.46*x*x],[x*.944,-h,.414-.5*x*x]],.02,clay,5);
          }
        },true);
        for(const s of sides){
          ball(white,s*.437,-.425,.718,.102,.12,.073);
          for(let i=0;i<7;i++)ball(ivory,s*(.069+.083*i),-.314-.046*sin(.42*i)+.12*(i/6)**5,.755-.097*(i/6)**2,.098,.091,.089);
          cord(gold,[[.076*s,-.249,.802],[.316*s,-.284,.784],[.574*s,-.238,.701],[.69*s,-.117,.625]],.024);
          ball(red,s*.124,-.177,.787,.167,.123,.103,glossy);ball(black,s*.136,-.179,.864,.069,.042,.033,glossy);
        }
        ball(gold,0,-.075,.766,.119,.104,.087,metal);
      });
      const pearl=joint(.977,.39,1.066,()=>{
        ball(red,0,0,0,.258,.258,.258,glossy);
        for(let i=0;i<4;i++)at(0,0,0,()=>ring(gold,0,0,0,.262,.018,metal,true),i*pi/4);
        for(const s of sides){ball(jade,0,s*.254,0,.061,.063,.061,glossy);tassel(0,s*.272,0,.46)}
      },true);
      const hit=sphere(0,0,0,.893),orb=sphere(0,0,0,.369);
      spot('lionDance','舞醒狮',[faceX,faceY,.899],hit,orb,back,head);
      const petals=motes(126,0xffc444,.123,(t,a,b,c,d)=>[(2*a-1)*(1+t*.87),1.3+(4+b*4)*t-3.51*t*t,.1+d*1.7+.49*sin(c*15+2*t)]);
      return t=>{
        const age=t-started.lionDance,phase=ease(age/4.63),drive=sin(pi*phase),u=phase*tau;
        const rhythm=sin(7*u),jump=drive*max(0,sin(3*u-.41)),sway=drive*sin(2*u),idle=.036*sin(2.56*t);
        head.position.set(faceX+sway*.531,faceY+idle+jump*.68+drive*.164*rhythm,faceZ+.412*drive);
        head.rotation.set(-.056+.051*cos(t*2.54)+drive*.229*cos(5*u),.169+.123*sin(1.28*t)-sway*.554,.064*sin(t*1.74)+drive*.347*sin(5*u));
        jaw.rotation.x=.116+.051*cos(t*3)+drive*(.286+.241*cos(9*u));
        eyes.forEach(o=>o.scale.y=1-.971*exp(-(((t+.46)%3.73-1.86)**2)*155));
        ears.forEach((o,i)=>o.rotation.z=sides[i]*(.068*sin(t*3.25)+.31*drive*rhythm));
        back.position.y=.46+idle+jump*.382;back.scale.y=1+jump*.28;back.rotation.y=sway*.235;
        tail.rotation.z=.243*sin(t*3.65)+drive*.88*cos(9*u);
        shoes.forEach((o,i)=>{
          o.position.y=jump*(i>1?.216:.49)+drive*max(0,sin(8*u+i*pi))*.256;
          o.rotation.z=sides[i%2]*drive*.415*cos(9*u);
        });
        throwShade.scale.x=1-.27*jump;
        pearl.position.set(.977-.84*drive+1.218*sway,.392+.026*sin(1.66*t)+drive*(1.495+.83*cos(4*u)),1.066+.548*drive);
        pearl.rotation.set(.175*t+u,-2*u,.29*t+u*5+.13*sin(1.62*t));
        petals(age,1-ease((age-1.26)/1.17));
        hit.center.copy(head.position);hit.center.z+=.278;orb.center.copy(pearl.position);
        spots.lionDance[0]=head.position.x;spots.lionDance[1]=head.position.y;spots.lionDance[2]=head.position.z+.697;
      };
    }

    function theatre(){
      const backdrop=flat(1.27,{map:map(2048,1024,(g,w,h)=>landscape(g,w,h,true))});
      card(backdrop,0,1.81,-4.47,13.43,6.13);
      const gauze=std({map:map(1024,1024,(g,w,h)=>{
        rect(g,grad(g,0,h,'#0c242d','#204642','#153230','#081c25'),0,0,w,h);
        for(let i=-2;i<19;i++)for(let j=-1;j<19;j++){
          const x=60*i+30*(j%2),y=j*60;
          path(g,'#e7aa602b',[[x-30,y],[x,y-60],[x+30,y],[x,y+60],[x-30,y]],2);
          oval(g,'#f7ba4e44',x,y,10,10,0,2);
        }
        for(let i=0;i<79;i++){
          const x=rnd()*w,y=rnd()*h;cloud(g,x,y,37+54*rnd(),'#65ab8b60',2.9);
        }
        for(const s of sides)for(let i=0;i<4;i++){
          const x=512+s*(368+71*sin(i*2)),y=205+221*i;
          flower(g,x,y,99,'#ffdc7d','#ae211a');cloud(g,x+42,y+93,s*82,'#f6a434',2.2);
        }
        grain(g,w,h,42000);
      }),side:T.DoubleSide});
      const panel=new T.Shape();panel.moveTo(-7,-3.58);panel.lineTo(7,-3.58);panel.lineTo(7,3.58);panel.lineTo(-7,3.58);panel.closePath();
      const hole=new T.Path();hole.absarc(0,0,2.462,0,tau,true);panel.holes.push(hole);
      const surround=new T.ShapeGeometry(panel,64),{position:p,uv}=surround.attributes;
      for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/9+.5,p.getY(i)/7.16+.5);
      put(0xffffff,surround,0,2.213,-3.88,gauze);
      for(const [r,t,c] of [[2.429,.05,lemon],[2.51,.084,red],[2.578,.034,gold],[2.766,.045,gold],[2.89,.094,rose],[2.99,.028,brass]])ring(c,0,2.213,-3.756,r,t,c===red||c===rose?glossy:metal,true);
      for(let i=0;i<88;i++){
        const a=i*tau/88;at(2.679*sin(a),2.213+2.679*cos(a),-3.76,()=>{
          beam(gold,0,0,0,.121,.121,.056,metal);ball(jade,0,0,.041,.039,.039,.024,glossy);
        },0,-a+pi/4);
      }
      for(const s of sides){
        for(let i=0;i<2;i++)lantern(s*(1.71+.82*i),3.17+.36*i,-2.57,.66+.13*i);
        for(let i=0;i<3;i++){
          const x=s*(.85+i*1.17);
          beam(rose,x,.22,-3.337,1.157,.413,.142,glossy);
          for(const y of [.064,.367])beam(brass,x,y,-3.235,1.127,.036,.06,metal);
          card(enamel,x,.218,-3.256,1.1,.185);
        }
      }
      for(let i=-6;i<=6;i++){
        const x=i*.61;
        cyl(ebony,x,.083,2.78,.107,.154,.155,glossy,16);ring(gold,x,.156,2.78,.116,.015);
        ball(lemon,x,.184,2.78,.091,.089,.091,shine);card(halo,x,.195,2.848,.627,.627,0xff912b);
      }
      beam(rose,0,.041,2.952,16,.136,.132,glossy);beam(gold,0,.119,2.952,16,.025,.153,metal);
      const glow=flat(1.6,{map:soft,...add});card(glow,0,.021,-.46,5.61,4.2,0xf18231,true);
      const stageLight=light(0xffc27e,.6,3.14,1.875,4,5);
      // Two independently pivoted sticks strike the stretched, painted hide.
      const dx=-2.384,dz=.955,sticks=[];
      const drumSkin=std({map:map(512,512,(g,w,h)=>{
        rect(g,'#ffdfa2',0,0,w,h);for(const r of [239,222,203,120,107])oval(g,'#b5501f',256,256,r,r,0,4);
        flower(g,256,256,84,'#982b1b','#e99444');grain(g,w,h,15400);
      })});
      const drumSide=std({map:map(1024,256,(g,w,h)=>{
        rect(g,grad(g,0,h,'#550918','#bf0c16','#ee2e17','#a00718','#610c17'),0,0,w,h);
        for(let j=0;j<8;j++)flower(g,64+128*j,128,55,'#ffda65','#bf490e');
        for(const y of [18,56,191,233])rect(g,'#ffba41',0,y,w,5);grain(g,w,h,7800);
      }),roughness:.34});
      shade(dx,dz,2.42,1.97);
      at(dx,0,dz,()=>{
        for(const s of sides)for(const q of sides){
          const x=.45*s,z=.368*q;
          line(rose,[x,.08,z],[-x,.673,z],.07,glossy);ball(brass,x,.114,z,.103,.107,.103,metal);
          line(brass,[x,.68,z],[-x,.68,z],.048);
        }
        cyl(ebony,0,.639,0,.603,.182,.569,glossy);ring(gold,0,.676,0,.603,.035);
      },.29);
      const drum=joint(dx,1.088,dz,()=>{
        lathe(0xffffff,0,0,0,[[.562,-.448],[.612,-.39],[.682,-.24],[.719,-.079],[.719,.072],[.685,.219],[.619,.387],[.586,.44]],drumSide);
        put(0xffffff,new T.CircleGeometry(.586,56).rotateX(-pi/2),0,.445,0,drumSkin);
        for(const s of sides){
          ring(gold,0,s*.43,0,.589,.029);ring(copper,0,s*.318,0,.653,.021);
          for(let i=0;i<32;i++)ball(lemon,.64*sin(i*tau/32),s*.367,.64*cos(i*tau/32),.026,.026,.026,metal);
          ball(gold,.706*s,0,0,.083,.083,.076,metal);ring(gold,.728*s,-.093,.028,.111,.022,metal,true);
        }
      });
      for(const s of sides){
        line(brass,[dx+s*.633,1.227,dz+.153],[dx+s*.577,1.764,dz+.27],.027,metal,.022);
        ball(gold,dx+s*.577,1.764,dz+.27,.057,.067,.057,metal);
        const stick=joint(dx+.577*s,1.764,dz+.27,()=>{
          line(brass,[s*.22,0,.15],[-s*.465,0,-.37],.032,glossy,.044);
          ball(ruby,-s*.465,0,-.37,.085,.084,.09,glossy);ring(gold,-s*.465,0,-.37,.078,.012);
          tassel(s*.184,-.026,.136,.527);
        },true);sticks.push(stick);
      }
      spot('warDrum','擂花鼓',[dx,1.186,dz+.43],...sticks,drum,sphere(dx,1.116,dz,.704));
      const beat=resonator(dx,1.423,dz+.612,.471);
      // A raised boss in a turned gong, suspended from a pair of red cords.
      const gx=2.45,gz=.256,gy=1.778;
      shade(gx,gz,2.9,1.63);
      for(const s of sides){
        const x=gx+s*.814;
        beam(ebony,x,.115,gz,.29,.209,1.045,glossy);cyl(rose,x,1.51,gz,.075,2.77,.105,glossy);
        for(const h of [.26,.49,2.51,2.756])ring(gold,x,h,gz,h<1?.105:.086,.023);
        ball(gold,x,2.931,gz,.093,.144,.093,metal);
        cord(brass,[[x,2.438,gz],[x-.086*s,2.581,gz],[x-.281*s,2.716,gz]],.039);
        for(const q of sides)line(rose,[x,.726,gz],[x,.208,gz+q*.421],.036,glossy);
        tassel(gx+s*.991,2.79,gz,.84);
      }
      for(let j=0;j<2;j++)cord(j?gold:rose,series(21,u=>[gx+(u-.5)*2.23,2.754+.152*(2*u-1)**6+.098*j,gz]),j?.031:.092,j?metal:glossy,10);
      const gong=joint(gx,2.69,gz,()=>{
        for(const s of sides)line(red,[s*.367,0,0],[s*.243,-.345,0],.019,clay);
        at(0,gy-2.69,0,()=>{
          lathe(gold,0,0,0,[[.657,-.13],[.681,-.093],[.694,.007],[.68,.059],[.583,.079],[.538,.058],[.361,.072],[.242,.081],[.188,.15],[.126,.181],[0,.19]],metal,72);
          for(const [r,y,c] of [[.664,.074,brass],[.592,.082,lemon],[.55,.069,copper],[.22,.126,brass],[.204,.144,lemon]])ring(c,0,y,0,r,.014);
          for(let j=0;j<42;j++){
            const a=tau*j/42;ball(brass,.623*sin(a),.077,.623*cos(a),.023,.023,.023,metal);
          }
        },0,0,pi/2);
        tassel(0,gy-2.69-.637,0,.826);
      });
      line(brass,[gx+.814,1.013,gz],[gx+.72,1.013,gz+.46],.038);ball(gold,gx+.72,1.013,gz+.46,.075,.075,.075,metal);
      const hammer=joint(gx+.72,1.013,gz+.46,()=>{
        line(brass,[0,-.166,0],[0,.889,0],.032,glossy,.045);
        ball(red,0,.878,0,.13,.151,.132,glossy);ring(gold,0,.865,0,.13,.019);tassel(0,-.13,0,.76);
      },true);
      spot('bronzeGong','鸣铜锣',[gx,gy,gz+.128],gong,hammer,sphere(gx,gy,gz,.733));
      const gongRings=resonator(gx,gy,gz+.294,.66);
      const dance=lion();
      return (t,night,k)=>{
        const age=t-started.warDrum,ga=t-started.bronzeGong,hit=max(0,ga-.35);
        glow.opacity=.39+.19*k;stageLight.intensity=4.3+2.84*k+1.3*night;
        sticks.forEach((o,i)=>{
          const u=age-.225*(i===firstStick?0:1),a=u>=0&&u<1.35?sin(tau*u/.45):0;
          o.rotation.z=-sides[i]*(.421-.715*a);o.rotation.x=-.047;
        });
        const u=age<1.35?age%.225:age-1.125;drum.scale.y=1-.07*sin(pi*sat((u-.092)/.131));beat(u-.07);
        hammer.rotation.z=.286+.491*sin(pi*sat((ga-.123)/.438))+.15*sin(12*hit)*exp(-hit*2.77);
        hammer.rotation.x=-.37*sin(pi*sat((ga-.123)/.438));
        gong.rotation.x=.36*exp(-1.24*hit)*sin(8.41*hit);gong.rotation.z=.12*exp(-hit)*sin(4*hit);
        gongRings(ga-.341);dance(t);
      };
    }

    scene.background=new T.Color(0x391620);
    building();const pull=curtains(),animate=opera?theatre():sunrise();bake();
    const skyLight=new T.HemisphereLight(0xfff5df,0xffb29a,1.54),key=new T.DirectionalLight(0xffe6ac,3.12),front=new T.DirectionalLight(0xffeed8,1.42);
    key.position.set(opera?-3:2.8,6.2,opera?4.16:-5.47);front.position.set(-4.02,3.37,6.68);
    scene.add(skyLight,key,key.target,front);
    key.castShadow=true;key.shadow.autoUpdate=false;key.shadow.needsUpdate=true;key.shadow.mapSize.set(1536,1536);
    key.shadow.normalBias=.015;key.shadow.bias=-.00018;
    Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-5,near:.1,far:19});key.shadow.camera.updateProjectionMatrix();
    for(const s of sides)light(0xff9d46,s*3.06,3.1,2.06,5.7,5.43);
    function resize(aspect){
      const back=max(0,.767/aspect-1)*7.42;
      camera.aspect=aspect;camera.fov=max(opera?40:39,min(64,2*Math.atan(.462/aspect)*180/pi));
      // Lower the eye as it retreats for portrait screens, keeping the sun
      // below the hanging tassel.
      const eyeHeight=opera?2.96+back*.117:2.96-.48*sat(back/4);
      camera.position.set(0,eyeHeight,(opera?8.49:8.23)+back);target.set(0,opera?1.993:2.107,-.37);
      camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    }
    function update(t,night=0,hour=6.43){
      const k=position(clothID,t),dusk=sat(1-abs(hour-18)*.26);
      pull(t,k);animate(t,night,k);dust(t,.69);
      skyLight.intensity=1.54-.54*night;front.intensity=(opera?.96:1.46)-.37*night;
      key.intensity=(opera?2.97:3.56)+k*.63-night*1.22;
      key.color.setRGB(1,.824-.179*dusk-.18*night,.509-.17*dusk+.16*night);
    }
    resize(innerWidth/innerHeight);update(0,0,6.43);
    return {scene,camera,target,spots,targets,labels,act,update,resize};
  }
})();
