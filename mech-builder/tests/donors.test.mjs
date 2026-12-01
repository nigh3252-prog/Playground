import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import * as THREE from '../../armory/vendor/three.module.min.js';
import {SLOTS,DONOR_SPECS,assemble,createMotion,parseBuild,buildQuery} from '../rig.mjs';

const vendor=new URL('../../armory/vendor/three.module.min.js',import.meta.url).href;
const hook=registerHooks({resolve(specifier,context,next){
 return specifier==='three'?{url:vendor,shortCircuit:true}:next(specifier,context);
}});
const {GLTFLoader}=await import('../../armory/vendor/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('../../models/vendor/meshoptimizer/meshopt_decoder.mjs');
hook.deregister();
// These geometry-only tests load embedded buffers without a browser raster decoder.
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>{await blob.arrayBuffer();return {width:1,height:1,close(){}};};
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const asset=path=>new URL('../../models/'+path,import.meta.url);
const json=async url=>JSON.parse(await readFile(url,'utf8'));
const catalog=await json(asset('catalog.json'));

function triangles(object){
 let count=0;
 object.traverse(n=>{if(n.isMesh)count+=(n.geometry.index?.count??n.geometry.attributes.position.count)/3;});
 return count;
}
async function loadDonor(id){
 const spec=DONOR_SPECS.find(d=>d.id===id);
 const entry=catalog.models.find(m=>m.id===spec.assetId&&m.version===spec.version);
 const bytes=await readFile(asset(entry.asset));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
 const model=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const donor=spec.extract(model.scene);
 for(const {id:slot} of SLOTS){
   const part=donor[slot];
   assert.equal(part.key,id);
   assert(triangles(part.mesh)>0,slot+' must contain native source geometry');
   assert(part.joint.toArray().every(Number.isFinite));
 }
 const parts=SLOTS.reduce((acc,{id})=>acc+triangles(donor[id].mesh),0);
 const gear=triangles(donor.gear.mesh);
 assert(gear>0,'must preserve optional native gear');
 assert.equal(parts+gear,triangles(model.scene),'no source triangles discarded or duplicated');
 return {model,donor,parts,gear};
}
const {model:warden,donor:wardenParts,parts:wardenTriangleCount,gear:wardenGearCount}=await loadDonor('warden');
const {donor:heronParts,parts:heronTriangleCount,gear:heronGearCount}=await loadDonor('heron');

test('Warden and Heron adapters preserve every native triangle, including independently assigned gear',()=>{
 assert.equal(wardenTriangleCount+wardenGearCount,171340);
 assert.equal(heronTriangleCount+heronGearCount,16748);
 assert.equal(wardenParts.gear.slot,'chest');
 assert.equal(heronParts.gear.slot,'hand.R');
});
test('each new donor and asymmetric mixed assembly stands and walks with unchanged sockets',async()=>{
 const [idle,walk]=await Promise.all(['MECH_relaxed_idle','MECH_walk'].map(n=>json(new URL('../motion/'+n+'.json',import.meta.url))));
 const motion=createMotion(warden.scene,idle,walk), donors={warden:wardenParts,heron:heronParts};
 for(const base of ['warden','heron','mixed']){
   const b=parseBuild(base==='mixed'?'?base=warden&shin.L=heron&foot.R=heron&gear=heron':'?base='+base+'&gear='+base);
   assert.deepEqual(parseBuild(buildQuery(b)),b);
   const rig=assemble(donors,b.parts,donors[b.gear].gear);
   motion.apply(rig,'idle',0);
   assert(rig.soles.every(({j,bounds})=>Math.abs(bounds.clone().applyMatrix4(j.matrixWorld).min.y)<.02),base+' should have two grounded feet');
   const slotsBefore=Object.fromEntries(SLOTS.map(({id})=>[id,rig.joints[id].position.clone()]));
   const z={L:[],R:[]};
   for(let i=0;i<12;i++){
     motion.apply(rig,'walk',walk.duration*i/12);
     for(const side of ['L','R'])z[side].push(rig.joints['foot.'+side].getWorldPosition(new THREE.Vector3()).z);
   }
   for(const {id} of SLOTS)assert.equal(rig.joints[id].position.distanceTo(slotsBefore[id]),0,'socket moved: '+id);
   for(const side of ['L','R'])assert(Math.max(...z[side])-Math.min(...z[side])>.12,base+' '+side+' foot should stride');
 }
});
