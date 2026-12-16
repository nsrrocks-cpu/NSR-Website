/* ==========================================================================
   Natwar Rathore Creative World — Free Creative Asset Vault
   270+ curated stock photos, illustrations, patterns, mockups, videos,
   SFX/music, colour tools, fonts, icons & email/web templates.
   ========================================================================== */
(function () {
  "use strict";

  const root = document.getElementById("vault");
  if (!root) return;

  const searchEl = document.getElementById("vault-search");
  const filtersEl = document.getElementById("vault-filters");
  const licenseEl = document.getElementById("vault-license");
  const countEl = document.getElementById("vault-count");
  const gridEl = document.getElementById("vault-grid");
  const moreBtn = document.getElementById("vault-more");

  const state = { cat: "All", lic: "All", q: "", shown: 24 };
  let items = [];

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function licTone(lic) {
    const l = String(lic || "").toLowerCase();
    if (l === "cc0" || l === "public domain" || l === "mit" || l === "ofl") return "is-open";
    if (l === "freemium" || l === "paid") return "is-mixed";
    return "is-site";
  }

  function renderFilters() {
    if (!filtersEl) return;
    const counts = { All: items.length };
    items.forEach((it) => { counts[it.cat] = (counts[it.cat] || 0) + 1; });
    const cats = ["All", ...Object.keys(counts).filter((k) => k !== "All")];
    filtersEl.innerHTML = cats.map((cat) => {
      const active = state.cat === cat ? " chip--active" : "";
      return `<button type="button" class="vault-chip${active}" data-vault-cat="${esc(cat)}">${esc(cat)} <span>${counts[cat] || 0}</span></button>`;
    }).join("");
  }

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return items.filter((it) => {
      if (state.cat !== "All" && it.cat !== state.cat) return false;
      if (state.lic !== "All" && String(it.license).toLowerCase() !== state.lic) return false;
      if (!q) return true;
      const hay = `${it.name} ${it.cat} ${it.sub} ${it.desc} ${it.license}`.toLowerCase();
      return q.split(/\s+/).every((w) => hay.includes(w));
    });
  }

  function renderGrid() {
    if (!gridEl) return;
    const list = filtered();
    const slice = list.slice(0, state.shown);
    if (countEl) {
      countEl.textContent = `${list.length} resource${list.length === 1 ? "" : "s"} shown (${slice.length} displayed)`;
    }
    if (!slice.length) {
      gridEl.innerHTML = `<div class="vault-empty">No resources match that filter. Try “CC0”, “icons”, “mockups”, or “gradients”.</div>`;
      if (moreBtn) moreBtn.hidden = true;
      return;
    }
    gridEl.innerHTML = slice.map((it) => `
      <a class="vault-card" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">
        <div class="vault-card__top">
          <span class="vault-card__cat">${esc(it.sub || it.cat)}</span>
          <span class="vault-card__lic ${licTone(it.license)}">${esc(it.license)}</span>
        </div>
        <h3 class="vault-card__title">${esc(it.name)} <span aria-hidden="true">&#8599;</span></h3>
        <p class="vault-card__desc">${esc(it.desc)}</p>
      </a>
    `).join("");
    if (moreBtn) {
      moreBtn.hidden = slice.length >= list.length;
      if (!moreBtn.hidden) {
        moreBtn.textContent = `Show ${Math.min(24, list.length - slice.length)} more (${list.length - slice.length} left)`;
      }
    }
  }

  if (filtersEl) {
    filtersEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-vault-cat]");
      if (!btn) return;
      state.cat = btn.dataset.vaultCat || "All";
      state.shown = 24;
      renderFilters();
      renderGrid();
    });
  }
  if (licenseEl) {
    licenseEl.addEventListener("change", () => {
      state.lic = licenseEl.value || "All";
      state.shown = 24;
      renderGrid();
    });
  }
  if (searchEl) {
    searchEl.addEventListener("input", () => {
      state.q = searchEl.value || "";
      state.shown = 24;
      renderGrid();
    });
  }
  if (moreBtn) {
    moreBtn.addEventListener("click", () => {
      state.shown += 36;
      renderGrid();
    });
  }

  fetch("/data/free-resources.json", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : []))
    .then((data) => {
      items = Array.isArray(data) ? data : [];
      renderFilters();
      renderGrid();
    })
    .catch(() => {
      if (countEl) countEl.textContent = "Resource directory unavailable offline.";
    });
})();
