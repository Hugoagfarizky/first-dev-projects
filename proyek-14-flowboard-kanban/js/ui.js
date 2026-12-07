import {
  LIMITS,
  PRIORITY_LABELS,
  STATUSES,
  STATUS_LABELS,
  isOverdue,
} from './task-model.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const numberFormatter = new Intl.NumberFormat('id-ID');

let toastTimer = null;
let errorTimer = null;
let activeToastAction = null;

const FIELD_IDS = Object.freeze({
  title: 'task-title',
  description: 'task-description',
  tags: 'task-tags',
  priority: 'task-priority',
  status: 'task-status',
  dueDate: 'task-due-date',
});

const ICON_PATHS = Object.freeze({
  grip: [
    ['circle', { cx: '9', cy: '6', r: '1.3', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '15', cy: '6', r: '1.3', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '9', cy: '12', r: '1.3', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '15', cy: '12', r: '1.3', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '9', cy: '18', r: '1.3', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '15', cy: '18', r: '1.3', fill: 'currentColor', stroke: 'none' }],
  ],
  'arrow-up': [
    ['path', { d: 'm18 15-6-6-6 6' }],
  ],
  'arrow-down': [
    ['path', { d: 'm6 9 6 6 6-6' }],
  ],
  calendar: [
    ['rect', { x: '3', y: '5', width: '18', height: '16', rx: '2' }],
    ['path', { d: 'M16 3v4' }],
    ['path', { d: 'M8 3v4' }],
    ['path', { d: 'M3 10h18' }],
  ],
});

function createSvgIcon(name, className = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.9');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);

  for (const [tag, attrs] of ICON_PATHS[name] ?? []) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) {
      node.setAttribute(key, value);
    }
    svg.append(node);
  }
  return svg;
}

