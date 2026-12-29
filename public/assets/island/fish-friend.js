function fishFriend({icon,entries,visit,read,stop,base,signal}){
  const $=q=>document.querySelector(q),pet=$('#buddy'),panel=$('#pond');
  let turn=0,asleep=false,care={love:0,meal:0};
  try{const record=JSON.parse(localStorage.getItem('dirj-pet'));if(record&&Number.isFinite(record.love)&&Number.isFinite(record.meal))care=record}catch{}
  panel.innerHTML=`<div class="pond-top"><img alt=""><div><strong>大肥鱼</strong><small></small></div><button id="closePond" aria-label="关闭聊天">${icon('x')}</button></div>
    <div id="care"><button id="stroke">${icon('heart',16)}摸摸</button><button id="snack">${icon('rice',16)}喂白饭</button><button id="nap"></button><span id="bond"></span></div>
    <div id="fishLog" role="log" aria-label="聊天记录"></div>
    <div id="prompts"><button id="suggest">推荐文章</button><button id="lead">带我去海边</button></div>
    <form id="chat"><input aria-label="和大肥鱼聊天" autocomplete="off" maxlength="1000" placeholder="问我文章、地点或玩法…"><button type="submit" title="发送" aria-label="发送">${icon('send',17)}</button></form>
    `;
  const log=$('#fishLog'),input=$('#chat input');
  function draw(){
    $('#bond').textContent='亲密度 '+care.love;
    $('.pond-top small').textContent='本地陪伴 · '+(asleep?'做着海里的梦':Date.now()-care.meal<180000?'饱饱的':'想吃白饭');
    $('#nap').innerHTML=icon(asleep?'sun':'moon',16)+(asleep?'叫醒':'小睡');
    pet.classList.toggle('sleeping',asleep);
    $('#lead').hidden=document.body.classList.contains('still');
  }
  function message(text,mine=false){
    const line=document.createElement('p');line.textContent=text;if(mine)line.className='mine';log.append(line);
    while(log.childElementCount>40)log.firstChild.remove();
    log.scrollTop=log.scrollHeight;return line;
  }
  function offer(e){const a=document.createElement('button');a.textContent='读一读 · '+e.title;a.onclick=()=>{close();read(e.id)};log.append(a);log.scrollTop=log.scrollHeight}
  function open(){
    $('.pond-top img').src=base+'media/whale-avatar.png';
    stop();panel.hidden=false;pet.setAttribute('aria-expanded','true');draw();
    if(!log.childElementCount)message('想找哪篇文章？告诉我一个词就行，比如「星空」或「摄影」。');
    log.scrollTop=log.scrollHeight;
  }
  function close(){panel.hidden=true;pet.setAttribute('aria-expanded','false')}
  pet.onclick=()=>panel.hidden?open():close();$('#closePond').onclick=close;
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!e.target.closest('#pond,#buddy,#askFish'))close()},{signal});
  function react(feed){
    asleep=false;
    const full=feed&&Date.now()-care.meal<180000;
    if(!full){care.love+=feed?3:1;if(feed)care.meal=Date.now();try{localStorage.setItem('dirj-pet',JSON.stringify(care))}catch{}}
    const reply=full?'吃饱啦，下一碗留到待会儿吧。':feed?'热乎乎的白饭！碗底最后一粒也吃掉啦。':['头发都被你揉乱啦。','轻一点，别压到我的呆毛呀。','再摸一下，就一下！'][care.love%3];
    draw();message(reply)
  }
  $('#snack').onclick=()=>react(true);$('#stroke').onclick=()=>react(false);
  $('#nap').onclick=()=>{asleep=!asleep;draw();message(asleep?'我眯一会儿。等你读到下一章再叫我吧。':'早呀！刚刚梦见自己变成虎鲸，游过了五座岛。')};
  $('#lead').onclick=()=>{asleep=false;draw();close();visit('beach')};
  $('#suggest').onclick=()=>{const e=entries[turn++%entries.length];message(e.summary);offer(e)};
  function local(text){
    if(/摸摸|摸头/.test(text))return react(false);
    if(/喂食|喂饭|吃虾|白饭/.test(text))return react(true);
    if(/虎鲸|开车|海边|下水|上车|玩法/.test(text)){
      message('去海边以后按住 W，入水我就变成虎鲸。上岸按 C 还能坐车！');return offer(entries.find(e=>e.id==='island-guide'));
    }
    const term=text.toLowerCase().replace(/想看|帮我|我想|找找|推荐|看看|有没有|关于|怎么|的文章|的文档|[？?。！!\s]/g,'');
    const found=term&&entries.find(e=>[e.title,e.category,...e.tags,e.body].join(' ').toLowerCase().includes(term));
    if(found){message(found.summary);offer(found)}else message('我能帮你找文章，试试说「摄影」「Canvas」或「Linux」。');
  }
  $('#chat').onsubmit=e=>{
    e.preventDefault();const text=input.value.trim();if(!text)return;
    asleep=false;draw();input.value='';message(text,true);local(text);
  };
  return {open,close,visible:()=>!panel.hidden};
}
