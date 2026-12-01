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
 await p.goto(url);
 await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true'||document.querySelector('#stage').dataset.error==='true',{},{timeout:35000});
 assert.equal(await stage.getAttribute('data-ready'),'true',await p.locator('#load').textContent());
 assert.equal(await stage.getAttribute('data-part-count'),'15');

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

 assert.deepEqual(errors,[]);console.log(phone?'phone 390 pass':'desktop pass',first);
 await p.close();
 }
}finally{await browser?.close();s.kill();}
});
