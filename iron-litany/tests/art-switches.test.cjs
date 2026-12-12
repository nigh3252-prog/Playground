const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');

const html=readFileSync(join(__dirname,'../index.html'),'utf8');

test('mech art and enemy art are separate settings, both on by default',()=>{
  assert.match(html,/art:\{n:'Mech art',o:\['Animated','Shapes'\]/);
  assert.match(html,/foeArt:\{n:'Enemy art',o:\['Animated','Shapes'\]/);
  assert.match(html,/const SETDEF=\{ctrl:0,art:0,foeArt:0,/);
});

test('enemy paper dolls follow Enemy art and Heavy Gream follows Mech art',()=>{
  for(const foe of ['drone','skitter'])assert.match(html,new RegExp(`d===FOES\\.${foe}&&meta\\.set\\.foeArt===0&&`));
  assert.match(html,/const paperHeavy=meta\.set\.foeArt===0&&/);
  assert.match(html,/const heavyGreamIsRendered=p=>p\.frame===GREAM&&meta\.set\.art===0&&/);
  assert.doesNotMatch(html,/FOES\.(drone|skitter|gunner|brute)[^;]{0,40}meta\.set\.art===/);
});

test('a save from the single art switch keeps its enemy art choice',()=>{
  const start=html.indexOf('// Saves from before the split');
  const end=html.indexOf('\n',html.indexOf('meta.set=Object.assign({},SETDEF',start));
  const snippet=html.slice(start,end);
  const run=set=>vm.runInNewContext(snippet+';meta.set',{meta:{set},SETDEF:{ctrl:0,art:0,foeArt:0}});
  assert.deepEqual({...run({art:1})},{ctrl:0,art:1,foeArt:1});
  assert.deepEqual({...run({art:0,foeArt:1})},{ctrl:0,art:0,foeArt:1});
  assert.deepEqual({...run(undefined)},{ctrl:0,art:0,foeArt:0});
});
