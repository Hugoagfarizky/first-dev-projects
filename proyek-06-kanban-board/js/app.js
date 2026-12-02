import {
  LIMITS,
  STATUSES,
  STATUS_LABELS,
  addTask,
  clearColumnTasks,
  createSampleTasks,
  createTaskId,
  deleteTask,
  duplicateTask,
  getLabels,
  getTaskById,
  getTaskStats,
  getTodayISO,
  getVisibleTasks,
  hasActiveFilters,
  moveTask,
  normalizePrefs,
  offsetDateISO,
  parseImportedTasks,
  reorderTaskByOffset,
  toggleTaskSubtask,
  updateTask,
} from "./tasks.js";
import {
  PREFS_KEY,
  STORAGE_KEY,
  loadPrefs,
  loadTasks,
  savePrefs,
  saveTasks,
} from "./storage.js";
import {
  announce,
  clearFormErrors,
  createIcon,
  focusTaskTitle,
  hideStorageNotice,
  linkFieldError,
  populateTaskForm,
  readTaskForm,
  renderActiveFilterChips,
  renderBoard,
  renderCharCounters,
  renderLabelOptions,
  renderLabelQuickPicks,
  renderLabelSuggestions,
  renderSaveState,
  renderStats,
  renderSubtaskEditor,
  setTodayLabel,
  showFormErrors,
  showStorageNotice,
} from "./ui.js";

const byId = (id) => document.getElementById(id);

const dom = {
  board: byId("board"),
  columns: {
    todo: document.querySelector('.board-column[data-status="todo"]'),
    "in-progress": document.querySelector('.board-column[data-status="in-progress"]'),
    done: document.querySelector('.board-column[data-status="done"]'),
  },
  lists: {
    todo: byId("task-list-todo"),
    "in-progress": byId("task-list-in-progress"),
    done: byId("task-list-done"),
  },
  counts: {
    todo: byId("count-todo"),
    "in-progress": byId("count-in-progress"),
    done: byId("count-done"),
  },
  empties: {
    todo: byId("empty-todo"),
    "in-progress": byId("empty-in-progress"),
    done: byId("empty-done"),
  },
  wipBanners: {
    todo: byId("wip-banner-todo"),
    "in-progress": byId("wip-banner-in-progress"),
    done: byId("wip-banner-done"),
  },
  clearDoneButton: byId("clear-done-button"),
  densityButtons: document.querySelectorAll(".density-option"),
  statTotal: byId("stat-total"),
  statTodo: byId("stat-todo"),
  statTodoCaption: byId("stat-todo-caption"),
  statProgress: byId("stat-progress"),
  statProgressCaption: byId("stat-progress-caption"),
  statDone: byId("stat-done"),
  statDueSoon: byId("stat-due-soon"),
  statOverdueCaption: byId("stat-overdue-caption"),
  statHigh: byId("stat-high"),
  statPercent: byId("stat-percent"),
  completionRatio: byId("completion-ratio"),
  completionBar: byId("completion-bar"),
  completionFill: byId("completion-fill"),
  completionRingFill: byId("completion-ring-fill"),
  progressActiveFill: byId("progress-active-fill"),
  quickFilterDue: byId("quick-filter-due"),
  quickFilterHigh: byId("quick-filter-high"),
  storageBanner: byId("storage-banner"),
  storageBannerMessage: byId("storage-banner-message"),
  storageResetButton: byId("storage-reset-button"),
  emptyBoard: byId("empty-board"),
  emptyBoardCreate: byId("empty-board-create"),
  emptyBoardSamples: byId("empty-board-samples"),
  emptyFilter: byId("empty-filter"),
  emptyFilterClear: byId("empty-filter-clear"),
  searchInput: byId("search-input"),
  clearSearch: byId("clear-search"),
  priorityFilter: byId("priority-filter"),
  labelFilter: byId("label-filter"),
  dueFilter: byId("due-filter"),
  sortSelect: byId("sort-select"),
  activeFilterChips: byId("active-filter-chips"),
  clearFilters: byId("clear-filters"),
  filterSummary: byId("filter-summary"),
  labelSuggestions: byId("label-suggestions"),
  labelQuickPicks: byId("label-quick-picks"),
  boardHintText: byId("board-hint")?.querySelector("span"),
  restoreManualSort: byId("restore-manual-sort"),
  saveState: byId("save-state"),
  todayLabel: byId("today-label"),
  newTaskButton: byId("new-task-button"),
  settingsButton: byId("settings-button"),
  shortcutsButton: byId("shortcuts-button"),
  footerShortcutsBtn: byId("footer-shortcuts-btn"),
  taskDialog: byId("task-dialog"),
  taskForm: byId("task-form"),
  taskDialogTitle: byId("task-dialog-title"),
  taskDialogSubtitle: byId("task-dialog-subtitle"),
  taskId: byId("task-id"),
  taskMeta: byId("task-meta"),
  createdAtText: byId("task-created"),
  updatedAtText: byId("task-updated"),
  deleteTaskButton: byId("delete-task-button"),
  submitTaskButton: byId("submit-task-button"),
  formError: byId("task-form-error"),
  titleCounter: byId("title-counter"),
  descriptionCounter: byId("description-counter"),
  priorityGroup: byId("task-priority-group"),
  clearDuePreset: byId("clear-due-preset"),
  subtaskDraftInput: byId("subtask-draft-input"),
  addSubtaskButton: byId("add-subtask-button"),
  subtaskEditorList: byId("subtask-editor-list"),
  subtaskProgressLabel: byId("subtask-progress-label"),
  confirmDialog: byId("confirm-dialog"),
  confirmTitle: byId("confirm-title"),
  confirmMessage: byId("confirm-message"),
  confirmAction: byId("confirm-action"),
  confirmCancel: byId("confirm-cancel"),
  confirmIcon: document.querySelector(".confirm-icon use"),
  settingsDialog: byId("settings-dialog"),
  wipInputs: {
    todo: byId("wip-todo"),
    "in-progress": byId("wip-in-progress"),
    done: byId("wip-done"),
  },
  exportJsonButton: byId("export-json-button"),
  importJsonButton: byId("import-json-button"),
  importJsonInput: byId("import-json-input"),
  shortcutsDialog: byId("shortcuts-dialog"),
  toast: byId("toast"),
  toastIcon: byId("toast-icon"),
  toastMessage: byId("toast-message"),
  toastUndo: byId("toast-undo"),
  toastDismiss: byId("toast-dismiss"),
  srAnnouncer: byId("sr-announcer"),
  fields: {
    title: byId("task-title"),
    description: byId("task-description"),
    status: byId("task-status"),
    label: byId("task-label"),
    dueDate: byId("task-due-date"),
  },
  fieldErrors: {
    title: byId("task-title-error"),
    description: byId("task-description-error"),
    status: byId("task-status-error"),
    priority: byId("task-priority-error"),
    label: byId("task-label-error"),
    dueDate: byId("task-due-error"),
  },
};

