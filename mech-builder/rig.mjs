import * as THREE from '../armory/vendor/three.module.min.js';

const {Group, Quaternion, Vector3, Box3, Matrix4}=THREE;
const slot=(id,label,parent,warden,bulwark,nitro)=>({id,label,parent,warden,bulwark,nitro});
export const SLOTS=[
 slot('pelvis','Hips',null,'pelvis','pelvis','Pelvis'),
 slot('chest','Torso','pelvis','spine','chest','Chest'),
 slot('head','Head','chest','head','head','Helm'),
 ...['L','R'].flatMap(s=>[
  slot('arm.'+s,s+' upper arm','chest','upperarm_'+s,'upper_arm.'+s,'Arm.'+s),
  slot('forearm.'+s,s+' forearm','arm.'+s,'forearm_'+s,'forearm.'+s,'Forearm.'+s),
  slot('hand.'+s,s+' hand','forearm.'+s,'hand_'+s,'hand.'+s,'Hand.'+s),
  slot('thigh.'+s,s+' thigh','pelvis','thigh_'+s,'thigh.'+s,'Thigh.'+s),
  slot('shin.'+s,s+' shin','thigh.'+s,'shin_'+s,'shin.'+s,'Shin.'+s),
  slot('foot.'+s,s+' foot','shin.'+s,'foot_'+s,'foot.'+s,'Foot.'+s),
 ]),
];
const naturalPart={ 'Ear.L':'head','Ear.R':'head','Ram.L':'pelvis','Ram.R':'pelvis','Rod.L':'chest','Rod.R':'chest' };
const pieceMap=Object.fromEntries(SLOTS.map(s=>[s.nitro,s.id]));
const vertex=new Vector3(), normal=new Vector3();
const gripBox=new Box3();

function sourceNode(scene,name){
 let found; scene.traverse(n=>{if(!found&&(n.userData.name??n.name)===name)found=n;});return found;
}

function newPiece(key,joint,geometry,scale=1){
 const mesh=new Group();
 const bake=new Matrix4().makeScale(scale,scale,scale)
   .multiply(new Matrix4().makeTranslation(-joint.x,-joint.y,-joint.z));
 if(geometry) for(const {geometry:source,material} of geometry){
   mesh.add(new THREE.Mesh(source.applyMatrix4(bake),material));
 }
 return {key,joint:joint.clone().multiplyScalar(scale),mesh,height:3.2};
}

// The painted native Bulwark's gun shares the hand mesh, but its 12
// spatially separated components have zero welded vertex connections to the
// other 13 hand components. Split whole components, never cut a triangle.
function splitBulwarkHand(geometry){
 const index=geometry.index, p=geometry.attributes.position;
 const parent=Array.from({length:p.count},(_,i)=>i), welded=new Map();
 const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 const join=(a,b)=>{parent[root(b)]=root(a);};
 for(let i=0;i<p.count;i++){
   const key=[p.getX(i),p.getY(i),p.getZ(i)].map(n=>Math.round(n*1e5)).join(',');
   if(welded.has(key))join(welded.get(key),i);else welded.set(key,i);
 }
 for(let i=0;i<index.count;i+=3){join(index.getX(i),index.getX(i+1));join(index.getX(i),index.getX(i+2));}
 const groups=new Map();
 for(let i=0;i<index.count;i+=3){
   const triangle=[index.getX(i),index.getX(i+1),index.getX(i+2)];
   const key=root(triangle[0]), g=groups.get(key)??{near:Infinity,vertices:[]};
   for(const v of triangle)g.near=Math.min(g.near,p.getZ(v));
   g.vertices.push(...triangle);groups.set(key,g);
 }
 if(groups.size!==25)throw Error('Native Bulwark hand changed');
 const gun=[], hand=[];
 for(const g of groups.values())(g.near>.30?gun:hand).push(...g.vertices);
 if(!gun.length||!hand.length||gun.length+hand.length!==index.count)throw Error('Native Bulwark gear split failed');
 function select(vertices){
   const output=new THREE.BufferGeometry();
   for(const [name,attr] of Object.entries(geometry.attributes)){
     const values=new Float32Array(vertices.length*attr.itemSize);
     for(let i=0;i<vertices.length;i++)for(let j=0;j<attr.itemSize;j++)values[i*attr.itemSize+j]=attr.getComponent(vertices[i],j);
     output.setAttribute(name,new THREE.BufferAttribute(values,attr.itemSize));
   }
   return output;
 }
 return [select(hand),select(gun)];
}

