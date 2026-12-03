import {
  api,
  ApiError,
  getApiMode,
  getRequestLogs,
  isPreviewMode,
  resetPreviewData,
  subscribeRequestLog,
  tryConnectLiveApi,
} from "./api.js";
import {
  elements as el,
  closeDialog,
  fillTaskForm,
  formatCount,
  hideToast,
  pauseToastTimer,
  renderApiLogs,
  renderDetailDialog,
  renderPagination,
  renderSummary,
  renderTasks,
  resetTaskForm,
  resumeToastTimer,
  setApiStatus,
  setDeleteBusy,
  setDeleteTarget,
  setDescriptionCount,
  setFieldValidation,
  setFiltersActive,
  setListBusy,
  setResultSummary,
  setSummaryLoading,
  setTaskDialogMode,
  setTaskFormBusy,
  showDeleteError,
  showDirtyConfirm,
  showEmpty,
  showError,
  showLoading,
  showTaskFormErrors,
  showToast,
  STATUS_LABELS,
  PRIORITY_LABELS,
} from "./ui.js";

const PAGE_SIZE = 8;
const DEFAULT_SORT = "created_at";
const DEFAULT_ORDER = "desc";
const DEFAULT_SORT_VALUE = `${DEFAULT_SORT}:${DEFAULT_ORDER}`;
const DEFAULT_FILTERS = Object.freeze({
  q: "",
  status: "",
  priority: "",
  sort: DEFAULT_SORT,
  order: DEFAULT_ORDER,
});

const state = {
  filters: { ...DEFAULT_FILTERS },
  page: 1,
  limit: PAGE_SIZE,
  tasks: [],
  pagination: null,
  summary: { total: 0, todo: 0, in_progress: 0, done: 0 },
  hasLoadedOnce: false,
  loading: false,
  controller: null,
  searchTimer: null,
  editingId: null,
  initialFormSnapshot: null,
  taskDialogTrigger: null,
  detailTargetId: null,
  detailDialogTrigger: null,
  deleteTarget: null,
  deleteDialogTrigger: null,
  pendingFocus: null,
  saving: false,
  deleting: false,
};

function readFiltersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const q = (params.get("q") || "").slice(0, 100);
  const status = params.get("status") || "";
  const priority = params.get("priority") || "";
  const rawSort = params.get("sort") || DEFAULT_SORT;
  const rawOrder = params.get("order") || DEFAULT_ORDER;
  const rawPage = Number(params.get("page") || "1");

  state.filters = {
    q,
    status: status in STATUS_LABELS ? status : "",
    priority: priority in PRIORITY_LABELS ? priority : "",
    sort: ["created_at", "priority", "due_date"].includes(rawSort) ? rawSort : DEFAULT_SORT,
    order: rawOrder === "asc" ? "asc" : DEFAULT_ORDER,
  };
  state.page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  el.searchInput.value = state.filters.q;
  el.statusFilter.value = state.filters.status;
  el.priorityFilter.value = state.filters.priority;
  el.sortSelect.value = `${state.filters.sort}:${state.filters.order}`;
}

function syncUrlFromState() {
  const current = new URLSearchParams(window.location.search);
  const next = new URLSearchParams();
  if (current.get("preview") === "1") next.set("preview", "1");
  if (state.filters.q.trim()) next.set("q", state.filters.q.trim());
  if (state.filters.status) next.set("status", state.filters.status);
  if (state.filters.priority) next.set("priority", state.filters.priority);
  if (state.filters.sort !== DEFAULT_SORT || state.filters.order !== DEFAULT_ORDER) {
    next.set("sort", state.filters.sort);
    next.set("order", state.filters.order);
  }
  if (state.page > 1) next.set("page", String(state.page));

  const query = next.toString();
  const target = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  window.history.replaceState(null, "", target);
}

function hasActiveFilters() {
  return (
    Boolean(state.filters.q.trim()) ||
    Boolean(state.filters.status) ||
    Boolean(state.filters.priority) ||
    state.filters.sort !== DEFAULT_SORT ||
    state.filters.order !== DEFAULT_ORDER
  );
}

