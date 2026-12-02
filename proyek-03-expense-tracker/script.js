(() => {
  "use strict";

  const STORAGE_KEY = "expenseTracker.transactions.v1";
  const BACKUP_KEY = "expenseTracker.transactions.backup.v1";
  const PREFS_KEY = "expenseTracker.prefs.v1";
  const THEME_KEY = "color-scheme";
  const MAX_AMOUNT = 999_999_999_999;

  const SORT_MODES = ["newest", "oldest", "highest", "lowest"];
  const CHART_SCOPES = ["all", "month"];
  const TYPE_LABELS = { income: "Income", expense: "Expense" };
  const VIEW_TITLES = {
    all: "All Activity",
    income: "Income",
    expense: "Expenses",
    month: "This Month",
  };

  const DEFAULT_FILTERS = {
    query: "",
    type: "all",
    category: "all",
    from: "",
    to: "",
    sort: "newest",
  };

  /* Keep original category IDs for full backward compatibility with existing localStorage data */
  const CATEGORIES = {
    income: [
      { id: "gaji", label: "Salary", color: "#15803d" },
      { id: "freelance", label: "Freelance", color: "#0d9488" },
      { id: "bisnis", label: "Business", color: "#2563eb" },
      { id: "hadiah", label: "Gift", color: "#d97706" },
      { id: "lainnya-masuk", label: "Other", color: "#64748b" },
    ],
    expense: [
      { id: "makanan", label: "Food & Dining", color: "#e11d48" },
      { id: "transportasi", label: "Transport", color: "#ea580c" },
      { id: "belanja", label: "Shopping", color: "#d97706" },
      { id: "tagihan", label: "Bills & Utilities", color: "#0284c7" },
      { id: "pendidikan", label: "Education", color: "#7c3aed" },
      { id: "hiburan", label: "Entertainment", color: "#db2777" },
      { id: "kesehatan", label: "Health", color: "#059669" },
      { id: "lainnya-keluar", label: "Other", color: "#64748b" },
    ],
  };

  const CATEGORY_MAP = new Map();
  for (const type of Object.keys(CATEGORIES)) {
    for (const category of CATEGORIES[type]) {
      CATEGORY_MAP.set(`${type}:${category.id}`, category);
    }
  }

  const currencyFormatter = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  });
  const numberFormatter = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  });
  const percentFormatter = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 1,
  });
  const compactCurrencyFormatter = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    notation: "compact",
    maximumFractionDigits: 1,
  });

  const state = {
    transactions: [],
    view: "all",
    chartScope: "all",
    quickType: "expense",
    filters: { ...DEFAULT_FILTERS },
    editingId: null,
    pendingAction: null,
    lastDeleted: null,
    storageReadFailed: false,
  };

  const el = {
    colorSchemeMeta: document.querySelector('meta[name="color-scheme"]'),
    themeToggles: Array.from(document.querySelectorAll(".theme-toggle")),
    sideNav: document.querySelector(".side-nav"),
    navItems: Array.from(document.querySelectorAll(".nav-item")),
    countAll: document.querySelector("#count-all"),
    countIncome: document.querySelector("#count-income"),
    countExpense: document.querySelector("#count-expense"),
    countMonth: document.querySelector("#count-month"),

    viewTitle: document.querySelector("#view-title"),
    todayLabel: document.querySelector("#today-label"),
    topbarStatus: document.querySelector("#topbar-status"),
    search: document.querySelector("#search-input"),
    searchKbd: document.querySelector("#search-kbd"),
    clearSearch: document.querySelector("#clear-search"),
    newTransactionButton: document.querySelector("#new-transaction-button"),

    balance: document.querySelector("#stat-balance"),
    balanceStatus: document.querySelector("#balance-status"),
    savingsRate: document.querySelector("#savings-rate"),
    cashflowInBar: document.querySelector("#cashflow-in-bar"),
    cashflowOutBar: document.querySelector("#cashflow-out-bar"),
    balanceIncome: document.querySelector("#balance-income"),
    balanceExpense: document.querySelector("#balance-expense"),
    statTiles: Array.from(document.querySelectorAll("[data-stat-view]")),
    statIncome: document.querySelector("#stat-income"),
    statIncomeMeta: document.querySelector("#stat-income-meta"),
    statExpense: document.querySelector("#stat-expense"),
    statExpenseMeta: document.querySelector("#stat-expense-meta"),
    monthTileLabel: document.querySelector("#month-tile-label"),
    statMonthNet: document.querySelector("#stat-month-net"),
    statMonthMeta: document.querySelector("#stat-month-meta"),

    quickAddForm: document.querySelector("#quick-add-form"),
    quickTypeButtons: Array.from(document.querySelectorAll("[data-quick-type]")),
    quickAmount: document.querySelector("#quick-amount"),
    quickCategory: document.querySelector("#quick-category"),
    quickDescription: document.querySelector("#quick-description"),
    quickError: document.querySelector("#quick-error"),

    storageBanner: document.querySelector("#storage-banner"),
    storageMessage: document.querySelector("#storage-message"),
    sampleBanner: document.querySelector("#sample-banner"),
    removeSamples: document.querySelector("#remove-samples"),

    chartScopeButtons: Array.from(document.querySelectorAll("[data-chart-scope]")),
    donutWrap: document.querySelector(".donut-wrap"),
    chart: document.querySelector("#expense-chart"),
    chartTitle: document.querySelector("#chart-title"),
    donutSegments: document.querySelector("#donut-segments"),
    chartTotal: document.querySelector("#chart-total"),
    chartLegend: document.querySelector("#chart-legend"),
    chartSummary: document.querySelector("#chart-summary"),

    recentList: document.querySelector("#recent-list"),
    recentEmpty: document.querySelector("#recent-empty"),

    historySummary: document.querySelector("#history-summary"),
    filteredNet: document.querySelector("#filtered-net"),
    exportCsvButton: document.querySelector("#export-csv-button"),
    clearAll: document.querySelector("#clear-all-button"),
    filterType: document.querySelector("#filter-type"),
    filterCategory: document.querySelector("#filter-category"),
    filterFrom: document.querySelector("#filter-from"),
    filterTo: document.querySelector("#filter-to"),
    filterSort: document.querySelector("#filter-sort"),
    clearFilters: document.querySelector("#clear-filters"),
    filterError: document.querySelector("#filter-error"),
    transactionTable: document.querySelector("#transaction-table"),
    transactionList: document.querySelector("#transaction-list"),
    historyEmpty: document.querySelector("#history-empty"),
    emptyTitle: document.querySelector("#empty-title"),
    emptyMessage: document.querySelector("#empty-message"),
    emptyAction: document.querySelector("#empty-action"),

    transactionDialog: document.querySelector("#transaction-dialog"),
    transactionForm: document.querySelector("#transaction-form"),
    transactionDialogTitle: document.querySelector("#transaction-dialog-title"),
    closeTransactionDialog: document.querySelector("#close-transaction-dialog"),
    typeFieldset: document.querySelector(".type-fieldset"),
    typeExpense: document.querySelector("#type-expense"),
    typeIncome: document.querySelector("#type-income"),
    typeError: document.querySelector("#transaction-type-error"),
    amount: document.querySelector("#amount"),
    amountPresets: Array.from(document.querySelectorAll("[data-amount-preset]")),
    amountError: document.querySelector("#amount-error"),
    category: document.querySelector("#category"),
    categoryError: document.querySelector("#category-error"),
    transactionDate: document.querySelector("#transaction-date"),
    datePresets: Array.from(document.querySelectorAll("[data-date-preset]")),
    dateError: document.querySelector("#date-error"),
    description: document.querySelector("#description"),
    descCount: document.querySelector("#desc-count"),
    descriptionError: document.querySelector("#description-error"),
    cancelTransaction: document.querySelector("#cancel-transaction"),
    saveTransaction: document.querySelector("#save-transaction"),

    confirmDialog: document.querySelector("#confirm-dialog"),
    confirmTitle: document.querySelector("#confirm-title"),
    confirmMessage: document.querySelector("#confirm-message"),
    confirmAction: document.querySelector("#confirm-action"),
    cancelConfirm: document.querySelector("#cancel-confirm"),

    liveAnnouncer: document.querySelector("#live-announcer"),
    toast: document.querySelector("#toast"),
    toastMessage: document.querySelector("#toast-message"),
    toastUndo: document.querySelector("#toast-undo"),
    toastDismiss: document.querySelector("#toast-dismiss"),
  };

  const prefersDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const supportsPopover = Object.hasOwn(HTMLElement.prototype, "popover");

  let toastTimer = null;
  let toastDuration = 3200;
  let toastPaused = false;
  let toastPriorFocus = null;
  let pendingShortcut = null;
  let supportsDisplayTransition;
  let amountTouched = false;
  let lastRenderedDay = "";
  let midnightTimer = null;
  let highlightTimer = null;
  const highlightedIds = new Set();

  /* ── Theme Toggle (two-state: system default vs opposite override) ── */
  function readStoredScheme() {
    try {
      const value = localStorage.getItem(THEME_KEY);
      return value === "light" || value === "dark" ? value : null;
    } catch {
      return null;
    }
  }

  function writeStoredScheme(value) {
    try {
      if (value === "light" || value === "dark") {
        localStorage.setItem(THEME_KEY, value);
      } else {
        localStorage.removeItem(THEME_KEY);
      }
    } catch {
      // Apply in DOM even if storage is unavailable.
    }
  }

  function getSystemScheme() {
    return prefersDarkQuery.matches ? "dark" : "light";
  }

  function getRenderedScheme() {
    const currentMeta = el.colorSchemeMeta?.content;
    if (currentMeta === "light" || currentMeta === "dark") {
      return currentMeta;
    }
    return getSystemScheme();
  }

  function applyScheme(value) {
    if (!el.colorSchemeMeta) return;
    el.colorSchemeMeta.content = value === "light" || value === "dark" ? value : "light dark";
  }

  function bindThemeToggle() {
    if (el.themeToggles.length === 0 || !el.colorSchemeMeta) return;

    const handleToggle = () => {
      const targetScheme = getRenderedScheme() === "dark" ? "light" : "dark";
      const systemScheme = getSystemScheme();

      if (targetScheme !== systemScheme) {
        writeStoredScheme(targetScheme);
        applyScheme(targetScheme);
      } else {
        writeStoredScheme(null);
        applyScheme(null);
      }
    };

    for (const toggleButton of el.themeToggles) {
      toggleButton.addEventListener("click", handleToggle);
    }

    window.addEventListener("storage", (event) => {
      if (event.key === THEME_KEY) {
        applyScheme(readStoredScheme());
      }
    });
  }

  /* ── Date, ID & Formatting Utilities ── */
  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function toISODate(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function addDaysISO(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return toISODate(date);
  }

  function getCurrentMonthRange() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return {
      from: toISODate(start),
      to: toISODate(end),
      prefix: `${now.getFullYear()}-${pad(now.getMonth() + 1)}`,
      label: now.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
    };
  }

  function isValidDateString(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return (
      date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
    );
  }

  function parseISODate(value) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `trx-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function pluralize(count, singular, plural = `${singular}s`) {
    return `${count} ${count === 1 ? singular : plural}`;
  }

  function formatCurrency(value) {
    return currencyFormatter.format(Number.isFinite(Number(value)) ? Number(value) : 0);
  }

  function formatCompactCurrency(value) {
    const amount = Number.isFinite(Number(value)) ? Number(value) : 0;
    try {
      return compactCurrencyFormatter.format(amount);
    } catch {
      return formatCurrency(amount);
    }
  }

  function formatNumber(value) {
    return numberFormatter.format(Number(value) || 0);
  }

  function formatDate(value) {
    if (!isValidDateString(value)) return "";
    return parseISODate(value).toLocaleDateString("en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function formatSignedCurrency(amount, type) {
    return `${type === "income" ? "+" : "−"}${formatCurrency(amount)}`;
  }

  function formatSignedNet(net) {
    if (net > 0) return `+${formatCurrency(net)}`;
    if (net < 0) return `−${formatCurrency(Math.abs(net))}`;
    return formatCurrency(0);
  }

  function getCategoryInfo(type, categoryId) {
    return (
      CATEGORY_MAP.get(`${type}:${categoryId}`) || {
        id: categoryId,
        label: "Other",
        color: "#64748b",
      }
    );
  }

  function parseAmount(raw) {
    const text = String(raw ?? "").trim();
    if (!text) return { value: null, reason: "empty" };

    const normalized = text.replace(/^Rp\.?\s*/i, "").replace(/\s+/g, "");
    const plainDigits = /^\d+$/.test(normalized);
    const groupedDots = /^\d{1,3}(?:\.\d{3})+$/.test(normalized);
    const groupedCommas = /^\d{1,3}(?:,\d{3})+$/.test(normalized);
    if (!plainDigits && !groupedDots && !groupedCommas) {
      return { value: null, reason: "invalid" };
    }

    const digits = normalized.replace(/[.,]/g, "");
    if (!/^\d+$/.test(digits)) return { value: null, reason: "invalid" };

    const value = Number(digits);
    if (!Number.isSafeInteger(value) || value > MAX_AMOUNT) {
      return { value: null, reason: "large" };
    }
    if (value <= 0) return { value: null, reason: "zero" };

    return { value, reason: null };
  }

  function getAmountErrorMessage(reason) {
    if (reason === "empty") return "Enter a transaction amount.";
    if (reason === "zero") return "Amount must be greater than zero.";
    if (reason === "large") return "Amount exceeds the supported limit.";
    return "Enter a valid whole number amount.";
  }

  /* ── Data Normalization & Calculations ── */
  function normalizeTransaction(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

    const type = raw.type === "income" || raw.type === "expense" ? raw.type : null;
    if (!type) return null;

    let amount = raw.amount;
    if (typeof amount !== "number") {
      const parsed = parseAmount(amount);
      if (parsed.value === null) return null;
      amount = parsed.value;
    }
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) return null;

    const categoryIsValid = CATEGORIES[type].some((category) => category.id === raw.category);
    if (!categoryIsValid) return null;
    if (!isValidDateString(raw.date)) return null;

    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : makeId(),
      type,
      amount,
      category: raw.category,
      date: raw.date,
      description:
        typeof raw.description === "string" ? raw.description.trim().slice(0, 120) : "",
      createdAt:
        typeof raw.createdAt === "string" && !Number.isNaN(Date.parse(raw.createdAt))
          ? raw.createdAt
          : new Date().toISOString(),
      sample: Boolean(raw.sample),
    };
  }

  function normalizeTransactions(rawList) {
    const seen = new Set();
    const transactions = [];
    let invalid = 0;

    for (const raw of rawList) {
      const transaction = normalizeTransaction(raw);
      if (!transaction) {
        invalid += 1;
        continue;
      }
      if (seen.has(transaction.id)) {
        transaction.id = makeId();
      }
      seen.add(transaction.id);
      transactions.push(transaction);
    }

    return { transactions, invalid };
  }

  function getSummary(transactions) {
    let income = 0;
    let expense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const transaction of transactions) {
      if (transaction.type === "income") {
        income += transaction.amount;
        incomeCount += 1;
      } else {
        expense += transaction.amount;
        expenseCount += 1;
      }
    }

    return {
      income,
      expense,
      balance: income - expense,
      incomeCount,
      expenseCount,
      totalCount: transactions.length,
    };
  }

  function getMonthTransactions(transactions) {
    const { prefix } = getCurrentMonthRange();
    return transactions.filter((transaction) => transaction.date.startsWith(prefix));
  }

  function getExpenseBreakdown(transactions) {
    const totals = new Map();
    for (const transaction of transactions) {
      if (transaction.type !== "expense") continue;
      totals.set(
        transaction.category,
        (totals.get(transaction.category) || 0) + transaction.amount
      );
    }

    const total = [...totals.values()].reduce((sum, amount) => sum + amount, 0);
    const categories = [...totals.entries()]
      .map(([categoryId, amount]) => {
        const info = getCategoryInfo("expense", categoryId);
        return {
          id: categoryId,
          label: info.label,
          amount,
          percentage: total > 0 ? (amount / total) * 100 : 0,
          color: info.color,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    return { total, categories };
  }

  function sortTransactions(transactions, mode) {
    return [...transactions].sort((a, b) => {
      if (mode === "highest") {
        if (b.amount !== a.amount) return b.amount - a.amount;
      } else if (mode === "lowest") {
        if (a.amount !== b.amount) return a.amount - b.amount;
      }

      const dateOrder = a.date.localeCompare(b.date);
      if (dateOrder !== 0) {
        return mode === "oldest" ? dateOrder : -dateOrder;
      }
      const createdOrder = a.createdAt.localeCompare(b.createdAt);
      return mode === "oldest" ? createdOrder : -createdOrder;
    });
  }

  function getRecentTransactions(transactions, limit = 5) {
    return sortTransactions(transactions, "newest").slice(0, limit);
  }

  function hasActiveFilters() {
    const { query, type, category, from, to } = state.filters;
    return Boolean(query || type !== "all" || category !== "all" || from || to);
  }

  function getVisibleTransactions() {
    const { query, type, category, from, to, sort } = state.filters;
    if (from && to && from > to) {
      return {
        transactions: [],
        error: "Start date cannot be after end date.",
      };
    }

    const normalizedQuery = query.toLowerCase();
    const transactions = state.transactions.filter((transaction) => {
      if (type !== "all" && transaction.type !== type) return false;
      if (category !== "all" && transaction.category !== category) return false;
      if (from && transaction.date < from) return false;
      if (to && transaction.date > to) return false;
      if (normalizedQuery) {
        const descMatch = transaction.description.toLowerCase().includes(normalizedQuery);
        const catLabel = getCategoryInfo(transaction.type, transaction.category).label.toLowerCase();
        if (!descMatch && !catLabel.includes(normalizedQuery)) return false;
      }
      return true;
    });

    return {
      transactions: sortTransactions(transactions, sort),
      error: "",
    };
  }

  function createSampleTransactions() {
    const now = Date.now();
    return [
      {
        id: makeId(),
        type: "income",
        amount: 8500000,
        category: "gaji",
        date: addDaysISO(-12),
        description: "Monthly salary",
        createdAt: new Date(now - 8 * 60000).toISOString(),
        sample: true,
      },
      {
        id: makeId(),
        type: "income",
        amount: 1750000,
        category: "freelance",
        date: addDaysISO(-7),
        description: "Landing page design sprint",
        createdAt: new Date(now - 7 * 60000).toISOString(),
        sample: true,
      },
      {
        id: makeId(),
        type: "expense",
        amount: 285000,
        category: "makanan",
        date: addDaysISO(-5),
        description: "Weekly groceries",
        createdAt: new Date(now - 6 * 60000).toISOString(),
        sample: true,
      },
      {
        id: makeId(),
        type: "expense",
        amount: 96000,
        category: "transportasi",
        date: addDaysISO(-4),
        description: "Fuel & city parking",
        createdAt: new Date(now - 5 * 60000).toISOString(),
        sample: true,
      },
      {
        id: makeId(),
        type: "expense",
        amount: 420000,
        category: "tagihan",
        date: addDaysISO(-3),
        description: "Electricity & fiber internet",
        createdAt: new Date(now - 4 * 60000).toISOString(),
        sample: true,
      },
      {
        id: makeId(),
        type: "expense",
        amount: 310000,
        category: "belanja",
        date: addDaysISO(-2),
        description: "Desk lamp & home supplies",
        createdAt: new Date(now - 3 * 60000).toISOString(),
        sample: true,
      },
      {
        id: makeId(),
        type: "expense",
        amount: 145000,
        category: "hiburan",
        date: addDaysISO(-1),
        description: "Weekend cinema tickets",
        createdAt: new Date(now - 2 * 60000).toISOString(),
        sample: true,
      },
      {
        id: makeId(),
        type: "expense",
        amount: 180000,
        category: "kesehatan",
        date: todayISO(),
        description: "Vitamins & pharmacy",
        createdAt: new Date(now - 60000).toISOString(),
        sample: true,
      },
    ];
  }

  /* ── Storage & Preferences ── */
  function showStorageBanner(message) {
    el.storageMessage.textContent = message;
    el.storageBanner.hidden = false;
  }

  function hideStorageBanner() {
    el.storageBanner.hidden = true;
    el.storageMessage.textContent = "";
  }

  function backupRaw(raw) {
    try {
      if (localStorage.getItem(BACKUP_KEY) === null) {
        localStorage.setItem(BACKUP_KEY, raw);
      }
      return true;
    } catch {
      return false;
    }
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        if (SORT_MODES.includes(parsed.sort)) {
          state.filters.sort = parsed.sort;
          el.filterSort.value = parsed.sort;
        }
        if (CHART_SCOPES.includes(parsed.chartScope)) {
          state.chartScope = parsed.chartScope;
        }
      }
    } catch {
      // Ignore invalid preferences.
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          sort: state.filters.sort,
          chartScope: state.chartScope,
        })
      );
    } catch {
      // Optional preference storage.
    }
  }

  function saveTransactions() {
    if (state.storageReadFailed) {
      showStorageBanner(
        "Browser storage could not be read. Changes stay in this tab, but are not saved so existing data is not overwritten. Reload to retry."
      );
      return false;
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
      hideStorageBanner();
      return true;
    } catch {
      showStorageBanner(
        "Expense Tracker could not write to browser storage. Changes stay in this tab but may be lost after reloading."
      );
      return false;
    }
  }

  function loadTransactions({ allowSeed = true } = {}) {
    let raw;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
      state.storageReadFailed = false;
    } catch {
      state.storageReadFailed = true;
      showStorageBanner(
        "Expense Tracker could not read browser storage. You can keep working in memory, and existing data will not be overwritten."
      );
      return [];
    }

    if (raw === null) {
      if (!allowSeed) {
        hideStorageBanner();
        return [];
      }
      const samples = createSampleTransactions();
      state.transactions = samples;
      saveTransactions();
      return samples;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      const backedUp = backupRaw(raw);
      showStorageBanner(
        `Saved ledger data could not be parsed. Starting with an empty list; original data was left untouched${
          backedUp ? " and backed up locally" : ""
        }.`
      );
      return [];
    }

    if (!Array.isArray(parsed)) {
      const backedUp = backupRaw(raw);
      showStorageBanner(
        `Saved ledger format was invalid. Starting with an empty list; original data was left untouched${
          backedUp ? " and backed up locally" : ""
        }.`
      );
      return [];
    }

    const normalized = normalizeTransactions(parsed);
    if (normalized.invalid > 0) {
      const backedUp = backupRaw(raw);
      showStorageBanner(
        `${pluralize(normalized.invalid, "entry", "entries")} could not be loaded and ${
          normalized.invalid === 1 ? "was" : "were"
        } skipped. Original data was preserved${backedUp ? " and backed up locally" : ""}.`
      );
    } else {
      hideStorageBanner();
    }

    return normalized.transactions;
  }

  /* ── Accessible Announcements & Top-Layer Popover Toast ── */
  function isToastOpen() {
    if (!el.toast) return false;
    return supportsPopover
      ? el.toast.matches(":popover-open")
      : el.toast.hasAttribute("data-open");
  }

  function openToastPopover() {
    if (!el.toast) return;
    if (supportsPopover) {
      try {
        if (!el.toast.matches(":popover-open")) el.toast.showPopover();
      } catch {
        el.toast.setAttribute("data-open", "");
      }
    } else {
      el.toast.setAttribute("data-open", "");
    }
  }

  function closeToastPopover() {
    if (!el.toast) return;
    if (supportsPopover) {
      try {
        if (el.toast.matches(":popover-open")) el.toast.hidePopover();
      } catch {
        el.toast.removeAttribute("data-open");
      }
    } else {
      el.toast.removeAttribute("data-open");
    }
  }

  function announce(message, hasActions = false) {
    if (!message) return;
    const text = hasActions ? `${message} Actions available.` : message;
    if (typeof document.ariaNotify === "function") {
      try {
        document.ariaNotify(text);
        return;
      } catch {
        // Fallback to live region.
      }
    }
    if (!el.liveAnnouncer) return;
    el.liveAnnouncer.textContent = "";
    window.requestAnimationFrame(() => {
      el.liveAnnouncer.textContent = text;
    });
  }

  function scheduleToastDismiss() {
    window.clearTimeout(toastTimer);
    if (toastPaused || !isToastOpen()) return;
    toastTimer = window.setTimeout(() => {
      if (el.toast.contains(document.activeElement)) return;
      hideToast(false);
    }, toastDuration);
  }

  function hideToast(restoreFocus = false) {
    window.clearTimeout(toastTimer);
    toastTimer = null;
    toastPaused = false;
    const wasFocusedInside = el.toast.contains(document.activeElement);
    closeToastPopover();
    el.toastUndo.hidden = true;

    if (
      restoreFocus &&
      wasFocusedInside &&
      toastPriorFocus &&
      document.contains(toastPriorFocus)
    ) {
      toastPriorFocus.focus();
    }
  }

  function showToast(message, { undoable = false } = {}) {
    if (el.transactionDialog.open || el.confirmDialog.open) return;
    window.clearTimeout(toastTimer);
    toastPriorFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    toastPaused = false;
    toastDuration = undoable ? 6000 : 3200;
    el.toastMessage.textContent = message;
    el.toastUndo.hidden = !undoable;
    openToastPopover();
    announce(message, undoable);
    scheduleToastDismiss();
  }

  function markTransactionsHighlighted(ids) {
    highlightedIds.clear();
    for (const id of ids) highlightedIds.add(id);
    window.clearTimeout(highlightTimer);
    highlightTimer = window.setTimeout(() => {
      highlightedIds.clear();
    }, 950);
  }

  function handleUndoDelete() {
    if (!state.lastDeleted || state.lastDeleted.transactions.length === 0) {
      hideToast(true);
      return;
    }

    const existingIds = new Set(state.transactions.map((t) => t.id));
    const restored = [];
    for (const item of state.lastDeleted.transactions) {
      if (!existingIds.has(item.id)) {
        const copy = { ...item };
        state.transactions.push(copy);
        restored.push(copy);
      }
    }

    const restoredCount = restored.length;
    state.lastDeleted = null;
    if (restoredCount === 0) {
      hideToast(true);
      return;
    }
    markTransactionsHighlighted(restored.map((t) => t.id));
    saveTransactions();
    renderAll();
    showToast(`Restored ${pluralize(restoredCount, "entry", "entries")}.`);
  }

  /* ── Dialog Top-Layer Exit & Light-Dismiss Fallback ── */
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
      return false;
    }
    const probe = document.createElement("div");
    probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
    document.body.appendChild(probe);
    window.getComputedStyle(probe).display;
    probe.style.display = "none";
    supportsDisplayTransition = window.getComputedStyle(probe).display === "block";
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS?.supports?.("overlay", "auto")) && canTransitionDisplay();
  }

  async function closeDialog(dialog) {
    if (!dialog || !dialog.open) return;
    if (dialog.hasAttribute("data-closing")) return;

    if (!supportsTopLayerExit()) {
      dialog.setAttribute("data-closing", "");
      const animations =
        typeof dialog.getAnimations === "function"
          ? dialog.getAnimations({ subtree: true })
          : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => window.setTimeout(resolve, 400)),
        ]);
      }
      if (!dialog.hasAttribute("data-closing")) return;
      dialog.removeAttribute("data-closing");
    }

    if (dialog.open) dialog.close();
  }

  function installLightDismissFallback(dialog) {
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (event) => {
      pressedOutside = isOutside(event);
    });
    dialog.addEventListener("pointerup", (event) => {
      if (pressedOutside && isOutside(event)) {
        closeDialog(dialog);
      }
      pressedOutside = false;
    });
  }

  /* ── Form & Filter Select Population ── */
  function populateSelectCategories(selectEl, type, selectedCategory) {
    const categories = CATEGORIES[type] || [];
    selectEl.replaceChildren();
    for (const category of categories) {
      selectEl.append(new Option(category.label, category.id));
    }
    const valid = categories.some((category) => category.id === selectedCategory);
    if (valid) selectEl.value = selectedCategory;
    else if (categories.length) selectEl.value = categories[0].id;
  }

  function populateFilterCategories(type, selectedCategory) {
    el.filterCategory.replaceChildren(new Option("All categories", "all"));
    const groups = type === "all" ? ["expense", "income"] : [type];

    for (const groupType of groups) {
      const options = CATEGORIES[groupType];
      if (type === "all") {
        const optgroup = document.createElement("optgroup");
        optgroup.label = TYPE_LABELS[groupType];
        for (const category of options) {
          optgroup.append(new Option(category.label, category.id));
        }
        el.filterCategory.append(optgroup);
      } else {
        for (const category of options) {
          el.filterCategory.append(new Option(category.label, category.id));
        }
      }
    }

    const validSelection =
      selectedCategory !== "all" &&
      groups.some((groupType) =>
        CATEGORIES[groupType].some((category) => category.id === selectedCategory)
      );
    el.filterCategory.value = validSelection ? selectedCategory : "all";
  }

  function updateTodayLabel() {
    const now = new Date();
    lastRenderedDay = toISODate(now);
    el.todayLabel.textContent = now.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    el.monthTileLabel.textContent = getCurrentMonthRange().label;
  }

  function refreshDateRollover() {
    const currentDay = todayISO();
    if (currentDay !== lastRenderedDay) {
      updateTodayLabel();
      syncDatePresetChips();
      renderAll();
    }
    scheduleMidnightRefresh();
  }

  function scheduleMidnightRefresh() {
    window.clearTimeout(midnightTimer);
    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      2
    );
    const delay = Math.max(1000, nextMidnight.getTime() - now.getTime());
    midnightTimer = window.setTimeout(refreshDateRollover, delay);
  }

  function updateNavOverflow() {
    if (!el.sideNav) return;
    const { scrollLeft, clientWidth, scrollWidth } = el.sideNav;
    const isScrollable = scrollWidth > clientWidth + 2;
    el.sideNav.classList.toggle("has-overflow-left", isScrollable && scrollLeft > 4);
    el.sideNav.classList.toggle(
      "has-overflow-right",
      isScrollable && scrollLeft + clientWidth < scrollWidth - 4
    );
  }

  /* ── Rendering ── */
  function deriveActiveView() {
    const monthRange = getCurrentMonthRange();
    if (
      state.filters.type === "all" &&
      state.filters.from === monthRange.from &&
      state.filters.to === monthRange.to
    ) {
      return "month";
    }
    if (state.filters.type === "income" && !state.filters.from && !state.filters.to) {
      return "income";
    }
    if (state.filters.type === "expense" && !state.filters.from && !state.filters.to) {
      return "expense";
    }
    return "all";
  }

  function renderNavAndHeader() {
    const summary = getSummary(state.transactions);
    const monthItems = getMonthTransactions(state.transactions);

    state.view = deriveActiveView();

    el.countAll.textContent = String(summary.totalCount);
    el.countIncome.textContent = String(summary.incomeCount);
    el.countExpense.textContent = String(summary.expenseCount);
    el.countMonth.textContent = String(monthItems.length);

    el.viewTitle.textContent = VIEW_TITLES[state.view] || "All Activity";
    el.topbarStatus.textContent = `${pluralize(summary.totalCount, "entry", "entries")} logged`;

    for (const item of el.navItems) {
      const active = item.dataset.view === state.view;
      item.classList.toggle("is-active", active);
      if (active) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    }

    for (const tile of el.statTiles) {
      const selected = tile.dataset.statView === state.view;
      tile.classList.toggle("is-selected", selected);
      tile.setAttribute("aria-pressed", String(selected));
    }
  }

  function renderSummary() {
    const summary = getSummary(state.transactions);
    const monthSummary = getSummary(getMonthTransactions(state.transactions));

    const status =
      summary.balance > 0 ? "Surplus" : summary.balance < 0 ? "Deficit" : "Balanced";
    el.balance.textContent = formatCurrency(summary.balance);
    el.balance.classList.toggle("is-negative", summary.balance < 0);

    el.balanceStatus.textContent = status;
    el.balanceStatus.classList.toggle("is-negative", summary.balance < 0);
    el.balanceStatus.classList.toggle("is-neutral", summary.balance === 0);

    if (summary.income > 0) {
      const rate = Math.max(-999, Math.round(((summary.income - summary.expense) / summary.income) * 100));
      el.savingsRate.textContent = rate >= 0 ? `${rate}% saved` : `${Math.abs(rate)}% over`;
      el.savingsRate.hidden = false;
    } else {
      el.savingsRate.hidden = true;
    }

    const totalFlow = summary.income + summary.expense;
    const inPct = totalFlow > 0 ? (summary.income / totalFlow) * 100 : 0;
    const outPct = totalFlow > 0 ? (summary.expense / totalFlow) * 100 : 0;
    el.cashflowInBar.style.setProperty("--in-pct", `${inPct.toFixed(1)}%`);
    el.cashflowOutBar.style.setProperty("--out-pct", `${outPct.toFixed(1)}%`);

    el.balanceIncome.textContent = formatCurrency(summary.income);
    el.balanceExpense.textContent = formatCurrency(summary.expense);

    el.statIncome.textContent = formatCurrency(summary.income);
    el.statIncomeMeta.textContent =
      summary.incomeCount > 0
        ? `${pluralize(summary.incomeCount, "entry", "entries")} · avg ${formatCompactCurrency(
            Math.round(summary.income / summary.incomeCount)
          )}`
        : "0 entries";

    el.statExpense.textContent = formatCurrency(summary.expense);
    el.statExpenseMeta.textContent =
      summary.expenseCount > 0
        ? `${pluralize(summary.expenseCount, "entry", "entries")} · avg ${formatCompactCurrency(
            Math.round(summary.expense / summary.expenseCount)
          )}`
        : "0 entries";

    el.statMonthNet.textContent = formatSignedNet(monthSummary.balance);
    el.statMonthNet.classList.toggle("value-income", monthSummary.balance > 0);
    el.statMonthNet.classList.toggle("value-expense", monthSummary.balance < 0);
    el.statMonthMeta.textContent =
      monthSummary.totalCount > 0
        ? `In ${formatCompactCurrency(monthSummary.income)} · Out ${formatCompactCurrency(
            monthSummary.expense
          )}`
        : "No activity this month";
  }

  function renderChart() {
    for (const btn of el.chartScopeButtons) {
      const active = btn.dataset.chartScope === state.chartScope;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    }

    const source =
      state.chartScope === "month"
        ? getMonthTransactions(state.transactions)
        : state.transactions;
    const breakdown = getExpenseBreakdown(source);
    const activeCategory =
      state.filters.type === "expense" && state.filters.category !== "all"
        ? state.filters.category
        : null;

    el.donutSegments.replaceChildren();
    el.chartLegend.replaceChildren();
    el.chartTotal.textContent = formatCompactCurrency(breakdown.total);

    const hasActiveSegment =
      Boolean(activeCategory) && breakdown.categories.some((c) => c.id === activeCategory);
    el.donutWrap.classList.toggle("has-active", hasActiveSegment);

    if (breakdown.total === 0 || breakdown.categories.length === 0) {
      el.chartTitle.textContent = "No expenses to visualize";
      const empty = document.createElement("li");
      empty.className = "chart-empty";
      empty.textContent =
        state.chartScope === "month"
          ? "No expenses recorded this month yet."
          : "Log your first expense to see a category breakdown here.";
      el.chartLegend.append(empty);
      el.chartSummary.textContent = "No expenses yet to visualize.";
      return;
    }

    const circumference = 2 * Math.PI * 46;
    let offset = 0;

    for (const category of breakdown.categories) {
      const isSelected = activeCategory === category.id;
      const length = (category.percentage / 100) * circumference;

      const segment = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      segment.setAttribute("class", `donut-segment${isSelected ? " is-active" : ""}`);
      segment.setAttribute("cx", "60");
      segment.setAttribute("cy", "60");
      segment.setAttribute("r", "46");
      segment.setAttribute("stroke", category.color);
      segment.setAttribute(
        "stroke-dasharray",
        `${length.toFixed(3)} ${(circumference - length).toFixed(3)}`
      );
      segment.setAttribute("stroke-dashoffset", (-offset).toFixed(3));
      segment.dataset.category = category.id;
      el.donutSegments.append(segment);
      offset += length;

      const item = document.createElement("li");
      item.className = "legend-item";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `legend-button${isSelected ? " is-active" : ""}`;
      btn.dataset.category = category.id;
      btn.setAttribute("aria-pressed", String(isSelected));
      btn.setAttribute(
        "aria-label",
        `Filter by ${category.label}: ${formatCurrency(category.amount)} (${percentFormatter.format(
          category.percentage
        )}%)`
      );
      btn.style.setProperty("--segment-color", category.color);
      btn.style.setProperty("--segment-width", `${category.percentage.toFixed(2)}%`);

      const dot = document.createElement("span");
      dot.className = "legend-dot";
      dot.setAttribute("aria-hidden", "true");

      const name = document.createElement("span");
      name.className = "legend-name";
      name.textContent = category.label;

      const share = document.createElement("span");
      share.className = "legend-share";
      share.textContent = `${percentFormatter.format(category.percentage)}%`;

      const amount = document.createElement("strong");
      amount.className = "legend-amount";
      amount.textContent = formatCurrency(category.amount);

      const meter = document.createElement("span");
      meter.className = "legend-meter";
      meter.setAttribute("aria-hidden", "true");
      const meterFill = document.createElement("span");
      meter.append(meterFill);

      btn.append(dot, name, share, amount, meter);
      item.append(btn);
      el.chartLegend.append(item);
    }

    const largest = breakdown.categories[0];
    el.chartTitle.textContent = `Expenses by category: ${breakdown.categories
      .map((category) => `${category.label} ${formatCurrency(category.amount)}`)
      .join(", ")}`;
    el.chartSummary.textContent = `Top category is ${largest.label} at ${formatCurrency(
      largest.amount
    )} (${percentFormatter.format(largest.percentage)}% of spending). Click any category to filter.`;
  }

  function renderRecent() {
    const recent = getRecentTransactions(state.transactions, 5);
    el.recentList.replaceChildren();
    el.recentEmpty.hidden = recent.length > 0;

    for (const transaction of recent) {
      const catInfo = getCategoryInfo(transaction.type, transaction.category);
      const item = document.createElement("li");
      item.className = "recent-item";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "recent-row-btn";
      btn.dataset.editId = transaction.id;
      const label = transaction.description || catInfo.label;
      btn.setAttribute("aria-label", `Edit ${label}, ${formatSignedCurrency(transaction.amount, transaction.type)}`);

      const icon = document.createElement("span");
      icon.className = `recent-icon ${transaction.type}`;
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = transaction.type === "income" ? "+" : "−";

      const copy = document.createElement("span");
      copy.className = "recent-copy";
      const title = document.createElement("span");
      title.className = "recent-title";
      title.textContent = transaction.description || catInfo.label;
      const meta = document.createElement("span");
      meta.className = "recent-meta";
      meta.textContent = `${catInfo.label} · ${formatDate(transaction.date)}`;
      copy.append(title, meta);

      const amount = document.createElement("span");
      amount.className = `recent-amount ${transaction.type}`;
      amount.textContent = formatSignedCurrency(transaction.amount, transaction.type);

      btn.append(icon, copy, amount);
      item.append(btn);
      el.recentList.append(item);
    }
  }

  function makeActionButton(label, action, transaction) {
    const catInfo = getCategoryInfo(transaction.type, transaction.category);
    const button = document.createElement("button");
    button.type = "button";
    button.className = `row-action${action === "delete" ? " delete" : ""}`;
    button.dataset.action = action;
    button.textContent = label;
    const desc = transaction.description || catInfo.label;
    button.setAttribute(
      "aria-label",
      `${action === "edit" ? "Edit" : "Delete"} ${desc} (${formatCurrency(transaction.amount)})`
    );
    return button;
  }

  function renderTransactions(transactions, hasError) {
    el.transactionList.replaceChildren();

    for (const transaction of transactions) {
      const catInfo = getCategoryInfo(transaction.type, transaction.category);

      const row = document.createElement("li");
      row.className = `tx-row${highlightedIds.has(transaction.id) ? " is-just-added" : ""}`;
      row.dataset.id = transaction.id;

      const date = document.createElement("time");
      date.className = "tx-date";
      date.dateTime = transaction.date;
      date.textContent = formatDate(transaction.date);

      const description = document.createElement("div");
      description.className = "tx-desc";
      const title = document.createElement("strong");
      title.textContent = transaction.description || "Untitled entry";
      description.append(title);
      if (transaction.sample) {
        const sampleTag = document.createElement("span");
        sampleTag.className = "tx-sample-badge";
        sampleTag.textContent = "Sample";
        description.append(sampleTag);
      }

      const category = document.createElement("span");
      category.className = "tx-category";
      const catDot = document.createElement("span");
      catDot.className = "tx-category-dot";
      catDot.style.setProperty("--cat-color", catInfo.color);
      catDot.setAttribute("aria-hidden", "true");
      const catLabel = document.createElement("span");
      catLabel.className = "tx-category-label";
      catLabel.textContent = catInfo.label;
      category.append(catDot, catLabel);

      const type = document.createElement("span");
      type.className = `tx-type ${transaction.type}`;
      type.textContent = TYPE_LABELS[transaction.type];

      const amount = document.createElement("span");
      amount.className = `tx-amount ${transaction.type}`;
      amount.textContent = formatSignedCurrency(transaction.amount, transaction.type);

      const actions = document.createElement("div");
      actions.className = "tx-actions";
      actions.append(
        makeActionButton("Edit", "edit", transaction),
        makeActionButton("Delete", "delete", transaction)
      );

      row.append(date, description, category, type, amount, actions);
      el.transactionList.append(row);
    }

    const visible = transactions.length > 0 && !hasError;
    el.transactionTable.hidden = !visible;
    el.historyEmpty.hidden = visible;
  }

  function renderHistory() {
    const { transactions, error } = getVisibleTransactions();
    const total = state.transactions.length;
    const active = hasActiveFilters();

    el.filterError.textContent = error;
    el.filterError.hidden = !error;
    el.clearFilters.disabled = !active;
    el.clearAll.hidden = total === 0;
    el.exportCsvButton.hidden = transactions.length === 0 || Boolean(error);

    el.historySummary.textContent = error
      ? "Invalid date range"
      : active
        ? `Showing ${transactions.length} of ${pluralize(total, "transaction")}`
        : pluralize(total, "transaction");

    if (active && !error && transactions.length > 0) {
      const filteredSummary = getSummary(transactions);
      el.filteredNet.textContent = `Filtered net: ${formatSignedNet(filteredSummary.balance)}`;
      el.filteredNet.classList.toggle("is-positive", filteredSummary.balance > 0);
      el.filteredNet.classList.toggle("is-negative", filteredSummary.balance < 0);
      el.filteredNet.hidden = false;
    } else {
      el.filteredNet.hidden = true;
    }

    if (transactions.length === 0) {
      if (total === 0) {
        el.emptyTitle.textContent = "No transactions yet";
        el.emptyMessage.textContent =
          "Log your first income or expense to start tracking your cash flow.";
        el.emptyAction.textContent = "Log Entry";
        el.emptyAction.dataset.mode = "create";
      } else if (error) {
        el.emptyTitle.textContent = "Invalid date range";
        el.emptyMessage.textContent =
          "Start date is later than end date. Adjust the range or reset filters.";
        el.emptyAction.textContent = "Reset Filters";
        el.emptyAction.dataset.mode = "clear";
      } else {
        el.emptyTitle.textContent = "No matching entries";
        el.emptyMessage.textContent =
          "Try adjusting your search, type, category, or date range. Your saved entries remain intact.";
        el.emptyAction.textContent = "Reset Filters";
        el.emptyAction.dataset.mode = "clear";
      }
    }

    renderTransactions(transactions, Boolean(error));
  }

  function renderSampleBanner() {
    const hasSamples = state.transactions.some((transaction) => transaction.sample);
    el.sampleBanner.hidden = !hasSamples;
  }

  function renderAll() {
    renderNavAndHeader();
    renderSummary();
    renderChart();
    renderRecent();
    renderHistory();
    renderSampleBanner();
  }

  /* ── Dynamic Error Linking & Smart Visibility Helpers ── */
  function linkError(input, shown) {
    if (!input) return;
    const errorId = input.dataset?.error;
    if (!errorId) return;
    const ids = (input.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) input.setAttribute("aria-describedby", ids.join(" "));
    else input.removeAttribute("aria-describedby");
  }

  function findTransactionRow(id) {
    return el.transactionList.querySelector(`.tx-row[data-id="${CSS.escape(id)}"]`);
  }

  function focusTransactionAction(id, action) {
    const row = findTransactionRow(id);
    if (!row) return false;
    const button = row.querySelector(`button[data-action="${action}"]`);
    if (!button) return false;
    button.focus();
    return true;
  }

  function transactionMatchesCurrentFilters(transaction) {
    const { query, type, category, from, to } = state.filters;
    if (from && to && from > to) return false;
    if (type !== "all" && transaction.type !== type) return false;
    if (category !== "all" && transaction.category !== category) return false;
    if (from && transaction.date < from) return false;
    if (to && transaction.date > to) return false;
    if (query) {
      const normalizedQuery = query.toLowerCase();
      const descMatch = transaction.description.toLowerCase().includes(normalizedQuery);
      const catLabel = getCategoryInfo(transaction.type, transaction.category).label.toLowerCase();
      if (!descMatch && !catLabel.includes(normalizedQuery)) return false;
    }
    return true;
  }

  function ensureTransactionVisible(transaction) {
    if (transactionMatchesCurrentFilters(transaction)) return false;

    const { query, type, category, from, to } = state.filters;
    let adjusted = false;

    if (from && to && from > to) {
      state.filters.from = "";
      state.filters.to = "";
      el.filterFrom.value = "";
      el.filterTo.value = "";
      adjusted = true;
    } else {
      if (from && transaction.date < from) {
        state.filters.from = "";
        el.filterFrom.value = "";
        adjusted = true;
      }
      if (to && transaction.date > to) {
        state.filters.to = "";
        el.filterTo.value = "";
        adjusted = true;
      }
    }

    if (type !== "all" && transaction.type !== type) {
      state.filters.type = "all";
      el.filterType.value = "all";
      populateFilterCategories("all", state.filters.category);
      adjusted = true;
    }

    if (category !== "all" && transaction.category !== category) {
      state.filters.category = "all";
      el.filterCategory.value = "all";
      adjusted = true;
    }

    if (query) {
      const normalizedQuery = query.toLowerCase();
      const descMatch = transaction.description.toLowerCase().includes(normalizedQuery);
      const catLabel = getCategoryInfo(transaction.type, transaction.category).label.toLowerCase();
      if (!descMatch && !catLabel.includes(normalizedQuery)) {
        state.filters.query = "";
        el.search.value = "";
        syncSearchControls();
        adjusted = true;
      }
    }

    return adjusted;
  }

  /* ── Quick-Add Capture Bar ── */
  function setQuickType(type) {
    state.quickType = type === "income" ? "income" : "expense";
    for (const btn of el.quickTypeButtons) {
      const active = btn.dataset.quickType === state.quickType;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    }
    populateSelectCategories(el.quickCategory, state.quickType, "");
    clearQuickError();
  }

  function setQuickError(message, focusEl = el.quickAmount) {
    el.quickError.textContent = message;
    el.quickError.hidden = false;
    if (focusEl) {
      focusEl.setAttribute("aria-invalid", "true");
      linkError(focusEl, true);
      focusEl.focus();
    }
    announce(message);
  }

  function clearQuickError() {
    el.quickError.textContent = "";
    el.quickError.hidden = true;
    el.quickAmount.setAttribute("aria-invalid", "false");
    el.quickDescription.setAttribute("aria-invalid", "false");
    linkError(el.quickAmount, false);
    linkError(el.quickDescription, false);
  }

  function handleQuickAddSubmit(event) {
    event.preventDefault();
    clearQuickError();

    const parsed = parseAmount(el.quickAmount.value);
    if (parsed.reason) {
      setQuickError(getAmountErrorMessage(parsed.reason), el.quickAmount);
      return;
    }

    const description = el.quickDescription.value.trim();
    if (description.length > 120) {
      setQuickError("Note must be 120 characters or fewer.", el.quickDescription);
      return;
    }

    const type = state.quickType;
    const category = CATEGORIES[type].some((c) => c.id === el.quickCategory.value)
      ? el.quickCategory.value
      : CATEGORIES[type][0].id;

    const transaction = {
      id: makeId(),
      type,
      amount: parsed.value,
      category,
      date: todayISO(),
      description,
      createdAt: new Date().toISOString(),
      sample: false,
    };

    state.transactions.push(transaction);
    markTransactionsHighlighted([transaction.id]);
    const switchedView = ensureTransactionVisible(transaction);

    el.quickAmount.value = "";
    el.quickDescription.value = "";
    saveTransactions();
    renderAll();
    showToast(
      switchedView
        ? `${TYPE_LABELS[type]} logged (${formatCurrency(parsed.value)}) — filters updated.`
        : `${TYPE_LABELS[type]} logged (${formatCurrency(parsed.value)}).`
    );
  }

  /* ── Modal Form State & Validation ── */
  function setError(input, errorElement, message) {
    errorElement.textContent = message;
    if (input) {
      input.setAttribute("aria-invalid", message ? "true" : "false");
      linkError(input, Boolean(message));
    }
  }

  function clearFormErrors() {
    setError(el.amount, el.amountError, "");
    setError(el.category, el.categoryError, "");
    setError(el.transactionDate, el.dateError, "");
    setError(el.description, el.descriptionError, "");
    setError(el.typeExpense, el.typeError, "");
    setError(el.typeIncome, el.typeError, "");
    linkError(el.typeFieldset, false);
  }

  function getSelectedType() {
    if (el.typeIncome.checked) return "income";
    if (el.typeExpense.checked) return "expense";
    return "";
  }

  function updateDescCount() {
    el.descCount.textContent = String(el.description.value.length);
  }

  function syncDatePresetChips() {
    const current = el.transactionDate.value;
    const today = todayISO();
    const yesterday = addDaysISO(-1);
    const weekAgo = addDaysISO(-7);

    for (const chip of el.datePresets) {
      const preset = chip.dataset.datePreset;
      const active =
        (preset === "today" && current === today) ||
        (preset === "yesterday" && current === yesterday) ||
        (preset === "week-ago" && current === weekAgo);
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    }
  }

  function applyDatePreset(preset) {
    if (preset === "today") el.transactionDate.value = todayISO();
    else if (preset === "yesterday") el.transactionDate.value = addDaysISO(-1);
    else if (preset === "week-ago") el.transactionDate.value = addDaysISO(-7);
    setError(el.transactionDate, el.dateError, "");
    syncDatePresetChips();
  }

  function openTransactionDialog(transaction = null) {
    state.editingId = transaction ? transaction.id : null;
    amountTouched = false;
    clearFormErrors();
    el.transactionForm.reset();

    const type = transaction ? transaction.type : state.view === "income" ? "income" : "expense";
    if (type === "income") el.typeIncome.checked = true;
    else el.typeExpense.checked = true;

    populateSelectCategories(el.category, type, transaction ? transaction.category : "");
    el.amount.value = transaction ? formatNumber(transaction.amount) : "";
    el.transactionDate.value = transaction ? transaction.date : todayISO();
    el.description.value = transaction ? transaction.description : "";
    updateDescCount();
    syncDatePresetChips();

    el.transactionDialogTitle.textContent = transaction ? "Edit Transaction" : "New Transaction";
    el.saveTransaction.textContent = transaction ? "Save Changes" : "Save Entry";

    el.transactionDialog.removeAttribute("data-closing");
    if (!el.transactionDialog.open) el.transactionDialog.showModal();
    window.requestAnimationFrame(() => el.amount.focus());
  }

  function validateForm() {
    clearFormErrors();

    const type = getSelectedType();
    const amountResult = parseAmount(el.amount.value);
    const category = el.category.value;
    const date = el.transactionDate.value;
    const description = el.description.value.trim();
    const firstInvalid = [];

    if (!type) {
      el.typeError.textContent = "Select a transaction type.";
      linkError(el.typeFieldset, true);
      firstInvalid.push(el.typeExpense);
    }

    if (amountResult.reason) {
      setError(el.amount, el.amountError, getAmountErrorMessage(amountResult.reason));
      firstInvalid.push(el.amount);
    }

    if (!type || !CATEGORIES[type].some((item) => item.id === category)) {
      setError(el.category, el.categoryError, "Select a valid category.");
      firstInvalid.push(el.category);
    }

    if (!isValidDateString(date)) {
      setError(el.transactionDate, el.dateError, "Choose a valid date.");
      firstInvalid.push(el.transactionDate);
    }

    if (description.length > 120) {
      setError(el.description, el.descriptionError, "Description must be 120 characters or fewer.");
      firstInvalid.push(el.description);
    }

    if (firstInvalid.length > 0) {
      firstInvalid[0].focus();
      return null;
    }

    return {
      type,
      amount: amountResult.value,
      category,
      date,
      description,
    };
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    const values = validateForm();
    if (!values) return;

    if (state.editingId) {
      const existing = state.transactions.find((t) => t.id === state.editingId);
      if (!existing) {
        state.editingId = null;
        await closeDialog(el.transactionDialog);
        renderAll();
        el.newTransactionButton.focus();
        showToast("That entry no longer exists.");
        return;
      }
      const editedId = existing.id;
      Object.assign(existing, values, { sample: false });
      state.editingId = null;
      saveTransactions();
      await closeDialog(el.transactionDialog);
      renderAll();
      if (!focusTransactionAction(editedId, "edit")) {
        el.newTransactionButton.focus();
      }
      showToast("Changes saved.");
    } else {
      const transaction = {
        id: makeId(),
        ...values,
        createdAt: new Date().toISOString(),
        sample: false,
      };
      state.transactions.push(transaction);
      markTransactionsHighlighted([transaction.id]);
      const switchedView = ensureTransactionVisible(transaction);
      saveTransactions();
      await closeDialog(el.transactionDialog);
      renderAll();
      el.newTransactionButton.focus();
      showToast(
        switchedView
          ? `${TYPE_LABELS[values.type]} logged — filters updated.`
          : `${TYPE_LABELS[values.type]} logged.`
      );
    }
  }

  /* ── Confirmation & Undoable Deletes ── */
  function openConfirmDialog(title, message, confirmLabel, action) {
    state.pendingAction = action;
    el.confirmTitle.textContent = title;
    el.confirmMessage.textContent = message;
    el.confirmAction.textContent = confirmLabel;
    el.confirmDialog.removeAttribute("data-closing");
    if (!el.confirmDialog.open) el.confirmDialog.showModal();
    el.cancelConfirm.focus();
  }

  function requestDeleteTransaction(transaction) {
    if (!transaction) return;
    const label =
      transaction.description || getCategoryInfo(transaction.type, transaction.category).label;
    openConfirmDialog(
      "Delete this entry?",
      `“${label}” (${formatCurrency(transaction.amount)}) will be removed. You can undo right after deleting.`,
      "Delete Entry",
      { type: "transaction", id: transaction.id }
    );
  }

  function requestClearAll() {
    if (state.transactions.length === 0) return;
    openConfirmDialog(
      "Clear all transactions?",
      `All ${pluralize(state.transactions.length, "entry", "entries")} will be removed. You can undo right after clearing.`,
      "Clear All",
      { type: "all" }
    );
  }

  function requestRemoveSamples() {
    const count = state.transactions.filter((t) => t.sample).length;
    if (count === 0) return;
    openConfirmDialog(
      "Remove sample entries?",
      `This will remove ${pluralize(count, "sample entry", "sample entries")}. Any entries you created or edited remain untouched.`,
      "Remove Samples",
      { type: "samples" }
    );
  }

  async function handleConfirmAction() {
    const action = state.pendingAction;
    if (!action) return;

    let toastText = "";
    let undoable = false;

    if (action.type === "transaction") {
      const removed = state.transactions.find((t) => t.id === action.id);
      if (removed) {
        state.lastDeleted = { transactions: [{ ...removed }] };
        state.transactions = state.transactions.filter((t) => t.id !== action.id);
        toastText = "Entry deleted.";
        undoable = true;
      }
    } else if (action.type === "all") {
      const removed = state.transactions.map((t) => ({ ...t }));
      if (removed.length > 0) {
        state.lastDeleted = { transactions: removed };
        state.transactions = [];
        toastText = `Cleared ${pluralize(removed.length, "entry", "entries")}.`;
        undoable = true;
      }
    } else if (action.type === "samples") {
      state.transactions = state.transactions.filter((t) => !t.sample);
      state.lastDeleted = null;
      toastText = "Sample entries removed.";
    }

    state.pendingAction = null;
    await closeDialog(el.confirmDialog);
    saveTransactions();
    renderAll();
    el.newTransactionButton.focus();
    if (toastText) showToast(toastText, { undoable });
  }

  /* ── View Switching, Filtering & CSV Export ── */
  function syncSearchControls() {
    const hasQuery = state.filters.query.length > 0;
    el.clearSearch.hidden = !hasQuery;
    if (el.searchKbd) el.searchKbd.hidden = hasQuery;
  }

  function applyView(view) {
    if (view === "month") {
      const { from, to } = getCurrentMonthRange();
      state.filters.type = "all";
      state.filters.from = from;
      state.filters.to = to;
      el.filterType.value = "all";
      el.filterFrom.value = from;
      el.filterTo.value = to;
      populateFilterCategories("all", state.filters.category);
      state.filters.category = el.filterCategory.value;
    } else if (view === "income" || view === "expense") {
      state.filters.type = view;
      state.filters.from = "";
      state.filters.to = "";
      el.filterType.value = view;
      el.filterFrom.value = "";
      el.filterTo.value = "";
      populateFilterCategories(view, state.filters.category);
      state.filters.category = el.filterCategory.value;
    } else {
      state.filters.type = "all";
      state.filters.category = "all";
      state.filters.from = "";
      state.filters.to = "";
      el.filterType.value = "all";
      el.filterFrom.value = "";
      el.filterTo.value = "";
      populateFilterCategories("all", "all");
    }

    renderAll();

    const activeNav = el.navItems.find((item) => item.dataset.view === state.view);
    if (activeNav && el.sideNav && el.sideNav.scrollWidth > el.sideNav.clientWidth + 2) {
      activeNav.scrollIntoView({
        behavior: prefersReducedMotion.matches ? "auto" : "smooth",
        block: "nearest",
        inline: "nearest",
      });
    }
  }

  function toggleCategoryFilter(categoryId, { restoreLegendFocus = false } = {}) {
    if (state.filters.type === "expense" && state.filters.category === categoryId) {
      state.filters.category = "all";
      el.filterCategory.value = "all";
    } else {
      state.filters.type = "expense";
      el.filterType.value = "expense";
      populateFilterCategories("expense", categoryId);
      state.filters.category = el.filterCategory.value;
      if (state.chartScope === "month") {
        const { from, to } = getCurrentMonthRange();
        state.filters.from = from;
        state.filters.to = to;
        el.filterFrom.value = from;
        el.filterTo.value = to;
      }
    }
    renderAll();

    if (restoreLegendFocus) {
      const legendBtn = el.chartLegend.querySelector(
        `button[data-category="${CSS.escape(categoryId)}"]`
      );
      if (legendBtn) legendBtn.focus();
    }
  }

  function resetFilters() {
    const keepSort = state.filters.sort;
    state.filters = { ...DEFAULT_FILTERS, sort: keepSort };
    el.search.value = "";
    el.filterType.value = "all";
    el.filterFrom.value = "";
    el.filterTo.value = "";
    el.filterSort.value = keepSort;
    populateFilterCategories("all", "all");
    syncSearchControls();
    renderAll();
  }

  function syncFiltersFromControls() {
    state.filters.query = el.search.value.trim();
    state.filters.type = el.filterType.value;
    state.filters.category = el.filterCategory.value;
    state.filters.from = el.filterFrom.value;
    state.filters.to = el.filterTo.value;
    state.filters.sort = SORT_MODES.includes(el.filterSort.value)
      ? el.filterSort.value
      : "newest";
    syncSearchControls();
  }

  function sanitizeCsvCell(value) {
    let text = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(text)) {
      text = `'${text}`;
    }
    if (/[",\r\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  }

  function exportVisibleToCsv() {
    const { transactions, error } = getVisibleTransactions();
    if (error || transactions.length === 0) return;

    const header = ["Date", "Type", "Category", "Description", "Amount (IDR)"];
    const lines = [header.map(sanitizeCsvCell).join(",")];

    for (const tx of transactions) {
      const catLabel = getCategoryInfo(tx.type, tx.category).label;
      const signed = tx.type === "income" ? tx.amount : -tx.amount;
      lines.push(
        [tx.date, TYPE_LABELS[tx.type], catLabel, tx.description || "", signed]
          .map(sanitizeCsvCell)
          .join(",")
      );
    }

    const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `expense-tracker-${todayISO()}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${pluralize(transactions.length, "entry", "entries")} to CSV.`);
  }

  /* ── Global Keyboard Shortcuts ── */
  function isEditableTarget(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
  }

  function handleGlobalKeydown(event) {
    if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    if (el.transactionDialog.open || el.confirmDialog.open) return;
    if (isEditableTarget(event.target)) return;

    if (event.key === "n" || event.key === "N") {
      event.preventDefault();
      pendingShortcut = "new";
    } else if (event.key === "/") {
      event.preventDefault();
      pendingShortcut = "search";
    }
  }

  function handleGlobalKeyup(event) {
    if (event.isComposing || !pendingShortcut) return;
    const action = pendingShortcut;
    pendingShortcut = null;

    if (el.transactionDialog.open || el.confirmDialog.open) return;
    if (isEditableTarget(event.target)) return;

    if (action === "new" && (event.key === "n" || event.key === "N")) {
      openTransactionDialog();
    } else if (action === "search" && event.key === "/") {
      el.search.focus();
      el.search.select();
    }
  }

  /* ── Event Binding ── */
  function bindEvents() {
    bindThemeToggle();
    installLightDismissFallback(el.transactionDialog);
    installLightDismissFallback(el.confirmDialog);

    for (const item of el.navItems) {
      item.addEventListener("click", () => applyView(item.dataset.view));
    }

    for (const tile of el.statTiles) {
      tile.addEventListener("click", () => {
        const target = tile.dataset.statView;
        applyView(state.view === target ? "all" : target);
      });
    }

    for (const btn of el.quickTypeButtons) {
      btn.addEventListener("click", () => setQuickType(btn.dataset.quickType));
    }
    el.quickAddForm.addEventListener("submit", handleQuickAddSubmit);
    el.quickAmount.addEventListener("input", clearQuickError);
    el.quickAmount.addEventListener("blur", () => {
      const parsed = parseAmount(el.quickAmount.value);
      if (parsed.value !== null) el.quickAmount.value = formatNumber(parsed.value);
    });
    el.quickDescription.addEventListener("input", clearQuickError);

    el.newTransactionButton.addEventListener("click", () => openTransactionDialog());
    el.closeTransactionDialog.addEventListener("click", () => {
      state.editingId = null;
      closeDialog(el.transactionDialog);
    });
    el.cancelTransaction.addEventListener("click", () => {
      state.editingId = null;
      closeDialog(el.transactionDialog);
    });
    el.transactionForm.addEventListener("submit", handleFormSubmit);

    el.typeIncome.addEventListener("change", () => {
      populateSelectCategories(el.category, "income", el.category.value);
      setError(el.category, el.categoryError, "");
      setError(el.typeIncome, el.typeError, "");
      el.typeExpense.setAttribute("aria-invalid", "false");
      linkError(el.typeFieldset, false);
    });
    el.typeExpense.addEventListener("change", () => {
      populateSelectCategories(el.category, "expense", el.category.value);
      setError(el.category, el.categoryError, "");
      setError(el.typeExpense, el.typeError, "");
      el.typeIncome.setAttribute("aria-invalid", "false");
      linkError(el.typeFieldset, false);
    });

    el.amount.addEventListener("input", () => {
      amountTouched = true;
      setError(el.amount, el.amountError, "");
    });
    el.amount.addEventListener("blur", () => {
      const parsed = parseAmount(el.amount.value);
      if (parsed.value !== null) {
        el.amount.value = formatNumber(parsed.value);
        setError(el.amount, el.amountError, "");
      } else if (amountTouched && el.transactionDialog.open) {
        const message = getAmountErrorMessage(parsed.reason);
        setError(el.amount, el.amountError, message);
        announce(`Amount: ${message}`);
      }
    });
    for (const chip of el.amountPresets) {
      chip.addEventListener("click", () => {
        const value = Number(chip.dataset.amountPreset);
        if (Number.isSafeInteger(value) && value > 0) {
          amountTouched = true;
          el.amount.value = formatNumber(value);
          setError(el.amount, el.amountError, "");
          el.amount.focus();
        }
      });
    }

    el.category.addEventListener("change", () => setError(el.category, el.categoryError, ""));
    el.transactionDate.addEventListener("change", () => {
      setError(el.transactionDate, el.dateError, "");
      syncDatePresetChips();
    });
    for (const chip of el.datePresets) {
      chip.addEventListener("click", () => applyDatePreset(chip.dataset.datePreset));
    }
    el.description.addEventListener("input", () => {
      setError(el.description, el.descriptionError, "");
      updateDescCount();
    });

    for (const btn of el.chartScopeButtons) {
      btn.addEventListener("click", () => {
        const scope = btn.dataset.chartScope;
        if (!CHART_SCOPES.includes(scope)) return;
        state.chartScope = scope;
        savePrefs();
        renderChart();
      });
    }

    el.chartLegend.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-category]");
      if (button) toggleCategoryFilter(button.dataset.category, { restoreLegendFocus: true });
    });
    el.donutSegments.addEventListener("click", (event) => {
      const segment = event.target.closest("[data-category]");
      if (segment) toggleCategoryFilter(segment.dataset.category);
    });

    el.recentList.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-edit-id]");
      if (!button) return;
      const transaction = state.transactions.find((item) => item.id === button.dataset.editId);
      if (transaction) openTransactionDialog(transaction);
    });

    el.transactionList.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-action]");
      if (!button) return;
      const row = button.closest("[data-id]");
      if (!row) return;
      const transaction = state.transactions.find((item) => item.id === row.dataset.id);
      if (!transaction) return;

      if (button.dataset.action === "edit") openTransactionDialog(transaction);
      else if (button.dataset.action === "delete") requestDeleteTransaction(transaction);
    });

    el.exportCsvButton.addEventListener("click", exportVisibleToCsv);
    el.clearAll.addEventListener("click", requestClearAll);
    el.removeSamples.addEventListener("click", requestRemoveSamples);
    el.confirmAction.addEventListener("click", handleConfirmAction);
    el.cancelConfirm.addEventListener("click", () => {
      state.pendingAction = null;
      closeDialog(el.confirmDialog);
    });

    el.transactionDialog.addEventListener("cancel", (event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        closeDialog(el.transactionDialog);
      }
    });
    el.transactionDialog.addEventListener("close", () => {
      state.editingId = null;
      el.transactionDialog.returnValue = "";
      clearFormErrors();
    });
    el.confirmDialog.addEventListener("cancel", (event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        closeDialog(el.confirmDialog);
      }
    });
    el.confirmDialog.addEventListener("close", () => {
      state.pendingAction = null;
      el.confirmDialog.returnValue = "";
    });

    el.search.addEventListener("input", () => {
      syncFiltersFromControls();
      renderHistory();
    });
    el.search.addEventListener("keydown", (event) => {
      if (event.isComposing) return;
      if (event.key === "Escape" && el.search.value) {
        event.preventDefault();
        el.search.value = "";
        syncFiltersFromControls();
        renderHistory();
      }
    });
    el.clearSearch.addEventListener("click", () => {
      el.search.value = "";
      syncFiltersFromControls();
      renderHistory();
      el.search.focus();
    });

    el.filterType.addEventListener("change", () => {
      const previousCategory = el.filterCategory.value;
      state.filters.type = el.filterType.value;
      populateFilterCategories(el.filterType.value, previousCategory);
      state.filters.category = el.filterCategory.value;
      renderAll();
    });
    el.filterCategory.addEventListener("change", () => {
      syncFiltersFromControls();
      renderAll();
    });
    el.filterFrom.addEventListener("change", () => {
      syncFiltersFromControls();
      renderAll();
    });
    el.filterTo.addEventListener("change", () => {
      syncFiltersFromControls();
      renderAll();
    });
    el.filterSort.addEventListener("change", () => {
      syncFiltersFromControls();
      savePrefs();
      renderHistory();
    });
    el.clearFilters.addEventListener("click", resetFilters);

    el.emptyAction.addEventListener("click", () => {
      if (el.emptyAction.dataset.mode === "clear") resetFilters();
      else openTransactionDialog();
    });

    el.toastUndo.addEventListener("click", handleUndoDelete);
    el.toastDismiss.addEventListener("click", () => hideToast(true));

    if (supportsPopover) {
      el.toast.addEventListener("toggle", (event) => {
        if (event.newState === "closed") {
          window.clearTimeout(toastTimer);
          toastTimer = null;
          el.toastUndo.hidden = true;
        }
      });
    }

    el.toast.addEventListener("pointerenter", () => {
      toastPaused = true;
      window.clearTimeout(toastTimer);
    });
    el.toast.addEventListener("pointerleave", () => {
      toastPaused = false;
      scheduleToastDismiss();
    });
    el.toast.addEventListener("focusin", () => {
      toastPaused = true;
      window.clearTimeout(toastTimer);
    });
    el.toast.addEventListener("focusout", () => {
      if (!el.toast.contains(document.activeElement)) {
        toastPaused = false;
        scheduleToastDismiss();
      }
    });

    if (el.sideNav) {
      el.sideNav.addEventListener("scroll", updateNavOverflow, { passive: true });
    }
    window.addEventListener("resize", updateNavOverflow, { passive: true });

    window.addEventListener("storage", (event) => {
      if (event.key === STORAGE_KEY) {
        state.transactions = loadTransactions({ allowSeed: false });
        renderAll();
      } else if (event.key === PREFS_KEY) {
        loadPrefs();
        renderAll();
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshDateRollover();
    });

    document.addEventListener("keydown", handleGlobalKeydown);
    document.addEventListener("keyup", handleGlobalKeyup);
    window.addEventListener("blur", () => {
      pendingShortcut = null;
    });
  }

  function init() {
    updateTodayLabel();
    scheduleMidnightRefresh();
    setQuickType("expense");
    populateFilterCategories("all", "all");
    loadPrefs();
    bindEvents();
    state.transactions = loadTransactions();
    syncSearchControls();
    renderAll();
    updateNavOverflow();
  }

  init();
})();