export function extractBulwark(scene){
 scene.updateMatrixWorld(true);
 const bounds=new Box3().setFromObject(scene,true);
 const scale=3.2/bounds.getSize(new Vector3()).y;
 const donor={};
 for(const s of SLOTS){
   const pivot=sourceNode(scene,'RIG_'+s.bulwark);
   const core=sourceNode(scene,'CORE_'+s.bulwark);
   if(!pivot||!core?.isMesh) throw Error('Bulwark slot missing: '+s.id);
   const joint=pivot.getWorldPosition(new Vector3());
   const [geo,gun]=s.id==='hand.L'?splitBulwarkHand(core.geometry):[core.geometry.clone()];
   donor[s.id]=newPiece('bulwark',joint,[{geometry:geo.applyMatrix4(core.matrixWorld),material:core.material}],scale);
   if(gun){
     const mount=newPiece('bulwark',joint,[{geometry:gun.applyMatrix4(core.matrixWorld),material:core.material}],scale);
     const elbow=sourceNode(scene,'RIG_forearm.L').getWorldPosition(new Vector3());
     mount.grip=joint.clone().sub(elbow).normalize();mount.slot='hand.L';donor.gear=mount;
   }
 }
 return donor;
}

// Preserve every triangle of these rigid skinned exports. A genuine deforming
// seam is an explicit unsupported donor, not silently forced into one segment.
function splitRigid(mesh,classify){
 const geo=mesh.geometry, position=geo.attributes.position, index=geo.index;
 const si=geo.attributes.skinIndex, sw=geo.attributes.skinWeight;
 if(!position||!si||!sw||!mesh.skeleton) throw Error('Missing rigid skin attributes');
 const bones=mesh.skeleton.bones;
 const transforms=bones.map((bone,i)=>mesh.matrixWorld.clone().multiply(mesh.bindMatrixInverse)
   .multiply(bone.matrixWorld).multiply(mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix));
 const normalTransforms=transforms.map(t=>new THREE.Matrix3().getNormalMatrix(t));
 const keys=Array.from({length:position.count},(_,i)=>{
   let best=0,sum=0,selected=0;
   for(let j=0;j<4;j++){const w=sw.getComponent(i,j);sum+=w;if(w>best){best=w;selected=si.getComponent(i,j);}}
   if(best<.999||Math.abs(sum-1)>.002||!bones[selected]) throw Error('Donor uses blended geometry; not safe to split');
   return selected;
 });
 const sections=geo.groups.length?geo.groups:[{start:0,count:index?.count??position.count,materialIndex:0}];
 const output={};
 for(const {start,count,materialIndex} of sections){
   const buckets={};
   if(count%3) throw Error('Donor does not use triangles');
   for(let i=start;i<start+count;i+=3){
     const ids=[0,1,2].map(j=>index?index.getX(i+j):i+j);
     const k=keys[ids[0]];
     if(!ids.every(j=>keys[j]===k)) throw Error('Donor triangle crosses skin joints');
     const part=classify(bones[k].userData.name??bones[k].name);
     if(!part) continue;
     const b=buckets[part]??={position:[],normal:[],uv:[],color:[],index:[],vertices:new Map()};
     for(const v of ids){
       if(b.vertices.has(v)){b.index.push(b.vertices.get(v));continue;}
       const vi=b.position.length/3;
       b.vertices.set(v,vi);b.index.push(vi);
       b.position.push(...vertex.fromBufferAttribute(position,v).applyMatrix4(transforms[k]).toArray());
       if(geo.attributes.normal)b.normal.push(...normal.fromBufferAttribute(geo.attributes.normal,v).applyMatrix3(normalTransforms[k]).normalize().toArray());
       if(geo.attributes.uv)b.uv.push(geo.attributes.uv.getX(v),geo.attributes.uv.getY(v));
       if(geo.attributes.color)b.color.push(geo.attributes.color.getX(v),geo.attributes.color.getY(v),geo.attributes.color.getZ(v));
     }
   }
   for(const [part,attributes] of Object.entries(buckets)){
     const piece=new THREE.BufferGeometry();
     for(const [a,values] of Object.entries(attributes)) if(a!=='index'&&Array.isArray(values)&&values.length) piece.setAttribute(a,new THREE.Float32BufferAttribute(values,a==='uv'?2:3));
     piece.setIndex(attributes.index);
     if(!piece.attributes.normal)piece.computeVertexNormals();
     const material=Array.isArray(mesh.material)?mesh.material[materialIndex]:mesh.material;
     (output[part]??=[]).push({geometry:piece,material});
   }
 }
 return output;
}
function splitDonorScene(scene,classify){
 scene.updateMatrixWorld(true);
 const parts={};
 let skinCount=0;
 scene.traverse(o=>{
   if(!o.isSkinnedMesh)return;
   skinCount++;
   for(const [part,materials] of Object.entries(splitRigid(o,classify))){
     (parts[part]??=[]).push(...materials);
   }
 });
 if(!skinCount)throw Error('Could not find the donor skin');
 return parts;
}
function standardScale(scene){
 const height=new Box3().setFromObject(scene,true).getSize(new Vector3()).y;
 if(!Number.isFinite(height)||height<=0)throw Error('Donor height is invalid');
 return 3.2/height;
}
function makeDonor(scene,source,names,key,label,scale){
 const donor={};
 for(const s of SLOTS){
   const pivot=sourceNode(scene,names(s));
   if(!pivot||!source[s.id]?.length)throw Error(label+' slot missing: '+s.id);
   donor[s.id]=newPiece(key,pivot.getWorldPosition(new Vector3()),source[s.id],scale);
 }
 return donor;
}
export function extractNitro(scene){
 const source=splitDonorScene(scene,name=>pieceMap[name]??naturalPart[name]);
 return makeDonor(scene,source,s=>s.nitro,'nitro','Nitro Hare',standardScale(scene));
}
const heronPivot=s=>s.id==='head'?'Head':s.nitro;
const heronOwnership=new Map(SLOTS.map(s=>[heronPivot(s),s.id]));
function makeHeronGear(scene,materialSets,scale){
 if(!materialSets?.length)throw Error('Heron equipment is missing');
 // Keep the source's articulated equipment as one rigid removable part.
 const wrist=sourceNode(scene,'Hand.R').getWorldPosition(new Vector3());
 const elbow=sourceNode(scene,'Forearm.R').getWorldPosition(new Vector3());
 const gear=newPiece('heron',wrist,materialSets,scale);
 gear.grip=wrist.sub(elbow).normalize();gear.slot='hand.R';
 return gear;
}
export function extractHeron(scene){
 const source=splitDonorScene(scene,name=>name==='Rail'||name==='Mast'?'gear':heronOwnership.get(name));
 const scale=standardScale(scene);
 const donor=makeDonor(scene,source,heronPivot,'heron','Heron',scale);
 donor.gear=makeHeronGear(scene,source.gear,scale);
 return donor;
}
export function extractGear(scene){
 const source=splitDonorScene(scene,name=>name==='Rail'||name==='Mast'?'gear':null);
 return makeHeronGear(scene,source.gear,standardScale(scene));
}
const wardenOwnership=new Map(SLOTS.map(s=>[s.warden,s.id]));
function wardenSlot(name){
 if(wardenOwnership.has(name))return wardenOwnership.get(name);
 if(name==='weapon')return 'gear';
 if(name==='collar')return 'chest';
 if(name==='guard_L'||name==='guard_R')return 'pelvis';
 if(name==='shoulder_L'||name==='shoulder_R')return 'arm.'+name.at(-1);
 const finger=/^(?:finger|thumb)_([LR])_/.exec(name);
 if(finger)return 'hand.'+finger[1];
 throw Error('Unrecognized Warden geometry bone: '+name);
}
export function extractWarden(scene){
 const source=splitDonorScene(scene,wardenSlot);
 const scale=standardScale(scene);
 const donor=makeDonor(scene,source,s=>s.warden,'warden','Warden',scale);
 if(!source.gear?.length)throw Error('Warden equipment is missing');
 // The native weapon joint is a child of spine, not a hand. Keep its
 // original chest-relative mount, including authored orientation.
 donor.gear=newPiece('warden',sourceNode(scene,'spine').getWorldPosition(new Vector3()),source.gear,scale);
 donor.gear.slot='chest';
 return donor;
}
export const DONOR_SPECS=[
 {id:'bulwark',label:'Bulwark Modular',assetId:'bulwark-modular',version:'v1',extract:extractBulwark},
 {id:'nitro',label:'Nitro Hare',assetId:'nitro-hare',version:'v1',extract:extractNitro},
 {id:'warden',label:'Warden',assetId:'warden',version:'v1',extract:extractWarden},
 {id:'heron',label:'Heron',assetId:'heron',version:'v1',extract:extractHeron},
];
const donorIds=new Set(DONOR_SPECS.map(s=>s.id));
const gearIds=new Set(['bulwark','warden','heron']);

