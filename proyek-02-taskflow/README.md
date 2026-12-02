# Project 02 — TaskFlow

TaskFlow is a calm, local-first personal task manager that runs entirely in the browser. It helps users capture tasks quickly, organize priorities and deadlines, and track daily completion without an account or backend.

No framework, build process, CDN, external fonts, or third-party services. All task data and preferences are stored locally in browser `localStorage`.

## Goal

TaskFlow was built as an exercise in creating a modern, accessible CRUD web app with semantic HTML, modern CSS, and vanilla JavaScript—featuring a freestanding slanted layered-blade **T+F** geometric logo, a Floating Bento Light & Dark monochrome workspace with emerald-teal accents, a circular SVG completion ring, and a hairline-divided task sheet.

## Features

- **Adaptive Light & Dark Bento theme** — Follows the system color scheme (`color-scheme: light dark` and `light-dark()` with `@media (prefers-color-scheme: dark)` fallbacks), with a floating circular toggle, FOUC-prevention inline script, and cross-tab `storage` sync.
- **Slanted layered-blade T+F logo & Bento overview** — Freestanding multi-tone geometric **T+F** SVG mark and favicon, floating pill-nav sidebar, expandable pill search in the topbar, signature charcoal completion card with an animated SVG progress ring, and four clickable Bento metric tiles (*Total*, *Active*, *Done*, *High priority*).
- **Quick-add capture bar** — Add a task in a single line (title, priority, optional due date) and press `Enter`, without opening a modal.
- **Detailed task modal** — Create or edit tasks with a required title (0/120 counter, post-interaction blur validation), optional multiline notes (0/500 counter), segmented radio priority selector (*Low*, *Medium*, *High*), optional due date, and quick due-date preset chips (*Today*, *Tomorrow*, *Next week*, plus contextual *Clear date*).
- **Complete, reopen & clear completed** — Toggle completion with accessible checkboxes, or clear all completed tasks with confirmation.
- **Undoable deletions & top-layer toast** — Deleting a task or clearing completed tasks provides an **Undo** action inside a native `popover="manual"` top-layer toast notification (pauses auto-dismiss on hover/focus, includes explicit `popovertargetaction="hide"` dismiss button, and highlights restored/new tasks).
- **Five filters & smart visibility** — Switch between *All Tasks*, *Active*, *Due Soon* (overdue or due today), *High Priority*, and *Completed* from the sidebar or sticky compact mobile rail (with edge-fade overflow hints). Adding a task that would be hidden by the active filter or search automatically switches back to *All Tasks* so the new task is immediately visible.
- **Search & sorting** — Semantic `<search>` input across both task titles and notes (press `/` to focus, `Esc` to clear, IME-safe), and sort by *Smart order*, *Due date*, *Priority*, *Newest first*, or *Title (A–Z)*.
- **Keyboard shortcuts & date rollover** — Press `N` to open the New Task modal and `/` to jump to search when not typing in a field (guarded for IME composition). Relative due labels and the header date refresh automatically across midnight and on tab visibility return.
- **Sample tasks & storage resilience** — Four English sample tasks seed only on first load (when no key exists) with a dismissible **Remove samples** banner. Corrupted storage is backed up locally (`taskflow.tasks.backup.v1`) before starting clean, read failures keep the app usable in memory without overwriting existing storage, and tasks/preferences stay synchronized across open tabs via `storage` events.
- **Modern web platform & accessibility** — Native `<dialog closedby="any">` with pointer-bounds light-dismiss fallback, modal `overscroll-behavior: contain`, native `popover="manual"` toast with `@starting-style` / `transition-behavior: allow-discrete` transitions, semantic `<search>` and `<fieldset>`/`<legend>` radio controls, `aria-pressed` filter metrics, task-disambiguated action button names, semantic `<ul>`/`<li>` task list, skip link, `forced-colors: active` support, coarse-pointer touch targets, mobile zoom-safe `max(1rem, 1em)` inputs, and opt-in motion.

