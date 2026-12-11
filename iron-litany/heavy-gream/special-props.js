import * as T from 'three';
import {createEffectMeshes} from './effect-meshes.js';
import {createGroundSkates} from './ground-skates.js';
import {createGigaCrush} from './giga-effect.js';

const up = new T.Vector3(0, 1, 0);
const fanAxis = new T.Vector3(0, 0, 1);
const {degToRad, lerp, smoothstep} = T.MathUtils;

export function createHandPose(nodes, spec) {
  const hand = nodes[spec.node];
  const digits = spec.digits.map(digit => ({...digit, pivot:new T.Vector3(...digit.pivot)}));
  const fan = new T.Quaternion();

  return (profile, tick, wrist, spread) => {
    const keys = profile.keys;
    const next = Math.max(1, keys.findIndex(key => key[0] > tick));
    const from = tick < keys.at(-1)[0] ? keys[next - 1] : keys.at(-1);
    const to = tick < keys.at(-1)[0] ? keys[next] : from;
    const blend = from === to ? 0 : smoothstep(tick, from[0], to[0]);
    hand.rotateY(-degToRad(wrist * lerp(from[1], to[1], blend)));
    const opening = degToRad(spread * lerp(from[2], to[2], blend));
    for (const {nodes:links,pivot,spread:gain} of digits) {
      fan.setFromAxisAngle(fanAxis, opening * gain);
      for (const index of links) {
        const link = nodes[index];
        link.position.sub(pivot).applyQuaternion(fan).add(pivot);
        link.quaternion.premultiply(fan);
      }
    }
  };
}

const energyVertex = `
  uniform float glow;
  varying vec3 surface;
  varying vec3 direction;
  void main() {
    surface = position;
    direction = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position + glow * .065 * normal, 1.);
  }
`;

const energyFragment = `
  uniform float time;
  uniform float power;
  uniform float glow;
  uniform vec3 amber;
  varying vec3 surface;
  varying vec3 direction;
  void main() {
    vec3 face = normalize(direction);
    float edge = pow(1. - abs(face.z), 2.2);
    float facet = .89 + .11 * abs(dot(face, normalize(vec3(-.4,.7,.6))));
    float band = pow(.5 + .5 * sin(17. * surface.x + 6. * surface.y - 1.65 * time), 8.);
    vec3 heat = mix(amber * facet, vec3(1., 1., .72), clamp(.15 + .66 * edge + .22 * band, 0., 1.));
    gl_FragColor = vec4(mix(heat, amber, glow), power * mix(.98, .52 * edge, glow));
    #include <colorspace_fragment>
  }
`;

function energyPaint(color, halo = false) {
  return new T.ShaderMaterial({
    uniforms:{time:{value:0}, power:{value:0}, glow:{value:Number(halo)}, amber:{value:new T.Color(color)}},
    vertexShader:energyVertex, fragmentShader:energyFragment,
    transparent:true, depthWrite:!halo, side:halo ? T.BackSide : T.FrontSide,
    blending:halo ? T.AdditiveBlending : T.NormalBlending, toneMapped:false,
  });
}

