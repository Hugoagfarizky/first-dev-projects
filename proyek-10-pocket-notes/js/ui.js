import { LIMITS, validateNoteInput } from "./notes.js";

const SVG_NS = "http://www.w3.org/2000/svg";

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
});

export const refs = {
  list: document.querySelector("#notes-list"),
  skeleton: document.querySelector("#notes-skeleton"),
  emptyState: document.querySelector("#empty-state"),
  emptyTitle: document.querySelector("#empty-title"),
  emptyBody: document.querySelector("#empty-body"),
  emptyAction: document.querySelector("#empty-action"),
  notesHeading: document.querySelector("#notes-heading"),
  notesCount: document.querySelector("#notes-count"),
  resultsStatus: document.querySelector("#results-status"),
  search: document.querySelector("#search-input"),
  searchClear: document.querySelector("#search-clear"),
  searchKbd: document.querySelector("#search-kbd"),
  filterButtons: Array.from(document.querySelectorAll("[data-filter]")),
  filterCounts: {
    all: document.querySelector('[data-filter-count="all"]'),
    pinned: document.querySelector('[data-filter-count="pinned"]'),
  },
  newNote: document.querySelector("#new-note"),
  installButton: document.querySelector("#install-button"),
  updateBanner: document.querySelector("#update-banner"),
  updateReload: document.querySelector("#update-reload"),
  updateStatus: document.querySelector("#update-status"),
  storageStatus: document.querySelector("#storage-status"),
  storageStatusIcon: document.querySelector("#storage-status-icon"),
  storageStatusText: document.querySelector("#storage-status-text"),
  offlineStatus: document.querySelector("#offline-status"),
  offlineStatusIcon: document.querySelector("#offline-status-icon"),
  offlineStatusText: document.querySelector("#offline-status-text"),
  dbBanner: document.querySelector("#db-banner"),
  dbBannerMessage: document.querySelector("#db-banner-message"),
  dbRetry: document.querySelector("#db-retry"),
  noteDialog: document.querySelector("#note-dialog"),
  noteForm: document.querySelector("#note-form"),
  noteDialogTitle: document.querySelector("#note-dialog-title"),
  noteDialogMeta: document.querySelector("#note-dialog-meta"),
  noteClose: document.querySelector("#note-close"),
  noteId: document.querySelector("#note-id"),
  noteTitle: document.querySelector("#note-title"),
  noteBody: document.querySelector("#note-body"),
  noteTitleCount: document.querySelector("#note-title-count"),
  noteTitleError: document.querySelector("#note-title-error"),
  noteBodyError: document.querySelector("#note-body-error"),
  noteFormError: document.querySelector("#note-form-error"),
  noteDiscardBar: document.querySelector("#note-discard-bar"),
  noteDiscardKeep: document.querySelector("#note-discard-keep"),
  noteDiscardConfirm: document.querySelector("#note-discard-confirm"),
  noteSubmit: document.querySelector("#note-submit"),
  noteCancel: document.querySelector("#note-cancel"),
  noteCharCount: document.querySelector("#note-char-count"),
  deleteDialog: document.querySelector("#delete-dialog"),
  deleteNoteTitle: document.querySelector("#delete-note-title"),
  deleteError: document.querySelector("#delete-error"),
  deleteCancel: document.querySelector("#delete-cancel"),
  deleteConfirm: document.querySelector("#delete-confirm"),
  toast: document.querySelector("#toast"),
  toastIcon: document.querySelector("#toast-icon"),
  toastMessage: document.querySelector("#toast-message"),
  toastClose: document.querySelector("#toast-close"),
};

let toastTimer = 0;
let toastHovered = false;
let toastFocused = false;
let overflowFrame = 0;
let titleTouched = false;

