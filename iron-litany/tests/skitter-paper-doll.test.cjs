const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const root=join(__dirname,'..');
function boot(){
  let image;
  const window={}, ctx={depth:0, stamps:0, transforms:[],
    save(){this.depth++},restore(){this.depth--},translate(){},rotate(){},scale(x,y){this.transforms.push([x,y])},
    drawImage(){this.stamps++}};
  vm.runInNewContext(readFileSync(join(root,'drone-paper-doll/skitter.js'),'utf8'),{window,URL,
    Image:class {constructor(){image=this}},
    document:{currentScript:{src:'https://example.com/iron-litany/drone-paper-doll/skitter.js'}}});
  return {rig:window.ironLitanySkitter,ctx,image};
}
test('Skitter keeps the old silhouette until its art loads and mirrors its paper doll when facing changes',()=>{
  const {rig,ctx,image}=boot();
  assert.ok(image.src.endsWith('/skitter-parts.webp'));
  assert.equal(rig.draw(ctx,{face:1},0,0,20,2),false);
  Object.assign(image,{complete:true,naturalWidth:384});
  assert.equal(rig.draw(ctx,{face:1},0,0,20,2),true);
  const facingRight=ctx.transforms[0][0];
  assert.equal(ctx.stamps,9);
  assert.equal(ctx.depth,0);
  ctx.transforms.length=0;
  assert.equal(rig.draw(ctx,{face:-1},0,0,20,2),true);
  assert.equal(ctx.transforms[0][0],-facingRight);
  assert.equal(ctx.depth,0);
});
test('Skitter crouches before contact, drives forward at contact, and returns to idle after recovery',()=>{
  const {rig}=boot(), mv={s:16,a:12,r:24};
  const at=t=>rig.pose({act:{mv,t}},0);
  assert.equal(at(0).wind,0);
  assert.equal(at(10).wind,1);
  assert.equal(at(10).drive,0);
  assert.equal(at(16).drive,1);
  assert.equal(at(51).drive,0);
  const walk=rig.pose({vx:2.3},3);
  assert.equal(walk.legs[0].stride,walk.legs[3].stride);
  assert.equal(walk.legs[1].stride,walk.legs[2].stride);
  assert.notEqual(walk.legs[0].stride,walk.legs[1].stride);
  assert.equal(rig.pose({vx:2.3,stun:8},3).gait,0);
});
test('Only animated Skitter routes to the wedge and both legacy fallbacks are retained',()=>{
  const html=readFileSync(join(root,'index.html'),'utf8');
  assert.match(html,/<script src="\.\/drone-paper-doll\/skitter\.js"><\/script>/);
  assert.match(html,/d===FOES\.skitter&&meta\.set\.foeArt===0&&window\.ironLitanySkitter\?\.draw/);
  assert.match(html,/if\(!paperDrone&&!paperSkitter&&!paperHeavy\)drawBody/);
  assert.match(html,/if\(!paperDrone&&!paperSkitter&&!paperHeavy\)eyeOf/);
});
