import * as T from 'three';
import {createEffectMeshes} from './effect-meshes.js';

const up = new T.Vector3(0,1,0);
const {lerp,smoothstep} = T.MathUtils;

function createKneeLaser(model,socket,spec,scene,instance) {
  const wake=instance('laserWake'), edge=instance('arcBlade');
  const coreGeometry=new T.IcosahedronGeometry(1,2);
  const glow = (name,color,blending,order) => {
    const mesh=new T.Mesh(coreGeometry,new T.MeshBasicMaterial({color,blending,
      transparent:true,opacity:0,depthWrite:false,toneMapped:false}));
    mesh.name=name;
    mesh.renderOrder=order;
    mesh.visible=false;
    scene.add(mesh);
    return mesh;
  };
  const hot=glow('laserKneeCore',0xf1ffff,T.NormalBlending,12);
  const bloom=glow('laserKneeGlow',0x188dff,T.AdditiveBlending,10);
  const right=new T.Vector3(...spec.right), vertical=new T.Vector3(...spec.up);
  const worldRight=new T.Vector3(), worldUp=new T.Vector3(), knee=new T.Vector3();
  const start=new T.Vector3(), end=new T.Vector3(), delta=new T.Vector3();
  const modelBasis=new T.Matrix3(), orientation=new T.Quaternion(), coreSpin=new T.Euler();
  const keys=spec.keys;

  function offset(x,y,out) {
    return out.copy(knee).addScaledVector(worldRight,x).addScaledVector(worldUp,-y);
  }

  function placeVolume(effect,base,tip,width,power,lengthFactor,tick) {
    if (width<=.03 || power<=.015) return;
    delta.subVectors(tip,base);
    const length=delta.length();
    if (length<.02) return;
    effect.root.visible=true;
    effect.root.position.copy(base);
    effect.root.quaternion.setFromUnitVectors(up,delta.divideScalar(length));
    const radius=width*worldRight.length();
    effect.root.scale.set(radius,length/lengthFactor,radius);
    effect.paint(.26,power,tick);
  }

  return (tick,visible) => {
    wake.root.visible=edge.root.visible=hot.visible=bloom.visible=false;
    if (!visible || tick<=keys[0].tick || tick>=keys.at(-1).tick) return;
    const index=keys.findLastIndex(key=>key.tick<=tick);
    const first=keys[index], next=keys[index+1];
    const amount=smoothstep(tick,first.tick,next.tick);
    const at=field=>first[field].map((value,i)=>lerp(value,next[field][i],amount));
    const [cx,cy,size,brightness]=at('core');
    const [tx,ty,wakeWidth,wakePower]=at('wake');
    const [ex,ey,edgeWidth,edgePower]=at('edge');
    // The Lab directions are model-space offsets from the live knee. The
    // arena rotates these offsets with the actor; the shield has its own motion.
    socket.node.localToWorld(knee.copy(socket.point));
    modelBasis.setFromMatrix4(model.matrixWorld);
    worldRight.copy(right).multiplyScalar(spec.pixel).applyMatrix3(modelBasis);
    worldUp.copy(vertical).multiplyScalar(spec.pixel).applyMatrix3(modelBasis);
    hot.visible=bloom.visible=size>.13 && brightness>.015;
    if (hot.visible) {
      offset(cx,cy,hot.position);
      hot.scale.set(size*1.08,size*.81,size*.48).multiplyScalar(worldRight.length());
      model.getWorldQuaternion(orientation);
      hot.quaternion.setFromEuler(coreSpin.set(.25,tick*.16,-.1)).premultiply(orientation);
      hot.material.opacity=brightness;
      bloom.position.copy(hot.position);
      bloom.scale.copy(hot.scale).multiplyScalar(1.35);
      bloom.material.opacity=brightness*.57;
      // Give the ignition a small glow over the overlapping Rail Fist.
      bloom.material.depthTest=tick>=4;
    }
    const wakeLength=(.23+.77*wakePower)*(.94+.065*Math.sin(tick*2.2)+.038*Math.sin(tick*4.63+.7));
    placeVolume(wake,offset(cx-2,cy,start),offset(tx,ty,end),wakeWidth,wakePower,wakeLength,tick);
    const edgeLength=(.35+.65*Math.sqrt(edgePower))*(.98+.025*Math.sin(tick*3.8));
    placeVolume(edge,knee,offset(ex,ey,end),edgeWidth,edgePower,edgeLength,tick);
  };
}

