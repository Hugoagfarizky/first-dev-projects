import {
  addDays,
  compareDateKeys,
  daysInMonth,
  formatDate,
  formatLongDate,
  formatMonthYear,
  getGreeting,
  msUntilNextMidnight,
  parseDateKey,
  shiftMonth,
  todayKey,
} from "./dates.js";
import {
  addHabit,
  archiveHabit,
  canCheckIn,
  deleteHabit,
  filterHabits,
  getActiveHabits,
  getArchivedHabits,
  getHabitById,
  hasHabitFilters,
  isScheduledOn,
  reactivateHabit,
  sortTodayHabits,
  STARTER_TEMPLATES,
  updateHabit,
} from "./habits.js";
import {
  countAllCheckins,
  isCheckedIn,
  removeHabitCheckins,
  setCheckin,
  toggleCheckin,
} from "./checkins.js";
import {
  getHabitProgress,
  getOverallStats,
  getSevenDayActivity,
  getStreaks,
  getTodaySummary,
} from "./stats.js";
import { getDayDetails, getMonthDays } from "./calendar.js";
import {
  createExportPayload,
  loadData,
  parseImportPayload,
  saveData,
  STORAGE_KEY,
} from "./storage.js";
import {
  announceStatus,
  clearFormErrors,
  closeAllMenus,
  configureConfirmDialog,
  hideStorageNotice,
  hideToast,
  linkFieldError,
  pauseToastTimer,
  populateHabitForm,
  readHabitForm,
  renderCalendar,
  renderDashboard,
  renderDataSummary,
  renderHabits,
  renderSaveState,
  renderStats,
  resumeToastTimer,
  showFormErrors,
  showStorageNotice,
  showToast,
  syncFrequencyFields,
  triggerToastUndo,
  updateCharCounters,
} from "./ui.js";

const byId = (id) => document.getElementById(id);
const VALID_VIEWS = new Set(["dashboard", "habits", "calendar", "stats"]);
const VIEW_BY_DIGIT = Object.freeze({
  "1": "dashboard",
  "2": "habits",
  "3": "calendar",
  "4": "stats",
});

const DAY_PRESETS = Object.freeze({
  weekdays: [1, 2, 3, 4, 5],
  weekend: [6, 0],
  mwf: [1, 3, 5],
});

const dom = {
  navLinks: [...document.querySelectorAll("[data-nav]")],
  views: {
    dashboard: byId("view-dashboard"),
    habits: byId("view-habits"),
    calendar: byId("view-calendar"),
    stats: byId("view-stats"),
  },
  viewHeadings: {
    dashboard: byId("dashboard-title"),
    habits: byId("habits-title"),
    calendar: byId("calendar-title"),
    stats: byId("stats-title"),
  },
  save: {
    root: byId("save-state"),
    text: byId("save-state-text"),
  },
  newHabitButton: byId("new-habit-button"),
  openDataButton: byId("open-data-button"),
  openShortcutsButton: byId("open-shortcuts-button"),
  announcer: byId("sr-announcer"),
  storage: {
    root: byId("storage-banner"),
    message: byId("storage-banner-message"),
    download: byId("storage-download-button"),
    reset: byId("storage-reset-button"),
  },
  dashboard: {
    greeting: byId("greeting"),
    todayLabel: byId("today-label"),
    ringCard: byId("daily-ring-card"),
    ring: byId("today-ring"),
    ringCircle: byId("today-ring-circle"),
    meterFill: byId("today-meter-fill"),
    percent: byId("today-percent"),
    ringCaption: byId("today-ring-caption"),
    ringDetail: byId("today-ring-detail"),
    statActive: byId("stat-active"),
    statActiveNote: byId("stat-active-note"),
    statDone: byId("stat-done"),
    statDoneNote: byId("stat-done-note"),
    statStreak: byId("stat-streak"),
    statStreakNote: byId("stat-streak-note"),
    statWeek: byId("stat-week"),
    statWeekNote: byId("stat-week-note"),
    quickAddForm: byId("dashboard-quick-add"),
    quickAddInput: byId("quick-add-input"),
    quickAddSession: byId("quick-add-session"),
    quickAddSubmit: byId("quick-add-submit"),
    quickAddDetail: byId("quick-add-detail"),
    todayToolbar: byId("today-toolbar"),
    todayFilterButtons: [...document.querySelectorAll("[data-today-filter]")],
    todaySort: byId("today-sort"),
    todayList: byId("today-list"),
    todayEmpty: byId("today-empty"),
    todayEmptyTitle: byId("today-empty-title"),
    todayEmptyCopy: byId("today-empty-copy"),
    todayEmptyButton: byId("today-empty-button"),
    starterTemplates: byId("starter-templates"),
    todayScheduledLabel: byId("today-scheduled-label"),
    weekChart: byId("week-chart"),
    weekSummary: byId("week-summary"),
  },
  habits: {
    search: byId("habits-search"),
    clearSearch: byId("clear-habit-search"),
    category: byId("habits-category"),
    time: byId("habits-time"),
    sort: byId("habits-sort"),
    statusButtons: [...document.querySelectorAll("[data-status-filter]")],
    clearFilters: byId("clear-habit-filters"),
    summary: byId("habits-summary"),
    list: byId("habits-list"),
    empty: byId("habits-empty"),
    emptyTitle: byId("habits-empty-title"),
    emptyCopy: byId("habits-empty-copy"),
    emptyCreate: byId("habits-empty-create"),
    emptyClear: byId("habits-empty-clear"),
  },
  calendar: {
    monthLabel: byId("calendar-month-label"),
    habitFilter: byId("calendar-habit-filter"),
    prev: byId("calendar-prev"),
    next: byId("calendar-next"),
    today: byId("calendar-today"),
    grid: byId("calendar-grid"),
    selectedLabel: byId("selected-date-label"),
    selectedSummary: byId("selected-date-summary"),
    checkAll: byId("day-check-all"),
    dayList: byId("day-habits"),
    dayEmpty: byId("day-empty"),
    dayEmptyCopy: byId("day-empty-copy"),
  },
  stats: {
    totalCheckins: byId("stats-total-checkins"),
    week: byId("stats-week"),
    weekNote: byId("stats-week-note"),
    month: byId("stats-month"),
    monthNote: byId("stats-month-note"),
    bestStreak: byId("stats-best-streak"),
    bestStreakNote: byId("stats-best-streak-note"),
    heatmap: byId("stats-heatmap"),
    heatmapSummary: byId("heatmap-summary"),
    weekCaption: byId("stats-week-caption"),
    weekChart: byId("stats-week-chart"),
    weekSummary: byId("stats-week-summary"),
    bestNumber: byId("stats-best-number"),
    bestName: byId("stats-best-name"),
    bestDetail: byId("stats-best-detail"),
    weekdayBars: byId("stats-weekday-bars"),
    weekdayBest: byId("stats-weekday-best"),
    categoryList: byId("stats-category-list"),
    progressSort: byId("stats-progress-sort"),
    progressList: byId("stats-progress-list"),
    empty: byId("stats-empty"),
  },
  form: {
    dialog: byId("habit-dialog"),
    form: byId("habit-form"),
    id: byId("habit-id"),
    name: byId("habit-name"),
    nameCount: byId("habit-name-count"),
    nameError: byId("habit-name-error"),
    category: byId("habit-category"),
    categoryError: byId("habit-category-error"),
    time: byId("habit-time"),
    timeError: byId("habit-time-error"),
    colorField: document.querySelector(".color-field"),
    colors: [...document.querySelectorAll('input[name="color"]')],
    colorError: byId("habit-color-error"),
    frequencyField: document.querySelector(".frequency-field"),
    frequencyRadios: [...document.querySelectorAll('input[name="frequency"]')],
    frequencyError: byId("habit-frequency-error"),
    daysField: byId("habit-days-group"),
    daysError: byId("habit-days-error"),
    dayCheckboxes: [...document.querySelectorAll('input[name="days"]')],
    dayPresets: [...document.querySelectorAll("[data-day-preset]")],
    description: byId("habit-description"),
    descriptionCount: byId("habit-description-count"),
    descriptionError: byId("habit-description-error"),
    formError: byId("habit-form-error"),
    title: byId("habit-dialog-title"),
    subtitle: byId("habit-dialog-subtitle"),
    submitLabel: byId("habit-submit-label"),
    created: byId("habit-created"),
    submit: byId("habit-submit"),
  },
  confirm: {
    dialog: byId("confirm-dialog"),
    title: byId("confirm-title"),
    message: byId("confirm-message"),
    action: byId("confirm-action"),
    cancel: byId("confirm-cancel"),
    iconUse: byId("confirm-icon-use"),
  },
  data: {
    dialog: byId("data-dialog"),
    activeCount: byId("data-active-count"),
    archivedCount: byId("data-archived-count"),
    checkinCount: byId("data-checkin-count"),
    exportButton: byId("export-json-button"),
    importInput: byId("import-json-input"),
    importTrigger: byId("import-json-trigger"),
    importError: byId("import-error"),
  },
  shortcuts: {
    dialog: byId("shortcuts-dialog"),
  },
  toast: {
    root: byId("toast"),
    message: byId("toast-message"),
    undo: byId("toast-undo"),
    close: byId("toast-close"),
  },
};