## Tech stack

- HTML5 (semantic landmarks including `<search>`, `<fieldset>`/`<legend>`, `<dialog closedby="any">`, `popover="manual"`, `<progress>`, `<meta name="color-scheme">`)
- CSS3 (`color-scheme`, `light-dark()`, `:has()`, `:popover-open`, `appearance: base-select`, `@starting-style`, `transition-behavior: allow-discrete`, `overscroll-behavior`, `mask-image`, `forced-colors`)
- Vanilla JavaScript (ES2020+, safe DOM rendering, `localStorage` with raw backup & cross-tab `storage` sync, `ariaNotify` with live-region fallback)

## Directory structure

```text
proyek-02-taskflow/
├── index.html   # Page structure, FOUC-prevention theme script, and native dialogs
├── style.css    # Adaptive Light/Dark tokens, editorial layout, top-layer transitions, a11y
├── script.js    # Task state, sorting/filtering, quick-add, shortcuts, undo toast, storage
└── README.md
```

## Prerequisites

A modern browser supporting JavaScript, `localStorage`, and the native `<dialog>` element. No installation, dependencies, or build process required.

## Running

1. Open `proyek-02-taskflow/index.html` directly in a modern browser (`file://`), or
2. Run a local static HTTP server from the repository root:

   ```powershell
   python -m http.server 8000
   ```

   Then open:

   ```text
   http://localhost:8000/proyek-02-taskflow/
   ```

JavaScript must be enabled for the app to run. Once the files are available locally, the app requires no internet connection.

## Data and storage

- **`taskflow.tasks.v1`** — Stores the task array (`id`, `title`, `description`, `priority`, `dueDate`, `completed`, `createdAt`, `sample`). Sample tasks are created only if this key does not exist yet; deleting all tasks keeps an empty list and does not recreate samples.
- **`taskflow.tasks.backup.v1`** — Automatic raw backup saved locally if stored JSON is corrupted or contains invalid records before starting clean.
- **`taskflow.prefs.v1`** — Stores the selected sort preference (`smart`, `due`, `priority`, `newest`, `title`).
- **`color-scheme`** — Optional Light/Dark theme override (`"light"` or `"dark"`), shared with Project 01 so theme choice stays consistent on the same origin; removed when reverting to system preference.
- Data is tied to the current browser profile and stays synced across open tabs on the same origin, but is not synced across browsers, devices, or private/incognito windows.
- If `localStorage` cannot be read, TaskFlow displays a warning banner, stays usable in memory for the current tab, and avoids overwriting existing stored data.

## Testing

This project includes no automated test suite. Verification performed:

1. JavaScript syntax check (`node --check proyek-02-taskflow/script.js`).
2. Live browser verification across desktop (`1280×800`) and mobile (`390×844`) viewports in both Light and Dark modes with 0 console errors and 0 horizontal overflow.
3. Theme toggle persistence across page reload and clean reset back to system default.
4. Quick-add capture, modal create/edit with empty-title validation and due-date preset chips, completion toggle, and `<progress>` bar updates.
5. All five filters (*All*, *Active*, *Due Soon*, *High Priority*, *Completed*), title/notes search, `Esc` clear, keyboard shortcuts (`N`, `/`), and sort modes.
6. Delete confirmation dialog (including backdrop light-dismiss), **Undo** toast recovery, **Clear completed**, and **Remove samples** persistence across reload.

## Limitations

- Single-user, offline-first app; no backend, cloud sync, reminders, or multi-device support.
- The interface is in English.
- Storage capacity follows the browser's `localStorage` limits and data may be lost if site data is cleared.

## Implementation notes

- All user text is rendered exclusively via `textContent` and the DOM API—never `innerHTML`.
- Dialogs use native `<dialog>` with `showModal()` for built-in focus containment, inert background, and Escape handling.
- The layout avoids horizontal overflow from 320px phones to wide desktops.
