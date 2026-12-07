import {
  addTask,
  boardFromTasks,
  createEmptyBoard,
  deleteTaskFromBoard,
  filterBoard,
  findTask,
  getBoardCounts,
  getTask,
  moveTask,
  updateTaskInBoard,
} from './board.js';
import { History } from './history.js';
import {
  MAX_IMPORT_BYTES,
  createExportFilename,
  exportBoardJson,
  parseImportJson,
} from './import-export.js';
import { clearStoredBoard, loadBoard, saveBoard } from './storage.js';
import {
  LIMITS,
  STATUS_LABELS,
  ValidationError,
  createTask,
  todayDateString,
} from './task-model.js';
import {
  announce,
  closeDialog,
  focusFallback,
  focusTaskControl,
  getFocusedTaskControl,
  hideToast,
  initDialogFallbacks,
  openDialog,
  prepareTaskForm,
  readTaskForm,
  renderBoard,
  setStorageRecoveryVisible,
  setStorageStatus,
  showDeleteConfirmation,
  showErrorToast,
  showFormError,
  showImportConfirmation,
  showTaskDetail,
  showToast,
  triggerToastAction,
  updateBoardStats,
  updateFilterUi,
  updateFormCounters,
  updateHistoryUi,
} from './ui.js';

const filters = {
  query: '',
  priority: 'all',
  due: 'all',
};

let board = createEmptyBoard();
let history = null;
let storage = null;
let storageBlocked = false;
let pendingImport = null;
let dragState = null;
let lastDeletedTaskId = null;

const timeFormatter = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
});

function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const random = globalThis.crypto?.getRandomValues
    ? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, '0')).join('')
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `task-${random}`;
}

function relativeDate(baseDate, offsetDays) {
  const date = new Date(baseDate.getTime());
  date.setDate(date.getDate() + offsetDays);
  return todayDateString(date);
}

function createStarterBoard(today = new Date()) {
  const samples = [
    createTask({
      id: 'sample-1',
      title: 'Finalisasi alur otentikasi pengguna',
      description: 'Validasi edge case sesi kedaluwarsa dan perbarui pesan error saat token ditolak.',
      tags: ['keamanan', 'sprint-1'],
      priority: 'high',
      status: 'in-progress',
      dueDate: relativeDate(today, 2),
    }, { now: today }),
    createTask({
      id: 'sample-2',
      title: 'Audit kontras komponen kartu & modal',
      description: 'Pastikan seluruh teks sekunder dan badge memenuhi standar WCAG AA di mode terang.',
      tags: ['ui', 'a11y'],
      priority: 'high',
      status: 'todo',
      dueDate: relativeDate(today, -1),
    }, { now: today }),
    createTask({
      id: 'sample-3',
      title: 'Susun dokumentasi skema ekspor JSON',
      description: 'Catat field wajib dan contoh payload versi 1 untuk cadangan data lokal.',
      tags: ['dokumen'],
      priority: 'low',
      status: 'todo',
      dueDate: null,
    }, { now: today }),
    createTask({
      id: 'sample-4',
      title: 'Uji performa render 200+ kartu tugas',
      description: 'Bandingkan waktu render ulang papan ketika filter dan pencarian diketik cepat.',
      tags: ['performa', 'qa'],
      priority: 'medium',
      status: 'in-progress',
      dueDate: relativeDate(today, 5),
    }, { now: today }),
    createTask({
      id: 'sample-5',
      title: 'Review pintasan keyboard navigasi papan',
      description: 'Verifikasi fokus tetap terjaga saat memindahkan atau menghapus kartu dengan keyboard.',
      tags: ['keyboard', 'ux'],
      priority: 'medium',
      status: 'review',
      dueDate: relativeDate(today, 1),
    }, { now: today }),
    createTask({
      id: 'sample-6',
      title: 'Rilis versi awal Flowboard v1',
      description: 'Papan Kanban lokal siap digunakan dengan riwayat Undo/Redo hingga 50 langkah.',
      tags: ['rilis'],
      priority: 'low',
      status: 'done',
      dueDate: null,
    }, { now: today }),
  ];

  return boardFromTasks(samples);
}

