# Project 13 — DataLens: CSV Data Explorer

DataLens imports, explores, analyzes, visualizes, and exports CSV entirely in the browser. No upload, no backend, no external service.

## Features

- **Import CSV/TSV/TXT** by drag-and-drop or file picker.
- **Delimiter auto-detection** (comma, semicolon, tab) with manual override.
- **File metadata** display: name, size, data rows, columns, delimiter.
- **Dataset summary**: total rows, total columns, empty cells, numeric columns.
- **Numeric column statistics**: min, max, average, median.
- **Visualization**: interactive SVG histogram for numeric columns and top categories for text columns, with hover and keyboard-focus value readouts.
- **Data table** with search across all columns (plus instant search reset), numeric column alignment with `tabular-nums`, keyboard-scrollable table region, sort by column, and pagination.
- **CSV export** of filtered results with proper escaping and formula protection.
- **Sample data** loader (24 rows of sales data) and one-click dataset reset.
- **Re-parse** to re-import with a different delimiter, including direct recovery after delimiter-mismatch errors.
- **Validation and error handling** for malformed, empty, or oversized files.
- **Accessibility**: keyboard navigation, ARIA labels, `prefers-reduced-motion`.
- **Responsive** layout for desktop and mobile.

## Tech stack

- HTML5
- CSS3 (custom properties, grid, flexbox, reduced motion)
- Vanilla JavaScript with ES Modules
- No framework, no build step, no backend
- No external dependencies

## Directory structure

```text
proyek-13-datalens-csv-analyzer/
├── index.html   # Page structure, import panel, overview, visualization, and table
├── style.css    # Theme, layout, responsive rules, and reduced motion
├── README.md
├── assets/
│   └── icon.svg
├── data/
│   └── sample-data.csv
└── js/
    ├── app.js            # State orchestration and event handling
    ├── chart.js          # Chart rendering (histogram / top categories)
    ├── csv-exporter.js   # CSV export with escaping and formula protection
    ├── csv-parser.js     # CSV/TSV parsing with delimiter detection
    ├── data-analyzer.js  # Statistics and analysis
    └── data-table.js     # Table rendering, search, sort, pagination
```

## Prerequisites

- A modern browser supporting ES Modules and `fetch`.
- A local HTTP server (required because ES Modules and `fetch` for sample data do not work via `file://`).
- No installation, dependencies, or build process.

## Running

From the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-13-datalens-csv-analyzer/
```

Alternatively, use a local static server such as Live Server.

## How it works

1. **Import**: drag-and-drop or pick a CSV/TSV/TXT file. The delimiter is auto-detected (comma, semicolon, tab) with manual override.
2. **Overview**: summary statistics (rows, columns, empty cells, numeric columns) plus numeric column stats (min, max, mean, median).
3. **Visualization**: histogram for numeric columns, top categories for text columns.
4. **Table**: search across all columns, sort by column, paginate. Export follows current search/filter and sort order.

## Testing

This repository includes 42 unit tests in `tests/`:

```bash
node --test tests/csv-parser.test.mjs tests/data-analyzer.test.mjs tests/data-table.test.mjs tests/csv-exporter.test.mjs tests/chart.test.mjs
```

Latest result: 42/42 passing. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.

## Limitations

- CSV files are processed entirely in the browser; no backend or upload.
- The dataset only lives in tab memory and is not saved automatically to the browser.
- Formula injection mitigation is best-effort and not an absolute guarantee.
- Delimiter auto-detection can be ambiguous; manual selection and **Re-parse** are available.
- No CSV import (export only).
- No backend, analytics, telemetry, or external services.

## Data source

None — this project uses no external data sources or third-party services requiring attribution. Sample data is included in `data/sample-data.csv`.
