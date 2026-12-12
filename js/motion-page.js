(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const grid = $('#motion-grid');
  const search = $('#motion-search');
  const tagWrap = $('#motion-tags');
  const loadBtn = $('#motion-load');
  let items = [], filtered = [], shown = 12, tag = 'all';
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function renderTags() {
    const counts = {};
    items.forEach((x) => (x.tags || []).forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t);
    tagWrap.innerHTML = ['all', ...top].map((t) => `<button type="button" data-tag="${esc(t)}" class="${tag === t ? 'active' : ''}">${t === 'all' ? 'All stories' : esc(t)}</button>`).join('');
    tagWrap.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      tag = b.dataset.tag; shown = 12; renderTags(); filter();
    }));
  }

  function filter() {
    const q = (search.value || '').trim().toLowerCase();
    filtered = items.filter((x) => {
      if (tag !== 'all' && !(x.tags || []).includes(tag)) return false;
      if (!q) return true;
      return `${x.title} ${x.excerpt} ${x.author} ${(x.tags || []).join(' ')}`.toLowerCase().includes(q);
    });
    shown = 12;
    render();
  }

  function render() {
    const slice = filtered.slice(0, shown);
    grid.innerHTML = slice.map((x) => `<article class="motion-card">
      ${x.localImage ? `<img class="motion-card__img" src="${esc(x.localImage)}" alt="" loading="lazy" decoding="async" width="640" height="360" />` : ''}
      <div class="motion-card__body">
        <div class="motion-card__meta"><span>${esc(x.source)}</span><span>${esc(x.date)}</span><span>${esc(x.author)}</span></div>
        <h3 class="motion-card__title">${esc(x.title)}</h3>
        <p class="motion-card__excerpt">${esc(x.excerpt)}</p>
        <a class="motion-card__link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Read on Motionographer ↗</a>
      </div>
    </article>`).join('');
    loadBtn.hidden = shown >= filtered.length;
    loadBtn.textContent = `Load more stories (${filtered.length - shown} left)`;
    $('#motion-count').textContent = `${filtered.length} of ${items.length} stories · showing ${Math.min(shown, filtered.length)}`;
  }

  loadBtn.addEventListener('click', () => { shown += 24; render(); });
  let timer;
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(filter, 140); });
  $('#motion-year').textContent = String(new Date().getFullYear());

  fetch('/data/motion-signals.json', { cache: 'no-store' })
    .then((r) => r.json())
    .then((d) => { items = d.items || []; renderTags(); filter(); })
    .catch(() => { $('#motion-count').textContent = 'Digest data unavailable.'; });
})();
