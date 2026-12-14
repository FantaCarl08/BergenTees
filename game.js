const TIERS = [["Kite",10,"#ff5fa2"],["Balloon",30,"#ff9a3c"],["Jet",55,"#3ce0ff"],["Orbit",80,"#b27bff"],["Nova",100,"#ffe14a"]];
const PER_DAY = 7, SECONDS = 25, KM = 1;
const $ = id => document.getElementById(id);

// Pixel art is stored as the left half of each row and mirrored, so it is always symmetrical.
const PAL = {k:"#1b1240", w:"#ffffff", g:"#b9c4ee", r:"#ff3d8b", o:"#ff9a3c", y:"#ffe14a", c:"#3ce0ff", p:"#b27bff"};
const mirror = rows => rows.map(r => r + [...r].reverse().join(""));
const ICONS = [
  [".....k","....kr","...krr","..krrr",".krrrr","..krrr","...krr","....kr",".....k",".....k","....kk"],
  ["...kkk","..kooo",".koooo",".koooo",".koooo","..kooo","...koo","....k.",".....k","....kk","....kk"],
  [".....k","....kc","....kc","....kc","..kkcc",".kcccc","kccccc","kkk.kc","....kc","...kcc","...kkk"],
  [".....k",".....k","....kp","kkk.kp","kpk.kp","kpkkkp","kpk.kp","kkk.kp","....kk",".....k","....kk"],
  [".....o",".....y","..o..y","...yyy","....yw","oyyyww","....yw","...yyy","..o..y",".....y",".....o"],
  [".....k","....kg","...kgg","..kggg",".kgggg","..kggg","...kgg","....kg",".....k","......","......"]
].map(mirror);
const gem = i => `<svg viewBox="0 0 12 11">` + ICONS[i].map((r, y) => [...r].map((c, x) => c === "." ? "" : `<rect x="${x}" y="${y}" width="1" height="1" fill="${PAL[c]}"/>`).join("")).join("") + "</svg>";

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

// Pixel sky: drawn small and scaled up by the browser
const cv = $("sky"), cx = cv.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (a, b) => a + Math.random() * (b - a);
const PX = 4;
const ROCKET = mirror(["........k",".......kr","......krr",".....krrr","....krrrr","....kkkkk","....kwwww","....kwwkk","....kwkcc","....kwkcc","....kwwkk","....kwwww","..k.kwwww",".kpkkwwww","kppkkyyyy","kppkkwwww","kpk.kkkkk","kk....kgg","......kkk"]);
const STOPS = [["#35c6ff","#ffd1f0"],["#6a5cff","#ff9a8b"],["#3a1c8f","#e0479e"],["#0b0830","#3b1a78"]];
const stars = Array.from({length: 45}, () => [Math.random() * .5, Math.random(), rand(0, 6)]);
let sparks = [], alt = 0, target = 0, boost = 0, last = 0, W, H;
const mix = (a, b, p) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - p) + parseInt(b.substr(i, 2), 16) * p).toString(16).padStart(2, "0")).join("");
function resize() { W = cv.width = Math.ceil(innerWidth / PX / 2) * 2; H = cv.height = Math.ceil(innerHeight / PX); }
addEventListener("resize", resize); resize();

const rect = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), w, h); };
// draws a shape and its mirror image around the centre line
const twin = (x, y, w, h, c) => { rect(W / 2 - x - w, y, w, h, c); rect(W / 2 + x, y, w, h, c); };
function disc(x, y, r, c) { for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy)); rect(x - w, y + dy, w * 2, 1, c); } }

function sparkPair(dx, y, vx, vy, life, colour) {
  [-1, 1].forEach(d => sparks.push({x: d * dx, y, vx: d * vx, vy, life, colour}));
}
function burst(y, colour, n) {
  for (let i = 0; i < n; i++) { const a = rand(-1.4, 1.4), v = rand(20, 110); sparkPair(2, y, Math.cos(a) * v, Math.sin(a) * v, rand(.5, 1.3), i % 3 ? colour : "#ffffff"); }
}

