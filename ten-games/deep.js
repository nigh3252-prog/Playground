// Engine for the ten large games: solid levels with patterned surfaces, a body that walks on them,
// follow camera, saves, controller menus, dialogue, and long arranged music. Sits on top of kit.js.
import { THREE, K, In, clamp, lerp, damp, wrap, turn, hyp, rnd, TAU } from './kit.js';

// ---------- seeded numbers ----------
export const seeded = s => { s = (s * 2654435761 + 1013904223) >>> 0; const f = (a = 1, b) => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; const u = ((t ^ t >>> 14) >>> 0) / 4294967296; return b === undefined ? u * a : a + u * (b - a); }; f.int = (a, b) => Math.floor(f(a, b + 1)); f.pick = a => a[Math.floor(f() * a.length)]; f.mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }; return f; };
export const hash = (x, y = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
export const fbm = (x, y, n = 3) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += noise(x, y) * a; x = x * 2.03 + 17; y = y * 2.03 + 31; a *= .5; } return s; };

// ---------- saves ----------
export class Save { constructor(id, d) { this.id = id; this.fresh = d; this.d = Object.assign(structuredClone(d), K.store('deep.' + id) || {}); } put() { this.d.at = Date.now(); K.store('deep.' + this.id, this.d); K.onsave?.(this.id, this.d); } wipe() { this.d = structuredClone(this.fresh); this.put(); } get used() { return !!this.d.at; } }

