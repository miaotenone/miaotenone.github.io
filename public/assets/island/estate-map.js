// Both sheets are north-up. Only the garden drawing uses local coordinates.
function estateSurvey(driver){
  const {origin,stops:{home}}=islandEstate;
  const coast=[{id:'home',shot:{x:origin+home.x,z:home.z}},...driver.outer.islands]
    .map(({id,shot:{x,z}})=>({id,label:islandLabels[id],x,z}));
  const manor=Object.entries(islandEstate.stops).map(([id,{label,x,z}])=>({id,label,x,z}));
  const line=points=>'M'+points.map(([x,z])=>`${x.toFixed(2)},${z.toFixed(2)}`).join('L');
  return {coast,manor,shore:line(islandCoast.outline)+'Z',roads:islandCoast.roads.map(line).join(''),
    pond:islandEstate.water.map(ring=>line(ring)+'Z').join(''),loop:islandEstate.paths.map(line).join('')};
}

function estateDrawing(s,manor){
  const roof=({x,z,w,d})=>`<g transform="translate(${x-w/2} ${z-d/2})" stroke="#42594e" stroke-width=".45">
    <rect width="${w}" height="${d}" fill="#899284"/><path d="M0 0H${w}L${w*.8} ${d/2}H${w*.2}Z" fill="#d5c9ab"/>
    <path d="M0 ${d}L${w*.2} ${d/2}H${w*.8}L${w} ${d}" fill="#62786b"/></g>`;
  const garden=`<path d="${s.loop}" fill="none" stroke="#907653" stroke-width="3"/><path d="${s.loop}" fill="none" stroke="#fff6d9" stroke-width="2.3" stroke-dasharray="5 1"/>
    <path d="${s.pond}" fill="url(#estate-water)" stroke="#577d76" stroke-width=".7"/>
    ${islandEstate.buildings.map(roof).join('')}`;
  return `<defs>
    <pattern id="estate-water" width="38" height="14" patternUnits="userSpaceOnUse" patternTransform="scale(${manor?.18:1})">
      <rect width="38" height="14" fill="#c4d8cf"/><path d="M2 3h14m4 6h11m-24 2h3" stroke="#edf0da" stroke-width="1.8"/></pattern>
    <linearGradient id="estate-wash" x2="0" y2="1"><stop stop-color="#3a6059"/><stop offset="1" stop-color="#96ac91" stop-opacity="0"/></linearGradient>
    <g id="estate-peaks" fill="url(#estate-wash)"><path d="M0 190L61 67 73 82 114 9 132 36 138 29 210 190Z"/><path d="M80 205L169 85 184 94 209 49 295 205Z"/><path d="M21 163L61 74 55 107 112 16 86 95 83 77Z"/></g>
  </defs>${manor?`<rect x="-76" y="-57" width="152" height="114" fill="#eee9d4"/>
    <path d="M-76 51 Q-66 47 -32 48 H38 Q57 48 76 40" stroke="#d3c1a2" stroke-width="7" fill="none"/>${garden}`:
    `<rect x="-1040" y="-1040" width="2080" height="2080" fill="url(#estate-water)"/>
    <path d="${s.shore}" stroke="#eef0dc" stroke-width="35" fill="none"/>
    <path d="${s.shore}" stroke="#587069" stroke-width="5" fill="#eee9d4"/>
    <clipPath id="estate-land"><path d="${s.shore}"/></clipPath><g clip-path="url(#estate-land)" opacity=".69">
    ${islandCoast.ridges.map(([x,z,rx,rz])=>`<use href="#estate-peaks" transform="translate(${x-rx} ${z-rz}) scale(${rx/148} ${rz/102})"/>`).join('')}</g>
    <path d="${s.roads}" fill="none" stroke="#a39170" stroke-width="12"/><path d="${s.roads}" fill="none" stroke="#fff7df" stroke-width="7"/>
    <g transform="translate(${islandEstate.origin} 0)">${garden}</g>
    <circle cx="737" cy="-730" r="93" fill="#b7563d" opacity=".74"/><path d="M611-677h267m-165 30h206" stroke="#f7edd1" stroke-width="8"/>`}`;
}

