const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

function boot(saved) {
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
    setTransform(x, _xy, _yx, y, tx, ty) { transform = [x, y, tx, ty]; },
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
  const instrumented = source.replace('window.__IL=', 'window.cameraTest={drawStage,render,tick,startStage,stageUpdate,openPause,meta,' +
    'openCombatZoom:typeof openCombatZoom==="function"?openCombatZoom:null,' +
    'combatView:typeof combatView==="function"?combatView:null,' +
    'setCombatZoom:typeof setCombatZoom==="function"?setCombatZoom:null};window.__IL=');
  vm.runInNewContext(instrumented, sandbox);
  const game = sandbox.window.__IL;
  const camera = sandbox.window.cameraTest;
  game.startRun('bulwark');
  camera.startStage({t: 'boss'});
  return {game, camera, store, drawCalls, operations, element,
    connectGamepad() { gamepad = {index: 0, connected: true, axes: [0, 0], buttons: Array.from({length: 16}, () => ({pressed: false, value: 0}))}; return gamepad; }};
}

test('dev pause menu exposes 20–500 percent zoom, a 200 percent preset, and reset', () => {
  const {game, camera, element, store} = boot();
  camera.openPause('stage');
  const pause = game.get().menu;
  const zoomEntry = pause.items.find((item) => item.t === 'Combat Zoom');
  assert.ok(zoomEntry, 'Combat Zoom appears in the combat pause menu');
  zoomEntry.f();
  camera.render();
  const slider = element('combat-zoom-slider');
  assert.equal(slider.min, '20');
  assert.equal(slider.max, '500');
  assert.equal(slider.step, '1');
  const pick = (label) => game.get().menu.items.find((it) => it.t === label).f();
  pick('200%');
  assert.equal(slider.value, '200');
  slider.value = '313';
  slider.dispatch('input');
  assert.equal(JSON.parse(store.get('ironLitany.v1')).combatZoom, 313);
  pick('Reset to 100%');
  assert.equal(slider.value, '100');
});

test('the canvas controls allow gamepad nudges, preset selection, and return', () => {
  const {game, camera, connectGamepad, element} = boot();
  camera.openPause('stage');
  const zoom = game.get().menu.items.find((it) => it.t === 'Combat Zoom');
  assert.ok(zoom, 'the pause menu exposes its controller route');
  zoom.f();
  const pad = connectGamepad();
  const press = (button) => {
    pad.buttons[button].pressed = true;
    camera.tick();
    pad.buttons[button].pressed = false;
    camera.tick();
  };
  const slider = element('combat-zoom-slider');
  press(15);
  assert.equal(slider.value, '101');
  press(13);
  assert.equal(game.get().menu.items[game.get().menu.idx].t, '200%');
  press(0);
  assert.equal(slider.value, '200');
  press(1);
  assert.equal(game.get().menu.title, 'PAUSED');
});

test('zoom settings round-trip, reject invalid state, and handle endpoints', () => {
  for (const [input, expected] of [[20,20], [200,200], [500,500], [1,20], [599,500], ['n/a',100]]) {
    const {game, camera, element} = boot({combatZoom: input});
    assert.ok(camera.openCombatZoom, 'zoom menu is implemented');
    camera.openCombatZoom(() => {});
    assert.equal(element('combat-zoom-slider').value, String(expected));
    assert.equal(game.get().S.camX, 0);
  }
});

test('render uses the selected combat scale while HUD and world physics retain baseline', () => {
  const simulate = (percent) => {
    const {game, camera, operations, drawCalls} = boot();
    game.get().S.shake = 0;
    assert.ok(camera.setCombatZoom, 'the render-only setter is implemented');
    camera.setCombatZoom(percent);
    const p = game.get().players[0];
    p.x = 150;
    p.vx = 1.4;
    camera.drawStage();
    const scale = percent / 100;
    assert.ok(operations.some((op) => op.scale === scale && op.w * op.scale >= 640), 'the world covers the viewport at the exact selected scale');
    assert.equal(drawCalls.find((c) => c.text === 'ACT I').transform[0], 1);
    for (let i = 0; i < 10; i++) camera.stageUpdate();
    const {S} = game.get();
    return {x: p.x, y: p.y, hp: p.hp, camX: S.camX, bossX: S.boss.x,
      locked: [S.lock.l, S.lock.r], projectiles: S.projs.length};
  };
  const baseline = simulate(100);
  for (const percent of [20, 200, 500]) assert.deepEqual(simulate(percent), baseline);
});

test('at 500% the lens follows a jumping player instead of panning to a distant boss', () => {
  const {game, camera} = boot();
  assert.ok(camera.combatView, 'the combat view is implemented');
  camera.setCombatZoom(500);
  const {players, S} = game.get();
  const player = players[0];
  player.x = 180;
  player.z = 80;
  const view = camera.combatView();
  assert.equal(view.zoom, 5);
  assert.ok(player.x >= view.left && player.x <= view.right);
  assert.ok(player.y - player.z - player.h / 2 >= view.top);
  assert.ok(player.y - player.z <= view.bottom);
  assert.ok(S.boss.x > view.right);
});