// ---------- patterned surface material ----------
export const PAT = { none: 0, brick: 1, plank: 2, soil: 3, tile: 4, panel: 5, rock: 6, window: 7, stripe: 8, slab: 9 };
export function surface() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float pat; varying float vPat; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPat=pat; vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vPat; varying vec3 vW;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float edge(vec2 f,vec2 w){vec2 a=min(f,1.-f)/w;return clamp(min(a.x,a.y),0.,1.);}
vec3 patt(vec3 c,float k,vec3 w,vec3 n){ if(k<.5)return c; vec3 a=abs(n); bool up=a.y>.55; vec2 u=up?w.xz:a.x>a.z?w.zy:w.xy; float m=1.;
 if(k<1.5){vec2 q=u/vec2(1.1,.5);q.x+=mod(floor(q.y),2.)*.5;vec2 i=floor(q);m=mix(.62,.86+h21(i)*.26,edge(fract(q),vec2(.05,.1)));}
 else if(k<2.5){vec2 q=up?u.yx/vec2(3.2,.45):u/vec2(3.2,.45);q.x+=h21(vec2(floor(q.y),3.))*7.;m=mix(.6,.84+h21(floor(q))*.28,edge(fract(q),vec2(.012,.08)))*(.95+.08*vn(q*vec2(9.,3.)));}
 else if(k<3.5){float v=vn(u*.22)*.5+vn(u*1.1)*.3+vn(u*5.)*.25;m=.74+v*.5;}
 else if(k<4.5){vec2 q=u/2.;vec2 i=floor(q);m=mix(.66,.92+mod(i.x+i.y,2.)*.13+h21(i)*.08,edge(fract(q),vec2(.03)));}
 else if(k<5.5){vec2 q=u/vec2(2.4,1.6);vec2 i=floor(q);vec2 f=fract(q);m=mix(.58,.94+h21(i)*.12,edge(f,vec2(.025,.035)));vec2 b=abs(f-.5);if(b.x>.43&&b.x<.46&&b.y>.4&&b.y<.44)m*=.7;}
 else if(k<6.5){float s=vn(vec2(w.y*1.4+vn(w.xz*.3)*2.,(w.x+w.z)*.12));m=.7+s*.4+vn(u*1.7)*.18;}
 else if(k<7.5){if(up)m=.95;else{vec2 q=u/vec2(2.2,3.);vec2 i=floor(q),f=fract(q);float in1=step(.22,f.x)*step(f.x,.78)*step(.25,f.y)*step(f.y,.8);float l=h21(i);c=mix(c,l>.72?vec3(1.,.82,.5)*.95:vec3(.10,.14,.2)+l*.08,in1);}}
 else if(k<8.5){float s=step(.5,fract((u.x+u.y)*.35));m=mix(1.,.28,s);}
 else{vec2 q=u/vec2(3.4,2.2);q.x+=mod(floor(q.y),2.)*.5+h21(vec2(floor(q.y),1.))*.3;vec2 i=floor(q);m=mix(.6,.84+h21(i)*.24,edge(fract(q),vec2(.02,.03)))*(.92+vn(u*2.)*.14);}
 float d=distance(w,cameraPosition);return mix(c*m,c*.93,smoothstep(60.,150.,d));}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=patt(diffuseColor.rgb,vPat,vW,normalize(cross(dFdx(vW),dFdy(vW))));');
  };
  return m;
}
const C = new THREE.Color();
// Collects quads into one buffer
export class Build {
  constructor() { this.p = []; this.c = []; this.k = []; this.n = []; }
  col(c) { if (Array.isArray(c)) { C.set(c[0]); return [C.r * c[1], C.g * c[1], C.b * c[1]]; } C.set(c); return [C.r, C.g, C.b]; }
  tri(a, b, d, c, k = 0, sh = [1, 1, 1]) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = hyp(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; [a, b, d].forEach((q, i) => { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(c[0] * sh[i], c[1] * sh[i], c[2] * sh[i]); this.k.push(k); }); }
  quad(a, b, d, e, c, k = 0, s0 = 1, s1 = s0) { this.tri(a, b, d, c, k, [s0, s0, s1]); this.tri(a, d, e, c, k, [s0, s1, s1]); }
  get empty() { return !this.p.length; }
  mesh(mat, o = {}) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('pat', new THREE.Float32BufferAttribute(this.k, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = o.cast !== false; m.receiveShadow = true; (o.to || K.scene).add(m); return m; }
}

// ---------- solid world ----------
// A solid is a box (hw, hd, turned by ry) or cylinder (r) from y0 up to y1. `lo` gives a ramp: the top falls from y1 at local -z to lo at local +z.
export class World {
  constructor(o = {}) { this.o = o; this.all = []; this.dyn = []; this.grid = new Map(); this.cs = 8; this.ground = o.ground || null; this.step = o.step ?? .55; this.kill = o.kill ?? -60; this.mat = surface(); this.meshes = []; this.stamp = 1; }
  box(x, y0, z, w, h, d, c = '#888', o = {}) { return this.add({ x, z, hw: w / 2, hd: d / 2, y0, y1: y0 + h, c, ...o }); }
  cyl(x, y0, z, r, h, c = '#888', o = {}) { return this.add({ x, z, r, hw: r, hd: r, y0, y1: y0 + h, c, ...o }); }
  ramp(x, y0, z, w, d, h, ry, c = '#888', o = {}) { return this.add({ x, z, hw: w / 2, hd: d / 2, y0: y0 - (o.base ?? .6), y1: y0 + h, lo: y0, ry, c, ...o }); }
  add(s) { s.ry ||= 0; s.cs = Math.cos(s.ry); s.sn = Math.sin(s.ry); s.id = this.all.length; this.all.push(s); if (s.move || s.dynamic) { s.ox = s.x; s.oz = s.z; s.oy = s.y0; s.vx = s.vy = s.vz = 0; this.dyn.push(s); } else this._put(s); return s; }
  _span(s) { const a = Math.abs(s.cs), b = Math.abs(s.sn), ex = s.hw * a + s.hd * b, ez = s.hw * b + s.hd * a, c = this.cs; return [Math.floor((s.x - ex) / c), Math.floor((s.x + ex) / c), Math.floor((s.z - ez) / c), Math.floor((s.z + ez) / c)]; }
  _put(s) { const [a, b, c, d] = this._span(s); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const k = i * 8192 + j, l = this.grid.get(k); l ? l.push(s) : this.grid.set(k, [s]); } }
  remove(s) { s.gone = true; if (s.mesh) s.mesh.visible = false; }
  near(x, z, r, f) { const c = this.cs, st = ++this.stamp, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), z0 = Math.floor((z - r) / c), z1 = Math.floor((z + r) / c); for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const l = this.grid.get(i * 8192 + j); if (l) for (const s of l) if (s.q !== st && !s.gone) { s.q = st; f(s); } } for (const s of this.dyn) if (!s.gone) f(s); }
  local(s, x, z) { const dx = x - s.x, dz = z - s.z; return [dx * s.cs - dz * s.sn, dx * s.sn + dz * s.cs]; }
  top(s, x, z) { if (s.lo === undefined) return s.y1; const lz = (x - s.x) * s.sn + (z - s.z) * s.cs; return lerp(s.y1, s.lo, clamp((lz + s.hd) / (2 * s.hd))); }
  over(s, x, z, pad = 0) { if (s.r) return hyp(x - s.x, z - s.z) < s.r + pad; const [a, b] = this.local(s, x, z); return Math.abs(a) < s.hw + pad && Math.abs(b) < s.hd + pad; }
  // highest floor at or under y
  floor(x, z, y = 1e9, pad = 0, out) { let f = this.ground ? this.ground(x, z) : -1e9, on = null; if (f === null || f === undefined || f > y) f = -1e9; this.near(x, z, 1 + pad, s => { if (s.ghost || !this.over(s, x, z, pad)) return; const t = this.top(s, x, z); if (t <= y && t > f) { f = t; on = s; } }); if (out) out.on = on; return f; }
  // move a body {x,y,z,vx,vy,vz,r,h}; sets on, wall, hitHead, landed (fall speed when it lands)
  move(b, dt) {
    const sp = hyp(b.vx, b.vz) * dt, n = Math.max(1, Math.min(6, Math.ceil(sp / (b.r * .8)))); b.wall = null; b.wallN = null; b.hitHead = false; b.landed = 0; if (b.on && b.on.vx !== undefined && !b.on.gone) { b.x += b.on.vx * dt; b.z += b.on.vz * dt; if (b.on.vy) b.y += b.on.vy * dt; } for (let i = 0; i < n; i++) this._move(b, dt / n); return b;
  }
  _move(b, dt) {
    const r = b.r, st = b.on || b.gr ? this.step : .12, py = b.y; b.x += b.vx * dt; b.z += b.vz * dt;
    if (this.ground && !b.fly) { const g = this.ground(b.x, b.z); if (g !== null && g > b.y + st * .8) { const e = .4, gx = (this.ground(b.x + e, b.z) - this.ground(b.x - e, b.z)) / (2 * e), gz = (this.ground(b.x, b.z + e) - this.ground(b.x, b.z - e)) / (2 * e), l = hyp(gx, gz); if (l > 1.1) { const nx = -gx / l, nz = -gz / l, d = b.vx * nx + b.vz * nz; b.x -= b.vx * dt; b.z -= b.vz * dt; if (d < 0) { b.x += (b.vx - nx * d) * dt; b.z += (b.vz - nz * d) * dt; } b.wall = { terrain: true }; b.wallN = [nx, nz]; } } }
    this.near(b.x, b.z, r + .1, s => {
      if (s.ghost || s.oneway || b.skip === s) return; if (b.y + b.h <= s.y0 + .02) return; const t = this.top(s, b.x, b.z); if (b.y >= t - st) return;
      if (s.r) { const dx = b.x - s.x, dz = b.z - s.z, d = hyp(dx, dz), R = s.r + r; if (d < R) { const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0; b.x = s.x + nx * R; b.z = s.z + nz * R; this._wall(b, s, nx, nz); } return; }
      const [lx, lz] = this.local(s, b.x, b.z), cx = clamp(lx, -s.hw, s.hw), cz = clamp(lz, -s.hd, s.hd); let dx = lx - cx, dz = lz - cz, d = hyp(dx, dz), nx, nz, p;
      if (d >= r) return; if (d > 1e-5) { nx = dx / d; nz = dz / d; p = r - d; } else { const ax = s.hw - Math.abs(lx), az = s.hd - Math.abs(lz); if (s.lo !== undefined && b.y > s.lo - .1 && lz > s.hd * .9) return; if (ax < az) { nx = Math.sign(lx) || 1; nz = 0; p = ax + r; } else { nx = 0; nz = Math.sign(lz) || 1; p = az + r; } }
      const wx = nx * s.cs + nz * s.sn, wz = -nx * s.sn + nz * s.cs; b.x += wx * p; b.z += wz * p; this._wall(b, s, wx, wz);
    });
    b.y += b.vy * dt; const o = _o, wasOn = b.on || b.gr; let f = this.ground && !b.fly ? this.ground(b.x, b.z) : -1e9; if (f === null || f === undefined) f = -1e9; o.on = null; let cl = 1e9, cs = null; const lim = Math.max(py, b.y) + st;
    this.near(b.x, b.z, r, s => { if (s.ghost || b.skip === s) return; const pad = r * .45; if (!this.over(s, b.x, b.z, pad)) return; const t = this.top(s, b.x, b.z); if (t <= (s.oneway ? py + .12 : lim) && t > f) { f = t; o.on = s; } if (!s.oneway && s.y0 >= py + b.h - .3 && s.y0 < cl) { cl = s.y0; cs = s; } });
    b.floor = f; if (b.y + b.h > cl && b.vy > 0) { b.y = cl - b.h; b.vy = 0; b.hitHead = cs; }
    if (b.vy <= 0.01 && (b.y <= f || wasOn && b.y - f < (b.snap ?? .45) && !b.noSnap)) { if (!wasOn) b.landed = Math.max(b.landed, -b.vy || .01); b.y = f; b.vy = 0; b.on = o.on; b.gr = true; } else { b.gr = false; b.on = null; }
  }
  _wall(b, s, nx, nz) { const v = b.vx * nx + b.vz * nz; if (v < 0) { b.hitV = -v; if (!b.keepV) { b.vx -= nx * v; b.vz -= nz * v; } } b.wall = s; b.wallN = [nx, nz]; }
  // first hit along a segment: returns {t, s, x, y, z} or null
  ray(ax, ay, az, bx, by, bz, o = {}) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = hyp(dx, dz); let best = 1, hs = null, st = ++this.stamp; const c = this.cs, test = s => {
      if (s.gone || s.ghost || s.noRay || o.skip === s) return; let t0 = 0, t1 = best;
      if (dy) { let a = (s.y0 - ay) / dy, b = (s.y1 - ay) / dy; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); } else if (ay < s.y0 || ay > s.y1) return; if (t0 >= t1) return;
      if (s.r) { const ex = ax - s.x, ez = az - s.z, A = dx * dx + dz * dz, B = ex * dx + ez * dz, D = ex * ex + ez * ez - s.r * s.r; if (A < 1e-9) { if (D > 0) return; } else { const q = B * B - A * D; if (q < 0) return; const e = Math.sqrt(q); t0 = Math.max(t0, (-B - e) / A); t1 = Math.min(t1, (-B + e) / A); } }
      else { const [lx, lz] = this.local(s, ax, az), ex = dx * s.cs - dz * s.sn, ez = dx * s.sn + dz * s.cs; for (const [p, d, h] of [[lx, ex, s.hw], [lz, ez, s.hd]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) return; } else { let a = (-h - p) / d, b = (h - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); } } }
      if (t0 < t1 && t0 < best) { best = t0; hs = s; } };
    const n = Math.ceil(L / c * 2) + 1; for (let i = 0; i <= n; i++) { const x = ax + dx * i / n, z = az + dz * i / n, l = this.grid.get(Math.floor(x / c) * 8192 + Math.floor(z / c)); if (l) for (const s of l) if (s.q !== st) { s.q = st; test(s); } } for (const s of this.dyn) test(s);
    if (this.ground) { const m = Math.min(24, Math.ceil(L / 2) + 2); for (let i = 1; i <= m; i++) { const t = i / m; if (t >= best) break; const g = this.ground(ax + dx * t, az + dz * t); if (g !== null && ay + dy * t < g) { best = t; hs = { terrain: true }; break; } } }
    return hs ? { t: best, s: hs, x: ax + dx * best, y: ay + dy * best, z: az + dz * best } : null;
  }
  clear(ax, ay, az, bx, by, bz) { return !this.ray(ax, ay, az, bx, by, bz); }
  // moving solids: s.move(s, time) sets s.x, s.y, s.z offsets by returning [x, y, z, ry?]
  tick(dt, time) { for (const s of this.dyn) { if (s.gone) continue; if (s.move) { const q = s.move(time, s), y = q[1]; s.vx = (q[0] - s.x) / dt; s.vz = (q[2] - s.z) / dt; s.vy = (y - s.y0) / dt; if (Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vz) > 90) s.vx = s.vy = s.vz = 0; const h = s.y1 - s.y0; s.x = q[0]; s.z = q[2]; s.y0 = y; s.y1 = y + h; if (q[3] !== undefined) { s.ry = q[3]; s.cs = Math.cos(s.ry); s.sn = Math.sin(s.ry); } } if (s.mesh) { s.mesh.position.set(s.x, s.y0, s.z); s.mesh.rotation.y = s.ry; } } }
  shape(B, s, x = s.x, z = s.z, dy = 0, rot = true) {
    if (s.hide) return; const c = B.col(s.c), t = B.col(s.t || s.c), k = PAT[s.p] ?? PAT[this.o.pat] ?? 0, kt = PAT[s.pt] ?? k, cs = rot ? s.cs : 1, sn = rot ? s.sn : 0, y0 = s.y0 + dy, W = (a, y, b) => [x + a * cs + b * sn, y, z - a * sn + b * cs], dk = s.flat ? 1 : .62, hgt = s.y1 - s.y0;
    if (s.r) { const n = s.n || (s.r > 3 ? 18 : 12), y1 = s.y1 + dy, r1 = s.rt ?? s.r, a = []; for (let i = 0; i < n; i++) { const q = i / n * TAU; a.push([Math.cos(q), Math.sin(q)]); } for (let i = 0; i < n; i++) { const p = a[i], q = a[(i + 1) % n]; B.quad([x + q[0] * s.r, y0, z + q[1] * s.r], [x + p[0] * s.r, y0, z + p[1] * s.r], [x + p[0] * r1, y1, z + p[1] * r1], [x + q[0] * r1, y1, z + q[1] * r1], c, k, hgt > 2 ? dk : .85, 1); B.tri([x, y1, z], [x + q[0] * r1, y1, z + q[1] * r1], [x + p[0] * r1, y1, z + p[1] * r1], t, kt, [1, 1, 1]); if (s.under) B.tri([x, y0, z], [x + p[0] * s.r, y0, z + p[1] * s.r], [x + q[0] * s.r, y0, z + q[1] * s.r], c, k, [.5, .5, .5]); } return; }
    const w = s.hw, d = s.hd, a = s.y1 + dy, b = (s.lo ?? s.y1) + dy, sh = hgt > 2 ? dk : .85;
    const no = s.no || ''; // sides left open so a camera outside can look in
    B.quad(W(-w, b, d), W(w, b, d), W(w, a, -d), W(-w, a, -d), t, kt); if (!no.includes('f')) B.quad(W(-w, y0, d), W(w, y0, d), W(w, b, d), W(-w, b, d), c, k, sh, 1); if (!no.includes('b')) B.quad(W(w, y0, -d), W(-w, y0, -d), W(-w, a, -d), W(w, a, -d), c, k, sh, 1); if (!no.includes('r')) B.quad(W(w, y0, d), W(w, y0, -d), W(w, a, -d), W(w, b, d), c, k, sh, 1); if (!no.includes('l')) B.quad(W(-w, y0, -d), W(-w, y0, d), W(-w, b, d), W(-w, a, -d), c, k, sh, 1); if (s.under || y0 > .5) B.quad(W(-w, y0, -d), W(w, y0, -d), W(w, y0, d), W(-w, y0, d), c, k, .5);
    if (s.trim && s.lo === undefined) { const q = B.col(s.trim), e = .12, f = .28; for (const [x0, z0, x1, z1] of [[-w - e, d, w + e, d + e], [-w - e, -d - e, w + e, -d], [-w - e, -d, -w, d], [w, -d, w + e, d]]) { const P = (i, y, j) => W(i, y, j); B.quad(P(x0, a + .02, z1), P(x1, a + .02, z1), P(x1, a + .02, z0), P(x0, a + .02, z0), q); B.quad(P(x0, a - f, z1), P(x1, a - f, z1), P(x1, a, z1), P(x0, a, z1), q); B.quad(P(x1, a - f, z0), P(x0, a - f, z0), P(x0, a, z0), P(x1, a, z0), q); B.quad(P(x1, a - f, z1), P(x1, a - f, z0), P(x1, a, z0), P(x1, a, z1), q); B.quad(P(x0, a - f, z0), P(x0, a - f, z1), P(x0, a, z1), P(x0, a, z0), q); } }
  }
  build(cell = 40, extra) { const M = new Map(), get = (x, z) => { const k = Math.floor(x / cell) + ',' + Math.floor(z / cell); let b = M.get(k); if (!b) M.set(k, b = new Build()); return b; }; for (const s of this.all) { if (s.dynamic || s.move || s.own) { const B = new Build(); this.shape(B, s, 0, 0, -s.y0, false); if (!B.empty) { s.mesh = B.mesh(this.mat); s.mesh.position.set(s.x, s.y0, s.z); s.mesh.rotation.y = s.ry; } } else this.shape(get(s.x, s.z), s); } extra?.(get); for (const b of M.values()) if (!b.empty) this.meshes.push(b.mesh(this.mat)); return this; }
  // terrain mesh from the ground function
  terrain(x0, z0, x1, z1, step, color, pat = 'soil', chunk = 24) { const k = PAT[pat]; for (let cx = x0; cx < x1 - .01; cx += step * chunk) for (let cz = z0; cz < z1 - .01; cz += step * chunk) { const B = new Build(); for (let i = 0; i < chunk; i++) for (let j = 0; j < chunk; j++) { const x = cx + i * step, z = cz + j * step; if (x >= x1 - .01 || z >= z1 - .01) continue; const a = this.ground(x, z), b = this.ground(x + step, z), c = this.ground(x + step, z + step), d = this.ground(x, z + step); if (a === null || b === null || c === null || d === null) continue; const nrm = 1 / Math.sqrt(1 + ((b - a) / step) ** 2 + ((d - a) / step) ** 2), col = B.col(color(x + step / 2, z + step / 2, (a + c) / 2, nrm)); B.tri([x, a, z], [x, d, z + step], [x + step, c, z + step], col, k); B.tri([x, a, z], [x + step, c, z + step], [x + step, b, z], col, k); } if (!B.empty) this.meshes.push(B.mesh(this.mat, { cast: false })); } }
}
const _o = { on: null };

