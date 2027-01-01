# MarketPulse background learning Worker + security setup

**Status: code taiyaar hai, deploy NAHI hua hai.** Merge karne se kuch bhi
live nahi hota. Neeche ke steps aapko apne Cloudflare account me ek baar
karne hain, tabhi page/link band hone par bhi server-side learning chalegi.
Tab tak page khulne par catch-up learning (PR #14) pehle ki tarah kaam
karti rahegi — is folder se usme koi badlaav nahi hua hai.

---

## Pehle ye samjho: kya badla, kya asar padega (security fix)

`functions/api/mp-ai.js` me ek Telegraph token code ke andar hardcode tha,
aur repo public hai — matlab wo token **compromised maana jayega**. Ab:

- Token code se hata diya gaya hai. Ab token sirf Cloudflare ke
  **environment secret** `MP_TELEGRAPH_TOKEN` se aayega, ya phir KV binding
  `MP_AI_KV` use hogi (recommended).
- **Live asar (important):** abhi site par KV bound nahi hai, isliye jab tak
  aap neeche Step 1 (KV) ya Step 2 (naya token secret) nahi karte,
  **server par nayi learning save hona ruk jayega**. Page, signals, alerts
  sab pehle jaise chalenge. Purani server memory abhi bhi **read-only**
  mode me dikhegi (endpoint `storage: "telegraph-readonly"` aur warning
  dega). Browser ke andar local learning + link dobara khulne par catch-up
  learning chalti rahegi, isliye data barbaad nahi hoga — bas cross-device
  server save tab tak pause rahega.
- Purana token repo se hatane se git history / purani copies se nahi
  mit-ta. Isliye purane token ko **kabhi dobara use mat karo** — rotation
  zaroori hai (Step 2), ya Telegraph chhod kar KV par chale jao (Step 1,
  best option).

---

## Step 1 (RECOMMENDED): KV binding — token ki zaroorat hi khatm

1. Cloudflare dashboard → **Workers & Pages → KV → Create a namespace**.
   Naam rakho: `marketpulse-ai`.
2. Apna Pages project kholo (jo `natwar-creative-world.pages.dev` /
   `natwarrathore.in` serve karta hai) → **Settings → Bindings →
   Add → KV namespace**:
   - Variable name: `MP_AI_KV`
   - KV namespace: `marketpulse-ai` (upar wala)
3. Pages project ko **redeploy** karo (Deployments → latest → Retry
   deployment, ya ek chhota commit push karo). Binding redeploy ke baad
   hi active hoti hai.
4. Check karo: browser me kholo
   `https://natwarrathore.in/api/mp-ai?mode=stock&symbol=%5ENSEI&tf=5m`
   — jawab me `"storage":"kv"` aur `"configured":true` aana chahiye.
   Note: KV nayi jagah hai, isliye server memory wahan fresh shuru hogi;
   page khulte hi browser apne resolved records (har symbol ke aakhri 80
   tak) dobara sync kar dega, aur Worker (Step 3) bhi bhar dega. Purani
   Telegraph memory read-only padi rahegi, use koi nahi karega.

## Step 2 (sirf agar Telegraph hi rakhna hai): token rotation

Telegraph me purana token revoke karne ka API nahi hai, isliye rotation
ka matlab hai **naya account + nayi registry**, purana account chhod do:

1. Browser me naya Telegraph account banao:
   `https://api.telegra.ph/createAccount?short_name=MarketPulseAI&author_name=MarketPulse%20AI`
   Jawab me `access_token` milega — use sirf Cloudflare me daalna hai,
   chat/repo/file me kabhi nahi.
2. Apne computer par (repo ke `worker/` folder me) nayi registry banao:
   ```
   MP_TELEGRAPH_TOKEN=<naya-token> node scripts/create-telegraph-registry.mjs
   ```
   Script sirf registry page ka path print karegi, token nahi.
3. Cloudflare Pages project → **Settings → Variables and Secrets → Add**:
   - `MP_TELEGRAPH_TOKEN` = naya token (**Secret** type chuno)
   - `MP_TELEGRAPH_REGISTRY` = script wala path (normal variable chalega)
4. Redeploy karo, phir upar wala `/api/mp-ai` URL check karo —
   `"storage":"telegraph"` aana chahiye (read-only nahi).
5. Purana token/account dobara kabhi use mat karo. Koi purane token se
   purani pages badal bhi de to site unhe padhegi hi nahi, kyunki
   registry badal chuki hai.

## Step 3: Background learning Worker deploy karo (page band = learning on)

Worker har 5 minute cron par chalega: watchlist ke band ho chuke candles
score karke wahi KV memory update karega jo page padhta hai. Ek candle
ek hi baar count hogi (timestamp par frozen), chahe page khula ho, band
ho, ya catch-up chale.

### Option A — Wrangler CLI (computer se)

```
cd worker
npm install
npx wrangler login
```

1. `wrangler.toml` me `REPLACE_WITH_KV_NAMESPACE_ID` ko Step 1 wale
   `marketpulse-ai` namespace ki ID se badlo (dashboard → KV →
   namespace → ID copy karo; ID secret nahi hoti).
2. Deploy karo:
   ```
   npx wrangler deploy
   ```
   Cron trigger (`*/5 * * * *`) saath me lag jayega.
3. (Optional) Manual test ke liye secret set karo:
   ```
   npx wrangler secret put MP_WORKER_KEY
   ```
   Ek lambi random value daalo. Phir test:
   ```
   curl -X POST https://marketpulse-background-learning.<aapka-subdomain>.workers.dev/run -H "x-mp-key: <wahi-value>"
   ```
   Secret set na ho to `/run` band (403) rahega — ye jaan-bujh kar hai,
   taaki koi bahar wala learning trigger na kar sake.

### Option B — Cloudflare dashboard (bina CLI)

1. Workers & Pages → **Create → Worker**, naam
   `marketpulse-background-learning` rakho, `src/index.js` ka code paste
   karke deploy karo.
2. Worker → **Settings → Bindings → KV namespace**: variable `MP_AI_KV`,
   namespace `marketpulse-ai` (wahi jo Pages ko diya tha — **same
   namespace hona zaroori hai**, warna page Worker ki learning nahi
   dekhega).
3. Worker → **Settings → Triggers → Cron Triggers → Add**:
   `*/5 * * * *`.
4. (Optional) Settings → Variables and Secrets me `MP_WORKER_KEY`
   secret add karo manual `/run` test ke liye.
5. Watchlist badalna ho to `MP_WATCHLIST` variable add karo
   (`wrangler.toml` wala JSON format). List chhoti rakho (max 8).

### Verify karo

- `https://marketpulse-background-learning.<aapka-subdomain>.workers.dev/health`
  kholo — `"configured":true`, watchlist, aur kuch der baad `lastRun`
  dikhna chahiye (cron har 5 minute).
- Market hours me 10–15 minute baad `/api/mp-ai` wala URL dobara dekho —
  `memory.n` / `memory.global.n` badhna chahiye, page band rakhe hue bhi.
- Page kholo — server memory card me wahi badhi hui count dikhegi.

## Limits aur dhyaan dene wali baatein

- **KV free tier:** 1,000 writes/day. Worker sirf tab likhta hai jab
  naya candle resolve ho, aur default watchlist sirf 3 symbols hai —
  aaram se limit ke andar. Watchlist bahut badi mat karo.
- **Workers free tier:** 100,000 requests/day; cron 288/day hai, koi
  dikkat nahi.
- Stock/MCX symbols sirf Indian market window (Mon–Fri, 03:30–10:45 UTC)
  me chalte hain; crypto 24×7. Weekend par stock learning nahi hogi,
  kyunki naye candles hi nahi bante.
- Worker ka model jaan-bujh kar simple aur transparent hai (momentum +
  trend + RSI, sirf band candles par). Page ka apna model hi primary
  signal hai; Worker ka kaam sirf resolved-outcome memory ko page band
  hone par bhi badhate rehna hai. Ye koi profit guarantee nahi hai.
- **Band karna ho to:** Worker → Settings → Triggers se cron hata do,
  ya Worker delete kar do. Page aur catch-up learning par koi asar nahi
  padega. KV data bhi delete nahi hoga.
- Secrets kabhi repo/chat/screenshot me mat daalo. `.dev.vars` local
  test ke liye hai aur git-ignored hai.

## Files

- `src/index.js` — Worker code (cron `scheduled` + `/health` + protected
  `POST /run`).
- `wrangler.toml` — cron, watchlist, KV binding placeholder.
- `scripts/create-telegraph-registry.mjs` — Step 2 rotation helper.
- `.dev.vars.example` — local secret format (asli value kabhi commit
  nahi).
