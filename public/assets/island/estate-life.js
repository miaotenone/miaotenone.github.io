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
    link.href=url;link.download='画舫小品.'+(url.startsWith('data:image/webp')?'webp':'png');link.click();
  }
  function paint(){
    const root=open('life-art','画舫','泊舟作画');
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
    root.innerHTML=`<div class="life-sheet"><p>画册尚空。去画舫落几笔，钤印后收在这里。</p></div>
      <div class="life-actions"><button>合上画册</button><button hidden>导出</button><button class="main">去画舫作画</button></div>`;
    const [close,save,work]=root.querySelectorAll('button');
    close.onclick=()=>reader.close();work.onclick=paint;
    if(!/^data:image\/(webp|png);base64,/.test(image))return;
    const img=new Image();img.alt='画舫最近一次钤印的作品';
    img.onload=()=>{root.querySelector('.life-sheet').replaceChildren(img);save.hidden=false};
    img.onerror=()=>{root.querySelector('p').textContent='这幅画暂时无法打开。'};
    img.src=image;save.onclick=()=>download(image);
  }

  function tea(){
    const root=open('life-tea','茶席','择一杯，歇片刻');
    const recipes=[
      [['温杯','用热水烫过玻璃杯，倒掉温杯水。'],['投茶','取龙井 3 克，趁杯壁尚温，轻摇闻香。'],['润茶','沿杯壁注入 80°C 的水 40 毫升，稍候片刻。'],['续水','缓缓加水至 150 毫升，静置约两分钟。'],['品茶','芽叶舒展，茶汤清亮。待温热时小口喝下。'],['茶尽','杯底还留着一点嫩栗香。']],
      [['温壶','用热水润湿滤纸、温热分享壶，再倒掉废水。'],['落粉','中细研磨咖啡豆 15 克，倒入滤杯，轻拍铺平。'],['闷蒸','用 92°C 的水均匀打湿粉层，注入 30 克，闷蒸 30 秒。'],['绕圈注水','从中心向外缓缓绕圈，注至 150 克，避开滤纸。'],['完成萃取','续注至 240 克，滴滤结束后移走滤杯，摇匀入杯。'],['品咖啡','稍放凉些，啜一口，尝尝回甘。'],['杯空','烘烤过的坚果香还在。']]
    ];
    root.innerHTML=`<div class="life-choice"><button>龙井绿茶</button><button>手冲咖啡</button></div>
      <svg aria-hidden="true" viewBox="0 0 320 140" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="218" cy="47" r="36" fill="#d59064" opacity=".25" stroke="none"/>
        <path d="M12 105 Q48 88 70 91 T169 75 T308 92 M30 116h42m183-8h38m-43 7h20" opacity=".25"/>
        <ellipse cx="160" cy="122" rx="80" ry="8" fill="currentColor" opacity=".15" stroke="none"/>
        <path class="handle" d="M208 70c49-14 29 43-12 37" stroke-width="5"/>
        <path d="M104 61Q109 109 140 117v5h40v-5Q211 109 216 61" fill="#e4e5ce"/>
        <ellipse cx="160" cy="61" rx="56" ry="12" fill="#fffbed"/>
        <ellipse class="liquid" cx="160" cy="63" rx="48" ry="8" stroke="none"/>
        <path class="steam" d="M144 43c-14-13 12-17 0-31m18 29c-10-12 12-18 2-34m15 36c-8-10 12-14 3-24" opacity=".55"/>
      </svg><div aria-live="polite" aria-atomic="true"><strong></strong><p></p></div>
      <label hidden>注水量 <input type="range" step="5"><output></output></label>
      <div class="life-actions"><button>离席</button><button class="main"></button></div>`;
    const [green,coffee,leave,next]=root.querySelectorAll('button');
    const pour=root.querySelector('input'),amount=root.querySelector('output');
    const levels=[[0,0,40,150],[0,0,30,150,240]];
    function measure(){
      const unit=choice?'克':'毫升';
      amount.value=`${pour.value} / ${pour.max} ${unit}`;
      pour.setAttribute('aria-valuetext',amount.value);
      root.querySelector('.liquid').style.opacity=pour.valueAsNumber/levels[choice].at(-1);
      next.disabled=pour.valueAsNumber<Number(pour.max);
    }
    pour.oninput=measure;
    let choice,step;
    function render(){
      const recipe=recipes[choice],done=step===recipe.length-1;
      const [action,description]=recipe[step];
      root.querySelector('.handle').style.display=choice?'':'none';
      root.querySelector('.steam').style.display=step&&!done?'':'none';
      const liquid=root.querySelector('.liquid');
      liquid.setAttribute('fill',choice?'#75432d':'#a6a448');
      const target=levels[choice][step];
      pour.parentElement.hidden=!target;
      next.disabled=false;
      if(target){
        pour.min=levels[choice][step-1];pour.max=target;pour.value=pour.min;measure();
      }else liquid.style.opacity=done||step<2?0:1;
      root.querySelector('strong').textContent=done?action:`${step+1} / ${recipe.length-1}　${action}`;
      root.querySelector('p').textContent=description;
      next.textContent=done?'再来一杯':target?'完成注水':action;
    }
    function choose(i){
      choice=i;step=0;green.setAttribute('aria-pressed',!i);coffee.setAttribute('aria-pressed',!!i);render();
    }
    green.onclick=()=>choose(0);coffee.onclick=()=>choose(1);
    next.onclick=()=>{
      step=(step+1)%recipes[choice].length;render();
      if(next.disabled)pour.focus();
    };
    leave.onclick=()=>reader.close();choose(0);
  }
  return {paint,tea,album};
}