function queryParams() {
  return {
    q: state.filters.q.trim(),
    status: state.filters.status,
    priority: state.filters.priority,
    sort: state.filters.sort,
    order: state.filters.order,
    page: state.page,
    limit: state.limit,
  };
}

function refreshFilterControls() {
  const active = hasActiveFilters();
  setFiltersActive(active);
  el.resetFilters.hidden = !active;
  el.emptyResetButton.hidden = !active;
}

function resultCountText(total) {
  const filtered = hasActiveFilters();
  if (total === 0) {
    return filtered ? "Tidak ada tugas yang cocok dengan filter." : "Belum ada tugas tersimpan.";
  }
  return filtered
    ? `${formatCount(total)} tugas cocok dengan filter aktif.`
    : isPreviewMode()
      ? `${formatCount(total)} tugas contoh pada penyimpanan preview browser.`
      : `${formatCount(total)} tugas tersimpan di database.`;
}

function syncConnectionBadge() {
  if (getApiMode() === "preview") {
    setApiStatus("preview", "Mode preview");
  } else {
    setApiStatus("online", "API terhubung");
  }
}

function focusAfterDialog(trigger, fallback) {
  if (trigger instanceof HTMLElement && trigger.isConnected) {
    trigger.focus({ preventScroll: true });
    return;
  }
  if (fallback instanceof HTMLElement && fallback.isConnected) {
    fallback.focus({ preventScroll: true });
  }
}

function applyPendingFocus() {
  const pending = state.pendingFocus;
  if (!pending) return;
  state.pendingFocus = null;

  if (pending.type === "card-action" && pending.id) {
    const selector = `[data-action="${pending.action || "edit"}"][data-id="${CSS.escape(pending.id)}"]`;
    const match = el.taskList.querySelector(selector);
    if (match instanceof HTMLElement) {
      match.focus({ preventScroll: true });
      return;
    }
  }

  if (pending.type === "after-delete") {
    const cards = el.taskList.querySelectorAll(".task-card");
    if (cards.length > 0) {
      const targetIndex = Math.min(pending.index || 0, cards.length - 1);
      const targetBtn = cards[targetIndex].querySelector('[data-action="detail"], [data-action="edit"]');
      if (targetBtn instanceof HTMLElement) {
        targetBtn.focus({ preventScroll: true });
        return;
      }
    }
    if (!el.emptyState.hidden) {
      el.emptyAddButton.focus({ preventScroll: true });
      return;
    }
  }

  el.workspace.querySelector("h2")?.focus?.();
}

async function loadTasks({ showLoader = !state.hasLoadedOnce } = {}) {
  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;
  state.loading = true;

  if (showLoader) {
    showLoading();
    setResultSummary("Memuat tugas…");
  } else {
    setListBusy(true);
  }

  syncUrlFromState();

  try {
    const result = await api.listTasks(queryParams(), controller.signal);
    if (state.controller !== controller) return;

    if (result.pagination.total === 0 && state.page !== 1) {
      state.page = 1;
      state.loading = false;
      await loadTasks({ showLoader });
      return;
    }

    if (
      result.pagination.total_pages > 0 &&
      state.page > result.pagination.total_pages
    ) {
      state.page = result.pagination.total_pages;
      state.loading = false;
      await loadTasks({ showLoader });
      return;
    }

    state.hasLoadedOnce = true;
    state.tasks = result.data;
    state.pagination = result.pagination;
    state.summary = result.summary;

    renderSummary(result.summary, state.filters.status);
    refreshFilterControls();
    setResultSummary(resultCountText(result.pagination.total));
    syncConnectionBadge();

    if (result.data.length === 0) {
      showEmpty(hasActiveFilters());
    } else {
      renderTasks(result.data);
      renderPagination(result.pagination, result.data.length);
    }
    applyPendingFocus();
  } catch (error) {
    if (error?.name === "AbortError") return;
    if (state.controller !== controller) return;

    const message =
      error instanceof ApiError
        ? error.message
        : "Terjadi kesalahan yang tidak terduga saat memuat tugas.";
    setApiStatus("offline", "API terputus");
    setResultSummary("Gagal memuat tugas.");
    if (!state.hasLoadedOnce || showLoader) {
      showError(message);
    } else {
      showToast(message, "error");
    }
  } finally {
    if (state.controller === controller) {
      state.loading = false;
      setListBusy(false);
    }
  }
}