function render() {
  const today = new Date();
  const view = filterBoard(board, filters, { today });
  renderBoard(view, {
    board,
    filtersActive: view.active,
    today,
  });
  updateBoardStats(getBoardCounts(board, today));
  updateFilterUi(view);
  updateHistoryUi(history);
}

function persistBoard() {
  if (storageBlocked) {
    setStorageStatus('error', 'Tidak tersimpan · perubahan hanya di memori');
    return {
      ok: false,
      message: 'Penyimpanan sedang diblokir; data lama tidak ditimpa.',
    };
  }

  const result = saveBoard(storage, board);
  if (!result.ok) {
    storageBlocked = true;
    setStorageStatus('error', 'Gagal menyimpan · perubahan hanya di memori');
    return {
      ok: false,
      message: `${result.message} Ekspor JSON untuk menjaga cadangan.`,
    };
  }

  setStorageStatus('saved', `Tersimpan ${timeFormatter.format(new Date())}`);
  return { ok: true, message: '' };
}

function commit(nextBoard, label, options = {}) {
  const recorded = history.record(nextBoard, label);
  if (!recorded) {
    showToast('Tidak ada perubahan yang perlu disimpan.');
    return { applied: false, recorded: false, saved: false };
  }

  board = nextBoard;
  render();
  const persistence = persistBoard();
  const successMessage = options.successMessage ?? `${label} · tersimpan.`;
  const failureBase = options.failureMessage
    ?? `${label} diterapkan di memori, tetapi belum tersimpan.`;
  const failureMessage = `${failureBase} ${persistence.message}`.trim();

  if (persistence.ok) {
    showToast(successMessage, options.toastOptions);
    announce(options.successAnnounce ?? successMessage);
  } else {
    showErrorToast(failureMessage);
    announce(options.failureAnnounce ?? failureMessage);
  }

  return {
    applied: true,
    recorded: true,
    saved: persistence.ok,
    message: persistence.ok ? successMessage : failureMessage,
  };
}

function focusHistoryFallback() {
  if (getBoardCounts(board).total === 0) {
    document.getElementById('new-task-button').focus();
    return;
  }
  const undoButton = document.getElementById('undo-button');
  if (!undoButton.disabled) {
    undoButton.focus();
    return;
  }
  const redoButton = document.getElementById('redo-button');
  if (!redoButton.disabled) redoButton.focus();
}

function restoreFocusAfterHistory(priorFocus, previousDeleted) {
  const candidates = [];
  if (priorFocus) candidates.push(priorFocus);
  if (previousDeleted) candidates.push({ taskId: previousDeleted, control: 'edit' });
  for (const candidate of candidates) {
    if (!getTask(board, candidate.taskId)) continue;
    if (focusTaskControl(candidate.taskId, candidate.control)) {
      lastDeletedTaskId = null;
      return;
    }
  }
  if (candidates.some((candidate) => getTask(board, candidate.taskId))) {
    focusFallback();
  } else if (priorFocus) {
    focusHistoryFallback();
  }
}

function undo() {
  const priorFocus = getFocusedTaskControl();
  const previousDeleted = lastDeletedTaskId;
  const result = history.undo();
  if (!result) return;
  board = result.state;
  render();

  const persistence = persistBoard();
  const successMessage = `Undo: ${result.label}.`;
  const failureMessage = `Undo diterapkan di memori, tetapi belum tersimpan. ${persistence.message}`.trim();
  if (persistence.ok) {
    showToast(successMessage);
    announce(`Undo diterapkan untuk ${result.label}.`);
  } else {
    showErrorToast(failureMessage);
    announce(failureMessage);
  }
  restoreFocusAfterHistory(priorFocus, previousDeleted);
}

