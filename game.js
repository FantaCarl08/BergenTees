const TIERS = [["Common",10,"#64748b"],["Uncommon",30,"#10b981"],["Rare",55,"#3b82f6"],["Epic",80,"#a855f7"],["Legendary",100,"#f59e0b"]];
const PER_DAY = 7, SECONDS = 25, KM = 1;
const $ = id => document.getElementById(id);

// Rank badges: more chevrons means a rarer answer
const gem = i => {
  const colour = i < 5 ? TIERS[i][2] : "#cbd0e0", n = i < 5 ? i + 1 : 0;
  const marks = n ? Array.from({length: n}, (_, k) => `<path d="M12 ${22.5 + (n - 1) * 2.4 - k * 4.8}l8-5 8 5"/>`).join("") : '<path d="M13 20h14"/>';
  return `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="${colour}"/><circle cx="20" cy="20" r="16.5" fill="none" stroke="#fff" stroke-opacity=".35"/><g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${marks}</g></svg>`;
};

const now = new Date();
const day = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 11, 14)) / 864e5);
const set = Array.from({length: PER_DAY}, (_, i) => QUESTIONS[(((day * PER_DAY + i) % QUESTIONS.length) + QUESTIONS.length) % QUESTIONS.length]);
const KEY = "skyhigh2-" + day;

let state = {results: [], deadline: 0, started: false};
try { state = JSON.parse(localStorage.getItem(KEY)) || state; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

let timer, shown = 0;
const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9æø ]/g, " ").replace(/\s+/g, " ").trim().replace(/^(the|a|an) /, "");

// true if the strings differ by at most one typo
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

function match(q, text) {
  const t = norm(text), all = [];
  q.slice(1).forEach((group, tier) => group.forEach(entry => {
    const names = entry.split("|");
    names.forEach(n => all.push({key: norm(n).replace(/ /g, ""), name: names[0], tier}));
  }));
  // also try the singular form, and ignore spaces
  const forms = [t, t.replace(/ies$/, "y"), t.replace(/es$/, ""), t.replace(/s$/, "")].map(f => f.replace(/ /g, ""));
  for (const f of forms) { const hit = all.find(a => a.key === f); if (hit) return hit; }
  const close = all.filter(a => a.key.length >= 6 && near(a.key, forms[0]));
  return new Set(close.map(a => a.name)).size === 1 ? close[0] : null;
}

const score = () => state.results.reduce((s, r) => s + (r.tier < 0 ? 0 : TIERS[r.tier][1]), 0);

// Sky, planets and rocket, drawn at the screen's full resolution
const cv = $("sky"), cx = cv.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (a, b) => a + Math.random() * (b - a);
const STOPS = [["#1d4ed8","#7dd3fc","#fde7d3"],["#1e2a78","#6d5bd0","#fbb1a0"],["#0f1445","#3b2d86","#c0569c"],["#04061a","#0d1140","#33216b"]];
const stars = Array.from({length: 90}, () => [Math.random() * .5, Math.random(), rand(.5, 1.6), rand(0, 6)]);
let sparks = [], alt = 0, target = 0, boost = 0, last = 0, W, H;
const mix = (a, b, p) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - p) + parseInt(b.substr(i, 2), 16) * p).toString(16).padStart(2, "0")).join("");
function resize() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); }
addEventListener("resize", resize); resize();

function linear(x0, y0, x1, y1, ...colours) {
  const g = cx.createLinearGradient(x0, y0, x1, y1);
  colours.forEach((c, i) => g.addColorStop(i / (colours.length - 1), c));
  return g;
}
function glow(x, y, r, colour, alpha = "ff") {
  const g = cx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour + alpha); g.addColorStop(1, colour + "00");
  cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2);
}
const path = (d, fill) => { cx.fillStyle = fill; cx.fill(new Path2D(d)); };

function sparkPair(dx, y, vx, vy, life, colour, size) {
  [-1, 1].forEach(d => sparks.push({x: d * dx, y, vx: d * vx, vy, life, max: life, colour, size}));
}
function burst(y, colour, n) {
  for (let i = 0; i < n; i++) { const a = rand(-1.5, 1.5), v = rand(80, 460); sparkPair(4, y, Math.cos(a) * v, Math.sin(a) * v, rand(.5, 1.3), i % 3 ? colour : "#ffffff", rand(1.5, 3.5)); }
}