function element(tagName, className, text) {
  const node = document.createElement(tagName);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function formatDateOnly(value) {
  if (!value) return 'Tanpa tenggat';
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? value : dateFormatter.format(parsed);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : dateTimeFormatter.format(parsed);
}

function statusSelect(task) {
  const wrapper = element('div', 'status-control');
  const label = element('label', 'sr-only', `Pindah status untuk ${task.title}`);
  const id = `task-status-${task.id}`;
  label.htmlFor = id;
  const select = document.createElement('select');
  select.id = id;
  select.dataset.action = 'move';
  for (const status of STATUSES) {
    const option = document.createElement('option');
    option.value = status.id;
    option.textContent = status.label;
    option.selected = status.id === task.status;
    select.append(option);
  }
  select.value = task.status;
  wrapper.append(label, select);
  return wrapper;
}

function createTaskCard(task, options) {
  const { today, filtersActive, index, count } = options;
  const card = element('li', 'task-card');
  card.dataset.taskId = task.id;
  card.draggable = !filtersActive;

  const header = element('div', 'task-card-header');
  const priority = element('span', `priority-badge priority-${task.priority}`, PRIORITY_LABELS[task.priority]);
  const dragHandle = element('span', 'drag-handle');
  dragHandle.setAttribute('aria-hidden', 'true');
  dragHandle.title = filtersActive ? 'Drag nonaktif saat filter aktif' : 'Seret untuk memindahkan';
  dragHandle.append(createSvgIcon('grip'));
  header.append(priority, dragHandle);

  const titleHeading = element('h3', 'task-title');
  const titleButton = element('button', 'task-title-button', task.title);
  titleButton.type = 'button';
  titleButton.dataset.action = 'detail';
  titleHeading.append(titleButton);

  const summary = task.description
    ? element('p', 'task-summary', task.description)
    : null;

  let meta = null;
  if (task.dueDate || task.tags.length) {
    meta = element('div', 'task-meta');
    if (task.dueDate) {
      const dueWrap = element('span', 'due-wrap');
      const due = document.createElement('time');
      due.dateTime = task.dueDate;
      due.className = 'due-date';
      due.append(createSvgIcon('calendar', 'due-icon'), document.createTextNode(formatDateOnly(task.dueDate)));
      dueWrap.append(due);
      if (isOverdue(task, today)) {
        dueWrap.append(element('span', 'overdue-badge', 'Terlambat'));
      }
      meta.append(dueWrap);
    }

    if (task.tags.length) {
      const tags = element('ul', 'tag-list');
      const visibleTags = task.tags.slice(0, 4);
      for (const tag of visibleTags) {
        tags.append(element('li', 'tag', tag));
      }
      if (task.tags.length > 4) {
        const extra = element('li', 'tag tag-more', `+${task.tags.length - 4}`);
        extra.title = task.tags.slice(4).join(', ');
        tags.append(extra);
      }
      meta.append(tags);
    }
  }

  const controls = element('div', 'task-controls');

  const reorderGroup = element('div', 'reorder-group');

  const upButton = element('button', 'card-icon-btn');
  upButton.type = 'button';
  upButton.dataset.action = 'move-up';
  upButton.disabled = filtersActive || index === 0;
  upButton.setAttribute('aria-label', `Geser naik: ${task.title}`);
  upButton.title = filtersActive ? 'Urutkan nonaktif saat filter aktif' : 'Geser naik';
  upButton.append(createSvgIcon('arrow-up'));

  const downButton = element('button', 'card-icon-btn');
  downButton.type = 'button';
  downButton.dataset.action = 'move-down';
  downButton.disabled = filtersActive || index >= count - 1;
  downButton.setAttribute('aria-label', `Geser turun: ${task.title}`);
  downButton.title = filtersActive ? 'Urutkan nonaktif saat filter aktif' : 'Geser turun';
  downButton.append(createSvgIcon('arrow-down'));

  reorderGroup.append(upButton, downButton);

  const actions = element('div', 'task-actions');
  const actionButtons = element('div', 'task-action-buttons');
  const editButton = element('button', 'text-button', 'Edit');
  editButton.type = 'button';
  editButton.dataset.action = 'edit';
  editButton.setAttribute('aria-label', `Edit: ${task.title}`);

  const deleteButton = element('button', 'text-button text-button-danger', 'Hapus');
  deleteButton.type = 'button';
  deleteButton.dataset.action = 'delete';
  deleteButton.setAttribute('aria-label', `Hapus: ${task.title}`);
  actionButtons.append(editButton, deleteButton);
  actions.append(reorderGroup, actionButtons);

  controls.append(statusSelect(task), actions);

  card.append(header, titleHeading);
  if (summary) card.append(summary);
  if (meta) card.append(meta);
  card.append(controls);
  return card;
}

export function renderBoard(view, options) {
  const { board, filtersActive, today } = options;

  const emptyBoardBanner = document.getElementById('empty-board-banner');
  const emptyFilterBanner = document.getElementById('empty-filter-banner');
  if (emptyBoardBanner) emptyBoardBanner.hidden = !(view.totalCount === 0 && !filtersActive);
  if (emptyFilterBanner) emptyFilterBanner.hidden = !(filtersActive && view.visibleCount === 0);

  for (const status of STATUSES) {
    const list = document.getElementById(`list-${status.id}`);
    const count = document.getElementById(`count-${status.id}`);
    const visible = view.columns[status.id];
    const total = board.columns[status.id].length;
    list.replaceChildren();

    count.textContent = filtersActive ? `${visible.length}/${total}` : String(total);
    count.setAttribute(
      'aria-label',
      filtersActive
        ? `${visible.length} dari ${total} tugas terlihat`
        : `${total} tugas`,
    );

    if (!visible.length) {
      const empty = element('li', 'empty-state');
      empty.append(
        element('strong', '', filtersActive && total ? 'Tidak ada hasil' : 'Belum ada tugas'),
        element(
          'span',
          '',
          filtersActive && total
            ? 'Tidak ada kartu yang cocok dengan filter.'
            : 'Klik + di kanan atas untuk menambah.',
        ),
      );
      list.append(empty);
      continue;
    }

    visible.forEach((task, index) => {
      list.append(createTaskCard(task, {
        today,
        filtersActive,
        index,
        count: visible.length,
      }));
    });
  }
}

export function updateBoardStats(counts) {
  document.getElementById('total-count').textContent = String(counts.total);
  document.getElementById('done-count').textContent = String(counts.doneCount);
  document.getElementById('completion-rate').textContent = `${counts.completionRate}%`;
  const progress = document.getElementById('board-progress');
  if (progress) progress.value = counts.completionRate;

  document.getElementById('overdue-count').textContent = String(counts.overdue);
  const overdueStat = document.getElementById('overdue-stat');
  if (overdueStat) overdueStat.classList.toggle('is-alert', counts.overdue > 0);
}

export function updateFilterUi(view) {
  document.getElementById('results-count').textContent = view.active
    ? `Menampilkan ${view.visibleCount} dari ${view.totalCount} tugas.`
    : `${view.totalCount} tugas di papan.`;
  document.getElementById('filter-notice').hidden = !view.active;
  document.getElementById('reset-filters').disabled = !view.active;
}

export function updateHistoryUi(history) {
  const undoButton = document.getElementById('undo-button');
  const redoButton = document.getElementById('redo-button');
  undoButton.disabled = !history.canUndo;
  redoButton.disabled = !history.canRedo;

  const parts = [];
  if (history.undoCount) parts.push(`${history.undoCount} undo`);
  if (history.redoCount) parts.push(`${history.redoCount} redo`);
  document.getElementById('history-status').textContent = parts.length
    ? `Riwayat ${history.size}/${history.limit} · ${parts.join(' · ')}`
    : 'Riwayat kosong';
}

export function setStorageStatus(state, text) {
  const chip = document.getElementById('storage-status');
  chip.dataset.state = state;
  chip.textContent = text;
}

export function setStorageRecoveryVisible(visible, message) {
  const banner = document.getElementById('storage-recovery-banner');
  if (!banner) return;
  banner.hidden = !visible;
  if (message) {
    const text = document.getElementById('storage-recovery-text');
    if (text) text.textContent = message;
  }
}

export function hideToast(id) {
  const toast = document.getElementById(id);
  if (!toast) return;
  toast.hidden = true;
  if (id === 'toast') {
    if (toastTimer) clearTimeout(toastTimer);
    activeToastAction = null;
    const actionBtn = document.getElementById('toast-action');
    if (actionBtn) actionBtn.hidden = true;
  } else if (id === 'error-toast') {
    if (errorTimer) clearTimeout(errorTimer);
  }
}

export function showToast(message, options = {}) {
  const toast = document.getElementById('toast');
  const messageNode = document.getElementById('toast-message');
  const actionButton = document.getElementById('toast-action');
  const errorToast = document.getElementById('error-toast');
  if (errorToast) errorToast.hidden = true;
  if (errorTimer) clearTimeout(errorTimer);

  if (messageNode) messageNode.textContent = message;
  if (actionButton) {
    if (options.actionLabel && typeof options.onAction === 'function') {
      actionButton.textContent = options.actionLabel;
      actionButton.hidden = false;
      activeToastAction = options.onAction;
    } else {
      actionButton.hidden = true;
      actionButton.textContent = '';
      activeToastAction = null;
    }
  }

  toast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  const duration = options.actionLabel ? 5500 : 3800;
  toastTimer = setTimeout(() => {
    hideToast('toast');
  }, duration);
}

export function triggerToastAction() {
  const callback = activeToastAction;
  hideToast('toast');
  if (typeof callback === 'function') callback();
}

export function showErrorToast(message) {
  const toast = document.getElementById('error-toast');
  const messageNode = document.getElementById('error-toast-message');
  hideToast('toast');
  if (messageNode) messageNode.textContent = message;
  toast.hidden = false;
  if (errorTimer) clearTimeout(errorTimer);
  errorTimer = setTimeout(() => {
    hideToast('error-toast');
  }, 7000);
}

export function announce(message) {
  const region = document.getElementById('live-region');
  region.textContent = '';
  requestAnimationFrame(() => {
    region.textContent = message;
  });
}

function dialogIsOpen() {
  return Boolean(document.querySelector('dialog[open]'));
}

function findTaskCard(taskId) {
  return Array.from(document.querySelectorAll('.task-card'))
    .find((card) => card.dataset.taskId === taskId) ?? null;
}

export function getFocusedTaskControl() {
  const active = document.activeElement;
  const card = active?.closest?.('.task-card');
  if (!card) return null;
  const taskId = card.dataset.taskId;
  if (active.matches('select[data-action="move"]')) {
    return { taskId, control: 'status' };
  }
  const action = active.closest('[data-action]')?.dataset.action;
  return {
    taskId,
    control: ['detail', 'edit', 'delete', 'move-up', 'move-down'].includes(action) ? action : 'edit',
  };
}

export function focusTaskControl(taskId, control = 'edit') {
  if (dialogIsOpen()) return false;
  const card = findTaskCard(taskId);
  if (!card) return false;
  let target = control === 'status'
    ? card.querySelector('select[data-action="move"]')
    : card.querySelector(`button[data-action="${control}"]`);
  if (target?.disabled && (control === 'move-up' || control === 'move-down')) {
    const alternate = control === 'move-up' ? 'move-down' : 'move-up';
    target = card.querySelector(`button[data-action="${alternate}"]`);
  }
  if (!target || target.disabled) {
    target = card.querySelector('button[data-action="edit"]');
  }
  if (!target) return false;
  target.focus({ preventScroll: true });
  card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return document.activeElement === target;
}

export function focusFallback() {
  if (dialogIsOpen()) return false;
  const reset = document.getElementById('reset-filters');
  if (reset && !reset.disabled) {
    reset.focus();
    return document.activeElement === reset;
  }
  const search = document.getElementById('search-input');
  if (search) {
    search.focus();
    return document.activeElement === search;
  }
  return false;
}

function supportsNativeTopLayerExit() {
  return Boolean(
    window.CSS?.supports?.('overlay', 'auto')
    && window.CSS?.supports?.('transition-behavior', 'allow-discrete'),
  );
}

export function openDialog(dialog) {
  dialog.removeAttribute('data-closing');
  if (!dialog.open) dialog.showModal();
}

export async function closeDialog(dialog) {
  if (!dialog.open) return;
  if (dialog.hasAttribute('data-closing')) return;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!supportsNativeTopLayerExit() && !reduceMotion) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations?.({ subtree: true }) ?? [];
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((animation) => animation.finished)),
        new Promise((resolve) => setTimeout(resolve, 400)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  if (dialog.open) dialog.close();
}

