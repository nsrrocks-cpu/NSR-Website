/* ==========================================================================
   NR Visual Studio — app.js
   Bone & Cobalt — editorial studio controller (Vanilla ES6+, zero build step)
   ========================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ==========================================================================
   0. Boot & reduced motion preference
   ========================================================================== */
const prefersReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
let rafId = null;
const rAF = (fn) => (prefersReduce ? 0 : requestAnimationFrame(fn));
const cAF = (id) => cancelAnimationFrame(id);

/* ==========================================================================
   0b. Web Audio API micro-SFX (opt-in, synthesized, no files)
   ========================================================================== */
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx && window.AudioContext) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}
function playTone(type) {
  const ctx = ensureAudio();
  if (!ctx || !$("#sound-toggle")?.classList.contains("sound-on")) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filt = ctx.createBiquadFilter();
  osc.connect(filt); filt.connect(gain); gain.connect(ctx.destination);
  if (type === "tick") {
    osc.type = "square"; osc.frequency.setValueAtTime(3200, t);
    filt.type = "highpass"; filt.frequency.setValueAtTime(4000, t);
    gain.gain.setValueAtTime(0.06, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.start(t); osc.stop(t + 0.06);
  } else if (type === "shutter") {
    osc.type = "sawtooth"; osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(260, t + 0.09);
    filt.type = "lowpass"; filt.frequency.setValueAtTime(2200, t);
    gain.gain.setValueAtTime(0.1, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.start(t); osc.stop(t + 0.14);
  } else if (type === "success") {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.5);
    });
  }
}

/* ==========================================================================
   1. Hero ambient gradient canvas (cobalt field, pointer-reactive)
   ========================================================================== */
const heroCanvas = $("#hero-canvas");
let ctx = null;
let canvasW = 0, canvasH = 0;
let canvasRaf = 0;
let pointerX = 0.5, pointerY = 0.5;
let targetX = 0.5, targetY = 0.5;
let orbs = [];

function orb() {
  return {
    x: Math.random(), y: Math.random(),
    vx: (Math.random() - 0.5) * 0.0006, vy: (Math.random() - 0.5) * 0.0006,
    radius: 180 + Math.random() * 300,
    hue: 228 + Math.random() * 46, // cobalt -> azure spread
    alpha: 0.045 + Math.random() * 0.06,
    drift: 0.002 + Math.random() * 0.005
  };
}
function resizeCanvas() {
  if (!heroCanvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvasW = heroCanvas.parentElement.clientWidth || window.innerWidth;
  canvasH = heroCanvas.parentElement.clientHeight || window.innerHeight;
  heroCanvas.width = canvasW * dpr;
  heroCanvas.height = canvasH * dpr;
  heroCanvas.style.width = canvasW + "px";
  heroCanvas.style.height = canvasH + "px";
  ctx = heroCanvas.getContext("2d");
  ctx.scale(dpr, dpr);
  orbs = Array.from({ length: 2 }, orb);
}
function drawCanvas() {
  if (!ctx || !heroCanvas) return;
  const w = canvasW, h = canvasH;
  ctx.clearRect(0, 0, w, h);
  targetX += (pointerX - targetX) * 0.05;
  targetY += (pointerY - targetY) * 0.05;
  orbs.forEach((o) => {
    o.x += o.vx; o.y += o.vy;
    if (o.x < -0.2 || o.x > 1.2 || o.y < -0.2 || o.y > 1.2) {
      o.x = Math.random(); o.y = Math.random();
      o.vx = (Math.random() - 0.5) * 0.0006; o.vy = (Math.random() - 0.5) * 0.0006;
    }
    const dx = (o.x - targetX) * w;
    const dy = (o.y - targetY) * h;
    const grad = ctx.createRadialGradient(dx, dy, 0, dx, dy, o.radius);
    grad.addColorStop(0, `hsla(${o.hue}, 72%, 52%, ${o.alpha})`);
    grad.addColorStop(1, "hsla(0, 0%, 0%, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(dx, dy, o.radius, 0, Math.PI * 2);
    ctx.fill();
  });
  rafId = canvasRaf = rAF(drawCanvas);
}
function startHeroCanvas() {
  if (!heroCanvas || prefersReduce) { if (heroCanvas) heroCanvas.style.opacity = "0.14"; return; }
  window.addEventListener("resize", resizeCanvas, { passive: true });
  window.addEventListener("pointermove", (e) => {
    pointerX = e.clientX / Math.max(1, window.innerWidth);
    pointerY = e.clientY / Math.max(1, window.innerHeight);
  }, { passive: true });
  resizeCanvas();
  const vis = () => {
    if (document.hidden) { cAF(canvasRaf); canvasRaf = 0; }
    else if (!canvasRaf) { rafId = canvasRaf = rAF(drawCanvas); }
  };
  document.addEventListener("visibilitychange", vis);
  const io = new IntersectionObserver((entries) => {
    const ent = entries[0];
    if (!ent) return;
    if (ent.isIntersecting) { if (!canvasRaf) rafId = canvasRaf = rAF(drawCanvas); }
    else { cAF(canvasRaf); canvasRaf = 0; }
  }, { threshold: 0.02 });
  io.observe(heroCanvas.closest(".hero") || document.body);
  rafId = canvasRaf = rAF(drawCanvas);
}

/* ==========================================================================
   2. Context-aware magnetic editorial cursor
   ========================================================================== */
const cursor = $("#custom-cursor");
const cursorDot = $(".cc__dot", cursor);
const cursorRing = $(".cc__ring", cursor);
const cursorLabel = $(".cc__label", cursor);
let cursorX = window.innerWidth / 2, cursorY = window.innerHeight / 2;
let ringX = window.innerWidth / 2, ringY = window.innerHeight / 2;
let magnetTarget = null;
let cursorMoving = false;
let cursorIdleTimer = null;
let cursorRaf = 0;

function initCursor() {
  if (!cursor || !finePointer || prefersReduce) return;
  document.body.classList.add("has-custom-cursor");
  const cursorLoop = () => {
    ringX += (cursorX - ringX) * 0.16;
    ringY += (cursorY - ringY) * 0.16;
    if (magnetTarget) {
      const r = magnetTarget.getBoundingClientRect();
      ringX += (r.left + r.width / 2 - ringX) * 0.18;
      ringY += (r.top + r.height / 2 - ringY) * 0.18;
    }
    cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
    if (cursorMoving || Math.abs(cursorX - ringX) > 1 || Math.abs(cursorY - ringY) > 1) {
      cursorRaf = rAF(cursorLoop);
    } else {
      cursorRaf = 0;
    }
  };
  const startLoop = () => { if (!cursorRaf) cursorRaf = rAF(cursorLoop); };
  window.addEventListener("pointermove", (e) => {
    cursorX = e.clientX; cursorY = e.clientY;
    cursorDot.style.transform = `translate3d(${cursorX}px, ${cursorY}px, 0)`;
    cursorMoving = true;
    startLoop();
    clearTimeout(cursorIdleTimer);
    cursorIdleTimer = setTimeout(() => { cursorMoving = false; }, 150);
  }, { passive: true });
  startLoop();

  const morph = (el) => {
    if (!el) { cursor.classList.remove("is-active"); cursorLabel.textContent = ""; magnetTarget = null; return; }
    const kind = el.dataset.cursor || "";
    const label = el.dataset.cursorLabel || "";
    cursor.classList.add("is-active");
    cursorLabel.textContent = label;
    magnetTarget = kind === "magnet" ? el : null;
  };
  const clear = () => { cursor.classList.remove("is-active"); cursorLabel.textContent = ""; magnetTarget = null; };
  document.addEventListener("pointerover", (e) => {
    const el = e.target.closest?.("[data-cursor]") || e.target.closest?.("[data-cursor]");
    morph(el);
  }, true);
  document.addEventListener("pointerout", (e) => {
    if (!e.target.closest?.("[data-cursor]")) clear();
  }, true);
}

/* ==========================================================================
   3. Scroll progress + header state
   ========================================================================== */
const scrollProgress = $("#scroll-progress-bar");
const siteHeader = $("#site-header");
function updateScrollProgress() {
  if (!scrollProgress) return;
  const max = document.documentElement.scrollHeight - document.documentElement.clientHeight;
  const p = max > 0 ? (window.scrollY || document.documentElement.scrollTop) / max : 0;
  scrollProgress.style.width = `${clamp(p, 0, 1) * 100}%`;
}
const backTopBtn = $("#btn-backtop");
function onScroll() {
  const y = window.scrollY || document.documentElement.scrollTop;
  if (siteHeader) siteHeader.classList.toggle("is-scrolled", y > 24);
  if (backTopBtn) backTopBtn.classList.toggle("visible", y > 400);
  updateScrollProgress();
}

/* ==========================================================================
   4. Right-edge index rail (scroll-synced chapter highlight + percent)
   ========================================================================== */
const rail = $("#timecode-rail");
const railTime = $("#rail-time");
const railChaps = $$(".rail__chap");
const chapterMap = {
  hero: "#hero", clients: "#clients", work: "#work", craft: "#craft",
  studio: "#studio", lab: "#lab", faq: "#faq", walk: "#walk"
};
function frameCode(scrollY, maxScroll) {
  const totalFrames = 60 * 24;
  const frame = Math.floor(clamp(scrollY / Math.max(1, maxScroll), 0, 1) * totalFrames);
  const h = Math.floor(frame / (60 * 24));
  const m = Math.floor((frame % (60 * 24)) / 24);
  const s = Math.floor((frame % 1440) / 24);
  const f = frame % 24;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}
function updateRail() {
  if (!rail) return;
  const maxScroll = document.documentElement.scrollHeight - document.documentElement.clientHeight;
  const scrollY = window.scrollY || document.documentElement.scrollTop;
  if (railTime) railTime.textContent = frameCode(scrollY, maxScroll) + " / " + frameCode(maxScroll, maxScroll);
  let active = "hero";
  const now = scrollY + document.documentElement.clientHeight / 3;
  for (const [id, sel] of Object.entries(chapterMap)) {
    const el = document.querySelector(sel);
    if (el && el.offsetTop <= now) active = id;
  }
  railChaps.forEach((chap) => chap.classList.toggle("rail__chap--active", chap.dataset.chap === active));
}
function initRail() {
  if (!rail) return;
  if (!prefersReduce) {
    let railTicking = false;
    window.addEventListener("scroll", () => {
      if (!railTicking) {
        rafId = rAF(() => { updateRail(); railTicking = false; });
        railTicking = true;
      }
    }, { passive: true });
  }
  railChaps.forEach((chap) => {
    chap.addEventListener("click", () => {
      const el = document.getElementById(chap.dataset.chap);
      if (el) el.scrollIntoView({ behavior: prefersReduce ? "auto" : "smooth", block: "start" });
    });
  });
  updateRail();
}

/* ==========================================================================
   5. Scroll reveals (IntersectionObserver) + hero entry stagger
   ========================================================================== */
function triggerHeroReveals() {
  $$(".hero .reveal").forEach((el, i) => {
    el.style.transitionDelay = i * 70 + "ms";
    el.classList.add("is-visible");
  });
}
function initReveals() {
  if (!("IntersectionObserver" in window)) {
    $$(".reveal").forEach((el) => el.classList.add("is-visible"));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((ent) => {
      if (ent.isIntersecting) {
        ent.target.classList.add("is-visible");
        io.unobserve(ent.target);
      }
    });
  }, { threshold: 0.05, rootMargin: "0px 0px -40px 0px" });
  $$(".reveal").forEach((el) => io.observe(el));
  /* Safety net: anything already in view after load must never stay invisible. */
  setTimeout(() => {
    const vh = window.innerHeight || 800;
    $$(".reveal:not(.is-visible)").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < vh * 1.15 && r.bottom > 0) el.classList.add("is-visible");
    });
  }, 1800);
}

