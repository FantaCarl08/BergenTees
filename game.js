const TIERS = [["Kite",10,"#ff8fab"],["Balloon",30,"#ff7a45"],["Jet",55,"#8fd3ff"],["Satellite",80,"#c4a7ff"],["Supernova",100,"#ffd93d"]];
const PER_DAY = 7, SECONDS = 25, KM = 1;
const $ = id => document.getElementById(id);
const gem = c => `<svg viewBox="0 0 40 40"><path d="M20 2l5 12 13 1-10 9 3 13-11-7-11 7 3-13L2 15l13-1z" fill="${c}" stroke="#171a3a" stroke-width="2.5" stroke-linejoin="round"/></svg>`;

const now = new Date();
const day = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 11, 14)) / 864e5);
const set = Array.from({length: PER_DAY}, (_, i) => QUESTIONS[(((day * PER_DAY + i) % QUESTIONS.length) + QUESTIONS.length) % QUESTIONS.length]);
const KEY = "skyhigh-" + day;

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
    names.forEach(n => all.push({key: norm(n), name: names[0], tier}));
  }));
  const exact = all.find(a => a.key === t);
  if (exact) return exact;
  const close = all.filter(a => a.key.length >= 6 && near(a.key, t));
  return new Set(close.map(a => a.name)).size === 1 ? close[0] : null;
}

const score = () => state.results.reduce((s, r) => s + (r.tier < 0 ? 0 : TIERS[r.tier][1]), 0);

// Sky, rocket and particles
const cv = $("sky"), cx = cv.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (a, b) => a + Math.random() * (b - a);
const stars = Array.from({length: 130}, () => [Math.random(), Math.random(), rand(.5, 2), rand(0, 6)]);
const clouds = Array.from({length: 9}, () => [Math.random(), Math.random(), rand(.6, 1.5)]);
let sparks = [], alt = 0, target = 0, boost = 0, last = 0, W, H;
const STOPS = [["#7ec8ff","#d8f1ff"],["#4a7fe0","#ffb98a"],["#2b2a72","#8a4f9e"],["#05071c","#1c1650"]];
const mix = (a, b, p) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - p) + parseInt(b.substr(i, 2), 16) * p).toString(16).padStart(2, "0")).join("");
function resize() { W = cv.width = innerWidth; H = cv.height = innerHeight; }
addEventListener("resize", resize); resize();

function spark(x, y, vx, vy, life, size, colour) { sparks.push({x, y, vx, vy, life, max: life, size, colour}); }
function burst(x, y, colour, n) {
  for (let i = 0; i < n; i++) { const a = rand(0, 7), v = rand(60, 420); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, rand(.6, 1.4), rand(3, 7), colour); }
}

function rocket(x, y, s, t) {
  cx.save(); cx.translate(x, y); cx.scale(s, s);
  const flame = (boost > 0 ? 70 : 24) + Math.sin(t * 40) * 7;
  [["#ff7a45", 14, flame], ["#ffd93d", 8, flame * .65]].forEach(([c, w, l]) => { cx.fillStyle = c; cx.beginPath(); cx.moveTo(-w, 30); cx.quadraticCurveTo(0, 30 + l * 1.6, w, 30); cx.fill(); });
  cx.lineWidth = 3; cx.strokeStyle = "#171a3a";
  cx.fillStyle = "#6d4aff"; [-1, 1].forEach(d => { cx.beginPath(); cx.moveTo(d * 16, 2); cx.lineTo(d * 32, 34); cx.lineTo(d * 14, 28); cx.closePath(); cx.fill(); cx.stroke(); });
  cx.fillStyle = "#f6f7ff"; cx.beginPath(); cx.moveTo(0, -46); cx.bezierCurveTo(26, -24, 22, 14, 15, 30); cx.lineTo(-15, 30); cx.bezierCurveTo(-22, 14, -26, -24, 0, -46); cx.fill(); cx.stroke();
  cx.fillStyle = "#8fd3ff"; cx.beginPath(); cx.arc(0, -10, 9, 0, 7); cx.fill(); cx.stroke();
  cx.restore();
}

