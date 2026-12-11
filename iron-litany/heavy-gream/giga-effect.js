import * as T from 'three';

const {lerp, smoothstep} = T.MathUtils;
const up = new T.Vector3(0, 1, 0);

const surfaceVertex = `
  varying vec3 local;
  varying vec3 viewNormal;
  void main() {
    local = position;
    viewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const plasmaFragment = `
  uniform float tick, power, glow;
  uniform vec3 blue, cyan, white;
  varying vec3 local;
  varying vec3 viewNormal;
  void main() {
    float face = abs(normalize(viewNormal).z);
    float curl = sin(local.x*9. + local.y*13. - local.z*4. + tick*.71);
    float filament = pow(.5+.5*sin(local.y*23. + 1.5*curl + local.z*7. - tick*.83), 10.);
    float light = smoothstep(.07,.91,face + .13*filament);
    vec3 shell = mix(blue, cyan, smoothstep(0.,.52, face + .12*filament));
    shell = mix(shell, white, clamp(.93*light + .18*filament,0.,1.));
    float rim = smoothstep(.015,.25,face) * (1.-smoothstep(.28,.87,face));
    float alpha = power * mix(.48 + .34*light + .06*filament, rim*.35, glow);
    gl_FragColor = vec4(mix(shell, mix(blue,cyan,.6), glow), alpha);
    #include <colorspace_fragment>
  }
`;

const ringFragment = `
  uniform float tick, power, glow;
  uniform vec3 blue, cyan, white;
  varying vec3 local;
  varying vec3 viewNormal;
  void main() {
    float angle = atan(local.z,local.x);
    float running = .5+.5*sin(5.*angle + tick*.61 + .55*sin(3.*angle-tick*.4));
    float cuts = smoothstep(.015,.36, .5+.5*cos(9.*angle + tick*.29));
    float segment = mix(1.,cuts,.56*smoothstep(22.,36.,tick));
    vec3 edge = mix(cyan,white,pow(running,3.)*.92);
    gl_FragColor = vec4(mix(edge,blue,glow*.62),power*segment*mix(.82,.28,glow));
    #include <colorspace_fragment>
  }
`;

const columnVertex = `
  uniform float tick, glow;
  varying vec3 local;
  varying vec3 viewNormal;
  void main() {
    local = position;
    viewNormal = normalize(normalMatrix * normal);
    float angle = atan(position.z,position.x);
    float crest = sin(4.*angle + position.y*16. - tick*1.18);
    float ripple = sin(9.*angle - position.y*33. + tick*2.1);
    float throat = .63 + .37*smoothstep(0.,.12,position.y);
    vec3 point = position;
    point.xz *= throat*(.90 + .058*crest + .036*ripple + .025*glow);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.);
  }
`;

const columnFragment = `
  uniform float tick, power, glow;
  uniform vec3 blue, cyan, white;
  varying vec3 local;
  varying vec3 viewNormal;
  void main() {
    float angle = atan(local.z,local.x);
    float face = abs(normalize(viewNormal).z);
    float filament = pow(.5+.5*sin(3.*angle + local.y*27. - tick*1.44), 12.);
    float stepRing = pow(.5+.5*sin(local.y*88. - tick*2.3 + sin(angle*3.)), 8.);
    float envelope = smoothstep(0.,.035,local.y) * (1.-smoothstep(.86,1.,local.y));
    float fractures = .65+.35*smoothstep(.13,.49,.5+.5*sin(local.y*28. - tick));
    envelope *= mix(1.,fractures,smoothstep(33.,40.,tick));
    float hot = smoothstep(.17,.91, face) * (1.-.77*glow);
    vec3 hue = mix(blue,cyan,clamp(.45+.72*face+.35*filament,0.,1.));
    hue = mix(hue,white, clamp(.9*hot + .73*filament + .19*stepRing,0.,1.));
    float alpha = power*envelope*mix(.63 + .32*hot, .12+.36*filament+.18*stepRing, glow);
    gl_FragColor = vec4(hue,alpha);
    #include <colorspace_fragment>
  }
`;

const deckFragment = `
  uniform float tick, power, glow;
  uniform vec3 blue, cyan, white;
  varying vec3 local;
  varying vec3 viewNormal;
  float deckRing(float radius, float center, float width) {
    return 1.-smoothstep(width*.30,width,abs(radius-center));
  }
  void main() {
    float radius = length(local.xz);
    float contact = 1.-smoothstep(.08,.86,radius);
    float rim = deckRing(radius,.83,.075);
    float inner = deckRing(radius,.51,.021);
    float angle = atan(local.z,local.x);
    float pulse = .44+.56*pow(.5+.5*sin(7.*angle - tick*1.4), 2.);
    float alpha = power*(.24*contact + .49*rim*pulse + .39*inner);
    gl_FragColor = vec4(mix(blue,cyan,.35+.65*max(rim,inner)),alpha);
    #include <colorspace_fragment>
  }