export function initDialogFallbacks() {
  const outsideDialog = (event, dialog) => {
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left
      || event.clientX > rect.right
      || event.clientY < rect.top
      || event.clientY > rect.bottom
    );
  };

  for (const dialog of document.querySelectorAll('dialog')) {
    if (!supportsNativeTopLayerExit()) {
      dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeDialog(dialog);
      });
    }

    if (!('closedBy' in HTMLDialogElement.prototype) && dialog.getAttribute('closedby') === 'any') {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (event) => {
        pressedOutside = outsideDialog(event, dialog);
      });
      dialog.addEventListener('pointerup', (event) => {
        if (pressedOutside && outsideDialog(event, dialog)) {
          closeDialog(dialog);
        }
        pressedOutside = false;
      });
    }
  }
}

export function updateFormCounters() {
  const titleInput = document.getElementById('task-title');
  const descInput = document.getElementById('task-description');
  const titleCounter = document.getElementById('title-counter');
  const descCounter = document.getElementById('description-counter');
  if (titleInput && titleCounter) {
    titleCounter.textContent = `${titleInput.value.length}/${LIMITS.TITLE_MAX}`;
  }
  if (descInput && descCounter) {
    descCounter.textContent = `${numberFormatter.format(descInput.value.length)}/${numberFormatter.format(LIMITS.DESCRIPTION_MAX)}`;
  }
}

