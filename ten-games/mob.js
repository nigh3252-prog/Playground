// Launchable crowds: instanced little people who walk, get thrown, and knock each other over in turn.
import { K, Grid, box, cyl, cone, ball, glow, rnd, clamp, hyp, turn, TAU } from './kit.js';
// A small figure about 1.8 tall, feet at the origin, facing +z
export const person = ({ cloth = '#555', trim = '#888', skin = '#d9a27c', leg = '#333', w = 1, h = 1, extra = [] } = {}) => [
  box(.2 * w, .62 * h, .24 * w, leg, -.15 * w, .31 * h, 0), box(.2 * w, .62 * h, .24 * w, leg, .15 * w, .31 * h, 0), box(.62 * w, .66 * h, .4 * w, cloth, 0, .95 * h, 0), box(.64 * w, .1 * h, .42 * w, trim, 0, .68 * h, 0),
  box(.16 * w, .58 * h, .2 * w, trim, -.4 * w, .96 * h, .04), box(.16 * w, .58 * h, .2 * w, trim, .4 * w, .96 * h, .04), box(.34 * w, .34 * h, .34 * w, skin, 0, 1.47 * h, 0), ...extra];
export class Mob {
  // kinds: { name: { geo, max, hp, r, sp, w } }; o: { G, bowl, floor(x,z), onKill, onBowl, onLand }
  constructor(kinds, o = {}) { this.o = Object.assign({ G: 40, bowl: 9, floor: () => 0 }, o); this.k = {}; this.all = []; this.grid = new Grid(o.cell || 3); for (const n in kinds) this.k[n] = { hp: 10, r: .5, sp: 3, w: 1, name: n, ...kinds[n], crowd: K.crowd(kinds[n].geo, kinds[n].max || 120) }; }
  add(kind, x, z, o = {}) { const T = this.k[kind], m = T.crowd.add({ x, z, kind, T, hp: T.hp, r: T.r, ry: rnd(TAU), vx: 0, vy: 0, vz: 0, ph: rnd(TAU), S: 1, t: 0, cd: rnd(.5, 2), born: .3, ...o }); if (m) { m.s = .01; this.all.push(m); } return m; }
  live() { let n = 0; for (const m of this.all) if (!m.killed) n++; return n; }
  near(x, z, r, f) { this.grid.near(x, z, r + 1.5, m => { if (!m.dead && !m.killed && hyp(m.x - x, m.z - z) < r + m.r) f(m); }); }
  // closest living target, preferring the way you face
  aim(x, z, ry, r, arc = 9, ok) { let b = null, bs = 1e9; for (const m of this.all) { if (m.killed || m.dead || ok && !ok(m)) continue; const d = hyp(m.x - x, m.z - z); if (d > r + m.r) continue; let a = Math.atan2(m.x - x, m.z - z) - ry; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > arc) continue; const s = d + a * r * .3; if (s < bs) { bs = s; b = m; } } return b; }
  hit(m, dmg, vx = 0, vy = 0, vz = 0, by) {
    if (m.dead || m.gone) return false; m.hp -= dmg; m.flash = .08; if (vy > 0 && !m.T.rooted) { const w = m.T.w; m.air = true; m.vx = vx / w; m.vy = vy / w; m.vz = vz / w; m.spin = rnd(5, 13) * (Math.random() < .5 ? -1 : 1); m.nb = 0; m.wind = 0; m.y = Math.max(m.y, this.o.floor(m.x, m.z) + .05); m.hitBy = by || null; } else { m.x += vx * .02; m.z += vz * .02; }
    if (m.hp <= 0 && !m.killed) { m.killed = true; this.o.onKill?.(m, by); if (!m.air) m.gone = .35; } return true;
  }
  step(dt, think) {
    const { G, bowl, floor } = this.o, A = this.all; this.grid.fill(A);
    for (const m of A) {
      if (m.dead) continue; if (m.born > 0) { m.born -= dt; m.s = m.S * clamp(1 - m.born / .3, .01); }
      if (m.gone > 0) { m.gone -= dt; m.s = m.S * clamp(m.gone / .3, .01); if (m.gone <= 0) { m.dead = true; continue; } }
      if (m.air) {
        m.vy -= G * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt; m.rx += m.spin * dt; const v = hyp(m.vx, m.vy, m.vz), h = hyp(m.vx, m.vz); m.airT = (m.airT || 0) + dt;
        if (h > bowl && !m.gone) this.grid.near(m.x, m.z, m.r + 1, p => { if (p === m || p.air || p.dead || p.killed || p.hitBy === m || Math.abs(p.y - m.y) > 1.9 || hyp(p.x - m.x, p.z - m.z) > p.r + m.r + .25) return; if (this.o.onBowl) this.o.onBowl(m, p, h); else this.hit(p, h * .5, m.vx * .75, 5 + h * .22, m.vz * .75, m); m.vx *= .88; m.vz *= .88; });
        const f = floor(m.x, m.z); if (m.y <= f && m.vy < 0) { if (f < -50) continue; m.y = f; this.o.onLand?.(m, v); if (m.vy < -9 && m.nb++ < 2) { m.vy *= -.42; m.vx *= .72; m.vz *= .72; } else { m.air = false; m.airT = 0; m.vx = m.vy = m.vz = 0; if (m.killed) { m.gone = .7; m.rx = -1.5; m.y = f + .25; } else { m.down = .55; m.rx = -1.5; m.y = f + .25; } } }
        if (m.y < -40) { m.dead = true; if (!m.killed) { m.killed = true; this.o.onKill?.(m); } }
      } else if (m.killed) { /* fading */ } else if (m.down > 0) { m.down -= dt; if (m.down <= 0) { m.rx = 0; m.y = floor(m.x, m.z); m.hitBy = null; } }
      else { const ox = m.x, oz = m.z; think?.(m, dt); if (!m.air) { const sp = hyp(m.x - ox, m.z - oz) / dt; m.ph += sp * dt * 2.6; const k = Math.min(1, sp / 3); m.y = floor(m.x, m.z) + (m.lift || 0) + Math.abs(Math.sin(m.ph)) * .13 * k; m.rz = Math.sin(m.ph) * .1 * k; } }
    }
  }
  apart(rad = .5) { this.grid.push(this.all.filter(m => !m.air && !m.dead && !m.killed && !(m.down > 0)), rad); }
  walk(m, dt, tx, tz, sp, rate = 6) { const a = Math.atan2(tx - m.x, tz - m.z); m.ry = turn(m.ry, a, rate * dt); m.x += Math.sin(m.ry) * sp * dt; m.z += Math.cos(m.ry) * sp * dt; }
  sync(dt) { for (const n in this.k) this.k[n].crowd.sync(dt); let j = 0; const A = this.all; for (const m of A) if (!m.dead) A[j++] = m; A.length = j; }
}
