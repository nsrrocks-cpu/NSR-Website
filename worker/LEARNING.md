# How the MarketPulse AI learns — data, patterns, hit rate

This is the learning curriculum the AI follows. It is implemented in
`worker/src/index.js` (background learning, runs every 5 minutes even when
the page is closed) and in the page model (`apps/marketpulse-pro/app.js`).

## 1. Read data only from legal, free sources

Main market websites and the legal way each is used are listed in the
`SOURCES` registry in `worker/src/index.js` and shown on the page under
"Data sources & cross-check":

- **Live scan:** Yahoo Finance (NSE/BSE/MCX/global candles), Binance public
  API (crypto candles from the exchange itself), Bybit (crypto ticks),
  Alternative.me (Fear & Greed), FRED (US 10Y yield, VIX, dollar index).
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
