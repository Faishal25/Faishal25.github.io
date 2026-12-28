"use strict";

/* Menu */
{
  const menu = document.getElementById("menu");
  const links = document.getElementById("links");
  const set = (open) => {
    links.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", open);
    menu.textContent = open ? "Close" : "Menu";
  };
  menu.addEventListener("click", () => set(!links.classList.contains("open")));
  links.addEventListener("click", (e) => e.target.closest("a") && set(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && links.classList.contains("open")) { set(false); menu.focus(); }
  });

  // Mark the section being read
  const items = [...links.querySelectorAll("a")];
  const spy = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const a = items.find((x) => x.hash === "#" + en.target.id);
      a.classList.toggle("on", en.isIntersecting);
    }
  }, { rootMargin: "-45% 0px -54% 0px" });
  items.forEach((a) => spy.observe(document.querySelector(a.hash)));
}

/* Hexagons with symbols of my work, linked by circuit traces, in the gaps between sections */
{
  const icons = {
    chip: "M-8-8h16v16h-16zM-4-8v-5M4-8v-5M-4 8v5M4 8v5M-8-4h-5M-8 4h-5M8-4h5M8 4h5",
    radar: "M0 9v-5M-5-1a7 7 0 0 1 10 0M-9-5a13 13 0 0 1 18 0M-13-9a19 19 0 0 1 26 0",
    camera: "M-12-6h6l2-4h8l2 4h6v15h-24zM5 1a5 5 0 1 1-10 0a5 5 0 1 1 10 0",
    car: "M-12 8v-7l3-8h18l3 8v7zM-12 1h24M-8 8v3M8 8v3M-8 4.500h3M5 4.500h3",
  };
  // column, row, look
  const sets = [
    [[0, 0], [0, 1, "f"], [0, 2, "b"], [1, 0, "f"], [1, 1, "", "chip"], [1, 2], [2, 0], [2, 1, "f"], [3, 0, "", "radar"], [4, 0, "m"]],
    [[0, 0, "f"], [0, 1], [0, 2], [1, 0, "", "camera"], [1, 1, "b"], [2, 0], [2, 1, "f"], [2, 2, "m"], [3, 1, "", "car"]],
  ];
  const at = (c, r) => [30 + c * 48, 30 + r * 56 + (c % 2 ? 28 : 0)];
  const hexagon = "-29,0 -14.5,-25 14.5,-25 29,0 14.5,25 -14.5,25";
  const cluster = (k) => {
    const [x, y] = at(...sets[k].at(-1 - (k ? 0 : 1)));
    const d = k ? `M${x + 29} ${y}h34l16-26h70` : `M${x + 14} ${y + 25}l18 32h110`;
    const [ex, ey] = k ? [x + 149, y - 26] : [x + 142, y + 57];
    return `<path d="${d}"/><path class="run" d="${d}"/><circle cx="${ex}" cy="${ey}" r="4.500"/>` + sets[k].map(([c, r, look, icon]) =>
      `<g transform="translate(${at(c, r)})"><polygon class="${look || ""}" points="${hexagon}"/>${icon ? `<path class="i" d="${icons[icon]}"/>` : ""}</g>`).join("");
  };
  const add = (where, k, side = "") => document.querySelector(where).insertAdjacentHTML("beforeend",
    `<svg class="hx ${side}" viewBox="0 0 350 200" aria-hidden="true">${cluster(k)}</svg>`);
  add("#top", 0);
  add("#thesis", 1); add("#thesis", 0, "r");
  add("#sekar", 0); add("#sekar", 1, "r");
  add("#demos", 1); add("#demos", 0, "r");
  add("#work > .band:last-child", 0); add("#work > .band:last-child", 1, "r");
  add("#certificates", 1); add("#certificates", 0, "r");
}

