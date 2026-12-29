// Water-lane galleries: one instanced finish for the slate pans, plaster
// and paved bays. UVs follow the roof pitch; stains follow gravity.
function galleryFinish(T,mineral){
  const mat=new T.MeshStandardMaterial({roughness:.65});
  mat.onBeforeCompile=s=>{
    s.uniforms.weathering={value:mineral};
    s.vertexShader='varying vec3 wall;varying vec2 bay;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      wall=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      bay=position.xz;`);
    s.fragmentShader='uniform sampler2D weathering;varying vec3 wall;varying vec2 bay;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 st=wall.xz+vec2(.24,.87)*wall.y;
        vec4 fleck=texture2D(weathering,st*.57),patches=texture2D(weathering,st*.17);
        float damp=smoothstep(.37,.65,patches.r+.43*(fleck.r-.5));
        float glaze=0.;
        if(diffuseColor.r>.55){
          float streak=texture2D(weathering,vec2(wall.z+wall.x,wall.y*.057)).r;
          float moss=max(damp*.55,(1.-smoothstep(.1,.67,wall.y))*(.45+streak));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.29,.37,.23),moss)*(.42+.63*fleck.g+.48*streak);
        }else if(wall.y>.2){
          vec2 tile=vec2(bay.x*39.+.5,abs(bay.y)*10.+.5);
          float joint=smoothstep(.78,.97,fract(tile.y));
          float kiln=texture2D(weathering,floor(tile)*.071).r;
          diffuseColor.rgb*=(.56+1.54*kiln+.7*fleck.r)*(1.-.56*joint);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.068,.095,.046),damp*damp*.56);
          glaze=.32+.49*damp;
        }else{
          vec2 uv=wall.xz*vec2(1.14,1.91);uv.x+=.5*mod(floor(uv.y),2.);
          vec2 edge=abs(fract(uv)-.5);
          float crack=smoothstep(.443,.5,max(edge.x,edge.y)+.045*(fleck.g-.5));
          diffuseColor.rgb*=(.62+.71*fleck.r)*(1.-.61*crack-.27*damp);
          glaze=damp*(1.-crack);
        }`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor-=.48*glaze;`)
      .replace('#include <opaque_fragment>',`outgoingLight+=fogColor*glaze*glaze*(.045+.31*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.));
        #include <opaque_fragment>`);
  };
  return mat;
}

