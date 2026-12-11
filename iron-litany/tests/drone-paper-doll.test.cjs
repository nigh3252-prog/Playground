const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

const rigJs=readFileSync(join(__dirname,'../drone-paper-doll/drone-paper-doll.js'),'utf8');
function boot(){
  const ctx={globalAlpha:.9,depth:0,draws:0,save(){this.depth++},restore(){this.depth--},
    translate(){},scale(){},rotate(){},drawImage(){this.draws++}};
  let img;
  const window={};
  vm.runInNewContext(rigJs,{window,URL,Image:class{constructor(){img=this}},
    document:{currentScript:{src:'https://example.org/iron-litany/drone-paper-doll/drone-paper-doll.js'},
      createElement:()=>({width:300,height:150})}});
  return {ctx,img,...window.ironLitanyDroneArt};
}

test('Drone rigs a whole sprite only once the atlas has loaded and preserves canvas state',()=>{
  const {ctx,img,draw}=boot();
  assert.equal(img.src,'https://example.org/iron-litany/drone-paper-doll/drone-parts.webp');
  const e={face:-1,vx:1.25};
  assert.equal(draw(ctx,e,120,240,30,20),false);
  assert.equal(ctx.draws,0);
  Object.assign(img,{complete:true,naturalWidth:628,width:628});
  assert.equal(draw(ctx,e,120,240,30,20),true);
  assert.equal(ctx.draws,14);
  assert.equal(ctx.depth,0);
  assert.equal(ctx.globalAlpha,.9);
});

test('The strike follows the live move contact and recovery ticks',()=>{
  const {rig}=boot();
  for(const mv of [{s:22,a:4,r:26},{s:17,a:3,r:21}]){
    const at=t=>rig({act:{t,mv}},t);
    assert.equal(at(mv.s-5).punch,0);
    assert.equal(at(mv.s-5).wind,1);
    assert.equal(at(mv.s).punch,1);
    assert.equal(at(mv.s+mv.a+mv.r).punch,0);
  }
  assert.equal(rig({vx:1.25},20).stride,1);
  assert.equal(rig({vx:1.25,stun:8},20).stride,0);
  assert.equal(rig({stun:8},20).recoil,1);
});

test('The experimental art only replaces the normal Drone and preserves legacy fallback',()=>{
  const html=readFileSync(join(__dirname,'../index.html'),'utf8');
  assert.match(html,/d===FOES\.drone&&meta\.set\.art===0&&window\.ironLitanyDroneArt\?\.draw/);
  assert.match(html,/if\(!paperDrone\)drawBody/);
});
