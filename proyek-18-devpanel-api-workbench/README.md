# Project 18 — DevPanel API Workbench

DevPanel API Workbench is a browser-based developer tool for building, sending, and inspecting HTTP requests locally. All request building, validation, JSON formatting, history, and collections run entirely in the browser with zero backend, database, telemetry, or external runtime dependencies.

## Features

- **Request Builder & Validation**:
  - HTTP method validation: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`.
  - Absolute `http:`/`https:` URL validation (rejects unsupported schemes, relative URLs, malformed URLs, and embedded credentials).
  - Positive integer timeout validation (`1–120000` ms).
  - Query parameter builder with enable/disable toggles, URL encoding, and special-character support.
  - Header validation with case-insensitive duplicate detection, newline/control-character rejection, and sensitive header detection.
  - JSON request body editor with inline validation, **Format JSON**, **Compact**, and `GET` body guard.
  - Quick actions (`Muat contoh` & `Reset`) without automatic network requests on page load.
- **HTTP Client & Response Inspector**:
  - Fetch API client with timeout, user cancellation (`Cancel` / `Esc`), network/CORS error reporting, and bounded response stream reading (`1 MiB` limit).
  - Non-2xx responses inspected as valid HTTP responses with status-coded badges, duration (`ms`), size, structured header list, `Formatted`/`Raw` JSON toggle, and one-click clipboard copy.
- **Local History & Collections**:
  - Versioned `localStorage` persistence with automatic sanitization of sensitive headers (`Authorization`, `Cookie`, `X-Api-Key`, etc.) and sensitive query keys (`token`, `access_token`, `api_key`, `password`, `secret`).
  - History entries display HTTP method, URL, status code, duration, size, and localized timestamp with reload and delete actions.
  - Collections support saving the active request, reloading into the workbench, and atomic JSON export/import.
- **Accessibility & Security**:
  - Strict Content Security Policy (`default-src 'self'`, `style-src 'self'`, `script-src 'self'`).
  - Skip link, landmark roles, explicit form labels, WAI-ARIA `tablist`/`tab`/`tabpanel` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), `Ctrl+Enter`/`Cmd+Enter` submit shortcut, visible `:focus-visible` outlines, and responsive stacked tables for mobile viewports (`>= 320px`).

## Browser Limitations

- Cross-origin requests executed directly from the browser are subject to the target server's CORS policy and exposed headers (`Access-Control-Allow-Origin` / `Access-Control-Expose-Headers`).

## File Structure

```text
proyek-18-devpanel-api-workbench/
├── index.html
├── style.css
├── README.md
├── assets/
│   └── icon.svg
├── js/
│   ├── app.js
│   ├── ui.js
│   ├── workbench-controller.js
│   ├── request-model.js
│   ├── request-builder.js
│   ├── json-formatter.js
│   ├── http-client.js
│   ├── response-inspector.js
│   ├── storage.js
│   ├── history-storage.js
│   └── collection-storage.js
└── tests/
    ├── request-model.test.mjs
    ├── request-builder.test.mjs
    ├── json-formatter.test.mjs
    ├── http-client.test.mjs
    ├── response-inspector.test.mjs
    ├── storage.test.mjs
    ├── history-storage.test.mjs
    ├── collection-storage.test.mjs
    └── app-integration.test.mjs
```

## Running Locally

From the repository root (`d:\Github\firstdev`):

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000/proyek-18-devpanel-api-workbench/` in a modern browser.

## Testing

Run from `proyek-18-devpanel-api-workbench`:

```powershell
cd proyek-18-devpanel-api-workbench
node --test tests/*.test.mjs
```

Syntax checks:

```powershell
Get-ChildItem js/*.js | ForEach-Object { node --check $_.FullName }
```
