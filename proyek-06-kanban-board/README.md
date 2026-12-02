# Project 06 — Kanban Board

Kanban Board is a local-first, three-column task workbench for organizing tasks, subtasks, WIP limits, priorities, deadlines, and progress entirely in the browser. All task data and board preferences are persisted locally in `localStorage` and synchronized across tabs on the same origin—without an account, backend, API, build tool, or external runtime dependencies.

## Features

- **Adaptive Light & Dark Studio Theme**: Follows the OS color scheme by default (`color-scheme: light dark` and `light-dark()` with `@media (prefers-color-scheme: dark)` fallbacks), with a three-state theme selector (*Sistem*, *Terang*, *Gelap*) inside **Pengaturan**, FOUC-prevention inline script, and cross-tab `storage` sync.
- **Three Fixed Columns with WIP Limits**: **To Do**, **In Progress** (default WIP limit `3`), and **Done**, each with card/WIP counters (`count / limit`), non-blocking WIP overflow warnings, per-column empty states, and a **Bersihkan** action on **Done**.
- **Interactive Overview Strip**: Displays Total, To Do, In Progress, Done, clickable quick-filter KPI tiles (*Tenggat dekat* with overdue alerts and *Prioritas tinggi*), and a dual-segment completion progress bar showing Done and In Progress shares.
- **Inline Quick-Add & Detailed Task Dialog**:
  - Add tasks in one line directly inside any column via **Tambah cepat** (`Enter` to create, `Detail` to expand into the full dialog with the draft title preserved).
  - Create or edit tasks with required title (`0/120` counter, post-interaction validation), optional description (`0/1000` counter), status, segmented radio priority (*Rendah*, *Sedang*, *Tinggi*), label with deterministic muted color tones and quick-pick chips, due date with quick presets (*Hari ini*, *Besok*, *+3 hari*, *+7 hari*, *Hapus*), and an interactive **Checklist subtugas** (up to 20 items with per-card progress bar).
- **Card Density Switch**: Toggle between **Nyaman** (full preview with description, subtasks, and metadata) and **Ringkas** (compact dense scan view).
- **Desktop Drag-and-Drop + Full Keyboard/Touch Alternatives**:
  - Drag cards between columns or reorder within a column with drop-target and insertion-line indicators (active in *Urutan manual* with no filters).
  - Every card's `⋯` menu supports moving to other columns, **Naikkan** / **Turunkan** reordering, **Edit detail**, **Duplikat tugas**, and **Hapus tugas**.
- **Search, Multi-Facet Filtering & Sorting**:
  - Semantic `<search>` bar (`/`) matching titles, descriptions, labels, and subtask text (`Esc` to clear, IME-safe).
  - Filter by **Prioritas**, **Label** (including *Tanpa label*), and **Tenggat** (*Terlambat*, *Hari ini & besok*, *7 hari ke depan*, *Tanpa tenggat*), with removable active filter chips.
  - Sort columns by **Urutan manual (Drag)**, **Prioritas tertinggi**, **Tenggat terdekat**, or **Terbaru diperbarui**.
- **Undoable Deletions & Top-Layer Toast**: Deleting a task, clearing **Done**, or replacing the board via JSON import shows a confirmation dialog followed by a native `popover="manual"` top-layer toast with a 6-second **Urungkan** (Undo) recovery action (pauses auto-dismiss on hover/focus, includes explicit `popovertargetaction="hide"` dismiss control, and announces via `ariaNotify()` with a live-region fallback).
- **JSON Backup & Restore**: Export all tasks to a timestamped JSON file and import backups with full schema validation and confirmation inside **Pengaturan**.
- **Keyboard Shortcuts & Midnight Rollover**: `N` (new task), `/` (search), `?` (shortcuts reference), `Esc` (close dialog/menu/quick-add or clear search). Relative due dates (*Hari ini*, *Besok*, *Terlambat*) and the header date refresh automatically across midnight.
- **Storage Resilience & Backward Compatibility**: Preserves compatibility with existing `kanbanBoard.tasks.v1` tasks (missing `subtasks` normalize cleanly to `[]`), protects corrupted data from silent overwrite until explicit confirmed reset, skips partial invalid records with a warning, and handles unavailable or full storage gracefully.
- **Modern Web Platform & Accessibility**: Native `<dialog closedby="any">` with pointer-bounds light-dismiss fallback, modal `overscroll-behavior: contain`, `@starting-style` + `transition-behavior: allow-discrete` top-layer transitions with runtime display-transition probe fallback, progressive `appearance: base-select`, `:user-invalid` ARIA sync, `forced-colors: active`, coarse-pointer touch targets, and `prefers-reduced-motion` support.

## Tech stack

