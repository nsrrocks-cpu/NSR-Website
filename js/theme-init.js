/* Theme bootstrap — runs in <head> before first paint (no inline script, CSP-safe). */
(function () {
  try {
    document.documentElement.setAttribute("data-theme", localStorage.getItem("cw-theme") === "light" ? "light" : "dark");
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "dark");
  }
  document.documentElement.classList.add("js");
})();