const state = {
  habits: [],
  checkins: {},
  view: "dashboard",
  todayView: { filter: "all", sort: "timeOfDay" },
  filters: { query: "", category: "all", timeOfDay: "all", status: "active", sort: "created" },
  calendar: {
    year: new Date().getFullYear(),
    monthIndex: new Date().getMonth(),
    selectedDate: todayKey(),
    habitFilter: "all",
  },
  stats: { progressSort: "percent-desc" },
  today: todayKey(),
  editingId: null,
  dialogTrigger: null,
  restoreDialogFocus: true,
  confirmAction: null,
  confirmTrigger: null,
  utilityTrigger: null,
  storageStatus: "empty",
  storageLocked: false,
  storageRaw: "",
  saveStatus: "idle",
  saveError: "",
  notice: null,
};

let midnightTimer = null;
let supportsDisplayTransition;

function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay());
}

async function closeTopLayerDialog(dialog) {
  if (!dialog?.open || dialog.hasAttribute("data-closing")) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute("data-closing", "");
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((animation) => animation.finished)),
        new Promise((resolve) => window.setTimeout(resolve, 400)),
      ]);
    }
    if (!dialog.hasAttribute("data-closing")) return;
    dialog.removeAttribute("data-closing");
  }
  if (dialog.open) dialog.close();
}

function attachLightDismissFallback(dialog) {
  if ("closedBy" in HTMLDialogElement.prototype) return;
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (inside) return;
    closeTopLayerDialog(dialog);
  });
}

function cloneSnapshot() {
  return {
    habits: structuredClone(state.habits),
    checkins: structuredClone(state.checkins),
  };
}

