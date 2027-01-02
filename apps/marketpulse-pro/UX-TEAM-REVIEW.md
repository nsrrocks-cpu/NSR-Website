# MarketPulse UX team review — 2027-01-03

Multi-perspective AI team review (trader, scalper, beginner, investor,
mobile user, accessibility, quant, product designer) of the live private
MarketPulse page plus its code. Simple English labels, most-needed first,
nothing deleted, hidden/direct-link only.

## Prioritized findings and status

### Done in this round
1. **Duplicate watchlist/alerts (Pro Desk vs main panel)** — items looked
   lost. Pro Desk adds now merge/sync into the canonical main stores.
2. **Decision strip hidden in Simple view** — mobile users scrolling lost
   the verdict. Strip now shows when the decision panel is off-screen.
3. **No quick controls in Simple view** — changing symbol/timeframe meant
   scrolling to Search. Added popular-symbol chips (Nifty 50, Bank Nifty,
   Sensex, Gold, Bitcoin, Ethereum), 5m/15m/1h/1d chips, Copy plan,
   Test exit alert and Pause, all in the Simple panel.
4. **Last symbol forgotten** — plain visits always opened BTC 1-day.
   Last mode/symbol/timeframe and last symbol per market are remembered.
5. **Settings had almost no user settings** — added labelled controls for
   theme, alert sound, bigger text, simple view, notification status and
   reset view settings. Theme button now states current mode (aria).
6. **Alerts not manageable** — individual Delete per alert, count of
   alerts on other symbols, honest notification/tab-open status.
7. **Watchlist totals summed ₹ and $ together** — totals now grouped by
   currency, never mixed. Rows keyboard-openable, remove buttons labelled.
8. **Accessibility semantics** — focus-visible outlines, modal focus
   in/return, timeframe/sub-tab selected state (aria-pressed/selected),
   search combobox/listbox wiring.
9. **Chart legend disagreed with overlays** — legend items now show only
   for active indicators; indicator toggles persist.
10. **Header control cluster wrapped on phones** — one swipeable row,
    India clock kept, 48px quick-control tap targets.

### Next rounds (not done yet, honest list)
- Universal cross-market search (type Gold/Nifty/Bitcoin in any tab).
- One sticky chart toolbar (timeframe + type + indicators together).
- Reorder analysis tabs: Plan, Levels, Risk, Patterns, News first;
  Backtest/Compare/Picks/Time Machine under "More tools".
- Demote duplicate decision surfaces (score gauge, chances) to "Why?"
  evidence; luxury hero below the decision, not above it.
- Single visual token system (calm terminal, gold as accent only).
- Watchlist drawer with per-row qty/buy-price editing, alert snooze/repeat.

## Honest limits
- Live page is JS-rendered; text fetch shows the static shell, so layout
  was verified from code + local rendering checks, not a real phone.
- Indian market closed (weekend): live Nifty verdict/exit-alert behaviour
  still needs the Monday 09:15 IST real-market test.
- Hit rate stays ~50–51%; no accuracy or profit guarantee is claimed.
