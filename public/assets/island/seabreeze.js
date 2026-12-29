// Cinnabar ink, gold leaf and rice grains. Distances are in CSS pixels.
function seaBreeze(canvas,context,signal){
  const g=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  const blog=document.getElementById('gazette'),tau=Math.PI*2;
  const trail=[],spray=[],waves=[];
  let raf=0,dirty=null,nextDrop=0;
  // Retire the old three-way toggle, including a previously saved opt-out.
  try{localStorage.removeItem('dirj-breeze')}catch{}
  const reading=()=>blog&&!blog.hidden&&blog.classList.contains('reading');
  function water({hour,place}){
    const sea=place==='sea'||place==='ocean',inside=place==='hearth'||place==='loft'||place==='cafe'||place==='work';
    const night=blog&&!blog.hidden?!document.documentElement.classList.contains('dayPaper'):hour<5.5||hour>=19;
    return {
      crest:night?'#ffc14f':'#d68a1c',deep:night?'#e43519':'#921c12',
      edge:night?'#ff7240':'#bd3915',pearl:'#fff1aa',
      spread:inside?.65:sea?1:.82};
  }

  // A reusable soft pool of light, rather than a blur pass over the whole canvas.
  const glow=document.createElement('canvas');glow.width=glow.height=80;
  const light=glow.getContext('2d'),pool=light.createRadialGradient(40,40,0,40,40,40);
  pool.addColorStop(0,'#ffda6a');pool.addColorStop(.26,'#ffb31e68');
  pool.addColorStop(.56,'#e551132b');pool.addColorStop(1,'#92231200');
  light.fillStyle=pool;light.fillRect(0,0,80,80);
  function bloom(x,y,r,alpha){
    g.globalAlpha=alpha;g.drawImage(glow,x-r,y-r,r*2,r*2);
  }
  function mark(x,y,r){
    if(!dirty)dirty={l:x-r,t:y-r,r:x+r,b:y+r};
    else{
      dirty.l=Math.min(dirty.l,x-r);dirty.r=Math.max(dirty.r,x+r);
      dirty.t=Math.min(dirty.t,y-r);dirty.b=Math.max(dirty.b,y+r);
    }
  }
  function erase(){
    if(dirty)g.clearRect(dirty.l-2,dirty.t-2,dirty.r-dirty.l+4,dirty.b-dirty.t+4);
    dirty=null;
  }
  function clear(){
    if(raf)cancelAnimationFrame(raf);raf=0;
    trail.length=spray.length=waves.length=0;erase();
  }
  function size(){
    clear();const d=Math.min(2,devicePixelRatio,Math.sqrt(8400000/(innerWidth*innerHeight)));
    canvas.width=Math.round(innerWidth*d);canvas.height=Math.round(innerHeight*d);g.scale(d,d);
  }
  function wake(){if(!raf)raf=requestAnimationFrame(frame)}
  function move(x,y,t){
    const prev=trail.at(-1)||{x,y,t:-Infinity},dt=t-prev.t;
    const dx=x-prev.x,dy=y-prev.y,d=Math.hypot(dx,dy);
    if(dt>115||d>340){
      trail.length=0;nextDrop=14;trail.push({x,y,t,s:0,v:0});
    }else{
      if(d<1)return;
      // Velocity is smoothed in time; foam is spaced by travel, not event count.
      const speed=d/(d+.72*Math.max(1,dt)),s=prev.s+d;
      const v=prev.s?prev.v+(speed-prev.v)*(1-Math.exp(-dt/38)):speed;
      trail.push({x,y,t,s,v});
      if(trail.length>96)trail.shift();
      if(!reading())while(nextDrop<s){
        const u=(nextDrop-prev.s)/d,side=(Math.random()<.5?-1:1)*(9+Math.random()*26)*v;
        spray.push({x:prev.x+dx*u,y:prev.y+dy*u,t:prev.t+dt*u,dx:-dy/d*side,dy:dx/d*side,
          radius:.85+Math.random()**2*1.6,life:250+Math.random()*145,warm:Math.random()<.23});
        nextDrop+=10+Math.random()*16;
      }
      if(spray.length>28)spray.splice(0,spray.length-28);
    }
    wake();
  }
  function impact(x,y){
    waves.push({x,y,t:performance.now()});if(waves.length>3)waves.shift();wake();
  }

  // Walk quadratic midpoint spans backwards. Each cross-section carries its own
  // age, speed and arc length so a tight turn won't stretch the tail into a chord.
  function spine(now,age,life,length,scale){
    const head=trail.at(-1),points=[];
    const reach=Math.min(length,head.s)*(1-age**1.4);
    const power=scale*Math.min(1,Math.sqrt(reach/36))*(1-age*age);
    let a=head;
    for(let i=trail.length-1;i>0;i--){
      const b=trail[i],p=trail[i-1],c=i===1?p:{x:(p.x+b.x)/2,y:(p.y+b.y)/2,t:(p.t+b.t)/2,s:(p.s+b.s)/2,v:(p.v+b.v)/2};
      const steps=Math.ceil((a.s-c.s)/4),count=i===1?steps+1:steps;
      for(let j=0;j<count;j++){
        const f=j/steps,A=(1-f)**2,B=2*f*(1-f),C=f*f;
        const x=a.x*A+b.x*B+c.x*C,y=a.y*A+b.y*B+c.y*C;
        const d=head.s-(a.s*A+b.s*B+c.s*C),t=a.t*A+b.t*B+c.t*C;
        const u=Math.min(1,Math.max(d/reach,(head.t-t)/(life*(1-age))));
        const k=power*(1-u),v=a.v*A+b.v*B+c.v*C,phase=(head.s-d)*.033+now*.005;
        const w=k*(3.6+5.2*v)*Math.min(1,Math.sqrt(d/13));
        // Let the two edges disperse separately instead of rejoining at the tail.
        const swell=power*(1-(1-u)**4)*(5+16*v);
        const bend=swell*(.2*Math.sin(phase)+.09*Math.sin(phase*1.62));
        const crest=swell*(.66+.4*Math.sin(phase*.79)),keel=-swell*(.54+.39*Math.cos(phase));
        points.push({x,y,d,k,w,bend,crest,keel,phase});
        if(u===1)return points;
      }
      a=c;
    }
    return points;
  }
  function drawWake(now,ink,quiet){
    const life=quiet?230:325,length=quiet?190:305,head=trail.at(-1);
    const age=Math.max(0,now-head.t)/life;
    if(age>=1){trail.length=0;return}
    const alpha=(1-age)**1.4;
    const scale=(quiet?.78:1)*ink.spread;
    const points=spine(now,age,life,length,scale);
    mark(head.x,head.y,24);bloom(head.x,head.y,16*scale,alpha*.76);
    let far=head,span=0,last=-10;
    for(let i=0;i<points.length;i++){
      const p=points[i],a=points[Math.max(0,i-3)],b=points[Math.min(points.length-1,i+3)];
      // Divide by distance travelled, not chord length. A reversal pinches the
      // bands to a fine point before their normals swing to the opposite side.
      const run=b.d-a.d||1;
      p.nx=(a.y-b.y)/run;p.ny=(b.x-a.x)/run;
      const dist=(p.x-head.x)**2+(p.y-head.y)**2;
      if(dist>span){span=dist;far=p}
      mark(p.x,p.y,37);
      if(p.d-last>7){bloom(p.x,p.y,9+16*p.k,alpha*.36*p.k);last=p.d}
    }
    if(span>1){
      function dye(tip,middle,tail){
        const paint=g.createLinearGradient(head.x,head.y,far.x,far.y);
        paint.addColorStop(0,tip);paint.addColorStop(.42+.1*Math.sin(now*.004),middle);
        paint.addColorStop(1,tail);return paint;
      }
      // Taper both edges independently: negative space opens between the crests.
      function silk(color,opacity,offset,radius){
        g.fillStyle=color;g.globalAlpha=alpha*opacity;g.beginPath();
        for(const p of points){
          const mid=p.bend+offset(p),r=radius(p);
          g.lineTo(p.x+p.nx*(mid+r),p.y+p.ny*(mid+r));p.other=mid-r;
        }
        for(let i=points.length-1;i>=0;i--){
          const p=points[i];g.lineTo(p.x+p.nx*p.other,p.y+p.ny*p.other);
        }
        g.fill();
      }
      const red=dye('#dc3114',ink.deep,'#4b190e00'),gold=dye('#ffef91',ink.crest,'#ef9a1600');
      const opal=dye(ink.pearl,ink.edge,'#9b180f00');
      const current=p=>p.keel*.32+p.crest*.16;
      silk(red,.23,current,p=>p.w*1.25);
      silk(red,.98,current,p=>p.w*.76);
      silk(gold,.96,p=>current(p)+p.w*.35,p=>p.w*(.18+.12*Math.sin(p.phase)));
      silk(opal,1,p=>p.crest,p=>p.w*(.24+.12*Math.sin(p.phase)));
      silk(gold,.96,p=>p.keel,p=>p.w*.19);
      // Short, shifting caustics where the inner wash folds into the two rims.
      silk('#ffdb72',.85,p=>p.keel*(.5+.5*Math.sin(p.phase)),p=>p.w*.13*Math.max(0,Math.cos(p.phase)));
      silk(ink.pearl,1,p=>p.crest*(.69+.33*Math.cos(p.phase)),p=>p.w*.16*Math.max(0,Math.sin(p.phase+.9)));
    }
  }
  function bead(x,y,r,a,warm){
    mark(x,y,12);bloom(x,y,4*r,a*.55);
    const tilt=Math.sin(x*.06+y*.05);
    g.globalAlpha=a;g.fillStyle=warm?'#db3717':'#efa122';g.beginPath();g.ellipse(x,y,r*.8,r*2.1,tilt,0,tau);g.fill();
    g.fillStyle='#fff1a5';g.beginPath();g.ellipse(x-r*.2,y-r*.25,r*.36,r*1.4,tilt,0,tau);g.fill();
  }
  function foam(now,ink){
    for(let i=spray.length-1;i>=0;i--){
      const p=spray[i],u=Math.max(0,(now-p.t)/p.life);
      if(u>=1){spray.splice(i,1);continue}
      const v=(2-u)*u*ink.spread,x=p.x+p.dx*v,y=p.y+p.dy*v-u*7;
      bead(x,y,p.radius*(1-u*u),Math.min(1,u*9)*(1-u)**.72,p.warm);
    }
  }
  function ripple(wave,u,ink,quiet){
    const {x,y}=wave,reach=(quiet?45:60)*ink.spread;
    const r=4+reach*(1-(1-u)**2.6),a=(1-u**1.6)**2;
    mark(x,y,reach+16);bloom(x,y,Math.min(reach,18+r),a*.6);
    g.save();g.translate(x,y);g.rotate(-.12);g.scale(1,.65);
    const lens=g.createRadialGradient(0,0,0,0,0,r+5);
    lens.addColorStop(0,'#ffd55000');lens.addColorStop(.55,'#ff7c110c');
    lens.addColorStop(.79,'#ae281358');lens.addColorStop(.87,'#ffbd3870');lens.addColorStop(1,'#ed631900');
    g.globalAlpha=a;g.fillStyle=lens;g.fillRect(-r-5,-r-5,r*2+10,r*2+10);
    const rim=g.createLinearGradient(-r,0,r,0);
    rim.addColorStop(0,ink.crest);rim.addColorStop(.33,ink.deep);rim.addColorStop(.68,ink.edge);rim.addColorStop(1,ink.crest);
    function arc(radius,from,to,width,paint,opacity){
      g.strokeStyle=paint;g.lineWidth=width;g.globalAlpha=a*opacity;g.beginPath();g.arc(0,0,radius,from,to);g.stroke();
    }
    g.lineCap='round';arc(r,0,tau,1.95,rim,.98);
    arc(r-2,.23,2.03,2,ink.pearl,1);arc(r+1,3.35,4.71,1.6,ink.pearl,1);
    arc(r+4,1.62,2.88,.9,ink.deep,.68);arc(r+5,4.92,5.91,1,ink.crest,.92);
    if(u>.12){
      const echo=reach*(1-(1.12-u)**2)*.79;
      arc(echo,0,tau,1.15,rim,.75);arc(echo+1,3.6,5.3,1.3,ink.pearl,.9);
    }
    g.restore();
    if(!quiet&&u<.65){
      const lift=Math.sin(Math.PI*u/.65);
      for(let i=0;i<6;i++){
        const angle=i*2.4+x+y,travel=r*(.64+.24*Math.sin(i*5));
        bead(x+travel*Math.cos(angle),y+travel*.62*Math.sin(angle)-lift*(9+2*i),
          (1+i%3*.65)*lift,Math.min(1,2*lift),i===2);
      }
    }
  }
  function frame(now){
    raf=0;erase();
    const p=trail.at(-1)||waves.at(-1)||spray.at(-1);
    if(!p)return;
    const here=context(p.x,p.y);
    if(!here){clear();return}
    const ink=water(here),quiet=reading();
    if(trail.length)drawWake(now,ink,quiet);
    foam(now,ink);
    for(let i=waves.length-1;i>=0;i--){
      const u=Math.max(0,(now-waves[i].t)/590);
      if(u>=1)waves.splice(i,1);else ripple(waves[i],u,ink,quiet);
    }
    if(dirty)wake();
  }
  function pointer(e){
    if(motion.matches||e.pointerType==='touch')return;
    const down=e.type==='pointerdown';
    if(e.target.closest?.('input,textarea,select,[contenteditable],[role="textbox"],[role="slider"],dialog')||
       (down?e.button!==0:e.buttons&&e.target.id!=='sea')){clear();return}
    if(down)impact(e.clientX,e.clientY);else move(e.clientX,e.clientY,performance.now());
  }
  size();addEventListener('resize',size,{signal});
  addEventListener('pointermove',pointer,{passive:true,signal});addEventListener('pointerdown',pointer,{passive:true,signal});
  document.addEventListener('pointerleave',clear,{signal});document.addEventListener('visibilitychange',clear,{signal});
  addEventListener('pointercancel',clear,{signal});addEventListener('blur',clear,{signal});motion.addEventListener('change',clear,{signal});
  return {clear};
}
