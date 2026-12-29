// Big Fish's vintage saloon. Metres, Y up, forward -Z.
window.mailvan = function (T) {
  'use strict';
  const root = new T.Group(), pi = Math.PI, sides = [-1, 1];
  root.name = '海棠 · 朱漆轿车 · 07';
  const axle = 1.239, track = .804, radius = .381;
  const red = 0xa92120, oxblood = 0x5a1e17;
  const cream = 0xf1e7d2, paper = 0xf8f1e2, brass = 0xd8a34f, gold = 0xf0c97a;
  const ink = 0x1d2326, tire = 0x1b2224, steel = 0x4a5453;
  const nickel = 0xd8d2bc;

  // One indexed mesh per finish; even the painted emblems use solid geometry.
  function batch(name, roughness, metalness = .03, emissive = 0x000000) {
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness, emissive });
    const xyz = [], normals = [], colors = [], uv = [], indices = [];
    const rotation = new T.Matrix4(), euler = new T.Euler(), color = new T.Color();
    return {
      mat,
      add(g, tint, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
        if (rx || ry || rz) g.applyMatrix4(rotation.makeRotationFromEuler(euler.set(rx, ry, rz)));
        const { position: p, normal: n, uv: tex } = g.attributes;
        const base = xyz.length / 3;
        const gradient = typeof tint === 'function';
        if (!gradient) color.set(tint);
        for (let i = 0; i < p.count; i++) {
          xyz.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
          normals.push(n.getX(i), n.getY(i), n.getZ(i));
          if (gradient) tint(color, p.getX(i), p.getY(i), p.getZ(i));
          colors.push(color.r, color.g, color.b);
          if (mat.map) uv.push(tex.getX(i), tex.getY(i));
        }
        if (g.index) for (const i of g.index.array) indices.push(i + base);
        else for (let i = 0; i < p.count; i++) indices.push(i + base);
      },
      build() {
        const g = new T.BufferGeometry();
        for (const [attr, data] of [['position', xyz], ['normal', normals], ['color', colors], ['uv', uv]]) {
          if (data.length) g.setAttribute(attr, new T.Float32BufferAttribute(data, attr === 'uv' ? 2 : 3));
        }
        g.setIndex(indices);
        // Both Float32BufferAttribute and setIndex copied the construction arrays.
        // Lamp updates retain this batch's material for the lifetime of the car.
        xyz.length = normals.length = colors.length = uv.length = indices.length = 0;
        const mesh = new T.Mesh(g, mat);
        mesh.name = name;
        mesh.castShadow = mesh.receiveShadow = true;
        root.add(mesh);
        return mesh;
      }
    };
  }
  const enamel = batch('Vermilion lacquer', .34, .06, 0x4a1206);
  const trim = batch('Pinstriping & fittings', .42, .11, 0x080a10);
  const accents = batch('Ivory roof', .66, .01, 0x311c0c);
  const glass = batch('Sea glass', .18, .09, 0xffffff);
  const lamps = batch('Golden headlamps', .22, .04, 0xffad32);
  const glints = batch('Lens catchlights', .18, 0, 0xfff6d9);
  const tails = batch('Tail lamps', .23, .04, 0xff1506);

  // Project a subdivided cube onto the rounded edges of a smaller core.
  function box(b, col, x, y, z, w, h, d, bevel = 0, rx = 0, ry = 0, rz = 0) {
    const r = Math.min(bevel, .495 * Math.min(w, h, d));
    const steps = r > .04 ? 5 : r ? 3 : 1;
    const g = new T.BoxGeometry(w, h, d, steps, steps, steps);
    if (r) {
      const { position: p, normal: n } = g.attributes;
      const v = new T.Vector3(), core = new T.Vector3(), half = new T.Vector3(w, h, d).multiplyScalar(.5);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        for (const a of ['x', 'y', 'z']) {
          const sign = Math.sign(v[a]);
          core[a] = sign * (half[a] - r);
          v[a] = sign * Math.max(0, Math.abs(v[a]) * steps / half[a] - 1);
        }
        v.normalize(); n.setXYZ(i, v.x, v.y, v.z);
        v.multiplyScalar(r).add(core); p.setXYZ(i, v.x, v.y, v.z);
      }
    }
    b.add(g, col, x, y, z, rx, ry, rz);
  }
  function disc(b, c, x, y, z, r, depth, axis = 'z', steps = 28) {
    b.add(new T.CylinderGeometry(r, r, depth, steps), c, x, y, z,
      axis === 'z' ? pi / 2 : 0, 0, axis === 'x' ? pi / 2 : 0);
  }
  function bead(b, c, x, y, z, w, h = w, d = w) {
    const tiny = Math.max(w, h, d) < .03;
    b.add(new T.SphereGeometry(1, tiny ? 12 : 20, tiny ? 6 : 12).scale(w, h, d), c, x, y, z);
  }
  function ring(b, c, x, y, z, r, gauge, axis = 'z') {
    b.add(new T.TorusGeometry(r, gauge, 6, r < .1 ? 16 : 32), c, x, y, z,
      axis === 'y' ? pi / 2 : 0, axis === 'x' ? pi / 2 : 0);
  }
  function wire(b, c, r, points, steps = points.length === 2 ? 1 : points.length * 3) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    b.add(new T.TubeGeometry(curve, steps, r, 7), c);
  }
  function grid(b, col, rows, flip = false, closed = false, lid = false, gaps = []) {
    const g = new T.BufferGeometry(), idx = [], n = rows[0].length;
    g.setAttribute('position', new T.Float32BufferAttribute(rows.flat(2), 3));
    for (let j = 1; j < rows.length; j++) for (let i = 0; i < n - (closed ? 0 : 1); i++) {
      if(gaps.includes(i))continue;
      const a = j * n + i, next = j * n + (i + 1) % n;
      idx.push(a - n, a, next, a - n, next, next - n);
    }
    if (lid) {
      const k = n * (rows.length - 1);
      for (let i = 1; i < n - 1; i++) idx.push(k, k + i + 1, k + i);
    }
    g.setIndex(flip ? idx.reverse() : idx); g.computeVertexNormals(); b.add(g, col);
  }

  // Horizontal stampings. The first few rings follow the wheel cutouts.
  const pillar=.55;
  function shell(b, col, levels, arches = false, lid = true) {
    const gaps=[];
    const rows = levels.map(([y, w, front, rear, r, rise = 0],level) => {
      const loop = [];
      for (let k = 0; k < 4; k++) {
        const sx = k === 0 || k === 3 ? 1 : -1, sz = k < 2 ? 1 : -1;
        for (let i = 0; i <= 6; i++) {
          const a = (k + i / 6) * pi / 2;
          loop.push([sx * (w - r) + r * Math.cos(a), y, (sz > 0 ? rear : front) + r * (Math.sin(a) - sz)]);
        }
        if (arches && (k === 1 || k === 3)) {
          const span = Math.min(.467, -front - r - axle - .002, rear - r - axle - .002);
          for (const side of [sz, -sz]) for (let i = 0; i <= 24; i++) {
            if(side===-sz&&i===0){
              loop.push([sx*w,y,sz>0?pillar:-.708]);
              if(!level)gaps.push(loop.length-1);
              loop.push([sx*w,y,sz>0?-.708:pillar]);
            }
            const a = pi * i / 24;
            loop.push([sx * w, y + rise * Math.sin(a), side * axle + sz * span * Math.cos(a)]);
          }
        }else if(b===glass&&(k===1||k===3)){
          // Left side runs rear to front, right side runs front to rear.
          if(sz>0)loop.push([sx*w,y,pillar]);
          if(!level)gaps.push(loop.length-1);
          if(sz<0)loop.push([sx*w,y,pillar]);
        }
      }
      return loop;
    });
    grid(b, col, rows, false, true, lid,gaps);
  }
  // Three-volume saloon. Swept shoulders over the wheel wells, separate
  // deck and bonnet stampings, chrome waist and an ivory floating roof.
  box(trim, ink, 0, .262, 0, 1.83, .092, 3.56, .04);
  shell(enamel, red, [
    [.307,.858,-1.94,1.95,.16,.489],[.366,.93,-2.022,2.022,.186,.452],
    [.452,.946,-2.05,2.05,.186,.38],[.885,.946,-2.05,2.05,.186],
    [.957,.939,-2.034,2.035,.19],[1.018,.896,-1.987,1.996,.208],
    [1.038,.815,-1.926,1.92,.165]
  ], true,false);
  const doors=[],pulls=[],links=[];
  const helm=batch('海棠 · 方向盘',.32,.21);
  ring(helm,ink,0,0,0,.19,.019);
  disc(helm,brass,0,0,0,.046,.035);
  for(const a of [0,pi,1.5*pi])wire(helm,nickel,.012,[[0,0,0],[.19*Math.cos(a),.19*Math.sin(a),0]]);
  const steering=helm.build();steering.position.set(-.24,.736,-.32);
  wire(trim,steel,.035,[[-.24,.736,-.32],[-.24,.79,-.72]]);
  box(trim,ink,0,.78,-.83,1.7,.52,.25,.055);
  box(trim,oxblood,0,.74,.73,1.7,.56,.97,.06);
  for(const s of sides){
    box(trim,oxblood,s*.42,.357,-.08,.76,.10,.56,.045);
    box(trim,oxblood,s*.42,.849,.235,.76,.77,.16,.065,-.1);
    for(const x of [-.12,.12])wire(trim,nickel,.012,[[s*.42+x,1.2,.29],[s*.42+x,1.31,.29]]);
    box(trim,cream,s*.42,1.34,.278,.43,.21,.14,.055);
    box(trim,ink,s*.881,.713,.81,.065,.6,.5,.018);
    box(trim,ink,s*.91,.364,-.08,.12,.092,1.26,.016);
    // A folding remote pull puts the door within reach of a seated driver.
    const lever=batch('黄铜门柄',.35,.26),rod=batch('门连杆',.36,.24);
    wire(lever,brass,.014,[[0,0,0],[0,0,.29]]);
    wire(lever,oxblood,.025,[[0,0,.29],[0,.09,.29]]);bead(lever,gold,0,.05,.29,.057);
    wire(rod,steel,.011,[[0,0,0],[0,0,.506]]);
    const pull=lever.build();pull.position.set(s*.385,.69,-.42);pulls.push(pull);links.push(rod.build());
    wire(trim,steel,.018,[[s*.385,.69,-.72],[s*.385,.69,-.42]]);
    const leaf=batch(s<0?'左前门':'右前门',.37,.08,0x321007);
    box(leaf,red,s*.898,.713,-.079,.096,.637,1.246,.032);
    box(leaf,oxblood,s*.845,.712,-.079,.026,.54,1.17,.012);
    box(leaf,cream,s*.824,.799,-.25,.036,.042,.42,.014);
    box(leaf,gold,s*.948,.912,-.079,.014,.018,1.25);
    wire(leaf,nickel,.019,[[s*.94,.842,.32],[s*1.045,.842,.32],[s*1.045,.842,.468],[s*.94,.842,.468]]);
    wire(leaf,nickel,.016,[[s*.902,1.033,-.668],[s*.868,1.07,-.55],[s*.868,1.07,.515]]);
    const door=leaf.build();door.position.set(s*.915,0,-.708);door.geometry.translate(-s*.915,0,.708);doors.push(door);
  }
  for (const s of sides) {
    for (const z of [-axle,axle]) {
      const arch = Array.from({length:21},(_,i)=>[s*.949,.407+.422*Math.sin(i*pi/20),z+.466*Math.cos(i*pi/20)]);
      wire(trim,nickel,.014,arch,32);
    }
    box(trim,nickel,s*.934,.379,0,.029,.046,1.44,.012);
    box(trim,gold,s*.947,.912,-1.29,.014,.018,1.16);
    box(trim,gold,s*.947,.912,1.21,.014,.018,1.32);
    for (const z of [-.708,pillar]) {
      wire(enamel,oxblood,.007,[[s*.905,1.01,z],[s*.946,.89,z],[s*.947,z>1?.841:.426,z]]);
    }
    for(let j=0;j<3;j++) box(trim,gold,s*.948,.756,-1.81+j*.084,.017,.137,.034,.006,-.35);
    for (const end of sides) {
      if(s>0){
        box(trim,nickel,0,.476,end*2.044,1.943,.149,.176,.073);
        box(trim,steel,0,.467,end*2.131,1.751,.034,.012);
      }
      box(trim,ink,s*.568,.475,end*2.128,.088,.206,.089,.031);
      box(trim,nickel,s*.568,.479,end*2.166,.067,.197,.042,.018);
    }
  }
  for(const end of sides){
    const deck = end<0 ? [-1.99,-.696] : [1.05,1.998];
    shell(enamel,oxblood,[[1.009,.72,...deck,.136],[1.048,.715,...deck,.135]]);
    shell(enamel,red,[[1.047,.714,...deck,.135],[1.077,.676,deck[0]+.023,deck[1]-.023,.144],
      [1.092,.59,deck[0]+.078,deck[1]-.078,.144]]);
    box(trim,ink,0,.617,end*2.071,.46,.151,.052,.018);
    box(trim,gold,0,.617,end*2.104,.423,.122,.019,.008);
    for(const s of sides) {
      disc(trim,ink,s*.176,.617,end*2.118,.011,.009);
      box(trim,ink,-.059,.617+s*.038,end*2.118,.072,.017,.009);
      box(trim,ink,-.059+s*.029,.617,end*2.118,.017,.088,.009);
    }
    box(trim,ink,.049,.655,end*2.118,.078,.017,.009);
    box(trim,ink,.055,.615,end*2.118,.018,.087,.009,0,0,0,-.36);
  }
  // Wraparound glass; the same sections locate the window pillars and seals.
  const cab = t => [1.039+.962*t,.865-.138*t,-.889+.36*t,1.348-.486*t,.151];
  const outline = (b,c,a,d,pad=0) => shell(b,c,[a,d].map(t=>{
    const [y,w,f,r,k]=cab(t);return [y,w+pad,f-pad,r+pad,k];
  }),false,false);
  glass.mat.emissive.set(0x183347);
  const reflection = new T.Color(0x83b4bd);
  outline(glass,(c,x,y,z)=>c.set(0x122536).lerp(reflection,T.MathUtils.smoothstep(y+.042*Math.sin(6*z+4*x),1.127,1.69)),0,1);
  for(const t of [.932]){
    outline(trim,ink,t-.037,t+.04,.009);
    outline(trim,nickel,t-.026,t+.006,.018);
  }
  for(const s of sides){
    for(const j of [0,1,2]){
      const edge=t=>{const [y,w,f,r]=cab(t);return [s*(w-(j===1?0:.04)),y,[f+.04,pillar,r-.033][j]]};
      const line=[edge(.055),edge(.958)];
      const r=[.064,.039,.078][j];
      wire(enamel,red,r,line);
      for(const point of line)bead(enamel,red,...point,r);
      wire(trim,nickel,.014,line.map(([x,y,z])=>[x+s*[.057,.039,.066][j],y,z+(j===2?-.047:0)]));
    }
    wire(trim,nickel,.019,[[s*.84,1.079,-.67],[s*1.03,1.189,-.699]]);
    box(enamel,red,s*1.028,1.201,-.692,.232,.137,.105,.05);
    box(trim,nickel,s*1.028,1.201,-.64,.19,.108,.016,.007);
    wire(trim,ink,.011,[[s*.322,1.082,-.874],[s*.284,1.129,-.821],[s*.584,1.173,-.785]]);
    wire(trim,nickel,.009,[[s*.566,1.091,-.819],[s*.566,1.093,-1.827],[s*.551,1.068,-1.957]]);
  }
  shell(trim,nickel,[[1.972,.757,-.58,.923,.161],[2.004,.761,-.579,.921,.16]]);
  shell(accents,cream,[[2,.763,-.583,.928,.16],[2.037,.752,-.574,.919,.17],
    [2.079,.693,-.527,.866,.179],[2.1,.57,-.432,.782,.188],[2.11,.39,-.296,.628,.19]]);

  // Vertical grille, paired sealed beams and a ruby blade on the bonnet.
  box(trim,nickel,0,.871,-2.035,.96,.34,.109,.054);
  box(trim,ink,0,.87,-2.087,.906,.29,.032,.015);
  for(let i=-9;i<=9;i++)box(trim,i?nickel:gold,i*.046,.87,-2.109,.018,.281,.024,.006);
  wire(trim,gold,.014,[[0,1.054,-2.045],[0,1.099,-1.895],[0,1.099,-.856]]);
  grid(enamel,0xf52917,[[[0,1.093,-1.93],[0,1.242,-1.933]],[[0,1.094,-1.806],[0,1.224,-1.817]],[[0,1.094,-1.516],[0,1.102,-1.516]]]);
  enamel.mat.side=T.DoubleSide;
  for(const s of sides){
    for (const [x,r] of [[.596,.101],[.818,.12]]) {
      disc(trim,ink,s*x,.793,-2.043,r+.029,.113);
      ring(trim,nickel,s*x,.793,-2.099,r+.008,.016);
      bead(lamps,0xffde92,s*x,.793,-2.098,r,.98*r,.048);
      bead(glints,paper,s*x-.024,.838,-2.138,.037,.014,.011);
    }
    box(trim,brass,s*.721,.602,-2.065,.23,.048,.044,.02);
    box(trim,nickel,s*.751,.758,2.048,.294,.303,.087,.041);
    box(trim,ink,s*.751,.758,2.089,.262,.275,.036,.017);
    for(let j=0;j<3;j++)box(j===2?trim:tails,[0xe5261d,0xef3522,0xff9724][j],s*.751,.674+.084*j,2.112,.232,.069,.045,.02);
    wire(trim,nickel,.019,[[0,.849,2.067],[s*.346,.852,2.067],[s*.645,.921,2.057],[s*.88,.929,2.005]]);
    box(trim,nickel,s*.458,.328,2.013,.158,.077,.258,.037);
    box(trim,ink,s*.458,.328,2.143,.131,.054,.011,.005);
  }
  disc(trim,gold,0,.854,2.084,.092,.032);
  disc(enamel,red,0,.854,2.104,.073,.018);
  for(let i=0;i<5;i++)bead(trim,gold,.036*Math.sin(i*.4*pi),.854+.036*Math.cos(i*.4*pi),2.117,.019,.019,.009);

  // One shared wheel geometry, mirrored outward; steering is independent of roll.
  const wheel = batch('Whitewall wheel', .61, .05, 0x060912);
  const rim = (c, section) => wheel.add(new T.LatheGeometry(section.map(([r, x]) => new T.Vector2(r, -x)), 36), c, 0, 0, 0, 0, 0, pi / 2);
  rim(tire, [[.207, .163], [.313, .177], [.359, .159], [.398, .127], [.41, .089],
    [.41, -.089], [.398, -.127], [.359, -.159], [.313, -.177], [.207, -.163], [.207, .163]]);
  // Thin whitewalls, a rolled steel rim and a dished hub. Only the outward
  // half needs detail; all four corners share this single lathed profile.
  rim(cream, [[.272, .171], [.281, .18], [.306, .181], [.314, .174]]);
  rim(ink, [[.216, .164], [.232, .182], [.243, .182], [.251, .168]]);
  rim(paper, [[.194, .181], [.206, .199], [.219, .199], [.232, .177]]);
  disc(wheel, cream, 0, 0, 0, .215, .365, 'x', 36);
  for (let i = 0; i < 8; i++) {
    const a = i * pi / 4;
    disc(wheel, steel, .184, .161 * Math.sin(a), .161 * Math.cos(a), .025, .009, 'x', 10);
  }
  rim(steel, [[.082, .208], [.104, .205], [.114, .2], [.125, .18]]);
  rim(red, [[.026, .222], [.067, .218], [.094, .211], [.105, .197]]);
  disc(wheel, gold, .217, 0, 0, .038, .016, 'x', 16);
  const wheels = [], first = wheel.build();
  for (const z of [-axle, axle]) for (const s of sides) {
    const mesh = wheels.length ? first.clone() : first;
    mesh.name = (z < 0 ? 'Front' : 'Rear') + (s < 0 ? ' left' : ' right');
    mesh.position.set(s * track, radius, z); mesh.scale.set(s*.82,.93,.93);
    if (wheels.length) root.add(mesh);
    wheels.push(mesh);
  }

  for (const b of [enamel, trim, accents, glass, lamps, glints, tails]) b.build();

  function controls(steer){
    steering.rotation.z=steer*.94;
    for(let i=0;i<2;i++){
      const a=doors[i].rotation.y,s=sides[i],p=pulls[i],rod=links[i];
      if(p.userData.angle===a)continue;
      p.userData.angle=a;
      // Intersect the crank and link circles in the XZ plane. Both lengths stay fixed.
      const x=.915-.085*Math.cos(a)+s*.2*Math.sin(a)-.385;
      const z=-.708+s*.085*Math.sin(a)+.2*Math.cos(a)+.42;
      const d=Math.hypot(x,z),u=(d*d+.29**2-.506**2)/(2*d),v=Math.sqrt(Math.max(0,.29**2-u*u));
      const dx=(x*u-z*v)/d,dz=(z*u+x*v)/d;
      p.rotation.y=Math.atan2(s*dx,dz);
      rod.position.set(p.position.x+s*dx,p.position.y,p.position.z+dz);
      rod.rotation.y=Math.atan2(s*(x-dx),z-dz);
    }
  }
  controls(0);

  function update(t = 0, night = 0, distance = 0, steer = 0) {
    for (const mesh of wheels) mesh.rotation.set(-distance / radius, mesh.position.z < 0 ? steer : 0, 0, 'YXZ');
    enamel.mat.emissiveIntensity = .29 + night * .91;
    trim.mat.emissiveIntensity = .37 + night * 1.7;
    accents.mat.emissiveIntensity = .17 + night * 1.5;
    glass.mat.emissiveIntensity = .41 - night * .05;
    lamps.mat.emissiveIntensity = .47 + night * 4.2;
    glints.mat.emissiveIntensity = .8 + night * 5.4;
    tails.mat.emissiveIntensity = .27 + night * 2.8;
  }
  update();
  return { root, update, doors, controls, steering, pulls };
};
