/* Security regression tests: rate-limit guard + news link sanitising.
   Run: node apps/marketpulse-pro/security.test.mjs */
import assert from 'node:assert';
import { rateLimit } from '../../functions/api/_guard.js';
import { parseRss } from '../../functions/api/mp-news.js';

const req = (ip) => new Request('https://natwarrathore.in/api/x',
  { headers: { 'cf-connecting-ip': ip } });

let blocked = null;
for (let i = 0; i < 5; i++) blocked = rateLimit(req('1.2.3.4'), 'test-bucket', 3, 60000);
assert(blocked && blocked.status === 429, 'rate limit blocks over-limit IP');
assert.strictEqual(rateLimit(req('5.6.7.8'), 'test-bucket', 3, 60000), null,
  'different IP still allowed');
assert(blocked.headers.get('retry-after'), '429 carries Retry-After');

const items = parseRss('<rss><channel>' +
  '<item><title>Bad</title><link>javascript:alert(1)</link></item>' +
  '<item><title>Good</title><link>https://example.com/a</link></item>' +
  '<item><title>Http</title><link>http://example.com/b</link></item>' +
  '</channel></rss>');
assert.strictEqual(items[0].link, '#', 'javascript: link stripped');
assert.strictEqual(items[1].link, 'https://example.com/a', 'https link kept');
assert.strictEqual(items[2].link, 'http://example.com/b', 'plain http news link kept (Bing RSS uses http)');

console.log('Security tests PASS (rate limit + news link sanitising)');