/* ==========================================================================
   6. Sound toggle (opt-in Web Audio)
   ========================================================================== */
const soundToggle = $("#sound-toggle");
const themeToggle = $("#theme-toggle");
function initTheme() {
  let theme = "dark";
  try {
    theme = localStorage.getItem("nrcw-theme") === "light" ? "light" : "dark";
  } catch (e) { /* storage unavailable */ }
  document.documentElement.setAttribute("data-theme", theme);
  if (themeToggle) {
    themeToggle.setAttribute("aria-pressed", theme === "dark");
    themeToggle.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("nrcw-theme", next); } catch (e) { /* ignore */ }
      themeToggle.setAttribute("aria-pressed", next === "dark");
    });
  }
}
let soundEnabled = false;
let musicGain = null;
let musicTimer = null;
let musicOscs = [];
let chordIdx = 0;
const MUSIC_CHORDS = [
  [261.63, 329.63, 392.0, 493.88],
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 349.23],
  [196.0, 246.94, 293.66, 392.0]
];
function startMusic() {
  const ctx = ensureAudio();
  if (!ctx || musicGain) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  musicGain = ctx.createGain();
  musicGain.gain.value = 0;
  const filt = ctx.createBiquadFilter();
  filt.type = "lowpass";
  filt.frequency.value = 850;
  filt.Q.value = 0.4;
  musicGain.connect(filt);
  filt.connect(ctx.destination);
  musicGain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 2.5);
  const playChord = () => {
    const chord = MUSIC_CHORDS[chordIdx % MUSIC_CHORDS.length];
    chordIdx++;
    const t = ctx.currentTime;
    const old = musicOscs;
    musicOscs = [];
    old.forEach(({ osc, gain }) => {
      try {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(gain.gain.value, t);
        gain.gain.linearRampToValueAtTime(0.0001, t + 2.2);
        osc.stop(t + 2.4);
      } catch (e) { /* already stopped */ }
    });
    chord.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 ? "triangle" : "sine";
      osc.frequency.value = f;
      osc.detune.value = (i - 1.5) * 4;
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.linearRampToValueAtTime(0.5 / (i + 1), t + 2.8);
      osc.connect(g);
      g.connect(musicGain);
      osc.start(t);
      musicOscs.push({ osc, gain: g });
    });
  };
  playChord();
  musicTimer = setInterval(playChord, 7000);
}
function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  const ctx = audioCtx;
  if (!ctx || !musicGain) return;
  const t = ctx.currentTime;
  const g = musicGain;
  try {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(0.0001, t + 0.8);
  } catch (e) { /* ignore */ }
  musicOscs.forEach(({ osc }) => { try { osc.stop(t + 1); } catch (e) { /* ignore */ } });
  musicOscs = [];
  musicGain = null;
}
function applySoundUI(on) {
  if (!soundToggle) return;
  soundToggle.classList.toggle("sound-on", on);
  soundToggle.setAttribute("aria-pressed", String(on));
  soundToggle.setAttribute("aria-label", on ? "Studio audio on" : "Studio audio off");
  const label = soundToggle.querySelector(".eq-label");
  if (label) label.textContent = on ? "Sound on" : "Sound off";
}
function initSound() {
  if (!soundToggle) return;
  let saved = null;
  try { saved = localStorage.getItem("cw-sound"); } catch (e) { /* storage unavailable */ }
  soundEnabled = saved === "on";
  applySoundUI(soundEnabled);
  soundToggle.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    try { localStorage.setItem("cw-sound", soundEnabled ? "on" : "off"); } catch (e) { /* ignore */ }
    applySoundUI(soundEnabled);
    if (soundEnabled) { startMusic(); playTone("success"); } else stopMusic();
  });
  const kick = () => { if (soundEnabled) startMusic(); };
  window.addEventListener("pointerdown", kick, { once: true });
  window.addEventListener("keydown", kick, { once: true });
  document.addEventListener("visibilitychange", () => {
    if (!audioCtx) return;
    if (document.hidden) audioCtx.suspend().catch(() => {});
    else if (soundEnabled) audioCtx.resume().catch(() => {});
  });
  $$(".filter-pill, .discipline-item, .tab-btn, .chip, .nav-links a, .ctl").forEach((el) => {
    el.addEventListener("mouseenter", () => playTone("tick"), { passive: true });
  });
}

/* ==========================================================================
   7. Work editorial filter
   ========================================================================== */
function initServiceStart() {
  $$(".service-card").forEach((card) => {
    const btn = card.querySelector(".service-card__cta");
    if (btn && !btn.dataset.label) btn.dataset.label = btn.innerHTML;
    const toggle = () => {
      const on = card.classList.toggle("is-selected");
      card.setAttribute("aria-pressed", String(on));
      if (btn) btn.innerHTML = on ? "&#10003; In your scope — tap to remove" : btn.dataset.label;
      playTone("tick");
      if (typeof renderScope === "function") renderScope();
    };
    card.addEventListener("click", toggle);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
  });
}
function initWorkFilters() {
  const grid = $("#bento-grid");
  const empty = $("#bento-empty");
  if (!grid) return;
  const pills = $$(".filter-pill");
  const cards = $$(".work-card");
  const allPill = pills.find((p) => p.dataset.filter === "all");
  if (allPill) allPill.textContent = `All`;
  const apply = (cat) => {
    pills.forEach((pill) => pill.classList.toggle("filter-pill--active", pill.dataset.filter === cat));
    let show = 0;
    cards.forEach((card) => {
      const match = cat === "all" || card.dataset.category === cat;
      card.style.display = match ? "" : "none";
      if (match) show++;
    });
    if (empty) empty.hidden = show > 0;
    grid.classList.toggle("is-filtered", cat !== "all");
    playTone("tick");
  };
  pills.forEach((pill) => {
    pill.addEventListener("click", () => apply(pill.dataset.filter));
  });
}

/* Work view switcher: Grid (bento cards) <-> Index (editorial rows). */
function initWorkView() {
  const grid = $("#bento-grid");
  const index = $("#work-index");
  const btns = $$(".view-btn");
  if (!grid || !index || !btns.length) return;
  const rows = [];
  $$(".work-card").forEach((card, n) => {
    const client = card.querySelector(".work-card__title")?.textContent?.trim() || "Project";
    const outcome = card.querySelector(".work-card__desc")?.textContent?.trim() || "";
    const cat = card.querySelector(".work-card__cat")?.textContent?.trim() || "";
    rows.push({ n: n + 1, client, outcome, cat, year: card.querySelector(".work-card__year")?.textContent?.trim() || "" });
  });
  index.innerHTML = rows.map((r) => `
    <article class="index-row">
      <span class="index-row__no">${String(r.n).padStart(2, "0")}</span>
      <span class="index-row__badge">${r.n <= 2 ? "New" : "Live"}</span>
      <span class="index-row__cat">${r.cat}</span>
      <span class="index-row__client">${r.client} <span aria-hidden="true">&rarr;</span> <span class="index-row__outcome">${r.outcome}</span></span>
      <span class="index-row__year">${r.year}</span>
    </article>`).join("");
  btns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.workView;
      btns.forEach((b) => {
        const on = b === btn;
        b.classList.toggle("view-btn--active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      grid.hidden = view !== "grid";
      index.hidden = view !== "index";
    });
  });
}

/* ==========================================================================
   8. Raw -> Mastered drag scrubber (mouse + touch + keyboard)
   ========================================================================== */
function initScrubber() {
  const stage = $("#scrub-stage");
  const slider = $("#scrub-slider");
  const divider = $("#scrub-divider");
  const raw = $(".scrub-pane--raw", stage);
  const mastered = $(".scrub-pane--mastered", stage);
  if (!stage || !slider || !divider || !raw || !mastered) return;
  function apply(v) {
    v = clamp(v, 0, 100);
    slider.value = v;
    stage.style.setProperty("--slider-pos", `${v}%`);
    divider.style.left = `${v}%`;
    const tc = $("#scrub-tc");
    if (tc) {
      const cur = (v / 100) * 95;
      const fr = Math.floor((cur % 1) * 24);
      const sec = Math.floor(cur);
      tc.textContent = `00:${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}:${String(fr).padStart(2, "0")}`;
    }
    slider.setAttribute("aria-valuenow", String(v));
  }
  let scrubbing = false;
  const pctFromX = (x) => {
    const r = stage.getBoundingClientRect();
    return ((x - r.left) / Math.max(1, r.width)) * 100;
  };
  stage.addEventListener("pointerdown", (e) => {
    scrubbing = true;
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* unsupported */ }
    apply(pctFromX(e.clientX));
  });
  stage.addEventListener("pointermove", (e) => { if (scrubbing) apply(pctFromX(e.clientX)); });
  const endScrub = () => { scrubbing = false; };
  stage.addEventListener("pointerup", endScrub);
  stage.addEventListener("pointercancel", endScrub);
  slider.addEventListener("input", (e) => apply(Number(e.target.value)));
  slider.addEventListener("keydown", (e) => {
    const step = e.key === "ArrowRight" ? 2 : e.key === "ArrowLeft" ? -2 : e.key === "Home" ? -100 : e.key === "End" ? 100 : 0;
    if (step) { e.preventDefault(); apply(Number(slider.value) + step); playTone("tick"); }
  });
  apply(50);
}

/* ==========================================================================
   9. Discipline capability switcher
   ========================================================================== */
