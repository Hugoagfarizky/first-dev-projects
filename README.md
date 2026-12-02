# first-dev-projects

Collection of vibecoding learning projects, from static web pages, browser apps, Kanban task management apps, in-browser CSV exploration and analysis, Canvas arcade games, and real-time audio visualization, to offline-first PWA and full-stack apps with Express and SQLite.

**Live showcase:** https://hugoagfarizky.github.io/first-dev-projects/

## About this repository

This repository documents a vibecoding learning journey through twenty small projects. Each project lives in its own folder and is developed incrementally, starting from basic HTML, CSS, and JavaScript up to API integration, local storage, REST API, SQLite database, offline-first PWA, 2D arcade games with HTML5 Canvas, local audio player with real-time visualization using the Web Audio API and Canvas, in-browser CSV exploration and analysis, and a Kanban app with drag-and-drop, undo/redo, versioned local storage, and JSON import/export.

This README serves as an introduction and index. Complete technical instructions are available in the README of Projects 01–20.

## Prerequisites

| Requirement | Used for |
| --- | --- |
| Modern browser | All projects, including Projects 10–20 |
| Python 3 or another static server | Projects 04–08 and 10–20; required for 05–08 and 10–20, recommended for 04 |
| Internet connection | Projects 04, 05, and 20; initial setup of Project 09 |
| TMDB API key | Project 05 |
| Node.js `>=22.13.0` and npm | Project 09 |
| Node.js 24 or a version supporting `node:test` and ES Modules | Unit tests for Projects 13–20; npm not required |

If you are not using Python, another static server such as Live Server can also be used for projects that need one. Project 10 does not require installing dependencies, an API key, or a backend; a modern browser and a local HTTP server are enough. Project 11 does not require npm dependencies, an API key, or a backend; use a modern browser and a local HTTP server because it uses ES Modules. Project 12 also does not require npm dependencies, a backend, an API key, or an internet connection to load app assets; use a modern browser and a local HTTP server because it uses ES Modules and the Web Audio API. Playable audio formats follow browser support. Project 13 does not require npm dependencies, an API key, or a backend; use a modern browser and a local HTTP server because it uses ES Modules and loads sample data via `fetch`. Unit tests for Project 13 require Node.js 24 or a version supporting `node:test` and ES Modules. Project 14 also does not require npm dependencies, an API key, or a backend; use a modern browser and a local HTTP server because it uses ES Modules. Unit tests for Project 14 require Node.js 24 or a version supporting `node:test` and ES Modules, without npm. Project 15 also does not require npm dependencies, an API key, or a backend; use a modern browser and a local HTTP server because it uses ES Modules and the Canvas API. Images are processed in the browser and not uploaded. Unit tests for Project 15 require Node.js 24 or a version supporting `node:test` and ES Modules, without npm. Project 16 also does not require npm dependencies, an API key, or a backend; use a modern browser and a local HTTP server because it uses ES Modules, SVG, and the Canvas API. Diagrams are stored in the browser's `localStorage` and not uploaded. Unit tests for Project 16 require Node.js 24 or a version supporting `node:test` and ES Modules, without npm. Project 20 does not require npm dependencies, an API key, or a backend; use a modern browser and a local HTTP server because it uses ES Modules and the public GitHub REST API. Without GitHub authentication, GitHub limits requests to about 60 per hour per IP.

If Python is not used, another static server such as Live Server can also be used for projects that require one. Project 04 can still be opened directly, but geolocation usually requires `localhost` or HTTPS. Projects 05–08 use JavaScript ES Modules, so they must be run through an HTTP server and should not be opened via `file://`. Project 10 also uses ES Modules and a Service Worker, so it must be run through an HTTP server on `localhost` or HTTPS and must not be opened via `file://`.

Project 12 uses ES Modules and the Web Audio API, so it must also be run through an HTTP server. Pick an audio file from the device via the file picker; audio is processed in the browser and not uploaded to a server. Playable audio formats follow browser support.

Project 13 uses ES Modules and loads sample data via `fetch`, so it must be run through a local HTTP server and must not be opened via `file://`; CSV is processed in the browser without a backend.

