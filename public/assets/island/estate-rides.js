// Estate-local metres. The rider faces -Z at yaw zero; t is in seconds.
const estateRides = (() => {
  'use strict';
  function bankGap(x,z) {
    const [,pool] = islandEstate.pools, [,dock] = islandEstate.decks;
    return Math.min(pool.w/2-Math.abs(x-pool.x),pool.d/2-Math.abs(z-pool.z),
      Math.hypot(Math.max(0,dock.x-dock.w/2-x),Math.max(0,Math.abs(z-dock.z)-dock.d/2)));
  }
  function canRide(kind, x, z) {
    if (kind === 'boat') return bankGap(x,z) >= 1.91;
    if (kind !== 'bike') return false;
    // Round the bends and spur ends using distance to the same centre lines
    // as the map. Every point of the path is also a safe dismount.
    for (const path of islandEstate.paths) for (let i=1; i<path.length; i++) {
      const [a,b]=path[i-1], dx=path[i][0]-a, dz=path[i][1]-b;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
      if ((x-a-t*dx)**2+(z-b-t*dz)**2 <= 2**2) return true;
    }
    return false;
  }

  function build(T) {
    const root = new T.Group(), pi = Math.PI, sides = [-1, 1];
    const green = 0x176458, brass = 0xd9aa57, ivory = 0xffebbf, steel = 0xb4c2bc;
    const ink = 0x212d31, leather = 0x91462a, teak = 0xb76b39, honey = 0xe8ad68;
    const material = new T.MeshStandardMaterial({vertexColors:true, roughness:.52, metalness:.14, side:T.DoubleSide});

    // Bake rigid details into a single indexed mesh per independently moving part.
    function batch(name) {
      const positions = [], colors = [], normals = [], indices = [];
      function add(g, tint, x=0, y=0, z=0) {
        const base = positions.length / 3, color = new T.Color(tint);
        const {position:p, normal:n} = g.attributes;
        for (let i=0; i<p.count; i++) {
          positions.push(p.getX(i)+x, p.getY(i)+y, p.getZ(i)+z);
          normals.push(n.getX(i), n.getY(i), n.getZ(i));
          colors.push(color.r, color.g, color.b);
        }
        for (const index of g.index.array) indices.push(base+index);
      }
      function rod(color, radius, a, b) {
        const start = new T.Vector3(...a), delta = new T.Vector3(...b).sub(start);
        const center = start.addScaledVector(delta,.5);
        const tube = new T.CylinderGeometry(radius,radius,delta.length(),8);
        tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()));
        add(tube,color,center.x,center.y,center.z);
      }
      function box(color, w,h,d, x,y,z) { add(new T.BoxGeometry(w,h,d),color,x,y,z); }
      function ring(color, r, tube, x,y,z) {
        add(new T.TorusGeometry(r,tube,7,40).rotateY(pi/2),color,x,y,z);
      }
      function finish() {
        const g = new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
        g.setIndex(indices);
        const mesh = new T.Mesh(g,material);
        mesh.name = name;
        mesh.castShadow = mesh.receiveShadow = true;
        return mesh;
      }
      return {add, rod, box, ring, finish};
    }

    const wheel = batch('wheel');
    wheel.ring(ink,.338,.028,0,0,0);
    wheel.ring(ivory,.323,.016,0,0,0);
    wheel.ring(steel,.305,.009,0,0,0);
    wheel.rod(brass,.036,[-.08,0,0],[.08,0,0]);
    for (let i=0; i<24; i++) {
      const a = i*pi/12;
      wheel.rod(steel,.003,[(i%2 ? .04 : -.04),0,0],[0,.305*Math.sin(a),.305*Math.cos(a)]);
    }
    wheel.box(brass,.026,.08,.025,0,.24,0);
    const bike = new T.Group(), frame = batch('frame');
    // Short cranks and a low saddle fit the keeper's 34 cm leg span.
    const crank = [0,.51,-.37], seat = [0,.58,-.22], head = [0,.72,-.76];
    frame.rod(green,.027,crank,seat);
    frame.rod(green,.031,crank,head);
    frame.rod(green,.021,seat,head);
    frame.rod(steel,.019,seat,[0,.65,-.2]);
    frame.add(new T.SphereGeometry(1,16,8).scale(.137,.05,.175),leather,0,.65,-.2);
    frame.rod(green,.036,[0,.62,-.79],[0,.83,-.74]);
    frame.rod(steel,.019,[0,.83,-.74],[0,.92,-.69]);
    frame.ring(brass,.087,.013,.09,crank[1],crank[2]);
    frame.ring(ink,.038,.009,.09,.275,.27);
    const arms=batch('cranks'),pedals=[];
    for (const s of sides) {
      const rear = [s*.07,.275,.27];
      frame.rod(green,.015,rear,seat);
      frame.rod(green,.016,rear,crank);
      frame.rod(green,.021,[s*.07,.275,-.87],[s*.035,.67,-.78]);
      frame.rod(ink,.006,[.09,crank[1]+s*.087,crank[2]],[.09,.275+s*.038,.27]);
      arms.rod(steel,.014,[s*.11,0,0],[s*.11,s*.068,0]);
      const pad=batch('pedal');
      pad.box(ink,.134,.032,.09,0,0,0);
      pedals.push(pad.finish());
      frame.rod(steel,.017,[0,.92,-.69],[s*.26,.95,-.59]);
      frame.rod(leather,.025,[s*.26,.95,-.59],[s*.28,.95,-.44]);
      frame.rod(brass,.012,rear,[s*.085,.6,.39]);
      frame.rod(brass,.012,[s*.085,.6,.48],[s*.085,.6,-.06]);
    }
    for (let i=0;i<5;i++) frame.box(teak,.19,.024,.085,0,.615,.105*i);
    frame.rod(brass,.065,[0,.82,-.75],[0,.82,-.87]);
    frame.rod(ivory,.052,[0,.82,-.87],[0,.82,-.89]);
    frame.box(0xb33228,.08,.05,.035,0,.59,.49);
    const front = wheel.finish(), rear = front.clone();
    front.scale.setScalar(.275/.366);rear.scale.copy(front.scale);
    front.position.set(0,.275,-.87);
    rear.position.set(0,.275,.27);
    arms.rod(steel,.015,[-.11,0,0],[.11,0,0]);
    const axle=arms.finish();axle.position.set(...crank);
    function pedal(angle){
      axle.rotation.x=angle;
      pedals.forEach((pad,i)=>pad.position.set(sides[i]*.16,sides[i]*.068,0).applyQuaternion(axle.quaternion).add(axle.position));
    }
    pedal(0);
    bike.add(frame.finish(), front, rear, axle, ...pedals);

    const boat = new T.Group(), hull = batch('hull');
    // Loft the planks between transverse sections, raising the sheer at the bow.
    const sections = [[-1.7,.018,.2],[-1.35,.37,.1],[-.8,.6,.03],[0,.69,0],[.8,.63,.02],[1.32,.49,.07],[1.6,.36,.12]];
    const profile = [[0,-.18],[.64,-.13],[.88,.045],[.96,.18],[1,.31]];
    const planks = [teak,green,ivory,green];
    for (const s of sides) {
      for (let j=0;j<planks.length;j++) {
        const vertices = [], faces = [];
        for (const [z,width,rise] of sections) {
          const i = vertices.length/3;
          for (const [u,y] of [profile[j],profile[j+1]]) vertices.push(s*u*width,y+rise,z);
          if (i) faces.push(i-2,i-1,i,i,i-1,i+1);
        }
        const strip = new T.BufferGeometry();
        strip.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
        strip.setIndex(faces);
        strip.computeVertexNormals();
        hull.add(strip,planks[j]);
      }
      let previous;
      for (const [z,width,rise] of sections) {
        const edge = [s*width,.31+rise,z];
        if (previous) hull.rod(honey,.036,previous,edge);
        hull.rod(teak,.024,[s*width*.6,0,z],edge);
        previous = edge;
      }
      hull.rod(brass,.028,[s*.68,.3,-.34],[s*.68,.44,-.34]);
    }
    hull.box(teak,.71,.49,.055,0,.18,1.59);
    for (let i=-3;i<=3;i++) hull.box(i%2 ? honey : teak,.114,.04,2.72-.12*Math.abs(i),i*.12,.01,0);
    for (const z of [-1,-.2,.86]) {
      const w = z === -1 ? .99 : z === -.2 ? 1.31 : 1.19;
      hull.box(teak,w,.075,.31,0,.2825,z);
      for (const s of sides) hull.box(honey,w,.015,.022,0,.325,z+s*.126);
    }
    boat.add(hull.finish());
    const oars = sides.map(s => {
      const part = batch('oar');
      part.rod(honey,.026,[-s*.5,0,0],[s*1.04,0,0]);
      part.rod(leather,.032,[-s*.54,0,0],[-s*.36,0,0]);
      part.add(new T.SphereGeometry(1,12,8).scale(.31,.024,.102),teak,s*1.14,0,0);
      part.box(ivory,.05,.045,.18,s*1.23,0,0);
      const oar = part.finish();
      oar.position.set(s*.68,.425,-.34);
      boat.add(oar);
      return oar;
    });

    const racks = batch('racks');
    const supplies = islandEstate.stations.map(station => {
      const {kind,x,landX,railX} = station, isBike = kind === 'bike';
      const z = isBike ? station.parkZ : station.z;
      const supply = (isBike ? bike : boat).clone();
      supply.name = `${kind}-supply`;
      supply.position.set(x,isBike ? 0 : -.45,z);
      if (isBike) {
        for (const s of sides) {
          const post = [railX,.79,z+s*.62];
          racks.rod(green,.035,[railX,0,post[2]],post);
          racks.rod(brass,.061,[railX,0,post[2]],[railX,.1,post[2]]);
          racks.rod(brass,.046,post,[railX,.85,post[2]]);
        }
        racks.rod(green,.033,[railX,.79,z-.62],[railX,.79,z+.62]);
      } else {
        // Fold the spare oars along the gunwales. Mooring posts flank the landing.
        supply.children.filter(c => c.name === 'oar').forEach((o,i) => { o.rotation.y = -sides[i]*pi/2; });
        for (const s of sides) {
          racks.rod(teak,.095,[landX,-.4,z+s*1.95],[landX,.51,z+s*1.95]);
          racks.rod(brass,.11,[landX,.51,z+s*1.95],[landX,.58,z+s*1.95]);
        }
        racks.rod(teak,.05,[landX,.39,z-2.13],[landX,.39,z-1.77]);
        const line = batch('mooring');
        line.rod(ivory,.018,[landX-x,.84,-1.95],[0,.51,-1.7]);
        supply.add(line.finish());
      }
      root.add(supply);
      return {station,supply};
    });
    bike.name = 'bike-ridden';
    boat.name = 'boat-ridden';
    bike.visible = boat.visible = false;
    root.add(racks.finish(),bike,boat);

    let borrowed, lastTime = 0, stroke = 0;
    function update({form,x,z,yaw,speed}, t) {
      const dt = Math.max(0,t-lastTime);
      lastTime = t;
      bike.visible = form === 'bike';
      boat.visible = form === 'boat';
      if (borrowed && borrowed.station.kind !== form) {
        borrowed.supply.visible = true;
        borrowed = null;
      }
      if (!bike.visible && !boat.visible) return;
      if (!borrowed) {
        let nearest = Infinity;
        for (const entry of supplies) {
          const s = entry.station, d = Math.hypot(s.x-x,s.z-z);
          if (s.kind === form && d < nearest) { borrowed = entry; nearest = d; }
        }
        borrowed.supply.visible = false;
      }
      if (bike.visible) {
        bike.position.set(x,0,z);
        bike.rotation.y = yaw;
        front.rotation.x -= speed*dt/.275;
        rear.rotation.x = front.rotation.x;
        pedal(front.rotation.x*.038/.087);
      } else {
        boat.position.set(x,-.45,z);
        boat.rotation.y = yaw;
        stroke += dt * Math.sign(speed) * Math.min(4.6,Math.abs(speed)*2);
        // Feather along the hull when alongside the dock or either bank.
        const reach = T.MathUtils.smoothstep(bankGap(x,z),1.92,3);
        oars.forEach((oar,i) => {
          const sweep = -(1-reach)*pi/2 + reach*.6*Math.sin(stroke);
          const feather = sides[i]*.55*Math.sin(stroke);
          oar.rotation.set(feather,sides[i]*sweep,-sides[i]*reach*(.25+.18*Math.cos(stroke)),'YZX');
        });
      }
    }
    return {root,update,pedals};
  }
  // The two scripts load concurrently; defer access to the shared survey.
  return {canRide,get stations(){return islandEstate.stations},build};
})();
