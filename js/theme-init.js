/* Theme bootstrap — runs in <head> before first paint (no inline script, CSP-safe).
   Persisted key: nrcw-theme. Fallback: prefers-color-scheme. */
(function () {
  var theme = null;
  try {
    theme = localStorage.getItem("nrcw-theme");
  } catch (e) { /* storage unavailable */ }
  if (theme !== "light" && theme !== "dark") {
    /* Default to the paper (grey) edition; the dock/toggle switches to dark. */
    theme = "light";
  }
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.classList.add("js");
})();
