/* ==========================================================================
   Creative World — Experience layer
   Progressive enhancement on top of the core site:
   · Lenis momentum scroll (paused whenever an overlay is open)
   · GSAP + ScrollTrigger choreography (hero entrance, counters, parallax,
     scroll-scrubbed showreel)
   · Magnetic cursor + 3D tilt-glare physics (fine pointers only)
   · Fuse.js fuzzy search for tools, guides and the command palette
   · ⌘K / Ctrl+K command bar with deep links to all 101 tools & 500 guides
   · Daily viral hook / audio pacing / festival drop
   · Live project price & turnaround estimator
   · Canvas-confetti micro-celebrations on exports and brief submissions
   · Lucide icon hydration, reading progress, raw→final grade compare
   Every block is guarded: without a library or in a non-browser audit
   environment the site keeps working exactly as before.
   ========================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
const finePointer = Boolean(window.matchMedia?.("(hover: hover) and (pointer: fine)").matches);
const hasGSAP = Boolean(window.gsap && window.ScrollTrigger);
const hasLenis = typeof window.Lenis === "function";
const hasFuse = typeof window.Fuse === "function";
const hasConfetti = typeof window.confetti === "function";

/* ---------- Tiny toast (reuses the studio toast style) ---------- */
function toast(message) {
  const t = document.createElement("div");
  t.className = "ncw-toast"; t.setAttribute("role", "status"); t.textContent = message;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

/* ---------- Confetti micro-celebration ---------- */
function celebrate(origin = { x: 0.5, y: 0.7 }) {
  if (!hasConfetti || reducedMotion) return;
  try {
    window.confetti({
      particleCount: 46, spread: 64, startVelocity: 32, gravity: 0.9, scalar: 0.8,
      ticks: 140, origin,
      colors: ["#1E78FF", "#6C3CE9", "#D41EE8", "#7cc4ff", "#f0abfc", "#ffffff"],
      disableForReducedMotion: true
    });
  } catch (e) { /* decorative only */ }
}

/* ---------- Copy helper ---------- */
async function copyText(text, message = "Copied") {
  const value = String(text ?? "");
  try {
    await navigator.clipboard.writeText(value);
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = value; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e2) { /* ignore */ }
    ta.remove();
  }
  toast(message);
}

/* ==========================================================================
   1. Fuzzy search (Fuse.js) shared by the tools hub, blog hub & command bar
   ========================================================================== */
let toolFuse = null;
let articleFuse = null;
let toolMatchCache = { q: null, ids: new Set() };

function ensureToolFuse() {
  if (!hasFuse || toolFuse) return;
  const tools = window.CWTools?.tools || [];
  if (!tools.length) return;
  toolFuse = new window.Fuse(tools, {
    keys: [{ name: "name", weight: 0.55 }, { name: "desc", weight: 0.25 }, { name: "keywords", weight: 0.15 }, { name: "cat", weight: 0.05 }],
    threshold: 0.42, ignoreLocation: true, minMatchCharLength: 2
  });
}

function ensureArticleFuse() {
  if (!hasFuse || articleFuse) return;
  const articles = window.CWBlogs?.articles || [];
  if (!articles.length) return;
  articleFuse = new window.Fuse(articles, {
    keys: [{ name: "title", weight: 0.5 }, { name: "excerpt", weight: 0.2 }, { name: "tags", weight: 0.15 }, { name: "categoryLabel", weight: 0.07 }, { name: "audience", weight: 0.05 }, { name: "topic", weight: 0.03 }],
    threshold: 0.4, ignoreLocation: true, minMatchCharLength: 2
  });
}

window.CWFuzzy = {
  tools(tool, q) {
    if (!q) return true;
    ensureToolFuse();
    if (!toolFuse) return null;
    if (toolMatchCache.q !== q) toolMatchCache = { q, ids: new Set(toolFuse.search(q).map((r) => r.item.id)) };
    return toolMatchCache.ids.has(tool.id);
  },
  articles(list, q) {
    if (!q) return list;
    ensureArticleFuse();
    if (!articleFuse) return null;
    const ids = new Set(articleFuse.search(q).map((r) => r.item.id));
    return list.filter((a) => ids.has(a.id));
  },
  searchTools(q) { ensureToolFuse(); return toolFuse ? toolFuse.search(q).map((r) => r.item) : (window.CWTools?.tools || []).filter((t) => `${t.name} ${t.desc}`.toLowerCase().includes(String(q).toLowerCase())); },
  searchArticles(q) { ensureArticleFuse(); return articleFuse ? articleFuse.search(q).map((r) => r.item) : (window.CWBlogs?.articles || []).filter((a) => `${a.title} ${a.excerpt}`.toLowerCase().includes(String(q).toLowerCase())); }
};

/* ==========================================================================
   2. Lenis momentum scrolling (paused for overlays so inner scroll is crisp)
   ========================================================================== */
