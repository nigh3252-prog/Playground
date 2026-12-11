import { Fight, clamp } from "./combat.mjs";
const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  c = canvas.getContext("2d"),
  art = new Image();
art.src = "../breakwater-frames.webp";
const cyan = "#70ffec",
  gold = "#ffdc85",
  red = "#ff5265",
  ink = "#0b1326",
  white = "#fff6df";
function box(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function oval(x, y, w, h, col, stroke = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, 7);
  if (stroke) {
    c.lineWidth = stroke;
    c.strokeStyle = col;
    c.stroke();
  } else {
    c.fillStyle = col;
    c.fill();
  }
}
function path(col, width, ...pts) {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = col;
    c.stroke();
  } else {
    c.fillStyle = col;
    c.fill();
  }
}
function label(str, x, y, size, col = white, align = "center") {
  c.font = "900 " + size + "px monospace";
  c.textAlign = align;
  c.fillStyle = col;
  c.fillText(str, x, y);
}
function gradient(y, h, ...colors) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  box(-20, y, 1000, h, g);
}
// Cache the dockyard. Only water glints and motes move between frames.
function harbor() {
  gradient(-20, 300, "#242340", "#b95160", "#ff9259", "#ffdd89");
  oval(486, 173, 113, 113, "#ffe891");
  oval(486, 173, 122, 122, "#ffd99999", 2);
  let seed = 73;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 53; i++)
    box(rand() * 960, 60 + rand() * 165, rand() * 220, rand() * 5, "#ffac735e");
  for (let layer = 0; layer < 2; layer++) {
    const col = layer ? "#422b46" : "#a04e56";
    for (let x = -15; x < 1000; x += 19 + rand() * 24) {
      const h =
        (30 + rand() * 128) * (0.19 + Math.abs(x - 480) / 530) + layer * 10;
      box(x, 250 - h, 22 + rand() * 38, h + 15, col);
      box(x + 4, 230 - h, 6, 30, col);
      if (rand() > 0.5) box(x + 5, 227 - h, 4, 3, gold);
      for (let j = 0; j < 5; j++)
        box(x + rand() * 25, 254 - rand() * h, 4, 2, "#ffac70aa");
    }
  }
  for (const side of [-1, 1]) {
    c.save();
    c.translate(480, 0);
    c.scale(side, 1);
    const col = "#201e36";
    path(col, 10, 210, 260, 255, 111, 296, 260);
    path(col, 11, 112, 161, 337, 102);
    path(col, 3, 112, 161, 245, 69, 337, 102);
    box(240, 66, 9, 92, col);
    box(225, 128, 55, 23, col);
    box(132, 157, 2, 46, col);
    box(121, 199, 24, 18, col);
    for (let i = 0; i < 3; i++) {
      const x = 348 + i * 51;
      box(x, 54 - i * 43, 33, 220 + i * 43, col);
      box(x - 5, 63 - i * 43, 43, 6, "#623549");
      box(x, 54 - i * 43, 4, 197 + i * 43, "#e87a56");
    }
    c.beginPath();
    c.moveTo(490, -25);
    c.quadraticCurveTo(310, 170, 90, -35);
    c.strokeStyle = col;
    c.lineWidth = 5;
    c.stroke();
    c.restore();
  }
  gradient(253, 52, "#fd9960", "#432841");
  for (let i = 0; i < 400; i++)
    box(rand() * 960, 253 + rand() * 50, rand() * 64, 2, "#301f415e");
  for (let i = 0; i < 65; i++)
    box(420 + rand() * 106, 253 + rand() * 50, rand() * 38, 2, "#ffe397a0");
  box(0, 273, 960, 4, ink);
  for (let x = 0; x < 960; x += 80) {
    box(x, 270, 7, 35, ink);
    box(x, 268, 7, 3, gold);
  }
  gradient(300, 260, "#654054", "#25283e", "#12182a");
  for (let x = -960; x < 1920; x += 92)
    path("#11172c77", 2, x, 300, 480 + (x - 480) * 2, 540);
  for (const y of [300, 321, 354, 406, 481]) {
    box(0, y, 960, 3, "#11192e");
    box(0, y + 3, 960, 1, "#ec94784a");
    for (let x = 0; x < 960; x += 48) box(x, y + 5, 5, 2, "#e7986855");
  }
  for (let i = 0; i < 130; i++)
    box(rand() * 960, 305 + rand() * 180, rand() * 65, 2, "#ffb58911");
  for (let x = 0; x < 960; x += 36)
    path("#df845c88", 0, x, 485, x + 18, 485, x + 9, 493, x - 9, 493);
  box(0, 495, 960, 45, ink);
  const bg = document.createElement("canvas");
  bg.width = 960;
  bg.height = 540;
  bg.getContext("2d").drawImage(canvas, 0, 0);
  return bg;
}
const background = harbor();
let fight = new Fight(),
  mode = "ready",
  fx = [],
  shake = 0,
  clock = 0,
  muted = false,
  audio;