export function assemble(donors,selection,gear){
 const root=new Group(), joints={}, effective={};
 for(const s of SLOTS){
   const donor=donors[selection[s.id]];
   const part=donor?.[s.id];
   if(!part)throw Error('Missing part for '+s.id);
   const j=new Group();j.name=s.id;
   const parentPart=s.parent&&effective[s.parent];
   if(s.parent){
     const socket=donors[parentPart.key][s.id].joint;
     j.position.copy(socket).sub(parentPart.joint);
     joints[s.parent].add(j);
   }else{
     j.position.copy(part.joint);root.add(j);
   }
   const shell=part.mesh.clone(true);shell.userData.piece=part.key;j.add(shell);
   joints[s.id]=j;effective[s.id]=part;
 }
 if(gear){
   const weapon=gear.mesh.clone(true), mount=joints[gear.slot];
   if(gear.grip)weapon.quaternion.setFromUnitVectors(gear.grip,mount.position.clone().normalize());
   weapon.userData.gear=gear.key;mount.add(weapon);
 }
 root.updateMatrixWorld(true);
 const base=gripBox.setFromObject(root,true).min.y;
 if(Number.isFinite(base))root.position.y-=base;
 root.updateMatrixWorld(true);
 const soles=['foot.L','foot.R'].map(id=>{
   const j=joints[id],inverse=j.matrixWorld.clone().invert();
   const bounds=new Box3();
   j.traverse(mesh=>{if(mesh.isMesh){
     mesh.geometry.computeBoundingBox();
     bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld)));
   }});
   return {j,bounds};
 });
 return {root,joints,soles,ground:root.position.y,height:new Box3().setFromObject(root,true).getSize(new Vector3()).y};
}

