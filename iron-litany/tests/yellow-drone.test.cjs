const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync,existsSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const dir=join(__dirname,'../drone-paper-doll');
const js=readFileSync(join(dir,'yellow-drone.js'),'utf8');
function boot(){
  let image;
  const window={},ctx={depth:0,draws:0,save(){this.depth++},restore(){this.depth--},
    translate(){},scale(){},rotate(){},drawImage(){this.draws++}};
  vm.runInNewContext(js,{window,URL,Image:class{constructor(){image=this}},document:{
    currentScript:{src:'https://example.org/iron-litany/drone-paper-doll/yellow-drone.js'},
    createElement:()=>({width:300,height:150}),
  }});
  return {image,ctx,...window.ironLitanyYellowDrone};
}
test('The four-legged Drone keeps silhouette fallback until its atlas loads',()=>{
  const {image,ctx,draw}=boot(),e={face:-1,vx:1.15};
  assert.equal(image.src,'https://example.org/iron-litany/drone-paper-doll/yellow-drone-parts.webp');
  assert.equal(draw(ctx,e,0,0,30,3),false);
  assert.equal(ctx.draws,0);
  Object.assign(image,{complete:true,naturalWidth:628,width:628});
  assert.equal(draw(ctx,e,0,0,30,3),true);
  assert.equal(ctx.draws,10);
  assert.equal(ctx.depth,0);
});
test('The yellow Drone alternates diagonal pairs and attacks on the original timing',()=>{
  const {stance}=boot(),G=stance({vx:1.15},3);
  assert.equal(G.gait,1);
  assert.equal(G.legs.length,4);
  assert.equal(G.legs[0].reach,G.legs[3].reach);
  assert.equal(G.legs[1].reach,G.legs[2].reach);
  assert.notEqual(G.legs[0].reach,G.legs[1].reach);
  const mv={s:22,a:4,r:26};
  const at=t=>stance({act:{t,mv}},t);
  assert.equal(at(16).wind,1);
  assert.equal(at(16).strike,0);
  assert.equal(at(22).strike,1);
  assert.equal(at(52).strike,0);
  assert.equal(stance({vx:1.3,stun:9},3).gait,0);
  assert.equal(stance({vx:1.3,stun:9},3).recoil,1);
});
test('Only the ordinary Drone uses yellow art and the original copper parts remain available',()=>{
  const html=readFileSync(join(__dirname,'../index.html'),'utf8');
  assert.match(html,/d===FOES\.drone&&meta\.set\.foeArt===0&&window\.ironLitanyYellowDrone\?\.draw/);
  assert.match(html,/if\(!paperDrone&&!paperSkitter&&!paperHeavy\)drawBody/);
  assert.ok(existsSync(join(dir,'drone-paper-doll.js')));
  assert.ok(existsSync(join(dir,'drone-parts.webp')));
  assert.doesNotMatch(html,/<script src="\.\/drone-paper-doll\/drone-paper-doll\.js"/);
});
