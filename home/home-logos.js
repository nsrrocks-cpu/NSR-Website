/* Logo wall -> two auto-scrolling marquee rows.
   The grid is hidden via a class on <html> (outside React), and the rows
   host re-inserts itself if a hydration re-render ever removes it. */
(function () {
  "use strict";

  function wake() {
    document.querySelectorAll(".logo-row img").forEach(function (im) {
      im.loading = "eager";
    });
  }

  function build() {
    var grid = document.querySelector(".logo-wall__grid");
    if (!grid || grid.children.length < 4) return false;
    document.documentElement.classList.add("has-logo-rows");
    if (document.getElementById("logo-rows")) return true;
    var tiles = Array.prototype.slice.call(grid.children);
    var host = document.createElement("div");
    host.id = "logo-rows";
    var half = Math.ceil(tiles.length / 2);
    [tiles.slice(0, half), tiles.slice(half)].forEach(function (set, n) {
      var row = document.createElement("div");
      row.className = "logo-row" + (n ? " logo-row--reverse" : "");
      var track = document.createElement("div");
      track.className = "logo-row__track";
      set.concat(set).forEach(function (tile) {
        var clone = tile.cloneNode(true);
        clone.setAttribute("aria-hidden", "true");
        track.appendChild(clone);
      });
      row.appendChild(track);
      host.appendChild(row);
    });
    grid.parentNode.insertBefore(host, grid.nextSibling);
    wake();
    return true;
  }

  if (!build()) {
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (build() || tries > 25) clearInterval(timer);
    }, 300);
  }

  /* Hydration can replace the subtree once: put the rows back if they vanish. */
  if ("MutationObserver" in window) {
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      if (!document.documentElement.classList.contains("has-logo-rows")) return;
      if (document.getElementById("logo-rows")) return;
      pending = true;
      setTimeout(function () { pending = false; build(); }, 60);
    }).observe(document.body, { childList: true, subtree: true });
  }
})();
