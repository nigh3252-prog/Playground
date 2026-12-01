import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from '../models/vendor/meshoptimizer/meshopt_decoder.mjs';
import { SLOTS, extractBulwark, extractNitro, extractGear, assemble, createMotion, parseBuild, buildQuery } from './rig.mjs';

const ui=id=>document.getElementById(id);
const stage=ui('stage'), canvas=ui('canvas');
const controls=[...document.querySelectorAll('[data-mode]'),ui('frame')];
const names={bulwark:'Bulwark Modular',nitro:'Nitro Hare'};
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const originals={bulwark:'bulwark-modular',nitro:'nitro-hare',warden:'warden',heron:'heron'};
const stageMotion=ui('stage-motion');
let build=parseBuild(location.search), active='preset', donors={}, rig, motion, gear={}, scene, renderer, camera, orbit, started=0, raf=0, catalog, loadingGear=false;
let firstFrame=true;
const now=()=>performance.now()/1000;

function button(parent,label,pressed,click){
 const b=document.createElement('button');
 b.type='button';b.textContent=label;
 b.setAttribute('aria-pressed',String(pressed));
 b.addEventListener('click',click);parent.append(b);return b;
}
function paint(lookAt=false){
 if(!rig)return;
 const slots=ui('slots');
 const labels=[['preset','Whole mech'],...SLOTS.map(s=>[s.id,s.label]),['gear','Gear']];
 if(!slots.childElementCount)for(const [id,label] of labels){
   const b=button(slots,label,id===active,()=>{active=id;paint(true);});b.dataset.slot=id;
 }
 for(const b of slots.children)b.setAttribute('aria-pressed',String(b.dataset.slot===active));
 if(lookAt)slots.querySelector('[aria-pressed="true"]')?.scrollIntoView({behavior:'smooth',block:'nearest',inline:'nearest'});
 ui('slot-label').textContent=labels.find(([id])=>id===active)[1];
 const options=ui('choices');options.replaceChildren();
 if(active==='gear'){
   button(options,'No attachment',!build.gear,()=>{build.gear=null;replace(true);});
   button(options,'Bulwark gear · L',build.gear==='bulwark',()=>{build.gear='bulwark';replace(true);});
   button(options,loadingGear?'Loading equipment…':'Heron rail + mast',build.gear==='heron',()=>setGear()).disabled=loadingGear;
 }else{
   for(const [donor,label] of Object.entries(names)){
     const selected=active==='preset'?SLOTS.every(s=>build.parts[s.id]===donor):build.parts[active]===donor;
     const chosenSlot=active;
     const b=button(options,label,selected,()=>{
       if(chosenSlot==='preset'){
         build.preset=donor;
         for(const s of SLOTS)build.parts[s.id]=donor;
         replace(true);
       }else{build.parts[chosenSlot]=donor;replace();}
       ui('choices').querySelector(`[data-donor="${donor}"]`)?.focus();
     });
     b.dataset.donor=donor;
   }
 }
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===build.mode));
 stageMotion.textContent=build.mode==='walk'?'Warden walk':'Standing idle';
}

function replace(fit=false){
 const elapsed=Math.max(0,now()-started);
 if(rig)scene.remove(rig.root);
 rig=assemble(donors,build.parts,build.gear?gear[build.gear]:null);scene.add(rig.root);
 stage.dataset.parts=JSON.stringify(build.parts);
 stage.dataset.gear=build.gear??'none';
 stage.dataset.partCount=String(Object.keys(rig.joints).length);
 stage.dataset.motion=build.mode;
 const duration=motion.walk.duration;
 motion.apply(rig,build.mode,build.mode==='walk'?elapsed%duration:0);markPose();
 if(fit||firstFrame){fitView();firstFrame=false;}
 history.replaceState(null,'',buildQuery(build));
 paint();
 requestDraw();
}

async function getOriginal(id){
 const src=originals[id];
 const entry=catalog.models.find(x=>x.id===src&&x.version==='v1');
 if(entry?.asset!==`assets/${src}-v1.glb`)throw Error('Expected original '+src+' v1 is unavailable');
 const url=new URL('../models/'+entry.asset,import.meta.url);
 const response=await fetch(url);
 if(!response.ok)throw Error('Could not load '+src+' ('+response.status+')');
 const bytes=await response.arrayBuffer();
 if(bytes.byteLength!==entry.bytes)throw Error('Original byte length mismatch: '+src);
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 const check=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 if(check!==entry.sha256)throw Error('Original checksum mismatch: '+src);
 return loader.parseAsync(bytes,new URL('.',url).href);
}

async function setGear(){
 if(loadingGear)return;
 try{
   if(!gear.heron){loadingGear=true;paint();gear.heron=extractGear((await getOriginal('heron')).scene);}
   build.gear='heron';ui('load').hidden=true;
 }catch(error){ui('load').textContent='Equipment could not load. Try selecting it again.';ui('load').hidden=false;console.warn(error);}
 finally{loadingGear=false;replace(true);}
}