function planet(x, y, r, light, dark, ringed, side) {
  glow(x, y, r * 2.1, light, "40");
  const g = cx.createRadialGradient(x - side * r * .4, y - r * .4, r * .1, x, y, r);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  const ring = (from, to) => { cx.strokeStyle = "#e9e4ff99"; cx.lineWidth = r * .14; cx.beginPath(); cx.ellipse(x, y, r * 1.75, r * .42, side * -.3, from, to); cx.stroke(); };
  if (ringed) ring(Math.PI, Math.PI * 2);
  cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
  if (ringed) ring(0, Math.PI);
}

// drawn around (0,0), 120 units tall, and mirror symmetrical
function rocket(x, y, s, t) {
  cx.save(); cx.translate(x, y); cx.scale(s, s);
  const len = (boost > 0 ? 95 : 42) + Math.sin(t * 34) * 5 + Math.sin(t * 57) * 3;
  glow(0, 62, boost > 0 ? 70 : 42, "#ffb347", "88");
  [[15, len, "#ff6a3d"], [10, len * .72, "#ffc247"], [5, len * .45, "#fff6d5"]].forEach(([w, l, c]) =>
    path(`M${-w} 52C${-w} ${52 + l * .45} -3 ${52 + l * .7} 0 ${52 + l}C3 ${52 + l * .7} ${w} ${52 + l * .45} ${w} 52Z`, c));
  const fin = linear(-44, 0, 44, 0, "#3730a3", "#6366f1", "#3730a3");
  path("M-20 8C-38 20 -44 38 -42 60L-18 44ZM20 8C38 20 44 38 42 60L18 44Z", fin);
  path("M-14 44H14L11 54H-11Z", linear(-14, 0, 14, 0, "#394060", "#9aa3c2", "#394060"));
  const body = "M0 -62C20 -46 25 -20 23 6C22 24 19 36 16 46H-16C-19 36 -22 24 -23 6C-25 -20 -20 -46 0 -62Z";
  path(body, linear(-24, 0, 24, 0, "#aeb6d3", "#ffffff", "#ffffff", "#aeb6d3"));
  cx.save(); cx.clip(new Path2D(body));
  cx.fillStyle = linear(-24, 0, 24, 0, "#3730a3", "#818cf8", "#3730a3"); cx.fillRect(-30, -64, 60, 26);
  cx.fillStyle = "#c7cbe0"; cx.fillRect(-30, -38, 60, 2);
  cx.fillStyle = "#4f46e5"; cx.fillRect(-30, 28, 60, 5);
  cx.restore();
  cx.fillStyle = "#c3c9e0"; cx.beginPath(); cx.arc(0, -14, 12.5, 0, 7); cx.fill();
  cx.fillStyle = linear(0, -24, 0, -4, "#a5f3fc", "#1d4ed8"); cx.beginPath(); cx.arc(0, -14, 9, 0, 7); cx.fill();
  path("M-2.5 34H2.5L3.5 50H-3.5Z", "#4338ca");
  cx.restore();
}