function estateMap({paper,reader,show,driver,visit,signal}){
  const survey=estateSurvey(driver),{x,z,yaw}=driver.state;
  const bearing=['北','东北','东','东南','南','西南','西','西北'][(Math.round(-yaw*4/Math.PI)%8+8)%8];
  const life=new AbortController(),close=()=>life.abort();
  // A queued close from the sketchbook may arrive after the atlas opens.
  // Dispose only the sheet which actually closed, including replaced sheets.
  reader.addEventListener('close',()=>{
    if(!reader.open||!book.isConnected)close();
  },{signal:life.signal});
  signal.addEventListener('abort',close,{once:true,signal:life.signal});
  show(`<section class="estate-book" aria-label="山海图">
    <header><h2>山海图</h2><div role="group" aria-label="图幅"><button data-scale="coast">全岛</button><button data-scale="manor">小院</button></div></header>
    <div class="estate-leaf"></div></section>`);
  const book=paper.querySelector('.estate-book'),leaf=book.querySelector('.estate-leaf');
  let sheet,selected;
  life.signal.addEventListener('abort',()=>sheet?.abort());
  function draw(scale){
    sheet?.abort();sheet=new AbortController();selected=null;book.dataset.scale=scale;
    for(const b of book.querySelectorAll('[data-scale]'))b.setAttribute('aria-pressed',b.dataset.scale===scale);
    const manor=scale==='manor', [left,top,w,h]=manor?[-76,-57,152,114]:[-1040,-1040,2080,2080];
    const px=manor?x-islandEstate.origin:x,pz=z;
    const outside=px<left||px>left+w||pz<top||pz>top+h;
    const pos=(a,b)=>`left:${100*(a-left)/w}%;top:${100*(b-top)/h}%`;
    const location=`${outside?'图外':'当前位置'} · 朝${bearing}`;
    const stops=survey[scale],tours=manor?[]:[{id:'tour',label:'自动兜风'},{id:'beach',label:'去海边'}];
    leaf.innerHTML=`<div class="estate-plate">
      <div class="ink-chart estate-chart">
        <svg class="estate-art" viewBox="${left} ${top} ${w} ${h}" role="img" aria-label="${manor?'小院平面图':'海岸与环岛公路'}，上北下南">${estateDrawing(survey,manor)}</svg>
        <!-- bindAtlas measures this transparent sizing surface. -->
        <canvas width="${manor?240:600}" height="${manor?180:600}" aria-hidden="true"></canvas>
        ${stops.map(({id,label,x,z},i)=>Number.isFinite(x)&&Number.isFinite(z)?`<button data-stop="${id}" aria-pressed="false" aria-label="${label}" title="${label}" style="${pos(x,z)}">${i+1}</button>`:'').join('')}
        <i class="you" role="img" aria-label="${location}" style="${pos(px,pz)};rotate:${-yaw}rad"><svg viewBox="0 0 24 24"><path d="M12 1L21 22 12 17 3 22Z" fill="#ac3825" stroke="#fffbe9" stroke-width="2"/></svg></i>
      </div></div>
      <div class="estate-key"><div class="map-head"><strong>${location}</strong></div>
        <div class="estate-choice"><output aria-live="polite">点选地名标记</output><button data-travel disabled>直达</button></div>
        <nav aria-label="游览地点">${stops.map(({id,label},i)=>`<button data-place="${id}" aria-pressed="false"><small>${i+1}</small>${label}</button>`).join('')}
          ${tours.map(({id,label})=>`<button data-stop="${id}" aria-pressed="false">◇ ${label}</button>`).join('')}</nav></div>`;
    const chart=leaf.querySelector('.ink-chart');
    // The helper looks up the toolbar within the chart's parent.
    window.bindAtlas(chart,sheet.signal);
    leaf.querySelector('.map-head').append(leaf.querySelector('.atlas-tools'));
    const travel=leaf.querySelector('[data-travel]');
    leaf.addEventListener('click',e=>{
      const button=e.target.closest('button');if(!button)return;
      if(button===travel&&selected){reader.close();visit(selected.id);return}
      const id=button.dataset.stop||button.dataset.place;if(!id)return;
      selected=[...stops,...tours].find(stop=>stop.id===id);
      for(const b of leaf.querySelectorAll('[data-stop],[data-place]'))b.setAttribute('aria-pressed',(b.dataset.stop||b.dataset.place)===id);
      leaf.querySelector('.estate-choice output').textContent='已标记 · '+selected.label;
      travel.disabled=false;
    },{signal:sheet.signal});
  }
  for(const b of book.querySelectorAll('[data-scale]'))b.addEventListener('click',()=>draw(b.dataset.scale),{signal:life.signal});
  draw(islandEstate.contains(x-islandEstate.origin,z)?'manor':'coast');
}

