const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
const gameScript = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
const code = gameScript.replace(/}\s*$/, 'Object.assign(window.__IL,{startStage,playerUpdate,squarePose});\n}');

function setUp() {
  const node = {style:{}, addEventListener(){}, getContext:()=>({})};
  const env = {
    document:{getElementById:()=>node, querySelectorAll:()=>[], documentElement:node},
    localStorage:{getItem:()=>null, setItem(){}}, window:{}, innerWidth:640, innerHeight:360,
    devicePixelRatio:1, performance:{now:()=>0}, addEventListener(){}, requestAnimationFrame(){},
    Image:class {}, console, setTimeout,
  };
  vm.runInNewContext(code, env);
  const game = env.window.__IL;
  game.startRun('square-bulwark');
  game.startStage({t:'boss'});
  const {players, S} = game.get();
  return {game, p:players[0], room:S, input:game.INP[0]};
}

function closeTo(actual, expected) {
  assert.ok(Math.abs(actual-expected)<1e-8, `Expected ${actual} to be ${expected}`);
}

test('Square Bulwark covers the existing ground distance while taking fewer walking steps', () => {
  const {game,p,input} = setUp();
  input.x = 1;
  const start = p.x;
  for (let i=0; i<10; i++) game.playerUpdate(p);
  const [clip,progress] = game.squarePose(p);
  closeTo(p.x-start,16);
  assert.equal(clip,'walk');
  closeTo(progress,.32);
});

test('sustained running cycles the legs at the existing run speed', () => {
  const {game,p,input} = setUp();
  input.x = 1;
  input.h.dodge = true;
  p.running = 1;
  const start = p.x;
  for (let i=0; i<10; i++) game.playerUpdate(p);
  const [clip,progress] = game.squarePose(p);
  closeTo(p.x-start,28.8);
  assert.equal(clip,'walk');
  closeTo(progress,28.8/78);
});

test('holding against an arena wall stops the gait until there is movement', () => {
  const {game,p,room,input} = setUp();
  p.x = room.lock.l + p.w;
  input.x = -1;
  game.playerUpdate(p);
  closeTo(p.x,room.lock.l+p.w);
  assert.equal(game.squarePose(p)[0],'idle');
});