function frame(ms) {
  const t = ms / 1000, dt = Math.min(.05, t - last || .016); last = t;
  const before = alt;
  alt += (target - alt) * Math.min(1, dt * 2);
  if (Math.abs(target - alt) < .5) alt = target;
  boost = Math.max(0, boost - dt);
  $("alt").textContent = Math.round(alt) + " km";
  const h = Math.min(1, alt / (PER_DAY * 100 * KM)), k = Math.min(2, Math.floor(h * 3)), f = h * 3 - k;
  cx.fillStyle = linear(0, 0, 0, H, ...[0, 1, 2].map(i => mix(STOPS[k][i], STOPS[k + 1][i], f)));
  cx.fillRect(0, 0, W, H);
  const speed = (alt - before) / dt, mid = W / 2;

  [-1, 1].forEach(d => glow(mid + d * W * .36, H * .3, Math.max(W, H) * .32, "#a855f7", Math.round(20 + h * 40).toString(16)));
  stars.forEach(([x, y, r, o]) => {
    cx.globalAlpha = Math.min(1, .12 + h * 1.6) * (.65 + .35 * Math.sin(t * 2 + o));
    cx.fillStyle = "#fff";
    const sy = (y * H + alt * r * 1.4) % H, len = r + Math.min(22, speed * r * .09);
    [-1, 1].forEach(d => cx.fillRect(mid + d * x * W, sy, r, len));
  });
  cx.globalAlpha = 1;
  [[.37, 430, 34, "#fdba74", "#9a3412", true], [.29, 240, 20, "#a5f3fc", "#155e75", false]].forEach(([x, at, r, a, b, ringed]) => {
    const y = H * .3 + (alt - at) * .9, size = r * Math.min(1.3, W / 900 + .35);
    if (alt > 70 && y > -size * 2 && y < H + size * 2) [-1, 1].forEach(d => planet(mid + d * x * W, y, size, a, b, ringed, d));
  });
  if (h < .6) [[.34, .22, 1.2], [.23, .48, .8], [.45, .62, 1]].forEach(([x, y, s]) => {
    const cy = y * H + alt * 2.4 * s, dx = x * W + Math.sin(t * .35 + y * 9) * 14;
    [-1, 1].forEach(d => [[0, 0, 62], [d * 46, 8, 44], [-d * 48, 10, 40], [d * 12, -18, 40]].forEach(([ox, oy, r]) => glow(mid + d * dx + ox * s, cy + oy * s, r * s, "#ffffff", "8c")));
  });

  const hud = document.querySelector(".hud").getBoundingClientRect().bottom, card = document.querySelector("main").getBoundingClientRect().top;
  const gap = card - hud, s = Math.max(.4, Math.min(1.5, gap / 185));
  const jitter = boost > 0 && !calm ? rand(-2, 2) : 0;
  const y = hud + gap / 2 - 6 * s + Math.sin(t * 1.8) * 3 + jitter;

  // curved planet surface and launch towers, which drop away after lift-off
  const ground = card - 8 + alt * 3.2, R = Math.max(W * 1.4, 900);
  if (ground < H + 80) {
    cx.save();
    cx.shadowColor = "#bae6fd"; cx.shadowBlur = 40;
    cx.fillStyle = linear(0, ground, 0, ground + 220, "#1f7a6d", "#0b2a3f");
    cx.beginPath(); cx.arc(mid, ground + R, R, 0, 7); cx.fill();
    cx.restore();
    [-1, 1].forEach(d => {
      const x = mid + d * 58 * s;
      cx.strokeStyle = "#1e2450"; cx.lineWidth = 2.5 * s;
      cx.beginPath(); cx.moveTo(x - 7 * s, ground + 3); cx.lineTo(x, ground - 85 * s); cx.lineTo(x + 7 * s, ground + 3);
      for (let i = 1; i < 6; i++) { const w = 7 * s * (1 - i / 6), ly = ground - i * 14 * s; cx.moveTo(x - w, ly); cx.lineTo(x + w, ly); }
      cx.stroke();
      glow(x, ground - 86 * s, 9 * s, "#fb7185");
    });
  }
  rocket(mid, y, s, t);

  if (!calm && Math.random() < (boost > 0 ? 1 : .2)) sparkPair(rand(1, 8), y + 60 * s, rand(4, 40), rand(90, 260), rand(.4, .9), boost > 0 ? "#ffd27a" : "#ffffff", rand(1.5, 4) * s);
  sparks = sparks.filter(q => (q.life -= dt) > 0);
  sparks.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; cx.globalAlpha = q.life / q.max; cx.fillStyle = q.colour; cx.beginPath(); cx.arc(mid + q.x, q.y, q.size, 0, 7); cx.fill(); });
  cx.globalAlpha = 1;
  requestAnimationFrame(frame);
}

function restart(el, name) { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); }

function fly(animate, hit) {
  target = score() * KM;
  if (!animate) { alt = target; return; }
  if (!hit || calm) return;
  boost = .9 + hit.tier * .3;
  restart(document.body, "shake");
  if (hit.tier >= 3) restart($("flash"), "on");
  burst(document.querySelector("main").getBoundingClientRect().top - 60, TIERS[hit.tier][2], 14 + hit.tier * 10);
}

