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

/* Editorial photos fall back to the on-brand /art/ SVG if a local image ever
   fails to load (CSP-safe: no inline handlers). */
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
    if (!img.closest || !img.closest(".logo-read")) return;
    const link = img.closest("a[href*='?article=']");
    if (!link) return;
    const id = decodeURIComponent(link.getAttribute("href").split("article=")[1].split("&")[0] || "");
    if (id) img.src = `/art/${encodeURIComponent(id)}-cover.svg?v=20261220f`;
  }, true);
})();
