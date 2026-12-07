import {
  EditorHistory,
  FILTER_DEFINITIONS,
  createDefaultState,
  getOutputDimensions,
  normalizeEditorState,
  resetEditorState,
  resetFilters,
  rotateLeft,
  rotateRight,
  toggleFlipX,
  toggleFlipY,
  updateFilter,
} from './editor-state.js';
import { createEditorControls } from './editor-controls.js';
import {
  createExportFilename,
  canvasToBlob,
  revokeObjectUrlLater,
} from './exporter.js';
import {
  SUPPORTED_IMAGE_TYPES,
  decodeImageFile,
  formatBytes,
  renderToCanvas,
} from './image-engine.js';

const PREVIEW_MAX_DIMENSION = 1600;
const ZOOM_MIN = 0.1;
const ZOOM_MAX = 4;
const ZOOM_FACTOR = 1.25;
const HISTORY_DEBOUNCE_MS = 260;

const controls = createEditorControls(document);
const objectUrls = new Set();

let sourceBitmap = null;
let sourceInfo = null;
let state = createDefaultState();
let history = null;
let showOriginal = false;
let zoomMode = 'fit';
let zoom = 1;
let currentPlan = null;
let previewFrame = null;
let zoomFitFrame = null;
let historyTimer = null;
let busy = false;
let dragDepth = 0;

function hasImage() {
  return Boolean(sourceBitmap && sourceInfo);
}

function typeLabel(type) {
  if (type === 'image/png') return 'PNG';
  if (type === 'image/jpeg') return 'JPEG';
  if (type === 'image/webp') return 'WebP';
  return type || 'Tidak diketahui';
}

function setStatus(message, tone = 'info') {
  controls.setStatus(message, tone);
}

function showError(message) {
  controls.showError(message);
  setStatus('Gagal memproses', 'error');
}

function setLastAction(message) {
  controls.setLastAction(message);
}

function cancelPendingHistory() {
  if (historyTimer) {
    clearTimeout(historyTimer);
    historyTimer = null;
  }
}

function flushPendingHistory() {
  cancelPendingHistory();
  if (!history) return false;
  const added = history.record(state);
  if (added) {
    controls.renderHistory(history);
    setLastAction('Perubahan filter dicatat dalam riwayat.');
  }
  return added;
}

function scheduleHistoryCommit() {
  if (!history) return;
  cancelPendingHistory();
  historyTimer = setTimeout(() => {
    historyTimer = null;
    if (history.record(state)) {
      controls.renderHistory(history);
      setLastAction('Perubahan filter dicatat dalam riwayat.');
    }
  }, HISTORY_DEBOUNCE_MS);
}

function exitBeforeComparison() {
  if (!showOriginal) return;
  showOriginal = false;
  controls.setBeforeActive(false);
}

function updateHistoryControls() {
  controls.renderHistory(history);
}

function getEffectiveFitScale(plan = currentPlan) {
  const canvas = controls.elements.previewCanvas;
  const rect = canvas?.getBoundingClientRect?.();
  if (rect && rect.width > 0 && plan?.renderWidth > 0) {
    return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, rect.width / plan.renderWidth));
  }
  return 1;
}

function applyZoom(plan = currentPlan) {
  if (!hasImage() || !plan) return;
  const canvas = controls.elements.previewCanvas;
  if (zoomMode === 'fit') {
    canvas.style.width = '';
    canvas.style.height = '';
    controls.setZoom('fit', 1, getEffectiveFitScale(plan));
    if (typeof window.requestAnimationFrame === 'function') {
      if (zoomFitFrame && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(zoomFitFrame);
      }
      zoomFitFrame = window.requestAnimationFrame(() => {
        zoomFitFrame = null;
        if (hasImage() && zoomMode === 'fit' && currentPlan) {
          controls.setZoom('fit', 1, getEffectiveFitScale(currentPlan));
        }
      });
    }
    return;
  }

  canvas.style.width = `${Math.max(1, Math.round(plan.renderWidth * zoom))}px`;
  canvas.style.height = `${Math.max(1, Math.round(plan.renderHeight * zoom))}px`;
  controls.setZoom('manual', zoom);
}