Project 14 uses ES Modules, so it must be run through a local HTTP server and is not supported via `file://`. Data is stored locally in the browser's `localStorage`.

Project 15 uses ES Modules and the Canvas API, so it must be run through a local HTTP server and is not supported via `file://`. Images are processed in the browser, not uploaded, and not saved automatically to persistent storage.

Project 16 uses ES Modules and SVG, so it must be run through a local HTTP server and is not supported via `file://`. Diagrams are stored in the browser's `localStorage`; JSON, SVG, and PNG import/export are processed in the browser.

From the repository root:

```powershell
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-04-weather-dashboard/
http://localhost:8000/proyek-05-movie-explorer/
http://localhost:8000/proyek-06-kanban-board/
http://localhost:8000/proyek-07-habit-tracker/
http://localhost:8000/proyek-08-personal-finance/
http://localhost:8000/proyek-10-pocket-notes/
http://localhost:8000/proyek-12-soundwave-studio/
http://localhost:8000/proyek-13-datalens-csv-analyzer/
http://localhost:8000/proyek-14-flowboard-kanban/
http://localhost:8000/proyek-15-pixelforge-image-studio/
http://localhost:8000/proyek-16-diagramforge-visual-diagram-builder/
```

**Offline ready** status only applies after the app shell is successfully cached by the Service Worker. Notes are stored locally via IndexedDB, without cloud sync or cross-device sync.

For Project 05 specifically, copy `proyek-05-movie-explorer/config.example.js` to `config.js`, then fill in the TMDB API key. The `config.js` file is ignored by Git and must not be committed.

### Project 09: full-stack

Project 09 requires Node.js `>=22.13.0` and npm.

```bash
cd proyek-09-taskflow-api
npm ci
npm start
```

Open `http://127.0.0.1:3000`.

Do not open `public/index.html` directly or use Live Server for this project. The frontend uses relative API URLs and the API does not enable CORS. Configuration instructions for `HOST`, `PORT`, and `DB_PATH` are available in the Project 09 README.

### Project 11: 2D arcade game

Project 11 can be opened in a modern browser. Full instructions are available in the [Project 11 README](proyek-11-astro-dodge/README.md). The implementation uses ES Modules, so run it through a local static HTTP server; no npm dependencies, API key, or backend need to be installed.

From the repository root:

```powershell
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-11-astro-dodge/
```

### Projects 17–20

Projects 17–20 use ES Modules and must be run through a local static HTTP server.

From the repository root:

```powershell
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-17-tradelab-stock-trading-simulator/
http://localhost:8000/proyek-18-devpanel-api-workbench/
http://localhost:8000/proyek-19-loglens-log-file-analyzer/
http://localhost:8000/proyek-20-gitscope-git-repository-visualizer/
```

Projects 17–20 do not require npm dependencies, an API key, or a backend. Unit tests for Projects 17–20 require Node.js 24 or a version supporting `node:test` and ES Modules, without npm. Project 20 requires an internet connection to `https://api.github.com`; without authentication, GitHub limits requests to about 60 per hour per IP.

## Project list