export function clearFormErrors() {
  const titleError = document.getElementById('title-error');
  const tagsError = document.getElementById('tags-error');
  const formError = document.getElementById('task-form-error');
  if (titleError) titleError.textContent = '';
  if (tagsError) tagsError.textContent = '';
  formError.textContent = '';
  formError.hidden = true;
  for (const id of Object.values(FIELD_IDS)) {
    document.getElementById(id)?.removeAttribute('aria-invalid');
  }
}

export function showFormError(message, field) {
  clearFormErrors();
  const formError = document.getElementById('task-form-error');
  formError.textContent = message;
  formError.hidden = false;
  const fieldId = FIELD_IDS[field];
  const control = fieldId ? document.getElementById(fieldId) : null;
  if (control) {
    control.setAttribute('aria-invalid', 'true');
    control.focus();
  }
  if (field === 'title') {
    document.getElementById('title-error').textContent = message;
  } else if (field === 'tags') {
    const tagsError = document.getElementById('tags-error');
    if (tagsError) tagsError.textContent = message;
  }
}

export function prepareTaskForm(task, defaultStatus = 'todo') {
  clearFormErrors();
  const dialog = document.getElementById('task-dialog');
  document.getElementById('task-dialog-title').textContent = task ? 'Edit tugas' : 'Tambah tugas';
  document.getElementById('task-id').value = task?.id ?? '';
  document.getElementById('task-title').value = task?.title ?? '';
  document.getElementById('task-description').value = task?.description ?? '';
  document.getElementById('task-tags').value = task?.tags?.join(', ') ?? '';
  document.getElementById('task-priority').value = task?.priority ?? 'medium';
  document.getElementById('task-status').value = task?.status ?? defaultStatus;
  document.getElementById('task-due-date').value = task?.dueDate ?? '';
  updateFormCounters();
  openDialog(dialog);
  requestAnimationFrame(() => document.getElementById('task-title').focus());
}

