# Project 11 — Astro Dodge

Astro Dodge is a space-themed arcade survival game built with HTML5 Canvas, CSS, and vanilla JavaScript. Styled after **NASA 70s / Braun Industrial Hardware**, it pairs a cool matte aluminum-ceramic console casing and International Safety Orange tactile buttons with a recessed dark flight-scope Canvas display.

This game was built as an exercise in building a 2D game without frameworks, a game engine, npm dependencies, or a build process. All visuals — Apollo ceramic shuttle, lunar basalt & ochre meteoroids, 3-depth parallax starfield with navigational glints, double-ringed banded planet, companion moon, low-orbit planetary horizon limb, cosmic dust band, particles, calibration reticles, and the inline SVG flight-patch emblem — are rendered directly in the browser without external assets.

## Learning goals

- Draw and animate 2D objects directly on Canvas without per-frame gradient allocations.
- Run a single game loop with `requestAnimationFrame` and fixed-step delta time.
- Separate simulation updates from rendering.
- Handle keyboard and pointer input for touch devices cleanly.
- Detect collisions between the ship's hitbox and asteroids, with clear impact feedback.
- Manage game state, score, difficulty wave level, survival duration, and local high score.
- Keep the canvas sharp and responsive without resizing it every frame.

## Gameplay features

- The Apollo ceramic shuttle moves horizontally at the bottom of the flight scope with subtle lateral banking and a multi-stage booster flame, and cannot leave the bounds.
- Lunar basalt and ferrous ochre meteoroids spawn from the top with varying position, size, and speed, with lightweight anti-clustering across consecutive spawns.
- Spawn interval shortens and speed increases gradually during the first ~75 seconds, surfaced in the unified digital HUD readout as hazard wave level (`Lv 1` to `Lv 5`).
- Asteroids that pass the bottom of the arena are removed from the object list.
- The number of active asteroids is capped at 26 so objects cannot pile up without limit.
- Score increases by 10 points per second of survival.
- The opening menu renders an ambient space patrol scene (static when `prefers-reduced-motion` is enabled).
- A collision ends the game, highlights the colliding asteroid and crosshair impact ring, and shows the final score, survival duration, peak wave level, and record status.
- The high score is stored in `localStorage` (`astroDodgeHighScore`) and is only updated on game over if the new score is higher.
- Pause stops the simulation and the score; restart reuses the same loop instead of creating a new one.
- An inactive tab automatically pauses the game.
- `prefers-reduced-motion` disables decorative particles, star twinkle, banking, and spatial entrance animations while keeping non-motion UI feedback intact.
- The UI uses Indonesian and provides text status plus keyboard and forced-colors accessibility support.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move left | `ArrowLeft` or `A` | **Kiri** rocker button |
| Move right | `ArrowRight` or `D` | **Kanan** rocker button |
| Pause / resume | `P` or `Escape` (works even while focus is on **Lanjutkan**), or `Space` when focus is on the arena | **Jeda** / **Lanjutkan** button |
| Start / play again | `Enter` or `Space` when focus is not on another interactive button, or **Mulai permainan** / **Main lagi** | Same button |

The movement keys do not move the ship when focus is on an interactive button. When an overlay dialog is active, the canvas and touch controls are isolated from `Tab` navigation (`tabIndex = -1` / `inert`); after starting, focus moves to the canvas, and after pausing, focus moves to **Lanjutkan**.

## Tech stack

- HTML5 (inline SVG flight-patch logo & favicon, semantic landmarks, skip link, `inert`)
- CSS3 (NASA 70s / Braun aluminum-ceramic light chassis + recessed dark scope tokens, `dvh` viewport sizing, `@media (forced-colors: active)`)
- Vanilla JavaScript with ES Modules
- Canvas 2D API
- `requestAnimationFrame`
- `localStorage` only for the high score

No framework, game engine, backend, external API, npm dependency, build tool, Service Worker, or PWA feature.

## Directory structure

