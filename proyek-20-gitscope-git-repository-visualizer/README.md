# Project 20 — GitScope: Git Repository Visualizer

GitScope is a read-only browser app for exploring public GitHub repositories. Users can inspect repository metadata, browse branches and commits, view the ancestry graph, compare two references, and read diffs from the GitHub REST API.

All processing happens in the browser. There is no backend, database, analytics, telemetry, CDN, external dependencies, token, or stored credentials.

## Implementation status

Phases 1–5 have been implemented and through final QA:

- Repository Explorer (metadata, branches, quick public sample presets, commit timeline, commit details with collapsible file patches).
- Commit Graph based on loaded parent SHAs with merge and missing-parent legend.
- Branch Comparison with ref swap control, commit pagination, file list, and keyboard-accessible tabs.
- Diff Viewer with accurate hunk line numbers, add/remove/context line differentiation, and display limits.
- Accessible mobile navigation drawer, live regions, and handling of loading, empty, error, rate limit, cancellation, and late responses.
- Unit tests with `node:test` and mocks, without additional testing dependencies.

## Tech stack

- HTML, CSS, and JavaScript ES Modules without a framework.
- GitHub REST API `https://api.github.com` with read-only GET access.
- Built-in browser `Intl` for number and date formatting.
- No build step and no package manager.

## Running the app

From the repository root:

```powershell
python -m http.server 8000
```

Open:

```text
http://localhost:8000/proyek-20-gitscope-git-repository-visualizer/
```

The app uses ES Modules, so it must be run through HTTP, not `file://`.

## Repository Explorer

- The URL must be of the form `https://github.com/owner/repo` (trailing slash and `.git` suffix are accepted).
- Invalid URLs are rejected before any API request is made.
- Displayed metadata: owner, default branch, stars, forks, open issues, language, update time, and a link to GitHub.
- The branch list loads 100 per page and can be extended with the **Load more branches** button.
- The commit timeline loads 30 per page for the active branch and can be paginated.
- Selecting a commit loads its details, statistics, and changed file list.
- Older requests are cancelled when the user switches repository or branch. Late-arriving responses must not overwrite the latest state.
- Loading, empty, error, rate limit, and cancellation states are shown in the appropriate live region.

## Commit Graph

- The graph is built only from `parents[].sha` relations on already-loaded commits.
- Commit chains produce child→parent edges; merge commits show all available parents.
- Parents that have not been loaded are marked `?` and the graph is marked partial.
- The graph is never claimed to be complete. The summary shows the number of displayed commits.
- A maximum of 100 nodes is displayed. If more commits are loaded, the graph is truncated and a truncation indicator is shown.
- Commit pagination adds nodes without duplicates.
- Nodes can be selected with the mouse, `Enter`, or `Space`. Keyboard focus is visible and preserved after the panel re-renders.
- A new repository or branch always replaces the old graph.
- The graph uses internal vertical and horizontal scroll so the page does not grow excessively.

## Branch Comparison

- Base and head are chosen from already-loaded branches and available commits on the timeline.
- Comparison only runs after the **Compare** button is pressed.
- Ahead/behind counts and commit counts come from the GitHub Compare API response; those values are not recomputed from partial data.
- Comparison commits load 30 per page and are merged without duplicates.
- The file list is taken only from the first page of the compare response, per GitHub API behavior. If it reaches 300 files, the UI notes that the list may be limited.
- Changing base/head cancels the in-flight request and clears old results so they do not mix.
- Switching repositories clears all comparison state.
- Comparison does not change the active branch in Repository Explorer.

## Diff Viewer

- Changed files can be selected from the list; the diff is shown without additional API requests.
- Hunk, context, addition, deletion, and metadata lines get distinct classes. The `+`, `-`, `@`, and space prefixes remain so color is not the only differentiator.
- When a patch is unavailable, it is shown as an API response limitation. GitScope does not infer that a file is binary just because the patch is missing.
- Patches are truncated before DOM elements are created: maximum 100,000 characters and 2,000 lines, with a truncation indicator.
- Commit file lists reaching 300 files are noted as possibly limited by the GitHub API.

## Security

- All dynamic data is rendered with `textContent`, `createElement`, `createDocumentFragment`, or `replaceChildren`.
- No `innerHTML`, `eval`, or `new Function`.
- External links are accepted only if they are HTTPS to `github.com` without credentials.
- CSP restricts scripts/styles/images to the same origin and connections only to `https://api.github.com`.
- The API client only allows known repository, branch, commit, and compare paths.
- No user token, authentication cookie, or credential storage.

## Rate limit and cache

- Without authentication, GitHub limits requests to about 60 per hour per IP.
- GitScope does not request a token and does not aggressively retry on 403/429.
- `x-ratelimit-*` and `retry-after` metadata are read from responses and shown when available.
- Cache is in-memory only, maximum 100 entries, with keys distinguishing data type, owner/repo, reference, and page.
- Cache is lost when the page reloads. No persistent cache or cloud storage.
- Pagination does not automatically load the entire history.

## Testing

Run all unit tests:

```powershell
node --test tests/*.test.mjs
```

Syntax check all modules:

```powershell
Get-ChildItem js -Filter *.js | ForEach-Object { node --check $_.FullName }
```

Tests use `node:test` and `node:assert/strict`, with a mock API for metadata, branches, commits, comparison, errors, rate limits, cancellation, and late responses. No additional testing dependencies.

## Structure

```text
proyek-20-gitscope-git-repository-visualizer/
├── README.md
├── index.html
├── style.css
├── assets/
│   └── icon.svg
├── js/
│   ├── app.js
│   ├── app-controller.js
│   ├── branch-model.js
│   ├── commit-graph.js
│   ├── commit-graph-renderer.js
│   ├── commit-normalizer.js
│   ├── compare-model.js
│   ├── formatters.js
│   ├── github-api-client.js
│   ├── patch-viewer.js
│   ├── repo-model.js
│   ├── ui.js
│   └── url-validator.js
└── tests/
    ├── app-controller.test.mjs
    ├── branch-model.test.mjs
    ├── commit-graph.test.mjs
    ├── commit-normalizer.test.mjs
    ├── compare-model.test.mjs
    ├── comparison.test.mjs
    ├── formatters.test.mjs
    ├── github-api-client.test.mjs
    ├── patch-viewer.test.mjs
    ├── qa-regression.test.mjs
    ├── repo-model.test.mjs
    ├── repository-explorer.test.mjs
    └── url-validator.test.mjs
```

## Features not yet available

- Contributor analytics.
- Analysis of frequently changed directories.
- Report or JSON export.
- GitHub authentication/token and private repository access.
- Persistent cache or cross-session sync.
- GitHub Enterprise or hosts other than `github.com`.
- Loading the entire repository history at once.
