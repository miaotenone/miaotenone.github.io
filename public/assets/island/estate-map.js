// Both sheets are north-up. Only the garden drawing uses local coordinates.
function estateSurvey(driver){
  const sites={home:[islandEstate.origin,74],pier:[21.5,-2.52],light:[7.42,-16.3],library:[-3.92,3.06],
    rice:[3,-10],wheel:[12,1],bridge:[16,1],beach:[29,5],terraces:[-124,-81],village:[-42,3.4],orange:[130,-85]};
  for(const {id,x,z} of driver.outer.islands)sites[id]??=[x,z];
  const coast=Object.entries(islandLabels).filter(([id])=>!['ocean','sea'].includes(id)&&(id==='home'||!Object.hasOwn(islandEstate.stops,id))).map(([id,label])=>{
    const [x,z]=sites[id]||[];
    return {id,label,x,z};
  });
  const manor=Object.entries(islandEstate.stops).map(([id,{label,x,z}])=>({id,label,x,z}));
  const line=points=>'M'+points.map(([x,z])=>`${x},${z}`).join('L');
  return {coast,manor,shore:line(islandCoast.outline)+'Z',roads:islandCoast.roads.filter(r=>r.length).map(line).join(''),
    lake:'M-180-170H180V170H-180Z',
    pond:'M-15 0C-15-15 12-19 15-2S-12 19-15 0Z M-79-25H-53V25H-79Z M-90 26H-73V43H-90Z',
    loop:'M-74-75H74Q94-75 94-55V55Q94 75 74 75H-74Q-94 75-94 55V-55Q-94-75-74-75Z',
    bridge:'M-17 0H17'};
}

function estateDrawing(s,manor){
  const roof=({x,z,w,d})=>`<g transform="translate(${x-w/2} ${z-d/2})" stroke="#42594e" stroke-width=".45">
    <rect width="${w}" height="${d}" fill="#899284"/><path d="M0 0H${w}L${w*.8} ${d/2}H${w*.2}Z" fill="#d5c9ab"/>
    <path d="M0 ${d}L${w*.2} ${d/2}H${w*.8}L${w} ${d}" fill="#62786b"/></g>`;
  const garden=`<path d="${s.loop}" fill="none" stroke="#907653" stroke-width="3"/><path d="${s.loop}" fill="none" stroke="#fff6d9" stroke-width="2.3" stroke-dasharray="5 1"/>
    <path d="${s.pond}" fill="url(#estate-water)" stroke="#577d76" stroke-width=".7"/>
    <path d="${s.bridge}" stroke="#80573c" stroke-width="4"/><path d="${s.bridge}" stroke="#e3c293" stroke-width="3" stroke-dasharray="1 .2"/>
    ${islandEstate.buildings.map(roof).join('')}`;
  return `<defs>
    <pattern id="estate-water" width="38" height="14" patternUnits="userSpaceOnUse" patternTransform="scale(${manor?.18:1})">
      <rect width="38" height="14" fill="#c4d8cf"/><path d="M2 3h14m4 6h11m-24 2h3" stroke="#edf0da" stroke-width="1.8"/></pattern>
    <linearGradient id="estate-wash" x2="0" y2="1"><stop stop-color="#3a6059"/><stop offset="1" stop-color="#96ac91" stop-opacity="0"/></linearGradient>
    <g id="estate-peaks" fill="url(#estate-wash)"><path d="M0 190L61 67 73 82 114 9 132 36 138 29 210 190Z"/><path d="M80 205L169 85 184 94 209 49 295 205Z"/><path d="M21 163L61 74 55 107 112 16 86 95 83 77Z"/></g>
  </defs>${manor?`<rect x="-120" y="-90" width="240" height="180" fill="#eee9d4"/>
    <g opacity=".55">${[-120,-85,-50,-15,20,55,90].map(x=>`<use href="#estate-peaks" transform="translate(${x} -90) scale(.14)"/>`).join('')}</g>${garden}`:
    `<rect x="-3400" y="-6100" width="12200" height="12200" fill="url(#estate-water)"/>
    <path d="${s.shore}" stroke="#eef0dc" stroke-width="180" fill="none"/>
    <path d="${s.shore}" stroke="#587069" stroke-width="30" fill="#eee9d4"/>
    <clipPath id="estate-land"><path d="${s.shore}"/></clipPath><g clip-path="url(#estate-land)" opacity=".69">
    ${[[-850,-740],[-610,-810],[-390,-740],[-890,-420],[-680,-492],[45,-520],[-765,310],[-595,390],[-365,548],[12,350]].map(([x,z])=>`<use href="#estate-peaks" transform="translate(${(x+764)*6.6-764} ${z*6.6}) scale(6.6)"/>`).join('')}</g>
    <path d="${s.lake}" stroke="#607e79" stroke-width="4" fill="url(#estate-water)"/>
    <path d="${s.roads}" fill="none" stroke="#a39170" stroke-width="54"/><path d="${s.roads}" fill="none" stroke="#fff7df" stroke-width="28"/>
    <g transform="translate(-670 0)">${garden}<text y="-480" text-anchor="middle" fill="#304e43" font-size="270">庄 园</text></g>
    <circle cx="7320" cy="-4510" r="450" fill="#b7563d" opacity=".74"/><path d="M6450-4140h1390m-851 178h1294" stroke="#f7edd1" stroke-width="10"/>`}`;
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
    <header><h2>山海图</h2><div role="group" aria-label="图幅"><button data-scale="coast">全岛</button><button data-scale="manor">庄园</button></div></header>
    <div class="estate-leaf"></div></section>`);
  const book=paper.querySelector('.estate-book'),leaf=book.querySelector('.estate-leaf');
  let sheet,selected;
  life.signal.addEventListener('abort',()=>sheet?.abort());
  function draw(scale){
    sheet?.abort();sheet=new AbortController();selected=null;book.dataset.scale=scale;
    for(const b of book.querySelectorAll('[data-scale]'))b.setAttribute('aria-pressed',b.dataset.scale===scale);
    const manor=scale==='manor', [left,top,w,h]=manor?[-120,-90,240,180]:[-3400,-6100,12200,12200];
    const px=manor?x+670:x,pz=z;
    const outside=px<left||px>left+w||pz<top||pz>top+h;
    const pos=(a,b)=>`left:${100*(a-left)/w}%;top:${100*(b-top)/h}%`;
    const location=`${outside?'图外':'当前位置'} · 朝${bearing}`;
    const stops=survey[scale],tours=manor?[]:[{id:'tour',label:'自动兜风'},{id:'north',label:'北线巡游'}];
    leaf.innerHTML=`<div class="estate-plate">
      <div class="ink-chart estate-chart">
        <svg class="estate-art" viewBox="${left} ${top} ${w} ${h}" role="img" aria-label="${manor?'庄园游园图':'全岛海岸与湖区'}，上北下南">${estateDrawing(survey,manor)}</svg>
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
  draw(Math.abs(x+670)<=120&&Math.abs(z)<=90?'manor':'coast');
}