const ICON_PATHS = {
  bookmark: {
    paths: ["M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"],
    filled: false,
  },
  "bookmark-filled": {
    paths: ["M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"],
    filled: true,
  },
  copy: {
    rects: [{ x: "9", y: "9", width: "13", height: "13", rx: "2" }],
    paths: ["M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"],
  },
  edit: {
    paths: [
      "M12 20h9",
      "M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z",
    ],
  },
  trash: {
    paths: [
      "M3 6h18",
      "M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2",
      "M19 6v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6",
    ],
  },
  "check-circle": {
    circles: [{ cx: "12", cy: "12", r: "9" }],
    paths: ["m9 12 2 2 4-4"],
  },
  "alert-circle": {
    circles: [{ cx: "12", cy: "12", r: "9" }],
    paths: ["M12 8v4", "M12 16h.01"],
  },
  clock: {
    circles: [{ cx: "12", cy: "12", r: "9" }],
    paths: ["M12 7v5l3 2"],
  },
  "wifi-off": {
    paths: [
      "M2 2l20 20",
      "M8.5 16.5a5 5 0 0 1 7 0",
      "M5 12.859a10 10 0 0 1 5.17-2.69",
      "M16.72 11.06A10.94 10.94 0 0 1 19 12.55",
      "M12 20h.01",
    ],
  },
  info: {
    circles: [{ cx: "12", cy: "12", r: "9" }],
    paths: ["M12 16v-4", "M12 8h.01"],
  },
};

function createIcon(name) {
  const spec = ICON_PATHS[name] ?? ICON_PATHS.info;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", spec.filled ? "currentColor" : "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.75");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  if (spec.circles) {
    spec.circles.forEach((attrs) => {
      const circle = document.createElementNS(SVG_NS, "circle");
      Object.entries(attrs).forEach(([key, value]) => circle.setAttribute(key, value));
      svg.append(circle);
    });
  }

  if (spec.rects) {
    spec.rects.forEach((attrs) => {
      const rect = document.createElementNS(SVG_NS, "rect");
      Object.entries(attrs).forEach(([key, value]) => rect.setAttribute(key, value));
      svg.append(rect);
    });
  }

  if (spec.paths) {
    spec.paths.forEach((d) => {
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", d);
      svg.append(path);
    });
  }

  return svg;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeFocusable(node) {
  if (node && !node.hasAttribute("tabindex")) {
    node.setAttribute("tabindex", "-1");
  }
  return node;
}

export function formatDateTime(value) {
  const time = Date.parse(value);
  if (Number.isNaN(time)) return "waktu tidak diketahui";
  return dateFormatter.format(time);
}

function findNoteCard(noteId) {
  if (!noteId) return null;
  return (
    Array.from(refs.list.children).find((card) => card.dataset.noteId === noteId) ?? null
  );
}

export function focusNoteCard(noteId, action = "title") {
  const card = findNoteCard(noteId);
  if (!card) return false;

  let target = null;
  if (action && action !== "title") {
    target = card.querySelector(`[data-action="${action}"]`);
  }
  if (!target) {
    target = card.querySelector(".note-card__title");
  }
  if (!target) return false;

  makeFocusable(target);
  target.focus();
  return true;
}

export function focusFirstNoteCard() {
  const target = refs.list.querySelector(".note-card .note-card__title");
  if (!target) return false;
  makeFocusable(target);
  target.focus();
  return true;
}

export function focusListFallback() {
  if (!refs.emptyState.hidden) {
    makeFocusable(refs.emptyTitle);
    refs.emptyTitle.focus();
    return true;
  }

  makeFocusable(refs.notesHeading);
  refs.notesHeading.focus();
  return true;
}

function measureCardOverflow(bodyWrap) {
  const body = bodyWrap.querySelector(".note-card__body");
  const toggle = bodyWrap.querySelector(".note-card__more");
  if (!body || !toggle) return;

  if (bodyWrap.classList.contains("is-expanded")) {
    toggle.hidden = false;
    return;
  }

  const overflowing = body.scrollHeight > body.clientHeight + 1;
  toggle.hidden = !overflowing;

  if (!overflowing) {
    toggle.setAttribute("aria-expanded", "false");
    toggle.textContent = "Baca selengkapnya";
  }
}

export function refreshNoteOverflow() {
  refs.list.querySelectorAll(".note-card__body-wrap").forEach(measureCardOverflow);
}

function scheduleOverflowRefresh() {
  if (overflowFrame) return;
  overflowFrame = window.requestAnimationFrame(() => {
    overflowFrame = 0;
    refreshNoteOverflow();
  });
}

