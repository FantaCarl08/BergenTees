const $ = id => document.getElementById(id);
const cv = $("game"), cx = cv.getContext("2d"), cam = $("cam");
const rand = (a, b) => a + Math.random() * (b - a);
const COLOURS = ["#38bdf8", "#c084fc", "#fb7185", "#fbbf24", "#34d399"];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let W, H, U;
function resize() {
  const d = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight; U = Math.min(W, H);
  cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener("resize", resize); resize();

// ---------- state ----------
let playing = false, things = [], halves = [], bits = [], words = [], blades = {};
let score = 0, lives = 3, combo = 0, comboAt = 0, nextWave = 0, elapsed = 0, shake = 0, best = 0, mode = "", last = 0;
try { best = +localStorage.getItem("prism-best") || 0; } catch {}

// ---------- sound ----------
let audio, muted = false;
function tone(freq, len, type = "sine", vol = .08, to = 0, at = 0) {
  if (muted) return;
  try {
    audio = audio || new AudioContext();
    const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
  } catch {}
}
$("mute").onclick = () => { muted = !muted; $("mute").textContent = muted ? "Sound off" : "Sound on"; };

// ---------- game ----------
function hud() { $("score").textContent = score; $("best").textContent = best; $("lives").textContent = "◆".repeat(lives) + "◇".repeat(3 - lives); }

function launch(side, offset, mine) {
  const g = H * 1.05, height = H * rand(.55, .78), r = U * (mine ? .055 : .065);
  const x = W / 2 + side * offset;
  things.push({x, y: H + r, vx: -side * rand(.01, .1) * W, vy: -Math.sqrt(2 * g * height), g, r, mine,
    rot: rand(0, 7), spin: rand(-2.5, 2.5), sides: 3 + Math.floor(rand(0, 4)), colour: COLOURS[Math.floor(rand(0, COLOURS.length))]});
}

// waves are launched from both sides of the centre line
function wave() {
  const level = Math.min(1, elapsed / 90), offset = rand(.08, .32) * W;
  const pairs = Math.random() < .25 + level * .5;
  if (pairs) { launch(-1, offset); launch(1, offset); }
  else launch(Math.random() < .5 ? -1 : 1, offset);
  if (elapsed > 6 && Math.random() < .2 + level * .3) launch(Math.random() < .5 ? -1 : 1, rand(0, .1) * W, true);
  nextWave = elapsed + 1.6 - level * .8;
}

function spray(x, y, colour, n, power) {
  for (let i = 0; i < n; i++) { const a = rand(0, 7), v = rand(power * .2, power); bits.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(.4, 1), colour}); }
}
function say(text, x, y, colour, size) { words.push({text, x, y, colour, size, t: 0}); }

function slice(o, angle) {
  things.splice(things.indexOf(o), 1);
  if (o.mine) {
    lives--; combo = 0; shake = .5;
    spray(o.x, o.y, "#f43f5e", 60, U); say("Mine!", o.x, o.y, "#fb7185", 40);
    tone(120, .6, "sawtooth", .16, 30);
  } else {
    combo = elapsed - comboAt < .6 ? combo + 1 : 1; comboAt = elapsed;
    score += combo;
    [-1, 1].forEach(d => halves.push({x: o.x, y: o.y, r: o.r, sides: o.sides, rot: o.rot - angle, angle, d, colour: o.colour,
      vx: o.vx - Math.sin(angle) * d * 160, vy: o.vy * .4 + Math.cos(angle) * d * 160, g: o.g, turn: 0}));
    spray(o.x, o.y, o.colour, 26, U * .7);
    if (combo > 1) say("Combo x" + combo, o.x, o.y - o.r, "#fde68a", 26 + combo * 3);
    tone(500 + combo * 130, .14, "triangle", .1, 900 + combo * 180);
  }
  hud();
  if (lives <= 0) end();
}

// distance from point to the line segment a-b
function reach(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len)) : 0;
  return Math.hypot(px - a.x - t * dx, py - a.y - t * dy);
}

