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

  function apply() {
    var hero = document.querySelector('.hero');
    if (!hero) return false;
    var title = hero.querySelector('.hero__title');
    if (title && title.dataset.mem !== '1') { title.innerHTML = TITLE; title.dataset.mem = '1'; }
    var lede = hero.querySelector('.hero__lede');
    if (lede && lede.dataset.mem !== '1') { lede.innerHTML = LEDE; lede.dataset.mem = '1'; }
    if (!hero.querySelector('.mem-ghost')) {
      var ghost = document.createElement('div');
      ghost.className = 'mem-ghost'; ghost.setAttribute('aria-hidden', 'true');
      ghost.textContent = 'NR';
      hero.insertBefore(ghost, hero.firstChild);
    }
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
