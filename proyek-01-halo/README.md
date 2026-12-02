# Project 01: Hello, Vibecoding!

The first static web page in the `first-dev-projects` repository. The page uses **Hugo.dev** branding with the tagline "Exploring the web" and is built with semantic HTML, modern CSS, and vanilla JavaScript, without frameworks, build tools, or external dependencies.

## Goal

This project is the starting point of the vibecoding learning journey: building a clean, responsive, accessible, and lightly interactive landing page with standard web technologies that works straight from local files or any static server.

## Features

- **Warm Editorial Light Theme**: Minimalist warm-paper palette with cobalt accents, architectural grid backdrop, and curated per-pillar color accents.
- **Navigation & Scrollspy**: Sticky translucent header with a layered geometric SVG brand mark (matching the inline SVG favicon), reading progress bar, scroll elevation, keyboard-navigable anchor links, and automatic active-section indication (`aria-current="location"`).
- **Interactive Hero Studio Card & Editorial Metadata**:
  - Two-column hero with subtle architectural grid aura, serif italic display accent, and plain-text Focus, Stack, and Status columns.
  - Interactive Studio Specimen card with clickable focus tracks (`CORE`, `WEB`, `3D`, `LOCAL-FIRST`) and clickable SVG orbit nodes wired via the Invoker Commands API (`commandfor` / `command` with zero-dependency fallback).
  - Live spec readout, dynamic metrics, subtle pointer-reactive orbit parallax, and direct pillar jump links that open and spotlight matching cards in `#experiments`.
  - Minute-boundary synchronized local `<time>` clock (re-syncs on tab visibility change) and an accessible **Pause / Play** motion control (WCAG 2.2.2) alongside `prefers-reduced-motion` support.
- **Interactive Greeting ("A small hello")**:
  - Live time-of-day session badge, optional visitor name input (`<label for="visitor-name">`, submits on `Enter` or click).
  - Time-of-day aware salutation (*Good morning / afternoon / evening*) and five rotating greeting messages.
  - Response counter indicator (`1 / 5` through `5 / 5`) and a **Reset** button.
  - Status output uses `role="status"` and `aria-live="polite"` for screen reader announcements.
- **Expanded Experiments Grid (6 Pillars)**: Six color-accented cards with custom SVG icons (*Design Systems*, *Frontend & Full-Stack*, *3D & Motion*, *Local-First & Desktop*, *Games & Canvas*, and *Dev Tools & Process*) and independent native `<details>` / `<summary>` notes disclosures.
- **Accessibility & Visual Polish**:
  - Skip link to main content (`#main` with `tabindex="-1"`), `:focus-visible` indicators, touch-friendly target sizes, and `forced-colors: active` support.
  - Opt-in animations via `@media (prefers-reduced-motion: no-preference)` and Web Animations API transitions without forced layout reflows.
  - Inline SVG favicon, automatic footer copyright year, and **Back to top** shortcut.

## Tech stack

- HTML5 (semantic landmarks, `<details>`/`<summary>`, `<time>`, Invoker Commands `commandfor`/`command`, inline SVG)
- CSS3 (`clamp()`, `::details-content`, `:has()`, `forced-colors`, `prefers-reduced-motion`)
- Vanilla JavaScript (Invoker Commands API + manual fallback, Web Animations API, `requestAnimationFrame` scrollspy & pointer parallax, exact-minute synchronized clock)

No framework, dependency, CDN, build process, data storage, or backend.

## Directory structure

```text
proyek-01-halo/
├── index.html   # Page structure, favicon metadata, and content
├── style.css    # Editorial theme tokens, responsive layout, opt-in motion, and a11y
├── script.js    # Personalized greeting, live clock, scroll progress, scrollspy, and footer year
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
2. Live browser verification across desktop (`1280×800`) and mobile (`390×844`) viewports with 0 console errors.
3. Interactive Hero Studio Card: switching between `CORE`, `WEB`, `3D`, and `LOCAL-FIRST` chips and SVG orbit nodes, live spec/metric updates, pillar jump & spotlight, **Pause / Play** orbit animation toggle, and exact-minute clock display.
4. Interactive greeting flow: empty submit, personalized submit with visitor name, message cycling, and **Reset**.
5. Independent `<details>` card disclosures, responsive 3×2 desktop / 2×3 tablet / 1-column mobile grid symmetry, scroll progress bar, and `aria-current="location"` scrollspy updates.

## Limitations

- The interface is in English.
- The page is static and stores no user data.
- No backend, authentication, or external API integration.
