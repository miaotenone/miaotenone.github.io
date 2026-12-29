// The shelf and site search share a single reading position per essay.
window.readSelectedWorks=function(volume,title,effect){
  const dialog=document.createElement('dialog');dialog.id='riverside-reader';
  dialog.setAttribute('aria-label','毛泽东选集');
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);dialog.showModal();
  const books=window.riversideWorks,all=books.flat(),key='dirj:works:1';
  const name=i=>'第'+'一二三四'[i]+'卷';
  const clean=s=>s.replace(/\[\d+\]|\*/g,'');
  let saved={},current,query='',startX,startY;
  try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
  const store=()=>{try{localStorage.setItem(key,JSON.stringify(saved))}catch{}};
  dialog.innerHTML=`<style>
    #riverside-reader{--ink:#30382f;--red:#913621;--mute:#74634e;--rule:#dbc8a7;--pad:clamp(14px,5vw,58px);color:var(--ink);background:#fcf5e4;width:min(850px,96vw);height:min(900px,93dvh);max-height:100dvh;max-width:100vw;border:none;border-radius:8px;margin:auto;padding:0;box-shadow:0 20px 90px #140d09aa;font:16px/1.5 'Microsoft YaHei',sans-serif;user-select:text;letter-spacing:normal;text-align:left;overscroll-behavior:contain}
    #riverside-reader[open]{display:flex;flex-direction:column}
    #riverside-reader::before{display:none}#riverside-reader::backdrop{background:#151714ab;backdrop-filter:blur(5px)}
    #riverside-reader :is(header,nav,footer){display:flex;align-items:center;gap:6px;padding:8px var(--pad);flex:none}
    #riverside-reader :is(header,footer){background:#f3e7cd;border-block:1px solid var(--rule);font-size:14px}
    #riverside-reader :is(h2,strong,article,.entry){font-family:'Songti SC',SimSun,serif}
    #riverside-reader strong{font-size:19px;letter-spacing:.09em;color:var(--red)}
    #riverside-reader button{display:inline-flex;align-items:center;justify-content:center;background:none;border:none;cursor:pointer;font:inherit;color:inherit;padding:6px 10px;min-height:40px;border-radius:4px;touch-action:manipulation}
    #riverside-reader button:disabled{opacity:.35;cursor:default}
    #riverside-reader button:is(:hover,:focus-visible):enabled{background:#e9d9b9;color:#792716}
    #riverside-reader button[aria-pressed=true]{background:var(--red);color:#fff8dc}
    #riverside-reader :is(article,.list){flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y pinch-zoom;scrollbar-width:thin;scrollbar-color:#bc9e6a transparent;padding:0 var(--pad) 1em}
    #riverside-reader nav button{flex:1;font-size:15px;padding-inline:2px}
    #riverside-reader input{display:block;width:100%;min-width:0;box-sizing:border-box;border:1px solid #baa480;background:#fffbef;color:var(--ink);padding:10px 12px;border-radius:4px;font:16px sans-serif}
    #riverside-reader .entry{display:flex;gap:12px;width:100%;text-align:left;justify-content:flex-start;font-size:19px;border-bottom:1px solid var(--rule);padding:14px 2px}
    #riverside-reader small{display:block;color:var(--mute);font:13px/1.6 sans-serif}
    #riverside-reader .entry small:first-child{color:var(--red);min-width:26px}
    #riverside-reader article{line-height:1.9;text-align:justify;overflow-wrap:anywhere}
    #riverside-reader h2{font-size:1.36em;line-height:1.45;color:var(--red);margin:1em 0 .5em;text-align:center}
    #riverside-reader article small{text-align:center;margin:12px 0 24px}
    #riverside-reader p{font:inherit;color:inherit;line-height:inherit;text-indent:2em;margin:.45em 0}
    #riverside-reader p.note{color:var(--mute);font-size:.88em;text-indent:0}
    #riverside-reader.dark{--ink:#e1d9c2;--red:#ffb490;--mute:#bba98c;--rule:#444d46;background:#192320;color:var(--ink)}
    #riverside-reader.dark :is(header,footer,input){background:#222f2a}
    #riverside-reader.dark button[aria-pressed=true]{color:#20241f}
    #riverside-reader header button{padding-inline:7px;flex-shrink:0}
    #riverside-reader a{color:var(--red)}#riverside-reader mark{background:#ffdd8a;color:#48270e}
    #riverside-reader progress{width:100%;height:4px;accent-color:var(--red);border:none}
    #riverside-reader .space{flex:1;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #riverside-reader .resume{max-width:100%;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--red);padding-left:0}
    @media(max-width:600px),(max-height:520px){#riverside-reader{width:100vw;height:100dvh;border-radius:0;padding-block:env(safe-area-inset-top) env(safe-area-inset-bottom);box-sizing:border-box}#riverside-reader :is(header,footer){padding:4px 8px;gap:0}#riverside-reader footer button{padding-inline:6px}#riverside-reader nav{padding-block:5px}#riverside-reader .entry{font-size:17px}}
  </style><header></header><nav></nav><div class="list"></div><article tabindex="0"></article><progress max="100"></progress><footer></footer>`;
  const $=s=>dialog.querySelector(s),head=$('header'),nav=$('nav'),list=$('.list'),page=$('article'),bar=$('progress'),foot=$('footer');
  function add(parent,tag,text,cls=''){
    const el=document.createElement(tag);el.className=cls;el.textContent=text;parent.append(el);return el;
  }
  function button(parent,text,click,hint){
    const el=add(parent,'button',text);el.onclick=click;
    if(hint){el.title=hint;el.setAttribute('aria-label',hint)}return el;
  }
  function reset(reading){
    for(const el of [head,nav,list,page,foot])el.replaceChildren();
    nav.style.display=list.style.display=reading?'none':'';
    page.style.display=bar.style.display=reading?'':'none';
  }
  dialog.classList.toggle('dark',!!saved.dark);
  saved.marks??={};
  const close=()=>{
    const mode=button(head,saved.dark?'☀':'☾',()=>{
      saved.dark=dialog.classList.toggle('dark');store();mode.textContent=saved.dark?'☀':'☾';
      mode.title=saved.dark?'日读':'夜读';mode.setAttribute('aria-label',mode.title);
    },saved.dark?'日读':'夜读');
    button(head,'✕',()=>dialog.close(),'关闭');
  };
  let listTop=0;
  function catalog(){
    current=null;reset(false);
    add(head,'strong','毛泽东选集');add(head,'small',`四卷 · ${all.length} 篇`,'space');close();
    books.forEach((v,i)=>{
      const tab=button(nav,name(i),()=>{volume=i;query='';listTop=0;catalog()});
      tab.setAttribute('aria-pressed',i===volume);
    });
    const search=add(list,'input','');search.type='search';search.placeholder='搜四卷篇名或正文';search.value=query;
    search.setAttribute('aria-label',search.placeholder);
    const results=add(list,'div','');
    function render(){
      results.replaceChildren();
      if(!query&&all[saved.last]){
        const last=all[saved.last];
        button(results,'续读 · '+clean(last.title),()=>read(last)).className='resume';
      }
      if(!query)for(const [i,ratio] of Object.entries(saved.marks)){
        if(all[i])button(results,`书签 · ${Math.round(ratio*100)}% · ${clean(all[i].title)}`,()=>{saved[i]=ratio;read(all[i])}).className='resume';
      }
      const items=query?all.filter(a=>clean(a.title).includes(query)||a.body.includes(query)):books[volume];
      foot.replaceChildren();add(foot,'small',query?`找到 ${items.length} 篇`:`${name(volume)} · ${items.length} 篇`);
      add(foot,'span','','space');add(foot,'small','来源 · 中文马克思主义文库');
      if(!items.length)add(results,'p','没有匹配的文章，请换个词试试。');
      items.forEach((a,i)=>{
        const row=button(results,'',()=>read(a,query));row.className='entry';
        add(row,'small',query?name(books.findIndex(v=>v.includes(a))):String(i+1).padStart(2,'0'));
        const title=add(row,'span',''),pos=query?a.body.indexOf(query):-1;
        add(title,'span',clean(a.title));
        add(title,'small',pos<0?a.date:'…'+a.body.slice(Math.max(0,pos-12),pos+query.length+18)+'…');
      });
    }
    search.oninput=()=>{query=search.value.trim();render()};render();list.scrollTop=listTop;head.lastChild.focus();
  }
  function progress(){
    if(!current)return;
    const max=page.scrollHeight-page.clientHeight;
    const ratio=max>0?Math.max(0,Math.min(1,page.scrollTop/max)):1;
    bar.value=Math.round(100*ratio);foot.querySelector('span').textContent=bar.value+'%';
    saved.last=all.indexOf(current);saved[saved.last]=ratio;store();
    foot.firstChild.disabled=!saved.last;foot.lastChild.disabled=saved.last===all.length-1;
    foot.children[1].disabled=page.scrollTop<=1;foot.children[3].disabled=page.scrollTop>=max-1;
  }
  function turn(dir){
    const old=page.scrollTop;
    page.scrollTop+=dir*Math.max(60,page.clientHeight-parseFloat(getComputedStyle(page).lineHeight)*1.5);
    if(old!==page.scrollTop){
      effect?.('paper');
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)page.animate([{opacity:.57,transform:`translateX(${dir*12}px)`},{opacity:1,transform:'none'}],{duration:210,easing:'ease-out'});
    }progress();
  }
  function resize(delta){
    const ratio=saved[all.indexOf(current)]||0;
    saved.size=Math.min(32,Math.max(16,(Number(saved.size)||20)+delta));
    page.style.fontSize=saved.size+'px';page.scrollTop=ratio*(page.scrollHeight-page.clientHeight);progress();
  }
  function read(a,needle=''){
    if(!current)listTop=list.scrollTop;
    current=a;volume=books.findIndex(v=>v.includes(a));reset(true);
    button(head,'‹ 目录',catalog);add(head,'small',`${name(volume)} · ${books[volume].indexOf(a)+1}/${books[volume].length}`,'space');
    const key=all.indexOf(a);
    const mark=button(head,'',()=>{
      progress();if(key in saved.marks)delete saved.marks[key];else saved.marks[key]=saved[key];store();syncMark();
    });
    function syncMark(){const on=key in saved.marks;mark.textContent=on?'★':'☆';mark.title=on?'取书签':'夹书签';mark.setAttribute('aria-label',mark.title)}
    syncMark();button(head,'字−',()=>resize(-2),'缩小字号');button(head,'字+',()=>resize(2),'放大字号');close();
    add(page,'h2',a.title);add(page,'small',a.date);
    let first;
    for(const line of a.body.split('\n')){
      const p=add(page,'p','',/^(\*|\[\d+\] |注释)/.test(line)?'note':'');
      if(!needle||!line.includes(needle)){p.textContent=line;continue}
      line.split(needle).forEach((s,i)=>{if(i){const hit=add(p,'mark',needle);first??=hit}p.append(s)});
    }
    const source=add(page,'small','来源：'),link=add(source,'a','中文马克思主义文库 · 原文');
    link.href=a.url;link.target='_blank';link.rel='noopener noreferrer';
    const idx=all.indexOf(a);
    button(foot,'上篇',()=>read(all[idx-1]));button(foot,'上一页',()=>turn(-1));
    add(foot,'span','','space');button(foot,'下一页',()=>turn(1));button(foot,'下篇',()=>read(all[idx+1]));
    resize(0);page.focus({preventScroll:true});
    if(first){first.scrollIntoView({block:'center'});progress()}
  }
  page.onscroll=progress;
  page.ontouchstart=e=>{startX=e.touches[0].clientX;startY=e.touches[0].clientY};
  page.ontouchend=e=>{
    const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;
    if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*2)turn(dx<0?1:-1);
  };
  dialog.onkeydown=e=>{
    e.stopPropagation();if(!current)return;
    const dir={ArrowRight:1,PageDown:1,ArrowLeft:-1,PageUp:-1}[e.key];
    if(dir){e.preventDefault();turn(dir)}
  };
  const observer=new ResizeObserver(()=>{if(current&&dialog.open)resize(0)});
  observer.observe(page);dialog.addEventListener('close',()=>observer.disconnect(),{once:true});
  const selected=books[volume].find(a=>a.title===title);
  if(selected)read(selected);else catalog();
};
