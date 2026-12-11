import * as T from 'three';

const {smoothstep} = T.MathUtils;
const tau = 2*Math.PI;
const up = new T.Vector3(0,1,0);
const palettes = {
  amber: ['#fff3c8','#ffb32c','#e64a16'],
  gold: ['#fffde5','#ffda69','#ff882a'],
  brass: ['#fff6dc','#f9ac62','#c2e7ff'],
  ice: ['#edffff','#4de5ff','#2461ff'],
};

// A sculpted profile along +Y. The offset facets expose different contours as the camera orbits.
function volumeGeometry(profile, colors, sides, twist) {
  const positions = [], shades = [], indices = [];
  const shade = new T.Color();
  for (const [row,[height,radius,tone]] of profile.entries()) {
    const base = tone < .5 ? colors[0] : colors[1];
    const edge = tone < .5 ? colors[1] : colors[2];
    for (let j=0;j<sides;j++) {
      const angle = j*tau/sides+twist*height;
      const ridge = 1+.18*Math.sin(j*2.17+row*.72)+.08*Math.cos(j*3.7+row);
      positions.push(radius*ridge*Math.cos(angle),height,radius*ridge*Math.sin(angle));
      shade.copy(base).lerp(edge,(tone% .5)*2).multiplyScalar(.81+.19*Math.cos(j*1.5+row*.45));
      shades.push(shade.r,shade.g,shade.b);
      if (row===0) continue;
      const a = (row-1)*sides+j, b = (row-1)*sides+(j+1)%sides;
      indices.push(a,a+sides,b,b,a+sides,b+sides);
    }
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  mesh.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

function material(color, additive = false) {
  return new T.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false,toneMapped:false,
    blending:additive?T.AdditiveBlending:T.NormalBlending});
}