function createActionButton({ label, icon, action, ariaLabel, variant = "button--ghost", pressed }) {
  const button = element("button", `button ${variant} button--small`);
  button.type = "button";
  button.dataset.action = action;
  button.setAttribute("aria-label", ariaLabel);
  if (typeof pressed === "boolean") {
    button.setAttribute("aria-pressed", String(pressed));
  }
  button.append(createIcon(icon), element("span", "", label));
  return button;
}

function createNoteCard(note, handlers) {
  const card = element("article", "note-card");
  card.dataset.noteId = note.id;
  if (note.pinned) card.classList.add("note-card--pinned");

  const header = element("div", "note-card__header");
  const title = element("h3", "note-card__title", note.title);
  header.append(title);

  if (note.pinned) {
    const badge = element("span", "note-card__badge");
    badge.append(createIcon("bookmark-filled"), element("span", "", "Disematkan"));
    header.append(badge);
  }

  const bodyWrap = element("div", "note-card__body-wrap");
  const hasBody = note.body.trim() !== "";
  const body = element("p", "note-card__body", hasBody ? note.body : "Tidak ada isi tambahan.");
  if (!hasBody) body.classList.add("note-card__body--empty");
  bodyWrap.append(body);

  if (hasBody) {
    const toggle = element("button", "note-card__more", "Baca selengkapnya");
    toggle.type = "button";
    toggle.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.addEventListener("click", () => {
      const expanded = bodyWrap.classList.toggle("is-expanded");
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.textContent = expanded ? "Ringkas catatan" : "Baca selengkapnya";

      if (!expanded) {
        measureCardOverflow(bodyWrap);
      }
    });
    bodyWrap.append(toggle);
  }

  const updated = element("time", "note-card__time");
  updated.dateTime = note.updatedAt;
  updated.title = `Dibuat ${formatDateTime(note.createdAt)}`;
  updated.textContent = `Diperbarui ${formatDateTime(note.updatedAt)}`;

  const actions = element("div", "note-card__actions");

  const pinButton = createActionButton({
    label: note.pinned ? "Lepas" : "Sematkan",
    icon: note.pinned ? "bookmark-filled" : "bookmark",
    action: "pin",
    ariaLabel: `${note.pinned ? "Lepas" : "Sematkan"} catatan: ${note.title}`,
    pressed: note.pinned,
  });
  pinButton.addEventListener("click", () => handlers.onTogglePin(note));

  const copyButton = createActionButton({
    label: "Salin",
    icon: "copy",
    action: "copy",
    ariaLabel: `Salin catatan: ${note.title}`,
  });
  copyButton.addEventListener("click", () => handlers.onCopy(note));

  const editButton = createActionButton({
    label: "Ubah",
    icon: "edit",
    action: "edit",
    ariaLabel: `Ubah catatan: ${note.title}`,
  });
  editButton.addEventListener("click", () => handlers.onEdit(note));

  const deleteButton = createActionButton({
    label: "Hapus",
    icon: "trash",
    action: "delete",
    variant: "button--danger-quiet",
    ariaLabel: `Hapus catatan: ${note.title}`,
  });
  deleteButton.addEventListener("click", () => handlers.onDelete(note));

  actions.append(pinButton, copyButton, editButton, deleteButton);

  const footer = element("div", "note-card__footer");
  footer.append(updated, actions);

  card.append(header, bodyWrap, footer);
  return card;
}

export function setLoadingSkeleton(visible) {
  if (refs.skeleton) refs.skeleton.hidden = !visible;
  refs.list.hidden = visible;
}

export function renderNotes(notes, handlers) {
  setLoadingSkeleton(false);
  refs.list.replaceChildren(...notes.map((note) => createNoteCard(note, handlers)));
  scheduleOverflowRefresh();
}