- Semantic HTML5 (`<search>`, `<dialog closedby="any">`, `popover="manual"`, `<fieldset>`/`<legend>`, `<meta name="color-scheme">`)
- CSS3 (`color-scheme`, `light-dark()`, `:has()`, `:user-invalid`, `appearance: base-select`, `@starting-style`, `transition-behavior: allow-discrete`, `overscroll-behavior`, `forced-colors`)
- Vanilla JavaScript with ES Modules (safe DOM rendering exclusively via `textContent` and DOM APIs—no `innerHTML` with user data)
- `localStorage` with cross-tab `storage` sync
- Inline SVG icon sprite and geometric favicon

No framework, build tool, backend, API, or external dependencies.

## Directory structure

```text
proyek-06-kanban-board/
├── index.html          # Semantic layout, FOUC theme script, dialogs, toast region, and icon sprite
├── style.css           # Adaptive Light/Dark design tokens, responsive grid, top-layer transitions, a11y
├── README.md           # Project documentation
└── js/
    ├── app.js          # State, events, dialogs, top-layer fallbacks, drag-and-drop, shortcuts, import/export
    ├── storage.js      # localStorage read/write for tasks, prefs, theme, and failure handling
    ├── tasks.js        # Task & subtask model, validation, normalization, sorting, filtering, WIP & stats
    └── ui.js           # Safe DOM rendering for cards, columns, stats, filter chips, subtasks, and ARIA announcements
```

## Prerequisites

- A modern browser supporting ES Modules, `<dialog>`, and modern CSS features.
- A local static HTTP server; no package installation, build step, or API key required.

## Running

Because the app uses ES Modules, run it through a local HTTP server from the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-06-kanban-board/
```

Alternatively, use the **Live Server** extension in VS Code on `proyek-06-kanban-board/index.html`. Opening `index.html` directly via `file://` is not recommended because browsers restrict ES Module loading over `file://`.

## Data and storage

- **`kanbanBoard.tasks.v1`** — Stores `{ "version": 1, "tasks": [...] }`, where each task includes `id`, `title`, `description`, `status`, `priority`, `label`, `dueDate`, `subtasks`, `createdAt`, `updatedAt`, and `order`.
  - Sample tasks (6 cards across all 3 columns) are seeded **only** on first visit when this key does not exist yet.
  - Deleting all tasks saves an empty array; reloading keeps the board empty (samples can be loaded manually via **Muat contoh tugas** in the empty state).
  - If stored JSON is corrupted or unrecognized, writes are locked and old data is preserved until the user explicitly confirms **Reset data**.
- **`kanbanBoard.prefs.v1`** — Stores card density (`comfortable` or `compact`), sort mode (`manual`, `priority`, `due`, `updated`), and per-column WIP limits.
- **`color-scheme`** — Optional theme override (`"light"` or `"dark"`), shared across projects on the same origin; removed when reverting to system default (*Sistem*).

To restore first-visit sample data via DevTools console:

```js
localStorage.removeItem("kanbanBoard.tasks.v1");
location.reload();
```

## Verification

This project does not ship a dedicated automated test suite. Verification performed on this upgrade:

1. **JavaScript syntax checks**: `node --check` passed on `js/tasks.js`, `js/storage.js`, `js/ui.js`, and `js/app.js`.
2. **Core model assertions (Node)**: Verified sample seeding, stats, title validation, subtask creation, column reordering/moving, task duplication, subtask search filtering, Done column clearing, v1 backward-compatible normalization, JSON import validation, and preference normalization.
3. **Live browser verification** (`http://localhost:8766/proyek-06-kanban-board/`):
   - **Desktop Light & Dark modes (`1280×800`)**: 6 sample tasks seeded cleanly with subtask progress bars, `33%` completion, crisp contrast in both themes, `0px` horizontal overflow, and `0` console errors.
   - **Inline Quick-Add & WIP limits**: Adding two cards in *In Progress* updated the counter to `4 / 3` and displayed the WIP warning banner.
   - **Task Dialog & Subtasks**: Verified empty-title validation error, created a high-priority task with due-date preset and 2 subtasks, and confirmed `0/2 langkah` rendered on the card.
   - **Search, Active Filter Chips & KPI Tiles**: Verified search filtering, chip removal, and *Prioritas tinggi* KPI tile toggle (`aria-pressed`).
   - **Delete Confirmation & Undo Toast**: Verified deleting a card via the card menu, top-layer toast with **Urungkan**, and full restoration on Undo.
   - **Mobile viewport (`390×844`)**: Verified stacked vertical columns and compact header with `0px` horizontal overflow and `0` console errors.

## Limitations

- Single-user, local-only workspace; no cloud sync, multi-device sync, accounts, or notifications/reminders.
- The interface is in Indonesian.
- HTML5 Drag-and-Drop is desktop-oriented; touch and keyboard users should use the card menu (`⋯`) to move or reorder cards.
- Drag-and-drop reordering is disabled while filters are active or when an automatic sort mode is selected (switch back to *Urutan manual* to reorder).