```text
proyek-11-astro-dodge/
├── index.html
├── style.css
├── README.md
└── js/
    ├── app.js
    ├── game.js
    ├── player.js
    ├── asteroid.js
    └── collision.js
```

- `index.html`: hardware console markup, 4-quadrant NASA 70s / Braun vector backdrop schematics, inline SVG flight-patch logo & favicon, skip link, canvas, dialog overlays, unified telemetry HUD (`Skor`, `Rekor`, `Gelombang`), and SVG rocker touch buttons.
- `style.css`: NASA 70s / Braun Industrial Hardware theme, layered studio lighting, registration micro-dot & orbital drafting backdrop, responsive `dvh` layout, crisp tactile button geometry, focus outlines, `forced-colors` support, and selective `prefers-reduced-motion`.
- `js/app.js`: DOM references, keyboard/pointer input, overlay focus isolation, UI state, high score in `localStorage`, resize, and visibility handling.
- `js/game.js`: single `rAF` loop, fixed-step simulation, ambient menu scene, 3-depth parallax starfield, shooting stars, companion moon, double-ringed banded planet, low-orbit planetary horizon limb, cosmic dust belt, scope calibration reticles, spawning, score, hazard wave level, impact crosshair, cached background gradients, and rendering.
- `js/player.js`: position, movement bounds, banking tilt, hitbox, cached ceramic shuttle gradients, and multi-stage thruster drawing.
- `js/asteroid.js`: lunar basalt & ferrous ochre palette variants, layered polygon shading, rotation, impact highlight, and cleanup.
- `js/collision.js`: clamp helper, circle-vs-rectangle detection, and player-asteroid collision.

## Running

Because JavaScript is loaded as ES Modules, use a local static server. The game requires no dependency installation.

From the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-11-astro-dodge/
```

Alternatively, use another local static server or the Live Server feature in your editor. Opening `index.html` directly via `file://` is not recommended because ES Module imports may be blocked by the browser.

## How it works

### Game loop and delta time

The game creates a single `requestAnimationFrame` loop when the `Game` object is created. The loop schedules itself and does not create a second loop on start, pause, resume, or restart.

Delta time from the browser is capped at 0.1 seconds so an inactive tab does not make objects jump far. The simulation runs in fixed 1/120-second steps using an accumulator, with a maximum of 12 steps per frame. This keeps movement and collisions consistent when the frame rate changes, while avoiding a spiral of death.

While the state is not `playing`, the simulation and score are not updated. Rendering still runs to keep the background, ambient menu patrol, explosion particles, and overlays visible. When the tab becomes visible again, the game stays paused until the user presses **Lanjutkan** (or `Escape` / `P`).

### Collision detection

Asteroid hitboxes are modeled as circles (`radius * 0.82`), while the ship uses a rectangle smaller than the ship hull (`PLAYER_WIDTH * 0.58` by `PLAYER_HEIGHT * 0.52`). `circleIntersectsRect()` finds the closest point between the circle center and the rectangle, then compares the distance with the radius.

Collision checks run on every 1/120-second fixed step. Asteroids that leave the bottom of the arena are removed from the array. If a collision is detected, the state changes to `gameover`, the colliding asteroid and impact point are recorded for visual feedback, and the final score, duration, and wave level are sent to the UI.

### Score, difficulty, and high score

- Survival time is counted only while in the `playing` state.
- Score is `floor(survivalTime × 10)`, so it increases by 10 points per second.
- Difficulty ramps over 75 seconds (`Lv 1` to `Lv 5`): spawn interval approaches 0.35 seconds and asteroid speed increases while retaining random variation.
- A maximum of 26 active asteroids; off-screen asteroids are cleaned up each step.
- The high score is stored under the key `astroDodgeHighScore` and is only replaced on game over if the final score is higher than the previous high score.

### Accessibility and safety