const state = {
  tasks: [],
  prefs: loadPrefs(),
  filters: { query: "", priority: "all", label: "all", due: "all" },
  editingId: null,
  draftSubtasks: [],
  dialogTriggers: new WeakMap(),
  skipRestoreFocus: new WeakSet(),
  confirm: null,
  storageLocked: false,
  loadStatus: "ready",
  saveStatus: "saved",
  lastSavedAt: null,
  sampleLoaded: false,
  drag: null,
  highlightedTaskId: null,
  highlightTimer: null,
  undoAction: null,
  toastTimer: null,
  toastPaused: false,
  queuedToast: null,
  expandedSubtasks: new Set(),
  lastDayISO: getTodayISO(),
};

const supportsPopover = Object.hasOwn(HTMLElement.prototype, "popover");
const reducedMotionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");

function withViewTransition(updateDom) {
  if (typeof document.startViewTransition === "function" && !reducedMotionMedia.matches) {
    document.startViewTransition(() => {
      updateDom();
    });
  } else {
    updateDom();
  }
}

/* -------------------------------------------------------------------------- */
/* Top-layer exit transition probe & closeTopLayer (animate-to-from-top-layer) */
/* -------------------------------------------------------------------------- */

let cachedDisplayTransitionSupport;

function canTransitionDisplay() {
  if (cachedDisplayTransitionSupport !== undefined) return cachedDisplayTransitionSupport;
  if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  cachedDisplayTransitionSupport = getComputedStyle(probe).display === "block";
  probe.remove();
  return cachedDisplayTransitionSupport;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay());
}

async function closeTopLayer(el) {
  if (!el) return;
  const isDialog = el instanceof HTMLDialogElement;
  if (isDialog && !el.open) return;
  if (!isDialog && !isToastOpen()) return;

  if (!supportsTopLayerExit()) {
    el.setAttribute("data-closing", "");
    const animations = typeof el.getAnimations === "function" ? el.getAnimations({ subtree: true }) : [];
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((animation) => animation.finished)),
        new Promise((resolve) => window.setTimeout(resolve, 450)),
      ]);
    }
    if (!el.hasAttribute("data-closing")) return;
    el.removeAttribute("data-closing");
  }

  if (isDialog) {
    if (el.open) el.close();
  } else {
    hideToastImmediate();
  }
}

/* -------------------------------------------------------------------------- */
/* Toast notifications (popover="manual" + ariaNotify fallback)                */
/* -------------------------------------------------------------------------- */

function isAnyModalOpen() {
  return Boolean(document.querySelector("dialog[open]"));
}

function isToastOpen() {
  if (supportsPopover) {
    return dom.toast.matches(":popover-open");
  }
  return dom.toast.classList.contains(":popover-open");
}

function showToastElement() {
  dom.toast.removeAttribute("data-closing");
  if (supportsPopover) {
    if (!dom.toast.matches(":popover-open")) dom.toast.showPopover();
  } else {
    dom.toast.classList.add(":popover-open");
  }
}

function hideToastImmediate() {
  if (state.toastTimer) {
    window.clearTimeout(state.toastTimer);
    state.toastTimer = null;
  }
  if (supportsPopover) {
    if (dom.toast.matches(":popover-open")) dom.toast.hidePopover();
  } else {
    dom.toast.classList.remove(":popover-open");
  }
  state.undoAction = null;
  dom.toastUndo.hidden = true;
}

function scheduleToastDismiss(duration) {
  if (state.toastTimer) window.clearTimeout(state.toastTimer);
  if (!duration || duration <= 0) return;
  state.toastTimer = window.setTimeout(() => {
    if (state.toastPaused || dom.toast.contains(document.activeElement)) {
      scheduleToastDismiss(1500);
      return;
    }
    closeTopLayer(dom.toast);
  }, duration);
}

function showToast(message, { type = "success", duration = 3800, onUndo = null } = {}) {
  if (!message) return;

  // Never surface toast notifications while a modal dialog is open; queue until dismissed.
  if (isAnyModalOpen()) {
    state.queuedToast = { message, type, duration, onUndo };
    return;
  }

  dom.toast.dataset.type = type;
  dom.toastMessage.textContent = message;
  dom.toastIcon.replaceChildren(createIcon(type === "error" ? "alert" : "check", "icon icon-sm"));

  state.undoAction = typeof onUndo === "function" ? onUndo : null;
  dom.toastUndo.hidden = !state.undoAction;

  showToastElement();

  const spoken = state.undoAction ? `${message} Tersedia tindakan urungkan.` : message;
  announce(dom, spoken);

  scheduleToastDismiss(state.undoAction ? Math.max(duration, 6000) : duration);
}

