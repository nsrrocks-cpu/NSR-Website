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
