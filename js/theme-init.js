/* Theme bootstrap — runs in <head> before first paint (no inline script, CSP-safe).
   Persisted key: nrcw-theme. Fallback: prefers-color-scheme. */
(function () {
  var theme = null;
  try {
    theme = localStorage.getItem("nrcw-theme");
  } catch (e) { /* storage unavailable */ }
  if (theme !== "light" && theme !== "dark") {
    theme = (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
  }
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.classList.add("js");
})();