export function renderEmptyState(config) {
  if (!config) {
    refs.emptyState.hidden = true;
    refs.emptyAction.onclick = null;
    return;
  }

  refs.emptyState.hidden = false;
  refs.emptyTitle.textContent = config.title;
  refs.emptyBody.textContent = config.body;

  if (config.actionLabel && typeof config.onAction === "function") {
    refs.emptyAction.hidden = false;
    refs.emptyAction.textContent = config.actionLabel;
    refs.emptyAction.onclick = config.onAction;
  } else {
    refs.emptyAction.hidden = true;
    refs.emptyAction.onclick = null;
  }
}

export function setNotesCount(text) {
  refs.notesCount.textContent = text;
}

export function setResultsStatus(text) {
  refs.resultsStatus.textContent = text;
}

export function setFilter(activeFilter) {
  refs.filterButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.filter === activeFilter));
  });
}

export function setFilterCounts({ all = 0, pinned = 0 }) {
  if (refs.filterCounts.all) refs.filterCounts.all.textContent = String(all);
  if (refs.filterCounts.pinned) refs.filterCounts.pinned.textContent = String(pinned);
}

export function setSearchState(hasQuery) {
  if (refs.searchClear) refs.searchClear.hidden = !hasQuery;
  if (refs.searchKbd) refs.searchKbd.hidden = hasQuery;
}

function statusIconForState(state) {
  switch (state) {
    case "ready":
      return "check-circle";
    case "error":
      return "alert-circle";
    case "warning":
      return "wifi-off";
    case "unsupported":
      return "info";
    default:
      return "clock";
  }
}

export function setStorageStatus(state, label) {
  if (
    refs.storageStatus.dataset.state === state &&
    refs.storageStatusText.textContent === label
  ) {
    return;
  }
  refs.storageStatus.dataset.state = state;
  refs.storageStatusText.textContent = label;
  refs.storageStatusIcon.replaceChildren(createIcon(statusIconForState(state)));
}

export function setOfflineStatus(state, label) {
  if (
    refs.offlineStatus.dataset.state === state &&
    refs.offlineStatusText.textContent === label
  ) {
    return;
  }
  refs.offlineStatus.dataset.state = state;
  refs.offlineStatusText.textContent = label;
  refs.offlineStatusIcon.replaceChildren(createIcon(statusIconForState(state)));
}

export function showDatabaseBanner(message) {
  refs.dbBannerMessage.textContent = message;
  refs.dbBanner.hidden = false;
}

export function hideDatabaseBanner() {
  refs.dbBanner.hidden = true;
}

export function showUpdateBanner() {
  if (!refs.updateBanner.hidden) return;
  refs.updateBanner.hidden = false;
  refs.updateStatus.textContent =
    "Versi baru Pocket Notes sudah siap digunakan. Tombol Muat ulang tersedia.";
}

export function hideUpdateBanner() {
  refs.updateBanner.hidden = true;
  refs.updateStatus.textContent = "";
}

export function setUpdateBusy(isBusy, label = "Menyiapkan…") {
  refs.updateReload.disabled = isBusy;
  refs.updateReload.textContent = isBusy ? label : "Muat ulang";
}

export function showInstallButton() {
  refs.installButton.hidden = false;
}

export function hideInstallButton() {
  refs.installButton.hidden = true;
}

export function setControlsDisabled(disabled) {
  refs.newNote.disabled = disabled;
  refs.search.disabled = disabled;
  refs.filterButtons.forEach((button) => {
    button.disabled = disabled;
  });
}

function scheduleToastHide() {
  window.clearTimeout(toastTimer);
  if (toastHovered || toastFocused) return;
  toastTimer = window.setTimeout(() => {
    hideToast();
  }, 5000);
}

export function hideToast() {
  window.clearTimeout(toastTimer);
  if (typeof refs.toast.hidePopover === "function") {
    try {
      if (refs.toast.matches(":popover-open")) {
        refs.toast.hidePopover();
      }
    } catch {
      // Abaikan jika state popover sudah tertutup.
    }
  }
  refs.toast.classList.remove("is-open");
}

export function showToast(message, type = "info") {
  refs.toastMessage.textContent = message;
  refs.toast.dataset.type = type;
  const iconName =
    type === "success" ? "check-circle" : type === "error" ? "alert-circle" : "info";
  refs.toastIcon.replaceChildren(createIcon(iconName));

  if (typeof refs.toast.showPopover === "function") {
    try {
      if (!refs.toast.matches(":popover-open")) {
        refs.toast.showPopover();
      }
    } catch {
      refs.toast.classList.add("is-open");
    }
  } else {
    refs.toast.classList.add("is-open");
  }

  scheduleToastHide();
}

