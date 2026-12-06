const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = readFileSync(resolve(__dirname,'../index.html'), 'utf8');
const code = [...source.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1].replace(
  /}\s*$/, 'Object.assign(window.__IL,{startStage,stageUpdate,playerUpdate});\n}'
);

function game(frame = 'square-bulwark', kind = 'fight', importedArt = false) {
  const ctx = new Proxy({}, {get: () => () => {}});
  const el = {style:{}, addEventListener(){}, getContext:()=>ctx};
  const env = {document:{getElementById:()=>el,querySelectorAll:()=>[],documentElement:el},
    localStorage:{getItem:()=>null,setItem(){}},window:{},innerWidth:640,innerHeight:360,devicePixelRatio:1,
    performance:{now:()=>0},setTimeout(){},addEventListener(){},requestAnimationFrame(){},Image:class {},console};
  vm.runInNewContext(code,env);
  if(importedArt)env.window.SquareBulwarkArt={ready:true};
  const il = env.window.__IL;
  il.startRun(frame);
  il.startStage({t:kind,c:0,i:0});
  const {S,players} = il.get();
  const [p] = players;
  Object.assign(p,{mana:100, inv:0, x:220, y:270, face:1});
  const addEnemy = (dx,dy=0) => {
    const e=il.mkEnemy('drone',p.x+dx,p.y+dy,false);
    Object.assign(e,{entering:0,stun:120,hp:500,maxhp:500});
    S.enemies.push(e);
    return e;
  };
  const step = count => { for(let i=0;i<count;i++) il.playerUpdate(p); };
  const special = () => { il.INP[0].buf.special=0; il.playerUpdate(p); };
  return {il,S,p,step,addEnemy,special};
}

test('Shining Hand catches one forward foe, burns while holding, then releases it airborne',()=>{
  const {p,step,addEnemy,special}=game();
  const e=addEnemy(40), bystander=addEnemy(-40);
  special();
  assert.equal(p.mana,0);
  assert.equal(e.grabbedBy,undefined);
  step(12);
  assert.equal(e.grabbedBy,p);
  const heldHp=e.hp;
  step(24);
  assert.ok(e.hp<heldHp);
  assert.equal(e.grabbedBy,p);
  assert.equal(bystander.hp,500);
  step(7);
  assert.equal(e.grabbedBy,null);
  assert.ok(e.vx>0&&e.vz>0&&e.kd);
  step(20);
  assert.equal(p.act,null);
});

test('a whiff does not catch a foe on the wrong lane or leave the player stuck',()=>{
  const {p,step,addEnemy,special}=game();
  const e=addEnemy(24,40);
  special(); step(45);
  assert.equal(p.mana,0);
  assert.equal(e.hp,500);
  assert.equal(e.grabbedBy,undefined);
  assert.equal(p.act,null);
});

test('hurt interrupts Shining Hand and immediately frees its captured foe',()=>{
  const {il,p,step,addEnemy,special}=game();
  const e=addEnemy(40), attacker=addEnemy(-36);
  special(); step(13);
  assert.equal(e.grabbedBy,p);
  il.hitEnt(attacker,p,{dmg:18,kx:2,st:30,tag:'heavy',hs:4});
  assert.equal(e.grabbedBy,null);
  assert.equal(p.act.k,'hurt');
});

test('a boss takes the close-range hit without being held or launched',()=>{
  const {S,p,step,special}=game('square-bulwark','boss');
  const boss=S.boss;
  boss.x=p.x+43;boss.y=p.y;
  const hp=boss.hp;
  special(); step(13);
  assert.ok(boss.hp<hp);
  assert.equal(boss.grabbedBy,undefined);
  assert.equal(boss.z,0);
});

test('Classic Square and Breakwater retain Quake',()=>{
  for(const frame of ['classic-square','bulwark']){
    const {p,special}=game(frame);
    special();
    assert.equal(p.act.k,'atk');
    assert.equal(p.act.mv.fx,'quake');
  }
});

test('the imported downward Heavy plays without the old upward swing effect',()=>{
  for(const imported of [false,true]){
    const {il,S,p,step,addEnemy}=game('square-bulwark','fight',imported);
    const e=addEnemy(40);
    il.INP[0].buf.heavy=0;
    step(16);
    assert.ok(e.hp<500);
    assert.equal(S.fx.some(f=>f.k==='rise'),!imported);
  }
});