async function refreshHealth() {
  try {
    const result = await api.health();
    if (result?.data?.status === "preview" || getApiMode() === "preview") {
      setApiStatus("preview", "Mode preview");
    } else if (result?.data?.database === "connected") {
      setApiStatus("online", "API terhubung");
    } else {
      setApiStatus("offline", "API terputus");
    }
  } catch {
    setApiStatus("offline", "API terputus");
  }
}

async function handleReconnectClick() {
  setApiStatus("loading", "Menghubungkan…");
  const connected = await tryConnectLiveApi();
  if (connected) {
    showToast("Terhubung ke REST API Express + SQLite.");
    await loadTasks({ showLoader: false });
  } else {
    syncConnectionBadge();
    if (isPreviewMode()) {
      setApiStatus("preview", "Mode preview");
      showToast("Server Express lokal belum aktif. Tetap di Mode preview.", "error");
    } else {
      setApiStatus("offline", "API terputus");
      showToast("Server API masih belum merespons.", "error");
    }
  }
}

function scheduleSearch() {
  if (state.searchTimer) clearTimeout(state.searchTimer);
  state.page = 1;
  refreshFilterControls();
  if (!state.filters.q.trim()) {
    state.searchTimer = null;
    loadTasks({ showLoader: !state.hasLoadedOnce });
    return;
  }
  state.searchTimer = setTimeout(() => {
    state.searchTimer = null;
    loadTasks({ showLoader: !state.hasLoadedOnce });
  }, 240);
}

function cancelPendingSearch() {
  if (state.searchTimer) {
    clearTimeout(state.searchTimer);
    state.searchTimer = null;
  }
}

function parseSort(value) {
  const [sort, order] = value.split(":");
  if (!["created_at", "priority", "due_date"].includes(sort)) {
    return { sort: "created_at", order: "desc" };
  }
  return { sort, order: order === "asc" ? "asc" : "desc" };
}

function setSortFilter(value) {
  const parsed = parseSort(value);
  state.filters.sort = parsed.sort;
  state.filters.order = parsed.order;
}

function applyStatusFilter(nextStatus) {
  cancelPendingSearch();
  const normalized = nextStatus in STATUS_LABELS ? nextStatus : "";
  state.filters.status = normalized;
  el.statusFilter.value = normalized;
  state.page = 1;
  refreshFilterControls();
  renderSummary(state.summary, state.filters.status);
  loadTasks({ showLoader: !state.hasLoadedOnce });
}

function resetFilters() {
  cancelPendingSearch();
  state.filters = { ...DEFAULT_FILTERS };
  state.page = 1;
  el.filtersForm.reset();
  el.searchInput.value = "";
  el.statusFilter.value = "";
  el.priorityFilter.value = "";
  el.sortSelect.value = DEFAULT_SORT_VALUE;
  refreshFilterControls();
  renderSummary(state.summary, "");
  loadTasks({ showLoader: !state.hasLoadedOnce });
}

function captureFormSnapshot() {
  return JSON.stringify({
    title: el.taskTitle.value,
    description: el.taskDescription.value,
    status: el.taskStatus.value,
    priority: el.taskPriority.value,
    due_date: el.taskDueDate.value,
    badInput: el.taskDueDate.validity.badInput,
  });
}

function isTaskFormDirty() {
  if (!state.initialFormSnapshot) return false;
  return captureFormSnapshot() !== state.initialFormSnapshot;
}

function openCreateDialog(trigger) {
  if (el.taskDialog.open) return;
  state.editingId = null;
  state.taskDialogTrigger = trigger;
  resetTaskForm();
  setTaskDialogMode(false);
  state.initialFormSnapshot = captureFormSnapshot();
  el.taskDialog.showModal();
  el.taskTitle.focus();
}