function counterState(length, max) {
  if (length >= max) return "limit";
  if (length >= Math.floor(max * 0.9)) return "warn";
  return "";
}

function updateCharCount() {
  const titleLen = refs.noteTitle.value.length;
  refs.noteTitleCount.textContent = `${titleLen} / ${LIMITS.title}`;
  const titleState = counterState(titleLen, LIMITS.title);
  if (titleState) {
    refs.noteTitleCount.dataset.state = titleState;
  } else {
    delete refs.noteTitleCount.dataset.state;
  }

  const bodyLen = refs.noteBody.value.length;
  refs.noteCharCount.textContent = `${bodyLen} / ${LIMITS.body}`;
  const bodyState = counterState(bodyLen, LIMITS.body);
  if (bodyState) {
    refs.noteCharCount.dataset.state = bodyState;
  } else {
    delete refs.noteCharCount.dataset.state;
  }
}

export function clearFormErrors() {
  refs.noteTitleError.textContent = "";
  refs.noteBodyError.textContent = "";
  refs.noteTitle.removeAttribute("aria-invalid");
  refs.noteBody.removeAttribute("aria-invalid");
  refs.noteFormError.textContent = "";
  refs.noteFormError.hidden = true;
}

export function showFormErrors(errors = {}) {
  const titleError = errors.title ?? "";
  const bodyError = errors.body ?? "";

  refs.noteTitleError.textContent = titleError;
  refs.noteBodyError.textContent = bodyError;

  if (titleError) {
    refs.noteTitle.setAttribute("aria-invalid", "true");
  } else {
    refs.noteTitle.removeAttribute("aria-invalid");
  }

  if (bodyError) {
    refs.noteBody.setAttribute("aria-invalid", "true");
  } else {
    refs.noteBody.removeAttribute("aria-invalid");
  }

  if (titleError) {
    refs.noteTitle.focus();
  } else if (bodyError) {
    refs.noteBody.focus();
  }
}

export function showFormError(message) {
  refs.noteFormError.textContent = message;
  refs.noteFormError.hidden = false;
  refs.noteFormError.focus();
}

export function showDiscardConfirm() {
  refs.noteDiscardBar.hidden = false;
  refs.noteDiscardKeep.focus();
}

export function hideDiscardConfirm() {
  refs.noteDiscardBar.hidden = true;
}

export function isDiscardConfirmVisible() {
  return !refs.noteDiscardBar.hidden;
}

export function openNoteEditor(note) {
  if (refs.noteDialog.open) return;
  refs.noteForm.reset();
  titleTouched = false;
  hideDiscardConfirm();

  refs.noteId.value = note?.id ?? "";
  refs.noteTitle.value = note?.title ?? "";
  refs.noteBody.value = note?.body ?? "";
  refs.noteDialogTitle.textContent = note ? "Ubah catatan" : "Catatan baru";
  refs.noteSubmit.textContent = note ? "Simpan perubahan" : "Simpan catatan";

  if (note) {
    refs.noteDialogMeta.textContent = `Dibuat ${formatDateTime(note.createdAt)} · Diperbarui ${formatDateTime(note.updatedAt)}`;
    refs.noteDialogMeta.hidden = false;
  } else {
    refs.noteDialogMeta.textContent = "";
    refs.noteDialogMeta.hidden = true;
  }

  clearFormErrors();
  updateCharCount();
  refs.noteDialog.showModal();
  refs.noteTitle.focus();
}

export function getEditorValues() {
  return {
    id: refs.noteId.value || null,
    title: refs.noteTitle.value,
    body: refs.noteBody.value,
  };
}