function redo() {
  const priorFocus = getFocusedTaskControl();
  const result = history.redo();
  if (!result) return;
  board = result.state;
  render();

  const persistence = persistBoard();
  const successMessage = `Redo: ${result.label}.`;
  const failureMessage = `Redo diterapkan di memori, tetapi belum tersimpan. ${persistence.message}`.trim();
  if (persistence.ok) {
    showToast(successMessage);
    announce(`Redo diterapkan untuk ${result.label}.`);
  } else {
    showErrorToast(failureMessage);
    announce(failureMessage);
  }
  restoreFocusAfterHistory(priorFocus, null);
}

function resetFilters() {
  filters.query = '';
  filters.priority = 'all';
  filters.due = 'all';
  document.getElementById('search-input').value = '';
  document.getElementById('priority-filter').value = 'all';
  document.getElementById('due-filter').value = 'all';
  render();
  announce('Filter direset.');
}

function updateFiltersFromControls() {
  filters.query = document.getElementById('search-input').value;
  filters.priority = document.getElementById('priority-filter').value;
  filters.due = document.getElementById('due-filter').value;
  render();
}

function isTaskVisibleUnderFilters(taskId) {
  const view = filterBoard(board, filters, { today: new Date() });
  return Boolean(getTask({ columns: view.columns }, taskId));
}

function handleTaskSubmit(event) {
  event.preventDefault();
  const values = readTaskForm();
  const dialog = document.getElementById('task-dialog');
  try {
    if (values.id) {
      const existing = getTask(board, values.id);
      if (!existing) throw new Error('Tugas yang akan diedit tidak ditemukan.');
      const next = updateTaskInBoard(board, values.id, values);
      const viewAfter = filterBoard(next, filters, { today: new Date() });
      const hiddenByFilter = viewAfter.active && !getTask({ columns: viewAfter.columns }, values.id);
      const result = commit(next, 'Edit tugas', hiddenByFilter
        ? {
            successMessage: 'Perubahan disimpan, namun tugas tersembunyi oleh filter aktif.',
            toastOptions: { actionLabel: 'Reset filter', onAction: resetFilters },
          }
        : {});
      if (result.applied) {
        closeDialog(dialog);
        if (!focusTaskControl(values.id, 'edit')) focusFallback();
      }
    } else {
      const task = createTask(
        { ...values, id: undefined },
        { idFactory: createId },
      );
      const next = addTask(board, task);
      const viewAfter = filterBoard(next, filters, { today: new Date() });
      const hiddenByFilter = viewAfter.active && !getTask({ columns: viewAfter.columns }, task.id);
      const result = commit(next, 'Tambah tugas', hiddenByFilter
        ? {
            successMessage: `Tugas ditambahkan ke ${STATUS_LABELS[task.status]}, namun tersembunyi oleh filter aktif.`,
            toastOptions: { actionLabel: 'Reset filter', onAction: resetFilters },
          }
        : {});
      if (result.applied) {
        closeDialog(dialog);
        if (!hiddenByFilter && isTaskVisibleUnderFilters(task.id)) {
          focusTaskControl(task.id, 'detail');
        }
      }
    }
  } catch (error) {
    if (error instanceof ValidationError) showFormError(error.message, error.field);
    else showFormError(error.message || 'Tugas gagal disimpan.');
  }
}

