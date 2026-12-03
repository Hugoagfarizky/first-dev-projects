# Project 10 — Pocket Notes (PWA)

Pocket Notes is a personal notes app that stores data in IndexedDB and can be reopened offline via a Service Worker. It is a Progressive Web App (PWA) with install support.

## Features

- **Create, edit, copy, and delete notes** with title and body.
- **Pin notes** to keep important ones sorted at the top without altering edit timestamps.
- **One-time starter notes** seeded on first launch so the workspace can be explored right away (never re-added once removed).
- **Search notes** by title and body with instant filtering and a quick clear button.
- **Filter** by all or pinned with live item counts.
- **Unsaved draft protection** that warns before discarding edits when closing the editor.
- **Character counts** for both note title (120) and body (8000) with near-limit indicators.
- **Keyboard shortcuts**: `/` focuses search, `Esc` clears or blurs search, and `n` opens a new note.
- **Offline support** via Service Worker caching of the app shell, plus live online/offline indicator.
- **Installable** as a PWA with vector and PNG app icons (`any` and `maskable`) plus `apple-touch-icon`.
- **Update notification** when a new Service Worker version is ready.
- **Responsive & accessible**: semantic HTML (`<search>`, native `<dialog>`, Top-Layer `popover="manual"` toast), WCAG-compliant contrast, 44×44px touch targets, reduced-motion support, and forced-colors compatibility.

## Tech stack

- HTML5
- CSS3 (custom properties, grid, flexbox, forced-colors, reduced motion)
- Vanilla JavaScript with ES Modules
- IndexedDB for note storage
- Service Worker for offline caching
- Web App Manifest for PWA install
- No framework, no build step, no backend

## Directory structure

```text
proyek-10-pocket-notes/
├── index.html                 # Page structure and dialogs
├── style.css                  # Theme, layout, responsive rules
├── manifest.webmanifest       # PWA manifest
├── sw.js                      # Service Worker for offline caching
├── README.md
├── assets/
│   ├── icon.svg               # Primary app icon
│   ├── icon-maskable.svg      # Maskable icon for PWA
│   ├── icon-192.png           # Raster fallback icon (192x192)
│   ├── icon-512.png           # Raster fallback icon (512x512)
│   └── apple-touch-icon.png   # iOS home screen icon (180x180)
└── js/
    ├── app.js                 # State, events, dialogs, shortcuts, and SW sync
    ├── db.js                  # IndexedDB wrapper
    ├── notes.js               # Note model, sorting, starter seed, and validation
    └── ui.js                  # DOM rendering, icons, and accessibility helpers
```

## Prerequisites

- A modern browser supporting ES Modules, IndexedDB, and Service Workers.
- A local HTTP server (required for Service Worker; `file://` will not work).
- No installation, dependencies, or build process.

## Running

The app uses ES Modules and a Service Worker, so it must be run through a local HTTP server on `localhost` or HTTPS.

From the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-10-pocket-notes/
```

Do not open `index.html` directly via `file://` — the Service Worker will not register and the app will not work offline.

## Data and storage

- Notes are stored in the browser's IndexedDB on the user's device.
- Data is not synced to the cloud or other devices.
- Deleting site/browser data can remove notes.
- Offline support depends on the Service Worker cache succeeding.
- The end-to-end PWA installation flow has not been verified, so do not assume the app is installed.

## Testing

This repository includes no automated test suite. Suggested manual checks:

1. Open the app on a fresh browser profile and confirm the 4 starter notes appear with `Penyimpanan siap` and `Siap offline`.
2. Create, edit, copy, and delete a note; verify empty-title validation clears as soon as text is entered.
3. Verify unsaved-changes confirmation triggers when closing a dirty editor dialog via `Esc`, `Batal`, `×`, or backdrop click.
4. Pin an older note, edit an unpinned note, and confirm the pinned note remains at the top; unpin it and verify it returns to chronological order.
5. Search notes (using `/` shortcut and clear button) and toggle `Semua` / `Disematkan` filters.
6. Delete all notes, reload, and confirm starter notes do not reappear and the empty state renders properly.
7. Reload the page offline (DevTools Network Offline) and confirm the app shell and notes still load.
8. Inspect desktop (`1440px`, `1024px`), tablet (`768px`), and phone (`390px`, `320px`) widths for zero overflow and 44×44px touch targets.

## Limitations

- Notes are stored locally in IndexedDB on the user's device and are not synced automatically to the cloud or other devices.
- Deleting site/browser data can remove notes.
- Offline support depends on the Service Worker cache succeeding.
- The end-to-end PWA installation flow has not been verified in a standalone OS install prompt.
- No backend, cloud sync, or multi-device support.
- Storage capacity follows browser limits.

## License

[MIT](LICENSE)