function frame(ms) {
  const t = ms / 1000, dt = Math.min(.05, t - last || .016); last = t;
  const before = alt;
  alt += (target - alt) * Math.min(1, dt * 2);
  if (Math.abs(target - alt) < .5) alt = target;
  boost = Math.max(0, boost - dt);
  $("alt").textContent = Math.round(alt) + " KM";
  const h = Math.min(1, alt / (PER_DAY * 100 * KM)), k = Math.min(2, Math.floor(h * 3)), f = h * 3 - k;
  const top = mix(STOPS[k][0], STOPS[k + 1][0], f), bottom = mix(STOPS[k][1], STOPS[k + 1][1], f);
  const bands = 14;
  for (let i = 0; i < bands; i++) rect(0, i * H / bands, W, Math.ceil(H / bands) + 1, mix(top, bottom, i / (bands - 1)));
  const speed = (alt - before) / dt;

  if (h > .12) stars.forEach(([x, y, o]) => {
    const sy = (y * H + alt * .5) % H, len = speed > 20 ? 4 : 1;
    if (Math.sin(t * 3 + o) > -.6) twin(x * W, sy, 1, len, "#ffffff");
  });
  // planets rise into view as the rocket climbs
  [[.36, 420, 9, "#ff9a3c", "#ffe14a"], [.27, 250, 6, "#3ce0ff", "#b7f6ff"]].forEach(([x, at, r, c, hi]) => {
    const y = H * .34 + (alt - at) * .35;
    if (y > -r && y < H + r && alt > 80) [-1, 1].forEach(d => { const px = W / 2 + d * x * W; disc(px, y, r, c); disc(px - 2, y - 2, Math.ceil(r / 3), hi); rect(px - r - 4, y, (r + 4) * 2, 1, "#fff8ff"); });
  });
  if (h < .6) [[.34, .2, 1.3], [.22, .46, .8], [.42, .66, 1]].forEach(([x, y, s]) => {
    const cy = y * H + alt * 1.1 * s, cxp = x * W + Math.sin(t * .6 + y * 9) * 5;
    twin(cxp - 12 * s, cy, Math.round(24 * s), Math.round(5 * s), "#ffffff");
    twin(cxp - 7 * s, cy - 4 * s, Math.round(13 * s), Math.round(5 * s), "#ffffff");
    twin(cxp - 10 * s, cy + 5 * s, Math.round(20 * s), 2, "#d7c8ff");
  });

  const hud = $("alt").getBoundingClientRect().bottom / PX, card = document.querySelector("main").getBoundingClientRect().top / PX;
  const gap = card - hud;
  const s = Math.max(1, Math.min(3, Math.floor(gap / 34)));
  const rh = ROCKET.length * s;
  const jitter = boost > 0 && !calm ? Math.round(rand(-1, 1)) : 0;
  const y = Math.round(hud + Math.max(1, (gap - rh - 8 * s) / 2) + Math.sin(t * 2.2) * 1.5) + jitter;

  // launch pad, seen until lift-off
  const ground = card - 4 + alt * 2.5;
  if (ground < H + 40) {
    for (let i = 0; i < W / 2; i += 10) { const bh = 8 + (i * 7) % 17; twin(i, ground - bh, 8, bh + H, i % 20 ? "#7b4bd6" : "#5a3bb8"); twin(i + 2, ground - bh + 3, 2, 2, "#ffe14a"); }
    twin(0, ground, W / 2 + 1, H, "#2fbf71");
    twin(0, ground, 16, 3, "#b9c4ee");
    [3, 9, 15, 21].forEach(n => twin(11 * s + 2, ground - n, 3, 3, n % 2 ? "#ff3d8b" : "#ffffff"));
  }

  const flame = (boost > 0 ? 14 : 5) + Math.floor(Math.sin(t * 30) * 2);
  for (let i = 0; i < flame; i++) {
    const w = Math.max(1, Math.round(4 * (1 - i / flame)));
    twin(0, y + rh - s + i * s, w * s, s, i < flame * .35 ? "#ffe14a" : i < flame * .7 ? "#ff9a3c" : "#ff3d8b");
  }
  ROCKET.forEach((row, ry) => [...row].forEach((c, rx) => { if (c !== ".") rect(W / 2 + (rx - 9) * s, y + ry * s, s, s, PAL[c]); }));

  if (!calm && Math.random() < (boost > 0 ? 1 : .15)) sparkPair(rand(1, 5), y + rh + 4, rand(2, 22), rand(30, 80), rand(.4, .9), boost > 0 ? "#ffe14a" : "#ffffff");
  sparks = sparks.filter(q => (q.life -= dt) > 0);
  sparks.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; const n = q.life > .4 ? 2 : 1; rect(W / 2 + q.x - n / 2, q.y, n, n, q.colour); });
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
  burst($("alt").getBoundingClientRect().bottom / PX + 25, TIERS[hit.tier][2], 14 + hit.tier * 10);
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
  $("next").textContent = state.results.length < PER_DAY ? "NEXT" : "RESULTS";
  $("next").focus();
  $("play").classList.remove("urgent");
  fly(true, hit);
  FX.answer(hit, state.results, TIERS);
}

function finish() {
  screen("done");
  $("total").textContent = `${score()}/${PER_DAY * 100} PTS · ${score() * KM} KM`;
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

$("legend").innerHTML = TIERS.map(([n, p, c], i) => `<li style="--c:${c}33">${gem(i)}<span>${n}</span><span>${p}</span></li>`).join("");
const pips = () => document.querySelector(".pips").replaceChildren(...Array.from({length: PER_DAY}, (_, i) => {
  const li = document.createElement("li"), r = state.results[i];
  if (r) li.style.background = r.tier < 0 ? "#8b8fa8" : TIERS[r.tier][2];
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
  try { await navigator.clipboard.writeText(text); $("share").textContent = "COPIED"; }
  catch { prompt("Copy your result", text); }
};
$("again").onclick = () => { try { localStorage.removeItem(KEY); } catch {} location.reload(); };

fly(false);
requestAnimationFrame(frame);
if (state.results.length >= PER_DAY) finish(); else if (state.started) ask();
