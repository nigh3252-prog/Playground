// All timings are simulation frames at 60 Hz. Rendering and controls live outside the simulation.
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const waves = [
  ["scout", "scout", "scout"],
  ["ram", "scout", "scout", "ram"],
  ["bell", "scout", "ram"],
];
const moves = {
  jab: [4, 15, 13, 116],
  kick: [7, 20, 17, 136],
  drive: [9, 29, 24, 158],
  rise: [5, 24, 8, 138],
  crash: [0, 22, 32, 165],
  dash: [0, 16, 0, 0],
};
const body = (x, y) => ({
  x,
  y,
  z: 0,
  vx: 0,
  vz: 0,
  flash: 0,
  stun: 0,
  mark: 0,
  face: 1,
});
export class Fight {
  constructor() {
    this.p = {
      ...body(350, 400),
      load: 0,
      hp: 100,
      inv: 0,
      cd: 0,
      step: 0,
      link: 0,
      flow: 0,
      stride: 0,
    };
    this.frame =
      this.stop =
      this.slow =
      this.wave =
      this.delay =
      this.combo =
      this.timer =
      this.best =
      this.score =
        0;
    this.events = [];
    this.spawn();
  }
  spawn() {
    this.foes = waves[this.wave].map((kind, i) => {
      const hp = { scout: 55, ram: 85, bell: 305 }[kind];
      return {
        ...body([580, 750, 145, 865][i], [395, 340, 446, 465][i]),
        kind,
        hp,
        max: hp,
        wait: 36 + i * 31,
        wind: 0,
        charge: 0,
        face: i === 2 ? 1 : -1,
      };
    });
    this.emit("wave", this.p);
  }
  emit(type, e, value = 0) {
    this.events.push({ type, x: e.x, y: e.y, z: e.z, value, face: e.face });
  }
  start(name) {
    const p = this.p;
    p.act = { name, t: 0 };
    this.emit(name, p);
  }
  input(key, x, y) {
    const p = this.p;
    if (key === "dash" && !p.cd) {
      const d = Math.hypot(x, y);
      p.dx = d > 0.2 ? x / d : p.face;
      p.dy = d > 0.2 ? y / d : 0;
      p.cd = 33;
      p.inv = 18;
      p.perfect = false;
      p.origin = { x: p.x, y: p.y };
      this.start("dash");
      return true;
    }
    if (p.act) {
      const { name, t } = p.act;
      if (
        (name === "dash" && t < 9) ||
        name === "crash" ||
        (name === "rise" && t < 11)
      )
        return false;
      if (t < moves[name][0] + 3) return false;
    }
    if (Math.abs(x) > 0.25) p.face = Math.sign(x);
    else {
      const near = this.foes
        .filter((e) => Math.abs(e.y - p.y) < 70)
        .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      if (near) p.face = Math.sign(near.x - p.x) || p.face;
    }
    if (key === "jump" && !p.z) {
      p.vz = 12;
      p.act = null;
      this.emit("jump", p);
      return true;
    }
    if (key === "special") {
      const marked = this.foes.filter((e) => e.mark);
      if (!marked.length) {
        if (p.z) return false;
        this.start("drive");
        p.step = 0;
        return true;
      }
      if (p.x > 810) p.face = -1;
      if (p.x < 150) p.face = 1;
      p.load = marked.length;
      p.inv = Math.max(18, p.inv);
      for (const [i, e] of marked.entries()) {
        e.offset = (i - (marked.length - 1) / 2) * 29;
        e.mark = e.wind = e.charge = e.vx = 0;
        e.stun = 44;
        e.reel = 12;
      }
      p.step = 0;
      this.start("rise");
      return true;
    }
    if (key === "attack") {
      if (p.z || p.vz > 0) {
        p.vz = -19;
        this.start("crash");
        return true;
      }
      this.start(["jab", "kick", "drive"][p.step]);
      p.step = (p.step + 1) % 3;
      p.link = 39;
      return true;
    }
    return false;
  }
  hit(e, dmg, push, lift, mark = true) {
    const p = this.p;
    e.hp -= dmg;
    e.flash = 6;
    e.vx = push;
    e.vz = lift;
    e.reel = 0;
    if (mark) e.mark = 180;
    if (e.kind !== "bell" || !e.wind || !mark) {
      e.stun = e.kind === "bell" ? 10 : 22;
      e.wind = e.charge = 0;
    }
    this.combo++;
    this.timer = 115;
    this.best = Math.max(this.best, this.combo);
    this.score += dmg * Math.min(10, this.combo) + (e.hp <= 0 ? 150 : 0);
    this.emit("hit", e, dmg);
    if (e.hp <= 0) this.emit("break", e);
  }
  player(x, y) {
    const p = this.p;
    for (const k of ["cd", "inv", "flash", "flow", "link"]) if (p[k]) p[k]--;
    if (!p.link) p.step = 0;
    if (p.stun) p.stun--;
    else if (this.buffer) {
      if (
        this.input(this.buffer.key, this.buffer.x, this.buffer.y) ||
        !--this.buffer.ttl
      )
        this.buffer = null;
    }
    p.walk = false;
    const a = p.act;
    if (!a && !p.stun) {
      p.x += x * 5.9;
      p.y += y * 4.2;
      if (Math.abs(x) > 0.2) p.face = Math.sign(x);
      p.walk = Math.hypot(x, y) > 0.1;
      if (p.walk) p.stride += 0.52;
    } else if (a) {
      const { name, t } = a,
        [contact, length, dmg, reach] = moves[name];
      if (name === "dash") {
        p.x += p.dx * (16 - t) * 1.2;
        p.y += p.dy * (16 - t) * 0.85;
      } else if (name === "rise") {
        if (t === contact) p.vz = 14;
      } else if (name === "crash") {
        if (p.z > 0) a.t = -1;
        else if (!t) {
          const power = p.load + (p.flow ? 1 : 0);
          const damage = dmg + power * 10;
          for (const e of this.foes)
            if (
              Math.hypot(e.x - p.x, (e.y - p.y) * 1.65) <
              reach + power * 22
            ) {
              this.hit(e, damage, Math.sign(e.x - p.x) * 15, 6, false);
              e.mark = 0;
              if (e.kind === "bell" && e.hp > 0) {
                this.echo = { x: p.x, y: p.y, z: 0, kind: "bell", left: 34 };
                this.emit("warn", this.echo);
              }
            }
          this.emit("slam", p, power);
          this.stop = 6 + power;
          p.flow = p.load = 0;
        }
      } else {
        if (t < contact) p.x += p.face * (name === "drive" ? 9 : 4);
        if (t === contact) {
          this.emit("arc", p, name);
          for (const e of this.foes) {
            const dx = (e.x - p.x) * p.face;
            if (
              dx >= -34 &&
              dx < reach &&
              Math.abs(e.y - p.y) < 52 &&
              e.z < 110
            ) {
              this.hit(
                e,
                dmg,
                p.face * (name === "drive" ? 16 : 4),
                name === "drive" ? 8 : 2,
              );
              this.stop = name === "drive" ? 6 : 3;
            }
          }
        }
      }
      if (++a.t >= length) p.act = null;
    }
    p.x = clamp(p.x, 48, 912);
    p.y = clamp(p.y, 314, 480);
    p.z = Math.max(0, p.z + p.vz);
    p.vz = p.z ? p.vz - 0.85 : 0;
    if (!p.z && a?.name !== "rise" && a?.name !== "crash") p.load = 0;
  }
  hurt(e) {
    const p = this.p;
    if (p.inv) {
      if (p.act?.name === "dash" && p.act.t <= 9 && !p.perfect) {
        p.perfect = true;
        p.flow = 140;
        p.cd = 0;
        this.slow = 24;
        for (const other of this.foes)
          if (Math.abs(other.x - p.x) < 310) other.mark = 180;
        this.emit("perfect", p);
      }
      return;
    }
    p.hp = Math.max(0, p.hp - (e.kind === "bell" ? 22 : 12));
    this.combo = 0;
    p.step = 0;
    p.act = null;
    p.inv = 55;
    p.flash = 10;
    p.stun = 12;
    p.x = clamp(p.x + Math.sign(p.x - e.x) * 36, 48, 912);
    this.stop = 5;
    this.emit("hurt", p);
  }
  enemy(e) {
    const p = this.p;
    if (e.flash) e.flash--;
    if (e.mark) e.mark--;
    if (e.reel) {
      e.x += (p.x + p.face * (76 + e.offset) - e.x) / e.reel;
      e.y += (p.y - e.y) / e.reel;
      e.z += (89 + e.offset * 0.62 - e.z) / e.reel;
      if (!--e.reel) e.vz = 7;
      return;
    }
    e.x = clamp(e.x + e.vx, 42, 918);
    e.vx *= 0.86;
    e.z = Math.max(0, e.z + e.vz);
    e.vz = e.z ? e.vz - 0.85 : 0;
    if (e.stun) {
      e.stun--;
      return;
    }
    if (e.z) return;
    const dx = p.x - e.x,
      dy = p.y - e.y,
      boss = e.kind === "bell";
    // Reward leaving the danger zone during the first nine dash frames.
    const origin = p.act?.name === "dash" && p.act.t <= 9 ? p.origin : p;
    if (e.charge) {
      e.x = clamp(e.x + e.face * 13, 42, 918);
      if (
        [p, origin].some(
          (q) => Math.abs(e.x - q.x) < 65 && Math.abs(e.y - q.y) < 38,
        ) &&
        p.z < 58
      )
        this.hurt(e);
      e.charge--;
      return;
    }
    if (e.wind) {
      if (!--e.wind) {
        e.wait = boss ? 42 : 72;
        if (e.kind === "ram") e.charge = 24;
        else {
          this.emit("pulse", e, boss ? 175 : 96);
          if (
            [p, origin].some(
              (q) =>
                Math.hypot(q.x - e.x, (q.y - e.y) * 1.6) < (boss ? 175 : 96),
            ) &&
            p.z < 60
          )
            this.hurt(e);
        }
      }
      return;
    }
    e.face = Math.sign(dx) || 1;
    const range = { ram: 280, scout: 70, bell: 125 }[e.kind];
    if (e.wait) e.wait--;
    if (Math.abs(dx) < range && Math.abs(dy) < 31 && !e.wait) {
      e.wind = e.windMax = boss ? 44 : e.kind === "ram" ? 38 : 32;
      this.emit("warn", e);
    } else {
      if (Math.abs(dx) > range * 0.75) e.x += e.face * (boss ? 2 : 2.65);
      e.y += clamp(dy, -1.65, 1.65);
      for (const f of this.foes)
        if (e !== f && Math.abs(e.x - f.x) < 62 && Math.abs(e.y - f.y) < 30)
          e.y += Math.sign(e.y - f.y || dx) * 1.9;
      e.y = clamp(e.y, 314, 480);
    }
  }
  tick(x = 0, y = 0, key) {
    if (this.end) return;
    if (key) this.buffer = { key, x, y, ttl: 12 };
    if (this.stop) {
      this.stop--;
      return;
    }
    if (this.slow && --this.slow % 2) return;
    this.frame++;
    if (this.timer && !--this.timer) this.combo = 0;
    this.player(x, y);
    if (this.echo && !--this.echo.left) {
      const q = this.echo,
        p = this.p;
      this.emit("pulse", q, 140);
      const targets = [p];
      if (p.act?.name === "dash" && p.act.t <= 9) targets.push(p.origin);
      if (
        p.z < 60 &&
        targets.some((a) => Math.hypot(q.x - a.x, (q.y - a.y) * 1.6) < 140)
      )
        this.hurt(q);
      this.echo = null;
    }
    this.foes = this.foes.filter((e) => e.hp > 0);
    for (const e of this.foes) this.enemy(e);
    if (!this.p.hp) this.end = "Frame lost";
    else if (!this.foes.length) {
      if (this.wave === waves.length - 1) this.end = "Harbor clear";
      else if (++this.delay === 84) {
        this.delay = 0;
        this.wave++;
        this.p.hp = Math.min(100, this.p.hp + 18);
        this.spawn();
      }
    }
  }
}