function flushQueuedToast() {
  if (!state.queuedToast || isAnyModalOpen()) return;
  const next = state.queuedToast;
  state.queuedToast = null;
  window.setTimeout(() => showToast(next.message, next), 60);
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

function setSaveStatus(status, savedAt = null) {
  state.saveStatus = status;
  state.lastSavedAt = savedAt;
  renderSaveState(dom.saveState, status, savedAt);
}

function ensureWritable() {
  if (!state.storageLocked) return true;
  showStorageNotice(
    dom,
    "Reset data lokal terlebih dahulu agar data lama yang bermasalah tidak tertimpa tanpa persetujuan.",
    true,
  );
  showToast("Reset data lokal sebelum mengubah papan.", { type: "error" });
  dom.storageResetButton.focus();
  return false;
}

function canRestoreFocus(el) {
  return (
    el instanceof HTMLElement &&
    el.isConnected &&
    !el.closest("[hidden]") &&
    el.getClientRects().length > 0
  );
}

function highlightTask(taskId) {
  if (state.highlightTimer) window.clearTimeout(state.highlightTimer);
  state.highlightedTaskId = taskId;
  state.highlightTimer = window.setTimeout(() => {
    state.highlightedTaskId = null;
    const card = dom.board.querySelector(`.task-card[data-task-id="${CSS.escape(taskId)}"]`);
    card?.classList.remove("is-highlighted");
  }, 2200);
}

function persist(message = "", toastOptions = {}) {
  if (state.storageLocked) return false;

  const result = saveTasks(state.tasks);
  if (!result.ok) {
    setSaveStatus("error");
    showStorageNotice(dom, result.message, false);
    showToast(result.message, { type: "error", duration: 5200 });
    return false;
  }

  if (state.loadStatus !== "ready") state.loadStatus = "ready";
  hideStorageNotice(dom);
  setSaveStatus("saved", new Date());
  if (message) showToast(message, toastOptions);
  return true;
}

function persistPrefs() {
  savePrefs(state.prefs);
}

/* -------------------------------------------------------------------------- */
/* Rendering                                                                   */
/* -------------------------------------------------------------------------- */

function renderAll() {
  const labels = getLabels(state.tasks);
  const selectedLabel = renderLabelOptions(dom.labelFilter, labels, state.filters.label);
  if (selectedLabel !== state.filters.label) state.filters.label = selectedLabel;

  const filtersActive = hasActiveFilters(state.filters);
  const visibleTasks = getVisibleTasks(state.tasks, state.filters);
  const stats = getTaskStats(state.tasks);

  renderStats(dom, stats, state.prefs.wipLimits, state.filters);
  renderBoard(dom, state.tasks, visibleTasks, {
    filtersActive,
    sortBy: state.prefs.sortBy,
    wipLimits: state.prefs.wipLimits,
    highlightedTaskId: state.highlightedTaskId,
    density: state.prefs.density,
    expandedSubtasks: state.expandedSubtasks,
  });
  renderLabelSuggestions(dom.labelSuggestions, labels);
  renderLabelQuickPicks(dom.labelQuickPicks, labels);
  renderActiveFilterChips(dom, state.filters);

  if (dom.searchInput.value !== state.filters.query) dom.searchInput.value = state.filters.query;
  dom.priorityFilter.value = state.filters.priority;
  dom.dueFilter.value = state.filters.due;
  dom.sortSelect.value = state.prefs.sortBy;

  dom.densityButtons.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.density === state.prefs.density));
  });

  dom.clearSearch.hidden = !state.filters.query;
  dom.clearFilters.hidden = !filtersActive;
  dom.emptyBoard.hidden = state.tasks.length !== 0;
  dom.emptyFilter.hidden = !(state.tasks.length > 0 && filtersActive && visibleTasks.length === 0);

  if (state.tasks.length === 0) {
    dom.filterSummary.textContent = "Belum ada tugas di papan.";
  } else if (filtersActive) {
    dom.filterSummary.textContent = `${visibleTasks.length} dari ${state.tasks.length} tugas ditampilkan.`;
  } else {
    dom.filterSummary.textContent = `${state.tasks.length} tugas di papan.`;
  }

  const isManualSort = state.prefs.sortBy === "manual";
  dom.restoreManualSort.hidden = isManualSort;

  if (!isManualSort) {
    dom.boardHintText.textContent =
      "Pengurutan otomatis aktif. Kembali ke urutan manual untuk mengaktifkan drag-and-drop.";
  } else if (filtersActive) {
    dom.boardHintText.textContent =
      "Filter aktif. Hapus filter untuk mengatur ulang urutan dengan drag-and-drop.";
  } else {
    dom.boardHintText.textContent =
      "Tarik kartu untuk mengatur posisi, atau gunakan menu kartu untuk memindahkan & mengurutkan.";
  }
}

/* -------------------------------------------------------------------------- */
/* Dialog lifecycle (light-dismiss fallback + focus management)                */
/* -------------------------------------------------------------------------- */

function openDialog(dialog, trigger = document.activeElement) {
  if (dialog.open) return false;
  dialog.removeAttribute("data-closing");
  state.dialogTriggers.set(dialog, trigger instanceof HTMLElement ? trigger : document.activeElement);
  dialog.showModal();
  return true;
}

function closeDialog(dialog, { restoreFocus = true } = {}) {
  if (!dialog.open) return;
  if (!restoreFocus) state.skipRestoreFocus.add(dialog);
  closeTopLayer(dialog);
}

function handleDialogClose(dialog) {
  const trigger = state.dialogTriggers.get(dialog);
  const skip = state.skipRestoreFocus.has(dialog);
  state.skipRestoreFocus.delete(dialog);
  state.dialogTriggers.delete(dialog);

  if (dialog === dom.taskDialog) {
    state.editingId = null;
    state.draftSubtasks = [];
    clearFormErrors(dom);
  }
  if (dialog === dom.confirmDialog) {
    state.confirm = null;
  }

  if (!skip && canRestoreFocus(trigger)) {
    trigger.focus();
  }

  flushQueuedToast();
}

function attachDialogGuards(dialog) {
  // Route Esc & native closedby light-dismiss through animated closeTopLayer()
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDialog(dialog);
  });

  dialog.addEventListener("close", () => handleDialogClose(dialog));

  // Mandatory fallback when <dialog closedby="any"> is unsupported (e.g., Safari)
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (inside) return;
      closeDialog(dialog);
    });
  }
}

/* -------------------------------------------------------------------------- */
/* Task dialog & subtask editor                                                */
/* -------------------------------------------------------------------------- */

function openNewTask(defaultStatus = "todo", trigger = document.activeElement, prefillTitle = "") {
  if (!ensureWritable()) return;
  state.editingId = null;
  state.draftSubtasks = [];
  populateTaskForm(dom, null, {
    defaultStatus: STATUSES.includes(defaultStatus) ? defaultStatus : "todo",
    prefillTitle,
  });
  renderSubtaskEditor(dom, state.draftSubtasks);
  if (openDialog(dom.taskDialog, trigger)) {
    dom.fields.title.focus();
  }
}

function openEditTask(taskId, trigger = document.activeElement) {
  if (!ensureWritable()) return;
  const task = getTaskById(state.tasks, taskId);
  if (!task) {
    showToast("Tugas tidak ditemukan.", { type: "error" });
    return;
  }
  state.editingId = task.id;
  state.draftSubtasks = task.subtasks.map((item) => ({ ...item }));
  populateTaskForm(dom, task, { defaultStatus: task.status });
  renderSubtaskEditor(dom, state.draftSubtasks);
  if (openDialog(dom.taskDialog, trigger)) {
    dom.fields.title.focus();
  }
}

function addDraftSubtask() {
  const text = dom.subtaskDraftInput.value.trim();
  if (!text) {
    dom.subtaskDraftInput.focus();
    return;
  }
  if (state.draftSubtasks.length >= LIMITS.subtasks) {
    showToast(`Maksimal ${LIMITS.subtasks} langkah per tugas.`, { type: "error" });
    return;
  }
  state.draftSubtasks.push({
    id: createTaskId("sub"),
    title: text.slice(0, LIMITS.subtaskTitle),
    done: false,
  });
  dom.subtaskDraftInput.value = "";
  renderSubtaskEditor(dom, state.draftSubtasks);
  dom.subtaskDraftInput.focus();
}