let record = 0;
try {
  record = Number(localStorage.undertowBest) || 0;
} catch {}
function unlock() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume();
}
function tone(freq, end, duration, vol = 0.08, type = "triangle") {
  if (!audio || muted) return;
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  o.type = type;
  o.frequency.value = freq;
  o.frequency.exponentialRampToValueAtTime(end, t + duration);
  g.gain.value = vol;
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(t + duration);
}
function event(e) {
  const { type: k, value: v } = e;
  if (["hit", "hurt", "slam", "break"].includes(k)) {
    shake = Math.max(shake, k === "hit" ? 4 : 9);
    tone(
      k === "hit" ? 180 + fight.combo * 12 : 120,
      30,
      0.25,
      0.23,
      "sawtooth",
    );
    tone(97, 32, 0.42, 0.34);
    for (let i = 0; i < (k === "hit" ? 10 : 24); i++) {
      const angle = Math.random() * 6.28,
        r = 2 + Math.random() * 12;
      fx.push({
        ...e,
        type: "spark",
        vx: r * Math.cos(angle),
        vy: r * Math.sin(angle),
        color: k === "hurt" ? red : i % 2 ? gold : cyan,
        t: 0,
      });
    }
  } else if (k === "perfect" || k === "rise") {
    tone(260, 1040, 0.32);
    tone(390, 1560, 0.4);
  } else if (k === "warn") tone(360, 500, 0.13, 0.035, "square");
  else if (k === "wave") tone(75, 54, 0.9, 0.2);
  else tone(360, 50, 0.14, 0.055, "sawtooth");
  fx.push({ ...e, t: 0 });
}
function robot(e) {
  const boss = e.kind === "bell",
    ram = e.kind === "ram",
    col = e.flash ? white : boss ? "#f89f43" : ram ? "#d04c59" : "#887e9a";
  c.save();
  c.translate(e.x, e.y - e.z);
  c.scale(e.face * (boss ? 1.7 : 1), boss ? 1.7 : 1);
  c.rotate(e.stun ? -0.21 : e.wind ? 0.09 : 0);
  for (const side of [-1, 1]) {
    const foot = Math.sin(fight.frame * 0.22 + e.x * 0.01) * side * 5;
    for (const d of [0, 12]) {
      const x = side * (33 + d) + foot;
      path(ink, 10, side * 15, -31, x, -22, x + side * 4, -3);
      path(col, 5, side * 15, -34, x, -25, x + side * 4, -6);
      box(x + side * 4 - 7, -6, 14, 6, ink);
    }
  }
  box(-32, -64, 64, 42, ink);
  box(-29, -61, 58, 32, col);
  box(-25, -56, 52, 21, "#30283c");
  box(-19, -52, 43, 13, ink);
  box(4, -50, 18, 7, e.wind ? white : red);
  box(13, -50, 6, 7, white);
  box(-28, -63, 55, 4, "#ffe4be");
  box(-21, -27, 42, 4, "#525166");
  for (let i = 0; i < 4; i++) box(-17 + i * 6, -34, 3, 4, ink);
  if (ram) path(col, 0, 16, -38, 56, -64, 31, -24);
  if (boss)
    for (let i = -1; i <= 1; i++)
      path(gold, 0, i * 19 - 9, -64, i * 22, -86, i * 19 + 8, -64);
  c.restore();
  const y = e.y - e.z - (boss ? 162 : 82);
  box(e.x - 28, y, 56, 6, ink);
  box(e.x - 27, y + 1, (54 * e.hp) / e.max, 4, e.mark ? cyan : red);
  if (e.mark) box(e.x - 27, y + 9, (54 * e.mark) / 180, 2, cyan);
  if (e.wind) label("!", e.x, y - 7, 26, white);
}
function player(p) {
  const a = p.act,
    t = a?.t || 0;
  let cel = p.z
    ? 49 + clamp(Math.floor((14 - p.vz) * 0.62), 0, 17)
    : p.walk
      ? 1 + (Math.floor(p.stride) % 16)
      : 0;
  if (a)
    cel = {
      jab: 109 + Math.min(39, t * 2),
      kick: 75 + Math.floor(t * 1.5),
      drive: 109 + t,
      rise: 49 + Math.min(17, t),
      crash: p.z ? 65 : 67 + Math.min(7, t >> 1),
      dash: 114,
    }[a.name];
  if (p.face < 0) cel += 149;
  c.save();
  c.translate(p.x, p.y - p.z);
  if (p.inv && p.flash) c.filter = "brightness(2.4)";
  if (a?.name === "dash") {
    c.globalAlpha = 0.48;
    for (let i = 1; i <= 3; i++)
      box(-p.dx * i * 32 - 32, -26 - i * 13, 64, 4, cyan);
    c.globalAlpha = 1;
  }
  if (art.naturalWidth)
    c.drawImage(
      art,
      (cel % 14) * 256,
      Math.floor(cel / 14) * 152,
      256,
      152,
      -148,
      -150,
      296,
      176,
    );
  else box(-20, -90, 40, 90, cyan);
  path(cyan, 0, -7, -132, 7, -132, 0, -124);
  c.restore();
}
function render() {
  const { p, foes, wave, combo, score } = fight;
  box(0, 0, 960, 540, ink);
  c.save();
  c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  c.drawImage(background, 0, 0);
  for (let i = 0; i < 42; i++)
    box(
      (i * 173 + clock * 0.37) % 960,
      295 - ((i * 83 + clock * 0.49) % 250),
      3,
      2,
      gold,
    );
  if (fight.echo) {
    const { x, y, left } = fight.echo;
    const r = 140 * (1 - left / 34);
    oval(x, y, 140, 87.5, "#ff294766");
    oval(x, y, 140, 87.5, red, 3);
    oval(x, y, r, r / 1.6, white, 4);
    label("SHOCKWAVE", 480, 176, 23, white);
  }
  if (fight.slow) box(0, 0, 960, 540, "#07557766");
  for (const e of [...foes, p]) oval(e.x, e.y, 46, 10, "#07091d99");
  for (const e of foes) {
    if (e.wind || e.charge) {
      const r = e.kind === "bell" ? 175 : 96;
      if (e.kind === "ram") {
        box(e.x, e.y - 38, 312 * e.face, 76, "#ff294749");
        box(e.x, e.y - 2, 312 * e.face * (1 - e.wind / e.windMax), 4, red);
      } else {
        oval(e.x, e.y, r, r / 1.6, "#ff294748");
        oval(e.x, e.y, r, r / 1.6, red, 2);
        oval(
          e.x,
          e.y,
          r * (1 - e.wind / e.windMax),
          (r / 1.6) * (1 - e.wind / e.windMax),
          white,
          3,
        );
      }
    }
    if (e.mark || e.reel) {
      path(ink, 5, p.x, p.y - p.z - 60, e.x, e.y - e.z - 43);
      path(cyan, 2, p.x, p.y - p.z - 60, e.x, e.y - e.z - 43);
    }
  }
  for (const e of [...foes, p].sort((a, b) => a.y - b.y))
    e === p ? player(p) : robot(e);
  for (const { type, x, y, z, value, t, color, vx, vy, face } of fx) {
    const h = y - z - 48;
    if (type === "spark")
      path(
        color,
        3,
        x + t * vx,
        h + t * vy + t * t * 0.17,
        x + (t + 1) * vx,
        h + (t + 1) * vy + t * t * 0.17,
      );
    if (type === "hit") label(value, x + 14, h - 18 - t * 2, 20, gold);
    if (type === "slam" || type === "pulse")
      oval(
        x,
        y,
        ((type === "slam" ? 165 + value * 22 : value) * t) / 17,
        5 + t * 3,
        type === "slam" ? cyan : red,
        Math.max(1, 12 - t),
      );
    if (type === "arc" && t < 8) {
      c.save();
      c.translate(x, h);
      c.scale(face, 1);
      path(white, 0, 10, 23, 105, -t * 6, 156, -46, 116, -t * 6 + 10);
      c.restore();
    }
    if (type === "perfect") label("REVERSAL", 480, 157, 30, cyan);
  }
  c.restore();
  box(0, 0, 960, 69, "#091328e8");
  label("BREAKWATER", 24, 26, 17, cyan, "left");
  label(p.hp + " / 100", 289, 26, 15, white, "right");
  box(24, 35, 265, 12, "#482c45");
  box(24, 35, p.hp * 2.65, 12, p.hp > 30 ? cyan : red);
  box(24, 52, 265 * (1 - p.cd / 33), 3, white);
  label("IRON LITANY", 480, 27, 21, white);
  label("U N D E R T O W   /   0" + (wave + 1) + " — 03", 480, 50, 13, gold);
  label("SCORE", 666, 25, 13, cyan, "left");
  label(String(score).padStart(6, "0"), 666, 49, 22, white, "left");
  if (combo) {
    label(combo + " HIT", 32, 114, 34, white, "left");
    box(32, 125, fight.timer, 4, gold);
  }
  const count = foes.filter((e) => e.mark).length;
  const hint = p.load
    ? "HIT   /   SPIKE"
    : count
      ? "REEL   × " + count + "   /   LAUNCH"
      : fight.delay
        ? "HULL +18   /   NEXT WAVE"
        : "";
  if (hint) {
    box(338, 84, 284, 38, ink);
    label(hint, 480, 110, 19, cyan);
  }
  label(
    "MOVE  WASD    •    HIT  J / □    •    REEL  L / △    •    DASH  SHIFT / ○    •    JUMP  SPACE / ×",
    480,
    523,
    15,
  );
  if (mode !== "play") {
    box(0, 69, 960, 426, "#060b1b55");
    box(186, 108, 588, 192, "#091327f7");
    box(186, 108, 588, 4, cyan);
    label(
      mode === "ready"
        ? "UNDERTOW"
        : mode === "paused"
          ? "PAUSED"
          : fight.end.toUpperCase(),
      480,
      164,
      44,
      white,
    );
    if (mode === "end") {
      label(
        score + " PTS    /    " + fight.best + " BEST CHAIN",
        480,
        202,
        19,
        cyan,
      );
      label("HIGH SCORE   " + record, 480, 232, 16);
    } else {
      label(
        "Hit to tether  ›  Reel to launch  ›  Hit to slam",
        480,
        202,
        18,
        cyan,
      );
      label("Dash just before impact to tether nearby enemies.", 480, 231, 15);
    }
    label(
      mode === "paused"
        ? "PRESS PAUSE OR TAP TO RESUME"
        : mode === "ready"
          ? "TAP OR PRESS ANY ACTION TO FIGHT"
          : "TAP OR PRESS AN ACTION TO RETRY",
      480,
      273,
      17,
      gold,
    );
  }
}
let keys = new Set(),
  stick = [0, 0],
  pad = [0, 0],
  previous = [],
  queue = [],
  retry = 0;
