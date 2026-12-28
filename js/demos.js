"use strict";
{
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Calls fn(true/false) as an element enters or leaves the screen
const watch = (el, fn, threshold = 0.35) => {
  const o = new IntersectionObserver(([e]) => fn(e.isIntersecting), { threshold });
  o.observe(el);
};
const meter = (name, v) => `<div class="meter"><span>${name}</span><span>${(v * 100).toFixed(1)}%</span><i style="--v:${v * 100}%"></i></div>`;

/* Entrances */
if (!calm) {
  document.documentElement.classList.add("anim");
  const groups = [".feature > *", ".sekar > .sekar-text, .cabinet, .phones img", ".pair figure", ".demo > *"];
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.08 });
  groups.forEach((g) => document.querySelectorAll(g).forEach((el) => {
    el.classList.add("rise");
    el.style.setProperty("--i", [...el.parentNode.children].indexOf(el));
    io.observe(el);
  }));
}

/* Recordings: play on screen, stop off screen, and respect a manual pause */
document.querySelectorAll(".film").forEach((film) => {
  const v = film.querySelector("video"), b = film.querySelector("button");
  let held = calm;
  const label = () => { b.textContent = v.paused ? "Play" : "Pause"; };
  v.addEventListener("play", label);
  v.addEventListener("pause", label);
  b.addEventListener("click", () => { held = !v.paused; held ? v.pause() : v.play().catch(label); });
  watch(film, (on) => { if (!on) v.pause(); else if (!held) v.play().catch(label); });
});