function handleTaskSubmit(event) {
  event.preventDefault();
  if (!ensureWritable()) return;

  // Commit pending subtask text if user typed one without pressing Tambah
  const pendingSub = dom.subtaskDraftInput.value.trim();
  if (pendingSub && state.draftSubtasks.length < LIMITS.subtasks) {
    state.draftSubtasks.push({
      id: createTaskId("sub"),
      title: pendingSub.slice(0, LIMITS.subtaskTitle),
      done: false,
    });
    dom.subtaskDraftInput.value = "";
  }

  const values = readTaskForm(dom, state.draftSubtasks);
  const editingId = state.editingId;
  const result = editingId ? updateTask(state.tasks, editingId, values) : addTask(state.tasks, values);

  if (!result.task) {
    showFormErrors(dom, result.errors);
    return;
  }

  state.tasks = result.tasks;
  const savedTask = result.task;
  const trigger = state.dialogTriggers.get(dom.taskDialog);

  // If newly added task would be hidden by active filters, clear filters so it's immediately visible
  let filtersCleared = false;
  if (!editingId && hasActiveFilters(state.filters)) {
    const visibleCheck = getVisibleTasks([savedTask], state.filters);
    if (visibleCheck.length === 0) {
      state.filters = { query: "", priority: "all", label: "all", due: "all" };
      filtersCleared = true;
    }
  }

  highlightTask(savedTask.id);
  closeDialog(dom.taskDialog, { restoreFocus: false });
  withViewTransition(() => {
    renderAll();
    if (editingId) {
      if (!focusTaskTitle(dom.board, savedTask.id)) dom.newTaskButton.focus();
    } else if (canRestoreFocus(trigger)) {
      trigger.focus();
    } else {
      dom.newTaskButton.focus();
    }
  });

  const msg = editingId
    ? "Perubahan tugas disimpan."
    : filtersCleared
      ? "Tugas baru dibuat. Filter dibersihkan agar kartu terlihat."
      : "Tugas baru dibuat.";
  persist(msg);
}

/* -------------------------------------------------------------------------- */
/* Confirmation dialog flows (Delete, Clear Done, Reset, Import)               */
/* -------------------------------------------------------------------------- */

function openConfirm({ type, payload = null, trigger = document.activeElement, title, message, actionLabel, icon = "trash" }) {
  state.confirm = { type, payload };
  dom.confirmTitle.textContent = title;
  dom.confirmMessage.textContent = message;
  dom.confirmAction.textContent = actionLabel;
  dom.confirmIcon?.setAttribute("href", `#icon-${icon}`);
  if (openDialog(dom.confirmDialog, trigger)) {
    dom.confirmCancel.focus();
  }
}

function requestTaskDelete(taskId, trigger = document.activeElement) {
  if (!ensureWritable()) return;
  const task = getTaskById(state.tasks, taskId);
  if (!task) return;
  openConfirm({
    type: "delete",
    payload: { taskId },
    trigger,
    eyebrow: "Hapus tugas",
    title: "Hapus tugas ini?",
    message: `"${task.title}" akan dihapus dari papan. Anda tetap dapat mengurungkannya sesaat lewat notifikasi.`,
    actionLabel: "Hapus tugas",
    icon: "trash",
  });
}

function requestClearDone(trigger = dom.clearDoneButton) {
  if (!ensureWritable()) return;
  const doneCount = state.tasks.filter((task) => task.status === "done").length;
  if (doneCount === 0) return;
  openConfirm({
    type: "clear-done",
    trigger,
    eyebrow: "Bersihkan Done",
    title: `Hapus ${doneCount} tugas selesai?`,
    message: "Semua kartu di kolom Done akan dihapus dari papan. Anda dapat mengurungkannya lewat notifikasi.",
    actionLabel: "Bersihkan Done",
    icon: "trash",
  });
}

function requestStorageReset(trigger = dom.storageResetButton) {
  openConfirm({
    type: "reset",
    trigger,
    eyebrow: "Data lokal",
    title: "Reset data lokal?",
    message: "Data lama yang rusak akan diganti dengan papan kosong. Tindakan ini tidak dapat dibatalkan.",
    actionLabel: "Reset data",
    icon: "alert",
  });
}

function requestImportConfirm(importedTasks, skipped, trigger = dom.importJsonButton) {
  const skippedNote = skipped > 0 ? ` (${skipped} entri tidak valid dilewati)` : "";
  openConfirm({
    type: "import",
    payload: { importedTasks },
    trigger,
    eyebrow: "Impor cadangan",
    title: `Impor ${importedTasks.length} tugas?`,
    message: `Papan saat ini (${state.tasks.length} tugas) akan diganti dengan ${importedTasks.length} tugas dari file JSON${skippedNote}.`,
    actionLabel: "Ganti & impor",
    icon: "upload",
  });
}

function handleConfirmAction() {
  const pending = state.confirm;
  if (!pending) return;

  state.confirm = null;
  closeDialog(dom.confirmDialog, { restoreFocus: false });

  if (pending.type === "delete") {
    const taskId = pending.payload?.taskId;
    const existing = getTaskById(state.tasks, taskId);
    if (!existing) return;

    const snapshot = state.tasks.map((item) => ({ ...item, subtasks: item.subtasks.map((s) => ({ ...s })) }));

    if (dom.taskDialog.open) {
      closeDialog(dom.taskDialog, { restoreFocus: false });
    }

    state.tasks = deleteTask(state.tasks, taskId);
    withViewTransition(() => renderAll());
    persist(`"${existing.title}" dihapus.`, {
      onUndo: () => {
        state.tasks = snapshot;
        highlightTask(existing.id);
        withViewTransition(() => renderAll());
        persist(`"${existing.title}" dikembalikan.`);
      },
    });
    dom.newTaskButton.focus();
    return;
  }

  if (pending.type === "clear-done") {
    const snapshot = state.tasks.map((item) => ({ ...item, subtasks: item.subtasks.map((s) => ({ ...s })) }));
    const result = clearColumnTasks(state.tasks, "done");
    if (!result.removed.length) return;

    state.tasks = result.tasks;
    withViewTransition(() => renderAll());
    persist(`${result.removed.length} tugas di kolom Done dibersihkan.`, {
      onUndo: () => {
        state.tasks = snapshot;
        withViewTransition(() => renderAll());
        persist(`${result.removed.length} tugas Done dikembalikan.`);
      },
    });
    dom.newTaskButton.focus();
    return;
  }

  if (pending.type === "import") {
    const importedTasks = pending.payload?.importedTasks || [];
    const snapshot = state.tasks.map((item) => ({ ...item, subtasks: item.subtasks.map((s) => ({ ...s })) }));

    if (dom.settingsDialog.open) {
      closeDialog(dom.settingsDialog, { restoreFocus: false });
    }

    state.tasks = importedTasks;
    state.storageLocked = false;
    state.loadStatus = "ready";
    state.filters = { query: "", priority: "all", label: "all", due: "all" };
    renderAll();
    persist(`${importedTasks.length} tugas berhasil diimpor.`, {
      onUndo: () => {
        state.tasks = snapshot;
        renderAll();
        persist("Impor dibatalkan. Data sebelumnya dikembalikan.");
      },
    });
    dom.newTaskButton.focus();
    return;
  }

  if (pending.type === "reset") {
    const result = saveTasks([]);
    if (!result.ok) {
      setSaveStatus("error");
      showStorageNotice(dom, result.message, state.storageLocked);
      showToast(result.message, { type: "error", duration: 5200 });
      return;
    }

    state.tasks = [];
    state.storageLocked = false;
    state.loadStatus = "ready";
    state.filters = { query: "", priority: "all", label: "all", due: "all" };
    hideStorageNotice(dom);
    setSaveStatus("saved", new Date());
    renderAll();
    showToast("Data lokal direset. Papan sekarang kosong.");
    dom.newTaskButton.focus();
  }
}

