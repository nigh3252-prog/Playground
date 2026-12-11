const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

function boot(saved, kind='boss', frame='bulwark') {
  const store = new Map(saved ? [['ironLitany.v1', JSON.stringify(saved)]] : []);
  const elements = new Map();
  const drawCalls = [];
  const transforms = [];
  const operations = [];
  let transform = [1, 1, 0, 0];
  let gamepad;
  const ctx = new Proxy({
    createLinearGradient: () => ({addColorStop() {}}),
    measureText: (value) => ({width: String(value).length * 6}),
    save() { transforms.push([...transform]); },
    restore() { transform = transforms.pop(); },
    getTransform() { return [...transform]; },
    setTransform(x, _xy, _yx, y, tx, ty) { transform = Array.isArray(x) ? [...x] : [x, y, tx, ty]; },
    translate(x, y) { transform[2] += transform[0] * x; transform[3] += transform[1] * y; },
    scale(x, y) { transform[0] *= x; transform[1] *= y; },
    fillRect(x, y, w, h) { operations.push({x, y, w, h, scale: transform[0]}); },
    fillText(text, x, y) { drawCalls.push({text, x, y, transform: [...transform]}); },
  }, {get: (object, key) => key in object ? object[key] : () => {}});
  function element(id) {
    if (elements.has(id)) return elements.get(id);
    const events = new Map();
    const classes = new Set();
    const node = {
      id, style: {}, value: '', hidden: true, textContent: '',
      classList: { toggle(k, force) { if (force ?? !classes.has(k)) classes.add(k); else classes.delete(k); }, add(k) { classes.add(k); }, remove(k) { classes.delete(k); }, contains: (k) => classes.has(k) },
      setAttribute() {}, addEventListener(name, handler) { events.set(name, handler); },
      dispatch(name, data = {}) { events.get(name)?.({target: node, stopPropagation() {}, ...data}); },
      getBoundingClientRect: () => ({left: 0, top: 0, width: 640, height: 360}),
      getContext: () => ctx, querySelectorAll: () => [],
      querySelector: (selector) => element(selector), focus() {},
    };
    elements.set(id, node);
    return node;
  }
  const math = Object.create(Math);
  let seed = 528;
  math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const sandbox = {
    document: {getElementById: element, documentElement: {}, querySelectorAll: () => [], addEventListener() {}},
    localStorage: {getItem: (k) => store.get(k) ?? null, setItem: (k, value) => store.set(k, value)},
    window: {}, navigator: {getGamepads: () => gamepad ? [gamepad] : []},
    innerWidth: 640, innerHeight: 360, devicePixelRatio: 1, Image: class {},
    addEventListener() {}, requestAnimationFrame() {}, performance: {now: () => 0},
    console, setTimeout, Math: math,
  };
  const source = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .map((match) => match[1]).find((body) => body.includes('window.__IL='));
  assert.ok(source, 'the Iron Litany game script is present');
  const instrumented = source.replace('window.__IL=', 'window.fieldTest={drawStage,render,tick,startStage,stageUpdate,openPause,phys,' +
    'openFieldSize:typeof openFieldSize==="function"?openFieldSize:null,' +
    'fieldView:typeof fieldView==="function"?fieldView:null,openDoors,nearI,projectiles:projUpdate};window.__IL=');
  vm.runInNewContext(instrumented, sandbox);
  const game = sandbox.window.__IL;
  const field = sandbox.window.fieldTest;
  game.startRun(frame);
  field.startStage({t: kind});
  return {game, field, store, drawCalls, operations, element,
    connectGamepad() { gamepad = {index: 0, connected: true, axes: [0, 0], buttons: Array.from({length: 16}, () => ({pressed: false, value: 0}))}; return gamepad; }};
}

