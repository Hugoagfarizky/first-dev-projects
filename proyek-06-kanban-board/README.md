# Project 06 — Kanban Board

Kanban Board is a local-first, three-column task workbench for organizing tasks, subtasks, WIP limits, priorities, deadlines, and progress entirely in the browser. All task data and board preferences are persisted locally in `localStorage` and synchronized across tabs on the same origin—without an account, backend, API, build tool, or external runtime dependencies.

## Features

- **Light Mineral Studio Theme & Motion Craft**: Strictly light editorial workbench palette (`color-scheme: light`) built on a crisp cool-mineral canvas (`#eef2f0`), frosted-glass sticky topbar, subtle tinted column washes, elevated Bento KPI cards, flat urgency-colored priority badges paired with flat pine-green label/due-date chips, View Transitions (`view-transition-class`) for smooth card gliding across columns and reorders, and smooth exponential ease-out micro-interactions.
- **Three Fixed Columns with WIP Limits**: **To Do**, **In Progress** (default WIP limit `3`, live pulsing status indicator when active), and **Done**, each with card/WIP counters (`count / limit`), non-blocking WIP overflow warnings, per-column empty states, and a **Bersihkan** action on **Done**.
- **Bento Overview Deck & SVG Completion Ring**: Signature pine-ink completion centerpiece card with an animated SVG progress ring and dual-segment pine/jade flow bar, paired with elevated Bento metric tiles (Total, To Do, In Progress, Done, plus clickable *Tenggat dekat* and *Prioritas tinggi* quick-filter tiles).
- **Inline Quick-Add, Inline Card Subtasks & Detailed Task Dialog**:
  - Add tasks in one line directly inside any column via **Tambah cepat** (`Enter` to create, `Detail` to expand into the full dialog with the draft title preserved).
  - Expand and toggle subtasks directly inline on any card via the collapsible checklist progress row without opening a modal—updates persist immediately to `localStorage`.
  - Create or edit tasks with required title (`0/120` counter, post-interaction validation), optional description (`0/1000` counter), status, segmented radio priority (*Rendah*, *Sedang*, *Tinggi*), label with quick-pick chips, due date with quick presets (*Hari ini*, *Besok*, *+3 hari*, *+7 hari*, *Hapus*), and an interactive **Checklist subtugas** (up to 20 items).
- **Card Density Switch**: Toggle between **Nyaman** (full preview with description, subtasks, and metadata) and **Ringkas** (compact dense scan view).
- **Desktop Drag-and-Drop + Full Keyboard/Touch Alternatives**:
  - Drag cards between columns or reorder within a column with drop-target and insertion-line indicators (active in *Urutan manual* with no filters).
  - Every card includes a 1-click quick-advance (`›`) button to progress *To Do → In Progress → Done*, plus a `⋯` menu supporting moving to other columns, **Naikkan** / **Turunkan** reordering, **Edit detail**, **Duplikat tugas**, and **Hapus tugas**.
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

- Semantic HTML5 (`<search>`, `<dialog closedby="any">`, `popover="manual"`, `<fieldset>`/`<legend>`, `<meta name="color-scheme" content="light">`)
- CSS3 (`color-scheme`, `:has()`, `:user-invalid`, `appearance: base-select`, `@starting-style`, `transition-behavior: allow-discrete`, `overscroll-behavior`, `forced-colors`)
- Vanilla JavaScript with ES Modules (safe DOM rendering exclusively via `textContent` and DOM APIs—no `innerHTML` with user data)
- `localStorage` with cross-tab `storage` sync
- Inline SVG icon sprite and geometric favicon

No framework, build tool, backend, API, or external dependencies.

## Directory structure

```text
proyek-06-kanban-board/
├── index.html          # Semantic layout, dialogs, toast region, and icon sprite
├── style.css           # Warm light studio design tokens, responsive grid, top-layer transitions, a11y
├── README.md           # Project documentation
└── js/
    ├── app.js          # State, events, dialogs, top-layer fallbacks, drag-and-drop, shortcuts, import/export
    ├── storage.js      # localStorage read/write for tasks, prefs, and failure handling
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
