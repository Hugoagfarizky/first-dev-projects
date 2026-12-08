# Project 17 — TradeLab: Stock Trading Simulator

TradeLab is a browser-based stock trading simulator dashboard. The app provides deterministic synthetic market data, stock search, sector filtering, stock details with an interactive 30-day OHLC price chart, buy/sell execution, portfolio valuation, transaction history, watchlist persistence, and real-time autosave status.

All processing happens in the browser. There is no backend, database, analytics, telemetry, CDN, external fonts, or external services.

## Learning goals

- Separate market data, trading rules, storage, rendering, and UI orchestration into testable ES modules.
- Build deterministic and transparent synthetic price data.
- Design a responsive, high-contrast, and accessible finance dashboard.
- Implement safe client-side persistence with versioned storage envelopes and debounced autosave.

## Features

- Three-tab WAI-ARIA navigation (`Market`, `Portfolio`, and `History`) with keyboard arrow-key support and live item counts.
- Stock search by symbol or name, sector filter, and one-click filter reset on empty results.
- Clickable market table with tabular numeric alignment, non-color directional cues, and selected stock state.
- Selected stock details with 30-day metrics (open, high, low, period change), current holding summary, and quick shortcuts to trade or toggle watchlist.
- Interactive 30-day SVG price chart with Y/X axis labels, area gradient, and pointer/keyboard OHLC inspection.
- Buy and sell order ticket with live order preview, quick-quantity presets (`1`, `10`, `50`, `100`, `Max`), inline validation, and ownership/balance guards.
- Portfolio dashboard: live header cash & total equity, 5 KPI summary cards, open positions table, and watchlist with live quotes.
- Latest transaction history (up to 500 entries) with formatted timestamps and buy/sell badges.
- Native `<dialog>` confirmation modal for portfolio reset.
- Versioned `localStorage` persistence (`tradelab.portfolio`, `tradelab.watchlist`) and debounced autosave with real-time status indicator (`Siap`, `Menjadwalkan...`, `Menyimpan...`, `Tersimpan`, `Gagal simpan`).

## Tech stack

- HTML5 (native `<dialog>`, `<search>`, `<time>`).
- CSS3 (`color-scheme: light`, custom properties, CSS Grid/Flexbox, `tabular-nums`, `forced-colors` & `prefers-reduced-motion`).
- Vanilla JavaScript with ES Modules.
- Interactive inline SVG for 30-day price charts.
- `node --check` and `node --test` for syntax and unit checks.

No framework, npm dependency, external library, CDN, external fonts, backend, analytics, or telemetry.

## Modules

- `js/market-data.js`: catalog of 12 synthetic stocks and deterministic 30-day OHLC price history generator.
- `js/trade-model.js`: buy/sell validation, transaction total calculation, and input limits.
- `js/portfolio.js`: portfolio model, buy/sell execution, summary, and reset.
- `js/storage.js`: versioned portfolio load/save with structured results.
- `js/watchlist-storage.js`: versioned watchlist load/save (`tradelab.watchlist`).
- `js/autosave.js`: debounced autosave controller with snapshots, subscriptions, and status.
- `js/trading-controller.js`: orchestration of trading, storage, autosave subscription, watchlist, and portfolio summary.
- `js/ui.js`: market table, stock detail, formatting helpers, and interactive 30-day SVG price chart rendering.
- `js/app.js`: UI state, keyboard navigation, live preview, validation, and trading orchestration.

## Prerequisites

- A modern browser supporting ES Modules.
- Python 3 or another local static HTTP server to run the app.
- No `npm install` needed.

## Running

From the repository root:

```powershell
python -m http.server 8000
```

Open:

```text
http://localhost:8000/proyek-17-tradelab-stock-trading-simulator/
```

ES Modules are not run via `file://`; use a local static HTTP server.

## Testing

Unit test command:

```powershell
cd proyek-17-tradelab-stock-trading-simulator
node --test tests/*.test.mjs
```

Latest results:

- Tests: 105
- Pass: 105
- Fail: 0
- Skipped: 0
- Cancelled: 0

