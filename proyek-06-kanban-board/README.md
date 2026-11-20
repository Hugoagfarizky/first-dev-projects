# Project 06 — Kanban Board

Kanban Board is a three-column task board for managing personal tasks entirely in the browser. Users can create, edit, delete, move, and reorder task cards, then filter the board by search, priority, and label. All changes are saved automatically to `localStorage` without an account, backend, API, or external dependencies.

## Features

- Three fixed columns: **To Do**, **In Progress**, and **Done**, each with a card count and an empty state.
- Add, view details, edit, and delete tasks with confirmation before deletion.
- Task fields: required title, optional description, status, Low/Medium/High priority, optional label, optional due date, plus created and updated timestamps.
- Stable, unique task IDs, not array indices.
- Desktop drag-and-drop to move cards between columns or reorder within a column.
- Drop target feedback, position indicators, duplicate prevention, and safe recovery when a drag is cancelled.
- Keyboard and touch alternatives via the card menu and status selection in the detail dialog.
- Title and description search, priority filter, label filter, combination of all three, and a clear-filters control.
- Total, per-status counts, completion percentage, and progress bar; safe when the board is empty.
- Autosave after create, edit, delete, status change, and reorder.
- Handling of corrupted data, partial data, storage access failures, and storage quota.
- Accessible dialogs, focus management, visible focus, Escape support, and non-intrusive toasts.
- Responsive layout for desktop, tablet, and mobile without page-level horizontal overflow.
- `prefers-reduced-motion` support.

## Tech stack

- Semantic HTML5
- CSS3 (custom properties, grid, flexbox, light animations)
- Vanilla JavaScript with ES Modules
- `localStorage`
- Inline SVG for icons and favicon

No framework, build tool, backend, API, paid service, new dependency, or API key.

## Directory structure

```text
proyek-06-kanban-board/
├── index.html          # App markup, dialogs, and icon sprite
├── style.css           # Visual design and responsive rules
├── README.md           # Project documentation
└── js/
    ├── app.js          # State, event, dialog, filter, and drag-and-drop orchestration
    ├── storage.js      # localStorage read/write and failure handling
    ├── tasks.js        # Task model, validation, ordering, filtering, and statistics
    └── ui.js           # Card, column, statistics, dialog, and toast rendering
```

## Prerequisites

- A modern browser supporting ES Modules, `<dialog>`, and the CSS features used.
- A local HTTP server; no package installation, build step, API key, or extra configuration.

## Running

The app uses ES Modules, so run it through a local HTTP server. From the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-06-kanban-board/
```

Alternatively, use the **Live Server** extension in VS Code on `proyek-06-kanban-board/index.html`.

Opening `index.html` directly via `file://` is not recommended because the browser may block loading JavaScript modules.

## Usage

1. Click **New task** or the `+` button on a column header to create a card.
2. Click a card title to view details and edit it.
3. Use the `⋮` menu on a card to move, edit, or delete the task.
4. On desktop, drag cards to another column or to another position within the same column.
5. Use the search box, priority filter, and label filter. The **Clear filters** button restores the whole board.
6. Status can also be changed directly from the **Status** select in the detail dialog. This is the alternative for keyboard and touch devices.
7. Press `Escape` to close a dialog or menu. Focus returns to the trigger after the dialog closes.

## Data and storage

Data is stored under the key:

```text
kanbanBoard.tasks.v1
```

Data shape:

```json
{
  "version": 1,
  "tasks": []
}
```

Important behavior:

- Every successful change is saved and updates the save indicator in the header.
- **Sample tasks are created only when the key does not exist yet.** After that, samples are not re-added on every reload.
- Deleting all tasks saves a valid empty array. The board stays empty after reload and does not show samples again.
- If the JSON is corrupted or the schema is unrecognized, the app shows a warning, locks writes, and **does not overwrite old data** until the user chooses **Reset data** and confirms.
- Reset writes a valid empty envelope. Sample data does not return after reset or reload. To show samples again, delete the key via DevTools and reload.
- If part of the data is invalid, valid entries are still shown with a warning. Invalid entries are skipped; the next save writes cleaned data.
- If `localStorage` access is denied or the quota is full, changes still show while the tab is open, but the app displays a banner, toast, and clear save status.
- Data is local to the browser and profile. There is no sync across tabs, devices, or browsers.

