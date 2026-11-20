# Project 11 — Astro Dodge

Astro Dodge is a space-themed arcade survival game built with HTML5 Canvas, CSS, and vanilla JavaScript. The ship sits at the bottom of the arena, asteroids fall from the top, and the player must survive as long as possible to increase the score.

This game was built as an exercise in building a 2D game without frameworks, a game engine, npm dependencies, or a build process. All visuals — ship, asteroids, stars, planets, and particles — are drawn with the Canvas 2D API.

## Learning goals

- Draw and animate 2D objects directly on Canvas.
- Run a single game loop with `requestAnimationFrame` and delta time.
- Separate simulation updates from rendering.
- Handle keyboard and pointer input for touch devices.
- Detect collisions between the ship's hitbox and asteroids.
- Manage game state, score, difficulty, and local high score.
- Keep the canvas sharp and responsive without resizing it every frame.

## Gameplay features

- The ship moves horizontally at the bottom of the arena and cannot leave the bounds.
- Asteroids spawn from the top with varying position, size, and speed.
- Spawn interval shortens and speed increases gradually during the first ~75 seconds.
- Asteroids that pass the bottom of the arena are removed from the object list.
- The number of active asteroids is capped so objects cannot pile up without limit.
- Score increases by 10 points per second of survival.
- A collision ends the game and shows the final score.
- The high score is stored in `localStorage` and is only updated on game over if the new score is higher.
- Pause stops the simulation and the score; restart reuses the same loop instead of creating a new one.
- An inactive tab automatically pauses the game.
- Stars, planets, engine exhaust, and particles are all drawn with Canvas primitives without external assets.
- `prefers-reduced-motion` reduces decorative animation and particles.
- The UI uses Indonesian and provides text status, not just color.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move left | `ArrowLeft` or `A` | **Left** button |
| Move right | `ArrowRight` or `D` | **Right** button |
| Pause / resume | `P`, `Escape`, or `Space` when focus is on the arena | **Pause** / **Resume** button |
| Start / play again | **Start game** / **Play again** button | Same button |

The keyboard does not move the ship when focus is on a button or interactive element. After the game starts, focus moves to the canvas; after pausing, focus moves to the **Resume** button.

## Tech stack

- HTML5
- CSS3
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

- `index.html`: UI structure, canvas, menu/pause/game-over overlays, HUD, and touch buttons.
- `style.css`: space theme, responsive layout, button states, focus ring, and reduced motion.
- `js/app.js`: DOM references, keyboard/pointer input, UI state, high score in `localStorage`, resize, and visibility.
- `js/game.js`: game loop, fixed-step simulation, spawning, score, difficulty, background, and rendering.
- `js/player.js`: position, movement bounds, hitbox, and ship drawing.
- `js/asteroid.js`: shape, rotation, speed, hitbox, and asteroid cleanup.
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

While the state is not `playing`, the simulation and score are not updated. Rendering still runs to keep the background and overlays visible. When the tab becomes visible again, the game stays paused until the user presses **Resume**.

### Collision detection

Asteroid hitboxes are modeled as circles, while the ship uses a rectangle smaller than the ship image. `circleIntersectsRect()` finds the closest point between the circle center and the rectangle, then compares the distance with the radius.

Collision checks run on every 1/120-second fixed step. Asteroids that leave the bottom of the arena are removed from the array. If a collision is detected, the state changes to `gameover`, the simulation stops, and the final score is sent to the UI.

### Score, difficulty, and high score

- Survival time is counted only while in the `playing` state.
- Score is `floor(survivalTime × 10)`, so it increases by 10 points per second.
- Difficulty increases over 75 seconds: spawn interval approaches 0.35 seconds and asteroid speed increases. Speed and interval still have random variation.
- A maximum of 26 active asteroids; off-screen asteroids are cleaned up each step.
- The high score is stored under the key `astroDodgeHighScore`.
- The high score is only replaced on game over if the final score is higher than the previous high score.
- No other game data is persisted.

### Rendering and responsiveness

- The canvas follows the stage element size through `ResizeObserver` and the `resize` event.
- The canvas backing store follows the device pixel ratio, capped at 2 to stay sharp without overloading high-DPR devices.
- The canvas size is not changed every frame.
- On resize, player and asteroid positions are scaled to the new arena size; the player's horizontal position is also clamped to the bounds.
- The background uses gradients, stars, planets, and a horizon line, all drawn with Canvas.
- Player position, asteroid size, and hitbox are stored in CSS coordinates, matching the context after the DPR transform.

