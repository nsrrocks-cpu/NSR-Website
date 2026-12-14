(() => {
  const setTheme = () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("nrcw-theme", next); } catch (_) {}
  };
  document.getElementById("blog-theme")?.addEventListener("click", setTheme);
  const y = document.getElementById("blog-year");
  if (y) y.textContent = String(new Date().getFullYear());
})();