const DISC_DATA = {
  brand: { name: "Brand & Graphic Systems", turnaround: "3–5 days", formats: "SVG, AI, PNG, CMYK PDF", deliverables: "Logo kit, brand guide, social kit", items: [
    { icon: "pen", title: "Logo Suite", spec: "Vector SVG / AI + PNG exports", badge: "3–5 days" },
    { icon: "book", title: "Brand Book", spec: "Logo, type, colour rules PDF", badge: "Guide PDF" },
    { icon: "grid", title: "Social Kit", spec: "12 post + story templates", badge: "Editable files" },
    { icon: "box", title: "Packaging", spec: "Print-ready CMYK artwork", badge: "Print PDF" },
    { icon: "type", title: "Type System", spec: "Headline + body pairing", badge: "Licensed fonts" },
    { icon: "check", title: "Favicon Set", spec: "App icon + web favicons", badge: "All sizes" }
  ] },
  commercial: { name: "Commercial & YouTube Editing", turnaround: "3–7 days", formats: "MP4 4K/1080p, 16:9 & 9:16", deliverables: "Graded edit, sound mix, thumbnail", items: [
    { icon: "film", title: "60s Ad Film", spec: "16:9 master, broadcast-safe", badge: "3–7 days" },
    { icon: "video", title: "Social Cutdowns", spec: "9:16 + 1:1 versions", badge: "9:16 MP4" },
    { icon: "image", title: "Thumbnail Pack", spec: "3 CTR concepts per video", badge: "A/B ready" },
    { icon: "palette", title: "Colour Grade", spec: "LOG → REC709 show LUT", badge: "Mastered" },
    { icon: "music", title: "Sound Mix", spec: "Dialogue-first, −14 LUFS", badge: "Licensed audio" },
    { icon: "caption", title: "Captions", spec: "Burned + SRT sidecar", badge: "Hindi + EN" }
  ] },
  reels: { name: "Viral Reels & Shorts Engine", turnaround: "24–48h", formats: "MP4 9:16, captions burned", deliverables: "Hook-edited reels, cover set", items: [
    { icon: "blade", title: "Hook Edit", spec: "3-second pattern interrupt", badge: "24–48h" },
    { icon: "caption", title: "Bilingual Captions", spec: "Hindi + English burned-in", badge: "Safe-zone set" },
    { icon: "film", title: "Retention Cuts", spec: "Beat-mapped pacing", badge: "9:16 MP4 60fps" },
    { icon: "image", title: "Cover Frames", spec: "Grid-ready thumbnails", badge: "3 per reel" },
    { icon: "music", title: "Audio Sync", spec: "Trend audio + cleanup", badge: "Loudness checked" },
    { icon: "check", title: "Batch Delivery", spec: "Drive folder, named files", badge: "Weekly packs" }
  ] },
  ai: { name: "AI Video & Motion Graphics", turnaround: "4–7 days", formats: "MP4, image sequences", deliverables: "AI concepts, upscaled masters", items: [
    { icon: "film", title: "AI Ad Film", spec: "Script-to-screen short ads", badge: "4–7 days" },
    { icon: "image", title: "Product Shots", spec: "AI studio product imagery", badge: "Ad-ready" },
    { icon: "gauge", title: "4K Upscale", spec: "Sharpen + denoise masters", badge: "4K MP4" },
    { icon: "type", title: "Motion Titles", spec: "Kinetic type + stingers", badge: "Brand-safe" },
    { icon: "music", title: "AI Voiceover", spec: "Hindi / English VO reels", badge: "2 voices" },
    { icon: "video", title: "Avatar Clips", spec: "Disclosed AI spokesperson", badge: "With disclaimer" }
  ] }
};
const SPEC_ICONS = {
  pen: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  type: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  video: '<rect x="3" y="6" width="12" height="12" rx="3"/><path d="M15 10l6-3v10l-6-3"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 15l-5-5-9 8"/>',
  palette: '<circle cx="12" cy="12" r="8.5"/><circle cx="8.6" cy="10" r="1.1" fill="currentColor" stroke="none"/><circle cx="12.2" cy="7.8" r="1.1" fill="currentColor" stroke="none"/><circle cx="15.4" cy="10.4" r="1.1" fill="currentColor" stroke="none"/>',
  music: '<path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  caption: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h6M7 14h9M16.5 10H17"/>',
  blade: '<path d="M8 5v14l11-7z"/>',
  gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4.2-5.2"/><path d="M3 20h18"/>'
};
function renderSpecMatrix(key) {
  const wrap = $("#spec-matrix");
  if (!wrap) return;
  const data = DISC_DATA[key] || DISC_DATA.brand;
  const items = Array.isArray(data.items) ? data.items : [];
  wrap.innerHTML = items.map((it) => `<article class="spec-card" role="listitem"><svg class="spec-card__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SPEC_ICONS[it.icon] || SPEC_ICONS.check}</svg><h4>${esc(it.title)}</h4><p>${esc(it.spec)}</p><span class="spec-card__badge">${esc(it.badge)}</span></article>`).join("");
}
function initDisciplines() {
  $$(".discipline-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".discipline-item").forEach((b) => {
        b.classList.remove("discipline-item--active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("discipline-item--active");
      btn.setAttribute("aria-pressed", "true");
      const data = DISC_DATA[btn.dataset.disc] || DISC_DATA.brand;
      $("#spec-name").textContent = data.name;
      const tr = $(".spec__turnaround .spec__value");
      const fr = $(".spec__formats .spec__value");
      const dl = $(".spec__deliverables .spec__value");
      if (tr) tr.textContent = data.turnaround;
      if (fr) fr.textContent = data.formats;
      if (dl) dl.textContent = data.deliverables;
      renderSpecMatrix(btn.dataset.disc);
      playTone("tick");
    });
  });
}

/* ==========================================================================
   10. Live timezone clocks (Hisar, Dubai, London, New York)
   ========================================================================== */
const zoneMap = {
  "footer-ist": "Asia/Kolkata",
  "zone-ist": "Asia/Kolkata",
  "zone-gst": "Asia/Dubai",
  "zone-gmt": "Europe/London",
  "zone-est": "America/New_York"
};
function tickClocks() {
  const now = new Date();
  Object.entries(zoneMap).forEach(([id, tz]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = now.toLocaleTimeString("en-IN", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false });
  });
  const istEl = $("#drawer-ist");
  if (istEl) istEl.textContent = now.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }) + " IST";
  $$("[data-clock]").forEach((el) => {
    try { el.textContent = now.toLocaleTimeString("en-IN", { timeZone: el.dataset.clock, hour: "2-digit", minute: "2-digit", hour12: false }); } catch (e) { /* unknown tz */ }
  });
  $$("[data-clock-secs]").forEach((el) => {
    try { el.textContent = now.toLocaleTimeString("en-IN", { timeZone: el.dataset.clockSecs, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }); } catch (e) { /* unknown tz */ }
  });
}
const WORLD_CITIES = [
  ["Hisar · IST", "Asia/Kolkata"], ["Dubai · GST", "Asia/Dubai"], ["London", "Europe/London"],
  ["New York", "America/New_York"], ["Singapore", "Asia/Singapore"], ["Tokyo", "Asia/Tokyo"],
  ["Sydney", "Australia/Sydney"], ["Los Angeles", "America/Los_Angeles"]
];
function buildWorldTicker() {
  const row = $("#world-ticker-row");
  if (!row || row.dataset.built) return;
  row.dataset.built = "1";
  const group = () => {
    const g = document.createElement("span");
    g.className = "wt-group";
    WORLD_CITIES.forEach(([label, tz]) => {
      const item = document.createElement("span");
      item.className = "wt-item";
      const b = document.createElement("b");
      b.textContent = label;
      const t = document.createElement("span");
      t.dataset.clock = tz;
      t.textContent = "--:--";
      item.append(b, document.createTextNode(" "), t);
      const sep = document.createElement("span");
      sep.className = "wt-sep";
      sep.textContent = "\u00B7";
      g.append(item, sep);
    });
    return g;
  };
  row.append(group(), group());
}
const FOOTER_CITIES = [
  ["IST · HISAR", "Asia/Kolkata", true],
  ["GST · DUBAI", "Asia/Dubai", false],
  ["GMT · LONDON", "Europe/London", false],
  ["EST · NEW YORK", "America/New_York", false],
  ["PST · LOS ANGELES", "America/Los_Angeles", false],
  ["SGT · SINGAPORE", "Asia/Singapore", false]
];
function buildFooterTicker() {
  const row = $("#footer-ticker-row");
  if (row && !row.dataset.built) {
    row.dataset.built = "1";
    const group = () => {
      const g = document.createElement("span");
      g.className = "ft-group";
      FOOTER_CITIES.forEach(([label, tz, secs]) => {
        const item = document.createElement("span");
        item.className = "ft-item";
        const lab = document.createElement("b");
        lab.textContent = label;
        const t = document.createElement("span");
        if (secs) t.dataset.clockSecs = tz;
        else t.dataset.clock = tz;
        t.textContent = "--:--";
        item.append(lab, document.createTextNode(" "), t);
        const sep = document.createElement("span");
        sep.className = "wt-sep";
        sep.textContent = "·";
        g.append(item, sep);
      });
      return g;
    };
    row.append(group(), group());
  }
  $("#footer-top-btn")?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: prefersReduce ? "auto" : "smooth" });
  });
}
function initClocks() {
  buildWorldTicker();
  buildFooterTicker();
  tickClocks();
  setInterval(tickClocks, 1000);
}

/* ==========================================================================
   11. Project data model (case study modal)
   ========================================================================== */