function handleConfirmDelete() {
  const dialog = document.getElementById('delete-dialog');
  const taskId = dialog.dataset.taskId;
  const task = getTask(board, taskId);
  if (!task) {
    closeDialog(dialog);
    showErrorToast('Tugas tidak ditemukan.');
    return;
  }
  const found = findTask(board, taskId);
  const columnTasks = found ? board.columns[found.status] : [];
  const neighborId = found
    ? (columnTasks[found.index + 1]?.id ?? columnTasks[found.index - 1]?.id ?? null)
    : null;
  try {
    const next = deleteTaskFromBoard(board, taskId);
    const result = commit(next, 'Hapus tugas', {
      successMessage: `“${task.title}” dihapus.`,
      toastOptions: { actionLabel: 'Undo', onAction: undo },
    });
    if (!result.applied) return;
    closeDialog(dialog);
    lastDeletedTaskId = taskId;
    if (neighborId && focusTaskControl(neighborId, 'edit')) return;
    if (getBoardCounts(board).total === 0) {
      document.getElementById('new-task-button').focus();
    } else {
      document.getElementById('undo-button').focus();
    }
  } catch (error) {
    closeDialog(dialog);
    showErrorToast(error.message);
  }
}

function handleConfirmResetStorage() {
  const dialog = document.getElementById('reset-storage-dialog');
  const cleared = clearStoredBoard(storage);
  if (!cleared) {
    closeDialog(dialog);
    showErrorToast('Penyimpanan browser tetap tidak dapat diakses.');
    return;
  }
  storageBlocked = false;
  setStorageRecoveryVisible(false);
  const saved = saveBoard(storage, board);
  closeDialog(dialog);
  if (saved.ok) {
    setStorageStatus('saved', `Direset & tersimpan ${timeFormatter.format(new Date())}`);
    showToast('Penyimpanan lokal berhasil direset dan dibuka kembali.');
    announce('Penyimpanan lokal berhasil direset.');
  } else {
    storageBlocked = true;
    setStorageRecoveryVisible(true);
    setStorageStatus('error', 'Gagal menyimpan · perubahan hanya di memori');
    showErrorToast(saved.message);
  }
}

function handleLoadSampleBoard() {
  const starter = createStarterBoard(new Date());
  commit(starter, 'Muat contoh papan', {
    successMessage: 'Contoh papan (6 tugas) dimuat dan disimpan.',
  });
}

async function handleImportFile(event) {
  const input = event.currentTarget;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  if (file.size > MAX_IMPORT_BYTES) {
    showErrorToast(`File ${file.size} byte melebihi batas ${MAX_IMPORT_BYTES} byte.`);
    announce('Impor dibatalkan karena ukuran file terlalu besar.');
    return;
  }

  let text;
  try {
    text = await file.text();
  } catch {
    showErrorToast('File tidak dapat dibaca.');
    return;
  }

  const parsed = parseImportJson(text);
  if (!parsed.ok) {
    showErrorToast(parsed.message);
    announce('Impor dibatalkan karena file tidak valid.');
    return;
  }

  pendingImport = { fileName: file.name, board: parsed.board, meta: parsed.meta };
  showImportConfirmation(file.name, parsed.meta, storageBlocked);
}

function handleConfirmImport() {
  if (!pendingImport) {
    closeDialog(document.getElementById('import-dialog'));
    return;
  }
  const next = pendingImport.board;
  const fileName = pendingImport.fileName;
  pendingImport = null;
  lastDeletedTaskId = null;
  closeDialog(document.getElementById('import-dialog'));
  resetFilters();
  commit(next, 'Impor papan', {
    successMessage: `Papan dari ${fileName} berhasil diimpor.`,
    failureMessage: `Papan dari ${fileName} diimpor ke memori, tetapi belum tersimpan.`,
  });
}

function handleExport() {
  try {
    const text = exportBoardJson(board);
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = createExportFilename();
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    showToast('Ekspor JSON dimulai. File dibuat di browser.');
    announce('Ekspor JSON dimulai.');
  } catch (error) {
    showErrorToast(`Ekspor gagal: ${error.message}`);
  }
}

