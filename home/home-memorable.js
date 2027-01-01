/* MEMORABLE hero guard: React hydration re-renders #root, so re-apply
   headline + ghost mark + rotating badge + marquee whenever wiped.
   Same proven pattern as home-premium.js / home-logos.js. */
(function () {
  var TITLE = 'Seen once.<br/>Never <em>forgotten.</em> <span class="mem-star" aria-hidden="true">✳</span>';
  var LEDE = 'Launching or rebranding? Get a custom <strong>logo &amp; brand identity from $99</strong> — for clinics, cafés, retailers &amp; startups in the US, UK, UAE, Australia &amp; Canada. 2–3 original concepts in <strong>24–48 hours</strong>, editable vector files you own 100%. Fixed price in writing: 50% deposit, balance only on approval. Business cards &amp; brochures too.';
  var STRIP =
    '<div class="mem-proof"><div class="mem-proof__in">' +
    '<span><b>10+ years</b> of craft</span><span><b>140+ projects</b> delivered</span>' +
    '<span><b>20+ industries</b> served</span><span>No templates — drawn from scratch</span>' +
    '<a class="mem-proof__cta" href="https://wa.me/919241111191?text=Hi%20Natwar%2C%20I%20need%20a%20logo.%20My%20business%20name%2C%20country%20and%20industry%20are%3A%20" target="_blank" rel="noopener noreferrer">Get my fixed quote on WhatsApp →</a>' +
    '</div></div>';
  var BADGE =
    '<div class="mem-badge" aria-hidden="true">' +
    '<svg viewBox="0 0 160 160"><defs><path id="mem-circle" d="M80,80 m-62,0 a62,62 0 1,1 124,0 a62,62 0 1,1 -124,0"/></defs>' +
    '<text><textPath href="#mem-circle">Logo design ✳ From $99 ✳ 24–48h concepts ✳ </textPath></text></svg>' +
    '<div class="mem-badge__core">$99<small>STARTING</small></div></div>';
  var MARQUEE_ITEMS = 'Logo design ✳ Brand identity ✳ Business cards ✳ Brochures ✳ Seen once — never forgotten ✳ Video editing ✳ ';
  var MARQUEE =
    '<div class="mem-marquee" aria-hidden="true"><div class="mem-marquee__track">' +
    '<span>' + MARQUEE_ITEMS.repeat(3) + '</span><span>' + MARQUEE_ITEMS.repeat(3) + '</span>' +
    '</div></div>';

  function initParticles(hero) {
    var canvas = document.createElement('canvas');
    canvas.className = 'mem-canvas'; canvas.setAttribute('aria-hidden', 'true');
    hero.insertBefore(canvas, hero.firstChild);
    var ctx = canvas.getContext('2d');
    var COLORS = ['#1d80c3', '#6a18f6', '#a3199a', '#8a4dff', '#c94bb8'];
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W = 0, H = 0, pts = [], raf = 0, running = false, visible = true;
    var pointer = { x: -9999, y: -9999, active: false };
    function resize() {
      var r = hero.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.max(28, Math.min(90, Math.round(W * H / 16000)));
      pts = [];
      for (var i = 0; i < n; i++) pts.push({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35,
        r: 1 + Math.random() * 2.4, c: COLORS[i % COLORS.length],
        tw: Math.random() * Math.PI * 2
      });
      if (reduced) draw(0);
    }
    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      if (pointer.active) {
        var g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 190);
        g.addColorStop(0, 'rgba(106,24,246,.20)');
        g.addColorStop(.55, 'rgba(163,25,154,.08)');
        g.addColorStop(1, 'rgba(29,128,195,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        if (!reduced) {
          p.x += p.vx; p.y += p.vy; p.tw += .02;
          var dx = p.x - pointer.x, dy = p.y - pointer.y, d2 = dx * dx + dy * dy;
          if (pointer.active && d2 < 25600 && d2 > 1) {
            var d = Math.sqrt(d2), f = (160 - d) / 160 * 1.6;
            p.x += dx / d * f; p.y += dy / d * f;
          }
          if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10;
          if (p.y < -10) p.y = H + 10; if (p.y > H + 10) p.y = -10;
        }
        ctx.globalAlpha = .45 + .4 * Math.abs(Math.sin(p.tw));
        ctx.fillStyle = p.c;
        ctx.shadowColor = p.c; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    }
    function loop(t) { if (!running) return; draw(t); raf = requestAnimationFrame(loop); }
    function start() { if (!running && !reduced && visible && !document.hidden) { running = true; raf = requestAnimationFrame(loop); } }
    function stop() { running = false; cancelAnimationFrame(raf); }
    function setPointer(e) {
      var r = hero.getBoundingClientRect();
      var src = e.touches && e.touches[0] ? e.touches[0] : e;
      pointer.x = src.clientX - r.left; pointer.y = src.clientY - r.top; pointer.active = true;
      if (reduced) draw(0);
    }
    hero.addEventListener('pointermove', setPointer, { passive: true });
    hero.addEventListener('touchmove', setPointer, { passive: true });
    hero.addEventListener('pointerleave', function () { pointer.active = false; pointer.x = pointer.y = -9999; });
    hero.addEventListener('touchend', function () { pointer.active = false; }, { passive: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; visible ? start() : stop(); }).observe(hero);
    }
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(resize, 180); }, { passive: true });
    resize(); start();
  }

  function apply() {
    var hero = document.querySelector('.hero');
    if (!hero) return false;
    var title = hero.querySelector('.hero__title');
    if (title && title.dataset.mem !== '1') { title.innerHTML = TITLE; title.dataset.mem = '1'; }
    var lede = hero.querySelector('.hero__lede');
    if (lede && lede.dataset.mem !== '1') { lede.innerHTML = LEDE; lede.dataset.mem = '1'; }
    var oldGhost = hero.querySelector('.mem-ghost');
    if (oldGhost) oldGhost.remove();
    if (!hero.querySelector('.mem-canvas')) initParticles(hero);
    if (!hero.querySelector('.mem-badge')) {
      var tpl = document.createElement('template');
      tpl.innerHTML = BADGE.trim();
      hero.appendChild(tpl.content.firstChild);
    }
    if (!document.querySelector('.mem-marquee')) {
      var t2 = document.createElement('template');
      t2.innerHTML = MARQUEE.trim();
      hero.parentNode.insertBefore(t2.content.firstChild, hero.nextSibling);
    }
    if (!document.querySelector('.mem-proof')) {
      var mq = document.querySelector('.mem-marquee');
      if (mq) {
        var t3 = document.createElement('template');
        t3.innerHTML = STRIP.trim();
        mq.parentNode.insertBefore(t3.content.firstChild, mq.nextSibling);
      }
    }
    return true;
  }
  function boot() {
    apply();
    var tries = 0;
    var mo = new MutationObserver(function () {
      apply();
      if (++tries > 80) mo.disconnect();
    });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); apply(); }, 15000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
