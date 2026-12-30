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
  const homeRooms={hearth:'海景书房',loft:'星空阁楼'};
  const rooms={...homeRooms,former:'故居',...northernStops,cafe:labels.cafe,work:labels.work,camp:'松林观星台',light:labels.light,library:labels.library,pier:labels.pier};
  const direct=params.searchParams.get('room'),stopAt=params.searchParams.get('stop');
  if(walkingPreview&&Object.hasOwn(rooms,direct))destination='inside:'+direct;
  else if(walkingPreview&&Object.hasOwn(homeRooms,stopAt))destination=stopAt;
  else if(walkingPreview&&(Object.hasOwn(labels,stopAt)&&!['ocean','sea'].includes(stopAt)||['tour','north'].includes(stopAt)))destination=stopAt;
  let upstairs=false,lit=true,area='',room,scenic,canGoHome=false,selected;
  const setHour=i=>driver?driver.day(i):newHour(i,new Date());
  const activities=islandDays({paper,reader,show,read,icon,visit,openBooks,islandData,signal});
  const breeze=seaBreeze($('#drift'),(x,y)=>{
    if(reader.open||hiding||indoors||body.classList.contains('crossing')||friend?.visible())return;
    if(!ready)return;
    return {hour,place:driver?.surface(x,y)||(indoors?'hearth':'home')};
  },signal);
  function search(){
    const {sea,ocean,...destinations}=labels;
    activities.search(entries,{...(fallback?{home:labels.home}:destinations),...homeRooms});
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
  const source={hearth:'hearth',loft:'loft',cafe:'tea-room',work:'ink-room',pier:'riverside-rooms',library:'riverside-rooms',light:'astral-rooms',camp:'astral-rooms',
    granary:'craft-rooms',silk:'craft-rooms',sunrise:'dawn-rooms',opera:'dawn-rooms'};
  function transition(fn,id){
    if(body.classList.contains('crossing'))return;
    if(driver?.state.tour){driver.state.tour=0;shortTrip.hidden=true}
    body.classList.add('crossing');driver?.halt();showTimes(false);toast.hidden=true;breeze.clear();radio.expand(false);
    effects?.stop();if(audio)gain.gain.setTargetAtTime(0,audio.currentTime,.048);
    const ms=matchMedia('(prefers-reduced-motion: reduce)').matches?0:220;
    const books=!fallback&&id==='library'?['selected-reader','selected-works'].map(load):[];
    Promise.all([new Promise(done=>setTimeout(done,ms)),!fallback&&source[id]&&load(source[id]),...books]).then(()=>{
      if(signal.aborted)return;
      fn();note(440,.25);note(659,.3,.13);
    }).catch(error=>{console.error(error);notify('这处场景未能载入，请再试一次。')})
      .finally(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
        const done=()=>body.classList.remove('crossing');
        if(signal.aborted)return;
        if(driver?.reveal)driver.reveal(done);else done();
      })));
  }
  const writing=$('#writing'),line=$('#lineNote'),noteKey='dirj-posthouse:window-note';
  let savedNote='',temporaryNote=false;
  function refreshNote(){
    if(!writing.hidden||temporaryNote)return;
    try{savedNote=line.value=localStorage.getItem(noteKey)||''}catch{}
    driver?.write(line.value);
  }
  // Keep one finished print. Decode only when the book is first needed.
  const printKey='dirj-posthouse:last-print';
  let lastPrint,mountedPrint;
  function seal(paper){
    effect('stamp');
    lastPrint=paper.toDataURL('image/webp',.91);
    try{localStorage.setItem(printKey,lastPrint)}
    catch{notify('这幅画会留在书房，直到关闭页面。');return}
    notify('已收进书房画册，回家翻书就能看到。');
  }
  function hangPrint(study){
    if(!study)return;
    if(lastPrint===undefined)try{lastPrint=localStorage.getItem(printKey)}catch{}
    if(lastPrint===mountedPrint||!/^data:image\/(webp|png);base64,/.test(lastPrint))return;
    const print=lastPrint,image=new Image();
    image.onload=()=>{if(print===lastPrint){study.collect(image);mountedPrint=print}};
    image.src=print;
  }
  function putAway(){
    if(writing.hidden){if(room?.reading){room.stow();driver.recenter()}return}
    // Closing an unchanged book must never overwrite a note from another tab.
    if(line.value!==savedNote||temporaryNote){
      try{
        if(line.value.trim())localStorage.setItem(noteKey,line.value);else localStorage.removeItem(noteKey);
        savedNote=line.value;temporaryNote=false;
      }catch{temporaryNote=true;notify('浏览器未允许保存，手记将临时留在书桌上。')}
    }
    writing.hidden=true;line.blur();room?.stow?.();driver?.recenter();
  }
  $('#putAway').onclick=putAway;
  line.oninput=()=>driver?.write(line.value);
  function setRoom(id){
    putAway();
    if(raining)rain(false);
    const on=!!id;
    room=driver?.inside(on,id);indoors=on;upstairs=id==='loft';area=id;near=null;scenic=null;canGoHome=false;
    body.classList.toggle('inside',on);$('#sea').style.cursor='';
    if(on)body.dataset.room=id;else delete body.dataset.room;
    floor.hidden=!Object.hasOwn(homeRooms,id);
    floor.innerHTML=icon(upstairs?'arrow-down':'arrow-up',16)+(upstairs?'下楼 · 书房':'上楼 · 阁楼');
    mountPins();
    if(upstairs){driver?.spin(radio.playing());driver?.lamp(lit)}
    if(id==='hearth'){
      prepareWeather();refreshNote();hangPrint(room);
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
    if(id===area||id&&!Object.hasOwn(rooms,id))return;
    if(fallback&&id&&!Object.hasOwn(homeRooms,id))return;
    transition(()=>setRoom(id),id);
  }
  function doorway(){
    if(indoors)return enter('');
    if(canGoHome||fallback)enter('hearth');
    else if(near)enter(near.id);
  }
  function visit(id,initial=false){
    if(!ready){destination=id;return}
    transition(()=>{
      const direct=id.startsWith('inside:');
      if(direct)id=id.slice(7);
      const home=Object.hasOwn(homeRooms,id),inside=home||direct&&!fallback;
      if(indoors)setRoom('');
      driver?.travel(home?'home':id);
      // Preserve authored postcard framing for scenic links and variant A.
      if(driver&&initial&&variant>0)driver.view(variant);
      else if(driver&&variant<0&&(home||id==='home'))driver.view(1);
      if(inside)setRoom(id);
      if(inside||id==='home')$('#hints').classList.remove('used');
      if(id==='beach'&&driver)notify('向前走进海里，变身虎鲸！');
      if(fallback&&!home&&id!=='home')notify('当前是静态预览，可以回家或阅读文章。');
    },id.startsWith('inside:')?id.slice(7):Object.hasOwn(homeRooms,id)?id:null);
  }
  let resumeRoom;
  function arrive(){
    if(destination){const id=destination;destination=null;visit(id,true)}
    else if(resumeRoom)enter(resumeRoom);
  }
  function pet(){
    driver?.pet();note(330,.32);note(392,.39,.17);
    notify(['它把头往你手心里蹭了蹭。','小橘翻了个身，又睡着了。','呼噜声比炉火还响。'][petCount++%3]);
  }
  const houseLabels={books:'翻书',desk:'写手记',window:'推窗',cat:'摸摸猫',tea:'听雨',vinyl:'听唱片',bed:'小憩',scope:'观星',lamp:'床头灯'};
  const symbolsBySpot={books:'book-open',desk:'notebook-pen',window:'cloud-sun',cat:'cat',tea:'droplets',vinyl:'music-2',bed:'bed',scope:'telescope',lamp:'sun'};
  const motifs={former:'home',cafe:'coffee',work:'palette',camp:'stars',light:'sun',library:'book-open',pier:'waves',granary:'rice',sunrise:'sunrise',opera:'music-2',silk:'layers'};
  const glimmers=$('#glimmers');
  function labelPin(b){
    const id=b.dataset.spot;
    const label=area==='hearth'&&id==='tea'&&raining?'停雨':room?.labels?.[id]||houseLabels[id]||id;
    if(b.lastElementChild.textContent===label)return;
    b.lastElementChild.textContent=label;b.setAttribute('aria-label',label);
  }
  function act(id,part){
    if(!indoors||!id||body.classList.contains('crossing'))return;
    if(id==='desk')refreshNote();else if(id!=='books'||!writing.hidden)putAway();
    if(driver?.interact(id,part)===false){notify('等笔停一停，再动手吧。');return}
    selected=id;
    if(id==='bells'||Object.hasOwn(northernStops,area))effect(id);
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
    const ids=room?Object.keys(room.spots):upstairs?['vinyl','bed']:['desk'];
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
  const rideText={car:'下车',fish:'上车',orca:'回岸'};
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
  function resume(){
    let saved=history.state?.exploration;
    if(saved){
      try{history.replaceState({...history.state,exploration:null},'')}catch{}
    }
    try{
      const raw=sessionStorage.getItem(returnKey);
      sessionStorage.removeItem(returnKey);
      if(!saved&&!params.search&&raw)saved=JSON.parse(raw);
    }catch{/* Storage may be unavailable or contain a partial write. */}
    if(!driver.restore(saved))return;
    destination=null;
    if(typeof saved.room==='string'&&Object.hasOwn(rooms,saved.room))resumeRoom=saved.room;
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
    raining=on;driver.rain(on);
    const b=$('[data-spot=tea]');b.setAttribute('aria-pressed',on);b.querySelector('span').textContent=on?'停雨':'听雨';b.setAttribute('aria-label',b.textContent);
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
      ['博客、搜索','B / Ctrl K'],['步行 · 按画面方向走','W A S D'],['开车 · 前进、倒车','W / S'],['开车 · 左转、右转','A / D'],['上车、下车、回岸','C'],['加速、跳跃','Shift / 空格'],['进屋、出门','F'],['在地点互动','E'],['全图、自动兜风','M'],['切换镜头','V 或 ← →'],
      ['步行第一、第三人称','I'],['进入、退出摄影','P / Esc 退出'],['摄影平移、升降','WASD / E、Q'],['第一人称、摄影触控','左侧移动 · 右侧转向'],
      ['环顾、拉近','拖动鼠标 / 滚轮'],['回家、隐藏界面','R / H'],['触屏移动','按住画面拖动']
    ].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p>走到建筑附近，点建筑或入口进门。室内可点物件、按数字互动，按 G 在家中换层。画坊里直接在纸上落笔。</p><p class="credit">步行角色：大肥鱼 © <a href="https://github.com/FromNextWorld/dafeiyu/tree/1966dae897d4c02ce2393d79867585b547501fe5" target="_blank" rel="noopener noreferrer">FromNextWorld</a> · 基础网格 <a href="https://www.meshy.ai/" target="_blank" rel="noopener noreferrer">Meshy</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>；按岛屿场景调整朝向与步幅。</p><p class="credit">海岛电台：《东方红》（钢琴曲）· 赵海洋。也可以切换到竹溪听风，或选择只在本机播放的音频。</p>`);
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
    if(indoors){if(room?.reading||!writing.hidden)putAway();else driver?.recenter();return}
    driver?.reset();$('#hints').classList.remove('used');note(392,.21);
  }
  $('#reset').onclick=reset;$('#jump').onpointerdown=e=>{e.preventDefault();driver?.jump()};
  function toggle(){hiding=!hiding;$('#hud').classList.toggle('faded',hiding);$('#hud').inert=hiding;$('#return').hidden=!hiding;showTimes(false);breeze.clear()}
  $('#return').onclick=toggle;
  const arrivals={former:'进故居',cafe:'进茶寮',work:'进画坊',camp:'进观星台',pier:'上观潮台',library:'入书亭',light:'登镇海塔',granary:'进粮仓',silk:'进织坊',sunrise:'登金楼',opera:'上戏台'};
  const outdoor={orange:'放纸鸢',rice:'惊起白鹭',wheel:'开闸汲水',bridge:'放河灯'};
  function openHere(){
    if(indoors)return act(selected||pins.firstElementChild?.dataset.spot);
    if(!near&&!scenic)return;
    if(driver.state.tour){driver.state.tour=0;shortTrip.hidden=true}
    if(scenic){driver.outdoor(scenic);return}
    enter(near.id);
  }
  bubble.onclick=openHere;
  const controls={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',ShiftLeft:'shift',ShiftRight:'shift',ArrowUp:'w',ArrowDown:'s'};
  const editing=target=>target.matches('input,textarea,select')||target.isContentEditable;
  document.addEventListener('focusin',e=>{if(editing(e.target)||e.target.closest('dialog'))driver?.halt()},{signal});
  addEventListener('keydown',e=>{
    if(reader.open||!ready||body.classList.contains('crossing')||e.isComposing)return;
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
    const action={KeyC:()=>driver?.ride(),KeyF:doorway,KeyG:()=>{if(indoors)floor.click()},KeyM:()=>{if(!indoors&&driver)activities.map(driver)},Space:()=>driver?.jump(),KeyV:()=>cycle(1),ArrowRight:()=>cycle(1),ArrowLeft:()=>cycle(-1),KeyE:openHere,KeyR:reset,KeyH:toggle,KeyB:fullList,Slash:e.shiftKey?guide:search}[k];
    if(action){e.preventDefault();showTimes(false);action()}
  },{signal});
  addEventListener('keyup',e=>{if(controls[e.code])driver?.key(controls[e.code],false)},{signal});
  const hud={day:newHour,view:select,seal,effect,used(){if(!$('#hints').classList.contains('used'))$('#hints').classList.add('used')},
    get reading(){return reader.open||friend.visible()||!!document.getElementById('riverside-reader')?.open},
    changed(form){note(form==='orca'?784:523);notify({car:'坐稳啦，出发！',fish:'在岸上散步',orca:'变成虎鲸啦！跳起来试试。'}[form])},
    shallows(){notify('再往岸上走两步，就能叫车啦。')},
    blocked(){notify('这里太挤了，换个宽敞的地方吧。')},
    joystick(s){
      stick.hidden=!s;if(!s)return;
      const r=Math.max(1,Math.hypot(s.u,s.v)/38);stick.style.left=s.x+'px';stick.style.top=s.y+'px';stick.firstElementChild.style.transform=`translate(${s.u/r}px,${s.v/r}px)`;
    },
    enter(id){if(!hiding)enter(id)},act(id,part){if(!hiding)act(id,part)},arrive(){notify(driver.state.x>0?'到了橘子洲头。按 E 放纸鸢。':'到了渔村茶寮。按 F 进屋喝茶。')},
    room(state,coords){
      for(let i=0;i<pins.children.length;i++){
        const button=pins.children[i],id=button.dataset.spot,p=coords[id],mark=glimmers.children[i];
        const off=!!room?.reading||Math.abs(p.x)>.99||Math.abs(p.y)>.92||p.z>1||id===selected&&button.classList.contains('touched');
        const opacity=off?'0':'1';
        if(mark.style.opacity!==opacity)mark.style.opacity=opacity;
        if(!off)mark.style.transform=`translate(${(p.x+1)*innerWidth/2}px,${(1-p.y)*innerHeight/2}px)`;
        labelPin(button);
      }
    },
    frame(state,item,angle,entry){
      if(!ready){
        ready=true;body.classList.remove('loading');
        arrive();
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
      const along=state.form!=='orca'&&scenicStop(state.x,state.z);
      scenic=outdoor[along]&&(!item||item.id==='pier'&&along==='bridge')?along:null;
      const location=scenic||item?.id==='light'&&'light'||item?.id==='library'&&Math.hypot(state.x-item.x,state.z-item.z)<3.1&&'library'||along||state.area;
      if(locationText.data!==labels[location])locationText.data=labels[location];
      if(door.hidden===!!entry)door.hidden=!entry;
      if(shortTrip.hidden===!!state.tour)shortTrip.hidden=!state.tour;
      // Keep the two actions in reach even when the doorway is behind the camera.
      if(bubble.hidden===!!(item||scenic))bubble.hidden=!item&&!scenic;
      if(!bubble.hidden){
        const text=scenic?outdoor[scenic]:arrivals[item.id];
        const label=bubble.lastElementChild.firstChild;
        if(label.data!==text)label.data=text;
      }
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
    arrive();
  }
  newHour(sunrise?1:0,new Date());
  const radio=recordDeck({icon,onSpin:on=>driver?.spin(on)});
  function stop(){driver?.halt();radio.expand(false);if(audio)gain.gain.setTargetAtTime(0,audio.currentTime,.05)}
  function leaveWorld(){
    putAway();stop();effects?.stop();friend.close();if(hiding)toggle();showTimes(false);breeze.clear();
    if(raining)rain(false);
    body.classList.remove('loading');
  }
  async function prepareWalker(path,three){
      const [{loadAvatar},response]=await Promise.all([
        three.then(()=>import(asset+'island-avatar.js')),fetch(path,{mode:'same-origin',signal})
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
      const files=['ground','posthouse','mailvan','shoal','print-light','villages','dawn-halls','north-court','former','dong-banks','outer-isles','cove','island-drive','tide-map'];
      const avatar=prepareWalker(canvas.dataset.walker,three);
      let model;
      const loadMonument=()=>model??=three.then(prepareMonument).catch(error=>{if(!signal.aborted)console.warn(error)});
      if(destination==='orange')loadMonument();
      const startup=new AbortController();
      const cancel=()=>startup.abort();
      signal.addEventListener('abort',cancel,{once:true});
      let walker,terrain;
      try{[walker,terrain]=await Promise.all([avatar,prepareGround(startup.signal),...files.map(load)])}
      catch(error){avatar.then(value=>value.dispose(),()=>{});throw error}
      finally{signal.removeEventListener('abort',cancel);startup.abort()}
      if(signal.aborted){walker.dispose();return}
      radar=tideMap({asset,host:$('#radar'),icon,signal,open:()=>activities.map(driver)});
      warmAudio();
      driver=driveIsland(THREE,canvas,hud,walker,loadMonument,terrain);
      mountQuality();
      // Choose the subject before the first draw so the van never flashes on a walking link.
      if(walkingPreview&&!destination)driver.startOnFoot();
      if(sunrise)driver.day(1);
      driver.view(variant<0?1:variant);
      resume();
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