/* Certificates and experience photos */
{
  const viewer = document.getElementById("viewer");
  document.addEventListener("click", (e) => {
    const b = e.target.closest("#certs button, .shots button");
    if (!b) return;
    const pic = b.querySelector("img");
    const cert = b.querySelector("b");
    const title = cert ? cert.textContent : pic.alt;
    const img = viewer.querySelector("img");
    img.src = pic.src;
    img.alt = cert ? "Certificate: " + title : title;
    document.getElementById("viewer-title").textContent = title;
    viewer.showModal();
  });
  viewer.addEventListener("click", (e) => {
    if (e.target === viewer || e.target.closest("button")) viewer.close();
  });
}

/* Contact form: same Google Apps Script as the first portfolio */
{
  const url = "https://script.google.com/macros/s/AKfycbz28topKSndKgbtkJzM8yGCCy8EFRauGGrT8DRF_Y-KMPrpOjJxitMYXpWBvyq7jBl2/exec";
  const form = document.getElementById("form");
  const status = document.getElementById("status");
  const send = form.querySelector("button");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    send.disabled = true;
    status.textContent = "Sending…";
    try {
      const res = await fetch(url, { method: "POST", body: new FormData(form) });
      if (!res.ok) throw new Error(res.status);
      form.reset();
      status.textContent = "Message sent. Thank you!";
    } catch {
      status.textContent = "The message was not sent. Please try again, or use LinkedIn.";
    }
    send.disabled = false;
  });
}