function renderPreview() {
  if (!hasImage()) return;

  try {
    const renderState = showOriginal ? createDefaultState() : state;
    const plan = renderToCanvas(sourceBitmap, renderState, controls.elements.previewCanvas, {
      maxDimension: PREVIEW_MAX_DIMENSION,
      background: null,
    });
    currentPlan = plan;
    const output = getOutputDimensions(sourceInfo.width, sourceInfo.height, state.rotation);
    controls.renderOutputDimensions(output.width, output.height);
    controls.renderExportSettings(controls.getExportFormat().value, controls.getJpegQuality());

    const canvas = controls.elements.previewCanvas;
    if (showOriginal) {
      controls.setCanvasCaption(`Gambar asli • ${sourceInfo.width} × ${sourceInfo.height} px`);
      controls.setPreviewSize('Menampilkan gambar asli tanpa filter atau transformasi.');
      canvas.setAttribute('aria-label', 'Pratinjau gambar asli');
    } else {
      controls.setCanvasCaption(`Hasil edit • pratinjau ${plan.renderWidth} × ${plan.renderHeight} px`);
      controls.setPreviewSize(
        `Pratinjau ${plan.renderWidth} × ${plan.renderHeight} px dari hasil ${output.width} × ${output.height} px.`,
      );
      canvas.setAttribute('aria-label', `Pratinjau hasil edit ${output.width} kali ${output.height} piksel`);
    }
    applyZoom(plan);
  } catch (error) {
    showError(`Gagal merender pratinjau: ${error.message}`);
  }
}

function schedulePreview() {
  if (previewFrame) return;
  previewFrame = window.requestAnimationFrame(() => {
    previewFrame = null;
    renderPreview();
  });
}

async function handleFiles(files) {
  const file = files?.[0];
  if (!file || busy) return;

  const snapshot = {
    sourceBitmap,
    sourceInfo,
    state,
    history,
    showOriginal,
    zoomMode,
    zoom,
    currentPlan,
  };
  busy = true;
  controls.setBusy(true, 'Membaca gambar…');
  setStatus('Membaca dan memvalidasi gambar…', 'loading');

  let decoded = null;
  let committed = false;
  try {
    decoded = await decodeImageFile(file);

    // Prepare and validate the replacement in a temporary canvas before
    // replacing any part of the active session.
    const preparationCanvas = document.createElement('canvas');
    renderToCanvas(decoded.bitmap, createDefaultState(), preparationCanvas, {
      maxDimension: PREVIEW_MAX_DIMENSION,
      background: null,
    });

    const newInfo = {
      name: file.name || 'gambar',
      type: file.type || '',
      size: file.size,
      width: decoded.width,
      height: decoded.height,
      sizeLabel: formatBytes(file.size),
    };

    // Commit session state only after decoding and render preparation succeed.
    sourceBitmap = decoded.bitmap;
    sourceInfo = newInfo;
    state = createDefaultState();
    history = new EditorHistory(state);
    showOriginal = false;
    zoomMode = 'fit';
    zoom = 1;
    currentPlan = null;
    cancelPendingHistory();

    controls.renderImage({
      loaded: true,
      name: newInfo.name,
      type: typeLabel(newInfo.type),
      width: newInfo.width,
      height: newInfo.height,
      sizeLabel: newInfo.sizeLabel,
      outputWidth: newInfo.width,
      outputHeight: newInfo.height,
      caption: `Gambar asli • ${newInfo.width} × ${newInfo.height} px`,
    });
    controls.setBeforeActive(false);
    controls.renderState(state);
    controls.renderExportSettings(controls.getExportFormat().value, controls.getJpegQuality());
    updateHistoryControls();
    controls.setLastAction('Sesi edit baru dimulai.');
    setStatus(`Dimuat: "${newInfo.name}"`, 'ok');
    renderPreview();

    // Release the previous bitmap only after the new session is fully rendered.
    snapshot.sourceBitmap?.close?.();
    committed = true;
    decoded = null;
  } catch (error) {
    if (decoded?.bitmap) {
      if (sourceBitmap === decoded.bitmap) {
        sourceBitmap = snapshot.sourceBitmap;
        sourceInfo = snapshot.sourceInfo;
        state = snapshot.state;
        history = snapshot.history;
        showOriginal = snapshot.showOriginal;
        zoomMode = snapshot.zoomMode;
        zoom = snapshot.zoom;
        currentPlan = snapshot.currentPlan;
      }
      decoded.bitmap.close?.();
    }

    controls.setBeforeActive(showOriginal);
    controls.renderState(state);
    updateHistoryControls();
    if (sourceBitmap) {
      renderPreview();
    } else {
      controls.renderImage({ loaded: false });
      controls.setZoom('fit');
    }
    showError(error.message || 'Gambar tidak dapat dimuat.');
  } finally {
    if (!committed && decoded?.bitmap && sourceBitmap === decoded.bitmap) {
      // Defensive cleanup if an unexpected path leaves the temporary bitmap assigned.
      sourceBitmap = snapshot.sourceBitmap;
      sourceInfo = snapshot.sourceInfo;
      decoded.bitmap.close?.();
    }
    busy = false;
    controls.setBusy(false);
  }
}

