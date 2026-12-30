async function startIsland({base,asset,icons,icon,recordDeck,islandData,signal,mountCamera}){
  const $=s=>document.querySelector(s),body=document.body,paper=$('#paper'),reader=$('dialog'),clock=$('#clock');
  const times=$('#times'),dial=$('.dial span'),bubble=$('#letter'),stick=$('#joy');
  document.querySelectorAll('[data-i]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.i)));
  const {entries,coverUrl}=islandData;
  const periods=['当地时间','清晨','正午','黄昏','深夜'],symbols=['clock','sunrise','sun','sunset','moon'],hh=['','06:26','12:15','17:50','23:00'];
  const views=['庭院','跟随','俯瞰'],eyes=['camera','car','layers'];
  const params=new URL(location.href),variant=['A','B','C'].indexOf(params.searchParams.get('variant'));
  let cameraKey;
  const walkingPreview=params.searchParams.has('walk');
  const sunrise=walkingPreview&&params.searchParams.get('time')==='dawn';
  let driver,near=null,view=0,ready=false,hiding=false,fallback=false,indoors=false,period=0,hour=0,timer,petCount=0;
  let destination,radar,friend,context;
  const door=$('#door'),pins=$('#pins'),place=$('#location'),toast=$('#toast'),shortTrip=$('#tour'),floor=$('#floor');
  const locationText=place.firstChild;
  const labels=islandLabels;
  const homeRooms={hearth:'主书房',loft:'卧室'};
  const rooms={...homeRooms,former:'故居',...northernStops,cafe:labels.cafe,work:labels.work,camp:'松林观星台',light:labels.light,library:labels.library,pier:labels.pier};
  const direct=params.searchParams.get('room'),stopAt=params.searchParams.get('stop');
  if(walkingPreview&&Object.hasOwn(rooms,direct))destination='inside:'+direct;
  else if(walkingPreview&&Object.hasOwn(homeRooms,stopAt))destination=stopAt;
  else if(walkingPreview&&(Object.hasOwn(labels,stopAt)&&!['ocean','sea'].includes(stopAt)||['tour','north'].includes(stopAt)))destination=stopAt;
  let upstairs=false,lit=true,area='',canGoHome=false,selected;
  const setHour=i=>driver?driver.day(i):newHour(i,new Date());
  const activities=islandDays({paper,reader,show,read,icon,visit,openBooks,islandData,signal});
  const breeze=seaBreeze($('#drift'),(x,y)=>{
    if(reader.open||hiding||indoors||body.classList.contains('crossing')||friend?.visible())return;
    if(!ready)return;
    return {hour,place:driver?.surface(x,y)||(indoors?'hearth':'home')};
  },signal);
  function search(){
    const {sea,ocean,...destinations}=labels;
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
  // Keep one finished print. Decode only when the book is first needed.
  const printKey='dirj-posthouse:last-print';
  let lastPrint;
  function seal(paper){
    effect('stamp');
    lastPrint=paper.toDataURL('image/webp',.91);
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
    if(raining)rain(false);
    const on=!!id;
    indoors=on;upstairs=id==='loft';area=id;near=null;canGoHome=false;
    body.classList.toggle('inside',on);$('#sea').style.cursor='';
    if(on)body.dataset.room=id;else delete body.dataset.room;
    floor.hidden=!Object.hasOwn(homeRooms,id);
    floor.innerHTML=icon('layers',16)+'去'+(upstairs?homeRooms.hearth:homeRooms.loft);
    mountPins();
    if(id==='hearth'){
      refreshNote();
      // Open the output device during entry, with the master gain at zero.
      // Autoplay policies may defer resume until the first explicit click.
      if(window.AudioContext){
        prepareAudio();
        if(!enabled&&!document.hidden)audio.resume().catch(()=>{});
      }
    }else if(audio&&!enabled)audio.suspend();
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
  let life,journey=0;
  async function visit(id){
    if(!ready){destination=id;return}
    id=id.replace(/^inside:/,'');
    if(fallback){
      if(id==='library')return openBooks();
      if(Object.hasOwn(homeRooms,id))return enter(id);
      if(id==='home')return enter('');
      return notify('当前是静态预览，可以回家或阅读文章。');
    }
    const ticket=++journey;
    driver.halt();putAway();
    try{
      if(!Object.hasOwn(islandEstate.stops,id))await driver.lake();
      if(signal.aborted||ticket!==journey)return;
      driver.travel(id);
      if(id==='beach')notify('向前走进海里，变身虎鲸！');
    }catch(error){if(!signal.aborted){console.warn(error);notify('未能抵达，请重试。')}}
  }
  function pet(){
    driver?.estate.act('cat');note(330,.32);note(392,.39,.17);
    notify(['它把头往你手心里蹭了蹭。','小橘翻了个身，又睡着了。','呼噜声比炉火还响。'][petCount++%3]);
  }
  const houseLabels={books:'翻书',desk:'写手记',window:'推窗',cat:'摸摸猫',tea:'听雨',vinyl:'听唱片',bed:'小憩',scope:'观星',lamp:'床头灯'};
  const symbolsBySpot={books:'book-open',desk:'notebook-pen',window:'cloud-sun',cat:'cat',tea:'droplets',vinyl:'music-2',bed:'bed',scope:'telescope',lamp:'sun'};
  const motifs={former:'home',cafe:'coffee',work:'palette',camp:'stars',light:'sun',library:'book-open',pier:'waves',granary:'rice',sunrise:'sunrise',opera:'music-2',silk:'layers'};
  const glimmers=$('#glimmers');
  function labelPin(b){
    const id=b.dataset.spot;
    const label=area==='hearth'&&id==='tea'&&raining?'停雨':houseLabels[id]||id;
    if(b.lastElementChild.textContent===label)return;
    b.lastElementChild.textContent=label;b.setAttribute('aria-label',label);
  }
  function act(id){
    if(!indoors||!id||body.classList.contains('crossing'))return;
    if(id==='desk')refreshNote();else if(id!=='books'||!writing.hidden)putAway();
    selected=id;
    if(area==='hearth'){
      if(id==='cat')pet();
      if(id==='tea')rain(!raining);
      if(id==='desk'){writing.hidden=false;line.focus({preventScroll:true})}
    }
    if(upstairs){
      if(id==='vinyl')radio.toggle();
      if(id==='bed')setHour(hour<6||hour>=19?1:4);
      if(id==='lamp'){lit=!lit;driver?.lamp(lit);note(lit?659:440)}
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
      b.innerHTML=`<kbd>${i+1}</kbd>${icon(symbolsBySpot[key]||motifs[area]||'circle-dot',16)}<span></span>`;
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
      destination=saved.room;return false;
    }
    return driver.resume(saved);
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
  const $audio=$('#sound');let audio,motor,gain,volume,effects,enabled=false,hitAt=-1,raining=false,shower,returnToMute;
  // Keep a single SVG viewport and both glyphs mounted while audio resumes.
  $audio.querySelector('svg').insertAdjacentHTML('beforeend',icons.sound);
  function effect(kind){
    if(enabled&&!body.classList.contains('crossing'))effects.play(kind);
  }
  let weather,worker;
  function prepareWeather(){
    return weather??=new Promise((resolve,reject)=>{
      worker=new Worker(asset+'weather-worker.js');
      worker.onmessage=e=>resolve(e.data);worker.onerror=reject;
    }).catch(()=>{weather=null;return null});
  }
  function ambient(channels,rate,destination){
    const buffer=audio.createBuffer(channels.length,channels[0].length,rate);
    channels.forEach((samples,i)=>buffer.copyToChannel(samples,i));
    const source=audio.createBufferSource();source.buffer=buffer;source.loop=true;
    source.connect(destination);source.start();
  }
  function rain(on){
    raining=on;

    if(on){
      returnToMute=!enabled;
      if(!enabled)sound();
      if(!shower){
        shower=audio.createGain();shower.gain.value=0;shower.connect(volume);
        prepareWeather().then(data=>{
          if(data&&!signal.aborted)ambient(data.rain,data.rate,shower);
          else{shower=null;notify('雨声载入失败，请重试。')}
        });
      }
      notify('雨落在窗上，茶还热着。');
    }
    shower?.gain.setTargetAtTime(on ? .78 : 0,audio.currentTime,.22);
    if(!on&&returnToMute&&enabled)sound();
  }
  function note(pitch,length=.18,offset=0,level=.11){
    if(!enabled)return;
    const t=audio.currentTime+offset,g=audio.createGain(),o=audio.createOscillator();
    o.type='sine';o.frequency.setValueAtTime(pitch,t);g.gain.setValueAtTime(.001,t);
    g.gain.exponentialRampToValueAtTime(level,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+length);
    o.connect(g).connect(volume);o.start(t);o.stop(t+length+.04);
  }
  let standbyAudio;
  function warmAudio(){
    if(audio||standbyAudio||!window.AudioContext)return;
    // Open the device behind the loading cover. No sources are connected yet.
    try{
      standbyAudio=new AudioContext();
      standbyAudio.suspend().catch(()=>{});
    }catch{/* Retry on the first explicit sound request. */}
  }
  function prepareAudio(){
    if(!audio){
      audio=standbyAudio||new AudioContext();standbyAudio=null;
      volume=audio.createGain();volume.gain.value=0;volume.connect(audio.destination);
      effects=islandEffects(audio,volume);
      motor=audio.createOscillator();motor.type='triangle';gain=audio.createGain();gain.gain.value=0;motor.connect(gain).connect(volume);motor.start();
      // A low-passed wash with a slow swell under the engine.
      prepareWeather().then(data=>{
        if(!data||signal.aborted)return;
        const filter=audio.createBiquadFilter();filter.frequency.value=690;filter.connect(volume);
        ambient([data.sea],data.rate,filter);
      });
    }
  }
  async function sound(){
    prepareAudio();enabled=!enabled;
    if(enabled){
      volume.gain.value=.65;
      if(audio.state!=='running')await audio.resume();
      if(!enabled)return;
      note(523);note(784,.33,.09);
    }else{
      volume.gain.value=0;effects.stop();
      if(area!=='hearth'||document.hidden)await audio.suspend();
    }
    $audio.setAttribute('aria-pressed',enabled);$audio.title=enabled?'关闭环境音':'开启环境音';$audio.setAttribute('aria-label',$audio.title);
  }
  $audio.onclick=()=>{returnToMute=false;sound()};
  document.addEventListener('visibilitychange',()=>{if(audio&&(enabled||area==='hearth'))document.hidden?audio.suspend():audio.resume()},{signal});
  function show(content){
    friend?.close();
    breeze.clear();showTimes(false);radio.expand(false);
    driver?.halt();
    if(audio)gain.gain.setTargetAtTime(0,audio.currentTime,.04);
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
    show(`<h2>和大肥鱼去探岛</h2><p>点小地图展开山海图，滚轮或双指缩放，拖动看各地。选「北线巡游」，沿着朱栏石桥去织坊、戏台、金楼和粮仓。点「去海边」，走进水里变成虎鲸，游回岸上继续散步。左上角时钟里可以切换时段和画质。</p><dl>${[
      ['博客、搜索','B / Ctrl K'],['步行 · 按画面方向走','W A S D'],['开车 · 前进、倒车','W / S'],['开车 · 左转、右转','A / D'],['上车、下车、回岸','C'],['加速、跳跃','Shift / 空格'],['开关南门','F'],['在地点互动','E'],['全图、自动兜风','M'],['切换镜头','V 或 ← →'],
      ['步行第一、第三人称','I'],['进入、退出摄影','P / Esc 退出'],['摄影平移、升降','WASD / E、Q'],['第一人称、摄影触控','左侧移动 · 右侧转向'],
      ['环顾、拉近','拖动鼠标 / 滚轮'],['回家、隐藏界面','R / H'],['触屏移动','按住画面拖动']
    ].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p>南门按 F 开门，沿青石路步行入院。靠近物件按 E。藏书楼西侧楼梯通往二、三层。在车架和小舟埠按 C 骑行、登舟，回到码头再上岸。山海图里先标记，再选「直达」。</p><p class="credit">步行角色：大肥鱼 © <a href="https://github.com/FromNextWorld/dafeiyu/tree/1966dae897d4c02ce2393d79867585b547501fe5" target="_blank" rel="noopener noreferrer">FromNextWorld</a> · 基础网格 <a href="https://www.meshy.ai/" target="_blank" rel="noopener noreferrer">Meshy</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>；按岛屿场景调整朝向与步幅，重新压缩头部贴图。</p><p class="credit">海岛电台：《东方红》（钢琴曲）· 赵海洋。也可以切换到竹溪听风，或选择只在本机播放的音频。</p>`);
  }
  $('#open').onclick=fullList;$('#help').onclick=guide;$('#dismiss').onclick=()=>reader.close();
  reader.onclick=e=>{if(e.target===reader)reader.close()};
  const two=n=>String(n).padStart(2,'0');
  times.innerHTML=periods.map((s,i)=>`<button data-time="${i}">${icon(symbols[i],16)}${s}<small>${hh[i]}</small></button>`).join('');
  function showTimes(on){times.hidden=!on;clock.setAttribute('aria-expanded',on)}
  clock.onclick=()=>showTimes(times.hidden);document.addEventListener('click',e=>{if(!e.target.closest('#corner'))showTimes(false)},{signal});
  function newHour(i,d){
    const h=d.getHours(),now=`${two(h)}:${two(d.getMinutes())}`;period=i;hour=[h+d.getMinutes()/60,6.43,12.25,17.84,23][i];
    $('#hour').innerHTML=`${icon(symbols[i||((h>=19||h<6)?4:h<8?1:h>=17?3:2)],14)}${hh[i]||now} <small>${i?periods[i]:'当地'}</small>${icon('chevron-down',12)}`;
    times.querySelector('small').textContent=now;
    for(const b of times.querySelectorAll('[data-time]'))b.setAttribute('aria-pressed',+b.dataset.time===i);
    const choice=i||(h<6||h>=19?4:h<9?1:h<16?2:3);
    const image=coverUrl((upstairs?'loft':indoors?'home':'cove')+'-'+choice);
    if(fallback)$('#plate').src=image;
    else if(!ready)$('#splash').style.setProperty('--cover',`url(${image})`);
  }
  for(const b of times.children)b.onclick=()=>{showTimes(false);setHour(+b.dataset.time)};
  function mountQuality(){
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
    visit('home');$('#hints').classList.remove('used');note(392,.21);
  }
  $('#reset').onclick=reset;$('#jump').onpointerdown=e=>{e.preventDefault();driver?.jump()};
  function toggle(){hiding=!hiding;$('#hud').classList.toggle('faded',hiding);$('#hud').inert=hiding;$('#return').hidden=!hiding;showTimes(false);breeze.clear()}
  $('#return').onclick=toggle;
  const actions={...houseLabels,desk:'书桌',tea:'沏茶与咖啡',paint:'展开画纸',guide:'游园指南',sunset:'观潮与落日'};
  const lookout=$('#lookout'),trace=$('#traceSky'),magnify=$('#magnify');
  function observe(kind){
    const stars=kind==='scope';
    let guide=false,zoom=false;
    radio.expand(false);showTimes(false);breeze.clear();
    body.classList.add('observing');lookout.hidden=false;
    function aim(){
      driver.observe(kind,guide,zoom);
      lookout.querySelector('span').textContent=stars?(guide?'北斗七星 · 斗柄在左':'观星阁 · 望远镜'):'观潮水榭 · 模拟潮位';
      trace.textContent=stars?(guide?'隐北斗':'寻北斗'):(guide?'看退潮':'看涨潮');
      trace.setAttribute('aria-pressed',guide);
      magnify.textContent=zoom?'还原':'放大';magnify.setAttribute('aria-pressed',zoom);
    }
    trace.onclick=()=>{guide=stars?!guide:driver.estate.act('tide');aim()};
    magnify.onclick=()=>{zoom=!zoom;aim()};
    $('#endWatch').onclick=()=>{
      if(!stars&&guide)driver.estate.act('tide');
      driver.observe(null);lookout.hidden=true;body.classList.remove('observing');bubble.focus();
    };
    aim();trace.focus();
  }
  function desk(){
    show(`<h2>临窗书桌</h2><div class="study-tools">${[['note','写手记'],['album','翻画册'],['read','读选集'],['rain',raining?'停雨':'听雨'],['posts','看文章']].map(([key,label])=>`<button data-study="${key}">${label}</button>`).join('')}</div>`);
    const use={note(){refreshNote();writing.hidden=false;line.focus()},album:life.album,read:openBooks,rain:()=>rain(!raining),posts:fullList};
    for(const b of paper.querySelectorAll('[data-study]'))b.onclick=()=>{reader.close();use[b.dataset.study]()};
  }
  function openHere(){
    if(indoors)return act(selected||pins.firstElementChild?.dataset.spot);
    if(!near)return;
    driver.halt();
    const use={desk,books:openBooks,tea:life.tea,paint:life.paint,guide,cat:pet,vinyl:()=>radio.toggle(),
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
      if(!e.repeat&&(e.code==='Escape'||e.code==='KeyE'))$('#endWatch').click();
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
  const hud={notify,day:newHour,view:select,seal,effect,used(){if(!$('#hints').classList.contains('used'))$('#hints').classList.add('used')},
    get reading(){return !writing.hidden||reader.open||friend.visible()||!!document.getElementById('riverside-reader')?.open},
    changed(form){note(form==='orca'?784:523);notify({car:'坐稳啦，出发！',fish:'在岸上散步',orca:'变成虎鲸啦！跳起来试试。'}[form])},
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
      area=address||scenicStop(state.x,state.z)||state.area;
      const label=islandEstate.stops[address]?.label||labels[area]||(area==='posthouse'?'湖心驿站':'环岛山路');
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
      if(enabled){
        const v=Math.abs(state.speed);motor.frequency.setTargetAtTime(51+v*6,audio.currentTime,.07);gain.gain.setTargetAtTime(state.form==='car'?.013+v*.006:0,audio.currentTime,.085);
        if(state.t-hitAt>.19&&driver.parcels.some(p=>p.vy>2.6)){hitAt=state.t;note(187,.14,0,.14);note(293,.14,.034)}
      }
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
  const radio=recordDeck({icon,onSpin:()=>{}});
  function stop(){driver?.halt();radio.expand(false);if(audio)gain.gain.setTargetAtTime(0,audio.currentTime,.05)}
  function leaveWorld(){
    putAway();stop();effects?.stop();friend.close();if(hiding)toggle();showTimes(false);breeze.clear();
    if(raining)rain(false);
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
  function prepareGround(jobSignal){
    // The main-thread copy of ground.js provides the synchronous fallback.
    return new Promise(resolve=>{
      let job;
      try{job=new Worker(asset+'ground.js')}catch{return resolve()}
      const cancel=()=>finish();
      const timeout=setTimeout(cancel,12000);
      function finish(terrain){
        clearTimeout(timeout);jobSignal.removeEventListener('abort',cancel);
        job.terminate();resolve(terrain);
      }
      job.onmessage=event=>finish(event.data);
      job.onerror=event=>{event.preventDefault();cancel()};
      jobSignal.addEventListener('abort',cancel,{once:true});
    });
  }
  async function world(){
    const canvas=$('#sea');
    try{
      if(!params.searchParams.has('still'))context=canvas.getContext('webgl2',{powerPreference:'high-performance'});
      if(!context){still();return}
      const three=load('three.min');
      const files=['mailvan','shoal','print-light','outer-isles','island-drive','tide-map','estate','estate-map','estate-rides','estate-life','estate-world','coast','manor'];
      const prepareLake=async()=>{
        const jobs=['ground','posthouse','villages','dawn-halls','north-court','former','dong-banks','cove'];
        const startup=new AbortController();
        const cancel=()=>startup.abort();
        signal.addEventListener('abort',cancel,{once:true});
        try{return (await Promise.all([prepareGround(startup.signal),...jobs.map(load)]))[0]}
        finally{signal.removeEventListener('abort',cancel);startup.abort()}
      };
      const avatar=prepareWalker(canvas.dataset.walker,three);
      let model;
      const loadMonument=()=>model??=three.then(prepareMonument).catch(error=>{if(!signal.aborted)console.warn(error)});
      if(destination==='orange')loadMonument();
      let walker;
      try{[walker]=await Promise.all([avatar,...files.map(load)])}
      catch(error){avatar.then(value=>value.dispose(),()=>{});throw error}
      if(signal.aborted){walker.dispose();return}
      warmAudio();
      driver=driveIsland(THREE,canvas,hud,walker,loadMonument,prepareLake);
      radar=estateRadar($('#radar'),driver,map,signal);
      life=estateLife({paper,reader,show,seal,notify,signal});
      mountQuality();
      const stop=direct||stopAt;
      if(Object.hasOwn(islandEstate.stops,stop))destination=stop;
      try{
        const restored=await resume();
        if(signal.aborted)return;
        if(!restored){
          const id=destination?.replace(/^inside:/,'')||'home';
          if(!Object.hasOwn(islandEstate.stops,id))await driver.lake();
          if(signal.aborted)return;
          driver.travel(id);
          if(sunrise)driver.day(1);
          // Re-selecting the current lens would reset the postcard's pan and zoom.
          if(variant>=0&&variant!==driver.state.view)driver.view(variant);
        }
        // Legacy rooms also need a successful landing before we discard the save.
        consumeReturn();
      }catch(error){if(signal.aborted)return;console.warn(error);driver.startOnFoot();notify('未能抵达，刷新页面可重试。')}
      destination=null;driver.start();
      cameraKey=mountCamera(driver,signal,toggle);
    }catch(error){if(!signal.aborted){console.warn(error);still()}}
  }
  friend=fishFriend({icon,entries,visit,read,stop,base,signal});
  const clockTimer=setInterval(()=>{if(!driver&&!period)newHour(0,new Date())},30000);
  signal.addEventListener('abort',()=>{
    clearInterval(clockTimer);leaveWorld();clearTimeout(timer);worker?.terminate();
    radio.dispose();audio?.close();standbyAudio?.close();
    if(driver)driver.dispose();else context?.getExtension('WEBGL_lose_context')?.loseContext();
  },{once:true});
  await world();
}