/* Practice analyser. Scoring and shot rules follow graph_screen.dart. */
{
  const cv = $("g-chart"), ctx = cv.getContext("2d"), HZ = 30, MAX = 100;
  const rules = [{ hit: 25, cool: 1, k: 30, kick: 34 }, { hit: 12, cool: 2.5, k: 40, kick: 16 }];
  let mode = 0, on = false, paused = false, calib = null, timer = 0, seen = false, touched = false;
  let bias = [-0.05, 0.01, 0.03], noise = [0.012, 0.012, 0.012], ref = 9.81, magNoise = 0.03;
  let n = 0, t = 0, next = 5, sway = 1.3, jolt = 0, lastShot = -9, count = 0, score = 0, hold = [], shots = [], pts = [];

  // Simulated sensor: aim settles, then the shot jolts it
  function read() {
    t += 1 / HZ;
    const rnd = (a) => (Math.random() - 0.5) * a;
    let hit = 0;
    if (on && !paused && !calib && t > next) { hit = rules[mode].kick; jolt = 1; next = t + 4.5 + Math.random() * 2.5; sway = 0.9 + Math.random() * 0.9; }
    const a = calib ? 0 : sway * Math.max(0.05, Math.min(1, (next - t - 0.6) / 4)) ;
    jolt *= 0.8;
    return {
      gx: -0.05 + a * 0.55 * Math.sin(t * 2.3 + 1) + rnd(0.04) + jolt * rnd(9),
      gy: 0.01 + a * 0.6 * Math.sin(t * 1.7 + 2) + rnd(0.04) + jolt * rnd(9),
      gz: 0.03 + a * 0.7 * Math.cos(t * 2) + rnd(0.04) - jolt * 4,
      mag: 9.81 + rnd(0.1) + hit,
    };
  }
  function rate(p) {
    const d = [p.gx, p.gy, p.gz].map((v, i) => Math.max(0, Math.abs(v - bias[i]) - noise[i] * 2));
    const a = Math.max(0, Math.abs(p.mag - ref) - magNoise * 3);
    return Math.min(100, Math.max(0, 100 - (Math.hypot(...d) + a * 0.5) * rules[mode].k));
  }
  function log() {
    const use = hold.length > 5 ? hold.slice(0, -5) : hold;
    const s = use.length ? use.reduce((x, y) => x + y, 0) / use.length : 0;
    shots.unshift(s);
    $("g-shots").innerHTML = shots.slice(0, 3).map((v, i) => `<li${i ? "" : ' class="new"'}><span>Shot #${shots.length - i}</span><b class="${v > 80 ? "hi" : "lo"}">${v.toFixed(1)}</b></li>`).join("");
  }
  function tick() {
    const p = read();
    $("g-count").textContent = ++count;
    if (calib) {
      calib.push(p);
      if (calib.length >= HZ * 3) {
        const mean = (k) => calib.reduce((s, q) => s + q[k], 0) / calib.length;
        const dev = (k, m) => Math.sqrt(calib.reduce((s, q) => s + (q[k] - m) ** 2, 0) / calib.length);
        bias = ["gx", "gy", "gz"].map(mean); noise = ["gx", "gy", "gz"].map((k, i) => dev(k, bias[i]));
        ref = mean("mag"); magNoise = dev("mag", ref); calib = null; next = t + 5;
        $("g-state").textContent = "Kalibrasi Selesai!"; ui();
        setTimeout(() => { if (!calib) $("g-state").textContent = ""; }, 2000);
      }
      return;
    }
    if (!on || paused) return;
    score = rate(p); hold.push(score); if (hold.length > 20) hold.shift();
    const v = [p.gz - bias[2], -(p.gy - bias[1]), p.gx - bias[0]];
    pts.push(v); if (pts.length > MAX) pts.shift();
    if (p.mag > rules[mode].hit && t - lastShot > rules[mode].cool) { lastShot = t; log(); }
    if (++n % 3 === 0) {
      $("g-score").textContent = Math.trunc(score);
      ["g-elev", "g-wind", "g-cant"].forEach((id, i) => { $(id).textContent = v[i].toFixed(2); });
    }
    draw();
  }
  function draw() {
    const W = cv.clientWidth, H = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
    const y = (v) => H / 2 - (Math.max(-5, Math.min(5, v)) / 5) * (H / 2 - 12);
    ctx.lineWidth = 1; ctx.strokeStyle = "#cac4d0";
    for (let g = -4; g <= 4; g += 2) { ctx.beginPath(); ctx.moveTo(0, y(g)); ctx.lineTo(W, y(g)); ctx.stroke(); }
    if (!pts.length) {
      ctx.fillStyle = "#49454f"; ctx.font = "600 16px Overpass, Arial"; ctx.textAlign = "center";
      ctx.fillText("Tekan Start untuk memulai...", W / 2, H / 2 - 12); return;
    }
    ["#d93025", "#1e8e3e", "#1a73e8"].forEach((c, k) => {
      ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath();
      pts.forEach((p, i) => ctx.lineTo((i / (MAX - 1)) * W, y(p[k]))); ctx.stroke();
    });
  }
  function ui() {
    $("g-run").textContent = on ? (paused ? "Resume" : "Pause") : "Start";
    $("g-cal").disabled = !!calib; $("g-cal").textContent = calib ? "Wait..." : "Kalibrasi";
    const need = seen && (calib || (on && !paused));
    if (need && !timer) timer = setInterval(tick, 1000 / HZ);
    if (!need && timer) { clearInterval(timer); timer = 0; }
  }
  function clear() { pts = []; hold = []; shots = []; score = 0; next = t + 4; $("g-score").textContent = "0"; $("g-shots").innerHTML = "<li>Belum ada data.</li>"; draw(); }
  $("g-run").addEventListener("click", () => { touched = true; if (!on) { on = true; paused = false; clear(); } else paused = !paused; ui(); });
  $("g-reset").addEventListener("click", () => { touched = true; on = paused = false; clear(); ui(); });
  $("g-log").addEventListener("click", log);
  $("g-cal").addEventListener("click", () => { touched = true; calib = []; $("g-state").textContent = "Sedang Kalibrasi..."; ui(); });
  $("g-mode").addEventListener("change", (e) => { mode = +e.target.value; });
  watch(cv, (v) => { seen = v; if (v && !touched && !calm && !on) on = true; ui(); }, 0.2);
  const size = new ResizeObserver(draw); size.observe(cv);
}