let lenis = null;
if (hasLenis && !reducedMotion) {
  try {
    lenis = new window.Lenis({ duration: 1.05, smoothWheel: true, wheelMultiplier: 0.92, touchMultiplier: 1.1, syncTouch: false });
    if (hasGSAP) {
      lenis.on("scroll", window.ScrollTrigger.update);
      window.gsap.ticker.add((time) => lenis.raf(time * 1000));
      window.gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }

    document.addEventListener("click", (e) => {
      const link = e.target.closest?.('a[href^="#"]');
      if (!link || link.classList.contains("skip-link")) return;
      const href = link.getAttribute("href");
      if (!href || href === "#") return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -84 });
    });

    const overlays = ["#tool-modal", "#blog-modal", "#case-modal", "#ai-panel", "#command-palette", "#mobile-drawer"];
    const syncScrollLock = () => {
      const open = overlays.some((sel) => { const el = document.querySelector(sel); return el && !el.hidden; });
      if (open) lenis.stop(); else lenis.start();
    };
    if (typeof MutationObserver !== "undefined") {
      const mo = new MutationObserver(syncScrollLock);
      overlays.forEach((sel) => { const el = document.querySelector(sel); if (el) mo.observe(el, { attributes: true, attributeFilter: ["hidden", "class"] }); });
    }
    document.addEventListener("click", () => setTimeout(syncScrollLock, 60));
    document.addEventListener("keydown", () => setTimeout(syncScrollLock, 60));
  } catch (e) { lenis = null; }
}

/* ==========================================================================
   3. GSAP choreography
   ========================================================================== */
if (hasGSAP && !reducedMotion) {
  const { gsap, ScrollTrigger } = window;
  try {
    gsap.registerPlugin(ScrollTrigger);

    /* Hero entrance: the reveal classes are pre-cleared so GSAP owns the motion */
    const hero = $(".hero");
    if (hero) {
      $$(".hero .reveal").forEach((el) => { el.classList.add("revealed", "gsap-managed"); });
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".hero-badge", { y: 18, opacity: 0, duration: 0.6 })
        .from(".hero-title", { y: 34, opacity: 0, clipPath: "inset(0 0 100% 0)", duration: 0.95 }, "-=0.35")
        .from(".hero-lead", { y: 20, opacity: 0, duration: 0.7 }, "-=0.6")
        .from(".hero-actions .btn", { y: 16, opacity: 0, stagger: 0.08, duration: 0.55 }, "-=0.45")
        .from(".hero-counters .counter", { y: 16, opacity: 0, stagger: 0.06, duration: 0.5 }, "-=0.4")
        .from(".bento-tile", { y: 28, opacity: 0, scale: 0.97, stagger: 0.09, duration: 0.75 }, "-=0.7");
    }

    /* Count-up numbers (exact final text is restored at the end) */
    $$(".counter-val").forEach((el) => {
      const raw = el.textContent.trim();
      const m = raw.match(/^(\d+)\+$/);
      if (!m) return;
      const target = Number(m[1]);
      const state = { v: 0 };
      gsap.to(state, {
        v: target, duration: 1.5, ease: "power2.out", snap: { v: 1 },
        scrollTrigger: { trigger: el, start: "top 90%", once: true },
        onUpdate: () => { el.textContent = `${Math.round(state.v)}+`; },
        onComplete: () => { el.textContent = raw; }
      });
    });

    /* Parallax depth on case-study media + section titles */
    gsap.utils.toArray(".case-card").forEach((card) => {
      gsap.from(card, { y: 34, opacity: 0, duration: 0.75, ease: "power3.out", scrollTrigger: { trigger: card, start: "top 92%", once: true } });
    });
    gsap.utils.toArray(".section-head").forEach((head) => {
      gsap.from(head, { y: 26, opacity: 0, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: head, start: "top 92%", once: true } });
    });

    /* Pinned, scroll-scrubbed showreel (desktop only; native drag stays usable) */
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px)", () => {
      const wrap = $(".showreel-wrap");
      const track = $("#showreel-track");
      if (!wrap || !track) return;
      const maxScroll = () => Math.max(0, track.scrollWidth - track.clientWidth);
      if (!maxScroll()) return;
      track.style.scrollSnapType = "none";
      const trigger = ScrollTrigger.create({
        trigger: wrap,
        start: "top 100px",
        end: () => `+=${Math.max(420, maxScroll())}`,
        pin: true,
        anticipatePin: 1,
        scrub: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => { track.scrollLeft = self.progress * maxScroll(); }
      });
      return () => { trigger.kill(); track.style.scrollSnapType = ""; };
    });

    /* Layout settles after images/fonts: refresh once everything is in */
    window.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });

    /* Subtle depth on the hero copy while scrolling away */
    gsap.to(".hero-copy", {
      yPercent: 6, ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
    });
  } catch (e) { /* motion is optional */ }
}

/* ==========================================================================
   4. Magnetic cursor + tilt-glare physics (desktop pointers only)
   ========================================================================== */