function flashGeometry(dart) {
  const source = dart.getAttribute('position');
  const vertices = [], tip = new T.Vector3(), rotation = new T.Quaternion(), point = new T.Vector3();
  const beams = [[0,1,0,1.31,.29],[-.2,-1,.2,.46,.24]];
  for (let ray=0;ray<7;ray++) {
    const angle = ray*2.39996323;
    beams.push([Math.cos(angle),.16+.49*(ray%3),Math.sin(angle),.64+.11*(ray%4),.15+.04*(ray%2)]);
  }
  for (const [x,y,z,length,width] of beams) {
    tip.set(x,y,z).normalize();
    rotation.setFromUnitVectors(up,tip);
    for (let i=0;i<source.count;i++) {
      point.set(source.getX(i)*width,(source.getY(i)*.55+.46)*length,source.getZ(i)*width*.81);
      point.applyQuaternion(rotation);
      vertices.push(point.x,point.y,point.z);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createEffectMeshes() {
  const core = new T.IcosahedronGeometry(1,1);
  const dart = new T.OctahedronGeometry(1,0);
  const flare = flashGeometry(dart);
  const arc = new T.TorusGeometry(1,.055,5,14,Math.PI*.70).rotateX(Math.PI/2);
  const profile = [[0,.12,0],[.07,.38,.11],[.19,.55,.38],[.39,.48,.59],[.64,.30,.73],[.87,.17,.91],[1,0,.99]];
  const inner = [[0,.14,0],[.11,.32,0],[.30,.31,.02],[.55,.23,.22],[.81,.16,.49],[1,0,.67]];
  const colors = Object.fromEntries(Object.entries(palettes).map(([name,values])=>[name,values.map(value=>new T.Color(value))]));
  const jets = Object.fromEntries(['amber','ice'].map(name=>[name,[
    volumeGeometry(profile,colors[name],10,name==='ice'?.56:.33),
    volumeGeometry(inner,colors[name],8,-.28),
  ]]));
  const spread = [[0,.55,.09],[.05,.78,.12],[.19,.68,.27],[.40,.54,.54],[.63,.37,.70],[.88,.20,.92],[1,0,.99]];
  const rise = [[0,.38,0],[.10,.53,0],[.34,.38,.14],[.62,.27,.34],[.84,.12,.63],[1,0,.83]];
  const eruption = [volumeGeometry(spread,colors.ice,12,.43), volumeGeometry(rise,colors.ice,9,-.34)];
  const blade = volumeGeometry([[0,.26,0],[.09,.63,.15],[.30,.50,.24],[.74,.41,.46],[.92,.21,.64],[1,0,.91]],
    colors.ice,4,.12);
  const transform = new T.Object3D(), direction = new T.Vector3(), tint = new T.Color();

  function piece(root,geometry,paint,order) {
    const mesh = new T.Mesh(geometry,paint);
    mesh.renderOrder = order;
    root.add(mesh);
    return mesh;
  }

  function hoop(root,color,order) {
    const arcs = new T.Group();
    const paint = material(color,true);
    const first = piece(arcs,arc,paint,order), second = piece(arcs,arc,paint,order);
    first.rotation.y = .25;
    second.rotation.y = Math.PI+.39;
    root.add(arcs);
    return {arcs,paint};
  }

  function ring(ring, length, radius, spin, alpha) {
    ring.arcs.position.y = length;
    ring.arcs.scale.set(radius,radius*.64,radius);
    ring.arcs.rotation.y = spin;
    ring.arcs.visible = alpha>.02;
    ring.paint.opacity = alpha;
  }

  function sparkField(root,count) {
    const paint=material('#ffffff',true);
    const mesh=new T.InstancedMesh(dart,paint,count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;
    mesh.renderOrder=14;
    root.add(mesh);
    const rays = Array.from({length:count},(_,i)=>{
      const angle = i*2.39996323;
      return {x:Math.cos(angle), z:Math.sin(angle), start:(i*.381966)%1,
        reach:.55+.90*((i*.618035+.11)%1), spread:.32+.64*((i*.231+.37)%1)};
    });
    return {mesh,paint,rays};
  }

  function paintSparks(field, elapsed, power, spec, shades, stream) {
    const {mesh,paint,rays} = field;
    paint.opacity = Math.min(1,power*1.2);
    for (const [i,ray] of rays.entries()) {
      const age = stream ? (elapsed*.095*ray.reach+ray.start)%1 : elapsed;
      const thrust = stream ? age : 1-.78*(1-age)**2;
      const alpha = stream
        ? smoothstep(age,0,.10)*(1-smoothstep(age,.55,1))
        : 1-smoothstep(age,.18,.97);
      const scatter = spec.radius*ray.spread*(.30+thrust*(stream?1.03:1.38));
      const travel = spec.length*ray.reach*(.10+thrust*(stream?.88:1.03));
      transform.position.set(ray.x*scatter,travel,ray.z*scatter);
      direction.set(ray.x*ray.spread,ray.reach*(stream?2:1.25),ray.z*ray.spread).normalize();
      transform.quaternion.setFromUnitVectors(up,direction);
      const width = spec.radius*(.018+.020*ray.reach)*Math.max(.001,alpha);
      const length = spec.length*(stream?.055:.18)*ray.reach*Math.max(.001,alpha);
      transform.scale.set(width,length,width*.78);
      transform.updateMatrix();
      mesh.setMatrixAt(i,transform.matrix);
      tint.copy(i%3===0?shades[0]:shades[i%3]).multiplyScalar(.33+alpha*.67);
      mesh.setColorAt(i,tint);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  function createJet(root,spec,shades) {
    const fromDeck = spec.form==='eruption';
    const [bodyShape,innerShape] = fromDeck ? eruption : jets[spec.palette];
    const shell = piece(root,bodyShape,material('#ffffff',true),9);
    const flame = piece(root,bodyShape,material('#ffffff'),10);
    const hot = piece(root,innerShape,material('#ffffff'),11);
    for (const mesh of [shell,flame,hot]) mesh.material.vertexColors=true;
    const throat = piece(root,core,material(shades[0],true),12);
    const cold = spec.palette==='ice';
    const tongues = Array.from({length:3},(_,i)=>{
      const volume = piece(root,innerShape,material(shades[i===0?1:2],true),11);
      volume.rotation.z = ((cold?.23:.13)+i*.067)*(i===1?-1:1);
      volume.rotation.x = (i-1)*.24;
      return volume;
    });
    const rings = [hoop(root,shades[1],12),hoop(root,shades[2],12)];
    const sparks = sparkField(root,spec.sparks);

    return (progress,power,time)=>{
      const pulse = .94+.065*Math.sin(time*2.2)+.038*Math.sin(time*4.63+.7);
      const growth = fromDeck ? .34+.71*smoothstep(progress,0,.42) : 1;
      const taper = fromDeck ? 1.14-.61*smoothstep(progress,.18,.92) : 1;
      const length = spec.length*(.23+.77*power)*pulse*growth;
      const radius = spec.radius*(.42+.58*Math.sqrt(power))*taper;
      shell.scale.set(radius*1.42,length*1.08,radius*1.38);
      shell.material.opacity=.28*power;
      flame.scale.set(radius,length,radius);
      flame.material.opacity=Math.min(.91,power*1.12);
      hot.scale.set(radius*.79,length*(.79+.09*pulse),radius*.79);
      hot.material.opacity=Math.min(1,power*1.65);
      throat.position.y = length*.045;
      throat.scale.set(radius*.18,radius*.45,radius*.18);
      throat.material.opacity=.56*power;
      for (const [i,tongue] of tongues.entries()) {
        const angle = i*tau/3+time*.18;
        const flicker = .68+.19*Math.sin(time*1.7+i*2.1);
        const reach = radius*(cold?.42:.24);
        tongue.position.set(Math.cos(angle)*reach,length*.15,Math.sin(angle)*reach);
        tongue.scale.set(radius*.65,length*flicker,radius*.62);
        tongue.material.opacity=power*(.46-i*.08);
      }
      for (const [i,band] of rings.entries()) {
        if (fromDeck && i===0) {
          ring(band,.04,spec.radius*(.42+1.28*smoothstep(progress,0,.65)),progress*.66,
            power*(1-smoothstep(progress,.25,.85)));
          continue;
        }
        const wave = (time*.16+i*.53)%1;
        ring(band,length*(.08+wave*.81),radius*(.28+wave*.65),time*.12+i,
          power*(1-wave)*.84*smoothstep(wave,0,.07));
      }
      paintSparks(sparks,time,power,{length,radius},shades,true);
    };
  }

  function createBurst(root,spec,shades) {
    const flash = piece(root,flare,material(shades[0]),13);
    const bloom = piece(root,flare,material(shades[1],true),10);
    const rings = Array.from({length:spec.rings},(_,i)=>hoop(root,shades[i*2],12));
    const sparks = sparkField(root,spec.sparks);

    return (progress,power)=>{
      const swell = 1-(1-progress)**3;
      const brightness = power*(1-smoothstep(progress,.02,.53));
      const hot = spec.radius*(.60+.58*swell)*(spec.flash??1);
      flash.position.y = spec.length*(.016+.19*swell);
      flash.scale.set(hot,hot*(1.18+.38*swell),hot);
      flash.material.opacity=brightness;
      bloom.position.y=flash.position.y;
      bloom.rotation.y = progress*.94+.24;
      bloom.scale.set(hot*1.51,hot*1.54,hot*1.51);
      bloom.material.opacity=brightness*.49;
      const spread = spec.radius*(.34+1.08*swell);
      for (const [i,band] of rings.entries()) {
        const alpha = i===0 ? (1-progress)*.65 : .68*smoothstep(progress,0,.12)*(1-smoothstep(progress,.22,.91));
        ring(band,spec.length*(.065+(.56-i*.26)*swell),spread*(1+i*.32),progress*(.85-i*1.6),power*alpha);
      }
      paintSparks(sparks,progress,power,{radius:spec.radius,length:spec.length},shades,false);
    };
  }

  function createBlade(root,spec,shades) {
    const edge=piece(root,blade,material('#ffffff'),11);
    const shell=piece(root,blade,material(shades[1],true),10);
    const seal=hoop(root,shades[1],12), sparks=sparkField(root,spec.sparks);
    edge.material.vertexColors=true;
    edge.rotation.y=.43;
    shell.rotation.y=.61;
    return (progress,power,time)=>{
      const length=spec.length*(.35+.65*Math.sqrt(power))*(.98+.025*Math.sin(time*3.8));
      const width=spec.radius*(.45+.55*power);
      edge.scale.set(width,length,width*.24);
      edge.material.opacity=Math.min(1,power*1.45);
      shell.scale.set(width*1.53,length*.94,width*.57);
      shell.material.opacity=.38*power;
      ring(seal,.06,width*(.74+.4*progress),time*.18,.74*power);
      paintSparks(sparks,time,power,{length:spec.length*.61,radius:width},shades,true);
    };
  }

  function createShockwave(root,spec,shades) {
    const inner=hoop(root,shades[0],13), outer=hoop(root,shades[1],12);
    const cracks=piece(root,flare,material(shades[1],true),11);
    const sparks=sparkField(root,spec.sparks);
    return (progress,power)=>{
      const spread=1-(1-progress)**2.6;
      const tail=1-smoothstep(progress,.20,.98);
      const radius=spec.radius*(.22+1.20*spread);
      ring(outer,.025,radius,progress*.8,power*tail);
      ring(inner,.07,radius*.74,-progress*.74,power*tail*.82);
      cracks.position.y=.035;
      cracks.scale.set(radius*.9,spec.length*(.43-.32*spread),radius*.87);
      cracks.material.opacity=power*tail*.63;
      paintSparks(sparks,progress,power,spec,shades,false);
    };
  }

  return function make(name,spec) {
    const root = new T.Group();
    root.name = name;
    root.visible = false;
    const shades = colors[spec.palette];
    const build = {burst:createBurst,blade:createBlade,jet:createJet,eruption:createJet,shockwave:createShockwave}[spec.form];
    const paint = build(root,spec,shades);
    return {root,color:shades[1],light:spec.light,paint};
  };
}