/* HaloVet: questions from feature_questions.py, prediction from the trained forest */
{
  const log = $("v-log"), keys = $("v-keys");
  const yes = ["Ya", "Tidak"];
  const animals = { Kucing: 1, Sapi: 2, Anjing: 3, Kambing: 4, Kuda: 5, Babi: 6, Kelinci: 7, Domba: 8 };
  const labels = ["infeksi bakteri", "penyakit klinis", "infeksi lainnya", "infeksi pernapasan", "infeksi virus"];
  const Q = [
    ["pet_name", "Siapa nama hewan peliharaan Anda?", ["Milo", "Luna", "Mochi"]],
    ["gender", "Apakah hewan Anda jantan atau betina?", ["Jantan", "Betina"]],
    ["animal_type", "Termasuk jenis hewan apakah {p}?", Object.keys(animals)],
    ["age", "Berapa usia {p} (dalam tahun)?", ["1", "2", "4", "7", "10"]],
    ["duration", "Berapa hari gejala ini sudah berlangsung?", ["1", "3", "5", "7", "14"]],
    ["milk_yield_issue", "Apakah produksi susu terganggu?"],
    ["fever", "Apakah {p} mengalami demam?"],
    ["nasal_discharge", "Apakah {p} mengeluarkan cairan dari hidung?"],
    ["sneezing", "Apakah {p} sering bersin-bersin?"],
    ["skin_lesions", "Apakah terdapat luka pada kulit {p}?"],
    ["lameness", "Apakah {p} terlihat pincang atau sulit berjalan?"],
    ["wool_issue", "Apakah ada masalah pada bulu atau kulit {p}?"],
    ["lethargy", "Apakah {p} tampak lemas atau tidak aktif?"],
    ["diarrhea", "Apakah {p} mengalami diare?"],
    ["labored_breathing", "Apakah {p} tampak kesulitan bernapas?"],
    ["reduced_mobility", "Apakah gerakan {p} menjadi terbatas?"],
    ["dehydration", "Apakah {p} menunjukkan tanda-tanda dehidrasi?"],
    ["weight_loss", "Apakah berat badan {p} menurun?"],
  ];
  const sample = { pet_name: "Milo", gender: "Jantan", animal_type: "Kucing", age: "2", duration: "3", fever: "Ya", nasal_discharge: "Ya", sneezing: "Ya", lethargy: "Ya" };
  let run = 0, load = null, begun = false;

  const model = () => load ||= new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "js/halovet-model.js"; s.onload = () => ok(window.HALOVET);
    s.onerror = () => { load = null; no(); };
    document.head.append(s);
  });
  // Average the class shares over all trees, as scikit-learn does
  window.halovetPredict = (m, row) => {
    const sum = [0, 0, 0, 0, 0];
    for (const tree of m.trees) {
      let n = tree[0];
      while (n.length === 4) n = tree[row[n[0]] <= n[1] ? n[2] : n[3]];
      n.forEach((v, i) => { sum[i] += v; });
    }
    const all = sum.reduce((a, b) => a + b);
    return sum.map((v) => v / all);
  };
  const say = (text, me) => {
    const p = document.createElement("p");
    p.textContent = text; if (me) p.className = "me";
    log.append(p); log.scrollTop = log.scrollHeight; return p;
  };
  const choose = (list, id) => new Promise((ok) => {
    keys.replaceChildren(...list.map((x) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = x;
      b.addEventListener("click", () => { if (id === run) { const f = keys.contains(document.activeElement); ok(x); if (f) setTimeout(() => keys.querySelector("button")?.focus({ preventScroll: true }), 60); } });
      return b;
    }));
  });

  async function chat(auto) {
    const id = ++run, live = () => id === run, a = {};
    log.replaceChildren(); keys.replaceChildren();
    model().catch(() => {}); // fetch it while the questions run
    $("v-reset").textContent = auto ? "Coba sendiri" : "Ulangi";
    const ask = async (text, list, pick) => {
      say(text);
      if (!auto) return choose(list, id);
      await wait(pick === "Tidak" ? 420 : 850);
      return pick;
    };
    const first = await ask("Halo! Selamat datang di HaloVet. Apa yang bisa saya bantu hari ini?", ["Konsultasi"], "Konsultasi");
    if (!live()) return;
    say(first, true);
    for (const [k, q, list = yes] of Q) {
      const v = await ask(q.replace("{p}", a.pet_name), list, sample[k] || "Tidak");
      if (!live()) return;
      say(v, true); a[k] = v;
      if (auto) await wait(220);
      if (!live()) return;
    }
    keys.replaceChildren();
    const busy = say("Memeriksa gejala…");
    const m = await model().catch(() => null);
    if (!live()) return;
    busy.remove();
    if (!m) say("Model tidak dapat dimuat. Silakan coba lagi.");
    else {
      const num = (k) => k === "animal_type" ? animals[a[k]] : k === "age" || k === "duration" ? +a[k] : +(a[k] === "Ya");
      const p = window.halovetPredict(m, m.features.map(num));
      const order = p.map((v, i) => [v, i]).sort((x, y) => y[0] - x[0]);
      const box = say("");
      box.className = "res";
      box.innerHTML = `<b>Kemungkinan: ${labels[order[0][1]]}</b>Sebaiknya periksakan langsung ke dokter hewan.` + order.map(([v, i]) => meter(labels[i], v)).join("");
      log.scrollTop = log.scrollHeight;
    }
    await choose(["Mulai lagi"], id);
    if (live()) chat(false);
  }
  $("v-reset").addEventListener("click", () => chat(false));
  watch(log, (on) => { if (on && !begun) { begun = true; chat(!calm); } });
}

