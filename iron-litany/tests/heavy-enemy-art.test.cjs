const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const root=join(__dirname,'..');
const html=readFileSync(join(root,'index.html'),'utf8');
function boot(){
 const window={},atlases=[];
 const ctx={stamps:0,depth:0,globalAlpha:1,save(){this.depth++},restore(){this.depth--},translate(){},rotate(){},scale(){},drawImage(){this.stamps++}};
 vm.runInNewContext(readFileSync(join(root,'drone-paper-doll/heavy-enemy-art.js'),'utf8'),{window,URL,
 Image:class {constructor(){atlases.push(this)}},document:{currentScript:{src:'https://example.org/drone-paper-doll/heavy-enemy-art.js'}}});
 return {rig:window.ironLitanyHeavyEnemies,ctx,atlases};
}
test('The Gunner and Brute are the only two enemies using the new paper dolls',()=>{
 assert.match(html,/<script src="\.\/drone-paper-doll\/heavy-enemy-art\.js"><\/script>/);
 assert.match(html,/meta\.set\.art===0&&\(d===FOES\.gunner\|\|d===FOES\.brute\)&&window\.ironLitanyHeavyEnemies\?\.draw\(e\.type/);
 assert.match(html,/if\(!paperDrone&&!paperSkitter&&!paperHeavy\)drawBody/);
 assert.match(html,/if\(!paperDrone&&!paperSkitter&&!paperHeavy\)eyeOf/);
});
test('A loaded atlas draws only its own enemy and preserves the canvas state',()=>{
 const {rig,ctx,atlases}=boot();
 const e={face:1,w:13,h:32,vx:1};
 assert.equal(rig.draw('gunner',ctx,e,0,0,8),false);
 assert.equal(ctx.stamps,0);
 Object.assign(atlases[0],{complete:true,naturalWidth:256});
 assert.equal(rig.draw('brute',ctx,e,0,0,8),false);
 assert.equal(rig.draw('gunner',ctx,e,0,0,8),true);
 assert.equal(ctx.stamps,10);
 assert.equal(ctx.depth,0);
 assert.equal(ctx.globalAlpha,1);
 assert.equal(rig.draw('skitter',ctx,e,0,0,8),false);
});
test('The Gunner barrel matches existing projectile spawn at the tuned contact tick',()=>{
 const {rig}=boot(),e={h:32,w:13},mv={s:30,a:2,r:30,proj:{}};
 const at=t=>rig.pose('gunner',{...e,act:{mv,t}},t);
 assert.equal(at(20).recoil,0);
 assert.equal(at(30).hit,1);
 assert.equal(at(30).muzzle.x*(e.h/100),e.w+6);
 assert.ok(Math.abs(at(30).muzzle.y*(e.h/100)+e.h*.55)<1e-6);
 assert.ok(at(33).recoil>0);
 assert.equal(at(60).recoil,0);
});
test('Brute winds up and hits on the current move clock and distinguishes slam from sweep',()=>{
 const {rig}=boot(),slam={s:34,a:5,r:34,fx:'slam'},sweep={s:26,a:5,r:28};
 const at=(mv,t)=>rig.pose('brute',{h:48,w:22,act:{mv,t}},t);
 assert.ok(at(slam,29).wind>.8);
 assert.equal(at(slam,29).hit,0);
 assert.equal(at(slam,34).hit,1);
 assert.equal(at(slam,34).arms[0].tip[1],0);
 assert.equal(at(slam,34).arms[1].tip[1],-5);
 assert.ok(at(sweep,26).arms[0].tip[1]<-15);
 assert.equal(at(slam,72).hit,0);
 const left=rig.pose('gunner',{h:32,w:13,vx:1},2).legs;
 const right=rig.pose('gunner',{h:32,w:13,vx:1},18).legs;
 assert.notEqual(left[0].step,right[0].step);
 assert.equal(left[0].step,left[3].step);
 assert.equal(rig.pose('brute',{h:48,w:22,vx:.85,stun:8},10).gait,0);
});