function frame(ms) {
  const t = ms / 1000, dt = Math.min(.05, t - last || .016); last = t;
  const before = alt;
  alt += (target - alt) * Math.min(1, dt * 2.2);
  if (Math.abs(target - alt) < .5) alt = target;
  boost = Math.max(0, boost - dt);
  $("alt").textContent = Math.round(alt) + " km";
  const h = Math.min(1, alt / (PER_DAY * 100 * KM)), k = Math.min(2, Math.floor(h * 3)), f = h * 3 - k;
  const g = cx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mix(STOPS[k][0], STOPS[k + 1][0], f)); g.addColorStop(1, mix(STOPS[k][1], STOPS[k + 1][1], f));
  cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  const speed = (alt - before) / dt;
  cx.fillStyle = cx.strokeStyle = "#fff";
  stars.forEach(([x, y, r, o]) => {
    cx.globalAlpha = Math.max(0, h * 1.8 - .35) * (.6 + .4 * Math.sin(t * 2 + o));
    cx.fillRect(x * W, (y * H + alt * r * .9) % H, r, r + Math.min(30, speed * r * .15));
  });
  cx.globalAlpha = Math.max(0, 1 - h * 1.7);
  clouds.forEach(([x, y, s]) => {
    const px = ((x * W + t * 9 * s) % (W + 200)) - 100, py = (y * H + alt * 4 * s) % (H + 100) - 50;
    cx.beginPath(); [[0, 0, 26], [28, -12, 34], [62, 0, 24]].forEach(([a, b, r]) => { cx.moveTo(px + a * s, py + b * s); cx.arc(px + a * s, py + b * s, r * s, 0, 7); }); cx.fill();
  });
  cx.globalAlpha = 1;
  if (alt < 90) { cx.fillStyle = "#4f9d69"; cx.beginPath(); cx.ellipse(W / 2, H + 40 + alt * 3, W, 90, 0, 0, 7); cx.fill(); }
  const narrow = W < 700, s = narrow ? .6 : 1.2;
  const x = (narrow ? W - 34 : W * .14) + (boost > 0 && !calm ? rand(-4, 4) : Math.sin(t * 1.7) * 4);
  const y = H * .7 - Math.min(1, speed / 300) * H * .2 + Math.sin(t * 2.3) * 6;
  if (!calm && (boost > 0 || Math.random() < .25)) spark(x + rand(-6, 6), y + 50 * s, rand(-30, 30), rand(120, 320), rand(.4, .9), rand(3, 9), boost > 0 ? "#ffd1a1" : "#ffffff");
  sparks = sparks.filter(q => (q.life -= dt) > 0);
  sparks.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; cx.globalAlpha = q.life / q.max; cx.fillStyle = q.colour; cx.beginPath(); cx.arc(q.x, q.y, q.size * q.life / q.max, 0, 7); cx.fill(); });
  cx.globalAlpha = 1;
  rocket(x, y, s, t);
  requestAnimationFrame(frame);
}

function restart(el, name) { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); }

function fly(animate, hit) {
  target = score() * KM;
  if (!animate) { alt = target; return; }
  if (!hit || calm) return;
  boost = .6 + hit.tier * .3;
  restart(document.body, "shake");
  if (hit.tier >= 3) { restart($("flash"), "on"); burst(W / 2, H * .35, TIERS[hit.tier][2], 70 + hit.tier * 20); }
  else burst(W / 2, H * .35, TIERS[hit.tier][2], 20 + hit.tier * 15);
}

const screen = id => ["start", "play", "done"].forEach(s => $(s).hidden = s !== id);

function ask() {
  if (state.results.length >= PER_DAY) return finish();
  screen("play");
  const i = state.results.length;
  $("count").textContent = `Question ${i + 1} of ${PER_DAY}`;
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
  $("secs").textContent = Math.ceil(left / 1000) + " s";
  $("fuse").firstElementChild.style.width = left / (SECONDS * 10) + "%";
  $("play").classList.toggle("urgent", left < 5000);
  if (!left) answer(null);
}

function answer(hit) {
  clearInterval(timer);
  state.results.push(hit ? {tier: hit.tier, name: hit.name} : {tier: -1, name: ""});
  state.deadline = 0; save();
  $("form").hidden = true; $("reveal").hidden = false; $("msg").textContent = "";
  $("gem").innerHTML = gem(hit ? TIERS[hit.tier][2] : "#8b8fa8");
  $("tier").textContent = hit ? TIERS[hit.tier][0] : "Out of time";
  $("gain").textContent = hit ? `"${hit.name}" climbs ${TIERS[hit.tier][1] * KM} km` : "No height gained this round.";
  $("next").textContent = state.results.length < PER_DAY ? "Next question" : "See result";
  $("next").focus();
  $("play").classList.remove("urgent");
  fly(true, hit);
}

function finish() {
  screen("done");
  $("total").textContent = `${score()} of ${PER_DAY * 100} points, ${score() * KM} km up.`;
  $("summary").replaceChildren(...state.results.map((r, i) => {
    const li = document.createElement("li");
    li.innerHTML = gem(r.tier < 0 ? "#8b8fa8" : TIERS[r.tier][2]) + "<span><small></small><span></span></span><b></b>";
    li.style.animationDelay = i * .12 + "s";
    li.querySelector("small").textContent = set[i][0];
    li.querySelector("span span").textContent = r.name || "no answer";
    li.querySelector("b").textContent = r.tier < 0 ? "0" : TIERS[r.tier][1];
    return li;
  }));
}

$("legend").innerHTML = TIERS.map(([n, p, c]) => `<li>${gem(c)}${n}<b>${p * KM} km</b></li>`).join("");
$("go").onclick = () => { state.started = true; save(); ask(); };
$("next").onclick = ask;
$("form").onsubmit = e => {
  e.preventDefault();
  if (Date.now() >= state.deadline) return answer(null);
  const hit = match(set[state.results.length], $("answer").value);
  if (hit) return answer(hit);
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