`;

function surfaceMaterial(palette, fragmentShader, {glow = false, depthWrite = false, vertexShader = surfaceVertex} = {}) {
  return new T.ShaderMaterial({
    uniforms:{blue:{value:palette.blue}, cyan:{value:palette.cyan}, white:{value:palette.white},
      tick:{value:0}, power:{value:0}, glow:{value:Number(glow)}},
    vertexShader, fragmentShader, transparent:true, depthWrite, toneMapped:false,
    blending:glow ? T.AdditiveBlending : T.NormalBlending,
  });
}

function addMesh(parent, name, geometry, material, renderOrder) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.renderOrder = renderOrder;
  parent.add(mesh);
  return mesh;
}

function updateSurface(mesh, tick, power) {
  mesh.visible = power > .008;
  mesh.material.uniforms.tick.value = tick;
  mesh.material.uniforms.power.value = power;
}

function ring(root, name, palette, bright, aura) {
  const group = new T.Group();
  group.name = name;
  root.add(group);
  const halo = addMesh(group, `${name} aura`, aura, surfaceMaterial(palette, ringFragment, {glow:true}), 15);
  const rim = addMesh(group, `${name} rim`, bright, surfaceMaterial(palette, ringFragment, {glow:true}), 16);
  rim.material.uniforms.glow.value = 0;
  return (sample, tick, offset) => {
    const [radius, height, power] = sample;
    group.visible = power > .008;
    if (!group.visible) return;
    group.position.set(offset.x,height+offset.y,offset.z);
    group.scale.setScalar(radius);
    updateSurface(halo, tick, power);
    updateSurface(rim, tick, power);
  };
}

function motes(root, palette) {
  const count = 36;
  const paint = new T.MeshBasicMaterial({color:0xffffff, transparent:true, depthWrite:false,
    toneMapped:false, blending:T.AdditiveBlending});
  const field = new T.InstancedMesh(new T.OctahedronGeometry(1, 0), paint, count);
  field.name = 'Giga sparks';
  field.frustumCulled = false;
  field.renderOrder = 17;
  field.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(field);
  const shard = new T.Object3D(), direction = new T.Vector3(), color = new T.Color();
  const seeds = Array.from({length:count}, (_, i) => ({
    angle:i*2.39996323, phase:(i*.381966)%1, reach:.66+.34*((i*.618034+.2)%1),
    slope:(2*i+1)/count-1,
  }));
  return (tick, ball, column, offset) => {
    const power = Math.max(ball[3]*.72, column[3]*(1-smoothstep(tick,27,38)));
    field.visible = power > .045;
    if (!field.visible) return;
    paint.opacity = power*.89;
    for (const [i,seed] of seeds.entries()) {
      const age = (tick*.104+seed.phase)%1;
      const lifespan = smoothstep(age,0,.12)*(1-smoothstep(age,.56,1));
      const lifting = smoothstep(tick,22.1,25.6);
      const angle = seed.angle + tick*lerp(.069,.24,lifting);
      const x = Math.cos(angle), z = Math.sin(angle);
      const envelope = Math.sqrt(1-seed.slope**2);
      const release = ball[0]*envelope*(.76+.25*age)*seed.reach;
      const radius = lerp(release, column[0]*(1.02+.66*seed.reach), lifting);
      const height = lerp(ball[2]+seed.slope*ball[1]*.92, column[1]*(.055+age*.87), lifting);
      shard.position.set(x*radius, height, z*radius).add(offset);
      direction.set(x*(1-lifting), lerp(seed.slope,1,lifting), z*(1-lifting)).normalize();
      shard.quaternion.setFromUnitVectors(up,direction);
      const width = .038*(.55+.45*seed.reach)*lifespan;
      shard.scale.set(width,(.08+.13*age)*lifespan,width);
      shard.updateMatrix();
      field.setMatrixAt(i,shard.matrix);
      color.copy(i%3===0 ? palette.white : palette.cyan).multiplyScalar(.45+.55*lifespan);
      field.setColorAt(i,color);
    }
    field.instanceMatrix.needsUpdate = true;
    field.instanceColor.needsUpdate = true;
  };
}

export function createGigaCrush(model, scene, spec) {
  const root = new T.Group();
  root.name = 'Giga Crush';
  root.visible = false;
  root.position.fromArray(spec.anchor);
  model.add(root);
  const ignitionDirection = new T.Vector3(...spec.ignition.direction).normalize();
  const ignition = new T.Vector3(), floor = new T.Vector3(), worldScale = new T.Vector3();
  const palette = {blue:new T.Color(spec.colors.blue), cyan:new T.Color(spec.colors.cyan),
    white:new T.Color(spec.colors.white)};
  const light = new T.PointLight(palette.cyan, 0, 8, 2);
  light.name = 'Giga light';
  scene.add(light);

  const sphere = new T.SphereGeometry(1, 48, 28);
  const ballHalo = addMesh(root, 'Giga plasma aura', sphere,
    surfaceMaterial(palette, plasmaFragment, {glow:true}), 10);
  const ballShell = addMesh(root, 'Giga plasma shell', sphere,
    surfaceMaterial(palette, plasmaFragment, {depthWrite:true}), 12);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 36, 24, true).translate(0,.5,0);
  const columnGlow = addMesh(root, 'Giga column aura', cylinder,
    surfaceMaterial(palette, columnFragment, {glow:true,vertexShader:columnVertex}), 11);
  const columnShell = addMesh(root, 'Giga electric column', cylinder,
    surfaceMaterial(palette, columnFragment, {vertexShader:columnVertex}), 13);
  const columnCrest = addMesh(root, 'Giga column crest', sphere,
    surfaceMaterial(palette, plasmaFragment), 14);

  const thinRing = new T.TorusGeometry(1, .006, 6, 92).rotateX(Math.PI/2);
  const softRing = new T.TorusGeometry(1, .017, 8, 92).rotateX(Math.PI/2);
  const drawShock = ring(root, 'Giga shock front', palette, thinRing, softRing);
  const drawCollar = ring(root, 'Giga column ring', palette, thinRing, softRing);
  const ground = addMesh(root, 'Giga deck glow', new T.CircleGeometry(1,64).rotateX(-Math.PI/2),
    surfaceMaterial(palette, deckFragment, {glow:true}), 8);
  ground.position.y = .006;
  const drawSparks = motes(root, palette);
  const keys = spec.keys;
  const first = keys[0].tick, last = keys.at(-1).tick;

  return (tick, enabled) => {
    root.visible = Boolean(enabled && tick >= first && tick < last);
    light.intensity = 0;
    if (!root.visible) return;
    const index = keys.findLastIndex(key => key.tick <= tick);
    const old = keys[index], next = keys[index+1];
    const weight = smoothstep(tick,old.tick,next.tick);
    const at = name => old[name].map((value,i) => lerp(value,next[name][i],weight));
    const ball = at('ball'), column = at('column'), deck = at('deck');
    const [width, height, center, glow] = ball;
    const [beamWidth, beamHeight, beamPower] = column;
    // The charge starts just outside the armor, then floods the full chassis.
    const lead = spec.ignition.lead*(1-smoothstep(tick,15,spec.ignition.settled));
    ignition.copy(ignitionDirection).multiplyScalar(lead);
    ballShell.position.copy(ignition).addScaledVector(up,center);
    ballHalo.position.copy(ballShell.position);
    ballShell.scale.set(width, height, width);
    ballHalo.scale.copy(ballShell.scale).multiplyScalar(1.07);
    columnShell.scale.set(beamWidth, beamHeight, beamWidth);
    columnGlow.scale.set(beamWidth*1.32,beamHeight,beamWidth*1.32);
    columnCrest.position.y = beamHeight*.88;
    columnCrest.scale.set(beamWidth*.90,beamWidth*.57,beamWidth*.90);
    ground.scale.setScalar(deck[0]);
    updateSurface(ballShell,tick,glow);
    updateSurface(ballHalo,tick,glow);
    updateSurface(columnShell,tick,beamPower);
    updateSurface(columnGlow,tick,beamPower);
    updateSurface(columnCrest,tick,beamPower*.53);
    updateSurface(ground,tick,deck[1]);
    drawShock(at('wave'),tick,ignition);
    drawCollar(at('collar'),tick,floor);
    drawSparks(tick,ball,column,ignition);
    root.localToWorld(light.position.copy(ignition).addScaledVector(up,lerp(center,1.74,beamPower)));
    scene.worldToLocal(light.position);
    const scale = root.getWorldScale(worldScale).x;
    light.distance = 8*scale;
    light.intensity = 9.8*Math.max(glow,beamPower*.69)*scale**2;
  };
}
