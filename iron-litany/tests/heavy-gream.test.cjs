const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {test} = require('node:test');
const vm = require('node:vm');

const html = readFileSync(join(__dirname, '../index.html'), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
const inspect = `
Object.assign(window.__IL, {
  openLab, playerUpdate, startStage, landP, startDodge,
  menuUpdate, scrollMenu, menuItemVisible, clearTap:()=>{tap=null},
  frames: typeof frameChoices === 'undefined' ? [] : frameChoices,
  pose: typeof heavyGreamPose === 'undefined' ? null : heavyGreamPose,
});
}`;
const motions = Object.fromEntries(Object.entries({
  idle:[64],walk:[60],raise:[8],guard:[1],lower:[7],
  light1:[12,2],light2:[17,2],heavy:[30,8],rise:[18,6],neutralHeavy:[46,12],sideHeavy:[27,7],
  airLight:[15,8],airHeavy:[8],airSlam:[22,0],shoulderRam:[16,4],
  dash:[15],backDash:[15],boostForward:[4],boostUp:[4],boostHover:[4],boostBack:[4],
  mightyReach:[24,12],mightyHold:[1],mightyPunch:[15,4],mightySlam:[66,48],shiningArm:[31,3],gigaCrush:[51,17],
}).map(([key,[duration,impact]]) => [key,{duration,activeTicks:impact===undefined?[]:[impact]}]));

function boot() {
  const ctx = new Proxy({}, {get:() => () => {}});
  const listeners = new Map();
  const el = {style:{},addEventListener(name,fn){listeners.set(name,fn)},getContext:() => ctx,
    getBoundingClientRect:()=>({left:0,top:0,width:640,height:360}),setPointerCapture(){}};
  const math = Object.create(Math);
  math.random = () => .5;
  const env = {document:{getElementById:() => el,querySelectorAll:() => [],documentElement:el},
    localStorage:{getItem:() => null,setItem(){}},window:{},navigator:{},innerWidth:640,innerHeight:360,
    devicePixelRatio:1,performance:{now:() => 0},setTimeout(){},addEventListener(){},requestAnimationFrame(){},
    Image:class {},console,Math:math};
  vm.runInNewContext(script.replace(/}\s*$/, inspect),env);
  return Object.assign(env.window.__IL,{dispatch:(name,values)=>listeners.get(name)({preventDefault(){},pointerType:'touch',pointerId:1,...values})});
}

function ready(room = 'fight', id = 'heavy-gream') {
  const il = boot();
  assert.ok(il.frames.includes(id), 'Heavy Gream is a selectable heavy frame');
  il.startRun(id);
  il.startStage({t:room,c:0,i:0});
  const {S,players:[p]}=il.get();
  Object.assign(p,{x:220,y:270,z:0,inv:0,mana:100});
  return {il,S,p,pose:(fraction=0)=>il.pose(p,motions,60,fraction),
    advance:n=>{for(let i=0;i<n;i++)il.playerUpdate(p)},enemy:(dx,dy=0)=>{
      const e=il.mkEnemy('drone',p.x+dx,p.y+dy,false);
      Object.assign(e,{entering:0,stun:120,hp:500,maxhp:500});
      S.enemies.push(e);return e;
    }, input:(name)=>{il.INP[0].buf[name]=0;il.playerUpdate(p)}};
}

test('Heavy Gream uses the heavy frame move and technique tables in the run and Test Lab',()=>{
  const {il,p}=ready();
  assert.equal(p.cid,'bulwark');
  assert.equal(p.frame,'heavy-gream');
  assert.equal(p.c.L,il.CHARS.bulwark.L);
  assert.equal(p.c.L.length,3);
  assert.equal(p.c.LT.length,4);
  assert.equal(p.c.heavy,il.CHARS.bulwark.heavy);
  il.openHub();
  il.get().menu.items.find(item=>item.id==='bulwark').f();
  assert.ok(il.get().menu.items.some(item=>item.id==='heavy-gream'));
  il.meta().lab.cid='heavy-gream';
  il.openLab();
  assert.match(il.get().menu.items[0].s,/Heavy Gream/);
  il.startLab();
  assert.equal(il.get().players[0].frame,'heavy-gream');
});

test('contact time follows live moves including the extended heavy wind-up and the Piston chain',()=>{
  const {il,p,pose}=ready();
  const cases=[...p.c.LT.map((move,i)=>[move,['light1','light2','heavy','rise'][i],[2,2,8,6][i]]),
    [p.c.heavy,'neutralHeavy',12],[p.c.fheavy,'sideHeavy',7],[p.c.airL,'airLight',8]];
  for(const [move,clip,tick] of cases){
    il.startMove(p,move);
    p.act.t=p.act.mv.s;
    assert.equal(pose().clip,clip);
    assert.equal(pose().tick,tick);
    assert.ok(pose(.5).tick>tick);
  }
  il.meta().set.heavy=1;il.startMove(p,p.c.heavy);
  assert.equal(p.act.mv.raw,1);
  assert.ok(p.act.mv.s>p.c.heavy.s);
  p.act.t=p.act.mv.s-1;
  assert.ok(pose().tick<12);
  p.act.t=p.act.mv.s;
  assert.equal(pose().tick,12);
});

