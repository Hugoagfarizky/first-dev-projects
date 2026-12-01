# Project 01: Hello, Vibecoding!

The first static web page in the `first-dev-projects` repository. The page uses **Hugo.dev** branding with the tagline "Exploring the web" and is built with semantic HTML, modern CSS, and vanilla JavaScript, without frameworks, build tools, or external dependencies.

## Goal

This project is the starting point of the vibecoding learning journey: building a clean, responsive, accessible, and lightly interactive landing page with standard web technologies that works straight from local files or any static server.

## Features

- **Adaptive Light & Dark theme**: Follows the system color scheme (`color-scheme: light dark` and `light-dark()` with `@media (prefers-color-scheme: dark)` fallbacks), with a two-state header toggle, FOUC prevention, cross-tab sync, and optional `localStorage` override persistence.
- **Navigation & Scrollspy**: Sticky translucent header with brand monogram, reading progress bar, scroll elevation, keyboard-navigable anchor links, and automatic active-section indication (`aria-current="location"`).
- **Hero Studio Card & Editorial Metadata**: Two-column hero with subtle architectural grid aura, serif italic display accent, interactive studio specimen card (live local clock, SVG orbit visual, theme mode status, and project metrics), plus plain-text Focus, Stack, and Status columns.
- **Interactive Greeting ("A small hello")**:
  - Live time-of-day session badge, optional visitor name input (`<label for="visitor-name">`, submits on `Enter` or click).
  - Time-of-day aware salutation (*Good morning / afternoon / evening*) and five rotating greeting messages.
  - Response counter indicator (`1 / 5` through `5 / 5`) and a **Reset** button.
  - Status output uses `role="status"` and `aria-live="polite"` for screen reader announcements.
- **Expanded Experiments Grid (6 Pillars)**: Six color-accented cards with custom SVG icons (*Design Systems*, *Frontend & Full-Stack*, *3D & Motion*, *Local-First & Desktop*, *Games & Canvas*, and *Dev Tools & Process*) and independent native `<details>` / `<summary>` notes disclosures.
- **Accessibility & Visual Polish**:
  - Skip link to main content (`#main` with `tabindex="-1"`), `:focus-visible` indicators, touch-friendly target sizes, and `forced-colors: active` support.
  - Opt-in animations via `@media (prefers-reduced-motion: no-preference)` and Web Animations API transitions without forced layout reflows.
  - Inline SVG favicon and automatic footer copyright year.

## Tech stack

- HTML5 (semantic landmarks, `<details>`/`<summary>`, `<meta name="color-scheme">`)
- CSS3 (`color-scheme`, `light-dark()`, `:has()`, `clamp()`, `::details-content`, `forced-colors`)
- Vanilla JavaScript (Web Animations API, `requestAnimationFrame` scrollspy, safe `localStorage` fallback)

No framework, dependency, CDN, build process, or backend.

## Directory structure

```text
proyek-01-halo/
├── index.html   # Page structure, theme/favicon metadata, and content
├── style.css    # Light/Dark tokens, responsive layout, opt-in motion, and a11y
├── script.js    # Theme toggle, personalized greeting, scrollspy, and footer year
└── README.md
```

## Prerequisites

A modern browser. No installation or dependencies required.

## Running

1. Open `proyek-01-halo/index.html` directly in the browser (`file://`), or
2. Start a local static HTTP server (e.g. `python -m http.server 8000` from the repository root and visit `http://localhost:8000/proyek-01-halo/`), or use Live Server from your editor.

The app requires no build step or internet connection.

## Testing

This project includes no automated test suite. Verification performed:

1. JavaScript syntax check (`node --check proyek-01-halo/script.js`).
2. Live browser verification across desktop (`1280×800`) and mobile (`390×844`) viewports in both Light and Dark modes with 0 console errors.
3. Theme toggle persistence across reload and reset back to system default.
4. Interactive greeting flow: empty submit, personalized submit with visitor name, message cycling, and **Reset**.
5. Independent `<details>` card disclosures, responsive 3×2 desktop / 2×3 tablet / 1-column mobile grid symmetry, and `aria-current="location"` scrollspy updates.

## Limitations

- The interface is in English.
- The page is static; `localStorage` is used only to store an optional Light/Dark theme override locally (safely ignored if storage is unavailable).
- No backend, authentication, or external API integration.