/* -------------------------------------------------------------------------- */
/* Inline quick-add per column                                                 */
/* -------------------------------------------------------------------------- */

function closeAllQuickAdd() {
  document.querySelectorAll(".quick-add-form").forEach((form) => {
    form.hidden = true;
    form.reset();
  });
  document.querySelectorAll(".quick-add-trigger").forEach((trigger) => {
    trigger.hidden = false;
  });
}

function openQuickAdd(status) {
  if (!ensureWritable()) return;
  closeAllQuickAdd();
  const column = dom.columns[status];
  if (!column) return;
  const trigger = column.querySelector(`[data-quick-open="${status}"]`);
  const form = column.querySelector(`[data-quick-form="${status}"]`);
  const input = form?.querySelector(".quick-add-input");
  if (!trigger || !form || !input) return;

  trigger.hidden = true;
  form.hidden = false;
  input.focus();
}

function handleQuickAddSubmit(form) {
  if (!ensureWritable()) return;
  const status = form.dataset.quickForm;
  const input = form.querySelector(".quick-add-input");
  const title = input?.value.trim() || "";
  if (!title) {
    input?.focus();
    return;
  }

  const result = addTask(state.tasks, {
    title,
    description: "",
    status,
    priority: "medium",
    label: "",
    dueDate: "",
    subtasks: [],
  });

  if (!result.task) {
    showToast(result.errors.title || "Gagal menambah tugas.", { type: "error" });
    return;
  }

  state.tasks = result.tasks;
  if (hasActiveFilters(state.filters) && getVisibleTasks([result.task], state.filters).length === 0) {
    state.filters = { query: "", priority: "all", label: "all", due: "all" };
  }

  highlightTask(result.task.id);
  form.reset();
  withViewTransition(() => renderAll());
  persist(`"${result.task.title}" ditambahkan ke ${STATUS_LABELS[status]}.`);
  input?.focus();
}

/* -------------------------------------------------------------------------- */
/* Board interactions & Drag-and-Drop                                          */
/* -------------------------------------------------------------------------- */

function closeAllMenus(except = null) {
  document.querySelectorAll("details.card-menu[open]").forEach((menu) => {
    if (menu !== except) menu.open = false;
  });
}

function moveTaskToStatus(taskId, toStatus) {
  if (!ensureWritable() || !STATUSES.includes(toStatus)) return;
  const result = moveTask(state.tasks, taskId, toStatus, null, "end");
  if (!result.changed) return;

  state.tasks = result.tasks;
  highlightTask(taskId);
  withViewTransition(() => {
    renderAll();
    if (!focusTaskTitle(dom.board, taskId)) dom.newTaskButton.focus();
  });
  persist(`Tugas dipindahkan ke ${STATUS_LABELS[toStatus]}.`);
}

function reorderTaskInColumn(taskId, delta) {
  if (!ensureWritable()) return;
  if (hasActiveFilters(state.filters) || state.prefs.sortBy !== "manual") {
    showToast("Pengurutan manual hanya aktif tanpa filter pada mode Urutan manual.", { type: "error" });
    return;
  }
  const result = reorderTaskByOffset(state.tasks, taskId, delta);
  if (!result.changed) return;

  state.tasks = result.tasks;
  highlightTask(taskId);
  withViewTransition(() => {
    renderAll();
    focusTaskTitle(dom.board, taskId);
  });
  persist(delta < 0 ? "Kartu dinaikkan." : "Kartu diturunkan.");
}

function duplicateBoardTask(taskId) {
  if (!ensureWritable()) return;
  const result = duplicateTask(state.tasks, taskId);
  if (!result.task) return;

  state.tasks = result.tasks;
  highlightTask(result.task.id);
  withViewTransition(() => {
    renderAll();
    focusTaskTitle(dom.board, result.task.id);
  });
  persist("Tugas diduplikat.");
}

function handleBoardClick(event) {
  const addButton = event.target.closest("[data-add-status]");
  if (addButton) {
    openNewTask(addButton.dataset.addStatus, addButton);
    return;
  }

  const quickOpen = event.target.closest("[data-quick-open]");
  if (quickOpen) {
    openQuickAdd(quickOpen.dataset.quickOpen);
    return;
  }

  const quickCancel = event.target.closest("[data-quick-cancel]");
  if (quickCancel) {
    const status = quickCancel.dataset.quickCancel;
    closeAllQuickAdd();
    dom.columns[status]?.querySelector(`[data-quick-open="${status}"]`)?.focus();
    return;
  }

  const quickExpand = event.target.closest("[data-quick-expand]");
  if (quickExpand) {
    const status = quickExpand.dataset.quickExpand;
    const form = dom.columns[status]?.querySelector(`[data-quick-form="${status}"]`);
    const draftTitle = form?.querySelector(".quick-add-input")?.value.trim() || "";
    closeAllQuickAdd();
    openNewTask(status, dom.columns[status]?.querySelector(`[data-add-status="${status}"]`), draftTitle);
    return;
  }

  const action = event.target.closest("[data-action]");
  if (!action) return;
  const card = action.closest(".task-card");
  if (!card) return;

  const taskId = card.dataset.taskId;
  const trigger = card.querySelector(".task-title-button") || action;

  if (action.dataset.action === "edit") {
    closeAllMenus();
    openEditTask(taskId, trigger);
    return;
  }

  if (action.dataset.action === "move") {
    closeAllMenus();
    moveTaskToStatus(taskId, action.dataset.status);
    return;
  }

  if (action.dataset.action === "move-up") {
    closeAllMenus();
    reorderTaskInColumn(taskId, -1);
    return;
  }

  if (action.dataset.action === "move-down") {
    closeAllMenus();
    reorderTaskInColumn(taskId, 1);
    return;
  }

  if (action.dataset.action === "duplicate") {
    closeAllMenus();
    duplicateBoardTask(taskId);
    return;
  }

  if (action.dataset.action === "delete") {
    closeAllMenus();
    requestTaskDelete(taskId, trigger);
  }
}

function clearDragFeedback() {
  dom.board.querySelectorAll(".board-column").forEach((column) => {
    column.classList.remove("is-drop-over");
  });
  dom.board.querySelectorAll(".task-card").forEach((card) => {
    card.classList.remove("drop-before", "drop-after");
  });
}

function canDragNow() {
  return !state.storageLocked && !hasActiveFilters(state.filters) && state.prefs.sortBy === "manual";
}

function handleDragStart(event) {
  if (!canDragNow()) {
    event.preventDefault();
    return;
  }

  const card = event.target.closest(".task-card");
  if (!card) return;
  if (event.target.closest("button, summary, a, input, select, textarea")) {
    event.preventDefault();
    return;
  }

  closeAllMenus();
  state.drag = { id: card.dataset.taskId, sourceStatus: card.dataset.status };
  card.classList.add("is-dragging");

  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", card.dataset.taskId);
  }
}