test('the knee slam contact pose comes from the game landing event',()=>{
  const {il,p,pose}=ready();
  il.startMove(p,p.c.airH);
  p.z=30;p.act.t=p.act.mv.s;
  assert.equal(pose().clip,'airHeavy');
  p.z=0;il.landP(p,-9);
  assert.equal(p.act.mv,il.LANDQ);
  assert.equal(pose().clip,'airSlam');
  assert.equal(pose().tick,0);
});

test('Shining Hand spends a bar, holds, burns, and releases on the PR timing',()=>{
  const {p,enemy,advance,input,pose}=ready();
  const target=enemy(45),other=enemy(-40);
  input('special');
  assert.equal(p.mana,0);
  assert.equal(p.act.phase,'reach');
  advance(11);assert.equal(target.grabbedBy,undefined);
  advance(1);assert.equal(target.grabbedBy,p);
  assert.equal(p.act.t,0);
  assert.equal(pose().held,true);
  advance(9);assert.equal(target.hp,500);
  advance(1);assert.equal(target.hp,496);
  advance(14);assert.equal(target.hp,488);
  assert.equal(other.hp,500);
  advance(7);assert.equal(target.grabbedBy,null);
  assert.ok(target.vx>0 && target.vz>0);
  assert.equal(pose().tick,21);
  advance(18);assert.equal(p.act,null);
});

test('Shining Hand checks lane, preserves the boss branch, and frees an interrupted target',()=>{
  const missed=ready(),other=missed.enemy(27,45);
  missed.input('special');missed.advance(18);
  assert.equal(missed.p.act.phase,'miss');
  missed.advance(18);
  assert.equal(missed.p.act,null);assert.equal(other.hp,500);
  const grabbed=ready(),target=grabbed.enemy(43),attacker=grabbed.enemy(-46);
  grabbed.input('special');grabbed.advance(12);
  assert.equal(target.grabbedBy,grabbed.p);
  grabbed.il.hitEnt(attacker,grabbed.p,{dmg:18,kx:2,st:24,tag:'heavy',hs:5});
  assert.equal(target.grabbedBy,null);assert.equal(grabbed.p.act.k,'hurt');
  const bossRoom=ready('boss'),boss=bossRoom.S.boss;
  Object.assign(boss,{x:bossRoom.p.x+45,y:bossRoom.p.y});
  const hp=boss.hp;
  bossRoom.input('special');bossRoom.advance(12);
  assert.ok(boss.hp<hp);
  assert.equal(boss.grabbedBy,undefined);assert.equal(boss.z,0);
});

test('Breakwater keeps its Quake and frame selection data',()=>{
  const {p,input}=ready('fight','bulwark');
  assert.equal(p.cid,'bulwark');
  input('special');
  assert.equal(p.act.mv.fx,'quake');
});

test('dodge, Ram and Super stay on their existing inputs and select their authored clips',()=>{
  const {il,p,pose,input}=ready();
  il.startDodge(p,{x:1,y:0});
  assert.equal(pose().clip,'dash');
  il.startDodge(p,{x:-1,y:0});
  assert.equal(pose().clip,'backDash');
  p.z=24;
  for(const [x,y,clip] of [[1,0,'boostForward'],[-1,0,'boostBack'],[0,0,'boostHover'],[0,-1,'boostUp']]){
    p.airDodge=0;
    il.startDodge(p,{x,y});
    assert.equal(pose().clip,clip);
  }
  p.z=0;p.tech.add('ram');
  il.startDodge(p,{x:1,y:0});
  assert.equal(pose().clip,'shoulderRam');
  p.act=null;input('desp');
  assert.equal(pose().clip,'gigaCrush');
});

test('Mighty Hand visualizes the existing grab punch and throw without inserting gameplay ticks',()=>{
  const {il,p,pose,enemy,input}=ready();
  const e=enemy(30);
  e.grabbedBy=p;
  p.act={k:'grab',e,t:4,n:0,cd:0};
  assert.equal(pose().clip,'mightyHold');
  input('light');
  assert.equal(pose().clip,'mightyPunch');
  assert.equal(pose().tick,4);
  assert.equal(e.grabbedBy,p);
  p.act.cd=0;
  input('heavy');
  assert.equal(pose().clip,'mightySlam');
  assert.equal(pose().tick,53);
  assert.equal(e.grabbedBy,null);
  assert.ok(e.vz>0);
});

test('Simple Special-first Super input refunds Shining Hand startup and uses one mana bar',()=>{
  const {il,p,pose,advance,input}=ready();
  il.meta().set.ctrl=1;
  const I=il.INP[0], hp=p.hp;
  I.h.special=true;I.p.special=true;I.lp.special=0;
  input('special');
  assert.equal(p.act.k,'shining');
  assert.equal(p.mana,0);
  I.p.special=false;
  advance(3);
  I.h.heavy=true;I.p.heavy=true;I.lp.heavy=3;
  advance(1);
  assert.equal(pose().clip,'gigaCrush');
  assert.equal(p.mana,0);
  assert.equal(p.hp,hp);
});