function estateRadar(host,driver,open,signal){
  const survey=estateSurvey(driver),paths={};
  for(const key of ['shore','roads','loop','pond'])paths[key]=new Path2D(survey[key]);
  host.classList.add('estate-radar');host.classList.remove('tide-folded');
  host.innerHTML=`<button class="tide-open" aria-label="打开山海图"><span class="tide-glass"><canvas width="360" height="360"></canvas></span>
    <span class="tide-north" aria-hidden="true"><b>北</b></span></button>
    <button class="tide-plus" aria-label="放大小地图">+</button><button class="tide-minus" aria-label="缩小小地图">−</button>
    <button class="tide-fold" aria-label="收起小地图" aria-expanded="true">×</button>`;
  const $=q=>host.querySelector(q),g=$('canvas').getContext('2d'),north=$('.tide-north');
  const plus=$('.tide-plus'),minus=$('.tide-minus'),fold=$('.tide-fold'),diameters=[2100,880,320,120,68,32];
  let zoom=3,folded=false,state=driver.state,angle=0,last;
  function update(next,rotation=0){
    state=next;angle=rotation;
    const {x,z,yaw}=state;
    if(folded||last&&last.x===x&&last.z===z&&last.angle===angle&&last.yaw===yaw)return;
    last={x,z,angle,yaw};
    const k=360/diameters[zoom];
    north.style.transform=`rotate(${angle}rad)`;north.firstElementChild.style.rotate=`${-angle}rad`;
    g.setTransform(1,0,0,1,180,180);g.fillStyle='#b4cec5';g.fillRect(-180,-180,360,360);
    g.rotate(angle);g.scale(k,k);g.translate(-x,-z);
    const fill=(p,c)=>{g.fillStyle=c;g.fill(p)};
    const trace=(p,c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.stroke(p)};
    fill(paths.shore,'#e8e4c9');trace(paths.shore,'#587466',3/k);
    trace(paths.roads,'#aa9169',Math.max(4,4/k));trace(paths.roads,'#fff7dd',Math.max(2,2/k));
    function dots(stops){
      g.fillStyle='#254e45';
      for(const p of stops){g.beginPath();g.arc(p.x,p.z,5/k,0,Math.PI*2);g.fill()}
    }
    dots(survey.coast);g.translate(islandEstate.origin,0);
    trace(paths.loop,'#ae9165',2);fill(paths.pond,'#74a69e');
    g.fillStyle='#74847a';for(const b of islandEstate.buildings)g.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
    dots(survey.manor);
    g.setTransform(1,0,0,1,180,180);g.rotate(angle-yaw);
    g.beginPath();g.moveTo(0,-27);g.lineTo(18,20);g.lineTo(0,12);g.lineTo(-18,20);g.closePath();
    g.lineWidth=5;g.strokeStyle='#fffbed';g.stroke();g.fillStyle='#af3826';g.fill();
  }
  function refresh(){last=null;update(state,angle)}
  function change(step){zoom=Math.max(0,Math.min(diameters.length-1,zoom+step));minus.disabled=!zoom;plus.disabled=zoom===diameters.length-1;refresh()}
  $('.tide-open').addEventListener('click',open,{signal});
  plus.addEventListener('click',()=>change(1),{signal});minus.addEventListener('click',()=>change(-1),{signal});
  host.addEventListener('wheel',e=>{if(!folded&&e.deltaY){e.preventDefault();e.stopPropagation();change(-Math.sign(e.deltaY))}},{passive:false,signal});
  fold.addEventListener('click',()=>{
    folded=!folded;host.classList.toggle('tide-folded',folded);fold.textContent=folded?'图':'×';
    fold.setAttribute('aria-label',folded?'展开小地图':'收起小地图');fold.setAttribute('aria-expanded',!folded);refresh();
  },{signal});
  refresh();return {update};
}