function getViewFromHash() {
  const value = window.location.hash.replace(/^#/, "");
  return VALID_VIEWS.has(value) ? value : "dashboard";
}

function applyViewDOM(view, { updateHash = true, scroll = true } = {}) {
  state.view = view;
  for (const [name, section] of Object.entries(dom.views)) {
    section.hidden = name !== view;
  }
  for (const link of dom.navLinks) {
    const active = link.dataset.nav === view;
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (updateHash && window.location.hash !== `#${view}`) {
    window.location.hash = view;
  }
  if (scroll) window.scrollTo({ top: 0, behavior: "auto" });
}

function setView(view, { updateHash = true, scroll = true, animate = false, focusHeading = false } = {}) {
  if (!VALID_VIEWS.has(view)) view = "dashboard";
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  const finish = () => {
    if (focusHeading) {
      dom.viewHeadings[view]?.focus({ preventScroll: true });
    }
  };

  if (animate && !reducedMotion && typeof document.startViewTransition === "function") {
    const transition = document.startViewTransition(() => {
      applyViewDOM(view, { updateHash, scroll });
    });
    transition.ready?.catch(() => {});
    transition.updateCallbackDone?.catch(() => {});
    transition.finished.catch(() => {}).finally(finish);
    return;
  }

  applyViewDOM(view, { updateHash, scroll });
  finish();
}

function resolveReturnFocus(trigger, habitId) {
  if (!trigger) return dom.newHabitButton;
  const card = habitId ? sectorCardForHabit(habitId) : trigger.closest("[data-habit-id]");
  const preferred = card?.querySelector(".habit-card-title-button, .habit-title");
  return preferred || trigger;
}

function sectorCardForHabit(habitId) {
  return [...document.querySelectorAll("[data-habit-id]")].find(
    (node) =>
      node.dataset.habitId === habitId &&
      !node.closest("[hidden]") &&
      node.getClientRects().length > 0,
  );
}

function focusConnected(node) {
  if (
    node &&
    node.isConnected &&
    !node.closest("[hidden]") &&
    node.getClientRects().length > 0
  ) {
    node.focus({ preventScroll: true });
    return true;
  }
  return false;
}

function findHabitAction(habitId, action) {
  return [...document.querySelectorAll(`[data-action="${action}"]`)].find(
    (node) =>
      node.dataset.habitId === habitId &&
      !node.closest("[hidden]") &&
      node.getClientRects().length > 0 &&
      !node.disabled,
  );
}

function focusHabitAction(habitId, action = "edit-habit") {
  let candidate = findHabitAction(habitId, action);
  if (!candidate && action !== "edit-habit") {
    candidate = findHabitAction(habitId, "edit-habit");
  }
  if (candidate) {
    candidate.focus({ preventScroll: true });
    return true;
  }
  return focusConnected(dom.newHabitButton);
}

function focusCheckButton(habitId, dateKey) {
  const candidate = [...document.querySelectorAll('[data-action="toggle-checkin"]')].find(
    (node) =>
      node.dataset.habitId === habitId &&
      node.dataset.date === dateKey &&
      !node.closest("[hidden]") &&
      node.getClientRects().length > 0 &&
      !node.disabled,
  );
  if (candidate) {
    candidate.focus({ preventScroll: true });
    return true;
  }
  return false;
}

function focusSelectedCalendarDay() {
  const selected = dom.calendar.grid.querySelector(
    `[data-date="${state.calendar.selectedDate}"]`,
  );
  selected?.focus({ preventScroll: true });
}

function showNotice(notice) {
  state.notice = notice;
  if (!notice) {
    hideStorageNotice(dom.storage);
    return;
  }
  showStorageNotice(dom.storage, notice);
}

function setSaveError(message) {
  state.saveError = message;
  showNotice({
    message: `${message} Perubahan tetap ada di tab ini, tetapi akan hilang jika halaman dimuat ulang.`,
    canDownload: false,
    canReset: false,
  });
}

function applyLoadResult(result) {
  state.habits = result.habits;
  state.checkins = result.checkins;
  state.storageStatus = result.status;
  state.storageLocked = result.status === "corrupt";
  state.storageRaw = result.raw || "";
  state.saveStatus = result.status === "ready" ? "saved" : "idle";
  state.saveError = "";
  state.today = todayKey();

  if (result.status === "corrupt") {
    showNotice({
      message: `${result.message} Unduh data mentah jika ingin menyimpannya, lalu reset setelah yakin.`,
      canDownload: Boolean(result.raw),
      canReset: true,
    });
  } else if (result.status === "partial") {
    showNotice({
      message: `${result.message} Perubahan berikutnya akan menyimpan data valid yang terlihat.`,
      canDownload: Boolean(result.raw),
      canReset: false,
    });
  } else if (result.status === "unavailable") {
    showNotice({
      message: result.message,
      canDownload: false,
      canReset: false,
    });
  } else {
    showNotice(null);
  }
}

function getSavePresentation() {
  if (state.saveError) return { state: "error", text: "Tidak tersimpan" };
  if (state.storageStatus === "corrupt") return { state: "locked", text: "Terkunci" };
  if (state.storageStatus === "unavailable") {
    return { state: "unavailable", text: "Tidak tersedia" };
  }
  if (state.storageStatus === "partial") return { state: "warning", text: "Perlu perhatian" };
  if (state.saveStatus === "saved") return { state: "saved", text: "Tersimpan" };
  return { state: "idle", text: "Siap" };
}

function renderPersistenceState() {
  const presentation = getSavePresentation();
  renderSaveState(dom.save, presentation.state, presentation.text);
  dom.newHabitButton.disabled = state.storageLocked;
  if (dom.dashboard.quickAddSubmit) {
    dom.dashboard.quickAddSubmit.disabled = state.storageLocked;
  }
}

function toast(message, tone = "success", { onUndo = null } = {}) {
  showToast(dom.toast, message, tone, { onUndo, announcer: dom.announcer });
}

function persist(successMessage = "", { onUndo = null } = {}) {
  if (state.storageLocked) {
    toast("Data lokal terkunci. Reset data melalui banner penyimpanan.", "error");
    dom.storage.root.scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  }

  const result = saveData({ habits: state.habits, checkins: state.checkins });
  if (!result.ok) {
    state.saveStatus = "error";
    setSaveError(result.message);
    renderPersistenceState();
    toast(result.message, "error");
    return false;
  }

  state.saveStatus = "saved";
  state.saveError = "";
  state.storageStatus = "ready";
  state.storageRaw = "";
  showNotice(null);
  renderPersistenceState();
  if (successMessage) toast(successMessage, "success", { onUndo });
  return true;
}

function restoreSnapshot(snapshot, restoredMessage) {
  state.habits = snapshot.habits;
  state.checkins = snapshot.checkins;
  persist(restoredMessage);
  renderAll();
}

function renderAll() {
  state.today = todayKey();
  const active = getActiveHabits(state.habits);
  const summary = getTodaySummary(state.habits, state.checkins, state.today);
  const week = getSevenDayActivity(state.habits, state.checkins, state.today);
  const overall = getOverallStats(state.habits, state.checkins, state.today);
  const streaks = new Map(
    state.habits.map((habit) => [
      habit.id,
      getStreaks(habit, state.checkins, state.today),
    ]),
  );
  const metrics = new Map(
    state.habits.map((habit) => [
      habit.id,
      getHabitProgress(habit, state.checkins, state.today),
    ]),
  );
  const filtered = filterHabits(state.habits, state.filters, metrics);
  const checkedToday = new Set(
    active
      .filter((habit) => isCheckedIn(state.checkins, habit.id, state.today))
      .map((habit) => habit.id),
  );
  const scheduledToday = new Set(
    active
      .filter((habit) => isScheduledOn(habit, state.today))
      .map((habit) => habit.id),
  );
  const todayItems = sortTodayHabits(summary.scheduled, {
    completedIds: checkedToday,
    streaks,
    filter: state.todayView.filter,
    sort: state.todayView.sort,
  });

  if (
    state.calendar.habitFilter !== "all" &&
    !state.habits.some((habit) => habit.id === state.calendar.habitFilter)
  ) {
    state.calendar.habitFilter = "all";
  }

  const monthDays = getMonthDays(
    state.habits,
    state.checkins,
    state.calendar.year,
    state.calendar.monthIndex,
    state.today,
    state.calendar.habitFilter,
  );
  const selectedDetails = getDayDetails(
    state.habits,
    state.checkins,
    state.calendar.selectedDate,
    state.today,
    state.calendar.habitFilter,
  );

  renderDashboard(dom.dashboard, {
    greeting: getGreeting(),
    todayLabel: formatLongDate(state.today),
    summary,
    todayItems,
    completedIds: checkedToday,
    todayView: state.todayView,
    totalHabitCount: state.habits.length,
    week,
    streaks,
    today: state.today,
  });

  renderHabits(dom.habits, {
    filters: state.filters,
    hasFilters: hasHabitFilters(state.filters),
    allHabits: state.habits,
    filtered,
    metrics,
    checkedToday,
    scheduledToday,
    today: state.today,
  });

  renderCalendar(dom.calendar, {
    monthLabel: formatMonthYear(state.calendar.year, state.calendar.monthIndex),
    allHabits: state.habits,
    habitFilter: state.calendar.habitFilter,
    days: monthDays,
    selectedDate: state.calendar.selectedDate,
    selectedDetails,
  });

  renderStats(dom.stats, {
    overall,
    week,
    progressSort: state.stats.progressSort,
  });

  renderDataSummary(dom.data, {
    activeCount: active.length,
    archivedCount: getArchivedHabits(state.habits).length,
    checkinCount: countAllCheckins(state.checkins),
  });

  renderPersistenceState();
}

function ensureWritable() {
  if (state.storageLocked) {
    toast("Data lokal terkunci. Reset data melalui banner penyimpanan.", "error");
    dom.storage.root.scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  }
  return true;
}

function openHabitDialog(habit = null, trigger = null, draft = null) {
  if (!ensureWritable()) return;
  closeAllMenus();
  hideToast(dom.toast, { returnFocus: false });
  state.editingId = habit?.id || null;
  state.dialogTrigger = resolveReturnFocus(trigger, habit?.id);
  state.restoreDialogFocus = true;
  populateHabitForm(dom.form, habit, draft);
  if (!dom.form.dialog.open) dom.form.dialog.showModal();
  requestAnimationFrame(() => dom.form.name.focus());
}

function closeHabitDialog({ restoreFocus = true } = {}) {
  state.restoreDialogFocus = restoreFocus;
  closeTopLayerDialog(dom.form.dialog);
}

function handleHabitDialogClosed() {
  const trigger = state.dialogTrigger;
  const shouldRestore = state.restoreDialogFocus;
  state.dialogTrigger = null;
  state.editingId = null;
  state.restoreDialogFocus = true;
  if (shouldRestore) {
    if (!focusConnected(trigger)) focusConnected(dom.newHabitButton);
  }
}

function handleHabitSubmit(event) {
  event.preventDefault();
  if (!ensureWritable()) return;

  const editingId = state.editingId;
  const input = readHabitForm(dom.form);
  const result = editingId
    ? updateHabit(state.habits, editingId, input, new Date())
    : addHabit(state.habits, input, new Date());

  if (Object.keys(result.errors).length) {
    showFormErrors(dom.form, result.errors);
    return;
  }

  state.habits = result.habits;
  const savedHabit = result.habit;
  const wasEditing = Boolean(editingId);
  const previousView = state.view;

  // Close synchronously so toast can surface immediately without modal conflict.
  state.restoreDialogFocus = false;
  if (dom.form.dialog.open) dom.form.dialog.close();

  const saved = persist(
    wasEditing
      ? `${savedHabit.name} berhasil diperbarui.`
      : `${savedHabit.name} ditambahkan ke ritme kamu.`,
  );

  renderAll();
  if (
    !wasEditing &&
    (previousView === "calendar" ||
      previousView === "stats" ||
      (previousView === "dashboard" && !isScheduledOn(savedHabit, state.today)))
  ) {
    setView("habits", { animate: true });
  }
  if (saved) {
    if (wasEditing) focusHabitAction(savedHabit.id, "edit-habit");
    else focusHabitAction(savedHabit.id, "toggle-checkin");
  } else {
    focusConnected(dom.newHabitButton);
  }
}

function handleQuickAddSubmit(event) {
  event.preventDefault();
  if (!ensureWritable()) return;

  const rawName = dom.dashboard.quickAddInput.value.trim();
  const timeOfDay = dom.dashboard.quickAddSession.value || "anytime";
  if (!rawName) {
    dom.dashboard.quickAddInput.focus();
    return;
  }

  const result = addHabit(
    state.habits,
    {
      name: rawName,
      description: "",
      category: "personal",
      color: "cobalt",
      timeOfDay,
      frequency: { type: "daily", days: [] },
    },
    new Date(),
  );

  if (Object.keys(result.errors).length) {
    toast(result.errors.name || "Nama kebiasaan tidak valid.", "error");
    dom.dashboard.quickAddInput.focus();
    return;
  }

  state.habits = result.habits;
  dom.dashboard.quickAddInput.value = "";
  persist(`${result.habit.name} ditambahkan untuk setiap hari.`);
  renderAll();
  dom.dashboard.quickAddInput.focus();
}

function handleAddTemplate(templateId) {
  if (!ensureWritable()) return;
  const template = STARTER_TEMPLATES.find((item) => item.id === templateId);
  if (!template) return;

  const result = addHabit(state.habits, template, new Date());
  if (!result.habit) return;
  state.habits = result.habits;
  persist(`${result.habit.name} ditambahkan ke ritme kamu.`);
  renderAll();
}

function handleArchive(habitId) {
  if (!ensureWritable()) return;
  const snapshot = cloneSnapshot();
  const result = archiveHabit(state.habits, habitId, todayKey(), new Date());
  if (!result.changed) return;
  state.habits = result.habits;
  persist(`${result.habit.name} diarsipkan. Riwayatnya tetap tersimpan.`, {
    onUndo: () => restoreSnapshot(snapshot, `Pengarsipan ${result.habit.name} dibatalkan.`),
  });
  renderAll();
  focusHabitAction(habitId, "restore-habit");
}

function handleRestore(habitId) {
  if (!ensureWritable()) return;
  const result = reactivateHabit(state.habits, habitId, new Date());
  if (!result.changed) return;
  state.habits = result.habits;
  persist(`${result.habit.name} aktif kembali.`);
  renderAll();
  focusHabitAction(habitId, "edit-habit");
}

function openConfirm(config, trigger = null) {
  hideToast(dom.toast, { returnFocus: false });
  state.confirmTrigger = resolveReturnFocus(trigger);
  state.confirmAction = config.onConfirm;
  configureConfirmDialog(dom.confirm, config);
  if (!dom.confirm.dialog.open) dom.confirm.dialog.showModal();
}

function closeConfirm() {
  closeTopLayerDialog(dom.confirm.dialog);
}

function handleConfirmClosed() {
  const trigger = state.confirmTrigger;
  state.confirmTrigger = null;
  state.confirmAction = null;
  if (!focusConnected(trigger)) focusConnected(dom.newHabitButton);
}

function handleConfirmAction() {
  const action = state.confirmAction;
  if (dom.confirm.dialog.open) dom.confirm.dialog.close();
  if (action) action();
}

function requestDelete(habitId, trigger) {
  const habit = getHabitById(state.habits, habitId);
  if (!habit) return;
  openConfirm(
    {
      title: "Hapus kebiasaan?",
      message: `“${habit.name}” beserta seluruh riwayat check-in-nya akan dihapus. Kamu masih bisa membatalkannya lewat tombol Urungkan setelah ini.`,
      actionLabel: "Hapus kebiasaan",
      danger: true,
      icon: "trash",
      onConfirm: () => {
        const snapshot = cloneSnapshot();
        state.habits = deleteHabit(state.habits, habitId);
        state.checkins = removeHabitCheckins(state.checkins, habitId);
        persist(`${habit.name} dihapus.`, {
          onUndo: () => restoreSnapshot(snapshot, `${habit.name} dipulihkan.`),
        });
        renderAll();
        focusConnected(dom.newHabitButton);
      },
    },
    trigger,
  );
}

function requestResetStorage(trigger) {
  openConfirm(
    {
      title: "Reset data lokal?",
      message:
        "Data lokal yang rusak akan diganti dengan ruang kosong. Unduh data mentah terlebih dahulu jika kamu masih membutuhkannya. Tindakan ini tidak dapat dibatalkan.",
      actionLabel: "Reset data",
      danger: true,
      icon: "alert",
      onConfirm: () => {
        const result = saveData({ habits: [], checkins: {} });
        if (!result.ok) {
          state.saveError = result.message;
          showNotice({
            message: `${result.message} Data lama tetap tidak diubah. Kamu bisa mencoba reset lagi.`,
            canDownload: Boolean(state.storageRaw),
            canReset: true,
          });
          renderPersistenceState();
          toast(result.message, "error");
          return;
        }
        state.habits = [];
        state.checkins = {};
        state.storageLocked = false;
        state.storageStatus = "ready";
        state.saveStatus = "saved";
        state.storageRaw = "";
        state.saveError = "";
        showNotice(null);
        renderAll();
        toast("Data lokal berhasil direset.");
        focusConnected(dom.newHabitButton);
      },
    },
    trigger,
  );
}

function handleToggleCheckin(habitId, dateKey) {
  if (!ensureWritable()) return;
  const habit = getHabitById(state.habits, habitId);
  if (!habit) return;
  if (!canCheckIn(habit, dateKey, state.today)) {
    const message =
      compareDateKeys(dateKey, state.today) > 0
        ? "Check-in untuk tanggal yang belum terjadi tidak tersedia."
        : "Kebiasaan ini tidak dijadwalkan pada tanggal tersebut.";
    toast(message, "error");
    return;
  }

  const result = toggleCheckin(state.checkins, habitId, dateKey);
  state.checkins = result.checkins;
  const dateLabel = dateKey === state.today ? "hari ini" : formatDate(dateKey);
  persist(
    result.checked
      ? `Check-in ${habit.name} untuk ${dateLabel} tercatat.`
      : `Check-in ${habit.name} untuk ${dateLabel} dibatalkan.`,
  );
  renderAll();
  focusCheckButton(habitId, dateKey);
}

function handleCheckAllForDate(dateKey) {
  if (!ensureWritable()) return;
  const details = getDayDetails(
    state.habits,
    state.checkins,
    dateKey,
    state.today,
    state.calendar.habitFilter,
  );
  const targets = details.active.filter((item) => item.canCheck && !item.checked);
  if (!targets.length) return;

  const snapshot = cloneSnapshot();
  let nextCheckins = state.checkins;
  for (const item of targets) {
    nextCheckins = setCheckin(nextCheckins, item.habit.id, dateKey, true);
  }
  state.checkins = nextCheckins;
  const label = dateKey === state.today ? "hari ini" : formatDate(dateKey);
  persist(`${targets.length} kebiasaan pada ${label} ditandai selesai.`, {
    onUndo: () => restoreSnapshot(snapshot, "Penandaan massal dibatalkan."),
  });
  renderAll();
}

function navigateTo(view, { focusHeading = true } = {}) {
  if (state.view === view) {
    if (window.location.hash !== `#${view}`) window.location.hash = view;
    return;
  }
  setView(view, { animate: true, focusHeading });
}

function selectCalendarDate(dateKey, { focus = true } = {}) {
  if (!dateKey) return;
  state.calendar.selectedDate = dateKey;
  const date = parseDateKey(dateKey);
  state.calendar.year = date.getFullYear();
  state.calendar.monthIndex = date.getMonth();
  renderAll();
  if (focus) focusSelectedCalendarDay();
}

function jumpToCalendarDate(dateKey) {
  if (!dateKey) return;
  const date = parseDateKey(dateKey);
  state.calendar.selectedDate = dateKey;
  state.calendar.year = date.getFullYear();
  state.calendar.monthIndex = date.getMonth();
  renderAll();
  setView("calendar", { animate: true, focusHeading: false });
  requestAnimationFrame(focusSelectedCalendarDay);
}

function changeCalendarMonth(delta) {
  const next = shiftMonth(state.calendar.year, state.calendar.monthIndex, delta);
  const currentDay = parseDateKey(state.calendar.selectedDate).getDate();
  const nextDay = Math.min(currentDay, daysInMonth(next.year, next.monthIndex));
  state.calendar.year = next.year;
  state.calendar.monthIndex = next.monthIndex;
  state.calendar.selectedDate = `${next.year}-${String(next.monthIndex + 1).padStart(
    2,
    "0",
  )}-${String(nextDay).padStart(2, "0")}`;
  renderAll();
}

function changeCalendarToToday() {
  state.today = todayKey();
  state.calendar.selectedDate = state.today;
  const date = parseDateKey(state.today);
  state.calendar.year = date.getFullYear();
  state.calendar.monthIndex = date.getMonth();
  renderAll();
  focusSelectedCalendarDay();
}

function handleCalendarGridKeydown(event) {
  const dayButton = event.target.closest(".calendar-day");
  if (!dayButton) return;
  const offsets = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -7,
    ArrowDown: 7,
  };
  const offset = offsets[event.key];
  if (!offset) return;
  event.preventDefault();
  selectCalendarDate(addDays(dayButton.dataset.date, offset));
}

function resetFilters() {
  state.filters = {
    query: "",
    category: "all",
    timeOfDay: "all",
    status: "active",
    sort: "created",
  };
  renderAll();
  dom.habits.search.focus();
}

function openUtilityDialog(dialog, trigger) {
  closeAllMenus();
  hideToast(dom.toast, { returnFocus: false });
  state.utilityTrigger = trigger;
  if (dialog === dom.data.dialog) {
    dom.data.importError.hidden = true;
    dom.data.importError.textContent = "";
    dom.data.importInput.value = "";
  }
  if (!dialog.open) dialog.showModal();
}

function handleUtilityDialogClosed() {
  const trigger = state.utilityTrigger;
  state.utilityTrigger = null;
  focusConnected(trigger);
}

function triggerFileDownload(content, filename) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function exportBackupJson() {
  const payload = createExportPayload({
    habits: state.habits,
    checkins: state.checkins,
  });
  triggerFileDownload(payload, `ritme-backup-${todayKey()}.json`);
  closeTopLayerDialog(dom.data.dialog);
  window.setTimeout(() => {
    toast("Cadangan JSON berhasil diunduh.");
  }, 60);
}

async function handleImportFileSelected(event) {
  const file = event.target.files?.[0];
  dom.data.importInput.value = "";
  if (!file) return;

  dom.data.importError.hidden = true;
  dom.data.importError.textContent = "";

  let rawText = "";
  try {
    rawText = await file.text();
  } catch {
    dom.data.importError.textContent = "Berkas tidak dapat dibaca.";
    dom.data.importError.hidden = false;
    return;
  }

  const parsed = parseImportPayload(rawText, state.today);
  if (!parsed.ok) {
    dom.data.importError.textContent = parsed.message;
    dom.data.importError.hidden = false;
    return;
  }

  if (dom.data.dialog.open) dom.data.dialog.close();
  openConfirm(
    {
      title: "Ganti data dengan cadangan?",
      message: `Berkas berisi ${parsed.stats.habitCount} kebiasaan (${parsed.stats.activeCount} aktif, ${parsed.stats.archivedCount} arsip) dan ${parsed.stats.checkinCount} check-in. Data saat ini akan diganti.`,
      actionLabel: "Impor & ganti data",
      danger: false,
      icon: "upload",
      onConfirm: () => {
        const snapshot = cloneSnapshot();
        state.habits = parsed.habits;
        state.checkins = parsed.checkins;
        state.storageLocked = false;
        persist(
          `Berhasil mengimpor ${parsed.stats.habitCount} kebiasaan dan ${parsed.stats.checkinCount} check-in.`,
          {
            onUndo: () => restoreSnapshot(snapshot, "Impor data dibatalkan."),
          },
        );
        renderAll();
      },
    },
    dom.openDataButton,
  );
}

function downloadRawData() {
  if (!state.storageRaw) {
    toast("Tidak ada data mentah untuk diunduh.", "error");
    return;
  }
  triggerFileDownload(state.storageRaw, `ritme-raw-${todayKey()}.json`);
  toast("Data mentah diunduh.");
}

function handleClick(event) {
  if (!event.target.closest(".card-menu")) closeAllMenus();

  const navLink = event.target.closest("[data-nav]");
  if (navLink) {
    event.preventDefault();
    navigateTo(navLink.dataset.nav, { focusHeading: true });
    return;
  }

  const trigger = event.target.closest("[data-action]");
  if (!trigger) return;

  const action = trigger.dataset.action;
  const habitId = trigger.dataset.habitId;

  switch (action) {
    case "new-habit":
      event.preventDefault();
      openHabitDialog(null, trigger);
      break;
    case "add-template":
      handleAddTemplate(trigger.dataset.templateId);
      break;
    case "edit-habit": {
      const habit = getHabitById(state.habits, habitId);
      if (habit) {
        event.preventDefault();
        openHabitDialog(habit, trigger);
      }
      break;
    }
    case "archive-habit":
      closeAllMenus();
      handleArchive(habitId);
      break;
    case "restore-habit":
      closeAllMenus();
      handleRestore(habitId);
      break;
    case "delete-habit":
      closeAllMenus();
      requestDelete(habitId, trigger);
      break;
    case "toggle-checkin":
      handleToggleCheckin(habitId, trigger.dataset.date);
      break;
    case "select-date":
      selectCalendarDate(trigger.dataset.date);
      break;
    case "jump-date":
      jumpToCalendarDate(trigger.dataset.date);
      break;
    case "go-stats":
      navigateTo("stats", { focusHeading: true });
      break;
    default:
      break;
  }
}

function isEditableElement(node) {
  if (!(node instanceof HTMLElement)) return false;
  if (node.isContentEditable) return true;
  const tag = node.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function handleGlobalKeydown(event) {
  if (event.key === "Escape") {
    closeAllMenus();
    if (document.activeElement === dom.habits.search && state.filters.query) {
      state.filters.query = "";
      renderAll();
    }
    return;
  }

  if (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.isComposing ||
    event.keyCode === 229 ||
    isEditableElement(event.target) ||
    document.querySelector("dialog[open]")
  ) {
    return;
  }

  if (event.key === "n" || event.key === "N") {
    event.preventDefault();
    openHabitDialog(null, dom.newHabitButton);
    return;
  }

  if (event.key === "/") {
    event.preventDefault();
    if (state.view !== "habits") {
      setView("habits", { animate: false, focusHeading: false });
    }
    requestAnimationFrame(() => dom.habits.search.focus());
    return;
  }

  if (event.key === "?") {
    event.preventDefault();
    openUtilityDialog(dom.shortcuts.dialog, dom.openShortcutsButton);
    return;
  }

  if (VIEW_BY_DIGIT[event.key]) {
    event.preventDefault();
    navigateTo(VIEW_BY_DIGIT[event.key], { focusHeading: true });
  }
}

function initFormValidationSync() {
  const fields = [dom.form.name, dom.form.category, dom.form.time, dom.form.description];
  const syncField = (field, announce = false) => {
    if (!field?.matches?.("input, select, textarea")) return;
    let isInvalid = false;
    try {
      isInvalid = field.matches(":user-invalid");
    } catch {
      isInvalid = !field.validity.valid;
    }

    if (isInvalid) {
      field.setAttribute("aria-invalid", "true");
      const errorNode = byId(field.dataset.error);
      if (errorNode && !errorNode.textContent) {
        errorNode.textContent =
          field === dom.form.name
            ? "Nama kebiasaan wajib diisi."
            : "Periksa kembali isian ini.";
        errorNode.hidden = false;
      }
      linkFieldError(field, true);
      if (announce && errorNode?.textContent) {
        announceStatus(dom.announcer, errorNode.textContent);
      }
    } else if (field.getAttribute("aria-invalid") === "true" && field.validity.valid) {
      field.setAttribute("aria-invalid", "false");
      const errorNode = byId(field.dataset.error);
      if (errorNode) {
        errorNode.textContent = "";
        errorNode.hidden = true;
      }
      linkFieldError(field, false);
    }
  };

  for (const field of fields) {
    field.addEventListener("blur", () => syncField(field, true));
    field.addEventListener("input", () => {
      updateCharCounters(dom.form);
      syncField(field, false);
    });
    field.addEventListener("change", () => syncField(field, true));
  }
}

function scheduleMidnightRollover() {
  window.clearTimeout(midnightTimer);
  midnightTimer = window.setTimeout(() => {
    handleDayRollover();
    scheduleMidnightRollover();
  }, msUntilNextMidnight());
}

function handleDayRollover() {
  const current = todayKey();
  if (current === state.today) return;
  const wasSelectedToday = state.calendar.selectedDate === state.today;
  state.today = current;
  if (wasSelectedToday) {
    state.calendar.selectedDate = current;
    const date = parseDateKey(current);
    state.calendar.year = date.getFullYear();
    state.calendar.monthIndex = date.getMonth();
  }
  renderAll();
}

function attachEvents() {
  dom.newHabitButton.addEventListener("click", () =>
    openHabitDialog(null, dom.newHabitButton),
  );
  dom.openDataButton.addEventListener("click", () =>
    openUtilityDialog(dom.data.dialog, dom.openDataButton),
  );
  dom.openShortcutsButton.addEventListener("click", () =>
    openUtilityDialog(dom.shortcuts.dialog, dom.openShortcutsButton),
  );

  document.addEventListener("click", handleClick);
  document.addEventListener("keydown", handleGlobalKeydown);

  // Dashboard quick-add (IME-safe Enter)
  dom.dashboard.quickAddForm.addEventListener("submit", handleQuickAddSubmit);
  dom.dashboard.quickAddInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      if (event.isComposing || event.keyCode === 229) {
        event.preventDefault();
      }
    }
  });
  dom.dashboard.quickAddDetail.addEventListener("click", () => {
    const draftName = dom.dashboard.quickAddInput.value.trim();
    const draftTime = dom.dashboard.quickAddSession.value || "anytime";
    dom.dashboard.quickAddInput.value = "";
    openHabitDialog(null, dom.dashboard.quickAddDetail, {
      name: draftName,
      timeOfDay: draftTime,
    });
  });

  for (const filterBtn of dom.dashboard.todayFilterButtons) {
    filterBtn.addEventListener("click", () => {
      state.todayView.filter = filterBtn.dataset.todayFilter;
      renderAll();
    });
  }
  dom.dashboard.todaySort.addEventListener("change", (event) => {
    state.todayView.sort = event.target.value;
    renderAll();
  });

  // Habits filters
  dom.habits.search.addEventListener("input", (event) => {
    state.filters.query = event.target.value;
    renderAll();
  });
  dom.habits.search.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.isComposing || event.keyCode === 229)) {
      event.preventDefault();
    }
  });
  dom.habits.category.addEventListener("change", (event) => {
    state.filters.category = event.target.value;
    renderAll();
  });
  dom.habits.time.addEventListener("change", (event) => {
    state.filters.timeOfDay = event.target.value;
    renderAll();
  });
  dom.habits.sort.addEventListener("change", (event) => {
    state.filters.sort = event.target.value;
    renderAll();
  });
  for (const statusBtn of dom.habits.statusButtons) {
    statusBtn.addEventListener("click", () => {
      state.filters.status = statusBtn.dataset.statusFilter;
      renderAll();
    });
  }
  dom.habits.clearSearch.addEventListener("click", () => {
    state.filters.query = "";
    renderAll();
    dom.habits.search.focus();
  });
  dom.habits.clearFilters.addEventListener("click", resetFilters);
  dom.habits.emptyClear.addEventListener("click", resetFilters);

  // Calendar
  dom.calendar.prev.addEventListener("click", () => changeCalendarMonth(-1));
  dom.calendar.next.addEventListener("click", () => changeCalendarMonth(1));
  dom.calendar.today.addEventListener("click", changeCalendarToToday);
  dom.calendar.grid.addEventListener("keydown", handleCalendarGridKeydown);
  dom.calendar.habitFilter.addEventListener("change", (event) => {
    state.calendar.habitFilter = event.target.value;
    renderAll();
  });
  dom.calendar.checkAll.addEventListener("click", (event) => {
    handleCheckAllForDate(event.currentTarget.dataset.date);
  });

  // Stats
  dom.stats.progressSort.addEventListener("change", (event) => {
    state.stats.progressSort = event.target.value;
    renderAll();
  });

  // Habit Dialog
  dom.form.form.addEventListener("submit", handleHabitSubmit);
  dom.form.form.addEventListener("change", (event) => {
    if (event.target.name === "frequency") syncFrequencyFields(dom.form);
  });
  for (const presetBtn of dom.form.dayPresets) {
    presetBtn.addEventListener("click", () => {
      const days = new Set(DAY_PRESETS[presetBtn.dataset.dayPreset] || []);
      for (const checkbox of dom.form.dayCheckboxes) {
        checkbox.checked = days.has(Number(checkbox.value));
      }
      dom.form.daysError.hidden = true;
      dom.form.daysError.textContent = "";
    });
  }
  for (const closeButton of dom.form.dialog.querySelectorAll("[data-dialog-close]")) {
    closeButton.addEventListener("click", () => closeHabitDialog());
  }
  dom.form.dialog.addEventListener("close", handleHabitDialogClosed);

  // Confirm Dialog
  dom.confirm.cancel.addEventListener("click", closeConfirm);
  dom.confirm.action.addEventListener("click", handleConfirmAction);
  dom.confirm.dialog.addEventListener("close", handleConfirmClosed);

  // Data Dialog
  for (const closeBtn of dom.data.dialog.querySelectorAll("[data-data-close]")) {
    closeBtn.addEventListener("click", () => closeTopLayerDialog(dom.data.dialog));
  }
  dom.data.dialog.addEventListener("close", handleUtilityDialogClosed);
  dom.data.exportButton.addEventListener("click", exportBackupJson);
  dom.data.importTrigger.addEventListener("click", () => dom.data.importInput.click());
  dom.data.importInput.addEventListener("change", handleImportFileSelected);

  // Shortcuts Dialog
  for (const closeBtn of dom.shortcuts.dialog.querySelectorAll("[data-shortcuts-close]")) {
    closeBtn.addEventListener("click", () => closeTopLayerDialog(dom.shortcuts.dialog));
  }
  dom.shortcuts.dialog.addEventListener("close", handleUtilityDialogClosed);

  // Top-layer cancel animation routing & light-dismiss fallback for all dialogs
  for (const dialog of [
    dom.form.dialog,
    dom.confirm.dialog,
    dom.data.dialog,
    dom.shortcuts.dialog,
  ]) {
    attachLightDismissFallback(dialog);
    dialog.addEventListener("cancel", (event) => {
      if (dialog === dom.form.dialog) state.restoreDialogFocus = true;
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        closeTopLayerDialog(dialog);
      }
    });
  }

  // Storage banner
  dom.storage.download.addEventListener("click", downloadRawData);
  dom.storage.reset.addEventListener("click", (event) =>
    requestResetStorage(event.currentTarget),
  );

  // Toast interactions
  dom.toast.close.addEventListener("click", () => hideToast(dom.toast));
  dom.toast.undo.addEventListener("click", () => triggerToastUndo(dom.toast));
  dom.toast.root.addEventListener("mouseenter", pauseToastTimer);
  dom.toast.root.addEventListener("mouseleave", () => resumeToastTimer(dom.toast));
  dom.toast.root.addEventListener("focusin", pauseToastTimer);
  dom.toast.root.addEventListener("focusout", (event) => {
    if (!dom.toast.root.contains(event.relatedTarget)) {
      resumeToastTimer(dom.toast);
    }
  });

  // Routing & cross-tab sync
  window.addEventListener("hashchange", () => {
    setView(getViewFromHash(), { updateHash: false, animate: true });
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    applyLoadResult(loadData());
    renderAll();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      handleDayRollover();
    }
  });

  const siteHeader = byId("site-header");
  if (siteHeader) {
    const syncHeaderScroll = () => {
      siteHeader.classList.toggle("is-scrolled", window.scrollY > 10);
    };
    syncHeaderScroll();
    window.addEventListener("scroll", syncHeaderScroll, { passive: true });
  }

  initFormValidationSync();
}

function initialize() {
  applyLoadResult(loadData());
  const initialView = getViewFromHash();
  if (!window.location.hash || !VALID_VIEWS.has(window.location.hash.slice(1))) {
    window.history.replaceState(null, "", "#dashboard");
  }
  setView(initialView, { updateHash: false, scroll: false, animate: false });
  renderAll();
  attachEvents();
  scheduleMidnightRollover();
}

initialize();