function handleBoardClick(event) {
  const action = event.target.closest('[data-action]');
  if (!action) return;
  const type = action.dataset.action;

  if (type === 'add') {
    prepareTaskForm(null, action.dataset.status);
    return;
  }

  const card = action.closest('.task-card');
  const taskId = card?.dataset.taskId;
  const task = taskId ? getTask(board, taskId) : null;
  if (!task) {
    showErrorToast('Tugas tidak ditemukan.');
    return;
  }

  if (type === 'detail') {
    showTaskDetail(task);
  } else if (type === 'edit') {
    prepareTaskForm(task);
  } else if (type === 'delete') {
    showDeleteConfirmation(task);
  } else if (type === 'move-up' || type === 'move-down') {
    if (filterBoard(board, filters).active) return;
    const found = findTask(board, task.id);
    if (!found) return;
    const columnLength = board.columns[found.status].length;
    const targetIndex = type === 'move-up' ? found.index - 1 : found.index + 1;
    if (targetIndex < 0 || targetIndex >= columnLength) return;

    const next = moveTask(board, task.id, found.status, targetIndex);
    const result = commit(next, 'Urutkan ulang kartu', {
      successMessage: `${task.title} dipindahkan ke posisi ${targetIndex + 1} dari ${columnLength}.`,
      successAnnounce: `${task.title} dipindahkan ke posisi ${targetIndex + 1} dari ${columnLength} di ${STATUS_LABELS[found.status]}.`,
    });
    if (result.applied) focusTaskControl(task.id, type);
  }
}

function handleStatusChange(event) {
  const select = event.target.closest('select[data-action="move"]');
  if (!select) return;
  const card = select.closest('.task-card');
  const task = card ? getTask(board, card.dataset.taskId) : null;
  if (!task || task.status === select.value) return;

  try {
    const next = moveTask(board, task.id, select.value, 0);
    const result = commit(next, `Pindah ke ${STATUS_LABELS[select.value]}`);
    if (result.applied && !focusTaskControl(task.id, 'status')) focusFallback();
  } catch (error) {
    showErrorToast(error.message);
    render();
  }
}

function clearDropIndicators() {
  document.querySelectorAll('.board-column.is-drop-target').forEach((column) => {
    column.classList.remove('is-drop-target');
  });
  document.querySelectorAll('.drop-marker').forEach((marker) => marker.remove());
}

function finishDrag() {
  clearDropIndicators();
  document.querySelectorAll('.task-card.is-dragging').forEach((card) => {
    card.classList.remove('is-dragging');
  });
  dragState = null;
}

function handleDragStart(event) {
  if (filterBoard(board, filters).active) {
    event.preventDefault();
    return;
  }
  if (event.target.closest('button, select, input, textarea, a')) {
    event.preventDefault();
    return;
  }
  const card = event.target.closest('.task-card');
  if (!card) return;
  dragState = {
    taskId: card.dataset.taskId,
    targetStatus: null,
    targetIndex: null,
  };
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', card.dataset.taskId);
  card.classList.add('is-dragging');
}

function handleDragOver(event) {
  if (!dragState) return;
  const column = event.target.closest('.board-column');
  if (!column) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';

  const list = column.querySelector('.task-list');
  const cards = Array.from(list.querySelectorAll('.task-card:not(.is-dragging)'));
  const after = cards.find((card) => {
    const rect = card.getBoundingClientRect();
    return event.clientY < rect.top + rect.height / 2;
  }) ?? null;

  const targetStatus = column.dataset.status;
  const targetIndex = after ? cards.indexOf(after) : cards.length;
  if (dragState.targetStatus === targetStatus && dragState.targetIndex === targetIndex) {
    return;
  }

  clearDropIndicators();
  column.classList.add('is-drop-target');
  const marker = document.createElement('li');
  marker.className = 'drop-marker';
  marker.setAttribute('aria-hidden', 'true');
  if (after) list.insertBefore(marker, after);
  else list.append(marker);

  dragState.targetStatus = targetStatus;
  dragState.targetIndex = targetIndex;
}

