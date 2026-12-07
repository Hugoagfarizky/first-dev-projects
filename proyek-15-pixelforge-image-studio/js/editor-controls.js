import {
  FILTER_DEFINITIONS,
  FILTER_NAMES,
  areFiltersDefault,
  formatFilterValue,
  formatTransformSummary,
  isDefaultState,
} from './editor-state.js';
import { getExportFormat, normalizeJpegQuality } from './exporter.js';

function requiredElement(root, id) {
  const element = root?.getElementById ? root.getElementById(id) : root?.querySelector?.(`#${id}`);
  if (!element) throw new Error(`Elemen kontrol tidak ditemukan: #${id}`);
  return element;
}

function optionalElement(root, id) {
  return (root?.getElementById ? root.getElementById(id) : root?.querySelector?.(`#${id}`)) ?? null;
}

function setButtonLabel(button, text) {
  const span = button?.querySelector?.('span');
  if (span) {
    span.textContent = text;
  } else if (button) {
    button.textContent = text;
  }
}

function setCssVar(element, name, value) {
  if (typeof element?.style?.setProperty === 'function') {
    element.style.setProperty(name, value);
  }
}

function syncRangeTrack(input, defaultValue, valueText = '') {
  if (!input) return;
  const min = Number(input.min);
  const max = Number(input.max);
  const current = Number(input.value);
  const neutral = Number(defaultValue);

  if (Number.isFinite(min) && Number.isFinite(max) && max > min && Number.isFinite(current)) {
    const clampedCurrent = Math.min(max, Math.max(min, current));
    const currentPct = ((clampedCurrent - min) / (max - min)) * 100;
    let fillStart = 0;
    let fillEnd = currentPct;

    if (Number.isFinite(neutral) && neutral > min && neutral < max) {
      const neutralPct = ((neutral - min) / (max - min)) * 100;
      fillStart = Math.min(neutralPct, currentPct);
      fillEnd = Math.max(neutralPct, currentPct);
    }

    setCssVar(input, '--slider-fill-start', `${fillStart.toFixed(2)}%`);
    setCssVar(input, '--slider-fill-end', `${fillEnd.toFixed(2)}%`);
  }

  if (valueText) {
    input.setAttribute?.('aria-valuetext', valueText);
  }
}

