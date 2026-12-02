# Project 03 — Expense Tracker

Expense Tracker is a calm, local-first personal cash-flow ledger that runs entirely in the browser. It helps users capture income and expenses quickly, inspect spending by category, filter and export history, and monitor net balance without an account or backend.

No framework, build process, CDN, external fonts, or third-party services. All transaction data and preferences are stored locally in browser `localStorage`.

## Goal

Expense Tracker was built as an exercise in creating a modern, accessible personal finance web app with semantic HTML, modern CSS, and vanilla JavaScript—featuring a freestanding slanted layered-blade **E** geometric mark, a Floating Bento Light & Dark monochrome workspace with forest-emerald and warm-amber financial accents, an interactive SVG category donut chart, and a hairline-divided transaction sheet.

## Features

- **Adaptive Light & Dark Bento theme** — Follows the system color scheme (`color-scheme: light dark` and `light-dark()` with `@media (prefers-color-scheme: dark)` fallbacks), with a circular Light/Dark toggle, FOUC-prevention inline script, and cross-tab `storage` sync.
- **Slanted layered-blade E mark & Bento overview** — Freestanding multi-tone geometric **E** SVG mark and favicon, floating pill-nav sidebar (*All Activity*, *Income*, *Expenses*, *This Month*) with mobile edge-fade overflow hints, expandable `<search>` pill in the topbar, signature charcoal Net Balance hero card with savings-rate pill and cash-flow ratio bar, and three clickable Bento metric tiles (*Total income*, *Total expenses*, *This month*) with `aria-pressed` states.
- **Quick-add capture bar & smart visibility** — Log an expense or income in a single row (Out/In toggle, Rupiah amount, branded category select, optional note) and press `Enter`, without opening a modal. If active filters or search would hide the newly added entry in the history table, conflicting filters clear automatically and the new row highlights briefly.
- **Detailed transaction modal** — Create or edit entries with segmented Expense/Income switch, Rupiah amount formatting, quick amount preset chips (*25k*, *50k*, *100k*, *500k*), type-filtered categories, date input with quick presets (*Today*, *Yesterday*, *7 days ago*), optional description with `0/120` counter, post-interaction blur validation with dynamic `aria-describedby` error linking, and focus return to the edited row.
- **Interactive category breakdown** — SVG donut chart with *All time* / *This month* scope toggle, percentage shares, amounts, mini progress bars, and top-category insight. Clicking any donut segment or legend row filters the transaction history directly to that category while preserving legend button focus.
- **Recent activity feed** — Five most recent entries displayed on the dashboard; clicking any item opens it directly for editing.
- **Search, filtering, sorting & filtered subtotal** — Native `<search>` across descriptions and category names (press `/` to focus, `Esc` to clear, IME-safe), filter by type, category, and date range, sort by *Newest first*, *Oldest first*, *Highest amount*, or *Lowest amount*, and view the live **Filtered net** pill whenever filters are active.
- **Formula-safe CSV export** — Export the currently visible transactions to a UTF-8 BOM `.csv` file with RFC-4180 escaping and best-effort spreadsheet formula neutralization.
- **Undoable deletions & top-layer popover toast** — Deleting an entry or clearing all transactions offers an **Undo** button inside a native `popover="manual"` top-layer toast notification (suppressed while modals are open, pauses auto-dismiss on hover/focus, includes explicit `popovertargetaction="hide"` dismiss button with prior-focus restoration, and highlights restored rows).
- **Keyboard shortcuts & date rollover** — Press `N` to open the New Transaction dialog and `/` to jump to search when not typing in a field (guarded for IME composition). Header date, month metrics, and date presets refresh automatically across midnight and on tab visibility return.
- **Sample data & storage resilience** — Eight sample entries seed only on first load (when no key exists) with a dismissible **Remove samples** banner. Existing `expenseTracker.transactions.v1` data and category IDs remain fully compatible, and transactions/preferences sync automatically across open tabs via `storage` events. Corrupt or unreadable storage is handled safely with local raw backup (`expenseTracker.transactions.backup.v1`) and in-memory fallback.
- **Modern web platform & accessibility** — Native `<dialog closedby="any">` with pointer-bounds light-dismiss fallback, modal & `::backdrop` `overscroll-behavior: contain`, native `popover="manual"` toast, branded `<select>` styling via `@supports (appearance: base-select)`, `@starting-style` / separate `transition-behavior: allow-discrete` with computed-style exit probe, semantic `<search>` and `<ul>`/`<li>` lists, disambiguated action button names, skip link, `ariaNotify` with live-region fallback, `forced-colors: active` support, coarse-pointer touch targets, mobile zoom-safe `max(1rem, 1em)` inputs, and opt-in motion.

