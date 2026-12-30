// 湖心驿站 · 江南水居. Local metres; the lane is in the +Z direction.
window.posthouse = function (T) {
  'use strict';
  const root = new T.Group();
  root.name = '湖心驿站';
  const { PI, sin, cos, abs, pow, max } = Math, tau = 2 * PI, sides = [-1, 1];
  const doorX = 1.65, doorZ = 1.48; // studio (-5.3,-3.2) → entry (-3.65,-1.72)
  const ink = 0x182830, slate = 0x344e55, ash = 0x778488, white = 0xfffdf4;
  const dark = 0x38241f, elm = 0x683a27, pear = 0x945232, wax = 0xc0814b;
  const jade = 0x1c4542, glaze = 0x357069, gold = 0xd6ab62, bronze = 0x985c28;
  const silk = 0xc33822, stone = 0xb1b1a4;
  let seed = 234;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pick = list => list[Math.floor(rand() * list.length)];
  const seq = (length, fn) => Array.from({ length }, (_, i) => fn(i));

  // Opaque, vertex-coloured finishes also allow the island's view-space cutaway
  // to pass through the mapped surfaces, including the writing on the sign.
  function texture(w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    draw(canvas.getContext('2d'), w, h);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  }
  const wash = texture(512, 512, (g,w,h) => {
    // 粉墙: lime wash over brick, read through its own tooth. Everything here is
    // tangent to the 1.9 m repeat, so the wall never shows a tile seam; the
    // tone breaks softly, 宣纸 fibre runs through it, and lichen settles in the
    // damp zone.
    g.fillStyle = '#fffdf9'; g.fillRect(0,0,w,h);
    const wrap = (x,y,draw) => {
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
        const px = x + a*w, py = y + b*h;
        if (px < -280 || px > w+280 || py < -280 || py > h+280) continue;
        draw(px,py);
      }
    };
    for (let i = 0; i < 64; i++) {
      const x = rand()*w, y = rand()*h, r = 44 + 170*rand(), warm = rand() < .62;
      const stain = `rgba(${warm ? '201,190,165' : '135,159,154'},${.045 + .13*rand()})`;
      wrap(x,y,(px,py) => {
        const rg = g.createRadialGradient(px,py,0,px,py,r);
        rg.addColorStop(0, stain); rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(px,py,r,0,Math.PI*2); g.fill();
      });
    }
    // 宣纸纤维: the short dragged strands a trowel leaves in lime.
    g.lineWidth = 1;
    for (let i = 0; i < 2200; i++) {
      const x = rand()*w, y = rand()*h, l = 3 + 13*rand();
      g.strokeStyle = `rgba(${rand() < .5 ? '118,114,101' : '255,253,246'},${.035 + .06*rand()})`;
      g.beginPath(); g.moveTo(x,y); g.lineTo(x+l,y+(rand()-.5)*1.4); g.stroke();
    }
    // 苔痕: lichen freckles, denser and darker low down.
    for (let i = 0; i < 460; i++) {
      const damp = rand() < .45, y = damp ? h*(.55 + rand()*.45) : rand()*h;
      const x = rand()*w, r = .7 + 2.1*rand();
      g.fillStyle = `rgba(${rand() < .72 ? '101,114,90' : '134,128,105'},${.04 + .11*rand()})`;
      wrap(x,y,(px,py) => { g.beginPath(); g.arc(px,py,r,0,Math.PI*2); g.fill(); });
    }
  });
  // A fine matte tooth for the bump slot: lime is not a mirror, and the single
  // directional key otherwise slides over the wall as a flat gradient.
  const tooth = texture(256, 256, (g,w,h) => {
    g.fillStyle = '#808080'; g.fillRect(0,0,w,h);
    for (let i = 0; i < 9000; i++) {
      const v = 118 + Math.floor(rand()*24);
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rand()*w,rand()*h,1,1);
    }
    for (let i = 0; i < 380; i++) {
      const v = 112 + Math.floor(rand()*34), l = 6 + 34*rand();
      g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(rand()*w,rand()*h,l,1);
    }
  });
  const grain = texture(256, 512, (g,w,h) => {
    g.fillStyle = '#f3ebe1'; g.fillRect(0,0,w,h);
    for (let i = 0; i < 680; i++) {
      const x = rand()*w, y = rand()*h, length = 16 + 200*rand();
      g.strokeStyle = pick(['#56261456','#4c261936','#fffddd98']);
      g.lineWidth = .7 + rand()*3.5;
      g.beginPath(); g.moveTo(x,y);
      g.bezierCurveTo(x+3,y-length*.35,x-4,y-length*.55,x,y-length); g.stroke();
    }
  });
  // Quarried granite and the chipped edges of the brickwork share this tooth.
  const granite = texture(256,256,(g,w,h)=>{
    g.fillStyle='#ecece8'; g.fillRect(0,0,w,h);
    for (let i=0;i<3100;i++) {
      const d=.6+rand()*rand()*4;
      g.fillStyle=pick(['#232f373d','#524e3e38','#ffffffe0','#8a917b50']);
      g.fillRect(w*rand(),h*rand(),d*1.9,d);
    }
    for (let i=0;i<42;i++) {
      const x=w*rand(),y=h*rand(),r=rand()*38+10;
      const rg=g.createRadialGradient(x,y,0,x,y,r);
      rg.addColorStop(0,'#303e472c');rg.addColorStop(1,'#303e4700');
      g.fillStyle=rg;g.fillRect(x-r,y-r,2*r,2*r);
    }
  });
  // One continuous pane per opening. The same paper filters the inner light,
  // keeping the bamboo silhouettes and the darker pasted edges after sunset.
  const ricePaper = texture(512,512,(g,w,h)=>{
    const glow=g.createRadialGradient(279,292,15,256,253,336);
    glow.addColorStop(0,'#fffee9'); glow.addColorStop(.54,'#ffedc7');glow.addColorStop(1,'#ce8c5f');
    g.fillStyle=glow;g.fillRect(0,0,w,h);
    g.filter='blur(3px)';
    g.fillStyle='#392c1d70';g.strokeStyle='#392c1d80';
    for (const [x,y,k] of [[54,50,.79],[150,205,1],[428,308,.64]]) {
      g.save();g.translate(x,y);g.scale(x>300?-k:k,k);
      g.beginPath();g.moveTo(-115,524);g.quadraticCurveTo(88,35,0,-75);g.lineWidth=9;g.stroke();
      for (let j=0;j<4;j++) {
        g.save();g.translate(24-j*3,j*72);g.scale(j%2?-1:1,1);g.rotate(-.63+.15*j);
        g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(54,-52,150,-14);g.lineWidth=4;g.stroke();
        for (let i=0;i<6;i++) {
          g.save();g.translate(44+i*18,-22);g.rotate(i%2?.94-i*.062:-1.14+i*.15);
          g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(54,-23,110,15);g.quadraticCurveTo(51,2,0,0);g.fill();g.restore();
        }
        g.restore();
      }
      g.restore();
    }
    g.filter='none';
    for(let i=0;i<1400;i++) {
      g.fillStyle=i%2?'#ffecc657':'#8c532f24';g.fillRect(rand()*w,rand()*h,2+rand()*14,1.4);
    }
  });
  const batches = [];
  function finish(name, options = {}, cast = true) {
    const mat = new T.MeshStandardMaterial({ name, vertexColors:true, roughness:.84, ...options });
    const b = { mat, cast, position:[], normal:[], color:[], uv:[], index:[] };
    batches.push(b);
    return b;
  }
  const plaster = finish('粉墙', { map:wash, bumpMap:tooth, bumpScale:.014, color:new T.Color(1.32,1.34,1.33) });
  const wood = finish('榆木', { map:grain, roughness:.67 });
  const masonry = finish('青石与砖雕', {map:granite, bumpMap:granite,bumpScale:.009});
  const tile = finish('小青瓦', { roughness:.48 });
  const metal = finish('铜饰', { roughness:.34, metalness:.25, emissive:0x81450e }, false);
  const paper = finish('窗纸', { map:ricePaper,emissiveMap:ricePaper,emissive:0xffbf75 }, false);
  const lantern = finish('灯笼', { emissive:0xff4614, roughness:.64 }, false);
  const trim = finish('细木与花草', {}, false);
  const sign = finish(root.name + ' · 匾额', { emissive:0xffeed5 }, false);

  // Bake the hall, cross wing, and joinery in local frames; one draw per finish.
  let frame = new T.Matrix4();
  function at(x,y,z,yaw,draw,pitch = 0,roll = 0) {
    const parent = frame;
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    frame = parent.clone().multiply(m.setPosition(x,y,z));
    draw();
    frame = parent;
  }
  const p = new T.Vector3(), n = new T.Vector3(), c = new T.Color();
  function put(b,col,g,x = 0,y = 0,z = 0,shade,across = false) {
    const { position, normal, uv } = g.attributes, start = b.position.length / 3;
    c.set(col);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position,i); n.fromBufferAttribute(normal,i);
      const k = shade ? shade(p,i) : 1;
      if (b === sign || b === paper) b.uv.push(uv.getX(i),uv.getY(i));
      else if (b.mat.map) {
        const u = abs(n.x) > .7 ? p.z+z : p.x+x, v = abs(n.y) > .7 ? p.z+z : p.y+y;
        if (b === plaster) b.uv.push(u*.52,v*.52);
        else if (b === masonry) b.uv.push(u*.91,v*.91);
        else if (across) b.uv.push(v*1.3,u*.56);
        else b.uv.push(u*1.3,v*.56);
      }
      p.set(p.x+x,p.y+y,p.z+z).applyMatrix4(frame); n.transformDirection(frame);
      b.position.push(p.x,p.y,p.z); b.normal.push(n.x,n.y,n.z);
      b.color.push(c.r*k,c.g*k,c.b*k);
    }
    if (g.index) for (const i of g.index.array) b.index.push(start+i);
    else for (let i=0; i<position.count; i++) b.index.push(start+i);
  }
  const cube = new T.BoxGeometry(), unit = cube.attributes.position.clone();
  function box(b,col,x,y,z,w,h,d,shade) {
    const a = cube.attributes.position;
    for (let i=0; i<a.count; i++) a.setXYZ(i,unit.getX(i)*w,unit.getY(i)*h,unit.getZ(i)*d);
    put(b,col,cube,x,y,z,shade,w>h);
  }
  function drum(b,col,x,y,z,r,h,top = r,segments = 12) {
    put(b,col,new T.CylinderGeometry(top,r,h,segments),x,y,z);
  }
  function disc(b,col,x,y,z,r,d,segments = 12) {
    put(b,col,new T.CylinderGeometry(r,r,d,segments).rotateX(PI/2),x,y,z);
  }
  function ring(b,col,x,y,z,r,wire,segments = 24) {
    put(b,col,new T.TorusGeometry(r,wire,6,segments),x,y,z);
  }
  function cut(b,col,path,z,depth,bevel = 0) {
    const shape = new T.Shape(path.map(([x,y])=>new T.Vector2(x,y)));
    put(b,col,new T.ExtrudeGeometry(shape,{ depth, bevelEnabled:!!bevel,
      bevelSize:bevel, bevelThickness:bevel, bevelSegments:1 }),0,0,z);
  }
  function grid(b,col,cols,rows,point,reverse = false,shade) {
    const positions = [], indices = [];
    for (let j=0; j<=rows; j++) for (let i=0; i<=cols; i++) {
      positions.push(...point(i,j));
      if (!i || !j) continue;
      const a = j*(cols+1)+i, k = a-cols-1;
      if (reverse) indices.push(k-1,a-1,k,k,a-1,a);
      else indices.push(k-1,k,a-1,k,a,a-1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setIndex(indices); g.computeVertexNormals();
    put(b,col,g,0,0,0,shade);
  }
  function pipe(b,col,path,r,steps = 12) {
    const line = new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)));
    put(b,col,new T.TubeGeometry(line,steps,r,6));
  }

  // The same concave section serves the big roof, low wing and projecting waist
  // eave. Each course alternates a shallow pan and rolled cover, with an exposed lip.
  function slope(half,run,low,rise,lift,rows) {
    const count = Math.round(2*half/.234), cols = count*8;
    const offsets = [0,.18,.295,.35,.5,.65,.705,.82];
    const profile = [0,.008,.027,.063,.083,.063,.027,.008];
    const edge = u => pow(max(0,(abs(u)-.48)/.52),2.55);
    const shelter = run>.5;
    function point(u,v,dy = 0) {
      const tip = edge(u)*v*v*v;
      return [u*(half+(shelter?.2:.076)*tip),low+rise*(1-v)*(1-.7*v)+lift*tip+dy,run*v+.094*tip];
    }
    // A rolled barge tile keeps water off the plaster. The lime bed peeks
    // through between round cover ends and pointed, overlapping drip tiles.
    grid(wood,dark,count,rows,(i,j)=>point(i*2/count-1,j/rows,-.155));
    for (const s of sides) {
      grid(wood,elm,rows,1,(i,j)=>point(s,i/rows,.025-.18*j),s<0);
      pipe(tile,slate,seq(rows+1,i=>point(s,i/rows,.043)),.069,rows+2);
    }
    function fascia(batch,col,y,h,depth) {
      grid(batch,col,count,1,(i,j)=>{
        const p=point(i*2/count-1,1,y-h*j);p[2]+=depth;return p;
      },true);
    }
    fascia(wood,elm,.033,.195,0);
    fascia(trim,0xbdbba6,.026,.091,.006);
    fascia(trim,jade,-.079,.072,.009);
    fascia(trim,wax,-.126,.022,.014);
    const boss=new T.CircleGeometry(.039,9);
    for (let i=0; i<count; i++) {
      const u = (i+.5)*2/count-1;
      const [x,y,z] = point(u,1);
      disc(tile,0x243c46,x,y+.044,z+.017,.078,.083,9);
      put(trim,0x546f74,boss,x,y+.044,z+.06);
      if(i) {
        const [u,v,w]=point(i*2/count-1,1);
        grid(tile,slate,1,1,(a,b)=>[u+(a-.5)*(b?.025:.198),v+.03-.135*b,w+.045-.012*b],true);
      }
      if (shelter && i%2===0) {
        box(wood,pear,x,y-.154,z-.256,.134,.109,.452);
        box(trim,wax,x,y-.168,z-.031,.103,.065,.012);
      }
    }
    for (let j=0; j<rows; j++) {
      const tones = seq(count+1,()=>.76+.41*rand());
      grid(tile,0x435d67,cols,2,(i,k)=>{
        const u = (Math.floor(i/8)+offsets[i%8])*2/count-1;
        return point(u,(j+(k ? 1 : 0))/rows,profile[i%8]+[0,.036,-.012][k]);
      },true,(_,i)=>{
        const a = i%(cols+1), tone = tones[Math.floor(a/8)];
        return tone*[.54,.73,.56,1.05,1.87,.91,.55,.69][a%8]*[.66,1.31,.37][Math.floor(i/(cols+1))];
      });
    }
  }

  // 墀头砖雕：分层出挑的石枭、回纹和浅浮雕梅花。
  function brickFlower(x,y,z,w) {
    const k=w/.54;
    box(masonry,ash,x,y,z,w,.342*k,.068);
    box(masonry,slate,x,y,z+.037,w-.045,.302*k,.024);
    for(const s of sides){
      box(masonry,stone,x,y+s*.16*k,z+.061,w+.033,.035,.046);
      box(masonry,ash,x+s*w*.414,y,z+.061,.031,.31*k,.04);
      for(const t of sides){
        box(trim,ash,x+s*w*.322,y+t*.085*k,z+.067,w*.15,.025,.03);
        box(trim,ash,x+s*w*.26,y+t*.056*k,z+.067,.022,.078*k,.03);
      }
    }
    for(let i=0;i<5;i++)disc(masonry,stone,x+.076*k*sin(i*tau/5),y+.076*k*cos(i*tau/5),z+.064,.052*k,.045,8);
    disc(masonry,ash,x,y,z+.091,.044*k,.031,8);
  }
  // 马头墙: a solid stepped gable. Each ledge has its own projecting brick
  // courses, pitched coping and lifted end tiles, including the low outer steps.
  function gable(depth,low,rise) {
    const a=depth*.39, b=depth*.82, end=depth+.43;
    const high=low+rise+.36, mid=low+rise*.75+.135, last=low+rise*.36+.145;
    const outline=[[0,high],[a,high],[a,mid],[b,mid],[b,last],[end,last],
      [end,low+.05],[depth+.23,low-.025],[depth+.23,low-.18],[depth,low-.18],[depth,.47]];
    cut(plaster,white,[...outline,...outline.slice(1).reverse().map(([x,y])=>[-x,y])],-.117,.234);
    function cap(left,right,y,outer) {
      const w = abs(right-left), x = (left+right)/2;
      box(masonry,ash,x,y-.082,0,w+.042,.064,.27);
      box(masonry,0xe5dfce,x,y-.024,0,w+.098,.058,.33);
      box(masonry,ink,x,y+.039,0,w+.144,.091,.38);
      const lip = (u,v) => {
        const tip = pow(max(0,(abs(u)-.42)/.58),2);
        const lift = outer && u*outer<0 ? 0 : tip;
        return [x+u*(w/2+.125), y+.125+.132*lift-.076*abs(v), .25*v];
      };
      grid(tile,slate,10,2,(i,j)=>lip(i/5-1,j-1),true);
      for (const s of sides) {
        pipe(tile,ink,seq(9,i=>lip(i/4-1,s)),.028,8);
        if (!outer || s===outer) {
          const dx=x+s*(w/2+.085);
          // 鹊尾: a curved tile return rather than square chimney-like blocks.
          const end=[[0,-.095],[.087,-.02],[.162,.22],[.192,.317],[.058,.244],[-.124,.175],[-.13,.015]];
          cut(masonry,slate,end.map(([u,v])=>[dx+u*s,y+v]),-.092,.184);
          for(const z of sides)pipe(tile,ink,[[dx-.18*s,y+.145,.113*z],[dx+.046*s,y+.202,.113*z],[dx+.19*s,y+.333,.113*z]],.036,5);
          disc(trim,ash,dx+.017*s,y+.104,.099,.049,.027,8);
        }
      }
      pipe(tile,ink,seq(9,i=>lip(i/4-1,0)),.039,8);
    }
    cap(-a,a,high,0);
    for (const s of sides) {
      cap(a*s,b*s,mid,s);
      cap(b*s,end*s,last,s);
      brickFlower(s*(end-.282),last-.304,.124,.466);
      brickFlower(s*(b-.31),mid-.315,.124,.508);
      brickFlower(s*(a-.292),high-.314,.124,.478);
      for(let j=0;j<3;j++)box(masonry,j===1?stone:ash,s*(end-.22-.039*j),last-.526-.068*j,.104,.47+.077*j,.062,.113);
    }
  }
  function hall(half,depth,low,rise,run) {
    // Stop the wall and projecting beam inside the sloping tile bed.
    const v=depth/run, h=low+rise*(1-v)*(1-.7*v)-.045;
    box(plaster,white,0,(h+.48)/2,0,2*half-.16,h-.48,2*depth);
    box(masonry,0x424e50,0,.25,0,2*half+.29,.50,2*depth+.08);
    box(masonry,stone,0,.505,0,2*half+.34,.095,2*depth+.136);
    for (const s of sides) {
      at(s*half,0,0,s*PI/2,()=>{
        gable(depth,low,rise);
        dado(depth,.117);
      });
      at(0,0,0,s>0 ? 0 : PI,()=>{
        slope(half-.052,run,low,rise,.354,9);
        dado(half+.153,depth);
        box(wood,dark,0,h-.206,depth+.072,2*half-.17,.196,.235);
        box(wood,elm,0,h-.106,depth+.06,2*half-.17,.121,.196);
      });
    }
    const ridge=low+rise;
    box(tile,ink,0,ridge+.04,0,2*half,.162,.175);
    for (const [dy,r,col] of [[.07,.043,ash],[.15,.084,slate]])
      pipe(tile,col,seq(15,i=>[half*(i/7-1),ridge+dy+.146*pow(i/7-1,4),0]),r,18);
    for (const s of sides)box(masonry,ash,s*(half-.22),ridge+.16,0,.116,.28,.232);
  }
  // 青砖勒脚: staggered courses tied into the granite foot of each wall.
  function dado(half,z) {
    const width=2*half,n=Math.round(width/.52),pitch=width/n;
    box(masonry,0x5a6862,0,.68,z+.013,width,.364,.033);
    for(let j=0;j<2;j++)for(let i=0;i<n+j;i++) {
      const l=max(-half,-half+(i-.5*j)*pitch),r=Math.min(half,-half+(i+1-.5*j)*pitch);
      box(masonry,pick([0x737e80,0x879291,0x9a9c95,0x858c87]),(l+r)/2,.626+j*.148,z+.036,r-l-.014,.135,.034);
    }
    box(masonry,stone,0,.864,z+.04,width+.04,.061,.113);
    box(masonry,0x67777b,0,.91,z+.018,width,.04,.067);
  }
  at(doorX,0,-.6,0,()=>hall(2.25,1.91,5.25,1.43,2.79));
  at(-2.32,0,-.24,-PI/2,()=>hall(2.04,1.63,3.08,1.12,2.02));

  // Straight lattice leaves with interlocking end bars (步步锦). Dark reveals
  // and deeper sills keep the geometric pattern readable from across the lane.
  function windowBay(x,y,z,w,h,leaves) {
    at(x,y,z,0,()=>{
      box(wood,dark,0,0,.031,w+.211,h+.18,.096);
      const pitch=w/leaves;
      box(paper,pick([0xffedca,0xffeac9,0xffdfb3]),0,0,.086,w,h,.034);
      for (let i=0; i<leaves; i++) {
        const u=(i+.5)*pitch-w/2;
        const k=(i%2?1:-1);
        for (const s of sides) {
          box(trim,elm,u+s*pitch*.258,0,.123,.03,h,.04);
          box(trim,dark,u,s*h*.302,.132,pitch,.044,.054);
          box(trim,elm,u+s*k*pitch*.122,s*h*.401,.128,pitch*.739,.034,.042);
          box(trim,elm,u,s*h*.353,.129,.033,h*.103,.046);
        }
        // Staggered lattice: open central fields let the leaf shadows read.
        if (h>.84) {
          diamond(u,0,.149,pitch*.352,.029,elm);
          for(const s of sides)box(trim,elm,u,s*h*.207,.136,.032,h*.195,.05);
        }
      }
      for (let i=0; i<=leaves; i++) {
        const px=i*pitch-w/2;
        box(wood,dark,px,0,.13,.075,h+.08,.09);
        box(trim,i%2?pear:jade,px,0,.179,.044,h+.05,.014);
      }
      for (const s of sides) {
        box(wood,elm,0,s*(h/2+.034),.117,w+.181,.095,.155);
        box(trim,wax,0,s*(h/2+.024),.201,w+.157,.019,.016);
        box(wood,elm,s*(w/2+.081),0,.092,.084,h+.05,.143);
        box(wood,pear,s*(w/2-.092),-h/2-.2,.113,.126,.155,.184);
      }
      box(wood,dark,0,-h/2-.114,.11,w+.314,.09,.276);
      box(trim,glaze,0,-h/2-.1,.252,w+.325,.044,.019);
    });
  }
  function diamond(x,y,z,size,thickness,col) {
    at(x,y,z,0,()=>{
      for (const s of sides) {
        box(trim,col,s*size/2,0,0,thickness,size,.035);
        box(trim,col,0,s*size/2,0,size+thickness,thickness,.036);
      }
    },0,PI/4);
  }
  function vent(y,r) {
    disc(masonry,ash,0,y,.038,r,.081,8);
    disc(masonry,ink,0,y,.086,r*.812,.024,8);
    ring(trim,0xa5aaa0,0,y,.095,r*.886,.025,8);
    for (let i=0;i<4;i++) at(0,y,.107,0,()=>{
      box(trim,slate,0,r*.41,0,.055,r*.69,.03);
      box(trim,ash,r*.4,r*.4,0,r*.266,r*.266,.032);
    },0,i*PI/2);
    diamond(0,y,.132,r*.64,.048,ash);
    disc(metal,bronze,0,y,.137,r*.183,.016,8);
  }
  // 月洞窗: five scalloped petals cut into a continuous round lattice. The
  // twin outer hoops are tied to the bloom by short, gilded radial tenons.
  at(-2.32,2.015,1.917,0,()=>{
    disc(masonry,0x74807f,0,0,.018,1.064,.092,48);
    disc(wood,dark,0,0,.066,1.015,.098,48);
    disc(paper,0xffebc2,0,0,.115,.888,.026,48);
    ring(trim,jade,0,0,.131,.946,.083,48);
    ring(metal,gold,0,0,.21,.942,.014,48);
    ring(trim,wax,0,0,.165,.871,.018,48);
    ring(trim,dark,0,0,.154,.727,.032,40);
    for(let i=0;i<5;i++)at(0,0,0,0,()=>{
      pipe(trim,elm,[[-.229,.314,.154],[-.234,.481,.154],[0,.704,.154],[.234,.481,.154],[.229,.314,.154]],.036,12);
      for(const s of sides)box(trim,elm,s*.079,.798,.157,.031,.148,.034);
      at(0,0,0,0,()=>{
        box(trim,dark,0,.279,.152,.051,.325,.04);
        box(trim,dark,0,.647,.152,.042,.477,.04);
        diamond(0,.52,.157,.201,.032,elm);
        disc(metal,gold,0,.519,.175,.047,.027,8);
      },0,PI/5);
    },0,i*tau/5);
    ring(trim,elm,0,0,.154,.158,.033,24);
    ring(metal,gold,0,0,.162,.13,.012,24);
    vent(1.488,.276);
  });
  at(doorX,0,1.31,0,()=>{
    windowBay(0,4.465,0,3.28,1.137,6);
    for (const s of sides) {
      box(wood,dark,s*1.85,4.46,.076,.218,1.69,.2);
      box(trim,jade,s*1.85,4.44,.182,.157,1.5,.038);
      box(wood,pear,s*1.85,5.037,.182,.296,.192,.32);
      box(trim,glaze,s*1.85,5.165,.205,.583,.105,.506);
      box(trim,wax,s*1.85,5.101,.217,.405,.034,.424);
      box(wood,pear,s*1.85,3.866,.11,.297,.118,.321);
    }
    box(wood,elm,0,3.722,.14,3.85,.139,.294);
    at(0,0,-.056,0,()=>slope(2.316,1.235,3.347,.46,.312,5));
  });
  at(4.017,0,-.6,PI/2,()=>{
    windowBay(0,1.822,0,1.88,1.24,3);
    windowBay(0,4.21,0,1.36,1.11,2);
    vent(5.992,.389);
    for (const [y,w] of [[2.817,2.39],[5.108,1.89]]) {
      box(wood,dark,0,y-.17,.122,w-.20,.092,.292);
      box(trim,glaze,0,y-.238,.178,w-.15,.065,.309);
      for(const s of sides)box(wood,pear,s*(w/2-.19),y-.283,.136,.154,.144,.257);
      slope(w/2+.054,.409,y-.036,.163,.114,2);
    }
  });
  at(-.717,0,-.6,-PI/2,()=>windowBay(0,5.013,0,1.24,.69,2));
  at(-3.95,0,-.24,-PI/2,()=>windowBay(0,1.742,0,2.21,1.24,4));
  at(doorX,0,-2.51,PI,()=>{
    for (const s of sides) windowBay(s*1.04,1.746,0,1.25,1.28,2);
    windowBay(0,4.189,0,2.96,1.25,5);
  });
  at(-2.32,0,-2.397,PI,()=>windowBay(0,1.767,0,1.81,1.25,3));

  // Grey granite landing with long nosings, and two shorter flights down to the lane.
  const paving = [0xa6adab,0xacb6b7,0xb8b8aa,0xc6c6b8];
  const dampFoot=p=>p.y<0?.47:.95;
  function tread(x,y,z,w,d) {
    const col=pick(paving);
    box(masonry,col,x,y-.059,z-.021,w,.118,d-.042,dampFoot);
    const profile=[[0,0],[.032,-.02],[.032,-.081],[.012,-.107],[-.008,-.107]];
    grid(masonry,col,1,4,(i,j)=>[x+w*(i-.5),y+profile[j][1],z+d*.5+profile[j][0]],true,(_,i)=>[1.49,1.32,.82,.51,.43][i>>1]);
  }
  box(masonry,0x444e4c,-.014,.211,1.86,8.174,.422,1.204);
  for(let i=0;i<10;i++)tread((i-4.5)*.821,.456,1.912,.803,1.213);
  for(let j=0;j<2;j++)for(let i=0;i<14+j;i++) {
    const l=max(-4.094,-4.094+(i-.5*j)*.585),r=Math.min(4.094,-4.094+(i+1-.5*j)*.585);
    box(masonry,pick([0x717e7f,0x879390,0x8d9187]),(l+r)/2,.084+j*.164,2.424,r-l-.013,.15,.105,dampFoot);
  }
  for(let i=0; i<2; i++) {
    const w=2.383+i*.24,z=2.71+i*.405,y=.3-i*.15;
    box(masonry,0x586467,doorX,y/2-.015,z,w-.04,y-.035,.42,dampFoot);
    const pitch=w/3;
    for(let j=-1;j<=1;j++)tread(doorX+j*pitch,y,z+.004,pitch-.014,.402);
    for(const s of sides) {
      const x=doorX+s*(w/2+.099);
      box(masonry,ash,x,y/2,z,.205,y,.416,dampFoot);
      tread(x,y+.078,z,.228,.393);
    }
  }

  // Door leaves with raised stiles, corner fretwork, bronze bosses and loose rings.
  function doorLeaf(s) {
    const x=.416*s;
    box(wood,0x542f21,x,1.509,-.063,.818,1.956,.10);
    for (const t of sides) {
      box(wood,pear,x+t*.353,1.509,.018,.093,1.955,.064);
      box(wood,elm,x+t*.295,1.509,.016,.031,1.805,.042);
    }
    for (const [y,h] of [[.872,.386],[1.791,1.008]]) {
      box(wood,0x985533,x,y,-.008,.546,h,.016,dampFoot);
      for (const t of sides) {
        box(wood,wax,x+t*.275,y,.017,.021,h,.024);
        box(wood,wax,x,y+t*h/2,.017,.564,.021,.024);
        for (const k of sides) {
          box(trim,pear,x+t*.213,y+k*(h/2-.059),.012,.115,.026,.019);
          box(trim,pear,x+t*.219,y+k*(h/2-.085),.012,.023,.165,.02);
        }
      }
    }
    for (const y of [.602,1.176,2.391]) {
      box(wood,pear,x,y,.026,.771,.128,.062);
      box(trim,wax,x,y+.053,.06,.696,.016,.018);
      for (const t of sides) disc(metal,gold,x+t*.307,y,.064,.029,.021,8);
    }
    diamond(x,.876,.032,.196,.029,elm);
    disc(metal,gold,x,.876,.043,.044,.022,8);
    for(const y of [1.175,2.391]) {
      box(trim,jade,x+s*.319,y,.066,.163,.106,.017);
      disc(metal,gold,x+s*.318,y,.08,.027,.023,8);
    }
    const pull=s*.186;
    disc(trim,jade,pull,1.612,.047,.168,.053,8);
    disc(metal,bronze,pull,1.612,.061,.142,.04,8);
    disc(metal,gold,pull,1.612,.086,.102,.022,8);
    disc(metal,bronze,pull,1.612,.099,.077,.018,12);
    disc(metal,gold,pull,1.612,.122,.044,.068);
    ring(metal,gold,pull,1.502,.147,.11,.023);
    for (let i=0; i<8; i++) disc(metal,gold,pull+sin(i*PI/4)*.111,1.612+cos(i*PI/4)*.111,.082,.012,.014,6);
  }
  function hangingLamp() {
    drum(trim,dark,0,.439,0,.019,.312);
    const segments=12;
    function bulb(u,v,r=0) {
      const a=u*tau, t=(v-.5)*2.39;
      const radius=(.295+.034*cos(2*t)+.011*cos(segments*a))*cos(t)+r;
      return [sin(a)*radius,.348*sin(t),cos(a)*radius];
    }
    grid(lantern,silk,segments*4,12,(i,j)=>bulb(i/(segments*4),j/12),false,(v,i)=>(1.32-7*v.y*v.y)*(.94+.12*cos(i*PI/2)));
    for (let i=0; i<segments; i++) {
      pipe(trim,0x9e2a1b,seq(9,j=>bulb(i/segments,j/8,.006)),.009,8);
    }
    for (const s of sides) {
      drum(trim,jade,0,s*.337,0,.15,.076,.15,16);
      drum(metal,gold,0,s*.304,0,.176,.023,.176,16);
      drum(metal,gold,0,s*.378,0,.125,.022);
      drum(metal,gold,0,s*.259,0,.214,.014,.214,24);
    }
    for(let i=0;i<4;i++)at(0,0,0,i*PI/2,()=>{
      diamond(0,0,.347,.213,.017,gold);
      disc(metal,gold,0,0,.351,.064,.014,8);
      disc(trim,silk,0,0,.361,.035,.013,8);
    });
    drum(trim,0xa12317,0,-.406,0,.026,.083);
    drum(metal,gold,0,-.458,0,.044,.058,.059);
    for (let i=0; i<9; i++) {
      const a=i*tau/9;
      drum(trim,i%2 ? silk : 0xa7281e,.033*cos(a),-.628,.033*sin(a),.03,.327+.041*sin(a*4),.017,5);
    }
  }
  function tablet() {
    // Draw at full resolution once. Reuse the gilding as the emissive mask so
    // the lacquer stays dark when the windows and lights come on.
    const face = texture(1024,288,(g,w,h)=>{
      const lacquer=g.createLinearGradient(0,0,0,h);
      lacquer.addColorStop(0,'#1c4542');lacquer.addColorStop(.66,'#102d2f');lacquer.addColorStop(1,'#183b36');
      g.fillStyle=lacquer;g.fillRect(0,0,w,h);
      g.strokeStyle='#d6ab62'; g.lineWidth=6; g.strokeRect(10,10,w-20,h-20);
      g.lineWidth=3; g.strokeRect(21,21,w-42,h-42);
      for (const sx of sides) for (const sy of sides) {
        g.save(); g.translate(sx>0 ? 0 : w,sy>0 ? 0 : h); g.scale(sx,sy);
        g.lineWidth=6; g.beginPath(); g.moveTo(21,88); g.lineTo(44,88); g.lineTo(44,44);
        g.lineTo(92,44); g.lineTo(92,21); g.stroke(); g.strokeRect(60,60,28,28); g.restore();
      }
      g.textAlign='center'; g.textBaseline='middle';
      g.font='bold 208px KaiTi, STKaiti, "Kaiti SC", SimSun, serif';
      const leaf=g.createLinearGradient(0,50,0,229);
      leaf.addColorStop(0,'#ffe7a1'); leaf.addColorStop(1,'#e5ad5b');
      g.shadowColor='#081914';g.shadowOffsetY=8;g.shadowBlur=6;
      g.fillStyle=leaf; g.fillText(root.name,w/2,h/2+11,813);
      g.shadowBlur=g.shadowOffsetY=0;g.fillStyle='#ce4930';g.fillRect(915,170,37,46);
      g.fillStyle='#ffdd95';g.font='bold 31px KaiTi, SimSun, serif';g.fillText('鱼',934,195);
    });
    sign.mat.map = sign.mat.emissiveMap = face;
    box(wood,dark,0,0,0,2.362,.70,.118);
    box(wood,pear,0,0,.057,2.308,.666,.055);
    put(sign,0xffffff,new T.PlaneGeometry(2.25,.631),0,0,.088);
    for (const s of sides) {
      box(trim,wax,0,s*.343,.057,2.335,.035,.057);
      box(wood,dark,s*.904,-.052,-.487,.107,.141,.881);
      box(wood,elm,s*.904,-.381,-.039,.159,.259,.141);
      box(trim,jade,s*1.19,0,-.011,.096,.593,.15);
      for(const t of sides)disc(metal,gold,s*1.18,t*.216,.076,.035,.029,8);
    }
  }
  // Reserve a narrow strip beside each door leaf. Both lines use one atlas and
  // retain the same material as the tablet so the island cutaway still works.
  function couplets(){
    const title=sign.mat.map.image;
    const atlas=texture(1024,1024,g=>{
      g.drawImage(title,0,0);
      ['一窗山色入书来','半盏茶香留客坐'].forEach((line,i)=>{
        const x=64+i*128;
        g.fillStyle='#922c22';g.fillRect(x-64,300,128,724);
        g.strokeStyle='#cc8043';g.lineWidth=3;g.strokeRect(x-56,310,112,704);
        g.textAlign='center';g.textBaseline='middle';g.font='bold 90px KaiTi,STKaiti,SimSun,serif';g.fillStyle='#ffdc86';
        Array.from(line).forEach((glyph,j)=>g.fillText(glyph,x,377+96*j));
      });
    });
    sign.mat.map=sign.mat.emissiveMap=atlas;
    for(let i=1;i<sign.uv.length;i+=2)sign.uv[i]=1-(1-sign.uv[i])*288/1024;
    for(const [i,s] of sides.entries()){
      const x=.958*s;
      box(wood,dark,x,1.639,.171,.264,1.594,.052);
      const panel=new T.PlaneGeometry(.238,1.545),uv=panel.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setXY(j,(i+uv.getX(j))/8,uv.getY(j)*724/1024);
      put(sign,0xffffff,panel,x,1.639,.199);
      for(const t of sides)box(metal,bronze,x,1.639+t*.778,.203,.263,.027,.023);
    }
  }
  at(doorX,0,doorZ,0,()=>{
    box(wood,dark,0,1.513,-.145,1.98,2.062,.13);
    box(masonry,stone,0,.521,.025,1.99,.126,.305);
    box(wood,dark,0,2.549,.014,2.27,.182,.34);
    box(wood,pear,0,2.638,.068,2.402,.075,.405);
    box(wood,elm,0,3.068,.167,4.218,.178,.761);
    box(wood,dark,0,3.18,.454,4.275,.131,.263);
    // Latticed transom framed by the two carved sparrow braces (雀替).
    box(trim,jade,0,2.829,.16,2.312,.354,.185);
    box(paper,0xffc981,0,2.819,.258,2.075,.252,.017);
    for(let i=-4;i<=4;i++)diamond(i*.225,2.818,.279,.159,.035,dark);
    box(wood,pear,0,2.991,.237,2.382,.093,.149);
    box(trim,glaze,0,3.126,.562,4.22,.128,.112);
    box(trim,wax,0,3.068,.626,4.29,.029,.033);
    for (const s of sides) {
      doorLeaf(s);
      const x=s*.952;
      box(wood,dark,x,1.539,-.023,.222,2.03,.345);
      box(wood,elm,x,1.553,.129,.147,1.919,.072);
      box(masonry,ash,x,.617,.052,.301,.31,.405);
      box(masonry,stone,x,.798,.049,.322,.076,.432);
      windowBay(s*1.487,1.772,-.163,.526,1.233,1);
      const post=1.974*s;
      drum(wood,elm,post,1.815,.506,.105,2.246,.096);
      box(masonry,ash,post,.551,.506,.34,.185,.349);
      drum(masonry,stone,post,.705,.506,.191,.166,.13,8);
      for(const h of [.811,2.581,2.862]) {
        drum(trim,jade,post,h,.506,.122,.096);
        drum(metal,gold,post,h+.032,.506,.128,.022);
      }
      const brace=[[0,0],[.72,0],[.68,-.093],[.55,-.114],[.45,-.188],[.32,-.183],[.231,-.288],[.182,-.41],[.093,-.463],[0,-.457]];
      cut(wood,elm,brace.map(([u,v])=>[post-s*u,3.019+v]),.493,.146,.013);
      pipe(trim,wax,brace.slice(1,9).map(([u,v])=>[post-s*u,3.051+v,.655]),.018,10);
      // Stepped brackets and a short projecting beam support the lantern cords.
      for (let i=0; i<3; i++) {
        box(wood,i===1 ? pear : elm,post,2.893+i*.128,.393+i*.058,.242+i*.153,.114,.602+.121*i);
        box(trim,i===1?glaze:jade,post,2.893+i*.128,.712+.118*i,.222+i*.153,.095,.064);
        box(trim,wax,post,2.866+i*.128,.752+.118*i,.191+i*.153,.023,.023);
      }
      box(wood,dark,s*1.541,3.047,.456,.143,.145,1.109);
      at(s*1.541,2.461,.857,0,hangingLamp);
    }
    // Mount the nameplate above the door prompt, supported off the upper sill.
    at(0,3.975,.846,0,tablet,-.08);
    couplets();
  });

  // A celadon jar of bamboo at the moon window.
  at(-3.57,.456,2.163,0,()=>{
    const green=0x466964;
    drum(masonry,green,0,.198,0,.181,.392,.298,16);
    drum(masonry,green,0,.432,0,.298,.08,.234,16);
    drum(masonry,0x587f75,0,.482,0,.266,.054,.266,16);
    drum(masonry,dark,0,.51,0,.227,.012);
    for (let i=0; i<6; i++) {
      const a=i*2.4, h=1.05+rand()*.68, x=.376*sin(a), z=.182*cos(a);
      pipe(trim,0x758047,[[x*.22,.49,z*.1],[x*.65,h*.78,z*.66],[x,h,z]],.017,5);
      for (let j=0; j<7; j++) {
        const side=j%2===0 ? 1 : -1, length=.17+.13*rand(), y=h-j*.096;
        const u=x*(y-.24)/(h-.24), v=z*y/h;
        at(u,y,v,rand()-.5,()=>{
          cut(trim,pick([0x556b35,0x658342,0x395c3d]),[[0,0],[side*length*.41,.076],
            [side*length,.026],[side*length*.46,-.015]],0,.008);
        },0,side*(.8-.226*j));
      }
    }
  });

  // A tea break at the moon window. A pair of stitched books, a small
  // celadon pot and an open cup fit on the shallow bench along the wall.
  at(-1.47,.456,2.243,0,()=>{
    box(wood,pear,0,.384,0,1.456,.093,.449);
    box(wood,elm,0,.311,0,1.251,.084,.35);
    box(trim,wax,0,.394,.227,1.429,.024,.015);
    for(const s of sides)box(wood,dark,.565*s,.166,0,.085,.332,.344);
    for(let i=0;i<2;i++)at(-.387,.466+i*.071,0,.06-.23*i,()=>{
      box(trim,0xffedc9,0,0,0,.449,.059,.286);
      box(trim,i?jade:0x95452a,0,.03,0,.47,.014,.306);
      box(trim,i?jade:0x95452a,-.225,0,0,.031,.065,.306);
      box(trim,white,.134,.039,0,.081,.006,.221);
    });
    drum(trim,glaze,.22,.51,0,.107,.155,.142,16);
    drum(trim,glaze,.22,.615,0,.142,.06,.084,16);
    drum(trim,0x9db59c,.22,.659,0,.092,.032,.044,16);
    drum(metal,gold,.22,.689,0,.024,.035);
    ring(trim,jade,.079,.547,0,.085,.021,12);
    pipe(trim,glaze,[[.318,.527,0],[.41,.561,0],[.463,.654,0]],.036,5);
    drum(trim,white,.553,.486,.085,.047,.107,.084);
    drum(trim,0x92552a,.553,.541,.085,.071,.009);
  });

  // Trained kumquat by the steps, and a trailing planter on the east sill.
  // Folded leaves and fruit reuse the trim batch; no per-plant draw calls.
  const fruit=new T.IcosahedronGeometry(.062,0);
  function sprig(x,y,z,size) {
    for(let i=0;i<7;i++) {
      const a=i*2.4+rand(),h=(rand()-.24)*size;
      at(x,y,z,a,()=>{
        grid(trim,pick([0x426849,0x608142,0x77944d,0x91a957]),2,2,(i,j)=>[
          size*i*.55,h*i*.5+(i===1?.05:0)-.032*abs(j-1),size*(j-1)*(i===1?.41:.034)
        ],true,(_,i)=>i%3===1?1.27:.81);
      });
    }
  }
  // A climbing vine follows the low wing's stepped coping and trails down
  // either side of the round opening, leaving the paper and tracery clear.
  at(-2.32,0,1.933,0,()=>{
    for(const s of sides){
      const shoot=t=>[s*(1.49-.39*t+.064*sin(11*t)),1.21+2.31*t,.118+.044*cos(8*t)-.192*pow(1-t,10)];
      pipe(trim,0x514931,seq(15,i=>shoot(i/14)),.023,22);
      for(let i=0;i<12;i++){
        const [x,y,z]=shoot(i/12),dx=(i%2?.156:-.113)*s;
        pipe(trim,jade,[[x,y,z],[x+dx*.57,y+.087,z+.036],[x+dx,y+.12,z+.064]],.011,3);
        sprig(x+dx,y+.12,z+.064,.12+.056*rand());
        if(i%3===1){
          for(let j=0;j<5;j++)disc(trim,white,x+dx+.052*sin(j*tau/5),y+.138+.052*cos(j*tau/5),z+.144,.037,.022,7);
          disc(trim,0xf2b342,x+dx,y+.138,z+.16,.032,.023,8);
        }
      }
    }
  });
  at(3.186,.456,2.136,0,()=>{
    drum(trim,jade,0,.051,0,.17,.096,.2,16);
    drum(trim,0x47827c,0,.205,0,.191,.259,.253,16);
    drum(trim,jade,0,.343,0,.266,.068,.272,16);
    drum(trim,0xadc5ae,0,.372,0,.277,.022,.278,16);
    drum(trim,dark,0,.385,0,.242,.018);
    pipe(wood,elm,[[0,.368,0],[-.092,.63,0],[.055,.934,0],[-.016,1.194,0]],.037,7);
    for(let i=0;i<11;i++) {
      const x=(i>8?.087:.212)*sin(i*2.4),z=.143*cos(i*2.4),y=.707+i*.054;
      pipe(trim,elm,[[0,y-.194,0],[x*.67,y-.048,z*.62],[x,y,z]],.018,3);
      sprig(x,y,z,.17);
      put(trim,i%2?0xffaf32:0xe68b25,fruit,x+.036,y-.046,z+.101);
    }
  });
  at(4.017,3.53,-.6,PI/2,()=>{
    box(wood,elm,0,-.039,.224,1.622,.167,.399);
    box(trim,jade,0,.044,.236,1.686,.073,.427);
    box(trim,wax,0,.028,.458,1.648,.019,.018);
    for(let i=0;i<9;i++) {
      const x=(i-4)*.17;
      sprig(x,.097,.342,.142);
      if(i%3===1)continue;
      const fall=.14+rand()*.39;
      pipe(trim,jade,[[x,.111,.354],[x,.054,.486],[x-.055,-fall,.49]],.014,4);
      for(let j=0;j<3;j++)sprig(x-.026*j,-fall*j/2,.483,.116-.014*j);
    }
  });

  for (const b of batches) {
    const g = new T.BufferGeometry();
    for (const key of ['position','normal','color']) g.setAttribute(key,new T.Float32BufferAttribute(b[key],3));
    if (b.uv.length) g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    g.setIndex(b.index); g.computeBoundingSphere();
    const mesh = new T.Mesh(g,b.mat);
    mesh.name=b.mat.name; mesh.castShadow=b.cast; mesh.receiveShadow=true;
    root.add(mesh);
    b.position=b.normal=b.color=b.uv=b.index=null;
  }
  function update(t,night) {
    const flicker=.046*sin(t*4.1)+.027*sin(t*7.17);
    paper.mat.emissiveIntensity=.203+.97*night;
    lantern.mat.emissiveIntensity=.41+(1.52+flicker)*night;
    sign.mat.emissiveIntensity=.65+.56*night;
    metal.mat.emissiveIntensity=.32+.81*night;
  }
  update(0,0);
  return { root, update };
};
