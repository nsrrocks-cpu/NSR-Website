/* Discoverability: add the Frames library to the Creator Lab nav. */
(function () {
  var nav = document.querySelector(".nav-links");
  if (!nav || nav.querySelector('a[href="/frames/"]')) return;
  var li = document.createElement("li");
  var a = document.createElement("a");
  a.href = "/frames/";
  a.setAttribute("data-nav", "frames");
  a.textContent = "Frames";
  li.appendChild(a);
  nav.appendChild(li);
})();

/* ==========================================================================
   Creator Lab — ambient background field
   Immersive studio-gradient drift (immersive-g style), canvas based, calm and
   performance-tied. No images, no audio, respects reduced motion & visibility.
   ========================================================================== */
(function () {
  "use strict";

  var canvas = document.getElementById("tools-ambient");
  if (!canvas) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (typeof window.requestAnimationFrame !== "function") return;

  var ctx2d = canvas.getContext("2d");
  if (!ctx2d) return;
  var w = 0, h = 0, dpr = 1, raf = 0, running = false, last = 0;
  var hues = [228, 262, 196];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    if (!running) return;
    if (now - last < 34) { raf = requestAnimationFrame(draw); return; }
    last = now;
    var t = now / 1000;
    ctx2d.clearRect(0, 0, w, h);
    var count = 3;
    for (var i = 0; i < count; i++) {
      var speed = 0.05 * (i + 1);
      var phase = t * speed + i * 2.13;
      var bx = w * (0.5 + 0.36 * Math.sin(phase));
      var by = h * (0.5 + 0.36 * Math.cos(phase * 0.82));
      var br = Math.min(w, h) * (0.4 + 0.06 * Math.sin(t * 0.25 + i));
      var g = ctx2d.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, "hsla(" + hues[i] + ", 72%, 52%, 0.16)");
      g.addColorStop(1, "hsla(0, 0%, 0%, 0)");
      ctx2d.fillStyle = g;
      ctx2d.beginPath();
      ctx2d.arc(bx, by, br, 0, Math.PI * 2);
      ctx2d.fill();
    }
    ctx2d.fillStyle = "rgba(14,13,11,0.10)";
    ctx2d.fillRect(0, 0, w, h);
  }

  function loop(now) {
    draw(now);
    raf = requestAnimationFrame(loop);
  }

  function start() {
    if (running || reduced()) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function reduced() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  resize();
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop(); else start();
  });
  start();
})();