function handleDragOver(event) {
  if (!state.drag || !event.target.closest(".board-column")) return;

  event.preventDefault();
  clearDragFeedback();

  const column = event.target.closest(".board-column");
  column.classList.add("is-drop-over");
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";

  const targetCard = event.target.closest(".task-card");
  if (!targetCard || targetCard.classList.contains("is-dragging")) return;

  const rect = targetCard.getBoundingClientRect();
  targetCard.classList.add(event.clientY < rect.top + rect.height / 2 ? "drop-before" : "drop-after");
}

function handleDrop(event) {
  if (!state.drag) return;
  const column = event.target.closest(".board-column");
  if (!column) return;

  event.preventDefault();

  if (!canDragNow()) {
    state.drag = null;
    clearDragFeedback();
    return;
  }

  const draggedId = state.drag.id;
  const sourceStatus = state.drag.sourceStatus;
  const targetCard = event.target.closest(".task-card");

  if (targetCard?.dataset.taskId === draggedId) {
    state.drag = null;
    clearDragFeedback();
    return;
  }

  const toStatus = column.dataset.status;
  let targetId = null;
  let position = "end";

  if (targetCard) {
    targetId = targetCard.dataset.taskId;
    const rect = targetCard.getBoundingClientRect();
    position = event.clientY < rect.top + rect.height / 2 ? "before" : "after";
  }

  state.drag = null;
  clearDragFeedback();

  const result = moveTask(state.tasks, draggedId, toStatus, targetId, position);
  if (!result.changed) return;

  state.tasks = result.tasks;
  highlightTask(draggedId);
  withViewTransition(() => renderAll());
  persist(
    sourceStatus === toStatus
      ? "Urutan tugas diperbarui."
      : `Tugas dipindahkan ke ${STATUS_LABELS[toStatus]}.`,
  );
}

function handleDragEnd() {
  dom.board.querySelectorAll(".is-dragging").forEach((card) => card.classList.remove("is-dragging"));
  clearDragFeedback();
  state.drag = null;
}

/* -------------------------------------------------------------------------- */
/* Post-interaction validation ARIA sync (validate-input-after-interaction)    */
/* -------------------------------------------------------------------------- */

function initFormValidationSync(form) {
  const supportsUserInvalid = window.CSS?.supports?.("selector(:user-invalid)");
  const dirtyMap = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();
  let errorAnnounceTimer = null;

  const setFieldValidity = (el, isInvalid, shouldAnnounce = false) => {
    const fieldName = el.name;
    const errorNode = dom.fieldErrors[fieldName];
    if (!errorNode) return;

    if (isInvalid) {
      if (!errorNode.textContent) {
        errorNode.textContent =
          fieldName === "title" ? "Judul tugas wajib diisi." : "Periksa kembali nilai kolom ini.";
      }
      el.setAttribute("aria-invalid", "true");
      el.classList.add("user-invalid-fallback");
      linkFieldError(el, true);
      flagged.add(el);

      if (shouldAnnounce && !announced.has(el)) {
        announced.add(el);
        window.clearTimeout(errorAnnounceTimer);
        errorAnnounceTimer = window.setTimeout(() => {
          announce(dom, errorNode.textContent);
        }, 450);
      }
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") === "true") {
      errorNode.textContent = "";
      el.setAttribute("aria-invalid", "false");
      el.classList.remove("user-invalid-fallback");
      linkFieldError(el, false);
      flagged.delete(el);
      announced.delete(el);
    }
  };

  const syncControl = (el, shouldAnnounce = false) => {
    if (!el.matches?.("input, select, textarea") || !el.dataset?.error) return;
    if (supportsUserInvalid) {
      const invalid = el.matches(":user-invalid") || (el.required && !el.value.trim() && flagged.has(el));
      setFieldValidity(el, invalid, shouldAnnounce);
    } else {
      const info = dirtyMap.get(el);
      if (info?.hasInteracted && info?.hasBlurred) {
        const invalid = !el.validity.valid || (el.required && !el.value.trim());
        setFieldValidity(el, invalid, shouldAnnounce);
      }
    }
  };

  form.addEventListener(
    "blur",
    (event) => {
      const target = event.target;
      if (!target.matches?.("input, select, textarea")) return;
      if (!supportsUserInvalid) {
        const info = dirtyMap.get(target) || { hasInteracted: false, hasBlurred: false };
        info.hasBlurred = true;
        dirtyMap.set(target, info);
      }
      syncControl(target, true);
    },
    true,
  );

  form.addEventListener("input", (event) => {
    const target = event.target;
    if (!target.matches?.("input, select, textarea")) return;
    if (!supportsUserInvalid) {
      const info = dirtyMap.get(target) || { hasInteracted: false, hasBlurred: false };
      info.hasInteracted = true;
      dirtyMap.set(target, info);
    }
    if (target.getAttribute("aria-invalid") === "true") {
      const stillInvalid = !target.validity.valid || (target.required && !target.value.trim());
      if (!stillInvalid) setFieldValidity(target, false);
    }
    dom.formError.hidden = true;
    dom.formError.textContent = "";
  });

  form.addEventListener("reset", () => {
    window.setTimeout(() => {
      [...form.elements].forEach((el) => {
        if (!el.matches?.("input, select, textarea")) return;
        dirtyMap.delete(el);
        flagged.delete(el);
        announced.delete(el);
        el.setAttribute("aria-invalid", "false");
        el.classList.remove("user-invalid-fallback");
        linkFieldError(el, false);
      });
    });
  });
}

/* -------------------------------------------------------------------------- */
/* Export / Import JSON                                                        */
/* -------------------------------------------------------------------------- */

