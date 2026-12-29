// One north-up survey for both charts. +x is east and +z is south, as in the cove.
function tideSurvey(){
  const {sin,cos,PI,hypot,min,max,atan2}=Math;
  // Only read the survey. No Three.js objects are made until outer.build().
  const {strokes,islands,loop,spans,deck,routes=[],bounds}=outerIsles();
  const {west,north,east,south}=bounds||{west:-94,north:-106,east:122,south:95};
  const width=east-west,height=south-north;

  // Ink the whole survey just once. The live view moves this sheet under a
  // round aperture, so even a rotating chase camera needs no canvas redraws.
  function ink(canvas){
    const ppm=7;
    canvas.width=width*ppm;canvas.height=height*ppm;
    const g=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    g.setTransform(ppm,0,0,ppm,-west*ppm,-north*ppm);
    g.lineJoin=g.lineCap='round';
    let seed=1986;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    function fill(path,c){g.fillStyle=c;g.fill(path)}
    function line(path,c,w){g.strokeStyle=c;g.lineWidth=w;g.stroke(path)}
    function dot(x,z,r,c){const p=new Path2D();p.arc(x,z,r,0,PI*2);fill(p,c)}
    function stroke(d,c,w){line(new Path2D(d),c,w)}
    function shape(d,c){fill(new Path2D(d),c)}
    function at(x,z,s,paint){g.save();g.translate(x,z);g.scale(s,s);paint();g.restore()}
    function wash(top,bottom,...colors){
      const a=g.createLinearGradient(0,top,0,bottom);
      colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
    }
    const sea=wash(north,south,'#d84623','#ffe4a2','#f4d59a','#b6cdb0','#82bdb2','#65aaa7','#72b7b1','#b8ceaf','#f6db9f');
    g.fillStyle=sea;g.fillRect(west,north,width,height);
    function bloom(x,z,r,color){
      const a=g.createRadialGradient(x,z,0,x,z,r);a.addColorStop(0,color);a.addColorStop(1,color.slice(0,7)+'00');dot(x,z,r,a);
    }
    for(let i=0;i<150;i++)bloom(west+rand()*width,north+rand()*height,5+rand()*17,i%2?'#fff4d948':'#236f751e');
    // The dawn is printed in three passes: gilt rays, a cinnabar disc, then
    // banners of cloud and glints broken up by the current in the east.
    const sunX=124,sunZ=-132;
    bloom(sunX,sunZ,77,'#ffdd7c');
    at(sunX,sunZ,1,()=>{
      const ray=g.createLinearGradient(0,0,0,-87);
      ray.addColorStop(0,'#fff7b9ed');ray.addColorStop(1,'#ffd27000');
      for(let i=0;i<42;i++){
        g.rotate(PI/21);
        shape('M0 0L-3.6-88H3.6Z',ray);
        stroke('M0-14L-6-80','#ffeeac80',.18);
      }
      for(const r of [14.9,15.6,18.1]){
        const rim=new Path2D();rim.arc(0,0,r,0,PI*2);line(rim,'#fff8c4',.22);
      }
      dot(0,0,14.5,'#fff6ba');dot(0,0,14,wash(-14,13,'#bb1217','#e32318','#ff5422','#ffab42'));
    });
    for(let i=0;i<2000;i++){
      const x=west+rand()*width,z=-114+rand()*277;
      const waves=new Path2D();
      for(let j=0;j<3;j++){
        const a=x+j*.75,b=z+j*.54;
        waves.moveTo(a,b);waves.bezierCurveTo(a+1,b-.6,a+2,b+.56,a+4+rand()*3,b-.18);
      }
      line(waves,i%3?'#fff7d960':'#23646640',.13);
    }
    for(let i=0;i<190;i++){
      const a=rand(),x=sunX+(rand()-.5)*(24-12*a),z=sunZ+9+a*57;
      g.fillStyle=i%3?'#ffefb5dc':'#f6884266';g.fillRect(x-2,z,1+rand()*7,.12+rand()*.33);
    }
    // Fine, nested curves in the open sea echo the woven border.
    function swell(x,z,s){at(x,z,s,()=>{
      for(let i=0;i<8;i++)at(-i*.42,i*.62,1,()=>{
        stroke('M-14 0Q-6 .4-1-3C3-6 6-5 5.3-3.2Q5-2.6 4.1-2.8M2-2Q6-2 8-3T16-4','#fff4c58a',.18);
      });
    })}
    for(const a of [[-79,-28,1.3],[-79,27,.82],[41,-14,1.1],[101,-28,.84],[-21,30,.76],[61,48,1.3],[26,77,1.1],[-61,54,.6]])swell(...a);
    // Each peak has a separate mineral wash, shaded face, fine split-brush
    // folds and moss dots along the ridge. Tall crags frame a quieter sea.
    function peak(x,z,s,opacity=1,warm=false){at(x,z,s,()=>{
      g.globalAlpha=opacity;
      g.transform(.8+rand()*.58,0,rand()*.5-.25,.87+rand()*.24,0,0);
      const p=new Path2D(s>1.15?
        'M-10 0Q-8-1-6.4-4L-5-5-4.3-8-3.1-8.6-2.4-11.1-1.7-11.4-.8-13 0-13.5 1.1-12.2 1.5-11.8 2.3-9.1 3.5-8.3 4.2-7 4.9-4.1Q6.6-1.6 10 0Q1 2-10 0Z':
        'M-10 0Q-6.8-1.1-6-4L-5-5-5.3-7.7-4-8.4-2.6-8-2-10-2.1-12.9 0-13.5 1.3-13 1.5-9.2 2.4-8.9 3.5-8.4 3.3-5.9 5-5.5 5.7-6.2 6.7-5.8 7-2Q8.1-.5 10 0Q3 1-10 0Z');
      fill(p,warm?wash(-13,1,'#99332a','#d86c39','#eaa754','#f6d99e'):wash(-13,1,'#0d434a','#197576','#5da48a','#c5c787','#eed396'));
      g.save();g.clip(p);
      shape('M-10 1-1-14 0-13.5Q.4-11-.7-10L.4-9-1.6-5.8-.9-5Q-2-3.2-2.3 1Z','#124b515e');
      shape('M.2-13.1 1-9 2-8 3.6-4 3.8-3 6 0 2-2 1-6 .5-6.5Z','#ffedac60');
      stroke('M-1-11.8-1.3-8-2-7.3-2-5-3-4-4-1M-2.4-8.1-3-6-3.2-5-5-1M0-8.7.2-6-1-4-1.5-.4M3-7.4 4-3.5 5.8-2','#0e3b4370',.14);
      stroke('M-2.2-10-2.4-7-3.9-4-4.9-3.4M.5-12 .7-10 1.7-8.4 1.9-6.5 3-4.3 4.7-2.6M.1-7.8 0-5 .6-3.7 .8-1','#ffdf81b8',.12);
      for(let j=0;j<58;j++){
        const a=rand()*10-5,b=-13+rand()*11,c=rand()*3+1,h=a*.44;
        const q=new Path2D();q.moveTo(a,b);q.lineTo(a+h*.37,b+c*.54);q.lineTo(a+h*.64-.23,b+c*.63);q.lineTo(a+h,b+c);
        line(q,j%4?'#123f495c':'#ffe9ae8a',.055+rand()*.09);
      }
      g.restore();line(p,warm?'#a4482bcc':'#234f49de',.19);
      stroke('M-5.7-4.3-4.2-6-3.9-7.4-2-9-1.3-11.6-.2-13.2M.2-12.8 1.5-9.1 3-8.1 3.9-5.3','#fff2bea6',.2);
      for(const [a,b] of [[0,-13.4],[-4,-8.1],[3.4,-8.4],[-6,-4]])for(let j=0;j<7;j++)dot(a+rand()*1.6-.8,b-rand()*.68,.08+rand()*.2,'#163f40ca');
      fill(p,wash(-4,1,'#fff5d000','#fff5d0b0'));
    })}
    function clouds(x,z,s,red=false){at(x,z,s,()=>{
      const p=new Path2D('M-20 0Q-15-.6-9-.6Q-8-2.7-5-2.1C-4-6 2-6 .9-2.8Q4-4 5-2.1Q10-2.6 12-1.4L22-.9Q12 .2 6 .1L12 .8-11 1.1-6 .4Z');
      fill(p,red?wash(-5,1,'#c72b1a','#ef6132','#ffaf57'):'#fff2cfe6');line(p,'#ffecaa',.17);
      stroke('M-14-.1H-6C-3-.1-4.6-2.3-5.3-1.3M-4.4-2C-3.2-5 1-4 .1-2.6Q-.6-1.5-1.7-2.5M.4-1.7Q3-3 4-1.4H11M-6 .5H6',red?'#ffdf8f':'#b97f3eaa',.14);
    })}
    for(let x=west;x<east;x+=9)peak(x,-125+rand()*6,.68+rand()*1.45,.42,true);
    for(let x=west;x<east;x+=13)peak(x,166+rand()*8,.71+rand()*2,.8);
    clouds(-108,-134,1.9);clouds(68,-129,1.64,true);clouds(135,-116,1.4);
    clouds(-122,47,1.7);clouds(114,32,1.31);clouds(-82,141,1.46,true);
    // The five pen movements are the same survey as the physical banks.
    const land=new Path2D();
    for(const path of strokes){land.moveTo(...path[0]);for(const p of path.slice(1))land.lineTo(...p)}
    function brush(w,c){
      line(land,c,w);
      for(const {x,z,w:a,h:b} of islands){const p=new Path2D();p.ellipse(x,z,a+w/2-12,b+w/2-12,0,0,PI*2);fill(p,c)}
    }
    brush(32,'#33787571');brush(28,'#fff1bf');brush(26,'#244e46');brush(24,'#386451');brush(20,'#608059');brush(16,'#91a563');
    for(const path of strokes)for(let j=1;j<path.length;j++){
      const [x,z]=path[j-1],[u,v]=path[j],len=hypot(u-x,v-z);
      for(let t=0;t<len;t+=.6){
        const w=(rand()<.5?1:-1)*(6+rand()*5),a=x+((u-x)*t+(v-z)*w)/len,b=z+((v-z)*t-(u-x)*w)/len;
        dot(a,b,.45+rand()*1.55,rand()<.66?'#214e40ba':'#b4b15b');dot(a-.35,b-.67,.6,'#d3ce7880');
      }
    }
    for(let j=0;j<7;j++)stroke(`M-134 ${-92-j*1.72}q10 -4 20 0t24 0`,'#f5c552',1.16);
    for(const [x,z,u,v] of spans){const p=new Path2D();p.moveTo(x,z);p.lineTo(u,v);line(p,'#603721',5);line(p,'#ffe8ac',3.5);line(p,'#a7351a',2)}
    line(land,'#5f3c21',3.7);line(land,'#ffe7a3',2.7);line(land,'#b8391d',1.15);
    for(const [x,z,s] of [[-148,-23,1.7],[-132,-28,1.2],[137,61,1.9],[-151,127,2.6],[148,142,1.7]])peak(x,z,s,.82);
    for(const [x,z] of [[-119,-40],[60,-39],[132,18],[-81,46],[44,112],[-47,100]])at(x,z,1,()=>{
      shape('M-8 0H8L5 3H-5Z','#56392b');shape('M-5 -1L0 -15V-1Z','#fbe6b1');shape('M1 -1V-12L6 -1Z','#a93519');stroke('M-11 4H10','#fff1c3',.7);
    });
    // A thin warp and weft under the irregular pigment granules.
    g.fillStyle='#ffefbe0b';
    for(let z=north;z<south;z+=.5)g.fillRect(west,z,width,.12);
    for(let x=west;x<east;x+=.5)g.fillRect(x,north,.12,height);
    for(let i=0;i<62000;i++){
      g.fillStyle=i%2?'#fff4d947':'#58462d21';
      g.fillRect(west+width*rand(),north+height*rand(),.12+rand()*.55,.1+rand()*.15);
    }
    canvas.dataset.inked='';
  }

  // Fit the three clustered stops before laying out the surrounding islands.
  const marks=[['home',islandLabels.home,-5.3,-3.2],['pier',islandLabels.pier,21.5,-2.52],
    ['light',islandLabels.light,7.42,-16.3],...islands.map(o=>[o.id,islandLabels[o.id],o.x,o.house])];
  const drawings={
    granary:`<path d="M4 14H31V32H4Z" fill="#f9c35d"/><path d="M3 19H32M4 26H31M9 14V31M25 14V31" stroke="#a33a1c"/>
      <path fill="#bd281a" d="M1 15Q8 5 17 3Q26 5 33 15Q18 18 1 15ZM13 32V22Q17 18 21 22V32Z"/>
      <path d="M8 14L16 5 13 14M21 14L18 5 27 14M18 3V1" stroke="#ffda72"/><path d="M32 34Q36 22 34 9"/>
      <path d="M34 12Q30 10 32 4Q37 7 34 12ZM34 20Q27 20 28 14Q33 14 34 20ZM35 18Q34 12 39 11Q40 17 35 18ZM33 27Q26 26 27 20Q32 21 33 27ZM34 26Q34 20 39 19Q40 24 34 26Z" fill="#ffdf67"/>`,
    sunrise:`<circle cx="20" cy="12" r="11" fill="#df2617" stroke="#fff2a9"/><path fill="#b32914" d="M9 16H31V32H9Z"/><path d="M5 31H35M2 34H38M20 3V9M4 20H36"/>
      <path fill="#ffd468" d="M5 13Q16 13 20 6Q24 13 35 13L31 17H9ZM1 20Q9 21 13 17H27Q31 21 39 20L35 24H5Z"/>
      <path stroke="#ffe8a0" d="M12 25V30M17 25V30M23 25V30M28 25V30M13 17V19M20 17V19M27 17V19"/><path stroke="#b75014" d="M13 14L18 10M27 14L22 10M20 8V14M6 22H34"/>`,
    opera:`<path fill="#6b2021" d="M5 11H35V31H5Z"/><path fill="#d52419" d="M3 11H37V31L28 28 32 22Q21 17 20 12Q19 17 8 22L12 28 3 31Z"/>
      <path fill="#214442" d="M1 5Q8 8 13 3H27Q32 8 39 5L36 12H4Z"/><path stroke="#ffcb64" d="M5 8H35M4 22L10 21M30 21L36 22M6 14L5 19M34 14L35 19M7 30H33"/>
      <path fill="#fff1b3" stroke="#ffc54e" d="M15 16Q20 21 25 16L24 24 20 28 16 24Z"/><path stroke="#c21d15" d="M17 21L19 22M23 21L21 22M19 25H21"/><path d="M3 31H37M1 34H39"/>`,
    silk:`<path fill="#e83124" d="M4 5Q17 11 25 4L32 29Q17 35 9 30Z"/><path fill="#ffcf69" d="M7 23L29 21 30 24 8 26ZM6 12L26 10 27 13 6 15Z"/>
      <path d="M2 2L29 1 30 5 3 7ZM5 29L34 27 35 32 6 34Z" fill="#e4a84e"/><path stroke="#fff1a0" d="M11 19L14 16 18 18 21 15 25 17 22 20 18 18 15 21Z"/>
      <path d="M28 25Q25 15 38 4Q41 15 28 25Z" fill="#ffec9c"/><path d="M35 11L31 18" stroke="#b7321f" stroke-width="2.4"/>`,
    home:`<path fill="#fff2cf" d="M5 14H35V31H5z"/><path fill="#ac4027" d="M14 31V21Q20 16 26 21V31z"/>
      <path fill="#234543" d="M1 10Q8 13 12 4H28Q32 13 39 10L34 16H6Z"/><path stroke="#87aa91" d="M9 12L14 6M14 13L17 6M20 13V6M26 13L23 6M31 12L26 6"/>
      <path d="M3 13Q20 17 37 13M2 32H38M9 20V25M31 20V25M20 21V31"/><path fill="#d64623" stroke="#8a381f" d="M2 17H8V23Q5 26 2 23ZM32 17H38V23Q35 26 32 23Z"/>`,
    pier:`<path fill="#ae4024" d="M8 14H12V28H8ZM28 14H32V28H28Z"/><path d="M20 2V7M4 27H36M2 30H38"/>
      <path fill="#245857" d="M1 12Q13 16 20 4Q27 16 39 12L34 17H6Z"/><path stroke="#edbc64" d="M6 14Q20 17 34 14M20 6V13M19 7L13 13M21 7L27 13"/>
      <path stroke="#923320" d="M4 22H36M5 20V27M16 22V27M24 22V27M35 20V27"/><path stroke="#237370" d="M3 34Q7 31 11 34T19 34T27 34T35 34"/>`,
    light:`<path fill="#ffc355" d="M11 33L14 9H26L29 33Z"/><path d="M20 0V33M7 33H33"/>
      <path fill="#ac2015" d="M8 9Q16 10 20 3Q24 10 32 9L28 12H12ZM6 18Q14 19 15 15H25Q26 19 34 18L30 21H10ZM4 27Q13 28 14 24H26Q27 28 36 27L31 30H9Z"/>`,
    work:`<path fill="#fff0c4" d="M5 4H29V32H5Z"/><path d="M2 3H32M2 33H32" stroke="#a14b2b" stroke-width="3"/>
      <circle cx="12" cy="12" r="3" fill="#c14c29" stroke="none"/><path fill="#3a7364" d="M6 24L12 17L15 20L21 10L28 24ZM9 27H22"/>
      <path fill="#f8bc5c" d="M33 5L37 7L30 26L26 24Z"/><path fill="#123735" d="M26 24Q22 25 22 33Q30 31 30 26Z"/>`,
    cafe:`<path stroke="#fff0c5" stroke-width="4" d="M10 11Q15 8 10 6L12 2M19 11Q24 8 19 6L21 2"/><path d="M10 11Q15 8 10 6L12 2M19 11Q24 8 19 6L21 2M28 16Q39 13 37 20Q36 25 28 25"/>
      <path fill="#bc552c" d="M3 15H31Q31 31 17 31T3 15Z"/><ellipse cx="17" cy="15" rx="14" ry="3" fill="#ffe8b2"/><path stroke="#fdd685" d="M6 21Q18 25 28 21"/><path fill="#fff1d8" d="M1 30H34L30 33H6Z"/>`,
    camp:`<path fill="#24604b" d="M25 28Q31 17 27 13Q22 16 18 13Q19 9 25 10Q22 8 22 7Q25 2 33 5L37 8L31 10Q36 10 39 14L32 16L32 28Z"/>
      <path fill="#ffe19c" d="M6 17H24V32H6Z"/><path fill="#a64026" d="M1 15Q10 15 15 7Q20 15 29 15L24 19H6Z"/><path d="M3 32H34M15 7V3M8 22H22M12 23V32M18 23V32"/>
      <circle cx="28" cy="25" r="7" fill="#fff1c9" stroke="#99471e"/><ellipse cx="28" cy="25" rx="3" ry="7" stroke="#99471e" transform="rotate(32 28 25)"/><path d="M21 25H35"/>`
  };
  drawings.former=drawings.home;
  drawings.orange='<circle cx="21" cy="14" r="12" fill="#e13819"/><path d="M3 26H37M6 30H33M13 34H27" stroke="#17605d" stroke-width="3"/>';
  const picture=id=>`<svg viewBox="0 0 40 36" stroke="#48271c" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true">${drawings[id]}</svg>`;
  const position=(x,z)=>`left:${(x-west)/width*100}%;top:${(z-north)/height*100}%`;
  const arrow=`<svg viewBox="-16 -16 32 32" aria-hidden="true"><path d="M0-14 11 11 0 6-11 11Z" fill="#e91e11" stroke="#fff8dc" stroke-width="2.6" stroke-linejoin="round"/><path d="M0-10V4L8 8Z" fill="#8a1710" stroke="none"/></svg>`;
  function closest(x,z){
    let distance=Infinity,stop;
    for(const m of marks){
      const d=hypot(m[2]-x,m[3]-z);
      if(d<distance){distance=d;stop=m}
    }
    return {distance,stop};
  }
  return {ink,marks,picture,position,arrow,closest,west,north,width,height,deck};
}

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

