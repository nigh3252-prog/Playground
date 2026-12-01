import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from '../models/vendor/meshoptimizer/meshopt_decoder.mjs';
import * as rigTools from './rig.mjs';
const { SLOTS, extractBulwark, extractNitro, extractGear, assemble, createMotion, parseBuild, buildQuery } = rigTools;

const ui=id=>document.getElementById(id);
const stage=ui('stage'), canvas=ui('canvas'), workshop=ui('workshop');
const controls=[...document.querySelectorAll('[data-mode]'),ui('frame')];
const donorSpecs=rigTools.DONOR_SPECS ?? [
 {id:'bulwark',label:'Bulwark Modular',assetId:'bulwark-modular',version:'v1',extract:extractBulwark},
 {id:'nitro',label:'Nitro Hare',assetId:'nitro-hare',version:'v1',extract:extractNitro}
];
const groups=[
 ['head','Head',['head']],['torso','Torso',['chest','pelvis']],
 ['arms','Arms',['arm.L','forearm.L','hand.L','arm.R','forearm.R','hand.R']],
 ['legs','Legs',['thigh.L','shin.L','foot.L','thigh.R','shin.R','foot.R']],
 ['gear','Gear',[]]
];
const ordered=groups.flatMap(([id,,parts])=>id==='gear'?['gear']:parts);
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const originals=new Map(), pendingDonors=new Map();
const stageMotion=ui('stage-motion');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const up=new THREE.Vector3(0,1,0);
let turntable=!reducedMotion.matches, dragging=false;
let build=parseBuild(location.search), active='preset', donors={}, rig, motion, gear={}, scene, renderer, camera, orbit, started=0, raf=0, catalog;
let firstFrame=true, previousFrame, gearIntent=0, pendingGear=0, buildIntent=0;
let partIntent=new Map();
const now=()=>performance.now()/1000;