function openEditDialog(task, trigger) {
  if (!task || el.taskDialog.open) return;
  state.editingId = task.id;
  state.taskDialogTrigger = trigger;
  fillTaskForm(task);
  setTaskDialogMode(true);
  state.initialFormSnapshot = captureFormSnapshot();
  el.taskDialog.showModal();
  el.taskTitle.focus();
  el.taskTitle.select();
}

function openDetailDialog(task, trigger) {
  if (!task || el.detailDialog.open) return;
  state.detailTargetId = task.id;
  state.detailDialogTrigger = trigger;
  renderDetailDialog(task);
  el.detailDialog.showModal();
  el.detailEdit.focus();
}

function openDeleteDialog(task, trigger) {
  if (!task || el.deleteDialog.open) return;
  state.deleteTarget = task;
  state.deleteDialogTrigger = trigger;
  setDeleteTarget(task);
  el.deleteDialog.showModal();
  el.deleteCancel.focus();
}

function isValidDateKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1900 || year > 2200 || month < 1 || month > 12) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day >= 1 && day <= daysInMonth;
}

function collectTaskForm() {
  return {
    title: el.taskTitle.value.trim().replace(/\s+/g, " "),
    description: el.taskDescription.value.trim(),
    status: el.taskStatus.value,
    priority: el.taskPriority.value,
    due_date: el.taskDueDate.value || null,
  };
}

function validateField(name, values = collectTaskForm()) {
  if (name === "title") {
    if (!values.title) return "Judul wajib diisi.";
    if (values.title.length > 200) return "Judul maksimal 200 karakter.";
  } else if (name === "description") {
    if (values.description.length > 2_000) return "Deskripsi maksimal 2.000 karakter.";
  } else if (name === "status") {
    if (!(values.status in STATUS_LABELS)) return "Pilih status yang valid.";
  } else if (name === "priority") {
    if (!(values.priority in PRIORITY_LABELS)) return "Pilih prioritas yang valid.";
  } else if (name === "due_date") {
    if (el.taskDueDate.validity.badInput || (values.due_date && !isValidDateKey(values.due_date))) {
      return "Tenggat harus berupa tanggal yang valid.";
    }
  }
  return "";
}

function validateTaskForm(values) {
  const errors = {};
  for (const field of ["title", "description", "status", "priority", "due_date"]) {
    const msg = validateField(field, values);
    if (msg) errors[field] = msg;
  }
  return errors;
}

function fieldErrorsFromApi(error) {
  const fields = {};
  for (const detail of error?.details || []) {
    if (detail?.field && detail.field !== "body" && !fields[detail.field]) {
      fields[detail.field] = detail.message || "Nilai tidak valid.";
    }
  }
  return fields;
}

async function submitTaskForm(event) {
  event.preventDefault();
  if (state.saving) return;

  const values = collectTaskForm();
  const errors = validateTaskForm(values);
  if (Object.keys(errors).length) {
    showTaskFormErrors(errors);
    return;
  }

  const editingId = state.editingId;
  state.saving = true;
  setTaskFormBusy(true, Boolean(editingId));

  try {
    let savedTask = null;
    if (editingId) {
      const result = await api.updateTask(editingId, values);
      savedTask = result?.data;
    } else {
      const result = await api.createTask(values);
      savedTask = result?.data;
      state.page = 1;
    }

    state.saving = false;
    state.initialFormSnapshot = null;
    setTaskFormBusy(false, Boolean(editingId));
    if (savedTask?.id) {
      state.pendingFocus = {
        type: "card-action",
        action: editingId ? "edit" : "detail",
        id: savedTask.id,
      };
    }
    await closeDialog(el.taskDialog);
    showToast(editingId ? "Perubahan tugas disimpan." : "Tugas baru berhasil dibuat.");
    await loadTasks({ showLoader: false });
  } catch (error) {
    const message =
      error instanceof ApiError
        ? error.message
        : "Tugas gagal disimpan karena kesalahan yang tidak terduga.";
    showTaskFormErrors(fieldErrorsFromApi(error), message);
    if (error instanceof ApiError && error.code === "NETWORK_ERROR") {
      setApiStatus("offline", "API terputus");
    }
  } finally {
    if (el.taskDialog.open) {
      state.saving = false;
      setTaskFormBusy(false, Boolean(state.editingId));
    }
  }
}

