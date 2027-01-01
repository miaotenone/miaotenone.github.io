async function startIsland({base,asset,icons,icon,recordDeck,islandData,signal,mountCamera}){
  const $=s=>document.querySelector(s),body=document.body,paper=$('#paper'),reader=$('dialog'),clock=$('#clock');
  const times=$('#times'),dial=$('.dial span'),bubble=$('#letter'),stick=$('#joy');
  document.querySelectorAll('[data-i]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.i)));
  const {entries,coverUrl}=islandData;
  const periods=['北京时间','清晨','正午','黄昏','深夜'],symbols=['clock','sunrise','sun','sunset','moon'],hh=['','06:26','12:15','17:50','23:00'];
  const views=['庭院','跟随','俯瞰'],eyes=['camera','car','layers'];
  const params=new URL(location.href),variant=['A','B','C'].indexOf(params.searchParams.get('variant'));
  let cameraKey;
  const walkingPreview=params.searchParams.has('walk');
  const sunrise=walkingPreview&&params.searchParams.get('time')==='dawn';
  let driver,near=null,view=0,ready=false,hiding=false,fallback=false,indoors=false,period=0,hour=0,timer;
  let destination,radar,friend,context;
  const door=$('#door'),pins=$('#pins'),place=$('#location'),toast=$('#toast'),shortTrip=$('#tour'),floor=$('#floor');
  const locationText=place.firstChild;
  const labels=islandLabels;
  const homeRooms={hearth:'主书房',loft:'卧室'};
  const rooms={...homeRooms,former:'故居',cafe:'茶室',work:'画室',camp:'观星',library:'书房',sunset:'落日露台'};
  const aliases={north:'tour',village:'home',archive:'library',shelf:'library',pier:'sunset',
    granary:'terraces',rice:'terraces',wheel:'terraces',light:'pagoda',sunrise:'orange',bridge:'beach'};
  function destinationId(id){return Object.hasOwn(aliases,id)?aliases[id]:id}
  const stopAt=destinationId(params.searchParams.get('room')||params.searchParams.get('stop'));
  if(walkingPreview&&((Object.hasOwn(labels,stopAt)&&stopAt!=='ocean')||Object.hasOwn(rooms,stopAt)||stopAt==='tour'))destination=stopAt;
  let upstairs=false,area='',canGoHome=false,selected;
  const setHour=i=>driver?driver.day(i):newHour(i,new Date());
  const activities=islandDays({paper,reader,show,read,icon,visit,openBooks,islandData,signal});
  const breeze=seaBreeze($('#drift'),(x,y)=>{
    if(reader.open||hiding||indoors||body.classList.contains('crossing')||friend?.visible())return;
    if(!ready)return;
    return {hour,place:driver?.surface(x,y)||(indoors?'hearth':'home')};
  },signal);
  function search(){
    const {ocean,...destinations}=labels;
    const manor=fallback?homeRooms:Object.fromEntries(Object.entries(islandEstate.stops).map(([id,p])=>[id,p.label]));
    activities.search(entries,{...(fallback?{home:labels.home}:destinations),...manor});
  }
  $('#search').onclick=search;
  function notify(text){
    clearTimeout(timer);toast.hidden=false;toast.textContent=text;timer=setTimeout(()=>toast.hidden=true,2850);
  }
  const modules=new Map();
  async function openBooks(){
    try{
      await Promise.all(['selected-reader','selected-works'].map(load));
      if(!signal.aborted&&!document.getElementById('riverside-reader'))window.readSelectedWorks(0);
    }catch(error){console.error(error);notify('选集载入失败，请重新打开。')}
  }
  function load(name){
    if(!modules.has(name))modules.set(name,new Promise((resolve,reject)=>{
      const tag=document.createElement('script');tag.src=asset+name+'.js';tag.onload=resolve;
      tag.onerror=()=>{modules.delete(name);tag.remove();reject(Error('无法载入 '+name))};document.head.append(tag);
    }));
    return modules.get(name);
  }
  const writing=$('#writing'),line=$('#lineNote'),noteKey='dirj-posthouse:window-note';
  let savedNote='',temporaryNote=false;
  function refreshNote(){
    if(!writing.hidden||temporaryNote)return;
    try{savedNote=line.value=localStorage.getItem(noteKey)||''}catch{}

  }
  // Keep one finished print for both the album and the studio easel.
  const printKey='dirj-posthouse:last-print';
  function seal(paper){
    const lastPrint=paper.toDataURL('image/webp',.91);
    driver.estate.hang(lastPrint);
    try{localStorage.setItem(printKey,lastPrint)}
    catch{notify('这幅画会留在书房，直到关闭页面。');return}
    notify('已收进书房画册，回家翻书就能看到。');
  }
  function putAway(){
    if(writing.hidden)return;
    // Closing an unchanged book must never overwrite a note from another tab.
    if(line.value!==savedNote||temporaryNote){
      try{
        if(line.value.trim())localStorage.setItem(noteKey,line.value);else localStorage.removeItem(noteKey);
        savedNote=line.value;temporaryNote=false;
      }catch{temporaryNote=true;notify('浏览器未允许保存，手记将临时留在书桌上。')}
    }
    writing.hidden=true;line.blur();
  }
  $('#putAway').onclick=putAway;

  function setRoom(id){
    putAway();
    const on=!!id;
    indoors=on;upstairs=id==='loft';area=id;near=null;canGoHome=false;
    body.classList.toggle('inside',on);$('#sea').style.cursor='';
    if(on)body.dataset.room=id;else delete body.dataset.room;
    floor.hidden=!Object.hasOwn(homeRooms,id);
    floor.innerHTML=icon('layers',16)+'去'+(upstairs?homeRooms.hearth:homeRooms.loft);
    mountPins();
    if(id==='hearth')refreshNote();
    locationText.data=on?rooms[id]:labels.home;
    $('#reset').title=on?'回正视角 · R':'回到家门口 · R';$('#reset').setAttribute('aria-label',$('#reset').title);
    if(fallback)newHour(period,new Date());
  }
  function enter(id){
    if(fallback&&(!id||Object.hasOwn(homeRooms,id)))setRoom(id);
  }
  function doorway(){
    if(fallback)return enter(indoors?'':'hearth');
    if(canGoHome)driver.estate.toggle(driver.state);
    else openHere();
  }
  const map=()=>estateMap({paper,reader,show,driver,visit,signal});
  let life;
  function visit(id){
    if(!ready){destination=id;return}
    id=destinationId(id);
    if(fallback){
      if(id==='library')return openBooks();
      if(Object.hasOwn(homeRooms,id))return enter(id);
      if(id==='home')return enter('');
      return notify('当前是静态预览，可以回家或阅读文章。');
    }
    driver.halt();putAway();
    try{
      if(signal.aborted)return;
      driver.travel(id);
      if(id==='beach')notify('向前走进海里，变身虎鲸！');
    }catch(error){if(!signal.aborted){console.warn(error);notify('未能抵达，请重试。')}}
  }
  const houseLabels={books:'翻书',desk:'写手记',window:'推窗',cat:'陪小橘',vinyl:'听唱片',bed:'小憩',scope:'观星',lamp:'床头灯'};
  const symbolsBySpot={books:'book-open',desk:'notebook-pen',window:'cloud-sun',cat:'cat',vinyl:'music-2',bed:'bed',scope:'telescope',lamp:'sun'};
  const glimmers=$('#glimmers');
  function labelPin(b){
    const id=b.dataset.spot;
    const label=houseLabels[id]||id;
    if(b.lastElementChild.textContent===label)return;
    b.lastElementChild.textContent=label;b.setAttribute('aria-label',label);
  }
  function act(id){
    if(!indoors||!id||body.classList.contains('crossing'))return;
    if(id==='desk')refreshNote();else if(id!=='books'||!writing.hidden)putAway();
    selected=id;
    if(area==='hearth'){
      if(id==='desk'){writing.hidden=false;line.focus({preventScroll:true})}
    }
    if(upstairs){
      if(id==='vinyl')radio.toggle();
      if(id==='bed')setHour(hour<6||hour>=19?1:4);
    }
    for(const b of pins.children){b.classList.toggle('touched',b.dataset.spot===id);labelPin(b)}
  }
  function mountPins(){
    pins.replaceChildren();glimmers.replaceChildren();selected=null;
    if(!indoors)return;
    const ids=upstairs?['vinyl','bed']:['desk'];
    for(const [i,key] of ids.entries()){
      const b=document.createElement('button'),mark=document.createElement('i');
      b.dataset.spot=key;b.setAttribute('aria-keyshortcuts',String(i+1));
      b.innerHTML=`<kbd>${i+1}</kbd>${icon(symbolsBySpot[key],16)}<span></span>`;
      labelPin(b);b.onclick=()=>act(key);
      b.onpointerenter=b.onfocus=()=>mark.classList.add('pointed');
      b.onpointerleave=b.onblur=()=>mark.classList.remove('pointed');
      glimmers.append(mark);pins.append(b);
    }
  }
  floor.onclick=()=>{if(!floor.hidden)enter(upstairs?'hearth':'loft')};
  door.onclick=doorway;$('#leave').onclick=()=>enter('');
  $('#album').onclick=activities.album;$('#projects').onclick=activities.work;
  const rideButton=$('#ride'),rideLabel=rideButton.firstChild,jumpLabel=$('#jump').firstChild;
  rideButton.insertAdjacentHTML('afterbegin',icon('car',17));
  const rideIcon=rideButton.firstElementChild;
  const rideText={boat:'靠岸',bike:'下车',car:'下车',fish:'上车',orca:'回岸'};
  const returnKey='dirj-exploration:'+base;
  function remember(){
    if(!driver||!ready)return;
    driver.halt();
    const saved={...driver.snapshot(),room:indoors?area:null};
    // Back (including a disposed BFCache page reloaded by mountIsland) revisits
    // this exact entry, even if its original URL was an explicit postcard.
    try{history.replaceState({...history.state,exploration:saved},'')}catch{}
    try{sessionStorage.setItem(returnKey,JSON.stringify(saved))}catch{}
  }
  async function resume(){
    let saved=history.state?.exploration;
    if(!saved&&!destination&&!sunrise&&variant<0){
      try{saved=JSON.parse(sessionStorage.getItem(returnKey))}catch{}
    }
    if(!saved)return false;
    if(saved.version===1&&Object.hasOwn(rooms,saved.room)){
      destination=destinationId(saved.room);return false;
    }
    return driver.restore(saved);
  }
  function consumeReturn(){
    if(history.state?.exploration){
      try{history.replaceState({...history.state,exploration:null},'')}catch{}
    }
    try{sessionStorage.removeItem(returnKey)}catch{}
  }
  paper.addEventListener('click',event=>{
    const link=event.target.closest('a[href]');
    if(link&&link.origin===location.origin&&!link.target&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey)remember();
  },{signal});
  $('#docs').onclick=()=>{remember();location.href=base+'docs/'};rideButton.onclick=()=>driver?.ride();
  $('#swim').onclick=()=>visit('beach');shortTrip.onclick=()=>{driver.state.tour=0;driver.halt()};
  function show(content){
    friend?.close();
    breeze.clear();showTimes(false);radio.expand(false);
    driver?.halt();
    paper.innerHTML=content;if(!reader.open)reader.showModal();reader.scrollTop=0;$('#dismiss').focus({preventScroll:true});
  }
  function fullList(){
    remember();reader.close();location.href=base;
  }
  function read(id){
    const post=document.getElementById('post-'+id);
    if(post)show(post.innerHTML);
  }
  function guide(){
    if(indoors){
      const hint=area==='work'?'在纸上画，钤印后最新一幅会收入书房画册。':area==='library'?'点书脊可选第一至四卷，点目录篇目展卷；书页可翻篇，放大后单指平移。':area==='hearth'?'点画册翻页，按 Esc 或点回正收书。':'点实物或按数字互动，拖动环顾。';
      notify(hint+'滚轮或双指缩放，R 回正，F 出门。');return;
    }
    show(`<h2>和大肥鱼去探岛</h2><p>点小地图展开山海图，滚轮或双指缩放，拖动看各地。沿环岛公路，从西北山脚的延安宝塔出发，经橘子洲头和红河哈尼梯田，绕到南边的故居。点「去海边」，走进水里变成虎鲸，游回岸上继续散步。左上角时钟里可以切换时段、天气和画质。</p><dl>${[
      ['博客、搜索','B / Ctrl K'],['步行 · 按画面方向走','W A S D'],['开车 · 前进、倒车','W / S'],['开车 · 左转、右转','A / D'],['上车、下车、回岸','C'],['加速、跳跃','Shift / 空格'],['开关南门','F'],['在地点互动','E'],['全图、自动兜风','M'],['切换镜头','V 或 ← →'],
      ['步行第一、第三人称','I'],['进入、退出摄影','P / Esc 退出'],['摄影平移、升降','WASD / E、Q'],['第一人称、摄影触控','左侧移动 · 右侧转向'],
      ['环顾、拉近','拖动鼠标 / 滚轮'],['回家、隐藏界面','R / H'],['触屏移动','按住画面拖动']
    ].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p>南门按 F 开门，沿青石路步行入院。靠近物件按 E。画案和书架在一起，画好后可以回书桌翻画册。在车架和小舟埠按 C 骑行、登舟，回到码头再上岸。山海图里先标记，再选「直达」。</p><p class="credit">步行角色：大肥鱼 © <a href="https://github.com/FromNextWorld/dafeiyu/tree/1966dae897d4c02ce2393d79867585b547501fe5" target="_blank" rel="noopener noreferrer">FromNextWorld</a> · 基础网格 <a href="https://www.meshy.ai/" target="_blank" rel="noopener noreferrer">Meshy</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>；按岛屿场景调整朝向与步幅，重新压缩头部贴图。</p><p class="credit">海岛电台：《东方红》（钢琴曲）· 赵海洋。也可以选择只在本机播放的音乐。</p>`);
  }
  $('#open').onclick=fullList;$('#help').onclick=guide;$('#dismiss').onclick=()=>reader.close();
  reader.onclick=e=>{if(e.target===reader)reader.close()};
  const two=n=>String(n).padStart(2,'0');
  times.innerHTML=periods.map((s,i)=>`<button data-time="${i}">${icon(symbols[i],16)}${s}<small>${hh[i]}</small></button>`).join('');
  function showTimes(on){times.hidden=!on;clock.setAttribute('aria-expanded',on)}
  clock.onclick=()=>showTimes(times.hidden);document.addEventListener('click',e=>{if(!e.target.closest('#corner'))showTimes(false)},{signal});
  function updateClimate(){
    const el=$('#climate'),env=driver?.environment;
    if(!el)return;
    if(!env){el.textContent='';return}
    const s=env.sample();
    const mode=driver.state.weather;
    if(mode!=='live'){
      el.textContent=`${weatherNames[mode]} · 模拟`;
      return;
    }
    const temp=s.weather.temperature==null?'':` ${Math.round(s.weather.temperature)}°C`;
    el.textContent=`${s.weather.label}${temp} · ${s.source==='live'?'实时':'离线'}`;
  }
  function newHour(i,d){
    const h=(d.getUTCHours()+8)%24,now=`${two(h)}:${two(d.getUTCMinutes())}`;period=i;hour=[h+d.getUTCMinutes()/60,6.43,12.25,17.84,23][i];
    $('#hour').innerHTML=`${icon(symbols[i||((h>=19||h<6)?4:h<8?1:h>=17?3:2)],14)}${hh[i]||now} <small>${periods[i]}</small>${icon('chevron-down',12)}`;
    times.querySelector('small').textContent=now;
    for(const b of times.querySelectorAll('[data-time]'))b.setAttribute('aria-pressed',+b.dataset.time===i);
    updateClimate();
    const choice=i||(h<6||h>=19?4:h<9?1:h<16?2:3);
    const scene=(upstairs?'loft':indoors?'home':'cove')+'-'+choice;
    const image=coverUrl(scene);
    if(fallback){
      $('#portrait').srcset=upstairs?image:`${asset}portrait/${scene}.webp`;
      $('#plate').src=image;
    }else if(!ready)$('#splash').style.setProperty('--cover',`url(${image})`);
  }
  for(const b of times.children)b.onclick=()=>{showTimes(false);setHour(+b.dataset.time)};
  const weatherNames={live:'自动',clear:'晴天',rain:'大雨',mist:'浓雾',snow:'飘雪'};
  function mountQuality(){
    const label=document.createElement('label'),weather=document.createElement('select');
    label.textContent='天气';weather.id='weather';
    for(const [id,name] of Object.entries(weatherNames))weather.add(new Option(name,id));
    label.append(weather);times.append(label);
    weather.onchange=()=>driver.weather(weather.value);
    const b=document.createElement('button');b.id='quality';b.title='高画质会增加显卡负载';times.append(b);
    const modes=['auto','low','high'],labels=['自动','节能','精细'];
    let index=0;
    try{
      const saved=localStorage.getItem('dirj-quality');
      index=saved==='ultra'?2:Math.max(0,modes.indexOf(saved));
    }catch{}
    function display(){
      driver.applyQuality(modes[index]);
      b.innerHTML=`${icon('layers',16)}画质<small>${labels[index]}</small>`;
      b.setAttribute('aria-label',`画质 ${labels[index]}，切换至${labels[(index+1)%3]}`);
    }
    display();
    b.onclick=()=>{
      index=(index+1)%3;display();showTimes(false);
      try{localStorage.setItem('dirj-quality',modes[index])}catch{}
      notify(`${labels[index]}画质`);
    };
  }
  function select(i){
    $('#first').hidden=i===2;
    view=i;dial.innerHTML=`${icon(eyes[i],16)}${views[i]}`;dial.setAttribute('aria-label',`视角 ${'ABC'[i]} ${views[i]}`);
  }
  function cycle(delta){
    if(!driver||indoors)return;
    const n=(view+delta+3)%3;driver.view(n);
  }
  $('#prev').onclick=()=>cycle(-1);$('#next').onclick=()=>cycle(1);
  function reset(){
    if(indoors){putAway();return}
    visit('home');$('#hints').classList.remove('used');
  }
  $('#reset').onclick=reset;$('#jump').onpointerdown=e=>{e.preventDefault();driver?.jump()};
  function toggle(){hiding=!hiding;$('#hud').classList.toggle('faded',hiding);$('#hud').inert=hiding;$('#return').hidden=!hiding;showTimes(false);breeze.clear()}
  $('#return').onclick=toggle;
  const actions={...houseLabels,desk:'书桌',tea:'沏茶与咖啡',paint:'展开画纸',guide:'游园指南',sunset:'观潮与落日'};
  const lookout=$('#lookout'),trace=$('#traceSky'),magnify=$('#magnify'),endWatch=$('#endWatch');
  const catTools=$('#catTools'),pet=$('#petCat'),tease=$('#teaseCat'),nap=$('#napCat');
  const sea=$('#sea');
  const catHint=lookout.querySelector('span');
  const greetings={wake:'小橘 · 摸脸 (C)、点爪、拖羽毛',cheek:'小橘蹭了蹭你的手',crown:'小橘低下头，眯起了眼',
    back:'小橘弓起背迎着你的手',slow:'慢一点，给小橘缓一缓',purr:'小橘放松下来，踩起了奶',paw:'小橘和你碰了碰爪',
    play:'拖动羽毛或用方向键，靠近前爪',catch:'抓住了！轻轻拉开羽毛',nap:'小橘睡着了 · 轻点叫醒'};
  let petMode,stroke;
  function catFrame(mood){
    const hint=greetings[mood];
    if(hint&&hint!==catHint.textContent)catHint.textContent=hint;
  }
  function endStroke(){
    if(stroke===undefined)return;
    if(sea.hasPointerCapture(stroke))sea.releasePointerCapture(stroke);
    stroke=undefined;
    driver.estate.act('release');
  }
  function greet(mode,point){
    endStroke();petMode=mode;driver.estate.act(mode,point);
    tease.setAttribute('aria-pressed',mode==='play');
    nap.textContent=mode==='nap'?'叫醒它':'打个盹';
    catFrame(driver.estate.act('mood'));
  }
  pet.onclick=()=>greet('stroke',{region:'crown'});
  tease.onclick=()=>greet(petMode==='play'?'wake':'play');
  nap.onclick=()=>greet(petMode==='nap'?'wake':'nap');
  function catKey(e){
    if(e.altKey||e.ctrlKey||e.metaKey||driver.state.paused)return;
    if(e.code==='KeyC'){
      e.preventDefault();
      if(!e.repeat)greet('stroke',{region:'cheek'});
      return;
    }
    if(!e.code.startsWith('Arrow'))return;
    e.preventDefault();
    const x=Number(e.code==='ArrowRight')-Number(e.code==='ArrowLeft');
    const y=Number(e.code==='ArrowUp')-Number(e.code==='ArrowDown');
    if(petMode==='play'){
      endStroke();
      driver.estate.act('steer',{x,y});
    }else if(!e.repeat){
      if(x)greet('paw',{paw:x});
      else greet('stroke',{region:y>0?'crown':'back'});
    }
  }
  const overSea=e=>document.elementFromPoint(e.clientX,e.clientY)===sea;
  function touchCat(e){
    if(catTools.hidden||!e.isPrimary)return;
    const start=e.type==='pointerdown';
    if(start?e.button!==0||stroke!==undefined:e.pointerId!==stroke)return;
    if(driver.state.paused||!(e.buttons&1)||!overSea(e))return endStroke();
    const samples=!start&&e.getCoalescedEvents?.();
    for(const sample of samples?.length?samples:[e]){
      if(sample!==e&&!overSea(sample))return endStroke();
      const point=driver.pointCat(sample.clientX,sample.clientY,petMode==='play');
      if(!point||(!start&&point.lure)){
        if(!start)driver.estate.act('release');
        continue;
      }
      if(start){
        if(point.paw&&petMode!=='nap')return greet('paw',point);
        if(point.lure)greet('play');
        else if(petMode!=='play')greet('pet',{...point,time:sample.timeStamp*.001});
        stroke=e.pointerId;sea.setPointerCapture(stroke);
      }
      if(petMode==='play')driver.estate.act('lure',point.hand||point);
      else if(!start)driver.estate.act('pet',{...point,time:sample.timeStamp*.001});
    }
  }
  sea.addEventListener('pointerdown',touchCat,{signal});
  sea.addEventListener('pointermove',touchCat,{signal});
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    sea.addEventListener(type,e=>{if(e.pointerId===stroke)endStroke()},{signal});
  }
  addEventListener('blur',endStroke,{signal});
  document.addEventListener('visibilitychange',endStroke,{signal});
  document.addEventListener('focusin',e=>{if(e.target.closest('dialog'))endStroke()},{signal});
  sea.addEventListener('webglcontextlost',endStroke,{signal});
  function observe(kind){
    const stars=kind==='scope',cat=kind==='cat';
    let guide=false,zoom=false,preview=driver.estate.tide?.().mode??'live';
    putAway();radio.expand(false);showTimes(false);breeze.clear();
    body.classList.add('observing');lookout.hidden=false;
    trace.hidden=magnify.hidden=cat;catTools.hidden=!cat;
    lookout.setAttribute('aria-label',cat?'陪小橘':'观景');
    endWatch.textContent=cat?'回书房':'结束观景';endWatch.title=endWatch.textContent+' · Esc';
    endWatch.onclick=()=>{
      if(kind==='sunset'&&preview!=='live')driver.estate.act('resetTide');
      endStroke();catTools.hidden=true;tease.setAttribute('aria-pressed',false);
      driver.observe(null);lookout.hidden=true;body.classList.remove('observing');bubble.focus();
    };
    if(cat){driver.observe(kind);greet('wake');pet.focus();return}
    function tideStatus(){
      const tide=driver.estate.tide?.()||driver.environment?.sample?.().tide;
      if(!tide)return '观潮水榭 · 潮位';
      if(tide.override)return `观潮水榭 · 潮位 · 模拟${tide.mode==='high'?'高潮':'低潮'}`;
      const height=Number.isFinite(tide.height)
        ? ` ${tide.height>=0?'+':''}${tide.height.toFixed(2)} m`:'';
      return `观潮水榭 · 潮位${height} ${tide.trend==='rising'?'涨潮':'退潮'} · ${tide.source==='live'?'实时':'离线估算'}`;
    }
    function aim(){
      driver.observe(kind,guide,zoom);
      lookout.querySelector('span').textContent=stars?(guide?'北斗七星 · 斗柄在左':'观星台 · 望远镜'):tideStatus();
      trace.textContent=stars?(guide?'隐北斗':'寻北斗'):(preview==='high'?'看退潮':'看涨潮');
      trace.setAttribute('aria-pressed',stars?guide:preview!=='live');
      magnify.textContent=zoom?'还原':'放大';magnify.setAttribute('aria-pressed',zoom);
    }
    trace.onclick=()=>{if(stars)guide=!guide;else preview=driver.estate.act('tide');aim()};
    magnify.onclick=()=>{zoom=!zoom;aim()};
    aim();trace.focus();
  }
  function desk(){
    show(`<h2>临窗书桌</h2><div class="study-tools">${[['note','写手记'],['album','翻画册'],['read','读选集'],['posts','看文章'],['cat','陪小橘']].map(([key,label])=>`<button data-study="${key}">${label}</button>`).join('')}</div>`);
    const use={note(){refreshNote();writing.hidden=false;line.focus()},album:life.album,read:openBooks,posts:fullList,cat:()=>observe('cat')};
    for(const b of paper.querySelectorAll('[data-study]'))b.onclick=()=>{reader.close();use[b.dataset.study]()};
  }
  function openHere(){
    if(indoors)return act(selected||pins.firstElementChild?.dataset.spot);
    if(!near)return;
    driver.halt();
    const use={desk,books:openBooks,tea:life.tea,paint:life.paint,guide,cat:()=>observe('cat'),vinyl:()=>radio.toggle(),
      bed:()=>setHour(hour<6||hour>=19?1:4),lamp:()=>driver.estate.act('lamp'),window:()=>driver.estate.act('window'),
      scope:()=>observe('scope'),sunset:()=>observe('sunset')};
    use[near]?.();
  }
  bubble.onclick=openHere;
  const controls={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',ShiftLeft:'shift',ShiftRight:'shift',ArrowUp:'w',ArrowDown:'s'};
  const editing=target=>target.matches('input,textarea,select')||target.isContentEditable;
  document.addEventListener('focusin',e=>{if(editing(e.target)||e.target.closest('dialog'))driver?.halt()},{signal});
  addEventListener('keydown',e=>{
    if(reader.open||!ready||body.classList.contains('crossing')||e.isComposing)return;
    if(!lookout.hidden){
      if(!e.repeat&&(e.code==='Escape'||e.code==='KeyE'))endWatch.click();
      else if(!catTools.hidden)catKey(e);
      return;
    }
    if(friend.visible()){if(e.code==='Escape')friend.close();return}
    if(document.getElementById('riverside-reader')?.open)return;
    if(!editing(e.target)&&cameraKey?.(e))return;
    const k=e.code;if(k==='Escape'){putAway();showTimes(false);radio.expand(false);if(hiding)toggle();return}
    if(e.target===line){if(k==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();putAway()}return}
    if(k==='KeyK'&&(e.ctrlKey||e.metaKey)){e.preventDefault();search();return}
    if(e.ctrlKey||e.metaKey||e.altKey||editing(e.target))return;
    if(controls[k]){
      e.preventDefault();
      // Movement is held by the driver. OS repeats must not restart a single
      // direction after a map, dialog or focus change cleared the whole chord.
      if(e.repeat)return;
      if(document.activeElement.matches('#hud button'))document.activeElement.blur();
      driver?.key(controls[k],true);showTimes(false);return;
    }
    if(e.repeat)return;
    if(k==='Space'&&document.activeElement.matches('button:focus-visible'))return;
    if(indoors&&/^Digit[1-9]$/.test(k)){pins.children[Number(k.slice(-1))-1]?.click();return}
    const action={KeyC:()=>driver?.ride(),KeyF:doorway,KeyG:()=>{if(indoors)floor.click()},KeyM:()=>{if(!indoors&&driver)map()},Space:()=>driver?.jump(),KeyV:()=>cycle(1),ArrowRight:()=>cycle(1),ArrowLeft:()=>cycle(-1),KeyE:openHere,KeyR:reset,KeyH:toggle,KeyB:fullList,Slash:e.shiftKey?guide:search}[k];
    if(action){e.preventDefault();showTimes(false);action()}
  },{signal});
  addEventListener('keyup',e=>{if(controls[e.code])driver?.key(controls[e.code],false)},{signal});
  const hud={notify,day:newHour,view:select,seal,used(){if(!$('#hints').classList.contains('used'))$('#hints').classList.add('used')},
    get reading(){return !writing.hidden||reader.open||friend.visible()||!!document.getElementById('riverside-reader')?.open},
    get canVisit(){return ready&&!hiding&&!body.classList.contains('crossing')},
    visitCat(){observe('cat')},catFrame,
    changed(form){notify({car:'坐稳啦，出发！',fish:'在岸上散步',orca:'变成虎鲸啦！跳起来试试。'}[form])},
    shallows(){notify('再往岸上走两步，就能叫车啦。')},
    blocked(){notify('这里太挤了，换个宽敞的地方吧。')},
    joystick(s){
      stick.hidden=!s;if(!s)return;
      const r=Math.max(1,Math.hypot(s.u,s.v)/38);stick.style.left=s.x+'px';stick.style.top=s.y+'px';stick.firstElementChild.style.transform=`translate(${s.u/r}px,${s.v/r}px)`;
    },
    arrive(){notify('巡游结束，可以下车散步了。')},
    frame(state,item,angle,entry){
      if(!ready){
        ready=true;body.classList.remove('loading');

      }
      radar.update(state,angle);
      if(body.dataset.form!==state.form){
        body.dataset.form=state.form;
        const picker=$('#avatar');if(picker)picker.hidden=state.form!=='fish';
        const swimming=state.form==='orca',jumpText=swimming?'跃起':'跳跃';
        if((rideLabel.data==='回岸')!==swimming)rideIcon.innerHTML=icons[swimming?'waves':'car'];
        rideLabel.data=rideText[state.form];
        if(jumpLabel.data!==jumpText)jumpLabel.data=jumpText;
      }
      near=item;canGoHome=entry;
      const address=driver.estate.address(state);
      area=address||state.area;
      const label=islandEstate.stops[address]?.label||labels[area]||'环岛山路';
      if(locationText.data!==label)locationText.data=label;
      const stand=state.form==='fish'&&driver.estate.station(state);
      const ride=stand?(stand.kind==='boat'?'乘舟':'骑车'):rideText[state.form];
      if(rideLabel.data!==ride)rideLabel.data=ride;
      door.hidden=!entry;
      if(entry){
        const action=driver.estate.open?'关门':'开门';
        if(door.lastChild.data!==action){door.lastChild.data=action;door.title=action+' · F'}
      }
      shortTrip.hidden=!state.tour;
      bubble.hidden=!item;
      if(item&&bubble.lastElementChild.textContent!==actions[item])bubble.lastElementChild.textContent=actions[item];
    }
  };
  function still(){
    if(driver)driver.dispose();else context?.getExtension('WEBGL_lose_context')?.loseContext();
    driver=null;context=null;
    $('#radar').replaceChildren();
    fallback=true;body.classList.add('still');$('#plate').hidden=false;$('#stillNote').hidden=false;
    newHour(sunrise?1:0,new Date());bubble.hidden=true;door.hidden=false;body.classList.remove('loading');ready=true;
    if(destination)visit(destination);
  }
  newHour(sunrise?1:0,new Date());
  const radio=recordDeck({icon,onSpin:on=>{if(driver)driver.state.spinning=on}});
  function stop(){driver?.halt();radio.expand(false)}
  function leaveWorld(){
    putAway();stop();friend.close();if(hiding)toggle();showTimes(false);breeze.clear();
    body.classList.remove('loading');
  }
  async function prepareWalker(path,three){
      // The bundled walker always needs meshopt. Prime the module cache during
      // the model transfer rather than waiting for the parser to read its header.
      const [{loadAvatar},response]=await Promise.all([
        three.then(()=>import(asset+'island-avatar.js')),fetch(path,{mode:'same-origin',signal}),import(asset+'meshopt.module.js')
      ]);
      if(!response.ok)throw new Error(`Island walker: HTTP ${response.status}`);
      const walker=await loadAvatar(new File([await response.blob()],'walker.glb'));
      if(!walker.animated){walker.dispose();throw new Error('Island walker needs locomotion clips')}
      // The island's low warm sun leaves the navy costume almost black. Lift her
      // own albedo as a soft self-light so eyes, face and trim stay readable at
      // 17:21 and at night; the scene lights still shape the form.
      const litMaterials=new Set();
      walker.root.traverse(node=>{
        for(const material of [].concat(node.material||[])){
          if(!material||material.isShaderMaterial||material.isMeshBasicMaterial||!material.emissive)continue;
          if(material.map&&!material.emissiveMap){material.emissiveMap=material.map;material.emissive.setRGB(.46,.43,.47);material.needsUpdate=true;litMaterials.add(material)}
          else if(!material.map&&material.color){material.emissive.copy(material.color).multiplyScalar(.16);material.needsUpdate=true}
        }
      });
      // Preserve the contrast of the face and lace in full daylight.
      const update=walker.update;
      walker.update=(dt,t,speed,y,night)=>{
        for(const m of litMaterials)m.emissiveIntensity=.13+.64*night;
        update(dt,t,speed,y);
      };
      return walker;
  }
  async function prepareMonument(){
    const download=AbortSignal.any([signal,AbortSignal.timeout(8000)]);
    const [{GLTFLoader},response]=await Promise.all([
      import(asset+'GLTFLoader.js'),fetch(asset+'orange-isle.glb',{signal:download})
    ]);
    if(!response.ok)throw new Error(`Orange Isle: HTTP ${response.status}`);
    const {scene}=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
    const near=scene.getObjectByName('near'),far=scene.getObjectByName('far');
    if(!near?.isMesh||!far?.isMesh||!near.material.map?.image||near.material!==far.material){
      throw new Error('Orange Isle: expected two meshes with a shared granite texture');
    }
    const dispose=()=>{
      near.geometry.dispose();far.geometry.dispose();near.material.map.image.close?.();
      near.material.map.dispose();near.material.dispose();
    };
    if(signal.aborted){dispose();return}
    signal.addEventListener('abort',dispose,{once:true});
    return {near,far};
  }
  async function world(){
    const canvas=$('#sea');
    try{
      if(!params.searchParams.has('still'))context=canvas.getContext('webgl2',{powerPreference:'high-performance'});
      if(!context){still();return}
      const three=load('three.min');
      const files=['mailvan','shoal','print-light','environment','outer-isles','island-drive','tide-map','estate','estate-map','estate-rides','estate-life','estate-world','coast','manor','xiaoju',
        'north-court','former','dong-banks','landscapes'];
      const avatar=prepareWalker(canvas.dataset.walker,three);
      let model;
      const loadMonument=()=>model??=three.then(prepareMonument).catch(error=>{if(!signal.aborted)console.warn(error)});
      loadMonument();
      let walker;
      try{[walker]=await Promise.all([avatar,...files.map(load)])}
      catch(error){avatar.then(value=>value.dispose(),()=>{});throw error}
      if(destination==='orange')await Promise.race([model,new Promise(resolve=>setTimeout(resolve,1600))]);
      if(signal.aborted){walker.dispose();return}
      driver=driveIsland(THREE,canvas,hud,walker,loadMonument);
      driver.state.spinning=radio.playing();
      try{driver.estate.hang(localStorage.getItem(printKey))}catch{}
      driver.environment.subscribe(updateClimate);
      updateClimate();
      radar=estateRadar($('#radar'),driver,map,signal);
      life=estateLife({paper,reader,show,seal,notify,signal});
      mountQuality();
      if(walkingPreview&&Object.hasOwn(islandEstate.stops,stopAt))destination=stopAt;
      try{
        const restored=await resume();
        if(signal.aborted)return;
        if(!restored){
          const id=destination||'home';
          driver.travel(id);
          if(sunrise)driver.day(1);
          // Re-selecting the current lens would reset the postcard's pan and zoom.
          if(variant>=0&&variant!==driver.state.view)driver.view(variant);
        }
        // Legacy rooms also need a successful landing before we discard the save.
        consumeReturn();
      }catch(error){if(signal.aborted)return;console.warn(error);driver.startOnFoot();notify('未能抵达，刷新页面可重试。')}
      $('#weather').value=driver.state.weather;
      destination=null;driver.start();
      cameraKey=mountCamera(driver,signal,toggle);
    }catch(error){if(!signal.aborted){console.warn(error);still()}}
  }
  friend=fishFriend({icon,entries,visit,read,stop,base,signal});
  const clockTimer=setInterval(()=>{if(!driver&&!period)newHour(0,new Date())},30000);
  signal.addEventListener('abort',()=>{
    clearInterval(clockTimer);leaveWorld();clearTimeout(timer);
    radio.dispose();
    if(driver)driver.dispose();else context?.getExtension('WEBGL_lose_context')?.loseContext();
  },{once:true});
  await world();
}
