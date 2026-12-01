import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../armory/vendor/three.module.min.js';
import {SLOTS,assemble,createMotion} from '../rig.mjs';

const {Vector3,Group} = THREE;
const donor=(key,offset)=>Object.fromEntries(SLOTS.map((slot,i)=>[slot.id,{
 key, joint:new Vector3(slot.id==='pelvis'?0:offset, (slot.id==='pelvis'?2:i)*.1,0),
 mesh:new Group(), height:3,
}]));
test('each child pivot uses the selected parent donor socket and each mesh uses its own selected donor',()=>{
 const choices={...Object.fromEntries(SLOTS.map(s=>[s.id,'one'])),'shin.L':'two'};
 const d1=donor('one',1),d2=donor('two',2); d2['shin.L'].joint.set(0,1,0);d2['foot.L'].joint.set(.1,.2,.2);
 const rig=assemble({one:d1,two:d2},choices);
 assert.equal(rig.joints['shin.L'].children.find(c=>c.userData.piece)?.userData.piece,'two');
 assert.equal(rig.joints['foot.L'].children.find(c=>c.userData.piece)?.userData.piece,'one');
 assert(rig.joints['foot.L'].position.distanceTo(new Vector3(.1,-.8,.2))<1e-6);
 assert.equal(rig.joints['foot.L'].parent,rig.joints['shin.L']);
});
test('retarget applies rotation delta without shifting sockets',()=>{
 const donorMap=donor('one',1);
 const rig=assemble({one:donorMap},Object.fromEntries(SLOTS.map(s=>[s.id,'one'])));
 const source=new Group();
 for(const slot of SLOTS){const n=new Group();n.name=slot.warden; (slot.parent?source.getObjectByName(SLOTS.find(x=>x.id===slot.parent).warden):source).add(n);}
 const base={name:'idle',duration:1,times:[0,1],tracks:{thigh_L:[0,0,0,1,0,0,0,1]},positions:{}};
 const moving={name:'walk',duration:1,times:[0,1],tracks:{thigh_L:[0,0,0,1,.70710678,0,0,.70710678]},positions:{}};
 const animation=createMotion(source,base,moving);
 const offset=rig.joints['shin.L'].position.clone();
 animation.apply(rig,'walk',.5);
 assert(rig.joints['thigh.L'].quaternion.angleTo(new THREE.Quaternion())>.5);
 assert(rig.joints['shin.L'].position.distanceTo(offset)<1e-6);
 assert(rig.joints['shin.L'].getWorldQuaternion(new THREE.Quaternion()).angleTo(new THREE.Quaternion())>.5);
});

test('Warden standing sample influences static target, not just the following walk',()=>{
 const d=donor('one',1);d['thigh.L'].joint.set(.4,1.6,0);d['shin.L'].joint.set(.4,.8,0);
 const rig=assemble({one:d},Object.fromEntries(SLOTS.map(s=>[s.id,'one'])));
 const source=new Group();
 for(const slot of SLOTS){const n=new Group();n.name=slot.warden; (slot.parent?source.getObjectByName(SLOTS.find(x=>x.id===slot.parent).warden):source).add(n);}
 source.getObjectByName('shin_L').position.set(0,-.8,0);
 const standing={name:'idle',duration:1,times:[0,1],tracks:{thigh_L:[.19509,0,0,.980785,.19509,0,0,.980785]},positions:{}};
 const motion=createMotion(source,standing,standing);
 motion.apply(rig,'idle',0);
 assert(rig.joints['thigh.L'].quaternion.angleTo(new THREE.Quaternion())>.3);
 assert(rig.joints['shin.L'].position.distanceTo(new Vector3(0,-.8,0))<1e-6);
});

test('Warden data paths contain the byte-identical published source clips',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {createHash}=await import('node:crypto');
 for(const [name,upstream,declared] of [
  ['MECH_relaxed_idle','Idle_Loop','5648ecfc1bd9d97aebe44bdae9b08edb9802730aeb23fe594ee7b6424b64b5f1'],
  ['MECH_walk','Walk_Loop','f833ae6ac8ed5538acb72b17f43f65c0fe6fda534bb5f192b52a1df5091afe15'],
 ]){
  const b=await readFile(new URL('../motion/'+name+'.json',import.meta.url));
  assert.equal(createHash('sha256').update(b).digest('hex'),declared);
  const c=JSON.parse(b);assert.equal(c.name,name);assert.equal(c.source,upstream);
  for(const slot of SLOTS)assert.equal(c.tracks[slot.warden].length,c.times.length*4);
 }
});