export function createMountedEffects(model, parts, source, scene) {
  const make = createEffectMeshes();
  function instance(name) {
    const effect = make(name, source.volumes[name]);
    scene.add(effect.root);
    return effect;
  }

  const sockets = Object.fromEntries(Object.entries(source.sockets).map(([name,spec]) => {
    const node = spec.role ? parts[spec.role]
      : spec.node ? model.getObjectByName(T.PropertyBinding.sanitizeNodeName(spec.node)) : model;
    if (!node) throw Error('Missing Heavy Gream effect socket: ' + name);
    const point = new T.Vector3();
    if (spec.point === 'negativeYFace') {
      node.geometry.computeBoundingBox();
      node.geometry.boundingBox.getCenter(point);
      point.y = node.geometry.boundingBox.min.y;
    } else point.fromArray(spec.point);
    return [name, {node, point, axis:new T.Vector3(...spec.axis).normalize()}];
  }));
  const mounted = Object.entries(source.mounted).flatMap(([clip,list]) => list.map(spec => ({
    clip, spec, socket:sockets[spec.socket], aimFrom:sockets[spec.aimFrom], effect:instance(spec.effect),
    started:null, latched:false,
  })));
  const kneeLaser = source.kneeLaser && createKneeLaser(model, sockets[source.kneeLaser.socket], source.kneeLaser, scene, instance);
  const light = new T.PointLight(0xffffff, 0, 5.5, 2);
  scene.add(light);
  const bore = new T.Vector3();
  const lip = new T.Vector3();
  const axis = new T.Vector3();

  function projectToDeck(emitter, point) {
    emitter.node.localToWorld(lip.copy(emitter.point));
    bore.copy(emitter.axis).transformDirection(emitter.node.matrixWorld);
    if (bore.y < -.001 && lip.y >= point.y) {
      point.copy(lip.addScaledVector(bore, (point.y - lip.y) / bore.y));
    }
  }

  return (clip, tick, clock, rate, changed) => {
    light.intensity = 0;
    kneeLaser?.(tick, clip === 'airLight');
    for (const mount of mounted) {
      const {spec, socket, effect, aimFrom} = mount;
      const active = mount.clip === clip && tick >= spec.start;
      if (changed || !active) {
        mount.started = null;
        mount.latched = false;
      }
      let phase = tick;
      if (active && spec.freeRun) {
        mount.started ??= clock - (tick - spec.start) / rate;
        phase = spec.start + (clock - mount.started) * rate;
      }
      effect.root.visible = active && phase < spec.end;
      if (!effect.root.visible) continue;

      if (!mount.latched) {
        const point = socket.node.localToWorld(effect.root.position.copy(socket.point));
        if (aimFrom) projectToDeck(aimFrom, point);
        axis.copy(socket.axis).transformDirection(socket.node.matrixWorld);
        effect.root.quaternion.setFromUnitVectors(up, axis);
        mount.latched = clip === 'airSlam' || (aimFrom && tick >= spec.latchTick);
      }
      const progress = Math.max(0, (phase - spec.start) / (spec.end - spec.start));
      // The deck wave makes a visible contact ring on the same frame as the plant.
      const ignition = clip === 'airSlam' ? .16 : 0;
      const rise = lerp(ignition, 1, smoothstep(phase, spec.start, spec.peak));
      const power = rise * (1 - smoothstep(phase, spec.peak, spec.end));
      effect.paint(progress, power, clock);
      const intensity = effect.light * power;
      if (intensity > light.intensity) {
        light.intensity = intensity;
        light.position.copy(effect.root.position);
        light.color.copy(effect.color);
      }
    }
  };
}
