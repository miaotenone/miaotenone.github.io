// Display names are shared by the survey, the walking HUD and the album.
const islandLabels={home:'大鱼之家',orange:'橘子洲头',terraces:'红河哈尼梯田',former:'故居',pagoda:'延安宝塔',beach:'海边',ocean:'鲸游海域'};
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
    show(`<h2>个人项目</h2>${projects.map(({cover,title:name,summary:line,tag:tech})=>`<button class="mail"><img src="${escape(coverUrl(cover))}" alt=""><span>${escape(name)}　<em>${escape(tech)}</em><small>${escape(line)}</small></span>${icon('chevron-right',16)}</button>`).join('')}`);
    paper.querySelectorAll('.mail').forEach((b,i)=>b.onclick=()=>read(projects[i].postId));
  }
  function search(entries,stops){
    const covers={sunset:'visit-pier',home:'cove-4',hearth:'home-4',loft:'loft-3'};
    const features={
      home:'徽派小院、马头墙、南门、回家',hall:'月沼、天井、庭院、长廊',bike:'自行车、骑车、骑行、车架',dock:'码头、划船、乘舟',
      hearth:'书桌、手记、画册、推窗、摸猫、陪小橘、逗猫棒',loft:'唱片、电台、床头灯、小憩',cafe:'龙井绿茶、沏茶、倒茶、手冲咖啡',work:'毛笔作画、宣纸、钤印、画册',
      library:'毛泽东选集、毛选、阅读、书架',sunset:'观潮、潮位、涨潮、退潮、日落、晚霞',camp:'望远镜、北斗七星、星空',
      terraces:'云南、元阳、农民、稻田、世界文化遗产',former:'韶山、上屋场、毛泽东、故居',orange:'湘江、日出、橘树、雕塑',
      pagoda:'陕西、宝塔山、延安、陕北、砖塔',beach:'下水、游泳、虎鲸、桂林山水、峰林、倒影'
    };
    const items=[
      {title:'毛泽东选集 · 四卷全文',cover:'visit-library',kind:'读书',fields:['毛选、159 篇、书签、续读'],go(){reader.close();openBooks()}},
      ...entries.map(({cover,title,body,summary,category,date,tags=[],id})=>({title,cover,kind:category==='文档'?'文档':'文章',fields:[category,...tags,date,summary],body,go:()=>read(id)})),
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
      // Enter opens the first result. Prefer a named activity to a passing
      // mention in the guide, keeping the full text searchable below it.
      const matches=text=>terms.every(t=>text.includes(t)),mentions=[];
      rows=[];
      for(const item of items){
        const meta=norm([item.kind,item.title,...item.fields].join(' '));
        if(matches(meta))rows.push(item);
        else if(item.body&&matches(meta+' '+norm(item.body)))mentions.push(item);
      }
      rows.sort((a,b)=>Number(norm(b.title).includes(terms[0]))-Number(norm(a.title).includes(terms[0])));
      rows.push(...mentions);
      active=-1;list.replaceChildren();list.scrollTop=0;
      status.textContent=!terms[0]?'全部内容':rows.length?`找到 ${rows.length} 条结果`:'没有找到，试试「海」或「摄影」。';
      for(const {title,cover,kind,fields,body,go} of rows){
        const button=document.createElement('button');button.className='mail';button.onclick=go;
        const detail=[...fields,body].find(s=>s&&terms.some(t=>norm(s).includes(t)))||fields[0];
        const at=Math.max(0,norm(detail).indexOf(terms.find(t=>norm(detail).includes(t))||'')-10);
        // CSS ellipsis alone still leaves the whole article in the button name.
        const preview=detail.slice(at).replace(/^(.{96}).+$/su,'$1…');
        button.innerHTML=`<img loading="lazy" alt="" src="${escape(coverUrl(cover))}"><span>${escape(title)}<small></small></span>${icon('chevron-right',15)}`;
        button.querySelector('small').textContent=`${kind} · ${at?'…':''}${preview}`;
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
  return {work,album,search};
}
