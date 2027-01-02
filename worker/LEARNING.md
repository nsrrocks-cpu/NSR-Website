# How the MarketPulse AI learns — data, patterns, hit rate

This is the learning curriculum the AI follows. It is implemented in
`worker/src/index.js` (background learning, runs every 1 minute even when
the page is closed) and in the page model (`apps/marketpulse-pro/app.js`).

## 1. Read data only from legal, free sources

Main market websites and the legal way each is used are listed in the
`SOURCES` registry in `worker/src/index.js` and shown on the page under
"Data sources & cross-check":

- **Live scan (19 feeds):** Yahoo Finance candles; Binance/Bybit candles,
  funding and open interest; BTC price cross-checked across Kraken,
  Coinbase, OKX, KuCoin, Gate.io, Bitstamp and Deribit (spread = stress);
  CoinGecko dominance; Alternative.me Fear & Greed; mempool.space fees;
  FRED yields/VIX/dollar; Frankfurter/ECB USD-INR; Open-Meteo weather;
  US Treasury FiscalData; GDELT news-website discovery; Federal Reserve RSS.
- **Main exchanges (18):** NSE/BSE/MCX/NCDEX official EOD files are scanned;
  NYSE, Nasdaq, CME, LSE, Euronext, Deutsche Boerse, HKEX, SGX, JPX, KRX,
  ASX, TSX, Saudi Exchange and DFM/ADX live data is licensed, so they are
  link cross-checks only. Google Finance has no public data API — the page
  links out to its quote/search, never scrapes it.
- **Auto-discovery:** every hour the Worker probes a rotating subset of
  documented public APIs/RSS feeds (`DISCOVERY_CANDIDATES`: HTX, MEXC,
  Bitfinex, Gemini, Crypto.com, ECB, World Bank, BLS, SEC EDGAR, RBI/SEBI/
  PIB/ECB/CoinDesk feeds, Stooq, Wikipedia pageviews) and records health.
  GDELT shows which news websites are reporting on the market (domains and
  headline counts only). It never crawls arbitrary sites, bypasses logins
  or paywalls, or scrapes sites whose terms forbid reuse. A healthy feed is
  promoted into the scan by a reviewed code change.
- **Context learning:** hourly snapshots (funding, Fear & Greed, VIX, BTC
  dominance, cross-exchange spread) are stored with timestamps. A forecast
  record only uses a snapshot known at its candle close, bucketed as
  crowded-long/short, extreme-fear/greed, high-VIX or neutral. Once a
  bucket has 20+ resolved samples, odds get a small learned nudge
  (max ±3 points) from how often price actually rose in that bucket.
  Hit rate is tracked per context bucket as well as per pattern/regime.
- **Official EOD scan:** NSE bhavcopy (official close + delivery %) —
  cross-checks the live feed; BSE/MCX EOD files are the same idea.
- **Link / widget only:** Moneycontrol and TradingView data may not be
  extracted or redistributed under their terms, so the page links out and
  embeds TradingView's official free Technical Analysis widget.
- **Broker API:** Upstox, Angel One SmartAPI and Fyers give free live +
  historical data only with the user's own broker account and a daily
  token; Zerodha Kite data is ₹500/month, Dhan data ₹499/month. Account
  tokens can never be baked into a public page.
- A source that fails is reported as an error. Numbers are never invented.

## 2. Understand the data before predicting

- Use **closed candles only** for training, scoring and prediction. The
  forming candle's partial body/wick/volume is noise, not evidence.
- Read trend (price vs SMA20/SMA50), momentum (1/3/10-candle returns),
  RSI, VWAP/CPR position, volatility (ATR) and the higher-timeframe trend.
- Read the **candlestick pattern** at the last closed candle: breakout20,
  breakdown20, bullish/bearish engulfing, hammer, shooting star, doji,
  inside bar, strong bull/bear body (`patternAt` in the Worker).
- Read the regime: bull trend, bear trend, or range.
- Context snapshots (Fear & Greed, yields, VIX, NSE delivery %) describe
  today only. They are stored with a timestamp and are **never** applied
  to historical candles — that would be lookahead cheating.

## 3. Predict honestly

- Output is a probability the next candle closes up, shrunk hard toward
  50% (factor 0.45 from the walk-forward backtest) and capped at 35–65%.
- Pattern bias is small (max ±0.30 score) — one candle never decides.
- TAKE POSITION needs a confirmed candle close + agreeing signals +
  confidence ≥53–54%. Otherwise WAIT. Stale data = NO TRADE.

## 4. Learn from every resolved candle (hit rate)