if (finePointer && !reducedMotion) {
  const ring = document.createElement("div");
  ring.className = "cw-cursor";
  ring.innerHTML = '<span class="cw-cursor__label"></span>';
  const dot = document.createElement("div");
  dot.className = "cw-cursor__dot";
  document.body.append(ring, dot);

  const label = ring.querySelector(".cw-cursor__label");
  let px = window.innerWidth / 2, py = window.innerHeight / 2;
  let rx = px, ry = py, magnet = null;

  window.addEventListener("pointermove", (e) => {
    px = e.clientX; py = e.clientY;
    dot.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%)`;
  }, { passive: true });

  const inferLabel = (el) => {
    if (!el) return "";
    if (el.hasAttribute("data-cursor")) return el.getAttribute("data-cursor");
    if (el.closest("#showreel-track") && !el.closest(".showreel-panel")) return "Drag";
    if (el.closest(".tool-card")) return "Open Tool";
    if (el.closest(".case-card")) return "Inspect Case";
    if (el.closest(".showreel-panel")) return "Play Reel";
    if (el.closest(".article-card")) return "Read Guide";
    if (el.closest("a, button")) return "";
    return "";
  };

  document.addEventListener("pointerover", (e) => {
    const target = e.target.closest?.("[data-cursor], .tool-card, .case-card, .showreel-panel, .article-card, #showreel-track");
    if (!target) { magnet = null; ring.classList.remove("is-active"); label.textContent = ""; return; }
    const text = inferLabel(target);
    magnet = target;
    ring.classList.add("is-active");
    label.textContent = text;
  });

  const loop = () => {
    if (magnet) {
      const r = magnet.getBoundingClientRect();
      rx += (r.left + r.width / 2 - rx) * 0.14;
      ry += (r.top + r.height / 2 - ry) * 0.14;
    } else {
      rx += (px - rx) * 0.18;
      ry += (py - ry) * 0.18;
    }
    ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  /* 3D tilt-glare on cards */
  const TILT_SEL = ".tool-card, .case-card, .service-card, .article-card, .ww-card, .turn-card";
  let activeCard = null;
  const resetCard = (card) => {
    if (!card) return;
    card.classList.remove("is-tilting");
    ["--rx", "--ry", "--gx", "--gy"].forEach((p) => card.style.removeProperty(p));
  };
  document.addEventListener("pointermove", (e) => {
    const card = e.target.closest?.(TILT_SEL);
    if (!card) { if (activeCard) resetCard(activeCard); activeCard = null; return; }
    if (activeCard && activeCard !== card) resetCard(activeCard);
    activeCard = card;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / Math.max(1, r.width);
    const y = (e.clientY - r.top) / Math.max(1, r.height);
    card.classList.add("is-tilting");
    card.style.setProperty("--rx", `${((y - 0.5) * -5).toFixed(2)}deg`);
    card.style.setProperty("--ry", `${((x - 0.5) * 5).toFixed(2)}deg`);
    card.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
    card.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
  }, { passive: true });
  document.addEventListener("pointerout", (e) => {
    if (!activeCard) return;
    if (!activeCard.contains(e.relatedTarget)) { resetCard(activeCard); activeCard = null; }
  });
}

/* ==========================================================================
   5. Command bar (⌘K / Ctrl+K)
   ========================================================================== */
let cmdBuilt = false;
let cmdFuse = null;
let cmdSource = [];
let cmdIndex = 0;
let cmdLastFocus = null;

function cmdItems() {
  const tools = (window.CWTools?.tools || []).map((t) => ({ type: "tool", id: t.id, label: t.name, meta: `${window.CWTools?.categories?.[t.cat] || t.cat} · free tool`, icon: "wrench" }));
  const articles = (window.CWBlogs?.articles || []).map((a) => ({ type: "article", id: a.id, label: a.title, meta: `${a.categoryLabel} · ${a.readMins} min read`, icon: "book-open" }));
  const services = (window.CWServices?.services || []).map((s) => ({ type: "service", id: s.title, label: s.title, meta: `Service · ${s.turnaround}`, icon: "sparkles" }));
  const cases = (window.CWCaseStudies?.items || []).map((c) => ({ type: "case", id: c.id, label: `${c.client} — ${c.title}`, meta: `Case study · ${c.cat}`, icon: "briefcase" }));
  const actions = [
    { type: "action", id: "quote", label: "WhatsApp quote", meta: "Chat with Natwar", icon: "message-circle" },
    { type: "action", id: "theme", label: "Toggle day / night", meta: "Appearance", icon: "moon" },
    { type: "action", id: "ai", label: "Ask the AI assistant", meta: "24/7 studio assistant", icon: "bot" },
    { type: "action", id: "daily", label: "Open today's hook drop", meta: "Daily creative prompt", icon: "flame" },
    { type: "action", id: "estimate", label: "Price & turnaround estimator", meta: "Instant estimate", icon: "calculator" },
    { type: "action", id: "tools-hub", label: "Browse 101 free tools", meta: "Tools hub", icon: "grid" },
    { type: "action", id: "blog-hub", label: "Browse 500 guides", meta: "Content hub", icon: "library" }
  ];
  return [...actions, ...tools, ...articles, ...services, ...cases];
}

function buildCommandBar() {
  if (cmdBuilt || $("#command-palette")) return;
  cmdBuilt = true;
  const wrap = document.createElement("div");
  wrap.className = "cmd";
  wrap.id = "command-palette";
  wrap.hidden = true;
  wrap.innerHTML = `
    <div class="cmd__backdrop" data-cmd-close></div>
    <div class="cmd__panel" role="dialog" aria-modal="true" aria-label="Command bar">
      <div class="cmd__search">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input id="cmd-input" type="text" placeholder="Search 101 tools, 500 guides, services…" autocomplete="off" aria-label="Search everything" role="combobox" aria-expanded="true" aria-controls="cmd-list" />
        <kbd>ESC</kbd>
      </div>
      <div class="cmd__list" id="cmd-list" role="listbox" aria-label="Command results"></div>
      <div class="cmd__foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>↵</kbd> open</span><span><kbd>⌘</kbd><kbd>K</kbd> anywhere</span></div>
    </div>`;
  document.body.appendChild(wrap);

  const input = $("#cmd-input");
  input?.addEventListener("input", () => { cmdIndex = 0; renderCmd(input.value); });
  input?.addEventListener("keydown", (e) => {
    const buttons = $$("#cmd-list .cmd-item");
    if (e.key === "ArrowDown") { e.preventDefault(); cmdIndex = Math.min(buttons.length - 1, cmdIndex + 1); syncCmdActive(buttons); }
    else if (e.key === "ArrowUp") { e.preventDefault(); cmdIndex = Math.max(0, cmdIndex - 1); syncCmdActive(buttons); }
    else if (e.key === "Enter") { e.preventDefault(); buttons[cmdIndex]?.click(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeCommandBar(); }
  });
  $("#cmd-list")?.addEventListener("click", (e) => {
    const item = e.target.closest("[data-cmd-type]");
    if (item) runCmdItem(item.dataset.cmdType, item.dataset.cmdId);
  });
  $$("[data-cmd-close]").forEach((el) => el.addEventListener("click", closeCommandBar));
}

function ensureCmdSource() {
  if (cmdSource.length) return;
  cmdSource = cmdItems();
  if (hasFuse) {
    cmdFuse = new window.Fuse(cmdSource, {
      keys: [{ name: "label", weight: 0.7 }, { name: "meta", weight: 0.2 }, { name: "id", weight: 0.1 }],
      threshold: 0.38, ignoreLocation: true, minMatchCharLength: 2
    });
  }
}

function syncCmdActive(buttons) {
  buttons.forEach((b, i) => b.classList.toggle("is-active", i === cmdIndex));
  buttons[cmdIndex]?.scrollIntoView({ block: "nearest" });
}

function renderCmd(query = "") {
  const list = $("#cmd-list");
  if (!list) return;
  ensureCmdSource();
  const q = String(query || "").trim();
  let results;
  if (q) {
    results = cmdFuse ? cmdFuse.search(q).slice(0, 26).map((r) => r.item) : cmdSource.filter((i) => `${i.label} ${i.meta}`.toLowerCase().includes(q.toLowerCase())).slice(0, 26);
  } else {
    results = [...cmdSource.filter((i) => i.type === "action"), ...(window.CWTools?.tools || []).slice(0, 6).map((t) => cmdSource.find((i) => i.type === "tool" && i.id === t.id)).filter(Boolean)];
  }
  if (!results.length) { list.innerHTML = `<p class="cmd__empty">No match for “${esc(q)}”. Try “reel”, “GST”, “logo” or “QR”.</p>`; return; }
  const groups = {};
  results.forEach((item) => { (groups[item.type] = groups[item.type] || []).push(item); });
  const order = [["action", "Quick actions"], ["tool", "Free tools"], ["article", "Guides"], ["service", "Services"], ["case", "Case studies"]];
  let html = "";
  let index = 0;
  order.forEach(([type, title]) => {
    const items = groups[type];
    if (!items?.length) return;
    html += `<div class="cmd__group"><span class="cmd__group-title">${title}</span>`;
    items.forEach((item) => {
      html += `<button type="button" class="cmd-item ${index === cmdIndex ? "is-active" : ""}" role="option" data-cmd-type="${esc(item.type)}" data-cmd-id="${esc(item.id)}" data-cmd-index="${index}">
        <span class="cmd-item__icon"><i data-lucide="${esc(item.icon)}" aria-hidden="true"></i></span>
        <span class="cmd-item__text"><strong>${esc(item.label)}</strong><small>${esc(item.meta)}</small></span>
        <span class="cmd-item__enter">↵</span>
      </button>`;
      index++;
    });
    html += "</div>";
  });
  list.innerHTML = html;
  refreshIcons();
}

function runCmdItem(type, id) {
  closeCommandBar();
  setTimeout(() => {
    if (type === "tool") window.CWTools?.openTool(id);
    else if (type === "article") window.CWBlogs?.openArticle(id);
    else if (type === "case") window.CWCaseStudies?.open(id);
    else if (type === "service") document.getElementById("services")?.scrollIntoView({ behavior: "smooth", block: "start" });
    else if (type === "action") runCmdAction(id);
  }, 40);
}

function runCmdAction(id) {
  if (id === "quote") window.open("https://wa.me/919241111191?text=" + encodeURIComponent("Hi Natwar, I want a quote for a creative project."), "_blank", "noopener");
  else if (id === "theme") document.getElementById("theme-toggle")?.click();
  else if (id === "ai") document.getElementById("dock-ai")?.click();
  else if (id === "daily") document.getElementById("daily-drop")?.scrollIntoView({ behavior: "smooth", block: "start" });
  else if (id === "estimate") document.getElementById("estimator")?.scrollIntoView({ behavior: "smooth", block: "start" });
  else if (id === "tools-hub") document.getElementById("tools")?.scrollIntoView({ behavior: "smooth", block: "start" });
  else if (id === "blog-hub") document.getElementById("blog")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function openCommandBar() {
  buildCommandBar();
  const wrap = $("#command-palette");
  if (!wrap) return;
  cmdLastFocus = document.activeElement;
  wrap.hidden = false;
  document.body.classList.add("cmd-open");
  cmdIndex = 0;
  const input = $("#cmd-input");
  if (input) input.value = "";
  renderCmd("");
  setTimeout(() => input?.focus({ preventScroll: true }), 30);
}

function closeCommandBar() {
  const wrap = $("#command-palette");
  if (wrap) wrap.hidden = true;
  document.body.classList.remove("cmd-open");
  if (cmdLastFocus && typeof cmdLastFocus.focus === "function") {
    setTimeout(() => cmdLastFocus.focus({ preventScroll: true }), 20);
    cmdLastFocus = null;
  }
}

buildCommandBar();
document.getElementById("command-trigger")?.addEventListener("click", openCommandBar);
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && String(e.key).toLowerCase() === "k") {
    e.preventDefault();
    $("#command-palette")?.hidden === false ? closeCommandBar() : openCommandBar();
  } else if (e.key === "Escape" && $("#command-palette")?.hidden === false) {
    e.stopPropagation();
    closeCommandBar();
  }
});

/* ==========================================================================
   6. Daily viral drop (hooks · audio pacing · festival creative)
   ========================================================================== */
const DAILY_HOOKS = [
  { hi: "आपकी रील 2 सेकंड में रुकती है? यही 3 cuts इसे बदल देंगे।", hing: "Reel ke pehle 2 second decide karte hain: save hoga ya scroll. Ye 3 cuts try karo.", en: "Your reel loses viewers in 2 seconds. These 3 cuts fix it.", audio: "0–2s hard hook → 3–6s proof → 7–12s payoff → 13–15s CTA loop", broll: "Face close-up → screen recording → result reveal" },
  { hi: "Logo छोटा दिखता है? समस्या रंग नहीं, contrast है।", hing: "Logo chhota lagta hai? Problem colour nahi, contrast hai. 60-second fix dekho.", en: "Your logo doesn't look small. It looks low-contrast. Here's the 60-second fix.", audio: "0–3s problem → 4–9s before/after → 10–14s one rule → 15s save prompt", broll: "Before logo → contrast checker → after logo on dark and light" },
  { hi: "₹0 में client proposal कैसे बनाएं? ये template copy करें।", hing: "Zero budget se client proposal: scope, timeline, price — bas copy karo.", en: "How to send a client-winning proposal for ₹0. Copy this structure.", audio: "0–2s promise → 3–8s screen walkthrough → 9–13s template → 14–16s CTA", broll: "Laptop screen → proposal sections → WhatsApp send animation" },
  { hi: "Clinic के लिए रील बनाते हैं? Disclaimer भूलना महंगा है।", hing: "Clinic reel banate ho? Disclaimer bhoolna mehnga padta hai. Ye line end frame mein rakho.", en: "Doctor reels without a disclaimer are a liability. Put this line on the end frame.", audio: "0–3s warning → 4–10s example → 11–15s template line", broll: "Doctor talking head → end frame → text overlay zoom" },
  { hi: "YouTube thumbnail का सिर्फ़ एक नियम: 3 शब्द, 1 चेहरा, 1 contrast।", hing: "Thumbnail ka ek hi rule: 3 words, 1 face, 1 high-contrast colour.", en: "The only thumbnail rule you need: 3 words, 1 face, 1 high-contrast colour.", audio: "0–2s claim → 3–7s bad example → 8–13s good example → 14–17s CTA", broll: "Bad thumbnail → grid of examples → text-safe-zone overlay" },
  { hi: "Café का menu बदलो, बिक्री बदल जाएगी।", hing: "Café menu ka order badlo, profit badh jayega. High-margin item top-right rakho.", en: "Move one menu item and your café's profit changes. Put the high-margin dish top-right.", audio: "0–3s hook → 4–9s menu before → 10–14s menu after → 15s CTA", broll: "Menu close-up → finger pointing → plated dish" },
  { hi: "Real estate वालों के लिए: 3D walkthrough से पहले ये shot लें।", hing: "Property reel: entry shot, kitchen reveal, balcony light. Bas ye 3 shot.", en: "Real-estate reels need 3 shots: entry, kitchen reveal, balcony light.", audio: "0–2s drone → 3–7s entry → 8–11s kitchen → 12–15s balcony sunset", broll: "Drone → door opening → kitchen pan → balcony golden hour" },
  { hi: "AI से ad बनाया? अब इसे human बनाओ।", hing: "AI ad banaya? Ab ek human touch daalo: real hand, real laugh, real street.", en: "Made an AI ad? Make it human: one real hand, one real laugh, one real street.", audio: "0–3s AI output → 4–8s human detail → 9–13s side-by-side → 14s CTA", broll: "AI frame → real hands → split screen → final cut" },
  { hi: "Reel का caption बेचता है, video नहीं।", hing: "Reel ko caption sale karta hai, video nahi. Pehli line mein result likho.", en: "The caption sells the reel, not the video. Put the result in line one.", audio: "0–2s result → 3–8s proof → 9–12s caption line → 13–15s loop", broll: "Reel playing → caption zoom → saves counter" },
  { hi: "1 घंटे में 7 reels? Batch system ये है।", hing: "Ek ghante mein 7 reels: ek location, ek light, 7 hooks. Batch system.", en: "7 reels in one hour: one location, one light, seven hooks. That's the batch system.", audio: "0–3s claim → 4–10s batching steps → 11–15s output grid", broll: "Setup → list of hooks → timeline → grid of finished reels" }
];

const FESTIVALS = [
  { name: "Christmas", month: 11, day: 25, palette: ["#0B1021", "#C8102E", "#F6F8FF"], motif: "Gift ribbon, warm string lights, snow texture" },
  { name: "New Year", month: 0, day: 1, palette: ["#060913", "#1E78FF", "#D41EE8"], motif: "Countdown numerals, burst light, champagne gold" },
  { name: "Makar Sankranti", month: 0, day: 14, palette: ["#1E78FF", "#FFB020", "#F6F8FF"], motif: "Kite silhouettes, sky gradient, sesame-jaggery motif" },
  { name: "Republic Day", month: 0, day: 26, palette: ["#FF9933", "#FFFFFF", "#138808"], motif: "Tricolour ribbon, Ashoka Chakra, parade type" },
  { name: "Holi", month: 2, day: 14, approx: true, palette: ["#D41EE8", "#FFB020", "#1E78FF"], motif: "Powder splash, colour clouds, playful display type" },
  { name: "Eid", month: 2, day: 20, approx: true, palette: ["#060913", "#D4AF37", "#F6F8FF"], motif: "Crescent, lantern glow, geometric jali pattern" },
  { name: "Raksha Bandhan", month: 7, day: 9, approx: true, palette: ["#D41EE8", "#FFB020", "#6C3CE9"], motif: "Rakhi circle, thread line, warm festival type" },
  { name: "Independence Day", month: 7, day: 15, palette: ["#FF9933", "#FFFFFF", "#138808"], motif: "Tricolour gradient, kite, heritage typography" },
  { name: "Diwali", month: 9, day: 20, approx: true, palette: ["#060913", "#FFB020", "#D41EE8"], motif: "Diya glow, rangoli geometry, gold sparks" }
];

function dayIndex() {
  return Math.floor(Date.now() / 86400000) % DAILY_HOOKS.length;
}

function nextFestival() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const upcoming = FESTIVALS.map((f) => {
    let date = new Date(now.getFullYear(), f.month, f.day);
    if (date < start) date = new Date(now.getFullYear() + 1, f.month, f.day);
    return { ...f, date };
  }).sort((a, b) => a.date - b.date);
  return upcoming[0];
}

function initDailyDrop() {
  const hook = $("#daily-hook");
  if (!hook) return;
  const item = DAILY_HOOKS[dayIndex()];
  const dateEl = $("#drop-date");
  if (dateEl) dateEl.textContent = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  const line = (label, text, tone = "") => `<div class="drop-line ${tone}"><span class="drop-line__label">${label}</span><p>${esc(text)}</p><button type="button" class="drop-copy" data-copy="${esc(text)}" data-copy-msg="${label} copied" aria-label="Copy ${label}">Copy</button></div>`;
  hook.innerHTML = line("हिन्दी hook", item.hi) + line("Hinglish hook", item.hing) + line("English hook", item.en);
  const audio = $("#daily-audio");
  if (audio) audio.innerHTML = `<ol class="drop-audio">${item.audio.split("→").map((s) => `<li>${esc(s.trim())}</li>`).join("")}</ol><p class="drop-broll"><b>B-roll:</b> ${esc(item.broll)}</p>`;
  const festival = nextFestival();
  const festEl = $("#daily-festival");
  const festDate = $("#drop-festival-date");
  if (festDate) festDate.textContent = festival.date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) + (festival.approx ? " ~" : "");
  if (festEl) {
    festEl.innerHTML = `<h3 class="drop-festival__name">${esc(festival.name)}</h3>
      <div class="drop-swatches">${festival.palette.map((c) => `<span style="background:${esc(c)}" title="${esc(c)}"><b>${esc(c)}</b></span>`).join("")}</div>
      <p class="drop-motif">${esc(festival.motif)}</p>
      <div class="drop-actions">
        <button type="button" class="btn btn--primary btn--small" data-festival-tool>Make this poster</button>
        <button type="button" class="drop-copy" data-copy="${esc(`${festival.name} poster brief: ${festival.motif}. Palette ${festival.palette.join(", ")}. Contact +91 92411 11191.`)}" data-copy-msg="Festival brief copied">Copy brief</button>
      </div>${festival.approx ? '<p class="form-note">Lunar festival date may vary by a day — confirm the muhurat before printing.</p>' : ""}`;
    $("[data-festival-tool]", festEl)?.addEventListener("click", () => {
      const tool = (window.CWTools?.tools || []).find((t) => /festival/i.test(t.name) && /poster/i.test(t.name)) || (window.CWTools?.tools || []).find((t) => /poster/i.test(t.name));
      if (tool) window.CWTools.openTool(tool.id);
      else window.open("https://wa.me/919241111191?text=" + encodeURIComponent(`Hi Natwar, I need a ${festival.name} festival poster.`), "_blank", "noopener");
    });
  }
}

/* ==========================================================================
   7. Trending strip (live usage counts from localStorage)
   ========================================================================== */
const EDITOR_PICKS = ["ai-photo-enhancer", "ai-caption-hashtag-generator", "qr-code-generator", "image-compressor", "indian-gst-calculator", "youtube-tag-description-chapter-formatter", "svg-png-logo-maker", "brick-mortar-wall-calculator"];

function initTrending() {
  const wrap = $("#trending-strip");
  if (!wrap) return;
  const tools = window.CWTools?.tools || [];
  if (!tools.length) return;
  let usage = {};
  try { usage = JSON.parse(localStorage.getItem("cw-tool-uses") || "{}") || {}; } catch (e) { usage = {}; }
  const ranked = [...tools].map((t) => ({ t, n: Number(usage[t.id]) || 0 }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8)
    .map((entry, i) => (!entry.n && EDITOR_PICKS[i] ? { t: tools.find((x) => x.id === EDITOR_PICKS[i]) || entry.t, n: 0, pick: true } : entry));
  const max = Math.max(1, ...ranked.map((r) => r.n));
  wrap.innerHTML = `<div class="trending-head"><span class="trending-live"><i></i> Trending today</span><span>Most-used free tools right now</span></div>
    <div class="trending-row">${ranked.map((r, i) => `<button type="button" class="trending-pill" data-trending-tool="${esc(r.t.id)}">
      <span class="trending-rank">${String(i + 1).padStart(2, "0")}</span>
      <span class="trending-name">${esc(r.t.name)}</span>
      <span class="trending-bar"><i style="width:${Math.max(12, Math.round((r.n / max) * 100))}%"></i></span>
      <span class="trending-count">${r.n ? `${r.n} uses` : r.pick ? "Editor pick" : "New"}</span>
    </button>`).join("")}</div>`;
  $$("[data-trending-tool]", wrap).forEach((btn) => btn.addEventListener("click", () => window.CWTools?.openTool(btn.dataset.trendingTool)));
}

/* ==========================================================================
   8. Price & turnaround estimator
   ========================================================================== */
function initEstimator() {
  const root = $("#estimator-app");
  if (!root) return;
  const items = $$("[data-est-deliverable]", root);
  const speeds = $$("[name='est-speed']", root);
  const sizes = $$("[name='est-size']", root);
  const totalEl = $("#est-total"), daysEl = $("#est-days"), linesEl = $("#est-lines"), waEl = $("#est-wa");
  const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
  const update = () => {
    const chosen = items.filter((i) => i.checked);
    const express = speeds.find((s) => s.checked)?.value === "express";
    const size = Math.max(1, Number(sizes.find((s) => s.checked)?.value || 1));
    const multiplier = express ? 1.4 : 1;
    let total = 0, days = 0;
    const lines = chosen.map((i) => {
      const price = Number(i.dataset.price) || 0;
      const d = Number(i.dataset.days) || 1;
      total += price; days = Math.max(days, d);
      return `${i.dataset.name} — ${inr(price)}`;
    });
    const grand = Math.round(total * multiplier * size);
    const finalDays = chosen.length ? Math.max(1, Math.ceil(days * (express ? 0.35 : 1) * (size > 1 ? 1.25 : 1))) : 0;
    if (totalEl) totalEl.textContent = inr(grand);
    if (daysEl) daysEl.textContent = chosen.length ? `Approx. ${finalDays} day${finalDays > 1 ? "s" : ""}${express ? " · express queue" : ""}${size > 1 ? ` · ${size}× batch` : ""}` : "Select deliverables to see your estimate";
    if (linesEl) linesEl.innerHTML = chosen.map((i) => {
      const price = Number(i.dataset.price) || 0;
      return `<li><span>${esc(i.dataset.name)}</span><b>${inr(price)}</b></li>`;
    }).join("") + (express && chosen.length ? `<li><span>24h express queue (+40%)</span><b>${inr(grand - total * size)}</b></li>` : "") + (size > 1 && chosen.length ? `<li><span>Batch size ×${size}</span><b>${inr(total * multiplier * size)}</b></li>` : "");
    if (waEl) {
      const brief = chosen.length
        ? `Hi Natwar, here is my brief from the estimator:\n\n${lines.map((l) => `• ${l}`).join("\n")}\n${express ? "• Turnaround: 24h express (+40%)\n" : "• Turnaround: standard\n"}${size > 1 ? `• Batch size: ${size}×\n` : ""}Estimated total: ${inr(grand)} (${finalDays} day${finalDays > 1 ? "s" : ""})\n\nPlease confirm the final quote.`
        : "Hi Natwar, I want a quote for a creative project. Sending my brief next.";
      waEl.href = "https://wa.me/919241111191?text=" + encodeURIComponent(brief);
    }
  };
  items.forEach((i) => i.addEventListener("change", update));
  speeds.forEach((s) => s.addEventListener("change", update));
  sizes.forEach((s) => s.addEventListener("change", update));
  update();
}

/* ==========================================================================
   9. Raw → final grade compare sliders
   ========================================================================== */
function initCompareSliders() {
  $$("[data-grade-compare], [data-compare]").forEach((wrap) => {
    const range = $("input[type='range']", wrap);
    if (!range) return;
    const before = $(".case-compare__before, .grade-img--raw", wrap);
    const line = $(".case-compare__line, .grade-line", wrap);
    const apply = () => {
      const p = Number(range.value);
      if (before) before.style.clipPath = `inset(0 ${100 - p}% 0 0)`;
      if (line) line.style.left = `${p}%`;
    };
    range.addEventListener("input", apply);
    apply();
  });
}

/* ==========================================================================
   10. Misc: copy delegation, celebrations, reading progress, icons, theme
   ========================================================================== */
document.addEventListener("click", (e) => {
  const copy = e.target.closest?.("[data-copy]");
  if (copy) {
    e.preventDefault();
    copyText(copy.getAttribute("data-copy"), copy.getAttribute("data-copy-msg") || "Copied");
    return;
  }
  const download = e.target.closest?.("[data-tool-action='download'], [data-custom-action]");
  if (download) celebrate();
});
document.addEventListener("submit", (e) => {
  if (e.target?.id === "quote-form") celebrate({ x: 0.5, y: 0.6 });
});

function initReadingProgress() {
  const body = $("#blog-modal-body");
  if (!body) return;
  body.addEventListener("scroll", () => {
    const bar = $(".reader-progress i");
    if (!bar) return;
    const max = body.scrollHeight - body.clientHeight;
    bar.style.width = `${max > 0 ? Math.min(100, (body.scrollTop / max) * 100) : 0}%`;
  }, { passive: true });
}

function refreshIcons() {
  if (!window.lucide?.createIcons) return;
  try { window.lucide.createIcons({ attrs: { "stroke-width": 1.8, "aria-hidden": "true" } }); } catch (e) { /* icons are decorative */ }
}

function initIconHydration() {
  refreshIcons();
  if (typeof MutationObserver === "undefined") return;
  let timer = 0;
  const mo = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(refreshIcons, 180);
  });
  ["#tools-grid", "#blog-grid", "#cmd-list", "#daily-drop", "#trending-strip"].forEach((sel) => {
    const el = document.querySelector(sel);
    if (el) mo.observe(el, { childList: true, subtree: true });
  });
}

/* Mobile viewport unit fix (100vh bugs on phones) */
function setViewportUnit() {
  if (!document.documentElement.style?.setProperty) return;
  document.documentElement.style.setProperty("--vh", `${window.innerHeight * 0.01}px`);
}
setViewportUnit();
window.addEventListener("resize", setViewportUnit, { passive: true });

/* Hooks used by other modules */
window.CWExperience = { celebrate, copyText, toast, openCommandBar, closeCommandBar, refreshIcons, commandItems: cmdItems };

initDailyDrop();
initTrending();
initEstimator();
initCompareSliders();
initReadingProgress();
initIconHydration();
