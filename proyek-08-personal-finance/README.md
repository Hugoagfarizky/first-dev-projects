# Project 08 — Neraca Personal Finance Dashboard

Neraca is a personal finance dashboard that runs entirely in the browser. The app records income and expenses, shows monthly summaries, compares the current month with the previous one, visualizes cash flow, and helps plan spending budgets per category.

All data is stored in `localStorage` in the browser used. No account, backend, bank connection, paid API, or API key. The app starts with no sample data so users can log their first transaction right away.

## Features

- **Selected-month dashboard** with total income, total expenses, net cash flow, transaction count, and comparison against the previous month.
- **Cumulative balance** across all transaction history, shown separately from the selected month's cash flow.
- **Month and year navigation** via a month input, previous/next month buttons, and a **This month** button. The dashboard and budgets page share the same period; transaction filters stay independent.
- **Two CSS/SVG charts** with no library: six-month cash flow and expenses by category for the selected month. Each bar has a label, amount, and alternative text.
- **Latest transactions** for the selected month plus that month's budget snapshot on the dashboard.
- **Transaction CRUD** with unique IDs, income/expense type, whole-rupiah amounts, fixed categories by type, optional description, local date, and created/updated timestamps.
- **Rupiah validation** that rejects empty, zero, negative, fractional, invalid, or over-limit amounts. Calculation never uses fractions.
- **Transaction search and filters** by description, type, category, month, date range, and four sort options.
- **Filtered totals** for income, expenses, net cash flow, and transaction count. Empty states distinguish no data from no filter matches.
- **CSV export** of the active filtered results, with spreadsheet formula protection and rejection of empty exports.
- **Monthly budgets per expense category** with limit, usage, remaining, percentage, safe/near-limit/over-limit status, and side-by-side updates.
- **Versioned storage** with data validation, handling of corrupted data, partial data, unknown schema, unavailable storage, and full quota.
- **Responsive and accessible interface**: semantic HTML, native `<dialog>`, focus return, keyboard navigation, ARIA labels, visible focus, live status text, and `prefers-reduced-motion` support.
- **Honest feedback** through save status indicators, banners, toasts, and inline messages. Failed writes are never reported as successful.

## Tech stack

- Semantic HTML5
- CSS3 with custom properties, Grid, Flexbox, light animations, and CSS-based charts
- Vanilla JavaScript with ES Modules
- `localStorage` for persistence
- Inline SVG for icons and favicon

No framework, build tool, external backend, external database, runtime dependencies, paid service, or API key.

## Directory structure

```text
proyek-08-personal-finance/
├── index.html          # Dashboard, table, form, dialog, and icon sprite markup
├── style.css           # Visual system, charts, dialogs, and responsive rules
├── README.md           # Project documentation
└── js/
    ├── app.js          # State orchestration, routing, events, CRUD, and persistence
    ├── analytics.js    # Monthly summary, comparison, trend, and category
    ├── budgets.js      # Budget validation, normalization, and usage
    ├── categories.js   # Fixed category list and transaction type labels
    ├── csv.js          # CSV escaping, formula protection, and file naming
    ├── dates.js        # Local dates, months, and Indonesian formatting
    ├── money.js        # Rupiah parsing, currency formatting, and summation
    ├── storage.js      # Versioned load/save and recovery
    ├── transactions.js # Transaction model, validation, filtering, and sorting
    └── ui.js           # DOM rendering, charts, forms, toasts, and banners
```

Business logic is separated from the DOM. Transaction, budget, analytics, storage, and CSV modules can be tested without a browser; `ui.js` and `app.js` handle interaction and display.

## Prerequisites

- A modern browser supporting ES Modules, `<dialog>`, `Intl`, and the CSS features used.
- A local HTTP server or the Live Server extension.
- No package installation, build step, API key, or extra configuration.

## Running

The app uses ES Modules so it must be run through a local HTTP server.

From this project folder:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/`.

From the repository root:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/proyek-08-personal-finance/`.

Alternatively, use **Live Server** in VS Code on `index.html`. Opening the file via `file://` may be blocked by the browser because of JavaScript modules.

No build process, package installation, API key, or extra configuration is required.

## Usage

1. Open **Dashboard**, then pick the report month and year. Use **This month** to return to the current period.
2. Click **Add transaction**, pick a type, enter the amount, category, date, and an optional description.
3. Use the **Transactions** page to search, filter, sort, edit, or delete records. Deletion always requires confirmation.
4. Click **Export CSV** to download the currently filtered results. The button is logically disabled when there are no results.
5. Open the **Budgets** page, pick a month, then set a limit per expense category. Click a budget card to edit or delete it.
6. Press `Escape` to close a dialog. Focus returns to the triggering button after the dialog closes.

## Definitions and calculation methods

