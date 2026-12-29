// 松林观星台 · 镇海塔 — two lookouts on the same river.
(() => {
  'use strict';
  window.makeStarRoom = T => lookout(T, false);
  window.makeBeaconRoom = T => lookout(T, true);

  function lookout(T, coast) {
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(40,1,.04,74), V=T.Vector3, target=new V();
    const {sin,cos,abs,sqrt,PI:pi,max,min,exp}=Math, tau=2*pi, sides=[-1,1];
    const clamp=x=>min(1,max(0,x)), ease=x=>.5-.5*cos(pi*clamp(x));
    let seed=coast?7719:7783;
    const rand=()=>(seed=seed*16807%2147483647)/2147483647, pick=a=>a[Math.floor(rand()*a.length)];
    const ink=0x152639, indigo=0x23395f, ocean=0x174850, jade=0x33877c, celadon=0x89c8b2,
      wine=0x672b2a, red=0xba4128, vermilion=0xe15a2e, walnut=0x593126, oak=0x99603c,
      dark=0x361f21, amber=0xd6924e, brass=0xecaf5d, gold=0xffdb88, ivory=0xffebc1, white=0xffffff;
    const spots=coast?{light:[-.81,1.17,.62],bells:[2.63,3.12,-2.33],lantern:[1.66,1.52,.09]}:
      {gaze:[-.59,3.34,-3.38],orbit:[1.64,1.99,-.67],chart:[-.89,.92,.93]};
    const labels=coast?{light:'点亮塔灯',bells:'摇响风铃',lantern:'放飞天灯'}:
      {gaze:'寻北斗',orbit:'转浑仪',chart:'展星图'};

    // All paintings live on local texture canvases. Keep the sky on two plates
    // registered to the same shoreline so a change of hour needs no repaint.
    function paint(w,h,fn,repeat=false){
      const c=document.createElement('canvas');c.width=w;c.height=h;
      fn(c.getContext('2d'),w,h);
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping;
      return map;
    }
    function rect(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
    function dot(g,c,x,y,r,d=r){g.beginPath();g.ellipse(x,y,r,d,0,0,tau);g.fillStyle=c;g.fill()}
    function path(g,c,pts,w){
      g.beginPath();for(const p of pts)g.lineTo(...p);
      if(w){g.lineWidth=w;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}
    }
    function wash(g,y,b,...colors){
      const f=g.createLinearGradient(0,y,0,b);colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));return f;
    }
    function haze(g,c,x,y,r,d=r){
      g.save();g.translate(x,y);g.scale(r,d);
      const f=g.createRadialGradient(0,0,0,0,0,1);f.addColorStop(0,c);f.addColorStop(1,c==='white'?'transparent':c.slice(0,7)+'00');
      rect(g,f,-1,-1,2,2);g.restore();
    }
    function fleck(g,w,h,k){
      for(let j=0;j<k;j++)rect(g,rand()>.5?'#fff4df20':'#15092a1a',rand()*w,rand()*h,1+rand()*2,1.2);
    }
    const grain=paint(512,256,(g,w,h)=>{
      rect(g,'#fff7ea',0,0,w,h);
      for(let i=0;i<310;i++){
        const y=rand()*h;
        path(g,pick(['#71281518','#d98b4418','#42253813','#ffffff55']),Array.from({length:65},(_,j)=>{
          const a=tau*j/64;return [j*8,y+sin(a*3+y/20)*2.6+sin(7*a)*cos(y*.09)+4*cos(a+y*.04)];
        }),.35+1.7*rand());
      }
      fleck(g,w,h,12500);
    },true);
    const soft=paint(128,128,g=>haze(g,'white',64,64,64));
    const matte=(map=null,props={})=>new T.MeshStandardMaterial({map,roughness:.83,vertexColors:true,...props});
    const flat=(s=1,props={})=>new T.MeshBasicMaterial({color:new T.Color(s,s,s),vertexColors:true,...props});
    const solid=matte(),wood=matte(grain,{roughness:.62}),metal=matte(null,{metalness:.29,roughness:.31,emissive:0x381b07}),
      lacquer=matte(null,{roughness:.33}),glow=flat(2.2),shine=flat(3.7),
      alpha={transparent:true,depthWrite:false,side:T.DoubleSide}, plus={...alpha,blending:T.AdditiveBlending},
      shade=flat(1,{map:soft,...alpha,opacity:.83}),halo=flat(1,{map:soft,...plus});

    // Store fixed joinery and moving assemblies in separate indexed batches.
    const batches=new Map(),pt=new V(),n=new V(),rgb=new T.Color();
    let frame=new T.Matrix4(),parent=scene;
    function at(x,y,z,yaw,fn,roll=0,pitch=0,scale=1){
      const old=frame,local=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
      frame=frame.clone().multiply(local.setPosition(x,y,z).scale(new V(scale,scale,scale)));fn();frame=old;
    }
    function axis(x,y,z,fn){
      const old=frame,root=parent,base=new T.Group(),obj=new T.Group();
      root.add(base);base.applyMatrix4(old);base.add(obj);obj.position.set(x,y,z);
      frame=new T.Matrix4();parent=obj;fn();frame=old;parent=root;return obj;
    }
    function put(c,g,x=0,y=0,z=0,m=solid,tint){
      const key=parent.id+':'+m.id;
      if(!batches.has(key))batches.set(key,{parent,m,P:[],N:[],U:[],C:[],I:[]});
      const {P,N,U,C,I}=batches.get(key),offset=P.length/3,{position,normal,uv}=g.attributes;
      rgb.set(c);
      for(let j=0;j<position.count;j++){
        pt.fromBufferAttribute(position,j);n.fromBufferAttribute(normal,j);
        const f=tint?tint(pt,n,j):1;
        pt.x+=x;pt.y+=y;pt.z+=z;pt.applyMatrix4(frame);n.transformDirection(frame);
        P.push(pt.x,pt.y,pt.z);N.push(n.x,n.y,n.z);C.push(rgb.r*f,rgb.g*f,rgb.b*f);
        if(m.map)U.push(uv.getX(j),uv.getY(j));
      }
      if(g.index)for(const j of g.index.array)I.push(j+offset);
      else for(let i=0;i<position.count;i++)I.push(offset+i);
    }
    function bake(){
      for(const {parent,m,P,N,U,C,I} of batches.values()){
        const g=new T.BufferGeometry();
        for(const [key,a,k] of [['position',P,3],['normal',N,3],['color',C,3],['uv',U,2]])
          if(a.length)g.setAttribute(key,new T.Float32BufferAttribute(a,k));
        g.setIndex(I);const mesh=new T.Mesh(g,m);
        mesh.receiveShadow=!m.isMeshBasicMaterial;mesh.castShadow=parent===scene&&mesh.receiveShadow&&!m.transparent;
        if(m.blending===T.AdditiveBlending)mesh.renderOrder=2;
        parent.add(mesh);
      }
      batches.clear();
    }
    function block(c,x,y,z,w,h,d,r=0,m=solid){
      const k=r?3:1,g=new T.BoxGeometry(w,h,d,k,k,k);
      if(r||m===wood){
        const {position:p,normal:v,uv}=g.attributes,sizes=[w,h,d].map(a=>a/2),u=sizes.indexOf(max(...sizes)),off=rand();
        r=min(r,min(...sizes)*.98);
        for(let i=0;i<p.count;i++){
          pt.fromBufferAttribute(p,i);
          if(m===wood)uv.setXY(i,pt.getComponent(u)*.52+off,pt.getComponent((u+1)%3)+pt.getComponent((u+2)%3)+off);
          if(!r)continue;
          for(let j=0;j<3;j++)n.setComponent(j,abs(pt.getComponent(j))>sizes[j]*.8?Math.sign(pt.getComponent(j)):0);
          n.normalize();
          for(let j=0;j<3;j++)pt.setComponent(j,Math.sign(pt.getComponent(j))*(sizes[j]-r)+r*n.getComponent(j));
          p.setXYZ(i,pt.x,pt.y,pt.z);v.setXYZ(i,n.x,n.y,n.z);
        }
      }
      put(c,g,x,y,z,m,p=>.95+.16*p.y/h);
    }
    const timber=(c,x,y,z,w,h,d,r=.02)=>block(c,x,y,z,w,h,d,r,wood);
    function ball(c,x,y,z,r,h=r,d=r,m=solid,k=14){put(c,new T.SphereGeometry(1,k,max(5,k*.6|0)).scale(r,h,d),x,y,z,m,p=>.94+.11*p.y/h)}
    function cyl(c,x,y,z,r,h,b=r,m=solid,k=24){put(c,new T.CylinderGeometry(b,r,h,k),x,y,z,m)}
    function turn(c,profile,m=metal,k=40){put(c,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),k),0,0,0,m)}
    function ring(c,x,y,z,r,d,up=true,m=metal,k=36){
      const g=new T.TorusGeometry(r,d,6,k);if(up)g.rotateX(pi/2);put(c,g,x,y,z,m);
    }
    function rod(c,a,b,r,d=r,m=solid,k=8){
      const mid=new V(...a),v=new V(...b).sub(mid);mid.addScaledVector(v,.5);
      const g=new T.CylinderGeometry(d,r,v.length(),k);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.normalize()));
      put(c,g,mid.x,mid.y,mid.z,m);
    }
    const tube=(c,pts,r,m=solid,k=14)=>put(c,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new V(...p))),k,r,6,false),0,0,0,m);
    function poly(c,pts,z,m=solid,d=0){
      const s=new T.Shape(pts.map(p=>new T.Vector2(...p)));
      put(c,d?new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}):new T.ShapeGeometry(s),0,0,z,m);
    }
    function star(x,y,z,r,m=shine,c=gold){
      poly(c,Array.from({length:8},(_,i)=>{const a=i*pi/4,v=i%2?r*.24:r;return [x+v*sin(a)*.81,y+v*cos(a)]}),z,m);
    }
    function card(m,x,y,z,w,h,c=white,up=false){
      const g=new T.PlaneGeometry(w,h);if(up)g.rotateX(-pi/2);put(c,g,x,y,z,m);
    }
    const shadow=(x,y,z,w,d)=>card(shade,x,y,z,w,d,0x1c101c,true);
    const aura=(x,y,z,w,c=0x872f08,m=halo)=>card(m,x,y,z,w,w,c);
    function surface(m,w,h,fn,c=white){
      const g=new T.PlaneGeometry(1,1,w,h),p=g.attributes.position;
      for(let y=0;y<=h;y++)for(let x=0;x<=w;x++)p.setXYZ(y*(w+1)+x,...fn(x/w,y/h));
      g.computeVertexNormals();put(c,g,0,0,0,m);
    }
    function point(x,y,z,c,power,dist){
      const l=new T.PointLight(c,power,dist);l.position.set(x,y,z);scene.add(l);return l;
    }

    const skyY=coast?2.95:2, horizon=coast?751:966, sx=coast?1584:1129, sy=coast?653:637;
    function panorama(dusk){
      return paint(2800,1600,(g,w,h)=>{
        seed=48171;
        const water=coast?(dusk?['#53819d','#255777','#132e51']:['#b4e4d4','#5dbeb7','#1c7483']):
          (dusk?['#698ad1','#23578a','#122c55']:['#df9cb3','#7764a5','#2d3569']);
        const sky=coast?(dusk?['#0b1438','#143e69','#6f8aad']:['#418eac','#89dadd','#fff3c9']):
          (dusk?['#080f2c','#16255e','#24589a','#6597be']:['#191a4f','#383e86','#9568a5','#ffbd84']);
        rect(g,wash(g,280,horizon,...sky),0,0,w,horizon+2);
        if(!coast){
          // Pools of powdered pigment, then star dust along an uneven Milky Way.
          g.globalCompositeOperation='screen';
          for(let i=0;i<2150;i++){
            const x=rand()*w,y=730-.49*(x-1400)+62*sin(x*.006)+(rand()+rand()-1)*183;
            const r=rand()*62+8;
            haze(g,pick(['#a148af16','#9862e319','#4db9d316','#f6b6bc16']),x,y,r,r*.69);
          }
          for(let i=0;i<18000;i++){
            const x=rand()*w,y=730-.49*(x-1400)+62*sin(x*.006)+(rand()+rand()-1)*173;
            dot(g,pick(['#bdceff80','#b1baff62','#ffe5bf6a']),x,y,.15+rand()*.85);
          }
          g.globalCompositeOperation='source-over';
        }
        for(let i=0;i<6200;i++){
          const x=w*rand(),y=rand()*horizon,r=.28+rand()**5*1.56;
          g.globalAlpha=clamp((horizon-y)/150)*(.3+rand()*.7);
          const color=pick(['#fff1b4','#fffafa','#adddff']);
          if(!coast||dusk){dot(g,color,x,y,r);if(r>1.6)haze(g,'#c5e5ff88',x,y,10)}
        }
        g.globalAlpha=1;
        const lunar=dusk||!coast;
        haze(g,lunar?'#b6e4ff88':'#ffe49dba',sx,sy,245);haze(g,'#fff1bf99',sx,sy,106);
        dot(g,'#fff8d6',sx,sy,lunar?37:48);
        if(lunar)for(let i=0;i<17;i++)dot(g,'#c59ba322',sx+rand()*45-22,sy+rand()*42-21,rand()*7);
        for(let i=0;i<38;i++){
          const x=w*rand(),y=horizon-34-rand()*(coast?310:157),k=.4+rand();
          g.globalAlpha=.12+.28*rand();const c=dusk?'#b6badb':'#fff9d9';
          for(let j=0;j<18;j++)dot(g,c,x+j*12*k,y-10*sin(j*pi/17),k*(7+rand()*36),k*(3+rand()*19)*sin(j*pi/17)+2);
          dot(g,c,x+96*k,y+2,176*k,3*k);
        }
        g.globalAlpha=1;
        const ridges=coast?(dusk?['#457196','#305777','#1b3f5b']:['#91bdb9','#5e9d9c','#347c83']):
          (dusk?['#415f9b','#273c6d','#162949']:['#966495','#5c4c83','#283662']);
        for(let layer=0;layer<3;layer++){
          const y=horizon-10+layer*6,pts=[];
          for(let x=0;x<=w;x+=2){
            const k=coast?clamp(abs(x-1575)/325):.45+clamp(abs(x-1400)/362)*.62;
            const high=coast?109:162;
            const u=x+layer*235;
            const a=k*(high-layer*47)*(1+.38*sin(u*.024)+.19*sin(u*.052)+.11*cos(u*.115)+.13*sin(u*.013));
            pts.push([x,y-a-7*rand()]);
          }
          path(g,wash(g,y-53,y+13,ridges[layer],water[0]),[[0,horizon+5],...pts,[w,horizon+5]]);
          for(let i=0;i<1600;i++){
            const [x,top]=pick(pts);const len=rand()*(y-top),d=rand()*14;
            path(g,i%2?'#16183c12':'#fff9d816',[[x,top],[x-d,top+len],[x+d,top+len*.72]]);
          }
          for(let i=0;i<43;i++)haze(g,'#ffeccd38',rand()*w,y-32*rand(),45+rand()*103,rand()*10+3);
        }
        rect(g,wash(g,horizon,1200,...water),0,horizon,w,h-horizon);
        for(let i=0;i<7200;i++){
          const x=rand()*w,u=rand(),y=horizon+u*560;
          dot(g,pick(['#fff4dd45','#0f264321','#fff8bf33']),x,y,(1+rand()*24)*(.43+u),.45+1.5*u);
        }
        for(let i=0;i<550;i++){
          const u=rand(),x=sx+(rand()+rand()-1)*(53+u*184),y=horizon+u*527;
          dot(g,pick(['#fff2b077','#fffbe4b9','#fffeec5e']),x,y,2+rand()*18,rand()*1.8+.61);
        }
        function shore(x,y,s){
          g.save();g.translate(x,y);g.scale(s,s);
          const land=coast&&!dusk?'#316d64':'#142945',light=coast&&!dusk?'#83a950':'#375478';
          dot(g,'#ffe5ae77',0,2,222,6);dot(g,land,0,-3,209,9);
          path(g,land,[[-204,0],[-145,-29],[-114,-26],[-56,-65],[20,-88],[64,-54],[88,-50],[157,-10],[211,1]]);
          for(let i=0;i<106;i++){
            const x=rand()*314-148;dot(g,rand()<.5?land:light,x,-68+abs(x)*.38-rand()*11,9+rand()*17,rand()*17+5);
          }
          for(let i=0;i<11;i++){
            const x=(i-5)*25,y=-28-rand()*16;
            rect(g,'#e4cead',x,y,21,19);path(g,inkColor,[[x-5,y+1],[x+3,y-9],[x+18,y-9],[x+25,y+1]]);
            rect(g,dusk?'#ffd067':inkColor,x+6,y+5,7,9);
          }
          for(let i=0;i<5;i++){
            const k=30-3*i,y=-85-i*22;
            rect(g,'#ad5036',-k*.64,y,k*1.28,23);
            for(const j of [-1,0,1])rect(g,dusk?'#ffda87':'#f7e4be',j*k*.4-2.6,y+5,5,9);
            path(g,inkColor,[[-k*1.36,y-7],[-k*.92,y-4],[-k*.33,y-15],[k*.33,y-15],[k*.92,y-4],[k*1.36,y-7],[k,y+2],[-k,y+2]]);
          }
          path(g,inkColor,[[-4,-184],[0,-212],[4,-184]]);dot(g,'#ffd684',0,-208,3);
          for(let i=0;i<137;i++)dot(g,'#142e4b34',rand()*345-172,rand()*64,rand()*14+2,1.4);
          g.restore();
        }
        const inkColor='#1e3548';shore(coast?2187:1315,horizon+56,coast?.73:.56);
        if(coast)for(let j=0;j<13;j++){
          const x=1390+rand()*439,y=525+rand()*152,s=4+rand()*9;
          path(g,dusk?'#b8d2de':'#38576a',[[x-s,y-2],[x-s*.5,y-3],[x,y+2],[x+s*.53,y-5],[x+s,y-6]],1.7);
        }
        fleck(g,w,h,85000);
      });
    }
    scene.background=new T.Color(coast?0x94c9ce:0x0b1231);
    const afternoon=flat(1.24,{map:panorama(false)}),nightSky=flat(1.12,{map:panorama(true),transparent:true,depthWrite:false});
    card(afternoon,0,skyY,-22.1,56.2,32.11);card(nightSky,0,skyY,-22,56,32);
    seed=coast?32486:18471;

    // The central bay is wider than its two chamfered neighbours. The dovetail
    // brackets meet the next beam at the same column, even from oblique views.
    const trim=coast?ocean:walnut,post=coast?red:wine,edge=coast?celadon:amber;
    block(dark,0,-.14,1,13,.24,10);
    for(let i=0;i<20;i++)for(let j=-2;j<=2;j++){
      const x=3.22*j+(i%3-1)*1.074,z=-3.57+i*.48;
      timber(pick(coast?[0xb67447,0xa95c38,0xb56a40,0xc07a4c]:[oak,0x955638,0x844736,0xab6842]),x,-.055,z,3.211,.109,.473,.011);
      for(const s of sides)cyl(walnut,x-1.49,.001,z+s*.135,.016,.004,.016,solid,6);
    }
    const height=coast?4.72:4.88;
    timber(dark,0,5.65,0,14,.18,11);
    for(let i=-11;i<=11;i++){
      timber(i%4?oak:trim,i*.57,5.45,0,.142,.25,10,.013);
      if(!(i%4))block(brass,i*.57,5.321,0,.062,.016,10,0,metal);
    }
    for(const z of [-3.49,-.48,2.57,5.61]){
      timber(trim,0,5.18,z,13.4,.34,.39);timber(post,0,5.02,z,13.4,.12,.41);
      block(amber,0,4.95,z,13.4,.04,.42,0,metal);
    }
    function bay(x,z,w,yaw){
      at(x,0,z,yaw,()=>{
        const rail=coast?.77:.95;
        for(const [y,h,d,c] of [[.104,.211,.25,trim],[.255,.066,.22,edge],[rail-.12,.123,.19,post],[rail,.122,.27,trim],
          [height+.2,.51,.341,trim],[height-.067,.085,.352,post]])timber(c,0,y,0,w+.07,h,d);
        for(const y of [rail+.068,height+.032,height+.367])block(brass,0,y,0,w,.025,.282,0,metal);
        const count=Math.round(w/(coast?.87:.69)),step=w/count;
        for(let i=0;i<count;i++){
          const u=-w/2+(i+.5)*step;
          block(trim,u-step*.5,rail/2,0,.071,rail,.082);
          if(coast){
            ring(brass,u,.454,0,.159,.019,false,metal,16);
            for(const s of sides)rod(ocean,[u+s*.151,.457,0],[u+s*step/2,.457,0],.032);
          }else for(const s of sides){
            rod(trim,[u,.79,0],[u+s*.246,.533,0],.038);rod(trim,[u,.276,0],[u+s*.246,.533,0],.038);
            block(amber,u+s*.293,.529,0,.026,.525,.061);
          }
          for(const s of sides){
            const b=u+s*step*.225;
            block(coast?jade:ocean,b,height+.197,.174,step*.428,.284,.023);
            at(b,height+.197,.196,0,()=>{
              block(brass,0,0,0,.15,.15,.017,0,metal);block(post,0,0,.012,.114,.114,.02);
              block(gold,0,0,.029,.052,.052,.017,0,metal);
            },pi/4);
          }
        }
        for(const s of sides)at(s*w/2,height-.11,.03,0,()=>{
          const pts=[[0,0],[1.25,0],[1.22,-.11],[1.01,-.12],[.97,-.21],[.75,-.22],[.64,-.36],[.48,-.36],[.47,-.54],[.305,-.57],[.29,-.85],[0,-.94]];
          poly(trim,pts.map(([x,y])=>[-s*x,y]),0,wood,.164);
          tube(brass,[[-s*.24,-.762,.183],[-s*.37,-.38,.183],[-s*.61,-.203,.183],[-s*1.12,-.063,.183]],.019,metal);
          ring(amber,-s*.449,-.15,.185,.098,.015,false);ball(jade,-s*.449,-.15,.188,.072,.072,.021);
          for(let j=0;j<3;j++)block(j===1?post:trim,0,-.53+j*.153,0,.487+j*.144,.15,.52,.017);
        });
      });
    }
    const span=coast?3.51:3.23;
    bay(0,-3.52,span*2,0);
    for(const s of sides){
      bay((span+1.35)*s,-2.17,2.7*sqrt(2),-s*pi/4);
      bay((span+2.7)*s,2.29,6.22,-s*pi/2);
      for(const [x,z] of [[s*span,-3.52],[s*(span+2.7),-.82],[s*(span+2.7),2.55]])at(x,0,z,0,()=>{
        cyl(post,0,2.45,0,.216,4.9,.195,lacquer,24);
        for(const [y,r,h,c] of [[.18,.359,.36,trim],[.433,.27,.207,trim],[.59,.244,.103,amber],[1.21,.24,.093,trim],
          [3.92,.225,.044,brass],[4.063,.249,.187,trim],[4.263,.282,.203,post],[4.39,.34,.093,trim]]){
          cyl(c,0,y,0,r,h,r,c===brass?metal:solid,12);ring(brass,0,y+h*.5,0,r,.014,true,metal,12);
        }
        for(let j=-2;j<=2;j++)at(0,0,0,j*.59,()=>{
          block(amber,0,2.62,.206,.017,2.45,.012,0,metal);
          ball(gold,0,1.418,.21,.037,.04,.033,metal,8);
        });
        shadow(0,.006,0,1.74,1.37);
      });
    }
    shadow(0,.005,-3.31,16,2.6);
    // Embroidered floor cloth, with a compass rose for the tower keeper.
    const carpet=matte(paint(1024,1024,(g,w,h)=>{
      const blue=coast?'#235562':'#29395a',blue2=coast?'#377b7e':'#37486c',rust='#b54932',gold='#e5b563',white='#ffe4b5';
      const diamond=(x,y,r,c)=>path(g,c,[[x-r,y],[x,y+r],[x+r,y],[x,y-r]]);
      for(const [j,c] of [[0,blue],[9,gold],[17,blue2],[31,white],[38,rust],[106,gold],[114,blue],[128,gold],[133,blue2]])rect(g,c,j,j,w-2*j,h-2*j);
      g.translate(512,512);
      for(let j=0;j<4;j++){
        for(let i=-6;i<=6;i++){
          const x=i*73;diamond(x,-440,36,gold);diamond(x,-440,28,blue);diamond(x,-440,17,white);diamond(x,-440,8,rust);
        }
        g.rotate(pi/2);
      }
      for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
        diamond(x*83,y*83,32,blue);diamond(x*83,y*83,24,blue2);diamond(x*83,y*83,9,gold);
      }
      for(const [r,c] of [[348,gold],[343,blue],[322,white],[313,rust],[305,blue2],[284,gold],[276,blue]])dot(g,c,0,0,r);
      for(let i=0;i<48;i++){
        rect(g,white,-1,-341,2,14);
        if(!(i%3)){
          const len=i%6?162:269;
          path(g,gold,[[0,-len],[35,0],[0,12]]);path(g,white,[[0,-len],[-35,0],[0,12]]);
        }
        g.rotate(tau/48);
      }
      dot(g,rust,0,0,64);dot(g,gold,0,0,54);g.translate(-512,-512);
      for(let i=0;i<w;i+=3){rect(g,'#35234226',i,0,1,h);rect(g,'#f7ddad21',0,i,w,1)}fleck(g,w,h,61000);
    }));
    const carpetX=coast?-1.37:-.52,carpetZ=coast?-.12:.39;
    at(carpetX,0,carpetZ,coast?.03:-.067,()=>{
      const w=coast?4.36:6.53;
      block(indigo,0,.032,0,w,.062,4.37,.019);card(carpet,0,.065,0,w,4.357,white,true);
      for(const s of sides)for(let i=0;i<68;i++){
        const z=i*.063-2.12;rod(i%3?ivory:amber,[s*w/2,.035,z],[s*(w/2+.118+rand()*.054),.014,z+.013],.022,.012,solid,5);
      }
    });
    function table(x,z,y,w,d,a,fn){
      at(x,0,z,a,()=>{
        shadow(0,.069,0,w*1.65,2.4*d);shadow(0,.011,0,w*1.81,2.54*d);
        for(const s of sides)for(const t of sides){
          const u=s*(w/2-.22),v=t*(d/2-.19);
          timber(trim,u,y/2,v,.153,y-.04,.162);block(brass,u,.179,v,.172,.123,.169,.014,metal);
          shadow(u,.073,v,.5,.56);
          rod(trim,[u,y-.41,v],[u-.333*s,y-.159,v],.058);
        }
        timber(trim,0,y-.19,0,w-.167,.217,d-.172);timber(oak,0,y-.072,0,w,.145,d,.043);
        block(brass,0,y-.129,0,w+.007,.016,d+.006,0,metal);
        for(let i=-1;i<=1;i++){
          const u=i*(w-.32)/3;
          timber(post,u,y-.214,d*.5-.081,(w-.43)/3,.134,.031,.011);
          ball(brass,u,y-.203,d*.5-.046,.043,.032,.028,metal);ring(brass,u,y-.243,d*.5-.03,.047,.009,false,metal,12);
        }
        at(0,y,0,0,fn);
      });
    }
    function books(x,y,z,w,count){
      for(let i=0;i<count;i++)at(x,y+i*.105,z,.19*sin(i*2.3+1),()=>{
        const c=pick([indigo,ocean,wine,red,jade]);
        block(ivory,0,.049,0,w-.025,.08,w*.67,.012);
        for(const h of [.011,.094])block(c,0,h,0,w,.02,w*.686,.008);
        block(c,0,.054,w*.329,w,.101,.044,.015);
        for(const s of sides)block(amber,w*.36*s,.054,w*.353,.034,.095,.007);
        block(ivory,w*.3,.109,0,.104,.01,w*.45);
      });
    }
    const paper=flat(1.86,{map:paint(384,256,(g,w,h)=>{
      rect(g,wash(g,0,h,'#c45327','#ffaf49','#ffdf8b','#ffb035','#c65329'),0,0,w,h);
      for(let i=0;i<h;i+=9)rect(g,'#91210f36',0,i,w,2);
      for(let j=0;j<5;j++){
        const x=rand()*w,y=60+rand()*130;path(g,'#6a2d24a6',[[x-94,y+48],[x-21,y],[x+27,y+10],[x+66,y-41]],4);
        for(let i=0;i<6;i++)dot(g,'#ae3420b5',x+27+12*cos(i*tau/6),y+9+12*sin(i*tau/6),8);
      }
      fleck(g,w,h,6200);
    })});
    function lantern(k,hang=true){
      at(0,0,0,0,()=>{
        ball(white,0,0,0,.348,.441,.348,paper,28);
        for(let j=0;j<8;j++)at(0,0,0,j*pi/4,()=>tube(wine,[[0,-.402,.157],[0,-.262,.289],[0,0,.35],[0,.262,.289],[0,.402,.157]],.008,solid,10));
        for(const s of sides){
          cyl(wine,0,s*.399,0,.211,.076,.213);ring(brass,0,s*.425,0,.211,.016);
          cyl(trim,0,s*.458,0,.152,.052,.151);
        }
        if(hang){
          cyl(brass,0,-.583,0,.017,.197);ball(red,0,-.673,0,.084,.104,.084);cyl(red,0,-.895,0,.087,.324,.043);
          ring(brass,0,-.776,0,.058,.014);
        }
        aura(0,0,.359,1.97,0xab4308);
      },0,0,k);
    }
    // INTERIORS
    // Composing the two clock states from absolute time keeps the mechanism
    // settled when the visitor leaves, changes the hour, or returns mid-turn.
    const started=Object.create(null),state=Object.create(null),targets={};
    let lastAngle=.535;
    for(const id in labels){started[id]=-100;state[id]=false}
    const progress=(id,t,d)=>{
      const x=ease((t-started[id])/d);return state[id]?x:1-x;
    };
    function act(id,t){
      if(!Object.hasOwn(state,id))return;
      if(id==='light'&&state.light){
        const angle=1.052+(t-started.light)*.581;
        lastAngle=Math.atan2(sin(angle),cos(angle));
      }
      started[id]=t;state[id]=!state[id];
      if(id==='gaze')labels.gaze=state.gaze?'隐北斗':'寻北斗';
      if(id==='chart')labels.chart=state.chart?'收星图':'展星图';
      if(id==='light')labels.light=state.light?'熄灭塔灯':'点亮塔灯';
    }

    function observatory(){
      // Side pines: tapered trunks, individual branches and layered sprays.
      const needles=flat(.83);
      for(const s of sides)at(5.58*s,0,-5.17,-.09*s,()=>{
        const branches=[[0,-.45,0],[.21*s,1.01,0],[.09*s,2.56,.09],[-.32*s,3.65,0],[-.55*s,5.93,.1]];
        for(let i=1;i<branches.length;i++)rod(ink,branches[i-1],branches[i],.38-i*.064,.316-i*.064,needles);
        for(let i=0;i<10;i++){
          const a=i*2.4,y=1.06+i*.39,l=.74+rand()*.94,tip=[l*cos(a)-.17*s,y+.56,l*sin(a)];
          tube(ink,[[0,y,-.05],[l*.51*cos(a),y+.38,l*.54*sin(a)],tip],.068,needles,7);
          for(let j=0;j<12;j++){
            const x=tip[0]+.87*cos(2.4*j)*rand(),z=tip[2]+.47*sin(j*2.4),h=tip[1]+.35*rand();
            ball(pick([0x0c2335,0x173848,0x153345,0x215065]),x,h,z,.28+rand()*.36,.14+rand()*.17,.42,needles,7);
          }
        }
      });
      const ropes=[];
      for(const [x,z,len,k] of [[-3.76,-1.71,1.35,1.14],[-2.8,-2.94,.96,.79],[3.71,-1.95,1.19,.99],[4.52,-1.12,1.68,.76]]){
        const y=height-.07-len;
        ropes.push(axis(x,height-.07,z,()=>{
          cyl(amber,0,-len/2,0,.016,len);at(0,-len,0,0,()=>lantern(k));
        }));
        point(x,y,z,0xff9139,4.7*k,4.7);
      }
      // A procession of stars appears between the columns. Each link grows
      // from the previous star, ending at the short side of the bowl.
      const stars=[],links=[],sparkles=[],meteors=[];
      const bowl=[[-3.31,5.43],[-2.21,5.29],[-1.22,4.77],[-.16,3.97],[1.64,4.13],[1.94,5.42],[.017,5.28]];
      for(let i=0;i<7;i++){
        const [x,y]=bowl[i],[u,v]=bowl[i===6?3:i+1];
        stars.push(axis(x,y,-15.9,()=>{
          star(0,0,0,.255,shine,0xffeea6);ball(white,0,0,0,.068,.068,.038,shine,8);
          aura(0,0,.043,1.76,0xc88630);ring(gold,0,0,0,.17,.01,false,glow,16);
        }));
        const bar=axis(x,y,-16,()=>rod(gold,[0,0,0],[Math.hypot(u-x,v-y),0,0],.017,.012,glow,6));
        bar.rotation.z=Math.atan2(v-y,u-x);links.push(bar);
      }
      for(let j=0;j<4;j++){
        const twinkle=flat(2.1);sparkles.push(twinkle);
        for(let i=0;i<75;i++){
          const x=rand()*32-16,y=3.27+7.5*rand(),r=.026+rand()**2*.084;
          star(x,y,-17,r,twinkle,pick([0xdffcff,0xfff3c7,0xb0deff]));aura(x,y,-16.98,r*6,0x5485ae);
        }
      }
      for(let i=0;i<4;i++)meteors.push(axis(0,0,-16.4,()=>{
        for(let j=0;j<6;j++)rod(0xc3eaff,[.35*j,.169*j,0],[.35*(j+1),.169*(j+1),0],.034-.0055*j,.0285-.0055*j,glow,5);
        star(0,0,0,.147);aura(0,0,.01,1.07,0x74bfff);
      }));

      // Gimballed armillary. The ruler stays aligned to the horizon while
      // a polar axle carries the moving meridian and its two little planets.
      let gimbal,orbit,planet;
      at(1.64,.066,-.67,.12,()=>{
        shadow(0,.007,0,3.94,3.45);shadow(0,-.056,0,4.13,3.83);
        for(const [y,r,h,b,c] of [[.091,1.07,.182,1.05,walnut],[.214,1.02,.084,.94,brass],[.327,.921,.156,.854,ocean],
          [.448,.851,.091,.94,brass],[.519,.977,.079,.975,walnut],[.561,.893,.023,.893,jade]])cyl(c,0,y,0,r,h,b,c===brass?metal:solid,48);
        for(const y of [.065,.157,.303,.423,.56])ring(brass,0,y,0,y<.19?1.056:y<.431?.895:.941,.017);
        for(let i=0;i<24;i++)at(0,.347,0,i*tau/24,()=>{
          ball(i%3?amber:celadon,0,0,.88,.052,.055,.029,metal,8);
          if(i%6===0)ring(gold,0,0,.889,.088,.011,false,metal,14);
        });
        for(let j=0;j<4;j++)at(0,0,0,pi*.19+j*pi/2,()=>{
          tube(brass,[[0,.551,.71],[0,.739,.84],[0,1.113,1.133],[0,1.467,1.235],[0,1.799,1.182]],.066,metal);
          tube(amber,[[0,.55,.63],[0,.799,.617],[0,.93,.608],[0,1.219,.928],[0,1.49,1.113]],.035,metal);
          ring(brass,0,.977,.872,.173,.029,false,metal,16);ball(jade,0,.968,.891,.094,.124,.102,lacquer);
          for(const [y,r] of [[.604,.719],[1.762,1.188]])ball(brass,0,y,r,.111,.118,.113,metal);
        });
        const h=1.914;
        for(const [y,r,d,c] of [[-.125,1.257,.034,brass],[0,1.256,.049,brass],[-.068,1.234,.05,ocean]])ring(c,0,h+y,0,r,d,true,c===brass?metal:lacquer,76);
        for(let j=0;j<96;j++)at(0,h,0,j*tau/96,()=>{
          block(j%4?gold:ivory,0,-.065,1.284,j%4?.011:.028,j%4?.041:.086,.012,0,metal);
          if(j%8===0)ball(celadon,0,0,1.253,.05,.058,.05,lacquer,10);
        });
        at(0,h,0,.04,()=>{
          for(const [r,d,c] of [[1.183,.041,brass],[1.108,.018,gold]])ring(c,0,0,0,r,d,false,metal,84);
          for(let j=0;j<72;j++)at(0,0,0,0,()=>block(brass,0,1.141,0,j%6?.012:.036,j%6?.065:.114,.04,0,metal),tau*j/72);
          rod(brass,[0,-1.265,0],[0,1.346,0],.026,.025,metal);
          for(const s of sides){
            ball(brass,0,1.216*s,0,.101,.112,.101,metal);ball(jade,0,1.353*s,0,.082,.105,.082,lacquer);
          }
          gimbal=axis(0,0,0,()=>{
            ring(brass,0,0,0,1.057,.036,false,metal,72);
            at(0,0,0,pi/2,()=>ring(jade,0,0,0,1.026,.026,false,lacquer,64));
            at(0,0,0,0,()=>{
              ring(gold,0,0,0,.996,.023,true,metal,72);ring(brass,0,.079,0,.992,.014,true,metal,72);
              for(let j=0;j<12;j++)ball(j%2?ivory:vermilion,.997*cos(pi*j/6),.039,.997*sin(pi*j/6),.045,.045,.045,metal,10);
              orbit=axis(0,0,0,()=>{
                rod(brass,[-.987,0,0],[.867,0,0],.019,.019,metal);
                ball(celadon,.84,0,0,.142,.143,.142,lacquer,24);ring(gold,.84,0,0,.201,.017);
                ball(vermilion,-.722,0,0,.101,.101,.101,lacquer,18);
              });
            },.552,.12);
          });
        },-.39);
        planet=axis(0,h,0,()=>{
          ball(0xffb23e,0,0,0,.296,.296,.296,shine,36);
          ring(gold,0,0,0,.325,.012,false,glow,48);
          for(let j=0;j<16;j++)at(0,0,0,0,()=>star(0,.379,0,j%2?.035:.067,glow),j*tau/16);
          aura(0,0,.325,1.88,0xe3600e);
        });
      });
      const fire=point(1.64,1.99,-.67,0xffad42,5.58,4.82);
      // Quilted reading bench and the fringed blanket folded over its lip.
      const yarn=matte(paint(384,512,(g,w,h)=>{
        rect(g,'#337e82',0,0,w,h);
        for(let y=0;y<h;y+=128){
          for(const [k,c,t] of [[1,'#ffe4ae',6],[11,'#e7a249',3],[19,'#234160',46],[68,'#ffdc93',5],[93,'#80bec2',10]])rect(g,c,0,y+k,w,t);
          for(let x=0;x<=w;x+=43){path(g,'#e3aa65',[[x,y+22],[x+20,y+42],[x,y+62],[x-20,y+42]]);dot(g,'#b5492c',x,y+42,9)}
        }
        for(let x=0;x<w;x+=3)rect(g,'#210e2e30',x,0,1,h);fleck(g,w,h,16000);
      }),{side:T.DoubleSide});
      at(-2.49,0,-1.725,.38,()=>{
        shadow(0,.008,0,5.11,2.91);shadow(0,.078,0,5.08,2.98);
        for(const s of sides)for(const t of sides){
          timber(walnut,1.372*s,.531,t*.594,.118,1.042,.117);ball(brass,1.372*s,1.062,t*.594,.08,.096,.08,metal);
        }
        timber(walnut,0,.423,0,3.014,.266,1.44);timber(amber,0,.581,0,3.031,.087,1.46);
        block(0xf8b66c,0,.754,0,2.749,.286,1.336,.135);
        for(const s of sides)timber(walnut,1.371*s,.97,0,.126,.147,1.346);
        timber(walnut,0,1.123,-.588,2.792,.125,.126);
        for(const [x,c,a,k] of [[-1,indigo,.163,.86],[-.31,red,-.153,.87],[.68,ocean,.28,.744]])at(x,1.163,-.127,.119,()=>{
          block(c,0,0,0,k,k,.411,.193);ring(amber,0,0,.211,.204,.009,false);
          for(let i=0;i<8;i++)at(0,0,.213,0,()=>poly(i%2?ivory:amber,[[0,.223],[-.044,.079],[0,.043],[.044,.079]],0),i*pi/4);
          ball(brass,0,0,.212,.049,.049,.027,metal);
        },a,-.33);
        const blanket=(u,v)=>{
          const k=clamp((v-.397)/.273),a=k*pi/2;
          return [-1.25+1.011*u+.103*sin(v*3),.927+.044*cos(7*pi*u+v)-.161*(1-cos(a))-.57*clamp((v-.67)/.33),
            .026+min(v,.397)*1.46+.207*sin(a)+.045*cos(u*7*pi+2*v)*k+.053*v];
        };
        surface(yarn,26,26,blanket);
        for(let i=0;i<31;i++){
          const [x,y,z]=blanket(i/30,1);rod(ivory,[x,y,z],[x+.015,y-.077-.047*rand(),z+.02],.012,.009);
        }
      });
      // The scroll physically unwinds as the bamboo roller climbs its stand.
      const chart=matte(paint(768,440,(g,w,h)=>{
        rect(g,'#f8d697',0,0,w,h);rect(g,'#533229',14,16,w-28,h-32);rect(g,'#fce1ac',19,21,w-38,h-42);
        for(let k=0;k<2;k++){
          g.save();g.translate(208+k*303,222);
          for(const r of [150,146,136,112,82,51]){g.beginPath();g.arc(0,0,r,0,tau);g.lineWidth=r>134?2:1;g.strokeStyle='#a14c33';g.stroke()}
          for(let i=0;i<28;i++){
            path(g,'#9e7354',[[0,-146],[0,-(i%4?132:54)]],1.4);g.rotate(tau/28);
          }
          for(let i=0;i<25;i++){
            const a=rand()*tau,r=rand()*96,x=cos(a)*r,y=sin(a)*r;
            let prev=[x,y];for(let j=0;j<5;j++){
              const v=[x+rand()*44-22,y+rand()*56-28];path(g,'#41485c',[prev,v],1.8);dot(g,'#31354a',...v,3.1);prev=v;
            }
          }
          g.restore();
        }
        g.font='bold 32px KaiTi,SimSun,serif';g.fillStyle='#623322';
        Array.from('北辰星圖').forEach((v,i)=>g.fillText(v,682,78+i*37));rect(g,'#b23929',685,232,27,28);fleck(g,w,h,29000);
      }),{side:T.DoubleSide});
      let stand,scroll,roller;
      table(-1.043,.877,.767,3.45,1.431,-.135,()=>{
        books(-1.146,0,-.31,.743,3);
        at(-1.283,.325,-.269,0,()=>{
          cyl(ocean,0,.057,0,.177,.116,.239);at(0,.471,0,0,()=>lantern(.74,false));
        });
        shadow(.066,.007,.09,2.41,1.45);
        stand=axis(.096,.061,.512,()=>{
          scroll=axis(0,0,0,()=>card(chart,0,.5,0,1.746,1));
          function dowel(){
            rod(walnut,[-1.011,0,0],[1.011,0,0],.062,.062,wood,20);
            rod(ivory,[-.861,0,0],[.861,0,0],.079,.079,solid,24);
            for(const s of sides)rod(brass,[s*.953,0,0],[s*1.029,0,0],.081,.081,metal,16);
          }
          dowel();roller=axis(0,1,0,dowel);
        });
        at(1.342,0,.091,.26,()=>{
          shadow(0,.009,0,.891,.739);cyl(ocean,0,.036,0,.188,.07,.245);
          ball(jade,0,.204,0,.231,.206,.23,lacquer,24);ring(brass,0,.321,0,.188,.015);
          ball(celadon,0,.361,0,.165,.05,.165,lacquer);ball(brass,0,.423,0,.048,.054,.048,metal);
          ring(walnut,0,.346,0,.229,.019,false);rod(jade,[.127,.164,0],[.35,.36,0],.103,.057);
        });
        for(const x of [-1.442,-1.142]){
          cyl(ivory,x,.098,.356,.067,.192,.124,lacquer);ring(brass,x,.193,.356,.122,.009);
          cyl(walnut,x,.197,.356,.108,.009);
        }
      });
      point(-2.314,1.79,.953,0xffaa46,3.76,4.48);
      at(3.302,.013,.244,-.25,()=>{
        shadow(0,.014,0,1.837,1.251);books(0,.04,0,.897,4);
        at(.073,.955,0,0,()=>lantern(1.03,false));
      });
      point(3.233,1.25,.659,0xff983f,4.35,4.44);
      const study=point(-.89,1.984,1.855,0xffd27c,.3,3.5);
      targets.chart=[stand];targets.orbit=[new T.Sphere(new V(...spots.orbit),1.29)];
      return (t,night)=>{
        const gaze=progress('gaze',t,1.3),spin=ease((t-started.orbit)/3.86),
          energy=sin(pi*spin),open=progress('chart',t,1.02);
        gimbal.rotation.y=.69+.128*t+tau*spin;orbit.rotation.y=.47-.29*t-2*tau*spin;
        planet.rotation.z=.31*t+spin*tau;planet.scale.setScalar(1+energy*.37);
        fire.intensity=4.45+energy*9.41+.37*sin(3*t);
        stand.rotation.x=-1.316+.977*open;scroll.scale.y=roller.position.y=.68+.38*open;
        roller.rotation.x=5.82*open;study.intensity=.24+1.3*open;
        ropes.forEach((obj,i)=>{obj.rotation.z=.047*sin(1.32*t+i);obj.rotation.x=.031*cos(t+i)});
        const age=t-started.gaze;
        for(let j=0;j<7;j++){
          const u=state.gaze?ease((age-.192*j)/.29):gaze;
          stars[j].visible=u>.002;stars[j].scale.setScalar(u*(1+.166*sin(t*3.9+j*2)));
          links[j].visible=u>.002;links[j].scale.x=max(.001,state.gaze?ease((age-.19*j-.14)/.26):gaze);
        }
        sparkles.forEach((m,j)=>m.color.setScalar(2.42+1.54*sin(2.58*t+j)));
        meteors.forEach((obj,i)=>{
          const u=((state.gaze?age:t)+i*1.669+9)%9;
          obj.visible=u<1.34&&(state.gaze||i===1);obj.position.set(7.44-i*1.43-8.65*u,8.4-3.92*u,-16.4);
          obj.scale.setScalar(max(.001,sin(pi*u/1.34)));
        });
        return .57+.43*max(gaze,night);
      };
    }

    function gallery(){
      // The regatta is behind the balustrade but in front of the painted shore.
      // Each batten of the two sails follows a slightly different curve.
      const fleet=[],sails=flat(1.16,{side:T.DoubleSide}),wake=flat(1.23,{...alpha,opacity:.68});
      function junk(x,y,z,k,c){
        const obj=axis(x,y,z,()=>at(0,0,0,-.14,()=>{
          poly(0x443441,[[-1.36,.39],[-1.08,.074],[-.8,0],[.85,0],[1.22,.178],[1.46,.448],[.93,.342],[-.87,.28]],0,sails,.309);
          tube(amber,[[-1.33,.375,.32],[-.84,.26,.32],[.82,.301,.32],[1.43,.441,.32]],.032,sails);
          block(ocean,-.66,.41,.103,.68,.27,.36,0,sails);block(amber,-.659,.551,.105,.756,.048,.412,0,sails);
          for(let j=-1;j<=1;j++)block(gold,-.65+j*.18,.42,.293,.103,.139,.021,0,sails);
          for(const [u,h,l,col] of [[.24,2.48,1.06,c],[-.625,1.734,.64,ivory]]){
            rod(walnut,[u,.234,.11],[u,h,.11],.029,.02,sails);
            poly(red,[[u,h],[u-.426,h+.04],[u-.32,h-.039],[u-.419,h-.114],[u,h-.14]],.132,sails);
            const cloth=(a,b)=>[u+l*(a-.27+.168*sin(pi*b)),h-.218-b*(h-.867)-.178*a+.034*sin(pi*a),.168+.17*sin(pi*a)];
            surface(sails,8,7,cloth,col);
            for(let j=0;j<=6;j++)tube(0x774030,[cloth(0,j/6),cloth(.5,j/6),cloth(1,j/6)],.017,sails,6);
            tube(amber,[cloth(0,0),cloth(0,.5),cloth(0,1)],.017,sails);
            rod(walnut,[u,h-.045,.144],[u+.89,.325,.122],.008,.008,sails);
          }
          for(let j=0;j<25;j++){
            const v=rand();ball(j%3?0xfff3d3:0x267077,rand()*2.84-1.57,-v*.298,.3+v,.049+rand()*.43,.013,.017,wake,6);
          }
        },0,0,k));
        fleet.push({obj,x,y});
      }
      junk(1.324,.108,-12.38,.843,vermilion);junk(6.11,1.71,-18.63,.64,ivory);junk(-8.87,.769,-12.19,.786,red);
      junk(10.16,-.893,-11.25,.91,ivory);junk(-1.2,1.37,-17.26,.536,0xe6a143);
      const ripple=flat(1.75,{...plus});
      for(let j=0;j<60;j++){
        const x=2.32+2*(rand()+rand()-1),y=-2.46+rand()*4.79;
        if(j%5===0)star(x,y,-14,.061+rand()*.071,ripple,ivory);
        else card(ripple,x,y,-14,.077+rand()*.284,.009+rand()*.014,ivory);
      }

      // Repoussé brass lantern on a fluted bronze pedestal. The turned glass
      // consists of a barrel, stepped annuli and two opposed bull's-eye lenses.
      const ox=0x23605f,copper=0xc45f32,pale=0x98dbcb;
      const lens=matte(null,{roughness:.14,metalness:.19,side:T.DoubleSide}),
        lamp=flat(),glint=flat(1.6,{...plus}),beam=flat(1,{...plus,map:paint(512,128,(g,w,h)=>{
          rect(g,wash(g,0,h,'#ffd99c00','#ffe6aa68','#fffadbbd','#ffefb766','#ffdf9300'),0,0,w,h);
          for(let i=0;i<48;i++)rect(g,'#fffce313',0,rand()*h,w,1.1);
          g.globalCompositeOperation='destination-in';
          const f=g.createLinearGradient(0,0,w,0);f.addColorStop(0,'white');f.addColorStop(.35,'#ffffff96');f.addColorStop(1,'#ffffff00');rect(g,f,0,0,w,h);
        })}),flare=flat(1,{map:soft,...plus});
      const bx=-1.39,bz=-.41,hy=2.559;
      let tower,lever,ray;
      at(bx,.066,bz,0,()=>{
        shadow(0,.008,0,4.612,4.23);shadow(0,.016,0,3.764,3.411);
        for(const [y,r,h,b,c] of [[.092,1.31,.183,1.28,ocean],[.213,1.283,.073,1.23,brass],[.336,1.203,.19,1.086,ox],
          [.49,1.041,.156,.935,brass],[.626,.942,.131,.929,ocean],[1.03,.848,.796,.706,ox],
          [1.435,.847,.149,.937,copper],[1.57,.992,.149,1.016,ocean],[1.702,1.061,.131,1.047,brass]]){
          cyl(c,0,y,0,r,h,b,c===brass||c===copper?metal:lacquer,48);
          ring(c===brass?gold:amber,0,y+h*.5,0,b,.021,true,metal,64);
        }
        for(let i=0;i<32;i++)at(0,0,0,i*tau/32,()=>{
          rod(i%4?jade:brass,[0,.604,.862],[0,1.398,.717],i%4?.033:.055,.029,metal);
          ball(brass,0,.323,1.163,.039,.039,.039,metal,8);
          if(i%4===0){
            block(ink,0,.162,1.241,.243,.196,.18,.023);
            cyl(brass,0,.267,1.229,.081,.083,.081,metal,6);
          }
          block(i%4?ocean:jade,0,1.568,1.014,.102,.102,.038,.014);
        });
        // Needle dial and detented switch. The red knob travels with the arm.
        at(0,0,0,.305,()=>{
          block(ocean,0,.931,.87,1.073,.847,.387,.118);
          block(brass,0,.945,1.045,.978,.718,.109,.053,metal);
          block(ox,0,.943,1.099,.909,.655,.051,.023);
          for(const s of sides)for(const r of sides)ball(amber,.395*s,.941+r*.263,1.135,.029,.029,.023,metal,8);
          at(-.148,.979,1.146,0,()=>{
            rod(ivory,[0,0,-.03],[0,0,.035],.216,.216,solid,32);ring(brass,0,0,.045,.229,.024,false);
            for(let i=-5;i<=5;i++)at(0,0,.044,0,()=>block(i===-5?red:ink,0,.168,0,.011,.043,.011),i*.286);
            rod(wine,[0,-.047,.048],[.107,.101,.048],.021,.008);ball(brass,0,-.041,.049,.032,.032,.019,metal);
          });
          block(ink,.239,.948,1.135,.164,.478,.065,.032);
          for(const s of sides)block(brass,.239+s*.101,.948,1.155,.031,.493,.058,.015,metal);
          lever=axis(.24,.943,1.171,()=>{
            rod(brass,[0,0,0],[0,0,.348],.036,.052,metal);
            rod(wine,[-.186,0,.362],[.186,0,.362],.086,.086,lacquer,18);
            rod(red,[-.157,0,.362],[.157,0,.362],.088,.088,lacquer,18);
            for(const s of sides)ball(brass,s*.192,0,.362,.031,.084,.085,metal);
          });
        });
        tower=axis(0,hy-.066,0,()=>{
          cyl(0xffda72,0,0,0,.578,1.439,.578,lamp,56);
          for(const s of sides){
            const p=[[.594,0],[.679,.208],[.664,.302]];
            for(let j=0;j<6;j++)p.push([.712-j*.014,.304+j*.067],[.627-j*.009,.369+j*.067]);
            turn(white,p.map(([r,y])=>[r,s*y]),lens,64);
            for(let i=0;i<6;i++)ring(0xffdc7d,0,s*(.347+.069*i),0,.684-i*.013,.008,true,glint,64);
            for(const [y,r,h,c] of [[.743,.842,.099,ox],[.699,.749,.04,brass],[.645,.757,.027,amber]]){
              cyl(c,0,y*s,0,r,h,r,metal,48);ring(gold,0,y*s,0,r,.014,true,metal,64);
            }
          }
          for(let i=0;i<8;i++)at(0,0,0,i*pi/4,()=>{
            if(i%4===0){
              rod(ocean,[0,0,.363],[0,0,.785],.456,.631,metal,48);
              for(const [r,t,z,c] of [[.652,.027,.758,gold],[.61,.056,.805,brass],[.551,.021,.836,ox],[.514,.022,.842,gold]])ring(c,0,0,z,r,t,false,metal,64);
              ball(white,0,0,.828,.514,.514,.098,lens,48);
              for(let j=0;j<7;j++){
                const r=.151+j*.057,z=.83+.105*sqrt(1-(r/.519)**2);
                ring(white,0,0,z,r,.021,false,lens,64);ring(0xfff1b2,0,0,z+.021,r,.007,false,glint,64);
              }
              ball(0xffedac,0,0,.91,.172,.172,.076,lamp,32);
              aura(0,0,1.001,2.712,0xffbd3b,flare);
              for(let j=0;j<16;j++){
                const a=tau*j/16;ball(amber,.612*sin(a),.612*cos(a),.853,.029,.029,.024,metal,8);
              }
            }else{
              cyl(ox,0,0,.756,.04,1.458,.04,metal,12);
              for(const s of sides){
                cyl(brass,0,.578*s,.756,.068,.134,.068,metal,12);
                ball(brass,0,.715*s,.765,.073,.065,.079,metal);
              }
            }
          });
          // A broad feathered ribbon and its perpendicular twin share the lens
          // axis. Foreshortening narrows each shaft as it passes the viewer.
          ray=axis(0,0,0,()=>{
            for(const s of sides)for(const a of [0,pi/2])at(0,0,0,s>0?0:pi,()=>{
              surface(beam,1,1,(u,v)=>[0,(.5-v)*(.83+3.87*u),.967+u*19]);
            },a);
          });
        });
        turn(copper,[[0,3.266],[.944,3.266],[1.036,3.36],[.921,3.421],[.818,3.448],[.66,3.543],[.467,3.692],[.306,3.765],[.267,3.812],[0,3.812]],metal,64);
        for(const [y,r,d,c] of [[3.293,1.02,.034,brass],[3.37,1.029,.032,ocean],[3.435,.875,.037,brass],[3.746,.356,.051,brass],[3.861,.287,.036,brass]])ring(c,0,y,0,r,d,true,metal,64);
        for(let i=0;i<16;i++)at(0,0,0,i*tau/16,()=>{
          tube(brass,[[0,3.424,.922],[0,3.562,.667],[0,3.759,.356]],.022,metal,9);
          ball(amber,0,3.33,1.018,.037,.037,.037,metal,10);
        });
        cyl(ocean,0,4.42,0,.282,1.325,.223,metal,32);
        for(const y of [3.96,4.085,4.638,4.74])cyl(brass,0,y,0,.306,.047,.306,metal,32);
      });
      const fire=point(bx,hy,bz,0xffbd49,0,7.29),bounce=point(0,2,0,0xffc55a,0,5.29);
      const chimes=[],notes=[];
      // Small slips of cinnabar-dyed silk swing independently of each bell.
      const slip=matte(paint(96,288,(g,w,h)=>{
        rect(g,'#b7311f',0,0,w,h);rect(g,'#ffcf73',5,5,w-10,h-10);rect(g,'#b63720',8,8,w-16,h-16);
        g.font='bold 48px KaiTi,SimSun,serif';g.fillStyle='#ffe8a5';Array.from('一帆風順').forEach((v,i)=>g.fillText(v,23,72+i*54));
        fleck(g,w,h,2000);
      }),{side:T.DoubleSide});
      at(2.677,4.821,-2.357,-.33,()=>{
        for(const s of sides)rod(amber,[0,0,0],[s*.592,-.424,0],.017);
        tube(ocean,[[-.799,-.302,0],[-.581,-.409,0],[0,-.434,0],[.581,-.409,0],[.799,-.302,0]],.055);
        for(const s of sides)ball(brass,s*.803,-.298,0,.078,.067,.082,metal);
        for(let i=-1;i<=1;i++){
          const h=i?-.663:-1.051;
          chimes.push(axis(.486*i,-.439,0,()=>{
            rod(brass,[0,0,0],[0,h,0],.014,.014,metal);
            ball(red,0,h*.54,0,.053,.072,.052,lacquer);ring(brass,0,h+.198,0,.083,.019,false);
            at(0,h,0,0,()=>{
              turn(i?jade:ox,[[.203,-.148],[.168,-.114],[.148,-.022],[.145,.058],[.095,.141],[0,.178]],metal,28);
              ring(brass,0,-.146,0,.204,.028);ring(amber,0,.073,0,.147,.016);
              for(let j=0;j<8;j++)ball(gold,.159*sin(pi*j/4),-.056,.159*cos(pi*j/4),.019,.027,.019,metal,8);
              ball(brass,0,-.184,0,.072,.09,.071,metal);
            });
            notes.push(axis(0,h-.186,0,()=>{
              cyl(amber,0,-.087,0,.013,.179);card(slip,0,-.451,0,.181,.558);
              block(gold,0,-.734,0,.191,.019,.021,0,metal);
            }));
          }));
        }
      });

      // A working chart table: soundings, rolled charts, a hand compass and
      // three silk lanterns which rise one by one through the central bay.
      const soundings=matte(paint(640,448,(g,w,h)=>{
        rect(g,'#f6dfac',0,0,w,h);
        for(let i=0;i<5;i++){
          const x=rand()*w,y=rand()*h,r=50+rand()*75;
          for(let j=3;j>=0;j--){
            const pts=Array.from({length:92},(_,k)=>{
              const a=k*tau/91,b=r*(1+.21*sin(5*a)+.13*cos(9*a))+j*8;return [x+b*cos(a),y+b*sin(a)*.65];
            });
            path(g,j?'#667e72':'#72927b',pts,j?1.27:0);
          }
        }
        for(let i=0;i<=w;i+=46){rect(g,'#52402d56',i,0,1,h);rect(g,'#52402d56',0,i,w,1)}
        g.translate(427,163);for(let i=0;i<16;i++){
          path(g,i%2?'#343d46':'#bf4627',[[0,i%2?-61:-103],[-10,0],[4,0]]);g.rotate(pi/8);
        }
        g.translate(-427,-163);fleck(g,w,h,11000);
      }));
      const silk=flat(2.22,{map:paint(256,384,(g,w,h)=>{
        rect(g,wash(g,0,h,'#bc2119','#f54216','#ff8e1e','#ffda66','#ff8b22'),0,0,w,h);
        g.font='bold 82px KaiTi,SimSun,serif';g.fillStyle='#8e3221';g.fillText('平',88,176);g.fillText('安',88,265);
        for(let i=0;i<18;i++)rect(g,'#7d311217',0,i*22,w,1);fleck(g,w,h,3900);
      }),side:T.DoubleSide});
      const rising=[];
      function skyLantern(){
        for(let j=0;j<6;j++)at(0,0,0,j*tau/6,()=>{
          const face=(u,v)=>{const r=.303-.114*v*v+.033*sin(pi*v);return [(u-.5)*1.157*r,.438-.878*v,r]};
          surface(silk,1,11,face);tube(amber,[face(1,0),face(1,.5),face(1,1)],.009,solid,7);
        });
        cyl(red,0,.438,0,.347,.037,.33,solid,6);ring(brass,0,-.447,0,.225,.013,true,metal,6);
        ball(0xffaf25,0,-.381,0,.116,.119,.114,shine);aura(0,-.12,.318,1.492,0x9e3205);
      }
      table(2.126,.162,.968,2.988,1.619,-.204,()=>{
        at(-.475,.011,.035,.053,()=>card(soundings,0,0,0,1.734,1.184,white,true));
        books(.846,0,-.363,.746,2);
        for(let j=0;j<3;j++){
          const x=.677+j*.194;
          rod(ivory,[x,.311,-.817],[x,.311,.167],.098,.098,solid,18);
          rod(wine,[x,.311,-.393],[x,.311,-.288],.101,.101);
          ring(amber,x,.311,.166,.071,.009,false,solid,16);
        }
        at(-1.052,.03,.386,0,()=>{
          shadow(0,0,0,.846,.754);cyl(brass,0,.071,0,.236,.139,.231,metal,36);cyl(ocean,0,.147,0,.21,.027);
          ring(gold,0,.155,0,.218,.023);
          for(const s of sides)rod(s<0?white:red,[0,.175,0],[s*.127,.175,s*.132],.039,.002);
          ball(amber,0,.174,0,.035,.021,.036,metal);
        });
        for(let i=0;i<2;i++)rod(i?red:ink,[.458,.023,.516+i*.083],[1.182,.023,.338+i*.083],.024,.026);
        shadow(-.426,.019,.015,1.431,1.081);
      });
      for(let i=0;i<3;i++)rising.push(axis(1.66,1.431,.094,skyLantern));
      targets.light=[lever,new T.Sphere(new V(bx,hy,bz),1.075)];
      targets.lantern=rising;targets.bells=chimes;
      const wick=point(1.666,1.393,.13,0xff7624,2.41,2.9);
      // A coil of hemp and a striped life ring lashed to the far railing.
      at(-3.78,.015,-1.183,.476,()=>{
        shadow(0,.002,0,2.816,1.475);
        for(let j=0;j<8;j++)ring(j%2?0xc09256:0xe2b776,.03*cos(j*2),.048+.074*j,.033*sin(j),.51+.046*cos(j),.048,true,solid,38);
        tube(0xc69a5d,[[0,.573,.51],[.54,.361,.459],[.773,.056,.472],[.45,.038,1.12],[.56,.038,1.63]],.047,solid,24);
        at(0,1.151,-.226,0,()=>{
          ring(vermilion,0,0,0,.663,.163,false,lacquer,64);
          for(let j=0;j<4;j++)put(ivory,new T.TorusGeometry(.663,.167,14,8,.416).rotateZ(pi*j/2+.521));
          ring(amber,0,0,0,.865,.027,false,solid,52);
          for(let j=0;j<4;j++)at(0,0,0,0,()=>rod(walnut,[0,.731,.104],[0,.873,.018],.039),pi*j/2);
        },0,-.147);
      });
      at(3.844,.017,-.732,-.231,()=>{
        shadow(0,.003,0,2.072,1.87);
        cyl(oak,0,.574,0,.551,1.134,.54,wood,16);
        for(const y of [.098,.894,1.11])cyl(ocean,0,y,0,.569,.088,.569,metal,16);
        for(let j=0;j<16;j++)at(0,0,0,j*pi/8,()=>block(amber,0,.589,.531,.023,1.093,.017));
        for(let j=-1;j<=1;j++)at(j*.23,1.39,.213*cos(j*3),0,()=>{
          cyl(ivory,0,0,0,.121,.947,.121);ring(amber,0,.475,0,.097,.013);cyl(red,0,.172,0,.129,.089,.129);
        },-j*.236);
      });
      return (t,n)=>{
        const on=progress('light',t,.717),age=t-started.light,wind=t-started.bells,launch=t-started.lantern;
        const angle=.535+on*(state.light ? .517+age*.581 : lastAngle-.535);
        tower.rotation.y=angle;lever.rotation.x=-.696+on*1.45;
        fire.intensity=on*9.51;bounce.intensity=on*7.55;bounce.position.set(bx+sin(angle)*2.14,2.31,bz+cos(angle)*2.14);
        lens.color.copy(tint(0x68c6c4,0xffe29a,on));lens.emissive.copy(tint(0x154b57,0xffbb36,on)).multiplyScalar(.93+on*1.26);
        lamp.color.setScalar(.847+on*3.126);glint.opacity=.064+.751*on;flare.opacity=.08+.773*on;
        ray.visible=on>.001;beam.opacity=on*(.594+.388*n)*(.431+.57*abs(sin(angle)));
        chimes.forEach((obj,i)=>{
          const f=sin(1.41*t+i)*.074+exp(-.682*wind)*sin(6.813*wind-.254*i)*.818;
          obj.rotation.z=f;notes[i].rotation.z=.183*cos(t*1.384+i)+f*1.123;notes[i].rotation.y=.466*sin(t*2.13+i);
        });
        fleet.forEach(({obj,x,y},i)=>{
          obj.position.x=x+(i%2?-1.31:1.42)*sin(.116*t+i);obj.position.y=y+.047*sin(1.09*t+i*2);obj.rotation.z=.026*cos(1.46*t+i);
        });
        sails.color.copy(tint(white,0x9bc9ee,n)).multiplyScalar(1.09-.331*n);ripple.opacity=(.57+.25*sin(2.49*t))*(1-.27*n);
        rising.forEach((obj,i)=>{
          const age=launch-i*.637,u=clamp(age/5.5),fly=age>=0&&age<5.5;
          obj.visible=i===0||fly;
          const v=fly?u:0;
          obj.position.set(1.66-(2.68-i*.44)*v+.18*sin(v*6),1.431+5.77*v,.094-10.82*v);
          obj.rotation.z=.122*sin(v*11);obj.rotation.y=-.229+v*3.1;
          obj.scale.setScalar(fly?(i?ease(age/.48):1)*(1-ease((v-.831)/.169)):ease((age-5.5)/.55));
        });
        wick.position.copy(rising[0].position);wick.intensity=2.481+.236*sin(6.12*t);
        return n;
      };
    }
    const animate=coast?gallery():observatory();
    bake();
    const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight(),fill=new T.DirectionalLight(0xffedd9,1.08);
    fill.position.set(-2,4,5);sun.position.set(coast?4.91:-3.8,5.3,-6.12);sun.target.position.set(0,0,.5);
    scene.add(hemi,sun,sun.target,fill);
    sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
    sun.shadow.normalBias=.013;sun.shadow.bias=-.00021;
    Object.assign(sun.shadow.camera,{left:-6,right:6,top:5,bottom:-5,near:.2,far:19});sun.shadow.camera.updateProjectionMatrix();
    function resize(aspect){
      camera.aspect=aspect;
      const wide=clamp((aspect-.58)/.94),back=max(0,.66/aspect-1)*6.4;
      camera.fov=max(40,min(64,2*Math.atan(.545/aspect)*180/pi));
      camera.position.set((coast?-.58:.48)*wide,3.02+.081*wide+back*.115,7.04+back);
      target.set(0,2.012,-.58);camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    }
    const tint=(a,b,k)=>new T.Color(a).lerp(new T.Color(b),k);
    function update(t,night,hour){
      const dusk=clamp(1-abs(abs(hour-12)-5.86)/2.45),n=animate(t,night,hour);
      nightSky.opacity=n;
      afternoon.color.copy(tint(white,0xffb381,dusk)).multiplyScalar(1.24);
      hemi.color.copy(tint(0xfff8ec,0x91b8ff,n));hemi.groundColor.copy(tint(0xffce9e,0xac756e,n));
      hemi.intensity=1.58-.77*n;fill.intensity=.83-.44*n;
      sun.intensity=3.36-1.61*n;sun.color.copy(tint(0xfff4d0,0xffb569,dusk)).lerp(new T.Color(0x89caff),n);
    }
    resize(innerWidth/innerHeight);update(0,0,12);
    return {scene,camera,target,spots,targets,labels,resize,update,act,get lit(){return !!state.light}};
  }
})();