| No. | Project | Folder | Focus | Documentation |
| --- | --- | --- | --- | --- |
| 01 | [Hello, Vibecoding!](proyek-01-halo/) | `proyek-01-halo/` | Simple web page with HTML, CSS, and JavaScript | [README](proyek-01-halo/README.md) |
| 02 | [TaskFlow](proyek-02-taskflow/) | `proyek-02-taskflow/` | Task management application | [README](proyek-02-taskflow/README.md) |
| 03 | [Expense Tracker](proyek-03-expense-tracker/) | `proyek-03-expense-tracker/` | Expense tracking | [README](proyek-03-expense-tracker/README.md) |
| 04 | [Weather Dashboard (Cuaca Kita)](proyek-04-weather-dashboard/) | `proyek-04-weather-dashboard/` | Weather dashboard using Open-Meteo | [README](proyek-04-weather-dashboard/README.md) |
| 05 | [Movie Explorer](proyek-05-movie-explorer/) | `proyek-05-movie-explorer/` | Movie exploration using TMDB | [README](proyek-05-movie-explorer/README.md) |
| 06 | [Kanban Board](proyek-06-kanban-board/) | `proyek-06-kanban-board/` | Kanban task board | [README](proyek-06-kanban-board/README.md) |
| 07 | [Ritme — Habit Tracker](proyek-07-habit-tracker/) | `proyek-07-habit-tracker/` | Habit tracking | [README](proyek-07-habit-tracker/README.md) |
| 08 | [Neraca — Personal Finance Dashboard](proyek-08-personal-finance/) | `proyek-08-personal-finance/` | Personal finance dashboard | [README](proyek-08-personal-finance/README.md) |
| 09 | [TaskFlow API](proyek-09-taskflow-api/) | `proyek-09-taskflow-api/` | REST API using Node.js, Express, and SQLite | [README](proyek-09-taskflow-api/README.md) |
| 10 | [Pocket Notes — PWA](proyek-10-pocket-notes/) | `proyek-10-pocket-notes/` | Offline-first notes app using IndexedDB, Service Worker, and Web App Manifest | [README](proyek-10-pocket-notes/README.md) |
| 11 | [Astro Dodge](proyek-11-astro-dodge/) | `proyek-11-astro-dodge/` | 2D arcade game with HTML5 Canvas, game loop, keyboard/touch controls, collision detection, and scoring | [README](proyek-11-astro-dodge/README.md) |
| 12 | [Soundwave Studio](proyek-12-soundwave-studio/) | `proyek-12-soundwave-studio/` | Local audio player and real-time visualization using Web Audio API, AnalyserNode, and Canvas | [README](proyek-12-soundwave-studio/README.md) |
| 13 | [DataLens: CSV Data Explorer](proyek-13-datalens-csv-analyzer/) | `proyek-13-datalens-csv-analyzer/` | Local CSV import and analysis with vanilla JavaScript/HTML/CSS: statistics, tables, SVG charts, search-result export, validation, accessibility, and best-effort formula mitigation | [README](proyek-13-datalens-csv-analyzer/README.md) |
| 14 | [Flowboard: Kanban Task Manager](proyek-14-flowboard-kanban/) | `proyek-14-flowboard-kanban/` | Four-column Kanban app with task CRUD, priority, tags, deadlines, drag-and-drop and card ordering, search/filter, undo/redo with 50-action limit, versioned local storage, and JSON import/export | [README](proyek-14-flowboard-kanban/README.md) |
| 15 | [PixelForge: Local Image Studio](proyek-15-pixelforge-image-studio/) | `proyek-15-pixelforge-image-studio/` | Local image editor with Canvas: PNG/JPEG/WebP import, filters, rotate/flip, undo/redo, Before/After, file/dimension/pixel validation, and PNG/JPEG export | [README](proyek-15-pixelforge-image-studio/README.md) |
| 16 | [DiagramForge: Visual Diagram Builder](proyek-16-diagramforge-visual-diagram-builder/) | `proyek-16-diagramforge-visual-diagram-builder/` | SVG-based flowchart diagram editor: nodes, connectors, drag, undo/redo, zoom/pan, autosave, and SVG/PNG/JSON export | [README](proyek-16-diagramforge-visual-diagram-builder/README.md) |
| 17 | [TradeLab: Stock Trading Simulator](proyek-17-tradelab-stock-trading-simulator/) | `proyek-17-tradelab-stock-trading-simulator/` | Browser-based stock trading simulator: deterministic synthetic price data, sector search/filter, stock detail, 30-day chart, buy/sell, portfolio, transaction history, watchlist, and autosave | [README](proyek-17-tradelab-stock-trading-simulator/README.md) |
| 18 | [DevPanel API Workbench](proyek-18-devpanel-api-workbench/) | `proyek-18-devpanel-api-workbench/` | Browser developer tool to build and validate HTTP requests: method/URL/timeout/query/header/body validation, Fetch HTTP client, history, collections, JSON import/export, and dark workspace UI | [README](proyek-18-devpanel-api-workbench/README.md) |
| 19 | [LogLens: Local Log File Analyzer](proyek-19-loglens-log-file-analyzer/) | `proyek-19-loglens-log-file-analyzer/` | Local log reader and analyzer: streaming, search, level/time filters, statistics, pagination, .log export, plus Unicode/export/timestamp/UX hardening | [README](proyek-19-loglens-log-file-analyzer/README.md) |
| 20 | [GitScope: Git Repository Visualizer](proyek-20-gitscope-git-repository-visualizer/) | `proyek-20-gitscope-git-repository-visualizer/` | Public GitHub repository visualizer built with HTML, CSS, JavaScript ES Modules, and GitHub REST API: metadata, branches, commit history, commit graph, branch comparison, and diff | [README](proyek-20-gitscope-git-repository-visualizer/README.md) |

