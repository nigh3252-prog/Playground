// Shared engine for the ten games: input, feel (hit-stop, shake, rumble), instanced crowds,
// particles, synth audio, HUD and the safe start/pause/results flow.
import * as THREE from './vendor/three.module.min.js';
export { THREE };

// ---------- maths ----------
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const rint = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const hyp = Math.hypot;
export const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const turn = (a, b, max) => { const d = wrap(b - a); return a + clamp(d, -max, max); };
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- geometry: every model is one merged, vertex-coloured, flat-shaded buffer ----------
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V(), _s = V(1, 1, 1);
function paint(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  if (g.index) g = g.toNonIndexed();
  g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
  g.computeVertexNormals();
  let mul = 1; if (Array.isArray(color)) { mul = color[1]; color = color[0]; }
  _c.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r * mul; a[i * 3 + 1] = _c.g * mul; a[i * 3 + 2] = _c.b * mul; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}
export const glow = (c, m = 2.4) => [c, m];
export const box = (w, h, d, c, ...t) => paint(new THREE.BoxGeometry(w, h, d), c, ...t);
export const cyl = (rt, rb, h, c, x, y, z, rx, ry, rz, seg = 10) => paint(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, rx, ry, rz);
export const cone = (r, h, c, x, y, z, rx, ry, rz, seg = 8) => paint(new THREE.ConeGeometry(r, h, seg), c, x, y, z, rx, ry, rz);
export const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, det = 1) => paint(new THREE.IcosahedronGeometry(r, det), c, x, y, z, 0, 0, 0, sx, sy, sz);
export const ringG = (R, r, c, x, y, z, rx, ry, rz, a = 16, b = 6) => paint(new THREE.TorusGeometry(R, r, b, a), c, x, y, z, rx, ry, rz);
export const wedge = (w, h, d, c, ...t) => { // ramp prism, high end at -z
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(-d / 2, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); return paint(g, c, ...t);
};
export function merge(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
  for (const g of list) { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); C.set(g.attributes.color.array, o); o += g.attributes.position.array.length; g.dispose(); }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return r;
}

// ---------- input ----------
const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, sel: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
const NAMES = Object.keys(BTN);
const KEYS = { Space: 'a', KeyQ: 'b', KeyE: 'x', KeyF: 'y', KeyZ: 'lb', KeyC: 'rb', ShiftLeft: 'lt', KeyX: 'rt', Enter: 'start', Escape: 'start', Tab: 'sel' };
export const In = { lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, now: {}, was: {}, t: {}, age: {}, pad: null, padSeen: false, any: false };
for (const n of NAMES) { In.now[n] = In.was[n] = false; In.t[n] = 9; In.age[n] = 0; }
In.held = b => In.now[b]; In.hit = b => In.now[b] && !In.was[b]; In.up = b => !In.now[b] && In.was[b];
In.buf = (b, w = .14) => { if (In.t[b] <= w) { In.t[b] = 9; return true; } return false; }; // buffered press, consumed on use
In.clear = () => { for (const n of NAMES) { In.t[n] = 9; In.was[n] = In.now[n]; } }; // drops buffered presses and this frame's edges
const kd = new Set(), md = new Set(); let mdx = 0, mdy = 0;
addEventListener('keydown', e => { kd.add(e.code); if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); K.unlock(); });
addEventListener('keyup', e => kd.delete(e.code)); addEventListener('blur', () => { kd.clear(); md.clear(); });
addEventListener('mousemove', e => { if (document.pointerLockElement) { mdx += e.movementX; mdy += e.movementY; } });
addEventListener('mousedown', e => { K.unlock(); if (e.target.id === 'gl') { md.add(e.button); if (K.state === 'play') e.target.requestPointerLock?.()?.catch?.(() => {}); } });
addEventListener('mouseup', e => md.delete(e.button)); addEventListener('contextmenu', e => { if (e.target.id === 'gl') e.preventDefault(); });
addEventListener('touchend', () => K.unlock(), { passive: true });
const stick = (x, y, dz = .15) => { const m = hyp(x, y); if (m < dz) return [0, 0]; const k = clamp((m - dz) / (.95 - dz)) / m; return [x * k, y * k]; };
function poll(dt) {
  let g = null; try { for (const p of navigator.getGamepads?.() || []) if (p && p.connected && (!g || p.buttons.some(b => b.pressed))) g = p; } catch { }
  if (g && !In.padSeen) { In.padSeen = true; K.padName(g.id); }
  In.pad = g; const n = {}; for (const b of NAMES) n[b] = false; let lx = 0, ly = 0, rx = 0, ry = 0, lt = 0, rt = 0;
  if (g) {
    [lx, ly] = stick(g.axes[0] || 0, g.axes[1] || 0); [rx, ry] = stick(g.axes[2] || 0, g.axes[3] || 0);
    for (const b of NAMES) { const q = g.buttons[BTN[b]]; if (q) n[b] = q.pressed || q.value > .4; }
    lt = g.buttons[6]?.value || 0; rt = g.buttons[7]?.value || 0;
  }
  if (kd.size || md.size || mdx || mdy) {
    const k = c => kd.has(c) ? 1 : 0; const kx = k('KeyD') - k('KeyA'), ky = k('KeyS') - k('KeyW');
    if (kx || ky) { const m = hyp(kx, ky); lx = kx / m; ly = ky / m; }
    const ax = k('ArrowRight') - k('ArrowLeft'), ay = k('ArrowDown') - k('ArrowUp'); if (ax || ay) { rx = ax; ry = ay; }
    rx += clamp(mdx * .09, -2.5, 2.5); ry += clamp(mdy * .09, -2.5, 2.5); mdx = mdy = 0;
    for (const c of kd) if (KEYS[c]) n[KEYS[c]] = true; if (md.has(0)) n.rt = true; if (md.has(2)) n.lt = true;
  }
  if (n.lt && !lt) lt = 1; if (n.rt && !rt) rt = 1;
  Object.assign(In, { lx, ly, rx, ry, lt, rt }); In.any = false;
  for (const b of NAMES) { In.was[b] = In.now[b]; In.now[b] = n[b]; In.any ||= n[b]; In.t[b] = n[b] && !In.was[b] ? 0 : In.t[b] + dt; In.age[b] = n[b] ? In.age[b] + dt : 0; }
}
// every connected controller on its own, for games with more than one player
export function pads() { const o = []; try { for (const g of navigator.getGamepads?.() || []) if (g && g.connected) { const [lx, ly] = stick(g.axes[0] || 0, g.axes[1] || 0), b = {}; for (const n of NAMES) { const q = g.buttons[BTN[n]]; b[n] = !!q && (q.pressed || q.value > .4); } o.push({ i: g.index, lx, ly, rx: g.axes[2] || 0, ry: g.axes[3] || 0, b }); } } catch { } return o; }
function eatEdges() { for (const b of NAMES) In.was[b] = In.now[b]; }