## Tech stack

- HTML5 (semantic landmarks including `<search>`, `<fieldset>`/`<legend>`, `<dialog closedby="any">`, `popover="manual"`, `<meta name="color-scheme">`)
- CSS3 (`color-scheme`, `light-dark()`, `:has()`, `:popover-open`, `appearance: base-select`, `@starting-style`, `transition-behavior: allow-discrete`, `overscroll-behavior`, `mask-image`, `forced-colors`)
- Vanilla JavaScript (ES2020+, safe DOM rendering, `Intl.NumberFormat` `id-ID`/`IDR`, SVG DOM, Blob CSV export, `localStorage` with raw backup & cross-tab `storage` sync, `ariaNotify` with live-region fallback)

## Directory structure

```text
proyek-03-expense-tracker/
├── index.html   # Floating Bento layout, FOUC-prevention theme script, and native dialogs
├── style.css    # Adaptive Light/Dark Bento tokens, top-layer transitions, responsive & a11y styles
├── script.js    # Ledger state, quick-add, interactive chart, filters, CSV export, undo toast, storage
└── README.md
```

## Prerequisites

A modern browser supporting JavaScript, `localStorage`, and the native `<dialog>` element. No installation, dependencies, or build process required.

## Running

1. Open `proyek-03-expense-tracker/index.html` directly in a modern browser (`file://`), or
2. Run a local static HTTP server from the repository root:

   ```powershell
   python -m http.server 8000
   ```

   Then open:

   ```text
   http://localhost:8000/proyek-03-expense-tracker/
   ```

JavaScript must be enabled for the app to run. Once the files are available locally, the app requires no internet connection.

## Data and storage

- **`expenseTracker.transactions.v1`** — Stores the transaction array (`id`, `type`, `amount`, `category`, `date`, `description`, `createdAt`, `sample`). Category IDs are kept backward compatible with earlier versions. Sample transactions are seeded only when this key does not exist yet; clearing all entries preserves an empty list and does not recreate samples.
- **`expenseTracker.transactions.backup.v1`** — Automatic raw backup created before starting clean if stored JSON is corrupted or contains invalid records.
- **`expenseTracker.prefs.v1`** — Stores user sort order and chart range preference (`all` / `month`).
- **`color-scheme`** — Optional Light/Dark theme override (`"light"` or `"dark"`), shared with Projects 01 and 02 so theme choice stays consistent on the same origin; removed when reverting to system preference.
- If `localStorage` cannot be read, the app stays usable in memory and deliberately avoids writing over existing data.

## Testing

This project includes no automated test suite. Verification performed:

1. JavaScript syntax check (`node --check proyek-03-expense-tracker/script.js`).
2. Live browser verification across desktop (`1280×800`) and mobile (`390×844` and `320×640`) viewports in Light and Dark modes with 0 console errors and 0 horizontal overflow.
3. Quick-add empty validation (`aria-invalid` + dynamic `aria-describedby`), smart visibility filter reset when logging an expense under the *Income* view, and top-layer `popover="manual"` toast confirmation.
4. Detailed modal (`N` shortcut), post-interaction blur validation on amount, `100k` amount preset, `Yesterday` date preset (`aria-pressed`), create/edit persistence, and focus restoration to the edited row's **Edit** button.
5. Donut chart *All time* / *This month* toggle and interactive legend filtering with keyboard focus preservation.
6. Search (`/` shortcut, `Esc` clear), **Filtered net** pill, invalid date range (`From > To`) warning + reset, and confirmation dialog + **Undo** toast restoration.

## Limitations

- Single-user, offline-first app; no backend, cloud sync, bank integration, or multi-device sync.
- The interface is in English with Indonesian Rupiah (`IDR` / `Rp`) currency formatting.
- Storage capacity follows browser `localStorage` limits and data may be lost if site data is cleared.
- CSV formula neutralization is best-effort and not an absolute guarantee across all spreadsheet software.

## Implementation notes

- All user text is rendered exclusively via `textContent` and DOM APIs—never `innerHTML`.
- Dialogs use native `<dialog closedby="any">` with `showModal()` for built-in focus containment, inert background, Escape handling, and a pointer-bounds fallback for older browsers.
- The layout avoids horizontal overflow from 320px phones to wide desktops.
