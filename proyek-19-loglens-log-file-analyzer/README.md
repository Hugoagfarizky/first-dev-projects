# Project 19 — LogLens: Local Log File Analyzer

LogLens is a local developer tool for reading and analyzing log files in the browser. All processing is designed to run on the user's device: no upload, telemetry, backend, or network connection.

**Current status: Phase 4 — Hardening & Final Polish.** The parser, streaming file reader, query engine, statistics, and exporter are now connected to the browser interface. Hardening covers Unicode line limits, export filename sanitization, ±14:00 timezone offsets, accessible invalid time range messages, and small download/drag-and-drop lifecycle fixes. Files can be loaded via file picker or drag-and-drop, filtered, viewed page by page, and exported as `.log` without a network connection.

## Goal

- Read local log files without sending them to a server.
- Display log lines with line numbers matching their physical position in the file.
- Recognize different log formats without assuming all files share the same structure.
- Provide searchable, filterable, paginated, and exportable logs that can be tested.
- Keep all log content in the browser and only in memory while the page is open.

## Phase 1 features

- Consistent log record model for plain text, structured text, and JSON Lines.
- Separate timestamp parser with date and time component validation.
- ISO 8601 support with `Z`, timezone offsets, local timestamps, and milliseconds.
- Handling of BOM at the start of input, LF/CRLF/CR line endings, blank lines, and line numbers.
- Level normalization `WARNING` → `WARN` and `CRITICAL` → `FATAL`.
- Responsive UI scaffold with `Local only` badge, empty state, statistics layout, filter toolbar, and log table.
- CSP with `connect-src 'none'`; no network connections.

## Phase 2 features

- Streaming file reader based on `File.stream()` and `TextDecoder`; files are not read all at once with `file.text()`.
- MVP limits: 20 MiB, 200,000 lines, and 64 KiB UTF-8 bytes per line.
- Byte-based progress, `AbortSignal` support, and structured errors for cancellation, invalid files, size/line limits, and stream failures.
- Case-insensitive literal search on `raw` and `message`, with inclusive level and time range filters.
- 10,000-hit query result limit, full match count, truncation flag, and result index for navigation.
- Level statistics, blank lines, records without timestamps, and earliest/latest valid timestamps.
- LF text exporter with sanitized `.log` file names.

## Phase 4 features

- File picker and drag-and-drop use `readLogFile()` based on `File.stream()`; file contents are not read all at once with `file.text()`.
- Read progress, file name, size, line count, and a Cancel button during loading.
- Structured errors for invalid files, files over 20 MiB, files over 200,000 lines, cancellation, and read failures.
- The previous dataset stays active when a new load fails or is cancelled; a newer load always wins over late async results.
- Case-insensitive literal search on `raw` and `message`, multi-select level filter including `UNKNOWN`, inclusive time filter, and filter reset.
- Pagination at 100 records per page (First/Previous/Next/Last) with physical line numbers and original source index preserved.
- Previous/next match navigation; navigation is limited to the first 10,000 hits with a warning when that limit is reached.
- Safe DOM-based literal search highlighting (`<mark>` via `createElement` + `textContent`), `raw` line inspection drawer with copy action, Local/UTC timestamp display toggle synced with the time filter, one-click in-memory sample dataset, level quick presets (`All`, `Error & Fatal`), and keyboard shortcuts (`/`, `Enter`/`Shift+Enter`, `Esc`).
- Full dataset statistics and statistics for all records matching the filter, not just the current page or first 10,000 results. Full dataset statistics do not change when filters change.
- Export of all filtered results through `buildExport()`. The `Blob` and download are only created after the export button is pressed; the object URL is revoked afterwards.
- Log data rendering uses `textContent`, `createElement`, and `DocumentFragment`. HTML/JavaScript payloads inside logs are shown as text, not executed.
- Responsive layout, table with internal scroll, control labels, visible keyboard focus, live region for status, and `prefers-reduced-motion` support.
- CSP still uses `connect-src 'none'`. No network, `localStorage`, `sessionStorage`, IndexedDB, or persistent log storage.

## Phase 4 limitations

- Match navigation is limited to the first 10,000 hits. Statistics and export still cover all filtered results.
- Multi-line stack traces are not grouped; each physical line remains a separate record.
- Logfmt or vendor-specific log formats are not supported.
- No session persistence. The dataset is lost when the page is closed or refreshed.
- Very large files are still limited to 20 MiB and 200,000 lines per MVP limits.

## Running

No external dependencies or build process. Because it uses ES Modules, run it through a local static HTTP server.

```powershell
cd proyek-19-loglens-log-file-analyzer
python -m http.server 8000
```

Open `http://localhost:8000/`, then pick a log file or drag a file onto the dropzone.

### Using the app

1. Pick a file via the **Choose log file** button, drag-and-drop, or click **Muat contoh log** to inspect an in-memory sample dataset. Limits: 20 MiB, 200,000 lines, and 64 KiB UTF-8 bytes per line.
2. Wait for read progress. The **Cancel** button is available while loading without replacing an already-loaded dataset.
3. Use literal search (`/` shortcut), level checkboxes or presets (`All`, `Error & Fatal`), the Local/UTC timestamp toggle, and the time range (with **Isi rentang log** helper) to filter. The **Reset filters** button restores the full dataset.
4. Use pagination, the previous/next match buttons (`Enter`/`Shift+Enter` in search), or expand **Detail** on any row to inspect and copy its raw log line.
5. Press **Export results** to download the filtered results as a sanitized `.log` file. Statistics and export cover all matches, including those beyond the 10,000-hit navigation limit.
6. Press **Clear dataset** to remove the file and filters from state and UI.

Files are not uploaded and not stored. Do not load logs that should not be read on this device.

## API

The app has no backend. All processing runs in the browser.

## Security

- CSP uses `connect-src 'none'`. No network requests.
- No `localStorage`, `sessionStorage`, IndexedDB, or persistent log storage.
- Dynamic data is rendered as safe text.
- Export file names are sanitized and limited to 255 UTF-8 bytes / 255 UTF-16 code units.
- No telemetry, analytics, or external services.

## Limitations

- Multi-line stack traces are not grouped.
- Logfmt or vendor-specific formats are not supported.
- No session persistence.
- File size and line limits apply.
- Not tested on browsers other than Chrome.

## Attribution

None — this project uses no external data sources or third-party services requiring attribution.