async function createSampleImageFile() {
  const width = 1280;
  const height = 800;
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = width;
  sampleCanvas.height = height;
  const ctx = sampleCanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia untuk membuat gambar contoh.');

  try {
    // Twilight sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.78);
    sky.addColorStop(0, '#0f202e');
    sky.addColorStop(0.5, '#1e4a5e');
    sky.addColorStop(1, '#e68c4c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Warm sun disc with crisp architectural glow
    const sunGrad = ctx.createRadialGradient(910, 260, 12, 910, 260, 190);
    sunGrad.addColorStop(0, '#fff2c2');
    sunGrad.addColorStop(0.32, '#ffd166');
    sunGrad.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(910, 260, 190, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff5d1';
    ctx.beginPath();
    ctx.arc(910, 260, 62, 0, Math.PI * 2);
    ctx.fill();

    // Layered architectural studio silhouettes
    ctx.fillStyle = '#152936';
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(240, 390);
    ctx.lineTo(520, 490);
    ctx.lineTo(820, 350);
    ctx.lineTo(1280, 480);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#101d27';
    ctx.fillRect(140, 270, 230, 430);
    ctx.fillStyle = '#1b3444';
    ctx.fillRect(140, 270, 80, 430);
    ctx.fillStyle = '#5ce3c3';
    ctx.fillRect(164, 304, 36, 180);

    ctx.fillStyle = '#0c151d';
    ctx.fillRect(420, 420, 320, 280);
    ctx.fillStyle = '#203b4a';
    ctx.fillRect(420, 420, 140, 280);

    // Warm rim highlights on foreground blocks
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(554, 420, 6, 280);
    ctx.fillStyle = '#ff9b91';
    ctx.fillRect(452, 460, 76, 10);
    ctx.fillRect(452, 484, 52, 10);

    // Color & grayscale calibration strip at bottom for testing filters
    const stripY = 716;
    const stripH = 84;
    ctx.fillStyle = '#0b1014';
    ctx.fillRect(0, stripY, width, stripH);

    const swatches = [
      '#ffffff', '#cbd5e1', '#64748b', '#1e293b', '#090d10',
      '#ef4444', '#f59e0b', '#ffd166', '#10b981', '#5ce3c3', '#38bdf8',
    ];
    const padX = 48;
    const gap = 12;
    const swatchW = Math.floor((width - padX * 2 - gap * (swatches.length - 1)) / swatches.length);
    swatches.forEach((hex, index) => {
      ctx.fillStyle = hex;
      ctx.fillRect(padX + index * (swatchW + gap), stripY + 22, swatchW, 40);
    });

    const { blob } = await canvasToBlob(sampleCanvas, { format: 'png' });
    if (typeof File === 'function') {
      return new File([blob], 'pixelforge-sample-studio.png', { type: 'image/png' });
    }
    return Object.assign(blob, { name: 'pixelforge-sample-studio.png' });
  } finally {
    sampleCanvas.width = 0;
    sampleCanvas.height = 0;
  }
}

async function handleLoadSample() {
  if (busy) return;
  try {
    const file = await createSampleImageFile();
    await handleFiles([file]);
  } catch (error) {
    showError(`Gagal membuat gambar contoh: ${error.message}`);
  }
}

function handleFilterInput(name, value) {
  if (!hasImage() || busy) return;
  exitBeforeComparison();
  state = updateFilter(state, name, value);
  controls.renderState(state);
  scheduleHistoryCommit();
  schedulePreview();
}

function handleFilterCommit() {
  if (!hasImage() || busy) return;
  flushPendingHistory();
  setStatus('Perubahan filter diterapkan.', 'ok');
}

function handleResetSingleFilter(name) {
  if (!hasImage() || busy) return;
  const definition = FILTER_DEFINITIONS[name];
  if (!definition) return;
  flushPendingHistory();
  if (state.filters[name] === definition.default) return;
  exitBeforeComparison();
  state = updateFilter(state, name, definition.default);
  history.record(state);
  controls.renderState(state);
  updateHistoryControls();
  schedulePreview();
  setStatus(`${definition.label} dikembalikan ke ${definition.default}${definition.unit}.`, 'ok');
  setLastAction(`${definition.label} direset.`);
}

function handleTransform(action) {
  if (!hasImage() || busy) return;
  flushPendingHistory();
  const transforms = {
    'rotate-left': rotateLeft,
    'rotate-right': rotateRight,
    'flip-x': toggleFlipX,
    'flip-y': toggleFlipY,
  };
  const transform = transforms[action];
  if (!transform) return;

  exitBeforeComparison();
  state = transform(state);
  history.record(state);
  controls.renderState(state);
  updateHistoryControls();
  schedulePreview();

  const messages = {
    'rotate-left': 'Gambar diputar 90° ke kiri.',
    'rotate-right': 'Gambar diputar 90° ke kanan.',
    'flip-x': 'Gambar dicerminkan horizontal.',
    'flip-y': 'Gambar dicerminkan vertikal.',
  };
  setStatus(messages[action], 'ok');
  setLastAction(messages[action]);
}

function handleResetFilters() {
  if (!hasImage() || busy) return;
  flushPendingHistory();
  exitBeforeComparison();
  state = resetFilters(state);
  history.record(state);
  controls.renderState(state);
  updateHistoryControls();
  schedulePreview();
  setStatus('Semua filter direset.', 'ok');
  setLastAction('Filter direset.');
}

function handleResetAll() {
  if (!hasImage() || busy) return;
  flushPendingHistory();
  exitBeforeComparison();
  state = resetEditorState();
  history.record(state);
  zoomMode = 'fit';
  zoom = 1;
  controls.renderState(state);
  updateHistoryControls();
  schedulePreview();
  setStatus('Pengaturan direset.', 'ok');
  setLastAction('Reset semua diterapkan.');
}

function handleUndo() {
  if (!hasImage() || !history || busy) return;
  flushPendingHistory();
  const next = history.undo();
  if (!next) return;
  exitBeforeComparison();
  state = normalizeEditorState(next);
  controls.renderState(state);
  updateHistoryControls();
  schedulePreview();
  setStatus('Undo diterapkan.', 'ok');
  setLastAction('Perubahan terakhir dibatalkan.');
}

function handleRedo() {
  if (!hasImage() || !history || busy) return;
  flushPendingHistory();
  const next = history.redo();
  if (!next) return;
  cancelPendingHistory();
  exitBeforeComparison();
  state = normalizeEditorState(next);
  controls.renderState(state);
  updateHistoryControls();
  schedulePreview();
  setStatus('Redo diterapkan.', 'ok');
  setLastAction('Perubahan yang dibatalkan diterapkan kembali.');
}

function handleToggleBefore() {
  if (!hasImage() || busy) return;
  showOriginal = !showOriginal;
  controls.setBeforeActive(showOriginal);
  renderPreview();
  setStatus(
    showOriginal ? 'Menampilkan gambar asli tanpa edit.' : 'Menampilkan hasil edit saat ini.',
    'info',
  );
}

function handleZoomIn() {
  if (!hasImage() || busy) return;
  if (zoomMode === 'fit') {
    zoom = getEffectiveFitScale(currentPlan);
  }
  zoomMode = 'manual';
  zoom = Math.min(ZOOM_MAX, zoom * ZOOM_FACTOR);
  applyZoom();
}

function handleZoomOut() {
  if (!hasImage() || busy) return;
  if (zoomMode === 'fit') {
    zoom = getEffectiveFitScale(currentPlan);
  }
  zoomMode = 'manual';
  zoom = Math.max(ZOOM_MIN, zoom / ZOOM_FACTOR);
  applyZoom();
}

function handleZoomFit() {
  if (!hasImage() || busy) return;
  zoomMode = 'fit';
  zoom = 1;
  applyZoom();
}

function handleExportSettingsChange(format, quality) {
  controls.renderExportSettings(format, quality);
}

async function handleExport() {
  if (!hasImage() || busy) return;
  const format = controls.getExportFormat();
  const quality = controls.getJpegQuality();
  const exportCanvas = document.createElement('canvas');
  busy = true;
  controls.setBusy(true, `Membuat ${format.label}…`);
  setStatus(`Menyiapkan ekspor ${format.label}…`, 'loading');

  try {
    renderToCanvas(sourceBitmap, state, exportCanvas, {
      maxDimension: Infinity,
      background: format.value === 'jpeg' ? '#ffffff' : null,
    });
    const { blob } = await canvasToBlob(exportCanvas, {
      format: format.value,
      quality,
    });
    if (!blob) throw new Error('Blob gambar tidak tersedia.');

    const filename = createExportFilename(sourceInfo.name, format.value);
    const url = URL.createObjectURL(blob);
    objectUrls.add(url);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
    revokeObjectUrlLater(url, 1500);
    setTimeout(() => objectUrls.delete(url), 1600);

    setStatus(`Ekspor ${format.label} siap: ${filename}`, 'ok');
    setLastAction(`Ekspor ${format.label} dibuat dengan ${exportCanvas.width} × ${exportCanvas.height} px.`);
  } catch (error) {
    showError(`Ekspor gagal: ${error.message}`);
  } finally {
    exportCanvas.width = 0;
    exportCanvas.height = 0;
    busy = false;
    controls.setBusy(false);
  }
}

function hasFilePayload(event) {
  return [...(event.dataTransfer?.types ?? [])].includes('Files');
}

function bindDragAndDrop() {
  const stage = controls.elements.workspaceStage;

  window.addEventListener('dragover', (event) => {
    if (hasFilePayload(event)) event.preventDefault();
  });
  window.addEventListener('drop', (event) => {
    if (hasFilePayload(event)) event.preventDefault();
  });

  stage.addEventListener('dragenter', (event) => {
    if (busy || !hasFilePayload(event)) return;
    event.preventDefault();
    dragDepth += 1;
    controls.setDropActive(true);
  });
  stage.addEventListener('dragover', (event) => {
    if (busy || !hasFilePayload(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  });
  stage.addEventListener('dragleave', (event) => {
    if (!hasFilePayload(event)) return;
    event.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) controls.setDropActive(false);
  });
  stage.addEventListener('drop', (event) => {
    if (!hasFilePayload(event)) return;
    event.preventDefault();
    dragDepth = 0;
    controls.setDropActive(false);
    if (busy) return;
    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length) handleFiles(files);
  });
}

function bindClipboardPaste() {
  window.addEventListener('paste', (event) => {
    if (busy) return;
    const clipboardFiles = [...(event.clipboardData?.files ?? [])];
    let imageFile = clipboardFiles.find((file) => SUPPORTED_IMAGE_TYPES.includes(file.type));

    if (!imageFile && event.clipboardData?.items) {
      for (const item of event.clipboardData.items) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          imageFile = item.getAsFile();
          if (imageFile) break;
        }
      }
    }

    if (!imageFile) return;
    event.preventDefault();
    handleFiles([imageFile]);
  });
}

