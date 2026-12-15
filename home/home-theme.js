/* Home theme switch — toggles html[data-theme] and persists nrcw-theme.
   Loaded only by home/index.html, next to the floating button. */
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

  /* Logo marks are small and below the fold: load them eagerly. */
  function wakeLogos() {
    document.querySelectorAll('.logo-wall__tile img').forEach(function (im) {
      im.loading = 'eager';
      if (im.complete && im.naturalWidth === 0 && im.dataset.retried !== '1') {
        im.dataset.retried = '1';
        im.src = im.getAttribute('src');
      }
    });
  }

  /* Split the logo wall into two auto-scrolling rows (after React renders). */
  function buildLogoRows() {
    var grid = document.querySelector('.logo-wall__grid');
    if (!grid || grid.dataset.rows === '1') return false;
    var tiles = Array.prototype.slice.call(grid.children);
    if (tiles.length < 4) return false;
    grid.dataset.rows = '1';
    var half = Math.ceil(tiles.length / 2);
    var rows = [tiles.slice(0, half), tiles.slice(half)];
    /* Build first, swap only when both rows are ready (gallery stays if not). */
    var frag = document.createDocumentFragment();
    rows.forEach(function (set, n) {
      var row = document.createElement('div');
      row.className = 'logo-row' + (n ? ' logo-row--reverse' : '');
      var track = document.createElement('div');
      track.className = 'logo-row__track';
      set.concat(set).forEach(function (tile) {
        var clone = tile.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      });
      row.appendChild(track);
      frag.appendChild(row);
    });
    grid.appendChild(frag);
    /* Rows are in place: retire the original tiles so nothing duplicates. */
    tiles.forEach(function (t) { t.style.display = 'none'; });
    wakeLogos();
    return true;
  }
  wakeLogos();
  if (!buildLogoRows()) {
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (buildLogoRows() || tries > 20) clearInterval(timer);
    }, 300);
  }
  /* React can re-render the wall and wipe the rows: rebuild when that happens. */
  var grid = document.querySelector('.logo-wall__grid');
  if (grid && 'MutationObserver' in window) {
    var rebuilding = false;
    var mo = new MutationObserver(function () {
      if (rebuilding) return;
      if (grid.querySelector('.logo-row')) return;
      rebuilding = true;
      grid.dataset.rows = '';
      buildLogoRows();
      setTimeout(function () { rebuilding = false; }, 0);
    });
    mo.observe(grid, { childList: true });
  }
})();
