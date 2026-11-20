# Project 09 — TaskFlow API

TaskFlow API is a task management application with a vanilla JavaScript frontend, an Express REST API, and a SQLite database. The app lets users create, edit, delete, search, and filter tasks, with all data stored on a local server.

## Features

- **Task dashboard** with total, not-started, in-progress, and completed counts.
- **Create tasks** with required title, optional description, priority (low/medium/high), optional due date, and optional category.
- **Edit and delete** tasks via a modal dialog, with deletion confirmation.
- **Search by title** and **filters** by status, priority, and sort order (newest, oldest, highest/lowest priority, nearest/farthest deadline).
- **Pagination** of task lists.
- **Loading, error, and empty states** with retry.
- **Form validation** with inline errors.
- **Toast notifications** for actions.
- **Responsive layout** from phone to desktop.

## Tech stack

- HTML5, CSS3
- Vanilla JavaScript (ES2020+, ES Modules)
- Node.js, Express 5
- SQLite (via better-sqlite3 or similar)
- No frontend framework or build step

## Directory structure

```text
proyek-09-taskflow-api/
├── public/
│   ├── index.html       # Page structure, dialogs, and icon sprite
│   ├── style.css        # Theme, layout, responsive rules
│   └── js/
│       ├── app.js       # State, events, dialogs, and rendering
│       ├── api.js       # Fetch wrapper for the REST API
│       ├── ui.js        # DOM rendering helpers
│       └── utils.js     # Formatting and validation helpers
├── server/
│   ├── server.js        # Express entry point
│   ├── routes.js        # Task routes
│   ├── db.js            # SQLite connection and migrations
│   └── validators.js    # Input validation
├── tests/               # Unit and integration tests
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

Open `http://127.0.0.1:3000`.

Do not open `public/index.html` directly or use Live Server for this project. The frontend uses relative API URLs and the API does not enable CORS. Configuration instructions for `HOST`, `PORT`, and `DB_PATH` are available in the Project 09 README.

### Environment variables

- `HOST` — bind address (default `127.0.0.1`).
- `PORT` — server port (default `3000`).
- `DB_PATH` — path to the SQLite database file.

## API endpoints

- `GET /api/tasks` — list tasks (supports `q`, `status`, `priority`, `sort`, `page`, `limit`).
- `GET /api/tasks/:id` — get a single task.
- `POST /api/tasks` — create a task.
- `PUT /api/tasks/:id` — update a task.
- `DELETE /api/tasks/:id` — delete a task.

## Data and storage

- Tasks are stored in a SQLite database on the server.
- Each task has: `id`, `title`, `description`, `status` (todo/in_progress/done), `priority` (low/medium/high), `dueDate`, `category`, `createdAt`, `updatedAt`.
- The server binds to `127.0.0.1` by default; do not expose it to the internet.

## Testing

```bash
npm test
```

## Limitations

- No authentication, authorization, rate limiting, CSRF, or HTTPS.
- Server binds to `127.0.0.1` by default; use locally and do not expose to the internet.
- Single-user; no multi-device sync.
- Data is stored on the local machine only.
- The native date picker may follow the browser locale.

## Security notes

- Do not commit `.env` or any file containing credentials.
- Do not expose the server to the internet.
- Validate all input on the server side (already implemented in `validators.js`).
- Use HTTPS in production (not included in this learning version).
