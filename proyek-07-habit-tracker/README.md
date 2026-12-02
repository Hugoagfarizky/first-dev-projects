# Project 07 — Ritme Habit Tracker

Ritme is a local-first habit tracker workbench that runs entirely in the browser. All habits and check-in history stay on your device in `localStorage` with cross-tab synchronization and JSON backup/restore—no account, backend, API key, or external dependencies required.

## Features

- **Modern Monochrome Blue Studio Theme (Project 01 Aesthetic)**: Strictly light alabaster canvas (`#faf9f5`) with a subtle `44px` architectural blueprint grid and pure blue spectrum aura, pure white (`#ffffff`) elevated cards, a cohesive light-to-deep blue tonal ladder (Sky `#0284c7` → Cobalt `#1f4fe0` → Deep Navy `#172554`), bold geometric sans-serif headings paired with underlined italic serif emphasis, monospace metadata/KPI numerals (`tabular-nums`), sliding underline navigation, and `2px` navy-cobalt-sky top accent rails on signature stage panels.
- **Dashboard with SVG Completion Ring & Quick-Add**:
  - Animated SVG daily progress ring, Bento KPI summary strip (active habits, completed today, running streak, 7-day consistency), and interactive 7-day rhythm bar chart (click any day to jump directly to that date in the Calendar).
  - Inline **Tambah cepat** bar (`Enter` to create a daily habit with session picker, or **Detail** to open the full modal with the draft title preserved).
  - Curated 1-click **starter templates** in the empty state while still starting clean with zero pre-populated sample data.
  - Session filters (*Semua*, *Belum*, *Pagi*, *Siang*, *Malam*) and sorting (*Sesi waktu*, *Belum selesai dulu*, *Streak tertinggi*, *Nama A–Z*).
- **Daily or Weekly Habits with Sessions & 7-Day Card Strips**:
  - Create, edit, archive, reactivate, and delete habits with category, time-of-day session (*Kapan saja*, *Pagi*, *Siang*, *Sore & Malam*), 6 light-to-deep blue accent shades (*Langit*, *Biru Laut*, *Kobalt*, *Safir*, *Biru Tua*, *Dongker* — backward-compatible with all legacy `v1` color IDs), optional description (`0/280`), and daily or weekly schedules with quick presets (*Sen–Jum*, *Sab–Min*, *Sen, Rab, Jum*).
  - Each habit card includes an interactive **7-day mini check-in strip** for direct toggling without leaving the Habits view, plus a 30-day consistency bar and current streak indicator.
- **Search, Multi-Facet Filtering & Sorting**:
  - Semantic `<search>` bar (`/`) matching both habit names and descriptions (`Esc` to clear, IME-safe).
  - Filter by **Kategori**, **Sesi**, and **Status** (*Aktif*, *Arsip*, *Semua*), and sort by creation date, session, current streak, 30-day consistency, or name.
- **Monthly Calendar with Per-Habit Filter & Bulk Check-In**:
  - Month navigation, single-habit filter dropdown (*Semua kebiasaan* or a specific habit), per-day activity progress, archived history preservation, keyboard arrow navigation, and a **Tandai semua** bulk completion button for scheduled habits on today or past dates.
- **Statistics & 12-Week Consistency Heatmap**:
  - 12-week (84-day) Monday–Sunday intensity heatmap with accessible labels and click-to-calendar jump, 7-day activity chart, longest streak spotlight, 30-day weekday consistency insight (*Hari paling konsisten*), category breakdown, and sortable per-habit 30-day progress.
- **JSON Backup & Restore + Undoable Toasts**:
  - Dedicated **Cadangan & Pemulihan Data** dialog to export timestamped JSON backups (`ritme-backup-YYYY-MM-DD.json`) and import backups with full schema validation and confirmation.
  - Native `popover="manual"` top-layer toast with a 6.5-second **Urungkan** (Undo) recovery action for archiving, deleting, bulk check-in, and JSON import replacement (pauses auto-dismiss on hover/focus and announces via `ariaNotify()` with a live-region fallback).
- **Keyboard Shortcuts, Cross-Tab Sync & Midnight Rollover**:
  - `N` (new habit), `/` (focus search), `1`–`4` (switch Dashboard / Kebiasaan / Kalender / Statistik), `?` (shortcuts dialog), `Esc` (close dialog/menu/clear search), plus arrow keys on the calendar grid.
  - Automatic synchronization across open tabs via `window.storage` and automatic midnight day rollover.
