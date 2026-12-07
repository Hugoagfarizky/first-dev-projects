# Project 16 — DiagramForge: Visual Diagram Builder

DiagramForge is an SVG-based flowchart diagram editor that runs entirely in the browser. Create nodes, connect them with labeled arrows, switch node types and color palettes, drag with grid snapping, undo/redo, zoom/pan, autosave, and export to SVG/PNG/JSON.

## Features

- **Nodes**: start/end, process, decision, and input/output with automatic multi-line text wrapping inside each shape.
- **Connectors**: draw arrows between nodes with live connection preview, bidirectional curve separation, wide click targets, and editable edge labels.
- **Inspector**: rename the diagram, switch node types, pick harmonized color presets or custom colors (with WCAG contrast check), adjust `X`/`Y` coordinates, duplicate nodes, and flip edge direction.
- **Quick-start empty state**: load a ready-made sample workflow or drop the first node directly from the empty canvas.
- **Drag & shortcuts**: move nodes smoothly on a 2-level drafting grid, or use keyboard shortcuts (`Arrow` to nudge, `Ctrl+D` to duplicate, `Ctrl+Z`/`Ctrl+Y` for undo/redo, `Space+Drag` to pan, `+/-` and `0` for zoom/fit, `Delete` to remove).
- **Autosave & validation**: diagrams are saved to `localStorage` automatically; JSON import is validated before replacing the active diagram via a native `<dialog>` confirmation.
- **Import/export**: JSON (import/export), standalone SVG export, and PNG export matching canvas rendering.
- **Responsive & accessible**: 3-zone desktop workbench that adapts to horizontal tool rail on mobile, skip link, roving toolbar keyboard navigation, `aria-pressed`/`aria-disabled` states, and `prefers-reduced-motion` support.

## Tech stack

- HTML5 (semantic landmarks, inline SVG icon sprite, native `<dialog>`)
- CSS3 (custom properties, grid, flexbox, pointer-coarse touch targets, reduced motion)
- Vanilla JavaScript with ES Modules
- SVG for diagram rendering
- Canvas API for PNG export
- No framework, no build step, no backend
- No external dependencies

## Directory structure

```text
proyek-16-diagramforge-visual-diagram-builder/
├── index.html   # Page structure, icon sprite, tool rail, canvas, inspector, confirm dialog
├── style.css    # Theme tokens, 3-zone layout, responsive rules, and reduced motion
├── README.md
├── assets/
│   └── icon.svg
└── js/
    ├── app.js               # State orchestration, dialog confirmation, sample diagram, and events
    ├── canvas-controller.js # Canvas interaction, viewport math, and inspector controls
    ├── diagram-model.js     # Diagram data model and strict validation
    ├── history.js           # Undo/redo stack
    ├── import-export.js     # JSON import/export validation
    ├── storage.js           # localStorage persistence
    ├── svg-renderer.js      # SVG rendering, text wrapping, edge routing, and label boxes
    └── visual-export.js     # SVG and PNG export helpers
```

## Prerequisites

- A modern browser supporting ES Modules, SVG, `<dialog>`, and the Canvas API.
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

1. **Create**: use the left tool rail (or empty-state quick actions) to add nodes (`Start/End`, `Process`, `Decision`, `I/O`) or load a sample workflow.
2. **Connect**: enable `Konektor` mode, click a source node, then click a target node to create an arrow.
3. **Edit**: select a node or edge (or double-click on the canvas) to edit text, labels, colors, types, or coordinates in the Inspector.
4. **Drag**: move nodes freely on the canvas; opposing edges curve automatically to stay readable.
5. **Undo/redo**: use the header toolbar buttons or `Ctrl+Z` / `Ctrl+Y`.
6. **Zoom/pan**: zoom in/out, fit to view, reset zoom, or hold `Space` + drag to pan.
7. **Autosave**: diagrams are saved to `localStorage` automatically.
8. **Export**: export to SVG, PNG, or JSON from the header toolbar.

## Testing

This repository includes 107 unit and integration tests in `tests/`:

```bash
cd proyek-16-diagramforge-visual-diagram-builder
node --test tests/*.test.mjs
```

Latest result: 107/107 passing on Node.js `v24.21.0`. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.

## Limitations

- Diagrams are processed entirely in the browser and stored in `localStorage` under the key `diagramforge.diagram`; there is no backend or upload.
- JSON import is validated before the active diagram is replaced; export to SVG/PNG/JSON is processed in the browser.
- CSP blocks network connections via `connect-src 'none'`; images allow `'self'`, `blob:`, and `data:`.
- The browser harness is not included in the repository.
- No backend, cloud sync, or multi-device support.
- Storage capacity follows browser limits.

## Attribution

None — this project uses no external data sources or third-party services requiring attribution.