To permanently clear the board, delete all cards through the UI. To restore sample data, run in the browser console:

```js
localStorage.removeItem("kanbanBoard.tasks.v1");
location.reload();
```

## Testing

This repository includes no test runner, unit test scripts, browser test harness, logs, or reported results. Claims of unit tests and browser tests from earlier versions cannot be verified from the repository, so no result numbers are stated. The following checklist can be used for manual verification.

### Scenario checklist

| No | Scenario | Expected result |
| --- | --- | --- |
| 1 | Open the app for the first time | Six sample tasks appear, two per column, statistics 6 and 33% |
| 2 | Add a valid task | Card appears in the selected column, statistics and storage update |
| 3 | Save an empty title | Validation shows, dialog stays open, focus returns to the title |
| 4 | Edit a task | ID and `createdAt` stay the same, `updatedAt` changes, change is saved |
| 5 | Open details then cancel | No data change and focus returns to the trigger |
| 6 | Tab and Escape in a dialog | Focus stays inside the dialog; Escape closes and returns focus |
| 7 | Search by title | Only matching cards are shown |
| 8 | Search by description | Cards containing the keyword in the description are also found |
| 9 | Priority filter | Only cards with the selected priority are shown |
| 10 | Label filter | Only cards with the selected label are shown |
| 11 | Combine search, priority, and label | Results follow all conditions at once |
| 12 | Clear filters and search with no results | Controls return to all, empty filter state shows correctly |
| 13 | Filters do not change data | `localStorage` content is identical before and after filtering |
| 14 | Statistics after add/edit/move/delete | Total, status counts, and percentage always match the data |
| 15 | Empty board | Statistics 0, percentage 0%, global and per-column empty states show |
| 16 | Reorder within the same column | Card order changes and is saved |
| 17 | Move a card between columns | Status changes, no duplicates, statistics update |
| 18 | Cancel a drag | No data or order change |
| 19 | Drag with filters active | Reorder is disabled; card menu and dialog remain the alternative |
| 20 | Reload after changes | Data, status, and order stay the same; samples are not duplicated |
| 21 | Delete all tasks then reload | Board stays empty; samples do not reappear |
| 22 | Delete with confirmation | Cancel keeps the task; confirm removes it |
| 23 | Corrupted JSON data | Old data is not overwritten; reset only after confirmation |
| 24 | Partial schema data | Valid data still shows, invalid entries are skipped with a warning |
| 25 | `localStorage` access failure | App still displays and shows a clear message |
| 26 | Storage quota full | In-memory changes are kept, failure is reported, then recoverable |
| 27 | Viewports 1440, 1024, 820, and 390 px | No page-level horizontal overflow; mobile dialog stays in viewport |
| 28 | Browser console | No JavaScript errors or exceptions |

### Testing notes

Tests are not re-run in this documentation update; no test results are claimed. Use the checklist above to verify app behavior directly in the browser.

## Limitations

- Storage is local to the browser and may be lost if site data is cleared or browser storage is unavailable.
- No sync across tabs, accounts, collaboration, cloud backup, or import/export.
- No undo after deletion; deletion is only protected by a confirmation dialog.
- Drag-and-drop relies on the HTML5 Drag and Drop API, so it is not relied on for touch devices. Use the card menu or change **Status** in the detail dialog.
- Card order cannot be changed by drag while filters are active. Status changes remain available through the menu and dialog.
- The board always shows all three statuses; there is no separate status filter.
- Labels are free text; there is no centralized label management.
- Due dates do not produce reminders or notifications, and are calculated as local dates.
- The display and dialogs depend on a modern browser supporting `<dialog>`, ES Modules, and modern CSS features. Recent Chrome, Edge, Firefox, and Safari are recommended.
- Accessibility covers keyboard, focus, ARIA labels, and basic visual contrast, but is not a formal audit with screen readers.
