# Project 05 — Movie Explorer

Movie Explorer is a web app for searching, exploring, and saving favorite movies. The interface uses a dark cinematic theme with movie posters as the main visual element. All movie data comes from the TMDB API; the app does not ship fake movie data as default.

> This product uses the TMDB API but is not endorsed or certified by TMDB.

## Features

- **Home** with a featured movie (hero), Trending, Popular, Top Rated, and Upcoming.
- **Movie search** by title through TMDB, with a 450 ms debounce and a search button.
- **Load More** for search results and catalogs, with deduplication by movie ID.
- **Genre filter** and **sorting** by popularity or rating.
- **Active filter indicators** as removable chips, plus a reset filters button.
- **Movie details** in an accessible dialog: poster/backdrop, title, synopsis, rating, release date, genres, runtime, original language, and status.
- **Favorites** using `localStorage`, with favorite-button sync across cards, hero, and the detail dialog.
- **My Favorites** with an empty state and a favorites count in the navigation.
- Separate **loading, error, and empty states** for home, search, and favorites.
- **Poster placeholder** if `poster_path` is missing or the image fails to load.
- **Responsive** for desktop, tablet, and smartphone, including a mobile menu and keyboard navigation.
- **TMDB attribution** in the footer and README.

## Tech stack

- HTML5
- CSS3 (no CSS framework)
- Vanilla JavaScript with ES Modules
- TMDB API v3
- `localStorage` for favorites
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
    ├── app.js             # routing, state, events, UI orchestration
    ├── api.js             # configuration, requests, endpoints, and TMDB normalization
    ├── ui.js              # card, hero, state, dialog, and toast rendering
    ├── favorites.js       # favorites storage and sync
    └── utils.js           # formatting, image, filter, sorting, and debounce helpers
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
- `GET /movie/{movie_id}`
- `GET /genre/movie/list`

All requests go through `js/api.js`. That module handles:

- injecting the API key,
- a 12-second timeout,
- HTTP errors, network errors, and invalid JSON responses,
- data normalization so missing properties do not break the UI,
- separating page results, total pages, and total results.

For search, genre filters and sorting are applied to results already loaded in the browser, because the TMDB search endpoint does not accept `with_genres`/`sort_by` parameters like the discover endpoint. On the catalog view without a keyword, filters and sorting are sent to the `/discover/movie` endpoint. When sorting by rating, the app uses `vote_count.gte=100` so results are not dominated by films with few votes.

## Data and storage

Favorites are stored in the browser's `localStorage` under the key:

```text
movieExplorer.favorites.v1
```

The stored data is a movie summary (ID, title, poster, year, rating, genres, and other light metadata) so favorite cards can be displayed again after a reload. Full details are still fetched from TMDB when the detail dialog opens.

Favorites are local to that browser and device. Deleting site data in the browser also deletes the favorites list. Favorite changes from other tabs are synced through the `storage` event.

## API key security limitations

This is a frontend app with no backend. The API key used in the browser **is always visible** to users through source code, DevTools, or network requests. Putting it in `config.js` and adding that file to `.gitignore` only prevents the key from being committed; this is **not** a production-grade security mechanism.

For production use, a safer option is to add a backend/proxy server that stores credentials and forwards requests to TMDB. Such a backend is not included in this learning version.

## Testing

This repository includes no automated test suite or dedicated test scripts. There are no logs or reported results for syntax checks, mock data, or browser tests from earlier versions, so those cannot be verified from the repository. Checks that can be performed:

- Check syntax of all JavaScript modules.
- Check file structure, endpoints, configuration, attribution, and absence of credentials in committed files.
- Test response parsing/normalization with mock data.
- Test the home view, search, filters, details, favorites, empty poster, Load More, and error states.
- Check desktop and phone layouts and the browser console.

This documentation update did not run browser or live TMDB integration tests. Live integration testing can only be done after `config.js` is filled with a valid API key. Without a key, the app does not send search requests to TMDB and no successful live integration is claimed.

For manual testing after a key is available:

1. Open the home page and confirm all four movie sections appear.
2. Search for a movie title, then change genre and sort order.
3. Open a movie detail and close the dialog with the button, `Esc`, or backdrop click.
4. Add several favorites, reload the page, then open **Favorites**.
5. Remove favorites and confirm the navigation count updates.
6. Check the layout at desktop, tablet, and phone widths.

## TMDB attribution and notice

This app uses the TMDB API and images from TMDB. The TMDB logo included comes from the official [TMDB Logos & Attribution](https://www.themoviedb.org/about/logos-attribution) page and is used only for attribution. Movie Explorer is not an official product and is not endorsed or certified by TMDB.

Notice shown in the footer:

> This product uses the TMDB API but is not endorsed or certified by TMDB.

Movie data and images remain the property of TMDB and their respective rights holders.
