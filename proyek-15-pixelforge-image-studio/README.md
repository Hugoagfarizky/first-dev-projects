# Project 15 — PixelForge: Local Image Studio

PixelForge is a local image editor that runs entirely in the browser. Import PNG/JPEG/WebP, apply filters and transforms, compare before/after, and export to PNG or JPEG. No upload, no backend, no cloud.

## Features

- **Import** PNG, JPEG, WebP up to 15 MiB, 24 megapixels, and 12,000 px max side (file picker, drag-and-drop, clipboard `Ctrl+V` paste, or built-in local sample image).
- **Filters**: brightness, contrast, saturation, grayscale, sepia, blur (with per-filter reset via button or slider double-click).
- **Transforms**: rotate left/right (90°), flip horizontal/vertical with live transform badge.
- **Undo/redo** with a 50-snapshot limit (`Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y`).
- **Before/After comparison** (non-destructive, toggle via button or `\` shortcut).
- **Export** to PNG (lossless, transparency preserved) or JPEG (quality 10–100%).
- **Zoom**: fit to screen (`Ctrl+0`), zoom in/out (`Ctrl+=` / `Ctrl+-`), scroll.
- **Validation**: file size, actual decoding, dimensions, pixel count.
- **Drag-and-drop** import.
- **Processing indicator** during heavy operations.
- **Responsive** layout for desktop, tablet, and mobile.
- **Accessibility**: semantic HTML, ARIA toolbar/labels, keyboard navigation, `forced-colors`, and `prefers-reduced-motion`.

## Tech stack

- HTML5
- CSS3 (custom properties, grid, flexbox, reduced motion)
- Vanilla JavaScript with ES Modules
- Canvas API for image processing
- No framework, no build step, no backend
- No external dependencies

## Directory structure

```text
proyek-15-pixelforge-image-studio/
├── index.html   # Page structure, toolbar, canvas, dialogs
├── style.css    # Theme, layout, responsive rules, reduced motion
├── README.md
├── assets/
│   └── icon.svg
└── js/
    ├── app.js             # State orchestration and events
    ├── editor-controls.js # Filter/transform control wiring
    ├── editor-state.js    # State management and undo/redo
    ├── exporter.js        # PNG/JPEG export
    └── image-engine.js    # Canvas image processing
```

## Prerequisites

- A modern browser supporting ES Modules and the Canvas API.
- A local HTTP server (required because ES Modules do not work via `file://`).
- No installation, dependencies, or build process.

## Running

From the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-15-pixelforge-image-studio/
```

Alternatively, use a local static server such as Live Server.

## How it works

1. **Import**: drag-and-drop or pick an image file. The file is validated by size, actual decoding, dimensions, and pixel count.
2. **Adjust**: apply filters (brightness, contrast, saturation, grayscale, sepia, blur) and transforms (rotate, flip).
3. **Compare**: toggle before/after to see the original alongside the edited version.
4. **Export**: choose PNG or JPEG format and quality, then download.

## Testing

This repository includes 47 unit tests in `tests/`:

```bash
cd proyek-15-pixelforge-image-studio
node --test tests/editor-state.test.mjs tests/image-engine.test.mjs tests/exporter.test.mjs tests/app-session.test.mjs
```

Latest result: 47/47 passing on Node.js `v24.21.0`. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.

## Limitations

- Images are processed entirely in the browser, not uploaded, and not saved automatically to `localStorage`, IndexedDB, or other persistent storage.
- Import is validated by file size, actual decoding, dimensions, and pixel count; limits are 15 MiB, 24,000,000 pixels, and a 12,000 px maximum side.
- CSP blocks network connections via `connect-src 'none'`; images allow `'self'`, `blob:`, and `data:`, while scripts are restricted to `'self'` and styles allow `'self'` plus inline styles.
- The browser harness is not included in the repository.
- No backend, cloud sync, or multi-device support.
- Storage capacity follows browser limits.

## Attribution

None — this project uses no external data sources or third-party services requiring attribution.