function clawGeometry(claw) {
  const base = new T.Vector3(...claw.point);
  const axis = new T.Vector3(...claw.axis);
  const bend = new T.Vector3(...claw.bend);
  const across = new T.Vector3().crossVectors(bend, axis).normalize();
  const rings = [[0,.80,0],[.37,.88,.044],[.70,.49,.19]];
  const positions = [], indices = [], sides = 6;
  for (const [distance,width,hook] of rings) {
    for (let side = 0; side < sides; side++) {
      const angle = side * Math.PI * 2 / sides;
      base.clone().addScaledVector(axis, distance * claw.length).addScaledVector(bend, hook * claw.length)
        .addScaledVector(across, Math.cos(angle) * width * claw.width)
        .addScaledVector(bend, Math.sin(angle) * width * claw.width * .82).toArray(positions, positions.length);
    }
  }
  const tip = positions.length / 3;
  base.clone().addScaledVector(axis, claw.length).addScaledVector(bend, claw.length * .42)
    .toArray(positions, positions.length);
  for (let side = 0; side < sides; side++) {
    const next = (side + 1) % sides;
    for (let ring = 0; ring < rings.length - 1; ring++) {
      const a = ring * sides + side, b = ring * sides + next;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
    indices.push((rings.length - 1) * sides + side, (rings.length - 1) * sides + next, tip);
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

function energyHand(hand, parts, spec) {
  const root = new T.Group();
  root.name = 'Shining Arm energy hand';
  const plates = energyPaint(0xffc928);
  const rollers = energyPaint(0xff8a15);
  const aura = energyPaint(0xffb42d, true);
  const clawPaint = energyPaint(0xffe268);
  const materials = [plates, rollers, aura, clawPaint];
  const claws = new Map(spec.claws.map(claw => [claw.node, clawGeometry(claw)]));
  hand.add(root);
  hand.updateWorldMatrix(true, true);
  const components = parts.map((source, index) => {
    const part = spec.firstPart + index;
    const shell = new T.Group();
    shell.matrixAutoUpdate = false;
    const inverse = source.matrixWorld.clone().invert();
    source.traverse(mesh => {
      if (!mesh.isMesh) return;
      const solid = new T.Mesh(mesh.geometry, part <= spec.lastPlate ? plates : rollers);
      const halo = new T.Mesh(mesh.geometry, aura);
      for (const [order, layer] of [solid, halo].entries()) {
        layer.matrixAutoUpdate = false;
        layer.matrix.multiplyMatrices(inverse, mesh.matrixWorld);
        layer.renderOrder = 8 + order * 3;
        shell.add(layer);
      }
    });
    if (claws.has(part)) {
      const claw = new T.Mesh(claws.get(part), clawPaint);
      const halo = new T.Mesh(claws.get(part), aura);
      claw.renderOrder = 9;
      halo.renderOrder = 12;
      shell.add(claw, halo);
    }
    root.add(shell);
    return {source, shell};
  });
  const collarPaint = new T.MeshBasicMaterial({color:0xffb749, transparent:true,
    blending:T.AdditiveBlending, depthWrite:false, toneMapped:false});
  const collar = new T.Mesh(new T.TorusGeometry(.52, .035, 5, 30).rotateY(Math.PI / 2), collarPaint);
  collar.position.x = .095;
  collar.scale.set(1, .66, .68);
  collar.renderOrder = 12;
  root.add(collar);

  return (tick, power) => {
    root.visible = power > .025;
    if (!root.visible) return;
    root.scale.fromArray(spec.scale).multiplyScalar(.76 + .24 * power);
    for (const {source, shell} of components) {
      shell.matrix.copy(source.matrix);
      shell.matrixWorldNeedsUpdate = true;
    }
    for (const material of materials) {
      material.uniforms.time.value = tick;
      material.uniforms.power.value = power;
    }
    collarPaint.opacity = power * (.61 + .12 * Math.sin(tick * 2.8));
  };
}

function shiningArm(model, scene, parts, nodes, spec) {
  const {hand, rearDrum} = parts;
  const drawHand = energyHand(hand, nodes.slice(spec.firstPart, spec.lastPart + 1), spec);
  const plume = createEffectMeshes()('Shining Arm exhaust', spec.exhaust);
  scene.add(plume.root);
  const lamp = new T.PointLight(0xffab37, 0, 4.8, 2);
  scene.add(lamp);
  const nozzle = new T.Vector3(...spec.nozzle.point);
  const direction = new T.Vector3(), worldScale = new T.Vector3();
  const [start, flare, hold, fade] = spec.ticks;

  return (active, tick, held, holdAge) => {
    const time = tick + (held ? holdAge : 0);
    const power = active ? smoothstep(time, start, flare) * (1 - smoothstep(time, hold, fade)) : 0;
    const handPower = active && held ? 1 : power;
    drawHand(time, handPower);
    plume.root.visible = power > .025;
    lamp.intensity = 0;
    if (handPower <= .025) return;
    const scale = model.getWorldScale(worldScale).x;
    lamp.distance = 4.8*scale;
    lamp.intensity = handPower * 3.6 * scale**2;
    hand.localToWorld(lamp.position.set(1.4, 0, 0));
    if (plume.root.visible) {
      rearDrum.localToWorld(plume.root.position.copy(nozzle));
      direction.fromArray(spec.nozzle.axis).transformDirection(rearDrum.matrixWorld);
      plume.root.quaternion.setFromUnitVectors(up, direction);
      plume.root.scale.setScalar(scale);
      plume.paint((time - start) / (fade - start), power, time);
    }
  };
}

export function createSpecialProps(model, nodes, parts, scene, props) {
  const drawShining = props.shining && shiningArm(model, scene, parts, nodes, props.shining);
  const drawSkates = createGroundSkates(model, props.skateRollers ?? []);
  const drawGiga = props.giga && createGigaCrush(model, scene, props.giga);
  return (key, tick, {enabled = true, held = false, holdAge = 0, skateTravel = 0} = {}) => {
    drawShining?.(key === 'shiningArm' && enabled, tick, held, holdAge);
    drawSkates({visible:key === 'dash' || key === 'backDash', travel:skateTravel,
      power:.58 + .42 * smoothstep(tick, 0, 3)});
    drawGiga?.(tick, key === 'gigaCrush' && enabled);
  };
}
