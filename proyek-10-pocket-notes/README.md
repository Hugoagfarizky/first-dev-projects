# Project 10 — Pocket Notes (PWA)

Pocket Notes is a personal notes app that stores data in IndexedDB and can be reopened offline via a Service Worker. It is a Progressive Web App (PWA) with install support.

## Features

- **Create, edit, and delete notes** with title and body.
- **Pin notes** to keep important ones at the top.
- **Search notes** by title and body.
- **Filter** by all or pinned.
- **Character count** for note body (up to 8000 characters).
- **Offline support** via Service Worker caching of the app shell.
- **Installable** as a PWA (install button when supported).
- **Update notification** when a new version is available.
- **Storage status** indicator (loading, ready, error).
- **Empty state** with contextual messages.
- **Toast notifications** for actions.
- **Responsive** layout for desktop and mobile.
- **Accessibility**: semantic HTML, ARIA labels, keyboard navigation, focus management.

## Tech stack

- HTML5
- CSS3 (custom properties, grid, flexbox, reduced motion)
- Vanilla JavaScript with ES Modules
- IndexedDB for note storage
- Service Worker for offline caching
- Web App Manifest for PWA install
- No framework, no build step, no backend

## Directory structure

```text
proyek-10-pocket-notes/
├── index.html             # Page structure and dialogs
├── style.css              # Theme, layout, responsive rules
├── manifest.webmanifest   # PWA manifest
├── sw.js                  # Service Worker for offline caching
├── README.md
├── assets/
│   ├── icon.svg           # App icon
│   └── icon-maskable.svg  # Maskable icon for PWA
└── js/
    ├── app.js             # State, events, dialogs, and rendering
    ├── db.js              # IndexedDB wrapper
    ├── notes.js           # Note model and CRUD
    └── ui.js              # DOM rendering helpers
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

1. Create, edit, and delete a note.
2. Pin and unpin notes.
3. Search notes by title and body.
4. Filter by all or pinned.
5. Reload the page and confirm notes persist.
6. Test offline by disconnecting and reloading.
7. Test install prompt (if supported by browser).
8. Test on desktop and phone widths.

## Limitations

- Notes are stored locally in IndexedDB on the user's device and are not synced automatically to the cloud or other devices.
- Deleting site/browser data can remove notes.
- Offline support depends on the Service Worker cache succeeding.
- The PWA installation flow has not been verified end-to-end.
- No backend, cloud sync, or multi-device support.
- Storage capacity follows browser limits.

## License

[MIT](LICENSE)