Project 01 is the starting point as a static page; its features and how to run it are described in the [Project 01 README](proyek-01-halo/README.md).

## Running

### Projects 01–03: no build needed

Projects 01–03 do not require installation, dependencies, or a build process. Open `index.html` directly in the browser, or use Live Server.

- `proyek-01-halo/index.html`
- `proyek-02-taskflow/index.html`
- `proyek-03-expense-tracker/index.html`

Projects 02 and 03 store data in the browser's `localStorage`.

### Projects 04–08, 10, 12, 13, 14, 15, and 16: local HTTP server

Project 04 can still be opened directly, but geolocation usually requires `localhost` or HTTPS. Projects 05–08 use JavaScript ES Modules, so they must be run through an HTTP server and should not be opened via `file://`. Project 10 also uses ES Modules and a Service Worker, so it must be run through an HTTP server on `localhost` or HTTPS and must not be opened via `file://`.

Project 12 uses ES Modules and the Web Audio API, so it must also be run through an HTTP server. Pick an audio file from the device via the file picker; audio is processed in the browser and not uploaded to a server. Playable audio formats follow browser support.

Project 13 uses ES Modules and loads sample data via `fetch`, so it must be run through a local HTTP server and must not be opened via `file://`; CSV is processed in the browser without a backend.

Project 14 uses ES Modules, so it must be run through a local HTTP server and is not supported via `file://`. Data is stored locally in the browser's `localStorage`.

Project 15 uses ES Modules and the Canvas API, so it must be run through a local HTTP server and is not supported via `file://`. Images are processed in the browser, not uploaded, and not saved automatically to persistent storage.

Project 16 uses ES Modules and SVG, so it must be run through a local HTTP server and is not supported via `file://`. Diagrams are stored in the browser's `localStorage`; JSON, SVG, and PNG import/export are processed in the browser.

From the repository root:

```powershell
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-04-weather-dashboard/
http://localhost:8000/proyek-05-movie-explorer/
http://localhost:8000/proyek-06-kanban-board/
http://localhost:8000/proyek-07-habit-tracker/
http://localhost:8000/proyek-08-personal-finance/
http://localhost:8000/proyek-10-pocket-notes/
http://localhost:8000/proyek-12-soundwave-studio/
http://localhost:8000/proyek-13-datalens-csv-analyzer/
http://localhost:8000/proyek-14-flowboard-kanban/
http://localhost:8000/proyek-15-pixelforge-image-studio/
http://localhost:8000/proyek-16-diagramforge-visual-diagram-builder/
```

**Offline ready** status only applies after the app shell is successfully cached by the Service Worker. Notes are stored locally via IndexedDB, without cloud sync or cross-device sync.

For Project 05 specifically, copy `proyek-05-movie-explorer/config.example.js` to `config.js`, then fill in the TMDB API key. The `config.js` file is ignored by Git and must not be committed.

### Project 09: full-stack

Project 09 requires Node.js `>=22.13.0` and npm.

```bash
cd proyek-09-taskflow-api
npm ci
npm start
```

Open `http://127.0.0.1:3000`.

Do not open `public/index.html` directly or use Live Server for this project. The frontend uses relative API URLs and the API does not enable CORS. Configuration instructions for `HOST`, `PORT`, and `DB_PATH` are available in the Project 09 README.