export function setSaving(isSaving, isEditing) {
  refs.noteSubmit.disabled = isSaving;
  refs.noteCancel.disabled = isSaving;
  refs.noteClose.disabled = isSaving;
  refs.noteDiscardConfirm.disabled = isSaving;
  refs.noteDiscardKeep.disabled = isSaving;
  refs.noteSubmit.textContent = isSaving
    ? "Menyimpan…"
    : isEditing
      ? "Simpan perubahan"
      : "Simpan catatan";
}

export function closeNoteEditor() {
  hideDiscardConfirm();
  if (refs.noteDialog.open) refs.noteDialog.close();
}

export function openDeleteDialog(note) {
  if (refs.deleteDialog.open) return;
  refs.deleteNoteTitle.textContent = note.title;
  refs.deleteError.textContent = "";
  refs.deleteError.hidden = true;
  refs.deleteCancel.disabled = false;
  refs.deleteConfirm.disabled = false;
  refs.deleteConfirm.textContent = "Hapus";
  refs.deleteDialog.showModal();
  refs.deleteCancel.focus();
}

export function showDeleteError(message) {
  refs.deleteError.textContent = message;
  refs.deleteError.hidden = false;
}

export function setDeleteBusy(isBusy) {
  refs.deleteConfirm.disabled = isBusy;
  refs.deleteCancel.disabled = isBusy;
  refs.deleteConfirm.textContent = isBusy ? "Menghapus…" : "Hapus";
}

export function closeDeleteDialog() {
  if (refs.deleteDialog.open) refs.deleteDialog.close();
}

export function focusSearch() {
  refs.search.focus();
}

refs.noteTitle.addEventListener("input", () => {
  titleTouched = true;
  updateCharCount();
  if (refs.noteTitleError.textContent) {
    const check = validateNoteInput({ title: refs.noteTitle.value, body: refs.noteBody.value });
    if (!check.errors.title) {
      refs.noteTitleError.textContent = "";
      refs.noteTitle.removeAttribute("aria-invalid");
    }
  }
  if (!refs.noteDiscardBar.hidden) hideDiscardConfirm();
});

refs.noteTitle.addEventListener("blur", () => {
  if (!titleTouched) return;
  const check = validateNoteInput({ title: refs.noteTitle.value, body: refs.noteBody.value });
  if (check.errors.title) {
    refs.noteTitleError.textContent = check.errors.title;
    refs.noteTitle.setAttribute("aria-invalid", "true");
  }
});

refs.noteBody.addEventListener("input", () => {
  updateCharCount();
  if (refs.noteBodyError.textContent) {
    const check = validateNoteInput({ title: refs.noteTitle.value, body: refs.noteBody.value });
    if (!check.errors.body) {
      refs.noteBodyError.textContent = "";
      refs.noteBody.removeAttribute("aria-invalid");
    }
  }
  if (!refs.noteDiscardBar.hidden) hideDiscardConfirm();
});

refs.toastClose.addEventListener("click", hideToast);
refs.toast.addEventListener("pointerenter", () => {
  toastHovered = true;
  window.clearTimeout(toastTimer);
});
refs.toast.addEventListener("pointerleave", () => {
  toastHovered = false;
  scheduleToastHide();
});
refs.toast.addEventListener("focusin", () => {
  toastFocused = true;
  window.clearTimeout(toastTimer);
});
refs.toast.addEventListener("focusout", () => {
  toastFocused = false;
  scheduleToastHide();
});

// Fallback light-dismiss untuk browser yang belum mendukung <dialog closedby="any">.
if (!("closedBy" in HTMLDialogElement.prototype)) {
  const isOutside = (event, dialog) => {
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  };
  let pressedOutside = false;
  refs.deleteDialog.addEventListener("pointerdown", (event) => {
    pressedOutside = isOutside(event, refs.deleteDialog);
  });
  refs.deleteDialog.addEventListener("pointerup", (event) => {
    if (pressedOutside && isOutside(event, refs.deleteDialog)) {
      refs.deleteDialog.close();
    }
    pressedOutside = false;
  });
}

window.addEventListener("resize", scheduleOverflowRefresh, { passive: true });
window.addEventListener("orientationchange", scheduleOverflowRefresh, { passive: true });

if (document.fonts?.ready) {
  document.fonts.ready.then(scheduleOverflowRefresh).catch(() => {});
}