test('Field Size offers independent 20–500 percent room settings and snapshots them on entry', () => {
  const {game, field, element, store} = boot();
  assert.equal(game.get().S.lock.r,480);
  field.openPause('stage');
  const pause = game.get().menu;
  const fieldEntry = pause.items.find((item) => item.t === 'Field Size');
  assert.ok(fieldEntry, 'Field Size appears in the combat pause menu');
  fieldEntry.f();
  field.render();
  const slider = element('field-size-slider');
  assert.equal(slider.min, '20');
  assert.equal(slider.max, '500');
  assert.equal(slider.step, '1');
  const pick = (label) => game.get().menu.items.find((it) => it.t === label).f();
  pick('50%');
  assert.equal(slider.value, '50');
  slider.value = '313';
  slider.dispatch('input');
  assert.deepEqual(JSON.parse(store.get('ironLitany.v1')).fieldSize, {fight:50,boss:313});
  assert.equal(game.get().S.lock.r,480);
  pick('Reset');
  assert.equal(slider.value, '75');
  pick('Normal fights');
  pick('75%');
  field.startStage({t:'fight'});
  assert.equal(game.get().S.field.width,480);
});

test('the controller can adjust and return from Field Size', () => {
  const {game, field, connectGamepad, element} = boot();
  field.openPause('stage');
  const entry = game.get().menu.items.find((it) => it.t === 'Field Size');
  assert.ok(entry);
  entry.f();
  const pad = connectGamepad();
  const press = (button) => {
    pad.buttons[button].pressed = true;
    field.tick();
    pad.buttons[button].pressed = false;
    field.tick();
  };
  const slider = element('field-size-slider');
  press(15);
  assert.equal(slider.value, '76');
  press(1);
  assert.equal(game.get().menu.title, 'PAUSED');
});

test('bosses and players stay inside the resized walls and lane at all saved field sizes', () => {
  for (const [input, expected] of [[20,20], [50,50], [500,500], [1,20], [599,500], ['n/a',75]]) {
    const {game, field} = boot({fieldSize:{boss:input}});
    const {S,players:[p]}=game.get();
    assert.equal(S.lock.r,640*expected/100);
    assert.equal(S.field.laneBottom,214+126*expected/100);
    assert.ok(S.boss.x+S.boss.w<=S.lock.r);
    Object.assign(p,{x:S.lock.r+20,y:S.field.laneBottom+50});
    field.phys(p);
    assert.equal(p.x,S.lock.r-p.w);
    assert.equal(p.y,S.field.laneBottom);
  }
});

test('each locked room fits both walls and its whole floor with no camera tracking', () => {
  for(const size of [20,50,75,100,500]){
    const {game,field,operations,drawCalls}=boot({fieldSize:{boss:size}});
    const {S,players:[p]}=game.get();
    assert.ok(field.fieldView);
    const view=field.fieldView();
    assert.ok(view.left<=S.lock.l && view.right>=S.lock.r);
    assert.ok(view.top<=S.field.laneTop-S.boss.h && view.bottom>=S.field.laneBottom);
    Object.assign(p,{x:S.lock.r-p.w,y:S.field.laneBottom,z:85});
    assert.deepEqual(field.fieldView(),view);
    field.drawStage();
    assert.equal(drawCalls.find(c=>c.text==='ACT I').transform[0],1);
    assert.ok(operations.some(op=>op.scale===view.scale && op.w*op.scale>=640));
  }
});

test('compact fields leave room for Nitro Hare’s double jump over the rear lane', () => {
  for(const size of [20,50]){
    const {game,field}=boot({fieldSize:{boss:size}},'boss','rogue');
    const {S,players:[p]}=game.get();
    const view=field.fieldView();
    assert.ok(view.top<=S.field.laneTop-120-p.h);
    p.y=S.field.laneTop;p.z=120;
    assert.deepEqual(field.fieldView(),view);
  }
});

test('a gunner can fire at normal spacing within a 20 percent field', () => {
  for(const size of [20,100]){
    const {game,field}=boot({fieldSize:{fight:size}},'fight');
    const {S,players:[p]}=game.get();
    S.lock={l:0,r:S.field.width};S.queue.push({t:'drone'});S.spawnT=100;
    Object.assign(p,{x:64,y:S.field.laneTop+8});
    const gunner=game.mkEnemy('gunner',p.x+46,p.y,false);
    Object.assign(gunner,{entering:0,cd:0});
    S.enemies.push(gunner);
    field.stageUpdate();
    assert.equal(gunner.act?.k,size===20?'atk':undefined);
  }
});