// ---------- follow camera ----------
export class Cam {
  constructor(o = {}) { Object.assign(this, { yaw: 0, pitch: .35, dist: 8, h: 1.6, x: 0, y: 0, z: 0, d: 8, auto: 1.4, idle: 9, pmin: -.35, pmax: 1.25, side: 0, ...o }); }
  snap(t) { this.x = t.x; this.y = t.y + this.h; this.z = t.z; this.d = this.dist; }
  // o.lock: point to keep in view; o.move: horizontal speed for the gentle drift behind you
  tick(dt, t, w, o = {}) {
    const [a, b] = K.rs(dt); if (a || b) this.idle = 0; else this.idle += dt; this.yaw = wrap(this.yaw + a); this.pitch = clamp(this.pitch + b, this.pmin, this.pmax);
    if (o.lock) { const ya = Math.atan2(t.x - o.lock.x, t.z - o.lock.z); this.yaw += wrap(ya - this.yaw) * (1 - Math.exp(-5 * dt)); if (o.lockPitch !== undefined) this.pitch = damp(this.pitch, o.lockPitch, 3, dt); } else if (o.face !== undefined && this.idle > .9 && this.auto) { const d = wrap(o.face + Math.PI - this.yaw), s = Math.sin(d) * (1 - Math.max(0, -Math.cos(d))); this.yaw += s * this.auto * dt * clamp((o.move || 0) / 6); }
    this.x = damp(this.x, t.x, 14, dt); this.z = damp(this.z, t.z, 14, dt); this.y = damp(this.y, t.y + this.h, o.soft ? 5 : 11, dt);
    const D = o.dist || this.dist, cp = Math.cos(this.pitch), dx = Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp, sx = Math.cos(this.yaw) * this.side, sz = -Math.sin(this.yaw) * this.side, ox = this.x + sx, oy = this.y, oz = this.z + sz; let want = D; const h = w?.ray(ox, oy, oz, ox + dx * (D + .5), oy + dy * (D + .5), oz + dz * (D + .5)); if (h) want = Math.max(1.2, h.t * (D + .5) - .5); this.d = want < this.d ? damp(this.d, want, 26, dt) : damp(this.d, want, 3.5, dt);
    K.cam.position.set(ox + dx * this.d, oy + dy * this.d, oz + dz * this.d); K.cam.lookAt(ox, oy, oz); K.focus.set(t.x, t.y, t.z);
  }
  // stick direction in world space
  dir(lx = In.lx, ly = In.ly) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return [lx * c + ly * s, -lx * s + ly * c]; }
}

