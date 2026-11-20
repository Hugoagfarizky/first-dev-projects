# Project 17 — TradeLab: Stock Trading Simulator

TradeLab is a browser-based stock trading simulator dashboard. At this stage, the app displays synthetic price data, stock search, sector filtering, stock details, and a 30-day price chart.

All processing happens in the browser. There is no backend, database, analytics, telemetry, CDN, external fonts, or external services.

## Learning goals

- Separate market data, rendering, and UI orchestration into testable ES modules.
- Build deterministic and transparent synthetic price data.
- Design a responsive and accessible finance dashboard.
- Lay the foundation before trading logic, portfolio, and autosave are added.

## Phase 1 features

- Three-tab navigation: Market, Portfolio, and History.
- Stock search by symbol or name.
- Sector filter.
- Stock table with latest price, change, and sector.
- Selected stock details.
- 30-day price chart.
- Deterministic synthetic data with 12 stocks.
- App status and live region.
- Responsive layout for desktop and mobile.
- CSP and safe text rendering.

## Features already wired to the UI

- Buy and sell stocks with balance and ownership validation.
- Portfolio dashboard: cash balance, stock value, total equity, realized P/L, and unrealized P/L.
- Position list with average price, market price, market value, and profit/loss.
- Latest transaction history.
- Add/remove watchlist with separate persistence (`tradelab.watchlist`).
- Portfolio reset with confirmation.
- Storage and autosave with `saving`, `saved`, `error`, and in-memory session states.

The features above will be added in the next stage. Trade buttons are intentionally not provided so users are not misled.

## Tech stack

- HTML5.
- CSS3.
- Vanilla JavaScript with ES Modules.
- SVG for price charts.
- `node --check` for JavaScript syntax checks.

No framework, npm dependency, external library, CDN, external fonts, backend, analytics, or telemetry.

## Modules

- `js/market-data.js`: catalog of 12 synthetic stocks and deterministic price history generator.
- `js/trade-model.js`: buy/sell validation, transaction total calculation, and input limits.
- `js/portfolio.js`: portfolio model, buy/sell execution, summary, and reset.
- `js/storage.js`: versioned portfolio load/save with structured results.
- `js/autosave.js`: debounced autosave controller with snapshots and status.
- `js/trading-controller.js`: orchestration of trading, storage, autosave, and portfolio summary.
- `js/ui.js`: table, stock detail, and price chart rendering.
- `js/app.js`: UI state and market data orchestration.

## Prerequisites

- A modern browser supporting ES Modules.
- Python 3 or another local static HTTP server to run the app.
- No `npm install` needed.

## Running

From the repository root:

```powershell
cd D:\Github\vibecoding-journey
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
cd D:\Github\vibecoding-journey\proyek-17-tradelab-stock-trading-simulator
node --test tests/*.test.mjs
```

Latest results:

- Tests: 100
- Pass: 100
- Fail: 0
- Skipped: 0
- Cancelled: 0

Tests cover the 12-stock catalog, positive integer prices and history, 30 history points, determinism, unknown symbols, internal catalog protection, API aliases, sectors, buy/sell validation, transaction totals, insufficient balance, oversell, overflow, initial portfolio, weighted average cost, realized P/L, portfolio summary, missing market price, reset, 500-transaction limit, immutability, storage round-trip, envelope, schema, corrupt JSON, unavailable storage, read/write/quota errors, load data isolation, autosave snapshot, debounce, cancel, flush, dispose, save failure, and stale saves that must not overwrite newer state.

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

All price data at this stage is **deterministic synthetic data for simulation**. It is not real market prices, not investment advice, and must not be used for real financial decisions.

## Security

- CSP restricts scripts to `'self'`, styles to `'self'` and inline styles, images to `'self'`, `blob:`, and `data:`, and network connections via `connect-src 'none'`.
- Dynamic text is rendered with `textContent`, not `innerHTML`.
- No `eval` or `new Function`.
- No API key, broker, or financial service.

## Limitations

- Trading domain logic, portfolio, storage, and autosave are already available, but not yet wired to the UI.
- Price charts are still simple and not interactive.
- Synthetic data does not represent real market volatility or liquidity.
- Not yet verified on browsers other than those available in the development environment.