/* JamuIN: the scan result is the one recorded in the model notebook */
{
  const phone = $("j-phone"), nav = phone.querySelectorAll("[data-go]");
  const cup = (c) => `<svg viewBox="0 0 62 62" aria-hidden="true"><path fill="#e8f5d8" d="M0 0h62v62H0z"/><path fill="#fff" d="M14 22h30v16a11 11 0 0 1-11 11h-8a11 11 0 0 1-11-11z"/><path fill="${c}" d="M14 22h30v7H14z"/><path fill="none" stroke="#fff" stroke-width="4" d="M44 26h3a6 6 0 0 1 0 12h-3"/><path fill="none" stroke="#8bbf3f" stroke-width="2.500" stroke-linecap="round" d="M23 16c-3-4 3-5 0-9M34 16c-3-4 3-5 0-9"/></svg>`;
  const lists = {
    home: [["Kunyit", "Kunyit Asam", "#f2a01e"], ["Kencur", "Beras Kencur", "#d9b98a"]],
    result: [["Jahe", "Wedang Jahe", "#c98a3c"], ["Jahe", "Jahe Madu Hangat", "#e0a53a"]],
  };
  phone.querySelectorAll("[data-list]").forEach((el) => {
    el.innerHTML = lists[el.dataset.list].map(([m, t, c]) => `<div>${cup(c)}<span><small>${m}</small><b>${t}</b></span></div>`).join("");
  });
  $("j-prob").innerHTML = meter("jahe", 0.7366) + meter("kunyit", 0.2624) + meter("lengkuas", 0.001);
  let timer = 0, auto = !calm, seen = false;
  const show = (v) => {
    phone.dataset.view = v; clearTimeout(timer);
    nav.forEach((b) => b.setAttribute("aria-pressed", b.dataset.go === v || (v === "result" && b.dataset.go === "scan")));
    if (v === "scan") timer = setTimeout(show, 3000, "result");
    else if (auto && seen) timer = setTimeout(show, v === "home" ? 3500 : 7000, v === "home" ? "scan" : "home");
  };
  nav.forEach((b) => b.addEventListener("click", () => { auto = false; show(b.dataset.go); }));
  show("home");
  watch(phone, (on) => { seen = on; if (!auto) return; on ? show(phone.dataset.view) : clearTimeout(timer); });
}

/* Headline generator: outputs saved in the notebook */
{
  const saved = {
    intelligence: ["intelligence the role of eco - friendly transportation solutions in reducing environmental impact .", "intelligence sustainable fashion : a trend that promote a more sustainable cities", "intelligence the impact of sustainable tourism : what on education"],
    industry: ["industry systems for self - care and sustainable business leadership"],
    government: ["government the impact of electric public and reducing plastic pollution ."],
  };
  const out = $("n-out"), mask = $("n-mask"), box = $("n-keys"), N = 15, turn = {};
  let run = 0, begun = false;
  mask.innerHTML = "<i></i>".repeat(N * 6);
  const cells = [...mask.children];
  async function write(key) {
    const id = ++run, list = saved[key];
    turn[key] = (turn[key] ?? -1) + 1;
    const words = list[turn[key] % list.length].split(" ");
    [...box.children].forEach((b) => b.setAttribute("aria-pressed", b.textContent === key));
    out.setAttribute("aria-label", words.join(" "));
    out.replaceChildren(); cells.forEach((c) => { c.className = ""; });
    for (let i = 0; i < words.length; i++) {
      const s = document.createElement("span");
      s.textContent = words[i]; out.append(s, " ");
      // Show the latest six steps of the causal mask
      const top = Math.max(0, i - 5);
      cells.forEach((c, k) => {
        const row = top + Math.floor(k / N), col = k % N;
        c.className = row > i || row >= words.length ? "" : col < row ? "see" : col === row ? "now" : "";
      });
      if (!calm) await wait(i ? 420 : 700);
      if (id !== run) return;
    }
  }
  box.replaceChildren(...Object.keys(saved).map((k) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = k; b.addEventListener("click", () => { begun = true; write(k); });
    return b;
  }));
  watch(out, (on) => { if (on && !begun) { begun = true; write("intelligence"); } });
}
}