function clear() {
  keys.clear();
  stick = [0, 0];
  queue = [];
  $("#knob").style.transform = "";
  document.querySelectorAll(".held").forEach((b) => b.classList.remove("held"));
}
function pause() {
  if (mode === "play" || mode === "paused") {
    mode = mode === "play" ? "paused" : "play";
    clear();
  }
}
function press(key) {
  if (key === "pause") {
    pause();
    return;
  }
  if (mode === "paused") return;
  if (mode === "end") {
    if (clock < retry) return;
    fight = new Fight();
    fx = [];
    clear();
  }
  mode = "play";
  if (key) queue.push(key);
}
const map = {
  KeyJ: "attack",
  KeyL: "special",
  ShiftLeft: "dash",
  ShiftRight: "dash",
  KeyI: "dash",
  Space: "jump",
  Escape: "pause",
  KeyP: "pause",
  Enter: "attack",
};
onkeydown = (e) => {
  if (e.repeat) return;
  unlock();
  keys.add(e.code);
  if (map[e.code]) {
    e.preventDefault();
    press(map[e.code]);
  }
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => {
  clear();
  if (mode === "play") pause();
};
canvas.onpointerdown = () => {
  unlock();
  if (mode === "paused") pause();
  else press();
};
$("#pause").onclick = pause;
$("#audio").onclick = (e) => {
  unlock();
  muted = !muted;
  e.currentTarget.textContent = muted ? "×" : "♫";
};
$("#full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {}
};
for (const b of document.querySelectorAll("[data-key]")) {
  b.onpointerdown = (e) => {
    unlock();
    b.setPointerCapture(e.pointerId);
    b.classList.add("held");
    press(b.dataset.key);
  };
  b.onlostpointercapture = () => b.classList.remove("held");
}
const joystick = $("#stick");
joystick.onpointerdown = (e) => {
  unlock();
  joystick.setPointerCapture(e.pointerId);
  joystick.onpointermove(e);
};
joystick.onpointermove = (e) => {
  if (!joystick.hasPointerCapture(e.pointerId)) return;
  const { left, top, width } = joystick.getBoundingClientRect(),
    x = e.clientX - left - width / 2,
    y = e.clientY - top - width / 2,
    d = Math.max(width * 0.3, Math.hypot(x, y));
  stick = [x / d, y / d];
  $("#knob").style.transform =
    "translate(" + stick[0] * 65 + "%," + stick[1] * 65 + "%)";
};
joystick.onlostpointercapture = () => {
  stick = [0, 0];
  $("#knob").style.transform = "";
};
function poll() {
  const g = Array.from(navigator.getGamepads?.() || []).find(Boolean);
  if (!g) {
    pad = [0, 0];
    previous = [];
    return;
  }
  const b = g.buttons.map((v) => +v.pressed);
  pad = [b[15] - b[14] || g.axes[0] || 0, b[13] - b[12] || g.axes[1] || 0];
  for (const [i, key] of Object.entries({
    0: "jump",
    1: "dash",
    2: "attack",
    3: "special",
    9: "pause",
  }))
    if (b[i] && !previous[i]) {
      unlock();
      press(key);
    }
  previous = b;
}
function tick() {
  clock++;
  if (mode !== "play") return;
  const down = (a, b) => +(keys.has(a) || keys.has(b));
  const x =
    down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft") ||
    stick[0] ||
    pad[0];
  const y =
    down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp") || stick[1] || pad[1];
  const d = Math.hypot(x, y),
    scale = d < 0.2 ? 0 : 1 / Math.max(1, d);
  fight.tick(x * scale, y * scale, queue.shift());
  shake *= 0.76;
  fx = fx.filter(
    (e) => ++e.t < (e.type === "perfect" ? 40 : e.type === "spark" ? 12 : 18),
  );
  fight.events.splice(0).forEach(event);
  if (fight.end) {
    mode = "end";
    retry = clock + 32;
    record = Math.max(record, fight.score);
    try {
      localStorage.undertowBest = record;
    } catch {}
  }
}
let last = performance.now(),
  acc = 0;
function frame(now) {
  poll();
  acc += Math.min(100, now - last);
  last = now;
  while (acc >= 1000 / 60) {
    tick();
    acc -= 1000 / 60;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