async function changeTaskStatus(select) {
  const id = select.dataset.id;
  const nextStatus = select.value;
  const previousStatus = select.dataset.current;
  if (!id || nextStatus === previousStatus) return;

  const control = select.closest(".status-control");
  select.disabled = true;
  control.dataset.status = nextStatus;

  try {
    await api.updateTask(id, { status: nextStatus });
    select.dataset.current = nextStatus;
    state.pendingFocus = { type: "card-action", action: "status", id };
    showToast(`Status diubah menjadi ${STATUS_LABELS[nextStatus]}.`);
    await loadTasks({ showLoader: false });
  } catch (error) {
    select.value = previousStatus;
    control.dataset.status = previousStatus;
    const message =
      error instanceof ApiError
        ? error.message
        : "Status tugas gagal diubah.";
    showToast(message, "error");
    if (error instanceof ApiError && error.status === 404) {
      await loadTasks({ showLoader: false });
    } else if (error instanceof ApiError && error.code === "NETWORK_ERROR") {
      setApiStatus("offline", "API terputus");
    }
  } finally {
    if (select.isConnected) select.disabled = false;
  }
}

async function confirmDelete() {
  if (!state.deleteTarget || state.deleting) return;
  const task = state.deleteTarget;
  const deletedIndex = Math.max(0, state.tasks.findIndex((item) => item.id === task.id));
  state.deleting = true;
  setDeleteBusy(true);

  try {
    await api.deleteTask(task.id);
    state.deleting = false;
    setDeleteBusy(false);
    state.pendingFocus = { type: "after-delete", index: deletedIndex };
    await closeDialog(el.deleteDialog);
    if (state.tasks.length === 1 && state.page > 1) {
      state.page -= 1;
    }
    showToast(`Tugas "${task.title}" dihapus.`);
    await loadTasks({ showLoader: false });
  } catch (error) {
    const message =
      error instanceof ApiError ? error.message : "Tugas gagal dihapus.";
    showDeleteError(message);
    if (error instanceof ApiError && error.status === 404) {
      await closeDialog(el.deleteDialog);
      await loadTasks({ showLoader: false });
    } else if (error instanceof ApiError && error.code === "NETWORK_ERROR") {
      setApiStatus("offline", "API terputus");
    }
  } finally {
    if (el.deleteDialog.open) {
      state.deleting = false;
      setDeleteBusy(false);
    }
  }
}

async function copyTaskId(id) {
  if (!id) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(id);
      showToast(`ID ${id.slice(0, 8)} disalin ke clipboard.`);
    } else {
      showToast(`ID tugas: ${id}`);
    }
  } catch {
    showToast(`ID tugas: ${id}`);
  }
}

function goToPage(page) {
  if (!state.pagination) return;
  const next = Math.max(1, Math.min(page, state.pagination.total_pages || 1));
  if (next === state.page) return;
  state.page = next;
  loadTasks({ showLoader: false });
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.workspace.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: "start",
  });
}

function requestCloseTaskDialog({ force = false } = {}) {
  if (state.saving) return;
  if (!force && isTaskFormDirty()) {
    showDirtyConfirm(true);
    return;
  }
  state.initialFormSnapshot = null;
  closeDialog(el.taskDialog);
}

function closeDeleteDialog() {
  if (state.deleting) return;
  closeDialog(el.deleteDialog);
}

function bindOutsidePointerDismiss(dialog, onDismiss) {
  let pressedOutside = false;
  const isOutside = (event) => {
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  };
  dialog.addEventListener("pointerdown", (event) => {
    pressedOutside = event.target === dialog && isOutside(event);
  });
  dialog.addEventListener("pointerup", (event) => {
    if (pressedOutside && event.target === dialog && isOutside(event)) {
      onDismiss();
    }
    pressedOutside = false;
  });
}