### Accessibility and safety

- Buttons have accessible labels; touch buttons use `aria-label`.
- The canvas has a label and is connected to control instructions through `aria-describedby`.
- Game state is announced through a `role="status"` live region with `aria-live="polite"` on start, pause, resume, and game over. The score is not announced every frame.
- Status uses text, not just color.
- Keyboard input does not move the ship when focus is on an interactive element.
- `prefers-reduced-motion` reduces CSS animation, star twinkle, and particles.
- Dynamic text is written with `textContent`; there is no use of `innerHTML`.
- `localStorage` is wrapped in `try/catch` so storage failures do not stop the game.

## Manual test checklist

- [ ] Open the game through a static server and confirm the main menu appears.
- [ ] Press **Start game** and check the score increases while playing.
- [ ] Move the ship with left/right arrows and `A`/`D`.
- [ ] Hold a movement key until the arena edge; the ship must not leave the arena.
- [ ] Press **Pause**, wait a few seconds, then confirm the score does not change.
- [ ] Press **Resume** and confirm the game runs again.
- [ ] Let an asteroid hit the ship and check the game-over overlay.
- [ ] Press **Play again** and confirm the score resets without duplicate movement.
- [ ] Reload the page and confirm the high score persists.
- [ ] On a phone, use the **Left** and **Right** buttons and check the layout does not overflow.
- [ ] Focus a button with the keyboard, then send arrow keys; the ship must not move.
- [ ] Enable reduced motion and confirm decorative effects are reduced.
- [ ] Move the tab to the background while playing and confirm the game pauses.
- [ ] Resize the window while paused or playing; state must not break.

## Test status actually run

Tests were run on 22 October 2026 with:

- Node.js `v24.21.0` for syntax checks.
- Python `3.14.8` as a local static server.
- Google Chrome `155.0.8059.85` in headless mode with an isolated temporary user profile.
- Emulated `prefers-reduced-motion: reduce`.
- Desktop viewport 1440×1100 and mobile viewport 390×844, plus resize to 430×900.

Observed results:

- `node --check` succeeded for all five JavaScript modules.
- No missing DOM ID references between `app.js` and `index.html`.
- No exceptions, console errors, or failed resource requests after the inline favicon was added.
- Desktop canvas uses a backing store matching DPR; mobile uses an effective DPR of 2 and a width/height ratio close to 1.
- No horizontal overflow on either tested viewport.
- The **Start game** button changed state to `playing`; focus moved to the canvas.
- The **Pause** button changed state to `paused`; the score stayed at `4` after waiting 700 ms.
- `ArrowRight` changed game-area pixels, showing the ship moved.
- When focus was moved to the Pause button and arrow keys were sent to that element, the canvas signature did not change. This verifies movement input is ignored when focus is on an interactive element.
- A deterministically forced collision produced `gameover` state, final score `56`, high score `56`, the message "New record: 56.", and focus on the **Play again** button.
- `localStorage` contained only the key `astroDodgeHighScore` with value `"56"`.
- **Play again** started a new game with the score back to low; the `requestAnimationFrame` counter before and after restart produced a ratio of about `0.93`, so there is no duplicate loop.
- After reloading the page, the high score `56` still displayed.
- The **Right** touch button changed the canvas signature on the mobile viewport.
- Resize while paused kept the `paused` state and the canvas size adapted to DPR.
- Simulating a `visibilitychange` event while the tab was considered inactive changed state to `paused`.
- 41 browser checks were run in total and all passed on the temporary harness. The harness and browser profile were then cleaned up.

The game loop ran at about 27–29 `requestAnimationFrame` callbacks per second in the headless environment. A dedicated benchmark comparing 60 Hz and 120 Hz was not run; collision consistency is supported by the 1/120-second fixed-step simulation and object cleanup, not by an unmeasured benchmark claim.

## Unresolved limitations

- The game requires a static HTTP server because it uses ES Modules; opening directly via `file://` is not guaranteed to work.
- If the browser blocks `localStorage`, the high score is still shown during the session but does not persist after reload.
- Browser testing was done automatically in Chrome headless; Firefox, Safari, physical devices, and real screen readers have not been tested.
- The canvas display is not fully playable by screen-reader users; the live region only announces important state changes.
- No long-term load testing, memory profiling, or 60/120 Hz refresh-rate comparison benchmark has been done.
- Difficulty balance and control feel have not been tested through large-scale human playtesting.
- No audio, lives system, power-ups, or additional game modes.