function button(parent,label,pressed,click){
 const b=document.createElement('button');
 b.type='button';b.textContent=label;
 b.setAttribute('aria-pressed',String(pressed));
 b.addEventListener('click',click);parent.append(b);return b;
}
function setStatus(message=''){
 ui('status').textContent=message;
 ui('status').hidden=!message;
}
function chooseSlot(id){active=id;setStatus();paint();}
const labelFor=id=>id==='gear'?'Gear':SLOTS.find(slot=>slot.id===id)?.label.replace(/^([LR]) /,(_,side)=>side==='L'?'Left ':'Right ');
const donorName=id=>donorSpecs.find(source=>source.id===id)?.label ?? id;
function renderPartRows(){
 const slots=ui('slots');
 if(!slots.childElementCount)for(const id of ordered){
   const b=button(slots,'',false,()=>chooseSlot('part:'+id));b.dataset.slot=id;
   const label=document.createElement('span');label.textContent=labelFor(id);
   const value=document.createElement('small');
   b.append(label,value);
 }
 for(const b of slots.children){
   const id=b.dataset.slot;
   b.setAttribute('aria-pressed',String(active==='part:'+id));
   b.lastElementChild.textContent=id==='gear'?(build.gear?donorName(build.gear):'Empty'):donorName(build.parts[id]);
   b.setAttribute('aria-label',labelFor(id)+' · '+b.lastElementChild.textContent);
 }
}
function paint(){
 if(!rig)return;
 if(!ui('groups').childElementCount)for(const [id,label] of [['preset','Whole mech'],...groups]){
   const b=button(ui('groups'),label,false,()=>chooseSlot(id));b.dataset.group=id;
   if(id==='preset'){b.dataset.slot=id;b.textContent='All';b.setAttribute('aria-label','Whole mech');}
 }
 for(const b of ui('groups').children)b.setAttribute('aria-pressed',String(b.dataset.group===active));
 renderPartRows();
 const group=groups.find(([id])=>id===active);
 const parts=active==='preset'?SLOTS.map(s=>s.id):active.startsWith('part:')?[active.slice(5)]:group?.[2]??[];
 ui('slot-label').textContent=active==='preset'?'Whole mech':group?.[1]??labelFor(parts[0]);
 const options=ui('choices'), focused=document.activeElement?.dataset.donor;options.replaceChildren();
 if(active==='gear'||active==='part:gear'){
   button(options,'No attachment',!build.gear,()=>setGear(null));
   button(options,'Bulwark gear · L',build.gear==='bulwark',()=>setGear('bulwark'));
   button(options,'Heron rail + mast',build.gear==='heron',()=>setGear('heron'));
   if(donorSpecs.some(d=>d.id==='warden')) button(options,'Warden gear · torso',build.gear==='warden',()=>setGear('warden'));
 }else{
   for(const {id,label} of donorSpecs){
     const b=button(options,label,parts.length>0&&parts.every(part=>build.parts[part]===id),()=>setParts(id,parts,active==='preset'));
     b.dataset.donor=id;
   }
   if(focused) [...options.children].find(b=>b.dataset.donor===focused)?.focus({preventScroll:true});
 }
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===build.mode));
 stageMotion.textContent=build.mode==='walk'?'Warden walk':'Standing idle';
}
async function setParts(id,parts,whole){
 if(!parts.length)return;
 const token=++buildIntent;
 for(const part of parts)partIntent.set(part,token);
 try{
   if(!donors[id]){setStatus('Loading '+donorName(id)+'…');await ensureDonor(id);}
   const current=parts.filter(part=>partIntent.get(part)===token);
   if(!current.length)return;
   for(const part of current)build.parts[part]=id;
   if(whole&&current.length===parts.length)build.preset=id;
   if(token===buildIntent)setStatus();
   replace(whole);
 }catch(error){if(token===buildIntent)setStatus('Could not load '+donorName(id)+'. Try again.');console.warn(error);}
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

function getOriginal(assetId,version='v1'){
 const key=assetId+'@'+version;
 if(!originals.has(key)){
   const task=(async()=>{
     const entry=catalog.models.find(x=>x.id===assetId&&x.version===version);
     if(entry?.asset!==`assets/${assetId}-${version}.glb`)throw Error('Expected original '+key+' is unavailable');
     const url=new URL('../models/'+entry.asset,import.meta.url);
     const response=await fetch(url);
     if(!response.ok)throw Error('Could not load '+key+' ('+response.status+')');
     const bytes=await response.arrayBuffer();
     if(bytes.byteLength!==entry.bytes)throw Error('Original byte length mismatch: '+key);
     const digest=await crypto.subtle.digest('SHA-256',bytes);
     const check=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
     if(check!==entry.sha256)throw Error('Original checksum mismatch: '+key);
     return loader.parseAsync(bytes,new URL('.',url).href);
   })();
   originals.set(key,task);
   task.catch(()=>originals.delete(key));
 }
 return originals.get(key);
}
async function ensureDonor(id){
 if(donors[id])return donors[id];
 if(!pendingDonors.has(id)){
   const spec=donorSpecs.find(d=>d.id===id);
   if(!spec)throw Error('Unknown donor '+id);
   const task=getOriginal(spec.assetId,spec.version).then(original=>{
     const donor=spec.extract(original.scene);
     if(donor.gear)gear[id]=donor.gear;
     return donors[id]=donor;
   }).finally(()=>pendingDonors.delete(id));
   pendingDonors.set(id,task);
 }
 return pendingDonors.get(id);
}
async function ensureGear(id){
 if(id&&!gear[id]){
   if(id==='heron')gear.heron=extractGear((await getOriginal('heron')).scene);
   else await ensureDonor(id);
 }
}
async function setGear(id){
 const token=++gearIntent;
 if(!id||gear[id]){
   build.gear=id;setStatus();replace(true);return;
 }
 ++pendingGear;stage.dataset.gearPending='true';setStatus('Loading equipment…');
 try{
   await ensureGear(id);
   if(token!==gearIntent)return;
   build.gear=id;setStatus();replace(true);
 }catch(error){
   if(token===gearIntent){setStatus('Equipment could not load. Try selecting it again.');console.warn(error);}
 }finally{
   --pendingGear;stage.dataset.gearPending=String(pendingGear>0);
 }
}

function setup(){
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.22;
 renderer.domElement.setAttribute('aria-hidden','true');canvas.append(renderer.domElement);
 scene=new THREE.Scene(); camera=new THREE.PerspectiveCamera(38,1,.02,100);
 orbit=new OrbitControls(camera,renderer.domElement);
 orbit.enableDamping=true;
 orbit.addEventListener('start',()=>{dragging=true;syncView();});
 orbit.addEventListener('end',()=>{dragging=false;syncView();});
 orbit.autoRotateSpeed=1.12;
 syncView();orbit.dampingFactor=.15;orbit.addEventListener('change',requestDraw);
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
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 if(rig)fitView();else requestDraw();
}
function fitView(){
 rig.root.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(rig.root,true);
 const center=bounds.getCenter(new THREE.Vector3());
 const direction=camera.position.clone().sub(orbit.target).normalize();
 if(!direction.length()||firstFrame)direction.set(.51,.31,1).normalize();
 const tanV=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),tanH=tanV*camera.aspect;
 let distance=1;
 const sampleCount=turntable?16:1;
 for(let i=0;i<sampleCount;i++){
   const angle=i*Math.PI*2/sampleCount;
   const view=direction.clone().applyAxisAngle(up,angle);
   const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(view,new THREE.Vector3(),camera.up)).invert();
   for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
     const v=new THREE.Vector3(x,y,z).sub(center).applyQuaternion(q);
     distance=Math.max(distance,v.z+1.28*Math.max(Math.abs(v.x)/tanH,Math.abs(v.y)/tanV));
   }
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
function syncView(){
 if(orbit)orbit.autoRotate=turntable&&!dragging;
 ui('turntable').setAttribute('aria-pressed',String(turntable));
 stage.dataset.view=turntable?'turntable':'manual';
 requestDraw();
}
function draw(){
 raf=0;
 const currentTime=now(), delta=previousFrame==null?0:Math.min(.05,currentTime-previousFrame);
 previousFrame=currentTime;
 if(rig&&build.mode==='walk'){
   const t=(now()-started)%motion.walk.duration;
   motion.apply(rig,'walk',t);
   markPose();
   requestDraw();
 }
 orbit.update(delta);renderer.render(scene,camera);
 if(orbit.autoRotate)requestDraw();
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
   const [warden,idle,walk]=await Promise.all([
      getOriginal('warden'),json('./motion/MECH_relaxed_idle.json'),json('./motion/MECH_walk.json'),
      ...Array.from(new Set(['bulwark','nitro',...Object.values(build.parts)]),ensureDonor)
   ]);
   motion=createMotion(warden.scene,idle,walk);
   if(build.gear)try{await ensureGear(build.gear);}catch{build.gear=null;}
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
function refreshFullscreen(){
 const full=Boolean(document.fullscreenElement)||workshop.classList.contains('fullscreen-fallback');
 const button=ui('fullscreen');button.setAttribute('aria-label',full?'Exit fullscreen':'Fullscreen');
 button.querySelector('span').textContent=full?'Exit fullscreen':'Fullscreen';
 if(!full)try{screen.orientation?.unlock?.();}catch{}
}
ui('fullscreen').addEventListener('click',async()=>{
 if(document.fullscreenElement)await document.exitFullscreen();
 else if(workshop.classList.contains('fullscreen-fallback'))workshop.classList.remove('fullscreen-fallback');
 else {
   try{
     if(!workshop.requestFullscreen)throw Error('Fullscreen unavailable');
     await workshop.requestFullscreen();
     try{await screen.orientation?.lock?.('landscape');}catch{}
   }catch{workshop.classList.add('fullscreen-fallback');}
 }
 refreshFullscreen();
});
addEventListener('keydown',event=>{if(event.key==='Escape'&&workshop.classList.contains('fullscreen-fallback')){workshop.classList.remove('fullscreen-fallback');refreshFullscreen();}});
document.addEventListener('fullscreenchange',refreshFullscreen);
ui('turntable').addEventListener('click',()=>{turntable=!turntable;syncView();if(turntable&&rig)fitView();});
reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches&&turntable){turntable=false;syncView();}});
addEventListener('popstate',async()=>{
 if(!rig)return;
 const intended=parseBuild(location.search), token=++buildIntent, gearToken=++gearIntent;
 partIntent=new Map();
 try{
   await Promise.all(Object.values(intended.parts).map(ensureDonor));
   if(token!==buildIntent)return;
   if(intended.gear)try{await ensureGear(intended.gear);}catch{intended.gear=null;}
   if(token!==buildIntent)return;
   if(gearToken!==gearIntent)intended.gear=build.gear;
   build=intended;started=now();replace(true);
 }catch(error){if(token===buildIntent)setStatus('Could not load that build.');console.warn(error);}
});
init();
