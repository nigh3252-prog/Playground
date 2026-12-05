// Breakwater pose rig: loads the Warden GLB, swaps its three-prong gun for a
// shark-tooth war axe, and poses the 21-bone skeleton from compact keyframes.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const D=Math.PI/180;
// Pose keys: euler degrees per bone, plus a few extras.
//  hip:[x,y,z]   pelvis offset in model units (rest pelvis is 2.03 up)
//  spin:deg      turns the whole model about its vertical axis
//  ikL/ikR:[x,y,z] foot target offset from the rest foot (keeps feet planted)
//  axe:[x,y,z]   extra rotation of the axe in the fist
export const BONES={pel:'Pelvis',tr:'Trunk',sk:'Skull',jaw:'Jaw',
  uaL:'UpperArmL',faL:'ForearmL',hL:'HandL',uaR:'UpperArmR',faR:'ForearmR',hR:'HandR',
  shL:'ShieldL',shR:'ShieldR',
  tL:'ThighL',kL:'KneeL',sL:'ShinL',fL:'FootL',tR:'ThighR',kR:'KneeR',sR:'ShinR',fR:'FootR'};
const VEC_KEYS=[...Object.keys(BONES),'hip','ikL','ikR','axe'];

export async function loadRig(url){
  const g=await new GLTFLoader().loadAsync(url);
  const root=new THREE.Group();root.add(g.scene);
  const bone={};g.scene.traverse(o=>{if(o.isBone)bone[o.name]=o;
    if(o.isMesh){o.frustumCulled=false;if(/prop/i.test(o.name))o.visible=false}});
  const body=g.scene.getObjectByProperty('isSkinnedMesh',true);
  const axe=buildAxe(body?.material);
  const grip=new THREE.Group();grip.add(axe.group);bone.HandR.add(grip);
  const restPel=bone.Pelvis.position.clone();
  g.scene.updateMatrixWorld(true);
  const restFoot={L:bone.FootL.getWorldPosition(new THREE.Vector3()),R:bone.FootR.getWorldPosition(new THREE.Vector3())};
  return {root,model:g.scene,bone,grip,axe,restPel,restFoot};
}

// A long-hafted war axe: dark haft, orange collar, crescent head with a
// serrated shark-tooth edge and a back hook. Haft runs along +Y from the fist.
function buildAxe(bodyMat){
  const group=new THREE.Group();
  const steel=new THREE.MeshStandardMaterial({color:0x7d8798,metalness:0.7,roughness:0.32});
  const haftM=new THREE.MeshStandardMaterial({color:0x23262e,metalness:0.4,roughness:0.6});
  const accent=new THREE.MeshStandardMaterial({color:0xe8913a,metalness:0.35,roughness:0.42});
  const edge=new THREE.MeshStandardMaterial({color:0xffd9a0,emissive:0xff8a2a,emissiveIntensity:1.1,metalness:0.6,roughness:0.25});
  const add=(geo,mat,x,y,z,rx=0,ry=0,rz=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);group.add(m);return m};
  // haft: from pommel (-0.75) to above the head (2.55)
  add(new THREE.CylinderGeometry(0.075,0.09,3.3,10),haftM,0,0.9,0);
  for(const y of [-0.05,0.35,0.75])add(new THREE.CylinderGeometry(0.105,0.105,0.12,10),accent,0,y,0); // grip bands
  add(new THREE.ConeGeometry(0.13,0.4,6),steel,0,-0.92,0,Math.PI); // pommel spike
  add(new THREE.CylinderGeometry(0.15,0.15,0.5,8),accent,0,2.15,0); // head collar
  add(new THREE.ConeGeometry(0.1,0.45,6),steel,0,2.65,0); // top spike
  // blade: crescent extruded from a 2D outline in the haft's YZ plane, edge toward +Z (forward)
  const s=new THREE.Shape();
  s.moveTo(0.1,1.85);s.lineTo(0.55,1.7);
  s.quadraticCurveTo(0.95,1.55,1.18,1.25); // lower horn
  // serrated cutting edge, bottom to top
  const top=[1.2,3.05],bot=[1.18,1.25],n=6;
  for(let i=1;i<=n;i++){const t=i/n,bulge=Math.sin(t*Math.PI)*0.28;
    const ex=bot[0]+(top[0]-bot[0])*t+bulge,ey=bot[1]+(top[1]-bot[1])*t;
    const pt=(i-0.5)/n,pb=Math.sin(pt*Math.PI)*0.28;
    s.lineTo(bot[0]+(top[0]-bot[0])*pt+pb-0.14,bot[1]+(top[1]-bot[1])*pt+0.02);s.lineTo(ex,ey)}
  s.quadraticCurveTo(0.95,2.75,0.55,2.6);s.lineTo(0.1,2.45);s.lineTo(0.1,1.85);
  const bladeGeo=new THREE.ExtrudeGeometry(s,{depth:0.1,bevelEnabled:true,bevelThickness:0.04,bevelSize:0.04,bevelSegments:1});
  bladeGeo.translate(0,0,-0.05);bladeGeo.rotateY(-Math.PI/2); // shape X -> +Z
  add(bladeGeo,steel,0,0,0);
  // glowing edge strip just inside the teeth
  const e=new THREE.Shape();e.moveTo(1.02,1.42);
  for(let i=1;i<=12;i++){const t=i/12;e.lineTo(1.0+0.02*t+Math.sin(t*Math.PI)*0.26,1.42+1.48*t)}
  for(let i=12;i>=0;i--){const t=i/12;e.lineTo(0.9+0.02*t+Math.sin(t*Math.PI)*0.22,1.42+1.48*t)}
  const edgeGeo=new THREE.ExtrudeGeometry(e,{depth:0.16,bevelEnabled:false});edgeGeo.translate(0,0,-0.08);edgeGeo.rotateY(-Math.PI/2);
  add(edgeGeo,edge,0,0,0);
  // back hook (beak) opposite the blade
  const b=new THREE.Shape();b.moveTo(-0.1,1.95);b.lineTo(-0.6,1.9);b.quadraticCurveTo(-0.85,1.82,-0.95,1.55);b.lineTo(-0.7,1.8);b.lineTo(-0.1,2.3);b.lineTo(-0.1,1.95);
  const hookGeo=new THREE.ExtrudeGeometry(b,{depth:0.12,bevelEnabled:true,bevelThickness:0.03,bevelSize:0.03,bevelSegments:1});hookGeo.translate(0,0,-0.06);hookGeo.rotateY(-Math.PI/2);
  add(hookGeo,accent,0,0,0);
  const tip=new THREE.Object3D();tip.position.set(0,2.2,1.25);group.add(tip); // centre of the cutting edge
  return {group,tip};
}

