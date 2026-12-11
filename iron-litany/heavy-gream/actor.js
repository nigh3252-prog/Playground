import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createMountedEffects} from './mounted-effects.js';
import {createPoseProps} from './pose-props.js';

const tickRate = 60;
const modelScale = .91;
const carryYaw = 1.34 - T.MathUtils.degToRad(15);
const properties = ['position', 'quaternion', 'scale'];
const looped = new Set(['idle', 'walk']);
const quickTransitions = new Set([
  'airLight', 'airHeavy', 'walk', 'dash', 'backDash', 'boostForward',
  'boostBack', 'boostUp', 'boostHover', 'shoulderRam', 'mightyHold',
]);
let loading;

async function fetchAsset(name) {
  const response = await fetch(new URL(name, import.meta.url));
  if (!response.ok) throw new Error('Cannot load Heavy Gream ' + name + ' (' + response.status + ')');
  return response;
}

async function loadRig() {
  const response = await fetchAsset('rig.glb');
  return new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
}

async function loadMotion() {
  const response = await fetchAsset('motion.json.gz');
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
}

export function loadHeavyGream() {
  return loading ??= Promise.all([loadRig(), loadMotion()]).then(async ([rig, packet]) => {
    const sourceNodes = await rig.parser.getDependencies('node');
    const walk = T.AnimationClip.findByName(rig.animations, 'Walk');
    if (!walk) throw new Error('Heavy Gream is missing its Walk clip');
    const clips = {...packet.clips, walk:{clip:'Walk', duration:walk.duration * tickRate, rate:1}};
    const playback = rig.parser.json.asset.extras?.combatPlaybackRate ?? 1;
    const rateFor = (key, info) => info.rate ?? (looped.has(key) || key === 'guard' ? 1 : playback);
    const poseSet = compilePoses(sourceNodes, rig.animations, clips, packet.motions, packet.practiceProps, rateFor);
    const sharedGeometry = new Set();
    rig.scene.traverse(node => {
      if (node.geometry) sharedGeometry.add(node.geometry);
    });
    return {
      clips,
      createActor: scene => createActor(scene, rig.scene, sourceNodes, sharedGeometry, poseSet, packet),
    };
  });
}

function compilePoses(nodes, animations, clips, motions, props, rateFor) {
  const byName = new Map(nodes.map((node, index) => [node.name, index]));
  const slots = new Map();
  const boundClips = new Map();

  function getSlot(index, property) {
    const id = index + '.' + property;
    let slot = slots.get(id);
    if (!slot) {
      if (!nodes[index]?.[property]) throw new Error('Missing Heavy Gream transform ' + id);
      slot = {index:slots.size, node:index, property};
      slots.set(id, slot);
    }
    return slot;
  }

  function reviewedTracks(samples) {
    const times = samples.map(sample => sample.tick);
    const animatedNodes = new Set(samples.flatMap(sample => Object.keys(sample.local)));
    const tracks = [];
    for (const index of animatedNodes) {
      properties.forEach((property, component) => {
        const rest = nodes[index][property].toArray();
        const values = samples.map(sample => sample.local[index]?.[component] ?? rest);
        if (values.every(value => value.every((number, i) => Math.abs(number - rest[i]) < 1e-8))) return;
        const Track = property === 'quaternion' ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack;
        tracks.push({
          slot:getSlot(Number(index), property),
          track:new Track(index + '.' + property, times, values.flat()),
        });
      });
    }
    return tracks;
  }

  for (const [key, info] of Object.entries(clips)) {
    const samples = motions[key];
    const rate = rateFor(key, info);
    let tracks;
    if (samples?.length) {
      tracks = reviewedTracks(samples);
    } else {
      const clip = T.AnimationClip.findByName(animations, 'Mechanical · ' + info.clip)
        ?? T.AnimationClip.findByName(animations, info.clip);
      if (!clip) throw new Error('Heavy Gream is missing ' + info.clip);
      tracks = clip.tracks.map(track => {
        const {nodeName, propertyName} = T.PropertyBinding.parseTrackName(track.name);
        return {slot:getSlot(byName.get(nodeName), propertyName), track};
      });
    }
    boundClips.set(key, {
      tracks,
      duration:info.duration,
      timeScale:samples?.length ? 1 : 1 / (tickRate * rate),
      rate,
    });
  }
  const hand = props.specials.handControls;
  if (hand) {
    for (const index of [hand.node, ...hand.digits.flatMap(digit => digit.nodes)]) {
      getSlot(index, 'position');
      getSlot(index, 'quaternion');
    }
  }
  return {slots:[...slots.values()], clips:boundClips};
}

