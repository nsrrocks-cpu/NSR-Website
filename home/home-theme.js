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

  /* Logos: build the two marquee rows in OUR OWN container beside the grid,
     then hide the grid. React re-renders can never wipe the rows. */
  function wakeLogos() {
    document.querySelectorAll('.logo-row img').forEach(function (im) {
      im.loading = 'eager';
    });
  }
  function buildLogoRows() {
    if (document.getElementById('logo-rows')) return true;
    var grid = document.querySelector('.logo-wall__grid');
    if (!grid || grid.children.length < 4) return false;
    var tiles = Array.prototype.slice.call(grid.children);
    var host = document.createElement('div');
    host.id = 'logo-rows';
    var half = Math.ceil(tiles.length / 2);
    [tiles.slice(0, half), tiles.slice(half)].forEach(function (set, n) {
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
      host.appendChild(row);
    });
    grid.parentNode.insertBefore(host, grid.nextSibling);
    grid.style.setProperty('display', 'none', 'important');
    wakeLogos();
    return true;
  }
  if (!buildLogoRows()) {
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (buildLogoRows() || tries > 25) clearInterval(timer);
    }, 300);
  }
})();