const ease={lin:t=>t,in:t=>t*t*t,out:t=>1-(1-t)**3,io:t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2,
  snap:t=>1-(1-t)**5,hold:t=>t<1?0:1};

// keys: [{f, e, ...pose}] sorted by f. Missing fields fall back to the clip base, then rest.
export function sampleClip(clip,f){
  const keys=clip.keys,base=clip.base||{};
  const val=(k,key)=>key[k]??base[k]??(k==='spin'?0:[0,0,0]);
  let a=keys[0],b=keys[keys.length-1];
  for(let i=0;i<keys.length-1;i++)if(f>=keys[i].f&&f<=keys[i+1].f){a=keys[i];b=keys[i+1];break}
  const span=b.f-a.f,t=span>0?(ease[b.e||'io'])(Math.min(1,Math.max(0,(f-a.f)/span))):f<a.f?0:1;
  const pose={};
  for(const k of [...VEC_KEYS,'spin']){
    if(k==='ikL'||k==='ikR'){const va=a[k]??base[k],vb=b[k]??base[k];if(!va&&!vb)continue;
      const A=va||vb,B=vb||va;pose[k]=A.map((v,i)=>v+(B[i]-v)*t);continue}
    const va=val(k,a),vb=val(k,b);
    pose[k]=Array.isArray(va)?va.map((v,i)=>v+(vb[i]-v)*t):va+(vb-va)*t}
  return pose;
}

const tmpV=new THREE.Vector3();
export function applyPose(rig,pose){
  const {bone,restPel,model}=rig;
  for(const [k,name] of Object.entries(BONES)){const r=pose[k]||[0,0,0];bone[name].rotation.set(r[0]*D,r[1]*D,r[2]*D,'YXZ')}
  const h=pose.hip||[0,0,0];bone.Pelvis.position.set(restPel.x+h[0],restPel.y+h[1],restPel.z+h[2]);
  rig.grip.rotation.set(...(pose.axe||[0,0,0]).map(v=>v*D),'YXZ');
  model.rotation.y=(pose.spin||0)*D;
  model.updateMatrixWorld(true);
  for(const side of ['L','R']){const ik=pose['ik'+side];if(ik)solveLeg(rig,side,ik,pose)}
  model.updateMatrixWorld(true);
}

// Numeric leg IK: tune thigh X/Z and knee X so the foot reaches its target,
// then counter-rotate the foot so the sole stays level.
function solveLeg(rig,side,off,pose){
  const {bone,restFoot,model}=rig;
  const T=bone['Thigh'+side],K=bone['Knee'+side],S=bone['Shin'+side],F=bone['Foot'+side];
  const target=restFoot[side].clone().add(new THREE.Vector3(...off));
  model.localToWorld(target); // targets live in model space (spin-aware)
  const err=()=>{T.updateMatrixWorld(true);return F.getWorldPosition(tmpV).distanceTo(target)};
  const params=[[T,'x'],[K,'x'],[S,'x'],[T,'z']];
  let step=0.25;
  for(let it=0;it<60&&step>1e-3;it++){let improved=false;
    for(const [o,ax] of params){const e0=err();o.rotation[ax]+=step;const e1=err();
      if(e1<e0){improved=true;continue}o.rotation[ax]-=2*step;const e2=err();if(e2<e0){improved=true;continue}o.rotation[ax]+=step}
    if(!improved)step*=0.5}
  // keep sole level: cancel pelvis, thigh, knee, shin pitch/roll
  const pel=bone.Pelvis.rotation;
  F.rotation.x=-(pel.x+T.rotation.x+K.rotation.x+S.rotation.x)+(pose['f'+side]?.[0]||0)*D;
  F.rotation.z=-(pel.z+T.rotation.z)+(pose['f'+side]?.[2]||0)*D;
}
