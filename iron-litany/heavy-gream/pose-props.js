import * as T from 'three';
import {createKneeBladeProps} from './knee-blade-props.js';
import {createHandPose, createSpecialProps} from './special-props.js';

function bladesAt(samples, tick, anchors) {
  if (!samples?.length) return [];
  const index = samples.findLastIndex(sample => sample.tick <= tick);
  const from = samples[Math.max(index, 0)];
  const to = samples[index + 1];
  if (index < 0 || !to || tick === from.tick) return from.attachments ?? [];
  const weight = (tick - from.tick) / (to.tick - from.tick);
  const start = from.attachments ?? [];
  const end = to.attachments ?? [];
  const names = new Set([...start, ...end].map(blade => blade.node));
  const lerp = (a, b) => T.MathUtils.lerp(a, b, weight);
  const blend = (a, b) => a.map((value, i) => lerp(value, b[i]));
  return [...names].map(node => {
    const a = start.find(blade => blade.node === node);
    const b = end.find(blade => blade.node === node);
    const socket = anchors.get(node) ?? (a ?? b).point;
    return {
      node,
      point:blend(a?.point ?? socket, b?.point ?? socket),
      axis:blend((a ?? b).axis, (b ?? a).axis),
      length:lerp(a?.length ?? 0, b?.length ?? 0),
      width:lerp(a?.width ?? 0, b?.width ?? 0),
    };
  });
}

function createClawCenter(hand, nodes, spec) {
  const scale = new T.Vector3(...spec.scale);
  const fingers = spec.claws.map(({node, point, axis, bend, length}, index) => ({
    node:nodes[node],
    // Inside of the curled hook, between its base and its tip.
    inside:new T.Vector3(...point).addScaledVector(new T.Vector3(...axis), length * .5)
      .addScaledVector(new T.Vector3(...bend), length * .21),
    weight:index === spec.claws.length - 1 ? .84 : 1,
  }));
  const total = fingers.reduce((sum, finger) => sum + finger.weight, 0);
  const point = new T.Vector3();
  return () => {
    const center = new T.Vector3();
    for (const {node, inside, weight} of fingers) {
      center.addScaledVector(point.copy(inside).applyMatrix4(node.matrixWorld), weight / total);
    }
    return hand.localToWorld(hand.worldToLocal(center).multiply(scale));
  };
}

export function createPoseProps(model, nodes, parts, scene, {knee, specials}, motions) {
  const {handControls, handProfiles, gripVolumes, studyProps} = specials;
  const anchors = new Map(knee.kneeCarriers.map(({node,anchor}) => [node,anchor]));
  const steel = createKneeBladeProps(model, knee.knifeRoll, knee.kneeCarriers, true);
  const drawHand = handControls && createHandPose(nodes, handControls);
  const drawSpecial = createSpecialProps(model, nodes, parts, scene, studyProps);
  const hand = parts.hand;
  const claw = studyProps.shining?.claws.length ? createClawCenter(hand, nodes, studyProps.shining) : null;
  const grips = new Map(Object.entries(gripVolumes).filter(([, volume]) => volume)
    .map(([key, volume]) => [key, new T.Vector3(...volume.center)]));
  const slam = new T.Object3D();
  slam.name = 'SlamDeckContact';
  slam.position.fromArray(knee.slamGround);
  model.add(slam);
  const worldScale = new T.Vector3();
  drawSpecial('', 0);

  return {
    pose(key, tick) {
      const profile = handProfiles[key];
      if (drawHand && profile) drawHand(profile, tick, handControls.wrist, handControls.spread);
      steel.pose(bladesAt(motions[key], tick, anchors));
    },
    effects(key, tick, {held = false, holdAge = 0, skateTravel = 0}) {
      const scale = skateTravel ? model.getWorldScale(worldScale).x : 1;
      drawSpecial(key, tick, {held, holdAge, skateTravel:skateTravel / scale});
    },
    grip(key) {
      if (key === 'shiningArm' && claw) return claw();
      const point = grips.get(key);
      return point ? hand.localToWorld(point.clone()) : null;
    },
  };
}
