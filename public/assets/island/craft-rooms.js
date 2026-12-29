// 丰收粮仓 · 锦绣织坊
(() => {
  'use strict';
  const {sin,cos,abs,max,min,sqrt,PI:pi}=Math, tau=2*pi, sides=[-1,1];
  const sat=x=>max(0,min(1,x)), ease=x=>(x=sat(x),x*x*(3-2*x)), mix=(a,b,u)=>a+(b-a)*u;
  const samples=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
  const ink=0x231922,walnut=0x50211a,cedar=0x914225,elm=0xc06b31,bamboo=0xe19b48,
    wine=0x711021,red=0xd7131e,scarlet=0xff3419,gold=0xffc353,brass=0xc67a2d,
    straw=0xffcc60,ivory=0xffedbc,jade=0x116861,pine=0x103e43,celadon=0x71d5ba;

  function workshop(T,silk){
    const V=T.Vector3,C=T.Color,vec=a=>new V(...a);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.035,45),target=new V();
    scene.background=new C(0x341923);
    const spots={},targets={},labels={},actions=new Map(),motion=[];
    let seed=silk?329581:71243,clock=0;
    const rand=()=>(seed=seed*16807%2147483647)/2147483647, pick=a=>a[rand()*a.length|0];
    function action(id,title,p,parts,fn){
      spots[id]=p;targets[id]=parts;labels[id]=title;actions.set(id,fn);
    }
    function region(x,y,z,w,h,d){return new T.Box3().setFromCenterAndSize(new V(x,y,z),new V(w,h,d))}
    function texture(w,h,draw,tile=false){
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const g=canvas.getContext('2d');g.lineCap='round';g.lineJoin='round';draw(g,w,h);
      const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
      if(tile)t.wrapS=t.wrapT=T.RepeatWrapping;
      return t;
    }
    function fill(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
    function dot(g,c,x,y,a,b=a,r=0){g.beginPath();g.ellipse(x,y,a,b,r,0,tau);g.fillStyle=c;g.fill()}
    function trace(g,c,points,width=0){
      g.beginPath();for(const p of points)g.lineTo(...p);
      if(width){g.lineWidth=width;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}
    }
    function gradient(g,y1,y2,...colors){
      const a=g.createLinearGradient(0,y1,0,y2);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
    }
    function haze(g,x,y,r,c){const a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,c);a.addColorStop(1,'transparent');dot(g,a,x,y,r)}
    function speckle(g,w,h,n){for(let j=0;j<n;j++)fill(g,j%2?'#fff2b523':'#4c12101c',rand()*w,rand()*h,rand()*3+.3,rand()*1.6+.2)}
    function blossom(g,x,y,r,c){
      for(let i=0;i<8;i++){
        const a=tau*i/8;dot(g,c,x+.58*r*cos(a),y+.58*r*sin(a),.46*r,.19*r,a);
      }dot(g,c,x,y,.25*r);
    }
    const timber=texture(768,384,(g,w,h)=>{
      fill(g,'#fff1de',0,0,w,h);
      for(let i=0;i<471;i++){
        const y=h*rand(),a=y*.08;
        trace(g,pick(['#53171527','#a641171b','#fff9db99','#37121627']),samples(80,t=>{
          const u=t*tau;return [t*w,y+5*cos(u*2+.38*a)+sin(u+a*.15)*9+sin(4*u+a)*2+rand()];
        }),rand()**2*3+.4);
      }speckle(g,w,h,26000);
    },true);
    const soft=texture(128,128,g=>{
      const a=g.createRadialGradient(64,64,0,64,64,64);
      for(const [t,c] of [[0,'#fff'],[.27,'#ffffffc2'],[.67,'#ffffff2c'],[1,'#ffffff00']])a.addColorStop(t,c);
      fill(g,a,0,0,128,128);
    });
    const finish=(opts={})=>new T.MeshStandardMaterial({vertexColors:true,roughness:.78,...opts});
    const unlit=(k=1,opts={})=>new T.MeshBasicMaterial({vertexColors:true,color:new C().setScalar(k),...opts});
    const clay=finish(),wood=finish({map:timber,roughness:.47}),metal=finish({roughness:.29,metalness:.39,emissive:0x361700}),
      lacquer=finish({roughness:.27}),thin=finish({side:T.DoubleSide}),lit=unlit(1.8),
      shade=unlit(1,{map:soft,transparent:true,depthWrite:false,opacity:.89}),
      glow=unlit(1,{map:soft,transparent:true,depthWrite:false,blending:T.AdditiveBlending});

    // Merge by material and moving axis. Local coordinates stay local on the
    // moving parts: a crank or a beam can turn without rebuilding its mesh.
    let frame=new T.Matrix4(),root=scene;
    const batches=new Map(),pt=new V(),normal=new V(),col=new C();
    function at(x,y,z,yaw,build,roll=0,pitch=0,k=1){
      const prev=frame,local=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
      frame=prev.clone().multiply(local.scale(new V(k,k,k)).setPosition(x,y,z));build();frame=prev;
    }
    function pivot(x,y,z,build){
      const base=root,prev=frame,group=new T.Group();base.add(group);group.position.set(x,y,z);group.applyMatrix4(frame);
      root=group;frame=new T.Matrix4();build();root=base;frame=prev;return group;
    }
    function put(color,geo,x=0,y=0,z=0,material=clay,tint){
      const key=root.id+':'+material.id;
      if(!batches.has(key))batches.set(key,{root,material,p:[],n:[],uv:[],c:[],i:[]});
      const b=batches.get(key),base=b.p.length/3,a=geo.attributes;col.set(color);
      for(let i=0;i<a.position.count;i++){
        pt.fromBufferAttribute(a.position,i);normal.fromBufferAttribute(a.normal,i);
        const f=tint?tint(pt,normal,i):1;
        pt.x+=x;pt.y+=y;pt.z+=z;pt.applyMatrix4(frame);normal.transformDirection(frame);
        b.p.push(pt.x,pt.y,pt.z);b.n.push(normal.x,normal.y,normal.z);b.c.push(col.r*f,col.g*f,col.b*f);
        if(material.map)b.uv.push(a.uv.getX(i),a.uv.getY(i));
      }
      if(geo.index)for(const j of geo.index.array)b.i.push(base+j);
      else for(let j=0;j<a.position.count;j++)b.i.push(base+j);
    }
    function bake(){
      for(const {root,material,p,n,uv,c,i} of batches.values()){
        const g=new T.BufferGeometry();g.setIndex(i);
        for(const [name,arr,size] of [['position',p,3],['normal',n,3],['color',c,3],['uv',uv,2]])
          if(arr.length)g.setAttribute(name,new T.Float32BufferAttribute(arr,size));
        const mesh=new T.Mesh(g,material);root.add(mesh);
        mesh.receiveShadow=!!material.isMeshStandardMaterial;
        // Exclude needles, wires, fringe and minor fittings from the depth pass.
        mesh.castShadow=mesh.receiveShadow&&material!==thin&&material!==metal&&i.length>=1600;
        if(material===shade)mesh.renderOrder=-1;
      }batches.clear();
    }
    function box(c,x,y,z,w,h,d,m=wood,r=.012){
      r=min(r,.48*min(w,h,d));const q=r?3:1,g=new T.BoxGeometry(w,h,d,q,q,q),a=g.attributes;
      const k=new V(w/2,h/2,d/2),axes=['x','y','z'].sort((i,j)=>k[j]-k[i]),[u,v,b]=axes,off=rand();
      if(r||m===wood)for(let i=0;i<a.position.count;i++){
        pt.fromBufferAttribute(a.position,i);normal.fromBufferAttribute(a.normal,i);
        if(m===wood)a.uv.setXY(i,off+.46*(pt[u]+abs(normal[u])*pt[v]),off+pt[v]+pt[b]);
        if(!r)continue;
        for(const s of axes)normal[s]=Math.sign(pt[s])*max(0,abs(pt[s]/k[s])*3-1);
        normal.normalize();for(const s of axes)pt[s]=Math.sign(pt[s])*(k[s]-r)+r*normal[s];
        a.position.setXYZ(i,pt.x,pt.y,pt.z);a.normal.setXYZ(i,normal.x,normal.y,normal.z);
      }
      put(c,g,x,y,z,m,p=>.94+.18*p.y/h);
    }
    function rod(c,a,b,r,t=r,m=clay,q=9){
      const o=vec(a),d=vec(b).sub(o);o.addScaledVector(d,.5);
      const g=new T.CylinderGeometry(t,r,d.length(),q);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize()));put(c,g,o.x,o.y,o.z,m);
    }
    const cyl=(c,x,y,z,r,h,t=r,m=clay,q=36)=>put(c,new T.CylinderGeometry(t,r,h,q),x,y,z,m);
    const ball=(c,x,y,z,w,h=w,d=w,m=clay,q=12)=>put(c,new T.SphereGeometry(1,q,max(4,q>>1)).scale(w,h,d),x,y,z,m,p=>.9+.18*p.y/h);
    const ring=(c,x,y,z,r,w,m=metal,flat=true,q=36)=>put(c,new T.TorusGeometry(r,w,6,q).rotateX(flat?pi/2:0),x,y,z,m);
    function line(c,pts,r,m=clay,q=14){put(c,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(vec)),q,r,5),0,0,0,m)}
    function turn(c,pts,m=clay,q=48){
      const g=new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),q,pi);
      const {position,uv}=g.attributes,low=pts[0][1],high=max(...pts.map(p=>p[1]));
      for(let i=0;i<position.count;i++)uv.setY(i,sat((position.getY(i)-low)/(high-low)));
      put(c,g,0,0,0,m,p=>.79+.24*sat((p.y-low)/(high-low)));
    }
    function surface(c,w,h,f,m=thin){
      const g=new T.PlaneGeometry(1,1,w,h),p=g.attributes.position;
      for(let j=0;j<=h;j++)for(let i=0;i<=w;i++)p.setXYZ(j*(w+1)+i,...f(i/w,j/h));
      g.computeVertexNormals();put(c,g,0,0,0,m);
    }
    const card=(m,x,y,z,w,h,c=0xffffff,flat=false)=>put(c,new T.PlaneGeometry(w,h).rotateX(flat?-pi/2:0),x,y,z,m);
    const shadow=(x,y,z,w,d=w)=>card(shade,x,y,z,w,d,0x260e12,true);
    const halo=(x,y,z,w,h=w,c=0xb63606)=>card(glow,x,y,z,w,h,c);

    // Two registered panoramas. Distant houses, tile roofs, tree lines and
    // cloud banks share a seed, so their silhouettes survive the dusk fade.
    function panorama(dark){return texture(2304,1024,(g,w,h)=>{
      seed=silk?3402:8117;
      const tone=(a,b)=>dark?b:a,sx=silk?1030:1110,sy=silk?399:413,r=silk?68:87;
      fill(g,gradient(g,100,570,tone('#4697ad','#09112c'),tone('#ffba7d','#133c63'),tone('#ffdf94','#22758b'),tone('#fff6bb','#9bb2b4')),0,0,w,h);
      haze(g,sx,sy,400,tone('#fff2af','#87edff66'));
      for(let i=0;i<30;i++){
        const a=i*tau/30,d=.055+.013*sin(i*3);
        trace(g,tone('#fffbcd51','#e5ffff07'),[[sx,sy],[sx+820*cos(a),sy+820*sin(a)],[sx+820*cos(a+d),sy+820*sin(a+d)]]);
      }
      for(let i=0;i<440;i++){
        const x=w*rand(),y=80+rand()*380,q=.3+2*rand()**4;
        if(dark)dot(g,'#fefff6bb',x,y,q);
      }
      for(let i=0;i<90;i++){
        const x=rand()*w,y=rand()*350+120;
        for(let j=0;j<8;j++)dot(g,tone('#fffada2c','#a0e9ff11'),x+rand()*120,y+rand()*17,rand()*75+7,rand()*10+1,-.028);
      }
      haze(g,sx,sy,180,tone('#ff6a1999','#d5ffffcc'));
      dot(g,tone('#fffbce','#fff'),sx,sy,r+2);
      dot(g,dark?'#fffef0':gradient(g,sy-r,sy+r,'#ff2921','#ff4818','#ff9826'),sx,sy,r);
      for(let j=0;j<12;j++)dot(g,tone('#fffadc48','#6da0b522'),sx+rand()*340-170,sy+rand()*76+18,rand()*98,rand()*4+.6,-.026);
      for(let i=0;i<4;i++){
        const hue=dark?['#3d6983','#215274','#183b5d','#122a46'][i]:(silk?['#7aa49e','#558f88','#306d71','#174f56']:['#cf866a','#a7664a','#85513a','#49604a'])[i];
        const ridge=x=>{
          const a=.014*x+i*2.38,d=sat(abs(x-sx+32*sin(i))/(310+i*34));
          return 566+i*9-(86-i*16)-(143-i*17+41*cos(a)+19*cos(a*2.74)+7*sin(a*6.17))*d**1.4+9*sin(a*1.7);
        };
        const pts=samples(1152,u=>[w*u,ridge(u*w)-5*rand()]);
        trace(g,gradient(g,360,585,hue,hue,tone(silk?'#cedab6':'#ffd088','#6a8ea1')),[[0,622],...pts,[w,622]]);
        for(let j=0;j<1950;j++){
          const x=rand()*w,y=ridge(x)+rand()**2*60;
          trace(g,j%3?'#140c2812':'#fff8ae1e',[[x,y],[x+rand()*21,y+4],[x+20-rand()*48,y+20+48*rand()]]);
        }
        for(let j=0;j<44;j++)dot(g,tone('#fff4c22e','#93dfef21'),w*rand(),511+i*14+rand()*33,rand()*140+2,rand()*8+.4);
      }
      const roof=tone(silk?'#20444d':'#693d29','#132539');
      function town(){
        const greens=dark?['#153950','#21506a','#1a3849']:['#395443','#738043','#8d9c49','#4b5e38'];
        for(let i=0;i<480;i++){
          const x=rand()*w,y=574+rand()*20,q=5+19*rand();
          dot(g,pick(greens),x,y,q,q*(.54+rand()));
        }
        function house(x,y,k){
          g.save();g.translate(x,y);g.scale(k,k);fill(g,tone('#ffeabb','#698693'),-39,-61,78,61);
          for(let j=-1;j<=1;j++){
            fill(g,roof,22*j-8,-42,16,33);fill(g,tone('#ab5c29','#ffc269'),22*j-6,-40,12,26);fill(g,roof,j*22-1,-40,2,26);
          }
          fill(g,roof,-43,-7,86,7);
          trace(g,roof,[[-53,-63],[-43,-58],[-22,-80],[23,-80],[43,-58],[53,-63],[48,-54],[31,-50],[-33,-50],[-48,-54]]);
          trace(g,tone('#bb7c4a','#3a6280'),[[-52,-61],[-35,-53],[29,-53],[52,-61]],2);
          for(let i=0;i<9;i++)trace(g,'#ddcea434',[[-22+5.5*i,-78],[-33+8.25*i,-57]],1.6);
          g.restore();
        }
        for(let j=0;j<30;j++){
          const x=rand()*w,y=550+46*rand(),k=.3+rand()*.46;
          if(abs(x-sx)>(silk?105:36))house(x,y,k);
        }
        if(!silk)return;
        for(const [x,y,k] of [[1168,578,1.23],[1250,601,.94],[1276,558,1.08],[1384,597,1.51],[1490,576,1.24],[716,584,.96],[783,609,1.1]])house(x,y,k);
        for(const s of sides){
          const x=988+s*132;trace(g,roof,[[x,605],[x+s*176,566],[x+1277*s,574],[x+1277*s,732],[x+60*s,627],[x,623]]);
          for(let j=0;j<158;j++){
            const d=rand()*525,u=x+s*d,y=619+.091*d-rand()*(8+d*.163),r=rand()*12+4;
            dot(g,pick(greens),u,y,r,r*.84);
            for(let k=0;k<8;k++)dot(g,tone('#f9d96866','#6899974d'),u+rand()*r-.2*r,y-r*rand(),r*.27,r*.2);
          }
        }
        const arch=u=>[803+345*u,611-86*sin(u*pi)];
        trace(g,roof,samples(64,arch),32);trace(g,tone('#bb9465','#638297'),samples(64,arch),22);
        trace(g,roof,samples(64,t=>[803+345*t,579-86*sin(t*pi)]),4);
        for(let i=0;i<=18;i++){
          const [x,y]=arch(i/18);fill(g,roof,x-2,y-34,4,23);dot(g,tone('#fff1bb','#75a9b8'),x,y-34,4);
        }
        for(let i=0;i<11;i++){
          const x=1195+i*39,y=578+i*4.5;fill(g,roof,x-1,y-38,3,43);
          dot(g,tone('#ec3113','#ff8c16'),x,y-35,7,11);if(dark)haze(g,x,y-35,32,'#ffba6f9c');
        }
      }
      if(silk){
        fill(g,gradient(g,581,h,tone('#96c8bd','#508397'),tone('#297f80','#123c5d'),tone('#0b4757','#071832')),0,580,w,h);
        g.save();g.translate(0,1238);g.scale(1,-1);g.globalAlpha=.42;town();g.restore();
        for(let i=0;i<5200;i++)dot(g,pick(['#ffc85727','#fff4ce3c','#1020333b']),w*rand(),595+rand()*460,1+23*rand(),.5+1.13*rand());
        for(let j=0;j<680;j++){
          const a=rand();dot(g,tone('#ffdf8088','#bcfff385'),sx+(rand()+rand()-1)*(60+172*a),590+a*390,rand()*23+1,1.6);
        }
        town();
      }else{
        town();
        // Stepped rice paddies follow contour lines; each bank has a dark
        // stubble edge, a lit lip and increasingly large near heads of grain.
        for(let i=0;i<9;i++){
          const y=593+i*13+4.2*i*i,depth=20+10*i;
          const bank=x=>y+sin(x*.009+i*.42)*(.6+i)*3.7+cos(.0035*x+1.8*i)*i*4.7;
          const edge=samples(380,u=>[u*w,bank(u*w)]);
          trace(g,dark?gradient(g,y,y+depth,'#626d58','#133540'):gradient(g,y,y+depth,'#ffdb48',i%2?'#f4a913':'#e78d0b','#92421e'),[[0,h],...edge,[w,h]]);
          trace(g,tone('#774325','#1b313b'),edge,2+i*.86);trace(g,tone('#ffeb76','#949760'),edge,1+i*.26);
          for(let j=0;j<1350;j++){
            const x=rand()*w,a=rand(),v=bank(x)+depth*a,q=.7+rand()*(.25+i*.17);
            dot(g,dark?'#b6ae704e':pick(['#fff89e99','#b03c0449','#ffdd50bd','#fff89a90']),x,v,q*2.7,q*.65,-.35-.21*sin(x*.038));
          }
        }
        const lane=u=>[1364+91*sin(u*7)+148*u,595+430*u];
        for(let j=0;j<94;j++){
          const p=lane(j/94),q=lane((j+1)/94);
          trace(g,tone('#915226','#162d36'),[p,q],3+j*.43);trace(g,tone('#f4bf42','#384d48'),[p,q],1+j*.32);
        }
        for(let j=0;j<6200;j++){
          const x=rand()*w,y=634+rand()*400,k=(y-588)/300;
          const a=.34+.52*sin(x*.037+y*.062)+rand()*.51;
          trace(g,tone('#ae590b5c','#182e3b71'),[[x,y],[x+a*k*11,y-14*k],[x+19*k*a,y-17*k]],1.3*k);
          dot(g,tone(j%4?'#ffde5ccc':'#fff98ac9','#99aa6580'),x+19*k*a,y-17*k,6*k,1.4*k,-.47);
        }
      }
      for(let j=0;j<8;j++){
        const x=sx+118+rand()*186,y=323+rand()*70,R=7+rand()*9;
        trace(g,roof,[[x-R,y-R*.48],[x-R*.27,y-R*.37],[x,y],[x+R*.36,y-R*.52],[x+R,y-R*.61],[x+R*.36,y-R*.3],[x,y+3],[x-R*.4,y-R*.2]]);
      }speckle(g,w,h,19000);
    })}
    const view=new T.ShaderMaterial({uniforms:{sunrise:{value:panorama(false)},moonrise:{value:panorama(true)},t:{value:0},night:{value:0},dusk:{value:0}},
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform sampler2D sunrise,moonrise;uniform float t,night,dusk;
        void main(){vec2 p=v;float a=1.-smoothstep(.23,.405,p.y);
          ${silk?`p.x+=a*.006*sin(491.*p.y+31.*p.x+t*2.5);p.y+=a*.004*cos(p.x*45.+t*2.2+p.y*277.);`:
            `p.x+=a*.0023*sin(p.x*68.+t*1.8+17.*p.y);p.y+=a*.002*cos(p.x*56.+28.*p.y+t*2.1);`}
          vec3 c=texture2D(sunrise,p).rgb*vec3(1.42+.12*dusk,1.29-.31*dusk,1.15-.42*dusk);
          gl_FragColor=vec4(mix(c,texture2D(moonrise,p).rgb*1.2,night),1.);
          #include <colorspace_fragment>
        }`});
    const vista=new T.Mesh(new T.PlaneGeometry(10.8,4.8),view);vista.position.set(0,2.35,-4);scene.add(vista);
    motion.push((t,n,d)=>{view.uniforms.t.value=t;view.uniforms.night.value=n*n;view.uniforms.dusk.value=d});

    const hemi=new T.HemisphereLight(0xfff3df,0xffac7a),sun=new T.DirectionalLight(0xffe8a1),
      bounce=new T.DirectionalLight(0xffe5be);scene.add(sun,sun.target,hemi,bounce);bounce.position.set(3,4,5);
    sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.006;
    sun.shadow.bias=-.00019;sun.shadow.autoUpdate=false;
    Object.assign(sun.shadow.camera,{left:-4.7,right:4.7,bottom:-3.8,top:3.8,near:.1,far:18});sun.shadow.camera.updateProjectionMatrix();
    function point(x,y,z,c,power,range){const a=new T.PointLight(c,power,range,2);scene.add(a);a.position.set(x,y,z);return a}
    const fire=sides.map(s=>point(s*2.51,2.41,-1.08,0xff8428,2.7,4.61));
    const windowLight=point(-.528,2.69,-1.92,0xffdf8b,4.3,6),front=point(-.54,2.91,2.12,0xffdfaa,2.2,5);
    let lastHour=-5,shadowUntil=0,refresh=true;
    motion.push((t,n,d,h)=>{
      if(abs(h-lastHour)>.02||refresh||t<shadowUntil){
        sun.position.set(-2.12+sin(h*pi/12),4.15-d*.83,-4.38);sun.target.position.set(.45,0,1.54);
        sun.shadow.needsUpdate=true;refresh=t<shadowUntil;lastHour=h;
      }
      hemi.color.setHex(0xfff2de).lerp(col.setHex(0x99bcf0),n);hemi.groundColor.setHex(0xffccac).lerp(col.setHex(0x88606a),n);
      sun.color.setHex(0xffefc2).lerp(col.setHex(0xffaf53),d).lerp(col.setHex(0x8dbfff),n);
      windowLight.color.setHex(0xffdf9e).lerp(col.setHex(0xff9b48),d).lerp(col.setHex(0x63c9ff),n);
      hemi.intensity=1.35-.77*n;sun.intensity=3.66-2.4*n;bounce.intensity=.97-.54*n;
      windowLight.intensity=5.14-.76*n;front.intensity=2.07+1.14*n;
      fire.forEach((l,i)=>l.intensity=(3.04+n*2.52)*(1+.022*sin(4.3*t+i)));
    });
    const rays=new T.Mesh(new T.PlaneGeometry(4.46,4.65),new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{phase:{value:0},amount:{value:1}},
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform float phase,amount;
        void main(){float x=(v.x-.79+v.y*.53+.02*sin(phase*.36))/(1.23-v.y*.64);
          float bands=.42+.17*sin(x*31.)+.13*cos(x*54.)+.09*sin(122.*x);
          gl_FragColor=vec4(vec3(1.,.6,.19)*amount,exp(-x*x*16.)*sin(v.y*3.14159)*bands);}`
    }));rays.rotation.x=-.806;rays.position.set(.24,1.81,-.04);scene.add(rays);
    const dustGeo=new T.BufferGeometry(),dustData=Float32Array.from({length:369},(_,i)=>(rand()-.5)*[5.44,3.15,3.6][i%3]);
    dustGeo.setAttribute('position',new T.BufferAttribute(dustData,3));
    const dust=new T.Points(dustGeo,new T.PointsMaterial({map:soft,color:0xffcc65,transparent:true,depthWrite:false,size:.039,blending:T.AdditiveBlending}));
    scene.add(dust);motion.push((t,n,d)=>{
      rays.material.uniforms.phase.value=t;rays.material.uniforms.amount.value=(.29+d*.17)*(1-.96*n);
      dust.position.set(.35*sin(.26*t),2.16+.19*cos(.52*t),.12+.23*sin(.6*t));dust.material.opacity=.79-.33*n+.13*sin(t*2);
    });

    // Pegged beams, corbels and a plank floor continue beyond the default
    // view, including the pitch above the window on portrait screens.
    const trim=silk?pine:wine,post=silk?0x792321:0x76351e;
    box(walnut,0,-.142,2.32,10,.185,10);
    for(let i=-12;i<=12;i++){
      const x=.39*i;box(pick([0x9f512c,0xb56235,0x994426,0xa6582f]),x,-.061,2.26,.387,.121,9.63,wood,.009);
      for(const s of sides)for(let j=0;j<4;j++)cyl(walnut,x+.121*s,.001,-1.44+2.3*j,.011,.004,.011,clay,6);
    }
    box(walnut,0,4.981,2.16,10,.081,9.6,wood,0);
    for(let i=0;i<20;i++)box(i%3?walnut:post,0,4.88,-2.26+.47*i,10,.17,.47,wood,.003);
    for(let i=-9;i<=9;i++)box(post,.51*i,4.69,2.16,.091,.193,9.6);
    for(const z of [-2.19,.44,2.94,5.34]){
      box(walnut,0,4.504,z,10,.315,.37);box(trim,0,4.32,z,10,.086,.39);box(brass,0,4.28,z,10,.023,.39,metal);
      for(let i=-9;i<=9;i++){
        const x=.481*i;
        box(trim,x,4.494,z+.191,.446,.203,.02,clay,0);
        for(const s of sides)box(brass,x,4.49+s*.103,z+.206,.461,.016,.016,metal,0);
        for(const s of sides)for(const a of sides)rod(bamboo,[x,4.49+s*.089,z+.207],[x+.211*a,4.49,z+.207],.009,.009,metal,4);
        ball(brass,x,4.49,z+.216,.036,.038,.012,metal,7);
      }
    }
    for(const s of sides){
      box(walnut,4.044*s,2.413,-2.608,2.061,4.83,.124,wood,0);
      for(let j=0;j<14;j++){
        const y=j*.354+.177;box(j%2?post:cedar,4.84*s,y,2.18,.214,.35,9.67);
        box(j%2?post:cedar,4.044*s,y,-2.47,1.99,.35,.161);
      }
      for(const z of [-2.27,.43,2.95,5.26])box(walnut,4.673*s,2.43,z,.276,4.86,.298);
      box(post,3.066*s,2.39,-2.245,.284,4.78,.329);box(elm,3.066*s,2.36,-2.059,.096,4.72,.054);
      for(const y of [.51,3.13,3.227,3.94])box(brass,3.066*s,y,-2.239,.321,.046,.419,metal,.005);
      for(let j=0;j<4;j++){
        const x=s*(2.987-.104*j),y=3.204+j*.098;
        box(j%2?post:trim,x,y,-2.216,.452+j*.23,.111,.45);box(gold,x-s*(.205+.11*j),y,-1.986,.031,.093,.02,metal);
      }
      line(elm,[[3.05*s,2.406,-2.25],[2.87*s,2.97,-2.25],[2.39*s,3.386,-2.25],[1.82*s,3.546,-2.25]],.081,wood);
      line(brass,[[3.05*s,2.406,-2.161],[2.87*s,2.97,-2.161],[2.39*s,3.386,-2.161],[1.82*s,3.546,-2.161]],.013,metal);
    }
    for(let j=0;j<4;j++)box(post,0,3.734+.32*j,-2.4,6.15,.319,.21);
    box(walnut,0,3.641,-2.212,6.53,.298,.383);box(trim,0,3.523,-2.006,6.267,.121,.065);
    for(const y of [3.47,3.58])box(brass,0,y,-1.966,6.274,.017,.034,metal);
    box(post,0,.304,-2.32,6.07,.608,.22);box(elm,0,.657,-2.275,6.26,.123,.533);
    for(let j=-11;j<=11;j++)box(post,j*.261,.324,-2.189,.059,.621,.095);

    const lanternSkin=unlit(1.58,{map:texture(512,320,(g,w,h)=>{
      fill(g,gradient(g,0,h,'#920414','#f6170a','#ff641a','#ff9d29','#ff5011','#f3130e','#7c0310'),0,0,w,h);
      for(let j=0;j<44;j++)fill(g,'#71100b42',0,j*7.33,w,1.37);
      for(const y of [24,31,289,296])fill(g,'#ffc248',0,y,w,3);
      for(let i=0;i<16;i++)for(const s of sides){
        const y=160+s*119;trace(g,'#ffdc73',[[i*32,y],[i*32+16,y-s*27],[i*32+32,y]],2.4);
        dot(g,'#ffed8e',i*32+16,y-s*12,3);
      }speckle(g,w,h,8200);
    })});
    function tassel(){
      ball(jade,0,-.052,0,.043,.058,.043,lacquer);cyl(gold,0,-.113,0,.043,.052,.035,metal,16);
      for(let j=0;j<13;j++){
        const a=j*2.4;rod(j%4?red:scarlet,[.024*cos(a),-.139,.024*sin(a)],[.049*cos(a),-.406+rand()*.031,.049*sin(a)],.008,.014,clay,5);
      }
    }
    function lantern(x,y,z,k){
      at(x,y,z,0,()=>{
        rod(wine,[0,.25,0],[0,2.5,0],.014);
        const profile=u=>[.136+.219*sin(u*pi)**.56,(u-.5)*.605];
        turn(0xffffff,samples(30,profile),lanternSkin);
        for(let j=0;j<12;j++){
          const a=tau*j/12;line(0xac3214,samples(18,u=>{const [r,h]=profile(u);return [r*cos(a),h,r*sin(a)]}),.006,clay,18);
        }
        for(const s of sides){
          cyl(wine,0,s*.315,0,.161,.059);ring(gold,0,s*.298,0,.177,.014);ring(gold,0,s*.34,0,.161,.01);
          cyl(brass,0,s*.376,0,.077,.061,.075,metal);
        }
        at(0,-.411,0,0,tassel);halo(0,0,.361,1.54,1.25,0xb22c08);
      },0,0,k);
    }
    for(const s of sides){
      lantern(s*2.67,2.839,-1.322,1.04);lantern(s*1.627,4.01,.426,.78);
    }
    const braid=finish({side:T.DoubleSide,map:texture(1024,256,(g,w,h)=>{
      fill(g,gradient(g,0,h,'#64001b','#ea121b','#b0071a','#ff3422','#98041b'),0,0,w,h);
      for(let i=0;i<32;i++){
        const x=i*32;blossom(g,x+16,186,14,'#ffbe58');blossom(g,x,58,20,'#ff8c4955');
        trace(g,'#ffb54b',[[x,194],[x,207],[x+24,207],[x+24,197],[x+11,197]],3);
      }
      for(const y of [156,161,215,221,239])fill(g,'#ffca56',0,y,w,4);
      for(let i=0;i<w;i+=3)fill(g,'#ffedcd1a',i,0,1,h);speckle(g,w,h,21000);
    })});
    for(const s of sides){
      // Swags dip toward the corners, keeping the centre of the sunrise open.
      surface(0xffffff,72,12,(u,v)=>[s*(.015+3.14*u),3.87-.36*v-(.53+.08*v)*sin(pi*u)**.7*u**.32,
        -1.93+.12*sin(3*v)+(.021+.022*v)*sin(37*u+v*4)],braid);
      at(s*2.94,3.475,-1.74,0,()=>{
        for(let j=0;j<12;j++)at(0,0,0,j*.54,()=>ball(j%2?red:scarlet,.11,0,0,.135,.163,.061,lacquer));
        ball(red,0,0,.116,.18,.16,.149,lacquer);at(0,-.169,0,0,tassel);
      });
    }
    // A rush mat, vermilion binding and a continuous key border. This part of
    // the floor also comes into view when the visitor leans down over a tool.
    const mat=finish({map:texture(1024,512,(g,w,h)=>{
      const rim=silk?'#731022':'#811813',ground=silk?'#ad1527':'#c7893c';
      fill(g,ground,0,0,w,h);
      for(const [v,c,b] of [[0,rim,55],[4,'#efac46',4],[11,'#ffcc69',1],[42,'#ffcc69',1],[47,'#f8b954',3]]){
        g.strokeStyle=c;g.lineWidth=b;g.strokeRect(v+b/2,v+b/2,w-2*v-b,h-2*v-b);
      }
      for(let j=0;j<4;j++){
        const n=j%2?14:30;
        for(let i=0;i<n;i++){
          const x=32*i+32;
          trace(g,'#f5b855',[[x,37],[x,17],[x+23,17],[x+23,31],[x+9,31],[x+9,25],[x+16,25]],2.9);
        }
        g.translate(j%2?h:w,0);g.rotate(pi/2);
      }
      for(let i=0;i<5;i++)for(let j=0;j<15;j++){
        const x=j*60+92,y=i*78+98;
        blossom(g,x,y,20,silk?'#f7994c7d':'#8c34084a');
        trace(g,silk?'#ec8f5794':'#8c3f123b',[[x-29,y],[x,y-38],[x+29,y],[x,y+38],[x-29,y]],2);
      }
      for(let i=0;i<w;i+=3)fill(g,'#fff0ce30',i,0,1,h);
      for(let j=0;j<h;j+=6)fill(g,'#340d1731',0,j,w,2);speckle(g,w,h,54000);
    })});
    card(mat,0,.003,2.485,3.86,1.937,0xffffff,true);
    for(let j=0;j<97;j++)rod(j%3?bamboo:red,[(j-48)*.039,.009,3.45],[(j-48)*.039+rand()*.026,.008,3.58+rand()*.065],.011,.013,clay,4);
    function basket(r,h){
      cyl(cedar,0,h*.46,0,r*.72,.92*h,r*.97,wood,32);
      for(let j=0;j<32;j++){
        const a=tau*j/32;
        rod(j%2?elm:bamboo,[.734*r*cos(a),0,.734*r*sin(a)],[r*cos(a),h,r*sin(a)],.016,.019,clay,5);
      }
      const rows=max(4,Math.round(h/.042));
      for(let j=0;j<rows;j++){
        const u=j/rows;ring(j%3?0xd4883a:elm,0,h*u,0,r*(.772+.246*u),h*.47/rows,clay,true,32);
      }
      cyl(walnut,0,h-.034,0,r*.972,.006,r*.972,clay,32);ring(straw,0,h,0,r,.028,clay,true,48);
      for(let j=0;j<16;j++)at(0,h,0,j*pi/8,()=>rod(j%4?cedar:red,[0,-.05,r+.028],[0,.019,r+.02],.012));
    }
    if(!silk){
      const stone=finish({roughness:.92,map:texture(512,256,(g,w,h)=>{
        fill(g,'#e4dfd7',0,0,w,h);
        for(let i=0;i<19000;i++){
          const r=.2+rand()**2*2;dot(g,pick(['#29204440','#ffefddc9','#463f415c','#fff9f277']),rand()*w,rand()*h,r,r*.72);
        }speckle(g,w,h,13000);
      },true)});
      const harvest=finish({map:texture(384,384,(g,w,h)=>{
        fill(g,'#bd0013',0,0,w,h);g.translate(w/2,h/2);g.scale(1.39,1.39);
        for(const r of [122,113]){g.strokeStyle='#ffbc4c';g.lineWidth=r===122?5:2;g.strokeRect(-r,-r,2*r,2*r)}
        for(let i=0;i<4;i++){
          g.rotate(pi/2);blossom(g,95,95,15,'#ffdb76');trace(g,'#ffc856',[[103,68],[103,13],[98,13],[98,54],[92,54],[92,0]],3);
        }
        g.rotate(pi/4);g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffdd71';g.font='bold 145px KaiTi, STKaiti, serif';g.fillText('丰',0,11);
      }),transparent:false});
      const grainColors=[0xf6a524,0xffce51,0xffed93,0xe68c1c,0xffdb66],riceColors=[0xffedc6,0xf4d59c,0xfffcdd,0xffe6ac];
      // The same kernel goes into a vertex-coloured static batch and into
      // moving streams, where instanceColor alone supplies the tint.
      const kernel=new T.SphereGeometry(1,5,3).scale(.029,.012,.012),flowMaterial=finish({vertexColors:false,roughness:.52});
      function heap(r,h,white=false,count=270){
        const colors=white?riceColors:grainColors;
        ball(white?ivory:0xffb428,0,0,0,r,h,r,clay,30);
        for(let j=0;j<count;j++){
          const a=j*2.4,u=sqrt(rand()),x=r*u*cos(a),z=r*u*sin(a),y=h*sqrt(1-u*u);
          at(x,y+.006,z,rand()*pi,()=>put(pick(colors),kernel),rand()-.5);
        }
      }
      function cascade(white,count){
        const mesh=new T.InstancedMesh(kernel,flowMaterial,count),o=new T.Object3D();mesh.frustumCulled=false;scene.add(mesh);
        const grains=Array.from({length:count},(_,i)=>{
          mesh.setColorAt(i,col.set(pick(white?riceColors:grainColors)));
          return [rand(),rand()-.5,rand()-.5,rand()];
        });
        return (age,duration,fall,place)=>{
          mesh.visible=age>0&&age<duration+fall;if(!mesh.visible)return;
          let j=0;
          for(const [offset,a,b,q] of grains){
            const u=(offset+age/fall)%1,birth=age-u*fall;
            if(birth<0||birth>duration)continue;
            const i=grains.length*offset;
            place(o.position,u,a,b,q);o.rotation.set(i+u*4,i*2.14-u*9,i+u*3);o.updateMatrix();mesh.setMatrixAt(j++,o.matrix);
          }
          mesh.count=j;mesh.instanceMatrix.needsUpdate=true;
        };
      }
      // Hand quern. The upper millstone, bent ash handle and inlet turn as
      // one. The lower bed and its lip channel the husked rice into the tray.
      const millZ=.34;
      let stoneHead,rice,grind=-20,grindAngle=0;
      at(0,0,millZ,0,()=>{
        shadow(0,.006,0,3.66,2.95);
        for(const s of sides)for(const j of sides){
          const x=.478*s,z=.41*j;
          rod(cedar,[x*1.19,.034,z*1.2],[x,.728,z],.098,.083,wood,12);
          cyl(walnut,x*1.18,.081,z*1.19,.119,.106,.114,wood,12);
          rod(brass,[x*1.16,.16,z*1.15],[x*1.15,.223,z*1.14],.107,.107,metal,12);
        }
        for(const s of sides){
          box(walnut,0,.49,s*.443,1.27,.18,.113);box(elm,0,.51,s*.504,1.16,.04,.017);
          box(post,s*.496,.28,0,.117,.098,1.13);
        }
        cyl(walnut,0,.63,0,.775,.174,.845,wood,56);ring(brass,0,.654,0,.801,.022);
        cyl(elm,0,.733,0,.89,.097,.89,wood,64);ring(bamboo,0,.779,0,.868,.02,clay,true,60);
        cyl(0x887775,0,.863,0,.863,.156,.883,stone,64);cyl(0xaca292,0,.951,0,.871,.051,.866,stone,64);
        line(0x9f9989,samples(76,u=>{const a=.187+(tau-.374)*u;return [.837*sin(a),.994,.837*cos(a)]}),.05,stone,76);
        cyl(0x968676,0,1.052,0,.654,.22,.646,stone,64);ring(ink,0,1.16,0,.63,.018,clay,true,64);
        for(let i=0;i<116;i++){
          const a=i*2.4,r=.679+rand()*.11;at(r*cos(a),.987+rand()*.022,r*sin(a),rand()*pi,()=>put(pick(riceColors),kernel));
        }
        at(0,.965,.95,0,()=>{
          box(elm,0,0,0,.304,.052,.459);for(const s of sides)box(bamboo,s*.145,.048,0,.038,.094,.45);
        },0,.32);
        stoneHead=pivot(0,1.176,0,()=>{
          turn(0xc6bba4,[[0,0],[.595,0],[.641,.033],[.648,.254],[.618,.304],[.478,.321],[0,.319]],stone,72);
          for(let i=0;i<44;i++)at(0,0,0,tau*i/44,()=>{
            rod(0x918478,[-.021,.041,.644],[.023,.25,.649],.011,.011,stone,5);
            rod(0x927d6e,[0,.305,.588],[.089,.32,.327],.009,.006,stone,5);
          });
          ring(0xb09f89,0,.319,0,.486,.009,stone,true,56);
          for(const y of [.043,.232])ring(0x795141,0,y,0,.65,.012,metal,true,64);
          cyl(0x542c22,0,.332,0,.161,.04,.169,wood);ring(brass,0,.355,0,.164,.012);
          at(0,.366,0,0,()=>heap(.159,.056,false,54));
          at(.135,.344,-.41,0,()=>{cyl(brass,0,.023,0,.067,.069,.059,metal);ball(ink,0,.058,0,.047,.013,.047)});
          box(cedar,-.648,.159,0,.613,.118,.122,wood,.023);
          for(const x of [-.767,-.8,-.833])box(brass,x,.159,0,.017,.126,.132,metal,.004);
          at(-.899,.102,0,0,()=>{
            turn(elm,[[.047,0],[.076,.027],[.061,.11],[.078,.151],[.061,.184],[.048,.355],[.073,.451],[.073,.512],[.042,.541],[0,.549]],wood,22);
            for(const y of [.157,.455])ring(gold,0,y,0,.074,.009);
            cyl(red,0,.255,0,.057,.143,.052,lacquer,18);
          });
        });
        shadow(0,.009,1.33,1.67,1.27);
        at(0,0,1.33,0,()=>{basket(.496,.415);rice=pivot(0,.403,0,()=>heap(.466,.198,true,358))});
      });
      const riceFlow=cascade(true,128);
      action('millstone','推磨碾米',[0,1.364,.64],[stoneHead,region(0,1.054,.34,1.46,.716,1.44),region(0,.33,1.67,.936,.621,.92)],t=>{
        grindAngle=stoneHead.rotation.y;grind=t;
      });
      motion.push(t=>{
        const a=t-grind,u=ease(a/3.14);stoneHead.rotation.y=grindAngle+tau*2*u;
        if(grind<0)stoneHead.rotation.y=.68;
        const q=grind<0?.32:ease((a-.39)/2.38);rice.scale.y=.36+.74*q;rice.position.y=.41+.024*q;
        riceFlow(a-.305,2.19,.551,(p,v,b,c)=>{
          const ramp=sat(v/.398),drop=sat((v-.398)/.602);
          p.set(b*(.162+.121*drop),1.049-.133*ramp-.128*drop-(.327-.102*q)*drop*drop,
            millZ+.799+.341*ramp+.143*drop+.111*c);
        });
      });
      // Coopered bin on a four-post stand, with a sliding brass sluice.
      const bx=-1.875,bz=-.342;
      let gate,grain,release=-20;
      at(bx,0,bz,0,()=>{
        shadow(0,.006,0,2.84,3.1);
        for(const s of sides){
          for(const q of sides){
            box(post,s*.441,.705,q*.437,.121,1.41,.124);box(brass,s*.441,.189,q*.437,.145,.056,.151,metal);
          }
          box(elm,s*.44,.311,0,.093,.132,1.13);box(cedar,s*.44,1.149,0,.165,.174,1.341);
        }
        box(walnut,0,.508,.393,1.054,.143,.087);
        turn(post,[[0,.987],[.194,.987],[.606,1.352],[.689,2.223],[.638,2.218],[.621,2.083],[0,2.071]],wood,48);
        for(let i=0;i<32;i++)at(0,0,0,i*tau/32,()=>{
          at(0,1.784,.642,0,()=>box(pick([0x9e4e1f,0xb05921,0xd3782e,0xb05c21]),0,0,0,.124,.921,.066),0,.094);
          for(const y of [1.424,2.084])ball(brass,0,y,y<1.6?.669:.726,.019,.019,.017,metal,7);
        });
        for(const [y,r] of [[1.322,.645],[1.422,.663],[2.084,.721],[2.231,.732]]){
          cyl(walnut,0,y,0,r,.079,r,wood,48);ring(brass,0,y+.037,0,r,.009);ring(gold,0,y-.034,0,r,.008);
        }
        at(0,2.244,0,0,()=>heap(.656,.191,false,448));
        at(0,1.755,.699,0,()=>{
          box(wine,0,0,0,.511,.511,.033,lacquer);card(harvest,0,0,.019,.506,.506);
        },pi/4);
        box(ink,0,1.199,.599,.423,.272,.141);
        at(0,1.113,.747,0,()=>{
          box(elm,0,0,0,.435,.07,.461);for(const s of sides)box(cedar,s*.207,.061,0,.054,.162,.463);
        },0,.369);
        gate=pivot(0,1.239,.698,()=>{
          box(brass,0,0,0,.381,.226,.063,metal);box(red,0,0,.042,.316,.168,.029,lacquer);
          for(const s of sides)rod(gold,[s*.112,0,.037],[s*.112,0,.148],.022,.023,metal);
          rod(gold,[-.159,0,.148],[.159,0,.148],.036,.036,metal,14);
        });
        shadow(0,.011,1.1,1.845,1.558);
        at(0,0,1.11,0,()=>{basket(.544,.564);grain=pivot(0,.542,0,()=>heap(.517,.241,false,362))});
      });
      const yellowFlow=cascade(false,150);
      action('sluice','开仓放谷',[bx,1.22,bz+.836],[gate,region(bx,1.695,bz,1.31,1.37,1.27),region(bx,.377,bz+1.11,1.029,.721,.96)],t=>release=t);
      motion.push(t=>{
        const a=t-release,u=release<0?.16:ease((a-.233)/2.34);
        gate.position.y=1.239+.248*ease(a/.412)*(1-ease((a-2.302)/.4));
        grain.scale.y=.107+.903*u;grain.position.y=.544+.042*u;
        yellowFlow(a-.182,2.246,.512,(p,v,b,c,q)=>{
          const k=sat(v/.44),drop=sat((v-.44)/.56);
          p.set(bx+b*(.266+.15*drop),1.198-.154*k-.048*drop-(.443-.231*u)*drop**2+.056*q,bz+.734+.256*k+.164*drop+.109*c);
        });
      });
      // A silk-sailed winnowing wheel. The blade camber and the rolled hems
      // turn about the axle, while a second stream blows the husks sideways.
      const fx=1.858,fz=-.19,fy=1.648;
      let wheel,fan=-20,turnFrom=0;
      at(fx,0,fz,0,()=>{
        shadow(0,.006,.02,2.58,2.33);
        for(const s of sides){
          box(cedar,s*.51,.08,-.242,.189,.151,1.039);rod(post,[s*.504,.131,-.25],[0,fy,-.25],.083,.068,wood,12);
          rod(bamboo,[s*.504,.131,-.181],[0,fy,-.182],.013);
        }
        box(walnut,0,.514,-.25,.921,.114,.126);box(cedar,0,1.125,-.25,.19,1.485,.18);
        rod(brass,[0,fy,-.5],[0,fy,.122],.094,.086,metal,20);
        wheel=pivot(0,fy,0,()=>{
          ring(elm,0,0,-.046,.797,.034,wood,false,76);ring(gold,0,0,-.017,.797,.01,metal,false,76);
          for(let i=0;i<8;i++)at(0,0,0,0,()=>{
            const blade=(u,v)=>{
              const r=.134+.646*u,a=v*(.68-.064*u)-.286*u;
              return [r*sin(a),r*cos(a),.049+.103*sin(pi*v)*sin(pi*u)-.122*v*u];
            };
            rod(elm,[0,0,0],[-.234,.797,-.023],.026,.022,wood);
            surface(i%2?0xffbd36:scarlet,11,8,blade,thin);
            for(const v of [.02,.867,.953])line(i%2?red:ivory,samples(12,u=>blade(u,v)),v===.02?.011:.007,clay,14);
            line(gold,samples(12,u=>blade(.973,u)),.01,metal,14);
            ball(gold,-.225,.766,.013,.029,.029,.021,metal,8);
          },i*pi/4);
          for(const [c,z,r,m] of [[post,.079,.199,wood],[gold,.137,.172,metal],[wine,.172,.147,lacquer],[gold,.19,.073,metal]])rod(c,[0,0,z-.069],[0,0,z],r,r,m,32);
          for(let j=0;j<8;j++)ball(gold,.119*cos(j*pi/4),.119*sin(j*pi/4),.175,.014,.014,.013,metal,8);
          rod(brass,[0,0,.204],[.276,.087,.204],.036,.024,metal);rod(cedar,[.276,.087,.201],[.276,.087,.376],.049,.037,wood,16);
          ball(gold,.276,.087,.379,.038,.038,.031,metal);
        });
        shadow(0,.007,.969,1.984,1.657);
        at(0,.017,.9,0,()=>{
          cyl(cedar,0,.219,0,.352,.407,.276,wood,16);ring(brass,0,.044,0,.347,.021);
          at(0,.411,0,0,()=>{basket(.568,.154);at(0,.157,0,0,()=>heap(.529,.121,false,254))},0,.139);
        });
      });
      const gust=cascade(false,119);
      action('winnow','摇风车',[fx,fy,fz+.189],[new T.Sphere(new V(fx,fy,fz),.82),region(fx,.488,.681,1.03,.604,1.037)],t=>{turnFrom=wheel.rotation.z;fan=t});
      motion.push(t=>{
        const a=t-fan;
        wheel.rotation.z=turnFrom-4.63*tau*ease(a/3.29);
        if(fan<0)wheel.rotation.z=.12;
        gust(a-.221,2.103,.892,(p,v,b,c,q)=>p.set(fx+b*.516+(.517+q*.42)*v,.651+(.211+q*.649)*sin(pi*v)-.231*v,.711+.642*c+.771*v));
      });
      // Harvest bundles. The tapered pepper pods curl out from the central
      // rope; each calyx follows the tangent of its fruit.
      function chilliBraid(x,y,z,k){
        at(x,y,z,0,()=>{
          line(red,[[-.085,.631,0],[.015,.556,0],[.089,.302,0],[0,0,0],[.015,-1.6,0]],.018);
          for(const s of sides)line(scarlet,[[0,.048,0],[s*.124,.161,0],[s*.201,.145,0],[s*.193,.046,0],[s*.092,.042,0],[0,.047,0],[s*.081,-.185,.067]],.024);
          for(let j=0;j<19;j++){
            const a=2.4*j,reach=.108+.157*rand();
            at(.024*cos(a),-.077*j,.024*sin(a),a,()=>{
              const center=u=>[reach*(sin(2.27*u)-.37*u**4),-.293*u,.063*sin(pi*u)];
              rod(0x67802f,[0,0,0],center(.237),.012,.034,clay,7);
              const geo=new T.TubeGeometry(new T.CatmullRomCurve3(samples(11,u=>vec(center(.194+.806*u)))),8,1,6);
              const p=geo.attributes.position,curve=geo.parameters.path;
              for(let i=0;i<=8;i++){
                const u=i/8,b=curve.getPointAt(u),r=.003+.055*(1-u**1.4)*(.47+.53*sat(u/.195));
                for(let v=0;v<7;v++){
                  const id=i*7+v;pt.fromBufferAttribute(p,id).sub(b).multiplyScalar(r).add(b);p.setXYZ(id,pt.x,pt.y,pt.z);
                }
              }
              geo.computeVertexNormals();put(pick([0xd2030a,0xf5110a,0xff2d0b,0xc5000a]),geo,0,0,0,lacquer);
            });
          }
          at(.014,-1.54,0,0,tassel);
        },0,0,k);
      }
      for(const s of sides){
        chilliBraid(3.22*s,3.216,-.942,.973);chilliBraid(3.54*s,2.788,-1.072,.861);
        chilliBraid(1.662*s,3.391,-1.945,.541);
      }
      function sheaf(x,z,k){
        at(x,0,z,0,()=>{
          shadow(0,.007,0,1.498,1.41);
          for(let j=0;j<26;j++){
            const a=j*2.4,r=.24+rand()*.272,h=1.03+rand()*.261,c=pick([0xcca124,0xe4aa33,0xa68c1f,0xffcf53]);
            at(0,0,0,a,()=>{
              rod(c,[.53*r,.02,0],[r*.274,.473,0],.022,.015,clay,5);
              rod(c,[r*.274,.47,0],[r*.458,h,0],.016,.009,clay,5);
              const ear=u=>[r*(.458+.749*u),h+.18*sin(pi*u)-.073*u,0];
              line(gold,samples(6,ear),.006,clay,6);
              for(let i=0;i<9;i++){
                const [x,y]=ear(i/9);at(x,y-.021,.016*(i%2?1:-1),0,()=>put(pick(grainColors),kernel),-.839-i*.053);
              }
              if(j%2===0)surface(c,2,6,(u,v)=>[r*(.303+.975*v),.53+.49*sin(v*2.35),.064*(u-.5)*sin(pi*v)]);
            });
          }
          for(let j=0;j<5;j++)ring(j%2?scarlet:red,0,.434+j*.028,0,.164,.021,clay,true,22);
          for(const s of sides)line(red,[[0,.493,.138],[s*.193,.587,.151],[s*.161,.456,.171],[0,.493,.139],[s*.235,.219,.212]],.021);
        },0,0,k);
      }
      sheaf(-2.932,.299,1.082);sheaf(2.952,.215,1.04);sheaf(-1.106,-1.543,1.12);sheaf(1.198,-1.581,.98);
      // Iron sickle with a hollow-ground edge, and the turned teeth of a rake.
      at(2.889,.02,-.525,-.145,()=>{
        rod(elm,[0,0,0],[0,2.099,0],.045,.031,wood,12);
        for(let i=0;i<9;i++)ring(i%3?red:brass,0,1.619+.022*i,0,.043,.011,clay,true,14);
        rod(ink,[0,1.99,0],[0,2.209,0],.054,.052,lacquer,14);
        const blade=(u,v)=>[-.851*sin(u*1.742)+.049*u,.02+2.09+.296*sin(u*pi)-.225*u+v*(1-u)*.183,.047*v];
        surface(0x61737a,27,4,blade,thin);line(ivory,samples(29,u=>blade(u,0)),.011,metal,29);
        line(ink,samples(29,u=>blade(u,1)),.014,lacquer,29);
      },-.229,-.118);
      at(-3.164,.029,-.328,.055,()=>{
        rod(bamboo,[0,0,0],[0,2.253,0],.039,.044,wood,12);
        box(cedar,0,2.236,0,.859,.126,.104);
        for(let j=-4;j<=4;j++){
          const x=j*.093;rod(0x796c56,[x,2.265,0],[x,2.456,.113],.021,.006,metal);
        }
        for(let j=0;j<9;j++)ring(j%2?red:wine,0,1.177+.026*j,0,.045,.014,clay,true,14);
      },-.153,-.049);
      // Seed spilled across the floor and curved gourds along the threshing mat.
      for(let i=0;i<195;i++){
        const x=rand()*4.3-2.15,z=.94+rand()*1.518;
        at(x,.019,z,rand()*pi,()=>put(pick(grainColors),kernel));
      }
      function pumpkin(x,z,k){
        at(x,0,z,rand(),()=>{
          shadow(0,.004,0,.992,.88);
          for(let i=0;i<11;i++)at(0,0,0,i*tau/11,()=>ball(i%2?0xe76a0b:0xff8411,0,.216,.148,.122,.222,.163,lacquer,10));
          line(0x637237,[[0,.352,0],[.028,.491,-.012],[-.033,.552,.033]],.031,clay,8);
          surface(0x548033,2,6,(u,v)=>[-.327*v,.47+.063*sin(pi*v)-.124*v,.22*(u-.5)*sin(pi*v)+.032*u]);
        },0,0,k);
      }
      pumpkin(-2.609,1.042,1.18);pumpkin(-2.333,1.579,.775);pumpkin(-1.093,1.522,.889);
      pumpkin(2.607,1.136,1.08);pumpkin(1.366,1.375,1.013);pumpkin(1.024,1.532,.673);
      // A pearwood scoop and the neck of a sack tied with red twine.
      at(.628,.017,2.317,-.604,()=>{
        shadow(0,0,0,1.478,.494);box(elm,-.058,.051,0,.424,.062,.309,wood,.027);
        for(const s of sides)box(bamboo,-.059,.097,.136*s,.448,.141,.039);
        box(cedar,.153,.109,0,.046,.137,.292);rod(cedar,[.131,.134,0],[.596,.19,0],.038,.052,wood,14);
        for(let i=0;i<5;i++)rod(i%2?red:gold,[.464+i*.021,.174+i*.002,0],[.484+i*.021,.176+i*.002,0],.053,.053,clay,12);
        for(let j=0;j<63;j++)at(rand()*.323-.222,.089+rand()*.061,.203*rand()-.102,rand()*pi,()=>put(pick(grainColors),kernel));
      });
      at(-1.423,.011,2.338,-.087,()=>{
        shadow(0,0,0,1.3,1.286);
        turn(0xe6ac62,[[0,0],[.242,0],[.344,.076],[.359,.197],[.307,.415],[.152,.52],[.113,.579],[.173,.688],[.164,.689],[.124,.611],[0,.59]],wood,26);
        for(let j=0;j<4;j++)ring(j%2?red:scarlet,0,.552+.012*j,0,.135,.013,clay,true,20);
        for(const s of sides)line(red,[[0,.573,.132],[.147*s,.655,.142],[.143*s,.564,.144],[0,.561,.141],[.161*s,.364,.279]],.018);
      });
    }else{
      // A circular garden opening, with an openwork lattice in the spandrels.
      const paper=unlit(1,{map:texture(512,512,(g,w,h)=>{
        fill(g,gradient(g,0,h,'#f9bf69','#ffe3a0','#e09657'),0,0,w,h);speckle(g,w,h,30000);
      })});
      const edge=samples(144,t=>[2.425*cos(t*tau)-.19,2.077+1.574*sin(t*tau)]);
      const panel=new T.Shape([[-3.08,.55],[3.08,.55],[3.08,3.671],[-3.08,3.671]].map(p=>new T.Vector2(...p)));
      panel.holes.push(new T.Path(edge.map(p=>new T.Vector2(...p))));
      put(0xffffff,new T.ShapeGeometry(panel),0,0,-2.417,paper);
      for(const [f,r,c,z,m] of [[1.033,.115,walnut,-2.324,wood],[1.04,.053,cedar,-2.216,wood],[1.08,.013,gold,-2.183,metal],[.987,.031,pine,-2.221,clay],[.977,.011,gold,-2.192,metal]]){
        line(c,edge.map(([x,y])=>[(x+.19)*f-.19,(y-2.077)*f+2.077,z]),r,m,146);
      }
      for(const s of sides)for(let j=0;j<9;j++){
        const x=1.187+j*.22,y=1.574*sqrt(max(0,1-(x/2.425)**2));
        for(const d of sides)box(cedar,s*x-.19,2.077+d*(1.59+y)*.5,-2.363,.034,1.59-y,.053,wood,0);
      }
      for(const s of sides)for(let j=-6;j<=6;j++){
        const y=j*.219,x=sqrt(1-(y/1.574)**2)*2.425;
        box(cedar,s*(3.15+x)*.5-.19,2.077+y,-2.365,3.15-x,.037,.053,wood,0);
      }
      const boat=pivot(0,1.467,-3.721,()=>{
        for(const s of sides){
          surface(pine,18,2,(u,v)=>{const x=u*2-1;return [.608*x,(.156+.123*x**4)*v,.126*s*(1-x**4)*v]});
          line(bamboo,samples(20,u=>{const x=2*u-1;return [.608*x,.152+.128*x**4,s*.126*(1-x**4)]}),.013,clay,20);
        }
        surface(ink,5,16,(u,v)=>[-.341+.518*u,.15+.211*sin(v*pi),.133*cos(v*pi)]);
        for(let j=0;j<6;j++)line(elm,samples(10,v=>[-.341+.103*j,.15+.211*sin(v*pi),.133*cos(v*pi)]),.009,clay,11);
        rod(cedar,[.267,.16,0],[.267,.54,0],.013);rod(cedar,[.267,.54,0],[.4,.54,0],.012);
        ball(scarlet,.389,.466,0,.055,.07,.061,lit);halo(.385,.46,.065,.29);
        for(let j=0;j<21;j++)card(glow,rand()-.5,-rand()*.115,0,.06+rand()*.23,.014,ivory);
      });
      motion.push((t,n)=>{
        boat.position.set(.06+.97*sin(.119*t),1.532+.016*sin(2.44*t),-3.721);boat.rotation.z=.016*sin(t*2.1);
        paper.color.setRGB(1.11-.93*n,.95-.75*n,.83-.52*n);
      });

      // Brocade repeat. The green channel masks the gold thread. The
      // coloured ground can be re-dyed without tinting the couched embroidery.
      const figured=texture(1024,1024,(g,w,h)=>{
        const yellow='#ffcd5b',pale='#fff2ab',deep='#c87522',ground='#a10c1c';
        fill(g,gradient(g,0,h,'#ac031f','#e60618','#ff2816','#c9051a','#97001c'),0,0,w,h);
        for(let i=-1;i<18;i++)for(let j=-1;j<17;j++){
          const x=i*64+32*(j%2),y=j*67;blossom(g,x,y,18,'#ff88402c');
          trace(g,'#ff8b482d',[[x,y-33],[x+32,y],[x,y+33],[x-32,y],[x,y-33]],2);
        }
        const sunY=436;
        for(let j=0;j<55;j++){
          const a=tau*j/55,dx=cos(a),dy=sin(a),r=157+163*(.5+.5*cos(2*j));
          trace(g,j%3?'#ffb23999':yellow,[[512+134*dx-4*dy,sunY+134*dy+4*dx],[512+r*dx,sunY+r*dy],[512+134*dx+4*dy,sunY+134*dy-4*dx]]);
          dot(g,yellow,512+(r+10)*dx,sunY+(r+10)*dy,3);
        }
        for(const [r,c] of [[125,pale],[119,ground],[108,yellow],[102,deep],[99,gradient(g,346,539,'#fff8af','#ffc146','#ff7120')]])dot(g,c,512,sunY,r);
        for(let j=-8;j<=8;j++){
          const y=j*11;fill(g,'#fffcb455',512-sqrt(97**2-y*y),sunY+y,2*sqrt(97**2-y*y),2.2);
        }
        function cloud(x,y,k){
          g.save();g.translate(x,y);g.scale(k,k);
          function scroll(a,b,r){
            const pts=samples(54,u=>{const t=u*9.42,radius=r*(1-.87*u);return [a+radius*sin(t),b+radius*cos(t)]});
            trace(g,yellow,pts,6);trace(g,pale,pts,2);
          }
          scroll(-45,-24,24);scroll(12,-41,41);scroll(65,-19,19);
          for(let i=0;i<3;i++)trace(g,i?yellow:pale,[[-158+45*i,i*9],[140-i*46,i*9]],i===1?6:3);
          g.restore();
        }
        cloud(239,262,.77);cloud(761,197,.74);cloud(710,443,1.12);cloud(317,391,.73);
        for(let i=0;i<4;i++){
          const ridge=samples(200,u=>[82+860*u,496+69*i+(61+15*i)*sin(8.1*u+i*2)+31*sin(u*26+i)+6*sin(u*101+i)]);
          trace(g,['#f85b20','#bc0417','#e82b19','#95041c'][i],[[82,919],...ridge,[942,919]]);
          trace(g,yellow,ridge,7);trace(g,pale,ridge,2.5);
          for(let j=1;j<4;j++)trace(g,j===1?yellow:deep,ridge.map(([x,y])=>[x,y+j*10]),2.8);
        }
        for(let row=0;row<4;row++)for(let i=-1;i<10;i++){
          const x=i*104+(row%2)*52+54,y=784+row*37;
          for(let r=9;r<=52;r+=11)trace(g,r===42?pale:yellow,samples(24,u=>[x-r*cos(pi*u),y-r*sin(pi*u)]),3.5);
        }
        cloud(355,673,.96);cloud(747,756,.72);cloud(595,570,.56);
        function crane(x,y,k,roll){
          g.save();g.translate(x,y);g.rotate(roll);g.scale(k,k);
          trace(g,pale,[[-145,24],[-68,18],[-12,1],[36,5],[87,-18],[107,-16]],6);
          dot(g,pale,0,0,55,13,-.17);dot(g,pale,96,-17,13,9);dot(g,ground,96,-21,5,4);
          trace(g,yellow,[[107,-19],[142,-11],[106,-13]]);
          for(const s of sides)for(let i=0;i<8;i++){
            const r=97-i*9;
            trace(g,i%2?pale:yellow,[[31-i*6,1],[1-i*6,-51*s],[-r,-102*s+i*9*s],[-r+16,-68*s+i*7*s],[-19-i*6,-5*s]]);
          }g.restore();
        }
        crane(290,512,.87,-.28);crane(708,317,.631,-.21);
        for(const s of sides){
          g.save();if(s>0){g.translate(w,0);g.scale(-1,1)}
          fill(g,'#79001a',0,0,87,h);
          for(const x of [6,17,24,71,78,86])fill(g,x%2?yellow:pale,x,0,x===17?5:3,h);
          for(let j=0;j<16;j++){
            const y=j*64;blossom(g,48,y+32,15,yellow);trace(g,pale,[[48,y],[25,y+32],[48,y+64],[71,y+32],[48,y]],3);
          }
          g.restore();
        }
        for(const y of [0,913]){
          fill(g,'#92051a',87,y,850,111);for(const v of [6,18,90,101])fill(g,yellow,86,y+v,852,4);
          for(let j=0;j<16;j++){
            const x=87+53*j;blossom(g,x+27,y+54,22,pale);trace(g,yellow,[[x,y+25],[x+52,y+25],[x+52,y+84],[x,y+84],[x,y+25]],3.2);
          }
        }
        for(let i=0;i<w;i+=3){fill(g,'#fff2cc21',i,0,1,h);fill(g,'#51132b29',0,i,w,1)}
        speckle(g,w,h,51000);
      },true);
      const palette=[0xf61323,0x00b7a7,0xff8332,0x8353db,0xee3b89],dye={value:new C(palette[0])},shimmer={value:0};
      function fabric(map,recolor){
        const m=finish({side:T.DoubleSide,map,roughness:.45});
        m.onBeforeCompile=s=>{
          s.uniforms.dye=dye;s.uniforms.shimmer=shimmer;
          s.fragmentShader='uniform vec3 dye;uniform float shimmer;\n'+s.fragmentShader
            .replace('#include <map_fragment>',`#include <map_fragment>
              float thread=smoothstep(.035,.21,diffuseColor.g);
              ${recolor?'diffuseColor.rgb=mix(dye*diffuseColor.r,diffuseColor.rgb,thread);':''}`)
            .replace('#include <opaque_fragment>',`float glint=sin(23.*vMapUv.x+5.*normal.x+1.5*vMapUv.y+shimmer);
              float silkBand=pow(max(0.,glint),8.)+.33*pow(max(0.,sin(42.*vMapUv.x+normal.y*7.+shimmer)),12.);
              outgoingLight+=diffuseColor.rgb*(.37+.39*thread+.53*silkBand)+vec3(1.,.69,.41)*(.029+.096*thread)*silkBand;
              #include <opaque_fragment>`);
        };
        m.customProgramCacheKey=()=>recolor?'weaving':'scroll';return m;
      }
      const cloth=fabric(figured,true),finishedMap=figured.clone(),finished=fabric(finishedMap,false);
      const yarn=finish({roughness:.35,map:texture(256,512,(g,w,h)=>{
        fill(g,gradient(g,0,h,'#aa8184','#fff2ea','#d6c5c4','#fff6f1','#b58187'),0,0,w,h);
        for(let j=0;j<330;j++){
          const y=rand()*h;trace(g,j%2?'#fffdee87':'#511c3b44',[[0,y],[256,y+rand()*15-7]],rand()*1.65);
        }
      })});
      const warp=finish({roughness:.36,emissive:0x400500}),beam=0xab4421;
      function spindle(c,k=1){
        at(0,0,0,0,()=>{
          cyl(cedar,0,.244,0,.059,.53,.059,wood,22);
          turn(c,[[.051,.054],[.126,.057],[.141,.091],[.136,.387],[.124,.424],[.06,.438]],yarn,32);
          for(const y of [.044,.453]){
            cyl(elm,0,y,0,.16,.034,.16,wood,28);ring(brass,0,y,0,.162,.008,metal,true,28);
          }
          ring(gold,0,.253,0,.139,.006);ring(gold,0,.268,0,.139,.004);
          cyl(gold,0,.513,0,.049,.019,.049,metal,16);
        },0,0,k);
      }
      // The warp rises to the back beam. Alternate heddles lift and fall,
      // opening a shed for the shuttle before the suspended reed swings in.
      shadow(0,.009,.1,4.32,3.41);
      for(const s of sides){
        const x=s*1.021;
        box(walnut,x,.1,.026,.234,.185,2.657);box(elm,x,.157,.026,.248,.047,2.665);
        for(const [z,h] of [[-.963,2.077],[-.259,2.495],[1.076,1.284]]){
          box(post,x,h*.5,z,.144,h,.164);box(beam,x,h*.5,z+.088,.086,h,.021);
          for(const y of [.226,h-.157,h-.11])box(brass,x,y,z,.154,.033,.175,metal,.005);
          box(cedar,x,h+.019,z,.183,.066,.195);ball(gold,x,h+.056,z,.06,.051,.066,metal);
        }
        box(cedar,x,.835,.04,.175,.139,2.54);box(gold,x,.866,.052,.178,.011,2.52,metal,0);
        rod(beam,[x,.188,-.25],[x,1.069,1.08],.06,.051,wood,10);
        for(const z of [1.085,-.258,-.966])ball(brass,x+s*.09,.802,z,.025,.042,.042,metal);
        rod(cedar,[x,2.447,-.26],[x,1.882,-1.01],.052,.04,wood,12);
        box(cedar,.236*s,.278,.254,.211,.075,1.619);box(pine,.236*s,.318,.741,.198,.018,.562);
        for(let j=0;j<6;j++)box(brass,s*.236,.329,.536+j*.072,.18,.01,.016,metal,0);
      }
      box(post,0,2.419,-.274,2.411,.127,.156);box(trim,0,2.427,-.189,2.237,.063,.021);
      for(let j=-14;j<=14;j++){
        box(gold,j*.072,2.424,-.177,.027,.029,.008,metal,0);
        if(j%3===0)ring(brass,j*.072,2.352,-.251,.043,.008,metal,false,14);
      }
      for(const [y,z,r] of [[1.756,-.983,.118],[1.085,1.068,.125],[1.391,.319,.043],[.412,-.94,.054]]){
        rod(cedar,[-1.226,y,z],[1.226,y,z],r,r,wood,32);
        for(const s of sides){
          rod(pine,[s*.879,y,z],[s*.945,y,z],r+.016,r+.016,lacquer,24);
          for(const a of [.882,.935,1.127,1.19])rod(gold,[s*a,y,z],[s*(a+.014),y,z],r+.021,r+.021,metal,24);
        }
      }
      const heddles=sides.map(sign=>pivot(0,1.665,-.322+sign*.079,()=>{
        box(brass,0,.362,0,1.881,.036,.043,metal);box(beam,0,-.371,0,1.895,.051,.05);
        for(let j=-26;j<=26;j++){
          const x=.0321*j+.008*sign;
          rod(j%4?ivory:gold,[x,.362,0],[x,-.372,0],.003,.003,clay,4);
          if(j%4===0)rod(brass,[x,.34,0],[x,.712,0],.004,.004,metal,4);
        }
      }));
      const beater=pivot(0,2.332,-.21,()=>{
        for(const s of sides)box(beam,.912*s,-.475,0,.048,.981,.056);
        box(elm,0,-.855,0,1.951,.081,.066);box(gold,0,-.877,.034,1.883,.009,.011,metal);
        box(cedar,0,-.495,0,1.853,.04,.042);
        for(let i=-49;i<=49;i++)rod(i%4?bamboo:ivory,[i*.018,-.51,0],[i*.018,-.819,0],.003,.003,clay,4);
      });
      const ends=106,warpGeo=new T.BufferGeometry(),positions=new T.Float32BufferAttribute(new Float32Array(ends*12),3);
      warpGeo.setAttribute('position',positions);
      const endsMat=new T.LineBasicMaterial({color:red});
      const threads=new T.LineSegments(warpGeo,endsMat);threads.frustumCulled=false;scene.add(threads);
      for(let i=0;i<ends;i++){
        const x=(i/(ends-1)-.5)*1.717;
        positions.setXYZ(i*4,x,1.85,-.978);positions.setXYZ(i*4+3,x,1.428,.344);
        if(i%4===0)rod(i%8?gold:ivory,[x,1.857,-.978],[x,1.428,.345],.005,.005,clay,4);
      }
      const clothPath=(u,v)=>{
        const x=(u-.5)*1.734,k=sat((v-.39)/.61),fold=sin(26*u+2*k)+.46*sin(49*u-k);
        if(v<.39)return [x,1.437-.186*v/.39+.008*fold,.34+.774*v/.39];
        return [x+.018*sin(k*pi)*sin(13*u),1.251-.889*k+.019*k*fold,1.114+.188*(1-Math.exp(-k*15))+.069*k*fold+.043*sin(6*k)];
      };
      surface(0xffffff,64,54,clothPath,cloth);
      const fringe=pivot(0,0,0,()=>{
        for(let i=0;i<78;i++){
          const [x,y,z]=clothPath(i/77,1);
          rod(i%3?gold:ivory,[x,y,z],[x+.017*sin(i*2),y-.101-rand()*.052,z+.018],.009,.008,clay,5);
        }
      });
      const shuttle=pivot(-.482,1.528,.376,()=>{
        for(const s of sides){
          const rail=samples(25,u=>[(u-.5)*.741,.019+.05*(1-sin(pi*u)),s*.089*sin(pi*u)**.56]);
          line(elm,rail,.036,wood,25);line(gold,rail.map(([x,y,z])=>[x,y+.028,z]),.008,metal,25);
          ball(brass,s*.353,.058,0,.047,.037,.043,metal,12);
        }
        rod(walnut,[-.326,.032,0],[.326,.032,0],.026);
        rod(0xffffff,[-.201,.061,0],[.201,.061,0],.062,.062,warp,20);
        for(let i=-5;i<=5;i++)rod(gold,[.036*i,.061,0],[.036*i+.006,.061,0],.063,.063,metal,12);
      });
      let weaveStart=-20,offset=0,fromX=-.482;
      action('shuttle','穿梭织锦',[0,1.539,.359],[shuttle,region(0,1.539,.194,1.91,.55,.739),region(0,.913,1.114,1.826,1.134,.601)],t=>{
        weaveStart=t;offset=figured.offset.y;fromX=shuttle.position.x;
      });
      motion.push(t=>{
        const a=sat((t-weaveStart)/3.12)*4,j=min(3,Math.floor(a)),u=a-j,s=j%2?-1:1;
        const cross=ease(u/.63),strike=sin(pi*sat((u-.51)/.49));
        const woven=weaveStart<0?0:j+ease((u-.66)/.34);figured.offset.y=(offset+woven*.139)%1;
        shuttle.position.x=mix(j===0?fromX:-s*.54,s*.54,cross);
        shuttle.position.y=1.528+.091*sin(pi*cross);shuttle.rotation.z=.131*s*sin(pi*cross);
        beater.rotation.x=-.281-.312*strike;fringe.rotation.x=.025*strike;
        const lift=.103*s*sin(pi*sat(u/.73));
        heddles.forEach((m,i)=>m.position.y=1.67+lift*sides[i]);
        for(let i=0;i<ends;i++){
          const e=heddles[i%2].position,x=positions.getX(i*4);
          positions.setXYZ(i*4+1,x,e.y,e.z);positions.setXYZ(i*4+2,x,e.y,e.z);
        }
        positions.needsUpdate=true;shimmer.value=.343*sin(t*.844)+strike*.41;
      });
      // The bobbin carousel feeds a guide ring on the left of the loom.
      const sx=-1.859,sz=.243;
      at(sx,0,sz,0,()=>{
        shadow(0,.005,0,2.17,2.028);cyl(post,0,.082,0,.547,.159,.478,wood,18);
        for(const s of sides)for(const q of sides){
          const x=s*.267,z=q*.267;rod(cedar,[x,.114,z],[x,.771,z],.089,.054,wood,13);
          for(const y of [.198,.703])ring(brass,x,y,z,.078,.012,metal,true,14);
        }
        cyl(post,0,.754,0,.513,.131,.588,wood,36);ring(brass,0,.806,0,.59,.022);
        cyl(pine,0,.857,0,.59,.085,.613,lacquer,48);ring(gold,0,.889,0,.611,.01);
      });
      const bobbins=pivot(sx,.916,sz,()=>{
        cyl(cedar,0,.049,0,.601,.097,.601,wood,48);ring(brass,0,.086,0,.603,.014);
        for(let j=0;j<5;j++){
          const a=tau*j/5;at(.39*sin(a),.097,.39*cos(a),0,()=>spindle(palette[j],1.174));
        }
        at(0,.088,0,0,()=>spindle(ivory,1.34));
      });
      rod(brass,[sx,.85,sz-.511],[sx,1.96,sz-.511],.022,.022,metal);
      rod(brass,[sx,1.959,sz-.511],[sx,1.959,sz+.361],.018,.018,metal);
      ring(gold,sx,1.898,sz+.361,.066,.01,metal,false,20);
      line(0xffffff,[[sx,1.587,sz+.39],[sx,1.898,sz+.361],[-1.502,1.77,.586],[-1.072,1.714,.438],[-.853,1.502,.37]],.009,warp,27);
      const fromColor=new C(),toColor=new C();let selected=0,swap=-20,rotation=0;
      fromColor.copy(dye.value);toColor.copy(dye.value);
      action('spools','换丝线',[sx,1.359,sz+.24],[bobbins,region(sx,1.367,sz,1.161,1.032,1.167)],t=>{
        fromColor.copy(dye.value);selected++;toColor.setHex(palette[selected%palette.length]);
        rotation=bobbins.rotation.y;swap=t;
      });
      motion.push(t=>{
        const k=ease((t-swap)/1.09);bobbins.rotation.y=mix(rotation,-selected*tau/5,k);
        dye.value.copy(fromColor).lerp(toColor,ease((t-swap-.15)/.684));warp.color.copy(dye.value);endsMat.color.copy(dye.value).multiplyScalar(1.72);
      });
      // The hanging panel winds around its upper roller. Crop the repeat as
      // fabric is let out, keeping both the stitch scale and lower hem fixed.
      const px=1.837,pz=-.831,top=3.073,width=1.324;
      for(const s of sides){
        const x=px+s*.759;
        box(walnut,x,.073,pz,.174,.132,.821);box(post,x,1.63,pz,.094,3.241,.125);
        for(const y of [.216,2.88,3.156])box(gold,x,y,pz,.113,.046,.139,metal);
        ball(gold,x,3.286,pz,.088,.117,.088,metal);
      }
      const roller=pivot(px,top,pz,()=>{
        rod(post,[-.896,0,0],[.896,0,0],.067,.067,wood,20);
        rod(red,[-.689,0,0],[.689,0,0],.115,.115,yarn,40);
        for(const s of sides)for(const r of [.636,.658,.684,.867])rod(gold,[r*s,0,0],[(r+.013)*s,0,0],.121,.121,metal,32);
      });
      const hang=pivot(px,top,pz+.117,()=>{
        surface(0xffffff,56,40,(u,v)=>[(u-.5)*width,-v,.037*sin(u*24+1.17*v)*v+.014*sin(u*53+v*3)*v+.049*sin(v*pi)],finished);
      });
      const hem=pivot(px,0,pz+.143,()=>{
        rod(walnut,[-.714,0,0],[.714,0,0],.043,.043,wood,22);
        for(const s of sides){
          rod(brass,[s*.677,0,0],[s*.754,0,0],.068,.063,metal,16);at(.71*s,-.025,0,0,tassel,0,0,.89);
        }
        for(let i=0;i<49;i++)rod(i%2?gold:ivory,[-.625+.026*i,0,0],[-.625+.026*i,-.091-.032*cos(i),0],.008,.01,clay,5);
      });
      let hung=false,roll=-20,initial=1.382;
      const scrollBox=region(px,2.453,pz+.147,1.4,1.431,.234);
      action('brocade','挂起锦缎',[px,2.262,pz+.164],[scrollBox,hem,roller],t=>{
        initial=hang.scale.y;hung=!hung;roll=t;labels.brocade=hung?'卷起锦缎':'挂起锦缎';
      });
      motion.push(t=>{
        const a=sat((t-roll)/1.746),k=ease(a),drop=mix(initial,hung?2.572:1.382,k);
        hang.scale.y=drop;roller.rotation.x=drop*8.71;hem.position.y=top-drop+.013;
        hang.rotation.x=.025*sin(1.86*t)+.094*sin(tau*a)*sin(pi*a);
        hem.position.z=pz+.117-drop*sin(hang.rotation.x);hem.rotation.z=.016*sin(tau*a);
        finishedMap.repeat.y=drop/1.383;finishedMap.offset.y=0;
        scrollBox.min.y=top-drop;spots.brocade[1]=top-drop*.532;
      });
      // Silk skeins awaiting the reel; each loop follows a twisted oval.
      for(const s of sides){
        const x=3.435*s;
        for(let j=0;j<5;j++){
          const y=.49+.587*j;box(post,x,y,-1.601,1.216,.092,.641);box(brass,x,y,-1.27,1.213,.019,.015,metal,0);
          for(let i=0;i<3;i++)at(x+.375*(i-1),y+.051,-1.541,0,()=>spindle(pick([...palette,gold,celadon])));
        }
        for(let i=0;i<4;i++)at(s*(2.53+.199*i),2.196-.154*i,-.503,0,()=>{
          const shade=pick([red,scarlet,gold,jade,0xdf1b51]),h=.461+.107*rand();
          rod(brass,[0,h,0],[0,2.02,0],.013);
          for(let j=0;j<5;j++)line(shade,samples(32,u=>{
            const a=u*tau;return [.093*sin(a)*cos(2*a)+.021*sin(j),h*cos(a),.064*sin(a)*sin(2*a)+.024*cos(j)];
          }),.014,yarn,32);
          for(const y of [-.153,.207])cyl(gold,0,y,0,.082,.04,.082,metal,16);
        });
      }
      at(-1.646,0,1.459,.14,()=>{
        shadow(0,.006,0,1.66,1.26);basket(.473,.369);
        for(const [x,z,r,c] of [[-.199,-.106,.51,jade],[.036,-.169,-.021,red],[.249,.03,-.48,gold],[-.089,.139,.239,ivory]])
          at(x,.319,z,0,()=>spindle(c,.819),r);
      });
      at(1.672,0,1.238,-.183,()=>{
        shadow(0,.006,0,1.918,1.672);cyl(walnut,0,.253,0,.372,.463,.445,wood,12);
        ring(brass,0,.116,0,.405,.016,metal,true,12);cyl(post,0,.523,0,.577,.122,.577,wood,36);
        ring(gold,0,.558,0,.579,.011);cyl(pine,0,.587,0,.548,.012,.548,lacquer,40);
        at(.161,.602,-.182,0,()=>spindle(red,.94));at(-.161,.601,-.206,0,()=>spindle(celadon,.724));
        for(const s of sides){
          ring(gold,.226,.631,.167+s*.076,.066,.012,metal,true,18);
          rod(brass,[.186,.63,.167+s*.047],[-.036,.631,.167-s*.01],.017,.014,metal);
          rod(ivory,[-.036,.631,.167-s*.01],[-.352,.631,.167-s*.078],.025,.002,metal);
        }ball(gold,0,.657,.167,.027,.011,.027,metal);
      });
      at(-.06,0,2.748,.113,()=>{
        shadow(0,.008,0,2.443,1.432);
        for(const s of sides)for(const j of sides){
          const x=.567*s,z=j*.226;
          rod(post,[x*1.13,.016,z*1.15],[x,.481,z],.052,.074,wood,12);
          cyl(brass,x*1.117,.091,z*1.126,.063,.057,.064,metal,12);
        }
        box(walnut,0,.376,0,1.468,.152,.668);box(beam,0,.449,0,1.568,.089,.743,wood,.038);
        box(pine,0,.527,0,1.487,.156,.67,lacquer,.075);
        for(let i=-10;i<=10;i++)ball(gold,i*.066,.539,.336,.012,.013,.01,metal,6);
        for(const s of sides)box(brass,s*.685,.369,0,.062,.136,.681,metal);
      });
    }
    bake();
    function resize(aspect){
      const u=ease((1.33-aspect)/.9);camera.aspect=aspect;camera.zoom=1;
      camera.position.set(.24*(1-u),2.68+1.051*u,(silk?5.47:5.64)+.369*u);
      target.set(0,(silk?1.478:1.423)+.169*u,0);camera.fov=max(43,Math.atan((.61-.19*u)/aspect)*360/pi);
      camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    }
    function act(id,t=clock,part){
      if(!actions.has(id))return false;
      shadowUntil=t+3.4;actions.get(id)(t,part);
    }
    function update(t,night=0,hour=12){
      clock=t;const dusk=sat(1-abs(abs(hour-12)-5.83)/2.24);
      for(const step of motion)step(t,night,dusk,hour);
    }
    resize(innerWidth/innerHeight);update(0);
    return {scene,camera,target,spots,targets,labels,act,update,resize};
  }
  window.makeGranaryRoom=T=>workshop(T,false);
  window.makeSilkRoom=T=>workshop(T,true);
})();