function cloneRig(source, sourceNodes) {
  const model = source.clone(true);
  const copies = new Map();
  function pair(original, clone) {
    copies.set(original, clone);
    for (let i = 0; i < original.children.length; i++) pair(original.children[i], clone.children[i]);
  }
  pair(source, model);
  model.updateMatrixWorld(true);
  for (const [original, clone] of copies) {
    if (!clone.isSkinnedMesh) continue;
    const skeleton = original.skeleton.clone();
    skeleton.bones = original.skeleton.bones.map(bone => copies.get(bone));
    clone.bind(skeleton, original.bindMatrix);
  }
  return {model, nodes:sourceNodes.map(node => copies.get(node))};
}

function bindPoses(set, nodes) {
  const slots = set.slots.map(slot => {
    const value = nodes[slot.node][slot.property];
    return {value, rest:value.clone(), from:value.clone()};
  });
  const clips = new Map([...set.clips].map(([key, clip]) => [key, {
    ...clip,
    tracks:clip.tracks.map(({slot,track}) => ({
      value:slots[slot.index].value, curve:track.createInterpolant(),
    })),
  }]));
  return {
    clips,
    capture() {
      for (const {value, from} of slots) from.copy(value);
    },
    sample(clip, tick) {
      for (const {value, rest} of slots) value.copy(rest);
      for (const {value, curve} of clip.tracks) value.fromArray(curve.evaluate(tick * clip.timeScale));
    },
    blend(weight) {
      for (const {value, from} of slots) {
        if (value.isQuaternion) value.slerp(from, 1 - weight);
        else value.lerp(from, 1 - weight);
      }
    },
  };
}

function deckClearance(model) {
  const mesh = model.getObjectByProperty('isSkinnedMesh', true);
  const root = model.getObjectByName('Pelvis').parent;
  const {position, skinIndex} = mesh.geometry.attributes;
  const soles = ['FootR', 'FootL'].map(name => {
    const foot = model.getObjectByName(name);
    const index = mesh.skeleton.bones.indexOf(foot);
    const bind = mesh.skeleton.boneInverses[index].clone().multiply(mesh.bindMatrix);
    const points = [];
    for (let i = 0; i < position.count; i++) {
      if (skinIndex.getX(i) === index) points.push(new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(bind));
    }
    return {foot, points};
  });
  const world = new T.Vector3();
  return () => {
    model.updateWorldMatrix(true, true);
    let lowest = Infinity;
    for (const {foot, points} of soles) {
      const m = foot.matrixWorld.elements;
      for (const {x,y,z} of points) lowest = Math.min(lowest, x*m[1] + y*m[5] + z*m[9] + m[13]);
    }
    if (lowest < 0) {
      // Raise the whole pin-aligned pose without changing its knee or ankle rotation.
      root.getWorldPosition(world);
      world.y -= lowest;
      root.position.copy(root.parent.worldToLocal(world));
    }
  };
}

function transitionFrames(key) {
  if (quickTransitions.has(key)) return 2;
  return key === 'light1' || key === 'light2' ? 3 : 4;
}

function setupMeshes(model) {
  const parts = {};
  const materialCopies = new Map();
  const luminous = [];
  function cloneMaterial(source) {
    if (materialCopies.has(source)) return materialCopies.get(source);
    const material = source.clone();
    materialCopies.set(source, material);
    if (material.emissive) luminous.push({
      material,
      emissive:material.emissive.clone(),
      intensity:material.emissiveIntensity,
    });
    return material;
  }
  model.traverse(node => {
    if (node.userData.role) parts[node.userData.role] = node;
    if (!node.isMesh) return;
    node.material = Array.isArray(node.material) ? node.material.map(cloneMaterial) : cloneMaterial(node.material);
    node.frustumCulled = false;
    node.castShadow = true;
    node.receiveShadow = true;
    if (node.userData.shieldSurface && node.material.transparent) {
      node.material.depthWrite = false;
      node.castShadow = false;
      node.renderOrder = node.userData.sourceNode === 373 ? 4 : 5;
    }
  });
  function flash(active) {
    for (const {material, emissive, intensity} of luminous) {
      if (active) material.emissive.setHex(0xffa085);
      else material.emissive.copy(emissive);
      material.emissiveIntensity = active ? 1.15 : intensity;
    }
  }
  return {parts, flash};
}

