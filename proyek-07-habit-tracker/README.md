# Project 07 — Ritme Habit Tracker

Ritme is a habit tracker that runs entirely in the browser. All data is stored locally; no account, backend, API key, or sample data is sent to a server.

## Features

- **Dashboard** with active habit summary, today's progress, best streak, seven-day consistency, and a today's focus list.
- **Daily or weekly habits** with category, accent color, and optional description.
- **Add, edit, archive, reactivate, and delete** habits. Deletion requires confirmation and removes related history.
- **Check-in** from the dashboard or calendar. Check-in on a future date, a date before the habit was created, or a day not scheduled is not available.
- **Monthly calendar** with month navigation, per-day activity summary, archived history, and keyboard navigation.
- **Search and filters** by name, category, and active/archived/all status.
- **Statistics**: total check-ins, seven- and thirty-day completion, current streak, longest streak, and per-habit consistency.
- **Local storage** with handling for corrupted data, partial data, blocked storage access, and full quota.
- **Responsive and accessible Indonesian interface**: keyboard navigation, dialogs with focus return, ARIA labels, and `prefers-reduced-motion` support.

The app starts with no sample data. The first habit is created through the **New habit** button.

## Prerequisites

- A modern browser supporting ES Modules, `<dialog>`, and `localStorage`.
- A local HTTP server; no package installation, build step, API key, or extra configuration.

## Running

Run the project folder through a local server because the app uses ES Modules. From this folder:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`. Alternatively, use **Live Server** in your editor. Opening `index.html` directly via `file://` may be blocked by the browser for JavaScript modules.

No build process, package installation, API key, or extra configuration is required.

## Statistics and streak rules

- Statistics and streaks only count **active habits**. Archived habits no longer add to the target or percentage.
- Total check-ins still include the history of archived habits. Archived history also remains visible in the calendar.
- Streaks only count days that are actually scheduled:
  - daily habits are scheduled every day;
  - weekly habits only on the selected days.
- Days without a schedule are skipped and do not break the streak.
- Today that is not yet complete does not break the running streak; the running streak only stops when a scheduled day in the past is missed.
- Future dates are ignored.
- **Current streak** and **longest streak** are calculated separately.
- Thirty-day consistency per habit only counts scheduled days since the habit was created.

## Archive and deletion

Archiving a habit stops scheduling and new check-ins but keeps all history. Archived habits can be reactivated. Deleting a habit is permanent and also removes that habit's check-ins.

## Data and storage

Data is stored in `localStorage` under the key `habitTracker.data.v1` with this format:

```json
{
  "version": 1,
  "habits": [
    {
      "id": "habit-...",
      "name": "Read a book",
      "description": "Ten pages every day",
      "category": "learning",
      "color": "teal",
      "frequency": { "type": "daily", "days": [] },
      "createdOn": "2026-10-21",
      "updatedAt": "2026-10-21T08:00:00.000Z",
      "archivedAt": null
    }
  ],
  "checkins": {
    "habit-...": ["2026-10-21"]
  }
}
```

- `frequency.type` is `daily` or `weekly`.
- `frequency.days` holds day numbers in JavaScript order: `0` Sunday through `6` Saturday. This array is empty for daily habits.
- `createdOn`, `archivedAt`, and check-in dates use the local `YYYY-MM-DD` date.
- All data stays in the browser and is never sent anywhere.

### Data recovery

- **Corrupted data**: the app does not silently overwrite old data. Changes are locked until the user downloads the raw data and confirms a reset.
- **Partial data**: valid records are still shown with a warning; invalid records are skipped. Subsequent changes save the visible valid data.
- **Storage unavailable or quota full**: changes stay in memory while the tab is open, and the app notifies that data is not yet saved.

## Directory structure

```text
proyek-07-habit-tracker/
├── index.html
├── style.css
├── README.md
└── js/
    ├── app.js        # app orchestration, dialogs, persistence
    ├── calendar.js   # day detail and monthly grid
    ├── checkins.js   # check-in normalization and operations
    ├── dates.js      # local dates, formatting, and calendar utilities
    ├── habits.js     # model, validation, scheduling, archive
    ├── stats.js      # streak, progress, and summaries
    ├── storage.js    # versioned load/save
    └── ui.js         # rendering and dialogs
```

## Tech stack

HTML5, CSS3, and vanilla JavaScript (ES Modules) with `localStorage`. No framework, backend, API key, or new dependencies.

## Testing

This repository includes no automated test suite. Suggested manual checks:

1. Create daily and weekly habits, then check the schedule and categories.
2. Check in from the dashboard and calendar; confirm dates that are not scheduled cannot be checked.
3. Check streak, seven- and thirty-day consistency, and progress summaries.
4. Archive a habit, reactivate it, then delete with confirmation.
5. Search and filter by name, category, and status.
6. Reload the page and confirm data persists.
7. Test keyboard navigation, dialogs, and `prefers-reduced-motion`.

This documentation update did not run browser tests.

## Limitations

- Data is stored only in the current browser and device; no sync, account, or cloud backup.
- Deleting site data or using private mode can remove data.
- No reminders, notifications, import, or export of data.
- The app starts with no sample data; the first habit must be created manually.
- Deleting a habit is permanent and also removes its check-in history.
- The display requires a modern browser and a local HTTP server because it uses ES Modules.