function estateRadar(host,driver,open,signal){
  const survey=estateSurvey(driver),paths={};
  for(const key of ['shore','lake','roads','loop','pond','bridge'])paths[key]=new Path2D(survey[key]);
  host.classList.add('estate-radar');host.classList.remove('tide-folded');
  host.innerHTML=`<button class="tide-open" aria-label="打开山海图"><span class="tide-glass"><canvas width="360" height="360"></canvas></span>
    <span class="tide-north" aria-hidden="true"><b>北</b></span></button>
    <button class="tide-plus" aria-label="放大小地图">+</button><button class="tide-minus" aria-label="缩小小地图">−</button>
    <button class="tide-fold" aria-label="收起小地图" aria-expanded="true">×</button>`;
  const $=q=>host.querySelector(q),g=$('canvas').getContext('2d'),north=$('.tide-north');
  const plus=$('.tide-plus'),minus=$('.tide-minus'),fold=$('.tide-fold'),diameters=[12500,1850,680,265,115,48];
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
    fill(paths.shore,'#e8e4c9');trace(paths.shore,'#587466',3/k);fill(paths.lake,'#a7c7be');
    trace(paths.roads,'#aa9169',Math.max(4,4/k));trace(paths.roads,'#fff7dd',Math.max(2,2/k));
    function dots(stops){
      g.fillStyle='#254e45';
      for(const p of stops){g.beginPath();g.arc(p.x,p.z,5/k,0,Math.PI*2);g.fill()}
    }
    dots(survey.coast);g.translate(-670,0);
    trace(paths.loop,'#ae9165',2);fill(paths.pond,'#74a69e');trace(paths.bridge,'#95694c',4);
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