const PROJECTS = [
  {
    id: "fastfeed", title: "Fast Feed", client: "Fast Feed", year: "2025",
    category: "Commercial film", aspectRatio: "16:9",
    poster: "/media/yt-qGCuP1K7X_M.webp?v=20261220f",
    frames: ["/media/yt-qGCuP1K7X_M.webp?v=20261220f", "/media/ad-18WTaCFPnW.webp?v=20261220f", "/media/yt-jAaJJNJX4sQ.webp?v=20261220f"],
    challenge: "A seed-stage D2C brand needed a launch film that sold, not just looked good&mdash;cutting through social scroll fatigue in under three seconds.",
    direction: "Hook-first editorial: result in frame one, kinetic captions for mute viewing, warm-teal grade, and a loopable end frame engineered for shares.",
    deliverables: ["60s commercial film", "3 social cutdowns (9:16)", "Thumbnail & cover system", "Broadcast master"],
    impact: ["3× engagement lift", "Top rank on Google Maps", "14 assets delivered"]
  },
  {
    id: "zuflo", title: "Zuflo Coin", client: "Zuflo Coin", year: "2025",
    category: "Fintech & motion", aspectRatio: "16:9",
    poster: "/media/yt-jAaJJNJX4sQ.webp?v=20261220f",
    frames: ["/media/yt-JDxLtQuL86E.webp?v=20261220f", "/media/yt-iIvRyS1lUUw.webp?v=20261220f", "/media/yt-ZC5iPOUeb3A.webp?v=20261220f"],
    challenge: "An ICO launch needed broadcast authority overnight&mdash;including a &ldquo;Featured on CNBC&rdquo; promo that had to pass compliance and convert.",
    direction: "Anamorphic motion graphics, fintech-trust palette, and a CNBC-style lower-third system that positioned the brand as established from day one.",
    deliverables: ["ICO launch film", "CNBC-style promo cut", "Broadcast-safe master", "Social cutdowns"],
    impact: ["CNBC feature placement", "Convertible promo assets", "Investor-facing credibility"]
  },
  {
    id: "fabricare", title: "Fabricare", client: "Fabricare", year: "2024",
    category: "Brand identity", aspectRatio: "1:1",
    poster: "/media/cw_logo.webp?v=20261220f",
    frames: ["/media/cw_logo.webp?v=20261220f", "/media/pf-brand-identity.webp?v=20261220f", "/media/fabricare.webp?v=20261220f"],
    challenge: "A laundry &amp; garment-care chain needed a single visual system that worked from storefront signage to Instagram thumbnails.",
    direction: "Aperture-based monogram (the studio DNA), warm hospitality palette, and a modular kit of parts&mdash;print-ready CMYK through to motion stinger.",
    deliverables: ["Logo & identity guide", "Packaging system", "Social kit", "Storefront signage"],
    impact: ["Unified multi-store presence", "Print-ready asset library", "12 months of social assets"]
  },
  {
    id: "healthcare", title: "Healthcare &amp; Doctors Engine", client: "Multispeciality clinic chain", year: "2025",
    category: "Retention editing", aspectRatio: "9:16",
    poster: "/media/social-reels.webp?v=20261220f",
    frames: ["/media/social-reels.webp?v=20261220f", "/media/cw_reels.webp?v=20261220f", "/media/pf-reels.webp?v=20261220f"],
    challenge: "Doctors needed high-retention Hindi/English Reels that educated without looking like a textbook&mdash;and passed medical compliance.",
    direction: "3-second hook engineering, bilingual burned-in captions, retention audio cuts, and disclaimer-safe lower-thirds built for a weekly batch system.",
    deliverables: ["12 reels (Hindi + English)", "Custom thumbnails", "Caption templates", "Compliance disclaimer kit"],
    impact: ["3× profile visits", "Booked-out clinic in 3 weeks", "Weekly batch system"]
  },
  {
    id: "realestate", title: "Real Estate & Architecture", client: "Singla Property", year: "2024",
    category: "AI & spatial", aspectRatio: "16:9",
    poster: "/media/cw_grading.webp?v=20261220f",
    frames: ["/media/ad-1AZc3qdNWa.webp?v=20261220f", "/media/phoenix-aeronova.webp?v=20261220f", "/media/ad-1Hp1HeR9xH.webp?v=20261220f"],
    challenge: "A pre-launch residential project needed to sell before construction finished&mdash;buyers had no physical space to walk.",
    direction: "AI-enhanced interiors, cinematic walkthrough pacing, and warm golden-hour grading that sold the lifestyle before the first brick was laid.",
    deliverables: ["3D walkthrough film", "AI-enhanced interior stills", "Meta ad cutdowns", "Landing-page hero"],
    impact: ["186 qualified leads", "Pre-launch sellout", "5-day delivery"]
  },
  {
    id: "studio", title: "Studio Concept Series", client: "Self-initiated", year: "2024",
    category: "Art direction", aspectRatio: "1:1",
    poster: "/media/cw_design.webp?v=20261220f",
    frames: ["/media/cw_design.webp?v=20261220f", "/media/pf-social-media.webp?v=20261220f", "/media/yt-qGCuP1K7X_M.webp?v=20261220f"],
    challenge: "Pure craft with no client brief&mdash;an experiment in typography, key visuals, and motion systems for the studio's own identity.",
    direction: "Editorial typography, anamorphic warm accents, and a kinetic grid system that became the visual DNA behind this website.",
    deliverables: ["Key visual series", "Typography system", "Motion stinger", "Website design system"],
    impact: ["Inbound from 3 continents", "Awwwards-style direction", "Studio rebrand foundation"]
  }
];

/* ==========================================================================
   12. Showreel modal
   ========================================================================== */
const srModal = $("#showreel-modal");
const srVideo = $("#sr-video");
const srFallback = $("#sr-fallback");
const srPlay = $("#sr-play");
const srMute = $("#sr-mute");
const srScrub = $("#sr-scrub");
const srTime = $("#sr-time");
const srFull = $("#sr-full");

/* Focus trap for modals: focus in on open, Tab cycles inside, focus returns on close */
let trapReturnFocus = null;
function trapFocus(container) {
  if (!container) return;
  trapReturnFocus = document.activeElement;
  if (!container.hasAttribute("tabindex")) container.setAttribute("tabindex", "-1");
  const sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const focusables = () => [...container.querySelectorAll(sel)].filter((el) => el.offsetParent !== null || el === document.activeElement);
  container.__trapHandler = (e) => {
    if (e.key !== "Tab") return;
    const f = focusables();
    if (!f.length) { e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  container.addEventListener("keydown", container.__trapHandler);
  setTimeout(() => {
    const f = focusables();
    try { (f[0] || container).focus({ preventScroll: true }); } catch (e) { /* noop */ }
  }, 30);
}
function releaseTrap(container) {
  if (!container) return;
  if (container.__trapHandler) container.removeEventListener("keydown", container.__trapHandler);
  container.__trapHandler = null;
  if (trapReturnFocus && document.contains(trapReturnFocus)) { try { trapReturnFocus.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
  trapReturnFocus = null;
}

function openShowreel() {
  playTone("shutter");
  srModal.hidden = false;
  srModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  trapFocus(srModal);
  if (srFallback) srFallback.style.display = "none";
  if (srVideo) srVideo.style.display = "";
  srVideo.play().catch(() => {});
  if (srPlay) srPlay.querySelector(".ctl-icon").textContent = "■";
}
function closeShowreel() {
  srModal.hidden = true;
  srModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  releaseTrap(srModal);
  if (srVideo) srVideo.pause();
}
$("#btn-showreel")?.addEventListener("click", openShowreel);
/* Hero frame embeds YouTube directly now — no click-to-modal binding on the card. */
$("#modal-sr-close")?.addEventListener("click", closeShowreel);
$("#modal-sr-close")?.addEventListener("touchstart", (e) => { e.preventDefault(); closeShowreel(); }, { passive: false });
srModal?.addEventListener("click", (e) => { if (e.target === srModal) closeShowreel(); });
srModal?.addEventListener("touchstart", (e) => { if (e.target === srModal) { e.preventDefault(); closeShowreel(); } }, { passive: false });
srPlay?.addEventListener("click", () => { if (srVideo) { if (srVideo.paused) srVideo.play(); else srVideo.pause(); } });
srVideo?.addEventListener("play", () => { if (srPlay) srPlay.querySelector(".ctl-icon").textContent = "■"; });
srVideo?.addEventListener("pause", () => { if (srPlay) srPlay.querySelector(".ctl-icon").textContent = "▶"; });
srVideo?.addEventListener("error", () => {
  srVideo.style.display = "none";
  if (srFallback) srFallback.style.display = "flex";
});
srVideo?.addEventListener("timeupdate", () => {
  if (srScrub) {
    const p = srVideo.duration ? (srVideo.currentTime / srVideo.duration) * 100 : 0;
    srScrub.value = p;
  }
  const t = srVideo.currentTime;
  srTime.textContent = `${Math.floor(t / 60).toString().padStart(2, "0")}:${Math.floor(t % 60).toString().padStart(2, "0")}`;
});
srScrub?.addEventListener("input", (e) => { if (srVideo && srVideo.duration) srVideo.currentTime = (Number(e.target.value) / 100) * srVideo.duration; });
srMute?.addEventListener("click", () => { if (srVideo) { srVideo.muted = !srVideo.muted; if (srMute) srMute.querySelector(".ctl-icon").textContent = srVideo.muted ? "🔇" : "🔊"; } });
srFull?.addEventListener("click", () => { if (srVideo && srVideo.requestFullscreen) srVideo.requestFullscreen(); });
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && srModal && !srModal.hidden) closeShowreel(); });

/* ==========================================================================
   13. Case study modal
   ========================================================================== */
const caseModal = $("#case-modal");
const caseFrame = $("#case-frame");
const caseCounter = $("#case-counter");
const caseChip = $("#case-chip");
const caseTitle = $("#case-title");
const caseClient = $("#case-client");
const caseChallenge = $("#case-challenge");
const caseDirection = $("#case-direction");
const casePills = $("#case-pills");
const caseImpact = $("#case-impact");
const caseCta = $("#case-cta");
let caseIndex = 0;
let caseProject = null;

function openCase(id) {
  const proj = PROJECTS.find((p) => p.id === id);
  if (!proj) return;
  playTone("shutter");
  caseProject = proj;
  caseIndex = 0;
  renderCase();
  caseModal.hidden = false;
  caseModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  trapFocus(caseModal);
}
function closeCase() {
  if (!caseModal) return;
  caseModal.hidden = true;
  caseModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  releaseTrap(caseModal);
}
function renderCase() {
  const p = caseProject;
  caseFrame.src = p.frames[caseIndex] || p.poster;
  caseFrame.alt = `${p.title} — ${p.category} frame ${caseIndex + 1}`;
  caseCounter.textContent = `${String(caseIndex + 1).padStart(2, "0")} / ${String(p.frames.length).padStart(2, "0")}`;
  caseChip.textContent = p.category;
  caseTitle.textContent = p.title;
  caseClient.innerHTML = `${esc(p.client)} &middot; ${p.year}`;
  caseChallenge.innerHTML = p.challenge;
  caseDirection.innerHTML = p.direction;
  casePills.innerHTML = p.deliverables.map((d) => `<span>${esc(d)}</span>`).join("");
  caseImpact.innerHTML = p.impact.map((m) => `<span>${esc(m)}</span>`).join("");
  const waText = `Hi Natwar, I loved the ${p.title} case study (${p.category}) and want to commission a similar project for my brand.`;
  caseCta.dataset.waUrl = `https://wa.me/919241111191?text=${encodeURIComponent(waText)}`;
}
caseCta?.addEventListener("click", () => {
  if (caseCta.dataset.waUrl) window.open(caseCta.dataset.waUrl, "_blank", "noopener");
  playTone("success");
});
$("#modal-case-close")?.addEventListener("click", () => closeCase());
$("#modal-case-close")?.addEventListener("touchstart", (e) => { e.preventDefault(); closeCase(); }, { passive: false });
caseModal?.addEventListener("click", (e) => { if (e.target === caseModal) closeCase(); });
caseModal?.addEventListener("touchstart", (e) => { if (e.target === caseModal) { e.preventDefault(); closeCase(); } }, { passive: false });
$("#case-prev")?.addEventListener("click", () => {
  if (!caseProject) return;
  caseIndex = (caseIndex - 1 + caseProject.frames.length) % caseProject.frames.length;
  renderCase();
});
$("#case-next")?.addEventListener("click", () => {
  if (!caseProject) return;
  caseIndex = (caseIndex + 1) % caseProject.frames.length;
  renderCase();
});
$$(".work-card[data-cursor]").forEach((card) => {
  card.setAttribute("role", "button");
  card.tabIndex = 0;
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); card.click(); }
  });
  card.addEventListener("click", () => openCase(card.dataset.id || "fastfeed"));
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && caseModal && !caseModal.hidden) closeCase();
  if (!caseModal.hidden) {
    if (e.key === "ArrowLeft") { if (caseProject) { caseIndex = (caseIndex - 1 + caseProject.frames.length) % caseProject.frames.length; renderCase(); } }
    if (e.key === "ArrowRight") { if (caseProject) { caseIndex = (caseIndex + 1) % caseProject.frames.length; renderCase(); } }
  }
});