/* Hero: bird's-eye view of a car sensing the road. Units are metres. */
{
  const cv = document.getElementById("road");
  const ctx = cv.getContext("2d");
  const LANE = 3.6, ROAD = LANE * 4;
  const C = { block: "#12295f", edge: "#5f86ea", shade: "#040a1a80", road: "#071330", dark: "#0a1a40", hot: "#5fe3cf" };
  const notes = {
    camera: "Cameras know what each vehicle is, but are unsure how far away it is.",
    radar: "Radar measures distance and speed well, but not what the object is.",
    fused: "Together they give the type, position and speed of each vehicle.",
  };
  // lane centre x, start y (up is ahead), size, speed in km/h (negative is oncoming)
  const cars = [
    { x: 0.5, y: 17, w: 1.9, l: 4.5, v: 48, name: "Car" },
    { x: 1.5, y: 7, w: 2.5, l: 8.5, v: 38, name: "Truck" },
    { x: 1.5, y: -9, w: 0.9, l: 2.1, v: 56, name: "Motorbike" },
    { x: -0.5, y: 24, w: 1.9, l: 4.4, v: -42, name: "Car" },
    { x: -1.5, y: 5, w: 2.5, l: 10, v: -34, name: "Bus" },
    { x: -0.5, y: -6, w: 1.9, l: 4.5, v: -45, name: "Car" },
  ].map((c) => ({ ...c, x: c.x * LANE }));
  const EGO = 45, TOP = 36, BOTTOM = -24;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let W = 0, H = 0, S = 1, cx = 0, cy = 0, mode = "fused", t = 0, last = 0, raf = 0, seen = true;
  let paused = still.matches;

  const X = (m) => cx + m * S, Y = (m) => cy - m * S;
  const box = (x, y, w, l, r, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(X(x - w / 2), Y(y + l / 2), w * S, l * S, r * S);
    ctx.fill();
  };
  const wrap = (v, lo, hi) => ((((v - lo) % (hi - lo)) + hi - lo) % (hi - lo)) + lo;

  function car(c, ego) {
    const f = c.v < 0 ? -1 : 1;
    box(c.x + 0.35, c.y - 0.35, c.w, c.l, 0.5, C.dark);
    if (c.name === "Motorbike") {
      box(c.x, c.y, 0.45, c.l, 0.2, "#dbe5ff");
      box(c.x, c.y - 0.1, 0.9, 0.75, 0.35, "#b9c7ff");
      return;
    }
    box(c.x, c.y, c.w, c.l, ego || c.l < 6 ? 0.7 : 0.25, ego ? C.hot : "#dbe5ff");
    if (c.l > 6) {
      box(c.x, c.y + f * (c.l / 2 - 0.8), c.w - 0.4, 0.8, 0.15, C.dark);
      box(c.x, c.y - f * 0.9, c.w - 0.5, c.l - 3, 0.1, "#a9bdf5");
    } else {
      box(c.x, c.y + f * 0.65, c.w - 0.4, 0.9, 0.25, C.dark);
      box(c.x, c.y - f * 1.45, c.w - 0.5, 0.6, 0.2, C.dark);
    }
  }

  function label(text, x, y) {
    ctx.font = "600 14px 'Plus Jakarta Sans', Arial, sans-serif";
    const w = ctx.measureText(text).width + 14;
    const px = Math.max(4, Math.min(W - w - 4, x - w / 2));
    ctx.fillStyle = C.hot;
    ctx.beginPath(); ctx.roundRect(px, y - 25, w, 23, 7); ctx.fill();
    ctx.fillStyle = "#04211d";
    ctx.fillText(text, px + 7, y - 8);
  }

  function sense(c, i) {
    const rx = c.x - LANE / 2, d = Math.hypot(rx, c.y);
    if (mode === "radar") {
      ctx.fillStyle = C.hot;
      for (let k = 0; k < 6; k++) {
        const a = Math.sin(k * 9.7 + i * 3.1) * 0.5, b = Math.cos(k * 5.3 + i) * 0.5;
        ctx.beginPath();
        ctx.arc(X(c.x + a * c.w), Y(c.y + b * c.l), 4, 0, 7);
        ctx.fill();
      }
      const tip = Y(c.y + (c.v / 45) * 5), dir = Math.sign(c.v);
      ctx.strokeStyle = C.hot; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(X(c.x), Y(c.y)); ctx.lineTo(X(c.x), tip);
      ctx.moveTo(X(c.x) - 6, tip + dir * 8); ctx.lineTo(X(c.x), tip); ctx.lineTo(X(c.x) + 6, tip + dir * 8);
      ctx.stroke();
      label(Math.abs(c.v) + " km/h", X(c.x), Y(c.y + c.l / 2) - (c.v > 0 ? 40 : 4));
      return;
    }
    // Camera error runs along the line of sight and grows with distance
    const e = mode === "camera" ? Math.sin(t * 1.3 + i * 2) * d * 0.1 : 0;
    const x = c.x + (rx / d) * e, y = c.y + (c.y / d) * e, p = 0.45;
    ctx.strokeStyle = C.hot; ctx.lineWidth = 3;
    ctx.setLineDash(mode === "camera" ? [7, 6] : []);
    ctx.strokeRect(X(x - c.w / 2 - p), Y(y + c.l / 2 + p), (c.w + 2 * p) * S, (c.l + 2 * p) * S);
    ctx.setLineDash([]);
    label(mode === "camera" ? c.name : `${c.name} ${Math.abs(c.v)} km/h`, X(x), Y(y + c.l / 2 + p));
  }

  function draw() {
    const run = (EGO / 3.6) * t;
    ctx.clearRect(0, 0, W, H);

    // Roadside: buildings and trees, all lit from the upper left
    for (let i = 0; i < 6; i++) {
      const y = wrap(i * 15 - run, -40, 50);
      for (const s of [-1, 1]) {
        const x = s * (ROAD / 2 + 9.5), l = 8 + ((i * 3 + s) % 4);
        box(x + 1, y - 1, 9, l, 0.3, C.shade);
        box(x, y, 9, l, 0.3, C.block);
        ctx.strokeStyle = C.edge; ctx.lineWidth = 1.2; ctx.stroke();
        box(x - 1, y + 1, 4, l - 4, 0.2, "#1d3d8c"); ctx.stroke();
        for (const [r, o, col] of [[1.35, 0.4, C.shade], [1.3, 0, "#17695f"], [0.7, -0.35, "#2f9d8d"]]) {
          ctx.fillStyle = col; ctx.beginPath();
          ctx.arc(X(s * (ROAD / 2 + 2.6) + o), Y(y + 7.5 - o), r * S, 0, 7); ctx.fill();
        }
      }
    }
    ctx.fillStyle = C.road; ctx.fillRect(X(-ROAD / 2 - 0.6), 0, (ROAD + 1.2) * S, H);
    ctx.fillStyle = "#8fabf5";
    for (const x of [-ROAD / 2, -0.18, 0.18, ROAD / 2]) ctx.fillRect(X(x) - 1, 0, 2, H);
    for (const x of [-LANE, LANE])
      for (let i = 0; i < 15; i++) ctx.fillRect(X(x) - 1.5, Y(wrap(i * 6 - run, -40, 50)), 3, 3 * S);


    // What the sensors cover
    const ego = { x: LANE / 2, y: 0, w: 1.9, l: 4.6, v: EGO };
    ctx.save(); ctx.translate(X(ego.x), Y(0));
    if (mode !== "radar") {
      ctx.fillStyle = "#5fe3cf24";
      for (let k = 0; k < 6; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 23 * S, a - 0.47, a + 0.47); ctx.fill();
      }
    }
    if (mode !== "camera") {
      ctx.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        const r = wrap(k * 7 + t * 8, 0, 28);
        ctx.strokeStyle = `rgba(95,227,207,${0.8 * (1 - r / 28)})`;
        ctx.beginPath(); ctx.arc(0, 0, r * S, 0, 7); ctx.stroke();
      }
    }
    ctx.restore();

    const now = cars.map((c) => {
      // Same-direction traffic drifts gently; oncoming traffic loops past
      const y = c.v > 0 ? c.y + Math.sin(t * 0.25 + c.y) * 2.5
        : wrap(c.y + ((c.v - EGO) / 3.6) * t * 0.35, BOTTOM, TOP);
      return { ...c, y };
    });
    now.forEach((c) => car(c));
    car(ego, true);
    now.forEach((c, i) => Math.hypot(c.x - ego.x, c.y) < 27 && sense(c, i));

    // Fade every edge into the page background
    ctx.globalCompositeOperation = "destination-out";
    for (const [x, y] of [[W * 0.24, 0], [-W * 0.24, 0], [0, H * 0.16], [0, -H * 0.16]]) {
      const sx = x < 0 ? W : 0, sy = y < 0 ? H : 0;
      const g = ctx.createLinearGradient(sx, sy, sx + x, sy + y);
      g.addColorStop(0, "#000"); g.addColorStop(1, "#0000");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function frame(ms) {
    t += Math.min(0.05, (ms - last) / 1000 || 0);
    last = ms;
    draw();
    raf = requestAnimationFrame(frame);
  }
  function play() {
    cancelAnimationFrame(raf);
    last = performance.now();
    if (!paused && seen) raf = requestAnimationFrame(frame); else draw();
  }

  const size = new ResizeObserver(() => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = Math.max(11, Math.min(18, W / 32));
    cx = W / 2; cy = (H - document.querySelector(".panel").offsetHeight - 20) * 0.72; // keep our car above the panel
    draw();
  });
  size.observe(cv);
  const view = new IntersectionObserver(([en]) => { seen = en.isIntersecting; play(); });
  view.observe(cv);

  const pause = document.getElementById("pause");
  const text = () => { pause.textContent = paused ? "Play" : "Pause"; };
  pause.addEventListener("click", () => { paused = !paused; text(); play(); });
  const buttons = document.querySelectorAll("[data-mode]");
  buttons.forEach((b) => b.addEventListener("click", () => {
    mode = b.dataset.mode;
    buttons.forEach((x) => x.setAttribute("aria-pressed", x === b));
    document.getElementById("note").textContent = notes[mode];
    draw();
  }));
  text();
}
