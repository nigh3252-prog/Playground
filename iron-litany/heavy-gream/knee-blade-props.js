import * as T from 'three';

const up = new T.Vector3(0, 1, 0);

function knifeMesh() {
  const depth = .18;
  const vertices = [-.48,0,0, .48,0,0, 0,0,-depth, 0,0,depth,
    -.52,.19,0, .52,.19,0, 0,.19,-depth, 0,.19,depth,
    -.29,.72,0, .44,.72,0, 0,.72,-.095, 0,.72,.095,
    .16,1,0];
  const order = [0,2,1, 0,1,3];
  const contour = [0,3,1,2];
  for (const base of [0,4]) {
    for (let i=0; i<4; i++) {
      const a = base+contour[i], b = base+contour[(i+1)%4];
      order.push(a,b,a+4,b,b+4,a+4);
    }
  }
  for (let i=0; i<4; i++) order.push(8+contour[i],8+contour[(i+1)%4],12);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(order);
  const facets = geometry.toNonIndexed();
  facets.computeVertexNormals();
  const color = [];
  const shades = ['#e1f2f8','#8babc0','#c9e5f3','#6c91a9'].map(value => new T.Color(value));
  for (let i=0; i<facets.attributes.position.count; i++) {
    const shade = shades[Math.floor((i-6)/6+4)%4];
    color.push(shade.r,shade.g,shade.b);
  }
  facets.setAttribute('color',new T.Float32BufferAttribute(color,3));
  const steel = new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.19,
    emissive:0x465665,emissiveIntensity:.13,side:T.DoubleSide});
  const group = new T.Group();
  group.add(new T.Mesh(facets,steel));
  const cuff = new T.Mesh(new T.BoxGeometry(.91,.12,.46),new T.MeshStandardMaterial({color:0x608ba7,roughness:.53}));
  cuff.position.y = .065;
  group.add(cuff);
  group.visible = false;
  return group;
}

function kneeCarrier(anchor) {
  const carrier = new T.Group();
  carrier.position.fromArray(anchor);
  const stroke = new T.Vector3();
  const steel = new T.MeshStandardMaterial({color:0xc1d0da,roughness:.29,metalness:.43});
  const graphite = new T.MeshStandardMaterial({color:0x364755,roughness:.49,metalness:.18});
  const blue = new T.MeshStandardMaterial({color:0x648aa9,roughness:.44,metalness:.17});
  const part = (geometry,material,x,y=0) => {
    const piece = new T.Mesh(geometry,material);
    piece.position.set(x,y,0);
    carrier.add(piece);
    return piece;
  };
  part(new T.CylinderGeometry(.18,.2,.105,8),blue,0,.02);
  const piston = part(new T.CylinderGeometry(.079,.101,1,8),graphite,0);
  const guides = [-.107,.107].map(x => part(new T.BoxGeometry(.035,1,.064),steel,x));
  const collar = part(new T.CylinderGeometry(.153,.127,.093,8),blue,0);
  const tip = part(new T.CylinderGeometry(.096,.11,.059,8),steel,0);
  function place(point) {
    stroke.fromArray(point).sub(carrier.position);
    const length = stroke.length();
    carrier.visible = length > .013;
    if (!carrier.visible) return;
    carrier.quaternion.setFromUnitVectors(up,stroke.divideScalar(length));
    piston.position.y = length*.5;
    piston.scale.y = length;
    for (const guide of guides) {
      guide.position.y = length*.52;
      guide.scale.y = length*.77;
    }
    collar.position.y = length-.05;
    tip.position.y = length-.009;
  }
  return {carrier,place};
}

export function createKneeBladeProps(model, knifeRoll, mounts = [], followAttachments = false) {
  const axis = new T.Vector3(), roll = new T.Quaternion();
  const node = name => model.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
  const knives = new Map(['Knee.R','Knee.L'].map(name => {
    const blade = knifeMesh();
    blade.name = `${name} blade`;
    node(name).add(blade);
    return [name,blade];
  }));
  const carriers = new Map(mounts.map(({node:name,anchor,point}) => {
    const mount = kneeCarrier(anchor);
    mount.carrier.name = `${name} blade carrier`;
    node(name).add(mount.carrier);
    mount.place(point);
    mount.carrier.visible = !followAttachments && mount.carrier.visible;
    return [name,mount];
  }));
  function pose(attachments = [], reach = 1) {
    for (const blade of knives.values()) blade.visible = false;
    if (followAttachments) for (const {carrier} of carriers.values()) carrier.visible = false;
    for (const entry of attachments) {
      const blade = knives.get(entry.node);
      if (!blade || entry.length < .013) continue;
      blade.position.fromArray(entry.point);
      blade.quaternion.setFromUnitVectors(up,axis.fromArray(entry.axis).normalize());
      blade.quaternion.multiply(roll.setFromAxisAngle(up,knifeRoll[entry.node]??0));
      blade.scale.set(entry.width*1.26,entry.length*reach,entry.width);
      blade.visible = true;
      if (followAttachments) carriers.get(entry.node)?.place(entry.point);
    }
  }
  return {knives,pose};
}