- When the next candle closes, the forecast is scored: hit or miss,
  Brier score vs the base-rate baseline. Records are frozen per candle
  timestamp — never overwritten, never double-counted, and session gaps
  (overnight/weekend) are skipped so labels stay clean.
- Hit rate is tracked overall, **per pattern**, and **per regime**, so
  the AI learns which patterns actually work instead of trusting books.
- If accuracy falls below coin-flip, odds shrink further toward 50%.
  Calibration buckets store the actual up-rate per odds bucket.
- Catch-up learning scores candles that closed while the page was shut;
  the Worker keeps learning on the server every 5 minutes regardless.

## 5. What "good" looks like

- Beat the base rate, not 100%. A proven edge needs ≥30 resolved
  forecasts, Brier skill ≥0.02 and accuracy ≥ baseline + 1 point.
- Past hit rate is shown with its sample size and is never a guarantee.

## Fast learner (2027-01-01)

- **Online adaptive weights:** the Worker model starts from the old fixed
  prior weights, then learns after every resolved candle — predict first
  (out-of-sample), then gradient-descent on log-loss with a decaying
  learning rate and L2 pull back to the prior. Replay over fetched
  history is deterministic, so no record can see its own future.
- **Learned pattern/regime/context bias:** running group statistics from
  earlier candles only; small capped nudges (pattern ±2.5, regime ±2,
  context ±3 points), active from 12 samples with n/(n+30) shrinkage.
- **Deeper memory:** up to 2,400 resolved records per symbol, up to
  2,400 learned per visit, deeper legal history fetches (Binance 3,000
  candles paginated; Yahoo 3mo for 5m/15m). Older records are real
  older candles — never the same candle counted twice.
- **Faster cycle:** cron every 1 minute; each of the 32 lanes is
  fetched when its candle closes (1m lanes — Nifty/BankNifty/BTC —
  every minute, 5m every 5th minute, 15m every 15th), 10-at-a-time
  in parallel. Checking every 10 seconds would re-read the same
  forming candle and teach nothing: a new lesson exists only when a
  candle closes. KV writes stay gated (backfill bursts or first
  2 minutes of the hour, ~350/day) inside the free 1,000/day budget.
- **Multi-timeframe:** Nifty, BankNifty, Gold, Crude, BTC and ETH also
  learn the 1h timeframe aggregated from the same fetched candles.
- **Fresher context:** context scan every 25 minutes (was ~55), history
  kept for 1,008 snapshots.
- Honest limits unchanged: odds capped 35-65%, no accuracy guarantee;
  faster learning means the hit rate is measured and adapted to sooner,
  not that the market becomes predictable.


## Clear directions (standing orders for the AI)

1. **Run in the background, tab open or closed.** The Cloudflare Cron
   Worker (`*/1 * * * *`) is the learner of record; the page is only a
   viewer. Learning must never depend on the user keeping a tab open.
2. **Old + live data, every market.** Nifty/BankNifty/Sensex/FinNifty/
   Midcap/Nifty100/Smallcap/India VIX, NSE stocks, MCX (gold/silver/
   crude/natural gas) and crypto all learn. Closed markets backfill
   from real older candles; open markets add each newly closed candle.
3. **Validated improvements only.** A new signal/blend/gate turns ON
   only if walk-forward validation on earlier records (no lookahead)
   beats the ungated model by >1 point. Otherwise it stays OFF.
4. **No fake confidence.** Odds stay shrunk toward 50% and capped
   35–65%; hit rate is always shown with sample size, labelled past
   performance, never a guarantee. Never recount old candles or
   cherry-pick small samples to inflate the percent.
5. **Speed honestly.** Learn as fast as real new/older data and free
   quotas allow; when memory is full, new records arrive only as new
   candles close — that is the honest speed limit.
6. **109x speed shards (2027-01-02).** Baseline ~334 unique
   lessons/hour. Packed crypto universe: top-500 USDT + top-200 USDC +
   top-150 TRY Binance spot pairs x 6 timeframes (1m/2m/3m/5m/10m/15m
   from one 1m fetch) + primary symbols' uncovered timeframes, in 72
   hash shards, one shard per cron minute, one KV get+put per shard.
   Theoretical 110,417 lessons/hour; realised estimate ~46,573/hour
   (~139x) after flat-candle skips, sampled live. Every lesson is a
   unique symbol/timeframe/closed candle, frozen by timestamp;
   cap-trimmed records are never recounted as added. Primary lanes
   batch-resolve over longer visit gaps (same lessons/hour) to keep
   total subrequests inside the Worker budget.
