(() => {
  "use strict";

  const STORAGE_KEY = "taskflow.tasks.v1";
  const BACKUP_KEY = "taskflow.tasks.backup.v1";
  const PREFS_KEY = "taskflow.prefs.v1";
  const THEME_KEY = "color-scheme";

  const PRIORITIES = ["low", "medium", "high"];
  const SORT_MODES = ["smart", "due", "priority", "newest", "title"];
  const PRIORITY_LABELS = { low: "Low", medium: "Medium", high: "High" };
  const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
  const FILTER_TITLES = {
    all: "All Tasks",
    active: "Active Tasks",
    due: "Due Soon",
    high: "High Priority",
    completed: "Completed Tasks",
  };

  const state = {
    tasks: [],
    filter: "all",
    sort: "smart",
    query: "",
    editingId: null,
    pendingDelete: null,
    lastDeleted: null,
  };

  const el = {
    colorSchemeMeta: document.querySelector('meta[name="color-scheme"]'),
    themeToggles: Array.from(document.querySelectorAll(".theme-toggle")),
    progressBar: document.querySelector("#progress-bar"),
    progressRing: document.querySelector("#progress-ring"),
    progressPercent: document.querySelector("#progress-percent"),
    progressCaption: document.querySelector("#progress-caption"),
    topbarStatus: document.querySelector("#topbar-status"),
    list: document.querySelector("#task-list"),
    empty: document.querySelector("#empty-state"),
    emptyTitle: document.querySelector("#empty-title"),
    emptyMessage: document.querySelector("#empty-message"),
    emptyAction: document.querySelector("#empty-action"),
    listTitle: document.querySelector("#list-title"),
    listSummary: document.querySelector("#list-summary"),
    clearCompletedButton: document.querySelector("#clear-completed-button"),
    statTotal: document.querySelector("#stat-total"),
    statTotalNote: document.querySelector("#stat-total-note"),
    statActive: document.querySelector("#stat-active"),
    statActiveNote: document.querySelector("#stat-active-note"),
    statCompleted: document.querySelector("#stat-completed"),
    statCompletedNote: document.querySelector("#stat-completed-note"),
    statHigh: document.querySelector("#stat-high"),
    statHighNote: document.querySelector("#stat-high-note"),
    statCards: Array.from(document.querySelectorAll("[data-stat-filter]")),
    countAll: document.querySelector("#count-all"),
    countActive: document.querySelector("#count-active"),
    countDue: document.querySelector("#count-due"),
    countHigh: document.querySelector("#count-high"),
    countCompleted: document.querySelector("#count-completed"),
    sideNav: document.querySelector(".side-nav"),
    navItems: Array.from(document.querySelectorAll(".nav-item")),
    quickAddForm: document.querySelector("#quick-add-form"),
    quickTitle: document.querySelector("#quick-title"),
    quickPriority: document.querySelector("#quick-priority"),
    quickDue: document.querySelector("#quick-due"),
    quickError: document.querySelector("#quick-error"),
    search: document.querySelector("#search-input"),
    searchKbd: document.querySelector("#search-kbd"),
    clearSearch: document.querySelector("#clear-search"),
    sortSelect: document.querySelector("#sort-select"),
    sampleBanner: document.querySelector("#sample-banner"),
    removeSamples: document.querySelector("#remove-samples"),
    storageBanner: document.querySelector("#storage-banner"),
    storageMessage: document.querySelector("#storage-message"),
    todayLabel: document.querySelector("#today-label"),
    newTaskButton: document.querySelector("#new-task-button"),
    taskDialog: document.querySelector("#task-dialog"),
    taskForm: document.querySelector("#task-form"),
    taskDialogTitle: document.querySelector("#task-dialog-title"),
    taskTitle: document.querySelector("#task-title"),
    taskDescription: document.querySelector("#task-description"),
    taskPriorityRadios: Array.from(
      document.querySelectorAll('#task-form input[name="priority"]')
    ),
    taskDue: document.querySelector("#task-due"),
    titleCount: document.querySelector("#title-count"),
    descCount: document.querySelector("#desc-count"),
    titleError: document.querySelector("#title-error"),
    saveTask: document.querySelector("#save-task"),
    closeTaskDialog: document.querySelector("#close-task-dialog"),
    cancelTask: document.querySelector("#cancel-task"),
    datePresets: Array.from(document.querySelectorAll("[data-due-preset]")),
    deleteDialog: document.querySelector("#delete-dialog"),
    deleteTitle: document.querySelector("#delete-title"),
    deleteMessage: document.querySelector("#delete-message"),
    confirmDelete: document.querySelector("#confirm-delete"),
    cancelDelete: document.querySelector("#cancel-delete"),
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
  let storageReadFailed = false;
  let taskTitleTouched = false;
  let lastRenderedDay = "";
  let midnightTimer = null;
  let highlightTimer = null;
  const highlightedTaskIds = new Set();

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

  /* ── Date & ID Utilities ── */
  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function toISODate(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function addDaysISO(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return toISODate(date);
  }

  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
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

  function parseDate(value) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  function getDayDiffFromToday(value) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = parseDate(value);
    return Math.round((target - today) / 86400000);
  }

  function formatShortDate(value) {
    return parseDate(value).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  }

  function dueInfo(value, completed) {
    if (!isValidDateString(value)) return null;

    if (completed) {
      return { text: `Due ${formatShortDate(value)}`, className: "" };
    }

    const dayDiff = getDayDiffFromToday(value);

    if (dayDiff < 0) {
      const days = Math.abs(dayDiff);
      return {
        text: `Overdue by ${days} ${days === 1 ? "day" : "days"}`,
        className: "is-overdue",
      };
    }
    if (dayDiff === 0) return { text: "Due today", className: "is-today" };
    if (dayDiff === 1) return { text: "Due tomorrow", className: "is-today" };
    return { text: `Due ${formatShortDate(value)}`, className: "" };
  }

  function isHighPriority(task) {
    return task.priority === "high";
  }

  function isDueSoon(task) {
    if (task.completed || !isValidDateString(task.dueDate)) return false;
    return getDayDiffFromToday(task.dueDate) <= 0;
  }

  /* ── Data Normalization & Persistence ── */
  function normalizeTask(raw) {
    if (!raw || typeof raw !== "object") return null;

    const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 120) : "";
    if (!title) return null;

    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : makeId(),
      title,
      description:
        typeof raw.description === "string" ? raw.description.slice(0, 500) : "",
      priority: PRIORITIES.includes(raw.priority) ? raw.priority : "medium",
      dueDate:
        typeof raw.dueDate === "string" && isValidDateString(raw.dueDate)
          ? raw.dueDate
          : "",
      completed: Boolean(raw.completed),
      createdAt:
        typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString(),
      sample: Boolean(raw.sample),
    };
  }

  function createSampleTasks() {
    const now = Date.now();
    return [
      {
        id: makeId(),
        title: "Review TaskFlow layout in Light and Dark mode",
        description:
          "Check spacing, typography contrast, and the sticky navigation rail on mobile widths.",
        priority: "high",
        dueDate: addDaysISO(0),
        completed: false,
        createdAt: new Date(now).toISOString(),
        sample: true,
      },
      {
        id: makeId(),
        title: "Update Project 02 documentation",
        description:
          "Document quick-add, sorting, keyboard shortcuts, and localStorage keys in README.md.",
        priority: "medium",
        dueDate: addDaysISO(2),
        completed: false,
        createdAt: new Date(now - 60000).toISOString(),
        sample: true,
      },
      {
        id: makeId(),
        title: "Test offline localStorage persistence",
        description:
          "Add, complete, and edit a few tasks, then reload the tab to confirm everything stays saved.",
        priority: "low",
        dueDate: "",
        completed: true,
        createdAt: new Date(now - 120000).toISOString(),
        sample: true,
      },
      {
        id: makeId(),
        title: "Plan Project 03 — Expense Tracker elevation",
        description: "",
        priority: "medium",
        dueDate: addDaysISO(5),
        completed: false,
        createdAt: new Date(now - 180000).toISOString(),
        sample: true,
      },
    ];
  }

  function showStorageBanner(message) {
    if (!el.storageBanner || !el.storageMessage) return;
    el.storageMessage.textContent = message;
    el.storageBanner.hidden = false;
  }

  function hideStorageBanner() {
    if (!el.storageBanner) return;
    el.storageBanner.hidden = true;
  }

  function backupCorruptRaw(raw) {
    try {
      localStorage.setItem(BACKUP_KEY, raw);
      return true;
    } catch {
      return false;
    }
  }

  function saveTasks() {
    if (storageReadFailed) {
      return false;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
      return true;
    } catch {
      showStorageBanner(
        "TaskFlow could not save to browser storage. Your changes remain in this tab but may be lost after reloading."
      );
      return false;
    }
  }

  function parseStoredTasks(raw) {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("Stored data is not a task list.");

    const seen = new Set();
    const tasks = [];
    let droppedCount = 0;

    for (const item of parsed) {
      const task = normalizeTask(item);
      if (!task) {
        droppedCount += 1;
        continue;
      }
      if (seen.has(task.id)) task.id = makeId();
      seen.add(task.id);
      tasks.push(task);
    }

    return { tasks, droppedCount };
  }

  function loadTasks({ allowSeed = true } = {}) {
    let raw;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
      storageReadFailed = false;
    } catch {
      storageReadFailed = true;
      showStorageBanner(
        "TaskFlow could not read browser storage. You can still manage tasks in memory, and existing stored data will not be overwritten."
      );
      return [];
    }

    if (raw === null) {
      if (!allowSeed) return [];
      const samples = createSampleTasks();
      state.tasks = samples;
      saveTasks();
      return samples;
    }

    try {
      const { tasks, droppedCount } = parseStoredTasks(raw);
      if (droppedCount > 0) {
        backupCorruptRaw(raw);
        showStorageBanner(
          `Skipped ${pluralize(droppedCount, "invalid task record")} when loading storage. A raw backup was saved locally.`
        );
      } else {
        hideStorageBanner();
      }
      return tasks;
    } catch {
      const backedUp = backupCorruptRaw(raw);
      showStorageBanner(
        backedUp
          ? "Saved task data could not be read, so TaskFlow started with an empty list and saved a local backup of the raw data."
          : "Saved task data could not be read, so TaskFlow started with an empty list. New changes may overwrite corrupted storage."
      );
      return [];
    }
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && SORT_MODES.includes(parsed.sort)) {
        state.sort = parsed.sort;
      }
    } catch {
      // Ignore preference storage errors.
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ sort: state.sort }));
    } catch {
      // Ignore preference storage errors.
    }
  }

  /* ── Filtering & Sorting ── */
  function getVisibleTasks() {
    const query = state.query.toLowerCase();

    return state.tasks
      .filter((task) => {
        if (state.filter === "active" && task.completed) return false;
        if (state.filter === "completed" && !task.completed) return false;
        if (state.filter === "high" && !isHighPriority(task)) return false;
        if (state.filter === "due" && !isDueSoon(task)) return false;

        if (query) {
          const inTitle = task.title.toLowerCase().includes(query);
          const inDesc = task.description.toLowerCase().includes(query);
          if (!inTitle && !inDesc) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (state.sort === "newest") {
          return b.createdAt.localeCompare(a.createdAt);
        }

        if (state.sort === "title") {
          return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
        }

        // Keep incomplete tasks ahead of completed tasks for workflow sorts.
        if (a.completed !== b.completed) return a.completed ? 1 : -1;

        if (state.sort === "due") {
          const aDue = a.dueDate || "9999-12-31";
          const bDue = b.dueDate || "9999-12-31";
          if (aDue !== bDue) return aDue.localeCompare(bDue);
          if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) {
            return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
          }
          return b.createdAt.localeCompare(a.createdAt);
        }

        if (state.sort === "priority") {
          if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) {
            return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
          }
          return b.createdAt.localeCompare(a.createdAt);
        }

        // Smart default: incomplete → priority → earliest due date → newest
        if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) {
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        }
        const aDue = a.dueDate || "9999-12-31";
        const bDue = b.dueDate || "9999-12-31";
        if (aDue !== bDue) return aDue.localeCompare(bDue);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }

  /* ── Rendering ── */
  function pluralize(count, singular, plural = `${singular}s`) {
    return `${count} ${count === 1 ? singular : plural}`;
  }

  function updateStats() {
    const total = state.tasks.length;
    const completed = state.tasks.filter((task) => task.completed).length;
    const active = total - completed;
    const high = state.tasks.filter(isHighPriority).length;
    const highActive = state.tasks.filter((task) => isHighPriority(task) && !task.completed).length;
    const dueSoon = state.tasks.filter(isDueSoon).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    el.statTotal.textContent = String(total);
    el.statTotalNote.textContent = total === 0 ? "No tasks" : `${active} open`;

    el.statActive.textContent = String(active);
    el.statActiveNote.textContent =
      dueSoon > 0 ? `${dueSoon} due soon` : "On track";

    el.statCompleted.textContent = String(completed);
    el.statCompletedNote.textContent = `${percent}%`;

    el.statHigh.textContent = String(high);
    el.statHighNote.textContent =
      highActive > 0 ? `${highActive} open` : "All clear";

    el.countAll.textContent = String(total);
    el.countActive.textContent = String(active);
    el.countDue.textContent = String(dueSoon);
    el.countHigh.textContent = String(high);
    el.countCompleted.textContent = String(completed);

    el.progressBar.value = percent;
    el.progressBar.textContent = `${percent}%`;
    el.progressPercent.textContent = `${percent}%`;
    el.progressCaption.textContent = `${completed} of ${total} completed`;

    if (el.progressRing) {
      const circumference = 2 * Math.PI * 26;
      const offset = circumference - (percent / 100) * circumference;
      el.progressRing.style.strokeDasharray = String(circumference);
      el.progressRing.style.strokeDashoffset = String(offset);
    }

    if (el.topbarStatus) {
      el.topbarStatus.textContent =
        total === 0
          ? "Ready to plan your day"
          : active > 0
            ? `${pluralize(active, "active task")} remaining`
            : "All tasks completed";
    }

    el.clearCompletedButton.hidden = completed === 0;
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

  function updateNav() {
    for (const item of el.navItems) {
      const isActive = item.dataset.filter === state.filter;
      item.classList.toggle("is-active", isActive);
      if (isActive) {
        item.setAttribute("aria-current", "page");
      } else {
        item.removeAttribute("aria-current");
      }
    }

    for (const card of el.statCards) {
      const isSelected = card.dataset.statFilter === state.filter;
      card.classList.toggle("is-selected", isSelected);
      card.setAttribute("aria-pressed", String(isSelected));
    }
  }

  function updateListSummary(count) {
    const summary = state.query
      ? `${pluralize(count, "result")} for “${state.query}”`
      : pluralize(count, "task");
    el.listSummary.textContent = summary;
    el.listTitle.textContent = FILTER_TITLES[state.filter];
  }

  function setEmptyState() {
    const hasTasks = state.tasks.length > 0;
    let title = "No tasks yet";
    let message = "Add your first task to bring structure and calm to your day.";
    let action = "Create Task";
    let mode = "create";

    if (hasTasks && state.query) {
      title = "No matching tasks";
      message = `Nothing matched “${state.query}”. Try another keyword or clear your search.`;
      action = "Clear Search";
      mode = "clear-search";
    } else if (hasTasks) {
      if (state.filter === "active") {
        title = "All caught up";
        message = "Every task is checked off. Add a new one or review your completed list.";
      } else if (state.filter === "due") {
        title = "Nothing due right now";
        message = "You have no overdue tasks or deadlines scheduled for today.";
      } else if (state.filter === "completed") {
        title = "No completed tasks yet";
        message = "Check off a task once it is done and it will appear here.";
      } else if (state.filter === "high") {
        title = "No high-priority tasks";
        message = "Nothing requires urgent attention right now. Switch filters or add a task.";
      }
      action = "Show All Tasks";
      mode = "show-all";
    }

    el.empty.hidden = false;
    el.emptyTitle.textContent = title;
    el.emptyMessage.textContent = message;
    el.emptyAction.textContent = action;
    el.emptyAction.dataset.mode = mode;
  }

  function createTaskCard(task) {
    const listItem = document.createElement("li");
    listItem.className = "task-item";

    const card = document.createElement("article");
    const isHighlighted = highlightedTaskIds.has(task.id);
    card.className = `task-card${task.completed ? " is-completed" : ""}${isHighlighted ? " is-just-added" : ""}`;
    card.dataset.id = task.id;
    card.dataset.priority = task.priority;

    const checkLabel = document.createElement("label");
    checkLabel.className = "task-check";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.dataset.action = "toggle";
    checkbox.setAttribute(
      "aria-label",
      task.completed
        ? `Reopen “${task.title}”`
        : `Mark “${task.title}” as complete`
    );
    const checkBox = document.createElement("span");
    checkBox.className = "check-box";
    checkBox.setAttribute("aria-hidden", "true");
    checkLabel.append(checkbox, checkBox);

    const body = document.createElement("div");
    body.className = "task-body";

    const head = document.createElement("div");
    head.className = "task-head";
    const title = document.createElement("h3");
    title.className = "task-title";
    title.textContent = task.title;
    head.append(title);
    body.append(head);

    if (task.description) {
      const description = document.createElement("p");
      description.className = "task-description";
      description.textContent = task.description;
      body.append(description);
    }

    const meta = document.createElement("div");
    meta.className = "task-meta";

    const priorityItem = document.createElement("span");
    priorityItem.className = `task-meta-item priority-${task.priority}`;
    const priorityDot = document.createElement("span");
    priorityDot.className = "priority-dot";
    priorityDot.setAttribute("aria-hidden", "true");
    priorityItem.append(priorityDot, document.createTextNode(PRIORITY_LABELS[task.priority]));
    meta.append(priorityItem);

    if (task.completed) {
      const completed = document.createElement("span");
      completed.className = "task-meta-item is-completed-label";
      completed.textContent = "Completed";
      meta.append(completed);
    }

    const due = dueInfo(task.dueDate, task.completed);
    if (due) {
      const dueItem = document.createElement("time");
      dueItem.className = `task-meta-item ${due.className}`.trim();
      dueItem.dateTime = task.dueDate;
      dueItem.textContent = due.text;
      meta.append(dueItem);
    }

    if (task.sample) {
      const sampleTag = document.createElement("span");
      sampleTag.className = "task-meta-item is-sample";
      sampleTag.textContent = "Sample";
      meta.append(sampleTag);
    }

    body.append(meta);

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "task-action";
    editButton.dataset.action = "edit";
    editButton.textContent = "Edit";
    editButton.setAttribute("aria-label", `Edit “${task.title}”`);

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "task-action task-action-danger";
    deleteButton.dataset.action = "delete";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", `Delete “${task.title}”`);

    actions.append(editButton, deleteButton);
    card.append(checkLabel, body, actions);
    listItem.append(card);
    return listItem;
  }

  function renderList() {
    const visible = getVisibleTasks();
    el.list.replaceChildren();

    if (visible.length === 0) {
      setEmptyState();
    } else {
      el.empty.hidden = true;
      const fragment = document.createDocumentFragment();
      for (const task of visible) fragment.append(createTaskCard(task));
      el.list.append(fragment);
    }

    updateListSummary(visible.length);
  }

  function render() {
    updateStats();
    updateNav();
    renderList();
    el.sampleBanner.hidden = !state.tasks.some((task) => task.sample);
  }

  function markTasksHighlighted(ids) {
    highlightedTaskIds.clear();
    for (const id of ids) highlightedTaskIds.add(id);
    window.clearTimeout(highlightTimer);
    highlightTimer = window.setTimeout(() => {
      highlightedTaskIds.clear();
    }, 950);
  }

  function taskMatchesCurrentView(task) {
    if (state.filter === "active" && task.completed) return false;
    if (state.filter === "completed" && !task.completed) return false;
    if (state.filter === "high" && !isHighPriority(task)) return false;
    if (state.filter === "due" && !isDueSoon(task)) return false;

    if (state.query) {
      const query = state.query.toLowerCase();
      const inTitle = task.title.toLowerCase().includes(query);
      const inDesc = task.description.toLowerCase().includes(query);
      if (!inTitle && !inDesc) return false;
    }
    return true;
  }

  function ensureTaskVisible(task) {
    if (taskMatchesCurrentView(task)) return false;
    let adjusted = false;
    if (state.filter !== "all") {
      state.filter = "all";
      adjusted = true;
    }
    if (state.query && !taskMatchesCurrentView(task)) {
      state.query = "";
      el.search.value = "";
      syncSearchControls();
      adjusted = true;
    }
    return adjusted;
  }

  /* ── Accessible Top-Layer Popover Toast Notifications (pause on hover/focus + Undo) ── */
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

  function announceStatus(message, hasActions = false) {
    const text = hasActions ? `${message} Actions available.` : message;
    if (typeof document.ariaNotify === "function") {
      document.ariaNotify(text);
      return;
    }
    if (!el.liveAnnouncer) return;
    el.liveAnnouncer.textContent = "";
    window.requestAnimationFrame(() => {
      el.liveAnnouncer.textContent = text;
    });
  }

  function scheduleToastHide() {
    window.clearTimeout(toastTimer);
    if (toastPaused || !isToastOpen()) return;
    toastTimer = window.setTimeout(() => {
      if (el.toast.contains(document.activeElement)) return;
      hideToast(false);
    }, toastDuration);
  }

  function hideToast(restoreFocus = false) {
    window.clearTimeout(toastTimer);
    const wasFocusedInside = el.toast.contains(document.activeElement);
    closeToastPopover();
    el.toastUndo.hidden = true;

    if (restoreFocus && wasFocusedInside && toastPriorFocus && document.contains(toastPriorFocus)) {
      toastPriorFocus.focus();
    }
  }

  function showToast(message, options = {}) {
    if (el.taskDialog.open || el.deleteDialog.open) return;
    const { undoable = false, duration = undoable ? 6000 : 3200 } = options;
    toastPriorFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    toastDuration = duration;
    toastPaused = false;

    el.toastMessage.textContent = message;
    el.toastUndo.hidden = !undoable;
    openToastPopover();

    announceStatus(message, undoable);
    scheduleToastHide();
  }

  function handleUndoDelete() {
    if (!state.lastDeleted || !Array.isArray(state.lastDeleted.tasks)) return;

    const existingIds = new Set(state.tasks.map((task) => task.id));
    const toRestore = state.lastDeleted.tasks.filter((task) => !existingIds.has(task.id));
    if (toRestore.length === 0) {
      state.lastDeleted = null;
      hideToast(true);
      return;
    }

    state.tasks.push(...toRestore);
    markTasksHighlighted(toRestore.map((task) => task.id));
    const count = toRestore.length;
    state.lastDeleted = null;
    saveTasks();
    render();
    showToast(count === 1 ? "Task restored." : `${count} tasks restored.`);
  }

  /* ── Native Dialog Top-Layer Exit & Light-Dismiss Fallbacks ── */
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
      const animations = typeof dialog.getAnimations === "function"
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

  /* ── Task Helpers & Form State ── */
  function findTask(id) {
    return state.tasks.find((task) => task.id === id) || null;
  }

  function findTaskCard(id) {
    return el.list.querySelector(`.task-card[data-id="${CSS.escape(id)}"]`);
  }

  function focusTaskAction(id, action) {
    const card = findTaskCard(id);
    if (!card) return;
    const button = card.querySelector(`button[data-action="${action}"]`);
    if (button) button.focus();
  }

  function setTitleError(message) {
    el.titleError.textContent = message;
    el.taskTitle.setAttribute("aria-invalid", "true");
    el.taskTitle.focus();
  }

  function clearTitleError() {
    el.titleError.textContent = "";
    el.taskTitle.removeAttribute("aria-invalid");
  }

  function setQuickError(message) {
    el.quickError.textContent = message;
    el.quickError.hidden = false;
    el.quickTitle.setAttribute("aria-invalid", "true");
    el.quickTitle.focus();
  }

  function clearQuickError() {
    el.quickError.textContent = "";
    el.quickError.hidden = true;
    el.quickTitle.removeAttribute("aria-invalid");
  }

  function updateModalCounters() {
    el.titleCount.textContent = String(el.taskTitle.value.length);
    el.descCount.textContent = String(el.taskDescription.value.length);
  }

  function getSelectedModalPriority() {
    const checked = el.taskPriorityRadios.find((radio) => radio.checked);
    return checked && PRIORITIES.includes(checked.value) ? checked.value : "medium";
  }

  function setSelectedModalPriority(value) {
    const target = PRIORITIES.includes(value) ? value : "medium";
    for (const radio of el.taskPriorityRadios) {
      radio.checked = radio.value === target;
    }
  }

  function syncPresetChips() {
    const current = el.taskDue.value;
    const today = addDaysISO(0);
    const tomorrow = addDaysISO(1);
    const nextWeek = addDaysISO(7);

    for (const chip of el.datePresets) {
      const preset = chip.dataset.duePreset;
      if (preset === "clear") {
        chip.hidden = !current;
        continue;
      }
      const isMatch =
        (preset === "today" && current === today) ||
        (preset === "tomorrow" && current === tomorrow) ||
        (preset === "next-week" && current === nextWeek);
      chip.classList.toggle("is-active", isMatch);
      chip.setAttribute("aria-pressed", String(isMatch));
    }
  }

  function applyDuePreset(preset) {
    if (preset === "today") el.taskDue.value = addDaysISO(0);
    else if (preset === "tomorrow") el.taskDue.value = addDaysISO(1);
    else if (preset === "next-week") el.taskDue.value = addDaysISO(7);
    else el.taskDue.value = "";
    syncPresetChips();
  }

  function openTaskDialog(task = null) {
    state.editingId = task ? task.id : null;
    taskTitleTouched = false;
    el.taskForm.reset();
    clearTitleError();

    el.taskTitle.value = task ? task.title : "";
    el.taskDescription.value = task ? task.description : "";
    setSelectedModalPriority(task ? task.priority : "medium");
    el.taskDue.value = task ? task.dueDate : "";
    updateModalCounters();
    syncPresetChips();

    el.taskDialogTitle.textContent = task ? "Edit Task" : "New Task";
    el.saveTask.textContent = task ? "Save Changes" : "Add Task";

    el.taskDialog.removeAttribute("data-closing");
    el.taskDialog.showModal();
    window.requestAnimationFrame(() => el.taskTitle.focus());
  }

  function openDeleteDialog(title, message, confirmLabel) {
    el.deleteTitle.textContent = title;
    el.deleteMessage.textContent = message;
    el.confirmDelete.textContent = confirmLabel;
    el.deleteDialog.removeAttribute("data-closing");
    el.deleteDialog.showModal();
    el.cancelDelete.focus();
  }

  function requestDelete(task) {
    state.pendingDelete = { type: "task", id: task.id };
    openDeleteDialog(
      "Delete this task?",
      `“${task.title}” will be removed from your list. You can undo right after deleting.`,
      "Delete Task"
    );
  }

  function requestClearCompleted() {
    const count = state.tasks.filter((task) => task.completed).length;
    if (count === 0) return;

    state.pendingDelete = { type: "completed" };
    openDeleteDialog(
      "Clear completed tasks?",
      `This will remove ${pluralize(count, "completed task")}. You can undo right after clearing.`,
      "Clear Completed"
    );
  }

  function requestRemoveSamples() {
    const count = state.tasks.filter((task) => task.sample).length;
    if (count === 0) return;

    state.pendingDelete = { type: "samples" };
    openDeleteDialog(
      "Remove sample tasks?",
      `This will remove ${pluralize(count, "sample task")}. Any tasks you created remain untouched.`,
      "Remove Samples"
    );
  }

  async function handleConfirmDelete() {
    const pending = state.pendingDelete;
    if (!pending) return;

    let toastText = "";
    let undoable = false;

    if (pending.type === "task") {
      const removed = findTask(pending.id);
      if (removed) {
        state.lastDeleted = { tasks: [{ ...removed }] };
        state.tasks = state.tasks.filter((task) => task.id !== pending.id);
        toastText = "Task deleted.";
        undoable = true;
      }
    } else if (pending.type === "completed") {
      const removed = state.tasks.filter((task) => task.completed).map((t) => ({ ...t }));
      if (removed.length > 0) {
        state.lastDeleted = { tasks: removed };
        state.tasks = state.tasks.filter((task) => !task.completed);
        toastText = `Cleared ${pluralize(removed.length, "completed task")}.`;
        undoable = true;
      }
    } else {
      state.tasks = state.tasks.filter((task) => !task.sample);
      state.lastDeleted = null;
      toastText = "Sample tasks removed.";
    }

    state.pendingDelete = null;
    await closeDialog(el.deleteDialog);
    saveTasks();
    render();
    el.newTaskButton.focus();
    if (toastText) showToast(toastText, { undoable });
  }

  /* ── Search, Filter & Sort Handlers ── */
  function syncSearchControls() {
    const hasQuery = state.query.length > 0;
    el.clearSearch.hidden = !hasQuery;
    if (el.searchKbd) el.searchKbd.hidden = hasQuery;
  }

  function handleSearchInput() {
    state.query = el.search.value.trim();
    syncSearchControls();
    renderList();
  }

  function clearSearch() {
    el.search.value = "";
    state.query = "";
    syncSearchControls();
    renderList();
    el.search.focus();
  }

  function setFilter(filter) {
    if (!FILTER_TITLES[filter]) return;
    state.filter = filter;
    updateNav();
    renderList();

    const activeNav = el.navItems.find((item) => item.dataset.filter === filter);
    if (activeNav && el.sideNav && el.sideNav.scrollWidth > el.sideNav.clientWidth + 2) {
      activeNav.scrollIntoView({
        behavior: prefersReducedMotion.matches ? "auto" : "smooth",
        block: "nearest",
        inline: "nearest",
      });
    }
  }

  function setSort(sortMode) {
    if (!SORT_MODES.includes(sortMode)) return;
    state.sort = sortMode;
    savePrefs();
    renderList();
  }

  /* ── Form Submissions ── */
  function handleQuickAddSubmit(event) {
    event.preventDefault();

    const title = el.quickTitle.value.trim();
    if (!title) {
      setQuickError("Enter a task title before adding.");
      return;
    }
    if (title.length > 120) {
      setQuickError("Title must be 120 characters or fewer.");
      return;
    }

    clearQuickError();
    const priority = PRIORITIES.includes(el.quickPriority.value)
      ? el.quickPriority.value
      : "medium";
    const dueDate = isValidDateString(el.quickDue.value) ? el.quickDue.value : "";

    const task = {
      id: makeId(),
      title,
      description: "",
      priority,
      dueDate,
      completed: false,
      createdAt: new Date().toISOString(),
      sample: false,
    };

    state.tasks.push(task);
    markTasksHighlighted([task.id]);
    const switchedView = ensureTaskVisible(task);

    el.quickTitle.value = "";
    el.quickDue.value = "";
    el.quickPriority.value = "medium";

    saveTasks();
    render();
    showToast(switchedView ? "Task added — showing All Tasks." : "Task added.");
  }

  async function handleFormSubmit(event) {
    event.preventDefault();

    const title = el.taskTitle.value.trim();
    if (!title) {
      setTitleError("Enter a task title before saving.");
      return;
    }
    if (title.length > 120) {
      setTitleError("Title must be 120 characters or fewer.");
      return;
    }

    const description = el.taskDescription.value.trim().slice(0, 500);
    const priority = getSelectedModalPriority();
    const dueDate = isValidDateString(el.taskDue.value) ? el.taskDue.value : "";

    if (state.editingId) {
      const task = findTask(state.editingId);
      if (!task) {
        await closeDialog(el.taskDialog);
        render();
        showToast("That task no longer exists.");
        return;
      }
      task.title = title;
      task.description = description;
      task.priority = priority;
      task.dueDate = dueDate;
      saveTasks();
      await closeDialog(el.taskDialog);
      render();
      focusTaskAction(task.id, "edit");
      showToast("Changes saved.");
      return;
    }

    const task = {
      id: makeId(),
      title,
      description,
      priority,
      dueDate,
      completed: false,
      createdAt: new Date().toISOString(),
      sample: false,
    };

    state.tasks.push(task);
    markTasksHighlighted([task.id]);
    const switchedView = ensureTaskVisible(task);
    saveTasks();
    await closeDialog(el.taskDialog);
    render();
    showToast(switchedView ? "Task added — showing All Tasks." : "Task added.");
  }

  /* ── Global Keyboard Shortcuts ── */
  function isEditableTarget(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
  }

  function handleGlobalKeydown(event) {
    if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    if (el.taskDialog.open || el.deleteDialog.open) return;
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

    if (el.taskDialog.open || el.deleteDialog.open) return;
    if (isEditableTarget(event.target)) return;

    if (action === "new" && (event.key === "n" || event.key === "N")) {
      openTaskDialog();
    } else if (action === "search" && event.key === "/") {
      el.search.focus();
      el.search.select();
    }
  }

  /* ── Event Binding ── */
  function bindEvents() {
    bindThemeToggle();

    el.newTaskButton.addEventListener("click", () => openTaskDialog());
    el.quickAddForm.addEventListener("submit", handleQuickAddSubmit);
    el.quickTitle.addEventListener("input", () => {
      if (el.quickTitle.value.trim()) clearQuickError();
    });

    for (const item of el.navItems) {
      item.addEventListener("click", () => setFilter(item.dataset.filter));
    }

    for (const card of el.statCards) {
      card.addEventListener("click", () => setFilter(card.dataset.statFilter));
    }

    el.sortSelect.addEventListener("change", () => setSort(el.sortSelect.value));
    el.clearCompletedButton.addEventListener("click", requestClearCompleted);

    el.search.addEventListener("input", handleSearchInput);
    el.clearSearch.addEventListener("click", clearSearch);
    el.search.addEventListener("keydown", (event) => {
      if (event.isComposing) return;
      if (event.key === "Escape" && state.query) {
        event.preventDefault();
        clearSearch();
      }
    });

    el.list.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-action]");
      if (!button) return;
      const card = button.closest(".task-card");
      if (!card) return;
      const task = findTask(card.dataset.id);
      if (!task) return;

      if (button.dataset.action === "edit") openTaskDialog(task);
      if (button.dataset.action === "delete") requestDelete(task);
    });

    el.list.addEventListener("change", (event) => {
      const checkbox = event.target.closest('input[type="checkbox"][data-action="toggle"]');
      if (!checkbox) return;
      const card = checkbox.closest(".task-card");
      if (!card) return;
      const task = findTask(card.dataset.id);
      if (!task) return;

      task.completed = checkbox.checked;
      saveTasks();
      render();
      const newCard = findTaskCard(task.id);
      const newCheckbox = newCard
        ? newCard.querySelector('input[type="checkbox"][data-action="toggle"]')
        : null;
      if (newCheckbox) {
        newCheckbox.focus();
      } else {
        el.newTaskButton.focus();
      }
      showToast(task.completed ? "Task marked complete." : "Task reopened.");
    });

    el.taskForm.addEventListener("submit", handleFormSubmit);
    el.taskTitle.addEventListener("input", () => {
      taskTitleTouched = true;
      updateModalCounters();
      if (el.taskTitle.value.trim()) clearTitleError();
    });
    el.taskTitle.addEventListener("blur", () => {
      if (taskTitleTouched && !el.taskTitle.value.trim()) {
        el.titleError.textContent = "Enter a task title before saving.";
        el.taskTitle.setAttribute("aria-invalid", "true");
      }
    });
    el.taskDescription.addEventListener("input", updateModalCounters);
    el.taskDue.addEventListener("input", syncPresetChips);

    for (const chip of el.datePresets) {
      chip.addEventListener("click", () => applyDuePreset(chip.dataset.duePreset));
    }

    el.closeTaskDialog.addEventListener("click", () => closeDialog(el.taskDialog));
    el.cancelTask.addEventListener("click", () => closeDialog(el.taskDialog));

    el.taskDialog.addEventListener("cancel", (event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        closeDialog(el.taskDialog);
      }
    });

    el.taskDialog.addEventListener("close", () => {
      state.editingId = null;
      el.taskDialog.returnValue = "";
    });

    el.removeSamples.addEventListener("click", requestRemoveSamples);
    el.cancelDelete.addEventListener("click", () => closeDialog(el.deleteDialog));
    el.confirmDelete.addEventListener("click", handleConfirmDelete);

    el.deleteDialog.addEventListener("cancel", (event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        closeDialog(el.deleteDialog);
      }
    });

    el.deleteDialog.addEventListener("close", () => {
      state.pendingDelete = null;
      el.deleteDialog.returnValue = "";
    });

    installLightDismissFallback(el.taskDialog);
    installLightDismissFallback(el.deleteDialog);

    el.toastUndo.addEventListener("click", handleUndoDelete);
    el.toastDismiss.addEventListener("click", () => hideToast(true));

    if (supportsPopover) {
      el.toast.addEventListener("toggle", (event) => {
        if (event.newState === "closed") {
          window.clearTimeout(toastTimer);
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
      scheduleToastHide();
    });
    el.toast.addEventListener("focusin", () => {
      toastPaused = true;
      window.clearTimeout(toastTimer);
    });
    el.toast.addEventListener("focusout", () => {
      if (!el.toast.contains(document.activeElement)) {
        toastPaused = false;
        scheduleToastHide();
      }
    });

    if (el.sideNav) {
      el.sideNav.addEventListener("scroll", updateNavOverflow, { passive: true });
    }
    window.addEventListener("resize", updateNavOverflow, { passive: true });

    window.addEventListener("storage", (event) => {
      if (event.key === STORAGE_KEY) {
        state.tasks = loadTasks({ allowSeed: false });
        render();
      } else if (event.key === PREFS_KEY) {
        loadPrefs();
        el.sortSelect.value = state.sort;
        renderList();
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshDateRollover();
    });

    el.emptyAction.addEventListener("click", () => {
      const mode = el.emptyAction.dataset.mode;
      if (mode === "clear-search") {
        clearSearch();
      } else if (mode === "show-all") {
        setFilter("all");
      } else {
        openTaskDialog();
      }
    });

    document.addEventListener("keydown", handleGlobalKeydown);
    document.addEventListener("keyup", handleGlobalKeyup);
    window.addEventListener("blur", () => {
      pendingShortcut = null;
    });
  }

  function setTodayLabel() {
    const now = new Date();
    lastRenderedDay = toISODate(now);
    el.todayLabel.textContent = now.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  }

  function refreshDateRollover() {
    const currentDay = toISODate(new Date());
    if (currentDay !== lastRenderedDay) {
      setTodayLabel();
      render();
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

  function init() {
    setTodayLabel();
    scheduleMidnightRefresh();
    loadPrefs();
    el.sortSelect.value = state.sort;
    state.tasks = loadTasks();
    syncSearchControls();
    bindEvents();
    render();
    updateNavOverflow();
  }

  init();
})();