/* ==========================================================================
   14. Image fallback handler — no broken image can ever render
   ========================================================================== */
function brandFallback(label = "Creative World") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" role="img" aria-label="${label}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3B42DD"/><stop offset=".52" stop-color="#6C3CE9"/><stop offset="1" stop-color="#D41EE8"/>
    </linearGradient></defs>
    <rect width="960" height="600" fill="url(#g)"/><circle cx="150" cy="110" r="120" fill="rgba(255,255,255,.10)"/>
    <circle cx="850" cy="520" r="180" fill="rgba(255,255,255,.08)"/>
    <g fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" transform="translate(360 190) skewX(-9)">
      <path d="M12 38 V10 L30 38 V10"/><path d="M30 10 H39 C47 10 49 16.5 43 20.5 C40 22.4 35 22.5 31.5 22.5 M39 22.5 L47.5 38"/>
    </g>
    <text x="480" y="400" text-anchor="middle" fill="#fff" font-family="Arial, sans-serif" font-size="34" font-weight="700">${label}</text>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
function applyImageFallback(img) {
  if (!img || img.tagName !== "IMG") return;
  if (img.dataset.fallbackSrc && img.dataset.fallbackStage !== "1") {
    img.dataset.fallbackStage = "1";
    img.src = img.dataset.fallbackSrc;
    return;
  }
  if (img.dataset.fallbackApplied === "1") return;
  img.dataset.fallbackApplied = "1";
  const label = img.dataset.fallbackLabel || img.alt || "Creative World";
  img.src = brandFallback(label.slice(0, 64));
  img.removeAttribute("srcset");
}
document.addEventListener("error", (event) => {
  const img = event.target;
  if (!img || img.tagName !== "IMG") return;
  applyImageFallback(img);
}, true);
document.addEventListener("DOMContentLoaded", () => {
  $$("img").forEach((img) => { if (img.complete && img.naturalWidth === 0) applyImageFallback(img); });
}, { once: true });
window.addEventListener("load", () => { $$("img").forEach((img) => { if (img.complete && img.naturalWidth === 0) applyImageFallback(img); }); }, { once: true });
setTimeout(() => { $$("img").forEach((img) => { if (img.complete && img.naturalWidth === 0) applyImageFallback(img); }); }, 2500);

/* ==========================================================================
   15. Inline scope builder — Four Crafts configurator (no overlay)
   ========================================================================== */
const BRIEF_CRAFTS = [
  { key: "identity", name: "Logo & Brand Kit", tau: "3–5 Days" },
  { key: "reels", name: "Instagram Reels Pack", tau: "24–48 Hours" },
  { key: "video", name: "YouTube Edit", tau: "2–4 Days" },
  { key: "health", name: "Doctor/Clinic Content", tau: "48–72 Hours" },
  { key: "ai", name: "3D / AI Commercial", tau: "2–4 Days" },
  { key: "web", name: "Website Design", tau: "5–10 Days" },
];
let briefSelected = new Set();
let briefTurnaround = "standard";

function briefSelectedDetails() {
  return Array.from(briefSelected).map((k) => BRIEF_CRAFTS.find((c) => c.key === k) || null).filter(Boolean);
}

function buildBriefText() {
  const chosen = briefSelectedDetails();
  const turn = briefTurnaround === "express" ? "Express 48h" : "Standard";
  const lines = ["Hi Natwar — I built my brief on your site:"];
  lines.push("", "Deliverables:");
  if (chosen.length) {
    chosen.forEach((c) => lines.push(`• ${c.name} (${c.tau})`));
  } else {
    lines.push("• (will discuss — I'll confirm on WhatsApp)");
  }
  lines.push("", `Turnaround: ${turn}`);
  lines.push("", "Please confirm a fixed quote before we start.");
  return lines.join("\n");
}

function renderBrief() {
  const chosen = briefSelectedDetails();
  const turn = briefTurnaround === "express" ? "Express 48h" : "Standard";
  const el = $("#brief-summary");
  if (el) {
    if (!chosen.length) {
      el.innerHTML = "<strong>Choose deliverables above.</strong> Your summary and WhatsApp brief appear here.";
    } else {
      const list = chosen.map((c) => `• <b>${esc(c.name)}</b> — ${c.tau}`).join("<br>");
      el.innerHTML = `<strong>Your brief · ${turn}</strong><br>${list}<br><span>Tap “Send Brief on WhatsApp” to get a fixed quote.</span>`;
    }
  }
  const send = $("#brief-send");
  if (send) send.dataset.briefText = buildBriefText();
}

