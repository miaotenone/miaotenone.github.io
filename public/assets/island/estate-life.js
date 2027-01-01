function estateLife({paper,reader,show,seal,notify,signal}){
  const draftKey='dirj-posthouse:boat-draft',printKey='dirj-posthouse:last-print';
  const inks=[['松烟','#273632'],['石青','#385975'],['竹青','#557451'],['赭石','#985735'],['朱砂','#b23729']];
  let strokes=[],previous,ink=0,width=9,temporaryPrint,dirty=false;
  try{
    const saved=JSON.parse(sessionStorage.getItem(draftKey));
    if(Array.isArray(saved)&&saved.every(s=>inks[s.ink]&&Number.isFinite(s.width)&&
      Array.isArray(s.points)&&s.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))))strokes=saved;
  }catch{}

  function open(kind,title,caption){
    show(`<section class="estate-life ${kind}" aria-labelledby="life-title">
      <header><h2 id="life-title" tabindex="-1">${title}</h2><span>${caption}</span></header>
      <div class="life-body"></div></section>`);
    paper.querySelector('#life-title').focus({preventScroll:true});
    return paper.querySelector('.life-body');
  }
  function download(url){
    const link=document.createElement('a');
    link.href=url;link.download='书斋小品.'+(url.startsWith('data:image/webp')?'webp':'png');link.click();
  }
  function paint(){
    const root=open('life-art','画案','临窗作画');
    root.innerHTML=`<div class="life-tools">
      <div role="group" aria-label="墨色">${inks.map(([name,color],i)=>`<button aria-label="${name}" title="${name}" aria-pressed="${i===ink}" style="--pigment:${color}"></button>`).join('')}</div>
      <label>笔锋 <input type="range" min="2" max="42" value="${width}" aria-label="笔锋粗细"><output>${width}</output></label>
      <div><button class="undo">撤销</button><button class="fresh">换纸</button></div></div>
      <div class="life-sheet"><canvas width="1200" height="720" tabindex="0" aria-label="宣纸，拖动画笔，或用方向键移笔、空格切换落笔和提笔"></canvas><i hidden></i></div>
      <p role="status"></p><div class="life-actions"><button class="back">收笔离开</button><button class="book">画册</button><button class="export">导出</button><button class="main">钤印入册</button></div>`;
    const $=s=>root.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),status=$('p');
    const hint='拖动落笔，离开时保留草稿。钤印会替换画册中的上一幅。';
    let active,pointer,stamped=false,x=600,y=360;
    const swatches=root.querySelectorAll('[aria-pressed]');
    swatches.forEach((b,i)=>b.onclick=()=>{
      ink=i;swatches.forEach((el,j)=>el.setAttribute('aria-pressed',j===ink));
    });
    $('input').oninput=e=>{$('output').value=width=e.target.valueAsNumber};
    function mark(s,i){
      const a=s.points[i-1],b=s.points[i];
      if(!a){
        ctx.fillStyle=inks[s.ink][1];ctx.beginPath();ctx.arc(...b,s.width/2,0,Math.PI*2);ctx.fill();return;
      }
      ctx.strokeStyle=inks[s.ink][1];ctx.lineWidth=s.width;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
    }
    function redraw(){
      stamped=false;ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,1200,720);
      for(const s of strokes)s.points.forEach((_,i)=>mark(s,i));
    }
    function sync(message=hint){
      $('.undo').disabled=!strokes.length&&!previous;
      $('.fresh').disabled=$('.export').disabled=$('.main').disabled=!strokes.length;
      status.textContent=message;
    }
    function finish(){
      if(!active)return;
      pointer=active=undefined;sync();
    }
    function begin(){
      dirty=true;
      if(stamped)redraw();
      active={ink,width,points:[]};strokes.push(active);
    }
    function point(a,b){
      active.points.push([Math.round(a),Math.round(b)]);mark(active,active.points.length-1);
    }
    function move(e){
      if(e.pointerId!==pointer)return;
      const r=canvas.getBoundingClientRect();
      point((e.clientX-r.left)*1200/r.width,(e.clientY-r.top)*720/r.height);
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||pointer!==undefined)return;
      e.preventDefault();$('i').hidden=true;finish();canvas.setPointerCapture(e.pointerId);
      pointer=e.pointerId;begin();move(e);
    };
    canvas.onpointermove=move;
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===pointer)finish()};
    canvas.onkeydown=e=>{
      if(pointer!==undefined||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))return;
      e.preventDefault();
      if(e.key===' '){
        if(e.repeat)return;
        if(active)finish();else{begin();point(x,y);status.textContent='已落笔，按空格提笔。'}
      }else{
        const d=e.shiftKey?30:5;
        x=Math.max(0,Math.min(1200,x+d*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))));
        y=Math.max(0,Math.min(720,y+d*((e.key==='ArrowDown')-(e.key==='ArrowUp'))));
        if(active)point(x,y);
      }
      $('i').hidden=false;$('i').style.cssText=`left:${x/12}%;top:${y/7.2}%`;
    };
    canvas.onfocus=()=>{status.textContent='方向键移笔，按住 Shift 加快，空格落笔或提笔。';$('i').hidden=false};
    canvas.onblur=()=>{$('i').hidden=true;if(pointer===undefined){finish();sync()}};
    $('.undo').onclick=()=>{
      finish();dirty=true;if(strokes.length)strokes.pop();else{strokes=previous;previous=null}
      redraw();sync();
    };
    $('.fresh').onclick=()=>{
      finish();dirty=true;previous=strokes;strokes=[];redraw();sync('已铺新纸，可撤销换纸。');
    };
    $('.main').onclick=()=>{
      finish();redraw();ctx.save();ctx.translate(1120,626);ctx.rotate(-.04);
      ctx.fillStyle='#ab3728';ctx.fillRect(0,0,48,70);ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=2;ctx.strokeRect(-3,-3,54,76);
      ctx.font='bold 30px KaiTi, serif';ctx.textAlign='center';ctx.fillStyle='#fff4df';
      ctx.fillText('江',24,30);ctx.fillText('洲',24,62);ctx.restore();stamped=true;
      seal(canvas);
      const image=canvas.toDataURL('image/webp',.91);
      temporaryPrint=image;
      try{if(localStorage.getItem(printKey)===image)temporaryPrint=null}catch{}
      sync(temporaryPrint?'已钤印，仅在本页暂存，请及时导出。':'已钤印入册。继续落笔可修改草稿。');
    };
    $('.export').onclick=()=>download(canvas.toDataURL());
    $('.book').onclick=album;$('.back').onclick=()=>reader.close();
    redraw();sync();
  }
  function saveDraft(){
    if(!dirty)return;
    try{
      if(strokes.length)sessionStorage.setItem(draftKey,JSON.stringify(strokes));
      else sessionStorage.removeItem(draftKey);
      dirty=false;
    }catch{if(strokes.length)notify('草稿仅在当前页面保留。')}
  }
  reader.addEventListener('close',saveDraft,{signal});
  signal?.addEventListener('abort',saveDraft,{once:true});

  function album(){
    const root=open('life-art','画册','最近钤印');
    let image=temporaryPrint;
    try{image ||= localStorage.getItem(printKey)}catch{}
    root.innerHTML=`<div class="life-sheet"><p>画册尚空。去书斋落几笔，钤印后收在这里。</p></div>
      <div class="life-actions"><button>合上画册</button><button hidden>导出</button><button class="main">去书斋作画</button></div>`;
    const [close,save,work]=root.querySelectorAll('button');
    close.onclick=()=>reader.close();work.onclick=paint;
    if(!/^data:image\/(webp|png);base64,/.test(image))return;
    const img=new Image();img.alt='书斋最近一次钤印的作品';
    img.onload=()=>{root.querySelector('.life-sheet').replaceChildren(img);save.hidden=false};
    img.onerror=()=>{root.querySelector('p').textContent='这幅画暂时无法打开。'};
    img.src=image;save.onclick=()=>download(image);
  }

  function tea(){
    const root=open('life-tea','茶席','临水茶室');
    root.innerHTML=`<div class="life-choice"><button>龙井绿茶</button><button>手冲咖啡</button></div>
      <canvas width="1600" height="1000" tabindex="0" role="application" aria-label="茶盘" aria-describedby="tea-guide tea-keys"></canvas>
      <div class="tea-notes">
        <div class="tea-caption"><strong></strong><output aria-label="累计注水量" aria-live="off"></output><span></span></div>
        <p id="tea-guide" role="status"></p>
        <div class="life-actions"><button>离席</button><small id="tea-keys"></small><button class="main"></button></div>
      </div>`;
    const [green,coffee,leave,action]=root.querySelectorAll('button'),canvas=root.querySelector('canvas');
    const heading=root.querySelector('strong'),amount=root.querySelector('output'),recipe=root.querySelector('.tea-caption span');
    const guide=root.querySelector('#tea-guide'),keys=root.querySelector('small');
    root.parentElement.querySelector('header').append(root.querySelector('.life-choice'));
    const scene=teaTray(canvas),session=new AbortController(),events={signal:session.signal};
    const clamp=(v,low=0,high=1)=>Math.max(low,Math.min(high,v));
    const text=(node,value)=>{if(node.textContent!==value)node.textContent=value};
    let cup,doses,rests,unit,grip,last,frame;

    function describe(){
      const {dark,phase,step,total,tilt,jet}=cup;
      const pour=phase==='pour',drink=phase==='drink',prepare=phase==='prepare',done=phase==='done';
      const dose=dark?'落粉':'投茶';
      let title,help;
      if(prepare){
        title=dark?'温壶':'温杯';
        help=dark?'滤纸已润湿，轻点竹匙，铺匀咖啡粉。':'杯壁尚温，轻点竹匙，让茶芽落入杯底。';
      }else if(phase==='add'){
        title=dose;help=dark?'轻拍滤杯，把粉铺平。':'温杯里的茶芽透出一丝栗香。';
      }else if(pour){
        title=dark?['润粉','绕圈注水','收尾注水'][step]:step?'续水':'润茶';
        help='按住壶身，左右移壶，上提加大水流，松手停水。';
        if(grip){
          title='注水';
          help=tilt===0?'向上提起壶把，或按 ↑ 加大倾角。':jet.flow&&jet.miss?`水落在杯外了，向${jet.x<574?'右':'左'}移壶。`:
            dark?'绕着粉层画小圈，避开滤纸。':'沿着杯壁细注，让芽叶慢慢翻身。';
        }
      }else if(phase==='rest'){
        title=dark?(step?'滴滤':'闷蒸'):(step?'静候':'醒茶');
        help=dark?(step?'等最后几滴落入壶中。':'粉层鼓起，等细泡散开再注水。'):
          (step?'静候茶芽舒展，汤色渐明。':'茶芽吸足水，稍候再续。');
      }else if(drink){
        title=dark?'品咖啡':'品茶';
        help='按住杯身，趁温热慢慢喝。松手放下。';
      }else{
        title=dark?'杯空':'茶尽';
        help=dark?'烘烤过的坚果香还在。':'杯底还留着一点嫩栗香。';
      }
      text(heading,title);text(guide,help);
      text(amount,pour||phase==='rest'?`${Math.floor(total)} / ${doses[step]} ${unit}`:'');
      text(keys,pour?'长按空格 · ← → 移壶 · ↑ ↓ 控水':drink?'长按空格品饮':prepare?`回车${dose}`:'');
      const hideAction=!prepare&&!done;
      if(action.hidden!==hideAction)action.hidden=hideAction;
      text(action,done?'再来一杯':dose);
    }
    function release(){
      const id=grip?.id;
      grip=null;
      if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    }
    function choose(dark){
      release();
      doses=dark?[30,150,240]:[40,150];rests=dark?[2.8,1.8,3.5]:[1.8,3.8];unit=dark?'克':'毫升';
      green.setAttribute('aria-pressed',!dark);coffee.setAttribute('aria-pressed',dark);
      text(recipe,dark?'中细研磨 15 克 · 92°C':'龙井 3 克 · 80°C');
      cup={dark,phase:'prepare',step:0,total:0,liquid:0,age:0,time:0,tilt:.55,aim:0,lift:0,sip:0,drunk:0,
        wet:0,drip:0,current:0,impact:0};
      scene.reset(dark);cup.jet=scene.stream(cup,false);
      scene.draw(cup);describe();canvas.focus({preventScroll:true});
    }
    function change(phase){
      release();cup.phase=phase;cup.age=0;
    }
    function prepare(){
      if(cup.phase==='done')choose(cup.dark);
      else if(cup.phase==='prepare')change('add');
      canvas.focus({preventScroll:true});describe();
    }
    function advance(dt){
      const c=cup,phase=c.phase,holding=grip&&phase==='pour';
      c.time+=dt;c.age+=dt;
      c.lift=clamp(c.lift+(holding?dt:-dt)*2.35);
      c.sip=clamp(c.sip+(grip&&phase==='drink'?dt:-dt)*2.8);
      // Hit testing and drawing share the same rotated spout and falling arc.
      c.jet=scene.stream(c,holding);
      if(phase==='add'&&c.age>=1.1)change('pour');
      const pouring=c.jet.flow&&!c.jet.miss;
      c.current+=dt*(pouring?c.jet.flow/23:.07);
      if(pouring){
        c.impact+=(c.jet.x-574-c.impact)*dt*6;
        const limit=doses[c.step];
        c.total=Math.min(limit,c.total+dt*c.jet.flow);
        if(c.total===limit)change('rest'); // A held key or pointer cannot cross a dose boundary.
      }
      if(c.total>0)c.wet+=dt;
      if(c.dark){
        // The filter holds part of the dose; only the run-off raises the level below.
        const pending=c.total-c.liquid;
        c.drip=Math.min(pending/dt,pending*.95+3);
        c.liquid+=dt*c.drip;
      }else c.liquid=c.total;
      if(phase==='rest'&&c.age>=rests[c.step]&&c.total-c.liquid<.01){
        if(c.step===doses.length-1)change('drink');
        else{c.step++;change('pour')}
      }
      if(phase==='drink'&&grip&&c.sip===1){
        c.drunk=clamp(c.drunk+dt*.55);
        if(c.drunk===1)change('done');
      }
    }
    function draw(now){
      if(!reader.open||!root.isConnected)return dispose();
      const dt=clamp((now-last)/1000,0,.1);
      const moving=grip||cup.lift||cup.sip||cup.phase==='add'||cup.drip;
      if(!document.hidden&&dt>(moving?0:1/30)){
        last=now;advance(dt);describe();scene.draw(cup);
      }
      frame=requestAnimationFrame(draw);
    }
    function point(e){
      const rect=canvas.getBoundingClientRect();
      return {x:(e.clientX-rect.left)*800/rect.width,y:(e.clientY-rect.top)*500/rect.height};
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||grip)return;
      e.preventDefault();canvas.focus({preventScroll:true});
      const {x,y}=point(e);
      if(cup.phase==='prepare'&&x>36&&x<363&&y>363&&y<469)return prepare();
      if(cup.phase==='pour'){
        if(!scene.onKettle(cup.jet,x,y))return;
        cup.aim=0;cup.tilt=.55;
      }else if(cup.phase!=='drink'||x<456||x>(cup.dark?734:692)||y<(cup.dark?223:170)||y>423)return;
      grip={id:e.pointerId,x,y};canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
      if(grip?.id!==e.pointerId)return;
      if(!(e.buttons&1))return release();
      if(cup.phase!=='pour')return;
      const {x,y}=point(e);
      cup.aim=clamp(x-grip.x,-112,112);cup.tilt=clamp(.55+(grip.y-y)/150);
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===grip?.id)release()};
    canvas.onkeydown=e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||!['Enter',' ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      if(grip?.id!==undefined)return;
      if(e.key===' '||e.key==='Enter'){
        if(e.repeat||grip)return;
        if(cup.phase==='prepare'||cup.phase==='done')prepare();
        else if(e.key===' '&&['pour','drink'].includes(cup.phase))grip={};
      }else if(cup.phase==='pour'){
        cup.aim=clamp(cup.aim+18*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),-108,108);
        cup.tilt=clamp(cup.tilt+.15*((e.key==='ArrowUp')-(e.key==='ArrowDown')));
      }
    };
    canvas.onkeyup=e=>{if(e.key===' '&&grip?.id===undefined)release()};
    canvas.onblur=release;canvas.oncontextmenu=e=>e.preventDefault();
    green.onclick=coffee.onclick=e=>{
      const dark=e.currentTarget===coffee;
      if(dark===cup.dark)canvas.focus({preventScroll:true});
      else choose(dark);
    };
    action.onclick=prepare;leave.onclick=()=>reader.close();
    function dispose(){
      release();cancelAnimationFrame(frame);session.abort();
      if(root.isConnected)root.parentElement.remove();
    }
    window.addEventListener('blur',release,events);
    document.addEventListener('visibilitychange',release,events);
    reader.addEventListener('close',()=>{if(!reader.open||!root.isConnected)dispose()},events);
    signal?.addEventListener('abort',dispose,events);
    choose(false);last=performance.now();frame=requestAnimationFrame(draw);
  }
  // A fixed oblique view. Cache the carved wood and fired glaze at double
  // resolution; the water, glass, leaves and grounds are composited in depth.
  function teaTray(canvas){
    const {sin,cos,PI,sqrt}=Math,full=PI*2,center=574;
    const table=document.createElement('canvas'),pot=document.createElement('canvas');
    const pivotX=209,pivotY=143;
    let tipX,tipY;
    table.width=canvas.width;table.height=canvas.height;pot.width=900;pot.height=520;
    let ctx,seed;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    const sat=v=>Math.max(0,Math.min(1,v));
    const ease=v=>sat(v)**2*(3-2*sat(v));
    function use(layer){
      ctx=layer.getContext('2d');ctx.setTransform(2,0,0,2,0,0);
      ctx.clearRect(0,0,layer.width/2,layer.height/2);ctx.lineCap=ctx.lineJoin='round';
    }
    function grad(g,colors){
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
    }
    const linear=(x,y,u,v,...colors)=>grad(ctx.createLinearGradient(x,y,u,v),colors);
    const radial=(x,y,r,...colors)=>grad(ctx.createRadialGradient(x,y,0,x,y,r),colors);
    const brass=w=>linear(-w,0,w,0,'#6e381c','#ffe0a1','#fff8c9','#ce8540','#734120','#ffc777','#7d431f');
    function paintPath(path,fill,line,width=1){
      if(fill){ctx.fillStyle=fill;ctx.fill(path)}
      if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke(path)}
    }
    function shape(d,fill,line,width){paintPath(new Path2D(d),fill,line,width)}
    function oval(x,y,w,h,fill,line,width,angle=0){
      const p=new Path2D();p.ellipse(x,y,w,h,angle,0,full);paintPath(p,fill,line,width);
    }
    function shadow(x,y,w,h,opacity=.8){
      ctx.save();ctx.translate(x,y);ctx.scale(w,h);ctx.globalAlpha*=opacity;
      oval(0,0,1,1,radial(0,0,1,'#190e09','#1b0907b5','#26110600'));ctx.restore();
    }
    function leaf(x,y,length,width,angle,base,light){
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(length/24,width/7);
      shape('M-12 1Q-2 -7 12 -1Q1 6 -12 1',linear(0,-4,0,4,light,base,light));
      shape('M-11 1Q0 -1 9 -1',null,light,.65);ctx.restore();
    }
    function blossom(x,y,size,color){
      for(let i=0;i<5;i++){
        const a=i*full/5+.4;
        oval(x+cos(a)*size,y+sin(a)*size,size*.95,size*.79,color,'#763b192b',.55,a);
      }
      oval(x,y,size*.55,size*.55,'#e69c38');
    }
    function saucer(x,y,w){
      ctx.save();ctx.translate(x,y);ctx.scale(w/120,w/120);
      shadow(22,11,157,55);shadow(4,6,125,43);
      oval(0,6,119,40,linear(-119,0,119,0,'#274031','#849d7f','#243c36','#172826'));
      oval(0,0,120,41,linear(0,-41,0,41,'#152922','#658577','#aac4a5','#456c5c'),brass(120),2.5);
      oval(0,0,103,34,'#365a48','#dbcd88',1.2);oval(0,1,95,31,'#294132','#bddebb99');
      ctx.restore();
    }
    function board(dark){
      ctx.fillStyle=linear(0,0,600,500,'#dfaa68','#9d582e','#442115');ctx.fillRect(0,0,800,500);
      // Woven runner under the slatted rosewood tray.
      ctx.fillStyle='#29463e';ctx.fillRect(371,0,299,500);
      for(let x=371;x<672;x+=3){ctx.fillStyle=x%15<3?'#c5ba823f':'#0e231d6b';ctx.fillRect(x,0,1.5,500)}
      shape('M23 58H777L844 490H-44Z','#35160d','#1e100c',20);
      shape('M23 55H777L844 479H-44Z',linear(140,30,460,450,'#9e5a33','#542817','#804125','#381609'),'#d38d51',4);
      shape('M36 69H764L818 465H-18Z','#210e08','#c4814e',1.5);
      for(let i=0;i<14;i++){
        const y=73+27.7*i,left=37-i*4;
        ctx.fillStyle=linear(0,y,0,y+26,'#d58a50','#8e4d2c','#884525','#86472b','#68351e');
        ctx.fillRect(left,y,800-2*left,26);
      }
      for(let i=0;i<3900;i++){
        const x=random()*870-100,y=random()*500,w=random()**2*244+5;
        if((y<55||y>480)&&x>357&&x<657)continue;
        const curve=sin(x/57+y/3)*2;
        shape(`M${x} ${y}q${w*.54} ${curve} ${w} ${curve*.5}`,null,random()<.48?'#31140827':'#ffd4931c',random()*1.3);
      }
      // Afternoon light through the lattice, with soft leaf shadows.
      ctx.fillStyle=linear(0,0,670,-300,'#25141085','#fec96533','#ffd88048','#30141040','#2c160f72','#e7bb7533','#190e0ac4');
      ctx.fillRect(0,0,800,500);
      ctx.fillStyle=linear(0,0,0,500,'#260f07a8','#45201026','#ffeaa40c','#1f100c64');ctx.fillRect(0,0,800,500);
      ctx.save();ctx.filter='blur(10px)';
      for(let i=0;i<36;i++){
        const x=i<17?random()*300:800-random()*130;
        leaf(x,random()*340,65+random()*140,30,random()*2-1,'#161d10a6','#14160f38');
      }
      ctx.restore();
      shape('M-12 181Q20 70 180 -16M-6 129Q51 56 155 86M66 50L50 -2',null,'#39341d',5);
      for(let i=0;i<18;i++){
        const x=random()*174;
        leaf(x,95-x*.5+random()*77-65,40+random()*95,20+random()*17,random()*2-1,'#152d1d',i%2?'#709047':'#4d743f');
      }
      for(const [x,y,s] of [[63,75,15],[105,61,10],[26,124,9],[156,76,6]]){
        shadow(x+3,y+7,s*2.5,s*1.8);blossom(x,y,s,radial(x-5,y-7,s*2.6,'#ffffef','#fff6cc','#ac7045'));
      }
      saucer(683,77,88);
      for(const [x,y] of [[659,69],[701,84]]){
        shadow(x+5,y+4,44,18);
        for(let i=0;i<10;i++){
          const a=i*full/10,u=x+cos(a)*23,v=y+sin(a)*12;
          oval(u,v,9,10,linear(u,v-8,u,v+8,'#efa84d','#8a3916'));
          oval(u,v-8,10,5,'#ebad5c','#fdd484');
        }
        oval(x,y-8,24,12,'#c67129','#ffe09b',2);
        ctx.save();ctx.translate(x,y-8);ctx.scale(1,.53);blossom(0,0,10,'#ffd790');ctx.restore();
      }
      saucer(center,390,128);saucer(246,338,114);
      for(let i=0;i<12;i++){
        const x=348+random()*88,y=370+random()*78;
        if(!dark){leaf(x,y,13+random()*13,4.3,random()*4,'#283517','#a6ad62');continue}
        ctx.save();ctx.translate(x,y);ctx.rotate(i*2.4);shadow(2,3,15,9);
        oval(0,0,10,6.7,radial(-4,-3,12,'#c99662','#6e321c','#29110a'));
        shape('M-9 0C-3 -4 2 4 9 0',null,'#311008',1.9);ctx.restore();
      }
      for(const [x,y] of [[84,334],[394,109],[714,398],[444,86],[734,375]])oval(x,y,9,4,'#ffeac5','#edb480',1,x);
    }

    function kettle(dark){
      ctx.translate(pivotX,pivotY);
      const metal=brass(115),wood=linear(-193,0,-97,0,'#321409','#b7682e','#5b2d16','#35180f');
      const handle='M-78 -55C-193 -146 -237 -2 -101 58';
      shape(handle,null,'#24140d',30);shape(handle,null,wood,25);
      shape('M-97 -68C-188 -125 -221 -9 -124 37',null,'#f5bc738c',3.5);
      for(let i=0;i<20;i++){
        const t=.24+i*.025,b=1-t;
        const x=-78*b**3-579*t*b*b-711*t*t*b-101*t**3,y=-55*b**3-438*t*b*b-6*t*t*b+58*t**3;
        ctx.save();ctx.translate(x,y);ctx.rotate(1.1-t*2.9);
        oval(0,0,16,3.8,linear(-16,0,16,0,'#73431e','#f2cc89','#be7e43','#593416'),'#351b0a',.8);ctx.restore();
      }
      if(dark){
        const neck='M79 44C165 67 137 -149 206 -115';
        shape(neck,null,'#180e0b',20);shape(neck,null,linear(120,-67,186,-26,'#f8c884','#83502c','#251d1b','#b78958'),17);
        shape('M86 39C163 55 134 -153 206 -120',null,'#ffdd99',3);
      }else{
        shape('M76 -11C163 10 151 -101 216 -99L214 -81C174 -70 172 50 86 50Z',
          linear(152,-45,183,-22,'#92bca4','#56917a','#214d45','#122d28','#44694f'),'#15332b',2);
        shape('M108 -5C167 -6 157 -94 213 -96',null,'#effcd2ab',4);
        shape('M146 -24Q159 -8 181 -10',null,metal,2.5);
      }
      tipX=dark?208:217;tipY=dark?-115:-90;
      oval(tipX-2,tipY,6,11,metal,'#ffdc91',1.8,.28);oval(tipX,tipY,3.8,8,'#23160e',null,1,.28);
      oval(0,83,79,22,'#21190f',metal,3);
      const body=new Path2D(dark?'M-78 -78Q-109 -19 -113 55C-115 112 114 112 113 55Q109 -20 78 -78Z':
        'M-72 -73C-146 -40 -137 58 -74 88Q0 114 74 88C137 58 146 -40 72 -73Z');
      const glaze=dark?linear(-115,0,116,0,'#382a22','#666158','#3c3e3b','#292d2c','#181c1c','#0f1214','#42332b'):
        radial(-61,-58,194,'#d2e4b6','#90c6ac','#5e9d8b','#306858','#163f37','#102d28','#376651');
      paintPath(body,glaze,dark?'#31221b':'#163b2f',2);
      ctx.save();ctx.clip(body);
      ctx.fillStyle=linear(0,-67,0,106,'#131d1780','#e5e1a811','#46685800','#07181829','#09181499','#bf73263b');
      ctx.fillRect(-130,-78,260,190);
      for(let i=0;i<2900;i++)oval(random()*246-123,random()*185-80,random()*1.15+.1,random()+.1,i%2?'#efedc326':'#04171245');
      // The reflected window follows the shoulder and fades under the belly.
      ctx.fillStyle=radial(-80,-32,96,'#ffffe883','#f9fbdb00');ctx.fillRect(-130,-78,240,162);
      shape('M-80 -50Q-96 -34 -99 -11L-90 -14Q-88 -30 -73 -52ZM-69 -53Q-81 -34 -85 -15L-60 -21Q-59 -37 -48 -56Z',
        linear(0,-53,0,-12,'#fff9d552','#fffbe1ac','#e2fbff32'));
      shape('M-85 -5L-60 -11L-60 26L-86 33ZM-99 -3L-90 -4L-90 34L-98 32Z','#e6fff21c');
      shape('M-110 45Q0 109 110 45M-110 51Q0 115 110 51',null,metal,1.6);
      shape('M-49 61Q-3 49 34 -12M-4 34Q12 32 45 13M11 18L8 -11M-32 54L-25 25',null,metal,1.7);
      for(const [x,y,a] of [[-27,36,-1.2],[4,28,-.25],[19,7,-1.7],[30,25,-.25],[-9,49,-.15],[44,5,-.7]])
        leaf(x,y,22,6,a,'#aa8041','#f0d589');
      for(const [x,y,s] of [[7,-8,6],[38,-13,8],[-22,21,5],[50,11,5]])blossom(x,y,s,'#efda9c');
      ctx.restore();
      shadow(9,-57,100,39,.67);
      oval(0,-74,81,25,'#122921',metal,5);
      oval(0,-79,80,25,dark?metal:linear(0,-100,0,-55,'#356152','#92bca4','#214537'),metal,2);
      oval(0,-85,65,20,dark?'#33322c':'#478371',metal,2);
      oval(0,-90,61,18,radial(-28,-104,86,dark?'#a79f89':'#c0dcc1',dark?'#3b3936':'#568f79','#182621'));
      shadow(9,-89,39,13);oval(0,-96,20,7,metal);
      shape('M-10 -96L-20 -117H20L10 -96Q0 -91 -10 -96',wood,metal,2);
      oval(0,-116,22,12,radial(-8,-121,26,'#da975a','#8a4723','#371708'),metal,1.5);
      oval(-3,-119,14,6,null,'#ffcc7c59',1.4);oval(36,-83,3.5,2.2,'#0b1915','#dfbe7c');
    }

    // Invert the rendering transform so a press belongs to the actual kettle,
    // including its handle as it settles back down, rather than the empty tray.
    function onKettle({px,py,angle},x,y){
      const u=(x-px)*cos(angle)+(y-py)*sin(angle)+pivotX;
      const v=(y-py)*cos(angle)-(x-px)*sin(angle)+pivotY;
      if(u<0||u>=450||v<0||v>=260)return false;
      return pot.getContext('2d').getImageData(u*2,v*2,1,1).data[3]>80;
    }
    const surface=c=>371-(c.dark?80:126)*(c.liquid/(c.dark?240:150))*(1-c.drunk);
    const bed=c=>188-10*sat((c.total-c.liquid)/25)-8*sin(PI*sat(c.wet/4));
    const opening={y:164,rx:106,ry:36};
    function stream(c,holding){
      const rise=ease(c.lift*1.28),turn=ease((c.lift-.34)/.66);
      const px=246+(62+c.aim)*rise,py=247-87*rise,angle=(.12+.27*c.tilt)*turn;
      const x0=px+tipX*cos(angle)-tipY*sin(angle),y0=py+tipX*sin(angle)+tipY*cos(angle);
      // x = v*t, y = g*t²/2. Intersect the mouth first, then the liquid or tray.
      const velocity=2.15+c.tilt*1.45,at=y=>x0+velocity*sqrt(Math.max(0,y-y0));
      const rim=c.dark?bed(c):217,offset=at(rim)-center;
      const miss=Math.abs(offset)>(c.dark?86:80);
      const flow=holding&&turn>.9&&c.tilt>0?(6+34*c.tilt)*turn:0;
      if(miss){
        // Deflect a glancing pour at the outside of the glass or dripper.
        // Leave room for the splash above the saucer and beyond the mug handle.
        const side=Math.sign(offset),lipY=c.dark?165:217,lipX=center+side*(c.dark?114:90);
        const y=344,x=side<0?440:c.dark?751:710;
        const touchesLip=side*(at(lipY)-lipX)<5;
        const lip=touchesLip?{x:lipX,y:lipY}:null;
        return {px,py,angle,x0,y0,x,y,flow,miss,lip};
      }
      let y=c.dark?rim-(c.tilt-.55)*18:surface(c),x=Math.min(center+72,at(y));
      if(c.dark){
        // The near lip hides the edges of the bed. Leave room for the splash
        // inside the same projected opening that clips the grounds.
        x=Math.max(center-72,x);
        const front=opening.y+opening.ry*sqrt(1-((x-center)/opening.rx)**2);
        y=Math.min(y,front-8);
      }
      return {px,py,angle,x0,y0,x,y,flow,miss};
    }
    function ripple(x,y,time,radius){
      for(let i=0;i<3;i++){
        const t=(time*1.6+i/3)%1;
        ctx.save();ctx.globalAlpha*=1-t;
        oval(x,y,t*radius,t*radius*.32,null,'#fffad9bc',1.6);ctx.restore();
      }
    }
    function waterArc(x0,y0,x,y,width,time){
      const arc=`M${x0} ${y0}Q${(x0+x)/2} ${y0} ${x} ${y}`;
      shape(arc,null,'#532b1966',width+2.5);
      shape(arc,null,linear(x0,y0,x,y,'#fff2cc','#afdfddbc','#defbfcb5','#a5d9cfaa','#fff4d3bc'),width);
      ctx.save();ctx.translate(-width*.29,0);shape(arc,null,'#fffef2ca',1.5);ctx.restore();
      for(let i=0;i<12;i++){
        const t=(time*2.9+i*.618)%1,dx=sin(i*8)*t*23;
        oval(x0+(x-x0)*t,y0+(y-y0)*t*t,.7,1+t*4,'#fffff9d9');
        oval(x+dx,y-46*t*(1-t)+sin(i*6)*5,1.9-t,2.6-t,'#fffdebba');
      }
    }
    function pour(c){
      const {x0,y0,x,y,flow,miss,lip}=c.jet;
      if(!flow)return;
      const width=sqrt(flow)*1.27;
      if(miss)oval(x,y,28,10,'#522811b8','#ffdfa966',1);
      if(lip){
        waterArc(x0,y0,lip.x,lip.y,width,c.time);
        waterArc(lip.x,lip.y,x,y,width*.75,c.time);
      }else waterArc(x0,y0,x,y,width,c.time);
      ripple(x,y,c.time,miss?26:Math.min(30,Math.max(6,82-Math.abs(x-center))));
    }
    function steam(x,y,time,size){
      ctx.save();ctx.translate(x,y);ctx.scale(size,size);
      for(let i=0;i<7;i++){
        const t=(time*.3+i/7)%1,u=sin(time+i*4)*18+sin(i*9)*34-t*24,v=-t*128;
        ctx.globalAlpha=.17*sin(t*PI);
        ctx.save();ctx.translate(u,v);ctx.rotate(.35*sin(i+time));ctx.scale(.42,1);
        oval(0,0,58,58,radial(0,0,58,'#fffef5','#fff8e400'));ctx.restore();
      }
      for(let i=0;i<3;i++){
        const a=sin(time*1.6+i)*18,b=cos(time+i)*23;
        ctx.translate(i?26:-27,0);ctx.globalAlpha=.09;
        shape(`M0 0C${a} -41 ${-b-43} -42 ${b} -131C${-b-20} -37 ${a+15} -50 0 0`,
          linear(0,0,0,-131,'#fff6df00','#fffef1','#fff5ec00'));
      }
      ctx.restore();
    }
    function scoop(c,added){
      const {dark,phase,age}=c;
      const up=phase==='add'?ease(age/.43)*(1-ease((age-.78)/.32)):0;
      const angle=-.12+up*.54;
      const x=265+237*up,y=405-up*(dark?303:279);
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      shadow(-60,9,176,34,.85-up*.66);
      const bamboo=linear(0,-26,0,28,'#6f3918','#c78239','#ffde8b','#d99e54','#724123');
      shape('M-195 -9Q-217 0 -195 11L-77 12Q-2 42 69 18Q85 7 82 -9Q34 -30 -74 -13Z',bamboo,'#552a13',2);
      shape('M-199 -6Q-218 1 -193 7L-77 5Q4 34 79 8L82 -9Q31 -39 -78 -10Z',
        linear(0,-21,0,22,'#ffd68b','#945125','#d59956','#ffdc86'),'#ffe8a9',1.5);
      shape('M-179 -4L-80 -6M-185 3L-94 1M-172 -1L-95 -4',null,'#74371690',1.2);
      for(let i=0;i<6;i++)shape(`M${-98+i*4} -10l-1 19`,null,'#623614',2.6);
      for(let i=0;i<(dark?240:42)*(1-added);i++){
        const a=i*2.4,r=sqrt((i*137%293)/293),u=9+r*cos(a)*65+up*18,v=r*sin(a)*16-5;
        if(dark)oval(u,v,5,3.5,i%3?'#30160e':'#693418');
        else leaf(u,v,21+i%15,4,sin(i*8)*.62,'#203519','#a4a947');
      }
      ctx.restore();
      if(phase!=='add')return;
      for(let i=0;i<(dark?86:22);i++){
        const t=(age-.39-i*.003*(dark?1:4))/.35;
        if(t<0||t>1)continue;
        const u=center+sin(i*5)*t*51,start=dark?134:158,v=start+((dark?187:370)-start)*t*t;
        if(dark)oval(u,v,2.8,2.4,i%3?'#30160e':'#693418');
        else leaf(u,v,26,5,i+t*6,'#29381d','#c5cc62');
      }
    }

    function teaLeaves(c,added){
      const open=ease(c.wet/4)*.55+.45*ease((c.liquid-40)/110);
      const depth=371-surface(c);
      ctx.save();
      for(let i=0;i<26*added;i++){
        const a=i*2.4+c.current*.5,drift=sin(c.current*1.4+i*5),spread=(i*19%26)/26;
        const x=sin(a)*(34+i%7*4)+drift*open*9;
        const sink=Math.exp(-(((x-c.impact)/23)**2));
        const y=369+cos(a)*11-depth*spread*(.83+.11*drift-.23*sink);
        const angle=cos(i*7)*.75+open*(1.15+drift*.79);
        ctx.globalAlpha=1-open*(.3+.23*cos(a));
        leaf(x,y,18+12*open+i%8,3.6+6*open,angle,i%2?'#294019':'#545f10',i%3?'#b9c441':'#e1d574');
        if(open>.3)leaf(x+4,y,17*open,6*open,angle-.6,'#4b6318','#c8d35e');
      }
      ctx.restore();
    }
    function glass(c,added){
      const {dark,time}=c,top=dark?272:217,y=surface(c),lift=ease(c.sip);
      const outline=new Path2D(`M-89 ${top}Q-88 381 -76 388C-45 413 45 413 76 388Q88 381 89 ${top}Z`);
      ctx.save();ctx.translate(center,0);
      shadow(12,388,104,32,.86-lift*.7);
      ctx.translate(-42*lift,300-85*lift);ctx.scale(1+.22*lift,1+.22*lift);ctx.rotate(-.13*lift);ctx.translate(0,-300);
      if(dark){
        const handle='M82 296C153 260 149 361 80 366';
        shape(handle,null,'#391b0d',21);shape(handle,null,linear(92,285,140,361,'#ffe3a1','#ae6e34','#623015','#ce9858'),14);
        shape('M87 292Q127 275 134 307',null,'#fff4ceac',2.5);
      }
      paintPath(outline,linear(-90,0,90,0,'#d3efe380','#eedcbb46','#acdcc751','#ebd89f49','#40281f9a','#fff8cf94'),'#fcf7d885',3);
      oval(0,top,89,29,linear(0,top-30,0,top+30,'#25312f91','#fbefc55e'),'#fff7d7dc',3);
      oval(0,top,85,26,null,'#492b1e8a',1.3);
      oval(0,378,76,23,'#58603866','#fffbd992',3);
      ctx.save();ctx.clip(outline);
      if(c.liquid>0&&c.drunk<1){
        const side=dark?['#914018','#4b1508','#2a0e05','#160903','#351106','#924416']:
          ['#777d18','#d6cd43','#fbf18b','#ddbd31','#967613','#eeca28'];
        ctx.globalAlpha=dark?.98:.48+.38*ease(c.wet/6);
        shape(`M-81 ${y}L-75 372C-75 401 75 401 75 372L81 ${y}Z`,linear(-81,0,81,0,...side));
        ctx.save();ctx.translate(0,y);ctx.rotate(.13*lift);ctx.translate(0,-y);
        oval(0,y,81,23,linear(0,y-23,0,y+23,...(dark?['#672910','#1d0904','#471705']:['#9b8624','#e8dc62','#fff68c'])),dark?'#d49455':'#fffbd1',1.8);
        ctx.globalAlpha=1;
        shape(`M-67 ${y-8}q12 -12 64 -11l-31 6Z`,'#fffae7a0');
        for(let i=0;i<(dark?60:24);i++){
          const a=i*5.7+sin(time*.7)*.16,r=.8+i%5*.48;
          oval(76*cos(a),y+20*sin(a),r,r*.65,dark?'#cf8041':'#f0ef93','#fffcea9c',.7);
        }
        ctx.restore();ctx.globalAlpha=1;
      }
      if(!dark)teaLeaves(c,added);
      if(dark&&c.drip>.05){
        const t=(time*3)%1;
        if(c.drip>10)shape(`M0 277Q2 301 0 ${y}`,null,'#512109',3.8);
        oval(0,277+(y-277)*t*t,3.2,5.3,'#56210c','#f4b76c',1);
        ripple(0,y,time,26);
      }
      // Refracted light and the room's window along the front of the glass.
      ctx.fillStyle=linear(-89,0,89,0,'#e0ede1a8','#fffbe128','#ffffe907','#fbf4fd14','#241e2324','#fff7d41a','#ffdf9166');
      ctx.fillRect(-90,top,180,190);ctx.restore();
      shape(`M-89 ${top}C-89 ${top+38} 89 ${top+38} 89 ${top}`,null,'#fffcecd9',3);
      shape(`M-81 ${top+15}L-71 371M-63 ${top+27}L-59 351M82 ${top+16}L72 376`,null,'#fff9d9a9',2.5);
      shape(`M-73 ${top+20}L-65 371L-46 370L-51 ${top+27}Z`,linear(0,top,0,396,'#fff5c79c','#fffff62b','#fffffb0b'));
      shape(`M60 ${top+29}L55 350`,null,'#fff5b940',7);
      shape('M-71 387Q-14 412 62 391M-65 383Q-52 390 -28 391',null,'#f8f8d7c4',2.8);
      if(!dark||c.phase==='drink')steam(0,top,time,c.liquid?.95:.5);
      ctx.restore();
    }

    function filter(c,added){
      const {time,phase,wet}=c;
      const remove=phase==='rest'&&c.step===2?ease((c.age-2.85)/.65):0;
      ctx.save();ctx.translate(center,0-320*remove);
      shadow(4,268,103,29,.65);
      const porcelain=linear(-112,0,112,0,'#9a7251','#fff4d9','#f8e5c3','#eacaa0','#b09478','#71503d','#d1b089');
      oval(0,271,97,28,'#806149','#674731',2);oval(0,266,98,28,porcelain,brass(98),3);
      shadow(0,263,74,20,.85);
      shape('M-111 168L-42 265Q0 286 42 265L111 168Z',porcelain,'#996449',2);
      for(let i=-11;i<=11;i++){
        const a=i*.13,x=sin(a)*107,y=167+cos(a)*35;
        shape(`M${x} ${y}Q${x*.8+5} 245 ${x*.37} ${263+cos(a)*11}`,null,'#562e1b56',3.8);
        shape(`M${x-2} ${y}Q${x*.8+2} 245 ${x*.37-2} ${263+cos(a)*11}`,null,'#fffde8a1',3.1);
      }
      oval(0,165,113,39,'#d5b99b','#fff6dd',6);
      oval(0,165,106,35,linear(0,125,0,202,'#f7e7c7','#977a5d','#ede2c5'),'#ac8360',1.5);
      for(let i=0;i<35;i++){
        const a=i*full/35,x=cos(a)*106,y=162+sin(a)*36;
        shape(`M${x} ${y}L${x*.7} 193`,null,'#fff9dd54',3.5);
      }
      ctx.save();ctx.beginPath();ctx.ellipse(0,opening.y,opening.rx,opening.ry,0,0,full);ctx.clip();
      if(added>0){
        const y=bed(c),bloom=sat(wet*.95),color=wet?'#99512a':'#4a2616';
        ctx.translate(0,y);ctx.scale(sqrt(added),sqrt(added));
        oval(0,0,91,27,radial(-12,-3,88,color,'#532510','#29120b'),'#ac7449',1.5);
        seed=925;
        for(let i=0;i<420;i++){
          const a=random()*full,r=sqrt(random()),x=88*cos(a)*r,v=26*sin(a)*r;
          oval(x,v,.8+random()*2,1.3,i%2?'#210c0887':'#d38b5059');
        }
        if(wet){
          const hit=c.impact;
          oval(hit*.33,-1,66*bloom,18*bloom,radial(hit*.33,-1,63,'#ffcf7ba1','#cb803ea3','#d3894b59'));
          for(let i=0;i<95;i++){
            const a=i*2.4,x=hit*.33+cos(a)*i*.72*bloom,v=sin(a)*i*.19*bloom;
            const r=(1+sin(time*2+i)*.6)*(1+i%5)*bloom*(1-.48*ease((wet-2)/2));
            oval(x,v,r,r*.72,'#7e411ec2','#f2b96dac',.85);oval(x-.32*r,v-.4*r,r*.47,r*.22,'#f9e2a2a8');
          }
        }
      }
      ctx.restore();
      shape('M-109 166C-109 214 109 214 109 166',null,'#fff5de',5);
      steam(0,160,time,wet?.92:.48);ctx.restore();
    }

    function draw(c){
      const added=c.phase==='prepare'?0:c.phase==='add'?ease((c.age-.631)/.36):1;
      const {px,py,angle,x0,y0}=c.jet;
      ctx.drawImage(table,0,0,800,500);
      shadow(px+36,337,176,57,.9-c.lift*.56);
      shadow(px,333,107,34,.95-c.lift*.89);
      if(!c.sip)glass(c,added);
      if(c.dark&&c.phase!=='drink'&&c.phase!=='done')filter(c,added);
      ctx.save();ctx.translate(px,py);ctx.rotate(angle);ctx.drawImage(pot,-pivotX,-pivotY,450,260);ctx.restore();
      if(!c.jet.flow)steam(x0,y0,c.time,.43);
      pour(c);scoop(c,added);
      if(c.sip)glass(c,added);
    }
    function reset(dark){
      seed=589;use(table);board(dark);use(pot);kettle(dark);use(canvas);
    }
    return {reset,stream,draw,onKettle};
  }
  return {paint,tea,album};
}
