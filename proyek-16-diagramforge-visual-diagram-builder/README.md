# Project 16 — DiagramForge: Visual Diagram Builder

DiagramForge is an SVG-based flowchart diagram editor that runs entirely in the browser. Create nodes, connect them, drag, undo/redo, zoom/pan, autosave, and export to SVG/PNG/JSON.

## Features

- **Nodes**: start/end, process, decision, input/output.
- **Connectors**: draw arrows between nodes.
- **Drag**: move nodes freely on the canvas.
- **Undo/redo** with history.
- **Zoom/pan**: zoom in/out, fit to view, reset zoom.
- **Autosave**: diagrams are saved to `localStorage` automatically.
- **Import/export**: JSON (import/export), SVG export, PNG export.
- **Validation**: JSON import is validated before replacing the active diagram.
- **Responsive** layout for desktop and tablet.
- **Accessibility**: semantic HTML, ARIA labels, keyboard navigation, `prefers-reduced-motion`.

## Tech stack

- HTML5
- CSS3 (custom properties, grid, flexbox, reduced motion)
- Vanilla JavaScript with ES Modules
- SVG for diagram rendering
- Canvas API for PNG export
- No framework, no build step, no backend
- No external dependencies

## Directory structure

```text
proyek-16-diagramforge-visual-diagram-builder/
├── index.html   # Page structure, toolbar, canvas, and icon sprite
├── style.css    # Theme, layout, responsive rules, and reduced motion
├── README.md
├── assets/
│   └── icon.svg
└── js/
    ├── app.js              # State orchestration and events
    ├── canvas-controller.js # Canvas interaction and rendering
    ├── diagram-model.js    # Diagram data model
    ├── history.js          # Undo/redo stack
    ├── import-export.js    # JSON/SVG/PNG import/export
    ├── storage.js          # localStorage persistence
    ├── svg-renderer.js     # SVG rendering
    └── visual-export.js    # Visual export helpers
```

## Prerequisites

- A modern browser supporting ES Modules, SVG, and the Canvas API.
- A local HTTP server (required because ES Modules do not work via `file://`).
- No installation, dependencies, or build process.

## Running

From the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-16-diagramforge-visual-diagram-builder/
```

Alternatively, use a local static server such as Live Server.

## How it works

1. **Create**: use the toolbar to add nodes (start/end, process, decision, input/output).
2. **Connect**: switch to connector mode and draw arrows between nodes.
3. **Edit**: select a node or edge to edit its properties in the inspector.
4. **Drag**: move nodes freely on the canvas.
5. **Undo/redo**: use the toolbar buttons or keyboard shortcuts.
6. **Zoom/pan**: zoom in/out, fit to view, reset zoom.
7. **Autosave**: diagrams are saved to `localStorage` automatically.
8. **Export**: export to SVG, PNG, or JSON.

## Testing

This repository includes 100 unit tests in `tests/`:

```bash
cd proyek-16-diagramforge-visual-diagram-builder
node --test tests/*.test.mjs
```

Latest result: 100/100 passing on Node.js `v24.21.0`. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.

## Limitations

- Diagrams are processed entirely in the browser and stored in `localStorage` under the key `diagramforge.diagram`; there is no backend or upload.
- JSON import is validated before the active diagram is replaced; export to SVG/PNG/JSON is processed in the browser.
- CSP blocks network connections via `connect-src 'none'`; images allow `'self'`, `blob:`, and `data:`.
- The browser harness is not included in the repository.
- No backend, cloud sync, or multi-device support.
- Storage capacity follows browser limits.

## Attribution

None — this project uses no external data sources or third-party services requiring attribution.