function handleDrop(event) {
  if (!dragState) return;
  event.preventDefault();
  const { taskId, targetStatus, targetIndex } = dragState;
  finishDrag();
  if (!targetStatus || targetIndex === null) return;
  try {
    const next = moveTask(board, taskId, targetStatus, targetIndex);
    commit(next, 'Pindah atau urutkan tugas');
  } catch (error) {
    showErrorToast(error.message);
  }
}

function handleKeyboardShortcut(event) {
  if (event.key === 'Escape' && dragState) {
    finishDrag();
    announce('Pemindahan kartu dibatalkan.');
    return;
  }

  if (document.querySelector('dialog[open]')) return;

  const searchInput = document.getElementById('search-input');
  if (event.key === 'Escape' && document.activeElement === searchInput) {
    if (searchInput.value) {
      filters.query = '';
      searchInput.value = '';
      render();
      announce('Pencarian dikosongkan.');
    } else {
      searchInput.blur();
    }
    return;
  }

  const editable = event.target.closest('input, textarea, select, [contenteditable="true"]');
  if (editable) return;

  if (!event.ctrlKey && !event.metaKey && !event.altKey) {
    if (event.key === '/') {
      event.preventDefault();
      searchInput?.focus();
      return;
    }
    if (event.key.toLowerCase() === 'n') {
      event.preventDefault();
      prepareTaskForm(null, 'todo');
      return;
    }
  }

  if (!(event.ctrlKey || event.metaKey)) return;

  const key = event.key.toLowerCase();
  if (key === 'z') {
    event.preventDefault();
    if (event.shiftKey) redo();
    else undo();
  } else if (key === 'y') {
    event.preventDefault();
    redo();
  }
}

function bindEvents() {
  document.getElementById('new-task-button').addEventListener('click', () => {
    prepareTaskForm(null, 'todo');
  });
  document.getElementById('empty-add-button')?.addEventListener('click', () => {
    prepareTaskForm(null, 'todo');
  });
  document.getElementById('load-sample-button')?.addEventListener('click', handleLoadSampleBoard);
  document.getElementById('empty-reset-filters-button')?.addEventListener('click', resetFilters);
  document.getElementById('reset-storage-button')?.addEventListener('click', () => {
    openDialog(document.getElementById('reset-storage-dialog'));
  });
  document.getElementById('confirm-reset-storage-button')?.addEventListener('click', handleConfirmResetStorage);

  document.getElementById('undo-button').addEventListener('click', undo);
  document.getElementById('redo-button').addEventListener('click', redo);
  document.getElementById('reset-filters').addEventListener('click', resetFilters);
  document.getElementById('search-input').addEventListener('input', updateFiltersFromControls);
  document.getElementById('priority-filter').addEventListener('change', updateFiltersFromControls);
  document.getElementById('due-filter').addEventListener('change', updateFiltersFromControls);
  document.getElementById('export-button').addEventListener('click', handleExport);
  document.getElementById('import-button').addEventListener('click', () => {
    document.getElementById('import-input').click();
  });
  document.getElementById('import-input').addEventListener('change', handleImportFile);
  document.getElementById('confirm-import-button').addEventListener('click', handleConfirmImport);
  document.getElementById('confirm-delete-button').addEventListener('click', handleConfirmDelete);
  document.getElementById('edit-from-detail').addEventListener('click', () => {
    const taskId = document.getElementById('detail-dialog').dataset.taskId;
    const task = getTask(board, taskId);
    closeDialog(document.getElementById('detail-dialog'));
    if (task) prepareTaskForm(task);
    else showErrorToast('Tugas tidak ditemukan.');
  });

  document.getElementById('toast-action')?.addEventListener('click', triggerToastAction);
  document.addEventListener('click', (event) => {
    const closeToastButton = event.target.closest('[data-close-toast]');
    if (closeToastButton) {
      hideToast(closeToastButton.dataset.closeToast);
      return;
    }
    const closeButton = event.target.closest('[data-close-dialog]');
    if (!closeButton) return;
    const dialog = document.getElementById(closeButton.dataset.closeDialog);
    if (dialog) closeDialog(dialog);
  });

  document.getElementById('task-form').addEventListener('submit', handleTaskSubmit);
  const handleTaskFieldEdit = (event) => {
    const formError = document.getElementById('task-form-error');
    formError.textContent = '';
    formError.hidden = true;
    event.target.removeAttribute('aria-invalid');
    if (event.target.id === 'task-title') {
      document.getElementById('title-error').textContent = '';
      updateFormCounters();
    } else if (event.target.id === 'task-description') {
      updateFormCounters();
    } else if (event.target.id === 'task-tags') {
      const tagsError = document.getElementById('tags-error');
      if (tagsError) tagsError.textContent = '';
    }
  };
  document.getElementById('task-form').addEventListener('input', handleTaskFieldEdit);
  document.getElementById('task-form').addEventListener('change', handleTaskFieldEdit);

  document.getElementById('board').addEventListener('click', handleBoardClick);
  document.getElementById('board').addEventListener('change', handleStatusChange);
  document.getElementById('board').addEventListener('dragstart', handleDragStart);
  document.getElementById('board').addEventListener('dragover', handleDragOver);
  document.getElementById('board').addEventListener('drop', handleDrop);
  document.getElementById('board').addEventListener('dragend', finishDrag);
  document.getElementById('board').addEventListener('dragleave', (event) => {
    if (!dragState) return;
    const column = event.target.closest('.board-column');
    if (column && !column.contains(event.relatedTarget)) {
      column.classList.remove('is-drop-target');
      column.querySelectorAll('.drop-marker').forEach((marker) => marker.remove());
      if (dragState.targetStatus === column.dataset.status) {
        dragState.targetStatus = null;
        dragState.targetIndex = null;
      }
    }
  });

  document.addEventListener('keydown', handleKeyboardShortcut);
  document.getElementById('import-dialog').addEventListener('close', () => {
    pendingImport = null;
  });
  document.getElementById('delete-dialog').addEventListener('close', () => {
    document.getElementById('delete-dialog').dataset.taskId = '';
  });
}

