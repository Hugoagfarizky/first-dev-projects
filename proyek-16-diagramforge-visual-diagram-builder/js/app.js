import { createDiagram, createNode, addNode, addEdge } from './diagram-model.js';
import { DiagramHistory } from './history.js';
import { loadDiagram, saveDiagram } from './storage.js';
import { exportDiagramJson, importDiagramJson, IMPORT_SIZE_LIMIT } from './import-export.js';
import { exportDiagramSvg, exportDiagramPng, createExportFilename, downloadBlob } from './visual-export.js';
import { DiagramController } from './canvas-controller.js';

const AUTOSAVE_DELAY = 500;

let controller = null;
let autosaveTimer = null;
let autosaveToken = 0;
let pendingAutosaveDiagram = null;
let storageBlocked = false;
let storageAvailable = true;
let saveStatusText = 'Memuat...';

function clone(value) {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value));
}

function statusElement() {
  return document.getElementById('app-status');
}

function toneForSaveStatus(text) {
  const lower = String(text ?? '').toLowerCase();
  if (lower.includes('gagal') || lower.includes('rusak') || lower.includes('tidak tersedia')) {
    return 'error';
  }
  if (lower.includes('belum') || lower.includes('dibatalkan')) {
    return 'warn';
  }
  if (lower.includes('menyimpan') || lower.includes('mengekspor') || lower.includes('memuat')) {
    return 'saving';
  }
  return 'ok';
}

function setSaveStatus(text) {
  saveStatusText = text;
  const el = statusElement();
  if (el) {
    el.textContent = text;
    if (el.dataset) {
      el.dataset.tone = toneForSaveStatus(text);
    }
  }
}

function cancelPendingAutosave() {
  autosaveToken += 1;
  if (autosaveTimer !== null) {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
  }
  pendingAutosaveDiagram = null;
}

function scheduleAutosave(diagram) {
  if (storageBlocked || !storageAvailable) {
    setSaveStatus(storageBlocked ? 'Penyimpanan rusak: autosave dinonaktifkan' : 'Penyimpanan tidak tersedia');
    return;
  }

  const payload = clone(diagram);
  cancelPendingAutosave();
  pendingAutosaveDiagram = payload;
  const token = ++autosaveToken;
  autosaveTimer = setTimeout(() => {
    if (token !== autosaveToken) {
      return;
    }
    const toSave = pendingAutosaveDiagram;
    pendingAutosaveDiagram = null;
    if (!toSave) {
      return;
    }
    setSaveStatus('Menyimpan...');
    const result = saveDiagram(toSave);
    if (result.ok) {
      setSaveStatus('Tersimpan');
    } else {
      setSaveStatus(`Gagal menyimpan: ${result.error}`);
    }
  }, AUTOSAVE_DELAY);

  setSaveStatus('Menyimpan...');
}

function attachHistory(targetController) {
  const history = targetController.history;
  const originalPush = history.push.bind(history);
  const originalUndo = history.undo.bind(history);
  const originalRedo = history.redo.bind(history);
  const originalSetViewport = targetController.setViewport.bind(targetController);

  history.push = (snapshot) => {
    const result = originalPush(snapshot);
    if (result) {
      scheduleAutosave(snapshot);
    }
    return result;
  };
  history.undo = () => {
    const result = originalUndo();
    if (result) {
      scheduleAutosave(result);
    }
    return result;
  };
  history.redo = () => {
    const result = originalRedo();
    if (result) {
      scheduleAutosave(result);
    }
    return result;
  };
  targetController.setViewport = (viewport) => {
    originalSetViewport(viewport);
    scheduleAutosave(targetController.diagram);
  };
}

function resetControllerState(targetController, diagram, statusText) {
  targetController.diagram = diagram;
  targetController.history = new DiagramHistory(diagram);
  attachHistory(targetController);
  targetController.selection = null;
  targetController.connectMode = false;
  targetController.connectSourceId = null;
  targetController.connectPreview = null;
  targetController.renderAll();
  setSaveStatus(statusText);
}

