/* Frames — filters, deep links, and the direction lightbox. */
(() => {
  'use strict';

  const DATA = {
    'liquid-chrome': {
      no: '01',
      title: 'Liquid Chrome',
      meta: 'Chrome / Iridescent',
      desc: 'Molten chrome caught mid-bloom. A high-contrast metal world for launches, tech products and anything that needs to feel engineered rather than decorated. Best used with short, specular motion and tight type.',
      palette: [
        ['Violet', 'c-violet'],
        ['Acid', 'c-acid'],
        ['Cyan', 'c-cyan'],
      ],
    },
    'neon-monsoon': {
      no: '02',
      title: 'Neon Monsoon',
      meta: 'Light / Film',
      desc: 'A rain-soaked night street lit by reflected neon. Heavy atmosphere, shallow focus and a documentary frame — built for films, fashion and city-rooted brands that want mood before message.',
      palette: [
        ['Violet', 'c-violet'],
        ['Cyan', 'c-cyan'],
        ['Ember', 'c-ember'],
      ],
    },
    'solar-dust': {
      no: '03',
      title: 'Solar Dust',
      meta: 'Light / Warm',
      desc: 'Golden particles suspended in darkness. A warm, premium minimal world for skincare, jewellery, hospitality and founder-led brands that need calm confidence instead of noise.',
      palette: [
        ['Gold', 'c-gold'],
        ['Ember', 'c-ember'],
        ['Pearl', 'c-pearl'],
      ],
    },
    'glass-typology': {
      no: '04',
      title: 'Glass Typology',
      meta: 'Type / Glass',
      desc: 'Frosted slabs, hard edges and caustic colour. An architectural system for SaaS, property and design-led products — pairs especially well with oversized type and generous negative space.',
      palette: [
        ['Violet', 'c-violet'],
        ['Cyan', 'c-cyan'],
        ['Pearl', 'c-pearl'],
      ],
    },
    'ink-bloom': {
      no: '05',
      title: 'Ink Bloom',
      meta: 'Organic / Motion',
      desc: 'Ink expanding in dark water, lit from inside. A living, unforced texture for culture, wellness and editorial brands — use it where the motion should feel discovered rather than designed.',
      palette: [
        ['Acid', 'c-acid'],
        ['Violet', 'c-violet'],
        ['Void', 'c-void'],
      ],
    },
    'terrain-wire': {
      no: '06',
      title: 'Terrain Wire',
      meta: 'Terrain / 3D',
      desc: 'A landscape reduced to luminous contour lines. Data, mapping and depth without a literal dashboard — the right frame for logistics, climate, finance and technical products.',
      palette: [
        ['Violet', 'c-violet'],
        ['Acid', 'c-acid'],
        ['Void', 'c-void'],
      ],
    },
    'chromatic-silk': {
      no: '07',
      title: 'Chromatic Silk',
      meta: 'Motion / Fabric',
      desc: 'Sculptural fabric shifting through violet, cyan and acid. A tactile, slow-motion world for beauty, fashion and premium retail — make the material the hero and keep type quiet.',
      palette: [
        ['Violet', 'c-violet'],
        ['Acid', 'c-acid'],
        ['Pearl', 'c-pearl'],
      ],
    },
    portal: {
      no: '08',
      title: 'Event Horizon',
      meta: 'Motion / Sci-fi',
      desc: 'A lit threshold floating in a black room. Cinematic and directional — built for launches, gaming, AI products and any story that is explicitly about crossing into something new.',
      palette: [
        ['Violet', 'c-violet'],
        ['Acid', 'c-acid'],
        ['Void', 'c-void'],
      ],
    },
    'halftone-aurora': {
      no: '09',
      title: 'Halftone Aurora',
      meta: 'Type / Print',
      desc: 'A printed dot field behaving like light. A bridge between editorial print and screen for media, publishing and culture brands — strong behind large headlines and end cards.',
      palette: [
        ['Violet', 'c-violet'],
        ['Acid', 'c-acid'],
        ['Pearl', 'c-pearl'],
      ],
    },
    'prism-bars': {
      no: '10',
      title: 'Prism Bars',
      meta: 'Type / Gradient',
      desc: 'Hard diagonal bars splitting violet, cyan and acid. A bold graphic system for sport, music and events — built to work as a poster, a lower third or a full-bleed hero.',
      palette: [
        ['Violet', 'c-violet'],
        ['Cyan', 'c-cyan'],
        ['Acid', 'c-acid'],
      ],
    },
    'orbital-chant': {
      no: '11',
      title: 'Orbital Chant',
      meta: '3D / Orbit',
      desc: 'Precise rings around a dark centre. A restrained 3D language for audio, fintech and research brands — implies systems, cycles and accuracy without a single diagram.',
      palette: [
        ['Violet', 'c-violet'],
        ['Acid', 'c-acid'],
        ['Pearl', 'c-pearl'],
      ],
    },
    'ember-grid': {
      no: '12',
      title: 'Ember Grid',
      meta: 'Terrain / Warm',
      desc: 'A perspective grid receding into heat. Retro-futurist and warm for automotive, nightlife and live events — the frame to use when the message is momentum.',
      palette: [
        ['Ember', 'c-ember'],
        ['Gold', 'c-gold'],
        ['Void', 'c-void'],
      ],
    },
  };

  const grid = document.getElementById('fr-grid');
  const filters = document.getElementById('fr-filters');
  const empty = document.getElementById('fr-empty');
  const dialog = document.getElementById('fr-lightbox');
  const lbImg = document.getElementById('fr-lb-img');
  const lbTitle = document.getElementById('fr-lb-title');
  const lbMeta = document.getElementById('fr-lb-meta');
  const lbDesc = document.getElementById('fr-lb-desc');
  const lbPalette = document.getElementById('fr-lb-palette');
  const lbCta = document.getElementById('fr-lb-cta');
  const tiles = Array.from(document.querySelectorAll('.fr-tile'));
  const lbClose = document.getElementById('fr-lb-close');
  const lbBack = document.getElementById('fr-lb-back');
  let lastTrigger = null;

  /* ---------- filters ---------- */
  function applyFilter(name) {
    let shown = 0;
    tiles.forEach((tile) => {
      const tags = (tile.dataset.tags || '').split(/\s+/);
      const match = name === 'all' || tags.includes(name);
      tile.hidden = !match;
      if (match) shown += 1;
    });
    empty.hidden = shown !== 0;
    filters.querySelectorAll('button').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.filter === name));
    });
  }

  filters.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-filter]');
    if (!btn) return;
    applyFilter(btn.dataset.filter);
  });

  /* ---------- lightbox ---------- */
  function openArt(slug, trigger) {
    const art = DATA[slug];
    if (!art) return;
    lastTrigger = trigger || null;
    lbImg.src = `/media/art/${art.no}-${slug}.webp?v=20261220f`;
    lbImg.alt = `${art.title} — ${art.meta} art direction`;
    lbTitle.textContent = art.title;
    lbMeta.textContent = `Direction ${art.no} · ${art.meta}`;
    lbDesc.textContent = art.desc;
    lbPalette.innerHTML = art.palette
      .map(([label, cls]) => `<li><span class="${cls}" aria-hidden="true"></span>${label}</li>`)
      .join('');
    lbCta.href =
      'https://wa.me/919241111191?text=' +
      encodeURIComponent(
        `Hi Natwar, I like the "${art.title}" direction from your Frames library. Can we build something in that world for my brand?`
      );
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    document.body.classList.add('fr-locked');
    if (history.replaceState) {
      try {
        history.replaceState(null, '', `${location.pathname}?art=${slug}`);
      } catch (_) {}
    }
  }

  function closeArt() {
    if (dialog.open) dialog.close();
    else dialog.removeAttribute('open');
    document.body.classList.remove('fr-locked');
    if (history.replaceState) {
      try {
        history.replaceState(null, '', location.pathname);
      } catch (_) {}
    }
    if (lastTrigger) lastTrigger.focus();
  }

  tiles.forEach((tile) => {
    tile.addEventListener('click', () => openArt(tile.dataset.art, tile));
  });

  lbClose.addEventListener('click', closeArt);
  lbBack.addEventListener('click', closeArt);
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeArt();
  });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('fr-locked');
    if (history.replaceState && location.search.includes('art=')) {
      try { history.replaceState(null, '', location.pathname); } catch (_) {}
    }
    if (lastTrigger) lastTrigger.focus();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) closeArt();
  });

  /* deep link: /frames/?art=portal */
  const wanted = new URLSearchParams(location.search).get('art');
  if (wanted) {
    const tile = tiles.find((t) => t.dataset.art === wanted);
    if (tile) {
      applyFilter('all');
      setTimeout(() => openArt(wanted, tile), 120);
    }
  }

  /* ---------- theme ---------- */
  const themeBtn = document.getElementById('fr-theme');
  function syncTheme() {
    const light = document.documentElement.getAttribute('data-theme') === 'light';
    themeBtn.setAttribute('aria-pressed', String(light));
    themeBtn.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
  }
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    document.querySelector('meta[name="theme-color"]').setAttribute('content', next === 'light' ? '#f6f5f0' : '#07090a');
    try {
      localStorage.setItem('nrcw-theme', next);
    } catch (_) {}
    syncTheme();
  });
  syncTheme();

  const year = document.getElementById('fr-year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