function initialize() {
  storage = getStorage();
  const result = loadBoard(storage);
  storageBlocked = !result.canPersist;
  board = result.status === 'empty' ? createStarterBoard(new Date()) : result.board;
  history = new History(board, { limit: LIMITS.HISTORY_LIMIT });

  initDialogFallbacks();
  bindEvents();
  render();

  if (result.status === 'error') {
    setStorageStatus('error', 'Data lokal tidak dapat dibaca · tidak ditimpa');
    setStorageRecoveryVisible(true, result.message);
    showErrorToast(result.message);
    announce(result.message);
  } else if (result.status === 'unavailable') {
    setStorageStatus('error', 'Penyimpanan tidak tersedia · memori saja');
    setStorageRecoveryVisible(false);
    showErrorToast(result.message);
    announce(result.message);
  } else if (result.status === 'loaded') {
    setStorageRecoveryVisible(false);
    setStorageStatus('saved', 'Data lokal dimuat');
    announce('Data lokal berhasil dimuat.');
  } else if (result.status === 'empty') {
    setStorageRecoveryVisible(false);
    setStorageStatus('ready', 'Contoh awal · belum tersimpan');
    announce('Contoh papan awal dimuat. Ubah atau tambah tugas untuk mulai menyimpan.');
  } else if (result.status === 'migrated') {
    setStorageRecoveryVisible(false);
    const saved = saveBoard(storage, board);
    if (saved.ok) {
      setStorageStatus('saved', 'Data lama dimigrasikan');
      announce('Data lokal versi lama berhasil dimigrasikan.');
    } else {
      storageBlocked = true;
      setStorageStatus('error', 'Migrasi gagal disimpan · memori saja');
      showErrorToast(`${saved.message} Data lama tidak ditimpa.`);
      announce('Migrasi berhasil di memori tetapi gagal disimpan.');
    }
  }
}

initialize();
