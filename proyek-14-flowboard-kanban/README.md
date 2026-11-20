# Project 14 — Flowboard: Kanban Task Manager

Flowboard is a four-column Kanban task manager that runs entirely in the browser. Users can create, edit, delete, move, and reorder tasks, with undo/redo, versioned local storage, and JSON import/export.

## Features

- **Four columns**: To Do, In Progress, Review, Done, each with a count and empty state.
- **Task CRUD** with title (required), description (optional), priority (Low/Medium/High), status, tags, and due date.
- **Drag-and-drop** to move cards between columns or reorder within a column (desktop).
- **Keyboard and touch alternatives** via card menu and status select in the detail dialog.
- **Search** by title and description.
- **Filters**: priority, label, due date (all/overdue/none), combined.
- **Statistics**: total, per-status counts, completion percentage, progress bar.
- **Undo/redo** with a 50-action limit (in-memory).
- **Versioned local storage** with validation and recovery.
- **JSON import/export** with validation and replace confirmation.
- **Responsive** layout for desktop, tablet, and mobile.
- **Accessibility**: semantic HTML, ARIA labels, keyboard navigation, focus management, `prefers-reduced-motion`.

## Tech stack

- HTML5
- CSS3 (custom properties, grid, flexbox, reduced motion)
- Vanilla JavaScript with ES Modules
- `localStorage` for persistence
- No framework, no build step, no backend

## Directory structure

```text
proyek-14-flowboard-kanban/
├── index.html          # Page structure, dialogs, and icon sprite
├── style.css           # Visual design and responsive rules
├── README.md
├── assets/
│   └── icon.svg
└── js/
    ├── app.js          # State orchestration, events, dialogs
    ├── board.js        # Board rendering and drag-and-drop
    ├── history.js      # Undo/redo stack
    ├── import-export.js # JSON import/export and validation
    ├── storage.js      # Versioned localStorage read/write
    ├── task-model.js   # Task model and validation
    └── ui.js           # DOM rendering helpers
```

## Prerequisites

- A modern browser supporting ES Modules, `<dialog>`, and `localStorage`.
- A local HTTP server (required because ES Modules do not work via `file://`).
- No installation, dependencies, or build process.

## Running

From the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-14-flowboard-kanban/
```

Alternatively, use a local static server such as Live Server.

## Usage

1. Click **Add task** or the `+` button on a column header to create a card.
2. Click a card title to view details and edit it.
3. Use the card menu to move, edit, or delete a task.
4. On desktop, drag cards to another column or to another position within the same column.
5. Use the search box, priority filter, label filter, and due-date filter. The **Reset filters** button restores the whole board.
6. Status can also be changed directly from the **Status** select in the detail dialog — the alternative for keyboard and touch devices.
7. Press `Escape` to close a dialog or menu. Focus returns to the trigger after the dialog closes.
8. Use **Export JSON** to download the board; **Import JSON** to replace it (with confirmation).

## Data and storage

Data is stored under the key:

```text
flowboard.tasks.v1
```

Data shape:

```json
{
  "version": 1,
  "tasks": [
    {
      "id": "task-...",
      "title": "Example task",
      "description": "Optional description",
      "status": "todo",
      "priority": "medium",
      "tags": ["work"],
      "dueDate": "2026-10-21",
      "createdAt": "2026-10-21T04:00:00.000Z",
      "updatedAt": "2026-10-21T04:00:00.000Z"
    }
  ]
}
```

Important behavior:

- Every successful change is saved and updates the save indicator in the header.
- Sample tasks are created only when the key does not exist yet.
- Deleting all tasks saves a valid empty array. The board stays empty after reload.
- If JSON is corrupted or the schema is unrecognized, the app shows a warning, locks writes, and **does not overwrite old data** until the user chooses **Reset data** and confirms.
- Reset writes a valid empty envelope. Sample data does not return after reset or reload.
- If part of the data is invalid, valid entries are still shown with a warning. Invalid entries are skipped; the next save writes cleaned data.
- If `localStorage` access is denied or the quota is full, changes still show while the tab is open, but the app displays a banner, toast, and clear save status.
- Data is local to the browser and profile. There is no sync across tabs, devices, or browsers.

To permanently clear the board, delete all cards through the UI. To restore sample data, run in the browser console:

```js
localStorage.removeItem("flowboard.tasks.v1");
location.reload();
```

## Testing

This repository includes 79 unit tests in `tests/`:

```powershell
cd proyek-14-flowboard-kanban
node --test tests/task-model.test.mjs tests/board.test.mjs tests/history.test.mjs tests/storage.test.mjs tests/import-export.test.mjs
```

Latest result: 79/79 passing on Node.js `v24.21.0`. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.

## Limitations

- Storage is local to the browser and may be lost if site data is cleared or browser storage is unavailable.
- No sync across tabs, accounts, collaboration, cloud backup, or import/export (beyond JSON).
- No undo after deletion; deletion is only protected by a confirmation dialog.
- Drag-and-drop relies on the HTML5 Drag and Drop API, so it is not relied on for touch devices. Use the card menu or change **Status** in the detail dialog.
- Card order cannot be changed by drag while filters are active. Status changes remain available through the menu and dialog.
- The board always shows all four statuses; there is no separate status filter.
- Labels are free text; there is no centralized label management.
- Due dates do not produce reminders or notifications, and are calculated as local dates.
- The display and dialogs depend on a modern browser supporting `<dialog>`, ES Modules, and modern CSS features. Recent Chrome, Edge, Firefox, and Safari are recommended.
- Accessibility covers keyboard, focus, ARIA labels, and basic visual contrast, but is not a formal audit with screen readers.
- Undo/redo history lives only in memory and is not persistent.

## Notes

- User text is rendered with `textContent` and the DOM API, not as HTML.
- Dialogs use the native `<dialog>` element for focus management and Escape-to-close.
- The layout is designed to avoid horizontal overflow, from small phones to wide desktops.
- Data is not encrypted; anyone with access to the browser profile or DevTools can read it.
- Two tabs open at the same time do not sync changes.
- Raw JSON import is validated before replacing the active board; foreign fields are rejected.

## Attribution

None — this project uses no external data sources or third-party services requiring attribution.