test('a confirmed Shining Hand grab breaks an active parry or brace before release',()=>{
  for(const type of ['mirror','drone']){
    const {il,S,p,input,advance}=ready();
    const foe=il.mkEnemy(type,p.x+42,p.y,false);
    Object.assign(foe,{entering:0,hp:500,maxhp:500,stun:0,stance:type==='mirror'?{t:8}:null,brace:type==='drone'?36:0});
    S.enemies.push(foe);
    input('special');advance(12);
    assert.equal(foe.grabbedBy,p);
    assert.equal(foe.stance,null);
    assert.equal(foe.brace,0);
    advance(31);
    assert.equal(p.act.phase,'release');
    assert.equal(foe.grabbedBy,null);
    assert.ok(foe.vz>0);
  }
});

test('the rendered pose holds between simulation steps during a grounded charge',()=>{
  const {il,p,pose,advance}=ready();
  il.meta().set.ctrl=1;
  il.startMove(p,p.c.heavy);
  p.act.t=p.act.mv.s-2;
  il.INP[0].h.heavy=true;
  advance(1);
  assert.equal(p.act.ch,1);
  assert.equal(pose(.75).tick,pose().tick);
});

test('long settings lists scroll to Back with directional navigation and preserve their viewport when cycling',()=>{
  const il=boot();
  il.openSettings();
  const m=il.get().menu;
  assert.equal(m.items.length,11);
  assert.equal(m.visibleRows,6);
  const I=il.INP[0];
  for(let i=0;i<10;i++){
    I.y=1;il.menuUpdate();I.y=0;il.menuUpdate();
  }
  assert.equal(m.items[m.idx].t,'Back');
  assert.equal(m.scroll,m.maxScroll);
  for(let i=m.scroll;i<m.items.length;i++){
    assert.ok(il.menuItemVisible(m,i));
    assert.ok(m.items[i].r[1]+m.items[i].r[3]<=280);
  }
  assert.equal(il.menuItemVisible(m,0),false);
  il.openSettings(8);
  const current=il.get().menu;
  current.items[8].cyc(1);
  assert.equal(il.get().menu.idx,8);
  assert.equal(il.get().menu.scroll,current.scroll);
});

test('settings swipe and wheel scroll without activating rows; visible Back can be tapped',()=>{
  const il=boot();
  let wentBack=false;
  il.openSettings(0,()=>{wentBack=true});
  const m=il.get().menu;
  const initial={...il.meta().set};
  il.dispatch('pointerdown',{clientX:300,clientY:245});
  il.dispatch('pointermove',{clientX:300,clientY:95});
  il.dispatch('pointerup',{clientX:300,clientY:95});
  il.menuUpdate();
  assert.equal(m.scroll,m.maxScroll);
  assert.deepEqual({...il.meta().set},initial);
  il.dispatch('wheel',{deltaY:-100});
  assert.equal(m.scroll,m.maxScroll-1);
  il.dispatch('wheel',{deltaY:100});
  const [x,y,w,h]=m.items.at(-1).r;
  for(let i=0;i<2;i++){
    il.dispatch('pointerdown',{clientX:x+w/2,clientY:y+h/2});
    il.dispatch('pointerup',{clientX:x+w/2,clientY:y+h/2});
    il.menuUpdate();il.clearTap();
  }
  assert.ok(wentBack);
});

test('pooled card textures are replaced on canvas growth and reused at stable dimensions',()=>{
  const stage=readFileSync(join(__dirname,'../heavy-gream/stage.js'),'utf8');
  const functions=stage.slice(stage.indexOf('function createSpriteTexture('),stage.indexOf('function disposeSprite('));
  const created=[];
  class CanvasTexture {
    constructor(canvas){this.canvas=canvas;this.disposed=false;created.push(this)}
    dispose(){this.disposed=true}
  }
  const {createSpriteTexture,paintSprite}=vm.runInNewContext(functions+'\n;({createSpriteTexture,paintSprite})',{THREE:{CanvasTexture}});
  const canvas={width:1,height:1},context=new Proxy({}, {get:()=>()=>{}});
  const texture=createSpriteTexture(canvas);
  const sprite={canvas,context,texture,mesh:{material:{map:texture}}};
  const paint=(width,height)=>paintSprite(sprite,()=>{},{left:0,top:0,width,height},1);
  paint(12,12);
  const pickup=sprite.texture;
  assert.ok(texture.disposed);
  paint(80,100);
  assert.ok(pickup.disposed);
  assert.notEqual(sprite.texture,pickup);
  assert.equal(sprite.mesh.material.map,sprite.texture);
  assert.equal(sprite.texture.needsUpdate,true);
  const enemy=sprite.texture,count=created.length;
  paint(12,12);
  assert.equal(sprite.texture,enemy);
  assert.equal(created.length,count);
  assert.equal(enemy.disposed,false);
});
