// Helpers for the test skater, run in the page.
export const skate = () => {
  window.hd = s => { const v = s.v; return Math.hypot(v.x, v.z) > .6 ? Math.atan2(v.x, v.z) : Math.atan2(s.F.x, s.F.z); };
  window.wr = a => ((a + Math.PI) % 6.28318 + 6.28318) % 6.28318 - Math.PI;
  // stick to turn toward a point
  window.aim = (s, x, z, k = 3) => Math.max(-1, Math.min(1, -wr(Math.atan2(x - s.p.x, z - s.p.z) - hd(s)) * k));
  // put the skater somewhere, rolling
  window.put = (x, y, z, h, v = 12) => { const D = __K.game.dbg, s = D.s; s.p.set(x, D.P.at(x, z, y + .5), z); s.v.set(Math.sin(h) * v, 0, Math.cos(h) * v); s.F.copy(s.v).normalize(); s.mode = 'ground'; s.n.set(0, 1, 0); s.chain.length = 0; s.base = 0; s.mul = 0; s.vert = s.rail = s.fl = s.gr = null; s.man = 0; s.spin = 0; s.rest = false; s.f = null; s.cr = 0; s.held = s.rel = false; s.on = null; s.onT = 9; D.cam.yaw = h + Math.PI; D.cam.x = x; D.cam.y = s.p.y + 1.3; D.cam.z = z; __K.time += 1; };
};