// ---------- audio ----------
let ac = null, master, noiseBuf, voices = 0; const lastSnd = {};
// name: [wave, f0, f1, dur, vol, noiseVol, noiseF0, noiseF1]
const SND = {
  tick: ['square', 900, 700, .03, .12], ui: ['triangle', 520, 780, .08, .25], back: ['triangle', 520, 300, .1, .25],
  shot: ['square', 420, 90, .09, .16, .3, 3800, 700], pew: ['sawtooth', 1200, 240, .12, .13], needle: ['triangle', 1600, 500, .16, .2, .08, 6000, 2000],
  hit: ['triangle', 190, 60, .12, .5, .45, 2400, 300], thud: ['sine', 130, 38, .25, .8, .3, 700, 120], crack: ['square', 260, 70, .07, .22, .7, 5200, 900],
  boom: ['sine', 95, 26, .7, .95, .8, 1400, 70], big: ['sine', 70, 20, 1.3, 1, 1, 900, 50], clang: ['square', 1240, 1180, .2, .12, .3, 7000, 3000],
  parry: ['triangle', 2200, 2100, .35, .35, .3, 9000, 5000], swing: ['sine', 200, 120, .13, .06, .35, 900, 2600], dash: ['sine', 300, 120, .18, .1, .35, 1200, 4200],
  hurt: ['sawtooth', 220, 60, .28, .4, .4, 1600, 200], get: ['triangle', 660, 1320, .14, .3], good: ['triangle', 440, 1760, .3, .3], charge: ['sawtooth', 110, 440, .4, .1],
  cannon: ['sine', 120, 30, .5, .9, .9, 1800, 90], splash: ['sine', 90, 60, .4, .1, .6, 1800, 300], sand: ['sine', 60, 30, .6, .6, .8, 700, 100],
  lock: ['square', 880, 880, .05, .12], rope: ['triangle', 900, 300, .1, .16, .25, 5000, 2000], whoosh: ['sine', 120, 90, .3, .05, .4, 500, 1800], warn: ['square', 660, 660, .12, .14], gulp: ['sine', 260, 70, .2, .7, .2, 600, 100],
};
// ---------- the kit ----------
const $ = id => document.getElementById(id);
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('ten.' + k)); localStorage.setItem('ten.' + k, JSON.stringify(v)); } catch { return null; } };
export const K = {
  In, state: 'menu', game: null, meta: null, time: 0, list: [],
  opt: Object.assign({ vol: 7, music: 6, shake: 10, rumble: true, inv: false, shadows: true, names: 'auto' }, store('opt') || {}),
  store,
  unlock() {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); master = ac.createGain(); const lim = ac.createDynamicsCompressor(); master.connect(lim); lim.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ac.state !== 'running') ac.resume?.().catch?.(() => {}); master.gain.value = K.opt.vol / 10 * .8;
  },
  snd(name, o = {}) {
    if (!ac || ac.state !== 'running' || K.simming) return; const r = SND[name]; if (!r) return; const t = o.at || ac.currentTime;
    if (!o.at) { if (t - (lastSnd[name] || 0) < .035 || voices > 26) return; lastSnd[name] = t; }
    const v = o.v ?? 1, p = o.p ?? rnd(.94, 1.06), D = r[3] * (o.d || 1); voices++;
    const G = ac.createGain(); G.connect(master); G.gain.setValueAtTime(v, t);
    const os = ac.createOscillator(), og = ac.createGain(); os.type = r[0]; os.frequency.setValueAtTime(r[1] * p, t); os.frequency.exponentialRampToValueAtTime(Math.max(18, r[2] * p), t + D);
    og.gain.setValueAtTime(r[4], t); og.gain.exponentialRampToValueAtTime(.001, t + D); os.connect(og); og.connect(G); os.start(t); os.stop(t + D + .02); os.onended = () => { voices--; G.disconnect(); };
    if (r[5]) { const n = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(r[6] * p, t); f.frequency.exponentialRampToValueAtTime(r[7], t + D);
      ng.gain.setValueAtTime(r[5], t); ng.gain.exponentialRampToValueAtTime(.001, t + D); n.connect(f); f.connect(ng); ng.connect(G); n.start(t, Math.random() * .5); n.stop(t + D); }
  },
  // a sound that goes on for as long as it is asked for each frame: rushing noise at volume v, pitch f, sharpness q
  _hums: {},
  hum(id, v, f = 400, q = 1) { if (!ac || ac.state !== 'running' || K.simming) return; let h = K._hums[id]; if (!h) { const n = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noiseBuf; n.loop = true; l.type = 'bandpass'; g.gain.value = 0; n.connect(l); l.connect(g); g.connect(master); n.start(); h = K._hums[id] = { l, g }; } h.on = true; const t = ac.currentTime; h.g.gain.setTargetAtTime(v, t, .04); h.l.frequency.setTargetAtTime(f, t, .04); h.l.Q.value = q; },
  _humTick() { for (const k in K._hums) { const h = K._hums[k]; if (!h.on && !h.off) h.g.gain.setTargetAtTime(0, ac.currentTime, .05); h.off = !h.on; h.on = false; } },
  // music: a 16-step loop with layers that open up as K.heat rises (0..1)
  heat: .3, mus: null, _next: 0, _step: 0,
  beatWait(div = 4) { if (!K.mus || !ac || ac.state !== 'running') return 0; const s = 60 / K.mus.bpm / 4; return ((div - K._step % div) % div) * s; },
  _music() {
    const m = K.mus; if (!m || !ac || ac.state !== 'running' || !K.opt.music || K.state === 'menu') return; if (m.tick) return m.tick(ac, master, noiseBuf); const s = 60 / m.bpm / 4; if (K._next < ac.currentTime) K._next = ac.currentTime + .05;
    while (K._next < ac.currentTime + .14) {
      const i = K._step % 16, bar = Math.floor(K._step / 16), t = K._next, vol = K.opt.music / 10 * .5 * (K.state === 'paused' ? .3 : 1), h = K.heat, root = m.root * Math.pow(2, (m.prog[bar % m.prog.length]) / 12);
      const tone = (w, f, d, v, cut) => { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.type = w; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(l); l.connect(g); g.connect(master); o.start(t); o.stop(t + d + .02); };
      const noise = (d, v, hp) => { const n = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; n.buffer = noiseBuf; g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); n.connect(f); f.connect(g); g.connect(master); n.start(t, Math.random() * .5); n.stop(t + d); };
      if (m.kick[i] === 'x' && h > .1) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(38, t + .13); g.gain.setValueAtTime(.8 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g); g.connect(master); o.start(t); o.stop(t + .22); }
      if (m.snare[i] === 'x' && h > .3) noise(.14, .35, 1400); if (m.hat[i] === 'x' && h > .2) noise(.03, .14, 7000);
      const b = m.bass[i]; if (b !== null && b !== undefined) tone(m.wave || 'sawtooth', root * Math.pow(2, b / 12), s * 1.7, .3, 260 + h * 900);
      const l = m.lead?.[(K._step) % m.lead.length]; if (l !== null && l !== undefined && h > .45) tone('square', root * 4 * Math.pow(2, l / 12), s * 2.4, .07, 2200);
      K._next += s; K._step++;
    }
  },
  // ---------- feel ----------
  trauma: 0, stopT: 0, slowT: 0, slowS: 1, fovKick: 0,
  shake(a) { K.trauma = Math.min(1, K.trauma + a * K.opt.shake / 10); }, stop(t) { K.stopT = Math.max(K.stopT, t); }, slow(s, t) { K.slowS = s; K.slowT = t; },
  rumble(s = .5, w = .5, ms = 90) { if (!K.opt.rumble || K.simming) return; const p = In.pad; try { const v = p?.vibrationActuator; v?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(s), weakMagnitude: clamp(w) })?.catch?.(() => {}); } catch { } },
  flash(c = '#c00', a = .35) { const f = $('flash'); f.style.background = c; f.style.opacity = a; K._fl = a; },
  // ---------- world ----------
  mat: null, scene: null, cam: null, focus: V(),
  world({ sky = ['#4a78a8', '#cfe0e8', '#556'], fog = [60, 260], sun = [.5, .8, .3], sunC = '#fff2dd', sunI = 2.2, hemi = ['#cfe4ff', '#6b5a4a', 1.5], fov = 60, far = 900, shadow = 45, glowC = '#fff', glowP = 24, glowA = .5, ink = '' } = {}) { $('hud').style.color = ink; $('hud').style.textShadow = ink ? '0 1px 2px #fffc' : ''; 
    const s = K.scene = new THREE.Scene(); K.cam = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, .1, far); K.baseFov = fov; K.fovKick = 0;
    s.fog = new THREE.Fog(sky[1], fog[0], fog[1]); const d = K.sunDir = V(...sun).normalize();
    const L = K.sun = new THREE.DirectionalLight(sunC, sunI); s.add(L, L.target); s.add(new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]));
    if (shadow && K.opt.shadows) { L.castShadow = true; L.shadow.mapSize.set(1024, 1024); const c = L.shadow.camera; c.left = c.bottom = -shadow; c.right = c.top = shadow; c.near = 1; c.far = 260; L.shadow.bias = -.0012; L.shadow.normalBias = .08; K.shR = shadow; } else K.shR = 0;
    const u = K.skyU = { a: { value: new THREE.Color(sky[0]) }, b: { value: new THREE.Color(sky[1]) }, c: { value: new THREE.Color(sky[2]) }, d: { value: d }, g: { value: new THREE.Color(glowC) }, p: { value: glowP }, q: { value: glowA } };
    const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 a,b,c,d,g;uniform float p,q;varying vec3 v;void main(){vec3 n=normalize(v);float h=n.y;vec3 k=h>0.?mix(b,a,pow(h,.55)):mix(b,c,pow(-h,.5));float s=max(dot(n,d),0.);k+=g*(pow(s,p)*q+smoothstep(.9985,.9992,s)*q*2.);gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' });
    K.sky = new THREE.Mesh(new THREE.SphereGeometry(far * .5, 24, 16), m); K.sky.renderOrder = -10; K.sky.frustumCulled = false; s.add(K.sky);
    K.mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    K.matGlow = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    K._particles(); return s;
  },
  mesh(geo, o = {}) { const m = new THREE.Mesh(Array.isArray(geo) ? merge(geo) : geo, o.mat || K.mat); if (!o.flat) { m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false; } if (o.p) m.position.set(...o.p); (o.to || K.scene).add(m); return m; },
  group(to) { const g = new THREE.Group(); (to || K.scene).add(g); return g; },
  crowd(geo, max, o = {}) { return new Crowd(Array.isArray(geo) ? merge(geo) : geo, max, o); },
  // ---------- particles ----------
  _particles() {
    const N = K.PN = 900; const g = new THREE.BoxGeometry(1, 1, 1); g.deleteAttribute('uv');
    const m = K._pm = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), N); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); K.scene.add(m);
    K._pp = Array.from({ length: N }, () => ({ l: 0 })); K._pi = 0; K._hi = 0;
    K._rings = Array.from({ length: 18 }, () => { const r = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false })); r.visible = false; K.scene.add(r); return { m: r, t: 0, d: 1, r: 1 }; }); K._ri = 0;
    K._beams = Array.from({ length: 48 }, () => { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); b.visible = false; b.frustumCulled = false; K.scene.add(b); return { m: b, t: 0, d: 1, w: 1 }; }); K._bi = 0;
  },
  burst(x, y, z, color, n = 10, o = {}) {
    const c = Array.isArray(color) ? color : [color], sp = o.sp ?? 8, up = o.up ?? .6;
    for (let i = 0; i < n; i++) { const p = K._pp[K._pi], a = rnd(TAU), e = rnd(-1, 1) * (1 - up) + rnd() * up, s = sp * rnd(.3, 1), ce = Math.sqrt(Math.max(0, 1 - e * e)); K._pi = (K._pi + 1) % K.PN;
      p.x = x + rnd(-1, 1) * (o.r || 0); p.y = y + rnd(-1, 1) * (o.ry ?? o.r ?? 0); p.z = z + rnd(-1, 1) * (o.r || 0); p.vx = Math.cos(a) * ce * s + (o.vx || 0); p.vy = e * s + (o.vy || 0); p.vz = Math.sin(a) * ce * s + (o.vz || 0);
      p.l = p.L = (o.life || .6) * rnd(.6, 1.2); p.s = (o.size || .25) * rnd(.6, 1.4); p.g = o.g ?? 16; p.f = o.floor ?? -1e9; p.dr = o.drag ?? 1; p.grow = o.grow || 0; p.st = o.stretch || 0; _c.set(pick(c)); p.r1 = _c.r; p.g1 = _c.g; p.b1 = _c.b; p.a = rnd(TAU); }
  },
  ring(x, y, z, color, r = 4, d = .35, o = {}) { const q = K._rings[K._ri = (K._ri + 1) % 18]; q.t = q.d = d; q.r = r; q.m.position.set(x, y, z); q.m.material.color.set(color); q.m.visible = true; if (o.face) q.m.lookAt(K.cam.position); else q.m.rotation.set(-Math.PI / 2, 0, 0); q.a = o.a ?? .85; },
  beam(a, b, color, w = .12, d = .1) { const q = K._beams[K._bi = (K._bi + 1) % 48], L = a.distanceTo(b); if (L < .01) return; q.t = q.d = d; q.w = w; q.m.material.color.set(color); q.m.position.copy(a).add(b).multiplyScalar(.5); q.m.lookAt(b); q.m.scale.set(w, w, L); q.m.visible = true; },
  _fx(dt) {
    const m = K._pm; let k = 0; const col = m.instanceColor.array;
    for (const p of K._pp) { if (p.l <= 0) continue; p.l -= dt; if (p.l <= 0) continue; const f = Math.exp(-p.dr * dt); p.vx *= f; p.vz *= f; p.vy = p.vy * f - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.f) { p.y = p.f; p.vy *= -.35; p.vx *= .7; p.vz *= .7; }
      const u = p.l / p.L, s = p.grow ? p.s * (1 + p.grow * (1 - u)) * Math.min(1, u * 3) : p.s * u; p.a += dt * 6;
      _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(p.a, p.a * .7, 0)), _s.set(s, s, s)); m.setMatrixAt(k, _m); col[k * 3] = p.r1; col[k * 3 + 1] = p.g1; col[k * 3 + 2] = p.b1; k++; }
    m.count = k; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
    for (const q of K._rings) if (q.t > 0) { q.t -= dt; const u = 1 - q.t / q.d; const s = q.r * (1 - (1 - u) ** 3); q.m.scale.set(s, s, s); q.m.material.opacity = (1 - u) * q.a; if (q.t <= 0) q.m.visible = false; }
    for (const q of K._beams) if (q.t > 0) { q.t -= dt; const u = Math.max(0, q.t / q.d); q.m.scale.x = q.m.scale.y = q.w * (.3 + .7 * u); q.m.material.opacity = u; if (q.t <= 0) q.m.visible = false; }
  },
  // ---------- HUD ----------
  _hud: {}, _pops: [], _popI: 0, _marks: [], _markN: 0,
  hudReset() { $('bars').innerHTML = $('stats').innerHTML = $('marks').innerHTML = $('pops').innerHTML = ''; K._hud = {}; K._marks = []; K._markN = 0; K._popI = 0; K._pops = Array.from({ length: 22 }, () => { const e = document.createElement('i'); $('pops').append(e); return { e, t: 0, p: V() }; }); K.note(''); $('say').className = ''; $('hint').textContent = ''; },
  bar(id, label, v, color = '#fff') { v = clamp(v); let h = K._hud[id]; if (!h) { const d = document.createElement('div'); d.innerHTML = '<b></b><s><u></u></s>'; d.firstChild.textContent = label; $('bars').append(d); h = K._hud[id] = { d, l: d.firstChild, u: d.querySelector('u'), v: -1 }; } if (h.L !== label) h.l.textContent = h.L = label; if (Math.abs(h.v - v) > .004 || h.c !== color) { h.v = v; h.c = color; h.u.style.transform = `scaleX(${v})`; h.u.style.background = color; } },
  unbar(id) { const h = K._hud[id]; if (h) { h.d.remove(); delete K._hud[id]; } },
  stat(id, label, v) { let h = K._hud[id]; if (!h) { const d = document.createElement('div'); d.innerHTML = '<b></b><em></em>'; $('stats').append(d); h = K._hud[id] = { d }; } const s = String(v); if (h.v !== s || h.l !== label) { h.v = s; h.l = label; h.d.firstChild.textContent = label; h.d.lastChild.textContent = s; } },
  note(t) { if (K._note !== t) { K._note = t; $('note').textContent = t; } },
  hint(t) { const s = K.glyphs(t); if (K._hint !== s) { K._hint = s; $('hint').innerHTML = s; } },
  say(a, b = '', t = 2) { const e = $('say'); e.firstChild.textContent = a; e.lastChild.textContent = b; e.className = 'on'; K._sayT = t; },
  pop(x, y, z, txt, color = '#fff', size = 1) { const p = K._pops[K._popI = (K._popI + 1) % K._pops.length]; p.t = .8; p.p.set(x, y, z); p.e.textContent = txt; p.e.style.color = color; p.s = size; },
  mark(x, y, z, o = {}) { // immediate mode screen marker; call every frame
    let q = K._marks[K._markN]; if (!q) { const e = document.createElement('i'); $('marks').append(e); q = { e }; K._marks.push(q); } K._markN++;
    _p.set(x, y, z).project(K.cam); let sx = _p.x, sy = _p.y; const back = _p.z > 1; if (back) { sx = -sx; sy = -sy; }
    const lim = o.lim || .9, off = back || Math.abs(sx) > lim || Math.abs(sy) > lim; if (off && !o.edge) { q.e.style.display = 'none'; return !off; }
    let rot = 0; if (off) { const m = Math.max(Math.abs(sx), Math.abs(sy)) || 1; sx = sx / m * lim; sy = sy / m * lim; rot = Math.atan2(-sy * innerHeight, sx * innerWidth); }
    const c = off ? 'edge' : o.cls || 'dot'; if (q.c !== c) q.e.className = q.c = c; const t = off ? '' : o.txt || ''; if (q.t !== t) q.e.textContent = q.t = t; q.e.style.display = ''; q.e.style.color = o.c || '#fff';
    q.e.style.transform = `translate(${(sx * .5 + .5) * innerWidth}px,${(-sy * .5 + .5) * innerHeight}px) translate(-50%,-50%) rotate(${rot}rad) scale(${o.s || 1})`; return !off;
  },
  _hudTick(dt) {
    for (let i = K._markN; i < K._marks.length; i++) K._marks[i].e.style.display = 'none';
    for (const p of K._pops) { if (p.t <= 0) { if (p.on) { p.on = false; p.e.style.opacity = 0; } continue; } p.t -= dt; p.on = true; p.p.y += dt * 2.2; _p.copy(p.p).project(K.cam); if (_p.z > 1) { p.e.style.opacity = 0; continue; } p.e.style.opacity = Math.min(1, p.t * 3); p.e.style.transform = `translate(${(_p.x * .5 + .5) * innerWidth}px,${(-_p.y * .5 + .5) * innerHeight}px) translate(-50%,-50%) scale(${p.s * (1 + Math.max(0, p.t - .65) * 3)})`; }
    if (K._sayT > 0 && (K._sayT -= dt) <= 0) $('say').className = '';
    if (K._fl > 0) { K._fl -= dt * 1.6; $('flash').style.opacity = Math.max(0, K._fl); }
  },
  // ---------- button names ----------
  padId: '', padName(id) { K.padId = id; K.relabel?.(); },
  get ps() { return K.opt.names === 'auto' ? !/xbox|xinput|045e|microsoft/i.test(K.padId) : K.opt.names === 'ps'; },
  label(b) { const ps = K.ps; return ({ a: ps ? '✕' : 'A', b: ps ? '○' : 'B', x: ps ? '□' : 'X', y: ps ? '△' : 'Y', lb: ps ? 'L1' : 'LB', rb: ps ? 'R1' : 'RB', lt: ps ? 'L2' : 'LT', rt: ps ? 'R2' : 'RT', ls: 'Left stick', rs: 'Right stick', start: ps ? 'Options' : 'Menu', dp: 'D-pad' })[b] || b; },
  glyphs(t) { return t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]).replace(/\{(\w+)\}/g, (_, b) => `<kbd class="k-${b}">${K.label(b)}</kbd>`); },
  // ---------- flow ----------
  gate: 0, gated: false,
  lockInput(t = .35) { K.gate = t; K.gated = true; In.clear(); }, // menus need every button released first, then a fresh press
  ready(dt) { if (!K.gated) return true; K.gate -= dt; if (K.gate <= 0 && !In.any) { K.gated = false; eatEdges(); return true; } return false; },
  async open(id, skipIntro) {
    const meta = K.list.find(g => g.id === id); if (!meta) return; K.meta = meta; K.show('load');
    const mod = await import(`./games/${id}.js`); K.start(mod.default, skipIntro);
  },
  start(make, skipIntro) {
    K.dispose(); K.make = make; K.hudReset(); K.trauma = K.stopT = K.slowT = 0; K.slowS = 1; K.heat = .3; K.mus = K.meta.music; K._step = 0; K.time = 0; K.over = null; K.simming = false;
    K.game = make(K); K.resize(); if (skipIntro) { K.show('play'); In.clear(); } else { K.show('intro'); K.lockInput(.3); }
    K.game.intro?.(0);
  },
  finish(win, title, rows, score) { // the world keeps moving; results only appear once the moment has played out
    if (K.over) return; const key = 'best.' + K.meta.id, old = store(key), best = score !== undefined && (old === null || old === undefined || score > old); if (best) store(key, score);
    if (win) store('won.' + K.meta.id, 1); K.over = { win, title, rows, score, best, old, t: 2.6 }; K.slow(.35, 1.1); K.say(title, '', 2.6); K.snd(win ? 'good' : 'big');
  },
  show(s) { K.state = s; document.body.dataset.s = s; K.onshow?.(s); if (s !== 'play') document.exitPointerLock?.(); },
  dispose() { const s = K.scene; if (!s) return; K.game?.dispose?.(); s.traverse(o => { o.geometry?.dispose(); const m = o.material; if (m) for (const q of Array.isArray(m) ? m : [m]) { q.map?.dispose(); q.dispose(); } o.shadow?.map?.dispose(); }); K.scene = K.game = null; },
  resize() { const w = innerWidth, h = innerHeight; K.R.setPixelRatio(K.pr); K.R.setSize(w, h, false); if (K.cam) { K.cam.aspect = w / h; K.cam.updateProjectionMatrix(); } },
  boot(canvas) {
    K.R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); K.R.shadowMap.enabled = true; K.R.shadowMap.type = THREE.PCFShadowMap; K.pr = Math.min(devicePixelRatio || 1, 2); addEventListener('resize', K.resize); K.resize();
    let last = performance.now(), slowN = 0, n = 0, acc = 0;
    const loop = t => { requestAnimationFrame(loop); if (K.manual) { last = t; return; } const raw = Math.min((t - last) / 1000, .1); last = t; K.frame(raw);
      if (K.state === 'play') { n++; acc += raw; if (n === 50) { if (acc / n > .0215 && K.pr > .8) { if (++slowN > 1) { K.pr = Math.max(.8, K.pr * .82); K.resize(); slowN = 0; } } else slowN = 0; n = 0; acc = 0; } } }; requestAnimationFrame(loop);
    document.addEventListener('visibilitychange', () => { if (document.hidden && K.state === 'play') K.show('paused'); });
  },
  frame(raw) {
    poll(raw); K._music(); K._humTick(); K.ui?.(raw);
    if (!K.game) return; const st = K.state;
    if (st === 'play') {
      if (In.hit('start') && !K.over) { K.show('paused'); K.lockInput(.15); return K.render(0); }
      K.step(raw);
    } else if (st === 'intro') { K._markN = 0; K.game.intro?.(raw); K._fx(raw); K._hudTick(raw); }
    else if (st === 'results') { K._markN = 0; K._fx(raw); K._hudTick(raw); }
    if (st !== 'paused') K.render(raw);
  },
  step(raw) {
    let dt = Math.min(raw, 1 / 20); if (K.slowT > 0) { K.slowT -= dt; dt *= K.slowS; if (K.slowT <= 0) K.slowS = 1; }
    if (K.stopT > 0) { K.stopT -= raw; K._fx(raw * .15); K._hudTick(raw); return; }
    K._markN = 0; const n = dt > 1 / 50 ? 2 : 1; for (let i = 0; i < n; i++) { K.time += dt / n; K.game.update(dt / n); K._markN = i < n - 1 ? 0 : K._markN; eatEdges(); }
    K._fx(dt); K._hudTick(raw); K.trauma = Math.max(0, K.trauma - raw * 1.7); K.fovKick = damp(K.fovKick, 0, 5, raw);
    if (K.over && (K.over.t -= raw) <= 0 && K.state === 'play') { K.show('results'); K.lockInput(.6); }
  },
  render() {
    const c = K.cam, s = K.scene; if (!s || K.simming) return; K.sky.position.copy(c.position);
    if (K.shR) { const f = K.focus; K.sun.target.position.copy(f); K.sun.position.copy(f).addScaledVector(K.sunDir, 120); }
    const T = K.trauma * K.trauma, k = performance.now() * .03, ox = c.position.x, oy = c.position.y, oz = c.position.z, q = _qs.copy(c.quaternion), D = K.game.shakeScale || 1;
    if (T > .001) { c.position.x += Math.sin(k * 1.1) * T * .9 * D; c.position.y += Math.sin(k * 1.7 + 1) * T * .8 * D; c.position.z += Math.sin(k * 1.3 + 2) * T * .6 * D; c.rotateZ(Math.sin(k * .9) * T * .045); }
    const f = K.baseFov * (innerWidth < innerHeight ? 1.25 : 1) + K.fovKick; if (Math.abs(c.fov - f) > .05) { c.fov = f; c.updateProjectionMatrix(); }
    K.R.render(s, c); c.position.set(ox, oy, oz); c.quaternion.copy(q);
  },
  rs(dt, sens = 2.6) { const f = v => Math.sign(v) * Math.min(2.5, Math.abs(v) ** 1.5); return [-f(In.rx) * sens * dt, f(In.ry) * sens * .7 * dt * (K.opt.inv ? -1 : 1)]; }, // camera look: [yaw, pitch]
};
const _qs = new THREE.Quaternion();
K.PN = 900; window.__K = K;