- **Selected-month income** is the sum of all income transactions in that calendar month.
- **Selected-month expenses** is the sum of all expense transactions in the same month.
- **Selected-month cash flow** is income minus expenses. It can be negative.
- **Transaction count** counts income and expense transactions in the selected month.
- **Cumulative balance** is all income minus all expenses across all history, regardless of the active filter or selected month.
- **Previous-month comparison** uses full calendar month totals, not daily averages or projections. Percentages are only shown when the previous month has data and the comparison value is greater than zero. When comparison data is missing, the app shows a note instead of a fake percentage. For net cash flow, the comparison is shown as a nominal difference.
- **Six-month chart** shows the selected month and the five months before it. Months without transactions are still shown with a zero value.
- **Category chart** only counts expenses in the selected month. Each category's percentage is calculated against that month's total expenses; income is not included.
- **Filters** are combined with AND. Search only matches descriptions, month and date range can be used together, and sorting applies to filtered results. Filtered totals and CSV are calculated from the filtered and sorted set.
- All amounts are displayed as rupiah without decimals using `Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 })`.

## Budget behavior

- A budget is created for a **month + one expense category** combination. The same combination cannot be created twice; the user is directed to edit the existing budget.
- The budget limit must be a positive whole-rupiah number with the same maximum as transactions. Zero or negative values are rejected.
- **Usage** is the sum of expense transactions in the same category and month. Income transactions do not reduce usage.
- **Remaining** is the limit minus usage and can be negative when the limit is exceeded.
- **Status** is determined from the usage ratio:
  - **Within limit** when usage is below 80% of the limit.
  - **Near limit** when usage reaches 80% to 100% of the limit.
  - **Over limit** when usage exceeds the limit.
- A budget is a **planning limit**, not automatically separated or moved funds. Creating a budget does not reduce the cumulative balance, lock money, or change transactions. Usage only appears after expenses are actually recorded.
- Deleting a budget does not delete related transactions. Budgets do not automatically roll over to the next month.

## `localStorage` data format

Main data is stored under the key:

```text
neraca.finance.v1
```

Its shape:

```json
{
  "version": 1,
  "transactions": [
    {
      "id": "txn-...",
      "type": "expense",
      "amount": 45000,
      "categoryId": "food",
      "date": "2026-10-21",
      "description": "Team lunch",
      "createdAt": "2026-10-21T04:00:00.000Z",
      "updatedAt": "2026-10-21T04:00:00.000Z"
    }
  ],
  "budgets": [
    {
      "id": "bdg-...",
      "categoryId": "food",
      "month": "2026-10",
      "limit": 1500000,
      "createdAt": "2026-10-01T02:00:00.000Z",
      "updatedAt": "2026-10-01T02:00:00.000Z"
    }
  ]
}
```

- Current `version` is `1`.
- `type` is `income` or `expense`.
- `amount` and `limit` are positive whole numbers in rupiah, maximum `Rp999,999,999,999`.
- `date` is a local `YYYY-MM-DD` date; `month` is `YYYY-MM`.
- `createdAt` and `updatedAt` are ISO 8601 timestamps.
- Transaction and budget IDs must be unique. Description is optional with a 160-character maximum.
- Categories are fixed. Income categories: Salary, Freelance, Investment, Other. Expense categories: Food, Transport, Bills, Shopping, Education, Health, Entertainment, Other.

When data is corrupted or its structure is unrecognized, the raw copy is stored under:

```text
neraca.finance.backup.v1
```

The backup value contains `savedAt` and the original `raw` string. Raw data can also be downloaded from the recovery banner before reset.

### Storage behavior

- **No data yet**: the app starts empty and shows a ready-to-save status.
- **Valid data**: transactions and budgets are loaded; records that fail validation are skipped if any.
- **Partial data**: valid records still display with a warning and a count of skipped records. Raw data can be downloaded. The next save writes the remaining valid data.
- **Corrupted, unknown-schema, or invalid main structure**: the app does not silently overwrite old data. Writes are locked until the user downloads the raw data (if needed) and confirms reset.
- **Reset** removes the main data and starts the app empty. Reset does not restore sample data because the app does not use sample data.
- **Storage blocked or unavailable**: the app can still be used in memory while the tab is open, but it notifies that changes are not persistent.
- **Quota full**: in-memory changes remain visible, the storage failure is reported, and the app does not claim the save succeeded.
- After a successful save, the raw recovery copy that is no longer needed is cleaned up.

## CSV behavior

- CSV always contains the **active filtered results**, in the currently displayed order, not necessarily all data.
- Exported headers: `Date (YYYY-MM-DD)`, `Type`, `Category`, `Description`, `Amount (Rp)`.
- The file uses UTF-8 with BOM so Indonesian characters read correctly in Excel, with CRLF line endings.
- Fields containing commas, quotes, or line breaks are quoted and double quotes are escaped correctly.
- Text starting with `=`, `+`, `-`, or `@` (including after a space) is prefixed with an apostrophe to prevent formula injection when opened in a spreadsheet.
- The file name includes the filter scope (month, date range, or `all`) and the export date, for example `neraca-transaksi-2026-10-2026-10-21.csv`.
- When there are no transactions in the filtered results, the app shows a message and **does not create an empty file**.
- CSV is export only. The app does not support CSV import.

