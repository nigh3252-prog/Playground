import test from "node:test";
import assert from "node:assert/strict";
import { Fight } from "./combat.mjs";
function advance(f, n) {
  while (n--) f.tick();
}
test("jab into buffered reel and early spike clears a scout", () => {
  const f = new Fight();
  const e = f.foes[0];
  e.x = 411;
  f.tick(0, 0, "attack");
  advance(f, 5);
  assert.ok(e.mark);
  f.tick(0, 0, "special");
  advance(f, 8);
  f.tick(0, 0, "attack");
  advance(f, 30);
  assert.ok(e.hp <= 0);
  assert.equal(f.best, 3); // Splash also catches the advancing scout.
  assert.ok(f.foes.some((other) => other.hp === 13));
  assert.equal(f.p.z, 0);
});
test("a dash out of a pulse rewards timing, resets dash and tethers the group", () => {
  const f = new Fight();
  Object.assign(f.foes[0], { x: 410, wind: 5 });
  f.tick(-1, 0, "dash");
  advance(f, 4);
  assert.equal(f.p.hp, 100);
  assert.ok(f.p.flow && f.foes[0].mark && f.foes[2].mark);
  assert.equal(f.p.cd, 0);
});
test("no reversal for dodging early", () => {
  const f = new Fight();
  Object.assign(f.foes[0], { x: 410, wind: 13 });
  f.tick(-1, 0, "dash");
  advance(f, 13);
  assert.equal(f.p.flow, 0);
});
test("idle play ends in defeat and freezes the simulation", () => {
  const f = new Fight();
  advance(f, 2000);
  assert.equal(f.end, "Frame lost");
  const t = f.frame;
  advance(f, 60);
  assert.equal(f.frame, t);
});
test("multi-target launch pulls distant enemies in and scales damage", () => {
  const f = new Fight();
  for (const e of f.foes) e.mark = 100;
  f.tick(0, 0, "special");
  advance(f, 15);
  assert.ok(f.foes.every((e) => e.z > 70 && Math.abs(e.x - f.p.x) < 120));
  f.tick(0, 0, "attack");
  advance(f, 25);
  assert.equal(f.foes.length, 0);
  assert.equal(f.best, 3);
});
test("boss answers a slam with a delayed, dodgeable shockwave", () => {
  for (const dodge of [false, true]) {
    const f = new Fight();
    f.wave = 2;
    f.spawn();
    f.foes.length = 1;
    f.foes[0].mark = 100;
    f.tick(0, 0, "special");
    advance(f, 15);
    f.tick(0, 0, "attack");
    advance(f, 29);
    assert.ok(f.echo);
    advance(f, f.echo.left - 4);
    f.tick(-1, 0, dodge ? "dash" : undefined);
    advance(f, 3);
    assert.equal(f.p.hp, dodge ? 100 : 78);
    if (dodge) assert.ok(f.p.flow);
  }
});