// Instanced crowd. add() returns a plain object you own; set o.dead=true to drop it, then call sync() once per frame.
export class Crowd {
  constructor(geo, max, o = {}) { if (Array.isArray(geo)) geo = merge(geo); this.max = max; this.unit = o.unit; this.items = []; const m = this.m = new THREE.InstancedMesh(geo, o.mat || K.mat, max); m.count = 0; m.frustumCulled = false; m.castShadow = o.cast !== false && !o.mat; m.receiveShadow = !o.mat; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); K.scene.add(m); }
  add(o) { if (this.items.length >= this.max) return null; const d = Object.assign({ x: 0, y: 0, z: 0, ry: 0, rx: 0, rz: 0, s: 1, flash: 0, tint: null }, o); this.items.push(d); return d; }
  sync(dt = 0) {
    const a = this.items; let n = 0; for (const o of a) if (!o.dead) a[n++] = o; a.length = n; const m = this.m, c = m.instanceColor.array;
    for (let i = 0; i < n; i++) { const o = a[i]; _m.compose(_p.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.rx, o.ry, o.rz, 'YXZ')), this.unit ? _s.set(1, 1, 1) : _s.set(o.s * (o.sx || 1), o.s * (o.sy || 1), o.s * (o.sz || 1))); m.setMatrixAt(i, _m); if (o.flash > 0) { o.flash -= dt; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 6; } else if (o.tint) { c[i * 3] = o.tint[0]; c[i * 3 + 1] = o.tint[1]; c[i * 3 + 2] = o.tint[2]; } else c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 1; }
    _e.order = 'XYZ'; m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
}
// Spatial hash for crowds that push each other apart
export class Grid {
  constructor(cell = 3) { this.c = cell; this.m = new Map(); }
  fill(list) { this.m.clear(); for (const o of list) { if (o.dead) continue; const k = Math.floor(o.x / this.c) * 4096 + Math.floor(o.z / this.c); const b = this.m.get(k); b ? b.push(o) : this.m.set(k, [o]); } }
  near(x, z, r, f) { const c = this.c, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), z0 = Math.floor((z - r) / c), z1 = Math.floor((z + r) / c); for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const b = this.m.get(i * 4096 + j); if (b) for (const o of b) f(o); } }
  push(list, rad) { this.fill(list); for (const o of list) this.near(o.x, o.z, rad * 2, p => { if (p === o || p.dead) return; const dx = o.x - p.x, dz = o.z - p.z, R = (o.r || rad) + (p.r || rad), d = dx * dx + dz * dz; if (d < R * R && d > 1e-5) { const l = Math.sqrt(d), k = (R - l) / l * .25; o.x += dx * k; o.z += dz * k; p.x -= dx * k; p.z -= dz * k; } }); }
}
// Ribbon trail between two moving edges
export class Trail {
  constructor(color, n = 18, o = {}) { this.n = n; this.p = []; const g = this.g = new THREE.BufferGeometry(); this.a = new Float32Array(n * 6); this.c = new Float32Array(n * 8); g.setAttribute('position', new THREE.BufferAttribute(this.a, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 4)); const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); this.col = new THREE.Color(color); this.al = o.a ?? .7; this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending })); this.m.frustumCulled = false; K.scene.add(this.m); this.p = []; }
  push(ax, ay, az, bx, by, bz) { this.p.unshift([ax, ay, az, bx, by, bz]); if (this.p.length > this.n) this.p.pop(); this.draw(); }
  fade() { if (this.p.length) { this.p.pop(); this.p.length && this.p.pop(); } this.draw(); }
  clear() { this.p.length = 0; this.draw(); }
  draw() { const L = this.p.length; this.m.visible = L > 1; if (L < 2) return; for (let i = 0; i < this.n; i++) { const q = this.p[Math.min(i, L - 1)]; this.a.set(q, i * 6); const al = this.al * (1 - i / L); for (let j = 0; j < 2; j++) { const o = i * 8 + j * 4; this.c[o] = this.col.r; this.c[o + 1] = this.col.g; this.c[o + 2] = this.col.b; this.c[o + 3] = Math.max(0, al); } } this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true; }
}
// Straight-flying projectiles, drawn as one instanced mesh pointing along +z
export class Shots extends Crowd {
  fire(x, y, z, vx, vy, vz, o = {}) { return this.add({ x, y, z, vx, vy, vz, life: 3, ry: Math.atan2(vx, vz), rx: -Math.atan2(vy, hyp(vx, vz)), ...o }); }
  aim(x, y, z, tx, ty, tz, sp, o = {}, spread = 0) { let dx = tx - x + rnd(-1, 1) * spread, dy = ty - y + rnd(-1, 1) * spread, dz = tz - z + rnd(-1, 1) * spread; const l = hyp(dx, dy, dz) || 1; return this.fire(x, y, z, dx / l * sp, dy / l * sp, dz / l * sp, o); }
  tick(dt, f) { for (const o of this.items) { if (o.dead) continue; if (o.g) { o.vy -= o.g * dt; o.rx = -Math.atan2(o.vy, hyp(o.vx, o.vz)); } o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if ((o.life -= dt) <= 0) { o.dead = true; o.end?.(o); } else if (f(o)) o.dead = true; } this.sync(dt); }
}