// a blade is a finger or the mouse; it only cuts while moving fast enough
function move(id, x, y) {
  const now = performance.now(), blade = blades[id] || (blades[id] = []), prev = blade[blade.length - 1];
  const point = {x, y, t: now};
  blade.push(point);
  if (!prev || !playing || now - prev.t > 200) return;
  const speed = Math.hypot(x - prev.x, y - prev.y) / Math.max(1, now - prev.t) * 1000;
  if (speed < U * .6) return;
  const angle = Math.atan2(y - prev.y, x - prev.x);
  for (const o of [...things]) if (playing && reach(o.x, o.y, prev, point) < o.r * (o.mine ? .85 : 1.1)) slice(o, angle);
}

function start() {
  things = []; halves = []; bits = []; words = [];
  score = 0; lives = 3; combo = 0; elapsed = 0; nextWave = .8; playing = true;
  $("menu").hidden = true; $("hud").hidden = false; hud();
  tone(300, .3, "triangle", .1, 900);
}

function end() {
  playing = false;
  const record = score > best;
  if (record) { best = score; try { localStorage.setItem("prism-best", best); } catch {} }
  hud();
  $("info").textContent = `${record ? "New best! " : ""}You scored ${score}.`;
  $("camera").textContent = mode === "camera" ? "Play again" : "Play with camera";
  $("mouse").textContent = mode === "mouse" ? "Play again" : "Play with mouse or touch";
  things = [];
  setTimeout(() => $("menu").hidden = false, 700);
}

// ---------- drawing ----------
function shape(r, sides) {
  cx.beginPath();
  for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2; cx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  cx.closePath();
}
function crystal(r, sides, colour) {
  const g = cx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, "#ffffff"); g.addColorStop(.35, colour); g.addColorStop(1, colour + "66");
  cx.shadowColor = colour; cx.shadowBlur = 24;
  shape(r, sides); cx.fillStyle = g; cx.fill();
  cx.shadowBlur = 0; cx.strokeStyle = "#ffffffcc"; cx.lineWidth = 2; cx.stroke();
  shape(r * .5, sides); cx.stroke();
  cx.beginPath();
  for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2; cx.moveTo(Math.cos(a) * r * .5, Math.sin(a) * r * .5); cx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  cx.globalAlpha *= .5; cx.stroke();
}
function mine(r, t) {
  cx.shadowColor = "#f43f5e"; cx.shadowBlur = 26 + Math.sin(t * 9) * 10;
  cx.beginPath();
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, d = i % 2 ? r * .72 : r * 1.2; cx.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
  cx.closePath(); cx.fillStyle = "#1a0b16"; cx.fill();
  cx.strokeStyle = "#f43f5e"; cx.lineWidth = 3; cx.stroke(); cx.shadowBlur = 0;
  cx.beginPath(); cx.arc(0, 0, r * .28, 0, 7); cx.fillStyle = "#f43f5e"; cx.fill();
}