## Limitations

- Data is stored only in the current browser and user profile. Data is not synced across tabs, devices, browsers, or incognito mode.
- Deleting site data, clearing browser storage, or using private mode can remove data. There is no automatic cloud backup.
- `localStorage` capacity is usually around 5 MB per origin and varies by browser. Full quota is handled with a failure message, never silent storage.
- Data is not encrypted. Anyone with access to the browser profile or DevTools can read it.
- Two tabs open at the same time do not sync changes. The tab that saves last can overwrite the state of the other tab.
- The raw backup JSON is a recovery aid when data is problematic, not a full import or backup feature.
- The app does not connect to bank accounts, import statements, support multiple currencies, recurring transactions, or budget carry-over.
- Supported date range is 1900-01-01 through 2200-12-31. Amounts are capped at `Rp999,999,999,999`.
- There is no custom category management; the category list is fixed.
- The display requires a modern browser supporting ES Modules, `<dialog>`, `Intl`, and modern CSS features.

## Testing

This repository includes no test runner, unit test scripts, browser test harness, logs, or reported results. Claims of unit tests and browser tests from earlier versions cannot be verified from the repository, so no result numbers are stated. The following checklist can be used for manual verification.

### Manual test checklist

| No | Scenario | Expected result |
| --- | --- | --- |
| 1 | Open the app for the first time | Empty dashboard shows, balance Rp0, no sample data |
| 2 | Add a valid income | Transaction appears, month summary updates, save status updates |
| 3 | Add a valid expense | Expense and cash flow are calculated correctly |
| 4 | Save an empty amount | Inline validation message shows and dialog stays open |
| 5 | Save amount `0` or negative | Input is rejected with a clear message |
| 6 | Save a fractional amount like `10,5` | Input is rejected, no silent rounding |
| 7 | Save an amount over the limit | Input is rejected with a maximum limit message |
| 8 | Save without category or date | The related field is marked and focus moves to the first error |
| 9 | Edit a transaction | ID and `createdAt` stay the same, `updatedAt` changes, new value is saved |
| 10 | Delete a transaction then cancel | Transaction remains and focus returns to the trigger |
| 11 | Delete a transaction then confirm | Transaction disappears from the list and summary |
| 12 | Search by description | Only matching transactions are shown |
| 13 | Combine type, category, month, and date range | Results follow all conditions at once |
| 14 | Sort by largest/smallest amount | Order changes and stays consistent |
| 15 | Filter with no results | Filter empty state shows, total 0, export button does not export |
| 16 | Clear filters | All transactions are shown again |
| 17 | Change dashboard month | Category chart, latest transactions, and budget snapshot update together |
| 18 | Change budget month | Budgets page uses the new period; transaction filters do not change |
| 19 | Month with no transactions | Empty state and empty chart show without fake percentages |
| 20 | Previous month with no data | Comparison shows a note instead of a percentage |
| 21 | Expenses decreased | Change is marked as an improvement where appropriate |
| 22 | Open chart with a screen reader | Labels, amounts, and alternative text are available |
| 23 | Create a valid budget | Budget card, total, and dashboard snapshot appear |
| 24 | Create a duplicate budget | Rejected with guidance to edit the existing budget |
| 25 | Reach 80% usage | Status changes to near limit |
| 26 | Exceed the budget limit | Negative remaining and over-limit status show |
| 27 | Delete a budget | Only the budget is removed; transactions stay intact |
| 28 | Export CSV with filters | File contains only filtered results with correct headers |
| 29 | Open CSV in a spreadsheet | Indonesian characters are correct; descriptions with commas/quotes stay intact |
| 30 | Export with a description starting with `=` | Cell is treated as text, not a formula |
| 31 | Export with empty filter results | No file is created and a message is shown |
| 32 | Reload after changes | Transactions and budgets remain the same |
| 33 | Corrupt JSON in DevTools then reload | Old data is not overwritten; recovery banner, raw download, and reset are available |
| 34 | Create partially invalid data | Valid data still shows; count of skipped records is announced |
| 35 | Simulate full quota | In-memory changes remain and failure is reported clearly |
| 36 | Block `localStorage` | App still displays and explains that data is not persistent |
| 37 | Keyboard navigation in dialogs | Focus enters the dialog, Tab stays inside, Escape closes, focus returns |
| 38 | Enable `prefers-reduced-motion` | Non-essential animations and transitions are reduced |
| 39 | Test widths 1440, 1024, 820, 390, and 320 px | No horizontal overflow; table scrolls inside its panel |
| 40 | Check browser console | No JavaScript errors during the main flow |

## Testing and verification

This documentation update does not run browser tests. The checklist above can be used to verify app behavior directly in the browser.

## Attribution

None — this project uses no external data sources or third-party services requiring attribution.