export function readTaskForm() {
  return {
    id: document.getElementById('task-id').value,
    title: document.getElementById('task-title').value,
    description: document.getElementById('task-description').value,
    tags: document.getElementById('task-tags').value.split(','),
    priority: document.getElementById('task-priority').value,
    status: document.getElementById('task-status').value,
    dueDate: document.getElementById('task-due-date').value,
  };
}

export function showTaskDetail(task) {
  document.getElementById('detail-title').textContent = task.title;
  document.getElementById('detail-description').textContent = task.description || 'Tidak ada deskripsi.';
  document.getElementById('detail-status').textContent = STATUS_LABELS[task.status];
  document.getElementById('detail-priority').textContent = PRIORITY_LABELS[task.priority];
  document.getElementById('detail-due').textContent = formatDateOnly(task.dueDate);
  document.getElementById('detail-tags').textContent = task.tags.length ? task.tags.join(', ') : 'Tidak ada tag';
  document.getElementById('detail-created').textContent = formatDateTime(task.createdAt);
  document.getElementById('detail-updated').textContent = formatDateTime(task.updatedAt);
  document.getElementById('detail-dialog').dataset.taskId = task.id;
  openDialog(document.getElementById('detail-dialog'));
}

export function showDeleteConfirmation(task) {
  document.getElementById('delete-task-title').textContent = task.title;
  document.getElementById('delete-dialog').dataset.taskId = task.id;
  openDialog(document.getElementById('delete-dialog'));
}

export function showImportConfirmation(fileName, meta, storageBlocked) {
  document.getElementById('import-filename').textContent = fileName;
  document.getElementById('import-task-count').textContent = String(meta.taskCount);
  const note = document.getElementById('import-note');
  note.textContent = storageBlocked
    ? 'Penyimpanan lokal sedang diblokir. Impor hanya akan berlaku di memori dan tidak akan menimpa data lama di storage.'
    : 'Data lama akan diganti setelah Anda mengonfirmasi.';
  document.getElementById('import-dialog').dataset.fileName = fileName;
  openDialog(document.getElementById('import-dialog'));
}