function bindEvents() {
  el.newTaskButton.addEventListener("click", () => openCreateDialog(el.newTaskButton));
  el.emptyAddButton.addEventListener("click", () => openCreateDialog(el.emptyAddButton));
  el.retryButton.addEventListener("click", () => loadTasks({ showLoader: true }));
  el.apiReconnectButton.addEventListener("click", handleReconnectClick);
  el.previewRetryButton.addEventListener("click", handleReconnectClick);

  el.previewResetButton.addEventListener("click", () => {
    resetPreviewData();
    state.page = 1;
    showToast("Data contoh preview dikembalikan ke kondisi awal.");
    loadTasks({ showLoader: false });
  });

  for (const card of el.summaryCards) {
    card.addEventListener("click", () => {
      const targetStatus = card.dataset.statusFilter || "";
      const nextStatus =
        targetStatus && state.filters.status === targetStatus ? "" : targetStatus;
      applyStatusFilter(nextStatus);
    });
  }

  el.searchInput.addEventListener("input", () => {
    state.filters.q = el.searchInput.value;
    scheduleSearch();
  });

  el.statusFilter.addEventListener("change", () => {
    applyStatusFilter(el.statusFilter.value);
  });

  el.priorityFilter.addEventListener("change", () => {
    cancelPendingSearch();
    state.filters.priority = el.priorityFilter.value;
    state.page = 1;
    refreshFilterControls();
    loadTasks({ showLoader: !state.hasLoadedOnce });
  });

  el.sortSelect.addEventListener("change", () => {
    cancelPendingSearch();
    setSortFilter(el.sortSelect.value);
    state.page = 1;
    refreshFilterControls();
    loadTasks({ showLoader: !state.hasLoadedOnce });
  });

  el.filtersForm.addEventListener("submit", (event) => {
    event.preventDefault();
    cancelPendingSearch();
    loadTasks({ showLoader: !state.hasLoadedOnce });
  });

  el.resetFilters.addEventListener("click", resetFilters);
  el.emptyResetButton.addEventListener("click", resetFilters);

  el.taskDescription.addEventListener("input", setDescriptionCount);

  el.taskForm.addEventListener(
    "blur",
    (event) => {
      const control = event.target;
      if (!control?.matches?.("input, textarea, select")) return;
      const msg = validateField(control.name);
      setFieldValidation(control, msg, { announce: Boolean(msg) });
    },
    true,
  );

  el.taskForm.addEventListener("input", (event) => {
    const control = event.target;
    if (!control?.matches?.("input, textarea")) return;
    if (control.getAttribute("aria-invalid") === "true") {
      setFieldValidation(control, validateField(control.name));
    }
    if (!el.dirtyConfirm.hidden) showDirtyConfirm(false);
  });

  el.taskForm.addEventListener("change", (event) => {
    const control = event.target;
    if (!control?.matches?.("select, input[type='date']")) return;
    const msg = validateField(control.name);
    setFieldValidation(control, msg, { announce: Boolean(msg) });
    if (!el.dirtyConfirm.hidden) showDirtyConfirm(false);
  });

  el.taskForm.addEventListener("submit", submitTaskForm);

  el.dirtyKeep.addEventListener("click", () => {
    showDirtyConfirm(false);
    el.taskTitle.focus();
  });

  el.dirtyDiscard.addEventListener("click", () => {
    requestCloseTaskDialog({ force: true });
  });

  for (const button of document.querySelectorAll("[data-close-dialog]")) {
    button.addEventListener("click", () => {
      const dialog = document.getElementById(button.dataset.closeDialog);
      if (dialog === el.taskDialog) requestCloseTaskDialog();
      else closeDialog(dialog);
    });
  }

  el.taskDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    requestCloseTaskDialog();
  });

  el.detailDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDialog(el.detailDialog);
  });

  el.deleteDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDeleteDialog();
  });

  bindOutsidePointerDismiss(el.taskDialog, () => requestCloseTaskDialog());
  bindOutsidePointerDismiss(el.detailDialog, () => closeDialog(el.detailDialog));
  bindOutsidePointerDismiss(el.deleteDialog, closeDeleteDialog);

  el.taskDialog.addEventListener("close", () => {
    const trigger = state.taskDialogTrigger;
    state.taskDialogTrigger = null;
    state.editingId = null;
    state.initialFormSnapshot = null;
    resetTaskForm();
    if (!state.pendingFocus) {
      focusAfterDialog(trigger, el.newTaskButton);
    }
  });

  el.detailDialog.addEventListener("close", () => {
    const trigger = state.detailDialogTrigger;
    state.detailDialogTrigger = null;
    state.detailTargetId = null;
    if (!el.taskDialog.open && !el.deleteDialog.open) {
      focusAfterDialog(trigger, el.newTaskButton);
    }
  });

  el.deleteDialog.addEventListener("close", () => {
    const trigger = state.deleteDialogTrigger;
    state.deleteDialogTrigger = null;
    state.deleteTarget = null;
    state.deleting = false;
    setDeleteBusy(false);
    if (!state.pendingFocus) {
      focusAfterDialog(trigger, el.newTaskButton);
    }
  });

  el.detailCopyId.addEventListener("click", () => {
    copyTaskId(el.detailCopyId.dataset.id);
  });

  el.detailEdit.addEventListener("click", async () => {
    const task = state.tasks.find((item) => item.id === state.detailTargetId);
    const returnTrigger = state.detailDialogTrigger;
    await closeDialog(el.detailDialog);
    if (task) openEditDialog(task, returnTrigger || el.newTaskButton);
  });

  el.detailDelete.addEventListener("click", async () => {
    const task = state.tasks.find((item) => item.id === state.detailTargetId);
    const returnTrigger = state.detailDialogTrigger;
    await closeDialog(el.detailDialog);
    if (task) openDeleteDialog(task, returnTrigger || el.newTaskButton);
  });

  el.deleteCancel.addEventListener("click", closeDeleteDialog);
  el.deleteClose?.addEventListener("click", closeDeleteDialog);
  el.deleteConfirm.addEventListener("click", confirmDelete);
  el.paginationPrev.addEventListener("click", () => goToPage(state.page - 1));
  el.paginationNext.addEventListener("click", () => goToPage(state.page + 1));

  el.pageButtons.addEventListener("click", (event) => {
    const button = event.target.closest("[data-page]");
    if (!button) return;
    goToPage(Number(button.dataset.page));
  });

  el.taskList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, id } = button.dataset;
    if (!id) return;

    if (action === "copy-id") {
      copyTaskId(id);
      return;
    }

    if (action !== "edit" && action !== "delete" && action !== "detail") return;
    const task = state.tasks.find((item) => item.id === id);
    if (!task) {
      showToast("Tugas tidak ditemukan pada halaman ini. Memuat ulang daftar…", "error");
      loadTasks({ showLoader: false });
      return;
    }
    if (action === "detail") openDetailDialog(task, button);
    else if (action === "edit") openEditDialog(task, button);
    else openDeleteDialog(task, button);
  });

  el.taskList.addEventListener("change", (event) => {
    const select = event.target.closest('[data-action="status"]');
    if (select) changeTaskStatus(select);
  });

  el.toastClose.addEventListener("click", hideToast);
  el.toast.addEventListener("mouseenter", pauseToastTimer);
  el.toast.addEventListener("mouseleave", resumeToastTimer);
  el.toast.addEventListener("focusin", pauseToastTimer);
  el.toast.addEventListener("focusout", resumeToastTimer);

  document.addEventListener("keydown", (event) => {
    if (
      event.key === "/" &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !el.taskDialog.open &&
      !el.detailDialog.open &&
      !el.deleteDialog.open
    ) {
      const tag = document.activeElement?.tagName;
      if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        event.preventDefault();
        el.searchInput.focus();
      }
    }
  });

  window.addEventListener("online", () => {
    refreshHealth();
    loadTasks({ showLoader: false });
  });

  subscribeRequestLog((logs) => {
    renderApiLogs(logs);
  });
}

function initialize() {
  readFiltersFromUrl();
  bindEvents();
  renderApiLogs(getRequestLogs());
  setSummaryLoading();
  refreshFilterControls();
  setResultSummary("Memuat tugas…");
  refreshHealth();
  loadTasks({ showLoader: true });
}

initialize();
