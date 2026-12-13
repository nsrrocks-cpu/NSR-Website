/* Site FX layer — progressive enhancement only.
   Injects the art-direction teaser + discoverability links on the homepage,
   and reveals .fx-reveal blocks as they scroll into view. */
(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* ---------- discoverability: nav + signal ticker ---------- */
  function addNavLink() {
    const nav = document.querySelector('.nav-links');
    if (!nav || nav.querySelector('a[href="/frames/"]')) return;
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = '/frames/';
    a.setAttribute('data-nav', 'frames');
    a.innerHTML = '<span class="nav-num">07</span>Frames';
    li.appendChild(a);
    nav.appendChild(li);

    const drawer = document.querySelector('.drawer-links');
    if (drawer && !drawer.querySelector('a[href="/frames/"]')) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = '/frames/';
      link.innerHTML = '<span>07</span>Frames';
      item.appendChild(link);
      const cta = drawer.querySelector('.drawer-cta');
      if (cta && cta.closest('li')) cta.closest('li').before(item);
      else drawer.appendChild(item);
    }
  }

  function addTickerLink() {
    const row = document.querySelector('.signal-ticker__row--news');
    if (!row || row.querySelector('a[href="/frames/"]')) return;
    const a = document.createElement('a');
    a.className = 'signal-ticker__item';
    a.href = '/frames/';
    a.textContent = 'Art Directions ↗';
    row.appendChild(a);
  }

  /* ---------- homepage teaser ---------- */
  function addDirectionsTeaser() {
    const work = document.querySelector('#work');
    if (!work || document.querySelector('.fx-directions')) return;
    const cards = [
      {
        slug: 'liquid-chrome',
        img: '01-liquid-chrome',
        meta: 'Chrome / Iridescent',
        title: 'Liquid Chrome',
        alt: 'Molten chrome ribbons lit violet and acid green',
      },
      {
        slug: 'neon-monsoon',
        img: '02-neon-monsoon',
        meta: 'Night / Atmospheric',
        title: 'Neon Monsoon',
        alt: 'Rain-soaked neon street with reflected violet light',
      },
      {
        slug: 'terrain-wire',
        img: '06-terrain-wire',
        meta: '3D / Topographic',
        title: 'Terrain Wire',
        alt: 'Glowing topographic wireframe dunes',
      },
      {
        slug: 'portal',
        img: '08-portal',
        meta: 'Motion / Sci-fi',
        title: 'Event Horizon',
        alt: 'Glowing torus portal floating in a dark void',
      },
    ];
    const section = document.createElement('section');
    section.className = 'fx-directions';
    section.setAttribute('aria-labelledby', 'fx-directions-title');
    section.innerHTML = `
      <div class="wrap">
        <div class="fx-directions__head fx-reveal">
          <div>
            <span class="fx-directions__eyebrow">[ Art directions · 12 frames ]</span>
            <h2 id="fx-directions-title">Visual worlds, <span class="fx-gradient-text">not stock templates.</span></h2>
          </div>
          <p>Twelve original looks we build from — each one a palette, a light rig and a motion language. Pick a direction and we will take it to film, identity or campaign.</p>
        </div>
        <div class="fx-directions__grid">
          ${cards
            .map(
              (c, i) => `
            <a class="fx-dir-card fx-reveal" data-delay="${i + 1}" href="/frames/?art=${c.slug}">
              <span class="fx-dir-card__media">
                <img src="/media/art/${c.img}.webp" alt="${c.alt}" width="1280" height="800" loading="lazy" decoding="async">
              </span>
              <span class="fx-dir-card__body">
                <span class="fx-dir-card__meta">${c.meta}</span>
                <span class="fx-dir-card__title">${c.title}</span>
                <span class="fx-dir-card__cta">Open direction ↗</span>
              </span>
            </a>`
            )
            .join('')}
        </div>
      </div>`;
    work.insertAdjacentElement('afterend', section);
  }

  /* ---------- scroll reveal ---------- */
  function initReveal() {
    const items = Array.from(document.querySelectorAll('.fx-reveal'));
    if (!items.length) return;
    if (reduce || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    items.forEach((el) => io.observe(el));
  }

  /* ---------- subtle pointer tilt for opt-in elements ---------- */
  function initTilt() {
    if (reduce || !window.matchMedia('(pointer: fine)').matches) return;
    const targets = document.querySelectorAll('[data-fx-tilt]');
    targets.forEach((el) => {
      let raf = 0;
      const move = (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          el.style.setProperty('--fx-rx', `${(-py * 4).toFixed(2)}deg`);
          el.style.setProperty('--fx-ry', `${(px * 5).toFixed(2)}deg`);
        });
      };
      const leave = () => {
        cancelAnimationFrame(raf);
        el.style.removeProperty('--fx-rx');
        el.style.removeProperty('--fx-ry');
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
      el.addEventListener('blur', leave);
    });
  }

  function boot() {
    addNavLink();
    addTickerLink();
    addDirectionsTeaser();
    initReveal();
    initTilt();
    root.classList.add('fx-ready');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