// ---------- on-screen panels: menus, talk, map ----------
const css = `#ui{position:fixed;inset:0;pointer-events:none;font-size:18px}#ui>*{position:absolute}
#um{inset:0;display:none;pointer-events:auto;background:#0b0a0cd9;padding:calc(16px + var(--t)) calc(24px + var(--r)) calc(14px + var(--b)) calc(24px + var(--l));grid-template:auto minmax(0,1fr) auto/minmax(0,1fr) minmax(0,.9fr);gap:8px 28px}#um.on{display:grid}#um.clear{background:linear-gradient(90deg,#0b0a0ce6 0,#0b0a0cb0 45%,#0b0a0c22)}#um.full{grid-template-columns:minmax(0,1fr)}
#um h2{grid-column:1/-1;margin:0;font-weight:900;font-size:clamp(28px,4.4vw,56px);line-height:.95}#um h2 small{font-weight:500;font-size:.42em;margin-left:14px;opacity:.85}
#ul{overflow:hidden auto;display:grid;gap:4px;align-content:start;scrollbar-width:none;padding:3px}#ul button{display:flex;gap:10px;justify-content:space-between;align-items:center;min-height:42px;padding:4px 14px;background:#fff1;border-radius:3px;font-weight:700;font-size:20px;line-height:1.1}#ul button.on{background:#fff;color:#111}#ul button.off{opacity:.45}#ul em{font-style:normal;font-weight:500;font-size:16px;text-align:right}#ul i{width:14px;height:14px;border-radius:50%;flex:none;margin-right:-2px}
#us{font-size:clamp(16px,1.5vw,19px);overflow:hidden}#us h3{margin:0 0 4px;font-size:clamp(20px,2.4vw,30px);font-weight:900;line-height:1}#us p{margin:0 0 8px}#us .bars{display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 12px;align-items:center;font-size:16px}#us .bars s{height:8px;background:#fff2;display:block}#us .bars u{display:block;height:100%;background:#fff}#us canvas{width:100%;height:auto;max-height:52vh;object-fit:contain}
#uf{grid-column:1/-1;font-weight:700;font-size:16px;display:flex;gap:18px;flex-wrap:wrap}#uf kbd{margin-right:6px}
#ut{left:50%;bottom:calc(14px + var(--b));transform:translateX(-50%);width:min(760px,92vw);background:#0b0a0ce8;padding:12px 18px 14px;display:none;border-radius:4px;font-size:clamp(17px,1.9vw,22px);line-height:1.3;min-height:92px}#ut.on{display:block}#ut b{display:block;font-weight:900;font-size:17px;margin-bottom:2px}#ut span{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}#ut span a{padding:4px 14px;background:#fff2;border-radius:3px;font-weight:700}#ut span a.on{background:#fff;color:#111}#ut kbd{position:absolute;right:12px;bottom:10px;font-size:14px}
#uo{left:calc(16px + var(--l));bottom:calc(16px + var(--b));font-weight:700;font-size:20px;text-shadow:0 1px 4px #000;opacity:0;transition:opacity .3s;max-width:44vw}#uo.on{opacity:1}
#ub{left:50%;bottom:calc(18px + var(--b));transform:translateX(-50%);width:min(440px,50vw);display:none;font-weight:700;text-align:center;text-shadow:0 1px 3px #000}#ub.on{display:block}#ub s{display:block;height:9px;background:#0008;margin-top:3px}#ub u{display:block;height:100%;background:#fff;transform-origin:0 0}
#uk{inset:0;background:#000;opacity:0}#uw{left:0;right:0;top:36%;text-align:center;font-weight:900;font-size:clamp(28px,4.6vw,64px);line-height:1;text-shadow:0 2px 14px #000;opacity:0;transition:opacity .5s}#uw.on{opacity:1}#uw small{display:block;font-size:.42em;font-weight:500;margin-top:6px}
body[data-s=menu] #ui,body[data-s=intro] #ui,body[data-s=paused] #ui{display:none}
@media(max-width:640px){#um{grid-template:auto minmax(0,1fr) auto auto/minmax(0,1fr)}#us{max-height:30vh}}`;
let root; const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);
export const UI = {
  m: null, stack: [], t: null, q: [], gate: 0, rep: 0, repN: 0, fadeT: 0, fadeD: 0, fadeF: null,
  reset() { if (!root) { const s = document.createElement('style'); s.textContent = css; document.head.append(s); root = document.createElement('div'); root.id = 'ui'; root.innerHTML = '<div id="uw"></div><div id="uo"></div><div id="ub"><b></b><s><u></u></s></div><div id="uk"></div><section id="um"><h2></h2><div id="ul"></div><div id="us"></div><div id="uf"></div></section><div id="ut"></div>'; document.body.append(root); $('ul').onclick = e => { const b = e.target.closest('button'); if (b && UI.m) { K.unlock(); UI.m.i = +b.dataset.i; UI.draw(); UI.choose(); } }; $('ut').onclick = e => { const a = e.target.closest('a'); if (a && UI.t) UI.t.i = +a.dataset.i; UI.next(); }; } UI.m = UI.t = null; UI.stack = []; UI.q = []; $('um').className = $('ut').className = $('uo').className = $('uw').className = $('ub').className = ''; $('uk').style.opacity = 0; UI.fadeT = 0; UI.fadeF = null; UI.boss = null; },
  // {title, sub, items:[{t,n,dot,off,go}], cols, side:(item,i)=>html or node, back, keys, clear, full, x:(item)=>…, xn:'label', start}
  menu(m, keep) { m.items = m.items.filter(Boolean); m.i = clamp(m.i ?? 0, 0, Math.max(0, m.items.length - 1)); if (keep && UI.m) UI.stack.push(UI.m); UI.m = m; UI.gate = Math.max(UI.gate, m.gate ?? .12); UI.wait = true; UI.draw(true); return m; },
  close() { UI.m = null; UI.stack = []; $('um').className = ''; In.clear(); },
  back() { const p = UI.stack.pop(); if (p) { p.fresh?.(p); UI.menu(p); } else UI.close(); },
  draw(full) { const m = UI.m; if (!m) return; $('um').className = 'on' + (m.clear ? ' clear' : '') + (m.side ? '' : ' full'); $('um').querySelector('h2').innerHTML = esc(m.title) + (m.sub ? `<small>${esc(m.sub)}</small>` : ''); const L = $('ul'); L.style.gridTemplateColumns = `repeat(${m.cols || 1},minmax(0,1fr))`; L.innerHTML = m.items.map((o, i) => `<button data-i="${i}" class="${i === m.i ? 'on' : ''}${o.off ? ' off' : ''}">${o.dot ? `<i style="background:${o.dot}"></i>` : ''}<span style="flex:1">${esc(o.t)}</span>${o.n !== undefined && o.n !== '' ? `<em>${esc(o.n)}</em>` : ''}</button>`).join(''); UI.focus(); $('uf').innerHTML = m.keys ? m.keys.map(k => `<span>${K.glyphs(`{${k[0]}}`)}${esc(k[1])}</span>`).join('') : `<span>${K.glyphs('{a}')}${m.an || 'Choose'}</span>${m.xn ? `<span>${K.glyphs('{x}')}${m.xn}</span>` : ''}${m.back !== null ? `<span>${K.glyphs('{b}')}${m.bn || 'Back'}</span>` : ''}`; },
  focus() { const m = UI.m, L = $('ul'); [...L.children].forEach((b, i) => b.classList.toggle('on', i === m.i)); L.children[m.i]?.scrollIntoView({ block: 'nearest' }); const s = $('us'); if (m.side) { const h = m.side(m.items[m.i], m.i); if (h instanceof Node) s.replaceChildren(h); else s.innerHTML = h || ''; } else s.innerHTML = ''; m.on?.(m.items[m.i], m.i); },
  choose() { const m = UI.m, o = m?.items[m.i]; if (!o) return; if (o.off) { K.snd('back'); if (typeof o.off === 'string') UI.toast(o.off); return; } K.snd('ui'); (o.go || m.pick)?.(o, m.i); },
  nav(dt) { const x = In.now.right - In.now.left || (Math.abs(In.lx) > .55 ? Math.sign(In.lx) : 0), y = In.now.down - In.now.up || (Math.abs(In.ly) > .55 ? Math.sign(In.ly) : 0); if (!x && !y) { UI.rep = 0; UI.repN = 0; return null; } if ((UI.rep -= dt) > 0) return null; UI.rep = UI.repN++ ? .1 : .3; return [x, y]; },
  bars(rows) { return `<div class="bars">${rows.map(r => `<b>${esc(r[0])}</b><s><u style="width:${clamp(r[1]) * 100}%${r[2] ? `;background:${r[2]}` : ''}"></u></s>`).join('')}</div>`; },
  // lines: strings or [who, text]; choices optional: [[label, fn], …]
  talk(who, lines, done, choices) { if (!Array.isArray(lines)) lines = [lines]; UI.t = { who, lines, k: 0, n: 0, done, choices, i: 0 }; UI.gate = .1; UI.wait = true; UI.line(); },
  line() { const t = UI.t, l = t.lines[t.k], w = Array.isArray(l) ? l[0] : t.who; t.txt = Array.isArray(l) ? l[1] : l; t.n = 0; $('ut').className = 'on'; $('ut').innerHTML = `${w ? `<b>${esc(w)}</b>` : ''}<p style="margin:0"></p>`; },
  next() { const t = UI.t; if (!t) return; if (t.n < t.txt.length) { t.n = t.txt.length; return UI.lineDraw(); } if (++t.k < t.lines.length) { K.snd('tick'); return UI.line(); } const c = t.choices?.[t.i]; UI.t = null; $('ut').className = ''; In.clear(); K.snd('tick'); t.done?.(t.i); c?.[1]?.(); },
  lineDraw() { const t = UI.t, p = $('ut').querySelector('p'); if (p) p.textContent = t.txt.slice(0, t.n); if (t.n >= t.txt.length && !t.shown) { t.shown = t.k; } if (t.n >= t.txt.length && t.k === t.lines.length - 1 && t.choices && !$('ut').querySelector('span')) { const s = document.createElement('span'); s.innerHTML = t.choices.map((c, i) => `<a data-i="${i}" class="${i === t.i ? 'on' : ''}">${esc(c[0])}</a>`).join(''); $('ut').append(s); } },
  toast(t, s = 3) { const e = $('uo'); e.textContent = t; e.className = 'on'; UI.toastT = s; },
  title(a, b = '', t = 2.6) { const e = $('uw'); e.innerHTML = esc(a) + (b ? `<small>${esc(b)}</small>` : ''); e.className = 'on'; UI.titleT = t; },
  bossBar(name, v) { const e = $('ub'); if (v === undefined || v <= 0) { e.className = ''; return; } e.className = 'on'; if (e.firstChild.textContent !== name) e.firstChild.textContent = name; e.querySelector('u').style.transform = `scaleX(${clamp(v)})`; },
  fade(f, d = .28) { if (UI.fadeF) return; UI.fadeF = f; UI.fadeD = d; UI.fadeT = d; },
  // call once per update; true means a panel is open and the world should hold still
  tick(dt) {
    if (UI.toastT > 0 && (UI.toastT -= dt) <= 0) $('uo').className = ''; if (UI.titleT > 0 && (UI.titleT -= dt) <= 0) $('uw').className = '';
    if (UI.fadeF) { UI.fadeT -= dt; $('uk').style.opacity = clamp(1 - UI.fadeT / UI.fadeD); if (UI.fadeT <= 0) { const f = UI.fadeF; UI.fadeF = null; f(); UI.fadeOut = UI.fadeD; } return true; } if (UI.fadeOut > 0) { UI.fadeOut -= dt; $('uk').style.opacity = clamp(UI.fadeOut / UI.fadeD); }
    if (!UI.m && !UI.t) return false; UI.gate -= dt; if (UI.wait) { if (UI.gate > 0 || In.any) { if (UI.t && UI.t.n < UI.t.txt.length) { UI.t.n += dt * 60; UI.lineDraw(); } return true; } UI.wait = false; In.clear(); }
    if (UI.t) { const t = UI.t; if (t.n < t.txt.length) { t.n = Math.min(t.txt.length, t.n + dt * 60); UI.lineDraw(); } if (t.choices && t.n >= t.txt.length) { const n = UI.nav(dt); if (n && n[0]) { t.i = (t.i + n[0] + t.choices.length) % t.choices.length; $('ut').querySelectorAll('a').forEach((a, i) => a.classList.toggle('on', i === t.i)); K.snd('tick'); } } if (In.hit('a') || In.hit('b')) UI.next(); return true; }
    const m = UI.m, n = UI.nav(dt); if (n) { const c = m.cols || 1, L = m.items.length; if (n[0] && m.lr) m.lr(m.items[m.i], n[0]); else { let i = m.i + (c > 1 ? n[0] + n[1] * c : n[1]); if (i < 0) i += L; if (i >= L) i -= L; m.i = clamp(i, 0, L - 1); UI.focus(); } K.snd('tick'); }
    if (In.hit('a')) UI.choose(); else if (In.hit('b') && m.back !== null) { K.snd('back'); m.back ? m.back() : UI.back(); } else if (In.hit('x') && m.x) m.x(m.items[m.i], m.i); else if (In.hit('y') && m.y) m.y(m.items[m.i], m.i); else if (In.hit('lb') && m.lb) m.lb(); else if (In.hit('rb') && m.rb) m.rb(); m.tick?.(dt); return true;
  },
};
export const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };

