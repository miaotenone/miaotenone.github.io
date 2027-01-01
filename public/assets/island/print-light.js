// Color proof: local light, large-scale halation, ink-tinted shadows and a soft falloff.
function printLight(T,scene,camera,canvas,signal){
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'});
  const soft=renderer.extensions.has('EXT_color_buffer_float');
  const type=soft?T.HalfFloatType:T.UnsignedByteType, options={type,depthBuffer:false};
  const gl=renderer.getContext(),limit=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  // Older WebGL2 implementations may only support multisampling on RGBA8.
  const counts=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)||[];
  const colors=counts(soft?gl.RGBA16F:gl.RGBA8),depths=counts(gl.DEPTH_COMPONENT24);
  const samples=[4,2].find(n=>colors.includes(n)&&depths.includes(n))||0;
  const sheet=new T.WebGLRenderTarget(4,4,{type,depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)});
  const targets=Array.from({length:4},()=>new T.WebGLRenderTarget(2,2,options));
  const quad=new T.Mesh(new T.PlaneGeometry(2,2)),post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,.01,2);
  quad.position.z=-1;post.add(quad);
  quad.frustumCulled=false;post.updateMatrixWorld(true);ortho.updateMatrixWorld(true);
  post.matrixWorldAutoUpdate=ortho.matrixWorldAutoUpdate=false;
  function shader(uniforms,fragment){
    return new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms,
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`varying vec2 v;${fragment}`});
  }
  const input={value:sheet.texture},dir={value:new T.Vector2()},pass={value:0},night={value:1},dusk={value:1};
  const ultra={value:0},indoor={value:0},aa={value:0},texel={value:new T.Vector2()},clip={value:new T.Vector4()};
  const depth={value:sheet.depthTexture},source={value:new T.Vector3()},dawn={value:0},wind={value:0};
  const cloudCover={value:0},rain={value:0},snow={value:0},fog={value:0},afterglow={value:0},starVisibility={value:1},windScale={value:1};
  const seconds={value:0},flow={value:new T.Vector2()},drift={value:new T.Vector2()},eyeWorld={value:new T.Matrix4()};
  scene.fog=new T.Fog(0x9887b5,24,60);
  const mist={value:scene.fog.color},overcast={value:0};
  const viewDepth=`
    uniform highp sampler2D depth;uniform vec4 clip;uniform vec3 source;
    float distanceAt(vec2 uv){return clip.x/(clip.y-clip.z*texture2D(depth,uv).x);}
    float luminance(vec3 c){return dot(c,vec3(.23,.65,.12));}`;
  const noise=`
    float speck(vec2 p){vec3 v=fract(vec3(p.xyx)*vec3(.143,.153,.191));v+=dot(v,v.yzx+19.);return fract((v.x+v.y)*v.z);}
    float wash(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);return mix(mix(speck(i),speck(i+vec2(1,0)),f.x),mix(speck(i+vec2(0,1)),speck(i+1.),f.x),f.y);}`;

  // Share the estate survey between falling drops and the surfaces they hit.
  // Only roofs within reach of the weather volume need testing on the GPU.
  const estate=typeof islandEstate==='undefined'?null:islandEstate;
  const buildings=estate?.shelters||estate?.buildings||[],capacity=Math.max(1,buildings.length);
  const roofs={value:Array.from({length:capacity},()=>new T.Vector4())};
  const heights={value:new Float32Array(capacity)},roofCount={value:0};
  function nearbyRoofs(eye){
    let count=0;
    for(const {x,z,w,d,h} of buildings){
      const worldX=estate.origin+x;
      if(Math.abs(eye.x-worldX)>w/2+42||Math.abs(eye.z-z)>d/2+42)continue;
      roofs.value[count].set(worldX,z,w/2,d/2);heights.value[count++]=h;
    }
    roofCount.value=count;
  }
  const exposure=`
    uniform int roofCount;uniform vec4 roofs[${capacity}];uniform float heights[${capacity}];
    bool sheltered(vec3 p){
      for(int i=0;i<roofCount;i++){
        vec4 r=roofs[i];
        // Keep the top face exposed despite depth quantization at the roofline.
        if(p.y<heights[i]-.005&&all(lessThan(abs(p.xz-r.xy),r.zw)))return true;
      }
      return false;
    }`;
  // One instanced draw in world space. Wrap in a box around the viewer,
  // fading at the seam; moving the eye doesn't drag the precipitation along.
  const air=new T.Scene(),flakes=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  const shower=new T.Mesh(flakes,new T.ShaderMaterial({
    uniforms:{seconds,flow,drift,rain,snow,night,texel,depth,clip,roofs,heights,roofCount},
    transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:noise+exposure+`
      uniform float seconds,rain,snow;uniform vec2 flow,drift,texel;
      varying vec2 p;varying float strength,ice;
      void main(){
        float id=float(gl_InstanceID);
        vec3 seed=vec3(speck(vec2(id,4.)),speck(vec2(id,7.)),speck(vec2(id,12.)));
        ice=step(rain,speck(vec2(id,17.))*(rain+snow));
        float size=speck(vec2(id,29.)),speed=mix(8.+4.*size,1.+.8*size,ice);
        vec3 box=vec3(42.,28.,42.);
        vec3 offset=seed*box;
        offset.y-=speed*seconds;
        offset.xz+=drift*(.78+.42*size)+ice*.44*sin(seed.xy*60.+seconds*vec2(1.6,1.1));
        offset=mod(offset-cameraPosition+box*.5,box)-box*.5;
        vec3 world=cameraPosition+offset;
        vec3 edge=smoothstep(.36*box,.5*box,abs(offset));
        strength=(1.-max(max(edge.x,edge.y),edge.z))*smoothstep(.72,2.2,length(offset));
        if(sheltered(world))strength=0.;
        vec4 eye=viewMatrix*vec4(world,1.);
        float pixel=-2.*eye.z*texel.y/projectionMatrix[1][1];
        vec3 velocity=mat3(viewMatrix)*vec3(flow.x,-speed,flow.y);
        vec2 stroke=velocity.z*eye.xy-velocity.xy*eye.z;
        vec2 right=normalize(vec2(-stroke.y,stroke.x)+.00001);
        float width=clamp(pixel*1.5,.006,.045);
        vec3 streak=vec3(right*position.x*width,0.)+velocity*position.y*.032;
        eye.xyz+=mix(streak,position*max(pixel*2.,.027+.061*size),ice);
        strength*=mix(.32+.33*size,.66+.33*size,ice);
        p=position.xy*2.;gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:viewDepth+`uniform float night;uniform vec2 texel;varying vec2 p;varying float strength,ice;
      void main(){
        // Compare view depths since the scenery pass can trim its far plane.
        if(1./gl_FragCoord.w>distanceAt(gl_FragCoord.xy*texel))discard;
        float alpha=strength*(1.-smoothstep(.08,1.,dot(p,p)));
        vec3 color=mix(vec3(.72,.86,.96),vec3(1.12,1.18,1.21),ice);
        gl_FragColor=vec4(color*(1.-night*(.56-.16*ice)),alpha);
        #include <colorspace_fragment>
      }`
  }));
  shower.frustumCulled=false;air.add(shower);
  // Project a view ray into the directional light once, then walk it up to
  // the first surface. Alpha of the existing 1/4 bloom buffer holds scattered
  // light, so this doesn't add a render target, draw or second shadow map.
  const sunShadow={value:null},shadowView={value:new T.Matrix4()},
    sight={value:new T.Vector2()},heightRow={value:new T.Vector4()};
  const blur=shader({tex:input,dir,pass,depth,clip,source,wind,ultra,sunShadow,shadowView,sight,heightRow},viewDepth+`
    uniform sampler2D tex;uniform vec2 dir;uniform int pass;uniform float wind;
    uniform sampler2D sunShadow;uniform mat4 shadowView;uniform vec2 sight;uniform vec4 heightRow;uniform float ultra;
    #include <packing>
    float volume(float depthZ){
      vec3 ray=vec3((v*2.-1.)*sight,-1.);
      float lengthZ=min(depthZ,34.),stepZ=lengthZ/16.;
      vec3 stepS=mat3(shadowView)*ray*stepZ;
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 uvz=shadowView[3].xyz+stepS*jitter;
      float dy=dot(ray,heightRow.xyz)*stepZ,y=heightRow.w+dy*jitter;
      float sum=0.;
      for(int i=0;i<16;i++){
        vec2 edge=abs(uvz.xy-.5);
        float inside=1.-smoothstep(.425,.495,max(edge.x,edge.y));
        float blocker=unpackRGBAToDepth(texture2D(sunShadow,uvz.xy));
        float lit=mix(.72,step(uvz.z-.00021,blocker),inside);
        sum+=lit*(1.-smoothstep(-1.,11.,y));
        uvz+=stepS;y+=dy;
      }
      return sum*stepZ/26.;
    }
    vec4 tap(float i){
      vec4 s=texture2D(tex,v+i*dir);
      if(pass==0){
        float h=mix(luminance(s.rgb),max(max(s.r,s.g),s.b),.38);
        s.rgb=min(s.rgb,vec3(4.))*smoothstep(.78,1.56,h);
      }
      return s;
    }
    void main(){
      vec4 c=tap(0.)*.227027+(tap(1.384615)+tap(-1.384615))*.316216+(tap(3.23077)+tap(-3.23077))*.07027;
      if(source.z>0.){
        if(pass==0)c.a=ultra>.5?volume(distanceAt(v)):smoothstep(clip.w+3.,clip.w+29.,distanceAt(v));
        if(pass==2){
          vec2 delta=source.xy-v;float visibility=0.;
          for(int i=0;i<12;i++){
            vec2 at=v+delta*(.085+float(i)*.078);
            visibility+=ultra>.5?smoothstep(clip.w+3.,clip.w+29.,distanceAt(at)):texture2D(tex,at).a;
          }
          // Break the broad shaft up as the light filters between the clouds.
          float angle=atan(delta.x,abs(delta.y)+.001)+wind*.05;
          float gap=.66+.17*sin(11.*angle+.31)+.10*sin(23.*angle)+.07*sin(41.*angle-.9);
          float aperture=ultra>.5?smoothstep(clip.w+3.,clip.w+29.,distanceAt(source.xy)):texture2D(tex,source.xy).a;
          c.a=gap*(visibility/12.)*aperture;
        }
      }
      gl_FragColor=c;
    }`);
  const print=shader({tex:{value:sheet.texture},a:{value:targets[1].texture},b:{value:targets[3].texture},
    depth,clip,source,night,texel,indoor,ultra,aa,cloudCover,rain,snow,fog,mist,
    sight,eyeWorld,seconds,drift,roofs,heights,roofCount},viewDepth+noise+exposure+`
    uniform sampler2D tex,a,b,slopes;uniform float night,indoor,ultra,aa,cloudCover,rain,snow,fog,seconds;
    uniform vec2 texel,sight,drift;uniform mat4 eyeWorld;uniform vec3 mist;
    // A cell has one impact site per cycle. The bright pin at contact
    // opens into a pair of receding rings, in metres along the surface.
    float impact(vec2 xz,float pixel){
      vec2 tile=mat2(.89,.456,-.456,.89)*xz*1.47,cell=floor(tile);
      float t=seconds*(1.27+.74*speck(cell+7.))+speck(cell)*8.;
      vec2 seed=cell+floor(t)*.731;
      vec2 delta=fract(tile)-.21-.58*vec2(speck(seed),speck(seed+3.1));
      float age=fract(t),r=length(delta),width=.012+min(.038,pixel);
      float radius=(.14+.10*speck(seed+2.))*age;
      float wave=abs(r-radius);
      float ring=1.-smoothstep(0.,width,wave);
      ring+=.43*(1.-smoothstep(0.,width,abs(r-radius+.052)));
      float splash=(1.-smoothstep(.01,.055,r))*(1.-smoothstep(.02,.15,age));
      return (ring*(1.-age)*(.63+.36*delta.y/max(.001,r))+splash)*step(speck(seed+6.),rain*.78);
    }
    // Trace a short reflected ray against the existing depth buffer. On a
    // hit, reproject to the measured depth to avoid bands between steps.
    vec3 reflection(vec3 ray,float z,float ripple){
      vec3 bounce=reflect(ray,vec3(0.,1.,0.))*mat3(eyeWorld);
      vec3 sky=mist*1.32;
      if(bounce.z>-.1||z>18.)return sky;
      vec2 start=(v*2.-1.)*sight*z;
      vec2 offset=vec2(.003,.016)*ripple;
      float stepZ=.55;
      for(int i=0;i<5;i++){
        vec2 uv=.5+.5*(start+stepZ*bounce.xy)/((z-stepZ*bounce.z)*sight)+offset;
        if(any(greaterThan(abs(uv-.5),vec2(.5))))break;
        float hit=distanceAt(uv);
        if(hit>z+.08&&hit<z-stepZ*bounce.z){
          uv=.5+.5*(start+(z-hit)/bounce.z*bounce.xy)/(hit*sight)+offset;
          float edge=max(abs(uv.x-.5),abs(uv.y-.5));
          return mix(texture2D(tex,uv).rgb,sky,.11+.89*smoothstep(.41,.5,edge));
        }
        stepZ*=2.;
      }
      return sky;
    }
    vec3 weather(vec3 c,float z){
      // Unproject the visible surface, including custom rock, water and
      // garden shaders. No extra scene traversal or material replacements.
      vec3 ray=mat3(eyeWorld)*vec3((v*2.-1.)*sight,-1.);
      vec3 p=eyeWorld[3].xyz+ray*z;
      vec3 n=cross(dFdx(p),dFdy(p));
      float up=n.y/max(.00000001,length(n));
      if(z>=clip.y-.01)return c;
      float range=length(ray)*z;
      float clear=1.-smoothstep(30.,42.,range);
      float cover=1.-smoothstep(85.,145.,range);
      bool covered=clear>0.&&sheltered(p);
      if(cloudCover>.01&&range<90.&&!covered){
        vec2 q=(p.xz-drift*.83)*.054;
        float bank=wash(q)+.32*wash(q*2.7);
        float shade=smoothstep(.85-.75*cloudCover,1.2-.67*cloudCover,bank);
        c*=1.-shade*(1.-smoothstep(60.,90.,range))*.35*(1.-.67*night)*min(1.,cloudCover*3.);
      }
      if(max(rain*clear,snow*cover)>.01&&up>.74&&!covered){
        float facing=smoothstep(.74,.98,up);
        float grain=.61*wash(p.xz*1.35)+.195;
        if(clear>0.)grain+=clear*(.24*wash(p.xz*6.4)+.15*wash(p.xz*26.)-.195);
        // Water has its own specular response, even high on a hillside.
        float ground=step(.76,texture2D(tex,v).a)*smoothstep(-.13,-.04,p.y);
        if(rain*clear>.01){
          // On the open ground the olive lawn absorbs water. Glazed tiles and
          // stone stay specular; compare chroma before adding any highlights.
          float lawn=(1.-smoothstep(.006,.016,abs(p.y)))*smoothstep(.05,.24,(c.g-max(c.r,c.b))/max(.001,c.g));
          float pool=smoothstep(.32,.68,grain);
          float angle=1.-clamp(-normalize(ray).y,0.,1.);
          float drops=impact(p.xz,range*texel.y*sight.y*2.);
          vec3 wet=c;
          if(ground>0.&&lawn<.99){
            float sheen=(.32+.57*pool)*(.05+.67*angle*angle);
            vec3 image=reflection(ray,z,grain-.5+drops);
            wet=mix(c,mix(c*.52,image,sheen),ground);
          }
          wet+=vec3(.59,.72,.86)*drops*(1.-.56*night)*(1.-smoothstep(10.,24.,range));
          wet=mix(wet,c*(.54+.18*grain),lawn);
          c=mix(c,wet,facing*rain*clear);
        }
        if(snow>.01){
          float dust=smoothstep(.44-.37*snow,.86-.37*snow,grain);
          vec3 powder=mist*(.9+.46*grain)+.53*c;
          c=mix(c,powder,.87*snow*dust*facing*ground*cover);
        }
      }
      // Depth extinction also reaches water meshes that don't use Three fog.
      float air=range/(1.+max(0.,eyeWorld[3].y-8.)*.05);
      float veil=fog*smoothstep(3.,32.,air)+(.74*rain+.89*snow)*smoothstep(5.,78.,air);
      return mix(c,mist,min(1.,veil));
    }
    // Opposed differences cancel on a slope. Limit the radius in world space
    // so distant silhouettes cannot cast a dark outline onto the landscape.
    float crease(float z,vec2 stepUV,float radius){
      vec2 d=z-vec2(distanceAt(v+stepUV),distanceAt(v-stepUV));
      vec2 occ=clamp(d/radius,-1.,1.)*(1.-smoothstep(vec2(.14),vec2(.78),abs(d)));
      return max(0.,occ.x+occ.y-.10);
    }
    float contact(float z){
      float r=clamp(74./z,2.,9.)*(.001/texel.y);
      vec2 d=r*texel;float span=max(.012,z*d.y*.72);
      float sum=crease(z,vec2(d.x,0.),span)+crease(z,vec2(0.,d.y),span)
               +crease(z,1.43*d,span*2.)+crease(z,1.43*vec2(-d.x,d.y),span*2.);
      if(ultra>.5){
        sum+=crease(z,d*vec2(.48,1.),span)+crease(z,d*vec2(-1.,.48),span)
            +crease(z,d*vec2(.94,-2.),span*2.)+crease(z,d*vec2(2.,.94),span*2.);
        sum*=.5;
      }
      return 1.-min(.34,sum*.102);
    }
    vec3 detail(vec3 c){
      vec2 d=texel*vec2(1.,-1.);
      vec3 nw=texture2D(tex,v-d).rgb,se=texture2D(tex,v+d).rgb;
      vec3 ne=texture2D(tex,v+texel).rgb,sw=texture2D(tex,v-texel).rgb;
      vec3 average=.25*(nw+ne+sw+se);
      // Directional edge filtering for targets without multisample support.
      if(aa>.5){
        vec2 diff=vec2(luminance(nw-se),luminance(ne-sw));
        vec2 along=vec2(diff.x+diff.y,diff.x-diff.y);
        float contrast=length(along);
        along*=texel*.65/max(.001,contrast);
        vec3 filtered=(texture2D(tex,v+along).rgb+texture2D(tex,v-along).rgb)*.5;
        c=mix(c,filtered,.76*smoothstep(.045,.18,contrast));
      }
      vec3 bound=.018+.14*min(c,average);
      return c+clamp((c-average)*(.20+.14*ultra),-bound,bound);
    }
    void main(){
      vec2 p=v-.5;float z=distanceAt(v);vec3 c=detail(texture2D(tex,v).rgb);
      if(z<clip.w+17.)c*=mix(contact(z),1.,smoothstep(clip.w+5.,clip.w+17.,z));
      vec4 wide=texture2D(b,v);
      float vermilion=smoothstep(.36,.78,c.r-c.g)*(1.-smoothstep(.05,.24,c.g));
      vec4 bloom=texture2D(a,v);
      c+=(bloom.rgb*.139+wide.rgb*.19)*(1.-.36*indoor-.19*night)*(1.-.94*vermilion);
      if(source.z>0.){
        // The nearby shadow map stops kilometres short of the skyline. Sample
        // across the solar disc so a ridge can occlude both kinds of shaft.
        vec2 r=.007/sight;
        float covered=texture2D(slopes,source.xy).a*2.;
        covered+=texture2D(slopes,source.xy+vec2(r.x,0.)).a+texture2D(slopes,source.xy-vec2(r.x,0.)).a;
        covered+=texture2D(slopes,source.xy+vec2(0.,r.y)).a+texture2D(slopes,source.xy-vec2(0.,r.y)).a;
        float strength=source.z*(1.-covered/6.);
        vec2 q=(source.xy-v)*vec2(texel.y/texel.x,1.);
        float fan=exp(-dot(q,q)*5.)*smoothstep(-.015,.19,q.y)*(1.-smoothstep(.26,.71,q.y));
        float air=smoothstep(.0,clip.w+6.,z)*smoothstep(.12,.85,wide.a);
        c+=vec3(.39,.198,.063)*strength*fan*air;
        // Below the eaves the unlit parts of the mist remain cool. The
        // scattering terminates at the near geometry and fades above the river.
        float reach=exp(-dot(q,q)*2.8)*smoothstep(3.,17.,z)*(1.-smoothstep(34.,clip.y-4.,z));
        c+=vec3(.156,.069,.018)*ultra*strength*reach*bloom.a*(1.-.85*vermilion);
      }
      if(indoor<.5&&max(max(cloudCover,fog),max(rain,snow))>.01)c=weather(c,z);
      c*=1.055-.24*dot(p,p)-.058*indoor;
      c=pow(max(vec3(0.),c),vec3(1.04,1.047,1.035));
      c+=mix(vec3(.005,.008,.010),vec3(.005,.007,.012),night)*(1.-smoothstep(.0,.31,luminance(c)));
      c=c*(1.+c*.18)/(1.+c*.52);
      // Roll highlights into paper white without clipping lamps and windows.
      c=min(c,vec3(.64))+.36*(1.-exp(-max(c-.64,vec3(0.))/.36));
      c=mix(vec3(luminance(c)),c,1.025);
      gl_FragColor=vec4(max(c,vec3(0.)),1.);
      #include <colorspace_fragment>
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      gl_FragColor.rgb+=(grain-.5)*.009;
    }`);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const key=new T.DirectionalLight(),fill=new T.HemisphereLight(0xffffff,0xffcbd6,1.5);
  key.castShadow=true;key.target.position.set(1,0,1);
  Object.assign(key.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:.6,far:92});
  scene.add(key,key.target,fill);
  // Keep kilometre-scale rock faces out of the close camera's depth range.
  // Project them from the very same eye as the foreground, including zoom.
  renderer.setClearAlpha(0);
  const sun={value:new T.Vector3()},mistStart={value:46};
  const range=limestoneCoast(T,noise,{mist,night,dusk,sun,overcast,rain,snow,fog});
  const slopes={value:range.target.texture};
  print.uniforms.slopes=slopes;
  const sky=new T.Mesh(new T.SphereGeometry(1,112,56),new T.ShaderMaterial({
    uniforms:{mist,night,dusk,sun,slopes,texel,mistStart,dawn,wind,ultra,cloudCover,overcast,rain,snow,fog,afterglow,starVisibility},
    transparent:true,depthWrite:false,side:T.BackSide,blending:T.CustomBlending,
    blendSrc:T.OneMinusDstAlphaFactor,blendDst:T.DstAlphaFactor,
    vertexShader:`varying vec3 ray;uniform float mistStart;
      void main(){
        ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        // Early depth rejection keeps the landscape shader off the foreground.
        p.z=p.w*(projectionMatrix[3][2]/mistStart-projectionMatrix[2][2]);gl_Position=p;
      }`,
    fragmentShader:noise+`varying vec3 ray;uniform vec3 mist,sun;uniform float dusk,night,dawn,wind,ultra;
      uniform float cloudCover,overcast,rain,snow,fog,afterglow,starVisibility;
      uniform sampler2D slopes;
      uniform vec2 texel;
      void main(){
        vec3 d=normalize(ray);float y=d.y,r=distance(d,sun);
        float moon=smoothstep(.40,.95,night),fire=dusk*(1.-moon);
        float east=exp(-r*2.9),side=dot(d.xz,vec2(-sun.z,sun.x));
        vec3 zenith=mix(mix(vec3(.116,.39,.53),vec3(.117,.189,.28),dusk),vec3(.004,.012,.042),moon);
        vec3 c=mix(mist,zenith,smoothstep(-.012,.265,y));
        vec3 copper=mix(vec3(1.,.38,.095),vec3(1.,.238,.048),dawn);
        vec3 glow=mix(mix(vec3(1.,.75,.39),copper,dusk),vec3(.081,.143,.24),moon);
        c+=glow*(exp(-r*7.)*.63+exp(-abs(y-sun.y)*9.)*(.025+.61*fire)*east);
        c+=vec3(.25,.108,.033)*fire*exp(-abs(y-.095)*12.);

        // Two scales of wind-sheared cloud, anchored to the panorama. The
        // domain bends with elevation; fine curls drift past the slower layer.
        vec2 q=d.xz*(4.6/max(.21,y+.16))+vec2(wind,.23*wind);
        q+=.39*vec2(wash(q*.71),wash(q.yx*.58))-.2;
        mat2 turn=mat2(.8,.6,-.6,.8);
        float vapor=.45*wash(q)+.27*wash(turn*q*2.13+vec2(.37*wind,2.73))+.17*wash(q*4.75)+.11*wash(turn*q*10.5);
        if(ultra>.5)vapor+=.036*(wash(q*19.8)-.5);
        float veil=smoothstep(.54-.35*cloudCover,.86-.33*cloudCover,vapor)*smoothstep(.014,.105,y)*(1.-.71*exp(-r*13.));
        float gilded=1.-smoothstep(.495,.707,vapor);
        vec3 cloud=mix(vec3(1.08,1.11,1.06),mix(vec3(.41,.105,.086),vec3(1.72,.77,.188),gilded),fire);
        cloud=mix(cloud,vec3(.083,.128,.197),moon);
        float deck=smoothstep(.55,.95,cloudCover)*smoothstep(-.01,.23,y);
        c=mix(c,cloud,clamp(veil*(.69-.35*moon)+deck*.45,0.,1.));
        c+=vec3(1.,.50,.13)*fire*(.17+.71*east)*veil*gilded;
        // Stereographic coordinates preserve round points at the zenith.
        vec2 stars=d.xz*(144./max(.5,1.+y)),cell=floor(stars);
        vec2 center=.19+.62*vec2(speck(cell+2.1),speck(cell-4.3));
        float key=speck(cell),radiusPx=max(.072,length(fwidth(stars))*.48);
        float point=1.-smoothstep(.014,radiusPx,length(fract(stars)-center));
        c+=vec3(.93,.96,1.)*moon*starVisibility*(1.-veil)*smoothstep(.89,.994,key)*smoothstep(.04,.17,y)*point;
        c+=vec3(.62,.19,.07)*afterglow*exp(-abs(y-.08)*7.)*(1.-.75*moon);
        c=mix(mist,c,smoothstep(-.008,.053,y));

        // Limb darkening and thin filaments crossing the rising sun.
        float radius=.023+.005*fire+.002*moon,edge=max(.00035,.73*fwidth(r));
        float height=(y-sun.y)/radius;
        vec3 seal=mix(vec3(2.3,.39,.042),vec3(4.5,2.35,.69),smoothstep(-1.,.91,height));
        seal*=1.-.38*smoothstep(.69,1.,r/radius);
        float ribbon=wash(vec2(19.*side-.53*wind,y*386.+.62*sin(side*42.)));
        seal*=1.-.53*smoothstep(.53,.89,ribbon)*(1.-smoothstep(-.62,.61,height));
        c+=glow*fire*(.76*exp(-r*17.)+1.2*exp(-abs(r-radius)*105.));
        vec3 disk=mix(vec3(2.6,1.58,.68),seal,smoothstep(.1,.81,dusk));
        float lunar=1.-.21*wash(vec2(side,y)*181.)-.12*wash(vec2(side,y)*69.);
        disk=mix(disk,vec3(1.06,1.35,1.74)*lunar,moon);
        c+=mix(vec3(1.,.60,.22),vec3(.32,.47,.70),moon)*exp(-abs(r-radius)*62.)*.55;
        c=mix(c,disk,1.-smoothstep(radius-edge,radius+edge,r));
        // A low illuminated underside at night; steel blue ridges by day.
        // Let the last warm band of twilight show beneath the cloud deck.
        vec3 ceiling=mist*mix(vec3(.46,.53,.65),vec3(1.19,1.21,1.24),smoothstep(.20,.77,vapor));
        ceiling+=glow*fire*(.15+.52*east)*exp(-abs(y-.08)*6.);
        c=mix(c,ceiling,overcast*(.74+.26*smoothstep(.01,.14,y)));

        // Open water beyond the coast mesh joins the foot of each cliff.
        float slope=y/max(.0001,length(d.xz));
        vec2 uv=gl_FragCoord.xy*texel;
        vec4 rock=texture2D(slopes,uv);
        // The camera may be looking down on the foot of a cliff. Only the
        // mirror image and open water can move, even below eye level.
        float under=(1.-smoothstep(-.003,.001,slope))*(1.-smoothstep(.51,.98,rock.a));
        if(under>0.){
          float drift=.77*d.x-.47*d.z;
          float ripples=wash(vec2(drift*98.-wind*3.,slope*1080.+wind*14.))-.5;
          vec4 reflection=texture2D(slopes,uv+vec2(.003,.012)*ripples*under);
          c=c*(1.-min(1.,2.*reflection.a))+reflection.rgb;
          vec3 river=mix(vec3(.044,.159,.164),vec3(.012,.033,.055),moon);
          float chop=wash(vec2(side*132.-wind*2.,slope*536.+ripples*1.4));
          vec3 silver=mix(river,mist,.21+.21*ripples+.23*chop);
          c=mix(c,silver,under*(.36+.44*smoothstep(.01,.09,-slope)));
          float trail=exp(-abs(side+.11*ripples+.045*(chop-.5))*34.)*smoothstep(.0,.42,-slope*25.);
          c+=mix(glow,vec3(1.,.74,.39),dawn)*under*trail*(.35+5.6*smoothstep(.03,.29,ripples+.36*(chop-.5)))*(.36+fire);
          c+=glow*under*(.024+.063*east)*smoothstep(.12,.41,ripples);
        }else c=c*(1.-rock.a)+rock.rgb;
        float blanket=max(fog,min(1.,.85*rain+snow));
        c=mix(c,mist,blanket*(1.-smoothstep(.03,.43,y)*(1.-fog)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
  const c=x=>new T.Color(x);
  function set(h,env,weather=env){
    const clamp=a=>Math.min(1,Math.max(0,a));
    rain.value=clamp(weather?.rain??0);snow.value=clamp(weather?.snow??0);fog.value=clamp(weather?.fog??0);
    cloudCover.value=clamp(weather?.cloud??0);
    overcast.value=Math.max(T.MathUtils.smoothstep(cloudCover.value,.45,1),rain.value,snow.value,fog.value);
    starVisibility.value=clamp(weather?.starVisibility??1-overcast.value);
    // Open-Meteo reports km/h and meteorological *from* bearings. North is -Z.
    const speed=weather?.wind??14,angle=(weather?.windDirection??288)*Math.PI/180;
    windScale.value=weather?T.MathUtils.clamp(.35+speed/22,.35,2.4):1;
    flow.value.set(-Math.sin(angle),Math.cos(angle)).multiplyScalar(Math.min(8,speed/5));
    let n,m,dawnValue;
    if(env&&env.sun){
      n=night.value=clamp(env.night??0);
      m=dusk.value=clamp(Math.max(env.dusk??0,env.dawn??0));
      dawnValue=clamp(env.dawn??0);
      afterglow.value=clamp(env.afterglow??0);
      const elevation=(env.sun.elevation??0)*Math.PI/180,azimuth=(env.sun.azimuth??180)*Math.PI/180;
      const level=Math.cos(elevation);
      sun.value.set(Math.sin(azimuth)*level,Math.sin(elevation),-Math.cos(azimuth)*level).normalize();
    }else{
      const u=Math.abs(12.01-h);
      n=night.value=clamp((u-5.04)/2.44);m=dusk.value=clamp(1-Math.abs(u-5.82)/2.25);
      dawnValue=h<12?clamp(m*1.28)*(1-n*n):0;
      afterglow.value=0;
      const high=(1-m)*(1-n);
      sun.value.set(h<12?1:-1,.19-.065*m-.014*n+1.31*high*high,-.22-.56*high*high).normalize();
    }
    dawn.value=dawnValue;
    const tint=(day,sunset,moon)=>c(day).lerp(c(sunset),m).lerp(c(moon),n*n);
    const high=(1-m)*(1-n),cover=overcast.value,morning=env?(dawnValue>.5):(h<12);
    fill.color.copy(tint(0xe1f3ff,0xf6efe7,0x87a8cf));fill.groundColor.copy(tint(0xbac2ae,0xbfab99,0x394957));
    fill.color.lerp(c(0xc2d7eb),cover*.56*(1-n));
    fill.intensity=(1.68-.62*n+.08*m)*(1+.16*cover-.22*rain.value);
    key.color.copy(tint(0xfff4d9,morning?0xffc17a:0xffad72,0xadc9eb));
    key.intensity=(2.72+1.32*m-1.57*n)*(1-.91*cover);
    // Keep the backlight above the visual horizon to let it reach between
    // the eaves. Hours and shadow tracking share the same moving origin.
    key.position.set(sun.value.x,.50+.61*high+.26*n,sun.value.z)
      .setLength(36).add(key.target.position);
    const fogTint=tint(0xd5eae5,morning?0xffd5a9:0xf0b198,0x334961);
    fogTint.lerp(tint(0x9fb4c6,0xd0937a,0x435973),cover*.76);
    fogTint.lerp(tint(0x8197ab,0xa2827b,0x394f6c),rain.value);
    fogTint.lerp(tint(0xd9e4e7,0xe6cabe,0x536985),Math.max(fog.value,snow.value));
    mist.value.copy(fogTint);
    range.invalidate();
    return n;
  }
  const constrained=!soft||limit<4096||navigator.hardwareConcurrency<=4||navigator.deviceMemory<=4;
  let low=constrained;
  function applyQuality(level){
    low=level==='low'||level==='auto'&&constrained;
    ultra.value=level==='high'?1:0;
    resize();
  }
  function resize(){
    const high=ultra.value,desktop=innerWidth>850;
    const scale=low?Math.min(1,devicePixelRatio):high?Math.min(2.25,Math.max(1.4,devicePixelRatio*1.25)):Math.min(1.65,devicePixelRatio);
    const ratio=Math.min(scale,Math.sqrt((low?920000:high?4200000:2140000)/(innerWidth*innerHeight)),limit/Math.max(innerWidth,innerHeight));
    const w=Math.max(1,Math.round(innerWidth*ratio)),h=Math.max(1,Math.round(innerHeight*ratio));
    const msaa=!low&&(desktop||high)?samples:0;
    if(sheet.samples!==msaa){sheet.dispose();sheet.samples=msaa}
    aa.value=msaa?0:1;
    const resolution=Math.min(limit,low?1024:high?(desktop?4096:3072):2048);
    const shadow=key.shadow;
    if(shadow.mapSize.x!==resolution){
      shadow.dispose();shadow.map=null;shadow.mapSize.set(resolution,resolution);
      shadow.normalBias=.021*2048/resolution;shadow.bias=-.00016*2048/resolution;
      shadow.camera.updateProjectionMatrix();shadow.needsUpdate=true;
    }
    renderer.setSize(w,h,false);sheet.setSize(w,h);texel.value.set(1/w,1/h);
    range.resize(w,h,low);
    targets.forEach((r,i)=>{const s=i<2?4:12;r.setSize(Math.ceil(w/s),Math.ceil(h/s))});
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  }
  let sea,lastTime=performance.now();
  function render(world=scene,eye=camera){
    indoor.value=world===scene?0:1;
    const now=performance.now(),dt=(now-lastTime)*.001;lastTime=now;
    seconds.value+=dt;wind.value+=dt*.038*windScale.value;
    drift.value.addScaledVector(flow.value,dt);
    const amount=Math.min(1,rain.value+snow.value);
    shower.visible=!indoor.value&&amount>.01;
    if(shower.visible||cloudCover.value>.01)nearbyRoofs(eye.position);
    if(shower.visible){
      flakes.instanceCount=Math.round((low?6400:ultra.value?18000:12000)*Math.sqrt(amount));
    }
    mistStart.value=scene.fog.far-14;
    // Opaque mapped surfaces beyond the last bank of fog must not punch
    // silhouettes into the sky. Keep the caller's projection for picking.
    const far=eye.far,trim=!indoor.value&&far>scene.fog.far;
    if(trim){eye.far=scene.fog.far;eye.updateProjectionMatrix()}
    clip.value.set(eye.near*eye.far,eye.far,eye.far-eye.near,indoor.value?eye.far:scene.fog.near);
    try{
      if(!indoor.value)range.draw(renderer,eye,sea?.position.y??-.4);
      renderer.setRenderTarget(sheet);
      renderer.render(world,eye);
      eyeWorld.value.copy(eye.matrixWorld);
      const p=eye.projectionMatrix.elements;sight.value.set(1/p[0],1/p[5]);
    }finally{
      if(trim){eye.far=far;eye.updateProjectionMatrix()}
    }
    const point=source.value.copy(sun.value).transformDirection(eye.matrixWorldInverse);
    if(!indoor.value&&point.z<-.1&&dusk.value>0){
      point.applyMatrix4(eye.projectionMatrix).multiplyScalar(.5).addScalar(.5);
      const border=Math.min(point.x,point.y,1-point.x,1-point.y);
      point.z=T.MathUtils.smoothstep(border,0,.095)*dusk.value*(1-night.value*night.value)*(1-overcast.value);
    }else point.z=0;
    if(point.z>0&&ultra.value&&key.shadow.map){
      sunShadow.value=key.shadow.map.texture;
      shadowView.value.multiplyMatrices(key.shadow.matrix,eye.matrixWorld);
      const m=eye.matrixWorld.elements;
      heightRow.value.set(m[1],m[5],m[9],m[13]);
    }else sunShadow.value=null;
    // All five opaque passes overwrite every pixel with depth testing off.
    const autoClear=renderer.autoClear;
    try{
      renderer.autoClear=false;quad.material=blur;
      for(let i=0;i<4;i++){
        const r=targets[i];input.value=i?targets[i-1].texture:sheet.texture;pass.value=i;
        dir.value.set(i%2?0:1.37/r.width,i%2?1.37/r.height:0);
        renderer.setRenderTarget(r);renderer.render(post,ortho);
      }
      renderer.setRenderTarget(null);quad.material=print;renderer.render(post,ortho);
      // Fog and surface treatments belong to the scenery behind a drop.
      // Draw the near volume last, against the same resolved scene depth.
      if(shower.visible)renderer.render(air,eye);
    }finally{renderer.autoClear=autoClear}
  }
  function follow(x,z){
    if(Math.hypot(key.target.position.x-x,key.target.position.z-z)<7)return;
    key.position.x+=x-key.target.position.x;key.position.z+=z-key.target.position.z;
    key.target.position.set(x,0,z);
  }
  resize();return {render,set,applyQuality,get low(){return low},resize,renderer,follow,sun,mistStart,mountains:range.peaks,
    reflectCoast(water){sea=water;water.material.userData.horizon={slopes,texel}},
    uniforms:{seconds,night,dusk,dawn,sun,afterglow,cloudCover,rain,snow,fog,windScale,starVisibility,mistStart}};
}

// A separate depth range keeps sub-centimetre details on the tea table and
// kilometre-distant karst in focus together. One draw per visible outcrop;
// the river uses the same mesh reflected about the current water level.
function limestoneCoast(T,noise,uniforms){
  const scene=new T.Scene(),peaks=new T.Group(),reflection=new T.Group();
  const camera=new T.PerspectiveCamera(),target=new T.WebGLRenderTarget(1,1);
  const waterline={value:0};
  const material=new T.ShaderMaterial({uniforms:{...uniforms,waterline},
    vertexShader:`attribute float crown;varying float foliage;varying vec3 point,face;
      void main(){
        point=position;face=normal;foliage=crown;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:noise+`
      varying vec3 point,face;varying float foliage;
      uniform mat4 modelMatrix;
      uniform vec3 mist,sun;
      uniform float night,dusk,overcast,rain,snow,fog,waterline;
      void main(){
        if(point.y<waterline)discard;
        vec3 n=normalize(face),ray=point-cameraPosition;
        float distanceKm=length(ray)*.001;
        // Vertical dissolution grooves cut across gently dipping strata.
        vec2 q=vec2(point.x+.71*point.z,point.y+.084*point.x-.056*point.z);
        float streak=wash(q*vec2(.15,.023))+.42*wash(q*vec2(.51,.056));
        float ledge=wash(vec2(q.x*.02,q.y*.21+streak*.46));
        vec2 slope=point.xz+point.y*vec2(.47,.91);
        float grove=wash(slope*.032)+.56*wash(slope*.096);
        float leaves=wash(slope*.34)+.45*wash(slope*.83);
        float forest=max(foliage,smoothstep(.19,.45,n.y+(grove-.65)*.91+leaves*.16));
        vec3 rock=mix(vec3(.066,.062,.053),vec3(.48,.465,.406),streak*.59+ledge*.22);
        rock*=.59+.52*ledge+.23*leaves;
        vec3 tree=mix(vec3(.005,.028,.024),vec3(.094,.173,.046),grove*.66);
        vec3 pigment=mix(rock,tree*(.35+.82*leaves),forest);
        float light=max(0.,dot(n,normalize(sun+vec3(.0,.23,.0))));
        float exposure=.38+.21*n.y+.11*grove;
        vec3 direct=mix(vec3(1.17,1.12,.95),vec3(1.51,.67,.21),dusk);
        vec3 lit=pigment*(vec3(.63,.85,1.)*exposure+direct*light*(1.-.79*overcast));
        lit*=.75+.25*smoothstep(.4,16.,point.y);
        lit*=mix(vec3(1.),vec3(.076,.118,.21),night);
        float back=pow(max(0.,dot(normalize(ray),sun)),8.);
        vec3 haze=mist*mix(vec3(.46,.66,.83),vec3(.97,.79,.77),back*dusk);
        float foot=exp(-max(0.,point.y)*.025)*(.055+.14*wash(slope*.009));
        float air=distanceKm*(.038+.064*distanceKm+.09*overcast+.73*rain+.88*snow+3.*fog);
        // Alpha labels clear sky (0), reflected terrain (.5), and land (1).
        gl_FragColor=vec4(mix(lit,haze,1.-exp(-air-foot)),modelMatrix[1].y < 0. ? .5 : 1.);
      }`});
  const {PI,sin,cos,pow}=Math;
  let seed=3917;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function cluster(angle,distance,height,width,detail){
    const positions=[],indices=[],crowns=[];
    function tower(a,r,h,w){
      const x=r*cos(a),z=r*sin(a),phase=random()*PI*2;
      const drift=(random()-.5)*.64,depth=.73+.48*random(),cap=.19+.35*random();
      // A gap in the western ridges frames sunset from the water gauge.
      if(x<-700&&Math.abs(z-28-(x+701)*.22)<w*1.26+(-x-701)*.068)h*=.19;
      if(x>900&&Math.abs(z+(x-790)*.22)<w*1.22+(x-790)*.058)h*=.22;
      h=Math.min(h,w*1.72);
      const rows=detail,around=rows*2,offset=positions.length/3;
      for(let i=0;i<=rows;i++){
        const t=i/rows;
        const y=1-pow(1-t,1.42);
        const radius=pow(1-pow(y,1.33),cap)*(.71+.29*Math.exp(-y*9));
        for(let j=0;j<around;j++){
          const b=2*PI*j/around;
          const fault=.17*sin(b*3+phase)+.146*cos(5*b-phase+y)+.092*cos(9*b+phase)+.04*sin(14*b+y*4);
          const lobe=1+fault+.09*sin(b*3-y*5)+.087*(random()-.5);
          const side=w*(radius*lobe*cos(b)+drift*y),forward=w*radius*depth*lobe*sin(b);
          const edge=.086*sin(2*b+phase)+.051*cos(4*b-2*y)+.048*(random()-.5);
          const top=h*y*(1+edge*Math.min(1,(1-t)*4));
          positions.push(x+side*cos(a)-forward*sin(a),top-1,z+side*sin(a)+forward*cos(a));
          crowns.push(0);
          if(i===rows)continue;
          const u=offset+i*around+j,v=offset+i*around+(j+1)%around;
          indices.push(u,u+around,v);
          if(i+1<rows)indices.push(v,u+around,v+around);
        }
      }
    }
    tower(angle,distance,height,width);
    const side=random()<.5?-1:1;
    tower(angle+side*width*.7/distance,distance-18,height*(.35+.49*random()),width*.68);
    tower(angle-side*width*.65/distance,distance-48,height*(.12+.29*random()),width*.87);
    tower(angle,distance-86,height*.094,width*1.38);
    // The near bank has individual tree crowns. Keep them in the same index
    // buffer and draw call as the outcrop; sample only its sunlit shelves.
    const count=crowns.length;
    if(detail>=12)for(let i=0;i<count;i++){
      const x=positions[3*i],y=positions[3*i+1],z=positions[3*i+2];
      if(y<1||i%(detail*2*(detail+1))>=2*detail*detail||
        sin(x*.052)+cos(z*.073)+sin(y*.093)<.28)continue;
      const size=3.7+2.4*cos(31*i),o=crowns.length;
      positions.push(x-size,y,z,x,y,z+size,x+size,y,z,x,y,z-size,x,y+size*1.6,z);
      crowns.push(1,1,1,1,1);
      for(let k=0;k<4;k++)indices.push(o+k,o+(k+1)%4,o+4);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('crown',new T.Float32BufferAttribute(crowns,1));
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
    peaks.add(new T.Mesh(g,material));reflection.add(new T.Mesh(g,material));
  }
  for(const [count,radius,height,detail] of [[18,1850,261,17],[27,2590,386,12],[34,3760,512,9]]){
    for(let i=0;i<count;i++){
      const a=(i+random()*.64)*PI*2/count;
      const r=radius+random()*340+200*Math.abs(sin(2*a));
      cluster(a,r,height*(.28+.9*random()),radius*(.078+.056*random()),detail);
    }
  }
  scene.add(peaks,reflection);reflection.scale.y=-1;
  let dirty=true;
  return {target,peaks,
    invalidate(){dirty=true},
    resize(w,h,low){
      const scale=low?.8:1;
      target.setSize(Math.ceil(w*scale),Math.ceil(h*scale));dirty=true;
    },
    draw(renderer,eye,water){
      eye.updateMatrixWorld();
      if(!dirty&&camera.matrixWorld.equals(eye.matrixWorld)&&camera.zoom===eye.zoom&&
          camera.fov===eye.fov&&camera.aspect===eye.aspect&&waterline.value===water)return;
      waterline.value=water;reflection.position.y=2*water;
      camera.copy(eye,false);camera.near=1;camera.far=7500;camera.updateProjectionMatrix();
      renderer.setRenderTarget(target);
      if(uniforms.fog.value>.9)renderer.clear();
      else renderer.render(scene,camera);
      dirty=false;
    }
  };
}