function initBriefBuilder() {
  $$(".brief-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.craft;
      if (briefSelected.has(key)) briefSelected.delete(key);
      else briefSelected.add(key);
      $$(".brief-toggle").forEach((b) => {
        const active = briefSelected.has(b.dataset.craft);
        b.classList.toggle("brief-toggle--active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      renderBrief();
    });
  });
  $$(".brief-turn-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".brief-turn-btn").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("brief-turn-btn--active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      briefTurnaround = btn.dataset.turn || "standard";
      renderBrief();
    });
  });
  $("#brief-send")?.addEventListener("click", () => {
    const text = $("#brief-send").dataset.briefText || buildBriefText();
    window.open(`https://wa.me/919241111191?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    playTone("success");
  });
  renderBrief();
/* ==========================================================================
   Voice slider — testimonials carousel
   ========================================================================== */
}

/* ==========================================================================
   16. Back to top
   ========================================================================== */
$("#btn-backtop")?.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: prefersReduce ? "auto" : "smooth" });
});

/* ==========================================================================
   17. Anchor navigation (native smooth scroll, offset via scroll-margin-top)
   ========================================================================== */
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const id = a.getAttribute("href").slice(1);
    if (!id) return;
    const el = document.getElementById(id);
    if (!el) return;
    if (el.classList.contains("quote-drawer") || el.classList.contains("modal") || el.classList.contains(".modal")) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: prefersReduce ? "auto" : "smooth", block: "start" });
  });
});

/* ==========================================================================
   18. Mobile navigation drawer
   ========================================================================== */
function initMobileNav() {
  const btn = $("#nav-menu-btn");
  const drawer = $("#mobile-drawer");
  const closeBtn = $("#drawer-close");
  if (!btn || !drawer) return;
  const openNav = () => {
    drawer.hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    btn.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  };
  const closeNav = () => {
    drawer.hidden = true;
    drawer.setAttribute("aria-hidden", "true");
    btn.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  };
  btn.addEventListener("click", () => { drawer.hidden ? openNav() : closeNav(); });
  closeBtn?.addEventListener("click", closeNav);
  closeBtn?.addEventListener("touchstart", (e) => { e.preventDefault(); closeNav(); }, { passive: false });
  drawer.addEventListener("click", (e) => { if (e.target === drawer) closeNav(); });
  $$("#mobile-drawer a").forEach((a) => a.addEventListener("click", () => setTimeout(closeNav, 30)));
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !drawer.hidden) closeNav(); });
}

/* ==========================================================================
   19. Featured portfolio film — static keyframe only
   (YouTube background loop removed: it rendered misplaced over the poster
   and slowed the page. The section keeps its poster keyframe; the
   "Watch on YouTube" button still links out.)
   ========================================================================== */
function initFeaturedFilm() {
  const media = $("#film-media");
  const playBtn = $("#film-play");
  if (!media || !playBtn) return;
  playBtn.addEventListener("click", () => {
    if (media.querySelector(".film__iframe")) return;
    const frame = document.createElement("iframe");
    frame.className = "film__iframe";
    frame.src = "https://www.youtube-nocookie.com/embed/lGnm84B0OEY?autoplay=1&rel=0&modestbranding=1&playsinline=1";
    frame.title = "Featured portfolio film — 3D identity in motion";
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    media.prepend(frame);
    const poster = media.querySelector(".film__poster");
    if (poster) poster.style.display = "none";
    playBtn.textContent = "Now playing";
    playBtn.disabled = true;
  });
}

/* ==========================================================================
   20. Walkthrough scroller — word-by-word breath lines
   ========================================================================== */
function initBreathLines() {
  const lines = $$(".breath-line");
  if (!lines.length || prefersReduce || !("IntersectionObserver" in window)) return;
  lines.forEach((line) => {
    const text = line.textContent.trim();
    if (!text) return;
    line.textContent = "";
    const words = text.split(/\s+/).filter(Boolean);
    let globalChar = 0;
    words.forEach((word) => {
      const wd = document.createElement("span");
      wd.className = "wd";
      [...word].forEach((ch) => {
        const s = document.createElement("span");
        s.className = "ch";
        s.textContent = ch;
        s.style.setProperty("--wi", String(globalChar));
        globalChar++;
        wd.appendChild(s);
      });
      line.appendChild(wd);
      line.appendChild(document.createTextNode(" "));
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((ent) => {
        if (ent.isIntersecting) { ent.target.classList.add("in"); io.unobserve(ent.target); }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    io.observe(line);
    /* Fallback: never leave a headline half-faded if the observer/animation stalls. */
    setTimeout(() => line.classList.add("in"), 1600);
  });
}

/* ==========================================================================
   21. Live clock for drawer
   ========================================================================== */
/* ==========================================================================
   22. Safe counter animation — never stuck, falls back immediately to target
   ========================================================================== */
function initCounters() {
  document.querySelectorAll("[data-count]").forEach((el) => {
    const target = parseInt(el.dataset.count, 10);
    const suffix = el.dataset.suffix || "+";
    if (Number.isNaN(target)) return;
    /* Static HTML already holds the final value; do not touch it until scroll. */
    if (prefersReduce) return;
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const start = Math.max(1, Math.floor(target * 0.6));
        const duration = 900;
        const startTime = performance.now();
        function tick(now) {
          const progress = Math.min((now - startTime) / duration, 1);
          const current = Math.min(target, start + Math.floor(progress * (target - start)));
          el.textContent = `${current}${suffix}`;
          if (progress < 1) { rafId = requestAnimationFrame(tick); }
          else { el.textContent = `${target}${suffix}`; }
        }
        rafId = requestAnimationFrame(tick);
        obs.unobserve(el);
      });
    }, { threshold: 0.2 });
    observer.observe(el);
  });
}

/* ==========================================================================
   AI CREATIVE DIRECTOR — generative direction engine
   ========================================================================== */
const DIRECTOR_CATALOG = [
  {
    concept: "The Last Signal",
    hook: "A launch film that treats trust like a protagonist — sonic narrative leads, motion follows.",
    beats: [
      "Anchor the category tension in the first frame",
      "Build the world through sound design before the mark moves",
      "Resolve on the emotional truth, not the product",
    ],
  },
  {
    concept: "Paper Suns",
    hook: "Identity that launches at golden hour — print and motion speaking one quiet language.",
    beats: [
      "Compose the world in warm negative space",
      "Let texture carry the story before typography",
      "Land the mark as light, not logo",
    ],
  },
  {
    concept: "Glass Meridian",
    hook: "An AI-era identity that bends like light through glass — parametric marks, responsive by design.",
    beats: [
      "Parametrize the mark from behaviour, not preference",
      "Animate the parameter space, not the final frame",
      "Ship the system, not the static asset",
    ],
  },
  {
    concept: "The Quiet Engine",
    hook: "Retention editing that runs on insight — beats engineered from real behaviour.",
    beats: [
      "Map the scroll to emotional beats, not guesses",
      "Cut on rhythm the audience already feels",
      "Iterate from retention data, not opinion",
    ],
  },
];
const DIRECTOR_PALETTES = {
  Cinematic: ["#3B42DD", "#9E5BFF", "#0E0D0B"],
  Bold: ["#3B42DD", "#E93FD8", "#FAFAFB"],
  Minimal: ["#111216", "#F6F3EA", "#3B42DD"],
  Playful: ["#9E5BFF", "#C026D3", "#111216"],
};
function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; } return Math.abs(h); }
const DIRECTOR_IND = {
  Healthcare: { aud: "Patients & families searching on mobile", pillars: ["Doctor face-to-camera explainers (30–45s)", "Patient story & treatment journey reels", "Clinic tour, team & offer announcements"], tone: "Trust-first, warm, compliance-safe. Bilingual captions (Hindi + English), disclaimer end-frame on every medical claim." },
  Fintech: { aud: "Investors, traders and first-time crypto-curious viewers", pillars: ["60-second myth-bust explainers", "Founder-led product demos", "Trust signals: licences, press & proof"], tone: "Precise and credible. Navy/trust palette, data overlays, zero hype language." },
  D2C: { aud: "Instagram-first buyers aged 18–35", pillars: ["UGC-style product demos in hand", "Before/after transformation reels", "Offer & festive campaign creatives"], tone: "Warm, tactile, creator-native. Real hands, real homes, real light." },
  "Real Estate": { aud: "Home buyers & investors scrolling on phones", pillars: ["Cinematic walkthrough films", "Golden-hour lifestyle stills", "Launch-offer announcement reels"], tone: "Aspirational but honest. Golden-hour grade, measured voiceover, site-visit CTA." },
  SaaS: { aud: "Founders & ops heads evaluating tools", pillars: ["30-second problem/solution demos", "Founder teardown carousels", "Customer proof & metric stories"], tone: "Crisp and confident. Product UI as hero, captions carry the argument on mute." },
  Education: { aud: "Students & parents comparing institutes", pillars: ["Teacher-led concept shorts", "Result & topper proof reels", "Admission-process explainers"], tone: "Encouraging and clear. Big type for sound-off classrooms, Hinglish hooks." }
};
const DIRECTOR_TIMELINE = { Reel: "24–48h first cut", Film: "5–7 day delivery", Identity: "3–5 day identity kit" };
function buildDirector() {
  const brand = ($("#ai-director-brand")?.value || "").trim();
  const industry = $("#ai-director-industry")?.value || "Fintech";
  const goal = $("#ai-director-goal")?.value || "Launch";
  const vibe = $("#ai-director-vibe")?.value || "Cinematic";
  const format = $("#ai-director-format")?.value || "Reel";
  const key = `${brand}|${industry}|${goal}|${vibe}|${format}`;
  const cat = DIRECTOR_CATALOG[hashStr(key) % DIRECTOR_CATALOG.length];
  const palette = DIRECTOR_PALETTES[vibe] || DIRECTOR_PALETTES.Cinematic;
  const ind = DIRECTOR_IND[industry] || DIRECTOR_IND.Fintech;
  return { brand, industry, goal, vibe, format, cat, palette, ind, timeline: DIRECTOR_TIMELINE[format] || DIRECTOR_TIMELINE.Reel };
}
function renderDirector() {
  const d = buildDirector();
  const conceptEl = $("#director-concept");
  const hookEl = $("#director-hook");
  const beatsEl = $("#director-beats");
  const paletteEl = $("#director-palette");
  if (conceptEl) conceptEl.textContent = d.cat.concept;
  if (hookEl) hookEl.textContent = d.brand ? `${d.brand}: ` + d.cat.hook.charAt(0).toLowerCase() + d.cat.hook.slice(1) : d.cat.hook;
  if (beatsEl) beatsEl.innerHTML = d.cat.beats.map((b) => `<li>${b}</li>`).join("");
  if (paletteEl) paletteEl.querySelectorAll(".director-swatch").forEach((sw, i) => {
    if (d.palette[i]) { sw.setAttribute("data-hex", d.palette[i]); sw.title = d.palette[i]; }
  });
  const brandEl = $("#director-brand");
  if (brandEl) brandEl.textContent = d.brand ? `${d.brand} · ${d.industry}` : `Your brand · ${d.industry}`;
  const metaEl = $("#director-meta");
  if (metaEl) metaEl.textContent = `Audience: ${d.ind.aud} · Objective: ${d.goal} · ${d.format} · Timeline: ${d.timeline}`;
  const pilEl = $("#director-pillars");
  if (pilEl) pilEl.innerHTML = d.ind.pillars.map((p) => `<li>${p}</li>`).join("");
  const typeEl = $("#director-type");
  if (typeEl) typeEl.textContent = d.ind.tone;
}
function sendDirectorToWhatsApp(d) {
  const who = d.brand ? `${d.brand} (${d.industry})` : d.industry;
  const text = `Hi Natwar, I want an AI creative direction for ${who} — ${d.goal.toLowerCase()} objective, ${d.vibe.toLowerCase()} vibe, ${d.format.toLowerCase()} deliverable.\n\nConcept: ${d.cat.concept}\n${d.cat.hook}\nAudience: ${d.ind.aud}\nContent pillars:\n${d.ind.pillars.map((p, i) => `${i + 1}. ${p}`).join("\n")}\nType & tone: ${d.ind.tone}\nTimeline: ${d.timeline}\nBeats:\n${d.cat.beats.map((b, i) => `${i + 1}. ${b}`).join("\n")}\nPalette: ${d.palette.join(", ")}`;
  window.open(`https://wa.me/919241111191?text=${encodeURIComponent(text)}`, "_blank", "noopener");
}
function initAiDirector() {
  const gen = $("#ai-director-generate");
  const wa = $("#director-wa");
  if (gen) gen.addEventListener("click", () => renderDirector());
  if (wa) wa.addEventListener("click", (e) => { e.preventDefault(); sendDirectorToWhatsApp(buildDirector()); });
  $$(".lab__director-controls select").forEach((sel) => sel.addEventListener("change", renderDirector));
  const brandInput = $("#ai-director-brand");
  if (brandInput) brandInput.addEventListener("input", renderDirector);
  renderDirector();
}

/* ==========================================================================
   Grade Coach — interactive colour-grading Q&A on the grading-suite figure
   ========================================================================== */
const GRADE_QA = [
  { keys: ["clinic", "doctor", "hospital", "patient", "medical"], a: "For clinic and doctor reels the grade must protect trust: skin tones stay natural (never orange), whites stay clean, and the clinic looks brighter than phone videos around it. We correct from LOG first, apply a soft warm show-LUT, add bilingual captions inside safe zones, and finish with a disclaimer frame — patients read it as a premium hospital, not a phone video." },
  { keys: ["cafe", "café", "restaurant", "food", "menu", "kitchen"], a: "Food sells on colour temperature: warm ambers and fresh greens make dishes look hot and just-served. Cafe ads get lifted warmth, protected appetite reds, and contrast on the hero dish — day interiors stay airy, evening shots go tungsten-cozy. Shoot near closing time and the grade does half the selling." },
  { keys: ["real estate", "property", "builder", "apartment", "flat"], a: "Property needs space and light: we lift shadows without crushing blacks, keep skies believable, and grade golden-hour exteriors warm while interiors stay neutral — buyers feel the lifestyle before the site visit. A clean, slightly teal-shadow grade also makes phone-shot walkthroughs look shot on a cinema camera." },
  { keys: ["salon", "spa", "beauty", "makeup"], a: "Beauty work lives or dies on skin: we protect skin tones on a vectorscope (they must sit on the skin-tone line), desaturate reds in the background, and keep highlights soft so makeup looks true, not waxy. The result reads expensive in the first frame — which is where bookings are decided." },
  { keys: ["orange", "skin tone", "skin tones", "dull", "grey", "gray", "washed", "fade", "flat"], a: "Orange/grey skin is the #1 amateur-grading tell. It happens when one blanket filter pushes saturation and warmth together. The fix: correct white balance first, expose for skin, then grade with skin-tone protection — saturation goes up everywhere except faces. That single discipline is the difference between a reel people trust and one they scroll past." },
  { keys: ["premium", "luxury", "expensive", "brand look", "look better", "professional"], a: "Premium is restraint: one show-LUT across everything, lifted but not washed blacks, gentle contrast curve, and a single accent colour pulled from your logo. Consistency across 10 posts teaches the eye your brand before a word is read. Send me your logo colours and I will map the grade to them." },
  { keys: ["difference", "reel grade", "film grade", "vs"], a: "Same craft, different canvas. Reel grade: punchier contrast, brighter midtones, captions survive compression — built for phones in sunlight. Film grade: softer roll-off, deeper shadows, restraint for big screens and ad masters. Most brands need both: a reel LUT for daily posts and one film LUT for hero ads." },
  { keys: ["cost", "price", "charge", "budget", "quote"], a: "Grading is quoted per project with the edit — most reel packs include the grade, and standalone grading starts as a small add-on per video (bulk cheaper). Share your footage count and deadline on WhatsApp and Natwar will reply with a fixed quote within one business day. No hourly surprises." },
  { keys: ["long", "time", "turnaround", "fast", "duration", "deliver"], a: "A graded reel typically lands in 24–48 hours once the edit is locked; a film grade in 2–4 days including one revision round. The look/LUT is agreed on the first frame, so you approve the colour early — no last-day surprises." },
  { keys: ["learn", "course", "teach", "training", "myself"], a: "You can shoot this yourself: expose for skin, correct white balance before touching saturation, and use one consistent LUT at 50–70% intensity instead of stacking filters. The free Creator Lab on this site has a safe-zone guide and caption tools that pair well with graded footage." }
];
function gradeAnswer(q) {
  const s = String(q || "").toLowerCase();
  for (const item of GRADE_QA) {
    if (item.keys.some((k) => s.includes(k))) return item.a;
  }
  return "Great brief — grading is where raw footage becomes a brand asset. My rule: correct first (white balance, exposure, skin tones), stylise second (one show-LUT mapped to your logo colours). Tell me your category — clinic, café, real estate, salon, D2C — and I will suggest the exact look, or tap Continue below and Natwar will grade a test frame from your own clip.";
}
function initGradeCoach() {
  const wrap = $("#grade-coach");
  if (!wrap) return;
  const msgs = $("#grade-msgs");
  const form = $("#grade-form");
  const input = $("#grade-input");
  if (!msgs) return;
  const ask = (q) => {
    const text = String(q || "").trim();
    if (!text) return;
    const u = document.createElement("p");
    u.className = "gc-msg gc-msg--user";
    u.textContent = text;
    msgs.appendChild(u);
    const b = document.createElement("p");
    b.className = "gc-msg gc-msg--bot";
    b.textContent = "Grading your look…";
    msgs.appendChild(b);
    msgs.scrollTop = msgs.scrollHeight;
    setTimeout(() => {
      b.textContent = gradeAnswer(text);
      const wa = document.createElement("a");
      wa.className = "gc-msg__wa";
      wa.href = `https://wa.me/919241111191?text=${encodeURIComponent("Hi Natwar, I asked the Grade Coach on your site: " + text)}`;
      wa.target = "_blank";
      wa.rel = "noopener";
      wa.textContent = "Continue live with Natwar on WhatsApp ↗";
      b.appendChild(document.createTextNode(" "));
      b.appendChild(wa);
      msgs.scrollTop = msgs.scrollHeight;
    }, 450);
  };
  $$("[data-grade-q]", wrap).forEach((btn) => btn.addEventListener("click", () => ask(btn.dataset.gradeQ)));
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = input ? input.value : "";
    if (input) input.value = "";
    ask(v);
  });
}