### Project 11: 2D arcade game

Project 11 can be opened in a modern browser. Full instructions are available in the [Project 11 README](proyek-11-astro-dodge/README.md). The implementation uses ES Modules, so run it through a local static HTTP server; no npm dependencies, API key, or backend need to be installed.

From the repository root:

```powershell
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-11-astro-dodge/
```

### Projects 17–20

Projects 17–20 use ES Modules and must be run through a local static HTTP server.

From the repository root:

```powershell
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-17-tradelab-stock-trading-simulator/
http://localhost:8000/proyek-18-devpanel-api-workbench/
http://localhost:8000/proyek-19-loglens-log-file-analyzer/
http://localhost:8000/proyek-20-gitscope-git-repository-visualizer/
```

Projects 17–20 do not require npm dependencies, an API key, or a backend. Unit tests for Projects 17–20 require Node.js 24 or a version supporting `node:test` and ES Modules, without npm. Project 20 requires an internet connection to `https://api.github.com`; without authentication, GitHub limits requests to about 60 per hour per IP.

## Repository structure

```text
first-dev-projects/
├── README.md
├── .gitignore
├── proyek-01-halo/
│   ├── README.md
│   ├── index.html
│   ├── script.js
│   └── style.css
├── proyek-02-taskflow/
│   ├── README.md
│   ├── index.html
│   ├── script.js
│   └── style.css
├── proyek-03-expense-tracker/
│   ├── README.md
│   ├── index.html
│   ├── script.js
│   └── style.css
├── proyek-04-weather-dashboard/
│   ├── README.md
│   ├── index.html
│   ├── script.js
│   └── style.css
├── proyek-05-movie-explorer/
│   ├── README.md
│   ├── .gitignore
│   ├── config.example.js
│   ├── index.html
│   ├── style.css
│   ├── assets/
│   │   └── icon.svg
│   └── js/
├── proyek-06-kanban-board/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   └── js/
├── proyek-07-habit-tracker/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   └── js/
├── proyek-08-personal-finance/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   └── js/
├── proyek-09-taskflow-api/
│   ├── README.md
│   ├── package.json
│   ├── package-lock.json
│   ├── .gitignore
│   ├── public/
│   ├── server/
│   └── tests/
├── proyek-10-pocket-notes/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   ├── manifest.webmanifest
│   ├── sw.js
│   ├── assets/
│   │   ├── icon.svg
│   │   └── icon-maskable.svg
│   └── js/
├── proyek-11-astro-dodge/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   └── js/
├── proyek-12-soundwave-studio/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   ├── assets/
│   │   └── icon.svg
│   └── js/
├── proyek-13-datalens-csv-analyzer/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   ├── assets/
│   │   └── icon.svg
│   ├── data/
│   │   └── sample-data.csv
│   ├── js/
│   └── tests/
├── proyek-14-flowboard-kanban/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   ├── assets/
│   │   └── icon.svg
│   ├── js/
│   └── tests/
├── proyek-15-pixelforge-image-studio/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   ├── assets/
│   │   └── icon.svg
│   ├── js/
│   └── tests/
├── proyek-16-diagramforge-visual-diagram-builder/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   ├── assets/
│   │   └── icon.svg
│   ├── js/
│   └── tests/
├── proyek-17-tradelab-stock-trading-simulator/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   ├── assets/
│   │   └── icon.svg
│   ├── js/
│   └── tests/
├── proyek-18-devpanel-api-workbench/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   ├── assets/
│   │   └── icon.svg
│   ├── js/
│   └── tests/
├── proyek-19-loglens-log-file-analyzer/
│   ├── README.md
│   ├── index.html
│   ├── style.css
│   ├── assets/
│   │   └── icon.svg
│   ├── js/
│   └── tests/
└── proyek-20-gitscope-git-repository-visualizer/
    ├── README.md
    ├── index.html
    ├── style.css
    ├── assets/
    │   └── icon.svg
    ├── js/
    └── tests/
```

Local files such as `config.js`, `node_modules/`, and SQLite databases are not shown because they are ignored by Git.