function tideMap({asset,host,icon,open,signal}){
  const {sin,PI,abs,min,max,atan2}=Math;
  const {ink,marks,picture,position,arrow,closest,west,north,width,height,deck}=tideSurvey();
  const diameters=[228,141,86,52,32],key='dirj-tide-map';
  let zoom=2,folded=false;
  try{
    const pref=JSON.parse(localStorage.getItem(key));
    if(Number.isInteger(pref?.zoom)&&diameters[pref.zoom])zoom=pref.zoom;
    folded=pref?.folded===true;
  }catch{}
  function save(){try{localStorage.setItem(key,JSON.stringify({zoom,folded}))}catch{}}
  const plus=vertical=>`<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12${vertical?'M8 2v12':''}" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>`;
  host.setAttribute('aria-label','群岛罗盘小图');
  host.innerHTML=`<button type="button" class="tide-open" aria-label="展开全图" aria-haspopup="dialog" title="展开全图 · 滚轮缩放">
    <span class="tide-glass">
      <span class="tide-sheet"><canvas aria-hidden="true"></canvas></span>
      <span class="tide-icons" aria-hidden="true"></span>
      <span class="tide-place"></span>
    </span>
    <span class="tide-north" aria-hidden="true"><b>北</b></span>
    <span class="tide-full" title="展开全图">${icon('maximize',16)}</span>
  </button>
  <button type="button" class="tide-plus" aria-label="放大小地图" title="放大">${plus(true)}</button>
  <button type="button" class="tide-minus" aria-label="缩小小地图" title="缩小">${plus(false)}</button>
  <button type="button" class="tide-fold"></button>`;
  const $=s=>host.querySelector(s),paper=$('.tide-sheet canvas'),compass=$('.tide-north');
  const needle=new Path2D('M0-14 11 11 0 6-11 11Z'),facet=new Path2D('M0-10V4L8 8Z');
  const plusBtn=$('.tide-plus'),minusBtn=$('.tide-minus'),foldBtn=$('.tide-fold');
  const icons=$('.tide-icons'),sprite=new Image(),place=$('.tide-place');
  function layer(size,diameter){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    const pct=diameter/332*100;
    canvas.style.cssText=`position:absolute;width:${pct}%;height:${pct}%;left:${50-pct/2}%;top:${50-pct/2}%;will-change:transform`;
    icons.append(canvas);return canvas;
  }
  const patch=layer(664,664),pins=marks.map(()=>layer(112,56)),guide=layer(332,332),pointer=layer(64,64);
  let patchX,patchZ,patchZoom;
  const placeText=place.appendChild(document.createTextNode(''));
  const guideArrow=new Path2D('M0 -153 L10 -141 H-10 Z');
  const bearing=guide.getContext('2d');bearing.translate(166,166);bearing.fillStyle='#b11a12';bearing.fill(guideArrow);
  const ctx=pointer.getContext('2d');ctx.translate(32,32);ctx.scale(1.7,1.7);
  ctx.lineJoin='round';ctx.lineWidth=2.6;ctx.strokeStyle='#fff8dc';ctx.fillStyle='#e91e11';
  ctx.fill(needle);ctx.stroke(needle);ctx.fillStyle='#8a1710';ctx.fill(facet);
  sprite.onload=()=>{
    pins.forEach((pin,i)=>pin.getContext('2d').drawImage(sprite,i*112,0,112,112,0,0,112,112));
    if(baked)draw(lastX,lastZ,lastAngle,lastForm);
  };
  sprite.src=asset+'compass40.png';
  let baked=false,lastX,lastZ,lastAngle,lastHeading,lastForm,port,pending,pendingAngle,northAngle=Infinity;
  function draw(x,z,angle,form){
    if(!baked){ink(paper);baked=true}
    if(abs(angle-northAngle)>.001){
      northAngle=angle;
      compass.style.transform=`rotate(${angle}rad)`;
      // Pull N just inside the bezel as it passes each of the four buttons.
      compass.firstElementChild.style.transform=`translateY(calc(var(--tuck) * ${sin(2*angle)**6})) rotate(${-angle}rad)`;
    }
    // In open water, keep a bearing to the closest inhabited stop even when
    // every single landmark is off the edge of the glass.
    const {distance,stop}=closest(x,z);
    const along=form!=='orca'&&scenicStop(x,z);
    const label=along?islandLabels[along]:distance<16?stop[1]:form==='orca'?'海上':deck(x,z)<3?'跨海桥':'群岛';
    if(placeText.data!==label)placeText.data=label;
    const next=distance>diameters[zoom]*.45?stop:null;
    if(next!==port){
      port=next;place.hidden=!!port;
      icons.title=port?'最近的地标 · '+port[1]:'';
    }
    // Keep a margin of half a dial around the circular aperture. Only repaint
    // the chart when the aperture approaches the edge or the zoom changes.
    const c=Math.cos(angle),s=sin(angle),size=56*[.69,.84,1,1.09,1.17][zoom];
    const scale=332/diameters[zoom];
    if(patchZoom!==zoom||max(abs(patchX-x),abs(patchZ-z))*scale>160){
      patchX=x;patchZ=z;patchZoom=zoom;
      const g=patch.getContext('2d');g.clearRect(0,0,664,664);
      g.drawImage(paper,332+(west-x)*scale,332+(north-z)*scale,width*scale,height*scale);
    }
    patch.style.transform=`rotate(${angle}rad) translate(${(patchX-x)*scale/6.64}%,${(patchZ-z)*scale/6.64}%)`;
    for(let i=0;i<marks.length;i++){
      const m=marks[i],dx=m[2]-x,dz=m[3]-z,k=m===port?.31/distance:1/diameters[zoom];
      const pin=pins[i],hidden=(dx*dx+dz*dz)*k*k>.45;
      if(pin.hidden!==hidden)pin.hidden=hidden;
      if(!hidden)pin.style.transform=`translate(${(dx*c-dz*s)*k*33200/56}%,${(dx*s+dz*c)*k*33200/56}%) scale(${size/56})`;
    }
    if(guide.hidden===!!port)guide.hidden=!port;
    if(port)guide.style.transform=`rotate(${angle+atan2(port[2]-x,z-port[3])}rad)`;
    pointer.style.transform=`rotate(${lastHeading||0}rad)`;
  }
  function update(state,angle=0){
    if(folded){pending=state;pendingAngle=angle;return}
    if(document.body.matches('.inside,.still,.blogging,.loading')||host.parentElement?.inert)return;
    const {x,z,yaw,form='car',speed=0}=state;
    // The vehicle's forward vector is (-sin(yaw), -cos(yaw)). On the move,
    // use the actual displacement so that skids, reversing and swimming agree.
    const dx=x-lastX,dz=z-lastZ,d2=dx*dx+dz*dz;
    let heading=angle-yaw+(speed<-.05?PI:0);
    if(abs(speed)>.05&&d2>.000001&&d2<4)heading=angle+atan2(dx,-dz);
    if(heading===lastHeading&&x===lastX&&z===lastZ&&angle===lastAngle&&form===lastForm)return;
    // Coalesce subpixel translations on straight roads. Turns and stops are
    // always presented as soon as they move the rim or the needle visibly.
    if(form===lastForm&&abs(speed)>.05&&d2<(diameters[zoom]/332)**2&&
        abs(angle-lastAngle)<.003&&abs(heading-lastHeading)<.01)return;
    lastHeading=heading;
    draw(x,z,angle,form);lastX=x;lastZ=z;lastAngle=angle;lastForm=form;
  }
  function scale(){
    plusBtn.disabled=zoom===diameters.length-1;minusBtn.disabled=zoom===0;
    if(baked)draw(lastX,lastZ,lastAngle,lastForm);
  }
  function step(delta){
    const next=min(diameters.length-1,max(0,zoom+delta));
    if(next!==zoom){zoom=next;scale();save()}
  }
  function fold(){
    host.classList.toggle('tide-folded',folded);
    foldBtn.title=folded?'展开小地图':'收起小地图';
    foldBtn.setAttribute('aria-label',foldBtn.title);foldBtn.setAttribute('aria-expanded',!folded);
    foldBtn.innerHTML=folded?icon('globe',21):icon('chevron-down',18);
  }
  function toggle(){
    folded=!folded;fold();save();
    if(!folded&&pending){update(pending,pendingAngle);pending=null}
  }
  $('.tide-open').onclick=()=>open();foldBtn.onclick=toggle;
  plusBtn.onclick=()=>step(1);minusBtn.onclick=()=>step(-1);
  let wheel=0,lastWheel=-Infinity;
  host.addEventListener('wheel',e=>{
    if(folded||e.ctrlKey||!e.deltaY)return;
    e.preventDefault();e.stopPropagation();
    if(e.timeStamp-lastWheel>160||wheel*e.deltaY<0)wheel=0;
    lastWheel=e.timeStamp;wheel+=e.deltaY;
    if(e.deltaMode||abs(wheel)>=38){step(-Math.sign(wheel));wheel=0}
  },{passive:false,signal});
  scale();fold();return {update,toggle};
}