test('normal waves lock and unlock the full resized field at default and extreme sizes', () => {
  for(const size of [20,50,500]){
    const {game,field}=boot(size===50?undefined:{fieldSize:{fight:size}},'fight');
    const {S,players:[p]}=game.get();
    const width=640*size/100;
    assert.equal(S.field?.width,width);
    game.INP[0].x=1;
    for(let i=0;i<1100&&!S.lock;i++)field.stageUpdate();
    assert.ok(S.lock);
    assert.equal(S.lock.r-S.lock.l,width);
    assert.ok(S.enemies.length>0&&S.enemies.every(e=>e.y>=S.field.laneTop&&e.y<=S.field.laneBottom));
    assert.ok(p.x>=S.lock.l+p.w&&p.x<=S.lock.r-p.w);
    game.INP[0].x=0;
    S.queue.length=0;
    for(const e of S.enemies)game.kill(e,p);
    field.stageUpdate();
    assert.equal(S.lock,null);
    assert.equal(S.wi,1);
  }
});

test('the hangar and Lab both expose Field Size, while calm rooms remain unchanged', () => {
  const {game, field} = boot({fieldSize:{fight:20,boss:500}},'fight');
  game.openHub();
  game.get().menu.items.find(i=>i.t==='Field Size').f();
  assert.equal(game.get().menu.title,'FIELD SIZE');
  game.openLab();
  game.get().menu.items.find(i=>i.t==='Field Size').f();
  assert.equal(game.get().menu.fieldType,'fight');
  game.startLab();
  const lab=game.get().S;
  assert.equal(lab.lock.r,128);
  assert.equal(lab.enemies[0].x,158);
  game.startRun('bulwark');field.startStage({t:'gate'});
  assert.equal(game.get().S.field.width,640);
  assert.equal(field.fieldView().scale,1);
});

test('at both limits, post-fight rewards and exits stay in the reachable arena', () => {
  for(const size of [20,500]){
    const {game,field}=boot({fieldSize:{fight:size}},'fight');
    const {S,players:[p]}=game.get();
    S.wi=S.waves.length-1;
    S.camX=S.waves[S.wi].x-S.field.width;
    S.lock={l:S.camX,r:S.waves[S.wi].x};
    field.stageUpdate();
    assert.ok(S.clear && S.pod);
    assert.ok(S.pod.y>=S.field.laneTop && S.pod.y<=S.field.laneBottom);
    S.camX=S.len-S.field.width;
    Object.assign(p,{x:S.pod.x,y:S.pod.y,z:0});
    assert.equal(field.nearI(p).k,'pod');
    S.pod.taken=true;field.openDoors();
    assert.ok(S.doors.length);
    assert.ok(S.doors.every(d=>d.x>S.camX && d.x<S.len));
  }
});

test('the WebGL projection matches the 2D viewport for the floor, Drone and Heavy Gream', () => {
  const stage=fs.readFileSync(path.join(__dirname,'../heavy-gream/stage.js'),'utf8');
  const fn=stage.slice(stage.indexOf('export function updateStageProjection'),stage.indexOf('export async function createHeavyGreamStage')).replace('export ','');
  const project=vm.runInNewContext(fn+'\nupdateStageProjection',{METERS_PER_PIXEL:.03});
  for(const size of [20,50,75,100,500]){
    const {game,field}=boot({fieldSize:{boss:size}});
    const v=field.fieldView(), camX=game.get().S.camX;
    const camera={calls:0,updateProjectionMatrix(){this.calls++}};
    const view={left:v.left-camX,right:v.right-camX,top:v.top,bottom:v.bottom};
    project(camera,view,640,360);project(camera,view,640,360);
    assert.equal(camera.calls,1);
    for(const [x,y] of [[80,240],[game.get().S.lock.r-12,260]]){
      const px=((x-camX-320)*.03-camera.left)/(camera.right-camera.left)*640;
      const py=(camera.top-(180-y)*.03)/(camera.top-camera.bottom)*360;
      assert.ok(Math.abs(px-(x-v.left)*v.scale)<1e-8);
      assert.ok(Math.abs(py-(y-v.top)*v.scale)<1e-8);
    }
  }
});
