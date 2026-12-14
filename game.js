const TIERS = [["Pebble",10,"#9a948b"],["Copper",30,"#c8763c"],["Silver",55,"#a9bccb"],["Gold",80,"#eeb422"],["Diamond",100,"#4fd1d9"]];
const PER_DAY = 7, SECONDS = 25, METRES = 5;
const $ = id => document.getElementById(id);
const gem = c => `<svg viewBox="0 0 40 40"><path d="M10 6h20l8 11-18 19L2 17z" fill="${c}" stroke="#2b2118" stroke-width="2.5" stroke-linejoin="round"/><path d="M2 17h36M14 6l-3 11 9 19 9-19-3-11" fill="none" stroke="#2b2118" stroke-width="1.2"/></svg>`;

const now = new Date();
const day = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 11, 14)) / 864e5);
const set = Array.from({length: PER_DAY}, (_, i) => QUESTIONS[(((day * PER_DAY + i) % QUESTIONS.length) + QUESTIONS.length) % QUESTIONS.length]);
const KEY = "rockbottom-" + day;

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

function dig(animate) {
  const metres = score() * METRES, max = PER_DAY * 100 * METRES;
  $("earth").style.transform = `translateY(${-(metres / max) * 280}vh)`;
  const from = shown, start = performance.now();
  shown = metres;
  if (animate && metres > from) {
    $("drill").classList.add("on");
    setTimeout(() => $("drill").classList.remove("on"), 1400);
  }
  (function tick(t) {
    const p = animate ? Math.max(0, Math.min(1, (t - start) / 1400)) : 1;
    $("depth").textContent = Math.round(from + (metres - from) * p) + " m";
    if (p < 1) requestAnimationFrame(tick);
  })(start);
}

const screen = id => ["start", "play", "done"].forEach(s => $(s).hidden = s !== id);

function ask() {
  if (state.results.length >= PER_DAY) return finish();
  screen("play");
  const i = state.results.length;
  $("count").textContent = `Question ${i + 1} of ${PER_DAY}`;
  $("question").textContent = set[i][0];
  $("form").hidden = false; $("reveal").hidden = true; $("msg").textContent = "";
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
  if (!left) answer(null);
}

function answer(hit) {
  clearInterval(timer);
  state.results.push(hit ? {tier: hit.tier, name: hit.name} : {tier: -1, name: ""});
  state.deadline = 0; save();
  $("form").hidden = true; $("reveal").hidden = false; $("msg").textContent = "";
  $("gem").innerHTML = gem(hit ? TIERS[hit.tier][2] : "#4a4038");
  $("tier").textContent = hit ? TIERS[hit.tier][0] : "Out of time";
  $("gain").textContent = hit ? `"${hit.name}" drills ${TIERS[hit.tier][1] * METRES} m` : "No depth gained this round.";
  $("next").textContent = state.results.length < PER_DAY ? "Next question" : "See result";
  $("next").focus();
  dig(true);
}

function finish() {
  screen("done");
  $("total").textContent = `${score()} of ${PER_DAY * 100} points, ${score() * METRES} m down.`;
  $("summary").replaceChildren(...state.results.map((r, i) => {
    const li = document.createElement("li");
    li.innerHTML = gem(r.tier < 0 ? "#4a4038" : TIERS[r.tier][2]) + "<span><small></small><span></span></span><b></b>";
    li.querySelector("small").textContent = set[i][0];
    li.querySelector("span span").textContent = r.name || "no answer";
    li.querySelector("b").textContent = r.tier < 0 ? "0" : TIERS[r.tier][1];
    return li;
  }));
}

$("legend").innerHTML = TIERS.map(([n, p, c]) => `<li>${gem(c)}${n}<b>${p * METRES} m</b></li>`).join("");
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
  const text = `Rock Bottom ${day + 1}: ${score()}/700\n` + state.results.map(r => r.tier < 0 ? "⬛" : ["🪨","🟧","⬜","🟨","💎"][r.tier]).join("");
  try { await navigator.clipboard.writeText(text); $("share").textContent = "Copied"; }
  catch { prompt("Copy your result", text); }
};
$("again").onclick = () => { try { localStorage.removeItem(KEY); } catch {} location.reload(); };

dig(false);
if (state.results.length >= PER_DAY) finish(); else if (state.started) ask();
