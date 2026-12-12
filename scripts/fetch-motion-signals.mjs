/* Fetch public Motionographer WP REST metadata (titles, excerpts, dates, images, links).
   No full article bodies are copied. Source attribution is preserved in every card. */
import { writeFileSync, mkdirSync } from 'node:fs';

const PAGES = 10;
const PER = 100;
const out = [];

const strip = (html) => String(html || '')
  .replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#8217;/g, "'").replace(/&#8216;/g, "'")
  .replace(/&#8220;|&#8221;/g, '"').replace(/&#8211;|&#8212;/g, '-')
  .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();

for (let page = 1; page <= PAGES; page++) {
  const url = `https://motionographer.com/wp-json/wp/v2/posts?per_page=${PER}&page=${page}&_embed&orderby=date&order=desc`;
  const res = await fetch(url, { headers: { 'user-agent': 'NatwarCreativeWorld/1.0 (public metadata digest)' } });
  if (!res.ok) { console.warn('page', page, 'failed', res.status); continue; }
  const posts = await res.json();
  if (!Array.isArray(posts)) break;
  for (const p of posts) {
    const media = p._embedded?.['wp:featuredmedia']?.[0];
    const author = p._embedded?.author?.[0]?.name || 'Motionographer';
    const terms = p._embedded?.['wp:term']?.flat?.() || [];
    const tags = terms.map((t) => t.name).filter((n) => n && !/^Uncategorized$/i.test(n)).slice(0, 3);
    out.push({
      id: `motion-${p.id}`,
      title: strip(p.title?.rendered),
      excerpt: strip(p.excerpt?.rendered).slice(0, 260),
      url: p.link,
      date: String(p.date || '').slice(0, 10),
      author,
      image: media?.media_details?.sizes?.medium_large?.source_url || media?.source_url || '',
      tags,
      source: 'Motionographer',
      sourceUrl: 'https://motionographer.com/',
    });
  }
  console.log('page', page, 'posts', posts.length);
}

const unique = [...new Map(out.map((x) => [x.id, x])).values()];
mkdirSync('data', { recursive: true });
writeFileSync('data/motion-signals.json', JSON.stringify({ generatedAt: new Date().toISOString(), count: unique.length, items: unique }, null, 2));
console.log('wrote', unique.length, 'items');