function loadStartup() {
  cancelPendingAutosave();
  const loaded = loadDiagram();

  if (loaded.status === 'loaded') {
    storageBlocked = false;
    storageAvailable = true;
    resetControllerState(controller, loaded.diagram, 'Tersimpan');
    return loaded;
  }

  if (loaded.status === 'empty') {
    storageBlocked = false;
    storageAvailable = true;
    const diagram = createDiagram();
    resetControllerState(controller, diagram, 'Belum tersimpan');
    return loaded;
  }

  storageAvailable = loaded.status !== 'unavailable';
  storageBlocked = loaded.status === 'invalid' || loaded.status === 'unavailable';
  const diagram = createDiagram();
  resetControllerState(controller, diagram, loaded.status === 'invalid'
    ? 'Penyimpanan rusak: autosave dinonaktifkan'
    : loaded.status === 'unavailable'
      ? 'Penyimpanan tidak tersedia'
      : `Gagal memuat: ${loaded.error}`);
  return loaded;
}

function confirmWithDialog({ title, message, confirmLabel = 'Lanjutkan' }) {
  if (typeof document === 'undefined') {
    return Promise.resolve(window.confirm(message));
  }
  const dialog = document.getElementById('confirm-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') {
    return Promise.resolve(window.confirm(message));
  }

  const titleEl = document.getElementById('confirm-dialog-title');
  const messageEl = document.getElementById('confirm-dialog-message');
  const acceptEl = document.getElementById('confirm-dialog-accept');

  if (titleEl) {
    titleEl.textContent = title;
  }
  if (messageEl) {
    messageEl.textContent = message;
  }
  if (acceptEl) {
    acceptEl.textContent = confirmLabel;
  }

  return new Promise((resolve) => {
    const onClose = () => {
      const confirmed = dialog.returnValue === 'confirm';
      dialog.returnValue = '';
      dialog.removeEventListener('close', onClose);
      resolve(confirmed);
    };
    dialog.addEventListener('close', onClose);
    dialog.returnValue = '';
    dialog.showModal();
  });
}

function applyNewDiagram() {
  cancelPendingAutosave();
  storageBlocked = !storageAvailable;
  const diagram = createDiagram();
  resetControllerState(controller, diagram, storageAvailable ? 'Menyimpan...' : 'Penyimpanan tidak tersedia');

  if (storageAvailable) {
    const result = saveDiagram(diagram);
    setSaveStatus(result.ok ? 'Tersimpan' : `Gagal menyimpan: ${result.error}`);
  }
  return true;
}

function createNewDiagram() {
  if (controller.diagram.nodes.length > 0 || controller.diagram.edges.length > 0) {
    if (!window.confirm('Buat diagram baru? Diagram saat ini akan diganti.')) {
      setSaveStatus('Pembuatan diagram baru dibatalkan.');
      return false;
    }
  }
  return applyNewDiagram();
}

async function createNewDiagramInteractive() {
  if (controller.diagram.nodes.length > 0 || controller.diagram.edges.length > 0) {
    const confirmed = await confirmWithDialog({
      title: 'Buat diagram baru?',
      message: 'Diagram yang sedang aktif di kanvas akan diganti dengan kanvas kosong.',
      confirmLabel: 'Buat baru',
    });
    if (!confirmed) {
      setSaveStatus('Pembuatan diagram baru dibatalkan.');
      return false;
    }
  }
  return applyNewDiagram();
}

function applyImportedDiagram(imported) {
  cancelPendingAutosave();
  storageBlocked = !storageAvailable;
  resetControllerState(controller, imported, storageAvailable ? 'Menyimpan...' : 'Penyimpanan tidak tersedia');

  if (storageAvailable) {
    const result = saveDiagram(imported);
    setSaveStatus(result.ok ? 'Tersimpan' : `Gagal menyimpan: ${result.error}`);
  }
  return true;
}