function exportTasksAsJson() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    tasks: state.tasks,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `kanban-board-${getTodayISO()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast(`Cadangan ${state.tasks.length} tugas diunduh.`);
}

async function handleImportFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const result = parseImportedTasks(parsed);
    if (!result.ok) {
      showToast(result.message, { type: "error", duration: 4800 });
      return;
    }
    requestImportConfirm(result.tasks, result.skipped, dom.importJsonButton);
  } catch {
    showToast("File JSON tidak dapat dibaca. Pastikan format JSON valid.", { type: "error", duration: 4800 });
  } finally {
    dom.importJsonInput.value = "";
  }
}

/* -------------------------------------------------------------------------- */
/* Filters, Keyboard Shortcuts, Date Rollover & Cross-Tab Sync                 */
/* -------------------------------------------------------------------------- */

function resetFilters() {
  state.filters = { query: "", priority: "all", label: "all", due: "all" };
  renderAll();
  dom.searchInput.focus();
}

function isEditableTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

function handleDocumentKeydown(event) {
  if (event.isComposing || event.keyCode === 229) return;

  if (event.key === "Escape") {
    const openMenu = document.querySelector("details.card-menu[open]");
    if (openMenu) {
      const trigger = openMenu.querySelector("summary");
      openMenu.open = false;
      trigger?.focus();
      return;
    }

    const activeQuick = document.querySelector(".quick-add-form:not([hidden])");
    if (activeQuick) {
      const status = activeQuick.dataset.quickForm;
      closeAllQuickAdd();
      dom.columns[status]?.querySelector(`[data-quick-open="${status}"]`)?.focus();
      return;
    }

    if (document.activeElement === dom.searchInput && state.filters.query) {
      state.filters.query = "";
      dom.searchInput.value = "";
      renderAll();
      return;
    }

    return;
  }

  if (isAnyModalOpen() || event.ctrlKey || event.metaKey || event.altKey || isEditableTarget(event.target)) {
    return;
  }

  if (event.key === "n" || event.key === "N") {
    event.preventDefault();
    openNewTask("todo", dom.newTaskButton);
    return;
  }

  if (event.key === "/") {
    event.preventDefault();
    dom.searchInput.focus();
    dom.searchInput.select();
    return;
  }

  if (event.key === "?") {
    event.preventDefault();
    openDialog(dom.shortcutsDialog, dom.shortcutsButton);
  }
}

function syncSettingsControls() {
  STATUSES.forEach((status) => {
    const input = dom.wipInputs[status];
    if (input) input.value = String(state.prefs.wipLimits[status] || 0);
  });
}

function checkDateRollover() {
  const currentDay = getTodayISO();
  if (currentDay !== state.lastDayISO) {
    state.lastDayISO = currentDay;
    setTodayLabel(dom.todayLabel);
    renderAll();
  }
}

function handleStorageSync(event) {
  if (event.key === PREFS_KEY) {
    state.prefs = loadPrefs();
    syncSettingsControls();
    renderAll();
    return;
  }

  if (event.key === STORAGE_KEY) {
    const loaded = loadTasks();
    if (loaded.status === "ready" || loaded.status === "empty") {
      state.tasks = loaded.tasks;
      state.storageLocked = false;
      hideStorageNotice(dom);
      setSaveStatus("saved", new Date());
      renderAll();
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Event bindings                                                              */
/* -------------------------------------------------------------------------- */

function bindEvents() {
  [dom.taskDialog, dom.confirmDialog, dom.settingsDialog, dom.shortcutsDialog].forEach(attachDialogGuards);

  document.querySelectorAll("[data-dialog-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = byId(btn.dataset.dialogClose);
      if (target) closeDialog(target);
    });
  });

  dom.newTaskButton.addEventListener("click", () => openNewTask("todo", dom.newTaskButton));
  dom.emptyBoardCreate.addEventListener("click", () => openNewTask("todo", dom.emptyBoardCreate));
  dom.emptyBoardSamples.addEventListener("click", () => {
    if (!ensureWritable()) return;
    state.tasks = createSampleTasks();
    renderAll();
    persist("6 tugas contoh dimuat.");
  });

  dom.settingsButton.addEventListener("click", () => {
    syncSettingsControls();
    openDialog(dom.settingsDialog, dom.settingsButton);
  });

  dom.shortcutsButton.addEventListener("click", () => {
    openDialog(dom.shortcutsDialog, dom.shortcutsButton);
  });

  dom.footerShortcutsBtn.addEventListener("click", () => {
    openDialog(dom.shortcutsDialog, dom.footerShortcutsBtn);
  });

  dom.clearDoneButton.addEventListener("click", () => requestClearDone(dom.clearDoneButton));

  dom.densityButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.prefs.density = btn.dataset.density === "compact" ? "compact" : "comfortable";
      persistPrefs();
      withViewTransition(() => renderAll());
    });
  });

  // Quick-filter metric tiles
  dom.quickFilterDue.addEventListener("click", () => {
    state.filters.due = state.filters.due === "soon" || state.filters.due === "overdue" ? "all" : "soon";
    withViewTransition(() => renderAll());
  });

  dom.quickFilterHigh.addEventListener("click", () => {
    state.filters.priority = state.filters.priority === "high" ? "all" : "high";
    withViewTransition(() => renderAll());
  });

  // Filter bar controls
  dom.searchInput.addEventListener("input", () => {
    state.filters.query = dom.searchInput.value;
    renderAll();
  });

  dom.clearSearch.addEventListener("click", () => {
    state.filters.query = "";
    dom.searchInput.value = "";
    withViewTransition(() => renderAll());
    dom.searchInput.focus();
  });

  dom.priorityFilter.addEventListener("change", () => {
    state.filters.priority = dom.priorityFilter.value;
    withViewTransition(() => renderAll());
  });

  dom.labelFilter.addEventListener("change", () => {
    state.filters.label = dom.labelFilter.value;
    withViewTransition(() => renderAll());
  });

  dom.dueFilter.addEventListener("change", () => {
    state.filters.due = dom.dueFilter.value;
    withViewTransition(() => renderAll());
  });

  dom.sortSelect.addEventListener("change", () => {
    state.prefs.sortBy = dom.sortSelect.value;
    persistPrefs();
    withViewTransition(() => renderAll());
  });

  dom.restoreManualSort.addEventListener("click", () => {
    state.prefs.sortBy = "manual";
    persistPrefs();
    withViewTransition(() => renderAll());
  });

  dom.activeFilterChips.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-remove-filter]");
    if (!btn) return;
    const key = btn.dataset.removeFilter;
    if (key === "query") state.filters.query = "";
    else if (key in state.filters) state.filters[key] = "all";
    withViewTransition(() => renderAll());
  });

  dom.emptyFilterClear.addEventListener("click", resetFilters);
  dom.clearFilters.addEventListener("click", resetFilters);

  // Board clicks, inline subtask toggles, quick-add submit, and Drag-and-Drop
  dom.board.addEventListener("click", handleBoardClick);
  dom.board.addEventListener("change", (event) => {
    const checkbox = event.target.closest("[data-card-subtask-toggle]");
    if (!checkbox) return;
    if (!ensureWritable()) {
      checkbox.checked = !checkbox.checked;
      return;
    }
    const taskId = checkbox.dataset.taskId;
    const subtaskId = checkbox.dataset.cardSubtaskToggle;
    const result = toggleTaskSubtask(state.tasks, taskId, subtaskId);
    if (!result.changed) return;
    state.tasks = result.tasks;
    renderAll();
    persist();
    const restored = dom.board.querySelector(
      `[data-card-subtask-toggle="${CSS.escape(subtaskId)}"][data-task-id="${CSS.escape(taskId)}"]`,
    );
    restored?.focus();
  });
  dom.board.addEventListener("submit", (event) => {
    const form = event.target.closest(".quick-add-form");
    if (!form) return;
    event.preventDefault();
    handleQuickAddSubmit(form);
  });
  dom.board.addEventListener("dragstart", handleDragStart);
  dom.board.addEventListener("dragover", handleDragOver);
  dom.board.addEventListener("drop", handleDrop);
  dom.board.addEventListener("dragend", handleDragEnd);

  // Task dialog interactions
  dom.taskForm.addEventListener("submit", handleTaskSubmit);
  dom.fields.title.addEventListener("input", () => renderCharCounters(dom));
  dom.fields.description.addEventListener("input", () => renderCharCounters(dom));
  dom.fields.dueDate.addEventListener("change", () => renderCharCounters(dom));

  dom.taskForm.addEventListener("click", (event) => {
    const duePreset = event.target.closest("[data-due-preset]");
    if (duePreset) {
      const value = duePreset.dataset.duePreset;
      dom.fields.dueDate.value = value === "clear" ? "" : offsetDateISO(Number(value));
      renderCharCounters(dom);
      return;
    }

    const labelPick = event.target.closest("[data-label-pick]");
    if (labelPick) {
      dom.fields.label.value = labelPick.dataset.labelPick;
      dom.fields.label.focus();
      return;
    }

    const removeSub = event.target.closest("[data-subtask-remove]");
    if (removeSub) {
      const id = removeSub.dataset.subtaskRemove;
      state.draftSubtasks = state.draftSubtasks.filter((item) => item.id !== id);
      renderSubtaskEditor(dom, state.draftSubtasks);
    }
  });

  dom.subtaskEditorList.addEventListener("change", (event) => {
    const checkbox = event.target.closest("[data-subtask-toggle]");
    if (!checkbox) return;
    const id = checkbox.dataset.subtaskToggle;
    state.draftSubtasks = state.draftSubtasks.map((item) =>
      item.id === id ? { ...item, done: checkbox.checked } : item,
    );
    renderSubtaskEditor(dom, state.draftSubtasks);
  });

  dom.addSubtaskButton.addEventListener("click", addDraftSubtask);
  dom.subtaskDraftInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addDraftSubtask();
    }
  });

  dom.deleteTaskButton.addEventListener("click", () => {
    if (state.editingId) requestTaskDelete(state.editingId, dom.deleteTaskButton);
  });

  initFormValidationSync(dom.taskForm);

  // Confirmation dialog buttons
  dom.confirmCancel.addEventListener("click", () => closeDialog(dom.confirmDialog));
  dom.confirmAction.addEventListener("click", handleConfirmAction);
  dom.storageResetButton.addEventListener("click", () => requestStorageReset(dom.storageResetButton));

  // Settings dialog controls
  STATUSES.forEach((status) => {
    const input = dom.wipInputs[status];
    input?.addEventListener("change", () => {
      const raw = Number.parseInt(input.value, 10);
      const safe = Number.isFinite(raw) ? Math.min(LIMITS.wipMax, Math.max(0, raw)) : 0;
      input.value = String(safe);
      state.prefs = normalizePrefs({
        ...state.prefs,
        wipLimits: {
          ...state.prefs.wipLimits,
          [status]: safe,
        },
      });
      persistPrefs();
      renderAll();
    });
  });

  dom.exportJsonButton.addEventListener("click", exportTasksAsJson);
  dom.importJsonButton.addEventListener("click", () => dom.importJsonInput.click());
  dom.importJsonInput.addEventListener("change", () => {
    const file = dom.importJsonInput.files?.[0];
    if (file) handleImportFile(file);
  });

  // Toast pause on hover/focus & undo/dismiss handling
  dom.toast.addEventListener("mouseenter", () => {
    state.toastPaused = true;
  });
  dom.toast.addEventListener("mouseleave", () => {
    state.toastPaused = false;
  });
  dom.toast.addEventListener("focusin", () => {
    state.toastPaused = true;
  });
  dom.toast.addEventListener("focusout", () => {
    state.toastPaused = false;
  });

  dom.toastUndo.addEventListener("click", () => {
    const action = state.undoAction;
    hideToastImmediate();
    if (typeof action === "function") action();
  });

  dom.toastDismiss.addEventListener("click", (event) => {
    if (!supportsPopover) {
      event.preventDefault();
      hideToastImmediate();
    } else if (!supportsTopLayerExit()) {
      event.preventDefault();
      closeTopLayer(dom.toast);
    }
    dom.newTaskButton.focus();
  });

  // Global document listeners
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".card-menu")) closeAllMenus();
  });

  document.addEventListener(
    "toggle",
    (event) => {
      if (!(event.target instanceof HTMLDetailsElement)) return;
      if (event.target.matches(".card-menu")) {
        if (event.target.open) {
          closeAllMenus(event.target);
          const rect = event.target.getBoundingClientRect();
          const spaceBelow = window.innerHeight - rect.bottom;
          event.target.classList.toggle("opens-up", spaceBelow < 270);
        } else {
          event.target.classList.remove("opens-up");
        }
        return;
      }
      if (event.target.matches(".card-subtasks")) {
        const taskId = event.target.dataset.subtasksFor;
        if (!taskId) return;
        if (event.target.open) state.expandedSubtasks.add(taskId);
        else state.expandedSubtasks.delete(taskId);
      }
    },
    true,
  );

  document.addEventListener("keydown", handleDocumentKeydown);
  window.addEventListener("storage", handleStorageSync);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkDateRollover();
  });
  window.setInterval(checkDateRollover, 60_000);
}

/* -------------------------------------------------------------------------- */
/* Initialize                                                                  */
/* -------------------------------------------------------------------------- */

function initialize() {
  setTodayLabel(dom.todayLabel);

  const loaded = loadTasks();
  state.tasks = loaded.tasks;

  if (loaded.status === "empty") {
    state.tasks = createSampleTasks();
    state.sampleLoaded = true;
    const saved = saveTasks(state.tasks);
    if (saved.ok) {
      state.loadStatus = "ready";
      state.lastSavedAt = new Date();
      state.saveStatus = "saved";
    } else {
      state.loadStatus = "ready";
      state.saveStatus = "unavailable";
      showStorageNotice(dom, saved.message, false);
    }
  } else if (loaded.status === "partial") {
    state.loadStatus = "partial";
    state.saveStatus = "warning";
    showStorageNotice(dom, loaded.message, false);
  } else if (loaded.status === "corrupt") {
    state.loadStatus = "corrupt";
    state.saveStatus = "warning";
    state.storageLocked = true;
    showStorageNotice(dom, loaded.message, true);
  } else if (loaded.status === "unavailable") {
    state.loadStatus = "unavailable";
    state.saveStatus = "unavailable";
    showStorageNotice(dom, loaded.message, false);
  } else {
    state.loadStatus = "ready";
    state.saveStatus = "saved";
  }

  bindEvents();
  syncSettingsControls();
  renderAll();
  renderSaveState(dom.saveState, state.saveStatus, state.lastSavedAt);

  if (state.sampleLoaded && state.saveStatus === "saved") {
    showToast("6 tugas contoh dimuat untuk membantu Anda memulai.", { duration: 4200 });
  }
}

initialize();
