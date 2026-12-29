// 观潮台 · 晴窗书亭  — two views of the same stretch of water.
(() => {
  'use strict';
  const {sin,cos,abs,min,max,PI:pi}=Math, tau=2*pi, sides=[-1,1];
  const sat=x=>max(0,min(1,x)), ease=x=>(x=sat(x),x*x*(3-2*x)), mix=(a,b,k)=>a+(b-a)*k;
  const ink=0x21343e, black=0x2f1e1c, bark=0x593225, chestnut=0x875037, cedar=0xac7042,
    reed=0xdfaa62, gold=0xffc969, cream=0xffedc4, jade=0x25685e, pine=0x153c3b,
    celadon=0x91cbbc, cinnabar=0xc74628, vermilion=0xf36630, silk=0xfff5dc;

  function riverside(T,library,effect){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.03,145),target=new T.Vector3();
    const V=T.Vector3, C=T.Color, v=a=>new V(...a), spots={},labels={};
    let seed=987631;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647, pick=a=>a[Math.floor(rand()*a.length)];
    const runs=[],targets={};
    let bookInfo=()=>null;
    function map(w,h,draw){
      const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;
      draw(sheet.getContext('2d'),w,h);
      const m=new T.CanvasTexture(sheet);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m;
    }
    function rect(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
    function oval(g,c,x,y,r,h=r){g.beginPath();g.ellipse(x,y,r,h,0,0,tau);g.fillStyle=c;g.fill()}
    function path(g,c,pts,b=0){
      g.beginPath();for(const p of pts)g.lineTo(...p);
      if(b){g.lineWidth=b;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}
    }
    function wash(g,y,h,...colors){
      const a=g.createLinearGradient(0,y,0,h);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
    }
    function flecks(g,w,h,n){
      for(let j=0;j<n;j++)rect(g,j%2?'#fffbcb20':'#61221b16',rand()*w,rand()*h,1+rand()*4,rand()*1.8);
    }
    function text(g,c,s,x,y,h,vertical=false){
      g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.font=`${h}px KaiTi, STKaiti, SimSun, serif`;
      if(vertical)Array.from(s).forEach((letter,i)=>g.fillText(letter,x,y+i*h*1.09));else g.fillText(s,x,y);
    }
    const matte=(opts={})=>new T.MeshStandardMaterial({vertexColors:true,roughness:.76,side:T.DoubleSide,...opts});
    const flat=(power=1,opts={})=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,color:new C().setScalar(power),...opts});
    const clay=matte(),metal=matte({metalness:.32,roughness:.32,emissive:0x381903}),glaze=matte({roughness:.24}),
      bright=flat(2.25),paint=flat(),leaf=matte({roughness:1});
    const timber=map(768,256,(g,w,h)=>{
      rect(g,'#f9efde',0,0,w,h);
      for(let i=0;i<340;i++){
        const y=rand()*h,points=[];
        for(let x=0;x<=w;x+=4){const a=tau*x/w;points.push([x,y+2.6*sin(2*a+y*.026)+1.3*cos(4*a)+6*sin(a)*cos(y*.11)])}
        path(g,pick(['#56221618','#5e260919','#ab421313','#fffdde88']),points,.4+rand()*1.9);
      }
      flecks(g,w,h,16300);
    });timber.wrapS=timber.wrapT=T.RepeatWrapping;
    const wood=matte({map:timber,roughness:.61});
    const blur=map(96,96,g=>{
      const a=g.createRadialGradient(48,48,0,48,48,48);
      for(const [k,c] of [[0,'#fff'],[.34,'#ffffffa0'],[.75,'#ffffff1c'],[1,'#ffffff00']])a.addColorStop(k,c);
      rect(g,a,0,0,96,96);
    });
    const shade=flat(1,{map:blur,transparent:true,depthWrite:false,opacity:.83}),
      glow=flat(1,{map:blur,transparent:true,depthWrite:false,blending:T.AdditiveBlending});

    // One indexed mesh per material and moving frame. Keep the page hinges,
    // skiff, fish and lanterns independently poseable after baking the woodwork.
    let root=scene,frame=new T.Matrix4();
    const batches=new Map(), p=new V(), n=new V(), color=new C();
    function at(x,y,z,yaw,draw,pitch=0,roll=0,k=1){
      const prev=frame;
      frame=prev.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')).scale(new V(k,k,k)).setPosition(x,y,z));
      draw();frame=prev;
    }
    function move(x,y,z,draw){
      const home=root,prev=frame,group=new T.Group(),mount=new T.Group();
      mount.applyMatrix4(frame);root.add(mount);mount.add(group);group.position.set(x,y,z);root=group;frame=new T.Matrix4();
      draw();root=home;frame=prev;return group;
    }
    function put(c,g,x=0,y=0,z=0,m=clay,tone){
      const key=root.id+':'+m.id;
      if(!batches.has(key))batches.set(key,{root,m,pos:[],ns:[],rgb:[],uvs:[],ids:[]});
      const {pos,ns,rgb,uvs,ids}=batches.get(key),base=pos.length/3,{position,normal,uv}=g.attributes;
      color.set(c);
      for(let i=0;i<position.count;i++){
        p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);
        const a=tone?tone(p,n,i):1;
        p.x+=x;p.y+=y;p.z+=z;p.applyMatrix4(frame);n.transformDirection(frame);
        pos.push(p.x,p.y,p.z);ns.push(n.x,n.y,n.z);rgb.push(color.r*a,color.g*a,color.b*a);
        if(m.map)uvs.push(uv.getX(i),uv.getY(i));
      }
      if(g.index)for(const i of g.index.array)ids.push(base+i);else for(let i=0;i<position.count;i++)ids.push(base+i);
    }
    function bake(){
      for(const {root:parent,m,pos,ns,rgb,uvs,ids} of batches.values()){
        const g=new T.BufferGeometry();g.setIndex(ids);
        for(const [key,data,d] of [['position',pos,3],['normal',ns,3],['color',rgb,3],['uv',uvs,2]])
          if(data.length)g.setAttribute(key,new T.Float32BufferAttribute(data,d));
        const mesh=new T.Mesh(g,m);mesh.receiveShadow=!m.isMeshBasicMaterial;
        if(m.userData.action)targets[m.userData.action].push(mesh);
        mesh.castShadow=mesh.receiveShadow&&parent===scene&&m!==leaf;parent.add(mesh);
      }
      batches.clear();
    }
    function box(c,x,y,z,w,h,d,m=clay,r=0){
      const seg=r?3:1,g=new T.BoxGeometry(w,h,d,seg,seg,seg),{position,normal,uv}=g.attributes;
      if(r||m===wood){
        const k=new V(.5*w,.5*h,.5*d),axes=['x','y','z'].sort((a,b)=>k[b]-k[a]),[s,t,u]=axes,offset=rand();
        r=min(r,w*.48,h*.48,d*.48);
        for(let i=0;i<position.count;i++){
          p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);
          if(m===wood)uv.setXY(i,p[s]*.46+abs(n[s])*p[t]+offset,p[t]+p[u]+offset);
          if(!r)continue;
          for(const ax of axes)n[ax]=Math.sign(p[ax])*max(0,abs(p[ax])*3/k[ax]-1);
          n.normalize();for(const ax of axes)p[ax]=Math.sign(p[ax])*(k[ax]-r)+r*n[ax];
          position.setXYZ(i,p.x,p.y,p.z);normal.setXYZ(i,n.x,n.y,n.z);
        }
      }
      put(c,g,x,y,z,m,p=>.92+.16*p.y/h);
    }
    const board=(c,x,y,z,w,h,d,r=.014)=>box(c,x,y,z,w,h,d,wood,r);
    function ball(c,x,y,z,w,h=w,d=w,m=clay,q=12){
      put(c,new T.SphereGeometry(1,q,max(5,q>>1)).scale(w,h,d),x,y,z,m,p=>.88+.17*p.y/h);
    }
    function cyl(c,x,y,z,r,h,t=r,m=clay,q=16){put(c,new T.CylinderGeometry(t,r,h,q),x,y,z,m)}
    function hoop(c,x,y,z,r,b,up=true,m=metal,q=26){
      put(c,new T.TorusGeometry(r,b,5,q).rotateX(up?pi*.5:0),x,y,z,m);
    }
    function rod(c,a,b,r,t=r,m=clay,q=7){
      const o=v(a),d=v(b).sub(o);o.addScaledVector(d,.5);
      const g=new T.CylinderGeometry(t,r,d.length(),q);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize()));put(c,g,o.x,o.y,o.z,m);
    }
    function cord(c,points,r,m=clay,q=14){put(c,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v)),q,r,5),0,0,0,m)}
    function face(c,pts,m=clay){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));
      const i=[];for(let j=2;j<pts.length;j++)i.push(0,j-1,j);g.setIndex(i);g.computeVertexNormals();put(c,g,0,0,0,m);
    }
    function sheet(c,cols,rows,fn,m=clay){
      const g=new T.PlaneGeometry(1,1,cols,rows),a=g.attributes.position;
      for(let i=0;i<a.count;i++)a.setXYZ(i,...fn(i%(cols+1)/cols,Math.floor(i/(cols+1))/rows));
      g.computeVertexNormals();put(c,g,0,0,0,m);
    }
    function card(m,x,y,z,w,h,up=false,c=0xffffff){put(c,new T.PlaneGeometry(w,h).rotateX(up?-pi/2:0),x,y,z,m)}
    const shadow=(x,y,z,w,h,c=0x251311)=>card(shade,x,y,z,w,h,true,c);
    function point(x,y,z,c,intensity,dist){
      const l=new T.PointLight(c,intensity,dist,2);l.position.set(x,y,z);root.add(l);return l;
    }
    const hemi=new T.HemisphereLight(0xfff9e9,0xf9c7ac,1.56),sun=new T.DirectionalLight(0xffefcc,3.15),
      bounce=new T.DirectionalLight(0xffd8ac,.88);
    scene.add(hemi,sun,sun.target,bounce);bounce.position.set(3,4,6);
    sun.position.set(-3,5,-5);sun.target.position.set(.35,0,.6);sun.castShadow=true;
    const radius=library?3.8:6.5;
    Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1,far:22});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.009;
    sun.shadow.bias=-.00021;sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;

    // Long painted ridge. The water samples the same wash in reflection. The
    // horizon, drifting light and broken reflections share world coordinates.
    const hills=map(4096,1024,(g,w,h)=>{
      const Y=1000;
      for(let layer=0;layer<4;layer++){
        const c=['#95baba','#699c9d','#39767d','#225b5c'][layer];
        const centers=[];let a=-100;
        while(a<w+300){const k=rand();centers.push([a,60+k*220,50+rand()*180,rand()*.58]);a+=100+rand()*230}
        const pts=[];
        for(let i=0;i<=w;i++){
          let ridge=0;
          for(const [x,height,r,lean] of centers){
            const d=abs(i-x)/(r*(i>x?1+lean:1-lean));
            if(d<1)ridge=max(ridge,height*max(0,1-d**1.8)**.66);
          }
          const f=1-.87*Math.exp(-(((i-1840)/(165+layer*55))**2));
          pts.push([i,Y-6-(56+ridge+15*sin(i*.035+layer)+6*sin(i*.085)+3*sin(i*.36))*(1-layer*.196)*f-rand()*4]);
        }
        const land=new Path2D();land.moveTo(0,h);for(const p of pts)land.lineTo(...p);land.lineTo(w,h);land.closePath();
        g.save();g.clip(land);rect(g,wash(g,Y-240+45*layer,Y+6,c,c,'#bad6bf'),0,0,w,h);
        for(let i=0;i<6800;i++){
          const x=rand()*w|0,y=pts[x][1]-8+rand()*43,d=rand()*37;
          path(g,i%2?'#12363c12':'#fffbc720',[[x,y],[x-d,y+70*rand()],[x-d*1.4,y+134*rand()],[x+rand()*9,y]]);
        }
        for(let i=0;i<130;i++){
          const x=rand()*w,y=Y-rand()*135;g.save();g.translate(x,y);g.scale(90+rand()*170,4+rand()*15);
          const a=g.createRadialGradient(0,0,0,0,0,1);a.addColorStop(0,'#fff8d96e');a.addColorStop(1,'#fff8d900');
          rect(g,a,-1,-1,2,2);g.restore();
        }
        g.restore();
        if(layer===3)for(let i=0;i<3800;i++){
          const [x,y]=pts[rand()*w|0];oval(g,'#1b4d4d99',x,y+rand()*6,rand()*6+1,rand()*6+1);
        }
      }
      // Temple on the wooded east bank.
      g.save();g.translate(2385,Y-12);
      for(let i=0;i<230;i++){
        const x=(rand()-.5)*550;oval(g,pick(['#2b5952','#457161','#366858','#4c7768']),x,18-54*cos(x/180)+rand()*39,5+rand()*27,8+rand()*18);
      }
      for(let i=0;i<5;i++){
        const y=-22-i*30,r=57-i*6;
        rect(g,'#6e4439',-r*.55,y-29,r*1.1,28);
        for(let j=-2;j<=2;j++)rect(g,'#efbf7c',r*.22*j-3,y-22,6,13);
        path(g,'#1c4046',[[-r,y-33],[-r*.71,y-30],[-r*.25,y-43],[0,y-54],[r*.25,y-43],[r*.71,y-30],[r,y-33],[r*.73,y-22],[-r*.73,y-22]]);
        path(g,'#e6b876',[[-r,y-33],[-r*.74,y-25],[r*.74,y-25],[r,y-33]],1.8);
      }
      rect(g,'#254240',-2,-219,4,33);oval(g,'#ffdc85',0,-218,4);g.restore();
      for(let i=0;i<50;i++){
        const x=(rand()>.5?1:-1)*(285+rand()*675)+2120,y=Y-7-rand()*16,r=rand()*20+14;
        rect(g,'#f2d4a3',x-r*.73,y-14,r*1.5,21);path(g,'#2b4842',[[x-r,y-19],[x-r*.65,y-17],[x,y-32],[x+r*.77,y-16],[x+r,y-18],[x+r*.69,y-10],[x-r*.76,y-10]]);
        for(let j=-1;j<2;j++)rect(g,'#725448',x+j*r*.43-2,y-8,5,14);
      }
    });
    const uniforms={mountains:{value:hills},clock:{value:0},moon:{value:0},dusk:{value:0},skiff:{value:new T.Vector2(-4,-6)}};
    function view(water){
      const m=new T.ShaderMaterial({uniforms,side:T.DoubleSide,defines:{RIVER:water?1:0},
        vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
        fragmentShader:`varying vec3 wp;uniform sampler2D mountains;uniform float clock,moon,dusk;uniform vec2 skiff;
        float hash(vec2 a){vec3 q=fract(a.xyx*vec3(.1367,.1431,.1523));q+=dot(q,q.yzx+23.43);return fract((q.x+q.z)*q.y);}
        float noise(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
        void main(){
          vec3 d=wp-cameraPosition;vec2 a=d.xy/max(.01,-d.z);float time=clock;float wave=0.;float dist=length(d.xz);
          #if RIVER
          vec2 uv=wp.xz*vec2(2.,12.)/(1.+dist*.046);
          wave=.57*noise(uv+vec2(.22,-.6)*time)+.27*noise(uv*2.3+vec2(-.37,1.)*time)+.16*noise(uv*4.+time*.78);
          a.y=-a.y*.81+(wave-.55)*.28;a.x+=(wave-.5)*.18;
          #endif
          vec2 sun=vec2(-.204,.115-.047*dusk+.021*moon);float r=length(a-sun);
          vec3 horizon=mix(mix(vec3(1.37,1.24,.81),vec3(1.65,.76,.34),dusk),vec3(.19,.38,.52),moon);
          vec3 top=mix(mix(vec3(.10,.52,.68),vec3(.42,.29,.42),dusk),vec3(.007,.027,.103),moon);
          vec3 col=mix(horizon,top,smoothstep(.0,.38,a.y));
          #if !RIVER
          vec2 c=a*vec2(4.,29.)+vec2(.013*time,.5);float clouds=noise(c)+.43*noise(2.4*c)+.14*noise(6.*c);
          col+=smoothstep(.86,1.34,clouds)*mix(vec3(.52,.44,.29),vec3(.021,.042,.067),moon);
          vec2 grid=a*67.;col+=moon*step(.91,hash(floor(grid)))*(1.-smoothstep(.03,.123,length(fract(grid)-.5)))*vec3(1.3,1.4,1.5);
          #endif
          vec3 sunCol=mix(vec3(1.65,.68,.15),vec3(.44,.83,1.),moon);
          col+=sunCol*(.58*exp(-r*9.)+.33*exp(-abs(r-.044)*97.));
          col=mix(col,mix(vec3(3.8,2.7,1.22),vec3(2.5,2.94,2.9),moon),1.-smoothstep(.043,.045,r));
          vec4 hill=texture2D(mountains,vec2(.5+a.x*.25,.052+a.y*1.33));
          col=mix(col,hill.rgb*mix(mix(vec3(1.05,1.07,1.09),vec3(1.29,.76,.67),dusk),vec3(.14,.29,.46),moon),hill.a);
          col=mix(col,horizon,.28*exp(-abs(a.y+.019)*28.));
          #if RIVER
          vec3 deep=mix(mix(vec3(.019,.294,.269),vec3(.134,.205,.242),dusk),vec3(.008,.065,.105),moon);
          float farWater=smoothstep(5.,34.,dist);
          col=mix(deep,col,.045+.64*farWater+.13*wave);
          col*=.62+.7*wave;
          float glint=exp(-abs(a.x-sun.x)*(14.+farWater*21.));
          col+=sunCol*glint*(.16+smoothstep(.52,.78,wave)*1.45+smoothstep(.72,.86,wave)*2.3);
          col+=mix(vec3(.45,.72,.61),vec3(.18,.4,.55),moon)*smoothstep(.723,.83,wave);
          col=mix(col,horizon*.68,.45*smoothstep(34.,74.,dist));
          vec2 b=wp.xz-skiff;b.x+=b.y*.29+(wave-.5)*.92;
          col*=1.-.74*exp(-pow(abs(b.x*.42),4.)-pow(abs((b.y-.7)*.86),2.));
          col+=vec3(1.,.31,.034)*exp(-abs(b.x+1.26)*3.9-abs(b.y-1.7)*.72)*smoothstep(.36,.74,wave);
          col*=.46+.54*smoothstep(.0,2.5,-wp.z);
          #endif
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`});
      const mesh=new T.Mesh(new T.PlaneGeometry(212,water?100:124),m);
      if(water){mesh.rotation.x=-pi/2;mesh.position.z=-39}else mesh.position.z=-79;
      scene.add(mesh);
    }
    view(false);view(true);

    function sail(x,z,k,c,phase){
      const junk=move(x,0,z,()=>{
        face(ink,[[-1.95,.54,0],[-1.2,.34,0],[1.36,.34,0],[1.95,.63,0],[1.55,-.02,0],[-1.51,-.02,0]]);
        for(const s of sides)at(s*.59,.36,0,0,()=>{
          const h=s>0?3.65:2.71;
          rod(bark,[0,0,0],[0,h+.15,0],.043,.018);
          const cloth=(u,b)=>[(u-.24)*1.38*(1-.45*b*b),.22+(h-.32)*b+u*(.12+.16*b),.28*sin(pi*u)];
          sheet(s>0?c:cream,7,7,cloth);
          for(let i=0;i<=6;i++)cord(chestnut,Array.from({length:8},(_,k)=>cloth(k/7,i/6)),.016,clay,7);
          face(cinnabar,[[0,h+.12,0],[.54,h+.02,0],[0,h-.1,0]]);
        });
        ball(gold,-1.26,.58,0,.076,.103,.076,bright);
        for(let j=0;j<21;j++)ball(j%4?0x2d5554:0xffdf94,(rand()-.5)*2.84,.011,.08+rand()*1.89,.18+rand()*.32,.006,.036,paint,6);
      });junk.scale.setScalar(k);
      runs.push(t=>{junk.position.x=x+3.3*sin(.049*t+phase);junk.rotation.z=.021*sin(t+phase);junk.rotation.y=.19+.2*cos(t*.12+phase)});
    }
    sail(3.5,-19,.98,0xd8572f,.44);sail(-8.5,-26,.78,silk,2.7);sail(9,-28,.55,reed,3);
    for(let j=0;j<2;j++){
      const flock=move(0,0,0,()=>{
        for(let i=0;i<6;i++){
          const x=i*.66,y=.51*sin(i*2.5)+.13*i;
          for(const s of sides)face(ink,[[x,y,0],[x+s*.113,y+.168,0],[x+s*.367,y+.118,0],[x+s*.16,y+.103,0]],paint);
        }
      });runs.push(t=>flock.position.set(15*sin(.066*t+j*2)-1,4.5+j*.63+.36*sin(.62*t+j),-21-6*j));
    }

    function tassel(x,y,z,k=1){
      at(x,y,z,0,()=>{
        rod(cinnabar,[0,0,0],[0,-.15,0],.012);ball(celadon,0,-.12,0,.043,.058,.043,glaze);
        cyl(gold,0,-.19,0,.04,.06,.032,metal);
        for(let i=0;i<10;i++){
          const a=tau*i/10;rod(i%3?cinnabar:vermilion,[.029*cos(a),-.21,.029*sin(a)],[.057*cos(a),-.47-rand()*.03,.057*sin(a)],.012,.018,clay,5);
        }
      },0,0,k);
    }
    const lampSkin=flat(1.68,{map:map(384,384,(g,w,h)=>{
      rect(g,wash(g,0,h,'#952919','#f5742e','#ffbe54','#ff8635','#a62413'),0,0,w,h);
      for(let i=0;i<h;i+=10)rect(g,'#9b361d5c',0,i,w,2);
      for(let i=0;i<6;i++)rect(g,'#ffc06988',0,19+Math.floor(i/3)*325+i%3*6,w,2);
      flecks(g,w,h,12000);
    })});
    function lantern(x,y,z,k=1,drop=.41){
      at(x,y,z,0,()=>{
        const lamp=move(0,0,0,()=>{
          rod(black,[0,0,0],[0,-drop,0],.014);
          const h=-drop-.343;
          ball(0xffffff,0,h,0,.319,.37,.319,lampSkin,28);
          for(const s of sides){
            cyl(bark,0,h+s*.348,0,.161,.089);hoop(gold,0,h+s*.317,0,.163,.012);
            hoop(gold,0,h+s*.378,0,.162,.009);
          }
          for(let i=0;i<12;i++)at(0,h,0,tau*i/12,()=>{
            cord(0xe16c25,[[0,.32,.162],[0,.178,.285],[0,0,.324],[0,-.178,.285],[0,-.32,.162]],.006,paint);
          });
          tassel(0,h-.388,0,.83);card(glow,0,h,.335,1.53,1.53,false,0x9a370a);
        });runs.push(t=>{lamp.rotation.z=.053*sin(1.42*t+x)+.017*sin(2.8*t+z);lamp.rotation.x=.046*cos(t+x)});
      },0,0,k);
    }
    function foliage(x,y,z,k,flowers=false){
      const greens=[0x347755,0x84aa42,0x509153,0x98b941,0x246650];
      at(x,y,z,0,()=>{
        for(let i=0;i<29;i++){
          const a=i*2.4,r=.24+rand()*.54,h=.35+rand()*.51-.5*r;
          sheet(pick(greens),2,5,(u,f)=>{
            const w=(u-.5)*.18*sin(pi*f);
            return [r*cos(a)*f+w*sin(a),h*f+.21*sin(f*pi)-abs(w)*.39,r*sin(a)*f-w*cos(a)];
          },leaf);
        }
        if(flowers)for(let j=0;j<7;j++){
          const x=.43*cos(2.4*j),z=.37*sin(j*2.4),h=.49+rand()*.55;
          rod(jade,[0,.01,0],[x,h,z],.015,.008);
          for(let i=0;i<6;i++)ball(j%2?cream:0xffbc42,x+.064*cos(i*pi/3),h+.06*sin(i*pi/3),z,.054,.051,.037,leaf,7);
          ball(vermilion,x,h,z+.032,.037,.04,.03);
        }
      },0,0,k);
    }
    function pot(x,y,z,k){
      at(x,y,z,0,()=>{
        shadow(0,.004,0,1,.85);cyl(jade,0,.178,0,.215,.35,.305,glaze);cyl(celadon,0,.334,0,.32,.083,.32,glaze);
        hoop(gold,0,.283,0,.292,.013);cyl(black,0,.378,0,.278,.012);foliage(0,.38,0,.99,true);
      },0,0,k);
    }
    function waves(x,z,r){
      const rings=[];
      for(let i=0;i<3;i++)rings.push(move(x,.021,z,()=>hoop(i===1?0x90ded0:0xfde5b6,0,0,0,1,.009,true,paint,48)));
      return age=>rings.forEach((o,i)=>{
        const u=(age-i*.23)/1.84;o.visible=u>=0&&u<1;
        if(o.visible)o.scale.setScalar(r*(.09+.94*u));
      });
    }
    let act,resize;
    function frameView(a,fov,eye,aim){
      camera.aspect=a;camera.zoom=1;camera.fov=fov;camera.position.set(...eye);target.set(...aim);
      camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    }
    if(!library){
      // The landing narrows into two low side benches. Leave the centre open
      // all the way down to the water so that the shoal can come right up.
      box(bark,0,.23,3.61,10,.28,7.29);
      for(let i=-13;i<=13;i++){
        const x=.36*i;
        board(pick([0xb97443,0xc18852,0x9e6239,0xa7663e,0xc18a58]),x,.39,3.51,.356,.138,7.18,.019);
        for(const s of sides)for(let j=0;j<4;j++)cyl(black,x+s*.105,.461,.155+j*1.415,.013,.006,.014,clay,7);
      }
      board(chestnut,0,.333,-.13,9.85,.213,.16);
      for(const s of sides){
        const x=s*3.48;
        for(let j=0;j<4;j++){
          const z=-.78+j*1.79;
          cyl(chestnut,x,1.55,z,.169,4.51,.155,wood,18);
          for(const [y,r,h,c] of [[.42,.259,.36,0x4d5145],[.633,.228,.08,bark],[.712,.211,.11,jade],[.784,.216,.028,reed],[3.24,.194,.065,reed],[3.33,.242,.14,pine],[3.49,.295,.165,chestnut]])cyl(c,x,y,z,r,h,r,clay,12);
          for(let k=0;k<5;k++)hoop(reed,x,.89+.036*k,z,.177,.018,true,clay,19);
        }
        board(bark,x,1.14,2.3,.155,.16,6.32);board(cedar,x,1.248,2.3,.218,.085,6.32);
        board(chestnut,x,.663,2.3,.129,.091,6.32);
        for(let i=0;i<21;i++)board(chestnut,x,.882,-.67+.31*i,.07,.401,.064,0);
        for(let j=0;j<5;j++){
          board(j%2?pine:chestnut,x-s*.13*j,3.18+.095*j,-.78,.33+j*.25,.096,.26);
          box(gold,x-s*(.112+.253*j),3.184+.095*j,-.639,.039,.047,.02,metal);
        }
        cord(cedar,[[x,2.45,-.77],[x-s*.266,2.92,-.77],[x-s*.58,3.19,-.77],[x-s*1.269,3.43,-.77]],.086,wood);
        cord(reed,[[x,2.377,-.696],[x-s*.276,2.85,-.696],[x-s*.629,3.151,-.696],[x-s*1.31,3.41,-.696]],.013,metal);
        board(bark,x,3.68,1.6,.29,.27,6.12);
        shadow(x-s*.33,.466,.3,2.3,1.24);
        lantern(2.57*s,3.49,-.83,1.16,.42);lantern(3.066*s,3.55,-1.45,.73,1.48);
        point(s*2.54,2.42,-.466,0xff8a31,3.82,4.5);
        board(chestnut,s*3.13,.588,1.16,.727,.246,2.16);
        board(cedar,s*3.13,.737,1.16,.787,.096,2.23);
        pot(s*3.051,.786,.54,.91);
        for(let i=0;i<5;i++){
          const a=2*pi*i/5;foliage(s*(3.63+.68*cos(a)),.03,-2.73+.6*sin(a),1.17);
        }
      }
      for(let j=0;j<16;j++)board(j%2?bark:chestnut,0,3.99,-1.26+.39*j,11,.106,.386,.005);
      for(let i=-11;i<=11;i++){
        board(cedar,i*.47,3.866,1.76,.148,.168,6.68,.009);
        box(jade,i*.47,3.864,-1.59,.131,.15,.039);
      }
      for(const z of [-.79,1.01,2.8]){
        board(chestnut,0,3.695,z,10.8,.227,.278);board(pine,0,3.536,z,10.86,.106,.303);
        box(reed,0,3.583,z+.159,10.81,.014,.018,metal);
      }
      const sign=matte({map:map(640,200,(g,w,h)=>{
        for(const [k,c] of [[0,'#714423'],[10,'#d9af67'],[15,'#174039'],[25,'#d5a259'],[28,'#21493e']])rect(g,c,k,k,w-2*k,h-2*k);
        text(g,'#fbe1a3','觀 潮 臺',314,105,116);rect(g,'#ba472d',536,112,36,34);text(g,'#ffecbb','潮',554,130,27);
        flecks(g,w,h,5200);
      })});
      board(bark,0,3.47,-.61,1.61,.545,.115);card(sign,0,3.477,-.549,1.54,.486);
      for(const s of sides){
        const strung=t=>[s*(.51+2.84*t),3.527-.314*sin(pi*t),-.857];
        cord(bark,Array.from({length:11},(_,i)=>strung(i/10)),.012);
        for(let i=1;i<=8;i++){
          const [x,y,z]=strung(i/9);
          ball(gold,x,y-.043,z,.038,.052,.038,bright);
          if(i%3===1)tassel(x,y-.067,z,.51);
        }
      }

      // Marked piling with the brass tide follower, and a coiled mooring line.
      at(2.136,0,-2.77,-.19,()=>{
        cyl(chestnut,0,.556,0,.196,2.234,.143,wood,17);
        for(let i=0;i<8;i++)hoop(reed,0,1.198+.038*i,0,.156,.023,true,clay);
        cyl(pine,0,1.619,0,.207,.102,.197);hoop(gold,0,1.663,0,.197,.014);
        ball(gold,0,1.718,0,.1,.084,.1,metal);
        board(cream,0,.57,.181,.195,1.26,.059);
        for(let i=0;i<23;i++)box(i%5?ink:cinnabar,-.026,.04+i*.05,.214,i%5?.064:.142,.013,.01);
        const arrow=move(0,.724,.241,()=>{
          face(vermilion,[[.012,0,0],[.192,.082,0],[.192,-.082,0]],paint);
          ball(gold,.18,0,0,.03,.03,.036,metal);
        });runs.push((t,night,h)=>arrow.position.y=.59+.349*sin(h*pi/6)+.057*sin(t*1.4));
      });
      for(const s of sides){
        const x=s*2.47;
        shadow(x,.465,.199,.88,.726);cyl(chestnut,x,.464,.153,.151,1.023,.146,wood);
        cyl(cedar,x,.99,.153,.153,.036);hoop(pine,x,.922,.153,.154,.026);
        for(let i=0;i<6;i++)hoop(reed,x,.61+.04*i,.153,.166,.023,true,clay);
        cord(reed,[[x,.757,.153],[x+s*.46,.662,.194],[s*3.46,.96,-.8]],.024);
      }
      for(let i=0;i<10;i++)hoop(i%3?reed:cedar,-2.21+.029*sin(i),.487+.032*i,.91,.398+.045*cos(i),.029,true,clay,39);
      cord(reed,[[-2.07,.693,.647],[-1.66,.548,.559],[-1.863,.499,.214],[-2.53,.762,.16]],.023);
      // Split cane basket and tackle, tucked under the rod rest.
      at(1.945,.464,1.013,.15,()=>{
        shadow(0,.005,0,1.46,1.34);cyl(chestnut,0,.297,0,.329,.58,.442);
        for(let j=0;j<29;j++){
          const a=tau*j/29;rod(0xc58b49,[.331*cos(a),.01,.331*sin(a)],[.457*cos(a),.588,.457*sin(a)],.021);
        }
        for(let j=0;j<14;j++)hoop(j%3?0xde9e54:cedar,0,.022+j*.042,0,.348+j*.0084,.019,true,clay,35);
        cyl(black,0,.589,0,.429,.01);hoop(reed,0,.603,0,.453,.031,true,clay,42);
        for(let j=0;j<23;j++){
          const x=cos(j*2.4)*rand()*.33,z=sin(j*2.4)*rand()*.33;
          ball(j%3?reed:cream,x,.615,z,.077,.058,.078);
        }
        for(const s of sides)at(s*.163,.738,.051,0,()=>{
          cyl(cinnabar,0,.047,0,.047,.169,.057);cyl(cream,0,-.05,0,.04,.087,.047);cyl(ink,0,.184,0,.013,.143);
        },.21,s*.44);
        cord(cedar,[[-.432,.543,0],[-.318,.977,-.11],[0,1.123,-.135],[.352,.962,-.103],[.441,.544,0]],.033);
      });

      // 乌篷船: sheer line rises at each end, with split bamboo ribs under
      // the oiled canopy and a folding, battened sail at the bow.
      let canvas,raised=false,raiseTime=-20,initialHeight=0;
      const hull=move(-4,0,-6.5,()=>{
        const curve=(u,s,h)=>{const a=2*u-1;return [2.36*a,h*(.52+.31*a**4)-.095,s*(.42+.27*h)*(1-.77*a**4)]};
        for(const s of sides){
          sheet(0x62361e,28,2,(u,b)=>curve(u,s,b),wood);
          for(let j=0;j<=5;j++)cord(j===5?reed:j%2?bark:cedar,Array.from({length:21},(_,i)=>curve(i/20,s,j/5)),j===5?.044:.014);
        }
        sheet(cedar,24,2,(u,b)=>curve(u,2*b-1,.92),wood);
        for(let i=0;i<16;i++){
          const [x,y,z]=curve(i/16,1,.934);rod(chestnut,[x,y,-z],[x,y,z],.024);
        }
        const arch=(u,b)=>[-1.48+2.02*u,.51+.925*sin(pi*b),.683*cos(pi*b)];
        sheet(0x1d4242,12,22,arch);
        for(let j=0;j<12;j++)cord(j%5?0x5d6659:reed,Array.from({length:17},(_,i)=>arch(j/11,i/16)),j%5?.014:.033);
        for(let i=0;i<10;i++)rod(pine,arch(0,i/9),arch(1,i/9),.014);
        for(const s of sides)rod(cedar,[-1.62,.505,s*.674],[.692,.505,s*.674],.049);
        rod(chestnut,[-1.746,.59,.17],[-1.746,1.716,.17],.038);rod(cedar,[-1.78,1.704,.19],[-1.38,1.704,.797],.037);
        lantern(-1.423,1.708,.786,.7,.248);
        rod(cedar,[1.247,.477,0],[1.247,2.96,0],.041,.021);
        face(cinnabar,[[1.26,2.925,0],[1.953,2.795,0],[1.25,2.692,0]]);
        canvas=move(1.245,.834,0,()=>{
          const sailAt=(u,b)=>[(u-.27)*1.244*(1-.401*b*b),b*1.73+u*.136,.033+.26*sin(u*pi)];
          sheet(0xf48339,9,9,sailAt);
          for(let j=0;j<7;j++)cord(bark,Array.from({length:10},(_,k)=>sailAt(k/9,j/6)),.017,clay,9);
        });
        rod(cedar,[.26,.82,.51],[2.19,.021,1.65],.036,.054);
        for(let i=0;i<39;i++)ball(i%5?0x6eaaa0:0xffd478,(rand()-.5)*4.39,.019,.68+.83*rand(),.061+rand()*.21,.008,.026,paint,6);
      });
      runs.push(t=>{
        hull.position.set(-3.72+.152*sin(.54*t),.044*sin(1.34*t),-6.78+.218*cos(.43*t));
        hull.rotation.set(.033*sin(1.016*t),.328+.051*sin(.382*t),.019*cos(t*.86));
        uniforms.skiff.value.set(hull.position.x,hull.position.z);
        canvas.scale.y=mix(initialHeight,raised?1:.12,ease((t-raiseTime)/1.39));
      });

      // Live shoal: bodies follow ellipse tangents, with a separate tail beat.
      let fed=-90,feedX=0,feedZ=-2.72,meal=0;
      const fishColors=[0xff6328,0xffb737,0xffede2,0xe6381b,0xffe293,0xf39231,0xff7344];
      targets.feed=[];
      for(let i=0;i<7;i++){
        const c=fishColors[i];let tail;
        const fish=move(0,0,0,()=>{
          ball(0x135f5c,0,.009,.082,.487,.006,.142,paint);
          ball(c,.028,.039,0,.331,.071,.118,paint,18);
          for(let j=0;j<3;j++)ball((j+i)%3?silk:cinnabar,.166-.146*j,.083,(j%2-.5)*.073,.077,.034,.065,paint);
          for(const s of sides){
            face(c,[[.11,.056,s*.073],[-.064,.032,s*.219],[-.089,.034,s*.084]],paint);
            ball(black,.264,.083,s*.054,.016,.015,.015,paint,7);
          }
          tail=move(-.267,.037,0,()=>{
            for(const s of sides)face(c,[[.046,0,0],[-.221,0,s*.151],[-.179,0,0]],paint);
          });
        });fish.scale.setScalar(.75+rand()*.52);targets.feed.push(fish);
        runs.push(t=>{
          const age=t-fed,gather=ease(age/1.42)*(1-ease((age-3.47)/2.65)),r=1-.68*gather;
          const a=i*tau/7+t*(.346+i*.012)+gather*.57;
          fish.position.set(feedX*gather+r*(1.653+.239*cos(i))*cos(a),.005+.011*sin(t*3+i),mix(-2.59,feedZ,gather)+r*(.78+.64*sin(i*1.1))*sin(a));
          fish.rotation.y=Math.atan2(-.98*cos(a),-1.61*sin(a))+.137*sin(t*4+i);
          tail.rotation.y=.58*sin(t*(6+gather*3)+i);
        });
      }
      const kernels=move(0,0,0,()=>{
        for(let j=0;j<26;j++)ball(j%4?reed:cream,(rand()-.5)*1.092,rand()*.048,(rand()-.5)*.85,.026,.021,.025,paint,6);
      });
      const foodRipples=[waves(0,-2.74,1.21),waves(-.39,-2.57,.88),waves(.34,-2.76,.81)];
      runs.push(t=>{
        const a=t-fed,k=sat(a/.81);kernels.visible=a<3.69;
        kernels.position.set(mix(1.75,feedX,k),.071+1.21*(1-k)+.68*sin(k*pi),mix(.91,feedZ,k));
        kernels.scale.setScalar((.32+.68*k)*(1-ease((a-1.08)/2.63)));
        foodRipples.forEach((r,i)=>r(a-.78-i*.648));
      });

      // Bamboo rod, brass guides and a red float which flies on a bowed line.
      const pole=move(1.251,.67,.806,()=>{
        const pt=u=>[-.419*u,1.74*u-.825*u*u,-3.71*u];
        for(let j=0;j<9;j++){
          const t=j/9,a=pt(t),b=pt((j+1)/9),r=.049-.035*t;
          rod(j===0?pine:0xffba5c,a,b,r,r-.004);rod(j%2?bark:cinnabar,a,pt(t+.014),r+.005,r+.005);
          rod(gold,pt(t+.014),pt(t+.019),r+.005,r+.005,metal);
        }
        rod(bark,pt(-.124),pt(0),.069,.057);hoop(gold,-.11,.05,-.201,.103,.021,false);
      });
      for(const s of sides)rod(chestnut,[1.24,.463,.613],[1.24+s*.11,.901,.613],.037,.029);
      const lineGeo=new T.BufferGeometry(),linePoints=new T.BufferAttribute(new Float32Array(31*3),3);
      lineGeo.setAttribute('position',linePoints);const line=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xfff9d2,transparent:true,opacity:.91}));line.frustumCulled=false;scene.add(line);
      const bob=move(0,0,0,()=>{
        ball(cinnabar,0,.067,0,.082,.108,.082,paint);cyl(cream,0,.081,0,.083,.047,.083,paint);
        cyl(black,0,.226,0,.013,.204);ball(vermilion,0,.327,0,.028,.056,.028,bright);
      });
      let out=false,castTime=-30;const splash=waves(1.183,-5.12,.972),tip=new V();
      runs.push(t=>{
        const a=t-castTime,k=out?ease(a/.983):1-ease(a/.82),swing=sin(pi*sat(a/1.12));
        pole.rotation.x=.33*swing-.108*k;pole.rotation.y=.097*swing;
        tip.set(-.419,.915,-3.71).applyQuaternion(pole.quaternion).add(pole.position);
        bob.position.set(mix(tip.x+.094*sin(t*2.2),1.183,k),mix(tip.y-.97,.021+.051*sin(t*2.94),k)+.35*swing,mix(tip.z, -5.12,k));
        for(let i=0;i<=30;i++){
          const u=i/30;linePoints.setXYZ(i,mix(tip.x,bob.position.x,u),mix(tip.y,bob.position.y+.279,u)-(.093+.286*swing)*sin(u*pi),mix(tip.z,bob.position.z,u));
        }
        linePoints.needsUpdate=true;splash(out?(a-.898)%3.2:9);
      });
      const boatShadow=move(-1.41,.47,.25,()=>shadow(0,0,0,1.39,.77));
      const paperBoat=move(0,0,0,()=>{
        for(const s of sides){
          face(s>0?cream:0xffbd75,[[-.584,.344,0],[-.349,0,s*.154],[.349,0,s*.154],[.584,.344,0],[0,.203,s*.208]],paint);
          face(s>0?0xffba61:cream,[[-.331,.157,s*.083],[0,.503,0],[.331,.157,s*.083]],paint);
          rod(cinnabar,[-.58,.339,0],[0,.201,.209*s],.009);rod(cinnabar,[0,.201,.209*s],[.58,.339,0],.009);
        }
      });
      let sent=-30;const trail=waves(-1.398,-1.381,.878);
      runs.push(t=>{
        const a=t-sent,b=sat(a/.88),k=sat((a-.88)/8.36),rest=a>=9.26;
        paperBoat.position.set(rest?-1.41:-1.41+1.76*k+.72*sin(k*tau),rest?.467:mix(.466,.032,b)+.274*sin(b*pi)+.032*sin(2.42*t)*b,rest?.25:.25-b*1.62-k*16);
        paperBoat.rotation.set(.041*sin(t),-.352+.36*sin(t*.83)*b,.046*cos(2.2*t));
        paperBoat.scale.setScalar(rest?ease((a-9.26)/.46):1-ease((k-.84)/.16));trail(a-.88);
        boatShadow.visible=rest;boatShadow.scale.copy(paperBoat.scale);
      });
      Object.assign(targets,{sail:[hull],boat:[paperBoat],cast:[pole,bob]});
      Object.assign(spots,{sail:[-3.36,1.64,-6.64],feed:[-.19,.193,-2.156],boat:[-1.398,.874,.202],cast:[1.315,1.068,.244]});
      Object.assign(labels,{sail:'升帆',feed:'喂锦鲤',boat:'放纸船',cast:'抛竿'});
      act=(id,t)=>{
        if(id==='sail'){initialHeight=canvas.scale.y;raised=!raised;raiseTime=t;labels.sail=raised?'落帆':'升帆'}
        if(id==='cast'){out=!out;castTime=t;labels.cast=out?'收竿':'抛竿'}
        if(id==='feed'){fed=t;feedX=.29*sin(++meal*2.4);feedZ=-2.72+.16*cos(meal)}
        if(id==='boat')sent=t;
      };
      resize=a=>{
        const narrow=sat((1.19-a)/.74);
        frameView(a,max(55,min(75,2*Math.atan(.714/a)*180/pi)),[0,2.476-.105*narrow,4.696+.998*narrow],[0,1.044+.302*narrow,-1.93]);
      };
    }else{
      // 晴窗书亭. A projecting desk, an eight-sided garden window and two
      // deep bookcases with their own small pools of reflected lamplight.
      const blue=0x25446a,plum=0x843934,pal=[blue,jade,0x395560,plum,0x776045,0x598075,0x343958,0x374932];
      const titles=['山海小記','春汀詩草','遊湖手札','風物圖譜','花間拾遺','晴窗日課'];
      const slips=titles.map(title=>matte({map:map(160,560,(g,w,h)=>{
        rect(g,'#fff3ce',0,0,w,h);g.lineWidth=5;g.strokeStyle='#a76a46';g.strokeRect(10,11,w-20,h-22);
        text(g,'#263b3a',title,80,85,96,true);rect(g,'#b34929',65,456,36,39);flecks(g,w,h,2400);
      })}));
      function folio(x,y,z,w,h,c,detail){
        const d=w*.718;
        box(0xf4d7a0,x,y+h*.49,z,w*.983,h*.79,d*.943);
        for(const s of sides)box(c,x,y+h*(.5+s*.445),z,w,h*.11,d);
        box(c,x,y+h*.5,z+d*.481,w,h,d*.062,clay,detail?.012:0);
        if(detail)for(let j=0;j<3;j++)box(0xb3916c,x,y+h*(.27+.216*j),z,w*.988,.002,d*.949);
        for(let i=0;i<5;i++){
          const X=x+w*(.42-.21*i),r=detail?.007:.005;
          rod(cream,[X,y+.008,z+d*.518],[X,y+h+.004,z+d*.518],r,r,clay,5);
          if(detail){
            rod(cream,[X,y+h+.005,z+d*.518],[X,y+h+.005,z+d*.367],r);
            ball(black,X,y+h+.005,z+d*.366,.011,.005,.011);
          }
        }
        if(detail){
          rod(cream,[x-.421*w,y+h+.006,z+d*.37],[x+.421*w,y+h+.006,z+d*.37],.006);
          at(x-.212*w,y+h+.006,z-.301*d,-pi/2,()=>card(pick(slips),0,0,0,w*.127,w*.45,true));
        }
      }
      function stack(x,y,z,w,count,rich=false){
        const h=w*.125;
        shadow(x,y+.004,z,w*1.7,w*1.4);
        for(let j=0;j<count;j++)at(x+.03*sin(2.61*j),y+h*j,z+.021*cos(3.7*j),rand()*.24-.12,()=>{
          folio(0,0,0,w*(1-.034*j),h,pick(pal),rich||j===count-1);
        });
        return y+h*count;
      }
      function scroll(x,y,z,k){
        at(x,y,z,0,()=>{
          rod(0xffe3ae,[0,0,-.346],[0,0,.355],.097,.097,clay,16);
          rod(bark,[0,0,-.392],[0,0,.398],.036);hoop(reed,0,0,.356,.056,.006,false);
          for(const d of [-.184,.17])hoop(cinnabar,0,0,d,.101,.014,false,clay);
        },0,0,k);
      }
      // The bookcase carries a four-volume set of 毛泽东选集. A volume chosen
      // from the shelf comes forward and turns the desk copy to its own
      // contents page; the TOC rows themselves open the essays.
      const releases=window.riversideWorks.map((articles,i)=>({
        ordinal:'第'+'一二三四'[i]+'卷',numeral:'一二三四'[i],articles,
        years:['1925 — 1937','1937 — 1941','1941 — 1945','1945 — 1949'][i],
        tone:['#a33422','#a93524','#ad3826','#982f20'][i]
      }));
      const coverMaps=releases.map(r=>map(768,960,(g,w,h)=>{
        rect(g,r.tone,0,0,w,h);
        for(let i=0;i<h;i+=5)rect(g,'#ffffff09',0,i,w,1);
        for(let i=0;i<w;i+=7)rect(g,'#2a0b0610',i,0,1,h);
        g.strokeStyle='#e4bd72';g.lineWidth=5;g.strokeRect(54,62,660,836);g.lineWidth=2;g.strokeRect(66,74,636,812);
        for(const [x,y] of [[66,74],[636,74],[66,812],[636,812]])rect(g,'#f2d190',x-5,y-5,21,21);
        text(g,'#f1cc84','毛泽东选集',384,190,74,true);
        rect(g,'#e4bd72',270,630,228,4);
        text(g,'#f4d79b',r.ordinal,384,680,50);
        text(g,'#dcb172','人民出版社',384,822,27);
        flecks(g,w,h,19000);
      }));
      const spineMats=releases.map(r=>{
        const tex=map(220,760,(g,w,h)=>{
          rect(g,r.tone,0,0,w,h);
          for(let i=0;i<h;i+=4)rect(g,'#ffffff0a',0,i,w,1);
          g.strokeStyle='#e4bd72';g.lineWidth=4;g.strokeRect(14,16,192,728);g.lineWidth=1.5;g.strokeRect(23,25,174,710);
          text(g,'#f3d193',r.numeral,110,118,86);
          rect(g,'#e4bd72',62,196,96,3);
          text(g,'#f3d193','毛泽东选集',110,332,30,true);
          rect(g,'#e4bd72',62,552,96,3);
          text(g,'#e0b878',r.ordinal,110,600,25,true);
          flecks(g,w,h,5200);
        });
        const m=matte({map:tex});m.userData.action='volumes';return m;
      });
      const shelfBooks=[];
      targets.volumes=[];targets.contents=[];
      function shelf(s){
        at(3.38*s,0,-1.965,-s*.168,()=>{
          board(bark,0,2.258,-.265,2.5,4.415,.12);
          for(const side of sides){
            board(chestnut,1.23*side,2.25,0,.118,4.52,.855);
            board(cedar,1.229*side,2.238,.428,.066,4.48,.044);
          }
          for(let i=0;i<6;i++){
            const y=.291+.733*i;
            board(chestnut,0,y-.052,.03,2.51,.105,.903);board(cedar,0,y-.04,.487,2.54,.053,.061);
            box(reed,0,y-.067,.522,2.36,.012,.014,metal);
            shadow(0,y+.005,0,3.7,1.05);
            for(let j=0;j<2;j++){
              const a=(j-.5)*1.142;let kind=(i*3+j+(s===1?4:1))%7;
              if(s===1&&i===2&&j===0)continue;
              if(kind===0){pot(a,y,.134,.522);continue}
              if(kind===1){
                for(let m=0;m<3;m++)for(let l=0;l<4-m;l++)scroll(a+.201*(l-(3-m)*.5),y+.099+m*.176,.11,.969);
              }else if(kind<5)stack(a,y,.041,.922,3+(kind%3));
              else{
                for(let m=0;m<7;m++){
                  const x=a+(m-3)*.149,h=.438+rand()*.154,c=pick(pal),z=.069+rand()*.073;
                  box(c,x,y+h/2,z,.138,h,.512,clay,.011);
                  for(const k of [.074,.82,.916])box(reed,x,y+k*h,z+.258,.129,.009,.008,metal);
                  box(cream,x,y+h*.51,z+.261,.088,.234,.011);
                  for(let b=0;b<4;b++)box(ink,x,y+h*.51+.037*(b-1.5),z+.27,.036,.014,.007);
                }
              }
            }
            if(i%3)board(chestnut,0,y+.31,.091,.069,.622,.744);
          }
          board(chestnut,0,4.54,.037,2.64,.179,.979);
          if(s===1){
            for(const [k,spine] of spineMats.entries()){
              const a=-.84+.24*k;
              const book=move(a,2.056,.30,()=>{
                box(0x9c3323,0,0,0,.172,.598,.299,clay,0);
                box(cream,0,.296,0,.176,.012,.291);
                card(spine,0,0,.151,.163,.589);
              });
              shelfBooks.push(book);
            }
          }
        });
      }
      const frameZ=-2.32, cut=[[1.19,-1.352],[2.016,-.564],[2.016,.548],[1.17,1.384],[-1.17,1.384],[-2.016,.548],[-2.016,-.564],[-1.19,-1.352]];
      const paper=flat(.9,{map:map(320,320,(g,w,h)=>{
        rect(g,wash(g,0,h,'#ffe6ac','#fff9db','#f0ba73'),0,0,w,h);flecks(g,w,h,7400);
      })});
      at(0,2.426,frameZ,0,()=>{
        const panel=new T.Shape([[-2.38,-3],[2.38,-3],[2.38,3],[-2.38,3]].map(p=>new T.Vector2(...p)));
        panel.holes.push(new T.Path(cut.map(p=>new T.Vector2(...p))));
        put(0xffffff,new T.ShapeGeometry(panel),0,0,0,paper);
        for(let i=0;i<8;i++){
          const [a,b]=cut[i],[x,y]=cut[(i+1)%8];
          for(const [f,z,r,c,m] of [[1,.044,.119,chestnut,wood],[.973,.132,.045,pine,clay],[1.022,.155,.016,gold,metal]])
            rod(c,[a*f,b*f,z],[x*f,y*f,z],r,r,m,12);
          ball(gold,a*1.022,b*1.022,.161,.029,.03,.026,metal);
        }
        for(const s of sides){
          for(let i=0;i<=10;i++){
            const x=i*.213,h=1.377-max(0,x-1.17)*.994;
            for(const t of sides){
              board(chestnut,x*s,t*(h+2.61)*.5,.059,.041,2.61-h,.076,0);
              if(i%2)board(cedar,(x+.064)*s,t*(h+2.61)*.5,.065,.023,2.61-h,.049,0);
            }
          }
          for(let j=0;j<=9;j++){
            const y=.609+.174*j,x=1.98-max(0,min(1.37,y)-.594)*1.03;
            for(const t of sides)board(chestnut,s*(x+2.34)*.5,t*y,.081,2.34-x,.039,.072,0);
          }
          board(chestnut,s*2.063,0,.186,.153,4.92,.242);
          board(pine,s*2.046,0,.32,.046,4.92,.048);
        }
        board(chestnut,0,-1.256,.178,4.482,.119,.679);
        board(cedar,0,-1.173,.192,4.538,.075,.693);
        box(gold,0,-1.202,.546,4.424,.013,.017,metal);
        board(chestnut,0,1.537,.141,4.52,.173,.36);board(pine,0,1.424,.185,4.423,.072,.37);
      });
      for(const s of sides){
        shelf(s);board(bark,5.03*s,2.64,.429,.26,5.36,8.54);
        for(let i=0;i<4;i++)board(chestnut,4.91*s,2.604,-1.94+i*1.88,.34,5.32,.21);
      }
      board(chestnut,0,4.79,.104,11,.229,8.284);board(bark,0,.531,-1.986,10,1.05,.421);
      for(let i=0;i<16;i++)board(chestnut,0,.012,-1.87+.397*i,10.1,.073,.393);
      // Split-bamboo blind, indigo border and beaded draw cords.
      for(let j=0;j<16;j++){
        const y=3.548+j*.045;
        board(j%3?0xe4a25a:0xbe8044,0,y,-1.962,4.103,.042,.047,.005);
      }
      board(pine,0,3.482,-1.962,4.22,.113,.09);
      rod(reed,[-2.155,3.414,-1.965],[2.155,3.414,-1.965],.031);
      for(const s of sides){
        for(const x of [.44,1.541,1.87])rod(bark,[s*x,3.457,-1.907],[s*x,4.27,-1.907],.012);
        const pull=move(s*1.578,3.429,-1.932,()=>{
          rod(cedar,[0,0,0],[0,-.51,0],.011);hoop(gold,0,-.605,0,.093,.014,false);tassel(0,-.695,0,.929);
        });runs.push(t=>pull.rotation.z=.096*sin(1.52*t+s)+.021*cos(t*3.6));
      }
      // White plum boughs stay outside the reading light.
      const blossom=[0xfff7d7,0xf5e6bd,0xfff9ea,0xeaeed2];
      at(-2.7,1.28,-3.12,.05,()=>{
        const branches=[[[0,0,0],[.407,.799,0],[.52,1.465,0],[1.19,1.851,0],[1.84,1.839,0],[2.52,2.171,0]],
          [[.44,1.04,0],[.832,1.3,.12],[1.386,1.412,.157],[1.92,1.31,.21]],[[.872,1.715,0],[1.155,2.263,.051],[1.581,2.794,.103]],
          [[1.49,1.874,0],[1.98,1.674,.082],[2.4,1.79,.019]],[[.407,.799,0],[.494,.574,.082],[.97,.677,.099]]];
        for(const [j,b] of branches.entries()){
          for(let i=1;i<b.length;i++){
            const r=(j?.045:.111)*(1-i/(b.length+.16));rod(bark,b[i-1],b[i],r*1.49,r);
            for(let k=0;k<3;k++){
              const tip=v(b[i]).lerp(v(b[i-1]),rand()),end=tip.clone().add(new V(.11+rand()*.152,rand()*.51-.18,.113*rand()));
              rod(chestnut,tip.toArray(),end.toArray(),.012,.005);
              for(let m=0;m<3;m++){
                const {x,y,z}=end.clone().lerp(tip,m*.323),c=pick(blossom),d=.026+rand()*.041;
                for(let a=0;a<5;a++)ball(c,x+d*cos(tau*a/5),y+d*sin(tau*a/5),z,d*.86,d*.83,d*.51,leaf,7);
                ball(gold,x,y,z+d*.48,d*.43,d*.43,d*.27,paint,6);
              }
            }
          }
        }
      });
      runs.push((t,night)=>paper.color.setScalar(.97-.63*night));
      pot(1.411,1.293,-1.963,.654);stack(-1.193,1.294,-1.898,.664,2);
      // Desk, green silk runner with stitched flower medallions, and a stand.
      for(let j=0;j<9;j++)board(j%3?0xb17648:0x99562e,0,.691,-1.294+j*.439,7.62,.228,.438,.008);
      const runner=matte({map:map(1344,864,(g,w,h)=>{
        for(const [d,c] of [[0,'#203735'],[7,'#e2b668'],[11,'#396358'],[18,'#bca565'],[22,'#224641'],[59,'#bfaa68'],[64,'#326a62']])rect(g,c,d,d,w-2*d,h-2*d);
        for(let j=0;j<19;j++)for(let i=0;i<29;i++){
          const x=i*45.1+40,y=j*43.6+39,border=i*j===0||i===28||j===18;
          if(!border&&(i+j)%2)continue;
          for(let k=0;k<5;k++)oval(g,border?'#dfb56b':'#96ad7430',x+8*cos(k*tau/5),y+8*sin(k*tau/5),4.3,4.2);
          oval(g,border?'#e88843':'#dfc26733',x,y,2.7);
        }
        for(let i=0;i<w;i+=4)rect(g,'#f2b07117',i,0,1,h);flecks(g,w,h,67000);
      })});
      box(pine,0,.819,.684,3.807,.026,2.462);card(runner,0,.834,.684,3.798,2.453,true);
      shadow(0,.839,.647,3.619,2.451);
      for(const s of sides){
        board(chestnut,.862*s,.89,.703,.093,.097,1.248);
        rod(chestnut,[s*.863,.901,.049],[s*.863,1.643,.294],.051);
        ball(gold,s*.864,.903,.053,.064,.058,.062,metal);
      }
      board(bark,0,.978,1.351,2.505,.143,.177);
      board(cedar,0,.966,1.474,2.591,.134,.173);box(gold,0,.985,1.564,2.451,.017,.01,metal);
      for(const s of sides)box(reed,1.123*s,1.055,1.439,.167,.183,.095,metal,.017);
      const top=stack(1.799,.838,.201,1.073,5,true);
      stack(2.571,.808,-.615,.91,5,true);stack(-2.551,.808,-.554,.981,4,true);
      stack(-2.476,.807,.527,.878,2,true);
      for(let i=0;i<3;i++)scroll(2.332+.232*i,.927,.889,1.133);
      // Octagonal reading lamp. The shade and shade light share one dimmer.
      const lampMap=flat(1.44,{map:map(336,612,(g,w,h)=>{
        rect(g,wash(g,0,h,'#b35d24','#ffc361','#ffe7a6','#ffcb73','#ae5317'),0,0,w,h);
        for(let i=0;i<h;i+=6)rect(g,'#8d451124',0,i,w,1);
        for(let i=0;i<3;i++){
          const x=rand()*200+10;path(g,'#69391fad',[[x,h],[x+43,378],[x-23,167],[x+15,29]],6);
          for(let j=0;j<7;j++){
            const y=260+rand()*236,s=j%2?1:-1;
            path(g,'#5a431da1',[[x+27,y],[x+s*66,y-46],[x+s*142,y-57],[x+s*74,y-23]]);
          }
        }
        oval(g,'#e95e2f94',235,167,56);flecks(g,w,h,18400);
      })});
      let shutter,lit=true,lightTime=-10,fromLight=1,dimmer=1;
      at(-1.59,.839,.101,.156,()=>{
        shadow(0,.003,0,1.229,1.109);cyl(bark,0,.066,0,.388,.122,.313,wood,8);
        cyl(jade,0,.157,0,.27,.091,.189,glaze,8);hoop(gold,0,.135,0,.27,.019,true,metal,8);
        ball(celadon,0,.32,0,.135,.197,.135,glaze,21);cyl(bark,0,.511,0,.065,.273);
        for(const y of [.199,.438,.561])hoop(gold,0,y,0,.093,.019);
        shutter=move(0,1.045,0,()=>{
          for(let i=0;i<8;i++)at(0,0,0,i*pi/4,()=>{
            card(lampMap,0,0,.282,.244,.842);
            board(chestnut,.118,0,.289,.037,.861,.036,.006);
            for(const s of sides){box(gold,0,s*.356,.291,.243,.012,.012,metal);board(pine,0,s*.395,.294,.252,.042,.033,.006)}
          });
          for(const s of sides){
            cyl(chestnut,0,s*.443,0,.389,.067,.389,wood,8);cyl(pine,0,s*.503,0,.285,.066,.244,clay,8);
            hoop(gold,0,s*.464,0,.384,.013,true,metal,8);
          }
          ball(gold,0,.576,0,.059,.082,.059,metal);hoop(gold,0,.708,0,.113,.013,false);
          card(glow,0,0,.352,1.974,1.974,false,0x853404);
        });
      });
      const light=point(-1.452,1.912,.579,0xffb45e,2.76,4.41),reading=point(.39,2.345,2.091,0xffe5bf,2.24,4.97);
      point(2.443,2.117,-.387,0xffa648,1.88,3.42);
      runs.push((t,night)=>{
        dimmer=mix(fromLight,lit?1:.047,ease((t-lightTime)/.85));
        shutter.rotation.y=(1-dimmer)*pi*.725;
        lampMap.color.setScalar(.23+1.36*dimmer);glow.opacity=dimmer;
        light.intensity=(2.27+night*.78)*dimmer*(1+.023*sin(t*7));reading.intensity=1.23+.93*night;
      });
      // Tea bowl and brush laid beside the reader's hands.
      at(-1.598,.842,1.146,.1,()=>{
        shadow(0,.004,0,.834,.855);cyl(celadon,0,.049,0,.166,.076,.291,glaze,30);hoop(gold,0,.082,0,.29,.01);
        cyl(cream,0,.222,0,.103,.285,.224,glaze,32);hoop(jade,0,.336,0,.219,.012);hoop(gold,0,.367,0,.224,.006);
        cyl(0x9e4a16,0,.367,0,.208,.011,.208,glaze,32);
        for(let j=0;j<5;j++)ball(0xcbb252,.095*cos(2.4*j),.375,.096*sin(2.4*j),.045,.004,.013);
      });
      at(1.689,.842,1.175,-.44,()=>{
        shadow(0,.004,0,.399,1.124);box(celadon,0,.049,.109,.255,.097,.092,glaze,.038);
        rod(cedar,[0,.162,.513],[0,.077,-.421],.036,.031);rod(gold,[0,.083,-.297],[0,.077,-.436],.038,.037,metal);
        rod(ink,[0,.077,-.431],[0,.037,-.629],.036,.002);hoop(gold,0,.167,.55,.031,.008,false);
      });
      // An origami crane lifts from the top volume and returns to its perch.
      let launch=-30;const wings=[];
      const crane=move(1.67,top+.014,.257,()=>{
        for(const s of sides){
          face(s>0?cream:0xf0af57,[[-.249,.237,0],[0,0,.106*s],[.21,.18,0],[-.025,.293,0]]);
          face(cream,[[.036,.104,.048*s],[.378,.418,0],[.112,.139,-.049*s]]);
          face(silk,[[-.144,.158,.043*s],[-.313,.497,0],[-.242,.459,0],[-.006,.143,.064*s]]);
          wings.push(move(0,.146,0,()=>{
            face(s<0?0xe5aa58:cream,[[-.18,.055,0],[.139,.03,0],[.182,.202,s*.47]]);
            face(0xf9be65,[[0,0,0],[.182,.202,s*.47],[-.044,.086,s*.244]]);
          }));
        }
        face(vermilion,[[-.256,.463,0],[-.311,.498,0],[-.464,.356,0]]);
      });
      runs.push(t=>{
        const a=t-launch,u=sat(a/6.08),f=sin(pi*u),flap=sin(t*2.1)*.071+f*sin(8.54*a)*.744;
        crane.position.set(1.67-3.071*f,top+.014+1.264*f+.156*sin(5*pi*u)*f,.257-f*1.924);
        crane.rotation.set(.15*f,.214+pi*ease((u-.38)/.24)-pi*ease((u-.86)/.14),.089*cos(8*a)*f);
        wings.forEach((o,i)=>o.rotation.x=(i?1:-1)*flap);
      });
      // The physical index and reading view use identical article records.
      const paperBg=(g,w,h,s)=>{
        const bg=g.createLinearGradient(0,0,w,0);
        for(const [i,c] of ['#cdaf7b','#fff2cd','#fff9e1','#fff5d0','#f6dfaa'].entries())bg.addColorStop(s===1?i/4:1-i/4,c);
        rect(g,bg,0,0,w,h);flecks(g,w,h,12000);
        g.strokeStyle='#955435b3';g.lineWidth=4;g.strokeRect(41,49,798,920);g.lineWidth=1.5;g.strokeRect(49,58,782,902);
        for(let j=0;j<8;j++)rect(g,'#b06c383a',53+j*97,66,2,886);
      };
      function tocPage(side,r,start){
        return map(880,1024,(g,w,h)=>{
          paperBg(g,w,h,side);
          if(side===1){
            text(g,'#8c3a25','目录',440,130,84);
            text(g,'#6a4a34',r.ordinal+' · '+r.years,440,211,28);
          }else{
            text(g,'#8c3a25','毛泽东选集',440,126,58);
            text(g,'#6a4a34',r.ordinal+' · 共 '+r.articles.length+' 篇',440,199,34);
          }
          for(let k=0;k<3;k++){
            const idx=start+(side===1?3:0)+k,a=r.articles[idx],y=330+k*170;
            if(!a)break;
            rect(g,'#b13524',62,y-29,50,50);
            text(g,'#ffe8c2',String(idx+1),87,y-2,29);
            const title=a.title.replace(/\[\d+\]|\*/g,'');
            const n=title.length>18?Math.ceil(title.length/2):title.length;
            g.textAlign='left';g.textBaseline='middle';g.font=min(46,645/n)+'px SimSun,serif';
            g.fillStyle='#172d2c';g.fillText(title.slice(0,n),140,y-(n<title.length?39:15));
            if(n<title.length)g.fillText(title.slice(n),140,y+5);
            g.font='26px SimSun,serif';g.fillStyle='#79432c';g.fillText(a.date,140,y+49,635);
            rect(g,'#a86b4340',140,y+78,650,1);
          }
          text(g,'#88341e',side===1?'点篇名读原文 · 全目录可检索':'轻点页角翻目录',440,863,31);
          text(g,'#77412d',`${start/6+1} / ${Math.ceil(r.articles.length/6)}`,440,924,29);
        });
      }
      function bookSpreads(v){
        const r=releases[v];return new Array(Math.ceil(r.articles.length/6));
      }
      function sheets(cache,v,i){
        return cache[i]??=sides.map(side=>tocPage(side,releases[v],6*i));
      }
      let volume=0,spread=0,saved=-1,turning=false,turnTime=-15,open=true,opening=-15,coverAngle=0,markTime=-15,setAt=-15;
      let retired=[];
      let spreads=bookSpreads(0);
      bookInfo=()=>({volume,spread,open,turning,retired:retired.length});
      const page=sheets(spreads,0,0).map(m=>flat(.965,{map:m}));
      const front=flat(.98,{map:spreads[0][0]}),back=flat(.95,{map:spreads[0][1]});
      const coverArt=matte({map:coverMaps[0]});
      let cover,leafTurn,ribbon;
      const width=1.113,high=1.347,hinge=.078;
      at(0,1.372,.827,0,()=>{
        board(chestnut,0,0,-.162,2.42,1.453,.113);box(0x7d2b1e,0,0,-.098,2.395,1.431,.021);
        function half(s){
          box(blue,s*.575,0,-.068,1.169,1.409,.041,clay,.012);
          box(0xedce97,s*.567,0,.004,1.129,1.368,.111,clay,.013);
          for(let j=0;j<5;j++)box(j%2?0xb78653:cream,s*.565,0,-.037+.021*j,1.142,1.373,.005);
          const curve=a=>hinge+.053*sin(pi*a)**.58-.014*(1-a);
          sheet(0xf0d3a0,28,1,(a,b)=>[s*(.007+a*width),-high*.5,mix(curve(a),.004,b)]);
          sheet(0xffffff,28,2,(u,b)=>{
            const a=s===1?u:1-u;
            return [s*(.007+a*width),(.5-b)*high,curve(a)];
          },page[s===1?1:0]);
        }
        half(1);
        cover=move(0,0,hinge,()=>at(0,0,-hinge,0,()=>{
          half(-1);
          at(-.576,0,-.092,pi,()=>card(coverArt,0,0,0,1.143,1.39));
          for(let i=0;i<6;i++){
            const y=-.578+.232*i;
            rod(cream,[-.118,y,-.097],[-.001,y,-.097],.009);ball(cream,-.117,y,-.094,.014,.014,.012);
          }
          rod(cream,[-.118,-.578,-.097],[-.118,.582,-.097],.009);
        }));
        leafTurn=move(0,0,hinge+.017,()=>{
          for(const s of sides)sheet(0xffffff,26,6,(u,b)=>{
            const a=s<0?1-u:u;
            return [-a*width,(.5-b)*high,.066*sin(pi*a)-.002*s];
          },s<0?front:back);
        });
        ribbon=move(1.106,.694,.164,()=>{
          box(cinnabar,0,-.167,0,.088,.372,.01);
          face(cinnabar,[[-.044,-.353,0],[0,-.348,0],[-.044,-.414,0]]);
          face(cinnabar,[[.044,-.353,0],[0,-.348,0],[.044,-.414,0]]);
          for(const s of sides)box(gold,s*.032,-.166,.008,.004,.353,.005,metal);
          hoop(gold,0,-.176,.009,.026,.006,false);ball(celadon,0,.022,0,.05,.05,.032,glaze);
          rod(cinnabar,[0,.026,0],[.071,.107,0],.008);ball(gold,.073,.107,0,.027,.024,.019,metal);
        });
        // Invisible pick bands over the three contents rows on each page.
        // They only accept strokes while the contents spread is showing.
        for(const side of [0,1])for(let k=0;k<3;k++){
          const band=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide});
          band.userData.action='contents';
          card(band,(side?1:-1)*.5635,(.5-[330,500,670][k]/1024)*high,.132,.96,.152);
        }
      },-.969);
      function beginTurn(next,t){
        if(turning||!open||spread===next)return;
        sheets(spreads,volume,next);
        front.map=spreads[spread][0];back.map=spreads[next][1];spread=next;page[0].map=spreads[spread][0];
        turning=true;turnTime=t;effect?.('paper');
      }
      function selectVolume(next,t){
        if(turning)return;
        if(next===volume){
          if(!open){spread=0;page.forEach((m,i)=>m.map=spreads[0][i]);act('cover',t)}
          else beginTurn(0,t);
          return;
        }
        const old=spreads,fresh=bookSpreads(next);sheets(fresh,next,0);
        for(const b of shelfBooks)b.userData.from=b.position.z;
        if(open){
          const shown=page.map(m=>m.map);
          front.map=shown[0];back.map=fresh[0][1];page[0].map=fresh[0][0];
          // Only the two old pages still in view need to survive the turn;
          // the other cached pages go back to the browser at once.
          for(const tex of old.flat())if(!shown.includes(tex))tex.dispose();
          retired.push(...shown);
          turning=true;turnTime=t;effect?.('paper');
        }else{
          page[0].map=fresh[0][0];page[1].map=fresh[0][1];
          front.map=fresh[0][0];back.map=fresh[0][1];
          for(const tex of old.flat())tex.dispose();
        }
        volume=next;spreads=fresh;spread=0;saved=-1;setAt=t;
        coverArt.map=coverMaps[next];coverArt.needsUpdate=true;
        labels.volumes='选集·'+releases[next].numeral;
        if(!open){
          coverAngle=cover.rotation.y;opening=t;open=true;
          labels.cover='合书';labels.turn='翻页';
        }
        markLabel();
      }
      function markLabel(){labels.mark=saved===-1?'夹书签':saved===spread?'取书签':'回书签'}
      runs.push(t=>{
        const u=ease((t-turnTime)/1.097);
        if(turning&&u===1){
          turning=false;page[1].map=spreads[spread][1];
          front.map=page[0].map;back.map=page[1].map;
          for(const tex of retired)tex.dispose();retired=[];
        }
        leafTurn.visible=turning;leafTurn.rotation.y=u*pi;
        leafTurn.rotation.z=.036*sin(u*pi);leafTurn.scale.x=1-.127*sin(u*pi);leafTurn.position.z=hinge+.035+.159*sin(pi*u);
        const openingK=ease((t-opening)/1.066);
        cover.rotation.y=mix(coverAngle,open?0:pi,openingK);cover.position.z=hinge+.067*sin(cover.rotation.y)+.057*cover.rotation.y/pi;
        const drop=ease((t-markTime)/.627);
        ribbon.visible=saved>=0&&!turning;ribbon.position.y=(saved===spread?.694:.816)+.218*(1-drop);
        ribbon.position.z=(open?.155:.309)+.59*(1-drop);ribbon.rotation.z=-.273*(1-drop);
        ribbon.scale.y=saved===spread?1:.27;
        const lift=ease((t-setAt)/.42);
        shelfBooks.forEach((b,k)=>{
          b.position.z=mix(b.userData.from??.30,k===volume?.372:.30,lift);
        });
        targets.contents.forEach((m,i)=>m.visible=open&&!turning&&spread*6+i<releases[volume].articles.length);
      });
      Object.assign(targets,{lamp:[shutter],crane:[crane],cover:[],turn:[],mark:[ribbon]});
      for(const face of page)face.userData.action='turn';
      coverArt.userData.action='cover';
      Object.assign(spots,{lamp:[-1.523,1.966,.168],crane:[1.535,top+.421,.242],cover:[0,2.031,.286],turn:[-1.039,.994,1.516],mark:[1.044,.994,1.516],volumes:[2.743,2.40,-1.617],contents:[0,2.12,1.0]});
      Object.assign(labels,{lamp:'调暗灯',crane:'放纸鹤',cover:'合书',turn:'翻页',mark:'夹书签',volumes:'选集·一',contents:'全目录'});
      act=(id,t,part)=>{
        if(id==='lamp'){lit=!lit;fromLight=dimmer;lightTime=t;labels.lamp=lit?'调暗灯':'挑亮灯'}
        if(id==='crane')launch=t;
        if(id==='cover'&&!turning){coverAngle=cover.rotation.y;opening=t;open=!open;labels.cover=open?'合书':'开卷';labels.turn=open?'翻页':'展卷'}
        if(id==='turn'){
          if(open)beginTurn((spread+1)%spreads.length,t);else act('cover',t);
        }
        if(id==='mark'&&!turning){
          if(!open)act('cover',t);
          if(saved===-1){saved=spread;markTime=t}
          else if(saved===spread)saved=-1;
          else beginTurn(saved,t);
        }
        if(id==='volumes'&&!turning){
          if(typeof part==='number')selectVolume(part,t);
          else selectVolume((volume+1)%releases.length,t);
        }
        if(id==='contents'){
          if(!open){coverAngle=cover.rotation.y;opening=t;open=true;labels.cover='合书';labels.turn='翻页'}
          const article=releases[volume].articles[spread*6+part];
          window.readSelectedWorks(volume,article?.title,effect);
        }
        markLabel();
      };
      resize=a=>{
        const narrow=sat((1.16-a)/.72);
        frameView(a,max(46,min(71,2*Math.atan(.621/a)*180/pi)),[0,2.398+.566*narrow,4.24+1.523*narrow],[0,1.624+.027*narrow,-.24]);
      };
    }
    function update(t,night=0,hour=12){
      const sunset=sat(1-abs(abs(hour-12)-5.83)/2.3)*(1-night);
      uniforms.clock.value=t;uniforms.moon.value=night;uniforms.dusk.value=sunset;
      hemi.intensity=1.69-.91*night;hemi.color.set(0xfff7ed).lerp(color.set(0x9cc8ee),night);
      hemi.groundColor.set(0xfbd1b0).lerp(color.set(0x716a80),night);
      sun.intensity=3.22-1.98*night;sun.color.set(0xffefc9).lerp(color.set(0xffaf64),sunset).lerp(color.set(0x8cb0ed),night);
      bounce.intensity=.86-.53*night;
      for(const run of runs)run(t,night,hour);
    }
    bake();resize(innerWidth/innerHeight);update(0,0,12);
    return {scene,camera,target,spots,targets,labels,resize,update,act,get book(){return bookInfo()}};
  }
  window.makePierRoom=T=>riverside(T,false);
  window.makeLibraryRoom=(T,effect)=>riverside(T,true,effect);
})();