## Testing and verification

- **Automatic:** Project 09 has tests in `tests/` and can be run with `npm test` from the project folder. Test results are not re-run in this README update.
- **Automatic:** Project 13 has 41 unit tests in `tests/` and can be run with `node --test tests/csv-parser.test.mjs tests/data-analyzer.test.mjs tests/data-table.test.mjs tests/csv-exporter.test.mjs` from the project folder. Latest result: 41/41 passing. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.
- **Automatic:** Project 14 has 79 unit tests in `tests/` and can be re-run from the project folder. Latest result: 79/79 passing on Node.js `v24.21.0`. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm; the full command is available below in this list.
- **Automatic:** Project 15 has 43 unit tests in `tests/` and can be re-run from the project folder. Latest result: 43/43 passing on Node.js `v24.21.0`. The Chrome headless browser harness reported on the Project 15 README recorded 37/37 checks passing, 0 console errors, 0 uncaught exceptions, 0 network failures, and 0 HTTP 4xx/5xx responses. The browser harness is not included in the repository. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.
- **Automatic:** Project 16 has 100 unit tests in `tests/` and can be re-run from the project folder. Latest result: 100/100 passing on Node.js `v24.21.0`. Headless Edge successfully loaded the app, rendered an empty canvas, and verified autosave/reload and panning; full interaction is not yet automated. The browser harness is not included in the repository. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.
- **Automatic:** Project 17 has 100 unit tests in `tests/` and can be re-run from the project folder with `node --test tests/*.test.mjs`. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.
- **Automatic:** Project 18 has 73 unit tests in `tests/` and can be re-run from the project folder with `node --test tests/*.test.mjs`. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.
- **Automatic:** Project 19 has 139 unit tests in `tests/` and can be re-run from the project folder with `node --test tests/*.test.mjs`. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.
- **Automatic:** Project 20 has 95 unit tests in `tests/` and can be re-run from the project folder with `node --test tests/*.test.mjs`. Latest result: 95/95 passing. Unit tests require Node.js 24 or a version supporting `node:test` and ES Modules, without npm.
- **Temporary browser, harness not included:** Project 20 was tested with Chrome headless for mock scenarios, real GitHub API, keyboard/focus, responsiveness, and accessibility. Latest result passes without console errors or uncaught exceptions. The harness lives outside the repository and cannot be run after clone; this is not a guarantee of being bug-free.
- **Temporary browser, harness not included:** Project 14 recorded 63/63 checks on the basic browser harness and 59/59 on the audit-specific regression. The basic browser harness recorded 0 console errors, uncaught exceptions, failed resources, and HTTP 4xx/5xx responses; the audit regression harness recorded 0 console errors and uncaught exceptions. Both harnesses live outside the repository and cannot be run after clone. These are results reported on the latest run, not a guarantee of being bug-free.
- **Project 14 testing limitations:** no real screen reader testing yet; Firefox and Safari not yet tested; drag uses synthetic events so real mouse and touch have not been tested; storage failures are simulated and truly full quotas have not been tested; cross-tab sync is not supported; undo/redo history lives only in memory and is lost after reload or tab close.
- **Temporary browser, harness not included:** Project 13 recorded 132/132 checks on the old browser harness and 34/34 on the post-audit regression. Desktop Chrome headless import reached 10,171,147 bytes (9.70 MiB), 136,308 data rows, and about 479 ms in one measurement; console errors and resource failures recorded 0. The harness lives in a temporary folder, is not included in the repository, and cannot be run after clone. This is not a guarantee of being bug-free or a universal benchmark; browsers other than Chrome, real screen readers, physical devices, and spreadsheet compatibility have not been tested.
- **Documented in the project README, harness not included:** Project 10 has earlier browser check results documented in the project README. The test harness is not included in the repository and is not re-run in this documentation stage.
- **Documented in the project README, harness not included:** Project 11 has earlier browser test results documented in the project README, including 41 checks on the previous implementation. The harness is not included in the repository and is not re-run in this documentation stage.
- **Documented in the project README, harness not included:** Project 12 has 85 earlier browser checks documented in the project README. The test harness is not included in the repository and is not re-run in this documentation stage.
- **Cannot be verified from the repository:** Projects 05, 06, and 08 have no earlier test artifacts verifiable from the repository alone.
- **Manual:** Projects 01–04 and 07 provide no automated test commands in the repository. Use the checklist or manual testing in the project README if available.
- Do not assume all projects have automated tests.