// ---------- long music: composed from a seed, played as an arrangement of eight-bar sections ----------
const MODES = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], major: [0, 2, 4, 5, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10], phryg: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11] };
const PROG = { major: [[0, 4, 5, 3], [0, 3, 4, 0], [5, 3, 0, 4], [3, 4, 5, 0]], minor: [[0, 5, 2, 6], [0, 3, 6, 2], [5, 6, 0, 0], [3, 0, 4, 0]], dorian: [[0, 3, 0, 6], [0, 2, 3, 0], [6, 3, 0, 0]], mixo: [[0, 6, 3, 0], [3, 0, 6, 0], [0, 3, 6, 3]], phryg: [[0, 1, 0, 6], [5, 1, 0, 0], [3, 1, 0, 0]], lydian: [[0, 1, 0, 4], [4, 1, 5, 0]] };
const DRUM = { calm: ['................', '............x...', '..x...x...x...x.'], walk: ['x.......x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.'], drive: ['x...x...x...x...', '....x.......x...', '..x...x...x...x.'], race: ['x..x..x.x..x....', '....x.......x..x', 'xxx.xxx.xxx.xxx.'], march: ['x...x.x.x...x...', 'x..xx.x.x..xx.xx', '................'], heavy: ['x..x....x.x.....', '....x.......x...', 'x...x...x...x...'], funk: ['x..x..x...x.x...', '....x..x.x..x...', 'x.xxx.x.x.xxx.x.'], none: ['................', '................', '................'], swing: ['x.....x...x.....', '....x.......x...', 'x..x.xx..x.xx..x'] };
export function song(seed, o = {}) {
  const r = seeded(seed), mode = o.mode || 'minor', S = MODES[mode], root = (o.root || 45), bpm = o.bpm || 110, feel = DRUM[o.feel || 'walk'], deg = (d, oct = 0) => { const n = S.length, i = ((d % n) + n) % n; return S[i] + 12 * (Math.floor(d / n) + oct); };
  const motif = () => { const m = []; let s = 0; while (s < 16) { const l = r.pick(o.fast ? [1, 1, 2, 2, 3] : [2, 2, 3, 4, 4, 6]); m.push([s, Math.min(l, 16 - s), r() < .18 ? null : r.int(-2, 2)]); s += l; } return m; };
  const part = () => { const pr = r.pick(PROG[mode]), a = motif(), b = motif(), bars = []; let last = r.int(7, 9); for (let i = 0; i < 8; i++) { const c = pr[i % 4], m = i % 4 === 3 ? b : i % 2 ? a.map((x, j) => j > a.length - 3 ? [x[0], x[1], x[2] === null ? 0 : -x[2]] : x) : a, N = {}; for (const [s, l, d] of m) { if (d === null) continue; let n = last + d; if (s % 8 === 0) { const t = [c, c + 2, c + 4, c + 7, c + 9, c + 11]; n = t.reduce((p, q) => Math.abs(q - n) < Math.abs(p - n) ? q : p); } n = clamp(n, 4, 13); last = n; N[s] = [deg(n), l]; } bars.push({ c, N }); } return bars; };
  const A = part(), B = part(), Cc = part(), form = o.form || 'iABACBAb', bassP = { calm: 'x.......x.......', walk: 'x...x...x...x...', drive: 'x.x.x.x.x.x.x.x.', race: 'x.xxx.xxx.xxx.xx', march: 'x...x...x...x...', heavy: 'x..x..x...x..x..', funk: 'x..x..xx..x.x.x.', none: 'x...............', swing: 'x..x..x..x..x.x.' }[o.feel || 'walk'];
  const lead = o.lead || 'square', pad = o.pad ?? .12, arp = o.arp ?? 0, echo = o.echo ?? 0;
  return { bpm, o, tick(ac, out, nz) {
    const s = 60 / bpm / 4; if (K._next < ac.currentTime) K._next = ac.currentTime + .05;
    while (K._next < ac.currentTime + .14) {
      const st = K._step, i = st % 16, bar = Math.floor(st / 16), sec = form[Math.floor(bar / 8) % form.length], P = { A, B, C: Cc, i: A, b: Cc }[sec], q = P[bar % 8], t = K._next + (o.feel === 'swing' && i % 2 ? s * .3 : 0), vol = K.opt.music / 10 * .42 * (K.state === 'paused' ? .3 : 1) * (o.vol || 1), hot = K.heat, f = n => 440 * Math.pow(2, (root + n - 69) / 12);
      const tone = (w, fr, d, v, cut, at = 0) => { const a = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; a.type = w; a.frequency.value = fr; const T = t + at; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v * vol, T + .012); g.gain.exponentialRampToValueAtTime(.0008, T + d); a.connect(l); l.connect(g); g.connect(out); a.start(T); a.stop(T + d + .02); };
      const nse = (d, v, hp) => { const n = ac.createBufferSource(), g = ac.createGain(), l = ac.createBiquadFilter(); l.type = 'highpass'; l.frequency.value = hp; n.buffer = nz; g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); n.connect(l); l.connect(g); g.connect(out); n.start(t, Math.random() * .5); n.stop(t + d); };
      const quiet = sec === 'i' || sec === 'b', fill = bar % 8 === 7 && i > 11; if (feel[0][i] === 'x' && !(sec === 'i' && bar % 8 < 4)) { const a = ac.createOscillator(), g = ac.createGain(); a.frequency.setValueAtTime(125, t); a.frequency.exponentialRampToValueAtTime(40, t + .12); g.gain.setValueAtTime(.75 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .19); a.connect(g); g.connect(out); a.start(t); a.stop(t + .2); }
      if ((feel[1][i] === 'x' && !quiet) || (fill && i % 2 && o.feel !== 'calm')) nse(.13, .32, 1500); if (feel[2][i] === 'x' && (!quiet || i % 4 === 0)) nse(.03, .12, 7500);
      if (bassP[i] === 'x') tone(o.bass || 'sawtooth', f(deg(q.c, -2) + (i === 14 ? 7 : 0)), s * 1.9, .3, 280 + hot * 500);
      if (pad && i === 0) for (const d of [0, 2, 4]) tone(o.padW || 'triangle', f(deg(q.c + d, 0)), s * 15, pad, 1100);
      if (arp && i % 2 === 0 && (!quiet || arp > .1)) tone('triangle', f(deg(q.c + [0, 2, 4, 7, 4, 2, 9, 4][(i >> 1) % 8], 1)), s * 2.2, arp, 2600);
      const n = q.N[i]; if (n && sec !== 'i' && !(sec === 'b' && bar % 8 < 4)) { const d = s * n[1] * 1.1 + .06; tone(lead, f(n[0] + (sec === 'C' ? 12 : 0) - 0), d, .1, 2400); if (echo) tone(lead, f(n[0]), d, .1 * echo, 1400, s * 3); }
      K._next += s; K._step++;
    }
  } };
}
let cur = ''; export const play = (key, seed, o) => { if (cur === key && K.mus) return; cur = key; K.mus = seed === null ? null : song(seed, o); K._step = 0; };
export const deepReset = () => { cur = ''; UI.reset(); };

// swap in a fresh scene while the same game keeps running
export function stage(o) { const s = K.scene; if (s) s.traverse(q => { q.geometry?.dispose(); const m = q.material; if (m) for (const a of Array.isArray(m) ? m : [m]) { a.map?.dispose(); a.dispose(); } q.shadow?.map?.dispose(); }); const n = K.world(o); K.hudReset(); K.trauma = 0; K.resize(); return n; }
