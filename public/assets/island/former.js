// 上屋场乡居意象。建筑以米为单位，前檐朝 +Z。
(() => {
  'use strict';
  const pi=Math.PI, sides=[-1,1], timber=0x603621, dark=0x38231e, cedar=0x955332,
    earth=0xdfb782, lime=0xf3e1bd, stone=0x89847a, tile=0x384049;

  function workshop(T,root){
    function group(x=0,y=0,z=0,parent=root){
      const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
    }
    // Batch fixed joinery by parent, keeping moving parts independently pickable.
    const cube=new T.BoxGeometry(), ball=new T.SphereGeometry(1,12,8), batches=new Map();
    const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.91});
    const point=new T.Vector3(),normal=new T.Vector3(),matrix=new T.Matrix4(),nm=new T.Matrix3();
    function solid(parent,geo,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
      if(!batches.has(parent))batches.set(parent,{position:[],normal:[],color:[],index:[]});
      const b=batches.get(parent),base=b.position.length/3,c=new T.Color(color);
      matrix.makeRotationFromEuler(new T.Euler(rx,ry,rz)).scale(point.set(w,h,d)).setPosition(x,y,z);
      nm.getNormalMatrix(matrix);
      const a=geo.attributes;
      for(let i=0;i<a.position.count;i++){
        point.fromBufferAttribute(a.position,i).applyMatrix4(matrix);
        normal.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);
        b.position.push(point.x,point.y,point.z);b.normal.push(normal.x,normal.y,normal.z);b.color.push(c.r,c.g,c.b);
      }
      for(const i of geo.index.array)b.index.push(base+i);
    }
    const box=(p,...a)=>solid(p,cube,...a), oval=(p,...a)=>solid(p,ball,...a);
    function pot(p,c,x,y,z,top,bottom,h){
      solid(p,new T.CylinderGeometry(top,bottom,h,24),c,x,y,z,1,1,1);
    }
    function finish(){
      for(const [p,b] of batches){
        const geo=new T.BufferGeometry();
        for(const key of ['position','normal','color'])geo.setAttribute(key,new T.Float32BufferAttribute(b[key],3));
        geo.setIndex(b.index);const mesh=new T.Mesh(geo,surface);
        mesh.castShadow=mesh.receiveShadow=true;p.add(mesh);
      }
      batches.clear();
    }
    function panel(p,x,y,z,w,h,W,H,paint){
      const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
      const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
      const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
      mesh.position.set(x,y,z);p.add(mesh);
      function draw(...args){ctx.save();paint(ctx,...args);ctx.restore();map.needsUpdate=true;}
      draw();return {mesh,draw};
    }
    function lattice(p,x,y,z,w,h,n){
      for(const s of sides){
        box(p,timber,x+s*w/2,y,z,.075,h+.09,.095);
        box(p,timber,x,y+s*h/2,z,w+.1,.09,.12);
        box(p,cedar,x,y+s*h*.31,z,w,.04,.055);
      }
      for(let i=1;i<n;i++)box(p,timber,x+w*(i/n-.5),y,z,.032,h,.047);
    }
    return {group,box,oval,pot,panel,lattice,finish};
  }

  window.formerHouse=function formerHouse(T){
    const house=new T.Group();house.name='故居';
    const {group,box,pot,panel,lattice,finish}=workshop(T,house);
    // The west wing meets the main ridge at right angles. Rows of rounded tile caps.
    function roof(p,w,d,eave,rise){
      const slope=Math.atan2(rise,d/2),len=Math.hypot(rise,d/2),n=Math.floor(w/.19);
      for(const s of sides){
        const plane=group(0,eave+rise/2,s*d/4,p);plane.rotation.x=s*slope;
        box(plane,tile,0,0,0,w,.115,len);
        box(plane,dark,0,-.09,s*(len/2-.11),w-.04,.13,.15);
        for(let i=0;i<n;i++){
          const x=w*((i+.5)/n-.5);
          box(plane,[0x51585b,0x485059,0x596062,0x424951][i%4],x,.061,0,.094,.078,len,0,0,pi/4);
          box(plane,cedar,x,-.13,s*(len/2-.12),.085,.09,.18);
        }
        for(let i=1;i<len/.31;i++)box(plane,0x29333a,0,.058,s*(len/2-i*.31),w,.008,.022);
        box(p,0x616467,s*(w/2-.07),eave+rise+.15,0,.14,.18,.26);
      }
      box(p,0x30383e,0,eave+rise+.065,0,w,.19,.23);
      box(p,0x696d69,0,eave+rise+.17,0,w,.055,.255);
    }
    function shell(p,w,d,h,rise){
      box(p,earth,0,h/2,0,w,h,d);
      box(p,stone,0,.18,0,w+.06,.36,d+.06);
      for(let i=0;i<24;i++)box(p,earth,0,h+rise*(i+.5)/24,0,w,rise/24+.002,d*(1-i/24));
      for(const s of sides){
        box(p,timber,0,h-.13,s*d/2,w,.16,.13);
        for(let i=-1;i<=1;i++)box(p,dark,s*(w/2+.005),h+.29,i*.19,.025,.29,.085);
      }
    }
    const hall=group(0,0,-.98);
    shell(hall,9.32,4.1,2.91,1.16);roof(hall,10,4.9,2.81,1.43);
    const wing=group(-3.30,0,1.32);wing.rotation.y=pi/2;
    shell(wing,3.71,2.59,2.55,.87);roof(wing,4.36,3.26,2.48,1.1);
    box(house,0xb8a58a,1.3,.1,1.28,6.79,.2,.85);
    for(let i=0;i<2;i++)box(house,stone,0,.048+i*.064,2.08-i*.25,2.23-i*.17,.09,.32);
    for(const x of [-1.45,1.41,4.43]){
      pot(house,stone,x,.35,1.33,.135,.17,.3);pot(house,timber,x,1.65,1.33,.088,.1,2.39);
      box(house,cedar,x,2.66,1.33,.34,.12,.17);
    }
    for(const [x,z,w] of [[-3.30,3.18,1.22],[2.18,1.08,1.01],[3.69,1.08,1.01]]){
      box(house,dark,x,1.57,z,w,1.19,.045);lattice(house,x,1.57,z+.055,w,1.19,7);
      box(house,stone,x,.93,z+.052,w+.22,.105,.24);
    }
    box(house,0x211b18,0,1.19,1.085,1.83,2.03,.06);
    for(const s of sides){
      box(house,timber,s*.94,1.19,1.085,.14,2.12,.17);
      const leaf=group(s*.88,.2,1.1);leaf.rotation.y=s*1.12;
      for(let i=0;i<5;i++)box(leaf,i%2?timber:0x71402a,-s*(i+.5)*.166,.98,0,.164,1.96,.07);
      for(const y of [.21,1.06,1.76])box(leaf,dark,-s*.42,y,.048,.82,.084,.042);
      box(leaf,0xc69349,-s*.71,.94,.075,.08,.145,.04);
    }
    box(house,dark,0,2.21,1.105,2.18,.14,.23);
    box(house,timber,0,2.48,1.15,1.39,.5,.12);
    panel(house,0,2.48,1.215,1.31,.437,600,200,c=>{
      c.fillStyle='#39251c';c.fillRect(0,0,600,200);c.strokeStyle='#bd8c51';c.lineWidth=5;c.strokeRect(8,8,584,184);
      c.fillStyle='#ffdf95';c.textAlign='center';c.font='bold 153px KaiTi,serif';c.fillText('故 居',300,149);
    });
    finish();return house;
  };

  // A continuous landscape behind the two hinged lattice windows.
  function fields(c,night=0,dusk=0){
    const sky=c.createLinearGradient(0,0,0,380);
    sky.addColorStop(0,night?'#19345b':dusk?'#e89974':'#7ac6cd');
    sky.addColorStop(1,night?'#829ca7':dusk?'#ffe095':'#fff1c9');
    c.fillStyle=sky;c.fillRect(0,0,1200,600);
    c.fillStyle='#fff6c5';c.beginPath();c.arc(825,dusk?218:136,51,0,2*pi);c.fill();
    const ridge=(y,a,b,f,color)=>{
      c.fillStyle=color;c.beginPath();c.moveTo(0,600);
      for(let x=0;x<=1200;x+=3)c.lineTo(x,y+a*Math.sin(x*f)+b*Math.sin(x*f*2.65+1)+a*.05*Math.sin(x*.31));
      c.lineTo(1200,600);c.fill();
    };
    ridge(263,54,24,.012,'#87aaa3');ridge(313,42,21,.009,'#537f77');ridge(354,22,13,.015,'#345f50');
    for(let i=0;i<16;i++){
      const x=30+i*74,y=362+19*Math.sin(i*2.4);
      c.fillStyle='#f3ddad';c.fillRect(x,y,44,26);c.fillStyle='#293e45';c.fillRect(x+15,y+9,10,17);
      c.beginPath();c.moveTo(x-8,y);c.lineTo(x+6,y-17);c.lineTo(x+37,y-17);c.lineTo(x+52,y);c.fill();
    }
    for(let i=0;i<9;i++)ridge(391+i*28,13+i*1.7,3,.006+i*.001,['#779249','#dfbf54','#a5b957','#f5d971','#729462'][i%5]);
    c.fillStyle='#c0e1d2';c.beginPath();c.moveTo(650,390);c.bezierCurveTo(260,469,1010,450,460,600);c.lineTo(690,600);c.bezierCurveTo(1030,450,320,469,675,390);c.fill();
    if(night){c.fillStyle='#0b244a99';c.fillRect(0,235,1200,365);for(let i=0;i<16;i++){c.fillStyle='#ffdc83';c.fillRect(45+i*74,371+19*Math.sin(i*2.4),10,13);}}
  }

  window.makeFormerRoom=function makeFormerRoom(T){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.05,80),target=new T.Vector3(0,1.58,0);
    scene.background=new T.Color(0x40261c);
    const {group,box,oval,pot,panel,lattice,finish}=workshop(T,scene);
    const hemi=new T.HemisphereLight(0xfff4db,0xf0bd97,1.6),sun=new T.DirectionalLight(0xffe9bf,2.1);
    sun.position.set(-3,5,4);scene.add(hemi,sun);
    for(let i=0;i<35;i++)box(scene,[0x885637,0x996545,0x905c3d][i%3],0,-.07,-2.3+i*.48,15,.14,.475);
    box(scene,earth,0,2.9,-2.56,15,6,.2);
    box(scene,timber,0,4.76,3,15,.18,12);
    for(const s of sides){
      box(scene,earth,6*s,2.36,3,.24,4.72,12);
      for(const x of [2.47,4.8]){
        box(scene,timber,x*s,2.36,-2.28,.21,4.72,.23);
        box(scene,dark,x*s,4.49,3,.23,.32,12);
      }
      for(let j=0;j<8;j++)box(scene,j%2?timber:0x70402a,s*(2.68+j*.4),.62,-2.32,.393,1.25,.135);
      for(const h of [.17,1.25,3.67,4.32])box(scene,timber,0,h,-2.23,11.9,.14,.21);
      // Paired red paper strips frame the view.
      panel(scene,s*2.91,2.47,-2.415,.37,2.07,128,720,c=>{
        c.fillStyle='#9c3523';c.fillRect(0,0,128,720);c.fillStyle='#ffe5a3';c.font='bold 88px KaiTi,serif';c.textAlign='center';
        [...(s>0?'春种千家愿':'秋收万户欢')].forEach((ch,i)=>c.fillText(ch,64,124+i*128));
      });
    }
    const view=panel(scene,0,2.45,-2.38,4.8,2.36,1200,600,fields);
    const panes=sides.map(s=>{
      const p=group(s*2.35,2.45,-2.13);
      lattice(p,-s*1.17,0,0,2.34,2.24,9);
      for(const h of [-.35,.35])box(p,cedar,-s*1.17,h,0,2.34,.04,.048);
      return p;
    });
    // Square farmhouse table, mortised rails, bench and a red clay teapot.
    for(let i=0;i<6;i++)box(scene,i%2?0xa46640:0xb77a50,0,.98,-.755+i*.305,5.6,.13,.303);
    for(const s of sides){
      box(scene,timber,0,.81,s*.76,5.29,.21,.105);
      box(scene,cedar,s*2.31,.49,1.29,1.65,.12,.42);
      for(const a of sides){
        box(scene,timber,s*2.52,.47,a*.69,.18,.95,.18);
        box(scene,timber,s*2.31+a*.62,.22,1.29,.13,.46,.32);
      }
    }
    oval(scene,0x8c3f25,.76,1.28,-.47,.31,.24,.27);pot(scene,timber,.76,1.5,-.47,.11,.21,.07);
    oval(scene,dark,.76,1.56,-.47,.052,.05,.052);
    const spout=group(.48,1.34,-.47);spout.rotation.z=1.04;pot(spout,0x8c3f25,0,.07,0,.046,.092,.36);
    for(const x of [-.73,-.39]){pot(scene,0xe1e3ca,x,1.14,-.51,.135,.078,.19);pot(scene,0x9b551e,x,1.227,-.51,.119,.11,.012);}

    const lamp=group(-1.95,1.05,.03);
    pot(lamp,0x304e4b,0,.07,0,.24,.32,.14);pot(lamp,0xad743a,0,.32,0,.065,.11,.42);
    oval(lamp,0x477068,0,.55,0,.29,.16,.29);pot(lamp,0xb78841,0,.71,0,.13,.19,.09);
    pot(lamp,dark,0,.79,0,.048,.059,.12);
    const flame=new T.Mesh(new T.SphereGeometry(1,16,12),new T.MeshBasicMaterial({color:0xffee92}));
    flame.position.y=.99;lamp.add(flame);
    const glow=new T.PointLight(0xff9c38,0,5,1.5);glow.position.set(0,1,.16);lamp.add(glow);
    const glass=new T.Mesh(new T.LatheGeometry([[.15,.73],[.23,.87],[.22,1.04],[.13,1.24],[.13,1.46],[.15,1.48]].map(a=>new T.Vector2(...a)),24),
      new T.MeshPhongMaterial({color:0xffedbe,transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide}));lamp.add(glass);

    const tray=group(1.95,1.05,.14),shoots=group(0,.24,0,tray);
    pot(tray,0xba7939,0,.13,0,.53,.43,.26);pot(tray,0x51311f,0,.233,0,.49,.48,.04);
    for(let j=0;j<3;j++)pot(tray,0xe3b765,0,.06+j*.085,0,.465+j*.033,.46+j*.033,.025);
    for(let i=0;i<26;i++){
      const x=.41*Math.sqrt(i/26)*Math.sin(i*2.4),z=.41*Math.sqrt(i/26)*Math.cos(i*2.4);
      oval(tray,0xebcb6e,x,.264,z,.056,.024,.026,0,i);
      for(const s of sides)oval(shoots,i%2?0x88b43e:0x538236,x+s*.065,.21+i%5*.037,z,.028,.25+i%5*.04,.022,0,0,-s*.29);
      oval(shoots,0xe8b942,x+.14,.53+i%5*.066,z,.046,.127,.036,0,0,-.61);
    }

    const letter=group(0,1.055,.42),pages=[['写给明天','愿家家米缸常满，','新谷也留一把做种。'],['灯下读书','愿山那边的孩子，','放学也有一条平坦的路。'],['春回屋场','愿远行的人推开门，','桌上还有一碗热饭。']];
    box(letter,0x96402a,0,0,0,1.98,.024,1.14);
    const paper=panel(letter,0,.016,0,1.89,1.07,840,480,(c,i=0)=>{
      c.fillStyle='#fff0cb';c.fillRect(0,0,840,480);c.strokeStyle='#bf8957';c.lineWidth=3;c.strokeRect(18,18,804,444);
      c.fillStyle='#92351e';c.font='bold 76px KaiTi,serif';c.textAlign='center';c.fillText(pages[i][0],420,131);
      c.fillStyle='#462819';c.font='58px KaiTi,serif';c.fillText(pages[i][1],420,263);c.fillText(pages[i][2],420,365);
    });paper.mesh.rotation.x=-pi/2;
    const spots={casement:[0,3.1,-2],wick:[-1.95,2.25,.03],seed:[1.95,1.53,.14],letter:[0,1.07,.89]};
    const targets={casement:[...panes,view.mesh],wick:[lamp],seed:[tray],letter:[letter]};
    const labels={casement:'推窗',wick:'点灯',seed:'育秧',letter:'读家书'};
    let open=false,lit=false,grown=false,page=-1,period='',last=0;
    function act(id){
      switch(id){
        case 'casement':open=!open;labels.casement=open?'掩窗':'推窗';break;
        case 'wick':lit=!lit;labels.wick=lit?'熄灯':'点灯';break;
        case 'seed':grown=!grown;labels.seed=grown?'留种':'育秧';break;
        case 'letter':page=page===pages.length-1?-1:page+1;paper.draw(Math.max(0,page));
          labels.letter=page<0?'读家书':page===pages.length-1?'放回桌上':'下一封';break;
        default:return false;
      }
    }
    function update(t,night=0,hour=12){
      const dt=Math.max(0,Math.min(.12,t-last));last=t;
      const ease=(a,b,k)=>a+(b-a)*(1-Math.exp(-k*dt));
      const dusk=Math.abs(Math.abs(hour-12)-6)<1.4,key=night>.53?'night':dusk?'dusk':'day';
      if(key!==period){period=key;view.draw(key==='night',dusk);}
      hemi.intensity=1.79-1.08*night;sun.intensity=(open?2.32:1.58)*(1-.82*night);
      panes.forEach((p,i)=>p.rotation.y=ease(p.rotation.y,open?sides[i]*1.27:0,5));
      flame.visible=lit;flame.scale.set(.071,.166+.018*Math.sin(t*13),.071);
      glow.intensity=lit?5.6+.26*Math.sin(t*13):0;
      shoots.scale.y=ease(shoots.scale.y,grown?1:.001,2);shoots.rotation.z=.034*Math.sin(2*t);
      letter.rotation.x=ease(letter.rotation.x,page<0?0:1.22,6);
      letter.position.y=1.055+.72*Math.sin(letter.rotation.x);letter.position.z=.42+.73*Math.sin(letter.rotation.x);
      spots.letter[1]=letter.position.y-.46*Math.sin(letter.rotation.x);
      spots.letter[2]=letter.position.z+.47*Math.cos(letter.rotation.x);
    }
    function resize(aspect){
      camera.aspect=aspect;camera.fov=Math.min(76,Math.max(40,2*Math.atan(.56/aspect)*180/pi));
      const distance=Math.max(5.8,1.1+2.84/(aspect*Math.tan(camera.fov*pi/360)));
      camera.position.set(0,3.04,distance);camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    }
    shoots.scale.y=.001;finish();resize(innerWidth/innerHeight);update(0);
    return {id:'former',scene,camera,target,spots,targets,labels,resize,update,act};
  };
})();