const screen = id => ["start", "play", "done"].forEach(s => $(s).hidden = s !== id);

function ask() {
  if (state.results.length >= PER_DAY) return finish();
  screen("play");
  const i = state.results.length;
  pips();
    $("question").textContent = set[i][0];
  document.body.classList.remove("urgent"); $("form").hidden = false; $("reveal").hidden = true; $("msg").textContent = "";
  $("answer").value = ""; $("answer").focus();
  if (!state.deadline) { state.deadline = Date.now() + SECONDS * 1000; save(); }
  clearInterval(timer);
  timer = setInterval(clock, 100);
  clock();
}

function clock() {
  const left = Math.max(0, state.deadline - Date.now());
  $("secs").textContent = Math.ceil(left / 1000);
  $("fuse").firstElementChild.style.width = left / (SECONDS * 10) + "%";
  $("play").classList.toggle("urgent", left < 5000);
  if (!left) answer(null);
}

function answer(hit) {
  clearInterval(timer);
  state.results.push(hit ? {tier: hit.tier, name: hit.name} : {tier: -1, name: ""});
  state.deadline = 0; save(); pips();
  $("form").hidden = true; $("reveal").hidden = false; $("msg").textContent = "";
  $("gem").innerHTML = gem(hit ? hit.tier : 5);
  $("tier").textContent = hit ? TIERS[hit.tier][0] : "Out of time";
  $("gain").textContent = hit ? `"${hit.name}" climbs ${TIERS[hit.tier][1] * KM} km` : "No height gained this round.";
  $("next").textContent = state.results.length < PER_DAY ? "Next question" : "See results";
  $("next").focus();
  $("play").classList.remove("urgent");
  fly(true, hit);
  FX.answer(hit, state.results, TIERS);
}

function finish() {
  screen("done");
  $("total").textContent = `${score()}/${PER_DAY * 100} points · ${score() * KM} km`;
  $("summary").replaceChildren(...state.results.map((r, i) => {
    const li = document.createElement("li");
    li.innerHTML = gem(r.tier < 0 ? 5 : r.tier) + "<span><small></small><span></span></span><b></b>";
    li.style.animationDelay = i * .12 + "s";
    li.querySelector("small").textContent = set[i][0];
    li.querySelector("span span").textContent = r.name || "no answer";
    li.querySelector("b").textContent = r.tier < 0 ? "0" : TIERS[r.tier][1];
    return li;
  }));
  FX.finale(score(), PER_DAY * 100);
}

$("legend").innerHTML = TIERS.map(([n, p, c], i) => `<li>${gem(i)}<span>${n}</span><span>${p}</span></li>`).join("");
const pips = () => document.querySelector(".pips").replaceChildren(...Array.from({length: PER_DAY}, (_, i) => {
  const li = document.createElement("li"), r = state.results[i];
  if (r) li.style.background = r.tier < 0 ? "#94a3b8" : TIERS[r.tier][2];
  else if (i === state.results.length) li.className = "now";
  return li;
}));
$("go").onclick = () => { FX.launch(); state.started = true; save(); ask(); };
$("next").onclick = ask;
$("form").onsubmit = e => {
  e.preventDefault();
  if (Date.now() >= state.deadline) return answer(null);
  const hit = match(set[state.results.length], $("answer").value);
  if (hit) return answer(hit);
  FX.miss();
  $("msg").textContent = "Not on the list. Try another.";
};
$("share").onclick = async () => {
  const text = `Sky High ${day + 1}: ${score()}/700\n` + state.results.map(r => r.tier < 0 ? "⬛" : ["🪁","🎈","✈️","🛰️","🌟"][r.tier]).join("");
  try { await navigator.clipboard.writeText(text); $("share").textContent = "Copied"; }
  catch { prompt("Copy your result", text); }
};
$("again").onclick = () => { try { localStorage.removeItem(KEY); } catch {} location.reload(); };

fly(false);
requestAnimationFrame(frame);
if (state.results.length >= PER_DAY) finish(); else if (state.started) ask();
