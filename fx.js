// Celebration effects and synthesised sound, drawn on a layer above the game.
const FX = (() => {
  const cv = document.getElementById("fx"), cx = cv.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COLOURS = ["#818cf8", "#fbbf24", "#38bdf8", "#c084fc", "#ffffff", "#34d399"];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = () => COLOURS[Math.floor(Math.random() * COLOURS.length)];
  let bits = [], rings = [], words = [], last = 0, running = false, muted = false, audio;
  try { muted = localStorage.getItem("skyhigh-muted") === "1"; } catch {}

  const mute = document.getElementById("mute");
  const label = () => mute.textContent = muted ? "Sound off" : "Sound on";
  mute.onclick = () => { muted = !muted; label(); try { localStorage.setItem("skyhigh-muted", muted ? "1" : "0"); } catch {} };
  label();

  function tone(freq, at, len, type = "square", vol = .06, slide = 0) {
    if (muted) return;
    try {
      audio = audio || new AudioContext();
      const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
      o.type = type === "square" ? "sine" : type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
    } catch {}
  }

  function resize() { cv.width = innerWidth; cv.height = innerHeight; }
  addEventListener("resize", resize); resize();

  // everything is added in mirrored pairs around the centre
  function pair(dx, y, vx, vy, extra) {
    [-1, 1].forEach(d => bits.push({x: innerWidth / 2 + d * dx, y, vx: d * vx, vy, rot: rand(0, 6), spin: d * rand(-12, 12), life: rand(1.4, 2.6), size: rand(7, 15), colour: pick(), ...extra}));
  }
  function explode(dx, y, n, power, colour) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, 7), v = rand(power * .3, power);
      pair(dx, y, Math.cos(a) * v, Math.sin(a) * v - 120, colour && i % 2 ? {colour} : {});
    }
  }
  function ring(colour, delay = 0) { rings.push({t: -delay, colour}); }
  function word(text, y, size, colour, delay = 0) { words.push({text, y, size, colour, t: -delay}); }
  function start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  function frame(ms) {
    const dt = Math.min(.05, (ms - last) / 1000); last = ms;
    const W = cv.width, H = cv.height;
    cx.clearRect(0, 0, W, H);
    rings = rings.filter(r => (r.t += dt) < .8);
    rings.forEach(r => {
      if (r.t < 0) return;
      cx.globalAlpha = 1 - r.t / .8; cx.strokeStyle = r.colour; cx.lineWidth = 26 * (1 - r.t / .8);
      cx.beginPath(); cx.arc(W / 2, H * .45, r.t * Math.max(W, H), 0, 7); cx.stroke();
    });
    bits = bits.filter(b => (b.life -= dt) > 0 && b.y < H + 30);
    bits.forEach(b => {
      b.vy += 620 * dt; b.vx *= 1 - dt * .9; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.spin * dt;
      cx.save(); cx.globalAlpha = Math.min(1, b.life); cx.translate(b.x, b.y); cx.fillStyle = cx.strokeStyle = b.colour;
      if (b.coin) {   // gold diamonds
        cx.rotate(Math.sin(b.rot) * .4); const r = b.size * .6, w = r * (.35 + Math.abs(Math.cos(b.rot)) * .65);
        cx.beginPath(); cx.moveTo(0, -r); cx.lineTo(w, 0); cx.lineTo(0, r); cx.lineTo(-w, 0); cx.fill();
      } else {        // streaks that point the way they fly
        cx.lineCap = "round"; cx.lineWidth = b.size * .28; cx.shadowColor = b.colour; cx.shadowBlur = 8;
        cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(-b.vx * .03, -b.vy * .03); cx.stroke();
      }
      cx.restore();
    });
    words = words.filter(w => (w.t += dt) < 1.5);
    words.forEach(w => {
      if (w.t < 0) return;
      const q = Math.min(1, w.t / .3), pop = .7 + .3 * (1 + 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2);
      const size = Math.min(w.size, W / (w.text.length * .65)) * pop;
      cx.save(); cx.globalAlpha = Math.min(1, q * 2, (1.5 - w.t) * 2.5); cx.textAlign = "center"; cx.textBaseline = "middle";
      cx.font = `700 ${size}px Grotesk, system-ui, sans-serif`;
      const y = H * w.y - w.t * 30;
      cx.shadowColor = "#05071ccc"; cx.shadowBlur = 24; cx.shadowOffsetY = 4;
      cx.lineWidth = size * .09; cx.lineJoin = "round"; cx.strokeStyle = "#0b0f2acc"; cx.strokeText(w.text, W / 2, y);
      cx.shadowColor = "transparent"; cx.fillStyle = w.colour; cx.fillText(w.text, W / 2, y);
      cx.restore();
    });
    cx.globalAlpha = 1;
    if (bits.length || rings.length || words.length) requestAnimationFrame(frame);
    else { running = false; cx.clearRect(0, 0, W, H); }
  }

  const CHEERS = ["Nice", "Great", "Excellent", "Brilliant", "Legendary"];

  function answer(hit, results, tiers) {
    words = [];
    const card = document.getElementById("play");
    if (!hit) { tone(220, 0, .4, "sawtooth", .08, 70); return; }
    const [, points, base] = tiers[hit.tier], colour = hit.tier ? base : "#cbd5e1";
    // rising arpeggio: rarer answers get more notes
    [523, 659, 784, 1047, 1319, 1568, 2093].slice(0, 3 + hit.tier).forEach((f, i) => tone(f, i * .075, .18));
    if (hit.tier >= 3) tone(90, 0, .5, "triangle", .2, 40);
    card.style.setProperty("--c", colour);
    card.classList.remove("glow"); void card.offsetWidth; card.classList.add("glow");
    // gain counts up
    const gain = document.getElementById("gain"), text = gain.textContent, t0 = performance.now();
    (function count(t) {
      const p = Math.min(1, (t - t0) / 700);
      gain.textContent = text.replace(/\d+ km/, Math.round(points * p) + " km");
      if (p < 1) { if (!muted && Math.random() < .3) tone(900 + p * 900, 0, .03, "square", .02); requestAnimationFrame(count); }
    })(t0);
    if (calm) return;
    let streak = 0;
    for (let i = results.length - 1; i >= 0 && results[i].tier >= 2; i--) streak++;
    const y = innerHeight * .45;
    explode(20, y, 18 + hit.tier * 16, 420 + hit.tier * 130, colour);
    ring(colour); if (hit.tier >= 2) ring("#ffffff", .12); if (hit.tier >= 4) ring("#fcd34d", .24);
    word(CHEERS[hit.tier], .2, 54, colour);
    word("+" + points + " km", .33, 36, "#ffffff", .15);
    if (streak >= 2) { word("Streak × " + streak, .72, 30, "#6ee7b7", .35); tone(1760, .55, .2); tone(2349, .63, .3); }
    if (hit.tier >= 3) {
      for (let i = 0; i < 40 + hit.tier * 10; i++) pair(rand(0, innerWidth / 2), rand(-innerHeight * .7, -10), 0, rand(60, 200), {coin: true, colour: "#fbbf24", life: 3.2});
      setTimeout(() => explode(innerWidth * .32, innerHeight * .28, 26, 380), 250);
    }
    start();
  }

  function finale(total, max) {
    const el = document.getElementById("total"), text = el.textContent, t0 = performance.now();
    (function count(t) {
      const p = Math.min(1, (t - t0) / 1300), n = Math.round(total * p);
      el.textContent = text.replace(/^\d+/, n).replace(/\d+ km/, n + " km");
      if (p < 1) { if (Math.random() < .25) tone(500 + p * 1200, 0, .04, "square", .025); requestAnimationFrame(count); }
    })(t0);
    if (calm || !total) return;
    const rank = total > max * .8 ? "Outstanding" : total > max * .5 ? "Sky pilot" : total > max * .25 ? "Good flight" : "Nice try";
    word(rank, .2, 46, "#fcd34d", .2);
    const shows = 1 + Math.floor(total / 100);
    for (let i = 0; i < shows; i++) setTimeout(() => {
      explode(rand(innerWidth * .15, innerWidth * .42), rand(innerHeight * .1, innerHeight * .4), 24, 430);
      tone(rand(300, 600), 0, .25, "triangle", .1, 100); start();
    }, 300 + i * 320);
    [523, 523, 523, 698, 880, 1047].forEach((f, i) => tone(f, 1.3 + i * .12, .25));
    start();
  }

  function miss() {
    const card = document.getElementById("play");
    card.classList.remove("wiggle", "glow"); void card.offsetWidth; card.classList.add("wiggle");
    tone(160, 0, .15, "sawtooth", .07, 110);
  }

  function launch() {
    tone(80, 0, .9, "sawtooth", .09, 600);
    if (calm) return;
    word("Lift off", .3, 48, "#ffffff");
    explode(10, innerHeight * .5, 40, 500); ring("#ffffff"); start();
  }

  return {answer, finale, miss, launch};
})();
