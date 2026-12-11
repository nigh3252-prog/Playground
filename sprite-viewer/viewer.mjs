import {matchEntries,shiftIndex,entryFromHash,clipFrame,distinctGroups} from './model.mjs';
const $=id=>document.getElementById(id);
const canvas=$('canvas'),ctx=canvas.getContext('2d');
const embedded=$('embed'),notice=$('notice'),dialog=$('catalog-dialog');
const nativeMoves={drone:[['Walk',100,null],['Punch',75,{s:22,a:4,r:26}],['Knockdown',68,'down']],skitter:[['Walk',80,null],['Charge',72,{s:16,a:12,r:24}],['Knockdown',68,'down']],gunner:[['Walk',112,null],['Aim and fire',90,{s:30,a:2,r:30,proj:true}],['Knockdown',68,'down']],brute:[['Walk',126,null],['Slam',99,{s:34,a:5,r:34,fx:'slam'}],['Sweep',85,{s:26,a:5,r:28}],['Knockdown',68,'down']]};
const defs={drone:{h:30,w:13,vx:1.25},skitter:{h:20,w:11,vx:2.3},gunner:{h:32,w:13,vx:1},brute:{h:48,w:22,vx:.85}};
let entries=[],groups=[],selected,clock=0,last=performance.now(),playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,direction=1,index=0,revision=0,swipe;
function fit(){
  const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);
  if(!r.width)return;
  canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);
}
new ResizeObserver(fit).observe(canvas);
function labelButton(e){
  const b=document.createElement('button'),label=document.createElement('span'),detail=document.createElement('small');
  b.type='button';b.className='tile';b.dataset.group=e.group;label.textContent=e.name;detail.textContent=e.variant||e.family;
  b.append(label,detail);b.setAttribute('aria-current',String(e.group===selected?.group));
  b.onclick=()=>{select(e);if(dialog.open)dialog.close();};
  return b;
}
function updateResults(){const matches=distinctGroups(matchEntries(entries,$('query').value));
  $('results').replaceChildren(...matches.map(labelButton));
  if(!matches.length){const empty=document.createElement('p');empty.textContent='No sprites match that search.';$('results').append(empty);}
}
function playLabel(){$('play').textContent=playing?'Pause':'Play';$('play').setAttribute('aria-pressed',String(playing));}
function select(e,hash=true){
 if(!e||e===selected)return;
 selected=e;index=groups.findIndex(x=>x.group===e.group);clock=0;const serial=++revision;
 $('title').textContent=e.name;$('mobile-title').textContent=e.name;$('family').textContent=e.family;
 $('position').textContent=(index+1)+' / '+groups.length;
 const variants=entries.filter(x=>x.group===e.group);
 $('version-box').hidden=variants.length<2;$('version').replaceChildren(...variants.map(x=>new Option(x.variant||x.name,x.id,x===e,x===e)));
 $('detail').textContent=e.description;
 const source=$('source');source.hidden=!e.source;
 if(e.source||e.kind==='archive'){source.hidden=false;source.href=e.source||e.path;source.textContent=e.sourceLabel||'Open original controls ↗';}
 for(const b of $('rail').children)b.setAttribute('aria-current',String(b.dataset.group===e.group));
 const rail=$('rail'),tile=rail.querySelector('[aria-current=true]');
 if(tile){const b=tile.getBoundingClientRect(),a=rail.getBoundingClientRect();if(b.left<a.left)rail.scrollLeft+=b.left-a.left-4;else if(b.right>a.right)rail.scrollLeft+=b.right-a.right+4;}
 canvas.hidden=embedded.hidden=false;
 embedded.replaceChildren();
 notice.textContent='';
 if(e.kind==='rig'){
   embedded.hidden=true;$('tools').hidden=false;
   $('clip').replaceChildren(...nativeMoves[e.rig||'drone'].map(([name],i)=>new Option(name,i)));fit();
 }else{
   canvas.hidden=true;$('tools').hidden=true;notice.textContent='Opening original animation…';
   const frame=document.createElement('iframe');frame.title=e.name+' original paper doll';frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';
   const asset=new URL(e.path,location.href);
   if(asset.origin!==location.origin||!asset.pathname.includes('/archive/')){notice.textContent='This export is not available in the viewer.';return;}
   frame.src=asset.href;frame.onload=()=>{if(serial===revision)notice.textContent='';};embedded.append(frame);
 }
 if(hash)history.replaceState(null,'','#'+encodeURIComponent(e.id));
}
function move(delta){select(groups[shiftIndex(index,delta,groups.length)]);}
$('version').onchange=()=>select(entries.find(e=>e.id===$('version').value));
$('previous').onclick=()=>move(-1);$('next').onclick=()=>move(1);
$('browse').onclick=()=>{updateResults();dialog.showModal();$('query').focus();};
$('query').oninput=updateResults;
$('play').onclick=()=>{playing=!playing;playLabel();};
$('reset').onclick=$('clip').onchange=()=>{clock=0;};
$('flip').onclick=()=>{direction*=-1;};
window.addEventListener('hashchange',()=>select(entryFromHash(entries,location.hash),false));
window.addEventListener('keydown',ev=>{if(dialog.open||/INPUT|SELECT|BUTTON|TEXTAREA/.test(ev.target?.tagName))return;if(ev.key==='ArrowRight'||ev.key==='ArrowLeft'){ev.preventDefault();move(ev.key==='ArrowRight'?1:-1);}});
$('stage').onpointerdown=ev=>{if(ev.pointerType==='touch')swipe=[ev.clientX,ev.clientY];};
$('stage').onpointerup=ev=>{if(!swipe)return;const dx=ev.clientX-swipe[0],dy=ev.clientY-swipe[1];swipe=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.35)move(dx<0?1:-1);};
$('stage').onpointercancel=()=>{swipe=null;};
function render(now){
 const dt=Math.min(now-last,80);last=now;
 if(selected?.kind==='rig'){
  if(playing)clock+=dt*.06*Number($('speed').value);
  const {width:w,height:h}=canvas;if(w&&h){
   const key=selected.rig||'drone', config=nativeMoves[key][Number($('clip').value)]??nativeMoves[key][0];
   const [,duration,mv]=config,t=clipFrame(clock,duration,1);
   const def=defs[key],e={...def,face:direction,vx:mv?0:def.vx,down:mv==='down'&&t>55?1:0};
   if(mv&&mv!=='down')e.act=t<8?null:{mv,t:t-8};
   const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#33394a');bg.addColorStop(.65,'#232631');bg.addColorStop(1,'#181b22');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
   const x=w*.5,y=h*.77,scale=Math.min(h*.55/def.h,w*.35/def.h);
   ctx.fillStyle='#5d5761';ctx.fillRect(0,y+1,w,1.5);
   ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(x,y,def.w*scale*1.38,Math.max(3,h*.018),0,0,Math.PI*2);ctx.fill();
   ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
   const drawn=key==='gunner'||key==='brute'?window.ironLitanyHeavyEnemies?.draw(key,ctx,e,0,0,t):
     (key==='skitter'?window.ironLitanySkitter:selected.id==='copper-drone'?window.ironLitanyDroneArt:window.ironLitanyYellowDrone)?.draw(ctx,e,0,0,e.h,t);
   if(drawn&&key==='gunner'&&e.act?.t>=mv?.s&&e.act.t<mv.s+25){
     const bx=direction*(e.w+6+(e.act.t-mv.s)*4),by=-e.h*.55;
     ctx.fillStyle='#ffe2a3';ctx.fillRect(bx-direction*6,by-1,6*direction,2);ctx.beginPath();ctx.arc(bx,by,2.8,0,Math.PI*2);ctx.fill();
   }
   ctx.restore();
   if(!drawn)notice.textContent='Loading sprite parts…';else if(notice.textContent)notice.textContent='';
  }
 }
 requestAnimationFrame(render);
}
playLabel();
requestAnimationFrame(render);
fetch('./catalog.json').then(r=>{if(!r.ok)throw Error('Missing catalog');return r.json();}).then(data=>{
 entries=data.entries;groups=distinctGroups(entries);$('rail').replaceChildren(...groups.map(labelButton));
 select(entryFromHash(entries,location.hash),false);
}).catch(()=>{notice.textContent='The sprite catalog could not be loaded. Try refreshing.';});
