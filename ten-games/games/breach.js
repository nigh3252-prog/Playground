// Breach: a sandworm that dives, bursts out of the dunes and swallows a mining convoy.
import { THREE, V, clamp, lerp, damp, rnd, pick, hyp, wrap, turn, TAU, box, cyl, cone, ball, merge, glow, Shots } from '../kit.js';
export default K => {
  const { In } = K, R = 165;
  K.world({ sky: ['#2c6072', '#f3c894', '#c07a45'], fog: [90, 330], sun: [-.55, .42, -.7], sunC: '#ffd9a0', sunI: 2.6, hemi: ['#ffe2c0', '#8a4a3a', 1.35], fov: 62, shadow: 60, glowC: '#fff0c8', glowP: 10, glowA: .5 });
  const H = (x, z) => Math.sin(x * .031 + z * .012) * 2.2 + Math.sin(z * .043 - x * .02) * 1.6 + Math.sin((x + z) * .09) * .5;
  { // dunes
    const g = new THREE.PlaneGeometry(760, 760, 190, 190); g.rotateX(-Math.PI / 2); const p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color('#df9450'), b = new THREE.Color('#b4623a'), q = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = hyp(x, z); p.setY(i, H(x, z) + Math.max(0, d - R - 8) * .16); q.copy(a).lerp(b, clamp(.5 - H(x, z) * .14 + rnd(-.07, .07))); c.set([q.r, q.g, q.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const m = K.mesh(g, { mat: new THREE.MeshLambertMaterial({ vertexColors: true }), cast: false });
  }
  const rocks = []; { // rock spires you must steer round, above and below the sand
    const mk = s => merge([cyl(4, 6.5, 12, '#8e4a37', 0, 2, 0, .05, 0, .06, 7), cyl(3, 4.6, 9, '#a45a41', 1, 10, .5, -.06, 1, 0, 6), cyl(1.2, 3, 6, '#b86b4b', .3, 16, .6, 0, 0, .1, 5)]); const C = K.crowd(mk(), 60);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rnd(.4), d = rnd(45, 140), s = rnd(.8, 1.7), x = Math.cos(a) * d, z = Math.sin(a) * d; rocks.push({ x, z, r: 6.2 * s }); C.add({ x, z, y: H(x, z) - 2, s, ry: rnd(TAU) }); }
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, d = R + rnd(30, 90), s = rnd(2.4, 6); C.add({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: 2, s, sy: rnd(.6, 1.1), ry: rnd(TAU) }); } C.sync();
  }
  // ---- worm ----
  const seg = K.crowd([cyl(2.05, 1.75, 1.5, '#5b2433', 0, 0, 0, Math.PI / 2, 0, 0, 10), cyl(2.3, 2.1, .5, '#8b3a3c', 0, 0, .4, Math.PI / 2, 0, 0, 10), box(.5, .8, 1.1, '#d9a679', 0, 2.1, 0, .3)], 40);
  const head = K.group(), petals = [];
  K.mesh([cyl(1.6, 2.2, 2.4, '#7a2f38', 0, 0, -.6, Math.PI / 2, 0, 0, 10), ball(1.5, '#2a0d16', 0, 0, .5), ringG0()], { to: head });
  function ringG0() { return merge(Array.from({ length: 10 }, (_, i) => cone(.17, .8, '#f4e6c8', Math.cos(i / 10 * TAU) * 1.25, Math.sin(i / 10 * TAU) * 1.25, 1.1, Math.PI / 2, 0, 0, 4))); }
  for (let i = 0; i < 4; i++) { const h = K.group(head); h.rotation.z = i / 4 * TAU + .78; const p = K.group(h); p.position.set(0, 1.5, .5); K.mesh([box(1.9, .55, 2.6, '#8b3a3c', 0, .1, 1.2), box(1.2, .5, 1.3, '#5b2433', 0, .05, 2.8), cone(.22, .9, '#f4e6c8', .5, -.5, 2.2, Math.PI, 0, 0, 4), cone(.22, .9, '#f4e6c8', -.5, -.5, 2.2, Math.PI, 0, 0, 4), cone(.26, 1.1, '#f4e6c8', 0, -.45, 3.2, Math.PI * .8, 0, 0, 4)], { to: p }); petals.push(p); }
  const N = 24, body = Array.from({ length: N }, (_, i) => seg.add({ x: 0, y: -4, z: -i * 1.5, s: i < 18 ? 1 : 1 - (i - 17) * .11 })), hist = [];
  const w = { x: 0, y: -3, z: -90, vy: 0, yaw: 0, sp: 24, hp: 100, dive: false, rise: 0, deep: 0, air: false, slam: false, surge: 60, inv: 0, jaw: 0, chain: 0, chainT: 0, eaten: 0, airEat: 0 };
  const mound = K.mesh([ball(3.6, '#e7a261', 0, 0, 0, 1, .55, 1.5, 2)], { cast: false }), ringM = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.4, 36), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })); ringM.rotation.x = -Math.PI / 2; K.scene.add(ringM);
  // ---- convoy ----
  const wheel = (x, z, r = .8) => cyl(r, r, .6, '#2b2624', x, r, z, 0, 0, Math.PI / 2, 9);
  const T = {
    hauler: { hp: 1, r: 3, sp: 9, pts: 100, c: K.crowd([box(3, 2.2, 5.4, '#e8e0cc', 0, 2.3, -1), box(2.8, 1.8, 1.7, '#c44a2e', 0, 2, 2.8), box(2.4, .7, .2, '#243238', 0, 2.4, 3.7), box(3.1, .3, 5.5, '#c44a2e', 0, 3.4, -1), wheel(-1.5, 2.6), wheel(1.5, 2.6), wheel(-1.5, -.4), wheel(1.5, -.4), wheel(-1.5, -2.6), wheel(1.5, -2.6)], 40) },
    buggy: { hp: 1, r: 2, sp: 20, pts: 60, c: K.crowd([box(1.7, .7, 3.6, '#3d6b73', 0, 1.2, 0), box(1.3, .8, 1.2, '#26444a', 0, 1.8, -.3), cyl(.14, .14, 2, '#222', 0, 2.5, .8, Math.PI / 2), box(.5, .5, .8, '#e8e0cc', 0, 2.4, -.3), wheel(-1.1, 1.3), wheel(1.1, 1.3), wheel(-1.1, -1.3), wheel(1.1, -1.3)], 60) },
    tank: { hp: 2, r: 3.6, sp: 6, pts: 200, c: K.crowd([box(4.2, 1.5, 6, '#6d6a4a', 0, 1.5, 0), box(1.1, 1.7, 6.6, '#33312a', -2.2, 1, 0), box(1.1, 1.7, 6.6, '#33312a', 2.2, 1, 0), box(2.6, 1.3, 3, '#837f58', 0, 2.9, -.4), cyl(.28, .34, 4.6, '#33312a', 0, 3, 3, Math.PI / 2)], 20) },
    thumper: { hp: 1, r: 4, sp: 0, pts: 250, c: K.crowd([cyl(.5, .5, 14, '#d9b24a', 0, 7, 0), box(4, .8, 4, '#4a4038', 0, .5, 0), box(.5, 13, .5, '#4a4038', -2, 5.5, 0, 0, 0, -.22), box(.5, 13, .5, '#4a4038', 2, 5.5, 0, 0, 0, .22), box(.5, 13, .5, '#4a4038', 0, 5.5, 2, -.22), box(.5, 13, .5, '#4a4038', 0, 5.5, -2, .22), box(2.4, 2.4, 2.4, glow('#ff6a2a', 1.6), 0, 12, 0)], 8) },
    gunship: { hp: 1, r: 3.6, sp: 13, pts: 300, fly: 17, c: K.crowd([box(1.8, 1.9, 5, '#364a52', 0, 0, 0), box(.7, .8, 4.2, '#364a52', 0, .4, -4), box(.2, 2, 1.2, '#c44a2e', 0, 1.2, -5.8), box(1.5, 1, 1.4, '#a8d4dc', 0, .1, 2.4), box(6, .3, 1.2, '#26363c', 0, .2, 0), cyl(.4, .4, 2.2, '#222', -2.6, -.3, .5, Math.PI / 2), cyl(.4, .4, 2.2, '#222', 2.6, -.3, .5, Math.PI / 2), box(11, .12, .5, '#ddd', 0, 1.3, 0), box(.5, .12, 11, '#ddd', 0, 1.3, 0)], 20) },
  };
  const foes = [], shots = new Shots([box(.34, .34, 2.2, glow('#ffd36a', 2))], 160, { cast: false }), shells = new Shots([ball(.8, '#2b2624')], 40);
  const spawn = (k, x, z) => { const t = T[k], o = t.c.add({ x, z, y: t.fly ? t.fly : H(x, z), ry: rnd(TAU), k, t, hp: t.hp, cd: rnd(1, 3), sp: t.sp, goal: null, air: false, vx: 0, vy: 0, vz: 0, gy: t.fly ? t.fly + rnd(-3, 3) : 0 }); if (o) foes.push(o); return o; };
  const rim = (far = .86) => { const a = rnd(TAU); return [Math.cos(a) * R * far, Math.sin(a) * R * far]; };
  const WAVES = [
    ['The convoy', { hauler: 7, buggy: 3 }], ['Escort', { hauler: 5, buggy: 9, tank: 1 }], ['Thumpers down', { hauler: 5, buggy: 6, thumper: 3, tank: 2 }],
    ['Gunships', { hauler: 4, buggy: 7, gunship: 4, tank: 2 }], ['Everything they have', { hauler: 6, buggy: 12, tank: 4, gunship: 5, thumper: 3 }], ['The Crawler', { buggy: 6, gunship: 2 }]];
  let wave = -1, gapT = 1.5, score = 0, boss = null, chargeT = 0; const waves = []; // waves = underground pulses
  function nextWave() { wave++; const [n, set] = WAVES[wave]; K.say(n, wave ? '' : 'Swallow every vehicle', 2.2); K.snd('warn'); K.heat = .35 + wave * .13; let [cx, cz] = rim(.6); if (hyp(cx - w.x, cz - w.z) < 60) { cx *= -1; cz *= -1; }
    for (const k in set) for (let i = 0; i < set[k]; i++) { let x, z, tries = 0; do { [x, z] = k === 'thumper' ? rim(rnd(.25, .7)) : [cx + rnd(-30, 30), cz + rnd(-30, 30)]; } while (tries++ < 20 && rocks.some(r => hyp(r.x - x, r.z - z) < r.r + 6)); spawn(k, x, z); } if (wave === 5) mkBoss(); }
  function mkBoss() {
    const g = K.group(), pods = []; K.mesh([box(14, 5, 40, '#7d3b2b', 0, 9, 0), box(11, 6, 30, '#e8e0cc', 0, 14, -2), box(8, 4, 12, '#7d3b2b', 0, 18.5, 8), box(7, 1, .4, '#243238', 0, 19, 14.2), cyl(1.6, 2, 9, '#4a4038', -3, 21, -10), cyl(1.6, 2, 9, '#4a4038', 3, 21, -10), ...[-1, 1].flatMap(s => [-13, 0, 13].map(z => box(5, 7, 10, '#33312a', s * 8.5, 3.6, z)))], { to: g });
    for (const [x, y, z] of [[-9, 11, 12], [9, 11, 12], [-9, 11, -11], [9, 11, -11], [0, 21.5, -2]]) { const m = K.mesh([ball(3, glow('#ff7a2a', 1.7), 0, 0, 0), frame()], { to: g, p: [x, y, z] }); pods.push({ m, x, y, z, hp: 3, core: y > 20, live: true }); }
    function frame() { return merge([box(1, 7, 1, '#4a4038', 0, 0, 3), box(1, 7, 1, '#4a4038', 0, 0, -3)]); }
    const a = Math.atan2(w.z, w.x) + Math.PI; boss = { g, pods, x: Math.cos(a) * 90, z: Math.sin(a) * 90, yaw: a + Math.PI / 2, cd: 3, th: 6 }; }
  const hurt = d => { if (w.inv > 0 || K.over) return; w.hp -= d * .75; w.inv = .12; K.flash('#a01818', Math.min(.45, .12 + d * .02)); K.shake(.12 + d * .02); K.rumble(.5, .6, 100); K.snd('hurt'); if (w.hp <= 0) { K.burst(w.x, w.y, w.z, ['#8b3a3c', '#5b2433', '#d9a679'], 70, { sp: 22, size: 1, life: 1.2 }); K.snd('boom'); K.finish(false, 'The worm is down', rows(), score); } };
  const rows = () => [['Score', score], ['Swallowed', w.eaten], ['Longest chain', best], ['Wave', `${wave + 1} of 6`]]; let best = 0;
  function kill(o, eaten) { if (o.dead) return; o.dead = true; w.eaten++; w.chain++; w.chainT = 4.5; best = Math.max(best, w.chain); const p = o.t.pts * Math.min(10, w.chain) * (eaten && w.air ? 2 : 1); score += p; K.pop(o.x, o.y + 3, o.z, `${p}`, w.chain > 4 ? '#ffe27a' : '#fff', 1 + Math.min(1, w.chain * .1));
    K.burst(o.x, o.y + 1, o.z, ['#e8e0cc', '#c44a2e', '#2b2624', '#ffb14a'], 22, { sp: 18, size: .7, life: .9 }); if (eaten) { w.hp = Math.min(100, w.hp + 4); w.surge = Math.min(100, w.surge + 22); K.stop(.055); K.shake(.3); K.snd('gulp', { p: 1 + Math.min(8, w.chain) * .06 }); K.snd('crack'); K.rumble(.8, .5, 120); w.jaw = 0; } else { K.snd('boom', { v: .6 }); K.ring(o.x, o.y + 1, o.z, '#ffd08a', 9); K.shake(.2); } }
  const toss = (o, dx, dz, up) => { if (o.t.sp === 0 || o.air) return; const l = hyp(dx, dz) || 1; o.air = true; o.vx = dx / l * 9; o.vz = dz / l * 9; o.vy = up; o.y += .5; K.snd('clang', { v: .7 }); };
  let camYaw = 0, camH = 15, back = 31, side = 0; const cp = V(0, 18, -120), look = V();
  return {
    dbg: { w, foes, get wave() { return wave; }, get boss() { return boss; }, get score() { return score; } }, shakeScale: 2.2,
    intro(dt) { camYaw += dt * .1; K.cam.position.set(Math.sin(camYaw) * 60, 24, Math.cos(camYaw) * 60 - 90); K.cam.lookAt(0, 6, -90); this.pose(0); },
    pose(dt) {
      hist.unshift([w.x, w.y, w.z]); if (hist.length > 500) hist.pop(); let i = 0, acc = 0, px = w.x, py = w.y, pz = w.z;
      for (let s = 0; s < N; s++) { const want = 1.6 + s * 1.5, b = body[s]; while (i < hist.length - 1 && acc < want) { const a = hist[i], c = hist[++i]; acc += hyp(a[0] - c[0], a[1] - c[1], a[2] - c[2]); } const q = hist[i]; if (acc < want) { b.x = px; b.y = py; b.z = pz - 1.5; } else { b.x = q[0]; b.y = q[1]; b.z = q[2]; } const dx = px - b.x, dy = py - b.y, dz = pz - b.z; b.ry = Math.atan2(dx, dz); b.rx = -Math.atan2(dy, hyp(dx, dz)); px = b.x; py = b.y; pz = b.z; }
      seg.sync(dt); head.position.set(w.x, w.y, w.z); head.rotation.set(-Math.atan2(w.vy, w.sp), w.yaw, 0, 'YXZ'); w.jaw = damp(w.jaw, (w.rise || w.air) ? 1 : 0, 9, dt); for (const p of petals) p.rotation.x = -.05 - w.jaw * .85;
    },
    update(dt) {
      const g = H(w.x, w.z), depth = g - w.y, wasAir = w.air; w.inv -= dt;
      // steering
      if (Math.abs(In.lx) > .05) w.yaw -= In.lx * (w.air ? 1.5 : 2.5) * dt; const surge = In.held('a') && w.surge > 0 && !w.air; if (surge) { w.surge -= 34 * dt; K.fovKick = damp(K.fovKick, 12, 6, dt); } else w.surge = Math.min(100, w.surge + 9 * dt);
      w.sp = damp(w.sp, surge ? 46 : w.dive ? 24 : 28, w.air ? .3 : 4, dt); let nx = w.x + Math.sin(w.yaw) * w.sp * dt, nz = w.z + Math.cos(w.yaw) * w.sp * dt;
      for (const r of rocks) { const dx = nx - r.x, dz = nz - r.z, d = hyp(dx, dz); if (d < r.r + 1.6 && w.y < 16) { nx = r.x + dx / d * (r.r + 1.6); nz = r.z + dz / d * (r.r + 1.6); w.yaw = turn(w.yaw, Math.atan2(dx, dz), 3 * dt); } }
      const d0 = hyp(nx, nz); if (d0 > R) { nx *= R / d0; nz *= R / d0; w.yaw = turn(w.yaw, Math.atan2(-nx, -nz), 5 * dt); } w.x = nx; w.z = nz;
      if (!w.air) {
        if (In.held('rt')) { if (!w.dive) { w.dive = true; w.rise = 0; K.snd('sand', { v: .5 }); } w.vy = damp(w.vy, depth > 16 ? 0 : -26, 7, dt); w.deep = Math.max(w.deep, depth); }
        else { if (w.dive) { w.dive = false; if (depth > 3.2) { w.rise = 13 + Math.min(16, depth) * 1.75; K.snd('charge', { v: .8 }); } } if (w.rise) w.vy = damp(w.vy, w.rise, 9, dt); else w.vy = damp(w.vy, (depth - 1.7) * 6, 10, dt); }
        w.y += w.vy * dt; if (w.y > H(w.x, w.z) + .3 && w.rise) { w.air = true; w.slam = false; w.airEat = 0; w.vy = w.rise; w.rise = 0; w.deep = 0; K.burst(w.x, g, w.z, ['#e7a261', '#c97a45', '#f3c894'], 60, { sp: 20, size: 1.1, life: 1.1, g: 26, r: 2 }); K.ring(w.x, g + .6, w.z, '#ffe2b0', 11, .5); K.shake(.35); K.snd('sand'); K.rumble(.7, .3, 160);
          for (const o of foes) if (!o.dead && !o.t.fly) { const d = hyp(o.x - w.x, o.z - w.z); if (d < 9 && d > 4.4) toss(o, o.x - w.x, o.z - w.z, 15); } }
      } else {
        if (In.buf('b') && !w.slam) { w.slam = true; w.vy = -52; K.snd('whoosh'); } w.vy -= (In.held('rt') ? 58 : 35) * dt; w.y += w.vy * dt;
        if (w.y < H(w.x, w.z) - .5 && w.vy < 0) { w.air = false; w.dive = false; const s = w.slam; K.burst(w.x, g, w.z, ['#e7a261', '#c97a45'], s ? 90 : 34, { sp: s ? 30 : 15, size: 1, life: .9, g: 26, r: 2 }); K.shake(s ? .7 : .3); K.snd(s ? 'boom' : 'sand'); if (w.airEat > 1) { K.pop(w.x, g + 6, w.z, `${w.airEat} in one leap`, '#ffe27a', 1.5); score += w.airEat * w.airEat * 100; }
          if (s) { K.ring(w.x, g + 1, w.z, '#fff0c8', 20, .5); K.stop(.05); K.rumble(1, .8, 220); for (const o of [...foes]) { if (o.dead) continue; const d = hyp(o.x - w.x, o.z - w.z); if (d < 19 && !(o.t.fly && !o.air)) { if (o.k === 'buggy' || o.k === 'thumper' && d < 12) kill(o); else toss(o, o.x - w.x, o.z - w.z, 19 - d * .4); } } } w.vy *= .3; w.slam = false; }
      }
      // mound, dust and predicted breach ring
      const dn = H(w.x, w.z) - w.y; mound.visible = dn > -1 && dn < 9; mound.position.set(w.x, H(w.x, w.z) - .7 - dn * .25, w.z); mound.rotation.y = w.yaw; if (dn > 0 && dn < 8 && rnd() < dt * 40) K.burst(w.x, H(w.x, w.z), w.z, '#eeb574', 2, { sp: 6, size: .7, r: 2.4, life: .7 });
      ringM.visible = !w.air && (w.dive || w.rise > 0); if (ringM.visible) { const v = w.rise || 13 + Math.min(16, depth) * 1.75, t = depth / v + .12, rx = w.x + Math.sin(w.yaw) * w.sp * t, rz = w.z + Math.cos(w.yaw) * w.sp * t; const on = foes.some(o => !o.dead && hyp(o.x - rx, o.z - rz) < 5); ringM.position.set(rx, H(rx, rz) + .7, rz); ringM.material.color.set(on ? '#ff3d1f' : '#fff4d8'); const s = on ? 1.25 : 1; ringM.scale.set(s, s, s); if (depth > 9) K.mark(rx, H(rx, rz) + 9, rz, { txt: 'High', c: '#fff4d8', cls: 'txt' }); }
      this.pose(dt);
      // foes
      const seen = depth < 5; let left = 0;
      for (const o of foes) {
        if (o.dead) continue; left++; const t = o.t; const dx = w.x - o.x, dz = w.z - o.z, d = hyp(dx, dz) || 1;
        if (o.air) { o.vy -= 30 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.rx += 3 * dt; o.rz += 4 * dt; if (o.y < H(o.x, o.z)) { o.air = false; o.rx = o.rz = 0; o.y = H(o.x, o.z); K.burst(o.x, o.y, o.z, '#eeb574', 10, { sp: 8 }); if (--o.hp <= 0) kill(o); } }
        else if (t.sp) {
          let want = o.ry, sp = t.sp;
          if (o.k === 'hauler') { if (d < 34 && seen) { want = Math.atan2(-dx, -dz); sp = 14; } else { if (!o.goal || hyp(o.goal[0] - o.x, o.goal[1] - o.z) < 14) o.goal = rim(rnd(.2, .8)); want = Math.atan2(o.goal[0] - o.x, o.goal[1] - o.z); } }
          else if (o.k === 'buggy' || o.k === 'gunship') { const R0 = o.k === 'buggy' ? 26 : 30; want = Math.atan2(dx, dz) + (d < R0 ? 1.75 : d < R0 * 1.6 ? 1.2 : 0); }
          else { want = Math.atan2(dx, dz); if (d < 40) sp = 0; }
          for (const r of rocks) if (hyp(r.x - o.x, r.z - o.z) < r.r + 6 && !t.fly) want = Math.atan2(o.x - r.x, o.z - r.z); if (hyp(o.x, o.z) > R * .92) want = Math.atan2(-o.x, -o.z);
          o.ry = turn(o.ry, want, (o.k === 'tank' ? 1 : 2.4) * dt); o.x += Math.sin(o.ry) * sp * dt; o.z += Math.cos(o.ry) * sp * dt; if (t.fly) { o.y = damp(o.y, o.gy + Math.sin(K.time * 2 + o.gy) * .8, 2, dt); o.rz = damp(o.rz, .3, 2, dt); } else { o.y = H(o.x, o.z); if (rnd() < dt * 5) K.burst(o.x, o.y + .4, o.z, '#eeb574', 1, { sp: 3, size: .8, life: .8, g: 2 }); }
          o.cd -= dt; if (o.cd < 0 && d < 85 && (seen || w.air) && o.k !== 'hauler') { const ty = Math.max(w.y, g) + 1; if (o.k === 'tank') { o.cd = rnd(2.6, 3.6); const f = d / 34; shells.fire(o.x, o.y + 3, o.z, (dx + Math.sin(w.yaw) * w.sp * f * .8) / f, 15 * f - 1, (dz + Math.cos(w.yaw) * w.sp * f * .8) / f, { g: 30, life: 6 }); K.snd('cannon', { v: .3 }); K.burst(o.x, o.y + 3, o.z, '#ffd36a', 6, { sp: 8 }); }
            else { o.n = (o.n || 0) + 1; o.cd = o.n % 5 ? .11 : rnd(1.6, 2.6); shots.aim(o.x, o.y + (t.fly ? -.5 : 2.5), o.z, w.x + Math.sin(w.yaw) * w.sp * d / 95, ty, w.z + Math.cos(w.yaw) * w.sp * d / 95, 78, { d: t.fly ? 4 : 3 }, 3); K.snd('shot', { v: .25 }); } }
        } else { o.cd -= dt; if (o.cd < .5 && rnd() < dt * 20) K.burst(o.x, 13, o.z, '#ff8a3a', 1, { sp: 3 }); if (o.cd < 0) { o.cd = 3.4; waves.push({ x: o.x, z: o.z, r: 2 }); K.snd('thud', { v: clamp(1.2 - d / 90, .1) }); } }
        // mouth
        const hy = o.y + (t.fly ? 0 : 1.6), dd = hyp(dx, w.y - hy, dz), reach = t.r + 2.6; if ((w.air || w.rise) && dd < reach) { if (o.hp > 1 && !o.air && o.k === 'tank') { o.hp--; o.flash = .1; toss(o, Math.sin(w.yaw), Math.cos(w.yaw), 20); K.stop(.05); K.snd('clang'); } else { kill(o, true); w.airEat++; } }
        else if (surge && !w.air && depth < 4 && hyp(dx, dz) < t.r + 1.6 && !t.fly && !o.air) { if (o.k === 'thumper') continue; toss(o, Math.sin(w.yaw) + rnd(-.3, .3), Math.cos(w.yaw), 21); K.shake(.25); K.pop(o.x, o.y + 4, o.z, 'Up', '#ffd9a0'); }
        K.mark(o.x, o.y + (t.fly ? 3 : 5), o.z, { edge: true, c: o.k === 'gunship' ? '#ff9a5a' : o.k === 'thumper' ? '#ffdf6a' : '#fff', s: d > 90 ? .7 : .9, cls: 'dot' });
      }
      for (let i = foes.length; i--;) if (foes[i].dead) foes.splice(i, 1); for (const k in T) T[k].c.sync(dt);
      for (let i = waves.length; i--;) { const q = waves[i]; q.r += 46 * dt; if ((q.f = (q.f || 0) + dt) > .12) { q.f = 0; K.ring(q.x, H(q.x, q.z) + 1, q.z, '#ffdf6a', q.r, .22, { a: .6 }); } const d = hyp(w.x - q.x, w.z - q.z); if (!q.hit && Math.abs(d - q.r) < 3.5 && dn > 3) { q.hit = 1; hurt(13); w.vy = 10; } if (q.r > 62) waves.splice(i, 1); }
      const hitW = (o, r) => { for (let i = -1; i < N; i += 2) { const b = i < 0 ? w : body[i]; if (b.y > H(b.x, b.z) - 1.2 && hyp(o.x - b.x, o.y - b.y, o.z - b.z) < r) return true; } };
      shots.tick(dt, o => { if (hitW(o, 2.6)) { hurt(o.d); return true; } if (o.y < H(o.x, o.z)) { K.burst(o.x, o.y, o.z, '#eeb574', 2, { sp: 5 }); return true; } });
      shells.tick(dt, o => { if (o.y < H(o.x, o.z) || hitW(o, 3)) { K.burst(o.x, o.y, o.z, ['#ffb14a', '#e7a261', '#2b2624'], 24, { sp: 16, size: .8 }); K.ring(o.x, o.y + .6, o.z, '#ffd08a', 8); K.snd('boom', { v: .5 }); if (hyp(w.x - o.x, w.y - o.y, w.z - o.z) < 8) hurt(13); return true; } });
      if (boss) this.bossTick(dt, seen); w.chainT -= dt; if (w.chainT < 0) w.chain = 0;
      if (!left && !boss && !K.over) { gapT -= dt; if (gapT < 0) { gapT = 2.2; if (wave < 5) nextWave(); } }
      // camera
      camYaw = turn(camYaw, w.yaw, Math.abs(wrap(w.yaw - camYaw)) * 3.2 * dt); if (Math.abs(In.rx) > .1) camYaw += K.rs(dt, 2)[0]; const top = Math.max(w.y, H(w.x, w.z)); camH = damp(camH, 13 + (w.air ? 7 : w.dive ? 6 : 0), 3, dt); back = damp(back, w.air ? 42 : 31, 3, dt); side = damp(side, w.air ? .32 : 0, 2.5, dt);
      cp.x = damp(cp.x, w.x - Math.sin(camYaw + side) * back, 8, dt); cp.z = damp(cp.z, w.z - Math.cos(camYaw + side) * back, 8, dt); cp.y = damp(cp.y, H(w.x, w.z) + camH + (top - H(w.x, w.z)) * .35, 5, dt); K.cam.position.copy(cp); look.set(w.x + Math.sin(camYaw) * 12, lerp(H(w.x, w.z), top, .7) + 3, w.z + Math.cos(camYaw) * 12); K.cam.lookAt(look); K.focus.set(w.x, 0, w.z);
      K.bar('hp', 'Hide', w.hp / 100, w.hp < 30 ? '#ff4a2a' : '#f4e6c8'); K.bar('sg', 'Surge', w.surge / 100, '#ff9a3a'); K.bar('dp', 'Depth', clamp(depth / 16), '#8fd0d8'); K.stat('w', 'Wave', `${wave + 1}/6`); if (w.chain > 1) K.stat('c', 'Chain', '×' + Math.min(10, w.chain)); else K.stat('c', 'Chain', '–'); K.stat('s', 'Score', score); K.note(boss ? (boss.pods.some(p => p.live && !p.core) ? 'Tear the four pods off the Crawler' : 'Dive deep. Take the core off the top') : left ? `${left} left` : '');
    },
    bossTick(dt, seen) {
      const b = boss; if (b.end) { b.end -= dt; b.g.position.y -= dt * 3; b.g.rotation.z += dt * .06; if (rnd() < dt * 14) { K.burst(b.x + rnd(-8, 8), rnd(6, 20), b.z + rnd(-14, 14), ['#ffb14a', '#2b2624', '#e8e0cc'], 30, { sp: 22, size: 1.3 }); K.snd('boom'); K.shake(.4); } return; }
      b.yaw -= dt * .055; b.x += Math.sin(b.yaw) * 5 * dt; b.z += Math.cos(b.yaw) * 5 * dt; if (hyp(b.x, b.z) > R * .7) b.yaw = turn(b.yaw, Math.atan2(-b.x, -b.z), .4 * dt); b.g.position.set(b.x, H(b.x, b.z), b.z); b.g.rotation.y = b.yaw; const s = Math.sin(b.yaw), c = Math.cos(b.yaw), side = b.pods.some(p => p.live && !p.core);
      if (rnd() < dt * 12) K.burst(b.x - s * 18, 3, b.z - c * 18, '#eeb574', 3, { sp: 7, size: 1.6, r: 6, life: 1.2, g: 3 });
      for (const p of b.pods) { if (!p.live) continue; const x = b.x + p.x * c + p.z * s, z = b.z - p.x * s + p.z * c, y = p.y + b.g.position.y; p.m.scale.setScalar(p.core && side ? .5 : 1 + Math.sin(K.time * 6) * .06); if (p.core && side) continue; K.mark(x, y + 5, z, { edge: true, c: '#ff7a2a', txt: p.core ? 'Core' : '' });
        p.cd = (p.cd || 0) - dt; if (w.air && p.cd <= 0 && hyp(w.x - x, w.y - y, w.z - z) < 6.6) { p.cd = .5; p.hp -= w.sp > 36 ? 3 : 2; w.airEat++; K.stop(.1); K.shake(.6); K.snd('boom'); K.snd('clang'); K.rumble(1, 1, 200); K.burst(x, y, z, ['#ff7a2a', '#e8e0cc', '#2b2624'], 50, { sp: 24, size: 1 }); if (p.hp <= 0) { p.live = false; p.m.visible = false; score += 1000; w.hp = Math.min(100, w.hp + 12); K.pop(x, y, z, 'Torn off', '#ffe27a', 1.6); if (!b.pods.some(q => q.live)) { b.end = 6; score += 5000; for (const o of foes) kill(o); K.shake(1); K.finish(true, 'The desert is quiet', rows(), score); } else if (!b.pods.some(q => q.live && !q.core)) K.say('Core exposed', 'Dive as deep as you can', 2); } } }
      b.cd -= dt; const d = hyp(w.x - b.x, w.z - b.z); if (b.cd < 0 && seen && d < 110) { b.n = (b.n || 0) + 1; b.cd = b.n % 8 ? .13 : 2.2; for (const sd of [-1, 1]) shots.aim(b.x + c * 6 * sd, 17, b.z - s * 6 * sd, w.x + Math.sin(w.yaw) * w.sp * d / 95, w.y + 1, w.z + Math.cos(w.yaw) * w.sp * d / 95, 80, { d: 4 }, 4); K.snd('shot', { v: .35 }); }
      b.th -= dt; if (b.th < 0) { b.th = 5; waves.push({ x: b.x, z: b.z, r: 8 }); K.snd('thud'); } if (foes.length < 4 && rnd() < dt * .3) spawn(pick(['buggy', 'buggy', 'hauler', 'gunship']), b.x - s * 28, b.z - c * 28);
      { const lx = (w.x - b.x) * c - (w.z - b.z) * s, lz = (w.x - b.x) * s + (w.z - b.z) * c; if (Math.abs(lx) < 7 && Math.abs(lz) < 20 && w.air && w.y > 6 && w.y < 17) { const k = lx < 0 ? -1 : 1; w.x += k * c * 20 * dt; w.z -= k * s * 20 * dt; } }
    },
  };
};
