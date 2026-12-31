// Rice-paper and jade ink wash: a faint trailing ring and quiet ripples on click.
function seaBreeze(canvas,context,signal){
  const g=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)'),coarse=matchMedia('(pointer: coarse)');
  const trail=[],waves=[],tau=Math.PI*2;
  let raf=0;
  // Retire the old three-way toggle, including a previously saved opt-out.
  try{localStorage.removeItem('dirj-breeze')}catch{}
  const still=()=>motion.matches||coarse.matches;
  function wipe(){
    g.save();g.setTransform(1,0,0,1,0,0);
    g.clearRect(0,0,canvas.width,canvas.height);
    g.restore();
  }
  function clear(){
    if(raf)cancelAnimationFrame(raf);raf=0;
    trail.length=waves.length=0;
    wipe();
  }
  function size(){
    const d=Math.min(2,devicePixelRatio,Math.sqrt(5600000/(innerWidth*innerHeight)));
    clear();
    canvas.width=Math.round(innerWidth*d);canvas.height=Math.round(innerHeight*d);
    g.setTransform(d,0,0,d,0,0);
  }
  function wake(){if(!raf)raf=requestAnimationFrame(frame)}
  function move(x,y,t){
    const prev=trail.at(-1);
    if(!prev||t-prev.t>140||Math.hypot(x-prev.x,y-prev.y)>260)trail.length=0;
    trail.push({x,y,t});
    if(trail.length>26)trail.shift();
    wake();
  }
  function impact(x,y){
    waves.push({x,y,t:performance.now()});
    if(waves.length>4)waves.shift();
    wake();
  }
  function ring(x,y,r,width,color,alpha,flat=1){
    if(alpha<=.004)return;
    g.save();g.translate(x,y);g.scale(1,flat);
    g.globalAlpha=Math.min(1,alpha);g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';
    g.beginPath();g.arc(0,0,Math.max(.1,r),0,tau);g.stroke();
    g.restore();
  }
  function wash(x,y,r,alpha){
    if(alpha<=.004)return;
    const pool=g.createRadialGradient(x,y,0,x,y,r);
    pool.addColorStop(0,'#ece4d424');pool.addColorStop(.5,'#9bb3a81c');
    pool.addColorStop(1,'#8aa79c00');
    g.globalAlpha=Math.min(1,alpha);g.fillStyle=pool;
    g.beginPath();g.arc(x,y,r,0,tau);g.fill();
  }
  function frame(now){
    raf=0;
    wipe();
    const head=trail.at(-1),p=head||waves.at(-1);
    if(!p)return;
    if(!still()&&!context(p.x,p.y)){trail.length=waves.length=0;return}
    // Trailing rings thin and widen behind the pointer like ink on wet paper.
    for(let i=trail.length-1;i>=0;i--){
      const q=trail[i],age=Math.max(0,(now-q.t)/1100);
      if(age>=1){trail.splice(i,1);continue}
      const fade=(1-age)**1.7,lead=1-age;
      wash(q.x,q.y,20+16*age,.28*fade);
      ring(q.x,q.y,4.5+11*lead,1.05,'#ece4d4',.24*fade);
      ring(q.x,q.y,2.2+5.5*lead,.85,'#9bb3a8',.2*fade);
    }
    if(head){
      ring(head.x,head.y,7.5,.9,'#ece4d4',.3);
      ring(head.x,head.y,11.5,.75,'#9bb3a8',.16);
    }
    for(let i=waves.length-1;i>=0;i--){
      const w=waves[i],u=Math.max(0,(now-w.t)/1600);
      if(u>=1){waves.splice(i,1);continue}
      const ease=1-(1-u)**2.8,fade=(1-u**1.5)**2,reach=66*(1+.18*u);
      ring(w.x,w.y,5+reach*ease,1.35,'#ece4d4',.4*fade,.62);
      ring(w.x,w.y,3+reach*.62*ease,1,'#9bb3a8',.26*fade,.62);
      wash(w.x,w.y,26+reach*ease*.8,.3*fade);
    }
    if(trail.length||waves.length)wake();
  }
  function pointer(e){
    if(still()||e.pointerType==='touch')return;
    const down=e.type==='pointerdown';
    if(e.target.closest?.('input,textarea,select,[contenteditable],[role="textbox"],[role="slider"],dialog')||
       (down?e.button!==0:e.buttons&&e.target.id!=='sea')){clear();return}
    if(down)impact(e.clientX,e.clientY);else move(e.clientX,e.clientY,performance.now());
  }
  size();addEventListener('resize',size,{signal});
  addEventListener('pointermove',pointer,{passive:true,signal});addEventListener('pointerdown',pointer,{passive:true,signal});
  document.addEventListener('pointerleave',clear,{signal});document.addEventListener('visibilitychange',clear,{signal});
  addEventListener('pointercancel',clear,{signal});addEventListener('blur',clear,{signal});
  motion.addEventListener('change',clear,{signal});coarse.addEventListener('change',clear,{signal});
  return {clear};
}