function setup(){
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.22;
 renderer.domElement.setAttribute('aria-hidden','true');canvas.append(renderer.domElement);
 scene=new THREE.Scene(); camera=new THREE.PerspectiveCamera(38,1,.02,100);
 orbit=new OrbitControls(camera,renderer.domElement);
 orbit.enableDamping=true;orbit.dampingFactor=.15;orbit.addEventListener('change',requestDraw);
 orbit.maxPolarAngle=Math.PI*.55;orbit.maxDistance=17;
 scene.add(new THREE.HemisphereLight(0xe9f6ff,0x6c4a41,2.25));
 const key=new THREE.DirectionalLight(0xffeacf,3);key.position.set(4,8,5);scene.add(key);
 const rim=new THREE.DirectionalLight(0x94deff,2.4);rim.position.set(-4,5,-3);scene.add(rim);
 const grid=new THREE.GridHelper(26,52,0x709195,0x46646b);grid.position.y=-.015;
 grid.material.transparent=true;grid.material.opacity=.35;scene.add(grid);
 new ResizeObserver(resize).observe(stage);resize();
}
function resize(){
 const {clientWidth:w,clientHeight:h}=canvas;
 if(!w||!h)return;
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();requestDraw();
}
function fitView(){
 rig.root.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(rig.root,true);
 const center=bounds.getCenter(new THREE.Vector3());
 const direction=camera.position.clone().sub(orbit.target).normalize();
 if(!direction.length()||firstFrame)direction.set(.51,.31,1).normalize();
 const tanV=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),tanH=tanV*camera.aspect;
 const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(direction,new THREE.Vector3(),camera.up)).invert();
 let distance=1;
 for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
   const v=new THREE.Vector3(x,y,z).sub(center).applyQuaternion(q);
   distance=Math.max(distance,v.z+1.17*Math.max(Math.abs(v.x)/tanH,Math.abs(v.y)/tanV));
 }
 orbit.maxDistance=Math.max(17,distance*1.6);
 orbit.target.copy(center);camera.position.copy(center).addScaledVector(direction,distance);orbit.update();requestDraw();
}
const worldL=new THREE.Vector3(),worldR=new THREE.Vector3();
function markPose(){
 rig.joints['foot.L'].getWorldPosition(worldL);rig.joints['foot.R'].getWorldPosition(worldR);
 stage.dataset.feet=[...worldL.toArray(),...worldR.toArray()].map(n=>n.toFixed(4)).join(',');
 if(build.mode==='idle')stage.dataset.soles=rig.soles.map(({j,bounds})=>bounds.clone().applyMatrix4(j.matrixWorld).min.y.toFixed(4)).join(',');
}
function requestDraw(){if(!raf)raf=requestAnimationFrame(draw);}
function draw(){
 raf=0;
 if(rig&&build.mode==='walk'){
   const t=(now()-started)%motion.walk.duration;
   motion.apply(rig,'walk',t);
   markPose();
   requestDraw();
 }
 orbit.update();renderer.render(scene,camera);
}

function selectMotion(mode){
 if(!rig||mode===build.mode)return;
 build.mode=mode;started=now();replace();
}
async function json(path){
 const r=await fetch(new URL(path,import.meta.url));
 if(!r.ok)throw Error('Could not load '+path);
 return r.json();
}
async function init(){
 try{
   setup();
   catalog=await json('../models/catalog.json');
   const [bulwark,nitro,warden,idle,walk]=await Promise.all([
      getOriginal('bulwark'),getOriginal('nitro'),getOriginal('warden'),
      json('./motion/MECH_relaxed_idle.json'),json('./motion/MECH_walk.json'),
   ]);
   donors={bulwark:extractBulwark(bulwark.scene),nitro:extractNitro(nitro.scene)};
   motion=createMotion(warden.scene,idle,walk);
   gear.bulwark=donors.bulwark.gear;
   if(build.gear==='heron'){
     try{gear.heron=extractGear((await getOriginal('heron')).scene);}
     catch{build.gear=null;}
   }
   ui('load').hidden=true;started=now();replace(true);
   for(const b of controls)b.disabled=false;
   stage.dataset.ready='true';
 }catch(error){
   ui('load').hidden=false;ui('load').textContent='The builder could not load its originals. '+error.message;
   stage.dataset.error='true';console.error(error);
 }
}
ui('frame').addEventListener('click',()=>{if(rig)fitView();});
for(const b of document.querySelectorAll('[data-mode]'))b.addEventListener('click',()=>selectMotion(b.dataset.mode));
ui('copy').addEventListener('click',async()=>{
 try{await navigator.clipboard.writeText(location.href);ui('copy').textContent='Link copied';}
 catch{ui('copy').textContent='Copy the address bar';}
 setTimeout(()=>{ui('copy').textContent='Copy build link';},2000);
});
addEventListener('popstate',()=>{if(rig){build=parseBuild(location.search);if(build.gear==='heron'&&!gear.heron)setGear();else replace();}});
init();