const quat=(values,index,out)=>out.fromArray(values,index*4).normalize();
function frame(clip,t){
 const ts=clip.times;
 let i=0,j=ts.length-1;
 while(j-i>1){const mid=(i+j)>>>1;if(ts[mid]<=t)i=mid;else j=mid;}
 return [i,j,Math.max(0,Math.min(1,(t-ts[i])/(ts[j]-ts[i]||1)))];
}
function canonicalSource(scene){
 scene.updateMatrixWorld(true);
 const bones=new Map();
 scene.traverse(node=>{if(node.isBone||SLOTS.some(s=>s.warden===node.name))bones.set(node.name,node);});
 const order=[...bones.values()].map(node=>{
   let p=node.parent;
   while(p&&!bones.has(p.name))p=p.parent;
   return {name:node.name,p:p?.name,rest:node.quaternion.clone(),external:p?null:node.parent?.getWorldQuaternion(new Quaternion())};
 });
 const world=new Map(), temp=new Quaternion(), next=new Quaternion();
 function evaluate(clip,t){
   const [i,j,alpha]=frame(clip,t);
   for(const n of order){
     const value=clip.tracks[n.name],q=world.get(n.name)??new Quaternion();
     if(value)quat(value,i,temp).slerp(quat(value,j,next),alpha);
     else temp.copy(n.rest);
     q.copy(n.p?world.get(n.p):n.external??new Quaternion()).multiply(temp);
     world.set(n.name,q);
   }
   return world;
 }
 // The extracted geometry is baked in the GLB rest frame, not the
 // first frame of relaxed idle. Subtracting idle here leaks its asymmetric
 // ankle twist into every walk frame, particularly the right foot.
 const restInverse=new Map([...bones].map(([key,bone])=>[key,bone.getWorldQuaternion(new Quaternion()).invert()]));
 const aimMap={'arm.L':'forearm.L','arm.R':'forearm.R','forearm.L':'hand.L','forearm.R':'hand.R',
   'thigh.L':'shin.L','thigh.R':'shin.R','shin.L':'foot.L','shin.R':'foot.R'};
 const aims=Object.entries(aimMap).map(([id,child])=>{
   const source=SLOTS.find(s=>s.id===id).warden, target=SLOTS.find(s=>s.id===child).warden;
   const parent=bones.get(source), end=bones.get(target);
   const direction=parent&&end?end.getWorldPosition(new Vector3()).sub(parent.getWorldPosition(new Vector3())).normalize():null;
   return {id,child,direction};
 });
 return {evaluate,restInverse,aims};
}
// The same neutral angles on donors with unequal leg lengths can leave one
// foot floating. Plant both soles in Stand without editing limb lengths or
// replacing the authored walking curves with procedural motion.
function plantIdleSoles(rig){
 let lower=0;
 for(const side of ['L','R']){
   const thigh=rig.joints['thigh.'+side], shin=rig.joints['shin.'+side], foot=rig.joints['foot.'+side];
   const box=rig.soles.find(s=>s.j===foot)?.bounds;
   if(!box||box.isEmpty())continue;
   const hip=thigh.getWorldPosition(new Vector3()), knee=shin.getWorldPosition(new Vector3()), ankle=foot.getWorldPosition(new Vector3());
   const groundY=ankle.y-box.clone().applyMatrix4(foot.matrixWorld).min.y;
   lower=Math.max(lower,hip.y-groundY-hip.distanceTo(knee)-knee.distanceTo(ankle)+.04);
 }
 if(lower>0){rig.root.position.y-=lower;rig.root.updateMatrixWorld(true);}
 for(const side of ['L','R']){
   const thigh=rig.joints['thigh.'+side], shin=rig.joints['shin.'+side], foot=rig.joints['foot.'+side];
   const box=rig.soles.find(s=>s.j===foot)?.bounds;
   if(!box||box.isEmpty())continue;
   const hip=thigh.getWorldPosition(new Vector3()), oldKnee=shin.getWorldPosition(new Vector3()), oldAnkle=foot.getWorldPosition(new Vector3());
   const yCorrection=box.clone().applyMatrix4(foot.matrixWorld).min.y;
   if(Math.abs(yCorrection)<.0005)continue;
   const a=hip.distanceTo(oldKnee),b=oldKnee.distanceTo(oldAnkle);
   if(a<1e-4||b<1e-4)continue;
   const ankle=oldAnkle.clone().add(new Vector3(0,-yCorrection,0));
   const max=a+b-1e-5;
   const vertical=ankle.y-hip.y;
   if(Math.abs(vertical)>max)continue;
   const horizontal=ankle.clone().sub(hip);horizontal.y=0;
   const reach=Math.sqrt(Math.max(0,max*max-vertical*vertical));
   if(horizontal.length()>reach){horizontal.setLength(reach);ankle.x=hip.x+horizontal.x;ankle.z=hip.z+horizontal.z;}
   const axis=ankle.clone().sub(hip), d=axis.length();
   if(d<Math.abs(a-b)+1e-5)continue;
   axis.normalize();
   const thighDirection=oldKnee.clone().sub(hip).normalize(), shinDirection=oldAnkle.clone().sub(oldKnee).normalize();
   const bend=oldKnee.clone().sub(hip).addScaledVector(axis,-oldKnee.clone().sub(hip).dot(axis));
   if(bend.lengthSq()<1e-6)bend.set(0,0,-1).addScaledVector(axis,axis.z);
   if(bend.lengthSq()<1e-6)continue;
   const along=(a*a-b*b+d*d)/(2*d);
   const knee=hip.clone().addScaledVector(axis,along).addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,a*a-along*along)));
   const thighWorld=new Quaternion().setFromUnitVectors(thighDirection,knee.clone().sub(hip).normalize()).multiply(thigh.getWorldQuaternion(new Quaternion()));
   const shinWorld=new Quaternion().setFromUnitVectors(shinDirection,ankle.clone().sub(knee).normalize()).multiply(shin.getWorldQuaternion(new Quaternion()));
   const footWorld=foot.getWorldQuaternion(new Quaternion());
   thigh.quaternion.copy(thigh.parent.getWorldQuaternion(new Quaternion()).invert().multiply(thighWorld));
   shin.quaternion.copy(thighWorld.clone().invert().multiply(shinWorld));
   foot.quaternion.copy(shinWorld.clone().invert().multiply(footWorld));
   rig.root.updateMatrixWorld(true);
 }
}

