/* Load the shared FX layer (gradient type, shimmer, art-direction teaser).
   Kept as a runtime include so pages with pending markup edits stay untouched. */
(function () {
  if (document.querySelector('link[data-fx-layer]')) return;
  var css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "/css/effects.css?v=20261212a";
  css.setAttribute("data-fx-layer", "css");
  document.head.appendChild(css);
  if (document.querySelector('script[data-fx-layer]')) return;
  var js = document.createElement("script");
  js.src = "/js/site-effects.js?v=20261212a";
  js.defer = true;
  js.setAttribute("data-fx-layer", "js");
  document.head.appendChild(js);
})();

/* Homepage effects salvaged from the old inline scripts, externalised for CSP.
   Everything here is progressive enhancement: if it fails, the page still works. */
(function () {
  "use strict";

  var prefersReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---- Featured tools wheel: link to real Creator Lab tools ---- */
  var FEATURED_TOOLS = [
    { id: "video-editor", name: "Quick Video Editor (VEED-style)", cat: "Video & Reels", href: "/tools/video-editor/" },
    { id: "ai-photo-enhancer", name: "AI Photo Enhancer", cat: "AI & Smart Media" },
    { id: "ai-background-remover-cutout", name: "AI Background Remover & Cutout", cat: "AI & Smart Media" },
    { id: "ai-caption-hashtag-generator", name: "AI Caption & Hashtag Generator", cat: "AI & Smart Media" }
  ];

  function buildFeaturedTools() {
    var grid = document.getElementById("featured-tools-grid");
    if (!grid || grid.children.length) return;
    FEATURED_TOOLS.forEach(function (tool) {
      var card = document.createElement("a");
      card.className = "tool-card";
      card.href = tool.href || ("/tools/?tool=" + encodeURIComponent(tool.id));
      var name = document.createElement("strong");
      name.className = "tool-name";
      name.textContent = tool.name;
      var cat = document.createElement("span");
      cat.className = "tool-desc";
      cat.textContent = tool.cat;
      card.appendChild(name);
      card.appendChild(cat);
      grid.appendChild(card);
    });
  }

  /* ---- Magnetic NR logo: gentle pull + tilt on fine pointers only ---- */
  function initMagneticLogo() {
    if (prefersReduce || !finePointer) return;
    var logo = document.querySelector(".brand.logo-magnetic");
    if (!logo) return;
    var raf = 0;
    document.addEventListener("pointermove", function (e) {
      if (raf) return;
      raf = window.requestAnimationFrame(function () {
        raf = 0;
        var r = logo.getBoundingClientRect();
        if (r.width === 0) return;
        var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        var near = Math.abs(dx) < 3 && Math.abs(dy) < 3;
        if (!near) {
          logo.style.transform = "";
          return;
        }
        var pullX = Math.max(-1, Math.min(1, dx)) * 6;
        var pullY = Math.max(-1, Math.min(1, dy)) * 4;
        var tiltY = Math.max(-1, Math.min(1, dx)) * 6;
        var tiltX = -Math.max(-1, Math.min(1, dy)) * 6;
        logo.style.transform =
          "translate(" + pullX.toFixed(1) + "px," + pullY.toFixed(1) + "px) " +
          "perspective(600px) rotateX(" + tiltX.toFixed(1) + "deg) rotateY(" + tiltY.toFixed(1) + "deg)";
      });
    }, { passive: true });
    logo.addEventListener("pointerleave", function () { logo.style.transform = ""; });
  }

  /* Duplicate marquee items once so the CSS -50% loop is seamless. */
  function buildMarquee() {
    var strip = document.getElementById("marquee-strip");
    if (!strip || strip.dataset.duplicated) return;
    strip.dataset.duplicated = "1";
    Array.prototype.forEach.call(strip.querySelectorAll(".marquee__item"), function (item) {
      var clone = item.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      strip.appendChild(clone);
    });
  }

  /* Hero word rotator: cycle the active word (skipped for reduced motion). */
  function initRotator() {
    if (prefersReduce) return;
    var words = Array.prototype.slice.call(document.querySelectorAll(".ncw-rotator-word"));
    if (words.length < 2) return;
    var idx = words.findIndex(function (w) { return w.classList.contains("is-active"); });
    if (idx < 0) idx = 0;
    setInterval(function () {
      words[idx].classList.remove("is-active");
      idx = (idx + 1) % words.length;
      words[idx].classList.add("is-active");
    }, 2600);
  }

  /* Hero feature cards negative parallax background (scroll-driven). */
  function initHeroParallax() {
    if (prefersReduce) return;
    var hero = document.getElementById('hero');
    if (!hero) return;
    var raf = 0;
    function update() {
      raf = 0;
      var rect = hero.getBoundingClientRect();
      var vh = window.innerHeight || 1;
      var progress = (vh - rect.top) / (vh + rect.height);
      var offset = Math.max(-1, Math.min(1, progress - 0.5)) * 90;
      hero.style.setProperty('--hero-parallax', offset.toFixed(1) + 'px');
    }
    function onScroll() {
      if (raf) return;
      raf = window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  /* Dynamic content: apply values saved from /admin (Cloudflare KV). */
  async function initDynamicContent() {
    try {
      var res = await fetch('/api/content', { cache: 'no-store' });
      if (!res.ok) return;
      var data = await res.json();
      var c = data && data.content;
      if (!c) return;

      if (c.hero && c.hero.waNumber) {
        var wa = String(c.hero.waNumber).replace(/[^\d]/g, '');
        if (wa) {
          document.querySelectorAll('a[href*="wa.me/"],a[href*="api.whatsapp.com/send"]').forEach(function (a) {
            try {
              var url = new URL(a.href);
              if (url.hostname.indexOf('wa.me') !== -1) {
                url.pathname = '/' + wa;
              } else {
                url.searchParams.set('phone', wa);
              }
              a.href = url.toString();
            } catch (_) {}
          });
        }
      }
      if (c.contact && c.contact.email) {
        document.querySelectorAll('a[href^="mailto:"]').forEach(function (a) {
          a.href = 'mailto:' + c.contact.email;
          if (a.textContent && a.textContent.indexOf('@') !== -1) a.textContent = c.contact.email;
        });
      }
      if (Array.isArray(c.stats)) {
        var statNums = document.querySelectorAll('.hero__stat-num');
        var statLabels = document.querySelectorAll('.hero__stat-label');
        c.stats.forEach(function (s, i) {
          if (s.value && statNums[i]) statNums[i].textContent = s.value;
          if (s.label && statLabels[i]) statLabels[i].textContent = s.label;
        });
      }
      if (c.proof) {
        var eyebrow = document.getElementById('clients-heading');
        if (eyebrow) eyebrow.textContent = c.proof;
      }
      if (c.announce && c.announce.text) {
        var top = document.querySelector('.world-ticker');
        if (top && !document.getElementById('admin-announce')) {
          var bar = document.createElement('a');
          bar.id = 'admin-announce';
          bar.className = 'admin-announce';
          bar.href = c.announce.link || '/#configure';
          bar.textContent = c.announce.text;
          top.parentNode.insertBefore(bar, top.nextSibling);
        }
      }
    } catch (_) { /* keep static content */ }
  }

  /* Link the Motionographer digest from the news ticker without editing markup. */
  function initMotionDigestLink() {
    if (document.getElementById('motion-digest-link')) return;
    var row = document.querySelector('.signal-ticker__row--news');
    if (!row) return;
    var a = document.createElement('a');
    a.id = 'motion-digest-link';
    a.className = 'signal-ticker__item signal-ticker__item--ai';
    a.href = '/motion/';
    a.textContent = 'Motion Signals digest ↗';
    row.appendChild(a);
  }

  function init() {
    buildFeaturedTools();
    buildMarquee();
    initMagneticLogo();
    initRotator();
    initHeroParallax();
    initDynamicContent();
    initMotionDigestLink();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
