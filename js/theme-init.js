/* Theme bootstrap — runs in <head> before first paint (no inline script, CSP-safe).
   Persisted key: nrcw-theme. Syncs html[data-theme] and theme-matching favicons. */
(function () {
  var FAV_V = "20261217b";
  var theme = null;
  try {
    theme = localStorage.getItem("nrcw-theme");
  } catch (e) { /* storage unavailable */ }
  if (theme !== "light" && theme !== "dark") {
    /* Default to the paper (grey) edition; the dock/toggle switches to dark. */
    theme = "light";
  }
  var root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.classList.add("js");

  function syncFavicon() {
    var t = root.getAttribute("data-theme") === "dark" ? "dark" : "light";
    var isDark = t === "dark";
    var svg = document.querySelector('link[rel="icon"][type="image/svg+xml"]');
    var png = document.querySelector('link[rel="icon"][type="image/png"]');
    var ico = document.querySelector('link[rel="icon"][sizes*="16x16"]');
    if (svg) svg.setAttribute("href", (isDark ? "/favicon-dark.svg?v=" : "/favicon-light.svg?v=") + FAV_V);
    if (png) png.setAttribute("href", (isDark ? "/favicon-192.png?v=" : "/favicon-light-192.png?v=") + FAV_V);
    if (ico) ico.setAttribute("href", (isDark ? "/favicon.ico?v=" : "/favicon-light.ico?v=") + FAV_V);
  }

  syncFavicon();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncFavicon, { once: true });
  }
  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(syncFavicon).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  }
})();