export function createMotion(scene,idle,walk){
 const {evaluate,restInverse,aims}=canonicalSource(scene);
 const deltas=new Map(), identity=new Quaternion(), tmp=new Quaternion(), normalized=new Vector3();
 function apply(rig,mode,time){
   const clip=mode==='walk'?walk:idle;
   const t=Math.max(0,Math.min(clip.duration,time));
   const pose=evaluate(clip,t);
   if(!rig.restAim){
     rig.restAim=new Map();
     for(const {id,child,direction} of aims){
       const r=rig.joints[child].position;
       if(direction?.lengthSq()&&r.lengthSq())rig.restAim.set(id,new Quaternion().setFromUnitVectors(normalized.copy(r).normalize(),direction));
     }
   }
   for(const s of SLOTS){
     const source=pose.get(s.warden),base=restInverse.get(s.warden);
     const d=deltas.get(s.id)??new Quaternion();
     if(source&&base)d.copy(source).multiply(base);else d.identity();
     if(rig.restAim.has(s.id))d.multiply(rig.restAim.get(s.id));
     deltas.set(s.id,d);
     const parent=s.parent?deltas.get(s.parent):identity;
     rig.joints[s.id].quaternion.copy(tmp.copy(parent).invert().multiply(d));
   }
   // Root stays in-place. Make the lower of the two soles the ground
   // reference so a mixed chain of different leg lengths does not sink.
   rig.root.position.y=rig.ground;
   rig.root.updateMatrixWorld(true);
   let lowest=Infinity;
   for(const {j,bounds} of rig.soles)if(!bounds.isEmpty())lowest=Math.min(lowest,bounds.clone().applyMatrix4(j.matrixWorld).min.y);
   if(Number.isFinite(lowest)){rig.root.position.y-=lowest;rig.root.updateMatrixWorld(true);}
   if(mode==='idle')plantIdleSoles(rig);
 }
 return {apply,idle,walk};
}

export function parseBuild(query){
 const params=new URLSearchParams(query);
 const preset=donorIds.has(params.get('base'))?params.get('base'):'bulwark';
 return {
   preset,mode:params.get('motion')==='walk'?'walk':'idle',gear:gearIds.has(params.get('gear'))?params.get('gear'):null,
   parts:Object.fromEntries(SLOTS.map(({id})=>[id,donorIds.has(params.get(id))?params.get(id):preset])),
 };
}
export function buildQuery(build){
 const p=new URLSearchParams({base:build.preset});
 for(const {id} of SLOTS)if(build.parts[id]!==build.preset)p.set(id,build.parts[id]);
 if(build.mode==='walk')p.set('motion','walk');
 if(build.gear)p.set('gear',build.gear);
 return '?'+p;
}
