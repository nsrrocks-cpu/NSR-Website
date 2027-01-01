/* MEMORABLE hero guard: React hydration re-renders #root, so re-apply
   headline + ghost mark + rotating badge + marquee whenever wiped.
   Same proven pattern as home-premium.js / home-logos.js. */
(function () {
  var TITLE = 'Seen once.<br/>Never <em>forgotten.</em> <span class="mem-star" aria-hidden="true">✳</span>';
  var LEDE = 'Custom <strong>logo design from $99</strong> — 2–3 original concepts in <strong>24–48 hours</strong>, editable vector files you own 100%.';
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
    '<section class="mem-portfolio" id="portfolio" aria-label="Portfolio: logo, business card and brochure design samples"><div class="mem-portfolio__in">' +
    '<p class="po-eyebrow">Portfolio \u00b7 Concept samples</p>' +
    '<h2>Portfolio: designs clients <em>fall for at first sight</em></h2>' +
    '<p class="mem-portfolio__lede">Sample concepts showing the styles local businesses search for every day \u2014 caf\u00e9, clinic, real estate, salon, retail. Your logo is drawn from scratch for your brand, never copied from a sample. See <a href="/logo-design/">logo packages &amp; pricing</a>.</p>' +
    '<div class="mem-grid">' +
    card('Concept sample', '<img src="/media/portfolio-cafe-logo.svg" alt="Cafe logo branding mockup concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Caf\u00e9 logo design concept sample', 'Caf\u00e9 &amp; restaurant logo design', 'Warm, memorable marks for caf\u00e9s, bakeries and restaurants \u2014 signboard, cup and menu ready.',
      'Hi%20Natwar%2C%20I%20need%20a%20caf%C3%A9%20%2F%20restaurant%20logo.') +
    card('Concept sample', '<img src="/media/portfolio-clinic-logo.svg" alt="Dental clinic logo branding mockup concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Dental and medical clinic logo design concept sample', 'Clinic &amp; dental logo design', 'Trust-first identity for clinics, dentists and healthcare brands, in English or bilingual lockups.',
      'Hi%20Natwar%2C%20I%20need%20a%20clinic%20logo.') +
    card('Concept sample', '<img src="/media/portfolio-realestate-logo.svg" alt="Real estate logo branding mockup concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Real estate logo design concept sample', 'Real estate logo design', 'Premium marks for property, architecture and interiors \u2014 hoarding to business card.',
      'Hi%20Natwar%2C%20I%20need%20a%20real%20estate%20logo.') +
    card('Concept sample', '<img src="/media/portfolio-salon-logo.svg" alt="Salon logo branding mockup concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Salon and beauty logo design concept sample', 'Salon &amp; beauty logo design', 'Elegant identity for salons, spas and beauty brands \u2014 foil-print and social ready.',
      'Hi%20Natwar%2C%20I%20need%20a%20salon%20logo.') +
    card('Concept sample', '<img src="/media/portfolio-business-cards.svg" alt="Luxury business card design mockup concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Business card design sample', 'Business card design', 'Print-ready business cards matched to your logo \u2014 front, back and QR options.',
      'Hi%20Natwar%2C%20I%20need%20business%20card%20design.') +
    card('Concept sample', '<img src="/media/portfolio-brochure.svg" alt="Trifold brochure design mockup concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Brochure and pamphlet design sample', 'Brochure &amp; pamphlet design', 'Trifold brochures and pamphlets for schools, clinics, real estate and local services.',
      'Hi%20Natwar%2C%20I%20need%20a%20brochure%20%2F%20pamphlet%20design.') +
    card('Concept sample', '<img src="/media/portfolio-ai-3d.svg" alt="AI 3D logo visual concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'AI 3D logo visual concept sample', 'AI &amp; 3D logo visuals', 'Glossy 3D logo sculptures and product visuals for reels, intros and launch posts.',
      'Hi%20Natwar%2C%20I%20need%20AI%20%2F%203D%20logo%20visuals.') +
    card('Concept sample', '<img src="/media/portfolio-brand-identity.svg" alt="Complete brand identity stationery concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Brand identity stationery concept sample', 'Complete brand identity set', 'Logo, letterhead, envelope, business card and brand sheet \u2014 one system, every surface.',
      'Hi%20Natwar%2C%20I%20need%20a%20complete%20brand%20identity%20set.') +

    card('Graphic design', '<img src="/media/portfolio-ai-3d.svg" alt="Social media post design concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Social media post design sample', 'Social media post design', 'Instagram posts, carousels and festival creatives that stop the scroll.',
      'Hi%20Natwar%2C%20I%20need%20social%20media%20post%20design.') +
    card('Graphic design', '<img src="/media/portfolio-brochure.svg" alt="Flyer and poster design concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Flyer and poster design sample', 'Flyer &amp; poster design', 'Offer flyers, event posters and pamphlets, print-ready in any size.',
      'Hi%20Natwar%2C%20I%20need%20flyer%20%2F%20poster%20design.') +
    card('Graphic design', '<img src="/media/portfolio-brand-identity.svg" alt="Packaging design concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Packaging design sample', 'Packaging design', 'Boxes, labels and pouches that look premium on the shelf.',
      'Hi%20Natwar%2C%20I%20need%20packaging%20design.') +
    card('Graphic design', '<img src="/media/portfolio-cafe-logo.svg" alt="Restaurant menu design concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Menu design sample', 'Menu design', 'Caf\u00e9 and restaurant menus \u2014 printed, QR and WhatsApp versions.',
      'Hi%20Natwar%2C%20I%20need%20menu%20design.') +
    card('Graphic design', '<img src="/media/portfolio-realestate-logo.svg" alt="Banner and hoarding design concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Banner and hoarding design sample', 'Banner &amp; hoarding design', 'Shop banners, hoardings and standees readable from the road.',
      'Hi%20Natwar%2C%20I%20need%20banner%20%2F%20hoarding%20design.') +
    card('Graphic design', '<img src="/media/portfolio-business-cards.svg" alt="Presentation and thumbnail design concept sample" width="800" height="590" loading="lazy" decoding="async"/>',
      'Presentation and thumbnail design sample', 'Presentation &amp; thumbnail design', 'Pitch decks, company profiles and YouTube thumbnails that get clicks.',
      'Hi%20Natwar%2C%20I%20need%20presentation%20%2F%20thumbnail%20design.') +
    '</div><p class="mem-portfolio__cta"><a href="https://wa.me/919241111191?text=Hi%20Natwar%2C%20I%20saw%20your%20portfolio.%20I%20need%20a%20logo%20%2F%20design.%20My%20business%20is%3A%20" target="_blank" rel="noopener noreferrer">Pasand aaya? WhatsApp par apna design shuru karein \u2192</a></p></div></section>';

  function initParticles(hero) {
    var canvas = document.createElement('canvas');
    canvas.className = 'mem-canvas mem-canvas--fixed'; canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var COLORS = ['#1d80c3', '#6a18f6', '#a3199a', '#8a4dff', '#c94bb8'];
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W = 0, H = 0, pts = [], raf = 0, running = false, visible = true;
    var pointer = { x: -9999, y: -9999, active: false };
    function resize() {
      var r = {width:window.innerWidth,height:window.innerHeight};
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.max(22, Math.min(window.innerWidth<820?42:80, Math.round(W * H / 20000)));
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
          p.vx *= .985; p.vy *= .985;
          if (Math.abs(p.vx) < .06) p.vx += (Math.random() - .5) * .04;
          if (Math.abs(p.vy) < .06) p.vy += (Math.random() - .5) * .04;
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
    var linger = 0;
    function setPointer(e) {
      var src = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
      if (typeof src.clientX !== 'number') return;
      pointer.x = src.clientX; pointer.y = src.clientY; pointer.active = true;
      clearTimeout(linger);
      if (reduced) draw(0); else start();
    }
    function burst(e) {
      setPointer(e);
      /* phone tap: scatter nearby particles so the touch is clearly visible */
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], dx = p.x - pointer.x, dy = p.y - pointer.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (d < 220) { p.vx += dx / d * 1.8; p.vy += dy / d * 1.8; }
      }
    }
    function release() {
      /* keep the glow alive briefly after finger lifts, else touch effect is invisible */
      clearTimeout(linger);
      linger = setTimeout(function () { pointer.active = false; pointer.x = pointer.y = -9999; }, 1100);
    }
    window.addEventListener('pointermove', setPointer, { passive: true });
    window.addEventListener('pointerdown', burst, { passive: true });
    window.addEventListener('pointerup', release, { passive: true });
    window.addEventListener('pointercancel', release, { passive: true });
    window.addEventListener('touchstart', burst, { passive: true });
    window.addEventListener('touchmove', setPointer, { passive: true });
    window.addEventListener('touchend', function (e) { setPointer(e); release(); }, { passive: true });
    window.addEventListener('touchcancel', release, { passive: true });
    document.addEventListener('pointerleave', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      pointer.active = false; pointer.x = pointer.y = -9999;
    });
visible = true;
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(resize, 180); }, { passive: true });
    resize(); start();
  }


  /* ---- v4: footer, work filter/cards, sticky CTA, reveal ---- */
  var FOOTER =
    '<div class="mem-foot"><div class="mem-foot__top">' +
    '<div><div class="mem-foot__brand"><img src="/media/nr-logo-sm.webp" alt="Natwar Rathore Creative World logo"/><span class="mem-foot__name"><b>Natwar Rathore</b><small>Creative World</small></span></div>' +
    '<p class="mem-foot__blurb">Logo &amp; brand identity first — custom logos, business cards and brochures for clinics, caf\u00e9s, retailers and startups worldwide. Concepts in 24\u201348 hours, files you own 100%.</p>' +
    '<span class="mem-foot__badge">Logo design from $99 \u00b7 24\u201348h concepts</span></div>' +
    '<div><h4>Services</h4><div class="mem-foot__links">' +
    '<a href="/logo-design/">Logo design</a><a href="/business-card/">Business card design</a><a href="/brochure/">Brochure &amp; pamphlet design</a><a href="/video-editing/">Video editing</a></div></div>' +
    '<div><h4>Packages</h4><div class="mem-foot__links">' +
    '<a href="/logo-design/#brief-builder">Starter Logo \u00b7 $99</a><a href="/logo-design/#brief-builder">Brand Identity \u00b7 $249</a><a href="/logo-design/#brief-builder">Complete + Bilingual \u00b7 $499</a><a href="#work">Selected work</a><a href="#faq">FAQ</a></div></div>' +
    '<div><h4>Start your logo</h4>' +
    '<div class="mem-foot__links"><a href="tel:+919241111191">Call the studio</a><a href="mailto:nsrrocks@gmail.com">nsrrocks@gmail.com</a></div></div>' +
    '</div><div class="mem-foot__bottom"><span>\u00a9 2027 Natwar Rathore Creative World. All rights reserved.</span>' +
    '<span>Seen once. Never forgotten.</span><span><a href="/privacy/">Privacy</a> \u00b7 <a href="/sitemap.xml">Sitemap</a></span></div></div>';

  var WORK_FIX = {
    'Fast Feed': {img:'/media/pf-reels-800.webp', title:'Social reels viewers finish \u2014 and share', meta:'Reels \u00b7 9:16 \u00b7 Hook-led editing for retention', cat:'reels', action:'Get reels like this'},
    'Zuflo': {img:'/media/portfolio-brand-identity.svg', title:'Zuflo launch film \u2014 logo reveal &amp; motion', meta:'Video \u00b7 Launch film \u00b7 Logo reveal, titles &amp; motion', cat:'reels', action:'Get a launch film like this'},
    'Fabricare': {img:'/media/pf-video-editing-800.webp', title:'Fabricare product films that stop the scroll', meta:'Video \u00b7 Product film \u00b7 Launch assets in days', cat:'reels', action:'Get product films like this'},
    'Healthcare Engine': {cat:'reels'},
    'SVHSPL': {cat:'reels', title:'Social reels series for a seed brand', meta:'Reels \u00b7 9:16 \u00b7 Campaign reels for brand visibility', img:'/media/social-reels.webp', action:'Get reels like this'},
    'Distil': {img:'/media/portfolio-business-cards.svg', cat:'brand', action:'Get a social kit like this'}
  };
  function aiCard(no, label, h, p, img) {
    return '<article class="plate plate--half mem-ai-card" data-cat="ai3d" data-reveal="true">' +
      '<div class="plate__media">' +
      '<img src="' + img + '" alt="' + label + '" width="800" height="590" loading="lazy" decoding="async"/></div>' +
      '<div class="plate__body"><p class="plate__client">Concept sample</p><h3 class="plate__title">' + h + '</h3>' +
      '<p class="plate__meta">' + p + '</p>' +
      '<a class="plate__action" href="https://wa.me/919241111191?text=Hi%20Natwar%2C%20I%20need%20AI%20%2F%203D%20product%20visuals." target="_blank" rel="noopener noreferrer" style="text-decoration:none">Get AI / 3D visuals \u2192</a></div></article>';
  }
  function fixWork() {
    var wh = document.querySelector('#work .section-head__title');
    if (wh) wh.textContent = 'Work that gets remembered';
    var wl = document.querySelector('#work .section-head__lede');
    if (wl) wl.textContent = 'Logos, films and reels made to be seen once \u2014 and never forgotten. Filter by the outcome you need.';
    var grid = document.querySelector('.work-grid');
    if (!grid) return;
    var cards = grid.querySelectorAll('.plate');
    var seenClient = {};
    cards.forEach(function (c, idx) {
      var client = (c.querySelector('.plate__client') || {}).textContent || '';
      var no = (c.querySelector('.plate__no') || {}).textContent || '';
      var meta = (c.querySelector('.plate__meta') || {}).textContent || '';
      seenClient[client.trim()] = (seenClient[client.trim()] || 0) + 1;
      var fix = seenClient[client.trim()] === 1 ? (WORK_FIX[client.trim() + '|' + no.trim()] || WORK_FIX[client.trim()]) : null;
      if (/YouTube/.test(meta)) c.dataset.cat = 'reels';
      else if (fix && fix.cat) c.dataset.cat = fix.cat;
      else if (!c.dataset.cat) c.dataset.cat = 'brand';
      if (fix && c.dataset.memfix !== '1') {
        if (fix.title) c.querySelector('.plate__title').innerHTML = fix.title;
        if (fix.meta) c.querySelector('.plate__meta').innerHTML = fix.meta;
        var act = c.querySelector('.plate__action');
        if (act && fix.action) act.childNodes[0].textContent = fix.action + ' ';
        var img = c.querySelector('img');
        if (img && fix.img) { img.src = fix.img; img.removeAttribute('srcset'); }
        if (img && fix.title) img.alt = client.trim() + ' \u2014 ' + fix.title.replace(/&amp;/g, '&');
        c.dataset.memfix = '1';
      }
      var im = c.querySelector('img'); if (im) { im.loading = 'eager'; im.onerror = function(){ if (im.src.indexOf('cw_reels')<0) im.src='/media/cw_reels-800.jpg'; }; }
      if (idx === 0) { c.classList.remove('mem-hide'); c.classList.add('aw-in'); c.style.opacity='1'; c.style.transform='none'; }
    });
    if (!grid.querySelector('.mem-ai-card')) {
      var t = document.createElement('template');
      t.innerHTML =
        aiCard('09', 'AI 3D product visual concept sample', 'AI &amp; 3D product visuals that sell the shine',
          'AI &amp; 3D \u00b7 Product renders \u00b7 Concept sample \u2014 made for your product',
          '/media/portfolio-ai-3d.svg') +
        aiCard('10', '3D logo animation concept sample', '3D logo animation for reels &amp; intros',
          'AI &amp; 3D \u00b7 Animated logo intro \u00b7 Concept sample',
          '/media/portfolio-brand-identity.svg');
      while (t.content.firstChild) grid.appendChild(t.content.firstChild);
    }
    bindCardOpen(grid);
    var filters = document.querySelectorAll('.filters .filter');
    filters.forEach(function (btn) {
      if (btn.dataset.memfilter === '1') return;
      btn.dataset.memfilter = '1';
      btn.addEventListener('click', function () {
        var label = btn.textContent.trim();
        var cat = label === 'All work' ? 'all' : label === 'Ad films' ? 'adfilms' :
          label === 'Brand identity' ? 'brand' : label === 'Reels & YouTube' ? 'reels' : 'ai3d';
        filters.forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
        grid.querySelectorAll('.plate').forEach(function (c) {
          var show = cat === 'all' || c.dataset.cat === cat ||
            (cat === 'adfilms' && c.dataset.cat === 'reels' && /Fast Feed|Zuflo/.test(c.textContent));
          c.classList.toggle('mem-hide', !show);
          if (show) { c.style.opacity = '1'; c.style.transform = 'none'; }
        });
      }, true);
    });
  }

  function openCard(c) {
    var img = c.querySelector('img');
    var title = (c.querySelector('.plate__title')||{}).textContent || '';
    var client = (c.querySelector('.plate__client')||{}).textContent || '';
    var meta = (c.querySelector('.plate__meta')||{}).textContent || '';
    var old = document.querySelector('.mem-lightbox'); if (old) old.remove();
    var box = document.createElement('div'); box.className = 'mem-lightbox';
    box.setAttribute('role','dialog'); box.setAttribute('aria-modal','true'); box.setAttribute('aria-label', title);
    var isReel = c.dataset.cat === 'reels';
    box.innerHTML = '<div class="mem-lightbox__backdrop"></div><div class="mem-lightbox__card">' +
      '<button type="button" class="mem-lightbox__close" aria-label="Close">\u2715</button>' +
      (isReel ? '<video class="mem-lightbox__media" src="/media/hero-ai-designer.mp4" poster="' + (img?img.src:'') + '" autoplay muted loop playsinline controls></video>'
              : '<img class="mem-lightbox__media" src="' + (img?img.src:'') + '" alt="' + title.replace(/"/g,'') + '"/>') +
      '<p class="mem-lightbox__client">' + client + '</p><h3>' + title + '</h3><p>' + meta + '</p>' +
      '<a class="mem-lightbox__cta" target="_blank" rel="noopener noreferrer" href="https://wa.me/919241111191?text=' +
      encodeURIComponent('Hi Natwar, I want work like this: ' + client + ' — ' + title) + '">Get work like this on WhatsApp \u2192</a></div>';
    document.body.appendChild(box);
    document.body.style.overflow = 'hidden';
    function close(){ box.remove(); document.body.style.overflow=''; document.removeEventListener('keydown', onKey); }
    function onKey(e){ if (e.key === 'Escape') close(); }
    box.querySelector('.mem-lightbox__close').addEventListener('click', close);
    box.querySelector('.mem-lightbox__backdrop').addEventListener('click', close);
    document.addEventListener('keydown', onKey);
  }
  function bindCardOpen(grid) {
    grid.querySelectorAll('.plate').forEach(function (c) {
      if (c.dataset.memopen === '1') return; c.dataset.memopen = '1';
      c.style.cursor = 'pointer';
      c.addEventListener('click', function (e) {
        if (e.target.closest('a')) return;
        e.preventDefault(); e.stopPropagation(); openCard(c);
      }, true);
    });
  }
  function fixJournal() {
    var grid = document.querySelector('.journal__grid');
    if (!grid || grid.classList.contains('mem-journal-infinite')) return;
    var cards = grid.querySelectorAll('.journal__card');
    if (!cards.length) return;
    grid.dataset.memJournal = 'infinite5';
    var DATA = [{"id": "dental-and-medical-clinic-logo-design-patient-trust-guide", "t": "Dental Clinic Logo Design: Build Patient Trust & More Bookings", "img": "/media/pixabay/clinic-1.svg?v=20270101px1", "x": "How clinics build a calm, authoritative identity from signboard to patient portal."}, {"id": "bakery-and-coffee-shop-brand-identity-cups-windows-guide", "t": "Coffee Shop Logo & Bakery Branding: Cups, Packaging & Signage", "img": "/media/pixabay/cafe-1.svg?v=20270101px1", "x": "Cup stamps, window type and warm packaging that make a cafe memorable."}, {"id": "hair-salon-and-medspa-brand-identity-monograms-foil-guide", "t": "Hair Salon Logo Design & Medspa Branding Guide", "img": "/media/pixabay/salon-1.svg?v=20270101px1", "x": "Elegant monograms and foil prints that turn first visits into regulars."}, {"id": "real-estate-and-architecture-firm-branding-hoardings-brochures", "t": "Real Estate Logo Design & Branding for Builders and Brokers", "img": "/media/pixabay/realestate-1.svg?v=20270101px1", "x": "Hoardings, brochures and property marks that sell site visits."}, {"id": "law-firm-and-accounting-practice-logo-design-authority-type", "t": "Law Firm Logo Design: Authority Branding for Lawyers & CPAs", "img": "/media/pixabay/law-1.svg?v=20270101px1", "x": "Calm serif wordmarks and executive stationery that convert retainers."}, {"id": "b2b-and-saas-startup-wordmarks-favicon-legibility-dark-mode", "t": "SaaS Logo Design: Wordmarks, Favicons & Dark-Mode Branding", "img": "/media/pixabay/office-1.svg?v=20270101px1", "x": "Geometric icons that stay crisp at 16px, in light and dark UI."}, {"id": "restaurant-menu-and-takeaway-packaging-design-repeat-orders", "t": "Restaurant Menu & Packaging Design That Gets Repeat Orders", "img": "/media/pixabay/restaurant-1.svg?v=20270101px1", "x": "Menus and takeaway boxes that turn delivery orders into direct traffic."}, {"id": "gym-and-pilates-studio-logo-systems-apparel-wall-stencils", "t": "Gym Logo Design: Fitness Branding, Apparel & Wall Graphics", "img": "/media/pixabay/gym-1.svg?v=20270101px1", "x": "Merchandise, wall stencils and apparel systems for fitness studios."}, {"id": "retail-and-d2c-packaging-labels-crowded-shelves-unboxing", "t": "Packaging Label Design for Retail & D2C Brands", "img": "/media/pixabay/packaging-1.svg?v=20270101px1", "x": "Labels that sell on crowded shelves and in unboxing reels."}, {"id": "boutique-hotel-and-venue-local-seo-photography-schema-direct-bookings", "t": "Boutique Hotel Branding & Local SEO for Direct Bookings", "img": "/media/pixabay/hotel-1.svg?v=20270101px1", "x": "Photography, schema and pages that bring direct bookings."}, {"id": "local-coaching-and-training-academy-marketing-guides-signage", "t": "Coaching Institute Logo, Brochure & Signage Design", "img": "/media/pixabay/education-1.svg?v=20270101px1", "x": "Course brochures and signage that fill enquiry desks."}, {"id": "auto-detailing-and-workshop-branding-bay-signage-fleet-badges", "t": "Auto Detailing Logo & Workshop Branding Guide", "img": "/media/pixabay/auto-1.svg?v=20270101px1", "x": "Bay signage, fleet badges and Google profile photos that ring phones."}];
    var tpl = cards[cards.length - 1];
    DATA.forEach(function (d, i) {
      var card = cards[i];
      if (!card) { card = tpl.cloneNode(true); card.classList.remove('journal__card--lead'); grid.appendChild(card); }
      card.querySelectorAll('a[href*="?article="]').forEach(function (a) { a.href = '/blog/?article=' + d.id; });
      var media = card.querySelector('.journal__media');
      if (media) media.setAttribute('aria-label', 'Read ' + d.t);
      var img = card.querySelector('img');
      if (img) { img.src = d.img; img.removeAttribute('srcset'); img.removeAttribute('data-blog-alt-src'); img.alt = d.t + ' — logo design guide, photo from Pixabay'; img.loading = i < 2 ? 'eager' : 'lazy'; }
      var title = card.querySelector('.journal__title a');
      if (title) title.textContent = d.t;
      var ex = card.querySelector('.journal__excerpt');
      if (ex) ex.textContent = d.x;
    });
    /* infinite scroll: top row 5 blogs, bottom row rest, seamless loop */
    var all = Array.prototype.slice.call(grid.querySelectorAll('.journal__card')).slice(0, DATA.length);
    grid.innerHTML = '';
    grid.classList.add('mem-journal-infinite');
    [all.slice(0, 5), all.slice(5)].forEach(function (rowCards, r) {
      var row = document.createElement('div'); row.className = 'mem-journal-row';
      var track = document.createElement('div'); track.className = 'mem-journal-track' + (r ? ' mem-journal-track--rev' : '');
      rowCards.forEach(function (c) { track.appendChild(c); });
      rowCards.forEach(function (c) {
        var clone = c.cloneNode(true); clone.setAttribute('aria-hidden','true');
        clone.querySelectorAll('a').forEach(function (a) { a.setAttribute('tabindex','-1'); });
        track.appendChild(clone);
      });
      row.appendChild(track); grid.appendChild(row);
    });
  }
  function fixFooter() {
    var f = document.querySelector('.site-footer');
    if (f && !f.querySelector('.mem-foot')) f.innerHTML = FOOTER;
    var secs = document.querySelectorAll('section[aria-label="Video editing services"]');
    secs.forEach(function (sec) {
      sec.classList.add('mem-video-sec');
      if (f && sec.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_PRECEDING) f.parentNode.insertBefore(sec, f);
    });
    if (!document.querySelector('.mem-sticky-cta')) {
      var a = document.createElement('a');
      a.className = 'mem-sticky-cta';
      a.href = 'https://wa.me/919241111191?text=Hi%20Natwar%2C%20I%20need%20a%20logo.%20My%20business%20is%3A%20';
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = 'Get my logo quote \u2192';
      document.body.appendChild(a);
      var onScroll = function () { a.classList.toggle('show', window.scrollY > 700); };
      window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    }
    if ('IntersectionObserver' in window && !window.__memReveal) {
      window.__memReveal = true;
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
      }, { threshold: .12 });
      document.querySelectorAll('.mem-portfolio,.mem-proof,.mem-video-sec,.site-footer').forEach(function (el) {
        el.classList.add('mem-reveal'); io.observe(el);
      });
    }
  }

  function apply() {
    var hero = document.querySelector('.hero');
    if (!hero) return false;
    var title = hero.querySelector('.hero__title');
    if (title && title.textContent.indexOf('Seen once') < 0) { title.innerHTML = TITLE; title.dataset.mem = '1'; }
    var lede = hero.querySelector('.hero__lede');
    if (lede && lede.textContent.trim().length > 170) { lede.innerHTML = LEDE; lede.dataset.mem = '1'; }
    var oldGhost = hero.querySelector('.mem-ghost');
    if (oldGhost) oldGhost.remove();
    if (!document.querySelector('.mem-canvas--fixed')) initParticles(hero);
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
      nav.insertBefore(a, nav.firstChild); var p=document.createElement('a'); p.className='nav__link mem-nav-portfolio'; p.href='#portfolio'; p.textContent='Portfolio'; nav.insertBefore(p, a.nextSibling);
    }
    var brand = document.querySelector('.brand');
    if (brand && !brand.querySelector('.mem-brandname')) {
      var bn = document.createElement('span'); bn.className = 'mem-brandname';
      bn.innerHTML = 'Natwar Rathore<small>Creative World</small>'; brand.appendChild(bn);
    }
    var bg = hero.querySelector('.hero__bg');
    if (bg) {
      var v = bg.querySelector('video');
      if (!v) {
        v = document.createElement('video');
        v.className = 'mem-hero-video'; v.muted = true; v.loop = true; v.playsInline = true;
        v.setAttribute('playsinline',''); v.setAttribute('aria-hidden','true');
        v.poster = '/media/hero-poster-800.webp';
        v.src = '/media/hero-ai-designer.mp4';
        bg.insertBefore(v, bg.firstChild);
      }
      var him = bg.querySelector('img'); if (him) him.remove();
      v.muted = true; v.loop = true;
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(function(){});
    }
    var tick = document.querySelector('.ticker--clients .ticker__track');
    if (tick && !tick.dataset.mem) {
      tick.dataset.mem = '1';
      var brands = ['Fast Feed','Zuflo','Fabricare','Healthcare Engine','SVHSPL','Distil','Aura Labs','Away Studio','Blossom','Body Fit','Brisbane OT','Carbon','Cenetric','Delaware Blu','Dolphin Boats','Eclatant','Frontline','Graces','Holochain','Lakeshore','Limitless Volume','Looom','Osom','Phoenixx','Saiko','Scandibuild','Silva Hunt','Trace','Valosa','Viceroy','Zlide On'];
      var star = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 0l1.4 3.6L10 5 6.4 6.4 5 10 3.6 6.4 0 5l3.6-1.4z" fill="currentColor"></path></svg>';
      var grp = brands.map(function(b){ return '<span class="ticker__item">' + b + star + '</span>'; }).join('');
      tick.innerHTML = '<div class="ticker__group">' + grp + '</div><div class="ticker__group" aria-hidden="true">' + grp + '</div>';
    }
    var clients = hero.querySelector('.hero__clients');
    if (clients && !clients.dataset.mem) { clients.dataset.mem='1'; clients.textContent = 'Trusted by 140+ projects · Fast Feed · Zuflo · Fabricare · Healthcare Engine · SVHSPL · Distil + more'; }
    fixWork(); fixJournal(); fixFooter();
    return true;
  }
  function boot() {
    apply();
    /* Persistent + throttled: React re-renders can land minutes later
       (theme/filter/scroll) and wipe hero video, journal rows and
       lightbox listeners; keep restoring, one pass per frame max. */
    var pending = false;
    var mo = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; apply(); });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    var tries = 0;
    var timer = setInterval(function () {
      apply();
      if (++tries > 40) clearInterval(timer);
    }, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