/* ==========================================================================
   Process timeline — GSAP ScrollTrigger drives the SVG progress path
   step-by-step (GSAP lazy-loaded near the section so it costs nothing upfront)
   ========================================================================== */
function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
    const sc = document.createElement("script");
    sc.src = src;
    sc.onload = () => resolve();
    sc.onerror = () => reject(new Error("load failed " + src));
    document.head.appendChild(sc);
  });
}
function initProcessTimeline() {
  const sec = $("#process");
  const path = $("#process-progress");
  if (!sec || !path) return;
  const steps = $$(".process-step", sec);
  const nodes = $$(".process__node", sec);
  const finishFallback = () => {
    try { path.style.strokeDasharray = "none"; } catch (e) { /* noop */ }
    path.style.strokeDashoffset = "0";
    steps.forEach((st) => st.classList.add("is-done"));
    nodes.forEach((nd) => nd.classList.add("is-lit"));
  };
  if (prefersReduce || !("IntersectionObserver" in window)) { finishFallback(); return; }
  let started = false;
  const io = new IntersectionObserver(async (entries) => {
    if (started || !entries[0] || !entries[0].isIntersecting) return;
    started = true;
    io.disconnect();
    try {
      await loadScriptOnce("/js/vendor/gsap.min.js");
      await loadScriptOnce("/js/vendor/ScrollTrigger.min.js");
      if (!window.gsap || !window.ScrollTrigger) throw new Error("gsap missing");
      gsap.registerPlugin(ScrollTrigger);
      const len = path.getTotalLength();
      path.style.strokeDasharray = String(len);
      path.style.strokeDashoffset = String(len);
      gsap.to(path, {
        strokeDashoffset: 0,
        ease: "none",
        scrollTrigger: {
          trigger: sec,
          start: "top 78%",
          end: "bottom 55%",
          scrub: 0.6,
          onUpdate: (self) => {
            const prog = self.progress;
            steps.forEach((st, i) => st.classList.toggle("is-done", prog >= i / Math.max(1, steps.length) - 0.01));
            nodes.forEach((nd, i) => nd.classList.toggle("is-lit", i === 0 || prog >= i / Math.max(1, nodes.length - 1) - 0.01));
          }
        }
      });
    } catch (e) { finishFallback(); }
  }, { threshold: 0.12 });
  io.observe(sec);
}

/* FAQ — horizontal tab bar (replaces vertical accordions) */
/* FAQ — compact category tabs + fixed-height two-column grid */
function initFaqCats() {
  const wrap = $("#faq-cats");
  if (!wrap) return;
  const tabs = $$("[data-faq-cat]", wrap);
  const panels = $$("[data-faq-catpanel]", wrap);
  if (!tabs.length || !panels.length) return;
  const activate = (idx, focus) => {
    tabs.forEach((t, i) => {
      const on = i === idx;
      t.classList.toggle("faq-cat--active", on);
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach((pnl, i) => {
      pnl.hidden = i !== idx;
      pnl.classList.toggle("faq-cat-panel--active", i === idx);
    });
    if (focus && tabs[idx]) tabs[idx].focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => { activate(i); playTone("tick"); });
    tab.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") activate((i + 1) % tabs.length, true);
      if (e.key === "ArrowLeft") activate((i - 1 + tabs.length) % tabs.length, true);
    });
  });
}

/* Walkthrough — interactive step preview (click or auto-advance in view) */
const WALK_STEPS = [
  { img: "/media/ad-1AQfKMo8Jk.webp?v=20261220f", title: "01 · The brief", desc: "Raw footage, references and a deadline on WhatsApp — the frame starts here." },
  { img: "/media/cw_design.webp?v=20261220f", title: "02 · Identity", desc: "Logo, colour and type locked into a system that survives every format." },
  { img: "/media/ad-18WTaCFPnW.webp?v=20261220f", title: "03 · The film cut", desc: "Hook-first edit, mastered grade and captions people actually finish." },
  { img: "/media/cw_reels.webp?v=20261220f", title: "04 · Launch", desc: "Masters delivered named, sized and ready to publish worldwide." }
];
function initWalkDemo() {
  const wrap = $("#walk-demo");
  if (!wrap) return;
  const img = $("#walk-demo-img"), title = $("#walk-demo-title"), desc = $("#walk-demo-desc"), bar = $("#walk-demo-bar");
  const btns = $$("[data-walk-step]", wrap);
  if (!img || !btns.length) return;
  WALK_STEPS.forEach((st) => { const pre = new Image(); pre.src = st.img; });
  let current = 0;
  let timer = null;
  const activate = (i) => {
    current = ((i % WALK_STEPS.length) + WALK_STEPS.length) % WALK_STEPS.length;
    const st = WALK_STEPS[current];
    img.src = st.img;
    if (title) title.textContent = st.title;
    if (desc) desc.textContent = st.desc;
    if (bar) bar.style.width = `${((current + 1) / WALK_STEPS.length) * 100}%`;
    btns.forEach((b, bi) => {
      const on = bi === current;
      b.classList.toggle("walk-demo__step--active", on);
      b.setAttribute("aria-selected", String(on));
    });
    wrap.querySelector(".walk-demo__stage")?.classList.remove("is-fading");
    void wrap.offsetWidth;
    wrap.querySelector(".walk-demo__stage")?.classList.add("is-fading");
  };
  const startAuto = () => {
    if (prefersReduce || timer) return;
    timer = setInterval(() => activate(current + 1), 3600);
  };
  const stopAuto = () => { if (timer) { clearInterval(timer); timer = null; } };
  btns.forEach((b, i) => b.addEventListener("click", () => { stopAuto(); activate(i); playTone("tick"); startAuto(); }));
  wrap.addEventListener("pointerenter", stopAuto);
  wrap.addEventListener("pointerleave", startAuto);
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries[0] && entries[0].isIntersecting) startAuto();
      else stopAuto();
    }, { threshold: 0.35 });
    io.observe(wrap);
  }
  activate(0);
}

/* Testimonials — draggable note stack (drag top card away, or use buttons) */
function initTestimonialStack() {
  const wrap = $(".testimonials");
  if (!wrap) return;
  const cards = $$(".testimonial", wrap);
  if (cards.length < 2) return;
  wrap.classList.add("tstack");
  let order = cards.map((_, i) => i);
  const counter = $("#tstack-counter");
  const pad = (x) => String(x).padStart(2, "0");
  const render = () => {
    cards.forEach((card, i) => {
      const depth = order.indexOf(i);
      card.classList.toggle("is-top", depth === 0);
      card.classList.toggle("is-behind", depth > 0);
      card.style.zIndex = String(cards.length - depth);
      card.style.transform = depth === 0 ? "" : `translateY(${depth * 12}px) scale(${1 - depth * 0.04})`;
      card.style.opacity = depth === 0 ? "" : String(Math.max(0.82, 1 - depth * 0.09));
      if (depth > 0) card.setAttribute("aria-hidden", "true"); else card.removeAttribute("aria-hidden");
    });
    if (counter) counter.textContent = `// note ${pad(order[0] + 1)} of ${pad(cards.length)} — drag the top note away`;
  };
  const dismiss = () => { order.push(order.shift()); render(); };
  const back = () => { order.unshift(order.pop()); render(); };
  $("#tstack-next")?.addEventListener("click", () => { dismiss(); playTone("tick"); });
  $("#tstack-prev")?.addEventListener("click", () => { back(); playTone("tick"); });
  $("#tstack-reset")?.addEventListener("click", () => { order = cards.map((_, i) => i); render(); });
  let drag = null;
  const topCard = () => cards[order[0]];
  wrap.addEventListener("pointerdown", (e) => {
    const card = topCard();
    if (!card || e.target.closest("a,button")) return;
    drag = { x: e.clientX, y: e.clientY };
    card.style.transition = "none";
    try { wrap.setPointerCapture(e.pointerId); } catch (err) { /* unsupported */ }
  });
  wrap.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    const card = topCard();
    card.style.transform = `translate(${dx}px, ${dy * 0.4}px) rotate(${dx / 22}deg)`;
    card.style.opacity = String(Math.max(0.35, 1 - Math.abs(dx) / 320));
  });
  const endDrag = (e) => {
    if (!drag) return;
    const card = topCard();
    const dx = e.clientX - drag.x;
    drag = null;
    card.style.transition = "transform .45s cubic-bezier(.2,.8,.25,1), opacity .45s ease";
    if (Math.abs(dx) > 90) {
      card.style.transform = `translate(${dx * 3}px, ${Math.sign(dx) * 30}px) rotate(${dx / 14}deg)`;
      card.style.opacity = "0";
      setTimeout(() => { card.style.transition = ""; order.push(order.shift()); render(); playTone("tick"); }, 380);
    } else {
      card.style.transform = "";
      card.style.opacity = "";
      setTimeout(() => { card.style.transition = ""; }, 450);
    }
  };
  wrap.addEventListener("pointerup", endDrag);
  wrap.addEventListener("pointercancel", endDrag);
  render();
}

