# Project 05 — Movie Explorer

Movie Explorer is a web app for searching, exploring, watching trailers, and saving favorite movies. The interface uses a dark cinematic theme with movie posters as the main visual element. All movie data comes from the TMDB API; the app does not ship fake movie data as default.

> This product uses the TMDB API but is not endorsed or certified by TMDB.

## Features

- **Home Spotlight Carousel**: Interactive hero rotating up to 5 featured trending movies with backdrop imagery, slide indicators, prev/next controls, pause-on-hover/focus, `prefers-reduced-motion` support, and a quick **Acak film** random picker.
- **Horizontal Scrollable Shelves**: Trending, Popular, Top Rated, and Upcoming rails (up to 12 movies per shelf) with scroll-snap, prev/next arrow buttons, edge fade hints, and category presets linking into **Jelajahi**.
- **Header Instant Search & Keyboard Shortcut**: Search from any view via the header bar or press `/` to jump into search, complete with a live debounced 5-result preview dropdown (mini posters, year, rating, `ArrowUp`/`ArrowDown`/`Enter`/`Escape` navigation) to open movie details immediately without leaving your current page.
- **Movie Search, Recent Searches & Random Picker**: Title search through TMDB with a 450 ms debounce, submit button, up to 6 recent queries persisted in `localStorage` as removable chips, and **"Bingung nonton apa?"** random high-rated movie picker that respects active Discover filters (plus an in-dialog **Acak lagi** reroll button).
- **Quick Genre Pills, Language, Year & Minimum Rating Filters**: One-click horizontally scrollable genre pills synced with the genre dropdown (with duplicate TMDB `id-ID` genre labels disambiguated), **original language** filter (`id`, `en`, `ko`, `ja`, `zh`, `fr`, `es`, `hi`), **release-year** filter (`2026`, `2025`, `2024`, `2020–2023`, `2010–2019`, `Klasik < 2010`), **minimum rating** filter (`≥ 6,0`, `≥ 7,0`, `≥ 8,0`), and sorting by Popularity, Highest Rating, Newest Release, or Most Voted.
- **Load More** for search results and catalogs, with deduplication by movie ID and locale-formatted counts.
- **Active filter indicators** as removable chips, plus a reset filters button.
- **Cinema-Grade Movie & Person Detail Dialog**:
  - Single-request TMDB `append_to_response=videos,credits,recommendations,watch/providers,release_dates,reviews` plus automatic `en-US` fallback when `id-ID` overview, trailer, or reviews are missing.
  - Poster, backdrop, tagline, age certification badge (`ID` with `US` fallback), Indonesian-localized status, clickable director links, runtime, release date, genres, original language, and TMDB vote count.
  - **Where to Watch in Indonesia (`watch/providers`)**: Categorized streaming subscription (*Langganan*), rental (*Sewa*), and purchase (*Beli*) platform logos with JustWatch attribution.
  - **On-demand YouTube Trailer** embed (`youtube-nocookie.com`) loaded only when requested, plus direct YouTube link.
  - **Clickable Cast & Director Profiles (`/person/{id}`)**: Click any cast card or director name to view biography and top filmography inside the same dialog, connected to the **← Kembali** navigation stack.
  - **Community Reviews**: Up to 3 TMDB viewer reviews with expandable `<details>` full text.
  - **Recommended Movies rail** with in-dialog navigation and **← Kembali** history.
  - Accessible `<dialog closedby="any">` with top-layer entry/exit animations and scroll containment (`overscroll-behavior: contain`).
- **Personal Collection ("Koleksi Pribadi" — Mini Letterboxd)**:
  - Track movies as **Ingin ditonton** (Watchlist) or **Sudah ditonton** (Watched), assign a **1–5 star personal rating**, and write a **personal note** directly inside the detail dialog.
  - Personal stats bar (total saved, watched count + recorded watch duration, watchlist count, top favorite genre, average personal rating), status filter tabs, title/note search, sorting (including Personal Rating), Clear All with Undo toast, and **Export / Import JSON** backup.
- Separate **loading, error, and empty states** for home, discover, and collection, plus poster placeholders on missing or failed images.
- **Bespoke geometric SVG brand mark**, responsive desktop/tablet/phone layout, mobile navigation menu, and **TMDB & JustWatch attribution** in the footer and README.

## Tech stack

- HTML5
- CSS3 (no CSS framework)
- Vanilla JavaScript with ES Modules
- TMDB API v3
- `localStorage` for favorites and recent searches
- No runtime dependencies or build step

## Directory structure

```text
proyek-05-movie-explorer/
├── index.html
├── style.css
├── README.md
├── .gitignore
├── config.example.js
├── config.js              # local, ignored by Git, not included in commits
├── assets/
│   └── tmdb-logo.svg      # official TMDB logo for attribution
└── js/
    ├── app.js             # routing, state, events, hero carousel, dialog history, UI orchestration
    ├── api.js             # configuration, requests, endpoints, append_to_response, and TMDB normalization
    ├── ui.js              # card, hero, rails, chips, cast, trailer, dialog, and toast rendering
    ├── favorites.js       # favorites storage, undo restore, and cross-tab sync
    └── utils.js           # formatting, localization helpers, image, year/genre filter, sorting, and debounce
```

