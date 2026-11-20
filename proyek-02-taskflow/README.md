# Project 02 — TaskFlow

TaskFlow is a personal task manager that runs entirely in the browser. It helps users record tasks, set priorities and deadlines, then track progress without an account or backend.

No framework, build process, CDN, external fonts, or third-party services. All task data is stored in `localStorage` in the browser used.

## Goal

TaskFlow was built as an exercise in creating a clean, accessible CRUD app with semantic HTML, modern CSS, and vanilla JavaScript. The focus is a simple workflow: add tasks, work on them, complete them, and review.

## Features

- **Task dashboard** — total tasks, active tasks, completed tasks, and high-priority tasks.
- **Create tasks** — required title, optional description, low/medium/high priority, and optional due date.
- **Edit and delete** — update task data or remove it via a confirmation dialog.
- **Complete and reopen** — mark a task as done or move it back to the active list.
- **Filters** — view all tasks, active tasks, completed tasks, or high-priority tasks from the sidebar or the compact navigation on small screens.
- **Title search** — filter the view by title, with a clear-search button and dedicated empty states.
- **Local storage** — data is saved after every change and loaded again when the page is reopened.
- **Clear empty states** — distinct guidance for an empty list, empty filter results, and a search with no matches.
- **Input feedback** — inline title validation and short toasts for add, edit, complete, and delete actions.
- **Sample tasks** — four sample tasks are created only if no data is stored yet. A banner provides an action to remove them after confirmation.
- **Storage failure handling** — read/write errors are caught, the app keeps running in memory, and an explanatory banner is shown.
- **Responsive and accessible** — keyboard-friendly controls, semantic landmarks, visible focus, skip link, native dialogs, safe DOM rendering, and `prefers-reduced-motion` support.

## Tech stack

- HTML5
- CSS3 (custom properties, grid, flexbox, media query, reduced motion)
- Vanilla JavaScript (ES2020+, no dependencies)
- Browser `localStorage`

## Directory structure

```text
proyek-02-taskflow/
├── index.html   # Page structure and dialogs
├── style.css    # Layout, theme, responsive states, and reduced motion
├── script.js    # Task state, rendering, filters, and storage
└── README.md
```

## Prerequisites

A modern browser supporting JavaScript, `localStorage`, and the `<dialog>` element. No installation, dependencies, or build process.

## Running

1. Open `proyek-02-taskflow/index.html` directly in a modern browser, or
2. Run a static server from the repository root, for example:

   ```bash
   python -m http.server 8000
   ```

   Then open:

   ```text
   http://localhost:8000/proyek-02-taskflow/
   ```

JavaScript must be enabled for the app to run. Once the files are available locally, the app requires no internet connection.

## Data and storage

- Task data is stored under the key **`taskflow.tasks.v1`**.
- Sample tasks are created only if that key does not exist yet. If all tasks are deleted, the empty list is kept and samples are not recreated.
- The **Remove samples** action on the banner removes only sample tasks; user-created tasks remain.
- Data is tied to the current browser and profile. Data is not synced across browsers, devices, or incognito/private mode.
- Deleting site data, using another profile, or blocking storage can remove access to stored data.
- If `localStorage` is unavailable or full, TaskFlow shows a warning and keeps running in the current tab, but changes may be lost after a reload.

## Testing

This repository includes no automated test suite. Suggested manual checks:

1. Add a task with a title, priority, and due date; confirm the task appears and the summary updates.
2. Try saving an empty title and confirm validation shows.
3. Edit a task, mark it complete, then reopen it.
4. Test the all/active/completed/high-priority filters and title search.
5. Delete a task via the confirmation dialog, then reload the page.
6. Test the full flow at desktop and phone widths.

This documentation update did not run browser tests.

## Limitations

- Single-user, offline-first app; no backend, sync, notifications, or multi-device support.
- Data is stored only in the browser and may be lost if site data is cleared.
- Storage capacity follows the browser's `localStorage` limits.
- The display and dialogs require a modern browser supporting `<dialog>` and the CSS features used.

## Implementation notes

- User text is rendered with `textContent` and the DOM API, not as HTML.
- Dialogs use the native `<dialog>` element for focus management and Escape-to-close.
- The layout is designed to avoid horizontal overflow, from small phones to wide desktops.
