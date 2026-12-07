# Project 14 — Flowboard: Kanban Task Manager

Flowboard is a four-column Kanban task manager (Indonesian UI) that runs entirely in the browser. Users can create, edit, inspect, delete, move, and reorder tasks, with 50-step undo/redo, versioned `localStorage` persistence, safe storage recovery, and validated JSON import/export.

## Features

- **Four columns**: To Do, In Progress, Review, and Done, each with a status indicator, item count, quick `+` add button, and empty state.
- **Starter sample board**: When no saved board exists in `localStorage`, Flowboard loads 6 curated starter tasks across the four columns (without writing to storage until you make a change). Clearing all tasks displays an empty-board banner with options to add a task or reload the sample board.
- **Task CRUD**: Title (required, max 120 chars), description (optional, max 2,000 chars), priority (`Low` / `Medium` / `High`), status, tags (up to 8 tags, 32 chars each), and due date, with live character counters and inline field validation.
- **Drag-and-drop**: Move cards across columns or reorder within a column via HTML5 Drag & Drop on desktop.
- **Keyboard & touch alternatives (WCAG 2.2 SC 2.5.7)**: Move cards between columns via the inline status `<select>`, reorder within a column using the Up (`↑`) / Down (`↓`) buttons on each card, and click any card title to open its detail modal.
- **Search & filters**: Search across title, description, and tags, combined with priority and due-date (`Semua`, `Terlambat`, `Tanpa tenggat`) filters, plus an empty-filter callout with one-click reset.
- **Board statistics**: Total count, completed count and percentage with `<progress>` bar, overdue count, and active undo/redo history depth.
- **Undo/redo**: Up to 50 steps in memory covering creation, edits, status moves, reordering, imports, and deletions (including a quick **Undo** button inside the delete toast).
- **Keyboard shortcuts**: `/` focuses search, `N` opens the new task dialog, `Esc` clears search or closes dialogs, and `Ctrl+Z` / `Ctrl+Shift+Z` (or `Ctrl+Y`) trigger undo/redo.
- **Versioned local storage & recovery**: Validates schema on load; if `localStorage` data is corrupted or unrecognized, Flowboard locks automatic writes so old data is never silently overwritten and offers an explicit **Reset penyimpanan** confirmation dialog.
- **JSON import/export**: Exports schema v1 JSON and validates size (max 1 MiB), schema version, fields, and task limits before replacing the board.
- **Responsive & accessible**: Adapts cleanly from desktop (4 columns) to tablet (2 columns) and mobile (1 column) with `44px` touch targets on coarse pointers, native `<dialog>` scroll containment, light-dismiss fallback, and `prefers-reduced-motion` support.

## Tech stack

- HTML5 (native `<dialog>`, `<progress>`, semantic landmarks)
- CSS3 (custom properties, grid, flexbox, `@starting-style`, `overscroll-behavior`, `prefers-reduced-motion`)
- Vanilla JavaScript with ES Modules
- `localStorage` for persistence
- Strict Content Security Policy (`default-src 'self'`, `connect-src 'none'`, no external fonts or inline styles)
- No framework, no build step, no backend

## Directory structure

```text
proyek-14-flowboard-kanban/
├── index.html          # Page structure, inline SVG icons, and native dialogs
├── style.css           # Mineral Workbench visual design and responsive rules
├── README.md
├── assets/
│   └── icon.svg
├── js/
│   ├── app.js          # State orchestration, starter board, shortcuts, drag-and-drop
│   ├── board.js        # Board state operations, filtering, counts, and validation
│   ├── history.js      # 50-step in-memory undo/redo stack
│   ├── import-export.js # JSON import/export and strict validation
│   ├── storage.js      # Versioned localStorage read/write and v0 migration
│   ├── task-model.js   # Task normalization, validation, and due-date helpers
│   └── ui.js           # Safe DOM rendering, toast actions, and dialog fallbacks
└── tests/
    ├── board.test.mjs
    ├── history.test.mjs
    ├── import-export.test.mjs
    ├── storage.test.mjs
    └── task-model.test.mjs
```

## Prerequisites

- A modern browser supporting ES Modules, `<dialog>`, and `localStorage`.
- A local HTTP server (required because ES Modules do not work via `file://`).
- Node.js 24 (or any version supporting `node:test` and ES Modules) to run unit tests.

## Running

From the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-14-flowboard-kanban/
```

## Usage

1. On first visit, explore the 6 starter tasks or click **Tambah tugas** (or press `N`, or click `+` on any column) to create a new card.
2. Click any card title to inspect full details (including all tags and timestamps) and jump to editing.
3. Reorder cards within a column by dragging on desktop or clicking the Up/Down buttons; move cards across columns by dragging or changing the card's status dropdown.
4. Filter using the search input (shortcut `/`), priority dropdown, or due-date dropdown. Click **Reset filter** to restore the full board.
5. Press `Ctrl+Z` (or click **Undo** in the header or delete toast) to revert changes; `Ctrl+Shift+Z` / `Ctrl+Y` to redo.
6. Use **Ekspor JSON** to download a backup, or **Impor JSON** to validate and replace the current board after confirmation.

## Data and storage

Data is stored under the key:

```text
flowboard.board
```

Data shape:

```json
{
  "app": "flowboard",
  "schemaVersion": 1,
  "savedAt": "2026-12-07T08:00:00.000Z",
  "board": {
    "columns": {
      "todo": [
        {
          "id": "task-...",
          "title": "Example task",
          "description": "Optional description",
          "tags": ["work"],
          "priority": "medium",
          "status": "todo",
          "dueDate": "2026-12-10",
          "createdAt": "2026-12-07T08:00:00.000Z",
          "updatedAt": "2026-12-07T08:00:00.000Z"
        }
      ],
      "in-progress": [],
      "review": [],
      "done": []
    }
  }
}
```

Important behavior:

- Starter tasks load in memory on first visit (`flowboard.board` absent) and persist as soon as you create, edit, move, or delete a task.
- Deleting all tasks saves a valid empty board; sample tasks do not automatically return on reload.
- If `localStorage` JSON is corrupted or unrecognized, Flowboard displays a recovery banner, locks writes so old data is not overwritten, and lets you explicitly **Reset penyimpanan** after confirmation.
- Legacy `schemaVersion: 0` payloads are automatically migrated to `schemaVersion: 1` on load.

## Testing

This project includes 81 unit tests in `tests/`:

```powershell
cd proyek-14-flowboard-kanban
node --test tests/task-model.test.mjs tests/board.test.mjs tests/history.test.mjs tests/storage.test.mjs tests/import-export.test.mjs
```

## Limitations

- Storage is local to the browser profile; there is no cloud sync, multi-tab real-time sync, or account system.
- Drag-and-drop uses the HTML5 Drag and Drop API and is disabled while filters are active; use each card's Up/Down buttons and status dropdown on touch devices, keyboard navigation, or filtered views.
- Tags are free-form text (up to 8 per card, 32 characters each); up to 4 tags display on the board card, with all tags visible in the detail dialog.
- Undo/redo history lives in memory only and resets on page reload.

## Notes

- User text is rendered exclusively via `textContent` and safe DOM APIs, never `innerHTML`.
- All SVGs are authored inline with `aria-hidden="true"` when paired with visible or `aria-label` text.
- The strict Content Security Policy blocks external requests (`connect-src 'none'`) and inline styles (`style-src 'self'`).

## Attribution

None — this project uses no external data sources, icon CDNs, or third-party services requiring attribution.