## Prerequisites

- A modern browser supporting ES Modules.
- An internet connection to access TMDB.
- A TMDB v3 API key for live data.
- A local static HTTP server; no runtime dependencies, build step, or package installation.
- Python, the Live Server extension, or another static server to run the app.

## Getting TMDB API access

1. Create a TMDB account at <https://www.themoviedb.org/signup>.
2. Open account settings, then choose the **API** menu.
3. Register an application to get an **API Key (v3 auth)**.
4. Read the official documentation at <https://developer.themoviedb.org/docs>.

This app uses the v3 API key through the `api_key` parameter on requests to `https://api.themoviedb.org/3`.

## Local configuration

1. Copy the example file:

   ```powershell
   Copy-Item config.example.js config.js
   ```

   Or on macOS/Linux:

   ```bash
   cp config.example.js config.js
   ```

2. Open `config.js` and fill in the value with your API key:

   ```js
   window.MOVIE_EXPLORER_CONFIG = {
     tmdbApiKey: "PUT_YOUR_TMDB_API_KEY_HERE",
   };
   ```

3. `config.js` is already in the project's `.gitignore` and **must not be committed**.
4. If `config.js` is still empty, the app can still be opened, but it shows configuration instructions and does not send requests to TMDB.

Never put a real API key in `config.example.js`, `index.html`, or any other source file.

## Running the app

Because the app uses ES Modules, run it through a simple HTTP server, not by opening `index.html` directly via `file://`.

From the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-05-movie-explorer/
```

If Python is unavailable, use another local static server, such as the Live Server extension in your editor. No build step is required.

## How the data works

TMDB endpoints used:

- `GET /trending/movie/week`
- `GET /movie/popular`
- `GET /movie/top_rated`
- `GET /movie/upcoming`
- `GET /search/movie`
- `GET /discover/movie`
- `GET /movie/{movie_id}?append_to_response=videos,credits,recommendations,watch/providers,release_dates,reviews` (with optional `en-US` fallback when localized overview, trailer, or reviews are missing)
- `GET /person/{person_id}?append_to_response=movie_credits` (with optional `en-US` biography fallback)
- `GET /genre/movie/list`

All requests go through `js/api.js`. That module handles:

- injecting the API key,
- a 12-second timeout,
- HTTP errors, network errors, and invalid JSON responses,
- data normalization and duplicate localized genre label disambiguation,
- separating page results, total pages, and total results.

For search, genre/year filters and sorting are applied to results already loaded in the browser, because the TMDB search endpoint does not accept `with_genres`/`sort_by`/`primary_release_date` parameters like `/discover/movie`. On the catalog view without a keyword, filters and sorting are sent directly to `/discover/movie`. When sorting by rating, the app uses `vote_count.gte=100` so results are not dominated by films with few votes.

## Data and storage

Data stored locally in browser `localStorage`:

- `movieExplorer.favorites.v1` — movie summaries (ID, title, poster, year, rating, genres, light metadata, and `savedAt` timestamp) synced across tabs via the `storage` event.
- `movieExplorer.recentSearches.v1` — up to 6 recent search terms for quick re-querying.

Full movie details (credits, trailer, recommendations) are fetched live from TMDB when the detail dialog opens and cached in memory for the current session.

## API key security limitations

This is a frontend app with no backend. The API key used in the browser **is always visible** to users through source code, DevTools, or network requests. Putting it in `config.js` and adding that file to `.gitignore` only prevents the key from being committed; this is **not** a production-grade security mechanism.

For production use, a safer option is to add a backend/proxy server that stores credentials and forwards requests to TMDB. Such a backend is not included in this learning version.

## Testing

No automated test suite is bundled with this static project. Checks to perform locally:

- Validate syntax of all JavaScript modules (`node --check js/*.js`).
- Confirm `config.js` stays ignored by Git and no credentials exist in committed files.
- Verify live TMDB flows in the browser:
  1. Home Spotlight Carousel controls, 4 horizontal movie rails, scroll buttons, and category presets.
  2. Header quick search, `/` keyboard shortcut, Discover search, recent search chips, quick genre pills, year filter, sorting, and Load More.
  3. Movie detail dialog: localized status, English synopsis fallback, trailer toggle, cast strip, recommendation drill-down + Back button, and closing via button, `Esc`, or backdrop click.
  4. Favorites: add/remove sync across views, reload persistence, local search/sort, and Clear All + Undo toast.
  5. Desktop, tablet, and phone responsive layouts with 0 console/network errors.

## TMDB attribution and notice

This app uses the TMDB API and images from TMDB. The TMDB logo included comes from the official [TMDB Logos & Attribution](https://www.themoviedb.org/about/logos-attribution) page and is used only for attribution. Movie Explorer is not an official product and is not endorsed or certified by TMDB.

Notice shown in the footer:

> This product uses the TMDB API but is not endorsed or certified by TMDB.

Movie data and images remain the property of TMDB and their respective rights holders.