Unit test command for Project 14 from the repository root:

```powershell
cd proyek-14-flowboard-kanban
node --test tests/task-model.test.mjs tests/board.test.mjs tests/history.test.mjs tests/storage.test.mjs tests/import-export.test.mjs
```

Unit test command for Project 15 from the repository root:

```powershell
cd proyek-15-pixelforge-image-studio
node --test tests/editor-state.test.mjs tests/image-engine.test.mjs tests/exporter.test.mjs tests/app-session.test.mjs
```

Unit test command for Project 16 from the repository root:

```powershell
cd proyek-16-diagramforge-visual-diagram-builder
node --test tests/*.test.mjs
```

## Security and limitations

- Do not commit `.env`, `.env.*`, API keys, `config.js`, local databases, or other configuration files containing credentials. `.env`, `.env.*`, `config.js`, and local databases are already ignored by Git, but still check before committing.
- **Movie Explorer (05):** the TMDB API key is stored in local `config.js`. Since the app runs on the frontend, the key can be seen in the browser; this is not a production-grade security mechanism. For production, use a backend or proxy that stores credentials.
- **TaskFlow API (09):** has no authentication, authorization, rate limiting, CSRF, or HTTPS. The server binds to `127.0.0.1` by default; use it locally and do not expose it to the internet.
- **Apps using `localStorage` (02, 03, 05–08, 11, 12, 14):** data is stored per browser and profile, not synced across devices, and may be lost if site data is cleared. Project 11 only stores the high score in `localStorage`; Project 12 only stores visualization mode and volume preferences, not audio files.
- **Weather Dashboard (04):** geolocation requires browser permission and is usually only available on `https://` or `localhost`.
- **Pocket Notes (10):** notes are stored in the browser's IndexedDB on the user's device and are not automatically synced to the cloud or other devices; deleting site/browser data can remove notes. Offline support depends on the Service Worker cache succeeding. The end-to-end PWA installation flow has not been verified, so do not assume the app is installed.
- **Soundwave Studio (12):** audio is played in the browser from a locally selected file and is not uploaded or stored on a backend. `localStorage` only stores visualization mode and volume preferences. Audio format and feature support depend on the browser and available codecs. Audio testing through speakers/headphones, browsers other than Chrome, and physical devices has not been done; no formal privacy or compatibility audit exists.
- **DataLens (13):** CSV files are processed entirely locally in the browser without a backend or upload. The dataset only lives in tab memory and is not saved automatically to the browser. Formula injection mitigation is best-effort and not an absolute guarantee. Delimiter auto-detection can be ambiguous, so manual selection and **Re-parse** are available.
- **Flowboard (14):** tasks are stored locally in the browser's `localStorage` and are not sent to a backend or external service. JSON import is fully validated before the active board is replaced; foreign fields are rejected, and task/JSON content is displayed as safe text, not executed as HTML. Undo/redo history lives only in memory and is not persistent. Drag is disabled when filters are active, but status changes are still possible via the native `<select>` control. Data is not synced across tabs.
- **PixelForge (15):** images are processed entirely in the browser, not uploaded, and not saved automatically to `localStorage`, IndexedDB, or other persistent storage. Import is validated by file size, actual decoding, dimensions, and pixel count; limits are 15 MiB, 24,000,000 pixels, and a 12,000 px maximum side. CSP blocks network connections via `connect-src 'none'`; images allow `'self'`, `blob:`, and `data:`, while scripts are restricted to `'self'` and styles allow `'self'` plus inline styles. The browser harness is not included in the repository.
- **DiagramForge (16):** diagrams are processed entirely in the browser and stored in `localStorage` under the key `diagramforge.diagram`; there is no backend or upload. JSON import is validated before the active diagram is replaced; SVG/PNG/JSON export is processed in the browser. CSP blocks network connections via `connect-src 'none'`; images allow `'self'`, `blob:`, and `data:`. The browser harness is not included in the repository.
- **TradeLab (17):** synthetic market data is processed in the browser; there is no backend, database, analytics, telemetry, CDN, or external fonts. Portfolio, history, and watchlist are stored in the browser's `localStorage`; autosave uses debouncing and in-memory session state.
- **DevPanel (18):** HTTP requests are sent directly from the browser to the endpoint entered by the user; there is no backend, database, analytics, telemetry, CDN, external dependencies, or cloud storage. Credentials are sanitized in history and collections. CSP restricts `connect-src` to `'self' http: https:` because the app needs to send requests to the HTTP/HTTPS endpoints chosen by the user; this policy matches the app's functional needs, but users must still ensure the endpoints and credentials they send are trustworthy. The browser harness is not included in the repository.
- **LogLens (19):** log files are processed entirely in the browser; there is no upload, telemetry, backend, `localStorage`, `sessionStorage`, IndexedDB, or persistent log storage. CSP uses `connect-src 'none'`. Export file names are sanitized and limited to 255 UTF-8 bytes / 255 UTF-16 code units.
- **GitScope (20):** a read-only app that only sends GET requests to `https://api.github.com`; there is no token, backend, database, analytics, telemetry, CDN, or credential storage. CSP restricts `connect-src` to `https://api.github.com`, dynamic data is rendered as safe text, and external links are sanitized to HTTPS `github.com`. Without authentication, GitHub limits requests to about 60 per hour per IP.