function disposeResources(roots, sharedGeometry) {
  const resources = new Set();
  for (const root of roots) {
    root.removeFromParent();
    root.traverse(node => {
      if (node.skeleton) resources.add(node.skeleton);
      if (node.isInstancedMesh) resources.add(node);
      if (node.geometry && !sharedGeometry.has(node.geometry)) resources.add(node.geometry);
      if (Array.isArray(node.material)) node.material.forEach(material => resources.add(material));
      else if (node.material) resources.add(node.material);
    });
  }
  for (const resource of resources) resource.dispose();
}

function createActor(scene, source, sourceNodes, sharedGeometry, poseSet, packet) {
  const {model, nodes} = cloneRig(source, sourceNodes);
  const actor = new T.Group();
  actor.name = 'Heavy Gream actor';
  actor.rotation.order = 'ZYX';
  model.scale.setScalar(modelScale);
  actor.add(model);
  const fx = new T.Group();
  fx.name = 'Heavy Gream effects';
  const {parts, flash} = setupMeshes(model);
  const poses = bindPoses(poseSet, nodes);
  const clearDeck = deckClearance(model);
  let props, mounted;
  try {
    props = createPoseProps(model, nodes, parts, fx, packet.practiceProps, packet.motions);
    mounted = createMountedEffects(model, parts, packet.effects, fx);
  } catch (error) {
    disposeResources([actor, fx], sharedGeometry);
    throw error;
  }
  scene.add(actor, fx);

  let lastKey, lastPhase, lastClock, transition, flashing = false, disposed = false;

  function update(frame) {
    if (disposed) return;
    const {position, facing, phase, clock, snap = false, down = 0, blink = false} = frame;
    const key = poses.clips.has(frame.clip) ? frame.clip : 'idle';
    const clip = poses.clips.get(key);
    const tick = looped.has(key) ? T.MathUtils.euclideanModulo(frame.tick, clip.duration)
      : T.MathUtils.clamp(frame.tick, 0, clip.duration);
    const changed = key !== lastKey || phase !== lastPhase || clock < lastClock;
    // A landing is already the authored match for the last dive pose.
    if (snap || !lastKey || key === 'airSlam' || clock < lastClock) transition = null;
    else if (changed) {
      poses.capture();
      transition = {from:lastKey, start:clock};
    }

    actor.position.copy(position);
    let yaw = carryYaw + (facing > 0 ? 0 : -Math.PI);
    if (looped.has(key) && lastKey && !snap && clock >= lastClock) {
      const turn = T.MathUtils.euclideanModulo(yaw - actor.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      yaw = actor.rotation.y + turn * (1 - Math.exp(-14 * (clock - lastClock) / tickRate));
    }
    actor.rotation.set(0, yaw, -facing * down * 1.18);
    actor.visible = !blink;
    poses.sample(clip, tick);
    props.pose(key, tick);
    if (transition) {
      const weight = T.MathUtils.smoothstep(clock - transition.start, 0, transitionFrames(key));
      if (weight === 1) transition = null;
      else poses.blend(weight);
    }
    if (!down && (key === 'airLight' || transition?.from === 'airLight')) clearDeck();
    actor.updateWorldMatrix(true, true);

    const nextFlash = Boolean(frame.flash);
    if (flashing !== nextFlash) flash(flashing = nextFlash);
    props.effects(key, tick, frame);
    mounted(key, tick, clock, clip.rate, changed);
    lastKey = key;
    lastPhase = phase;
    lastClock = clock;
  }

  return {
    update,
    grip: () => disposed ? null : props.grip(lastKey),
    dispose() {
      if (disposed) return;
      disposed = true;
      disposeResources([actor, fx], sharedGeometry);
    },
  };
}
