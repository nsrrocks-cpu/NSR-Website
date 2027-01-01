/* MEMORABLE hero guard: React hydration re-renders #root, so re-apply
   headline + ghost mark + rotating badge + marquee whenever wiped.
   Same proven pattern as home-premium.js / home-logos.js. */
(function () {
  var TITLE = 'Seen once.<br/>Never <em>forgotten.</em> <span class="mem-star" aria-hidden="true">✳</span>';
  var LEDE = 'Launching or rebranding? Get a custom <strong>logo &amp; brand identity from $99</strong> — for clinics, cafés, retailers &amp; startups in the US, UK, UAE, Australia &amp; Canada. 2–3 original concepts in <strong>24–48 hours</strong>, editable vector files you own 100%. Fixed price in writing: 50% deposit, balance only on approval. Business cards &amp; brochures too.';
  var STRIP =
    '<div class="mem-proof"><div class="mem-proof__in">' +
    '<span><b>Fixed price</b> in writing</span><span><b>50% deposit</b>, balance on approval</span>' +
    '<span><b>100% copyright</b> transfer</span><span>Concepts in <b>24–48 hours</b></span>' +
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


  var WA = 'https://wa.me/919241111191?text=';
  function card(tag, art, label, h, p, wa) {
    return '<article class="mem-card"><span class="mem-tag">' + tag + '</span>' +
      '<div class="mem-card__art" role="img" aria-label="' + label + '">' + art + '</div>' +
      '<h3>' + h + '</h3><p>' + p + '</p>' +
      '<a href="' + WA + wa + '" target="_blank" rel="noopener noreferrer">Get yours on WhatsApp \u2192</a></article>';
  }
  var GRAD = '<defs><linearGradient id="mg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d80c3"/><stop offset=".55" stop-color="#6a18f6"/><stop offset="1" stop-color="#a3199a"/></linearGradient></defs>';
  function svg(inner){return '<svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">'+GRAD+inner+'</svg>';}
  var PORTFOLIO =
    '<section class="mem-portfolio" id="concepts" aria-label="Logo, business card and brochure design samples"><div class="mem-portfolio__in">' +
    '<p class="po-eyebrow">Design samples \u00b7 Concept work</p>' +
    '<h2>Logo, business card &amp; brochure design for <em>everyday businesses</em></h2>' +
    '<p class="mem-portfolio__lede">Sample concepts showing the styles local businesses search for every day \u2014 caf\u00e9, clinic, real estate, salon, retail. Your logo is drawn from scratch for your brand, never copied from a sample. See <a href="/logo-design/">logo packages &amp; pricing</a>.</p>' +
    '<div class="mem-grid">' +
    card('Concept sample', svg('<circle cx="60" cy="52" r="34" fill="none" stroke="url(#mg)" stroke-width="5"/><path d="M42 52h36M48 40c6 6 18 6 24 0" stroke="url(#mg)" stroke-width="5" fill="none" stroke-linecap="round"/><text x="60" y="106" text-anchor="middle" fill="#f4f6ff" font-size="13" font-weight="800" letter-spacing="3">CAF\u00c9</text>'),
      'Caf\u00e9 logo design concept sample', 'Caf\u00e9 &amp; restaurant logo design', 'Warm, memorable marks for caf\u00e9s, bakeries and restaurants \u2014 signboard, cup and menu ready.',
      'Hi%20Natwar%2C%20I%20need%20a%20caf%C3%A9%20%2F%20restaurant%20logo.') +
    card('Concept sample', svg('<rect x="28" y="22" width="64" height="64" rx="16" fill="none" stroke="url(#mg)" stroke-width="5"/><path d="M60 38v32M44 54h32" stroke="url(#mg)" stroke-width="7" stroke-linecap="round"/><text x="60" y="106" text-anchor="middle" fill="#f4f6ff" font-size="13" font-weight="800" letter-spacing="3">CLINIC</text>'),
      'Dental and medical clinic logo design concept sample', 'Clinic &amp; dental logo design', 'Trust-first identity for clinics, dentists and healthcare brands, in English or bilingual lockups.',
      'Hi%20Natwar%2C%20I%20need%20a%20clinic%20logo.') +
    card('Concept sample', svg('<path d="M24 62 60 30l36 32" fill="none" stroke="url(#mg)" stroke-width="6" stroke-linecap="round"/><path d="M38 58v34h44V58" fill="none" stroke="url(#mg)" stroke-width="5"/><text x="60" y="110" text-anchor="middle" fill="#f4f6ff" font-size="12" font-weight="800" letter-spacing="2">REAL ESTATE</text>'),
      'Real estate logo design concept sample', 'Real estate logo design', 'Premium marks for property, architecture and interiors \u2014 hoarding to business card.',
      'Hi%20Natwar%2C%20I%20need%20a%20real%20estate%20logo.') +
    card('Concept sample', svg('<circle cx="60" cy="48" r="30" fill="none" stroke="url(#mg)" stroke-width="5"/><path d="M42 84c10-14 26-14 36 0" stroke="url(#mg)" stroke-width="5" fill="none" stroke-linecap="round"/><text x="60" y="108" text-anchor="middle" fill="#f4f6ff" font-size="13" font-weight="800" letter-spacing="3">SALON</text>'),
      'Salon and beauty logo design concept sample', 'Salon &amp; beauty logo design', 'Elegant identity for salons, spas and beauty brands \u2014 foil-print and social ready.',
      'Hi%20Natwar%2C%20I%20need%20a%20salon%20logo.') +
    card('Concept sample', '<div class="mem-bcard"><b>Your Brand</b><span>Business card \u00b7 print-ready</span></div>',
      'Business card design sample', 'Business card design', 'Print-ready business cards matched to your logo \u2014 front, back and QR options.',
      'Hi%20Natwar%2C%20I%20need%20business%20card%20design.') +
    card('Concept sample', '<div class="mem-brochure"><i></i><i></i><i></i></div>',
      'Brochure and pamphlet design sample', 'Brochure &amp; pamphlet design', 'Trifold brochures and pamphlets for schools, clinics, real estate and local services.',
      'Hi%20Natwar%2C%20I%20need%20a%20brochure%20%2F%20pamphlet%20design.') +
    '</div></div></section>';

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
    if (!document.querySelector('.mem-portfolio')) {
      var po = document.querySelector('.premium-offer');
      if (po) { var t4 = document.createElement('template'); t4.innerHTML = PORTFOLIO.trim(); po.parentNode.insertBefore(t4.content.firstChild, po.nextSibling); }
    }
    var nav = document.querySelector('.nav');
    if (nav && !nav.querySelector('.mem-nav-packages')) {
      var a = document.createElement('a'); a.className = 'nav__link mem-nav-packages'; a.href = '#premium-offer'; a.textContent = 'Packages';
      nav.insertBefore(a, nav.firstChild);
    }
    var brand = document.querySelector('.brand');
    if (brand && !brand.querySelector('.mem-brandname')) {
      var bn = document.createElement('span'); bn.className = 'mem-brandname';
      bn.innerHTML = 'Natwar Rathore<small>Creative World</small>'; brand.appendChild(bn);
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
