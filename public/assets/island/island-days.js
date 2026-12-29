// Display names are shared by the survey, the walking HUD and the album.
const northernStops={granary:'丰收粮仓',sunrise:'旭日金楼',opera:'红绸戏台',silk:'锦绣织坊'};
const islandLabels={terraces:'稻香梯田',village:'徽州水巷',former:'故居',orange:'橘子洲头',home:'大鱼之家',pier:'观潮台',cafe:'渔村茶寮',work:'潮汐画坊',camp:'松林观星台',beach:'海边',sea:'跨海长桥',ocean:'鲸游海域',rice:'稻香田',wheel:'水车埠',bridge:'听澜桥',library:'晴窗书亭',light:'镇海塔',...northernStops};
function scenicStop(x,z){
  if(Math.hypot(x+124,z+81)<9)return 'terraces';
  if(x<-27&&x>-56&&Math.abs(z-3.4)<10)return 'village';
  if(Math.hypot(x-130,z+85)<18)return 'orange';
  if(Math.hypot(x-7.42,z+16.3)<7.65)return 'light';
  if(Math.hypot(x+3.92,z-3.06)<3.1)return 'library';
  if(x>=26.5&&x<32&&z>-.2&&z<10.2)return 'beach';
  if(x>-.9&&x<7.25&&z<-7&&z>-13)return 'rice';
  if(x>7&&x<18.6&&Math.abs(z-1.1)<2.2)return x>10.4&&x<14.2&&z<=1.16?'wheel':'bridge';
}
function islandDays({paper,reader,show,read,icon,visit,openBooks,islandData,signal}){
  const {projects,prints,coverUrl}=islandData;
  // Editorial values appear in both text and double-quoted attributes.
  const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  function album(){
    show(`<h2>海岛相册</h2><div class="prints">${prints.map(({cover:file,title,place,time})=>`<button><img alt="" src="${escape(coverUrl(file))}"><span>${escape(title)}</span><small>${escape(place)} · ${escape(time)}</small></button>`).join('')}</div>`);
    paper.querySelectorAll('.prints button').forEach((b,i)=>b.onclick=()=>photo(i));
  }
  function photo(i){
    const {cover:file,title,place:stop,time,stop:id,summary:caption}=prints[i];
    show(`<div class="date">${icon('camera')} ${escape(stop)}　${escape(time)}</div><h1>${escape(title)}</h1><img class="print" src="${escape(coverUrl(file))}" alt="${escape(title)}">
      <div class="memory"><p>${escape(caption)}</p><button id="visitPhoto" class="primary" ${document.body.classList.contains('still')&&id!=='home'&&id!=='hearth'?'hidden':''}>去这里 ${icon('chevron-right',16)}</button></div>
      <div class="links"><button id="before">${icon('chevron-left')}上一张</button><button id="index">回到相册</button><button id="after">下一张${icon('chevron-right')}</button></div>`);
    paper.querySelector('#visitPhoto').onclick=()=>{reader.close();visit(id)};
    paper.querySelector('#before').onclick=()=>photo((i+prints.length-1)%prints.length);
    paper.querySelector('#after').onclick=()=>photo((i+1)%prints.length);paper.querySelector('#index').onclick=album;
  }

  function work(){
    show(`<h2>潮汐画坊 · 项目</h2>${projects.map(({cover,title:name,summary:line,tag:tech})=>`<button class="mail"><img src="${escape(coverUrl(cover))}" alt=""><span>${escape(name)}　<em>${escape(tech)}</em><small>${escape(line)}</small></span>${icon('chevron-right',16)}</button>`).join('')}`);
    paper.querySelectorAll('.mail').forEach((b,i)=>b.onclick=()=>read(projects[i].postId));
  }
  function search(entries,stops){
    const covers={home:'cove-4',hearth:'home-4',loft:'loft-3',beach:'visit-pier',library:'cove-1',light:'visit-rice'};
    const features={terraces:'农民、稻田、插秧、收割',village:'宏村、徽派、马头墙、长廊',former:'韶山、上屋场、毛泽东、故居',orange:'长沙、湘江、日出、橘树、纸鸢',hearth:'书架、手记、推窗、摸猫、听雨',loft:'唱片、音乐、观星、小憩',beach:'下水、游泳、虎鲸',cafe:'新茶、海盐咖啡',work:'潮汐工坊、书画、项目、毛笔作画',rice:'金色稻田、白鹭',wheel:'水车、竹筏、开闸',bridge:'石拱桥、江上风光、河灯',light:'灯塔、点灯',library:'毛泽东选集、毛选、读书、翻页',pier:'码头、喂鱼',camp:'观星台、北斗、星空'};
    Object.assign(features,{sunrise:'东方红、日出、升旗、晨钟、北线',opera:'开幕、锣鼓、戏曲、北线',granary:'稻田、梯田、农民、收获、谷物、碾米、北线',silk:'织布、丝绸、织机、北线'});
    const items=[
      {title:'毛泽东选集 · 四卷全文',cover:'visit-former',kind:'读书',fields:['毛选、159 篇、书签、续读'],go(){reader.close();openBooks()}},
      ...entries.map(({cover,title,body,summary,category,date,tags=[],id})=>({title,cover,kind:category==='文档'?'文档':'文章',fields:[category,...tags,date,summary,body],go:()=>read(id)})),
      ...projects.map(({cover,title,summary,tag,postId})=>({cover,title,kind:'项目',fields:[tag,summary],go:()=>read(postId)})),
      ...prints.map(({cover,title,place,time},i)=>({cover,title,kind:'相册',fields:[place,time],go:()=>photo(i)})),
      ...Object.entries(stops).map(([id,title])=>({title,cover:covers[id]||'visit-'+id,kind:'地点',fields:[features[id]||'地图','直达'],go(){reader.close();visit(id)}}))
    ];
    show(`<h2>搜一搜</h2><label class="finder">${icon('search')}<input type="search" placeholder="文章、相册、项目或地点" autocomplete="off" aria-label="搜索内容"></label>
      <div id="matches" role="status"></div><div id="results"></div>`);
    const input=paper.querySelector('input'),list=paper.querySelector('#results'),status=paper.querySelector('#matches');
    const norm=s=>s.normalize('NFKC').toLowerCase();
    let active=-1,rows=[];
    function select(i){
      if(!rows.length)return;
      list.children[active]?.classList.remove('chosen');active=(i+rows.length)%rows.length;
      const button=list.children[active];button.classList.add('chosen');button.scrollIntoView({block:'nearest'});
    }
    function update(){
      const terms=norm(input.value.trim()).split(/\s+/);
      rows=items.filter(({kind,title,fields})=>{
        const hay=norm([kind,title,...fields].join(' '));return terms.every(t=>hay.includes(t));
      }).sort((a,b)=>Number(norm(b.title).includes(terms[0]))-Number(norm(a.title).includes(terms[0])));
      active=-1;list.replaceChildren();list.scrollTop=0;
      status.textContent=!terms[0]?'全部内容':rows.length?`找到 ${rows.length} 条结果`:'没有找到，试试「海」或「摄影」。';
      for(const {title,cover,kind,fields,go} of rows){
        const button=document.createElement('button');button.className='mail';button.onclick=go;
        const detail=fields.find(s=>s&&terms.some(t=>norm(s).includes(t)))||fields[0];
        const at=Math.max(0,norm(detail).indexOf(terms.find(t=>norm(detail).includes(t))||'')-10);
        button.innerHTML=`<img loading="lazy" alt="" src="${escape(coverUrl(cover))}"><span>${escape(title)}<small></small></span>${icon('chevron-right',15)}`;
        button.querySelector('small').textContent=`${kind} · ${at?'…':''}${detail.slice(at)}`;
        list.append(button);
      }
    }
    input.oninput=update;input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Enter'){e.preventDefault();rows[Math.max(0,active)]?.go()}
      if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();select(e.key==='ArrowDown'?active+1:active===-1?rows.length-1:active-1)}
    };
    update();input.focus();
  }
  function map(driver){
    const {ink,marks,picture,position,arrow,closest}=tideSurvey(),s=driver.state;
    const {distance,stop}=closest(s.x,s.z),heading=-s.yaw;
    const along=s.form!=='orca'&&scenicStop(s.x,s.z);
    const bearing=['北','东北','东','东南','南','西南','西','西北'][(Math.round(heading*4/Math.PI)%8+8)%8];
    show(`<div class="map-head"><h2>山海图</h2><b class="seal">理想岛居</b><span>点选地名前往</span></div>
      <div class="chart ink-chart"><canvas role="img" aria-label="东字形江洲山海图"></canvas>
      <svg class="luopan" viewBox="-20 -20 40 40" aria-label="罗盘：北">
        <circle r="19" fill="#fdf1ce" fill-opacity=".9" stroke="#785d33" stroke-width=".4"/>
        <circle r="17.9" stroke="#b9955c" stroke-width=".4" fill="none"/>
        ${Array.from({length:32},(_,i)=>`<path d="M0-11V-9.6" transform="rotate(${i*11.25})" stroke="#785d33" stroke-width=".35"/>`).join('')}
        ${['北','东','南','西'].map((t,i)=>`<g transform="rotate(${i*90})"><path fill="${i?'#193e3b':'#b63e28'}" d="M0-11L2 0H-2Z"/><path fill="#d6af70" d="M0-11L2 0H0Z"/><text transform="translate(0 -14.4) rotate(${-i*90})" fill="${i?'#193e3b':'#b63e28'}" y="1.9" text-anchor="middle" font-size="5.6" font-weight="700">${t}</text></g>`).join('')}
        <circle r="2" fill="#193e3b" stroke="#d6af70" stroke-width=".6"/>
      </svg>
      <span class="bay">稻香浦</span><span class="strait">湘江</span><span class="sunrise">东岸日出</span>
      ${marks.map(([id,label,x,z])=>id==='light'?`<button class="beacon" data-stop="light" style="${position(x,z)}">${picture(id)}<b>${label}</b></button>`:
        `<button style="${position(x,z)}" data-stop="${id}"><b>${label}</b>${picture(id)}</button>`).join('')}
      <i class="you" aria-label="当前位置" style="${position(s.x,s.z)};rotate:${heading}rad">${arrow}</i></div>
      <div class="chart-key"><strong style="--heading:${heading}rad">${arrow}${along?islandLabels[along]:distance<16?stop[1]+'附近':'最近：'+stop[1]} · 朝${bearing}</strong><nav aria-label="沿途风景"><button data-stop="library">书亭</button><button data-stop="rice">稻田</button><button data-stop="terraces">梯田</button><button data-stop="village">水巷</button><button data-stop="wheel">水车</button><button data-stop="bridge">石桥</button></nav></div>
      <div class="links"><button data-stop="beach" aria-label="去海边 · 变虎鲸">${icon('waves',16)}去海边</button><button data-stop="tour">${icon('car',16)}自动兜风</button><button data-stop="north" class="primary" title="自动兜风 · 织坊、金楼、粮仓、戏台、橘子洲头">${icon('sunrise',16)}北线巡游</button></div>`);
    const canvas=paper.querySelector('.ink-chart canvas'),atlas=document.querySelector('.tide-sheet canvas');
    if(atlas?.hasAttribute('data-inked')){canvas.width=atlas.width;canvas.height=atlas.height;canvas.getContext('2d').drawImage(atlas,0,0)}
    else ink(canvas);
    paper.querySelectorAll('[data-stop]').forEach(b=>b.onclick=()=>{reader.close();visit(b.dataset.stop)});
    const atlasLife=new AbortController();
    const close=()=>atlasLife.abort();
    reader.addEventListener('close',close,{once:true,signal:atlasLife.signal});
    signal.addEventListener('abort',close,{once:true,signal:atlasLife.signal});
    window.bindAtlas(paper.querySelector('.ink-chart'),atlasLife.signal);
  }
  return {map,work,album,search};
}
