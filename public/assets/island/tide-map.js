// Keep the original stop buttons and their onclick handlers. Only the paper
// scales: lettering, player and symbols stay the same size in screen pixels.
window.bindAtlas=function bindAtlas(chart,signal){
  if(!chart||chart.querySelector('.atlas-sheet'))return;
  const {min,max,hypot,exp}=Math;
  const clamp=(v,lo,hi)=>max(lo,min(hi,v));
  const sheet=document.createElement('div'),tools=document.createElement('div');
  sheet.className='atlas-sheet';sheet.append(...chart.childNodes);chart.append(sheet);
  tools.className='atlas-tools';tools.setAttribute('role','group');tools.setAttribute('aria-label','地图缩放');
  tools.innerHTML=`<button type="button" aria-label="缩小地图" title="缩小地图">−</button>
    <output aria-label="缩放比例">100%</output><button type="button" aria-label="放大地图" title="放大地图">+</button>
    <button type="button" aria-label="复位地图" title="复位地图">复位</button>`;
  const head=chart.parentElement.querySelector('.map-head');
  if(head)head.append(tools);else chart.before(tools);
  const [minus,plus,reset]=tools.querySelectorAll('button'),ratio=tools.querySelector('output');
  const player=sheet.querySelector('.you');
  const playerX=parseFloat(player.style.left)/100,playerY=parseFloat(player.style.top)/100;
  const lines=document.createElementNS('http://www.w3.org/2000/svg','svg');
  lines.classList.add('atlas-lines');lines.setAttribute('aria-hidden','true');
  sheet.querySelector('canvas').after(lines);
  const anchors=[...sheet.querySelectorAll('[data-stop]')].map(el=>({el,x:parseFloat(el.style.left)/100,y:parseFloat(el.style.top)/100}));
  // The rose and water names belong to this sheet, not the viewport. They
  // move with their bays, and give way to a nearby player or a landing.
  for(const [name,x,y] of [['luopan',.833,.837],['sunrise',.963,.123],['bay',.12,.733],['strait',.679,.579]]){
    const el=sheet.querySelector('.'+name);if(!el)continue;
    el.style.left=x*100+'%';el.style.top=y*100+'%';anchors.push({el,x,y});
  }
  let zoom=1,dx=0,dy=0,W=0,H=0,radius=0;
  const ceiling=4;
  function arrange(){
    const w=W*zoom,h=H*zoom,used=[];
    // Keep the whole arrow visible even when sailing at a world boundary.
    const px=clamp(playerX*w,radius+3,w-radius-3),py=clamp(playerY*h,radius+3,h-radius-3);
    player.style.left=px/w*100+'%';player.style.top=py/h*100+'%';
    used.push({x:px,y:py,a:radius,b:radius});
    let leaders='';
    for(const anchor of anchors){
      const {el,bw,bh}=anchor,x=anchor.x*w,y=anchor.y*h;
      const a=bw/2+1.5,b=bh/2+1.5,stop=el.dataset.stop;
      const foot=stop?bh*.31:0,cy=y-foot;
      // The nearest free position is either the preferred one, a sheet edge,
      // or flush with the horizontal/vertical extent of an occupied box.
      const xs=[x],ys=[cy];
      for(const box of used){xs.push(box.x-box.a-a,box.x+box.a+a);ys.push(box.y-box.b-b,box.y+box.b+b)}
      let best=Infinity,px=x,py=cy;
      for(const tx of xs)for(const ty of ys){
        const u=clamp(tx,a+3,w-a-3),v=clamp(ty,b+3,h-b-3);
        const score=(u-x)**2+(v-cy)**2*1.2;
        if(score>=best||used.some(q=>Math.abs(q.x-u)<q.a+a-.01&&Math.abs(q.y-v)<q.b+b-.01))continue;
        best=score;px=u;py=v;
      }
      used.push({x:px,y:py,a,b});
      el.style.transform=`translate(${px-x}px,${py-y}px)`;
      if(stop&&hypot(px-x,py-cy)>6){
        leaders+=`M${x} ${y}L${px} ${py+foot}M${x-1} ${y}h2`;
      }
    }
    lines.setAttribute('viewBox',`0 0 ${w} ${h}`);
    lines.innerHTML=`<path d="${leaders}" stroke="#fff2bd" stroke-width="3.4"/><path d="${leaders}" stroke="#87251a" stroke-width="1.4"/>`;
  }
  function render(x,y){
    dx=clamp(x,W*(1-zoom),0);dy=clamp(y,H*(1-zoom),0);
    sheet.style.transform=`translate(${dx}px,${dy}px) scale(${zoom})`;
  }
  function change(value,x=W/2,y=H/2,moveX=0,moveY=0){
    const next=clamp(value,1,ceiling),factor=next/zoom;
    if(next!==zoom){
      zoom=next;sheet.style.setProperty('--pin',1/zoom);
      chart.classList.toggle('can-pan',zoom>1);
      ratio.value=Math.round(zoom*100)+'%';plus.disabled=zoom===ceiling;minus.disabled=zoom===1;
      arrange();
    }
    render(x-(x-dx)*factor+moveX,y-(y-dy)*factor+moveY);
  }
  function resize(){
    const {width,height}=sheet.querySelector('canvas').getBoundingClientRect();
    if(!width||!height)return;
    const x=W?dx/W:0,y=H?dy/H:0;
    W=width/zoom;H=height/zoom;
    // Inverse-scaled pins keep these dimensions until the viewport changes.
    // Dragging and pinching don't need to measure every label again.
    radius=player.offsetWidth*Math.SQRT1_2;
    for(const anchor of anchors){
      const rect=anchor.el.getBoundingClientRect();anchor.bw=rect.width;anchor.bh=rect.height;
    }
    arrange();render(x*W,y*H);
  }
  minus.disabled=true;minus.onclick=()=>change(zoom/1.4);plus.onclick=()=>change(zoom*1.4);reset.onclick=()=>change(1);
  chart.addEventListener('wheel',e=>{
    if(!e.deltaY)return;
    e.preventDefault();e.stopPropagation();
    const rect=sheet.getBoundingClientRect(),amount=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?H:1);
    change(zoom*exp(-clamp(amount*(e.ctrlKey?.008:.0024),-.8,.8)),e.clientX-rect.left+dx,e.clientY-rect.top+dy);
  },{passive:false,signal});
  const points=new Map();
  let dragged=false;
  function gesture(){
    const [a,b=a]=points.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:hypot(a.x-b.x,a.y-b.y)};
  }
  chart.addEventListener('pointerdown',e=>{
    if(e.button!==0||points.size>=2)return;
    dragged=points.size>0;
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    // Capture on the actual button for taps, including taps on its SVG.
    (e.target.closest('[data-stop]')||chart).setPointerCapture(e.pointerId);
  });
  chart.addEventListener('pointermove',e=>{
    if(!points.has(e.pointerId))return;
    const prev=gesture();
    if(!dragged&&hypot(e.clientX-prev.x,e.clientY-prev.y)<5)return;
    dragged=true;chart.classList.add('panning');
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const now=gesture();
    if(points.size===1){render(dx+now.x-prev.x,dy+now.y-prev.y);return}
    const rect=sheet.getBoundingClientRect();
    change(zoom*max(1,now.d)/max(1,prev.d),prev.x-rect.left+dx,prev.y-rect.top+dy,now.x-prev.x,now.y-prev.y);
  });
  function end(e){points.delete(e.pointerId);if(!points.size)chart.classList.remove('panning')}
  for(const type of ['pointerup','pointercancel','lostpointercapture'])chart.addEventListener(type,end);
  chart.addEventListener('click',e=>{
    if(dragged&&e.detail){e.preventDefault();e.stopImmediatePropagation()}
  },true);
  chart.addEventListener('focusin',e=>{
    if(!e.target.matches('[data-stop]:focus-visible')||zoom===1||points.size)return;
    const r=e.target.getBoundingClientRect(),p=chart.getBoundingClientRect();
    if(r.left<p.left||r.right>p.right||r.top<p.top||r.bottom>p.bottom)render(dx+p.x+W/2-r.x-r.width/2,dy+p.y+H/2-r.y-r.height/2);
  });
  const observer=new ResizeObserver(resize);
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  observer.observe(chart);resize();
};