function importDiagramText(text) {
  let imported;
  try {
    imported = importDiagramJson(text);
  } catch (error) {
    setSaveStatus(`Impor gagal: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
    throw error;
  }

  if (controller.diagram.nodes.length > 0 || controller.diagram.edges.length > 0) {
    if (!window.confirm('Ganti diagram dengan file impor?')) {
      setSaveStatus('Impor dibatalkan.');
      return false;
    }
  }

  return applyImportedDiagram(imported);
}

async function importDiagramTextInteractive(text) {
  let imported;
  try {
    imported = importDiagramJson(text);
  } catch (error) {
    setSaveStatus(`Impor gagal: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
    throw error;
  }

  if (controller.diagram.nodes.length > 0 || controller.diagram.edges.length > 0) {
    const confirmed = await confirmWithDialog({
      title: 'Ganti diagram dengan impor?',
      message: `Impor "${imported.name}" (${imported.nodes.length} node, ${imported.edges.length} edge) akan menggantikan diagram saat ini.`,
      confirmLabel: 'Ganti diagram',
    });
    if (!confirmed) {
      setSaveStatus('Impor dibatalkan.');
      return false;
    }
  }

  return applyImportedDiagram(imported);
}

function handleImportFile(file) {
  if (!file) {
    return;
  }
  if (file.size > IMPORT_SIZE_LIMIT) {
    setSaveStatus(`Impor gagal: ukuran file melebihi ${IMPORT_SIZE_LIMIT} byte.`);
    return;
  }

  const reader = new FileReader();
  reader.onload = async () => {
    try {
      await importDiagramTextInteractive(reader.result);
    } catch (error) {
      setSaveStatus(`Impor gagal: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
    }
  };
  reader.onerror = () => {
    setSaveStatus('Impor gagal: file tidak dapat dibaca.');
  };
  reader.readAsText(file);
}

function exportDiagramJsonFile() {
  try {
    const json = exportDiagramJson(controller.diagram);
    const blob = new Blob([json], { type: 'application/json' });
    if (!blob || blob.size === 0) {
      throw new Error('Blob ekspor tidak valid.');
    }
    downloadBlob(blob, createExportFilename('json'));
    setSaveStatus('Ekspor JSON siap diunduh.');
  } catch (error) {
    setSaveStatus(`Ekspor gagal: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
  }
}

function exportSvgFile() {
  try {
    const svg = exportDiagramSvg(controller.diagram);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    if (!blob || blob.size === 0) {
      throw new Error('Blob SVG tidak valid.');
    }
    downloadBlob(blob, createExportFilename('svg'));
    setSaveStatus('Ekspor SVG siap diunduh.');
  } catch (error) {
    setSaveStatus(`Ekspor SVG gagal: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
  }
}

async function exportPngFile() {
  try {
    setSaveStatus('Mengekspor PNG...');
    const blob = await exportDiagramPng(controller.diagram);
    if (!blob || blob.size === 0) {
      throw new Error('Blob PNG tidak valid.');
    }
    downloadBlob(blob, createExportFilename('png'));
    setSaveStatus('Ekspor PNG siap diunduh.');
  } catch (error) {
    setSaveStatus(`Ekspor PNG gagal: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
  }
}

function loadSampleDiagram() {
  if (!controller) {
    return false;
  }
  const base = createDiagram({
    id: controller.diagram.id,
    name: 'Alur Verifikasi Pesanan',
    createdAt: controller.diagram.createdAt,
  });

  const nStart = createNode('startEnd', 220, 260, { text: 'Terima Pesanan' });
  const nInput = createNode('inputOutput', 460, 260, { text: 'Baca Data Form' });
  const nCheck = createNode('decision', 740, 260, { text: 'Data Valid?' });
  const nProcess = createNode('process', 1040, 200, { text: 'Simpan & Proses' });
  const nError = createNode('process', 740, 470, {
    text: 'Tampilkan Galat',
    fill: '#fef2f2',
    stroke: '#b91c1c',
    textColor: '#0f172a',
  });
  const nEnd = createNode('startEnd', 1300, 200, { text: 'Selesai' });

  let sample = base;
  for (const node of [nStart, nInput, nCheck, nProcess, nError, nEnd]) {
    sample = addNode(sample, node);
  }
  sample = addEdge(sample, nStart.id, nInput.id);
  sample = addEdge(sample, nInput.id, nCheck.id);
  sample = addEdge(sample, nCheck.id, nProcess.id, 'Ya');
  sample = addEdge(sample, nCheck.id, nError.id, 'Tidak');
  sample = addEdge(sample, nProcess.id, nEnd.id);
  sample = addEdge(sample, nError.id, nInput.id, 'Perbaiki');

  controller.selection = null;
  controller.connectMode = false;
  controller.connectSourceId = null;
  controller.connectPreview = null;
  controller.commitDiagram(sample);
  controller.fitToView();
  controller.updateStatus('Diagram contoh dimuat.');
  return true;
}

function initToolbarRovingTabindex(toolbar) {
  if (!toolbar || typeof toolbar.querySelectorAll !== 'function') {
    return;
  }
  const items = Array.from(toolbar.querySelectorAll('button'));
  if (items.length === 0) {
    return;
  }
  items.forEach((button, index) => {
    button.tabIndex = index === 0 ? 0 : -1;
  });

  toolbar.addEventListener('focusin', (event) => {
    const target = event.target?.closest?.('button');
    if (target && items.includes(target)) {
      items.forEach((button) => {
        button.tabIndex = button === target ? 0 : -1;
      });
    }
  });

  toolbar.addEventListener('keydown', (event) => {
    const current = event.target?.closest?.('button');
    const currentIndex = items.indexOf(current);
    if (currentIndex === -1) {
      return;
    }

    const vertical = toolbar.getAttribute('aria-orientation') === 'vertical';
    const rtl = typeof getComputedStyle === 'function' && getComputedStyle(toolbar).direction === 'rtl';
    const nextKey = vertical ? 'ArrowDown' : (rtl ? 'ArrowLeft' : 'ArrowRight');
    const prevKey = vertical ? 'ArrowUp' : (rtl ? 'ArrowRight' : 'ArrowLeft');

    let nextIndex = null;
    if (event.key === nextKey) {
      nextIndex = (currentIndex + 1) % items.length;
    } else if (event.key === prevKey) {
      nextIndex = (currentIndex - 1 + items.length) % items.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = items.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      items[nextIndex].focus();
    }
  });
}

function guardAction(button, handler) {
  if (!button || typeof button.addEventListener !== 'function') {
    return;
  }
  button.addEventListener('click', () => {
    if (button.getAttribute?.('aria-disabled') === 'true') {
      return;
    }
    handler();
  });
}

function initializeApp() {
  const svg = document.getElementById('diagram-canvas');
  const status = document.getElementById('app-status');
  const info = document.getElementById('diagram-info');
  const titleChip = document.getElementById('diagram-title-chip');
  const modeBadge = document.getElementById('canvas-mode-badge');
  const inspector = document.getElementById('inspector');
  const emptyState = document.getElementById('empty-state');

  const buttons = {
    addStartEnd: document.getElementById('add-startEnd'),
    addProcess: document.getElementById('add-process'),
    addDecision: document.getElementById('add-decision'),
    addInputOutput: document.getElementById('add-inputOutput'),
    connect: document.getElementById('connect-mode'),
    delete: document.getElementById('delete-selection'),
    undo: document.getElementById('undo'),
    redo: document.getElementById('redo'),
    zoomIn: document.getElementById('zoom-in'),
    zoomOut: document.getElementById('zoom-out'),
    fit: document.getElementById('fit-view'),
    resetZoom: document.getElementById('reset-zoom'),
    pan: document.getElementById('pan-mode'),
    newDiagram: document.getElementById('new-diagram'),
    importJson: document.getElementById('import-json'),
    exportJson: document.getElementById('export-json'),
    exportSvg: document.getElementById('export-svg'),
    exportPng: document.getElementById('export-png'),
    loadSample: document.getElementById('load-sample'),
    emptyAddStart: document.getElementById('empty-add-start'),
  };

  const fileInput = document.getElementById('import-file');

  controller = new DiagramController({
    svg,
    statusEl: status,
    infoEl: info,
    titleEl: titleChip,
    modeBadgeEl: modeBadge,
    inspectorEl: inspector,
    emptyStateEl: emptyState,
    buttons,
    keyTarget: document,
    onLiveChange: (diagram) => scheduleAutosave(diagram),
  });

  const originalUpdateStatus = controller.updateStatus.bind(controller);
  controller.updateStatus = (message = '') => {
    originalUpdateStatus(message);
    if (status) {
      if (message && /^Gagal/i.test(message)) {
        status.textContent = message;
        if (status.dataset) {
          status.dataset.tone = 'error';
        }
      } else {
        status.textContent = saveStatusText;
        if (status.dataset) {
          status.dataset.tone = toneForSaveStatus(saveStatusText);
        }
      }
    }
  };

  attachHistory(controller);

  guardAction(buttons.addStartEnd, () => controller.addNode('startEnd'));
  guardAction(buttons.addProcess, () => controller.addNode('process'));
  guardAction(buttons.addDecision, () => controller.addNode('decision'));
  guardAction(buttons.addInputOutput, () => controller.addNode('inputOutput'));
  guardAction(buttons.connect, () => controller.toggleConnectMode());
  guardAction(buttons.delete, () => controller.deleteSelection());
  guardAction(buttons.undo, () => controller.undo());
  guardAction(buttons.redo, () => controller.redo());
  guardAction(buttons.zoomIn, () => controller.zoomIn());
  guardAction(buttons.zoomOut, () => controller.zoomOut());
  guardAction(buttons.fit, () => controller.fitToView());
  guardAction(buttons.resetZoom, () => controller.resetZoom());
  guardAction(buttons.pan, () => controller.togglePanMode());
  guardAction(buttons.newDiagram, createNewDiagramInteractive);
  guardAction(buttons.exportJson, exportDiagramJsonFile);
  guardAction(buttons.exportSvg, exportSvgFile);
  guardAction(buttons.exportPng, exportPngFile);
  guardAction(buttons.importJson, () => fileInput?.click());
  guardAction(buttons.loadSample, loadSampleDiagram);
  guardAction(buttons.emptyAddStart, () => controller.addNode('startEnd'));

  fileInput?.addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    handleImportFile(file);
    event.target.value = '';
  });

  if (typeof HTMLElement !== 'undefined' && !('focusGroup' in HTMLElement.prototype)) {
    document.querySelectorAll?.('[role="toolbar"]').forEach((bar) => initToolbarRovingTabindex(bar));
  }

  window.addEventListener('pagehide', () => {
    cancelPendingAutosave();
  });

  loadStartup();

  if (status && !status.textContent) {
    setSaveStatus(saveStatusText);
  }

  if (typeof window !== 'undefined') {
    window.diagramController = controller;
  }
}

if (typeof document !== 'undefined') {
  initializeApp();
}

if (typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'test') {
  globalThis.__diagramforgeTest = {
    createNewDiagram,
    importDiagramText,
    loadSampleDiagram,
    exportDiagramJson: () => (controller ? exportDiagramJson(controller.diagram) : null),
    loadStartup,
    getController: () => controller,
    getSaveStatus: () => saveStatusText,
    cancelPendingAutosave,
  };
}

export { initializeApp };