// Three stops on the island road. Local metres; the visitor arrives from +Z.
window.villageModels = function(T) {
  'use strict';
  const {PI,sin,cos,abs,min,max,sqrt}=Math,tau=2*PI,sides=[-1,1];
  const jade=0x1c4542,celadon=0x81b7a1,bronze=0xd6ab62,ink=0x203239,slate=0x3c5154,
    ivory=0xfff4d9,paper=0xfff8e8,verm=0xb43124,cedar=0x683d28,oak=0x99613d,
    dark=0x432c23,bamboo=0xd1a56e,stone=0x91978b,blue=0x33537a;
  const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  function finish(name,roughness,metalness=0,emissive=0) {
    return new T.MeshStandardMaterial({name,roughness,metalness,emissive,vertexColors:true});
  }
  const clay=finish('Timber, lime and fired tiles',.85),silk=finish('Silk and leaves',.91),
    enamel=finish('Celadon glaze',.32,.07),metal=finish('Chased bronze',.38,.42,0x713a0e),
    pane=finish('Window light',.72,0,0xffc774),light=finish('Lanterns',.63,0,0xff6022),
    star=finish('Starlight',.4,0,0xffdf9e),flame=finish('Firelight',.4,0,0xff9c13),ember=finish('Embers',.6,0,0xff4306);
  silk.side=T.DoubleSide;
  // Bake local transformations once. One draw per finish per stop, including
  // tile courses, hanging lamps, glazing bars and all individual bamboo leaves.
  const batches=new Map(),extras=[],p=new T.Vector3(),n=new T.Vector3(),tint=new T.Color(),up=new T.Vector3(0,1,0);
  let frame=new T.Matrix4();
  function at(x,y,z,yaw,draw,size=1,pitch=0,roll=0) {
    const old=frame,m=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    if(size!==1)m.scale(new T.Vector3(size,size,size));
    frame=old.clone().multiply(m.setPosition(x,y,z));draw();frame=old;
  }
  function put(mat,c,g,x=0,y=0,z=0,shade) {
    if(!batches.has(mat))batches.set(mat,{position:[],normal:[],color:[],index:[]});
    const b=batches.get(mat),base=b.position.length/3,{position,normal}=g.attributes;
    tint.set(c);
    for(let i=0;i<position.count;i++) {
      p.fromBufferAttribute(position,i);const k=shade?shade(p):1;
      p.set(x+p.x,y+p.y,z+p.z).applyMatrix4(frame);
      n.fromBufferAttribute(normal,i).transformDirection(frame);
      b.position.push(p.x,abs(p.y)<1e-7?0:p.y,p.z);b.normal.push(n.x,n.y,n.z);
      b.color.push(k*tint.r,k*tint.g,k*tint.b);
    }
    if(g.index)for(const j of g.index.array)b.index.push(base+j);
    else for(let i=0;i<position.count;i++)b.index.push(base+i);
  }
  function stop(name,draw) {
    const root=new T.Group();root.name=name;draw();
    for(const [mat,b] of batches) {
      const g=new T.BufferGeometry();
      for(const key of ['position','normal','color'])g.setAttribute(key,new T.Float32BufferAttribute(b[key],3));
      g.setIndex(b.index);g.computeBoundingSphere();
      const m=new T.Mesh(g,mat);m.name=mat.name;m.receiveShadow=true;
      m.castShadow=mat===clay||mat===silk||mat===metal||mat===enamel;root.add(m);
    }
    batches.clear();for(const m of extras)root.add(m);extras.length=0;return root;
  }
  const cube=new T.BoxGeometry(),unit=cube.attributes.position.clone();
  function box(c,x,y,z,w,h,d,m=clay) {
    for(let i=0;i<unit.count;i++)cube.attributes.position.setXYZ(i,w*unit.getX(i),h*unit.getY(i),d*unit.getZ(i));
    put(m,c,cube,x,y,z,q=>q.y<0?.80:1.04);
  }
  const drum=(c,x,y,z,r,h,top=r,m=clay,k=14)=>put(m,c,new T.CylinderGeometry(top,r,h,k),x,y,z);
  const ball=(c,x,y,z,w,h=w,d=w,m=clay,k=9)=>put(m,c,new T.SphereGeometry(1,k,5).scale(w,h,d),x,y,z);
  const disc=(c,x,y,z,r,d,m=clay,k=24)=>put(m,c,new T.CylinderGeometry(r,r,d,k).rotateX(PI/2),x,y,z);
  function ring(c,x,y,z,r,w,flat=true,m=metal,k=24) {
    const g=new T.TorusGeometry(r,w,5,k);if(flat)g.rotateX(PI/2);put(m,c,g,x,y,z);
  }
  function rod(c,a,b,r,tip=r,m=clay,k=6) {
    const v=new T.Vector3(...a),u=new T.Vector3(...b).sub(v);v.addScaledVector(u,.5);
    const g=new T.CylinderGeometry(tip,r,u.length(),k);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,u.normalize()));put(m,c,g,v.x,v.y,v.z);
  }
  function tube(c,pts,r,m=clay,steps=12) {
    const line=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));
    put(m,c,new T.TubeGeometry(line,steps,r,5));
  }
  function patch(m,c,nx,ny,point,shade) {
    const g=new T.BufferGeometry(),xyz=[],ix=[];
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++) {
      xyz.push(...point(i/nx,j/ny));if(!i||!j)continue;
      const b=j*(nx+1)+i,a=b-nx-2;ix.push(a,a+1,b-1,a+1,b,b-1);
    }
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(ix);g.computeVertexNormals();put(m,c,g,0,0,0,shade);
  }
  // Hand-painted surfaces are small sRGB sheets. Their pigment remains visible
  // under the eaves at dawn; emissiveMap preserves the black of the brushwork.
  function sheet(x,y,z,w,h,draw,glow=.28) {
    const cv=document.createElement('canvas');cv.width=512;cv.height=Math.round(512*h/w);
    const g=cv.getContext('2d');g.scale(5.12,5.12);draw(g,100*h/w);
    const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:glow}));
    m.matrixAutoUpdate=false;m.matrix.copy(frame).multiply(new T.Matrix4().makeTranslation(x,y,z));extras.push(m);
  }
  function text(g,word,x,y,h,color='#f8db99') {
    g.fillStyle=color;g.font=`600 ${h}px KaiTi,STKaiti,FangSong,serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(word,x,y,86);
  }
  function plaque(word,w,h) {
    box(dark,0,0,0,w+.13,h+.13,.18);box(bronze,0,0,.092,w+.035,h+.035,.035,metal);
    sheet(0,0,.116,w,h,(g,H)=>{
      g.fillStyle='#163c3a';g.fillRect(0,0,100,H);g.strokeStyle='#e2bf78';g.lineWidth=.45;
      g.strokeRect(1.4,1.4,97.2,H-2.8);for(const sx of [2,94])for(const sy of [2,H-6])g.strokeRect(sx,sy,4,4);
      text(g,word,49,H*.53,H*.68);g.fillStyle='#bf3924';g.fillRect(89,H*.53,4,5);
    },.65);
  }
  function landscape(g,H,variant=0) {
    const grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#f4dcac');grad.addColorStop(.68,'#fff3d2');grad.addColorStop(1,'#9fbcad');
    g.fillStyle=grad;g.fillRect(0,0,100,H);
    g.fillStyle='#cc4e2d';g.beginPath();g.arc(69-31*variant,H*.31,10,0,tau);g.fill();
    for(let j=0;j<4;j++) {
      g.fillStyle=['#b2b49b','#7e9b8f','#4d7772','#244b48'][j];g.beginPath();
      for(let x=0;x<=100;x++) {
        const a=x*.061+j*2+variant;
        g.lineTo(x,H*(.49+.084*j-.19*(.55+.42*cos(a))**3-.04*sin(a*3)-.011*cos(1.1*x)));
      }
      g.lineTo(100,H*(.60+j*.055));g.lineTo(0,H*(.62+j*.055));g.fill();
    }
    g.fillStyle='#fff1c6';for(let i=0;i<24;i++)g.fillRect((i*127)%99,H*(.72+.009*i),4+7*abs(sin(i)),.55);
    g.strokeStyle='#223a38';g.lineWidth=.85;
    for(let i=0;i<4;i++) {
      const x=38+i*6,y=H*.19+sin(i)*4;g.beginPath();g.moveTo(x-3,y);g.lineTo(x,y+1.7);g.lineTo(x+3,y-.7);g.stroke();
    }
    g.fillStyle='#213835';g.beginPath();g.moveTo(36,H*.79);g.lineTo(68,H*.78);g.lineTo(62,H*.83);g.lineTo(42,H*.83);g.fill();
    g.fillRect(50,H*.51,1,H*.29);g.fillStyle='#c04a2b';g.beginPath();g.moveTo(52,H*.52);g.lineTo(63,H*.71);g.lineTo(52,H*.72);g.fill();
    [...(variant?'长风':'春晓')].forEach((v,i)=>text(g,v,12,10+i*10,10,'#263c34'));g.fillRect(9,28,5,6);
  }
  // A concave tile bed, raised pan covers, round end tiles, shadow board and
  // swept corners share the same edge curve. Used for both halls and 亭 wings.
  const tiles=[0x41585c,0x344c51,0x394f52,0x485d5e,0x32484e];
  function courses(edge,cols,rows) {
    patch(silk,ink,cols,rows,(u,v)=>edge(u,v,-.03));
    for(let j=0;j<rows;j++)for(let k=0;k<cols;k++) {
      const tile=(u,v)=>edge((k+u)/cols,(j+v)/rows,.022+.042*(1-v)+.054*sin(PI*u));
      const c=tiles[(k*3+j*7+Math.floor(k*j/5))%5];
      patch(clay,c,4,1,tile);
      patch(clay,c,4,1,(u,v)=>{const q=tile(u,0);q[1]-=.078*(1-v);return q},()=>.64);
    }
    for(let i=0;i<cols;i++) {
      const [x,y,z]=edge((i+.5)/cols,0,.018);
      disc(ink,x,y,z,.089,.093,clay,9);disc(i%3===1?bronze:slate,x,y,z+.052,.045,.02,i%3===1?metal:clay,7);
      box(oak,x,y-.19,z-.14,.094,.13,.32);
    }
    for(const [h,r,c] of [[-.087,.089,dark],[-.143,.025,bronze]])tube(c,seq(17,i=>edge(i/16,0,h)),r,c===bronze?metal:clay,20);
  }
  function roof(w,d,eave,rise,overhang) {
    const lift=u=>.32*abs(2*u-1)**5;
    for(const s of sides)at(0,0,0,s<0?PI:0,()=>{
      const reach=s<0?d-.16:d;
      const edge=(u,v,h)=>[(2*u-1)*(w-.19*v),eave+rise*(.41*v+.59*v*v)+lift(u)*(1-.65*v)+h,reach*(1-v)];
      courses(edge,Math.round(w*7.4),8);
      for(const t of [0,1]) {
        const sign=2*t-1;
        tube(ink,[[sign*(w+.14),eave+.68,reach+.12],[sign*(w+.06),eave+.47,reach+.06],...seq(9,i=>edge(t,i/8,.105))],.084);
        ball(bronze,sign*(w+.14),eave+.68,reach+.12,.075,.086,.075,metal);
        patch(silk,ivory,8,1,(u,v)=>{
          const z=(d-.54)*(1-u),t=1-z/reach;
          return [sign*(w-overhang-.006),eave-.23+v*(rise*(.41*t+.59*t*t)+.31),z];
        });
      }
    });
    const ridge=seq(17,i=>[(i/8-1)*(w-.14),eave+rise+.13+.16*abs(i/8-1)**5,0]);
    tube(ink,ridge,.126,clay,20);tube(cedar,ridge.map(([x,y])=>[x,y-.13,0]),.098);
    for(const s of sides) {
      const x=w-.15,y=eave+rise+.23;
      tube(ink,[[s*(x-.5),y-.07,0],[s*x,y,0],[s*(x+.25),y+.21,0],[s*(x+.28),y+.37,0]],.089);
      disc(bronze,s*x,y,.108,.066,.04,metal,12);
    }
  }
  function bracket(x,y,z) {
    for(const [h,w,c] of [[-.28,.3,cedar],[-.19,.54,jade],[-.1,.37,oak],[0,.76,dark]])box(c,x,y+h,z,w,.103,.34);
    for(const s of sides)box(bronze,x+.21*s,y-.14,z+.181,.077,.073,.03,metal);
  }
  function lamp(x,y,z,s=1) {
    at(x,y,z,0,()=>{
      drum(dark,0,.42,0,.019,.35);ball(0xd32e19,0,0,0,.243,.34,.243,light,12);
      for(const side of sides) {
        drum(jade,0,.302*side,0,.133,.087,.133);drum(bronze,0,.256*side,0,.177,.035,.177,metal);
        ring(0xf19b46,0,.14*side,0,.222,.011,true,metal,14);
      }
      ball(bronze,0,-.39,0,.051,.057,.051,metal);drum(verm,0,-.53,0,.054,.21,.025);
    },s);
  }
  function lattice(w,h,divisions) {
    box(dark,0,0,0,w+.14,h+.15,.13);box(ivory,0,0,.076,w,h,.036,pane);
    const span=w/divisions;
    for(let i=0;i<=divisions;i++)box(cedar,i*span-w/2,0,.128,.055,h,.068);
    for(const s of sides) {
      box(cedar,0,s*(h*.5-.26),.129,w,.053,.07);
      for(let i=0;i<divisions;i++) {
        const x=(i+.5)*span-w/2;
        box(cedar,x,s*(h*.5-.13),.127,.034,.26,.05);
        box(cedar,x,s*(h*.5-.135),.127,span*.63,.034,.052);
      }
      box(oak,0,s*(h*.5+.05),.08,w+.24,.1,.29);
    }
  }
  function moon(r) {
    disc(dark,0,0,0,r+.11,.13);disc(ivory,0,0,.076,r,.045,pane,40);
    ring(jade,0,0,.108,r,.079,false,enamel,40);ring(bronze,0,0,.178,r-.025,.017,false,metal,40);
    for(const s of sides)for(const f of [.48,.73]) {
      const l=r*sqrt(1-f*f)*2;
      box(cedar,s*r*f,0,.129,.045,l,.049);box(cedar,0,s*r*f,.129,l,.045,.049);
    }
    ring(cedar,0,0,.135,r*.475,.027,false,clay);
    for(const s of sides)at(0,0,.14,0,()=>box(cedar,0,0,0,r*1.89,.042,.04),1,0,s*PI/4);
  }
  function door(x,z) {
    at(x,0,z,0,()=>{
      box(stone,0,.081,.92,2.14,.162,.75);box(0xb9b5a4,0,.21,.42,1.98,.13,.84);
      box(dark,0,1.41,.08,1.75,2.4,.19);
      for(const s of sides) {
        at(s*.39,1.77,.195,0,()=>lattice(.69,1.39,3));
        box(cedar,s*.38,.67,.227,.71,.7,.09);box(jade,s*.38,.67,.282,.57,.48,.038);
        disc(bronze,s*.114,1.03,.345,.061,.055,metal,10);ring(bronze,s*.114,.969,.39,.062,.014,false,metal,12);
      }
      box(oak,0,2.565,.12,1.94,.123,.32);
    });
  }
  function garden(height,flowers=false) {
    drum(jade,0,.06,0,.3,.12,.32,enamel);drum(celadon,0,.29,0,.29,.4,.43,enamel);
    drum(jade,0,.478,0,.45,.07,.45,enamel);drum(dark,0,.52,0,.41,.022);
    for(let j=0;j<6;j++) {
      const a=j*2.4,h=(height-.5)*(.66+.34*cos(4*j)**2),dx=.43*sin(a),dz=.37*cos(a);
      rod(0x6e8046,[.12*dx,.49,.12*dz],[dx,.5+h,dz],.026,.014);
      for(let k=0;k<9;k++) {
        const f=.27+.085*k,b=a+2.4*k;
        at(dx*f,.5+h*f,dz*f,b,()=>{
          patch(silk,[jade,0x396941,0x66924d,0x91a95b][(k+j)%4],2,3,(u,v)=>[(u-.5)*.16*sin(PI*v),.25*v+.094*sin(PI*v)-.024*abs(2*u-1),.44*v]);
        });
      }
      if(flowers)for(let k=0;k<5;k++)ball(j%2?ivory:0xe88b64,dx+.082*cos(k*tau/5),.55+h+.082*sin(k*tau/5),dz,.078,.078,.055,clay,6);
    }
  }
  function hall(x,z,w,d,h,rise,columns) {
    at(x,0,z,0,()=>{
      box(stone,0,.2,0,w*2+.18,.4,d*2+.17);box(paper,0,h*.5+.14,0,w*2,h-.18,d*2);
      box(dark,0,.41,0,w*2+.16,.15,d*2+.15);box(cedar,0,h-.22,0,w*2+.28,.23,d*2+.3);
      for(const s of sides) {
        for(const u of columns) {
          box(cedar,u,h*.5,d*s,.176,h-.12,.212);box(stone,u,.24,d*s,.256,.48,.266);
          bracket(u,h-.12,(d+.075)*s);
        }
        at(w*s,1.82,0,s*PI/2,()=>lattice(2.28,1.46,5));
      }
      at(0,1.83,-d,PI,()=>lattice(2*w-.82,1.56,Math.round(w*3)));
      const overhang=x>0?.215:.55;
      roof(w+overhang,d+.54,h,rise,overhang);
    });
  }
  function kettle() {
    ball(jade,0,.247,0,.33,.277,.33,enamel,15);drum(jade,0,.047,0,.215,.094,.29,enamel);
    drum(bronze,0,.448,0,.251,.045,.25,metal);drum(celadon,0,.504,0,.265,.078,.145,enamel);
    ball(oak,0,.574,0,.074,.055,.074);rod(jade,[.2,.14,0],[.44,.33,0],.126,.073,enamel);
    rod(jade,[.44,.32,0],[.518,.50,0],.076,.09,enamel);ring(bronze,.518,.506,0,.084,.019,true,metal,12);
    tube(bronze,[[-.303,.29,0],[-.323,.61,0],[0,.859,0],[.323,.61,0],[.303,.29,0]],.031,metal,16);
  }
  function gaiwan(x,y,z,s) {
    at(x,y,z,0,()=>{
      drum(ivory,0,.026,0,.132,.047,.204,enamel);drum(ivory,0,.12,0,.077,.16,.172,enamel);
      drum(blue,0,.208,0,.17,.022,.17,enamel);drum(ivory,0,.237,0,.158,.047,.056,enamel);
      drum(blue,0,.277,0,.036,.035,.052,enamel);
    },s);
  }
  const cafe=stop('海盐咖啡 · 渔村茶寮',()=>{
    hall(3.015,-1.01,1.38,1.7,3.27,1.16,[-1.31,1.31]);
    hall(-1.06,-.96,2.985,1.87,3.65,1.76,[-2.89,.99,2.91]);
    at(3.28,1.791,.707,0,()=>moon(.96));door(1.169,.906);
    at(-1.985,0,.94,0,()=>{
      // Open tea hatch: dark recess, tea caddies, slatted screen and a hot pot.
      box(dark,0,1.56,.06,3.62,2.41,.12);at(0,2.06,.14,0,()=>lattice(3.39,1.37,7));
      box(cedar,0,.658,.39,3.61,.94,.68);box(oak,0,1.127,.453,3.82,.105,.96);
      box(bronze,0,1.069,.889,3.74,.033,.055,metal);
      for(let j=-5;j<=5;j++)box(j%2?oak:0x875337,j*.315,.66,.74,.283,.666,.06);
      for(let i=0;i<4;i++) {
        const x=.48+i*.307,c=i%2?jade:0x96452c;
        drum(c,x,1.414,.472,.14,.47,.14,enamel);drum(bronze,x,1.676,.472,.15,.063,.15,metal);
        box(ivory,x,1.434,.614,.146,.21,.015);box(verm,x,1.44,.626,.05,.097,.01);
      }
      at(-.84,1.18,.62,.15,kettle,1.05);gaiwan(-.21,1.18,.694,.84);gaiwan(.163,1.18,.73,.84);
      for(let i=0;i<5;i++) {
        const x=(i-2)*.686;box(jade,x,2.493,.538,.663,.522,.049);
        box(bronze,x,2.31,.571,.65,.023,.014,metal);
        at(x,2.503,.575,0,()=>box(celadon,0,0,0,.139,.139,.014),1,0,PI/4);
      }
      box(cedar,0,2.77,.456,3.81,.114,.53);
      at(0,3.216,.81,0,()=>plaque('渔村茶寮',2.98,.786));
    });
    lamp(-3.865,2.52,1.657,1.13);lamp(.032,2.53,1.657,1.13);lamp(4.386,2.414,1.38,.84);
    at(-3.28,0,2.42,.27,()=>{
      for(const s of sides)rod(cedar,[s*.466,.02,.28],[s*.466,1.53,-.14],.05);
      rod(cedar,[0,.023,-.55],[0,1.51,-.15],.049);
      at(0,.889,.091,0,()=>{
        box(oak,0,0,0,1.038,1.297,.095);sheet(0,0,.06,.903,1.166,(g,H)=>{
          g.fillStyle='#fff2cf';g.fillRect(0,0,100,H);g.strokeStyle='#b59658';g.strokeRect(4,4,92,H-8);
          text(g,'新 茶',50,22,21,'#1c4542');['龙井','碧螺春','桂花乌龙'].forEach((v,i)=>text(g,v,49,47+22*i,17,'#563726'));
          g.fillStyle='#bd432c';g.fillRect(45,H-23,10,11);
        });
      },1,-.23);
    });
    at(-4.061,0,1.279,0,()=>garden(2.13,true),.79);at(4.096,0,1.213,0,()=>garden(2.51),.765);
    at(2.998,0,2.192,.128,()=>{
      drum(stone,0,.067,0,.4,.134,.42);drum(stone,0,.388,0,.295,.56,.212);
      drum(0xbab7a4,0,.717,0,.67,.136,.726,clay,24);ring(jade,0,.707,0,.71,.022,true,enamel);
      drum(oak,0,.809,0,.54,.048,.54);at(-.105,.834,-.114,0,kettle,.58);
      for(const s of sides)for(const t of sides) {
        gaiwan(.326*s,.834,.272*t,.64);const x=.784*s,z=.633*t;
        drum(blue,x,.046,z,.208,.092,.19,enamel);ball(ivory,x,.284,z,.232,.27,.232,enamel);
        for(const y of [.143,.409])ring(blue,x,y,z,.201,.016,true,enamel,16);
        drum(blue,x,.531,z,.19,.061,.211,enamel);
      }
    });
  });
  function brushes() {
    drum(ivory,0,.237,0,.194,.47,.234,enamel);drum(ink,0,.477,0,.216,.02);
    for(const y of [.064,.397,.471])ring(blue,0,y,0,.199+y*.075,.017,true,enamel,16);
    for(let i=-2;i<=2;i++)at(.048*i,.15,.057*cos(i*2),0,()=>{
      const h=.68+.18*cos(i*1.7);drum(i%2?oak:bamboo,0,h/2,0,.034,h,.044);
      drum(dark,0,h,0,.049,.127,.052);drum(bronze,0,h+.069,0,.057,.025,.057,metal);
      drum(ivory,0,h+.144,0,.051,.131,.068);drum(ink,0,h+.294,0,.068,.18,.004);
    },1,.13*sin(i),-.176*i);
  }
  function scroll(w,h,variant) {
    box(bamboo,0,0,0,w,h,.057);sheet(0,0,.037,w*.9,h*.82,(g,H)=>{
      if(variant===1)return landscape(g,H,1);
      g.fillStyle='#f6e9c8';g.fillRect(0,0,100,H);
      text(g,variant?'梅':'竹',15,18,17,'#1c4542');g.fillStyle='#c8422c';g.fillRect(12,32,7,9);
      for(let i=0;i<3;i++) {
        const x=27+36*i;
        g.strokeStyle='#2c4540';g.lineWidth=4-i;g.beginPath();g.moveTo(x,H);
        g.quadraticCurveTo(x-34,H*.55,x+17,12+i*23);g.stroke();
        for(let j=0;j<15;j++) {
          const u=j/15,y=H-(H-12-i*23)*u,v=x-68*u*(1-u)+17*u*u;
          g.fillStyle=variant?(j%2?'#c53c2a':'#df7353'):(j%2?'#426e5c':'#1f4943');
          g.beginPath();g.ellipse(v+11*sin(2*j),y,variant?5:3,variant?5:18,1.18*sin(2*j),0,tau);g.fill();
        }
      }
    });
    for(const s of sides)rod(dark,[-w*.58,s*h*.5,.01],[w*.58,s*h*.5,.01],.041);
  }
  const work=stop('潮汐工坊 · 画坊',()=>{
    hall(2.482,-1.01,1.91,1.812,3.575,1.23,[-1.83,.384,1.84]);
    hall(-1.85,-.89,2.36,1.946,4.118,1.601,[-2.256,2.256]);
    // Horse-head walls step up along the ends of the high studio roof.
    for(const s of sides)at(-1.85+s*2.408,0,-.89,s*PI/2,()=>{
      for(let j=-2;j<=2;j++) {
        const h=6.21-.56*abs(j),x=j*.913;
        box(paper,x,(h+3.6)/2,0,.917,h-3.6,.274);box(ink,x,h,0,1.05,.123,.425);
        box(slate,x,h+.092,0,.986,.072,.303);box(stone,x,h-.121,0,.978,.089,.32);
      }
    });
    door(1.915,.807);at(3.688,1.685,.828,0,()=>lattice(1.09,1.76,3));
    at(2.61,2.974,1.447,0,()=>plaque('潮汐画坊',2.95,.748));
    lamp(.923,2.365,1.548,.91);lamp(4.27,2.365,1.548,.91);
    at(-1.85,0,1.091,0,()=>{
      at(0,2.068,0,0,()=>lattice(3.949,2.662,8));
      box(jade,0,3.59,.114,4.22,.292,.25);box(bronze,0,3.479,.262,4.2,.036,.04,metal);
      rod(bamboo,[-2.13,3.194,.536],[2.13,3.194,.536],.056);
      for(const s of sides)rod(dark,[s*1.96,3.679,.12],[s*1.96,3.2,.54],.044);
      for(let i=0;i<3;i++) {
        const x=(i-1)*1.135,h=1.83+.164*cos(3*i);
        for(const s of sides)rod(dark,[x,3.218,.551],[x+s*.405,2.94,.585],.014);
        at(x,2.941-h/2,.583,.067*sin(i),()=>scroll(.94,h,i));
      }
    });
    at(-2.736,0,2.424,.339,()=>{
      for(const s of sides)rod(oak,[s*.738,.025,.294],[s*.155,2.18,-.177],.065);
      rod(cedar,[0,.029,-.779],[0,2.35,-.161],.059);
      at(0,1.35,.048,0,()=>{
        box(cedar,0,0,0,1.78,1.442,.129);box(bamboo,0,-.713,.138,1.947,.119,.34);
        sheet(0,0,.08,1.674,1.344,landscape,.42);box(oak,0,.731,.121,.297,.155,.145);disc(bronze,0,.74,.21,.044,.041,metal);
      },1,-.19);
    });
    at(-.808,0,2.184,.12,()=>{
      box(cedar,0,.603,0,1.725,.128,.955);box(oak,0,.688,0,1.826,.07,1.01);
      for(const s of sides)for(const t of sides)box(dark,.722*s,.287,.369*t,.106,.574,.117);
      at(-.386,.724,.189,.3,brushes);box(paper,.279,.77,0,.834,.09,.585);
      for(let j=0;j<3;j++)rod(j%2?ivory:0xe4d2ad,[-.761,.824,-.375+j*.154],[.42,.824,-.375+j*.154],.079);
      drum(ink,.502,.869,.203,.19,.1,.18);drum(verm,.307,.891,.348,.084,.134,.084);
    });
    at(-4.236,0,1.826,0,()=>garden(3.56),.892);at(-3.823,0,2.644,0,()=>garden(1.29,true),.644);
    at(4.058,0,1.447,0,()=>garden(2.03,true),.84);
  });
  function starMap(g,H) {
    g.fillStyle='#142e3d';g.fillRect(0,0,100,H);g.translate(50,H/2);g.strokeStyle='#d6ab62';g.lineWidth=.47;
    for(const r of [14,24,34,40,44]){g.beginPath();g.arc(0,0,r,0,tau);g.stroke()}
    for(let i=0;i<28;i++){g.rotate(tau/28);g.fillStyle='#d6ab62';g.fillRect(0,36,.66,7)}
    for(let i=0;i<105;i++) {
      g.fillStyle=i%3?'#bbcbbd':'#fff5d3';g.beginPath();g.arc(36*sin(i*7)*cos(i),36*sin(i*7)*sin(i),.42+.32*cos(i),0,tau);g.fill();
    }
    g.strokeStyle='#ffdc96';g.lineWidth=1.2;g.beginPath();
    for(const [x,y] of [[-24,7],[-21,-6],[-8,-4],[-7,6],[-24,7],[-7,6],[4,5],[15,0],[25,4]]) {
      g.lineTo(x,y);g.fillStyle='#fff0be';g.fillRect(x-1.6,y-1.6,3.2,3.2);
    }g.stroke();
  }
  function pavilion() {
    const R=2.166;
    drum(stone,0,.127,0,2.669,.254,2.669,clay,12);drum(0xb9baa9,0,.299,0,2.576,.092,2.58,clay,12);
    drum(oak,0,.362,0,2.29,.04,2.29,clay,12);ring(bronze,0,.387,0,1.66,.027,true,metal,40);
    for(let i=0;i<6;i++)at(0,0,0,i*PI/3,()=>{
      const x=R*.5,z=R*cos(PI/6);
      drum(cedar,x,1.69,z,.116,2.72,.109);drum(stone,x,.528,z,.19,.318,.146);
      for(const y of [.716,2.648,2.795])drum(bronze,x,y,z,.132,.053,.132,metal);
      bracket(x,3.027,z);box(dark,0,2.935,z,R+.12,.167,.19);box(jade,0,2.792,z,R,.166,.164);
      box(bronze,0,2.776,z+.087,R,.027,.02,metal);
      if(i!==0) {
        for(const y of [.615,1.078])box(cedar,0,y,z,R,.081,.084);
        for(let j=-3;j<=3;j++)box(jade,j*.277,.844,z,.042,.443,.044);
        for(const s of sides)at(.411*s,.842,z+.04,0,()=>box(bronze,0,0,0,.214,.214,.029,metal),1,0,PI/4);
      }
      // Both pagoda roofs share six radiating hips. Each eave peaks at its
      // junction with the next, leaving the vista through the front bay clear.
      for(const [r,neck,y,rise,lift,cols,rows] of [[2.871,1.22,3.201,.591,.422,12,5],[1.925,.151,4.139,.861,.28,8,5]]) {
        const edge=(u,v,h)=>{
          const a=2*u-1,b=r+(neck-r)*v;
          return [a*b*.5,y+rise*(.26*v+.74*v*v)+lift*a**4*(1-v)**2+h,b*cos(PI/6)];
        };
        courses(edge,cols,rows);
        const q=edge(1,0,.1);tube(ink,[[q[0]+.051,q[1]+.196,q[2]+.088],...seq(9,j=>edge(1,j/8,.094))],.076);
        ball(bronze,q[0]+.051,q[1]+.19,q[2]+.088,.067,.071,.067,metal);
      }
      if(i%2===0)for(const s of sides)lamp(s*1.22,2.712,2.184,.843);
    });
    drum(jade,0,3.89,0,1.27,.524,1.24,clay,6);drum(bronze,0,3.918,0,1.294,.053,1.294,metal,6);
    drum(ink,0,5.045,0,.27,.156,.155);drum(bronze,0,5.18,0,.13,.167,.055,metal);ball(bronze,0,5.348,0,.119,.161,.119,metal);
    at(0,3.318,2.658,0,()=>plaque('观星台',1.894,.572));
    box(dark,0,1.892,-1.825,1.884,1.91,.127);sheet(0,1.891,-1.752,1.799,1.799,starMap,.72);
    box(cedar,0,.781,-.688,1.82,.132,.828);for(const s of sides)box(dark,.74*s,.569,-.688,.135,.396,.769);
    for(let i=0;i<3;i++)rod(ivory,[-.67,.928,-.97+i*.159],[.04,.928,-.97+i*.159],.077);
    at(.506,.85,-.731,0,brushes,.563);
  }
  function armillary() {
    // 浑天仪: a graduated meridian, polar axis, equator, ecliptic and sight.
    drum(stone,0,.122,0,1.27,.244,1.27,clay,8);drum(0xc2bcaa,0,.277,0,1.173,.093,1.173,clay,8);
    drum(jade,0,.413,0,.994,.182,.846,enamel,12);ring(bronze,0,.491,0,.869,.04);
    for(let i=0;i<4;i++)at(0,0,0,i*PI/2+PI/4,()=>{
      tube(jade,[[0,.459,.877],[0,.76,.655],[0,1.105,.813],[0,1.247,1.026],[0,1.831,1.113]],.082,enamel);
      tube(bronze,[[0,.59,.844],[.127,.878,.857],[.042,1.041,1.04],[-.116,1.224,1.129],[0,1.492,1.146]],.035,metal);
      ball(bronze,0,1.714,1.077,.116,.108,.147,metal);drum(jade,0,.555,.784,.154,.093,.122);
    });
    at(0,1.905,0,0,()=>{
      ring(jade,0,0,0,1.126,.089,true,enamel,48);
      for(const s of sides)ring(bronze,0,s*.067,0,1.165,.024,true,metal,48);
      ring(bronze,0,0,0,1.066,.062,false,metal,48);ring(bronze,0,0,0,.955,.022,false,metal,48);
      for(let j=0;j<56;j++) {
        const a=j*tau/56,r=j%2?1.021:.962;
        rod(bronze,[r*cos(a),r*sin(a),0],[1.089*cos(a),1.089*sin(a),0],.016,.016,metal,4);
        if(j%2===0)ball(ivory,1.067*cos(a),1.067*sin(a),.062,.025,.025,.025,star,5);
      }
      at(0,0,0,1.23,()=>ring(bronze,0,0,0,1.03,.037,false,metal,40));
      at(0,0,0,0,()=>{
        ring(bronze,0,0,0,.934,.026,true,metal,40);ring(bronze,0,.071,0,.934,.016,true,metal,40);
        rod(bronze,[0,-1.038,0],[0,1.03,0],.034,.034,metal);
        at(0,0,0,.43,()=>ring(bronze,0,0,0,.81,.031,true,metal,40),1,.41);
        ball(celadon,0,0,0,.207,.207,.207,enamel,16);ring(bronze,0,0,0,.208,.018);
      },1,0,-.505);
      at(0,0,0,.93,()=>{
        rod(jade,[0,0,-.758],[0,0,.764],.062,.062,enamel);
        for(const s of sides)disc(bronze,0,0,s*.737,.086,.101,metal,12);
      },1,-.51);
    });
  }
  // Preserve the original local stream at the first tuft of the picnic mat.
  // Architecture and artwork above never consume the terrain survey RNG.
  let seed=1967279804;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const pitX=1.721,pitZ=1.893;
  function cushion(c) {
    ball(c,0,.158,0,.475,.177,.406,silk,14);ring(bamboo,0,.164,0,.399,.017,true,clay,16);
    ball(bronze,0,.322,0,.044,.014,.044,metal);
  }
  function blanket() {
    box(cedar,0,.047,0,3.41,.094,1.91);box(jade,0,.109,0,3.32,.057,1.82,silk);
    for(const s of sides) {
      for(let i=0;i<16;i++)rod(bamboo,[s*1.657,.072,(i-7.5)*.112],[s*(1.796+.044*rnd()),.035,(i-7.5)*.112+.031],.026,.018);
      for(const x of [1.159,1.25,1.533])box(ivory,x*s,.137,0,.037,.017,1.764);
      for(const z of [.514,.671,.772])box(z===.671?bamboo:ivory,0,.142,z*s,3.306,.014,z===.671?.126:.041);
      for(let j=0;j<10;j++)box(verm,(j-4.5)*.302,.157,.671*s,.102,.016,.075);
    }
    at(-1.174,.131,.084,.199,()=>cushion(bamboo),1.068);at(-1.137,.449,-.162,-.27,()=>cushion(ink),.904);
    at(.948,.132,-.301,-.321,()=>cushion(0xd06037));
    at(.013,.149,.181,.211,()=>{
      box(ink,0,.033,0,1.039,.064,.761);
      for(const s of sides)at(s*.242,.086,0,0,()=>{
        box(ivory,0,0,0,.471,.056,.686);box(jade,0,.032,0,.398,.017,.602);
        const pts=[[-.108,.05,-.171],[-.032,.05,.034],[.121,.05,-.018],[.066,.05,.181]];
        pts.forEach((a,j)=>{ball(ivory,...a,.027,.016,.027,star,6);if(j)rod(bamboo,pts[j-1],a,.008)});
      },1,0,.099*s);
    });
  }
  function hearth() {
    drum(ink,0,.074,0,.734,.148,.741,clay,16);
    for(let i=0;i<12;i++)at(0,0,0,i*tau/12,()=>{
      const h=.135+.077*rnd(),c=[0x6f6d66,0x7a7770,0x8a8478,0x9a958a][Math.floor(4*rnd())];
      put(clay,c,new T.DodecahedronGeometry(1).scale(.248,h,.204),0,h,.779);
    });
    drum(verm,0,.197,0,.518,.071,.492,light);
    for(let j=0;j<7;j++)at(0,0,0,j*tau/7,()=>{
      rod(cedar,[0,.218,.621],[0,.548,.105],.117,.096);rod(oak,[0,.205,.641],[0,.224,.617],.096,.094);
    });
    at(.828,0,-.523,.07,()=>{
      rod(cedar,[.423,.041,0],[.356,1.53,0],.069,.05);rod(oak,[.411,1.111,0],[.639,1.452,0],.045);
      rod(oak,[-.174,1.408,0],[.729,1.403,0],.048,.062);rod(ink,[0,1.195,0],[0,1.42,0],.027);
      at(0,.353,0,.133,kettle);
    });
  }
  const camp=stop('松林观星台',()=>{
    at(-1.533,0,-.704,.176,pavilion);at(3.198,0,-1.331,0,armillary);
    at(-1.329,0,2.561,.069,blanket,.987);at(pitX,0,pitZ,0,hearth);
    at(3.897,0,2.323,.238,()=>{
      for(let i=0;i<4;i++) {
        const x=i===3?0:(i-1)*.329,y=i===3?.411:.154;
        rod(cedar,[x,y,-.533],[x,y,.533],.154,.154,clay,9);disc(bamboo,x,y,.539,.116,.016);disc(oak,x,y,.553,.062,.016);
      }
      box(oak,0,.596,0,1.133,.126,1.233);at(0,.667,0,0,()=>cushion(jade),1.169);
    });
    // A small string of silk lights traces the Dipper above the instrument.
    const cord=[[.44,3.55,-2.19],[1.24,3.392,-2.264],[2.111,3.47,-2.411],[2.822,3.699,-2.501],[3.738,4.004,-2.65],[4.416,4.42,-2.736]];
    tube(dark,cord,.018);for(const [x,y,z] of cord.slice(1))lamp(x,y-.229,z,.386);
    drum(cedar,4.416,2.218,-2.736,.069,4.436,.046);ball(bronze,4.416,4.483,-2.736,.087,.119,.087,metal);
    at(-4.037,0,1.501,0,()=>garden(1.933,true),.764);at(4.144,0,.237,0,()=>garden(2.108),.776);
  });
  function tongues(mat,count,height,radius,offset) {
    const group=stop('Hearth',()=>{
      for(let i=0;i<count;i++) {
        const a=i*tau/count,h=height*(.65+.36*rnd());
        patch(mat,mat===flame?ivory:verm,9,8,(u,v)=>{
          const r=radius*(.84+.409*sin(PI*v*1.48))*(1-v)**.661,d=offset*(1-v*.457);
          return [d*sin(a)+r*sin(u*tau)+.111*v*sin(6*v+a),h*v,d*cos(a)+r*cos(u*tau)+.044*sin(v*6)];
        });
      }
    });
    group.position.set(pitX,.344,pitZ);camp.add(group);return group;
  }
  const outer=tongues(ember,6,1.081,.226,.213),core=tongues(flame,4,.809,.163,.328);
  const sparks=stop('Fireflies',()=>{
    for(let i=0;i<15;i++) {
      const a=tau*rnd(),r=.193+.429*rnd();ball(bronze,r*sin(a),i/15*1.417,r*cos(a),.026,.051,.027,light,5);
    }
  });camp.add(sparks);
  const steamMaterial=finish('Tea steam',1,0,0xe6dec3);steamMaterial.transparent=true;steamMaterial.depthWrite=false;
  const steam=stop('Steam',()=>{
    for(const s of sides)tube(ivory,seq(9,j=>[.057*sin(j*.86+s)+.05*s,j*.086,.031*cos(j+s)]),.016,steamMaterial,14);
  });cafe.add(steam);
  function update(t,night) {
    const flicker=.113*sin(8.744*t)+.081*sin(15.12*t)+.06*sin(19.9*t);
    pane.emissiveIntensity=.196+1.17*night;light.emissiveIntensity=.327+(1.66+.074*sin(2.72*t))*night;
    star.emissiveIntensity=.396+2.13*night;metal.emissiveIntensity=.205+.473*night;
    ember.emissiveIntensity=1.332+night*.53+flicker;flame.emissiveIntensity=1.977+night*.934-flicker;
    outer.scale.y=1+flicker;outer.rotation.y=t*.746;core.scale.y=.887+.158*sin(11.87*t);core.rotation.y=-t*.917;
    sparks.position.set(pitX+.108*sin(t*2.58),.822+.164*sin(t*3.26),pitZ);sparks.rotation.y=t*.687;
    steam.position.set(-2.291+.034*sin(1.74*t),1.728,1.48);steam.rotation.y=t*.78;steam.scale.y=.87+.18*sin(t*2.2);
    steamMaterial.opacity=.326+.08*sin(t*1.34);
  }
  update(0,0);return {cafe,work,camp,update};
};