## Attribution

- **Open-Meteo** — weather data source for Project 04: <https://open-meteo.com/>
- **TMDB** — Movie Explorer uses the TMDB API and images from TMDB: <https://www.themoviedb.org/>

> This product uses the TMDB API but is not endorsed or certified by TMDB.

Data source information is available in the README of Projects 04 and 05.

## Learning notes

This repository is built incrementally: starting from static pages, continuing with browser apps and local storage, then API integration and full-stack apps with REST API and database. Project 10 introduces offline-first PWA, IndexedDB, and Service Worker. Project 11 adds HTML5 Canvas, a `requestAnimationFrame` game loop, time and simulation management, collision detection, keyboard and touch controls, and game state, pause, and restart. Project 12 adds the Web Audio API and `AudioContext`, `AnalyserNode` for frequency and waveform data, real-time Canvas visualization, audio lifecycle, object URL management, and playback, seek, volume, and mute controls. Project 13 adds the File API for local CSV import, a stateful parser, statistical analysis, tables with search/sort/pagination, SVG charts, and Blob export with best-effort formula mitigation. Project 14 adds a four-column Kanban board, drag-and-drop with native status control as an alternative, in-memory undo/redo snapshots of 50 actions, versioned `localStorage`, and transactional JSON import/export with canonicalization and allowlists. Project 15 adds a local image editor with Canvas, filters, rotate/flip, undo/redo with a 50-snapshot limit, non-destructive Before/After, import validation based on file/dimensions/pixels, format metadata preflight, and PNG/JPEG export. Project 16 adds an SVG-based visual diagram editor with nodes, connectors, drag, undo/redo, zoom/pan, fit-to-view, autosave, storage/import validation, and JSON/SVG/PNG export. Project 17 adds a browser-based stock trading simulator dashboard with deterministic synthetic market data, search/filter, stock details, price charts, buy/sell, portfolio, transaction history, watchlist, and autosave. Project 18 adds a developer tool for building and validating HTTP requests with a request model, Fetch HTTP client, history, collections, JSON import/export, and a dark workspace UI. Project 19 adds a local log reader and analyzer with streaming, search, level/time filters, statistics, pagination, `.log` export, and Unicode/export/timestamp/UX hardening. Project 20 adds a public GitHub repository visualizer using the GitHub REST API: repository metadata, branches, commit history, commit graph, branch comparison, and diff. This main README is intentionally an index so technical details stay centralized in each project's documentation.