/* Award polish — cursor spotlight on cards + gentle work-image parallax */
function initSpotlight() {
  if (!finePointer) return;
  $$(".service-card, .work-card").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${(((e.clientX - r.left) / Math.max(1, r.width)) * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(((e.clientY - r.top) / Math.max(1, r.height)) * 100).toFixed(1)}%`);
    }, { passive: true });
  });
}
function initParallax() {
  if (prefersReduce) return;
  const imgs = $$(".work-card__media img");
  const ghosts = $$(".work, .craft, .studio, .lab");
  if (!imgs.length && !ghosts.length) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = window.innerHeight || 800;
    imgs.forEach((img) => {
      const fig = img.parentElement;
      if (!fig) return;
      const r = fig.getBoundingClientRect();
      if (r.bottom < -80 || r.top > vh + 80) return;
      const progress = (r.top + r.height / 2 - vh / 2) / vh;
      img.style.transform = `scale(1.12) translateY(${(-progress * 18).toFixed(1)}px)`;
    });
    ghosts.forEach((sec) => {
      const r = sec.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      const gp = (r.top + r.height / 2 - vh / 2) / vh;
      sec.style.setProperty("--ghost-x", `${(-gp * 42).toFixed(1)}px`);
    });
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  update();
}

/* Hero tagline text-scramble (award-site decode effect, reduced-motion safe) */
function initScramble() {
  const el = $(".hero__topline .tag");
  if (!el || prefersReduce) return;
  const finalText = el.textContent;
  const CHARS = "!<>-_\\/[]{}=+*^?#";
  const start = performance.now();
  const DUR = 950;
  const frame = (now) => {
    const p = Math.min(1, (now - start) / DUR);
    const resolved = Math.floor(p * finalText.length);
    let out = finalText.slice(0, resolved);
    for (let i = resolved; i < finalText.length; i++) {
      const ch = finalText[i];
      out += ch === " " || ch === "[" || ch === "]" ? ch : CHARS[Math.floor(Math.random() * CHARS.length)];
    }
    el.textContent = out;
    if (p < 1) requestAnimationFrame(frame);
    else el.textContent = finalText;
  };
  const raf = requestAnimationFrame(frame);
  setTimeout(() => { cancelAnimationFrame(raf); el.textContent = finalText; }, DUR + 350);
}

/* Hero background video — muted autoplaying YouTube loop behind the hero,
   loaded after first paint (idle), paused when the hero scrolls away.
   Poster + gradient canvas show until it loads; skipped entirely for
   reduced-motion or data-saver visitors. */
function initHeroBgVideo() {
  const frame = $("[data-hero-bg-src]");
  const hero = $("#hero");
  if (!frame || !hero) return;
  if (prefersReduce) return;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn && conn.saveData) return;
  const postCmd = (func) => {
    try {
      const win = frame.contentWindow;
      if (win) win.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
    } catch (e) { /* cross-origin guard */ }
  };
  let loaded = false;
  const load = () => {
    if (loaded) return;
    loaded = true;
    frame.src = frame.dataset.heroBgSrc;
    frame.addEventListener("load", () => frame.classList.add("is-live"));
  };
  if (document.readyState === "complete") {
    if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 1800 });
    else setTimeout(load, 900);
  } else {
    window.addEventListener("load", () => {
      if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 1800 });
      else setTimeout(load, 600);
    }, { once: true });
    setTimeout(load, 3200);
  }
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      const ent = entries[0];
      if (!ent) return;
      if (ent.isIntersecting) { load(); postCmd("playVideo"); }
      else postCmd("pauseVideo");
    }, { threshold: 0.04 });
    io.observe(hero);
  }
  document.addEventListener("visibilitychange", () => {
    if (!loaded) return;
    if (document.hidden) postCmd("pauseVideo");
    else postCmd("playVideo");
  });
}

/* Cursor glow — soft violet halo following the pointer (fine pointers only).
   Runs on demand: the loop parks itself once the halo has caught up, so an
   idle pointer costs nothing instead of holding a frame callback forever. */
function initCursorGlow() {
  if (!finePointer || prefersReduce) return;
  const glow = $("#cursor-glow");
  if (!glow) return;
  let tx = window.innerWidth / 2, ty = window.innerHeight / 2, x = tx, y = ty, shown = false, raf = 0;
  const settle = () => {
    x = tx; y = ty;
    glow.style.transform = `translate(${x}px, ${y}px)`;
    raf = 0;
  };
  const loop = () => {
    x += (tx - x) * 0.08;
    y += (ty - y) * 0.08;
    if (Math.abs(tx - x) < 0.3 && Math.abs(ty - y) < 0.3) { settle(); return; }
    glow.style.transform = `translate(${x}px, ${y}px)`;
    raf = requestAnimationFrame(loop);
  };
  window.addEventListener("pointermove", (e) => {
    tx = e.clientX; ty = e.clientY;
    if (!shown) { shown = true; x = tx; y = ty; glow.style.transform = `translate(${x}px, ${y}px)`; glow.classList.add("is-on"); }
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: true });
}

/* Footer emblem: reveal on scroll into view. */
function initFooterEmblem() {
  const emblem = $("#footer-emblem");
  if (!emblem) return;
  if (!("IntersectionObserver" in window) || prefersReduce) { emblem.classList.add("is-in"); return; }
  const io = new IntersectionObserver((entries) => {
    const ent = entries[0];
    if (ent && ent.isIntersecting) { emblem.classList.add("is-in"); io.disconnect(); }
  }, { threshold: 0.3 });
  io.observe(emblem);
}

/* Entry choice: two instant pills, auto-dismiss on scroll, reduced-motion safe. */
function initEntryIntro() {
  const intro = $("#entry-intro");
  if (!intro) return;
  const dismiss = () => intro.classList.add("is-gone");
  intro.querySelectorAll("[data-entry]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.entry === "sound") {
        const sound = $("#sound-toggle");
        if (sound && sound.getAttribute("aria-pressed") !== "true") sound.click();
      }
      dismiss();
      playTone("tick");
    });
  });
  let scrolled = false;
  window.addEventListener("scroll", () => {
    if (scrolled) return;
    if ((window.scrollY || 0) > 40) { scrolled = true; dismiss(); }
  }, { passive: true });
}

/* ==========================================================================
   23. DOM ready wiring
   ========================================================================== */

function initVoiceSlider() {
  const track = $(".voices-track");
  const slides = $$(".voice-slide");
  const dots = $$(".voice__dot");
  const prev = $(".voice__nav--prev");
  const next = $(".voice__nav--next");
  if (!track || !slides.length) return;
  let index = 0;
  const total = slides.length;
  let raf = 0;
  const set = (i) => {
    index = ((i % total) + total) % total;
    track.style.transform = `translateX(${-(index * 100)}%)`;
    slides.forEach((s, k) => { s.setAttribute("aria-hidden", String(k !== index)); });
    dots.forEach((d, k) => {
      d.classList.toggle("voice__dot--active", k === index);
      d.setAttribute("aria-current", k === index ? "true" : "false");
    });
  };
  const nextSlide = () => set(index + 1);
  const prevSlide = () => set(index - 1);
  next?.addEventListener("click", () => { cancelAnimationFrame(raf); nextSlide(); start(); });
  prev?.addEventListener("click", () => { cancelAnimationFrame(raf); prevSlide(); start(); });
  dots.forEach((d, k) => d.addEventListener("click", () => { cancelAnimationFrame(raf); set(k); start(); }));
  set(0);
  // autoplay, paused on hover
  const slider = $(".voices-slider");
  let auto = true;
  const start = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
  const tick = () => { if (auto) nextSlide(); raf = requestAnimationFrame(tick); };
  slider?.addEventListener("mouseenter", () => { auto = false; cancelAnimationFrame(raf); });
  slider?.addEventListener("mouseleave", () => { auto = true; raf = requestAnimationFrame(tick); });
  slider?.addEventListener("mouseleave", start);
  start();
}

/* ==========================================================================
   Scroll to top button
   ========================================================================== */
/* ==========================================================================
   Scroll progress bar
   ========================================================================== */
function initScrollProgress() {
  const bar = document.querySelector(".scroll-progress__bar");
  if (!bar) return;
  const update = () => {
    const y = window.scrollY || document.documentElement.scrollTop;
    const h = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    const pct = h ? (y / h) * 100 : 0;
    bar.style.width = pct + "%";
  };
  window.addEventListener("scroll", update, { passive: true });
  update();
}
function initScrollTop() {
  const btn = document.getElementById("scroll-top");
  if (!btn) return;
  let ticking = false;
  const update = () => {
    const y = window.scrollY || document.documentElement.scrollTop;
    btn.classList.toggle("visible", y > 400);
    ticking = false;
  };
  const onScroll = () => {
    if (!ticking) {
      window.requestAnimationFrame(update);
      ticking = true;
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  btn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  update();
}
function initAll() {
  startHeroCanvas();
  initCursor();
  initSound();
  initTheme();
  initRail();
  initReveals();
  initServiceStart();
  initWorkFilters();
  initWorkView();
  initScrubber();
  initDisciplines();
  initClocks();
  initCounters();
  initMobileNav();
  updateRail();
  triggerHeroReveals();
  tickClocks();
  initFeaturedFilm();
  initBreathLines();
  initAiDirector();
  initGradeCoach();
  initProcessTimeline();
  initFaqCats();
  initBriefBuilder();
  initVoiceSlider();
  initScrollTop();
  initScrollProgress();
  initFooterEmblem();
  initEntryIntro();
  initWalkDemo();
  initTestimonialStack();
  initSpotlight();
  initParallax();
  initHeroBgVideo();
  initCursorGlow();
  initScramble();
  renderSpecMatrix("brand");

  window.addEventListener("scroll", () => { onScroll(); }, { passive: true });
  window.addEventListener("resize", () => onScroll(), { passive: true });
  onScroll();

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const sr = $("#showreel-modal"), cm = $("#case-modal"), qa = $("#quote-configurator"), ov = $("#drawer-overlay");
      if (sr && !sr.hidden) closeShowreel();
      if (cm && !cm.hidden) closeCase();
      if (qa && !qa.hidden) closeDrawer();
      if (ov && !ov.hidden) ov.hidden = true;
    }
  });
  document.addEventListener("click", (e) => {
    const sr = $("#showreel-modal"), cm = $("#case-modal"), qa = $("#quote-configurator"), ov = $("#drawer-overlay");
    if (sr && !sr.hidden && e.target === sr) closeShowreel();
    if (cm && !cm.hidden && e.target === cm) closeCase();
    if (qa && !qa.hidden && e.target === ov) closeDrawer();
  });

  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAll);
} else {
  initAll();
}
