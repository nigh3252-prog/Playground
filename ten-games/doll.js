// A jointed figure built from boxes: hips, chest, head, two-part arms and legs. Pose by setting joint rotations.
import { K, box, damp, clamp } from './kit.js';
export function doll(o = {}) {
  const c = Object.assign({ cloth: '#444', trim: '#888', skin: '#c99', leg: '#333', boot: '#222', h: 1, w: 1, extra: {} }, o), g = K.group(o.to), w = c.w;
  const J = (to, x, y, z) => { const q = K.group(to); q.position.set(x, y, z); return q; }, M = (parts, to) => K.mesh(parts, { to });
  const hip = J(g, 0, .92, 0), chest = J(hip, 0, .12, 0), head = J(chest, 0, .66, 0);
  M([box(.4 * w, .22, .26 * w, c.leg, 0, 0, 0), box(.44 * w, .07, .3 * w, c.trim, 0, .1, 0)], hip); M([box(.52 * w, .56, .32 * w, c.cloth, 0, .34, 0), box(.36 * w, .3, .06, c.trim, 0, .4, .17 * w), ...(c.extra.chest || [])], chest); M([box(.27, .3, .28, c.skin, 0, .17, 0), ...(c.extra.head || [])], head);
  const limb = (to, x, y, l1, l2, t, c1, c2, end) => { const a = J(to, x, y, 0), b = J(a, 0, -l1, 0); M([box(t, l1, t, c1, 0, -l1 / 2, 0)], a); M([box(t * .9, l2, t * .9, c2, 0, -l2 / 2, 0), ...end], b); return [a, b]; };
  const hand = [box(.15, .16, .16, c.skin, 0, -.36, 0)], boot = [box(.18, .12, .3, c.boot, 0, -.42, .05)];
  const [aL, fL] = limb(chest, .33 * w, .54, .3, .3, .15 * w, c.cloth, c.trim, [...hand, ...(c.extra.handL || [])]), [aR, fR] = limb(chest, -.33 * w, .54, .3, .3, .15 * w, c.cloth, c.trim, [box(.15, .16, .16, c.skin, 0, -.36, 0), ...(c.extra.handR || [])]);
  const [lL, sL] = limb(hip, .13 * w, -.04, .42, .4, .18 * w, c.leg, c.leg, boot), [lR, sR] = limb(hip, -.13 * w, -.04, .42, .4, .18 * w, c.leg, c.leg, [box(.18, .12, .3, c.boot, 0, -.42, .05)]);
  g.scale.setScalar(c.h); const d = { g, hip, chest, head, aL, fL, aR, fR, lL, sL, lR, sR, ph: 0 }, joints = { hip, chest, head, aL, fL, aR, fR, lL, sL, lR, sR };
  // pose({aR:[x,y,z], ...}, k, dt): ease every named joint toward the given rotation
  d.pose = (p, k, dt) => { for (const n in p) { const j = joints[n], t = p[n]; if (!j) continue; if (k > 90) j.rotation.set(t[0], t[1] || 0, t[2] || 0); else { j.rotation.x = damp(j.rotation.x, t[0], k, dt); j.rotation.y = damp(j.rotation.y, t[1] || 0, k, dt); j.rotation.z = damp(j.rotation.z, t[2] || 0, k, dt); } } };
  d.run = (sp, dt, arms = true, dir = 1) => { d.ph += sp * dt * 2.1 * dir; const a = clamp(sp / 7), s = Math.sin(d.ph) * a * .95, q = Math.cos(d.ph) * a; d.pose({ lL: [-s - a * .15, 0, .04], lR: [s - a * .15, 0, -.04], sL: [Math.max(0, q) * 1.3 + .05], sR: [Math.max(0, -q) * 1.3 + .05], chest: [a * .22 * dir, s * .18, 0], ...(arms ? { aL: [s * .9, 0, .12], aR: [-s * .9, 0, -.12], fL: [-.4 - a * .8], fR: [-.4 - a * .8] } : {}) }, 18, dt); hip.position.y = .92 + Math.abs(q) * .07 * a - .02 * a; };
  d.air = dt => d.pose({ lL: [-.9, 0, 0], lR: [.25, 0, 0], sL: [1.3], sR: [.7], chest: [.1], aL: [-.5, 0, .9], aR: [-.5, 0, -.9], fL: [-.5], fR: [-.5] }, 12, dt);
  d.tumble = dt => d.pose({ lL: [-.6, 0, .4], lR: [.4, 0, -.4], sL: [.8], sR: [.4], chest: [-.3], aL: [-1.4, 0, 1], aR: [-1.4, 0, -1], fL: [-.3], fR: [-.3] }, 14, dt);
  return d;
}