export function createEditorControls(root = document) {
  const elements = {
    appStatus: requiredElement(root, 'app-status'),
    errorRegion: requiredElement(root, 'error-region'),
    errorMessage: requiredElement(root, 'error-message'),
    errorDismiss: requiredElement(root, 'error-dismiss'),
    fileInput: requiredElement(root, 'file-input'),
    importButton: requiredElement(root, 'import-button'),
    emptyImportButton: requiredElement(root, 'empty-import-button'),
    sampleImageButton: optionalElement(root, 'sample-image-button'),
    replaceButton: requiredElement(root, 'replace-button'),
    exportButton: requiredElement(root, 'export-button'),
    emptyState: requiredElement(root, 'empty-state'),
    canvasShell: requiredElement(root, 'canvas-shell'),
    canvasScroll: requiredElement(root, 'canvas-scroll'),
    canvasFrame: requiredElement(root, 'canvas-frame'),
    previewCanvas: requiredElement(root, 'preview-canvas'),
    stageModeBadge: optionalElement(root, 'stage-mode-badge'),
    processingOverlay: requiredElement(root, 'processing-overlay'),
    processingText: requiredElement(root, 'processing-text'),
    dropIndicator: requiredElement(root, 'drop-indicator'),
    imageBadge: requiredElement(root, 'image-badge'),
    sourceEmpty: requiredElement(root, 'source-empty'),
    imageMeta: requiredElement(root, 'image-meta'),
    metaName: requiredElement(root, 'meta-name'),
    metaType: requiredElement(root, 'meta-type'),
    metaDimensions: requiredElement(root, 'meta-dimensions'),
    metaSize: requiredElement(root, 'meta-size'),
    metaOutput: requiredElement(root, 'meta-output'),
    transformStatus: optionalElement(root, 'transform-status'),
    resetFiltersButton: requiredElement(root, 'reset-filters'),
    resetButton: requiredElement(root, 'reset-button'),
    undoButton: requiredElement(root, 'undo-button'),
    redoButton: requiredElement(root, 'redo-button'),
    beforeButton: requiredElement(root, 'before-button'),
    compareStatus: requiredElement(root, 'compare-status'),
    zoomOutButton: requiredElement(root, 'zoom-out'),
    zoomInButton: requiredElement(root, 'zoom-in'),
    zoomFitButton: requiredElement(root, 'zoom-fit'),
    zoomValue: requiredElement(root, 'zoom-value'),
    formatSelect: requiredElement(root, 'format-select'),
    jpegQualityControl: requiredElement(root, 'jpeg-quality-control'),
    jpegQuality: requiredElement(root, 'jpeg-quality'),
    jpegQualityValue: requiredElement(root, 'jpeg-quality-value'),
    exportNote: requiredElement(root, 'export-note'),
    exportDimensions: requiredElement(root, 'export-dimensions'),
    previewSize: requiredElement(root, 'preview-size'),
    lastAction: requiredElement(root, 'last-action'),
    canvasCaption: requiredElement(root, 'canvas-caption'),
    workspaceStage: requiredElement(root, 'workspace-stage'),
  };

  const filterInputs = new Map();
  const filterOutputs = new Map();
  const filterResetButtons = new Map();
  for (const name of FILTER_NAMES) {
    filterInputs.set(name, requiredElement(root, `filter-${name}`));
    filterOutputs.set(name, requiredElement(root, `value-${name}`));
  }
  for (const button of root.querySelectorAll?.('[data-reset-filter]') ?? []) {
    const name = button.dataset?.resetFilter;
    if (name && FILTER_NAMES.includes(name)) {
      filterResetButtons.set(name, button);
    }
  }

  let hasImage = false;
  let errorTimer = null;
  let errorHovered = false;
  let errorFocused = false;

  function scheduleErrorDismiss() {
    clearTimeout(errorTimer);
    errorTimer = null;
    if (elements.errorRegion.hidden || errorHovered || errorFocused) return;
    errorTimer = setTimeout(() => controls.clearError(), 9000);
  }

  const controls = {
    elements,

    bind(handlers) {
      for (const name of FILTER_NAMES) {
        const input = filterInputs.get(name);
        input.addEventListener('input', () => handlers.onFilterInput(name, input.value));
        input.addEventListener('change', () => handlers.onFilterCommit());
        input.addEventListener('dblclick', () => handlers.onResetSingleFilter?.(name));

        const resetButton = filterResetButtons.get(name);
        resetButton?.addEventListener('click', () => handlers.onResetSingleFilter?.(name));
      }

      for (const button of root.querySelectorAll('[data-transform]')) {
        button.addEventListener('click', () => handlers.onTransform(button.dataset.transform));
      }

      elements.resetFiltersButton.addEventListener('click', () => handlers.onResetFilters());
      elements.resetButton.addEventListener('click', () => handlers.onResetAll());
      elements.undoButton.addEventListener('click', () => handlers.onUndo());
      elements.redoButton.addEventListener('click', () => handlers.onRedo());
      elements.beforeButton.addEventListener('click', () => handlers.onToggleBefore());
      elements.zoomInButton.addEventListener('click', () => handlers.onZoomIn());
      elements.zoomOutButton.addEventListener('click', () => handlers.onZoomOut());
      elements.zoomFitButton.addEventListener('click', () => handlers.onZoomFit());

      for (const button of [elements.importButton, elements.emptyImportButton, elements.replaceButton]) {
        button.addEventListener('click', () => elements.fileInput.click());
      }

      elements.sampleImageButton?.addEventListener('click', () => handlers.onLoadSample?.());

      elements.fileInput.addEventListener('change', () => {
        const files = [...elements.fileInput.files ?? []];
        if (files.length) handlers.onFiles(files);
        elements.fileInput.value = '';
      });

      elements.exportButton.addEventListener('click', () => handlers.onExport());
      elements.formatSelect.addEventListener('change', () => {
        handlers.onExportSettingsChange(elements.formatSelect.value, controls.getJpegQuality());
      });
      elements.jpegQuality.addEventListener('input', () => {
        handlers.onExportSettingsChange(elements.formatSelect.value, controls.getJpegQuality());
      });

      elements.errorDismiss.addEventListener('click', () => controls.clearError());
      elements.errorRegion.addEventListener('mouseenter', () => {
        errorHovered = true;
        clearTimeout(errorTimer);
        errorTimer = null;
      });
      elements.errorRegion.addEventListener('mouseleave', () => {
        errorHovered = false;
        scheduleErrorDismiss();
      });
      elements.errorRegion.addEventListener('focusin', () => {
        errorFocused = true;
        clearTimeout(errorTimer);
        errorTimer = null;
      });
      elements.errorRegion.addEventListener('focusout', () => {
        errorFocused = false;
        scheduleErrorDismiss();
      });
    },

    getJpegQuality() {
      return normalizeJpegQuality(Number(elements.jpegQuality.value) / 100);
    },

    getExportFormat() {
      return getExportFormat(elements.formatSelect.value);
    },

    renderState(state) {
      for (const name of FILTER_NAMES) {
        const definition = FILTER_DEFINITIONS[name];
        const input = filterInputs.get(name);
        const value = state.filters[name];
        const formatted = formatFilterValue(name, value);
        input.min = String(definition.min);
        input.max = String(definition.max);
        input.step = String(definition.step);
        input.value = String(value);
        input.disabled = !hasImage;
        filterOutputs.get(name).textContent = formatted;
        syncRangeTrack(input, definition.default, formatted);

        const resetButton = filterResetButtons.get(name);
        if (resetButton) {
          const isFilterDefault = value === definition.default;
          resetButton.hidden = !hasImage || isFilterDefault;
          resetButton.disabled = !hasImage || isFilterDefault;
        }
      }

      elements.resetFiltersButton.disabled = !hasImage || areFiltersDefault(state.filters);
      elements.resetButton.disabled = !hasImage || isDefaultState(state);

      if (elements.transformStatus) {
        const summary = hasImage ? formatTransformSummary(state) : 'Normal';
        elements.transformStatus.textContent = summary;
        elements.transformStatus.dataset.active = hasImage && summary !== 'Normal' ? 'true' : 'false';
      }
    },

    renderHistory(history) {
      elements.undoButton.disabled = !hasImage || !history?.canUndo;
      elements.redoButton.disabled = !hasImage || !history?.canRedo;
    },

    renderImage(info) {
      hasImage = Boolean(info?.loaded);
      elements.emptyState.hidden = hasImage;
      elements.canvasShell.hidden = !hasImage;
      elements.sourceEmpty.hidden = hasImage;
      elements.imageMeta.hidden = !hasImage;
      elements.replaceButton.hidden = !hasImage;
      elements.exportButton.disabled = !hasImage;
      elements.beforeButton.disabled = !hasImage;
      setButtonLabel(elements.importButton, hasImage ? 'Ganti gambar' : 'Impor gambar');

      for (const name of FILTER_NAMES) filterInputs.get(name).disabled = !hasImage;
      for (const button of root.querySelectorAll('[data-transform]')) button.disabled = !hasImage;
      elements.zoomOutButton.disabled = !hasImage;
      elements.zoomInButton.disabled = !hasImage;
      elements.zoomFitButton.disabled = !hasImage;

      if (hasImage) {
        elements.imageBadge.textContent = 'Siap diedit';
        elements.imageBadge.dataset.active = 'true';
        elements.metaName.textContent = info.name || 'Tanpa nama';
        elements.metaType.textContent = info.type || 'Tidak diketahui';
        elements.metaDimensions.textContent = `${info.width} × ${info.height} px`;
        elements.metaSize.textContent = info.sizeLabel;
        elements.metaOutput.textContent = `${info.outputWidth} × ${info.outputHeight} px`;
        elements.canvasCaption.textContent = info.caption;
      } else {
        elements.imageBadge.textContent = 'Kosong';
        elements.imageBadge.dataset.active = 'false';
        elements.metaName.textContent = '';
        elements.metaType.textContent = '';
        elements.metaDimensions.textContent = '';
        elements.metaSize.textContent = '';
        elements.metaOutput.textContent = '';
        elements.canvasCaption.textContent = '';
      }
    },

    renderOutputDimensions(outputWidth, outputHeight) {
      if (!hasImage) {
        elements.metaOutput.textContent = '';
        elements.exportDimensions.textContent = 'Belum ada gambar untuk menghitung dimensi.';
        return;
      }
      elements.metaOutput.textContent = `${outputWidth} × ${outputHeight} px`;
      elements.exportDimensions.textContent = `Hasil ${outputWidth} × ${outputHeight} px`;
    },

    renderExportSettings(format, quality) {
      const normalizedFormat = format === 'jpeg' ? 'jpeg' : 'png';
      const normalizedQuality = normalizeJpegQuality(quality);
      const qualityPercent = `${Math.round(normalizedQuality * 100)}%`;
      elements.formatSelect.value = normalizedFormat;
      elements.jpegQualityControl.hidden = normalizedFormat !== 'jpeg';
      elements.jpegQualityValue.textContent = qualityPercent;
      syncRangeTrack(elements.jpegQuality, 10, qualityPercent);
      elements.exportNote.textContent = normalizedFormat === 'jpeg'
        ? 'JPEG tidak menyimpan transparansi; area transparan diekspor dengan latar putih.'
        : 'PNG mempertahankan transparansi dan cocok untuk hasil tanpa kehilangan kualitas.';
    },

    setBeforeActive(active) {
      const isActive = Boolean(active);
      elements.beforeButton.setAttribute('aria-pressed', String(isActive));
      setButtonLabel(elements.beforeButton, isActive ? 'Kembali ke hasil' : 'Lihat asli');
      elements.compareStatus.textContent = isActive ? 'Menampilkan gambar asli' : 'Menampilkan hasil edit';
      elements.canvasShell.dataset.before = isActive ? 'true' : 'false';
      if (elements.stageModeBadge) {
        elements.stageModeBadge.textContent = isActive ? 'Asli' : 'Hasil edit';
      }
    },

    setBusy(busy, message = 'Memproses gambar…') {
      elements.processingOverlay.hidden = !busy;
      elements.processingText.textContent = message;
      elements.workspaceStage.setAttribute('aria-busy', String(Boolean(busy)));
    },

    setStatus(message, tone = 'info') {
      elements.appStatus.textContent = message;
      elements.appStatus.dataset.tone = tone;
    },

    showError(message) {
      elements.errorMessage.textContent = String(message || 'Terjadi kesalahan.');
      elements.errorRegion.hidden = false;
      scheduleErrorDismiss();
    },

    clearError() {
      clearTimeout(errorTimer);
      errorTimer = null;
      errorHovered = false;
      errorFocused = false;
      elements.errorRegion.hidden = true;
      elements.errorMessage.textContent = '';
    },

    setDropActive(active) {
      elements.dropIndicator.hidden = !active;
      elements.workspaceStage.dataset.dropping = active ? 'true' : 'false';
    },

    setZoom(mode, percent = 1, displayPercent = null) {
      elements.canvasShell.classList.toggle('is-fit', mode === 'fit');
      elements.canvasShell.classList.toggle('is-manual', mode !== 'fit');
      if (!hasImage) {
        elements.zoomValue.textContent = '—';
        elements.zoomFitButton.disabled = true;
        return;
      }
      const shown = displayPercent ?? percent;
      elements.zoomValue.textContent = `${Math.round(shown * 100)}%`;
      elements.zoomFitButton.disabled = mode === 'fit';
    },

    setPreviewSize(text) {
      elements.previewSize.textContent = text;
    },

    setLastAction(text) {
      elements.lastAction.textContent = text;
    },

    setCanvasCaption(text) {
      elements.canvasCaption.textContent = text;
    },
  };

  return controls;
}
