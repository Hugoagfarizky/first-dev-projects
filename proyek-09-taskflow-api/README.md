# Project 09 — TaskFlow API

TaskFlow API is a full-stack task management application with a vanilla JavaScript frontend, an Express 5 REST API, and a SQLite database (`better-sqlite3`). Users can create, inspect, edit, delete, search, filter, sort, and paginate tasks with server-side persistence—or explore the workspace immediately in **Static UI Preview Mode** when hosted without a Node server.

## Features

- **Interactive status summary** with clickable KPI filter cards (`Total`, `Belum mulai`, `Dikerjakan`, `Selesai`).
- **Full task CRUD & detail inspection**: create and edit tasks in a modal dialog with unsaved-changes protection, view full untruncated details and copy task UUIDs, switch status inline on cards, and delete with confirmation.
- **Search, filters, sorting & URL sync**: search by title (press `/` to focus), filter by status and priority, sort by `created_at`, `priority`, or `due_date`, and preserve filter/page state in URL query parameters.
- **API Endpoint & Request Log Inspector**: collapsible workspace panel listing available endpoints and recent session request timings/statuses.
- **Static UI Preview Mode**: automatically activates when static hosting returns no Express API (or via `?preview=1`), storing realistic sample tasks in browser `localStorage` with a reset control and live-API reconnect button.
- **Accessible states & feedback**: loading skeletons on initial boot, busy overlays without list flicker, retryable error states, empty states, dynamic `aria-invalid`/`aria-describedby` validation, and live-region toasts.
- **Responsive layout**: tested from `320px` mobile screens up to wide desktops.

## Tech stack

- HTML5, CSS3 (custom properties, native `<dialog>`, light-only theme)
- Vanilla JavaScript (ES2020+, ES Modules, zero frontend build step)
- Node.js (`>=22.13.0`), Express 5
- SQLite via `better-sqlite3` (WAL mode + SQL migrations)

## Directory structure

```text
proyek-09-taskflow-api/
├── public/
│   ├── index.html                   # Page layout, SVG sprite, and native dialogs
│   ├── style.css                    # Design tokens, responsive grid, accessible states
│   └── js/
│       ├── app.js                   # State, URL sync, events, dialogs, focus handling
│       ├── api.js                   # Fetch wrapper, request log, preview mode detection
│       ├── previewStore.js          # Static preview localStorage store and validation
│       └── ui.js                    # DOM rendering, form validation ARIA, toast helpers
├── server/
│   ├── server.js                    # HTTP entry point and graceful shutdown
│   ├── app.js                       # Express app, CSP/security headers, static serving
│   ├── routes/tasks.js              # /api/v1/tasks route definitions
│   ├── controllers/tasksController.js
│   ├── services/tasksService.js     # Parameterized SQLite queries & transactions
│   ├── db/
│   │   ├── database.js              # SQLite connection & migration runner
│   │   └── migrations/
│   │       └── 001_create_tasks.sql
│   ├── middleware/
│   │   ├── errorHandler.js
│   │   └── notFound.js
│   └── utils/
│       ├── ApiError.js
│       ├── asyncHandler.js
│       └── validation.js            # Strict request body & query parameter validation
├── tests/
│   ├── api.test.js                  # End-to-end REST API + SQLite integration tests
│   └── tasks.test.js                # Unit tests for validation & ID/date rules
├── package.json
└── README.md
```

## Prerequisites

- Node.js `>=22.13.0` and npm.

## Running

```bash
cd proyek-09-taskflow-api
npm ci
npm start
```

Open `http://127.0.0.1:3000` for full Express + SQLite persistence.

> [!NOTE]
> Opening `public/index.html` through a static server (such as GitHub Pages) runs the frontend in **UI Preview Mode** backed by browser `localStorage` instead of SQLite. Run `npm start` locally for real database persistence.

### Environment variables

- `HOST` — bind address (default `127.0.0.1`).
- `PORT` — server port (default `3000`).
- `DB_PATH` — path to the SQLite database file (default `data/taskflow.sqlite`, or `:memory:`).

## API endpoints

- `GET /api/health` — check server and SQLite connection status.
- `GET /api/v1/tasks` — list tasks (`q`, `status`, `priority`, `sort`, `order`, `page`, `limit`).
- `GET /api/v1/tasks/:id` — retrieve a single task by UUID.
- `POST /api/v1/tasks` — create a new task (`201 Created` + `Location` header).
- `PATCH /api/v1/tasks/:id` — partially update allowed fields on an existing task.
- `DELETE /api/v1/tasks/:id` — delete a task (`204 No Content`).

## Data and storage

- Tasks are stored in SQLite (`tasks` table) when running the Express server locally.
- Each task contains: `id`, `title`, `description`, `status` (`todo` | `in_progress` | `done`), `priority` (`low` | `medium` | `high`), `due_date` (`YYYY-MM-DD` or `null`), `created_at`, `updated_at`.
- The server binds to `127.0.0.1` by default; do not expose it directly to the public internet.

## Testing

```bash
npm test
```

Runs both `tests/tasks.test.js` (unit validation tests) and `tests/api.test.js` (real Express + SQLite integration tests).

## Limitations & Security notes

- No authentication, authorization, rate limiting, CSRF, or HTTPS (intended for local single-user use).
- Never commit `.env`, API keys, or local `*.sqlite` files.
- All user input is validated server-side in `server/utils/validation.js`, and database access uses parameterized prepared statements.