function bindShortcuts() {
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !controls.elements.errorRegion.hidden) {
      controls.clearError();
      return;
    }

    if (busy) return;

    const tag = event.target?.tagName;
    const isTextField = tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && event.target?.type !== 'range');

    if (event.ctrlKey || event.metaKey) {
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      } else if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        handleRedo();
      } else if ((key === '=' || key === '+') && hasImage()) {
        event.preventDefault();
        handleZoomIn();
      } else if (key === '-' && hasImage()) {
        event.preventDefault();
        handleZoomOut();
      } else if (key === '0' && hasImage()) {
        event.preventDefault();
        handleZoomFit();
      }
      return;
    }

    if (!isTextField && !event.altKey && event.key === '\\' && hasImage()) {
      event.preventDefault();
      handleToggleBefore();
    }
  });
}

function bindResizeSync() {
  let resizeFrame = null;
  window.addEventListener('resize', () => {
    if (!hasImage() || zoomMode !== 'fit' || typeof window.requestAnimationFrame !== 'function') return;
    if (resizeFrame) return;
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = null;
      if (hasImage() && zoomMode === 'fit' && currentPlan) {
        controls.setZoom('fit', 1, getEffectiveFitScale(currentPlan));
      }
    });
  });
}

function initialize() {
  controls.bind({
    onFiles: handleFiles,
    onLoadSample: handleLoadSample,
    onFilterInput: handleFilterInput,
    onFilterCommit: handleFilterCommit,
    onResetSingleFilter: handleResetSingleFilter,
    onTransform: handleTransform,
    onResetFilters: handleResetFilters,
    onResetAll: handleResetAll,
    onUndo: handleUndo,
    onRedo: handleRedo,
    onToggleBefore: handleToggleBefore,
    onZoomIn: handleZoomIn,
    onZoomOut: handleZoomOut,
    onZoomFit: handleZoomFit,
    onExport: handleExport,
    onExportSettingsChange: handleExportSettingsChange,
  });

  controls.renderImage({ loaded: false });
  controls.renderState(state);
  controls.renderHistory(null);
  controls.renderExportSettings('png', controls.getJpegQuality());
  controls.renderOutputDimensions(0, 0);
  controls.setBeforeActive(false);
  controls.setZoom('fit');

  bindDragAndDrop();
  bindClipboardPaste();
  bindShortcuts();
  bindResizeSync();

  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    sourceBitmap?.close?.();
    sourceBitmap = null;
    for (const url of objectUrls) URL.revokeObjectURL(url);
    objectUrls.clear();
  });
}

initialize();

if (typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'test') {
  globalThis.__pixelforgeTest = {
    handleFiles,
    handleLoadSample,
    handleTransform,
    handleResetSingleFilter,
    handleZoomIn,
    handleZoomOut,
    handleZoomFit,
    getState: () => state,
    getSource: () => sourceBitmap,
    getHistory: () => history,
    getShowOriginal: () => showOriginal,
    getZoomMode: () => zoomMode,
    getZoom: () => zoom,
  };
}