function frame(ms) {
  const t = ms / 1000, dt = Math.min(.05, t - last || .016); last = t;
  cx.clearRect(0, 0, W, H);
  cx.save();
  shake = Math.max(0, shake - dt);
  if (shake && !calm) cx.translate(rand(-14, 14) * shake * 2, rand(-14, 14) * shake * 2);

  if (playing) {
    elapsed += dt;
    if (elapsed >= nextWave) wave();
  }
  for (const o of [...things]) {
    o.vy += o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.spin * dt;
    cx.save(); cx.translate(o.x, o.y); cx.rotate(o.rot);
    o.mine ? mine(o.r, t) : crystal(o.r, o.sides, o.colour);
    cx.restore();
    if (o.y > H + o.r * 2 && o.vy > 0) {
      things.splice(things.indexOf(o), 1);
      if (!o.mine && playing) { lives--; combo = 0; say("Missed", o.x, H - 70, "#cbd5e1", 26); tone(220, .25, "sine", .1, 110); hud(); if (lives <= 0) end(); }
    }
  }
  halves = halves.filter(h => h.y < H + 200);
  halves.forEach(h => {
    h.vy += h.g * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.turn += h.d * dt * 2;
    cx.save(); cx.translate(h.x, h.y); cx.rotate(h.angle + h.turn);
    cx.beginPath(); cx.rect(-h.r * 2, h.d > 0 ? 0 : -h.r * 2, h.r * 4, h.r * 2); cx.clip();
    cx.rotate(h.rot); crystal(h.r, h.sides, h.colour);
    cx.restore();
  });
  bits = bits.filter(b => (b.life -= dt) > 0);
  cx.lineCap = "round"; cx.lineWidth = 3;
  bits.forEach(b => {
    b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    cx.globalAlpha = Math.min(1, b.life * 1.5); cx.strokeStyle = b.colour;
    cx.beginPath(); cx.moveTo(b.x, b.y); cx.lineTo(b.x - b.vx * .03, b.y - b.vy * .03); cx.stroke();
  });
  cx.globalAlpha = 1;

  for (const id in blades) {
    const blade = blades[id] = blades[id].filter(p => ms - p.t < 180);
    if (!blade.length) { delete blades[id]; continue; }
    cx.shadowColor = "#7dd3fc"; cx.shadowBlur = 18; cx.strokeStyle = "#fff";
    for (let i = 1; i < blade.length; i++) {
      cx.lineWidth = 1 + i / blade.length * 11;
      cx.beginPath(); cx.moveTo(blade[i - 1].x, blade[i - 1].y); cx.lineTo(blade[i].x, blade[i].y); cx.stroke();
    }
    const tip = blade[blade.length - 1];
    cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(tip.x, tip.y, 8, 0, 7); cx.fill();
    cx.shadowBlur = 0;
  }
  words = words.filter(w => (w.t += dt) < .9);
  cx.textAlign = "center";
  words.forEach(w => {
    cx.globalAlpha = Math.min(1, (.9 - w.t) * 3); cx.font = `700 ${w.size}px Grotesk, sans-serif`;
    cx.shadowColor = "#000c"; cx.shadowBlur = 12; cx.fillStyle = w.colour;
    cx.fillText(w.text, Math.max(90, Math.min(W - 90, w.x)), w.y - w.t * 60); cx.shadowBlur = 0;
  });
  cx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- input ----------
["pointermove", "pointerdown"].forEach(type => cv.addEventListener(type, e => { if (mode === "mouse") move("mouse", e.clientX, e.clientY); }));

let tracking = null;
// turns a point in the video frame into a mirrored point on screen
function toScreen(p) {
  const s = Math.max(W / cam.videoWidth, H / cam.videoHeight), w = cam.videoWidth * s, h = cam.videoHeight * s;
  return {x: W - ((W - w) / 2 + p.x * w), y: (H - h) / 2 + p.y * h};
}

async function openCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({video: {width: 640, height: 480, facingMode: "user"}, audio: false});
  try {
    cam.srcObject = stream; await cam.play();
    const hands = new Hands({locateFile: file => "vendor/" + file});
    hands.setOptions({maxNumHands: 2, modelComplexity: 0, minDetectionConfidence: .6, minTrackingConfidence: .5});
    hands.onResults(res => (res.multiHandLandmarks || []).forEach((marks, i) => {
      const label = res.multiHandedness?.[i]?.label || i, p = toScreen(marks[8]);   // 8 = index fingertip
      move("hand-" + label, p.x, p.y);
    }));
    await hands.initialize();
    await hands.send({image: cam});
    let busy = false;
    const read = async () => {
      if (!busy && cam.readyState >= 2) { busy = true; try { await hands.send({image: cam}); } finally { busy = false; } }
      requestAnimationFrame(read);
    };
    read();
    cam.classList.add("on");
    return hands;
  } catch (error) { stream.getTracks().forEach(track => track.stop()); throw error; }
}

$("camera").onclick = async () => {
  if (!tracking) {
    $("camera").disabled = $("mouse").disabled = true; $("camera").textContent = "Starting camera…";
    try { tracking = await openCamera(); }
    catch (error) {
      console.warn(error);
      $("note").textContent = error.name === "NotAllowedError" ? "Camera access was blocked. Allow it in the address bar, or play with the mouse." : "The camera or hand tracking could not start. You can play with the mouse.";
      $("camera").textContent = "Try camera again";
      return;
    } finally { $("camera").disabled = $("mouse").disabled = false; }
  }
  mode = "camera"; blades = {}; start();
};
$("mouse").onclick = () => { mode = "mouse"; blades = {}; start(); };
