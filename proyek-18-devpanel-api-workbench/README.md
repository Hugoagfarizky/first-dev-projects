# Project 18 — DevPanel API Workbench

DevPanel API Workbench is a browser-based developer tool for building and validating HTTP requests. In Phase 1, the request model, request builder, and JSON formatter foundations are available as pure modules testable without DOM or network.

All processing happens in the browser at this implementation stage. There is no backend, database, analytics, telemetry, CDN, external dependencies, or external services.

## Phase 1 features

- HTTP method validation: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`.
- Absolute `http:`/`https:` URL validation, rejecting other schemes, relative URLs, malformed URLs, and credentials.
- Positive integer timeout validation with a maximum limit.
- Query parameter builder with encoding, empty parameters, disabled parameters, duplicates, and special characters.
- Header validation, case-insensitive duplicate detection, newline detection, and sensitive header metadata.
- JSON body validation and construction, including rejection of a body on `GET`.
- JSON formatter: parse, pretty print, compact, and handling of invalid/empty/non-string input.
- Pure functions that do not mutate input.

## Phase 2 features

- Fetch API-based HTTP client with injectable dependencies.
- Integration with Phase 1 requests.
- Timeout, user cancellation, network/CORS errors, and body read failures.
- Non-2xx HTTP responses are still read as HTTP responses.
- Extraction of status, status text, headers, body, time, and response size.
- Response size limit with `Content-Length` detection and bounded stream reading.
- Pure response inspector for status, headers, raw/JSON body, metadata, and safe errors.

## Phase 3 features

- Generic versioned JSON storage with validation.
- Request history with sanitization of sensitive headers and sensitive queries.
- Collections with validation, import/export, limits, and credential sanitization.
- Handling of unavailable, corrupt, unsupported, read/write/quota storage.

## Phase 4 features

- Request builder UI with method, URL, query, headers, body, and timeout.
- Send and Cancel buttons.
- Response inspector with status, time, size, headers, body, and JSON formatting.
- History and collections integrated with actual storage.
- Collection import/export.
- Credential sanitization in history and collections.
- Responsive layout and basic accessibility.

## Features not yet available

- Interactive browser testing.

## File structure

```text
proyek-18-devpanel-api-workbench/
├── README.md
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

## Testing

Run from the project directory:

```powershell
cd D:\Github\vibecoding-journey\proyek-18-devpanel-api-workbench
node --test tests/*.test.mjs
```

Syntax checks:

```powershell
node --check js/request-model.js
node --check js/request-builder.js
node --check js/json-formatter.js
node --check js/http-client.js
node --check js/response-inspector.js
node --check js/storage.js
node --check js/history-storage.js
node --check js/collection-storage.js
node --check js/workbench-controller.js
node --check js/ui.js
node --check js/app.js
```

## Security

- No `eval` or `new Function`.
- URLs are validated with a protocol allowlist.
- Sensitive headers are flagged without copying their values into error messages.
- Input is not mutated.
- No network requests in Phase 1.