- **Modern Web Platform & Accessibility**:
  - `<dialog closedby="any">` with pointer-bounds light-dismiss fallback, pure CSS `overscroll-behavior: contain` scroll containment on `dialog:modal` and `dialog::backdrop`, `@starting-style` + `transition-behavior: allow-discrete` top-layer transitions with runtime display-transition exit fallback, progressive `View Transitions API` with focus routing, progressive `appearance: base-select`, `:user-invalid` ARIA sync, `forced-colors: active`, coarse-pointer 44×44px targets, and `prefers-reduced-motion` support.

## Prerequisites

- A modern browser supporting ES Modules, `<dialog>`, and `localStorage`.
- A local HTTP server (no npm install, build step, or API key).
- Optional: Node.js 22+ / 24 (`node:test`) to run the zero-dependency unit tests.

## Running

From the `proyek-07-habit-tracker/` folder (or the repository root):

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` (or `http://localhost:8000/proyek-07-habit-tracker/` from the repository root). Opening `index.html` directly via `file://` may be blocked for ES Modules.

## Testing

Run the automated zero-dependency unit tests from the `proyek-07-habit-tracker/` folder:

```bash
node --test tests/habit-tracker.test.mjs
```

The test suite verifies legacy `v1` normalization (including habits without `timeOfDay`), validation rules, habit lifecycle transitions, scheduled-day-only streak math, 12-week heatmap & category/weekday analytics, single-habit calendar scoping, JSON import/export schema validation, and storage corruption protection.

## Statistics and streak rules

- Statistics and streaks only count **active habits**. Archived habits no longer add to targets or percentages.
- Total check-ins still include archived history, and archived check-ins remain visible in the calendar.
- Streaks count only scheduled days; unscheduled days are skipped and do not break streaks.
- Today being incomplete does not break a running streak; it only resets when a past scheduled day is missed.
- Future dates are ignored. **Current streak** and **longest streak** are calculated separately.

## Data and storage

Data is persisted in `localStorage` under `habitTracker.data.v1` and remains 100% backward-compatible with earlier `v1` records (missing `timeOfDay` normalizes cleanly to `"anytime"`):

```json
{
  "version": 1,
  "habits": [
    {
      "id": "habit-...",
      "name": "Membaca 15 menit",
      "description": "Luangkan waktu membaca buku tanpa gangguan layar.",
      "category": "learning",
      "color": "sky",
      "timeOfDay": "evening",
      "frequency": { "type": "daily", "days": [] },
      "createdOn": "2026-12-02",
      "updatedAt": "2026-12-02T08:00:00.000Z",
      "archivedAt": null
    }
  ],
  "checkins": {
    "habit-...": ["2026-12-02"]
  }
}
```

### Data recovery

- **Corrupted data**: never silently overwritten; mutations are locked until you download the raw data and confirm a reset.
- **Partial data**: valid records remain visible with a warning banner; invalid records are skipped.
- **Storage unavailable or full quota**: changes remain in memory while the tab is open with a clear warning banner.

## Directory structure

```text
proyek-07-habit-tracker/
├── index.html                   # Semantic layout, dialogs, popover toast, SVG icon sprite
├── style.css                    # Light editorial botanical design tokens, responsive layout, top-layer motion
├── README.md                    # Project documentation
├── js/
│   ├── app.js                   # App orchestration, shortcuts, dialogs, Undo, View Transitions, sync
│   ├── calendar.js              # Monthly grid and per-habit filtered day details
│   ├── checkins.js              # Check-in normalization and operations
│   ├── dates.js                 # Local dates, formatting, heatmap/month grids, midnight rollover
│   ├── habits.js                # Habit model, sessions, starter templates, validation, filtering, sorting
│   ├── stats.js                 # Streaks, 7/30-day progress, 12-week heatmap, weekday & category insights
│   ├── storage.js               # Versioned localStorage load/save and JSON backup export/import
│   └── ui.js                    # Safe DOM rendering, SVG ring, 7-day strips, heatmap, popover toast
└── tests/
    └── habit-tracker.test.mjs   # Zero-dependency node:test unit tests
```

## Tech stack

Semantic HTML5, CSS3, and vanilla JavaScript (ES Modules) with `localStorage`. No framework, bundler, backend, API key, or external runtime dependencies.

## Limitations

- Data is stored locally in the current browser and device; there is no cloud sync or user account (use **Cadangan & Pemulihan Data** to move JSON backups across devices).
- No background push notifications or browser reminders.
- Clearing site data or using private browsing mode can remove local browser storage.
