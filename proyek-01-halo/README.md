# Project 01 — Hello, Vibecoding!

The first static web page in this repository. The page uses **Hugo.dev** branding with the tagline "Exploring the web" and was built as a basic exercise in HTML, CSS, and JavaScript without frameworks, build tools, or external dependencies.

## Goal

This project is the starting point of the vibecoding learning journey: building a clean, responsive, and interactive page with semantic HTML, CSS, and vanilla JavaScript.

## Features

- Landing page with Home, Hello, and Experiments sections.
- Keyboard-navigable anchor navigation.
- **Say hello** button that cycles through three greeting messages.
- The greeting area uses `role="status"` and `aria-live="polite"` so text changes can be announced by screen readers.
- Footer year is updated automatically based on the device's year.
- Skip link, `:focus-visible` styling, and `prefers-reduced-motion` support.
- Responsive layout for desktop screens and small devices.

## Tech stack

- HTML5
- CSS3
- Vanilla JavaScript

No framework, dependency, CDN, build process, data storage, or backend.

## Directory structure

```text
proyek-01-halo/
├── index.html   # Page structure and content
├── style.css    # Theme, layout, responsiveness, and reduced motion
├── script.js    # Interactive greeting and footer year
└── README.md
```

## Prerequisites

A modern browser. No installation or dependencies required.

## Running

1. Open `proyek-01-halo/index.html` directly in the browser, or
2. Use Live Server from your editor.

The app requires no HTTP server, build step, or internet connection.

## Testing

This repository includes no automated test suite. Suggested manual checks:

1. Make sure the Home, Hello, and Experiments links point to the correct sections.
2. Click the **Say hello** button several times and confirm the three messages cycle.
3. Check the footer year matches the current year.
4. Navigate the page with Tab and confirm the skip link and focus are visible.
5. Test desktop and phone widths.
6. Enable `prefers-reduced-motion` and confirm non-essential animations are reduced.

This documentation update did not run browser tests.

## Limitations

- The interface is in English.
- The page is static and stores no user data.
- No backend, authentication, forms, or API integration.
- No automated tests or deployment process included.
