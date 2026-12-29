// 云水画室 · The same river, from the window and from the brush.
window.makeInkRoom = function (T, onSeal) {
  'use strict';
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.035,45),V=T.Vector3,target=new V();
  const {sin,cos,abs,sqrt,min,max,PI:pi}=Math,tau=pi*2,sides=[-1,1];
  const sat=x=>min(1,max(0,x)),ease=x=>sat(x)**2*(3-2*sat(x));
  let seed=20597;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647,pick=a=>a[Math.floor(rand()*a.length)];
  const tea=0x553027,oak=0x925136,ebony=0x2f2125,pine=0x15403e,jade=0x347771,celadon=0x9dd5c0,
    gold=0xefba68,bone=0xffefca,red=0xc54326,ink=0x172332,amber=0xf4a648;
  scene.background=new T.Color(0x322129);
  function canvas(w,h,fn){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    if(fn)fn(c.getContext('2d'),w,h);return c;
  }
  function texture(c,repeat=false){
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;
  }
  function fill(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function oval(g,c,x,y,r,b=r,a=0){g.beginPath();g.ellipse(x,y,r,b,a,0,tau);g.fillStyle=c;g.fill()}
  function path(g,c,pts,w=0){
    g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);
    if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke()}else{g.fillStyle=c;g.fill()}
  }
  function fade(g,y,b,...colors){
    const f=g.createLinearGradient(0,y,0,b);colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));return f;
  }
  function haze(g,x,y,w,h,c){
    g.save();g.translate(x,y);g.scale(w,h);const f=g.createRadialGradient(0,0,0,0,0,1);
    f.addColorStop(0,c);f.addColorStop(1,c.slice(0,7)+'00');fill(g,f,-1,-1,2,2);g.restore();
  }
  function fibers(g,w,h,n){
    for(let i=0;i<n;i++)fill(g,i%2?'#54281414':'#ffffff44',w*rand(),h*rand(),.5+rand()**3*6,.6+rand());
  }
  const grain=texture(canvas(512,256,(g,w,h)=>{
    fill(g,'#ffefe0',0,0,w,h);
    for(let i=0;i<290;i++){
      const y=h*rand(),pts=[];
      for(let j=0;j<=64;j++){const a=j*pi/32;pts.push([8*j,y+3*sin(a+y*.12)+1.2*cos(4*a)+2*sin(2*a-y*.05)])}
      path(g,pick(['#73231121','#63211916','#fffaed6a']),pts,.4+rand()*1.8);
    }fibers(g,w,h,12000);
  }),true);
  const damask=texture(canvas(256,256,(g,w,h)=>{
    fill(g,'#fff4da',0,0,w,h);
    for(let j=-1;j<=4;j++)for(let i=-1;i<=4;i++){
      const x=i*64+(j%2)*32,y=j*64;
      for(let k=0;k<8;k++)oval(g,'#9353254a',x+14*cos(k*pi/4),y+14*sin(k*pi/4),11,4.5,k*pi/4);
      oval(g,'#9c603372',x,y,6);
    }
    for(let j=0;j<h;j+=3)fill(g,'#6748371f',0,j,w,1);fibers(g,w,h,4400);
  }),true);
  const soft=texture(canvas(128,128,g=>haze(g,64,64,64,64,'#ffffffff')));
  const matte=(map=null,opts={})=>new T.MeshStandardMaterial({map,vertexColors:true,roughness:.8,...opts});
  const lit=(k=1,map=null,opts={})=>new T.MeshBasicMaterial({map,color:new T.Color(k,k,k),vertexColors:true,...opts});
  const solid=matte(),wood=matte(grain,{roughness:.54}),silk=matte(damask),china=matte(null,{roughness:.19}),
    brass=matte(null,{roughness:.34,metalness:.31,emissive:0x371807}),light=lit(2.4),lattice=lit(1,damask),
    shade=lit(1,soft,{transparent:true,depthWrite:false,opacity:.8}),
    aura=lit(1,soft,{transparent:true,depthWrite:false,blending:T.AdditiveBlending});

  // Merge the joinery, inlays and porcelain by material in each moving frame.
  const batches=new Map(),p=new V(),n=new V(),rgb=new T.Color();
  let frame=new T.Matrix4(),root=scene;
  function at(x,y,z,fn,yaw=0,roll=0,pitch=0,k=1){
    const prev=frame,m=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    frame=prev.clone().multiply(m.scale(new V(k,k,k)).setPosition(x,y,z));fn();frame=prev;
  }
  function moving(x,y,z,fn){
    const prev=frame,up=root,anchor=new T.Group(),obj=new T.Group();up.add(anchor);anchor.applyMatrix4(prev);
    anchor.add(obj);obj.position.set(x,y,z);root=obj;frame=new T.Matrix4();fn();root=up;frame=prev;return obj;
  }
  function put(c,g,x=0,y=0,z=0,m=solid,tint){
    const key=root.id+':'+m.id;
    if(!batches.has(key))batches.set(key,{root,m,P:[],N:[],C:[],U:[],I:[]});
    const {P,N,C,U,I}=batches.get(key),{position,normal,uv}=g.attributes,base=P.length/3;rgb.set(c);
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);const k=tint?tint(p,n,i):1;
      p.x+=x;p.y+=y;p.z+=z;p.applyMatrix4(frame);n.transformDirection(frame);
      P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);C.push(k*rgb.r,k*rgb.g,k*rgb.b);
      if(m.map)U.push(uv.getX(i),uv.getY(i));
    }
    if(g.index)for(const i of g.index.array)I.push(i+base);else for(let i=0;i<position.count;i++)I.push(i+base);
  }
  function bake(){
    for(const {root,m,P,N,C,U,I} of batches.values()){
      const g=new T.BufferGeometry();g.setIndex(I);
      for(const [name,a,k] of [['position',P,3],['normal',N,3],['color',C,3],['uv',U,2]])if(a.length)g.setAttribute(name,new T.Float32BufferAttribute(a,k));
      const o=new T.Mesh(g,m);root.add(o);o.receiveShadow=!m.isMeshBasicMaterial;
      o.castShadow=o.receiveShadow&&root===scene&&m!==brass;
    }batches.clear();
  }
  function box(c,x,y,z,w,h,d,r=0,m=wood){
    const seg=r?3:1,g=new T.BoxGeometry(w,h,d,seg,seg,seg),{position,normal,uv}=g.attributes;
    const k=new V(w/2,h/2,d/2),ax=['x','y','z'].sort((a,b)=>k[b]-k[a]),[u,v,s]=ax,f=rand();r=min(r,k[s]*.97);
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);
      if(m.map){const a=m===wood?.43:1.72;uv.setXY(i,f+a*(p[u]+abs(n[u])*p[v]),f+a*(m===wood?2:1)*(p[v]+p[s]))}
      if(!r)continue;
      for(const j of ax)n[j]=Math.sign(p[j])*max(0,abs(p[j]/k[j])*3-1);
      n.normalize();normal.setXYZ(i,n.x,n.y,n.z);
      for(const j of ax)p[j]=Math.sign(p[j])*(k[j]-r)+r*n[j];position.setXYZ(i,p.x,p.y,p.z);
    }put(c,g,x,y,z,m,a=>.93+.16*a.y/h);
  }
  function ball(c,x,y,z,a,b=a,d=a,m=solid,q=12){put(c,new T.SphereGeometry(1,q,max(5,q*.62|0)).scale(a,b,d),x,y,z,m,p=>.86+.16*p.y/b)}
  function cyl(c,x,y,z,r,h,t=r,m=solid,q=24){put(c,new T.CylinderGeometry(t,r,h,q),x,y,z,m)}
  function ring(c,x,y,z,r,w,up=true,m=brass,q=32){const g=new T.TorusGeometry(r,w,6,q);if(up)g.rotateX(pi/2);put(c,g,x,y,z,m)}
  function rod(c,a,b,r,t=r,m=solid,q=8){
    const v=new V(...a),d=new V(...b).sub(v),g=new T.CylinderGeometry(t,r,d.length(),q);v.addScaledVector(d,.5);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize()));put(c,g,v.x,v.y,v.z,m);
  }
  function line(c,pts,r,m=solid,q=12){put(c,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new V(...a))),q,r,6),0,0,0,m)}
  function vessel(c,profile,m=china){put(c,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),36),0,0,0,m,p=>.74+.27*sat(p.y*5))}
  function card(m,x,y,z,w,h,c=0xffffff,up=false){const g=new T.PlaneGeometry(w,h);if(up)g.rotateX(-pi/2);put(c,g,x,y,z,m)}
  const shadow=(x,y,z,w,d)=>card(shade,x,y+.003,z,w,d,0x1f101c,true);

  // Brushwork in paper coordinates. Broken contours, dry facets and moss dots
  // share the same crest. The foot of each cliff fades into unpainted silk.
  function ridge(g,left,right,base,top,color,phase,trees=0){
    const points=[],w=right-left;
    for(let j=0;j<=w;j++){
      const x=left+j,a=x+phase,y=top(j/w)+4*sin(a*.15)+2.3*sin(a*.31)+1.8*cos(a*.77)-5*rand();
      points.push([x,min(base,y)]);
    }
    g.save();const cap=min(...points.map(p=>p[1]));
    path(g,fade(g,cap,base,color,color+'eb',color+'99',color+'00'),[[left,base],...points,[right,base]]);g.clip();
    for(let i=0;i<w*1.34;i++){
      const j=rand()*(w-2)|0,[x,y]=points[j],a=points[j+2][1]>y,b=(base-y)*(.08+.63*rand()),d=3+rand()*18;
      const lean=sin(x*.047)*23+cos(x*.022)*17;
      path(g,a?'#0b29320f':'#fff8d511',[[x,y],[x+d,y+b*.19],[x+lean*.46,y+b*.43],[x+lean+rand()*d-7,y+b]]);
      if(i%5===0)path(g,color+'35',[[x,y],[x+6,y+b*.25],[x+lean*.58,y+b*.53]],.6+rand());
    }g.restore();
    for(let i=0;i<w*.47;i++){
      const [x,y]=pick(points);if(y>base-15)continue;
      oval(g,color+'bc',x,y+rand()**2*15,1+rand()*4,1+rand()*2);
      if(trees&&rand()<.16)fir(g,x,y+4,trees*(.25+rand()),color);
    }
  }
  function fir(g,x,y,h,c){
    const lean=h*(rand()-.5)*.19;path(g,c,[[x,y],[x+lean,y-h]],max(1,h*.036));
    for(let j=1;j<=13;j++){
      const u=j/16,X=x+lean*(1-u),Y=y-h+h*u,w=h*(.03+u*.23);
      path(g,c,[[X-w*(.5+rand()),Y+w*.4],[X,Y-w*.6],[X+w*(.5+rand()),Y+w*.3],[X,Y+w*.13]]);
    }
  }
  function birds(g,x,y,r,c){
    for(let i=0;i<7;i++){
      const X=x+i*r*2.6,Y=y+r*(abs(i-3)*.77+rand()*2),b=r*(.36+.75*rand());
      path(g,c,[[X-b,Y-b*.42],[X-b*.5,Y-b*.36],[X,Y],[X+b*.43,Y-b*.39],[X+b,Y-b*.53]],max(1,b*.14));
    }
  }
  function tower(g,x,y,s,c,paper,levels){
    g.save();g.translate(x,y);g.scale(s,s);
    for(let i=0;i<levels;i++){
      const w=55-i*6,Y=-38*(i+1);fill(g,c,-w*.54,Y,w*1.08,38);
      for(let j=-1;j<=1;j++)fill(g,paper,j*w*.31-w*.11,Y+6,w*.21,23);
      path(g,c,[[-w,Y-6],[-w*.65,Y-7],[0,Y-35],[w*.65,Y-7],[w,Y-6],[w*.62,Y+4],[-w*.62,Y+4]]);
      path(g,c,[[-w,Y-14],[-w*.86,Y-6],[0,Y],[w*.86,Y-6],[w,Y-14]],3);
      fill(g,c,-w*.72,Y+30,w*1.44,5);
    }
    path(g,c,[[0,-levels*38-23],[0,-levels*38-52]],3);oval(g,c,0,-levels*38-48,4);g.restore();
  }
  function junk(g,x,y,s,c,sail){
    g.save();g.translate(x,y);g.scale(s,s);
    path(g,c,[[-69,-15],[-35,-8],[41,-8],[72,-17],[53,1],[-48,1]]);
    path(g,c,[[6,-6],[6,-119]],3);path(g,sail,[[3,-110],[-31,-91],[-42,-61],[-37,-23],[3,-16]]);
    path(g,sail,[[11,-87],[34,-72],[43,-22],[11,-17]]);
    for(let j=0;j<5;j++)path(g,'#481d224d',[[-35,-29-j*13],[5,-22-j*17],[35,-26-j*11]],1.8);
    for(let i=0;i<50;i++)oval(g,i%2?sail+'4f':c+'47',70*rand()-35,4+rand()*54,rand()*21,1.1);g.restore();
  }
  function poem(g,text,x,y,k,c='#223a39'){
    g.font=`${k}px KaiTi,STKaiti,SimSun,serif`;g.textAlign='center';g.fillStyle=c;
    Array.from(text).forEach((v,i)=>g.fillText(v,x,y+k*i*1.12));
  }

  // Two registered paintings of the river, cross-faded in linear light.
  function river(night){
    seed=5308;
    return texture(canvas(1536,1024,(g,w,h)=>{
      const sky=night?['#091936','#286489','#95c2c6']:['#70b6bc','#c8e5d9','#fff2c4'];
      fill(g,fade(g,30,582,...sky),0,0,w,h);
      for(let i=0;i<440;i++){
        const x=w*rand(),y=512*rand(),r=rand()**5*2+.4;if(night)oval(g,'#ffffdf',x,y,r);
      }
      const sx=663,sy=277;haze(g,sx,sy,334,318,night?'#a0dffff0':'#ffdc81eb');
      oval(g,night?'#f2fffd':'#fffbd0',sx,sy,82);
      for(let i=0;i<140;i++)haze(g,rand()*w,rand()*415+73,76+rand()*179,5+rand()*20,night?'#b4bcdd28':'#fff9e460');
      const colors=night?['#557fa2','#265675','#163957','#10263c']:['#92baba','#58959b','#296771','#164852'];
      for(let j=0;j<3;j++){
        ridge(g,0,w,597+j*28,u=>575-(.26+min(1,abs(u-.43)*4))*(236-42*j+73*sin(24*u+j*9)+43*cos(54*u+j)+18*sin(u*93)),colors[j],j*66,j*6);
        for(let i=0;i<55;i++)haze(g,w*rand(),495+j*32+rand()*78,rand()*188+80,6+rand()*18,night?'#b5d5e944':'#fbfee983');
      }
      fill(g,fade(g,578,h,sky[2],night?'#286384':'#7ec1b9',colors[3]),0,578,w,h-578);
      for(let i=0;i<3100;i++){
        const u=rand(),x=i%3?w*rand():sx+(rand()+rand()-1)*(100+u*200);
        oval(g,i%3?pick(['#22475d25','#fef6d640']):'#fffacaac',x,578+u*443,2+rand()*27,1+u*rand());
      }
      ridge(g,896,1536,635,u=>607-(97+51*sin(u*18)+42*cos(u*31))*u**.44,colors[3],7,25);
      tower(g,1066,522,.9,colors[3],night?'#ffcd68':'#ffe3a7',5);
      for(let i=0;i<63;i++)fir(g,955+rand()*410,592,35+81*rand(),colors[3]);
      oval(g,colors[3],1271,592,315,10);junk(g,766,670,.65,colors[3],'#b84728');
      birds(g,725,295,12,colors[3]);fibers(g,w,h,34000);
    }));
  }
  const dayView=lit(1.52,river(false)),moonView=lit(1.24,river(true),{transparent:true,depthWrite:false});
  card(dayView,0,2.52,-2.99,6.25,4.17);card(moonView,0,2.52,-2.98,6.24,4.16);
  // A four-lobed garden window, edged with concentric lacquer and brass.
  const back=-2.72,cy=2.54;
  function arch(a,k=1){const r=k*(1+.094*cos(4*a)-.018*cos(8*a));return [2.41*r*cos(a),cy+1.638*r*sin(a)]}
  const cut=new T.Shape();cut.moveTo(-3.05,0);cut.lineTo(-3.05,5.3);cut.lineTo(3.05,5.3);cut.lineTo(3.05,0);cut.closePath();
  const hole=new T.Path();for(let i=0;i<=160;i++){const a=arch(i*tau/160);if(i)hole.lineTo(...a);else hole.moveTo(...a)}cut.holes.push(hole);
  put(bone,new T.ShapeGeometry(cut),0,0,back,lattice);
  for(const [k,z,w,c,m] of [[1.027,.044,.112,tea,solid],[1.07,.099,.031,oak,solid],[1.053,.14,.014,gold,brass],[.992,.125,.041,pine,solid],[.976,.153,.011,gold,brass]]){
    line(c,Array.from({length:162},(_,i)=>[...arch(i*tau/160,k),back+z]),w,m,170);
  }
  for(const s of sides){
    for(let j=0;j<14;j++){
      const y=.7+j*.286;let edge=0;
      for(let i=0;i<=500;i++){const [x,Y]=arch((i/500-.5)*pi,1.02);if(abs(Y-y)<.018)edge=max(edge,x)}
      if(edge===0&&abs(y-cy)<1.8)continue;
      box(tea,s*(edge+3)/2,y,back+.036,3-edge,.035,.066);
    }
    for(let j=1;j<=10;j++){
      const x=.281*j;let edge=0;
      for(let i=0;i<=400;i++){const [X,y]=arch(i*pi/800,1.02);if(abs(X-x)<.021)edge=max(edge,y-cy)}
      for(const t of sides)box(tea,s*x,cy+t*(edge+2.12)/2,back+.04,.036,2.12-edge,.07);
    }
    box(tea,s*3,2.62,back+.068,.23,5.24,.34,.028);
    box(gold,s*2.961,2.62,back+.246,.014,4.94,.009,0,brass);
    box(0xb68e62,s*4.75,2.6,back-.085,3.48,5.26,.14,0,silk);
    box(tea,6.4*s,2.6,2,.2,5.3,10);
  }
  for(const y of [.73,4.53,4.94]){
    box(tea,0,y,back+.141,13,.188,.37,.025);box(oak,0,y-.104,back+.149,13,.055,.39,.012);
    box(gold,0,y+.03,back+.33,12.9,.013,.017,0,brass);
  }
  box(ebony,0,.33,back,13,.68,.28);box(tea,0,5.25,2,13,.16,10);
  for(let i=0;i<7;i++)box(ebony,0,5.07,-2.48+i*1.56,13,.22,.23,.018);
  for(let i=0;i<27;i++)box(i%2?oak:0x81432d,0,-.068,-2.6+i*.4,13,.13,.4,.007);
  for(let j=-12;j<=12;j++)at(j*.488,4.746,back+.18,()=>{
    for(const s of sides){box(tea,s*.235,0,0,.04,.363,.091);box(tea,s*.17,0,0,.135,.037,.07)}
    at(0,0,0,()=>{for(const s of sides){box(tea,s*.081,0,0,.025,.187,.07);box(tea,0,s*.081,0,.187,.025,.07)}},0,pi/4);
  });
  for(const s of sides)for(let j=0;j<2;j++){
    const art=matte(texture(canvas(384,896,(g,w,h)=>{
      fill(g,fade(g,0,h,'#ffeac6','#fffae9','#f2d6a4'),0,0,w,h);
      oval(g,j?'#ce542e':'#e69e52',s>0?134:249,264,56);
      for(let i=0;i<4;i++)ridge(g,0,w,617+i*103,u=>411+102*i+80*sin(7*u+i*4+s*2)+29*cos(21*u+i),['#a6bcb0','#739388','#335b55','#183737'][i],i*12,i*14);
      poem(g,['松风入弦','云深不知处','一叶渡江','疏雨听泉'][j+(s>0?2:0)],s>0?302:71,81,44);
      fill(g,'#ac3425',s>0?288:56,312,30,36);birds(g,111,351,8,'#283938');fibers(g,w,h,17500);
    })));
    at(s*(3.76+1.28*j),2.73-.26*j,back+.13,()=>{
      box(j?0x874331:pine,0,0,0,1.088,2.91,.052,0,silk);card(art,0,-.052,.029,.952,2.22);
      for(const d of sides){
        rod(tea,[-.633,d*1.44,0],[.633,d*1.44,0],.05,.05,solid,18);
        box(gold,0,d*1.135-.052,.035,1.08,.021,.009,0,brass);
        rod(tea,[0,1.786,-.074],[d*.487,1.46,0],.009);
        for(const t of sides)ball(gold,t*.637,d*1.44,0,.04,.05,.05,brass);
      }
    });
  }

  // Ribbed palace lanterns. A plum bough is painted across the gauze.
  const gauze=lit(1.8,texture(canvas(768,320,(g,w,h)=>{
    fill(g,fade(g,0,h,'#9e411b','#ffb752','#ffe6a6','#ffbc5d','#bb5022'),0,0,w,h);
    for(let i=0;i<18;i++)fill(g,'#7b260d42',0,i*18,w,2);
    for(let j=0;j<3;j++){
      const x=j*256;path(g,'#5d301880',[[x,297],[x+80,189],[x+135,161],[x+184,67]],6);
      for(let i=0;i<15;i++){
        const y=79+rand()*163,X=x+161-(y-93)*.78,b=X+rand()*94-48;
        path(g,'#74381894',[[X,y],[b,y-23]],2);
        for(let k=0;k<5;k++)oval(g,'#a22a1999',b+7*cos(k*tau/5),y-23+7*sin(k*tau/5),5);
      }
    }fibers(g,w,h,8400);
  })));
  function tassel(y,k,c){
    at(0,y,0,()=>{
      cyl(gold,0,-.08,0,.009,.16,.009,brass);ring(gold,0,-.155,0,.056,.01,false);
      ball(c,0,-.224,0,.049,.053,.049);cyl(gold,0,-.289,0,.052,.043,.038,brass);
      cyl(c,0,-.453,0,.075,.292,.044);
      for(let i=0;i<16;i++){const a=i*tau/16;rod(i%3?c:amber,[.043*cos(a),-.31,.043*sin(a)],[.077*cos(a),-.6-.036*rand(),.077*sin(a)],.007,.004)}
    },0,0,0,k);
  }
  function pendant(x,y,z,k){
    at(x,y,z,()=>{
      cyl(ebony,0,1.68,0,.016,2.8);
      const radius=t=>.137+.227*max(0,sin(t*pi))**.56;
      const shape=Array.from({length:41},(_,i)=>[radius(i/40)-.005*cos(i*pi),-.415+i*.02075]);
      put(0xffffff,new T.LatheGeometry(shape.map(q=>new T.Vector2(...q)),48),0,0,0,gauze);
      for(let i=0;i<10;i++)at(0,0,0,()=>{
        line(tea,shape.filter((_,j)=>j%4===0).map(([r,y])=>[r+.011,y,0]),.008,solid,16);
      },i*tau/10);
      for(const s of sides){
        cyl(tea,0,.427*s,0,.171,.044);cyl(pine,0,s*.459,0,.119,.045);
        ring(gold,0,s*.411,0,.171,.009);ring(gold,0,s*.479,0,.115,.008);
      }
      tassel(-.48,.91,red);card(aura,0,0,.38,1.76,1.76,0x7e3a08);
    },0,0,0,k);
  }
  pendant(2.41,3.08,-.98,1.13);pendant(-2.83,3.36,-1.69,.89);
  // Dark mortise joints and cloud spandrels under a floating lacquer top.
  function bench(x,z,w,d,h){
    at(x,0,z,()=>{
      shadow(0,0,0,w*1.48,d*1.72);shadow(0,.004,0,w*1.22,d*1.48);
      box(tea,0,h-.149,0,w-.081,.18,d-.076,.021);box(0xad653c,0,h-.052,0,w,.104,d,.027);
      box(ebony,0,h-.051,d/2-.004,w-.058,.021,.017,.005);box(gold,0,h-.051,d/2+.006,w-.063,.008,.006,0,brass);
      box(pine,0,h-.205,d/2-.036,w-.21,.045,.029,.006);
      for(const s of sides)for(const t of sides){
        const X=s*(w/2-.204),Z=t*(d/2-.185);
        box(tea,X,h*.397,Z,.158,h*.782,.16,.019);box(ebony,X,.11,Z,.176,.164,.174,.015);
        for(const y of [.043,.182,h-.249])box(gold,X,y,Z,.182,.019,.182,.005,brass);
        for(let i=0;i<3;i++){
          const b=.16+i*.117;box(tea,X-s*b*.53,h-.443+.09*i,Z,b,.099,.099,.012);
        }
        line(oak,[[X,h-.579,Z+.057],[X-.13*s,h-.39,Z+.057],[X-.24*s,h-.301,Z+.057],[X-.539*s,h-.231,Z+.057]],.031);
        ring(gold,X-.123*s,h-.301,Z+.074,.055,.01,false);
      }
    });
  }
  bench(0,-1.976,9.78,.91,.966);bench(0,.082,6.83,2.684,.819);
  shadow(0,.819,.013,5.21,2.04);
  box(pine,0,.828,.028,4.01,.018,2.643,.007,silk);
  for(const s of sides){
    for(const x of [1.863,1.941])box(gold,s*x,.839,.023,.013,.005,2.641,0,brass);
    box(gold,0,.839,.023+s*1.274,3.9,.005,.011,0,brass);
    for(let j=0;j<12;j++)at(s*1.902,.842,j*.203-1.11,()=>{
      box(gold,0,0,0,.041,.006,.041,0,brass);
    },pi/4);
  }
  function books(x,y,z,k,count){
    at(x,y,z,()=>{
      shadow(0,0,0,1.24,.9);
      for(let j=0;j<count;j++)at(0,.041+j*.084,0,()=>{
        const c=pick([ink,pine,0x426b70,0x794132]);
        box(bone,0,0,0,.708,.066,.49,.008,solid);box(c,0,0,.237,.749,.081,.041,.009,silk);
        for(const s of sides){box(c,0,s*.036,0,.745,.011,.509,0,silk);box(gold,s*.306,0,.259,.014,.073,.005,0,brass)}
        box(bone,.193,.044,0,.109,.006,.353,0,solid);
        for(let i=0;i<5;i++)box(tea,.195,.049,-.113+.047*i,.048,.005,.021);
      },rand()*.27-.135);
    },-.16,0,0,k);
  }
  books(-3.83,.966,-1.95,1.53,4);books(2.78,.966,-1.92,1.35,5);books(-2.963,.819,.56,.94,3);
  function plum(x,y,z,k){
    at(x,y,z,()=>{
      shadow(0,0,0,.98,.82);cyl(tea,0,.04,0,.231,.079,.208);ring(gold,0,.054,0,.22,.008);
      vessel(celadon,[[0,.076],[.164,.076],[.166,.127],[.144,.16],[.19,.264],[.25,.426],[.254,.516],[.235,.582],[.181,.628],[.088,.681],[.079,.815],[.104,.858],[.069,.86],[.065,.769]]);
      for(const [r,h] of [[.165,.124],[.25,.435],[.244,.556],[.096,.859]])ring(gold,0,h,0,r,.008);
      for(let j=0;j<20;j++)at(0,0,0,()=>{
        line(jade,[[0,.561,.243],[.027,.5,.257],[0,.447,.254]],.006,solid,5);
      },j*tau/20);
      const sprays=[[[0,.764,0],[-.131,1.29,0],[.126,1.63,.027],[.102,1.856,0],[.52,2.098,0],[.755,2.532,0]],
        [[-.106,1.265,0],[-.52,1.53,.15],[-.653,1.989,.18],[-.944,2.134,.178]],
        [[.104,1.594,.026],[.51,1.632,.145],[.774,1.844,.213],[1.182,1.898,.106],[1.42,2.057,.1]],
        [[.119,1.816,0],[-.163,2.15,0],[-.093,2.407,.073],[-.199,2.702,.098]],
        [[-.539,1.53,.151],[-.981,1.634,0],[-1.203,1.556,0]],[[.518,2.095,0],[.991,2.169,-.095],[1.148,2.365,-.077]]];
      for(const [j,b] of sprays.entries())for(let i=1;i<b.length;i++){
        const a=b[i-1],q=b[i],r=(j?.012:.023)*(1.28-i/b.length);
        rod(ebony,a,q,r*1.36,r);
        if(!j&&i===1)continue;
        for(let f=0;f<4;f++){
          const v=.25+.24*f,X=a[0]+(q[0]-a[0])*v,Y=a[1]+(q[1]-a[1])*v,Z=a[2]+(q[2]-a[2])*v;
          const b=X+rand()*.236-.12,h=Y+rand()*.241-.078,d=Z+rand()*.16-.08;
          rod(tea,[X,Y,Z],[b,h,d],.008,.003);ball(red,(b+X)/2,(Y+h)/2,(d+Z)/2,.024,.028,.024,solid,6);
          const size=.026+rand()*.026,col=pick([0xf7ebcc,0xf0dab1,0xfff4de,0xe1c393,0xffedc7]);
          for(let a=0;a<5;a++)ball(col,b+size*cos(a*tau/5),h+size*sin(a*tau/5),d,size*.77,size*.81,size*.59,solid,6);
          ball(amber,b,h,d+.02,size*.54,size*.54,size*.47,solid,6);
        }
      }
    },0,0,0,k);
  }
  plum(-2.257,.819,-.58,.946);plum(3.97,.966,-2,.79);
  // Bamboo, horn ferrules and a split tuft, modelled from the writing tip.
  function pen(c,detail=false){
    vessel(ink,[[.001,0],[.024,.071],[.039,.14],[.036,.202],[0,.213]],solid);
    cyl(bone,0,.19,0,.039,.055,.043);cyl(ebony,0,.251,0,.045,.078,.041);
    cyl(c,0,.644,0,.039,.74,.028);cyl(ebony,0,1.056,0,.03,.094,.031);
    for(const h of [.219,.274,.314,1.014,1.092])cyl(gold,0,h,0,h<.3?.046:h<1?.041:.033,.012,undefined,brass,14);
    ring(tea,0,1.148,0,.043,.008,false,solid,16);
    if(detail){
      for(let j=0;j<9;j++)at(0,0,0,()=>{
        rod(0x4d4540,[0,.018,.006],[0,.181,.038],.0005,.002);
        rod(gold,[0,.416,.037],[0,.784,.032],.0018,.001,brass);
      },j*tau/9);
      for(const h of [.376,.397,.885,.912,.937])ring(gold,0,h,0,.042-.012*h,.004);
    }
  }
  at(2.283,.819,-.779,()=>{
    shadow(0,0,0,1.721,.638);
    for(const s of sides){
      box(tea,s*.579,.705,0,.068,1.39,.07,.009);box(oak,s*.579,.059,0,.22,.114,.411,.016);
      ring(gold,s*.579,1.338,0,.099,.016,false);ball(gold,s*.579,1.467,0,.053,.059,.053,brass);
    }
    line(tea,[[-.779,1.478,0],[-.579,1.38,0],[0,1.395,0],[.579,1.38,0],[.779,1.478,0]],.043);
    for(let j=-3;j<=3;j++){
      const x=.144*j,k=.8+.177*rand();rod(gold,[x,1.395,0],[x,1.286,.034],.01,.009,brass);
      at(x,1.29-k*1.15,.034,()=>pen(pick([amber,red,tea,ebony,jade])),0,0,0,k);
    }
  },-.22);
  function pot(x,y,z,k,brushes){
    at(x,y,z,()=>{
      shadow(0,0,0,.75,.7);vessel(jade,[[0,0],[.156,0],[.17,.04],[.194,.468],[.206,.501],[.202,.533],[.171,.533],[.155,.139]]);
      for(const [r,h] of [[.172,.067],[.186,.422],[.192,.46],[.2,.529]])ring(gold,0,h,0,r,.009);
      cyl(ebony,0,.475,0,.169,.008);
      for(let j=0;j<13;j++){
        const a=j*2.4,r=.08+rand()*.214;
        if(brushes)at(0,.17,0,()=>pen(pick([tea,oak,amber,ebony,red])),a,r*1.34,0,.713+rand()*.251);
        else at(0,.279,0,()=>{
          const h=.646+rand()*.847;rod(0x827d3b,[0,0,0],[0,h,0],.012,.006);
          for(let i=0;i<8;i++){
            const w=(i%2?1:-1)*(.124-.012*i),Y=h+i*.024;
            rod(bone,[0,Y,0],[w,Y+.19,0],.019,.001);rod(amber,[0,Y,0],[w*.58,Y+.137,.018],.012,.001);
          }
        },a,r*1.63);
      }
    },0,0,0,k);
  }
  pot(2.43,.819,.09,.92,true);pot(1.87,.966,-1.984,.89,false);pot(-3.01,.966,-1.825,1.02,true);
  // A Duan stone with a wet well, a ridged ink cake, and a vermilion box.
  at(2.244,.819,.824,()=>{
    shadow(0,0,0,1.051,1.071);box(ebony,0,.053,0,.583,.099,.747,.045);
    box(0x363442,0,.113,0,.532,.103,.696,.049,solid);
    cyl(0x081321,0,.166,.078,.215,.008,.215,china,44);ring(0x484454,0,.166,.078,.223,.017,true,china);
    box(ink,0,.21,-.212,.389,.088,.109,.013,solid);
    for(let j=-3;j<=3;j++)box(gold,.044*j,.258,-.212,.007,.005,.067,0,brass);
    for(let j=0;j<4;j++)ball(0x819595,.076+.022*j,.172,.254-.013*j,.017,.002,.004,china);
  },-.33);
  function dish(x,y,z,k,c){
    at(x,y,z,()=>{
      shadow(0,0,0,.422,.424);vessel(bone,[[0,0],[.081,0],[.092,.023],[.14,.064],[.153,.106],[.138,.113],[.117,.069],[0,.063]]);
      ring(jade,0,.08,0,.146,.007,true,china);ring(gold,0,.111,0,.15,.005);
      ball(c,0,.089,0,.134,.026,.134,china,26);
    },0,0,0,k);
  }
  dish(-2.116,.819,.584,1.17,red);
  const paints=[0x182f3e,0x12867c,0xc8462b,0xe49c27];
  box(tea,.151,.867,1.117,1.561,.06,.399,.028);
  for(const [i,col] of paints.entries())dish(-.395+.365*i,.897,1.12,1,col);
  const mixing=moving(-.395,1.01,1.12,()=>{
    ring(gold,0,0,0,.165,.011,true,light);card(aura,0,.03,.026,.383,.267,0xbc630b);
  });
  const seal=moving(-1.612,.84,.982,()=>{
    box(red,0,.127,0,.237,.254,.237,.019,china);box(gold,0,.211,0,.249,.023,.249,.006,brass);
    box(0x8e2116,0,.023,0,.243,.039,.243,.006,solid);
    ring(gold,0,.329,0,.083,.029,false);ball(0xf87b33,0,.325,0,.056,.058,.055,china);
    for(const s of sides)box(gold,.076*s,.128,.12,.012,.116,.008,0,brass);
  });
  shadow(-1.613,.84,.984,.443,.417);

  // Looking down past the desk reveals a meditation cushion and woven runner.
  const rug=matte(texture(canvas(1024,640,(g,w,h)=>{
    const blue='#185058',teal='#43776f',cream='#deb674',clay='#ad5833';
    for(const [a,c] of [[0,blue],[13,cream],[18,teal],[57,cream],[62,blue],[72,cream],[76,blue]])fill(g,c,a,a,w-a*2,h-a*2);
    for(let i=0;i<24;i++)for(const s of sides){
      const x=i*41+38,y=s<0?36:h-36;path(g,cream,[[x-15,y],[x,y-14],[x+15,y],[x,y+14],[x-15,y]],3);
    }
    for(let j=-1;j<=1;j++)for(let i=-3;i<=3;i++){
      const x=w/2+i*124,y=h/2+j*124;
      for(let k=0;k<8;k++){
        const a=k*pi/4;oval(g,(i+j)%2?clay:teal,x+cos(a)*31,y+sin(a)*31,23,10,a);
        oval(g,cream,x+cos(a)*19,y+sin(a)*19,11,3,a);
      }oval(g,cream,x,y,8);
    }fibers(g,w,h,40000);
  })));
  card(rug,0,.012,2.064,4.96,3.1,0xffffff,true);
  at(.092,.014,2.085,()=>{
    shadow(0,0,0,2.61,2.16);cyl(tea,0,.112,0,.606,.202,.68);ring(gold,0,.184,0,.67,.012);
    cyl(pine,0,.253,0,.694,.086,.696);ball(0xc14d30,0,.353,0,.686,.165,.686,silk,44);
    ring(gold,0,.377,0,.684,.012);ring(gold,0,.493,0,.35,.009);
    for(let j=0;j<8;j++)at(0,0,0,()=>{
      ball(gold,0,.512,.172,.025,.007,.095,brass);ball(gold,0,.472,.472,.018,.007,.018,brass);
    },j*pi/4);
  });
  // A cloud-shaped valance and hanging jade bi above the painter's seat.
  for(const z of [.54,2.097,3.65]){
    box(jade,0,4.934,z,9.4,.067,.264,.012,silk);
    box(gold,0,4.891,z,9.4,.019,.153,0,brass);
  }
  for(const s of sides){
    at(0,4.89,2.096,()=>{
      for(let i=0;i<3;i++){
        const pts=[];
        for(let j=0;j<=24;j++){
          const u=j/24;pts.push([s*2.08*u,-(.39+.079*i)*sin(pi*u)-.038*i,.011]);
        }
        line(i===1?gold:0x9b3921,pts,i===1?.009:.034,i===1?brass:solid,30);
      }
      for(let j=1;j<6;j++)at(s*j*.325,-.56*sin(j*.325*pi/2.08)-.09,0,()=>{
        ball(gold,0,0,0,.029,.031,.029,brass);ring(celadon,0,-.061,0,.049,.012,false,china,20);tassel(-.111,.44,red);
      });
    });
  }
  at(0,4.86,2.096,()=>{
    cyl(gold,0,-.141,0,.012,.282,.012,brass);ring(gold,0,-.362,0,.154,.011,false);
    ring(celadon,0,-.362,0,.102,.039,false,china);ball(red,0,-.362,0,.047,.047,.047,china);tassel(-.518,.83,red);
  });
  // The roller masks the paper in UV space, keeping the exposed ink at full size.
  const W=1280,H=640,sw=3.12,sh=1.56,tilt=-.677;
  const paper=canvas(W,H),g=paper.getContext('2d'),map=texture(paper);
  map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  const paperMat=new T.MeshStandardMaterial({map,roughness:.97,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.48});
  const plane=new T.Mesh(new T.PlaneGeometry(sw,sh),paperMat);plane.position.set(0,1.583,.144);plane.rotation.x=tilt;
  scene.add(plane);plane.updateMatrixWorld();
  const here=(x,y,z=0)=>new V((x/W-.5)*sw,(.5-y/H)*sh,z).applyAxisAngle(new V(1,0,0),tilt).add(plane.position);
  let roller;
  at(0,1.583,.144,()=>{
    box(tea,0,0,-.092,3.578,1.71,.126,.027);box(0x34726d,0,0,-.029,3.523,1.672,.043,.015,silk);
    for(const s of sides){
      box(gold,0,.809*s,-.004,3.49,.01,.006,0,brass);
      box(gold,1.734*s,0,-.004,.013,1.609,.006,0,brass);
    }
    function roll(){
      cyl(bone,0,0,0,.072,1.587,.072,solid,36);
      for(const s of sides){
        cyl(tea,0,.842*s,0,.057,.115);cyl(jade,0,.719*s,0,.074,.144,.074,silk);
        for(const h of [.652,.69,.791,.875])ring(gold,0,h*s,0,h>.8?.057:.074,.008);
        ball(celadon,0,s*.903,0,.057,.036,.057,china);
      }
    }
    at(-1.602,0,.049,roll);roller=moving(1.602,0,.049,roll);
    for(const s of sides)box(oak,.864*s,-.864,.001,.312,.108,.254,.016);
  },0,0,tilt);
  for(const s of sides)box(tea,1.173*s,1.333,-.474,.105,.986,.106,.018);
  const brush=moving(0,0,0,()=>pen(0xb35023,true));
  const rest=new V(1.244,.997,1.046),sealHome=seal.position.clone();
  for(const x of [1.379,1.794]){
    shadow(x,.84,1.055,.382,.444);ball(celadon,x,.883,1.036,.058,.065,.172,china);
    for(const s of sides)ball(celadon,x,.937,1.036+.108*s,.049,.102,.059,china);
  }
  const spots={paint:[1.692,1.139,1.068],stamp:[-1.612,1.195,.982],wash:[.15,1.034,1.123],scroll:here(-12,41,.078).toArray()};
  const labels={paint:'落笔',stamp:'钤印',wash:'调色',scroll:'换卷'};
  const targets={paint:[brush],stamp:[seal],scroll:[roller],wash:paints.map((_,i)=>new T.Sphere(new V(-.395+.365*i,.984,1.12),.166))};
  const under=canvas(W,H),wet=canvas(W,H),marks=canvas(W,H),print=marks.getContext('2d');
  let page=0,step=0,pigment=0,seals=0,job=null,hand=null,returning=null;
  const pending=[];
  const inks=['#172f37','#126c60','#a92b19','#cc7b17'];
  function fresh(){
    seed=2026+page*701;step=seals=0;labels.paint='落笔';print.clearRect(0,0,W,H);
    const a=under.getContext('2d');fill(a,fade(a,0,H,'#f4dfb9','#fff7dd','#f7ebc8'),0,0,W,H);
    for(let i=0;i<180;i++)haze(a,rand()*W,rand()*H,rand()*125,rand()*73,'#a16c3320');
    for(const x of [10,18,1262,1270])fill(a,'#92653360',x,8,1,H-16);
    for(const y of [9,15,625,631])fill(a,'#92653360',10,y,W-20,1);
    const sx=page%2?464:766;
    if(page%3!==1){
      oval(a,fade(a,103,245,'#c84c29','#e58142','#efb063'),sx,178,71);
      for(let i=0;i<19;i++)haze(a,sx+rand()*212-106,179+rand()*87,100,rand()*12,'#fff4d97a');
      for(let j=0;j<2;j++)ridge(a,21,1256,427+43*j,u=>{
        const f=page*.9+j*3.71;
        return 375+j*43-(1-.64*ease((u-.796)*9))*(.2+min(.82,abs(u-sx/W)*3.92))*(156+76*sin(16*u+f)+21*sin(57*u-f)+32*sin(32*u+f));
      },j?'#608987':'#90aaa0',j*45,8);
      for(let i=0;i<278;i++)oval(a,i%2?'#3b787530':'#fcdb9855',rand()*1180+50,427+rand()*139,rand()*64,rand()*2);
      for(let j=0;j<4;j++)fir(a,233+j*32,389,21+rand()*32,'#557573');
      birds(a,sx-242,179,9,'#374b45');
      poem(a,page%2?'烟溪暮雪':'云水之间',1173,86,41);poem(a,'山居小记',1118,79,21);
      fill(a,'#b13324',1104,165,26,32);poem(a,'山',1117,189,20,'#ffdeb4');
    }
    fibers(a,W,H,47000);
  }
  // Each pass has a spine for the brush tip and a wash bleeding down from it.
  const passes=[
    [20,615,u=>416-268*max(0,1-abs(u-.36)*1.59)**1.43+25*sin(u*23)+18*cos(u*41)],
    [1259,692,u=>478-156*sin((1-u)*pi*.84)+28*cos(21*u)+13*sin(47*u)],
    [31,514,u=>486-67*sin(u*3.7)+15*cos(u*22)],
    [564,766,u=>509-92*sin(pi*u)**3],
    [835,1106,u=>293-80*sin(pi*u)]
  ];
  function prepare(){
    const a=wet.getContext('2d');a.clearRect(0,0,W,H);seed=51+step*311+page;
    const [from,to,spine]=passes[step],c=inks[pigment];
    if(step<2){
      ridge(a,min(from,to),max(from,to),step?531:487,u=>spine(step?1-u:u),step?c:['#26505a','#28786d','#925641','#a88943'][pigment],page*14+step*46,step?27:13);
      if(step){
        tower(a,967,392,.75,c,'#efd69e',4);
        for(let i=0;i<43;i++)fir(a,874+rand()*271,411+rand()*24,25+rand()*55,c);
        oval(a,c,1009,435,151,6);
      }
    }else if(step===2){
      ridge(a,29,517,569,spine,c,55,49);
      for(let i=0;i<35;i++)fir(a,102+rand()*181,491,46+rand()*124,c);
      tower(a,349,483,.84,c,'#efc28e',1);oval(a,c,243,504,229,9);
      for(let i=0;i<175;i++)oval(a,c+'67',rand()*411+53,512+rand()**2*38,rand()*24,1.3);
    }else if(step===3){junk(a,664,514,1.02,c,'#bc3622');junk(a,757,476,.4,c,'#a33b24')}
    else{birds(a,862,222,13,c);poem(a,'风过远山青',1084,144,24,c)}
    if(step<3){
      // Feather the headlands into river mist at the end of a brush pass.
      const edge=a.createLinearGradient(to-Math.sign(to-from)*83,0,to,0);
      edge.addColorStop(0,'#0000');edge.addColorStop(1,'#000');
      a.save();a.globalCompositeOperation='destination-out';fill(a,edge,0,0,W,H);a.restore();
    }
  }
  function compose(progress=0){
    g.drawImage(under,0,0);
    if(progress>0){
      const [a,b]=passes[step],x=a+(b-a)*progress;
      g.save();g.beginPath();g.rect(a<b?0:x,0,a<b?x:W-x,H);g.clip();g.drawImage(wet,0,0);g.restore();
    }
    g.drawImage(marks,0,0);map.needsUpdate=true;
  }
  function stamp(x,y){
    print.save();print.translate(x,y);print.rotate(-.061+seals*.027);
    fill(print,'#bb2614',-42,-42,84,84);print.strokeStyle='#ffe2b3';print.lineWidth=2;print.strokeRect(-37,-37,74,74);
    const title=['山水清音','自在闲人','一川烟雨','听风入梦'][seals%4];
    for(let i=0;i<4;i++)poem(print,title[i],i<2?17:-17,i%2?28:-5,30,'#fff0be');
    for(let i=0;i<180;i++)fill(print,'#edd3a876',rand()*84-42,rand()*84-42,rand()*3,rand()*2);
    print.restore();seals++;compose();onSeal?.(paper);
  }
  function open(f){
    plane.scale.x=f;plane.position.x=(f-1)*sw/2;map.repeat.x=f;roller.position.x=3.204*f-1.602;roller.rotation.y=42*(1-f);
    plane.updateMatrixWorld();
  }
  function act(id,t,part){
    if(hand||!Object.hasOwn(spots,id)||pending.length>=5)return false;
    // A seal pressed during a brush stroke belongs to the finished stroke.
    if(job){pending.push({id,part});return true}
    if(id==='paint'&&step===passes.length)id='scroll';
    job={id,t};returning=null;
    if(id==='paint')prepare();
    if(id==='stamp'){
      const [x,y]=[[104,536],[205,543],[1161,537],[1053,542]][seals%4];
      Object.assign(job,{x,y,dest:here(x,y)});
    }
    if(id==='wash')job.next=part??(pigment+1)%4;
    return true;
  }
  function hold(pos,f,lean=0){
    brush.position.copy(rest).lerp(pos,f);brush.position.y+=sin(pi*f)*.492;
    brush.rotation.set(.08+f*.56,0,-1.53+f*(1.188+lean));
  }
  function animate(t){
    if(hand){hold(hand.tip,1,.04*sin(t*6));return}
    if(returning){const f=ease((t-returning.t)/.42);hold(returning.tip,1-f);if(f===1)returning=null;return}
    if(!job)return;
    const j=job,d=max(0,t-j.t);
    if(j.id==='paint'){
      const [a,b,spine]=passes[step],u=ease((d-.47)/1.68),x=a+(b-a)*u;
      const f=ease(d/.47)-ease((d-2.15)/.48);
      hold(here(x,spine(u),.002),f,.118*sin(u*13));compose(u);
      if(d>=2.63){
        under.getContext('2d').drawImage(wet,0,0);step++;job=null;
        labels.paint=step===passes.length?'另起一卷':['落笔','染山','点松','画舟','添雁'][step];
      }
    }else if(j.id==='stamp'){
      const f=ease(d/.68)-ease((d-.95)/.66);
      seal.position.copy(sealHome).lerp(j.dest,f);seal.position.y+=.528*sin(pi*f);seal.position.z+=.169*sin(pi*f);
      seal.rotation.x=(pi/2+tilt)*f;seal.rotation.y=-.061+.027*(seals%4);
      if(d>=.68&&!j.done){stamp(j.x,j.y);j.done=true}
      if(d>=1.61)job=null;
    }else if(j.id==='scroll'){
      const f=1-ease(d/.78)+ease((d-.81)/.96);open(max(.001,f));
      if(d>=.78&&!j.done){page++;fresh();compose();j.done=true}
      if(d>=1.77)job=null;
    }else{
      const f=ease(d/.46)-ease((d-.91)/.45),u=ease(d/.5),x=-.395+.365*j.next;
      mixing.position.x=-.395+.365*(pigment+(j.next-pigment)*u);mixing.position.y=1.01+.169*sin(pi*u);
      hold(new V(x+.058*sin(13*d),1.002,1.12+.058*cos(13*d)),f);
      if(d>=1.36){pigment=j.next;labels.wash='调色·'+['松烟','石绿','朱砂','赭黄'][pigment];job=null}
    }
    if(!job&&pending.length){const next=pending.shift();act(next.id,t,next.part)}
  }
  // Intersect only the paper. Leaving its edge lifts the tuft until re-entry.
  function stroke(phase,raycaster,t){
    if(job||(!hand&&phase!=='start'))return false;
    if(phase==='end'){
      returning={tip:hand.tip,t};hand=null;return true;
    }
    const hit=raycaster.intersectObject(plane,false)[0];
    if(!hit){if(hand)hand.prev=null;return !!hand}
    if(phase==='start'){hand={};returning=null}
    const x=W*hit.uv.x,y=H*(1-hit.uv.y),prev=hand.prev,c=inks[pigment];
    const dist=prev?Math.hypot(x-prev.x,y-prev.y):0,r=prev?prev.r*.68+.32*(2+7/(1+dist*.059)):5;
    const count=max(1,Math.ceil(dist/2));
    for(let i=1;i<=count;i++){
      const v=1-i/count,X=prev?x+(prev.x-x)*v:x,Y=prev?y+(prev.y-y)*v:y,b=prev?r+(prev.r-r)*v:r;
      oval(print,c+'28',X,Y,b*1.35,b*1.23,-.56);oval(print,c+'b7',X,Y,b,b*.81,-.63);
    }
    hand.tip=hit.point;hand.prev={x,y,r};compose();return true;
  }
  fresh();compose();hold(rest,0);
  bake();
  const ambient=new T.HemisphereLight(0xfff5df,0xfec59b,1.08),sun=new T.DirectionalLight(0xffedc4,3.5),bounce=new T.DirectionalLight(0xffe1bc,1);
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.autoUpdate=false;sun.shadow.bias=-.00016;sun.shadow.normalBias=.008;
  Object.assign(sun.shadow.camera,{left:-5,right:5,top:4,bottom:-4,near:.05,far:14});sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.set(.36,.56,1.3);bounce.position.set(1.4,3.9,4.2);scene.add(sun,sun.target,bounce,ambient);
  function point(x,y,z,c,power,d){const l=new T.PointLight(c,power,d,2);l.position.set(x,y,z);scene.add(l);return l}
  const left=point(-2.6,2.96,-1.21,0xffaf5d,3.5,4.9),right=point(2.34,2.89,-.64,0xffac52,4.2,4.8),
    lamp=point(-1.97,2.27,1.01,0xffc57b,1.08,4.8),sky=point(0,3.7,-2.27,0xc7f5f8,4.1,6.9);
  let shadowHour=-9;
  function resize(aspect){
    camera.aspect=aspect;camera.zoom=1;const f=ease((1.17-aspect)/.76);
    camera.fov=max(44,min(86,Math.atan((.504-.102*f)/aspect)*360/pi));
    camera.position.set(.163*(1-f),3.12+.57*f,4.78+1.38*f);target.set(0,1.915-.137*f,.02);
    camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  function update(t,night=0,hour=12){
    animate(t);
    const dusk=sat(1-abs(abs(hour-12.01)-5.82)/2.25),m=night;
    const mix=(out,a,b,c)=>out.setHex(a).lerp(new T.Color(b),dusk).lerp(new T.Color(c),m);
    moonView.opacity=m;mix(dayView.color,0xffffff,0xffae73,0x7492b7).multiplyScalar(1.47);
    mix(ambient.color,0xfff8e8,0xffdbb0,0x9ccdeb);ambient.intensity=1.09-.48*m;
    mix(lattice.color,0xffeac2,0xffad63,0x5e8daf);lattice.color.multiplyScalar(1.14-.4*m);
    mix(sun.color,0xffefc7,0xffa760,0x8abfff);sun.intensity=3.9-1.81*m;
    if(abs(hour-shadowHour)>.016){sun.position.set(-1.53+sin(hour*pi/12),4.097-dusk*.77,-2.899);sun.shadow.needsUpdate=true;shadowHour=hour}
    bounce.intensity=.99-.57*m;left.intensity=3.05+2*m;right.intensity=3.69+1.45*m;lamp.intensity=1.41+.58*m;
    mix(sky.color,0xc7f5f8,0xffb479,0x78caff);sky.intensity=4.43+1.34*m;
    paperMat.emissiveIntensity=.433-.115*m;
  }
  resize(innerWidth/innerHeight);update(0,0,12);
  function leave(){
    // Finish queued operations in order so leaving mid-stroke cannot drop a seal.
    for(let n=pending.length+1;job&&n>0;n--)animate(job.t+3);
  }
  return {scene,camera,target,spots,targets,labels,resize,update,act,stroke,leave};
};
