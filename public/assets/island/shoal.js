// Kumquat & the tide · metres, Y up, facing -Z. Only the inner rigs move.
function makeShoal(T) {
  'use strict';
  const { PI, sin, cos, abs, sqrt, exp, max } = Math, smooth = T.MathUtils.smoothstep;
  const sides = [-1, 1], gold = 0xffb62d, coral = 0xff512a, milk = 0xfff3d4;
  const teal = 0x0bbbaf, mint = 0x91f9d7, ink = 0x131e36, pearl = 0xfff9e9;
  function group(name, parent) {
    const g = new T.Group(); g.name = name;
    if (parent) parent.add(g);
    return g;
  }
  const fish = group('Kumquat'), orca = group('Kumquat · high tide');
  const puff = group('Hop', fish), swim = group('Breach', orca);

  // Tint the low-light fill with the actual paint, including the tiny markings.
  // This keeps the eyes dark and the milk belly warm in the violet night light.
  const clay = new T.MeshStandardMaterial({ vertexColors: true, roughness: .53, emissive: 0xffffff });
  clay.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      'totalEmissiveRadiance *= vColor.rgb;');
  };
  const glass = new T.MeshBasicMaterial({ vertexColors: true });
  const tint = new T.Color(), other = new T.Color();
  const mix = (a, b, k) => tint.set(a).lerp(other.set(b), k);

  // Bake one indexed mesh per moving piece. A row is a closed ring; adjacent
  // rings share normals, even across a change of paint or the back seam.
  const xyz = [], rgb = [], indices = [];
  function rings(rows, n, point, reverse = false) {
    for (let j = 0; j <= rows; j++) {
      const base = xyz.length / 3;
      for (let i = 0; i < n; i++) {
        const [x, y, z, color] = point((reverse ? -2 : 2) * PI * i / n, j / rows, j);
        xyz.push(x, y, z); tint.set(color); rgb.push(tint.r, tint.g, tint.b);
        if (j) {
          const a = base + i, b = base + (i + 1) % n;
          indices.push(a - n, b - n, a, b - n, b, a);
        }
      }
    }
  }
  function bake(parent, name, mat = clay) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    g.setIndex(indices); g.computeVertexNormals();
    xyz.length = rgb.length = indices.length = 0;
    const mesh = new T.Mesh(g, mat); mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = mat === clay;
    parent.add(mesh); return mesh;
  }
  function bead(c, x, y, z, w, h = w, d = w, n = 16) {
    rings(n / 2, n, (a, t) => {
      const b = (t - .5) * PI, r = cos(b);
      return [x + w * r * cos(a), y + h * sin(b), z - d * r * sin(a), c];
    });
  }
  // Sections: distance along the spine, two centre offsets, two half-widths.
  // The cyclic order of the transverse axes preserves outward-facing normals.
  function loft(axis, sections, paint, side = 1) {
    rings(sections.length - 1, 20, (a, t, i) => {
      const [l, x, y, w, h] = sections[i], u = x + w * cos(a), v = y + h * sin(a);
      const p = axis === 'x' ? [l, u, v] : axis === 'y' ? [v, l, u] : [u, v, l];
      return [side * p[0], p[1], p[2], typeof paint === 'function' ? paint(t, a, i) : paint];
    }, side < 0);
  }
  function pair(mesh) {
    const left = mesh.clone(); left.scale.x = -1; left.position.x *= -1;
    mesh.parent.add(left); return [left, mesh];
  }

  // Both faces share the same lacquer eyes, two catchlights and a pink tongue.
  const eyes = [], smiles = [];
  function face(parent, whale) {
    const eye = group('Blink', parent), k = whale ? .875 : 1;
    eye.position.set(...(whale ? [.535, .195, -1.853] : [.442, .222, -.974]));
    eye.rotation.set(.259, whale ? -.616 : -.55, 0, 'YXZ');
    bead(whale ? 0x7799ae : milk, 0, -.006, .008, .188, .209, .076, 24);
    rings(12, 32, (a, t) => {
      const r = sin(t * PI / 2), y = sin(a) * r;
      const amber = smooth(-y, .04, .82) * (1 - smooth(r, .84, .96));
      return [.173 * r * cos(a), .005 + .194 * y, -.019 - .089 * cos(t * PI / 2), mix(0x1c1427, 0xb75825, amber)];
    });
    bead(0xfffef2, .054, .079, -.094, .052, .054, .017);
    bead(0xffe0aa, -.064, -.062, -.096, .023, .023, .012, 12);
    bake(eye, 'Chestnut & starlight', glass);
    const left = eye.clone(); left.position.x *= -1; left.rotation.y *= -1; parent.add(left);
    for (const e of [eye, left]) { e.scale.setScalar(k); eyes.push(e); }

    const smile = group('Smile', parent);
    smile.position.set(0, whale ? -.048 : -.013, whale ? -2.02 : -1.132);
    const w = whale ? .286 : .182;
    function lip(color, width, height, y, z) {
      rings(12, 32, (a, t) => {
        const b = PI * (t - .5), x = width * cos(b) * cos(a);
        return [x, y + height * cos(b) * sin(a) + .059 * (x / w) ** 2, z + .53 * x * x + .031 * sin(b), color];
      });
    }
    if (!whale) lip(0xff673d, w + .037, .122, -.009, -.018);
    lip(0x4a1727, w, whale ? .076 : .091, 0, -.037);
    lip(0xff7183, w * .66, .041, whale ? -.032 : -.046, -.054);
    bake(smile, 'Peachy grin'); smiles.push(smile);
  }

  // A little orange, slightly broader at the cheeks. The latitude of the
  // cream seam rises under the chin and falls away behind the flippers.
  function round(x, y, z, r = 1) { return [.965 * x * (1 - .085 * y) * r, .97 * y * r, 1.14 * z * r]; }
  rings(42, 64, (a, t, i) => {
    const seam = -.34 + .22 * sin(a) - .053 * cos(4 * a);
    const b = i < 15 ? -PI / 2 + (PI / 2 + seam) * i / 14 : seam + .008 + (PI / 2 - seam - .008) * (i - 15) / 27;
    const x = cos(b) * cos(a), y = sin(b), z = -cos(b) * sin(a);
    const color = i < 15 ? mix(0xffe6c4, milk, .83 + .17 * y) : mix(0x3f6b9c, 0x1a2c46, smooth(y + .17 * z, -.15, .96));
    return [...round(x, y, z), color];
  });
  // Small fitted ovals lie flush against the curved surface, even in profile.
  function spot(s, u, v, w, h, paint, lift = .009, star = false) {
    rings(4, 24, (a, r) => {
      if (star) r /= 1 + 1.52 * abs(sin(2 * a));
      const lon = u + w * r * cos(a), lat = v + h * r * sin(a);
      return [...round(s * cos(lat) * sin(lon), sin(lat), -cos(lat) * cos(lon), 1 + lift), paint];
    }, s < 0);
  }
  for (const s of sides) {
    spot(s, .71, -.024, .156, .081, 0xff6562);
    for (const u of [.669, .751]) spot(s, u, -.02, .016, .034, 0xffb189, .016);
    spot(s, 2.17, .454, .132, .154, 0xffed94, .011, true);
    for (const [u, v, r] of [[1.945, .385, .056], [2.39, .525, .054], [2.325, .29, .047], [2.55, .409, .025]])
      spot(s, u, v, r, r, 0xffdf77);
  }
  // Two soft, swept rays form the little crest.
  const sun = t => mix(0x2f5b8c, gold, smooth(t, .13, 1));
  loft('y', [[.73, -.35, 0, .36, .096], [.89, -.34, 0, .32, .108], [.98, -.35, 0, .27, .113], [1.11, -.32, 0, .20, .088],
    [1.196, -.26, 0, .136, .064], [1.233, -.224, 0, .085, .045], [1.243, -.203, 0, 0, 0]], sun);
  loft('y', [[.88, -.116, 0, .16, .069], [1.028, -.063, 0, .129, .073],
    [1.107, .004, 0, .08, .047], [1.13, .025, 0, 0, 0]], sun);
  // A rolled kerchief on a tilted great circle, with a mint selvedge.
  const folds = [[.177, .996, 0x047076], [.176, 1.037, 0x067778], [.201, 1.071, 0x079899],
    [.235, 1.081, teal], [.238, 1.081, mint], [.264, 1.08, mint], [.267, 1.08, teal],
    [.339, 1.065, 0x049396], [.383, 1.076, teal], [.413, 1.062, 0x14cdbc], [.435, 1.036, teal], [.434, .989, 0x007777]];
  rings(folds.length - 1, 72, (a, t, i) => {
    const [b, r, c] = folds[i], x = sin(a) * cos(b), y = sin(b), z = -cos(a) * cos(b);
    return [...round(x, .62 * y + .785 * z, -.785 * y + .62 * z, r), c];
  }, true);
  bake(puff, 'Marmalade & custard'); face(puff, false);
  const knot = group('North star knot', puff);
  knot.position.set(.896, .414, -.098); knot.rotation.set(0, -.12, .44, 'YXZ');
  bead(0x009d98, 0, 0, 0, .13, .174, .177, 24);
  bead(0xff9826, .106, 0, 0, .05, .126, .126, 24);
  rings(3, 32, (a, t) => {
    const r = .115 * t / (1 + 1.52 * abs(sin(2 * a)));
    return [.173 - .013 * t, r * cos(a), r * sin(a), milk];
  }, true);
  bake(knot, 'Compass pin');
  const ribbons = [];
  for (const s of sides) {
    loft('z', [[0, .01, 0, .043, .074], [.185, .075, .074 * s, .05, .092], [.395, .077, .127 * s, .047, .105],
      [.541, .057, .158 * s, .043, .109], [.546, .056, .159 * s, .043, .109], [.594, .051, .17 * s, .043, .106],
      [.599, .05, .171 * s, .042, .106], [.69, .035, .193 * s, .034, .099], [.724, .029, .196 * s, 0, .084]],
    (t, a, i) => i === 4 || i === 5 ? mint : s > 0 ? teal : 0x079697);
    const end = bake(knot, 'Flying hem'); end.scale.z = s > 0 ? 1.14 : .89; ribbons.push(end);
  }
  loft('z', [[0, -.02, 0, .094, .095], [.133, .069, -.025, .126, .169], [.304, .117, -.075, .115, .195],
    [.422, .145, -.118, .083, .159], [.488, .158, -.147, .058, .108], [.526, .17, -.16, 0, 0]],
  (t, a) => mix(0x274a6d, 0xffd257, smooth(t + .09 * cos(5 * a), .21, 1)));
  const fin = bake(puff, 'Little paddle'); fin.position.set(.857, -.081, -.084);
  const paddles = pair(fin);
  for (const s of sides) {
    loft('z', [[0, 0, 0, .143, .168], [.202, 0, .065 * s, .144, .194], [.398, 0, .17 * s, .147, .217],
      [.565, 0, .267 * s, .135, .241], [.703, 0, .326 * s, .107, .206], [.79, 0, .372 * s, .084, .154],
      [.836, 0, .406 * s, .069, .123], [.883, 0, .439 * s, .044, .079], [.903, 0, .466 * s, 0, 0]],
    (t, a) => mix(coral, 0xffd65e, smooth(t + .084 * cos(5 * a), .38, .96)));
  }
  const fan = bake(puff, 'Butterfly tail'); fan.position.set(0, .023, .946);

  // One continuous spine, from the domed forehead to the tail fork.
  const bow = -.82, length = 1.23;
  function flank(z, a, lift = 0) {
    const r = z < bow ? sqrt(max(0, 1 - ((z - bow) / length) ** 2)) : 1;
    const neck = smooth(z, bow, 1.65), tail = smooth(z, 1.46, 2.16);
    const w = 1.055*r - .936*neck + .132*tail;
    const h = .978*r - .82*neck - .073*tail;
    const y = -.211*smooth(z, -.55, 1.32) + .34*smooth(z, 1.11, 2.42);
    const taper = 1 - smooth(z, 1.97, 2.21);
    return [(w*taper+lift)*cos(a), y+(h*taper+lift)*sin(a), z];
  }
  rings(68, 64, (a,t,i) => {
    const z = i <= 24 ? bow-length*cos(PI*i/48) : bow+(2.21-bow)*(i-24)/44;
    const edge = -.085-.37*smooth(z,-2,-.46)+.771*exp(-(((z-.77)/.484)**2));
    const upper = a <= PI;
    const theta = upper ? edge+(PI-2*edge)*a/PI : PI-edge+.012+(PI+2*edge-.024)*(a-PI-PI/32)/(PI-PI/16);
    const back = sin(theta), saddle = exp(-(((z-.21-.58*back)/.215)**2))*smooth(back,.48,.93);
    const c = upper ? mix(ink,0x528fb4,.34*max(0,back)+.62*saddle) : mix(0xffe4c4,pearl,.52-.46*back);
    return [...flank(z,theta),c];
  });
  for(const s of sides){
    function mark(z,b,w,h,tilt,c,star=false){
      rings(8,40,(a,r)=>{
        if(star)r/=1+1.26*abs(sin(2*a));
        const u=r*cos(a),v=r*sin(a);
        const [x,y,d]=flank(z+u*w,b+v*h*(1-.27*u)+tilt*u,.012);
        return [s*x,y,d,c];
      },s<0);
    }
    mark(-1.006,.598,.566,.263,.168,pearl);
    mark(-1.643,.045,.126,.074,.026,0xff9691);
    mark(-.311,.885,.137,.158,.018,0xffd27a,true);
    mark(-.099,.758,.041,.041,0,milk);
    mark(-.237,.548,.029,.029,0,milk);
    mark(.89,1.12,.084,.151,.051,milk,true);
  }
  loft('y',[[.27,.076,0,.544,.17],[.56,.056,0,.475,.166],[.74,.05,0,.387,.155],
    [.872,.076,0,.317,.14],[1.02,.148,0,.235,.108],[1.156,.244,0,.177,.082],
    [1.272,.36,0,.124,.057],[1.356,.47,0,.077,.034],[1.391,.534,0,.044,.022],[1.401,.563,0,0,0]],
    t=>mix(ink,0x4f8daa,t*t));
  // Broad crescent with turned-up tips and a narrow ivory trailing edge.
  for(const s of sides)loft('x',[[0,.073,2.023,.082,.166],[.144,.082,2.031,.106,.247],
    [.336,.104,2.071,.127,.312],[.552,.152,2.142,.116,.321],[.771,.224,2.238,.087,.272],
    [.97,.302,2.355,.061,.196],[1.131,.398,2.488,.043,.116],[1.22,.471,2.569,.023,.058],
    [1.267,.524,2.623,0,0]],(t,a)=>sin(a)>.945?pearl:mix(ink,0x548fae,.21+.71*t*t),s);
  const whale = bake(swim,'星潮 · 银月尾'); face(swim,true);

  // A travelling wave is a weighted sum of two fixed poses in quadrature.
  // Bake normals for both poses once so the markings, highlights and tail
  // flex together without allocating or uploading new buffers each frame.
  const geom=whale.geometry, attrs=geom.attributes;
  geom.morphTargetsRelative=true;
  geom.morphAttributes.position=[];geom.morphAttributes.normal=[];
  for(const phase of [0,PI/2]){
    const pose=attrs.position.clone(),temp=new T.BufferGeometry();
    for(let i=0;i<pose.count;i++){
      const z=pose.getZ(i),x=abs(pose.getX(i)),f=smooth(z,.22,2.72);
      const lag=1.16*z+.36*x-phase;
      pose.setY(i,pose.getY(i)+.685*f*cos(lag));
      pose.setZ(i,z-.059*f*sin(lag));
    }
    temp.setIndex(geom.index);temp.setAttribute('position',pose);temp.computeVertexNormals();
    for(const key of ['position','normal']){
      const delta=temp.attributes[key],rest=attrs[key].array;
      for(let i=0;i<rest.length;i++)delta.array[i]-=rest[i];
      geom.morphAttributes[key].push(delta);
    }
    temp.dispose();
  }
  whale.updateMorphTargets();
  loft('x',[[0,0,0,.153,.228],[.205,-.054,.053,.152,.289],[.451,-.121,.179,.126,.324],
    [.681,-.163,.332,.098,.287],[.859,-.164,.516,.067,.201],[.993,-.134,.682,.045,.118],
    [1.062,-.091,.769,.026,.064],[1.089,-.063,.812,0,0]],
    (t,a)=>sin(a)>.945?milk:mix(ink,0x598fae,.15+.68*t*t));
  const flipper=bake(swim,'Silk paddles');flipper.position.set(.865,-.107,-.744);
  const flippers=pair(flipper);

  // Seconds, signed metres/second and the 0..1 value returned by printLight.set.
  // Blend two fixed rhythms so changing speed never resets a stroke mid-beat.
  function update(t = 0, speed = 0, night = 0) {
    const v = 1 - exp(-abs(speed) * .44), idle = sin(2.51 * t), beat = sin(8.14 * t);
    clay.emissiveIntensity = .125 + .42 * night;
    const blink = max(0, 1 - 10 * abs((t + 1.4) % 3.87 - 3.6));
    for (const e of eyes) e.scale.y = e.scale.x * (1 - .93 * smooth(blink, 0, 1));
    for (const m of smiles) m.scale.y = 1 + .112 * idle + .12 * v * beat;
    const hop = v * (.5 + .5 * beat) ** 2, breath = .019 * idle + v * .041 * beat;
    puff.scale.set(1 - .54 * breath, 1 + breath, 1 - .29 * breath);
    puff.position.set(0, .971 * (1 + breath) + .192 * hop, -.273);
    puff.rotation.set(.079 + .033 * idle + v * .076 * cos(t * 8.14), .048 * sin(t * 2.2), .054 * sin(t * 4.07));
    fan.rotation.set(-.18 + .14 * sin(4.07 * t) + .139 * v * beat,
      .408 * sin(4.07 * t) * (1 - v) + .64 * v * sin(10.4 * t), .076 * cos(4.07 * t));
    const drift=2.08*t, stroke=4.43*t, lift=.5+.5*cos(drift);
    const slow=.39*(1-v), fast=v*(.7+.29*lift);
    whale.morphTargetInfluences[0]=slow*cos(drift)+fast*cos(stroke);
    whale.morphTargetInfluences[1]=slow*sin(drift)+fast*sin(stroke);
    swim.position.y=.442+.071*sin(drift)+.105*v*sin(stroke)+.074*v*lift;
    swim.rotation.set(-.034+.048*cos(drift)+.106*v*cos(stroke),
      .048*sin(drift-.42),.084*cos(drift)+.032*v*sin(stroke));
    swim.scale.y=1+.013*idle;
    for (let i = 0; i < 2; i++) {
      const s = sides[i];
      paddles[i].rotation.x = .17 + .314 * sin(4.07 * t + .41 * s) + v * .36 * beat;
      paddles[i].rotation.y = s * (.048 + .091 * cos(4.07 * t));
      ribbons[i].rotation.x = -.066 + (.082 + .098 * v) * sin(6.7 * t + i);
      ribbons[i].rotation.y = .047 + .061 * sin(5.1 * t + i);
      flippers[i].rotation.z = s * (.12 + .158*sin(drift+.48*s) + v*.246*sin(stroke-.68));
      flippers[i].rotation.y = s * (.118*cos(drift+.49*s) - .13*v + .083*v*cos(stroke));
    }
  }
  update();
  return { fish, orca, update };
}
