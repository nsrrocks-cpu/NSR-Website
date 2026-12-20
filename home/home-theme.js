/* Home theme switch — toggles html[data-theme] and persists nrcw-theme.
   Loaded only by home/index.html, next to the floating button.
   (Logo rows live in home-logos.js — the single logo builder.) */
(function () {
  "use strict";
  var root = document.documentElement;
  var btn = document.getElementById("home-theme-toggle");
  if (!btn) return;
  var media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function current() {
    var t = root.getAttribute("data-theme");
    if (t === "light" || t === "dark") return t;
    return media && !media.matches ? "light" : "dark";
  }
  function sync() {
    var t = current();
    btn.setAttribute("aria-pressed", String(t === "dark"));
    btn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
  }
  btn.addEventListener("click", function () {
    var next = current() === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("nrcw-theme", next); } catch (e) { /* storage unavailable */ }
    sync();
  });
  sync();
})();


/* Hero background parallax — the start image follows the pointer slightly.
   Loaded only by home/index.html. Fine pointers only, and under
   prefers-reduced-motion this returns immediately. */
(function () {
  "use strict";
  var hero = document.querySelector(".hero");
  if (!hero) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  var bg = hero.querySelector(".hero__bg");
  if (!bg) return;

  function update(e) {
    var r = hero.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var nx = (e.clientX - r.left) / r.width;   // 0..1
    var ny = (e.clientY - r.top) / r.height;   // 0..1
    var dx = nx - 0.5;   // -0.5..0.5
    var dy = ny - 0.5;
    // Subtle parallax: shift the background container opposite to the cursor.
    bg.style.transform = "translate3d(" + (dx * 24) + "px, " + (dy * 16) + "px, 0)";
  }
  hero.addEventListener("pointermove", update, { passive: true });
  hero.addEventListener("pointerleave", function () {
    bg.style.transform = "translate3d(0, 0, 0)";
  }, { passive: true });
})();

/* Journal cover photographs fall back to the deterministic /art/ SVG if a
   local photo ever fails to load (CSP-safe: no inline handlers). */
(() => {
  document.addEventListener("error", (event) => {
    const img = event.target;
    if (!img || img.tagName !== "IMG") return;
    const alt = img.getAttribute("data-blog-alt-src");
    if (alt) {
      img.removeAttribute("data-blog-alt-src");
      img.src = alt;
      return;
    }
    if (!img.closest || !img.closest(".journal__media")) return;
    const link = img.closest("a[href*='?article=']");
    if (!link) return;
    const id = decodeURIComponent(link.getAttribute("href").split("article=")[1].split("&")[0] || "");
    if (id) img.src = `/art/${encodeURIComponent(id)}-cover.svg?v=20261220f`;
  }, true);
})();