Tests cover the 12-stock catalog, positive integer prices and history, 30 history points, determinism, unknown symbols, internal catalog protection, API aliases, sectors, buy/sell validation, transaction totals, insufficient balance, oversell, overflow, initial portfolio, weighted average cost, realized P/L, portfolio summary, missing market price, reset, 500-transaction limit, immutability, storage round-trip, envelope, schema, corrupt JSON, unavailable storage, read/write/quota errors, load data isolation, autosave snapshot, debounce, cancel, flush, dispose, save failure, stale saves, controller autosave subscriptions, watchlist storage, and UI formatting/table rendering.

## Folder structure

```text
proyek-17-tradelab-stock-trading-simulator/
├── README.md
├── index.html
├── style.css
├── assets/
│   └── icon.svg
├── js/
│   ├── app.js
│   ├── autosave.js
│   ├── market-data.js
│   ├── portfolio.js
│   ├── storage.js
│   ├── trade-model.js
│   ├── trading-controller.js
│   ├── ui.js
│   └── watchlist-storage.js
└── tests/
    ├── autosave.test.mjs
    ├── market-data.test.mjs
    ├── portfolio.test.mjs
    ├── storage.test.mjs
    ├── trade-model.test.mjs
    ├── trading-controller.test.mjs
    ├── ui.test.mjs
    └── watchlist-storage.test.mjs
```

## Storage and autosave

Storage uses the key `tradelab.portfolio` with this envelope:

```text
{
  app: "tradelab",
  schemaVersion: 1,
  savedAt: "ISO-8601-UTC",
  portfolio: { ... }
}
```

Storage API:

- `loadPortfolio(storageOrOptions)`: returns status `empty`, `loaded`, `corrupt`, `unsupported-schema`, `unavailable`, or `read-error`.
- `savePortfolio(portfolio, storageOrOptions)`: validates the portfolio before writing; status `saved`, `invalid-portfolio`, `unavailable`, `write-error`, or `quota-exceeded`.
- `clearPortfolio(storageOrOptions)`: removes only the portfolio key.
- `createPortfolioStorage(storageOrOptions)`: binds the injected storage to `load()`, `save()`, and `clear()` methods.
- Storage can be injected as a Storage-like object, `{ storage }`, or left empty to use `globalThis.localStorage`.
- Corrupt data is not deleted or overwritten silently on load failure.

Autosave:

- `createAutosaveController({ save, delay = 500, scheduler, now })`
- Methods: `schedule()`, `cancel()`, `flush()`, `waitForIdle()`, `dispose()`, `getStatus()`, `subscribe()`.
- The snapshot is taken when `schedule()` is called, not while the timer is running. If the snapshot fails, the old revision is invalidated and the old save must not set the status to `saved`.
- Default debounce is 500 ms and can be injected through `scheduler` or `setTimeout`/`clearTimeout`; scheduler methods are called with the original object's context.
- Status provides `state`, `pending`, `inFlight`, `queued`, `revision`, `savedRevision`, `lastSavedAt`, `lastError`, `lastErrorDetails`, `cancelRequested`, `disposeRequested`, and `staleSaveCompleted`.
- `cancel()` only cancels the timer/pending and cooperatively requests cancellation of an in-flight save; status becomes `cancelling` if a save is still active, then `cancelled` after it settles.
- `dispose()` marks the controller as disposed and cooperatively requests cancellation; status becomes `disposing` if a save is still active, then `disposed`.
- `flush()` runs the pending timer, waits for all queued/active saves to finish, and reports `flushed`. If there is no timer but a save is active, it still waits.
- `waitForIdle()` waits for all queued/active saves to finish without triggering the pending timer.
- A stale save that is no longer valid must not change the status or overwrite newer state.

## Data notes

All price data is **deterministic synthetic data for simulation**. It is not real market prices, not investment advice, and must not be used for real financial decisions.

## Security

- CSP restricts scripts to `'self'`, styles to `'self'` and inline styles, images to `'self'`, `blob:`, and `data:`, and network connections via `connect-src 'none'`.
- Dynamic text is rendered with `textContent` and DOM APIs, not `innerHTML`.
- No `eval` or `new Function`.
- No API key, broker, or financial service.

## Limitations

- Synthetic data does not represent real market volatility, order books, or liquidity.
- Browser verification has been performed in local headless Chromium; other browser engines and physical mobile devices have not been separately tested.