- Skip link at the start of the document jumps directly to the game stage.
- Inline SVG logo and button icons use `aria-hidden="true"` and `focusable="false"`, while controls carry explicit Indonesian labels.
- Active modal overlays apply `role="dialog"` / `aria-modal="true"`, isolate `#game-canvas` (`tabIndex = -1`), and set `inert` on touch controls.
- `#game-canvas:focus-visible` uses a high-contrast `outline` (rather than `box-shadow`) plus `@media (forced-colors: active)` rules so focus stays visible in Windows High Contrast Mode.
- Game state is announced through `#live-status` (`role="status"` / `aria-live="polite"`) on start, pause, resume, and game over without spamming score frames.
- Dynamic text is written with `textContent`; there is no use of `innerHTML`.
- `localStorage` is wrapped in `try/catch` so storage failures do not stop the game.

## Test status actually run

Verification was run on 3 December 2026 after the final code and style edits using:

- Node.js `v24.21.0` (`node --check` on all 5 JS modules + CDP headless verification scripts)
- Python `3.14.8` + Pillow `13.0.0` (WebP preview encoding)
- Impeccable mechanical detector (`impeccable detect --json --changed`)
- Google Chrome in headless mode with isolated temporary profiles
- Emulated `prefers-reduced-motion: reduce` and `forced-colors: active`
- Desktop viewports `1440×900`, `1280×800`, and `1280×720`, tablet `768×1024`, and mobile `390×844` and `320×568`

Observed results (32 automated browser checks passed across both verification runs, plus `node --check` on all 5 modules):

- `node --check` passed on `app.js`, `game.js`, `player.js`, `asteroid.js`, and `collision.js`.
- `impeccable detect` reported zero findings on `proyek-11-astro-dodge` after the final CSS and background pass.
- Zero console/runtime exceptions and zero failed HTTP requests (`4xx`/`5xx`).
- Inline SVG flight-patch logo, data-URI SVG favicon, and ambient menu canvas rendering verified visually and via pixel check.
- Zero `999px` capsule radii on buttons or status badges; all UI/micro font sizes measured `>= 12px`.
- Zero horizontal overflow across `1440×900`, `1280×800`, `1280×720`, `768×1024`, `390×844`, and `320×568`, with complete first-viewport fit at `1280×800` (`footerBottom=784 <= 800`) and `1280×720` (`footerBottom=704 <= 720`).
- First `Tab` focuses `.skip-link`; `#game-canvas` has `tabIndex === -1` while overlays are open and `tabIndex === 0` during `playing`.
- **Mulai permainan** and `Enter` key both transition from `menu` to `playing`; `ArrowRight` shifts ship horizontal centroid; `ArrowLeft` while focused on **Jeda** leaves ship centroid unchanged.
- **Jeda** and `P` pause the game, freeze score, and focus **Lanjutkan**; pressing `Escape` or `P` while focus is on **Lanjutkan** resumes to `playing`.
- Simulated `visibilitychange` (`hidden`) auto-pauses the game; **Ulangi misi** resets score and level and restarts cleanly with a single `requestAnimationFrame` loop (`after/before` frame ratio `1.0`).
- Mobile touch buttons (`390×844`) measure `166×58px` with `12px` gap; pointer press toggles `.is-pressed` and moves the ship left.
- Deterministic collision check on `Game` verified transition to `gameover`, level progression (`Lv 2` at 20 s), `onGameOver` summary payload, and impact marker state; `localStorage` key `astroDodgeHighScore` persisted across page reload.
- `prefers-reduced-motion: reduce` keeps non-motion CSS transitions (`0.14s`) active instead of a global `0.01ms` kill.

## Unresolved limitations

- The game requires a static HTTP server because it uses ES Modules; opening directly via `file://` is not guaranteed to work.
- If the browser blocks `localStorage`, the high score is still shown during the session but does not persist after reload.
- Browser testing was performed automatically in headless Chrome; Firefox, Safari, physical touch hardware, and real screen readers have not been tested.
- The Canvas arena is not directly playable by screen-reader users; the live region announces key state transitions and game-over summaries.
- No audio, lives system, power-ups, or additional game modes.
