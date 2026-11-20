# Project 03 — Expense Tracker

Expense Tracker is a personal income and expense logging app that runs entirely in the browser. Its goal is to give a simple, easy-to-understand picture of cash flow: how much money comes in, where money goes, and what the net balance is right now.

This app was built as a vibecoding practice project with HTML, CSS, and JavaScript — no framework, no build process, and no backend. All transaction data is stored in `localStorage` in the browser used.

## Features

- **Finance dashboard** — total income, total expenses, net balance, and surplus/deficit status computed from transaction data.
- **Add transaction** — income or expense type, amount in Rupiah, category by type, date, and optional description.
- **Edit transaction** — update an existing transaction without creating a duplicate.
- **Delete transaction** — delete a single transaction or all transactions via a confirmation dialog.
- **Input validation** — empty, zero, negative, non-numeric, or too-large amounts are rejected with messages. Type, category, and date are also validated.
- **Transaction history** — responsive list with date, description, category, type, amount, and edit/delete actions.
- **Search and filters** — description search, type filter, category filter, date range, and newest/oldest sorting. All filters can be combined and cleared.
- **Category visualization** — SVG donut chart of expenses by category, with category name, amount, percentage, and a text summary.
- **Latest transactions** — the five most recent transactions are shown on the dashboard.
- **Local storage** — data is saved after every change and loaded again when the page is reopened.
- **Sample data** — eight sample transactions are created only when storage has never been initialized. Sample data can be deleted without removing user-created transactions.
- **Storage failure handling** — read/write failures and corrupted data are handled without stopping the app. Problematic raw data is backed up when storage allows.
- **Accessibility and responsiveness** — semantic structure, form labels, visible keyboard focus, native dialogs, `prefers-reduced-motion` support, and layouts from phone to desktop.

## Tech stack

- HTML5
- CSS3 (custom properties, grid, flexbox, media queries, reduced motion)
- Vanilla JavaScript (ES2020+, no libraries)
- Browser `localStorage`
- `id-ID` / `IDR` currency formatting
- SVG for the category chart

## Directory structure

```text
proyek-03-expense-tracker/
├── index.html   # Page structure, dashboard, filters, and dialogs
├── style.css    # Theme, responsive layout, components, reduced motion
├── script.js    # Data, validation, calculations, filters, chart, storage
└── README.md
```

## Prerequisites

A modern browser supporting JavaScript and `localStorage`. No installation, dependencies, or build process.

## Running

No installation, dependencies, or build process required.

1. Open `proyek-03-expense-tracker/index.html` directly in a modern browser (double-click), or
2. From VS Code, right-click `index.html` and choose **Open with Live Server** / **Show Preview** if available.

JavaScript must be enabled for the app to record and save transactions. Once the files are available locally, the app requires no network connection and no backend server.

## Data and storage

- Transactions are stored as a JSON array under the key **`expenseTracker.transactions.v1`**.
- If the key has never existed, the app creates eight sample transactions and saves them.
- If the key already exists but holds an empty array, the app still shows an empty list and does not recreate sample data.
- Every add, edit, delete, or clear-all action is saved to `localStorage` immediately.
- If data cannot be read or its format is invalid, the app does not overwrite the old data right away. Raw data is backed up to **`expenseTracker.transactions.backup.v1`** when storage allows, then the app starts with an empty list. Subsequent user changes write new data.
- If `localStorage` cannot be read at all, the app keeps running in memory but deliberately does not write new data in that session, so old data is not overwritten. Reload the page to try reading again.
- If `localStorage` is unavailable or full, the app can still be used in the current tab, but changes may be lost when the page is reloaded.
- The **Remove Sample Data** button only removes transactions still marked as samples. Sample transactions you have edited are treated as user transactions.

## Testing

This repository includes no automated test suite. Suggested manual checks:

1. Add income and expenses with category, date, and description.
2. Try empty, zero, negative, non-numeric, and over-limit amounts.
3. Edit then delete a single transaction via the confirmation dialog.
4. Combine search, type filter, category filter, and date range.
5. Check the donut chart, latest transactions, and balance summary.
6. Reload the page and confirm data persists.
7. Test the layout at desktop and phone widths.

This documentation update did not run browser tests.

## Limitations

- Data is stored only in the current browser and device. Data is not automatically synced across browsers, devices, or incognito mode.
- No authentication, backend, cloud sync, bank integration, or real financial service.
- Deleting site data in the browser can remove all transactions.
- The app uses `localStorage`, so storage capacity follows browser limits.
- The native date picker may follow the browser locale; dates displayed by the app use the Indonesian format.
