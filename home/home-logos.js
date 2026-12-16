/* Logo wall -> two auto-scrolling marquee rows.
   The visible tiles live only in #logo-rows (pre-rendered in the HTML).
   React hydration replaces #root once and wipes that host, so this script
   rebuilds it from the (always hidden) React grid and re-inserts it every
   time it vanishes. Tiles are cloned untouched: each keeps its authored
   background (bundle #000, or inline #ffffff for dark-on-transparent marks)
   and its original 16/10 grid geometry comes from home-theme.css. */
(function () {
  "use strict";

  function build() {
    if (document.getElementById("logo-rows")) return true;
    var grid = document.querySelector(".logo-wall__grid");
    if (!grid || grid.children.length < 4 || !grid.parentNode) return false;
    var tiles = Array.prototype.slice.call(grid.children);
    var host = document.createElement("div");
    host.id = "logo-rows";
    /* Group by authored ground: dark tiles on top, white tiles below. */
    var isWhite = function (tile) {
      return window.getComputedStyle(tile).backgroundColor === "rgb(255, 255, 255)";
    };
    var dark = tiles.filter(function (t) { return !isWhite(t); });
    var light = tiles.filter(isWhite);
    var sets = light.length && dark.length ? [dark, light] : [tiles.slice(0, Math.ceil(tiles.length / 2)), tiles.slice(Math.ceil(tiles.length / 2))];
    sets.forEach(function (set, n) {
      var row = document.createElement("div");
      row.className = "logo-row" + (n ? " logo-row--reverse" : "");
      var track = document.createElement("ul");
      track.className = "logo-row__track";
      track.setAttribute("role", "list");
      /* Two identical sets per row so the -50% keyframe loops seamlessly. */
      [false, true].forEach(function (duplicate) {
        set.forEach(function (tile) {
          var clone = tile.cloneNode(true);
          var img = clone.querySelector("img");
          if (img) {
            /* Explicit box keeps the marquee stable before the image loads;
               lazy loading stays on so 48 below-fold marks are not fetched
               ahead of the hero. */
            if (!img.getAttribute("width")) img.setAttribute("width", "160");
            if (!img.getAttribute("height")) img.setAttribute("height", "100");
            if (!img.getAttribute("decoding")) img.setAttribute("decoding", "async");
            if (duplicate) img.setAttribute("alt", "");
          }
          if (duplicate) clone.setAttribute("aria-hidden", "true");
          track.appendChild(clone);
        });
      });
      row.appendChild(track);
      host.appendChild(row);
    });
    grid.parentNode.insertBefore(host, grid.nextSibling);
    return true;
  }

  if (!build()) {
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (build() || tries > 100) clearInterval(timer);
    }, 300);
  }

  /* Hydration can replace the subtree once: put the rows back if they vanish. */
  if ("MutationObserver" in window && document.body) {
    var pending = false;
    new MutationObserver(function () {
      if (pending || document.getElementById("logo-rows")) return;
      pending = true;
      requestAnimationFrame(function () {
        pending = false;
        build();
      });
    }).observe(document.body, { childList: true, subtree: true });
  }
})();
