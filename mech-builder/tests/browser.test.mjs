import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {setTimeout as sleep} from 'node:timers/promises';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.MECH_BUILDER_PLAYWRIGHT_MODULE || 'playwright');
const root=new URL('../../',import.meta.url);
const port=Number(process.env.PORT || 17714), origin='http://127.0.0.1:'+port;
const url=origin+'/mech-builder/';
test('native parts, stand and walk render and interact on desktop and phone', {timeout:120000}, async()=>{
const s=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
let browser;
try{
 for(let i=0;i<30;i++){try{if((await fetch(origin)).ok)break;}catch{}await sleep(100);}
 browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const phone of [false,true]){
 const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:900},hasTouch:phone,isMobile:phone});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const stage=p.locator('#stage');
 const viewport=()=>p.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight}));
 const tap=loc=>phone?loc.tap():loc.click();
 await p.goto(url);
 await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true'||document.querySelector('#stage').dataset.error==='true',{},{timeout:35000});
 assert.equal(await stage.getAttribute('data-ready'),'true',await p.locator('#load').textContent());
 assert.equal(await stage.getAttribute('data-part-count'),'15');
 assert.equal(await stage.getAttribute('data-view'),'turntable');
 if(phone){
   await p.setViewportSize({width:740,height:285});
   await p.reload();await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true');
   const stageBox=await stage.boundingBox(), panelBox=await p.locator('#parts-panel').boundingBox();
   assert(panelBox.x>=stageBox.x+stageBox.width-1 && stageBox.height>=220);
   assert.deepEqual(await viewport(),{w:740,h:285});
   assert(await p.locator('#parts-scroll').evaluate(el=>el.scrollHeight>el.clientHeight));
   assert.equal(await p.locator('#groups').evaluate(el=>el.scrollWidth),await p.locator('#groups').evaluate(el=>el.clientWidth));
 }
 await tap(p.getByRole('button',{name:'Turntable',exact:true}));
 assert.equal(await stage.getAttribute('data-view'),'manual');
 await tap(p.getByRole('button',{name:'Turntable',exact:true}));
 assert.equal(await stage.getAttribute('data-view'),'turntable');
 if(!phone){
   await tap(p.getByRole('button',{name:'Fullscreen',exact:true}));
   await p.waitForFunction(()=>Boolean(document.fullscreenElement));
   await tap(p.getByRole('button',{name:'Exit fullscreen',exact:true}));
   await p.waitForFunction(()=>!document.fullscreenElement);
 }
 await tap(p.getByRole('button',{name:'Legs',exact:true}));
 await tap(p.getByRole('button',{name:'Nitro Hare',exact:true}));
 const legParts=JSON.parse(await stage.getAttribute('data-parts'));
 for(const slot of ['thigh.L','shin.L','foot.L','thigh.R','shin.R','foot.R']) assert.equal(legParts[slot],'nitro');
 assert.equal(legParts.head,'bulwark');
 await tap(p.getByRole('button',{name:'Bulwark Modular',exact:true}));
 if(phone) await p.setViewportSize({width:390,height:844});

 await p.locator('[data-slot="shin.L"]').click();
 await p.getByRole('button',{name:'Nitro Hare',exact:true}).click();
 const selected=JSON.parse(await stage.getAttribute('data-parts'));
 assert.equal(selected['shin.L'],'nitro');assert.equal(selected['shin.R'],'bulwark');assert.equal(selected['foot.L'],'bulwark');
 await p.getByRole('button',{name:'Walk',exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('#stage').dataset.feet);
 const first=await stage.getAttribute('data-feet');
 await p.waitForFunction(before=>document.querySelector('#stage').dataset.feet!==before,first);
 const frames=[];
 for(let i=0;i<8;i++){await p.waitForTimeout(105);frames.push((await stage.getAttribute('data-feet')).split(',').map(Number));}
 assert(Math.max(...frames.map(f=>f[2]))-Math.min(...frames.map(f=>f[2]))>.12);
 assert(Math.max(...frames.map(f=>f[5]))-Math.min(...frames.map(f=>f[5]))>.12);
 assert(frames.flat().every(Number.isFinite));
 await p.getByRole('button',{name:'Stand',exact:true}).click();
 const soles=(await stage.getAttribute('data-soles')).split(',').map(Number);
 assert(soles.every(y=>Math.abs(y)<.08), 'mixed build has both soles grounded: '+soles);
 await p.locator('[data-slot="gear"]').click();
 let openGate,startRequest;
 const delayed=new Promise(resolve=>{openGate=resolve;});
 const requested=new Promise(resolve=>{startRequest=resolve;});
 await p.route('**/heron-v1.glb',async route=>{startRequest();await delayed;await route.continue();});
 await p.getByRole('button',{name:'Heron rail + mast',exact:true}).click();
 await requested;
 await p.getByRole('button',{name:'No attachment',exact:true}).click();
 const arrived=p.waitForResponse(response=>response.url().endsWith('/heron-v1.glb'));
 openGate();
 await arrived;
 await p.waitForFunction(()=>document.querySelector('#stage').dataset.gearPending==='false');
 assert.equal(await stage.getAttribute('data-gear'),'none','late accessory cannot reapply after clearing');
 assert(!p.url().includes('gear='));
 await p.unroute('**/heron-v1.glb');
 await p.getByRole('button',{name:'Heron rail + mast',exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('#stage').dataset.gear==='heron');
 await p.reload();await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true');
 assert.equal(await stage.getAttribute('data-gear'),'heron');
 assert.equal(JSON.parse(await stage.getAttribute('data-parts'))['shin.L'],'nitro');
 assert.equal(await p.locator('canvas').count(),1);
 if(phone)assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
 await p.locator('[data-slot="preset"]').click();await p.getByRole('button',{name:'Nitro Hare',exact:true}).click();
 assert(Object.values(JSON.parse(await stage.getAttribute('data-parts'))).every(s=>s==='nitro'));
 await p.locator('[data-slot="gear"]').click();
 await p.getByRole('button',{name:'Bulwark gear · L',exact:true}).click();
 assert.equal(await stage.getAttribute('data-gear'),'bulwark');
 await p.getByRole('button',{name:'No attachment',exact:true}).click();
 assert.equal(await stage.getAttribute('data-gear'),'none');

 if (process.env.BUILDER_SCREENSHOTS) {
   if(phone) await p.setViewportSize({width:740,height:285});
   await p.locator('#parts-scroll').evaluate(el=>el.scrollTop=0);
   await p.getByRole('button',{name:'Head',exact:true}).click();
   await p.screenshot({path:process.env.BUILDER_SCREENSHOTS+'/'+(phone?'landscape-phone':'desktop')+'.png'});
 }
 if (phone) await p.setViewportSize({width:740,height:285});
 await tap(p.getByRole('button',{name:'Whole mech',exact:true}));
 await tap(p.getByRole('button',{name:'Warden',exact:true}));
 const allWarden=()=>Object.values(JSON.parse(document.querySelector('#stage').dataset.parts)).every(d=>d==='warden');
 await p.waitForFunction(allWarden);
 await tap(p.getByRole('button',{name:'Arms',exact:true}));
 await tap(p.getByRole('button',{name:'Heron',exact:true}));
 await p.waitForFunction(()=>{
   const parts=JSON.parse(document.querySelector('#stage').dataset.parts);
   return ['arm.L','arm.R','forearm.L','forearm.R','hand.L','hand.R'].every(s=>parts[s]==='heron')&&parts.head==='warden'&&parts['foot.R']==='warden';
 });
 await tap(p.getByRole('button',{name:'Walk',exact:true}));
 const mixedFirst=await stage.getAttribute('data-feet');
 await p.waitForFunction(old=>document.querySelector('#stage').dataset.feet!==old,mixedFirst);
 await p.reload();
 await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true');
 assert.equal(await stage.getAttribute('data-motion'),'walk');
 assert.equal(JSON.parse(await stage.getAttribute('data-parts')).head,'warden');
 assert.equal(JSON.parse(await stage.getAttribute('data-parts'))['hand.R'],'heron');
 if(process.env.BUILDER_SCREENSHOTS && phone) await p.screenshot({path:process.env.BUILDER_SCREENSHOTS+'/warden-heron-landscape.png'});
 assert.equal(await p.getByRole('link',{name:'Back to Model Bench'}).getAttribute('href'),'../models/');
 await p.goto(origin+'/models/');
 await p.locator('#model-picker').selectOption('ct487-wingwalker');
 await p.waitForFunction(()=>document.querySelector('#stage').dataset.model?.startsWith('ct487-wingwalker'));
 assert.equal(await p.locator('#model-version').innerText(),'v1');
 assert.match(await p.locator('#variant-picker option:checked').textContent(),/Game/);
 await p.getByRole('link',{name:'Mech Builder',exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true');
 assert.deepEqual(errors,[]);console.log(phone?'phone landscape + portrait pass':'desktop pass',first);
 await p.close();
 }
}finally{await browser?.close();s.kill();}
});
