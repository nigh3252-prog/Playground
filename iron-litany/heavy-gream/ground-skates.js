import * as T from 'three';

const Y = new T.Vector3(0, 1, 0);
const WALL = 0.078;

function metal(color, metalness = 0.65, roughness = 0.36) {
  return new T.MeshStandardMaterial({ color, metalness, roughness });
}

function part(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function bar(parent, material, [x, y, z], [width, height, length]) {
  return part(parent, new T.BoxGeometry(width, height, length), material, x, y, z);
}

function shaft(parent, material, a, b, radiusA, radiusB) {
  const start = new T.Vector3(...a);
  const end = new T.Vector3(...b);
  const axis = end.clone().sub(start);
  const shaft = part(parent, new T.CylinderGeometry(radiusB, radiusA, axis.length(), 12), material);
  shaft.position.copy(start).add(end).multiplyScalar(0.5);
  shaft.quaternion.setFromUnitVectors(Y, axis.normalize());
  return shaft;
}

function profile(points, thickness) {
  const section = new T.Shape();
  points.forEach(([z, y], i) => (i ? section.lineTo(z, y) : section.moveTo(z, y)));
  section.closePath();
  return new T.ExtrudeGeometry(section, {
    depth: thickness, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 1,
  }).rotateY(-Math.PI / 2).translate(thickness / 2, 0, 0);
}

function bearing(parent, materials, roller, drive) {
  const { radius, width, point, axis } = roller;
  const mount = new T.Group();
  mount.position.fromArray(point);
  mount.quaternion.setFromUnitVectors(Y, new T.Vector3(...axis).normalize());
  parent.add(mount);

  const spin = new T.Group();
  mount.add(spin);
  const band = width * 0.66;
  const bevel = (width - band) * 0.5;
  part(spin, new T.CylinderGeometry(radius, radius, band, 36), materials.tread);
  part(spin, new T.CylinderGeometry(radius * 0.88, radius, bevel, 36), materials.treadEdge, 0, (band + bevel) * 0.5);
  part(spin, new T.CylinderGeometry(radius, radius * 0.88, bevel, 36), materials.treadEdge, 0, -(band + bevel) * 0.5);

  for (const side of [-1, 1]) {
    const face = side * width * 0.5;
    part(spin, new T.CylinderGeometry(radius * 0.66, radius * 0.66, 0.038, 24), materials.bearing, 0, face);
    const ring = part(spin, new T.TorusGeometry(radius * 0.48, 0.009, 7, 24), materials.trim, 0, face + side * 0.024);
    ring.rotation.x = Math.PI * 0.5;
    for (let i = 0; i < 3; i++) {
      const angle = i * 2 * Math.PI / 3;
      part(spin, new T.CylinderGeometry(0.012, 0.012, 0.013, 7), materials.bolt,
        radius * 0.36 * Math.cos(angle), face + side * 0.029, radius * 0.36 * Math.sin(angle));
    }
    part(mount, new T.CylinderGeometry(radius * 0.23, radius * 0.32, 0.085, 12),
      drive ? materials.drive : materials.trim, 0, face + side * 0.051);
  }
  const stripe = part(spin, new T.BoxGeometry(0.032, band * 0.70, 0.006), materials.treadMark,
    0, 0, radius - 0.004);
  stripe.name = 'Tread timing mark';
  return { spin, radius };
}

function bogie(foot, rollers, materials) {
  const assembly = new T.Group();
  assembly.name = `${foot.name} ground skate`;
  foot.add(assembly);

  const [rear, idler, front] = rollers;
  const rearZ = rear.point[2], frontZ = front.point[2];
  const midZ = (rearZ + frontZ) * 0.5;
  const hubX = idler.point[0];
  const spread = Math.max(...rollers.map(({ width }) => width)) * 0.5;
  const cheek = profile([
    [rearZ - 0.16, -0.309], [rearZ - 0.10, -0.241], [rearZ + 0.17, -0.234],
    [midZ - 0.25, -0.189], [midZ + 0.19, -0.211], [frontZ + 0.07, -0.229],
    [frontZ + 0.18, -0.292], [frontZ + 0.12, -0.341], [frontZ - 0.08, -0.336],
    [midZ + 0.16, -0.312], [midZ - 0.23, -0.309], [rearZ + 0.12, -0.329],
    [rearZ - 0.07, -0.350],
  ], WALL);

  bar(assembly, materials.bearing, [hubX, -0.236, midZ], [spread * 2 + 0.10, 0.075, frontZ - rearZ - 0.12]);
  for (const side of [-1, 1]) {
    const cheekX = hubX + side * (spread + WALL * 0.48);
    part(assembly, cheek, materials.armor, cheekX);
    const outerX = cheekX + side * (WALL * 0.49 + 0.014);
    bar(assembly, materials.trim, [outerX, -0.246, midZ + 0.01], [0.025, 0.058, 0.39]);
    bar(assembly, materials.gasket, [outerX, -0.293, midZ - 0.024], [0.025, 0.036, 0.48]);
    for (let i = 0; i < 3; i++) {
      bar(assembly, materials.power, [outerX + side * 0.016, -0.292, midZ - 0.179 + i * 0.123],
        [0.011, 0.013, 0.088]);
    }

    const rearStanchion = [hubX + side * (spread + 0.072), -0.272, rearZ + 0.18];
    shaft(assembly, materials.bearing, rearStanchion,
      [rearStanchion[0], -0.111, rearZ + 0.30], 0.047, 0.049);
    shaft(assembly, materials.trim, [rearStanchion[0], -0.219, rearZ + 0.22],
      [rearStanchion[0], -0.092, rearZ + 0.32], 0.029, 0.027);
    shaft(assembly, materials.armor, [cheekX, -0.247, frontZ - 0.11],
      [cheekX - side * 0.040, -0.141, frontZ - 0.24], 0.032, 0.042);
    bar(assembly, materials.drive, [cheekX, -0.237, rearZ + 0.012], [0.109, 0.052, 0.164]);
    for (const z of [rearZ + 0.23, frontZ - 0.16]) {
      const fastener = part(assembly, new T.CylinderGeometry(0.025, 0.025, 0.018, 6), materials.bolt,
        outerX + side * 0.013, -0.273, z);
      fastener.rotation.z = Math.PI / 2;
    }
  }

  return { assembly, wheels: rollers.map((roller, i) => bearing(assembly, materials, roller, i !== 1)) };
}

// All coordinates come from the deployed dash pose packets, in foot-local meters.
// A single rigid carrier links the three treads to the boot at both saddles.
export function createGroundSkates(model, skateRollers) {
  const shapes = new Map();
  for (const roller of skateRollers) {
    if (!shapes.has(roller.node)) shapes.set(roller.node, []);
    shapes.get(roller.node).push(roller);
  }
  const power = metal(0x5aaabc, 0.39, 0.31);
  power.emissive.setHex(0x2baabd);
  const materials = {
    armor: metal(0x3b5d80), bearing: metal(0x25313d, 0.76), trim: metal(0x9eb2c9, 0.72),
    gasket: metal(0x182736, 0.29), drive: metal(0xa36c3d, 0.59), bolt: metal(0x8ca0b2, 0.68),
    tread: metal(0x202a35, 0.18, 0.80), treadEdge: metal(0x34455a, 0.43, 0.69),
    treadMark: metal(0x7693a9, 0.35, 0.56), power,
  };
  const skates = [];
  for (const [node, rollers] of shapes) {
    const foot = model.getObjectByName(T.PropertyBinding.sanitizeNodeName(node));
    if (!foot || rollers.length !== 3) throw new Error(`Invalid ground skate mount for ${node}`);
    skates.push(bogie(foot, rollers.sort((a,b) => a.point[2] - b.point[2]), materials));
  }

  return ({ visible = true, travel = 0, power: load = 1 } = {}) => {
    materials.power.emissiveIntensity = 0.10 + 0.65 * T.MathUtils.clamp(load, 0, 1);
    for (const { assembly, wheels } of skates) {
      assembly.visible = visible;
      if (visible) for (const { spin, radius } of wheels) spin.rotation.y = travel / radius;
    }
  };
}
